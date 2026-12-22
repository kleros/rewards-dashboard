import styled from "styled-components";

import { formatPNK } from "utils/format";

const Decimals = styled.span`
  font-weight: 450;
  color: ${({ theme }) => theme.textFaint};
`;

const None = styled.span`
  color: ${({ theme }) => theme.textFaint};
`;

// A PNK amount in a table: full precision, with the decimals quieter than the
// digits people compare, and a dash for nothing.
export default function Amount({ wei }: { wei: bigint }) {
  if (wei === 0n) return <None>—</None>;
  const [whole, decimals] = formatPNK(wei).split(".");
  return (
    <>
      {whole}
      <Decimals>.{decimals}</Decimals>
    </>
  );
}
