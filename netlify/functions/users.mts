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

function generateCycleCodes(): string[] {
  const codes: string[] = [];
  for (let i = 0; i < 5; i++) {
    codes.push(String(Math.floor(1000000 + Math.random() * 9000000)));
  }
  return codes;
}

export default async (req: Request, context: Context) => {
  const url = new URL(req.url);
  const method = req.method;

  // GET /api/users - List all users
  if (method === "GET") {
    const users = await getUsers();
    return new Response(JSON.stringify(users), {
      headers: { "Content-Type": "application/json" }
    });
  }

  // POST /api/users - Create a new user
  if (method === "POST") {
    try {
      const body = await req.json();
      const username = String(body.username || "").trim();

      if (!username) {
        return new Response(JSON.stringify({ ok: false, error: "Username required" }), {
          status: 400,
          headers: { "Content-Type": "application/json" }
        });
      }

      const users = await getUsers();
      const exists = users.some(u => u.username.toLowerCase() === username.toLowerCase());

      if (exists) {
        return new Response(JSON.stringify({ ok: false, error: "Username already exists" }), {
          status: 400,
          headers: { "Content-Type": "application/json" }
        });
      }

      const cycleCodes = generateCycleCodes();
      const newUser: CycleUser = {
        id: Date.now().toString(36) + Math.random().toString(36).slice(2),
        username,
        cycleCodes,
        createdAt: Date.now(),
        licenseExpiresAt: null
      };

      users.push(newUser);
      await setUsers(users);

      return new Response(JSON.stringify({ ok: true, cycleCodes }), {
        headers: { "Content-Type": "application/json" }
      });
    } catch (e) {
      return new Response(JSON.stringify({ ok: false, error: "Invalid request" }), {
        status: 400,
        headers: { "Content-Type": "application/json" }
      });
    }
  }

  return new Response("Method not allowed", { status: 405 });
};

export const config: Config = {
  path: "/api/users"
};
