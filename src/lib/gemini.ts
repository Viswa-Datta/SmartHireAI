import "server-only";
import { GoogleGenAI, type Part } from "@google/genai";
import { z } from "zod";

const MODEL = process.env.GEMINI_MODEL || "gemini-3.7-flash";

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
 * Asks Gemini for JSON that matches `schema`, validates it, and retries once on bad output.
 * Runs on the server only, so the API key never reaches the browser.
 */
export async function generateJson<T extends z.ZodType>(opts: {
  schema: T;
  system: string;
  prompt: string;
  files?: { mimeType: string; data: string }[];
  temperature?: number;
}): Promise<z.infer<T>> {
  const parts: Part[] = [
    ...(opts.files ?? []).map((f) => ({ inlineData: { mimeType: f.mimeType, data: f.data } })),
    { text: opts.prompt },
  ];
  const jsonSchema = z.toJSONSchema(opts.schema, { target: "draft-7" });

  let lastError: unknown;
  for (let attempt = 0; attempt < 2; attempt++) {
    try {
      const res = await ai().models.generateContent({
        model: MODEL,
        contents: [{ role: "user", parts }],
        config: {
          systemInstruction: opts.system,
          temperature: opts.temperature ?? 0.6,
          responseMimeType: "application/json",
          responseJsonSchema: jsonSchema,
        },
      });
      const text = res.text ?? "";
      const parsed = opts.schema.safeParse(JSON.parse(stripFences(text)));
      if (parsed.success) return parsed.data;
      lastError = parsed.error;
    } catch (err) {
      if (err instanceof AIError) throw err;
      lastError = err;
    }
  }
  console.error("Gemini returned unusable output", lastError);
  throw new AIError("The AI returned an unexpected response. Try again.");
}

function stripFences(text: string) {
  return text.trim().replace(/^```(?:json)?\s*/i, "").replace(/```$/, "").trim();
}
