import { handler, signedInEmail, db, HttpError, ADMIN } from '../lib/core.js';

export default handler(async (req, res) => {
  const email = await signedInEmail(req);

  if (req.method === 'GET') {
    const rows = await db('announcements?select=*&order=pinned.desc,created_at.desc&or=(expires_at.is.null,expires_at.gt.now())');
    const reads = await db(`notification_reads?email=eq.${encodeURIComponent(email)}&select=announcement_id`);
    const readIds = new Set((reads || []).map(r => r.announcement_id));
    const withRead = (rows || []).map(a => ({ ...a, read: readIds.has(a.id) }));
    return res.status(200).json({ announcements: withRead });
  }

  if (req.method === 'POST' && (req.url || '').includes('action=read')) {
    const { id } = req.body || {};
    if (!id) throw new HttpError(400, 'Missing id.');
    await db('notification_reads', {
      method: 'POST',
      body: JSON.stringify({ email, announcement_id: id }),
      headers: { Prefer: 'resolution=ignore-duplicates' },
    });
    return res.status(200).json({ ok: true });
  }

  if (email !== ADMIN) throw new HttpError(403, 'Admins only.');

  if (req.method === 'POST') {
    const { title, body, pinned = false, expires_at } = req.body || {};
    if (!title?.trim() || !body?.trim()) throw new HttpError(400, 'Title and body required.');
    const row = await db('announcements', {
      method: 'POST',
      body: JSON.stringify({ title: title.trim(), body: body.trim(), pinned, author_email: email, expires_at: expires_at || null }),
      headers: { Prefer: 'return=representation' },
    });
    return res.status(201).json(Array.isArray(row) ? row[0] : row);
  }

  if (req.method === 'PATCH') {
    const { id, ...updates } = req.body || {};
    if (!id) throw new HttpError(400, 'Missing id.');
    const allowed = {};
    if ('pinned' in updates) allowed.pinned = !!updates.pinned;
    if ('title' in updates) allowed.title = String(updates.title).trim();
    if ('body' in updates) allowed.body = String(updates.body).trim();
    if ('expires_at' in updates) allowed.expires_at = updates.expires_at || null;
    await db(`announcements?id=eq.${id}`, { method: 'PATCH', body: JSON.stringify(allowed) });
    return res.status(200).json({ ok: true });
  }

  if (req.method === 'DELETE') {
    const { id } = req.body || {};
    if (!id) throw new HttpError(400, 'Missing id.');
    await db(`announcements?id=eq.${id}`, { method: 'DELETE', body: '' });
    return res.status(200).json({ ok: true });
  }

  throw new HttpError(405, 'Method not allowed.');
});
