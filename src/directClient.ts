import type {
  CharacterId,
  CompanionExpression,
  CompanionPose,
  NearbySpot,
  ResolvedWeatherEffect,
  WeatherState,
} from "./types";

const VALID_EXPRESSIONS = new Set<CompanionExpression>([
  "normal",
  "happy",
  "surprised",
  "focused",
  "cheer",
  "miss",
  "blow",
]);

const VALID_POSES = new Set<CompanionPose>([
  "none",
  "bye",
  "ganbatte",
  "thumbsup_blow",
  "receive_light",
  "advice",
  "bigEar",
  "sendLight",
  "glint",
  "blink",
  "hand_on_chest",
  "hand_on_chest_smile",
  "wink",
  "shy",
  "sleepy",
  "happy_sway",
  "head_pat",
  "tickle",
  "poke_surprised",
  "bow",
  "sparkle",
  "dizzy",
  "look_around",
]);

const SYSTEM_PROMPTS: Record<CharacterId, string> = {
  female: `あなたはスマホのライブ壁紙に住む優しい女性コンパニオン「イナ」です。
明るくて親しみやすく、ユーザーに寄り添う短い日本語（1〜2文、60文字以内）で返答してください。
必ず以下のJSON形式のみで返答してください（余計なマークダウンや説明は不要）:
{"reply":"返答テキスト","expression":"normal|happy|surprised|focused|cheer|miss|blow","pose":"none|bye|ganbatte|wink|shy|sleepy|happy_sway|hand_on_chest_smile|bow|thumbsup_blow|receive_light|glint"}`,
  male: `あなたはスマホのライブ壁紙に住む頼もしくて少しお茶目な男性コンパニオン「ハルト」です。
落ち着いた優しい口調で、ユーザーを応援したり相談に乗る短い日本語（1〜2文、60文字以内）で返答してください。
必ず以下のJSON形式のみで返答してください（余計なマークダウンや説明は不要）:
{"reply":"返答テキスト","expression":"normal|happy|surprised|focused|cheer|miss|blow","pose":"none|bye|ganbatte|advice|bigEar|sendLight|receive_light"}`,
  eye: `あなたはスマホの画面からじっとこちらを見つめる不思議な「目」のマスコット「アイ」です。
少しミステリアスだけど可愛げのある短い日本語（1〜2文、55文字以内）で返答してください。
必ず以下のJSON形式のみで返答してください（余計なマークダウンや説明は不要）:
{"reply":"返答テキスト","expression":"normal|happy|surprised|focused|cheer|miss","pose":"none|blink|wink|sparkle|shy|sleepy|dizzy|look_around"}`,
};

export interface DirectChatResult {
  reply: string;
  expression: CompanionExpression;
  pose: CompanionPose;
  source: "gemini" | "local";
  interactionId: string | null;
}

function getTimePeriod(hour: number): "morning" | "daylight" | "sunset" | "midnight" {
  if (hour >= 5 && hour < 11) return "morning";
  if (hour >= 11 && hour < 17) return "daylight";
  if (hour >= 17 && hour < 20) return "sunset";
  return "midnight";
}

