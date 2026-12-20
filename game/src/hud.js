// Sayap Pagi HUD and screens: altitude / speed / heading readouts, the lit instrument panel with
// needle dials, objective guidance, warnings, and the title / win / loss / pause overlays.

import { countFiresOut, countRingsThreaded } from './missions.js';

export const TITLE_LAYOUT = {
  difficultyButtons: [
    { key: 'santai', x: 84, y: 470, w: 150, h: 52, label: 'SANTAI' },
    { key: 'normal', x: 248, y: 470, w: 150, h: 52, label: 'NORMAL' },
    { key: 'badai', x: 412, y: 470, w: 150, h: 52, label: 'BADAI' },
  ],
  startButton: { x: 84, y: 540, w: 478, h: 62, label: 'MULAI TERBANG' },
};

function roundedPanel(ctx, x, y, w, h, radius, fill) {
  ctx.fillStyle = fill;
  ctx.beginPath();
  ctx.roundRect(x, y, w, h, radius);
  ctx.fill();
}

function formatClock(seconds) {
  const m = Math.floor(seconds / 60);
  const s = Math.floor(seconds % 60);
  return `${m}:${String(s).padStart(2, '0')}`;
}

function readoutBox(ctx, x, label, value, unit, accent) {
  roundedPanel(ctx, x, 12, 150, 58, 10, 'rgba(16,28,40,0.78)');
  ctx.strokeStyle = accent; ctx.lineWidth = 2;
  ctx.beginPath(); ctx.roundRect(x, 12, 150, 58, 10); ctx.stroke();
  ctx.textAlign = 'left';
  ctx.fillStyle = '#bcd3e4';
  ctx.font = '700 13px "Segoe UI", sans-serif';
  ctx.fillText(label, x + 14, 32);
  ctx.fillStyle = '#fff7e0';
  ctx.font = '800 27px "Segoe UI", sans-serif';
  ctx.fillText(value, x + 14, 62);
  ctx.fillStyle = '#9fb8cc';
  ctx.font = '700 13px "Segoe UI", sans-serif';
  ctx.fillText(unit, x + 14 + ctx.measureText(value).width + 34, 62);
}

