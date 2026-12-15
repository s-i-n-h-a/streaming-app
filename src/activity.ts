export type ActivityEntry = { id: string; title: string; category: string; genre: string; episode: number | null; playedAt: string };

export function parseActivity(raw: string | null): ActivityEntry[] {
  try {
    const saved: unknown = JSON.parse(raw || '[]');
    if (!Array.isArray(saved)) return [];
    return saved.filter((entry): entry is ActivityEntry => entry && typeof entry.id === 'string' && typeof entry.title === 'string' && typeof entry.category === 'string' && typeof entry.genre === 'string' && (entry.episode === null || typeof entry.episode === 'number') && typeof entry.playedAt === 'string' && !Number.isNaN(Date.parse(entry.playedAt)));
  } catch { return []; }
}

export function addActivity(current: ActivityEntry[], entry: ActivityEntry): ActivityEntry[] {
  return [entry, ...current.filter(item => item.id !== entry.id || item.episode !== entry.episode)].slice(0, 200);
}

type CatalogueTitle = { id: string; genre: string };

export function recommendTitles<T extends CatalogueTitle>(
  catalogue: T[],
  activity: ActivityEntry[],
): T[] {
  const genresByTitle = new Map(catalogue.map(title => [title.id, title.genre.trim().toLowerCase()]));
  const watched = new Set<string>();
  const genreWeights = new Map<string, number>();
  const recentFirst = [...activity].sort((a, b) => Date.parse(b.playedAt) - Date.parse(a.playedAt));

  for (const { id } of recentFirst) {
    if (watched.has(id) || !genresByTitle.has(id)) continue;
    watched.add(id);
    const genre = genresByTitle.get(id);
    // Count each title once, giving the most recently watched titles more weight.
    if (genre) genreWeights.set(genre, (genreWeights.get(genre) ?? 0) + 1 / watched.size);
  }

  const score = (title: T) => genreWeights.get(genresByTitle.get(title.id) ?? '') ?? 0;
  return catalogue.filter(title => !watched.has(title.id)).sort((a, b) => score(b) - score(a));
}
