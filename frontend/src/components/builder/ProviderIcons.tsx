/**
 * Inline SVG icons for AI model providers.
 * Each renders at the given size (default 14px) with appropriate brand colors.
 */
import type React from "react";

const defaultSize = 14;

interface IconProps {
  size?: number;
  className?: string;
}

/** OpenAI — simplified "sparkle" mark */
function OpenAI({ size = defaultSize, className }: IconProps) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" className={className}>
      <path
        d="M22.28 9.37a6.47 6.47 0 0 0-.56-5.32A6.55 6.55 0 0 0 14.66.48a6.47 6.47 0 0 0-4.88-2.19 6.55 6.55 0 0 0-6.24 4.52 6.47 6.47 0 0 0-4.33 3.14 6.55 6.55 0 0 0 .8 7.68 6.47 6.47 0 0 0 .56 5.32 6.55 6.55 0 0 0 7.06 3.57 6.47 6.47 0 0 0 4.88 2.19 6.55 6.55 0 0 0 6.24-4.52 6.47 6.47 0 0 0 4.33-3.14 6.55 6.55 0 0 0-.8-7.68Z"
        fill="currentColor"
        opacity="0"
      />
      <path
        d="M10.44 20.24a4.86 4.86 0 0 1-3.12-1.13l.14-.08 5.18-2.99a.84.84 0 0 0 .43-.74v-7.3l2.19 1.26a.08.08 0 0 1 .04.06v6.05a4.89 4.89 0 0 1-4.86 4.87ZM4.1 16.87a4.86 4.86 0 0 1-.58-3.28l.14.08 5.18 2.99a.85.85 0 0 0 .85 0l6.32-3.65v2.53a.08.08 0 0 1-.03.07l-5.24 3.02a4.89 4.89 0 0 1-6.64-1.76ZM3.07 8.15a4.86 4.86 0 0 1 2.54-2.14v6.16a.84.84 0 0 0 .42.73l6.32 3.65-2.18 1.26a.08.08 0 0 1-.08 0L4.85 14.8a4.89 4.89 0 0 1-1.78-6.65Zm14.96 3.48-6.32-3.65 2.18-1.27a.08.08 0 0 1 .08 0l5.24 3.02a4.88 4.88 0 0 1-.75 8.8v-6.16a.85.85 0 0 0-.43-.74ZM20.2 8.4l-.14-.09-5.18-2.99a.85.85 0 0 0-.85 0L7.71 9v-2.54a.08.08 0 0 1 .03-.07l5.24-3.02A4.88 4.88 0 0 1 20.2 8.4ZM6.83 12.87l-2.19-1.26a.08.08 0 0 1-.04-.07V5.5A4.88 4.88 0 0 1 12.6 2.6l-.14.08-5.18 2.99a.84.84 0 0 0-.43.74l-.01 6.46Zm1.19-2.27 2.82-1.63 2.82 1.63v3.25l-2.82 1.63-2.82-1.63V10.6Z"
        fill="currentColor"
      />
    </svg>
  );
}

/** Google — four-color G simplified to a single-color circle-G */
function Google({ size = defaultSize, className }: IconProps) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" className={className}>
      <path
        d="M12.24 10.285V14.4h6.806c-.275 1.765-2.056 5.174-6.806 5.174-4.095 0-7.439-3.389-7.439-7.574s3.345-7.574 7.439-7.574c2.33 0 3.891.989 4.785 1.849l3.254-3.138C18.189 1.186 15.479 0 12.24 0c-6.635 0-12 5.365-12 12s5.365 12 12 12c6.926 0 11.52-4.869 11.52-11.726 0-.788-.085-1.39-.189-1.989H12.24Z"
        fill="currentColor"
      />
    </svg>
  );
}

/** Deepgram — sound wave mark */
function Deepgram({ size = defaultSize, className }: IconProps) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" className={className}>
      <rect x="1" y="9" width="3" height="6" rx="1.5" fill="currentColor" />
      <rect x="6" y="5" width="3" height="14" rx="1.5" fill="currentColor" />
      <rect x="11" y="2" width="3" height="20" rx="1.5" fill="currentColor" />
      <rect x="16" y="7" width="3" height="10" rx="1.5" fill="currentColor" />
      <rect x="21" y="9" width="3" height="6" rx="1.5" fill="currentColor" opacity="0.6" />
    </svg>
  );
}

