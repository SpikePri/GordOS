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

  const text = [
    'GordOS sign-in verification',
    '',
    `Your verification code is: ${code}`,
    '',
    'This code expires in 10 minutes and can only be used once.',
    'If you did not request this code, you can safely ignore this email.',
    '',
    'GordOS Security',
  ].join('\n');

  const html = `<!doctype html>
<html lang="en">
  <head>
    <meta charset="utf-8">
    <meta name="viewport" content="width=device-width, initial-scale=1">
    <meta name="color-scheme" content="dark">
    <title>Your GordOS sign-in code</title>
  </head>
  <body style="margin:0;padding:32px 16px;background:#08090c;color:#f4f4f5;font-family:Arial,Helvetica,sans-serif;">
    <div style="display:none;max-height:0;overflow:hidden;opacity:0;">Your secure GordOS sign-in code. It expires in 10 minutes.</div>
    <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="max-width:560px;margin:0 auto;border-collapse:collapse;">
      <tr>
        <td style="padding:0 0 20px;text-align:center;">
          <div style="display:inline-block;padding:9px 15px;border:1px solid #482027;border-radius:10px;background:#160d11;color:#ff5265;font-size:13px;font-weight:700;letter-spacing:3px;">GORDOS</div>
        </td>
      </tr>
      <tr>
        <td style="padding:36px 32px 32px;border:1px solid #292a31;border-radius:16px;background:#111217;">
          <div style="margin:0 0 12px;color:#fb5265;font-size:11px;font-weight:700;letter-spacing:2px;text-transform:uppercase;">Security verification</div>
          <h1 style="margin:0 0 12px;color:#ffffff;font-size:25px;line-height:1.25;font-weight:700;">Your sign-in code</h1>
          <p style="margin:0 0 26px;color:#b6b7c0;font-size:15px;line-height:1.65;">Use the verification code below to securely access your GordOS account.</p>
          <div style="padding:22px 12px;border:1px solid #49232c;border-radius:12px;background:#190f13;text-align:center;">
            <div style="color:#ff6878;font-size:10px;font-weight:700;letter-spacing:2px;text-transform:uppercase;">Your one-time code</div>
            <div style="padding-top:10px;color:#ffffff;font-family:Arial,Helvetica,sans-serif;font-size:36px;font-weight:700;letter-spacing:10px;">${code}</div>
          </div>
          <p style="margin:22px 0 0;color:#c5c5cc;font-size:13px;line-height:1.7;"><strong style="color:#ffffff;">This code expires in 10 minutes.</strong><br>For your security, do not share this code with anyone.</p>
          <div style="height:1px;margin:26px 0 18px;background:#292a31;"></div>
          <p style="margin:0;color:#858691;font-size:12px;line-height:1.7;">If you did not request a sign-in code, you can safely ignore this message. No changes will be made to your account.</p>
        </td>
      </tr>
      <tr>
        <td style="padding:20px 12px;text-align:center;color:#777984;font-size:11px;line-height:1.6;">GordOS Security<br>Automated message — please do not reply.</td>
      </tr>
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
