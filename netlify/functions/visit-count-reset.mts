import type { Context, Config } from "@netlify/functions";
import { getStore } from "@netlify/blobs";

interface StateData {
  visitCount: number;
}

const STORE_NAME = "cycle-login-state";

async function setState(state: StateData): Promise<void> {
  const store = getStore({ name: STORE_NAME, consistency: "strong" });
  await store.setJSON("state", state);
}

export default async (req: Request, context: Context) => {
  if (req.method !== "POST") {
    return new Response("Method not allowed", { status: 405 });
  }

  await setState({ visitCount: 0 });

  return new Response(JSON.stringify({ ok: true, count: 0 }), {
    headers: { "Content-Type": "application/json" }
  });
};

export const config: Config = {
  path: "/api/visit-count/reset"
};