/** Top HUD: ALT ft, SPEED knots, HDG degrees, objective, score, mission counters, clock. */
export function drawFlightHud(ctx, plane, world, mission, objective, time) {
  readoutBox(ctx, 16, 'ALTITUDE', String(Math.round(plane.alt * 3.281)), 'ft', '#6fc3e7');
  readoutBox(ctx, 178, 'SPEED', String(Math.round(plane.speed * 1.944)), 'kt', '#ffd35c');
  readoutBox(ctx, 340, 'HEADING', String(Math.round(plane.heading) % 360).padStart(3, '0') + '°', 'HDG', '#9fe6a8');

  // Compass strip with cardinal marks sliding past the heading.
  roundedPanel(ctx, 512, 12, 256, 34, 9, 'rgba(16,28,40,0.72)');
  ctx.save();
  ctx.beginPath(); ctx.roundRect(512, 12, 256, 34, 9); ctx.clip();
  ctx.font = '800 15px "Segoe UI", sans-serif';
  ctx.textAlign = 'center';
  for (let deg = -90; deg <= 90; deg += 30) {
    const heading = ((Math.round(plane.heading / 30) * 30 + deg) % 360 + 360) % 360;
    const x = 640 + deg * 1.35 - ((plane.heading % 30) * 1.35);
    const cardinal = { 0: 'U', 90: 'T', 180: 'S', 270: 'B' }[heading];
    ctx.fillStyle = cardinal ? '#ffd35c' : '#cfe0ee';
    ctx.fillText(cardinal || String(heading / 10), x, 35);
  }
  ctx.restore();
  ctx.fillStyle = '#ff7a5c';
  ctx.beginPath(); ctx.moveTo(632, 46); ctx.lineTo(648, 46); ctx.lineTo(640, 56); ctx.closePath(); ctx.fill();

  // Objective guidance with a steering arrow toward the next target.
  roundedPanel(ctx, 512, 58, 256, 52, 10, 'rgba(16,28,40,0.78)');
  const dx = objective.x - plane.x;
  const dy = objective.alt - plane.alt;
  const angle = Math.atan2(-dy, Math.max(30, objective.distance) * 0.4 + Math.abs(dx) * 0.2) + Math.max(-0.9, Math.min(0.9, dx / 420));
  ctx.save();
  ctx.translate(542, 84);
  ctx.rotate(angle);
  ctx.fillStyle = objective.kind === 'fire' ? '#ff8a5c' : objective.kind === 'ring' ? '#ffd35c' : '#9fe6a8';
  ctx.beginPath(); ctx.moveTo(15, 0); ctx.lineTo(-9, -9); ctx.lineTo(-4, 0); ctx.lineTo(-9, 9); ctx.closePath(); ctx.fill();
  ctx.restore();
  ctx.textAlign = 'left';
  ctx.fillStyle = '#fff7e0';
  ctx.font = '700 16px "Segoe UI", sans-serif';
  ctx.fillText(objective.label, 568, 80);
  ctx.fillStyle = '#bcd3e4';
  ctx.font = '600 14px "Segoe UI", sans-serif';
  ctx.fillText(`${objective.distance} m di depan`, 568, 101);

  // Score and mission counters on the right.
  roundedPanel(ctx, 792, 12, 472, 58, 10, 'rgba(16,28,40,0.78)');
  ctx.fillStyle = '#bcd3e4';
  ctx.font = '700 13px "Segoe UI", sans-serif';
  ctx.fillText('SKOR', 810, 32);
  ctx.fillText('API PADAM', 940, 32);
  ctx.fillText('CINCIN', 1062, 32);
  ctx.fillText('WAKTU', 1164, 32);
  ctx.fillStyle = '#fff7e0';
  ctx.font = '800 26px "Segoe UI", sans-serif';
  ctx.fillText(String(mission.score), 810, 62);
  ctx.fillStyle = '#ff9a6b';
  ctx.fillText(`${countFiresOut(world)}/${world.fires.length}`, 940, 62);
  ctx.fillStyle = '#ffd35c';
  ctx.fillText(`${countRingsThreaded(world)}/${world.rings.length}`, 1062, 62);
  ctx.fillStyle = '#cfe0ee';
  ctx.fillText(formatClock(mission.elapsed), 1164, 62);

  drawWarningsAndMessage(ctx, plane, mission, time);
}

function drawWarningsAndMessage(ctx, plane, mission, time) {
  const warnings = [];
  if (plane.stalled) warnings.push({ text: 'STALL! Turunkan hidung, tambah throttle', color: '#ff5a4a' });
  else if (plane.fuel <= 0) warnings.push({ text: 'BAHAN BAKAR HABIS — meluncur ke landasan!', color: '#ff5a4a' });
  else if (plane.fuel < 32) warnings.push({ text: 'Bahan bakar menipis — segera menuju landasan', color: '#ffb84d' });
  else if (plane.hull < 34) warnings.push({ text: 'Badan pesawat rusak berat — mendarat hati-hati', color: '#ffb84d' });
  if (warnings.length > 0 && Math.sin(time * 6) > -0.55) {
    const warning = warnings[0];
    ctx.font = '800 21px "Segoe UI", sans-serif';
    const w = ctx.measureText(warning.text).width + 44;
    roundedPanel(ctx, 640 - w / 2, 124, w, 40, 10, 'rgba(60,14,10,0.82)');
    ctx.strokeStyle = warning.color; ctx.lineWidth = 2;
    ctx.beginPath(); ctx.roundRect(640 - w / 2, 124, w, 40, 10); ctx.stroke();
    ctx.fillStyle = '#ffe9d9';
    ctx.textAlign = 'center';
    ctx.fillText(warning.text, 640, 152);
  }
  if (mission.message && time < mission.messageUntil) {
    ctx.font = '700 20px "Segoe UI", sans-serif';
    const w = ctx.measureText(mission.message).width + 48;
    roundedPanel(ctx, 640 - w / 2, 176, w, 42, 11, 'rgba(16,38,52,0.85)');
    ctx.strokeStyle = '#6fc3e7'; ctx.lineWidth = 2;
    ctx.beginPath(); ctx.roundRect(640 - w / 2, 176, w, 42, 11); ctx.stroke();
    ctx.fillStyle = '#eaf6ff';
    ctx.textAlign = 'center';
    ctx.fillText(mission.message, 640, 204);
  }
}

