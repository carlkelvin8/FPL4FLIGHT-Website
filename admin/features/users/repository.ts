import { createSupabaseServiceClient, requireAdminUser } from "@/lib/supabase/server";
import { deleteAccount } from "../../../../supabase/functions/_shared/user-files";

export interface ProfileRow {
  id: string;
  full_name: string;
  role: "pilot" | "admin";
  avatar_url: string | null;
  created_at: string;
  updated_at: string;
}

export type CreateUserInput = {
  email: string;
  password: string;
  full_name: string;
  role: "pilot" | "admin";
};

export type UpdateUserInput = {
  full_name?: string;
  role?: "pilot" | "admin";
  avatar_url?: string | null;
};

export interface PaginatedResult<T> {
  data: T[];
  total: number;
  page: number;
  pageSize: number;
  totalPages: number;
  roleCounts: { pilot: number; admin: number };
}

export interface UserListOptions {
  search?: string;
  role?: "pilot" | "admin";
  sort?: "full_name" | "role" | "created_at";
  direction?: "asc" | "desc";
}

const MAX_PAGE_SIZE = 100;
const DEFAULT_PAGE_SIZE = 50;

export class UserRepository {
  async list(
    page = 1,
    pageSize = DEFAULT_PAGE_SIZE,
    options: UserListOptions = {},
  ): Promise<PaginatedResult<ProfileRow>> {
    await requireAdminUser();
    const safePageSize = Math.min(Math.max(1, pageSize), MAX_PAGE_SIZE);
    const safePage = Math.max(1, page);
    const offset = (safePage - 1) * safePageSize;
    const sort = options.sort ?? "full_name";
    const direction = options.direction ?? "asc";
    const search = options.search?.trim().slice(0, 100) ?? "";
    const service = createSupabaseServiceClient();

    let countQuery = service
      .from("profiles")
      .select("*", { count: "exact", head: true });
    let dataQuery = service.from("profiles").select("*");
    if (options.role) {
      countQuery = countQuery.eq("role", options.role);
      dataQuery = dataQuery.eq("role", options.role);
    }
    if (search) {
      countQuery = countQuery.ilike("full_name", `%${search}%`);
      dataQuery = dataQuery.ilike("full_name", `%${search}%`);
    }

    const [countResult, dataResult, pilotCountResult, adminCountResult] = await Promise.all([
      countQuery,
      dataQuery
        .order(sort, { ascending: direction === "asc" })
        .range(offset, offset + safePageSize - 1),
      service.from("profiles").select("*", { count: "exact", head: true }).eq("role", "pilot"),
      service.from("profiles").select("*", { count: "exact", head: true }).eq("role", "admin"),
    ]);

    if (countResult.error) throw new Error(countResult.error.message);
    if (dataResult.error) throw new Error(dataResult.error.message);
    if (pilotCountResult.error) throw new Error(pilotCountResult.error.message);
    if (adminCountResult.error) throw new Error(adminCountResult.error.message);

    const total = countResult.count ?? 0;
    return {
      data: (dataResult.data as ProfileRow[]) ?? [],
      total,
      page: safePage,
      pageSize: safePageSize,
      totalPages: Math.ceil(total / safePageSize),
      roleCounts: { pilot: pilotCountResult.count ?? 0, admin: adminCountResult.count ?? 0 },
    };
  }

  async getById(id: string): Promise<ProfileRow | null> {
    await requireAdminUser();
    const { data, error } = await createSupabaseServiceClient()
      .from("profiles")
      .select("*")
      .eq("id", id)
      .single();

    if (error?.code === "PGRST116") return null;
    if (error) throw new Error(error.message);
    return data;
  }

  async update(id: string, input: UpdateUserInput): Promise<ProfileRow> {
    const currentAdmin = await requireAdminUser();
    if (currentAdmin.id === id && input.role && input.role !== "admin") {
      throw new Error("You cannot remove your own admin role.");
    }

    const updates: UpdateUserInput = {};
    if (typeof input.full_name === "string" && input.full_name.trim()) {
      updates.full_name = input.full_name.trim();
    }
    if (input.role === "admin" || input.role === "pilot") updates.role = input.role;
    if (input.avatar_url === null || typeof input.avatar_url === "string") {
      updates.avatar_url = input.avatar_url;
    }
    if (Object.keys(updates).length === 0) throw new Error("No valid fields to update.");

    const serviceClient = createSupabaseServiceClient();
    const { data: previous, error: previousError } = await serviceClient.auth.admin.getUserById(id);
    if (previousError || !previous.user) throw previousError ?? new Error("User not found");

    const authUpdates: {
      user_metadata?: Record<string, unknown>;
      app_metadata?: Record<string, unknown>;
    } = {};
    if (updates.full_name) {
      authUpdates.user_metadata = { ...previous.user.user_metadata, full_name: updates.full_name };
    }
    if (updates.role) {
      authUpdates.app_metadata = { ...previous.user.app_metadata, role: updates.role };
    }
    if (Object.keys(authUpdates).length > 0) {
      const { error } = await serviceClient.auth.admin.updateUserById(id, authUpdates);
      if (error) throw error;
    }

    const { data, error } = await serviceClient
      .from("profiles")
      .update(updates)
      .eq("id", id)
      .select("*")
      .single();

    if (error) {
      await serviceClient.auth.admin.updateUserById(id, {
        user_metadata: previous.user.user_metadata,
        app_metadata: previous.user.app_metadata,
      }).catch(() => undefined);
      throw new Error(error.message);
    }
    return data;
  }

  async delete(id: string): Promise<void> {
    const currentAdmin = await requireAdminUser();
    if (currentAdmin.id === id) throw new Error("You cannot delete your own admin account.");
    await deleteAccount(createSupabaseServiceClient(), id);
  }
}
