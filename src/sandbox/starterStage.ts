import * as THREE from 'three';
import { audioSynth } from '../audio/audioSynth';
import type { GameConfig } from '../config/gameConfig';
import type { SpellDefinition } from '../config/spells';
import type { StadiaButtonName, StadiaInputState } from '../input/stadiaInput';

interface BurstParticle {
  mesh: THREE.Mesh;
  vel: THREE.Vector3;
  life: number;
  maxLife: number;
}

interface ShockwaveRing {
  mesh: THREE.Mesh;
  mat: THREE.MeshBasicMaterial;
  life: number;
  maxLife: number;
  startScale: number;
  endScale: number;
}

export interface StageHudSnapshot {
  timeScale: number;
  activeEffectLabel: string;
  activeEffectColor: string;
  pulseCount: number;
  lastPulsePower: number;
  lastPulseGolden: boolean;
}

/**
 * Clean, genre-neutral Three.js starter stage for StadiaWave.
 * Demonstrates every controller channel (dual sticks, R2/L2 0-255 triggers,
 * L3 focus, ABXY/D-pad buttons, Assistant voice commands, Capture Polaroid)
 * without locking learners into a specific game genre.
 */
export class StarterStage {
  private renderer: THREE.WebGLRenderer;
  private scene: THREE.Scene;
  private camera: THREE.PerspectiveCamera;
  private canvas: HTMLCanvasElement;

  private coreGroup: THREE.Group;
  private crystalMesh: THREE.Mesh;
  private crystalMat: THREE.MeshStandardMaterial;
  private innerGlowMesh: THREE.Mesh;
  private innerGlowMat: THREE.MeshBasicMaterial;
  private chargeRing: THREE.Mesh;
  private chargeRingMat: THREE.MeshStandardMaterial;
  private orbitGroup: THREE.Group;
  private satellites: THREE.Mesh[] = [];
  private pedestalRing: THREE.Mesh;
  private pedestalRingMat: THREE.MeshBasicMaterial;

  private particles: BurstParticle[] = [];
  private shockwaves: ShockwaveRing[] = [];
  private particleGeo = new THREE.OctahedronGeometry(0.11, 0);

  private corePos = new THREE.Vector3(0, 1.85, 0);
  private coreHopY = 0;
  private coreHopVel = 0;
  private cameraShake = 0;
  private spinBoost = 0;
  private accentColor = new THREE.Color('#0ea5e9');
  private targetColor = new THREE.Color('#0ea5e9');

  private wasSweet = false;
  private pulseCount = 0;
  private lastPulsePower = 0;
  private lastPulseGolden = false;

  // Voice effect timers
  private effectTimer = 0;
  private activeEffectId: SpellDefinition['id'] | null = null;
  private activeEffectLabel = '';
  private activeEffectColor = '#0ea5e9';
  private rainbowHue = 0;
  private elapsed = 0;

