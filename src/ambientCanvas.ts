import type { ResolvedThemeId } from "./types";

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

export class AmbientCanvas {
  private canvas: HTMLCanvasElement;
  private ctx: CanvasRenderingContext2D;
  private theme: ResolvedThemeId = "midnight";
  private enabled = true;
  private particles: Particle[] = [];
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
    this.start();
  }

  private handleResize = (): void => {
    this.resize();
    this.seedParticles();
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

  public setEnabled(enabled: boolean): void {
    this.enabled = enabled;
    if (!enabled) {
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

  private start(): void {
    this.lastTime = performance.now();
    const tick = (now: number) => {
      const dt = Math.min((now - this.lastTime) / 1000, 0.05);
      this.lastTime = now;
      if (this.enabled) {
        this.render(dt, now / 1000);
      }
      this.rafId = requestAnimationFrame(tick);
    };
    this.rafId = requestAnimationFrame(tick);
  }

  private render(dt: number, t: number): void {
    const ctx = this.ctx;
    ctx.clearRect(0, 0, this.width, this.height);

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

      // Soft floating bokeh / sunlight motes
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

  public destroy(): void {
    if (this.rafId !== null) {
      cancelAnimationFrame(this.rafId);
      this.rafId = null;
    }
    window.removeEventListener("resize", this.handleResize);
  }
}
