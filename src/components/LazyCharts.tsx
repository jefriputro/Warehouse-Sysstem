"use client";

import dynamic from "next/dynamic";

/**
 * Pembungkus `next/dynamic` untuk semua grafik berbasis recharts.
 *
 * Pustaka recharts (± 409 KB) tadinya ikut terkirim di bundel awal setiap halaman
 * yang memuat grafik, sehingga halaman terasa berat saat dibuka. Dengan pembungkus
 * ini recharts baru diunduh sesaat setelah halaman aktif — grafik tetap tampil sama.
 *
 * `ssr: false` wajib ditempatkan di Client Component (lihat panduan Next: lazy-loading).
 */
function ChartSkeleton({ height }: { height: number }) {
  return <div className="w-full animate-pulse rounded-lg bg-slate-100" style={{ height }} />;
}

export const WhuTrendChart = dynamic(() => import("./WhuTrendChart").then((m) => m.WhuTrendChart), {
  ssr: false,
  loading: () => <ChartSkeleton height={260} />,
});

export const RecapBarChart = dynamic(() => import("./RecapBarChart").then((m) => m.RecapBarChart), {
  ssr: false,
  loading: () => <ChartSkeleton height={300} />,
});

export const SdaInOutChart = dynamic(() => import("./PlanInOutCharts").then((m) => m.SdaInOutChart), {
  ssr: false,
  loading: () => <ChartSkeleton height={384} />,
});

export const MiniBarChart = dynamic(() => import("./PlanInOutCharts").then((m) => m.MiniBarChart), {
  ssr: false,
  loading: () => <ChartSkeleton height={240} />,
});

export const MonthlyWhuChart = dynamic(() => import("./MonthlyWhuChart").then((m) => m.MonthlyWhuChart), {
  ssr: false,
  loading: () => <ChartSkeleton height={300} />,
});

export const TopItemsChart = dynamic(() => import("./TopItemsChart").then((m) => m.TopItemsChart), {
  ssr: false,
  loading: () => <ChartSkeleton height={320} />,
});
