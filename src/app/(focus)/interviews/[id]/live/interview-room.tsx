"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { Keyboard, Mic, RotateCcw, Volume2, VolumeX } from "lucide-react";
import { toast } from "sonner";
import { PresencePanel } from "@/components/presence-panel";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/fields";
import { PROCTOR_LABELS, useProctoring } from "@/hooks/use-proctoring";
import { useSpeaker, useSpeechRecognition } from "@/hooks/use-speech";
import { postJson } from "@/lib/fetcher";
import { cn } from "@/lib/utils";

interface Turn {
  id: string;
  speaker: "interviewer" | "candidate";
  content: string;
  question_index: number;
  is_follow_up: boolean;
}

type Phase = "starting" | "speaking" | "answering" | "thinking" | "done" | "finishing";

export function InterviewRoom({
  interview,
  initialTurns,
  presence,
}: {
  interview: {
    id: string;
    role: string;
    company: string | null;
    interviewerName: string;
    totalQuestions: number;
    includeCoding: boolean;
  };
  initialTurns: Turn[];
  presence: boolean;
}) {
  const router = useRouter();
  const [turns, setTurns] = useState<Turn[]>(initialTurns);
  const [phase, setPhase] = useState<Phase>("starting");
  const [voiceOn, setVoiceOn] = useState(true);
  const [typing, setTyping] = useState(false);
  const [confirmEnd, setConfirmEnd] = useState(false);
  const videoRef = useRef<HTMLVideoElement>(null);
  const scrollRef = useRef<HTMLDivElement>(null);
  const booted = useRef(false);

  const rec = useSpeechRecognition();
  const speaker = useSpeaker();
  const proctor = useProctoring({ interviewId: interview.id, enabled: presence, videoRef });

  const lastInterviewer = useMemo(() => [...turns].reverse().find((t) => t.speaker === "interviewer"), [turns]);
  const currentQ = lastInterviewer?.question_index ?? 0;
  const isDone = currentQ >= interview.totalQuestions;
  const answeredAny = turns.some((t) => t.speaker === "candidate");

  // Use voice answers unless the browser can't, or the user chose to type.
  const useVoice = rec.supported && !typing;

  const listenIfVoice = useCallback(() => {
    if (useVoice) rec.start();
  }, [useVoice, rec]);

  const say = useCallback(
    async (text: string, after: Phase) => {
      if (voiceOn) {
        setPhase("speaking");
        await speaker.speak(text);
      }
      setPhase(after);
      if (after === "answering") listenIfVoice();
    },
    [voiceOn, speaker, listenIfVoice],
  );

  // Start or resume the interview once.
  useEffect(() => {
    if (booted.current) return;
    booted.current = true;
    (async () => {
      if (initialTurns.length === 0) {
        try {
          const { turns: created } = await postJson<{ turns: Turn[] }>(`/api/interviews/${interview.id}/turn`, { start: true });
          setTurns(created);
          if (created[0]) await say(created[0].content, "answering");
        } catch (err) {
          toast.error((err as Error).message);
          setPhase("answering");
        }
      } else {
        const last = initialTurns.at(-1)!;
        if (last.question_index >= interview.totalQuestions) setPhase("done");
        else await say(last.content, "answering");
      }
    })();
  }, [initialTurns, interview.id, interview.totalQuestions, say]);

  // Keep the newest message in view.
  useEffect(() => {
    scrollRef.current?.scrollTo({ top: scrollRef.current.scrollHeight, behavior: "smooth" });
  }, [turns, rec.interim]);

  // Surface presence flags as they happen.
  useEffect(() => {
    if (proctor.lastWarning) toast.warning(PROCTOR_LABELS[proctor.lastWarning.kind], { description: "Noted in your report." });
  }, [proctor.lastWarning]);

  const draft = [rec.finalText, rec.interim].filter(Boolean).join(" ").trim();

  async function submit() {
    const answer = draft;
    if (!answer) return toast.error("Say or type an answer first.");
    rec.stop();
    speaker.cancel();
    setPhase("thinking");
    try {
      const res = await postJson<{ turns: Turn[]; done: boolean }>(`/api/interviews/${interview.id}/turn`, { answer });
      rec.reset();
      setTurns((t) => [...t, ...res.turns]);
      const reply = res.turns.find((t) => t.speaker === "interviewer");
      await say(reply?.content ?? "", res.done ? "done" : "answering");
    } catch (err) {
      toast.error((err as Error).message);
      setPhase("answering");
    }
  }

  async function finish() {
    rec.stop();
    speaker.cancel();
    if (interview.includeCoding && isDone) {
      router.push(`/interviews/${interview.id}/coding${presence ? "?presence=1" : ""}`);
      return;
    }
    setPhase("finishing");
    try {
      await postJson(`/api/interviews/${interview.id}/finish`, {});
      if (document.fullscreenElement) document.exitFullscreen().catch(() => {});
      router.push(`/interviews/${interview.id}/report`);
    } catch (err) {
      toast.error((err as Error).message);
      setPhase(isDone ? "done" : "answering");
    }
  }

  const status: Record<Phase, string> = {
    starting: "Getting the interviewer ready…",
    speaking: `${interview.interviewerName} is speaking`,
    answering: rec.listening
      ? "Listening. Press Submit when you're done, or pause the mic to fix any words."
      : useVoice
        ? rec.finalText
          ? "Mic paused. Fix any wrong words, then submit, or press the mic to keep talking."
          : "Press the mic to answer"
        : "Type your answer",
    thinking: `${interview.interviewerName} is considering your answer…`,
    done: "Interview questions complete",
    finishing: "Writing your report. This takes about 15 seconds…",
  };

  return (
    <div className="flex-1 flex flex-col h-dvh">
      {/* Top bar */}
      <header className="border-b border-line bg-surface px-5 py-3 flex items-center gap-4">
        <div className="min-w-0 flex-1">
          <div className="font-semibold truncate">
            {interview.role}
            {interview.company ? <span className="text-muted font-normal"> at {interview.company}</span> : null}
          </div>
          <div className="text-sm text-muted">
            {isDone ? "All questions answered" : `Question ${currentQ + 1} of ${interview.totalQuestions}`}
            {lastInterviewer?.is_follow_up && !isDone ? ", follow-up" : ""}
          </div>
        </div>
        <QuestionTrack total={interview.totalQuestions} current={currentQ} />
        <Button variant="ghost" size="sm" onClick={() => setVoiceOn(!voiceOn)} aria-pressed={!voiceOn} title={voiceOn ? "Mute interviewer" : "Unmute interviewer"}>
          {voiceOn ? <Volume2 className="size-4" /> : <VolumeX className="size-4" />}
          <span className="sr-only">{voiceOn ? "Mute interviewer" : "Unmute interviewer"}</span>
        </Button>
        {!isDone &&
          (confirmEnd ? (
            <div className="flex items-center gap-2">
              <span className="text-sm text-muted hidden sm:inline">End now and score what you’ve answered?</span>
              <Button size="sm" variant="danger" onClick={finish} disabled={!answeredAny || phase === "finishing"}>
                End
              </Button>
              <Button size="sm" variant="ghost" onClick={() => setConfirmEnd(false)}>
                Continue
              </Button>
            </div>
          ) : (
            <Button size="sm" variant="secondary" onClick={() => setConfirmEnd(true)} disabled={!answeredAny}>
              End interview
            </Button>
          ))}
      </header>

      <div className="flex-1 min-h-0 grid lg:grid-cols-[minmax(0,1fr)_18rem]">
        {/* Transcript */}
        <div ref={scrollRef} className="overflow-y-auto px-5 sm:px-10 py-8">
          <ol className="max-w-2xl mx-auto flex flex-col gap-7" aria-live="polite">
            {turns.map((t, i) => {
              const isCurrent = t === lastInterviewer && !isDone;
              return (
                <li key={t.id ?? i} className={cn(t.speaker === "candidate" && "pl-6 border-l-2 border-line")}>
                  <div className="text-sm font-medium text-muted mb-1">
                    {t.speaker === "interviewer"
                      ? `${interview.interviewerName}${t.is_follow_up ? ", follow-up" : ""}`
                      : "You"}
                  </div>
                  <p className={cn("transcript", isCurrent && "text-[1.25rem] leading-relaxed", t.speaker === "candidate" && "text-ink-soft")}>
                    {t.content}
                  </p>
                </li>
              );
            })}
            {phase === "thinking" && (
              <li className="text-sm text-muted animate-pulse">{interview.interviewerName} is thinking…</li>
            )}
          </ol>
        </div>

        {/* Side column */}
        <aside className="hidden lg:flex flex-col gap-4 border-l border-line p-4 overflow-y-auto">
          {presence && <PresencePanel videoRef={videoRef} face={proctor.face} counts={proctor.counts} total={proctor.total} />}
          <div className="rounded-panel border border-line bg-surface p-4 text-sm text-ink-soft">
            <div className="font-medium text-ink mb-1">Tips</div>
            Start with your approach in one sentence, then give a concrete example. Say what you’d measure or check.
          </div>
        </aside>
      </div>

      {/* Composer */}
      <footer className="border-t border-line bg-surface px-5 sm:px-10 py-4">
        <div className="max-w-2xl mx-auto">
          {phase === "done" || phase === "finishing" ? (
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <p className="text-[0.9375rem]">{status[phase]}</p>
              <Button size="lg" onClick={finish} disabled={phase === "finishing"}>
                {phase === "finishing" ? "Writing report…" : interview.includeCoding ? "Continue to coding round" : "See my report"}
              </Button>
            </div>
          ) : (
            <>
              <div className="flex items-center gap-2 text-sm text-muted mb-2" role="status">
                {rec.listening && <span className="size-2 rounded-full bg-weak animate-pulse" aria-hidden />}
                {status[phase]}
              </div>

              {rec.error && <p className="text-sm text-weak mb-2">{rec.error}</p>}

              <div className="flex items-end gap-3">
                {useVoice && (
                  <button
                    type="button"
                    onClick={() => (rec.listening ? rec.stop() : (speaker.cancel(), rec.start()))}
                    disabled={phase !== "answering" && phase !== "speaking"}
                    aria-label={rec.listening ? "Pause microphone" : "Start answering"}
                    className={cn(
                      "size-14 shrink-0 rounded-full grid place-items-center transition-colors disabled:opacity-40",
                      rec.listening ? "bg-accent text-white listening" : "bg-ink text-white hover:bg-ink-soft",
                    )}
                  >
                    <Mic className="size-6" />
                  </button>
                )}

                <div className="flex-1">
                  {useVoice && !rec.listening && rec.finalText ? (
                    <Textarea
                      rows={3}
                      value={rec.finalText}
                      onChange={(e) => rec.setFinalText(e.target.value)}
                      aria-label="Your answer. Fix any words the microphone got wrong before submitting."
                      title="Fix any words the microphone got wrong"
                      className="transcript text-base"
                      disabled={phase === "thinking"}
                    />
                  ) : useVoice ? (
                    <div className="min-h-14 max-h-32 overflow-y-auto rounded-control border border-line px-3 py-2 transcript text-base">
                      {draft ? (
                        <>
                          {rec.finalText} <span className="text-muted">{rec.interim}</span>
                        </>
                      ) : (
                        <span className="text-muted font-sans text-sm">Your answer appears here as you speak.</span>
                      )}
                    </div>
                  ) : (
                    <Textarea
                      rows={3}
                      value={rec.finalText}
                      onChange={(e) => rec.setFinalText(e.target.value)}
                      placeholder="Type your answer"
                      aria-label="Your answer"
                      disabled={phase === "thinking"}
                      onKeyDown={(e) => {
                        if (e.key === "Enter" && (e.metaKey || e.ctrlKey)) submit();
                      }}
                    />
                  )}
                </div>

                <Button size="lg" onClick={submit} disabled={phase === "thinking" || phase === "starting" || !draft}>
                  Submit
                </Button>
              </div>

              <div className="mt-2 flex gap-1 text-sm">
                <Button variant="ghost" size="sm" onClick={rec.reset} disabled={!draft}>
                  <RotateCcw className="size-3.5" /> Clear
                </Button>
                {lastInterviewer && (
                  <Button variant="ghost" size="sm" onClick={() => speaker.speak(lastInterviewer.content)}>
                    <Volume2 className="size-3.5" /> Repeat question
                  </Button>
                )}
                {rec.supported && (
                  <Button
                    variant="ghost"
                    size="sm"
                    onClick={() => {
                      rec.stop();
                      setTyping(!typing);
                    }}
                  >
                    {typing ? <Mic className="size-3.5" /> : <Keyboard className="size-3.5" />}
                    {typing ? "Answer by voice" : "Type instead"}
                  </Button>
                )}
              </div>
            </>
          )}
        </div>
      </footer>
    </div>
  );
}

function QuestionTrack({ total, current }: { total: number; current: number }) {
  return (
    <div className="hidden md:flex gap-1" aria-hidden>
      {Array.from({ length: total }, (_, i) => (
        <span
          key={i}
          className={cn("h-1.5 w-6 rounded-full", i < current ? "bg-accent" : i === current ? "bg-marker" : "bg-line")}
        />
      ))}
    </div>
  );
}
