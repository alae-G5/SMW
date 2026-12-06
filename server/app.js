// Classbook server. Every page and every API route checks who you are here,
// on the server — changing the URL in the browser can't skip these checks.
import path from 'node:path';
import express from 'express';
import helmet from 'helmet';
import cookieParser from 'cookie-parser';
import QRCode from 'qrcode';
import crypto from 'node:crypto';

import { config, ROOT } from './config.js';
import { db, transaction } from './db.js';
import {
  newCard, newPasscode, encrypt, decrypt, passcodeHash, qrHash, safeEqual,
  teacherPasscodeHash, endTeacherSessions, canTeach, adminPage, adminApi,
  createSession, destroySession, loadSession, endStudentSessions,
  isStudent, isTeacher, studentPage, teacherPage, studentApi, teacherApi, anyUserApi,
  limiter, jsonOnly, clientIp,
} from './security.js';
import { QUIZ, validateAnswers } from './style.js';
import { AVATAR_KEYS, avatarSvg } from './avatars.js';
import { studentRow, publicProfile, fullReport, today } from './report.js';
import { isWeekend, statusOf } from './time.js';

const app = express();
// Online, the host's proxy sits in front of the app: trust it so each visitor's
// real IP is used for the "too many wrong passcodes" limit.
app.set('trust proxy', config.production ? 1 : 'loopback');
app.disable('x-powered-by');

app.use(helmet({
  contentSecurityPolicy: {
    useDefaults: true,
    directives: {
      'script-src': ["'self'"],
      'style-src': ["'self'", "'unsafe-inline'", 'https://fonts.googleapis.com'],
      'font-src': ["'self'", 'https://fonts.gstatic.com'],
      'img-src': ["'self'", 'data:', 'blob:'],
      'media-src': ["'self'", 'blob:'],
      'upgrade-insecure-requests': null,
    },
  },
  crossOriginEmbedderPolicy: false,
}));
app.use(express.json({ limit: '600kb' }));
app.use(cookieParser());
app.use(loadSession);
app.use(jsonOnly);

/* ---------------- Static files ---------------- */
const VIEWS = path.join(ROOT, 'views');
const view = (name) => (_req, res) => res.sendFile(path.join(VIEWS, `${name}.html`));

// Signed-in pages share one skeleton; each page's script fills #app.
const FONTS = 'https://fonts.googleapis.com/css2?family=Literata:opsz,wght@7..72,500;7..72,600&family=Schibsted+Grotesk:wght@400;500;600;700&display=swap';
const appPage = (script, title) => (_req, res) => res.type('html').send(`<!doctype html>
<html lang="en">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <title>${title} · Classbook</title>
  <meta name="color-scheme" content="light dark">
  <script src="/assets/js/theme.js"></script>
  <link rel="icon" href="/assets/img/favicon.svg">
  <link rel="preconnect" href="https://fonts.googleapis.com">
  <link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
  <link rel="stylesheet" href="${FONTS}">
  <link rel="stylesheet" href="/assets/css/app.css">
  ${script === 'teacher-import' ? '<script src="/vendor/xlsx.full.min.js" defer></script>' : ''}
  ${script === 'teacher-attendance' ? '<script src="/vendor/html5-qrcode.min.js" defer></script>' : ''}
  <script type="module" src="/assets/js/${script}.js"></script>
</head>
<body>
  <div class="shell"><main class="main"><div class="main-inner" id="app" aria-live="polite"><p class="faint">Loading…</p></div></main></div>
</body>
</html>`);

app.use('/assets', express.static(path.join(ROOT, 'public'), { maxAge: config.production ? '1h' : 0 }));
app.get('/vendor/html5-qrcode.min.js', (_req, res) =>
  res.sendFile(path.join(ROOT, 'node_modules/html5-qrcode/html5-qrcode.min.js')));
app.get('/vendor/xlsx.full.min.js', (_req, res) =>
  res.sendFile(path.join(ROOT, 'node_modules/xlsx/dist/xlsx.full.min.js')));

app.get('/avatars/:key.svg', (req, res) => {
  const svg = avatarSvg(req.params.key);
  if (!svg) return res.status(404).end();
  res.type('image/svg+xml').set('Cache-Control', 'public, max-age=86400').send(svg);
});

/* ---------------- Helpers ---------------- */
const clean = (v, max) => String(v ?? '').replace(/\s+/g, ' ').trim().slice(0, max);
const GENDERS = ['female', 'male', 'unsaid'];
// A short, one-way fingerprint of the visitor's network (never the address itself).
const ipTag = (req) => crypto.createHash('sha256').update(`${config.pepper}|${clientIp(req)}`).digest('hex').slice(0, 16);
/** Activity log: who did what (shown to the head teacher). */
const log = (req, action, detail = '') => db.prepare('INSERT INTO activity (at, teacher_id, teacher_name, action, detail) VALUES (?, ?, ?, ?, ?)')
  .run(new Date().toISOString(), req.teacher?.id ?? null, req.teacher?.name ?? '?', action, String(detail).slice(0, 300));
const NO_SUBJECT = 'You can only change grades and homework in your own subjects.';
// "Sara  BÉNALI" and "sara benali" count as the same name.
const sameName = (n) => String(n).normalize('NFD').replace(/\p{Diacritic}/gu, '').toLowerCase().replace(/\s+/g, ' ').trim();


function validAvatar(a) {
  if (typeof a !== 'string') return false;
  if (a.startsWith('preset:')) return AVATAR_KEYS.includes(a.slice(7));
  // Uploaded photos arrive already resized in the browser. Only JPEG/PNG/WebP, max ~400 KB.
  // The browser shrinks photos to 256×256 (~25 KB), so 150 KB is plenty.
  return a.length < 150_000 && /^data:image\/(jpeg|png|webp);base64,[A-Za-z0-9+/=]+$/.test(a);
}

// The QR code points at the address the site is being used from (localhost,
// a Cloudflare share link, …). Online hosting uses the fixed PUBLIC_URL instead.
function originOf(req) {
  if (config.production) return config.publicUrl;
  return `${req.protocol}://${req.get('host')}`;
}

async function cardFor(student, passcode, qrToken, origin = config.publicUrl) {
  const url = `${origin}/k/${qrToken}`;
  const qrSvg = await QRCode.toString(url, {
    type: 'svg', margin: 0, errorCorrectionLevel: 'M', color: { dark: '#17201B', light: '#0000' },
  });
  return {
    code: student.code, name: student.name, className: student.class_name, avatar: student.avatar,
    passcode, qrUrl: url, qrSvg,
  };
}

async function resetCard(studentId, origin) {
  const card = newCard();
  const c = card.columns;
  db.prepare('UPDATE students SET passcode_hash = ?, passcode_enc = ?, qr_hash = ?, qr_enc = ? WHERE id = ?')
    .run(c.passcode_hash, c.passcode_enc, c.qr_hash, c.qr_enc, studentId);
  endStudentSessions(studentId); // old card and old logins stop working
  return cardFor(studentRow('id', studentId), card.passcode, card.qrToken, origin);
}

