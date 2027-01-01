export type EyeAvatarExpression =
  | "normal"
  | "happy"
  | "surprised"
  | "focused"
  | "cheer"
  | "miss";

export type EyeAvatarScreenState = "title" | "play" | "result";

export type EyeAvatarPose =
  | "idle"
  | "wink_left"
  | "wink_right"
  | "sparkle"
  | "shy"
  | "sleepy"
  | "dizzy"
  | "tickle"
  | "look_around";

export type EyeAvatarWeather =
  | "off"
  | "clear"
  | "partly_cloudy"
  | "cloudy"
  | "fog"
  | "drizzle"
  | "rain"
  | "heavy_rain"
  | "freezing_rain"
  | "snow"
  | "heavy_snow"
  | "thunder";

export interface Live2DEyeAvatarOptions {
  /** アバターを描画するコンテナ要素 */
  container: HTMLElement;
  /** マウスカーソルへの視線追従を有効にするか（既定: true） */
  trackMouse?: boolean;
  /** 自動キョロキョロ視線アニメーションを有効にするか（既定: false） */
  autoGaze?: boolean;
  /** 左右反転して描画するか（既定: false） */
  flipX?: boolean;
  /** 線の色（省略時はコンテナ文字色または #2F2F2F） */
  strokeColor?: string;
  /** キャンバスの論理幅（省略時はコンテナ幅に自動フィット） */
  width?: number;
  /** キャンバスの論理高さ（省略時はコンテナ高さに自動フィット） */
  height?: number;
}

interface EyeParticle {
  kind: "sparkle" | "heart" | "zzz" | "snowClump" | "dropFall" | "spark";
  x: number;
  y: number;
  vx: number;
  vy: number;
  size: number;
  life: number;
  maxLife: number;
  rot: number;
  color: string;
}

interface LidDrop {
  mirror: boolean;
  progress: number; // 0..1 で膨らんでポタッと落ちる
  speed: number;
  r: number;
}

// 元イラスト (2000 x 1500) 基準の精密座標
// 下向き基準の正面（ベースライン）を採用
const VIEW = { x: 140, y: 440, w: 1720, h: 640 };

const LEFT_EYE = {
  outerX: 260,
  outerY: 752,
  ctrlX: 530,
  ctrlY: 532,
  innerX: 788,
  innerY: 788,
  pupilCx: 540,
  pupilCy: 797,
  pupilR: 115,
  lidStroke: 28,
  lowerLidStroke: 18,
  pupilStroke: 26,
};

const AUTO_SEQUENCE: ReadonlyArray<{ x: number; y: number; dur: number }> = [
  { x: 0, y: 0, dur: 1.4 },
  { x: -1.0, y: 0.0, dur: 1.3 },
  { x: 1.0, y: 0.0, dur: 1.3 },
  { x: 0.0, y: -1.0, dur: 1.3 },
  { x: 0.0, y: 1.0, dur: 1.3 },
  { x: -0.75, y: -0.55, dur: 1.1 },
  { x: 0.75, y: 0.45, dur: 1.1 },
  { x: 0, y: 0, dur: 1.5 },
];

function clamp(v: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, v));
}

function lerp(a: number, b: number, t: number): number {
  return a + (b - a) * t;
}

export class Live2DEyeAvatar {
  private container: HTMLElement;
  private canvas: HTMLCanvasElement;
  private ctx: CanvasRenderingContext2D;
  private trackMouse: boolean;
  private autoGaze: boolean;
  private flipX: boolean;
  private customStrokeColor: string | null;
  private fixedWidth?: number;
  private fixedHeight?: number;

  private rafId: number | null = null;
  private lastTime = 0;
  private elapsed = 0;
  private destroyed = false;

  // 視線 [-1, 1]（x: 左-1〜右+1, y: 上-1〜下+1）
  private gazeX = 0;
  private gazeY = 0;
  private targetGazeX = 0;
  private targetGazeY = 0;
  private manualGazeTimer = 0;

  // 瞬き [0 (開) .. 1 (閉)]
  private blink = 0;
  private blinkActive = false;
  private blinkT = 0;
  private blinkDur = 0.21;
  private doubleBlinkQueued = false;
  private nextBlinkIn = 2.4;

  // 自動視線シーケンス
  private autoStepIdx = 0;
  private autoTimer = 1.2;

  // Live2D風リアクション用スプリング状態
  private offsetY = 0;
  private offsetYVel = 0;
  private shakeX = 0;
  private shakeXVel = 0;
  private tilt = 0;
  private tiltVel = 0;

  // 表情・アクティブポーズ
  private baseExpression: EyeAvatarExpression = "normal";
  private tempExpression: EyeAvatarExpression | null = null;
  private tempExpressionTimer = 0;
  private comboCount = 0;

  private activePose: EyeAvatarPose = "idle";
  private poseElapsed = 0;
  private poseDuration = 0;
  private particles: EyeParticle[] = [];

  // 天候リアクション状態（キャラクター自身の変化のみ）
  private weather: EyeAvatarWeather = "off";
  private weatherElapsed = 0;
  private snowPile = 0;
  private snowShakeTimer = 0;
  private fogCycle = 0;
  private fogSquint = 0;
  private rainShakeTimer = 0;
  private rainShakeCooldown = 5.0;
  private thunderTimer = 2.4;
  private thunderFlash = 0;
  private clearSparkleCooldown = 3.5;
  private lidDrops: LidDrop[] = [];
  private dropAccum = 0;
  private weatherShakeX = 0;
  private weatherTilt = 0;

  private resizeObserver: ResizeObserver | null = null;
  private onMouseMoveBound: (e: MouseEvent) => void;
  private onWindowResizeBound: () => void;

  constructor(options: Live2DEyeAvatarOptions) {
    this.container = options.container;
    this.trackMouse = options.trackMouse ?? true;
    this.autoGaze = options.autoGaze ?? false;
    this.flipX = options.flipX ?? false;
    this.customStrokeColor = options.strokeColor ?? null;
    this.fixedWidth = options.width;
    this.fixedHeight = options.height;

    this.canvas = document.createElement("canvas");
    this.canvas.style.width = "100%";
    this.canvas.style.height = "100%";
    this.canvas.style.display = "block";
    this.container.appendChild(this.canvas);

    const ctx = this.canvas.getContext("2d");
    if (!ctx) {
      throw new Error("2D Canvas context is not available");
    }
    this.ctx = ctx;

    this.onMouseMoveBound = this.handleMouseMove.bind(this);
    this.onWindowResizeBound = this.updateCanvasSize.bind(this);

    if (this.trackMouse) {
      window.addEventListener("mousemove", this.onMouseMoveBound, { passive: true });
    }
    window.addEventListener("resize", this.onWindowResizeBound, { passive: true });
    if (typeof ResizeObserver !== "undefined") {
      this.resizeObserver = new ResizeObserver(() => this.updateCanvasSize());
      this.resizeObserver.observe(this.container);
    }

    this.updateCanvasSize();
    this.lastTime = performance.now();
    this.loop(this.lastTime);
  }

