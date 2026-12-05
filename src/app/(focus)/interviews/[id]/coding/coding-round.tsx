"use client";

import { useRef, useState } from "react";
import dynamic from "next/dynamic";
import { useRouter } from "next/navigation";
import { Check, Play, X } from "lucide-react";
import { toast } from "sonner";
import { PresencePanel } from "@/components/presence-panel";
import { Button } from "@/components/ui/button";
import { Select } from "@/components/ui/fields";
import { Skeleton } from "@/components/ui/misc";
import { useProctoring } from "@/hooks/use-proctoring";
import { postJson } from "@/lib/fetcher";
import { runJsTests, type TestResult } from "@/lib/run-js-tests";
import type { CodingChallenge, CodingReview } from "@/lib/schemas";
import type { CodingSubmissionRow } from "@/lib/types";
import { bandText, cn, scoreBand } from "@/lib/utils";

const Editor = dynamic(() => import("@monaco-editor/react").then((m) => m.default), {
  ssr: false,
  loading: () => <Skeleton className="h-full rounded-none" />,
});

type Lang = "javascript" | "python";

export function CodingRound({
  interviewId,
  role,
  challenge,
  previous,
  presence,
}: {
  interviewId: string;
  role: string;
  challenge: CodingChallenge;
  previous: CodingSubmissionRow | null;
  presence: boolean;
}) {
  const router = useRouter();
  const videoRef = useRef<HTMLVideoElement>(null);
  const proctor = useProctoring({ interviewId, enabled: presence, videoRef, watchPaste: true });

  const [lang, setLang] = useState<Lang>((previous?.language as Lang) ?? "javascript");
  const [code, setCode] = useState<Record<Lang, string>>({
    javascript: previous?.language === "javascript" ? previous.code : challenge.starter_javascript,
    python: previous?.language === "python" ? previous.code : challenge.starter_python,
  });
  const [results, setResults] = useState<TestResult[] | null>(null);
  const [logs, setLogs] = useState<string[]>([]);
  const [running, setRunning] = useState(false);
  const [reviewing, setReviewing] = useState(false);
  const [finishing, setFinishing] = useState(false);
  const [review, setReview] = useState<CodingReview | null>(previous?.review ?? null);

  async function run() {
    setRunning(true);
    const out = await runJsTests(code.javascript, challenge.function_name, challenge.tests);
    setResults(out.results);
    setLogs(out.timedOut ? ["Stopped after 4 seconds. Check for an infinite loop."] : out.logs);
    setRunning(false);
  }

  async function submitForReview() {
    setReviewing(true);
    try {
      let summary: string | undefined;
      if (lang === "javascript") {
        const out = await runJsTests(code.javascript, challenge.function_name, challenge.tests);
        setResults(out.results);
        setLogs(out.timedOut ? ["Stopped after 4 seconds. Check for an infinite loop."] : out.logs);
        summary = out.timedOut
          ? "Timed out (possible infinite loop)."
          : `${out.results.filter((r) => r.passed).length}/${challenge.tests.length} tests passed.${out.logs.length ? ` Output: ${out.logs.join(" | ").slice(0, 500)}` : ""}`;
      }
      const res = await postJson<{ review: CodingReview }>(`/api/interviews/${interviewId}/coding`, {
        language: lang,
        code: code[lang],
        test_summary: summary,
      });
      setReview(res.review);
    } catch (err) {
      toast.error((err as Error).message);
    } finally {
      setReviewing(false);
    }
  }

  async function finish() {
    setFinishing(true);
    try {
      await postJson(`/api/interviews/${interviewId}/finish`, {});
      if (document.fullscreenElement) document.exitFullscreen().catch(() => {});
      router.push(`/interviews/${interviewId}/report`);
    } catch (err) {
      toast.error((err as Error).message);
      setFinishing(false);
    }
  }

  const passed = results?.filter((r) => r.passed).length ?? 0;

  return (
    <div className="h-dvh flex flex-col">
      <header className="border-b border-line bg-surface px-5 py-3 flex items-center gap-4">
        <div className="flex-1 min-w-0">
          <div className="font-semibold truncate">Coding round: {challenge.title}</div>
          <div className="text-sm text-muted">{role}</div>
        </div>
        <Button variant="secondary" size="sm" onClick={finish} disabled={finishing}>
          {finishing ? "Writing report…" : review ? "Finish interview" : "Skip and finish"}
        </Button>
      </header>

      <div className="flex-1 min-h-0 grid lg:grid-cols-[minmax(0,26rem)_minmax(0,1fr)]">
        {/* Problem */}
        <section className="overflow-y-auto border-r border-line px-6 py-6 bg-surface">
          <h1 className="text-xl font-semibold">{challenge.title}</h1>
          <p className="mt-3 transcript text-base whitespace-pre-line">{challenge.prompt}</p>

          <h2 className="mt-6 font-semibold text-sm">Examples</h2>
          <div className="mt-2 flex flex-col gap-3">
            {challenge.examples.map((ex, i) => (
              <div key={i} className="rounded-control bg-paper border border-line p-3 text-sm">
                <div>
                  <span className="text-muted">Input </span>
                  <code className="font-mono">{ex.input}</code>
                </div>
                <div>
                  <span className="text-muted">Output </span>
                  <code className="font-mono">{ex.output}</code>
                </div>
                {ex.explanation && <p className="mt-1 text-muted">{ex.explanation}</p>}
              </div>
            ))}
          </div>

          <h2 className="mt-6 font-semibold text-sm">Constraints</h2>
          <ul className="mt-2 list-disc pl-5 text-sm text-ink-soft flex flex-col gap-1">
            {challenge.constraints.map((c) => (
              <li key={c}>{c}</li>
            ))}
          </ul>

          {presence && (
            <div className="mt-8">
              <PresencePanel videoRef={videoRef} face={proctor.face} counts={proctor.counts} total={proctor.total} />
            </div>
          )}
        </section>

        {/* Editor + output */}
        <section className="flex flex-col min-h-0">
          <div className="flex items-center gap-2 border-b border-line bg-surface px-4 py-2">
            <label htmlFor="lang" className="sr-only">
              Language
            </label>
            <Select id="lang" value={lang} onChange={(e) => setLang(e.target.value as Lang)} className="w-40 h-8 text-sm">
              <option value="javascript">JavaScript</option>
              <option value="python">Python</option>
            </Select>
            <div className="flex-1" />
            {lang === "javascript" ? (
              <Button variant="secondary" size="sm" onClick={run} disabled={running}>
                <Play className="size-3.5" /> {running ? "Running…" : "Run tests"}
              </Button>
            ) : (
              <span className="text-xs text-muted">Python is reviewed by the AI, not run.</span>
            )}
            <Button size="sm" onClick={submitForReview} disabled={reviewing}>
              {reviewing ? "Reviewing…" : review ? "Submit again" : "Submit for review"}
            </Button>
          </div>

          <div className="flex-1 min-h-[16rem]">
            <Editor
              language={lang}
              value={code[lang]}
              onChange={(v) => setCode((c) => ({ ...c, [lang]: v ?? "" }))}
              theme="vs"
              options={{
                fontSize: 14,
                minimap: { enabled: false },
                scrollBeyondLastLine: false,
                tabSize: lang === "python" ? 4 : 2,
                automaticLayout: true,
                padding: { top: 12 },
              }}
            />
          </div>

          <div className="border-t border-line bg-surface max-h-[45%] overflow-y-auto">
            {review ? (
              <ReviewPanel review={review} onFinish={finish} finishing={finishing} />
            ) : results || logs.length ? (
              <div className="p-4">
                {results && results.length > 0 && (
                  <>
                    <div className="text-sm font-medium mb-2">
                      {passed} of {results.length} tests passed
                    </div>
                    <ul className="flex flex-col gap-1.5 text-sm font-mono">
                      {results.map((r) => (
                        <li key={r.index} className="flex gap-2 items-start">
                          {r.passed ? (
                            <Check className="size-4 text-strong shrink-0 mt-0.5" aria-label="Passed" />
                          ) : (
                            <X className="size-4 text-weak shrink-0 mt-0.5" aria-label="Failed" />
                          )}
                          <span className="break-all">
                            ({r.args.slice(1, -1)}) expected {r.expected}
                            {!r.passed && <span className="text-weak">, got {r.error ? r.error : r.actual}</span>}
                          </span>
                        </li>
                      ))}
                    </ul>
                  </>
                )}
                {logs.length > 0 && (
                  <pre className="mt-3 text-xs bg-paper rounded-control p-3 whitespace-pre-wrap">{logs.join("\n")}</pre>
                )}
              </div>
            ) : (
              <p className="p-4 text-sm text-muted">
                Implement <code className="font-mono">{challenge.function_name}</code>. Run the tests as you go, then submit
                for a review of correctness, complexity and style.
              </p>
            )}
          </div>
        </section>
      </div>
    </div>
  );
}