  constructor(canvas: HTMLCanvasElement) {
    this.canvas = canvas;
    // CRITICAL: preserveDrawingBuffer keeps the WebGL frame available for Polaroid capture
    this.renderer = new THREE.WebGLRenderer({
      canvas,
      antialias: true,
      alpha: false,
      preserveDrawingBuffer: true,
    });
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    this.renderer.shadowMap.enabled = true;
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.08;

    this.scene = new THREE.Scene();
    this.scene.background = new THREE.Color('#eef2f8');
    this.scene.fog = new THREE.Fog('#eef2f8', 18, 52);

    this.camera = new THREE.PerspectiveCamera(52, 16 / 9, 0.1, 120);
    this.camera.position.set(0, 3.6, 8.8);
    this.camera.lookAt(0, 1.7, 0);

    // Warm, bright studio lighting
    const hemi = new THREE.HemisphereLight('#ffffff', '#cfd9e6', 0.95);
    this.scene.add(hemi);

    const keyLight = new THREE.DirectionalLight('#fff8eb', 1.45);
    keyLight.position.set(7, 11, 8);
    keyLight.castShadow = true;
    keyLight.shadow.mapSize.set(1024, 1024);
    keyLight.shadow.camera.near = 2;
    keyLight.shadow.camera.far = 30;
    const d = 9;
    keyLight.shadow.camera.left = -d;
    keyLight.shadow.camera.right = d;
    keyLight.shadow.camera.top = d;
    keyLight.shadow.camera.bottom = -d;
    this.scene.add(keyLight);

    const rimLight = new THREE.DirectionalLight('#7dd3fc', 0.65);
    rimLight.position.set(-8, 5, -7);
    this.scene.add(rimLight);

    // Studio floor with clean procedural grid texture
    const floorTex = this.createStudioGridTexture();
    const floorMat = new THREE.MeshStandardMaterial({
      map: floorTex,
      roughness: 0.85,
      metalness: 0.04,
    });
    const floor = new THREE.Mesh(new THREE.CircleGeometry(28, 64), floorMat);
    floor.rotation.x = -Math.PI / 2;
    floor.receiveShadow = true;
    this.scene.add(floor);

    // Subtle concentric arena ring
    this.pedestalRingMat = new THREE.MeshBasicMaterial({
      color: '#0ea5e9',
      transparent: true,
      opacity: 0.32,
    });
    this.pedestalRing = new THREE.Mesh(new THREE.RingGeometry(4.6, 4.72, 64), this.pedestalRingMat);
    this.pedestalRing.rotation.x = -Math.PI / 2;
    this.pedestalRing.position.y = 0.015;
    this.scene.add(this.pedestalRing);

    // Centerpiece 3D StadiaWave Energy Core
    this.coreGroup = new THREE.Group();
    this.coreGroup.position.copy(this.corePos);
    this.scene.add(this.coreGroup);

    this.crystalMat = new THREE.MeshStandardMaterial({
      color: '#0ea5e9',
      roughness: 0.22,
      metalness: 0.32,
      emissive: '#0284c7',
      emissiveIntensity: 0.22,
    });
    this.crystalMesh = new THREE.Mesh(new THREE.IcosahedronGeometry(0.92, 0), this.crystalMat);
    this.crystalMesh.castShadow = true;
    this.coreGroup.add(this.crystalMesh);

    this.innerGlowMat = new THREE.MeshBasicMaterial({
      color: '#ffffff',
      wireframe: true,
      transparent: true,
      opacity: 0.38,
    });
    this.innerGlowMesh = new THREE.Mesh(new THREE.OctahedronGeometry(1.18, 0), this.innerGlowMat);
    this.coreGroup.add(this.innerGlowMesh);

    this.chargeRingMat = new THREE.MeshStandardMaterial({
      color: '#38bdf8',
      roughness: 0.3,
      metalness: 0.55,
      emissive: '#0ea5e9',
      emissiveIntensity: 0.25,
    });
    this.chargeRing = new THREE.Mesh(new THREE.TorusGeometry(1.52, 0.075, 16, 64), this.chargeRingMat);
    this.chargeRing.rotation.x = Math.PI / 2;
    this.chargeRing.castShadow = true;
    this.coreGroup.add(this.chargeRing);

    // 4 orbiting corner satellites representing dual sticks & ABXY
    this.orbitGroup = new THREE.Group();
    this.coreGroup.add(this.orbitGroup);
    const satColors = ['#f59e0b', '#ef4444', '#0ea5e9', '#10b981'];
    const satGeo = new THREE.OctahedronGeometry(0.22, 0);
    for (let i = 0; i < 4; i++) {
      const mat = new THREE.MeshStandardMaterial({
        color: satColors[i],
        roughness: 0.25,
        metalness: 0.25,
        emissive: satColors[i],
        emissiveIntensity: 0.25,
      });
      const sat = new THREE.Mesh(satGeo, mat);
      const angle = (i / 4) * Math.PI * 2;
      sat.position.set(Math.cos(angle) * 2.15, Math.sin(angle * 2) * 0.35, Math.sin(angle) * 2.15);
      sat.castShadow = true;
      this.orbitGroup.add(sat);
      this.satellites.push(sat);
    }

    this.resize();
  }

