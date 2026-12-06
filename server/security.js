// Passcodes, QR keys, sessions, rate limiting and role checks.
import crypto from 'node:crypto';
import { config } from './config.js';
import { db } from './db.js';

const sha256 = (s) => crypto.createHash('sha256').update(s).digest();
const hmac = (s) => crypto.createHmac('sha256', config.pepper).update(s).digest('hex');
const aesKey = crypto.scryptSync(config.pepper, 'classbook-card-key', 32);

/* ---------- Encryption (so a student can see their own passcode again) ---------- */
export function encrypt(text) {
  const iv = crypto.randomBytes(12);
  const cipher = crypto.createCipheriv('aes-256-gcm', aesKey, iv);
  const data = Buffer.concat([cipher.update(text, 'utf8'), cipher.final()]);
  return [iv, cipher.getAuthTag(), data].map((b) => b.toString('base64url')).join('.');
}
export function decrypt(blob) {
  const [iv, tag, data] = blob.split('.').map((s) => Buffer.from(s, 'base64url'));
  const decipher = crypto.createDecipheriv('aes-256-gcm', aesKey, iv);
  decipher.setAuthTag(tag);
  return Buffer.concat([decipher.update(data), decipher.final()]).toString('utf8');
}

/* ---------- Passcodes: 10 characters, no look-alikes (0/O, 1/I) ---------- */
const ALPHABET = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789'; // 32 characters → 50 bits
export function newPasscode() {
  const bytes = crypto.randomBytes(10);
  const chars = [...bytes].map((b) => ALPHABET[b % 32]).join('');
  return `${chars.slice(0, 5)}-${chars.slice(5)}`;
}
export const normalizePasscode = (s) => String(s || '').toUpperCase().replace(/[^A-Z0-9]/g, '');
export const passcodeHash = (s) => hmac(`pass:${normalizePasscode(s)}`);

/* ---------- QR keys: 192-bit random token inside the QR code ---------- */
export const newQrToken = () => crypto.randomBytes(24).toString('base64url');
export const qrHash = (t) => hmac(`qr:${t}`);
export const qrUrl = (t) => `${config.publicUrl}/k/${t}`;

/** Creates a fresh card (passcode + QR) and the columns to store for it. */
export function newCard() {
  const passcode = newPasscode();
  const qrToken = newQrToken();
  return {
    passcode,
    qrToken,
    columns: {
      passcode_hash: passcodeHash(passcode),
      passcode_enc: encrypt(passcode),
      qr_hash: qrHash(qrToken),
      qr_enc: encrypt(qrToken),
    },
  };
}

/** Constant-time comparison so the teacher code can't be guessed by timing. */
export function safeEqual(a, b) {
  return crypto.timingSafeEqual(sha256(String(a)), sha256(String(b)));
}

/* ---------- Sessions (random token in an httpOnly cookie) ---------- */
const HOURS = 3600e3;
export function createSession(res, { role, studentId = null, teacherName = null, teacherId = null, isAdmin = false }) {
  const token = crypto.randomBytes(32).toString('base64url');
  const ttl = role === 'teacher' ? 12 * HOURS : 30 * 24 * HOURS;
  db.prepare('INSERT INTO sessions (token_hash, role, student_id, teacher_name, teacher_id, is_admin, expires_at) VALUES (?, ?, ?, ?, ?, ?, ?)')
    .run(hmac(`sid:${token}`), role, studentId, teacherName, teacherId, isAdmin ? 1 : 0, Date.now() + ttl);
  res.cookie('sid', token, {
    httpOnly: true,       // JavaScript in the page can't read it
    sameSite: 'lax',      // other sites can't use it
    secure: config.production || res.req.secure, // https only when the site is on https (e.g. the share link)
    maxAge: ttl,
    path: '/',
  });
}

export function destroySession(req, res) {
  const token = req.cookies?.sid;
  if (token) db.prepare('DELETE FROM sessions WHERE token_hash = ?').run(hmac(`sid:${token}`));
  res.clearCookie('sid', { path: '/' });
}

export function loadSession(req, _res, next) {
  const token = req.cookies?.sid;
  if (token) {
    const s = db.prepare('SELECT * FROM sessions WHERE token_hash = ? AND expires_at > ?')
      .get(hmac(`sid:${token}`), Date.now());
    if (s && s.role === 'teacher') {
      // Who exactly is this teacher? (The head teacher signs in with the admin code.)
      if (s.is_admin) {
        req.session = s;
        req.teacher = { id: null, name: s.teacher_name, isAdmin: true, subjects: [] };
      } else {
        const t = s.teacher_id && db.prepare('SELECT * FROM teachers WHERE id = ? AND active = 1').get(s.teacher_id);
        if (t) {
          req.session = s;
          req.teacher = { id: t.id, name: t.name, isAdmin: false, subjects: JSON.parse(t.subjects) };
        }
      }
    } else if (s) req.session = s;
  }
  next();
}