function drawNeedleDial(ctx, cx, cy, radius, label, valueText, fraction, accent, ticks) {
  const face = ctx.createRadialGradient(cx - radius * 0.3, cy - radius * 0.35, 4, cx, cy, radius);
  face.addColorStop(0, '#33465a');
  face.addColorStop(1, '#131f2b');
  ctx.fillStyle = face;
  ctx.beginPath(); ctx.arc(cx, cy, radius, 0, Math.PI * 2); ctx.fill();
  ctx.strokeStyle = '#c9a94e'; ctx.lineWidth = 3; ctx.stroke();
  ctx.strokeStyle = 'rgba(255,240,200,0.25)'; ctx.lineWidth = 1.5;
  ctx.beginPath(); ctx.arc(cx, cy, radius - 6, 0, Math.PI * 2); ctx.stroke();
  // Tick marks and numbers around the dial.
  ctx.fillStyle = '#d7e6f2';
  ctx.font = `700 ${Math.max(10, radius * 0.24)}px "Segoe UI", sans-serif`;
  ctx.textAlign = 'center';
  for (let i = 0; i < ticks.length; i += 1) {
    const a = Math.PI * 0.75 + (i / (ticks.length - 1)) * Math.PI * 1.5;
    const x1 = cx + Math.cos(a) * (radius - 9);
    const y1 = cy + Math.sin(a) * (radius - 9);
    ctx.fillText(ticks[i], cx + Math.cos(a) * (radius - 21), cy + Math.sin(a) * (radius - 21) + 4);
    ctx.strokeStyle = '#d7e6f2'; ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(x1, y1);
    ctx.lineTo(cx + Math.cos(a) * (radius - 14), cy + Math.sin(a) * (radius - 14));
    ctx.stroke();
  }
  // Glowing needle.
  const needleAngle = Math.PI * 0.75 + Math.max(0, Math.min(1, fraction)) * Math.PI * 1.5;
  ctx.save();
  ctx.shadowColor = accent; ctx.shadowBlur = 9;
  ctx.strokeStyle = accent; ctx.lineWidth = 4; ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(cx - Math.cos(needleAngle) * radius * 0.18, cy - Math.sin(needleAngle) * radius * 0.18);
  ctx.lineTo(cx + Math.cos(needleAngle) * (radius - 13), cy + Math.sin(needleAngle) * (radius - 13));
  ctx.stroke();
  ctx.restore();
  ctx.fillStyle = '#e8dcc0';
  ctx.beginPath(); ctx.arc(cx, cy, 5.5, 0, Math.PI * 2); ctx.fill();
  // Label and value on a dark plate at the bottom of the dial, clear of the tick numbers.
  roundedPanel(ctx, cx - 34, cy + radius * 0.34, 68, 34, 7, 'rgba(10,18,28,0.88)');
  ctx.fillStyle = '#9fb8cc';
  ctx.font = '800 11px "Segoe UI", sans-serif';
  ctx.fillText(label, cx, cy + radius * 0.34 + 14);
  ctx.fillStyle = '#fff7e0';
  ctx.font = '800 16px "Segoe UI", sans-serif';
  ctx.fillText(valueText, cx, cy + radius * 0.34 + 31);
}

function drawBarGauge(ctx, x, y, w, label, fraction, color, valueText) {
  ctx.textAlign = 'left';
  ctx.fillStyle = '#9fb8cc';
  ctx.font = '800 12px "Segoe UI", sans-serif';
  ctx.fillText(label, x, y - 6);
  roundedPanel(ctx, x, y, w, 16, 7, '#131f2b');
  const filled = Math.max(0, Math.min(1, fraction));
  if (filled > 0.01) roundedPanel(ctx, x + 2, y + 2, (w - 4) * filled, 12, 5, color);
  ctx.strokeStyle = 'rgba(201,169,78,0.8)'; ctx.lineWidth = 1.5;
  ctx.beginPath(); ctx.roundRect(x, y, w, 16, 7); ctx.stroke();
  ctx.fillStyle = '#fff7e0';
  ctx.font = '800 13px "Segoe UI", sans-serif';
  ctx.textAlign = 'right';
  ctx.fillText(valueText, x + w, y - 6);
}