  private createStudioGridTexture(): THREE.CanvasTexture {
    const size = 512;
    const c = document.createElement('canvas');
    c.width = size;
    c.height = size;
    const ctx = c.getContext('2d')!;
    ctx.fillStyle = '#f6f8fc';
    ctx.fillRect(0, 0, size, size);

    ctx.strokeStyle = 'rgba(100, 116, 139, 0.14)';
    ctx.lineWidth = 2;
    const step = size / 8;
    for (let i = 0; i <= 8; i++) {
      const p = i * step;
      ctx.beginPath();
      ctx.moveTo(p, 0);
      ctx.lineTo(p, size);
      ctx.stroke();

      ctx.beginPath();
      ctx.moveTo(0, p);
      ctx.lineTo(size, p);
      ctx.stroke();
    }

    ctx.strokeStyle = 'rgba(14, 165, 233, 0.16)';
    ctx.lineWidth = 3;
    ctx.strokeRect(1.5, 1.5, size - 3, size - 3);

    const tex = new THREE.CanvasTexture(c);
    tex.wrapS = THREE.RepeatWrapping;
    tex.wrapT = THREE.RepeatWrapping;
    tex.repeat.set(16, 16);
    tex.colorSpace = THREE.SRGBColorSpace;
    return tex;
  }

  resize(): void {
    const w = this.canvas.clientWidth || window.innerWidth;
    const h = this.canvas.clientHeight || window.innerHeight;
    if (w <= 0 || h <= 0) return;
    this.camera.aspect = w / h;
    this.camera.updateProjectionMatrix();
    this.renderer.setSize(w, h, false);
  }

  handleButtonDown(btn: StadiaButtonName): void {
    const palette: Partial<Record<StadiaButtonName, string>> = {
      a: '#10b981',
      b: '#ef4444',
      x: '#0ea5e9',
      y: '#f59e0b',
      dpadUp: '#6366f1',
      dpadDown: '#ec4899',
      dpadLeft: '#14b8a6',
      dpadRight: '#f97316',
    };
    const hex = palette[btn];
    if (hex) {
      this.targetColor.set(hex);
      this.coreHopVel = Math.max(this.coreHopVel, 4.4);
      this.spinBoost = Math.max(this.spinBoost, 3.2);
      this.spawnBurst(this.coreGroup.position, hex, 10, 4.2);
      audioSynth.playImpact(false);
    } else if (btn === 'l3') {
      audioSynth.playImpact(false);
    }
  }

  triggerPulse(power0to255: number, cfg: GameConfig): { isGolden: boolean } {
    const isGolden = Math.abs(power0to255 - cfg.triggerSweetCenter) <= cfg.triggerSweetTolerance;
    const strength = Math.max(0.35, power0to255 / 255) * cfg.sandboxPulseScale;

    this.pulseCount += 1;
    this.lastPulsePower = power0to255;
    this.lastPulseGolden = isGolden;
    this.spinBoost = Math.max(this.spinBoost, isGolden ? 7.5 : 4.2);
    this.coreHopVel = Math.max(this.coreHopVel, isGolden ? 5.6 : 3.2 * Math.min(1.4, strength));
    this.cameraShake = Math.max(this.cameraShake, isGolden ? 0.24 : 0.1 * strength);

    const color = isGolden ? '#10b981' : power0to255 > cfg.triggerSweetCenter + cfg.triggerSweetTolerance ? '#ef4444' : '#0ea5e9';
    this.targetColor.set(color);

    this.spawnShockwave(this.coreGroup.position, color, 1.3, 4.8 * strength);
    this.spawnBurst(this.coreGroup.position, isGolden ? '#fbbf24' : color, isGolden ? 28 : 16, 6.2 * strength);
    audioSynth.playTriggerRelease(isGolden);
    return { isGolden };
  }

  applyVoiceSpell(spell: SpellDefinition): void {
    this.activeEffectId = spell.id;
    this.activeEffectLabel = spell.badge;
    this.activeEffectColor = spell.color;
    this.effectTimer = spell.id === 'roarFallback' ? 3.5 : 5.0;
    this.targetColor.set(spell.color);
    this.spinBoost = Math.max(this.spinBoost, spell.id === 'boost' ? 10 : 5.5);
    this.cameraShake = Math.max(this.cameraShake, 0.22);
    this.spawnShockwave(this.coreGroup.position, spell.color, 1.1, 6.2);
    this.spawnBurst(this.coreGroup.position, spell.color, 34, 7.2);
    audioSynth.playSpellCast();
  }

