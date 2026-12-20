// Sayap Pagi world: the seeded dawn valley — river, pine forest, village, fires, rings, airstrip.
// Everything is generated from one fixed seed so every sortie (and every screenshot) is reproducible.

export const VALLEY_LENGTH = 11400; // metres from takeoff point to the far end of the valley
export const RUNWAY = { zStart: 10100, zEnd: 10900, halfWidth: 34, heading: 0 };

export const DIFFICULTIES = {
  santai: { key: 'santai', label: 'Santai', wind: 2, fuelSeconds: 310, fireSpread: 0.35, gust: 0.4 },
  normal: { key: 'normal', label: 'Normal', wind: 6, fuelSeconds: 262, fireSpread: 0.7, gust: 1 },
  badai: { key: 'badai', label: 'Badai', wind: 13, fuelSeconds: 224, fireSpread: 1.25, gust: 2.1 },
};

/** Small deterministic PRNG (mulberry32) so the valley is identical on every load. */
export function seededRandom(seed) {
  let a = seed >>> 0;
  return function nextRandom() {
    a |= 0; a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** The river winds down the valley floor; its centre line is a smooth sum of sines. */
export function riverCenterAt(z) {
  return Math.sin(z * 0.00085) * 210 + Math.sin(z * 0.0021 + 1.7) * 85;
}

export function riverHalfWidthAt(z) {
  return 40 + Math.sin(z * 0.0016 + 0.6) * 9;
}

/** Valley walls rise steeply beyond |x| = 620; the floor itself is gentle meadow. */
export function terrainHeightAt(x, z) {
  const wall = Math.max(0, Math.abs(x) - 620);
  const ridge = wall * wall * 0.004 + wall * 0.55;
  const meadow = Math.max(0, Math.abs(x) - 420) * 0.05 + Math.sin(z * 0.004 + x * 0.01) * 1.5;
  return ridge + meadow;
}

function scatterPineForest(rand) {
  const trees = [];
  for (let i = 0; i < 1050; i += 1) {
    const z = 120 + rand() * (VALLEY_LENGTH - 240);
    const side = rand() < 0.5 ? -1 : 1;
    const x = side * (90 + Math.pow(rand(), 0.72) * 760);
    if (Math.abs(x - riverCenterAt(z)) < 78) continue; // keep the river clear for scooping
    if (z > RUNWAY.zStart - 260 && z < RUNWAY.zEnd + 160 && Math.abs(x) < 150) continue;
    if (z > 5450 && z < 6550 && x > 210 && x < 560) continue; // village clearing
    trees.push({ x, z, height: 17 + rand() * 17, tone: rand(), lean: (rand() - 0.5) * 0.08 });
  }
  return trees.sort((a, b) => a.z - b.z);
}

function buildVillageHouses(rand) {
  const houses = [];
  const roofColors = ['#a8442c', '#8c5a33', '#6e4a3a', '#b0522f', '#7a3b2e'];
  for (let i = 0; i < 34; i += 1) {
    const row = Math.floor(i / 9);
    houses.push({
      x: 262 + (i % 9) * 34 + rand() * 14,
      z: 5620 + row * 190 + rand() * 90,
      width: 20 + rand() * 9,
      height: 11 + rand() * 6,
      roof: roofColors[i % roofColors.length],
      lit: rand() > 0.35,
    });
  }
  // A few farmhouses on the west bank too.
  for (let i = 0; i < 9; i += 1) {
    houses.push({
      x: -330 - rand() * 130,
      z: 2100 + i * 820 + rand() * 240,
      width: 19 + rand() * 8,
      height: 10 + rand() * 5,
      roof: roofColors[(i + 2) % roofColors.length],
      lit: rand() > 0.4,
    });
  }
  return houses.sort((a, b) => a.z - b.z);
}

function placeWildfires() {
  // Five fire spots: meadow, pine stand, village edge (the scary one), ridge foot, far meadow.
  return [
    { id: 1, x: -255, z: 1850, size: 46, intensity: 0.75, out: false, name: 'Padang Barat' },
    { id: 2, x: 335, z: 3450, size: 52, intensity: 0.85, out: false, name: 'Hutan Pinus' },
    { id: 3, x: 205, z: 5250, size: 50, intensity: 0.9, out: false, name: 'Tepi Desa' },
    { id: 4, x: -385, z: 7050, size: 58, intensity: 1, out: false, name: 'Kaki Bukit' },
    { id: 5, x: 265, z: 8650, size: 54, intensity: 0.95, out: false, name: 'Padang Jauh' },
  ];
}

function placeTargetRings() {
  return [
    { id: 1, x: -60, z: 1250, alt: 128, radius: 46, threaded: false },
    { id: 2, x: 190, z: 2680, alt: 96, radius: 42, threaded: false },
    { id: 3, x: -215, z: 4380, alt: 158, radius: 44, threaded: false },
    { id: 4, x: 120, z: 6180, alt: 112, radius: 40, threaded: false },
    { id: 5, x: -150, z: 7880, alt: 172, radius: 42, threaded: false },
    { id: 6, x: 30, z: 9450, alt: 104, radius: 44, threaded: false },
  ];
}

function scatterMistBands(rand) {
  const bands = [];
  for (let i = 0; i < 26; i += 1) {
    bands.push({
      x: (rand() - 0.5) * 900,
      z: 500 + i * 430 + rand() * 220,
      alt: 26 + rand() * 70,
      width: 260 + rand() * 420,
      alpha: 0.10 + rand() * 0.16,
    });
  }
  return bands;
}

function scatterFieldPatches(rand) {
  const patches = [];
  const tones = ['#7fae4e', '#93b957', '#6d9c46', '#a8bd5e', '#86a84f'];
  for (let i = 0; i < 90; i += 1) {
    const z = 200 + rand() * (VALLEY_LENGTH - 400);
    const x = (rand() - 0.5) * 980;
    if (Math.abs(x - riverCenterAt(z)) < 95) continue;
    patches.push({ x, z, width: 90 + rand() * 170, depth: 120 + rand() * 220, tone: tones[i % tones.length] });
  }
  return patches.sort((a, b) => a.z - b.z);
}

/** Build the whole valley once per sortie; fires and rings reset, scenery stays seeded. */
export function createValleyWorld() {
  const rand = seededRandom(20261220);
  return {
    trees: scatterPineForest(rand),
    houses: buildVillageHouses(rand),
    fires: placeWildfires(),
    rings: placeTargetRings(),
    mist: scatterMistBands(rand),
    fields: scatterFieldPatches(rand),
    runway: { ...RUNWAY },
  };
}
