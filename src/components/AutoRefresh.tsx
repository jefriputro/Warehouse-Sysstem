"use client";

import { useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";

/**
 * Menyegarkan data sisi server (`router.refresh`) secara otomatis agar halaman
 * menampilkan hasil input terbaru tanpa perlu reload manual.
 * - Berkala setiap `intervalMs` (hanya saat tab sedang terlihat).
 * - Saat tab/window kembali mendapat fokus.
 */
export function AutoRefresh({ intervalMs = 10000 }: { intervalMs?: number }) {
  const router = useRouter();
  const [updatedAt, setUpdatedAt] = useState<string | null>(null);
  const timer = useRef<ReturnType<typeof setInterval> | null>(null);

  useEffect(() => {
    const refresh = () => {
      if (document.visibilityState !== "visible") return;
      router.refresh();
      setUpdatedAt(
        new Date().toLocaleTimeString("id-ID", {
          hour: "2-digit",
          minute: "2-digit",
          second: "2-digit",
        }),
      );
    };

    const start = () => {
      if (timer.current) return;
      timer.current = setInterval(refresh, intervalMs);
    };
    const stop = () => {
      if (timer.current) {
        clearInterval(timer.current);
        timer.current = null;
      }
    };

    const onVisibility = () => {
      if (document.visibilityState === "visible") {
        refresh();
        start();
      } else {
        stop();
      }
    };

    start();
    document.addEventListener("visibilitychange", onVisibility);
    window.addEventListener("focus", refresh);
    return () => {
      stop();
      document.removeEventListener("visibilitychange", onVisibility);
      window.removeEventListener("focus", refresh);
    };
  }, [router, intervalMs]);

  return (
    <span
      className="inline-flex items-center gap-1 text-[11px] text-slate-400"
      title="Data disegarkan otomatis mengikuti input WHU harian"
    >
      <span className="inline-block h-2 w-2 animate-pulse rounded-full bg-emerald-500" />
      Live{updatedAt ? ` · ${updatedAt}` : ""}
    </span>
  );
}
