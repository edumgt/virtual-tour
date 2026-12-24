import * as THREE from 'three';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import { StereoEffect } from 'three/examples/jsm/effects/StereoEffect.js';
import { Sky } from 'three/examples/jsm/objects/Sky.js';
import { TimePreset, RenderingMode, LandmarkInfo, WeatherEffect, VrMode, VrState, SceneZone, CameraTelemetry } from '../types';
import { getLightingPreset, dampVector3, getZoneOverviewCamera, evaluateBridgeCrossingPose } from '../utils/rules';
import { initPalaceMaterials, PalaceMaterials } from './materials';
import { createSnowParticleTexture, createRainParticleTexture } from './textures';
import { buildGwanghwamun } from './models/gwanghwamun';
import { buildGeunjeongjeon } from './models/geunjeongjeon';
import { buildGyeonghoeru } from './models/gyeonghoeru';
import { buildGwanghwamunSquare } from './models/gwanghwamunSquare';
import { buildSurroundings } from './models/surroundings';
import { buildModernCityscape } from './models/modernCityscape';
import { buildSeokchonLotte } from './models/seokchonLotte';
import { buildNamsanHannamBridge } from './models/namsanHannamBridge';
import { buildNamhaeGermanVillage } from './models/namhaeGermanVillage';
import { buildJeonjuHanokVillage } from './models/jeonjuHanokVillage';
import { buildJirisanCheonghak } from './models/jirisanCheonghak';

export interface SceneManagerOptions {
  container: HTMLDivElement;
  onLandmarkSelect: (landmarkId: string) => void;
  onVrStateChange?: (state: VrState) => void;
  onBridgeDriveStateChange?: (isDriving: boolean) => void;
  onCameraMove?: (telemetry: CameraTelemetry) => void;
}

export class SceneManager {
  private container: HTMLDivElement;
  private renderer: THREE.WebGLRenderer;
  private scene: THREE.Scene;
  private camera: THREE.PerspectiveCamera;
  private cameraDolly: THREE.Group;
  private controls: OrbitControls;
  private materials: PalaceMaterials;
  private isSoftwareGl: boolean;

  // VR & WebXR state
  private stereoEffect: StereoEffect | null = null;
  private currentVrMode: VrMode = 'none';
  private xrSession: XRSession | null = null;
  private onVrStateChange?: (state: VrState) => void;
  private deviceOrientationHandler: ((event: DeviceOrientationEvent) => void) | null = null;
  private deviceEuler = new THREE.Euler(0, 0, 0, 'YXZ');

  // Lighting & Sky elements
  private sunLight: THREE.DirectionalLight;
  private rimLight: THREE.DirectionalLight;
  private hemiLight: THREE.HemisphereLight;
  private ambientLight: THREE.AmbientLight;
  private lanternLights: THREE.PointLight[] = [];
  private sky: Sky;
  private nightStars: THREE.Points | null = null;
  private moonMesh: THREE.Mesh | null = null;

  // Weather & Particle Systems
  private currentWeather: WeatherEffect = 'clear';
  private currentTimePreset: TimePreset = 'day';
  private snowParticles: THREE.Points | null = null;
  private snowGeometry: THREE.BufferGeometry | null = null;
  private snowPositions: Float32Array | null = null;
  private snowVelocities: Float32Array | null = null;
  private snowTexture: THREE.CanvasTexture | null = null;

  private rainParticles: THREE.Points | null = null;
  private rainGeometry: THREE.BufferGeometry | null = null;
  private rainPositions: Float32Array | null = null;
  private rainVelocities: Float32Array | null = null;
  private rainTexture: THREE.CanvasTexture | null = null;

  // Animation & Transition state
  private isDestroyed = false;
  private frameId: number = 0;
  private lastTime: number = 0;
  private targetCamPos: [number, number, number] | null = null;
  private targetLookAt: [number, number, number] | null = null;
  private isTransitioning = false;

  // District Zones (광화문·경복궁 / 석촌호수·롯데타워 / 남산·한남·한강대교 / 남해·독일마을 / 전주 한옥마을 / 지리산·청학동)
  private currentZone: SceneZone = 'gwanghwamun';
  private gwanghwamunGroup = new THREE.Group();
  private jamsilGroup = new THREE.Group();
  private namsanHanGroup = new THREE.Group();
  private namhaeGermanGroup = new THREE.Group();
  private jeonjuHanokGroup = new THREE.Group();
  private jirisanGroup = new THREE.Group();
  private jirisanUpdate: ((timeSec: number) => void) | null = null;

  // Bridge Crossing Animated Drive State
  private isBridgeDriving = false;
  private bridgeDriveProgress = 0;
  private onBridgeDriveStateChange?: (isDriving: boolean) => void;
  private onCameraMove?: (telemetry: CameraTelemetry) => void;
  private lastTelemetryTime = 0;
  private lastSentPos: [number, number, number] = [0, 0, 0];
  private lastSentTarget: [number, number, number] = [0, 0, 0];
  private resizeObserver: ResizeObserver | null = null;

  // Landmarks & Raycasting
  private raycaster = new THREE.Raycaster();
  private mouse = new THREE.Vector2();
  private clickableMarkers: { mesh: THREE.Mesh; landmarkId: string; zone: SceneZone }[] = [];
  private onLandmarkSelect: (landmarkId: string) => void;

  // Auto-tour
  private isAutoRotating = false;

