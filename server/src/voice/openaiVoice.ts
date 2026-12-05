import OpenAI from 'openai';
import { randomUUID } from 'node:crypto';
import { config } from '../config.js';
import { PERSONAS, type OpponentId } from '../personas.js';

export interface VoiceClient {
  available(): boolean;
  transcribe(file: File): Promise<string>;
  /** Returns an id; fetch the MP3 from GET /api/voice/audio/:id. */
  speak(text: string, opponentId: OpponentId): Promise<string>;
  getAudio(id: string): Uint8Array | undefined;
}

/**
 * Voice via OpenAI only (speech-to-text + text-to-speech). Synthesized audio is held in a
 * small in-memory cache so the phone can stream it by URL with expo-audio, without writing
 * base64 files on the device. Identical lines are synthesized once.
 */
export function createOpenAIVoiceClient(): VoiceClient {
  let client: OpenAI | null = null;
  const getClient = () =>
    (client ??= new OpenAI({ apiKey: config.openai.apiKey, baseURL: config.openai.baseURL, timeout: 60_000, maxRetries: 1 }));

  const audio = new Map<string, { at: number; bytes: Uint8Array }>();
  const byText = new Map<string, string>();
  const TTL = 15 * 60_000;
  const MAX = 60;

  const prune = () => {
    const now = Date.now();
    for (const [id, v] of audio) if (now - v.at > TTL) audio.delete(id);
    while (audio.size > MAX) audio.delete(audio.keys().next().value!);
    for (const [k, id] of byText) if (!audio.has(id)) byText.delete(k);
  };

  return {
    available: () => Boolean(config.openai.apiKey),

    async transcribe(file: File) {
      const models = [config.openai.transcribeModel, config.openai.transcribeFallbackModel].filter(Boolean);
      let lastErr: unknown;
      for (const model of models) {
        try {
          const res = await getClient().audio.transcriptions.create({ file, model });
          return (res as { text?: string }).text?.trim() ?? '';
        } catch (err) {
          lastErr = err;
          const status = (err as { status?: number }).status;
          // Only fall back for "model not available" style errors.
          if (status !== 400 && status !== 404) throw err;
        }
      }
      throw lastErr;
    },

    async speak(text: string, opponentId: OpponentId) {
      prune();
      const persona = PERSONAS[opponentId];
      const key = `${opponentId}:${text}`;
      const existing = byText.get(key);
      if (existing && audio.has(existing)) return existing;

      const res = await getClient().audio.speech.create({
        model: config.openai.ttsModel,
        voice: persona.voice,
        input: text.replace(/\[\d+\]/g, ''),
        instructions: persona.voiceInstructions,
        response_format: 'mp3',
      } as never);
      const bytes = new Uint8Array(await res.arrayBuffer());
      const id = randomUUID();
      audio.set(id, { at: Date.now(), bytes });
      byText.set(key, id);
      return id;
    },

    getAudio(id: string) {
      return audio.get(id)?.bytes;
    },
  };
}