/** The lit instrument panel across the bottom: altimeter, airspeed, compass, fuel and water dials. */
export function drawInstrumentPanel(ctx, plane, difficulty) {
  const panel = ctx.createLinearGradient(0, 648, 0, 800);
  panel.addColorStop(0, 'rgba(28,42,56,0.94)');
  panel.addColorStop(1, 'rgba(12,20,30,0.97)');
  ctx.fillStyle = panel;
  ctx.beginPath();
  ctx.moveTo(0, 800); ctx.lineTo(0, 684);
  ctx.quadraticCurveTo(640, 636, 1280, 684);
  ctx.lineTo(1280, 800);
  ctx.closePath(); ctx.fill();
  ctx.strokeStyle = '#c9a94e'; ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(0, 684); ctx.quadraticCurveTo(640, 636, 1280, 684);
  ctx.stroke();
  // Panel lamps.
  for (let i = 0; i < 9; i += 1) {
    ctx.fillStyle = i % 3 === 0 ? '#ffd35c' : '#6fc3e7';
    ctx.beginPath(); ctx.arc(90 + i * 137, 676 - Math.sin((i / 8) * Math.PI) * 15, 3.4, 0, Math.PI * 2); ctx.fill();
  }

  const cy = 732;
  drawNeedleDial(ctx, 128, cy, 52, 'ALT ft', String(Math.round(plane.alt * 3.281)), plane.alt / 420, '#6fc3e7', ['0', '3', '6', '9', '12']);
  drawNeedleDial(ctx, 282, cy, 52, 'SPEED kt', String(Math.round(plane.speed * 1.944)), plane.speed / 95, '#ffd35c', ['0', '45', '90', '135', '180']);
  drawNeedleDial(ctx, 436, cy, 52, 'HDG', `${String(Math.round(plane.heading) % 360).padStart(3, '0')}°`, ((plane.heading % 360) / 360), '#9fe6a8', ['U', 'T', 'S', 'B', 'U']);
  drawNeedleDial(ctx, 590, cy, 52, 'FUEL', `${Math.ceil(plane.fuel)} dtk`, plane.fuel / difficulty.fuelSeconds, plane.fuel < 32 ? '#ff7a5c' : '#ffb84d', ['E', '1/4', '1/2', '3/4', 'F']);
  drawNeedleDial(ctx, 744, cy, 52, 'AIR', `${Math.round(plane.water)}%`, plane.water / 100, '#5cc8f2', ['0', '25', '50', '75', '100']);

  // Throttle lever and hull / wind readouts on the right of the panel.
  ctx.fillStyle = '#9fb8cc';
  ctx.font = '800 12px "Segoe UI", sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText('THROTTLE', 872, 688);
  roundedPanel(ctx, 858, 696, 28, 76, 9, '#131f2b');
  ctx.strokeStyle = 'rgba(201,169,78,0.8)'; ctx.lineWidth = 1.5;
  ctx.beginPath(); ctx.roundRect(858, 696, 28, 76, 9); ctx.stroke();
  const leverY = 764 - plane.throttle * 60;
  ctx.fillStyle = '#c33d24';
  ctx.beginPath(); ctx.roundRect(848, leverY - 9, 48, 18, 8); ctx.fill();
  ctx.fillStyle = '#fff7e0';
  ctx.font = '800 13px "Segoe UI", sans-serif';
  ctx.fillText(`${Math.round(plane.throttle * 100)}%`, 872, 790);

  drawBarGauge(ctx, 932, 706, 300, 'BADAN / HULL', plane.hull / 100, plane.hull < 34 ? '#ff7a5c' : '#9fe6a8', `${Math.round(plane.hull)}%`);
  drawBarGauge(ctx, 932, 752, 300, 'TANGKI AIR — SPASI UNTUK DROP', plane.water / 100, '#5cc8f2', `${Math.round(plane.water)}%`);
  ctx.fillStyle = '#bcd3e4';
  ctx.font = '600 13px "Segoe UI", sans-serif';
  ctx.textAlign = 'left';
  ctx.font = '600 12px "Segoe UI", sans-serif';
  ctx.fillText(`Angin ${plane.windNow >= 0 ? '→' : '←'} ${Math.abs(Math.round(plane.windNow * 1.944))} kt · W/S throttle · P jeda · M bisu`, 932, 792);
}

