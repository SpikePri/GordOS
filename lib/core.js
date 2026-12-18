import { createHmac, randomInt } from 'crypto';
import { SignJWT, jwtVerify } from 'jose';

export const DOMAIN = (process.env.SCHOOL_DOMAIN || 'graniteschools.org').toLowerCase();
export const ADMIN = (process.env.ADMIN_EMAIL || '').trim().toLowerCase();
const COOKIE = '__Host-session';
const HOURS = 8;

export class HttpError extends Error {
  constructor(status, message) { super(message); this.status = status; }
}

function secret() {
  const s = process.env.SESSION_SECRET || '';
  if (s.length < 32) throw new HttpError(500, 'SESSION_SECRET must be at least 32 characters.');
  return new TextEncoder().encode(s);
}

export function cleanEmail(value, { allowExternal = false } = {}) {
  const email = String(value || '').trim().toLowerCase();
  const [name, domain, extra] = email.split('@');
  const validLocal = /^[a-z0-9.!#$%&'*+/=?^_`{|}~-]+$/.test(name || '');
  const validDomain = /^[a-z0-9.-]+\.[a-z]{2,}$/i.test(domain || '');
  if (!name || !domain || extra !== undefined || !validLocal || !validDomain || (!allowExternal && domain !== DOMAIN)) {
    throw new HttpError(400, allowExternal ? 'Enter a valid email address.' : `Enter an @${DOMAIN} email.`);
  }
  return email;
}

export const newCode = () => String(randomInt(0, 1_000_000)).padStart(6, '0');
export const hashCode = (email, code) => createHmac('sha256', secret()).update(`${email}:${code}`).digest('hex');

const cookie = (value, age) => `${COOKIE}=${value}; Path=/; HttpOnly; Secure; SameSite=Strict; Max-Age=${age}`;
export const clearCookie = () => cookie('', 0);
export async function sessionCookie(email) {
  const token = await new SignJWT({ email }).setProtectedHeader({ alg: 'HS256' }).setExpirationTime(`${HOURS}h`).sign(secret());
  return cookie(token, HOURS * 3600);
}

export async function signedInEmail(req) {
  const token = (req.headers.cookie || '').split(/;\s*/).find((c) => c.startsWith(`${COOKIE}=`))?.slice(COOKIE.length + 1);
  if (!token) throw new HttpError(401, 'Please sign in.');
  const key = secret();
  try {
    return (await jwtVerify(token, key, { algorithms: ['HS256'] })).payload.email;
  } catch {
    throw new HttpError(401, 'Your session expired. Please sign in again.');
  }
}

export async function db(path, options = {}) {
  const { SUPABASE_URL: url, SUPABASE_SERVICE_KEY: key } = process.env;
  if (!url || !key) throw new HttpError(500, 'Database is not configured.');
  const r = await fetch(`${url.replace(/\/$/, '')}/rest/v1/${path}`, {
    ...options,
    headers: { apikey: key, Authorization: `Bearer ${key}`, 'Content-Type': 'application/json', ...options.headers },
  });
  if (!r.ok) { console.error(await r.text()); throw new HttpError(502, 'Database error.'); }
  const text = await r.text();
  return text ? JSON.parse(text) : null;
}

// Best effort: a tracking failure must never block sign-in or the document.
export async function logEvent(email, kind) {
  try { await db('usage_events', { method: 'POST', body: JSON.stringify({ email, kind }) }); } catch { /* ignore */ }
}

export async function roleOf(email) {
  if (email === ADMIN) return 'admin';
  const rows = await db(`doc_allowed?email=eq.${encodeURIComponent(email)}&select=email`);
  return rows.length ? 'viewer' : null;
}

export const handler = (fn) => async (req, res) => {
  res.setHeader('Cache-Control', 'no-store');
  try {
    await fn(req, res);
  } catch (e) {
    if (!(e instanceof HttpError)) console.error(e);
    res.status(e.status || 500).json({ error: e instanceof HttpError ? e.message : 'Something went wrong.' });
  }
};
