/**
 * Static catalog of supported LiveKit inference gateway models and voices.
 * Extracted from livekit-agents SDK v1.4 (livekit.agents.inference.{stt,llm,tts}).
 */

export interface ModelOption {
  value: string; // "provider/model"
  label: string;
  provider: string;
}

export interface VoiceOption {
  value: string;
  label: string;
  description: string;
  provider: string;
  model: string; // default model for this voice's provider
}

// --- STT Models ---

export const STT_MODELS: ModelOption[] = [
  // Deepgram
  { value: "deepgram/nova-3", label: "Nova 3", provider: "deepgram" },
  { value: "deepgram/nova-3-medical", label: "Nova 3 Medical", provider: "deepgram" },
  { value: "deepgram/nova-2", label: "Nova 2", provider: "deepgram" },
  { value: "deepgram/nova-2-medical", label: "Nova 2 Medical", provider: "deepgram" },
  { value: "deepgram/nova-2-conversationalai", label: "Nova 2 Conversational AI", provider: "deepgram" },
  { value: "deepgram/nova-2-phonecall", label: "Nova 2 Phone Call", provider: "deepgram" },
  { value: "deepgram/flux-general", label: "Flux General", provider: "deepgram" },
  { value: "deepgram/flux-general-en", label: "Flux General (EN)", provider: "deepgram" },
  // Cartesia
  { value: "cartesia/ink-whisper", label: "Ink Whisper", provider: "cartesia" },
  // AssemblyAI
  { value: "assemblyai/universal-streaming", label: "Universal Streaming", provider: "assemblyai" },
  { value: "assemblyai/universal-streaming-multilingual", label: "Universal Streaming Multilingual", provider: "assemblyai" },
  // ElevenLabs
  { value: "elevenlabs/scribe_v2_realtime", label: "Scribe v2 Realtime", provider: "elevenlabs" },
];

export const STT_LANGUAGES = [
  { value: "en", label: "English" },
  { value: "multi", label: "Multilingual" },
  { value: "de", label: "German" },
  { value: "es", label: "Spanish" },
  { value: "fr", label: "French" },
  { value: "ja", label: "Japanese" },
  { value: "pt", label: "Portuguese" },
  { value: "zh", label: "Chinese" },
  { value: "hi", label: "Hindi" },
];

// --- LLM Models ---

export const LLM_MODELS: ModelOption[] = [
  // OpenAI
  { value: "openai/gpt-4.1-nano", label: "GPT-4.1 Nano", provider: "openai" },
  { value: "openai/gpt-4.1-mini", label: "GPT-4.1 Mini", provider: "openai" },
  { value: "openai/gpt-4.1", label: "GPT-4.1", provider: "openai" },
  { value: "openai/gpt-4o-mini", label: "GPT-4o Mini", provider: "openai" },
  { value: "openai/gpt-4o", label: "GPT-4o", provider: "openai" },
  { value: "openai/gpt-5-nano", label: "GPT-5 Nano", provider: "openai" },
  { value: "openai/gpt-5-mini", label: "GPT-5 Mini", provider: "openai" },
  { value: "openai/gpt-5", label: "GPT-5", provider: "openai" },
  { value: "openai/gpt-5.1", label: "GPT-5.1", provider: "openai" },
  { value: "openai/gpt-5.2", label: "GPT-5.2", provider: "openai" },
  { value: "openai/gpt-oss-120b", label: "GPT OSS 120B", provider: "openai" },
  // Google
  { value: "google/gemini-2.0-flash-lite", label: "Gemini 2.0 Flash Lite", provider: "google" },
  { value: "google/gemini-2.0-flash", label: "Gemini 2.0 Flash", provider: "google" },
  { value: "google/gemini-2.5-flash-lite", label: "Gemini 2.5 Flash Lite", provider: "google" },
  { value: "google/gemini-2.5-flash", label: "Gemini 2.5 Flash", provider: "google" },
  { value: "google/gemini-2.5-pro", label: "Gemini 2.5 Pro", provider: "google" },
  { value: "google/gemini-3-flash", label: "Gemini 3 Flash", provider: "google" },
  { value: "google/gemini-3-pro", label: "Gemini 3 Pro", provider: "google" },
  // MoonShot AI
  { value: "moonshotai/kimi-k2-instruct", label: "Kimi K2 Instruct", provider: "moonshotai" },
  // DeepSeek
  { value: "deepseek/deepseek-v3", label: "DeepSeek V3", provider: "deepseek" },
  { value: "deepseek/deepseek-v3.2", label: "DeepSeek V3.2", provider: "deepseek" },
];

// --- TTS Models ---

