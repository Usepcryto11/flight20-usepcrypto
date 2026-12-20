// Sayap Pagi renderer: a rich 2.5D chase view over the dawn valley — layered parallax ridges,
// winding river, pine forest, village rooftops, mist bands, wildfires, golden rings, the airstrip,
// and the water-bomber seaplane in frame with banking, pitch and a spinning prop. Canvas 2D only.

import { riverCenterAt, riverHalfWidthAt, terrainHeightAt } from './world.js';

export const VIEW = { width: 1280, height: 800, focal: 760 };

function mixColor(hexA, hexB, t) {
  const a = [1, 3, 5].map((i) => parseInt(hexA.slice(i, i + 2), 16));
  const b = [1, 3, 5].map((i) => parseInt(hexB.slice(i, i + 2), 16));
  const mixed = a.map((v, i) => Math.round(v + (b[i] - v) * t));
  return `rgb(${mixed[0]},${mixed[1]},${mixed[2]})`;
}

function fogged(hex, dz) {
  return mixColor(hex, '#e8d9bd', Math.min(0.78, Math.max(0, (dz - 500) / 2400)));
}

/** Camera projection: world metres (x, alt, z) to screen pixels for the chase view. */
export function makeProjector(plane) {
  const horizon = 322 - plane.pitch * 78 - Math.max(0, plane.alt - 190) * 0.12;
  const centreX = VIEW.width / 2 - plane.bank * 34;
  return {
    horizon,
    centreX,
    project(x, alt, z) {
      const dz = z - plane.z;
      if (dz < 14 || dz > 2600) return null;
      const scale = VIEW.focal / dz;
      return {
        x: centreX + (x - plane.x) * scale,
        y: horizon + (plane.alt - alt) * scale * 1.32,
        scale,
        dz,
      };
    },
    projectClamped(x, alt, z) {
      const dz = Math.max(18, z - plane.z);
      const scale = VIEW.focal / dz;
      return {
        x: centreX + (x - plane.x) * scale,
        y: horizon + (plane.alt - alt) * scale * 1.32,
        scale,
        dz,
      };
    },
  };
}

