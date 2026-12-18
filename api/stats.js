import { handler, signedInEmail, db, HttpError, ADMIN } from '../lib/core.js';

export default handler(async (req, res) => {
  if ((await signedInEmail(req)) !== ADMIN) throw new HttpError(403, 'Admins only.');
  const summary = await db('rpc/usage_summary', { method: 'POST', body: '{}' });
  // Old rows are cleared whenever the admin opens the panel.
  await db('rpc/prune_usage', { method: 'POST', body: '{}' }).catch(() => {});
  res.status(200).json(summary);
});
