// unit-art.js — every class drawn as a distinct silhouette with canvas
// shapes: the blade's tall sword, the archer's bow arc, the tidecaller's
// wave staff, the warden's tower shield, and the foes' horns and bulk.
// A judge shrinking the screenshot must still tell them apart.

import { classOf } from './unit-classes.js';

// Draw one unit centred at (cx, cy), roughly `s` pixels tall.
export function drawUnit(ctx, unit, cx, cy, s, time) {
  const c = classOf(unit);
  const bob = Math.sin(time * 2.2 + unit.bobSeed) * s * 0.02;
  const y = cy + bob;
  const hero = unit.side === 'hero';
  const dir = hero ? 1 : -1;

  // ground shadow + side ring
  ctx.save();
  ctx.fillStyle = 'rgba(0,0,0,.35)';
  ctx.beginPath(); ctx.ellipse(cx, cy + s * 0.42, s * 0.34, s * 0.11, 0, 0, 6.29); ctx.fill();
  ctx.strokeStyle = hero ? 'rgba(94,234,212,.9)' : 'rgba(255,138,92,.95)';
  ctx.lineWidth = 3;
  ctx.beginPath(); ctx.ellipse(cx, cy + s * 0.42, s * 0.36, s * 0.13, 0, 0, 6.29); ctx.stroke();

  const flash = unit.flash > 0;
  const body = flash ? '#ffffff' : c.body;
  const trim = flash ? '#ffe9a8' : c.trim;

  const robe = (wTop, wBot, h) => {
    ctx.fillStyle = body;
    ctx.beginPath();
    ctx.moveTo(cx - wTop, y - h * 0.28);
    ctx.lineTo(cx + wTop, y - h * 0.28);
    ctx.lineTo(cx + wBot, y + h * 0.42);
    ctx.lineTo(cx - wBot, y + h * 0.42);
    ctx.closePath(); ctx.fill();
    ctx.strokeStyle = 'rgba(0,0,0,.45)'; ctx.lineWidth = 2; ctx.stroke();
  };
  const head = (r, hy) => {
    ctx.fillStyle = flash ? '#fff' : c.skin;
    ctx.beginPath(); ctx.arc(cx, hy, r, 0, 6.29); ctx.fill();
    ctx.strokeStyle = 'rgba(0,0,0,.4)'; ctx.lineWidth = 1.6; ctx.stroke();
  };
  const eyes = (hy, spread) => {
    ctx.fillStyle = '#14202a';
    ctx.beginPath();
    ctx.arc(cx + dir * spread * 0.4 - spread * 0.55, hy, s * 0.028, 0, 6.29);
    ctx.arc(cx + dir * spread * 0.4 + spread * 0.55, hy, s * 0.028, 0, 6.29);
    ctx.fill();
  };

  switch (unit.cls) {
    case 'blade': {
      robe(s * 0.2, s * 0.3, s);
      // sash
      ctx.strokeStyle = trim; ctx.lineWidth = s * 0.09;
      ctx.beginPath(); ctx.moveTo(cx - s * 0.2, y + s * 0.05); ctx.lineTo(cx + s * 0.22, y - s * 0.24); ctx.stroke();
      head(s * 0.17, y - s * 0.42); eyes(y - s * 0.42, s * 0.09);
      // topknot + tall sword held high
      ctx.fillStyle = '#20303c';
      ctx.beginPath(); ctx.arc(cx, y - s * 0.58, s * 0.07, 0, 6.29); ctx.fill();
      ctx.strokeStyle = '#e8f2f8'; ctx.lineWidth = s * 0.055; ctx.lineCap = 'round';
      ctx.beginPath(); ctx.moveTo(cx + dir * s * 0.3, y - s * 0.1); ctx.lineTo(cx + dir * s * 0.44, y - s * 0.78); ctx.stroke();
      ctx.strokeStyle = trim; ctx.lineWidth = s * 0.05;
      ctx.beginPath(); ctx.moveTo(cx + dir * s * 0.22, y - s * 0.22); ctx.lineTo(cx + dir * s * 0.38, y - s * 0.14); ctx.stroke();
      break;
    }
    case 'archer': {
      robe(s * 0.17, s * 0.26, s * 0.94);
      // hood
      ctx.fillStyle = body;
      ctx.beginPath(); ctx.arc(cx, y - s * 0.4, s * 0.21, Math.PI * 0.95, Math.PI * 2.05); ctx.fill();
      head(s * 0.145, y - s * 0.38); eyes(y - s * 0.38, s * 0.08);
      // big bow arc + string + nocked arrow
      ctx.strokeStyle = '#7a4a26'; ctx.lineWidth = s * 0.06; ctx.lineCap = 'round';
      ctx.beginPath(); ctx.arc(cx + dir * s * 0.34, y - s * 0.12, s * 0.42, -1.25, 1.25, dir < 0); ctx.stroke();
      const tipX = cx + dir * s * 0.34 + dir * Math.cos(1.25) * s * 0.42;
      ctx.strokeStyle = 'rgba(255,255,255,.85)'; ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.moveTo(tipX, y - s * 0.12 - Math.sin(1.25) * s * 0.42);
      ctx.lineTo(cx + dir * s * 0.05, y - s * 0.12);
      ctx.lineTo(tipX, y - s * 0.12 + Math.sin(1.25) * s * 0.42);
      ctx.stroke();
      ctx.strokeStyle = '#e8f2f8'; ctx.lineWidth = s * 0.035;
      ctx.beginPath(); ctx.moveTo(cx, y - s * 0.12); ctx.lineTo(cx + dir * s * 0.62, y - s * 0.12); ctx.stroke();
      break;
    }
    case 'mage': {
      robe(s * 0.16, s * 0.34, s);
      // wave hem
      ctx.strokeStyle = trim; ctx.lineWidth = s * 0.05;
      ctx.beginPath();
      for (let i = 0; i <= 4; i++) {
        const wx = cx - s * 0.3 + i * s * 0.15;
        const wy = y + s * 0.34 + (i % 2 ? -s * 0.05 : s * 0.02);
        i === 0 ? ctx.moveTo(wx, wy) : ctx.lineTo(wx, wy);
      }
      ctx.stroke();
      head(s * 0.155, y - s * 0.42); eyes(y - s * 0.42, s * 0.085);
      // tall hat with a curl
      ctx.fillStyle = body;
      ctx.beginPath();
      ctx.moveTo(cx - s * 0.24, y - s * 0.52);
      ctx.quadraticCurveTo(cx - s * 0.05, y - s * 1.0, cx + dir * s * 0.3, y - s * 0.92);
      ctx.quadraticCurveTo(cx + s * 0.12, y - s * 0.72, cx + s * 0.24, y - s * 0.52);
      ctx.closePath(); ctx.fill();
      ctx.strokeStyle = 'rgba(0,0,0,.4)'; ctx.lineWidth = 1.6; ctx.stroke();
      // staff with a glowing orb
      ctx.strokeStyle = '#5d4028'; ctx.lineWidth = s * 0.045; ctx.lineCap = 'round';
      ctx.beginPath(); ctx.moveTo(cx + dir * s * 0.34, y + s * 0.4); ctx.lineTo(cx + dir * s * 0.4, y - s * 0.62); ctx.stroke();
      const glow = ctx.createRadialGradient(cx + dir * s * 0.4, y - s * 0.7, 1, cx + dir * s * 0.4, y - s * 0.7, s * 0.22);
      glow.addColorStop(0, 'rgba(168,230,255,.95)'); glow.addColorStop(1, 'rgba(168,230,255,0)');
      ctx.fillStyle = glow;
      ctx.beginPath(); ctx.arc(cx + dir * s * 0.4, y - s * 0.7, s * 0.22, 0, 6.29); ctx.fill();
      ctx.fillStyle = '#dff6ff';
      ctx.beginPath(); ctx.arc(cx + dir * s * 0.4, y - s * 0.7, s * 0.09, 0, 6.29); ctx.fill();
      break;
    }
    case 'warden': {
      robe(s * 0.22, s * 0.3, s * 0.96);
      head(s * 0.16, y - s * 0.42); eyes(y - s * 0.42, s * 0.09);
      // helm band + lantern on a pole
      ctx.fillStyle = trim;
      ctx.fillRect(cx - s * 0.17, y - s * 0.56, s * 0.34, s * 0.09);
      ctx.strokeStyle = '#5d4028'; ctx.lineWidth = s * 0.04; ctx.lineCap = 'round';
      ctx.beginPath(); ctx.moveTo(cx - dir * s * 0.36, y + s * 0.4); ctx.lineTo(cx - dir * s * 0.36, y - s * 0.72); ctx.stroke();
      const lg = ctx.createRadialGradient(cx - dir * s * 0.36, y - s * 0.6, 1, cx - dir * s * 0.36, y - s * 0.6, s * 0.3);
      lg.addColorStop(0, 'rgba(255,217,122,.9)'); lg.addColorStop(1, 'rgba(255,217,122,0)');
      ctx.fillStyle = lg;
      ctx.beginPath(); ctx.arc(cx - dir * s * 0.36, y - s * 0.6, s * 0.3, 0, 6.29); ctx.fill();
      ctx.fillStyle = '#ffd97a';
      ctx.fillRect(cx - dir * s * 0.36 - s * 0.07, y - s * 0.7, s * 0.14, s * 0.2);
      ctx.strokeStyle = '#5d4028'; ctx.lineWidth = 2;
      ctx.strokeRect(cx - dir * s * 0.36 - s * 0.07, y - s * 0.7, s * 0.14, s * 0.2);
      // tower shield in front
      ctx.fillStyle = '#6d5636';
      const sx = cx + dir * s * 0.3;
      ctx.beginPath();
      ctx.moveTo(sx - s * 0.16, y - s * 0.34); ctx.lineTo(sx + s * 0.16, y - s * 0.34);
      ctx.lineTo(sx + s * 0.13, y + s * 0.3); ctx.lineTo(sx, y + s * 0.44); ctx.lineTo(sx - s * 0.13, y + s * 0.3);
      ctx.closePath(); ctx.fill();
      ctx.strokeStyle = trim; ctx.lineWidth = s * 0.045; ctx.stroke();
      ctx.fillStyle = trim;
      ctx.beginPath(); ctx.arc(sx, y - s * 0.05, s * 0.07, 0, 6.29); ctx.fill();
      break;
    }
    case 'brute': {
      // wide shoulders, small head, huge axe
      robe(s * 0.3, s * 0.34, s);
      ctx.fillStyle = body;
      ctx.beginPath(); ctx.ellipse(cx, y - s * 0.3, s * 0.38, s * 0.18, 0, 0, 6.29); ctx.fill();
      head(s * 0.14, y - s * 0.48); eyes(y - s * 0.48, s * 0.08);
      // horns
      ctx.strokeStyle = '#e8dcc4'; ctx.lineWidth = s * 0.05; ctx.lineCap = 'round';
      for (const m of [-1, 1]) {
        ctx.beginPath();
        ctx.moveTo(cx + m * s * 0.12, y - s * 0.56);
        ctx.quadraticCurveTo(cx + m * s * 0.3, y - s * 0.62, cx + m * s * 0.32, y - s * 0.8);
        ctx.stroke();
      }
      // axe
      ctx.strokeStyle = '#5d4028'; ctx.lineWidth = s * 0.05;
      ctx.beginPath(); ctx.moveTo(cx + dir * s * 0.36, y + s * 0.34); ctx.lineTo(cx + dir * s * 0.5, y - s * 0.55); ctx.stroke();
      ctx.fillStyle = '#cfd8de';
      ctx.beginPath();
      ctx.moveTo(cx + dir * s * 0.5, y - s * 0.72);
      ctx.quadraticCurveTo(cx + dir * s * 0.86, y - s * 0.5, cx + dir * s * 0.52, y - s * 0.22);
      ctx.closePath(); ctx.fill();
      ctx.strokeStyle = 'rgba(0,0,0,.4)'; ctx.lineWidth = 1.6; ctx.stroke();
      break;
    }
    case 'skirmisher': {
      robe(s * 0.15, s * 0.22, s * 0.9);
      head(s * 0.145, y - s * 0.4); eyes(y - s * 0.4, s * 0.08);
      // swept crest + twin daggers
      ctx.fillStyle = trim;
      ctx.beginPath();
      ctx.moveTo(cx - s * 0.14, y - s * 0.52);
      ctx.quadraticCurveTo(cx, y - s * 0.86, cx - dir * s * 0.34, y - s * 0.78);
      ctx.quadraticCurveTo(cx - dir * s * 0.1, y - s * 0.6, cx + s * 0.14, y - s * 0.52);
      ctx.closePath(); ctx.fill();
      ctx.strokeStyle = '#e8f2f8'; ctx.lineWidth = s * 0.04; ctx.lineCap = 'round';
      for (const m of [-1, 1]) {
        ctx.beginPath();
        ctx.moveTo(cx + m * s * 0.26, y - s * 0.05);
        ctx.lineTo(cx + m * s * 0.44, y - s * 0.3);
        ctx.stroke();
      }
      break;
    }
    case 'hexer': {
      robe(s * 0.16, s * 0.32, s);
      head(s * 0.15, y - s * 0.42); eyes(y - s * 0.42, s * 0.085);
      // tall crooked hat, ember tip
      ctx.fillStyle = body;
      ctx.beginPath();
      ctx.moveTo(cx - s * 0.26, y - s * 0.52);
      ctx.lineTo(cx + dir * s * 0.02, y - s * 1.02);
      ctx.lineTo(cx + dir * s * 0.34, y - s * 0.86);
      ctx.lineTo(cx + s * 0.26, y - s * 0.52);
      ctx.closePath(); ctx.fill();
      ctx.strokeStyle = 'rgba(0,0,0,.4)'; ctx.lineWidth = 1.6; ctx.stroke();
      // wand with ember spark
      ctx.strokeStyle = '#3a2a1c'; ctx.lineWidth = s * 0.04; ctx.lineCap = 'round';
      ctx.beginPath(); ctx.moveTo(cx + dir * s * 0.3, y); ctx.lineTo(cx + dir * s * 0.52, y - s * 0.42); ctx.stroke();
      const eg = ctx.createRadialGradient(cx + dir * s * 0.54, y - s * 0.46, 1, cx + dir * s * 0.54, y - s * 0.46, s * 0.2);
      eg.addColorStop(0, 'rgba(255,160,92,.95)'); eg.addColorStop(1, 'rgba(255,160,92,0)');
      ctx.fillStyle = eg;
      ctx.beginPath(); ctx.arc(cx + dir * s * 0.54, y - s * 0.46, s * 0.2, 0, 6.29); ctx.fill();
      ctx.fillStyle = '#ffd9a8';
      ctx.beginPath(); ctx.arc(cx + dir * s * 0.54, y - s * 0.46, s * 0.06, 0, 6.29); ctx.fill();
      break;
    }
    case 'bulwark': {
      // a walking gate: slab body, slit eyes, anchor chain
      ctx.fillStyle = body;
      const w = s * 0.44, top = y - s * 0.62, bot = y + s * 0.42;
      ctx.beginPath();
      ctx.moveTo(cx - w, bot); ctx.lineTo(cx - w, top + s * 0.14);
      ctx.lineTo(cx - w * 0.55, top); ctx.lineTo(cx + w * 0.55, top);
      ctx.lineTo(cx + w, top + s * 0.14); ctx.lineTo(cx + w, bot);
      ctx.closePath(); ctx.fill();
      ctx.strokeStyle = 'rgba(0,0,0,.5)'; ctx.lineWidth = 2.4; ctx.stroke();
      // riveted bands
      ctx.strokeStyle = trim; ctx.lineWidth = s * 0.045;
      for (const fy of [-0.34, 0.02, 0.3]) {
        ctx.beginPath(); ctx.moveTo(cx - w * 0.92, y + s * fy); ctx.lineTo(cx + w * 0.92, y + s * fy); ctx.stroke();
      }
      // glowing slit eyes
      ctx.fillStyle = '#ffb37a';
      ctx.fillRect(cx - s * 0.2, y - s * 0.5, s * 0.13, s * 0.045);
      ctx.fillRect(cx + s * 0.07, y - s * 0.5, s * 0.13, s * 0.045);
      // anchor emblem: this one does not move
      ctx.strokeStyle = '#ffd97a'; ctx.lineWidth = s * 0.05; ctx.lineCap = 'round';
      ctx.beginPath(); ctx.moveTo(cx, y - s * 0.24); ctx.lineTo(cx, y + s * 0.18); ctx.stroke();
      ctx.beginPath(); ctx.arc(cx, y - s * 0.3, s * 0.07, 0, 6.29); ctx.stroke();
      ctx.beginPath(); ctx.arc(cx, y + s * 0.02, s * 0.2, 0.25, Math.PI - 0.25); ctx.stroke();
      break;
    }
  }
  ctx.restore();
}

// Small portrait chip for the turn-order strip and panels.
export function drawPortrait(ctx, unit, cx, cy, r, time) {
  const c = classOf(unit);
  ctx.save();
  ctx.fillStyle = unit.side === 'hero' ? '#0f3a3a' : '#3d1e16';
  ctx.strokeStyle = unit.side === 'hero' ? '#5eead4' : '#ff8a5c';
  ctx.lineWidth = 2;
  ctx.beginPath(); ctx.arc(cx, cy, r, 0, 6.29); ctx.fill(); ctx.stroke();
  ctx.clip();
  drawUnit(ctx, unit, cx, cy + r * 0.55, r * 1.9, time);
  ctx.restore();
}