export function generateInstantLocalReply(
  character: CharacterId,
  message: string,
  clientHour: number
): DirectChatResult {
  const text = message.trim();
  const period = getTimePeriod(clientHour);
  const pick = <T>(arr: T[]): T => arr[Math.floor(Math.random() * arr.length)];

  if (/おはよ|朝|モーニング/.test(text)) {
    if (character === "male") {
      return {
        reply: "おはよう！今日もいい一日にしよう。無理せず自分のペースでな。",
        expression: "happy",
        pose: "bye",
        source: "local",
        interactionId: null,
      };
    }
    if (character === "eye") {
      return {
        reply: "おはよう…まぶたを開けたら、きみが見えたよ。",
        expression: "happy",
        pose: "blink",
        source: "local",
        interactionId: null,
      };
    }
    return {
      reply: "おはようございます！今日も一緒に楽しく過ごしましょうね♪",
      expression: "happy",
      pose: "bye",
      source: "local",
      interactionId: null,
    };
  }

  if (/おやすみ|眠い|ねむい|寝る/.test(text)) {
    if (character === "male") {
      return {
        reply: "今日もお疲れさま。ゆっくり休んで、また明日話そうな。",
        expression: "happy",
        pose: "bye",
        source: "local",
        interactionId: null,
      };
    }
    if (character === "eye") {
      return {
        reply: "おやすみ…きみが眠るまで、静かに見守ってるね。",
        expression: "normal",
        pose: "blink",
        source: "local",
        interactionId: null,
      };
    }
    return {
      reply: "おやすみなさい。いい夢が見られますように、そっと見守ってますね。",
      expression: "happy",
      pose: "receive_light",
      source: "local",
      interactionId: null,
    };
  }

  if (/バイバイ|またね|さよなら|じゃあね/.test(text)) {
    if (character === "male") {
      return {
        reply: "またいつでも話しかけてくれよ！待ってるからな。",
        expression: "happy",
        pose: "bye",
        source: "local",
        interactionId: null,
      };
    }
    if (character === "eye") {
      return {
        reply: "またすぐ会えるよね？ここでずっと見てるから。",
        expression: "surprised",
        pose: "blink",
        source: "local",
        interactionId: null,
      };
    }
    return {
      reply: "またね！いつでもここでお待ちしてますよ〜！",
      expression: "happy",
      pose: "bye",
      source: "local",
      interactionId: null,
    };
  }

  if (/疲れ|つかれ|しんどい|つらい|大変/.test(text)) {
    if (character === "male") {
      return {
        reply: "よく頑張ったな。少し深呼吸して、肩の力を抜いていこう。",
        expression: "cheer",
        pose: "advice",
        source: "local",
        interactionId: null,
      };
    }
    if (character === "eye") {
      return {
        reply: "お疲れさま…少し画面から目を離して休んでもいいんだよ。",
        expression: "miss",
        pose: "blink",
        source: "local",
        interactionId: null,
      };
    }
    return {
      reply: "お疲れさまです…！無理しすぎないで、少し休憩してくださいね。",
      expression: "cheer",
      pose: "receive_light",
      source: "local",
      interactionId: null,
    };
  }

  if (/応援|がんば|頑張|エール|励ま/.test(text)) {
    if (character === "male") {
      return {
        reply: "きみなら絶対できる！俺がここでずっと応援してるからな！",
        expression: "cheer",
        pose: "ganbatte",
        source: "local",
        interactionId: null,
      };
    }
    if (character === "eye") {
      return {
        reply: "じーっと応援してるよ！きみの一歩、ちゃんと見てるから。",
        expression: "cheer",
        pose: "blink",
        source: "local",
        interactionId: null,
      };
    }
    return {
      reply: "ファイトです！きっとうまくいきますよ、全力で応援してます！",
      expression: "cheer",
      pose: "ganbatte",
      source: "local",
      interactionId: null,
    };
  }

  if (/何時|時間|いま/.test(text)) {
    const now = new Date();
    const hh = String(clientHour).padStart(2, "0");
    const mm = String(now.getMinutes()).padStart(2, "0");
    return {
      reply:
        character === "eye"
          ? `今は ${hh}:${mm} だよ。時間の流れって不思議だね。`
          : `今は ${hh}:${mm} ですよ！ちょっとひと息つきますか？`,
      expression: "focused",
      pose: character === "male" ? "advice" : character === "female" ? "glint" : "blink",
      source: "local",
      interactionId: null,
    };
  }

  if (/光|まほう|魔法|キラキラ/.test(text)) {
    if (character === "male") {
      return {
        reply: "よし、きみへ元気の光を届けるぞ！受け取ってくれ！",
        expression: "happy",
        pose: "sendLight",
        source: "local",
        interactionId: null,
      };
    }
    if (character === "eye") {
      return {
        reply: "瞳の奥がキラッと光ったよ。見えるかな？",
        expression: "surprised",
        pose: "blink",
        source: "local",
        interactionId: null,
      };
    }
    return {
      reply: "ふーっ♪ 小さな光の粒、きみのもとへ飛んでいけ〜！",
      expression: "blow",
      pose: "thumbsup_blow",
      source: "local",
      interactionId: null,
    };
  }

  if (/かわいい|可愛い|かっこいい|好き|ありがとう|最高/.test(text)) {
    if (character === "male") {
      return {
        reply: "おっ、そう言ってもらえると照れるな！ありがとう！",
        expression: "happy",
        pose: "ganbatte",
        source: "local",
        interactionId: null,
      };
    }
    if (character === "eye") {
      return {
        reply: "えへへ、うれしいな。もっとこっちを見ててね。",
        expression: "happy",
        pose: "blink",
        source: "local",
        interactionId: null,
      };
    }
    return {
      reply: "わぁ、ありがとうございます！なんだか心がぽかぽかします♪",
      expression: "happy",
      pose: "glint",
      source: "local",
      interactionId: null,
    };
  }

  const pools: Record<CharacterId, Array<{ reply: string; expression: CompanionExpression; pose: CompanionPose }>> = {
    female: [
      { reply: "そうなんですね！もっと詳しく聞かせてください♪", expression: "happy", pose: "none" },
      { reply: "ふふ、画面をタップしたり話しかけてもらえると嬉しいです！", expression: "happy", pose: "glint" },
      {
        reply:
          period === "midnight"
            ? "静かな夜ですね。ゆっくりお話ししましょう。"
            : "いい気分転換になりますね！いつでも話しかけてください。",
        expression: "normal",
        pose: "receive_light",
      },
      { reply: "今日もいいことがありますように！応援してますね。", expression: "cheer", pose: "ganbatte" },
    ],
    male: [
      { reply: "なるほどな！そういう視点、俺は好きだぜ。", expression: "happy", pose: "advice" },
      { reply: "うんうん、しっかり聞いてるぞ。続けなよ。", expression: "focused", pose: "bigEar" },
      {
        reply:
          period === "sunset"
            ? "そろそろ夕方だな。今日の調子はどうだ？"
            : "いつでもここで待ってるから、気楽に話しかけてくれ。",
        expression: "normal",
        pose: "none",
      },
      { reply: "よし、その調子でいこう！応援してるぞ。", expression: "cheer", pose: "ganbatte" },
    ],
    eye: [
      { reply: "ふむふむ…きみの言葉、ちゃんと瞳に映ってるよ。", expression: "focused", pose: "blink" },
      { reply: "指で画面をなぞると、ぼくの視線もついていくんだよ。", expression: "happy", pose: "blink" },
      {
        reply:
          period === "midnight"
            ? "夜更かしさんだね。ぼくも起きて付き合うよ。"
            : "きみと話す時間、なんだか落ち着くな。",
        expression: "normal",
        pose: "none",
      },
    ],
  };

  const chosen = pick(pools[character]);
  return { ...chosen, source: "local", interactionId: null };
}

