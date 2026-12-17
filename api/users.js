import { handler, signedInEmail, db, HttpError, ADMIN, cleanEmail } from '../lib/core.js';

export default handler(async (req, res) => {
  if ((await signedInEmail(req)) !== ADMIN) throw new HttpError(403, 'Admins only.');

  if (req.method === 'GET') {
    return res.status(200).json({ users: await db('doc_allowed?select=email&order=added_at.desc') });
  }

  const email = cleanEmail(req.body?.email);

  if (req.method === 'POST') {
    await db('doc_allowed?on_conflict=email', {
      method: 'POST',
      headers: { Prefer: 'resolution=ignore-duplicates' },
      body: JSON.stringify({ email }),
    });
  } else if (req.method === 'DELETE') {
    await db(`doc_allowed?email=eq.${encodeURIComponent(email)}`, { method: 'DELETE' });
  } else {
    throw new HttpError(405, 'Method not allowed.');
  }
  res.status(200).json({ ok: true });
});
