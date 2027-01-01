import "./styles.css";
import { AmbientCanvas, getMoonPhase, getMoonPhaseLabel } from "./ambientCanvas";
import { CHARACTER_META, UnifiedAvatarController } from "./avatarController";
import {
  buildAmbientUserPrompt,
  callGeminiAmbientDirect,
  callGeminiDirect,
  fetchNearbyCafesAndBakeries,
  fetchOpenMeteoDirect,
  formatGeminiErrorReason,
  generateInstantLocalReply,
  getWbgtLevelLabel,
  testGeminiApiKeyDirect,
  type AmbientContext,
} from "./directClient";
import type {
  AppSettings,
  BackgroundThemeId,
  BustFrameStyle,
  CharacterId,
  CharacterLayout,
  ChatMessage,
  ClockStyle,
  CompanionExpression,
  CompanionPose,
  CropMode,
  DayNightMode,
  FpsMode,
  NearbySpot,
  ResolvedTempEffect,
  ResolvedThemeId,
  ResolvedWeatherEffect,
  TemperatureEffectMode,
  TwilightPhase,
  WeatherEffectMode,
  WeatherState,
} from "./types";

const STORAGE_KEY = "lumina_live2d_settings_v2";

const DEFAULT_CHARACTER_LAYOUTS: Record<CharacterId, CharacterLayout> = {
  female: { scale: 0.9, offsetX: 0, offsetY: -125, cropMode: "bust", flipX: false },
  male: { scale: 0.9, offsetX: 0, offsetY: -125, cropMode: "bust", flipX: false },
  eye: { scale: 0.85, offsetX: 0, offsetY: -125, cropMode: "bust", flipX: false },
};