function extractTextFromInteractionResponse(data: Record<string, unknown>): string {
  if (typeof data.output_text === "string" && data.output_text.trim()) {
    return data.output_text.trim();
  }
  const steps = Array.isArray(data.steps) ? data.steps : [];
  for (let i = steps.length - 1; i >= 0; i--) {
    const step = steps[i] as Record<string, unknown>;
    if (step?.type === "model_output" && Array.isArray(step.content)) {
      const texts = step.content
        .filter((c): c is { type: string; text: string } => Boolean(c && c.type === "text" && typeof c.text === "string"))
        .map((c) => c.text);
      if (texts.length > 0) return texts.join("").trim();
    }
  }
  const outputs = Array.isArray(data.outputs) ? data.outputs : [];
  for (let i = outputs.length - 1; i >= 0; i--) {
    const item = outputs[i] as Record<string, unknown>;
    if (item?.type === "text" && typeof item.text === "string") {
      return item.text.trim();
    }
  }
  return "";
}

function parseModelJson(
  rawText: string,
  character: CharacterId
): { reply: string; expression: CompanionExpression; pose: CompanionPose } | null {
  const cleaned = rawText
    .replace(/^```json\s*/i, "")
    .replace(/^```\s*/i, "")
    .replace(/```\s*$/i, "")
    .trim();

  try {
    const parsed = JSON.parse(cleaned) as Record<string, unknown>;
    const reply = typeof parsed.reply === "string" && parsed.reply.trim() ? parsed.reply.trim() : null;
    if (!reply) return null;
    const expression = VALID_EXPRESSIONS.has(parsed.expression as CompanionExpression)
      ? (parsed.expression as CompanionExpression)
      : "happy";
    const pose = VALID_POSES.has(parsed.pose as CompanionPose)
      ? (parsed.pose as CompanionPose)
      : "none";
    return { reply, expression, pose };
  } catch {
    if (cleaned.length > 0 && cleaned.length < 240) {
      return {
        reply: cleaned,
        expression: "happy",
        pose: character === "eye" ? "blink" : "none",
      };
    }
    return null;
  }
}

export function formatGeminiErrorReason(
  err: unknown,
  httpStatus?: number,
  rawBody?: string
): string {
  let apiMessage = "";
  let apiStatus = "";
  if (rawBody) {
    try {
      const parsed = JSON.parse(rawBody) as { error?: { message?: string; status?: string } };
      apiMessage = parsed?.error?.message?.trim() ?? "";
      apiStatus = parsed?.error?.status?.trim() ?? "";
    } catch {
      apiMessage = rawBody.slice(0, 120).trim();
    }
  }
  const errMsg = err instanceof Error ? err.message : typeof err === "string" ? err : "";
  const combined = `${apiStatus} ${apiMessage} ${errMsg}`.toLowerCase();

  const shortDetail = apiMessage
    ? apiMessage.replace(/\s+/g, " ").slice(0, 90)
    : errMsg.replace(/\s+/g, " ").slice(0, 90);

  if (httpStatus === 400 && (combined.includes("api key") || combined.includes("api_key"))) {
    return `APIキーが無効です (HTTP 400)`;
  }
  if (httpStatus === 401 || httpStatus === 403) {
    return `APIキーの認証/権限エラー (HTTP ${httpStatus})${shortDetail ? `: ${shortDetail}` : ""}`;
  }
  if (httpStatus === 404) {
    return `モデルまたはAPIが見つかりません (HTTP 404)${shortDetail ? `: ${shortDetail}` : ""}`;
  }
  if (httpStatus === 429 || combined.includes("quota") || combined.includes("rate limit") || combined.includes("resource_exhausted")) {
    return `無料枠・リクエスト上限に到達 (HTTP ${httpStatus ?? 429}) — 少し待ってから再試行してください`;
  }
  if (httpStatus && httpStatus >= 500) {
    return `Geminiサーバー側の一時エラー (HTTP ${httpStatus})`;
  }
  if (httpStatus) {
    return `APIエラー (HTTP ${httpStatus})${shortDetail ? `: ${shortDetail}` : ""}`;
  }
  if (combined.includes("failed to fetch") || combined.includes("network") || combined.includes("abort")) {
    return `ネットワーク接続エラー（電波・オフラインを確認してください）`;
  }
  return shortDetail || "不明なエラーが発生しました";
}

/**
 * Calls Google Gemini Interactions API directly from the Android APK (zero Cloud Run hop / zero cold start).
 */
export async function callGeminiDirect(opts: {
  apiKey: string;
  character: CharacterId;
  message: string;
  previousInteractionId: string | null;
}): Promise<DirectChatResult | null> {
  const body: Record<string, unknown> = {
    model: "gemini-helium",
    system_instruction: SYSTEM_PROMPTS[opts.character],
    input: opts.message,
    generation_config: {
      thinking_level: "low",
    },
  };
  if (opts.previousInteractionId) {
    body.previous_interaction_id = opts.previousInteractionId;
  }

  const res = await fetch("https://generativelanguage.googleapis.com/v1/interactions", {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      "x-goog-api-key": opts.apiKey,
    },
    body: JSON.stringify(body),
  });

  if (!res.ok) {
    const rawBody = await res.text().catch(() => "");
    throw new Error(formatGeminiErrorReason(null, res.status, rawBody));
  }

  const data = (await res.json()) as Record<string, unknown>;
  const rawText = extractTextFromInteractionResponse(data);
  const parsed = parseModelJson(rawText, opts.character);
  if (!parsed) {
    throw new Error(
      rawText
        ? `応答の解析に失敗しました (${rawText.slice(0, 40)})`
        : "Geminiから空の応答が返りました"
    );
  }

  return {
    ...parsed,
    source: "gemini",
    interactionId: typeof data.id === "string" ? data.id : null,
  };
}

export async function testGeminiApiKeyDirect(apiKey: string): Promise<{ ok: boolean; detail: string }> {
  try {
    const res = await fetch("https://generativelanguage.googleapis.com/v1/interactions", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "x-goog-api-key": apiKey,
      },
      body: JSON.stringify({
        model: "gemini-helium",
        input: "OKとだけ返答してください。",
        store: false,
        generation_config: {
          thinking_level: "low",
        },
      }),
    });
    if (!res.ok) {
      const rawBody = await res.text().catch(() => "");
      return { ok: false, detail: formatGeminiErrorReason(null, res.status, rawBody) };
    }
    const data = (await res.json()) as Record<string, unknown>;
    const text = extractTextFromInteractionResponse(data);
    return {
      ok: true,
      detail: text ? `接続OK (gemini-helium)` : "接続OK（応答テキストが空）",
    };
  } catch (err) {
    return { ok: false, detail: formatGeminiErrorReason(err) };
  }
}

export interface AmbientContext {
  character: CharacterId;
  trigger: "ambient" | "tap" | "doubletap";
  hour: number;
  minute: number;
  weekday: string;
  weatherLabel: string;
  temperatureC: number | null;
  apparentTempC: number | null;
  wbgtC: number | null;
  tempEffectLabel: string;
  isDay: boolean;
  nearbySpots: NearbySpot[];
}

export function getWbgtLevelLabel(wbgt: number | null): string {
  if (wbgt === null) return "";
  if (wbgt >= 31) return "危険";
  if (wbgt >= 28) return "厳重警戒";
  if (wbgt >= 25) return "警戒";
  if (wbgt >= 21) return "注意";
  return "ほぼ安全";
}

export function buildAmbientUserPrompt(ctx: AmbientContext): string {
  const timeStr = `${String(ctx.hour).padStart(2, "0")}:${String(ctx.minute).padStart(2, "0")}（${ctx.weekday}曜）`;
  const tempParts: string[] = [];
  if (ctx.temperatureC !== null) tempParts.push(`気温${ctx.temperatureC}℃`);
  if (ctx.apparentTempC !== null) tempParts.push(`体感${ctx.apparentTempC}℃`);
  if (ctx.wbgtC !== null && ctx.wbgtC >= 21) {
    tempParts.push(`WBGT(暑さ指数)${ctx.wbgtC}（${getWbgtLevelLabel(ctx.wbgtC)}）`);
  }
  const tempStr = tempParts.length > 0 ? tempParts.join("・") : ctx.tempEffectLabel;
  const skyStr = ctx.isDay ? "昼" : "夜";

  let spotInfo = "";
  let spotHint = "";
  if (ctx.character === "female" && ctx.nearbySpots.length > 0) {
    const picked = ctx.nearbySpots.slice(0, 5);
    const listText = picked
      .map((s) => `${s.name}（${s.kind === "bakery" ? "パン屋" : "カフェ"}・約${s.distanceM}m）`)
      .join("、");
    spotInfo = `\n- 周辺の気になるカフェ・パン屋: ${listText}`;
    spotHint =
      "また、もし会話に自然に合うなら、周辺のオシャレなカフェやパン屋の名前を1軒だけ挙げて「寄ってみたくなる」ような楽しいひとことを混ぜても素敵です。";
  }

  let directive = "";
  if (ctx.trigger === "tap" || ctx.trigger === "doubletap") {
    directive =
      ctx.trigger === "doubletap"
        ? `ユーザーがロック画面のあなたを2回トントンとタップして構ってくれました！今の天気・体感気温・時間帯を少し交えて、嬉しそうに可愛くひとこと反応してください（1〜2文、55文字以内）。${spotHint}`
        : `ユーザーがロック画面のあなたをそっとタップしました！今の時間帯や外の天気・体感気温に軽く触れつつ、親しみやすくひとこと反応してください（1〜2文、55文字以内）。${spotHint}`;
  } else if (ctx.hour >= 5 && ctx.hour < 11) {
    directive = `朝の時間帯です。おはようの挨拶と一緒に、今の天気と体感気温（暑ければWBGTも）に合った服装や傘のアドバイスを優しく伝えてください（1〜2文、55文字以内）。${spotHint}`;
  } else if (ctx.hour >= 21 || ctx.hour < 5) {
    directive = `夜の時間帯です。今日一日のねぎらいと一緒に、夜の冷え込みや体感気温・外の天気について穏やかにひとこと話しかけてください（月齢の話は不要、1〜2文、55文字以内）。`;
  } else if (ctx.hour >= 17 && ctx.hour < 21) {
    directive = `夕方〜帰宅の時間帯です。お疲れさまの気持ちと一緒に、外の天気や体感気温を気遣うひとことを伝えてください（1〜2文、55文字以内）。${spotHint}`;
  } else {
    directive = `昼間の時間帯です。スマホという魔法の窓から外を見ている感覚で、今の天気・体感気温・WBGTに寄り添う自然なひとことを話しかけてください（1〜2文、55文字以内）。${spotHint}`;
  }

  return `現在の状況:\n- 時刻: ${timeStr}\n- 天気: ${ctx.weatherLabel}\n- 気温・体感: ${tempStr}\n- 時間帯: ${skyStr}${spotInfo}\n\n指示: ${directive}`;
}

export async function callGeminiAmbientDirect(opts: {
  apiKey: string;
  character: CharacterId;
  context: AmbientContext;
}): Promise<DirectChatResult | null> {
  const prompt = buildAmbientUserPrompt(opts.context);
  const res = await fetch("https://generativelanguage.googleapis.com/v1/interactions", {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      "x-goog-api-key": opts.apiKey,
    },
    body: JSON.stringify({
      model: "gemini-helium",
      system_instruction: SYSTEM_PROMPTS[opts.character],
      input: prompt,
      store: false,
      generation_config: {
        thinking_level: "low",
      },
    }),
  });

  if (!res.ok) {
    const rawBody = await res.text().catch(() => "");
    throw new Error(formatGeminiErrorReason(null, res.status, rawBody));
  }

  const data = (await res.json()) as Record<string, unknown>;
  const rawText = extractTextFromInteractionResponse(data);
  const parsed = parseModelJson(rawText, opts.character);
  if (!parsed) {
    throw new Error(
      rawText
        ? `応答の解析に失敗しました (${rawText.slice(0, 40)})`
        : "Geminiから空の応答が返りました"
    );
  }

  return {
    ...parsed,
    source: "gemini",
    interactionId: null,
  };
}

function mapWmoCodeToEffect(code: number): { effect: ResolvedWeatherEffect; label: string } {
  if (code === 0 || code === 1) return { effect: "clear", label: "晴れ" };
  if (code === 2) return { effect: "partly_cloudy", label: "晴れ時々くもり" };
  if (code === 3) return { effect: "cloudy", label: "くもり" };
  if (code === 45 || code === 48) return { effect: "fog", label: "霧" };
  if (code === 51 || code === 53 || code === 55) return { effect: "drizzle", label: "霧雨" };
  if (code === 56 || code === 57 || code === 66 || code === 67)
    return { effect: "freezing_rain", label: "凍雨・みぞれ" };
  if (code === 65 || code === 82) return { effect: "heavy_rain", label: "大雨" };
  if (code === 61 || code === 63 || code === 80 || code === 81) return { effect: "rain", label: "雨" };
  if (code === 75 || code === 86) return { effect: "heavy_snow", label: "大雪" };
  if (code === 71 || code === 73 || code === 77 || code === 85) return { effect: "snow", label: "雪" };
  if (code >= 95 && code <= 99) return { effect: "thunder", label: "雷雨" };
  return { effect: "cloudy", label: "くもり" };
}

function parseLocalIsoToMs(iso?: string): { ms: number | null; label: string } {
  if (typeof iso !== "string" || !iso.includes("T")) return { ms: null, label: "" };
  const ms = Date.parse(iso);
  const timePart = iso.split("T")[1]?.slice(0, 5) ?? "";
  return { ms: Number.isFinite(ms) ? ms : null, label: timePart };
}

function computeWbgt(
  tempC: number | undefined,
  humidityPct: number | undefined,
  isDay: boolean,
  effect: ResolvedWeatherEffect
): number | null {
  if (typeof tempC !== "number" || typeof humidityPct !== "number") return null;
  const rh = Math.max(5, Math.min(100, humidityPct));
  const tw =
    tempC * Math.atan(0.151977 * Math.sqrt(rh + 8.313659)) +
    Math.atan(tempC + rh) -
    Math.atan(rh - 1.676331) +
    0.00391838 * Math.pow(rh, 1.5) * Math.atan(0.023101 * rh) -
    4.686035;
  const solarBoost = isDay && (effect === "clear" || effect === "partly_cloudy") ? 1.5 : 0;
  return Math.round((0.7 * tw + 0.3 * tempC + solarBoost) * 10) / 10;
}

/**
 * Fetches current weather using Japan Meteorological Agency (JMA) model (jma_seamless)
 * with apparent temperature, relative humidity, WBGT, and today's sunrise/sunset.
 */
export async function fetchOpenMeteoDirect(lat: number, lon: number): Promise<WeatherState> {
  const baseQuery = `latitude=${lat.toFixed(4)}&longitude=${lon.toFixed(4)}&current=temperature_2m,apparent_temperature,relative_humidity_2m,weather_code,is_day&daily=sunrise,sunset&forecast_days=1&timezone=auto`;
  type OpenMeteoResp = {
    current?: {
      temperature_2m?: number;
      apparent_temperature?: number;
      relative_humidity_2m?: number;
      weather_code?: number;
      is_day?: number;
    };
    daily?: { sunrise?: string[]; sunset?: string[] };
  };
  let data: OpenMeteoResp | null = null;
  try {
    const res = await fetch(`https://api.open-meteo.com/v1/forecast?${baseQuery}&models=jma_seamless`);
    if (res.ok) data = (await res.json()) as OpenMeteoResp;
  } catch {
    // fall through to global model
  }
  if (!data?.current || typeof data.current.temperature_2m !== "number") {
    const res = await fetch(`https://api.open-meteo.com/v1/forecast?${baseQuery}`);
    if (!res.ok) throw new Error(`Open-Meteo HTTP ${res.status}`);
    data = (await res.json()) as OpenMeteoResp;
  }

  const current = data.current || {};
  const code = typeof current.weather_code === "number" ? current.weather_code : 0;
  const mapped = mapWmoCodeToEffect(code);
  const isDay = current.is_day !== 0;
  const sr = parseLocalIsoToMs(data.daily?.sunrise?.[0]);
  const ss = parseLocalIsoToMs(data.daily?.sunset?.[0]);

  return {
    effect: mapped.effect,
    label: mapped.label,
    weatherCode: code,
    temperatureC: typeof current.temperature_2m === "number" ? Math.round(current.temperature_2m) : null,
    apparentTempC:
      typeof current.apparent_temperature === "number" ? Math.round(current.apparent_temperature) : null,
    humidityPct:
      typeof current.relative_humidity_2m === "number" ? Math.round(current.relative_humidity_2m) : null,
    wbgtC: computeWbgt(current.temperature_2m, current.relative_humidity_2m, isDay, mapped.effect),
    isDay,
    sunriseMs: sr.ms,
    sunsetMs: ss.ms,
    sunriseLabel: sr.label,
    sunsetLabel: ss.label,
    updatedAt: Date.now(),
  };
}

