import Link from "next/link";
import { ButtonLink } from "@/components/ui/button";
import { Logo } from "@/components/logo";

export default function Home() {
  return (
    <div className="flex-1 flex flex-col">
      <header className="px-5 sm:px-8 lg:px-12 py-5 flex items-center justify-between max-w-7xl w-full mx-auto">
        <Logo />
        <nav className="flex items-center gap-2">
          <Link href="/login" className="text-[0.9375rem] text-ink-soft hover:text-ink px-3 py-2">
            Sign in
          </Link>
          <ButtonLink href="/login" size="sm">
            Start practicing
          </ButtonLink>
        </nav>
      </header>

      <main className="flex-1">
        {/* Hero */}
        <section className="px-5 sm:px-8 lg:px-12 pt-10 pb-20 lg:pt-16 max-w-7xl mx-auto grid gap-14 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.1fr)] lg:items-center">
          <div className="max-w-xl">
            <h1 className="text-[2.6rem] sm:text-[3.4rem] leading-[1.02] font-semibold tracking-[-0.035em]">
              Rehearse the interview before it counts.
            </h1>
            <p className="mt-6 text-lg text-ink-soft leading-relaxed max-w-[34rem]">
              Upload your resume, paste the job, and talk through a full interview with an AI interviewer. It asks
              follow-ups when an answer is thin, reviews your code, and marks up every response so you know what to
              fix.
            </p>
            <div className="mt-8 flex flex-wrap gap-3">
              <ButtonLink href="/login" size="lg">
                Start a mock interview
              </ButtonLink>
              <ButtonLink href="#how-it-works" size="lg" variant="secondary">
                See how a session runs
              </ButtonLink>
            </div>
            <p className="mt-5 text-sm text-muted">Free to use. Works in Chrome and Edge with a microphone.</p>
          </div>

          <TranscriptSpecimen />
        </section>

        {/* How it works: a real sequence */}
        <section id="how-it-works" className="bg-surface border-y border-line">
          <div className="px-5 sm:px-8 lg:px-12 py-20 max-w-7xl mx-auto">
            <h2 className="text-[1.9rem] font-semibold tracking-[-0.02em] max-w-xl">How a session runs</h2>
            <ol className="mt-12 grid gap-10 md:grid-cols-2 lg:grid-cols-4">
              {[
                {
                  title: "Match your resume to the job",
                  body: "SmartHire scores the fit, lists the skills the posting wants that your resume doesn't show, and rewrites weak bullets.",
                },
                {
                  title: "Get an interview built for that role",
                  body: "Questions come from the job description and your gaps, at the level and difficulty you pick.",
                },
                {
                  title: "Answer out loud",
                  body: "The interviewer speaks each question. You answer by voice; it follows up when you skip something important.",
                },
                {
                  title: "Read the marked-up report",
                  body: "Each answer gets a score, what you covered, what you missed, and a practice plan for next week. Download it as a PDF.",
                },
              ].map((step, i) => (
                <li key={step.title} className="border-t-2 border-ink pt-5">
                  <span className="font-serif italic text-2xl text-muted">{i + 1}.</span>
                  <h3 className="mt-2 font-semibold text-lg leading-snug">{step.title}</h3>
                  <p className="mt-2 text-ink-soft leading-relaxed">{step.body}</p>
                </li>
              ))}
            </ol>
          </div>
        </section>

        {/* Capabilities as a ruled list */}
        <section className="px-5 sm:px-8 lg:px-12 py-20 max-w-7xl mx-auto grid gap-12 lg:grid-cols-[minmax(0,22rem)_1fr]">
          <div>
            <h2 className="text-[1.9rem] font-semibold tracking-[-0.02em]">Built like a real loop, not a quiz</h2>
            <p className="mt-3 text-ink-soft leading-relaxed">
              Everything an on-site panel checks, in one sitting you can repeat as often as you want.
            </p>
          </div>
          <dl className="divide-y divide-line border-y border-line">
            {[
              ["Adaptive follow-ups", "Vague answers get a second question, the way a real interviewer would push."],
              ["Coding round", "Solve a problem in a full code editor, run JavaScript tests in the browser, and get a review of correctness and complexity."],
              ["Presence checks", "Optional camera check for a visible face, plus tab and fullscreen tracking, so practice feels like the real thing. Nothing is recorded."],
              ["Skill breakdown", "Technical depth, communication, problem solving, role fit and confidence, tracked across every session."],
              ["Leaderboard", "Opt in to see how your average stacks up against other candidates practicing on SmartHire."],
            ].map(([term, desc]) => (
              <div key={term} className="grid sm:grid-cols-[14rem_1fr] gap-1 sm:gap-6 py-5">
                <dt className="font-semibold">{term}</dt>
                <dd className="text-ink-soft leading-relaxed">{desc}</dd>
              </div>
            ))}
          </dl>
        </section>

        <section className="px-5 sm:px-8 lg:px-12 pb-24 max-w-7xl mx-auto">
          <div className="rounded-panel bg-ink text-white px-8 py-12 sm:px-12 flex flex-col sm:flex-row sm:items-center justify-between gap-6">
            <p className="font-serif text-[1.75rem] leading-snug max-w-xl">
              Your next interview is a conversation. Practice it like one.
            </p>
            <ButtonLink href="/login" size="lg" className="bg-marker text-ink hover:bg-marker/85 shrink-0">
              Start practicing free
            </ButtonLink>
          </div>
        </section>
      </main>

      <footer className="border-t border-line py-8">
        <div className="max-w-7xl mx-auto px-5 sm:px-8 lg:px-12 flex flex-col sm:flex-row justify-between gap-2 text-sm text-muted">
          <span>SmartHire AI, built by Viswa Datta Gudapati.</span>
          <span>Next.js, Supabase and Gemini.</span>
        </div>
      </footer>
    </div>
  );
}