const home = (req) => (isTeacher(req) ? '/teacher' : isStudent(req) ? '/home' : null);

/* ================================================================
   PAGES
   ================================================================ */
app.get('/', (req, res, next) => (home(req) ? res.redirect(home(req)) : next()), view('landing'));
app.get('/login', (req, res, next) => (isStudent(req) ? res.redirect('/home') : next()), view('login'));
app.get('/join', (req, res, next) => (isStudent(req) ? res.redirect('/home') : next()), view('join'));

app.get('/home', studentPage, appPage('home', 'Home'));
app.get('/people', (req, res, next) => (req.session ? next() : res.redirect('/login')), appPage('people', 'People'));
app.get('/u/:code', (req, res, next) => {
  if (isTeacher(req)) return res.redirect(`/teacher/student/${encodeURIComponent(req.params.code)}`);
  next();
}, studentPage, appPage('profile', 'Profile'));
app.get('/card', studentPage, appPage('card', 'My card'));
app.get('/homework', studentPage, appPage('homework', 'Homework'));
app.get('/settings', studentPage, appPage('settings', 'Edit profile'));

app.get('/teacher/login', (req, res, next) => (isTeacher(req) ? res.redirect('/teacher') : next()), view('teacher-login'));
app.get('/teacher', teacherPage, appPage('teacher', 'Classes'));
app.get('/teacher/class/:id', teacherPage, appPage('teacher-class', 'Gradebook'));
app.get('/teacher/student/:code', teacherPage, appPage('teacher-student', 'Student'));
app.get('/teacher/import', teacherPage, appPage('teacher-import', 'Import grades'));
app.get('/teacher/attendance', teacherPage, appPage('teacher-attendance', 'Attendance'));
app.get('/teacher/homework', teacherPage, appPage('teacher-homework', 'Homework'));
app.get('/teacher/staff', teacherPage, adminPage, appPage('teacher-staff', 'Staff'));

// Scanning a card with a phone camera opens this link and signs the student in.
app.get('/k/:token', limiter({ max: 20 }), (req, res) => {
  const s = db.prepare('SELECT id FROM students WHERE qr_hash = ?').get(qrHash(req.params.token));
  if (!s) { req.fail(); return res.redirect('/login?card=invalid'); }
  createSession(res, { role: 'student', studentId: s.id });
  res.set('Cache-Control', 'no-store').redirect('/home');
});

/* ================================================================
   PUBLIC API
   ================================================================ */
app.get('/api/session', (req, res) => {
  if (isTeacher(req)) {
    const subjects = db.prepare('SELECT id, name FROM subjects ORDER BY id').all()
      .filter((x) => canTeach(req, x.id));
    return res.json({ role: 'teacher', name: req.teacher.name, isAdmin: req.teacher.isAdmin, subjects });
  }
  if (isStudent(req)) {
    const s = studentRow('id', req.session.student_id);
    return res.json({ role: 'student', code: s.code, name: s.name, avatar: s.avatar, className: s.class_name, status: s.status });
  }
  res.json({ role: null });
});

app.post('/api/login/passcode', limiter(), (req, res) => {
  const s = db.prepare('SELECT id FROM students WHERE passcode_hash = ?').get(passcodeHash(req.body.passcode));
  if (!s) { req.fail(); return res.status(401).json({ error: 'That passcode doesn\'t match any card. Check for typos and try again.' }); }
  createSession(res, { role: 'student', studentId: s.id });
  res.json({ ok: true, redirect: '/home' });
});

app.post('/api/login/qr', limiter({ max: 20 }), (req, res) => {
  const match = String(req.body.text || '').match(/\/k\/([A-Za-z0-9_-]{20,64})/);
  const s = match && db.prepare('SELECT id FROM students WHERE qr_hash = ?').get(qrHash(match[1]));
  if (!s) { req.fail(); return res.status(401).json({ error: 'This QR code isn\'t a valid Classbook card, or it was replaced by a newer one.' }); }
  createSession(res, { role: 'student', studentId: s.id });
  res.json({ ok: true, redirect: '/home' });
});

// Teachers sign in with their own passcode. The head teacher uses the admin code
// (TEACHER_CODE in .env) and can create teacher accounts on the Staff page.
app.post('/api/teacher/login', limiter({ max: 5 }), (req, res) => {
  const code = String(req.body.code || '');
  if (safeEqual(code.trim(), config.teacherCode)) {
    createSession(res, { role: 'teacher', teacherName: 'Head teacher', isAdmin: true });
    return res.json({ ok: true, redirect: '/teacher' });
  }
  const t = db.prepare('SELECT id, name, active FROM teachers WHERE passcode_hash = ?').get(teacherPasscodeHash(code));
  if (!t || !t.active) {
    req.fail();
    return res.status(401).json({ error: t ? 'This teacher account is turned off. Ask the head teacher.' : 'That teacher passcode isn’t right.' });
  }
  createSession(res, { role: 'teacher', teacherId: t.id, teacherName: t.name });
  res.json({ ok: true, redirect: '/teacher' });
});

app.post('/api/logout', (req, res) => {
  destroySession(req, res);
  res.json({ ok: true });
});

app.get('/api/join/options', (_req, res) => {
  res.json({
    classes: db.prepare('SELECT id, name, grade FROM classes ORDER BY grade, name').all(),
    subjects: db.prepare('SELECT id, name FROM subjects ORDER BY id').all(),
    avatars: AVATAR_KEYS,
    quiz: QUIZ,
  });
});

app.post('/api/join', limiter({ max: 10 }), limiter({ max: 30, windowMin: 60, countAll: true, name: 'join-any' }), async (req, res) => {
  const b = req.body;
  if (!safeEqual(String(b.schoolCode || '').trim().toUpperCase(), config.schoolCode.toUpperCase())) {
    req.fail();
    return res.status(401).json({ error: 'Wrong school code. Ask your teacher for it.', field: 'schoolCode' });
  }
  const name = clean(b.name, 60);
  const about = clean(b.about, 280);
  const style = validateAnswers(b.quiz);
  const cls = db.prepare('SELECT id FROM classes WHERE id = ?').get(Number(b.classId));
  const fav = db.prepare('SELECT id FROM subjects WHERE id = ?').get(Number(b.favSubjectId));
  if (name.length < 2) return res.status(400).json({ error: 'Type your full name.', field: 'name' });
  if (!cls) return res.status(400).json({ error: 'Choose your class.', field: 'classId' });
  if (!GENDERS.includes(b.gender)) return res.status(400).json({ error: 'Choose an option for gender.', field: 'gender' });
  if (!validAvatar(b.avatar)) return res.status(400).json({ error: 'Choose a profile picture or upload a JPG/PNG.', field: 'avatar' });
  if (!fav) return res.status(400).json({ error: 'Pick your favourite subject.', field: 'favSubjectId' });
  if (!style) return res.status(400).json({ error: 'Answer all four study questions.', field: 'quiz' });

  const card = newCard();
  const id = transaction(() => {
    const next = db.prepare('SELECT COALESCE(MAX(id), 0) + 1001 AS n FROM students').get().n;
    const c = card.columns;
    // New profiles start as 'pending': invisible to classmates until a teacher approves them.
    return db.prepare(`INSERT INTO students
      (code, name, class_id, gender, avatar, about, fav_subject_id, style, passcode_hash, passcode_enc, qr_hash, qr_enc, status, joined_from)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'pending', ?)`)
      .run(`S-${next}`, name, cls.id, b.gender, b.avatar, about, fav.id, JSON.stringify(style),
        c.passcode_hash, c.passcode_enc, c.qr_hash, c.qr_enc, ipTag(req)).lastInsertRowid;
  });
  createSession(res, { role: 'student', studentId: Number(id) });
  res.json({ ok: true, card: await cardFor(studentRow('id', Number(id)), card.passcode, card.qrToken, originOf(req)) });
});

