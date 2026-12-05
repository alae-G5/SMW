import { $, api, esc, idCard, downloadQr, icon, LOGO, themeToggle } from './core.js';
import { avatarPicker, bindAvatarUpload, genderChoices, subjectSelect, quizFields, readQuiz, checked } from './profile-form.js';

$('#brand').insertAdjacentHTML('afterbegin', LOGO);
$('.top nav').insertAdjacentHTML('afterbegin', themeToggle(false).replace('theme-toggle', 'theme-toggle icon-btn'));
window.classbookTheme?.sync();
const app = $('#app');
const opts = await api('/api/join/options');
const data = { quiz: {} };

const STEPS = [
  {
    title: 'Who are you?',
    hint: 'Your teacher gives the class a school code. It keeps strangers out.',
    body: () => `
      <label class="field"><span>School code</span>
        <input class="input" name="schoolCode" value="${esc(data.schoolCode || '')}" autocomplete="off" autocapitalize="characters" required></label>
      <label class="field"><span>Full name</span>
        <input class="input" name="name" value="${esc(data.name || '')}" maxlength="60" autocomplete="name" required></label>
      <label class="field"><span>Class</span>
        <select class="input" name="classId" required>
          <option value="">Choose your class</option>
          ${opts.classes.map((c) => `<option value="${c.id}" ${Number(data.classId) === c.id ? 'selected' : ''}>${esc(c.name)}</option>`).join('')}
        </select></label>`,
    read: (f) => {
      Object.assign(data, { schoolCode: f.schoolCode.value.trim(), name: f.name.value.trim(), classId: f.classId.value });
      if (!data.schoolCode) return 'Type the school code.';
      if (data.name.length < 2) return 'Type your full name.';
      if (!data.classId) return 'Choose your class.';
    },
  },
  {
    title: 'Your picture',
    hint: 'Upload a photo from your device, or pick one of the drawings.',
    body: () => `
      <div class="field"><span>Profile picture</span>${avatarPicker(opts.avatars, data.avatar)}</div>
      <div class="field"><span>Gender</span>${genderChoices(data.gender)}</div>`,
    read: (f) => {
      data.avatar = checked(f, 'avatar');
      data.gender = checked(f, 'gender');
      if (!data.avatar) return 'Choose a picture or upload one.';
      if (!data.gender) return 'Choose an option for gender.';
    },
  },
  {
    title: 'A bit about you',
    hint: 'Classmates see this on your profile.',
    body: () => `
      <label class="field"><span>Favourite subject</span>${subjectSelect(opts.subjects, data.favSubjectId)}</label>
      <label class="field"><span>About you <small>(optional)</small></span>
        <textarea class="input" name="about" maxlength="280" placeholder="Hobbies, clubs, what you want to be…">${esc(data.about || '')}</textarea>
        <small><span id="count">0</span>/280</small></label>`,
    read: (f) => {
      data.favSubjectId = f.favSubjectId.value;
      data.about = f.about.value.trim();
      if (!data.favSubjectId) return 'Pick your favourite subject.';
    },
  },
  {
    title: 'How do you study?',
    hint: 'Four quick questions. Your answers become your study style.',
    body: () => quizFields(opts.quiz, data.quiz),
    read: (f) => {
      data.quiz = readQuiz(f, opts.quiz);
      if (Object.values(data.quiz).some((v) => !v)) return 'Answer all four questions.';
    },
  },
];

let step = 0;

function render() {
  const s = STEPS[step];
  app.innerHTML = `
    <p class="step-label">Step ${step + 1} of ${STEPS.length}</p>
    <h1>${s.title}</h1>
    <p class="muted">${s.hint}</p>
    <div class="steps" aria-hidden="true">${STEPS.map((_, i) => `<i class="${i <= step ? 'on' : ''}"></i>`).join('')}</div>
    <form class="form" novalidate>
      ${s.body()}
      <p class="error" role="alert" hidden></p>
      <div class="row" style="justify-content:space-between">
        ${step > 0 ? '<button type="button" class="btn ghost" data-back>Back</button>' : '<span></span>'}
        <button class="btn" type="submit">${step === STEPS.length - 1 ? 'Create my card' : 'Continue'}</button>
      </div>
    </form>`;
  const form = $('form', app);
  const err = $('.error', form);
  const fail = (m) => { err.textContent = m; err.hidden = !m; };
  bindAvatarUpload(form, fail);
  const about = form.about;
  if (about) { const upd = () => { $('#count').textContent = about.value.length; }; about.addEventListener('input', upd); upd(); }
  $('[data-back]', form)?.addEventListener('click', () => { s.read(form); step -= 1; render(); });
  form.addEventListener('submit', async (e) => {
    e.preventDefault();
    const problem = s.read(form);
    if (problem) return fail(problem);
    if (step < STEPS.length - 1) { step += 1; render(); window.scrollTo(0, 0); return; }
    const btn = form.querySelector('button[type=submit]');
    btn.disabled = true;
    try {
      const r = await api('/api/join', { method: 'POST', body: data });
      reveal(r.card);
    } catch (ex) {
      btn.disabled = false;
      // Send the student back to the step with the problem.
      const back = { schoolCode: 0, name: 0, classId: 0, avatar: 1, gender: 1, favSubjectId: 2, quiz: 3 }[ex.field];
      if (back !== undefined && back !== step) { step = back; render(); }
      const errEl = $('.error', app); errEl.textContent = ex.message; errEl.hidden = false;
    }
  });
}

function reveal(card) {
  app.innerHTML = `
    <div class="reveal">
      <h1>Your card is ready</h1>
      <p class="muted" style="max-width:42ch">Keep your passcode somewhere safe and give it to your parents so they can follow your grades.</p>
      ${idCard(card)}
      <div class="row" style="justify-content:center">
        <button class="btn ghost" id="print">${icon('print')}Print card</button>
        <button class="btn ghost" id="dl">${icon('download')}Download QR</button>
      </div>
      <a class="btn" href="/home">Go to my home page</a>
      <p class="faint">You can find this card again any time under "My card".</p>
    </div>`;
  $('#print').addEventListener('click', () => window.print());
  $('#dl').addEventListener('click', () => downloadQr(card));
}

render();