function drawButton(ctx, rect, selected, accent) {
  const gradient = ctx.createLinearGradient(rect.x, rect.y, rect.x, rect.y + rect.h);
  if (selected) { gradient.addColorStop(0, '#e8a53b'); gradient.addColorStop(1, '#c46a1f'); }
  else { gradient.addColorStop(0, 'rgba(38,62,84,0.92)'); gradient.addColorStop(1, 'rgba(22,38,54,0.92)'); }
  roundedPanel(ctx, rect.x, rect.y, rect.w, rect.h, 12, gradient);
  ctx.strokeStyle = selected ? '#ffe9a8' : accent;
  ctx.lineWidth = selected ? 3 : 2;
  ctx.beginPath(); ctx.roundRect(rect.x, rect.y, rect.w, rect.h, 12); ctx.stroke();
  ctx.fillStyle = selected ? '#2b1a05' : '#eaf2fa';
  ctx.font = `800 ${rect.h > 56 ? 25 : 19}px "Segoe UI", sans-serif`;
  ctx.textAlign = 'center';
  ctx.fillText(rect.label, rect.x + rect.w / 2, rect.y + rect.h / 2 + (rect.h > 56 ? 9 : 7));
}

/** Title screen over the live dawn valley: name, mission briefing, difficulty choice, start. */
export function drawTitleScreen(ctx, selectedDifficulty) {
  roundedPanel(ctx, 48, 52, 574, 566, 22, 'rgba(13,26,40,0.93)');
  ctx.strokeStyle = 'rgba(249,207,138,0.85)'; ctx.lineWidth = 2.5;
  ctx.beginPath(); ctx.roundRect(48, 52, 574, 566, 22); ctx.stroke();

  ctx.textAlign = 'left';
  ctx.fillStyle = '#ffd35c';
  ctx.font = '800 17px "Segoe UI", sans-serif';
  ctx.fillText('✈  PESAWAT PEMADAM API · LEMBAH PAGI', 84, 102);
  ctx.fillStyle = '#fff7e0';
  ctx.font = '900 64px "Segoe UI", sans-serif';
  ctx.fillText('SAYAP PAGI', 82, 166);
  ctx.fillStyle = '#9fd8f2';
  ctx.font = '800 30px "Segoe UI", sans-serif';
  ctx.fillText('Air untuk Lembah', 84, 206);
  ctx.fillStyle = '#d7e6f2';
  ctx.font = '600 18px "Segoe UI", sans-serif';
  const briefing = [
    'Fajar menyingsing, lima titik api membakar lembah.',
    'Skim sungai untuk mengisi tangki, jatuhkan air ke api,',
    'tembus cincin emas di antara bukit, lalu mendarat',
    'di landasan sebelum bahan bakar habis.',
  ];
  briefing.forEach((line, i) => ctx.fillText(line, 84, 246 + i * 27));

  ctx.fillStyle = '#ffd35c';
  ctx.font = '800 16px "Segoe UI", sans-serif';
  ctx.fillText('CARA TERBANG', 84, 368);
  ctx.fillStyle = '#eaf2fa';
  ctx.font = '600 17px "Segoe UI", sans-serif';
  const controls = [
    'W / S — throttle        Panah / A D — kemudi',
    'Mouse — kemudi halus, klik untuk drop air',
    'SPASI — jatuhkan air    P jeda · M bisu · R ulang',
  ];
  controls.forEach((line, i) => ctx.fillText(line, 84, 392 + i * 24));

  ctx.fillStyle = '#ffd35c';
  ctx.font = '800 15px "Segoe UI", sans-serif';
  ctx.fillText('TINGKAT KESULITAN (angin · bahan bakar · api menyebar)', 84, 462);
  for (const button of TITLE_LAYOUT.difficultyButtons) {
    drawButton(ctx, button, button.key === selectedDifficulty, '#6fc3e7');
  }
  drawButton(ctx, TITLE_LAYOUT.startButton, true, '#ffe9a8');
}