/* ================================================================
   STUDENT API (also used by parents — same card)
   ================================================================ */
app.get('/api/me', studentApi, (req, res) => {
  res.json(fullReport(studentRow('id', req.session.student_id)));
});

app.patch('/api/me', studentApi, (req, res) => {
  const s = studentRow('id', req.session.student_id);
  const b = req.body;
  // Names can't be changed by students (stops someone renaming themselves into another person).
  if (b.name !== undefined && clean(b.name, 60) !== s.name) {
    return res.status(403).json({ error: 'Only a teacher can change your name. Ask one if it’s wrong.', field: 'name' });
  }
  const name = s.name;
  const about = b.about !== undefined ? clean(b.about, 280) : s.about;
  const gender = b.gender ?? s.gender;
  const avatar = b.avatar ?? s.avatar;
  const favId = b.favSubjectId !== undefined ? Number(b.favSubjectId) : s.fav_subject_id;
  const style = b.quiz !== undefined ? validateAnswers(b.quiz) : JSON.parse(s.style);

  if (name.length < 2) return res.status(400).json({ error: 'Type your full name.', field: 'name' });
  if (!GENDERS.includes(gender)) return res.status(400).json({ error: 'Choose an option for gender.', field: 'gender' });
  if (!validAvatar(avatar)) return res.status(400).json({ error: 'That picture can\'t be used. Upload a JPG or PNG.', field: 'avatar' });
  if (!db.prepare('SELECT id FROM subjects WHERE id = ?').get(favId)) return res.status(400).json({ error: 'Pick your favourite subject.', field: 'favSubjectId' });
  if (!style) return res.status(400).json({ error: 'Answer all four study questions.', field: 'quiz' });

  db.prepare('UPDATE students SET name = ?, about = ?, gender = ?, avatar = ?, fav_subject_id = ?, style = ? WHERE id = ?')
    .run(name, about, gender, avatar, favId, JSON.stringify(style), s.id);
  res.json({ ok: true, profile: publicProfile(studentRow('id', s.id)) });
});

app.get('/api/me/card', studentApi, async (req, res) => {
  const s = studentRow('id', req.session.student_id);
  res.json(await cardFor(s, decrypt(s.passcode_enc), decrypt(s.qr_enc), originOf(req)));
});

app.post('/api/me/card/reset', studentApi, async (req, res) => {
  const card = await resetCard(req.session.student_id, originOf(req));
  createSession(res, { role: 'student', studentId: req.session.student_id }); // keep this device signed in
  res.json(card);
});

/* ---------------- People (search + public profiles) ---------------- */
/** Students waiting for approval can't browse other people yet. */
function approvedOnly(req, res, next) {
  if (isStudent(req) && studentRow('id', req.session.student_id).status !== 'active') {
    return res.status(403).json({ error: 'Your profile is waiting for a teacher to approve it. You can see other people after that.', pending: true });
  }
  next();
}

app.get('/api/people', anyUserApi, approvedOnly, (req, res) => {
  const q = clean(req.query.q, 40);
  const cls = Number(req.query.class) || null;
  const rows = db.prepare(`
    SELECT s.code, s.name, s.avatar, s.style, c.name AS class_name, c.grade, sub.name AS fav_subject
    FROM students s JOIN classes c ON c.id = s.class_id
    LEFT JOIN subjects sub ON sub.id = s.fav_subject_id
    WHERE s.status = 'active'
      AND (? = '' OR s.name LIKE '%' || ? || '%' OR s.code LIKE ? || '%')
      AND (? IS NULL OR s.class_id = ?)
    ORDER BY c.grade, c.name, s.name LIMIT 60`).all(q, q, q, cls, cls);
  res.json({
    me: isStudent(req) ? studentRow('id', req.session.student_id).code : null,
    classes: db.prepare('SELECT id, name FROM classes ORDER BY grade, name').all(),
    people: rows.map((r) => {
      const p = publicProfile({ ...r, fav_subject_id: null, about: '', gender: '' });
      return { code: p.code, name: p.name, avatar: p.avatar, className: p.className, favSubject: p.favSubject, styleName: p.style.name, styleEmoji: p.style.emoji };
    }),
  });
});

app.get('/api/people/:code', anyUserApi, (req, res) => {
  const s = studentRow('code', req.params.code);
  const isMe = !!s && isStudent(req) && s.id === req.session.student_id;
  const viewerPending = isStudent(req) && !isMe && studentRow('id', req.session.student_id).status !== 'active';
  // Pending profiles are invisible to other students; pending students can only see themselves.
  if (!s || (s.status !== 'active' && !isMe && !isTeacher(req)) || viewerPending) {
    return res.status(404).json({ error: 'No student has that ID.' });
  }
  res.json({ profile: publicProfile(s), isMe });
});

// Report a profile (fake, pretending to be someone, rude). One report per student per profile.
const REPORT_REASONS = { fake: 'Fake profile', impersonation: 'Pretending to be someone else', rude: 'Rude name, photo or text' };
app.post('/api/people/:code/report', studentApi, approvedOnly, limiter({ max: 10, windowMin: 60, countAll: true, name: 'report' }), (req, res) => {
  const s = studentRow('code', req.params.code);
  if (!s || s.status !== 'active') return res.status(404).json({ error: 'No student has that ID.' });
  if (s.id === req.session.student_id) return res.status(400).json({ error: 'You can’t report yourself.' });
  if (!REPORT_REASONS[req.body.reason]) return res.status(400).json({ error: 'Pick a reason.' });
  db.prepare(`INSERT INTO reports (student_id, reporter_id, reason, created_at) VALUES (?, ?, ?, ?)
    ON CONFLICT (student_id, reporter_id) DO UPDATE SET reason = excluded.reason, created_at = excluded.created_at`)
    .run(s.id, req.session.student_id, req.body.reason, new Date().toISOString());
  res.json({ ok: true });
});

/* ================================================================
   TEACHER API
   ================================================================ */
