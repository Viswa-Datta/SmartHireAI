"use client";

import { useState } from "react";
import { Download } from "lucide-react";
import { Button } from "@/components/ui/button";

export interface ReportData {
  role: string;
  company: string | null;
  date: string;
  type: string;
  overall: number;
  recommendation: string;
  headline: string;
  coverage: string;
  skills: [string, number][];
  integrity: number | null;
  strengths: string[];
  redFlags: string[];
  improvements: { area: string; advice: string; evidence?: string }[];
  plan: string[];
  answers: {
    question: string;
    answer: string;
    score: number | null;
    verdict: string;
    evidence: { quote: string; problem: string }[];
    modelAnswer: string | null;
  }[];
  coding: { score: number; summary: string } | null;
}

const INK: [number, number, number] = [23, 32, 51];
const MUTED: [number, number, number] = [91, 101, 120];
const ACCENT: [number, number, number] = [11, 122, 106];
const MARKER: [number, number, number] = [255, 226, 122];
const WEAK: [number, number, number] = [194, 65, 12];

export function DownloadReport({ data }: { data: ReportData }) {
  const [busy, setBusy] = useState(false);

  async function download() {
    setBusy(true);
    const [{ jsPDF }, { default: autoTable }] = await Promise.all([import("jspdf"), import("jspdf-autotable")]);
    const pdf = new jsPDF({ unit: "pt", format: "letter" });
    const W = pdf.internal.pageSize.getWidth();
    const M = 54;
    let y = M;

    const text = (s: string, size: number, opts: { bold?: boolean; color?: [number, number, number]; gap?: number } = {}) => {
      pdf.setFont("helvetica", opts.bold ? "bold" : "normal");
      pdf.setFontSize(size);
      pdf.setTextColor(...(opts.color ?? INK));
      const lines = pdf.splitTextToSize(s, W - M * 2);
      if (y + lines.length * size * 1.35 > pdf.internal.pageSize.getHeight() - M) {
        pdf.addPage();
        y = M;
      }
      pdf.text(lines, M, y);
      y += lines.length * size * 1.35 + (opts.gap ?? 6);
    };

    // Header with highlighter mark
    pdf.setFillColor(...MARKER);
    pdf.rect(M + 44, y - 8, 30, 8, "F");
    text("SmartHire AI", 13, { bold: true, gap: 18 });
    text(`${data.role}${data.company ? ` at ${data.company}` : ""}`, 20, { bold: true, gap: 2 });
    text(`${data.type} interview, ${data.date}`, 10, { color: MUTED, gap: 18 });

    text(`${data.overall} / 100  ${data.recommendation}`, 26, { bold: true, color: ACCENT, gap: 4 });
    text(data.headline, 11, { gap: 4 });
    text(data.coverage, 10, { color: MUTED, gap: 14 });

    autoTable(pdf, {
      startY: y,
      margin: { left: M, right: M },
      head: [["Skill", "Score"]],
      body: [
        ...data.skills.map(([k, v]) => [k, String(v)]),
        ...(data.coding ? [["Coding round", String(data.coding.score)]] : []),
        ...(data.integrity != null ? [["Presence", String(data.integrity)]] : []),
      ],
      theme: "plain",
      headStyles: { textColor: MUTED, fontStyle: "normal", fontSize: 9 },
      bodyStyles: { textColor: INK, fontSize: 10 },
      columnStyles: { 1: { halign: "right", cellWidth: 60 } },
      didDrawCell: (d) => {
        if (d.section === "body") {
          pdf.setDrawColor(221, 226, 235);
          pdf.line(d.cell.x, d.cell.y + d.cell.height, d.cell.x + d.cell.width, d.cell.y + d.cell.height);
        }
      },
    });
    y = (pdf as unknown as { lastAutoTable: { finalY: number } }).lastAutoTable.finalY + 20;

    if (data.redFlags.length) {
      text("Would get you rejected in a real loop", 12, { bold: true, color: WEAK, gap: 4 });
      data.redFlags.forEach((s) => text(`•  ${s}`, 10, { gap: 3 }));
      y += 10;
    }
    text("What went well", 12, { bold: true, gap: 4 });
    if (data.strengths.length) data.strengths.forEach((s) => text(`•  ${s}`, 10, { gap: 3 }));
    else text("Nothing in this interview stood out as a strength yet.", 10, { color: MUTED, gap: 3 });
    y += 10;
    text("What to fix", 12, { bold: true, gap: 4 });
    data.improvements.forEach((s) => {
      text(`•  ${s.area}: ${s.advice}`, 10, { gap: 1 });
      if (s.evidence) text(`   Evidence: ${s.evidence}`, 9, { color: MUTED, gap: 4 });
    });
    y += 10;
    text("Practice plan", 12, { bold: true, gap: 4 });
    data.plan.forEach((s, i) => text(`${i + 1}.  ${s}`, 10, { gap: 3 }));

    pdf.addPage();
    y = M;
    text("Question by question", 16, { bold: true, gap: 10 });
    data.answers.forEach((a, i) => {
      text(`Q${i + 1}. ${a.question}`, 11, { bold: true, gap: 3 });
      if (!a.answer) {
        text("Not answered. Scored 0/10.", 10, { color: WEAK, gap: 14 });
        return;
      }
      text(`Your answer: ${a.answer}`, 10, { color: MUTED, gap: 3 });
      text(`Score ${a.score ?? 0}/10. ${a.verdict}`, 10, { bold: true, gap: 3 });
      a.evidence.forEach((ev) => text(`"${ev.quote}": ${ev.problem}`, 9, { color: WEAK, gap: 2 }));
      if (a.modelAnswer) text(`A strong answer: ${a.modelAnswer}`, 9, { color: ACCENT, gap: 3 });
      y += 10;
    });
    if (data.coding) {
      text("Coding round", 12, { bold: true, gap: 4 });
      text(`Score ${data.coding.score}/100. ${data.coding.summary}`, 10);
    }

    const safe = data.role.replace(/[^\w\- ]+/g, "").trim().replace(/\s+/g, "-") || "interview";
    pdf.save(`SmartHire-report-${safe}.pdf`);
    setBusy(false);
  }

  return (
    <Button variant="secondary" onClick={download} disabled={busy}>
      <Download className="size-4" aria-hidden />
      {busy ? "Preparing…" : "Download PDF"}
    </Button>
  );
}
