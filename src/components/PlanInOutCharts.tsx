"use client";

import React, { useId } from "react";
import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  LabelList,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import { useChartColors } from "./theme";

export type BarDatum = { name: string; value: number; color: string };
export type SdaGroup = { name: string; color: string; in: number; out: number };

const fmt = (v: number) => Math.round(v).toLocaleString("id-ID");

type SdaTipProps = { active?: boolean; payload?: { payload: SdaGroup }[]; label?: string };
type TickProps = { x?: string | number; y?: string | number; payload?: { value?: string | number } };
type MiniTipProps = { active?: boolean; payload?: { payload: BarDatum }[]; label?: string; total: number };

function SdaTooltip({ active, payload, label }: SdaTipProps) {
  if (!active || !payload?.length) return null;
  const g = payload[0].payload;
  const net = g.in - g.out;
  return (
    <div className="rounded-xl border border-slate-200 bg-white/95 px-3 py-2 text-xs shadow-xl backdrop-blur">
      <div className="mb-1.5 flex items-center gap-2 font-bold text-slate-800">
        <span className="inline-block h-2.5 w-2.5 rounded-full" style={{ background: g.color }} />
        {label}
        <span
          className={`ml-2 rounded-md px-1.5 py-0.5 text-[10px] font-semibold ${
            net >= 0 ? "bg-emerald-50 text-emerald-700" : "bg-rose-50 text-rose-700"
          }`}
        >
          {net >= 0 ? "▲ Surplus" : "▼ Defisit"} {fmt(Math.abs(net))}
        </span>
      </div>
      <div className="grid grid-cols-[1fr_auto] gap-x-5 gap-y-0.5 text-slate-600">
        <span>Incoming (masuk)</span>
        <span className="text-right font-semibold text-slate-900">{fmt(g.in)}</span>
        <span>Outgoing (keluar)</span>
        <span className="text-right font-semibold text-slate-900">{fmt(g.out)}</span>
        <span className="border-t border-slate-100 pt-0.5">Total aktivitas</span>
        <span className="border-t border-slate-100 pt-0.5 text-right font-semibold text-slate-900">
          {fmt(g.in + g.out)}
        </span>
      </div>
    </div>
  );
}

/** Grafik utama: Total In-Out WH SDA per gudang (Incoming vs Outgoing berdampingan). */
export function SdaInOutChart({ data }: { data: SdaGroup[] }) {
  const uid = useId().replace(/[^a-zA-Z0-9]/g, "");
  const c = useChartColors();

  const renderTick = (p: TickProps) => {
    const g = data.find((d) => d.name === String(p.payload?.value));
    const net = g ? g.in - g.out : 0;
    return (
      <g transform={`translate(${p.x},${p.y})`}>
        <text x={0} y={0} dy={14} textAnchor="middle" style={{ fontSize: 11, fontWeight: 700, fill: c.label }}>
          {String(p.payload?.value ?? "")}
        </text>
        <text
          x={0}
          y={0}
          dy={28}
          textAnchor="middle"
          style={{ fontSize: 10, fontWeight: 600, fill: net >= 0 ? "#10b981" : "#fb7185" }}
        >
          {net >= 0 ? "▲" : "▼"} {fmt(Math.abs(net))}
        </text>
      </g>
    );
  };

  return (
    <div>
      <div className="mb-2 flex flex-wrap items-center gap-4 text-[11px] text-slate-500">
        <span className="inline-flex items-center gap-1.5">
          <span className="inline-block h-3 w-3 rounded-sm bg-slate-500" /> Incoming (batang tebal)
        </span>
        <span className="inline-flex items-center gap-1.5">
          <span className="inline-block h-3 w-3 rounded-sm bg-slate-300" /> Outgoing (batang pudar)
        </span>
        <span className="inline-flex items-center gap-1.5">
          <span className="font-semibold text-emerald-600">▲</span>/
          <span className="font-semibold text-rose-600">▼</span> Selisih In − Out
        </span>
      </div>

      <div style={{ width: "100%", height: 360 }}>
        <ResponsiveContainer>
          <BarChart data={data} margin={{ top: 26, right: 12, left: 0, bottom: 0 }} barGap={6} barCategoryGap="26%">
            <defs>
              {data.map((d) => (
                <React.Fragment key={d.name}>
                  <linearGradient id={`${uid}-in-${d.name}`} x1="0" y1="0" x2="0" y2="1">
                    <stop offset="0%" stopColor={d.color} stopOpacity={1} />
                    <stop offset="100%" stopColor={d.color} stopOpacity={0.72} />
                  </linearGradient>
                  <linearGradient id={`${uid}-out-${d.name}`} x1="0" y1="0" x2="0" y2="1">
                    <stop offset="0%" stopColor={d.color} stopOpacity={0.55} />
                    <stop offset="100%" stopColor={d.color} stopOpacity={0.22} />
                  </linearGradient>
                </React.Fragment>
              ))}
            </defs>

            <CartesianGrid strokeDasharray="3 3" vertical={false} stroke={c.grid} />
            <XAxis
              dataKey="name"
              tick={renderTick}
              interval={0}
              tickLine={false}
              axisLine={{ stroke: c.axisLine }}
              height={44}
            />
            <YAxis
              tick={{ fontSize: 11, fill: c.axis }}
              width={40}
              axisLine={false}
              tickLine={false}
              allowDecimals={false}
            />
            <Tooltip cursor={{ fill: c.cursor }} content={<SdaTooltip />} />
            <Bar
              dataKey="in"
              name="Incoming"
              radius={[5, 5, 0, 0]}
              maxBarSize={34}
              animationDuration={750}
              animationEasing="ease-out"
            >
              <LabelList
                dataKey="in"
                position="top"
                formatter={(v: unknown) => fmt(Number(v ?? 0))}
                style={{ fontSize: 11, fontWeight: 700, fill: c.label }}
              />
              {data.map((d) => (
                <Cell key={d.name} fill={`url(#${uid}-in-${d.name})`} stroke={d.color} strokeWidth={1} />
              ))}
            </Bar>
            <Bar
              dataKey="out"
              name="Outgoing"
              radius={[5, 5, 0, 0]}
              maxBarSize={34}
              animationDuration={750}
              animationEasing="ease-out"
            >
              <LabelList
                dataKey="out"
                position="top"
                formatter={(v: unknown) => fmt(Number(v ?? 0))}
                style={{ fontSize: 11, fontWeight: 600, fill: c.axis }}
              />
              {data.map((d) => (
                <Cell key={d.name} fill={`url(#${uid}-out-${d.name})`} stroke={d.color} strokeWidth={1} />
              ))}
            </Bar>
          </BarChart>
        </ResponsiveContainer>
      </div>
    </div>
  );
}