  private updateCanvasSize(): void {
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const w = this.fixedWidth ?? Math.max(100, this.container.clientWidth || 320);
    const h = this.fixedHeight ?? Math.max(60, this.container.clientHeight || 140);
    this.canvas.width = Math.round(w * dpr);
    this.canvas.height = Math.round(h * dpr);
  }

  private handleMouseMove(e: MouseEvent): void {
    if (!this.trackMouse || this.autoGaze) return;
    this.lookAtClientPoint(e.clientX, e.clientY);
  }

  private resolveStrokeColor(): string {
    if (this.customStrokeColor) return this.customStrokeColor;
    const style = getComputedStyle(this.container);
    const color = style.color?.trim();
    return color && color !== "rgba(0, 0, 0, 0)" ? color : "#2F2F2F";
  }

  // =========================================================================
  // 公開 API（Live2DAvatar 互換 ＋ 視線・かわいいモーション・天候・タップ）
  // =========================================================================

  /** 視線方向を直接指定する（x: -1左〜+1右, y: -1上〜+1下） */
  public setGaze(x: number, y: number, holdSeconds = 0): void {
    this.targetGazeX = clamp(x, -1, 1);
    this.targetGazeY = clamp(y, -1, 1);
    if (holdSeconds > 0) {
      this.manualGazeTimer = holdSeconds;
    }
  }

  /** 画面上のクライアント座標（押されたキーやカーソルなど）へ視線を向ける */
  public lookAtClientPoint(clientX: number, clientY: number): void {
    const rect = this.canvas.getBoundingClientRect();
    if (rect.width <= 0 || rect.height <= 0) return;
    const cx = rect.left + rect.width * 0.5;
    const cy = rect.top + rect.height * 0.5;
    this.targetGazeX = clamp((clientX - cx) / 360, -1, 1);
    this.targetGazeY = clamp((clientY - cy) / 260, -1, 1);
    this.manualGazeTimer = 1.6;
  }

  /** 瞬きを即時再生する */
  public triggerBlink(doubleChance = false): void {
    if (this.blinkActive) return;
    this.blinkActive = true;
    this.blinkT = 0;
    this.blinkDur = 0.21;
    this.doubleBlinkQueued = doubleChance && Math.random() < 0.25;
  }

  /** ウィンク（片目だけキュッと閉じて小首を傾げる） */
  public playWink(side: "left" | "right" = "right", durationMs = 1900): void {
    this.activePose = side === "left" ? "wink_left" : "wink_right";
    this.poseElapsed = 0;
    this.poseDuration = Math.max(0.8, durationMs / 1000);
    this.tempExpression = null;
    this.tempExpressionTimer = 0;
    this.offsetYVel -= 140;
    this.spawnSparkles(3);
  }

  /** キラキラ目（瞳に星が輝いてワクワク弾む） */
  public playSparkle(durationMs = 2400): void {
    this.activePose = "sparkle";
    this.poseElapsed = 0;
    this.poseDuration = Math.max(1.0, durationMs / 1000);
    this.tempExpression = null;
    this.tempExpressionTimer = 0;
    this.offsetYVel -= 180;
    this.spawnSparkles(5);
  }

  /** 照れ（目の下に斜線チーク /// が出てモジモジ揺れる） */
  public playShy(durationMs = 2600): void {
    this.activePose = "shy";
    this.poseElapsed = 0;
    this.poseDuration = Math.max(1.2, durationMs / 1000);
    this.tempExpression = null;
    this.tempExpressionTimer = 0;
    this.spawnHearts(4);
  }

  /** うとうと居眠り（半目〜閉じ目でコックリ Zzz → 最後にハッと飛び起きる） */
  public playSleepy(durationMs = 4000): void {
    this.activePose = "sleepy";
    this.poseElapsed = 0;
    this.poseDuration = Math.max(2.4, durationMs / 1000);
    this.tempExpression = null;
    this.tempExpressionTimer = 0;
    this.spawnZzz();
  }

  /** ぐるぐる目（コミカルに目が回ってフラフラ揺れる） */
  public playDizzy(durationMs = 2400): void {
    this.activePose = "dizzy";
    this.poseElapsed = 0;
    this.poseDuration = Math.max(1.2, durationMs / 1000);
    this.tempExpression = null;
    this.tempExpressionTimer = 0;
    this.shakeXVel += 320;
  }

  /** くすぐったい（> < の閉じ目でクスクス小刻みに揺れる） */
  public playTickle(durationMs = 1800): void {
    this.activePose = "tickle";
    this.poseElapsed = 0;
    this.poseDuration = Math.max(0.9, durationMs / 1000);
    this.tempExpression = null;
    this.tempExpressionTimer = 0;
    this.offsetYVel -= 120;
    this.spawnSparkles(3);
  }

  /** キョロキョロ探す（左右上下をリズミカルに見回す） */
  public playLookAround(durationMs = 2800): void {
    this.activePose = "look_around";
    this.poseElapsed = 0;
    this.poseDuration = Math.max(1.6, durationMs / 1000);
    this.tempExpression = null;
    this.tempExpressionTimer = 0;
  }

  /** タップ／クリック位置に応じた部位別リアクションを自動再生する */
  public onTapPoint(clientX: number, clientY: number): EyeAvatarPose {
    const rect = this.canvas.getBoundingClientRect();
    if (rect.width <= 0 || rect.height <= 0) {
      this.playWink("right");
      return "wink_right";
    }
    const relX = clamp((clientX - rect.left) / rect.width, 0, 1);
    if (relX < 0.36) {
      this.playWink("left");
      return "wink_left";
    }
    if (relX > 0.64) {
      this.playWink("right");
      return "wink_right";
    }
    const r = Math.random();
    if (r < 0.3) {
      this.playSparkle();
      return "sparkle";
    }
    if (r < 0.58) {
      this.playTickle();
      return "tickle";
    }
    if (r < 0.82) {
      this.playShy();
      return "shy";
    }
    this.playDizzy();
    return "dizzy";
  }

  /** 天候連動アニメーションを設定する（キャラクター自身の変化のみ） */
  public setWeather(weather: EyeAvatarWeather): void {
    if (this.weather === weather) return;
    this.weather = weather;
    this.weatherElapsed = 0;
    this.snowShakeTimer = 0;
    this.rainShakeTimer = 0;
    this.thunderFlash = 0;
    this.fogSquint = 0;
    this.fogCycle = 0;
    this.lidDrops = [];
    this.dropAccum = 0;

    if (weather === "snow" || weather === "heavy_snow") {
      this.snowPile = weather === "heavy_snow" ? 0.35 : 0.24;
    } else {
      this.snowPile = 0;
    }

    if (weather === "fog") {
      this.fogCycle = 1.0;
      this.fogSquint = 0.25;
    } else if (weather === "thunder") {
      this.thunderTimer = 1.2;
    } else if (weather === "clear") {
      this.clearSparkleCooldown = 1.5;
      this.spawnSparkles(2);
    } else if (
      weather === "drizzle" ||
      weather === "rain" ||
      weather === "heavy_rain" ||
      weather === "freezing_rain"
    ) {
      this.rainShakeCooldown = 4.5;
      this.spawnLidDrop();
    }
  }

