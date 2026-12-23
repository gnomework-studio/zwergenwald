import * as THREE from 'three';

/**
 * Generates the signature "Nesselwängler Zwergenwald" trail sign texture
 * inspired directly by the user's Alpine forest reference photograph.
 */
export function createZwergenwaldSignTexture(): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 256;
  const ctx = canvas.getContext('2d')!;

  // Sky-to-forest gradient matching the enameled plaque
  const sky = ctx.createLinearGradient(0, 0, 0, 256);
  sky.addColorStop(0, '#59b5dd');
  sky.addColorStop(0.38, '#287a6a');
  sky.addColorStop(1, '#125c4b');
  ctx.fillStyle = sky;
  ctx.fillRect(0, 0, 512, 256);

  // Stylized teal & peeking red gnome-hat triangles across the top ridge
  const peaks: Array<[number, number, number, string]> = [
    [24, 155, 58, '#176c5b'],
    [72, 155, 42, '#d9383a'],
    [108, 155, 62, '#145f50'],
    [154, 155, 44, '#d9383a'],
    [194, 155, 56, '#176c5b'],
    [232, 155, 40, '#d9383a'],
    [264, 155, 68, '#145f50'],
    [304, 155, 44, '#d9383a'],
    [340, 155, 58, '#176c5b'],
    [454, 155, 66, '#145f50'],
  ];

  for (const [cx, baseY, h, col] of peaks) {
    ctx.beginPath();
    ctx.moveTo(cx, baseY - h);
    ctx.lineTo(cx + h * 0.44, baseY);
    ctx.lineTo(cx - h * 0.44, baseY);
    ctx.closePath();
    ctx.fillStyle = col;
    ctx.fill();
    ctx.strokeStyle = '#112924';
    ctx.lineWidth = 3;
    ctx.stroke();
  }

  // Lower forest green band
  ctx.fillStyle = '#146b57';
  ctx.fillRect(0, 150, 512, 106);

  // Smiling red-hatted gnome emblem on right
  ctx.save();
  ctx.translate(410, 156);

  // White face & pointy little beard
  ctx.beginPath();
  ctx.arc(0, 22, 34, 0, Math.PI * 2);
  ctx.fillStyle = '#f8f5ea';
  ctx.fill();
  ctx.lineWidth = 3;
  ctx.strokeStyle = '#182420';
  ctx.stroke();

  ctx.beginPath();
  ctx.moveTo(-14, 48);
  ctx.lineTo(0, 68);
  ctx.lineTo(14, 48);
  ctx.closePath();
  ctx.fillStyle = '#f8f5ea';
  ctx.fill();
  ctx.stroke();

  // Eyes, button nose & cheerful smile
  ctx.fillStyle = '#182420';
  ctx.beginPath();
  ctx.arc(-11, 14, 3.2, 0, Math.PI * 2);
  ctx.arc(11, 14, 3.2, 0, Math.PI * 2);
  ctx.fill();

  ctx.beginPath();
  ctx.arc(0, 24, 5, 0.2, Math.PI - 0.2);
  ctx.lineWidth = 2.5;
  ctx.stroke();

  ctx.beginPath();
  ctx.arc(0, 28, 16, 0.25, Math.PI - 0.25);
  ctx.lineWidth = 3;
  ctx.stroke();

  // Pointy red gnome cap
  ctx.beginPath();
  ctx.moveTo(-46, 8);
  ctx.quadraticCurveTo(-18, -6, -8, -56);
  ctx.quadraticCurveTo(10, -82, 22, -90);
  ctx.quadraticCurveTo(14, -44, 34, -8);
  ctx.quadraticCurveTo(46, 2, 46, 10);
  ctx.quadraticCurveTo(0, -14, -46, 8);
  ctx.closePath();
  ctx.fillStyle = '#d9383a';
  ctx.fill();
  ctx.lineWidth = 3;
  ctx.strokeStyle = '#182420';
  ctx.stroke();
  ctx.restore();

  // Golden fairytale script lettering
  ctx.textAlign = 'center';
  ctx.lineJoin = 'round';

  ctx.font = 'italic bold 31px Georgia, serif';
  ctx.strokeStyle = '#1b1d18';
  ctx.lineWidth = 6;
  ctx.strokeText('Nesselwängler', 228, 144);
  ctx.fillStyle = '#f6d458';
  ctx.fillText('Nesselwängler', 228, 144);

  ctx.font = 'italic bold 58px Georgia, serif';
  ctx.lineWidth = 8;
  ctx.strokeText('Zwergenwald', 202, 202);
  ctx.fillStyle = '#f8da62';
  ctx.fillText('Zwergenwald', 202, 202);

  // Corner mounting bolts
  ctx.fillStyle = '#d5ded8';
  for (const [bx, by] of [
    [16, 16],
    [496, 16],
    [16, 240],
    [496, 240],
  ]) {
    ctx.beginPath();
    ctx.arc(bx, by, 5, 0, Math.PI * 2);
    ctx.fill();
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  return tex;
}