  constructor(options: SceneManagerOptions) {
    this.container = options.container;
    this.onLandmarkSelect = options.onLandmarkSelect;
    this.onVrStateChange = options.onVrStateChange;
    this.onBridgeDriveStateChange = options.onBridgeDriveStateChange;
    this.onCameraMove = options.onCameraMove;

    // Detect software WebGL
    this.isSoftwareGl = (() => {
      const gl = document.createElement('canvas').getContext('webgl2');
      if (!gl) return true;
      const ext = gl.getExtension('WEBGL_debug_renderer_info');
      const param = ext ? ext.UNMASKED_RENDERER_WEBGL : gl.RENDERER;
      const gpu = String(gl.getParameter(param));
      gl.getExtension('WEBGL_lose_context')?.loseContext();
      return /SwiftShader|llvmpipe|softpipe|Software|Basic Render/i.test(gpu);
    })();

    // Initialize Renderer
    this.renderer = new THREE.WebGLRenderer({
      antialias: !this.isSoftwareGl,
      powerPreference: 'high-performance',
      alpha: false,
    });
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.15;
    this.renderer.setPixelRatio(this.isSoftwareGl ? 1 : Math.min(window.devicePixelRatio, 2));
    this.renderer.shadowMap.enabled = !this.isSoftwareGl;
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    this.renderer.setSize(this.container.clientWidth, this.container.clientHeight);
    this.container.appendChild(this.renderer.domElement);

    // Enable WebXR support
    this.renderer.xr.enabled = true;
    this.stereoEffect = new StereoEffect(this.renderer);
    this.stereoEffect.setEyeSeparation(0.064);

    // Scene & Environment
    this.scene = new THREE.Scene();
    this.scene.background = new THREE.Color(0xd8e8f8);
    this.scene.fog = new THREE.Fog(0xd8e8f8, 60, 360);

    const pmremGenerator = new THREE.PMREMGenerator(this.renderer);
    this.scene.environment = pmremGenerator.fromScene(new RoomEnvironment(), 0.04).texture;
    pmremGenerator.dispose();

    // Camera & WebXR Dolly Rig
    const aspect = this.container.clientWidth / this.container.clientHeight;
    this.camera = new THREE.PerspectiveCamera(48, aspect, 0.5, 2400);
    this.camera.position.set(0, 12, 48);

    this.cameraDolly = new THREE.Group();
    this.cameraDolly.name = 'CameraDolly';
    this.scene.add(this.cameraDolly);
    this.cameraDolly.add(this.camera);

    // Controls
    this.controls = new OrbitControls(this.camera, this.renderer.domElement);
    this.controls.enableDamping = !this.isSoftwareGl;
    this.controls.dampingFactor = 0.05;
    this.controls.maxPolarAngle = Math.PI * 0.72; // Allow looking upward at towers & bridge arches while clamping camera.y >= 1.2
    this.controls.minDistance = 3;
    this.controls.maxDistance = 380;
    this.controls.target.set(0, 5, 0);

    // WebXR Session lifecycle listeners
    this.renderer.xr.addEventListener('sessionstart', () => {
      this.currentVrMode = 'webxr';
      this.controls.enabled = false;
      this.onVrStateChange?.({ isPresenting: true, mode: 'webxr' });
    });

    this.renderer.xr.addEventListener('sessionend', () => {
      this.currentVrMode = 'none';
      this.xrSession = null;
      this.controls.enabled = true;
      this.cameraDolly.position.set(0, 0, 0);
      this.renderer.setAnimationLoop(null);
      this.onVrStateChange?.({ isPresenting: false, mode: 'none' });
      this.lastTime = performance.now();
      if (!this.isSoftwareGl && !this.frameId) {
        this.tick();
      }
    });

    // Cancel camera transitions and bridge drive on manual user drag
    this.controls.addEventListener('start', () => {
      this.isTransitioning = false;
      this.targetCamPos = null;
      this.targetLookAt = null;
      if (this.isBridgeDriving) {
        this.stopBridgeDrive();
      }
    });

    // Initialize Materials & Lighting (passing max texture anisotropy for crisp grazing angles)
    this.materials = initPalaceMaterials(this.renderer.capabilities.getMaxAnisotropy());

    this.sunLight = new THREE.DirectionalLight(0xfffaed, 2.2);
    this.sunLight.position.set(40, 65, 35);
    this.sunLight.castShadow = !this.isSoftwareGl;
    if (!this.isSoftwareGl) {
      this.sunLight.shadow.mapSize.width = 2048;
      this.sunLight.shadow.mapSize.height = 2048;
      this.sunLight.shadow.bias = -0.0004;
      this.sunLight.shadow.normalBias = 0.04;
      this.sunLight.shadow.camera.left = -60;
      this.sunLight.shadow.camera.right = 60;
      this.sunLight.shadow.camera.top = 60;
      this.sunLight.shadow.camera.bottom = -60;
      this.sunLight.shadow.camera.near = 10;
      this.sunLight.shadow.camera.far = 220;
    }
    this.scene.add(this.sunLight);

    // Subtle cool counter-directional rim light for architectural 3-point separation
    this.rimLight = new THREE.DirectionalLight(0xa8ccf0, 0.45);
    this.rimLight.position.set(-55, 34, -48);
    this.scene.add(this.rimLight);

    this.hemiLight = new THREE.HemisphereLight(0x90c2ff, 0x5a5040, 1.1);
    this.scene.add(this.hemiLight);

    this.ambientLight = new THREE.AmbientLight(0xffffff, 0.35);
    this.scene.add(this.ambientLight);

    // Procedural Atmospheric Sky Dome (Rayleigh + Mie physical scattering)
    this.sky = new Sky();
    this.sky.scale.setScalar(2000);
    this.scene.add(this.sky);

    // Night Starfield & Luminous Pale Moon (visible in Night preset)
    const starCount = 900;
    const starPos = new Float32Array(starCount * 3);
    for (let i = 0; i < starCount; i++) {
      const theta = ((i * 2.39996) % (Math.PI * 2));
      const phi = Math.acos(0.12 + ((i * 73) % 1000) / 1150);
      const r = 780 + (i % 7) * 18;
      starPos[i * 3] = r * Math.sin(phi) * Math.cos(theta);
      starPos[i * 3 + 1] = r * Math.cos(phi);
      starPos[i * 3 + 2] = r * Math.sin(phi) * Math.sin(theta);
    }
    const starGeo = new THREE.BufferGeometry();
    starGeo.setAttribute('position', new THREE.BufferAttribute(starPos, 3));
    const starMat = new THREE.PointsMaterial({
      color: 0xe6f0ff,
      size: 2.2,
      sizeAttenuation: true,
      transparent: true,
      opacity: 0.85,
      fog: false,
      depthWrite: false,
    });
    this.nightStars = new THREE.Points(starGeo, starMat);
    this.nightStars.visible = false;
    this.scene.add(this.nightStars);

    const moonGeo = new THREE.SphereGeometry(14, 20, 16);
    const moonMat = new THREE.MeshBasicMaterial({
      color: 0xf4f0dc,
      fog: false,
    });
    this.moonMesh = new THREE.Mesh(moonGeo, moonMat);
    this.moonMesh.position.set(-220, 290, -480);
    this.moonMesh.visible = false;
    this.scene.add(this.moonMesh);

    // Build Entire Joseon Palace Realm
    this.buildWorld();

    // Weather & Environmental Particle Systems
    this.initWeatherParticleSystems();
    this.applyAtmosphere();

    // Event Listeners
    window.addEventListener('resize', this.handleResize);
    if (typeof ResizeObserver !== 'undefined') {
      this.resizeObserver = new ResizeObserver(() => {
        this.handleResize();
      });
      this.resizeObserver.observe(this.container);
    }
    this.renderer.domElement.addEventListener('pointerdown', this.handlePointerDown);

    // Start Animation Loop
    this.lastTime = performance.now();
    this.tick();
  }