function ReviewPanel({ review, onFinish, finishing }: { review: CodingReview; onFinish: () => void; finishing: boolean }) {
  return (
    <div className="p-4 grid gap-4 md:grid-cols-[8rem_1fr]">
      <div>
        <div className="text-sm text-muted">Code score</div>
        <div className={cn("text-4xl font-semibold tabular-nums", bandText[scoreBand(review.score)])}>{review.score}</div>
        <Button size="sm" className="mt-3" onClick={onFinish} disabled={finishing}>
          {finishing ? "Writing…" : "See my report"}
        </Button>
      </div>
      <div className="text-sm flex flex-col gap-2">
        <p>
          <span className="font-medium">Correctness. </span>
          {review.correctness}
        </p>
        <p className="text-ink-soft">
          Time {review.time_complexity}, space {review.space_complexity}. {review.code_quality}
        </p>
        {review.issues.length > 0 && (
          <ul className="list-disc pl-5 text-weak">
            {review.issues.map((i) => (
              <li key={i}>{i}</li>
            ))}
          </ul>
        )}
        {review.suggestions.length > 0 && (
          <ul className="list-disc pl-5 text-ink-soft">
            {review.suggestions.map((s) => (
              <li key={s}>{s}</li>
            ))}
          </ul>
        )}
      </div>
    </div>
  );
}