  public getWeather(): EyeAvatarWeather {
    return this.weather;
  }

  /** 現在の天候に応じたリアクションを即時トリガーする */
  public triggerWeatherAction(): void {
    switch (this.weather) {
      case "snow":
      case "heavy_snow":
        this.startSnowShakeOff();
        break;
      case "fog":
        this.fogCycle = 6.8;
        this.fogSquint = 0;
        this.triggerBlink(true);
        break;
      case "drizzle":
      case "rain":
      case "heavy_rain":
      case "freezing_rain":
        this.rainShakeTimer = 0.52;
        this.lidDrops = [];
        this.spawnLidDropBurst();
        break;
      case "thunder":
        this.triggerThunderShock();
        break;
      case "clear":
        this.spawnSparkles(4);
        this.triggerBlink(true);
        break;
      default:
        this.triggerBlink(false);
        break;
    }
  }

  /** 正解キー入力時 */
  public onKeyHit(combo?: number): void {
    this.comboCount = typeof combo === "number" ? combo : this.comboCount + 1;
    this.offsetYVel += 120;
    const dir = this.comboCount % 2 === 0 ? 1 : -1;
    this.tiltVel += dir * 0.22;
    if (this.comboCount > 0 && this.comboCount % 15 === 0) {
      this.setExpression("happy", 900);
    }
  }

  /** ミスタイプ時 */
  public onKeyMiss(): void {
    this.comboCount = 0;
    this.shakeXVel += 420;
    this.setExpression("miss", 750);
  }

  /** 1問クリア時 */
  public onWordComplete(): void {
    this.offsetYVel -= 220;
    this.setExpression("happy", 1200);
    this.triggerBlink(false);
  }

  /** セッション終了時 */
  public onSessionComplete(accuracy = 100): void {
    this.offsetYVel -= 260;
    this.setExpression(accuracy >= 85 ? "happy" : "cheer", 2200);
  }

  /** 表情の一時変更 */
  public setExpression(expr: EyeAvatarExpression, durationMs?: number): void {
    if (durationMs && durationMs > 0) {
      this.tempExpression = expr;
      this.tempExpressionTimer = durationMs / 1000;
    } else {
      this.baseExpression = expr;
      this.tempExpression = null;
      this.tempExpressionTimer = 0;
    }
  }

  /** 画面状態連動 */
  public setScreenState(state: EyeAvatarScreenState): void {
    if (state === "play") {
      this.baseExpression = "focused";
    } else if (state === "result") {
      this.baseExpression = "happy";
    } else {
      this.baseExpression = "normal";
    }
  }

  /** 自動キョロキョロ視線 ON/OFF */
  public setAutoGaze(enabled: boolean): void {
    this.autoGaze = enabled;
    if (enabled) {
      this.autoTimer = 0.2;
    }
  }

  /** マウス視線追従 ON/OFF */
  public setTrackMouse(enabled: boolean): void {
    if (this.trackMouse === enabled) return;
    this.trackMouse = enabled;
    if (enabled) {
      window.addEventListener("mousemove", this.onMouseMoveBound, { passive: true });
    } else {
      window.removeEventListener("mousemove", this.onMouseMoveBound);
    }
  }

  /** 左右反転 ON/OFF */
  public setFlipX(flipped: boolean): void {
    this.flipX = flipped;
  }

  /** 線の色を変更（null で自動） */
  public setStrokeColor(color: string | null): void {
    this.customStrokeColor = color;
  }

  /** リソース解放 */
  public destroy(): void {
    this.destroyed = true;
    if (this.rafId !== null) {
      cancelAnimationFrame(this.rafId);
      this.rafId = null;
    }
    window.removeEventListener("mousemove", this.onMouseMoveBound);
    window.removeEventListener("resize", this.onWindowResizeBound);
    this.resizeObserver?.disconnect();
    this.resizeObserver = null;
    this.canvas.remove();
  }

  // =========================================================================
  // パーティクル生成ヘルパー
  // =========================================================================

  private spawnSparkles(count: number): void {
    const colors = ["#fbbf24", "#60a5fa", "#f472b6"];
    for (let i = 0; i < count; i++) {
      this.particles.push({
        kind: "sparkle",
        x: 350 + Math.random() * 1300,
        y: 540 + Math.random() * 340,
        vx: (Math.random() - 0.5) * 90,
        vy: -70 - Math.random() * 70,
        size: 24 + Math.random() * 16,
        life: 0,
        maxLife: 0.95 + Math.random() * 0.45,
        rot: Math.random() * Math.PI,
        color: colors[i % colors.length],
      });
    }
  }

  private spawnHearts(count: number): void {
    const colors = ["#fb7185", "#f472b6", "#fda4af"];
    for (let i = 0; i < count; i++) {
      this.particles.push({
        kind: "heart",
        x: 420 + Math.random() * 1160,
        y: 560 + Math.random() * 240,
        vx: (Math.random() - 0.5) * 70,
        vy: -80 - Math.random() * 60,
        size: 32 + Math.random() * 18,
        life: 0,
        maxLife: 1.2 + Math.random() * 0.5,
        rot: (Math.random() - 0.5) * 0.35,
        color: colors[i % colors.length],
      });
    }
  }

  private spawnZzz(): void {
    this.particles.push({
      kind: "zzz",
      x: 1620 + (Math.random() - 0.5) * 80,
      y: 570 + (Math.random() - 0.5) * 40,
      vx: 35 + Math.random() * 25,
      vy: -75 - Math.random() * 30,
      size: 56 + Math.random() * 18,
      life: 0,
      maxLife: 1.5,
      rot: -0.1,
      color: "#60a5fa",
    });
  }

  private spawnLidDrop(): void {
    this.lidDrops.push({
      mirror: Math.random() < 0.5,
      progress: 0,
      speed: 0.38 + Math.random() * 0.25,
      r: 18 + Math.random() * 7,
    });
  }

  private spawnLidDropBurst(): void {
    for (let i = 0; i < 6; i++) {
      const mirror = i % 2 === 0;
      const dir = mirror ? 1 : -1;
      this.particles.push({
        kind: "dropFall",
        x: mirror ? 1480 + (Math.random() - 0.5) * 260 : 520 + (Math.random() - 0.5) * 260,
        y: 660 + Math.random() * 80,
        vx: dir * (160 + Math.random() * 180),
        vy: -140 - Math.random() * 140,
        size: 16 + Math.random() * 8,
        life: 0,
        maxLife: 0.65,
        rot: 0,
        color: "#7dd3fc",
      });
    }
  }

