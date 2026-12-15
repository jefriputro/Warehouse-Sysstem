"use client";

import { useEffect, useState } from "react";
import {
  Bar,
  BarChart,
  CartesianGrid,
  LabelList,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import { useChartColors } from "./theme";

export type TopItem = { code: string | null; description: string | null; qty: number };
export type TopItemGroup = { id: number; name: string; color: string; items: TopItem[] };

/** Deteksi layar sempit agar label sumbu tetap terbaca di HP. */
function useNarrow(maxWidth = 640) {
  const [narrow, setNarrow] = useState(false);
  useEffect(() => {
    const mq = window.matchMedia(`(max-width: ${maxWidth}px)`);
    const apply = () => setNarrow(mq.matches);
    apply();
    mq.addEventListener("change", apply);
    return () => mq.removeEventListener("change", apply);
  }, [maxWidth]);
  return narrow;
}

const compact = new Intl.NumberFormat("id-ID", { notation: "compact", maximumFractionDigits: 1 });
const full = new Intl.NumberFormat("id-ID");

const truncate = (text: string, max: number) =>
  text.length > max ? `${text.slice(0, max - 1)}…` : text;

/** Terangkan (amount > 0) atau gelapkan (amount < 0) warna hex. */
function shade(hex: string, amount: number): string {
  const c = hex.replace("#", "");
  if (c.length !== 6) return hex;
  const r = parseInt(c.slice(0, 2), 16);
  const g = parseInt(c.slice(2, 4), 16);
  const b = parseInt(c.slice(4, 6), 16);
  const adj = (v: number) => Math.round(Math.min(255, Math.max(0, v + 255 * amount)));
  return `rgb(${adj(r)}, ${adj(g)}, ${adj(b)})`;
}

type Face3DProps = {
  x?: number;
  y?: number;
  width?: number;
  height?: number;
  color?: string;
};

/** Batang bergaya 3D: bidang depan bergradasi + bidang atas & kanan (ekstrusi). */
function Bar3D({ x = 0, y = 0, width = 0, height = 0, color = "#64748B" }: Face3DProps) {
  if (width <= 0 || height <= 0) return null;

  const d = Math.min(8, Math.max(3, height * 0.34)); // kedalaman ekstrusi
  const gid = `b3d-${color.replace(/[^a-z0-9]/gi, "")}-${Math.round(x)}-${Math.round(y)}`;
  const top = shade(color, 0.42);
  const gloss = shade(color, 0.22);
  const base = shade(color, -0.02);
  const deep = shade(color, -0.18);
  const side = shade(color, -0.32);

  return (
    <g>
      <defs>
        <linearGradient id={gid} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor={gloss} />
          <stop offset="50%" stopColor={base} />
          <stop offset="100%" stopColor={deep} />
        </linearGradient>
      </defs>
      {/* Bidang atas (miring ke belakang-kanan) */}
      <polygon points={`${x},${y} ${x + d},${y - d} ${x + width + d},${y - d} ${x + width},${y}`} fill={top} />
      {/* Bidang kanan (sisi ekstrusi) */}
      <polygon
        points={`${x + width},${y} ${x + width + d},${y - d} ${x + width + d},${y + height - d} ${x + width},${y + height}`}
        fill={side}
      />
      {/* Bidang depan bergradasi */}
      <rect x={x} y={y} width={width} height={height} fill={`url(#${gid})`} stroke={deep} strokeWidth={0.5} />
    </g>
  );
}

/** Grafik batang 3D horizontal: 10 item teratas tiap gudang. */
export function TopItemsChart({ groups }: { groups: TopItemGroup[] }) {
  const narrow = useNarrow();
  return (
    <div className="grid grid-cols-1 gap-3 lg:grid-cols-2">
      {groups.map((g) => (
        <TopItemsCard key={g.id} group={g} narrow={narrow} />
      ))}
    </div>
  );
}

function TopItemsCard({ group, narrow }: { group: TopItemGroup; narrow: boolean }) {
  const c = useChartColors();
  const data = group.items.map((it) => ({
    label: it.description ?? it.code ?? "(tanpa nama)",
    code: it.code ?? "",
    qty: it.qty,
  }));
  const height = Math.max(180, data.length * (narrow ? 28 : 30) + 28);

  return (
    <div className="overflow-hidden rounded-lg border border-slate-300 bg-white">
      <div
        className="flex flex-wrap items-center justify-center gap-x-2 px-3 py-1.5 text-center text-xs font-bold uppercase tracking-wide text-white"
        style={{ background: group.color }}
      >
        <span>{group.name}</span>
        <span className="text-[10px] font-normal opacity-85">top {data.length} item</span>
      </div>

      {data.length ? (
        <div className="px-1 py-2" style={{ width: "100%", height }}>
          <ResponsiveContainer>
            <BarChart
              data={data}
              layout="vertical"
              margin={{ top: 8, right: 60, bottom: 4, left: 8 }}
              barCategoryGap="26%"
            >
              <CartesianGrid horizontal={false} strokeDasharray="3 3" stroke={c.grid} />
              <XAxis
                type="number"
                tick={{ fontSize: 10, fill: c.axis }}
                tickFormatter={(v) => compact.format(Number(v))}
              />
              <YAxis
                type="category"
                dataKey="label"
                width={narrow ? 96 : 158}
                interval={0}
                tick={{ fontSize: narrow ? 9 : 10, fill: c.label }}
                tickFormatter={(v) => truncate(String(v), narrow ? 13 : 22)}
              />
              <Tooltip
                cursor={{ fill: c.cursor }}
                contentStyle={{
                  background: c.tooltipBg,
                  border: `1px solid ${c.tooltipBorder}`,
                  borderRadius: 8,
                  fontSize: 11,
                  color: c.tooltipText,
                }}
                labelStyle={{ color: c.tooltipText }}
                itemStyle={{ color: c.tooltipText }}
                labelFormatter={(label, payload) => {
                  const code = (payload?.[0]?.payload as { code?: string } | undefined)?.code;
                  return code ? `${code} · ${String(label ?? "")}` : String(label ?? "");
                }}
                formatter={(v) => [full.format(Number(v)), "Qty"]}
              />
              <Bar
                dataKey="qty"
                fill={group.color}
                shape={<Bar3D color={group.color} />}
                animationBegin={0}
                animationDuration={950}
                animationEasing="ease-out"
              >
                <LabelList
                  dataKey="qty"
                  position="right"
                  offset={12}
                  formatter={(v) => full.format(Number(v))}
                  style={{ fontSize: 10, fill: c.labelMuted }}
                />
              </Bar>
            </BarChart>
          </ResponsiveContainer>
        </div>
      ) : (
        <div className="px-3 py-6 text-center text-[11px] text-slate-400">
          Belum ada data untuk tanggal ini.
        </div>
      )}
    </div>
  );
}
