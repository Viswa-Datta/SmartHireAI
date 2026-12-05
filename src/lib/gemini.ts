import "server-only";
import { ApiError, GoogleGenAI, ThinkingLevel, type Part } from "@google/genai";
import { z } from "zod";

/**
 * Models are tried in order. If one is overloaded (503/429) or too slow, the next one answers.
 * Set GEMINI_MODEL to put your preferred model first.
 */
const MODELS = [
  ...new Set([process.env.GEMINI_MODEL || "gemini-3.5-flash", "gemini-3.5-flash", "gemini-3.1-flash-lite"]),
];

let client: GoogleGenAI | null = null;
function ai() {
  if (!process.env.GEMINI_API_KEY) {
    throw new AIError("GEMINI_API_KEY is not set on the server.");
  }
  client ??= new GoogleGenAI({ apiKey: process.env.GEMINI_API_KEY });
  return client;
}

export class AIError extends Error {}

/**
 * How long the model may think before answering. Gemini 3 models think a lot by
 * default, which makes calls slow; most tasks here need little reasoning.
 *   minimal: live interview turns (the candidate is waiting mid-conversation)
 *   low:     plans, resume analysis, code review
 *   medium:  final grading, where accuracy matters more than a few seconds
 */
export type Speed = "minimal" | "low" | "medium";

const LEVELS: ThinkingLevel[] = [ThinkingLevel.MINIMAL, ThinkingLevel.LOW, ThinkingLevel.MEDIUM, ThinkingLevel.HIGH];
const START: Record<Speed, number> = { minimal: 0, low: 1, medium: 2 };

/** Per model: lowest thinking level it accepts (some reject MINIMAL), or -1 if it rejects thinkingLevel entirely. */
const minLevel = new Map<string, number>();

const TIMEOUT: Record<Speed, number> = { minimal: 20_000, low: 40_000, medium: 60_000 };

/**
 * Asks Gemini for JSON that matches `schema` and validates it with zod.
 * Runs on the server only, so the API key never reaches the browser.
 */
export async function generateJson<T extends z.ZodType>(opts: {
  schema: T;
  system: string;
  prompt: string;
  files?: { mimeType: string; data: string }[];
  temperature?: number;
  thinking?: Speed;
  label?: string;
}): Promise<z.infer<T>> {
  const parts: Part[] = [
    ...(opts.files ?? []).map((f) => ({ inlineData: { mimeType: f.mimeType, data: f.data } })),
    { text: opts.prompt },
  ];
  const jsonSchema = z.toJSONSchema(opts.schema, { target: "draft-7" });
  const speed = opts.thinking ?? "low";
  const started = Date.now();
  let lastError: unknown;

  for (const model of MODELS) {
    for (let attempt = 0; attempt < 3; attempt++) {
      const floor = minLevel.get(model) ?? 0;
      const level = floor < 0 ? null : LEVELS[Math.max(START[speed], floor)];
      try {
        const res = await ai().models.generateContent({
          model,
          contents: [{ role: "user", parts }],
          config: {
            systemInstruction: opts.system,
            temperature: opts.temperature ?? 0.6,
            responseMimeType: "application/json",
            responseJsonSchema: jsonSchema,
            httpOptions: { timeout: TIMEOUT[speed] },
            ...(level ? { thinkingConfig: { thinkingLevel: level } } : {}),
          },
        });
        const parsed = opts.schema.safeParse(JSON.parse(stripFences(res.text ?? "")));
        if (parsed.success) {
          if (process.env.NODE_ENV !== "production") {
            console.log(`[gemini] ${opts.label ?? "call"} via ${model}: ${Date.now() - started} ms`);
          }
          return parsed.data;
        }
        lastError = parsed.error;
        if (attempt >= 1) break; // two bad responses from this model: try the next one
      } catch (err) {
        if (err instanceof AIError) throw err;
        lastError = err;
        const msg = String((err as Error)?.message ?? "");
        const status = err instanceof ApiError ? err.status : 0;

        if (/thinking level/i.test(msg) && /not supported/i.test(msg)) {
          // e.g. "Thinking level MINIMAL is not supported": step up one level and retry.
          const next = Math.max(START[speed], floor) + 1;
          minLevel.set(model, next < LEVELS.length ? next : -1);
          continue;
        }
        if (/thinking/i.test(msg) && status === 400) {
          minLevel.set(model, -1); // model doesn't take thinkingLevel at all
          continue;
        }
        // Overloaded, rate limited, timed out, or model unavailable: move to the next model.
        break;
      }
    }
  }

  console.error(`Gemini failed for ${opts.label ?? "call"}`, lastError);
  const status = lastError instanceof ApiError ? lastError.status : 0;
  if (status === 429) throw new AIError("The AI rate limit was reached. Wait a minute and try again.");
  if (status === 503) throw new AIError("The AI service is busy right now. Try again in a moment.");
  throw new AIError("The AI returned an unexpected response. Try again.");
}

function stripFences(text: string) {
  return text.trim().replace(/^```(?:json)?\s*/i, "").replace(/```$/, "").trim();
}
