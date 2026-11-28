/**
 * Real-time browser WebSocket audio streamer for Deepgram Nova-3.
 * Keeps microphone continuously open with WebRTC echo cancellation & noise suppression,
 * streams 16 kHz PCM frames directly via ephemeral JWT, and emits interim/final clauses.
 */

export type DeepgramStreamLang = "hi-IN" | "en-IN" | "te-IN";

export interface DeepgramStreamerOptions {
  token: string;
  lang: DeepgramStreamLang;
  keyterms?: string[];
  onInterim?: (text: string) => void;
  onFinal?: (text: string) => void;
  onSpeechStart?: () => void;
  onLevel?: (rms: number) => void;
  onOpen?: () => void;
  onError?: (err: Error) => void;
  onClose?: () => void;
}

function mapLanguageCode(lang: DeepgramStreamLang): string {
  if (lang === "te-IN") return "te";
  if (lang === "hi-IN") return "hi";
  return "en-IN";
}

function floatTo16BitPCM(input: Float32Array): Int16Array {
  const out = new Int16Array(input.length);
  for (let i = 0; i < input.length; i++) {
    const s = Math.max(-1, Math.min(1, input[i]));
    out[i] = s < 0 ? s * 0x8000 : s * 0x7fff;
  }
  return out;
}

function downsampleBuffer(
  buffer: Float32Array,
  inputSampleRate: number,
  targetSampleRate = 16000,
): Float32Array {
  if (inputSampleRate === targetSampleRate) return buffer;
  const ratio = inputSampleRate / targetSampleRate;
  const newLength = Math.max(1, Math.round(buffer.length / ratio));
  const result = new Float32Array(newLength);
  let offsetResult = 0;
  let offsetBuffer = 0;
  while (offsetResult < result.length) {
    const nextOffsetBuffer = Math.round((offsetResult + 1) * ratio);
    let accum = 0;
    let count = 0;
    for (let i = offsetBuffer; i < nextOffsetBuffer && i < buffer.length; i++) {
      accum += buffer[i];
      count++;
    }
    result[offsetResult] = count > 0 ? accum / count : 0;
    offsetResult++;
    offsetBuffer = nextOffsetBuffer;
  }
  return result;
}

export class DeepgramLiveStreamer {
  private ws: WebSocket | null = null;
  private stream: MediaStream | null = null;
  private audioCtx: AudioContext | null = null;
  private sourceNode: MediaStreamAudioSourceNode | null = null;
  private processorNode: ScriptProcessorNode | null = null;
  private muteGain: GainNode | null = null;
  private keepAliveTimer: ReturnType<typeof setInterval> | null = null;
  private closed = false;
  private lastInterim = "";

