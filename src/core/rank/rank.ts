interface Rankable {
  id: string;
  overall?: number;
}

export function rank<T extends Rankable>(items: T[]): (T & { rank?: number })[] {
  const scored = items.filter((i) => i.overall !== undefined).sort((a, b) => b.overall! - a.overall!);
  const unscored = items.filter((i) => i.overall === undefined);
  return [...scored.map((i, n) => ({ ...i, rank: n + 1 })), ...unscored.map((i) => ({ ...i, rank: undefined }))];
}