  private startSnowShakeOff(): void {
    if (this.snowShakeTimer > 0) return;
    this.snowShakeTimer = 0.68;
    this.offsetYVel -= 140;
    const count = Math.round(8 + this.snowPile * 10);
    for (let i = 0; i < count; i++) {
      const isRight = i % 2 === 0;
      const dir = isRight ? 1 : -1;
      this.particles.push({
        kind: "snowClump",
        x: (isRight ? 1470 : 530) + (Math.random() - 0.5) * 320,
        y: 620 + Math.random() * 40,
        vx: dir * (140 + Math.random() * 240) + (Math.random() - 0.5) * 80,
        vy: -180 - Math.random() * 180,
        size: 16 + Math.random() * 16,
        life: 0,
        maxLife: 0.85 + Math.random() * 0.45,
        rot: Math.random() * Math.PI * 2,
        color: "#ffffff",
      });
    }
    this.snowPile = 0;
  }

  private triggerThunderShock(): void {
    this.thunderFlash = 1.0;
    this.offsetYVel -= 340;
    this.setExpression("surprised", 1200);
    for (let i = 0; i < 6; i++) {
      const isRight = i % 2 === 0;
      const ang = (Math.PI * 2 * i) / 6 + Math.random() * 0.4;
      this.particles.push({
        kind: "spark",
        x: (isRight ? 1470 : 530) + Math.cos(ang) * 260,
        y: 740 + Math.sin(ang) * 180,
        vx: Math.cos(ang) * 90,
        vy: Math.sin(ang) * 90,
        size: 32 + Math.random() * 18,
        life: 0,
        maxLife: 0.55,
        rot: Math.random() * Math.PI,
        color: "#facc15",
      });
    }
  }

  // =========================================================================
  // アニメーションループ
  // =========================================================================

