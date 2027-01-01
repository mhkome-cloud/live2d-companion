import type { ResolvedThemeId, ResolvedWeatherEffect } from "./types";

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
  alpha: number;
  wobblePhase: number;
  trail: Array<{ x: number; y: number; r: number }>;
}

interface MicroMist {
  x: number;
  y: number;
  r: number;
  alpha: number;
}

interface FogBank {
  x: number;
  y: number;
  rx: number;
  ry: number;
  vx: number;
  alpha: number;
  foreground: boolean;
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

    // Main crystal spine
    ctx.lineWidth = variant === 1 ? 1.5 : 1.8;
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.lineTo(0, -armLen);
    ctx.stroke();

    if (variant === 0) {
      // Classic fern-like dendritic branches (2 levels)
      ctx.lineWidth = 1.35;
      const levels = [
        { y: -10, len: 7.5 },
        { y: -17, len: 5.5 },
      ];
      for (const lv of levels) {
        ctx.beginPath();
        ctx.moveTo(0, lv.y);
        ctx.lineTo(-lv.len * 0.72, lv.y - lv.len * 0.68);
        ctx.moveTo(0, lv.y);
        ctx.lineTo(lv.len * 0.72, lv.y - lv.len * 0.68);
        ctx.stroke();
      }
    } else if (variant === 1) {
      // Plate + fine needle branches
      ctx.lineWidth = 1.25;
      ctx.beginPath();
      ctx.moveTo(0, -14);
      ctx.lineTo(-6.5, -19.5);
      ctx.moveTo(0, -14);
      ctx.lineTo(6.5, -19.5);
      ctx.stroke();
    } else {
      // Lace star with small diamond tips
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

  // Hexagonal inner core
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

export class AmbientCanvas {
  private bgCanvas: HTMLCanvasElement;
  private bgCtx: CanvasRenderingContext2D;
  private fgCanvas: HTMLCanvasElement;
  private fgCtx: CanvasRenderingContext2D;
  private getAvatarCanvas: () => HTMLCanvasElement | null;
  private moonCanvas: HTMLCanvasElement;
  private moonCtx: CanvasRenderingContext2D;
  private crystalSprites: HTMLCanvasElement[];

  private theme: ResolvedThemeId = "midnight";
  private weather: ResolvedWeatherEffect = "off";
  private isDay = true;
  private enabled = true;
  private particles: Particle[] = [];
  private weatherDrops: WeatherDrop[] = [];
  private crystalFlakes: CrystalFlake[] = [];
  private glassDrops: GlassDrop[] = [];
  private microMist: MicroMist[] = [];
  private fogBanks: FogBank[] = [];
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
    this.moonCanvas.width = 160;
    this.moonCanvas.height = 160;
    const mctx = this.moonCanvas.getContext("2d");
    if (!mctx) throw new Error("Moon 2D context unavailable");
    this.moonCtx = mctx;

    this.crystalSprites = [buildCrystalSprite(0), buildCrystalSprite(1), buildCrystalSprite(2)];

    this.resize();
    window.addEventListener("resize", this.handleResize);
    this.seedParticles();
    this.seedNightStars();
    this.seedWeather();
    this.start();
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

  public setEnabled(enabled: boolean): void {
    this.enabled = enabled;
    if (!enabled && this.weather === "off" && this.isDay) {
      this.bgCtx.clearRect(0, 0, this.width, this.height);
      this.fgCtx.clearRect(0, 0, this.width, this.height);
    }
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

  private createGlassDrop(randomY = true, intensity: "light" | "normal" | "heavy" = "normal"): GlassDrop {
    const bigChance = intensity === "heavy" ? 0.4 : intensity === "light" ? 0.1 : 0.28;
    const isBig = Math.random() < bigChance;
    return {
      x: Math.random() * this.width,
      y: randomY ? Math.random() * this.height : -12 - Math.random() * 40,
      r: isBig
        ? (intensity === "light" ? 3.5 + Math.random() * 2.5 : 5.2 + Math.random() * 5.8)
        : 2.0 + Math.random() * 2.5,
      aspect: isBig ? 1.12 + Math.random() * 0.22 : 1.02 + Math.random() * 0.14,
      vy: 0,
      slideTimer: isBig
        ? intensity === "heavy"
          ? 0.7 + Math.random() * 4.2
          : intensity === "light"
            ? 5.0 + Math.random() * 12
            : 2.0 + Math.random() * 7.5
        : 999,
      isSliding: false,
      alpha: isBig ? 0.78 + Math.random() * 0.18 : 0.5 + Math.random() * 0.28,
      wobblePhase: Math.random() * Math.PI * 2,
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

      const count = isHeavy ? 185 : isDrizzle ? 85 : isFreezing ? 110 : 70;
      this.weatherDrops = Array.from({ length: count }, () => {
        const depth = 0.42 + Math.random() * 0.88;
        const isIce = isFreezing && Math.random() < 0.42;
        return {
          x: Math.random() * (this.width + 180),
          y: Math.random() * this.height,
          len: (isDrizzle ? 6 + Math.random() * 9 : isHeavy ? 18 + Math.random() * 28 : 12 + Math.random() * 18) * depth,
          r: (isDrizzle ? 0.55 + Math.random() * 0.4 : isHeavy ? 0.95 + Math.random() * 0.95 : 0.72 + Math.random() * 0.75) * depth,
          vx: (isHeavy ? -155 : isDrizzle ? -22 : -55) * depth,
          vy: (isHeavy ? 820 : isDrizzle ? 290 : isFreezing ? 620 : 510) * depth,
          alpha: (isDrizzle ? 0.14 + Math.random() * 0.18 : isHeavy ? 0.24 + Math.random() * 0.34 : 0.16 + Math.random() * 0.24) * depth,
          phase: Math.random() * Math.PI * 2,
          depth,
          isIce,
        };
      });

      const glassCount = isHeavy ? 72 : isDrizzle ? 22 : 34;
      this.glassDrops = Array.from({ length: glassCount }, () =>
        this.createGlassDrop(true, intensity)
      );

      const mistCount = isHeavy ? 115 : isDrizzle ? 95 : 52;
      this.microMist = Array.from({ length: mistCount }, () => ({
        x: Math.random() * this.width,
        y: Math.random() * this.height,
        r: 0.7 + Math.random() * 1.4,
        alpha: 0.18 + Math.random() * 0.26,
      }));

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

      // Foreground visible 6-arm snow crystals drifting in front of the character!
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
      this.fogBanks = Array.from({ length: 11 }, (_, i) => ({
        x: Math.random() * (this.width + 300) - 150,
        y: this.height * (0.12 + (i / 11) * 0.82),
        rx: 180 + Math.random() * 190,
        ry: 55 + Math.random() * 75,
        vx: (4 + Math.random() * 9) * (i % 2 === 0 ? 1 : -1),
        alpha: 0.18 + Math.random() * 0.18,
        foreground: i >= 7,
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

  private renderMoonTexture(phase: number): void {
    const size = this.moonCanvas.width;
    const cx = size / 2;
    const cy = size / 2;
    const r = size * 0.38;
    const ctx = this.moonCtx;

    ctx.clearRect(0, 0, size, size);

    const discGrad = ctx.createRadialGradient(cx - r * 0.25, cy - r * 0.25, r * 0.1, cx, cy, r);
    discGrad.addColorStop(0, "#fffdf4");
    discGrad.addColorStop(0.65, "#f5ecd2");
    discGrad.addColorStop(1, "#d9ccb0");

    ctx.save();
    ctx.beginPath();
    ctx.arc(cx, cy, r, 0, Math.PI * 2);
    ctx.clip();

    ctx.fillStyle = discGrad;
    ctx.fillRect(cx - r, cy - r, r * 2, r * 2);

    const maria = [
      { ox: -0.28, oy: -0.18, rr: 0.26, a: 0.13 },
      { ox: 0.16, oy: -0.22, rr: 0.22, a: 0.11 },
      { ox: -0.05, oy: 0.15, rr: 0.28, a: 0.1 },
      { ox: 0.28, oy: 0.18, rr: 0.18, a: 0.12 },
      { ox: -0.32, oy: 0.28, rr: 0.15, a: 0.09 },
    ];
    for (const m of maria) {
      const mg = ctx.createRadialGradient(
        cx + m.ox * r,
        cy + m.oy * r,
        2,
        cx + m.ox * r,
        cy + m.oy * r,
        m.rr * r
      );
      mg.addColorStop(0, `rgba(100, 110, 130, ${m.a})`);
      mg.addColorStop(1, "rgba(100, 110, 130, 0)");
      ctx.fillStyle = mg;
      ctx.beginPath();
      ctx.arc(cx + m.ox * r, cy + m.oy * r, m.rr * r, 0, Math.PI * 2);
      ctx.fill();
    }

    const waxing = phase < 0.5;
    const k = Math.cos(phase * Math.PI * 2);
    const termRx = Math.abs(k) * r;

    ctx.globalCompositeOperation = "destination-out";
    ctx.fillStyle = "rgba(0, 0, 0, 0.92)";
    ctx.beginPath();

    if (waxing) {
      ctx.arc(cx, cy, r + 1, Math.PI * 0.5, Math.PI * 1.5, false);
      if (k > 0) {
        ctx.ellipse(cx, cy, termRx, r + 1, 0, -Math.PI * 0.5, Math.PI * 0.5, false);
      } else {
        ctx.ellipse(cx, cy, termRx, r + 1, 0, -Math.PI * 0.5, Math.PI * 0.5, true);
      }
    } else {
      ctx.arc(cx, cy, r + 1, -Math.PI * 0.5, Math.PI * 0.5, false);
      if (k > 0) {
        ctx.ellipse(cx, cy, termRx, r + 1, 0, Math.PI * 0.5, -Math.PI * 0.5, false);
      } else {
        ctx.ellipse(cx, cy, termRx, r + 1, 0, Math.PI * 0.5, -Math.PI * 0.5, true);
      }
    }
    ctx.closePath();
    ctx.fill();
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

    const moonX = this.width * 0.78;
    const moonY = Math.max(84, this.height * 0.13);
    const moonDrawSize = Math.min(92, Math.max(66, this.width * 0.19));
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
    const haloR = moonDrawSize * (1.25 + illum * 0.75);
    const halo = ctx.createRadialGradient(moonX, moonY, moonDrawSize * 0.18, moonX, moonY, haloR);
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
   * Traces an organic raindrop silhouette:
   * - Static drops: subtle gravity-weighted rounded bead
   * - Sliding drops: dynamic teardrop that elongates with speed and wobbles horizontally
   */
  private traceOrganicDropPath(
    ctx: CanvasRenderingContext2D,
    d: GlassDrop,
    rx: number,
    ry: number,
    offsetX = 0,
    offsetY = 0
  ): void {
    const x = d.x + offsetX;
    const y = d.y + offsetY;

    if (!d.isSliding) {
      // Slightly heavier bottom lobe due to gravity on outer glass
      const w = rx;
      const h = ry;
      const lean = Math.sin(d.wobblePhase) * w * 0.08;
      ctx.beginPath();
      ctx.moveTo(x + lean, y - h);
      ctx.bezierCurveTo(x + w * 0.92, y - h * 0.88, x + w * 1.08, y + h * 0.12, x + w * 0.88, y + h * 0.68);
      ctx.bezierCurveTo(x + w * 0.58, y + h * 1.06, x - w * 0.58, y + h * 1.06, x - w * 0.88, y + h * 0.68);
      ctx.bezierCurveTo(x - w * 1.08, y + h * 0.12, x - w * 0.92, y - h * 0.88, x + lean, y - h);
      ctx.closePath();
      return;
    }

    // Sliding drop: elongates into a dynamic teardrop with tapered upper tail & wobbling belly
    const speedNorm = Math.min(1, d.vy / 110);
    const tailH = ry * (1.25 + speedNorm * 0.85);
    const bellyW = rx * (0.94 + speedNorm * 0.12);
    const bellyH = ry * (1.02 + speedNorm * 0.16);
    const wobble = Math.sin(d.y * 0.085 + d.wobblePhase) * rx * 0.28;
    const tailWobble = -wobble * 0.7;

    ctx.beginPath();
    ctx.moveTo(x + tailWobble, y - tailH);
    ctx.bezierCurveTo(
      x + bellyW * 0.34 + wobble * 0.3,
      y - tailH * 0.35,
      x + bellyW * 1.15 + wobble,
      y + bellyH * 0.08,
      x + bellyW * 0.84 + wobble * 0.6,
      y + bellyH * 0.74
    );
    ctx.bezierCurveTo(
      x + bellyW * 0.45 + wobble * 0.3,
      y + bellyH * 1.08,
      x - bellyW * 0.45 + wobble * 0.3,
      y + bellyH * 1.08,
      x - bellyW * 0.84 + wobble * 0.6,
      y + bellyH * 0.74
    );
    ctx.bezierCurveTo(
      x - bellyW * 1.15 + wobble,
      y + bellyH * 0.08,
      x - bellyW * 0.34 + wobble * 0.3,
      y - tailH * 0.35,
      x + tailWobble,
      y - tailH
    );
    ctx.closePath();
  }

  private drawForegroundGlassRaindrops(ctx: CanvasRenderingContext2D, dt: number, t: number): void {
    const isHeavy = this.weather === "heavy_rain" || this.weather === "thunder";
    const intensity: "light" | "normal" | "heavy" = isHeavy
      ? "heavy"
      : this.weather === "drizzle"
        ? "light"
        : "normal";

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

    // 2. Outer-glass raindrops with convex-lens refraction & dynamic sliding teardrop deformation
    for (const d of this.glassDrops) {
      d.slideTimer -= dt;
      if (d.slideTimer <= 0 && !d.isSliding && d.r >= 4.2) {
        d.isSliding = true;
        d.vy = (isHeavy ? 26 : 16) + Math.random() * 24;
      }

      if (d.isSliding) {
        // Stick-slip speed modulation like real surface tension on glass
        const slipPulse = 0.62 + 0.58 * (0.5 + 0.5 * Math.sin(t * 4.2 + d.wobblePhase));
        d.vy = Math.min(isHeavy ? 150 : 96, d.vy + (isHeavy ? 32 : 18) * dt);
        const stepY = d.vy * slipPulse * dt;
        d.y += stepY;
        d.x += Math.sin(d.y * 0.05 + d.wobblePhase) * 9 * dt;

        if (Math.random() < dt * 12 && d.trail.length < 16) {
          d.trail.push({ x: d.x, y: d.y - d.r * 1.15, r: 0.85 + Math.random() * 1.25 });
        }

        if (d.y > this.height + 28) {
          Object.assign(d, this.createGlassDrop(false, intensity));
          continue;
        }
      }

      // Subtle wet track beads left behind sliding drops
      for (const tb of d.trail) {
        ctx.fillStyle = `rgba(190, 214, 240, ${(d.alpha * 0.28).toFixed(3)})`;
        ctx.beginPath();
        ctx.arc(tb.x, tb.y, tb.r, 0, Math.PI * 2);
        ctx.fill();
      }

      const rx = d.r;
      const ry = d.r * d.aspect;
      const speedNorm = d.isSliding ? Math.min(1, d.vy / 110) : 0;
      const boundH = ry * (1.25 + speedNorm * 0.85);

      // A. Subtle outer-glass contact shadow (seen from inside looking out)
      ctx.fillStyle = `rgba(6, 12, 26, ${(d.alpha * 0.28).toFixed(3)})`;
      this.traceOrganicDropPath(ctx, d, rx * 1.04, ry * 1.04, rx * 0.1, ry * 0.18);
      ctx.fill();

      // B. Clipped convex-lens droplet interior
      ctx.save();
      this.traceOrganicDropPath(ctx, d, rx, ry);
      ctx.clip();

      // B1. Inverted ambient sky/ground refraction inside droplet
      const skyRefract = ctx.createLinearGradient(d.x, d.y - boundH, d.x, d.y + boundH);
      if (this.isDay) {
        skyRefract.addColorStop(0, `rgba(51, 65, 85, ${(d.alpha * 0.36).toFixed(3)})`);
        skyRefract.addColorStop(0.55, `rgba(186, 210, 235, ${(d.alpha * 0.14).toFixed(3)})`);
        skyRefract.addColorStop(1, `rgba(241, 248, 255, ${(d.alpha * 0.48).toFixed(3)})`);
      } else {
        skyRefract.addColorStop(0, `rgba(2, 6, 23, ${(d.alpha * 0.52).toFixed(3)})`);
        skyRefract.addColorStop(0.55, `rgba(71, 118, 184, ${(d.alpha * 0.14).toFixed(3)})`);
        skyRefract.addColorStop(1, `rgba(191, 219, 254, ${(d.alpha * 0.38).toFixed(3)})`);
      }
      ctx.fillStyle = skyRefract;
      ctx.fillRect(d.x - rx * 1.4, d.y - boundH - 2, rx * 2.8, boundH * 2 + 4);

      // B2. Real convex-lens pixel magnification of the Live2D character underneath
      if (
        avatarCanvas &&
        avatarRect &&
        avatarRect.width > 0 &&
        avatarRect.height > 0 &&
        d.r >= 3.0 &&
        d.x + rx > avatarRect.left &&
        d.x - rx < avatarRect.right &&
        d.y + boundH > avatarRect.top &&
        d.y - boundH < avatarRect.bottom
      ) {
        const zoom = 1.52;
        const scaleX = avatarCanvas.width / avatarRect.width;
        const scaleY = avatarCanvas.height / avatarRect.height;
        const sampleW = (rx * 2 * scaleX) / zoom;
        const sampleH = (boundH * 2 * scaleY) / zoom;
        const sx = (d.x - avatarRect.left) * scaleX - sampleW / 2;
        const sy = (d.y - avatarRect.top) * scaleY - sampleH / 2;

        ctx.save();
        ctx.translate(d.x, d.y);
        ctx.scale(1, -1);
        ctx.globalAlpha = 0.9;
        try {
          ctx.drawImage(
            avatarCanvas,
            sx,
            sy,
            sampleW,
            sampleH,
            -rx * 1.08,
            -boundH,
            rx * 2.16,
            boundH * 2
          );
        } catch {
          // ignore edge clamp
        }
        ctx.restore();
      }

      // B3. Soft natural lower caustic refraction (without artificial white pinpoint highlight)
      const caustic = ctx.createRadialGradient(
        d.x,
        d.y + ry * 0.56,
        rx * 0.1,
        d.x,
        d.y + ry * 0.48,
        rx * 0.96
      );
      caustic.addColorStop(0, `rgba(226, 240, 255, ${(d.alpha * 0.34).toFixed(3)})`);
      caustic.addColorStop(1, "rgba(226, 240, 255, 0)");
      ctx.fillStyle = caustic;
      ctx.fillRect(d.x - rx * 1.3, d.y - boundH, rx * 2.6, boundH * 2);

      // B4. Upper dark meniscus rim (total internal reflection on outer glass)
      const topShadow = ctx.createLinearGradient(d.x, d.y - boundH, d.x, d.y);
      topShadow.addColorStop(0, `rgba(10, 18, 35, ${(d.alpha * 0.44).toFixed(3)})`);
      topShadow.addColorStop(1, "rgba(10, 18, 35, 0)");
      ctx.fillStyle = topShadow;
      ctx.fillRect(d.x - rx * 1.3, d.y - boundH, rx * 2.6, boundH);

      ctx.restore();

      // C. Subtle dark-outer / soft-inner refractive edge (no harsh white dot)
      ctx.strokeStyle = this.isDay
        ? `rgba(100, 116, 139, ${(d.alpha * 0.36).toFixed(3)})`
        : `rgba(148, 184, 224, ${(d.alpha * 0.28).toFixed(3)})`;
      ctx.lineWidth = 0.85;
      this.traceOrganicDropPath(ctx, d, rx, ry);
      ctx.stroke();
    }
  }

  private drawFogLayer(bg: CanvasRenderingContext2D, fg: CanvasRenderingContext2D, dt: number): void {
    const baseRgb = this.isDay ? "236, 242, 248" : "148, 163, 184";
    for (const f of this.fogBanks) {
      f.x += f.vx * dt;
      if (f.vx > 0 && f.x - f.rx > this.width + 60) f.x = -f.rx - 40;
      if (f.vx < 0 && f.x + f.rx < -60) f.x = this.width + f.rx + 40;

      const ctx = f.foreground ? fg : bg;
      const g = ctx.createRadialGradient(f.x, f.y, f.ry * 0.12, f.x, f.y, f.rx);
      const a = f.foreground ? f.alpha * 0.65 : f.alpha;
      g.addColorStop(0, `rgba(${baseRgb}, ${a.toFixed(3)})`);
      g.addColorStop(0.6, `rgba(${baseRgb}, ${(a * 0.45).toFixed(3)})`);
      g.addColorStop(1, `rgba(${baseRgb}, 0)`);
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.ellipse(f.x, f.y, f.rx, f.ry, 0, 0, Math.PI * 2);
      ctx.fill();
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

  private start(): void {
    this.lastTime = performance.now();
    const tick = (now: number) => {
      const dt = Math.min((now - this.lastTime) / 1000, 0.05);
      this.lastTime = now;
      this.render(dt, now / 1000);
      this.rafId = requestAnimationFrame(tick);
    };
    this.rafId = requestAnimationFrame(tick);
  }

  private render(dt: number, t: number): void {
    const bg = this.bgCtx;
    const fg = this.fgCtx;
    bg.clearRect(0, 0, this.width, this.height);
    fg.clearRect(0, 0, this.width, this.height);

    if (!this.isDay) {
      this.drawNightSkyMoon(bg, t);
    }

    if (this.enabled) {
      this.renderThemeParticles(bg, dt, t);
    }
    if (this.weather !== "off") {
      this.renderWeatherLayer(bg, fg, dt, t);
    }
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
      this.drawFogLayer(bg, fg, dt);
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

      // 1. Background/midground soft bokeh snow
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

      // 2. Foreground rotating 6-arm snow crystals in front of the character!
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

      // 1. Storm clouds above
      this.drawRealisticClouds(bg, dt);

      // 2. Falling rain / drizzle / freezing sleet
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
          // Glinting sleet / ice pellet in freezing rain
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

      if (isHeavy) {
        const mist = bg.createLinearGradient(0, this.height * 0.72, 0, this.height);
        mist.addColorStop(0, "rgba(148, 163, 184, 0)");
        mist.addColorStop(1, this.isDay ? "rgba(203, 213, 225, 0.22)" : "rgba(15, 23, 42, 0.28)");
        bg.fillStyle = mist;
        bg.fillRect(0, this.height * 0.72, this.width, this.height * 0.28);
      }

      // 3. Foreground outer-glass convex-lens raindrops with sliding teardrop deformation
      this.drawForegroundGlassRaindrops(fg, dt, t);

      // 4. Thunder lightning bolts + atmospheric flash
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
