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
  trail: Array<{ x: number; y: number; r: number }>;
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
// Known New Moon: 2000-01-06 18:14 UTC
const KNOWN_NEW_MOON_MS = Date.UTC(2000, 0, 6, 18, 14, 0);

/**
 * Returns lunar cycle phase in [0, 1):
 * 0.0 = New Moon, 0.25 = First Quarter, 0.5 = Full Moon, 0.75 = Last Quarter
 */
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

export class AmbientCanvas {
  private canvas: HTMLCanvasElement;
  private ctx: CanvasRenderingContext2D;
  private moonCanvas: HTMLCanvasElement;
  private moonCtx: CanvasRenderingContext2D;
  private theme: ResolvedThemeId = "midnight";
  private weather: ResolvedWeatherEffect = "off";
  private isDay = true;
  private enabled = true;
  private particles: Particle[] = [];
  private weatherDrops: WeatherDrop[] = [];
  private glassDrops: GlassDrop[] = [];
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

  constructor(canvas: HTMLCanvasElement) {
    this.canvas = canvas;
    const ctx = canvas.getContext("2d");
    if (!ctx) throw new Error("2D context unavailable");
    this.ctx = ctx;

    this.moonCanvas = document.createElement("canvas");
    this.moonCanvas.width = 160;
    this.moonCanvas.height = 160;
    const mctx = this.moonCanvas.getContext("2d");
    if (!mctx) throw new Error("Moon 2D context unavailable");
    this.moonCtx = mctx;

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
    this.canvas.width = Math.floor(this.width * dpr);
    this.canvas.height = Math.floor(this.height * dpr);
    this.ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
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
      this.ctx.clearRect(0, 0, this.width, this.height);
    }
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
      const ratio = i / (puffCount - 1) - 0.5; // -0.5 .. 0.5
      const arch = 1 - Math.abs(ratio) * 1.35;
      puffs.push({
        ox: ratio * 155 + (Math.random() - 0.5) * 24,
        oy: -Math.max(0, arch) * 30 + (Math.random() - 0.5) * 16,
        r: (30 + Math.max(0, arch) * 26 + Math.random() * 16),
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

  private createGlassDrop(randomY = true): GlassDrop {
    const isBig = Math.random() < 0.26;
    return {
      x: Math.random() * this.width,
      y: randomY ? Math.random() * this.height : -10 - Math.random() * 40,
      r: isBig ? 4.2 + Math.random() * 4.5 : 1.6 + Math.random() * 2.6,
      aspect: isBig ? 1.15 + Math.random() * 0.28 : 1.0 + Math.random() * 0.12,
      vy: 0,
      slideTimer: isBig ? 1.5 + Math.random() * 7 : 999,
      isSliding: false,
      alpha: isBig ? 0.58 + Math.random() * 0.3 : 0.35 + Math.random() * 0.32,
      trail: [],
    };
  }

  private seedWeather(): void {
    this.weatherDrops = [];
    this.glassDrops = [];
    this.clouds = [];

    if (this.weather === "rain" || this.weather === "thunder") {
      const count = this.weather === "thunder" ? 130 : 90;
      this.weatherDrops = Array.from({ length: count }, () => {
        const depth = 0.45 + Math.random() * 0.85;
        return {
          x: Math.random() * (this.width + 140),
          y: Math.random() * this.height,
          len: (14 + Math.random() * 22) * depth,
          r: (0.8 + Math.random() * 0.85) * depth,
          vx: (this.weather === "thunder" ? -125 : -62) * depth,
          vy: (this.weather === "thunder" ? 740 : 540) * depth,
          alpha: (0.18 + Math.random() * 0.3) * depth,
          phase: Math.random() * Math.PI * 2,
          depth,
        };
      });

      // Adhered glass raindrops on the screen surface!
      const glassCount = this.weather === "thunder" ? 56 : 42;
      this.glassDrops = Array.from({ length: glassCount }, () => this.createGlassDrop(true));

      // Overcast storm clouds at top
      this.clouds = [
        this.createCloud(24, this.height * 0.14, 1.2),
        this.createCloud(48, this.height * 0.22, 1.05),
        this.createCloud(16, this.height * 0.18, 1.3),
        this.createCloud(60, this.height * 0.28, 0.9),
      ];
    } else if (this.weather === "snow") {
      const count = 88;
      this.weatherDrops = Array.from({ length: count }, () => {
        const depth = 0.4 + Math.random() * 0.95;
        return {
          x: Math.random() * this.width,
          y: Math.random() * this.height,
          len: 0,
          r: (1.5 + Math.random() * 4.4) * depth,
          vx: (Math.random() - 0.5) * 20 * depth,
          vy: (26 + Math.random() * 46) * depth,
          alpha: (0.38 + Math.random() * 0.55) * Math.min(1, depth + 0.15),
          phase: Math.random() * Math.PI * 2,
          depth,
        };
      });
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

    // 1. Base illuminated lunar disc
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

    // 2. Subtle lunar maria (craters / dark seas)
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

    // 3. Astronomical phase shadow mask (cut out unlit portion smoothly)
    // phase: 0 = new, 0.25 = first quarter (right lit), 0.5 = full, 0.75 = last quarter (left lit)
    const waxing = phase < 0.5;
    const k = Math.cos(phase * Math.PI * 2); // +1 at new, 0 at quarters, -1 at full
    const termRx = Math.abs(k) * r;

    ctx.globalCompositeOperation = "destination-out";
    ctx.fillStyle = "rgba(0, 0, 0, 0.92)"; // leave faint 8% earthshine!
    ctx.beginPath();

    if (waxing) {
      // Right side lit -> shadow on left half
      ctx.arc(cx, cy, r + 1, Math.PI * 0.5, Math.PI * 1.5, false);
      if (k > 0) {
        // Crescent: shadow bulges to the right
        ctx.ellipse(cx, cy, termRx, r + 1, 0, -Math.PI * 0.5, Math.PI * 0.5, false);
      } else {
        // Gibbous: lit bulges to the left (shadow curves inward)
        ctx.ellipse(cx, cy, termRx, r + 1, 0, -Math.PI * 0.5, Math.PI * 0.5, true);
      }
    } else {
      // Left side lit -> shadow on right half
      ctx.arc(cx, cy, r + 1, -Math.PI * 0.5, Math.PI * 0.5, false);
      if (k > 0) {
        // Waning crescent: shadow bulges to the left
        ctx.ellipse(cx, cy, termRx, r + 1, 0, Math.PI * 0.5, -Math.PI * 0.5, false);
      } else {
        // Waning gibbous: lit bulges to the right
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

    // Starlight in night mode (softly dimmed when cloudy/rainy)
    const starVis =
      this.weather === "rain" || this.weather === "thunder"
        ? 0.14
        : this.weather === "cloudy"
          ? 0.35
          : 0.92;

    for (const s of this.nightStars) {
      const tw = 0.35 + 0.65 * (0.5 + 0.5 * Math.sin(t * 1.9 + s.phase));
      ctx.fillStyle = `rgba(241, 245, 255, ${(s.alpha * tw * starVis).toFixed(3)})`;
      ctx.beginPath();
      ctx.arc(s.x, s.y, s.r, 0, Math.PI * 2);
      ctx.fill();
    }

    // Place moon in upper-right sky (clear of Android's left-side lock-screen clock)
    const moonX = this.width * 0.78;
    const moonY = Math.max(84, this.height * 0.13);
    const moonDrawSize = Math.min(92, Math.max(66, this.width * 0.19));
    const cloudVeil =
      this.weather === "rain" || this.weather === "thunder"
        ? 0.28
        : this.weather === "cloudy"
          ? 0.62
          : 1.0;

    // Illumination factor (0 at new moon, 1 at full moon)
    const illum = 0.5 * (1 - Math.cos(phase * Math.PI * 2));

    // Soft atmospheric lunar halo
    const haloR = moonDrawSize * (1.25 + illum * 0.75);
    const halo = ctx.createRadialGradient(moonX, moonY, moonDrawSize * 0.18, moonX, moonY, haloR);
    halo.addColorStop(0, `rgba(254, 249, 224, ${(0.22 * illum * cloudVeil).toFixed(3)})`);
    halo.addColorStop(0.5, `rgba(186, 206, 255, ${(0.09 * illum * cloudVeil).toFixed(3)})`);
    halo.addColorStop(1, "rgba(186, 206, 255, 0)");
    ctx.fillStyle = halo;
    ctx.beginPath();
    ctx.arc(moonX, moonY, haloR, 0, Math.PI * 2);
    ctx.fill();

    // Draw the crisp astronomical phase moon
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

  private drawRealisticClouds(ctx: CanvasRenderingContext2D, dt: number): void {
    const isStorm = this.weather === "rain" || this.weather === "thunder";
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
            g.addColorStop(0, `rgba(203, 213, 225, ${(cloud.alpha * 0.9).toFixed(3)})`);
            g.addColorStop(0.55, `rgba(100, 116, 139, ${(cloud.alpha * 0.72).toFixed(3)})`);
            g.addColorStop(1, "rgba(71, 85, 105, 0)");
          } else {
            g.addColorStop(0, `rgba(255, 255, 255, ${(cloud.alpha * 1.15).toFixed(3)})`);
            g.addColorStop(0.55, `rgba(226, 232, 240, ${(cloud.alpha * 0.78).toFixed(3)})`);
            g.addColorStop(1, "rgba(203, 213, 225, 0)");
          }
        } else {
          if (isStorm) {
            g.addColorStop(0, `rgba(71, 85, 105, ${(cloud.alpha * 0.85).toFixed(3)})`);
            g.addColorStop(0.55, `rgba(30, 41, 59, ${(cloud.alpha * 0.72).toFixed(3)})`);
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

  private drawGlassRaindrops(ctx: CanvasRenderingContext2D, dt: number): void {
    for (const d of this.glassDrops) {
      // Occasional slow sliding down the glass screen
      d.slideTimer -= dt;
      if (d.slideTimer <= 0 && !d.isSliding && d.r >= 3.8) {
        d.isSliding = true;
        d.vy = 18 + Math.random() * 28;
      }

      if (d.isSliding) {
        d.vy = Math.min(95, d.vy + 22 * dt);
        d.y += d.vy * dt;
        d.x += Math.sin(d.y * 0.045) * 6 * dt;

        // Leave tiny residual moisture beads behind sliding drop
        if (Math.random() < dt * 9 && d.trail.length < 10) {
          d.trail.push({ x: d.x, y: d.y - d.r * 0.9, r: 0.9 + Math.random() * 1.1 });
        }

        if (d.y > this.height + 24) {
          Object.assign(d, this.createGlassDrop(false));
          continue;
        }
      }

      // Draw tiny wet trail beads
      for (const tb of d.trail) {
        ctx.fillStyle = `rgba(226, 238, 255, ${(d.alpha * 0.35).toFixed(3)})`;
        ctx.beginPath();
        ctx.arc(tb.x, tb.y, tb.r, 0, Math.PI * 2);
        ctx.fill();
      }

      const rx = d.r;
      const ry = d.r * d.aspect;

      // 1. Subtle drop shadow underneath glass bead
      ctx.fillStyle = `rgba(15, 23, 42, ${(d.alpha * 0.24).toFixed(3)})`;
      ctx.beginPath();
      ctx.ellipse(d.x + 0.7, d.y + 1.3, rx * 1.05, ry * 1.05, 0, 0, Math.PI * 2);
      ctx.fill();

      // 2. Translucent water refraction body (darker top, brighter caustic bottom)
      const bodyGrad = ctx.createLinearGradient(d.x, d.y - ry, d.x, d.y + ry);
      if (this.isDay) {
        bodyGrad.addColorStop(0, `rgba(148, 163, 184, ${(d.alpha * 0.32).toFixed(3)})`);
        bodyGrad.addColorStop(0.55, `rgba(224, 242, 254, ${(d.alpha * 0.18).toFixed(3)})`);
        bodyGrad.addColorStop(1, `rgba(255, 255, 255, ${(d.alpha * 0.52).toFixed(3)})`);
      } else {
        bodyGrad.addColorStop(0, `rgba(15, 23, 42, ${(d.alpha * 0.42).toFixed(3)})`);
        bodyGrad.addColorStop(0.55, `rgba(147, 197, 253, ${(d.alpha * 0.18).toFixed(3)})`);
        bodyGrad.addColorStop(1, `rgba(224, 242, 254, ${(d.alpha * 0.46).toFixed(3)})`);
      }
      ctx.fillStyle = bodyGrad;
      ctx.beginPath();
      ctx.ellipse(d.x, d.y, rx, ry, 0, 0, Math.PI * 2);
      ctx.fill();

      // 3. Delicate glass rim
      ctx.strokeStyle = `rgba(255, 255, 255, ${(d.alpha * 0.34).toFixed(3)})`;
      ctx.lineWidth = 0.7;
      ctx.stroke();

      // 4. Crisp specular pinpoint highlight (top-left)
      ctx.fillStyle = `rgba(255, 255, 255, ${(d.alpha * 0.85).toFixed(3)})`;
      ctx.beginPath();
      ctx.arc(d.x - rx * 0.32, d.y - ry * 0.34, Math.max(0.65, rx * 0.22), 0, Math.PI * 2);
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
    const ctx = this.ctx;
    ctx.clearRect(0, 0, this.width, this.height);

    // Night sky: render stars + astronomical moon phase
    if (!this.isDay) {
      this.drawNightSkyMoon(ctx, t);
    }

    if (this.enabled) {
      this.renderThemeParticles(ctx, dt, t);
    }
    if (this.weather !== "off") {
      this.renderWeatherLayer(ctx, dt, t);
    }
  }

  private renderThemeParticles(ctx: CanvasRenderingContext2D, dt: number, t: number): void {
    for (const p of this.particles) {
      if (this.theme === "midnight") {
        // Avoid double-brightening stars if night sky already draws them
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

  private renderWeatherLayer(ctx: CanvasRenderingContext2D, dt: number, t: number): void {
    if (this.weather === "clear") {
      if (this.isDay) {
        // Warm sunlit lens glow + soft diagonal sunbeams
        const sunX = this.width * 0.84;
        const sunY = this.height * 0.08;
        const grad = ctx.createRadialGradient(sunX, sunY, 8, sunX, sunY, this.width * 0.95);
        grad.addColorStop(0, "rgba(255, 251, 225, 0.42)");
        grad.addColorStop(0.35, "rgba(253, 224, 71, 0.14)");
        grad.addColorStop(1, "rgba(255, 255, 255, 0)");
        ctx.fillStyle = grad;
        ctx.fillRect(0, 0, this.width, this.height);

        // Diagonal gentle sun rays
        ctx.save();
        ctx.translate(sunX, sunY);
        for (let i = 0; i < 3; i++) {
          const angle = 2.1 + i * 0.24 + Math.sin(t * 0.3 + i) * 0.03;
          ctx.save();
          ctx.rotate(angle);
          const rg = ctx.createLinearGradient(0, 0, this.height * 0.85, 0);
          rg.addColorStop(0, "rgba(255, 250, 220, 0.12)");
          rg.addColorStop(1, "rgba(255, 250, 220, 0)");
          ctx.fillStyle = rg;
          ctx.beginPath();
          ctx.moveTo(0, -14);
          ctx.lineTo(this.height * 0.85, -70);
          ctx.lineTo(this.height * 0.85, 70);
          ctx.lineTo(0, 14);
          ctx.closePath();
          ctx.fill();
          ctx.restore();
        }
        ctx.restore();
      }

      for (const d of this.weatherDrops) {
        d.x += (d.vx + Math.sin(t * 0.9 + d.phase) * 6) * dt;
        d.y += d.vy * dt;
        if (d.y < -15) {
          d.y = this.height * 0.85;
          d.x = Math.random() * this.width;
        }
        const glow = 0.55 + 0.45 * Math.sin(t * 1.8 + d.phase);
        ctx.fillStyle = this.isDay
          ? `rgba(255, 248, 210, ${(d.alpha * glow).toFixed(3)})`
          : `rgba(224, 231, 255, ${(d.alpha * 0.75 * glow).toFixed(3)})`;
        ctx.beginPath();
        ctx.arc(d.x, d.y, d.r, 0, Math.PI * 2);
        ctx.fill();
      }
      return;
    }

    if (this.weather === "cloudy") {
      this.drawRealisticClouds(ctx, dt);
      return;
    }

    if (this.weather === "snow") {
      for (const d of this.weatherDrops) {
        d.x += (d.vx + Math.sin(t * 1.2 + d.phase) * 26 * d.depth) * dt;
        d.y += d.vy * dt;
        if (d.y > this.height + 14) {
          d.y = -12;
          d.x = Math.random() * this.width;
        }
        if (d.x < -14) d.x = this.width + 12;
        if (d.x > this.width + 14) d.x = -12;

        const grad = ctx.createRadialGradient(d.x, d.y, 0, d.x, d.y, d.r);
        grad.addColorStop(0, `rgba(255, 255, 255, ${d.alpha.toFixed(3)})`);
        grad.addColorStop(0.65, `rgba(224, 242, 254, ${(d.alpha * 0.65).toFixed(3)})`);
        grad.addColorStop(1, "rgba(255, 255, 255, 0)");
        ctx.fillStyle = grad;
        ctx.beginPath();
        ctx.arc(d.x, d.y, d.r, 0, Math.PI * 2);
        ctx.fill();
      }
      return;
    }

    if (this.weather === "rain" || this.weather === "thunder") {
      // 1. Storm clouds drifting above
      this.drawRealisticClouds(ctx, dt);

      // 2. Falling rain streaks
      ctx.lineCap = "round";
      const streakRgb = this.isDay ? "214, 232, 250" : "186, 214, 248";
      for (const d of this.weatherDrops) {
        d.x += d.vx * dt;
        d.y += d.vy * dt;
        if (d.y > this.height + 24) {
          d.y = -20 - Math.random() * 40;
          d.x = Math.random() * (this.width + 180);
        }
        if (d.x < -30) d.x = this.width + 40;

        const dx = (d.vx / d.vy) * d.len;
        ctx.strokeStyle = `rgba(${streakRgb}, ${d.alpha.toFixed(3)})`;
        ctx.lineWidth = d.r;
        ctx.beginPath();
        ctx.moveTo(d.x, d.y);
        ctx.lineTo(d.x + dx, d.y + d.len);
        ctx.stroke();
      }

      // 3. Adhered wet glass raindrops on screen surface
      this.drawGlassRaindrops(ctx, dt);

      // 4. Thunder lightning bolts + soft atmospheric flash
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
            ctx.save();
            ctx.strokeStyle = `rgba(238, 242, 255, ${(a * 0.9).toFixed(3)})`;
            ctx.shadowColor = "rgba(165, 180, 252, 0.95)";
            ctx.shadowBlur = 14;
            ctx.lineWidth = 2.2;
            ctx.beginPath();
            b.points.forEach((pt, idx) => (idx === 0 ? ctx.moveTo(pt.x, pt.y) : ctx.lineTo(pt.x, pt.y)));
            ctx.stroke();

            ctx.lineWidth = 1.1;
            for (const br of b.branches) {
              ctx.beginPath();
              br.forEach((pt, idx) => (idx === 0 ? ctx.moveTo(pt.x, pt.y) : ctx.lineTo(pt.x, pt.y)));
              ctx.stroke();
            }
            ctx.restore();
          }
        }
        if (this.lightningAlpha > 0.005) {
          ctx.fillStyle = `rgba(224, 231, 255, ${this.lightningAlpha.toFixed(3)})`;
          ctx.fillRect(0, 0, this.width, this.height);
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
