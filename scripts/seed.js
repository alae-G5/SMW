// npm run seed — wipes the database and fills it with fake students.
// Writes data/demo-logins.md and data/demo-cards.html (both git-ignored).
import fs from 'node:fs';
import path from 'node:path';
import QRCode from 'qrcode';
import { config, ROOT } from '../server/config.js';
import { db, transaction } from '../server/db.js';
import { newCard, qrUrl } from '../server/security.js';
import { AVATAR_KEYS } from '../server/avatars.js';
import { lastSchoolDays, localDate } from '../server/time.js';
import { addDemoExtras } from './demo-extras.js';

/* Deterministic random numbers so every seed gives the same school. */
let state = 20261205;
const rand = () => ((state = (state * 1664525 + 1013904223) % 2 ** 32) / 2 ** 32);
const pick = (arr) => arr[Math.floor(rand() * arr.length)];
const between = (a, b) => a + rand() * (b - a);
const dayOffset = (d) => new Date(Date.now() + d * 864e5).toISOString().slice(0, 10);

const CLASSES = [['10-A', 10], ['10-B', 10], ['11-A', 11]];
const SUBJECTS = [
  ['Mathematics', 'Math'], ['Physics', 'Phys'], ['Chemistry', 'Chem'], ['Biology', 'Bio'],
  ['English', 'Eng'], ['French', 'Fr'], ['History', 'Hist'], ['Computer Science', 'CS'],
];

// [name, gender, avatar, class index, favourite subject index]
const PEOPLE = [
  ['Sara Benali', 'female', 'saffron', 0, 3], ['Adam Kowalski', 'male', 'maple', 0, 0],
  ['Lina Haddad', 'female', 'river', 0, 4], ['Yusuf Demir', 'male', 'cedar', 0, 7],
  ['Maya Lindqvist', 'female', 'willow', 0, 2], ['Omar Farouk', 'male', 'harbor', 0, 1],
  ['Chloé Martin', 'female', 'fern', 0, 5], ['Daniel Okafor', 'male', 'slate', 0, 6],
  ['Aisha Rahman', 'female', 'dune', 0, 0], ['Leo Moreau', 'male', 'ink', 0, 7],
  ['Nour El Amrani', 'female', 'coral', 1, 1], ['Ethan Walker', 'male', 'pine', 1, 6],
  ['Ines Duarte', 'female', 'river', 1, 3], ['Karim Zahid', 'male', 'maple', 1, 0],
  ['Hana Sato', 'female', 'willow', 1, 7], ['Lucas Ferreira', 'male', 'harbor', 1, 4],
  ['Amira Saleh', 'female', 'saffron', 1, 2], ['Noah Becker', 'male', 'cedar', 1, 5],
  ['Zoe Andersen', 'female', 'fern', 1, 6], ['Rayan Idrissi', 'male', 'slate', 1, 1],
  ['Salma Tazi', 'female', 'dune', 2, 0], ['Victor Nguyen', 'male', 'ink', 2, 7],
  ['Emma Rossi', 'female', 'coral', 2, 4], ['Mehdi Alaoui', 'male', 'pine', 2, 1],
  ['Lea Fischer', 'female', 'river', 2, 3], ['Samuel Mensah', 'male', 'maple', 2, 6],
  ['Yasmine Kaddour', 'female', 'willow', 2, 5], ['Ali Hassan', 'male', 'harbor', 2, 2],
  ['Clara Novak', 'female', 'fern', 2, 7], ['Jonas Weber', 'unsaid', 'cedar', 2, 0],
];

const ABOUT = [
  'Always sketching in the margins. Ask me about comics.',
  'Football after school, homework after football.',
  'I like puzzles, chess, and things that have one right answer.',
  'Trying to read 30 books this year. At 11 so far.',
  'Volunteer at the library on Saturdays.',
  'Building a small game in my free time.',
  'Learning guitar, badly but happily.',
  'I want to be a doctor, so biology is my thing.',
  'Debate club. I will argue about anything.',
  'Basketball, music, and too much tea.',
  '',
];

