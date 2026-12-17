import { GoogleAuth } from 'google-auth-library';
import { handler, signedInEmail, roleOf, HttpError } from '../lib/core.js';

export default handler(async (req, res) => {
  if (!(await roleOf(await signedInEmail(req)))) throw new HttpError(403, 'Access not granted.');

  const { GOOGLE_DOC_ID: id, GOOGLE_SERVICE_ACCOUNT_JSON: json, DOC_EMBED_URL: embed } = process.env;
  if (id && json) {
    const auth = new GoogleAuth({ credentials: JSON.parse(json), scopes: ['https://www.googleapis.com/auth/drive.readonly'] });
    const token = await auth.getAccessToken();
    const r = await fetch(`https://www.googleapis.com/drive/v3/files/${encodeURIComponent(id)}/export?mimeType=text/html`, {
      headers: { Authorization: `Bearer ${token}` },
    });
    if (!r.ok) { console.error(await r.text()); throw new HttpError(502, 'Could not load the document.'); }
    return res.status(200).json({ html: await r.text() });
  }
  if (embed?.startsWith('https://docs.google.com/')) return res.status(200).json({ url: embed });
  throw new HttpError(500, 'No document is configured.');
});
