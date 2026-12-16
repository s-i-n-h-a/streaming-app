import { accountRequest, type Account, type ViewerData } from './Accounts';
import Chevron from './Chevron';
import CloseButton from './CloseButton';
import ViewingActivity from './ViewingActivity';
import { addActivity, parseActivity, recommendTitles } from './activity';
import type { ActivityEntry } from './activity';
import Switch from './Switch';
import CollectionPrivacy from './CollectionPrivacy';
import MembershipPage, { planPrices } from './MembershipPage';
import type { Plan } from './MembershipPage';
import AddToCollection from './AddToCollection';
import Discussion from './Discussion';
import { formatTitleMetadata, type TitleMetadata } from './titleMetadata';
import Collections from './Collections';
import CompressionStats from './CompressionStats';
import Artwork from './Artwork';
import type { Cover } from './Artwork';
import { useNoiseCaptionPrompt } from './useNoiseCaptionPrompt';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useMediaPlayback } from './mediaPlayback';
import type { CatalogEntry, ResumePosition } from './mediaPlayback';
import { useWatchTogether } from './useWatchTogether';

type VideoQuality = 'auto' | '1080p' | '720p' | '480p' | '360p';
type Section = 'Home' | 'Movies' | 'Series' | 'My Library' | 'Explore collections';
type AccountTab = 'Overview' | 'Membership' | 'Devices' | 'Privacy';
type IconName = 'bookmark' | 'captions' | 'card' | 'check' | 'close' | 'devices' | 'fullscreen' | 'fullscreen-exit' | 'menu' | 'next' | 'pause' | 'play' | 'search' | 'settings' | 'shield' | 'sliders' | 'volume' | 'watch-together';

type FullscreenVideo = HTMLVideoElement & { webkitEnterFullscreen?: () => void; webkitDisplayingFullscreen?: boolean };
const PLAYER_IDLE_MS = 3000;
const PLAYER_NOTICE_MS = 4000;

const iconPaths: Record<IconName, React.ReactNode> = {
  bookmark: <path d="M6 4h12v17l-6-4-6 4V4Z" />,
  captions: <><rect x="3" y="5" width="18" height="14" rx="2" /><path d="M7 10h4M7 14h6M15 10h2M15 14h2" /></>,
  card: <><rect x="3" y="5" width="18" height="14" rx="2" /><path d="M3 10h18M7 15h3" /></>,
  check: <path d="m5 12 4 4L19 6" />,
  close: <path d="m5 5 14 14M19 5 5 19" />,
  devices: <><rect x="3" y="4" width="14" height="11" rx="1" /><path d="M8 20h4M10 15v5M19 9h2v11h-6v-3" /></>,
  'watch-together': <><circle cx="9" cy="8" r="3" /><path d="M3 19v-2a4 4 0 0 1 4-4h4a4 4 0 0 1 4 4v2M16 5.2a3 3 0 0 1 0 5.6M17 13a4 4 0 0 1 4 4v2" /></>,
  fullscreen: <path d="M9 4H4v5m11-5h5v5M4 15v5h5m11-5v5h-5" />,
  'fullscreen-exit': <path d="M4 9h5V4m11 5h-5V4M4 15h5v5m11-5h-5v5" />,
  menu: <path d="M4 7h16M4 12h16M4 17h16" />,
  next: <><path d="m6 5 9 7-9 7V5Z" /><path d="M18 5v14" /></>,
  pause: <path d="M8 5v14M16 5v14" />,
  play: <path d="m8 5 11 7-11 7V5Z" />,
  search: <><circle cx="11" cy="11" r="7" /><path d="m20 20-4-4" /></>,
  settings: <><circle cx="12" cy="12" r="3" /><path d="M19 12h3M2 12h3M12 5V2M12 22v-3M17 7l2-2M5 19l2-2M17 17l2 2M5 5l2 2" /></>,
  shield: <><path d="M12 3 4 6v5c0 5 3.4 8.5 8 10 4.6-1.5 8-5 8-10V6l-8-3Z" /><path d="m9 12 2 2 4-5" /></>,
  sliders: <><path d="M4 7h5M15 7h5M4 17h8M18 17h2" /><circle cx="12" cy="7" r="3" /><circle cx="15" cy="17" r="3" /></>,
  volume: <><path d="M5 10H2v4h3l4 4V6l-4 4Z" /><path d="M13 9c1.5 1.5 1.5 4.5 0 6M16 6c3.5 3.5 3.5 8.5 0 12" /></>,
};

function Icon({ name, size = 20 }: { name: IconName; size?: number }) {
  return <svg aria-hidden="true" width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">{iconPaths[name]}</svg>;
}

const artwork = (name: string): Cover => ({ low: `/artwork/optimized/${name}-low.webp`, standard: `/artwork/optimized/${name}-standard.webp` });
const catalogueArtwork: Record<string, Cover> = {
  'vid-01': artwork('big-buck-bunny'),
  'vid-02': artwork('sintel'),
  'vid-03': artwork('caminandes'),
  'vid-04': artwork('coffee-run'),
  'vid-05': artwork('tears-of-steel'),
  'vid-06': artwork('daily-dweebs'),
  'vid-07': artwork('spring'),
};

const publisherLinks: Record<string, string> = {
  'vid-01': 'https://studio.blender.org/projects/big-buck-bunny/',
  'vid-02': 'https://studio.blender.org/projects/sintel/',
  'vid-03': 'https://studio.blender.org/projects/caminandes-2/',
  'vid-04': 'https://studio.blender.org/projects/coffee-run/',
  'vid-05': 'https://studio.blender.org/projects/tears-of-steel/',
  'vid-06': 'https://studio.blender.org/projects/dailydweebs/',
  'vid-07': 'https://studio.blender.org/projects/spring/',
};

const catalogueTitles = [
  {
    id: 'vid-01', category: 'Film', title: 'Big Buck Bunny', runtimeMinutes: 10, year: '2008', genre: 'Animation',
    description: 'A gentle rabbit takes on three forest bullies.',
    synopsis: 'Big Buck Bunny wants nothing more than a quiet day among the butterflies. When Frankie the squirrel and his two friends turn their pranks on him and the other creatures in the forest, the usually gentle rabbit has had enough. He trades his peaceful routine for an elaborate plan to give the trio a taste of their own tricks.',
    shade: 'from-zinc-200 to-zinc-950', progress: 38,
  },
  {
    id: 'vid-02', category: 'Film', title: 'Sintel', runtimeMinutes: 15, year: '2010', genre: 'Fantasy',
    synopsis: 'A young traveler named Sintel nurses an injured baby dragon back to health and calls him Scales. When a larger dragon carries him away, she sets out alone to find him. Her search takes her across harsh landscapes and deep into the mountains, where finding Scales will ask more of her than simply surviving the journey.',
    shade: 'from-zinc-400 to-black', progress: 67,
  },
  {
    id: 'vid-05', category: 'Film', title: 'Tears of Steel', runtimeMinutes: 12, year: '2012', genre: 'Sci-Fi',
    synopsis: 'In a future Amsterdam threatened by robots, a small resistance team tries to stop the catastrophe by recreating a meeting from the past. The plan centers on a conversation between an aspiring astronaut and a robotics engineer, whose relationship may hold the key to the present crisis. The short pairs live action with computer generated robots and cityscapes.',
    shade: 'from-zinc-300 to-zinc-800', progress: 14,
  },
  {
    id: 'vid-07', category: 'Film', title: 'Spring', runtimeMinutes: 8, year: '2019', genre: 'Fantasy',
    synopsis: 'A young shepherd and her dog venture into the mountains at the end of a long winter. There, she must face ancient spirits to bring the next season to the valley. With no dialogue, the film tells its story through the pair’s movements, the sounds of the landscape, and the first signs of the world waking up.',
    shade: 'from-zinc-200 to-zinc-950', progress: 29,
  },
  {
    id: 'vid-03', category: 'Series', title: 'Caminandes', runtimeMinutes: 2, year: '2013', genre: 'Animation',
    synopsis: 'In Gran Dillama, Koro the llama spots something tasty on the other side of a fence. What should be a simple snack turns into a stubborn contest with the fence, and an armadillo offers an unexpected clue about the way through. The episode uses physical comedy and the wide Patagonian landscape to make a tiny problem feel enormous.',
    shade: 'from-zinc-100 to-zinc-700', progress: 22,
  },
  {
    id: 'vid-04', category: 'Film', title: 'Coffee Run', runtimeMinutes: 3, year: '2020', genre: 'Animation',
    synopsis: 'A cup of coffee sends a young woman racing through memories of a relationship. Each new setting brings up a different part of their time together, from small shared pleasures to difficult moments. The short borrows the movement of a side-scrolling game to keep her running even as the places and emotions around her change.',
    shade: 'from-zinc-700 to-black', progress: 51,
  },
  {
    id: 'vid-06', category: 'Film', title: 'The Daily Dweebs', runtimeMinutes: 1, year: '2017', genre: 'Comedy',
    synopsis: 'Dixey is a pet dog in a tidy 1950s American suburb, where an ordinary moment can turn into a big drama. The pilot follows his quick changes of mood as curiosity and excitement take over. Lively expressions and precisely timed physical gags tell the story in just over a minute.',
    shade: 'from-zinc-500 to-zinc-950', progress: 44,
  },
] satisfies Title[];
type Title = TitleMetadata & {
  id: string;
  title: string;
  category: 'Film' | 'Series';
  description?: string;
  synopsis: string;
  shade: string;
  progress: number;
  episodes?: number;
};

const genresBySection: Partial<Record<Section, string[]>> = {
  Movies: ['Action', 'Adventure', 'Animation', 'Comedy', 'Crime', 'Documentary', 'Drama', 'Family', 'Fantasy', 'History', 'Horror', 'Music', 'Mystery', 'Romance', 'Sci-Fi', 'Thriller', 'War', 'Western'],
  Series: ['Action', 'Adventure', 'Animation', 'Comedy', 'Crime', 'Documentary', 'Drama', 'Family', 'Fantasy', 'History', 'Horror', 'Kids', 'Mystery', 'Reality', 'Romance', 'Sci-Fi', 'Thriller'],
};

const pillControl = 'pill-control h-10 rounded-full border border-[#eeeeee]/30 bg-transparent text-[#eeeeee]';
const recommendationShelf = 'Recommended for you';

const formatTime = (ms: number) => `${Math.floor(ms / 60000)}:${String(Math.floor(ms / 1000) % 60).padStart(2, '0')}`;

const spokenTime = (ms: number) => {
  const minutes = Math.floor(ms / 60_000);
  const seconds = Math.floor(ms / 1000) % 60;
  const secondsText = `${seconds} ${seconds === 1 ? 'second' : 'seconds'}`;
  return minutes ? `${minutes} ${minutes === 1 ? 'minute' : 'minutes'} ${secondsText}` : secondsText;
};