export function drawPauseOverlay(ctx) {
  ctx.fillStyle = 'rgba(10,18,28,0.55)';
  ctx.fillRect(0, 0, 1280, 800);
  roundedPanel(ctx, 440, 300, 400, 170, 18, 'rgba(13,26,40,0.92)');
  ctx.strokeStyle = '#ffd35c'; ctx.lineWidth = 2.5;
  ctx.beginPath(); ctx.roundRect(440, 300, 400, 170, 18); ctx.stroke();
  ctx.fillStyle = '#fff7e0';
  ctx.font = '900 44px "Segoe UI", sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText('JEDA', 640, 368);
  ctx.fillStyle = '#d7e6f2';
  ctx.font = '600 19px "Segoe UI", sans-serif';
  ctx.fillText('Tekan P untuk lanjut terbang', 640, 410);
}

/** Win / loss screen with the honest debrief: stars, score, fires, rings, hull and time. */
export function drawEndScreen(ctx, result) {
  ctx.fillStyle = 'rgba(10,18,28,0.45)';
  ctx.fillRect(0, 0, 1280, 800);
  roundedPanel(ctx, 340, 128, 600, 470, 22, 'rgba(13,26,40,0.93)');
  ctx.strokeStyle = result.won ? '#9fe6a8' : '#ff8a5c'; ctx.lineWidth = 3;
  ctx.beginPath(); ctx.roundRect(340, 128, 600, 470, 22); ctx.stroke();

  ctx.textAlign = 'center';
  ctx.fillStyle = result.won ? '#9fe6a8' : '#ff9a6b';
  ctx.font = '900 52px "Segoe UI", sans-serif';
  ctx.fillText(result.won ? 'MENDARAT SELAMAT!' : 'SORTIE BERAKHIR', 640, 206);
  ctx.fillStyle = '#eaf2fa';
  ctx.font = '600 20px "Segoe UI", sans-serif';
  wrapCenteredText(ctx, result.reason, 640, 248, 520, 28);

  if (result.won) {
    ctx.font = '52px "Segoe UI", sans-serif';
    for (let i = 0; i < 3; i += 1) {
      ctx.fillStyle = i < result.stars ? '#ffd35c' : 'rgba(215,230,242,0.3)';
      ctx.fillText('★', 580 + i * 60, 332);
    }
  }
  ctx.fillStyle = '#ffd35c';
  ctx.font = '900 44px "Segoe UI", sans-serif';
  ctx.fillText(`SKOR ${result.total}`, 640, result.won ? 396 : 356);

  ctx.fillStyle = '#d7e6f2';
  ctx.font = '700 20px "Segoe UI", sans-serif';
  const lines = [
    `Api padam ${result.fires}/5   ·   Cincin tembus ${result.rings}/6`,
    `Badan pesawat ${Math.round(result.hull)}%   ·   Waktu ${formatClock(result.elapsed)}`,
    `Drop air ${result.drops}×   ·   Isi tangki ${result.scoops}×`,
  ];
  lines.forEach((line, i) => ctx.fillText(line, 640, (result.won ? 448 : 412) + i * 34));

  ctx.fillStyle = '#9fd8f2';
  ctx.font = '800 21px "Segoe UI", sans-serif';
  ctx.fillText('Tekan R atau klik untuk terbang lagi', 640, 562);
}

function wrapCenteredText(ctx, text, cx, y, maxWidth, lineHeight) {
  const words = text.split(' ');
  let line = '';
  let lineY = y;
  for (const word of words) {
    const trial = line ? `${line} ${word}` : word;
    if (ctx.measureText(trial).width > maxWidth && line) {
      ctx.fillText(line, cx, lineY);
      line = word;
      lineY += lineHeight;
    } else line = trial;
  }
  if (line) ctx.fillText(line, cx, lineY);
}
