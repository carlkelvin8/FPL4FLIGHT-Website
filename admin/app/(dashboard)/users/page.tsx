import { UserList } from "@/features/users/components/user-list";
import { UserRepository } from "@/features/users";

export default async function UsersPage() {
  const result = await new UserRepository().list(1, 10).catch(() => ({
    data: [],
    total: 0,
    page: 1,
    pageSize: 10,
    totalPages: 0,
    roleCounts: { pilot: 0, admin: 0 },
  }));
  const users = result.data;

  return (
    <section className="space-y-6">
      <div>
        <h1 className="text-2xl font-semibold text-runway-900">Users</h1>
        <p className="mt-1 text-sm text-runway-500">Manage pilot and administrator accounts.</p>
      </div>
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
        <div className="rounded-xl border border-runway-200 bg-white p-5">
          <p className="text-sm font-medium text-runway-500">Total Users</p>
          <p className="mt-1 text-2xl font-semibold text-runway-900">{result.total}</p>
        </div>
        <div className="rounded-xl border border-runway-200 bg-white p-5">
          <p className="text-sm font-medium text-runway-500">Pilots</p>
          <p className="mt-1 text-2xl font-semibold text-runway-900">{result.roleCounts.pilot}</p>
        </div>
        <div className="rounded-xl border border-runway-200 bg-white p-5">
          <p className="text-sm font-medium text-runway-500">Admins</p>
          <p className="mt-1 text-2xl font-semibold text-runway-900">{result.roleCounts.admin}</p>
        </div>
      </div>

      <UserList users={users} total={result.total} page={result.page} pageSize={result.pageSize} />
    </section>
  );
}