export const TTS_MODELS: ModelOption[] = [
  // Cartesia
  { value: "cartesia/sonic-3", label: "Sonic 3", provider: "cartesia" },
  { value: "cartesia/sonic-2", label: "Sonic 2", provider: "cartesia" },
  { value: "cartesia/sonic-turbo", label: "Sonic Turbo", provider: "cartesia" },
  { value: "cartesia/sonic", label: "Sonic", provider: "cartesia" },
  // Deepgram
  { value: "deepgram/aura-2", label: "Aura 2", provider: "deepgram" },
  { value: "deepgram/aura", label: "Aura", provider: "deepgram" },
  // ElevenLabs
  { value: "elevenlabs/eleven_flash_v2_5", label: "Flash v2.5", provider: "elevenlabs" },
  { value: "elevenlabs/eleven_flash_v2", label: "Flash v2", provider: "elevenlabs" },
  { value: "elevenlabs/eleven_turbo_v2_5", label: "Turbo v2.5", provider: "elevenlabs" },
  { value: "elevenlabs/eleven_turbo_v2", label: "Turbo v2", provider: "elevenlabs" },
  { value: "elevenlabs/eleven_multilingual_v2", label: "Multilingual v2", provider: "elevenlabs" },
  // Rime
  { value: "rime/arcana", label: "Arcana", provider: "rime" },
  { value: "rime/mistv2", label: "Mist v2", provider: "rime" },
  // Inworld
  { value: "inworld/inworld-tts-1.5-max", label: "TTS 1.5 Max", provider: "inworld" },
  { value: "inworld/inworld-tts-1.5-mini", label: "TTS 1.5 Mini", provider: "inworld" },
  { value: "inworld/inworld-tts-1-max", label: "TTS 1 Max", provider: "inworld" },
  { value: "inworld/inworld-tts-1", label: "TTS 1", provider: "inworld" },
];

// --- Suggested Voices ---

export const SUGGESTED_VOICES: VoiceOption[] = [
  // Cartesia
  { value: "a167e0f3-df7e-4d52-a9c3-f949145efdab", label: "Blake", description: "Energetic American male", provider: "cartesia", model: "sonic-3" },
  { value: "9626c31c-f6e5-4e48-9e77-5a1e3e0e9c9c", label: "Jacqueline", description: "Confident American female", provider: "cartesia", model: "sonic-3" },
  { value: "5c5ad5e7-1020-476b-8b91-fdcbe9cc313c", label: "Daniela", description: "Calm Mexican female", provider: "cartesia", model: "sonic-3" },
  { value: "f31cc6a7-2f9f-4f1c-b72c-39e3483fb1e0", label: "Robyn", description: "Neutral Australian female", provider: "cartesia", model: "sonic-3" },
  // Deepgram
  { value: "apollo", label: "Apollo", description: "Casual male", provider: "deepgram", model: "aura-2" },
  { value: "athena", label: "Athena", description: "Professional female", provider: "deepgram", model: "aura-2" },
  { value: "odysseus", label: "Odysseus", description: "Calm professional male", provider: "deepgram", model: "aura-2" },
  { value: "theia", label: "Theia", description: "Expressive female", provider: "deepgram", model: "aura-2" },
  // ElevenLabs
  { value: "Xb7hH8MSUJpSbSDYk0k2", label: "Alice", description: "Friendly British woman", provider: "elevenlabs", model: "eleven_flash_v2_5" },
  { value: "iP95p4xoKVk53GoZ742B", label: "Chris", description: "Natural American male", provider: "elevenlabs", model: "eleven_flash_v2_5" },
  { value: "cgSgspJ2msm6clMCkdW9", label: "Jessica", description: "Playful American female", provider: "elevenlabs", model: "eleven_flash_v2_5" },
  { value: "cjVigY5qzO86Huf0OWal", label: "Eric", description: "Smooth Mexican male", provider: "elevenlabs", model: "eleven_flash_v2_5" },
  // Rime
  { value: "astra", label: "Astra", description: "Upbeat American female", provider: "rime", model: "arcana" },
  { value: "celeste", label: "Celeste", description: "Chill Gen-Z female", provider: "rime", model: "arcana" },
  { value: "luna", label: "Luna", description: "Excitable American female", provider: "rime", model: "arcana" },
  { value: "ursa", label: "Ursa", description: "Young American male", provider: "rime", model: "arcana" },
  // Inworld
  { value: "Ashley", label: "Ashley", description: "Warm American female", provider: "inworld", model: "inworld-tts-1.5-max" },
  { value: "Diego", label: "Diego", description: "Gentle Mexican male", provider: "inworld", model: "inworld-tts-1.5-max" },
  { value: "Edward", label: "Edward", description: "Emphatic American male", provider: "inworld", model: "inworld-tts-1.5-max" },
  { value: "Olivia", label: "Olivia", description: "Upbeat British female", provider: "inworld", model: "inworld-tts-1.5-max" },
];

// --- Helpers ---

/** Get unique providers from a model list */
export function getProviders(models: ModelOption[]): string[] {
  return [...new Set(models.map((m) => m.provider))];
}

/** Get models filtered by provider */
export function getModelsForProvider(models: ModelOption[], provider: string): ModelOption[] {
  return models.filter((m) => m.provider === provider);
}

/** Get voices filtered by TTS provider */
export function getVoicesForProvider(provider: string): VoiceOption[] {
  return SUGGESTED_VOICES.filter((v) => v.provider === provider);
}

/** Split "provider/model" into { provider, model } */
export function splitModelValue(value: string): { provider: string; model: string } {
  const idx = value.indexOf("/");
  if (idx === -1) return { provider: "", model: value };
  return { provider: value.slice(0, idx), model: value.slice(idx + 1) };
}

/** Combine provider + model into "provider/model" */
export function combineModelValue(provider: string, model: string): string {
  if (!provider || !model) return "";
  return `${provider}/${model}`;
}

/** Group models by provider for display */
export function groupByProvider(models: ModelOption[]): Record<string, ModelOption[]> {
  const groups: Record<string, ModelOption[]> = {};
  for (const m of models) {
    if (!groups[m.provider]) groups[m.provider] = [];
    groups[m.provider].push(m);
  }
  return groups;
}
