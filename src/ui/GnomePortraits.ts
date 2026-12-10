import { GNOMES } from '../data/gnomes';

function hex(color: number): string {
  return '#' + color.toString(16).padStart(6, '0');
}

/**
 * Generates an illustrated storybook SVG portrait for any of the 14 gnomes,
 * directly echoing the smiling red-hatted gnome emblem on the Nesselwängler Zwergenwald sign!
 */
export function renderGnomePortraitSvg(gnomeId: string): string {
  const def = GNOMES.find((g) => g.id === gnomeId);
  const hat = def ? hex(def.hatColor) : '#d9383a';
  const coat = def ? hex(def.coatColor) : '#1d6b5e';
  const beard = def ? hex(def.beardColor) : '#f7f2e8';
  const isKrampus = Boolean(def?.isKrampus);

  const hatSvg = isKrampus
    ? `
      <path d="M18 38 Q12 18 22 10 Q24 22 30 30" fill="#8e6b4a" stroke="#1c2220" stroke-width="2.2"/>
      <path d="M62 38 Q68 18 58 10 Q56 22 50 30" fill="#8e6b4a" stroke="#1c2220" stroke-width="2.2"/>
      <path d="M18 42 Q40 12 62 42 Z" fill="#523934" stroke="#1c2220" stroke-width="2.4"/>
      <rect x="33" y="31" width="14" height="7" rx="3" fill="#d9383a" stroke="#ffe094" stroke-width="1.5"/>
    `
    : `
      <path d="M16 42 Q34 32 42 8 Q52 28 64 42 Q40 34 16 42 Z" fill="${hat}" stroke="#1c2220" stroke-width="2.4" stroke-linejoin="round"/>
      ${
        gnomeId === 'anni_cloud'
          ? '<polygon points="42,5 44,11 50,11 45,15 47,21 42,17 37,21 39,15 34,11 40,11" fill="#fff2a6" stroke="#8a5a0c" stroke-width="1.2"/>'
          : ''
      }
      ${
        gnomeId === 'toni'
          ? '<text x="54" y="24" font-size="14" fill="#ffe484">♪</text>'
          : ''
      }
    `;

  const blush = isKrampus
    ? '<circle cx="29" cy="51" r="3.4" fill="#f28c8c" opacity="0.65"/><circle cx="51" cy="51" r="3.4" fill="#f28c8c" opacity="0.65"/>'
    : '<circle cx="29" cy="51" r="2.6" fill="#f49a8c" opacity="0.45"/><circle cx="51" cy="51" r="2.6" fill="#f49a8c" opacity="0.45"/>';

  return `
    <svg viewBox="0 0 80 80" width="66" height="66" aria-hidden="true">
      <defs>
        <linearGradient id="pbg-${gnomeId}" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stop-color="#4eb0d6"/>
          <stop offset="55%" stop-color="#1d6b5e"/>
          <stop offset="100%" stop-color="#13483f"/>
        </linearGradient>
      </defs>
      <circle cx="40" cy="40" r="37" fill="url(#pbg-${gnomeId})" stroke="#7d5a3c" stroke-width="4"/>
      <path d="M16 74 Q40 58 64 74 Z" fill="${coat}" stroke="#1c2220" stroke-width="2"/>
      <circle cx="40" cy="48" r="17" fill="#fbe2c8" stroke="#1c2220" stroke-width="2.4"/>
      <path d="M29 58 L40 72 L51 58 Z" fill="${beard}" stroke="#1c2220" stroke-width="2"/>
      ${blush}
      <circle cx="34" cy="45" r="2.2" fill="#1c2220"/>
      <circle cx="46" cy="45" r="2.2" fill="#1c2220"/>
      <path d="M38 49 Q40 52 42 49" fill="none" stroke="#1c2220" stroke-width="2" stroke-linecap="round"/>
      <path d="M34 54 Q40 59 46 54" fill="none" stroke="#1c2220" stroke-width="2.2" stroke-linecap="round"/>
      ${hatSvg}
    </svg>
  `;
}