  private buildWorld() {
    // 1. Broad Terraced Ground (대지 평면)
    const groundGeo = new THREE.PlaneGeometry(460, 560);
    const ground = new THREE.Mesh(groundGeo, this.materials.worldGround);
    ground.rotation.x = -Math.PI * 0.5;
    ground.position.set(0, 0, 10);
    ground.receiveShadow = true;
    this.scene.add(ground);

    // ========================================================
    // Zone A: Gwanghwamun & Gyeongbokgung Realm (광화문·경복궁 구역)
    // ========================================================
    this.gwanghwamunGroup.name = 'zone_gwanghwamun';

    // Sejong-daero & Gwanghwamun Square Boulevard paving (광장 보도)
    const squareGeo = new THREE.BoxGeometry(36, 0.08, 140);
    const squarePavement = new THREE.Mesh(squareGeo, this.materials.granite);
    squarePavement.position.set(0, 0.04, 85);
    squarePavement.receiveShadow = true;

    const gwanghwamun = buildGwanghwamun(this.materials);
    const geunjeongjeon = buildGeunjeongjeon(this.materials);
    const gyeonghoeru = buildGyeonghoeru(this.materials);
    const gwanghwamunSquare = buildGwanghwamunSquare(this.materials);
    const surroundings = buildSurroundings(this.materials);
    const modernCityscape = buildModernCityscape(this.materials);

    this.gwanghwamunGroup.add(
      squarePavement,
      gwanghwamun,
      geunjeongjeon,
      gyeonghoeru,
      gwanghwamunSquare,
      surroundings,
      modernCityscape
    );

    // Palace Night Lanterns
    const lanternSpots = [
      [0, 8.5, 3.2], // Gwanghwamun Munru
      [0, 5.0, -64], // Geunjeongjeon Court
      [-68, 6.0, -68], // Gyeonghoeru
    ];
    lanternSpots.forEach(([lx, ly, lz]) => {
      const pl = new THREE.PointLight(0xffaa44, 0.0, 35, 1.8);
      pl.position.set(lx, ly, lz);
      this.gwanghwamunGroup.add(pl);
      this.lanternLights.push(pl);
    });

    this.scene.add(this.gwanghwamunGroup);

    // ========================================================
    // Zone B: Seokchon Lake & Lotte World Tower Realm (석촌호수·롯데타워 구역)
    // ========================================================
    this.jamsilGroup.name = 'zone_jamsil';
    const seokchonLotte = buildSeokchonLotte(this.materials);
    this.jamsilGroup.add(seokchonLotte);

    // Jamsil night accent lanterns (Lotte Tower plaza & Magic Island)
    const jamsilLanternSpots = [
      [52, 16, -20], // Lotte Tower Entrance Plaza
      [-68, 12, 56], // Magic Castle
    ];
    jamsilLanternSpots.forEach(([lx, ly, lz]) => {
      const pl = new THREE.PointLight(0xffcc66, 0.0, 55, 1.5);
      pl.position.set(lx, ly, lz);
      this.jamsilGroup.add(pl);
      this.lanternLights.push(pl);
    });

    this.jamsilGroup.visible = this.currentZone === 'jamsil';
    this.scene.add(this.jamsilGroup);

    // ========================================================
    // Zone C: N Seoul Tower, Hannam-dong & Han River Bridge (남산·한남·한강대교 구역)
    // ========================================================
    this.namsanHanGroup.name = 'zone_namsan_han';
    const namsanHannamBridge = buildNamsanHannamBridge(this.materials);
    this.namsanHanGroup.add(namsanHannamBridge);

    // Night accent beacons (N Seoul Tower Pod, Some Sevit & Han River Bridge)
    const namsanLanternSpots = [
      [3, 100, -102], // N Seoul Tower Observatory
      [66, 7, 72], // Some Sevit Floating Pavilions
      [0, 12, 62], // Han River Bridge Arch Center
    ];
    namsanLanternSpots.forEach(([lx, ly, lz]) => {
      const pl = new THREE.PointLight(0xffbb55, 0.0, 65, 1.5);
      pl.position.set(lx, ly, lz);
      this.namsanHanGroup.add(pl);
      this.lanternLights.push(pl);
    });

    this.namsanHanGroup.visible = this.currentZone === 'namsan_han';
    this.scene.add(this.namsanHanGroup);

    // ========================================================
    // Zone D: Namhae German Village & Mulgeon Bay (남해 독일마을 구역)
    // ========================================================
    this.namhaeGermanGroup.name = 'zone_namhae_german';
    const namhaeVillage = buildNamhaeGermanVillage(this.materials);
    this.namhaeGermanGroup.add(namhaeVillage);

    // Night accent lights (Padoch Exhibition Plaza & Mulgeon Lighthouse)
    const namhaeLanternSpots = [
      [0, 26, -44], // Padoch Exhibition Hall & Deutscher Platz
      [-48, 16, 70], // Mulgeon Breakwater Lighthouse
    ];
    namhaeLanternSpots.forEach(([lx, ly, lz]) => {
      const pl = new THREE.PointLight(0xffbb66, 0.0, 70, 1.5);
      pl.position.set(lx, ly, lz);
      this.namhaeGermanGroup.add(pl);
      this.lanternLights.push(pl);
    });

    this.namhaeGermanGroup.visible = this.currentZone === 'namhae_german';
    this.scene.add(this.namhaeGermanGroup);

    // ========================================================
    // Zone E: Jeonju Hanok Village (전북 전주 한옥마을 구역)
    // ========================================================
    this.jeonjuHanokGroup.name = 'zone_jeonju_hanok';
    const jeonjuVillage = buildJeonjuHanokVillage(this.materials);
    this.jeonjuHanokGroup.add(jeonjuVillage);

    // Night accent lanterns (Gyeonggijeon Shrine, Taejo-ro Center, Cheongyeonru Bridge, Omokdae Pavilion)
    const jeonjuLanternSpots = [
      [-10, 8, -38],
      [14, 6, 18],
      [0, 9, 74],
      [86, 22, 28],
    ];
    jeonjuLanternSpots.forEach(([lx, ly, lz]) => {
      const pl = new THREE.PointLight(0xffb85c, 0.0, 75, 1.5);
      pl.position.set(lx, ly, lz);
      this.jeonjuHanokGroup.add(pl);
      this.lanternLights.push(pl);
    });

    this.jeonjuHanokGroup.visible = this.currentZone === 'jeonju_hanok';
    this.scene.add(this.jeonjuHanokGroup);

    // ========================================================
    // Zone F: Mt. Jirisan & Cheonghakdong Village (지리산 · 청학동 마을 구역)
    // ========================================================
    this.jirisanGroup.name = 'zone_jirisan_cheonghak';
    const jirisanBuilt = buildJirisanCheonghak(this.materials);
    this.jirisanGroup.add(jirisanBuilt.group);
    this.jirisanUpdate = jirisanBuilt.update;

    // Warm evening lanterns (Cheonghak Seodang, Village Plaza, Samseonggung Pond, Cheonghakjeong Pavilion)
    const jirisanLanternSpots = [
      [40, 20, 8],
      [34, 16, 34],
      [-54, 21, -8],
      [-20, 14, 44],
    ];
    jirisanLanternSpots.forEach(([lx, ly, lz]) => {
      const pl = new THREE.PointLight(0xffb85c, 0.0, 85, 1.45);
      pl.position.set(lx, ly, lz);
      this.jirisanGroup.add(pl);
      this.lanternLights.push(pl);
    });

    this.jirisanGroup.visible = this.currentZone === 'jirisan_cheonghak';
    this.scene.add(this.jirisanGroup);

    // Interactive Floating Landmark Discovery Badges (클릭 가능한 문화유산 및 현대 랜드마크 마커)
    this.createDiscoveryMarkers();
  }

