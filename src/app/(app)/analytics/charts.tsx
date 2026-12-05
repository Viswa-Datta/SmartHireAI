"use client";

import {
  Bar,
  BarChart,
  CartesianGrid,
  Line,
  LineChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";

const ACCENT = "#0b7a6a";
const GRID = "#dde2eb";
const AXIS = "#5b6578";

export interface TrendPoint {
  label: string;
  score: number;
  role: string;
}

/** One series: overall score per completed interview, oldest to newest. */
export function ScoreTrend({ data }: { data: TrendPoint[] }) {
  return (
    <div className="h-72" role="img" aria-label={`Overall interview scores over ${data.length} sessions`}>
      <ResponsiveContainer width="100%" height="100%">
        <LineChart data={data} margin={{ top: 8, right: 16, bottom: 0, left: -16 }}>
          <CartesianGrid stroke={GRID} vertical={false} />
          <XAxis dataKey="label" tick={{ fill: AXIS, fontSize: 12 }} tickLine={false} axisLine={{ stroke: GRID }} />
          <YAxis domain={[0, 100]} ticks={[0, 25, 50, 75, 100]} tick={{ fill: AXIS, fontSize: 12 }} tickLine={false} axisLine={false} />
          <Tooltip
            cursor={{ stroke: AXIS, strokeDasharray: "3 3" }}
            content={({ active, payload }) => {
              if (!active || !payload?.length) return null;
              const p = payload[0].payload as TrendPoint;
              return (
                <div className="rounded-control border border-line bg-surface px-3 py-2 text-sm shadow-sm">
                  <div className="font-medium">{p.role}</div>
                  <div className="text-muted">{p.label}</div>
                  <div className="mt-1 tabular-nums">Score {p.score}</div>
                </div>
              );
            }}
          />
          <Line
            type="monotone"
            dataKey="score"
            stroke={ACCENT}
            strokeWidth={2}
            dot={{ r: 4, fill: ACCENT, stroke: "#fff", strokeWidth: 2 }}
            activeDot={{ r: 6, fill: ACCENT, stroke: "#fff", strokeWidth: 2 }}
          />
        </LineChart>
      </ResponsiveContainer>
    </div>
  );
}

/** One series: average score per skill, as horizontal bars. */
export function SkillBars({ data }: { data: { skill: string; score: number }[] }) {
  return (
    <div className="h-72" role="img" aria-label="Average score by skill">
      <ResponsiveContainer width="100%" height="100%">
        <BarChart data={data} layout="vertical" margin={{ top: 4, right: 24, bottom: 0, left: 8 }} barCategoryGap={10}>
          <CartesianGrid stroke={GRID} horizontal={false} />
          <XAxis type="number" domain={[0, 100]} ticks={[0, 25, 50, 75, 100]} tick={{ fill: AXIS, fontSize: 12 }} tickLine={false} axisLine={false} />
          <YAxis type="category" dataKey="skill" width={118} tick={{ fill: "#172033", fontSize: 13 }} tickLine={false} axisLine={false} />
          <Tooltip
            cursor={{ fill: "rgb(23 32 51 / 0.04)" }}
            content={({ active, payload }) =>
              active && payload?.length ? (
                <div className="rounded-control border border-line bg-surface px-3 py-2 text-sm shadow-sm">
                  <div className="font-medium">{payload[0].payload.skill}</div>
                  <div className="tabular-nums">Average {payload[0].payload.score}</div>
                </div>
              ) : null
            }
          />
          <Bar dataKey="score" fill={ACCENT} radius={[0, 4, 4, 0]} label={{ position: "right", fill: "#172033", fontSize: 12 }} />
        </BarChart>
      </ResponsiveContainer>
    </div>
  );
}
