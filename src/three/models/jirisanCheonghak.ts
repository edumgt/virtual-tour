import * as THREE from 'three';
import { PalaceMaterials } from '../materials';
import { createKoreanRoof } from './architecturalCraft';
import {
  createKoreanPineCrownGeometry,
  createKoreanPineTrunkGeometry,
  createKoreanFirCrownGeometry,
  createKoreanFirTrunkGeometry,
  createRealisticBroadleafCrownGeometry,
  createRealisticBroadleafTrunkGeometry,
} from './realisticTrees';

/**
 * Centerline X coordinate of Cheonghak Valley Stream (청학 계곡) as a function of Z.
 * Flows from Cheonghak Waterfall (-19, -52) southwards through the valley beneath the footbridge (z=26).
 */
export function getCheonghakStreamX(z: number): number {
  const t = Math.max(0, Math.min(1, (z + 52) / 185));
  return -19 + t * 34 + Math.sin(z * 0.042) * 5.8;
}

function smoothstep(edge0: number, edge1: number, x: number): number {
  const t = Math.max(0, Math.min(1, (x - edge0) / (edge1 - edge0)));
  return t * t * (3 - 2 * t);
}

function hash2D(ix: number, iz: number): number {
  const n = Math.sin(ix * 127.1 + iz * 311.7) * 43758.5453123;
  return n - Math.floor(n);
}

function valueNoise2D(x: number, z: number): number {
  const ix = Math.floor(x);
  const iz = Math.floor(z);
  const fx = x - ix;
  const fz = z - iz;
  const sx = fx * fx * (3 - 2 * fx);
  const sz = fz * fz * (3 - 2 * fz);
  const n00 = hash2D(ix, iz);
  const n10 = hash2D(ix + 1, iz);
  const n01 = hash2D(ix, iz + 1);
  const n11 = hash2D(ix + 1, iz + 1);
  const nx0 = n00 + (n10 - n00) * sx;
  const nx1 = n01 + (n11 - n01) * sx;
  return nx0 + (nx1 - nx0) * sz;
}

function fbm2D(x: number, z: number, octaves = 4): number {
  let sum = 0;
  let amp = 0.5;
  let freq = 1;
  let norm = 0;
  for (let i = 0; i < octaves; i++) {
    sum += valueNoise2D(x * freq, z * freq) * amp;
    norm += amp;
    freq *= 2.03;
    amp *= 0.5;
  }
  return sum / norm;
}

function ridgedFbm2D(x: number, z: number, octaves = 4): number {
  let sum = 0;
  let amp = 0.5;
  let freq = 1;
  let norm = 0;
  for (let i = 0; i < octaves; i++) {
    const v = 1 - Math.abs(valueNoise2D(x * freq, z * freq) * 2 - 1);
    sum += v * v * amp;
    norm += amp;
    freq *= 2.08;
    amp *= 0.52;
  }
  return sum / norm;
}

/**
 * Deterministic fractal elevation field for Mt. Jirisan & Cheonghakdong Village (지리산 & 청학동 지형 높이 함수)
 * Uses multi-octave ridged fBM alpine folds so mountain silhouettes look sculpted and natural rather than smooth domes.
 */
export function getJirisanHeight(x: number, z: number): number {
  // 1. Base valley slope rising toward north
  let h = 2.5 + Math.max(0, (-z + 75) * 0.042);

  // Organic valley floor undulation (multi-octave fBM)
  h += (fbm2D(x * 0.015 + 3.1, z * 0.015 - 1.7, 3) - 0.5) * 5.2;

  // 2. East & West amphitheater valley flanks
  const eastHill = smoothstep(8, 96, x) * smoothstep(115, -55, z) * 19.5;
  const westHill = smoothstep(-10, -90, x) * smoothstep(105, -55, z) * 21.0;
  const outerEastWall = smoothstep(88, 195, x) * 35.0;
  const outerWestWall = smoothstep(-88, -195, x) * 37.0;
  const flankNoise = (ridgedFbm2D(x * 0.021 + 9.4, z * 0.021 + 2.2, 3) - 0.35) * 9.5;
  const flankMask = smoothstep(28, 110, Math.abs(x)) * smoothstep(105, -40, z);
  h += eastHill + westHill + outerEastWall + outerWestWall + flankNoise * flankMask;

  // 3. Sculpted Mt. Jirisan Main Mountain Range (천왕봉 · 반야봉 · 제석봉)
  const ridgeDetail = ridgedFbm2D(x * 0.024 + 5.7, z * 0.024 - 4.3, 4);
  const subRidge = ridgedFbm2D(x * 0.052 - 2.1, z * 0.052 + 8.9, 3);
  const mountainWarp = (fbm2D(x * 0.018, z * 0.018, 2) - 0.5) * 24;

  // Main Cheonwangbong massif at (0, -148)
  const dxC = (x + mountainWarp * 0.45) / 68;
  const dzC = (z + 148 + mountainWarp * 0.2) / 50;
  const cEnv = Math.exp(-(dxC * dxC * 0.92 + dzC * dzC * 1.15));
  const cheonwangbong = cEnv * (44 + ridgeDetail * 21 + subRidge * 6.5);

  // Granite crown peak spire
  const dxC2 = (x - 1) / 20;
  const dzC2 = (z + 149) / 16;
  const summitSpire = 9.5 * Math.exp(-(dxC2 * dxC2 + dzC2 * dzC2)) * (0.75 + subRidge * 0.45);

  // Banyabong massif to the northwest (-98, -138)
  const dxB = (x + 98 - mountainWarp * 0.3) / 62;
  const dzB = (z + 138) / 50;
  const bEnv = Math.exp(-(dxB * dxB + dzB * dzB));
  const banyabong = bEnv * (36 + ridgeDetail * 19);

  // Jeseokbong & eastern spur ridge (+94, -134)
  const dxJ = (x - 94 + mountainWarp * 0.3) / 62;
  const dzJ = (z + 134) / 50;
  const jEnv = Math.exp(-(dxJ * dxJ + dzJ * dzJ));
  const jeseokbong = jEnv * (34 + ridgeDetail * 18);

  // Connecting alpine saddle spine across north backdrop
  const ridgeZ = (z + 144 + Math.sin(x * 0.028) * 11 + mountainWarp * 0.35) / 34;
  const mainRidge =
    Math.exp(-(ridgeZ * ridgeZ)) *
    smoothstep(210, 118, Math.abs(x)) *
    (12 + ridgeDetail * 14);

  // Deep side spurs descending toward the valley for strong raking shadow drama
  const spurMask = smoothstep(-48, -108, z);
  const cragFolds = (subRidge - 0.3) * 7.8 * spurMask;

  h += cheonwangbong + summitSpire + banyabong + jeseokbong + mainRidge + cragFolds;

  // 4. Cheonghak Waterfall Cliff Shelf around (-19, -62)
  const wfDx = (x + 19) / 24;
  const wfDz = (z + 65) / 14;
  const wfCliff = 17.5 * Math.exp(-(wfDx * wfDx + wfDz * wfDz));
  h += wfCliff;

  // Carved concave waterfall gorge chute so water sits INSIDE rocky cliffs (never occluded)
  const gorgeChute =
    (1 - smoothstep(3.2, 8.2, Math.abs(x + 19))) *
    smoothstep(-63, -55, z) *
    (1 - smoothstep(-51, -44, z));
  h -= gorgeChute * 5.8;

  // 5. Carved Terrace: Cheonghakdong Seodang Courtyard (40, 4) -> Y = 14.2m
  const distSeodang = Math.hypot((x - 40) / 19, (z - 4) / 16);
  const seodangBlend = 1 - smoothstep(0.62, 1.25, distSeodang);
  h = h * (1 - seodangBlend) + 14.2 * seodangBlend;

  // 6. Carved Terrace: Lower Cheonghakdong Village Plaza (32, 34) -> Y = 10.6m
  const distPlaza = Math.hypot((x - 32) / 18, (z - 34) / 16);
  const plazaBlend = 1 - smoothstep(0.55, 1.2, distPlaza);
  h = h * (1 - plazaBlend) + 10.6 * plazaBlend;

  // 7. Carved Sanctuary Plateau: Samseonggung Pond & Doltap Sanctuary (-54, -4)
  const distSamseong = Math.hypot((x + 54) / 29, (z + 4) / 26);
  const samseongBlend = 1 - smoothstep(0.65, 1.25, distSamseong);
  h = h * (1 - samseongBlend) + 14.8 * samseongBlend;

  // Emerald pond basin carved inside Samseonggung plateau (-54, -3)
  const distPond = Math.hypot((x + 54) / 14.8, (z + 3) / 11.4);
  const pondCarve = 1 - smoothstep(0.68, 1.06, distPond);
  h -= pondCarve * 2.8;

  // Raised sanctuary terrace for Baedalseongjeon Pavilion (-62, -24) -> Y = 16.2m
  const distSanctuary = Math.hypot((x + 62) / 12.5, (z + 24) / 10.5);
  const sanctuaryBlend = 1 - smoothstep(0.6, 1.2, distSanctuary);
  h = h * (1 - sanctuaryBlend) + 16.2 * sanctuaryBlend;

  // 8. Carve Cheonghak Valley Stream Channel (z > -52)
  if (z > -54) {
    const streamX = getCheonghakStreamX(z);
    const distStream = Math.abs(x - streamX);
    const streamMask =
      (1 - smoothstep(3.8, 10.8, distStream)) * smoothstep(-54, -44, z);
    const targetStreamBedY = 3.1 - smoothstep(-48, 130, z) * 2.1;
    h = h * (1 - streamMask) + targetStreamBedY * streamMask;
  }

  // Plunge pool depression at base of Cheonghak Waterfall (-19, -46)
  const distPlunge = Math.hypot((x + 19) / 10.2, (z + 46) / 8.5);
  const plungeBlend = 1 - smoothstep(0.52, 1.15, distPlunge);
  h = h * (1 - plungeBlend) + 2.2 * plungeBlend;

  // 9. Soft Southern Foreground Valley Floor (clean overview sightline)
  const southFlatten = smoothstep(82, 160, z);
  h = h * (1 - southFlatten * 0.65) + 1.8 * (southFlatten * 0.65);

  return h;
}

/**
 * Helper to create a traditional Korean calligraphy wooden signboard texture (현판)
 */
function createSignboardMaterial(
  text: string,
  bgHex: string,
  fgHex: string,
  borderHex: string
): THREE.MeshStandardMaterial {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 160;
  const ctx = canvas.getContext('2d')!;

  ctx.fillStyle = bgHex;
  ctx.fillRect(0, 0, 512, 160);

  for (let i = 0; i < 65; i++) {
    ctx.fillStyle = i % 2 === 0 ? 'rgba(255,255,255,0.035)' : 'rgba(0,0,0,0.08)';
    ctx.fillRect(0, (i * 19) % 160, 512, 2);
  }

  ctx.strokeStyle = borderHex;
  ctx.lineWidth = 10;
  ctx.strokeRect(10, 10, 492, 140);

  ctx.fillStyle = fgHex;
  ctx.font = 'bold 66px "Noto Serif KR", Georgia, serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(text, 256, 84);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return new THREE.MeshStandardMaterial({
    map: tex,
    roughness: 0.72,
    metalness: 0.08,
  });
}

/**
 * Creates a sculpted glossy dark-brown ceramic Onggi jar profile (장독대 항아리)
 */
