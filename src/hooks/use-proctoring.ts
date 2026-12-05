"use client";

import { useCallback, useEffect, useRef, useState, type RefObject } from "react";
import { createClient } from "@/lib/supabase/client";
import { PROCTOR_LABELS, type ProctorKind } from "@/lib/types";

export { PROCTOR_LABELS };

const MEDIAPIPE_VERSION = "1.3.0";
const WASM_URL = `https://cdn.jsdelivr.net/npm/@mediapipe/tasks-vision@${MEDIAPIPE_VERSION}/wasm`;
const MODEL_URL =
  "https://storage.googleapis.com/mediapipe-models/face_detector/blaze_face_short_range/float16/1/blaze_face_short_range.tflite";


type FaceState = "off" | "loading" | "ok" | "none" | "multiple" | "error";

/**
 * Presence checks for practice sessions. Logs events to Supabase.
 * Video frames are analyzed in the browser and never uploaded or recorded.
 */
export function useProctoring({
  interviewId,
  enabled,
  videoRef,
  watchPaste = false,
}: {
  interviewId: string;
  enabled: boolean;
  videoRef: RefObject<HTMLVideoElement | null>;
  watchPaste?: boolean;
}) {
  const [counts, setCounts] = useState<Partial<Record<ProctorKind, number>>>({});
  const [lastWarning, setLastWarning] = useState<{ kind: ProctorKind; at: number } | null>(null);
  const [face, setFace] = useState<FaceState>("off");
  const [stream, setStream] = useState<MediaStream | null>(null);
  const lastLogged = useRef<Partial<Record<ProctorKind, number>>>({});

  const log = useCallback(
    (kind: ProctorKind, detail?: string) => {
      // Throttle identical events to one per 10 seconds.
      const now = Date.now();
      if (now - (lastLogged.current[kind] ?? 0) < 10_000) return;
      lastLogged.current[kind] = now;
      setCounts((c) => ({ ...c, [kind]: (c[kind] ?? 0) + 1 }));
      setLastWarning({ kind, at: now });
      createClient()
        .auth.getUser()
        .then(({ data }) => {
          if (!data.user) return;
          return createClient()
            .from("proctor_events")
            .insert({ interview_id: interviewId, user_id: data.user.id, kind, detail: detail ?? null });
        })
        .catch(() => {});
    },
    [interviewId],
  );

  // Tab, fullscreen and paste monitoring.
  useEffect(() => {
    if (!enabled) return;
    const onVisibility = () => document.hidden && log("tab_hidden");
    const onFullscreen = () => !document.fullscreenElement && log("fullscreen_exit");
    const onPaste = () => log("paste");
    document.addEventListener("visibilitychange", onVisibility);
    document.addEventListener("fullscreenchange", onFullscreen);
    if (watchPaste) document.addEventListener("paste", onPaste, true);
    return () => {
      document.removeEventListener("visibilitychange", onVisibility);
      document.removeEventListener("fullscreenchange", onFullscreen);
      document.removeEventListener("paste", onPaste, true);
    };
  }, [enabled, log, watchPaste]);

  // Camera + face detection.
  useEffect(() => {
    if (!enabled) return;
    let cancelled = false;
    let timer: ReturnType<typeof setInterval> | undefined;
    let media: MediaStream | null = null;
    let detector: { detectForVideo: (v: HTMLVideoElement, t: number) => { detections: unknown[] }; close: () => void } | null = null;
    let noneSince: number | null = null;

    (async () => {
      setFace("loading");
      try {
        media = await navigator.mediaDevices.getUserMedia({ video: { width: 640, height: 480 }, audio: false });
        if (cancelled) return media.getTracks().forEach((t) => t.stop());
        setStream(media);

        const { FaceDetector, FilesetResolver } = await import("@mediapipe/tasks-vision");
        const fileset = await FilesetResolver.forVisionTasks(WASM_URL);
        detector = await FaceDetector.createFromOptions(fileset, {
          baseOptions: { modelAssetPath: MODEL_URL, delegate: "GPU" },
          runningMode: "VIDEO",
          minDetectionConfidence: 0.6,
        });
        if (cancelled) return detector.close();

        timer = setInterval(() => {
          const v = videoRef.current;
          if (!v || v.readyState < 2 || !detector) return;
          const n = detector.detectForVideo(v, performance.now()).detections.length;
          if (n === 0) {
            noneSince ??= Date.now();
            setFace("none");
            if (Date.now() - noneSince > 4000) log("no_face");
          } else {
            noneSince = null;
            if (n > 1) {
              setFace("multiple");
              log("multiple_faces", `${n} faces`);
            } else {
              setFace("ok");
            }
          }
        }, 1000);
      } catch (err) {
        console.warn("Presence check unavailable", err);
        if (!cancelled) setFace("error");
      }
    })();

    return () => {
      cancelled = true;
      if (timer) clearInterval(timer);
      detector?.close();
      media?.getTracks().forEach((t) => t.stop());
      setStream(null);
    };
  }, [enabled, videoRef, log]);

  // Attach the stream to the <video> element.
  useEffect(() => {
    if (videoRef.current && stream) {
      videoRef.current.srcObject = stream;
      videoRef.current.play().catch(() => {});
    }
  }, [stream, videoRef]);

  const total = Object.values(counts).reduce((a, b) => a + (b ?? 0), 0);
  return { counts, total, lastWarning, face, log };
}

export function requestFullscreen() {
  const el = document.documentElement;
  if (!document.fullscreenElement && el.requestFullscreen) {
    el.requestFullscreen().catch(() => {});
  }
}
