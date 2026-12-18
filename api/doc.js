import { GoogleAuth } from 'google-auth-library';
import { handler, signedInEmail, roleOf, logEvent, HttpError } from '../lib/core.js';

export default handler(async (req, res) => {
  const email = await signedInEmail(req);
  if (!(await roleOf(email))) throw new HttpError(403, 'Access not granted.');
  // The page pings every 30 seconds while the document is open: that is reading time.
  if (req.method === 'POST') {
    await logEvent(email, 'doc_ping');
    return res.status(200).json({ ok: true });
  }
  if (req.method !== 'GET') throw new HttpError(405, 'Method not allowed.');

  const { GOOGLE_DOC_ID: id, GOOGLE_SERVICE_ACCOUNT_JSON: json, DOC_EMBED_URL: embed } = process.env;
  if (id && json) {
    const auth = new GoogleAuth({ credentials: JSON.parse(json), scopes: ['https://www.googleapis.com/auth/drive.readonly'] });
    const token = await auth.getAccessToken();
    const r = await fetch(`https://www.googleapis.com/drive/v3/files/${encodeURIComponent(id)}/export?mimeType=text/html`, {
      headers: { Authorization: `Bearer ${token}` },
    });
    if (!r.ok) { console.error(await r.text()); throw new HttpError(502, 'Could not load the document.'); }
    const html = await r.text();
    await logEvent(email, 'doc_view');
    return res.status(200).json({ html });
  }
  if (embed?.startsWith('https://docs.google.com/')) {
    await logEvent(email, 'doc_view');
    return res.status(200).json({ url: embed });
  }
  throw new HttpError(500, 'No document is configured.');
});
