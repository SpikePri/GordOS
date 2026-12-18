import { handler, HttpError, signedInEmail } from '../lib/core.js';

const SYSTEM = `You are the GordOS assistant, a helpful support assistant inside a private portal. Help signed-in users with general questions and GordOS navigation, login, verification, and access-request troubleshooting.

FILE ATTACHMENTS: GordOS extracts readable text from uploaded files and includes that text directly inside the user's message, marked with [Attached file: filename]. Treat everything after that marker as the contents of the uploaded file. You CAN read and analyze that supplied text. Answer questions about it, summarize it, extract details, compare sections, and explain it. Do not claim that no document was uploaded or that you cannot access documents when an [Attached file: ...] marker and its contents are present. If the user refers to a file but no attachment marker or file content is present in the conversation, explain that no readable attachment content reached you and ask them to attach it again. Some scanned/image-only or complex-layout content may not extract completely; be transparent about missing text.

Be friendly, concise, and clear. Never claim you can change access, reset accounts, or perform admin actions. Never ask for passwords, one-time codes, API keys, or other secrets.`;

export default handler(async (req, res) => {
  if (req.method !== 'POST') throw new HttpError(405, 'Method not allowed.');
  await signedInEmail(req);
  const key = process.env.NVIDIA_API_KEY;
  if (!key) throw new HttpError(503, 'AI chat is not configured yet.');
  const incoming = Array.isArray(req.body?.messages) ? req.body.messages : [];
  const messages = incoming.slice(-12).map((item) => {
    const role = item?.role;
    const content = typeof item?.content === 'string' ? item.content.trim().slice(0, 40000) : '';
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
      stream: true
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
