import type { CompanionFormDef } from '../data/companions';

function hex(color: number): string {
  return '#' + color.toString(16).padStart(6, '0');
}

/**
 * Generates an illustrated offline SVG badge for any of the 20 Waldfreund forms.
 * Discovered forms display full colors, whiskers, and elemental ornaments;
 * undiscovered forms render as a charming mystery silhouette preserving their outline!
 */
export function renderCompanionFormSvg(
  form: CompanionFormDef,
  discovered: boolean,
  size = 58,
): string {
  const body = discovered ? hex(form.bodyColor) : '#122926';
  const belly = discovered ? hex(form.bellyColor) : '#193733';
  const accent = discovered ? hex(form.accentColor) : '#1e423d';
  const stroke = discovered ? '#1c2220' : '#0b1b19';
  const bgTop = discovered ? '#2d7a78' : '#183633';
  const bgBot = discovered ? '#123832' : '#0c201e';
  const ringColor = discovered ? hex(form.accentColor) : '#466762';
  const uid = `cf-${form.id}-${discovered ? 'd' : 'u'}`;

  const isWolp = form.species === 'wolpertinger';

  if (form.stage === 'egg') {
    const speckles = discovered
      ? isWolp
        ? `
          <circle cx="34" cy="34" r="3" fill="#9bc2e8"/>
          <circle cx="46" cy="32" r="2.8" fill="#f2c94c"/>
          <circle cx="39" cy="48" r="3.4" fill="#a8d8f0"/>
          <circle cx="47" cy="52" r="2.6" fill="#f2c94c"/>
        `
        : `
          <circle cx="33" cy="34" r="3.4" fill="#2c7a66"/>
          <circle cx="46" cy="31" r="2.8" fill="#d99e32"/>
          <circle cx="36" cy="49" r="3.8" fill="#1f6b58"/>
          <circle cx="48" cy="46" r="3.0" fill="#d99e32"/>
          <circle cx="41" cy="57" r="2.6" fill="#2c7a66"/>
        `
      : `<text x="40" y="49" text-anchor="middle" font-size="22" font-weight="800" fill="#f2c94c" opacity="0.85">?</text>`;

    const feathers = isWolp
      ? `
        <path d="M22 46 Q12 34 21 26 Q26 36 25 48 Z" fill="${discovered ? '#fff9ee' : '#1b3b36'}" stroke="${stroke}" stroke-width="1.8"/>
        <path d="M58 46 Q68 34 59 26 Q54 36 55 48 Z" fill="${discovered ? '#fff9ee' : '#1b3b36'}" stroke="${stroke}" stroke-width="1.8"/>
      `
      : '';

    return `
      <svg viewBox="0 0 80 80" width="${size}" height="${size}" aria-hidden="true">
        <defs>
          <linearGradient id="${uid}" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stop-color="${bgTop}"/>
            <stop offset="100%" stop-color="${bgBot}"/>
          </linearGradient>
        </defs>
        <circle cx="40" cy="40" r="37" fill="url(#${uid})" stroke="${ringColor}" stroke-width="3.5"/>
        <ellipse cx="40" cy="60" rx="20" ry="6" fill="${discovered ? (isWolp ? '#c99c52' : '#2a694f') : '#102623'}" stroke="${stroke}" stroke-width="2"/>
        ${feathers}
        <ellipse cx="40" cy="42" rx="16" ry="21" fill="${body}" stroke="${stroke}" stroke-width="2.4"/>
        ${speckles}
      </svg>
    `;
  }

  const isFluffy = form.careStyle === 'fluffy';
  const isSleek = form.careStyle === 'sleek';
  const isGrown = form.stage === 'grown';

  // Elemental silhouette back-layer (wings, fins, crystals, moss, aurora)
  let backFeature = '';
  if (isWolp) {
    // Sparrow wings + elemental antlers behind Wolpertinger bunny head
    backFeature = `
      <path d="M26 48 Q8 32 14 54 Q22 58 30 55 Z" fill="${belly}" stroke="${stroke}" stroke-width="2"/>
      <path d="M54 48 Q72 32 66 54 Q58 58 50 55 Z" fill="${belly}" stroke="${stroke}" stroke-width="2"/>
      <path d="M34 26 L29 14 M29 19 L23 16 M46 26 L51 14 M51 19 L57 16" stroke="${discovered ? (form.stage === 'baby' ? '#a67449' : accent) : '#214540'}" stroke-width="3" stroke-linecap="round"/>
    `;
  } else if (form.feature === 'wings') {
    const span = isGrown ? 27 : 22;
    backFeature = `
      <path d="M27 42 Q${40 - span - 8} 20 ${40 - span} 48 Q22 54 31 52 Z" fill="${belly}" stroke="${stroke}" stroke-width="2"/>
      <path d="M53 42 Q${40 + span + 8} 20 ${40 + span} 48 Q58 54 49 52 Z" fill="${belly}" stroke="${stroke}" stroke-width="2"/>
      <path d="M23 45 L${40 - span - 2} 36 L27 50 Z" fill="${accent}"/>
      <path d="M57 45 L${40 + span + 2} 36 L53 50 Z" fill="${accent}"/>
    `;
  } else if (form.feature === 'fins') {
    backFeature = `
      <path d="M22 44 Q11 36 16 52 Q21 54 27 50 Z" fill="${accent}" stroke="${stroke}" stroke-width="2"/>
      <path d="M58 44 Q69 36 64 52 Q59 54 53 50 Z" fill="${accent}" stroke="${stroke}" stroke-width="2"/>
      <polygon points="40,14 34,27 46,27" fill="${accent}" stroke="${stroke}" stroke-width="1.8"/>
    `;
  } else if (form.feature === 'crystals') {
    backFeature = `
      <polygon points="40,11 35,26 45,26" fill="${accent}" stroke="${stroke}" stroke-width="1.8"/>
      <polygon points="27,17 24,29 33,27" fill="${accent}" stroke="${stroke}" stroke-width="1.6"/>
      <polygon points="53,17 56,29 47,27" fill="${accent}" stroke="${stroke}" stroke-width="1.6"/>
    `;
  } else if (form.feature === 'moss') {
    backFeature = `
      <circle cx="33" cy="23" r="6" fill="${accent}" stroke="${stroke}" stroke-width="1.8"/>
      <circle cx="47" cy="23" r="6" fill="${accent}" stroke="${stroke}" stroke-width="1.8"/>
      <polygon points="40,11 34,24 46,24" fill="${discovered ? '#28784d' : '#163430'}" stroke="${stroke}" stroke-width="1.8"/>
      ${isGrown && discovered ? '<circle cx="35" cy="24" r="2.2" fill="#d9383a"/><circle cx="45" cy="24" r="2.2" fill="#d9383a"/>' : ''}
    `;
  } else if (form.feature === 'aurora') {
    backFeature = `
      <ellipse cx="40" cy="18" rx="14" ry="4" fill="none" stroke="${accent}" stroke-width="2.4" opacity="${discovered ? '0.9' : '0.45'}"/>
      <polygon points="40,10 42,15 47,15 43,18 44,23 40,20 36,23 37,18 33,15 38,15" fill="${accent}" stroke="${stroke}" stroke-width="1.2"/>
    `;
  } else if (form.feature === 'gingerbread' && isGrown) {
    backFeature = `
      <polygon points="40,12 42,17 47,17 43,20 44,25 40,22 36,25 37,20 33,17 38,17" fill="${discovered ? '#f4c842' : '#1c3c38'}" stroke="${stroke}" stroke-width="1.3"/>
    `;
  }

  const headRx = isFluffy ? 19 : isSleek ? 15.5 : 17;
  const headRy = isFluffy ? 16.5 : 15;
  const bodyRx = isFluffy ? 22 : isSleek ? 16 : 18.5;

  const earsSvg = isWolp
    ? `
      <ellipse cx="27" cy="24" rx="5.2" ry="13" transform="rotate(-14 27 24)" fill="${body}" stroke="${stroke}" stroke-width="2.2"/>
      <ellipse cx="53" cy="24" rx="5.2" ry="13" transform="rotate(14 53 24)" fill="${body}" stroke="${stroke}" stroke-width="2.2"/>
      ${
        discovered
          ? '<ellipse cx="27" cy="24" rx="2.6" ry="8.5" transform="rotate(-14 27 24)" fill="#f7b6ba"/><ellipse cx="53" cy="24" rx="2.6" ry="8.5" transform="rotate(14 53 24)" fill="#f7b6ba"/>'
          : ''
      }
    `
    : `
      <polygon points="24,35 20,17 34,27" fill="${body}" stroke="${stroke}" stroke-width="2.2" stroke-linejoin="round"/>
      <polygon points="56,35 60,17 46,27" fill="${body}" stroke="${stroke}" stroke-width="2.2" stroke-linejoin="round"/>
      ${
        discovered
          ? '<polygon points="25,32 23,21 31,27" fill="#f7b6ba"/><polygon points="55,32 57,21 49,27" fill="#f7b6ba"/>'
          : ''
      }
    `;

  const faceDetails = discovered
    ? `
      <circle cx="33" cy="40" r="2.7" fill="#18201e"/>
      <circle cx="47" cy="40" r="2.7" fill="#18201e"/>
      <circle cx="32" cy="39" r="1.0" fill="#ffffff"/>
      <circle cx="46" cy="39" r="1.0" fill="#ffffff"/>
      <ellipse cx="28" cy="45" rx="3.2" ry="2" fill="#f49ba1" opacity="0.65"/>
      <ellipse cx="52" cy="45" rx="3.2" ry="2" fill="#f49ba1" opacity="0.65"/>
      <ellipse cx="40" cy="45" rx="5.5" ry="3.5" fill="${belly}"/>
      <circle cx="40" cy="43.5" r="2.1" fill="#f08c8c"/>
      <path d="M36 47.5 Q40 50.5 44 47.5" fill="none" stroke="#1c2220" stroke-width="1.8" stroke-linecap="round"/>
      <line x1="18" y1="42" x2="27" y2="44" stroke="#fdf5e4" stroke-width="1.4" stroke-linecap="round"/>
      <line x1="18" y1="47" x2="27" y2="46" stroke="#fdf5e4" stroke-width="1.4" stroke-linecap="round"/>
      <line x1="62" y1="42" x2="53" y2="44" stroke="#fdf5e4" stroke-width="1.4" stroke-linecap="round"/>
      <line x1="62" y1="47" x2="53" y2="46" stroke="#fdf5e4" stroke-width="1.4" stroke-linecap="round"/>
      ${
        form.feature === 'gingerbread'
          ? '<path d="M27 59 Q33 55 40 59 Q47 63 53 59" fill="none" stroke="#fff8eb" stroke-width="2.4" stroke-linecap="round"/><circle cx="40" cy="64" r="2.4" fill="#d9383a"/>'
          : ''
      }
      ${
        isFluffy && isGrown
          ? `<circle cx="32" cy="56" r="5" fill="${belly}"/><circle cx="40" cy="57" r="5.5" fill="${belly}"/><circle cx="48" cy="56" r="5" fill="${belly}"/>`
          : ''
      }
    `
    : `<text x="40" y="48" text-anchor="middle" font-size="22" font-weight="800" fill="#f2c94c" opacity="0.88">?</text>`;

  return `
    <svg viewBox="0 0 80 80" width="${size}" height="${size}" aria-hidden="true">
      <defs>
        <linearGradient id="${uid}" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stop-color="${bgTop}"/>
          <stop offset="100%" stop-color="${bgBot}"/>
        </linearGradient>
      </defs>
      <circle cx="40" cy="40" r="37" fill="url(#${uid})" stroke="${ringColor}" stroke-width="3.5"/>
      ${backFeature}
      <ellipse cx="40" cy="62" rx="${bodyRx}" ry="14" fill="${body}" stroke="${stroke}" stroke-width="2.2"/>
      <ellipse cx="40" cy="64" rx="${Math.round(bodyRx * 0.65)}" ry="9" fill="${belly}"/>
      ${earsSvg}
      <ellipse cx="40" cy="41" rx="${headRx}" ry="${headRy}" fill="${body}" stroke="${stroke}" stroke-width="2.3"/>
      ${faceDetails}
    </svg>
  `;
}