app.get('/api/teacher/overview', teacherApi, (req, res) => {
  const classes = db.prepare(`
    SELECT c.id, c.name, c.grade,
      (SELECT COUNT(*) FROM students s WHERE s.class_id = c.id AND s.status = 'active') AS students,
      (SELECT AVG(g.score * 20.0 / a.max) FROM grades g JOIN assessments a ON a.id = g.assessment_id WHERE a.class_id = c.id) AS avg,
      (SELECT COUNT(*) FROM assessments a WHERE a.class_id = c.id AND a.date >= ?
         AND NOT EXISTS (SELECT 1 FROM grades g WHERE g.assessment_id = a.id)) AS upcoming
    FROM classes c ORDER BY c.grade, c.name`).all(today());
  const recent = db.prepare(`
    SELECT a.id, a.title, a.date, a.max, c.id AS class_id, c.name AS class_name, sub.name AS subject,
      COUNT(g.student_id) AS graded, AVG(g.score) AS avg
    FROM assessments a JOIN classes c ON c.id = a.class_id JOIN subjects sub ON sub.id = a.subject_id
    LEFT JOIN grades g ON g.assessment_id = a.id
    GROUP BY a.id ORDER BY a.date DESC LIMIT 8`).all();
  const notes = db.prepare(`
    SELECT n.kind, n.text, n.author, n.date, s.name, s.code, s.avatar FROM notes n
    JOIN students s ON s.id = n.student_id ORDER BY n.date DESC, n.id DESC LIMIT 6`).all();
  res.json({
    teacher: req.teacher.name,
    isAdmin: req.teacher.isAdmin,
    classes: classes.map((c) => ({ ...c, avg: c.avg == null ? null : Math.round(c.avg * 10) / 10 })),
    subjects: db.prepare('SELECT id, name FROM subjects ORDER BY id').all(),
    recent, notes,
  });
});

app.get('/api/teacher/class/:id', teacherApi, (req, res) => {
  const cls = db.prepare('SELECT * FROM classes WHERE id = ?').get(Number(req.params.id));
  if (!cls) return res.status(404).json({ error: 'That class doesn\'t exist.' });
  const subjectId = Number(req.query.subject) || null;
  const students = db.prepare("SELECT id, code, name, avatar FROM students WHERE class_id = ? AND status = 'active' ORDER BY name").all(cls.id);
  const assessments = db.prepare(`
    SELECT a.id, a.title, a.date, a.max, a.subject_id, sub.name AS subject
    FROM assessments a JOIN subjects sub ON sub.id = a.subject_id
    WHERE a.class_id = ? AND (? IS NULL OR a.subject_id = ?)
    ORDER BY a.date, a.id`).all(cls.id, subjectId, subjectId).filter((a) => canTeach(req, a.subject_id));
  const grades = db.prepare(`
    SELECT g.assessment_id, g.student_id, g.score, g.updated_by FROM grades g
    JOIN assessments a ON a.id = g.assessment_id WHERE a.class_id = ?`).all(cls.id);
  res.json({
    class: cls,
    classes: db.prepare('SELECT id, name FROM classes ORDER BY grade, name').all(),
    subjects: db.prepare('SELECT id, name FROM subjects ORDER BY id').all().filter((x) => canTeach(req, x.id)),
    students, assessments, grades,
  });
});

function validAssessment(b) {
  const cls = db.prepare('SELECT id FROM classes WHERE id = ?').get(Number(b.classId));
  const sub = db.prepare('SELECT id FROM subjects WHERE id = ?').get(Number(b.subjectId));
  const title = clean(b.title, 80);
  const max = Number(b.max) || 20;
  if (!cls) return { error: 'Choose a class.' };
  if (!sub) return { error: 'Choose a subject.' };
  if (!title) return { error: 'Give the test a name, e.g. "Quiz 3: Fractions".' };
  if (!/^\d{4}-\d{2}-\d{2}$/.test(b.date || '')) return { error: 'Pick a date.' };
  if (max <= 0 || max > 1000) return { error: 'The maximum score must be between 1 and 1000.' };
  return { classId: cls.id, subjectId: sub.id, title, date: b.date, max };
}

app.post('/api/teacher/assessments', teacherApi, (req, res) => {
  const a = validAssessment(req.body);
  if (a.error) return res.status(400).json(a);
  if (!canTeach(req, a.subjectId)) return res.status(403).json({ error: NO_SUBJECT });
  const id = db.prepare('INSERT INTO assessments (class_id, subject_id, title, date, max) VALUES (?, ?, ?, ?, ?)')
    .run(a.classId, a.subjectId, a.title, a.date, a.max).lastInsertRowid;
  log(req, 'Created a test', `${a.title} (${a.date})`);
  res.json({ ok: true, id: Number(id) });
});

app.delete('/api/teacher/assessments/:id', teacherApi, (req, res) => {
  const a = db.prepare('SELECT * FROM assessments WHERE id = ?').get(Number(req.params.id));
  if (!a) return res.json({ ok: true });
  if (!canTeach(req, a.subject_id)) return res.status(403).json({ error: NO_SUBJECT });
  db.prepare('DELETE FROM assessments WHERE id = ?').run(a.id);
  log(req, 'Deleted a test', a.title);
  res.json({ ok: true });
});

app.put('/api/teacher/grades', teacherApi, (req, res) => {
  const { assessmentId, studentId, score } = req.body;
  const a = db.prepare('SELECT * FROM assessments WHERE id = ?').get(Number(assessmentId));
  const s = a && db.prepare('SELECT id FROM students WHERE id = ? AND class_id = ?').get(Number(studentId), a.class_id);
  if (!a || !s) return res.status(404).json({ error: 'That test or student doesn\'t exist in this class.' });
  if (!canTeach(req, a.subject_id)) return res.status(403).json({ error: NO_SUBJECT });
  const who = db.prepare('SELECT name, code FROM students WHERE id = ?').get(s.id);
  if (score === null || score === '') {
    db.prepare('DELETE FROM grades WHERE assessment_id = ? AND student_id = ?').run(a.id, s.id);
    log(req, 'Cleared a grade', `${who.name} (${who.code}) · ${a.title}`);
    return res.json({ ok: true });
  }
  const valid = typeof score === 'number' || (typeof score === 'string' && /^\d+(\.\d+)?$/.test(score.trim()));
  const n = valid ? Number(score) : NaN;
  if (!Number.isFinite(n) || n < 0 || n > a.max) return res.status(400).json({ error: `Scores go from 0 to ${a.max}.` });
  const old = db.prepare('SELECT score FROM grades WHERE assessment_id = ? AND student_id = ?').get(a.id, s.id);
  db.prepare(`INSERT INTO grades (assessment_id, student_id, score, graded_at, updated_by) VALUES (?, ?, ?, ?, ?)
    ON CONFLICT (assessment_id, student_id) DO UPDATE SET score = excluded.score, graded_at = excluded.graded_at, updated_by = excluded.updated_by`)
    .run(a.id, s.id, n, new Date().toISOString(), req.teacher.name);
  log(req, old ? 'Changed a grade' : 'Added a grade', `${who.name} (${who.code}) · ${a.title}: ${old ? `${old.score} → ` : ''}${n}`);
  res.json({ ok: true });
});

