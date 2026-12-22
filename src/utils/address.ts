export const isAddress = (value: string): boolean => /^0x[0-9a-fA-F]{40}$/.test(value.trim());

export const walletPath = (address: string): string => `/wallet/${address.trim().toLowerCase()}`;

// The last wallets opened, kept in this browser only.
const RECENT_KEY = "recentWallets";
const RECENT_MAX = 5;

export function recentWallets(): string[] {
  try {
    const stored: unknown = JSON.parse(localStorage.getItem(RECENT_KEY) ?? "[]");
    return Array.isArray(stored) ? stored.filter((a): a is string => typeof a === "string" && isAddress(a)) : [];
  } catch {
    return [];
  }
}

export function rememberWallet(address: string) {
  try {
    const next = [address, ...recentWallets().filter((other) => other !== address)].slice(0, RECENT_MAX);
    localStorage.setItem(RECENT_KEY, JSON.stringify(next));
  } catch {
    // Storage can be blocked; recent wallets are only a convenience.
  }
}