  private spawnBurst(origin: THREE.Vector3, colorHex: string, count: number, speed: number): void {
    const color = new THREE.Color(colorHex);
    for (let i = 0; i < count; i++) {
      const mat = new THREE.MeshStandardMaterial({
        color,
        emissive: color,
        emissiveIntensity: 0.45,
        roughness: 0.3,
        transparent: true,
        opacity: 1,
      });
      const mesh = new THREE.Mesh(this.particleGeo, mat);
      mesh.position.copy(origin);
      const theta = Math.random() * Math.PI * 2;
      const phi = Math.random() * Math.PI;
      const spd = speed * (0.45 + Math.random() * 0.75);
      const vel = new THREE.Vector3(
        Math.sin(phi) * Math.cos(theta) * spd,
        Math.abs(Math.cos(phi)) * spd * 0.9 + 1.2,
        Math.sin(phi) * Math.sin(theta) * spd
      );
      this.scene.add(mesh);
      this.particles.push({ mesh, vel, life: 0, maxLife: 0.55 + Math.random() * 0.45 });
    }
  }

  private spawnShockwave(origin: THREE.Vector3, colorHex: string, startScale: number, endScale: number): void {
    const mat = new THREE.MeshBasicMaterial({
      color: colorHex,
      side: THREE.DoubleSide,
      transparent: true,
      opacity: 0.85,
    });
    const mesh = new THREE.Mesh(new THREE.RingGeometry(0.85, 1.0, 48), mat);
    mesh.position.set(origin.x, 0.06, origin.z);
    mesh.rotation.x = -Math.PI / 2;
    mesh.scale.setScalar(startScale);
    this.scene.add(mesh);
    this.shockwaves.push({ mesh, mat, life: 0, maxLife: 0.55, startScale, endScale });
  }

