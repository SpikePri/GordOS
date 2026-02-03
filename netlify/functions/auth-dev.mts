import type { Context, Config } from "@netlify/functions";

const DEV_PIN = "9659829";

export default async (req: Request, context: Context) => {
  if (req.method !== "POST") {
    return new Response("Method not allowed", { status: 405 });
  }

  try {
    const body = await req.json();
    const { pin } = body;

    if (pin === DEV_PIN) {
      // Generate a simple token for session
      const token = Date.now().toString(36) + Math.random().toString(36).slice(2);
      return new Response(JSON.stringify({ ok: true, token }), {
        headers: { "Content-Type": "application/json" }
      });
    }

    return new Response(JSON.stringify({ ok: false, error: "Invalid PIN" }), {
      status: 401,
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
  path: "/api/auth/dev"
};
