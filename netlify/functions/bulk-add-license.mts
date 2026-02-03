import type { Context, Config } from "@netlify/functions";
import { getStore } from "@netlify/blobs";

interface CycleUser {
  id: string;
  username: string;
  cycleCodes: string[];
  createdAt: number;
  licenseExpiresAt: number | null;
}

interface UsersData {
  users: CycleUser[];
}

const STORE_NAME = "cycle-login-users";

async function getUsers(): Promise<CycleUser[]> {
  const store = getStore({ name: STORE_NAME, consistency: "strong" });
  const data = await store.get("users", { type: "json" }) as UsersData | null;
  return data?.users || [];
}

async function setUsers(users: CycleUser[]): Promise<void> {
  const store = getStore({ name: STORE_NAME, consistency: "strong" });
  await store.setJSON("users", { users });
}

export default async (req: Request, context: Context) => {
  if (req.method !== "POST") {
    return new Response("Method not allowed", { status: 405 });
  }

  try {
    const body = await req.json();
    const days = parseInt(body.days, 10) || 30;

    const users = await getUsers();
    const now = Date.now();
    const ms = days * 24 * 60 * 60 * 1000;
    let count = 0;

    users.forEach(u => {
      if (u.licenseExpiresAt != null && u.licenseExpiresAt > now) {
        u.licenseExpiresAt += ms;
        count++;
      }
    });

    if (count > 0) {
      await setUsers(users);
    }

    return new Response(JSON.stringify({ ok: true, count }), {
      headers: { "Content-Type": "application/json" }
    });
  } catch (e) {
    return new Response(JSON.stringify({ ok: false, error: "Invalid request" }), {
      status: 400,
      headers: { "Content-Type": "application/json" }
    });
  }
};

export const config: Config = {
  path: "/api/users/bulk-add-license"
};
