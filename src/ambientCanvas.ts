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
}

interface CloudWisp {
  x: number;
  y: number;
  rx: number;
  ry: number;
  vx: number;
  alpha: number;
}

export class AmbientCanvas {
  private canvas: HTMLCanvasElement;
  private ctx: CanvasRenderingContext2D;
  private theme: ResolvedThemeId = "midnight";
  private weather: ResolvedWeatherEffect = "off";
  private isDay = true;
  private enabled = true;
  private particles: Particle[] = [];
  private weatherDrops: WeatherDrop[] = [];
  private clouds: CloudWisp[] = [];
  private lightningAlpha = 0;
  private nextLightningAt = 0;
  private rafId: number | null = null;
  private width = 0;
  private height = 0;
  private lastTime = 0;

  constructor(canvas: HTMLCanvasElement) {
    this.canvas = canvas;
    const ctx = canvas.getContext("2d");
    if (!ctx) throw new Error("2D context unavailable");
    this.ctx = ctx;

    this.resize();
    window.addEventListener("resize", this.handleResize);
    this.seedParticles();
    this.seedWeather();
    this.start();
  }

  private handleResize = (): void => {
    this.resize();
    this.seedParticles();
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
    this.nextLightningAt = performance.now() / 1000 + 2.5 + Math.random() * 4;
    this.seedWeather();
  }

  public setEnabled(enabled: boolean): void {
    this.enabled = enabled;
    if (!enabled && this.weather === "off") {
      this.ctx.clearRect(0, 0, this.width, this.height);
    }
  }

  private seedParticles(): void {
    const count =
      this.theme === "midnight"
        ? 70
        : this.theme === "sakura"
          ? 34
          : this.theme === "minimal"
            ? 14
            : 28;

    this.particles = Array.from({ length: count }, () => ({
      x: Math.random() * this.width,
      y: Math.random() * this.height,
      r:
        this.theme === "midnight"
          ? 0.9 + Math.random() * 2.1
          : this.theme === "sakura"
            ? 5 + Math.random() * 6
            : 2 + Math.random() * 6,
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
      alpha: 0.25 + Math.random() * 0.65,
      phase: Math.random() * Math.PI * 2,
      rot: Math.random() * Math.PI * 2,
      vrot: (Math.random() - 0.5) * 1.8,
    }));
  }

