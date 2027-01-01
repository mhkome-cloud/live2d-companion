import "./styles.css";
import { AmbientCanvas } from "./ambientCanvas";
import { CHARACTER_META, UnifiedAvatarController } from "./avatarController";
import type {
  AppSettings,
  BackgroundThemeId,
  CharacterId,
  ChatMessage,
  ClockStyle,
  CompanionExpression,
  CompanionPose,
  CropMode,
  ResolvedThemeId,
} from "./types";

const STORAGE_KEY = "lumina_live2d_settings_v1";

const DEFAULT_SETTINGS: AppSettings = {
  character: "female",
  cropMode: "bust",
  flipX: false,
  scale: 1,
  offsetY: 0,
  trackPointer: true,
  eyeAutoGaze: false,
  theme: "auto",
  particlesEnabled: true,
  clockStyle: "large",
  customBgDataUrl: null,
  geminiApiKey: "",
};

const THEME_SWATCHES: Array<{ id: BackgroundThemeId; label: string; preview: string }> = [
  { id: "auto", label: "時間帯", preview: "linear-gradient(135deg,#38bdf8,#f97316,#1e3a8a)" },
  { id: "morning", label: "朝焼け", preview: "linear-gradient(135deg,#bae6fd,#fde68a,#fecdd3)" },
  { id: "daylight", label: "青空", preview: "linear-gradient(135deg,#38bdf8,#bae6fd)" },
  { id: "sunset", label: "夕暮れ", preview: "linear-gradient(135deg,#312e81,#f97316)" },
  { id: "midnight", label: "星空", preview: "linear-gradient(135deg,#1e3a8a,#020617)" },
  { id: "sakura", label: "桜", preview: "linear-gradient(135deg,#fbcfe8,#ddd6fe)" },
  { id: "minimal", label: "ミニマル", preview: "linear-gradient(135deg,#ffffff,#cbd5e1)" },
  { id: "custom", label: "写真", preview: "linear-gradient(135deg,#475569,#94a3b8)" },
];

const QUICK_REPLIES = ["おはよう！", "応援して！", "ちょっと疲れた", "光を飛ばして", "今何時？", "バイバイ"];

const WEEKDAYS = ["日", "月", "火", "水", "木", "金", "土"];
const CLOUD_RUN_API_BASE = "https://live2d-companion-859237352126.asia-southeast1.run.app";

declare global {
  interface Window {
    AndroidWallpaperBridge?: {
      saveSettings(json: string): void;
      getSettings(): string;
    };
    __luminaApplyConfig?: (json: string) => void;
    __luminaTouch?: (type: "down" | "move" | "tap" | "doubletap", nx: number, ny: number) => void;
  }
}

const API_BASE =
  window.location.hostname === "appassets.androidplatform.net" ? CLOUD_RUN_API_BASE : "";

function parseQueryOverrides(): Partial<AppSettings> {
  const params = new URLSearchParams(window.location.search);
  const overrides: Partial<AppSettings> = {};
  const ch = params.get("char");
  if (ch === "female" || ch === "male" || ch === "eye") overrides.character = ch;
  const theme = params.get("theme") as BackgroundThemeId | null;
  if (theme && THEME_SWATCHES.some((t) => t.id === theme)) overrides.theme = theme;
  const clock = params.get("clock");
  if (clock === "large" || clock === "compact" || clock === "hidden") overrides.clockStyle = clock;
  const crop = params.get("crop");
  if (crop === "bust" || crop === "full") overrides.cropMode = crop;
  if (params.get("flip") === "1") overrides.flipX = true;
  if (params.get("particles") === "0") overrides.particlesEnabled = false;
  return overrides;
}

function loadSettings(): AppSettings {
  let base: AppSettings = { ...DEFAULT_SETTINGS };
  try {
    const androidRaw = window.AndroidWallpaperBridge?.getSettings?.();
    if (androidRaw) {
      base = { ...base, ...JSON.parse(androidRaw) };
    } else {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (raw) {
        base = { ...base, ...JSON.parse(raw) };
      }
    }
  } catch {
    // fallback to defaults
  }
  return { ...base, ...parseQueryOverrides() };
}

function saveSettings(settings: AppSettings): void {
  const json = JSON.stringify(settings);
  try {
    localStorage.setItem(STORAGE_KEY, json);
  } catch {
    // Ignore storage quota errors (e.g., very large custom wallpaper)
  }
  try {
    window.AndroidWallpaperBridge?.saveSettings?.(json);
  } catch {
    // Ignore bridge errors outside Android
  }
}

