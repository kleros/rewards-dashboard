import { useEffect, useState } from "react";
import styled from "styled-components";

import { ProgressState } from "utils/fetchSnapshots";

import { Panel } from "./Panel";

const Wrap = styled(Panel)<{ $compact: boolean }>`
  display: flex;
  flex-direction: column;
  justify-content: flex-end;
  min-height: ${({ $compact }) => ($compact ? 0 : 180)}px;
  padding: ${({ $compact }) => ($compact ? "20px 24px" : "28px")};
`;

const Row = styled.div`
  display: flex;
  flex-wrap: wrap;
  justify-content: space-between;
  gap: 4px 20px;
  margin-bottom: 12px;
  font-size: 14px;
  color: ${({ theme }) => theme.textSoft};
  font-variant-numeric: tabular-nums;

  b {
    font-weight: 600;
    color: ${({ theme }) => theme.text};
  }
`;

const Track = styled.div`
  height: 6px;
  overflow: hidden;
  border-radius: 3px;
  background: ${({ theme }) => theme.sunken};

  > div {
    height: 100%;
    border-radius: 3px;
    background: ${({ theme }) => theme.accent};
    transition: width 0.25s ease;
  }
`;

// One tile per file, filled as it arrives.
const Tiles = styled.div`
  display: grid;
  grid-template-columns: repeat(auto-fill, minmax(26px, 1fr));
  gap: 4px;
  margin-bottom: 28px;

  i {
    height: 26px;
    border-radius: 5px;
    background: ${({ theme }) => theme.sunken};
    transition: background 0.4s ease;
  }

  i[data-done="true"] {
    background: ${({ theme }) => theme.staking};
  }
`;

const FEWEST_TILES = 12; // fewer than this say more as a bar alone

interface FetchProgressProps {
  title: string;
  progress: ProgressState;
  unit?: string; // what is being counted, e.g. "snapshots"
  compact?: boolean;
}

export default function FetchProgress({ title, progress, unit = "", compact = false }: FetchProgressProps) {
  // Re-render every second so the estimate keeps ticking between files.
  const [, setTick] = useState(0);
  useEffect(() => {
    const id = setInterval(() => setTick((t) => t + 1), 1000);
    return () => clearInterval(id);
  }, []);

  const { done, total, current, startTime } = progress;
  const pct = total > 0 ? Math.round((done / total) * 100) : 0;

  let remaining = "";
  if (done > 0 && done < total) {
    const seconds = Math.ceil((((Date.now() - startTime) / 1000) * (total - done)) / done);
    remaining = seconds < 60 ? `about ${seconds} s left` : `about ${Math.floor(seconds / 60)} min ${seconds % 60} s left`;
  }

  return (
    <Wrap $compact={compact}>
      {!compact && total >= FEWEST_TILES && (
        <Tiles aria-hidden="true">
          {Array.from({ length: total }, (_, i) => (
            <i key={i} data-done={i < done} />
          ))}
        </Tiles>
      )}
      <Row>
        <b>{title}</b>
        <span>
          {unit && total > 0 ? `${done.toLocaleString()} of ${total.toLocaleString()} ${unit}` : current}
          {remaining && `, ${remaining}`}
        </span>
      </Row>
      <Track role="progressbar" aria-label={title} aria-valuenow={pct} aria-valuemin={0} aria-valuemax={100}>
        <div style={{ width: `${pct}%` }} />
      </Track>
    </Wrap>
  );
}