export function createDirectionalSignTexture(title: string, subtitle: string): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 160;
  const ctx = canvas.getContext('2d')!;

  // Warm pine wood grain background
  const wood = ctx.createLinearGradient(0, 0, 0, 160);
  wood.addColorStop(0, '#966b46');
  wood.addColorStop(0.5, '#7e5635');
  wood.addColorStop(1, '#654226');
  ctx.fillStyle = wood;
  ctx.fillRect(0, 0, 512, 160);

  ctx.strokeStyle = 'rgba(42, 25, 12, 0.35)';
  ctx.lineWidth = 3;
  for (let y = 18; y < 160; y += 22) {
    ctx.beginPath();
    ctx.moveTo(0, y);
    ctx.bezierCurveTo(170, y + 6, 340, y - 6, 512, y);
    ctx.stroke();
  }

  ctx.strokeStyle = '#f2c94c';
  ctx.lineWidth = 6;
  ctx.strokeRect(8, 8, 496, 144);

  ctx.textAlign = 'center';
  ctx.font = 'bold 42px Georgia, serif';
  ctx.fillStyle = '#fff5d8';
  ctx.fillText(title, 256, 76);

  ctx.font = 'italic 24px Georgia, serif';
  ctx.fillStyle = '#f4d168';
  ctx.fillText(subtitle, 256, 120);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  return tex;
}

export function createChaletWindowTexture(): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 128;
  canvas.height = 128;
  const ctx = canvas.getContext('2d')!;

  const glow = ctx.createRadialGradient(64, 64, 12, 64, 64, 72);
  glow.addColorStop(0, '#fff4bf');
  glow.addColorStop(0.6, '#ffbd54');
  glow.addColorStop(1, '#d97a26');
  ctx.fillStyle = glow;
  ctx.fillRect(0, 0, 128, 128);

  // Wooden window mullions
  ctx.strokeStyle = '#573920';
  ctx.lineWidth = 10;
  ctx.strokeRect(5, 5, 118, 118);
  ctx.beginPath();
  ctx.moveTo(64, 0);
  ctx.lineTo(64, 128);
  ctx.moveTo(0, 64);
  ctx.lineTo(128, 64);
  ctx.stroke();

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  return tex;
}

let cachedTimberTex: THREE.CanvasTexture | null = null;
let cachedStoneTex: THREE.CanvasTexture | null = null;
let cachedPlasterTex: THREE.CanvasTexture | null = null;
let cachedSnowBumpTex: THREE.CanvasTexture | null = null;
let cachedContactShadowTex: THREE.CanvasTexture | null = null;

function makeCanvas(w: number, h: number): { canvas: HTMLCanvasElement; ctx: CanvasRenderingContext2D } | null {
  if (typeof document === 'undefined') return null;
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d');
  if (!ctx) return null;
  return { canvas, ctx };
}

/**
 * Warm painted Tyrolean timber planks with subtle wood grain & bevel seams.
 */
