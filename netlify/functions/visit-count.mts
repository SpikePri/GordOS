import type { Context, Config } from "@netlify/functions";
import { getStore } from "@netlify/blobs";

interface StateData {
  visitCount: number;
}

const STORE_NAME = "cycle-login-state";

async function getState(): Promise<StateData> {
  const store = getStore({ name: STORE_NAME, consistency: "strong" });
  const data = await store.get("state", { type: "json" }) as StateData | null;
  return data || { visitCount: 0 };
}

async function setState(state: StateData): Promise<void> {
  const store = getStore({ name: STORE_NAME, consistency: "strong" });
  await store.setJSON("state", state);
}

export default async (req: Request, context: Context) => {
  const url = new URL(req.url);
  const method = req.method;

  // GET /api/visit-count - Get current visit count
  if (method === "GET") {
    const state = await getState();
    return new Response(JSON.stringify({ count: state.visitCount }), {
      headers: { "Content-Type": "application/json" }
    });
  }

  return new Response("Method not allowed", { status: 405 });
};

export const config: Config = {
  path: "/api/visit-count"
};
