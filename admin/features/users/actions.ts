"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { createSupabaseServiceClient, requireAdminUser } from "@/lib/supabase/server";
import { UserRepository, type UpdateUserInput } from "./repository";

const CreateSchema = z.object({
  email: z.string().email("Invalid email"),
  password: z.string()
    .min(8, "Password must be at least 8 characters")
    .regex(/[a-z]/, "Password must include a lowercase letter")
    .regex(/[A-Z]/, "Password must include an uppercase letter")
    .regex(/\d/, "Password must include a number")
    .regex(/[^A-Za-z0-9]/, "Password must include a symbol"),
  full_name: z.string().min(1, "Name is required"),
  role: z.enum(["pilot", "admin"]),
});

const UpdateSchema = z.object({
  id: z.string().min(1),
  full_name: z.string().min(1).optional(),
  role: z.enum(["pilot", "admin"]).optional(),
});

export type ActionState = {
  error: string | null;
  success: boolean;
};

export async function createUser(
  _prevState: ActionState,
  formData: FormData,
): Promise<ActionState> {
  const parsed = CreateSchema.safeParse({
    email: formData.get("email"),
    password: formData.get("password"),
    full_name: formData.get("full_name"),
    role: formData.get("role"),
  });

  if (!parsed.success) {
    const first = parsed.error.issues[0];
    return { error: first?.message ?? "Invalid input", success: false };
  }

  try {
    await requireAdminUser();
    const serviceClient = createSupabaseServiceClient();
    const { data: authUser, error: authError } = await serviceClient.auth.admin.createUser({
      email: parsed.data.email,
      password: parsed.data.password,
      email_confirm: true,
      user_metadata: { full_name: parsed.data.full_name },
      app_metadata: { role: parsed.data.role },
    });

    if (authError) throw new Error(authError.message);
    if (!authUser.user) throw new Error("Failed to create user");

    const { error: profileError } = await serviceClient
      .from("profiles")
      .update({
        id: authUser.user.id,
        full_name: parsed.data.full_name,
        role: parsed.data.role,
      })
      .eq("id", authUser.user.id);

    if (profileError) {
      await serviceClient.auth.admin.deleteUser(authUser.user.id).catch(() => undefined);
      throw new Error(profileError.message);
    }
  } catch (e) {
    return { error: e instanceof Error ? e.message : "Failed to create user.", success: false };
  }

  revalidatePath("/users");
  return { error: null, success: true };
}

export async function updateUser(
  _prevState: ActionState,
  formData: FormData,
): Promise<ActionState> {
  const parsed = UpdateSchema.safeParse({
    id: formData.get("id"),
    full_name: formData.get("full_name") || undefined,
    role: formData.get("role") || undefined,
  });

  if (!parsed.success) {
    const first = parsed.error.issues[0];
    return { error: first?.message ?? "Invalid input", success: false };
  }

  try {
    const currentAdmin = await requireAdminUser();
    if (currentAdmin.id === parsed.data.id && parsed.data.role && parsed.data.role !== "admin") {
      throw new Error("You cannot remove your own admin role.");
    }

    const serviceClient = createSupabaseServiceClient();
    const { data: previous, error: previousError } = await serviceClient.auth.admin.getUserById(parsed.data.id);
    if (previousError || !previous.user) throw previousError ?? new Error("User not found");

    const input: Record<string, unknown> = {};
    if (parsed.data.full_name) input.full_name = parsed.data.full_name;
    if (parsed.data.role) input.role = parsed.data.role;

    const authUpdates: {
      user_metadata?: Record<string, unknown>;
      app_metadata?: Record<string, unknown>;
    } = {};
    if (parsed.data.full_name) {
      authUpdates.user_metadata = {
        ...previous.user.user_metadata,
        full_name: parsed.data.full_name,
      };
    }
    if (parsed.data.role) {
      authUpdates.app_metadata = {
        ...previous.user.app_metadata,
        role: parsed.data.role,
      };
    }

    if (Object.keys(authUpdates).length > 0) {
      const { error } = await serviceClient.auth.admin.updateUserById(parsed.data.id, authUpdates);
      if (error) throw error;
    }

    const { error: profileError } = await serviceClient
      .from("profiles")
      .update(input as UpdateUserInput)
      .eq("id", parsed.data.id);
    if (profileError) {
      await serviceClient.auth.admin.updateUserById(parsed.data.id, {
        user_metadata: previous.user.user_metadata,
        app_metadata: previous.user.app_metadata,
      }).catch(() => undefined);
      throw profileError;
    }
  } catch (e) {
    return { error: e instanceof Error ? e.message : "Failed to update user.", success: false };
  }

  revalidatePath("/users");
  return { error: null, success: true };
}

export async function deleteUser(id: string): Promise<ActionState> {
  try {
    await new UserRepository().delete(id);
  } catch (e) {
    return { error: e instanceof Error ? e.message : "Failed to delete user.", success: false };
  }

  revalidatePath("/users");
  return { error: null, success: true };
}
