// Pieces of the profile form, shared by "Create my profile" and "Edit profile".
import { esc, $, $$ } from './core.js';

export function avatarPicker(avatars, current) {
  const uploaded = current && current.startsWith('data:image/') ? current : '';
  return `<div class="avatar-grid" role="radiogroup" aria-label="Profile picture">
    <label class="upload" title="Upload a photo from your device">
      <input type="file" accept="image/png,image/jpeg,image/webp" class="sr-only" data-upload>
      ${uploaded ? `<img src="${esc(uploaded)}" alt="Your uploaded photo">` : '<span>Upload<br>photo</span>'}
    </label>
    ${uploaded ? `<label class="avatar-opt"><input type="radio" name="avatar" value="${esc(uploaded)}" checked><img src="${esc(uploaded)}" alt="Your photo"></label>` : ''}
    ${avatars.map((k) => `<label class="avatar-opt"><input type="radio" name="avatar" value="preset:${k}" ${current === `preset:${k}` ? 'checked' : ''}><img src="/avatars/${k}.svg" alt="Illustrated portrait ${k}"></label>`).join('')}
  </div>`;
}

/** Wire the upload button: resize to 256×256 in the browser, then select it. */
export function bindAvatarUpload(root, onError) {
  const input = $('[data-upload]', root);
  if (!input) return;
  input.addEventListener('change', async () => {
    const file = input.files[0];
    if (!file) return;
    if (!/^image\/(png|jpeg|webp)$/.test(file.type)) return onError('Use a JPG, PNG or WebP picture.');
    if (file.size > 15 * 1024 * 1024) return onError('That picture is over 15 MB. Choose a smaller one.');
    try {
      const dataUrl = await resize(file, 256);
      const grid = $('.avatar-grid', root);
      $$('.avatar-opt.uploaded', grid).forEach((n) => n.remove());
      const opt = document.createElement('label');
      opt.className = 'avatar-opt uploaded';
      opt.innerHTML = `<input type="radio" name="avatar" checked><img alt="Your uploaded photo">`;
      opt.querySelector('input').value = dataUrl;
      opt.querySelector('img').src = dataUrl;
      grid.querySelector('.upload').after(opt);
      opt.querySelector('input').focus();
    } catch {
      onError('That picture couldn\'t be read. Try another one.');
    }
  });
}

function resize(file, size) {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.onload = () => {
      const s = Math.min(img.width, img.height);
      const canvas = document.createElement('canvas');
      canvas.width = canvas.height = size;
      canvas.getContext('2d').drawImage(img, (img.width - s) / 2, (img.height - s) / 2, s, s, 0, 0, size, size);
      URL.revokeObjectURL(img.src);
      resolve(canvas.toDataURL('image/jpeg', 0.85));
    };
    img.onerror = reject;
    img.src = URL.createObjectURL(file);
  });
}

export function genderChoices(current) {
  const opts = [['female', 'Girl'], ['male', 'Boy'], ['unsaid', 'Prefer not to say']];
  return `<div class="choices" role="radiogroup" aria-label="Gender">
    ${opts.map(([v, l]) => `<label class="choice"><input type="radio" name="gender" value="${v}" ${current === v ? 'checked' : ''}><span>${l}</span></label>`).join('')}
  </div>`;
}

export function subjectSelect(subjects, current) {
  return `<select class="input" name="favSubjectId">
    <option value="">Choose a subject</option>
    ${subjects.map((s) => `<option value="${s.id}" ${Number(current) === s.id ? 'selected' : ''}>${esc(s.name)}</option>`).join('')}
  </select>`;
}

export function quizFields(quiz, answers = {}) {
  return quiz.map((q) => `
    <fieldset class="field" style="border:0;padding:0;margin:0">
      <legend style="font-weight:600;margin-bottom:8px">${esc(q.question)}</legend>
      <div class="choices stack">
        ${q.options.map((o) => `<label class="choice"><input type="radio" name="quiz-${q.id}" value="${o.value}" ${answers[q.id] === o.value ? 'checked' : ''}><span>${o.emoji ? `${o.emoji} ` : ''}${esc(o.label)}</span></label>`).join('')}
      </div>
    </fieldset>`).join('');
}

export function readQuiz(root, quiz) {
  return Object.fromEntries(quiz.map((q) => [q.id, $(`input[name="quiz-${q.id}"]:checked`, root)?.value]));
}

export const checked = (root, name) => $(`input[name="${name}"]:checked`, root)?.value;
