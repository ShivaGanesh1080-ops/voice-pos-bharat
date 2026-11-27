"use client";

import { useState, useCallback, useRef } from "react";
import { Mic, MicOff, Loader2 } from "lucide-react";

interface VoiceInputProps {
  onResult: (items: Array<{ productId: string; name: string; quantity: number }>) => void;
  onError?: (msg: string) => void;
  disabled?: boolean;
}

export default function VoiceInput({ onResult, onError, disabled }: VoiceInputProps) {
  const [listening, setListening] = useState(false);
  const [processing, setProcessing] = useState(false);
  const [transcript, setTranscript] = useState("");
  const [lang, setLang] = useState<"hi-IN" | "en-IN">("hi-IN");
  const recognitionRef = useRef<SpeechRecognition | null>(null);

  const startListening = useCallback(() => {
    const SpeechRecognition =
      window.SpeechRecognition || window.webkitSpeechRecognition;

    if (!SpeechRecognition) {
      onError?.("Speech recognition is not supported in this browser. Use Chrome.");
      return;
    }

    const recognition = new SpeechRecognition();
    recognition.lang = lang;
    recognition.continuous = false;
    recognition.interimResults = true;
    recognition.maxAlternatives = 1;
    recognitionRef.current = recognition;

    recognition.onstart = () => {
      setListening(true);
      setTranscript("");
    };

    recognition.onresult = (event) => {
      const result = event.results[event.results.length - 1];
      setTranscript(result[0].transcript);
    };

    recognition.onend = async () => {
      setListening(false);
      const finalTranscript =
        transcript || (recognitionRef.current as unknown as { _lastTranscript?: string })?._lastTranscript || "";
      if (!finalTranscript.trim()) return;

      setProcessing(true);
      try {
        const res = await fetch("/api/parse-voice", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ transcript: finalTranscript }),
        });

        if (!res.ok) throw new Error("Parse failed");

        const data = await res.json();
        if (data.items?.length > 0) {
          onResult(data.items);
        }
        if (data.unmatched?.length > 0) {
          onError?.(`Could not match: ${data.unmatched.join(", ")}`);
        }
      } catch {
        onError?.("Failed to process voice command. Try again.");
      } finally {
        setProcessing(false);
      }
    };

    recognition.onerror = (event) => {
      setListening(false);
      if (event.error !== "no-speech") {
        onError?.(`Voice error: ${event.error}`);
      }
    };

    recognition.onresult = (event) => {
      const result = event.results[event.results.length - 1];
      const text = result[0].transcript;
      setTranscript(text);
      if (result.isFinal) {
        (recognitionRef.current as unknown as { _lastTranscript: string })._lastTranscript = text;
      }
    };

    recognition.start();
  }, [lang, onResult, onError, transcript]);

  const stopListening = useCallback(() => {
    recognitionRef.current?.stop();
  }, []);

  return (
    <div className="flex flex-col items-center gap-3">
      {/* Language toggle */}
      <div className="flex items-center gap-2 text-sm">
        <button
          onClick={() => setLang("hi-IN")}
          className={`px-3 py-1.5 rounded-full font-medium transition-colors ${
            lang === "hi-IN"
              ? "bg-blue-600 text-white"
              : "bg-slate-100 text-slate-600 hover:bg-slate-200"
          }`}
        >
          हिंदी
        </button>
        <button
          onClick={() => setLang("en-IN")}
          className={`px-3 py-1.5 rounded-full font-medium transition-colors ${
            lang === "en-IN"
              ? "bg-blue-600 text-white"
              : "bg-slate-100 text-slate-600 hover:bg-slate-200"
          }`}
        >
          English
        </button>
      </div>

      {/* Mic button */}
      <button
        onClick={listening ? stopListening : startListening}
        disabled={disabled || processing}
        className={`relative w-20 h-20 rounded-full flex items-center justify-center transition-all ${
          listening
            ? "bg-red-500 text-white shadow-lg shadow-red-200"
            : processing
              ? "bg-slate-300 text-slate-500"
              : "bg-blue-600 text-white shadow-lg shadow-blue-200 hover:bg-blue-700"
        }`}
      >
        {listening && (
          <span className="absolute inset-0 rounded-full bg-red-400 voice-pulse" />
        )}
        {processing ? (
          <Loader2 className="w-8 h-8 animate-spin" />
        ) : listening ? (
          <MicOff className="w-8 h-8 relative z-10" />
        ) : (
          <Mic className="w-8 h-8" />
        )}
      </button>

      <p className="text-sm text-slate-500 text-center max-w-xs">
        {processing
          ? "Processing your order..."
          : listening
            ? "Listening... say your order"
            : "Tap the mic and speak your order"}
      </p>

      {/* Live transcript */}
      {(listening || transcript) && (
        <div className="w-full bg-slate-50 rounded-lg p-3 text-sm text-slate-700 min-h-[40px]">
          {transcript || "..."}
        </div>
      )}
    </div>
  );
}