  private createDiscoveryMarkers() {
    const markerData: { id: string; zone: SceneZone; pos: [number, number, number] }[] = [
      { id: 'gwanghwamun', zone: 'gwanghwamun', pos: [0, 15, 0] },
      { id: 'woldae', zone: 'gwanghwamun', pos: [0, 2.5, 24] },
      { id: 'haechi', zone: 'gwanghwamun', pos: [-9.2, 4.0, 28] },
      { id: 'geunjeongjeon', zone: 'gwanghwamun', pos: [0, 20, -68] },
      { id: 'eojwa', zone: 'gwanghwamun', pos: [0, 6.0, -70] },
      { id: 'pumgyeseok', zone: 'gwanghwamun', pos: [5.2, 1.8, -42] },
      { id: 'gyeonghoeru', zone: 'gwanghwamun', pos: [-68, 14, -68] },
      { id: 'pillars_48', zone: 'gwanghwamun', pos: [-68, 3.5, -60] },
      { id: 'sejong', zone: 'gwanghwamun', pos: [0, 8.5, 68] },
      { id: 'yisunsin', zone: 'gwanghwamun', pos: [0, 13.5, 120] },
      { id: 'bugaksan', zone: 'gwanghwamun', pos: [0, 48, -190] },
      { id: 'cheoma_craft', zone: 'gwanghwamun', pos: [6, 12.0, 4] },
      { id: 'hongyemun_vault', zone: 'gwanghwamun', pos: [0, 4.0, 0] },
      // Modern Gwanghwamun Architecture Landmarks
      { id: 'gwanghwamun_crossroad', zone: 'gwanghwamun', pos: [0, 8.0, 150] },
      { id: 'kyobo_building', zone: 'gwanghwamun', pos: [70, 36, 160] },
      { id: 'sejong_center', zone: 'gwanghwamun', pos: [-72, 16, 115] },
      { id: 'gov_complex', zone: 'gwanghwamun', pos: [-74, 26, 60] },
      { id: 'history_museum', zone: 'gwanghwamun', pos: [68, 18, 45] },
      // Seokchon Lake & Lotte World Complex Landmarks
      { id: 'lotte_world_tower', zone: 'jamsil', pos: [52, 118, -36] },
      { id: 'seokchon_lake', zone: 'jamsil', pos: [68, 6.5, 65] },
      { id: 'lotte_world_magic_island', zone: 'jamsil', pos: [-68, 22, 56] },
      { id: 'lotte_world_mall', zone: 'jamsil', pos: [82, 22, -28] },
      { id: 'jamsil_crossroad', zone: 'jamsil', pos: [0, 6.0, 0] },
      // Namsan Tower, Hannam-dong & Han River Bridge Landmarks
      { id: 'hangang_bridge_crossing', zone: 'namsan_han', pos: [0, 18, 62] },
      { id: 'n_seoul_tower', zone: 'namsan_han', pos: [3, 98, -102] },
      { id: 'hannam_dong', zone: 'namsan_han', pos: [-34, 18, -37] },
      { id: 'namsan_mountain', zone: 'namsan_han', pos: [-10.5, 53, -96] },
      { id: 'hangang_river_park', zone: 'namsan_han', pos: [66, 8.5, 72] },
      // Namhae German Village & Mulgeon Bay Landmarks
      { id: 'namhae_village_overview', zone: 'namhae_german', pos: [0, 18, -14] },
      { id: 'padoch_memorial', zone: 'namhae_german', pos: [0, 32, -46] },
      { id: 'mulgeon_forest', zone: 'namhae_german', pos: [0, 8, 28] },
      { id: 'mulgeon_lighthouse', zone: 'namhae_german', pos: [-48, 19, 70] },
      { id: 'german_terraced_villas', zone: 'namhae_german', pos: [-40, 13, -6] },
      // Jeonju Hanok Village Landmarks
      { id: 'jeonju_hanok_overview', zone: 'jeonju_hanok', pos: [14, 14, 18] },
      { id: 'gyeonggijeon_shrine', zone: 'jeonju_hanok', pos: [-10, 15, -42] },
      { id: 'jeondong_cathedral', zone: 'jeonju_hanok', pos: [-78, 29, 18] },
      { id: 'omokdae_pavilion', zone: 'jeonju_hanok', pos: [86, 28, 28] },
      { id: 'cheongyeonru_stream', zone: 'jeonju_hanok', pos: [0, 14, 74] },
      // Jirisan & Cheonghakdong Village Landmarks
      { id: 'cheonghakdong_village', zone: 'jirisan_cheonghak', pos: [38, 22, 8] },
      { id: 'jirisan_cheonwangbong', zone: 'jirisan_cheonghak', pos: [0, 82, -148] },
      { id: 'samseonggung_sanctuary', zone: 'jirisan_cheonghak', pos: [-54, 24, -4] },
      { id: 'cheonghak_seodang', zone: 'jirisan_cheonghak', pos: [40, 22, 4] },
      { id: 'cheonghak_valley_waterfall', zone: 'jirisan_cheonghak', pos: [-19, 20, -48] },
    ];

    const beaconGeo = new THREE.OctahedronGeometry(0.42, 0);
    const ringGeo = new THREE.RingGeometry(0.56, 0.72, 24);

    markerData.forEach((item) => {
      const markerGroup = new THREE.Group();
      markerGroup.position.set(item.pos[0], item.pos[1], item.pos[2]);

      const beaconMat = new THREE.MeshBasicMaterial({
        color: 0xffe49e,
        transparent: true,
        opacity: 0.72,
      });
      const beacon = new THREE.Mesh(beaconGeo, beaconMat);

      const ringMat = new THREE.MeshBasicMaterial({
        color: 0xffd27a,
        side: THREE.DoubleSide,
        transparent: true,
        opacity: 0.46,
        depthWrite: false,
      });
      const ring = new THREE.Mesh(ringGeo, ringMat);
      ring.rotation.x = -Math.PI * 0.5;

      markerGroup.add(beacon, ring);

      // Attach marker visuals inside its corresponding zone group so switching zones hides inactive markers
      const targetParent =
        item.zone === 'jamsil'
          ? this.jamsilGroup
          : item.zone === 'namsan_han'
          ? this.namsanHanGroup
          : item.zone === 'namhae_german'
          ? this.namhaeGermanGroup
          : item.zone === 'jeonju_hanok'
          ? this.jeonjuHanokGroup
          : item.zone === 'jirisan_cheonghak'
          ? this.jirisanGroup
          : this.gwanghwamunGroup;
      targetParent.add(markerGroup);

      // Invisible hit proxy sphere for easy clicking
      const hitGeo = new THREE.SphereGeometry(3.2, 8, 8);
      const hitMat = new THREE.MeshBasicMaterial({ visible: false });
      const hitMesh = new THREE.Mesh(hitGeo, hitMat);
      hitMesh.position.set(item.pos[0], item.pos[1], item.pos[2]);
      targetParent.add(hitMesh);

      this.clickableMarkers.push({ mesh: hitMesh, landmarkId: item.id, zone: item.zone });
    });
  }

  private initWeatherParticleSystems() {
    // 1. Snow Particle System (함박눈)
    const snowCount = 2800;
    this.snowPositions = new Float32Array(snowCount * 3);
    this.snowVelocities = new Float32Array(snowCount * 3);

    for (let i = 0; i < snowCount; i++) {
      const i3 = i * 3;
      this.snowPositions[i3] = (Math.random() - 0.5) * 260; // X
      this.snowPositions[i3 + 1] = Math.random() * 68 + 1; // Y
      this.snowPositions[i3 + 2] = (Math.random() - 0.5) * 300; // Z

      // [fallSpeed, swaySpeed, phase]
      this.snowVelocities[i3] = 2.5 + Math.random() * 3.0;
      this.snowVelocities[i3 + 1] = 0.8 + Math.random() * 1.5;
      this.snowVelocities[i3 + 2] = Math.random() * Math.PI * 2;
    }

    this.snowGeometry = new THREE.BufferGeometry();
    this.snowGeometry.setAttribute('position', new THREE.BufferAttribute(this.snowPositions, 3));

    this.snowTexture = createSnowParticleTexture();
    const snowMaterial = new THREE.PointsMaterial({
      size: 1.8,
      map: this.snowTexture,
      transparent: true,
      opacity: 0.85,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });

    this.snowParticles = new THREE.Points(this.snowGeometry, snowMaterial);
    this.snowParticles.visible = false;
    this.scene.add(this.snowParticles);

    // 2. Light Rain Particle System (가랑비)
    const rainCount = 4200;
    this.rainPositions = new Float32Array(rainCount * 3);
    this.rainVelocities = new Float32Array(rainCount * 3);

    for (let i = 0; i < rainCount; i++) {
      const i3 = i * 3;
      this.rainPositions[i3] = (Math.random() - 0.5) * 240;
      this.rainPositions[i3 + 1] = Math.random() * 68 + 1;
      this.rainPositions[i3 + 2] = (Math.random() - 0.5) * 280;

      // [fallSpeed, driftX, driftZ]
      this.rainVelocities[i3] = 45.0 + Math.random() * 15.0;
      this.rainVelocities[i3 + 1] = -4.0 - Math.random() * 3.0;
      this.rainVelocities[i3 + 2] = -2.0 - Math.random() * 2.0;
    }

    this.rainGeometry = new THREE.BufferGeometry();
    this.rainGeometry.setAttribute('position', new THREE.BufferAttribute(this.rainPositions, 3));

    this.rainTexture = createRainParticleTexture();
    const rainMaterial = new THREE.PointsMaterial({
      size: 2.2,
      map: this.rainTexture,
      transparent: true,
      opacity: 0.65,
      blending: THREE.NormalBlending,
      depthWrite: false,
    });

    this.rainParticles = new THREE.Points(this.rainGeometry, rainMaterial);
    this.rainParticles.visible = false;
    this.scene.add(this.rainParticles);
  }

