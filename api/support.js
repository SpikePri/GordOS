import { handler, HttpError, cleanEmail } from '../lib/core.js';

const recent = new Map();
const COOLDOWN_MS = 60_000;
// ntfy priority 5 is the highest (urgent) notification level.

export default handler(async (req, res) => {
  if (req.method !== 'POST') throw new HttpError(405, 'Method not allowed.');

  const body = req.body || {};
  if (String(body.website || '').trim()) return res.status(200).json({ ok: true });

  const name = String(body.name || '').trim().replace(/\s+/g, ' ');
  if (name.length < 2 || name.length > 80 || /[<>\r\n]/.test(name)) {
    throw new HttpError(400, 'Enter your full name.');
  }
  const email = cleanEmail(body.email);
  const reason = String(body.reason || '').trim().slice(0, 400);

  const now = Date.now();
  if (recent.has(email) && now - recent.get(email) < COOLDOWN_MS) {
    throw new HttpError(429, 'Please wait a minute before sending another request.');
  }
  recent.set(email, now);
  if (recent.size > 500) {
    for (const [key, at] of recent) if (now - at >= COOLDOWN_MS) recent.delete(key);
  }

  const topic = process.env.SUPPORT_NTFY_TOPIC;
  if (!topic) throw new HttpError(503, 'Support notifications are not configured yet. Please try again later.');

  const message = [
    'GORDOS ACCESS REQUEST',
    'Name: ' + name,
    'School email: ' + email,
    reason ? 'Reason: ' + reason : '',
    'Review this request before adding access.'
  ].filter(Boolean).join('\n').slice(0, 1500);

  const response = await fetch('https://ntfy.sh/' + encodeURIComponent(topic), {
    method: 'POST',
    headers: {
      'Title': 'GordOS access request',
      'Priority': '5',
      'Tags': 'rotating_light,inbox',
      'Content-Type': 'text/plain; charset=utf-8',
    },
    body: message,
  });
  if (!response.ok) {
    const detail = await response.text();
    console.error('ntfy support notification failed', response.status, detail.slice(0, 300));
    throw new HttpError(502, 'Could not send your request right now. Please try again later.');
  }
  res.status(200).json({ ok: true });
});
