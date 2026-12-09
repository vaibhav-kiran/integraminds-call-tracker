const WORDS: Record<string, number> = {
  zero: 0, one: 1, two: 2, three: 3, four: 4, five: 5, six: 6, seven: 7, eight: 8, nine: 9, ten: 10,
  eleven: 11, twelve: 12, thirteen: 13, fourteen: 14, fifteen: 15, sixteen: 16, seventeen: 17,
  eighteen: 18, nineteen: 19, twenty: 20, thirty: 30, forty: 40, fifty: 50, sixty: 60, ninety: 90, half: 0.5,
};

export function wordsToDigits(text: string): string {
  return text
    .replace(/\b(\w+) and a half\b/gi, (m, w) => (w.toLowerCase() in WORDS ? `${WORDS[w.toLowerCase()] + 0.5}` : m))
    .replace(/\b(twenty|thirty|forty|fifty|sixty|ninety)[\s-](one|two|three|four|five|six|seven|eight|nine)\b/gi,
      (_, a, b) => `${WORDS[a.toLowerCase()] + WORDS[b.toLowerCase()]}`)
    .replace(new RegExp(`\\b(${Object.keys(WORDS).join("|")})\\b`, "gi"), (w) => `${WORDS[w.toLowerCase()]}`);
}

export const num = (s: string) => parseFloat(s.replace(/,/g, ""));

export function fmt(n: number) {
  return Number.isInteger(n) ? `${n}` : n.toFixed(1).replace(/\.0$/, "");
}
