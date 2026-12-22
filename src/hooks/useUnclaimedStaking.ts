import { useCallback, useEffect, useState } from "react";

import { MERKLE_REDEEM } from "consts/index";
import type { StakingChain, StakingData } from "hooks/useStakingRewards";
import { fetchUnclaimed, Unclaimed } from "utils/stakingClaims";

export type UnclaimedState =
  | { phase: "checking" }
  | { phase: "error" }
  | { phase: "done"; mainnet: Unclaimed[]; gnosis: Unclaimed[] };

const CHAINS: StakingChain[] = ["mainnet", "gnosis"];

// What a wallet has not claimed yet, read from the chain on every visit. All or
// nothing: half an answer would look like the whole one.
export function useUnclaimedStaking(data: StakingData | null, wallet: string) {
  const [state, setState] = useState<UnclaimedState>({ phase: "checking" });
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    if (data === null) return;
    let current = true;
    setState({ phase: "checking" });
    Promise.all(CHAINS.map((chain) => fetchUnclaimed(data, chain, MERKLE_REDEEM[chain], wallet)))
      .then(([mainnet, gnosis]) => current && setState({ phase: "done", mainnet, gnosis }))
      .catch(() => current && setState({ phase: "error" }));
    return () => {
      current = false;
    };
  }, [data, wallet, attempt]);

  const retry = useCallback(() => setAttempt((n) => n + 1), []);
  return { state, retry };
}