  private seedWeather(): void {
    this.weatherDrops = [];
    this.clouds = [];

    if (this.weather === "rain" || this.weather === "thunder") {
      const count = this.weather === "thunder" ? 115 : 80;
      this.weatherDrops = Array.from({ length: count }, () => ({
        x: Math.random() * (this.width + 120),
        y: Math.random() * this.height,
        len: 14 + Math.random() * 18,
        r: 1.1 + Math.random() * 0.8,
        vx: this.weather === "thunder" ? -110 - Math.random() * 40 : -55 - Math.random() * 25,
        vy: this.weather === "thunder" ? 680 + Math.random() * 260 : 520 + Math.random() * 220,
        alpha: 0.26 + Math.random() * 0.36,
        phase: Math.random() * Math.PI * 2,
      }));
    } else if (this.weather === "snow") {
      const count = 78;
      this.weatherDrops = Array.from({ length: count }, () => ({
        x: Math.random() * this.width,
        y: Math.random() * this.height,
        len: 0,
        r: 1.8 + Math.random() * 4.2,
        vx: (Math.random() - 0.5) * 18,
        vy: 34 + Math.random() * 48,
        alpha: 0.45 + Math.random() * 0.5,
        phase: Math.random() * Math.PI * 2,
      }));
    } else if (this.weather === "cloudy") {
      this.clouds = Array.from({ length: 7 }, (_, i) => ({
        x: Math.random() * this.width,
        y: 40 + i * (this.height * 0.085) + Math.random() * 30,
        rx: 95 + Math.random() * 120,
        ry: 32 + Math.random() * 34,
        vx: 7 + Math.random() * 11,
        alpha: 0.14 + Math.random() * 0.12,
      }));
    } else if (this.weather === "clear") {
      // Warm sunlit sparkles / dust motes
      this.weatherDrops = Array.from({ length: 26 }, () => ({
        x: Math.random() * this.width,
        y: Math.random() * this.height * 0.85,
        len: 0,
        r: 2 + Math.random() * 5.5,
        vx: (Math.random() - 0.5) * 10,
        vy: -6 - Math.random() * 12,
        alpha: 0.22 + Math.random() * 0.34,
        phase: Math.random() * Math.PI * 2,
      }));
    }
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
        if (p.x < -30) {
          p.x = this.width + 20;
        }

        ctx.save();
        ctx.translate(p.x, p.y);
        ctx.rotate(p.rot);
        ctx.fillStyle = `rgba(255, 214, 232, ${(p.alpha * 0.85).toFixed(3)})`;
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
          ? `rgba(255, 224, 178, ${(p.alpha * 0.42 * pulse).toFixed(3)})`
          : this.theme === "minimal"
            ? `rgba(99, 102, 241, ${(p.alpha * 0.14 * pulse).toFixed(3)})`
            : `rgba(255, 255, 255, ${(p.alpha * 0.36 * pulse).toFixed(3)})`;

      ctx.fillStyle = color;
      ctx.beginPath();
      ctx.arc(p.x, p.y, p.r * 1.35, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  private renderWeatherLayer(ctx: CanvasRenderingContext2D, dt: number, t: number): void {
    if (this.weather === "clear") {
      // Soft diagonal sunbeam glow from top-right (or cool moonlight glow at night)
      const grad = ctx.createRadialGradient(
        this.width * 0.85,
        this.height * 0.08,
        10,
        this.width * 0.85,
        this.height * 0.08,
        this.width * 0.95
      );
      if (this.isDay) {
        grad.addColorStop(0, "rgba(255, 247, 205, 0.36)");
        grad.addColorStop(0.45, "rgba(253, 224, 71, 0.12)");
        grad.addColorStop(1, "rgba(255, 255, 255, 0)");
      } else {
        grad.addColorStop(0, "rgba(199, 210, 254, 0.24)");
        grad.addColorStop(0.5, "rgba(129, 140, 248, 0.08)");
        grad.addColorStop(1, "rgba(255, 255, 255, 0)");
      }
      ctx.fillStyle = grad;
      ctx.fillRect(0, 0, this.width, this.height);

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
          : `rgba(224, 231, 255, ${(d.alpha * glow).toFixed(3)})`;
        ctx.beginPath();
        ctx.arc(d.x, d.y, d.r, 0, Math.PI * 2);
        ctx.fill();
      }
      return;
    }

    if (this.weather === "cloudy") {
      for (const c of this.clouds) {
        c.x += c.vx * dt;
        if (c.x - c.rx > this.width + 40) {
          c.x = -c.rx - 40;
        }
        const g = ctx.createRadialGradient(c.x, c.y, c.ry * 0.2, c.x, c.y, c.rx);
        g.addColorStop(0, `rgba(241, 245, 249, ${c.alpha.toFixed(3)})`);
        g.addColorStop(0.65, `rgba(226, 232, 240, ${(c.alpha * 0.45).toFixed(3)})`);
        g.addColorStop(1, "rgba(226, 232, 240, 0)");
        ctx.fillStyle = g;
        ctx.beginPath();
        ctx.ellipse(c.x, c.y, c.rx, c.ry, 0, 0, Math.PI * 2);
        ctx.fill();
      }
      return;
    }

    if (this.weather === "snow") {
      for (const d of this.weatherDrops) {
        d.x += (d.vx + Math.sin(t * 1.3 + d.phase) * 24) * dt;
        d.y += d.vy * dt;
        if (d.y > this.height + 14) {
          d.y = -12;
          d.x = Math.random() * this.width;
        }
        if (d.x < -14) d.x = this.width + 12;
        if (d.x > this.width + 14) d.x = -12;

        const grad = ctx.createRadialGradient(d.x, d.y, 0, d.x, d.y, d.r);
        grad.addColorStop(0, `rgba(255, 255, 255, ${d.alpha.toFixed(3)})`);
        grad.addColorStop(0.7, `rgba(224, 242, 254, ${(d.alpha * 0.65).toFixed(3)})`);
        grad.addColorStop(1, "rgba(255, 255, 255, 0)");
        ctx.fillStyle = grad;
        ctx.beginPath();
        ctx.arc(d.x, d.y, d.r, 0, Math.PI * 2);
        ctx.fill();
      }
      return;
    }

    if (this.weather === "rain" || this.weather === "thunder") {
      ctx.lineCap = "round";
      for (const d of this.weatherDrops) {
        d.x += d.vx * dt;
        d.y += d.vy * dt;
        if (d.y > this.height + 24) {
          d.y = -20 - Math.random() * 40;
          d.x = Math.random() * (this.width + 160);
        }
        if (d.x < -30) {
          d.x = this.width + 40;
        }

        const dx = (d.vx / d.vy) * d.len;
        ctx.strokeStyle = `rgba(191, 219, 254, ${d.alpha.toFixed(3)})`;
        ctx.lineWidth = d.r;
        ctx.beginPath();
        ctx.moveTo(d.x, d.y);
        ctx.lineTo(d.x + dx, d.y + d.len);
        ctx.stroke();
      }

      if (this.weather === "thunder") {
        if (t >= this.nextLightningAt) {
          this.lightningAlpha = 0.42 + Math.random() * 0.25;
          this.nextLightningAt = t + 4.5 + Math.random() * 7;
        }
        if (this.lightningAlpha > 0.005) {
          ctx.fillStyle = `rgba(224, 231, 255, ${this.lightningAlpha.toFixed(3)})`;
          ctx.fillRect(0, 0, this.width, this.height);
          this.lightningAlpha *= Math.pow(0.04, dt);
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