function resolveTheme(theme: BackgroundThemeId, hasCustomBg: boolean): ResolvedThemeId {
  if (theme === "custom" && hasCustomBg) return "custom";
  if (theme !== "auto" && theme !== "custom") return theme;
  const hour = new Date().getHours();
  if (hour >= 5 && hour < 11) return "morning";
  if (hour >= 11 && hour < 17) return "daylight";
  if (hour >= 17 && hour < 20) return "sunset";
  return "midnight";
}

function isLightSurface(theme: ResolvedThemeId): boolean {
  return theme === "morning" || theme === "daylight" || theme === "sakura" || theme === "minimal";
}

function formatTimeNow(): string {
  const now = new Date();
  return `${String(now.getHours()).padStart(2, "0")}:${String(now.getMinutes()).padStart(2, "0")}`;
}

function formatDateNow(): string {
  const now = new Date();
  return `${now.getMonth() + 1}月${now.getDate()}日（${WEEKDAYS[now.getDay()]}）`;
}

function getTimeGreeting(hour: number): string {
  if (hour >= 5 && hour < 11) return "爽やかな朝ですね";
  if (hour >= 11 && hour < 17) return "いい午後を過ごしましょう";
  if (hour >= 17 && hour < 20) return "今日もお疲れさまです";
  return "静かな夜ですね";
}

