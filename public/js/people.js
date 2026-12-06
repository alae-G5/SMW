import { $, $$, api, esc, avatarImg, mountShell, icon, drawerLinks } from './core.js';
import { openPublicProfile, openTeacherQuickView } from './quick-view.js';

const session = await mountShell('people');
const teacher = session.role === 'teacher';
const profileUrl = (code) => (teacher ? `/teacher/student/${code}` : `/u/${code}`);

$('#app').innerHTML = `
  <header class="page-head">
    <div>
      <h1>${teacher ? 'Students' : 'People'}</h1>
      <p class="muted">${teacher ? 'Search any student to open their full report.' : 'Find classmates and see their profile. Grades stay private.'}</p>
    </div>
  </header>
  <div class="panel" style="padding:16px">
    <label class="row" style="flex-wrap:nowrap;gap:10px">
      <span style="width:20px;color:var(--ink-3)">${icon('search')}</span>
      <span class="sr-only">Search by name or student ID</span>
      <input class="input" id="q" type="search" placeholder="Search by name or student ID" autocomplete="off" style="border:0;box-shadow:none;padding-left:0">
    </label>
  </div>
  <div class="choices" id="classes" style="margin:16px 0 20px" role="radiogroup" aria-label="Filter by class"></div>
  <div id="results"></div>`;

let cls = '';
let timer;

async function load() {
  const q = $('#q').value.trim();
  let data;
  try { data = await api(`/api/people?q=${encodeURIComponent(q)}&class=${cls}`); } catch (err) {
    $('#results').innerHTML = `<p class="empty">${esc(err.message)}</p>`;
    return;
  }
  if (!$('#classes').children.length) {
    $('#classes').innerHTML = [['', 'All classes'], ...data.classes.map((c) => [c.id, c.name])]
      .map(([id, name]) => `<label class="choice"><input type="radio" name="cls" value="${id}" ${String(id) === cls ? 'checked' : ''}><span>${esc(name)}</span></label>`).join('');
    $$('input[name=cls]').forEach((i) => i.addEventListener('change', () => { cls = i.value; load(); }));
  }
  $('#results').innerHTML = data.people.length
    ? `<ul class="list panel">${data.people.map((p) => `<li>
        ${avatarImg(p.avatar, 'md')}
        <div class="grow">
          <a href="${profileUrl(esc(p.code))}" style="font-weight:600;color:var(--ink);text-decoration:none">${esc(p.name)}${p.code === data.me ? ' <span class="tag green">You</span>' : ''}</a>
          <p class="faint ellipsis">${esc(p.code)} · Class ${esc(p.className)} · ${p.styleEmoji} ${esc(p.styleName)}</p>
        </div>
        ${p.favSubject ? `<span class="tag" title="Favourite subject">${esc(p.favSubject)}</span>` : ''}
      </li>`).join('')}</ul>`
    : `<p class="empty">Nobody matches "${esc(q)}". Check the spelling or try a student ID like S-1004.</p>`;
}

// A normal click opens a slide-out preview; Ctrl+click still opens the full page.
drawerLinks($('#results'), 'a[href^="/u/"], a[href^="/teacher/student/"]', (a) => {
  const code = decodeURIComponent(a.getAttribute('href').split('/').pop());
  if (teacher) openTeacherQuickView(code); else openPublicProfile(code);
});

$('#q').addEventListener('input', () => { clearTimeout(timer); timer = setTimeout(load, 180); });
load();
