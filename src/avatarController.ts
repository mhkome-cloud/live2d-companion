import { Live2DAvatar as FemaleAvatar } from "./engine/live2dAvatar";
import { Live2DAvatar as MaleAvatar } from "./engine/live2dAvatar2";
import { Live2DEyeAvatar, type EyeAvatarExpression } from "./engine/live2dEyeAvatar";
import type {
  ActionButtonDef,
  CharacterId,
  CompanionExpression,
  CompanionPose,
  CropMode,
  ResolvedWeatherEffect,
} from "./types";

export const CHARACTER_META: Record<
  CharacterId,
  {
    name: string;
    subtitle: string;
    badge: string;
    greeting: string;
    tapLines: string[];
    doubleTapLine: string;
    actions: ActionButtonDef[];
  }
> = {
  female: {
    name: "イナ",
    subtitle: "やさしい案内役",
    badge: "女性キャラ",
    greeting: "おかえりなさい！今日もいい一日にしましょうね♪",
    tapLines: [
      "ふふ、くすぐったいですよ♪",
      "なにかお話ししましょうか？",
      "今日もいい感じですね！",
      "視線、ちゃんと追いかけてますよ〜",
      "ちょっとひと息つきましょうか？",
    ],
    doubleTapLine: "ふーっ♪ 元気の光を届けますね！",
    actions: [
      { id: "bye", label: "バイバイ", icon: "👋", bubbleText: "バイバイ！またいつでも呼んでくださいね♪" },
      { id: "ganbatte", label: "応援", icon: "✨", bubbleText: "ファイトです！ずっと応援してますよ！" },
      { id: "wink", label: "ウィンク", icon: "😉", bubbleText: "えいっ、ウィンク♪ うまくできましたか？" },
      { id: "hand_on_chest_smile", label: "ほほえみ", icon: "☺️", bubbleText: "ふふ、なんだか安心しますね♪" },
      { id: "happy_sway", label: "るんるん", icon: "🎵", bubbleText: "なんだか今日はいい気分です♪" },
      { id: "shy", label: "照れ", icon: "😳", bubbleText: "えっ、そんなに見つめられると照れちゃいます…" },
      { id: "bow", label: "お辞儀", icon: "🙇", bubbleText: "いつもありがとうございます！" },
      { id: "sleepy", label: "うとうと", icon: "😪", bubbleText: "ふぁ…ちょっと眠くなってきちゃいました…" },
      { id: "head_pat", label: "なでなで", icon: "🥰", bubbleText: "えへへ、頭なでられるの嬉しいです♪" },
      { id: "thumbsup_blow", label: "光を飛ばす", icon: "💫", bubbleText: "ふーっ♪ 幸せの光、飛んでいけ〜！" },
      { id: "receive_light", label: "光を受取る", icon: "🌟", bubbleText: "あたたかい光、しっかり受け取りました！" },
      { id: "glint", label: "眼鏡キラリ", icon: "👓", bubbleText: "キラリ☆ お任せください！" },
    ],
  },
  male: {
    name: "ハルト",
    subtitle: "頼れる相棒",
    badge: "男性キャラ",
    greeting: "よっ！今日もマイペースにいこうな。",
    tapLines: [
      "おっ、どうした？何か用か？",
      "いつでも話しかけてくれていいぞ！",
      "調子はどうだ？無理してないか？",
      "いいリズムだな、その調子！",
      "ちょっと休憩するのも大事だぜ。",
    ],
    doubleTapLine: "よし、とっておきのアドバイスだ！",
    actions: [
      { id: "bye", label: "バイバイ", icon: "👋", bubbleText: "じゃあな！またいつでも呼んでくれ！" },
      { id: "ganbatte", label: "応援", icon: "🔥", bubbleText: "きみならできる！応援してるぞ！" },
      { id: "advice", label: "アドバイス", icon: "💡", bubbleText: "ちょっと視点を変えてみるのもアリだぜ。" },
      { id: "bigEar", label: "聞き耳", icon: "👂", bubbleText: "ん？なんでもじっくり聞くぞ！" },
      { id: "sendLight", label: "光を飛ばす", icon: "⚡", bubbleText: "ほら、元気の光を届けるぞ！" },
      { id: "receive_light", label: "光を受取る", icon: "🌟", bubbleText: "ナイス！しっかり受け取ったぜ。" },
    ],
  },
  eye: {
    name: "アイ",
    subtitle: "見つめる瞳マスコット",
    badge: "目アバター",
    greeting: "じーっ…今日もきみのこと、ちゃんと見てるよ。",
    tapLines: [
      "ぱちっ！びっくりしたぁ。",
      "じーっ…どこを見てるのかな？",
      "指を動かすと、瞳もついていくよ。",
      "きみのこと、ずっと見守ってるね。",
      "ウィンク、上手にできたかな？",
    ],
    doubleTapLine: "ぱちぱちっ✨ 目が合っちゃったね！",
    actions: [
      { id: "blink", label: "瞬き", icon: "👁️", bubbleText: "ぱちぱちっ…すっきり！" },
      { id: "wink", label: "ウィンク", icon: "😉", bubbleText: "ぱちっ☆ ウィンク上手でしょ？" },
      { id: "sparkle", label: "キラキラ", icon: "✨", bubbleText: "瞳がキラキラしてるよ〜✨" },
      { id: "shy", label: "照れ", icon: "😳", bubbleText: "あんまりじっと見ないでよぉ…" },
      { id: "sleepy", label: "うとうと", icon: "😪", bubbleText: "まぶたが重くなってきた…" },
      { id: "dizzy", label: "グルグル", icon: "😵", bubbleText: "うわぁ〜目が回っちゃった〜！" },
      { id: "look_around", label: "キョロキョロ", icon: "👀", bubbleText: "きょろきょろ…何か面白いことあるかな？" },
      { id: "ganbatte", label: "応援", icon: "🌟", bubbleText: "じーっと応援してるよ！" },
    ],
  },
};