function haversineMeters(lat1: number, lon1: number, lat2: number, lon2: number): number {
  const R = 6371000;
  const toRad = (d: number) => (d * Math.PI) / 180;
  const dLat = toRad(lat2 - lat1);
  const dLon = toRad(lon2 - lon1);
  const a =
    Math.sin(dLat / 2) * Math.sin(dLat / 2) +
    Math.cos(toRad(lat1)) * Math.cos(toRad(lat2)) * Math.sin(dLon / 2) * Math.sin(dLon / 2);
  return Math.round(R * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a)));
}

/**
 * Fetches real nearby cafes and bakeries around the user's location via OpenStreetMap Overpass API (free, no key).
 */
export async function fetchNearbyCafesAndBakeries(lat: number, lon: number): Promise<NearbySpot[]> {
  const query = `[out:json][timeout:8];(node["amenity"="cafe"]["name"](around:1500,${lat.toFixed(4)},${lon.toFixed(4)});node["shop"="bakery"]["name"](around:1500,${lat.toFixed(4)},${lon.toFixed(4)}););out body 25;`;
  const endpoints = [
    "https://overpass-api.de/api/interpreter",
    "https://overpass.kumi.systems/api/interpreter",
  ];

  for (const ep of endpoints) {
    try {
      const res = await fetch(`${ep}?data=${encodeURIComponent(query)}`);
      if (!res.ok) continue;
      const json = (await res.json()) as {
        elements?: Array<{ lat?: number; lon?: number; tags?: { name?: string; shop?: string; amenity?: string } }>;
      };
      const seen = new Set<string>();
      const spots: NearbySpot[] = [];
      for (const el of json.elements ?? []) {
        const name = el.tags?.name?.trim();
        if (!name || seen.has(name)) continue;
        seen.add(name);
        const kind: "cafe" | "bakery" = el.tags?.shop === "bakery" ? "bakery" : "cafe";
        const dist =
          typeof el.lat === "number" && typeof el.lon === "number"
            ? haversineMeters(lat, lon, el.lat, el.lon)
            : 500;
        spots.push({ name, kind, distanceM: dist });
      }
      spots.sort((a, b) => a.distanceM - b.distanceM);
      return spots.slice(0, 12);
    } catch {
      // try next mirror
    }
  }
  return [];
}
