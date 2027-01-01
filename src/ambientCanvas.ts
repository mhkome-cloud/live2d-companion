import type {
  ResolvedTempEffect,
  ResolvedThemeId,
  ResolvedWeatherEffect,
  TwilightPhase,
} from "./types";

interface Particle {
  x: number;
  y: number;
  r: number;
  vx: number;
  vy: number;
  alpha: number;
  phase: number;
  rot: number;
  vrot: number;
}

interface WeatherDrop {
  x: number;
  y: number;
  len: number;
  r: number;
  vx: number;
  vy: number;
  alpha: number;
  phase: number;
  depth: number;
  isIce?: boolean;
}

interface CrystalFlake {
  x: number;
  y: number;
  size: number;
  vx: number;
  vy: number;
  rot: number;
  vrot: number;
  alpha: number;
  phase: number;
  variant: number;
}

interface GlassDrop {
  x: number;
  y: number;
  r: number;
  aspect: number;
  vy: number;
  slideTimer: number;
  isSliding: boolean;
  /** Smooth 0..1 morph from resting bead to gently sliding drop */
  slideMorph: number;
  alpha: number;
  targetAlpha: number;
  wobblePhase: number;
  /** Per-drop unique organic shape variations */
  skewX: number;
  topFullness: number;
  bottomBulge: number;
  lobeWidth: number;
  /** Current orientation angle (radians, 0 = straight down) */
  angle: number;
  trail: Array<{ x: number; y: number; r: number }>;
}

interface MicroMist {
  x: number;
  y: number;
  r: number;
  alpha: number;
}

interface FogPuff {
  ox: number;
  oy: number;
  rx: number;
  ry: number;
  a: number;
}

interface VolumetricFogBank {
  x: number;
  y: number;
  vx: number;
  phase: number;
  alpha: number;
  foreground: boolean;
  puffs: FogPuff[];
}

interface CloudPuff {
  ox: number;
  oy: number;
  r: number;
  shade: number;
}

interface RealisticCloud {
  x: number;
  y: number;
  vx: number;
  scale: number;
  alpha: number;
  puffs: CloudPuff[];
}

interface LightningBolt {
  points: Array<{ x: number; y: number }>;
  branches: Array<Array<{ x: number; y: number }>>;
  life: number;
}

const SYNODIC_MONTH_DAYS = 29.53058867;
const KNOWN_NEW_MOON_MS = Date.UTC(2000, 0, 6, 18, 14, 0);

export function getMoonPhase(date: Date = new Date()): number {
  const daysSince = (date.getTime() - KNOWN_NEW_MOON_MS) / 86400000;
  const phase = (daysSince % SYNODIC_MONTH_DAYS) / SYNODIC_MONTH_DAYS;
  return phase < 0 ? phase + 1 : phase;
}

export function getMoonPhaseLabel(phase: number): { name: string; icon: string; age: number } {
  const age = Math.round(phase * SYNODIC_MONTH_DAYS * 10) / 10;
  if (phase < 0.03 || phase >= 0.97) return { name: "新月", icon: "🌑", age };
  if (phase < 0.22) return { name: "三日月", icon: "🌒", age };
  if (phase < 0.28) return { name: "上弦の月", icon: "🌓", age };
  if (phase < 0.47) return { name: "十三夜〜満ちる月", icon: "🌔", age };
  if (phase < 0.53) return { name: "満月", icon: "🌕", age };
  if (phase < 0.72) return { name: "更待月〜欠ける月", icon: "🌖", age };
  if (phase < 0.78) return { name: "下弦の月", icon: "🌗", age };
  return { name: "有明の月", icon: "🌘", age };
}

