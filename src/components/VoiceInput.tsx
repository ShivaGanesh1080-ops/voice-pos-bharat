"use client";

import { useState, useCallback, useEffect, useRef } from "react";
import { Mic, MicOff, Loader2, Send, Sparkles, Wifi, WifiOff } from "lucide-react";
import {
  extractVoiceKeyterms,
  parseVoiceCommand,
  type CartContextItem,
  type CatalogProduct,
  type VoiceCommand,
} from "@/lib/voice-parser";
import { DeepgramLiveStreamer } from "@/lib/voice-streamer";
import { playVoiceChime, prefetchSpeech, speak, stopSpeaking, type VoiceTtsLang } from "@/lib/voice-tts";

type VoiceLang = VoiceTtsLang;

export interface VoiceActionPayload {
  transcript: string;
  items: Array<{ productId: string; name: string; quantity: number }>;
  removeItems?: Array<{ productId: string; name: string; quantity: number; all?: boolean }>;
  command: "checkout" | "cash" | "upi" | "clear" | "complete_order" | "cancel" | null;
  unmatched: string[];
  mode?: string;
}

interface VoiceInputProps {
  products: CatalogProduct[];
  cartItems: CartContextItem[];
  lang?: VoiceLang;
  onLangChange?: (lang: VoiceLang) => void;
  onVoiceAction: (action: VoiceActionPayload) => void;
  onError?: (msg: string) => void;
  disabled?: boolean;
}

const PREWARM_PHRASES: Record<VoiceLang, string[]> = {
  "hi-IN": ["बोलिए", "कार्ट खाली है", "कार्ट क्लियर"],
  "te-IN": ["చెప్పండి", "కార్ట్ ఖాళీగా ఉంది", "కార్ట్ క్లియర్"],
  "en-IN": ["Go ahead", "Cart is empty", "Cart cleared"],
};

const LANG_OPTIONS: Array<{ code: VoiceLang; label: string; sample: string }> = [
  { code: "hi-IN", label: "हिं Hindi", sample: "दो चाय और एक समोसा" },
  { code: "en-IN", label: "EN English", sample: "2 masala chai 1 tata salt" },
  { code: "te-IN", label: "తె తెలుగు", sample: "రెండు పాలు ఒక ఉప్పు" },
];

const QUICK_CHIPS = [
  "दो चाय और एक समोसा",
  "2 coke 1 maggi",
  "రెండు పాలు ఒక ఉప్పు",
  "పాలు తీసేయి",
  "समोसा हटा दो",
  "bill upi",
];

function shortLang(lang: VoiceLang): "hi" | "en" | "te" {
  if (lang === "te-IN") return "te";
  if (lang === "en-IN") return "en";
  return "hi";
}

function scoreCandidate(parsed: VoiceCommand): number {
  if (parsed.type === "unknown" || parsed.type === "amount") {
    return -10 - (parsed.unmatched?.length ?? 0);
  }
  const matchCount = (parsed.items?.length ?? 0) + (parsed.removeItems?.length ?? 0);
  const confSum =
    (parsed.items ?? []).reduce((s, i) => s + i.confidence, 0) +
    (parsed.removeItems ?? []).reduce((s, r) => s + r.confidence, 0);
  const unmatchedPenalty = (parsed.unmatched?.length ?? 0) * 3;
  const cmdBonus = parsed.type !== "items" ? 2 : 0;
  return matchCount * 10 + confSum + cmdBonus - unmatchedPenalty;
}