const TITLES = {
  Mathematics: ['Quiz: Linear equations', 'Test: Functions', 'Quiz: Probability', 'Test: Vectors'],
  Physics: ['Lab report: Motion', 'Test: Forces', 'Quiz: Energy', 'Test: Electricity'],
  Chemistry: ['Quiz: Atoms', 'Lab report: Reactions', 'Test: Moles', 'Quiz: Acids and bases'],
  Biology: ['Quiz: Cells', 'Test: Genetics', 'Lab report: Enzymes', 'Test: Ecosystems'],
  English: ['Essay: Short story', 'Test: Grammar', 'Presentation: Poetry', 'Reading test'],
  French: ['Dictée', 'Test: Conjugaison', 'Oral presentation', 'Reading test'],
  History: ['Essay: Industrial Revolution', 'Test: World War I', 'Source analysis', 'Test: Cold War'],
  'Computer Science': ['Project: Website', 'Quiz: Algorithms', 'Test: Python basics', 'Project: Database'],
};

const TEACHERS = ['Ms. Haddad', 'Mr. Okafor', 'Mrs. Lindqvist', 'Mr. Benali', 'Ms. Ortega'];
const PRAISE = [
  'Helped a classmate understand the homework without being asked.',
  'Excellent effort on the last project — clearly well organised.',
  'Asks great questions in class. Keep it up.',
  'Big improvement in focus over the last few weeks.',
  'Led the group work calmly and fairly.',
];
const CONCERN = [
  'Homework handed in late twice this month.',
  'Was distracted by the phone during the lab session.',
  'Needs to bring materials to class more consistently.',
  'Talked over others during the discussion. Let\'s work on listening.',
];

const QUIZ_VALUES = { time: ['early', 'day', 'night'], learn: ['visual', 'talk', 'hands', 'read'], social: ['solo', 'group'], pace: ['sprint', 'deep'] };

console.log('  Seeding the database…');
const cards = [];

transaction(() => {
  db.exec('DELETE FROM homework_done; DELETE FROM homework; DELETE FROM teachers; DELETE FROM activity; DELETE FROM reports; DELETE FROM attendance; DELETE FROM sessions; DELETE FROM notes; DELETE FROM grades; DELETE FROM assessments; DELETE FROM students; DELETE FROM subjects; DELETE FROM classes;');

  const classIds = CLASSES.map(([name, grade]) =>
    Number(db.prepare('INSERT INTO classes (name, grade) VALUES (?, ?)').run(name, grade).lastInsertRowid));
  const subjectIds = SUBJECTS.map(([name, short]) =>
    Number(db.prepare('INSERT INTO subjects (name, short) VALUES (?, ?)').run(name, short).lastInsertRowid));

  // Students
  const students = PEOPLE.map(([name, gender, avatar, ci, fi], i) => {
    const card = newCard();
    const c = card.columns;
    const quiz = Object.fromEntries(Object.entries(QUIZ_VALUES).map(([k, v]) => [k, pick(v)]));
    const code = `S-${1001 + i}`;
    const id = Number(db.prepare(`INSERT INTO students
      (code, name, class_id, gender, avatar, about, fav_subject_id, style, passcode_hash, passcode_enc, qr_hash, qr_enc)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`)
      .run(code, name, classIds[ci], gender, `preset:${AVATAR_KEYS.includes(avatar) ? avatar : 'maple'}`,
        ABOUT[i % ABOUT.length], subjectIds[fi], JSON.stringify(quiz),
        c.passcode_hash, c.passcode_enc, c.qr_hash, c.qr_enc).lastInsertRowid);
    cards.push({ code, name, className: CLASSES[ci][0], passcode: card.passcode, url: qrUrl(card.qrToken) });
    const level = between(9, 16.5);
    const skill = SUBJECTS.map((_, si) => level + (si === fi ? 2.5 : 0) + between(-3, 3));
    return { id, classId: classIds[ci], skill, growth: between(-0.6, 1.2) };
  });

  // Tests: three graded per subject per class (last 80 days), plus upcoming ones.
  const insA = db.prepare('INSERT INTO assessments (class_id, subject_id, title, date, max) VALUES (?, ?, ?, ?, ?)');
  const insG = db.prepare('INSERT INTO grades (assessment_id, student_id, score, graded_at) VALUES (?, ?, ?, ?)');
  classIds.forEach((classId) => {
    SUBJECTS.forEach(([subjectName], si) => {
      [-78, -48, -16].forEach((base, k) => {
        const date = dayOffset(base + Math.floor(between(-6, 6)));
        const aid = Number(insA.run(classId, subjectIds[si], TITLES[subjectName][k], date, 20).lastInsertRowid);
        students.filter((s) => s.classId === classId).forEach((s) => {
          if (rand() < 0.03) return; // absent
          const raw = s.skill[si] + s.growth * k + between(-2.5, 2.5);
          insG.run(aid, s.id, Math.max(2, Math.min(20, Math.round(raw * 2) / 2)), `${dayOffset(base + 3)}T16:00:00.000Z`);
        });
      });
    });
    // Upcoming tests (no grades yet)
    [3, 6, 10, 14].forEach((d) => {
      const si = Math.floor(rand() * SUBJECTS.length);
      insA.run(classId, subjectIds[si], TITLES[SUBJECTS[si][0]][3], dayOffset(d), 20);
    });
  });

  // Teacher notes
  const insN = db.prepare('INSERT INTO notes (student_id, kind, text, author, date, created_at) VALUES (?, ?, ?, ?, ?, ?)');
  students.forEach((s) => {
    const n = 1 + Math.floor(rand() * 3);
    for (let i = 0; i < n; i++) {
      const concern = rand() < 0.3;
      const d = dayOffset(-Math.floor(between(1, 60)));
      insN.run(s.id, concern ? 'concern' : 'praise', pick(concern ? CONCERN : PRAISE), pick(TEACHERS), d, `${d}T12:00:00.000Z`);
    }
  });

  // Attendance for the last 30 school days: mostly on time, some late, a few absences.
  const insAtt = db.prepare('INSERT INTO attendance (student_id, date, check_in, check_out) VALUES (?, ?, ?, ?)');
  const at = (ymd, h, m) => { const d = new Date(`${ymd}T00:00:00`); d.setHours(h, m, 0, 0); return d.toISOString(); };
  const schoolDays = lastSchoolDays(31).filter((d) => d !== localDate()); // today starts empty
  students.forEach((s) => {
    const punctual = between(0.75, 0.98);
    schoolDays.forEach((ymd) => {
      if (rand() < 0.05) return; // absent
      const late = rand() > punctual;
      const inMin = late ? 8 * 60 + 16 + Math.floor(rand() * 25) : 7 * 60 + 35 + Math.floor(rand() * 38);
      const outMin = 15 * 60 + 30 + Math.floor(rand() * 50);
      insAtt.run(s.id, ymd, at(ymd, Math.floor(inMin / 60), inMin % 60), at(ymd, Math.floor(outMin / 60), outMin % 60));
    });
  });

  // Pretend everyone last visited 3 weeks ago, so the latest grades and notes show as new.
  db.prepare('UPDATE students SET last_seen_at = ?').run(new Date(Date.now() - 21 * 864e5).toISOString());
});

