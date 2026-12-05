// Panels that show a student's full report. Used by the student home page
// and by the teacher's student page, so both always look the same.
import { esc, avatarImg, sparkline, radar, fmtDate, fmtTime, tone, n1 } from './core.js';

export function attendanceStrip(a) {
  const label = { 'on-time': 'On time', late: 'Late', absent: 'Absent', pending: 'Today, not checked in yet' };
  return `<div class="att-strip" role="img" aria-label="Last 20 school days: ${a.present} present, ${a.late} late">
    ${a.days.map((d) => `<i class="${d.status}" title="${fmtDate(d.date, { weekday: 'short', day: 'numeric', month: 'short' })}: ${label[d.status]}${d.checkIn ? ` (${fmtTime(d.checkIn)})` : ''}"></i>`).join('')}
  </div>`;
}

export function attendancePanel(a, { you = true } = {}) {
  const t = a.today;
  const todayLine = t.absent
    ? `Marked <span class="tag red">Absent</span> today.`
    : !t.schoolDay && !t.checkIn
    ? 'No school today.'
    : t.checkIn
      ? `Checked in at <b>${fmtTime(t.checkIn)}</b>${t.late ? ' <span class="tag amber">Late</span>' : ''}${t.checkOut ? ` · out at <b>${fmtTime(t.checkOut)}</b>` : ''}`
      : `${you ? 'You haven\'t' : 'Hasn\'t'} checked in yet today.`;
  return `<section class="panel">
    <div class="panel-head"><h2>Attendance</h2><span class="faint">Last 20 school days</span></div>
    <p style="margin-bottom:14px">${todayLine}</p>
    <div class="row" style="gap:22px;margin-bottom:14px">
      <p><span class="score" style="font-size:1.6rem">${a.present}</span><small class="faint"> / ${a.total} days</small></p>
      <p><span class="score" style="font-size:1.6rem">${a.late}</span><small class="faint"> late</small></p>
      <p><span class="score tone-good" style="font-size:1.6rem">${a.streak}</span><small class="faint"> on time in a row</small></p>
    </div>
    ${attendanceStrip(a)}
    <div class="legend" style="margin-top:10px"><span><i></i>On time</span><span><i class="late"></i>Late</span><span><i class="absent"></i>Absent</span></div>
  </section>`;
}

export function summaryPanel(r, { you = true } = {}) {
  const o = r.overall;
  const delta = o.avg != null && o.monthAgoAvg != null ? Math.round((o.avg - o.monthAgoAvg) * 10) / 10 : null;
  const deltaText = delta == null ? '' : delta > 0 ? `up ${n1(delta)} since last month` : delta < 0 ? `down ${n1(-delta)} since last month` : 'same as last month';
  return `<section class="panel">
    <div class="panel-head"><h2>Overall average</h2><span class="faint">${o.tests} graded tests</span></div>
    <div class="row" style="align-items:flex-end;gap:18px">
      <p class="serif ${tone(o.avg)}" style="font-size:clamp(3rem,7vw,4.4rem);line-height:.9;font-weight:600"><span data-count="${o.avg ?? ''}">${n1(o.avg)}</span><span style="font-size:1.2rem;color:var(--ink-3);font-weight:500"> /20</span></p>
      <div style="padding-bottom:6px">
        ${deltaText ? `<p class="${delta > 0 ? 'tone-good' : delta < 0 ? 'tone-low' : 'muted'}" style="font-weight:600">${delta > 0 ? '↑' : delta < 0 ? '↓' : '→'} ${deltaText}</p>` : ''}
        ${r.best ? `<p class="muted">${you ? 'Your' : 'Their'} strongest subject is <span class="mark">${esc(r.best.name)}</span></p>` : ''}
      </div>
    </div>
    <div style="margin-top:18px">${sparkline(o.series)}</div>
    ${o.series.length >= 2 ? '<p class="faint" style="margin-top:6px">Each dot is one test. The line is the average of the last five.</p>' : ''}
  </section>`;
}

export function subjectsPanel(r) {
  return `<section class="panel">
    <div class="panel-head"><h2>Subjects</h2><span class="faint">Dashed line: class average</span></div>
    <div class="dash" style="gap:12px;align-items:center">
      <div class="span-6">${radar(r.subjects)}</div>
      <ul class="list span-6">
        ${r.subjects.map((s) => `<li>
          <div class="grow">
            <div class="row" style="justify-content:space-between;gap:8px">
              <span class="ellipsis" style="font-weight:500">${esc(s.name)}${r.best && r.best.id === s.id ? ' <span class="tag green">Best</span>' : ''}</span>
              <span class="score ${tone(s.avg)}">${n1(s.avg)}${s.trend != null && Math.abs(s.trend) >= 1 ? ` <small>${s.trend > 0 ? '↑' : '↓'}</small>` : ''}</span>
            </div>
            <div class="bar" style="margin-top:6px" title="Class average ${n1(s.classAvg)}">
              <i style="width:${((s.avg ?? 0) / 20) * 100}%;${s.avg != null && s.avg < 10 ? 'background:var(--red)' : ''}"></i>
              ${s.classAvg != null ? `<b style="left:${(s.classAvg / 20) * 100}%"></b>` : ''}
            </div>
          </div>
        </li>`).join('')}
      </ul>
    </div>
  </section>`;
}

