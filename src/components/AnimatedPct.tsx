"use client";

import { useEffect, useRef, useState } from "react";
import { fmtPct } from "@/lib/format";

type Props = {
  /** Rasio 0..1 (mis. 0.967 = 96,7%). */
  value: number | null;
  /** Jumlah angka di belakang koma. */
  digits?: number;
  /** Durasi animasi (ms). */
  duration?: number;
  /**
   * Nilai awal saat komponen pertama tampil (default 0 → efek hitung naik).
   * Isi dengan nilai saat ini agar tidak beranimasi saat pemuatan pertama,
   * hanya beranimasi saat nilainya berubah.
   */
  from?: number;
  className?: string;
  /** Teks pengganti ketika nilai null. */
  empty?: string;
};

/**
 * Angka persentase beranimasi: menghitung naik/turun dengan halus ketika
 * nilainya berubah (mis. saat periode/tanggal diganti) memakai rAF agar ringan.
 */
export function AnimatedPct({
  value,
  digits = 1,
  duration = 700,
  from = 0,
  className,
  empty = "—",
}: Props) {
  const [display, setDisplay] = useState<number>(from);
  const current = useRef<number>(from);

  useEffect(() => {
    if (value === null) return;
    const start = current.current;
    if (start === value) {
      setDisplay(value);
      return;
    }
    let raf = 0;
    const t0 = performance.now();
    const step = (now: number) => {
      const t = Math.min(1, (now - t0) / duration);
      const eased = 1 - Math.pow(1 - t, 3); // easeOutCubic
      const v = start + (value - start) * eased;
      current.current = v;
      setDisplay(v);
      if (t < 1) raf = requestAnimationFrame(step);
      else {
        current.current = value;
        setDisplay(value);
      }
    };
    raf = requestAnimationFrame(step);
    return () => cancelAnimationFrame(raf);
  }, [value, duration]);

  if (value === null) return <span className={className}>{empty}</span>;
  return <span className={className}>{fmtPct(display, digits)}</span>;
}
