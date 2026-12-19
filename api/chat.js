import { handler, signedInEmail, db, HttpError } from '../lib/core.js';

// Simple polling chat backed by a Supabase table.
// Messages are stored with a 24h TTL enforced on GET.

export default handler(async (req, res) => {
  const email = await signedInEmail(req);

  if (req.method === 'GET') {
    // ?since=<iso> returns only messages newer than that timestamp
    const since = req.query?.since || req.url?.split('since=')[1]?.split('&')[0];
    let path = 'chat_messages?select=id,email,display_name,body,created_at&order=created_at.asc&limit=200';
    if (since) path += `&created_at=gt.${encodeURIComponent(since)}`;
    // Also prune old messages (best-effort)
    db('chat_messages?created_at=lt.now()-interval%20%271%20day%27', { method: 'DELETE', body: '' }).catch(() => {});
    const rows = await db(path);
    // Count online users (anyone with a usage_event in last 90s)
    const online = await db('usage_events?select=email&at=gt.now()-interval%20%2790%20seconds%27&kind=in.(doc_view,doc_ping,chat_ping)').catch(() => []);
    const onlineSet = new Set((online || []).map(r => r.email));
    return res.status(200).json({ messages: rows || [], online: onlineSet.size });
  }

  if (req.method === 'POST') {
    const { body, display_name } = req.body || {};
    if (!body?.trim()) throw new HttpError(400, 'Message cannot be empty.');
    const text = String(body).trim().slice(0, 500);
    const name = String(display_name || '').slice(0, 32) || null;
    // Log a chat_ping so this user shows as online
    db('usage_events', { method: 'POST', body: JSON.stringify({ email, kind: 'chat_ping' }) }).catch(() => {});
    const row = await db('chat_messages', {
      method: 'POST',
      body: JSON.stringify({ email, display_name: name, body: text }),
      headers: { Prefer: 'return=representation' },
    });
    return res.status(201).json(Array.isArray(row) ? row[0] : row);
  }

  throw new HttpError(405, 'Method not allowed.');
});