export function latestPanel(r) {
  return `<section class="panel">
    <div class="panel-head"><h2>Latest results</h2></div>
    ${r.latest.length ? `<ul class="list">${r.latest.map((t) => {
      const v20 = (t.score / t.max) * 20;
      const vs = t.classAvg != null ? Math.round((t.score - t.classAvg) * 10) / 10 : null;
      return `<li>
        <div class="grow">
          <p class="ellipsis" style="font-weight:500">${esc(t.title)}</p>
          <p class="faint">${esc(t.subject)} · ${fmtDate(t.date)}${vs != null ? ` · ${vs >= 0 ? `${n1(vs)} above` : `${n1(-vs)} below`} class average` : ''}</p>
        </div>
        <span class="score ${tone(v20)}">${n1(t.score)}<small> /${n1(t.max)}</small></span>
      </li>`;
    }).join('')}</ul>` : '<p class="empty">No grades yet. They appear here as soon as a teacher adds them.</p>'}
  </section>`;
}

export function upcomingPanel(r) {
  return `<section class="panel">
    <div class="panel-head"><h2>Coming up</h2></div>
    ${r.upcoming.length ? `<ul class="list">${r.upcoming.map((u) => `<li>
      <div style="width:52px;text-align:center;flex:none">
        <p class="serif" style="font-size:1.5rem;font-weight:600;line-height:1">${new Date(`${u.date}T12:00:00`).getDate()}</p>
        <p class="faint" style="font-size:.75rem">${fmtDate(u.date, { month: 'short' })}</p>
      </div>
      <div class="grow"><p style="font-weight:500;line-height:1.3">${esc(u.title)}</p><p class="faint">${esc(u.subject)}</p></div>
      <span class="tag ${u.inDays <= 3 ? 'red' : ''}">${u.inDays === 0 ? 'Today' : u.inDays === 1 ? 'Tomorrow' : `In ${u.inDays} days`}</span>
    </li>`).join('')}</ul>` : '<p class="empty">No tests planned yet.</p>'}
  </section>`;
}

export function notesPanel(r, { onDelete = false } = {}) {
  const streak = r.daysSinceConcern == null ? 'No concerns noted.' : r.daysSinceConcern === 0 ? 'Latest concern noted today.' : `${r.daysSinceConcern} days since the last concern.`;
  return `<section class="panel">
    <div class="panel-head"><h2>Teacher notes</h2><span class="faint">${streak}</span></div>
    ${r.notes.length ? `<ul class="list">${r.notes.map((n) => `<li style="align-items:flex-start">
      <span class="tag ${n.kind === 'praise' ? 'green' : 'red'}" style="margin-top:2px">${n.kind === 'praise' ? 'Praise' : 'Concern'}</span>
      <div class="grow"><p>${esc(n.text)}</p><p class="faint">${esc(n.author)} · ${fmtDate(n.date)}</p></div>
      ${onDelete ? `<button class="link-btn" data-del-note="${n.id}" aria-label="Delete note">Delete</button>` : ''}
    </li>`).join('')}</ul>` : '<p class="empty">No notes from teachers yet.</p>'}
  </section>`;
}

export function stylePanel(style) {
  return `<section class="panel">
    <div class="panel-head"><h2>Study style</h2></div>
    <div class="row" style="gap:14px;align-items:flex-start;flex-wrap:nowrap">
      <span style="font-size:2.4rem;line-height:1">${style.emoji}</span>
      <div><p class="serif" style="font-size:1.3rem;font-weight:600;line-height:1.2">${esc(style.name)}</p><p class="muted" style="margin-top:4px">${esc(style.summary)}</p></div>
    </div>
    <ul style="margin:16px 0 0;padding-left:18px;display:grid;gap:6px;color:var(--ink-2)">${style.tips.map((t) => `<li>${esc(t)}</li>`).join('')}</ul>
  </section>`;
}

export function buddiesPanel(r) {
  if (!r.weakest) return '';
  return `<section class="panel">
    <div class="panel-head"><h2>Study buddies</h2></div>
    <p class="muted" style="margin-bottom:14px">These students in your year chose <b>${esc(r.weakest.name)}</b> as their favourite subject. Ask one of them to revise together.</p>
    ${r.buddies.length ? `<ul class="list">${r.buddies.map((b) => `<li>
      ${avatarImg(b.avatar, 'sm')}
      <div class="grow"><a href="/u/${esc(b.code)}" style="font-weight:600;color:var(--ink);text-decoration:none">${esc(b.name)}</a><p class="faint">Class ${esc(b.class_name)}</p></div>
    </li>`).join('')}</ul>` : '<p class="empty">Nobody has picked it yet.</p>'}
  </section>`;
}
