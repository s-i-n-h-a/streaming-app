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