  update(rawDt: number, input: StadiaInputState, cfg: GameConfig): StageHudSnapshot {
    const clampedDt = Math.min(0.05, Math.max(0.001, rawDt));

    if (this.camera.fov !== cfg.cameraFov) {
      this.camera.fov = cfg.cameraFov;
      this.camera.updateProjectionMatrix();
    }

    // L2 analog trigger controls live time dilation (1.0 -> 0.25x slow-mo)
    const l2Factor = input.l2Raw / 255;
    let timeScale = 1 - l2Factor * 0.75;
    if (this.activeEffectId === 'freeze') {
      timeScale *= 0.28;
    } else if (this.activeEffectId === 'boost') {
      timeScale *= 1.65;
    }
    const dt = clampedDt * timeScale;
    this.elapsed += dt;

    // Effect countdown
    if (this.effectTimer > 0) {
      this.effectTimer = Math.max(0, this.effectTimer - clampedDt);
      if (this.effectTimer === 0) {
        this.activeEffectId = null;
        this.activeEffectLabel = '';
      }
    }

    // Rainbow cycling mode
    if (this.activeEffectId === 'rainbow') {
      this.rainbowHue = (this.rainbowHue + clampedDt * 180) % 360;
      this.targetColor.setHSL(this.rainbowHue / 360, 0.85, 0.55);
    }

    // Left stick moves the Energy Core across the studio floor
    const moveSpeed = cfg.sandboxMoveSpeed * (this.activeEffectId === 'boost' ? 1.55 : 1.0);
    if (input.l3Held) {
      // Hold L3 to smoothly re-center
      this.corePos.x = THREE.MathUtils.lerp(this.corePos.x, 0, Math.min(1, clampedDt * 7));
      this.corePos.z = THREE.MathUtils.lerp(this.corePos.z, 0, Math.min(1, clampedDt * 7));
    } else {
      this.corePos.x = THREE.MathUtils.clamp(this.corePos.x + input.lx * moveSpeed * clampedDt, -4.1, 4.1);
      this.corePos.z = THREE.MathUtils.clamp(this.corePos.z + input.ly * moveSpeed * clampedDt, -3.8, 3.8);
    }

    // Hop spring physics
    this.coreHopY += this.coreHopVel * clampedDt;
    this.coreHopVel -= 15.0 * clampedDt;
    if (this.coreHopY < 0) {
      this.coreHopY = 0;
      this.coreHopVel = 0;
    }

    const hoverY = 1.85 + Math.sin(this.elapsed * 2.1) * 0.14 + this.coreHopY;
    this.coreGroup.position.set(this.corePos.x, hoverY, this.corePos.z);

    // Core scale reflects R2 analog charge + mega spell
    const r2Norm = input.r2Raw / 255;
    const baseScale = this.activeEffectId === 'mega' ? 1.55 : 1.0;
    this.coreGroup.scale.setScalar(
      THREE.MathUtils.lerp(this.coreGroup.scale.x, baseScale * (1 + r2Norm * 0.24), Math.min(1, clampedDt * 12))
    );

    // Sweet spot audio chime on enter
    if (input.inSweetSpot && !this.wasSweet) {
      audioSynth.playSweetChime();
    }
    this.wasSweet = input.inSweetSpot;

    if (input.r2Raw >= 24) {
      audioSynth.playChargeTick(input.r2Raw, input.inSweetSpot);
    }

    // Color blending
    this.accentColor.lerp(this.targetColor, Math.min(1, clampedDt * 8));
    this.crystalMat.color.copy(this.accentColor);
    this.crystalMat.emissive.copy(this.accentColor);
    this.crystalMat.emissiveIntensity = 0.22 + r2Norm * 0.65;

    const ringColor = input.inSweetSpot
      ? '#10b981'
      : input.r2Raw > cfg.triggerSweetCenter + cfg.triggerSweetTolerance
        ? '#ef4444'
        : '#38bdf8';
    this.chargeRingMat.color.set(ringColor);
    this.chargeRingMat.emissive.set(ringColor);
    this.chargeRingMat.emissiveIntensity = input.inSweetSpot ? 0.95 : 0.22 + r2Norm * 0.55;
    this.chargeRing.scale.setScalar(0.95 + r2Norm * 0.55);
    this.pedestalRingMat.color.set(ringColor);
    this.pedestalRingMat.opacity = 0.24 + r2Norm * 0.35;

    // Spin & right stick tilt
    this.spinBoost = Math.max(0, this.spinBoost - clampedDt * 4.5);
    this.crystalMesh.rotation.y += (0.75 + r2Norm * 4.8 + this.spinBoost) * dt;
    this.crystalMesh.rotation.x = THREE.MathUtils.lerp(
      this.crystalMesh.rotation.x,
      input.ry * 0.65 * cfg.aimSensitivity,
      Math.min(1, clampedDt * 10)
    );
    this.innerGlowMesh.rotation.y -= (1.1 + r2Norm * 3.0) * dt;
    this.innerGlowMesh.rotation.z += 0.45 * dt;
    this.chargeRing.rotation.x = Math.PI / 2 + input.ry * 0.35;
    this.chargeRing.rotation.y = input.rx * 0.45;
    this.orbitGroup.rotation.y += (0.85 + r2Norm * 3.6 + this.spinBoost * 0.5) * dt;
    this.satellites.forEach((sat, i) => {
      sat.position.y = Math.sin(this.elapsed * 2.5 + i * 1.57) * 0.42;
      sat.rotation.x += dt * 1.6;
      sat.rotation.y += dt * 2.1;
    });

    // Camera subtle orbit from right stick + L3 focus zoom + micro-shake
    this.cameraShake = Math.max(0, this.cameraShake - clampedDt * 1.2);
    const shakeX = (Math.random() - 0.5) * this.cameraShake;
    const shakeY = (Math.random() - 0.5) * this.cameraShake;
    const targetCamX = input.rx * 2.8 * cfg.aimSensitivity + this.corePos.x * 0.35;
    const targetCamY = (input.l3Held ? 2.85 : 3.65) - input.ry * 1.15 * cfg.aimSensitivity;
    const targetCamZ = input.l3Held ? 6.6 : 8.8;

    this.camera.position.x = THREE.MathUtils.lerp(this.camera.position.x, targetCamX, Math.min(1, clampedDt * 6)) + shakeX;
    this.camera.position.y = THREE.MathUtils.lerp(this.camera.position.y, Math.max(1.4, targetCamY), Math.min(1, clampedDt * 6)) + shakeY;
    this.camera.position.z = THREE.MathUtils.lerp(this.camera.position.z, targetCamZ, Math.min(1, clampedDt * 6));
    this.camera.lookAt(this.corePos.x * 0.6, 1.75 + this.coreHopY * 0.35, this.corePos.z * 0.5);

    // Update particles
    for (let i = this.particles.length - 1; i >= 0; i--) {
      const p = this.particles[i];
      p.life += clampedDt;
      if (p.life >= p.maxLife) {
        this.scene.remove(p.mesh);
        (p.mesh.material as THREE.Material).dispose();
        this.particles.splice(i, 1);
        continue;
      }
      p.vel.y -= 9.5 * clampedDt;
      p.mesh.position.addScaledVector(p.vel, clampedDt);
      p.mesh.rotation.x += clampedDt * 6;
      p.mesh.rotation.y += clampedDt * 5;
      const ratio = 1 - p.life / p.maxLife;
      (p.mesh.material as THREE.MeshStandardMaterial).opacity = ratio;
      p.mesh.scale.setScalar(0.5 + ratio * 0.8);
    }

    // Update shockwaves
    for (let i = this.shockwaves.length - 1; i >= 0; i--) {
      const sw = this.shockwaves[i];
      sw.life += clampedDt;
      if (sw.life >= sw.maxLife) {
        this.scene.remove(sw.mesh);
        sw.mesh.geometry.dispose();
        sw.mat.dispose();
        this.shockwaves.splice(i, 1);
        continue;
      }
      const k = sw.life / sw.maxLife;
      const eased = 1 - Math.pow(1 - k, 3);
      sw.mesh.scale.setScalar(THREE.MathUtils.lerp(sw.startScale, sw.endScale, eased));
      sw.mat.opacity = 0.82 * (1 - k);
    }

    this.renderer.render(this.scene, this.camera);

    return {
      timeScale,
      activeEffectLabel: this.activeEffectLabel,
      activeEffectColor: this.activeEffectColor,
      pulseCount: this.pulseCount,
      lastPulsePower: this.lastPulsePower,
      lastPulseGolden: this.lastPulseGolden,
    };
  }

