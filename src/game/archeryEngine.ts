import * as THREE from 'three';
import { getThemeById, type ThemePack } from '../assets/themeRegistry';
import { audioSynth, type HitZone } from '../audio/audioSynth';
import { type GameConfig } from '../config/gameConfig';
import type { SpellDefinition } from '../config/spells';
import type { StadiaInputState } from '../input/stadiaInput';

export interface ArrowResolvedInfo {
  shotsFired: number;
  resolvedArrowsCount: number;
  score: number;
  hitsCount: number;
  goldenHitsCount: number;
  bestStreak: number;
  avgPower: number;
}

export interface HudSnapshot {
  score: number;
  shotsFired: number;
  resolvedArrowsCount: number;
  activeFlyingCount: number;
  hitsCount: number;
  goldenHitsCount: number;
  streak: number;
  bestStreak: number;
  lastPower: number | null;
  lastZone: HitZone | null;
  lastPoints: number;
  lastWasGolden: boolean;
  effectiveWind: number;
  aimNormX: number; // -1..1 screen crosshair offset
  aimNormY: number; // -1..1 screen crosshair offset
  swayVisualX: number; // px tremor indicator for outer ring
  swayVisualY: number;
  levelBubbleX: number; // -1..1 Mode A spirit level
  levelBubbleY: number; // -1..1 Mode A spirit level
  breathRemaining01: number; // 1..0
  outOfBreath: boolean;
  isFocusedHold: boolean;
  bowSnapped: boolean;
  freezeRemaining: number;
  calmWindRemaining: number;
  giantArrowsRemaining: number;
  reviveShieldArrows: number;
  windShieldRemaining: number;
  slowAuraRemaining: number;
}

export interface FloatingCallout {
  id: number;
  text: string;
  color: string;
  xPx: number;
  yPx: number;
  age: number;
}

interface TargetEntity {
  id: number;
  kind: 'normal' | 'gold' | 'decoy';
  group: THREE.Group;
  plane: THREE.Mesh;
  baseX: number;
  baseY: number;
  baseZ: number;
  moveAmpX: number;
  moveAmpY: number;
  moveFreq: number;
  phase: number;
  radius: number;
  wobble: number;
  ttl: number | null; // null = persistent
}

interface FlyingArrow {
  mesh: THREE.Group;
  pos: THREE.Vector3;
  vel: THREE.Vector3;
  power: number;
  wasGolden: boolean;
  isGiant: boolean;
  age: number;
}

interface ParticleBurstItem {
  mesh: THREE.Mesh;
  vel: THREE.Vector3;
  life: number;
  maxLife: number;
}

function createProceduralTargetTexture(kind: 'normal' | 'gold' | 'decoy'): THREE.CanvasTexture {
  const size = 256;
  const c = document.createElement('canvas');
  c.width = size;
  c.height = size;
  const ctx = c.getContext('2d')!;
  ctx.clearRect(0, 0, size, size);

  const cx = size / 2;
  const cy = size / 2;
  const rings =
    kind === 'gold'
      ? ['#92400e', '#f59e0b', '#fde047', '#dc2626']
      : kind === 'decoy'
        ? ['#1e293b', '#334155', '#475569', '#ef4444']
        : ['#78350f', '#f8fafc', '#38bdf8', '#ef4444', '#facc15'];
  const radii = kind === 'normal' ? [108, 92, 68, 44, 22] : [100, 78, 52, 26];

  rings.forEach((color, idx) => {
    ctx.beginPath();
    ctx.arc(cx, cy, radii[idx], 0, Math.PI * 2);
    ctx.fillStyle = color;
    ctx.fill();
    ctx.lineWidth = 3;
    ctx.strokeStyle = '#1f2937';
    ctx.stroke();
  });

  if (kind === 'decoy') {
    ctx.strokeStyle = '#ef4444';
    ctx.lineWidth = 14;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(cx - 42, cy - 42);
    ctx.lineTo(cx + 42, cy + 42);
    ctx.moveTo(cx + 42, cy - 42);
    ctx.lineTo(cx - 42, cy + 42);
    ctx.stroke();
  }

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function createNeutralGroundTexture(): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 512;
  c.height = 512;
  const ctx = c.getContext('2d')!;
  ctx.fillStyle = '#e8e8e8';
  ctx.fillRect(0, 0, 512, 512);
  // Subtle alternating stripes that cleanly tint to grass, ice, stone, or wood
  for (let i = 0; i < 8; i++) {
    ctx.fillStyle = i % 2 === 0 ? 'rgba(255,255,255,0.12)' : 'rgba(0,0,0,0.06)';
    ctx.fillRect(0, i * 64, 512, 64);
  }
  for (let i = 0; i < 240; i++) {
    ctx.fillStyle = i % 2 === 0 ? 'rgba(255,255,255,0.16)' : 'rgba(0,0,0,0.08)';
    ctx.fillRect(Math.random() * 512, Math.random() * 512, 3, 7);
  }
  const tex = new THREE.CanvasTexture(c);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(16, 16);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function createSkyTexture(topHex: string, bottomHex: string): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 16;
  c.height = 256;
  const ctx = c.getContext('2d')!;
  const grad = ctx.createLinearGradient(0, 0, 0, 256);
  grad.addColorStop(0, topHex);
  grad.addColorStop(0.68, bottomHex);
  grad.addColorStop(1, '#dff0d4');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 16, 256);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

export class ArcheryEngine {
  private canvas: HTMLCanvasElement;
  private mode: 'demo' | 'game';
  private maxArrowsPerRound?: number;
  private getConfig: () => GameConfig;
  private onHudUpdate?: (hud: HudSnapshot) => void;
  private onCallout?: (callout: FloatingCallout) => void;
  private onArrowResolved?: (info: ArrowResolvedInfo) => void;

  private renderer: THREE.WebGLRenderer;
  private scene: THREE.Scene;
  private camera: THREE.PerspectiveCamera;
  private groundMesh!: THREE.Mesh;
  private backdropMesh!: THREE.Mesh;
  private bowGroup!: THREE.Group;
  private bowStringLine!: THREE.Line;
  private nockedArrow!: THREE.Group;
  private nockedTipMat!: THREE.MeshStandardMaterial;
  private windParticles!: THREE.Points;

  private texLoader = new THREE.TextureLoader();
  private loadedThemeId = '';
  private themeBadgeImg: HTMLImageElement | null = null;
  private targetTextures: Record<'normal' | 'gold' | 'decoy', THREE.Texture> = {
    normal: createProceduralTargetTexture('normal'),
    gold: createProceduralTargetTexture('gold'),
    decoy: createProceduralTargetTexture('decoy'),
  };

  private targets: TargetEntity[] = [];
  private flyingArrows: FlyingArrow[] = [];
  private stuckArrows: THREE.Object3D[] = [];
  private particles: ParticleBurstItem[] = [];
  private nextTargetId = 1;
  private nextCalloutId = 1;

