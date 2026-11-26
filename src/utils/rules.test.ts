import test from 'node:test';
import assert from 'node:assert/strict';
import {
  getLightingPreset,
  dampVector3,
  distance3D,
  clampCameraPosition,
  getZoneOverviewCamera,
  evaluateBridgeCrossingPose,
  filterLandmarksByZone,
  calculateEavesHeight,
  calculateRafterCount,
} from './rules';

test('getLightingPreset returns valid day and night configurations', () => {
  const day = getLightingPreset('day');
  assert.equal(typeof day.sunIntensity, 'number');
  assert.ok(day.sunIntensity > 1.5);
  assert.equal(day.lanternIntensity, 0);

  const night = getLightingPreset('night');
  assert.ok(night.sunIntensity < 1.0);
  assert.ok(night.lanternIntensity > 1.0);
});

test('distance3D computes accurate Euclidean distances', () => {
  const dist = distance3D([0, 0, 0], [3, 4, 0]);
  assert.equal(dist, 5);

  const dist3D = distance3D([1, 2, 3], [1, 2, 3]);
  assert.equal(dist3D, 0);
});

test('dampVector3 moves smoothly toward target', () => {
  const start: [number, number, number] = [0, 0, 0];
  const target: [number, number, number] = [10, 20, 30];
  const stepped = dampVector3(start, target, 5, 0.1);

  assert.ok(stepped[0] > 0 && stepped[0] < 10);
  assert.ok(stepped[1] > 0 && stepped[1] < 20);
  assert.ok(stepped[2] > 0 && stepped[2] < 30);
});

test('clampCameraPosition constrains values within allowable bounds', () => {
  const clampedInside = clampCameraPosition([10, 15, 20]);
  assert.deepEqual(clampedInside, [10, 15, 20]);

  const clampedExtreme = clampCameraPosition([-500, 0.5, 999]);
  assert.equal(clampedExtreme[0], -165);
  assert.equal(clampedExtreme[1], 1.2);
  assert.equal(clampedExtreme[2], 240);

  const clampedTop = clampCameraPosition([0, 400, 0]);
  assert.equal(clampedTop[1], 230);
});

test('getZoneOverviewCamera returns distinct framing for all 6 zones', () => {
  const gwanghwamunCam = getZoneOverviewCamera('gwanghwamun');
  assert.equal(gwanghwamunCam.defaultLandmarkId, 'gwanghwamun');
  assert.ok(gwanghwamunCam.position[1] < 30);

  const jamsilCam = getZoneOverviewCamera('jamsil');
  assert.equal(jamsilCam.defaultLandmarkId, 'lotte_world_tower');
  assert.ok(jamsilCam.position[1] > 30);

  const namsanHanCam = getZoneOverviewCamera('namsan_han');
  assert.equal(namsanHanCam.defaultLandmarkId, 'hangang_bridge_crossing');
  assert.ok(namsanHanCam.position[2] > 100);
  assert.ok(namsanHanCam.target[2] < 0);

  const namhaeCam = getZoneOverviewCamera('namhae_german');
  assert.equal(namhaeCam.defaultLandmarkId, 'namhae_village_overview');
  assert.ok(namhaeCam.position[2] > 80);
  assert.ok(namhaeCam.target[1] > 5);

  const jeonjuCam = getZoneOverviewCamera('jeonju_hanok');
  assert.equal(jeonjuCam.defaultLandmarkId, 'jeonju_hanok_overview');
  assert.ok(jeonjuCam.position[0] > 50);
  assert.ok(jeonjuCam.position[2] > 80);

  const jirisanCam = getZoneOverviewCamera('jirisan_cheonghak');
  assert.equal(jirisanCam.defaultLandmarkId, 'cheonghakdong_village');
  assert.ok(jirisanCam.position[1] > 30);
  assert.ok(jirisanCam.target[2] < 0);
});

test('evaluateBridgeCrossingPose advances north across the Han River bridge', () => {
  const startPose = evaluateBridgeCrossingPose(0);
  const midPose = evaluateBridgeCrossingPose(0.5);
  const endPose = evaluateBridgeCrossingPose(1);

  assert.equal(startPose.position[2], 138);
  assert.ok(midPose.position[2] < startPose.position[2] && midPose.position[2] > endPose.position[2]);
  assert.equal(endPose.position[2], 32);
  assert.ok(endPose.target[1] > startPose.target[1]);
});

test('filterLandmarksByZone filters landmarks strictly by active zone', () => {
  const sample = [
    { id: 'a', zone: 'gwanghwamun' as const },
    { id: 'b', zone: 'jamsil' as const },
    { id: 'c', zone: 'jamsil' as const },
    { id: 'd', zone: 'namsan_han' as const },
    { id: 'e', zone: 'namhae_german' as const },
    { id: 'f', zone: 'jeonju_hanok' as const },
    { id: 'g', zone: 'jirisan_cheonghak' as const },
  ];
  assert.equal(filterLandmarksByZone(sample, 'gwanghwamun').length, 1);
  assert.equal(filterLandmarksByZone(sample, 'jamsil').length, 2);
  assert.equal(filterLandmarksByZone(sample, 'namsan_han').length, 1);
  assert.equal(filterLandmarksByZone(sample, 'namhae_german').length, 1);
  assert.equal(filterLandmarksByZone(sample, 'jeonju_hanok').length, 1);
  assert.equal(filterLandmarksByZone(sample, 'jirisan_cheonghak').length, 1);
  assert.deepEqual(
    filterLandmarksByZone(sample, 'jirisan_cheonghak').map((x) => x.id),
    ['g']
  );
});

test('calculateEavesHeight computes authentic concave Korean slope with corner sweep', () => {
  // Center ridge point (u=0, v=0) should equal full height
  const ridgeY = calculateEavesHeight(0, 0, 0.4, 3.6, 0.6);
  assert.ok(Math.abs(ridgeY - 3.6) < 0.05);

  // Eaves corner (u=1, v=1) should have corner flair
  const cornerY = calculateEavesHeight(1, 1, 0.4, 3.6, 0.6);
  assert.ok(cornerY > 0);
  assert.ok(cornerY >= 0.4 * 1.6);

  // Both ends of the hip roof descend from the ridge to the side eaves.
  assert.equal(calculateEavesHeight(1, 0, 0.4, 3.6, 0.6), 0);
  assert.equal(calculateEavesHeight(-1, 0, 0.4, 3.6, 0.6), 0);
  assert.ok(calculateEavesHeight(0.8, 0, 0.4, 3.6, 0.6) < ridgeY);
});

test('calculateRafterCount yields realistic counts for palace eaves', () => {
  const countMunru = calculateRafterCount(32, 0.65);
  assert.equal(countMunru, 49);

  const countSmall = calculateRafterCount(1, 0.65);
  assert.equal(countSmall, 2);
});
