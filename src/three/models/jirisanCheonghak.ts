import * as THREE from 'three';
import { PalaceMaterials } from '../materials';
import { createKoreanRoof } from './architecturalCraft';
import {
  createKoreanPineCrownGeometry,
  createKoreanPineTrunkGeometry,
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

/**
 * Deterministic elevation field for Mt. Jirisan & Cheonghakdong Village (지리산 & 청학동 지형 높이 함수)
 * Covers X in [-210, 210], Z in [-220, 185] with:
 * - Soaring Mt. Jirisan main ridge (Cheonwangbong 96m, Banyabong 76m, Jeseokbong 74m) in the north (Z < -65)
 * - Samseonggung sacred emerald pond terrace in the west (-54, -4)
 * - Cheonghakdong Seodang & thatched village terraces in the east (38, 4)
 * - Cheonghak waterfall cliff (-18, -58) & meandering valley stream
 */
export function getJirisanHeight(x: number, z: number): number {
  // 1. Base valley slope rising gently toward north
  let h = 2.6 + Math.max(0, (-z + 75) * 0.042);

  // Subtle natural terrain undulation
  const undul =
    Math.sin(x * 0.031 + z * 0.024) * 1.8 +
    Math.cos(x * 0.058 - z * 0.041) * 1.05 +
    Math.sin(x * 0.014 - z * 0.019) * 2.1;
  h += undul;

  // 2. East & West amphitheater valley flanks (청학동 동측 사면 & 삼성궁 서측 사면)
  const eastHill = smoothstep(8, 92, x) * smoothstep(115, -55, z) * 19.5;
  const westHill = smoothstep(-10, -88, x) * smoothstep(105, -55, z) * 21.0;
  const outerEastWall = smoothstep(90, 195, x) * 34.0;
  const outerWestWall = smoothstep(-90, -195, x) * 36.0;
  h += eastHill + westHill + outerEastWall + outerWestWall;

  // 3. Grand Mt. Jirisan Main Mountain Range (지리산 주능선: 천왕봉 · 반야봉 · 제석봉)
  // Main Cheonwangbong massif at (0, -148) — sculpted alpine peak (~74m) framed cleanly against the sky
  const dxC = (x - 0) / 72;
  const dzC = (z + 148) / 52;
  const cheonwangbong = 54 * Math.exp(-(dxC * dxC * 0.95 + dzC * dzC * 1.15));

  // Secondary granite summit crown (천왕봉 정상 암봉)
  const dxC2 = (x - 1) / 22;
  const dzC2 = (z + 149) / 18;
  const summitSpire = 11 * Math.exp(-(dxC2 * dxC2 + dzC2 * dzC2));

  // Banyabong massif to the northwest (-98, -138)
  const dxB = (x + 98) / 62;
  const dzB = (z + 138) / 50;
  const banyabong = 44 * Math.exp(-(dxB * dxB + dzB * dzB));

  // Jeseokbong & eastern spur ridge (+94, -134)
  const dxJ = (x - 94) / 62;
  const dzJ = (z + 134) / 50;
  const jeseokbong = 42 * Math.exp(-(dxJ * dxJ + dzJ * dzJ));

  // Connecting alpine saddle ridge across the north backdrop
  const ridgeZ = (z + 144 + Math.sin(x * 0.028) * 11) / 34;
  const mainRidge = 17 * Math.exp(-(ridgeZ * ridgeZ)) * smoothstep(210, 125, Math.abs(x));

  // Rocky sub-ridge folds for authentic Korean mountain silhouette
  const cragNoise =
    (Math.abs(Math.sin(x * 0.085 + z * 0.062)) * 3.4 +
      Math.cos(x * 0.14 - z * 0.11) * 1.6) *
    smoothstep(-52, -110, z);

  h += cheonwangbong + summitSpire + banyabong + jeseokbong + mainRidge + cragNoise;

  // 4. Cheonghak Waterfall Cliff Shelf around (-18, -60)
  const wfDx = (x + 19) / 24;
  const wfDz = (z + 64) / 14;
  const wfCliff = 16.5 * Math.exp(-(wfDx * wfDx + wfDz * wfDz));
  h += wfCliff;

  // 5. Smooth Carved Terrace: Cheonghakdong Seodang Courtyard (40, 4) -> Y = 14.2m
  const distSeodang = Math.hypot((x - 40) / 19, (z - 4) / 16);
  const seodangBlend = 1 - smoothstep(0.62, 1.25, distSeodang);
  h = h * (1 - seodangBlend) + 14.2 * seodangBlend;

  // 6. Smooth Carved Terrace: Lower Cheonghakdong Village Plaza (32, 34) -> Y = 10.6m
  const distPlaza = Math.hypot((x - 32) / 18, (z - 34) / 16);
  const plazaBlend = 1 - smoothstep(0.55, 1.2, distPlaza);
  h = h * (1 - plazaBlend) + 10.6 * plazaBlend;

  // 7. Smooth Carved Sanctuary Plateau: Samseonggung Pond & Doltap Sanctuary (-54, -4)
  const distSamseong = Math.hypot((x + 54) / 29, (z + 4) / 26);
  const samseongBlend = 1 - smoothstep(0.65, 1.25, distSamseong);
  h = h * (1 - samseongBlend) + 14.8 * samseongBlend;

  // Emerald pond basin carved inside Samseonggung plateau (-54, -3)
  const distPond = Math.hypot((x + 54) / 14.8, (z + 3) / 11.4);
  const pondCarve = 1 - smoothstep(0.7, 1.08, distPond);
  h -= pondCarve * 2.6;

  // Raised sanctuary terrace for Baedalseongjeon Pavilion (-62, -24) -> Y = 16.2m
  const distSanctuary = Math.hypot((x + 62) / 12.5, (z + 24) / 10.5);
  const sanctuaryBlend = 1 - smoothstep(0.6, 1.2, distSanctuary);
  h = h * (1 - sanctuaryBlend) + 16.2 * sanctuaryBlend;

  // 8. Carve Cheonghak Valley Stream Channel (z > -52)
  if (z > -54) {
    const streamX = getCheonghakStreamX(z);
    const distStream = Math.abs(x - streamX);
    const streamMask =
      (1 - smoothstep(3.8, 10.5, distStream)) * smoothstep(-54, -44, z);
    const targetStreamBedY = 3.2 - smoothstep(-48, 130, z) * 2.1;
    h = h * (1 - streamMask) + targetStreamBedY * streamMask;
  }

  // Plunge pool depression at base of Cheonghak Waterfall (-19, -46)
  const distPlunge = Math.hypot((x + 19) / 9.5, (z + 46) / 8.0);
  const plungeBlend = 1 - smoothstep(0.55, 1.15, distPlunge);
  h = h * (1 - plungeBlend) + 2.4 * plungeBlend;

  // 9. Soft Southern Foreground Valley Floor (keep clean camera sightline)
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

  // Subtle wood grain streaks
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
 * Creates sculpted traditional Korean thatched-roof geometry (초가지붕 둥근 이엉 + 용마름)
 */
function createChogaRoofMesh(
  width: number,
  depth: number,
  height: number,
  materials: PalaceMaterials
): THREE.Group {
  const roofGroup = new THREE.Group();

  // Subdivided organic bell-hipped straw dome
  const segX = 20;
  const segZ = 14;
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
    // Super-ellipse radial falloff for soft rounded Korean thatched eaves
    const nx = dx / Math.max(0.5, halfW - ridgeHalf);
    const nz = dz / Math.max(0.5, halfD);
    const r = Math.min(1, Math.pow(Math.pow(nx, 2.3) + Math.pow(nz, 2.3), 1 / 2.3));

    // Plump rounded straw silhouette (볼록한 박 모양 곡선)
    const domeY = Math.pow(Math.cos(r * Math.PI * 0.5), 0.72) * height;
    // Slight organic eaves droop at the skirt
    const droop = Math.pow(r, 4) * -0.22;
    pos.setY(i, domeY + droop);
  }
  geo.computeVertexNormals();

  const thatchShell = new THREE.Mesh(geo, materials.chogaRoof);
  thatchShell.castShadow = true;
  thatchShell.receiveShadow = true;
  roofGroup.add(thatchShell);

  // Thick underside soffit plate so looking up from low angle never sees hollow backfaces
  const soffit = new THREE.Mesh(
    new THREE.BoxGeometry(width * 0.88, 0.25, depth * 0.86),
    materials.royalWood
  );
  soffit.position.y = 0.04;
  roofGroup.add(soffit);

  // Traditional braided straw ridge crest (용마름) crowning the top
  const ridgeLen = Math.max(1.2, ridgeHalf * 2 + 0.6);
  const ridgeCap = new THREE.Mesh(
    new THREE.CylinderGeometry(0.36, 0.48, ridgeLen, 10),
    materials.chogaRoof
  );
  ridgeCap.rotation.z = Math.PI * 0.5;
  ridgeCap.position.y = height - 0.12;
  ridgeCap.castShadow = true;
  roofGroup.add(ridgeCap);

  return roofGroup;
}

/**
 * Builds a complete Cheonghakdong Traditional Thatched Cottage (청학동 초가집)
 * with deep stone retaining plinth so hillside cottages sit flush with zero floating gaps.
 */
function buildChogaHouse(
  w: number,
  d: number,
  wallH: number,
  materials: PalaceMaterials
): THREE.Group {
  const house = new THREE.Group();

  // Deep mountain stone plinth / terrace embankment (산비탈 돌축대 - extends -3.6m into slope)
  const plinth = new THREE.Mesh(
    new THREE.BoxGeometry(w + 1.5, 4.2, d + 1.5),
    materials.doltapStone
  );
  plinth.position.y = -1.5;
  plinth.castShadow = true;
  plinth.receiveShadow = true;
  house.add(plinth);

  // Mud-plaster & stone cottage body (황토 회벽)
  const body = new THREE.Mesh(
    new THREE.BoxGeometry(w, wallH, d),
    materials.hanokWall
  );
  body.position.y = 0.6 + wallH * 0.5;
  body.castShadow = true;
  body.receiveShadow = true;
  house.add(body);

  // Exposed dark timber corner posts & eaves beams
  const postGeo = new THREE.BoxGeometry(0.24, wallH + 0.1, 0.24);
  const postXs = [-w * 0.5, 0, w * 0.5];
  const postZs = [-d * 0.5, d * 0.5];
  for (const px of postXs) {
    for (const pz of postZs) {
      const post = new THREE.Mesh(postGeo, materials.royalWood);
      post.position.set(px, 0.6 + wallH * 0.5, pz);
      house.add(post);
    }
  }

  // Front wooden veranda (툇마루)
  const maru = new THREE.Mesh(
    new THREE.BoxGeometry(w * 0.72, 0.28, 1.1),
    materials.woodDeck
  );
  maru.position.set(0, 0.74, d * 0.5 + 0.42);
  maru.receiveShadow = true;
  house.add(maru);

  // Warm hanji lattice doors & windows (창호지 문)
  const winCount = w >= 7.5 ? 3 : 2;
  for (let i = 0; i < winCount; i++) {
    const wx = ((i - (winCount - 1) * 0.5) / winCount) * (w * 0.78);
    const win = new THREE.Mesh(
      new THREE.PlaneGeometry(1.35, wallH * 0.58),
      materials.latticeWindow
    );
    win.position.set(wx, 0.6 + wallH * 0.46, d * 0.5 + 0.04);
    house.add(win);
  }

  // Sculpted golden thatched straw roof (초가지붕)
  const roof = createChogaRoofMesh(w + 2.4, d + 2.5, Math.min(2.7, d * 0.46), materials);
  roof.position.y = 0.6 + wallH - 0.1;
  house.add(roof);

  // Rustic mountain clay chimney (굴뚝) on the side
  const chimney = new THREE.Mesh(
    new THREE.CylinderGeometry(0.24, 0.3, wallH + 1.4, 8),
    materials.doltapStone
  );
  chimney.position.set(w * 0.5 + 0.48, 0.6 + (wallH + 1.4) * 0.5, -d * 0.22);
  chimney.castShadow = true;
  const chimCap = new THREE.Mesh(
    new THREE.ConeGeometry(0.46, 0.34, 8),
    materials.giwaRoof
  );
  chimCap.position.set(w * 0.5 + 0.48, 0.6 + wallH + 1.45, -d * 0.22);
  house.add(chimney, chimCap);

  return house;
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

  // Deep granite/stone retaining base
  const plinth = new THREE.Mesh(
    new THREE.BoxGeometry(w + 2.0, 4.4, d + 2.0),
    materials.granitePlinth
  );
  plinth.position.y = -1.4;
  plinth.castShadow = true;
  plinth.receiveShadow = true;
  hanok.add(plinth);

  // Stone entry steps on front
  for (let s = 0; s < 3; s++) {
    const step = new THREE.Mesh(
      new THREE.BoxGeometry(3.2, 0.26, 0.55),
      materials.granite
    );
    step.position.set(0, 0.18 + s * 0.24, d * 0.5 + 1.55 - s * 0.45);
    step.receiveShadow = true;
    hanok.add(step);
  }

  // Main timber & lime-plaster hall body
  const body = new THREE.Mesh(
    new THREE.BoxGeometry(w * 0.9, wallH, d * 0.84),
    materials.hanokWall
  );
  body.position.y = 0.8 + wallH * 0.5;
  body.castShadow = true;
  body.receiveShadow = true;
  hanok.add(body);

  // Open timber Daecheong Maru porch
  const maru = new THREE.Mesh(
    new THREE.BoxGeometry(w + 0.6, 0.26, d + 0.6),
    materials.woodDeck
  );
  maru.position.y = 0.92;
  maru.receiveShadow = true;
  hanok.add(maru);

  // Pillars around perimeter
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

  // Glowing hanji lattice front doors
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

  // Authentic curved Korean Paljak Giwa Roof (팔작 기와지붕)
  const roof = createKoreanRoof(w + 3.0, d + 3.0, Math.min(3.6, d * 0.34), materials, {
    isPaljak: true,
    ridgeLengthRatio: 0.64,
    eavesFlare: 0.52,
    showJapsang: false,
  });
  roof.position.y = 0.85 + wallH;
  hanok.add(roof);

  // Optional wooden calligraphy signboard (현판) under front eaves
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
 * Builds a bespoke Hero Stacked Dry-Stone Pagoda (삼성궁 원뿔형 솟대 돌탑)
 */
function buildHeroDoltap(
  baseRadius: number,
  height: number,
  materials: PalaceMaterials,
  hasPrayerNiche = false
): THREE.Group {
  const tower = new THREE.Group();

  // Broad dry-stone base sinking 1.4m into terrain
  const foundation = new THREE.Mesh(
    new THREE.CylinderGeometry(baseRadius * 1.08, baseRadius * 1.24, 1.8, 12),
    materials.doltapStone
  );
  foundation.position.y = -0.6;
  foundation.castShadow = true;
  foundation.receiveShadow = true;
  tower.add(foundation);

  // Stacked tapered conical stone courses (5 tiers with slightly stepped stone rings)
  const tiers = 5;
  let curY = 0.2;
  for (let t = 0; t < tiers; t++) {
    const frac0 = t / tiers;
    const frac1 = (t + 1) / tiers;
    const rBot = baseRadius * (1.02 - frac0 * 0.68);
    const rTop = baseRadius * (1.02 - frac1 * 0.72);
    const segH = height / tiers;

    const seg = new THREE.Mesh(
      new THREE.CylinderGeometry(rTop, rBot, segH + 0.08, 11),
      materials.doltapStone
    );
    seg.position.y = curY + segH * 0.5;
    seg.rotation.y = t * 0.42;
    seg.castShadow = true;
    seg.receiveShadow = true;
    tower.add(seg);

    // Flat cantilevered stone ledge ring between tiers
    if (t === 1 || t === 3) {
      const ledge = new THREE.Mesh(
        new THREE.CylinderGeometry(rTop * 1.12, rTop * 1.14, 0.16, 11),
        materials.granite
      );
      ledge.position.y = curY + segH;
      tower.add(ledge);
    }
    curY += segH;
  }

  // Flat capstone & perched wishing pebble (소원 돌)
  const cap = new THREE.Mesh(
    new THREE.CylinderGeometry(baseRadius * 0.34, baseRadius * 0.38, 0.24, 9),
    materials.granite
  );
  cap.position.y = curY + 0.1;
  const spireStone = new THREE.Mesh(
    new THREE.ConeGeometry(baseRadius * 0.22, 0.72, 7),
    materials.doltapStone
  );
  spireStone.position.y = curY + 0.55;
  tower.add(cap, spireStone);

  // Optional glowing prayer lantern niche inset near base
  if (hasPrayerNiche) {
    const nicheFrame = new THREE.Mesh(
      new THREE.BoxGeometry(0.95, 1.05, 0.45),
      materials.granite
    );
    nicheFrame.position.set(0, 1.25, baseRadius * 0.85);
    const nicheGlow = new THREE.Mesh(
      new THREE.BoxGeometry(0.55, 0.65, 0.12),
      materials.lanternGlow
    );
    nicheGlow.position.set(0, 1.22, baseRadius * 1.06);
    tower.add(nicheFrame, nicheGlow);
  }

  return tower;
}

/**
 * Builds traditional Korean village guardian Jangseung totem poles & Sotdae (장승 · 솟대)
 */
function buildJangseungAndSotdae(materials: PalaceMaterials): THREE.Group {
  const group = new THREE.Group();

  // Pair of carved wooden Jangseung totems (천하대장군 / 지하여장군)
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

    // Carved facial nose & brow ridge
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

  // Three slender Sotdae wooden poles topped with carved birds (솟대)
  const sotdaeCoords: [number, number, number][] = [
    [-3.1, 4.8, -0.8],
    [-2.5, 5.4, -1.2],
    [3.0, 4.9, -0.7],
  ];
  sotdaeCoords.forEach(([sx, sh, sz]) => {
    const shaft = new THREE.Mesh(
      new THREE.CylinderGeometry(0.06, 0.09, sh, 6),
      materials.royalWood
    );
    shaft.position.set(sx, sh * 0.5 - 0.3, sz);
    shaft.castShadow = true;

    const birdBody = new THREE.Mesh(
      new THREE.ConeGeometry(0.14, 0.72, 6),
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
 * Builds the complete Mt. Jirisan & Cheonghakdong Village 3D landscape (지리산 & 청학동 마을)
 */
export function buildJirisanCheonghak(materials: PalaceMaterials): JirisanBuildResult {
  const root = new THREE.Group();
  root.name = 'Jirisan_Cheonghakdong_Scene';

  // =========================================================================
  // 1. SCULPTED MT. JIRISAN & CHEONGHAK VALLEY TERRAIN (VERTEX-COLORED MESH)
  // =========================================================================
  const terrainW = 420;
  const terrainD = 405;
  const segX = 116;
  const segZ = 108;
  const terrainGeo = new THREE.PlaneGeometry(terrainW, terrainD, segX, segZ);
  terrainGeo.rotateX(-Math.PI * 0.5);
  // Shift Z so terrain spans [-220, +185]
  terrainGeo.translate(0, 0, -17.5);

  const posAttr = terrainGeo.attributes.position;
  const colors = new Float32Array(posAttr.count * 3);
  const cTmp = new THREE.Color();

  const colValleyGrass = new THREE.Color(0x2f4f22);
  const colDeepPine = new THREE.Color(0x18351e);
  const colAutumnCrimson = new THREE.Color(0x8c2716);
  const colAutumnGold = new THREE.Color(0xa66e1a);
  const colSubAlpine = new THREE.Color(0x4e5232);
  const colGraniteCrag = new THREE.Color(0x4d504c);
  const colHighGranite = new THREE.Color(0x6b6d66);
  const colWaterfallRock = new THREE.Color(0x2c3231);
  const colStreamMoss = new THREE.Color(0x25382c);
  const colVillageEarth = new THREE.Color(0x695d47);

  for (let i = 0; i < posAttr.count; i++) {
    const vx = posAttr.getX(i);
    const vz = posAttr.getZ(i);
    const vy = getJirisanHeight(vx, vz);
    posAttr.setY(i, vy);

    // Estimate local slope for exposed granite cliff coloring
    const hdx = getJirisanHeight(vx + 2.0, vz) - vy;
    const hdz = getJirisanHeight(vx, vz + 2.0) - vy;
    const slope = Math.hypot(hdx, hdz) * 0.5;

    // Multi-frequency autumn foliage noise
    const autumnWave =
      Math.sin(vx * 0.048 + vz * 0.036) * 0.5 +
      Math.cos(vx * 0.092 - vz * 0.071) * 0.35 +
      Math.sin(vx * 0.15 + vz * 0.13) * 0.15;

    // Elevation-driven color blending (rich, deep tones calibrated for ACES tone mapping)
    if (vy < 18) {
      cTmp.copy(colValleyGrass).lerp(colDeepPine, smoothstep(7, 20, vy) * 0.52);
    } else if (vy < 48) {
      cTmp.copy(colDeepPine);
      // Warm Jirisan autumn maple tapestry on mid-mountain slopes
      if (autumnWave > 0.1) {
        cTmp.lerp(colAutumnCrimson, Math.min(0.72, (autumnWave - 0.1) * 0.95));
      } else if (autumnWave < -0.16) {
        cTmp.lerp(colAutumnGold, Math.min(0.62, (-autumnWave - 0.16) * 0.9));
      }
    } else if (vy < 62) {
      const subT = smoothstep(48, 62, vy);
      cTmp.copy(colDeepPine).lerp(colSubAlpine, subT * 0.72);
      if (autumnWave > 0.22) {
        cTmp.lerp(colAutumnGold, 0.25);
      }
    } else {
      const peakT = smoothstep(62, 74, vy);
      cTmp.copy(colGraniteCrag).lerp(colHighGranite, peakT);
    }

    // Only genuinely steep rocky cliffs expose cool weathered granite crag color
    const cliffRock = smoothstep(0.88, 1.65, slope);
    cTmp.lerp(colGraniteCrag, cliffRock * 0.68);

    // Dark wet granite gorge behind Cheonghak Waterfall (-19, -58) so white water pops dramatically
    const distWfGorge = Math.hypot((vx + 19) / 17, (vz + 58) / 14);
    const wfGorgeT = 1 - smoothstep(0.55, 1.15, distWfGorge);
    if (wfGorgeT > 0.01) {
      cTmp.lerp(colWaterfallRock, wfGorgeT * 0.85);
    }

    // Village plaza & Seodang yard earth tone
    const distYard = Math.hypot((vx - 40) / 18, (vz - 4) / 15);
    const distLowerYard = Math.hypot((vx - 32) / 16, (vz - 34) / 14);
    const yardT = Math.max(
      1 - smoothstep(0.55, 1.05, distYard),
      1 - smoothstep(0.55, 1.05, distLowerYard)
    );
    if (yardT > 0.01) {
      cTmp.lerp(colVillageEarth, yardT * 0.72);
    }

    // Wet mossy stream bed tint
    if (vz > -52) {
      const distStr = Math.abs(vx - getCheonghakStreamX(vz));
      const strT = 1 - smoothstep(3.0, 9.2, distStr);
      if (strT > 0.01) {
        cTmp.lerp(colStreamMoss, strT * 0.78);
      }
    }

    colors[i * 3] = cTmp.r;
    colors[i * 3 + 1] = cTmp.g;
    colors[i * 3 + 2] = cTmp.b;
  }

  terrainGeo.setAttribute('color', new THREE.BufferAttribute(colors, 3));
  terrainGeo.computeVertexNormals();

  // Organic non-repeating PRNG rock & moss grain texture (zero regular lattice striping)
  const detailCanvas = document.createElement('canvas');
  detailCanvas.width = 256;
  detailCanvas.height = 256;
  const dCtx = detailCanvas.getContext('2d')!;
  dCtx.fillStyle = '#dcdcd6';
  dCtx.fillRect(0, 0, 256, 256);
  let texSeed = 48271;
  const texRand = () => {
    texSeed = (texSeed * 1664525 + 1013904223) % 4294967296;
    return texSeed / 4294967296;
  };
  for (let i = 0; i < 1800; i++) {
    const dx = texRand() * 256;
    const dy = texRand() * 256;
    const rad = 1.5 + texRand() * 4.5;
    dCtx.fillStyle =
      i % 3 === 0
        ? 'rgba(252, 250, 242, 0.14)'
        : i % 3 === 1
        ? 'rgba(74, 86, 68, 0.16)'
        : 'rgba(116, 112, 100, 0.13)';
    dCtx.beginPath();
    dCtx.arc(dx, dy, rad, 0, Math.PI * 2);
    dCtx.fill();
  }
  const detailTex = new THREE.CanvasTexture(detailCanvas);
  detailTex.wrapS = THREE.RepeatWrapping;
  detailTex.wrapT = THREE.RepeatWrapping;
  detailTex.repeat.set(16, 16);
  detailTex.colorSpace = THREE.SRGBColorSpace;

  const terrainMat = new THREE.MeshStandardMaterial({
    map: detailTex,
    vertexColors: true,
    roughness: 0.96,
    metalness: 0.01,
  });
  const terrainMesh = new THREE.Mesh(terrainGeo, terrainMat);
  terrainMesh.receiveShadow = true;
  terrainMesh.castShadow = true;
  root.add(terrainMesh);

  // =========================================================================
  // 2. CHEONGHAKDONG TRADITIONAL SEODANG VILLAGE (청학동 서당 & 초가 도인촌)
  // =========================================================================
  const villageGroup = new THREE.Group();
  villageGroup.name = 'Cheonghakdong_Village';

  // Hero Cheonghakdong Seodang Academy Hall (청학동 서당 본관) at (40, 14.2, 4)
  const seodangSignMat = createSignboardMaterial('청학서당', '#221811', '#f0d79a', '#8c6932');
  const seodangHall = buildMountainHanok(14.5, 8.8, 3.6, materials, {
    crimsonPillars: true,
    signMaterial: seodangSignMat,
  });
  seodangHall.position.set(40, getJirisanHeight(40, 4), 4);
  seodangHall.rotation.y = -0.32;
  villageGroup.add(seodangHall);

  // Traditional Seodang Courtyard Stone Wall (서당 돌담) & Timber Gate (대문)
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
    // Giwa coping tiles on top of courtyard wall
    const coping = new THREE.Mesh(
      new THREE.BoxGeometry(len + 0.3, 0.24, 0.96),
      materials.giwaRoof
    );
    coping.position.set(wx, wy + wh + 0.08, wz);
    coping.rotation.y = rot;
    villageGroup.add(wall, coping);
  });

  // Traditional Seodang Entrance Gate (서당 솟을대문) at (36.5, Y, 15)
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
  const gateRoof = createKoreanRoof(5.6, 3.2, 1.4, materials, {
    isPaljak: true,
    ridgeLengthRatio: 0.65,
    eavesFlare: 0.42,
    showJapsang: false,
  });
  gateRoof.position.y = 3.2;
  seodangGate.add(gateRoof);
  villageGroup.add(seodangGate);

  // Clustered Traditional Thatched-Roof Cottages (청학동 초가집 군락 - 10 cottages on stepped terraces)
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

  chogaSpecs.forEach((c) => {
    const cottage = buildChogaHouse(c.w, c.d, c.h, materials);
    cottage.position.set(c.x, getJirisanHeight(c.x, c.z), c.z);
    cottage.rotation.y = c.rot;
    villageGroup.add(cottage);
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
    color: 0x3b6e32,
    roughness: 0.9,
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

  // Warm Courtyard Lantern Posts (청학동 청사초롱 / 한지 가로등)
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
      new THREE.BoxGeometry(0.55, 0.72, 0.55),
      materials.lanternGlow
    );
    lamp.position.set(lx, ly + 3.25, lz);
    const cap = new THREE.Mesh(
      new THREE.ConeGeometry(0.58, 0.36, 4),
      materials.giwaRoof
    );
    cap.rotation.y = Math.PI * 0.25;
    cap.position.set(lx, ly + 3.78, lz);
    villageGroup.add(post, lamp, cap);
  });

  root.add(villageGroup);

  // =========================================================================
  // 3. SAMSEONGGUNG SACRED STONE PAGODA SANCTUARY (삼성궁 · 마고성 · 에메랄드 연못)
  // =========================================================================
  const samseongGroup = new THREE.Group();
  samseongGroup.name = 'Samseonggung_Sanctuary';

  // 3A. Iconic Vivid Emerald-Jade Mountain Pond (삼성궁 에메랄드빛 연못)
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

  // Dark turquoise pond bed directly beneath translucent water for rich emerald depth
  const pondBedMat = new THREE.MeshStandardMaterial({
    color: 0x0b4a42,
    roughness: 0.9,
  });
  const pondBed = new THREE.Mesh(pondGeo, pondBedMat);
  pondBed.position.set(-54, 13.45, -3);
  samseongGroup.add(pondBed);

  // Sculpted dry-stone embankment boulders rimming the emerald pond
  const boulderGeo = new THREE.DodecahedronGeometry(1.0, 1);
  const pondRimMatrices: THREE.Matrix4[] = [];
  const dummy = new THREE.Object3D();
  for (let i = 0; i < 36; i++) {
    const a = (i / 36) * Math.PI * 2;
    const lobe = 1 + Math.sin(a * 2 + 0.5) * 0.14 + Math.cos(a * 3 - 0.8) * 0.08;
    const bx = -54 + Math.cos(a) * (15.1 * lobe);
    const bz = -3 + Math.sin(a) * (11.4 * lobe);
    const by = 14.25;
    dummy.position.set(bx, by, bz);
    dummy.rotation.set(i * 0.7, i * 1.1, i * 0.3);
    dummy.scale.set(
      1.35 + (i % 3) * 0.45,
      0.85 + (i % 4) * 0.25,
      1.2 + ((i + 1) % 3) * 0.4
    );
    dummy.updateMatrix();
    pondRimMatrices.push(dummy.matrix.clone());
  }
  const pondRimRocks = new THREE.InstancedMesh(
    boulderGeo,
    materials.doltapStone,
    pondRimMatrices.length
  );
  pondRimMatrices.forEach((m, idx) => pondRimRocks.setMatrixAt(idx, m));
  pondRimRocks.castShadow = true;
  pondRimRocks.receiveShadow = true;
  samseongGroup.add(pondRimRocks);

  // 3B. Bespoke Hero Conical Dry-Stone Pagodas (삼성궁 원뿔형 대형 돌탑 10기)
  const heroDoltapSpecs: { x: number; z: number; r: number; h: number; niche?: boolean }[] = [
    { x: -39, z: -9, r: 2.35, h: 7.4, niche: true },
    { x: -43, z: -15, r: 2.05, h: 6.4 },
    { x: -49, z: -17, r: 2.55, h: 8.2, niche: true },
    { x: -67, z: -12, r: 2.25, h: 7.1 },
    { x: -71, z: -3, r: 2.6, h: 8.5, niche: true },
    { x: -67, z: 7, r: 2.1, h: 6.5 },
    { x: -57, z: 11, r: 2.4, h: 7.6, niche: true },
    { x: -46, z: 10, r: 1.95, h: 6.0 },
    { x: -36, z: 3, r: 2.2, h: 6.9 },
    { x: -35, z: 13, r: 2.0, h: 6.2 },
  ];

  heroDoltapSpecs.forEach((d) => {
    const tower = buildHeroDoltap(d.r, d.h, materials, Boolean(d.niche));
    tower.position.set(d.x, getJirisanHeight(d.x, d.z), d.z);
    samseongGroup.add(tower);
  });

  // 3C. Instanced Field of 36 Additional Samseonggung Conical Stone Cairns (솟대 돌탑 군락)
  const doltapInstGeo = new THREE.CylinderGeometry(0.42, 1.55, 4.6, 9, 4);
  const instPos = doltapInstGeo.attributes.position;
  for (let i = 0; i < instPos.count; i++) {
    const px = instPos.getX(i);
    const py = instPos.getY(i);
    const pz = instPos.getZ(i);
    // Subtle stacked-slab stepping along vertical rings
    const step = 1 + Math.sin(py * 5.2) * 0.06;
    instPos.setXYZ(i, px * step, py + 2.0, pz * step);
  }
  doltapInstGeo.computeVertexNormals();

  const doltapCoords: [number, number, number, number][] = [];
  for (let i = 0; i < 36; i++) {
    const angle = (i / 36) * Math.PI * 2 + 0.17;
    const ring = i % 2 === 0 ? 1.0 : 1.32;
    const rx = -54 + Math.cos(angle) * (20.5 * ring + (i % 3) * 1.8);
    const rz = -3 + Math.sin(angle) * (16.5 * ring + ((i + 1) % 3) * 1.6);
    // Keep doorway approach & Baedalseongjeon pad clear
    if (Math.hypot(rx + 62, rz + 24) < 10.5) continue;
    if (Math.hypot(rx + 34, rz - 8) < 5.5) continue;
    const scR = 0.72 + ((i * 17) % 10) * 0.06;
    const scH = 0.78 + ((i * 23) % 11) * 0.075;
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
    dummy.rotation.set(0, idx * 0.85, 0);
    dummy.scale.set(scR, scH, scR);
    dummy.updateMatrix();
    instDoltap.setMatrixAt(idx, dummy.matrix);
  });
  instDoltap.castShadow = true;
  instDoltap.receiveShadow = true;
  samseongGroup.add(instDoltap);

  // 3D. Samseonggung Megalith Stone Arch Gate & Rampart Wall (마고성 돌문 & 성곽)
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
    new THREE.ConeGeometry(1.3, 1.8, 7),
    materials.doltapStone
  );
  archCrown.position.set(0, 6.65, 0);

  megalithGate.add(pierL, pierR, lintel, archCrown);
  samseongGroup.add(megalithGate);

  // Curved dry-stone rampart wall arc hugging the south-east rim of Samseonggung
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

  // 3E. Baedalseongjeon Sanctuary Pavilion (배달성전) overlooking the Emerald Pond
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
  // 4. CHEONGHAK WATERFALL, VALLEY STREAM, FOOTBRIDGE & CLIFF PAVILION
  // =========================================================================
  const valleyGroup = new THREE.Group();
  valleyGroup.name = 'Cheonghak_Valley_Waterfall';

  // 4A. Cheonghak Mountain Stream Ribbon (청학 계곡 물줄기) following getCheonghakStreamX(z)
  const streamLenSegs = 64;
  const streamWidth = 7.4;
  const streamGeo = new THREE.PlaneGeometry(streamWidth, 180, 6, streamLenSegs);
  streamGeo.rotateX(-Math.PI * 0.5);
  const sPos = streamGeo.attributes.position;
  for (let i = 0; i < sPos.count; i++) {
    const localX = sPos.getX(i);
    const localZ = sPos.getZ(i); // -90 .. +90
    const worldZ = localZ + 42; // -48 .. +132
    const cx = getCheonghakStreamX(worldZ);
    const waterY = 3.65 - smoothstep(-48, 130, worldZ) * 2.15;
    sPos.setXYZ(i, cx + localX, waterY, worldZ);
  }
  streamGeo.computeVertexNormals();
  const streamMesh = new THREE.Mesh(streamGeo, materials.samseongWater);
  streamMesh.receiveShadow = true;
  valleyGroup.add(streamMesh);

  // 4B. Multi-Tier Cheonghak Waterfall (청학 폭포) cascading down dark granite cliffs at (-19, -54)
  const wfCanvas = document.createElement('canvas');
  wfCanvas.width = 256;
  wfCanvas.height = 512;
  const wfCtx = wfCanvas.getContext('2d')!;
  const wfBg = wfCtx.createLinearGradient(0, 0, 0, 512);
  wfBg.addColorStop(0, '#5dc4b8');
  wfBg.addColorStop(0.5, '#a4e8e2');
  wfBg.addColorStop(1, '#e6fbf9');
  wfCtx.fillStyle = wfBg;
  wfCtx.fillRect(0, 0, 256, 512);
  for (let s = 0; s < 140; s++) {
    const sx = (s * 19) % 256;
    const sw = 2 + (s % 5);
    wfCtx.fillStyle = s % 2 === 0 ? 'rgba(255,255,255,0.68)' : 'rgba(22, 128, 118, 0.35)';
    wfCtx.fillRect(sx, 0, sw, 512);
  }
  const wfTex = new THREE.CanvasTexture(wfCanvas);
  wfTex.wrapS = THREE.RepeatWrapping;
  wfTex.wrapT = THREE.RepeatWrapping;
  wfTex.colorSpace = THREE.SRGBColorSpace;

  const waterfallMat = new THREE.MeshStandardMaterial({
    map: wfTex,
    color: 0xe6fcfb,
    emissive: 0x267870,
    emissiveIntensity: 0.28,
    roughness: 0.25,
    metalness: 0.05,
    transparent: true,
    opacity: 0.92,
    side: THREE.DoubleSide,
  });

  const wetCliffMat = new THREE.MeshStandardMaterial({
    map: materials.doltapStone.map,
    color: 0x6c706a,
    roughness: 0.92,
    metalness: 0.04,
  });

  // Angular faceted rock geometry for natural rugged Jirisan gorge cliff slabs
  const cliffRockGeo = new THREE.DodecahedronGeometry(1.0, 0);

  // Upper cascade sheet flowing gracefully down rugged granite gorge
  const wfUpper = new THREE.Mesh(new THREE.PlaneGeometry(5.2, 11.2, 6, 8), waterfallMat);
  wfUpper.position.set(-19, 19.6, -52.4);
  wfUpper.rotation.x = -0.32;
  valleyGroup.add(wfUpper);

  // Lower main roaring cascade plunging directly into emerald pool
  const wfLower = new THREE.Mesh(new THREE.PlaneGeometry(6.8, 13.0, 6, 8), waterfallMat);
  wfLower.position.set(-19, 9.6, -48.6);
  wfLower.rotation.x = -0.22;
  valleyGroup.add(wfLower);

  // Sculpted angular granite cliff formations cradling the waterfall organically (zero boxy dam walls)
  const cliffRockCoords: [number, number, number, number, number, number][] = [
    [-25.5, 9.5, -51.0, 4.8, 6.5, 4.2],
    [-12.5, 10.0, -51.0, 4.6, 6.8, 4.0],
    [-26.0, 17.5, -55.0, 5.4, 6.2, 4.8],
    [-12.2, 18.0, -55.0, 5.2, 6.4, 4.6],
    [-19.0, 24.5, -58.0, 7.6, 4.4, 5.2],
    [-23.5, 23.0, -57.5, 5.0, 4.6, 4.5],
    [-14.5, 23.2, -57.5, 4.8, 4.8, 4.5],
    [-19.0, 14.8, -51.5, 4.0, 1.8, 2.8],
  ];
  cliffRockCoords.forEach(([rx, ry, rz, sx, sy, sz], i) => {
    const crag = new THREE.Mesh(cliffRockGeo, wetCliffMat);
    crag.position.set(rx, ry, rz);
    crag.scale.set(sx, sy, sz);
    crag.rotation.set(i * 0.55, i * 1.15, i * 0.3);
    crag.castShadow = true;
    crag.receiveShadow = true;
    valleyGroup.add(crag);
  });

  // Plunge pool emerald surface + white aerated foam rings
  const plungePool = new THREE.Mesh(
    new THREE.CircleGeometry(9.2, 22),
    materials.samseongWater
  );
  plungePool.rotation.x = -Math.PI * 0.5;
  plungePool.position.set(-19, 3.72, -44.2);
  valleyGroup.add(plungePool);

  const foamMat = new THREE.MeshBasicMaterial({
    color: 0xf0fcfb,
    transparent: true,
    opacity: 0.72,
  });
  const foamRing = new THREE.Mesh(new THREE.RingGeometry(1.4, 4.8, 22), foamMat);
  foamRing.rotation.x = -Math.PI * 0.5;
  foamRing.position.set(-19, 3.86, -47.2);
  valleyGroup.add(foamRing);

  // Mossy valley boulders lining both stream banks
  const streamBoulderMats: THREE.Matrix4[] = [];
  for (let i = 0; i < 52; i++) {
    const bz = -44 + i * 3.1;
    const cx = getCheonghakStreamX(bz);
    const side = i % 2 === 0 ? -1 : 1;
    const bx = cx + side * (4.1 + ((i * 13) % 5) * 0.65);
    const by = getJirisanHeight(bx, bz) + 0.1;
    dummy.position.set(bx, by, bz);
    dummy.rotation.set(i * 0.5, i * 1.2, i * 0.3);
    const sc = 0.85 + ((i * 7) % 6) * 0.28;
    dummy.scale.set(sc * 1.25, sc * 0.78, sc * 1.1);
    dummy.updateMatrix();
    streamBoulderMats.push(dummy.matrix.clone());
  }
  const streamBoulders = new THREE.InstancedMesh(
    boulderGeo,
    materials.coastalRock,
    streamBoulderMats.length
  );
  streamBoulderMats.forEach((m, idx) => streamBoulders.setMatrixAt(idx, m));
  streamBoulders.castShadow = true;
  streamBoulders.receiveShadow = true;
  valleyGroup.add(streamBoulders);

  // 4C. Graceful Arched Wooden Footbridge (청학 계곡 아치 목교) spanning the stream at z = 26
  const bridgeZ = 26;
  const bridgeX = getCheonghakStreamX(bridgeZ);
  const bridgeY = 3.05;
  const bridge = new THREE.Group();
  bridge.position.set(bridgeX, bridgeY, bridgeZ);
  bridge.rotation.y = -0.14;

  const span = 14.8;
  const plankCount = 24;
  for (let i = 0; i <= plankCount; i++) {
    const t = i / plankCount - 0.5; // -0.5 .. 0.5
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

    // Timber railing posts every 3 planks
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

  // Curved bridge arch stringer beams & handrails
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

  // Stone abutments at both ends of footbridge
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

  // 4D. Cheonghakjeong Cliffside Lookout Pavilion (청학정) overlooking the valley gorge at (-20, Y, 44)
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
  const pavRoof = createKoreanRoof(7.4, 7.4, 2.35, materials, {
    isPaljak: false,
    ridgeLengthRatio: 0.15,
    eavesFlare: 0.56,
    showJapsang: false,
  });
  pavRoof.position.y = 3.82;
  pavilion.add(pavRoof);
  valleyGroup.add(pavilion);

  root.add(valleyGroup);

  // =========================================================================
  // 5. MT. JIRISAN CHEONWANGBONG SUMMIT CRAGS, STELE & SEA OF CLOUDS (천왕봉 · 운해)
  // =========================================================================
  const summitGroup = new THREE.Group();
  summitGroup.name = 'Jirisan_Cheonwangbong_Summit';

  const peakX = 0;
  const peakZ = -148;
  const peakY = getJirisanHeight(peakX, peakZ);

  // Dramatic granite rock crag outcrops crowning Cheonwangbong, Banyabong & Jeseokbong
  const cragConfigs: [number, number, number, number, number][] = [
    [0, -148, 8.5, 5.2, 7.5],
    [-9, -146, 6.4, 4.8, 5.6],
    [10, -147, 6.8, 4.4, 5.8],
    [3, -155, 7.2, 5.8, 6.4],
    [-98, -138, 8.2, 5.0, 7.2],
    [94, -134, 7.8, 4.8, 6.8],
    [-46, -142, 6.5, 3.6, 5.5],
    [48, -140, 6.2, 3.8, 5.4],
  ];
  cragConfigs.forEach(([cx, cz, sx, sy, sz], i) => {
    const cy = getJirisanHeight(cx, cz);
    const rock = new THREE.Mesh(boulderGeo, materials.mountainStone);
    rock.position.set(cx, cy + sy * 0.25, cz);
    rock.scale.set(sx, sy, sz);
    rock.rotation.set(i * 0.35, i * 0.85, i * 0.2);
    rock.castShadow = true;
    rock.receiveShadow = true;
    summitGroup.add(rock);
  });

  // Iconic Cheonwangbong Summit Marker Stele (지리산 천왕봉 정상석 1,915m)
  const steleCanvas = document.createElement('canvas');
  steleCanvas.width = 256;
  steleCanvas.height = 512;
  const sCtx = steleCanvas.getContext('2d')!;
  sCtx.fillStyle = '#585651';
  sCtx.fillRect(0, 0, 256, 512);
  for (let i = 0; i < 420; i++) {
    sCtx.fillStyle = i % 2 === 0 ? 'rgba(220,218,210,0.16)' : 'rgba(24,24,22,0.22)';
    sCtx.fillRect((i * 37) % 256, (i * 53) % 512, 6, 4);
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
    roughness: 0.85,
  });

  const stele = new THREE.Mesh(new THREE.BoxGeometry(2.8, 6.2, 1.4), steleMat);
  stele.position.set(peakX, peakY + 5.6, peakZ + 2.2);
  stele.castShadow = true;
  summitGroup.add(stele);

  // Layered Translucent Jirisan Sea of Clouds (지리산 운해) tucked gracefully in high alpine saddle valleys
  const cloudGroup = new THREE.Group();
  cloudGroup.name = 'Jirisan_Cloud_Sea';

  const cloudTexCanvas = document.createElement('canvas');
  cloudTexCanvas.width = 256;
  cloudTexCanvas.height = 128;
  const cCtx = cloudTexCanvas.getContext('2d')!;
  const cGrad = cCtx.createRadialGradient(128, 64, 8, 128, 64, 118);
  cGrad.addColorStop(0, 'rgba(255, 253, 250, 0.72)');
  cGrad.addColorStop(0.45, 'rgba(236, 244, 255, 0.36)');
  cGrad.addColorStop(1, 'rgba(232, 242, 255, 0.0)');
  cCtx.fillStyle = cGrad;
  cCtx.fillRect(0, 0, 256, 128);
  const cloudTex = new THREE.CanvasTexture(cloudTexCanvas);
  cloudTex.colorSpace = THREE.SRGBColorSpace;

  const cloudMat = new THREE.MeshBasicMaterial({
    map: cloudTex,
    transparent: true,
    opacity: 0.36,
    depthWrite: false,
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
  const cloudPlaneGeo = new THREE.PlaneGeometry(42, 11);

  const cloudPlacements: [number, number, number, number][] = [
    [-108, 36, -118, 1.15],
    [-60, 40, -120, 1.25],
    [-26, 44, -118, 1.1],
    [30, 43, -116, 1.15],
    [72, 38, -118, 1.25],
    [112, 35, -120, 1.1],
    [-76, 48, -138, 1.25],
    [-38, 52, -134, 1.2],
    [40, 51, -134, 1.2],
    [78, 46, -136, 1.2],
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
      speed: 0.14 + (i % 4) * 0.035,
      amp: 6.0 + (i % 3) * 2.5,
      phase: i * 0.9,
    });
  });

  summitGroup.add(cloudGroup);
  root.add(summitGroup);

  // =========================================================================
  // 6. LUSH DENSE JIRISAN ALPINE FOREST (적송 · 지리산 가을 단풍나무 · 구상나무)
  // =========================================================================
  const isClearOfStructures = (x: number, z: number): boolean => {
    // Keep stream channel clear
    if (z > -54 && Math.abs(x - getCheonghakStreamX(z)) < 8.8) return false;
    // Keep plunge pool & waterfall clear
    if (Math.hypot(x + 19, z + 52) < 15.5) return false;
    // Keep Samseonggung emerald pond & core sanctuary clear
    if (Math.hypot((x + 54) / 21, (z + 3) / 17) < 1.0) return false;
    if (Math.hypot(x + 62, z + 24) < 11) return false;
    // Keep Cheonghakdong Seodang courtyard & cottages clear
    if (Math.hypot(x - 40, z - 4) < 14.5) return false;
    for (const c of chogaSpecs) {
      if (Math.hypot(x - c.x, z - c.z) < 7.8) return false;
    }
    for (const hSpec of hanokSpecs) {
      if (Math.hypot(x - hSpec.x, z - hSpec.z) < 9.2) return false;
    }
    // Keep Cheonghakjeong pavilion & footbridge approaches clear
    if (Math.hypot(x - pavX, z - pavZ) < 7.5) return false;
    if (Math.hypot(x - bridgeX, z - bridgeZ) < 11.5) return false;
    // Keep Cheonwangbong rocky summit clear (above treeline)
    if (getJirisanHeight(x, z) > 58) return false;
    // Keep green tea terraced plot clear
    if (x > 40 && x < 78 && z > 44 && z < 76) return false;
    return true;
  };

  // Deterministic pseudo-random helper
  let seed = 91573;
  const nextRand = (): number => {
    seed = (seed * 1664525 + 1013904223) % 4294967296;
    return seed / 4294967296;
  };

  const pineTransforms: THREE.Matrix4[] = [];
  const mapleTransforms: THREE.Matrix4[] = [];
  const mapleColors: THREE.Color[] = [];

  const autumnPalette = [
    new THREE.Color(0x214f26), // deep Jirisan forest green
    new THREE.Color(0x3a642c), // lush mountain olive green
    new THREE.Color(0xb8351c), // vivid scarlet Jirisan maple (단풍)
    new THREE.Color(0xd2631e), // burnt autumn orange
    new THREE.Color(0xd49624), // golden birch/ginkgo yellow
    new THREE.Color(0x8e2418), // deep crimson maple
  ];

  // Scatter ~340 Korean Red Pines (적송) blanketing ridges, Samseonggung perimeter & mountain slopes
  for (let i = 0; i < 820 && pineTransforms.length < 340; i++) {
    const tx = (nextRand() - 0.5) * 330;
    const tz = -152 + nextRand() * 252;
    if (!isClearOfStructures(tx, tz)) continue;
    const ty = getJirisanHeight(tx, tz);
    if (ty < 3.0) continue;

    const sc = 1.15 + nextRand() * 1.1;
    dummy.position.set(tx, ty - 0.55, tz);
    dummy.rotation.set(0, nextRand() * Math.PI * 2, 0);
    dummy.scale.setScalar(sc);
    dummy.updateMatrix();
    pineTransforms.push(dummy.matrix.clone());
  }

  // Scatter ~280 Broadleaf Autumn Maples & Oaks (지리산 단풍 & 활엽수) in valley & mid-slopes
  for (let i = 0; i < 700 && mapleTransforms.length < 280; i++) {
    const tx = (nextRand() - 0.5) * 310;
    const tz = -132 + nextRand() * 230;
    if (!isClearOfStructures(tx, tz)) continue;
    const ty = getJirisanHeight(tx, tz);
    if (ty < 3.0 || ty > 58) continue;

    const sc = 1.1 + nextRand() * 1.05;
    dummy.position.set(tx, ty - 0.45, tz);
    dummy.rotation.set(0, nextRand() * Math.PI * 2, 0);
    dummy.scale.setScalar(sc);
    dummy.updateMatrix();
    mapleTransforms.push(dummy.matrix.clone());

    const colIdx = Math.floor(nextRand() * autumnPalette.length);
    mapleColors.push(autumnPalette[colIdx]);
  }

  // Instanced Korean Red Pines
  const pineTrunkGeo = createKoreanPineTrunkGeometry();
  const pineCrownGeo = createKoreanPineCrownGeometry();
  const pineTrunks = new THREE.InstancedMesh(
    pineTrunkGeo,
    materials.treeBark,
    pineTransforms.length
  );
  const pineCrowns = new THREE.InstancedMesh(
    pineCrownGeo,
    materials.pineNeedles,
    pineTransforms.length
  );
  pineTransforms.forEach((m, idx) => {
    pineTrunks.setMatrixAt(idx, m);
    pineCrowns.setMatrixAt(idx, m);
  });
  pineTrunks.castShadow = true;
  pineCrowns.castShadow = true;
  pineCrowns.receiveShadow = true;
  root.add(pineTrunks, pineCrowns);

  // Instanced Autumn Maples / Deciduous Forest with per-instance color
  const mapleTrunkGeo = createRealisticBroadleafTrunkGeometry();
  const mapleCrownGeo = createRealisticBroadleafCrownGeometry();
  const mapleLeafMat = new THREE.MeshStandardMaterial({
    map: materials.leafCanopy.map,
    color: 0xffffff,
    roughness: 0.84,
    metalness: 0.02,
  });

  const mapleTrunks = new THREE.InstancedMesh(
    mapleTrunkGeo,
    materials.treeBark,
    mapleTransforms.length
  );
  const mapleCrowns = new THREE.InstancedMesh(
    mapleCrownGeo,
    mapleLeafMat,
    mapleTransforms.length
  );
  mapleTransforms.forEach((m, idx) => {
    mapleTrunks.setMatrixAt(idx, m);
    mapleCrowns.setMatrixAt(idx, m);
    mapleCrowns.setColorAt(idx, mapleColors[idx]);
  });
  if (mapleCrowns.instanceColor) {
    mapleCrowns.instanceColor.needsUpdate = true;
  }
  mapleTrunks.castShadow = true;
  mapleCrowns.castShadow = true;
  mapleCrowns.receiveShadow = true;
  root.add(mapleTrunks, mapleCrowns);

  // Subtle animation callback for drifting Jirisan Cloud Sea (운해) & waterfall flow
  const update = (timeSec: number) => {
    for (const p of cloudPuffs) {
      p.mesh.position.x = p.baseX + Math.sin(timeSec * p.speed + p.phase) * p.amp;
    }
    wfTex.offset.y = timeSec * 0.55;
    foamRing.scale.setScalar(0.95 + Math.sin(timeSec * 3.2) * 0.08);
    waterfallMat.emissiveIntensity = 0.25 + Math.sin(timeSec * 4.5) * 0.05;
  };

  return { group: root, update };
}
