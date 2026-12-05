"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Check, Mic, Video, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Panel } from "@/components/ui/misc";
import { useSpeechSupported } from "@/hooks/use-speech";
import { requestFullscreen } from "@/hooks/use-proctoring";
import { cn } from "@/lib/utils";

type Check = "idle" | "ok" | "fail";

export function Lobby({
  interviewId,
  inProgress,
  interviewerName,
}: {
  interviewId: string;
  inProgress: boolean;
  interviewerName: string;
}) {
  const router = useRouter();
  const speech: Check = useSpeechSupported() ? "ok" : "fail";
  const [mic, setMic] = useState<Check>("idle");
  const [presence, setPresence] = useState(true);

  async function testMic() {
    try {
      const s = await navigator.mediaDevices.getUserMedia({ audio: true });
      s.getTracks().forEach((t) => t.stop());
      setMic("ok");
    } catch {
      setMic("fail");
    }
  }

  function start() {
    if (presence) requestFullscreen();
    router.push(`/interviews/${interviewId}/live${presence ? "?presence=1" : ""}`);
  }

  return (
    <Panel className="p-6">
      <h2 className="font-semibold">Check your setup</h2>
      <p className="text-sm text-muted mt-1">
        {interviewerName} speaks each question aloud. Answer by voice, or type if you prefer.
      </p>

      <ul className="mt-5 divide-y divide-line border-y border-line">
        <Row
          state={speech}
          title="Voice answers"
          body={
            speech === "fail"
              ? "This browser can't transcribe speech. Use Chrome or Edge, or type your answers."
              : "Your browser can turn your speech into text."
          }
        />
        <Row
          state={mic}
          title="Microphone"
          body={
            mic === "fail"
              ? "Microphone access was blocked. Allow it from the address bar and test again."
              : mic === "ok"
                ? "Working."
                : "Allow access so the interviewer can hear you."
          }
          action={
            mic !== "ok" && (
              <Button variant="secondary" size="sm" onClick={testMic}>
                <Mic className="size-4" aria-hidden />
                Test microphone
              </Button>
            )
          }
        />
        <li className="py-4 flex items-start gap-3">
          <input
            id="presence"
            type="checkbox"
            checked={presence}
            onChange={(e) => setPresence(e.target.checked)}
            className="mt-1 size-4 accent-[var(--color-accent)]"
          />
          <label htmlFor="presence" className="flex-1 cursor-pointer">
            <span className="flex items-center gap-2 font-medium">
              <Video className="size-4 text-muted" aria-hidden />
              Presence checks
            </span>
            <span className="block text-sm text-muted mt-0.5">
              Uses your camera to check that one face is in view, opens fullscreen, and notes when you leave the tab.
              Video stays on your device and is never recorded. Events show up in your report.
            </span>
          </label>
        </li>
      </ul>

      <div className="mt-6 flex items-center justify-end gap-3">
        <Button size="lg" onClick={start}>
          {inProgress ? "Resume interview" : "Start interview"}
        </Button>
      </div>
    </Panel>
  );
}

function Row({ state, title, body, action }: { state: Check; title: string; body: string; action?: React.ReactNode }) {
  return (
    <li className="py-4 flex items-start gap-3">
      <span
        className={cn(
          "mt-0.5 size-5 shrink-0 rounded-full grid place-items-center",
          state === "ok" ? "bg-accent text-white" : state === "fail" ? "bg-weak text-white" : "border border-line-strong",
        )}
        aria-hidden
      >
        {state === "ok" ? <Check className="size-3" /> : state === "fail" ? <X className="size-3" /> : null}
      </span>
      <div className="flex-1">
        <div className="font-medium">{title}</div>
        <div className="text-sm text-muted mt-0.5">{body}</div>
      </div>
      {action}
    </li>
  );
}