export interface AvatarControllerConfig {
  character: CharacterId;
  cropMode: CropMode;
  flipX: boolean;
  trackPointer: boolean;
  eyeAutoGaze: boolean;
  eyeStrokeColor: string;
}

export class UnifiedAvatarController {
  private container: HTMLElement;
  private currentCharacter: CharacterId | null = null;
  private currentWeather: ResolvedWeatherEffect = "off";
  private female: FemaleAvatar | null = null;
  private male: MaleAvatar | null = null;
  private eye: Live2DEyeAvatar | null = null;
  private tapCount = 0;
  private maxFps = 60;
  private paused = false;

  constructor(container: HTMLElement) {
    this.container = container;
  }

  public mount(config: AvatarControllerConfig): void {
    this.destroy();
    this.currentCharacter = config.character;
    this.container.innerHTML = "";

    if (config.character === "female") {
      this.female = new FemaleAvatar({
        container: this.container,
        assetBasePath: "./avatar",
        cropMode: config.cropMode,
        trackMouse: config.trackPointer,
        flipX: config.flipX,
      });
      this.female.setScreenState("title");
      this.female.setWeather(this.currentWeather);
      this.female.setMaxFps(this.maxFps);
      this.female.setPaused(this.paused);
    } else if (config.character === "male") {
      this.male = new MaleAvatar({
        container: this.container,
        assetBasePath: "./avatar-2",
        cropMode: config.cropMode,
        trackMouse: config.trackPointer,
        flipX: config.flipX,
      });
      this.male.setScreenState("title");
      this.male.setMaxFps(this.maxFps);
      this.male.setPaused(this.paused);
    } else {
      this.eye = new Live2DEyeAvatar({
        container: this.container,
        trackMouse: config.trackPointer,
        autoGaze: config.eyeAutoGaze,
        flipX: config.flipX,
        strokeColor: config.eyeStrokeColor,
      });
      this.eye.setScreenState("title");
      this.eye.setWeather(this.currentWeather);
      this.eye.setMaxFps(this.maxFps);
      this.eye.setPaused(this.paused);
    }
  }

