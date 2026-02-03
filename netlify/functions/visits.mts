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
  // Keep only last 1000 visits to prevent blob from growing too large
  const trimmed = visits.slice(-1000);
  await store.setJSON("visits", { visits: trimmed });
}

export default async (req: Request, context: Context) => {
  const method = req.method;

  // GET /api/visits - List all visits
  if (method === "GET") {
    const visits = await getVisits();
    return new Response(JSON.stringify(visits), {
      headers: { "Content-Type": "application/json" }
    });
  }

  // POST /api/visits - Add a new visit
  if (method === "POST") {
    try {
      const body = await req.json();
      const visits = await getVisits();

      const ts = body.timestamp || Date.now();
      const newVisit: PageVisit = {
        id: Date.now().toString(36) + Math.random().toString(36).slice(2),
        username: body.username || null,
        type: body.type || null,
        referrer: body.referrer || "",
        cycle: body.cycle || null,
        timestamp: ts,
        durationMs: body.durationMs || null,
        sessionStart: body.sessionStart || (body.type === "app" ? ts : null)
      };

      visits.push(newVisit);
      await setVisits(visits);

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
  path: "/api/visits"
};
