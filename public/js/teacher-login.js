import { $, api, LOGO, themeToggle } from './core.js';

$('#brand').insertAdjacentHTML('afterbegin', LOGO);
$('.top nav').insertAdjacentHTML('afterbegin', themeToggle(false).replace('theme-toggle', 'theme-toggle icon-btn'));
window.classbookTheme?.sync();
const form = $('#form');
const err = $('.error', form);

form.addEventListener('submit', async (e) => {
  e.preventDefault();
  const btn = form.querySelector('button');
  btn.disabled = true;
  err.hidden = true;
  try {
    const r = await api('/api/teacher/login', { method: 'POST', body: { name: form.teacher.value, code: form.code.value } });
    location.href = r.redirect;
  } catch (ex) {
    err.textContent = ex.message;
    err.hidden = false;
    form.code.value = '';
    btn.disabled = false;
  }
});
