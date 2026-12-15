"use client";

/** Dropdown lompat ke tanggal tertentu (navigasi via query string). */
export function DateJump({ dates, basePath }: { dates: string[]; basePath: string }) {
  return (
    <select
      className="inp py-1.5 w-auto"
      defaultValue=""
      onChange={(e) => {
        if (e.target.value) window.location.href = `${basePath}?date=${e.target.value}`;
      }}
    >
      <option value="">Tanggal tersedia…</option>
      {dates.map((d) => (
        <option key={d} value={d}>
          {d}
        </option>
      ))}
    </select>
  );
}
