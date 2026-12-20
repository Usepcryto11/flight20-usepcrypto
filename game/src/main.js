// Sayap Pagi: Air untuk Lembah — boot, game loop and state machine.
// Title (difficulty choice) -> flying (scoop, drop, rings, land) -> win/loss debrief -> restart.
// World in world.js, physics in flight.js, goals in missions.js, drawing in render.js + hud.js,
// controls in input.js, synthesized sound in audio.js, screenshot scenes in shots.js.

import { DIFFICULTIES, createValleyWorld, VALLEY_LENGTH } from './world.js';
import { createPlaneState, updateFlightPhysics, checkGroundContact, checkTreeStrike } from './flight.js';
import {
  createMissionState, updateFireSpread, updateWaterScoop, dropWaterOnFires,
  updateRingThreading, judgeRunwayTouchdown, nextObjective, finalScoreAndStars,
  countFiresOut, countRingsThreaded,
} from './missions.js';
import { drawValleyScene } from './render.js';
import { drawFlightHud, drawInstrumentPanel, drawTitleScreen, drawPauseOverlay, drawEndScreen, TITLE_LAYOUT } from './hud.js';
import { createPilotInput } from './input.js';
import { createAudioEngine } from './audio.js';
import { stageShotScene } from './shots.js';

const canvas = document.getElementById('sky');
const ctx = canvas.getContext('2d');
const audio = createAudioEngine();

const state = {
  screen: 'title', // title | flying | ended
  paused: false,
  staged: false,
  difficulty: DIFFICULTIES.normal,
  world: createValleyWorld(),
  plane: null,
  mission: createMissionState(),
  particles: [],
  result: null,
  time: 0,
  splashCooldown: 0,
};
state.plane = createPlaneState(state.difficulty);
Object.assign(state.plane, { x: 120, alt: 152, z: 620, speed: 58, water: 65 });

function resetSortie() {
  state.world = createValleyWorld();
  state.plane = createPlaneState(state.difficulty);
  state.mission = createMissionState();
  state.particles = [];
  state.result = null;
  state.paused = false;
  state.staged = false;
}

function startSortie() {
  audio.unlock();
  resetSortie();
  state.screen = 'flying';
  state.mission.message = 'Skim sungai rendah & pelan untuk mengisi tangki air';
  state.mission.messageUntil = state.time + 4.5;
}

function endSortie(won, reason, landedQuality = null) {
  const summary = finalScoreAndStars(state.plane, state.world, state.mission, landedQuality);
  state.result = {
    won,
    reason,
    total: won ? summary.total : state.mission.score,
    stars: summary.stars,
    fires: countFiresOut(state.world),
    rings: countRingsThreaded(state.world),
    hull: state.plane.hull,
    elapsed: state.mission.elapsed,
    drops: state.mission.drops,
    scoops: state.mission.scoops,
  };
  state.screen = 'ended';
  audio.setEngine(0, 0, false);
  if (won) audio.playWinFanfare();
  else audio.playThud();
}

function spawnParticles(kind, x, alt, z, count, spread, rise) {
  for (let i = 0; i < count; i += 1) {
    const angle = (i / count) * Math.PI * 2;
    state.particles.push({
      kind,
      x: x + Math.cos(angle) * spread * Math.random(),
      alt: alt + Math.random() * 4,
      z: z + Math.sin(angle) * spread * Math.random(),
      vx: Math.cos(angle) * spread * 0.35,
      valt: rise * (0.5 + Math.random()),
      vz: Math.sin(angle) * spread * 0.35,
      life: 0.9 + Math.random() * 0.8,
      maxLife: 1.7,
      size: 1.4 + Math.random() * 2.6,
    });
  }
}

