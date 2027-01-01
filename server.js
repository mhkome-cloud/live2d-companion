import express from "express";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { GoogleGenAI } from "@google/genai";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const app = express();
app.use(express.json({ limit: "1mb" }));
app.use((req, res, next) => {
  if (req.headers.origin === "https://appassets.androidplatform.net") {
    res.setHeader("Access-Control-Allow-Origin", "https://appassets.androidplatform.net");
    res.setHeader("Access-Control-Allow-Headers", "Content-Type, x-gemini-api-key");
    res.setHeader("Access-Control-Allow-Methods", "GET, POST, OPTIONS");
    if (req.method === "OPTIONS") {
      return res.sendStatus(204);
    }
  }
  next();
});

const VALID_EXPRESSIONS = new Set([
  "normal",
  "happy",
  "surprised",
  "focused",
  "cheer",
  "miss",
  "blow",
]);

const VALID_POSES = new Set([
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

const CHARACTER_PROFILES = {
  female: {
    name: "イナ",
    systemPrompt: `あなたはスマホのライブ壁紙に住む優しい女性コンパニオン「イナ」です。
明るくて親しみやすく、ユーザーに寄り添う短い日本語（1〜2文、60文字以内）で返答してください。
必ず以下のJSON形式のみで返答してください（余計なマークダウンや説明は不要）:
{"reply":"返答テキスト","expression":"normal|happy|surprised|focused|cheer|miss|blow","pose":"none|bye|ganbatte|wink|shy|sleepy|happy_sway|hand_on_chest_smile|bow|thumbsup_blow|receive_light|glint"}`,
  },
  male: {
    name: "ハルト",
    systemPrompt: `あなたはスマホのライブ壁紙に住む頼もしくて少しお茶目な男性コンパニオン「ハルト」です。
落ち着いた優しい口調で、ユーザーを応援したり相談に乗る短い日本語（1〜2文、60文字以内）で返答してください。
必ず以下のJSON形式のみで返答してください（余計なマークダウンや説明は不要）:
{"reply":"返答テキスト","expression":"normal|happy|surprised|focused|cheer|miss|blow","pose":"none|bye|ganbatte|advice|bigEar|sendLight|receive_light"}`,
  },
  eye: {
    name: "アイ",
    systemPrompt: `あなたはスマホの画面からじっとこちらを見つめる不思議な「目」のマスコット「アイ」です。
少しミステリアスだけど可愛げのある短い日本語（1〜2文、55文字以内）で返答してください。
必ず以下のJSON形式のみで返答してください（余計なマークダウンや説明は不要）:
{"reply":"返答テキスト","expression":"normal|happy|surprised|focused|cheer|miss","pose":"none|blink|wink|sparkle|shy|sleepy|dizzy|look_around"}`,
  },
};

function getTimePeriod(hour) {
  if (hour >= 5 && hour < 11) return "morning";
  if (hour >= 11 && hour < 17) return "daylight";
  if (hour >= 17 && hour < 20) return "sunset";
  return "midnight";
}

function generateLocalReply(character, message, clientHour) {
  const text = (message || "").trim();
  const hour = typeof clientHour === "number" ? clientHour : new Date().getHours();
  const period = getTimePeriod(hour);

  const pick = (arr) => arr[Math.floor(Math.random() * arr.length)];

  if (/おはよ|朝|モーニング/.test(text)) {
    if (character === "male") {
      return {
        reply: "おはよう！今日もいい一日にしよう。無理せず自分のペースでな。",
        expression: "happy",
        pose: "bye",
      };
    }
    if (character === "eye") {
      return {
        reply: "おはよう…まぶたを開けたら、きみが見えたよ。",
        expression: "happy",
        pose: "blink",
      };
    }
    return {
      reply: "おはようございます！今日も一緒に楽しく過ごしましょうね♪",
      expression: "happy",
      pose: "bye",
    };
  }

  if (/おやすみ|眠い|ねむい|寝る/.test(text)) {
    if (character === "male") {
      return {
        reply: "今日もお疲れさま。ゆっくり休んで、また明日話そうな。",
        expression: "happy",
        pose: "bye",
      };
    }
    if (character === "eye") {
      return {
        reply: "おやすみ…きみが眠るまで、静かに見守ってるね。",
        expression: "normal",
        pose: "blink",
      };
    }
    return {
      reply: "おやすみなさい。いい夢が見られますように、そっと見守ってますね。",
      expression: "happy",
      pose: "receive_light",
    };
  }

  if (/バイバイ|またね|さよなら|じゃあね/.test(text)) {
    if (character === "male") {
      return {
        reply: "またいつでも話しかけてくれよ！待ってるからな。",
        expression: "happy",
        pose: "bye",
      };
    }
    if (character === "eye") {
      return {
        reply: "またすぐ会えるよね？ここでずっと見てるから。",
        expression: "surprised",
        pose: "blink",
      };
    }
    return {
      reply: "またね！いつでもここでお待ちしてますよ〜！",
      expression: "happy",
      pose: "bye",
    };
  }

  if (/疲れ|つかれ|しんどい|つらい|大変/.test(text)) {
    if (character === "male") {
      return {
        reply: "よく頑張ったな。少し深呼吸して、肩の力を抜いていこう。",
        expression: "cheer",
        pose: "advice",
      };
    }
    if (character === "eye") {
      return {
        reply: "お疲れさま…少し画面から目を離して休んでもいいんだよ。",
        expression: "miss",
        pose: "blink",
      };
    }
    return {
      reply: "お疲れさまです…！無理しすぎないで、少し休憩してくださいね。",
      expression: "cheer",
      pose: "receive_light",
    };
  }

  if (/応援|がんば|頑張|エール|励ま/.test(text)) {
    if (character === "male") {
      return {
        reply: "きみなら絶対できる！俺がここでずっと応援してるからな！",
        expression: "cheer",
        pose: "ganbatte",
      };
    }
    if (character === "eye") {
      return {
        reply: "じーっと応援してるよ！きみの一歩、ちゃんと見てるから。",
        expression: "cheer",
        pose: "blink",
      };
    }
    return {
      reply: "ファイトです！きっとうまくいきますよ、全力で応援してます！",
      expression: "cheer",
      pose: "ganbatte",
    };
  }

  if (/何時|時間|いま/.test(text)) {
    const now = new Date();
    const hh = String(typeof clientHour === "number" ? clientHour : now.getHours()).padStart(2, "0");
    const mm = String(now.getMinutes()).padStart(2, "0");
    return {
      reply:
        character === "eye"
          ? `今は ${hh}:${mm} だよ。時間の流れって不思議だね。`
          : `今は ${hh}:${mm} ですよ！ちょっとひと息つきますか？`,
      expression: "focused",
      pose: character === "male" ? "advice" : character === "female" ? "glint" : "blink",
    };
  }

  if (/光|まほう|魔法|キラキラ/.test(text)) {
    if (character === "male") {
      return {
        reply: "よし、きみへ元気の光を届けるぞ！受け取ってくれ！",
        expression: "happy",
        pose: "sendLight",
      };
    }
    if (character === "eye") {
      return {
        reply: "瞳の奥がキラッと光ったよ。見えるかな？",
        expression: "surprised",
        pose: "blink",
      };
    }
    return {
      reply: "ふーっ♪ 小さな光の粒、きみのもとへ飛んでいけ〜！",
      expression: "blow",
      pose: "thumbsup_blow",
    };
  }

  if (/かわいい|可愛い|かっこいい|好き|ありがとう|最高/.test(text)) {
    if (character === "male") {
      return {
        reply: "おっ、そう言ってもらえると照れるな！ありがとう！",
        expression: "happy",
        pose: "ganbatte",
      };
    }
    if (character === "eye") {
      return {
        reply: "えへへ、うれしいな。もっとこっちを見ててね。",
        expression: "happy",
        pose: "blink",
      };
    }
    return {
      reply: "わぁ、ありがとうございます！なんだか心がぽかぽかします♪",
      expression: "happy",
      pose: "glint",
    };
  }

  if (/相談|聞いて|アドバイス|悩/.test(text)) {
    if (character === "male") {
      return {
        reply: "なるほど、じっくり聞かせてくれ。一緒に整理しよう。",
        expression: "focused",
        pose: "bigEar",
      };
    }
    if (character === "eye") {
      return {
        reply: "うん、ちゃんと見て聞いてるよ。ゆっくり話してごらん。",
        expression: "focused",
        pose: "blink",
      };
    }
    return {
      reply: "いつでもお話し聞きますよ！どんなことが気になっていますか？",
      expression: "focused",
      pose: "receive_light",
    };
  }

  // Time-aware general conversational responses
  const pools = {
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

  return pick(pools[character] || pools.female);
}

function parseModelJson(rawText, fallbackCharacter) {
  const cleaned = (rawText || "")
    .replace(/^```json\s*/i, "")
    .replace(/^```\s*/i, "")
    .replace(/```\s*$/i, "")
    .trim();

  try {
    const parsed = JSON.parse(cleaned);
    const reply = typeof parsed.reply === "string" && parsed.reply.trim() ? parsed.reply.trim() : null;
    if (!reply) return null;
    const expression = VALID_EXPRESSIONS.has(parsed.expression) ? parsed.expression : "happy";
    const pose = VALID_POSES.has(parsed.pose) ? parsed.pose : "none";
    return { reply, expression, pose };
  } catch {
    if (cleaned.length > 0 && cleaned.length < 240) {
      return {
        reply: cleaned,
        expression: "happy",
        pose: fallbackCharacter === "eye" ? "blink" : "none",
      };
    }
    return null;
  }
}

app.get("/api/status", (_req, res) => {
  res.json({
    ok: true,
    serverGeminiConfigured: Boolean(process.env.GEMINI_API_KEY),
  });
});

function mapWmoCodeToEffect(code) {
  if (code === 0 || code === 1) return { effect: "clear", label: "晴れ" };
  if (code === 2) return { effect: "partly_cloudy", label: "晴れ時々くもり" };
  if (code === 3) return { effect: "cloudy", label: "くもり" };
  if (code === 45 || code === 48) return { effect: "fog", label: "霧" };
  if (code === 51 || code === 53 || code === 55) return { effect: "drizzle", label: "霧雨" };
  if (code === 56 || code === 57 || code === 66 || code === 67) return { effect: "freezing_rain", label: "凍雨・みぞれ" };
  if (code === 65 || code === 82) return { effect: "heavy_rain", label: "大雨" };
  if (code === 61 || code === 63 || code === 80 || code === 81) return { effect: "rain", label: "雨" };
  if (code === 75 || code === 86) return { effect: "heavy_snow", label: "大雪" };
  if (code === 71 || code === 73 || code === 77 || code === 85) return { effect: "snow", label: "雪" };
  if (code >= 95 && code <= 99) return { effect: "thunder", label: "雷雨" };
  return { effect: "cloudy", label: "くもり" };
}

function computeWbgt(tempC, humidityPct, isDay, effect) {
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

app.get("/api/weather", async (req, res) => {
  const lat = Number(req.query.lat);
  const lon = Number(req.query.lon);
  if (!Number.isFinite(lat) || !Number.isFinite(lon) || lat < -90 || lat > 90 || lon < -180 || lon > 180) {
    return res.status(400).json({ error: "有効な緯度・経度を指定してください。" });
  }

  try {
    const baseQuery = `latitude=${lat.toFixed(4)}&longitude=${lon.toFixed(4)}&current=temperature_2m,apparent_temperature,relative_humidity_2m,weather_code,is_day&daily=sunrise,sunset&forecast_days=1&timezone=auto`;
    let response = await fetch(`https://api.open-meteo.com/v1/forecast?${baseQuery}&models=jma_seamless`, {
      signal: AbortSignal.timeout(8000),
    });
    let data = response.ok ? await response.json() : null;
    if (!data?.current || typeof data.current.temperature_2m !== "number") {
      response = await fetch(`https://api.open-meteo.com/v1/forecast?${baseQuery}`, {
        signal: AbortSignal.timeout(8000),
      });
      if (!response.ok) {
        throw new Error(`Open-Meteo HTTP ${response.status}`);
      }
      data = await response.json();
    }
    const current = data?.current || {};
    const code = typeof current.weather_code === "number" ? current.weather_code : 0;
    const mapped = mapWmoCodeToEffect(code);
    const isDay = current.is_day !== 0;
    const tempC = typeof current.temperature_2m === "number" ? Math.round(current.temperature_2m) : null;
    const apparentTempC =
      typeof current.apparent_temperature === "number" ? Math.round(current.apparent_temperature) : null;
    const humidityPct =
      typeof current.relative_humidity_2m === "number" ? Math.round(current.relative_humidity_2m) : null;
    const wbgtC = computeWbgt(current.temperature_2m, current.relative_humidity_2m, isDay, mapped.effect);
    const sunriseIso = data?.daily?.sunrise?.[0] || "";
    const sunsetIso = data?.daily?.sunset?.[0] || "";
    const sunriseMs = typeof sunriseIso === "string" && sunriseIso ? Date.parse(sunriseIso) : null;
    const sunsetMs = typeof sunsetIso === "string" && sunsetIso ? Date.parse(sunsetIso) : null;
    return res.json({
      effect: mapped.effect,
      label: mapped.label,
      weatherCode: code,
      temperatureC: tempC,
      apparentTempC,
      humidityPct,
      wbgtC,
      isDay,
      sunriseMs: Number.isFinite(sunriseMs) ? sunriseMs : null,
      sunsetMs: Number.isFinite(sunsetMs) ? sunsetMs : null,
      sunriseLabel: typeof sunriseIso === "string" && sunriseIso.includes("T") ? sunriseIso.split("T")[1].slice(0, 5) : "",
      sunsetLabel: typeof sunsetIso === "string" && sunsetIso.includes("T") ? sunsetIso.split("T")[1].slice(0, 5) : "",
      updatedAt: Date.now(),
    });
  } catch (err) {
    console.warn("Weather fetch failed:", err?.message || err);
    return res.status(502).json({ error: "天気情報の取得に失敗しました。" });
  }
});

