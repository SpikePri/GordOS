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

  // Extract user ID from path: /api/users/:id/license
  const pathParts = url.pathname.split("/").filter(Boolean);
  const userId = pathParts[pathParts.length - 2]; // Second to last part

  if (!userId) {
    return new Response("User ID required", { status: 400 });
  }

  // PATCH /api/users/:id/license - Update user license
  if (method === "PATCH") {
    try {
      const body = await req.json();
      const users = await getUsers();
      const userIndex = users.findIndex(u => u.id === userId);

      if (userIndex === -1) {
        return new Response(JSON.stringify({ ok: false, error: "User not found" }), {
          status: 404,
          headers: { "Content-Type": "application/json" }
        });
      }

      // Handle removeDays
      if (body.removeDays != null) {
        const days = parseInt(body.removeDays, 10) || 0;
        if (days > 0 && users[userIndex].licenseExpiresAt != null) {
          const ms = days * 24 * 60 * 60 * 1000;
          const newExpiry = users[userIndex].licenseExpiresAt! - ms;
          users[userIndex].licenseExpiresAt = newExpiry <= Date.now() ? null : newExpiry;
        }
      } else {
        // Handle setting expiresAt directly
        users[userIndex].licenseExpiresAt = body.expiresAt == null ? null : Number(body.expiresAt);
      }

      await setUsers(users);
      return new Response(JSON.stringify({ ok: true }), {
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
  path: "/api/users/:id/license"
};
