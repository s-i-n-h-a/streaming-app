export type TitleMetadata = {
  year: string;
  genre: string;
  runtimeMinutes?: number;
};

export function formatTitleMetadata({ year, genre, runtimeMinutes }: TitleMetadata) {
  const runtime = runtimeMinutes == null
    ? 'Runtime unknown'
    : runtimeMinutes < 1 ? '<1 min' : `${Math.round(runtimeMinutes)} min`;
  return [year || 'Year unknown', genre || 'Genre unknown', runtime].join(' · ');
}
