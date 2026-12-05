// Attendance: scan student cards at the door. 1st scan = check in, 2nd = check out.
import { $, $$, api, esc, avatarImg, mountShell, toast, fmtTime, icon, drawerLinks } from './core.js';
import { openTeacherQuickView } from './quick-view.js';

await mountShell('attendance');
let classId = Number(new URLSearchParams(location.search).get('class')) || null;
let scanner = null;
let lastText = '';
let lastAt = 0;

$('#app').innerHTML = `
  <header class="page-head">
    <div><h1>Attendance</h1><p class="muted" id="sub">Scan a student card: the first scan checks them in, the second checks them out.</p></div>
  </header>
  <div class="dash" style="align-items:start">
    <section class="span-5" style="display:grid;gap:16px">
      <div class="scanner-box" id="box">
        <div id="reader"></div>
        <div id="idle" style="padding:24px">
          <p style="margin-bottom:14px">Point a card's QR code at the camera.</p>
          <button class="btn" id="start">${icon('scan')}Start scanning</button>
        </div>
      </div>
      <div class="row" id="cam-row" hidden><button class="btn ghost small" id="stop">Stop camera</button></div>
      <div id="result" aria-live="polite"></div>
      <form class="panel form" id="manual" autocomplete="off" style="padding:16px">
        <label class="field"><span>No card? Type a student ID or passcode</span>
          <input class="input" name="text" placeholder="S-1004 or XXXXX-XXXXX"></label>
        <div><button class="btn ghost small" type="submit">Check in / out</button></div>
      </form>
    </section>
    <section class="panel span-7" id="list"><p class="faint">Loading…</p></section>
  </div>`;

/* ---------- Feedback: a short beep (higher = OK, low = problem) ---------- */
let audio;
function beep(ok) {
  try {
    audio ||= new AudioContext();
    const o = audio.createOscillator();
    const g = audio.createGain();
    o.frequency.value = ok ? 880 : 220;
    g.gain.setValueAtTime(0.12, audio.currentTime);
    g.gain.exponentialRampToValueAtTime(0.001, audio.currentTime + 0.18);
    o.connect(g).connect(audio.destination);
    o.start();
    o.stop(audio.currentTime + 0.2);
  } catch { /* sound not available */ }
}

function showResult(r, error) {
  const el = $('#result');
  if (error) {
    el.innerHTML = `<div class="scan-result error pop"><div><h3>Card not recognised</h3><p class="muted">${esc(error)}</p></div></div>`;
    return;
  }
  const s = r.student;
  const what = {
    in: `Checked in at <b>${fmtTime(r.checkIn)}</b>${r.late ? ' · <b>late</b>' : ' · on time'}`,
    out: `Checked out at <b>${fmtTime(r.checkOut)}</b> (in at ${fmtTime(r.checkIn)})`,
    repeat: `Already checked in at ${fmtTime(r.checkIn)}. Scan again later to check out.`,
    done: `Already checked out today at ${fmtTime(r.checkOut)}.`,
  }[r.action];
  const cls = r.action === 'out' || r.action === 'done' ? 'out' : r.late ? 'late' : '';
  el.innerHTML = `<div class="scan-result ${cls} pop">
    ${avatarImg(s.avatar, 'lg', s.name)}
    <div><h3>${esc(s.name)}</h3><p class="faint">${esc(s.code)} · Class ${esc(s.className)}</p><p style="margin-top:6px">${what}</p></div>
  </div>`;
}

async function submit(text) {
  try {
    const r = await api('/api/teacher/attendance/scan', { method: 'POST', body: { text } });
    beep(r.action === 'in' || r.action === 'out');
    showResult(r);
    loadList();
  } catch (err) {
    beep(false);
    showResult(null, err.message);
  }
}

/* ---------- Camera ---------- */
async function startCamera() {
  if (!window.Html5Qrcode) return toast('The scanner is still loading. Try again in a second.');
  scanner ||= new Html5Qrcode('reader', { verbose: false });
  try {
    await scanner.start({ facingMode: 'environment' }, { fps: 10, qrbox: { width: 220, height: 220 } }, (text) => {
      // The camera sees the same card many times per second: only act once per card every 4 s.
      if (text === lastText && Date.now() - lastAt < 4000) return;
      lastText = text;
      lastAt = Date.now();
      submit(text);
    }, () => {});
    $('#idle').hidden = true;
    $('#cam-row').hidden = false;
  } catch {
    toast('Camera not available. Allow camera access, or type the student ID below.');
  }
}
async function stopCamera() {
  if (scanner?.isScanning) await scanner.stop().catch(() => {});
  $('#idle').hidden = false;
  $('#cam-row').hidden = true;
}
$('#start').onclick = startCamera;
$('#stop').onclick = stopCamera;

