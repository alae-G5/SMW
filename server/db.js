// SQLite database (built into Node, no extra install). One file: data/classbook.db
import fs from 'node:fs';
import path from 'node:path';
import { DatabaseSync } from 'node:sqlite';
import { ROOT } from './config.js';

const dataDir = path.join(ROOT, 'data');
fs.mkdirSync(dataDir, { recursive: true });

export const DB_FILE = path.join(dataDir, 'classbook.db');
export const db = new DatabaseSync(DB_FILE);

db.exec(`
  PRAGMA journal_mode = WAL;
  PRAGMA foreign_keys = ON;

  CREATE TABLE IF NOT EXISTS classes (
    id    INTEGER PRIMARY KEY,
    name  TEXT UNIQUE NOT NULL,
    grade INTEGER NOT NULL
  );

  CREATE TABLE IF NOT EXISTS subjects (
    id    INTEGER PRIMARY KEY,
    name  TEXT UNIQUE NOT NULL,
    short TEXT NOT NULL
  );

  CREATE TABLE IF NOT EXISTS students (
    id             INTEGER PRIMARY KEY,
    code           TEXT UNIQUE NOT NULL,          -- public student ID, e.g. S-1042
    name           TEXT NOT NULL,
    class_id       INTEGER NOT NULL REFERENCES classes(id),
    gender         TEXT NOT NULL,
    avatar         TEXT NOT NULL,                 -- "preset:<key>" or a small data:image URL
    about          TEXT NOT NULL DEFAULT '',
    fav_subject_id INTEGER REFERENCES subjects(id),
    style          TEXT NOT NULL,                 -- JSON answers of the study-style quiz
    passcode_hash  TEXT UNIQUE NOT NULL,          -- HMAC, used to look up a login
    passcode_enc   TEXT NOT NULL,                 -- AES-GCM, so the owner can see it again
    qr_hash        TEXT UNIQUE NOT NULL,
    qr_enc         TEXT NOT NULL,
    created_at     TEXT NOT NULL DEFAULT (datetime('now'))
  );

  CREATE TABLE IF NOT EXISTS assessments (
    id         INTEGER PRIMARY KEY,
    class_id   INTEGER NOT NULL REFERENCES classes(id),
    subject_id INTEGER NOT NULL REFERENCES subjects(id),
    title      TEXT NOT NULL,
    date       TEXT NOT NULL,                     -- YYYY-MM-DD
    max        REAL NOT NULL DEFAULT 20
  );

  CREATE TABLE IF NOT EXISTS grades (
    assessment_id INTEGER NOT NULL REFERENCES assessments(id) ON DELETE CASCADE,
    student_id    INTEGER NOT NULL REFERENCES students(id) ON DELETE CASCADE,
    score         REAL NOT NULL,
    PRIMARY KEY (assessment_id, student_id)
  );

  CREATE TABLE IF NOT EXISTS notes (
    id         INTEGER PRIMARY KEY,
    student_id INTEGER NOT NULL REFERENCES students(id) ON DELETE CASCADE,
    kind       TEXT NOT NULL CHECK (kind IN ('praise', 'concern')),
    text       TEXT NOT NULL,
    author     TEXT NOT NULL,
    date       TEXT NOT NULL
  );

  CREATE TABLE IF NOT EXISTS sessions (
    token_hash   TEXT PRIMARY KEY,
    role         TEXT NOT NULL CHECK (role IN ('student', 'teacher')),
    student_id   INTEGER REFERENCES students(id) ON DELETE CASCADE,
    teacher_name TEXT,
    expires_at   INTEGER NOT NULL
  );
`);

// ---- Added later: attendance, timestamps for "new since your last visit" ----
db.exec(`
  CREATE TABLE IF NOT EXISTS attendance (
    student_id INTEGER NOT NULL REFERENCES students(id) ON DELETE CASCADE,
    date       TEXT NOT NULL,                     -- local school day, YYYY-MM-DD
    check_in   TEXT NOT NULL,                     -- ISO time
    check_out  TEXT,
    PRIMARY KEY (student_id, date)
  );
`);

