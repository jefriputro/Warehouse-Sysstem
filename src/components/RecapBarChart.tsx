"use client";

import { useEffect, useState } from "react";
import {
  Bar,
  BarChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import { useChartColors } from "./theme";

export type RecapDatum = { name: string; pp: number; whu: number };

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

/** Grafik batang TOTAL PP (kapasitas) vs WHU per lokasi. */
export function RecapBarChart({ data }: { data: RecapDatum[] }) {
  const narrow = useNarrow();
  const c = useChartColors();
  if (!data.length) {
    return <div className="p-6 text-sm text-slate-400">Belum ada data pada periode ini.</div>;
  }
  return (
    <div style={{ width: "100%", height: narrow ? 340 : 300 }}>
      <ResponsiveContainer>
        <BarChart
          data={data}
          margin={{ top: 16, right: narrow ? 8 : 12, left: -12, bottom: 0 }}
          barCategoryGap={narrow ? "22%" : "10%"}
        >
          <CartesianGrid strokeDasharray="3 3" stroke={c.grid} />
          <XAxis
            dataKey="name"
            interval={0}
            angle={narrow ? -35 : 0}
            textAnchor={narrow ? "end" : "middle"}
            height={narrow ? 62 : 28}
            tickMargin={narrow ? 10 : 6}
            tick={{ fontSize: narrow ? 10 : 11, fill: c.axis }}
          />
          <YAxis tick={{ fontSize: 11, fill: c.axis }} width={46} />
          <Tooltip
            cursor={{ fill: c.cursor }}
            contentStyle={{
              background: c.tooltipBg,
              border: `1px solid ${c.tooltipBorder}`,
              borderRadius: 8,
              fontSize: 12,
              color: c.tooltipText,
            }}
            labelStyle={{ color: c.tooltipText }}
            itemStyle={{ color: c.tooltipText }}
            formatter={(v, n) => [
              Number(v ?? 0).toLocaleString("id-ID"),
              n === "pp" ? "Total PP" : "WHU",
            ]}
          />
          <Bar dataKey="pp" fill={c.neutral} radius={[4, 4, 0, 0]} animationDuration={750} animationEasing="ease-out" />
          <Bar dataKey="whu" fill="#3b82f6" radius={[4, 4, 0, 0]} animationDuration={750} animationEasing="ease-out" />
        </BarChart>
      </ResponsiveContainer>
    </div>
  );
}