function releaseWater() {
  if (state.screen !== 'flying' || state.paused) return;
  audio.unlock();
  const outcome = dropWaterOnFires(state.plane, state.world, state.mission, state.time);
  if (!outcome.dropped) return;
  audio.playDropWhoosh();
  // A curtain of water from the belly doors toward the splash point.
  for (let i = 0; i < 90; i += 1) {
    const t = i / 90;
    state.particles.push({
      kind: 'water',
      x: state.plane.x + (outcome.splashX - state.plane.x) * t + (Math.random() - 0.5) * 30,
      alt: Math.max(3, state.plane.alt - 10 - t * (state.plane.alt - 12)),
      z: state.plane.z + 30 + (outcome.splashZ - state.plane.z - 30) * t,
      vx: 0, valt: -16, vz: state.plane.speed * 0.35,
      life: 1.5, maxLife: 1.5, size: 1.5 + Math.random() * 2.4,
    });
  }
  spawnParticles('spray', outcome.splashX, 4, outcome.splashZ, 36, 42, 9);
  if (outcome.doused) {
    audio.playDousedChime();
    spawnParticles('smoke', outcome.doused.x, 16, outcome.doused.z, 26, 30, 13);
  }
}

function handleFlightEvents(events) {
  for (const event of events) {
    if (event === 'stall') audio.playAlarm(state.time);
    if (event === 'fuel-empty') {
      state.mission.message = 'Bahan bakar habis! Meluncur dan mendarat di landasan';
      state.mission.messageUntil = state.time + 4;
    }
    if (event === 'wall-scrape') {
      state.mission.message = 'Terlalu dekat dinding lembah — bank kembali ke tengah';
      state.mission.messageUntil = state.time + 2.4;
    }
  }
}

function updateFlying(dt) {
  const plane = state.plane;
  const previousZ = plane.z;
  state.mission.elapsed += dt;
  const controls = input.readFlightControls(performance.now() / 1000);
  handleFlightEvents(updateFlightPhysics(plane, controls, dt, state.difficulty, state.time));
  updateFireSpread(state.world, state.mission, dt, state.difficulty, state.time);

  state.splashCooldown -= dt;
  if (updateWaterScoop(plane, state.mission, dt, state.time)) {
    spawnParticles('spray', plane.x, 5, plane.z + 26, 3, 20, 8);
    if (state.splashCooldown <= 0) { audio.playSplash(); state.splashCooldown = 0.7; }
  }
  if (updateRingThreading(plane, previousZ, state.world, state.mission, state.time)) {
    audio.playRingChime();
    spawnParticles('spark', plane.x, plane.alt, plane.z + 30, 22, 26, 4);
  }
  if (checkTreeStrike(plane, state.world)) {
    audio.playThud();
    spawnParticles('spark', plane.x, plane.alt, plane.z + 20, 16, 16, 5);
    state.mission.message = 'Menyapu pucuk pinus! Badan pesawat rusak';
    state.mission.messageUntil = state.time + 2.6;
    if (plane.hull <= 0) { endSortie(false, 'Badan pesawat hancur menghantam hutan pinus. Terbang lebih tinggi di atas pepohonan.'); return; }
  }

  const contact = checkGroundContact(plane, state.world);
  if (contact === 'runway') {
    const verdict = judgeRunwayTouchdown(plane, state.world);
    if (verdict.landed) {
      const fires = countFiresOut(state.world);
      const reason = fires >= 5
        ? `Semua api padam dan touchdown ${verdict.quality} di Lembah Pagi. Desa aman menyambut fajar!`
        : `Touchdown ${verdict.quality}, tapi ${5 - fires} titik api masih membakar. Sortie berikutnya: isi tangki lebih sering.`;
      endSortie(true, reason, verdict.quality);
    } else {
      endSortie(false, verdict.reason + '.');
    }
    return;
  }
  if (contact === 'crash') {
    spawnParticles('smoke', plane.x, 12, plane.z + 30, 40, 34, 12);
    endSortie(false, plane.fuel <= 0
      ? 'Kehabisan bahan bakar dan jatuh sebelum landasan. Cincin emas memberi bahan bakar bonus.'
      : 'Pesawat jatuh menghantam tanah lembah. Jaga kecepatan di atas stall dan flare sebelum menyentuh.');
    return;
  }
  if (contact === 'hard-bounce') {
    audio.playThud();
    state.mission.message = 'Sentuhan keras di tanah! Naik lagi, cari sungai atau landasan';
    state.mission.messageUntil = state.time + 2.8;
  }
  if (plane.z > VALLEY_LENGTH) {
    endSortie(false, 'Melewati ujung lembah tanpa mendarat. Landasan ada sebelum bukit terakhir — turun lebih awal.');
    return;
  }
  audio.setEngine(plane.throttle, plane.speed, true);
}