function buildCrystalSprite(variant: number): HTMLCanvasElement {
  const size = 64;
  const c = document.createElement("canvas");
  c.width = size;
  c.height = size;
  const ctx = c.getContext("2d")!;
  const cx = size / 2;
  const cy = size / 2;
  const armLen = 24;

  ctx.save();
  ctx.translate(cx, cy);
  ctx.strokeStyle = "rgba(255, 255, 255, 0.95)";
  ctx.fillStyle = "rgba(240, 249, 255, 0.9)";
  ctx.lineCap = "round";
  ctx.shadowColor = "rgba(186, 230, 253, 0.65)";
  ctx.shadowBlur = 4;

  for (let i = 0; i < 6; i++) {
    ctx.save();
    ctx.rotate((i * Math.PI) / 3);
    ctx.lineWidth = variant === 1 ? 1.5 : 1.8;
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.lineTo(0, -armLen);
    ctx.stroke();

    if (variant === 0) {
      ctx.lineWidth = 1.35;
      for (const lv of [
        { y: -10, len: 7.5 },
        { y: -17, len: 5.5 },
      ]) {
        ctx.beginPath();
        ctx.moveTo(0, lv.y);
        ctx.lineTo(-lv.len * 0.72, lv.y - lv.len * 0.68);
        ctx.moveTo(0, lv.y);
        ctx.lineTo(lv.len * 0.72, lv.y - lv.len * 0.68);
        ctx.stroke();
      }
    } else if (variant === 1) {
      ctx.lineWidth = 1.25;
      ctx.beginPath();
      ctx.moveTo(0, -14);
      ctx.lineTo(-6.5, -19.5);
      ctx.moveTo(0, -14);
      ctx.lineTo(6.5, -19.5);
      ctx.stroke();
    } else {
      ctx.lineWidth = 1.3;
      ctx.beginPath();
      ctx.moveTo(0, -11);
      ctx.lineTo(-5.5, -16);
      ctx.moveTo(0, -11);
      ctx.lineTo(5.5, -16);
      ctx.stroke();
      ctx.beginPath();
      ctx.arc(0, -armLen, 1.8, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
  }

  ctx.lineWidth = 1.2;
  ctx.beginPath();
  const coreR = variant === 1 ? 7 : 4.2;
  for (let i = 0; i < 6; i++) {
    const a = (i * Math.PI) / 3;
    const x = Math.cos(a) * coreR;
    const y = Math.sin(a) * coreR;
    if (i === 0) ctx.moveTo(x, y);
    else ctx.lineTo(x, y);
  }
  ctx.closePath();
  ctx.stroke();
  if (variant === 1) {
    ctx.fillStyle = "rgba(224, 242, 254, 0.38)";
    ctx.fill();
  }
  ctx.restore();
  return c;
}

/**
 * Pre-renders ultra-fine hairline dendritic window frost (like real frozen windowpane ice lace).
 */
function buildFrostCornerSprite(): HTMLCanvasElement {
  const size = 260;
  const c = document.createElement("canvas");
  c.width = size;
  c.height = size;
  const ctx = c.getContext("2d")!;

  // Very subtle frosty condensation haze right at the corner glass
  const glow = ctx.createRadialGradient(0, 0, 2, 0, 0, size * 0.88);
  glow.addColorStop(0, "rgba(232, 246, 255, 0.34)");
  glow.addColorStop(0.35, "rgba(206, 234, 254, 0.12)");
  glow.addColorStop(0.7, "rgba(186, 230, 253, 0.03)");
  glow.addColorStop(1, "rgba(186, 230, 253, 0)");
  ctx.fillStyle = glow;
  ctx.fillRect(0, 0, size, size);

  // Deterministic pseudo-random for consistent crisp organic fern-frost lace
  let seed = 4219;
  const rand = () => {
    seed = (seed * 16807) % 2147483647;
    return (seed - 1) / 2147483646;
  };

  // Hairline curved frost crystal veins branching recursively
  const drawFrostVein = (
    x: number,
    y: number,
    angle: number,
    len: number,
    width: number,
    depth: number,
    alpha: number
  ) => {
    if (len < 3 || depth < 0) return;
    const curve = (rand() - 0.5) * 0.28;
    const ex = x + Math.cos(angle) * len;
    const ey = y + Math.sin(angle) * len;
    const mx = (x + ex) * 0.5 + Math.cos(angle + Math.PI / 2) * len * curve * 0.35;
    const my = (y + ey) * 0.5 + Math.sin(angle + Math.PI / 2) * len * curve * 0.35;

    ctx.strokeStyle = `rgba(244, 250, 255, ${alpha.toFixed(3)})`;
    ctx.lineWidth = width;
    ctx.lineCap = "round";
    ctx.beginPath();
    ctx.moveTo(x, y);
    ctx.quadraticCurveTo(mx, my, ex, ey);
    ctx.stroke();

    if (depth === 0) return;

    const branches = depth === 2 ? 7 : 5;
    for (let i = 1; i <= branches; i++) {
      const t = i / (branches + 0.5);
      // Point along quadratic curve
      const bx = (1 - t) * (1 - t) * x + 2 * (1 - t) * t * mx + t * t * ex;
      const by = (1 - t) * (1 - t) * y + 2 * (1 - t) * t * my + t * t * ey;
      const subLen = len * (0.44 - t * 0.22) * (0.78 + rand() * 0.38);
      const spread = 0.52 + rand() * 0.24;

      drawFrostVein(bx, by, angle + spread, subLen, Math.max(0.24, width * 0.62), depth - 1, alpha * 0.84);
      drawFrostVein(bx, by, angle - spread, subLen, Math.max(0.24, width * 0.62), depth - 1, alpha * 0.84);
    }
  };

  // Delicate frost tendrils radiating from the corner and creeping along top & left window edges
  const origins = [
    { x: 0, y: 0, a: 0.14, l: 195 },
    { x: 0, y: 0, a: 0.42, l: 165 },
    { x: 0, y: 0, a: 0.78, l: 155 },
    { x: 0, y: 0, a: 1.12, l: 170 },
    { x: 0, y: 0, a: 1.42, l: 198 },
    { x: 58, y: 0, a: 0.65, l: 96 },
    { x: 118, y: 0, a: 0.95, l: 64 },
    { x: 0, y: 58, a: 0.9, l: 94 },
    { x: 0, y: 120, a: 0.58, l: 62 },
  ];
  for (const o of origins) {
    drawFrostVein(o.x, o.y, o.a, o.l, 0.72, 2, 0.46);
  }

  // Micro frost-crystal sparkle dust near the frozen glass rim
  for (let i = 0; i < 110; i++) {
    const dist = Math.pow(rand(), 1.6) * size * 0.85;
    const ang = rand() * Math.PI * 0.5;
    const px = Math.cos(ang) * dist;
    const py = Math.sin(ang) * dist;
    ctx.fillStyle = `rgba(255, 255, 255, ${(0.12 + rand() * 0.28).toFixed(3)})`;
    ctx.beginPath();
    ctx.arc(px, py, 0.45 + rand() * 0.7, 0, Math.PI * 2);
    ctx.fill();
  }

  return c;
}

/**
 * Generates a seamless, tileable 2D fractional Brownian motion (fBm) volumetric mist texture.
 * Eliminates circular/elliptical overlap artifacts completely for realistic continuous fog.
 */
function buildSeamlessFogTexture(): HTMLCanvasElement {
  const size = 256;
  const c = document.createElement("canvas");
  c.width = size;
  c.height = size;
  const ctx = c.getContext("2d")!;
  const img = ctx.createImageData(size, size);
  const data = img.data;

  // Deterministic hash grid for seamless periodic value noise
  const hash2 = (ix: number, iy: number, period: number, seed: number): number => {
    const wx = ((ix % period) + period) % period;
    const wy = ((iy % period) + period) % period;
    let n = wx * 374761393 + wy * 668265263 + seed * 1442695041;
    n = (n ^ (n >>> 13)) * 1274126177;
    return ((n ^ (n >>> 16)) >>> 0) / 4294967295;
  };

  const smoothstep = (t: number) => t * t * (3 - 2 * t);

  const periodicNoise = (x: number, y: number, period: number, seed: number): number => {
    const gx = x * period;
    const gy = y * period;
    const ix = Math.floor(gx);
    const iy = Math.floor(gy);
    const fx = smoothstep(gx - ix);
    const fy = smoothstep(gy - iy);

    const v00 = hash2(ix, iy, period, seed);
    const v10 = hash2(ix + 1, iy, period, seed);
    const v01 = hash2(ix, iy + 1, period, seed);
    const v11 = hash2(ix + 1, iy + 1, period, seed);

    const nx0 = v00 + (v10 - v00) * fx;
    const nx1 = v01 + (v11 - v01) * fx;
    return nx0 + (nx1 - nx0) * fy;
  };

  for (let py = 0; py < size; py++) {
    const ny = py / size;
    for (let px = 0; px < size; px++) {
      const nx = px / size;
      // 4 octaves of seamless fBm noise
      const n1 = periodicNoise(nx, ny, 3, 11);
      const n2 = periodicNoise(nx, ny, 6, 23);
      const n3 = periodicNoise(nx, ny, 12, 37);
      const n4 = periodicNoise(nx, ny, 24, 53);
      let val = n1 * 0.52 + n2 * 0.27 + n3 * 0.14 + n4 * 0.07;

      // Soft S-curve contrast for wispy volumetric density
      val = Math.max(0, Math.min(1, (val - 0.22) * 1.45));
      val = val * val * (3 - 2 * val);

      const idx = (py * size + px) * 4;
      data[idx] = 255;
      data[idx + 1] = 255;
      data[idx + 2] = 255;
      data[idx + 3] = Math.round(val * 255);
    }
  }

  ctx.putImageData(img, 0, 0);
  return c;
}

export class AmbientCanvas {
  private bgCanvas: HTMLCanvasElement;
  private bgCtx: CanvasRenderingContext2D;
  private fgCanvas: HTMLCanvasElement;
  private fgCtx: CanvasRenderingContext2D;
  private getAvatarCanvas: () => HTMLCanvasElement | null;
  private moonCanvas: HTMLCanvasElement;
  private moonCtx: CanvasRenderingContext2D;
  private moonMaskCanvas: HTMLCanvasElement;
  private moonMaskCtx: CanvasRenderingContext2D;
  private themeBgCanvas: HTMLCanvasElement;
  private themeBgCtx: CanvasRenderingContext2D;
  private customBgImg: HTMLImageElement | null = null;
  private crystalSprites: HTMLCanvasElement[];
  private frostCornerSprite: HTMLCanvasElement;
  private fogTexture: HTMLCanvasElement;

  private theme: ResolvedThemeId = "midnight";
  private weather: ResolvedWeatherEffect = "off";
  private tempEffect: ResolvedTempEffect = "off";
  private rainChromaticEnabled = true;
  private tiltSensorEnabled = false;
  private targetGravityX = 0;
  private targetGravityY = 1;
  private gravityX = 0;
  private gravityY = 1;
  private lastGravDirX = 0;
  private lastGravDirY = 1;
  private moonNormX = 0.78;
  private moonNormY = 0.13;
  private twilight: TwilightPhase = "none";
  private twilightStrength = 0;
  private isDay = true;
  private enabled = true;

  private particles: Particle[] = [];
  private weatherDrops: WeatherDrop[] = [];
  private crystalFlakes: CrystalFlake[] = [];
  private glassDrops: GlassDrop[] = [];
  private microMist: MicroMist[] = [];
  private fogBanks: VolumetricFogBank[] = [];
  private clouds: RealisticCloud[] = [];
  private nightStars: Particle[] = [];
  private lightningAlpha = 0;
  private activeBolt: LightningBolt | null = null;
  private nextLightningAt = 0;
  private rafId: number | null = null;
  private width = 0;
  private height = 0;
  private lastTime = 0;
  private cachedMoonPhase = -1;

  constructor(
    bgCanvas: HTMLCanvasElement,
    fgCanvas: HTMLCanvasElement,
    getAvatarCanvas: () => HTMLCanvasElement | null
  ) {
    this.bgCanvas = bgCanvas;
    this.fgCanvas = fgCanvas;
    this.getAvatarCanvas = getAvatarCanvas;

    const bgCtx = bgCanvas.getContext("2d");
    const fgCtx = fgCanvas.getContext("2d");
    if (!bgCtx || !fgCtx) throw new Error("2D context unavailable");
    this.bgCtx = bgCtx;
    this.fgCtx = fgCtx;

    this.moonCanvas = document.createElement("canvas");
    this.moonCanvas.width = 200;
    this.moonCanvas.height = 200;
    this.moonCtx = this.moonCanvas.getContext("2d")!;

    this.moonMaskCanvas = document.createElement("canvas");
    this.moonMaskCanvas.width = 200;
    this.moonMaskCanvas.height = 200;
    this.moonMaskCtx = this.moonMaskCanvas.getContext("2d")!;

    this.themeBgCanvas = document.createElement("canvas");
    this.themeBgCanvas.width = 240;
    this.themeBgCanvas.height = 420;
    this.themeBgCtx = this.themeBgCanvas.getContext("2d")!;

    this.crystalSprites = [buildCrystalSprite(0), buildCrystalSprite(1), buildCrystalSprite(2)];
    this.frostCornerSprite = buildFrostCornerSprite();
    this.fogTexture = buildSeamlessFogTexture();

    this.resize();
    window.addEventListener("resize", this.handleResize);
    this.seedParticles();
    this.seedNightStars();
    this.seedWeather();
    this.renderThemeBgSnapshot();
    this.renderMoonTexture(getMoonPhase(new Date()));
    this.start();
  }

  private renderThemeBgSnapshot(): void {
    const w = this.themeBgCanvas.width;
    const h = this.themeBgCanvas.height;
    const ctx = this.themeBgCtx;
    ctx.clearRect(0, 0, w, h);

    if (this.theme === "custom" && this.customBgImg && this.customBgImg.complete) {
      const iw = this.customBgImg.naturalWidth || w;
      const ih = this.customBgImg.naturalHeight || h;
      const scale = Math.max(w / iw, h / ih);
      const dw = iw * scale;
      const dh = ih * scale;
      ctx.drawImage(this.customBgImg, (w - dw) / 2, (h - dh) / 2, dw, dh);
      return;
    }

    let g: CanvasGradient;
    if (this.theme === "morning") {
      g = ctx.createLinearGradient(0, 0, w * 0.25, h);
      g.addColorStop(0, "#bae6fd");
      g.addColorStop(0.52, "#fde68a");
      g.addColorStop(1, "#fecdd3");
    } else if (this.theme === "daylight") {
      g = ctx.createLinearGradient(0, 0, w * 0.18, h);
      g.addColorStop(0, "#38bdf8");
      g.addColorStop(0.48, "#7dd3fc");
      g.addColorStop(1, "#e0f2fe");
    } else if (this.theme === "sunset") {
      g = ctx.createLinearGradient(0, 0, w * 0.25, h);
      g.addColorStop(0, "#312e81");
      g.addColorStop(0.42, "#9d174d");
      g.addColorStop(0.82, "#f97316");
      g.addColorStop(1, "#fde047");
    } else if (this.theme === "sakura") {
      g = ctx.createLinearGradient(0, 0, w * 0.25, h);
      g.addColorStop(0, "#fdf2f8");
      g.addColorStop(0.52, "#fbcfe8");
      g.addColorStop(1, "#ddd6fe");
    } else if (this.theme === "minimal") {
      g = ctx.createRadialGradient(w * 0.5, h * 0.35, 10, w * 0.5, h * 0.35, h * 0.72);
      g.addColorStop(0, "#ffffff");
      g.addColorStop(0.68, "#f1f5f9");
      g.addColorStop(1, "#e2e8f0");
    } else {
      g = ctx.createRadialGradient(w * 0.25, h * 0.18, 10, w * 0.25, h * 0.18, h * 0.85);
      g.addColorStop(0, "#1e3a8a");
      g.addColorStop(0.54, "#0f172a");
      g.addColorStop(1, "#020617");
    }
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, w, h);
  }

  public setCustomBgDataUrl(dataUrl: string | null): void {
    if (!dataUrl) {
      this.customBgImg = null;
      this.renderThemeBgSnapshot();
      return;
    }
    const img = new Image();
    img.onload = () => {
      this.customBgImg = img;
      this.renderThemeBgSnapshot();
    };
    img.src = dataUrl;
  }

  private handleResize = (): void => {
    this.resize();
    this.seedParticles();
    this.seedNightStars();
    this.seedWeather();
  };

  private resize(): void {
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    this.width = window.innerWidth;
    this.height = window.innerHeight;

    this.bgCanvas.width = Math.floor(this.width * dpr);
    this.bgCanvas.height = Math.floor(this.height * dpr);
    this.bgCtx.setTransform(dpr, 0, 0, dpr, 0, 0);

    this.fgCanvas.width = Math.floor(this.width * dpr);
    this.fgCanvas.height = Math.floor(this.height * dpr);
    this.fgCtx.setTransform(dpr, 0, 0, dpr, 0, 0);
  }

  public setTheme(theme: ResolvedThemeId): void {
    if (this.theme === theme) return;
    this.theme = theme;
    this.renderThemeBgSnapshot();
    this.seedParticles();
  }

  public setWeather(weather: ResolvedWeatherEffect, isDay = true): void {
    if (this.weather === weather && this.isDay === isDay) return;
    this.weather = weather;
    this.isDay = isDay;
    this.lightningAlpha = 0;
    this.activeBolt = null;
    this.nextLightningAt = performance.now() / 1000 + 2.2 + Math.random() * 4.2;
    this.seedWeather();
  }

  public setTemperatureEffect(effect: ResolvedTempEffect): void {
    this.tempEffect = effect;
  }

  public setRainChromaticEnabled(enabled: boolean): void {
    this.rainChromaticEnabled = enabled;
  }

  public setTiltSensorEnabled(enabled: boolean): void {
    this.tiltSensorEnabled = enabled;
    if (!enabled) {
      this.targetGravityX = 0;
      this.targetGravityY = 1;
    }
  }

  /** Updates screen-space gravity vector (gx: +right, gy: +down; upright = 0, 1; flat = 0, 0) */
  public setTiltGravity(gx: number, gy: number): void {
    if (!this.tiltSensorEnabled) return;
    if (!Number.isFinite(gx) || !Number.isFinite(gy)) return;
    const mag = Math.hypot(gx, gy);
    if (mag > 1.25) {
      this.targetGravityX = (gx / mag) * 1.25;
      this.targetGravityY = (gy / mag) * 1.25;
    } else {
      this.targetGravityX = gx;
      this.targetGravityY = gy;
    }
  }

  public setMoonPosition(nx: number, ny: number): void {
    if (Number.isFinite(nx)) this.moonNormX = Math.max(0.08, Math.min(0.92, nx));
    if (Number.isFinite(ny)) this.moonNormY = Math.max(0.06, Math.min(0.75, ny));
  }

  public setTwilight(phase: TwilightPhase, strength: number): void {
    this.twilight = phase;
    this.twilightStrength = Math.max(0, Math.min(1, Number.isFinite(strength) ? strength : 0));
  }

  public setEnabled(enabled: boolean): void {
    this.enabled = enabled;
    if (!enabled && this.weather === "off" && this.tempEffect === "off" && this.isDay) {
      this.bgCtx.clearRect(0, 0, this.width, this.height);
      this.fgCtx.clearRect(0, 0, this.width, this.height);
    }
  }

  /** Returns a data URL of the realistic astronomical moon for UI previews */
  public getMoonPreviewDataUrl(): string {
    const phase = getMoonPhase(new Date());
    if (Math.abs(phase - this.cachedMoonPhase) > 0.002) {
      this.cachedMoonPhase = phase;
      this.renderMoonTexture(phase);
    }
    return this.moonCanvas.toDataURL("image/png");
  }

  private isWetGlassWeather(): boolean {
    return (
      this.weather === "drizzle" ||
      this.weather === "rain" ||
      this.weather === "heavy_rain" ||
      this.weather === "freezing_rain" ||
      this.weather === "thunder"
    );
  }

  private seedNightStars(): void {
    this.nightStars = Array.from({ length: 62 }, () => ({
      x: Math.random() * this.width,
      y: Math.random() * this.height * 0.68,
      r: 0.6 + Math.random() * 1.5,
      vx: 0,
      vy: 0,
      alpha: 0.28 + Math.random() * 0.65,
      phase: Math.random() * Math.PI * 2,
      rot: 0,
      vrot: 0,
    }));
  }

  private seedParticles(): void {
    const count =
      this.theme === "midnight"
        ? 55
        : this.theme === "sakura"
          ? 34
          : this.theme === "minimal"
            ? 14
            : 26;

    this.particles = Array.from({ length: count }, () => ({
      x: Math.random() * this.width,
      y: Math.random() * this.height,
      r:
        this.theme === "midnight"
          ? 0.9 + Math.random() * 1.9
          : this.theme === "sakura"
            ? 5 + Math.random() * 6
            : 2 + Math.random() * 5.5,
      vx:
        this.theme === "sakura"
          ? -14 - Math.random() * 18
          : (Math.random() - 0.5) * 10,
      vy:
        this.theme === "sakura"
          ? 24 + Math.random() * 26
          : this.theme === "midnight"
            ? 0
            : -8 - Math.random() * 14,
      alpha: 0.25 + Math.random() * 0.6,
      phase: Math.random() * Math.PI * 2,
      rot: Math.random() * Math.PI * 2,
      vrot: (Math.random() - 0.5) * 1.8,
    }));
  }

  private createCloud(yMin: number, yMax: number, scaleBase: number): RealisticCloud {
    const puffs: CloudPuff[] = [];
    const puffCount = 7 + Math.floor(Math.random() * 4);
    for (let i = 0; i < puffCount; i++) {
      const ratio = i / (puffCount - 1) - 0.5;
      const arch = 1 - Math.abs(ratio) * 1.35;
      puffs.push({
        ox: ratio * 155 + (Math.random() - 0.5) * 24,
        oy: -Math.max(0, arch) * 30 + (Math.random() - 0.5) * 16,
        r: 30 + Math.max(0, arch) * 26 + Math.random() * 16,
        shade: 0.4 + Math.random() * 0.6,
      });
    }
    return {
      x: Math.random() * (this.width + 260) - 130,
      y: yMin + Math.random() * (yMax - yMin),
      vx: (5 + Math.random() * 9) * scaleBase,
      scale: scaleBase * (0.85 + Math.random() * 0.45),
      alpha: 0.28 + Math.random() * 0.24,
      puffs,
    };
  }

  private createVolumetricFogBank(yRatio: number, foreground: boolean): VolumetricFogBank {
    const puffs: FogPuff[] = Array.from({ length: 5 }, (_, idx) => {
      const ratio = idx / 4 - 0.5;
      return {
        ox: ratio * 220 + (Math.random() - 0.5) * 40,
        oy: (Math.random() - 0.5) * 34,
        rx: 120 + Math.random() * 110,
        ry: 42 + Math.random() * 44,
        a: 0.65 + Math.random() * 0.35,
      };
    });
    return {
      x: Math.random() * (this.width + 360) - 180,
      y: this.height * yRatio,
      vx: (foreground ? 10 : 5.5) * (0.7 + Math.random() * 0.6) * (Math.random() < 0.5 ? 1 : -1),
      phase: Math.random() * Math.PI * 2,
      alpha: foreground ? 0.14 + Math.random() * 0.1 : 0.2 + Math.random() * 0.15,
      foreground,
      puffs,
    };
  }

  private createGlassDrop(
    randomPos = true,
    intensity: "light" | "normal" | "heavy" = "normal",
    fadeIn = false
  ): GlassDrop {
    const bigChance = intensity === "heavy" ? 0.4 : intensity === "light" ? 0.14 : 0.28;
    const isBig = Math.random() < bigChance;
    const targetAlpha = isBig ? 0.78 + Math.random() * 0.18 : 0.5 + Math.random() * 0.28;
    const gravAngle = Math.atan2(this.lastGravDirY, this.lastGravDirX) - Math.PI / 2;

    let x = Math.random() * this.width;
    let y = Math.random() * this.height;
    if (!randomPos) {
      const gx = this.lastGravDirX;
      const gy = this.lastGravDirY;
      // Pick an upstream edge proportional to gravity components so drops flow in naturally when tilted
      if (Math.random() < Math.abs(gx) / (Math.abs(gx) + Math.abs(gy) + 0.001)) {
        x = gx >= 0 ? -12 - Math.random() * 32 : this.width + 12 + Math.random() * 32;
        y = Math.random() * this.height;
      } else {
        x = Math.random() * this.width;
        y = gy >= 0 ? -12 - Math.random() * 36 : this.height + 12 + Math.random() * 36;
      }
    }

    return {
      x,
      y,
      r: isBig
        ? intensity === "light"
          ? 3.4 + Math.random() * 2.4
          : 5.0 + Math.random() * 5.6
        : 2.0 + Math.random() * 2.5,
      aspect: isBig ? 1.1 + Math.random() * 0.18 : 1.02 + Math.random() * 0.12,
      vy: 0,
      slideTimer: isBig
        ? intensity === "heavy"
          ? 0.8 + Math.random() * 4.2
          : intensity === "light"
            ? 4.5 + Math.random() * 11
            : 2.0 + Math.random() * 7.5
        : 999,
      isSliding: false,
      slideMorph: 0,
      alpha: fadeIn ? 0.02 : targetAlpha,
      targetAlpha,
      wobblePhase: Math.random() * Math.PI * 2,
      skewX: (Math.random() - 0.5) * 0.26,
      topFullness: 0.78 + Math.random() * 0.28,
      bottomBulge: 0.88 + Math.random() * 0.24,
      lobeWidth: 0.92 + Math.random() * 0.2,
      angle: gravAngle,
      trail: [],
    };
  }

  private seedWeather(): void {
    this.weatherDrops = [];
    this.crystalFlakes = [];
    this.glassDrops = [];
    this.microMist = [];
    this.fogBanks = [];
    this.clouds = [];

    if (this.isWetGlassWeather()) {
      const isHeavy = this.weather === "heavy_rain" || this.weather === "thunder";
      const isDrizzle = this.weather === "drizzle";
      const isFreezing = this.weather === "freezing_rain";
      const intensity: "light" | "normal" | "heavy" = isHeavy
        ? "heavy"
        : isDrizzle
          ? "light"
          : "normal";

      const count = isHeavy ? 185 : isDrizzle ? 105 : isFreezing ? 115 : 72;
      this.weatherDrops = Array.from({ length: count }, () => {
        const depth = 0.42 + Math.random() * 0.88;
        const isIce = isFreezing && Math.random() < 0.42;
        return {
          x: Math.random() * (this.width + 180),
          y: Math.random() * this.height,
          len: (isDrizzle ? 6 + Math.random() * 8 : isHeavy ? 18 + Math.random() * 28 : 12 + Math.random() * 18) * depth,
          r: (isDrizzle ? 0.5 + Math.random() * 0.35 : isHeavy ? 0.95 + Math.random() * 0.95 : 0.72 + Math.random() * 0.75) * depth,
          vx: (isHeavy ? -155 : isDrizzle ? -24 : -55) * depth,
          vy: (isHeavy ? 820 : isDrizzle ? 270 : isFreezing ? 610 : 510) * depth,
          alpha: (isDrizzle ? 0.13 + Math.random() * 0.16 : isHeavy ? 0.24 + Math.random() * 0.34 : 0.16 + Math.random() * 0.24) * depth,
          phase: Math.random() * Math.PI * 2,
          depth,
          isIce,
        };
      });

      const glassCount = isHeavy ? 72 : isDrizzle ? 28 : 34;
      this.glassDrops = Array.from({ length: glassCount }, () =>
        this.createGlassDrop(true, intensity)
      );

      const mistCount = isHeavy ? 115 : isDrizzle ? 130 : 56;
      this.microMist = Array.from({ length: mistCount }, () => ({
        x: Math.random() * this.width,
        y: Math.random() * this.height,
        r: 0.7 + Math.random() * 1.4,
        alpha: 0.18 + Math.random() * 0.26,
      }));

      // Drizzle gets soft low mist banks for cohesive realism
      if (isDrizzle) {
        this.fogBanks = [
          this.createVolumetricFogBank(0.28, false),
          this.createVolumetricFogBank(0.62, false),
          this.createVolumetricFogBank(0.84, true),
        ];
      }

      // Freezing rain gets fast small translucent icy crystals mixed in!
      if (isFreezing) {
        this.crystalFlakes = Array.from({ length: 12 }, () => ({
          x: Math.random() * this.width,
          y: Math.random() * this.height,
          size: 11 + Math.random() * 10,
          vx: -38 - Math.random() * 24,
          vy: 90 + Math.random() * 70,
          rot: Math.random() * Math.PI * 2,
          vrot: (Math.random() - 0.5) * 2.4,
          alpha: 0.34 + Math.random() * 0.28,
          phase: Math.random() * Math.PI * 2,
          variant: 1,
        }));
      }

      this.clouds = isHeavy
        ? [
            this.createCloud(16, this.height * 0.12, 1.3),
            this.createCloud(38, this.height * 0.2, 1.2),
            this.createCloud(10, this.height * 0.16, 1.4),
            this.createCloud(55, this.height * 0.26, 1.05),
            this.createCloud(26, this.height * 0.22, 1.15),
          ]
        : [
            this.createCloud(22, this.height * 0.14, 1.15),
            this.createCloud(50, this.height * 0.22, 1.0),
            this.createCloud(18, this.height * 0.18, 1.25),
          ];
    } else if (this.weather === "snow" || this.weather === "heavy_snow") {
      const isHeavy = this.weather === "heavy_snow";
      const count = isHeavy ? 195 : 68;
      this.weatherDrops = Array.from({ length: count }, () => {
        const depth = 0.38 + Math.random() * 0.95;
        return {
          x: Math.random() * this.width,
          y: Math.random() * this.height,
          len: 0,
          r: (isHeavy ? 1.8 + Math.random() * 5.0 : 1.4 + Math.random() * 3.6) * depth,
          vx: (isHeavy ? -65 - Math.random() * 55 : (Math.random() - 0.5) * 18) * depth,
          vy: (isHeavy ? 60 + Math.random() * 74 : 24 + Math.random() * 38) * depth,
          alpha: (isHeavy ? 0.45 + Math.random() * 0.48 : 0.34 + Math.random() * 0.5) * Math.min(1, depth + 0.12),
          phase: Math.random() * Math.PI * 2,
          depth,
        };
      });

      const crystalCount = isHeavy ? 36 : 16;
      this.crystalFlakes = Array.from({ length: crystalCount }, () => ({
        x: Math.random() * this.width,
        y: Math.random() * this.height,
        size: isHeavy ? 16 + Math.random() * 20 : 15 + Math.random() * 17,
        vx: isHeavy ? -42 - Math.random() * 44 : (Math.random() - 0.5) * 14,
        vy: isHeavy ? 48 + Math.random() * 52 : 24 + Math.random() * 30,
        rot: Math.random() * Math.PI * 2,
        vrot: (Math.random() - 0.5) * (isHeavy ? 1.5 : 0.85),
        alpha: isHeavy ? 0.55 + Math.random() * 0.38 : 0.48 + Math.random() * 0.38,
        phase: Math.random() * Math.PI * 2,
        variant: Math.floor(Math.random() * 3),
      }));
    } else if (this.weather === "fog") {
      this.fogBanks = [
        this.createVolumetricFogBank(0.16, false),
        this.createVolumetricFogBank(0.3, false),
        this.createVolumetricFogBank(0.46, false),
        this.createVolumetricFogBank(0.62, false),
        this.createVolumetricFogBank(0.78, false),
        this.createVolumetricFogBank(0.36, true),
        this.createVolumetricFogBank(0.72, true),
        this.createVolumetricFogBank(0.9, true),
      ];
      // Subtle dew condensation film on outer glass in thick fog
      this.microMist = Array.from({ length: 75 }, () => ({
        x: Math.random() * this.width,
        y: Math.random() * this.height,
        r: 0.65 + Math.random() * 1.15,
        alpha: 0.12 + Math.random() * 0.16,
      }));
    } else if (this.weather === "partly_cloudy") {
      this.clouds = [
        this.createCloud(26, this.height * 0.16, 1.0),
        this.createCloud(74, this.height * 0.28, 0.9),
        this.createCloud(40, this.height * 0.22, 1.1),
      ];
      this.weatherDrops = Array.from({ length: 14 }, () => ({
        x: Math.random() * this.width,
        y: Math.random() * this.height * 0.85,
        len: 0,
        r: 2 + Math.random() * 4.5,
        vx: (Math.random() - 0.5) * 8,
        vy: -5 - Math.random() * 9,
        alpha: 0.18 + Math.random() * 0.26,
        phase: Math.random() * Math.PI * 2,
        depth: 1,
      }));
    } else if (this.weather === "cloudy") {
      this.clouds = [
        this.createCloud(20, this.height * 0.16, 1.15),
        this.createCloud(50, this.height * 0.26, 0.95),
        this.createCloud(110, this.height * 0.36, 1.25),
        this.createCloud(75, this.height * 0.3, 0.85),
        this.createCloud(160, this.height * 0.46, 1.05),
        this.createCloud(30, this.height * 0.2, 1.35),
      ];
    } else if (this.weather === "clear") {
      this.weatherDrops = Array.from({ length: 24 }, () => ({
        x: Math.random() * this.width,
        y: Math.random() * this.height * 0.85,
        len: 0,
        r: 2 + Math.random() * 5,
        vx: (Math.random() - 0.5) * 9,
        vy: -6 - Math.random() * 11,
        alpha: 0.2 + Math.random() * 0.32,
        phase: Math.random() * Math.PI * 2,
        depth: 1,
      }));
    }
  }

  /**
   * Renders a photorealistic astronomical Moon with:
   * - Authentic lunar maria & subtle cratering + limb darkening
   * - Soft-feathered penumbra terminator
   * - Northern Hemisphere (Japan ~35°N) authentic parallactic crescent tilt
   */
  private renderMoonTexture(phase: number): void {
    const size = this.moonCanvas.width;
    const cx = size / 2;
    const cy = size / 2;
    const r = size * 0.4;
    const ctx = this.moonCtx;

    ctx.clearRect(0, 0, size, size);

    // Authentic Japan (Northern Hemisphere) lunar tilt:
    // Waxing crescent hangs tilted slightly clockwise (right-lower lit); waning tilts counter-clockwise
    const waxing = phase < 0.5;
    const tiltRad = waxing ? 0.34 : -0.32;

    ctx.save();
    ctx.translate(cx, cy);
    ctx.rotate(tiltRad);
    ctx.translate(-cx, -cy);

    ctx.save();
    ctx.beginPath();
    ctx.arc(cx, cy, r, 0, Math.PI * 2);
    ctx.clip();

    // 1. Base illuminated lunar photosphere with subtle limb darkening
    const discGrad = ctx.createRadialGradient(cx - r * 0.14, cy - r * 0.14, r * 0.08, cx, cy, r);
    discGrad.addColorStop(0, "#fffef6");
    discGrad.addColorStop(0.58, "#f3ebd4");
    discGrad.addColorStop(0.86, "#d9ceb4");
    discGrad.addColorStop(1, "#b4a88e");
    ctx.fillStyle = discGrad;
    ctx.fillRect(cx - r, cy - r, r * 2, r * 2);

    // 2. Authentic lunar maria (Imbrium, Serenitatis, Tranquillitatis, Procellarum, Crisium)
    const maria = [
      { ox: -0.26, oy: -0.24, rx: 0.3, ry: 0.25, a: 0.19 }, // Mare Imbrium
      { ox: -0.44, oy: 0.04, rx: 0.26, ry: 0.34, a: 0.16 }, // Oceanus Procellarum
      { ox: 0.14, oy: -0.26, rx: 0.2, ry: 0.18, a: 0.18 }, // Mare Serenitatis
      { ox: 0.28, oy: -0.02, rx: 0.22, ry: 0.2, a: 0.17 }, // Mare Tranquillitatis
      { ox: 0.48, oy: -0.18, rx: 0.12, ry: 0.1, a: 0.2 }, // Mare Crisium
      { ox: -0.14, oy: 0.24, rx: 0.22, ry: 0.18, a: 0.14 }, // Mare Nubium
      { ox: 0.22, oy: 0.22, rx: 0.16, ry: 0.14, a: 0.14 }, // Mare Fecunditatis
    ];
    for (const m of maria) {
      const mx = cx + m.ox * r;
      const my = cy + m.oy * r;
      const mg = ctx.createRadialGradient(mx, my, 2, mx, my, Math.max(m.rx, m.ry) * r);
      mg.addColorStop(0, `rgba(88, 96, 114, ${m.a})`);
      mg.addColorStop(0.65, `rgba(98, 106, 124, ${(m.a * 0.55).toFixed(3)})`);
      mg.addColorStop(1, "rgba(98, 106, 124, 0)");
      ctx.fillStyle = mg;
      ctx.beginPath();
      ctx.ellipse(mx, my, m.rx * r, m.ry * r, 0.2, 0, Math.PI * 2);
      ctx.fill();
    }

    // Subtle Tycho bright ray crater in southern highlands
    const tychoX = cx - 0.12 * r;
    const tychoY = cy + 0.58 * r;
    const tg = ctx.createRadialGradient(tychoX, tychoY, 1, tychoX, tychoY, r * 0.22);
    tg.addColorStop(0, "rgba(255, 255, 248, 0.28)");
    tg.addColorStop(1, "rgba(255, 255, 248, 0)");
    ctx.fillStyle = tg;
    ctx.beginPath();
    ctx.arc(tychoX, tychoY, r * 0.22, 0, Math.PI * 2);
    ctx.fill();

    // 3. Soft-feathered terminator shadow mask rendered on helper canvas
    const mctx = this.moonMaskCtx;
    mctx.clearRect(0, 0, size, size);
    const k = Math.cos(phase * Math.PI * 2);
    const termRx = Math.abs(k) * r;

    mctx.save();
    mctx.filter = "blur(3.2px)";
    mctx.fillStyle = "rgba(0, 0, 0, 0.93)"; // keeps faint realistic earthshine
    mctx.beginPath();
    if (waxing) {
      // Right side lit -> shadow on left half
      mctx.arc(cx, cy, r + 4, Math.PI * 0.5, Math.PI * 1.5, false);
      if (k > 0) {
        mctx.ellipse(cx, cy, termRx, r + 4, 0, -Math.PI * 0.5, Math.PI * 0.5, false);
      } else {
        mctx.ellipse(cx, cy, termRx, r + 4, 0, -Math.PI * 0.5, Math.PI * 0.5, true);
      }
    } else {
      // Left side lit -> shadow on right half
      mctx.arc(cx, cy, r + 4, -Math.PI * 0.5, Math.PI * 0.5, false);
      if (k > 0) {
        mctx.ellipse(cx, cy, termRx, r + 4, 0, Math.PI * 0.5, -Math.PI * 0.5, false);
      } else {
        mctx.ellipse(cx, cy, termRx, r + 4, 0, Math.PI * 0.5, -Math.PI * 0.5, true);
      }
    }
    mctx.closePath();
    mctx.fill();
    mctx.restore();

    ctx.globalCompositeOperation = "destination-out";
    ctx.drawImage(this.moonMaskCanvas, 0, 0);

    // Subtle bluish earthshine sheen on the unlit lunar disc
    ctx.globalCompositeOperation = "destination-over";
    const earthshine = ctx.createRadialGradient(cx, cy, r * 0.1, cx, cy, r);
    earthshine.addColorStop(0, "rgba(148, 175, 220, 0.12)");
    earthshine.addColorStop(1, "rgba(100, 125, 170, 0.05)");
    ctx.fillStyle = earthshine;
    ctx.fillRect(cx - r, cy - r, r * 2, r * 2);

    ctx.restore();
    ctx.restore();
  }

  private drawNightSkyMoon(ctx: CanvasRenderingContext2D, t: number): void {
    const phase = getMoonPhase(new Date());
    if (Math.abs(phase - this.cachedMoonPhase) > 0.002) {
      this.cachedMoonPhase = phase;
      this.renderMoonTexture(phase);
    }

    const starVis = this.isWetGlassWeather()
      ? 0.12
      : this.weather === "heavy_snow" || this.weather === "fog"
        ? 0.16
        : this.weather === "cloudy"
          ? 0.35
          : this.weather === "partly_cloudy"
            ? 0.72
            : 0.92;

    for (const s of this.nightStars) {
      const tw = 0.35 + 0.65 * (0.5 + 0.5 * Math.sin(t * 1.9 + s.phase));
      ctx.fillStyle = `rgba(241, 245, 255, ${(s.alpha * tw * starVis).toFixed(3)})`;
      ctx.beginPath();
      ctx.arc(s.x, s.y, s.r, 0, Math.PI * 2);
      ctx.fill();
    }

    const moonX = this.width * this.moonNormX;
    const moonY = Math.max(44, this.height * this.moonNormY);
    const moonDrawSize = Math.min(96, Math.max(68, this.width * 0.2));
    const cloudVeil = this.isWetGlassWeather()
      ? 0.24
      : this.weather === "heavy_snow" || this.weather === "fog"
        ? 0.3
        : this.weather === "cloudy"
          ? 0.62
          : this.weather === "partly_cloudy"
            ? 0.88
            : 1.0;

    const illum = 0.5 * (1 - Math.cos(phase * Math.PI * 2));
    const haloR = moonDrawSize * (1.2 + illum * 0.8);
    const halo = ctx.createRadialGradient(moonX, moonY, moonDrawSize * 0.2, moonX, moonY, haloR);
    halo.addColorStop(0, `rgba(254, 249, 224, ${(0.22 * illum * cloudVeil).toFixed(3)})`);
    halo.addColorStop(0.5, `rgba(186, 206, 255, ${(0.09 * illum * cloudVeil).toFixed(3)})`);
    halo.addColorStop(1, "rgba(186, 206, 255, 0)");
    ctx.fillStyle = halo;
    ctx.beginPath();
    ctx.arc(moonX, moonY, haloR, 0, Math.PI * 2);
    ctx.fill();

    ctx.save();
    ctx.globalAlpha = cloudVeil;
    ctx.drawImage(
      this.moonCanvas,
      moonX - moonDrawSize / 2,
      moonY - moonDrawSize / 2,
      moonDrawSize,
      moonDrawSize
    );
    ctx.restore();
  }

  private drawOffscreenSunbeams(ctx: CanvasRenderingContext2D, t: number, intensity = 1): void {
    const sunX = this.width * 1.26;
    const sunY = -this.height * 0.2;
    const glowRadius = Math.hypot(this.width, this.height) * 0.95;

    const wash = ctx.createRadialGradient(sunX, sunY, 40, sunX, sunY, glowRadius);
    wash.addColorStop(0, `rgba(255, 252, 232, ${(0.34 * intensity).toFixed(3)})`);
    wash.addColorStop(0.45, `rgba(254, 240, 138, ${(0.11 * intensity).toFixed(3)})`);
    wash.addColorStop(1, "rgba(255, 255, 255, 0)");
    ctx.fillStyle = wash;
    ctx.fillRect(0, 0, this.width, this.height);

    ctx.save();
    ctx.translate(sunX, sunY);
    for (let i = 0; i < 4; i++) {
      const angle = 2.28 + i * 0.14 + Math.sin(t * 0.25 + i * 1.3) * 0.018;
      const beamLen = glowRadius * 1.05;
      ctx.save();
      ctx.rotate(angle);
      const rg = ctx.createLinearGradient(0, 0, beamLen, 0);
      rg.addColorStop(0, "rgba(255, 251, 224, 0)");
      rg.addColorStop(0.28, `rgba(255, 251, 224, ${(0.1 * intensity).toFixed(3)})`);
      rg.addColorStop(0.65, `rgba(255, 251, 224, ${(0.05 * intensity).toFixed(3)})`);
      rg.addColorStop(1, "rgba(255, 251, 224, 0)");
      ctx.fillStyle = rg;
      ctx.beginPath();
      ctx.moveTo(0, -28);
      ctx.lineTo(beamLen, -110);
      ctx.lineTo(beamLen, 110);
      ctx.lineTo(0, 28);
      ctx.closePath();
      ctx.fill();
      ctx.restore();
    }
    ctx.restore();
  }

  private drawRealisticClouds(ctx: CanvasRenderingContext2D, dt: number): void {
    const isStorm = this.isWetGlassWeather();
    for (const cloud of this.clouds) {
      cloud.x += cloud.vx * dt;
      if (cloud.x - 220 * cloud.scale > this.width) {
        cloud.x = -220 * cloud.scale;
      }

      ctx.save();
      ctx.translate(cloud.x, cloud.y);
      ctx.scale(cloud.scale, cloud.scale);

      for (const p of cloud.puffs) {
        const g = ctx.createRadialGradient(
          p.ox - p.r * 0.22,
          p.oy - p.r * 0.3,
          p.r * 0.12,
          p.ox,
          p.oy + p.r * 0.14,
          p.r
        );

        if (this.isDay) {
          if (isStorm) {
            g.addColorStop(0, `rgba(203, 213, 225, ${(cloud.alpha * 0.92).toFixed(3)})`);
            g.addColorStop(0.55, `rgba(100, 116, 139, ${(cloud.alpha * 0.76).toFixed(3)})`);
            g.addColorStop(1, "rgba(71, 85, 105, 0)");
          } else {
            g.addColorStop(0, `rgba(255, 255, 255, ${(cloud.alpha * 1.15).toFixed(3)})`);
            g.addColorStop(0.55, `rgba(226, 232, 240, ${(cloud.alpha * 0.78).toFixed(3)})`);
            g.addColorStop(1, "rgba(203, 213, 225, 0)");
          }
        } else {
          if (isStorm) {
            g.addColorStop(0, `rgba(71, 85, 105, ${(cloud.alpha * 0.88).toFixed(3)})`);
            g.addColorStop(0.55, `rgba(30, 41, 59, ${(cloud.alpha * 0.75).toFixed(3)})`);
            g.addColorStop(1, "rgba(15, 23, 42, 0)");
          } else {
            g.addColorStop(0, `rgba(148, 163, 184, ${(cloud.alpha * 0.62).toFixed(3)})`);
            g.addColorStop(0.55, `rgba(51, 65, 85, ${(cloud.alpha * 0.54).toFixed(3)})`);
            g.addColorStop(1, "rgba(15, 23, 42, 0)");
          }
        }

        ctx.fillStyle = g;
        ctx.beginPath();
        ctx.arc(p.ox, p.oy, p.r, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.restore();
    }
  }

  /**
   * Continuous smooth organic raindrop path in local coordinates (origin = drop center, +Y = gravity).
   * Interpolates smoothly between resting/flat spherical bead (gravityDroop -> 0) and drooping/sliding drop.
   */
  private traceOrganicDropPath(
    ctx: CanvasRenderingContext2D,
    d: GlassDrop,
    rx: number,
    ry: number,
    gravityDroop = 1,
    offsetX = 0,
    offsetY = 0
  ): void {
    const x = offsetX;
    const y = offsetY;
    const m = d.slideMorph; // 0..1 smooth easing
    const g = Math.max(0, Math.min(1, gravityDroop));

    const topFull = 1 - g + g * d.topFullness;
    const botFull = 1 - g + g * d.bottomBulge;
    const topH = ry * (0.96 * topFull + m * 0.24);
    const botH = ry * ((0.96 + 0.1 * g) * botFull + m * 0.18);
    const sideW = rx * d.lobeWidth;
    const upperCtrlX = sideW * ((0.64 + 0.22 * g) * topFull - m * 0.24);
    // Smooth obtuse transition from sides into a gently drooping, hanging bottom belly
    const widestY = botH * (0.08 * g + m * 0.16);
    const sideAnchorY = botH * (0.44 + 0.08 * g + m * 0.06);
    const botCtrlX = sideW * (0.52 - 0.06 * g - m * 0.08);
    const botCtrlY = botH * (1.02 + 0.1 * g + m * 0.12);

    // Keep upper tip anchored squarely on the wet trail as the drop slides (zero wobble off-track)
    const asym = d.skewX * rx * (1 - m) * (0.4 + 0.6 * g);
    const rightScale = 1 + d.skewX * 0.32 * (1 - m * 0.5);
    const leftScale = 1 - d.skewX * 0.32 * (1 - m * 0.5);

    ctx.beginPath();
    ctx.moveTo(x + asym, y - topH);
    ctx.bezierCurveTo(
      x + upperCtrlX * rightScale,
      y - topH * (0.84 - m * 0.28),
      x + sideW * (1.02 + m * 0.03) * rightScale,
      y + widestY,
      x + sideW * (0.84 - m * 0.04) * rightScale,
      y + sideAnchorY
    );
    ctx.bezierCurveTo(
      x + botCtrlX * rightScale,
      y + botCtrlY,
      x - botCtrlX * leftScale,
      y + botCtrlY,
      x - sideW * (0.84 - m * 0.04) * leftScale,
      y + sideAnchorY
    );
    ctx.bezierCurveTo(
      x - sideW * (1.02 + m * 0.03) * leftScale,
      y + widestY,
      x - upperCtrlX * leftScale,
      y - topH * (0.84 - m * 0.28),
      x + asym,
      y - topH
    );
    ctx.closePath();
  }

  private drawForegroundGlassRaindrops(ctx: CanvasRenderingContext2D, dt: number, t: number): void {
    const isHeavy = this.weather === "heavy_rain" || this.weather === "thunder";
    const isFreezing = this.weather === "freezing_rain";
    const intensity: "light" | "normal" | "heavy" = isHeavy
      ? "heavy"
      : this.weather === "drizzle"
        ? "light"
        : "normal";

    // Smoothly filter target gravity vector with gentle damping to absorb hand tremor
    const gravSmooth = Math.min(1, dt * 4.2);
    const deadGx = Math.abs(this.targetGravityX) < 0.06 ? 0 : this.targetGravityX;
    this.gravityX += (deadGx - this.gravityX) * gravSmooth;
    this.gravityY += (this.targetGravityY - this.gravityY) * gravSmooth;

    const gMag = Math.hypot(this.gravityX, this.gravityY);
    if (gMag > 0.12) {
      this.lastGravDirX = this.gravityX / gMag;
      this.lastGravDirY = this.gravityY / gMag;
    }
    const dirX = this.lastGravDirX;
    const dirY = this.lastGravDirY;
    const gravAngle = Math.atan2(dirY, dirX) - Math.PI / 2;
    // In-plane pull factor: 0 when lying flat, ~1 when held upright
    const gPull = Math.min(1.15, Math.max(0, (gMag - 0.16) / 0.84));
    const gravityDroop = Math.min(1, gMag * 1.08);

    // 1. Fine outer-glass condensation micro-beads
    for (const m of this.microMist) {
      ctx.fillStyle = this.isDay
        ? `rgba(215, 230, 245, ${(m.alpha * 0.8).toFixed(3)})`
        : `rgba(175, 205, 240, ${(m.alpha * 0.65).toFixed(3)})`;
      ctx.beginPath();
      ctx.arc(m.x, m.y, m.r, 0, Math.PI * 2);
      ctx.fill();
    }

    const avatarCanvas = this.getAvatarCanvas();
    const avatarRect =
      avatarCanvas && avatarCanvas.width > 0 && avatarCanvas.height > 0
        ? avatarCanvas.getBoundingClientRect()
        : null;

    // 2a. Physics update for all glass raindrops (2D tilt gravity, mass-proportional flow & smooth morph)
    for (const d of this.glassDrops) {
      if (d.alpha < d.targetAlpha) {
        d.alpha = Math.min(d.targetAlpha, d.alpha + dt * 1.4);
      }

      // Smoothly orient drop toward current gravity direction (shortest angular path, calm surface-tension feel)
      let angDiff = gravAngle - d.angle;
      while (angDiff > Math.PI) angDiff -= Math.PI * 2;
      while (angDiff < -Math.PI) angDiff += Math.PI * 2;
      const rotSpeed = d.isSliding ? 4.2 : 1.8;
      d.angle += angDiff * Math.min(1, dt * rotSpeed * Math.max(0.2, gravityDroop));

      if (gPull > 0.08) {
        d.slideTimer -= dt * (0.4 + 0.6 * gPull);
      }
      if (d.slideTimer <= 0 && !d.isSliding && d.r >= 4.0 && gPull > 0.12) {
        d.isSliding = true;
        d.vy = ((isHeavy ? 12 : 8) + Math.random() * 10) * Math.max(0.4, gPull);
      }

      const targetMorph = d.isSliding ? Math.min(1, (d.vy / 85) * Math.max(0.2, gravityDroop)) : 0;
      d.slideMorph += (targetMorph - d.slideMorph) * Math.min(1, dt * 3.0);

      if (d.isSliding) {
        if (gPull <= 0.05) {
          // Device is nearly flat: surface tension brakes the drop gently to a stop
          d.vy = Math.max(0, d.vy - 95 * dt);
          if (d.vy < 1.5) {
            d.vy = 0;
            d.isSliding = false;
            d.slideTimer = 1.2 + Math.random() * 3.5;
          }
        } else {
          const slipPulse = 0.74 + 0.4 * (0.5 + 0.5 * Math.sin(t * 3.6 + d.wobblePhase));
          // Heavier/merged drops accelerate faster and reach higher terminal speed!
          const massFactor = Math.max(0, d.r - 4.0);
          const maxVy = ((isHeavy ? 125 : 86) + massFactor * 18) * gPull;
          const accel = ((isHeavy ? 24 : 15) + massFactor * 5.2) * gPull;
          if (d.vy < maxVy) {
            d.vy = Math.min(maxVy, d.vy + accel * dt);
          } else {
            d.vy = Math.max(maxVy, d.vy - 60 * dt);
          }
          d.x += dirX * d.vy * slipPulse * dt;
          d.y += dirY * d.vy * slipPulse * dt;

          if (d.slideMorph > 0.35 && Math.random() < dt * 10 && d.trail.length < 16) {
            d.trail.push({
              x: d.x - dirX * d.r * 1.05,
              y: d.y - dirY * d.r * 1.05,
              r: 0.8 + Math.random() * 1.15,
            });
          }
        }

        if (
          d.x < -36 ||
          d.x > this.width + 36 ||
          d.y < -36 ||
          d.y > this.height + 36
        ) {
          Object.assign(d, this.createGlassDrop(false, intensity, true));
        }
      }
    }

    // 2b. Area-conserving raindrop coalescence: overlapping drops merge, grow, and roll faster!
    const drops = this.glassDrops;
    for (let i = 0; i < drops.length; i++) {
      const a = drops[i];
      if (a.alpha < 0.2 || a.x < 0 || a.x > this.width || a.y < 0 || a.y > this.height) continue;
      for (let j = i + 1; j < drops.length; j++) {
        const b = drops[j];
        if (b.alpha < 0.2 || b.x < 0 || b.x > this.width || b.y < 0 || b.y > this.height) continue;
        // At least one drop should be moving or newly overlapping
        if (!a.isSliding && !b.isSliding) continue;

        const dx = b.x - a.x;
        const dy = b.y - a.y;
        const touchDist = (a.r + b.r) * 0.92;
        if (dx * dx + dy * dy < touchDist * touchDist) {
          // Larger (or sliding) drop absorbs the other
          const aWins = a.r >= b.r;
          const keeper = aWins ? a : b;
          const victim = aWins ? b : a;

          const areaK = keeper.r * keeper.r;
          const areaV = victim.r * victim.r;
          const totalArea = areaK + areaV;

          keeper.x = (keeper.x * areaK + victim.x * areaV) / totalArea;
          keeper.y = (keeper.y * areaK + victim.y * areaV) / totalArea;
          keeper.r = Math.min(13.8, Math.sqrt(totalArea));
          keeper.targetAlpha = Math.min(0.96, Math.max(keeper.targetAlpha, victim.targetAlpha) + 0.05);
          keeper.alpha = Math.max(keeper.alpha, keeper.targetAlpha);

          // Combined mass breaks surface tension and surges faster along gravity!
          if (gPull > 0.08) {
            keeper.isSliding = true;
            keeper.vy = Math.max(keeper.vy, victim.vy) + (18 + victim.r * 4.2) * Math.max(0.4, gPull);
          }

          // Respawn absorbed drop cleanly as a fresh landing drop elsewhere on the window
          Object.assign(victim, this.createGlassDrop(true, intensity, true));
        }
      }
    }

    // 2c. Render outer-glass raindrops with convex-lens refraction & optional chromatic rim
    for (const d of this.glassDrops) {
      if (d.x < -30 || d.x > this.width + 30 || d.y > this.height + 28 || d.y < -30) continue;

      for (const tb of d.trail) {
        ctx.fillStyle = `rgba(190, 214, 240, ${(d.alpha * 0.28).toFixed(3)})`;
        ctx.beginPath();
        ctx.arc(tb.x, tb.y, tb.r, 0, Math.PI * 2);
        ctx.fill();
      }

      const rx = d.r;
      const effectiveAspect = 1 + (d.aspect - 1) * gravityDroop;
      const ry = d.r * effectiveAspect;
      const boundH = ry * (1.06 + d.slideMorph * 0.28);
      const lensSpan = Math.max(rx, boundH) * 1.12;

      ctx.save();
      ctx.translate(d.x, d.y);
      ctx.rotate(d.angle);

      // A. Very subtle soft contact shadow so the clear water bead lifts gently off the glass
      ctx.fillStyle = `rgba(15, 23, 42, ${(d.alpha * 0.11).toFixed(3)})`;
      this.traceOrganicDropPath(ctx, d, rx * 1.03, ry * 1.03, gravityDroop, rx * 0.09, ry * 0.14);
      ctx.fill();

      // B. Clipped crystal-clear convex-lens droplet interior
      ctx.save();
      this.traceOrganicDropPath(ctx, d, rx, ry, gravityDroop);
      ctx.clip();

      // B1. True convex-lens refraction of the ACTUAL background (theme gradient / custom photo)
      if (this.width > 0 && this.height > 0) {
        const bgZoom = 1.42;
        const tScaleX = this.themeBgCanvas.width / this.width;
        const tScaleY = this.themeBgCanvas.height / this.height;
        const tSw = (lensSpan * 2 * tScaleX) / bgZoom;
        const tSh = (lensSpan * 2 * tScaleY) / bgZoom;
        const tSx = Math.max(0, Math.min(this.themeBgCanvas.width - tSw, d.x * tScaleX - tSw / 2));
        const tSy = Math.max(0, Math.min(this.themeBgCanvas.height - tSh, d.y * tScaleY - tSh / 2));

        ctx.save();
        ctx.rotate(-d.angle);
        ctx.scale(1, -1);
        ctx.globalAlpha = 0.92;
        try {
          ctx.drawImage(
            this.themeBgCanvas,
            tSx,
            tSy,
            Math.max(1, tSw),
            Math.max(1, tSh),
            -lensSpan,
            -lensSpan,
            lensSpan * 2,
            lensSpan * 2
          );
        } catch {
          // ignore edge clamp
        }

        // B1b. Also refract live sky elements (clouds, moon, stars, particles) from bgCanvas!
        const bScaleX = this.bgCanvas.width / this.width;
        const bScaleY = this.bgCanvas.height / this.height;
        const bSw = (lensSpan * 2 * bScaleX) / bgZoom;
        const bSh = (lensSpan * 2 * bScaleY) / bgZoom;
        const bSx = Math.max(0, Math.min(this.bgCanvas.width - bSw, d.x * bScaleX - bSw / 2));
        const bSy = Math.max(0, Math.min(this.bgCanvas.height - bSh, d.y * bScaleY - bSh / 2));
        try {
          ctx.drawImage(
            this.bgCanvas,
            bSx,
            bSy,
            Math.max(1, bSw),
            Math.max(1, bSh),
            -lensSpan,
            -lensSpan,
            lensSpan * 2,
            lensSpan * 2
          );
        } catch {
          // ignore edge clamp
        }
        ctx.restore();
      }

      // B2. Real convex-lens pixel magnification of the Live2D character underneath
      // Respect the bust-up curved brooch clip-path so hidden pixels below the brooch never appear!
      const stageEl = avatarCanvas?.closest(".avatar-stage") as HTMLElement | null;
      const isBroochClipped =
        stageEl &&
        (stageEl.dataset.bustFrame === "brooch" || stageEl.dataset.bustFrame === "curve");
      let insideVisibleAvatar = true;
      if (isBroochClipped && avatarRect && avatarRect.width > 0 && avatarRect.height > 0) {
        const nx = (d.x - avatarRect.left) / avatarRect.width;
        const ny = (d.y - avatarRect.top) / avatarRect.height;
        // Quadratic Bezier clip curve from (0.185, 0.85) -> ctrl(0.5, 1.1167) -> (0.815, 0.85)
        let maxNy = 0.85;
        if (nx > 0.185 && nx < 0.815) {
          const u = (nx - 0.185) / (0.815 - 0.185);
          maxNy = 0.85 + 2 * u * (1 - u) * (1.1167 - 0.85);
        }
        if (ny > maxNy - 0.01) {
          insideVisibleAvatar = false;
        }
      }

      if (
        insideVisibleAvatar &&
        avatarCanvas &&
        avatarRect &&
        avatarRect.width > 0 &&
        avatarRect.height > 0 &&
        d.r >= 3.0 &&
        d.x + lensSpan > avatarRect.left &&
        d.x - lensSpan < avatarRect.right &&
        d.y + lensSpan > avatarRect.top &&
        d.y - lensSpan < avatarRect.bottom
      ) {
        const zoom = 1.52;
        const scaleX = avatarCanvas.width / avatarRect.width;
        const scaleY = avatarCanvas.height / avatarRect.height;
        const sampleW = (lensSpan * 2 * scaleX) / zoom;
        const sampleH = (lensSpan * 2 * scaleY) / zoom;
        const sx = (d.x - avatarRect.left) * scaleX - sampleW / 2;
        const sy = (d.y - avatarRect.top) * scaleY - sampleH / 2;

        ctx.save();
        ctx.rotate(-d.angle);
        ctx.scale(1, -1);
        ctx.globalAlpha = 0.85;
        try {
          ctx.drawImage(
            avatarCanvas,
            sx,
            sy,
            sampleW,
            sampleH,
            -lensSpan,
            -lensSpan,
            lensSpan * 2,
            lensSpan * 2
          );
        } catch {
          // ignore edge clamp
        }
        ctx.restore();
      }

      // B3. Delicate bright caustic glow along the lower gravity-side inner arc
      const caustic = ctx.createRadialGradient(
        0,
        ry * 0.62,
        rx * 0.08,
        0,
        ry * 0.56,
        rx * 0.92
      );
      caustic.addColorStop(
        0,
        isFreezing
          ? `rgba(210, 240, 255, ${(d.alpha * 0.36).toFixed(3)})`
          : `rgba(255, 255, 255, ${(d.alpha * 0.28).toFixed(3)})`
      );
      caustic.addColorStop(1, "rgba(255, 255, 255, 0)");
      ctx.fillStyle = caustic;
      ctx.fillRect(-rx * 1.3, -boundH, rx * 2.6, boundH * 2);

      // B4. Feather-light upper meniscus hairline (no dark muddy blotch!)
      const topMeniscus = ctx.createLinearGradient(0, -boundH, 0, -boundH * 0.45);
      topMeniscus.addColorStop(0, `rgba(15, 23, 42, ${(d.alpha * 0.14).toFixed(3)})`);
      topMeniscus.addColorStop(1, "rgba(15, 23, 42, 0)");
      ctx.fillStyle = topMeniscus;
      ctx.fillRect(-rx * 1.3, -boundH, rx * 2.6, boundH * 0.6);

      ctx.restore();

      // C. Optional subtle spectral chromatic dispersion along refractive edge!
      if (this.rainChromaticEnabled && d.r >= 3.2) {
        ctx.save();
        ctx.lineWidth = 0.95;
        ctx.strokeStyle = `rgba(255, 118, 96, ${(d.alpha * 0.26).toFixed(3)})`;
        this.traceOrganicDropPath(ctx, d, rx * 0.99, ry * 0.99, gravityDroop, 0.75, 0.85);
        ctx.stroke();

        ctx.strokeStyle = `rgba(88, 198, 255, ${(d.alpha * 0.28).toFixed(3)})`;
        this.traceOrganicDropPath(ctx, d, rx * 0.99, ry * 0.99, gravityDroop, -0.75, -0.7);
        ctx.stroke();
        ctx.restore();
      }

      // D. Sheer luminous glass rim
      ctx.strokeStyle = isFreezing
        ? `rgba(210, 240, 255, ${(d.alpha * 0.34).toFixed(3)})`
        : this.isDay
          ? `rgba(255, 255, 255, ${(d.alpha * 0.34).toFixed(3)})`
          : `rgba(214, 234, 255, ${(d.alpha * 0.28).toFixed(3)})`;
      ctx.lineWidth = 0.75;
      this.traceOrganicDropPath(ctx, d, rx, ry, gravityDroop);
      ctx.stroke();

      ctx.restore();
    }
  }

  /**
   * Renders continuous, artifact-free volumetric fog using a seamless tileable fBm noise texture.
   */
  private drawVolumetricFog(
    bg: CanvasRenderingContext2D,
    fg: CanvasRenderingContext2D,
    _dt: number,
    t: number
  ): void {
    const isDrizzle = this.weather === "drizzle";
    const baseAlpha = isDrizzle ? 0.14 : this.isDay ? 0.34 : 0.24;

    const drawScrollingSheet = (
      ctx: CanvasRenderingContext2D,
      tileW: number,
      tileH: number,
      speedX: number,
      offsetY: number,
      alpha: number
    ) => {
      const shiftX = ((t * speedX) % tileW + tileW) % tileW;
      ctx.save();
      ctx.globalAlpha = alpha;
      for (let x = -tileW + shiftX; x < this.width + tileW; x += tileW) {
        for (let y = offsetY; y < this.height + tileH; y += tileH) {
          ctx.drawImage(this.fogTexture, x, y, tileW, tileH);
        }
      }
      ctx.restore();
    };

    // Layer 1: Broad slow-moving distant mist sheet behind character
    drawScrollingSheet(
      bg,
      Math.max(460, this.width * 1.25),
      Math.max(380, this.height * 0.56),
      12,
      -40,
      baseAlpha
    );

    // Layer 2: Finer counter-drifting mid-distance mist sheet behind character
    drawScrollingSheet(
      bg,
      Math.max(360, this.width * 0.92),
      Math.max(300, this.height * 0.44),
      -8.5,
      this.height * 0.12,
      baseAlpha * 0.72
    );

    // Layer 3: Whisper-soft foreground atmospheric depth veil (concentrated softly near lower half)
    if (!isDrizzle) {
      fg.save();
      const fgStartY = this.height * 0.46;
      fg.beginPath();
      fg.rect(0, fgStartY, this.width, this.height - fgStartY);
      fg.clip();
      drawScrollingSheet(
        fg,
        Math.max(420, this.width * 1.1),
        Math.max(320, this.height * 0.48),
        16,
        fgStartY - 30,
        baseAlpha * 0.36
      );
      fg.restore();

      // Gentle uniform atmospheric depth wash (keeps seamless softness)
      const veil = bg.createLinearGradient(0, 0, 0, this.height);
      const rgb = this.isDay ? "236, 242, 248" : "130, 152, 178";
      veil.addColorStop(0, `rgba(${rgb}, ${(baseAlpha * 0.45).toFixed(3)})`);
      veil.addColorStop(0.55, `rgba(${rgb}, ${(baseAlpha * 0.32).toFixed(3)})`);
      veil.addColorStop(1, `rgba(${rgb}, ${(baseAlpha * 0.65).toFixed(3)})`);
      bg.fillStyle = veil;
      bg.fillRect(0, 0, this.width, this.height);
    }
  }

  private drawTemperatureOverlay(
    bg: CanvasRenderingContext2D,
    fg: CanvasRenderingContext2D,
    t: number
  ): void {
    if (this.tempEffect === "off" || this.tempEffect === "mild") return;

    if (this.tempEffect === "freezing") {
      // Crisp icy edge glow + ultra-fine hairline window frost in all 4 corners
      const v = fg.createRadialGradient(
        this.width * 0.5,
        this.height * 0.5,
        Math.min(this.width, this.height) * 0.36,
        this.width * 0.5,
        this.height * 0.5,
        Math.hypot(this.width, this.height) * 0.6
      );
      v.addColorStop(0, "rgba(186, 230, 253, 0)");
      v.addColorStop(1, "rgba(186, 230, 253, 0.2)");
      fg.fillStyle = v;
      fg.fillRect(0, 0, this.width, this.height);

      const s = Math.min(230, Math.max(150, this.width * 0.48));
      const shimmer = 0.82 + 0.1 * Math.sin(t * 0.9);
      fg.save();
      fg.globalAlpha = shimmer;
      fg.drawImage(this.frostCornerSprite, 0, 0, s, s);
      fg.save();
      fg.translate(this.width, 0);
      fg.scale(-1, 1);
      fg.drawImage(this.frostCornerSprite, 0, 0, s, s);
      fg.restore();
      fg.save();
      fg.translate(0, this.height);
      fg.scale(1, -1);
      fg.drawImage(this.frostCornerSprite, 0, 0, s, s);
      fg.restore();
      fg.save();
      fg.translate(this.width, this.height);
      fg.scale(-1, -1);
      fg.drawImage(this.frostCornerSprite, 0, 0, s, s);
      fg.restore();
      fg.restore();
      return;
    }

    if (this.tempEffect === "cold") {
      const pulse = 0.16 + 0.05 * Math.sin(t * 0.8);
      const v = fg.createRadialGradient(
        this.width * 0.5,
        this.height * 0.5,
        Math.min(this.width, this.height) * 0.3,
        this.width * 0.5,
        this.height * 0.5,
        Math.hypot(this.width, this.height) * 0.62
      );
      v.addColorStop(0, "rgba(226, 240, 255, 0)");
      v.addColorStop(0.7, `rgba(203, 224, 245, ${(pulse * 0.55).toFixed(3)})`);
      v.addColorStop(1, `rgba(226, 240, 255, ${pulse.toFixed(3)})`);
      fg.fillStyle = v;
      fg.fillRect(0, 0, this.width, this.height);
      return;
    }

    if (this.tempEffect === "warm") {
      const g = bg.createRadialGradient(
        this.width * 0.72,
        this.height * 0.18,
        10,
        this.width * 0.72,
        this.height * 0.18,
        this.height * 0.82
      );
      g.addColorStop(0, "rgba(254, 215, 170, 0.2)");
      g.addColorStop(0.55, "rgba(251, 146, 60, 0.07)");
      g.addColorStop(1, "rgba(251, 146, 60, 0)");
      bg.fillStyle = g;
      bg.fillRect(0, 0, this.width, this.height);
      return;
    }

    if (this.tempEffect === "hot") {
      // Intense warm solar luminance wash in the upper sky
      const topHeat = bg.createLinearGradient(0, 0, 0, this.height * 0.48);
      topHeat.addColorStop(0, "rgba(251, 146, 60, 0.22)");
      topHeat.addColorStop(0.6, "rgba(253, 186, 116, 0.08)");
      topHeat.addColorStop(1, "rgba(251, 146, 60, 0)");
      bg.fillStyle = topHeat;
      bg.fillRect(0, 0, this.width, this.height * 0.48);

      // Real optical refractive heat-haze distortion (陽炎) rendered on bgCanvas (BEHIND character!)
      // Keeps character 100% opaque and strictly respects the bust-up brooch clip!
      if (this.width > 0 && this.height > 0) {
        const hazeTop = Math.floor(this.height * 0.54);
        const hazeH = this.height - hazeTop;
        const stripH = 4;
        const tScaleY = this.themeBgCanvas.height / this.height;

        bg.save();
        for (let y = hazeTop; y < this.height; y += stripH) {
          const depth = (y - hazeTop) / hazeH; // 0 at top of haze -> 1 at bottom
          const strength = depth * depth;
          const dx =
            (Math.sin(y * 0.068 + t * 5.8) * 4.5 + Math.sin(y * 0.15 - t * 4.1) * 1.9) * strength;
          const dy = Math.cos(y * 0.09 + t * 4.9) * 1.8 * strength;
          const alpha = Math.min(0.95, depth * 1.05);

          bg.globalAlpha = alpha;
          const tsy = Math.max(
            0,
            Math.min(this.themeBgCanvas.height - stripH * tScaleY, (y + dy) * tScaleY)
          );
          try {
            bg.drawImage(
              this.themeBgCanvas,
              0,
              tsy,
              this.themeBgCanvas.width,
              Math.max(1, stripH * tScaleY),
              dx - 6,
              y,
              this.width + 12,
              stripH + 1
            );
          } catch {
            // ignore edge clamp
          }
        }
        bg.restore();

        // Subtle warm thermal air luminance near the bottom horizon (behind character)
        const botHeat = bg.createLinearGradient(0, this.height * 0.72, 0, this.height);
        botHeat.addColorStop(0, "rgba(254, 215, 170, 0)");
        botHeat.addColorStop(1, "rgba(254, 215, 170, 0.2)");
        bg.fillStyle = botHeat;
        bg.fillRect(0, this.height * 0.72, this.width, this.height * 0.28);
      }
    }
  }

  private spawnLightningBolt(): void {
    const startX = this.width * (0.18 + Math.random() * 0.64);
    const points: Array<{ x: number; y: number }> = [{ x: startX, y: 0 }];
    const branches: Array<Array<{ x: number; y: number }>> = [];
    let cx = startX;
    let cy = 0;
    const targetY = this.height * (0.36 + Math.random() * 0.22);

    while (cy < targetY) {
      cy += 22 + Math.random() * 34;
      cx += (Math.random() - 0.5) * 44;
      points.push({ x: cx, y: cy });
      if (Math.random() < 0.28) {
        const br: Array<{ x: number; y: number }> = [{ x: cx, y: cy }];
        let bx = cx;
        let by = cy;
        for (let k = 0; k < 3; k++) {
          by += 18 + Math.random() * 24;
          bx += (Math.random() < 0.5 ? -1 : 1) * (14 + Math.random() * 22);
          br.push({ x: bx, y: by });
        }
        branches.push(br);
      }
    }
    this.activeBolt = { points, branches, life: 0.24 };
    this.lightningAlpha = 0.38 + Math.random() * 0.22;
  }

  private maxFps = 60;
  private paused = false;

  public setMaxFps(fps: number): void {
    this.maxFps = Math.max(15, Math.min(60, fps));
  }

  public setPaused(paused: boolean): void {
    this.paused = paused;
    if (!paused) {
      this.lastTime = performance.now();
    }
  }

  private start(): void {
    this.lastTime = performance.now();
    const tick = (now: number) => {
      this.rafId = requestAnimationFrame(tick);
      if (this.paused || document.hidden) {
        this.lastTime = now;
        return;
      }
      const minIntervalMs = 1000 / this.maxFps - 1.5;
      const elapsedMs = now - this.lastTime;
      if (elapsedMs < minIntervalMs) return;
      const dt = Math.min(elapsedMs / 1000, 0.06);
      this.lastTime = now;
      this.render(dt, now / 1000);
    };
    this.rafId = requestAnimationFrame(tick);
  }

  private drawTwilightGlow(ctx: CanvasRenderingContext2D, t: number): void {
    if (this.twilight === "none" || this.twilightStrength <= 0.02) return;
    const s = this.twilightStrength;
    const cx = this.width * this.moonNormX;
    const cy = Math.max(44, this.height * this.moonNormY);
    const pulse = 0.94 + 0.06 * Math.sin(t * 0.7);
    const outerR = Math.max(this.width, this.height) * 0.62;
    const isDawn = this.twilight === "dawn";

    ctx.save();

    // 1. Broad atmospheric sky wash radiating from the moon/sun position
    const skyGlow = ctx.createRadialGradient(cx, cy, 8, cx, cy, outerR);
    if (isDawn) {
      skyGlow.addColorStop(0, `rgba(255, 241, 198, ${(0.58 * s * pulse).toFixed(3)})`);
      skyGlow.addColorStop(0.24, `rgba(253, 186, 116, ${(0.38 * s).toFixed(3)})`);
      skyGlow.addColorStop(0.54, `rgba(251, 113, 133, ${(0.22 * s).toFixed(3)})`);
      skyGlow.addColorStop(1, "rgba(251, 113, 133, 0)");
    } else {
      skyGlow.addColorStop(0, `rgba(254, 215, 170, ${(0.58 * s * pulse).toFixed(3)})`);
      skyGlow.addColorStop(0.22, `rgba(249, 115, 22, ${(0.42 * s).toFixed(3)})`);
      skyGlow.addColorStop(0.52, `rgba(190, 24, 93, ${(0.26 * s).toFixed(3)})`);
      skyGlow.addColorStop(1, "rgba(88, 28, 135, 0)");
    }
    ctx.fillStyle = skyGlow;
    ctx.fillRect(0, 0, this.width, this.height);

    // 2. Soft luminous solar orb right at the moon/celestial position
    const orbR = Math.min(44, Math.max(28, this.width * 0.085));
    const orb = ctx.createRadialGradient(cx, cy, 2, cx, cy, orbR * 2.1);
    if (isDawn) {
      orb.addColorStop(0, `rgba(255, 251, 235, ${(0.85 * s).toFixed(3)})`);
      orb.addColorStop(0.38, `rgba(254, 215, 170, ${(0.46 * s).toFixed(3)})`);
      orb.addColorStop(1, "rgba(253, 186, 116, 0)");
    } else {
      orb.addColorStop(0, `rgba(255, 237, 213, ${(0.82 * s).toFixed(3)})`);
      orb.addColorStop(0.36, `rgba(251, 146, 60, ${(0.5 * s).toFixed(3)})`);
      orb.addColorStop(1, "rgba(234, 88, 12, 0)");
    }
    ctx.fillStyle = orb;
    ctx.beginPath();
    ctx.arc(cx, cy, orbR * 2.1, 0, Math.PI * 2);
    ctx.fill();

    // 3. Gentle horizon ribbon glow across the upper-mid sky
    const band = ctx.createLinearGradient(0, Math.max(0, cy - 90), 0, cy + 160);
    band.addColorStop(0, "rgba(255, 255, 255, 0)");
    band.addColorStop(
      0.48,
      isDawn
        ? `rgba(254, 205, 211, ${(0.2 * s).toFixed(3)})`
        : `rgba(251, 146, 60, ${(0.22 * s).toFixed(3)})`
    );
    band.addColorStop(1, "rgba(255, 255, 255, 0)");
    ctx.fillStyle = band;
    ctx.fillRect(0, Math.max(0, cy - 90), this.width, 250);

    ctx.restore();
  }

  private render(dt: number, t: number): void {
    const bg = this.bgCtx;
    const fg = this.fgCtx;
    bg.clearRect(0, 0, this.width, this.height);
    fg.clearRect(0, 0, this.width, this.height);

    if (this.twilight !== "none" && this.twilightStrength > 0.02) {
      this.drawTwilightGlow(bg, t);
    }

    if (!this.isDay) {
      this.drawNightSkyMoon(bg, t);
    }

    if (this.enabled) {
      this.renderThemeParticles(bg, dt, t);
    }
    if (this.weather !== "off") {
      this.renderWeatherLayer(bg, fg, dt, t);
    }
    this.drawTemperatureOverlay(bg, fg, t);
  }

  private renderThemeParticles(ctx: CanvasRenderingContext2D, dt: number, t: number): void {
    for (const p of this.particles) {
      if (this.theme === "midnight") {
        if (!this.isDay) continue;
        const twinkle = 0.35 + 0.65 * (0.5 + 0.5 * Math.sin(t * 2.1 + p.phase));
        ctx.fillStyle = `rgba(255, 255, 255, ${(p.alpha * twinkle).toFixed(3)})`;
        ctx.beginPath();
        ctx.arc(p.x, p.y, p.r, 0, Math.PI * 2);
        ctx.fill();
        continue;
      }

      if (this.theme === "sakura") {
        p.x += (p.vx + Math.sin(t * 1.4 + p.phase) * 16) * dt;
        p.y += p.vy * dt;
        p.rot += p.vrot * dt;
        if (p.y > this.height + 20) {
          p.y = -18;
          p.x = Math.random() * (this.width + 120);
        }
        if (p.x < -30) p.x = this.width + 20;

        ctx.save();
        ctx.translate(p.x, p.y);
        ctx.rotate(p.rot);
        ctx.fillStyle = `rgba(255, 214, 232, ${(p.alpha * 0.82).toFixed(3)})`;
        ctx.beginPath();
        ctx.ellipse(0, 0, p.r, p.r * 0.56, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
        continue;
      }

      p.x += (p.vx + Math.sin(t * 0.8 + p.phase) * 8) * dt;
      p.y += p.vy * dt;
      if (p.y < -20) {
        p.y = this.height + 20;
        p.x = Math.random() * this.width;
      }
      if (p.x < -20) p.x = this.width + 20;
      if (p.x > this.width + 20) p.x = -20;

      const pulse = 0.65 + 0.35 * Math.sin(t * 1.5 + p.phase);
      const color =
        this.theme === "sunset"
          ? `rgba(255, 224, 178, ${(p.alpha * 0.38 * pulse).toFixed(3)})`
          : this.theme === "minimal"
            ? `rgba(99, 102, 241, ${(p.alpha * 0.12 * pulse).toFixed(3)})`
            : `rgba(255, 255, 255, ${(p.alpha * 0.32 * pulse).toFixed(3)})`;

      ctx.fillStyle = color;
      ctx.beginPath();
      ctx.arc(p.x, p.y, p.r * 1.3, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  private renderWeatherLayer(
    bg: CanvasRenderingContext2D,
    fg: CanvasRenderingContext2D,
    dt: number,
    t: number
  ): void {
    if (this.weather === "clear") {
      if (this.isDay) {
        this.drawOffscreenSunbeams(bg, t, 1.0);
      }
      for (const d of this.weatherDrops) {
        d.x += (d.vx + Math.sin(t * 0.9 + d.phase) * 6) * dt;
        d.y += d.vy * dt;
        if (d.y < -15) {
          d.y = this.height * 0.85;
          d.x = Math.random() * this.width;
        }
        const glow = 0.55 + 0.45 * Math.sin(t * 1.8 + d.phase);
        bg.fillStyle = this.isDay
          ? `rgba(255, 248, 210, ${(d.alpha * glow).toFixed(3)})`
          : `rgba(224, 231, 255, ${(d.alpha * 0.75 * glow).toFixed(3)})`;
        bg.beginPath();
        bg.arc(d.x, d.y, d.r, 0, Math.PI * 2);
        bg.fill();
      }
      return;
    }

    if (this.weather === "partly_cloudy") {
      if (this.isDay) {
        this.drawOffscreenSunbeams(bg, t, 0.58);
      }
      this.drawRealisticClouds(bg, dt);
      return;
    }

    if (this.weather === "cloudy") {
      this.drawRealisticClouds(bg, dt);
      return;
    }

    if (this.weather === "fog") {
      this.drawVolumetricFog(bg, fg, dt, t);
      for (const m of this.microMist) {
        fg.fillStyle = this.isDay
          ? `rgba(236, 244, 252, ${m.alpha.toFixed(3)})`
          : `rgba(186, 206, 232, ${(m.alpha * 0.7).toFixed(3)})`;
        fg.beginPath();
        fg.arc(m.x, m.y, m.r, 0, Math.PI * 2);
        fg.fill();
      }
      return;
    }

    if (this.weather === "snow" || this.weather === "heavy_snow") {
      const isHeavy = this.weather === "heavy_snow";
      if (isHeavy) {
        const haze = bg.createLinearGradient(0, 0, 0, this.height);
        haze.addColorStop(0, "rgba(226, 232, 240, 0.18)");
        haze.addColorStop(0.5, "rgba(226, 232, 240, 0.04)");
        haze.addColorStop(1, "rgba(241, 245, 249, 0.22)");
        bg.fillStyle = haze;
        bg.fillRect(0, 0, this.width, this.height);
      }

      for (const d of this.weatherDrops) {
        const sway = isHeavy ? 38 : 22;
        d.x += (d.vx + Math.sin(t * (isHeavy ? 1.8 : 1.15) + d.phase) * sway * d.depth) * dt;
        d.y += d.vy * dt;
        if (d.y > this.height + 16) {
          d.y = -14;
          d.x = Math.random() * (this.width + 120);
        }
        if (d.x < -16) d.x = this.width + 14;
        if (d.x > this.width + 16) d.x = -14;

        const grad = bg.createRadialGradient(d.x, d.y, 0, d.x, d.y, d.r);
        grad.addColorStop(0, `rgba(255, 255, 255, ${d.alpha.toFixed(3)})`);
        grad.addColorStop(0.65, `rgba(224, 242, 254, ${(d.alpha * 0.65).toFixed(3)})`);
        grad.addColorStop(1, "rgba(255, 255, 255, 0)");
        bg.fillStyle = grad;
        bg.beginPath();
        bg.arc(d.x, d.y, d.r, 0, Math.PI * 2);
        bg.fill();
      }

      for (const c of this.crystalFlakes) {
        const sway = isHeavy ? 34 : 20;
        c.x += (c.vx + Math.sin(t * (isHeavy ? 1.5 : 0.95) + c.phase) * sway) * dt;
        c.y += c.vy * dt;
        c.rot += c.vrot * dt;
        if (c.y > this.height + c.size) {
          c.y = -c.size;
          c.x = Math.random() * (this.width + 100);
        }
        if (c.x < -c.size) c.x = this.width + c.size * 0.5;
        if (c.x > this.width + c.size) c.x = -c.size * 0.5;

        const sprite = this.crystalSprites[c.variant];
        fg.save();
        fg.translate(c.x, c.y);
        fg.rotate(c.rot);
        fg.globalAlpha = c.alpha;
        fg.drawImage(sprite, -c.size / 2, -c.size / 2, c.size, c.size);
        fg.restore();
      }
      return;
    }

    if (this.isWetGlassWeather()) {
      const isHeavy = this.weather === "heavy_rain" || this.weather === "thunder";
      const isFreezing = this.weather === "freezing_rain";

      this.drawRealisticClouds(bg, dt);

      if (this.fogBanks.length > 0) {
        this.drawVolumetricFog(bg, fg, dt, t);
      }

      bg.lineCap = "round";
      const streakRgb = isFreezing
        ? "224, 244, 255"
        : this.isDay
          ? "214, 232, 250"
          : "186, 214, 248";

      for (const d of this.weatherDrops) {
        d.x += d.vx * dt;
        d.y += d.vy * dt;
        if (d.y > this.height + 24) {
          d.y = -20 - Math.random() * 40;
          d.x = Math.random() * (this.width + 220);
        }
        if (d.x < -40) d.x = this.width + 50;

        if (d.isIce) {
          bg.fillStyle = `rgba(240, 249, 255, ${(d.alpha * 1.4).toFixed(3)})`;
          bg.beginPath();
          bg.arc(d.x, d.y, Math.max(1.4, d.r * 1.6), 0, Math.PI * 2);
          bg.fill();
        } else {
          const dx = (d.vx / d.vy) * d.len;
          bg.strokeStyle = `rgba(${streakRgb}, ${d.alpha.toFixed(3)})`;
          bg.lineWidth = d.r;
          bg.beginPath();
          bg.moveTo(d.x, d.y);
          bg.lineTo(d.x + dx, d.y + d.len);
          bg.stroke();
        }
      }

      // Fast translucent ice crystals mixed in during freezing_rain
      for (const c of this.crystalFlakes) {
        c.x += c.vx * dt;
        c.y += c.vy * dt;
        c.rot += c.vrot * dt;
        if (c.y > this.height + c.size) {
          c.y = -c.size;
          c.x = Math.random() * (this.width + 100);
        }
        if (c.x < -c.size) c.x = this.width + c.size * 0.5;
        const sprite = this.crystalSprites[c.variant];
        fg.save();
        fg.translate(c.x, c.y);
        fg.rotate(c.rot);
        fg.globalAlpha = c.alpha;
        fg.drawImage(sprite, -c.size / 2, -c.size / 2, c.size, c.size);
        fg.restore();
      }

      if (isHeavy) {
        const mist = bg.createLinearGradient(0, this.height * 0.72, 0, this.height);
        mist.addColorStop(0, "rgba(148, 163, 184, 0)");
        mist.addColorStop(1, this.isDay ? "rgba(203, 213, 225, 0.22)" : "rgba(15, 23, 42, 0.28)");
        bg.fillStyle = mist;
        bg.fillRect(0, this.height * 0.72, this.width, this.height * 0.28);
      }

      this.drawForegroundGlassRaindrops(fg, dt, t);

      if (this.weather === "thunder") {
        if (t >= this.nextLightningAt) {
          this.spawnLightningBolt();
          this.nextLightningAt = t + 4.2 + Math.random() * 6.8;
        }
        if (this.activeBolt) {
          const b = this.activeBolt;
          b.life -= dt;
          if (b.life <= 0) {
            this.activeBolt = null;
          } else {
            const a = Math.min(1, b.life / 0.14);
            bg.save();
            bg.strokeStyle = `rgba(238, 242, 255, ${(a * 0.9).toFixed(3)})`;
            bg.shadowColor = "rgba(165, 180, 252, 0.95)";
            bg.shadowBlur = 14;
            bg.lineWidth = 2.2;
            bg.beginPath();
            b.points.forEach((pt, idx) => (idx === 0 ? bg.moveTo(pt.x, pt.y) : bg.lineTo(pt.x, pt.y)));
            bg.stroke();

            bg.lineWidth = 1.1;
            for (const br of b.branches) {
              bg.beginPath();
              br.forEach((pt, idx) => (idx === 0 ? bg.moveTo(pt.x, pt.y) : bg.lineTo(pt.x, pt.y)));
              bg.stroke();
            }
            bg.restore();
          }
        }
        if (this.lightningAlpha > 0.005) {
          fg.fillStyle = `rgba(224, 231, 255, ${(this.lightningAlpha * 0.75).toFixed(3)})`;
          fg.fillRect(0, 0, this.width, this.height);
          this.lightningAlpha *= Math.pow(0.03, dt);
        }
      }
    }
  }

  public destroy(): void {
    if (this.rafId !== null) {
      cancelAnimationFrame(this.rafId);
      this.rafId = null;
    }
    window.removeEventListener("resize", this.handleResize);
  }
}
