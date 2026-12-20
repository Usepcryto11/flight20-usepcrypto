// Sayap Pagi missions: scoop river water, douse the wildfires, thread rings, land on the airstrip.
// Score rewards clean work: fires out, rings threaded, hull and fuel left at touchdown.

import { isScoopingWater } from './flight.js';

export function createMissionState() {
  return {
    score: 0, elapsed: 0, drops: 0, scoops: 0,
    message: '', messageUntil: 0, villageSafe: true,
  };
}

function say(mission, text, time, holdSeconds = 3.2) {
  mission.message = text;
  mission.messageUntil = time + holdSeconds;
}

/** Fires grow while they burn; a fire that grows too big scorches the village edge. */
export function updateFireSpread(world, mission, dt, difficulty, time) {
  for (const fire of world.fires) {
    if (fire.out) continue;
    fire.intensity = Math.min(1.6, fire.intensity + dt * 0.006 * difficulty.fireSpread);
    fire.size = Math.min(96, fire.size + dt * difficulty.fireSpread * 0.55);
    if (fire.id === 3 && fire.size > 82 && mission.villageSafe) {
      mission.villageSafe = false;
      mission.score = Math.max(0, mission.score - 400);
      say(mission, 'Api menyentuh tepi desa! Skor -400', time, 4);
    }
  }
}

/** Skimming the river fills the tank; the spray tells the pilot it is working. */
export function updateWaterScoop(plane, mission, dt, time) {
  plane.scoopSpray = Math.max(0, plane.scoopSpray - dt * 2);
  if (!isScoopingWater(plane) || plane.water >= 100) return false;
  const wasEmpty = plane.water < 5;
  plane.water = Math.min(100, plane.water + dt * 46);
  plane.scoopSpray = 1;
  plane.speed = Math.max(30, plane.speed - dt * 3.2); // scooping drags
  if (plane.water >= 100 && wasEmpty) {
    mission.scoops += 1;
    say(mission, 'Tangki penuh! Cari api, tekan SPASI untuk menjatuhkan air', time);
  }
  return true;
}

/**
 * Release the tank. The water lands a little ahead of the plane; a fire inside the
 * splash ellipse is doused, a near miss only weakens it.
 */
export function dropWaterOnFires(plane, world, mission, time) {
  if (plane.water < 18) {
    say(mission, 'Tangki hampir kosong — skim sungai dulu untuk mengisi air', time, 2.4);
    return { dropped: false, splashX: plane.x, splashZ: plane.z, doused: null };
  }
  const splashX = plane.x + Math.sin(plane.bank) * 26;
  const splashZ = plane.z + plane.speed * 1.35 + plane.alt * 0.55;
  const strength = plane.water / 100;
  plane.water = 0;
  mission.drops += 1;
  let doused = null;
  for (const fire of world.fires) {
    if (fire.out) continue;
    const dx = (fire.x - splashX) / (fire.size * 1.15);
    const dz = (fire.z - splashZ) / (fire.size * 1.7);
    const distance = Math.sqrt(dx * dx + dz * dz);
    if (distance < 1 && strength > 0.45) {
      fire.out = true;
      fire.intensity = 0;
      doused = fire;
      const points = 600 + Math.round(strength * 250);
      mission.score += points;
      say(mission, `Api ${fire.name} padam! +${points}`, time, 3.6);
    } else if (distance < 1.7) {
      fire.intensity = Math.max(0.25, fire.intensity - strength * 0.55);
      fire.size = Math.max(30, fire.size - strength * 22);
      mission.score += 120;
      say(mission, `Hampir! Api ${fire.name} melemah, isi air lagi`, time, 3);
    }
  }
  if (!doused && mission.messageUntil < time) {
    say(mission, 'Air jatuh di tanah kosong — bidik lebih awal, api di depan hidung', time, 2.6);
  }
  return { dropped: true, splashX, splashZ, doused };
}

/** A ring counts when the plane crosses its plane inside the hoop; bonus fuel keeps the sortie alive. */
export function updateRingThreading(plane, previousZ, world, mission, time) {
  let threaded = null;
  for (const ring of world.rings) {
    if (ring.threaded || previousZ >= ring.z || plane.z < ring.z) continue;
    const dx = plane.x - ring.x;
    const dy = plane.alt - ring.alt;
    if (Math.sqrt(dx * dx + dy * dy) < ring.radius) {
      ring.threaded = true;
      threaded = ring;
      mission.score += 350;
      plane.fuel += 9;
      say(mission, `Cincin ${ring.id} tembus! +350 · bahan bakar +9 dtk`, time, 3);
    } else if (Math.sqrt(dx * dx + dy * dy) < ring.radius * 1.8) {
      say(mission, 'Nyaris lewat cincin — jaga ketinggian di tengah hoop', time, 2.4);
    }
  }
  return threaded;
}

/** Judge a touchdown on the airstrip: gentle, slow and centred wins; anything else is judged honestly. */
export function judgeRunwayTouchdown(plane, world) {
  const centred = Math.abs(plane.x) < world.runway.halfWidth;
  const gentle = plane.verticalSpeed > -8.5;
  const slowEnough = plane.speed < 52;
  if (centred && gentle && slowEnough) return { landed: true, quality: plane.speed < 40 && plane.verticalSpeed > -5 ? 'mulus' : 'aman' };
  if (!centred) return { landed: false, reason: 'Mendarat di luar landasan — sejajarkan dengan garis tengah' };
  if (!gentle) return { landed: false, reason: 'Terlalu keras menghantam landasan — flare sebelum menyentuh' };
  return { landed: false, reason: 'Terlalu cepat saat menyentuh — kurangi throttle di final' };
}

export function countFiresOut(world) {
  return world.fires.filter((fire) => fire.out).length;
}

export function countRingsThreaded(world) {
  return world.rings.filter((ring) => ring.threaded).length;
}

/** The next thing worth flying to: nearest burning fire ahead, then a ring, then the airstrip. */
export function nextObjective(plane, world) {
  const fire = world.fires.find((f) => !f.out && f.z > plane.z - 260);
  const ring = world.rings.find((r) => !r.threaded && r.z > plane.z + 40);
  const candidates = [];
  if (fire) candidates.push({ kind: 'fire', label: `Padamkan api ${fire.name}`, x: fire.x, z: fire.z, alt: 70 });
  if (ring) candidates.push({ kind: 'ring', label: `Tembus cincin ${ring.id}`, x: ring.x, z: ring.z, alt: ring.alt });
  candidates.push({ kind: 'runway', label: 'Mendarat di landasan', x: 0, z: world.runway.zStart + 320, alt: 30 });
  candidates.sort((a, b) => a.z - b.z);
  const target = candidates[0];
  return { ...target, distance: Math.max(0, Math.round(target.z - plane.z)) };
}

/** Final score and 1–3 stars from fires, rings, hull, fuel and a clean touchdown. */
export function finalScoreAndStars(plane, world, mission, landedQuality) {
  const fires = countFiresOut(world);
  const rings = countRingsThreaded(world);
  let total = mission.score + fires * 150 + rings * 80;
  total += Math.round(plane.hull * 4) + Math.round(Math.min(plane.fuel, 120) * 2);
  if (landedQuality === 'mulus') total += 500;
  else if (landedQuality === 'aman') total += 250;
  const stars = fires >= 5 && rings >= 4 && plane.hull > 55 ? 3 : fires >= 3 || rings >= 3 ? 2 : 1;
  return { total, stars, fires, rings };
}