// Excel/CSV import: the browser reads the file, the server checks every row again.
app.post('/api/teacher/import', teacherApi, (req, res) => {
  const a = validAssessment(req.body);
  if (a.error) return res.status(400).json(a);
  if (!canTeach(req, a.subjectId)) return res.status(403).json({ error: NO_SUBJECT });
  const rows = Array.isArray(req.body.rows) ? req.body.rows.slice(0, 500) : [];
  const roster = db.prepare("SELECT id, code, name FROM students WHERE class_id = ? AND status = 'active'").all(a.classId);
  const byCode = new Map(roster.map((s) => [s.code.toUpperCase(), s]));
  const byName = new Map(roster.map((s) => [s.name.toLowerCase(), s]));

  const matched = [];
  const skipped = [];
  for (const r of rows) {
    const s = byCode.get(clean(r.code, 20).toUpperCase()) || byName.get(clean(r.name, 60).toLowerCase());
    const n = Number(String(r.score ?? '').replace(',', '.'));
    if (!s) skipped.push({ ...r, reason: 'Not in this class' });
    else if (r.score === '' || r.score == null || !Number.isFinite(n) || n < 0 || n > a.max) skipped.push({ ...r, reason: `Score must be 0–${a.max}` });
    else matched.push({ id: s.id, score: n });
  }
  if (!matched.length) return res.status(400).json({ error: 'No rows matched a student in this class. Check the Student ID column.', skipped });

  const id = transaction(() => {
    const aid = Number(db.prepare('INSERT INTO assessments (class_id, subject_id, title, date, max) VALUES (?, ?, ?, ?, ?)')
      .run(a.classId, a.subjectId, a.title, a.date, a.max).lastInsertRowid);
    const ins = db.prepare('INSERT OR REPLACE INTO grades (assessment_id, student_id, score, graded_at, updated_by) VALUES (?, ?, ?, ?, ?)');
    const now = new Date().toISOString();
    for (const m of matched) ins.run(aid, m.id, m.score, now, req.teacher.name);
    return aid;
  });
  log(req, 'Imported grades', `${a.title}: ${matched.length} grades`);
  res.json({ ok: true, id, imported: matched.length, skipped });
});

app.get('/api/teacher/student/:code', teacherApi, (req, res) => {
  const s = studentRow('code', req.params.code);
  if (!s) return res.status(404).json({ error: 'No student has that ID.' });
  res.json(fullReport(s));
});

app.post('/api/teacher/student/:code/notes', teacherApi, (req, res) => {
  const s = studentRow('code', req.params.code);
  if (!s) return res.status(404).json({ error: 'No student has that ID.' });
  const kind = req.body.kind === 'concern' ? 'concern' : 'praise';
  const text = clean(req.body.text, 300);
  if (text.length < 3) return res.status(400).json({ error: 'Write the note first.' });
  db.prepare('INSERT INTO notes (student_id, kind, text, author, date, created_at) VALUES (?, ?, ?, ?, ?, ?)')
    .run(s.id, kind, text, req.teacher.name, today(), new Date().toISOString());
  log(req, 'Added a note', `${kind} for ${s.name} (${s.code})`);
  res.json({ ok: true });
});

app.delete('/api/teacher/notes/:id', teacherApi, (req, res) => {
  const n = db.prepare('SELECT n.text, s.name FROM notes n JOIN students s ON s.id = n.student_id WHERE n.id = ?').get(Number(req.params.id));
  db.prepare('DELETE FROM notes WHERE id = ?').run(Number(req.params.id));
  if (n) log(req, 'Deleted a note', `${n.name}: ${n.text}`);
  res.json({ ok: true });
});

app.get('/api/teacher/student/:code/card', teacherApi, async (req, res) => {
  const s = studentRow('code', req.params.code);
  if (!s) return res.status(404).json({ error: 'No student has that ID.' });
  res.json(await cardFor(s, decrypt(s.passcode_enc), decrypt(s.qr_enc), originOf(req)));
});

app.post('/api/teacher/student/:code/card/reset', teacherApi, async (req, res) => {
  const s = studentRow('code', req.params.code);
  if (!s) return res.status(404).json({ error: 'No student has that ID.' });
  log(req, 'Reset a student card', `${s.name} (${s.code})`);
  res.json(await resetCard(s.id, originOf(req)));
});

/* ================================================================
   MODERATION: approve new profiles, handle reports, fix or remove students
   ================================================================ */
app.get('/api/teacher/moderation', teacherApi, (req, res) => {
  const all = db.prepare("SELECT id, code, name, class_id, status FROM students").all();
  const pending = db.prepare(`
    SELECT s.id, s.code, s.name, s.avatar, s.about, s.created_at, s.joined_from, c.name AS class_name, s.class_id
    FROM students s JOIN classes c ON c.id = s.class_id WHERE s.status = 'pending' ORDER BY s.id`).all()
    .map((p) => {
      const twins = all.filter((o) => o.id !== p.id && sameName(o.name) === sameName(p.name));
      const fromSamePlace = p.joined_from ? db.prepare("SELECT COUNT(*) AS n FROM students WHERE joined_from = ? AND created_at >= datetime('now', '-1 day')").get(p.joined_from).n : 1;
      const warnings = [];
      twins.filter((t) => t.class_id === p.class_id).forEach((t) => warnings.push(`Same name as ${t.code} in this class${t.status === 'pending' ? ' (also waiting)' : ''}`));
      if (twins.some((t) => t.class_id !== p.class_id)) warnings.push(`Same name as ${twins.filter((t) => t.class_id !== p.class_id).map((t) => t.code).join(', ')} in another class`);
      if (fromSamePlace >= 5) warnings.push(`${fromSamePlace} profiles made from the same network in 24 h`);
      return { code: p.code, name: p.name, avatar: p.avatar, about: p.about, className: p.class_name, createdAt: p.created_at, warnings };
    });
  const reports = db.prepare(`
    SELECT s.code, s.name, s.avatar, c.name AS class_name, COUNT(r.id) AS count,
      GROUP_CONCAT(DISTINCT r.reason) AS reasons, MAX(r.created_at) AS last
    FROM reports r JOIN students s ON s.id = r.student_id JOIN classes c ON c.id = s.class_id
    GROUP BY r.student_id ORDER BY count DESC, last DESC`).all()
    .map((r) => ({ ...r, reasons: r.reasons.split(',').map((k) => REPORT_REASONS[k] || k) }));
  res.json({ pending, reports });
});

function removeStudent(id) {
  endStudentSessions(id);
  db.prepare('DELETE FROM students WHERE id = ?').run(id); // grades, notes, attendance, reports go with it
}