export default function VoiceInput({
  products,
  cartItems,
  lang: controlledLang,
  onLangChange,
  onVoiceAction,
  onError,
  disabled,
}: VoiceInputProps) {
  const [listening, setListening] = useState(false);
  const [processing, setProcessing] = useState(false);
  const [transcript, setTranscript] = useState("");
  const [manualText, setManualText] = useState("");
  const [internalLang, setInternalLang] = useState<VoiceLang>("hi-IN");
  const lang = controlledLang ?? internalLang;
  const [engineStatus, setEngineStatus] = useState<{
    streamingAvailable: boolean;
    keyConfigured: boolean;
    nluProvider: string;
    message: string;
  }>({
    streamingAvailable: false,
    keyConfigured: false,
    nluProvider: "offline-bharat-parser",
    message: "Checking voice engine...",
  });

  const recognitionRef = useRef<SpeechRecognition | null>(null);
  const streamerRef = useRef<DeepgramLiveStreamer | null>(null);
  const activeSessionRef = useRef(false);
  const queueRef = useRef<string[]>([]);
  const drainingRef = useRef(false);
  const pendingInterimRef = useRef("");
  const interimFlushTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const productsRef = useRef(products);
  const cartRef = useRef<CartContextItem[]>(cartItems);
  const langRef = useRef(lang);

  useEffect(() => { productsRef.current = products; }, [products]);
  useEffect(() => { cartRef.current = cartItems; }, [cartItems]);
  useEffect(() => {
    langRef.current = lang;
    prefetchSpeech(PREWARM_PHRASES[lang], lang);
  }, [lang]);

  const clearInterimFlushTimer = useCallback(() => {
    if (interimFlushTimerRef.current != null) {
      clearTimeout(interimFlushTimerRef.current);
      interimFlushTimerRef.current = null;
    }
  }, []);

  useEffect(() => {
    fetch("/api/voice-session")
      .then((r) => (r.ok ? r.json() : null))
      .then((data) => {
        if (data) setEngineStatus(data);
      })
      .catch(() => {
        setEngineStatus({
          streamingAvailable: false,
          keyConfigured: false,
          nluProvider: "offline-bharat-parser",
          message: "Cloud AI keys not set — running Offline Bharat Parser + Browser Voice Mode",
        });
      });

    return () => {
      activeSessionRef.current = false;
      clearInterimFlushTimer();
      streamerRef.current?.stop();
      const rec = recognitionRef.current;
      recognitionRef.current = null;
      rec?.abort();
      stopSpeaking();
    };
  }, [clearInterimFlushTimer]);

  const applyOptimisticCartUpdate = useCallback((data: VoiceActionPayload) => {
    if (data.command === "clear") {
      cartRef.current = [];
      return;
    }
    const next = cartRef.current.map((c) => ({ ...c }));
    if (data.removeItems && data.removeItems.length > 0) {
      for (const rem of data.removeItems) {
        const idx = next.findIndex((i) => i.productId === rem.productId);
        if (idx >= 0) {
          if (rem.all || next[idx].quantity <= rem.quantity) {
            next.splice(idx, 1);
          } else {
            next[idx].quantity -= rem.quantity;
          }
        }
      }
    } else if (data.items.length > 0) {
      for (const item of data.items) {
        const hit = next.find((i) => i.productId === item.productId);
        if (hit) hit.quantity += item.quantity;
        else next.push({ productId: item.productId, name: item.name, quantity: item.quantity });
      }
    }
    cartRef.current = next;
  }, []);

  const drainQueue = useCallback(async () => {
    if (drainingRef.current) return;
    drainingRef.current = true;
    setProcessing(true);
    try {
      while (queueRef.current.length > 0) {
        const text = queueRef.current.shift()!;
        try {
          const res = await fetch("/api/parse-voice", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({
              transcript: text,
              cart: cartRef.current,
              lang: shortLang(langRef.current),
              phase: "items",
            }),
          });
          if (!res.ok) throw new Error(`HTTP ${res.status}`);
          const data = (await res.json()) as VoiceActionPayload;
          if (data.removeItems && data.removeItems.length > 0) {
            playVoiceChime("remove");
          } else if (data.items.length > 0 || data.command) {
            playVoiceChime("add");
          } else if (data.unmatched.length > 0) {
            playVoiceChime("error");
          }
          applyOptimisticCartUpdate(data);
          onVoiceAction(data);
          const isOrderFinishingCmd =
            data.command === "cancel" ||
            ((data.command === "upi" || data.command === "cash" || data.command === "complete_order" || data.command === "checkout") &&
              cartRef.current.length > 0);
          if (isOrderFinishingCmd) {
            activeSessionRef.current = false;
            clearInterimFlushTimer();
            streamerRef.current?.stop();
            streamerRef.current = null;
            const rec = recognitionRef.current;
            recognitionRef.current = null;
            rec?.abort();
            setListening(false);
          }
        } catch {
          // Graceful local browser fallback even if server is unreachable
          const local = parseVoiceCommand(text, productsRef.current, cartRef.current);
          const payload: VoiceActionPayload = {
            transcript: text,
            items: (local.items ?? []).map((i) => ({ productId: i.productId, name: i.name, quantity: i.quantity })),
            removeItems: local.removeItems?.map((r) => ({ productId: r.productId, name: r.name, quantity: r.quantity, all: r.all })),
            command:
              local.type === "checkout" || local.type === "payment_cash" || local.type === "payment_upi" || local.type === "clear" || local.type === "complete_order" || local.type === "cancel"
                ? local.type === "payment_cash" ? "cash" : local.type === "payment_upi" ? "upi" : local.type
                : null,
            unmatched: local.unmatched ?? [],
            mode: "client-offline-fallback",
          };
          applyOptimisticCartUpdate(payload);
          onVoiceAction(payload);
        }
      }
    } finally {
      drainingRef.current = false;
      setProcessing(false);
    }
  }, [applyOptimisticCartUpdate, clearInterimFlushTimer, onVoiceAction]);

  const enqueuePhrase = useCallback(
    (phrase: string) => {
      const clean = phrase.trim();
      if (!clean) return;
      queueRef.current.push(clean);
      void drainQueue();
    },
    [drainQueue],
  );

  const flushPendingInterim = useCallback(() => {
    clearInterimFlushTimer();
    const dangling = pendingInterimRef.current.trim();
    pendingInterimRef.current = "";
    setTranscript("");
    if (dangling) {
      enqueuePhrase(dangling);
    }
  }, [clearInterimFlushTimer, enqueuePhrase]);

  const stopListening = useCallback(() => {
    activeSessionRef.current = false;
    flushPendingInterim();
    streamerRef.current?.stop();
    streamerRef.current = null;
    const rec = recognitionRef.current;
    recognitionRef.current = null;
    rec?.abort();
    stopSpeaking();
    setListening(false);
  }, [flushPendingInterim]);

  const startBrowserFallback = useCallback(() => {
    const SpeechRec = window.SpeechRecognition || window.webkitSpeechRecognition;
    if (!SpeechRec) {
      activeSessionRef.current = false;
      setListening(false);
      onError?.("Browser Speech API unavailable — use Chrome or type/click a phrase below.");
      return;
    }

    const oldRec = recognitionRef.current;
    recognitionRef.current = null;
    oldRec?.abort();

    const recognition = new SpeechRec();
    recognition.lang = langRef.current;
    recognition.continuous = true;
    recognition.interimResults = true;
    recognition.maxAlternatives = 3;
    recognitionRef.current = recognition;

    recognition.onstart = () => {
      setListening(true);
      setTranscript("");
      pendingInterimRef.current = "";
      playVoiceChime("ready");
    };

    recognition.onresult = (event) => {
      stopSpeaking();
      const interimParts: string[] = [];

      for (let i = event.resultIndex; i < event.results.length; i++) {
        const res = event.results[i];
        let best = res[0].transcript;
        if (res.isFinal && res.length > 1) {
          let bestScore = scoreCandidate(parseVoiceCommand(best, productsRef.current, cartRef.current));
          for (let alt = 1; alt < res.length; alt++) {
            const cand = res[alt]?.transcript;
            if (!cand) continue;
            const s = scoreCandidate(parseVoiceCommand(cand, productsRef.current, cartRef.current));
            if (s > bestScore) {
              bestScore = s;
              best = cand;
            }
          }
        }
        if (res.isFinal) {
          clearInterimFlushTimer();
          pendingInterimRef.current = "";
          setTranscript("");
          enqueuePhrase(best);
        } else if (best.trim()) {
          interimParts.push(best.trim());
        }
      }

      if (interimParts.length > 0) {
        const interim = interimParts.join(" ");
        pendingInterimRef.current = interim;
        setTranscript(interim);
        // Chrome Web Speech API (especially te-IN) can hold long continuous utterances in interim
        // without finalizing; forcing stop() after a 1.4s pause commits items concurrently & restarts.
        clearInterimFlushTimer();
        interimFlushTimerRef.current = setTimeout(() => {
          interimFlushTimerRef.current = null;
          if (activeSessionRef.current && recognitionRef.current === recognition && pendingInterimRef.current) {
            try {
              recognition.stop();
            } catch {
              // ignore if already ending
            }
          }
        }, 1400);
      }
    };

    recognition.onend = () => {
      clearInterimFlushTimer();
      // If recognition ended (e.g. pause stop() or Chrome timeout) without delivering isFinal, flush interim once
      if (recognitionRef.current === recognition && pendingInterimRef.current.trim()) {
        const dangling = pendingInterimRef.current.trim();
        pendingInterimRef.current = "";
        setTranscript("");
        enqueuePhrase(dangling);
      }
      if (activeSessionRef.current && recognitionRef.current === recognition) {
        try {
          recognition.lang = langRef.current;
          recognition.start();
          return;
        } catch {
          // ignore restart collision
        }
      }
      if (recognitionRef.current === recognition) {
        setListening(false);
      }
    };

    recognition.onerror = (event) => {
      if (event.error === "no-speech" || event.error === "aborted") return;
      clearInterimFlushTimer();
      pendingInterimRef.current = "";
      activeSessionRef.current = false;
      recognitionRef.current = null;
      setListening(false);
      onError?.(`Microphone error (${event.error}). Try the quick phrase chips below too.`);
    };

    recognition.start();
  }, [clearInterimFlushTimer, enqueuePhrase, onError]);

  const startListening = useCallback(async () => {
    activeSessionRef.current = true;
    stopSpeaking();

    if (engineStatus.streamingAvailable) {
      try {
        const res = await fetch("/api/voice-session", { method: "POST" });
        const session = res.ok ? ((await res.json()) as { deepgramToken?: string | null }) : null;
        if (session?.deepgramToken && activeSessionRef.current) {
          const streamer = new DeepgramLiveStreamer();
          streamerRef.current = streamer;
          await streamer.start({
            token: session.deepgramToken,
            lang: langRef.current,
            keyterms: extractVoiceKeyterms(productsRef.current, 25),
            onOpen: () => {
              setListening(true);
              playVoiceChime("ready");
            },
            onSpeechStart: () => stopSpeaking(),
            onInterim: (t) => setTranscript(t),
            onFinal: (clause) => {
              setTranscript("");
              enqueuePhrase(clause);
            },
            onError: () => {
              streamerRef.current?.stop();
              streamerRef.current = null;
              if (activeSessionRef.current) startBrowserFallback();
            },
            onClose: () => {
              streamerRef.current = null;
              if (activeSessionRef.current) startBrowserFallback();
            },
          });
          return;
        }
      } catch {
        // seamlessly drop into continuous browser STT below
      }
    }

    if (activeSessionRef.current) {
      setListening(true);
      const cueLang = langRef.current;
      const cue = cueLang === "hi-IN" ? "बोलिए" : cueLang === "te-IN" ? "చెప్పండి" : "Go ahead";
      await speak(cue, cueLang);
      if (activeSessionRef.current && langRef.current === cueLang) {
        startBrowserFallback();
      }
    }
  }, [engineStatus.streamingAvailable, enqueuePhrase, startBrowserFallback]);

  const handleLangChange = useCallback(
    (nextLang: VoiceLang) => {
      if (nextLang === langRef.current) return;
      langRef.current = nextLang;
      setInternalLang(nextLang);
      onLangChange?.(nextLang);
      if (activeSessionRef.current) {
        flushPendingInterim();
        streamerRef.current?.stop();
        streamerRef.current = null;
        const oldRec = recognitionRef.current;
        recognitionRef.current = null;
        oldRec?.abort();
        void startListening();
      }
    },
    [flushPendingInterim, onLangChange, startListening],
  );

  const activeLangMeta = LANG_OPTIONS.find((l) => l.code === lang) ?? LANG_OPTIONS[0];

  return (
    <div className="flex flex-col items-center gap-3">
      {/* Engine resilience badge (satisfies zero-key notice + live Deepgram indicator) */}
      <div
        className={`inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-[11px] font-medium border ${
          engineStatus.keyConfigured
            ? "bg-emerald-50 text-emerald-700 border-emerald-200"
            : "bg-amber-50 text-amber-800 border-amber-200"
        }`}
      >
        {engineStatus.keyConfigured ? (
          <Wifi className="w-3.5 h-3.5 text-emerald-600" />
        ) : (
          <WifiOff className="w-3.5 h-3.5 text-amber-600" />
        )}
        <span>{engineStatus.message}</span>
      </div>

      {/* 3-Language toggle: Hindi / English / Telugu */}
      <div className="flex items-center gap-1.5 text-xs sm:text-sm">
        {LANG_OPTIONS.map((opt) => (
          <button
            key={opt.code}
            type="button"
            onClick={() => handleLangChange(opt.code)}
            className={`px-3 py-1.5 rounded-full font-medium transition-colors ${
              lang === opt.code
                ? "bg-blue-600 text-white"
                : "bg-slate-100 text-slate-600 hover:bg-slate-200"
            }`}
          >
            {opt.label}
          </button>
        ))}
      </div>

      {/* Continuous Concurrent Mic button */}
      <button
        type="button"
        onClick={listening ? stopListening : () => void startListening()}
        disabled={disabled}
        className={`relative w-20 h-20 rounded-full flex items-center justify-center transition-all ${
          listening
            ? "bg-red-500 text-white shadow-lg shadow-red-200"
            : "bg-blue-600 text-white shadow-lg shadow-blue-200 hover:bg-blue-700"
        }`}
        aria-label={listening ? "Stop voice ordering" : "Start voice ordering"}
      >
        {listening && <span className="absolute inset-0 rounded-full bg-red-400 voice-pulse" />}
        {processing && !listening ? (
          <Loader2 className="w-8 h-8 animate-spin" />
        ) : listening ? (
          <MicOff className="w-8 h-8 relative z-10" />
        ) : (
          <Mic className="w-8 h-8" />
        )}
      </button>

      <p className="text-sm text-slate-600 font-medium text-center">
        {listening
          ? `Listening continuously (${activeLangMeta.label}) — keep speaking items back-to-back, tap to stop`
          : processing
            ? "Adding items concurrently..."
            : `Tap mic and say "${activeLangMeta.sample}"`}
      </p>

      {transcript && (
        <div className="bg-slate-100 border border-slate-200 rounded-lg px-4 py-2 text-sm text-slate-800 max-w-md text-center">
          &ldquo;{transcript}&rdquo;
        </div>
      )}

      {/* Always-available text/chip simulator for headless/no-mic Docker evaluation */}
      <form
        onSubmit={(e) => {
          e.preventDefault();
          if (!manualText.trim()) return;
          enqueuePhrase(manualText);
          setManualText("");
        }}
        className="w-full flex items-center gap-2 pt-2 border-t border-slate-100"
      >
        <input
          type="text"
          value={manualText}
          onChange={(e) => setManualText(e.target.value)}
          placeholder="No mic? Type voice command (e.g. రెండు పాలు, పాలు తీసేయి, समोसा हटा दो, bill upi)"
          className="flex-1 h-9 px-3 rounded-lg border border-slate-200 text-xs sm:text-sm focus:outline-none focus:ring-2 focus:ring-blue-500"
        />
        <button
          type="submit"
          disabled={!manualText.trim()}
          className="h-9 px-3 rounded-lg bg-slate-900 text-white text-xs font-medium inline-flex items-center gap-1.5 hover:bg-slate-800 disabled:opacity-40"
        >
          <Send className="w-3.5 h-3.5" />
          Parse
        </button>
      </form>

      <div className="flex flex-wrap justify-center gap-1.5">
        {QUICK_CHIPS.map((chip) => (
          <button
            key={chip}
            type="button"
            onClick={() => enqueuePhrase(chip)}
            className="inline-flex items-center gap-1 text-[11px] px-2.5 py-1 rounded-full bg-slate-100 hover:bg-blue-50 text-slate-700 hover:text-blue-700 border border-slate-200 transition-colors"
          >
            <Sparkles className="w-3 h-3" />
            {chip}
          </button>
        ))}
      </div>
    </div>
  );
}
