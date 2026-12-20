// Sayap Pagi screenshot staging behind ?shot=title|flight|drop|landing.
// Each scene sets the real plane, world and mission state to a fixed moment of a sortie and
// freezes physics there, so the frame is a true render of the game's own code, reproducible
// from the seeded valley. Pressing Enter / clicking Start unfreezes into a normal game.

function markProgress(world, firesOut, ringsThreaded) {
  world.fires.forEach((fire, i) => {
    fire.out = i < firesOut;
    if (fire.out) fire.intensity = 0;
  });
  world.rings.forEach((ring, i) => { ring.threaded = i < ringsThreaded; });
}

function waterCurtainParticles(plane, fire) {
  const particles = [];
  for (let i = 0; i < 130; i += 1) {
    const t = (i % 26) / 26;
    const spread = ((i * 53) % 100) / 100 - 0.5;
    particles.push({
      kind: 'water',
      x: plane.x + spread * 40 + (fire.x - plane.x) * t * 0.94,
      alt: Math.max(3, plane.alt - 12 - t * (plane.alt - 14) + Math.sin(i * 2.7) * 3),
      z: plane.z + 72 + t * (fire.z - plane.z - 96),
      vx: 0, valt: -18, vz: plane.speed * 0.4,
      life: 1.4, maxLife: 1.4, size: 1.5 + (i % 5) * 0.55,
    });
  }
  for (let i = 0; i < 42; i += 1) {
    particles.push({
      kind: 'spray',
      x: fire.x + (((i * 41) % 100) / 100 - 0.5) * fire.size * 1.7,
      alt: 4 + (i % 7) * 2.4,
      z: fire.z + (((i * 29) % 100) / 100 - 0.5) * fire.size * 1.5,
      vx: 0, valt: 6, vz: 0, life: 1.1, maxLife: 1.1, size: 2 + (i % 4),
    });
  }
  return particles;
}

/** Stage `name` on the shared state object; returns true when a scene was staged. */
export function stageShotScene(name, state) {
  const { plane, world, mission } = state;
  state.particles = [];
  state.staged = true;
  state.paused = false;
  state.result = null;
  state.time = 14.35;

  if (name === 'title') {
    Object.assign(plane, { x: 120, alt: 152, z: 620, speed: 58, throttle: 0.7, pitch: 0.06, bank: -0.14, heading: 354, fuel: 240, hull: 100, water: 65, stalled: false, windNow: 3, scoopSpray: 0 });
    markProgress(world, 0, 0);
    mission.score = 0; mission.elapsed = 0; mission.message = '';
    state.screen = 'title';
    return true;
  }
  if (name === 'flight' || name === 'ring') {
    // Cover shot: chase view, ring 1 dead ahead over the river, tank full, instruments lit.
    const ring = world.rings[0];
    Object.assign(plane, { x: ring.x - 14, alt: ring.alt + 4, z: ring.z - 285, speed: 59, throttle: 0.72, pitch: 0.05, bank: 0.16, heading: 6, fuel: 228, hull: 96, water: 100, stalled: false, windNow: 4, scoopSpray: 0 });
    markProgress(world, 0, 0);
    mission.score = 0; mission.elapsed = 38;
    mission.message = 'Tangki penuh! Tembus cincin emas di depan';
    mission.messageUntil = state.time + 60;
    state.screen = 'flying';
    return true;
  }
  if (name === 'drop') {
    // Water curtain falling onto the village-edge fire, two fires already out.
    const fire = world.fires[2];
    Object.assign(plane, { x: fire.x - 195, alt: 98, z: fire.z - 540, speed: 54, throttle: 0.62, pitch: -0.04, bank: -0.1, heading: 356, fuel: 164, hull: 88, water: 0, stalled: false, windNow: 5, scoopSpray: 0 });
    markProgress(world, 2, 3);
    mission.score = 3350; mission.elapsed = 132; mission.drops = 3; mission.scoops = 3;
    mission.message = 'Air dilepas di atas api Tepi Desa!';
    mission.messageUntil = state.time + 60;
    state.particles = waterCurtainParticles(plane, fire);
    state.screen = 'flying';
    return true;
  }
  if (name === 'landing') {
    // Final approach: airstrip ahead with edge lights, slow and descending gently.
    Object.assign(plane, { x: -9, alt: 39, z: world.runway.zStart - 385, speed: 39, throttle: 0.34, pitch: -0.16, bank: 0.03, heading: 1, fuel: 58, hull: 82, water: 12, stalled: false, windNow: 2, scoopSpray: 0 });
    markProgress(world, 5, 6);
    mission.score = 7240; mission.elapsed = 238; mission.drops = 6; mission.scoops = 6;
    mission.message = 'Final approach — kurangi throttle, flare di atas garis kuning';
    mission.messageUntil = state.time + 60;
    state.screen = 'flying';
    return true;
  }
  state.staged = false;
  return false;
}