  // Aim & organic sway state
  private baseAimYaw = 0; // -1..1 player stick/mouse input
  private baseAimPitch = 0;
  private swayOffsetX = 0;
  private swayOffsetY = 0;
  private swayVisualX = 0;
  private swayVisualY = 0;
  private currentSwayFactor = 1.0;
  private levelX = 0; // Mode A bubble offset
  private levelY = 0;
  private breathHeldSeconds = 0;
  private outOfBreath = false;
  private breathLockedOut = false;
  private isFocusedHold = false;
  private wasInSweetSpot = false;

  // Overdraw bow snap state
  private overdrawHoldSeconds = 0;
  private bowSnapped = false;

  // Scoring & active spell/coop timers
  private score = 0;
  private shotsFired = 0;
  private resolvedArrowsCount = 0;
  private hitsCount = 0;
  private goldenHitsCount = 0;
  private powerSum = 0;
  private streak = 0;
  private bestStreak = 0;
  private lastPower: number | null = null;
  private lastZone: HitZone | null = null;
  private lastPoints = 0;
  private lastWasGolden = false;

  private freezeRemaining = 0;
  private calmWindRemaining = 0;
  private giantArrowsRemaining = 0;
  private reviveShieldArrows = 0;
  private windShieldRemaining = 0;
  private slowAuraRemaining = 0;
  private coopGustOffset = 0;
  private coopGustTimer = 0;
  private goldSpawnCooldown = 7;

  private hitShake = 0;
  private simTime = 0;

  constructor(options: {
    canvas: HTMLCanvasElement;
    mode: 'demo' | 'game';
    maxArrowsPerRound?: number;
    getConfig: () => GameConfig;
    onHudUpdate?: (hud: HudSnapshot) => void;
    onCallout?: (callout: FloatingCallout) => void;
    onArrowResolved?: (info: ArrowResolvedInfo) => void;
  }) {
    this.canvas = options.canvas;
    this.mode = options.mode;
    this.maxArrowsPerRound = options.maxArrowsPerRound;
    this.getConfig = options.getConfig;
    this.onHudUpdate = options.onHudUpdate;
    this.onCallout = options.onCallout;
    this.onArrowResolved = options.onArrowResolved;

    this.renderer = new THREE.WebGLRenderer({
      canvas: this.canvas,
      antialias: true,
      preserveDrawingBuffer: true,
      powerPreference: 'high-performance',
    });
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    this.renderer.shadowMap.enabled = true;
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;

    this.scene = new THREE.Scene();
    this.camera = new THREE.PerspectiveCamera(56, 16 / 9, 0.1, 160);
    this.camera.position.set(0, 1.85, 10);
    this.camera.lookAt(0, 1.65, -20);

    this.buildEnvironment();
    this.buildBowRig();
    this.buildWindPollen();
    this.applyTheme(this.getConfig().themeId);
    this.resetRound(true);
    this.resize();
  }