  private updateWeather(dt: number, timeSec: number) {
    if (this.currentWeather === 'clear') return;

    if (this.currentWeather === 'snow' && this.snowPositions && this.snowVelocities && this.snowGeometry) {
      const count = this.snowPositions.length / 3;
      for (let i = 0; i < count; i++) {
        const i3 = i * 3;
        const fallSpeed = this.snowVelocities[i3];
        const swayFreq = this.snowVelocities[i3 + 1];
        const phase = this.snowVelocities[i3 + 2];

        this.snowPositions[i3 + 1] -= fallSpeed * dt;
        this.snowPositions[i3] += Math.sin(timeSec * swayFreq + phase) * 0.9 * dt;
        this.snowPositions[i3 + 2] += Math.cos(timeSec * swayFreq * 0.8 + phase) * 0.6 * dt;

        if (this.snowPositions[i3 + 1] < 0.2) {
          this.snowPositions[i3 + 1] = 68.0;
          this.snowPositions[i3] = (Math.random() - 0.5) * 260;
          this.snowPositions[i3 + 2] = (Math.random() - 0.5) * 300;
        }
      }
      this.snowGeometry.attributes.position.needsUpdate = true;
    } else if (this.currentWeather === 'rain' && this.rainPositions && this.rainVelocities && this.rainGeometry) {
      const count = this.rainPositions.length / 3;
      for (let i = 0; i < count; i++) {
        const i3 = i * 3;
        const fallSpeed = this.rainVelocities[i3];
        const driftX = this.rainVelocities[i3 + 1];
        const driftZ = this.rainVelocities[i3 + 2];

        this.rainPositions[i3 + 1] -= fallSpeed * dt;
        this.rainPositions[i3] += driftX * dt;
        this.rainPositions[i3 + 2] += driftZ * dt;

        if (this.rainPositions[i3 + 1] < 0.2) {
          this.rainPositions[i3 + 1] = 68.0;
          this.rainPositions[i3] = (Math.random() - 0.5) * 240;
          this.rainPositions[i3 + 2] = (Math.random() - 0.5) * 280;
        }
      }
      this.rainGeometry.attributes.position.needsUpdate = true;
    }
  }

  public setWeather(weather: WeatherEffect) {
    this.currentWeather = weather;

    if (this.snowParticles) {
      this.snowParticles.visible = weather === 'snow';
    }
    if (this.rainParticles) {
      this.rainParticles.visible = weather === 'rain';
    }

    this.applyAtmosphere();
  }

  private applyAtmosphere() {
    const config = getLightingPreset(this.currentTimePreset);
    const skyUniforms = this.sky.material.uniforms;

    if (this.currentWeather === 'snow') {
      this.sky.visible = false;
      if (this.nightStars) this.nightStars.visible = false;
      if (this.moonMesh) this.moonMesh.visible = false;
      this.scene.background = new THREE.Color(0xdce7f2);
      if (this.scene.fog instanceof THREE.Fog) {
        this.scene.fog.color.setHex(0xdce7f2);
        this.scene.fog.near = 40;
        this.scene.fog.far = 280;
      }
      this.sunLight.intensity = config.sunIntensity * 0.75;
      this.rimLight.intensity = 0.25;
      this.ambientLight.intensity = Math.max(config.ambientIntensity, 0.45);
      this.renderer.toneMappingExposure = Math.min(config.exposure * 1.05, 1.25);
    } else if (this.currentWeather === 'rain') {
      this.sky.visible = false;
      if (this.nightStars) this.nightStars.visible = false;
      if (this.moonMesh) this.moonMesh.visible = false;
      this.scene.background = new THREE.Color(0x9aa8b5);
      if (this.scene.fog instanceof THREE.Fog) {
        this.scene.fog.color.setHex(0x9aa8b5);
        this.scene.fog.near = 35;
        this.scene.fog.far = 220;
      }
      this.sunLight.intensity = config.sunIntensity * 0.5;
      this.rimLight.intensity = 0.2;
      this.ambientLight.intensity = Math.max(config.ambientIntensity, 0.4);
      this.renderer.toneMappingExposure = config.exposure * 0.9;
    } else {
      const isJirisanZone = this.currentZone === 'jirisan_cheonghak';
      const activeSunPos: [number, number, number] = isJirisanZone
        ? this.currentTimePreset === 'sunset'
          ? [-108, 34, 72]
          : this.currentTimePreset === 'dawn'
          ? [102, 28, 64]
          : this.currentTimePreset === 'night'
          ? [32, 68, -40]
          : [94, 52, 62]
        : config.sunPosition;

      this.sunLight.color.setHex(
        isJirisanZone && this.currentTimePreset === 'sunset' ? 0xff9b4a : config.sunColor
      );
      this.sunLight.intensity =
        isJirisanZone && this.currentTimePreset === 'day'
          ? config.sunIntensity * 1.18
          : isJirisanZone && this.currentTimePreset === 'sunset'
          ? config.sunIntensity * 1.25
          : config.sunIntensity;
      this.sunLight.position.set(...activeSunPos);

      // Opposite-sun rim light for clean silhouette edge separation
      this.rimLight.position.set(
        -activeSunPos[0] * 0.85,
        Math.max(22, activeSunPos[1] * 0.55),
        -activeSunPos[2] * 0.85
      );
      if (this.currentTimePreset === 'sunset') {
        this.rimLight.color.setHex(0xffb88c);
        this.rimLight.intensity = isJirisanZone ? 0.65 : 0.55;
      } else if (this.currentTimePreset === 'dawn') {
        this.rimLight.color.setHex(0xfbc8a8);
        this.rimLight.intensity = 0.45;
      } else if (this.currentTimePreset === 'night') {
        this.rimLight.color.setHex(0x6b8fd4);
        this.rimLight.intensity = 0.38;
      } else {
        this.rimLight.color.setHex(0x9ec8f5);
        this.rimLight.intensity = isJirisanZone ? 0.52 : 0.48;
      }

      this.hemiLight.color.setHex(config.hemiSkyColor);
      this.hemiLight.groundColor.setHex(config.hemiGroundColor);
      this.hemiLight.intensity =
        isJirisanZone && this.currentTimePreset === 'day'
          ? config.hemiIntensity * 0.9
          : config.hemiIntensity;

      this.ambientLight.intensity = isJirisanZone
        ? config.ambientIntensity * 0.82
        : config.ambientIntensity;

      // Configure physical Rayleigh/Mie sky shader for Clear weather
      const isNight = this.currentTimePreset === 'night';
      this.sky.visible = !isNight;
      if (this.nightStars) this.nightStars.visible = isNight;
      if (this.moonMesh) this.moonMesh.visible = isNight;

      if (!isNight) {
        const sunDir = new THREE.Vector3(...activeSunPos).normalize();
        if (this.currentTimePreset === 'sunset') {
          skyUniforms['turbidity'].value = 10.5;
          skyUniforms['rayleigh'].value = 3.35;
          skyUniforms['mieCoefficient'].value = 0.011;
          skyUniforms['mieDirectionalG'].value = 0.86;
          sunDir.set(-0.82, 0.095, -0.52).normalize();
        } else if (this.currentTimePreset === 'dawn') {
          skyUniforms['turbidity'].value = 6.0;
          skyUniforms['rayleigh'].value = 2.55;
          skyUniforms['mieCoefficient'].value = 0.0055;
          skyUniforms['mieDirectionalG'].value = 0.8;
          sunDir.set(0.75, 0.16, 0.58).normalize();
        } else {
          skyUniforms['turbidity'].value = isJirisanZone ? 2.4 : 1.9;
          skyUniforms['rayleigh'].value = isJirisanZone ? 2.15 : 2.35;
          skyUniforms['mieCoefficient'].value = isJirisanZone ? 0.003 : 0.0022;
          skyUniforms['mieDirectionalG'].value = 0.78;
          sunDir.set(0.55, 0.36, 0.74).normalize();
        }
        skyUniforms['sunPosition'].value.copy(sunDir.multiplyScalar(1000));
      }

      const isPanoramicZone = this.currentZone !== 'gwanghwamun';
      const fogHex = this.currentTimePreset === 'sunset'
        ? (isJirisanZone ? 0xd99262 : 0xe5b291)
        : isJirisanZone && this.currentTimePreset === 'day'
        ? 0xcbdcf0
        : config.fogColor;
      this.scene.background = new THREE.Color(fogHex);
      if (this.scene.fog instanceof THREE.Fog) {
        this.scene.fog.color.setHex(fogHex);
        this.scene.fog.near = isJirisanZone
          ? this.currentTimePreset === 'sunset' || this.currentTimePreset === 'dawn'
            ? 145
            : 185
          : isPanoramicZone
          ? Math.max(config.fogNear, 190)
          : config.fogNear;
        this.scene.fog.far = isJirisanZone
          ? this.currentTimePreset === 'sunset' || this.currentTimePreset === 'dawn'
            ? 560
            : 690
          : isPanoramicZone
          ? Math.max(config.fogFar, 680)
          : config.fogFar;
      }

      this.renderer.toneMappingExposure =
        this.currentTimePreset === 'sunset' ? config.exposure * 0.96 : config.exposure * 0.97;
    }

    this.lanternLights.forEach((light) => {
      light.intensity = this.currentWeather !== 'clear'
        ? Math.max(config.lanternIntensity, 1.2)
        : config.lanternIntensity;
    });
  }