app.post("/api/chat", async (req, res) => {
  const { message, character = "female", previousInteractionId, clientHour } = req.body || {};
  const userMessage = typeof message === "string" ? message.trim() : "";

  if (!userMessage) {
    return res.status(400).json({ error: "メッセージを入力してください。" });
  }

  const charKey = character in CHARACTER_PROFILES ? character : "female";
  const profile = CHARACTER_PROFILES[charKey];
  const headerKey = req.get("x-gemini-api-key")?.trim();
  const apiKey = headerKey || process.env.GEMINI_API_KEY || "";

  if (!apiKey) {
    const local = generateLocalReply(charKey, userMessage, clientHour);
    return res.json({
      ...local,
      source: "local",
      interactionId: null,
    });
  }

  try {
    const ai = new GoogleGenAI({ apiKey });
    const params = {
      model: "gemini-helium",
      system_instruction: profile.systemPrompt,
      input: userMessage,
      generation_config: {
        thinking_level: "low",
      },
    };
    if (typeof previousInteractionId === "string" && previousInteractionId.trim()) {
      params.previous_interaction_id = previousInteractionId.trim();
    }

    const interaction = await ai.interactions.create(params);
    const parsed = parseModelJson(interaction.output_text || "", charKey);

    if (parsed) {
      return res.json({
        ...parsed,
        source: "gemini",
        interactionId: interaction.id || null,
      });
    }

    const fallback = generateLocalReply(charKey, userMessage, clientHour);
    return res.json({
      ...fallback,
      source: "local",
      fallbackReason: "parse_error",
      errorDetail: "Gemini応答の解析に失敗しました",
      interactionId: null,
    });
  } catch (err) {
    const msg = String(err?.message || err || "API error").replace(/\s+/g, " ").slice(0, 120);
    console.warn("Gemini API fallback triggered:", msg);
    const fallback = generateLocalReply(charKey, userMessage, clientHour);
    return res.json({
      ...fallback,
      source: "local",
      fallbackReason: "api_error",
      errorDetail: msg,
      interactionId: null,
    });
  }
});