app.post('/api/teacher/approvals/:code', teacherApi, (req, res) => {
  const s = studentRow('code', req.params.code);
  if (!s || s.status !== 'pending') return res.status(404).json({ error: 'That profile isn’t waiting for approval.' });
  if (req.body.action === 'approve') { db.prepare("UPDATE students SET status = 'active' WHERE id = ?").run(s.id); log(req, 'Approved a profile', `${s.name} (${s.code})`); }
  else if (req.body.action === 'reject') { removeStudent(s.id); log(req, 'Rejected a profile', `${s.name} (${s.code})`); }
  else return res.status(400).json({ error: 'Choose approve or reject.' });
  res.json({ ok: true });
});

// One click to clean up a wave of fake sign-ups.
app.post('/api/teacher/reject-all-pending', teacherApi, (req, res) => {
  const ids = db.prepare("SELECT id FROM students WHERE status = 'pending'").all();
  transaction(() => ids.forEach((r) => removeStudent(r.id)));
  log(req, 'Rejected all waiting profiles', `${ids.length} removed`);
  res.json({ ok: true, removed: ids.length });
});

app.post('/api/teacher/reports/:code', teacherApi, (req, res) => {
  const s = studentRow('code', req.params.code);
  if (!s) return res.status(404).json({ error: 'No student has that ID.' });
  if (req.body.action === 'dismiss') db.prepare('DELETE FROM reports WHERE student_id = ?').run(s.id);
  else if (req.body.action === 'remove') { removeStudent(s.id); log(req, 'Removed a reported profile', `${s.name} (${s.code})`); }
  else return res.status(400).json({ error: 'Choose dismiss or remove.' });
  res.json({ ok: true });
});

// Teachers fix a wrong name or class, or remove a student completely.
app.patch('/api/teacher/student/:code', teacherApi, (req, res) => {
  const s = studentRow('code', req.params.code);
  if (!s) return res.status(404).json({ error: 'No student has that ID.' });
  const name = req.body.name !== undefined ? clean(req.body.name, 60) : s.name;
  const cls = db.prepare('SELECT id FROM classes WHERE id = ?').get(Number(req.body.classId ?? s.class_id));
  if (name.length < 2) return res.status(400).json({ error: 'Type the student’s full name.' });
  if (!cls) return res.status(400).json({ error: 'Choose a class.' });
  db.prepare('UPDATE students SET name = ?, class_id = ? WHERE id = ?').run(name, cls.id, s.id);
  log(req, 'Edited a student', `${s.code}: ${s.name} → ${name}`);
  res.json({ ok: true });
});

app.delete('/api/teacher/student/:code', teacherApi, (req, res) => {
  const s = studentRow('code', req.params.code);
  if (!s) return res.status(404).json({ error: 'No student has that ID.' });
  removeStudent(s.id);
  log(req, 'Removed a student', `${s.name} (${s.code})`);
  res.json({ ok: true });
});

/* ================================================================
   STAFF: the head teacher manages teacher accounts
   ================================================================ */
const subjectList = () => db.prepare('SELECT id, name FROM subjects ORDER BY id').all();
function validSubjects(list) {
  const ids = new Set(subjectList().map((x) => x.id));
  return Array.isArray(list) ? [...new Set(list.map(Number))].filter((n) => ids.has(n)) : [];
}

app.get('/api/teacher/staff', teacherApi, adminApi, (req, res) => {
  const names = Object.fromEntries(subjectList().map((x) => [x.id, x.name]));
  res.json({
    subjects: subjectList(),
    teachers: db.prepare('SELECT id, name, subjects, active, created_at FROM teachers ORDER BY active DESC, name').all()
      .map((t) => ({ ...t, subjects: JSON.parse(t.subjects), subjectNames: JSON.parse(t.subjects).map((i) => names[i]).filter(Boolean) })),
    activity: db.prepare('SELECT at, teacher_name, action, detail FROM activity ORDER BY id DESC LIMIT 60').all(),
  });
});

app.post('/api/teacher/staff', teacherApi, adminApi, (req, res) => {
  const name = clean(req.body.name, 60);
  if (name.length < 2) return res.status(400).json({ error: 'Type the teacher’s name, e.g. “Ms. Haddad”.' });
  const subjects = validSubjects(req.body.subjects);
  const passcode = newPasscode();
  const id = db.prepare('INSERT INTO teachers (name, subjects, passcode_hash, passcode_enc) VALUES (?, ?, ?, ?)')
    .run(name, JSON.stringify(subjects), teacherPasscodeHash(passcode), encrypt(passcode)).lastInsertRowid;
  log(req, 'Added a teacher', name);
  res.json({ ok: true, id: Number(id), name, passcode });
});

app.get('/api/teacher/staff/:id/passcode', teacherApi, adminApi, (req, res) => {
  const t = db.prepare('SELECT name, passcode_enc FROM teachers WHERE id = ?').get(Number(req.params.id));
  if (!t) return res.status(404).json({ error: 'No such teacher.' });
  res.json({ name: t.name, passcode: decrypt(t.passcode_enc) });
});

app.patch('/api/teacher/staff/:id', teacherApi, adminApi, (req, res) => {
  const t = db.prepare('SELECT * FROM teachers WHERE id = ?').get(Number(req.params.id));
  if (!t) return res.status(404).json({ error: 'No such teacher.' });
  const b = req.body;
  if (b.action === 'new-passcode') {
    const passcode = newPasscode();
    db.prepare('UPDATE teachers SET passcode_hash = ?, passcode_enc = ? WHERE id = ?').run(teacherPasscodeHash(passcode), encrypt(passcode), t.id);
    endTeacherSessions(t.id);
    log(req, 'Gave a teacher a new passcode', t.name);
    return res.json({ ok: true, name: t.name, passcode });
  }
  if (b.action === 'deactivate' || b.action === 'activate') {
    db.prepare('UPDATE teachers SET active = ? WHERE id = ?').run(b.action === 'activate' ? 1 : 0, t.id);
    if (b.action === 'deactivate') endTeacherSessions(t.id);
    log(req, b.action === 'activate' ? 'Turned a teacher back on' : 'Turned a teacher off', t.name);
    return res.json({ ok: true });
  }
  const name = b.name !== undefined ? clean(b.name, 60) : t.name;
  if (name.length < 2) return res.status(400).json({ error: 'Type the teacher’s name.' });
  const subjects = b.subjects !== undefined ? validSubjects(b.subjects) : JSON.parse(t.subjects);
  db.prepare('UPDATE teachers SET name = ?, subjects = ? WHERE id = ?').run(name, JSON.stringify(subjects), t.id);
  log(req, 'Edited a teacher', name);
  res.json({ ok: true });
});

app.delete('/api/teacher/staff/:id', teacherApi, adminApi, (req, res) => {
  const t = db.prepare('SELECT * FROM teachers WHERE id = ?').get(Number(req.params.id));
  if (!t) return res.json({ ok: true });
  endTeacherSessions(t.id);
  db.prepare('DELETE FROM teachers WHERE id = ?').run(t.id);
  log(req, 'Removed a teacher', t.name);
  res.json({ ok: true });
});

