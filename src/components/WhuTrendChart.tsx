"use client";

import { Fragment } from "react";
import {
  Area,
  AreaChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import { num } from "@/lib/format";

export type TrendPoint = { date: string; whu: number; capacity: number };

type TipProps = {
  active?: boolean;
  label?: string | number;
  payload?: { dataKey?: string; value?: number | string; color?: string }[];
};

function WhuTooltip({ active, label, payload }: TipProps) {
  if (!active || !payload?.length) return null;
  return (
    <div className="rounded-xl border border-slate-200 bg-white/95 px-3 py-2 text-xs shadow-xl backdrop-blur">
      <div className="mb-1.5 font-bold text-slate-800">{label}</div>
      <div className="grid grid-cols-[1fr_auto] gap-x-4 gap-y-0.5">
        {payload.map((p) => (
          <Fragment key={String(p.dataKey)}>
            <span className="flex items-center gap-1.5 text-slate-600">
              <span className="inline-block h-2 w-2 rounded-full" style={{ background: p.color }} />
              {p.dataKey === "whu" ? "Total WHU" : "Kapasitas"}
            </span>
            <span className="text-right font-semibold text-slate-900">
              {(num(p.value) ?? 0).toLocaleString("id-ID")}
            </span>
          </Fragment>
        ))}
      </div>
    </div>
  );
}

export function WhuTrendChart({ data }: { data: TrendPoint[] }) {
  if (!data.length) {
    return <div className="p-6 text-sm text-slate-400">Belum ada data pada periode ini.</div>;
  }
  return (
    <div style={{ width: "100%", height: 260 }}>
      <ResponsiveContainer>
        <AreaChart data={data} margin={{ top: 8, right: 12, left: -10, bottom: 0 }}>
          <defs>
            <linearGradient id="gWhu" x1="0" y1="0" x2="0" y2="1">
              <stop offset="5%" stopColor="#2563eb" stopOpacity={0.35} />
              <stop offset="95%" stopColor="#2563eb" stopOpacity={0} />
            </linearGradient>
          </defs>
          <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
          <XAxis dataKey="date" tick={{ fontSize: 11 }} minTickGap={24} />
          <YAxis tick={{ fontSize: 11 }} width={50} />
          <Tooltip content={<WhuTooltip />} />
          <Area
            type="monotone"
            dataKey="capacity"
            stroke="#94a3b8"
            fill="none"
            strokeDasharray="4 4"
            animationDuration={800}
            animationEasing="ease-out"
          />
          <Area
            type="monotone"
            dataKey="whu"
            stroke="#2563eb"
            fill="url(#gWhu)"
            strokeWidth={2}
            animationDuration={800}
            animationEasing="ease-out"
          />
        </AreaChart>
      </ResponsiveContainer>
    </div>
  );
}