  private handlePointerDown = (event: MouseEvent) => {
    if (this.currentVrMode !== 'none') return;

    const rect = this.renderer.domElement.getBoundingClientRect();
    this.mouse.x = ((event.clientX - rect.left) / rect.width) * 2 - 1;
    this.mouse.y = -((event.clientY - rect.top) / rect.height) * 2 + 1;

    this.raycaster.setFromCamera(this.mouse, this.camera);
    const activeMarkers = this.clickableMarkers.filter((m) => m.zone === this.currentZone);
    const meshes = activeMarkers.map((m) => m.mesh);
    const intersects = this.raycaster.intersectObjects(meshes);

    if (intersects.length > 0) {
      const hit = activeMarkers.find((m) => m.mesh === intersects[0].object);
      if (hit) {
        this.onLandmarkSelect(hit.landmarkId);
      }
    }
  };

  private handleResize = () => {
    if (!this.container || this.isDestroyed) return;
    const width = this.container.clientWidth;
    const height = this.container.clientHeight;
    this.camera.aspect = width / height;
    this.camera.updateProjectionMatrix();
    this.renderer.setSize(width, height);
    if (this.stereoEffect) {
      this.stereoEffect.setSize(width, height);
    }
    if (!this.renderer.xr.isPresenting) {
      this.renderer.render(this.scene, this.camera);
    }
  };

  public setZone(zone: SceneZone) {
    if (this.currentZone === zone) return;
    this.stopBridgeDrive();
    this.currentZone = zone;
    this.gwanghwamunGroup.visible = zone === 'gwanghwamun';
    this.jamsilGroup.visible = zone === 'jamsil';
    this.namsanHanGroup.visible = zone === 'namsan_han';
    this.namhaeGermanGroup.visible = zone === 'namhae_german';
    this.jeonjuHanokGroup.visible = zone === 'jeonju_hanok';
    this.jirisanGroup.visible = zone === 'jirisan_cheonghak';

    if (!this.isSoftwareGl) {
      const bound =
        zone === 'jirisan_cheonghak'
          ? 160
          : zone === 'namsan_han' || zone === 'namhae_german' || zone === 'jeonju_hanok'
          ? 140
          : zone === 'jamsil'
          ? 130
          : 60;
      this.sunLight.shadow.camera.left = -bound;
      this.sunLight.shadow.camera.right = bound;
      this.sunLight.shadow.camera.top = bound;
      this.sunLight.shadow.camera.bottom = -bound;
      this.sunLight.shadow.camera.far =
        zone === 'jirisan_cheonghak' ? 360 : zone === 'gwanghwamun' ? 180 : 300;
      this.sunLight.shadow.camera.updateProjectionMatrix();
    }

    const overview = getZoneOverviewCamera(zone);
    this.isTransitioning = false;
    this.targetCamPos = null;
    this.targetLookAt = null;
    this.camera.position.set(...overview.position);
    this.controls.target.set(...overview.target);
    this.controls.update();
    this.applyAtmosphere();
    this.emitCameraTelemetry(true);
    if (!this.renderer.xr.isPresenting) {
      this.renderer.render(this.scene, this.camera);
    }
  }

  public resetZoneOverview() {
    this.stopBridgeDrive();
    const overview = getZoneOverviewCamera(this.currentZone);
    this.flyTo(overview.position, overview.target);
  }

  public startBridgeDrive() {
    if (this.currentZone !== 'namsan_han') {
      this.setZone('namsan_han');
    }
    this.isTransitioning = false;
    this.targetCamPos = null;
    this.targetLookAt = null;
    this.isBridgeDriving = true;
    this.bridgeDriveProgress = 0;
    const pose = evaluateBridgeCrossingPose(0);
    this.camera.position.set(...pose.position);
    this.controls.target.set(...pose.target);
    this.camera.lookAt(this.controls.target);
    this.emitCameraTelemetry(true);
    this.onBridgeDriveStateChange?.(true);
  }

  public stopBridgeDrive() {
    if (!this.isBridgeDriving) return;
    this.isBridgeDriving = false;
    this.onBridgeDriveStateChange?.(false);
  }

  public setTimePreset(preset: TimePreset) {
    this.currentTimePreset = preset;
    this.applyAtmosphere();
  }

