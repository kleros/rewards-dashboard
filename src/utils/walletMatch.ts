// Finding a wallet by any part of its address: "0x5512", "9a2b", or the
// shortened form the tables show, "0x5512…9a2b".

export type Mark = [start: number, end: number];

export interface WalletMatch<T> {
  wallet: T;
  marks: Mark[]; // the parts of the address that matched
}

const SHORTENED = /^(?:0x)?([0-9a-f]*)(?:…|\.{2,})([0-9a-f]*)$/;
const PART = /^(?:0x)?([0-9a-f]*)$/;

// Every wallet that matches, those that start with the text first, then those
// that end with it. Null when the text can't be part of an address.
export function matchWallets<T extends { address: string }>(query: string, wallets: T[]): WalletMatch<T>[] | null {
  const text = query.trim().toLowerCase();
  if (text === "") return null;

  const shortened = text.match(SHORTENED);
  if (shortened) {
    const [, start, end] = shortened;
    return wallets
      .filter(({ address }) => address.startsWith(start, 2) && address.endsWith(end))
      .map((wallet) => ({
        wallet,
        marks: ([[2, 2 + start.length], [42 - end.length, 42]] as Mark[]).filter(([from, to]) => to > from),
      }));
  }

  const part = text.match(PART)?.[1];
  if (part === undefined) return null;
  const groups: WalletMatch<T>[][] = [[], [], []];
  for (const wallet of wallets) {
    const marks: Mark[] = [];
    for (let at = part ? wallet.address.indexOf(part, 2) : -1; at >= 0; at = wallet.address.indexOf(part, at + part.length)) {
      marks.push([at, at + part.length]);
    }
    if (part && marks.length === 0) continue;
    groups[wallet.address.startsWith(part, 2) ? 0 : wallet.address.endsWith(part) ? 1 : 2].push({ wallet, marks });
  }
  return groups.flat();
}
