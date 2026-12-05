"use client";

import { useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { FileText, Upload, X } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Field, Input, Textarea } from "@/components/ui/fields";
import { Panel } from "@/components/ui/misc";
import { cn } from "@/lib/utils";

export function ResumeForm() {
  const router = useRouter();
  const fileRef = useRef<HTMLInputElement>(null);
  const [file, setFile] = useState<File | null>(null);
  const [pasteMode, setPasteMode] = useState(false);
  const [dragging, setDragging] = useState(false);
  const [busy, setBusy] = useState(false);

  function pick(f: File | undefined | null) {
    if (!f) return;
    if (f.size > 5 * 1024 * 1024) return toast.error("Resume files must be under 5 MB.");
    setFile(f);
  }

  async function onSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const form = new FormData(e.currentTarget);
    if (file && !pasteMode) form.set("file", file);
    setBusy(true);
    try {
      const res = await fetch("/api/resume/analyze", { method: "POST", body: form });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error);
      router.push(`/resume/${data.id}`);
    } catch (err) {
      toast.error((err as Error).message || "Couldn't analyze the resume.");
      setBusy(false);
    }
  }

  return (
    <form onSubmit={onSubmit}>
      <Panel className="p-6 flex flex-col gap-6">
        <div>
          <div className="flex items-center justify-between mb-1.5">
            <span className="text-sm font-medium">Your resume</span>
            <button type="button" className="text-sm text-accent hover:underline" onClick={() => setPasteMode(!pasteMode)}>
              {pasteMode ? "Upload a file instead" : "Paste text instead"}
            </button>
          </div>

          {pasteMode ? (
            <Textarea name="resume_text" rows={9} placeholder="Paste your resume here" aria-label="Resume text" />
          ) : file ? (
            <div className="flex items-center gap-3 rounded-control border border-line-strong px-4 py-3">
              <FileText className="size-5 text-accent" aria-hidden />
              <span className="text-sm flex-1 truncate">{file.name}</span>
              <span className="text-xs text-muted">{Math.round(file.size / 1024)} KB</span>
              <button type="button" onClick={() => setFile(null)} aria-label="Remove file" className="p-1 text-muted hover:text-ink">
                <X className="size-4" />
              </button>
            </div>
          ) : (
            <button
              type="button"
              onClick={() => fileRef.current?.click()}
              onDragOver={(e) => {
                e.preventDefault();
                setDragging(true);
              }}
              onDragLeave={() => setDragging(false)}
              onDrop={(e) => {
                e.preventDefault();
                setDragging(false);
                pick(e.dataTransfer.files[0]);
              }}
              className={cn(
                "w-full rounded-control border-2 border-dashed px-6 py-10 text-center transition-colors",
                dragging ? "border-accent bg-accent-soft" : "border-line-strong hover:border-ink/30",
              )}
            >
              <Upload className="size-5 mx-auto text-muted" aria-hidden />
              <span className="block mt-2 text-sm font-medium">Drop your resume here, or choose a file</span>
              <span className="block mt-0.5 text-xs text-muted">PDF or .txt, up to 5 MB</span>
            </button>
          )}
          <input
            ref={fileRef}
            type="file"
            accept=".pdf,.txt,application/pdf,text/plain"
            className="sr-only"
            onChange={(e) => pick(e.target.files?.[0])}
          />
        </div>

        <div className="grid gap-4 sm:grid-cols-2">
          <Field label="Job title" htmlFor="job_title">
            <Input id="job_title" name="job_title" placeholder="Data Center Technician" required />
          </Field>
          <Field label="Company" htmlFor="company" hint="Optional">
            <Input id="company" name="company" placeholder="Flexential" />
          </Field>
        </div>

        <Field label="Job description" htmlFor="job_description" hint="Paste the full posting, including requirements.">
          <Textarea id="job_description" name="job_description" rows={10} required minLength={80} />
        </Field>

        <div className="flex items-center justify-between gap-4">
          <p className="text-sm text-muted">{busy ? "Reading your resume against the posting. This takes about 15 seconds." : ""}</p>
          <Button type="submit" disabled={busy}>
            {busy ? "Analyzing…" : "Analyze match"}
          </Button>
        </div>
      </Panel>
    </form>
  );
}