  public setRenderingMode(mode: RenderingMode) {
    const isWireframe = mode === 'architectural';
    this.materials.giwaRoof.wireframe = isWireframe;
    this.materials.dancheong.wireframe = isWireframe;
    this.materials.granite.wireframe = isWireframe;
    this.materials.worldGround.wireframe = isWireframe;
    this.materials.royalWood.wireframe = isWireframe;
    this.materials.lotteTowerGlass.wireframe = isWireframe;
    this.materials.lotteMallFacade.wireframe = isWireframe;
    this.materials.magicCastleWall.wireframe = isWireframe;
    this.materials.namsanTowerPod.wireframe = isWireframe;
    this.materials.hannamVilla.wireframe = isWireframe;
    this.materials.bridgeSteel.wireframe = isWireframe;
    this.materials.leeumTerracotta.wireframe = isWireframe;
    this.materials.germanRoofTile.wireframe = isWireframe;
    this.materials.germanHouseWall.wireframe = isWireframe;
    this.materials.namhaeStoneWall.wireframe = isWireframe;
    this.materials.namhaeCobbleRoad.wireframe = isWireframe;
    this.materials.namhaeLawn.wireframe = isWireframe;
    this.materials.treeBark.wireframe = isWireframe;
    this.materials.leafCanopy.wireframe = isWireframe;
    this.materials.blossomCanopy.wireframe = isWireframe;
    this.materials.coastalRock.wireframe = isWireframe;
    this.materials.waterPond.wireframe = isWireframe;
    this.materials.seokchonWater.wireframe = isWireframe;
    this.materials.hanRiverWater.wireframe = isWireframe;
    this.materials.namhaeSeaWater.wireframe = isWireframe;
    this.materials.jeondongBrick.wireframe = isWireframe;
    this.materials.hanokWall.wireframe = isWireframe;
    this.materials.jeonjuWater.wireframe = isWireframe;
    this.materials.chogaRoof.wireframe = isWireframe;
    this.materials.doltapStone.wireframe = isWireframe;
    this.materials.samseongWater.wireframe = isWireframe;

    if (mode === 'night_lanterns') {
      this.setTimePreset('night');
    }
  }

  public flyTo(position: [number, number, number], target: [number, number, number]) {
    this.stopBridgeDrive();
    this.targetCamPos = [...position];
    this.targetLookAt = [...target];
    this.isTransitioning = true;
  }

  public setAutoRotate(enabled: boolean) {
    this.isAutoRotating = enabled;
    this.controls.autoRotate = enabled;
    this.controls.autoRotateSpeed = 1.0;
  }

  // ==========================================
  // WebXR & Cardboard VR Methods
  // ==========================================

  public async isWebXrSupported(): Promise<boolean> {
    if (typeof navigator === 'undefined' || !('xr' in navigator) || !navigator.xr) {
      return false;
    }
    try {
      return await navigator.xr.isSessionSupported('immersive-vr');
    } catch {
      return false;
    }
  }

  public async startWebXr(): Promise<boolean> {
    if (typeof navigator === 'undefined' || !('xr' in navigator) || !navigator.xr) {
      throw new Error('이 브라우저는 WebXR API를 지원하지 않습니다.');
    }

    const isSupported = await navigator.xr.isSessionSupported('immersive-vr');
    if (!isSupported) {
      throw new Error('연결된 WebXR VR 헤드셋 장치를 찾을 수 없습니다.');
    }

    const sessionInit: XRSessionInit = {
      optionalFeatures: ['local-floor', 'bounded-floor', 'layers'],
    };

    const session = await navigator.xr.requestSession('immersive-vr', sessionInit);
    this.xrSession = session;

    session.addEventListener('end', () => {
      this.currentVrMode = 'none';
      this.xrSession = null;
      this.controls.enabled = true;
      this.cameraDolly.position.set(0, 0, 0);
      this.renderer.setAnimationLoop(null);
      this.onVrStateChange?.({ isPresenting: false, mode: 'none' });
      this.lastTime = performance.now();
      if (!this.isSoftwareGl) {
        this.frameId = requestAnimationFrame(this.tick);
      }
    });

    try {
      await this.renderer.xr.setReferenceSpaceType('local-floor');
    } catch {
      try {
        await this.renderer.xr.setReferenceSpaceType('local');
      } catch {
        // Fallback gracefully if not supported
      }
    }

    await this.renderer.xr.setSession(session);

    // Place camera dolly at human eye level standing on Gwanghwamun Woldae
    this.cameraDolly.position.set(0, 0, 24);
    this.camera.position.set(0, 1.6, 0);

    this.currentVrMode = 'webxr';
    this.controls.enabled = false;
    this.onVrStateChange?.({ isPresenting: true, mode: 'webxr' });

    // WebXR frames are driven via setAnimationLoop
    this.renderer.setAnimationLoop(this.tick);
    return true;
  }

  public startCardboard(): void {
    if (this.currentVrMode === 'cardboard') return;

    this.currentVrMode = 'cardboard';
    this.controls.enabled = true;

    // Position camera at human eye height on Gwanghwamun Woldae facing the gatehouse
    this.cameraDolly.position.set(0, 0, 0);
    this.camera.position.set(0, 1.65, 24);
    this.controls.target.set(0, 4.5, 0);
    this.controls.update();

    if (this.stereoEffect) {
      this.stereoEffect.setSize(this.container.clientWidth, this.container.clientHeight);
    }

    // Attach device orientation for mobile Cardboard head-tracking
    if (typeof window !== 'undefined' && 'DeviceOrientationEvent' in window) {
      const DeviceOrientationEventAny = window.DeviceOrientationEvent as any;
      if (typeof DeviceOrientationEventAny.requestPermission === 'function') {
        DeviceOrientationEventAny.requestPermission().catch(() => {});
      }

      this.deviceOrientationHandler = (event: DeviceOrientationEvent) => {
        if (this.currentVrMode !== 'cardboard') return;
        if (event.alpha === null || event.beta === null || event.gamma === null) return;

        const alpha = THREE.MathUtils.degToRad(event.alpha);
        const beta = THREE.MathUtils.degToRad(event.beta);
        const gamma = THREE.MathUtils.degToRad(event.gamma);
        const orient = typeof window.orientation !== 'undefined'
          ? THREE.MathUtils.degToRad(Number(window.orientation))
          : 0;

        this.deviceEuler.set(beta, alpha, -gamma, 'YXZ');
        this.camera.quaternion.setFromEuler(this.deviceEuler);
        const qScreen = new THREE.Quaternion();
        qScreen.setFromAxisAngle(new THREE.Vector3(0, 0, 1), -orient);
        this.camera.quaternion.multiply(qScreen);
      };

      window.addEventListener('deviceorientation', this.deviceOrientationHandler, true);
    }

    // Attempt fullscreen for immersive mobile viewing
    if (this.container.requestFullscreen) {
      this.container.requestFullscreen().catch(() => {});
    }

    this.onVrStateChange?.({ isPresenting: true, mode: 'cardboard' });
  }

  public exitVr(): void {
    if (this.currentVrMode === 'webxr' && this.xrSession) {
      this.xrSession.end().catch(() => {});
      return;
    }

    if (this.currentVrMode === 'cardboard') {
      this.currentVrMode = 'none';
      if (this.deviceOrientationHandler) {
        window.removeEventListener('deviceorientation', this.deviceOrientationHandler, true);
        this.deviceOrientationHandler = null;
      }
      if (typeof document !== 'undefined' && document.fullscreenElement) {
        document.exitFullscreen().catch(() => {});
      }

      // Reset renderer viewport and scissor
      this.renderer.setScissorTest(false);
      this.renderer.setSize(this.container.clientWidth, this.container.clientHeight);

      // Restore camera to panoramic overview
      this.camera.position.set(0, 12, 48);
      this.controls.target.set(0, 5, 0);
      this.controls.update();

      this.onVrStateChange?.({ isPresenting: false, mode: 'none' });
    }
  }

  public teleportVr(position: [number, number, number], target: [number, number, number]): void {
    if (this.currentVrMode === 'webxr') {
      // Move dolly in world space so headset maintains relative 6DoF
      this.cameraDolly.position.set(position[0], position[1], position[2]);
    } else {
      this.camera.position.set(position[0], position[1] + 1.65, position[2]);
      this.controls.target.set(target[0], target[1], target[2]);
      this.controls.update();
    }
  }