/* ================================================================
   HOMEWORK
   ================================================================ */
const daysUntil = (ymd) => Math.round((Date.parse(`${ymd}T12:00:00`) - Date.parse(`${today()}T12:00:00`)) / 864e5);

app.get('/api/teacher/homework', teacherApi, (req, res) => {
  const classes = db.prepare('SELECT id, name FROM classes ORDER BY grade, name').all();
  const classId = Number(req.query.class) || classes[0]?.id;
  const size = db.prepare("SELECT COUNT(*) AS n FROM students WHERE class_id = ? AND status = 'active'").get(classId).n;
  const items = db.prepare(`
    SELECT h.*, sub.name AS subject, (SELECT COUNT(*) FROM homework_done d JOIN students s ON s.id = d.student_id
      WHERE d.homework_id = h.id AND s.class_id = h.class_id) AS done
    FROM homework h JOIN subjects sub ON sub.id = h.subject_id
    WHERE h.class_id = ? ORDER BY h.due_date DESC, h.id DESC LIMIT 60`).all(classId)
    .map((h) => ({
      id: h.id, title: h.title, details: h.details, subject: h.subject, dueDate: h.due_date, inDays: daysUntil(h.due_date),
      by: h.teacher_name, done: h.done, total: size,
      canDelete: req.teacher.isAdmin || h.teacher_id === req.teacher.id,
    }));
  res.json({ classes, classId, subjects: subjectList().filter((x) => canTeach(req, x.id)), items });
});

app.post('/api/teacher/homework', teacherApi, (req, res) => {
  const b = req.body;
  const cls = db.prepare('SELECT id, name FROM classes WHERE id = ?').get(Number(b.classId));
  const sub = db.prepare('SELECT id FROM subjects WHERE id = ?').get(Number(b.subjectId));
  const title = clean(b.title, 100);
  const details = String(b.details ?? '').replace(/\r/g, '').trim().slice(0, 1000);
  if (!cls) return res.status(400).json({ error: 'Choose a class.' });
  if (!sub) return res.status(400).json({ error: 'Choose a subject.' });
  if (!canTeach(req, sub.id)) return res.status(403).json({ error: NO_SUBJECT });
  if (title.length < 3) return res.status(400).json({ error: 'Give the homework a short title, e.g. “Exercises 4–8 page 52”.' });
  if (!/^\d{4}-\d{2}-\d{2}$/.test(b.dueDate || '')) return res.status(400).json({ error: 'Pick the due date.' });
  if (daysUntil(b.dueDate) < 0) return res.status(400).json({ error: 'The due date is in the past.' });
  const id = db.prepare('INSERT INTO homework (class_id, subject_id, title, details, due_date, teacher_id, teacher_name, created_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?)')
    .run(cls.id, sub.id, title, details, b.dueDate, req.teacher.id, req.teacher.name, new Date().toISOString()).lastInsertRowid;
  log(req, 'Posted homework', `${title} · ${cls.name} · due ${b.dueDate}`);
  res.json({ ok: true, id: Number(id) });
});

app.delete('/api/teacher/homework/:id', teacherApi, (req, res) => {
  const h = db.prepare('SELECT * FROM homework WHERE id = ?').get(Number(req.params.id));
  if (!h) return res.json({ ok: true });
  if (!req.teacher.isAdmin && h.teacher_id !== req.teacher.id) return res.status(403).json({ error: 'Only the teacher who posted it (or the head teacher) can delete it.' });
  db.prepare('DELETE FROM homework WHERE id = ?').run(h.id);
  log(req, 'Deleted homework', h.title);
  res.json({ ok: true });
});

function homeworkFor(studentId) {
  const s = studentRow('id', studentId);
  return db.prepare(`
    SELECT h.id, h.title, h.details, h.due_date, h.teacher_name, sub.name AS subject, d.done_at
    FROM homework h JOIN subjects sub ON sub.id = h.subject_id
    LEFT JOIN homework_done d ON d.homework_id = h.id AND d.student_id = ?
    WHERE h.class_id = ? AND h.due_date >= date(?, '-30 days')
    ORDER BY (d.done_at IS NOT NULL), h.due_date, h.id`).all(s.id, s.class_id, today())
    .map((h) => ({ id: h.id, title: h.title, details: h.details, subject: h.subject, dueDate: h.due_date, inDays: daysUntil(h.due_date), by: h.teacher_name, done: !!h.done_at }));
}

app.get('/api/me/homework', studentApi, (req, res) => res.json({ items: homeworkFor(req.session.student_id) }));

app.post('/api/me/homework/:id', studentApi, (req, res) => {
  const s = studentRow('id', req.session.student_id);
  const h = db.prepare('SELECT id FROM homework WHERE id = ? AND class_id = ?').get(Number(req.params.id), s.class_id);
  if (!h) return res.status(404).json({ error: 'That homework isn’t for your class.' });
  if (req.body.done) db.prepare('INSERT OR IGNORE INTO homework_done (homework_id, student_id, done_at) VALUES (?, ?, ?)').run(h.id, s.id, new Date().toISOString());
  else db.prepare('DELETE FROM homework_done WHERE homework_id = ? AND student_id = ?').run(h.id, s.id);
  res.json({ ok: true });
});

/* ================================================================
   UPDATES ("what's new since your last visit")
   ================================================================ */
app.get('/api/me/updates', studentApi, (req, res) => {
  const s = studentRow('id', req.session.student_id);
  const since = s.last_seen_at || new Date(Date.now() - 14 * 864e5).toISOString();
  const grades = db.prepare(`
    SELECT 'grade' AS type, a.title, sub.name AS subject, g.score, a.max, g.graded_at AS at
    FROM grades g JOIN assessments a ON a.id = g.assessment_id JOIN subjects sub ON sub.id = a.subject_id
    WHERE g.student_id = ? ORDER BY g.graded_at DESC LIMIT 15`).all(s.id);
  const notes = db.prepare(`
    SELECT 'note' AS type, kind, text, author, created_at AS at FROM notes
    WHERE student_id = ? ORDER BY created_at DESC LIMIT 10`).all(s.id);
  const hw = db.prepare(`
    SELECT 'homework' AS type, h.title, sub.name AS subject, h.due_date AS due, h.teacher_name AS author, h.created_at AS at
    FROM homework h JOIN subjects sub ON sub.id = h.subject_id
    WHERE h.class_id = ? ORDER BY h.created_at DESC LIMIT 8`).all(s.class_id);
  const items = [...grades, ...notes, ...hw]
    .sort((x, y) => (y.at || '').localeCompare(x.at || ''))
    .slice(0, 15)
    .map((i) => ({ ...i, unread: (i.at || '') > since }));
  res.json({ unread: items.filter((i) => i.unread).length, items });
});