function addColumn(table, column, type) {
  const has = db.prepare(`PRAGMA table_info(${table})`).all().some((c) => c.name === column);
  if (!has) db.exec(`ALTER TABLE ${table} ADD COLUMN ${column} ${type}`);
}
addColumn('grades', 'graded_at', 'TEXT');
addColumn('notes', 'created_at', 'TEXT');
addColumn('students', 'last_seen_at', 'TEXT');
// Roll call: a teacher's mark ('present' | 'late' | 'absent'). Empty = worked out from the check-in time.
addColumn('attendance', 'status', 'TEXT');
// Anti-abuse: new self-made profiles wait for a teacher ('pending'); everyone already here is 'active'.
addColumn('students', 'status', "TEXT NOT NULL DEFAULT 'active'");
addColumn('students', 'joined_from', 'TEXT'); // hashed network address, to spot many sign-ups from one place
db.exec(`
  CREATE TABLE IF NOT EXISTS reports (
    id          INTEGER PRIMARY KEY,
    student_id  INTEGER NOT NULL REFERENCES students(id) ON DELETE CASCADE,  -- the profile reported
    reporter_id INTEGER NOT NULL REFERENCES students(id) ON DELETE CASCADE,
    reason      TEXT NOT NULL,
    created_at  TEXT NOT NULL,
    UNIQUE (student_id, reporter_id)
  );
`);
db.exec(`
  UPDATE grades SET graded_at = (SELECT date FROM assessments a WHERE a.id = grades.assessment_id) || 'T15:00:00.000Z'
    WHERE graded_at IS NULL;
  UPDATE notes SET created_at = date || 'T12:00:00.000Z' WHERE created_at IS NULL;
`);

// ---- Teacher accounts, homework and an activity log ----
db.exec(`
  CREATE TABLE IF NOT EXISTS teachers (
    id            INTEGER PRIMARY KEY,
    name          TEXT NOT NULL,
    subjects      TEXT NOT NULL DEFAULT '[]',   -- JSON list of subject ids; empty = all subjects
    passcode_hash TEXT UNIQUE NOT NULL,
    passcode_enc  TEXT NOT NULL,
    active        INTEGER NOT NULL DEFAULT 1,
    created_at    TEXT NOT NULL DEFAULT (datetime('now'))
  );

  CREATE TABLE IF NOT EXISTS homework (
    id           INTEGER PRIMARY KEY,
    class_id     INTEGER NOT NULL REFERENCES classes(id) ON DELETE CASCADE,
    subject_id   INTEGER NOT NULL REFERENCES subjects(id),
    title        TEXT NOT NULL,
    details      TEXT NOT NULL DEFAULT '',
    due_date     TEXT NOT NULL,                  -- YYYY-MM-DD
    teacher_id   INTEGER,
    teacher_name TEXT NOT NULL,
    created_at   TEXT NOT NULL
  );

  CREATE TABLE IF NOT EXISTS homework_done (
    homework_id INTEGER NOT NULL REFERENCES homework(id) ON DELETE CASCADE,
    student_id  INTEGER NOT NULL REFERENCES students(id) ON DELETE CASCADE,
    done_at     TEXT NOT NULL,
    PRIMARY KEY (homework_id, student_id)
  );

  CREATE TABLE IF NOT EXISTS activity (
    id           INTEGER PRIMARY KEY,
    at           TEXT NOT NULL,
    teacher_id   INTEGER,
    teacher_name TEXT NOT NULL,
    action       TEXT NOT NULL,
    detail       TEXT NOT NULL DEFAULT ''
  );
`);
addColumn('sessions', 'teacher_id', 'INTEGER');
addColumn('sessions', 'is_admin', 'INTEGER NOT NULL DEFAULT 0');
addColumn('grades', 'updated_by', 'TEXT');

export function transaction(fn) {
  db.exec('BEGIN');
  try {
    const result = fn();
    db.exec('COMMIT');
    return result;
  } catch (err) {
    db.exec('ROLLBACK');
    throw err;
  }
}
