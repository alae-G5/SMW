// Preset profile pictures: simple paper-cut portraits drawn as SVG.

const SKIN = ['#F1C9A5', '#D9A47E', '#B07A55', '#7C5238', '#E7B993'];
const HAIR = ['#2A1E18', '#5B3A22', '#C58B3E', '#141414', '#8A4B2E'];

const PRESETS = {
  maple:   { bg: '#E1EDE5', shirt: '#1E5A43', skin: 0, hair: 1, style: 'short' },
  river:   { bg: '#F3E6C7', shirt: '#2C4A6B', skin: 1, hair: 0, style: 'long' },
  cedar:   { bg: '#DCE4EC', shirt: '#A8432E', skin: 2, hair: 3, style: 'curly' },
  willow:  { bg: '#EFE0DA', shirt: '#2F7A5B', skin: 4, hair: 2, style: 'bun' },
  harbor:  { bg: '#E4E7DA', shirt: '#3D3A35', skin: 3, hair: 3, style: 'cap' },
  saffron: { bg: '#F6E8B8', shirt: '#6B4A2B', skin: 1, hair: 0, style: 'hijab', scarf: '#1E5A43' },
  fern:    { bg: '#D6E6DC', shirt: '#C9822E', skin: 0, hair: 4, style: 'long' },
  slate:   { bg: '#E6E3DC', shirt: '#1E5A43', skin: 2, hair: 0, style: 'short' },
  coral:   { bg: '#F2DED3', shirt: '#2C4A6B', skin: 3, hair: 3, style: 'bun' },
  pine:    { bg: '#DDE8E0', shirt: '#7A2E3A', skin: 4, hair: 1, style: 'curly' },
  dune:    { bg: '#EFE6D6', shirt: '#3C5A48', skin: 2, hair: 0, style: 'hijab', scarf: '#A8432E' },
  ink:     { bg: '#E3E6E1', shirt: '#17201B', skin: 1, hair: 3, style: 'cap' },
};

export const AVATAR_KEYS = Object.keys(PRESETS);

function hair(style, color, skin, p) {
  switch (style) {
    case 'short':
      return `<path d="M40 50c0-14 9-22 20-22s20 8 20 22c-4-7-10-10-20-10s-16 3-20 10z" fill="${color}"/>`;
    case 'long':
      return `<path d="M37 52c0-16 10-25 23-25s23 9 23 25v30H71V52c-3-6-6-9-11-9s-8 3-11 9v30H37z" fill="${color}"/>`;
    case 'curly':
      return [[44, 38], [52, 32], [61, 30], [70, 33], [77, 40], [41, 47], [79, 48]]
        .map(([x, y]) => `<circle cx="${x}" cy="${y}" r="8" fill="${color}"/>`).join('');
    case 'bun':
      return `<circle cx="60" cy="25" r="8" fill="${color}"/><path d="M40 50c0-14 9-21 20-21s20 7 20 21c-5-6-11-9-20-9s-15 3-20 9z" fill="${color}"/>`;
    case 'cap':
      return `<path d="M39 46c0-12 9-19 21-19s21 7 21 19z" fill="${p.shirt}"/><rect x="58" y="43" width="30" height="5" rx="2.5" fill="${p.shirt}"/>`;
    default:
      return '';
  }
}

export function avatarSvg(key) {
  const p = PRESETS[key];
  if (!p) return null;
  const skin = SKIN[p.skin];
  const hairColor = HAIR[p.hair];
  const hijab = p.style === 'hijab';
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 120 120" role="img" aria-label="Profile picture">
  <rect width="120" height="120" fill="${p.bg}"/>
  <path d="M18 120c2-24 20-36 42-36s40 12 42 36z" fill="${p.shirt}"/>
  ${hijab
    ? `<path d="M33 56c0-19 12-31 27-31s27 12 27 31c0 14-6 25-14 32H47c-8-7-14-18-14-32z" fill="${p.scarf}"/><path d="M26 120c3-22 16-34 34-34s31 12 34 34z" fill="${p.scarf}"/>`
    : `<rect x="53" y="66" width="14" height="16" rx="5" fill="${skin}"/>`}
  ${p.style === 'long' ? hair('long', hairColor, skin, p) : ''}
  <ellipse cx="60" cy="53" rx="${hijab ? 16 : 19}" ry="${hijab ? 19 : 21}" fill="${skin}"/>
  ${p.style !== 'long' && !hijab ? hair(p.style, hairColor, skin, p) : ''}
  ${p.style === 'long' ? `<path d="M41 50c0-13 8-20 19-20s19 7 19 20c-5-6-11-8-19-8s-14 2-19 8z" fill="${hairColor}"/>` : ''}
</svg>`;
}