export function getTimberPlankTexture(): THREE.CanvasTexture | null {
  if (cachedTimberTex) return cachedTimberTex;
  const c = makeCanvas(128, 128);
  if (!c) return null;
  const { canvas, ctx } = c;

  ctx.fillStyle = '#8b5c34';
  ctx.fillRect(0, 0, 128, 128);

  const plankH = 21.33;
  const shades = ['#8c5d36', '#7d512d', '#94653d', '#825530', '#8f6038', '#794e2b'];
  for (let row = 0; row < 6; row++) {
    const y = Math.round(row * plankH);
    ctx.fillStyle = shades[row % shades.length];
    ctx.fillRect(0, y, 128, Math.ceil(plankH));

    // Subtle painterly wood grain lines
    ctx.strokeStyle = 'rgba(42, 22, 10, 0.24)';
    ctx.lineWidth = 1.2;
    for (let g = 0; g < 3; g++) {
      const gy = y + 4 + g * 6;
      ctx.beginPath();
      ctx.moveTo(0, gy);
      ctx.bezierCurveTo(42, gy + (g - 1) * 2.4, 86, gy - (g - 1) * 2.2, 128, gy);
      ctx.stroke();
    }

    // Top highlight & bottom seam bevel
    ctx.fillStyle = 'rgba(255, 224, 178, 0.12)';
    ctx.fillRect(0, y + 1, 128, 2);
    ctx.fillStyle = 'rgba(34, 18, 8, 0.45)';
    ctx.fillRect(0, y, 128, 1.5);
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(2, 2);
  tex.userData.shared = true;
  tex.needsUpdate = true;
  cachedTimberTex = tex;
  return tex;
}

/**
 * Cozy Alpine limestone & cobblestone masonry for mountain huts, chimneys & observatory towers.
 */
export function getStoneMasonryTexture(): THREE.CanvasTexture | null {
  if (cachedStoneTex) return cachedStoneTex;
  const c = makeCanvas(128, 128);
  if (!c) return null;
  const { canvas, ctx } = c;

  ctx.fillStyle = '#626c78';
  ctx.fillRect(0, 0, 128, 128);

  const tones = ['#8b95a2', '#7a8594', '#949ca6', '#727e8d', '#86909c'];
  const rowH = 26;
  for (let row = 0; row < 5; row++) {
    const y = row * rowH;
    const offset = (row % 2) * 18;
    for (let col = -1; col < 5; col++) {
      const x = col * 34 + offset;
      ctx.fillStyle = tones[(row * 3 + col + 8) % tones.length];
      ctx.fillRect(x + 2, y + 2, 30, rowH - 4);
      ctx.fillStyle = 'rgba(255, 255, 255, 0.12)';
      ctx.fillRect(x + 2, y + 2, 30, 3);
      ctx.fillStyle = 'rgba(20, 28, 40, 0.25)';
      ctx.fillRect(x + 2, y + rowH - 4, 30, 2);
    }
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(2, 2);
  tex.userData.shared = true;
  tex.needsUpdate = true;
  cachedStoneTex = tex;
  return tex;
}

/**
 * Warm cream plaster framed with classic North Tyrol dark-oak timber beams.
 */
export function getPlasterTimberTexture(): THREE.CanvasTexture | null {
  if (cachedPlasterTex) return cachedPlasterTex;
  const c = makeCanvas(128, 128);
  if (!c) return null;
  const { canvas, ctx } = c;

  ctx.fillStyle = '#f5ead4';
  ctx.fillRect(0, 0, 128, 128);

  // Subtle warm stucco speckles
  for (let i = 0; i < 90; i++) {
    const x = (i * 47) % 128;
    const y = (i * 83) % 128;
    ctx.fillStyle = i % 2 === 0 ? 'rgba(195, 165, 128, 0.18)' : 'rgba(255, 252, 242, 0.32)';
    ctx.fillRect(x, y, 4, 4);
  }

  // Dark oak half-timber frame + diagonal alpine braces
  ctx.strokeStyle = '#5a3a21';
  ctx.lineWidth = 9;
  ctx.strokeRect(4, 4, 120, 120);
  ctx.beginPath();
  ctx.moveTo(64, 0);
  ctx.lineTo(64, 128);
  ctx.moveTo(0, 64);
  ctx.lineTo(128, 64);
  ctx.stroke();

  ctx.lineWidth = 6;
  ctx.beginPath();
  ctx.moveTo(8, 120);
  ctx.lineTo(58, 70);
  ctx.moveTo(120, 120);
  ctx.lineTo(70, 70);
  ctx.stroke();

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(2, 1);
  tex.userData.shared = true;
  tex.needsUpdate = true;
  cachedPlasterTex = tex;
  return tex;
}

/**
 * Soft wind-rippled snow-drift & sparkle micro-grain bump map for pillowy alpine snow.
 */
export function getSnowDriftBumpTexture(): THREE.CanvasTexture | null {
  if (cachedSnowBumpTex) return cachedSnowBumpTex;
  const c = makeCanvas(256, 256);
  if (!c) return null;
  const { canvas, ctx } = c;

  ctx.fillStyle = '#808080';
  ctx.fillRect(0, 0, 256, 256);

  // Soft wind-blown snow ripples
  for (let i = 0; i < 24; i++) {
    const y = (i / 24) * 256;
    const grad = ctx.createLinearGradient(0, y - 6, 0, y + 6);
    grad.addColorStop(0, 'rgba(110, 110, 110, 0)');
    grad.addColorStop(0.5, i % 2 === 0 ? 'rgba(162, 162, 162, 0.35)' : 'rgba(98, 98, 98, 0.3)');
    grad.addColorStop(1, 'rgba(110, 110, 110, 0)');
    ctx.fillStyle = grad;
    ctx.fillRect(0, y - 6, 256, 12);
  }

  // Subtle snow crystal sparkle dots
  for (let i = 0; i < 260; i++) {
    const x = (i * 73) % 256;
    const y = (i * 137) % 256;
    ctx.fillStyle = i % 3 === 0 ? 'rgba(225, 225, 225, 0.45)' : 'rgba(90, 90, 90, 0.25)';
    ctx.fillRect(x, y, 2, 2);
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(16, 16);
  tex.userData.shared = true;
  tex.needsUpdate = true;
  cachedSnowBumpTex = tex;
  return tex;
}

/**
 * Soft blue-tinted radial ground contact shadow placed beneath characters & companions.
 */
export function getContactShadowTexture(): THREE.CanvasTexture | null {
  if (cachedContactShadowTex) return cachedContactShadowTex;
  const c = makeCanvas(64, 64);
  if (!c) return null;
  const { canvas, ctx } = c;

  const grad = ctx.createRadialGradient(32, 32, 4, 32, 32, 30);
  grad.addColorStop(0, 'rgba(18, 34, 58, 0.52)');
  grad.addColorStop(0.55, 'rgba(24, 44, 72, 0.26)');
  grad.addColorStop(1, 'rgba(24, 44, 72, 0)');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 64, 64);

  const tex = new THREE.CanvasTexture(canvas);
  tex.userData.shared = true;
  tex.needsUpdate = true;
  cachedContactShadowTex = tex;
  return tex;
}

