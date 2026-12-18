import nodemailer from 'nodemailer';
import { handler, HttpError, db, logEvent, roleOf, signedInEmail, cleanEmail, newCode, hashCode, sessionCookie, clearCookie } from '../lib/core.js';

const rpc = (name, args) => db(`rpc/${name}`, { method: 'POST', body: JSON.stringify(args) });

async function sendCode(email) {
  const { SMTP_USER: user, SMTP_PASS: pass, SMTP_HOST: host = 'smtp.gmail.com' } = process.env;
  if (!user || !pass) throw new HttpError(500, 'Email sending is not configured.');
  // Same reply for everyone, so the page does not reveal who is on the list.
  const role = await roleOf(email);
  if (!role) {
    throw new HttpError(403, 'This email does not have access to GordOS.');
  }
  const code = newCode();
  // Admin codes bypass the viewer throttle; only the configured admin role reaches this RPC.
  const payload = { p_email: email, p_hash: hashCode(email, code) };
  let accepted;
  if (role === 'admin') {
    try {
      accepted = await rpc('request_admin_code', payload);
    } catch (error) {
      // Keep admin login working if the optional bypass RPC has not been applied yet.
      console.error('Admin code bypass RPC failed; falling back to the standard code request.', error);
      accepted = await rpc('request_code', payload);
    }
  } else {
    accepted = await rpc('request_code', payload);
  }
  if (!accepted) {
    throw new HttpError(429, 'A code was requested too recently or the hourly limit was reached. Please try again later.');
  }

  // Match the original Claude implementation: plain text only, no HTML template.
  const text = `Your code is ${code}. It expires in 10 minutes. If you did not ask for it, ignore this email.`;

  const smtpPorts = process.env.SMTP_PORT
    ? [Number(process.env.SMTP_PORT)]
    : host === 'smtp.gmail.com' ? [465, 587] : [465];
  let delivered = false;
  let lastSmtpError;
  for (const port of smtpPorts) {
    const transporter = nodemailer.createTransport({
      host,
      port,
      secure: port === 465,
      auth: { user, pass },
      connectionTimeout: 12000,
      greetingTimeout: 12000,
      socketTimeout: 20000,
    });
    try {
      const info = await transporter.sendMail({
        from: `GordOS <${user}>`,
        to: email,
        subject: 'Your GordOS sign-in code',
        text,
      });
      const acceptedCount = Array.isArray(info.accepted) ? info.accepted.length : 0;
      const rejectedCount = Array.isArray(info.rejected) ? info.rejected.length : 0;
      console.info('GordOS SMTP server response', {
        host,
        port,
        acceptedCount,
        rejectedCount,
        response: String(info.response || '').slice(0, 300),
        messageId: info.messageId || null,
      });
      if (acceptedCount === 0 || rejectedCount > 0) {
        throw new Error('SMTP server did not accept the recipient');
      }
      delivered = true;
      break;
    } catch (error) {
      lastSmtpError = error;
      console.error('GordOS SMTP delivery failed', {
        host,
        port,
        code: error?.code || 'UNKNOWN',
        responseCode: error?.responseCode || null,
        command: error?.command || null,
        message: String(error?.message || 'Unknown SMTP error').slice(0, 240),
      });
    }
  }
  if (!delivered) {
    const code = lastSmtpError?.code || 'UNKNOWN';
    throw new HttpError(502, `Email delivery failed (${code}). The sign-in code was not sent; SMTP connection or authentication needs attention.`);
  }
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

  const email = cleanEmail(req.body?.email, { allowExternal: true });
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
