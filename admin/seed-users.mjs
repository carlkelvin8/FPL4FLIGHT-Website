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
  throw new Error("Refusing to seed users. Set ALLOW_SEED_USERS=true for an approved non-production environment.");
}

const supabaseUrl = required("NEXT_PUBLIC_SUPABASE_URL");
const serviceRoleKey = requiredAny("SUPABASE_SECRET_KEY", "SUPABASE_SERVICE_ROLE_KEY");
const defaultPassword = required("SEED_DEFAULT_PASSWORD");
const supabase = createClient(supabaseUrl, serviceRoleKey, {
  auth: { autoRefreshToken: false, persistSession: false },
});

const users = [
  { email: "pilot@pilotforms.dev", fullName: "Jane Aviator", role: "pilot" },
  { email: "instructor@pilotforms.dev", fullName: "Mike Johnson", role: "pilot" },
  { email: "student@pilotforms.dev", fullName: "Sarah Connor", role: "pilot" },
  { email: "atp@pilotforms.dev", fullName: "Capt. David Miller", role: "pilot" },
];

async function findUserByEmail(email) {
  let page = 1;
  while (true) {
    const { data, error } = await supabase.auth.admin.listUsers({ page, perPage: 100 });
    if (error) throw error;
    const match = data.users.find((user) => user.email === email);
    if (match) return match;
    if (data.users.length < 100) return null;
    page += 1;
  }
}

async function ensureUser({ email, fullName, role }) {
  let user = await findUserByEmail(email);
  if (!user) {
    const { data, error } = await supabase.auth.admin.createUser({
      email,
      password: defaultPassword,
      email_confirm: true,
      user_metadata: { full_name: fullName },
      app_metadata: { role },
    });
    if (error || !data.user) throw error ?? new Error(`Failed to create ${email}`);
    user = data.user;
    console.log(`Created ${email}`);
  } else {
    const { error } = await supabase.auth.admin.updateUserById(user.id, {
      user_metadata: { ...user.user_metadata, full_name: fullName },
      app_metadata: { ...user.app_metadata, role },
    });
    if (error) throw error;
    console.log(`Updated ${email}`);
  }

  const { error: profileError } = await supabase
    .from("profiles")
    .upsert({ id: user.id, full_name: fullName, role }, { onConflict: "id" });
  if (profileError) throw profileError;
}

for (const user of users) await ensureUser(user);
console.log("User seeding complete. Passwords were read from SEED_DEFAULT_PASSWORD and were not printed.");
