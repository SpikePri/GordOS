import type { Context, Config } from "@netlify/functions";
import { getStore } from "@netlify/blobs";

interface PageVisit {
  id: string;
  username: string | null;
  type: string | null;
  referrer: string;
  cycle: number | null;
  timestamp: number;
  durationMs: number | null;
  sessionStart: number | null;
}

interface VisitsData {
  visits: PageVisit[];
}

const STORE_NAME = "cycle-login-visits";

async function getVisits(): Promise<PageVisit[]> {
  const store = getStore({ name: STORE_NAME, consistency: "strong" });
  const data = await store.get("visits", { type: "json" }) as VisitsData | null;
  return data?.visits || [];
}

async function setVisits(visits: PageVisit[]): Promise<void> {
  const store = getStore({ name: STORE_NAME, consistency: "strong" });
  await store.setJSON("visits", { visits });
}

export default async (req: Request, context: Context) => {
  if (req.method !== "PATCH") {
    return new Response("Method not allowed", { status: 405 });
  }

  try {
    const body = await req.json();
    const { username, durationMs } = body;

    if (!username || durationMs == null) {
      return new Response(JSON.stringify({ ok: false, error: "Username and durationMs required" }), {
        status: 400,
        headers: { "Content-Type": "application/json" }
      });
    }

    const visits = await getVisits();

    // Find the most recent visit for this user
    const userVisits = visits
      .map((v, idx) => ({ visit: v, idx }))
      .filter(({ visit }) => visit.username === username && (visit.type === "app" || visit.sessionStart != null))
      .sort((a, b) => (b.visit.timestamp || 0) - (a.visit.timestamp || 0));

    if (userVisits.length > 0) {
      const lastVisitIdx = userVisits[0].idx;
      visits[lastVisitIdx].durationMs = Math.round(durationMs);
      await setVisits(visits);
    }

    return new Response(JSON.stringify({ ok: true }), {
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
  path: "/api/visits/last-duration"
};
