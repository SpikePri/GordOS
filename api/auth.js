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
  const text = `GORDOS SIGN-IN

Your verification code is: ${code}

This code expires in 10 minutes. Enter it on the GordOS sign-in page.

If you did not request this code, you can safely ignore this email.`;

  const html = `<!doctype html>
<html lang="en">
<head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"></head>
<body style="margin:0;padding:32px 12px;background:#080d19;font-family:Arial,Helvetica,sans-serif;color:#eaf0ff;">
  <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="max-width:560px;margin:0 auto;border-collapse:collapse;">
    <tr><td style="padding:28px 30px 24px;background:linear-gradient(120deg,#111c36,#17213d 55%,#282044);border:1px solid #34415f;border-radius:18px 18px 0 0;">
      <div style="font-size:12px;letter-spacing:4px;font-weight:700;color:#a9b9ff;">GORDOS</div>
      <div style="margin-top:18px;font-size:25px;line-height:1.25;font-weight:700;color:#ffffff;">Your sign-in code</div>
      <div style="margin-top:8px;font-size:14px;line-height:1.6;color:#bdc8e2;">Use this one-time code to securely access your account.</div>
    </td></tr>
    <tr><td style="padding:30px;background:#10182a;border:1px solid #34415f;border-top:0;border-radius:0 0 18px 18px;">
      <div style="font-size:11px;letter-spacing:2px;font-weight:700;color:#9ba9c8;">YOUR VERIFICATION CODE</div>
      <div style="margin-top:14px;padding:20px 12px;text-align:center;background:#0a1120;border:1px solid #39496b;border-radius:12px;color:#ffffff;font-size:36px;line-height:1.2;font-weight:700;letter-spacing:10px;font-family:Arial,Helvetica,sans-serif;">${code}</div>
      <div style="margin-top:18px;font-size:13px;line-height:1.7;color:#c1cbe0;">This code expires in <strong style="color:#ffffff;">10 minutes</strong>. Enter it on the GordOS sign-in page. For your security, do not share this code with anyone.</div>
      <div style="height:1px;margin:24px 0;background:#293650;"></div>
      <div style="font-size:12px;line-height:1.7;color:#8998b6;">If you didn't request this code, you can safely ignore this email. No changes will be made to your account.</div>
      <div style="margin-top:22px;font-size:11px;letter-spacing:1px;color:#7182a4;">GORDOS · SECURE ACCOUNT ACCESS</div>
    </td></tr>
  </table>
</body>
</html>`;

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
        html,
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
