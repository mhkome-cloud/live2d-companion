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

export type DayNightMode = "auto" | "day" | "night";

export type BustFrameStyle = "brooch" | "curve" | "none";

export type WeatherEffectMode =
  | "auto"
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
  | "thunder"
  | "off";

export type ResolvedWeatherEffect = Exclude<WeatherEffectMode, "auto">;

export type TemperatureEffectMode =
  | "auto"
  | "freezing"
  | "cold"
  | "mild"
  | "warm"
  | "hot"
  | "off";

export type ResolvedTempEffect = Exclude<TemperatureEffectMode, "auto">;

export type TwilightPhase = "none" | "dawn" | "dusk";

export interface NearbySpot {
  name: string;
  kind: "cafe" | "bakery";
  distanceM: number;
}

export interface WeatherState {
  effect: ResolvedWeatherEffect;
  temperatureC: number | null;
  apparentTempC: number | null;
  humidityPct: number | null;
  wbgtC: number | null;
  weatherCode: number | null;
  isDay: boolean;
  label: string;
  sunriseMs: number | null;
  sunsetMs: number | null;
  sunriseLabel: string;
  sunsetLabel: string;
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
  | "blink"
  | "hand_on_chest"
  | "hand_on_chest_smile"
  | "wink"
  | "shy"
  | "sleepy"
  | "happy_sway"
  | "head_pat"
  | "tickle"
  | "poke_surprised"
  | "bow"
  | "sparkle"
  | "dizzy"
  | "look_around";

export interface CharacterLayout {
  scale: number;
  offsetX: number;
  offsetY: number;
  cropMode: CropMode;
  flipX: boolean;
}

export type FpsMode = "auto" | "30" | "60";

export interface AppSettings {
  character: CharacterId;
  cropMode: CropMode;
  bustFrame: BustFrameStyle;
  flipX: boolean;
  scale: number;
  offsetX: number;
  offsetY: number;
  characterLayouts: Record<CharacterId, CharacterLayout>;
  trackPointer: boolean;
  eyeAutoGaze: boolean;
  wakeReactionEnabled: boolean;
  wakeSmartEnabled: boolean;
  wakePoses: Record<CharacterId, CompanionPose[]>;
  ambientCommentEnabled: boolean;
  ambientCommentY: number;
  aiAmbientEnabled: boolean;
  theme: BackgroundThemeId;
  dayNightMode: DayNightMode;
  moonX: number;
  moonY: number;
  particlesEnabled: boolean;
  weatherMode: WeatherEffectMode;
  tempMode: TemperatureEffectMode;
  rainChromaticEnabled: boolean;
  tiltSensorEnabled: boolean;
  fpsMode: FpsMode;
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
