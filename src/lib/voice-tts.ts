import { transliterateToLatin } from "@/lib/voice-parser";

export type VoiceTtsLang = "hi-IN" | "en-IN" | "te-IN";

let _speaking = false;
let _activeTimer: ReturnType<typeof setTimeout> | null = null;
let _activeResolve: (() => void) | null = null;
let _activeAudio: HTMLAudioElement | null = null;
let _activeFetchAbort: AbortController | null = null;
let _speechGen = 0;

const _neuralAudioCache = new Map<string, string>();
const _inflightPrefetch = new Map<string, Promise<string | null>>();
const MAX_CLIENT_AUDIO_CACHE = 80;

function shortLangCode(lang: VoiceTtsLang): "te" | "hi" | "en" {
  if (lang === "te-IN") return "te";
  if (lang === "hi-IN") return "hi";
  return "en";
}

function getVoice(lang: VoiceTtsLang): SpeechSynthesisVoice | null {
  if (typeof window === "undefined" || !("speechSynthesis" in window)) return null;
  const voices = speechSynthesis.getVoices();
  const base = lang.split("-")[0].toLowerCase();
  return (
    voices.find((v) => v.lang.toLowerCase() === lang.toLowerCase()) ??
    voices.find((v) => v.lang.toLowerCase().startsWith(base)) ??
    null
  );
}

function cacheAudioUrl(key: string, url: string) {
  if (_neuralAudioCache.size >= MAX_CLIENT_AUDIO_CACHE) {
    const oldest = _neuralAudioCache.keys().next().value;
    if (oldest) {
      const oldUrl = _neuralAudioCache.get(oldest);
      if (oldUrl) URL.revokeObjectURL(oldUrl);
      _neuralAudioCache.delete(oldest);
    }
  }
  _neuralAudioCache.set(key, url);
}

function clearActiveAudio() {
  if (_activeFetchAbort) {
    _activeFetchAbort.abort();
    _activeFetchAbort = null;
  }
  if (_activeAudio) {
    try {
      _activeAudio.onended = null;
      _activeAudio.onerror = null;
      _activeAudio.pause();
      _activeAudio.currentTime = 0;
    } catch {
      // ignore cleanup errors
    }
    _activeAudio = null;
  }
}

function clearActiveSpeech() {
  _speechGen += 1;
  clearActiveAudio();
  if (_activeTimer != null) {
    clearTimeout(_activeTimer);
    _activeTimer = null;
  }
  _speaking = false;
  if (_activeResolve) {
    const res = _activeResolve;
    _activeResolve = null;
    res();
  }
}

async function fetchNeuralAudioUrl(
  text: string,
  lang: VoiceTtsLang,
  signal?: AbortSignal,
): Promise<string | null> {
  const key = `${lang}:::${text}`;
  const existing = _neuralAudioCache.get(key);
  if (existing) return existing;

  const inflight = _inflightPrefetch.get(key);
  if (inflight) return inflight;

  const task = (async () => {
    try {
      const timeoutSig = typeof AbortSignal !== "undefined" && "timeout" in AbortSignal
        ? AbortSignal.timeout(4200)
        : undefined;
      const combinedSig = signal && timeoutSig && "any" in AbortSignal
        ? AbortSignal.any([signal, timeoutSig])
        : signal ?? timeoutSig;

      const res = await fetch("/api/tts", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ text, lang: shortLangCode(lang) }),
        signal: combinedSig,
      });
      if (!res.ok) return null;
      const blob = await res.blob();
      if (!blob || blob.size === 0) return null;
      const url = URL.createObjectURL(blob);
      cacheAudioUrl(key, url);
      return url;
    } catch {
      return null;
    } finally {
      _inflightPrefetch.delete(key);
    }
  })();

  _inflightPrefetch.set(key, task);
  return task;
}

/** Pre-warms short POS phrases so regional neural playback starts cleanly without delay. */
export function prefetchSpeech(texts: string[], lang: VoiceTtsLang): void {
  if (typeof window === "undefined" || typeof fetch !== "function" || typeof URL?.createObjectURL !== "function") {
    return;
  }
  if (lang === "en-IN" && getVoice("en-IN") !== null) return;
  for (const text of texts) {
    if (text.trim()) void fetchNeuralAudioUrl(text, lang);
  }
}

function speakWithBrowserSynthesis(
  text: string,
  lang: VoiceTtsLang,
  finish: () => void,
) {
  if (typeof window === "undefined" || !("speechSynthesis" in window)) {
    finish();
    return;
  }

  let speakText = text;
  let speakLang: string = lang;
  let voiceToUse = getVoice(lang);

  // If the OS lacks a regional voice (common on Windows for te-IN), transliterate script into
  // speakable Indian-English phonetics instead of remaining silent.
  if (!voiceToUse && !/^[\x00-\x7F]*$/.test(text) && speechSynthesis.getVoices().length > 0) {
    const phonetic = transliterateToLatin(text).replace(/\s+/g, " ").trim();
    if (!phonetic) {
      finish();
      return;
    }
    speakText = phonetic;
    speakLang = "en-IN";
    voiceToUse = getVoice("en-IN");
  }

  speechSynthesis.cancel();
  const timeoutMs = Math.min(12000, Math.max(1200, speakText.length * 160));
  _activeTimer = setTimeout(finish, timeoutMs);

  try {
    const utt = new SpeechSynthesisUtterance(speakText);
    utt.lang = speakLang;
    utt.rate = 1.05;
    if (voiceToUse) utt.voice = voiceToUse;
    utt.onend = finish;
    utt.onerror = finish;
    speechSynthesis.speak(utt);
  } catch {
    finish();
  }
}

