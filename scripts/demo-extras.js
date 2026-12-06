// Demo teachers (each with their own passcode and subjects) and homework.
// Used by seed.js, and runnable alone to add them to an existing database:
//   node scripts/demo-extras.js   → writes data/demo-teachers.md
import fs from 'node:fs';
import path from 'node:path';
import { db } from '../server/db.js';
import { newPasscode, teacherPasscodeHash, encrypt } from '../server/security.js';
import { localDate } from '../server/time.js';

const TEACHERS = [
  ['Ms. Haddad', ['Mathematics']],
  ['Mr. Okafor', ['Physics', 'Chemistry']],
  ['Mrs. Lindqvist', ['English', 'French']],
  ['Mr. Benali', ['History']],
  ['Ms. Ortega', ['Biology', 'Computer Science']],
];
const HOMEWORK = {
  Mathematics: ['Exercises 4–8, page 52', 'Revise linear equations for Friday'],
  Physics: ['Lab report: pendulum experiment'],
  Chemistry: ['Balance the 10 equations on the sheet'],
  English: ['Read chapter 3 and write a 150-word summary'],
  French: ['Conjugate the 12 verbs in the passé composé'],
  History: ['Timeline of the Cold War (1947–1991)'],
  Biology: ['Draw and label a plant cell'],
  'Computer Science': ['Finish the login page of your mini-website'],
};
const day = (offset) => { const d = new Date(Date.now() + offset * 864e5); return localDate(d); };

export function addDemoExtras() {
  const subjects = Object.fromEntries(db.prepare('SELECT id, name FROM subjects').all().map((s) => [s.name, s.id]));
  const logins = [];
  const teacherIds = {};
  for (const [name, subs] of TEACHERS) {
    const existing = db.prepare('SELECT id FROM teachers WHERE name = ?').get(name);
    if (existing) { teacherIds[name] = existing.id; continue; }
    const passcode = newPasscode();
    const ids = subs.map((s) => subjects[s]).filter(Boolean);
    teacherIds[name] = Number(db.prepare('INSERT INTO teachers (name, subjects, passcode_hash, passcode_enc) VALUES (?, ?, ?, ?)')
      .run(name, JSON.stringify(ids), teacherPasscodeHash(passcode), encrypt(passcode)).lastInsertRowid);
    logins.push({ name, subjects: subs.join(', '), passcode });
  }

  if (!db.prepare('SELECT COUNT(*) AS n FROM homework').get().n) {
    const classes = db.prepare('SELECT id FROM classes').all();
    const students = db.prepare("SELECT id, class_id FROM students WHERE status = 'active'").all();
    const ins = db.prepare('INSERT INTO homework (class_id, subject_id, title, details, due_date, teacher_id, teacher_name, created_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?)');
    const done = db.prepare('INSERT OR IGNORE INTO homework_done (homework_id, student_id, done_at) VALUES (?, ?, ?)');
    const offsets = [-3, 1, 3, 6];
    let k = 0;
    for (const c of classes) {
      for (let i = 0; i < offsets.length; i++) {
        const subjectName = Object.keys(HOMEWORK)[(k++) % 8];
        const [teacher] = TEACHERS.find(([, subs]) => subs.includes(subjectName));
        const title = HOMEWORK[subjectName][i % HOMEWORK[subjectName].length];
        const due = day(offsets[i]);
        const created = new Date(Date.now() + (offsets[i] - 5) * 864e5).toISOString();
        const id = ins.run(c.id, subjects[subjectName], title, i === 0 ? '' : 'Bring it on paper on the due date.', due, teacherIds[teacher], teacher, created).lastInsertRowid;
        // Past homework: most students finished; future: a few already did.
        const share = offsets[i] < 0 ? 0.8 : offsets[i] < 3 ? 0.35 : 0.1;
        students.filter((s) => s.class_id === c.id).forEach((s, j) => { if (((j * 37 + i * 11) % 100) / 100 < share) done.run(id, s.id, created); });
      }
    }
  }
  return logins;
}

// Run directly: add to the existing database and save the new passcodes.
if (process.argv[1] && path.resolve(process.argv[1]) === path.resolve(import.meta.filename)) {
  const logins = addDemoExtras();
  const file = path.resolve(import.meta.dirname, '..', 'data', 'demo-teachers.md');
  if (logins.length) {
    fs.writeFileSync(file, ['# Demo teacher logins', '', 'Head teacher (admin): use TEACHER_CODE from .env.', '',
      '| Teacher | Subjects | Passcode |', '|---|---|---|', ...logins.map((l) => `| ${l.name} | ${l.subjects} | \`${l.passcode}\` |`), ''].join('\n'));
  }
  console.log(`  Added ${logins.length} demo teachers and demo homework. Passcodes: data/demo-teachers.md`);
}
