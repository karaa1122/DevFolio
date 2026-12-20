const NUMBER = /\d+(?:[.,]\d+)*/g;
const numbersIn = (text: string) => (text.match(NUMBER) ?? []).map((n) => n.replace(/,/g, ''));

/**
 * Drops every sentence that states a number the source never mentions. The model
 * is told not to invent metrics; this makes sure of it.
 */
export function dropInventedNumbers(text: string, source: string): string {
  const known = new Set(numbersIn(source));
  return text
    .split(/(?<=[.!?])\s+/)
    .filter((sentence) => numbersIn(sentence).every((n) => known.has(n)))
    .join(' ')
    .trim();
}

/** Keeps only technologies the source names, so a stack can't be padded. */
export function keepKnownTerms(terms: string[], source: string): string[] {
  const squash = (s: string) => s.toLowerCase().replace(/[^a-z0-9+#]/g, '');
  const haystack = squash(source);
  return [...new Set(terms)].filter((t) => squash(t) && haystack.includes(squash(t)));
}

/** First paragraph of prose in a README, skipping badges, HTML, headings and code. */
export function firstParagraph(readme: string, max = 280): string {
  const prose = readme
    .replace(/```[\s\S]*?```/g, '')
    .replace(/<[^>]+>/g, '')
    .split(/\n\s*\n/)
    .map((block) =>
      block
        .replace(/!\[[^\]]*\]\([^)]*\)/g, '')
        .replace(/\[([^\]]*)\]\([^)]*\)/g, '$1')
        .replace(/[*_`]/g, '')
        .replace(/\s+/g, ' ')
        .trim(),
    )
    .find((block) => block.length >= 40 && !/^(#|>|[-+|]|\d+\.|\[)/.test(block));
  if (!prose || prose.length <= max) return prose ?? '';
  const cut = prose.slice(0, max);
  const end = Math.max(cut.lastIndexOf('. '), cut.lastIndexOf('! '), cut.lastIndexOf('? '));
  return end > 40 ? cut.slice(0, end + 1) : `${cut.slice(0, cut.lastIndexOf(' '))}…`;
}
