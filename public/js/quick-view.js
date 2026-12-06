// Slide-out previews of a person, so you can look without leaving the page.
import { api, esc, avatarImg, openDrawer, fmtDate, tone, n1 } from './core.js';
import { stylePanel, attendanceStrip } from './report-view.js';

const loading = '<p class="faint">Loading…</p>';

/** What classmates see: no grades. */
export async function openPublicProfile(code) {
  const d = openDrawer({ title: 'Profile', body: loading });
  try {
    const { profile: p, isMe } = await api(`/api/people/${encodeURIComponent(code)}`);
    d.body.innerHTML = `
      <div class="quick-head">
        ${avatarImg(p.avatar, 'lg', p.name)}
        <div>
          <h3>${esc(p.name)}</h3>
          <p class="muted">Grade ${p.grade} · Class ${esc(p.className)}${p.genderLabel ? ` · ${esc(p.genderLabel)}` : ''}</p>
          ${p.favSubject ? `<span class="tag green" style="margin-top:8px">Loves ${esc(p.favSubject)}</span>` : ''}
        </div>
      </div>
      <p class="${p.about ? '' : 'muted'}">${p.about ? esc(p.about) : 'No description yet.'}</p>
      ${stylePanel(p.style)}
      <p class="faint">${esc(p.code)} · Grades are private.</p>
      <a class="btn ghost" href="/u/${esc(p.code)}">${isMe ? 'Open my profile' : 'Open full profile'}</a>
      ${isMe ? '' : '<button class="link-btn" data-report style="justify-self:start;color:var(--ink-3)">Report this profile</button>'}`;
    d.body.querySelector('[data-report]')?.addEventListener('click', () => reportProfile(p));
  } catch (err) {
    d.body.innerHTML = `<p class="empty">${esc(err.message)}</p>`;
  }
}

/** Teacher's quick look: grades, attendance and the latest notes. */
export async function openTeacherQuickView(code) {
  const d = openDrawer({ title: 'Student', body: loading });
  try {
    const r = await api(`/api/teacher/student/${encodeURIComponent(code)}`);
    const p = r.profile;
    const a = r.attendance;
    d.body.innerHTML = `
      <div class="quick-head">
        ${avatarImg(p.avatar, 'lg', p.name)}
        <div>
          <h3>${esc(p.name)}</h3>
          <p class="muted">${esc(p.code)} · Class ${esc(p.className)}</p>
          <p class="faint">${p.style.emoji} ${esc(p.style.name)}</p>
        </div>
      </div>
      <div class="stat-row">
        <div class="stat"><b class="${tone(r.overall.avg)}">${n1(r.overall.avg)}</b><span>average /20</span></div>
        <div class="stat"><b>${a.present}/${a.total}</b><span>days present</span></div>
        <div class="stat"><b>${a.late}</b><span>times late</span></div>
      </div>
      <div>
        <p style="margin-bottom:8px">${r.best ? `Strongest: <span class="mark">${esc(r.best.name)}</span>` : ''}${r.weakest && r.best && r.weakest.id !== r.best.id ? ` · Needs help: <b>${esc(r.weakest.name)}</b>` : ''}</p>
        ${attendanceStrip(a)}
      </div>
      <section>
        <h3 style="margin-bottom:8px">Latest results</h3>
        <ul class="list">${r.latest.slice(0, 4).map((t) => `<li>
          <div class="grow"><p class="ellipsis" style="font-weight:500">${esc(t.title)}</p><p class="faint">${esc(t.subject)} · ${fmtDate(t.date)}</p></div>
          <span class="score ${tone((t.score / t.max) * 20)}">${n1(t.score)}<small> /${n1(t.max)}</small></span>
        </li>`).join('') || '<li class="faint">No grades yet.</li>'}</ul>
      </section>
      ${r.notes.length ? `<section>
        <h3 style="margin-bottom:8px">Latest note</h3>
        <p><span class="tag ${r.notes[0].kind === 'praise' ? 'green' : 'red'}">${r.notes[0].kind === 'praise' ? 'Praise' : 'Concern'}</span> ${esc(r.notes[0].text)}</p>
        <p class="faint">${esc(r.notes[0].author)} · ${fmtDate(r.notes[0].date)}</p>
      </section>` : ''}
      <a class="btn" href="/teacher/student/${esc(p.code)}">Open full report</a>`;
  } catch (err) {
    d.body.innerHTML = `<p class="empty">${esc(err.message)}</p>`;
  }
}

/** Let a student flag a fake, impersonating or rude profile for teachers. */
export function reportProfile(p) {
  const d = openDrawer({
    title: 'Report a profile',
    body: `<p>What's wrong with <b>${esc(p.name)}</b> (${esc(p.code)})?</p>
      <div class="choices stack" role="radiogroup">
        <label class="choice"><input type="radio" name="reason" value="impersonation"><span>Pretending to be someone else</span></label>
        <label class="choice"><input type="radio" name="reason" value="fake"><span>Fake profile, not a real student</span></label>
        <label class="choice"><input type="radio" name="reason" value="rude"><span>Rude name, photo or text</span></label>
      </div>
      <p class="faint">Only teachers see reports. They won't tell ${esc(p.name.split(' ')[0])} who reported.</p>
      <p class="error" role="alert" hidden></p>
      <button class="btn" data-send>Send report</button>`,
  });
  d.body.querySelector('[data-send]').addEventListener('click', async () => {
    const reason = d.body.querySelector('input[name=reason]:checked')?.value;
    const err = d.body.querySelector('.error');
    if (!reason) { err.textContent = 'Pick a reason.'; err.hidden = false; return; }
    try {
      await api(`/api/people/${encodeURIComponent(p.code)}/report`, { method: 'POST', body: { reason } });
      d.body.innerHTML = '<p class="empty">Thanks. A teacher will look at it.</p>';
    } catch (e) { err.textContent = e.message; err.hidden = false; }
  });
}