  async start(opts: DeepgramStreamerOptions): Promise<void> {
    this.closed = false;
    this.lastInterim = "";

    const stream = await navigator.mediaDevices.getUserMedia({
      audio: {
        echoCancellation: true,
        noiseSuppression: true,
        autoGainControl: true,
        channelCount: 1,
      },
    });

    if (this.closed) {
      stream.getTracks().forEach((t) => t.stop());
      return;
    }
    this.stream = stream;

    const AudioCtx =
      window.AudioContext ||
      (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
    const audioCtx = new AudioCtx();
    if (audioCtx.state === "suspended") {
      await audioCtx.resume();
    }
    this.audioCtx = audioCtx;

    const params = new URLSearchParams({
      model: "nova-3",
      language: mapLanguageCode(opts.lang),
      encoding: "linear16",
      sample_rate: "16000",
      channels: "1",
      interim_results: "true",
      smart_format: "true",
      vad_events: "true",
      endpointing: "350",
      utterance_end_ms: "900",
    });

    for (const term of (opts.keyterms ?? []).slice(0, 25)) {
      const clean = term.trim();
      if (clean) params.append("keyterm", clean);
    }

    const wsUrl = `wss://api.deepgram.com/v1/listen?${params.toString()}`;
    const ws = new WebSocket(wsUrl, ["token", opts.token]);
    ws.binaryType = "arraybuffer";
    this.ws = ws;

    await new Promise<void>((resolve, reject) => {
      let settled = false;
      const openTimeout = setTimeout(() => {
        if (!settled) {
          settled = true;
          reject(new Error("Deepgram WebSocket connection timeout"));
        }
      }, 6000);

      ws.onopen = () => {
        if (settled) return;
        settled = true;
        clearTimeout(openTimeout);
        this.attachAudioGraph(stream, audioCtx, ws, opts.onLevel);
        this.keepAliveTimer = setInterval(() => {
          if (this.ws?.readyState === WebSocket.OPEN) {
            this.ws.send(JSON.stringify({ type: "KeepAlive" }));
          }
        }, 4000);
        opts.onOpen?.();
        resolve();
      };

      ws.onmessage = (ev) => {
        if (this.closed || typeof ev.data !== "string") return;
        try {
          const msg = JSON.parse(ev.data) as {
            type?: string;
            is_final?: boolean;
            speech_final?: boolean;
            channel?: { alternatives?: Array<{ transcript?: string }> };
          };
          if (msg.type === "SpeechStarted") {
            opts.onSpeechStart?.();
            return;
          }
          if (msg.type === "Results") {
            const text = msg.channel?.alternatives?.[0]?.transcript?.trim() ?? "";
            if (!text) return;
            if (msg.is_final || msg.speech_final) {
              this.lastInterim = "";
              opts.onInterim?.("");
              opts.onFinal?.(text);
            } else {
              this.lastInterim = text;
              opts.onInterim?.(text);
            }
            return;
          }
          if (msg.type === "UtteranceEnd" && this.lastInterim) {
            const flushed = this.lastInterim;
            this.lastInterim = "";
            opts.onInterim?.("");
            opts.onFinal?.(flushed);
          }
        } catch {
          // ignore malformed frames
        }
      };

      ws.onerror = () => {
        const err = new Error("Deepgram WebSocket error");
        if (!settled) {
          settled = true;
          clearTimeout(openTimeout);
          reject(err);
        } else if (!this.closed) {
          opts.onError?.(err);
        }
      };

      ws.onclose = () => {
        if (!settled) {
          settled = true;
          clearTimeout(openTimeout);
          reject(new Error("Deepgram WebSocket closed before opening"));
        } else if (!this.closed) {
          opts.onClose?.();
        }
      };
    });
  }

  private attachAudioGraph(
    stream: MediaStream,
    audioCtx: AudioContext,
    ws: WebSocket,
    onLevel?: (rms: number) => void,
  ) {
    const source = audioCtx.createMediaStreamSource(stream);
    // 2048 frames gives ~42ms latency at 48kHz while smoothing callback overhead
    const processor = audioCtx.createScriptProcessor(2048, 1, 1);
    const muteGain = audioCtx.createGain();
    muteGain.gain.value = 0;

    processor.onaudioprocess = (event) => {
      if (this.closed || ws.readyState !== WebSocket.OPEN) return;
      const input = event.inputBuffer.getChannelData(0);
      if (onLevel) {
        let sum = 0;
        for (let i = 0; i < input.length; i++) sum += input[i] * input[i];
        const rms = Math.sqrt(sum / input.length);
        onLevel(Math.min(1, rms * 10));
      }
      const downsampled = downsampleBuffer(input, audioCtx.sampleRate, 16000);
      const pcm = floatTo16BitPCM(downsampled);
      ws.send(pcm.buffer);
    };

    source.connect(processor);
    processor.connect(muteGain);
    muteGain.connect(audioCtx.destination);

    this.sourceNode = source;
    this.processorNode = processor;
    this.muteGain = muteGain;
  }

  stop(): void {
    this.closed = true;
    if (this.keepAliveTimer != null) {
      clearInterval(this.keepAliveTimer);
      this.keepAliveTimer = null;
    }
    if (this.ws) {
      try {
        if (this.ws.readyState === WebSocket.OPEN) {
          this.ws.send(JSON.stringify({ type: "CloseStream" }));
        }
        this.ws.onopen = null;
        this.ws.onmessage = null;
        this.ws.onerror = null;
        this.ws.onclose = null;
        this.ws.close();
      } catch {
        // ignore close errors
      }
      this.ws = null;
    }
    try { this.processorNode?.disconnect(); } catch {}
    try { this.sourceNode?.disconnect(); } catch {}
    try { this.muteGain?.disconnect(); } catch {}
    this.processorNode = null;
    this.sourceNode = null;
    this.muteGain = null;
    if (this.audioCtx) {
      this.audioCtx.close().catch(() => {});
      this.audioCtx = null;
    }
    if (this.stream) {
      this.stream.getTracks().forEach((t) => t.stop());
      this.stream = null;
    }
  }
}
