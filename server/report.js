// Builds everything shown about a student. Two versions:
//   publicProfile(): what classmates can see — no grades, no notes.
//   fullReport():    what the student, their parents and teachers see.
import { db } from './db.js';
import { describeStyle } from './style.js';
import { localDate, isWeekend, statusOf, lastSchoolDays } from './time.js';

const round1 = (n) => (n == null ? null : Math.round(n * 10) / 10);
const avg = (arr) => (arr.length ? arr.reduce((a, b) => a + b, 0) / arr.length : null);
const on20 = (score, max) => (score / max) * 20;
export const today = () => localDate();
const daysBetween = (from, to) => Math.round((Date.parse(to) - Date.parse(from)) / 864e5);

const GENDER_LABEL = { female: 'Girl', male: 'Boy', unsaid: 'Prefers not to say' };

export function studentRow(where, value) {
  return db.prepare(`
    SELECT s.*, c.name AS class_name, c.grade, sub.name AS fav_subject
    FROM students s
    JOIN classes c ON c.id = s.class_id
    LEFT JOIN subjects sub ON sub.id = s.fav_subject_id
    WHERE s.${where === 'id' ? 'id' : 'code'} = ?`).get(value);
}

export function publicProfile(s) {
  return {
    code: s.code,
    name: s.name,
    avatar: s.avatar,
    gender: s.gender,
    genderLabel: GENDER_LABEL[s.gender] || '',
    className: s.class_name,
    grade: s.grade,
    favSubject: s.fav_subject,
    favSubjectId: s.fav_subject_id,
    about: s.about,
    style: describeStyle(JSON.parse(s.style)),
  };
}

/** Attendance over the last 20 school days, today's status and the on-time streak. */
export function attendanceSummary(studentId) {
  const now = today();
  const days = lastSchoolDays(20);
  const rows = db.prepare('SELECT date, check_in, check_out, status FROM attendance WHERE student_id = ? AND date >= ?')
    .all(studentId, days[0]);
  const byDate = Object.fromEntries(rows.map((r) => [r.date, r]));
  const strip = days.map((date) => {
    const r = byDate[date];
    if (!r) return { date, status: date === now ? 'pending' : 'absent' };
    const status = statusOf(r);
    return { date, status, checkIn: status === 'absent' ? null : r.check_in, checkOut: r.check_out };
  });
  const counted = strip.filter((d) => d.status !== 'pending');
  let streak = 0;
  for (let i = counted.length - 1; i >= 0 && counted[i].status === 'on-time'; i--) streak += 1;
  const t = byDate[now];
  const tStatus = statusOf(t);
  return {
    today: {
      schoolDay: !isWeekend(now),
      absent: tStatus === 'absent',
      checkIn: t && tStatus !== 'absent' ? t.check_in : null,
      checkOut: t?.check_out || null,
      late: tStatus === 'late',
    },
    days: strip,
    present: counted.filter((d) => d.status !== 'absent').length,
    late: counted.filter((d) => d.status === 'late').length,
    total: counted.length,
    streak,
  };
}

