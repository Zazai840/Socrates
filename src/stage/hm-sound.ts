/**
 * The inquisitive "hm" that plays with every Thought Bubble from Socrates Jr.
 *
 * Three recorded variants live in `public/sfx/` (see the README there). Each
 * call picks one at random, never the same one twice in a row, so the sound
 * stays small and does not get annoying. Playback is best effort: a missing
 * file or a browser that blocks autoplay is logged and ignored.
 */

const VARIANTS = ["/sfx/hm-1.mp3", "/sfx/hm-2.mp3", "/sfx/hm-3.mp3"];

const TAG = "[hm]";

let previous = -1;

/** A random variant index, different from the previous one when there is more than one. */
function pickVariant(): number {
  if (previous < 0 || VARIANTS.length < 2) {
    // First pick, or nothing else to choose from.
    previous = Math.floor(Math.random() * VARIANTS.length);
    return previous;
  }
  // Pick among the other variants: shift past the previous one.
  let next = Math.floor(Math.random() * (VARIANTS.length - 1));
  if (next >= previous) next += 1;
  previous = next;
  return next;
}

export function playHm(): void {
  if (typeof Audio === "undefined") return; // server render
  const src = VARIANTS[pickVariant()];
  console.info(`${TAG} playing ${src}`);
  new Audio(src).play().catch((error: unknown) => {
    const reason =
      error instanceof Error ? `${error.name}: ${error.message}` : String(error);
    console.warn(
      `${TAG} could not play ${src} (missing file or autoplay blocked)`,
      reason,
    );
  });
}
