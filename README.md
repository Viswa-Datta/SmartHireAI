# SmartHire AI

Practice job interviews out loud with an AI interviewer. Match your resume to a real job posting, get an interview written for that role, answer by voice, and read a marked-up report of every answer.

**Live:** https://smart-hire-ai-red.vercel.app

Built with **Next.js 16**, **Supabase** (auth + Postgres with row-level security) and **Google Gemini**.

## Features

- **Resume + job match.** Upload a PDF resume and paste a job description. Gemini scores the fit (0–100), breaks it down by skills, experience, education and keywords, lists missing skills with how to close them, rewrites weak resume bullets, and predicts likely questions.
- **Tailored interview plans.** Technical, behavioral or mixed; warm-up, realistic or tough; 3–10 questions. When linked to a resume match, questions reference your projects and probe your gaps.
- **Live voice interviewer.** Questions are spoken aloud (browser text-to-speech) and answers are transcribed live (Web Speech API). Each answer is scored against ideal points, and the interviewer asks a follow-up when an answer is vague (up to two on hard). Typing is always available.
- **Coding round.** A generated problem in a Monaco editor. JavaScript solutions run against test cases in a sandboxed Web Worker; JavaScript or Python solutions get an AI review of correctness, complexity and code quality.
- **Presence checks (optional).** On-device face detection with MediaPipe (no face / multiple faces), tab switches, fullscreen exits and pastes. Events are logged and turned into a presence score. Video never leaves the browser.
- **Strict reports.** When you finish, every answer is graded separately by a bar-raiser rubric with hard caps (for example, an answer that doesn't address the question can't score above 3/10). Each criticism quotes your own words, each question comes with a model answer, and the overall score is computed from the answer scores, with unanswered questions counting as zero. Older reports can be re-graded. Download as PDF.
- **Progress and leaderboard.** Score trend and average by skill across all sessions, plus an opt-in leaderboard.

## Getting started

### 1. Install

```bash
npm install
```

### 2. Create a Supabase project

1. Create a project at [supabase.com](https://supabase.com).
2. Open **SQL Editor**, paste the contents of `supabase/migrations/0001_init.sql`, and run it. This creates the tables, row-level security policies, the profile trigger and the leaderboard function.
3. In **Authentication → URL Configuration**, set the Site URL to `http://localhost:3000` (and your production URL later), and add `http://localhost:3000/auth/callback` to Redirect URLs.
4. Optional: enable **Google** under Authentication → Providers for "Continue with Google".

### 3. Get a Gemini API key

Create one at [Google AI Studio](https://aistudio.google.com/apikey). It is used only on the server.

### 4. Configure environment

```bash
cp .env.example .env.local
```

| Variable | Where to find it |
| --- | --- |
| `NEXT_PUBLIC_SUPABASE_URL` | Supabase → Project Settings → API |
| `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY` | Supabase → Project Settings → API keys (publishable key) |
| `GEMINI_API_KEY` | Google AI Studio |
| `GEMINI_MODEL` | Optional. Defaults to `gemini-3.5-flash`, falling back to `gemini-3.1-flash-lite` when busy |
| `NEXT_PUBLIC_SITE_URL` | Your app's URL, used for auth redirects |

### 5. Run

```bash
npm run dev
```

Open http://localhost:3000. Voice answers need Chrome or Edge.

## Deploying

Deploy to Vercel (or any Node host), add the same environment variables, and add `https://your-domain/auth/callback` to Supabase's redirect URLs.

## Project structure

```
src/
  app/
    page.tsx                     Landing page
    login/                       Email + Google sign-in
    (app)/                       Signed-in pages with sidebar
      dashboard/ resume/ interviews/ analytics/ leaderboard/ settings/
      interviews/[id]/           Lobby (device check) and report
    (focus)/interviews/[id]/     Full-screen live room and coding round
    api/
      resume/analyze             Resume + JD analysis (Gemini, PDF input)
      interviews                 Create interview plan (+ coding challenge)
      interviews/[id]/turn       Score an answer, follow up or move on
      interviews/[id]/coding     Review a coding submission
      interviews/[id]/finish     Final report and presence score
  hooks/                         Speech recognition/synthesis, proctoring
  lib/                           Gemini client, prompts, zod schemas, Supabase clients
  proxy.ts                       Session refresh and route protection
supabase/migrations/             Database schema
```

## Security notes

- The Gemini key is only read in server route handlers, never shipped to the browser.
- Every table has row-level security, so users can only read and write their own rows. The leaderboard is exposed through a `security definer` function that returns only names and aggregate scores for users who opted in.
- AI responses are requested as JSON with a schema and validated with zod before they're saved.

## Previous version

The original React + Firebase version is preserved on the [`legacy-v1`](../../tree/legacy-v1) branch.
