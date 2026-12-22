import { useEffect, useState } from "react";

import { ETHEREUM_RPC_URLS, PNK_TOKEN_ADDRESS, PNK_TOTAL_SUPPLY_FALLBACK } from "consts/index";
import { ethCall } from "utils/rpc";

// totalSupply() — first 4 bytes of keccak256("totalSupply()").
const TOTAL_SUPPLY_SELECTOR = "0x18160ddd";

// The fetched value is shared by every overview section, so cache it at module
// level: one eth_call per page load, no matter how many components ask.
let cachedSupply: bigint | null = null;
let inflight: Promise<bigint> | null = null;

async function fetchTotalSupply(): Promise<bigint> {
  const supply = BigInt(await ethCall(ETHEREUM_RPC_URLS, PNK_TOKEN_ADDRESS, TOTAL_SUPPLY_SELECTOR));
  if (supply <= 0n) throw new Error("zero totalSupply");
  return supply;
}

// Live PNK totalSupply() from Ethereum mainnet. Renders start from the
// last-verified fallback constant and update in place once the chain answers;
// if every RPC fails the fallback simply stands.
export function usePnkTotalSupply(): bigint {
  const [supply, setSupply] = useState<bigint>(cachedSupply ?? PNK_TOTAL_SUPPLY_FALLBACK);

  useEffect(() => {
    if (cachedSupply !== null) return;
    let cancelled = false;
    inflight ??= fetchTotalSupply();
    inflight
      .then((wei) => {
        cachedSupply = wei;
        if (!cancelled) setSupply(wei);
      })
      .catch(() => {
        // Allow a retry on the next mount rather than pinning the failure.
        inflight = null;
      });
    return () => {
      cancelled = true;
    };
  }, []);

  return supply;
}