/** A marked-up transcript excerpt: the product's signature visual. */
function TranscriptSpecimen() {
  return (
    <figure
      aria-label="Example of a scored interview answer"
      className="relative rounded-panel border border-line bg-surface shadow-[0_1px_0_var(--color-line),0_24px_48px_-28px_rgb(23_32_51/0.35)]"
    >
      <div className="flex items-center justify-between border-b border-line px-6 py-3 text-sm">
        <span className="font-medium">Backend Engineer, mid-level</span>
        <span className="text-muted">Question 3 of 6</span>
      </div>

      <div className="grid sm:grid-cols-[1fr_11rem]">
        <div className="px-6 py-6 transcript">
          <p className="text-sm font-sans font-medium text-muted mb-1">Maya, interviewer</p>
          <p>How would you stop a payment webhook from charging a customer twice?</p>

          <p className="text-sm font-sans font-medium text-muted mt-6 mb-1">You</p>
          <p>
            I’d make the handler <span className="marker marker-draw">idempotent by storing the event ID</span> with a
            unique constraint, so a retry just returns the saved result. I’d also{" "}
            <span className="marker marker-draw [animation-delay:350ms]">acknowledge fast and process in a queue</span>{" "}
            so the provider doesn’t time out and resend.
          </p>

          <p className="text-sm font-sans font-medium text-muted mt-6 mb-1">Maya, follow-up</p>
          <p>What happens if two retries arrive at the same moment?</p>
        </div>

        <aside className="border-t sm:border-t-0 sm:border-l border-line px-5 py-6 text-sm flex flex-col gap-5 bg-paper/60">
          <div>
            <div className="text-muted">Answer score</div>
            <div className="text-3xl font-semibold text-strong tabular-nums">
              8<span className="text-base text-muted font-normal"> / 10</span>
            </div>
          </div>
          <div>
            <div className="text-muted mb-1">Covered</div>
            <p className="leading-snug">Idempotency key, async processing</p>
          </div>
          <div>
            <div className="text-muted mb-1">Missed</div>
            <p className="leading-snug text-weak">Race between concurrent retries</p>
          </div>
        </aside>
      </div>
    </figure>
  );
}
