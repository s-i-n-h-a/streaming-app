import type { ActivityEntry } from './activity';

type ExportOptions = {
  storage: Pick<Storage, 'getItem'>;
  request: typeof fetch;
  collectionHeaders: HeadersInit;
  activity: ActivityEntry[];
  titleIds: string[];
  preferences: Record<string, boolean>;
};

// Export only this browser's own data; browser identity tokens are never included.
export async function collectPrototypeData({ storage, request, collectionHeaders, activity, titleIds, preferences }: ExportOptions) {
  const getStored = (key: string) => {
    const value = storage.getItem(key);
    if (value === null) return null;
    try { return JSON.parse(value); } catch { return value; }
  };
  const getJson = async (path: string, headers?: HeadersInit) => {
    const response = await request(path, { headers });
    if (!response.ok) throw new Error('Could not access the local data server. Try again when it is running.');
    return response.json();
  };
  const identity = storage.getItem('discussion-browser-token');
  const [allCollections, commentGroups, privacy] = await Promise.all([
    getJson('/api/collections', collectionHeaders),
    identity ? Promise.all(titleIds.map(id => getJson(`/api/titles/${id}/comments`, { 'X-Discussion-Token': identity }).then(comments => ({ titleId: id, comments: comments.filter((comment: { mine: boolean }) => comment.mine) })))) : Promise.resolve([]),
    getJson('/api/collections/privacy', collectionHeaders),
  ]);
  return {
    exportedAt: new Date().toISOString(),
    scope: 'Data associated with this browser in the local prototype. Collections without recorded ownership are not included.',
    account: { email: getStored('prototype-account-email'), plan: getStored('prototype-plan'), familyProfiles: getStored('prototype-family-profiles'), profilePictures: getStored('prototype-profile-pictures'), paymentMethod: getStored('prototype-payment-method') },
    savedTitles: getStored('saved-library') ?? [],
    preferences,
    viewingActivity: activity,
    collections: allCollections.filter((item: { isMine: boolean }) => item.isMine),
    collectionPrivacy: privacy,
    comments: commentGroups.flatMap((group: { titleId: string; comments: object[] }) => group.comments.map(comment => ({ titleId: group.titleId, ...comment }))),
  };
}