  private getActiveExpression(): EyeAvatarExpression {
    return this.tempExpression ?? this.baseExpression;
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

  private loop(now: number): void {
    if (this.destroyed) return;
    this.rafId = requestAnimationFrame((t) => this.loop(t));
    if (this.paused || document.hidden) {
      this.lastTime = now;
      return;
    }
    const minIntervalMs = 1000 / this.maxFps - 1.5;
    const elapsedMs = now - this.lastTime;
    if (elapsedMs < minIntervalMs) return;

    const dt = Math.min(elapsedMs / 1000, 0.06);
    this.lastTime = now;

    this.update(dt);
    this.render();
  }

  private update(dt: number): void {
    this.elapsed += dt;

    if (this.tempExpressionTimer > 0) {
      this.tempExpressionTimer -= dt;
      if (this.tempExpressionTimer <= 0) {
        this.tempExpression = null;
        this.tempExpressionTimer = 0;
      }
    }

    if (this.manualGazeTimer > 0) {
      this.manualGazeTimer = Math.max(0, this.manualGazeTimer - dt);
    }

    // アクティブポーズ進行
    if (this.activePose !== "idle") {
      const prev = this.poseElapsed;
      this.poseElapsed += dt;
      if (this.activePose === "sleepy") {
        if (prev < 1.1 && this.poseElapsed >= 1.1) this.spawnZzz();
        if (prev < 2.2 && this.poseElapsed >= 2.2) this.spawnZzz();
        const wakeAt = Math.max(1.5, this.poseDuration - 0.8);
        if (prev < wakeAt && this.poseElapsed >= wakeAt) {
          this.offsetYVel -= 320;
          this.tempExpression = "surprised";
          this.tempExpressionTimer = 0.8;
        }
      } else if (this.activePose === "shy") {
        if (prev < 1.1 && this.poseElapsed >= 1.1) this.spawnHearts(2);
      } else if (this.activePose === "sparkle") {
        if (prev < 1.0 && this.poseElapsed >= 1.0) this.spawnSparkles(3);
      }

      if (this.poseElapsed >= this.poseDuration) {
        this.activePose = "idle";
        this.poseElapsed = 0;
        this.poseDuration = 0;
      }
    }

    this.updateWeather(dt);

    if (this.autoGaze && this.activePose === "idle") {
      this.autoTimer -= dt;
      if (this.autoTimer <= 0) {
        const step = AUTO_SEQUENCE[this.autoStepIdx % AUTO_SEQUENCE.length];
        this.targetGazeX = step.x;
        this.targetGazeY = step.y;
        this.autoTimer = step.dur;
        this.autoStepIdx++;
      }
    }

    // 視線の決定（ポーズ・天候によるオーバーライド）
    let gxTarget = this.flipX ? -this.targetGazeX : this.targetGazeX;
    let gyTarget = this.targetGazeY;

    if (this.activePose === "shy") {
      gxTarget = 0.6 * Math.sin(this.poseElapsed * 1.5);
      gyTarget = 0.55;
    } else if (this.activePose === "wink_left" || this.activePose === "wink_right") {
      gxTarget = 0;
      gyTarget = -0.05;
    } else if (this.activePose === "look_around") {
      const p = (this.poseElapsed / this.poseDuration) * 4;
      if (p < 1) {
        gxTarget = -0.95;
        gyTarget = -0.1;
      } else if (p < 2) {
        gxTarget = 0.95;
        gyTarget = -0.1;
      } else if (p < 3) {
        gxTarget = 0;
        gyTarget = -0.85;
      } else {
        gxTarget = 0;
        gyTarget = 0.85;
      }
    } else if (this.activePose === "idle" && this.weather === "fog" && this.fogSquint > 0.45) {
      gxTarget = Math.sin(this.weatherElapsed * 2.8) * 0.78;
      gyTarget = 0.1;
    }

    const followRate = 1 - Math.exp(-11 * dt);
    this.gazeX += (gxTarget - this.gazeX) * followRate;
    this.gazeY += (gyTarget - this.gazeY) * followRate;

    // バネ物理（うなずき・シェイク・傾き）
    this.offsetYVel += (-180 * this.offsetY - 16 * this.offsetYVel) * dt;
    this.offsetY += this.offsetYVel * dt;

    this.shakeXVel += (-280 * this.shakeX - 14 * this.shakeXVel) * dt;
    this.shakeX += this.shakeXVel * dt;

    this.tiltVel += (-140 * this.tilt - 14 * this.tiltVel) * dt;
    this.tilt += this.tiltVel * dt;

    // 自然な瞬き
    if (this.blinkActive) {
      this.blinkT += dt;
      const p = this.blinkT / this.blinkDur;
      if (p >= 1) {
        this.blink = 0;
        this.blinkActive = false;
        if (this.doubleBlinkQueued) {
          this.doubleBlinkQueued = false;
          this.nextBlinkIn = 0.14;
        } else {
          this.nextBlinkIn = 2.4 + Math.random() * 2.6;
        }
      } else if (p < 0.38) {
        const t = p / 0.38;
        this.blink = t * t * (3 - 2 * t);
      } else {
        const t = (p - 0.38) / 0.62;
        this.blink = 1 - (1 - Math.pow(1 - t, 2.2));
      }
    } else {
      this.nextBlinkIn -= dt;
      if (this.nextBlinkIn <= 0 && this.activePose === "idle") {
        this.triggerBlink(true);
      }
    }

    // パーティクル更新
    for (let i = this.particles.length - 1; i >= 0; i--) {
      const p = this.particles[i];
      p.life += dt;
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      if (p.kind === "snowClump" || p.kind === "dropFall") {
        p.vy += 650 * dt;
      }
      if (p.life >= p.maxLife) {
        this.particles.splice(i, 1);
      }
    }
  }

  private updateWeather(dt: number): void {
    this.weatherElapsed += dt;
    const isPoseBusy = this.activePose !== "idle";

    let targetShakeX = 0;
    let targetTilt = 0;

    // 1. 雪・大雪：上まぶたに雪が積もる → 満タンでブルブル払い落とし
    if (this.weather === "snow" || this.weather === "heavy_snow") {
      const isHeavy = this.weather === "heavy_snow";
      if (this.snowShakeTimer > 0) {
        this.snowShakeTimer = Math.max(0, this.snowShakeTimer - dt);
        const env = Math.sin((this.snowShakeTimer / 0.68) * Math.PI);
        targetShakeX = Math.sin(this.weatherElapsed * 44) * 32 * env;
        targetTilt = Math.sin(this.weatherElapsed * 44) * 0.08 * env;
      } else {
        this.snowPile = Math.min(1, this.snowPile + (isHeavy ? 0.2 : 0.12) * dt);
        const shiver = Math.max(0, Math.sin(this.weatherElapsed * 1.5) - 0.65) / 0.35;
        targetShakeX = Math.sin(this.weatherElapsed * 52) * 8 * shiver;
        if (this.snowPile >= 1 && !isPoseBusy) {
          this.startSnowShakeOff();
        }
      }
    } else {
      this.snowPile = Math.max(0, this.snowPile - dt * 1.5);
    }

    // 2. 霧：細目でキョロキョロ＆「？」→ パチパチ瞬きでクリア
    if (this.weather === "fog") {
      this.fogCycle += dt;
      if (this.fogCycle < 3.0) {
        this.fogSquint = lerp(this.fogSquint, clamp(this.fogCycle / 2.6, 0, 0.85), clamp(dt * 4, 0, 1));
      } else if (this.fogCycle < 6.6) {
        this.fogSquint = lerp(this.fogSquint, 0.85, clamp(dt * 4, 0, 1));
        if (!isPoseBusy) {
          targetTilt = Math.sin((this.fogCycle - 3.0) * 2.4) * 0.08;
        }
      } else if (this.fogCycle < 8.4) {
        if (this.fogSquint > 0.4 && !isPoseBusy) {
          this.triggerBlink(true);
        }
        this.fogSquint = Math.max(0, this.fogSquint - dt * 2.6);
      } else {
        this.fogCycle = 0;
      }
    } else {
      this.fogSquint = Math.max(0, this.fogSquint - dt * 2.5);
    }

    // 3. 雨系：上まぶたの端から大きめの雫がポタッと落ちる
    const isRainy =
      this.weather === "drizzle" ||
      this.weather === "rain" ||
      this.weather === "heavy_rain" ||
      this.weather === "freezing_rain";
    if (isRainy) {
      const intensity =
        this.weather === "heavy_rain" ? 1.8 : this.weather === "rain" || this.weather === "freezing_rain" ? 1.0 : 0.5;
      if (this.rainShakeTimer > 0) {
        this.rainShakeTimer = Math.max(0, this.rainShakeTimer - dt);
        const env = Math.sin((this.rainShakeTimer / 0.52) * Math.PI);
        targetShakeX = Math.sin(this.weatherElapsed * 42) * 28 * env;
        targetTilt = Math.sin(this.weatherElapsed * 42) * 0.065 * env;
      } else {
        if (this.weather === "heavy_rain" || this.weather === "freezing_rain") {
          this.rainShakeCooldown -= dt;
          if (this.rainShakeCooldown <= 0 && !isPoseBusy) {
            this.rainShakeTimer = 0.52;
            this.lidDrops = [];
            this.spawnLidDropBurst();
            this.rainShakeCooldown = 5.2 + Math.random() * 2.4;
          }
        }
        if (this.weather === "freezing_rain") {
          const shiver = Math.max(0, Math.sin(this.weatherElapsed * 1.8) - 0.55) / 0.45;
          targetShakeX = Math.sin(this.weatherElapsed * 54) * 9 * shiver;
        }
      }

      const maxDrops = this.weather === "heavy_rain" ? 2 : 1;
      this.dropAccum += dt * 0.55 * intensity;
      while (this.dropAccum >= 1) {
        this.dropAccum -= 1;
        if (this.lidDrops.length < maxDrops) {
          this.spawnLidDrop();
        }
      }
    }

    for (let i = this.lidDrops.length - 1; i >= 0; i--) {
      const d = this.lidDrops[i];
      d.progress += d.speed * dt;
      if (d.progress >= 1) {
        const dropX = d.mirror ? 2000 - LEFT_EYE.outerX : LEFT_EYE.outerX;
        this.particles.push({
          kind: "dropFall",
          x: dropX,
          y: LEFT_EYE.outerY + 28,
          vx: (Math.random() - 0.5) * 30,
          vy: 60,
          size: d.r,
          life: 0,
          maxLife: 0.7,
          rot: 0,
          color: "#7dd3fc",
        });
        this.lidDrops.splice(i, 1);
      }
    }

    // 4. 雷：周期的にビクッと飛び上がり＋静電気スパーク（別モーション再生中は待機）
    if (this.weather === "thunder") {
      this.thunderTimer -= dt;
      if (this.thunderTimer <= 0 && !isPoseBusy) {
        this.triggerThunderShock();
        this.thunderTimer = 4.6 + Math.random() * 2.8;
      }
    }
    if (this.thunderFlash > 0) {
      this.thunderFlash = Math.max(0, this.thunderFlash - dt * 1.5);
      if (this.thunderFlash > 0.35) {
        targetShakeX = Math.sin(this.weatherElapsed * 64) * 14 * this.thunderFlash;
      }
    }

    // 5. 晴れ：ときどきご機嫌にキラキラ
    if (this.weather === "clear") {
      this.clearSparkleCooldown -= dt;
      if (this.clearSparkleCooldown <= 0) {
        this.spawnSparkles(2);
        this.clearSparkleCooldown = 4.2 + Math.random() * 2.4;
      }
    }

    this.weatherShakeX = lerp(this.weatherShakeX, targetShakeX, clamp(dt * 14, 0, 1));
    this.weatherTilt = lerp(this.weatherTilt, targetTilt, clamp(dt * 8, 0, 1));
  }

  private render(): void {
    const ctx = this.ctx;
    const cw = this.canvas.width;
    const ch = this.canvas.height;
    ctx.clearRect(0, 0, cw, ch);

    const scale = Math.min(cw / VIEW.w, ch / VIEW.h);
    const offsetX = (cw - VIEW.w * scale) * 0.5 - VIEW.x * scale;
    const offsetY = (ch - VIEW.h * scale) * 0.5 - VIEW.y * scale;
    const breathY = Math.sin(this.elapsed * 2.0) * 6;

    // ポーズ固有の揺れ・傾き
    let poseTilt = 0;
    let poseShiftY = 0;
    let poseShiftX = 0;

    if (this.activePose === "wink_left" || this.activePose === "wink_right") {
      const env =
        Math.min(1, this.poseElapsed * 5.0) *
        Math.min(1, (this.poseDuration - this.poseElapsed) * 4.0);
      poseTilt = (this.activePose === "wink_right" ? -0.075 : 0.075) * env;
      poseShiftY = -12 * env;
    } else if (this.activePose === "sparkle") {
      const env =
        Math.min(1, this.poseElapsed * 4.5) *
        Math.min(1, (this.poseDuration - this.poseElapsed) * 3.5);
      poseShiftY = -Math.abs(Math.sin(this.poseElapsed * 6.5)) * 28 * env;
    } else if (this.activePose === "shy") {
      const env =
        Math.min(1, this.poseElapsed * 4.0) *
        Math.min(1, (this.poseDuration - this.poseElapsed) * 3.5);
      poseTilt = Math.sin(this.poseElapsed * 4.8) * 0.065 * env;
      poseShiftY = 18 * env;
    } else if (this.activePose === "sleepy") {
      const wakeAt = Math.max(1.5, this.poseDuration - 0.8);
      if (this.poseElapsed < wakeAt) {
        const p = this.poseElapsed / wakeAt;
        const nod = Math.sin(p * Math.PI * 2) * 0.5 + 0.5;
        poseShiftY = 24 + nod * 44;
        poseTilt = (0.03 + nod * 0.065);
      }
    } else if (this.activePose === "dizzy") {
      const env =
        Math.min(1, this.poseElapsed * 4.5) *
        Math.min(1, (this.poseDuration - this.poseElapsed) * 3.5);
      poseTilt = Math.sin(this.poseElapsed * 7.5) * 0.09 * env;
      poseShiftX = Math.sin(this.poseElapsed * 5.0) * 28 * env;
    } else if (this.activePose === "tickle") {
      const env =
        Math.min(1, this.poseElapsed * 5.5) *
        Math.min(1, (this.poseDuration - this.poseElapsed) * 3.5);
      poseTilt = Math.sin(this.poseElapsed * 18) * 0.06 * env;
      poseShiftY = Math.abs(Math.sin(this.poseElapsed * 18)) * 18 * env;
    }

    ctx.save();
    if (this.flipX) {
      ctx.translate(cw, 0);
      ctx.scale(-1, 1);
    }
    ctx.translate(offsetX, offsetY);
    ctx.scale(scale, scale);

    ctx.translate(
      1000 + this.shakeX + this.weatherShakeX + poseShiftX,
      760 + this.offsetY + breathY + poseShiftY
    );
    ctx.rotate(this.tilt + this.weatherTilt + poseTilt + this.gazeX * 0.025);
    ctx.translate(-1000, -760);

    ctx.strokeStyle = this.resolveStrokeColor();

    const expr = this.getActiveExpression();
    this.drawSingleEye(ctx, false, expr);
    this.drawSingleEye(ctx, true, expr);

    // 照れ時の斜線チーク（///）
    if (this.activePose === "shy") {
      const env =
        Math.min(1, this.poseElapsed * 4.0) *
        Math.min(1, (this.poseDuration - this.poseElapsed) * 3.0);
      this.drawShyCheeks(ctx, env);
    }

    // 霧で細目キョロキョロ中のコミカル「？」
    if (this.weather === "fog" && this.fogSquint > 0.5) {
      this.drawFogQuestion(ctx, (this.fogSquint - 0.5) / 0.35);
    }

    // パーティクル（キラキラ・ハート・Zzz・雪塊・雫・静電気）
    this.drawParticles(ctx);

    ctx.restore();
  }

  private drawSingleEye(
    ctx: CanvasRenderingContext2D,
    mirror: boolean,
    expr: EyeAvatarExpression
  ): void {
    const e = LEFT_EYE;
    const mx = (x: number) => (mirror ? 2000 - x : x);

    const isWinkEye =
      (this.activePose === "wink_left" && !mirror) ||
      (this.activePose === "wink_right" && mirror);
    const winkClosed =
      isWinkEye &&
      this.poseElapsed > 0.1 &&
      this.poseElapsed < this.poseDuration - 0.16;

    // 1. くすぐったい（> < 閉じ目）
    if (this.activePose === "tickle") {
      const xOuter = mx(e.outerX + 45);
      const xMid = mx(e.innerX - 45);
      ctx.beginPath();
      ctx.moveTo(xOuter, 680);
      ctx.lineTo(xMid, 760);
      ctx.lineTo(xOuter, 840);
      ctx.lineWidth = e.lidStroke;
      ctx.lineCap = "round";
      ctx.lineJoin = "round";
      ctx.stroke();
      if (this.snowPile > 0.05) this.drawLidSnow(ctx, mirror, this.snowPile, 700);
      return;
    }

    // 2. にっこり笑顔（happy / cheer）または片目ウィンク
    if (expr === "happy" || expr === "cheer" || winkClosed) {
      const x0 = mx(e.outerX + 10);
      const cx = mx(e.ctrlX);
      const x1 = mx(e.innerX - 10);
      ctx.beginPath();
      ctx.moveTo(x0, 770);
      ctx.quadraticCurveTo(cx, 585, x1, 778);
      ctx.lineWidth = e.lidStroke;
      ctx.lineCap = "round";
      ctx.lineJoin = "round";
      ctx.stroke();
      if (this.snowPile > 0.05) this.drawLidSnow(ctx, mirror, this.snowPile, 668);
      return;
    }

    // 3. ぐるぐる目（@ @ 渦巻き）
    if (this.activePose === "dizzy") {
      const pcx = mx(e.pupilCx);
      const pcy = e.pupilCy - 18;
      ctx.save();
      ctx.translate(pcx, pcy);
      ctx.rotate(this.poseElapsed * (mirror ? -7.5 : 7.5));
      ctx.beginPath();
      const turns = 2.6;
      const steps = 64;
      for (let i = 0; i <= steps; i++) {
        const t = i / steps;
        const ang = t * Math.PI * 2 * turns;
        const r = 10 + t * 115;
        const sx = Math.cos(ang) * r;
        const sy = Math.sin(ang) * r;
        if (i === 0) ctx.moveTo(sx, sy);
        else ctx.lineTo(sx, sy);
      }
      ctx.lineWidth = 22;
      ctx.lineCap = "round";
      ctx.stroke();
      ctx.restore();
      return;
    }

    const gy = this.gazeY;
    const downAmt = clamp(gy, 0, 1);
    const upAmt = clamp(-gy, 0, 1);
    const lowerVis = downAmt * downAmt * (3 - 2 * downAmt);

    // 表情・霧細目によるまぶた補正
    const exprLidDelta =
      expr === "surprised"
        ? -34
        : expr === "miss"
        ? 36
        : expr === "focused"
        ? 10
        : 0;
    const fogLidDelta = this.fogSquint * 70;
    const gazeLidShift = downAmt * 78 - upAmt * 38 + exprLidDelta + fogLidDelta;

    // 瞬き＋うとうと半目
    let b = this.blink;
    if (this.activePose === "sleepy") {
      const wakeAt = Math.max(1.5, this.poseDuration - 0.8);
      if (this.poseElapsed < wakeAt) {
        const drowsy = 0.62 + Math.sin(this.poseElapsed * 2.5) * 0.3;
        b = Math.max(b, clamp(drowsy, 0.5, 0.96));
      }
    }

    const openCtrlY = e.ctrlY + gazeLidShift;
    const closedCtrlY = 892;
    const curCtrlY = openCtrlY + (closedCtrlY - openCtrlY) * b;

    const outerY = e.outerY + 26 * b + downAmt * 14 - upAmt * 8 + (expr === "miss" ? 18 : 0);
    const innerY = e.innerY + 14 * b + downAmt * 14 - upAmt * 8 - (expr === "miss" ? 16 : 0);

    const px = mx(e.pupilCx) + this.gazeX * 105;
    const py = e.pupilCy + downAmt * 70 - upAmt * 56 + b * 24;

    const x0 = mx(e.outerX);
    const cx = mx(e.ctrlX) + this.gazeX * 14;
    const x1 = mx(e.innerX);

    // 下まぶたカーブ（下向き時のみ黒目と重なる部分に描画＆下端クリップ）
    const lx0 = mx(340);
    const ly0 = 856 + downAmt * 12;
    const lcx = mx(540) + this.gazeX * 18;
    const lcy = 964 - downAmt * 38;
    const lx1 = mx(735);
    const ly1 = 866 + downAmt * 12;

    // 1. 瞳の円
    if (b < 0.92) {
      ctx.save();
      ctx.beginPath();
      ctx.moveTo(x0 - (mirror ? -140 : 140), outerY);
      ctx.lineTo(x0, outerY);
      ctx.quadraticCurveTo(cx, curCtrlY, x1, innerY);
      ctx.lineTo(x1 + (mirror ? -140 : 140), innerY);

      if (lowerVis > 0.02) {
        const farY = 1080;
        const bY1 = farY + (ly1 - farY) * lowerVis;
        const bCy = farY + (lcy - farY) * lowerVis;
        const bY0 = farY + (ly0 - farY) * lowerVis;
        ctx.lineTo(x1 + (mirror ? -140 : 140), bY1);
        ctx.lineTo(lx1, bY1);
        ctx.quadraticCurveTo(lcx, bCy, lx0, bY0);
        ctx.lineTo(x0 - (mirror ? -140 : 140), bY0);
      } else {
        const bottomClipY = 1080 - b * 220;
        ctx.lineTo(x1 + (mirror ? -140 : 140), bottomClipY);
        ctx.lineTo(x0 - (mirror ? -140 : 140), bottomClipY);
      }
      ctx.closePath();
      ctx.clip();

      const squashY = 1 - Math.max(0, (b - 0.55) / 0.45) * 0.35;
      ctx.beginPath();
      ctx.ellipse(px, py, e.pupilR, e.pupilR * squashY, 0, 0, Math.PI * 2);
      ctx.lineWidth = e.pupilStroke;
      ctx.stroke();

      // キラキラ目モーション時：瞳の中央に4芒星（✦）が輝く
      if (this.activePose === "sparkle") {
        const starS = 54 * (0.85 + Math.sin(this.poseElapsed * 12) * 0.2);
        ctx.save();
        ctx.translate(px, py);
        ctx.fillStyle = this.resolveStrokeColor();
        ctx.beginPath();
        ctx.moveTo(0, -starS);
        ctx.quadraticCurveTo(starS * 0.22, -starS * 0.22, starS, 0);
        ctx.quadraticCurveTo(starS * 0.22, starS * 0.22, 0, starS);
        ctx.quadraticCurveTo(-starS * 0.22, starS * 0.22, -starS, 0);
        ctx.quadraticCurveTo(-starS * 0.22, -starS * 0.22, 0, -starS);
        ctx.closePath();
        ctx.fill();
        ctx.restore();
      }
      ctx.restore();
    }

    // 2. 下まぶた（下向き時のみ、黒目と重なる部分だけ）
    const lowerAlpha = clamp(lowerVis * 0.95 * (1 - b * 1.45), 0, 1);
    if (lowerAlpha > 0.01) {
      ctx.save();
      const squashY = 1 - Math.max(0, (b - 0.55) / 0.45) * 0.35;
      const clipR = e.pupilR + e.pupilStroke * 0.48;
      ctx.beginPath();
      ctx.ellipse(px, py, clipR, clipR * squashY, 0, 0, Math.PI * 2);
      ctx.clip();

      ctx.globalAlpha = lowerAlpha;
      ctx.beginPath();
      ctx.moveTo(lx0, ly0);
      ctx.quadraticCurveTo(lcx, lcy, lx1, ly1);
      ctx.lineWidth = e.lowerLidStroke;
      ctx.lineCap = "round";
      ctx.lineJoin = "round";
      ctx.stroke();
      ctx.restore();
    }

    // 3. 上まぶたアーチ
    ctx.beginPath();
    ctx.moveTo(x0, outerY);
    ctx.quadraticCurveTo(cx, curCtrlY, x1, innerY);
    ctx.lineWidth = e.lidStroke;
    ctx.lineCap = "round";
    ctx.lineJoin = "round";
    ctx.stroke();

    // 4. 雪・大雪時：上まぶたの頂点に積もるふわふわ雪
    if (this.snowPile > 0.05) {
      const archTopY = 0.25 * outerY + 0.5 * curCtrlY + 0.25 * innerY;
      this.drawLidSnow(ctx, mirror, this.snowPile, archTopY - 12);
    }

    // 5. 雨系：上まぶたの外端から膨らんで落ちる大きめの雫
    for (const d of this.lidDrops) {
      if (d.mirror !== mirror) continue;
      const grow = 0.45 + d.progress * 0.7;
      const r = d.r * grow;
      const dy = outerY + 12 + d.progress * 26;
      ctx.save();
      ctx.fillStyle = "rgba(186, 230, 253, 0.9)";
      ctx.strokeStyle = "rgba(56, 189, 248, 0.95)";
      ctx.lineWidth = 4.5;
      ctx.beginPath();
      ctx.moveTo(x0, dy - r * 1.5);
      ctx.quadraticCurveTo(x0 + r, dy, x0, dy + r);
      ctx.quadraticCurveTo(x0 - r, dy, x0, dy - r * 1.5);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      ctx.restore();
    }
  }

  private drawLidSnow(
    ctx: CanvasRenderingContext2D,
    mirror: boolean,
    pile: number,
    topY: number
  ): void {
    const mx = (x: number) => (mirror ? 2000 - x : x);
    const s = 0.4 + pile * 0.85;
    const growY = -pile * 24;
    const blobs = [
      { x: mx(430), y: topY + 18 + growY * 0.4, rx: 64, ry: 32 },
      { x: mx(530), y: topY + growY * 0.9, rx: 82, ry: 42 },
      { x: mx(635), y: topY + 18 + growY * 0.5, rx: 64, ry: 32 },
    ];
    ctx.save();
    ctx.fillStyle = "#e0f2fe";
    ctx.strokeStyle = "#7dd3fc";
    ctx.lineWidth = 6;
    ctx.beginPath();
    for (const b of blobs) {
      ctx.moveTo(b.x + b.rx * s, b.y);
      ctx.ellipse(b.x, b.y, b.rx * s, b.ry * s, 0, 0, Math.PI * 2);
    }
    ctx.fill();
    ctx.stroke();

    ctx.fillStyle = "#ffffff";
    ctx.beginPath();
    for (const b of blobs) {
      const rx = b.rx * s * 0.88;
      const ry = b.ry * s * 0.82;
      ctx.moveTo(b.x + rx, b.y - 6 * s);
      ctx.ellipse(b.x, b.y - 6 * s, rx, ry, 0, 0, Math.PI * 2);
    }
    ctx.fill();
    ctx.restore();
  }

  private drawShyCheeks(ctx: CanvasRenderingContext2D, alpha: number): void {
    ctx.save();
    ctx.globalAlpha = clamp(alpha * 0.85, 0, 0.85);
    ctx.strokeStyle = "#fb7185";
    ctx.lineWidth = 14;
    ctx.lineCap = "round";
    const centers = [370, 1630];
    for (const cx of centers) {
      for (const dx of [-36, 0, 36]) {
        ctx.beginPath();
        ctx.moveTo(cx + dx + 14, 915);
        ctx.lineTo(cx + dx - 14, 975);
        ctx.stroke();
      }
    }
    ctx.restore();
  }

  private drawFogQuestion(ctx: CanvasRenderingContext2D, alpha: number): void {
    const bob = Math.sin(this.weatherElapsed * 4.5) * 14;
    ctx.save();
    ctx.globalAlpha = clamp(alpha, 0, 1);
    ctx.translate(1780, 560 + bob);
    ctx.rotate(Math.sin(this.weatherElapsed * 3.0) * 0.12);
    ctx.font = "900 120px 'Segoe UI', sans-serif";
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.lineWidth = 14;
    ctx.strokeStyle = "#ffffff";
    ctx.strokeText("？", 0, 0);
    ctx.fillStyle = "#64748b";
    ctx.fillText("？", 0, 0);
    ctx.restore();
  }

  private drawParticles(ctx: CanvasRenderingContext2D): void {
    for (const p of this.particles) {
      const progress = p.life / p.maxLife;
      const alpha = progress < 0.18 ? progress / 0.18 : 1 - (progress - 0.18) / 0.82;
      ctx.save();
      ctx.globalAlpha = clamp(alpha, 0, 1);
      ctx.translate(p.x, p.y);
      ctx.rotate(p.rot);

      if (p.kind === "sparkle") {
        ctx.fillStyle = p.color;
        const s = p.size * (0.7 + Math.sin(progress * Math.PI) * 0.45);
        ctx.beginPath();
        ctx.moveTo(0, -s);
        ctx.quadraticCurveTo(s * 0.2, -s * 0.2, s, 0);
        ctx.quadraticCurveTo(s * 0.2, s * 0.2, 0, s);
        ctx.quadraticCurveTo(-s * 0.2, s * 0.2, -s, 0);
        ctx.quadraticCurveTo(-s * 0.2, -s * 0.2, 0, -s);
        ctx.closePath();
        ctx.fill();
      } else if (p.kind === "heart") {
        const s = p.size * 0.55;
        ctx.fillStyle = p.color;
        ctx.beginPath();
        ctx.moveTo(0, s * 0.85);
        ctx.bezierCurveTo(-s * 1.35, -s * 0.1, -s * 0.85, -s * 1.2, 0, -s * 0.35);
        ctx.bezierCurveTo(s * 0.85, -s * 1.2, s * 1.35, -s * 0.1, 0, s * 0.85);
        ctx.closePath();
        ctx.fill();
      } else if (p.kind === "zzz") {
        ctx.font = `900 ${Math.round(p.size)}px 'Segoe UI', sans-serif`;
        ctx.lineWidth = 10;
        ctx.strokeStyle = "#ffffff";
        ctx.strokeText("Z", -p.size * 0.3, p.size * 0.3);
        ctx.fillStyle = p.color;
        ctx.fillText("Z", -p.size * 0.3, p.size * 0.3);
      } else if (p.kind === "snowClump") {
        ctx.fillStyle = "#ffffff";
        ctx.strokeStyle = "#bae6fd";
        ctx.lineWidth = 4;
        ctx.beginPath();
        ctx.arc(0, 0, p.size, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
      } else if (p.kind === "dropFall") {
        ctx.fillStyle = "rgba(186, 230, 253, 0.9)";
        ctx.strokeStyle = "rgba(56, 189, 248, 0.95)";
        ctx.lineWidth = 3.5;
        ctx.beginPath();
        ctx.moveTo(0, -p.size * 1.4);
        ctx.quadraticCurveTo(p.size * 0.85, 0, 0, p.size);
        ctx.quadraticCurveTo(-p.size * 0.85, 0, 0, -p.size * 1.4);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();
      } else if (p.kind === "spark") {
        ctx.strokeStyle = p.color;
        ctx.lineWidth = 8;
        ctx.lineCap = "round";
        ctx.beginPath();
        ctx.moveTo(-p.size * 0.5, -p.size * 0.4);
        ctx.lineTo(0, 0);
        ctx.lineTo(-p.size * 0.2, p.size * 0.15);
        ctx.lineTo(p.size * 0.5, p.size * 0.5);
        ctx.stroke();
      }
      ctx.restore();
    }
  }
}