export function fullReport(s) {
  const profile = publicProfile(s);
  const now = today();
  const subjects = db.prepare('SELECT id, name, short FROM subjects ORDER BY id').all();

  // Every graded test of this student, with the class average on that test.
  const results = db.prepare(`
    SELECT a.id, a.title, a.date, a.max, a.subject_id, sub.name AS subject, g.score,
           (SELECT AVG(g2.score) FROM grades g2 WHERE g2.assessment_id = a.id) AS class_avg
    FROM grades g
    JOIN assessments a ON a.id = g.assessment_id
    JOIN subjects sub ON sub.id = a.subject_id
    WHERE g.student_id = ?
    ORDER BY a.date ASC, a.id ASC`).all(s.id);

  const classAvgBySubject = Object.fromEntries(db.prepare(`
    SELECT a.subject_id, AVG(g.score * 20.0 / a.max) AS avg
    FROM grades g JOIN assessments a ON a.id = g.assessment_id
    WHERE a.class_id = ? GROUP BY a.subject_id`).all(s.class_id).map((r) => [r.subject_id, r.avg]));

  const perSubject = subjects.map((sub) => {
    const scores = results.filter((r) => r.subject_id === sub.id).map((r) => on20(r.score, r.max));
    const last = scores.at(-1);
    const before = avg(scores.slice(0, -1));
    return {
      id: sub.id,
      name: sub.name,
      short: sub.short,
      avg: round1(avg(scores)),
      classAvg: round1(classAvgBySubject[sub.id]),
      count: scores.length,
      trend: last != null && before != null ? round1(last - before) : null,
    };
  });

  const graded = perSubject.filter((x) => x.avg != null);
  const best = [...graded].sort((a, b) => b.avg - a.avg)[0] || null;
  const weakest = [...graded].sort((a, b) => a.avg - b.avg)[0] || null;

  const monthAgo = new Date(Date.now() - 30 * 864e5).toISOString().slice(0, 10);
  const allScores = results.map((r) => on20(r.score, r.max));
  const olderScores = results.filter((r) => r.date < monthAgo).map((r) => on20(r.score, r.max));

  const upcoming = db.prepare(`
    SELECT a.id, a.title, a.date, sub.name AS subject
    FROM assessments a JOIN subjects sub ON sub.id = a.subject_id
    WHERE a.class_id = ? AND a.date >= ?
      AND NOT EXISTS (SELECT 1 FROM grades g WHERE g.assessment_id = a.id)
    ORDER BY a.date ASC LIMIT 5`).all(s.class_id, now)
    .map((u) => ({ ...u, inDays: daysBetween(now, u.date) }));

  const notes = db.prepare('SELECT id, kind, text, author, date FROM notes WHERE student_id = ? ORDER BY date DESC, id DESC')
    .all(s.id);

  // Study buddies: same-year students whose favourite subject is your hardest one.
  // Uses what they chose as favourite, never their grades.
  const buddies = weakest
    ? db.prepare(`
        SELECT s.code, s.name, s.avatar, c.name AS class_name
        FROM students s JOIN classes c ON c.id = s.class_id
        WHERE s.fav_subject_id = ? AND s.id != ? AND c.grade = ? AND s.status = 'active'
        ORDER BY (s.class_id = ?) DESC, s.name LIMIT 3`).all(weakest.id, s.id, s.grade, s.class_id)
    : [];

  // Study plan: the next test's subject if it's a weak one, else the weakest subject.
  const nextTest = upcoming[0] || null;
  const nextSubject = nextTest && perSubject.find((p) => p.name === nextTest.subject);
  const focus = nextSubject && (nextSubject.avg == null || nextSubject.avg < 13) ? nextSubject : weakest;
  const testForFocus = focus && upcoming.find((u) => u.subject === focus.name);

  const lastConcern = notes.filter((n) => n.kind === 'concern').map((n) => n.date).sort().at(-1);

  return {
    profile,
    overall: {
      avg: round1(avg(allScores)),
      monthAgoAvg: round1(avg(olderScores)),
      tests: results.length,
      series: results.map((r) => ({ date: r.date, value: round1(on20(r.score, r.max)), subject: r.subject })),
    },
    subjects: perSubject,
    best,
    weakest,
    latest: results.slice(-6).reverse().map((r) => ({
      title: r.title, subject: r.subject, date: r.date, score: r.score, max: r.max, classAvg: round1(r.class_avg),
    })),
    upcoming,
    notes,
    praiseCount: notes.filter((n) => n.kind === 'praise').length,
    attendance: attendanceSummary(s.id),
    daysSinceConcern: lastConcern ? daysBetween(lastConcern, now) : null,
    buddies,
    plan: focus
      ? {
          subject: focus.name,
          when: profile.style.when,
          session: profile.style.session,
          method: profile.style.method,
          reason: testForFocus
            ? `Your ${focus.name} test is ${testForFocus.inDays === 0 ? 'today' : testForFocus.inDays === 1 ? 'tomorrow' : `in ${testForFocus.inDays} days`}.`
            : `${focus.name} is where you have the most room to grow.`,
        }
      : null,
  };
}