const teacherLogins = addDemoExtras();

/* ---------- Demo login sheets (git-ignored, they contain passcodes) ---------- */
const dataDir = path.join(ROOT, 'data');
const md = [
  '# Demo logins (fake students)',
  '',
  `School code and head-teacher (admin) code are in your .env file.`,
  '',
  '## Teachers', '',
  'Head teacher (admin): use TEACHER_CODE from .env. Add or change teachers on the Staff page.', '',
  '| Teacher | Subjects | Passcode |', '|---|---|---|',
  ...teacherLogins.map((l) => `| ${l.name} | ${l.subjects} | \`${l.passcode}\` |`), '',
  '## Students', '',
  '| Student ID | Name | Class | Passcode | QR link |',
  '|---|---|---|---|---|',
  ...cards.map((c) => `| ${c.code} | ${c.name} | ${c.className} | \`${c.passcode}\` | ${c.url} |`),
  '',
].join('\n');
fs.writeFileSync(path.join(dataDir, 'demo-logins.md'), md);

const tiles = await Promise.all(cards.map(async (c) => {
  const svg = await QRCode.toString(c.url, { type: 'svg', margin: 1 });
  return `<figure><div class="qr">${svg}</div><figcaption><b>${c.name}</b><br>${c.code} · ${c.className}<br><code>${c.passcode}</code></figcaption></figure>`;
}));
fs.writeFileSync(path.join(dataDir, 'demo-cards.html'), `<!doctype html><meta charset="utf-8"><title>Demo cards</title>
<style>body{font-family:system-ui;margin:24px;display:grid;grid-template-columns:repeat(auto-fill,minmax(180px,1fr));gap:16px}
figure{margin:0;border:1px solid #ccc;border-radius:10px;padding:12px;break-inside:avoid}.qr svg{width:100%;height:auto}
figcaption{font-size:13px;line-height:1.5}code{font-size:14px}</style>${tiles.join('')}`);

console.log(`  Added ${cards.length} students in ${CLASSES.length} classes.`);
console.log('  Demo logins: data/demo-logins.md   Printable QR cards: data/demo-cards.html\n');
