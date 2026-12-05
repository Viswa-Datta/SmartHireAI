"use client";

import { useCallback, useEffect, useRef, useState, useSyncExternalStore } from "react";

/* Minimal typings for the Web Speech API (not in lib.dom for all TS versions). */
interface SpeechRecognitionAlternativeLike {
  transcript: string;
}
interface SpeechRecognitionResultLike {
  isFinal: boolean;
  0: SpeechRecognitionAlternativeLike;
}
interface SpeechRecognitionEventLike {
  resultIndex: number;
  results: ArrayLike<SpeechRecognitionResultLike>;
}
interface SpeechRecognitionLike {
  continuous: boolean;
  interimResults: boolean;
  lang: string;
  start(): void;
  stop(): void;
  abort(): void;
  onresult: ((e: SpeechRecognitionEventLike) => void) | null;
  onerror: ((e: { error: string }) => void) | null;
  onend: (() => void) | null;
}
type RecognitionCtor = new () => SpeechRecognitionLike;

function getRecognitionCtor(): RecognitionCtor | null {
  if (typeof window === "undefined") return null;
  const w = window as unknown as { SpeechRecognition?: RecognitionCtor; webkitSpeechRecognition?: RecognitionCtor };
  return w.SpeechRecognition ?? w.webkitSpeechRecognition ?? null;
}

export function isSpeechRecognitionSupported() {
  return getRecognitionCtor() !== null;
}

/**
 * Continuous speech-to-text. Chrome ends a session after a pause, so we restart
 * automatically while `listening` is true and keep the final text across restarts.
 */
const noopSubscribe = () => () => {};

/** True only in a browser with the Web Speech API; false during server rendering. */
export function useSpeechSupported() {
  return useSyncExternalStore(noopSubscribe, isSpeechRecognitionSupported, () => false);
}

export function useSpeechRecognition() {
  const supported = useSpeechSupported();
  const [listening, setListening] = useState(false);
  const [finalText, setFinalText] = useState("");
  const [interim, setInterim] = useState("");
  const [error, setError] = useState<string | null>(null);
  const recRef = useRef<SpeechRecognitionLike | null>(null);
  const wantRef = useRef(false);
  const startRef = useRef<() => void>(() => {});
  // Words Chrome hasn't confirmed yet. Kept in a ref so they survive a restart or a pause
  // instead of being dropped (which used to cut answers off mid-sentence).
  const interimRef = useRef("");

  const flushInterim = useCallback(() => {
    const pending = interimRef.current.trim();
    interimRef.current = "";
    setInterim("");
    if (pending) setFinalText((t) => (t ? `${t} ${pending}` : pending));
  }, []);

  useEffect(() => {
    return () => {
      wantRef.current = false;
      recRef.current?.abort();
    };
  }, []);

  const start = useCallback(() => {
    const Ctor = getRecognitionCtor();
    if (!Ctor) return;
    setError(null);
    wantRef.current = true;
    if (recRef.current) return;

    const rec = new Ctor();
    rec.continuous = true;
    rec.interimResults = true;
    rec.lang = "en-US";
    rec.onresult = (e) => {
      let interimChunk = "";
      let finalChunk = "";
      for (let i = e.resultIndex; i < e.results.length; i++) {
        const r = e.results[i];
        if (r.isFinal) finalChunk += r[0].transcript;
        else interimChunk += r[0].transcript;
      }
      if (finalChunk) setFinalText((t) => (t ? `${t} ${finalChunk.trim()}` : finalChunk.trim()));
      interimRef.current = interimChunk;
      setInterim(interimChunk);
    };
    rec.onerror = (e) => {
      if (e.error === "no-speech" || e.error === "aborted") return;
      if (e.error === "not-allowed" || e.error === "service-not-allowed") {
        wantRef.current = false;
        setError("Microphone access is blocked. Allow it in the browser's address bar, or type your answer.");
      } else if (e.error === "network") {
        setError("Speech recognition lost its connection. It will keep trying; check your words before submitting.");
      } else {
        setError(`Speech recognition hit an error (${e.error}). It will keep trying; you can also type.`);
      }
    };
    rec.onend = () => {
      recRef.current = null;
      flushInterim();
      if (wantRef.current) {
        // Restart after Chrome's silence timeout.
        setTimeout(() => wantRef.current && startRef.current(), 150);
      } else {
        setListening(false);
      }
    };
    recRef.current = rec;
    try {
      rec.start();
      setListening(true);
    } catch {
      recRef.current = null;
    }
  }, [flushInterim]);

  useEffect(() => {
    startRef.current = start;
  }, [start]);

  const stop = useCallback(() => {
    wantRef.current = false;
    flushInterim();
    // abort (not stop) so Chrome doesn't deliver the words we just flushed a second time
    recRef.current?.abort();
    setListening(false);
  }, [flushInterim]);

  const reset = useCallback(() => {
    interimRef.current = "";
    setFinalText("");
    setInterim("");
  }, []);

  return { supported, listening, finalText, setFinalText, interim, error, start, stop, reset };
}

/** Text-to-speech using the browser's voices. `speak` resolves when speech ends. */
export function useSpeaker() {
  const [speaking, setSpeaking] = useState(false);
  const voiceRef = useRef<SpeechSynthesisVoice | null>(null);

  useEffect(() => {
    if (typeof window === "undefined" || !("speechSynthesis" in window)) return;
    const choose = () => {
      const voices = window.speechSynthesis.getVoices().filter((v) => v.lang.startsWith("en"));
      const preferred = ["Google US English", "Samantha", "Microsoft Aria", "Microsoft Jenny", "Google UK English Female"];
      voiceRef.current =
        preferred.map((n) => voices.find((v) => v.name.includes(n))).find(Boolean) ??
        voices.find((v) => v.lang === "en-US") ??
        voices[0] ??
        null;
    };
    choose();
    window.speechSynthesis.addEventListener("voiceschanged", choose);
    return () => {
      window.speechSynthesis.removeEventListener("voiceschanged", choose);
      window.speechSynthesis.cancel();
    };
  }, []);

  const speak = useCallback((text: string) => {
    return new Promise<void>((resolve) => {
      if (typeof window === "undefined" || !("speechSynthesis" in window)) return resolve();
      window.speechSynthesis.cancel();
      const u = new SpeechSynthesisUtterance(text);
      if (voiceRef.current) u.voice = voiceRef.current;
      u.rate = 1.02;
      u.pitch = 1;
      u.onstart = () => setSpeaking(true);
      const done = () => {
        setSpeaking(false);
        resolve();
      };
      u.onend = done;
      u.onerror = done;
      window.speechSynthesis.speak(u);
    });
  }, []);

  const cancel = useCallback(() => {
    if (typeof window !== "undefined" && "speechSynthesis" in window) window.speechSynthesis.cancel();
    setSpeaking(false);
  }, []);

  return { speaking, speak, cancel };
}