function createOnggiJarGeometry(scale = 1.0): THREE.LatheGeometry {
  const pts = [
    new THREE.Vector2(0.0, 0.0),
    new THREE.Vector2(0.24 * scale, 0.0),
    new THREE.Vector2(0.32 * scale, 0.22 * scale),
    new THREE.Vector2(0.37 * scale, 0.5 * scale),
    new THREE.Vector2(0.34 * scale, 0.72 * scale),
    new THREE.Vector2(0.24 * scale, 0.86 * scale),
    new THREE.Vector2(0.27 * scale, 0.92 * scale),
    new THREE.Vector2(0.22 * scale, 0.94 * scale),
  ];
  return new THREE.LatheGeometry(pts, 12);
}

/**
 * Builds a traditional Korean stone Jangdokdae crock platform (장독대)
 */
function buildJangdokdae(
  materials: PalaceMaterials,
  onggiMat: THREE.Material,
  jarGeo: THREE.BufferGeometry
): THREE.Group {
  const group = new THREE.Group();
  const pad = new THREE.Mesh(
    new THREE.BoxGeometry(2.5, 0.42, 1.5),
    materials.doltapStone
  );
  pad.position.y = 0.08;
  pad.receiveShadow = true;
  pad.castShadow = true;
  group.add(pad);

  const jars: [number, number, number][] = [
    [-0.78, -0.25, 1.02],
    [-0.12, -0.32, 0.92],
    [0.58, -0.2, 1.08],
    [-0.45, 0.34, 0.78],
    [0.2, 0.32, 0.72],
    [0.82, 0.34, 0.65],
  ];
  jars.forEach(([jx, jz, sc]) => {
    const jar = new THREE.Mesh(jarGeo, onggiMat);
    jar.position.set(jx, 0.28, jz);
    jar.scale.setScalar(sc);
    jar.castShadow = true;
    const lid = new THREE.Mesh(
      new THREE.CylinderGeometry(0.26 * sc, 0.29 * sc, 0.08 * sc, 10),
      onggiMat
    );
    lid.position.set(jx, 0.28 + 0.96 * sc, jz);
    group.add(jar, lid);
  });

  return group;
}

/**
 * Creates sculpted traditional Korean thatched-roof geometry (초가지붕 둥근 이엉 + 용마름)
 */
function createChogaRoofMesh(
  width: number,
  depth: number,
  height: number,
  materials: PalaceMaterials
): THREE.Group {
  const roofGroup = new THREE.Group();

  const segX = 22;
  const segZ = 16;
  const geo = new THREE.PlaneGeometry(width, depth, segX, segZ);
  geo.rotateX(-Math.PI * 0.5);

  const pos = geo.attributes.position;
  const halfW = width * 0.5;
  const halfD = depth * 0.5;
  const ridgeHalf = Math.max(0.2, halfW - halfD * 0.72);

  for (let i = 0; i < pos.count; i++) {
    const vx = pos.getX(i);
    const vz = pos.getZ(i);

    const dx = Math.max(0, Math.abs(vx) - ridgeHalf);
    const dz = Math.abs(vz);
    const nx = dx / Math.max(0.5, halfW - ridgeHalf);
    const nz = dz / Math.max(0.5, halfD);
    const r = Math.min(1, Math.pow(Math.pow(nx, 2.3) + Math.pow(nz, 2.3), 1 / 2.3));

    const domeY = Math.pow(Math.cos(r * Math.PI * 0.5), 0.74) * height;
    // Soft deep thatched overhang droop at eaves edge
    const droop = Math.pow(r, 3.6) * -0.34;
    const ripple = Math.sin(vx * 1.9 + vz * 1.5) * 0.03 * r;
    pos.setY(i, domeY + droop + ripple);
  }
  geo.computeVertexNormals();

  const thatchShell = new THREE.Mesh(geo, materials.chogaRoof);
  thatchShell.castShadow = true;
  thatchShell.receiveShadow = true;
  roofGroup.add(thatchShell);

  // Dark shadowed underside eaves soffit plate
  const soffit = new THREE.Mesh(
    new THREE.BoxGeometry(width * 0.9, 0.22, depth * 0.88),
    materials.royalWood
  );
  soffit.position.y = -0.02;
  roofGroup.add(soffit);

  // Traditional braided straw ridge crest (용마름) crowning the top
  const ridgeLen = Math.max(1.2, ridgeHalf * 2 + 0.65);
  const ridgeCap = new THREE.Mesh(
    new THREE.CylinderGeometry(0.32, 0.46, ridgeLen, 10),
    materials.chogaRoof
  );
  ridgeCap.rotation.z = Math.PI * 0.5;
  ridgeCap.position.y = height - 0.14;
  ridgeCap.castShadow = true;
  roofGroup.add(ridgeCap);

  return roofGroup;
}

/**
 * Builds a complete Cheonghakdong Traditional Thatched Cottage (청학동 초가집)
 * with deep stone retaining plinth, firewood stack, and optional chimney tip position for hearth smoke.
 */
function buildChogaHouse(
  w: number,
  d: number,
  wallH: number,
  materials: PalaceMaterials,
  hasFirewood = false
): { group: THREE.Group; chimneyLocal: THREE.Vector3 } {
  const house = new THREE.Group();

  // Deep mountain stone plinth (산비탈 돌축대 - extends deeply into slope)
  const plinth = new THREE.Mesh(
    new THREE.BoxGeometry(w + 1.6, 4.4, d + 1.6),
    materials.doltapStone
  );
  plinth.position.y = -1.6;
  plinth.castShadow = true;
  plinth.receiveShadow = true;
  house.add(plinth);

  // Warm clay mud-plaster cottage body (황토 회벽)
  const body = new THREE.Mesh(
    new THREE.BoxGeometry(w, wallH, d),
    materials.hanokWall
  );
  body.position.y = 0.6 + wallH * 0.5;
  body.castShadow = true;
  body.receiveShadow = true;
  house.add(body);

  // Dark weathered timber corner posts & tie beams
  const postGeo = new THREE.BoxGeometry(0.24, wallH + 0.1, 0.24);
  for (const px of [-w * 0.5, 0, w * 0.5]) {
    for (const pz of [-d * 0.5, d * 0.5]) {
      const post = new THREE.Mesh(postGeo, materials.royalWood);
      post.position.set(px, 0.6 + wallH * 0.5, pz);
      house.add(post);
    }
  }

  // Front wooden veranda (툇마루)
  const maru = new THREE.Mesh(
    new THREE.BoxGeometry(w * 0.74, 0.28, 1.15),
    materials.woodDeck
  );
  maru.position.set(0, 0.74, d * 0.5 + 0.44);
  maru.receiveShadow = true;
  house.add(maru);

  // Warm hanji lattice doors & windows (창호지 문)
  const winCount = w >= 7.5 ? 3 : 2;
  for (let i = 0; i < winCount; i++) {
    const wx = ((i - (winCount - 1) * 0.5) / winCount) * (w * 0.78);
    const win = new THREE.Mesh(
      new THREE.PlaneGeometry(1.32, wallH * 0.56),
      materials.latticeWindow
    );
    win.position.set(wx, 0.6 + wallH * 0.46, d * 0.5 + 0.04);
    house.add(win);
  }

  // Sculpted weathered golden-brown thatched roof (초가지붕)
  const roof = createChogaRoofMesh(w + 2.8, d + 2.9, Math.min(2.85, d * 0.48), materials);
  roof.position.y = 0.6 + wallH - 0.12;
  house.add(roof);

  // Rustic mountain stone chimney (굴뚝) on side wall
  const chimX = w * 0.5 + 0.5;
  const chimZ = -d * 0.22;
  const chimTopY = 0.6 + wallH + 1.6;
  const chimney = new THREE.Mesh(
    new THREE.CylinderGeometry(0.24, 0.31, wallH + 1.4, 8),
    materials.doltapStone
  );
  chimney.position.set(chimX, 0.6 + (wallH + 1.4) * 0.5, chimZ);
  chimney.castShadow = true;
  const chimCap = new THREE.Mesh(
    new THREE.ConeGeometry(0.44, 0.3, 8),
    materials.giwaRoof
  );
  chimCap.position.set(chimX, 0.6 + wallH + 1.42, chimZ);
  house.add(chimney, chimCap);

  // Stacked firewood bundle (장작 더미) under side eaves
  if (hasFirewood) {
    const logGeo = new THREE.CylinderGeometry(0.08, 0.09, 0.9, 6);
    logGeo.rotateX(Math.PI * 0.5);
    for (let row = 0; row < 3; row++) {
      for (let col = 0; col < 5 - row; col++) {
        const log = new THREE.Mesh(logGeo, materials.treeBark);
        log.position.set(
          -w * 0.5 - 0.48,
          0.72 + row * 0.15,
          -0.6 + col * 0.18 + row * 0.09
        );
        house.add(log);
      }
    }
  }

  return { group: house, chimneyLocal: new THREE.Vector3(chimX, chimTopY, chimZ) };
}

/**
 * Builds a traditional curved-giwa mountain Hanok (청학동 전통 기와 한옥)
 */
function buildMountainHanok(
  w: number,
  d: number,
  wallH: number,
  materials: PalaceMaterials,
  options?: { crimsonPillars?: boolean; signMaterial?: THREE.Material }
): THREE.Group {
  const hanok = new THREE.Group();

  const plinth = new THREE.Mesh(
    new THREE.BoxGeometry(w + 2.0, 4.5, d + 2.0),
    materials.granitePlinth
  );
  plinth.position.y = -1.45;
  plinth.castShadow = true;
  plinth.receiveShadow = true;
  hanok.add(plinth);

  for (let s = 0; s < 3; s++) {
    const step = new THREE.Mesh(
      new THREE.BoxGeometry(3.2, 0.26, 0.55),
      materials.granite
    );
    step.position.set(0, 0.18 + s * 0.24, d * 0.5 + 1.55 - s * 0.45);
    step.receiveShadow = true;
    hanok.add(step);
  }

  const body = new THREE.Mesh(
    new THREE.BoxGeometry(w * 0.9, wallH, d * 0.84),
    materials.hanokWall
  );
  body.position.y = 0.8 + wallH * 0.5;
  body.castShadow = true;
  body.receiveShadow = true;
  hanok.add(body);

  const maru = new THREE.Mesh(
    new THREE.BoxGeometry(w + 0.6, 0.26, d + 0.6),
    materials.woodDeck
  );
  maru.position.y = 0.92;
  maru.receiveShadow = true;
  hanok.add(maru);

  const pillarMat = options?.crimsonPillars ? materials.pillarCrimson : materials.royalWood;
  const pGeo = new THREE.CylinderGeometry(0.18, 0.2, wallH + 0.15, 10);
  const cols = Math.max(3, Math.round(w / 3.4) + 1);
  for (let c = 0; c < cols; c++) {
    const px = -w * 0.48 + (c / (cols - 1)) * (w * 0.96);
    for (const pz of [-d * 0.46, d * 0.46]) {
      const p = new THREE.Mesh(pGeo, pillarMat);
      p.position.set(px, 0.85 + wallH * 0.5, pz);
      p.castShadow = true;
      hanok.add(p);
    }
  }

  const doorCount = Math.max(2, Math.floor(w / 3.2));
  for (let i = 0; i < doorCount; i++) {
    const dx = ((i - (doorCount - 1) * 0.5) / doorCount) * (w * 0.78);
    const door = new THREE.Mesh(
      new THREE.PlaneGeometry(1.75, wallH * 0.65),
      materials.latticeWindow
    );
    door.position.set(dx, 0.95 + wallH * 0.44, d * 0.42 + 0.06);
    hanok.add(door);
  }

  const roof = createKoreanRoof(w + 3.0, d + 3.0, Math.min(3.5, d * 0.34), materials, {
    isPaljak: true,
    ridgeLengthRatio: 0.64,
    eavesFlare: 0.46,
    showJapsang: false,
  });
  roof.position.y = 0.85 + wallH;
  hanok.add(roof);

  if (options?.signMaterial) {
    const sign = new THREE.Mesh(
      new THREE.BoxGeometry(3.2, 0.95, 0.14),
      options.signMaterial
    );
    sign.position.set(0, 0.85 + wallH - 0.32, d * 0.48 + 0.25);
    hanok.add(sign);
  }

  return hanok;
}