  public getVrMode(): VrMode {
    return this.currentVrMode;
  }

  // ==========================================
  // Render Loop
  // ==========================================

  private tick = (_timestamp?: number, _frame?: XRFrame) => {
    if (this.isDestroyed) return;

    const now = performance.now();
    const dt = Math.min((now - this.lastTime) / 1000, 0.1);
    this.lastTime = now;

    // Animated Bridge Crossing Drive (남산·한강대교 횡단 시점 주행)
    if (!this.renderer.xr.isPresenting && this.isBridgeDriving) {
      this.bridgeDriveProgress = Math.min(1, this.bridgeDriveProgress + dt * 0.085);
      const pose = evaluateBridgeCrossingPose(this.bridgeDriveProgress);
      this.camera.position.set(...pose.position);
      this.controls.target.set(...pose.target);
      if (this.bridgeDriveProgress >= 1) {
        this.stopBridgeDrive();
      }
    }

    // Smooth exponential damped camera transition (when not in WebXR presenting)
    if (!this.renderer.xr.isPresenting && this.isTransitioning && this.targetCamPos && this.targetLookAt) {
      const currentPos: [number, number, number] = [
        this.camera.position.x,
        this.camera.position.y,
        this.camera.position.z,
      ];
      const currentTarget: [number, number, number] = [
        this.controls.target.x,
        this.controls.target.y,
        this.controls.target.z,
      ];

      const dampSpeed = this.isSoftwareGl ? 14.0 : 4.2;
      const newPos = dampVector3(currentPos, this.targetCamPos, dampSpeed, dt);
      const newTarget = dampVector3(currentTarget, this.targetLookAt, dampSpeed, dt);

      this.camera.position.set(...newPos);
      this.controls.target.set(...newTarget);

      const posDist = Math.hypot(
        newPos[0] - this.targetCamPos[0],
        newPos[1] - this.targetCamPos[1],
        newPos[2] - this.targetCamPos[2]
      );
      if (posDist < 0.15) {
        this.camera.position.set(...this.targetCamPos);
        this.controls.target.set(...this.targetLookAt);
        this.isTransitioning = false;
        this.targetCamPos = null;
        this.targetLookAt = null;
      }
    }

    // Update environmental weather particles (snow or rain), water shaders, and Jirisan cloud sea
    this.updateWeather(dt, now * 0.001);
    this.materials.updateWaterTime(now * 0.001);
    if (this.currentZone === 'jirisan_cheonghak' && this.jirisanUpdate) {
      this.jirisanUpdate(now * 0.001);
    }

    if (this.renderer.xr.isPresenting) {
      // In WebXR presenting mode, Three.js internal XRManager renders stereoscopic views
      this.renderer.render(this.scene, this.camera);
      return;
    } else if (this.currentVrMode === 'cardboard' && this.stereoEffect) {
      if (!this.deviceOrientationHandler) {
        this.controls.update();
        if (this.camera.position.y < 1.2) this.camera.position.y = 1.2;
      }
      this.stereoEffect.render(this.scene, this.camera);
    } else {
      if (this.isBridgeDriving) {
        // Drive cleanly along the bridge deck looking upward through twin arches without polar-angle snap
        this.camera.lookAt(this.controls.target);
      } else {
        this.controls.update();
        if (this.camera.position.y < 1.2) this.camera.position.y = 1.2;
      }
      this.renderer.render(this.scene, this.camera);
    }

    this.emitCameraTelemetry(false, now);

    if (this.isSoftwareGl) {
      this.afterDraw(this.tick);
    } else {
      this.frameId = requestAnimationFrame(this.tick);
    }
  };

  private emitCameraTelemetry(force: boolean, now: number = performance.now()) {
    if (!this.onCameraMove || this.isDestroyed) return;
    if (!force && now - this.lastTelemetryTime < 110) return;

    const px = this.camera.position.x;
    const py = this.camera.position.y;
    const pz = this.camera.position.z;
    const tx = this.controls.target.x;
    const ty = this.controls.target.y;
    const tz = this.controls.target.z;

    if (!force) {
      const moved =
        Math.abs(px - this.lastSentPos[0]) > 0.08 ||
        Math.abs(py - this.lastSentPos[1]) > 0.08 ||
        Math.abs(pz - this.lastSentPos[2]) > 0.08 ||
        Math.abs(tx - this.lastSentTarget[0]) > 0.08 ||
        Math.abs(ty - this.lastSentTarget[1]) > 0.08 ||
        Math.abs(tz - this.lastSentTarget[2]) > 0.08;
      if (!moved) return;
    }

    this.lastTelemetryTime = now;
    this.lastSentPos = [px, py, pz];
    this.lastSentTarget = [tx, ty, tz];
    this.onCameraMove({
      position: [px, py, pz],
      target: [tx, ty, tz],
    });
  }

  private afterDraw(callback: () => void) {
    const gl = this.renderer.getContext() as WebGL2RenderingContext;
    const sync = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0);
    gl.flush();
    const poll = () => {
      const state = sync && gl.getSyncParameter(sync, gl.SYNC_STATUS);
      if (state === gl.UNSIGNALED) {
        this.frameId = window.setTimeout(poll, 5);
      } else {
        if (sync) gl.deleteSync(sync);
        this.frameId = window.setTimeout(callback, 80);
      }
    };
    this.frameId = window.setTimeout(poll, 5);
  }

  public destroy() {
    this.isDestroyed = true;
    cancelAnimationFrame(this.frameId);
    clearTimeout(this.frameId);
    this.renderer.setAnimationLoop(null);

    if (this.xrSession) {
      this.xrSession.end().catch(() => {});
      this.xrSession = null;
    }

    if (this.deviceOrientationHandler) {
      window.removeEventListener('deviceorientation', this.deviceOrientationHandler, true);
      this.deviceOrientationHandler = null;
    }

    window.removeEventListener('resize', this.handleResize);
    if (this.resizeObserver) {
      this.resizeObserver.disconnect();
      this.resizeObserver = null;
    }
    this.renderer.domElement.removeEventListener('pointerdown', this.handlePointerDown);

    // Dispose Weather Particle Systems
    if (this.snowGeometry) this.snowGeometry.dispose();
    if (this.snowParticles) {
      (this.snowParticles.material as THREE.Material).dispose();
      this.scene.remove(this.snowParticles);
    }
    if (this.snowTexture) this.snowTexture.dispose();

    if (this.rainGeometry) this.rainGeometry.dispose();
    if (this.rainParticles) {
      (this.rainParticles.material as THREE.Material).dispose();
      this.scene.remove(this.rainParticles);
    }
    if (this.rainTexture) this.rainTexture.dispose();

    // Dispose Sky & Celestial objects
    this.sky.geometry.dispose();
    this.sky.material.dispose();
    this.scene.remove(this.sky);
    if (this.nightStars) {
      this.nightStars.geometry.dispose();
      (this.nightStars.material as THREE.Material).dispose();
      this.scene.remove(this.nightStars);
    }
    if (this.moonMesh) {
      this.moonMesh.geometry.dispose();
      (this.moonMesh.material as THREE.Material).dispose();
      this.scene.remove(this.moonMesh);
    }

    this.controls.dispose();
    this.materials.dispose();
    this.renderer.dispose();
    if (this.container.contains(this.renderer.domElement)) {
      this.container.removeChild(this.renderer.domElement);
    }
  }
}
