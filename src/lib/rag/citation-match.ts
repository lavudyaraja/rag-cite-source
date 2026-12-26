const words = (text: string) => new Set(text.toLowerCase().match(/[\p{L}\p{N}]{3,}|\p{N}+/gu) ?? []);

/**
 * Finds the sentence in `source` that best supports `claim`, by shared words.
 * Returns null when nothing overlaps enough, so a weak match is never highlighted.
 */
export function findSupportingSentence(source: string, claim: string): string | null {
  const wanted = words(claim);
  if (wanted.size === 0) return null;

  let best: string | null = null;
  let bestScore = 0;
  for (const part of source.split(/(?<=[.!?])\s+|\n+/)) {
    const sentence = part.trim();
    const have = words(sentence);
    if (have.size < 3) continue;
    let shared = 0;
    for (const word of wanted) if (have.has(word)) shared++;
    // Reward covering the claim, and slightly prefer tight sentences.
    const score = shared / wanted.size + (0.25 * shared) / have.size;
    if (score > bestScore) {
      bestScore = score;
      best = sentence;
    }
  }
  return bestScore >= 0.35 ? best : null;
}