  public setMaxFps(fps: number): void {
    this.maxFps = Math.max(15, Math.min(60, fps));
    this.female?.setMaxFps(this.maxFps);
    this.male?.setMaxFps(this.maxFps);
    this.eye?.setMaxFps(this.maxFps);
  }

  public setPaused(paused: boolean): void {
    this.paused = paused;
    this.female?.setPaused(paused);
    this.male?.setPaused(paused);
    this.eye?.setPaused(paused);
  }

  public setWeather(weather: ResolvedWeatherEffect): void {
    this.currentWeather = weather;
    this.female?.setWeather(weather);
    this.eye?.setWeather(weather);
  }

  public setCropMode(mode: CropMode): void {
    this.female?.setCropMode(mode);
    this.male?.setCropMode(mode);
  }

  public setFlipX(flipped: boolean): void {
    this.female?.setFlipX(flipped);
    this.male?.setFlipX(flipped);
    this.eye?.setFlipX(flipped);
  }

  public setTrackPointer(enabled: boolean): void {
    this.female?.setTrackMouse(enabled);
    this.male?.setTrackMouse(enabled);
    this.eye?.setTrackMouse(enabled);
  }

  public setEyeAutoGaze(enabled: boolean): void {
    this.eye?.setAutoGaze(enabled);
  }

  public setEyeStrokeColor(color: string): void {
    this.eye?.setStrokeColor(color);
  }

  public lookAtClientPoint(clientX: number, clientY: number): void {
    this.female?.lookAtClientPoint(clientX, clientY);
    this.male?.lookAtClientPoint(clientX, clientY);
    this.eye?.lookAtClientPoint(clientX, clientY);
  }

  public setExpression(expr: CompanionExpression, durationMs = 2600): void {
    if (this.female) {
      this.female.setExpression(expr, durationMs);
    } else if (this.male) {
      this.male.setExpression(expr, durationMs);
    } else if (this.eye) {
      const eyeExpr: EyeAvatarExpression = expr === "blow" ? "surprised" : expr;
      this.eye.setExpression(eyeExpr, durationMs);
    }
  }

  public playPose(pose: CompanionPose): void {
    if (pose === "none") return;

    if (this.female) {
      switch (pose) {
        case "bye":
          this.female.playBye();
          break;
        case "ganbatte":
          this.female.playGanbatte();
          break;
        case "thumbsup_blow":
        case "sendLight":
          this.female.playThumbsUpBlow();
          break;
        case "receive_light":
          this.female.playReceiveLight();
          break;
        case "glint":
          this.female.setExpression("happy", 2200);
          this.female.triggerGlassesGlint();
          break;
        case "hand_on_chest":
          this.female.playHandOnChest();
          break;
        case "hand_on_chest_smile":
          this.female.playHandOnChestSmile();
          break;
        case "wink":
          this.female.playWink();
          break;
        case "shy":
          this.female.playShy();
          break;
        case "sleepy":
          this.female.playSleepy();
          break;
        case "happy_sway":
          this.female.playHappySway();
          break;
        case "head_pat":
          this.female.playHeadPat();
          break;
        case "tickle":
          this.female.playTickle();
          break;
        case "poke_surprised":
          this.female.playPokeSurprised();
          break;
        case "bow":
          this.female.playBow();
          break;
        default:
          this.female.onWordComplete();
          break;
      }
      return;
    }

    if (this.male) {
      switch (pose) {
        case "bye":
          this.male.playBye();
          break;
        case "ganbatte":
          this.male.playGanbatte();
          break;
        case "advice":
          this.male.playAdvice();
          break;
        case "bigEar":
          this.male.playBigEar();
          break;
        case "sendLight":
        case "thumbsup_blow":
          this.male.playSendLight();
          break;
        case "receive_light":
          this.male.playReceiveLight();
          break;
        default:
          this.male.onWordComplete();
          break;
      }
      return;
    }

    if (this.eye) {
      switch (pose) {
        case "blink":
          this.eye.triggerBlink(true);
          break;
        case "wink":
          this.eye.playWink(Math.random() < 0.5 ? "left" : "right");
          break;
        case "sparkle":
          this.eye.playSparkle();
          break;
        case "shy":
          this.eye.playShy();
          break;
        case "sleepy":
          this.eye.playSleepy();
          break;
        case "dizzy":
          this.eye.playDizzy();
          break;
        case "tickle":
          this.eye.playTickle();
          break;
        case "look_around":
          this.eye.playLookAround();
          break;
        case "ganbatte":
          this.eye.setExpression("cheer", 2400);
          this.eye.onWordComplete();
          break;
        case "advice":
          this.eye.setExpression("focused", 2400);
          break;
        case "bye":
          this.eye.setExpression("happy", 2400);
          this.eye.triggerBlink(true);
          break;
        default:
          this.eye.triggerBlink(false);
          break;
      }
    }
  }