/**
 * Builds an organic hand-stacked dry-stone pagoda (삼성궁 자연석 돌탑)
 * with perturbed flat slate tiers, dark crevice shadows, zero white cone rings, and optional prayer niche.
 */
function buildHeroDoltap(
  baseRadius: number,
  height: number,
  materials: PalaceMaterials,
  seed: number,
  hasPrayerNiche = false
): THREE.Group {
  const tower = new THREE.Group();

  // Sunken broad dry-stone skirt base
  const skirtGeo = new THREE.CylinderGeometry(baseRadius * 1.06, baseRadius * 1.24, 1.9, 13, 2);
  const skirtPos = skirtGeo.attributes.position;
  for (let i = 0; i < skirtPos.count; i++) {
    const vx = skirtPos.getX(i);
    const vz = skirtPos.getZ(i);
    const j = 1 + Math.sin(Math.atan2(vz, vx) * 5 + seed) * 0.06;
    skirtPos.setX(i, vx * j);
    skirtPos.setZ(i, vz * j);
  }
  skirtGeo.computeVertexNormals();
  const foundation = new THREE.Mesh(skirtGeo, materials.doltapStone);
  foundation.position.y = -0.65;
  foundation.castShadow = true;
  foundation.receiveShadow = true;
  tower.add(foundation);

  // 13 organically stacked flattened dry-stone courses (no smooth gray traffic cones!)
  const courses = 13;
  let curY = 0.15;
  const segH = height / courses;
  for (let t = 0; t < courses; t++) {
    const f = t / courses;
    const fNext = (t + 1) / courses;
    const taper = Math.pow(1 - f * 0.72, 0.88);
    const taperNext = Math.pow(1 - fNext * 0.74, 0.88);
    const jitterR = 1 + Math.sin(t * 2.7 + seed * 3.1) * 0.065;
    const rBot = baseRadius * taper * jitterR;
    const rTop = baseRadius * taperNext * (1 + Math.cos(t * 3.1 + seed) * 0.045);

    const courseGeo = new THREE.CylinderGeometry(rTop, rBot, segH * 1.06, 11);
    const cPos = courseGeo.attributes.position;
    for (let i = 0; i < cPos.count; i++) {
      const vx = cPos.getX(i);
      const vy = cPos.getY(i);
      const vz = cPos.getZ(i);
      const ang = Math.atan2(vz, vx);
      const bulge = 1 + Math.sin(ang * 4 + t * 1.9 + seed) * 0.07 + Math.cos(ang * 7 - t) * 0.035;
      cPos.setXYZ(i, vx * bulge, vy, vz * bulge);
    }
    courseGeo.computeVertexNormals();

    const course = new THREE.Mesh(courseGeo, materials.doltapStone);
    course.position.set(
      Math.sin(t * 1.3 + seed) * 0.055 * baseRadius,
      curY + segH * 0.5,
      Math.cos(t * 1.7 + seed) * 0.055 * baseRadius
    );
    course.rotation.set(
      Math.sin(t * 2.2 + seed) * 0.03,
      t * 0.65 + seed,
      Math.cos(t * 2.1 + seed) * 0.03
    );
    course.castShadow = true;
    course.receiveShadow = true;
    tower.add(course);
    curY += segH;
  }

  // Irregular balanced wishing stones capping the spire
  const cap = new THREE.Mesh(
    new THREE.DodecahedronGeometry(baseRadius * 0.28, 0),
    materials.doltapStone
  );
  cap.scale.set(1.25, 0.52, 1.12);
  cap.position.y = curY + 0.08;
  cap.castShadow = true;
  const finial = new THREE.Mesh(
    new THREE.DodecahedronGeometry(baseRadius * 0.17, 0),
    materials.mountainStone
  );
  finial.scale.set(0.85, 1.35, 0.85);
  finial.position.y = curY + 0.36;
  finial.castShadow = true;
  tower.add(cap, finial);

  if (hasPrayerNiche) {
    const nicheFrame = new THREE.Mesh(
      new THREE.BoxGeometry(0.9, 1.0, 0.44),
      materials.doltapStone
    );
    nicheFrame.position.set(0, 1.25, baseRadius * 0.85);
    const nicheGlow = new THREE.Mesh(
      new THREE.BoxGeometry(0.5, 0.62, 0.1),
      materials.lanternGlow
    );
    nicheGlow.position.set(0, 1.22, baseRadius * 1.05);
    tower.add(nicheFrame, nicheGlow);
  }

  return tower;
}

/**
 * Builds traditional Korean village guardian Jangseung totem poles & Sotdae (장승 · 솟대)
 */
function buildJangseungAndSotdae(materials: PalaceMaterials): THREE.Group {
  const group = new THREE.Group();

  const specs = [
    { x: -1.65, h: 3.3, hat: true },
    { x: 1.65, h: 3.0, hat: false },
  ];

  specs.forEach((s) => {
    const pole = new THREE.Group();
    pole.position.set(s.x, 0, 0);

    const trunk = new THREE.Mesh(
      new THREE.CylinderGeometry(0.28, 0.34, s.h, 9),
      materials.treeBark
    );
    trunk.position.y = s.h * 0.5 - 0.3;
    trunk.castShadow = true;
    pole.add(trunk);

    const nose = new THREE.Mesh(
      new THREE.BoxGeometry(0.14, 0.32, 0.22),
      materials.royalWood
    );
    nose.position.set(0, s.h - 0.85, 0.28);
    const eyesL = new THREE.Mesh(
      new THREE.SphereGeometry(0.07, 6, 6),
      materials.eavesWhite
    );
    eyesL.position.set(-0.12, s.h - 0.68, 0.25);
    const eyesR = eyesL.clone();
    eyesR.position.x = 0.12;
    pole.add(nose, eyesL, eyesR);

    if (s.hat) {
      const brim = new THREE.Mesh(
        new THREE.CylinderGeometry(0.58, 0.62, 0.1, 10),
        materials.giwaRoof
      );
      brim.position.y = s.h - 0.28;
      const crown = new THREE.Mesh(
        new THREE.CylinderGeometry(0.24, 0.3, 0.42, 10),
        materials.giwaRoof
      );
      crown.position.y = s.h - 0.04;
      pole.add(brim, crown);
    }

    group.add(pole);
  });

  const sotdaeCoords: [number, number, number][] = [
    [-3.1, 4.8, -0.8],
    [-2.5, 5.4, -1.2],
    [3.0, 4.9, -0.7],
  ];
  sotdaeCoords.forEach(([sx, sh, sz]) => {
    const shaft = new THREE.Mesh(
      new THREE.CylinderGeometry(0.055, 0.085, sh, 6),
      materials.royalWood
    );
    shaft.position.set(sx, sh * 0.5 - 0.3, sz);
    shaft.castShadow = true;

    const birdBody = new THREE.Mesh(
      new THREE.ConeGeometry(0.13, 0.68, 6),
      materials.royalWood
    );
    birdBody.rotation.x = Math.PI * 0.46;
    birdBody.position.set(sx, sh - 0.22, sz + 0.08);
    group.add(shaft, birdBody);
  });

  return group;
}

export interface JirisanBuildResult {
  group: THREE.Group;
  update: (timeSec: number) => void;
}

/**
 * Builds the photorealistic Mt. Jirisan & Cheonghakdong Village 3D landscape (지리산 & 청학동 마을)
 */