function updateParticles(dt) {
  for (const particle of state.particles) {
    particle.life -= dt;
    particle.x += particle.vx * dt;
    particle.alt = Math.max(1.5, particle.alt + particle.valt * dt);
    particle.z += particle.vz * dt;
    if (particle.kind === 'water') particle.valt -= 26 * dt;
    if (particle.kind === 'smoke') particle.valt += 3 * dt;
  }
  state.particles = state.particles.filter((particle) => particle.life > 0);
}

function render() {
  drawValleyScene(ctx, state.plane, state.world, state.particles, state.time);
  if (state.screen === 'title') {
    drawInstrumentPanel(ctx, state.plane, state.difficulty);
    drawTitleScreen(ctx, state.difficulty.key);
    return;
  }
  const objective = nextObjective(state.plane, state.world);
  drawFlightHud(ctx, state.plane, state.world, state.mission, objective, state.time);
  drawInstrumentPanel(ctx, state.plane, state.difficulty);
  if (state.paused) drawPauseOverlay(ctx);
  if (state.screen === 'ended' && state.result) drawEndScreen(ctx, state.result);
}

let lastTimestamp = performance.now();
function gameLoop(timestamp) {
  const dt = Math.min(0.05, (timestamp - lastTimestamp) / 1000);
  lastTimestamp = timestamp;
  if (!state.staged) {
    state.time += dt;
    if (state.screen === 'flying' && !state.paused) updateFlying(dt);
    if (state.screen === 'title') {
      // Gentle attract flight behind the title panel.
      state.plane.z += dt * 26;
      state.plane.bank = Math.sin(state.time * 0.4) * 0.16;
      if (state.plane.z > 5200) state.plane.z = 620;
    }
    updateParticles(dt);
  }
  render();
  requestAnimationFrame(gameLoop);
}

function pointInRect(x, y, rect) {
  return x >= rect.x && x <= rect.x + rect.w && y >= rect.y && y <= rect.y + rect.h;
}

const input = createPilotInput(canvas, {
  onKeyPress(code) {
    audio.unlock();
    if (code === 'KeyM') {
      const muted = audio.toggleMute();
      state.mission.message = muted ? 'Suara dimatikan (M untuk menyalakan)' : 'Suara dinyalakan';
      state.mission.messageUntil = state.time + 2;
      return;
    }
    if (state.screen === 'title') {
      if (code === 'Digit1') state.difficulty = DIFFICULTIES.santai;
      else if (code === 'Digit2') state.difficulty = DIFFICULTIES.normal;
      else if (code === 'Digit3') state.difficulty = DIFFICULTIES.badai;
      else if (code === 'Enter' || code === 'Space') startSortie();
      return;
    }
    if (code === 'KeyP' && state.screen === 'flying') {
      state.paused = !state.paused;
      if (state.paused) audio.setEngine(0, 0, false);
      return;
    }
    if (code === 'Space') releaseWater();
    if (code === 'KeyR' && state.screen !== 'title') startSortie();
  },
  onCanvasClick(x, y) {
    audio.unlock();
    if (state.screen === 'title') {
      for (const button of TITLE_LAYOUT.difficultyButtons) {
        if (pointInRect(x, y, button)) { state.difficulty = DIFFICULTIES[button.key]; return; }
      }
      if (pointInRect(x, y, TITLE_LAYOUT.startButton)) startSortie();
      return;
    }
    if (state.screen === 'ended') { startSortie(); return; }
    releaseWater();
  },
});

// Screenshot scenes: ?shot=title|flight|drop|landing stages a frozen real frame.
const shotName = new URLSearchParams(window.location.search).get('shot');
if (shotName) stageShotScene(shotName, state);

// Small handle for automated playtests; not used by the game itself.
window.__sayapPagi = { state, startSortie, releaseWater };

requestAnimationFrame(gameLoop);