  capturePolaroid(title: string, subtitle: string, r2Value: number): string {
    const srcW = this.canvas.width || 1280;
    const srcH = this.canvas.height || 720;
    const cardW = 880;
    const pad = 34;
    const footerH = 112;
    const imgW = cardW - pad * 2;
    const imgH = Math.round(imgW * (srcH / srcW));
    const cardH = pad + imgH + footerH;

    const out = document.createElement('canvas');
    out.width = cardW;
    out.height = cardH;
    const ctx = out.getContext('2d')!;

    ctx.fillStyle = '#fffdf8';
    ctx.fillRect(0, 0, cardW, cardH);

    // Subtle paper border
    ctx.strokeStyle = 'rgba(30, 41, 59, 0.14)';
    ctx.lineWidth = 3;
    ctx.strokeRect(1.5, 1.5, cardW - 3, cardH - 3);

    // Draw WebGL snapshot
    ctx.drawImage(this.canvas, pad, pad, imgW, imgH);

    // Caption area
    ctx.fillStyle = '#0f172a';
    ctx.font = '800 28px "PingFang SC", "Microsoft YaHei", system-ui, sans-serif';
    ctx.fillText(title, pad, pad + imgH + 46);

    ctx.fillStyle = '#475569';
    ctx.font = '600 18px "PingFang SC", "Microsoft YaHei", system-ui, sans-serif';
    ctx.fillText(subtitle, pad, pad + imgH + 80);

    // Right-aligned live badge
    const timeStr = new Date().toLocaleTimeString('zh-CN', { hour12: false });
    ctx.textAlign = 'right';
    ctx.fillStyle = '#047857';
    ctx.font = '700 18px ui-monospace, Menlo, monospace';
    ctx.fillText(`R2: ${r2Value}/255`, cardW - pad, pad + imgH + 46);

    ctx.fillStyle = '#64748b';
    ctx.font = '600 16px ui-monospace, Menlo, monospace';
    ctx.fillText(`StadiaWave · ${timeStr}`, cardW - pad, pad + imgH + 80);

    return out.toDataURL('image/png');
  }

  dispose(): void {
    this.renderer.dispose();
  }
}