/* ---------- Teacher accounts ---------- */
export const teacherPasscodeHash = (s) => hmac(`tpass:${normalizePasscode(s)}`);
export function endTeacherSessions(teacherId) {
  db.prepare("DELETE FROM sessions WHERE role = 'teacher' AND teacher_id = ?").run(teacherId);
}
/** May this teacher change grades / homework in this subject? (Admin and "all subjects" teachers: yes.) */
export const canTeach = (req, subjectId) =>
  !!req.teacher && (req.teacher.isAdmin || !req.teacher.subjects.length || req.teacher.subjects.includes(Number(subjectId)));

/** Ends every session of a student (used when their card is reset). */
export function endStudentSessions(studentId) {
  db.prepare("DELETE FROM sessions WHERE role = 'student' AND student_id = ?").run(studentId);
}

/* ---------- Role checks: the server decides, not the URL ---------- */
export const isStudent = (req) => req.session?.role === 'student';
export const isTeacher = (req) => req.session?.role === 'teacher';

export const studentPage = (req, res, next) => (isStudent(req) ? next() : res.redirect('/login'));
export const teacherPage = (req, res, next) => (isTeacher(req) ? next() : res.redirect('/teacher/login'));
export const studentApi = (req, res, next) =>
  isStudent(req) ? next() : res.status(401).json({ error: 'Sign in with your card to continue.' });
export const adminPage = (req, res, next) => (req.teacher?.isAdmin ? next() : res.redirect('/teacher'));
export const adminApi = (req, res, next) =>
  req.teacher?.isAdmin ? next() : res.status(403).json({ error: 'Only the head teacher can do this.' });
export const teacherApi = (req, res, next) =>
  isTeacher(req) ? next() : res.status(403).json({ error: 'Only teachers can do this.' });
export const anyUserApi = (req, res, next) =>
  req.session ? next() : res.status(401).json({ error: 'Sign in to continue.' });

/* ---------- Who is this visitor? ----------
   Behind the free Cloudflare share link every request arrives from this PC
   (127.0.0.1), so use the visitor's real address Cloudflare passes along —
   but only when the request really came through the local tunnel. */
const LOCAL = new Set(['127.0.0.1', '::1', '::ffff:127.0.0.1']);
export function clientIp(req) {
  const cf = req.get('cf-connecting-ip');
  if (cf && LOCAL.has(req.socket.remoteAddress)) return cf.slice(0, 64);
  return req.ip;
}

/* ---------- Rate limiting: stops people guessing passcodes ----------
   Counts failures (req.fail()). With countAll, every request counts —
   used to cap how many profiles one visitor can create. */
const buckets = new Map();
export function limiter({ max = 8, windowMin = 15, countAll = false, name = '' } = {}) {
  return (req, res, next) => {
    const key = `${clientIp(req)}|${name || req.path}`;
    const now = Date.now();
    let b = buckets.get(key);
    if (!b || b.reset < now) {
      b = { fails: 0, reset: now + windowMin * 60e3 };
      buckets.set(key, b);
    }
    if (b.fails >= max) {
      const mins = Math.ceil((b.reset - now) / 60e3);
      return res.status(429).json({ error: `Too many tries. Wait ${mins} minute${mins > 1 ? 's' : ''} and try again.` });
    }
    if (countAll) b.fails += 1;
    req.fail = () => { b.fails += 1; };
    next();
  };
}

/* ---------- Housekeeping: forget expired lockouts and sign-ins ---------- */
setInterval(() => {
  const now = Date.now();
  for (const [k, b] of buckets) if (b.reset < now) buckets.delete(k);
  db.prepare('DELETE FROM sessions WHERE expires_at < ?').run(now);
}, 10 * 60e3).unref();

/** Rejects POST/PUT/PATCH that are not JSON — blocks cross-site form attacks.
    DELETE has no body; browsers never send it cross-site without permission. */
export function jsonOnly(req, res, next) {
  if (['POST', 'PUT', 'PATCH'].includes(req.method) && req.path.startsWith('/api/')) {
    if (!req.is('application/json')) return res.status(415).json({ error: 'Send JSON.' });
  }
  next();
}
