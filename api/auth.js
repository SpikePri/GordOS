import nodemailer from 'nodemailer';
import { handler, HttpError, db, logEvent, roleOf, signedInEmail, cleanEmail, newCode, hashCode, sessionCookie, clearCookie } from '../lib/core.js';

const rpc = (name, args) => db(`rpc/${name}`, { method: 'POST', body: JSON.stringify(args) });

async function sendCode(email) {
  const { SMTP_USER: user, SMTP_PASS: pass, SMTP_HOST: host = 'smtp.gmail.com' } = process.env;
  if (!user || !pass) throw new HttpError(500, 'Email sending is not configured.');
  // Same reply for everyone, so the page does not reveal who is on the list.
  if (!(await roleOf(email))) return;
  const code = newCode();
  // False means a code was sent too recently or too often.
  if (!(await rpc('request_code', { p_email: email, p_hash: hashCode(email, code) }))) return;
  await nodemailer.createTransport({ host, port: 465, secure: true, auth: { user, pass } }).sendMail({
    from: `GordOS <${user}>`,
    to: email,
    subject: 'Your GordOS sign-in code',
    text: `Your code is ${code}. It expires in 10 minutes. If you did not ask for it, ignore this email.`,
  });
}

export default handler(async (req, res) => {
  if (req.method === 'GET') {
    const email = await signedInEmail(req);
    return res.status(200).json({ email, role: await roleOf(email) });
  }
  if (req.method === 'DELETE') {
    res.setHeader('Set-Cookie', clearCookie());
    return res.status(200).json({ ok: true });
  }
  if (req.method !== 'POST') throw new HttpError(405, 'Method not allowed.');

  const email = cleanEmail(req.body?.email);
  if (req.body?.code === undefined) {
    await sendCode(email);
    return res.status(200).json({ ok: true });
  }
  const code = String(req.body.code).trim();
  if (!/^\d{6}$/.test(code) || !(await rpc('verify_code', { p_email: email, p_hash: hashCode(email, code) }))) {
    throw new HttpError(401, 'Wrong or expired code.');
  }
  res.setHeader('Set-Cookie', await sessionCookie(email));
  await logEvent(email, 'login');
  res.status(200).json({ email, role: await roleOf(email) });
});
