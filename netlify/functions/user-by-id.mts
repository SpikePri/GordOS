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
  const url = new URL(req.url);
  const method = req.method;

  // Extract user ID from path: /api/users/:id
  const pathParts = url.pathname.split("/").filter(Boolean);
  const userId = pathParts[pathParts.length - 1];

  if (!userId || userId === "users") {
    return new Response("User ID required", { status: 400 });
  }

  // DELETE /api/users/:id - Delete a user
  if (method === "DELETE") {
    const users = await getUsers();
    const filtered = users.filter(u => u.id !== userId);

    if (filtered.length === users.length) {
      return new Response(JSON.stringify({ ok: false, error: "User not found" }), {
        status: 404,
        headers: { "Content-Type": "application/json" }
      });
    }

    await setUsers(filtered);
    return new Response(JSON.stringify({ ok: true }), {
      headers: { "Content-Type": "application/json" }
    });
  }

  // GET /api/users/:id - Get a single user
  if (method === "GET") {
    const users = await getUsers();
    const user = users.find(u => u.id === userId);

    if (!user) {
      return new Response(JSON.stringify({ ok: false, error: "User not found" }), {
        status: 404,
        headers: { "Content-Type": "application/json" }
      });
    }

    return new Response(JSON.stringify(user), {
      headers: { "Content-Type": "application/json" }
    });
  }

  return new Response("Method not allowed", { status: 405 });
};

export const config: Config = {
  path: "/api/users/:id"
};
