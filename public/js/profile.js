import { $, api, esc, avatarImg, mountShell } from './core.js';
import { stylePanel } from './report-view.js';
import { reportProfile } from './quick-view.js';

await mountShell('people');
const code = decodeURIComponent(location.pathname.split('/').pop());

try {
  const { profile: p, isMe } = await api(`/api/people/${encodeURIComponent(code)}`);
  document.title = `${p.name} · Classbook`;
  $('#app').innerHTML = `
    <p style="margin-bottom:20px"><a href="/people">← All people</a></p>
    ${isMe ? `<div class="panel" style="background:var(--mint);border-color:var(--mint);padding:14px 18px;margin-bottom:18px" role="note">
      This is what classmates see when they open your profile. <a href="/settings">Edit profile</a></div>` : ''}
    <header class="row" style="gap:24px;margin-bottom:28px;flex-wrap:wrap">
      ${avatarImg(p.avatar, 'xl', `${p.name}`)}
      <div>
        <h1>${esc(p.name)}</h1>
        <p class="muted" style="margin-top:6px">Grade ${p.grade} · Class ${esc(p.className)}${p.genderLabel ? ` · ${esc(p.genderLabel)}` : ''}</p>
        <div class="row" style="margin-top:12px;gap:8px">
          ${p.favSubject ? `<span class="tag green">Loves ${esc(p.favSubject)}</span>` : ''}
          <span class="tag">${esc(p.code)}</span>
        </div>
      </div>
    </header>
    <div class="dash">
      <section class="panel span-7">
        <div class="panel-head"><h2>About</h2></div>
        <p class="${p.about ? '' : 'muted'}" style="font-size:1.05rem;max-width:60ch">${p.about ? esc(p.about) : `${esc(p.name.split(' ')[0])} hasn't written anything yet.`}</p>
        <dl style="display:grid;grid-template-columns:auto 1fr;gap:8px 20px;margin:22px 0 0">
          <dt class="faint">Grade</dt><dd style="margin:0">${p.grade}</dd>
          <dt class="faint">Class</dt><dd style="margin:0">${esc(p.className)}</dd>
          <dt class="faint">Favourite subject</dt><dd style="margin:0">${esc(p.favSubject || '–')}</dd>
        </dl>
      </section>
      <div class="span-5">${stylePanel(p.style)}</div>
    </div>
    <p class="faint" style="margin-top:20px">Grades and teacher notes are private. Only ${isMe ? 'you, your family' : `${esc(p.name.split(' ')[0])}, their family`} and teachers can see them.</p>
    ${isMe ? '' : '<p style="margin-top:10px"><button class="link-btn" id="report" style="color:var(--ink-3)">Report this profile</button></p>'}`;
  document.querySelector('#report')?.addEventListener('click', () => reportProfile(p));
} catch (err) {
  $('#app').innerHTML = `<p class="empty">${esc(err.message)} <a href="/people">Back to people</a></p>`;
}
