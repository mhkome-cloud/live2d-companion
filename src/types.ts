export type CharacterId = "female" | "male" | "eye";

export type BackgroundThemeId =
  | "auto"
  | "morning"
  | "daylight"
  | "sunset"
  | "midnight"
  | "sakura"
  | "minimal"
  | "custom";

export type ResolvedThemeId = Exclude<BackgroundThemeId, "auto">;

export type ClockStyle = "large" | "compact" | "hidden";

export type CropMode = "bust" | "full";

export type WeatherEffectMode =
  | "auto"
  | "clear"
  | "cloudy"
  | "rain"
  | "snow"
  | "thunder"
  | "off";

export type ResolvedWeatherEffect = Exclude<WeatherEffectMode, "auto">;

export interface WeatherState {
  effect: ResolvedWeatherEffect;
  temperatureC: number | null;
  weatherCode: number | null;
  isDay: boolean;
  label: string;
  updatedAt: number;
}

export type CompanionExpression =
  | "normal"
  | "happy"
  | "surprised"
  | "focused"
  | "cheer"
  | "miss"
  | "blow";

export type CompanionPose =
  | "none"
  | "bye"
  | "ganbatte"
  | "thumbsup_blow"
  | "receive_light"
  | "advice"
  | "bigEar"
  | "sendLight"
  | "glint"
  | "blink";

export interface AppSettings {
  character: CharacterId;
  cropMode: CropMode;
  flipX: boolean;
  scale: number;
  offsetX: number;
  offsetY: number;
  trackPointer: boolean;
  eyeAutoGaze: boolean;
  theme: BackgroundThemeId;
  particlesEnabled: boolean;
  weatherMode: WeatherEffectMode;
  weatherLat: number | null;
  weatherLon: number | null;
  weatherPlaceLabel: string;
  clockStyle: ClockStyle;
  customBgDataUrl: string | null;
  geminiApiKey: string;
}

export interface ChatMessage {
  id: string;
  role: "user" | "assistant";
  text: string;
  source?: "gemini" | "local";
  timestamp: string;
}

export interface ActionButtonDef {
  id: CompanionPose;
  label: string;
  icon: string;
  bubbleText: string;
}
