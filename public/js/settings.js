import { $, api, esc, mountShell, toast } from './core.js';
import { avatarPicker, bindAvatarUpload, genderChoices, subjectSelect, quizFields, readQuiz, checked } from './profile-form.js';

const session = await mountShell('settings');
const [opts, me] = await Promise.all([api('/api/join/options'), api(`/api/people/${encodeURIComponent(session.code)}`)]);
const p = me.profile;

$('#app').innerHTML = `
  <header class="page-head">
    <div><h1>Edit profile</h1><p class="muted">Classmates see these details. <a href="/u/${esc(p.code)}">See your profile as others do</a></p></div>
  </header>
  <form class="form" id="form" novalidate style="max-width:720px">
    <section class="panel form">
      <h2>You</h2>
      <label class="field"><span>Full name</span><input class="input" name="name" value="${esc(p.name)}" maxlength="60" readonly aria-readonly="true" style="opacity:.7"><small>Only a teacher can change your name, so nobody can rename themselves as someone else.</small></label>
      <div class="field"><span>Profile picture</span>${avatarPicker(opts.avatars, p.avatar)}</div>
      <div class="field"><span>Gender</span>${genderChoices(p.gender)}</div>
      <label class="field"><span>Favourite subject</span>${subjectSelect(opts.subjects, p.favSubjectId)}</label>
      <label class="field"><span>About you</span><textarea class="input" name="about" maxlength="280">${esc(p.about)}</textarea></label>
      <p class="faint">Class: ${esc(p.className)}. Ask a teacher if it's wrong.</p>
    </section>
    <section class="panel form">
      <h2>Study style</h2>
      <p class="muted">Currently: ${p.style.emoji} ${esc(p.style.name)}. Change your answers if it no longer fits.</p>
      ${quizFields(opts.quiz, p.style.answers)}
    </section>
    <p class="error" role="alert" hidden></p>
    <div><button class="btn" type="submit">Save changes</button></div>
  </form>`;

const form = $('#form');
const err = $('.error', form);
const fail = (m) => { err.textContent = m; err.hidden = !m; if (m) err.scrollIntoView({ block: 'center' }); };
bindAvatarUpload(form, fail);

form.addEventListener('submit', async (e) => {
  e.preventDefault();
  fail('');
  const btn = form.querySelector('button[type=submit]');
  btn.disabled = true;
  try {
    await api('/api/me', {
      method: 'PATCH',
      body: {
        name: form.name.value, about: form.about.value, gender: checked(form, 'gender'),
        avatar: checked(form, 'avatar'), favSubjectId: form.favSubjectId.value, quiz: readQuiz(form, opts.quiz),
      },
    });
    toast('Changes saved.');
    setTimeout(() => location.reload(), 700);
  } catch (ex) {
    fail(ex.message);
  } finally {
    btn.disabled = false;
  }
});