  public triggerTapReaction(isDoubleTap: boolean, clientX?: number, clientY?: number): string {
    const id = this.currentCharacter ?? "female";
    const meta = CHARACTER_META[id];

    if (isDoubleTap) {
      if (id === "female") {
        this.playPose("thumbsup_blow");
      } else if (id === "male") {
        this.playPose("advice");
      } else {
        this.eye?.playSparkle();
      }
      return meta.doubleTapLine;
    }

    this.tapCount += 1;

    if (this.female) {
      if (typeof clientX === "number" && typeof clientY === "number") {
        const pose = this.female.onTapPoint(clientX, clientY);
        switch (pose) {
          case "head_pat":
            return "えへへ、頭なでなで嬉しいです♪";
          case "tickle":
            return "きゃっ、ほっぺくすぐったいですよ〜♪";
          case "wink":
            return "えいっ、ウィンク☆ どうですか？";
          case "hand_on_chest_smile":
            return "ふふ、いつでもそばにいますからね♪";
          case "poke_surprised":
            return "わっ！？びっくりしました〜！";
          case "shy":
            return "えっ…そんなにツンツンされると照れちゃいます…";
          default:
            break;
        }
      }
      const line = meta.tapLines[this.tapCount % meta.tapLines.length];
      const mod = this.tapCount % 4;
      if (mod === 0) {
        this.female.onWordComplete();
      } else if (mod === 1) {
        this.female.setExpression("happy", 2000);
        this.female.triggerGlassesGlint();
      } else if (mod === 2) {
        this.female.onKeyHit(this.tapCount);
      } else {
        this.female.setExpression("surprised", 1500);
      }
      return line;
    }

    const line = meta.tapLines[this.tapCount % meta.tapLines.length];

    if (this.male) {
      const mod = this.tapCount % 4;
      if (mod === 0) {
        this.male.onWordComplete();
      } else if (mod === 1) {
        this.male.setExpression("happy", 2000);
      } else if (mod === 2) {
        this.male.onKeyHit(this.tapCount);
      } else {
        this.male.setExpression("surprised", 1500);
      }
    } else if (this.eye) {
      if (typeof clientX === "number" && typeof clientY === "number") {
        const pose = this.eye.onTapPoint(clientX, clientY);
        switch (pose) {
          case "wink_left":
          case "wink_right":
            return "ぱちっ☆ ウィンクできたよ！";
          case "sparkle":
            return "わぁっ✨ きみを見たら瞳がキラキラしたよ！";
          case "tickle":
            return "くすぐったいよ〜！ぱちぱちっ！";
          case "shy":
            return "えへへ…そんなに見つめられると照れるな…";
          case "dizzy":
            return "うわわ〜！目が回っちゃうよ〜！";
          default:
            break;
        }
      }
      const mod = this.tapCount % 3;
      if (mod === 0) {
        this.eye.setExpression("happy", 2000);
        this.eye.triggerBlink(true);
      } else if (mod === 1) {
        this.eye.setExpression("surprised", 1600);
      } else {
        this.eye.onWordComplete();
      }
    }

    return line;
  }

  public destroy(): void {
    this.female?.destroy();
    this.male?.destroy();
    this.eye?.destroy();
    this.female = null;
    this.male = null;
    this.eye = null;
  }
}
