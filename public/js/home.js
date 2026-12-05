import { $, api, esc, mountShell, icon } from './core.js';
import { summaryPanel, subjectsPanel, latestPanel, upcomingPanel, notesPanel, stylePanel, buddiesPanel } from './report-view.js';

await mountShell('home');
const r = await api('/api/me');
const p = r.profile;

const hour = new Date().getHours();
const hello = hour < 5 ? 'Still up' : hour < 12 ? 'Good morning' : hour < 18 ? 'Good afternoon' : 'Good evening';
const date = new Date().toLocaleDateString('en-GB', { weekday: 'long', day: 'numeric', month: 'long' });
const first = p.name.split(' ')[0];

const plan = r.plan
  ? `<section class="panel dark" style="display:grid;gap:14px;align-content:start">
      <h2>Your next study session</h2>
      <p class="serif" style="font-size:clamp(1.5rem,3vw,2rem);line-height:1.15;color:#fff;font-weight:600">${esc(r.plan.session)} on ${esc(r.plan.subject)}</p>
      <p>${esc(r.plan.reason)} In each session, ${esc(r.plan.method)}.</p>
      <p class="faint" style="margin-top:auto">${p.style.emoji} You focus best in ${esc(r.plan.when)}. ${esc(p.style.summary)}</p>
    </section>`
  : `<section class="panel dark"><h2>Your study plan</h2><p style="margin-top:10px">A plan appears here once you have your first grades.</p></section>`;

$('#app').innerHTML = `
  <header class="page-head">
    <div>
      <p class="faint">${date}</p>
      <h1>${hello}, ${esc(first)}</h1>
    </div>
    <a class="btn ghost small" href="/card">${icon('card')}My card</a>
  </header>
  <div class="dash">
    <div class="span-7">${summaryPanel(r)}</div>
    <div class="span-5" style="display:grid">${plan}</div>
    <div class="span-7">${subjectsPanel(r)}</div>
    <div class="span-5">${upcomingPanel(r)}</div>
    <div class="span-7">${latestPanel(r)}</div>
    <div class="span-5">${stylePanel(p.style)}</div>
    <div class="span-7">${notesPanel(r)}</div>
    <div class="span-5">${buddiesPanel(r)}</div>
  </div>`;
