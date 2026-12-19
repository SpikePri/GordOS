import { handler, signedInEmail, db, HttpError, ADMIN } from '../lib/core.js';

export default handler(async (req, res) => {
  const email = await signedInEmail(req);

  if (req.method === 'GET') {
    if ((req.url || '').includes('all=1')) {
      if (email !== ADMIN) throw new HttpError(403, 'Admins only.');
      const rows = await db('user_profiles?select=*');
      return res.status(200).json({ profiles: rows || [] });
    }
    const rows = await db(`user_profiles?email=eq.${encodeURIComponent(email)}&select=*`);
    const profile = Array.isArray(rows) && rows.length ? rows[0] : {};
    return res.status(200).json({ profile });
  }

  if (req.method === 'PUT') {
    const { display_name, status_message, accent_color, layout_compact, dashboard_layout, notes } = req.body || {};
    const update = { email, updated_at: new Date().toISOString() };
    if (display_name !== undefined) update.display_name = String(display_name || '').slice(0, 32) || null;
    if (status_message !== undefined) update.status_message = String(status_message || '').slice(0, 80) || null;
    if (accent_color !== undefined) update.accent_color = /^#[0-9a-fA-F]{6}$/.test(accent_color) ? accent_color : null;
    if (layout_compact !== undefined) update.layout_compact = !!layout_compact;
    if (dashboard_layout !== undefined) update.dashboard_layout = Array.isArray(dashboard_layout) ? dashboard_layout : null;
    if (notes !== undefined) update.notes = String(notes || '').slice(0, 10000) || null;
    await db('user_profiles', {
      method: 'POST',
      body: JSON.stringify(update),
      headers: { Prefer: 'resolution=merge-duplicates' },
    });
    return res.status(200).json({ ok: true });
  }

  throw new HttpError(405, 'Method not allowed.');
});
