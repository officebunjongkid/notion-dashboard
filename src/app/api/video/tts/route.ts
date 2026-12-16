import { NextRequest, NextResponse } from "next/server";
import { EdgeTTS } from "@andresaya/edge-tts";
import { requireApiUser } from "@/lib/api-auth";
import { canAccessVideoStudio } from "@/lib/rbac";
import {
  applyThaiPronunciationMap,
  parseCustomPronunciationText,
} from "@/lib/video/pronunciation";
import {
  PAXA_VOICE_OPTIONS,
  VIDEO_VOICE_OPTIONS,
  type TtsProvider,
  type WordTimingCue,
} from "@/types/video";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
export const maxDuration = 30;

const ALLOWED_EDGE_VOICE_IDS = new Set<string>(
  VIDEO_VOICE_OPTIONS.map((v) => v.id)
);

interface CachedTtsEntry {
  audioBase64: string;
  mimeType: string;
  provider: TtsProvider;
  voice: string;
  rate: string;
  pitch: string;
  durationSec: number;
  wordBoundaries: WordTimingCue[];
  expiresAt: number;
}

const TTS_CACHE = new Map<string, CachedTtsEntry>();
const TTS_CACHE_TTL_MS = 30 * 60 * 1000;
const TTS_CACHE_MAX = 80;

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

function isRateLimitOrTransient(err: unknown): boolean {
  const msg = err instanceof Error ? err.message : String(err);
  return (
    msg.includes("429") ||
    msg.includes("503") ||
    msg.includes("502") ||
    msg.includes("ECONNRESET") ||
    msg.includes("timed out")
  );
}

interface TtsRequestBody {
  text?: string;
  voice?: string;
  ratePercent?: number;
  pitchHz?: number;
  provider?: TtsProvider;
  clientPaxaApiKey?: string;
  customPronunciationRules?: string;
}

function clamp(val: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, val));
}

function formatRate(val: unknown): string {
  const n = Number(val);
  const rounded = Number.isFinite(n) ? Math.round(clamp(n, -50, 80)) : 0;
  return rounded >= 0 ? `+${rounded}%` : `${rounded}%`;
}

function formatPitch(val: unknown): string {
  const n = Number(val);
  const rounded = Number.isFinite(n) ? Math.round(clamp(n, -30, 30)) : 0;
  return rounded >= 0 ? `+${rounded}Hz` : `${rounded}Hz`;
}

function saveCache(key: string, entry: CachedTtsEntry) {
  if (TTS_CACHE.size >= TTS_CACHE_MAX) {
    const oldestKey = TTS_CACHE.keys().next().value;
    if (oldestKey) TTS_CACHE.delete(oldestKey);
  }
  TTS_CACHE.set(key, entry);
}

