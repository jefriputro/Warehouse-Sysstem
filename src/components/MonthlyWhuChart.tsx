"use client";

import {
  CartesianGrid,
  Legend,
  Line,
  LineChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";

export type WhuSeries = { code: string; name: string; color: string };
export type WhuPoint = { label: string; [k: string]: string | number };

const pct = (v: number) =>
  `${v.toLocaleString("id-ID", { maximumFractionDigits: 1 })}%`;

/** Grafik tren utilisasi (%) tiap gudang sepanjang periode. */
export function MonthlyWhuChart({
  series,
  points,
}: {
  series: WhuSeries[];
  points: WhuPoint[];
}) {
  if (!series.length || !points.length) {
    return <div className="p-6 text-sm text-slate-400">Belum ada data pada periode ini.</div>;
  }
  const nameOf = (code: string) => series.find((s) => s.code === code)?.name ?? code;
  return (
    <div style={{ width: "100%", height: 300 }}>
      <ResponsiveContainer>
        <LineChart data={points} margin={{ top: 8, right: 18, left: -6, bottom: 0 }}>
          <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
          <XAxis dataKey="label" tick={{ fontSize: 11 }} minTickGap={18} />
          <YAxis
            tick={{ fontSize: 11 }}
            width={48}
            tickFormatter={(v) => `${v}%`}
            domain={[0, "auto"]}
          />
          <Tooltip
            formatter={(v, n) => [pct(Number(v ?? 0)), nameOf(String(n))]}
            labelStyle={{ fontSize: 11, color: "#334155" }}
            contentStyle={{ fontSize: 12, borderRadius: 8 }}
          />
          <Legend
            formatter={(v) => <span className="text-[11px] text-slate-600">{nameOf(String(v))}</span>}
          />
          {series.map((s) => (
            <Line
              key={s.code}
              type="monotone"
              dataKey={s.code}
              stroke={s.color}
              strokeWidth={2}
              dot={false}
              connectNulls
              animationDuration={850}
              animationEasing="ease-out"
            />
          ))}
        </LineChart>
      </ResponsiveContainer>
    </div>
  );
}