app.post("/api/ambient", async (req, res) => {
  const { character = "female", prompt = "" } = req.body || {};
  const userPrompt = typeof prompt === "string" ? prompt.trim() : "";
  if (!userPrompt) {
    return res.status(400).json({ error: "prompt is required" });
  }

  const charKey = character in CHARACTER_PROFILES ? character : "female";
  const profile = CHARACTER_PROFILES[charKey];
  const headerKey = req.get("x-gemini-api-key")?.trim();
  const apiKey = headerKey || process.env.GEMINI_API_KEY || "";

  if (!apiKey) {
    return res.status(200).json({ source: "local", reply: null });
  }

  try {
    const ai = new GoogleGenAI({ apiKey });
    const interaction = await ai.interactions.create({
      model: "gemini-helium",
      system_instruction: profile.systemPrompt,
      input: userPrompt,
      store: false,
      generation_config: {
        thinking_level: "low",
      },
    });
    const parsed = parseModelJson(interaction.output_text || "", charKey);
    if (parsed) {
      return res.json({ ...parsed, source: "gemini" });
    }
    return res.json({ source: "local", reply: null, errorDetail: "Gemini応答の解析に失敗しました" });
  } catch (err) {
    const msg = String(err?.message || err || "API error").replace(/\s+/g, " ").slice(0, 120);
    console.warn("Gemini ambient fallback:", msg);
    return res.json({ source: "local", reply: null, errorDetail: msg });
  }
});

// Serve built Vite static files
const distDir = path.join(__dirname, "dist");
app.use(express.static(distDir));
app.get("/{*splat}", (_req, res) => {
  res.sendFile(path.join(distDir, "index.html"));
});

const port = Number(process.env.PORT) || 8080;
const host = process.env.K_SERVICE ? "0.0.0.0" : "127.0.0.1";

app.listen(port, host, () => {
  console.log(`Lumina Companion server listening at http://localhost:${port}`);
});