$('#manual').addEventListener('submit', (e) => {
  e.preventDefault();
  const t = e.target.text.value.trim();
  if (!t) return;
  submit(t);
  e.target.text.value = '';
});

/* ---------- Today's list for one class ---------- */
async function loadList() {
  const d = await api(`/api/teacher/attendance${classId ? `?class=${classId}` : ''}`);
  classId = d.classId;
  const subline = (r) => {
    if (!r.status) return 'Not marked yet';
    if (r.status === 'absent') return 'Marked absent';
    const how = r.byScan ? `Card scanned ${fmtTime(r.checkIn)}` : 'Marked by teacher';
    return r.checkOut ? `${how} · Out ${fmtTime(r.checkOut)}` : how;
  };
  // Roll-call buttons: the current mark is highlighted. 'on-time' shows as Present.
  const choice = (r, value, label) => {
    const current = r.status === 'on-time' ? 'present' : r.status;
    return `<button type="button" class="seg-btn ${value} ${current === value ? 'on' : ''}" data-mark="${value}" data-code="${esc(r.code)}" aria-pressed="${current === value}">${label}</button>`;
  };

  $('#list').innerHTML = `
    <div class="panel-head" style="flex-wrap:wrap">
      <h2>Roll call · ${new Date(`${d.date}T12:00:00`).toLocaleDateString('en-GB', { weekday: 'long', day: 'numeric', month: 'long' })}</h2>
      <select class="input" id="cls" aria-label="Class" style="width:auto;min-height:36px;padding:4px 10px">
        ${d.classes.map((c) => `<option value="${c.id}" ${c.id === d.classId ? 'selected' : ''}>${esc(c.name)}</option>`).join('')}
      </select>
    </div>
    <p class="faint" style="margin-bottom:14px">No phones needed: tap Present, Late or Absent for each student. Cards scanned at the door fill in by themselves.${d.schoolDay ? '' : ' (It\'s the weekend, but you can still practise.)'}</p>
    <div class="stat-row" style="grid-template-columns:repeat(4,1fr);margin-bottom:14px">
      <div class="stat"><b class="tone-good">${d.present}</b><span>present</span></div>
      <div class="stat"><b>${d.late}</b><span>late</span></div>
      <div class="stat"><b class="${d.absent ? 'tone-low' : ''}">${d.absent}</b><span>absent</span></div>
      <div class="stat"><b>${d.unmarked}</b><span>not marked</span></div>
    </div>
    ${d.unmarked ? `<div class="row" style="margin-bottom:12px"><button class="btn small" id="all-present">Mark the other ${d.unmarked} present</button></div>` : ''}
    <ul class="list roll">${d.rows.map((r) => `<li>
      ${avatarImg(r.avatar, 'sm')}
      <div class="grow">
        <a href="/teacher/student/${esc(r.code)}" style="font-weight:600;color:var(--ink);text-decoration:none">${esc(r.name)}</a>
        <p class="faint">${subline(r)}</p>
      </div>
      <div class="seg" role="group" aria-label="Attendance for ${esc(r.name)}">
        ${choice(r, 'present', 'Present')}${choice(r, 'late', 'Late')}${choice(r, 'absent', 'Absent')}
      </div>
      ${r.status && r.status !== 'absent' && !r.checkOut
        ? `<button class="btn ghost small" data-mark="out" data-code="${esc(r.code)}" title="Record that ${esc(r.name)} left">Out</button>`
        : '<span class="out-spacer"></span>'}
    </li>`).join('')}</ul>`;

  $('#cls').onchange = (e) => {
    classId = Number(e.target.value);
    history.replaceState(null, '', `?class=${classId}`);
    loadList();
  };
  $('#all-present')?.addEventListener('click', async (e) => {
    e.target.disabled = true;
    try {
      const r = await api('/api/teacher/attendance/all-present', { method: 'POST', body: { classId } });
      toast(`${r.marked} student${r.marked === 1 ? '' : 's'} marked present.`);
      loadList();
    } catch (err) { toast(err.message); e.target.disabled = false; }
  });
  $$('[data-mark]').forEach((b) => b.addEventListener('click', async () => {
    // Tapping the mark that's already on removes it (undo a mistake).
    const action = b.classList.contains('on') ? 'clear' : b.dataset.mark;
    b.disabled = true;
    try {
      await api('/api/teacher/attendance/mark', { method: 'POST', body: { code: b.dataset.code, action } });
      loadList();
    } catch (err) { toast(err.message); b.disabled = false; }
  }));
}

drawerLinks($('#list'), 'a[href^="/teacher/student/"]', (a) => openTeacherQuickView(a.getAttribute('href').split('/').pop()));
loadList();