const DEFAULT_SETTINGS: AppSettings = {
  character: "female",
  cropMode: "bust",
  bustFrame: "curve",
  flipX: false,
  scale: 0.9,
  offsetX: 0,
  offsetY: -125,
  characterLayouts: {
    female: { ...DEFAULT_CHARACTER_LAYOUTS.female },
    male: { ...DEFAULT_CHARACTER_LAYOUTS.male },
    eye: { ...DEFAULT_CHARACTER_LAYOUTS.eye },
  },
  trackPointer: true,
  eyeAutoGaze: false,
  wakeReactionEnabled: true,
  wakeSmartEnabled: true,
  wakePoses: {
    female: ["bye", "glint", "receive_light"],
    male: ["bye", "ganbatte", "advice"],
    eye: ["blink", "bye"],
  },
  ambientCommentEnabled: true,
  ambientCommentY: 28.5,
  aiAmbientEnabled: true,
  theme: "auto",
  dayNightMode: "auto",
  moonX: 0.78,
  moonY: 0.13,
  particlesEnabled: true,
  weatherMode: "auto",
  tempMode: "auto",
  rainChromaticEnabled: true,
  tiltSensorEnabled: false,
  fpsMode: "auto",
  weatherLat: null,
  weatherLon: null,
  weatherPlaceLabel: "",
  clockStyle: "hidden",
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

const WEATHER_OPTIONS: Array<{ id: WeatherEffectMode; icon: string; label: string }> = [
  { id: "auto", icon: "📍", label: "現在地" },
  { id: "clear", icon: "☀️", label: "晴れ" },
  { id: "partly_cloudy", icon: "⛅", label: "薄曇り" },
  { id: "cloudy", icon: "☁️", label: "くもり" },
  { id: "fog", icon: "🌫️", label: "霧" },
  { id: "drizzle", icon: "💧", label: "霧雨" },
  { id: "rain", icon: "🌦️", label: "雨" },
  { id: "heavy_rain", icon: "🌧️", label: "大雨" },
  { id: "freezing_rain", icon: "🧊", label: "みぞれ" },
  { id: "snow", icon: "❄️", label: "雪" },
  { id: "heavy_snow", icon: "🌨️", label: "大雪" },
  { id: "thunder", icon: "⚡", label: "雷雨" },
  { id: "off", icon: "🚫", label: "OFF" },
];

const TEMP_OPTIONS: Array<{ id: TemperatureEffectMode; icon: string; label: string }> = [
  { id: "auto", icon: "📍", label: "自動" },
  { id: "freezing", icon: "🧊", label: "氷点下" },
  { id: "cold", icon: "🧣", label: "寒い" },
  { id: "mild", icon: "🙂", label: "快適" },
  { id: "warm", icon: "🌤️", label: "暖かい" },
  { id: "hot", icon: "🔥", label: "猛暑" },
  { id: "off", icon: "🚫", label: "OFF" },
];

const LAYOUT_PRESETS: Record<
  string,
  { label: string; scale: number; offsetX: number; offsetY: number; cropMode: CropMode }
> = {
  above_fp: { label: "指紋の上（標準）", scale: 0.9, offsetX: 0, offsetY: -125, cropMode: "bust" },
  corner_right: { label: "右下ひょっこり", scale: 0.85, offsetX: 85, offsetY: -25, cropMode: "bust" },
  full_center: { label: "全身（指紋の上）", scale: 0.85, offsetX: 0, offsetY: -110, cropMode: "full" },
};

const QUICK_REPLIES = ["おはよう！", "応援して！", "ちょっと疲れた", "光を飛ばして", "今何時？", "バイバイ"];

const WEEKDAYS = ["日", "月", "火", "水", "木", "金", "土"];
const CLOUD_RUN_API_BASE = "https://live2d-companion-859237352126.asia-southeast1.run.app";

declare global {
  interface Window {
    AndroidWallpaperBridge?: {
      saveSettings(json: string): void;
      getSettings(): string;
      setTopBarVisible?(visible: boolean): void;
    };
    LuminaWallpaperBridge?: {
      setRainSensorActive?(active: boolean): void;
    };
    __luminaApplyConfig?: (json: string) => void;
    __luminaTouch?: (type: "down" | "move" | "tap" | "doubletap", nx: number, ny: number) => void;
    __luminaWake?: (batteryPct?: number, isCharging?: boolean, isPowerSave?: boolean) => void;
    __luminaVisibility?: (visible: boolean) => void;
    __luminaTilt?: (gx: number, gy: number) => void;
  }
}

const IS_ANDROID_APK =
  window.location.hostname === "appassets.androidplatform.net" ||
  Boolean(window.AndroidWallpaperBridge);
const API_BASE = IS_ANDROID_APK ? CLOUD_RUN_API_BASE : "";

function parseQueryOverrides(): Partial<AppSettings> {
  const params = new URLSearchParams(window.location.search);
  const overrides: Partial<AppSettings> = {};
  const ch = params.get("char");
  if (ch === "female" || ch === "male" || ch === "eye") overrides.character = ch;
  const theme = params.get("theme") as BackgroundThemeId | null;
  if (theme && THEME_SWATCHES.some((t) => t.id === theme)) overrides.theme = theme;
  const weather = params.get("weather") as WeatherEffectMode | null;
  if (weather && WEATHER_OPTIONS.some((w) => w.id === weather)) overrides.weatherMode = weather;
  const temp = params.get("temp") as TemperatureEffectMode | null;
  if (temp && TEMP_OPTIONS.some((t) => t.id === temp)) overrides.tempMode = temp;
  const time = params.get("time");
  if (time === "day" || time === "night" || time === "auto") overrides.dayNightMode = time;
  const frame = params.get("frame");
  if (frame === "brooch" || frame === "curve" || frame === "none") overrides.bustFrame = frame;
  const clock = params.get("clock");
  if (clock === "large" || clock === "compact" || clock === "hidden") overrides.clockStyle = clock;
  const crop = params.get("crop");
  if (crop === "bust" || crop === "full") overrides.cropMode = crop;
  if (params.get("flip") === "1") overrides.flipX = true;
  if (params.get("particles") === "0") overrides.particlesEnabled = false;
  if (params.get("chromatic") === "0") overrides.rainChromaticEnabled = false;
  if (params.get("tilt") === "1") overrides.tiltSensorEnabled = true;
  if (params.get("tilt") === "0") overrides.tiltSensorEnabled = false;
  return overrides;
}

function loadSettings(): AppSettings {
  let base: AppSettings = {
    ...DEFAULT_SETTINGS,
    characterLayouts: {
      female: { ...DEFAULT_CHARACTER_LAYOUTS.female },
      male: { ...DEFAULT_CHARACTER_LAYOUTS.male },
      eye: { ...DEFAULT_CHARACTER_LAYOUTS.eye },
    },
    wakePoses: {
      female: [...DEFAULT_SETTINGS.wakePoses.female],
      male: [...DEFAULT_SETTINGS.wakePoses.male],
      eye: [...DEFAULT_SETTINGS.wakePoses.eye],
    },
  };
  try {
    const androidRaw = window.AndroidWallpaperBridge?.getSettings?.();
    const raw = androidRaw || localStorage.getItem(STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw) as Partial<AppSettings>;
      const activeChar: CharacterId =
        parsed.character === "female" || parsed.character === "male" || parsed.character === "eye"
          ? parsed.character
          : base.character;

      const layouts: Record<CharacterId, CharacterLayout> = {
        female: { ...DEFAULT_CHARACTER_LAYOUTS.female, ...(parsed.characterLayouts?.female ?? {}) },
        male: { ...DEFAULT_CHARACTER_LAYOUTS.male, ...(parsed.characterLayouts?.male ?? {}) },
        eye: { ...DEFAULT_CHARACTER_LAYOUTS.eye, ...(parsed.characterLayouts?.eye ?? {}) },
      };

      // Backward compatibility: if upgrading from a save without characterLayouts, seed active character
      if (!parsed.characterLayouts) {
        layouts[activeChar] = {
          scale: typeof parsed.scale === "number" ? parsed.scale : layouts[activeChar].scale,
          offsetX: typeof parsed.offsetX === "number" ? parsed.offsetX : layouts[activeChar].offsetX,
          offsetY: typeof parsed.offsetY === "number" ? parsed.offsetY : layouts[activeChar].offsetY,
          cropMode: parsed.cropMode === "full" || parsed.cropMode === "bust" ? parsed.cropMode : layouts[activeChar].cropMode,
          flipX: typeof parsed.flipX === "boolean" ? parsed.flipX : layouts[activeChar].flipX,
        };
      }

      const activeLayout = layouts[activeChar];
      base = {
        ...base,
        ...parsed,
        scale: activeLayout.scale,
        offsetX: activeLayout.offsetX,
        offsetY: activeLayout.offsetY,
        cropMode: activeLayout.cropMode,
        flipX: activeLayout.flipX,
        characterLayouts: layouts,
        wakePoses: {
          female: Array.isArray(parsed.wakePoses?.female)
            ? parsed.wakePoses.female
            : [...DEFAULT_SETTINGS.wakePoses.female],
          male: Array.isArray(parsed.wakePoses?.male)
            ? parsed.wakePoses.male
            : [...DEFAULT_SETTINGS.wakePoses.male],
          eye: Array.isArray(parsed.wakePoses?.eye)
            ? parsed.wakePoses.eye
            : [...DEFAULT_SETTINGS.wakePoses.eye],
        },
      };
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

function resolveTheme(
  theme: BackgroundThemeId,
  hasCustomBg: boolean,
  dayNightMode: DayNightMode,
  sunriseMs: number | null = null,
  sunsetMs: number | null = null
): ResolvedThemeId {
  if (theme === "custom" && hasCustomBg) return "custom";
  if (theme !== "auto" && theme !== "custom") return theme;
  if (dayNightMode === "night") return "midnight";
  if (dayNightMode === "day") return "daylight";
  if (sunriseMs !== null && sunsetMs !== null) {
    const now = Date.now();
    if (now >= sunriseMs - 35 * 60_000 && now < sunriseMs + 60 * 60_000) return "morning";
    if (now >= sunriseMs + 60 * 60_000 && now < sunsetMs - 50 * 60_000) return "daylight";
    if (now >= sunsetMs - 50 * 60_000 && now < sunsetMs + 35 * 60_000) return "sunset";
    return "midnight";
  }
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

function getWeatherGreeting(effect: ResolvedWeatherEffect): string | null {
  switch (effect) {
    case "heavy_snow":
      return "すごい大雪ですね🌨️ 足元に気をつけて暖かくしてくださいね！";
    case "snow":
      return "雪が降っていますね❄️ 暖かくしてくださいね！";
    case "freezing_rain":
      return "冷たいみぞれみたいですね🧊 路面が滑りやすいので気をつけて！";
    case "heavy_rain":
      return "強い大雨ですね🌧️ 外出のときは濡れないよう気をつけて！";
    case "rain":
      return "雨が降っていますね☔ 傘を忘れずに！";
    case "drizzle":
      return "しとしと霧雨ですね💧 落ち着いた時間になりそうです。";
    case "fog":
      return "霧が出ていて幻想的ですね🌫️ 移動のときは気をつけて！";
    case "thunder":
      return "雷雨みたいですね⚡ 安全な場所でお過ごしください！";
    case "partly_cloudy":
      return "穏やかな薄曇りですね⛅ 過ごしやすい一日になりますように！";
    case "clear":
      return "いいお天気ですね☀️ 素敵な一日になりますように！";
    default:
      return null;
  }
}

function getWeatherIcon(effect: ResolvedWeatherEffect): string {
  switch (effect) {
    case "clear":
      return "☀️";
    case "partly_cloudy":
      return "⛅";
    case "cloudy":
      return "☁️";
    case "fog":
      return "🌫️";
    case "drizzle":
      return "💧";
    case "rain":
      return "🌦️";
    case "heavy_rain":
      return "🌧️";
    case "freezing_rain":
      return "🧊";
    case "snow":
      return "❄️";
    case "heavy_snow":
      return "🌨️";
    case "thunder":
      return "⚡";
    default:
      return "✨";
  }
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
  private weatherFetching = false;
  private weatherState: WeatherState = {
    effect: "off",
    temperatureC: null,
    apparentTempC: null,
    humidityPct: null,
    wbgtC: null,
    weatherCode: null,
    isDay: new Date().getHours() >= 6 && new Date().getHours() < 18,
    label: "未取得",
    sunriseMs: null,
    sunsetMs: null,
    sunriseLabel: "",
    sunsetLabel: "",
    updatedAt: 0,
  };
  private nearbySpots: NearbySpot[] = [];
  private nearbySpotsKey = "";
  private nearbySpotsFetchedAt = 0;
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
  private mockLockClockEl!: HTMLElement;
  private mockLockDateEl!: HTMLElement;
  private ambientCommentCardEl!: HTMLElement;
  private ambientCommentAuthorEl!: HTMLElement;
  private ambientCommentTagEl!: HTMLElement;
  private ambientCommentTextEl!: HTMLElement;
  private bubbleEl!: HTMLElement;
  private stageEl!: HTMLElement;
  private avatarHostEl!: HTMLElement;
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
  private chatNoticeTimer: number | null = null;
  private lastTapTime = 0;
  private lastWakeTime = 0;
  private wakeCount = 0;
  private tiltListenerActive = false;
  private nativeTiltTimestamp = 0;
  private aiAmbientCacheKey = "";
  private aiAmbientText = "";
  private aiAmbientFetchedAt = 0;
  private aiAmbientInFlight = false;
  private lastAiTapAt = 0;
  private layoutEditMode = false;
  private activeSettingsTab: "character" | "weather" | "reaction" | "system" = "character";
  private moonDragHandleEl!: HTMLElement;
  private layoutEditScaleEl!: HTMLElement;
  private activeDragTarget: "avatar" | "moon" | "comment" | null = null;
  private dragStartX = 0;
  private dragStartY = 0;
  private dragOrigOffsetX = 0;
  private dragOrigOffsetY = 0;
  private isPowerSave = false;
  private isDisplayVisible = true;
  private aiTesting = false;
  private lastAiStatus: {
    ok: boolean;
    source: "chat" | "ambient" | "test";
    message: string;
    time: string;
  } | null = null;

  public async init(): Promise<void> {
    this.restoreAiStatus();
    this.renderShell();
    this.ambient = new AmbientCanvas(
      this.shell.querySelector(".ambient-canvas") as HTMLCanvasElement,
      this.shell.querySelector(".rain-glass-canvas") as HTMLCanvasElement,
      () => this.avatarHostEl.querySelector("canvas")
    );
    this.avatar = new UnifiedAvatarController(this.avatarHostEl);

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
    this.applyWeatherVisuals();
    this.applyClockStyle();
    this.mountCurrentAvatar();
    this.applyFpsCap();
    this.renderActionStrip();
    this.renderSettingsBody();
    this.renderChatMessages();
    this.bindEvents();
    this.startClock();

    const params = new URLSearchParams(window.location.search);
    const isWallpaperParam = params.get("wallpaper") === "1";
    const isNativeWallpaper = params.get("native") === "1";
    const isLockPreview = params.get("preview") === "lock" || params.get("preview") === "home";
    if (isWallpaperParam || isNativeWallpaper || isLockPreview) {
      this.setWallpaperOnly(true);
    }
    if (isLockPreview && !isNativeWallpaper) {
      this.shell.classList.add("lock-preview");
    }
    if (isNativeWallpaper) {
      this.shell.classList.add("native-wallpaper");
    }

    window.__luminaApplyConfig = (json: string) => {
      try {
        const incoming = JSON.parse(json) as Partial<AppSettings>;
        const prevChar = this.settings.character;
        const prevWeatherMode = this.settings.weatherMode;
        const prevLat = this.settings.weatherLat;
        const prevLon = this.settings.weatherLon;
        this.settings = { ...DEFAULT_SETTINGS, ...this.settings, ...incoming };
        this.applyTheme();
        this.applyClockStyle();
        this.applyWeatherVisuals();
        this.applyFpsCap();
        if (
          this.settings.weatherMode === "auto" &&
          (prevWeatherMode !== "auto" ||
            prevLat !== this.settings.weatherLat ||
            prevLon !== this.settings.weatherLon)
        ) {
          void this.refreshAutoWeather();
        }
        if (prevChar !== this.settings.character) {
          this.mountCurrentAvatar();
          this.renderActionStrip();
        } else {
          this.avatar.setCropMode(this.settings.cropMode);
          this.avatar.setFlipX(this.settings.flipX);
          this.avatar.setTrackPointer(this.settings.trackPointer);
          this.avatar.setEyeAutoGaze(this.settings.eyeAutoGaze);
          this.applyStageTransform();
          this.applyBustFrame();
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
      if (type === "tap" || type === "doubletap") {
        this.handleAvatarTap(cx, cy, type === "doubletap");
      }
    };

    window.__luminaVisibility = (visible: boolean) => {
      this.handleDisplayVisibility(Boolean(visible));
    };

    window.__luminaWake = (batteryPct?: number, isCharging?: boolean, isPowerSave?: boolean) => {
      if (typeof batteryPct === "number" && batteryPct >= 0 && batteryPct <= 100) {
        this.batteryPct = Math.round(batteryPct);
        this.batteryCharging = Boolean(isCharging);
      }
      if (typeof isPowerSave === "boolean") {
        this.isPowerSave = isPowerSave;
      }
      this.applyFpsCap();
      this.triggerWakeReaction(false);
    };

    // Also observe Web Battery API in browser preview when available
    const nav = navigator as Navigator & {
      getBattery?: () => Promise<{
        level: number;
        charging: boolean;
        addEventListener?: (ev: string, fn: () => void) => void;
      }>;
    };
    if (typeof nav.getBattery === "function") {
      nav
        .getBattery()
        .then((bat) => {
          const syncBat = () => {
            this.batteryPct = Math.round(bat.level * 100);
            this.batteryCharging = Boolean(bat.charging);
            this.applyFpsCap();
          };
          syncBat();
          bat.addEventListener?.("levelchange", syncBat);
          bat.addEventListener?.("chargingchange", syncBat);
        })
        .catch(() => {});
    }

    window.__luminaTilt = (gx: number, gy: number) => {
      this.nativeTiltTimestamp = performance.now();
      if (this.settings.tiltSensorEnabled) {
        this.ambient?.setTiltGravity(gx, gy);
      }
    };

    document.addEventListener("visibilitychange", () => {
      const visible = document.visibilityState === "visible";
      this.handleDisplayVisibility(visible);
      if (visible) {
        this.triggerWakeReaction(false);
      }
    });

    // Refresh auto weather if coordinates were saved
    if (this.settings.weatherMode === "auto") {
      void this.refreshAutoWeather();
    }
    window.setInterval(() => {
      if (!this.isDisplayVisible || document.hidden) return;
      if (this.settings.weatherMode === "auto" && this.settings.weatherLat !== null) {
        void this.refreshAutoWeather();
      }
    }, 20 * 60 * 1000);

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

    // Trigger initial AI real-time ambient comment if Gemini is configured
    this.restoreNearbySpotsCache();
    this.restoreAiAmbientCache();
    void this.requestAiAmbientComment("ambient", false);

    if (!isNativeWallpaper && !isLockPreview) {
      window.setTimeout(() => {
        this.showBubble(CHARACTER_META[this.settings.character].greeting, 4000);
        this.avatar.playPose("bye");
      }, 350);
    }
  }

  private lastWakePose: CompanionPose | null = null;
  private batteryPct: number | null = null;
  private batteryCharging = false;

  private pickWakePose(charId: CharacterId, hour: number): {
    pose: CompanionPose | null;
    overrideLine: string | null;
  } {
    const userPool = this.settings.wakePoses?.[charId] ?? [];
    const pickFrom = (list: CompanionPose[]): CompanionPose | null => {
      if (list.length === 0) return null;
      const candidates = list.length > 1 ? list.filter((p) => p !== this.lastWakePose) : list;
      return candidates[Math.floor(Math.random() * candidates.length)] ?? list[0];
    };

    if (this.settings.wakeSmartEnabled) {
      // 1. Low battery (<= 20% & not charging): sleepy / battery reminder
      if (this.batteryPct !== null && this.batteryPct <= 20 && !this.batteryCharging) {
        const pose: CompanionPose =
          charId === "male" ? "advice" : "sleepy";
        const line =
          charId === "male"
            ? `バッテリー残り ${this.batteryPct}% だぞ！早めに充電しておけよ🔋`
            : charId === "eye"
              ? `バッテリー残り ${this.batteryPct}%…まぶたが重くなってきちゃった…🔋`
              : `バッテリー残り ${this.batteryPct}% みたい…そろそろ充電してあげてくださいね🔋`;
        return { pose, overrideLine: line };
      }

      // 2. Nearly full / charged (>= 95% & charging): energetic celebration
      if (this.batteryPct !== null && this.batteryPct >= 95 && this.batteryCharging) {
        const pose: CompanionPose =
          charId === "male" ? "ganbatte" : charId === "eye" ? "sparkle" : "happy_sway";
        const line =
          charId === "male"
            ? `充電ほぼ満タン（${this.batteryPct}%）だな！今日も全開でいこうぜ⚡`
            : charId === "eye"
              ? `充電いっぱい（${this.batteryPct}%）！瞳もキラキラしてるよ⚡`
              : `充電バッチリ（${this.batteryPct}%）！元気いっぱい出発できますね⚡`;
        return { pose, overrideLine: line };
      }

      // 3. Late night (23:00 - 04:59): sleepy / calm night pose (65% chance)
      if ((hour >= 23 || hour < 5) && Math.random() < 0.65) {
        const nightPool: CompanionPose[] =
          charId === "female"
            ? ["sleepy", "hand_on_chest_smile"]
            : charId === "male"
              ? ["bye", "receive_light"]
              : ["sleepy", "blink"];
        return { pose: pickFrom(nightPool), overrideLine: null };
      }

      // 4. Morning (05:00 - 09:59): blend cheerful morning greeting poses with user selection
      if (hour >= 5 && hour < 10 && Math.random() < 0.5) {
        const morningPool: CompanionPose[] =
          charId === "female"
            ? ["bye", "wink", "bow"]
            : charId === "male"
              ? ["bye", "ganbatte"]
              : ["wink", "sparkle"];
        return { pose: pickFrom(morningPool), overrideLine: null };
      }
    }

    return { pose: pickFrom(userPool), overrideLine: null };
  }

  private triggerWakeReaction(force = false): void {
    if (!force && !this.settings.wakeReactionEnabled) return;
    const now = Date.now();
    if (!force && now - this.lastWakeTime < 2500) return;
    this.lastWakeTime = now;
    this.wakeCount += 1;

    const charId = this.settings.character;
    const hour = new Date().getHours();
    const activeWeather = this.getActiveWeatherEffect();

    const { pose: chosen, overrideLine } = this.pickWakePose(charId, hour);
    if (chosen) {
      this.lastWakePose = chosen;
      this.avatar.playPose(chosen);
    } else {
      this.avatar.setExpression("happy", 2400);
    }

    // Refresh cached AI real-time ambient comment (respects 30-min cache to save quota)
    void this.requestAiAmbientComment("ambient", false);

    const weatherLine = getWeatherGreeting(activeWeather);
    let line: string;
    if (overrideLine) {
      line = overrideLine;
    } else if (weatherLine && this.wakeCount % 2 === 1) {
      line = weatherLine;
    } else if (hour >= 5 && hour < 11) {
      line =
        charId === "male"
          ? "おはよう！今日もいい一日にしようぜ。"
          : charId === "eye"
            ? "あ、おはよう…今日もちゃんと見てるよ。"
            : "おはようございます！今日も素敵な一日にしましょうね♪";
    } else if (hour >= 11 && hour < 17) {
      line =
        charId === "male"
          ? "お疲れ！午後もマイペースにいこうな。"
          : charId === "eye"
            ? "あ、画面ついた！ちょっと休憩する？"
            : "おかえりなさい！少しひと息つきましょうか♪";
    } else if (hour >= 17 && hour < 22) {
      line =
        charId === "male"
          ? "今日も一日お疲れさま！"
          : charId === "eye"
            ? "おかえり…今日もお疲れさま。"
            : "今日もお疲れさまです！ゆっくり休んでくださいね♪";
    } else {
      line =
        charId === "male"
          ? "遅くまでお疲れだな。無理しすぎんなよ。"
          : charId === "eye"
            ? "夜更かしさんだね…ぼくも起きてるよ🌙"
            : "静かな夜ですね🌙 あまり無理しないでくださいね。";
    }

    if (this.settings.ambientCommentEnabled) {
      this.showTransientAmbientNotice(line, "✨ おかえり", 4200);
    } else {
      this.showBubble(line, 3400);
    }
  }

  private renderShell(): void {
    const root = document.getElementById("app")!;
    root.innerHTML = `
      <div class="wallpaper-shell" data-theme="midnight" data-surface="dark" data-weather="off" data-time="night">
        <div class="custom-bg-scrim"></div>
        <div class="lockscreen-top-scrim"></div>
        <div class="weather-tint"></div>
        <canvas class="ambient-canvas" aria-hidden="true"></canvas>

        <header class="clock-overlay" aria-live="polite">
          <div class="clock-date"></div>
          <div class="clock-time"></div>
          <div class="clock-status-pill"></div>
        </header>

        <aside class="ambient-comment-card" aria-live="polite">
          <div class="ambient-comment-head">
            <span class="ambient-comment-author">イナ</span>
            <span class="ambient-comment-tag">いまの空</span>
          </div>
          <div class="ambient-comment-text"></div>
        </aside>

        <div class="speech-bubble" role="status" aria-live="polite"></div>

        <main class="avatar-stage-wrap">
          <div class="avatar-stage" data-bust-frame="brooch" title="タップでリアクション、ダブルタップで特別モーション">
            <div class="avatar-canvas-host"></div>
            <svg class="bust-frame-svg" viewBox="0 0 400 480" preserveAspectRatio="none" aria-hidden="true">
              <defs>
                <clipPath id="bust-arc-clip" clipPathUnits="objectBoundingBox">
                  <path d="M 0,0 L 1,0 L 1,0.85 L 0.815,0.85 Q 0.5,1.1167 0.185,0.85 L 0,0.85 Z" />
                </clipPath>
                <linearGradient id="brooch-gold" x1="0%" y1="0%" x2="100%" y2="0%">
                  <stop offset="0%" stop-color="rgba(255,255,255,0)" />
                  <stop offset="14%" stop-color="rgba(248,236,204,0.88)" />
                  <stop offset="50%" stop-color="rgba(255,252,240,0.98)" />
                  <stop offset="86%" stop-color="rgba(248,236,204,0.88)" />
                  <stop offset="100%" stop-color="rgba(255,255,255,0)" />
                </linearGradient>
                <linearGradient id="brooch-inner" x1="0%" y1="0%" x2="100%" y2="0%">
                  <stop offset="0%" stop-color="rgba(255,255,255,0)" />
                  <stop offset="18%" stop-color="rgba(226,232,240,0.6)" />
                  <stop offset="50%" stop-color="rgba(255,255,255,0.92)" />
                  <stop offset="82%" stop-color="rgba(226,232,240,0.6)" />
                  <stop offset="100%" stop-color="rgba(255,255,255,0)" />
                </linearGradient>
                <filter id="brooch-glow" x="-12%" y="-20%" width="124%" height="145%">
                  <feDropShadow dx="0" dy="2" stdDeviation="3" flood-color="rgba(15,23,42,0.34)" />
                </filter>
              </defs>

              <!-- Brooch style: deeper curved rim matched to character bust width + starlight clasp -->
              <g class="frame-brooch-only" filter="url(#brooch-glow)">
                <path
                  d="M 74,408 Q 200,536 326,408"
                  fill="none"
                  stroke="url(#brooch-gold)"
                  stroke-width="4.2"
                  stroke-linecap="round"
                />
                <path
                  d="M 94,418 Q 200,530 306,418"
                  fill="none"
                  stroke="url(#brooch-inner)"
                  stroke-width="1.5"
                  stroke-linecap="round"
                />
                <circle cx="140" cy="456" r="2.2" fill="rgba(255,252,240,0.88)" />
                <circle cx="260" cy="456" r="2.2" fill="rgba(255,252,240,0.88)" />
                <path
                  d="M 200,460 L 204.5,467.5 L 212,472 L 204.5,476.5 L 200,484 L 195.5,476.5 L 188,472 L 195.5,467.5 Z"
                  fill="#fffdf5"
                  stroke="rgba(217,199,154,0.92)"
                  stroke-width="1"
                />
              </g>

              <!-- Simple curve style: clean minimal deeper curved arc matched to character bust width -->
              <g class="frame-curve-only" filter="url(#brooch-glow)">
                <path
                  d="M 76,409 Q 200,535 324,409"
                  fill="none"
                  stroke="url(#brooch-inner)"
                  stroke-width="2.6"
                  stroke-linecap="round"
                />
              </g>
            </svg>
          </div>
        </main>

        <canvas class="rain-glass-canvas" aria-hidden="true"></canvas>

        <div class="hud-dock">
          <div class="action-strip" aria-label="キャラクターモーション"></div>
          <nav class="main-nav" aria-label="メインコントロール">
            <button type="button" class="nav-btn" data-action="cycle-char">
              <span class="nav-icon">🎭</span>
              <span class="nav-char-label">イナ</span>
            </button>
            <button type="button" class="nav-btn primary" data-action="open-chat">
              <span class="nav-icon">💬</span>
              <span>話しかける</span>
            </button>
            <button type="button" class="nav-btn" data-action="enter-lock-preview">
              <span class="nav-icon">🔒</span>
              <span>ロック確認</span>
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

        <div class="mock-lock-overlay" aria-hidden="true">
          <div class="mock-lock-top">
            <div class="mock-status-bar">
              <span>KDDI · au</span>
              <span>5G  🔋 76%</span>
            </div>
            <div class="mock-lock-widget">
              <div class="mock-lock-clock-big">21:56</div>
              <div class="mock-lock-date-weather">1月1日（金） ❄️ 0°C</div>
            </div>
          </div>

          <div class="mock-fingerprint">
            <span>👆</span>
            <span class="mock-fingerprint-label">指紋認証位置</span>
          </div>

          <div class="mock-lock-bottom">
            <div class="mock-lock-shortcuts">
              <div class="mock-shortcut-circle">📷</div>
              <div class="mock-shortcut-circle">💳</div>
            </div>
          </div>
        </div>

        <button type="button" class="exit-lock-preview-btn" data-action="exit-lock-preview">
          ✕ プレビュー終了
        </button>

        <div class="layout-edit-overlay" aria-label="画面上で配置を調整">
          <div class="moon-drag-handle" role="slider" aria-label="月の位置をドラッグ">
            <span class="moon-drag-icon">🌙</span>
            <span class="moon-drag-label">月をドラッグ</span>
          </div>
          <div class="layout-edit-toolbar">
            <div class="layout-edit-hint">🖐️ キャラ・月・通知コメントをドラッグで移動できます</div>
            <div class="layout-edit-actions">
              <button type="button" class="edit-tool-btn" data-action="edit-scale-down">－ 縮小</button>
              <span class="layout-edit-scale">90%</span>
              <button type="button" class="edit-tool-btn" data-action="edit-scale-up">＋ 拡大</button>
              <button type="button" class="edit-tool-btn" data-action="edit-layout-reset">リセット</button>
              <button type="button" class="edit-tool-btn primary" data-action="exit-layout-edit">✓ 完了</button>
            </div>
          </div>
        </div>

        <div class="drawer-backdrop"></div>

        <section class="bottom-drawer chat-drawer" aria-label="コンパニオンチャット">
          <div class="drawer-header">
            <div class="drawer-title-group">
              <h2 class="drawer-title chat-title">イナと話す</h2>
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
              <h2 class="drawer-title">ロック画面カスタマイズ</h2>
            </div>
            <button type="button" class="icon-close-btn" data-action="close-drawers" aria-label="閉じる">✕</button>
          </div>
          <div class="settings-tabs" role="tablist">
            <button type="button" class="settings-tab-btn active" data-settings-tab="character"><span>👤</span><span>キャラ</span></button>
            <button type="button" class="settings-tab-btn" data-settings-tab="weather"><span>🌤️</span><span>天気・背景</span></button>
            <button type="button" class="settings-tab-btn" data-settings-tab="reaction"><span>✨</span><span>反応・通知</span></button>
            <button type="button" class="settings-tab-btn" data-settings-tab="system"><span>🤖</span><span>AI・その他</span></button>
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
    this.mockLockClockEl = root.querySelector(".mock-lock-clock-big")!;
    this.mockLockDateEl = root.querySelector(".mock-lock-date-weather")!;
    this.ambientCommentCardEl = root.querySelector(".ambient-comment-card")!;
    this.ambientCommentAuthorEl = root.querySelector(".ambient-comment-author")!;
    this.ambientCommentTagEl = root.querySelector(".ambient-comment-tag")!;
    this.ambientCommentTextEl = root.querySelector(".ambient-comment-text")!;
    this.bubbleEl = root.querySelector(".speech-bubble")!;
    this.stageEl = root.querySelector(".avatar-stage")!;
    this.moonDragHandleEl = root.querySelector(".moon-drag-handle")!;
    this.layoutEditScaleEl = root.querySelector(".layout-edit-scale")!;
    this.avatarHostEl = root.querySelector(".avatar-canvas-host")!;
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

  private resolveIsDay(): boolean {
    if (this.settings.dayNightMode === "day") return true;
    if (this.settings.dayNightMode === "night") return false;
    // Real-time check against today's exact sunrise/sunset timestamps (no waiting for next 20-min fetch!)
    if (this.weatherState.sunriseMs !== null && this.weatherState.sunsetMs !== null) {
      const now = Date.now();
      return now >= this.weatherState.sunriseMs && now < this.weatherState.sunsetMs;
    }
    if (this.settings.weatherMode === "auto" && this.weatherState.updatedAt > 0) {
      return this.weatherState.isDay;
    }
    const h = new Date().getHours();
    return h >= 6 && h < 18;
  }

  private resolveTwilight(): { phase: TwilightPhase; strength: number } {
    if (this.settings.dayNightMode !== "auto") {
      return { phase: "none", strength: 0 };
    }
    const now = Date.now();
    if (this.weatherState.sunriseMs !== null && this.weatherState.sunsetMs !== null) {
      const srDiff = now - this.weatherState.sunriseMs;
      if (srDiff >= -35 * 60_000 && srDiff <= 45 * 60_000) {
        const strength = Math.max(0, 1 - Math.abs(srDiff) / (45 * 60_000));
        return { phase: "dawn", strength };
      }
      const ssDiff = now - this.weatherState.sunsetMs;
      if (ssDiff >= -45 * 60_000 && ssDiff <= 35 * 60_000) {
        const strength = Math.max(0, 1 - Math.abs(ssDiff) / (45 * 60_000));
        return { phase: "dusk", strength };
      }
      return { phase: "none", strength: 0 };
    }
    // Fallback twilight window when location is not yet fetched
    const d = new Date(now);
    const mins = d.getHours() * 60 + d.getMinutes();
    if (mins >= 5 * 60 + 30 && mins <= 7 * 60) {
      const strength = Math.max(0, 1 - Math.abs(mins - (6 * 60 + 15)) / 45);
      return { phase: "dawn", strength };
    }
    if (mins >= 17 * 60 && mins <= 18 * 60 + 30) {
      const strength = Math.max(0, 1 - Math.abs(mins - (17 * 60 + 45)) / 45);
      return { phase: "dusk", strength };
    }
    return { phase: "none", strength: 0 };
  }

  private getActiveWeatherEffect(): ResolvedWeatherEffect {
    if (this.settings.weatherMode === "auto") {
      return this.weatherState.effect;
    }
    return this.settings.weatherMode;
  }

  private resolveTempEffect(): ResolvedTempEffect {
    if (this.settings.tempMode !== "auto") return this.settings.tempMode;
    const t = this.weatherState.temperatureC;
    if (t === null) return "mild";
    if (t <= 0) return "freezing";
    if (t <= 8) return "cold";
    if (t <= 23) return "mild";
    if (t <= 29) return "warm";
    return "hot";
  }

  private isRainWeatherEffect(effect: ResolvedWeatherEffect): boolean {
    return (
      effect === "rain" ||
      effect === "heavy_rain" ||
      effect === "drizzle" ||
      effect === "freezing_rain" ||
      effect === "thunder"
    );
  }

  private getEffectiveMaxFps(): number {
    if (this.settings.fpsMode === "30") return 30;
    if (this.settings.fpsMode === "60") return 60;
    const lowBattery =
      this.batteryPct !== null && this.batteryPct <= 20 && !this.batteryCharging;
    return this.isPowerSave || lowBattery ? 30 : 60;
  }

  private applyFpsCap(): void {
    const fps = this.getEffectiveMaxFps();
    this.ambient?.setMaxFps(fps);
    this.avatar?.setMaxFps(fps);
  }

  private handleDisplayVisibility(visible: boolean): void {
    this.isDisplayVisible = visible;
    this.ambient?.setPaused(!visible);
    this.avatar?.setPaused(!visible);
    if (visible) {
      this.applyFpsCap();
      if (
        this.settings.weatherMode === "auto" &&
        this.settings.weatherLat !== null &&
        Date.now() - this.weatherState.updatedAt >= 20 * 60 * 1000
      ) {
        void this.refreshAutoWeather();
      }
    }
  }

  private applyWeatherVisuals(): void {
    const active = this.getActiveWeatherEffect();
    const isDay = this.resolveIsDay();
    const temp = this.resolveTempEffect();
    const twilight = this.resolveTwilight();
    this.shell.dataset.weather = active;
    this.shell.dataset.time = isDay ? "day" : "night";
    this.ambient?.setWeather(active, isDay);
    this.ambient?.setTwilight(twilight.phase, twilight.strength);
    this.ambient?.setTemperatureEffect(temp);
    this.ambient?.setRainChromaticEnabled(this.settings.rainChromaticEnabled);
    this.ambient?.setMoonPosition(this.settings.moonX, this.settings.moonY);
    this.updateMoonHandlePosition();
    this.avatar?.setWeather(active);
    void this.syncTiltSensor(false);
    this.updateMockLockHeader();
    this.updateAmbientComment();
  }

  private handleDeviceOrientation = (e: DeviceOrientationEvent): void => {
    if (!this.settings.tiltSensorEnabled) return;
    // Prefer native Android WallpaperService gravity feed when active
    if (performance.now() - this.nativeTiltTimestamp < 1200) return;
    if (e.beta === null || e.gamma === null) return;

    const betaRad = (e.beta * Math.PI) / 180;
    const gammaRad = (e.gamma * Math.PI) / 180;
    // Exact gravity projection from W3C Z-X'-Y'' Euler angles onto screen plane (+X right, +Y down).
    // Multiplying by cos(beta) prevents both exaggerated upright gamma spikes and face-down L/R inversion.
    let gx = Math.cos(betaRad) * Math.sin(gammaRad);
    let gy = Math.sin(betaRad);

    // Adjust for screen orientation angle (landscape / inverted)
    const screenAngle =
      typeof screen !== "undefined" && screen.orientation && typeof screen.orientation.angle === "number"
        ? screen.orientation.angle
        : 0;
    if (screenAngle === 90) {
      const ox = gx;
      gx = gy;
      gy = -ox;
    } else if (screenAngle === 270 || screenAngle === -90) {
      const ox = gx;
      gx = -gy;
      gy = ox;
    } else if (screenAngle === 180) {
      gx = -gx;
      gy = -gy;
    }

    this.ambient?.setTiltGravity(gx, gy);
  };

  private async syncTiltSensor(requestPermissionFromGesture: boolean): Promise<void> {
    const enabled = this.settings.tiltSensorEnabled;
    const isRainy = this.isRainWeatherEffect(this.getActiveWeatherEffect());
    const shouldListen = enabled && isRainy;
    this.ambient?.setTiltSensorEnabled(enabled);
    window.LuminaWallpaperBridge?.setRainSensorActive?.(isRainy);

    if (!shouldListen) {
      if (this.tiltListenerActive) {
        window.removeEventListener("deviceorientation", this.handleDeviceOrientation);
        this.tiltListenerActive = false;
      }
      return;
    }

    if (typeof window === "undefined" || typeof DeviceOrientationEvent === "undefined") {
      return;
    }

    // Request iOS Safari motion/orientation permission when toggled by user gesture
    const doe = DeviceOrientationEvent as unknown as {
      requestPermission?: () => Promise<"granted" | "denied">;
    };
    if (requestPermissionFromGesture && typeof doe.requestPermission === "function") {
      try {
        const res = await doe.requestPermission();
        if (res !== "granted") {
          this.settings.tiltSensorEnabled = false;
          this.ambient?.setTiltSensorEnabled(false);
          saveSettings(this.settings);
          this.renderSettingsBody();
          this.showBubble("傾きセンサーの許可がオフになっています。", 2600);
          return;
        }
      } catch {
        // ignore if unsupported
      }
    }

    if (!this.tiltListenerActive) {
      window.addEventListener("deviceorientation", this.handleDeviceOrientation, { passive: true });
      this.tiltListenerActive = true;
    }
  }

  private updateAmbientComment(): void {
    if (!this.ambientCommentCardEl) return;
    this.applyAmbientCommentPosition();
    if (this.chatNoticeTimer !== null) return;
    if (!this.settings.ambientCommentEnabled) {
      this.ambientCommentCardEl.classList.add("hidden");
      return;
    }
    this.ambientCommentCardEl.classList.remove("hidden");

    const charId = this.settings.character;
    const meta = CHARACTER_META[charId];
    const weather = this.getActiveWeatherEffect();
    const temp = this.resolveTempEffect();
    const isDay = this.resolveIsDay();
    const hour = new Date().getHours();
    const ws = this.weatherState;

    this.ambientCommentAuthorEl.textContent = `${meta.name}`;
    const tempTag =
      ws.apparentTempC !== null
        ? ` 体感${ws.apparentTempC}°C`
        : ws.temperatureC !== null
          ? ` ${ws.temperatureC}°C`
          : "";
    const wbgtTag = ws.wbgtC !== null && ws.wbgtC >= 25 ? ` WBGT ${ws.wbgtC}` : "";
    const weatherLabel =
      this.settings.weatherMode === "auto" && ws.updatedAt > 0
        ? `${getWeatherIcon(weather)} ${ws.label}${tempTag}${wbgtTag}`
        : weather !== "off"
          ? `${getWeatherIcon(weather)} ${WEATHER_OPTIONS.find((w) => w.id === weather)?.label ?? ""}`
          : isDay
            ? "☀️ いまの空"
            : "🌙 夜の空";
    this.ambientCommentTagEl.textContent = weatherLabel;

    // Pick a rich, natural comment matching outdoor weather, WBGT, apparent temp, and nearby spots (no moon phase comments)
    const candidates: string[] = [];

    if (ws.wbgtC !== null && ws.wbgtC >= 28) {
      const level = getWbgtLevelLabel(ws.wbgtC);
      candidates.push(
        charId === "male"
          ? `WBGT（暑さ指数）が ${ws.wbgtC} で「${level}」だぞ！水分と塩分をしっかり補給しろよ💧`
          : charId === "eye"
            ? `暑さ指数（WBGT）が ${ws.wbgtC} の${level}レベルだよ…涼しい場所で休んでね💧`
            : `暑さ指数（WBGT）が ${ws.wbgtC} で${level}みたい…！こまめに水分補給して無理しないでくださいね💧`
      );
    } else if (ws.wbgtC !== null && ws.wbgtC >= 25) {
      candidates.push(
        charId === "male"
          ? `WBGTが ${ws.wbgtC}（警戒）まで上がってるな。こまめに休憩と水分をとれよ！`
          : charId === "eye"
            ? `WBGTが ${ws.wbgtC} だよ。冷たい飲み物をそばに置いておこうね💧`
            : `WBGT（暑さ指数）が ${ws.wbgtC} で警戒レベルです☀️ 休憩しながら過ごしてくださいね。`
      );
    }

    if (ws.apparentTempC !== null) {
      if (ws.apparentTempC <= 3) {
        candidates.push(
          charId === "male"
            ? `体感気温が ${ws.apparentTempC}℃ しかないぞ。マフラーと手袋を忘れるなよ🧣`
            : charId === "eye"
              ? `体感 ${ws.apparentTempC}℃ だって…すごく冷えるから暖かくしてね❄️`
              : `体感気温が ${ws.apparentTempC}℃ くらいみたいです🧣 首元を暖かくしてお出かけくださいね。`
        );
      } else if (ws.apparentTempC >= 30) {
        candidates.push(
          charId === "male"
            ? `体感気温 ${ws.apparentTempC}℃ は堪えるな…日陰を選んで歩けよ！`
            : charId === "eye"
              ? `体感 ${ws.apparentTempC}℃ だよ…むわっと暑いね☀️`
              : `体感気温が ${ws.apparentTempC}℃ もありますね☀️ 涼しい飲み物でひと息つきましょう。`
        );
      } else if (
        ws.temperatureC !== null &&
        Math.abs(ws.apparentTempC - ws.temperatureC) >= 2
      ) {
        const diffFeel = ws.apparentTempC < ws.temperatureC ? "ひんやり" : "少しムシッと";
        candidates.push(
          charId === "male"
            ? `気温は ${ws.temperatureC}℃ だけど体感は ${ws.apparentTempC}℃ だな。思ったより${diffFeel}するぞ。`
            : charId === "eye"
              ? `気温 ${ws.temperatureC}℃、体感 ${ws.apparentTempC}℃ だよ。${diffFeel}感じるかも。`
              : `気温は ${ws.temperatureC}℃ ですが体感は ${ws.apparentTempC}℃ みたいです。少し${diffFeel}しそうですね♪`
        );
      }
    }

    // Ina loves talking about stylish nearby cafes and bakeries!
    if (charId === "female" && hour >= 6 && hour < 21) {
      if (this.nearbySpots.length > 0) {
        const spot =
          this.nearbySpots[Math.floor(Date.now() / (10 * 60 * 1000)) % this.nearbySpots.length];
        if (spot.kind === "bakery") {
          candidates.push(
            `近くに「${spot.name}」っていうパン屋さんがあるみたいですよ🥐 焼きたての香り、気になりますね♪`
          );
        } else {
          candidates.push(
            `ちょっとひと息つくなら、近くの「${spot.name}」でのんびりカフェタイムも素敵ですね☕`
          );
        }
      } else {
        candidates.push(
          hour < 11
            ? "今日は近くのパン屋さんで焼きたてのクロワッサンとコーヒーなんて素敵ですね🥐☕"
            : "少し歩いた先にお気に入りのオシャレなカフェ、見つかりそうな気分ですね☕✨"
        );
      }
    }

    if (temp === "freezing" && candidates.length === 0) {
      candidates.push(
        charId === "male"
          ? "窓に霜が降りるくらい冷え込んでるな。暖かくして過ごせよ。"
          : charId === "eye"
            ? "氷点下だね…窓の隅に霜の結晶が浮かんでるよ❄️"
            : "窓の端に霜が降りる寒さですね❄️ どうか暖かくしてお過ごしください。"
      );
    } else if (temp === "hot" && candidates.length === 0) {
      candidates.push(
        charId === "male"
          ? "外は陽炎が出るほどの暑さだな。こまめに水分をとれよ！"
          : charId === "eye"
            ? "むわっと暑い日だね…冷たい飲み物、忘れないでね。"
            : "陽炎が揺れるほどの暑さですね☀️ 水分補給を忘れずに！"
      );
    }

    if (weather === "heavy_rain" || weather === "thunder") {
      candidates.push(
        charId === "male"
          ? "かなり強い雨だな。窓越しに雨粒を眺めて、少し落ち着こうぜ。"
          : charId === "eye"
            ? "雨粒がガラスを伝って合体してるよ…ずっと見ていられるね。"
            : "強い雨ですね🌧️ 屋内でホッとひと息つきましょうか。"
      );
    } else if (weather === "rain" || weather === "drizzle") {
      candidates.push(
        charId === "male"
          ? "しとしと雨だな。外出するなら傘を忘れるなよ。"
          : charId === "eye"
            ? "窓の外は雨だよ。雨音ってちょっと落ち着くよね。"
            : "雨粒が窓にきらめいていますね☔ 穏やかな時間になりますように。"
      );
    } else if (weather === "snow" || weather === "heavy_snow") {
      candidates.push(
        charId === "male"
          ? "雪が舞ってるな。外に出るときは足元に気をつけろよ！"
          : charId === "eye"
            ? "雪の結晶、近くで見えるかな？きれいな景色だね❄️"
            : "雪がきれいに舞っていますね❄️ 温かい飲み物でもいかがですか？"
      );
    } else if (weather === "fog") {
      candidates.push(
        charId === "male"
          ? "あたり一面が霧に包まれてるな。移動のときは気をつけろよ。"
          : charId === "eye"
            ? "まっしろな霧だね…なんだか不思議な世界みたい。"
            : "幻想的な霧の景色ですね🌫️ ゆっくり深呼吸したくなります。"
      );
    }

    if (candidates.length === 0) {
      if (hour >= 5 && hour < 11) {
        candidates.push(
          charId === "male"
            ? "おはよう！今日も自分のペースでいこうぜ。"
            : charId === "eye"
              ? "おはよう…今日もいい一日にしようね。"
              : "おはようございます！今日も素敵な一日になりますように♪"
        );
      } else if (hour >= 11 && hour < 17) {
        candidates.push(
          charId === "male"
            ? "いい時間帯だな。ちょっと肩の力を抜いていこう。"
            : charId === "eye"
              ? "じーっ…今日もがんばってるの、ちゃんと見てるよ。"
              : "穏やかな時間ですね♪ いつでも話しかけてくださいね。"
        );
      } else {
        candidates.push(
          charId === "male"
            ? "今日も一日お疲れさま！ゆっくり休めよ。"
            : charId === "eye"
              ? "お疲れさま…今日も静かに見守ってるよ。"
              : "今日もお疲れさまです♪ ほっとできる時間を過ごしてくださいね。"
        );
      }
    }

    const cacheKey = this.getAiAmbientCacheKey();
    const cacheValid =
      this.settings.aiAmbientEnabled &&
      this.aiAmbientText &&
      this.aiAmbientCacheKey === cacheKey &&
      Date.now() - this.aiAmbientFetchedAt < 30 * 60 * 1000;

    if (cacheValid) {
      const timeTag =
        hour >= 5 && hour < 11
          ? `✨ 朝のアドバイス・${weatherLabel}`
          : hour >= 21 || hour < 5
            ? `✨ 夜のひとこと・${weatherLabel}`
            : `✨ ${weatherLabel}`;
      this.ambientCommentTagEl.textContent = timeTag;
      this.ambientCommentTextEl.textContent = this.aiAmbientText;
    } else {
      const idx = Math.floor(Date.now() / (3 * 60 * 1000)) % candidates.length;
      this.ambientCommentTextEl.textContent = candidates[idx];
    }
  }

  private restoreNearbySpotsCache(): void {
    try {
      const raw = localStorage.getItem("lumina_nearby_spots_v1");
      if (!raw) return;
      const parsed = JSON.parse(raw) as { key?: string; spots?: NearbySpot[]; ts?: number };
      if (parsed.key && Array.isArray(parsed.spots) && typeof parsed.ts === "number") {
        this.nearbySpotsKey = parsed.key;
        this.nearbySpots = parsed.spots;
        this.nearbySpotsFetchedAt = parsed.ts;
      }
    } catch {
      // ignore
    }
  }

  private async refreshNearbySpots(lat: number, lon: number): Promise<void> {
    const key = `${lat.toFixed(2)},${lon.toFixed(2)}`;
    if (
      this.nearbySpotsKey === key &&
      this.nearbySpots.length > 0 &&
      Date.now() - this.nearbySpotsFetchedAt < 6 * 60 * 60 * 1000
    ) {
      return;
    }
    const spots = await fetchNearbyCafesAndBakeries(lat, lon);
    if (spots.length > 0) {
      this.nearbySpotsKey = key;
      this.nearbySpots = spots;
      this.nearbySpotsFetchedAt = Date.now();
      try {
        localStorage.setItem(
          "lumina_nearby_spots_v1",
          JSON.stringify({ key, spots, ts: this.nearbySpotsFetchedAt })
        );
      } catch {
        // ignore
      }
      this.updateAmbientComment();
    }
  }

  private hasGeminiAvailable(): boolean {
    return (
      Boolean(this.settings.geminiApiKey.trim()) ||
      (!IS_ANDROID_APK && this.serverGeminiConfigured)
    );
  }

  private getAiAmbientCacheKey(): string {
    const hour = new Date().getHours();
    const timeBucket =
      hour >= 5 && hour < 11
        ? "morning"
        : hour >= 11 && hour < 17
          ? "day"
          : hour >= 17 && hour < 21
            ? "evening"
            : "night";
    return `${this.settings.character}:${this.getActiveWeatherEffect()}:${this.resolveTempEffect()}:${this.resolveIsDay() ? "d" : "n"}:${timeBucket}`;
  }

  private restoreAiAmbientCache(): void {
    try {
      const raw = localStorage.getItem("lumina_ai_ambient_cache_v1");
      if (!raw) return;
      const parsed = JSON.parse(raw) as { key?: string; text?: string; ts?: number };
      if (parsed.key && parsed.text && typeof parsed.ts === "number") {
        this.aiAmbientCacheKey = parsed.key;
        this.aiAmbientText = parsed.text;
        this.aiAmbientFetchedAt = parsed.ts;
        this.updateAmbientComment();
      }
    } catch {
      // ignore storage errors
    }
  }

  private saveAiAmbientCache(key: string, text: string, ts: number): void {
    try {
      localStorage.setItem("lumina_ai_ambient_cache_v1", JSON.stringify({ key, text, ts }));
    } catch {
      // ignore storage errors
    }
  }

  private buildAmbientContext(trigger: "ambient" | "tap" | "doubletap"): AmbientContext {
    const now = new Date();
    const weather = this.getActiveWeatherEffect();
    const temp = this.resolveTempEffect();
    const isDay = this.resolveIsDay();
    const weatherLabel =
      this.settings.weatherMode === "auto" && this.weatherState.updatedAt > 0
        ? this.weatherState.label
        : WEATHER_OPTIONS.find((w) => w.id === weather)?.label ?? "穏やか";
    const tempEffectLabel =
      TEMP_OPTIONS.find((t) => t.id === temp)?.label ?? "快適";

    return {
      character: this.settings.character,
      trigger,
      hour: now.getHours(),
      minute: now.getMinutes(),
      weekday: WEEKDAYS[now.getDay()],
      weatherLabel,
      temperatureC:
        this.settings.weatherMode === "auto" ? this.weatherState.temperatureC : null,
      apparentTempC:
        this.settings.weatherMode === "auto" ? this.weatherState.apparentTempC : null,
      wbgtC:
        this.settings.weatherMode === "auto" ? this.weatherState.wbgtC : null,
      tempEffectLabel,
      isDay,
      nearbySpots: this.nearbySpots,
    };
  }

  private showTransientAmbientNotice(text: string, tag: string, durationMs = 7000): void {
    if (!this.ambientCommentCardEl) return;
    if (this.chatNoticeTimer !== null) {
      window.clearTimeout(this.chatNoticeTimer);
      this.chatNoticeTimer = null;
    }
    const meta = CHARACTER_META[this.settings.character];
    this.ambientCommentAuthorEl.textContent = meta.name;
    this.ambientCommentTagEl.textContent = tag;
    this.ambientCommentTextEl.textContent = text;
    this.ambientCommentCardEl.classList.remove("hidden");

    this.chatNoticeTimer = window.setTimeout(() => {
      this.chatNoticeTimer = null;
      this.ambientCommentCardEl.classList.remove("chat-reply");
      this.updateAmbientComment();
    }, durationMs);
  }

  private handleAvatarTap(cx: number, cy: number, isDoubleTap: boolean): void {
    this.spawnTapRipple(cx, cy);
    const line = this.avatar.triggerTapReaction(isDoubleTap, cx, cy);
    if (this.settings.ambientCommentEnabled) {
      this.showTransientAmbientNotice(line, isDoubleTap ? "💫 タップ反応" : "👆 タップ反応", 6500);
    } else {
      this.showBubble(line, isDoubleTap ? 3400 : 3000);
    }
    if (this.settings.aiAmbientEnabled && this.hasGeminiAvailable()) {
      void this.requestAiAmbientComment(isDoubleTap ? "doubletap" : "tap", false);
    }
  }

  private async requestAiAmbientComment(
    trigger: "ambient" | "tap" | "doubletap",
    force = false
  ): Promise<void> {
    if (!this.settings.ambientCommentEnabled || !this.settings.aiAmbientEnabled) return;
    if (!this.hasGeminiAvailable() || this.aiAmbientInFlight) return;

    const now = Date.now();
    const cacheKey = this.getAiAmbientCacheKey();

    if (trigger === "ambient") {
      if (
        !force &&
        this.aiAmbientText &&
        this.aiAmbientCacheKey === cacheKey &&
        now - this.aiAmbientFetchedAt < 30 * 60 * 1000
      ) {
        return;
      }
    } else {
      const cooldownMs = trigger === "doubletap" ? 5000 : 15000;
      if (!force && now - this.lastAiTapAt < cooldownMs) return;
      this.lastAiTapAt = now;
    }

    this.aiAmbientInFlight = true;
    const charId = this.settings.character;
    const apiKey = this.settings.geminiApiKey.trim();
    const ctx = this.buildAmbientContext(trigger);

    try {
      let result: { reply: string; expression: CompanionExpression; pose: CompanionPose } | null = null;
      if (IS_ANDROID_APK && apiKey) {
        const direct = await callGeminiAmbientDirect({
          apiKey,
          character: charId,
          context: ctx,
        });
        if (direct) {
          result = { reply: direct.reply, expression: direct.expression, pose: direct.pose };
        }
      } else {
        const headers: Record<string, string> = { "Content-Type": "application/json" };
        if (apiKey) headers["x-gemini-api-key"] = apiKey;
        const res = await fetch(`${API_BASE}/api/ambient`, {
          method: "POST",
          headers,
          body: JSON.stringify({
            character: charId,
            prompt: buildAmbientUserPrompt(ctx),
          }),
        });
        if (res.ok) {
          const data = await res.json();
          if (typeof data.reply === "string" && data.reply.trim()) {
            result = {
              reply: data.reply.trim(),
              expression: (data.expression || "happy") as CompanionExpression,
              pose: (data.pose || "none") as CompanionPose,
            };
          } else if (typeof data.errorDetail === "string" && data.errorDetail) {
            this.recordAiStatus(false, "ambient", data.errorDetail);
          }
        } else {
          this.recordAiStatus(false, "ambient", `サーバーエラー (HTTP ${res.status})`);
        }
      }

      if (result && charId === this.settings.character) {
        this.recordAiStatus(true, "ambient", "AIひとこと取得OK");
        this.avatar.setExpression(result.expression, 3200);
        if (result.pose !== "none") {
          this.avatar.playPose(result.pose);
        }
        if (trigger === "ambient") {
          this.aiAmbientCacheKey = cacheKey;
          this.aiAmbientText = result.reply;
          this.aiAmbientFetchedAt = Date.now();
          this.saveAiAmbientCache(cacheKey, result.reply, this.aiAmbientFetchedAt);
          if (this.chatNoticeTimer !== null) {
            window.clearTimeout(this.chatNoticeTimer);
            this.chatNoticeTimer = null;
          }
          this.ambientCommentCardEl.classList.remove("chat-reply");
          this.updateAmbientComment();
        } else {
          this.showTransientAmbientNotice(
            result.reply,
            trigger === "doubletap" ? "✨ AIタップ反応" : "✨ AIひとこと",
            12000
          );
        }
      }
    } catch (err) {
      this.recordAiStatus(false, "ambient", formatGeminiErrorReason(err));
    } finally {
      this.aiAmbientInFlight = false;
    }
  }

  private restoreAiStatus(): void {
    try {
      const raw = localStorage.getItem("lumina_ai_status_v1");
      if (!raw) return;
      const parsed = JSON.parse(raw) as {
        ok?: boolean;
        source?: "chat" | "ambient" | "test";
        message?: string;
        time?: string;
      };
      if (typeof parsed.ok === "boolean" && typeof parsed.message === "string" && typeof parsed.time === "string") {
        this.lastAiStatus = {
          ok: parsed.ok,
          source: parsed.source === "ambient" || parsed.source === "test" ? parsed.source : "chat",
          message: parsed.message,
          time: parsed.time,
        };
      }
    } catch {
      // ignore storage errors
    }
  }

  private recordAiStatus(ok: boolean, source: "chat" | "ambient" | "test", message: string): void {
    this.lastAiStatus = {
      ok,
      source,
      message,
      time: formatTimeNow(),
    };
    try {
      localStorage.setItem("lumina_ai_status_v1", JSON.stringify(this.lastAiStatus));
    } catch {
      // ignore storage errors
    }
    if (this.settingsOpen && this.activeSettingsTab === "system") {
      this.renderSettingsBody();
    }
  }

  private async runAiConnectionTest(): Promise<void> {
    if (this.aiTesting) return;
    const input = this.settingsBodyEl.querySelector<HTMLInputElement>(".api-key-input");
    const apiKey = (input ? input.value : this.settings.geminiApiKey).trim();
    if (!apiKey && !this.serverGeminiConfigured) {
      this.recordAiStatus(false, "test", "APIキーが未入力です");
      return;
    }
    if (input && apiKey !== this.settings.geminiApiKey) {
      this.settings.geminiApiKey = apiKey;
      saveSettings(this.settings);
      this.updateChatModeBadge();
    }
    this.aiTesting = true;
    this.renderSettingsBody();
    try {
      if (IS_ANDROID_APK || apiKey) {
        const res = await testGeminiApiKeyDirect(apiKey);
        this.recordAiStatus(res.ok, "test", res.detail);
      } else {
        const res = await fetch(`${API_BASE}/api/chat`, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ message: "こんにちは", character: this.settings.character }),
        });
        const data = await res.json();
        if (data.source === "gemini") {
          this.recordAiStatus(true, "test", "接続OK (サーバー経由 Gemini)");
        } else {
          this.recordAiStatus(false, "test", data.errorDetail || "Geminiからの応答に失敗しました");
        }
      }
    } catch (err) {
      this.recordAiStatus(false, "test", formatGeminiErrorReason(err));
    } finally {
      this.aiTesting = false;
      if (this.settingsOpen && this.activeSettingsTab === "system") {
        this.renderSettingsBody();
      }
    }
  }

  private applyBustFrame(): void {
    const showFrame = this.settings.character !== "eye" && this.settings.cropMode === "bust";
    this.stageEl.dataset.bustFrame = showFrame ? this.settings.bustFrame : "none";
  }

  private updateMockLockHeader(): void {
    const active = this.getActiveWeatherEffect();
    const icon = getWeatherIcon(active);
    const temp =
      this.settings.weatherMode === "auto" && this.weatherState.temperatureC !== null
        ? `${this.weatherState.temperatureC}°C`
        : active === "snow"
          ? "0°C"
          : active === "rain"
            ? "12°C"
            : "18°C";
    this.mockLockClockEl.textContent = formatTimeNow();
    this.mockLockDateEl.textContent = `${formatDateNow()} ${icon} ${temp}`;
  }

  private async fetchWeatherForCoords(lat: number, lon: number): Promise<void> {
    this.weatherFetching = true;
    this.renderSettingsBody();
    try {
      if (IS_ANDROID_APK) {
        this.weatherState = await fetchOpenMeteoDirect(lat, lon);
      } else {
        const res = await fetch(`${API_BASE}/api/weather?lat=${lat}&lon=${lon}`);
        if (!res.ok) throw new Error(`HTTP ${res.status}`);
        const data = await res.json();
        this.weatherState = {
          effect: (data.effect || "cloudy") as ResolvedWeatherEffect,
          temperatureC: typeof data.temperatureC === "number" ? data.temperatureC : null,
          apparentTempC: typeof data.apparentTempC === "number" ? data.apparentTempC : null,
          humidityPct: typeof data.humidityPct === "number" ? data.humidityPct : null,
          wbgtC: typeof data.wbgtC === "number" ? data.wbgtC : null,
          weatherCode: typeof data.weatherCode === "number" ? data.weatherCode : null,
          isDay: data.isDay !== false,
          label: typeof data.label === "string" ? data.label : "取得済み",
          sunriseMs: typeof data.sunriseMs === "number" ? data.sunriseMs : null,
          sunsetMs: typeof data.sunsetMs === "number" ? data.sunsetMs : null,
          sunriseLabel: typeof data.sunriseLabel === "string" ? data.sunriseLabel : "",
          sunsetLabel: typeof data.sunsetLabel === "string" ? data.sunsetLabel : "",
          updatedAt: Date.now(),
        };
      }
      this.applyTheme();
      this.applyWeatherVisuals();
      void this.refreshNearbySpots(lat, lon);
    } catch {
      // keep previous weather state on network failure
    } finally {
      this.weatherFetching = false;
      if (this.settingsOpen) {
        this.renderSettingsBody();
      }
    }
  }

  private async refreshAutoWeather(): Promise<void> {
    if (this.settings.weatherLat !== null && this.settings.weatherLon !== null) {
      await this.fetchWeatherForCoords(this.settings.weatherLat, this.settings.weatherLon);
    }
  }

  private requestCurrentLocationWeather(): void {
    if (!navigator.geolocation) {
      this.showBubble("このブラウザでは位置情報が利用できないようです。", 3200);
      return;
    }
    this.weatherFetching = true;
    this.renderSettingsBody();
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        const lat = Number(pos.coords.latitude.toFixed(4));
        const lon = Number(pos.coords.longitude.toFixed(4));
        this.settings.weatherLat = lat;
        this.settings.weatherLon = lon;
        this.settings.weatherMode = "auto";
        this.settings.weatherPlaceLabel = `現在地 (${lat.toFixed(2)}, ${lon.toFixed(2)})`;
        saveSettings(this.settings);
        void this.fetchWeatherForCoords(lat, lon).then(() => {
          const line =
            getWeatherGreeting(this.weatherState.effect) ||
            `現在地の天気（${this.weatherState.label}）を反映しました！`;
          this.showBubble(line, 3600);
        });
      },
      () => {
        this.weatherFetching = false;
        this.renderSettingsBody();
        this.showBubble("位置情報の許可がオフです。手動で天気エフェクトを選ぶこともできます！", 3800);
      },
      { enableHighAccuracy: false, timeout: 9000, maximumAge: 10 * 60 * 1000 }
    );
  }

  private getEyeStrokeColor(resolvedTheme: ResolvedThemeId): string {
    return isLightSurface(resolvedTheme) ? "#27272a" : "#f8fafc";
  }

  private applyTheme(): void {
    const resolved = resolveTheme(
      this.settings.theme,
      Boolean(this.settings.customBgDataUrl),
      this.settings.dayNightMode,
      this.weatherState.sunriseMs,
      this.weatherState.sunsetMs
    );
    const light = isLightSurface(resolved);
    this.shell.dataset.theme = resolved;
    this.shell.dataset.surface = light ? "light" : "dark";

    if (resolved === "custom" && this.settings.customBgDataUrl) {
      this.shell.style.backgroundImage = `url("${this.settings.customBgDataUrl}")`;
      this.ambient.setCustomBgDataUrl(this.settings.customBgDataUrl);
    } else {
      this.shell.style.backgroundImage = "";
      this.ambient.setCustomBgDataUrl(null);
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
    this.stageEl.style.transform = `translate(${this.settings.offsetX}px, ${this.settings.offsetY}px) scale(${this.settings.scale})`;
  }

  private mountCurrentAvatar(): void {
    const resolved = resolveTheme(
      this.settings.theme,
      Boolean(this.settings.customBgDataUrl),
      this.settings.dayNightMode,
      this.weatherState.sunriseMs,
      this.weatherState.sunsetMs
    );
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
    this.applyBustFrame();
    this.updateAmbientComment();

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
    const activeWeather = this.getActiveWeatherEffect();
    const moonInfo = getMoonPhaseLabel(getMoonPhase(new Date()));
    const moonImgUrl = this.ambient?.getMoonPreviewDataUrl() ?? "";
    const weatherExtraParts: string[] = [];
    if (this.weatherState.temperatureC !== null) {
      weatherExtraParts.push(`${this.weatherState.temperatureC}°C`);
    }
    if (this.weatherState.apparentTempC !== null) {
      weatherExtraParts.push(`体感 ${this.weatherState.apparentTempC}°C`);
    }
    if (this.weatherState.wbgtC !== null && this.weatherState.wbgtC >= 21) {
      weatherExtraParts.push(`WBGT ${this.weatherState.wbgtC}`);
    }
    const weatherExtra = weatherExtraParts.length > 0 ? ` (${weatherExtraParts.join(" / ")})` : "";
    const weatherStatusText = this.weatherFetching
      ? "現在地の天気を取得中..."
      : s.weatherMode === "auto"
        ? s.weatherLat !== null
          ? `${getWeatherIcon(activeWeather)} ${this.weatherState.label}${weatherExtra}`
          : "現在地が未設定です（右のボタンで取得）"
        : `手動テスト中: ${WEATHER_OPTIONS.find((w) => w.id === s.weatherMode)?.label ?? ""}`;

    // Sync active tab button highlight
    this.settingsDrawer
      .querySelectorAll<HTMLButtonElement>("[data-settings-tab]")
      .forEach((btn) => {
        btn.classList.toggle("active", btn.dataset.settingsTab === this.activeSettingsTab);
      });

    if (this.activeSettingsTab === "character") {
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
          <h3>位置・サイズ調整（キャラごとに記憶）</h3>
          <button type="button" class="direct-edit-btn" data-action="enter-layout-edit">
            🖐️ 画面上で直接配置（キャラ・月・通知コメント）
          </button>
          <div class="preset-row">
            ${Object.entries(LAYOUT_PRESETS)
              .map(
                ([id, p]) => `
              <button type="button" class="preset-btn" data-layout-preset="${id}">${p.label}</button>
            `
              )
              .join("")}
          </div>
          <div class="slider-row">
            <label><span>キャラサイズ</span><span class="val-scale">${Math.round(s.scale * 100)}%</span></label>
            <input type="range" min="0.55" max="1.35" step="0.05" value="${s.scale}" data-range="scale" />
          </div>
          <div class="slider-row">
            <label><span>上下の位置調整（マイナスで上へ）</span><span class="val-offset-y">${s.offsetY}px</span></label>
            <input type="range" min="-240" max="120" step="5" value="${s.offsetY}" data-range="offsetY" />
          </div>
          <div class="slider-row">
            <label><span>左右の位置調整</span><span class="val-offset-x">${s.offsetX}px</span></label>
            <input type="range" min="-160" max="160" step="5" value="${s.offsetX}" data-range="offsetX" />
          </div>
        </div>

        <div class="setting-section">
          <h3>見た目・視線</h3>
          ${
            !isEye
              ? `
            <div class="segmented-control" style="margin-bottom:8px;">
              <button type="button" class="seg-btn ${s.cropMode === "bust" ? "active" : ""}" data-crop="bust">バストアップ</button>
              <button type="button" class="seg-btn ${s.cropMode === "full" ? "active" : ""}" data-crop="full">全身表示</button>
            </div>
          `
              : ""
          }
          ${
            !isEye && s.cropMode === "bust"
              ? `
            <div class="segmented-control" style="margin-bottom:8px;">
              <button type="button" class="seg-btn ${s.bustFrame === "curve" ? "active" : ""}" data-bust-frame="curve">縁：シンプル曲線</button>
              <button type="button" class="seg-btn ${s.bustFrame === "brooch" ? "active" : ""}" data-bust-frame="brooch">縁：ブローチ風</button>
              <button type="button" class="seg-btn ${s.bustFrame === "none" ? "active" : ""}" data-bust-frame="none">縁なし</button>
            </div>
          `
              : ""
          }
          <label class="toggle-row">
            <span>左右反転</span>
            <input type="checkbox" ${s.flipX ? "checked" : ""} data-toggle="flipX" />
          </label>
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
        </div>
      `;
      return;
    }

    if (this.activeSettingsTab === "weather") {
      this.settingsBodyEl.innerHTML = `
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
          <label class="toggle-row" style="margin-top:6px;">
            <span>テーマ背景パーティクル（星・桜・光）</span>
            <input type="checkbox" ${s.particlesEnabled ? "checked" : ""} data-toggle="particlesEnabled" />
          </label>
        </div>

        <div class="setting-section">
          <h3>天気エフェクト・昼夜（月の満ち欠け）</h3>
          <div class="weather-grid">
            ${WEATHER_OPTIONS.map(
              (w) => `
              <button type="button" class="weather-chip ${s.weatherMode === w.id ? "active" : ""}" data-select-weather="${w.id}">
                <span>${w.icon}</span>
                <span>${w.label}</span>
              </button>
            `
            ).join("")}
          </div>
          <div class="segmented-control" style="margin-bottom:8px;">
            <button type="button" class="seg-btn ${s.dayNightMode === "auto" ? "active" : ""}" data-daynight="auto">昼夜：自動</button>
            <button type="button" class="seg-btn ${s.dayNightMode === "day" ? "active" : ""}" data-daynight="day">☀️ 昼</button>
            <button type="button" class="seg-btn ${s.dayNightMode === "night" ? "active" : ""}" data-daynight="night">🌙 夜（月あり）</button>
          </div>
          <div class="weather-status-row">
            <div>
              <div>${escapeHtml(weatherStatusText)}</div>
              <div class="moon-inline">
                ${moonImgUrl ? `<img class="moon-thumb" src="${moonImgUrl}" alt="本日の月" />` : ""}
                <small>本日の月: ${moonInfo.name}（月齢 ${moonInfo.age}）</small>
              </div>
              ${
                this.weatherState.sunriseLabel && this.weatherState.sunsetLabel
                  ? `<div style="margin-top:3px;"><small>🌅 日の出 ${escapeHtml(this.weatherState.sunriseLabel)} ／ 🌇 日の入り ${escapeHtml(this.weatherState.sunsetLabel)}</small></div>`
                  : ""
              }
            </div>
            <button type="button" class="small-btn" data-action="fetch-location-weather">📍 現在地取得</button>
          </div>
        </div>

        <div class="setting-section">
          <h3>気温・雨粒オプション</h3>
          <div class="weather-grid">
            ${TEMP_OPTIONS.map(
              (tp) => `
              <button type="button" class="weather-chip ${s.tempMode === tp.id ? "active" : ""}" data-select-temp="${tp.id}">
                <span>${tp.icon}</span>
                <span>${tp.label}</span>
              </button>
            `
            ).join("")}
          </div>
          <label class="toggle-row" style="margin-top:6px;">
            <span>雨粒の縁の虹色屈折（スペクトラム色収差）</span>
            <input type="checkbox" ${s.rainChromaticEnabled ? "checked" : ""} data-toggle="rainChromaticEnabled" />
          </label>
          <label class="toggle-row" style="margin-top:2px;">
            <span>傾きセンサーで雨粒の向き・形を変化</span>
            <input type="checkbox" ${s.tiltSensorEnabled ? "checked" : ""} data-toggle="tiltSensorEnabled" />
          </label>
          <div class="hint-text" style="margin-top:2px;">
            ONにするとスマホの傾きに合わせて雨粒が斜めに流れたり、平置き時に丸く止まったりします。
          </div>
        </div>
      `;
      return;
    }

    if (this.activeSettingsTab === "reaction") {
      this.settingsBodyEl.innerHTML = `
        <div class="setting-section">
          <h3>画面点灯リアクション</h3>
          <label class="toggle-row">
            <span>画面点灯時のリアクション（挨拶＆モーション）</span>
            <input type="checkbox" ${s.wakeReactionEnabled ? "checked" : ""} data-toggle="wakeReactionEnabled" />
          </label>
          ${
            s.wakeReactionEnabled
              ? `
            <label class="toggle-row" style="margin-top:2px;">
              <span>時間帯・バッテリー残量でモーション自動変化</span>
              <input type="checkbox" ${s.wakeSmartEnabled ? "checked" : ""} data-toggle="wakeSmartEnabled" />
            </label>
            <div class="hint-text" style="margin-top:-2px; margin-bottom:8px;">
              基本は下の選択アニメから再生し、残量20%以下（うとうと／充電注意）・満充電近く（元気）・深夜（うとうと）・朝（挨拶）で自動変化します。
            </div>
            <div class="wake-pose-box">
              <div class="wake-pose-header">
                <span>点灯時に再生するアニメ（複数選択可）</span>
                <span>${(s.wakePoses[s.character] ?? []).length}個からランダム</span>
              </div>
              <div class="wake-pose-grid">
                ${CHARACTER_META[s.character].actions
                  .map((act) => {
                    const selected = (s.wakePoses[s.character] ?? []).includes(act.id);
                    return `
                      <button type="button" class="wake-pose-chip ${selected ? "active" : ""}" data-toggle-wake-pose="${act.id}">
                        <span>${selected ? "✓" : "+"}</span>
                        <span>${act.icon}</span>
                        <span>${escapeHtml(act.label)}</span>
                      </button>
                    `;
                  })
                  .join("")}
              </div>
            </div>
          `
              : ""
          }
          <div style="margin-top:8px;">
            <button type="button" class="small-btn" data-action="test-wake-reaction">⚡ 点灯リアクションを試す</button>
          </div>
        </div>

        <div class="setting-section">
          <h3>通知エリアのひとこと・AI反応</h3>
          <label class="toggle-row">
            <span>通知エリアのキャラひとこと表示</span>
            <input type="checkbox" ${s.ambientCommentEnabled ? "checked" : ""} data-toggle="ambientCommentEnabled" />
          </label>
          <label class="toggle-row">
            <span>AI リアルタイムひとこと（朝晩アドバイス＆タップ反応）</span>
            <input type="checkbox" ${s.aiAmbientEnabled ? "checked" : ""} data-toggle="aiAmbientEnabled" />
          </label>
          <div class="hint-text" style="margin-top:-2px; margin-bottom:8px;">
            APIキー設定時、体感気温・WBGT（暑さ指数）やイナの周辺カフェ・パン屋トークなどを30分おきに自動生成し、キャラをタップするとAIが反応します。
          </div>
          <div style="display:flex; flex-wrap:wrap; gap:8px;">
            <button type="button" class="small-btn" data-action="refresh-ai-ambient">✨ AIひとことを今すぐ更新</button>
            <button type="button" class="small-btn" data-action="enter-layout-edit">↕️ 通知コメントの高さを調整</button>
          </div>
        </div>
      `;
      return;
    }

    const aiStatusSourceLabel =
      this.lastAiStatus?.source === "chat"
        ? "チャット"
        : this.lastAiStatus?.source === "ambient"
          ? "AIひとこと"
          : "接続テスト";
    const aiStatusHtml = this.aiTesting
      ? `<div class="ai-status-box ok">🔄 Gemini API に接続テスト中...</div>`
      : this.lastAiStatus
        ? `<div class="ai-status-box ${this.lastAiStatus.ok ? "ok" : "err"}">
            <strong>${this.lastAiStatus.ok ? "✅ 接続OK" : "⚠️ エラーによりローカル会話へ切替"}</strong>
            （${escapeHtml(this.lastAiStatus.time)} / ${aiStatusSourceLabel}）<br/>
            ${escapeHtml(this.lastAiStatus.message)}
          </div>`
        : "";

    this.settingsBodyEl.innerHTML = `
      <div class="setting-section">
        <h3>AI会話設定（Gemini API）</h3>
        <div class="api-key-box">
          <input
            type="password"
            class="api-key-input"
            placeholder="Gemini APIキー（未入力時はローカル会話）"
            value="${escapeHtml(s.geminiApiKey)}"
          />
          <button type="button" class="small-btn" data-action="save-api-key">保存</button>
        </div>
        <div style="display:flex; align-items:center; justify-content:space-between; gap:8px; margin-top:6px;">
          <p class="helper-note" style="margin:0;">
            状態: <strong>${aiReady ? "AI会話 (Gemini) 有効" : "ローカル会話モード"}</strong>
          </p>
          <button type="button" class="small-btn" data-action="test-api-key" ${this.aiTesting ? "disabled" : ""}>
            ${this.aiTesting ? "テスト中..." : "🔌 接続テスト"}
          </button>
        </div>
        ${aiStatusHtml}
      </div>

      <div class="setting-section">
        <h3>省エネ・フレームレート（FPS）</h3>
        <div class="segmented-control" style="margin-bottom:6px;">
          <button type="button" class="seg-btn ${s.fpsMode === "auto" ? "active" : ""}" data-fps-mode="auto">省エネ自動</button>
          <button type="button" class="seg-btn ${s.fpsMode === "30" ? "active" : ""}" data-fps-mode="30">30fps 省エネ</button>
          <button type="button" class="seg-btn ${s.fpsMode === "60" ? "active" : ""}" data-fps-mode="60">60fps なめらか</button>
        </div>
        <div class="hint-text">
          現在の描画上限: <strong>${this.getEffectiveMaxFps()}fps</strong>（「省エネ自動」は残量20%以下・端末省電力時に自動で30fps化。傾きセンサーも雨天時のみ稼働します）
        </div>
      </div>

      <div class="setting-section">
        <h3>アプリ内時計・確認ツール</h3>
        <div class="segmented-control" style="margin-bottom:10px;">
          <button type="button" class="seg-btn ${s.clockStyle === "hidden" ? "active" : ""}" data-clock="hidden">時計なし（推奨）</button>
          <button type="button" class="seg-btn ${s.clockStyle === "compact" ? "active" : ""}" data-clock="compact">時計：小</button>
          <button type="button" class="seg-btn ${s.clockStyle === "large" ? "active" : ""}" data-clock="large">時計：大</button>
        </div>
        <div style="display:flex; flex-wrap:wrap; gap:8px;">
          <button type="button" class="small-btn" data-action="enter-lock-preview">🔒 ロック画面プレビュー</button>
          <button type="button" class="small-btn" data-action="toggle-fullscreen">全画面表示</button>
        </div>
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
    this.shell.classList.add("bubble-active");
    this.bubbleTimer = window.setTimeout(() => {
      this.bubbleEl.classList.remove("visible");
      this.shell.classList.remove("bubble-active");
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

  private applyAmbientCommentPosition(): void {
    if (!this.ambientCommentCardEl) return;
    const yPct = Math.max(8, Math.min(78, this.settings.ambientCommentY ?? 28.5));
    this.ambientCommentCardEl.style.top = `${yPct.toFixed(1)}%`;
  }

  private updateMoonHandlePosition(): void {
    if (!this.moonDragHandleEl) return;
    const xPct = Math.max(8, Math.min(92, this.settings.moonX * 100));
    const yPct = Math.max(6, Math.min(75, this.settings.moonY * 100));
    this.moonDragHandleEl.style.left = `${xPct.toFixed(2)}%`;
    this.moonDragHandleEl.style.top = `${yPct.toFixed(2)}%`;
  }

  private setLayoutEditMode(enabled: boolean): void {
    this.layoutEditMode = enabled;
    this.activeDragTarget = null;
    this.shell.classList.toggle("layout-edit-mode", enabled);
    window.AndroidWallpaperBridge?.setTopBarVisible?.(!enabled);
    if (enabled) {
      this.setDrawers(false, false);
      this.shell.classList.add("lock-preview");
      this.updateMockLockHeader();
      this.updateMoonHandlePosition();
      this.applyAmbientCommentPosition();
      if (this.layoutEditScaleEl) {
        this.layoutEditScaleEl.textContent = `${Math.round(this.settings.scale * 100)}%`;
      }
    } else {
      this.shell.classList.remove("lock-preview");
      this.syncCurrentCharacterLayout();
      saveSettings(this.settings);
      this.renderSettingsBody();
    }
  }

  private syncCurrentCharacterLayout(): void {
    const id = this.settings.character;
    if (!this.settings.characterLayouts) {
      this.settings.characterLayouts = {
        female: { ...DEFAULT_CHARACTER_LAYOUTS.female },
        male: { ...DEFAULT_CHARACTER_LAYOUTS.male },
        eye: { ...DEFAULT_CHARACTER_LAYOUTS.eye },
      };
    }
    this.settings.characterLayouts[id] = {
      scale: this.settings.scale,
      offsetX: this.settings.offsetX,
      offsetY: this.settings.offsetY,
      cropMode: this.settings.cropMode,
      flipX: this.settings.flipX,
    };
  }

  private switchCharacter(next: CharacterId): void {
    if (this.settings.character === next) return;
    this.syncCurrentCharacterLayout();
    this.settings.character = next;
    const saved = this.settings.characterLayouts?.[next] ?? DEFAULT_CHARACTER_LAYOUTS[next];
    this.settings.scale = saved.scale;
    this.settings.offsetX = saved.offsetX;
    this.settings.offsetY = saved.offsetY;
    this.settings.cropMode = saved.cropMode;
    this.settings.flipX = saved.flipX;
    saveSettings(this.settings);
    this.mountCurrentAvatar();
    this.renderActionStrip();
    this.renderSettingsBody();
    this.renderChatMessages();
    this.updateAmbientComment();
    this.avatar.playPose("bye");
  }

  private showChatInAmbientCard(text: string, isGemini: boolean, durationMs = 20000): void {
    if (!this.ambientCommentCardEl) return;
    if (this.chatNoticeTimer !== null) {
      window.clearTimeout(this.chatNoticeTimer);
      this.chatNoticeTimer = null;
    }
    const meta = CHARACTER_META[this.settings.character];
    this.ambientCommentAuthorEl.textContent = meta.name;
    this.ambientCommentTagEl.textContent = isGemini ? "✨ AIチャット" : "💬 チャット";
    this.ambientCommentTextEl.textContent = text;
    this.ambientCommentCardEl.classList.remove("hidden");
    this.ambientCommentCardEl.classList.add("chat-reply");

    this.chatNoticeTimer = window.setTimeout(() => {
      this.chatNoticeTimer = null;
      this.ambientCommentCardEl.classList.remove("chat-reply");
      this.updateAmbientComment();
    }, durationMs);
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
      const apiKey = this.settings.geminiApiKey.trim();
      const clientHour = new Date().getHours();

      let replyText = "うまく聞き取れなかったみたい、もう一回教えて！";
      let expr: CompanionExpression = "happy";
      let pose: CompanionPose = "none";
      let isGemini = false;

      if (IS_ANDROID_APK) {
        // Direct mode for Android APK: zero Cloud Run hop / zero cold-start latency
        if (!apiKey) {
          const local = generateInstantLocalReply(charId, text, clientHour);
          replyText = local.reply;
          expr = local.expression;
          pose = local.pose;
        } else {
          try {
            const direct = await callGeminiDirect({
              apiKey,
              character: charId,
              message: text,
              previousInteractionId: this.interactionIds[charId],
            });
            if (direct) {
              replyText = direct.reply;
              expr = direct.expression;
              pose = direct.pose;
              isGemini = true;
              this.recordAiStatus(true, "chat", "Gemini返答OK");
              if (direct.interactionId) {
                this.interactionIds[charId] = direct.interactionId;
              }
            } else {
              this.recordAiStatus(false, "chat", "Geminiの応答が空でした");
              const local = generateInstantLocalReply(charId, text, clientHour);
              replyText = local.reply;
              expr = local.expression;
              pose = local.pose;
            }
          } catch (err) {
            this.recordAiStatus(false, "chat", formatGeminiErrorReason(err));
            // Safety fallback to local instant reply if direct Gemini call fails
            const local = generateInstantLocalReply(charId, text, clientHour);
            replyText = local.reply;
            expr = local.expression;
            pose = local.pose;
          }
        }
      } else if (!apiKey && !this.serverGeminiConfigured) {
        // Web preview without API key: reply instantaneously on client without server hop
        const local = generateInstantLocalReply(charId, text, clientHour);
        replyText = local.reply;
        expr = local.expression;
        pose = local.pose;
      } else {
        const headers: Record<string, string> = { "Content-Type": "application/json" };
        if (apiKey) {
          headers["x-gemini-api-key"] = apiKey;
        }

        const res = await fetch(`${API_BASE}/api/chat`, {
          method: "POST",
          headers,
          body: JSON.stringify({
            message: text,
            character: charId,
            previousInteractionId: this.interactionIds[charId],
            clientHour,
          }),
        });

        const data = await res.json();
        replyText = typeof data.reply === "string" ? data.reply : replyText;
        expr = (data.expression || "happy") as CompanionExpression;
        pose = (data.pose || "none") as CompanionPose;
        if (data.interactionId) {
          this.interactionIds[charId] = data.interactionId;
        }
        isGemini = data.source === "gemini";
        if (isGemini) {
          this.recordAiStatus(true, "chat", "Gemini返答OK");
        } else if (typeof data.errorDetail === "string" && data.errorDetail) {
          this.recordAiStatus(false, "chat", data.errorDetail);
        } else if (!res.ok) {
          this.recordAiStatus(false, "chat", `サーバーエラー (HTTP ${res.status})`);
        }
      }

      this.messages[charId].push({
        id: `a-${Date.now()}`,
        role: "assistant",
        text: replyText,
        source: isGemini ? "gemini" : "local",
        timestamp: formatTimeNow(),
      });
      this.renderChatMessages();

      this.avatar.setExpression(expr, 3000);
      if (pose !== "none") {
        this.avatar.playPose(pose);
      }
      this.showChatInAmbientCard(replyText, isGemini);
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
      this.showChatInAmbientCard(fallback, false, 8000);
    } finally {
      this.isSending = false;
      this.chatSendBtn.disabled = false;
    }
  }

  private bindEvents(): void {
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

    this.stageEl.addEventListener("pointerdown", (e) => {
      if (this.layoutEditMode) {
        e.preventDefault();
        this.activeDragTarget = "avatar";
        this.dragStartX = e.clientX;
        this.dragStartY = e.clientY;
        this.dragOrigOffsetX = this.settings.offsetX;
        this.dragOrigOffsetY = this.settings.offsetY;
        this.stageEl.setPointerCapture?.(e.pointerId);
        return;
      }
      trackPoint(e.clientX, e.clientY);
      const now = Date.now();
      const isDoubleTap = now - this.lastTapTime < 340;
      this.lastTapTime = isDoubleTap ? 0 : now;
      this.handleAvatarTap(e.clientX, e.clientY, isDoubleTap);
    });

    this.moonDragHandleEl.addEventListener("pointerdown", (e) => {
      if (!this.layoutEditMode) return;
      e.preventDefault();
      e.stopPropagation();
      this.activeDragTarget = "moon";
      this.moonDragHandleEl.setPointerCapture?.(e.pointerId);
    });

    this.ambientCommentCardEl.addEventListener("pointerdown", (e) => {
      if (!this.layoutEditMode) return;
      e.preventDefault();
      e.stopPropagation();
      this.activeDragTarget = "comment";
      this.dragStartY = e.clientY;
      this.dragOrigOffsetY = this.settings.ambientCommentY ?? 28.5;
      this.ambientCommentCardEl.setPointerCapture?.(e.pointerId);
    });

    window.addEventListener("pointermove", (e) => {
      if (!this.layoutEditMode || !this.activeDragTarget) return;
      e.preventDefault();
      if (this.activeDragTarget === "avatar") {
        const dx = e.clientX - this.dragStartX;
        const dy = e.clientY - this.dragStartY;
        this.settings.offsetX = Math.max(-180, Math.min(180, Math.round(this.dragOrigOffsetX + dx)));
        this.settings.offsetY = Math.max(-260, Math.min(160, Math.round(this.dragOrigOffsetY + dy)));
        this.applyStageTransform();
        this.syncCurrentCharacterLayout();
      } else if (this.activeDragTarget === "moon") {
        const nx = Math.max(0.08, Math.min(0.92, e.clientX / Math.max(1, window.innerWidth)));
        const ny = Math.max(0.06, Math.min(0.75, e.clientY / Math.max(1, window.innerHeight)));
        this.settings.moonX = Number(nx.toFixed(3));
        this.settings.moonY = Number(ny.toFixed(3));
        this.ambient.setMoonPosition(this.settings.moonX, this.settings.moonY);
        this.updateMoonHandlePosition();
      } else if (this.activeDragTarget === "comment") {
        const dyPct = ((e.clientY - this.dragStartY) / Math.max(1, window.innerHeight)) * 100;
        this.settings.ambientCommentY = Number(
          Math.max(8, Math.min(78, this.dragOrigOffsetY + dyPct)).toFixed(1)
        );
        this.applyAmbientCommentPosition();
      }
    });

    const endDrag = () => {
      if (!this.activeDragTarget) return;
      this.activeDragTarget = null;
      this.syncCurrentCharacterLayout();
      saveSettings(this.settings);
    };
    window.addEventListener("pointerup", endDrag);
    window.addEventListener("pointercancel", endDrag);

    this.actionStripEl.addEventListener("click", (e) => {
      const btn = (e.target as HTMLElement).closest<HTMLButtonElement>(".action-chip");
      if (!btn) return;
      const pose = btn.dataset.pose as CompanionPose;
      const bubble = btn.dataset.bubble || "";
      this.avatar.playPose(pose);
      if (bubble) this.showBubble(bubble, 3600);
    });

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
        window.AndroidWallpaperBridge?.setTopBarVisible?.(false);
      } else if (action === "exit-wallpaper-only") {
        this.shell.classList.remove("lock-preview");
        this.setWallpaperOnly(false);
        window.AndroidWallpaperBridge?.setTopBarVisible?.(true);
      } else if (action === "enter-lock-preview") {
        this.setWallpaperOnly(true);
        this.shell.classList.add("lock-preview");
        window.AndroidWallpaperBridge?.setTopBarVisible?.(false);
        this.updateMockLockHeader();
      } else if (action === "exit-lock-preview") {
        this.shell.classList.remove("lock-preview");
        this.setWallpaperOnly(false);
        window.AndroidWallpaperBridge?.setTopBarVisible?.(true);
      } else if (action === "enter-layout-edit") {
        this.setLayoutEditMode(true);
      } else if (action === "exit-layout-edit") {
        this.setLayoutEditMode(false);
      } else if (action === "edit-scale-down") {
        this.settings.scale = Math.max(0.55, Number((this.settings.scale - 0.05).toFixed(2)));
        this.applyStageTransform();
        this.syncCurrentCharacterLayout();
        saveSettings(this.settings);
        if (this.layoutEditScaleEl) {
          this.layoutEditScaleEl.textContent = `${Math.round(this.settings.scale * 100)}%`;
        }
      } else if (action === "edit-scale-up") {
        this.settings.scale = Math.min(1.45, Number((this.settings.scale + 0.05).toFixed(2)));
        this.applyStageTransform();
        this.syncCurrentCharacterLayout();
        saveSettings(this.settings);
        if (this.layoutEditScaleEl) {
          this.layoutEditScaleEl.textContent = `${Math.round(this.settings.scale * 100)}%`;
        }
      } else if (action === "edit-layout-reset") {
        const def = DEFAULT_CHARACTER_LAYOUTS[this.settings.character];
        this.settings.scale = def.scale;
        this.settings.offsetX = def.offsetX;
        this.settings.offsetY = def.offsetY;
        this.settings.moonX = DEFAULT_SETTINGS.moonX;
        this.settings.moonY = DEFAULT_SETTINGS.moonY;
        this.settings.ambientCommentY = DEFAULT_SETTINGS.ambientCommentY;
        this.applyStageTransform();
        this.syncCurrentCharacterLayout();
        this.ambient.setMoonPosition(this.settings.moonX, this.settings.moonY);
        this.updateMoonHandlePosition();
        this.applyAmbientCommentPosition();
        saveSettings(this.settings);
        if (this.layoutEditScaleEl) {
          this.layoutEditScaleEl.textContent = `${Math.round(this.settings.scale * 100)}%`;
        }
      } else if (action === "close-drawers") {
        this.setDrawers(false, false);
      } else if (action === "toggle-fullscreen") {
        if (!document.fullscreenElement) {
          document.documentElement.requestFullscreen?.().catch(() => {});
        } else {
          document.exitFullscreen?.().catch(() => {});
        }
      } else if (action === "fetch-location-weather") {
        this.requestCurrentLocationWeather();
      } else if (action === "test-wake-reaction") {
        this.setDrawers(false, false);
        this.triggerWakeReaction(true);
      } else if (action === "refresh-ai-ambient") {
        this.setDrawers(false, false);
        if (!this.hasGeminiAvailable()) {
          this.showTransientAmbientNotice(
            "AIひとことを使うには、カスタム下部の「AI会話設定」にGemini APIキーを保存してください。",
            "💡 APIキー未設定",
            5200
          );
        } else {
          this.showTransientAmbientNotice("いまの空を見ながら考え中…", "✨ AI更新中", 6000);
          void this.requestAiAmbientComment("ambient", true);
        }
      } else if (action === "save-api-key") {
        const input = this.settingsBodyEl.querySelector<HTMLInputElement>(".api-key-input");
        if (input) {
          this.settings.geminiApiKey = input.value.trim();
          saveSettings(this.settings);
          if (!this.settings.geminiApiKey) {
            this.lastAiStatus = null;
            try {
              localStorage.removeItem("lumina_ai_status_v1");
            } catch {
              // ignore
            }
          }
          this.updateChatModeBadge();
          this.renderSettingsBody();
          this.showTransientAmbientNotice(
            this.settings.geminiApiKey
              ? "AIモードを有効にしました！天気や時間帯に合わせて話しかけますね✨"
              : "ローカルモードに切り替えました！",
            this.settings.geminiApiKey ? "✨ AIモードON" : "💬 ローカルモード",
            4000
          );
          if (this.settings.geminiApiKey && this.settings.aiAmbientEnabled) {
            void this.requestAiAmbientComment("ambient", true);
          }
        }
      } else if (action === "test-api-key") {
        void this.runAiConnectionTest();
      }
    });

    this.drawerBackdrop.addEventListener("click", () => this.setDrawers(false, false));

    this.chatDrawer.addEventListener("click", (e) => {
      const btn = (e.target as HTMLElement).closest<HTMLButtonElement>("[data-quick]");
      if (!btn?.dataset.quick) return;
      void this.sendChatMessage(btn.dataset.quick);
    });

    const form = this.chatDrawer.querySelector<HTMLFormElement>(".chat-form")!;
    form.addEventListener("submit", (e) => {
      e.preventDefault();
      void this.sendChatMessage(this.chatInputEl.value);
    });

    this.settingsDrawer.addEventListener("click", (e) => {
      const tabBtn = (e.target as HTMLElement).closest<HTMLButtonElement>("[data-settings-tab]");
      if (!tabBtn?.dataset.settingsTab) return;
      const tab = tabBtn.dataset.settingsTab as "character" | "weather" | "reaction" | "system";
      if (this.activeSettingsTab !== tab) {
        this.activeSettingsTab = tab;
        this.renderSettingsBody();
        this.settingsBodyEl.scrollTop = 0;
      }
    });

    this.settingsBodyEl.addEventListener("click", (e) => {
      const target = e.target as HTMLElement;

      const charBtn = target.closest<HTMLElement>("[data-select-char]");
      if (charBtn?.dataset.selectChar) {
        this.switchCharacter(charBtn.dataset.selectChar as CharacterId);
        return;
      }

      const weatherBtn = target.closest<HTMLElement>("[data-select-weather]");
      if (weatherBtn?.dataset.selectWeather) {
        const nextWeather = weatherBtn.dataset.selectWeather as WeatherEffectMode;
        this.settings.weatherMode = nextWeather;
        saveSettings(this.settings);
        this.applyWeatherVisuals();
        this.renderSettingsBody();
        if (nextWeather === "auto") {
          if (this.settings.weatherLat === null) {
            this.requestCurrentLocationWeather();
          } else {
            void this.refreshAutoWeather();
          }
        } else {
          const line = getWeatherGreeting(nextWeather);
          if (line) this.showBubble(line, 3000);
        }
        return;
      }

      const dayNightBtn = target.closest<HTMLElement>("[data-daynight]");
      if (dayNightBtn?.dataset.daynight) {
        this.settings.dayNightMode = dayNightBtn.dataset.daynight as DayNightMode;
        saveSettings(this.settings);
        this.applyTheme();
        this.applyWeatherVisuals();
        this.renderSettingsBody();
        return;
      }

      const tempBtn = target.closest<HTMLElement>("[data-select-temp]");
      if (tempBtn?.dataset.selectTemp) {
        this.settings.tempMode = tempBtn.dataset.selectTemp as TemperatureEffectMode;
        saveSettings(this.settings);
        this.applyWeatherVisuals();
        this.renderSettingsBody();
        return;
      }

      const presetBtn = target.closest<HTMLElement>("[data-layout-preset]");
      if (presetBtn?.dataset.layoutPreset) {
        const preset = LAYOUT_PRESETS[presetBtn.dataset.layoutPreset];
        if (preset) {
          this.settings.scale = preset.scale;
          this.settings.offsetX = preset.offsetX;
          this.settings.offsetY = preset.offsetY;
          this.settings.cropMode = preset.cropMode;
          this.syncCurrentCharacterLayout();
          saveSettings(this.settings);
          this.avatar.setCropMode(preset.cropMode);
          this.applyStageTransform();
          this.applyBustFrame();
          this.renderSettingsBody();
        }
        return;
      }

      const bustFrameBtn = target.closest<HTMLElement>("[data-bust-frame]");
      if (bustFrameBtn?.dataset.bustFrame) {
        this.settings.bustFrame = bustFrameBtn.dataset.bustFrame as BustFrameStyle;
        saveSettings(this.settings);
        this.applyBustFrame();
        this.renderSettingsBody();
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
        this.syncCurrentCharacterLayout();
        saveSettings(this.settings);
        this.avatar.setCropMode(this.settings.cropMode);
        this.applyBustFrame();
        this.renderSettingsBody();
        return;
      }

      const wakePoseBtn = target.closest<HTMLElement>("[data-toggle-wake-pose]");
      if (wakePoseBtn?.dataset.toggleWakePose) {
        const pose = wakePoseBtn.dataset.toggleWakePose as CompanionPose;
        const charId = this.settings.character;
        const current = [...(this.settings.wakePoses[charId] ?? [])];
        const idx = current.indexOf(pose);
        if (idx >= 0) {
          current.splice(idx, 1);
        } else {
          current.push(pose);
        }
        this.settings.wakePoses[charId] = current;
        saveSettings(this.settings);
        this.renderSettingsBody();
        return;
      }

      const fpsBtn = target.closest<HTMLElement>("[data-fps-mode]");
      if (fpsBtn?.dataset.fpsMode) {
        this.settings.fpsMode = fpsBtn.dataset.fpsMode as FpsMode;
        saveSettings(this.settings);
        this.applyFpsCap();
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
        this.syncCurrentCharacterLayout();
        saveSettings(this.settings);
      } else if (input.dataset.range === "offsetY") {
        this.settings.offsetY = Number(input.value);
        const label = this.settingsBodyEl.querySelector(".val-offset-y");
        if (label) label.textContent = `${this.settings.offsetY}px`;
        this.applyStageTransform();
        this.syncCurrentCharacterLayout();
        saveSettings(this.settings);
      } else if (input.dataset.range === "offsetX") {
        this.settings.offsetX = Number(input.value);
        const label = this.settingsBodyEl.querySelector(".val-offset-x");
        if (label) label.textContent = `${this.settings.offsetX}px`;
        this.applyStageTransform();
        this.syncCurrentCharacterLayout();
        saveSettings(this.settings);
      }
    });

    this.settingsBodyEl.addEventListener("change", (e) => {
      const input = e.target as HTMLInputElement;
      const key = input.dataset.toggle;
      if (!key) return;
      if (key === "wakeReactionEnabled") {
        this.settings.wakeReactionEnabled = input.checked;
        saveSettings(this.settings);
        this.renderSettingsBody();
        return;
      } else if (key === "wakeSmartEnabled") {
        this.settings.wakeSmartEnabled = input.checked;
      } else if (key === "ambientCommentEnabled") {
        this.settings.ambientCommentEnabled = input.checked;
        this.updateAmbientComment();
      } else if (key === "aiAmbientEnabled") {
        this.settings.aiAmbientEnabled = input.checked;
        saveSettings(this.settings);
        if (input.checked) {
          void this.requestAiAmbientComment("ambient", false);
        } else {
          this.updateAmbientComment();
        }
        return;
      } else if (key === "rainChromaticEnabled") {
        this.settings.rainChromaticEnabled = input.checked;
        this.ambient.setRainChromaticEnabled(input.checked);
      } else if (key === "tiltSensorEnabled") {
        this.settings.tiltSensorEnabled = input.checked;
        saveSettings(this.settings);
        void this.syncTiltSensor(true);
        return;
      } else if (key === "trackPointer") {
        this.settings.trackPointer = input.checked;
        this.avatar.setTrackPointer(input.checked);
      } else if (key === "eyeAutoGaze") {
        this.settings.eyeAutoGaze = input.checked;
        this.avatar.setEyeAutoGaze(input.checked);
      } else if (key === "flipX") {
        this.settings.flipX = input.checked;
        this.avatar.setFlipX(input.checked);
        this.syncCurrentCharacterLayout();
      } else if (key === "particlesEnabled") {
        this.settings.particlesEnabled = input.checked;
        this.ambient.setEnabled(input.checked);
      }
      saveSettings(this.settings);
    });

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
      if (!this.isDisplayVisible || document.hidden) return;
      const now = new Date();
      this.clockTimeEl.textContent = formatTimeNow();
      this.clockDateEl.textContent = formatDateNow();
      this.clockStatusEl.textContent = `✨ ${getTimeGreeting(now.getHours())}`;
      // Real-time day/night & dawn/dusk twilight check against today's sunrise/sunset
      const isDay = this.resolveIsDay();
      const active = this.getActiveWeatherEffect();
      const twilight = this.resolveTwilight();
      this.shell.dataset.time = isDay ? "day" : "night";
      this.ambient?.setWeather(active, isDay);
      this.ambient?.setTwilight(twilight.phase, twilight.strength);
      this.updateMockLockHeader();
      this.updateAmbientComment();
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