async function synthesizeWithPaxa(params: {
  text: string;
  voice: string;
  ratePercent: number;
  apiKey: string;
}): Promise<NextResponse> {
  const { text, ratePercent, apiKey } = params;
  const cleanVoice = /^[a-zA-Z0-9_-]{2,64}$/.test(params.voice)
    ? params.voice
    : "nomyen";
  const speed = Math.round(clamp(1 + ratePercent / 100, 0.5, 1.5) * 100) / 100;

  const cacheKey = `paxa|${cleanVoice}|${speed}|${text}`;
  const cached = TTS_CACHE.get(cacheKey);
  if (cached && cached.expiresAt > Date.now()) {
    return NextResponse.json({
      audioBase64: cached.audioBase64,
      mimeType: cached.mimeType,
      provider: "paxa",
      voice: cached.voice,
      rate: cached.rate,
      pitch: cached.pitch,
      durationSec: cached.durationSec,
      wordBoundaries: cached.wordBoundaries,
      cached: true,
    });
  }

  const endpoint =
    process.env.PAXA_API_URL?.trim() ||
    "https://api.paxalabs.com/v1/audio/speech";
  const model = process.env.PAXA_TTS_MODEL?.trim() || "paxa-tts-flash-v2";

  const retryDelays = [1000, 2200];
  let lastStatus = 500;
  let lastErrorText = "";

  for (let attempt = 0; attempt <= retryDelays.length; attempt++) {
    const res = await fetch(endpoint, {
      method: "POST",
      headers: {
        Authorization: `Bearer ${apiKey}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        model,
        input: text,
        voice: cleanVoice,
        speed,
        response_format: "mp3",
      }),
    });

    if (res.ok) {
      const buf = Buffer.from(await res.arrayBuffer());
      if (buf.length < 100) {
        return NextResponse.json(
          { error: "Paxa Labs ไม่ได้คืนไฟล์เสียงกลับมา" },
          { status: 502 }
        );
      }
      const audioBase64 = buf.toString("base64");
      // Fallback estimate; client decodes exact duration via Web Audio API
      const durationSec = Math.max(
        0.8,
        Math.round((buf.length / 16_000) * 100) / 100
      );
      const entry: CachedTtsEntry = {
        audioBase64,
        mimeType: "audio/mpeg",
        provider: "paxa",
        voice: cleanVoice,
        rate: `${speed}x`,
        pitch: "0Hz",
        durationSec,
        wordBoundaries: [],
        expiresAt: Date.now() + TTS_CACHE_TTL_MS,
      };
      saveCache(cacheKey, entry);

      return NextResponse.json({
        audioBase64,
        mimeType: "audio/mpeg",
        provider: "paxa",
        voice: cleanVoice,
        rate: `${speed}x`,
        pitch: "0Hz",
        durationSec,
        wordBoundaries: [],
      });
    }

    lastStatus = res.status;
    lastErrorText = await res.text().catch(() => "");

    if (
      attempt < retryDelays.length &&
      (res.status === 429 || res.status === 502 || res.status === 503)
    ) {
      await sleep(retryDelays[attempt]);
      continue;
    }
    break;
  }

  if (lastStatus === 401) {
    return NextResponse.json(
      { error: "Paxa API Key ไม่ถูกต้อง กรุณาตรวจสอบ Key จาก paxalabs.com" },
      { status: 401 }
    );
  }
  if (lastStatus === 402 || lastStatus === 403) {
    return NextResponse.json(
      { error: "เครดิต Paxa Labs ไม่พอหรือไม่มีสิทธิ์ใช้งานโมเดลนี้" },
      { status: lastStatus }
    );
  }
  if (lastStatus === 429) {
    return NextResponse.json(
      { error: "Paxa Labs จำกัดความถี่ชั่วคราว (429) — รอสักครู่แล้วกดพากย์ต่อได้" },
      { status: 429 }
    );
  }

  return NextResponse.json(
    {
      error: `Paxa Labs Error (${lastStatus}): ${lastErrorText.slice(0, 160) || "สร้างเสียงไม่สำเร็จ"}`,
    },
    { status: 502 }
  );
}

export async function GET() {
  const auth = await requireApiUser(
    canAccessVideoStudio,
    "Forbidden: Video Studio จำกัดเฉพาะผู้มีสิทธิ์"
  );
  if (auth.response) return auth.response;

  return NextResponse.json({
    voices: VIDEO_VOICE_OPTIONS,
    paxaVoices: PAXA_VOICE_OPTIONS,
    hasPaxaServerKey: Boolean(process.env.PAXA_API_KEY?.trim()),
  });
}

export async function POST(request: NextRequest) {
  const auth = await requireApiUser(
    canAccessVideoStudio,
    "Forbidden: Video Studio จำกัดเฉพาะผู้มีสิทธิ์"
  );
  if (auth.response) return auth.response;

  try {
    const body = (await request.json()) as TtsRequestBody;
    const text = typeof body.text === "string" ? body.text.trim() : "";

    if (!text) {
      return NextResponse.json(
        { error: "กรุณากรอกบทพากย์ก่อนสร้างเสียง" },
        { status: 400 }
      );
    }

    if (text.length > 2500) {
      return NextResponse.json(
        { error: "บทพากย์ยาวเกิน 2,500 ตัวอักษรต่อซีน กรุณาแบ่งเป็นหลายซีน" },
        { status: 400 }
      );
    }

    const provider: TtsProvider = body.provider === "paxa" ? "paxa" : "edge";
    const customEntries =
      typeof body.customPronunciationRules === "string"
        ? parseCustomPronunciationText(body.customPronunciationRules)
        : [];
    const hasThaiChars = /[\u0E00-\u0E7F]/.test(text);

    if (provider === "paxa") {
      const apiKey =
        process.env.PAXA_API_KEY?.trim() ||
        (typeof body.clientPaxaApiKey === "string"
          ? body.clientPaxaApiKey.trim()
          : "");
      if (!apiKey) {
        return NextResponse.json(
          {
            error:
              "ยังไม่ได้ใส่ Paxa API Key — กรอก Key ในแท็บพากย์ หรือตั้งค่า PAXA_API_KEY ใน .env.local",
          },
          { status: 400 }
        );
      }
      const spokenText = hasThaiChars
        ? applyThaiPronunciationMap(text, customEntries)
        : text;
      return await synthesizeWithPaxa({
        text: spokenText,
        voice: typeof body.voice === "string" ? body.voice.trim() : "nomyen",
        ratePercent: Number(body.ratePercent) || 0,
        apiKey,
      });
    }

    // Edge TTS (Free fallback)
    const voice =
      typeof body.voice === "string" && ALLOWED_EDGE_VOICE_IDS.has(body.voice)
        ? body.voice
        : "th-TH-PremwadeeNeural";

    if (hasThaiChars && voice.startsWith("en-")) {
      return NextResponse.json(
        {
          error:
            "เสียงภาษาอังกฤษ (EN) ไม่สามารถอ่านข้อความภาษาไทยได้ กรุณาเลือกเสียงไทย (Premwadee / Niwat)",
        },
        { status: 400 }
      );
    }

    const spokenText = voice.startsWith("th-")
      ? applyThaiPronunciationMap(text, customEntries)
      : text;

    const rate = formatRate(body.ratePercent);
    const pitch = formatPitch(body.pitchHz);

    const cacheKey = `edge|${voice}|${rate}|${pitch}|${spokenText}`;
    const cached = TTS_CACHE.get(cacheKey);
    if (cached && cached.expiresAt > Date.now()) {
      return NextResponse.json({
        audioBase64: cached.audioBase64,
        mimeType: cached.mimeType,
        provider: "edge",
        voice: cached.voice,
        rate: cached.rate,
        pitch: cached.pitch,
        durationSec: cached.durationSec,
        wordBoundaries: cached.wordBoundaries,
        cached: true,
      });
    }

    let result: Awaited<ReturnType<EdgeTTS["generate"]>> | null = null;
    let lastError: unknown = null;
    const retryDelays = [1200, 2600, 4800];

    for (let attempt = 0; attempt <= retryDelays.length; attempt++) {
      try {
        const tts = new EdgeTTS({ timeout: 20_000 });
        result = await tts.generate(spokenText, voice, {
          rate,
          pitch,
          outputFormat: "audio-24khz-96kbitrate-mono-mp3",
        });
        break;
      } catch (err) {
        lastError = err;
        if (attempt < retryDelays.length && isRateLimitOrTransient(err)) {
          const jitter = Math.floor(Math.random() * 450);
          await sleep(retryDelays[attempt] + jitter);
          continue;
        }
        throw err;
      }
    }

    if (!result) {
      throw lastError instanceof Error
        ? lastError
        : new Error("Edge TTS synthesis failed");
    }

    const wordBoundaries: WordTimingCue[] = (result.wordBoundaries ?? []).map(
      (wb) => ({
        text: wb.text,
        offsetSec: Math.round((wb.offset / 10_000_000) * 1000) / 1000,
        durationSec: Math.round((wb.duration / 10_000_000) * 1000) / 1000,
      })
    );

    const audioBase64 = Buffer.from(result.audio).toString("base64");
    const lastBoundary = wordBoundaries[wordBoundaries.length - 1];
    const boundaryEnd = lastBoundary
      ? lastBoundary.offsetSec + lastBoundary.durationSec
      : 0;
    const durationSec = Math.max(
      0.5,
      Math.round(Math.max(result.duration || 0, boundaryEnd) * 100) / 100
    );

    saveCache(cacheKey, {
      audioBase64,
      mimeType: "audio/mpeg",
      provider: "edge",
      voice,
      rate,
      pitch,
      durationSec,
      wordBoundaries,
      expiresAt: Date.now() + TTS_CACHE_TTL_MS,
    });

    return NextResponse.json({
      audioBase64,
      mimeType: "audio/mpeg",
      provider: "edge",
      voice,
      rate,
      pitch,
      durationSec,
      wordBoundaries,
    });
  } catch (error) {
    const rawMsg =
      error instanceof Error ? error.message : "TTS synthesis failed";
    if (rawMsg.includes("429")) {
      return NextResponse.json(
        {
          error:
            "Edge TTS จำกัดความถี่ชั่วคราว (429) — รอประมาณ 5–10 วินาทีแล้วกดพากย์ต่อ (ช็อตที่พากย์ไปแล้วจะไม่ถูกสร้างซ้ำ)",
        },
        { status: 429 }
      );
    }
    const friendly =
      rawMsg.includes("returned no audio") || rawMsg.includes("NO_AUDIO")
        ? "ไม่สามารถสร้างเสียงได้ กรุณาตรวจสอบว่าภาษาในบทพากย์ตรงกับเสียงที่เลือก"
        : rawMsg;
    return NextResponse.json({ error: friendly }, { status: 500 });
  }
}