  private buildEnvironment(): void {
    const hemi = new THREE.HemisphereLight('#fffdf4', '#6d9b54', 1.15);
    this.scene.add(hemi);

    const sun = new THREE.DirectionalLight('#fff5db', 1.65);
    sun.position.set(14, 24, 16);
    sun.castShadow = true;
    sun.shadow.mapSize.set(1024, 1024);
    sun.shadow.camera.near = 2;
    sun.shadow.camera.far = 85;
    const d = 24;
    sun.shadow.camera.left = -d;
    sun.shadow.camera.right = d;
    sun.shadow.camera.top = d;
    sun.shadow.camera.bottom = -d;
    this.scene.add(sun);

    // Sunlit lawn floor
    const groundGeo = new THREE.PlaneGeometry(110, 110);
    const groundMat = new THREE.MeshStandardMaterial({
      map: createNeutralGroundTexture(),
      roughness: 0.92,
      metalness: 0.0,
    });
    this.groundMesh = new THREE.Mesh(groundGeo, groundMat);
    this.groundMesh.rotation.x = -Math.PI / 2;
    this.groundMesh.position.set(0, 0, -20);
    this.groundMesh.receiveShadow = true;
    this.scene.add(this.groundMesh);

    // Range lane wooden markers at 15m, 25m, 35m
    const postMat = new THREE.MeshStandardMaterial({ color: '#8b5a2b', roughness: 0.85 });
    const railMat = new THREE.MeshStandardMaterial({ color: '#d4a373', roughness: 0.8 });
    [-12, -20, -28].forEach((z) => {
      const strip = new THREE.Mesh(new THREE.BoxGeometry(18, 0.03, 0.14), railMat);
      strip.position.set(0, 0.02, z);
      strip.receiveShadow = true;
      this.scene.add(strip);

      [-9.2, 9.2].forEach((x) => {
        const post = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.13, 0.9, 8), postMat);
        post.position.set(x, 0.45, z);
        post.castShadow = true;
        this.scene.add(post);
      });
    });

    // Distant woodland backdrop plane (wide edge-to-edge storybook panorama)
    const backdropGeo = new THREE.PlaneGeometry(140, 78);
    const backdropMat = new THREE.MeshBasicMaterial({
      color: '#ffffff',
      fog: false,
    });
    this.backdropMesh = new THREE.Mesh(backdropGeo, backdropMat);
    this.backdropMesh.position.set(0, 22, -48);
    this.scene.add(this.backdropMesh);
  }

  private buildBowRig(): void {
    this.bowGroup = new THREE.Group();
    this.bowGroup.position.set(0.31, -0.25, -0.74);

    // Curved wooden bow limbs
    const curve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(-0.08, 0.44, -0.05),
      new THREE.Vector3(-0.02, 0.2, 0.04),
      new THREE.Vector3(0, 0, 0.07),
      new THREE.Vector3(-0.02, -0.2, 0.04),
      new THREE.Vector3(-0.08, -0.44, -0.05),
    ]);
    const bowGeo = new THREE.TubeGeometry(curve, 24, 0.022, 10, false);
    const bowMat = new THREE.MeshStandardMaterial({
      color: '#9c5a25',
      roughness: 0.55,
      metalness: 0.1,
    });
    const bowMesh = new THREE.Mesh(bowGeo, bowMat);
    this.bowGroup.add(bowMesh);

    // Grip wrap
    const gripMesh = new THREE.Mesh(
      new THREE.CylinderGeometry(0.028, 0.028, 0.15, 10),
      new THREE.MeshStandardMaterial({ color: '#3b2f2f', roughness: 0.7 })
    );
    gripMesh.position.set(0, 0, 0.07);
    this.bowGroup.add(gripMesh);

    // Bowstring
    const stringPts = [
      new THREE.Vector3(-0.08, 0.44, -0.05),
      new THREE.Vector3(-0.08, 0, -0.06),
      new THREE.Vector3(-0.08, -0.44, -0.05),
    ];
    const stringGeo = new THREE.BufferGeometry().setFromPoints(stringPts);
    const stringMat = new THREE.LineBasicMaterial({ color: '#fff4d2' });
    this.bowStringLine = new THREE.Line(stringGeo, stringMat);
    this.bowGroup.add(this.bowStringLine);

    // Nocked arrow preview
    const arrowRig = this.createArrowMesh(false);
    this.nockedArrow = arrowRig.group;
    this.nockedTipMat = arrowRig.tipMat;
    this.nockedArrow.position.set(-0.06, 0, -0.02);
    this.bowGroup.add(this.nockedArrow);

    this.camera.add(this.bowGroup);
    this.scene.add(this.camera);
  }

  private createArrowMesh(isGiant: boolean): {
    group: THREE.Group;
    tipMat: THREE.MeshStandardMaterial;
  } {
    const group = new THREE.Group();
    const scale = isGiant ? 2.2 : 1.0;

    const shaft = new THREE.Mesh(
      new THREE.CylinderGeometry(0.014 * scale, 0.014 * scale, 0.95, 8),
      new THREE.MeshStandardMaterial({
        color: isGiant ? '#fbbf24' : '#d99b52',
        roughness: 0.5,
      })
    );
    shaft.rotation.x = Math.PI / 2;
    group.add(shaft);

    const tipMat = new THREE.MeshStandardMaterial({
      color: isGiant ? '#fde047' : '#cbd5e1',
      emissive: isGiant ? '#f59e0b' : '#000000',
      emissiveIntensity: isGiant ? 0.5 : 0,
      metalness: 0.55,
      roughness: 0.3,
    });
    const tip = new THREE.Mesh(new THREE.ConeGeometry(0.032 * scale, 0.14 * scale, 8), tipMat);
    tip.rotation.x = -Math.PI / 2;
    tip.position.z = -0.52;
    group.add(tip);

    const featherMat = new THREE.MeshStandardMaterial({
      color: isGiant ? '#fef08a' : '#ef4444',
      roughness: 0.6,
      side: THREE.DoubleSide,
    });
    for (let i = 0; i < 3; i++) {
      const fin = new THREE.Mesh(new THREE.PlaneGeometry(0.06 * scale, 0.16), featherMat);
      fin.position.z = 0.4;
      fin.rotation.x = Math.PI / 2;
      fin.rotation.y = (i * Math.PI * 2) / 3;
      group.add(fin);
    }

    return { group, tipMat };
  }

  private buildWindPollen(): void {
    const count = 90;
    const positions = new Float32Array(count * 3);
    for (let i = 0; i < count; i++) {
      positions[i * 3] = (Math.random() - 0.5) * 26;
      positions[i * 3 + 1] = 0.5 + Math.random() * 6.5;
      positions[i * 3 + 2] = 4 - Math.random() * 34;
    }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
    const mat = new THREE.PointsMaterial({
      color: '#fff9d6',
      size: 0.12,
      transparent: true,
      opacity: 0.78,
    });
    this.windParticles = new THREE.Points(geo, mat);
    this.scene.add(this.windParticles);
  }

  applyTheme(themeId: string): void {
    const theme: ThemePack = getThemeById(themeId);
    if (this.loadedThemeId === theme.id) return;
    this.loadedThemeId = theme.id;

    this.scene.background = createSkyTexture(theme.skyTop, theme.skyBottom);
    this.scene.fog = new THREE.FogExp2(theme.fogColor, 0.011);

    const groundMat = this.groundMesh.material as THREE.MeshStandardMaterial;
    groundMat.color.set(theme.groundColor);

    if (theme.badge) {
      const img = new Image();
      img.onload = () => {
        if (this.loadedThemeId === theme.id) {
          this.themeBadgeImg = img;
        }
      };
      img.src = theme.badge;
    } else {
      this.themeBadgeImg = null;
    }

    this.texLoader.load(
      theme.bg,
      (tex) => {
        tex.colorSpace = THREE.SRGBColorSpace;
        const mat = this.backdropMesh.material as THREE.MeshBasicMaterial;
        mat.map = tex;
        mat.needsUpdate = true;
      },
      undefined,
      () => undefined
    );

    const loadTargetTex = (kind: 'normal' | 'gold' | 'decoy', url: string) => {
      this.texLoader.load(
        url,
        (tex) => {
          tex.colorSpace = THREE.SRGBColorSpace;
          this.targetTextures[kind] = tex;
          for (const t of this.targets) {
            if (t.kind === kind) {
              const mat = t.plane.material as THREE.MeshBasicMaterial;
              mat.map = tex;
              mat.needsUpdate = true;
            }
          }
        },
        undefined,
        () => undefined
      );
    };

    loadTargetTex('normal', theme.targetNormal);
    loadTargetTex('gold', theme.targetGold);
    loadTargetTex('decoy', theme.targetDecoy);
  }

  resetRound(keepConfig = true): void {
    if (!keepConfig) {
      // Reserved if needed
    }
    this.score = 0;
    this.shotsFired = 0;
    this.resolvedArrowsCount = 0;
    this.hitsCount = 0;
    this.goldenHitsCount = 0;
    this.powerSum = 0;
    this.streak = 0;
    this.bestStreak = 0;
    this.lastPower = null;
    this.lastZone = null;
    this.lastPoints = 0;
    this.lastWasGolden = false;
    this.freezeRemaining = 0;
    this.calmWindRemaining = 0;
    this.giantArrowsRemaining = 0;
    this.reviveShieldArrows = 0;
    this.windShieldRemaining = 0;
    this.slowAuraRemaining = 0;
    this.coopGustOffset = 0;
    this.coopGustTimer = 0;
    this.bowSnapped = false;
    this.overdrawHoldSeconds = 0;
    this.breathHeldSeconds = 0;
    this.outOfBreath = false;
    this.breathLockedOut = false;
    this.isFocusedHold = false;
    this.baseAimYaw = 0;
    this.baseAimPitch = 0;

    this.clearEntities();
    this.spawnInitialTargets();
  }

  private clearEntities(): void {
    for (const t of this.targets) this.scene.remove(t.group);
    this.targets = [];
    for (const a of this.flyingArrows) this.scene.remove(a.mesh);
    this.flyingArrows = [];
    for (const s of this.stuckArrows) {
      s.parent?.remove(s);
    }
    this.stuckArrows = [];
  }

  private spawnInitialTargets(): void {
    if (this.mode === 'demo') {
      // Two lively mid/far targets (removed close big slow front target!)
      this.spawnTarget('normal', 0, 2.05, -21, 3.3, 0.25, 1.05, 1.4, null);
      this.spawnTarget('normal', -2.5, 2.55, -28, 4.5, 0.4, 1.32, 1.55, null);
    } else {
      this.spawnTarget('normal', -1.8, 2.05, -21, 3.2, 0.3, 1.05, 1.4, null);
      this.spawnTarget('normal', 2.0, 2.55, -28, 4.4, 0.45, 1.32, 1.55, null);
    }
  }

  private spawnTarget(
    kind: 'normal' | 'gold' | 'decoy',
    baseX: number,
    baseY: number,
    baseZ: number,
    moveAmpX: number,
    moveAmpY: number,
    moveFreq: number,
    radius: number,
    ttl: number | null
  ): TargetEntity {
    const group = new THREE.Group();
    group.position.set(baseX, baseY, baseZ);

    const planeSize = radius * 2.15;
    const mat = new THREE.MeshBasicMaterial({
      map: this.targetTextures[kind],
      transparent: true,
      alphaTest: 0.08,
      side: THREE.DoubleSide,
    });
    const plane = new THREE.Mesh(new THREE.PlaneGeometry(planeSize, planeSize), mat);
    group.add(plane);

    // Subtle ground shadow disc beneath floating/standing target
    const shadow = new THREE.Mesh(
      new THREE.CircleGeometry(radius * 0.72, 20),
      new THREE.MeshBasicMaterial({
        color: '#1b3a12',
        transparent: true,
        opacity: 0.22,
      })
    );
    shadow.rotation.x = -Math.PI / 2;
    shadow.position.set(0, -baseY + 0.03, 0);
    group.add(shadow);

    this.scene.add(group);
    const entity: TargetEntity = {
      id: this.nextTargetId++,
      kind,
      group,
      plane,
      baseX,
      baseY,
      baseZ,
      moveAmpX,
      moveAmpY,
      moveFreq,
      phase: Math.random() * Math.PI * 2,
      radius,
      wobble: 0,
      ttl,
    };
    this.targets.push(entity);
    return entity;
  }

  // Parent Co-op & Voice Spell hooks
  triggerWindShield(): void {
    this.windShieldRemaining = 6.0;
    this.coopGustTimer = 0;
    this.coopGustOffset = 0;
    audioSynth.playSpellCast();
    this.emitScreenCallout('🛡️ 家长清风护盾已开启 (6s)', '#10b981', new THREE.Vector3(0, 2.7, -14));
  }

  triggerSlowAura(): void {
    this.slowAuraRemaining = 6.0;
    audioSynth.playSpellCast();
    this.emitScreenCallout('🐢 家长减速光环生效 (6s)', '#0ea5e9', new THREE.Vector3(0, 2.4, -14));
  }

  triggerEvilGust(): void {
    const dir = Math.random() > 0.5 ? 1 : -1;
    this.coopGustOffset = dir * 6.5;
    this.coopGustTimer = 4.5;
    this.emitScreenCallout(
      dir > 0 ? '💨 家长刮起了右妖风!' : '💨 家长刮起了左妖风!',
      '#f97316',
      new THREE.Vector3(0, 2.8, -14)
    );
  }

  spawnDecoyTarget(): void {
    const existing = this.targets.filter((t) => t.kind === 'decoy');
    if (existing.length >= 2) return;
    const x = (Math.random() - 0.5) * 6;
    this.spawnTarget('decoy', x, 1.9, -15.5, 2.2, 0.25, 1.5, 1.35, 11);
    this.emitScreenCallout('😈 顽皮假靶出没！别射中它！', '#ef4444', new THREE.Vector3(x, 3.0, -15.5));
  }

  nudgeTargets(dir: -1 | 1): void {
    for (const t of this.targets) {
      t.baseX = Math.max(-7.5, Math.min(7.5, t.baseX + dir * 1.1));
    }
  }

  applySpell(spell: SpellDefinition): void {
    audioSynth.playSpellCast();
    if (spell.id === 'revive') {
      this.reviveShieldArrows = 2;
      this.streak = Math.max(1, this.streak);
      this.bowSnapped = false;
      this.emitScreenCallout('💖 Stadia 复活祝福！下2箭超级甜蜜区', spell.color, new THREE.Vector3(0, 2.4, -14));
    } else if (spell.id === 'freeze') {
      this.freezeRemaining = 6.0;
      this.emitScreenCallout('❄️ 时间静止！靶子定住 6 秒', spell.color, new THREE.Vector3(0, 2.4, -14));
    } else if (spell.id === 'calmWind') {
      this.calmWindRemaining = 8.0;
      this.coopGustTimer = 0;
      this.coopGustOffset = 0;
      this.emitScreenCallout('🍃 风平浪静 8 秒！', spell.color, new THREE.Vector3(0, 2.4, -14));
    } else if (spell.id === 'giantArrow') {
      this.giantArrowsRemaining = 3;
      this.emitScreenCallout('⚡ 超级巨箭充能 ×3！', spell.color, new THREE.Vector3(0, 2.4, -14));
    } else {
      this.freezeRemaining = Math.max(this.freezeRemaining, 3.5);
      this.calmWindRemaining = Math.max(this.calmWindRemaining, 4.0);
      this.emitScreenCallout('🦁 狮吼冲击波！定身+吹散狂风', spell.color, new THREE.Vector3(0, 2.4, -14));
    }
  }

  canFire(): boolean {
    if (this.maxArrowsPerRound !== undefined && this.shotsFired >= this.maxArrowsPerRound) {
      return false;
    }
    return true;
  }

  shootArrow(rawPower: number): void {
    if (!this.canFire()) {
      return;
    }
    if (this.bowSnapped) {
      this.emitScreenCallout('弓弦断了！请先松开扳机重新装弦', '#ef4444', new THREE.Vector3(0, 1.9, -15));
      return;
    }

    const cfg = this.getConfig();
    const power = Math.max(24, Math.min(255, rawPower));
    const effectiveTolerance = this.reviveShieldArrows > 0 ? Math.max(cfg.sweetTolerance, 55) : cfg.sweetTolerance;
    const isGolden = Math.abs(power - cfg.idealPower) <= effectiveTolerance;
    const isGiant = this.giantArrowsRemaining > 0;

    if (this.reviveShieldArrows > 0) this.reviveShieldArrows--;
    if (this.giantArrowsRemaining > 0) this.giantArrowsRemaining--;

    this.shotsFired++;
    this.powerSum += power;
    this.lastPower = power;
    this.lastWasGolden = isGolden;

    audioSynth.playArrowRelease(isGolden);

    const arrowRig = this.createArrowMesh(isGiant);
    if (isGolden) {
      arrowRig.tipMat.emissive.set('#10b981');
      arrowRig.tipMat.emissiveIntensity = 0.85;
    }

    const startPos = new THREE.Vector3(0.18, 1.52, 9.1);
    arrowRig.group.position.copy(startPos);
    this.scene.add(arrowRig.group);

    // Calibrated so idealPower (128) lands squarely at crosshair center around z=-23!
    const speedForPower = (p: number) => 18.5 + (p / 255) * 34.5;
    const speed = speedForPower(power);
    const idealSpeed = speedForPower(cfg.idealPower);

    const nominalRange = 32.1; // z=+9.1 to z=-23
    const idealTime = nominalRange / idealSpeed;
    const gravityLift = (0.5 * cfg.gravity * idealTime) / idealSpeed;

    const finalYaw = Math.max(-1.15, Math.min(1.15, this.baseAimYaw + this.swayOffsetX));
    const finalPitch = Math.max(-1.15, Math.min(1.15, this.baseAimPitch + this.swayOffsetY));
    const lookX = finalYaw * 9.5;
    const lookY = 2.15 - finalPitch * 4.8;

    // Mode A dispersion if bow wasn't kept level
    let dispersionX = 0;
    let dispersionY = 0;
    if (cfg.steadyingMode === 'level-lstick') {
      const tiltMag = Math.hypot(this.levelX, this.levelY);
      if (tiltMag > 0.25) {
        const extra = (tiltMag - 0.25) * 1.4;
        dispersionX = (Math.random() - 0.5) * extra;
        dispersionY = (Math.random() - 0.5) * extra;
      }
    }

    const dir = new THREE.Vector3(
      lookX + dispersionX - startPos.x,
      lookY + dispersionY - startPos.y,
      -23 - startPos.z
    ).normalize();

    dir.y += gravityLift;
    dir.normalize();

    const vel = dir.multiplyScalar(speed);
    arrowRig.group.lookAt(startPos.clone().add(vel));

    this.flyingArrows.push({
      mesh: arrowRig.group,
      pos: startPos,
      vel,
      power,
      wasGolden: isGolden,
      isGiant,
      age: 0,
    });
  }

  private getEffectiveVisibleWind(): number {
    const cfg = this.getConfig();
    if (this.calmWindRemaining > 0 || this.windShieldRemaining > 0) return 0;
    return cfg.windStrength + (this.coopGustTimer > 0 ? this.coopGustOffset : 0);
  }

  update(dtRaw: number, input: StadiaInputState, onRumble: (s: number, w: number, ms: number) => void): void {
    const dt = Math.min(0.045, Math.max(0.001, dtRaw));
    this.simTime += dt;
    const cfg = this.getConfig();

    this.applyTheme(cfg.themeId);

    // Tick timers
    if (this.freezeRemaining > 0) this.freezeRemaining = Math.max(0, this.freezeRemaining - dt);
    if (this.calmWindRemaining > 0) this.calmWindRemaining = Math.max(0, this.calmWindRemaining - dt);
    if (this.windShieldRemaining > 0) this.windShieldRemaining = Math.max(0, this.windShieldRemaining - dt);
    if (this.slowAuraRemaining > 0) this.slowAuraRemaining = Math.max(0, this.slowAuraRemaining - dt);
    if (this.coopGustTimer > 0) this.coopGustTimer = Math.max(0, this.coopGustTimer - dt);
    if (this.hitShake > 0) this.hitShake = Math.max(0, this.hitShake - dt * 3.5);

    // Greedy Golden Target periodic spawn in Game mode
    if (this.mode === 'game' && cfg.greedyTargetEnabled) {
      this.goldSpawnCooldown -= dt;
      if (this.goldSpawnCooldown <= 0) {
        this.goldSpawnCooldown = 14 + Math.random() * 5;
        if (!this.targets.some((t) => t.kind === 'gold')) {
          const gx = (Math.random() - 0.5) * 6;
          this.spawnTarget('gold', gx, 2.55, -24.5, 4.8, 0.75, 1.55, 1.35, 9.5);
          this.emitScreenCallout('✨ 黄金皇冠靶现身！快卡 128 暴击！', '#f59e0b', new THREE.Vector3(gx, 3.8, -24.5));
        }
      }
    }

    // Update aiming & sway
    this.updateAimAndSway(dt, input, cfg, onRumble);

    // Update bow string flex & overdraw snap
    this.updateBowVisuals(dt, input, cfg, onRumble);

    // Update targets
    this.updateTargets(dt);

    // Update flying arrows & collisions
    this.updateArrows(dt, cfg, onRumble);

    // Update wind particles
    this.updateWindParticles(dt);

    // Update burst particles
    this.updateBurstParticles(dt);

    // Camera zoom (extra focus zoom when holding L3!) & subtle screen shake
    const draw01 = input.r2Raw / 255;
    const focusZoom = this.isFocusedHold ? 3.8 : 0;
    const targetFov = 56 - draw01 * 8.5 - focusZoom;
    this.camera.fov += (targetFov - this.camera.fov) * Math.min(1, dt * 10);
    this.camera.updateProjectionMatrix();

    const shakeX = this.hitShake > 0 ? (Math.random() - 0.5) * 0.12 * this.hitShake : 0;
    const shakeY = this.hitShake > 0 ? (Math.random() - 0.5) * 0.12 * this.hitShake : 0;
    const finalYaw = Math.max(-1.15, Math.min(1.15, this.baseAimYaw + this.swayOffsetX));
    const finalPitch = Math.max(-1.15, Math.min(1.15, this.baseAimPitch + this.swayOffsetY));
    const lookX = finalYaw * 9.5;
    const lookY = 2.15 - finalPitch * 4.8;
    this.camera.position.set(finalYaw * 0.45 + shakeX, 1.85 - finalPitch * 0.25 + shakeY, 10);
    this.camera.lookAt(lookX, lookY, -23);

    this.renderer.render(this.scene, this.camera);

    // Notify HUD
    this.onHudUpdate?.({
      score: this.score,
      shotsFired: this.shotsFired,
      resolvedArrowsCount: this.resolvedArrowsCount,
      activeFlyingCount: this.flyingArrows.length,
      hitsCount: this.hitsCount,
      goldenHitsCount: this.goldenHitsCount,
      streak: this.streak,
      bestStreak: this.bestStreak,
      lastPower: this.lastPower,
      lastZone: this.lastZone,
      lastPoints: this.lastPoints,
      lastWasGolden: this.lastWasGolden,
      effectiveWind: this.getEffectiveVisibleWind(),
      aimNormX: finalYaw,
      aimNormY: finalPitch,
      swayVisualX: this.swayVisualX,
      swayVisualY: this.swayVisualY,
      levelBubbleX: this.levelX,
      levelBubbleY: this.levelY,
      breathRemaining01: Math.max(0, 1 - this.breathHeldSeconds / cfg.breathMaxSeconds),
      outOfBreath: this.outOfBreath,
      isFocusedHold: this.isFocusedHold,
      bowSnapped: this.bowSnapped,
      freezeRemaining: this.freezeRemaining,
      calmWindRemaining: this.calmWindRemaining,
      giantArrowsRemaining: this.giantArrowsRemaining,
      reviveShieldArrows: this.reviveShieldArrows,
      windShieldRemaining: this.windShieldRemaining,
      slowAuraRemaining: this.slowAuraRemaining,
    });
  }

  private updateAimAndSway(
    dt: number,
    input: StadiaInputState,
    cfg: GameConfig,
    onRumble: (s: number, w: number, ms: number) => void
  ): void {
    const usingGamepad = input.gamepadConnected || input.hidConnected;
    if (usingGamepad) {
      this.baseAimYaw = Math.max(-1, Math.min(1, this.baseAimYaw + input.rx * cfg.aimSensitivity * dt * 1.45));
      this.baseAimPitch = Math.max(-1, Math.min(1, this.baseAimPitch + input.ry * cfg.aimSensitivity * dt * 1.45));
    } else if (cfg.mouseControlEnabled) {
      const targetX = Math.max(-1, Math.min(1, input.rx * (0.7 + cfg.aimSensitivity * 0.35)));
      const targetY = Math.max(-1, Math.min(1, input.ry * (0.7 + cfg.aimSensitivity * 0.35)));
      this.baseAimYaw += (targetX - this.baseAimYaw) * Math.min(1, dt * 14);
      this.baseAimPitch += (targetY - this.baseAimPitch) * Math.min(1, dt * 14);
    }

    const streakDda = cfg.ddaSabotage > 0 && this.streak > 0 ? 1 + cfg.ddaSabotage * Math.min(4, this.streak) * 0.45 : 1;

    if (cfg.steadyingMode === 'breath-l3') {
      this.levelX = 0;
      this.levelY = 0;
      const prevOut = this.outOfBreath;

      if (input.l3Held && !this.breathLockedOut) {
        this.breathHeldSeconds = Math.min(cfg.breathMaxSeconds, this.breathHeldSeconds + dt);
        if (this.breathHeldSeconds >= cfg.breathMaxSeconds) {
          this.outOfBreath = true;
          this.breathLockedOut = true;
        }
      } else {
        if (!input.l3Held) {
          this.breathHeldSeconds = Math.max(0, this.breathHeldSeconds - dt * 1.3);
          if (this.breathHeldSeconds <= cfg.breathMaxSeconds * 0.65) {
            this.outOfBreath = false;
            this.breathLockedOut = false;
          }
        }
      }

      if (!prevOut && this.outOfBreath) {
        onRumble(0.7, 0.9, 240);
        this.emitScreenCallout('😮‍💨 憋气超时！手抖加剧，松开 L3 换气！', '#ef4444', new THREE.Vector3(0, 2.7, -18));
      }

      this.isFocusedHold = input.l3Held && !this.outOfBreath && !this.breathLockedOut;

      // Target sway multiplier: 0.07 when holding L3 (14x steadier!), 1.0 normal, 2.75 when out of breath
      const targetSwayFactor = this.outOfBreath ? 2.75 : this.isFocusedHold ? 0.07 : 1.0;
      this.currentSwayFactor += (targetSwayFactor - this.currentSwayFactor) * Math.min(1, dt * 10);

      const drawFactor = 0.72 + (input.r2Raw / 255) * 0.52;
      const amp = cfg.swayAmplitude * streakDda * this.currentSwayFactor * drawFactor;

      // Organic multi-frequency figure-8 sway (clearly visible across target rings!)
      const lissajousX = Math.sin(this.simTime * 1.75) * 0.115 + Math.sin(this.simTime * 3.9) * 0.038;
      const lissajousY = Math.cos(this.simTime * 2.35) * 0.088 + Math.sin(this.simTime * 4.8) * 0.032;

      // High-frequency gasp tremor when out of breath
      const gaspX = this.outOfBreath ? Math.sin(this.simTime * 24) * 0.048 : 0;
      const gaspY = this.outOfBreath ? Math.cos(this.simTime * 31) * 0.042 : 0;

      this.swayOffsetX = lissajousX * amp + gaspX * cfg.swayAmplitude;
      this.swayOffsetY = lissajousY * amp + gaspY * cfg.swayAmplitude;

      // Subtle crosshair ring vibration feedback
      this.swayVisualX = this.outOfBreath ? Math.sin(this.simTime * 29) * 10 : this.swayOffsetX * 36;
      this.swayVisualY = this.outOfBreath ? Math.cos(this.simTime * 35) * 9 : this.swayOffsetY * 36;
    } else {
      // Mode A: Spirit level on Left Stick
      this.breathHeldSeconds = 0;
      this.outOfBreath = false;
      this.breathLockedOut = false;
      this.isFocusedHold = false;
      const driftX = Math.sin(this.simTime * 1.45) * 0.45 * (0.5 + cfg.swayAmplitude * 0.5);
      const driftY = Math.cos(this.simTime * 1.9) * 0.38 * (0.5 + cfg.swayAmplitude * 0.5);
      this.levelX = Math.max(-1, Math.min(1, driftX + input.lx * 0.95));
      this.levelY = Math.max(-1, Math.min(1, driftY + input.ly * 0.95));
      this.swayOffsetX = 0;
      this.swayOffsetY = 0;
      this.swayVisualX = 0;
      this.swayVisualY = 0;
    }
  }

  private updateBowVisuals(
    dt: number,
    input: StadiaInputState,
    cfg: GameConfig,
    onRumble: (s: number, w: number, ms: number) => void
  ): void {
    if (this.bowSnapped) {
      if (input.r2Raw < 18) {
        this.bowSnapped = false;
        this.overdrawHoldSeconds = 0;
      }
    } else if (cfg.snapThreshold < 255 && input.r2Raw >= cfg.snapThreshold) {
      this.overdrawHoldSeconds += dt;
      if (this.overdrawHoldSeconds >= cfg.snapHoldSeconds) {
        this.bowSnapped = true;
        this.overdrawHoldSeconds = 0;
        audioSynth.playBowSnap();
        onRumble(0.95, 0.8, 220);
        this.emitScreenCallout('💥 啪！拉太满把弦拉断了！', '#ef4444', new THREE.Vector3(0.4, 1.5, 4));
      }
    } else {
      this.overdrawHoldSeconds = Math.max(0, this.overdrawHoldSeconds - dt * 2);
    }

    const draw01 = this.bowSnapped ? 0 : input.r2Raw / 255;
    const inSweet = input.inSweetSpot && !this.bowSnapped;
    const overdrawDanger = !this.bowSnapped && cfg.snapThreshold < 255 && input.r2Raw >= cfg.snapThreshold - 16;

    if (inSweet && !this.wasInSweetSpot) {
      audioSynth.playSweetChime();
      onRumble(0.18, 0.35, 70);
    }
    this.wasInSweetSpot = inSweet;

    if (input.r2Raw > 28 && !this.bowSnapped) {
      audioSynth.playDrawTick(input.r2Raw, inSweet);
    }

    // Pull string and nocked arrow back
    const pullZ = -0.06 + draw01 * 0.32;
    const jitter = overdrawDanger || this.outOfBreath ? (Math.random() - 0.5) * 0.02 : 0;
    const posAttr = this.bowStringLine.geometry.getAttribute('position') as THREE.BufferAttribute;
    posAttr.setXYZ(1, -0.08 + jitter, jitter, pullZ);
    posAttr.needsUpdate = true;

    this.nockedArrow.visible = !this.bowSnapped;
    this.nockedArrow.position.set(-0.06 + jitter, jitter, pullZ + 0.06);
    if (inSweet) {
      this.nockedTipMat.emissive.set('#10b981');
      this.nockedTipMat.emissiveIntensity = 0.9;
    } else if (overdrawDanger) {
      this.nockedTipMat.emissive.set('#ef4444');
      this.nockedTipMat.emissiveIntensity = 0.95;
    } else {
      this.nockedTipMat.emissive.set('#000000');
      this.nockedTipMat.emissiveIntensity = 0;
    }

    const tiltZ = cfg.steadyingMode === 'level-lstick' ? -this.levelX * 0.45 : 0;
    const finalYaw = this.baseAimYaw + this.swayOffsetX;
    const finalPitch = this.baseAimPitch + this.swayOffsetY;
    this.bowGroup.rotation.set(-finalPitch * 0.25, -finalYaw * 0.25, tiltZ + 0.08);
    this.bowGroup.position.set(0.31 + draw01 * 0.025 + this.swayOffsetX * 0.09, -0.25 - draw01 * 0.02 - this.swayOffsetY * 0.08, -0.74);
  }

  private updateTargets(dt: number): void {
    const speedFactor = this.freezeRemaining > 0 ? 0 : this.slowAuraRemaining > 0 ? 0.32 : 1.0;

    for (let i = this.targets.length - 1; i >= 0; i--) {
      const t = this.targets[i];
      if (t.ttl !== null) {
        t.ttl -= dt;
        if (t.ttl <= 0) {
          this.scene.remove(t.group);
          this.targets.splice(i, 1);
          continue;
        }
      }

      t.phase += dt * t.moveFreq * speedFactor;
      const x = t.baseX + Math.sin(t.phase) * t.moveAmpX;
      const y = t.baseY + Math.cos(t.phase * 1.3) * t.moveAmpY;
      t.group.position.set(x, y, t.baseZ);

      if (t.wobble > 0) {
        t.wobble = Math.max(0, t.wobble - dt * 5);
        t.plane.rotation.x = Math.sin(this.simTime * 36) * 0.14 * t.wobble;
      } else {
        t.plane.rotation.x = 0;
      }
    }
  }

  private notifyArrowResolved(): void {
    this.resolvedArrowsCount++;
    this.onArrowResolved?.({
      shotsFired: this.shotsFired,
      resolvedArrowsCount: this.resolvedArrowsCount,
      score: this.score,
      hitsCount: this.hitsCount,
      goldenHitsCount: this.goldenHitsCount,
      bestStreak: this.bestStreak,
      avgPower: this.shotsFired > 0 ? Math.round(this.powerSum / this.shotsFired) : 0,
    });
  }

  private updateArrows(
    dt: number,
    cfg: GameConfig,
    onRumble: (s: number, w: number, ms: number) => void
  ): void {
    const visibleWind = this.getEffectiveVisibleWind();
    const darkWind = this.calmWindRemaining > 0 || this.windShieldRemaining > 0 ? 0 : cfg.invisibleDarkWind;
    const totalWind = visibleWind + darkWind;

    for (let i = this.flyingArrows.length - 1; i >= 0; i--) {
      const arrow = this.flyingArrows[i];
      arrow.age += dt;

      const prevPos = arrow.pos.clone();

      // Apply gravity + wind
      arrow.vel.y -= cfg.gravity * dt;
      arrow.vel.x += totalWind * 0.72 * dt;

      // Demo VIP Hidden Aim Assist (homing steering!)
      if (cfg.aimAssist > 0) {
        let bestTarget: TargetEntity | null = null;
        let bestDist = Infinity;
        for (const t of this.targets) {
          if (t.kind === 'decoy') continue;
          const dist = t.group.position.distanceTo(arrow.pos);
          if (dist < bestDist && arrow.pos.z > t.group.position.z - 1) {
            bestDist = dist;
            bestTarget = t;
          }
        }
        if (bestTarget) {
          const desired = bestTarget.group.position.clone().sub(arrow.pos).normalize().multiplyScalar(arrow.vel.length());
          arrow.vel.lerp(desired, Math.min(1, cfg.aimAssist * dt * 4.5));
        }
      }

      arrow.pos.addScaledVector(arrow.vel, dt);
      arrow.mesh.position.copy(arrow.pos);
      if (arrow.vel.lengthSq() > 0.01) {
        arrow.mesh.lookAt(arrow.pos.clone().add(arrow.vel));
      }

      // Check collision with target planes
      let hitHandled = false;
      for (const t of this.targets) {
        const tz = t.group.position.z;
        if (prevPos.z >= tz && arrow.pos.z <= tz) {
          const frac = (prevPos.z - tz) / Math.max(0.0001, prevPos.z - arrow.pos.z);
          const ix = prevPos.x + (arrow.pos.x - prevPos.x) * frac;
          const iy = prevPos.y + (arrow.pos.y - prevPos.y) * frac;
          const dx = ix - t.group.position.x;
          const dy = iy - t.group.position.y;
          const dist = Math.hypot(dx, dy);
          const effectiveRadius = t.radius * (arrow.isGiant ? 2.15 : 1.0);

          if (dist <= effectiveRadius) {
            this.handleTargetHit(arrow, t, dx, dy, dist, effectiveRadius, cfg, onRumble);
            hitHandled = true;
            break;
          }
        }
      }

      if (hitHandled) {
        this.flyingArrows.splice(i, 1);
        this.notifyArrowResolved();
        continue;
      }

      // Ground or range limit miss
      if (arrow.pos.y <= 0.08 || arrow.pos.z <= -44 || arrow.age > 4.5) {
        this.streak = 0;
        this.lastZone = 'miss';
        this.lastPoints = 0;
        audioSynth.playHit('miss');

        if (arrow.pos.y <= 0.08) {
          arrow.pos.y = 0.08;
          arrow.mesh.position.copy(arrow.pos);
          this.registerStuckArrow(arrow.mesh);
        } else {
          this.scene.remove(arrow.mesh);
        }
        this.emitScreenCallout('差一点！看准风向与 128 力度', '#64748b', arrow.pos);
        this.flyingArrows.splice(i, 1);
        this.notifyArrowResolved();
      }
    }
  }

  private handleTargetHit(
    arrow: FlyingArrow,
    target: TargetEntity,
    dx: number,
    dy: number,
    dist: number,
    effectiveRadius: number,
    cfg: GameConfig,
    onRumble: (s: number, w: number, ms: number) => void
  ): void {
    const ratio = dist / effectiveRadius;

    if (target.kind === 'decoy') {
      this.score = Math.max(0, this.score - 30);
      this.streak = 0;
      this.lastZone = 'decoy';
      this.lastPoints = -30;
      audioSynth.playHit('decoy');
      onRumble(0.85, 0.85, 240);
      this.hitShake = 1.0;
      this.spawnBurst(target.group.position, '#ef4444', 18);
      this.emitScreenCallout('💣 哎呀中计了！-30 分', '#ef4444', target.group.position);
      this.scene.remove(arrow.mesh);
      const idx = this.targets.indexOf(target);
      if (idx >= 0) {
        this.scene.remove(target.group);
        this.targets.splice(idx, 1);
      }
      return;
    }

    let zone: HitZone = 'outer';
    let basePts = 10;
    if (target.kind === 'gold') {
      zone = 'gold';
      basePts = ratio < 0.4 ? 60 : 35;
    } else if (ratio < 0.28) {
      zone = 'bullseye';
      basePts = 50;
    } else if (ratio < 0.62) {
      zone = 'inner';
      basePts = 30;
    }

    const goldenFactor = arrow.wasGolden ? cfg.goldenBonusMultiplier : 1.0;
    const goldTargetFactor = target.kind === 'gold' ? 1.5 : 1.0;
    const points = Math.round(basePts * goldenFactor * goldTargetFactor * cfg.scoreMultiplier);

    this.hitsCount++;
    if (arrow.wasGolden) this.goldenHitsCount++;
    this.streak++;
    if (this.streak > this.bestStreak) this.bestStreak = this.streak;
    this.score += points;
    this.lastZone = zone;
    this.lastPoints = points;

    target.wobble = 1.0;
    this.hitShake = zone === 'bullseye' || zone === 'gold' ? 0.65 : 0.25;
    audioSynth.playHit(zone);
    onRumble(zone === 'bullseye' || zone === 'gold' ? 0.6 : 0.3, 0.5, 130);

    // Stick arrow onto the target group so it moves with the target!
    this.scene.remove(arrow.mesh);
    arrow.mesh.position.set(dx, dy, 0.45);
    arrow.mesh.rotation.set(0, 0, 0);
    target.group.add(arrow.mesh);
    this.registerStuckArrow(arrow.mesh);

    const burstColor = arrow.wasGolden || zone === 'gold' ? '#f59e0b' : '#10b981';
    this.spawnBurst(target.group.position, burstColor, arrow.wasGolden ? 20 : 12);

    const prefix = arrow.wasGolden ? '✨ 黄金 128! ' : '';
    const label =
      zone === 'gold'
        ? `${prefix}皇冠暴击 +${points}`
        : zone === 'bullseye'
          ? `${prefix}十环靶心 +${points}`
          : zone === 'inner'
            ? `${prefix}精准内环 +${points}`
            : `${prefix}命中外环 +${points}`;
    this.emitScreenCallout(label, arrow.wasGolden ? '#d97706' : '#059669', target.group.position);

    if (target.kind === 'gold') {
      const idx = this.targets.indexOf(target);
      if (idx >= 0) {
        setTimeout(() => {
          this.scene.remove(target.group);
        }, 420);
        this.targets.splice(idx, 1);
      }
    }
  }

  private registerStuckArrow(obj: THREE.Object3D): void {
    this.stuckArrows.push(obj);
    while (this.stuckArrows.length > 18) {
      const oldest = this.stuckArrows.shift();
      oldest?.parent?.remove(oldest);
    }
  }

  private spawnBurst(origin: THREE.Vector3, colorHex: string, count: number): void {
    const geo = new THREE.SphereGeometry(0.08, 6, 6);
    const mat = new THREE.MeshBasicMaterial({ color: colorHex });
    for (let i = 0; i < count; i++) {
      const mesh = new THREE.Mesh(geo, mat);
      mesh.position.copy(origin);
      this.scene.add(mesh);
      this.particles.push({
        mesh,
        vel: new THREE.Vector3(
          (Math.random() - 0.5) * 7,
          1.5 + Math.random() * 5,
          (Math.random() - 0.5) * 4 + 2
        ),
        life: 0,
        maxLife: 0.55 + Math.random() * 0.35,
      });
    }
  }

  private updateBurstParticles(dt: number): void {
    for (let i = this.particles.length - 1; i >= 0; i--) {
      const p = this.particles[i];
      p.life += dt;
      if (p.life >= p.maxLife) {
        this.scene.remove(p.mesh);
        this.particles.splice(i, 1);
        continue;
      }
      p.vel.y -= 10 * dt;
      p.mesh.position.addScaledVector(p.vel, dt);
      const scale = Math.max(0.01, 1 - p.life / p.maxLife);
      p.mesh.scale.setScalar(scale);
    }
  }

  private updateWindParticles(dt: number): void {
    const wind = this.getEffectiveVisibleWind();
    const pos = this.windParticles.geometry.getAttribute('position') as THREE.BufferAttribute;
    for (let i = 0; i < pos.count; i++) {
      let x = pos.getX(i) + wind * 1.15 * dt;
      let y = pos.getY(i) + Math.sin(this.simTime * 2 + i) * 0.25 * dt;
      if (x > 14) x = -14;
      if (x < -14) x = 14;
      if (y > 7.5) y = 0.6;
      if (y < 0.4) y = 6.5;
      pos.setXY(i, x, y);
    }
    pos.needsUpdate = true;
  }

  private emitScreenCallout(text: string, color: string, worldPos: THREE.Vector3): void {
    if (!this.onCallout) return;
    const projected = worldPos.clone().project(this.camera);
    const rect = this.canvas.getBoundingClientRect();
    const xPx = Math.max(120, Math.min(rect.width - 120, ((projected.x + 1) / 2) * rect.width));
    const yPx = Math.max(90, Math.min(rect.height - 110, ((1 - projected.y) / 2) * rect.height));
    this.onCallout({
      id: this.nextCalloutId++,
      text,
      color,
      xPx,
      yPx,
      age: 0,
    });
  }

  capturePolaroid(title: string): string {
    this.renderer.render(this.scene, this.camera);
    const srcCanvas = this.renderer.domElement;

    const card = document.createElement('canvas');
    card.width = 960;
    card.height = 720;
    const ctx = card.getContext('2d')!;

    // Warm cream polaroid frame
    ctx.fillStyle = '#fcf9f2';
    ctx.fillRect(0, 0, card.width, card.height);
    ctx.strokeStyle = '#e7dec8';
    ctx.lineWidth = 4;
    ctx.strokeRect(2, 2, card.width - 4, card.height - 4);

    // Draw WebGL snapshot cleanly maintaining aspect ratio
    const pad = 34;
    const photoW = card.width - pad * 2;
    const photoH = 540;
    const srcAspect = srcCanvas.width / Math.max(1, srcCanvas.height);
    const dstAspect = photoW / photoH;
    let sx = 0,
      sy = 0,
      sw = srcCanvas.width,
      sh = srcCanvas.height;
    if (srcAspect > dstAspect) {
      sw = srcCanvas.height * dstAspect;
      sx = (srcCanvas.width - sw) / 2;
    } else {
      sh = srcCanvas.width / dstAspect;
      sy = (srcCanvas.height - sh) / 2;
    }
    ctx.drawImage(srcCanvas, sx, sy, sw, sh, pad, pad, photoW, photoH);
    ctx.strokeStyle = 'rgba(40,30,20,0.16)';
    ctx.lineWidth = 2;
    ctx.strokeRect(pad, pad, photoW, photoH);

    // Caption footer
    ctx.fillStyle = '#2b2118';
    ctx.font = 'bold 28px system-ui, -apple-system, sans-serif';
    ctx.fillText(title, pad, 628);

    ctx.fillStyle = '#6b5b4b';
    ctx.font = '20px system-ui, -apple-system, sans-serif';
    const powerLabel = this.lastPower !== null ? `最近一箭 R2=${this.lastPower}/255` : '准备开弓';
    ctx.fillText(
      `总分 ${this.score} 分  ·  连中 ${this.streak}  ·  ${powerLabel}`,
      pad,
      670
    );

    if (this.themeBadgeImg && this.themeBadgeImg.complete && this.themeBadgeImg.naturalWidth > 0) {
      const bSize = 96;
      ctx.drawImage(this.themeBadgeImg, card.width - pad - bSize + 10, 586, bSize, bSize);
      ctx.fillStyle = '#059669';
      ctx.font = 'bold 18px ui-monospace, monospace';
      ctx.textAlign = 'right';
      ctx.fillText('StadiaWave × 同构者', card.width - pad - bSize - 6, 670);
    } else {
      ctx.fillStyle = '#059669';
      ctx.font = 'bold 18px ui-monospace, monospace';
      ctx.textAlign = 'right';
      ctx.fillText('StadiaWave × 同构者亲子工作坊', card.width - pad, 670);
    }

    return card.toDataURL('image/png');
  }

  resize(): void {
    const parent = this.canvas.parentElement;
    const w = parent ? parent.clientWidth : window.innerWidth;
    const h = parent ? parent.clientHeight : window.innerHeight;
    if (w <= 0 || h <= 0) return;
    this.renderer.setSize(w, h, false);
    this.camera.aspect = w / h;
    this.camera.updateProjectionMatrix();
  }

  dispose(): void {
    this.renderer.dispose();
  }
}
