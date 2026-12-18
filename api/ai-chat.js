import { handler, HttpError, signedInEmail } from '../lib/core.js';

const SYSTEM = `You are the GordOS assistant, a helpful support assistant inside a private portal. Help signed-in users with general questions and GordOS navigation, login, verification, and access-request troubleshooting. Be friendly, concise, and clear. Never claim you can change access, reset accounts, inspect private documents, or perform admin actions. Never ask for passwords, one-time codes, API keys, or other secrets. You cannot see the user's private document or account data beyond the fact that they are signed in.`;

export default handler(async (req, res) => {
  if (req.method !== 'POST') throw new HttpError(405, 'Method not allowed.');
  await signedInEmail(req);
  const key = process.env.NVIDIA_API_KEY;
  if (!key) throw new HttpError(503, 'AI chat is not configured yet.');
  const incoming = Array.isArray(req.body?.messages) ? req.body.messages : [];
  const messages = incoming.slice(-12).map((item) => {
    const role = item?.role;
    const content = typeof item?.content === 'string' ? item.content.trim().slice(0, 2000) : '';
    if (!['user', 'assistant'].includes(role) || !content) return null;
    return { role, content };
  }).filter(Boolean);
  if (!messages.length || messages[messages.length - 1].role !== 'user') throw new HttpError(400, 'Send a message first.');

  const upstream = await fetch('https://integrate.api.nvidia.com/v1/chat/completions', {
    method: 'POST',
    headers: { Authorization: `Bearer ${key}`, 'Content-Type': 'application/json' },
    body: JSON.stringify({
      model: 'nvidia/nemotron-3-ultra-550b-a55b',
      messages: [{ role: 'system', content: SYSTEM }, ...messages],
      temperature: 0.7,
      top_p: 0.95,
      max_tokens: 2048,
      stream: true,
      extra_body: { chat_template_kwargs: { enable_thinking: false } }
    })
  });
  if (!upstream.ok) {
    const detail = (await upstream.text()).slice(0, 500);
    console.error('NVIDIA chat error', upstream.status, detail);
    throw new HttpError(502, 'The AI provider could not respond. Please try again shortly.');
  }
  res.status(200);
  res.setHeader('Content-Type', 'text/event-stream; charset=utf-8');
  res.setHeader('Cache-Control', 'no-cache, no-transform');
  res.setHeader('Connection', 'keep-alive');
  res.setHeader('X-Accel-Buffering', 'no');
  if (!upstream.body) throw new HttpError(502, 'The AI provider returned no response stream.');
  const reader = upstream.body.getReader();
  try {
    while (true) {
      const { value, done } = await reader.read();
      if (done) break;
      res.write(Buffer.from(value));
    }
  } finally {
    res.end();
  }
});