let _chimeCtx: AudioContext | null = null;

/**
 * Plays a lightweight (~55ms) WebAudio confirmation tone so fast billing gives immediate
 * acoustic feedback without blocking the live microphone stream.
 */
export function playVoiceChime(kind: "add" | "remove" | "error" | "ready"): void {
  if (typeof window === "undefined") return;
  const AudioCtx =
    window.AudioContext ||
    (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
  if (!AudioCtx) return;

  try {
    if (!_chimeCtx || _chimeCtx.state === "closed") {
      _chimeCtx = new AudioCtx();
    }
    if (_chimeCtx.state === "suspended") {
      void _chimeCtx.resume();
    }
    const ctx = _chimeCtx;
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    const tones: Record<typeof kind, [number, number]> = {
      add: [740, 988],
      remove: [520, 390],
      error: [280, 220],
      ready: [660, 880],
    };
    const [f1, f2] = tones[kind];
    osc.type = "sine";
    osc.frequency.setValueAtTime(f1, now);
    osc.frequency.exponentialRampToValueAtTime(f2, now + 0.055);
    gain.gain.setValueAtTime(0.06, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.065);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + 0.07);
  } catch {
    // ignore restricted browser audio contexts
  }
}

export function stopSpeaking(): void {
  if (typeof window !== "undefined" && "speechSynthesis" in window) {
    try {
      speechSynthesis.cancel();
    } catch {
      // ignore synthesis cleanup errors
    }
  }
  clearActiveSpeech();
}

export function isSpeaking(): boolean {
  return _speaking;
}

export function speak(text: string, lang: VoiceTtsLang = "hi-IN"): Promise<void> {
  return new Promise((resolve) => {
    if (typeof window === "undefined") {
      resolve();
      return;
    }

    const canNeural =
      typeof Audio !== "undefined" &&
      typeof fetch === "function" &&
      typeof URL?.createObjectURL === "function";
    const hasSynth = "speechSynthesis" in window;

    if (!canNeural && !hasSynth) {
      resolve();
      return;
    }

    if (hasSynth) speechSynthesis.cancel();
    clearActiveSpeech();
    const myGen = ++_speechGen;
    _speaking = true;

    let settled = false;
    const finish = () => {
      if (settled) return;
      settled = true;
      clearActiveAudio();
      if (_activeTimer != null) {
        clearTimeout(_activeTimer);
        _activeTimer = null;
      }
      if (_activeResolve === finish) _activeResolve = null;
      _speaking = false;
      resolve();
    };
    _activeResolve = finish;

    // For English, local OS SpeechSynthesis is instant; for Telugu/Hindi (or missing EN voice),
    // prefer neural /api/tts so regional speech speaks natively on every desktop and phone.
    const preferNeural = canNeural && (lang !== "en-IN" || !getVoice("en-IN"));
    if (!preferNeural) {
      speakWithBrowserSynthesis(text, lang, finish);
      return;
    }

    const abortCtrl = new AbortController();
    _activeFetchAbort = abortCtrl;
    _activeTimer = setTimeout(() => {
      if (settled || _speechGen !== myGen) return;
      abortCtrl.abort();
      if (hasSynth) {
        _activeTimer = null;
        speakWithBrowserSynthesis(text, lang, finish);
      } else {
        finish();
      }
    }, 4800);

    const playFallback = () => {
      if (settled || _speechGen !== myGen) return;
      if (hasSynth) {
        if (_activeTimer != null) { clearTimeout(_activeTimer); _activeTimer = null; }
        speakWithBrowserSynthesis(text, lang, finish);
      } else {
        finish();
      }
    };

    void fetchNeuralAudioUrl(text, lang, abortCtrl.signal).then((audioUrl) => {
      if (settled || _speechGen !== myGen) return;
      if (_activeFetchAbort === abortCtrl) _activeFetchAbort = null;
      if (_activeTimer != null) {
        clearTimeout(_activeTimer);
        _activeTimer = null;
      }
      if (!audioUrl) {
        playFallback();
        return;
      }
      try {
        const audio = new Audio(audioUrl);
        const rate = 1.05;
        audio.playbackRate = rate;
        _activeAudio = audio;
        _activeTimer = setTimeout(finish, Math.min(18000, Math.max(8000, text.length * 250 + 2000)));
        audio.onloadedmetadata = () => {
          if (settled || _speechGen !== myGen || _activeAudio !== audio) return;
          if (Number.isFinite(audio.duration) && audio.duration > 0) {
            if (_activeTimer != null) clearTimeout(_activeTimer);
            const expectedMs = Math.ceil((audio.duration / rate) * 1000) + 1500;
            _activeTimer = setTimeout(finish, Math.min(20000, Math.max(2500, expectedMs)));
          }
        };
        audio.onended = finish;
        audio.onerror = playFallback;
        void audio.play().catch(playFallback);
      } catch {
        playFallback();
      }
    });
  });
}

export function formatRupeesForSpeech(rupees: number, lang: VoiceTtsLang): string {
  const rounded = Math.round(rupees);
  if (lang === "hi-IN") return `${rounded} रुपये`;
  if (lang === "te-IN") return `${rounded} రూపాయలు`;
  return `${rounded} rupees`;
}
