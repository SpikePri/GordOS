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
const DEV_PIN = "9659829";

async function getUsers(): Promise<CycleUser[]> {
  const store = getStore({ name: STORE_NAME, consistency: "strong" });
  const data = await store.get("users", { type: "json" }) as UsersData | null;
  return data?.users || [];
}

export default async (req: Request, context: Context) => {
  if (req.method !== "POST") {
    return new Response("Method not allowed", { status: 405 });
  }

  try {
    const body = await req.json();
    const { username, pin, cycle } = body;

    // Check dev PIN
    if (pin === DEV_PIN) {
      return new Response(JSON.stringify({ ok: true, dev: true }), {
        headers: { "Content-Type": "application/json" }
      });
    }

    if (!username || !pin) {
      return new Response(JSON.stringify({ ok: false, error: "Username and PIN required" }), {
        status: 400,
        headers: { "Content-Type": "application/json" }
      });
    }

    const users = await getUsers();
    const user = users.find(u => u.username.toLowerCase() === String(username).trim().toLowerCase());

    if (!user) {
      return new Response(JSON.stringify({ ok: false, error: "Unknown username" }), {
        headers: { "Content-Type": "application/json" }
      });
    }

    const cycleIndex = (cycle || 1) - 1;
    if (cycleIndex < 0 || cycleIndex > 4) {
      return new Response(JSON.stringify({ ok: false, error: "Invalid cycle" }), {
        headers: { "Content-Type": "application/json" }
      });
    }

    const correctPin = user.cycleCodes[cycleIndex];
    if (pin === correctPin) {
      return new Response(JSON.stringify({
        ok: true,
        licenseExpiresAt: user.licenseExpiresAt
      }), {
        headers: { "Content-Type": "application/json" }
      });
    }

    if (user.cycleCodes.includes(pin)) {
      return new Response(JSON.stringify({
        ok: false,
        error: "Incorrect — that code is not for the current cycle."
      }), {
        headers: { "Content-Type": "application/json" }
      });
    }

    return new Response(JSON.stringify({ ok: false, error: "Incorrect PIN." }), {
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
  path: "/api/validate"
};