/** Cartesia — stylized "C" compass */
function Cartesia({ size = defaultSize, className }: IconProps) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" className={className}>
      <circle cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="2.5" fill="none" />
      <path d="M12 5l2 4.5L12 12l-2-2.5z" fill="currentColor" />
      <path d="M12 19l-2-4.5L12 12l2 2.5z" fill="currentColor" opacity="0.6" />
      <path d="M5 12l4.5-2L12 12l-2.5 2z" fill="currentColor" opacity="0.8" />
      <path d="M19 12l-4.5 2L12 12l2.5-2z" fill="currentColor" opacity="0.4" />
    </svg>
  );
}

/** ElevenLabs — "XI" mark */
function ElevenLabs({ size = defaultSize, className }: IconProps) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" className={className}>
      <rect x="8" y="3" width="3" height="18" rx="1.5" fill="currentColor" />
      <rect x="14" y="3" width="3" height="18" rx="1.5" fill="currentColor" />
    </svg>
  );
}

/** AssemblyAI — "A" block mark */
function AssemblyAI({ size = defaultSize, className }: IconProps) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" className={className}>
      <path d="M12 3L3 21h4.5l1.5-3h5l1.5 3H21L12 3Zm0 7l2 4h-4l2-4Z" fill="currentColor" />
    </svg>
  );
}

/** Rime — snowflake-like mark */
function Rime({ size = defaultSize, className }: IconProps) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" className={className}>
      <path d="M12 2v20M2 12h20M5.64 5.64l12.73 12.73M18.36 5.64L5.64 18.36" stroke="currentColor" strokeWidth="2" strokeLinecap="round" />
      <circle cx="12" cy="12" r="3" fill="currentColor" />
    </svg>
  );
}

/** Inworld — globe/avatar mark */
function Inworld({ size = defaultSize, className }: IconProps) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" className={className}>
      <circle cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="2" fill="none" />
      <ellipse cx="12" cy="12" rx="4" ry="10" stroke="currentColor" strokeWidth="1.5" fill="none" />
      <line x1="2" y1="12" x2="22" y2="12" stroke="currentColor" strokeWidth="1.5" />
    </svg>
  );
}

/** DeepSeek — stylized whale/search mark */
function DeepSeek({ size = defaultSize, className }: IconProps) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" className={className}>
      <circle cx="10" cy="10" r="7" stroke="currentColor" strokeWidth="2.5" fill="none" />
      <line x1="15.5" y1="15.5" x2="21" y2="21" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" />
      <circle cx="10" cy="10" r="3" fill="currentColor" opacity="0.4" />
    </svg>
  );
}

/** MoonShot AI (Kimi) — crescent moon */
function MoonshotAI({ size = defaultSize, className }: IconProps) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" className={className}>
      <path
        d="M21 12.79A9 9 0 1 1 11.21 3 7 7 0 0 0 21 12.79Z"
        fill="currentColor"
      />
    </svg>
  );
}

/** Fallback — generic circle with first letter */
function Fallback({ size = defaultSize, className, letter }: IconProps & { letter: string }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" className={className}>
      <circle cx="12" cy="12" r="10" fill="currentColor" opacity="0.2" />
      <text x="12" y="16" textAnchor="middle" fontSize="12" fontWeight="bold" fill="currentColor">
        {letter}
      </text>
    </svg>
  );
}

// --- Registry ---

const icons: Record<string, (props: IconProps) => React.ReactNode> = {
  openai: OpenAI,
  google: Google,
  deepgram: Deepgram,
  cartesia: Cartesia,
  elevenlabs: ElevenLabs,
  assemblyai: AssemblyAI,
  rime: Rime,
  inworld: Inworld,
  deepseek: DeepSeek,
  moonshotai: MoonshotAI,
};

const providerColors: Record<string, string> = {
  openai: "text-emerald-400",
  google: "text-blue-400",
  deepgram: "text-green-400",
  cartesia: "text-purple-400",
  elevenlabs: "text-yellow-400",
  assemblyai: "text-sky-400",
  rime: "text-cyan-400",
  inworld: "text-teal-400",
  deepseek: "text-blue-300",
  moonshotai: "text-amber-400",
};

export function ProviderIcon({
  provider,
  size = defaultSize,
  className,
}: {
  provider: string;
  size?: number;
  className?: string;
}) {
  const key = provider.toLowerCase();
  const Icon = icons[key];
  const color = providerColors[key] || "text-slate-400";
  const cls = className ? `${color} ${className}` : color;

  if (Icon) return <Icon size={size} className={cls} />;
  return <Fallback size={size} className={cls} letter={provider.charAt(0).toUpperCase()} />;
}

/** Get color class for a provider */
export function getProviderColor(provider: string): string {
  return providerColors[provider.toLowerCase()] || "text-slate-400";
}