function MiniTooltip({ active, payload, label, total }: MiniTipProps) {
  if (!active || !payload?.length) return null;
  const d = payload[0].payload;
  const share = total > 0 ? (d.value / total) * 100 : 0;
  return (
    <div className="rounded-lg border border-slate-200 bg-white/95 px-2.5 py-1.5 text-xs shadow-lg">
      <div className="mb-0.5 flex items-center gap-1.5 font-semibold text-slate-700">
        <span className="inline-block h-2 w-2 rounded-full" style={{ background: d.color }} />
        {label}
      </div>
      <div className="flex items-center gap-3 text-slate-600">
        <span>
          Nilai <span className="font-semibold text-slate-900">{fmt(d.value)}</span>
        </span>
        <span>
          Porsi <span className="font-semibold text-slate-900">{share.toFixed(1)}%</span>
        </span>
      </div>
    </div>
  );
}

/** Grafik kecil per kategori (Plan Incoming / Outgoing per gudang). */
export function MiniBarChart({ title, data }: { title: string; data: BarDatum[] }) {
  const uid = useId().replace(/[^a-zA-Z0-9]/g, "");
  const c = useChartColors();
  const total = data.reduce((a, d) => a + d.value, 0);
  const accent = data.find((d) => d.value > 0)?.color ?? "#64748b";
  const maxIdx = data.reduce((best, d, i) => (d.value > data[best].value ? i : best), 0);

  return (
    <div className="card overflow-hidden p-0">
      <div className="flex items-center justify-between gap-2 border-b border-slate-100 px-3 py-2">
        <div className="flex items-center gap-2">
          <span className="h-4 w-1.5 rounded-full" style={{ background: accent }} />
          <span className="text-xs font-bold text-slate-700">{title}</span>
        </div>
        <span className="rounded-md bg-slate-100 px-2 py-0.5 text-[10px] font-semibold text-slate-600">
          Total {fmt(total)}
        </span>
      </div>

      <div style={{ width: "100%", height: 196 }}>
        <ResponsiveContainer>
          <BarChart data={data} margin={{ top: 22, right: 10, left: -18, bottom: 0 }}>
            <defs>
              {data.map((d, i) => (
                <linearGradient key={i} id={`${uid}-g${i}`} x1="0" y1="0" x2="0" y2="1">
                  <stop offset="0%" stopColor={d.value > 0 ? d.color : c.neutral} stopOpacity={i === maxIdx ? 1 : 0.85} />
                  <stop offset="100%" stopColor={d.value > 0 ? d.color : c.neutral} stopOpacity={i === maxIdx ? 0.6 : 0.4} />
                </linearGradient>
              ))}
            </defs>
            <CartesianGrid strokeDasharray="3 3" vertical={false} stroke={c.grid} />
            <XAxis
              dataKey="name"
              tick={{ fontSize: 10, fill: c.axis }}
              angle={-25}
              textAnchor="end"
              interval={0}
              height={70}
              tickLine={false}
              axisLine={{ stroke: c.axisLine }}
            />
            <YAxis
              tick={{ fontSize: 10, fill: c.axis }}
              width={34}
              axisLine={false}
              tickLine={false}
              allowDecimals={false}
            />
            <Tooltip cursor={{ fill: c.cursor }} content={<MiniTooltip total={total} />} />
            <Bar dataKey="value" radius={[5, 5, 0, 0]} maxBarSize={46} animationDuration={700} animationEasing="ease-out">
              <LabelList
                dataKey="value"
                position="top"
                formatter={(v: unknown) => (Number(v) > 0 ? fmt(Number(v)) : "0")}
                style={{ fontSize: 11, fontWeight: 700, fill: c.label }}
              />
              {data.map((d, i) => (
                <Cell key={i} fill={`url(#${uid}-g${i})`} stroke={d.value > 0 ? d.color : c.axisLine} strokeWidth={1} />
              ))}
            </Bar>
          </BarChart>
        </ResponsiveContainer>
      </div>
    </div>
  );
}
