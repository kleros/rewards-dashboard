// A link that someone typed into a Curate entry, when it is safe to follow: only
// a full http(s) address. Anything else could run code here or open a page of
// this site, so it is shown as text.
export function webLink(link: string): string | null {
  try {
    const url = new URL(link);
    return url.protocol === "http:" || url.protocol === "https:" ? url.href : null;
  } catch {
    return null;
  }
}
