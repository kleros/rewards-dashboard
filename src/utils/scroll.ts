// Brings an element on screen, without the glide for people who asked for less motion.
export function scrollToElement(element: Element | null | undefined) {
  const still = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  element?.scrollIntoView({ behavior: still ? "auto" : "smooth", block: "start" });
}
