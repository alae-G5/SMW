// Classbook server. Every page and every API route checks who you are here,
// on the server — changing the URL in the browser can't skip these checks.
import path from 'node:path';
import express from 'express';
import helmet from 'helmet';
import cookieParser from 'cookie-parser';
import QRCode from 'qrcode';

import { config, ROOT } from './config.js';
import { db, transaction } from './db.js';
import {
  newCard, decrypt, passcodeHash, qrHash, safeEqual,
  createSession, destroySession, loadSession, endStudentSessions,
  isStudent, isTeacher, studentPage, teacherPage, studentApi, teacherApi, anyUserApi,
  limiter, jsonOnly,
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
app.get('/settings', studentPage, appPage('settings', 'Edit profile'));

app.get('/teacher/login', (req, res, next) => (isTeacher(req) ? res.redirect('/teacher') : next()), view('teacher-login'));
app.get('/teacher', teacherPage, appPage('teacher', 'Classes'));
app.get('/teacher/class/:id', teacherPage, appPage('teacher-class', 'Gradebook'));
app.get('/teacher/student/:code', teacherPage, appPage('teacher-student', 'Student'));
app.get('/teacher/import', teacherPage, appPage('teacher-import', 'Import grades'));
app.get('/teacher/attendance', teacherPage, appPage('teacher-attendance', 'Attendance'));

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
  if (isTeacher(req)) return res.json({ role: 'teacher', name: req.session.teacher_name });
  if (isStudent(req)) {
    const s = studentRow('id', req.session.student_id);
    return res.json({ role: 'student', code: s.code, name: s.name, avatar: s.avatar, className: s.class_name });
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

app.post('/api/teacher/login', limiter({ max: 5 }), (req, res) => {
  const name = clean(req.body.name, 60);
  if (!name) return res.status(400).json({ error: 'Type your name so notes show who wrote them.' });
  if (!safeEqual(req.body.code || '', config.teacherCode)) {
    req.fail();
    return res.status(401).json({ error: 'Wrong teacher code.' });
  }
  createSession(res, { role: 'teacher', teacherName: name });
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
    return db.prepare(`INSERT INTO students
      (code, name, class_id, gender, avatar, about, fav_subject_id, style, passcode_hash, passcode_enc, qr_hash, qr_enc)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`)
      .run(`S-${next}`, name, cls.id, b.gender, b.avatar, about, fav.id, JSON.stringify(style),
        c.passcode_hash, c.passcode_enc, c.qr_hash, c.qr_enc).lastInsertRowid;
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
  const name = b.name !== undefined ? clean(b.name, 60) : s.name;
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
app.get('/api/people', anyUserApi, (req, res) => {
  const q = clean(req.query.q, 40);
  const cls = Number(req.query.class) || null;
  const rows = db.prepare(`
    SELECT s.code, s.name, s.avatar, s.style, c.name AS class_name, c.grade, sub.name AS fav_subject
    FROM students s JOIN classes c ON c.id = s.class_id
    LEFT JOIN subjects sub ON sub.id = s.fav_subject_id
    WHERE (? = '' OR s.name LIKE '%' || ? || '%' OR s.code LIKE ? || '%')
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
  if (!s) return res.status(404).json({ error: 'No student has that ID.' });
  res.json({ profile: publicProfile(s), isMe: isStudent(req) && s.id === req.session.student_id });
});

/* ================================================================
   TEACHER API
   ================================================================ */
app.get('/api/teacher/overview', teacherApi, (req, res) => {
  const classes = db.prepare(`
    SELECT c.id, c.name, c.grade,
      (SELECT COUNT(*) FROM students s WHERE s.class_id = c.id) AS students,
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
    teacher: req.session.teacher_name,
    classes: classes.map((c) => ({ ...c, avg: c.avg == null ? null : Math.round(c.avg * 10) / 10 })),
    subjects: db.prepare('SELECT id, name FROM subjects ORDER BY id').all(),
    recent, notes,
  });
});

app.get('/api/teacher/class/:id', teacherApi, (req, res) => {
  const cls = db.prepare('SELECT * FROM classes WHERE id = ?').get(Number(req.params.id));
  if (!cls) return res.status(404).json({ error: 'That class doesn\'t exist.' });
  const subjectId = Number(req.query.subject) || null;
  const students = db.prepare('SELECT id, code, name, avatar FROM students WHERE class_id = ? ORDER BY name').all(cls.id);
  const assessments = db.prepare(`
    SELECT a.id, a.title, a.date, a.max, a.subject_id, sub.name AS subject
    FROM assessments a JOIN subjects sub ON sub.id = a.subject_id
    WHERE a.class_id = ? AND (? IS NULL OR a.subject_id = ?)
    ORDER BY a.date, a.id`).all(cls.id, subjectId, subjectId);
  const grades = db.prepare(`
    SELECT g.assessment_id, g.student_id, g.score FROM grades g
    JOIN assessments a ON a.id = g.assessment_id WHERE a.class_id = ?`).all(cls.id);
  res.json({
    class: cls,
    classes: db.prepare('SELECT id, name FROM classes ORDER BY grade, name').all(),
    subjects: db.prepare('SELECT id, name FROM subjects ORDER BY id').all(),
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
  const id = db.prepare('INSERT INTO assessments (class_id, subject_id, title, date, max) VALUES (?, ?, ?, ?, ?)')
    .run(a.classId, a.subjectId, a.title, a.date, a.max).lastInsertRowid;
  res.json({ ok: true, id: Number(id) });
});

app.delete('/api/teacher/assessments/:id', teacherApi, (req, res) => {
  db.prepare('DELETE FROM assessments WHERE id = ?').run(Number(req.params.id));
  res.json({ ok: true });
});

app.put('/api/teacher/grades', teacherApi, (req, res) => {
  const { assessmentId, studentId, score } = req.body;
  const a = db.prepare('SELECT * FROM assessments WHERE id = ?').get(Number(assessmentId));
  const s = a && db.prepare('SELECT id FROM students WHERE id = ? AND class_id = ?').get(Number(studentId), a.class_id);
  if (!a || !s) return res.status(404).json({ error: 'That test or student doesn\'t exist in this class.' });
  if (score === null || score === '') {
    db.prepare('DELETE FROM grades WHERE assessment_id = ? AND student_id = ?').run(a.id, s.id);
    return res.json({ ok: true });
  }
  const valid = typeof score === 'number' || (typeof score === 'string' && /^\d+(\.\d+)?$/.test(score.trim()));
  const n = valid ? Number(score) : NaN;
  if (!Number.isFinite(n) || n < 0 || n > a.max) return res.status(400).json({ error: `Scores go from 0 to ${a.max}.` });
  db.prepare(`INSERT INTO grades (assessment_id, student_id, score, graded_at) VALUES (?, ?, ?, ?)
    ON CONFLICT (assessment_id, student_id) DO UPDATE SET score = excluded.score, graded_at = excluded.graded_at`)
    .run(a.id, s.id, n, new Date().toISOString());
  res.json({ ok: true });
});

// Excel/CSV import: the browser reads the file, the server checks every row again.
app.post('/api/teacher/import', teacherApi, (req, res) => {
  const a = validAssessment(req.body);
  if (a.error) return res.status(400).json(a);
  const rows = Array.isArray(req.body.rows) ? req.body.rows.slice(0, 500) : [];
  const roster = db.prepare('SELECT id, code, name FROM students WHERE class_id = ?').all(a.classId);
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
    const ins = db.prepare('INSERT OR REPLACE INTO grades (assessment_id, student_id, score, graded_at) VALUES (?, ?, ?, ?)');
    const now = new Date().toISOString();
    for (const m of matched) ins.run(aid, m.id, m.score, now);
    return aid;
  });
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
    .run(s.id, kind, text, req.session.teacher_name, today(), new Date().toISOString());
  res.json({ ok: true });
});

app.delete('/api/teacher/notes/:id', teacherApi, (req, res) => {
  db.prepare('DELETE FROM notes WHERE id = ?').run(Number(req.params.id));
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
  res.json(await resetCard(s.id, originOf(req)));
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
  const items = [...grades, ...notes]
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
    SELECT id, ?, ?, 'present' FROM students WHERE class_id = ?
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
    WHERE s.class_id = ? ORDER BY s.name`).all(day, classId)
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
