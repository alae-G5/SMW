# Classbook

![Student home page](docs/screenshots/04-home.png)

A school portal built around a student card. Students and parents sign in by scanning the card's QR code or typing its passcode, then see grades, teacher notes, upcoming tests, a study plan, and their study style. Teachers use a secret code to grade classes by hand or import Excel files.

## Run it

You need [Node.js](https://nodejs.org) 22.13 or newer.

```bash
npm install
npm run setup   # creates .env with random secrets + fills the demo database
npm start       # → http://localhost:3000
```

`npm run seed` resets the demo data at any time.

After setup, open:

- `data/demo-logins.md`: every fake student with their passcode and QR link
- `data/demo-cards.html`: printable QR cards for all fake students
- `.env`: the **teacher code** and the **school code** (needed to create a new profile)

## Teachers and the head teacher

- **Head teacher (admin):** sign in on the teacher page with `TEACHER_CODE` from `.env`. Opens the **Staff** page to add teachers, show or reset their passcodes, limit them to their subjects, turn accounts off, and see the **activity log** (who changed which grade, note or homework).
- **Teachers:** sign in with their **own passcode**. Notes, grades and homework are signed with their real name automatically. A teacher limited to Maths can't touch Physics grades.
- Demo teachers and their passcodes: `data/demo-logins.md` (after `npm run seed`) or `data/demo-teachers.md`.

## Homework

Teachers post homework (class, subject, title, details, due date) on **Homework** and see how many students finished it. Students and parents see it on the home page and the Homework page, tick it off, and get new homework in the Updates bell.

## New profiles and reports

New self-made profiles wait for a teacher's approval and are invisible until then. Teachers see warnings for duplicate names and many sign-ups from one network, and can reject all at once. Students can report profiles; only teachers can rename students.

## Who can see what

| | Classmates | Student & parents | Teachers |
|---|---|---|---|
| Name, photo, class, gender, favourite subject, study style, about | ✅ | ✅ | ✅ |
| Grades, averages, teacher notes, study plan | ❌ | ✅ | ✅ |
| Passcode and QR code | ❌ | ✅ | ✅ (to reprint or reset) |
| Gradebook, imports, writing notes | ❌ | ❌ | ✅ |

## How it stays secure

- **Secrets live in `.env`**, which is listed in `.gitignore`, so it never reaches GitHub. Only `.env.example` (no real values) is committed.
- **The server checks every request.** Changing the URL from `/home` to `/teacher` redirects to the teacher sign-in page, and every `/api/teacher/...` call answers `403` unless the session belongs to a teacher. Hiding buttons in the browser is never the protection.
- **Sessions** are random tokens in an `httpOnly` cookie, so page scripts can't read them.
- **Passcodes and QR keys** are stored as HMAC hashes for sign-in lookups, plus an AES-encrypted copy so the owner can see their card again.
- **Lost card?** "Reset card" makes a new QR code and passcode. The old ones stop working and old sessions are signed out.
- **Guessing is limited:** 8 wrong passcodes (5 for the teacher code) locks that device out for 15 minutes.
- **The school code** stops strangers from creating profiles.
- Everything users type is escaped before display, and a strict Content-Security-Policy blocks injected scripts.

## Project layout

```
server/      Express server, database, security, reports
  app.js       every page and API route (with role checks)
  security.js  passcodes, QR keys, sessions, rate limits
  report.js    grade averages, study plan, what classmates may see
scripts/     setup (creates .env) and seed (fake students)
views/       public pages (landing, sign in, join, teacher sign in)
public/      CSS and the browser JavaScript for every page
data/        SQLite database + demo logins (git-ignored)
```

## Putting it on GitHub

```bash
git init
git add .
git commit -m "Classbook"
git remote add origin https://github.com/<you>/classbook.git
git push -u origin main
```

Check with `git status` before committing: `.env` and `data/` must **not** be listed.

## Sharing it for free (no account, no card)

With the site running (`npm start`), open a second terminal and run:

```bash
npm run share
```

This uses Cloudflare's free quick tunnel (install once with `winget install Cloudflare.cloudflared`). It prints an address like `https://some-random-words.trycloudflare.com` that anyone can open from any phone, and phone cameras can scan QR codes because it's `https`. It works only while your PC and both terminals are running, and the address changes every time. QR codes always point at the address you're using.

## Putting it online

GitHub Pages only serves static files, but Classbook needs its server. Free hosts that run Node include Render and Railway. Set the same variables from `.env` in the host's "Environment" settings, plus `NODE_ENV=production` and `PUBLIC_URL=https://your-site-address`. Phone cameras only work on `https://` addresses (or `localhost`).
