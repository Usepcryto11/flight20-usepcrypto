// Sayap Pagi flight model: throttle, pitch, bank, stall, wind gusts, fuel burn and ground contact.
// Arcade-honest: speed answers the throttle, climbing bleeds speed, banking turns the seaplane.

import { terrainHeightAt, riverCenterAt, riverHalfWidthAt } from './world.js';

export const STALL_SPEED = 26; // m/s — below this the wing stops flying and the nose drops

export function createPlaneState(difficulty) {
  return {
    x: -40, alt: 138, z: 240,
    speed: 56, throttle: 0.68, pitch: 0, bank: 0, verticalSpeed: 0,
    heading: 358, fuel: difficulty.fuelSeconds, hull: 100, water: 0,
    stalled: false, windNow: 0, scoopSpray: 0,
  };
}

function clamp(value, low, high) {
  return Math.min(high, Math.max(low, value));
}

/**
 * Advance the plane one step. `input` carries roll/pitch in -1..1 and a throttle delta.
 * Returns event names the caller turns into sound, messages and damage feedback.
 */
export function updateFlightPhysics(plane, input, dt, difficulty, time) {
  const events = [];
  if (plane.fuel > 0) {
    plane.throttle = clamp(plane.throttle + input.throttleDelta * dt, 0, 1);
    plane.fuel = Math.max(0, plane.fuel - dt * (0.55 + plane.throttle * 0.75));
    if (plane.fuel === 0) events.push('fuel-empty');
  } else {
    plane.throttle = Math.max(0, plane.throttle - dt * 0.4);
  }

  // Pitch and bank ease toward what the pilot asks; controls answer at every speed,
  // but authority fades near the stall so slow flight feels heavy.
  const authority = clamp(plane.speed / 46, 0.35, 1);
  const wantedPitch = clamp(input.pitch, -1, 1) * authority;
  plane.pitch += (wantedPitch - plane.pitch) * Math.min(1, dt * 3.4);
  const wantedBank = clamp(input.roll, -1, 1) * 0.88 * authority;
  plane.bank += (wantedBank - plane.bank) * Math.min(1, dt * 2.9);

  // Speed chases the throttle setting; climbing costs speed, diving buys it back.
  const cruiseSpeed = 17 + plane.throttle * 63;
  plane.speed += (cruiseSpeed - plane.speed) * Math.min(1, dt * 0.55);
  plane.speed = clamp(plane.speed - plane.pitch * dt * 9.5, 9, 92);

  plane.stalled = plane.speed < STALL_SPEED;
  if (plane.stalled) events.push('stall');

  // Vertical speed from pitch and airspeed, minus the sink of a stalled wing.
  plane.verticalSpeed = plane.pitch * plane.speed * 0.34 - (plane.stalled ? 11 : 0.6);
  plane.alt += plane.verticalSpeed * dt;
  plane.alt = Math.min(plane.alt, 430);

  // Wind: a steady crosswind plus dawn gusts that shove the plane sideways.
  const gust = Math.sin(time * 0.9) * Math.sin(time * 0.37 + 1.3) * difficulty.gust * 4.2;
  plane.windNow = difficulty.wind * 0.45 + gust;
  const lateralSpeed = Math.sin(plane.bank) * plane.speed * 0.58 + plane.windNow;
  plane.x += lateralSpeed * dt;
  plane.z += plane.speed * Math.cos(plane.bank * 0.55) * dt;
  plane.heading = (360 + plane.bank * 38 + plane.windNow * 0.4) % 360;

  // Soft valley walls: the rising terrain pushes back before it bites.
  if (Math.abs(plane.x) > 880) {
    plane.x = Math.sign(plane.x) * 880;
    plane.bank *= 0.6;
    events.push('wall-scrape');
  }

  return events;
}

/** True when the pontoons are skimming the river low and slow enough to scoop. */
export function isScoopingWater(plane) {
  const overRiver = Math.abs(plane.x - riverCenterAt(plane.z)) < riverHalfWidthAt(plane.z) + 14;
  return overRiver && plane.alt < 30 && plane.alt > 4 && plane.speed > 30 && plane.speed < 68;
}

/**
 * Ground contact outside the runway. A gentle skim on the river is fine (that is scooping);
 * anything harder costs hull, and a steep or fast impact ends the sortie.
 */
export function checkGroundContact(plane, world) {
  const ground = terrainHeightAt(plane.x, plane.z);
  if (plane.alt > ground + 3) return null;
  const onRunway = plane.z >= world.runway.zStart - 30 && plane.z <= world.runway.zEnd + 30
    && Math.abs(plane.x) < world.runway.halfWidth + 10;
  if (onRunway) return 'runway'; // missions.js judges the touchdown quality
  const overRiver = Math.abs(plane.x - riverCenterAt(plane.z)) < riverHalfWidthAt(plane.z) + 10;
  if (overRiver && plane.speed < 70 && plane.verticalSpeed > -9) {
    plane.alt = ground + 5;
    plane.pitch = Math.max(plane.pitch, 0.08);
    return 'water-skim';
  }
  if (plane.verticalSpeed < -13 || plane.speed > 78) return 'crash';
  plane.alt = ground + 6;
  plane.speed *= 0.82;
  plane.hull = Math.max(0, plane.hull - 16);
  return plane.hull <= 0 ? 'crash' : 'hard-bounce';
}

/** Pine tops bite: clipping a tall tree costs hull and knocks the nose up. */
export function checkTreeStrike(plane, world) {
  if (plane.alt > 42) return false;
  for (const tree of world.trees) {
    const dz = tree.z - plane.z;
    if (dz < -14 || dz > 14) continue;
    if (Math.abs(tree.x - plane.x) < 9 && plane.alt < tree.height + 4) {
      plane.hull = Math.max(0, plane.hull - 11);
      plane.alt = tree.height + 9;
      plane.pitch = Math.max(plane.pitch, 0.22);
      plane.speed *= 0.9;
      return true;
    }
  }
  return false;
}
