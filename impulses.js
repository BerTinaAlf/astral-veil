// Port of shinakami's pygame-console/console_design.py effects().
const BRASS = "#d2ae66";
const GREEN = "#a1d4b3";
const PAPER = "#dddac4";
const TAU = 2 * Math.PI;

function ray(ctx, x, y, radius, angle, length) {
  const dx = Math.cos(angle), dy = Math.sin(angle);
  ctx.moveTo(Math.round(x + radius * dx), Math.round(y + radius * dy));
  ctx.lineTo(Math.round(x + (radius + length) * dx), Math.round(y + (radius + length) * dy));
}

export function effects(ctx, circles, scale, centerX, age, seed) {
  const fade = Math.max(0, 1 - age / 1.3);
  const alpha = Math.floor(180 * fade * fade);
  if (!alpha) return;
  for (const [i, [cx, cy, sourceRadius]] of circles.entries()) {
    const x = Math.trunc((cx - centerX) * scale + ctx.canvas.width / 2);
    const y = Math.trunc((cy - 540) * scale + ctx.canvas.height / 2);
    const base = sourceRadius * scale;
    const radius = Math.max(2, Math.trunc(base * (.65 + age * 1.5)));
    // Pygame strokes inward. Its wider translucent main ring overwrites the thin one.
    ctx.lineWidth = i === 0 ? 9 : 1;
    ctx.strokeStyle = i % 2 === 0 ? BRASS : GREEN;
    ctx.globalAlpha = (i === 0 ? Math.floor(alpha * .22) : alpha) / 255;
    ctx.beginPath();
    ctx.arc(x, y, Math.max(.5, radius - ctx.lineWidth / 2), 0, TAU);
    ctx.stroke();
    if (i !== 0) continue;

    ctx.globalAlpha = alpha / 255;
    ctx.lineWidth = 2;
    ctx.beginPath();
    for (let n = 0; n < 24; n++) {
      ray(ctx, x, y, radius, n * TAU / 24 + seed * .25, 10 + 20 * fade);
    }
    ctx.stroke();
    ctx.strokeStyle = PAPER;
    ctx.beginPath();
    for (let n = 0; n < 18; n++) {
      const r = base * (.3 + age * (1.1 + (n % 4) * .2));
      ray(ctx, x, y, r, n * 2.39996 + seed, 8);
    }
    ctx.stroke();
  }
}