export default function App() {
  const [initialParams] = useState(() => new URLSearchParams(window.location.search));
  const watchRoomParam = initialParams.get('watch');
  const initialWatchTitle = watchRoomParam ? initialParams.get('watchTitle') : null;
  const initialWatchTitleEntry = initialWatchTitle
    ? catalogueTitles.find(entry => entry.id === initialWatchTitle) ?? null
    : null;
  const [watchTitleParam, setWatchTitleParam] = useState<string | null>(initialWatchTitle);
  const watchAutoOpenTried = useRef(Boolean(initialWatchTitleEntry));
  const [section, setSection] = useState<Section>(() => { const params = new URLSearchParams(window.location.search); return params.has('explore') ? 'Explore collections' : params.has('collection') ? 'My Library' : 'Home'; });
  const [navScrolled, setNavScrolled] = useState(() => window.scrollY > 24);
  useEffect(() => {
    const updateNavigation = () => setNavScrolled(window.scrollY > 24);
    window.addEventListener('scroll', updateNavigation, { passive: true });
    return () => window.removeEventListener('scroll', updateNavigation);
  }, []);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const mobileDialog = useRef<HTMLDialogElement>(null);
  const mainRef = useRef<HTMLElement>(null);
  const [collectionOpen, setCollectionOpen] = useState(() => new URLSearchParams(window.location.search).has('collection'));
  const [query, setQuery] = useState('');
  const [genreFilter, setGenreFilter] = useState('All genres');
  const [detail, setDetail] = useState<Title | null>(null);
  const [collectionPrompt, setCollectionPrompt] = useState<Title | null>(null);
  const [selectedEpisode, setSelectedEpisode] = useState(1);
  const [episodePicker, setEpisodePicker] = useState<Title | null>(null);
  const [accountOpen, setAccountOpen] = useState(false);
  const [account, setAccount] = useState<Account | null>(null);
  const [recommendationIds, setRecommendationIds] = useState<string[] | null>(null);
  const [historyVersion, setHistoryVersion] = useState(0);
  const [syncError, setSyncError] = useState('');
  const viewingWrites = useRef(Promise.resolve());
  const lastProgress = useRef({ key: '', time: 0 });
  const [accountTab, setAccountTab] = useState<AccountTab | null>('Overview');
  const [accountNotice, setAccountNotice] = useState('');
  const [accountEmail, setAccountEmail] = useState(() => {
    try { return localStorage.getItem('prototype-account-email') || 'alex@example.com'; } catch { return 'alex@example.com'; }
  });
  const [emailDraft, setEmailDraft] = useState('');
  const [editingEmail, setEditingEmail] = useState(false);
  const [editingProfile, setEditingProfile] = useState<number | null>(null);
  const [profileNameDraft, setProfileNameDraft] = useState('');
  const [removingProfile, setRemovingProfile] = useState<number | null>(null);
  const [plan, setPlan] = useState<Plan>(() => {
    try { const saved = localStorage.getItem('prototype-plan'); return saved === 'Basic' || saved === 'Standard' || saved === 'Family' ? saved : 'Family'; } catch { return 'Family'; }
  });
  const [library, setLibrary] = useState<string[]>(() => {
    try {
      const saved = localStorage.getItem('saved-library');
      if (saved !== null) {
        const parsed: unknown = JSON.parse(saved);
        if (Array.isArray(parsed)) return parsed.filter((id): id is string => typeof id === 'string' &&
          (catalogueTitles.some(item => item.id === id) || /^local-video-[0-9a-f]{24}$/.test(id)));
      }
    } catch { /* Continue with the prototype's initial saved titles. */ }
    return ['vid-03'];
  });
  const [watchPositions, setWatchPositions] = useState<Record<string, { time: number; duration: number }>>(() => {
    try { return JSON.parse(localStorage.getItem('watch-positions') || '{}'); } catch { return {}; }
  });
  const [activity, setActivity] = useState<ActivityEntry[]>(() => {
    try { return parseActivity(localStorage.getItem('viewing-activity')); } catch { return []; }
  });
  const [twoStep, setTwoStep] = useState(false);
  const [autoplay, setAutoplay] = useState(true);
  const [marketing, setMarketing] = useState(false);
  const [activeDevices, setActiveDevices] = useState([
    { id: 1, name: 'Chrome on Mac', detail: 'Current device · Lisbon, PT', current: true },
    { id: 2, name: 'Living room TV', detail: 'Last active 2 hours ago', current: false },
    { id: 3, name: 'Mia’s tablet', detail: 'Last active yesterday', current: false },
  ]);
  const [listView, setListView] = useState('');
  const [profiles, setProfiles] = useState<{ id: number; name: string; child: boolean }[]>(() => {
    try {
      const saved = localStorage.getItem('prototype-family-profiles');
      if (saved) {
        const parsed: unknown = JSON.parse(saved);
        if (Array.isArray(parsed) && parsed.every(item => item && typeof item.id === 'number' && typeof item.name === 'string' && typeof item.child === 'boolean')) return parsed;
      }
    } catch { /* Use the example profiles if storage is unavailable. */ }
    return [
      { id: 1, name: 'Alex', child: false },
      { id: 2, name: 'Mia', child: true },
      { id: 3, name: 'Leo', child: true },
    ];
  });
  const [activeProfileId, setActiveProfileId] = useState(() => {
    try {
      const saved = Number(localStorage.getItem('prototype-active-profile'));
      return Number.isInteger(saved) && saved > 0 ? saved : 1;
    } catch { return 1; }
  });
  const selectedProfile = profiles.find(profile => profile.id === activeProfileId) ?? profiles[0];
  const [profilePictures, setProfilePictures] = useState<Record<number, string>>(() => {
    try {
      const saved: unknown = JSON.parse(localStorage.getItem('prototype-profile-pictures') || '{}');
      if (saved && typeof saved === 'object' && !Array.isArray(saved)) {
        return Object.fromEntries(Object.entries(saved).filter(([id, value]) => /^\d+$/.test(id) && typeof value === 'string' && value.startsWith('data:image/jpeg;base64,')));
      }
    } catch { /* Start without pictures if stored data is invalid. */ }
    return {};
  });
  const [pictureError, setPictureError] = useState('');
  const picturesRef = useRef(profilePictures);
  const profilesRef = useRef(profiles);
  profilesRef.current = profiles;
  useEffect(() => {
    if (!profiles.some(profile => profile.id === activeProfileId)) {
      setActiveProfileId(profiles[0]?.id ?? 1);
      return;
    }
    try { localStorage.setItem('prototype-active-profile', String(activeProfileId)); } catch { /* Storage may be unavailable. */ }
  }, [activeProfileId, profiles]);

  function saveProfilePictures(pictures: Record<number, string>) {
    try {
      localStorage.setItem('prototype-profile-pictures', JSON.stringify(pictures));
      picturesRef.current = pictures;
      setProfilePictures(pictures);
      setPictureError('');
    } catch { setPictureError('Could not save this picture. Check that browser storage is available.'); }
  }

  function chooseProfilePicture(profileId: number, file: File | undefined) {
    if (!file) return;
    if (!['image/jpeg', 'image/png', 'image/webp'].includes(file.type) || file.size > 10 * 1024 * 1024) {
      setPictureError('Choose a JPG, PNG or WebP image smaller than 10 MB.');
      return;
    }
    setPictureError('');
    const url = URL.createObjectURL(file);
    const image = new Image();
    image.onload = () => {
      URL.revokeObjectURL(url);
      if (!profilesRef.current.some(profile => profile.id === profileId)) return;
      const canvas = document.createElement('canvas');
      canvas.width = canvas.height = 256;
      const context = canvas.getContext('2d');
      if (!context) { setPictureError('Could not process this picture. Please try another.'); return; }
      context.fillStyle = '#fff';
      context.fillRect(0, 0, 256, 256);
      const side = Math.min(image.naturalWidth, image.naturalHeight);
      context.drawImage(image, (image.naturalWidth - side) / 2, (image.naturalHeight - side) / 2, side, side, 0, 0, 256, 256);
      saveProfilePictures({ ...picturesRef.current, [profileId]: canvas.toDataURL('image/jpeg', 0.85) });
    };
    image.onerror = () => { URL.revokeObjectURL(url); setPictureError('Could not open this picture. Please try another.'); };
    image.src = url;
  }
  const [selected, setSelected] = useState<Title>(initialWatchTitleEntry ?? catalogueTitles[0]);
  const [playerOpen, setPlayerOpen] = useState(Boolean(initialWatchTitleEntry));
  const [playing, setPlaying] = useState(false);
  const [muted, setMuted] = useState(false);
  const [volume, setVolume] = useState(75);
  const [mediaTime, setMediaTime] = useState(0);
  const [mediaDuration, setMediaDuration] = useState(0);
  const [catalog, setCatalog] = useState<CatalogEntry[] | null>(null);
  const [watchPanelOpen, setWatchPanelOpen] = useState(false);
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [accessibilityOpen, setAccessibilityOpen] = useState(false);
  const [videoQuality, setVideoQuality] = useState<VideoQuality>('auto');
  const [activeVideoHeight, setActiveVideoHeight] = useState(0);
  const [captionSize, setCaptionSize] = useState('Medium');
  const [qualityNotice, setQualityNotice] = useState('');
  const [autoCaptions, setAutoCaptions] = useState(false);
  const [captionError, setCaptionError] = useState<string | null>(null);
  const [captionLanguage, setCaptionLanguage] = useState('none');
  const [activeCaption, setActiveCaption] = useState('');
  const captionTrackRef = useRef<HTMLTrackElement | null>(null);
  const [playerFullscreen, setPlayerFullscreen] = useState(false);
  const [playerChromeVisible, setPlayerChromeVisible] = useState(true);
  const playerChromeTimeout = useRef<number | undefined>(undefined);
  const keyboardUsingPlayer = useRef(false);
  const playerSurface = useRef<HTMLDivElement>(null);
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const playerDialog = useRef<HTMLDialogElement>(null);
  const episodeDialog = useRef<HTMLDialogElement>(null);
  const activeMedia = () => videoRef.current;
  const resumeRef = useRef<ResumePosition | null>(null);
  const bunny = catalog?.find(entry => !entry.demo && entry.kind === 'video' && entry.title.toLowerCase() === 'big buck bunny');
  const dailyDweebs = catalog?.find(entry => !entry.demo && entry.kind === 'video' && entry.title.toLowerCase() === 'the daily dweebs');
  const content = useMemo<Title[]>(() => [
    ...catalogueTitles.filter(item => item.id !== 'vid-06' || !dailyDweebs),
    ...(catalog ?? []).filter(entry => entry.kind === 'video' && !entry.demo && entry.id !== bunny?.id).map<Title>(entry => ({
      id: entry.id, title: entry.title, category: 'Film',
      year: entry.year == null ? '' : String(entry.year),
      genre: entry.genre ?? '',
      runtimeMinutes: entry.durationSeconds == null ? undefined : entry.durationSeconds / 60,
      synopsis: entry.description ?? 'A synopsis has not been added for this movie yet.',
      shade: 'from-zinc-300 to-zinc-900', progress: 0,
    })),
  ], [catalog, bunny?.id, dailyDweebs]);
  const posterImages = useMemo(() => {
    const images = { ...catalogueArtwork };
    for (const entry of catalog ?? []) if (entry.kind === 'video' && (entry.coverImages || entry.coverImage)) images[entry.id] = entry.coverImages ?? entry.coverImage!;
    return images;
  }, [catalog]);

  useEffect(() => {
    try { localStorage.setItem('prototype-family-profiles', JSON.stringify(profiles)); } catch { /* Storage may be unavailable. */ }
  }, [profiles]);

  useEffect(() => {
    try { localStorage.setItem('prototype-account-email', accountEmail); localStorage.setItem('prototype-plan', plan); } catch { /* Storage may be unavailable. */ }
  }, [accountEmail, plan]);

  useEffect(() => {
    if (account) return;
    try { localStorage.setItem('viewing-activity', JSON.stringify(activity)); } catch { /* Storage may be unavailable. */ }
  }, [activity, account]);

  useEffect(() => {
    if (account) return;
    try { localStorage.setItem('watch-positions', JSON.stringify(watchPositions)); } catch { /* Storage may be unavailable. */ }
  }, [watchPositions, account]);

  useEffect(() => {
    if (account) return;
    try { localStorage.setItem('saved-library', JSON.stringify(library)); } catch { /* Storage may be unavailable. */ }
  }, [library, account]);

  useEffect(() => {
    if (section !== 'My Library') setCollectionOpen(false);
  }, [section]);

  useEffect(() => {
    if (section !== 'My Library' && section !== 'Explore collections') {
      const url = new URL(window.location.href);
      if (url.searchParams.has('collection') || url.searchParams.has('explore')) {
        url.searchParams.delete('collection');
        url.searchParams.delete('explore');
        window.history.replaceState(null, '', url);
      }
    }
  }, [section]);

  const loadAccount = useCallback(async (next: Account | null) => {
    if (next) {
      const data = await accountRequest<ViewerData>('/api/viewer');
      setLibrary(data.library);
      setWatchPositions(data.positions);
      setActivity(data.activity);
    } else {
      try {
        const saved = JSON.parse(localStorage.getItem('saved-library') ?? '["vid-03"]');
        setLibrary(Array.isArray(saved) ? saved : []);
        setWatchPositions(JSON.parse(localStorage.getItem('watch-positions') ?? '{}') || {});
        setActivity(parseActivity(localStorage.getItem('viewing-activity')));
      } catch {
        setLibrary([]);
        setWatchPositions({});
        setActivity([]);
      }
    }
    setRecommendationIds(null);
    setSyncError('');
    setAccount(next);
  }, []);

  useEffect(() => {
    void accountRequest<{ account: Account | null }>('/api/account')
      .then(result => { if (result.account) return loadAccount(result.account); })
      .catch(() => setSyncError('Could not load your profile. Refresh to retry.'));
  }, [loadAccount]);

  const syncViewer = (kind: string, data: object) => {
    if (!account) return;
    viewingWrites.current = viewingWrites.current.then(async () => {
      try {
        await accountRequest('/api/viewer/' + kind, 'PUT', data, account);
        if (kind === 'history' || kind === 'clear-history') setHistoryVersion(value => value + 1);
      } catch {
        setSyncError('A viewing update could not be saved to your account.');
      }
    });
  };

  useEffect(() => {
    if (!account) return;
    let cancelled = false;
    void accountRequest<string[]>('/api/viewer/recommendations', 'POST', content.map(({id, genre}) => ({id, genre})), account)
      .then(ids => { if (!cancelled) setRecommendationIds(ids); })
      .catch(() => { if (!cancelled) setSyncError('Could not refresh account recommendations.'); });
    return () => { cancelled = true; };
  }, [account, content, historyVersion]);

  const watchedContent = useMemo(() => content.map(item => {
    const position = watchPositions[item.id] ?? Object.entries(watchPositions).filter(([key]) => key.startsWith(item.id + ':')).at(-1)?.[1];
    return { ...item, progress: position?.duration ? Math.round(position.time / position.duration * 100) : 0 };
  }), [content, watchPositions]);
  const rankedRecommendations = account
    ? (recommendationIds ?? []).flatMap(id => watchedContent.filter(item => item.id === id))
    : recommendTitles(watchedContent, activity);
  const sectionItems = watchedContent.filter((item) =>
    section === 'Home' ||
    (section === 'Movies' && item.category === 'Film') ||
    (section === 'Series' && item.category === 'Series') ||
    (section === 'My Library' && library.includes(item.id))
  );
  const genreOptions = ['All genres', ...Array.from(new Set([...(genresBySection[section] ?? []), ...sectionItems.map((item) => item.genre)])).sort()];
  const available = watchedContent.filter((item) => {
    const matchesSection =
      section === 'Home' ||
      (section === 'Movies' && item.category === 'Film') ||
      (section === 'Series' && item.category === 'Series') ||
      (section === 'My Library' && library.includes(item.id));
    const matchesGenre = genreFilter === 'All genres' || item.genre === genreFilter;
    return matchesSection && matchesGenre && item.title.toLowerCase().includes(query.toLowerCase());
  });
  const availableIds = new Set(available.map(item => item.id));
  const recommendations = rankedRecommendations.filter(item => availableIds.has(item.id));
  const isLocalTitle = selected.id.startsWith('local-');
  const mediaEntry = selected.id === 'vid-01' && bunny ? bunny : catalog?.find(entry =>
    isLocalTitle ? entry.id === selected.id : entry.demo && entry.kind === 'video');
  const captionTracks = mediaEntry?.captionTracks?.length ? mediaEntry.captionTracks
    : mediaEntry?.captions ? [{ language: 'en', label: 'English', url: mediaEntry.captions }] : [];
  const selectedCaption = captionTracks.find(track => track.language === captionLanguage) ?? captionTracks[0];
  const subtitlesOff = captionLanguage === 'none';
  const captionSource = selectedCaption?.url;
  const hasCaptions = captionTracks.some(track => track.url !== captionError);
  const captionsVisible = !subtitlesOff && Boolean(captionSource && captionSource !== captionError);
  const noise = useNoiseCaptionPrompt(playerOpen && hasCaptions ? selected.id : null, autoCaptions, playing && !captionsVisible);

  useEffect(() => {
    const track = captionTrackRef.current?.track;
    const video = videoRef.current as FullscreenVideo | null;
    setActiveCaption('');
    if (!track) return;
    const updateCaption = () => {
      setActiveCaption(captionsVisible
        ? Array.from(track.activeCues ?? []).map(cue => (cue as VTTCue).text).join('\n')
        : '');
    };
    const updateCaptionMode = () => {
      track.mode = captionsVisible ? video?.webkitDisplayingFullscreen ? 'showing' : 'hidden' : 'disabled';
    };
    track.addEventListener('cuechange', updateCaption);
    video?.addEventListener('webkitbeginfullscreen', updateCaptionMode);
    video?.addEventListener('webkitendfullscreen', updateCaptionMode);
    updateCaptionMode();
    updateCaption();
    return () => {
      track.removeEventListener('cuechange', updateCaption);
      video?.removeEventListener('webkitbeginfullscreen', updateCaptionMode);
      video?.removeEventListener('webkitendfullscreen', updateCaptionMode);
    };
  }, [captionsVisible, captionSource, playerOpen]);

  const adaptive = videoQuality === 'auto' ? mediaEntry?.adaptive : null;
  const profile = videoQuality === 'auto'
    ? (['1080p', '720p', '480p', '360p'] as const).find(candidate => mediaEntry?.renditions?.[candidate]) ?? '360p'
    : videoQuality;
  const rendition = mediaEntry?.renditions?.[profile];
  const legacyQuality = profile === '360p' ? 'save-data' : 'best';
  const playlist = adaptive ?? rendition?.playlist ?? null;
  const file = rendition?.file ?? `/media/video/${legacyQuality}`;
  const activeProfile = adaptive && activeVideoHeight ? `${activeVideoHeight}p` : profile;
  const selectedBytes = mediaEntry?.renditions?.[activeProfile]?.bytes ?? mediaEntry?.versions?.[legacyQuality]?.bytes;
  const ready = playerOpen && catalog !== null;
  const { audioTracks, audioTrack, selectAudioTrack } = useMediaPlayback(videoRef, ready ? playlist : null,
    ready ? file : null, resumeRef, setQualityNotice, setPlaying, selected.id, Boolean(mediaEntry?.alternateAudio));
  const watchTogether = useWatchTogether(videoRef, playerOpen, selected.id, account?.name ?? selectedProfile?.name ?? 'Guest', setQualityNotice);

  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const roomId = params.get('watch');
    const titleId = params.get('watchTitle');
    if (!roomId || !titleId) return;
    const featured = catalogueTitles.find(entry => entry.id === titleId);
    if (!featured) return;
    watchAutoOpenTried.current = true;
    setWatchTitleParam(titleId);
    setSelected(featured);
    setPlayerOpen(true);
  }, []);

  useEffect(() => {
    const request = new AbortController();
    fetch('/api/catalog?include=library', { signal: request.signal })
      .then(response => {
        if (!response.ok) throw new Error('Could not load catalog');
        return response.json();
      })
      .then(entries => setCatalog(entries))
      .catch(() => { if (!request.signal.aborted) setCatalog(current => current ?? []); });
    return () => request.abort();
  }, []);

  useEffect(() => {
    if (!watchRoomParam || watchTitleParam) return;
    const request = new AbortController();
    fetch(`/api/watch-together/rooms/${watchRoomParam}`, { signal: request.signal })
      .then(response => {
        if (!response.ok) throw new Error('Could not load room');
        return response.json();
      })
      .then(data => {
        const titleId = data?.state?.titleId;
        if (typeof titleId === 'string' && titleId) setWatchTitleParam(titleId);
      })
      .catch(() => {});
    return () => request.abort();
  }, [watchRoomParam, watchTitleParam]);

  const recordViewing = (item: Title = selected, episodeNumber = selectedEpisode) => {
    const episode = item.episodes ? episodeNumber : null;
    const entry: ActivityEntry = { id: item.id, title: item.title, category: item.category, genre: item.genre, episode, playedAt: new Date().toISOString() };
    setActivity(current => addActivity(current, entry));
    syncViewer('history', { ...entry, episode: episode ?? 0 });
  };

  const openPlayer = (item: Title, episode = selectedEpisode) => {
    const sameSource = item.id === selected.id ||
      (!item.id.startsWith('local-') && !isLocalTitle);
    const previous = activeMedia();
    setSelected(item);
    if (item.episodes) setSelectedEpisode(episode);
    closeEpisodePicker();
    setPlayerOpen(true);
    setPlaying(Boolean(playerOpen && sameSource && previous && !previous.paused));
    setWatchPanelOpen(false);
    setSettingsOpen(false);
    setAccessibilityOpen(false);
    setMediaTime(0);
    if (!playerOpen || !sameSource) {
      setMediaDuration(0);
      setActiveVideoHeight(0);
    }
    resumeRef.current = null;
    if (!playerOpen || !sameSource || item.episodes) {
      const saved = watchPositions[item.episodes ? `${item.id}:${episode}` : item.id];
      if (saved && saved.time > 0 && saved.time < saved.duration - 10) resumeRef.current = { time: saved.time, playing: true };
    }
    setQualityNotice('');
    setCaptionLanguage('none');
    setCaptionError(null);
    if (playerOpen && previous && sameSource) {
      if (playing) recordViewing(item, episode);
      previous.currentTime = resumeRef.current?.time ?? 0;
      resumeRef.current = null;
      void previous.play().catch(() => setQualityNotice('Press play to start playback.'));
    }

  };

  useEffect(() => {
    if (watchAutoOpenTried.current || !watchTitleParam) return;
    const featured = catalogueTitles.find(entry => entry.id === watchTitleParam);
    if (featured) {
      watchAutoOpenTried.current = true;
      openPlayer(featured);
      return;
    }
    if (catalog === null) return;
    const item = content.find(entry => entry.id === watchTitleParam);
    watchAutoOpenTried.current = true;
    if (!item) {
      setQualityNotice('This watch together title was not found on this server.');
      return;
    }
    openPlayer(item);
  }, [catalog, content, watchTitleParam]);

  useEffect(() => {
    const dialog = playerDialog.current;
    if (playerOpen && dialog && !dialog.open) {
      try {
        dialog.showModal();
      } catch {
        dialog.setAttribute('open', '');
      }
      dialog.querySelector<HTMLButtonElement>('[aria-label="Close"]')?.focus();
    }
  }, [playerOpen]);

  useEffect(() => {
    const dialog = episodeDialog.current;
    if (episodePicker && dialog && !dialog.open) dialog.showModal();
  }, [episodePicker]);

  const closeEpisodePicker = () => {
    episodeDialog.current?.close();
    setEpisodePicker(null);
  };

  const activePlayerPanel = watchPanelOpen ? 'watch-together' : settingsOpen ? 'playback-settings' : accessibilityOpen ? 'subtitle-settings' : null;

  const revealPlayerChrome = useCallback(() => {
    window.clearTimeout(playerChromeTimeout.current);
    setPlayerChromeVisible(true);
    if (!playerOpen || !playing || activePlayerPanel || episodePicker) return;
    playerChromeTimeout.current = window.setTimeout(() => {
      if (keyboardUsingPlayer.current && playerDialog.current?.contains(document.activeElement) &&
          document.activeElement?.matches(':focus-visible')) return;
      setPlayerChromeVisible(false);
    }, PLAYER_IDLE_MS);
  }, [playerOpen, playing, activePlayerPanel, episodePicker]);

  useEffect(() => {
    revealPlayerChrome();
    return () => window.clearTimeout(playerChromeTimeout.current);
  }, [revealPlayerChrome]);

  useEffect(() => {
    if (!playerOpen || !qualityNotice) return;
    const timer = window.setTimeout(() => setQualityNotice(''), PLAYER_NOTICE_MS);
    return () => window.clearTimeout(timer);
  }, [playerOpen, qualityNotice]);

  useEffect(() => {
    if (!playerOpen) return;
    const updateFullscreen = () => setPlayerFullscreen(document.fullscreenElement === playerSurface.current);
    document.addEventListener('fullscreenchange', updateFullscreen);
    return () => document.removeEventListener('fullscreenchange', updateFullscreen);
  }, [playerOpen]);

  const togglePlayerFullscreen = async () => {
    const surface = playerSurface.current;
    if (!surface) return;
    const video = videoRef.current as FullscreenVideo | null;
    revealPlayerChrome();
    try {
      if (document.fullscreenElement === surface) await document.exitFullscreen();
      else if (document.fullscreenEnabled && surface.requestFullscreen) await surface.requestFullscreen();
      else if (video?.webkitEnterFullscreen) video.webkitEnterFullscreen();
      else setQualityNotice('Fullscreen is unavailable in this browser window.');
    } catch {
      setQualityNotice('Fullscreen could not open in this browser window.');
    }
  };

  const revealWithPointer = () => {
    keyboardUsingPlayer.current = false;
    revealPlayerChrome();
  };

  useEffect(() => {
    if (activePlayerPanel) {
      playerDialog.current?.querySelector<HTMLButtonElement>(`#${activePlayerPanel} button`)?.focus();
    }
  }, [activePlayerPanel]);

  const closePlayerPanel = () => {
    if (!activePlayerPanel) return;
    setWatchPanelOpen(false);
    setSettingsOpen(false);
    setAccessibilityOpen(false);
    playerDialog.current?.querySelector<HTMLButtonElement>(`#${activePlayerPanel}-toggle`)?.focus();
  };

  const closePlayer = () => {
    const media = activeMedia();
    if (media && !media.ended) persistProgress(media, true);
    void watchTogether.leaveRoom();
    if (document.fullscreenElement === playerSurface.current && playerSurface.current) {
      void document.exitFullscreen().catch(() => {});
    }
    playerDialog.current?.close();
    keyboardUsingPlayer.current = false;
    setPlayerFullscreen(false);
    setPlayerOpen(false);
    setPlaying(false);
    setWatchPanelOpen(false);
    setSettingsOpen(false);
    setAccessibilityOpen(false);
    activeMedia()?.pause();
  };

  const rememberPosition = () => {
    const media = activeMedia();
    if (media && media.readyState >= HTMLMediaElement.HAVE_METADATA) {
      resumeRef.current = { time: media.currentTime, playing: !media.paused };
    }
  };

  const changeVideoQuality = (value: VideoQuality) => {
    if (value === videoQuality) return;
    rememberPosition();
    setVideoQuality(value);
    setActiveVideoHeight(0);
    setQualityNotice('');
  };

  const loadMediaMetadata = (media: HTMLMediaElement) => {
    media.volume = volume / 100;
    media.muted = muted;
    updateMediaDuration(media);
    const previous = resumeRef.current;
    resumeRef.current = null;
    if (watchTogether.room) { watchTogether.sync(true); return; }
    if (new URLSearchParams(location.search).has('watch')) return;
    if (previous) media.currentTime = Math.min(previous.time, media.duration || previous.time);
    if (previous?.playing === false) {
      media.pause();
      return;
    }
    void media.play().catch(() => {
      setPlaying(false);
      setQualityNotice('Press play to start playback.');
    });
  };

  const progressEpisode = selected.episodes ? selectedEpisode : 0;
  const progressKey = progressEpisode ? `${selected.id}:${progressEpisode}` : selected.id;
  const persistProgress = (media: HTMLMediaElement, immediate = false) => {
    if (!account || !Number.isFinite(media.duration) || !media.duration || media.ended) return;
    const previous = lastProgress.current;
    if (!immediate && previous.key === progressKey && performance.now() - previous.time < 4000) return;
    lastProgress.current = { key: progressKey, time: performance.now() };
    syncViewer('progress', { id: selected.id, episode: progressEpisode, time: media.currentTime, duration: media.duration });
  };

  const updateMediaTime = (media: HTMLMediaElement) => {
    setMediaTime(media.currentTime * 1000);
    persistProgress(media);
    if (Number.isFinite(media.duration) && media.duration > 0) {
      const time = media.currentTime;
      const duration = media.duration;
      setWatchPositions(current => {
        const previous = current[progressKey];
        if (previous && Math.abs(previous.time - time) < 1 && previous.duration === duration) return current;
        return { ...current, [progressKey]: { time, duration } };
      });
    }
  };

  const updateMediaDuration = (media: HTMLMediaElement) => {
    setMediaDuration(Number.isFinite(media.duration) ? media.duration * 1000 : 0);
  };

  const playNextEpisode = () => {
    if (!selected.episodes || selectedEpisode >= selected.episodes) return;
    const next = selectedEpisode + 1;
    const media = activeMedia();
    if (media) persistProgress(media, true);
    openPlayer(selected, next);
    setQualityNotice(`Episode ${next} is now playing.`);
  };

  const requestPlayback = (item: Title) => {
    if (item.episodes) {
      setEpisodePicker(item);
    } else {
      openPlayer(item);
    }
  };

  const togglePlayback = () => {
    const next = !playing;
    const media = activeMedia();
    if (media && watchTogether.room) {
      if (watchTogether.blocked) watchTogether.sync(true);
      else void watchTogether.command(watchTogether.room.playing ? 'pause' : 'play', media.ended ? 0 : media.currentTime);
      return;
    }
    if (media) {
      if (next) void media.play().catch(() => setQualityNotice('Press play to start playback.'));
      else media.pause();
    }
  };

  const seekPlayback = (event: React.ChangeEvent<HTMLInputElement>) => {
    const next = Number(event.currentTarget.value);
    const media = activeMedia();
    if (media && Number.isFinite(media.duration)) {
      if (watchTogether.room) { void watchTogether.command('seek', Math.min(next, media.duration)); return; }
      media.currentTime = Math.min(next, media.duration);
      setMediaTime(media.currentTime * 1000);
    }
  };

  const skipPlayback = (seconds: number) => {
    const media = activeMedia();
    if (!media || !Number.isFinite(media.duration)) return;
    const position = Math.max(0, Math.min(media.duration, media.currentTime + seconds));
    if (watchTogether.room) { void watchTogether.command('seek', position); return; }
    media.currentTime = position;
    updateMediaTime(media);
  };

  const toggleMuted = () => {
    const next = !muted;
    setMuted(next);
    const media = activeMedia();
    if (media) media.muted = next;
  };

  const changeVolume = (next: number) => {
    setVolume(next);
    setMuted(next === 0);
    const media = activeMedia();
    if (media) { media.volume = next / 100; media.muted = next === 0; }
  };

  const changeSubtitleLanguage = (language: string) => {
    setCaptionError(null);
    setCaptionLanguage(language);
    noise.dismiss();
  };

  const enableSubtitles = () => {
    const track = captionTracks.find(item => item.url !== captionError);
    if (track) changeSubtitleLanguage(track.language);
  };

  const toggleCaptions = () => {
    if (captionsVisible) changeSubtitleLanguage('none');
    else enableSubtitles();
  };

  const openLibraryView = (explore: boolean) => {
    const url = new URL(window.location.href);
    url.searchParams.delete('collection');
    if (explore) url.searchParams.set('explore', '1');
    else url.searchParams.delete('explore');
    window.history.replaceState(null, '', url);
    setCollectionOpen(false);
    setQuery('');
    setDetail(null);
    setListView('');
    setSection(explore ? 'Explore collections' : 'My Library');
  };

  const openDetails = (item: Title) => {
    setDetail(item);
    setSelectedEpisode(1);
  };

  const renderCard = (item: Title, showProgress = false, horizontal = false, CardHeading: 'h2' | 'h3' = 'h3') => (
    <article key={item.id} className={`group relative w-[calc((100vw-60px)/2)] max-w-[190px] shrink-0 ${horizontal ? 'snap-start' : ''}`}>
      <div className="poster-slot relative aspect-square overflow-hidden rounded-xl">
        {posterImages[item.id] ? <Artwork cover={posterImages[item.id]} className="absolute inset-0 size-full transition-transform duration-500 group-hover:scale-105" /> : <span aria-hidden="true" className="absolute inset-0 grid place-items-center text-[#eeeeee]/50"><Icon name="play" size={42} /></span>}
        {showProgress && <div className="absolute inset-x-0 bottom-0 h-1 overflow-hidden rounded-full bg-[#202020]/20"><div className="h-full rounded-full bg-[#cdf100]" style={{ width: `${item.progress}%` }} /></div>}
      </div>
      <CardHeading className="mt-3 font-bold tracking-tight"><button onClick={() => openDetails(item)} aria-label={`View ${item.title}`} className="block w-full truncate rounded-xl text-left before:absolute before:inset-0 before:rounded-xl focus-visible:before:ring-2 focus-visible:before:ring-[#cdf100]">{item.title}</button></CardHeading>
      <p className="mt-1 text-xs text-[#eeeeee]/75">{formatTitleMetadata(item)}</p>
    </article>
  );

  const renderShelf = (title: string, items: Title[], showProgress = false, horizontal = false) => {
    const ShelfHeading = section === 'Home' && query ? 'h1' : 'h2';
    return (
      <section className="mb-14">
        <div className="mb-5 flex items-center justify-between gap-3">
          <ShelfHeading className={ShelfHeading === 'h1' ? 'text-4xl font-black' : 'text-2xl font-black tracking-[-0.04em]'}>{title}</ShelfHeading>
          {items.length > 0 && <button onClick={() => setListView(title)} className="shelf-action inline-flex shrink-0 items-center gap-1.5 px-3 py-2 text-base font-bold">
            See all <Chevron className="h-5 w-4 text-2xl" />
          </button>}
        </div>
        {items.length ? (
          <div className={horizontal ? 'flex snap-x snap-mandatory gap-5 overflow-x-auto overscroll-x-contain pb-4 pt-2' : 'flex flex-wrap gap-5'}>
            {(horizontal ? items : items.slice(0, 4)).map((item) => renderCard(item, showProgress, horizontal, ShelfHeading === 'h1' ? 'h2' : 'h3'))}
          </div>
        ) : <p className="text-sm text-[#eeeeee]/75">{query ? 'No matching titles.' : 'No titles yet.'}</p>}
      </section>
    );
  };

  useEffect(() => {
    if (!playerOpen) return;
    const handleKey = (event: KeyboardEvent) => {
      const target = event.target as HTMLElement;
      if (['INPUT', 'SELECT', 'TEXTAREA'].includes(target.tagName) || target.isContentEditable) return;
      if (event.altKey || event.ctrlKey || event.metaKey || episodePicker) return;
      const key = event.key.toLowerCase();
      if (key === 'arrowleft' || key === 'arrowright') {
        event.preventDefault();
        skipPlayback(key === 'arrowleft' ? -10 : 10);
      } else if (key === ' ' && !target.closest('button, a, summary')) {
        event.preventDefault();
        togglePlayback();
      } else if (key === 'm') {
        toggleMuted();
      } else if (key === 'c') {
        toggleCaptions();
      } else if (key === 'n' && selected.episodes) {
        playNextEpisode();
      } else if (key === 'e' && selected.episodes) {
        setEpisodePicker(selected);
      }
    };
    window.addEventListener('keydown', handleKey);
    return () => window.removeEventListener('keydown', handleKey);
  }, [playerOpen, playing, muted, captionLanguage, captionError, captionSource, hasCaptions, selected, selectedEpisode, episodePicker, watchTogether.room, watchTogether.blocked, watchTogether.reconnecting]);

  const viewKey = detail?.id ?? (accountOpen ? (accountTab === 'Membership' ? 'membership' : 'account') : listView || section);
  const previousView = useRef(viewKey);
  useEffect(() => {
    if (previousView.current === viewKey) return;
    previousView.current = viewKey;
    const heading = mainRef.current?.querySelector<HTMLHeadingElement>('h1:not(.sr-only)');
    if (heading) {
      heading.tabIndex = -1;
      heading.focus();
    } else {
      mainRef.current?.focus();
    }
  }, [viewKey]);

  const closeMobileMenu = () => {
    mobileDialog.current?.close();
    setMobileMenuOpen(false);
  };

  useEffect(() => {
    const dialog = mobileDialog.current;
    if (!mobileMenuOpen || !dialog) return;
    if (!dialog.open) dialog.showModal();
    dialog.querySelector<HTMLButtonElement>('.close-button')?.focus();
    const desktop = window.matchMedia('(min-width: 64rem)');
    const onResize = () => { if (desktop.matches) closeMobileMenu(); };
    desktop.addEventListener('change', onResize);
    return () => desktop.removeEventListener('change', onResize);
  }, [mobileMenuOpen]);

  return (
    <div className="app-shell min-h-screen bg-[#202020] text-[#eeeeee]">
      <a href="#main-content" className="sr-only focus:not-sr-only focus:fixed focus:left-4 focus:top-4 focus:z-[70] focus:rounded-md focus:bg-[#003339] focus:px-4 focus:py-3 focus:text-[#eeeeee]">Skip to main content</a>
      <header className={`${navScrolled ? 'nav-scrolled' : 'nav-at-top'} fixed inset-x-0 top-0 z-40 border-0 text-[#eeeeee]`}>
        <div className="mx-auto flex h-[72px] max-w-[1320px] items-center gap-2 px-5 sm:px-8 lg:gap-8">
          <a
            href="/"
            onClick={(event) => {
              event.preventDefault();
              setSection('Home');
              setQuery('');
              setGenreFilter('All genres');
              setDetail(null);
              setAccountOpen(false);
              setListView('');
              setMobileMenuOpen(false);
            }}
            className="brand-link flex shrink-0 items-center gap-2.5 lg:mr-2"
            aria-label="Floppy home"
          >
            <img src={`${import.meta.env.BASE_URL}favicon.png`} alt="" className="h-7 w-auto object-contain" width={24} height={28} />
            <img src={`${import.meta.env.BASE_URL}FLOPPY.png`} alt="" className="brand-wordmark h-[19px] w-auto object-contain" width={82} height={19} />
          </a>
          <nav className="hidden h-full items-center gap-2 lg:flex" aria-label="Primary navigation">
            {(['Home', 'Movies', 'Series', 'My Library'] as Section[]).map((item) => (
              <button key={item} onClick={() => { if (section !== item) { const url = new URL(window.location.href); url.searchParams.delete('collection'); url.searchParams.delete('explore'); window.history.replaceState(null, '', url); } setSection(item); setQuery(''); setGenreFilter('All genres'); setDetail(null); setAccountOpen(false); setListView(''); }} aria-current={(section === item || item === 'My Library' && section === 'Explore collections') && !accountOpen ? 'page' : undefined} className="px-3 py-2 text-sm font-bold text-[#eeeeee] hover:text-[#cdf100]"><span>{item}</span></button>
            ))}
          </nav>
          <label className={`${pillControl} ml-auto hidden w-full max-w-[220px] items-center gap-2 px-4 lg:flex`}>
            <Icon name="search" size={17} />
            <input type="search" aria-label={section === 'Explore collections' ? 'Search collections' : 'Search titles'} value={query} onChange={(event) => setQuery(event.target.value)} className="min-w-0 flex-1 bg-transparent text-sm outline-none" placeholder={section === 'Explore collections' ? 'Search collections' : 'Search titles'} />
          </label>
          <button onClick={() => setMobileMenuOpen(true)} className="ml-auto grid size-10 place-items-center rounded-xl text-[#eeeeee] hover:text-[#cdf100] lg:hidden" aria-expanded={mobileMenuOpen} aria-controls={mobileMenuOpen ? 'mobile-navigation' : undefined} aria-label={mobileMenuOpen ? 'Close navigation menu' : 'Open navigation menu'}><Icon name={mobileMenuOpen ? 'close' : 'menu'} size={22} /></button>
          <button onClick={() => { setAccountOpen(true); setAccountTab('Overview'); setDetail(null); setListView(''); setMobileMenuOpen(false); }} className={`${pillControl} w-10 shrink-0 place-items-center text-xs font-black hover:text-[#cdf100] ${mobileMenuOpen ? 'hidden lg:grid' : 'grid'}`} aria-label="Account settings">{selectedProfile && profilePictures[selectedProfile.id] ? <img src={profilePictures[selectedProfile.id]} alt="" className="size-7 rounded-full object-cover" /> : selectedProfile?.name.charAt(0) ?? 'A'}</button>
        </div>
        {mobileMenuOpen && (
          <dialog ref={mobileDialog} id="mobile-navigation" aria-label="Site menu" onCancel={event => { event.preventDefault(); closeMobileMenu(); }} className="mobile-menu fixed inset-0 m-0 h-dvh max-h-none w-full max-w-none overflow-y-auto px-5 pb-[max(2rem,env(safe-area-inset-bottom))] pt-[max(1.25rem,env(safe-area-inset-top))] text-[#eeeeee] sm:px-10 lg:hidden">
            <div className="flex items-center gap-3"><label className={`${pillControl} flex min-w-0 flex-1 items-center gap-2 px-4`}><Icon name="search" size={19} /><input type="search" aria-label={section === 'Explore collections' ? 'Search collections' : 'Search titles'} value={query} onChange={(event) => setQuery(event.target.value)} onKeyDown={(event) => { if (event.key === 'Enter') closeMobileMenu(); }} className="min-w-0 flex-1 bg-transparent text-sm outline-none" placeholder={section === 'Explore collections' ? 'Search collections' : 'Search titles'} /></label><CloseButton label="Close navigation" onClick={closeMobileMenu} /></div>
            <nav className="mt-8 grid justify-items-start gap-1" aria-label="Mobile navigation">
              {(['Home', 'Movies', 'Series', 'My Library'] as Section[]).map((item) => (
                <button key={item} onClick={() => { if (section !== item) { const url = new URL(window.location.href); url.searchParams.delete('collection'); url.searchParams.delete('explore'); window.history.replaceState(null, '', url); } setSection(item); setQuery(''); setGenreFilter('All genres'); setDetail(null); setAccountOpen(false); setListView(''); closeMobileMenu(); }} aria-current={(section === item || item === 'My Library' && section === 'Explore collections') && !accountOpen ? 'page' : undefined} className="min-h-11 py-3 text-left text-xl font-semibold text-[#eeeeee]"><span>{item}</span></button>
              ))}
            </nav>
          </dialog>
        )}
      </header>

      {syncError && <p role="status" className="popup-surface fixed inset-x-4 bottom-4 z-40 mx-auto max-w-md rounded-xl border p-3 text-sm">{syncError} <button type="button" className="underline" onClick={() => setSyncError('')}>Dismiss</button></p>}
      <main ref={mainRef} id="main-content" tabIndex={-1} className={section === 'Home' && !query && !accountOpen && !detail && !listView ? '' : 'pt-[72px]'}>
        {accountOpen ? (accountTab === 'Membership' ? <MembershipPage plan={plan} onSelect={setPlan} onBack={() => setAccountTab('Overview')} /> : (
          <section className="account-page mx-auto max-w-[1320px] px-5 py-7 sm:px-8 lg:py-9">
            <div className="mb-8 sm:mb-10"><h1 className="text-4xl font-black tracking-[-0.05em]">Account settings</h1></div>
            {accountNotice && <div role="status" className="mb-6 flex items-center gap-3 rounded-2xl border border-[#eeeeee]/20 bg-[#003339] p-4 text-sm font-bold"><span className="grid size-7 place-items-center rounded-full bg-[#003339] text-[#eeeeee] shadow-2xl"><Icon name="check" size={15} /></span>{accountNotice}</div>}

            <details open={accountTab === 'Overview'} className="group border-b border-[#eeeeee]/25 py-1">
              <summary onClick={(event) => { event.preventDefault(); setAccountTab(accountTab === 'Overview' ? null : 'Overview'); setAccountNotice(''); }} className="flex cursor-pointer list-none items-center justify-between gap-4 py-5 text-lg font-black [&::-webkit-details-marker]:hidden">Profile & family<Chevron direction={accountTab === 'Overview' ? 'up' : 'down'} /></summary>
              <div className="pb-6">
              <div className="grid gap-6 lg:grid-cols-[0.75fr_1.25fr]">
                <div className="h-fit rounded-2xl border border-[#eeeeee]/20 bg-[#003339] p-6">
                  <h2 className="text-xl font-black">Your account</h2>
                  <dl className="mt-6 divide-y divide-[#eeeeee]/10 text-sm">
                    {!account && <div className="py-4"><dt className="text-[#eeeeee]/75">Email</dt><dd className="mt-1">{editingEmail ? <form onSubmit={(event) => { event.preventDefault(); const value = emailDraft.trim(); if (value) { setAccountEmail(value); setEditingEmail(false); } }} className="flex flex-wrap items-center gap-2"><input type="email" aria-label="Email" required autoFocus value={emailDraft} onChange={(event) => setEmailDraft(event.target.value)} className="min-w-0 max-w-full rounded-md border border-[#eeeeee]/50 px-2 py-1 text-sm" /><button className="text-xs font-bold underline">Save</button><button type="button" onClick={() => setEditingEmail(false)} className="text-xs font-bold underline">Cancel</button></form> : <div className="flex items-center justify-between gap-3"><span className="min-w-0 break-all font-bold">{accountEmail}</span><button onClick={() => { setEmailDraft(accountEmail); setEditingEmail(true); }} className="shrink-0 text-xs font-bold underline">Edit</button></div>}</dd></div>}
                    <div className="py-4"><dt className="text-[#eeeeee]/75">Plan</dt><dd className="mt-1 flex items-center justify-between gap-3"><button onClick={() => setAccountTab('Membership')} className="text-left font-bold underline">{plan} · {planPrices[plan] ? `${planPrices[plan]} / month` : 'Price not set'}</button><button onClick={() => setAccountTab('Membership')} aria-label="Edit plan" className="shrink-0 text-xs font-bold underline">Edit</button></dd></div>
                  </dl>
                </div>
                <div className="rounded-2xl border border-[#eeeeee]/20 bg-[#003339]">
                  <div className="flex items-center justify-between border-b border-[#eeeeee]/25 p-5"><div><h2 className="text-xl font-black">Your family</h2><p className="mt-1 text-xs leading-5 text-[#eeeeee]/75">Manage your family profiles.</p></div>{profiles.length < 5 && <button onClick={() => setProfiles((current) => [...current, { id: Date.now(), name: `Profile ${current.length + 1}`, child: false }])} className="inline-flex items-center gap-1 border border-[#eeeeee]/25 bg-[#003339] px-4 py-2 text-xs font-bold text-[#eeeeee]">Add profile</button>}</div>
                  <div className="divide-y divide-[#eeeeee]/10">
                    {profiles.map((profile) => (
                      <div key={profile.id} className="p-5">
                        <div className="flex items-center gap-4">
                          <span className="grid size-11 shrink-0 place-items-center overflow-hidden rounded-full bg-[#003339] font-black">{profilePictures[profile.id] ? <img src={profilePictures[profile.id]} alt="" className="size-full object-cover" /> : profile.name.charAt(0)}</span>
                          <div className="min-w-0 flex-1"><h3 className="font-black">{profile.name}</h3><p className="mt-0.5 text-xs text-[#eeeeee]/75">{profile.child ? 'Child profile' : 'Standard profile'}{activeProfileId === profile.id ? ' · Current profile' : ''}</p></div>
                          {activeProfileId !== profile.id && <button type="button" onClick={() => setActiveProfileId(profile.id)} className="shrink-0 text-xs font-bold underline">Use profile</button>}
                          <button type="button" onClick={() => { setEditingProfile(editingProfile === profile.id ? null : profile.id); setProfileNameDraft(profile.name); setRemovingProfile(null); setPictureError(''); }} aria-expanded={editingProfile === profile.id} aria-label={`Edit ${profile.name}'s profile`} className="shrink-0 text-xs font-bold underline">{editingProfile === profile.id ? 'Done' : 'Edit'}</button>
                        </div>
                        {editingProfile === profile.id && <div className="mt-4 border-t border-[#eeeeee]/20 pt-4">
                          <form onSubmit={event => { event.preventDefault(); const name = profileNameDraft.trim(); if (name) { setProfiles(current => current.map(item => item.id === profile.id ? { ...item, name } : item)); setProfileNameDraft(name); } }} className="mb-4 flex flex-wrap items-end gap-3">
                            <label className="grid flex-1 gap-1 text-xs font-bold">Profile name<input aria-label={`Profile name for ${profile.name}`} required maxLength={40} value={profileNameDraft} onChange={event => setProfileNameDraft(event.target.value)} className="min-w-0 rounded-lg border border-[#eeeeee]/25 bg-[#202020] px-3 py-2 text-sm font-normal" /></label>
                            <button className="action-secondary px-4 py-2 text-xs font-bold">Save name</button>
                          </form>
                          <div className="mb-4 flex flex-wrap items-center gap-3"><label className="cursor-pointer rounded-full border border-[#eeeeee]/25 px-4 py-2 text-xs font-bold hover:bg-[#003339] focus-within:outline-3 focus-within:outline-offset-2 focus-within:outline-[#cdf100]">{profilePictures[profile.id] ? 'Change picture' : 'Choose picture'}<input type="file" accept="image/jpeg,image/png,image/webp" className="sr-only" aria-label={`Choose picture for ${profile.name}`} onChange={event => { chooseProfilePicture(profile.id, event.target.files?.[0]); event.target.value = ''; }} /></label>{profilePictures[profile.id] && <button type="button" className="text-xs font-bold underline" onClick={() => { const pictures = { ...profilePictures }; delete pictures[profile.id]; saveProfilePictures(pictures); }}>Remove picture</button>}</div>
                          {pictureError && <p role="alert" className="mb-4 text-xs text-[#eeeeee]">{pictureError}</p>}
                          <div className="flex items-center justify-between gap-4"><div><p className="text-sm font-bold">Child profile</p><p className="mt-1 text-xs leading-5 text-[#eeeeee]/75">Turn on for a child profile; turn off for a standard profile.</p></div><Switch label={`Child profile for ${profile.name}`} checked={profile.child} onChange={(child) => setProfiles(current => current.map(item => item.id === profile.id ? { ...item, child } : item))} /></div>
                          {removingProfile === profile.id ? <div className="mt-4 flex flex-wrap items-center gap-3 text-xs"><span>Remove {profile.name}?</span><button type="button" onClick={() => { setProfiles(current => current.filter(item => item.id !== profile.id)); const pictures = { ...picturesRef.current }; delete pictures[profile.id]; saveProfilePictures(pictures); setRemovingProfile(null); setEditingProfile(null); }} className="font-bold underline">Remove</button><button type="button" onClick={() => setRemovingProfile(null)} className="font-bold underline">Cancel</button></div> : <button type="button" onClick={() => setRemovingProfile(profile.id)} className="mt-4 text-xs font-bold text-[#eeeeee]/75 underline">Remove profile</button>}
                        </div>}
                      </div>
                    ))}
                  </div>
                </div>
              </div>
              </div>
            </details>

            <details open={accountTab === 'Devices'} className="group border-b border-[#eeeeee]/25 py-1">
              <summary onClick={(event) => { event.preventDefault(); setAccountTab(accountTab === 'Devices' ? null : 'Devices'); setAccountNotice(''); }} className="flex cursor-pointer list-none items-center justify-between gap-4 py-5 text-lg font-black [&::-webkit-details-marker]:hidden">Devices<Chevron direction={accountTab === 'Devices' ? 'up' : 'down'} /></summary>
              <div className="pb-6">
                <div className="rounded-2xl border border-[#eeeeee]/20 bg-[#003339]">
                  <div className="border-b border-[#eeeeee]/25 p-6"><h2 className="text-xl font-black">Active devices</h2><p className="mt-1 text-xs text-[#eeeeee]/75">Review devices with access to your account.</p></div>
                  <div className="divide-y divide-[#eeeeee]/10">
                    {activeDevices.map((device) => <div key={device.id} className="flex items-center gap-4 p-5"><span className="grid size-11 shrink-0 place-items-center rounded-full bg-[#003339]"><Icon name="devices" /></span><div className="min-w-0 flex-1"><p className="font-black">{device.name}</p><p className="mt-1 text-xs text-[#eeeeee]/75">{device.detail}</p></div>{device.current ? <span className="text-xs font-bold">This device</span> : <button onClick={() => { setActiveDevices((current) => current.filter((item) => item.id !== device.id)); setAccountNotice(`${device.name} was signed out.`); }} className="border border-[#eeeeee]/25 px-4 py-2 text-xs font-bold hover:bg-[#003339]">Sign out</button>}</div>)}
                  </div>
                </div>
              </div>
            </details>

            <details open={accountTab === 'Privacy'} className="group border-b border-[#eeeeee]/25 py-1">
              <summary onClick={(event) => { event.preventDefault(); setAccountTab(accountTab === 'Privacy' ? null : 'Privacy'); setAccountNotice(''); }} className="flex cursor-pointer list-none items-center justify-between gap-4 py-5 text-lg font-black [&::-webkit-details-marker]:hidden">Privacy & preferences<Chevron direction={accountTab === 'Privacy' ? 'up' : 'down'} /></summary>
              <div className="pb-6">
              <div className="space-y-4">
                <CollectionPrivacy />
                <div className="rounded-2xl border border-[#eeeeee]/20 bg-[#003339] p-6"><h2 className="text-xl font-black">Playback preferences</h2><div className="mt-5 space-y-5"><div className="flex items-center justify-between gap-4"><div><p className="text-sm font-bold">Autoplay next episode</p><p className="mt-1 text-xs text-[#eeeeee]/75">Continue series without interruption.</p></div><Switch label="Autoplay next episode" checked={autoplay} onChange={setAutoplay} /></div><div className="flex items-center justify-between gap-4"><div><p className="text-sm font-bold">Product updates</p><p className="mt-1 text-xs text-[#eeeeee]/75">Occasional email about new features.</p></div><Switch label="Product updates" checked={marketing} onChange={setMarketing} /></div></div></div>
                <div className="rounded-2xl border border-[#eeeeee]/20 bg-[#003339] p-6"><div className="flex items-start gap-4"><span className="grid size-11 shrink-0 place-items-center rounded-full bg-[#003339] text-[#eeeeee] shadow-2xl"><Icon name="shield" /></span><div><h2 className="text-xl font-black">Security</h2><p className="mt-1 text-sm text-[#eeeeee]/75">Protect your account and sessions.</p></div></div><div className="mt-6 divide-y divide-[#eeeeee]/10 border-y border-[#eeeeee]/20"><div className="flex items-center justify-between py-4"><div><p className="text-sm font-bold">Password</p><p className="mt-1 text-xs text-[#eeeeee]/75">Last changed 3 months ago</p></div><button onClick={() => setAccountNotice('Password reset instructions were prepared.')} className="text-xs font-black underline">Change</button></div><div className="flex items-center justify-between py-4"><div><p className="text-sm font-bold">Two-step verification</p><p className="mt-1 text-xs text-[#eeeeee]/75">Require a code on new devices.</p></div><Switch label="Two-step verification" checked={twoStep} onChange={(enabled) => { setTwoStep(enabled); setAccountNotice(`Two-step verification ${enabled ? 'enabled' : 'disabled'}.`); }} /></div></div></div>
                <ViewingActivity account={account} activity={activity.filter(entry => entry.category !== 'Podcast' && !entry.id.startsWith('local-audio-'))} onClear={() => { setActivity([]); syncViewer('clear-history', {}); }} titleIds={content.map(item => item.id)} preferences={{ autoplay, marketing, autoCaptions }} />
              </div>
              </div>
            </details>
          </section>
        )) : detail ? (
          <section className="mx-auto max-w-[1320px] px-5 py-5 sm:px-8 lg:py-7">
            <button onClick={() => setDetail(null)} className="shelf-action mb-6 inline-flex items-center gap-2 py-2 text-base font-bold"><Chevron direction="back" /> Back to {section}</button>
            <div className="movie-detail-hero relative isolate min-h-[520px] overflow-hidden rounded-[1.75rem] bg-[#202020] sm:min-h-[600px]">
              {posterImages[detail.id] && <Artwork cover={posterImages[detail.id]} className="absolute inset-0 size-full" />}
              <div className="absolute inset-0 bg-gradient-to-r from-[#202020] via-[#202020]/75 to-transparent" />
              <div className="relative z-10 flex min-h-[520px] max-w-2xl flex-col justify-end p-6 text-[#eeeeee] sm:min-h-[600px] sm:p-12">
                <h1 className="mt-4 text-3xl font-black tracking-[-0.04em] sm:text-5xl lg:text-6xl">{detail.title}</h1>
                <p className="mt-4 text-sm font-semibold text-[#eeeeee]/85">{formatTitleMetadata(detail)}</p>
                <p className="mt-6 max-w-lg text-base leading-7 text-[#eeeeee]/85">{detail.synopsis}</p>
                <div className="mt-8 flex flex-wrap gap-3">
                  {publisherLinks[detail.id] && !(detail.id === 'vid-01' && bunny) ? (
                    <a href={publisherLinks[detail.id]} target="_blank" rel="noreferrer" className="action-primary flex items-center gap-3 px-6 py-3.5 text-sm font-black"><Icon name="play" size={18} /> Watch</a>
                  ) : (
                    <button onClick={() => requestPlayback(detail)} className="action-primary flex items-center gap-3 px-6 py-3.5 text-sm font-black"><Icon name="play" size={18} /> Watch</button>
                  )}
                  <button onClick={() => { syncViewer('library', { id: detail.id, saved: !library.includes(detail.id) }); if (library.includes(detail.id)) setLibrary(current => current.filter(id => id !== detail.id)); else { setLibrary(current => [...current, detail.id]); setCollectionPrompt(detail); } }} aria-pressed={library.includes(detail.id)} className="action-secondary flex min-h-11 items-center gap-2 px-4 text-xs font-bold"><Icon name={library.includes(detail.id) ? 'check' : 'bookmark'} size={17} />{library.includes(detail.id) ? 'Saved to library' : 'Save to library'}</button>
                </div>
              </div>
            </div>
            {detail.id.startsWith('local-') && <CompressionStats key={`stats-${detail.id}`} id={detail.id} />}
            <Discussion key={detail.id + (account?.id ?? selectedProfile?.id ?? 'guest')} accountName={account?.name} displayName={selectedProfile?.name} titleId={detail.id} profilePicture={profilePictures[selectedProfile?.id ?? 1]} />
          </section>
        ) : section === 'Explore collections' ? (
          <section className="mx-auto max-w-[1320px] px-5 py-7 sm:px-8 lg:py-9">
            <button type="button" onClick={() => openLibraryView(false)} className="shelf-action mb-6 inline-flex items-center gap-2 py-2 text-base font-bold"><Chevron direction="back" /> My Library</button>
            <h1 className="mb-8 text-4xl font-black tracking-[-0.05em]">Explore collections</h1>
            <Collections mode="explore" query={query} titles={watchedContent} libraryIds={library} recentIds={activity.map(entry => entry.id)} posterImages={posterImages} onOpenTitle={(item) => { const match = content.find(title => title.id === item.id); if (match) openDetails(match); }} />
          </section>
        ) : listView ? (
          <section className="mx-auto max-w-[1320px] px-5 py-7 sm:px-8 lg:py-9">
            <button onClick={() => setListView('')} className="shelf-action mb-6 inline-flex items-center gap-2 py-2 text-base font-bold"><Chevron direction="back" /> Back</button>
            <h1 className="mb-8 text-4xl font-black tracking-[-0.05em]">{listView}</h1>
            <div className="flex flex-wrap gap-5">{(listView === recommendationShelf ? recommendations : listView === 'Continue watching' ? available.filter(item => item.progress > 0 && item.progress < 95) : available).map((item) => renderCard(item, listView === 'Continue watching', false, 'h2'))}</div>
          </section>
        ) : (
          <>
            {section === 'Home' && !query && (
              <section>
                <div className="hero-bloom relative overflow-hidden text-[#eeeeee]">
                  <div className="hero-artwork pointer-events-none absolute inset-0" aria-hidden="true">
                    {posterImages[content[0].id] && <Artwork cover={posterImages[content[0].id]} className="absolute inset-0 size-full opacity-65" />}
                    <div className="hero-fade absolute inset-0" />
                  </div>
                  <div className="relative z-10 mx-auto flex min-h-[680px] max-w-[1320px] items-end px-6 pt-24 sm:min-h-[740px] sm:px-12 lg:px-16">
                    <div className="max-w-2xl pb-20 pt-10 sm:pb-24 sm:pt-12">
                      <p className="mb-4 font-sans text-xs font-bold uppercase tracking-[0.18em] text-[#cdf100] sm:text-sm">Movie of the week</p>
                      <h1 className="text-[clamp(2.6rem,6vw,5.75rem)] font-black uppercase leading-[0.96] tracking-[-0.04em]">{content[0].title}</h1>
                      <p className="mt-6 text-xs leading-6 text-[#eeeeee]/85 min-[380px]:text-sm sm:text-base">{content[0].description ?? content[0].synopsis}</p>
                      <div className="mt-8 flex flex-wrap items-center gap-3">
                        {bunny ? (
                          <button onClick={() => openPlayer(content[0])} className="action-primary flex items-center gap-3 px-6 py-3.5 text-sm font-bold"><Icon name="play" size={18} /> Watch</button>
                        ) : catalog === null ? (
                          <button disabled className="action-primary flex items-center gap-3 px-6 py-3.5 text-sm font-bold opacity-50"><Icon name="play" size={18} /> Watch</button>
                        ) : (
                          <a href={publisherLinks[content[0].id]} target="_blank" rel="noreferrer" className="action-primary flex items-center gap-3 px-6 py-3.5 text-sm font-bold"><Icon name="play" size={18} /> Watch</a>
                        )}
                        <button onClick={() => openDetails(content[0])} className="px-3 py-3.5 text-sm font-bold text-[#eeeeee] underline decoration-[#eeeeee]/40 underline-offset-4 hover:text-[#cdf100] hover:decoration-[#cdf100]">More info</button>
                      </div>
                    </div>
                  </div>
                </div>
              </section>
            )}
            <div className={`relative z-10 mx-auto max-w-[1320px] px-5 pb-10 sm:px-8 ${section === 'Home' && !query ? 'pt-12 sm:pt-16' : 'pt-6'}`}>
              {section !== 'Home' && (
                <div className={section === 'My Library' && collectionOpen ? 'sr-only' : 'mb-10 flex flex-wrap items-end justify-between gap-4'}>
                  <h1 className="text-4xl font-black tracking-[-0.05em]">{section}</h1>
                  {(section === 'Movies' || section === 'Series') && (
                    <label className={`${pillControl} relative inline-flex max-w-full items-center`}>
                      <select aria-label="Filter by genre" value={genreFilter} onChange={event => setGenreFilter(event.target.value)} className="genre-select h-full max-w-full cursor-pointer appearance-none rounded-full bg-transparent pl-4 pr-11 text-sm outline-none">
                        {genreOptions.map(genre => <option key={genre}>{genre}</option>)}
                      </select>
                      <Chevron direction="down" className="pointer-events-none absolute right-3 text-xl" />
                    </label>
                  )}
                </div>
              )}
              {section === 'My Library' && (!query || collectionOpen) && <Collections onSelectionChange={setCollectionOpen} titles={watchedContent} libraryIds={library} recentIds={activity.map(entry => entry.id)} posterImages={posterImages} onOpenTitle={(item) => { const match = content.find(title => title.id === item.id); if (match) openDetails(match); }} />}
              {section === 'My Library' && !collectionOpen && !query && <button type="button" onClick={() => openLibraryView(true)} className="library-discovery mb-12 -mt-4 flex min-h-36 w-full items-center justify-between gap-5 rounded-2xl border border-[#cdf100]/65 px-7 py-8 text-left shadow-lg transition-transform hover:-translate-y-0.5 sm:min-h-40 sm:px-10"><span><span className="block text-xs font-black uppercase tracking-[0.18em] text-[#cdf100]">Discover</span><span className="mt-2 block text-2xl font-bold text-[#eeeeee]">Find your next watch</span><span className="mt-1 block text-sm text-[#eeeeee]/75">Browse collections shared by other viewers for fresh ideas.</span></span><Chevron /></button>}
              {section === 'My Library' ? (!collectionOpen && (
                <section>
                  <h2 className="mb-5 text-2xl font-black">Saved titles</h2>
                  {available.length ? <div className="flex flex-wrap gap-5">{available.map(item => renderCard(item))}</div> : <p className="border border-dashed border-[#eeeeee]/50 p-8 text-sm text-[#eeeeee]/75">{query ? 'No saved titles match your search.' : 'No saved titles yet.'}</p>}
                </section>
              )) : query ? (
                <>{renderShelf(`Search results for “${query}”`, available)}</>
              ) : available.length ? (
                <>
                  {renderShelf('Continue watching', available.filter(item => item.progress > 0 && item.progress < 95), true, section === 'Home')}
                  {renderShelf('Most popular', [...available].reverse(), false, section === 'Home')}
                  {recommendations.length > 0 && renderShelf(recommendationShelf, recommendations, false, section === 'Home')}
                </>
              ) : (
                <div className="border border-dashed border-[#eeeeee]/50 py-16 text-center"><p className="font-bold">No titles found</p></div>
              )}
            </div>
          </>
        )}
      </main>

      <footer className="site-footer mt-10 border-t border-[#eeeeee]/10">
        <div className="mx-auto flex max-w-[1320px] flex-col gap-4 px-5 py-8 sm:px-8 md:flex-row md:items-center md:justify-between">
          <div className="flex items-center gap-2.5">
            <img src={`${import.meta.env.BASE_URL}favicon.png`} alt="" className="h-6 w-auto" width={21} height={24} />
            <img src={`${import.meta.env.BASE_URL}FLOPPY.png`} alt="Floppy" className="h-4 w-auto" width={69} height={16} />
          </div>
          <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-sm leading-6 text-[#eeeeee]/70">
            <p>Featured films © Blender Foundation</p>
            <a href="/artwork/credits.html" target="_blank" rel="noreferrer" className="font-semibold text-[#eeeeee] underline decoration-[#eeeeee]/40 underline-offset-4 hover:text-[#cdf100] hover:decoration-[#cdf100]">Artwork credits</a>
          </div>
        </div>
      </footer>

      {collectionPrompt && <AddToCollection titleId={collectionPrompt.id} category={collectionPrompt.category} onClose={() => setCollectionPrompt(null)} />}

      {playerOpen && (
        <dialog ref={playerDialog} aria-labelledby="player-title" onCancel={event => {
          event.preventDefault();
          if (activePlayerPanel) closePlayerPanel();
          else if (playerFullscreen) void togglePlayerFullscreen();
          else closePlayer();
        }} className="player-screen fixed inset-0 m-0 h-dvh max-h-none w-screen max-w-none overflow-hidden bg-[#202020] text-[#eeeeee]">
          <div ref={playerSurface} className="player-surface relative h-full min-h-0" data-controls-hidden={!playerChromeVisible || undefined}
            onPointerMove={revealWithPointer} onPointerDown={revealWithPointer} onFocusCapture={revealPlayerChrome}
            onKeyDownCapture={event => {
              if (event.key === 'Tab') keyboardUsingPlayer.current = true;
              revealPlayerChrome();
            }}>
            <div className="player-header absolute inset-x-0 top-0 z-30 flex min-h-16 items-center gap-4 px-3 sm:gap-10 sm:px-8">
              <button onClick={closePlayer} className="shelf-action flex shrink-0 items-center gap-1 px-2 py-2 text-sm font-bold sm:gap-2 sm:px-3"><Chevron direction="back" /> Go back</button>
              <p id="player-title" className="min-w-0 flex-1 truncate text-sm font-black">{selected.title}{selected.episodes ? ` · Episode ${selectedEpisode}` : ''}</p>
              <CloseButton autoFocus label="Close" onClick={closePlayer} />
            </div>
            <div className="flex h-full flex-col">
              <div className="player-stage relative flex flex-1 items-center justify-center overflow-hidden">
                <video
                  ref={videoRef}
                  className={`absolute inset-0 h-full w-full bg-[#202020] object-contain captions-${captionSize.toLowerCase()}`}
                  playsInline
                  onLoadedMetadata={(event) => loadMediaMetadata(event.currentTarget)}
                  onResizeCapture={(event) => setActiveVideoHeight(event.currentTarget.videoHeight)}
                  onDurationChange={(event) => updateMediaDuration(event.currentTarget)}
                  onTimeUpdate={(event) => updateMediaTime(event.currentTarget)}
                  onPlay={() => { setPlaying(true); recordViewing(); }}
                  onPause={event => { setPlaying(false); persistProgress(event.currentTarget, true); }}
                  onEnded={() => { setPlaying(false); setWatchPositions(current => { const next = { ...current }; delete next[progressKey]; return next; }); syncViewer('progress', { id: selected.id, episode: progressEpisode, finished: true }); }}
                >
                  {captionSource && <track key={captionSource} ref={captionTrackRef} kind="captions" label={selectedCaption.label} srcLang={selectedCaption.language} src={captionSource}
                    onError={() => { setCaptionError(captionSource); noise.dismiss(); setQualityNotice('Subtitles could not be loaded.'); }} />}
                </video>
                {captionsVisible && activeCaption && <div aria-label="Captions" className={`player-captions pointer-events-none absolute bottom-32 left-1/2 z-20 w-[90%] -translate-x-1/2 whitespace-pre-line text-center font-semibold text-white sm:bottom-36 ${captionSize === 'Small' ? 'text-sm' : captionSize === 'Large' ? 'text-2xl' : 'text-lg'}`}><span className="rounded bg-black/85 px-2 py-1 [box-decoration-break:clone]">{activeCaption}</span></div>}

                {!playing && <button onClick={togglePlayback} aria-label="Play" className="action-primary absolute inset-0 z-20 m-auto grid size-20 place-items-center rounded-full"><Icon name="play" size={30} /></button>}
                {watchTogether.reconnecting && !qualityNotice && <p role="status" className="player-notice absolute left-1/2 top-20 z-20 -translate-x-1/2 p-3 text-sm">Reconnecting to watch together…</p>}
                {qualityNotice && <div className="player-notice absolute left-1/2 top-20 z-20 flex w-[calc(100%-2rem)] max-w-lg -translate-x-1/2 items-center justify-between gap-3 px-4 py-3 text-xs font-semibold leading-5 shadow-xl">
                  <p role="status">{qualityNotice}</p>
                  <button type="button" onClick={() => setQualityNotice('')} className="p-2 text-[#eeeeee]">Dismiss</button>
                </div>}
                {noise.prompt && !captionsVisible && <section aria-labelledby="subtitle-suggestion-title" style={{ backdropFilter: 'none', WebkitBackdropFilter: 'none' }} className="subtitle-suggestion absolute left-1/2 top-20 z-30 w-[calc(100%-2rem)] max-w-md -translate-x-1/2 border p-4 sm:p-5">
                  <div className="flex items-start gap-3">
                    <span className="grid size-10 shrink-0 place-items-center rounded-full bg-[#cdf100]/10 text-[#cdf100]"><Icon name="captions" size={22} /></span>
                    <div className="min-w-0">
                      <h2 id="subtitle-suggestion-title" className="text-base">Subtitle suggestion</h2>
                      <p role="status" className="subtitle-suggestion-message mt-1 text-sm leading-5 text-[#eeeeee]/85">There’s a lot of background noise. Turn on subtitles?</p>
                    </div>
                  </div>
                  <div className="mt-4 flex flex-wrap justify-end gap-2">
                    <button type="button" className="action-secondary min-h-10 px-4 py-2 text-sm font-bold" onClick={noise.dismiss}>Not now</button>
                    <button type="button" className="action-primary min-h-10 px-4 py-2 text-sm font-bold" onClick={enableSubtitles}>Turn on subtitles</button>
                  </div>
                </section>}

                <div className="player-controls absolute inset-x-0 bottom-0 px-3 pb-3 pt-10 sm:px-8 sm:pb-5 sm:pt-20">
                  <input type="range" min="0" max={Math.ceil(mediaDuration / 1000)} step="1" value={Math.floor(mediaTime / 1000)} onChange={seekPlayback} aria-label="Playback position" aria-valuetext={mediaDuration ? `${spokenTime(mediaTime)} of ${spokenTime(mediaDuration)}` : 'Duration unavailable'} disabled={!mediaDuration} className="mb-2 block h-6 w-full cursor-pointer accent-white sm:mb-3" />
                  <div className="flex flex-wrap items-center gap-3 sm:flex-nowrap sm:gap-5">
                    <button onClick={togglePlayback} aria-label={playing ? 'Pause' : 'Play'}><Icon name={playing ? 'pause' : 'play'} size={22} /></button>
                    <div className="flex items-center gap-2">
                      <button onClick={toggleMuted} className={muted ? 'opacity-40' : ''} aria-label={muted ? 'Unmute' : 'Mute'}><Icon name="volume" size={21} /></button>
                      <input aria-label="Volume" type="range" min="0" max="100" value={muted ? 0 : volume} onChange={(event) => changeVolume(Number(event.target.value))} className="h-1 w-16 accent-white sm:w-24" />
                    </div>
                    <span className="text-xs font-semibold">{formatTime(mediaTime)} / {formatTime(mediaDuration)}</span>
                    <div className="ml-auto flex items-center justify-end gap-1 sm:gap-4">
                      {selected.episodes && <button onClick={() => setEpisodePicker(selected)} className="border border-[#eeeeee]/40 px-3 py-1.5 text-[10px] font-bold uppercase">Episodes</button>}
                      {selected.episodes && <button onClick={playNextEpisode} disabled={selectedEpisode >= selected.episodes} className="flex items-center gap-2 border border-[#eeeeee]/40 px-3 py-1.5 text-[10px] font-bold uppercase disabled:cursor-not-allowed disabled:opacity-30" aria-label="Play next episode"><Icon name="next" size={15} /> Next</button>}
                      <button type="button" id="watch-together-toggle" aria-label="Watch together" title="Watch together" aria-expanded={watchPanelOpen} aria-controls={watchPanelOpen ? 'watch-together' : undefined} className="grid size-9 place-items-center" onClick={() => { setWatchPanelOpen(!watchPanelOpen); setSettingsOpen(false); setAccessibilityOpen(false); }}><Icon name="watch-together" size={22} /></button>
                      <button id="subtitle-settings-toggle" onClick={() => { setAccessibilityOpen(!accessibilityOpen); setSettingsOpen(false); setWatchPanelOpen(false); }} className={`grid size-9 place-items-center ${accessibilityOpen || captionsVisible ? 'bg-[#003339] text-[#eeeeee]' : 'bg-[#003339]/10 hover:bg-[#003339]/20'}`} aria-label="Subtitle and accessibility settings" data-captions-selected={captionsVisible || undefined} aria-expanded={accessibilityOpen} aria-controls={accessibilityOpen ? 'subtitle-settings' : undefined}><Icon name="captions" size={22} /></button>
                      <button id="playback-settings-toggle" onClick={() => { setSettingsOpen(!settingsOpen); setAccessibilityOpen(false); setWatchPanelOpen(false); }} className={`grid size-9 place-items-center bg-[#003339]/10 hover:bg-[#003339]/20 ${settingsOpen ? 'bg-[#003339] text-[#eeeeee]' : ''}`} aria-label="Playback settings" aria-expanded={settingsOpen} aria-controls={settingsOpen ? 'playback-settings' : undefined}><Icon name="sliders" size={21} /></button>
                      <button type="button" onClick={() => void togglePlayerFullscreen()} className="grid size-9 place-items-center" aria-label={playerFullscreen ? 'Exit fullscreen' : 'Enter fullscreen'}><Icon name={playerFullscreen ? 'fullscreen-exit' : 'fullscreen'} size={21} /></button>
                    </div>
                  </div>
                </div>
              </div>
            </div>

            {watchPanelOpen && (
              <div id="watch-together" role="dialog" aria-labelledby="watch-together-title" className="player-panel fixed right-3 z-40 w-[calc(100vw-24px)] max-w-[360px] overflow-y-auto border shadow-2xl sm:right-6">
                <div className="flex items-center justify-between gap-3 px-4 pt-3"><h2 id="watch-together-title" className="font-black">Watch together</h2><CloseButton label="Close watch together" onClick={closePlayerPanel} /></div>
                <div className="grid gap-3 p-4 text-sm">
                  {watchTogether.room ? <>
                    <h3 className="font-bold">In this room</h3>
                    <ul className="grid gap-2" aria-label="Viewers">
                      {watchTogether.room.viewers.map(viewer => <li key={viewer.id} className="break-words">{viewer.name}{viewer.you ? ' (you)' : ''}</li>)}
                    </ul>
                    <div className="flex flex-wrap gap-2">
                      <button type="button" onClick={() => void (async () => {
                        try { await navigator.clipboard.writeText(location.href); setQualityNotice('Invite link copied.'); }
                        catch { setQualityNotice('Could not copy the invite link. Copy the address from your browser.'); }
                      })()} className="action-secondary min-h-10 px-3 py-2 text-xs font-bold">Copy invite link</button>
                      <button type="button" onClick={watchTogether.leaveRoom} className="action-secondary min-h-10 px-3 py-2 text-xs font-bold">Leave room</button>
                    </div>
                  </> : <button type="button" disabled={watchTogether.busy || !mediaDuration} onClick={() => void watchTogether.startRoom()} className="action-secondary min-h-10 px-3 py-2 text-xs font-bold disabled:opacity-50">Start watch together</button>}
                </div>
              </div>
            )}

            {settingsOpen && (
              <div id="playback-settings" role="dialog" aria-labelledby="playback-settings-title" style={{ backdropFilter: 'none', WebkitBackdropFilter: 'none' }} className="player-panel fixed right-3 z-40 w-[calc(100vw-24px)] max-w-[360px] overflow-y-auto border shadow-2xl sm:right-6">
                <div className="flex items-center justify-between gap-3 px-4 pt-3"><h2 id="playback-settings-title" className="font-black">Playback settings</h2><CloseButton label="Close settings" onClick={closePlayerPanel} /></div>
                <div className="space-y-5 p-4">
                  <label className="block">
                    <span className="mb-2 block text-xs font-bold text-[#eeeeee]/85">Video quality</span>
                    <select value={videoQuality} onChange={(event) => changeVideoQuality(event.target.value as VideoQuality)} className="h-10 w-full rounded-md border border-[#eeeeee]/30 bg-[#003339] px-3 text-xs font-bold">
                      <option value="auto" disabled={!mediaEntry?.adaptive}>Auto (adaptive)</option>
                      <option value="1080p" disabled={!mediaEntry?.renditions?.['1080p']}>1080p (Best quality)</option>
                      <option value="720p" disabled={!mediaEntry?.renditions?.['720p']}>720p</option>
                      <option value="480p" disabled={!mediaEntry?.renditions?.['480p']}>480p</option>
                      <option value="360p">360p (Data saver)</option>
                    </select>
                  </label>

                  <div className="flex items-center justify-between border border-[#eeeeee]/20 bg-[#003339] p-3">
                    <p className="text-xs font-bold">Compressed file size</p>
                    <span className="text-lg font-black text-[#eeeeee]">{selectedBytes == null ? 'Unavailable' : `${(selectedBytes / 1000000).toFixed(2)} MB`}</span>
                  </div>

                </div>
              </div>
            )}

            {accessibilityOpen && (
              <div id="subtitle-settings" role="dialog" aria-labelledby="subtitle-settings-title" style={{ backdropFilter: 'none', WebkitBackdropFilter: 'none' }} className="player-panel fixed right-3 z-40 w-[calc(100vw-24px)] max-w-[360px] overflow-y-auto border shadow-2xl sm:right-20">
                <div className="flex items-center justify-between gap-3 px-4 pt-3"><h2 id="subtitle-settings-title" className="font-black">Language and accessibility</h2><CloseButton label="Close language and accessibility" onClick={closePlayerPanel} /></div>
                <div className="space-y-5 p-4">
                  <label className="block text-xs font-semibold">Audio language
                    <select value={audioTrack} onChange={event => selectAudioTrack(Number(event.target.value))} className="mt-1 h-10 w-full rounded-lg border border-[#eeeeee]/30 bg-[#003339] px-3 text-xs font-bold">
                      {audioTracks.length ? audioTracks.map((label, index) => <option value={index} key={index}>{label}</option>) : <option value={0}>Original audio</option>}
                    </select>
                  </label>
                  <section>
                    <label className="block text-xs font-semibold">Subtitle language
                      <select value={captionsVisible ? selectedCaption.language : 'none'} onChange={event => changeSubtitleLanguage(event.target.value)} className="mt-1 h-10 w-full rounded-lg border border-[#eeeeee]/30 bg-[#003339] px-3 text-xs font-bold">
                        <option value="none">None</option>
                        {captionTracks.map(track => <option key={track.language} value={track.language}>{track.label}</option>)}
                      </select>
                    </label>
                    {hasCaptions ? <label className="mt-3 block text-xs font-semibold">Subtitle size
                      <select value={captionSize} onChange={(event) => setCaptionSize(event.target.value)} className="mt-1 h-10 w-full rounded-md border border-[#eeeeee]/30 bg-[#003339] px-3 text-xs font-bold">
                        <option>Small</option><option>Medium</option><option>Large</option>
                      </select>
                    </label> : <p className="mt-2 text-xs text-[#eeeeee]/75">Subtitles are unavailable for this title.</p>}
                  </section>
                  <section>
                    <div className="flex items-start justify-between gap-4">
                      <div><h3 className="text-sm font-bold">Noise-based subtitle suggestions</h3><p className="mt-1 text-xs text-[#eeeeee]/75">Use your microphone during playback to suggest subtitles when the room gets loud.</p></div>
                      <Switch label="Noise-based subtitle suggestions" checked={autoCaptions} onChange={setAutoCaptions} disabled={!hasCaptions && !autoCaptions} dark />
                    </div>
                    {noise.error && <p role="status" className="mt-3 text-xs">{noise.error}</p>}
                  </section>
                </div>
              </div>
            )}
          </div>
        </dialog>
      )}

      {episodePicker && (
          <dialog ref={episodeDialog} onCancel={event => { event.preventDefault(); closeEpisodePicker(); }} aria-label={`Choose an episode of ${episodePicker.title}`} style={{ backdropFilter: 'none', WebkitBackdropFilter: 'none' }} className="episode-sheet fixed inset-x-0 bottom-0 m-0 mt-auto max-h-[85dvh] w-full max-w-none overflow-y-auto rounded-t-[28px] border-t border-[#eeeeee]/20 p-5 pb-[max(1.25rem,env(safe-area-inset-bottom))] text-[#eeeeee] backdrop:bg-[#202020]/75 sm:p-8">
            <div className="mx-auto max-w-[1320px]">
              <div className="mb-7 flex flex-wrap items-start justify-between gap-5">
                <div>
                  <h2 className="text-3xl font-black tracking-tight">Episodes</h2>
                </div>
                <div className="flex shrink-0 items-center gap-2 sm:gap-3">
                  {episodePicker.category === 'Series' && <select className="h-10 rounded-full border border-[#eeeeee]/25 bg-[#003339] px-4 text-xs font-bold text-[#eeeeee]" aria-label="Select season"><option>Season 1</option></select>}
                  <CloseButton autoFocus label="Close episodes" onClick={closeEpisodePicker} />
                </div>
              </div>
              <div className="-mx-3 flex snap-x snap-mandatory gap-4 overflow-x-auto px-3 pb-8 pt-4">
                {Array.from({ length: episodePicker.episodes ?? 0 }).map((_, index) => {
                  const episode = index + 1;
                  const active = selected.id === episodePicker.id && selectedEpisode === episode;
                  return (
                    <button key={episode} onClick={() => openPlayer(episodePicker, episode)} aria-current={active ? 'true' : undefined} className={`episode-card relative w-[70vw] max-w-[240px] shrink-0 snap-start rounded-2xl border p-2.5 text-left hover:z-10 sm:w-[240px] ${active ? 'bg-[#003339]' : 'border-[#eeeeee]/20 bg-[#202020] hover:border-[#eeeeee]/55'}`}>
                      <span className="episode-thumbnail relative block aspect-video w-full overflow-hidden rounded-xl"><span className="absolute bottom-3 left-3 rounded-full bg-[#202020]/75 px-2.5 py-1 text-[10px] font-bold text-[#eeeeee]">{active ? 'Now playing' : `Episode ${episode}`}</span></span>
                      <span className="mt-3 block px-1 text-[11px] font-medium text-[#eeeeee]/75">{42 + episode} min</span>
                      <span className="mb-1 mt-1 block truncate px-1 text-sm font-bold text-[#eeeeee]">Name of episode {episode}</span>
                    </button>
                  );
                })}
              </div>
            </div>
          </dialog>
      )}
    </div>
  );
}