function escapeHtml(str: string): string {
  return str
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

class LuminaApp {
  private settings: AppSettings = loadSettings();
  private serverGeminiConfigured = false;
  private wallpaperOnly = false;
  private chatOpen = false;
  private settingsOpen = false;
  private isSending = false;
  private interactionIds: Record<CharacterId, string | null> = {
    female: null,
    male: null,
    eye: null,
  };
  private messages: Record<CharacterId, ChatMessage[]> = {
    female: [],
    male: [],
    eye: [],
  };

  private shell!: HTMLElement;
  private clockOverlay!: HTMLElement;
  private clockTimeEl!: HTMLElement;
  private clockDateEl!: HTMLElement;
  private clockStatusEl!: HTMLElement;
  private bubbleEl!: HTMLElement;
  private stageEl!: HTMLElement;
  private actionStripEl!: HTMLElement;
  private navCharLabelEl!: HTMLElement;
  private drawerBackdrop!: HTMLElement;
  private chatDrawer!: HTMLElement;
  private chatTitleEl!: HTMLElement;
  private chatModeBadgeEl!: HTMLElement;
  private chatMessagesEl!: HTMLElement;
  private chatInputEl!: HTMLInputElement;
  private chatSendBtn!: HTMLButtonElement;
  private settingsDrawer!: HTMLElement;
  private settingsBodyEl!: HTMLElement;
  private bgFileInput!: HTMLInputElement;

  private avatar!: UnifiedAvatarController;
  private ambient!: AmbientCanvas;
  private bubbleTimer: number | null = null;
  private lastTapTime = 0;

  public async init(): Promise<void> {
    this.renderShell();
    this.ambient = new AmbientCanvas(this.shell.querySelector(".ambient-canvas") as HTMLCanvasElement);
    this.avatar = new UnifiedAvatarController(this.stageEl);

    // Seed initial greeting per character
    (["female", "male", "eye"] as CharacterId[]).forEach((id) => {
      this.messages[id] = [
        {
          id: `init-${id}`,
          role: "assistant",
          text: CHARACTER_META[id].greeting,
          source: "local",
          timestamp: formatTimeNow(),
        },
      ];
    });

    this.applyTheme();
    this.applyClockStyle();
    this.mountCurrentAvatar();
    this.renderActionStrip();
    this.renderSettingsBody();
    this.renderChatMessages();
    this.bindEvents();
    this.startClock();

    const params = new URLSearchParams(window.location.search);
    const isWallpaperParam = params.get("wallpaper") === "1";
    const isNativeWallpaper = params.get("native") === "1";
    const isHomePreview = params.get("preview") === "home";
    if (isWallpaperParam || isNativeWallpaper || isHomePreview) {
      this.setWallpaperOnly(true);
    }
    if (isHomePreview && !isNativeWallpaper) {
      this.shell.classList.add("home-preview");
    }
    if (isNativeWallpaper) {
      this.shell.classList.add("native-wallpaper");
    }

    window.__luminaApplyConfig = (json: string) => {
      try {
        const incoming = JSON.parse(json) as Partial<AppSettings>;
        const prevChar = this.settings.character;
        this.settings = { ...DEFAULT_SETTINGS, ...this.settings, ...incoming };
        this.applyTheme();
        this.applyClockStyle();
        if (prevChar !== this.settings.character) {
          this.mountCurrentAvatar();
          this.renderActionStrip();
        } else {
          this.avatar.setCropMode(this.settings.cropMode);
          this.avatar.setFlipX(this.settings.flipX);
          this.avatar.setTrackPointer(this.settings.trackPointer);
          this.avatar.setEyeAutoGaze(this.settings.eyeAutoGaze);
          this.applyStageTransform();
        }
      } catch {
        // ignore invalid config JSON
      }
    };

    window.__luminaTouch = (type, nx, ny) => {
      const cx = Math.max(0, Math.min(1, nx)) * window.innerWidth;
      const cy = Math.max(0, Math.min(1, ny)) * window.innerHeight;
      if (this.settings.trackPointer) {
        this.avatar.lookAtClientPoint(cx, cy);
      }
      if (type === "tap") {
        this.spawnTapRipple(cx, cy);
        const line = this.avatar.triggerTapReaction(false);
        this.showBubble(line, 3000);
      } else if (type === "doubletap") {
        this.spawnTapRipple(cx, cy);
        const line = this.avatar.triggerTapReaction(true);
        this.showBubble(line, 3400);
      }
    };

    // Check server Gemini status (skip in native offline wallpaper service)
    if (!isNativeWallpaper) {
      try {
        const res = await fetch(`${API_BASE}/api/status`);
        if (res.ok) {
          const data = await res.json();
          this.serverGeminiConfigured = Boolean(data.serverGeminiConfigured);
          this.updateChatModeBadge();
        }
      } catch {
        // Offline / local fallback still works
      }
    }

    if (!isNativeWallpaper) {
      window.setTimeout(() => {
        this.showBubble(CHARACTER_META[this.settings.character].greeting, 4200);
        this.avatar.playPose("bye");
      }, 350);
    }
  }

  private renderShell(): void {
    const root = document.getElementById("app")!;
    root.innerHTML = `
      <div class="wallpaper-shell" data-theme="midnight" data-surface="dark">
        <div class="custom-bg-scrim"></div>
        <canvas class="ambient-canvas" aria-hidden="true"></canvas>

        <header class="clock-overlay" aria-live="polite">
          <div class="clock-date"></div>
          <div class="clock-time"></div>
          <div class="clock-status-pill"></div>
        </header>

        <div class="speech-bubble" role="status" aria-live="polite"></div>

        <main class="avatar-stage-wrap">
          <div class="avatar-stage" title="タップでリアクション、ダブルタップで特別モーション"></div>
        </main>

        <div class="hud-dock">
          <div class="action-strip" aria-label="キャラクターモーション"></div>
          <nav class="main-nav" aria-label="メインコントロール">
            <button type="button" class="nav-btn" data-action="cycle-char">
              <span class="nav-icon">🎭</span>
              <span class="nav-char-label">ミナ</span>
            </button>
            <button type="button" class="nav-btn primary" data-action="open-chat">
              <span class="nav-icon">💬</span>
              <span>話しかける</span>
            </button>
            <button type="button" class="nav-btn" data-action="wallpaper-only">
              <span class="nav-icon">📱</span>
              <span>壁紙モード</span>
            </button>
            <button type="button" class="nav-btn" data-action="open-settings">
              <span class="nav-icon">🎨</span>
              <span>カスタム</span>
            </button>
          </nav>
        </div>

        <button type="button" class="restore-hud-btn" data-action="exit-wallpaper-only">
          メニュー表示
        </button>

        <div class="mock-home-overlay" aria-hidden="true">
          <div class="mock-search-bar">🔍 検索（ホーム画面プレビュー）</div>
          <div class="mock-dock-row">
            <div class="mock-app-icon"><span class="mock-app-glyph">📞</span><span class="mock-app-label">電話</span></div>
            <div class="mock-app-icon"><span class="mock-app-glyph">💬</span><span class="mock-app-label">メッセージ</span></div>
            <div class="mock-app-icon"><span class="mock-app-glyph">🌐</span><span class="mock-app-label">ブラウザ</span></div>
            <div class="mock-app-icon"><span class="mock-app-glyph">📷</span><span class="mock-app-label">カメラ</span></div>
          </div>
        </div>
        <button type="button" class="exit-home-preview-btn" data-action="exit-home-preview">
          ✕ プレビュー終了
        </button>

        <div class="drawer-backdrop"></div>

        <section class="bottom-drawer chat-drawer" aria-label="コンパニオンチャット">
          <div class="drawer-header">
            <div class="drawer-title-group">
              <h2 class="drawer-title chat-title">ミナと話す</h2>
              <span class="mode-badge chat-mode-badge">ローカル会話</span>
            </div>
            <button type="button" class="icon-close-btn" data-action="close-drawers" aria-label="閉じる">✕</button>
          </div>
          <div class="chat-messages"></div>
          <div class="quick-replies">
            ${QUICK_REPLIES.map((q) => `<button type="button" class="quick-reply-btn" data-quick="${escapeHtml(q)}">${escapeHtml(q)}</button>`).join("")}
          </div>
          <form class="chat-form">
            <input type="text" class="chat-input" placeholder="メッセージを入力..." maxlength="300" autocomplete="off" />
            <button type="submit" class="chat-send-btn">送信</button>
          </form>
        </section>

        <section class="bottom-drawer settings-drawer" aria-label="カスタマイズ">
          <div class="drawer-header">
            <div class="drawer-title-group">
              <h2 class="drawer-title">ライブ壁紙カスタマイズ</h2>
            </div>
            <button type="button" class="icon-close-btn" data-action="close-drawers" aria-label="閉じる">✕</button>
          </div>
          <div class="settings-body"></div>
        </section>

        <input type="file" accept="image/*" class="hidden-input bg-file-input" />
      </div>
    `;

    this.shell = root.querySelector(".wallpaper-shell")!;
    this.clockOverlay = root.querySelector(".clock-overlay")!;
    this.clockTimeEl = root.querySelector(".clock-time")!;
    this.clockDateEl = root.querySelector(".clock-date")!;
    this.clockStatusEl = root.querySelector(".clock-status-pill")!;
    this.bubbleEl = root.querySelector(".speech-bubble")!;
    this.stageEl = root.querySelector(".avatar-stage")!;
    this.actionStripEl = root.querySelector(".action-strip")!;
    this.navCharLabelEl = root.querySelector(".nav-char-label")!;
    this.drawerBackdrop = root.querySelector(".drawer-backdrop")!;
    this.chatDrawer = root.querySelector(".chat-drawer")!;
    this.chatTitleEl = root.querySelector(".chat-title")!;
    this.chatModeBadgeEl = root.querySelector(".chat-mode-badge")!;
    this.chatMessagesEl = root.querySelector(".chat-messages")!;
    this.chatInputEl = root.querySelector(".chat-input")!;
    this.chatSendBtn = root.querySelector(".chat-send-btn")!;
    this.settingsDrawer = root.querySelector(".settings-drawer")!;
    this.settingsBodyEl = root.querySelector(".settings-body")!;
    this.bgFileInput = root.querySelector(".bg-file-input")!;
  }

  private getEyeStrokeColor(resolvedTheme: ResolvedThemeId): string {
    return isLightSurface(resolvedTheme) ? "#27272a" : "#f8fafc";
  }

  private applyTheme(): void {
    const resolved = resolveTheme(this.settings.theme, Boolean(this.settings.customBgDataUrl));
    const light = isLightSurface(resolved);
    this.shell.dataset.theme = resolved;
    this.shell.dataset.surface = light ? "light" : "dark";

    if (resolved === "custom" && this.settings.customBgDataUrl) {
      this.shell.style.backgroundImage = `url("${this.settings.customBgDataUrl}")`;
    } else {
      this.shell.style.backgroundImage = "";
    }

    this.ambient.setTheme(resolved);
    this.ambient.setEnabled(this.settings.particlesEnabled);
    this.avatar?.setEyeStrokeColor(this.getEyeStrokeColor(resolved));
  }

  private applyClockStyle(): void {
    this.clockOverlay.classList.toggle("compact", this.settings.clockStyle === "compact");
    this.clockOverlay.classList.toggle("hidden", this.settings.clockStyle === "hidden");
    this.shell.classList.toggle("clock-compact", this.settings.clockStyle === "compact");
    this.shell.classList.toggle("clock-hidden", this.settings.clockStyle === "hidden");
  }

  private applyStageTransform(): void {
    this.stageEl.style.transform = `translateY(${this.settings.offsetY}px) scale(${this.settings.scale})`;
  }

  private mountCurrentAvatar(): void {
    const resolved = resolveTheme(this.settings.theme, Boolean(this.settings.customBgDataUrl));
    this.stageEl.classList.toggle("is-eye", this.settings.character === "eye");
    this.avatar.mount({
      character: this.settings.character,
      cropMode: this.settings.cropMode,
      flipX: this.settings.flipX,
      trackPointer: this.settings.trackPointer,
      eyeAutoGaze: this.settings.eyeAutoGaze,
      eyeStrokeColor: this.getEyeStrokeColor(resolved),
    });
    this.applyStageTransform();

    const meta = CHARACTER_META[this.settings.character];
    this.navCharLabelEl.textContent = meta.name;
    this.chatTitleEl.textContent = `${meta.name}と話す`;
    this.updateChatModeBadge();
  }

  private updateChatModeBadge(): void {
    const hasKey = Boolean(this.settings.geminiApiKey.trim()) || this.serverGeminiConfigured;
    this.chatModeBadgeEl.textContent = hasKey ? "AI会話 (Gemini)" : "ローカル会話";
  }

  private renderActionStrip(): void {
    const meta = CHARACTER_META[this.settings.character];
    this.actionStripEl.innerHTML = meta.actions
      .map(
        (act) => `
        <button type="button" class="action-chip" data-pose="${act.id}" data-bubble="${escapeHtml(act.bubbleText)}">
          <span>${act.icon}</span>
          <span>${escapeHtml(act.label)}</span>
        </button>
      `
      )
      .join("");
  }

  private renderSettingsBody(): void {
    const s = this.settings;
    const isEye = s.character === "eye";
    const aiReady = Boolean(s.geminiApiKey.trim()) || this.serverGeminiConfigured;

    this.settingsBodyEl.innerHTML = `
      <div class="setting-section">
        <h3>キャラクター選択</h3>
        <div class="character-grid">
          ${(["female", "male", "eye"] as CharacterId[])
            .map(
              (id) => `
            <button type="button" class="char-card ${s.character === id ? "active" : ""}" data-select-char="${id}">
              <span class="char-card-name">${CHARACTER_META[id].name}</span>
              <span class="char-card-badge">${CHARACTER_META[id].badge}</span>
            </button>
          `
            )
            .join("")}
        </div>
      </div>

      <div class="setting-section">
        <h3>壁紙テーマ</h3>
        <div class="theme-grid">
          ${THEME_SWATCHES.map(
            (t) => `
            <button type="button" class="theme-swatch ${s.theme === t.id ? "active" : ""}" data-select-theme="${t.id}">
              <span class="swatch-dot" style="background:${t.preview}"></span>
              <span>${t.label}</span>
            </button>
          `
          ).join("")}
        </div>
      </div>

      <div class="setting-section">
        <h3>表示レイアウト</h3>
        ${
          !isEye
            ? `
          <div class="segmented-control" style="margin-bottom:10px;">
            <button type="button" class="seg-btn ${s.cropMode === "bust" ? "active" : ""}" data-crop="bust">バストアップ</button>
            <button type="button" class="seg-btn ${s.cropMode === "full" ? "active" : ""}" data-crop="full">全身表示</button>
          </div>
        `
            : ""
        }
        <div class="segmented-control" style="margin-bottom:10px;">
          <button type="button" class="seg-btn ${s.clockStyle === "large" ? "active" : ""}" data-clock="large">時計：大</button>
          <button type="button" class="seg-btn ${s.clockStyle === "compact" ? "active" : ""}" data-clock="compact">時計：小</button>
          <button type="button" class="seg-btn ${s.clockStyle === "hidden" ? "active" : ""}" data-clock="hidden">時計なし</button>
        </div>

        <div class="slider-row">
          <label><span>キャラサイズ</span><span class="val-scale">${Math.round(s.scale * 100)}%</span></label>
          <input type="range" min="0.7" max="1.35" step="0.05" value="${s.scale}" data-range="scale" />
        </div>
        <div class="slider-row">
          <label><span>上下の位置調整</span><span class="val-offset">${s.offsetY}px</span></label>
          <input type="range" min="-80" max="90" step="5" value="${s.offsetY}" data-range="offsetY" />
        </div>

        <label class="toggle-row">
          <span>ポインター・指への視線追従</span>
          <input type="checkbox" ${s.trackPointer ? "checked" : ""} data-toggle="trackPointer" />
        </label>
        ${
          isEye
            ? `
          <label class="toggle-row">
            <span>自動キョロキョロ視線</span>
            <input type="checkbox" ${s.eyeAutoGaze ? "checked" : ""} data-toggle="eyeAutoGaze" />
          </label>
        `
            : ""
        }
        <label class="toggle-row">
          <span>左右反転</span>
          <input type="checkbox" ${s.flipX ? "checked" : ""} data-toggle="flipX" />
        </label>
        <label class="toggle-row">
          <span>背景パーティクル演出（星・桜・光）</span>
          <input type="checkbox" ${s.particlesEnabled ? "checked" : ""} data-toggle="particlesEnabled" />
        </label>
        <div style="margin-top:8px; display:flex; flex-wrap:wrap; gap:8px;">
          <button type="button" class="small-btn" data-action="enter-home-preview">📱 ホーム画面プレビュー</button>
          <button type="button" class="small-btn" data-action="toggle-fullscreen">全画面表示の切替</button>
          <button type="button" class="small-btn" data-action="reset-layout">位置をリセット</button>
        </div>
      </div>

      <div class="setting-section">
        <h3>AI会話設定（任意）</h3>
        <div class="api-key-box">
          <input
            type="password"
            class="api-key-input"
            placeholder="Gemini APIキー（未入力時はローカル会話）"
            value="${escapeHtml(s.geminiApiKey)}"
          />
          <button type="button" class="small-btn" data-action="save-api-key">保存</button>
        </div>
        <p class="helper-note">
          現在の状態: <strong>${aiReady ? "AI会話 (Gemini) 有効" : "ローカル会話モード（APIキー不要）"}</strong><br/>
          キーはこのブラウザ内にのみ保存され、会話時の返答生成に使用されます。
        </p>
      </div>
    `;
  }

  private renderChatMessages(): void {
    const list = this.messages[this.settings.character];
    this.chatMessagesEl.innerHTML = list
      .map(
        (m) => `
        <div class="chat-row ${m.role}">
          <div class="chat-msg">${escapeHtml(m.text)}</div>
          <div class="chat-meta">${m.timestamp}${m.role === "assistant" && m.source === "gemini" ? " · AI" : ""}</div>
        </div>
      `
      )
      .join("");
    this.chatMessagesEl.scrollTop = this.chatMessagesEl.scrollHeight;
  }

  private showBubble(text: string, durationMs = 3800): void {
    if (this.bubbleTimer !== null) {
      window.clearTimeout(this.bubbleTimer);
      this.bubbleTimer = null;
    }
    this.bubbleEl.textContent = text;
    this.bubbleEl.classList.add("visible");
    this.bubbleTimer = window.setTimeout(() => {
      this.bubbleEl.classList.remove("visible");
      this.bubbleTimer = null;
    }, durationMs);
  }

  private spawnTapRipple(x: number, y: number): void {
    const el = document.createElement("div");
    el.className = "tap-ripple";
    el.style.left = `${x}px`;
    el.style.top = `${y}px`;
    document.body.appendChild(el);
    window.setTimeout(() => el.remove(), 600);
  }

  private setDrawers(chat: boolean, settings: boolean): void {
    this.chatOpen = chat;
    this.settingsOpen = settings;
    this.chatDrawer.classList.toggle("open", chat);
    this.settingsDrawer.classList.toggle("open", settings);
    this.drawerBackdrop.classList.toggle("visible", chat || settings);
    this.shell.classList.toggle("chat-open", chat);
    this.shell.classList.toggle("settings-open", settings);
    if (chat) {
      this.renderChatMessages();
    }
  }

  private setWallpaperOnly(enabled: boolean): void {
    this.wallpaperOnly = enabled;
    this.shell.classList.toggle("wallpaper-only", enabled);
    if (enabled) {
      this.setDrawers(false, false);
    }
  }

  private switchCharacter(next: CharacterId): void {
    if (this.settings.character === next) return;
    this.settings.character = next;
    saveSettings(this.settings);
    this.mountCurrentAvatar();
    this.renderActionStrip();
    this.renderSettingsBody();
    this.renderChatMessages();
    this.showBubble(CHARACTER_META[next].greeting, 3600);
    this.avatar.playPose("bye");
  }

  private async sendChatMessage(rawText: string): Promise<void> {
    const text = rawText.trim();
    if (!text || this.isSending) return;

    const charId = this.settings.character;
    this.isSending = true;
    this.chatSendBtn.disabled = true;
    this.chatInputEl.value = "";

    this.messages[charId].push({
      id: `u-${Date.now()}`,
      role: "user",
      text,
      timestamp: formatTimeNow(),
    });
    this.renderChatMessages();
    this.avatar.setExpression("focused", 4000);

    try {
      const headers: Record<string, string> = { "Content-Type": "application/json" };
      if (this.settings.geminiApiKey.trim()) {
        headers["x-gemini-api-key"] = this.settings.geminiApiKey.trim();
      }

      const res = await fetch(`${API_BASE}/api/chat`, {
        method: "POST",
        headers,
        body: JSON.stringify({
          message: text,
          character: charId,
          previousInteractionId: this.interactionIds[charId],
          clientHour: new Date().getHours(),
        }),
      });

      const data = await res.json();
      const replyText = typeof data.reply === "string" ? data.reply : "うまく聞き取れなかったみたい、もう一回教えて！";
      const expr = (data.expression || "happy") as CompanionExpression;
      const pose = (data.pose || "none") as CompanionPose;
      if (data.interactionId) {
        this.interactionIds[charId] = data.interactionId;
      }

      this.messages[charId].push({
        id: `a-${Date.now()}`,
        role: "assistant",
        text: replyText,
        source: data.source === "gemini" ? "gemini" : "local",
        timestamp: formatTimeNow(),
      });
      this.renderChatMessages();

      this.avatar.setExpression(expr, 3000);
      if (pose !== "none") {
        this.avatar.playPose(pose);
      }
      this.showBubble(replyText, 4800);
    } catch {
      const fallback = "通信がちょっと不安定みたい。また話しかけてね！";
      this.messages[charId].push({
        id: `e-${Date.now()}`,
        role: "assistant",
        text: fallback,
        source: "local",
        timestamp: formatTimeNow(),
      });
      this.renderChatMessages();
      this.avatar.setExpression("miss", 2200);
      this.showBubble(fallback, 3600);
    } finally {
      this.isSending = false;
      this.chatSendBtn.disabled = false;
    }
  }

  private bindEvents(): void {
    // Pointer & touch gaze tracking across entire screen
    const trackPoint = (x: number, y: number) => {
      if (!this.settings.trackPointer) return;
      this.avatar.lookAtClientPoint(x, y);
    };

    window.addEventListener("pointermove", (e) => trackPoint(e.clientX, e.clientY), { passive: true });
    window.addEventListener(
      "touchmove",
      (e) => {
        if (e.touches[0]) {
          trackPoint(e.touches[0].clientX, e.touches[0].clientY);
        }
      },
      { passive: true }
    );

    // Character tap & double-tap reactions
    this.stageEl.addEventListener("pointerdown", (e) => {
      trackPoint(e.clientX, e.clientY);
      this.spawnTapRipple(e.clientX, e.clientY);
      const now = Date.now();
      const isDoubleTap = now - this.lastTapTime < 340;
      this.lastTapTime = isDoubleTap ? 0 : now;
      const line = this.avatar.triggerTapReaction(isDoubleTap);
      this.showBubble(line, 3200);
    });

    // Motion action chips
    this.actionStripEl.addEventListener("click", (e) => {
      const btn = (e.target as HTMLElement).closest<HTMLButtonElement>(".action-chip");
      if (!btn) return;
      const pose = btn.dataset.pose as CompanionPose;
      const bubble = btn.dataset.bubble || "";
      this.avatar.playPose(pose);
      if (bubble) this.showBubble(bubble, 3600);
    });

    // Main nav & drawer close buttons
    this.shell.addEventListener("click", (e) => {
      const btn = (e.target as HTMLElement).closest<HTMLElement>("[data-action]");
      if (!btn) return;
      const action = btn.dataset.action;

      if (action === "cycle-char") {
        const order: CharacterId[] = ["female", "male", "eye"];
        const next = order[(order.indexOf(this.settings.character) + 1) % order.length];
        this.switchCharacter(next);
      } else if (action === "open-chat") {
        this.setDrawers(true, false);
      } else if (action === "open-settings") {
        this.renderSettingsBody();
        this.setDrawers(false, true);
      } else if (action === "wallpaper-only") {
        this.setWallpaperOnly(true);
      } else if (action === "exit-wallpaper-only") {
        this.shell.classList.remove("home-preview");
        this.setWallpaperOnly(false);
      } else if (action === "enter-home-preview") {
        this.setWallpaperOnly(true);
        this.shell.classList.add("home-preview");
      } else if (action === "exit-home-preview") {
        this.shell.classList.remove("home-preview");
        this.setWallpaperOnly(false);
      } else if (action === "close-drawers") {
        this.setDrawers(false, false);
      } else if (action === "toggle-fullscreen") {
        if (!document.fullscreenElement) {
          document.documentElement.requestFullscreen?.().catch(() => {});
        } else {
          document.exitFullscreen?.().catch(() => {});
        }
      } else if (action === "reset-layout") {
        this.settings.scale = 1;
        this.settings.offsetY = 0;
        saveSettings(this.settings);
        this.applyStageTransform();
        this.renderSettingsBody();
      } else if (action === "save-api-key") {
        const input = this.settingsBodyEl.querySelector<HTMLInputElement>(".api-key-input");
        if (input) {
          this.settings.geminiApiKey = input.value.trim();
          saveSettings(this.settings);
          this.updateChatModeBadge();
          this.renderSettingsBody();
          this.showBubble(
            this.settings.geminiApiKey ? "AI会話モードを有効にしました！" : "ローカル会話モードに切り替えました！",
            3200
          );
        }
      }
    });

    this.drawerBackdrop.addEventListener("click", () => this.setDrawers(false, false));

    // Quick reply chips
    this.chatDrawer.addEventListener("click", (e) => {
      const btn = (e.target as HTMLElement).closest<HTMLButtonElement>("[data-quick]");
      if (!btn?.dataset.quick) return;
      void this.sendChatMessage(btn.dataset.quick);
    });

    // Chat submit
    const form = this.chatDrawer.querySelector<HTMLFormElement>(".chat-form")!;
    form.addEventListener("submit", (e) => {
      e.preventDefault();
      void this.sendChatMessage(this.chatInputEl.value);
    });

    // Settings controls
    this.settingsBodyEl.addEventListener("click", (e) => {
      const target = e.target as HTMLElement;

      const charBtn = target.closest<HTMLElement>("[data-select-char]");
      if (charBtn?.dataset.selectChar) {
        this.switchCharacter(charBtn.dataset.selectChar as CharacterId);
        return;
      }

      const themeBtn = target.closest<HTMLElement>("[data-select-theme]");
      if (themeBtn?.dataset.selectTheme) {
        const nextTheme = themeBtn.dataset.selectTheme as BackgroundThemeId;
        if (nextTheme === "custom") {
          this.bgFileInput.click();
          return;
        }
        this.settings.theme = nextTheme;
        saveSettings(this.settings);
        this.applyTheme();
        this.renderSettingsBody();
        return;
      }

      const cropBtn = target.closest<HTMLElement>("[data-crop]");
      if (cropBtn?.dataset.crop) {
        this.settings.cropMode = cropBtn.dataset.crop as CropMode;
        saveSettings(this.settings);
        this.avatar.setCropMode(this.settings.cropMode);
        this.renderSettingsBody();
        return;
      }

      const clockBtn = target.closest<HTMLElement>("[data-clock]");
      if (clockBtn?.dataset.clock) {
        this.settings.clockStyle = clockBtn.dataset.clock as ClockStyle;
        saveSettings(this.settings);
        this.applyClockStyle();
        this.renderSettingsBody();
      }
    });

    this.settingsBodyEl.addEventListener("input", (e) => {
      const input = e.target as HTMLInputElement;
      if (input.dataset.range === "scale") {
        this.settings.scale = Number(input.value);
        const label = this.settingsBodyEl.querySelector(".val-scale");
        if (label) label.textContent = `${Math.round(this.settings.scale * 100)}%`;
        this.applyStageTransform();
        saveSettings(this.settings);
      } else if (input.dataset.range === "offsetY") {
        this.settings.offsetY = Number(input.value);
        const label = this.settingsBodyEl.querySelector(".val-offset");
        if (label) label.textContent = `${this.settings.offsetY}px`;
        this.applyStageTransform();
        saveSettings(this.settings);
      }
    });

    this.settingsBodyEl.addEventListener("change", (e) => {
      const input = e.target as HTMLInputElement;
      const key = input.dataset.toggle;
      if (!key) return;
      if (key === "trackPointer") {
        this.settings.trackPointer = input.checked;
        this.avatar.setTrackPointer(input.checked);
      } else if (key === "eyeAutoGaze") {
        this.settings.eyeAutoGaze = input.checked;
        this.avatar.setEyeAutoGaze(input.checked);
      } else if (key === "flipX") {
        this.settings.flipX = input.checked;
        this.avatar.setFlipX(input.checked);
      } else if (key === "particlesEnabled") {
        this.settings.particlesEnabled = input.checked;
        this.ambient.setEnabled(input.checked);
      }
      saveSettings(this.settings);
    });

    // Custom wallpaper image upload
    this.bgFileInput.addEventListener("change", () => {
      const file = this.bgFileInput.files?.[0];
      if (!file) return;
      const reader = new FileReader();
      reader.onload = () => {
        if (typeof reader.result === "string") {
          this.settings.customBgDataUrl = reader.result;
          this.settings.theme = "custom";
          saveSettings(this.settings);
          this.applyTheme();
          this.renderSettingsBody();
          this.showBubble("オリジナルの壁紙に変更しました！", 3000);
        }
      };
      reader.readAsDataURL(file);
      this.bgFileInput.value = "";
    });
  }

  private startClock(): void {
    const update = () => {
      const now = new Date();
      this.clockTimeEl.textContent = formatTimeNow();
      this.clockDateEl.textContent = formatDateNow();
      this.clockStatusEl.textContent = `✨ ${getTimeGreeting(now.getHours())}`;
      if (this.settings.theme === "auto") {
        this.applyTheme();
      }
    };
    update();
    window.setInterval(update, 15000);
  }
}

const app = new LuminaApp();
void app.init();
