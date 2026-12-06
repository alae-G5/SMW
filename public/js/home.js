import { $, $$, api, esc, mountShell, icon, openDrawer, countUp, timeAgo, n1, tone } from './core.js';
import {
  summaryPanel, subjectsPanel, latestPanel, upcomingPanel, notesPanel, stylePanel, buddiesPanel, attendancePanel,
} from './report-view.js';
import { openPublicProfile } from './quick-view.js';
import { homeworkList, bindHomework } from './homework-view.js';

const session = await mountShell('home');
const [r, updates, hw] = await Promise.all([api('/api/me'), api('/api/me/updates'), api('/api/me/homework')]);
const p = r.profile;

const hour = new Date().getHours();
const hello = hour < 5 ? 'Still up' : hour < 12 ? 'Good morning' : hour < 18 ? 'Good afternoon' : 'Good evening';
const date = new Date().toLocaleDateString('en-GB', { weekday: 'long', day: 'numeric', month: 'long' });
const first = p.name.split(' ')[0];

const plan = r.plan
  ? `<section class="panel dark" style="display:grid;gap:14px;align-content:start;height:100%">
      <h2>Your next study session</h2>
      <p class="serif" style="font-size:clamp(1.5rem,3vw,2rem);line-height:1.15;color:#fff;font-weight:600">${esc(r.plan.session)} on ${esc(r.plan.subject)}</p>
      <p>${esc(r.plan.reason)} In each session, ${esc(r.plan.method)}.</p>
      <p class="faint" style="margin-top:auto">${p.style.emoji} You focus best in ${esc(r.plan.when)}. ${esc(p.style.summary)}</p>
    </section>`
  : `<section class="panel dark" style="height:100%"><h2>Your study plan</h2><p style="margin-top:10px">A plan appears here once you have your first grades.</p></section>`;

$('#app').innerHTML = `
  <header class="page-head">
    <div>
      <p class="faint">${date}</p>
      <h1>${hello}, ${esc(first)}</h1>
    </div>
    <div class="row">
      <button class="btn ghost small" id="updates" aria-label="Updates${updates.unread ? `, ${updates.unread} new` : ''}">
        ${icon('bell')}Updates${updates.unread ? ` <span class="badge" id="badge">${updates.unread}</span>` : ''}
      </button>
      <a class="btn ghost small" href="/card">${icon('card')}My card</a>
    </div>
  </header>
  ${session.status === 'pending' ? `<div class="panel" role="status" style="margin-bottom:18px;background:color-mix(in srgb, var(--marker) 22%, var(--sheet));border-color:var(--marker)">
    <h2>⏳ Your profile is waiting for a teacher</h2>
    <p class="muted" style="margin-top:6px">A teacher checks every new profile so nobody can pretend to be someone else. Until then, classmates can't see you and you can't see them. Your grades and card already work.</p>
  </div>` : ''}
  <div class="dash reveal">
    <div class="span-7" style="--i:0">${summaryPanel(r)}</div>
    <div class="span-5" style="--i:1">${plan}</div>
    <div class="span-7" style="--i:2">${subjectsPanel(r)}</div>
    <div class="span-5" style="--i:3;display:grid;gap:18px;align-content:start">
      <section class="panel" id="hw-panel"></section>
      ${attendancePanel(r.attendance)}
    </div>
    <div class="span-7" style="--i:4">${latestPanel(r)}</div>
    <div class="span-5" style="--i:5;display:grid;gap:18px;align-content:start">${upcomingPanel(r)}${stylePanel(p.style)}</div>
    <div class="span-7" style="--i:6">${notesPanel(r)}</div>
    <div class="span-5" style="--i:7">${buddiesPanel(r)}</div>
  </div>`;

countUp($('[data-count]'), r.overall.avg);

// Study buddies open in the slide-out panel.
$$('#app a[href^="/u/"]').forEach((a) => a.addEventListener('click', (e) => {
  if (e.ctrlKey || e.metaKey || e.shiftKey) return;
  e.preventDefault();
  openPublicProfile(a.getAttribute('href').slice(3));
}));

/* ---------- Updates panel ---------- */
$('#updates').addEventListener('click', async () => {
  const items = updates.items;
  openDrawer({
    title: 'Updates',
    body: items.length
      ? `<ul class="list">${items.map((i) => `<li style="align-items:flex-start">
          ${i.unread ? '<span class="unread-dot" aria-label="New"></span>' : '<span style="width:8px;flex:none"></span>'}
          <div class="grow">
            ${i.type === 'homework'
              ? `<p><b>New homework</b> in ${esc(i.subject)}: ${esc(i.title)}</p><p class="muted">From ${esc(i.author)} · due ${esc(i.due)}</p>`
              : i.type === 'grade'
              ? `<p><b>New grade</b> in ${esc(i.subject)}: ${esc(i.title)}</p>`
              : `<p><b>${i.kind === 'praise' ? 'Praise' : 'Concern'}</b> from ${esc(i.author)}</p><p class="muted">${esc(i.text)}</p>`}
            <p class="faint">${timeAgo(i.at)}</p>
          </div>
          ${i.type === 'grade' ? `<span class="score ${tone((i.score / i.max) * 20)}">${n1(i.score)}<small> /${n1(i.max)}</small></span>` : ''}
        </li>`).join('')}</ul>`
      : '<p class="empty">Nothing new yet. Grades and teacher notes show up here.</p>',
  });
  if (updates.unread) {
    await api('/api/me/updates/seen', { method: 'POST', body: {} });
    updates.unread = 0;
    $('#badge')?.remove();
    items.forEach((i) => { i.unread = false; });
  }
});

/* ---------- Homework panel: what's due next, tick it off here ---------- */
function drawHomework(items) {
  const todo = items.filter((h) => !h.done);
  const box = $('#hw-panel');
  box.innerHTML = `<div class="panel-head"><h2>Homework</h2><a href="/homework">${todo.length ? `${todo.length} to do` : 'See all'}</a></div>
    ${homeworkList(todo.slice(0, 4))}`;
  bindHomework(box, async () => drawHomework((await api('/api/me/homework')).items));
}
drawHomework(hw.items);
