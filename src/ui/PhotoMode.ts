export type PostcardFrame = 'tannheimer' | 'zwergenwald' | 'clean';

/**
 * Composites the live Three.js WebGL canvas with a cozy Tyrolean holiday postcard border
 * and golden calligraphy onto an offscreen canvas and downloads a shareable PNG!
 */
export function exportHolidayPostcardPng(
  glCanvas: HTMLCanvasElement,
  frame: PostcardFrame,
): string {
  const w = Math.max(640, glCanvas.width || 1280);
  const h = Math.max(360, glCanvas.height || 720);

  const out = document.createElement('canvas');
  out.width = w;
  out.height = h;
  const ctx = out.getContext('2d')!;

  // Draw live 3D game frame
  ctx.drawImage(glCanvas, 0, 0, w, h);

  if (frame !== 'clean') {
    const pad = Math.round(Math.min(w, h) * 0.035);

    // Carved pine-wood outer border & golden inner trim echoing image.png
    ctx.strokeStyle = frame === 'tannheimer' ? '#7d5a3c' : '#1d6b5e';
    ctx.lineWidth = pad * 1.4;
    ctx.strokeRect(pad * 0.5, pad * 0.5, w - pad, h - pad);

    ctx.strokeStyle = '#f2c94c';
    ctx.lineWidth = Math.max(3, Math.round(pad * 0.14));
    ctx.strokeRect(pad * 1.15, pad * 1.15, w - pad * 2.3, h - pad * 2.3);

    // Warm bottom banner ribbon
    const bannerH = Math.round(h * 0.14);
    const grad = ctx.createLinearGradient(0, h - bannerH - pad, 0, h - pad);
    grad.addColorStop(0, 'rgba(19, 54, 48, 0.0)');
    grad.addColorStop(0.35, 'rgba(19, 54, 48, 0.82)');
    grad.addColorStop(1, 'rgba(15, 38, 34, 0.94)');
    ctx.fillStyle = grad;
    ctx.fillRect(pad * 1.15, h - bannerH - pad, w - pad * 2.3, bannerH);

    // Golden storybook calligraphy caption
    const title =
      frame === 'tannheimer'
        ? 'Frohe Weihnachten aus dem Tannheimer Tal!'
        : 'Grüße aus dem Nesselwängler Zwergenwald!';
    const sub = 'North Tyrol, Austria • Zwergenwald Christmas Edition';

    ctx.textAlign = 'center';
    ctx.lineJoin = 'round';
    ctx.font = `italic bold ${Math.round(h * 0.044)}px Georgia, serif`;
    ctx.strokeStyle = '#152b25';
    ctx.lineWidth = Math.max(4, Math.round(h * 0.008));
    ctx.strokeText(title, w * 0.5, h - pad * 2.35);
    ctx.fillStyle = '#f8da62';
    ctx.fillText(title, w * 0.5, h - pad * 2.35);

    ctx.font = `600 ${Math.round(h * 0.022)}px Georgia, serif`;
    ctx.fillStyle = '#e6f5ee';
    ctx.fillText(sub, w * 0.5, h - pad * 1.55);

    // Corner postage stamp emblem on zwergenwald frame
    if (frame === 'zwergenwald') {
      const sw = Math.round(w * 0.095);
      const sh = Math.round(sw * 1.15);
      const sx = w - pad * 2 - sw;
      const sy = pad * 2;
      ctx.fillStyle = '#fdf5e4';
      ctx.fillRect(sx, sy, sw, sh);
      ctx.strokeStyle = '#d9383a';
      ctx.lineWidth = 3;
      ctx.strokeRect(sx + 5, sy + 5, sw - 10, sh - 10);
      ctx.fillStyle = '#1d6b5e';
      ctx.font = `bold ${Math.round(sw * 0.16)}px Georgia, serif`;
      ctx.fillText('TIROL', sx + sw * 0.5, sy + sh * 0.34);
      ctx.fillStyle = '#d9383a';
      ctx.font = `${Math.round(sw * 0.34)}px sans-serif`;
      ctx.fillText('🎄', sx + sw * 0.5, sy + sh * 0.72);
    }
  }

  const dataUrl = out.toDataURL('image/png');
  const link = document.createElement('a');
  link.download = `zwergenwald-tannheimer-tal-${frame}.png`;
  link.href = dataUrl;
  link.click();
  return dataUrl;
}