function drawDawnSky(ctx, plane, time) {
  const sky = ctx.createLinearGradient(0, 0, 0, 470);
  sky.addColorStop(0, '#2e4a6b');
  sky.addColorStop(0.38, '#7d86a8');
  sky.addColorStop(0.66, '#e8a56b');
  sky.addColorStop(0.88, '#f9cf8a');
  sky.addColorStop(1, '#f7e3b0');
  ctx.fillStyle = sky;
  ctx.fillRect(0, 0, VIEW.width, VIEW.height);

  // Rising sun low over the far end of the valley, with a soft halo.
  const sunX = 872 - plane.x * 0.05;
  const sunY = 292 - Math.max(0, plane.alt - 120) * 0.1;
  const halo = ctx.createRadialGradient(sunX, sunY, 8, sunX, sunY, 230);
  halo.addColorStop(0, 'rgba(255,236,180,0.95)');
  halo.addColorStop(0.25, 'rgba(255,205,130,0.45)');
  halo.addColorStop(1, 'rgba(255,190,120,0)');
  ctx.fillStyle = halo;
  ctx.fillRect(sunX - 240, sunY - 240, 480, 480);
  ctx.fillStyle = '#fff3c4';
  ctx.beginPath(); ctx.arc(sunX, sunY, 34, 0, Math.PI * 2); ctx.fill();

  // Thin dawn clouds drifting slowly: soft clustered puffs, lit pink from below.
  for (let i = 0; i < 7; i += 1) {
    const cx = ((i * 263 + time * 4 - plane.z * 0.012) % 1500) - 110;
    const cy = 52 + i * 34;
    ctx.fillStyle = 'rgba(255,214,190,0.34)';
    for (let puff = 0; puff < 4; puff += 1) {
      ctx.beginPath();
      ctx.ellipse(cx + (puff - 1.5) * 52, cy + Math.sin(puff * 2.1 + i) * 5, 58 - puff * 6, 10 + (puff % 2) * 4, 0, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.fillStyle = 'rgba(255,240,220,0.30)';
    ctx.beginPath();
    ctx.ellipse(cx - 18, cy - 7, 66, 9, 0, 0, Math.PI * 2);
    ctx.fill();
  }
  // A few early birds.
  ctx.strokeStyle = 'rgba(40,52,66,0.75)';
  ctx.lineWidth = 2;
  for (let i = 0; i < 5; i += 1) {
    const bx = 240 + i * 64 + Math.sin(time * 0.7 + i) * 9;
    const by = 118 + (i % 3) * 22 + Math.cos(time * 1.3 + i * 2) * 4;
    const flap = Math.sin(time * 7 + i * 1.7) * 5;
    ctx.beginPath();
    ctx.moveTo(bx - 11, by + flap); ctx.quadraticCurveTo(bx, by - 5, bx + 1, by);
    ctx.quadraticCurveTo(bx + 3, by - 5, bx + 13, by + flap);
    ctx.stroke();
  }
}

function drawFarRidgeLayer(ctx, plane, baseY, amp, color, parallax, seedPhase) {
  ctx.fillStyle = color;
  ctx.beginPath();
  ctx.moveTo(-40, baseY + 190);
  for (let sx = -40; sx <= VIEW.width + 40; sx += 46) {
    const worldish = (sx + plane.x * parallax + plane.z * parallax * 0.22) * 0.011 + seedPhase;
    const peak = Math.abs(Math.sin(worldish)) * amp + Math.sin(worldish * 2.7) * amp * 0.32;
    ctx.lineTo(sx, baseY - peak);
  }
  ctx.lineTo(VIEW.width + 40, baseY + 190);
  ctx.closePath();
  ctx.fill();
  // Snow-kissed crests catching first light.
  ctx.fillStyle = 'rgba(255,240,214,0.35)';
  for (let sx = 30; sx <= VIEW.width; sx += 184) {
    const worldish = (sx + plane.x * parallax + plane.z * parallax * 0.22) * 0.011 + seedPhase;
    const peak = Math.abs(Math.sin(worldish)) * amp + Math.sin(worldish * 2.7) * amp * 0.32;
    ctx.beginPath();
    ctx.moveTo(sx - 17, baseY - peak + 15);
    ctx.lineTo(sx + 4, baseY - peak - 2);
    ctx.lineTo(sx + 24, baseY - peak + 16);
    ctx.closePath(); ctx.fill();
  }
}

const SEGMENT_DZ = [24, 38, 58, 86, 124, 176, 246, 340, 462, 620, 824, 1090, 1430, 1860, 2380];

function quad(ctx, a, b, c, d, fill) {
  ctx.fillStyle = fill;
  ctx.beginPath();
  ctx.moveTo(a.x, a.y); ctx.lineTo(b.x, b.y); ctx.lineTo(c.x, c.y); ctx.lineTo(d.x, d.y);
  ctx.closePath(); ctx.fill();
}

function drawValleyFloorAndWalls(ctx, plane, projector) {
  const meadowTones = ['#6f9e47', '#7cab4e', '#679544', '#83b356'];
  for (let i = SEGMENT_DZ.length - 2; i >= 0; i -= 1) {
    const dzNear = SEGMENT_DZ[i];
    const dzFar = SEGMENT_DZ[i + 1];
    const zNear = plane.z + dzNear;
    const zFar = plane.z + dzFar;
    const p = (x, alt, z) => projector.projectClamped(x, alt, z);

    // Valley walls: forested ridges rising on both sides.
    for (const side of [-1, 1]) {
      const innerNear = 600 + Math.sin(zNear * 0.0016 + side) * 70;
      const innerFar = 600 + Math.sin(zFar * 0.0016 + side) * 70;
      quad(ctx,
        p(side * innerFar, terrainHeightAt(side * innerFar, zFar), zFar),
        p(side * 1500, 430 + Math.sin(zFar * 0.0011 + side * 2) * 90, zFar),
        p(side * 1500, 430 + Math.sin(zNear * 0.0011 + side * 2) * 90, zNear),
        p(side * innerNear, terrainHeightAt(side * innerNear, zNear), zNear),
        fogged(side < 0 ? '#3d6547' : '#466e4b', dzFar));
    }
    // Meadow floor in alternating mown bands.
    quad(ctx, p(-980, 0, zFar), p(980, 0, zFar), p(980, 0, zNear), p(-980, 0, zNear),
      fogged(meadowTones[Math.abs(Math.floor(zFar / 240)) % meadowTones.length], dzFar));
    // Dirt road along the east bank.
    const roadFar = riverCenterAt(zFar) + 112;
    const roadNear = riverCenterAt(zNear) + 112;
    quad(ctx, p(roadFar - 9, 0.4, zFar), p(roadFar + 9, 0.4, zFar), p(roadNear + 9, 0.4, zNear), p(roadNear - 9, 0.4, zNear),
      fogged('#b99a68', dzFar));
    // The river: dawn-blue water with a lighter current line.
    const cFar = riverCenterAt(zFar); const cNear = riverCenterAt(zNear);
    const wFar = riverHalfWidthAt(zFar); const wNear = riverHalfWidthAt(zNear);
    quad(ctx, p(cFar - wFar, 0.6, zFar), p(cFar + wFar, 0.6, zFar), p(cNear + wNear, 0.6, zNear), p(cNear - wNear, 0.6, zNear),
      fogged('#4d8fb8', dzFar));
    quad(ctx, p(cFar - wFar * 0.34, 0.8, zFar), p(cFar + wFar * 0.1, 0.8, zFar), p(cNear + wNear * 0.1, 0.8, zNear), p(cNear - wNear * 0.34, 0.8, zNear),
      fogged('#8fc3dd', dzFar));
  }
}

function drawFieldPatches(ctx, plane, world, projector) {
  for (let i = world.fields.length - 1; i >= 0; i -= 1) {
    const field = world.fields[i];
    const dz = field.z - plane.z;
    if (dz < 20 || dz > 1900) continue;
    const p = (x, z) => projector.projectClamped(x, 0.3, z);
    quad(ctx,
      p(field.x - field.width / 2, field.z + field.depth / 2),
      p(field.x + field.width / 2, field.z + field.depth / 2),
      p(field.x + field.width / 2, field.z - field.depth / 2),
      p(field.x - field.width / 2, field.z - field.depth / 2),
      fogged(field.tone, dz));
  }
}

function drawMistBands(ctx, plane, world, projector) {
  for (const band of world.mist) {
    const point = projector.project(band.x, band.alt, band.z);
    if (!point || point.dz > 2100) continue;
    ctx.fillStyle = `rgba(248,240,224,${band.alpha})`;
    ctx.beginPath();
    ctx.ellipse(point.x, point.y, band.width * point.scale * 0.5, Math.max(5, 15 * point.scale), 0, 0, Math.PI * 2);
    ctx.fill();
  }
}

function drawPineTree(ctx, point, tree) {
  const h = tree.height * point.scale * 1.18;
  if (h < 3) return;
  const w = h * 0.42;
  ctx.fillStyle = fogged('#5a4230', point.dz);
  ctx.fillRect(point.x - Math.max(1, w * 0.06), point.y - h * 0.16, Math.max(2, w * 0.12), h * 0.18);
  const greens = ['#2e5d3a', '#386b40', '#2a5436', '#41754a'];
  ctx.fillStyle = fogged(greens[Math.floor(tree.tone * greens.length) % greens.length], point.dz);
  for (let tier = 0; tier < 3; tier += 1) {
    const tierW = w * (1 - tier * 0.27);
    const baseY = point.y - h * (0.1 + tier * 0.27);
    const tipY = point.y - h * (0.52 + tier * 0.26);
    ctx.beginPath();
    ctx.moveTo(point.x - tierW / 2 + tree.lean * h, baseY);
    ctx.lineTo(point.x + tree.lean * h, tipY);
    ctx.lineTo(point.x + tierW / 2 + tree.lean * h, baseY);
    ctx.closePath(); ctx.fill();
  }
  // First light on the east side of the crown.
  ctx.fillStyle = 'rgba(255,205,130,0.28)';
  ctx.beginPath();
  ctx.moveTo(point.x + tree.lean * h, point.y - h);
  ctx.lineTo(point.x + w * 0.24, point.y - h * 0.42);
  ctx.lineTo(point.x + tree.lean * h, point.y - h * 0.42);
  ctx.closePath(); ctx.fill();
}

function drawVillageHouse(ctx, point, house) {
  const w = house.width * point.scale;
  const h = house.height * point.scale * 1.25;
  if (w < 3) return;
  ctx.fillStyle = fogged('#e8dcc4', point.dz);
  ctx.fillRect(point.x - w / 2, point.y - h, w, h);
  ctx.fillStyle = fogged(house.roof, point.dz);
  ctx.beginPath();
  ctx.moveTo(point.x - w * 0.62, point.y - h);
  ctx.lineTo(point.x, point.y - h * 1.62);
  ctx.lineTo(point.x + w * 0.62, point.y - h);
  ctx.closePath(); ctx.fill();
  if (house.lit && w > 12) {
    ctx.fillStyle = '#ffd977';
    ctx.fillRect(point.x - w * 0.28, point.y - h * 0.66, w * 0.18, h * 0.3);
    ctx.fillRect(point.x + w * 0.12, point.y - h * 0.66, w * 0.18, h * 0.3);
  }
}

function drawWildfire(ctx, point, fire, time) {
  const r = fire.size * point.scale;
  if (r < 2) return;
  // Scorched earth and a warm glow.
  ctx.fillStyle = 'rgba(46,34,26,0.85)';
  ctx.beginPath(); ctx.ellipse(point.x, point.y, r * 1.05, r * 0.3, 0, 0, Math.PI * 2); ctx.fill();
  if (fire.out) {
    ctx.fillStyle = 'rgba(190,190,190,0.35)';
    for (let i = 0; i < 4; i += 1) {
      ctx.beginPath();
      ctx.ellipse(point.x + Math.sin(time + i * 2.1) * r * 0.2, point.y - r * (0.35 + i * 0.34), r * (0.32 + i * 0.1), r * 0.16, 0, 0, Math.PI * 2);
      ctx.fill();
    }
    return;
  }
  const glow = ctx.createRadialGradient(point.x, point.y - r * 0.4, 2, point.x, point.y - r * 0.4, r * 1.7);
  glow.addColorStop(0, 'rgba(255,150,50,0.5)');
  glow.addColorStop(1, 'rgba(255,110,30,0)');
  ctx.fillStyle = glow;
  ctx.fillRect(point.x - r * 1.7, point.y - r * 2.1, r * 3.4, r * 3.4);
  // Layered flame tongues, flickering.
  const flameColors = ['#d9481f', '#f07a24', '#f9a83b', '#ffd35c'];
  for (let layer = 0; layer < 4; layer += 1) {
    ctx.fillStyle = flameColors[layer];
    const tongues = 7 - layer;
    for (let i = 0; i < tongues; i += 1) {
      const fx = point.x + (i / Math.max(1, tongues - 1) - 0.5) * r * (1.5 - layer * 0.3);
      const flicker = 0.82 + 0.3 * Math.sin(time * 11 + i * 2.4 + layer * 1.9 + fire.id);
      const fh = r * (1.25 - layer * 0.2) * flicker * fire.intensity;
      const fw = r * (0.34 - layer * 0.05);
      ctx.beginPath();
      ctx.moveTo(fx - fw / 2, point.y);
      ctx.quadraticCurveTo(fx - fw * 0.42, point.y - fh * 0.55, fx + Math.sin(time * 6 + i) * fw * 0.3, point.y - fh);
      ctx.quadraticCurveTo(fx + fw * 0.42, point.y - fh * 0.55, fx + fw / 2, point.y);
      ctx.closePath(); ctx.fill();
    }
  }
  // Smoke column leaning with the dawn wind, kept translucent so the fire stays readable.
  for (let i = 0; i < 6; i += 1) {
    const rise = ((time * 0.24 + i / 6 + fire.id * 0.13) % 1);
    ctx.fillStyle = `rgba(70,64,62,${0.34 - rise * 0.16})`;
    ctx.beginPath();
    ctx.ellipse(point.x + rise * r * 0.95, point.y - r * (0.9 + rise * 2.1), r * (0.26 + rise * 0.42), r * (0.15 + rise * 0.22), 0, 0, Math.PI * 2);
    ctx.fill();
  }
  // Fire label so the pilot reads the target at a glance.
  if (point.dz < 1500) {
    ctx.font = `700 ${Math.max(12, Math.min(19, r * 0.34))}px "Segoe UI", sans-serif`;
    ctx.textAlign = 'center';
    ctx.fillStyle = 'rgba(30,16,8,0.72)';
    const label = `API · ${fire.name}`;
    const tw = ctx.measureText(label).width;
    ctx.fillRect(point.x - tw / 2 - 8, point.y - r * 2.05 - 22, tw + 16, 24);
    ctx.fillStyle = '#ffd9a0';
    ctx.fillText(label, point.x, point.y - r * 2.05 - 5);
  }
}

function drawTargetRing(ctx, point, ring, time) {
  const r = ring.radius * point.scale;
  if (r < 3) return;
  const pulse = 1 + Math.sin(time * 3.2 + ring.id) * 0.025;
  ctx.save();
  ctx.shadowColor = ring.threaded ? 'rgba(120,230,160,0.9)' : 'rgba(255,190,60,0.95)';
  ctx.shadowBlur = Math.min(34, r * 0.35);
  ctx.strokeStyle = ring.threaded ? '#7fe6a8' : '#ffc93c';
  ctx.lineWidth = Math.max(2.5, r * 0.085);
  ctx.beginPath(); ctx.ellipse(point.x, point.y, r * pulse, r * 0.94 * pulse, 0, 0, Math.PI * 2); ctx.stroke();
  ctx.shadowBlur = 0;
  ctx.strokeStyle = 'rgba(255,246,214,0.9)';
  ctx.lineWidth = Math.max(1.2, r * 0.03);
  ctx.beginPath(); ctx.ellipse(point.x, point.y, r * 0.9, r * 0.845, 0, 0, Math.PI * 2); ctx.stroke();
  // Corner lights on the hoop.
  ctx.fillStyle = ring.threaded ? '#b8ffd2' : '#ffe9a8';
  for (let i = 0; i < 8; i += 1) {
    const a = (i / 8) * Math.PI * 2 + time * 0.7;
    ctx.beginPath();
    ctx.arc(point.x + Math.cos(a) * r, point.y + Math.sin(a) * r * 0.94, Math.max(1.6, r * 0.045), 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();
  if (point.dz < 1400 && !ring.threaded) {
    ctx.font = '700 14px "Segoe UI", sans-serif';
    ctx.textAlign = 'center';
    ctx.fillStyle = 'rgba(40,26,4,0.7)';
    ctx.fillRect(point.x - 52, point.y - r - 30, 104, 22);
    ctx.fillStyle = '#ffe9a8';
    ctx.fillText(`CINCIN ${ring.id}`, point.x, point.y - r - 15);
  }
}

function drawAirstrip(ctx, plane, world, projector, time) {
  const rw = world.runway;
  const p = (x, z) => projector.projectClamped(x, 0.5, z);
  // Apron grass clearing, then asphalt.
  quad(ctx, p(-86, rw.zEnd + 60), p(86, rw.zEnd + 60), p(86, rw.zStart - 90), p(-86, rw.zStart - 90), fogged('#8fae57', rw.zStart - plane.z));
  quad(ctx, p(-rw.halfWidth, rw.zEnd), p(rw.halfWidth, rw.zEnd), p(rw.halfWidth, rw.zStart), p(-rw.halfWidth, rw.zStart), fogged('#4a4f55', rw.zStart - plane.z));
  // Threshold piano keys.
  ctx.fillStyle = '#f4f1e6';
  for (let i = -2; i <= 2; i += 1) {
    quad(ctx, p(i * 12 - 3.4, rw.zStart + 74), p(i * 12 + 3.4, rw.zStart + 74), p(i * 12 + 3.4, rw.zStart + 14), p(i * 12 - 3.4, rw.zStart + 14), '#f4f1e6');
  }
  // Centreline dashes and touchdown zone marks.
  for (let z = rw.zStart + 110; z < rw.zEnd - 60; z += 92) {
    quad(ctx, p(-1.7, z + 42), p(1.7, z + 42), p(1.7, z), p(-1.7, z), '#f7f3df');
  }
  ctx.fillStyle = '#ffd35c';
  quad(ctx, p(-16, rw.zStart + 205), p(-7, rw.zStart + 205), p(-7, rw.zStart + 150), p(-16, rw.zStart + 150), '#ffd35c');
  quad(ctx, p(7, rw.zStart + 205), p(16, rw.zStart + 205), p(16, rw.zStart + 150), p(7, rw.zStart + 150), '#ffd35c');
  // Edge lights, lit for dawn.
  for (let z = rw.zStart; z <= rw.zEnd; z += 100) {
    for (const side of [-1, 1]) {
      const light = projector.project(side * (rw.halfWidth + 5), 1.6, z);
      if (!light) continue;
      ctx.fillStyle = Math.sin(time * 2.4 + z * 0.05) > -0.2 ? '#ffe9a8' : '#c9a94e';
      ctx.beginPath(); ctx.arc(light.x, light.y, Math.max(1.6, light.scale * 1.5), 0, Math.PI * 2); ctx.fill();
    }
  }
  // Windswept sign + small hangar beside the strip.
  const sign = projector.project(64, 7, rw.zStart + 40);
  if (sign && sign.dz < 1600) {
    ctx.fillStyle = '#274b63';
    const w = Math.max(46, sign.scale * 44);
    ctx.fillRect(sign.x - w / 2, sign.y - w * 0.3, w, w * 0.3);
    ctx.fillStyle = '#f7e9c8';
    ctx.font = `700 ${Math.max(10, w * 0.16)}px "Segoe UI", sans-serif`;
    ctx.textAlign = 'center';
    ctx.fillText('LEMBAH PAGI', sign.x, sign.y - w * 0.1);
  }
  const hangar = projector.project(-118, 0, rw.zStart + 300);
  if (hangar && hangar.dz < 1800) {
    const w = 58 * hangar.scale; const h = 24 * hangar.scale;
    ctx.fillStyle = fogged('#7d8b94', hangar.dz);
    ctx.fillRect(hangar.x - w / 2, hangar.y - h, w, h);
    ctx.fillStyle = fogged('#a8442c', hangar.dz);
    ctx.beginPath();
    ctx.moveTo(hangar.x - w * 0.58, hangar.y - h);
    ctx.lineTo(hangar.x, hangar.y - h * 1.55);
    ctx.lineTo(hangar.x + w * 0.58, hangar.y - h);
    ctx.closePath(); ctx.fill();
  }
}

function drawWorldObjects(ctx, plane, world, projector, time) {
  const drawables = [];
  for (const tree of world.trees) {
    const dz = tree.z - plane.z;
    if (dz > 16 && dz < 2350) drawables.push({ dz, kind: 'tree', item: tree });
  }
  for (const house of world.houses) {
    const dz = house.z - plane.z;
    if (dz > 16 && dz < 2350) drawables.push({ dz, kind: 'house', item: house });
  }
  for (const fire of world.fires) {
    const dz = fire.z - plane.z;
    if (dz > -80 && dz < 2500) drawables.push({ dz: Math.max(30, dz), kind: 'fire', item: fire });
  }
  for (const ring of world.rings) {
    const dz = ring.z - plane.z;
    if (dz > 16 && dz < 2500) drawables.push({ dz, kind: 'ring', item: ring });
  }
  const runwayDz = world.runway.zStart - plane.z;
  if (runwayDz > -900 && runwayDz < 2500) drawables.push({ dz: Math.max(24, runwayDz), kind: 'runway', item: world.runway });

  drawables.sort((a, b) => b.dz - a.dz);
  for (const drawable of drawables) {
    const item = drawable.item;
    if (drawable.kind === 'runway') { drawAirstrip(ctx, plane, world, projector, time); continue; }
    const alt = drawable.kind === 'ring' ? item.alt : 0;
    const point = projector.project(item.x, alt, item.z);
    if (!point) continue;
    if (point.x < -260 || point.x > VIEW.width + 260) continue;
    if (drawable.kind === 'tree') drawPineTree(ctx, point, item);
    else if (drawable.kind === 'house') drawVillageHouse(ctx, point, item);
    else if (drawable.kind === 'fire') drawWildfire(ctx, point, item, time);
    else if (drawable.kind === 'ring') drawTargetRing(ctx, point, item, time);
  }
}

function drawParticles(ctx, plane, projector, particles) {
  for (const particle of particles) {
    const point = projector.project(particle.x, particle.alt, particle.z);
    if (!point) continue;
    const alpha = Math.max(0, Math.min(1, particle.life / particle.maxLife));
    const radius = Math.min(10, Math.max(1.2, particle.size * point.scale));
    if (particle.kind === 'water') ctx.fillStyle = `rgba(120,200,245,${0.75 * alpha})`;
    else if (particle.kind === 'spray') ctx.fillStyle = `rgba(245,252,255,${0.8 * alpha})`;
    else if (particle.kind === 'smoke') ctx.fillStyle = `rgba(80,76,74,${0.4 * alpha})`;
    else ctx.fillStyle = `rgba(255,190,90,${0.9 * alpha})`;
    ctx.beginPath(); ctx.arc(point.x, point.y, radius, 0, Math.PI * 2); ctx.fill();
  }
}

/** The water-bomber seaplane from a rear three-quarter chase view: big in frame, banking and pitching. */
export function drawSeaplane(ctx, plane, time) {
  const cx = VIEW.width / 2 - plane.bank * 26;
  const cy = 534 - plane.pitch * 34 + Math.sin(time * 2.1) * 2.2;
  // Soft shadow on the ground far below, ahead of the plane.
  ctx.fillStyle = 'rgba(30,50,30,0.28)';
  ctx.beginPath();
  ctx.ellipse(cx + plane.bank * 60, Math.min(760, cy + 92 + plane.alt * 0.35), 118, 15, 0, 0, Math.PI * 2);
  ctx.fill();

  ctx.save();
  ctx.translate(cx, cy);
  ctx.rotate(plane.bank * 0.82);
  const squash = 1 - Math.abs(plane.pitch) * 0.1;
  ctx.scale(1, squash);

  // Pontoons on struts, below the fuselage.
  ctx.strokeStyle = '#5b6670';
  ctx.lineWidth = 5;
  for (const side of [-1, 1]) {
    ctx.beginPath();
    ctx.moveTo(side * 26, 34); ctx.lineTo(side * 62, 78);
    ctx.moveTo(side * 8, 44); ctx.lineTo(side * 62, 78);
    ctx.stroke();
    const pontoon = ctx.createLinearGradient(0, 66, 0, 96);
    pontoon.addColorStop(0, '#f2e7cf'); pontoon.addColorStop(1, '#b9a888');
    ctx.fillStyle = pontoon;
    ctx.beginPath();
    ctx.ellipse(side * 66, 84, 17, 34, side * 0.1, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#c33d24';
    ctx.beginPath(); ctx.ellipse(side * 66, 58, 13, 12, 0, 0, Math.PI * 2); ctx.fill();
  }

  // Main wing: cream with red tips, slight dihedral, registration on the right panel.
  const wing = ctx.createLinearGradient(-215, 0, 215, 0);
  wing.addColorStop(0, '#c33d24'); wing.addColorStop(0.14, '#f6ecd4');
  wing.addColorStop(0.5, '#fdf6e0'); wing.addColorStop(0.86, '#f6ecd4'); wing.addColorStop(1, '#c33d24');
  ctx.fillStyle = wing;
  ctx.beginPath();
  ctx.moveTo(-218, -6);
  ctx.quadraticCurveTo(-120, -26, -34, -20);
  ctx.lineTo(34, -20);
  ctx.quadraticCurveTo(120, -26, 218, -6);
  ctx.quadraticCurveTo(224, 8, 206, 14);
  ctx.quadraticCurveTo(110, 2, 34, 8);
  ctx.lineTo(-34, 8);
  ctx.quadraticCurveTo(-110, 2, -206, 14);
  ctx.quadraticCurveTo(-224, 8, -218, -6);
  ctx.closePath(); ctx.fill();
  ctx.strokeStyle = 'rgba(90,70,50,0.45)';
  ctx.lineWidth = 2; ctx.stroke();
  ctx.fillStyle = '#274b63';
  ctx.font = '800 17px "Segoe UI", sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText('PK-PAGI', 128, 2);
  ctx.fillText('AIR', -128, 2);
  // Wing navigation lights: red left, green right, strobing.
  const strobe = Math.sin(time * 9) > 0.55;
  ctx.fillStyle = strobe ? '#ff5a4a' : '#a83226';
  ctx.beginPath(); ctx.arc(-214, 2, 6, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = strobe ? '#5aff8a' : '#2e9e57';
  ctx.beginPath(); ctx.arc(214, 2, 6, 0, Math.PI * 2); ctx.fill();

  // Fuselage tapering toward the nose (away from camera), belly tank doors underneath.
  const body = ctx.createLinearGradient(-42, 0, 42, 0);
  body.addColorStop(0, '#d9c9a8'); body.addColorStop(0.5, '#fdf6e0'); body.addColorStop(1, '#cdbb96');
  ctx.fillStyle = body;
  ctx.beginPath();
  ctx.moveTo(-40, 58);
  ctx.quadraticCurveTo(-46, -6, -27, -62);
  ctx.quadraticCurveTo(-14, -96, 0, -100);
  ctx.quadraticCurveTo(14, -96, 27, -62);
  ctx.quadraticCurveTo(46, -6, 40, 58);
  ctx.quadraticCurveTo(20, 76, 0, 76);
  ctx.quadraticCurveTo(-20, 76, -40, 58);
  ctx.closePath(); ctx.fill();
  ctx.strokeStyle = 'rgba(90,70,50,0.4)'; ctx.stroke();
  // Red cheatline and water-tank doors with a blue level stripe.
  ctx.fillStyle = '#c33d24';
  ctx.fillRect(-41, 18, 82, 11);
  ctx.fillStyle = '#8a97a3';
  ctx.fillRect(-24, 34, 48, 30);
  ctx.strokeStyle = '#5b6670'; ctx.lineWidth = 2;
  ctx.strokeRect(-24, 34, 48, 30);
  ctx.beginPath(); ctx.moveTo(0, 34); ctx.lineTo(0, 64); ctx.stroke();
  const waterLevel = Math.max(0, Math.min(1, plane.water / 100));
  if (waterLevel > 0) {
    ctx.fillStyle = 'rgba(70,160,220,0.85)';
    ctx.fillRect(-22, 64 - waterLevel * 28, 44, waterLevel * 28);
  }

  // Cockpit canopy with dawn glint and the pilot's helmet.
  const canopy = ctx.createLinearGradient(-24, -78, 24, -30);
  canopy.addColorStop(0, '#bfe0f2'); canopy.addColorStop(0.55, '#4d7fa3'); canopy.addColorStop(1, '#274b63');
  ctx.fillStyle = canopy;
  ctx.beginPath();
  ctx.ellipse(0, -52, 25, 34, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#f2c14e';
  ctx.beginPath(); ctx.arc(0, -46, 11, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = 'rgba(255,255,255,0.65)';
  ctx.beginPath(); ctx.ellipse(-9, -66, 7, 14, -0.5, 0, Math.PI * 2); ctx.fill();

  // Tailplane and fin closest to the camera, at the bottom of the frame.
  ctx.fillStyle = '#f6ecd4';
  ctx.beginPath();
  ctx.moveTo(-96, 66); ctx.quadraticCurveTo(0, 52, 96, 66);
  ctx.quadraticCurveTo(100, 80, 84, 84); ctx.quadraticCurveTo(0, 72, -84, 84);
  ctx.quadraticCurveTo(-100, 80, -96, 66);
  ctx.closePath(); ctx.fill(); ctx.stroke();
  ctx.fillStyle = '#c33d24';
  ctx.beginPath();
  ctx.moveTo(-7, 44); ctx.lineTo(0, 6); ctx.lineTo(9, 44); ctx.lineTo(7, 74); ctx.lineTo(-7, 74);
  ctx.closePath(); ctx.fill();
  ctx.fillStyle = '#fdf6e0';
  ctx.font = '800 13px "Segoe UI", sans-serif';
  ctx.fillText('PAGI', 0, 62);

  // Spinning prop: translucent disc and blurred blades at the nose.
  const propY = -104;
  ctx.fillStyle = 'rgba(240,240,240,0.16)';
  ctx.beginPath(); ctx.ellipse(0, propY, 74, 17, 0, 0, Math.PI * 2); ctx.fill();
  ctx.strokeStyle = 'rgba(60,60,66,0.55)';
  ctx.lineWidth = 7;
  for (let blade = 0; blade < 3; blade += 1) {
    const a = time * 42 + (blade / 3) * Math.PI * 2;
    ctx.beginPath();
    ctx.moveTo(0, propY);
    ctx.lineTo(Math.cos(a) * 72, propY + Math.sin(a) * 16);
    ctx.stroke();
  }
  ctx.fillStyle = '#37424c';
  ctx.beginPath(); ctx.ellipse(0, propY, 10, 8, 0, 0, Math.PI * 2); ctx.fill();

  // Scoop spray streaming off the pontoons while filling.
  if (plane.scoopSpray > 0.05) {
    ctx.fillStyle = `rgba(245,252,255,${0.75 * plane.scoopSpray})`;
    for (let i = 0; i < 26; i += 1) {
      const side = i % 2 === 0 ? -1 : 1;
      const spread = ((i * 37) % 40) / 40;
      ctx.beginPath();
      ctx.arc(side * (62 + spread * 46), 92 + spread * 34 + Math.sin(time * 17 + i) * 4, 2.5 + spread * 4.5, 0, Math.PI * 2);
      ctx.fill();
    }
  }
  ctx.restore();
}

/** Draw the whole 3D-ish scene (sky to seaplane); HUD and screens live in hud.js. */
export function drawValleyScene(ctx, plane, world, particles, time) {
  const projector = makeProjector(plane);
  drawDawnSky(ctx, plane, time);
  drawFarRidgeLayer(ctx, plane, projector.horizon + 26, 168, '#5d7396', 0.55, 2.2);
  drawFarRidgeLayer(ctx, plane, projector.horizon + 44, 118, '#49684f', 1.15, 5.6);
  drawValleyFloorAndWalls(ctx, plane, projector);
  drawFieldPatches(ctx, plane, world, projector);
  drawWorldObjects(ctx, plane, world, projector, time);
  drawMistBands(ctx, plane, world, projector);
  drawParticles(ctx, plane, projector, particles);
  drawSeaplane(ctx, plane, time);
  // Gentle dawn vignette.
  const vignette = ctx.createRadialGradient(640, 400, 420, 640, 400, 860);
  vignette.addColorStop(0, 'rgba(20,26,40,0)');
  vignette.addColorStop(1, 'rgba(20,26,40,0.34)');
  ctx.fillStyle = vignette;
  ctx.fillRect(0, 0, VIEW.width, VIEW.height);
}
