"use client";

import { useEffect, useState } from "react";

const timeFmt = new Intl.DateTimeFormat("id-ID", {
  hour: "2-digit",
  minute: "2-digit",
  second: "2-digit",
  hour12: false,
  timeZone: "Asia/Jakarta",
});

const dateFmt = new Intl.DateTimeFormat("id-ID", {
  weekday: "long",
  day: "2-digit",
  month: "short",
  year: "numeric",
  timeZone: "Asia/Jakarta",
});

/**
 * Jam Waktu Indonesia Barat (Asia/Jakarta, UTC+7) yang berdetak tiap detik.
 * Placeholder "--:--:--" dipakai saat render pertama untuk menghindari
 * ketidakcocokan hidrasi antara server dan klien.
 */
export function WibClock({ compact = false }: { compact?: boolean }) {
  const [now, setNow] = useState<Date | null>(null);

  useEffect(() => {
    setNow(new Date());
    const id = setInterval(() => setNow(new Date()), 1000);
    return () => clearInterval(id);
  }, []);

  const time = now ? timeFmt.format(now) : "--:--:--";

  if (compact) {
    return (
      <span
        className="font-mono text-xs font-semibold tabular-nums text-slate-200"
        title={now ? dateFmt.format(now) : "Waktu Indonesia Barat"}
      >
        {time}
        <span className="ml-1 text-[9px] font-normal text-slate-400">WIB</span>
      </span>
    );
  }

  return (
    <div className="rounded-lg bg-slate-800/60 px-3 py-2">
      <div className="text-[10px] font-semibold uppercase tracking-wide text-slate-400">
        Waktu Indonesia Barat
      </div>
      <div className="font-mono text-xl font-bold tabular-nums text-slate-100">{time}</div>
      <div className="text-[10px] text-slate-400">
        {now ? dateFmt.format(now) : "—"}
      </div>
    </div>
  );
}