app.post('/api/me/updates/seen', studentApi, (req, res) => {
  db.prepare('UPDATE students SET last_seen_at = ? WHERE id = ?').run(new Date().toISOString(), req.session.student_id);
  res.json({ ok: true });
});

/* ================================================================
   ATTENDANCE (teachers scan student cards: 1st scan = in, 2nd = out)
   ================================================================ */
const attendanceRow = db.prepare('SELECT * FROM attendance WHERE student_id = ? AND date = ?');

/** Finds a student from a scanned QR code, a typed student ID or a passcode. */
function findStudentFromScan(text) {
  const t = String(text || '').trim().slice(0, 300);
  const qr = t.match(/\/k\/([A-Za-z0-9_-]{20,64})/);
  if (qr) return db.prepare('SELECT id FROM students WHERE qr_hash = ?').get(qrHash(qr[1]));
  if (/^S-\d{1,6}$/i.test(t)) return db.prepare('SELECT id FROM students WHERE code = ?').get(t.toUpperCase());
  if (t.length >= 8) return db.prepare('SELECT id FROM students WHERE passcode_hash = ?').get(passcodeHash(t));
  return null;
}

function attendanceView(studentId, day) {
  const s = studentRow('id', studentId);
  const r = attendanceRow.get(studentId, day);
  const status = statusOf(r);
  return {
    student: { code: s.code, name: s.name, avatar: s.avatar, className: s.class_name },
    status, // null | 'on-time' | 'late' | 'absent'
    checkIn: status && status !== 'absent' ? r.check_in : null,
    checkOut: r?.check_out || null,
    late: status === 'late',
  };
}

app.post('/api/teacher/attendance/scan', teacherApi, limiter({ max: 60, windowMin: 5 }), (req, res) => {
  const found = findStudentFromScan(req.body.text);
  if (!found) {
    req.fail();
    return res.status(404).json({ error: 'No student matches this card. It may have been reset.' });
  }
  const day = today();
  const now = new Date().toISOString();
  const r = attendanceRow.get(found.id, day);
  let action;
  if (!r || r.status === 'absent') {
    // New arrival — or a student marked absent who shows up after all.
    db.prepare(`INSERT INTO attendance (student_id, date, check_in, status) VALUES (?, ?, ?, NULL)
      ON CONFLICT (student_id, date) DO UPDATE SET check_in = excluded.check_in, check_out = NULL, status = NULL`)
      .run(found.id, day, now);
    action = 'in';
  } else if (!r.check_out) {
    // Ignore a double scan within 2 minutes of checking in.
    if (Date.now() - Date.parse(r.check_in) < 2 * 60e3) action = 'repeat';
    else {
      db.prepare('UPDATE attendance SET check_out = ? WHERE student_id = ? AND date = ?').run(now, found.id, day);
      action = 'out';
    }
  } else action = 'done';
  res.json({ action, ...attendanceView(found.id, day) });
});

// Roll call without cards: the teacher taps Present / Late / Absent.
// Also: 'out' (check out now) and 'clear' (remove today's record).
app.post('/api/teacher/attendance/mark', teacherApi, (req, res) => {
  const s = studentRow('code', String(req.body.code || ''));
  if (!s) return res.status(404).json({ error: 'No student has that ID.' });
  const day = today();
  const now = new Date().toISOString();
  const r = attendanceRow.get(s.id, day);
  const action = req.body.action;
  if (['present', 'late', 'absent'].includes(action)) {
    db.prepare(`INSERT INTO attendance (student_id, date, check_in, status) VALUES (?, ?, ?, ?)
      ON CONFLICT (student_id, date) DO UPDATE SET status = excluded.status,
        check_out = CASE WHEN excluded.status = 'absent' THEN NULL ELSE check_out END`)
      .run(s.id, day, now, action);
  } else if (action === 'out' && r && r.status !== 'absent' && !r.check_out) {
    db.prepare('UPDATE attendance SET check_out = ? WHERE student_id = ? AND date = ?').run(now, s.id, day);
  } else if (action === 'clear') {
    db.prepare('DELETE FROM attendance WHERE student_id = ? AND date = ?').run(s.id, day);
  } else {
    return res.status(400).json({ error: 'That change isn\'t possible right now.' });
  }
  res.json({ ok: true, ...attendanceView(s.id, day) });
});

// "Mark everyone present": everyone in the class without a mark today becomes present.
app.post('/api/teacher/attendance/all-present', teacherApi, (req, res) => {
  const cls = db.prepare('SELECT id FROM classes WHERE id = ?').get(Number(req.body.classId));
  if (!cls) return res.status(404).json({ error: 'That class doesn\'t exist.' });
  const r = db.prepare(`
    INSERT INTO attendance (student_id, date, check_in, status)
    SELECT id, ?, ?, 'present' FROM students WHERE class_id = ? AND status = 'active'
    ON CONFLICT (student_id, date) DO NOTHING`).run(today(), new Date().toISOString(), cls.id);
  res.json({ ok: true, marked: Number(r.changes) });
});

app.get('/api/teacher/attendance', teacherApi, (req, res) => {
  const classes = db.prepare('SELECT id, name FROM classes ORDER BY grade, name').all();
  const classId = Number(req.query.class) || classes[0]?.id;
  const day = today();
  const rows = db.prepare(`
    SELECT s.code, s.name, s.avatar, a.check_in, a.check_out, a.status AS mark FROM students s
    LEFT JOIN attendance a ON a.student_id = s.id AND a.date = ?
    WHERE s.class_id = ? AND s.status = 'active' ORDER BY s.name`).all(day, classId)
    .map((r) => {
      const status = r.check_in ? statusOf({ check_in: r.check_in, status: r.mark }) : null;
      return {
        code: r.code, name: r.name, avatar: r.avatar, status,
        checkIn: status && status !== 'absent' ? r.check_in : null,
        checkOut: r.check_out,
        byScan: !r.mark, // true = came from a card scan, so the time is meaningful
      };
    });
  res.json({
    classes, classId, date: day, schoolDay: !isWeekend(day), schoolStart: config.schoolStart, rows,
    present: rows.filter((r) => r.status === 'on-time' || r.status === 'late').length,
    late: rows.filter((r) => r.status === 'late').length,
    absent: rows.filter((r) => r.status === 'absent').length,
    unmarked: rows.filter((r) => !r.status).length,
  });
});

/* ---------------- Fallbacks ---------------- */
app.use('/api', (_req, res) => res.status(404).json({ error: 'Not found.' }));
app.use((_req, res) => res.status(404).sendFile(path.join(VIEWS, '404.html')));
app.use((err, _req, res, _next) => {
  console.error(err);
  if (err.type === 'entity.too.large') return res.status(413).json({ error: 'That file is too big. Use a picture under 400 KB.' });
  res.status(500).json({ error: 'Something went wrong on the server. Try again.' });
});

app.listen(config.port, () => {
  console.log(`\n  Classbook is running → http://localhost:${config.port}\n`);
});
