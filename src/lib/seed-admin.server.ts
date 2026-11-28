import { auth } from "@/lib/auth/server";
import { getSql } from "@/lib/db";

const EMAIL = "admin@glcc.rsu.ac.th";
const PASSWORD = "Admin1234";
const NAME = "GLCC Admin";

export async function ensureAdmin() {
  const sql = await getSql();
  const found = await sql<{ id: string }>`select id from "user" where email = ${EMAIL}`;
  let id = found[0]?.id;
  if (!id) {
    const created = await auth.api.signUpEmail({
      body: { email: EMAIL, password: PASSWORD, name: NAME },
    });
    id = created?.user?.id;
  }
  if (!id) return;
  await sql`
    insert into profiles (user_id, role, display_name, student_code, origin)
    values (${id}, 'admin', ${NAME}, 'ADMIN', null)
    on conflict (user_id) do update
    set role = 'admin', display_name = ${NAME}
  `;
}
