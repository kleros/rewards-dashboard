import styled from "styled-components";

import { Panel } from "./Panel";

const Grid = styled(Panel).attrs({ as: "dl" })`
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(186px, 1fr));
  gap: 18px 24px;
  padding: 20px 24px;

  dt {
    font-size: 13px;
    color: ${({ theme }) => theme.textFaint};
  }

  dd {
    font-size: 18px;
    font-weight: 650;
    letter-spacing: -0.01em;
  }

  @media (max-width: 480px) {
    grid-template-columns: 1fr 1fr;
    padding: 16px;

    dd {
      font-size: 16px;
    }
  }
`;

export interface Stat {
  label: string;
  value: string;
}

export default function StatsRow({ stats }: { stats: Stat[] }) {
  return (
    <Grid>
      {stats.map(({ label, value }) => (
        <div key={label}>
          <dt>{label}</dt>
          <dd>{value}</dd>
        </div>
      ))}
    </Grid>
  );
}
