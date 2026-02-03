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
  if (req.method !== "POST") {
    return new Response("Method not allowed", { status: 405 });
  }

  const state = await getState();
  state.visitCount += 1;
  await setState(state);

  const cycle = ((state.visitCount - 1) % 5) + 1;

  return new Response(JSON.stringify({ count: state.visitCount, cycle }), {
    headers: { "Content-Type": "application/json" }
  });
};

export const config: Config = {
  path: "/api/visit-count/inc"
};
