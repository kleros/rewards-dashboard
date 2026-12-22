interface SparklineProps {
  values: number[];
  highlight: number; // the month whose figure is printed beside it
  color: string;
}

// The shape of a program's months. A picture only: the full chart, with its
// scale and values, is one click away.
export default function Sparkline({ values, highlight, color }: SparklineProps) {
  const max = Math.max(...values, 1);
  const width = 120 / Math.max(values.length, 12);
  return (
    <svg viewBox="0 0 120 32" width="120" height="32" aria-hidden="true" style={{ display: "block" }}>
      {values.map((value, i) => (
        <rect
          key={i}
          x={120 - (values.length - i) * width}
          y={32 - (value / max) * 32}
          width={width * 0.7}
          height={(value / max) * 32}
          fill={color}
          opacity={i === highlight ? 1 : 0.4}
        />
      ))}
    </svg>
  );
}