export function buildJirisanCheonghak(materials: PalaceMaterials): JirisanBuildResult {
  const root = new THREE.Group();
  root.name = 'Jirisan_Cheonghakdong_Scene';

  // =========================================================================
  // 1. SCULPTED FRACTAL MT. JIRISAN TERRAIN (fBM + GRANITE BUMP RELIEF)
  // =========================================================================
  const terrainW = 420;
  const terrainD = 405;
  const segX = 124;
  const segZ = 116;
  const terrainGeo = new THREE.PlaneGeometry(terrainW, terrainD, segX, segZ);
  terrainGeo.rotateX(-Math.PI * 0.5);
  terrainGeo.translate(0, 0, -17.5);

  const posAttr = terrainGeo.attributes.position;
  const colors = new Float32Array(posAttr.count * 3);
  const cTmp = new THREE.Color();

  const colValleyGrass = new THREE.Color(0x28431e);
  const colDeepPine = new THREE.Color(0x132917);
  const colDarkForestFloor = new THREE.Color(0x1b2b18);
  const colAutumnCrimson = new THREE.Color(0x7c2214);
  const colAutumnAmber = new THREE.Color(0x9a4b19);
  const colAutumnGold = new THREE.Color(0x9e6c1a);
  const colSubAlpine = new THREE.Color(0x3a442a);
  const colGraniteCrag = new THREE.Color(0x4a4d4b);
  const colHighGranite = new THREE.Color(0x646763);
  const colWaterfallRock = new THREE.Color(0x1e2524);
  const colStreamMoss = new THREE.Color(0x1b2b22);
  const colVillageEarth = new THREE.Color(0x685a43);

  for (let i = 0; i < posAttr.count; i++) {
    const vx = posAttr.getX(i);
    const vz = posAttr.getZ(i);
    const vy = getJirisanHeight(vx, vz);
    posAttr.setY(i, vy);

    const hdx = getJirisanHeight(vx + 2.0, vz) - vy;
    const hdz = getJirisanHeight(vx, vz + 2.0) - vy;
    const slope = Math.hypot(hdx, hdz) * 0.5;

    // Multi-octave organic foliage tapestry noise
    const patch = fbm2D(vx * 0.032 + 11.3, vz * 0.032 - 5.1, 3);
    const patch2 = fbm2D(vx * 0.068 - 3.7, vz * 0.068 + 7.4, 2);

    if (vy < 18) {
      cTmp.copy(colValleyGrass).lerp(colDarkForestFloor, smoothstep(7, 19, vy) * 0.6);
    } else if (vy < 49) {
      cTmp.copy(colDeepPine);
      if (patch > 0.54) {
        cTmp.lerp(colAutumnCrimson, Math.min(0.75, (patch - 0.54) * 2.5));
      } else if (patch < 0.43) {
        cTmp.lerp(patch2 > 0.5 ? colAutumnGold : colAutumnAmber, Math.min(0.68, (0.43 - patch) * 2.4));
      } else if (patch2 > 0.62) {
        cTmp.lerp(colValleyGrass, 0.35);
      }
    } else if (vy < 64) {
      const subT = smoothstep(49, 64, vy);
      cTmp.copy(colDeepPine).lerp(colSubAlpine, subT * 0.8);
      if (patch > 0.62) cTmp.lerp(colAutumnGold, 0.22);
    } else {
      const peakT = smoothstep(64, 78, vy);
      cTmp.copy(colGraniteCrag).lerp(colHighGranite, peakT);
    }

    // Steep rocky cliffs naturally reveal weathered dark granite strata
    const cliffRock = smoothstep(0.68, 1.48, slope);
    cTmp.lerp(colGraniteCrag, cliffRock * 0.82);

    // Subtle elevation crevice shading in deep north gorge & waterfall wall
    const distWfGorge = Math.hypot((vx + 19) / 17, (vz + 58) / 14);
    const wfGorgeT = 1 - smoothstep(0.55, 1.15, distWfGorge);
    if (wfGorgeT > 0.01) {
      cTmp.lerp(colWaterfallRock, wfGorgeT * 0.9);
    }

    // Village plaza & Seodang courtyard earth tone
    const distYard = Math.hypot((vx - 40) / 18, (vz - 4) / 15);
    const distLowerYard = Math.hypot((vx - 32) / 16, (vz - 34) / 14);
    const yardT = Math.max(
      1 - smoothstep(0.55, 1.05, distYard),
      1 - smoothstep(0.55, 1.05, distLowerYard)
    );
    if (yardT > 0.01) {
      cTmp.lerp(colVillageEarth, yardT * 0.78);
    }

    // Wet dark mossy stream banks
    if (vz > -52) {
      const distStr = Math.abs(vx - getCheonghakStreamX(vz));
      const strT = 1 - smoothstep(2.8, 9.8, distStr);
      if (strT > 0.01) {
        cTmp.lerp(colStreamMoss, strT * 0.82);
      }
    }

    colors[i * 3] = cTmp.r;
    colors[i * 3 + 1] = cTmp.g;
    colors[i * 3 + 2] = cTmp.b;
  }

  terrainGeo.setAttribute('color', new THREE.BufferAttribute(colors, 3));
  terrainGeo.computeVertexNormals();

  // Registered seamless fBM + bump terrain material from materials.ts (zero polka dots!)
  const terrainMesh = new THREE.Mesh(terrainGeo, materials.jirisanTerrain);
  terrainMesh.receiveShadow = true;
  terrainMesh.castShadow = true;
  root.add(terrainMesh);

  // =========================================================================
  // 2. CHEONGHAKDONG VILLAGE, JANGDOKDAE, STONE PATHS & CHIMNEY SMOKE
  // =========================================================================
  const villageGroup = new THREE.Group();
  villageGroup.name = 'Cheonghakdong_Village';

  const onggiMat = new THREE.MeshPhysicalMaterial({
    color: 0x3a2114,
    roughness: 0.24,
    metalness: 0.08,
    clearcoat: 0.85,
    clearcoatRoughness: 0.2,
  });
  const jarGeo = createOnggiJarGeometry(1.0);

  // Hero Cheonghakdong Seodang Academy Hall (청학동 서당 본관)
  const seodangSignMat = createSignboardMaterial('청학서당', '#221811', '#f0d79a', '#8c6932');
  const seodangHall = buildMountainHanok(14.5, 8.8, 3.6, materials, {
    crimsonPillars: true,
    signMaterial: seodangSignMat,
  });
  seodangHall.position.set(40, getJirisanHeight(40, 4), 4);
  seodangHall.rotation.y = -0.32;
  villageGroup.add(seodangHall);

  // Courtyard Stone Wall (서당 돌담)
  const wallSegs: [number, number, number, number, number][] = [
    [29, 12, 11.5, 1.45, -0.32],
    [45, 16.5, 11.5, 1.45, -0.32],
    [25, 4, 15.0, 1.45, 1.25],
    [54, 8, 16.5, 1.45, 1.25],
  ];
  wallSegs.forEach(([wx, wz, len, wh, rot]) => {
    const wy = getJirisanHeight(wx, wz);
    const wall = new THREE.Mesh(
      new THREE.BoxGeometry(len, wh + 1.6, 0.72),
      materials.doltapStone
    );
    wall.position.set(wx, wy + wh * 0.5 - 0.8, wz);
    wall.rotation.y = rot;
    wall.castShadow = true;
    wall.receiveShadow = true;
    const coping = new THREE.Mesh(
      new THREE.BoxGeometry(len + 0.3, 0.24, 0.96),
      materials.giwaRoof
    );
    coping.position.set(wx, wy + wh + 0.08, wz);
    coping.rotation.y = rot;
    villageGroup.add(wall, coping);
  });

  // Seodang Entrance Gate (서당 솟을대문)
  const gateX = 36.8;
  const gateZ = 14.5;
  const gateY = getJirisanHeight(gateX, gateZ);
  const seodangGate = new THREE.Group();
  seodangGate.position.set(gateX, gateY, gateZ);
  seodangGate.rotation.y = -0.32;
  for (const gx of [-1.8, 1.8]) {
    const gp = new THREE.Mesh(
      new THREE.CylinderGeometry(0.18, 0.2, 3.6, 8),
      materials.royalWood
    );
    gp.position.set(gx, 1.6, 0);
    gp.castShadow = true;
    seodangGate.add(gp);
  }
  const gateRoof = createKoreanRoof(5.6, 3.2, 1.35, materials, {
    isPaljak: true,
    ridgeLengthRatio: 0.65,
    eavesFlare: 0.38,
    showJapsang: false,
  });
  gateRoof.position.y = 3.2;
  seodangGate.add(gateRoof);
  villageGroup.add(seodangGate);

  // Soft hearth chimney smoke sprite texture
  const smokeCanvas = document.createElement('canvas');
  smokeCanvas.width = 64;
  smokeCanvas.height = 64;
  const smCtx = smokeCanvas.getContext('2d')!;
  const smGrad = smCtx.createRadialGradient(32, 32, 2, 32, 32, 30);
  smGrad.addColorStop(0, 'rgba(242, 240, 236, 0.55)');
  smGrad.addColorStop(0.55, 'rgba(225, 228, 234, 0.22)');
  smGrad.addColorStop(1, 'rgba(220, 224, 230, 0)');
  smCtx.fillStyle = smGrad;
  smCtx.fillRect(0, 0, 64, 64);
  const smokeTex = new THREE.CanvasTexture(smokeCanvas);
  const smokeMat = new THREE.MeshBasicMaterial({
    map: smokeTex,
    transparent: true,
    opacity: 0.42,
    depthWrite: false,
    side: THREE.DoubleSide,
  });

  interface SmokeWisp {
    mesh: THREE.Mesh;
    origin: THREE.Vector3;
    phase: number;
    speed: number;
  }
  const smokeWisps: SmokeWisp[] = [];
  const smokeGeo = new THREE.PlaneGeometry(1.6, 1.6);

  // Clustered Traditional Thatched Cottages (청학동 초가집 10채 + 장독대 + 굴뚝 연기)
  const chogaSpecs: { x: number; z: number; w: number; d: number; h: number; rot: number }[] = [
    { x: 25, z: 26, w: 7.4, d: 5.0, h: 2.5, rot: -0.42 },
    { x: 39, z: 29, w: 8.2, d: 5.2, h: 2.6, rot: -0.22 },
    { x: 52, z: 24, w: 7.2, d: 4.8, h: 2.5, rot: -0.48 },
    { x: 20, z: 39, w: 7.6, d: 5.0, h: 2.5, rot: -0.18 },
    { x: 34, z: 43, w: 8.0, d: 5.2, h: 2.6, rot: -0.35 },
    { x: 48, z: 39, w: 7.4, d: 4.8, h: 2.5, rot: -0.28 },
    { x: 61, z: 12, w: 7.8, d: 5.0, h: 2.6, rot: -0.52 },
    { x: 56, z: -8, w: 8.0, d: 5.2, h: 2.6, rot: -0.38 },
    { x: 28, z: -14, w: 7.4, d: 4.8, h: 2.5, rot: -0.25 },
    { x: 44, z: -18, w: 8.2, d: 5.2, h: 2.6, rot: -0.15 },
  ];

  chogaSpecs.forEach((c, idx) => {
    const { group: cottage, chimneyLocal } = buildChogaHouse(
      c.w,
      c.d,
      c.h,
      materials,
      idx % 2 === 0
    );
    const cy = getJirisanHeight(c.x, c.z);
    cottage.position.set(c.x, cy, c.z);
    cottage.rotation.y = c.rot;
    villageGroup.add(cottage);

    // Traditional Jangdokdae crock terrace beside select cottages
    if (idx === 0 || idx === 1 || idx === 4 || idx === 6) {
      const jdx = c.x + Math.cos(c.rot) * (c.w * 0.5 + 2.4);
      const jdz = c.z - Math.sin(c.rot) * (c.w * 0.5 + 2.4);
      const jangdok = buildJangdokdae(materials, onggiMat, jarGeo);
      jangdok.position.set(jdx, getJirisanHeight(jdx, jdz), jdz);
      jangdok.rotation.y = c.rot;
      villageGroup.add(jangdok);
    }

    // Subtle rising chimney hearth smoke on 4 cottages
    if (idx === 0 || idx === 1 || idx === 3 || idx === 7) {
      const worldChim = chimneyLocal.clone().applyAxisAngle(new THREE.Vector3(0, 1, 0), c.rot);
      worldChim.add(new THREE.Vector3(c.x, cy, c.z));
      for (let w = 0; w < 3; w++) {
        const puff = new THREE.Mesh(smokeGeo, smokeMat);
        puff.position.copy(worldChim);
        villageGroup.add(puff);
        smokeWisps.push({
          mesh: puff,
          origin: worldChim.clone(),
          phase: w * 0.33 + idx * 0.19,
          speed: 0.18 + (idx % 2) * 0.04,
        });
      }
    }
  });

  // Stone stepping-stone path connecting village plaza, Seodang gate, and footbridge
  const pathPts: [number, number][] = [];
  for (let s = 0; s < 14; s++) {
    const t = s / 13;
    pathPts.push([36.8 - t * 22.5, 16.0 + t * 12.0]);
  }
  for (let s = 0; s < 12; s++) {
    const t = s / 11;
    pathPts.push([34.0 + Math.sin(t * 2.1) * 2.2, 16.5 + t * 24.0]);
  }
  const flagGeo = new THREE.CylinderGeometry(0.65, 0.72, 0.16, 7);
  pathPts.forEach(([px, pz], idx) => {
    const stone = new THREE.Mesh(flagGeo, materials.granite);
    stone.position.set(px, getJirisanHeight(px, pz) + 0.04, pz);
    stone.rotation.y = idx * 1.1;
    stone.scale.set(1.25, 1, 0.9);
    stone.receiveShadow = true;
    villageGroup.add(stone);
  });

  // Secondary Traditional Curved-Giwa Mountain Hanoks (청학동 기와 한옥 3채)
  const hanokSpecs = [
    { x: 60, z: -22, w: 9.2, d: 6.0, h: 2.9, rot: -0.4 },
    { x: 22, z: 10, w: 8.8, d: 5.8, h: 2.8, rot: -0.55 },
    { x: 65, z: 32, w: 9.0, d: 6.0, h: 2.9, rot: -0.35 },
  ];
  hanokSpecs.forEach((hSpec) => {
    const hanok = buildMountainHanok(hSpec.w, hSpec.d, hSpec.h, materials, {
      crimsonPillars: false,
    });
    hanok.position.set(hSpec.x, getJirisanHeight(hSpec.x, hSpec.z), hSpec.z);
    hanok.rotation.y = hSpec.rot;
    villageGroup.add(hanok);
  });

  // Village Entrance Jangseung & Sotdae Guardian Totems (마을 어귀 장승 & 솟대)
  const jangseung = buildJangseungAndSotdae(materials);
  const jx = 16;
  const jz = 48;
  jangseung.position.set(jx, getJirisanHeight(jx, jz), jz);
  jangseung.rotation.y = -0.35;
  villageGroup.add(jangseung);

  // Terraced Jirisan Wild Green Tea Field Hedges (지리산 하동 야생 녹차밭)
  const teaMat = new THREE.MeshStandardMaterial({
    color: 0x2d5827,
    roughness: 0.92,
    metalness: 0.02,
  });
  for (let row = 0; row < 7; row++) {
    const baseZ = 48 + row * 3.8;
    for (let seg = 0; seg < 6; seg++) {
      const tx = 44 + seg * 5.2;
      const tz = baseZ + Math.sin(seg * 0.55 + row * 0.3) * 1.4;
      const ty = getJirisanHeight(tx, tz);
      const bush = new THREE.Mesh(
        new THREE.CapsuleGeometry(0.78, 3.8, 4, 8),
        teaMat
      );
      bush.rotation.z = Math.PI * 0.5;
      bush.rotation.y = 0.2;
      bush.position.set(tx, ty + 0.25, tz);
      bush.castShadow = true;
      bush.receiveShadow = true;
      villageGroup.add(bush);
    }
  }

  // Warm Courtyard Lantern Posts (한지 가로등)
  const lanternPositions: [number, number][] = [
    [33, 12],
    [45, 13],
    [30, 32],
    [41, 35],
    [19, 44],
  ];
  lanternPositions.forEach(([lx, lz]) => {
    const ly = getJirisanHeight(lx, lz);
    const post = new THREE.Mesh(
      new THREE.CylinderGeometry(0.11, 0.14, 3.4, 7),
      materials.royalWood
    );
    post.position.set(lx, ly + 1.5, lz);
    const lamp = new THREE.Mesh(
      new THREE.BoxGeometry(0.52, 0.68, 0.52),
      materials.lanternGlow
    );
    lamp.position.set(lx, ly + 3.25, lz);
    const cap = new THREE.Mesh(
      new THREE.ConeGeometry(0.56, 0.34, 4),
      materials.giwaRoof
    );
    cap.rotation.y = Math.PI * 0.25;
    cap.position.set(lx, ly + 3.74, lz);
    villageGroup.add(post, lamp, cap);
  });

  root.add(villageGroup);

  // =========================================================================
  // 3. SAMSEONGGUNG SACRED STONE PAGODA SANCTUARY (삼성궁 · 마고성 · 깊은 비취 연못)
  // =========================================================================
  const samseongGroup = new THREE.Group();
  samseongGroup.name = 'Samseonggung_Sanctuary';

  // Deep Emerald-Jade Mountain Pond (삼성궁 비취빛 연못)
  const pondShape = new THREE.Shape();
  const pondPts = 28;
  for (let i = 0; i < pondPts; i++) {
    const a = (i / pondPts) * Math.PI * 2;
    const lobe = 1 + Math.sin(a * 2 + 0.5) * 0.14 + Math.cos(a * 3 - 0.8) * 0.08;
    const px = Math.cos(a) * 14.5 * lobe;
    const py = Math.sin(a) * 10.8 * lobe;
    if (i === 0) pondShape.moveTo(px, py);
    else pondShape.lineTo(px, py);
  }
  pondShape.closePath();

  const pondGeo = new THREE.ShapeGeometry(pondShape, 24);
  pondGeo.rotateX(-Math.PI * 0.5);
  const pondWater = new THREE.Mesh(pondGeo, materials.samseongWater);
  pondWater.position.set(-54, 14.15, -3);
  pondWater.receiveShadow = true;
  samseongGroup.add(pondWater);

  // Very deep dark-jade rocky pond bed underneath translucent surface
  const pondBedMat = new THREE.MeshStandardMaterial({
    color: 0x052823,
    roughness: 0.94,
  });
  const pondBed = new THREE.Mesh(pondGeo, pondBedMat);
  pondBed.position.set(-54, 13.3, -3);
  samseongGroup.add(pondBed);

  // Stratified angular alpine granite rock builder (zero glossy balloon spheres!)
  const createStratifiedGraniteGeo = (
    seed: number,
    strataAmp = 0.16,
    baseFlat = 0.25,
    detail = 2
  ): THREE.BufferGeometry => {
    const raw = new THREE.IcosahedronGeometry(1.0, detail);
    const pos = raw.attributes.position;
    for (let i = 0; i < pos.count; i++) {
      const vx = pos.getX(i);
      const vy = pos.getY(i);
      const vz = pos.getZ(i);
      // Angular horizontal granite bedding planes + crisp ridge facets
      const strata = Math.sin(vy * 5.8 + seed * 1.7) * strataAmp;
      const ridge = Math.abs(Math.sin(vx * 2.7 + vz * 2.3 + seed)) * 0.22 - 0.1;
      const chip = Math.cos(vx * 4.5 - vy * 3.1 + seed * 2.9) * 0.08;
      const scale = 1.0 + strata + ridge + chip;
      let ny = vy * scale;
      if (ny < -0.55) {
        ny = -0.55 + (ny + 0.55) * (1.0 - baseFlat);
      }
      // Subtle inward taper toward top so outcrops feel rooted
      const taper = 1.0 - Math.max(0, ny) * 0.16;
      pos.setXYZ(i, vx * scale * taper, ny, vz * scale * taper);
    }
    const geo = raw.index ? raw.toNonIndexed() : raw;
    if (raw.index) raw.dispose();
    geo.computeVertexNormals();
    return geo;
  };

  // Sculpted angular granite embankment boulders rimming pond edge
  const boulderGeo = createStratifiedGraniteGeo(1.3, 0.14, 0.45, 1);
  const pondRimMatrices: THREE.Matrix4[] = [];
  const dummy = new THREE.Object3D();
  for (let i = 0; i < 42; i++) {
    const a = (i / 42) * Math.PI * 2;
    const lobe = 1 + Math.sin(a * 2 + 0.5) * 0.14 + Math.cos(a * 3 - 0.8) * 0.08;
    const bx = -54 + Math.cos(a) * (15.0 * lobe);
    const bz = -3 + Math.sin(a) * (11.3 * lobe);
    const by = 14.08;
    dummy.position.set(bx, by, bz);
    dummy.rotation.set((i % 3) * 0.08, i * 1.1, ((i + 1) % 3) * 0.06);
    dummy.scale.set(
      1.32 + (i % 3) * 0.44,
      0.66 + (i % 4) * 0.22,
      1.18 + ((i + 1) % 3) * 0.36
    );
    dummy.updateMatrix();
    pondRimMatrices.push(dummy.matrix.clone());
  }
  const pondRimRocks = new THREE.InstancedMesh(
    boulderGeo,
    materials.mountainStone,
    pondRimMatrices.length
  );
  pondRimMatrices.forEach((m, idx) => pondRimRocks.setMatrixAt(idx, m));
  pondRimRocks.castShadow = true;
  pondRimRocks.receiveShadow = true;
  samseongGroup.add(pondRimRocks);

  // Organic Hand-Stacked Hero Doltap Pagodas (삼성궁 자연석 돌탑 10기)
  const heroDoltapSpecs: { x: number; z: number; r: number; h: number; niche?: boolean }[] = [
    { x: -39, z: -9, r: 2.3, h: 7.2, niche: true },
    { x: -43, z: -15, r: 2.0, h: 6.2 },
    { x: -49, z: -17, r: 2.5, h: 8.0, niche: true },
    { x: -67, z: -12, r: 2.2, h: 6.9 },
    { x: -71, z: -3, r: 2.55, h: 8.3, niche: true },
    { x: -67, z: 7, r: 2.05, h: 6.4 },
    { x: -57, z: 11, r: 2.35, h: 7.4, niche: true },
    { x: -46, z: 10, r: 1.9, h: 5.9 },
    { x: -36, z: 3, r: 2.15, h: 6.8 },
    { x: -35, z: 13, r: 1.95, h: 6.0 },
  ];

  heroDoltapSpecs.forEach((d, idx) => {
    const tower = buildHeroDoltap(d.r, d.h, materials, idx * 2.17, Boolean(d.niche));
    tower.position.set(d.x, getJirisanHeight(d.x, d.z), d.z);
    samseongGroup.add(tower);
  });

  // Instanced Field of 36 Irregular Stacked Stone Cairns (솟대 돌탑 군락)
  const doltapInstGeo = new THREE.CylinderGeometry(0.38, 1.5, 4.6, 10, 7);
  const instPos = doltapInstGeo.attributes.position;
  for (let i = 0; i < instPos.count; i++) {
    const px = instPos.getX(i);
    const py = instPos.getY(i);
    const pz = instPos.getZ(i);
    const ang = Math.atan2(pz, px);
    const courseStep = 1 + Math.sin(py * 6.5) * 0.1 + Math.cos(ang * 4 + py * 3.1) * 0.06;
    instPos.setXYZ(i, px * courseStep, py + 2.0, pz * courseStep);
  }
  doltapInstGeo.computeVertexNormals();

  const doltapCoords: [number, number, number, number][] = [];
  for (let i = 0; i < 36; i++) {
    const angle = (i / 36) * Math.PI * 2 + 0.17;
    const ring = i % 2 === 0 ? 1.0 : 1.32;
    const rx = -54 + Math.cos(angle) * (20.5 * ring + (i % 3) * 1.8);
    const rz = -3 + Math.sin(angle) * (16.5 * ring + ((i + 1) % 3) * 1.6);
    if (Math.hypot(rx + 62, rz + 24) < 10.5) continue;
    if (Math.hypot(rx + 34, rz - 8) < 5.5) continue;
    const scR = 0.7 + ((i * 17) % 10) * 0.06;
    const scH = 0.76 + ((i * 23) % 11) * 0.072;
    doltapCoords.push([rx, rz, scR, scH]);
  }

  const instDoltap = new THREE.InstancedMesh(
    doltapInstGeo,
    materials.doltapStone,
    doltapCoords.length
  );
  doltapCoords.forEach(([dx, dz, scR, scH], idx) => {
    const dy = getJirisanHeight(dx, dz) - 0.55;
    dummy.position.set(dx, dy, dz);
    dummy.rotation.set(Math.sin(idx) * 0.03, idx * 0.85, Math.cos(idx) * 0.03);
    dummy.scale.set(scR, scH, scR);
    dummy.updateMatrix();
    instDoltap.setMatrixAt(idx, dummy.matrix);
  });
  instDoltap.castShadow = true;
  instDoltap.receiveShadow = true;
  samseongGroup.add(instDoltap);

  // Samseonggung Megalith Stone Arch Gate & Rampart Wall (마고성 돌문 & 성곽)
  const archX = -34;
  const archZ = 8;
  const archY = getJirisanHeight(archX, archZ);
  const megalithGate = new THREE.Group();
  megalithGate.position.set(archX, archY, archZ);
  megalithGate.rotation.y = 0.95;

  const pierL = new THREE.Mesh(
    new THREE.CylinderGeometry(1.15, 1.55, 5.2, 8),
    materials.doltapStone
  );
  pierL.position.set(-2.4, 2.2, 0);
  pierL.castShadow = true;
  const pierR = pierL.clone();
  pierR.position.x = 2.4;

  const lintel = new THREE.Mesh(
    new THREE.BoxGeometry(7.2, 1.45, 2.2),
    materials.doltapStone
  );
  lintel.position.set(0, 5.15, 0);
  lintel.castShadow = true;

  const archCrown = new THREE.Mesh(
    new THREE.DodecahedronGeometry(1.1, 0),
    materials.doltapStone
  );
  archCrown.scale.set(1.2, 1.35, 1.0);
  archCrown.position.set(0, 6.55, 0);

  megalithGate.add(pierL, pierR, lintel, archCrown);
  samseongGroup.add(megalithGate);

  for (let w = 0; w < 9; w++) {
    const a = -0.55 + w * 0.24;
    const wx = -54 + Math.cos(a) * 24.5;
    const wz = -3 + Math.sin(a) * 19.5;
    if (Math.hypot(wx - archX, wz - archZ) < 4.8) continue;
    const wy = getJirisanHeight(wx, wz);
    const rampart = new THREE.Mesh(
      new THREE.BoxGeometry(5.6, 3.2, 1.45),
      materials.doltapStone
    );
    rampart.position.set(wx, wy + 0.6, wz);
    rampart.rotation.y = -a + Math.PI * 0.5;
    rampart.castShadow = true;
    rampart.receiveShadow = true;
    samseongGroup.add(rampart);
  }

  // Baedalseongjeon Sanctuary Pavilion (배달성전)
  const baedalSignMat = createSignboardMaterial('배달성전', '#1d1c19', '#ebd294', '#7a6334');
  const sanctuaryHall = buildMountainHanok(11.8, 7.6, 3.2, materials, {
    crimsonPillars: true,
    signMaterial: baedalSignMat,
  });
  sanctuaryHall.position.set(-62, getJirisanHeight(-62, -24), -24);
  sanctuaryHall.rotation.y = 0.34;
  samseongGroup.add(sanctuaryHall);

  root.add(samseongGroup);

  // =========================================================================
  // 4. SCULPTED CHEONGHAK WATERFALL GORGE, MIST, STREAM & FOOTBRIDGE
  // =========================================================================
  const valleyGroup = new THREE.Group();
  valleyGroup.name = 'Cheonghak_Valley_Waterfall';

  // Cheonghak Mountain Stream Ribbon following getCheonghakStreamX(z)
  const streamLenSegs = 68;
  const streamWidth = 7.6;
  const streamGeo = new THREE.PlaneGeometry(streamWidth, 180, 8, streamLenSegs);
  streamGeo.rotateX(-Math.PI * 0.5);
  const sPos = streamGeo.attributes.position;
  for (let i = 0; i < sPos.count; i++) {
    const localX = sPos.getX(i);
    const localZ = sPos.getZ(i);
    const worldZ = localZ + 42;
    const cx = getCheonghakStreamX(worldZ);
    const waterY = 3.58 - smoothstep(-48, 130, worldZ) * 2.15;
    sPos.setXYZ(i, cx + localX, waterY, worldZ);
  }
  streamGeo.computeVertexNormals();
  const streamMesh = new THREE.Mesh(streamGeo, materials.samseongWater);
  streamMesh.receiveShadow = true;
  valleyGroup.add(streamMesh);

  // Dark wet rocky stream bed beneath translucent stream water
  const streamBedMat = new THREE.MeshStandardMaterial({
    color: 0x162220,
    roughness: 0.96,
  });
  const streamBed = new THREE.Mesh(streamGeo, streamBedMat);
  streamBed.position.y = -0.55;
  valleyGroup.add(streamBed);

  // Rushing aerated waterfall canvas texture with crisp soft-edged streaks
  const wfCanvas = document.createElement('canvas');
  wfCanvas.width = 256;
  wfCanvas.height = 512;
  const wfCtx = wfCanvas.getContext('2d')!;
  wfCtx.clearRect(0, 0, 256, 512);
  const wfBase = wfCtx.createLinearGradient(0, 0, 256, 0);
  wfBase.addColorStop(0.0, 'rgba(200, 232, 230, 0.0)');
  wfBase.addColorStop(0.14, 'rgba(130, 200, 198, 0.65)');
  wfBase.addColorStop(0.5, 'rgba(244, 252, 252, 0.94)');
  wfBase.addColorStop(0.86, 'rgba(130, 200, 198, 0.65)');
  wfBase.addColorStop(1.0, 'rgba(200, 232, 230, 0.0)');
  wfCtx.fillStyle = wfBase;
  wfCtx.fillRect(0, 0, 256, 512);

  let wfSeed = 19283;
  const wfRand = () => {
    wfSeed = (wfSeed * 1664525 + 1013904223) % 4294967296;
    return wfSeed / 4294967296;
  };
  for (let s = 0; s < 220; s++) {
    const sx = 18 + wfRand() * 220;
    const sy = wfRand() * 512;
    const sw = 1.5 + wfRand() * 4.5;
    const sh = 42 + wfRand() * 140;
    wfCtx.fillStyle =
      s % 3 === 0 ? 'rgba(255,255,255,0.78)' : 'rgba(62, 134, 132, 0.32)';
    wfCtx.fillRect(sx, sy, sw, sh);
    if (sy + sh > 512) wfCtx.fillRect(sx, sy - 512, sw, sh);
  }
  const wfTex = new THREE.CanvasTexture(wfCanvas);
  wfTex.wrapS = THREE.RepeatWrapping;
  wfTex.wrapT = THREE.RepeatWrapping;
  wfTex.colorSpace = THREE.SRGBColorSpace;

  const waterfallMat = new THREE.MeshStandardMaterial({
    map: wfTex,
    color: 0xeefcfc,
    emissive: 0x3b8482,
    emissiveIntensity: 0.22,
    roughness: 0.18,
    metalness: 0.05,
    transparent: true,
    opacity: 0.9,
    depthWrite: false,
    side: THREE.DoubleSide,
  });

  // Weathered mossy alpine granite cliff material (natural dark granite tone, zero chalky limestone!)
  const wetCliffMat = new THREE.MeshStandardMaterial({
    map: materials.jirisanTerrain.map,
    bumpMap: materials.jirisanTerrain.bumpMap,
    bumpScale: 0.48,
    color: 0x45473f,
    roughness: 0.9,
    metalness: 0.01,
  });

  // Curved cascading sheet helper so waterfall bows forward over granite ledge naturally
  const createCurvedCascadeGeo = (w: number, h: number, bow: number): THREE.BufferGeometry => {
    const g = new THREE.PlaneGeometry(w, h, 10, 14);
    const p = g.attributes.position;
    for (let i = 0; i < p.count; i++) {
      const vx = p.getX(i);
      const vy = p.getY(i);
      const vNorm = (vy / h) + 0.5; // 0 bottom .. 1 top
      const archZ = Math.sin(vNorm * Math.PI) * bow;
      const edgeCurl = Math.pow(Math.abs(vx) / (w * 0.5), 2) * -0.45;
      p.setZ(i, archZ + edgeCurl);
    }
    g.computeVertexNormals();
    return g;
  };

  // Upper cascade sheet bowing gracefully from upper rocky lip
  const wfUpper = new THREE.Mesh(createCurvedCascadeGeo(4.8, 10.5, 1.3), waterfallMat);
  wfUpper.position.set(-19, 19.6, -53.2);
  wfUpper.rotation.x = -0.26;
  valleyGroup.add(wfUpper);

  // Layered angular stratified granite cliff geometry (never round black spheres)
  const cliffRockGeo = createStratifiedGraniteGeo(4.7, 0.2, 0.5, 2);
  const shelfGeo = createStratifiedGraniteGeo(9.2, 0.14, 0.65, 2);

  // Mid rocky splash shelf tucked slightly *behind* the water veil (never occluding it!)
  const shelfCrag = new THREE.Mesh(shelfGeo, wetCliffMat);
  shelfCrag.position.set(-19, 14.3, -54.2);
  shelfCrag.scale.set(6.2, 2.2, 3.0);
  valleyGroup.add(shelfCrag);

  // Main roaring lower cascade curtain plunging into emerald plunge pool
  const wfLower = new THREE.Mesh(createCurvedCascadeGeo(6.4, 12.6, 1.8), waterfallMat);
  wfLower.position.set(-19, 9.6, -49.2);
  wfLower.rotation.x = -0.18;
  valleyGroup.add(wfLower);

  // Broad, tiered weathered granite gorge walls flanking LEFT & RIGHT of waterfall
  const cliffRockCoords: [number, number, number, number, number, number, number][] = [
    [-27.5, 8.2, -50.2, 7.2, 7.6, 6.4, 0.2],
    [-10.5, 8.6, -50.2, 7.0, 7.8, 6.2, -0.3],
    [-33.5, 7.4, -47.6, 6.6, 5.4, 5.6, 0.8],
    [-4.8, 7.6, -47.8, 6.4, 5.2, 5.4, -0.7],
    [-28.8, 16.8, -55.4, 7.8, 7.4, 6.8, 1.1],
    [-9.2, 17.2, -55.4, 7.6, 7.6, 6.6, -1.0],
    [-25.8, 24.0, -58.2, 7.2, 5.2, 6.0, 0.4],
    [-12.2, 24.2, -58.2, 7.0, 5.4, 6.0, -0.5],
    [-19.0, 25.0, -60.2, 9.4, 4.8, 5.6, 0.1], // recessed crest behind upper lip
    [-19.0, 9.8, -55.2, 6.8, 8.6, 3.8, 0.0], // recessed dark slate backing wall behind lower cascade
  ];
  cliffRockCoords.forEach(([rx, ry, rz, sx, sy, sz, rotY], i) => {
    const crag = new THREE.Mesh(i % 3 === 0 ? shelfGeo : cliffRockGeo, wetCliffMat);
    crag.position.set(rx, ry, rz);
    crag.scale.set(sx, sy, sz);
    crag.rotation.set(((i % 2) - 0.5) * 0.12, rotY, ((i % 3) - 1) * 0.08);
    crag.castShadow = true;
    crag.receiveShadow = true;
    valleyGroup.add(crag);
  });

  // Emerald plunge pool surface
  const plungePool = new THREE.Mesh(
    new THREE.CircleGeometry(9.6, 26),
    materials.samseongWater
  );
  plungePool.rotation.x = -Math.PI * 0.5;
  plungePool.position.set(-19, 3.68, -44.2);
  valleyGroup.add(plungePool);

  // Billowing translucent plunge-pool mist puffs (폭포 물안개)
  const mistCanvas = document.createElement('canvas');
  mistCanvas.width = 128;
  mistCanvas.height = 128;
  const mCtx = mistCanvas.getContext('2d')!;
  const mGrad = mCtx.createRadialGradient(64, 64, 6, 64, 64, 60);
  mGrad.addColorStop(0, 'rgba(244, 252, 252, 0.78)');
  mGrad.addColorStop(0.5, 'rgba(222, 244, 244, 0.34)');
  mGrad.addColorStop(1, 'rgba(220, 242, 242, 0.0)');
  mCtx.fillStyle = mGrad;
  mCtx.fillRect(0, 0, 128, 128);
  const mistTex = new THREE.CanvasTexture(mistCanvas);
  const mistMat = new THREE.MeshBasicMaterial({
    map: mistTex,
    transparent: true,
    opacity: 0.48,
    depthWrite: false,
    side: THREE.DoubleSide,
  });

  interface MistPuff {
    mesh: THREE.Mesh;
    baseY: number;
    baseScale: number;
    phase: number;
  }
  const mistPuffs: MistPuff[] = [];
  const mistGeo = new THREE.PlaneGeometry(5.8, 4.4);
  const mistCoords: [number, number, number, number][] = [
    [-19.0, 5.2, -46.8, 1.35],
    [-21.8, 4.8, -46.2, 1.15],
    [-16.2, 4.9, -46.0, 1.1],
    [-19.2, 6.4, -47.6, 1.05],
    [-19.0, 14.8, -51.4, 0.85],
  ];
  mistCoords.forEach(([mx, my, mz, sc], i) => {
    const m = new THREE.Mesh(mistGeo, mistMat);
    m.position.set(mx, my, mz);
    m.scale.setScalar(sc);
    valleyGroup.add(m);
    mistPuffs.push({ mesh: m, baseY: my, baseScale: sc, phase: i * 1.4 });
  });

  // Partially submerged weathered angular valley boulders lining both stream banks
  const streamBoulderMats: THREE.Matrix4[] = [];
  for (let i = 0; i < 64; i++) {
    const bz = -44 + i * 2.65;
    const cx = getCheonghakStreamX(bz);
    const side = i % 2 === 0 ? -1 : 1;
    const offset = i % 5 === 0 ? 2.6 : 4.1 + ((i * 13) % 5) * 0.65;
    const bx = cx + side * offset;
    const by = getJirisanHeight(bx, bz) - 0.14;
    dummy.position.set(bx, by, bz);
    dummy.rotation.set(((i % 3) - 1) * 0.12, i * 1.2, ((i % 2) - 0.5) * 0.1);
    const sc = 0.78 + ((i * 7) % 6) * 0.3;
    dummy.scale.set(sc * 1.38, sc * 0.62, sc * 1.22);
    dummy.updateMatrix();
    streamBoulderMats.push(dummy.matrix.clone());
  }
  const riverRockMat = new THREE.MeshStandardMaterial({
    map: materials.jirisanTerrain.map,
    bumpMap: materials.jirisanTerrain.bumpMap,
    bumpScale: 0.36,
    color: 0x4b4c45,
    roughness: 0.88,
    metalness: 0.01,
  });
  const streamBoulders = new THREE.InstancedMesh(
    boulderGeo,
    riverRockMat,
    streamBoulderMats.length
  );
  streamBoulderMats.forEach((m, idx) => streamBoulders.setMatrixAt(idx, m));
  streamBoulders.castShadow = true;
  streamBoulders.receiveShadow = true;
  valleyGroup.add(streamBoulders);

  // Graceful Arched Wooden Footbridge (청학 계곡 아치 목교)
  const bridgeZ = 26;
  const bridgeX = getCheonghakStreamX(bridgeZ);
  const bridgeY = 3.05;
  const bridge = new THREE.Group();
  bridge.position.set(bridgeX, bridgeY, bridgeZ);
  bridge.rotation.y = -0.14;

  const span = 14.8;
  const plankCount = 24;
  for (let i = 0; i <= plankCount; i++) {
    const t = i / plankCount - 0.5;
    const px = t * span;
    const archY = Math.cos(t * Math.PI) * 1.95;
    const slopeAngle = -Math.sin(t * Math.PI) * 0.36;

    const plank = new THREE.Mesh(
      new THREE.BoxGeometry(0.68, 0.22, 3.4),
      materials.woodDeck
    );
    plank.position.set(px, archY, 0);
    plank.rotation.z = slopeAngle;
    plank.castShadow = true;
    plank.receiveShadow = true;
    bridge.add(plank);

    if (i % 3 === 0) {
      for (const rz of [-1.52, 1.52]) {
        const rPost = new THREE.Mesh(
          new THREE.BoxGeometry(0.16, 1.25, 0.16),
          materials.royalWood
        );
        rPost.position.set(px, archY + 0.65, rz);
        rPost.castShadow = true;
        bridge.add(rPost);
      }
    }
  }

  const archPtsL: THREE.Vector3[] = [];
  const archPtsR: THREE.Vector3[] = [];
  const railPtsL: THREE.Vector3[] = [];
  const railPtsR: THREE.Vector3[] = [];
  for (let i = 0; i <= 16; i++) {
    const t = i / 16 - 0.5;
    const px = t * span;
    const ay = Math.cos(t * Math.PI) * 1.95;
    archPtsL.push(new THREE.Vector3(px, ay - 0.22, -1.45));
    archPtsR.push(new THREE.Vector3(px, ay - 0.22, 1.45));
    railPtsL.push(new THREE.Vector3(px, ay + 1.22, -1.52));
    railPtsR.push(new THREE.Vector3(px, ay + 1.22, 1.52));
  }
  [archPtsL, archPtsR].forEach((pts) => {
    const beam = new THREE.Mesh(
      new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 20, 0.2, 7, false),
      materials.royalWood
    );
    beam.castShadow = true;
    bridge.add(beam);
  });
  [railPtsL, railPtsR].forEach((pts) => {
    const rail = new THREE.Mesh(
      new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 20, 0.1, 7, false),
      materials.pillarCrimson
    );
    rail.castShadow = true;
    bridge.add(rail);
  });

  for (const ax of [-span * 0.52, span * 0.52]) {
    const abutment = new THREE.Mesh(
      new THREE.BoxGeometry(2.4, 3.2, 4.2),
      materials.doltapStone
    );
    abutment.position.set(ax, -1.1, 0);
    abutment.receiveShadow = true;
    bridge.add(abutment);
  }
  valleyGroup.add(bridge);

  // Cheonghakjeong Cliffside Lookout Pavilion (청학정)
  const pavX = -20;
  const pavZ = 44;
  const pavY = getJirisanHeight(pavX, pavZ);
  const pavilion = new THREE.Group();
  pavilion.position.set(pavX, pavY, pavZ);
  pavilion.rotation.y = 0.28;

  const pavPlinth = new THREE.Mesh(
    new THREE.BoxGeometry(6.4, 3.4, 6.4),
    materials.doltapStone
  );
  pavPlinth.position.y = -1.1;
  pavPlinth.receiveShadow = true;
  pavilion.add(pavPlinth);

  const pavDeck = new THREE.Mesh(
    new THREE.BoxGeometry(5.8, 0.28, 5.8),
    materials.woodDeck
  );
  pavDeck.position.y = 0.72;
  pavilion.add(pavDeck);

  for (const px of [-2.4, 2.4]) {
    for (const pz of [-2.4, 2.4]) {
      const col = new THREE.Mesh(
        new THREE.CylinderGeometry(0.18, 0.2, 3.1, 10),
        materials.pillarCrimson
      );
      col.position.set(px, 2.3, pz);
      col.castShadow = true;
      pavilion.add(col);
    }
  }
  const pavRoof = createKoreanRoof(7.4, 7.4, 2.3, materials, {
    isPaljak: false,
    ridgeLengthRatio: 0.15,
    eavesFlare: 0.45,
    showJapsang: false,
  });
  pavRoof.position.y = 3.82;
  pavilion.add(pavRoof);
  valleyGroup.add(pavilion);

  root.add(valleyGroup);

  // =========================================================================
  // 5. CHEONWANGBONG SUMMIT CRAGS, STELE & VISIBLE JIRISAN CLOUD SEA (운해)
  // =========================================================================
  const summitGroup = new THREE.Group();
  summitGroup.name = 'Jirisan_Cheonwangbong_Summit';

  const peakX = 0;
  const peakZ = -148;
  const peakY = getJirisanHeight(peakX, peakZ);

  // Broad stratified granite summit bedrock outcrops sunk deeply into the ridge (ZERO floating rocks!)
  const angularCragGeo = createStratifiedGraniteGeo(7.1, 0.16, 0.55, 2);
  const summitRockMat = new THREE.MeshStandardMaterial({
    map: materials.jirisanTerrain.map,
    bumpMap: materials.jirisanTerrain.bumpMap,
    bumpScale: 0.48,
    color: 0x5c5a52,
    roughness: 0.94,
    metalness: 0.01,
  });
  const cragConfigs: [number, number, number, number, number][] = [
    [0, -148, 12.2, 5.4, 9.8],
    [-11.5, -146.5, 9.4, 4.8, 7.6],
    [12.2, -147.2, 9.8, 4.6, 7.8],
    [3.2, -155.5, 10.6, 5.8, 8.2],
    [-98, -138, 11.4, 4.6, 8.8],
    [94, -134, 11.0, 4.4, 8.4],
    [-46, -142, 9.2, 3.8, 7.0],
    [48, -140, 9.0, 4.0, 6.8],
  ];
  cragConfigs.forEach(([cx, cz, sx, sy, sz], i) => {
    const cy = getJirisanHeight(cx, cz);
    const rock = new THREE.Mesh(angularCragGeo, summitRockMat);
    rock.position.set(cx, cy - sy * 0.56, cz);
    rock.scale.set(sx, sy, sz);
    rock.rotation.set(((i % 2) - 0.5) * 0.08, i * 0.85, ((i % 3) - 1) * 0.06);
    rock.castShadow = true;
    rock.receiveShadow = true;
    summitGroup.add(rock);
  });

  // Cheonwangbong Summit Marker Stele (지리산 천왕봉 정상석 1,915m)
  const steleCanvas = document.createElement('canvas');
  steleCanvas.width = 256;
  steleCanvas.height = 512;
  const sCtx = steleCanvas.getContext('2d')!;
  sCtx.fillStyle = '#4c4a46';
  sCtx.fillRect(0, 0, 256, 512);
  let stSeed = 51521;
  const stRand = () => {
    stSeed = (stSeed * 1664525 + 1013904223) % 4294967296;
    return stSeed / 4294967296;
  };
  for (let i = 0; i < 650; i++) {
    sCtx.fillStyle = i % 2 === 0 ? 'rgba(220,218,210,0.14)' : 'rgba(22,22,20,0.22)';
    sCtx.fillRect(stRand() * 256, stRand() * 512, 3 + stRand() * 5, 2 + stRand() * 4);
  }
  sCtx.fillStyle = '#f2efe6';
  sCtx.font = 'bold 46px "Noto Serif KR", Georgia, serif';
  sCtx.textAlign = 'center';
  sCtx.fillText('智', 128, 88);
  sCtx.fillText('異', 128, 148);
  sCtx.fillText('山', 128, 208);
  sCtx.font = 'bold 52px "Noto Serif KR", Georgia, serif';
  sCtx.fillText('天', 128, 286);
  sCtx.fillText('王', 128, 350);
  sCtx.fillText('峯', 128, 414);
  sCtx.font = 'bold 28px sans-serif';
  sCtx.fillStyle = '#dfd9c4';
  sCtx.fillText('1,915m', 128, 474);

  const steleTex = new THREE.CanvasTexture(steleCanvas);
  steleTex.colorSpace = THREE.SRGBColorSpace;
  const steleMat = new THREE.MeshStandardMaterial({
    map: steleTex,
    roughness: 0.88,
  });

  // Natural bedrock plinth stones anchoring the summit stele
  const steleFootingCoords: [number, number, number, number, number, number][] = [
    [0, 0.2, 0, 3.8, 1.4, 2.8],
    [-2.4, -0.2, 0.6, 2.6, 1.2, 2.2],
    [2.5, -0.1, -0.4, 2.4, 1.3, 2.1],
    [0.2, -0.3, 1.6, 2.8, 1.0, 2.0],
  ];
  steleFootingCoords.forEach(([fx, fy, fz, sx, sy, sz], i) => {
    const baseStone = new THREE.Mesh(boulderGeo, summitRockMat);
    baseStone.position.set(peakX + fx, peakY + fy + 1.0, peakZ + 2.4 + fz);
    baseStone.scale.set(sx, sy, sz);
    baseStone.rotation.y = i * 1.1;
    summitGroup.add(baseStone);
  });

  const stele = new THREE.Mesh(new THREE.BoxGeometry(2.8, 6.2, 1.4), steleMat);
  stele.position.set(peakX, peakY + 4.3, peakZ + 2.4);
  stele.castShadow = true;
  summitGroup.add(stele);

  // Soft Gaussian Feathered Jirisan Sea of Clouds (지리산 운해) drifting inside valley saddles
  const cloudGroup = new THREE.Group();
  cloudGroup.name = 'Jirisan_Cloud_Sea';

  const cloudTexCanvas = document.createElement('canvas');
  cloudTexCanvas.width = 256;
  cloudTexCanvas.height = 128;
  const cCtx = cloudTexCanvas.getContext('2d')!;
  cCtx.clearRect(0, 0, 256, 128);
  const drawSoftCloudLobe = (cx: number, cy: number, rx: number, ry: number, alpha: number) => {
    cCtx.save();
    cCtx.translate(cx, cy);
    cCtx.scale(rx, ry);
    const g = cCtx.createRadialGradient(0, 0, 0.05, 0, 0, 1.0);
    g.addColorStop(0.0, `rgba(255, 252, 246, ${alpha})`);
    g.addColorStop(0.45, `rgba(238, 243, 249, ${alpha * 0.55})`);
    g.addColorStop(0.8, `rgba(226, 236, 246, ${alpha * 0.14})`);
    g.addColorStop(1.0, 'rgba(226, 236, 246, 0.0)');
    cCtx.fillStyle = g;
    cCtx.beginPath();
    cCtx.arc(0, 0, 1.0, 0, Math.PI * 2);
    cCtx.fill();
    cCtx.restore();
  };
  drawSoftCloudLobe(128, 64, 72, 34, 0.65);
  drawSoftCloudLobe(84, 68, 52, 26, 0.45);
  drawSoftCloudLobe(172, 68, 52, 26, 0.45);
  drawSoftCloudLobe(116, 52, 44, 24, 0.4);
  drawSoftCloudLobe(148, 56, 40, 22, 0.35);

  const cloudTex = new THREE.CanvasTexture(cloudTexCanvas);
  cloudTex.colorSpace = THREE.SRGBColorSpace;

  const cloudMat = new THREE.MeshBasicMaterial({
    map: cloudTex,
    transparent: true,
    opacity: 0.64,
    depthWrite: false,
    fog: true,
    side: THREE.DoubleSide,
  });

  interface CloudPuff {
    mesh: THREE.Mesh;
    baseX: number;
    speed: number;
    amp: number;
    phase: number;
  }
  const cloudPuffs: CloudPuff[] = [];
  const cloudPlaneGeo = new THREE.PlaneGeometry(74, 22);

  // Layered soft ribbon clouds clearly visible along mid-mountain saddles & behind village ridges
  const cloudPlacements: [number, number, number, number][] = [
    [-98, 36, -78, 1.35],
    [-54, 34, -84, 1.45],
    [14, 33, -82, 1.3],
    [64, 35, -80, 1.42],
    [108, 36, -86, 1.25],
    [-76, 44, -104, 1.5],
    [-30, 42, -102, 1.35],
    [34, 42, -102, 1.38],
    [80, 44, -106, 1.45],
    [-52, 52, -124, 1.4],
    [48, 51, -124, 1.4],
  ];

  cloudPlacements.forEach(([cx, cy, cz, scale], i) => {
    const puff = new THREE.Mesh(cloudPlaneGeo, cloudMat);
    puff.position.set(cx, cy, cz);
    puff.scale.set(scale, scale * 0.78, 1);
    puff.rotation.x = -0.18;
    cloudGroup.add(puff);
    cloudPuffs.push({
      mesh: puff,
      baseX: cx,
      speed: 0.14 + (i % 4) * 0.032,
      amp: 6.8 + (i % 3) * 2.8,
      phase: i * 0.9,
    });
  });

  summitGroup.add(cloudGroup);
  root.add(summitGroup);

  // =========================================================================
  // 6. DENSE MULTI-SPECIES JIRISAN ALPINE FOREST (적송 · 가을 단풍 · 구상나무)
  // =========================================================================
  const isClearOfStructures = (x: number, z: number): boolean => {
    if (z > -54 && Math.abs(x - getCheonghakStreamX(z)) < 8.8) return false;
    if (Math.hypot(x + 19, z + 52) < 15.0) return false;
    if (Math.hypot((x + 54) / 21, (z + 3) / 17) < 1.0) return false;
    if (Math.hypot(x + 62, z + 24) < 11.2) return false;
    if (Math.hypot(x - 40, z - 4) < 14.8) return false;
    for (const c of chogaSpecs) {
      if (Math.hypot(x - c.x, z - c.z) < 7.8) return false;
    }
    for (const hSpec of hanokSpecs) {
      if (Math.hypot(x - hSpec.x, z - hSpec.z) < 9.2) return false;
    }
    if (Math.hypot(x - pavX, z - pavZ) < 7.5) return false;
    if (Math.hypot(x - bridgeX, z - bridgeZ) < 11.5) return false;
    if (getJirisanHeight(x, z) > 61) return false;
    if (x > 40 && x < 78 && z > 44 && z < 76) return false;
    return true;
  };

  let seed = 91573;
  const nextRand = (): number => {
    seed = (seed * 1664525 + 1013904223) % 4294967296;
    return seed / 4294967296;
  };

  const pineTransforms: THREE.Matrix4[] = [];
  const mapleTransforms: THREE.Matrix4[] = [];
  const mapleColors: THREE.Color[] = [];
  const firTransforms: THREE.Matrix4[] = [];

  const autumnPalette = [
    new THREE.Color(0x1f4522),
    new THREE.Color(0x325626),
    new THREE.Color(0xa63119),
    new THREE.Color(0xbe551c),
    new THREE.Color(0xc28a22),
    new THREE.Color(0x7c2016),
    new THREE.Color(0x4c6128),
  ];

  // ~420 Korean Red Pines (적송) blanketing valley rim & mid-mountain slopes
  for (let i = 0; i < 1050 && pineTransforms.length < 420; i++) {
    const tx = (nextRand() - 0.5) * 340;
    const tz = -148 + nextRand() * 246;
    if (!isClearOfStructures(tx, tz)) continue;
    const ty = getJirisanHeight(tx, tz);
    if (ty < 3.0 || ty > 48) continue;

    const sc = 1.05 + nextRand() * 1.15;
    dummy.position.set(tx, ty - 0.55, tz);
    dummy.rotation.set(0, nextRand() * Math.PI * 2, 0);
    dummy.scale.setScalar(sc);
    dummy.updateMatrix();
    pineTransforms.push(dummy.matrix.clone());
  }

  // ~340 Autumn Maples & Deciduous Oaks (단풍 & 활엽수) in lush multi-color bands
  for (let i = 0; i < 860 && mapleTransforms.length < 340; i++) {
    const tx = (nextRand() - 0.5) * 320;
    const tz = -126 + nextRand() * 224;
    if (!isClearOfStructures(tx, tz)) continue;
    const ty = getJirisanHeight(tx, tz);
    if (ty < 3.0 || ty > 49) continue;

    const sc = 1.05 + nextRand() * 1.1;
    dummy.position.set(tx, ty - 0.45, tz);
    dummy.rotation.set(0, nextRand() * Math.PI * 2, 0);
    dummy.scale.setScalar(sc);
    dummy.updateMatrix();
    mapleTransforms.push(dummy.matrix.clone());

    const colIdx = Math.floor(nextRand() * autumnPalette.length);
    mapleColors.push(autumnPalette[colIdx]);
  }

  // ~220 Sub-Alpine Korean Firs (구상나무) lining higher cool ridges below rocky peaks
  for (let i = 0; i < 800 && firTransforms.length < 220; i++) {
    const tx = (nextRand() - 0.5) * 340;
    const tz = -156 + nextRand() * 165;
    if (!isClearOfStructures(tx, tz)) continue;
    const ty = getJirisanHeight(tx, tz);
    if (ty < 28 || ty > 60) continue;

    const sc = 1.0 + nextRand() * 1.15;
    dummy.position.set(tx, ty - 0.5, tz);
    dummy.rotation.set(0, nextRand() * Math.PI * 2, 0);
    dummy.scale.setScalar(sc);
    dummy.updateMatrix();
    firTransforms.push(dummy.matrix.clone());
  }

  const pineTrunkGeo = createKoreanPineTrunkGeometry();
  const pineCrownGeo = createKoreanPineCrownGeometry();
  const pineTrunks = new THREE.InstancedMesh(pineTrunkGeo, materials.treeBark, pineTransforms.length);
  const pineCrowns = new THREE.InstancedMesh(pineCrownGeo, materials.pineNeedles, pineTransforms.length);
  pineTransforms.forEach((m, idx) => {
    pineTrunks.setMatrixAt(idx, m);
    pineCrowns.setMatrixAt(idx, m);
  });
  pineTrunks.castShadow = true;
  pineCrowns.castShadow = true;
  pineCrowns.receiveShadow = true;
  root.add(pineTrunks, pineCrowns);

  const mapleTrunkGeo = createRealisticBroadleafTrunkGeometry();
  const mapleCrownGeo = createRealisticBroadleafCrownGeometry();
  const mapleLeafMat = new THREE.MeshStandardMaterial({
    map: materials.leafCanopy.map,
    bumpMap: materials.leafCanopy.bumpMap,
    bumpScale: 0.035,
    color: 0xffffff,
    roughness: 0.82,
    metalness: 0.01,
  });

  const mapleTrunks = new THREE.InstancedMesh(mapleTrunkGeo, materials.treeBark, mapleTransforms.length);
  const mapleCrowns = new THREE.InstancedMesh(mapleCrownGeo, mapleLeafMat, mapleTransforms.length);
  mapleTransforms.forEach((m, idx) => {
    mapleTrunks.setMatrixAt(idx, m);
    mapleCrowns.setMatrixAt(idx, m);
    mapleCrowns.setColorAt(idx, mapleColors[idx]);
  });
  if (mapleCrowns.instanceColor) mapleCrowns.instanceColor.needsUpdate = true;
  mapleTrunks.castShadow = true;
  mapleCrowns.castShadow = true;
  mapleCrowns.receiveShadow = true;
  root.add(mapleTrunks, mapleCrowns);

  const firTrunkGeo = createKoreanFirTrunkGeometry();
  const firCrownGeo = createKoreanFirCrownGeometry();
  const firNeedleMat = new THREE.MeshStandardMaterial({
    map: materials.leafCanopy.map,
    color: 0x20422b,
    roughness: 0.88,
    metalness: 0.01,
  });
  const firTrunks = new THREE.InstancedMesh(firTrunkGeo, materials.treeBark, firTransforms.length);
  const firCrowns = new THREE.InstancedMesh(firCrownGeo, firNeedleMat, firTransforms.length);
  firTransforms.forEach((m, idx) => {
    firTrunks.setMatrixAt(idx, m);
    firCrowns.setMatrixAt(idx, m);
  });
  firCrowns.castShadow = true;
  firCrowns.receiveShadow = true;
  root.add(firTrunks, firCrowns);

  // Live animation loop for drifting clouds, waterfall torrent, mist billows & cottage hearth smoke
  const update = (timeSec: number) => {
    for (const p of cloudPuffs) {
      p.mesh.position.x = p.baseX + Math.sin(timeSec * p.speed + p.phase) * p.amp;
    }
    wfTex.offset.y = timeSec * 0.62;
    waterfallMat.emissiveIntensity = 0.2 + Math.sin(timeSec * 4.2) * 0.04;

    for (const m of mistPuffs) {
      const wave = Math.sin(timeSec * 1.1 + m.phase);
      m.mesh.position.y = m.baseY + wave * 0.45;
      m.mesh.scale.setScalar(m.baseScale * (0.94 + Math.cos(timeSec * 0.8 + m.phase) * 0.08));
    }

    for (const w of smokeWisps) {
      const life = (timeSec * w.speed + w.phase) % 1;
      w.mesh.position.set(
        w.origin.x + life * 2.2 + Math.sin(timeSec + w.phase * 6) * 0.35,
        w.origin.y + life * 5.2,
        w.origin.z - life * 0.8
      );
      w.mesh.scale.setScalar(0.55 + life * 1.85);
    }
  };

  return { group: root, update };
}

