import { RefObject, useEffect, useRef, useState } from "react";

// Measure a container's width with a ResizeObserver so SVG charts render at
// real pixel size (stretching a viewBox with preserveAspectRatio="none" would
// distort the axis text).
export function useMeasuredWidth(): [RefObject<HTMLDivElement>, number] {
  const ref = useRef<HTMLDivElement>(null);
  const [width, setWidth] = useState(0);
  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const observer = new ResizeObserver((entries) => {
      const w = entries[0]?.contentRect.width ?? 0;
      // No width means hidden for a moment, not a chart to take down.
      setWidth((prev) => (w === 0 || Math.abs(prev - w) < 1 ? prev : w));
    });
    observer.observe(el);
    return () => observer.disconnect();
  }, []);
  return [ref, width];
}

// Round y-axis ticks to clean numbers: pick a 1/2/2.5/5 x 10^k step aiming for
// ~`target` gridlines, and extend the max up to the next step boundary.
export function niceTicks(maxValue: number, target = 4): { max: number; ticks: number[] } {
  if (!(maxValue > 0)) return { max: 1, ticks: [0, 1] };
  const rough = maxValue / target;
  const power = 10 ** Math.floor(Math.log10(rough));
  const step = [1, 2, 2.5, 5, 10].map((m) => m * power).find((s) => s >= rough) ?? 10 * power;
  const max = Math.ceil(maxValue / step) * step;
  const ticks = [];
  for (let v = 0; v <= max + step / 2; v += step) ticks.push(v);
  return { max, ticks };
}

// "300K" / "1.2M" style axis labels.
export function fmtCompact(value: number): string {
  if (value === 0) return "0";
  if (Math.abs(value) >= 1e6) {
    const m = value / 1e6;
    return `${Number.isInteger(m) ? m : m.toFixed(1)}M`;
  }
  if (Math.abs(value) >= 1e3) {
    const k = value / 1e3;
    return `${Number.isInteger(k) ? k : k.toFixed(1)}K`;
  }
  return String(Math.round(value));
}

export function fmtWhole(value: number): string {
  return Math.round(value).toLocaleString("en-US");
}

export function hexToRgba(hex: string, alpha: number): string {
  const n = parseInt(hex.slice(1), 16);
  return `rgba(${(n >> 16) & 255}, ${(n >> 8) & 255}, ${n & 255}, ${alpha})`;
}

// Year label under the first column and under every January.
export function isYearTick(label: string, index: number): boolean {
  return index === 0 || /^\d{4}-01$/.test(label);
}

export const yearOf = (label: string): string => label.split("-")[0] ?? label;

// Rounded-top column path: rounded at the data end, square at the baseline.
export function columnPath(x: number, y: number, width: number, height: number, radius: number): string {
  const r = Math.max(0, Math.min(radius, width / 2, height));
  return [
    `M${x.toFixed(1)} ${(y + r).toFixed(1)}`,
    `a${r} ${r} 0 0 1 ${r} -${r}`,
    `h${(width - 2 * r).toFixed(1)}`,
    `a${r} ${r} 0 0 1 ${r} ${r}`,
    `v${(height - r).toFixed(1)}`,
    `h-${width.toFixed(1)}`,
    "z",
  ].join(" ");
}
