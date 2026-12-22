import { useTheme } from "styled-components";

// A small mark for an address, so the same wallet is recognizable across rows
// and pages: the six facets of a hexagon, shaded from the address's digits.
const CORNERS = Array.from({ length: 6 }, (_, i) => {
  const angle = (Math.PI / 3) * i - Math.PI / 2;
  return `${(8 + 7.5 * Math.cos(angle)).toFixed(2)},${(8 + 7.5 * Math.sin(angle)).toFixed(2)}`;
});

export default function Identicon({ address, size = 18 }: { address: string; size?: number }) {
  const theme = useTheme();
  const digit = (i: number) => parseInt(address[2 + i] ?? "0", 16) || 0;
  const hues = [theme.staking, theme.curate, theme.poh, theme.seriesC];
  const main = hues[digit(0) % 4];
  const second = hues[(digit(0) + 1 + (digit(1) % 3)) % 4];
  return (
    <svg width={size} height={size} viewBox="0 0 16 16" aria-hidden="true" style={{ flexShrink: 0 }}>
      {CORNERS.map((corner, i) => (
        <polygon
          key={corner}
          points={`8,8 ${corner} ${CORNERS[(i + 1) % 6]}`}
          fill={digit(8 + i) % 3 === 0 ? second : main}
          opacity={0.25 + (digit(2 + i) / 15) * 0.75}
        />
      ))}
    </svg>
  );
}
