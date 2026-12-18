import { createClient } from "@supabase/supabase-js";

const required = (name) => {
  const value = process.env[name];
  if (!value) throw new Error(`Missing required environment variable: ${name}`);
  return value;
};

const requiredAny = (...names) => {
  const value = names.map((name) => process.env[name]).find(Boolean);
  if (!value) throw new Error(`Missing one of: ${names.join(", ")}`);
  return value;
};

if (process.env.ALLOW_SEED_USERS !== "true") {
  throw new Error("Refusing to seed an admin. Set ALLOW_SEED_USERS=true for an approved environment.");
}

const email = required("SEED_ADMIN_EMAIL");
const password = required("SEED_ADMIN_PASSWORD");
const supabase = createClient(
  required("NEXT_PUBLIC_SUPABASE_URL"),
  requiredAny("SUPABASE_SECRET_KEY", "SUPABASE_SERVICE_ROLE_KEY"),
  { auth: { autoRefreshToken: false, persistSession: false } },
);

let page = 1;
let user = null;
while (!user) {
  const { data, error } = await supabase.auth.admin.listUsers({ page, perPage: 100 });
  if (error) throw error;
  user = data.users.find((candidate) => candidate.email === email) ?? null;
  if (user || data.users.length < 100) break;
  page += 1;
}

if (!user) {
  const { data, error } = await supabase.auth.admin.createUser({
    email,
    password,
    email_confirm: true,
    user_metadata: { full_name: "Admin User" },
    app_metadata: { role: "admin" },
  });
  if (error || !data.user) throw error ?? new Error("Failed to create admin user");
  user = data.user;
} else {
  const { data, error } = await supabase.auth.admin.updateUserById(user.id, {
    password,
    user_metadata: { ...user.user_metadata, full_name: "Admin User" },
    app_metadata: { ...user.app_metadata, role: "admin" },
  });
  if (error || !data.user) throw error ?? new Error("Failed to update admin user");
  user = data.user;
}

const { error: profileError } = await supabase
  .from("profiles")
  .upsert({ id: user.id, full_name: "Admin User", role: "admin" }, { onConflict: "id" });
if (profileError) throw profileError;

console.log(`Admin account configured for ${email}. No credentials were printed.`);
