export const IPFS_GATEWAY = "https://cdn.kleros.link/ipfs/";
// Live snapshot list published by Kleros Court (same file the court's own
// staking-rewards page uses). There is no bundled fallback: if this endpoint
// is unreachable the Staking page shows its error state with a Retry button.
export const STAKING_SNAPSHOTS_URL = "https://court.kleros.io/snapshots.json";
export const PAGE_SIZE = 50;
// The PNK token contract on Ethereum mainnet, read at runtime for totalSupply()
// (see hooks/usePnkTotalSupply).
export const PNK_TOKEN_ADDRESS = "0x93ED3FBe21207Ec2E8f2d3c3de6e058Cb73BC04d";
// Keyless public JSON-RPC endpoints, tried in order until one answers
// (all of them verified to serve eth_call with Access-Control-Allow-Origin: *,
// 2026-12-22).
export const ETHEREUM_RPC_URLS = [
  "https://ethereum-rpc.publicnode.com",
  "https://eth.drpc.org",
  "https://rpc.mevblocker.io",
];
export const GNOSIS_RPC_URLS = [
  "https://rpc.gnosischain.com",
  "https://gnosis-rpc.publicnode.com",
  "https://gnosis.drpc.org",
];
// The contracts jurors claim Staking rewards from, as in kleros/court
// (src/components/claim-modal.js) and kleros/pnk-merkle-drop.
export const MERKLE_REDEEM = {
  mainnet: { contract: "0xdbc3088Dfebc3cc6A84B0271DaDe2696DB00Af38", rpcUrls: ETHEREUM_RPC_URLS },
  gnosis: { contract: "0xf1A9589880DbF393F32A5b2d5a0054Fa10385074", rpcUrls: GNOSIS_RPC_URLS },
};
export const COURT_URL = "https://court.kleros.io";
// Fallback when every RPC fails, used to contextualize all-time distributions.
// Matches the on-chain totalSupply() of PNK, verified 2026-07-30: 915,528,222 PNK.
export const PNK_TOTAL_SUPPLY_FALLBACK = 915_528_222n * 10n ** 18n;
export const FETCH_CONCURRENCY = 10;
export const WEI = 10n ** 18n;
