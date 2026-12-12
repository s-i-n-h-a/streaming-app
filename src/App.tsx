import Chevron from './Chevron';
import ViewingActivity from './ViewingActivity';
import { addActivity, parseActivity } from './activity';
import type { ActivityEntry } from './activity';
import Switch from './Switch';
import CollectionPrivacy from './CollectionPrivacy';
import MembershipPage, { planPrices } from './MembershipPage';
import type { Plan } from './MembershipPage';
import AddToCollection from './AddToCollection';
import Discussion from './Discussion';
import Collections from './Collections';
import CompressionStats from './CompressionStats';
import Artwork from './Artwork';
import type { Cover } from './Artwork';
import { useNoiseCaptionPrompt } from './useNoiseCaptionPrompt';
import { useEffect, useMemo, useRef, useState } from 'react';
import { useMediaPlayback } from './mediaPlayback';
import type { CatalogEntry, ResumePosition } from './mediaPlayback';

type Modality = 'video' | 'audio';
type Quality = 'best' | 'save-data';
type VideoQuality = 'auto' | '720p' | '480p' | '360p';
type Section = 'Home' | 'Movies' | 'Series' | 'Podcasts' | 'My Library' | 'Explore collections';
type AccountTab = 'Overview' | 'Membership' | 'Devices' | 'Privacy';
type IconName = 'bookmark' | 'captions' | 'card' | 'check' | 'close' | 'devices' | 'download' | 'menu' | 'next' | 'pause' | 'play' | 'search' | 'settings' | 'shield' | 'sliders' | 'volume';

const iconPaths: Record<IconName, React.ReactNode> = {
  bookmark: <path d="M6 4h12v17l-6-4-6 4V4Z" />,
  captions: <><rect x="3" y="5" width="18" height="14" rx="2" /><path d="M7 10h4M7 14h6M15 10h2M15 14h2" /></>,
  card: <><rect x="3" y="5" width="18" height="14" rx="2" /><path d="M3 10h18M7 15h3" /></>,
  check: <path d="m5 12 4 4L19 6" />,
  close: <path d="m5 5 14 14M19 5 5 19" />,
  devices: <><rect x="3" y="4" width="14" height="11" rx="1" /><path d="M8 20h4M10 15v5M19 9h2v11h-6v-3" /></>,
  download: <><path d="M12 3v12M7 10l5 5 5-5" /><path d="M4 20h16" /></>,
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
  'video-pattern': artwork('color-and-motion'),
  'aud-01': artwork('preserve-this-podcast'),
  'aud-02': artwork('plain-txt-podcast'),
};

const publisherLinks: Record<string, string> = {
  'vid-01': 'https://studio.blender.org/projects/big-buck-bunny/',
  'vid-02': 'https://studio.blender.org/projects/sintel/',
  'vid-03': 'https://studio.blender.org/projects/caminandes-2/',
  'vid-04': 'https://studio.blender.org/projects/coffee-run/',
  'vid-05': 'https://studio.blender.org/projects/tears-of-steel/',
  'vid-06': 'https://studio.blender.org/projects/dailydweebs/',
  'vid-07': 'https://studio.blender.org/projects/spring/',
  'aud-01': 'https://preservethispodcast.org/',
  'aud-02': 'https://github.com/publishing-bitbytebit/PlainTxtPodcast#readme',
};

const catalogueTitles = [
  { id: 'vid-01', modality: 'video' as const, category: 'Film', title: 'Big Buck Bunny', length: 'Short film', year: '2008', genre: 'Animation', description: 'A gentle rabbit takes on three woodland troublemakers.', shade: 'from-zinc-200 to-zinc-950', progress: 38 },
  { id: 'vid-02', modality: 'video' as const, category: 'Film', title: 'Sintel', length: 'Short film', year: '2010', genre: 'Fantasy', description: 'A young traveler searches for the dragon she once rescued.', shade: 'from-zinc-400 to-black', progress: 67 },
  { id: 'vid-05', modality: 'video' as const, category: 'Film', title: 'Tears of Steel', length: 'Short film', year: '2012', genre: 'Sci-Fi', description: 'A team in a future Amsterdam sets out to stop an army of robots.', shade: 'from-zinc-300 to-zinc-800', progress: 14 },
  { id: 'vid-07', modality: 'video' as const, category: 'Film', title: 'Spring', length: 'Short film', year: '2019', genre: 'Fantasy', description: 'A young shepherd and her dog encounter ancient spirits as winter comes to an end.', shade: 'from-zinc-200 to-zinc-800', progress: 29 },
  { id: 'vid-03', modality: 'video' as const, category: 'Series', title: 'Caminandes', length: 'Animated series', year: '', genre: 'Animation', description: 'A llama named Koro finds that even simple errands can become adventures in Patagonia.', shade: 'from-zinc-100 to-zinc-700', progress: 22 },
  { id: 'vid-04', modality: 'video' as const, category: 'Film', title: 'Coffee Run', length: 'Short film', year: '2020', genre: 'Animation', description: 'A young woman races through bittersweet memories of a past relationship.', shade: 'from-zinc-700 to-black', progress: 51 },
  { id: 'vid-06', modality: 'video' as const, category: 'Film', title: 'The Daily Dweebs', length: 'Short film', year: '2017', genre: 'Comedy', description: 'A backyard filled with unruly animals turns an ordinary day into chaos.', shade: 'from-zinc-500 to-zinc-950', progress: 44 },
  { id: 'video-pattern', modality: 'video' as const, category: 'Film', title: 'Color and Motion', length: '30 seconds', year: '', genre: 'Video', description: 'A geometric color pattern with a steady tone for comparing playback quality.', shade: 'from-zinc-300 to-zinc-900', progress: 0 },
  { id: 'aud-01', modality: 'audio' as const, category: 'Podcast', title: 'Preserve This Podcast', length: '5-part series', year: '', genre: 'Culture', description: 'Archivists explore how podcasters can protect their recordings from digital decay.', shade: 'from-zinc-200 to-zinc-800', progress: 45 },
  { id: 'aud-02', modality: 'audio' as const, category: 'Podcast', title: 'plain.txt podcast', length: '', year: '2019', genre: 'Technology', description: 'Conversations about accessibility, collaboration, and digital humanities.', shade: 'from-zinc-400 to-zinc-950', progress: 73 },
  { id: 'aud-03', modality: 'audio' as const, category: 'Podcast', title: 'Sound Check', length: '30 seconds', year: '', genre: 'Technology', description: 'A steady tone for comparing audio quality settings.', shade: 'from-zinc-300 to-zinc-900', progress: 18 },
];
type Title = Omit<(typeof catalogueTitles)[number], 'modality'> & {
  modality: Modality;
  episodes?: number;
};

const genresBySection: Partial<Record<Section, string[]>> = {
  Movies: ['Action', 'Adventure', 'Animation', 'Comedy', 'Crime', 'Documentary', 'Drama', 'Family', 'Fantasy', 'History', 'Horror', 'Music', 'Mystery', 'Romance', 'Sci-Fi', 'Thriller', 'War', 'Western'],
  Series: ['Action', 'Adventure', 'Animation', 'Comedy', 'Crime', 'Documentary', 'Drama', 'Family', 'Fantasy', 'History', 'Horror', 'Kids', 'Mystery', 'Reality', 'Romance', 'Sci-Fi', 'Thriller'],
  Podcasts: ['Arts', 'Business', 'Comedy', 'Culture', 'Education', 'Fiction', 'Health & Fitness', 'History', 'Music', 'News', 'Science', 'Society', 'Sports', 'Technology', 'True Crime'],
};

const formatTime = (ms: number) => `${Math.floor(ms / 60000)}:${String(Math.floor(ms / 1000) % 60).padStart(2, '0')}`;

export default function App() {
  const [section, setSection] = useState<Section>(() => { const params = new URLSearchParams(window.location.search); return params.has('explore') ? 'Explore collections' : params.has('collection') ? 'My Library' : 'Home'; });
  const [navScrolled, setNavScrolled] = useState(() => window.scrollY > 24);
  useEffect(() => {
    const updateNavigation = () => setNavScrolled(window.scrollY > 24);
    window.addEventListener('scroll', updateNavigation, { passive: true });
    return () => window.removeEventListener('scroll', updateNavigation);
  }, []);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [collectionOpen, setCollectionOpen] = useState(() => new URLSearchParams(window.location.search).has('collection'));
  const [query, setQuery] = useState('');
  const [genreFilter, setGenreFilter] = useState('All genres');
  const [detail, setDetail] = useState<Title | null>(null);
  const [collectionPrompt, setCollectionPrompt] = useState<Title | null>(null);
  const [selectedEpisode, setSelectedEpisode] = useState(1);
  const [episodePicker, setEpisodePicker] = useState<Title | null>(null);
  const [accountOpen, setAccountOpen] = useState(false);
  const [accountTab, setAccountTab] = useState<AccountTab | null>('Overview');
  const [accountNotice, setAccountNotice] = useState('');
  const [accountEmail, setAccountEmail] = useState(() => {
    try { return localStorage.getItem('prototype-account-email') || 'alex@example.com'; } catch { return 'alex@example.com'; }
  });
  const [emailDraft, setEmailDraft] = useState('');
  const [editingEmail, setEditingEmail] = useState(false);
  const [editingProfile, setEditingProfile] = useState<number | null>(null);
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
          (catalogueTitles.some(item => item.id === id) || /^local-(video|audio)-[0-9a-f]{24}$/.test(id)));
      }
    } catch { /* Continue with the prototype's initial saved titles. */ }
    return ['vid-03', 'aud-01'];
  });
  const [activity, setActivity] = useState<ActivityEntry[]>(() => {
    try { return parseActivity(localStorage.getItem('viewing-activity')); } catch { return []; }
  });
  const [downloads, setDownloads] = useState<string[]>(['vid-03']);
  const [twoStep, setTwoStep] = useState(false);
  const [wifiDownloads, setWifiDownloads] = useState(true);
  const [autoplay, setAutoplay] = useState(true);
  const [marketing, setMarketing] = useState(false);
  const [activeDevices, setActiveDevices] = useState([
    { id: 1, name: 'Chrome on Mac', detail: 'Current device · Lisbon, PT', current: true },
    { id: 2, name: 'Living room TV', detail: 'Last active 2 hours ago', current: false },
    { id: 3, name: 'Mia’s tablet', detail: 'Downloaded 3 titles', current: false },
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
  const [selected, setSelected] = useState<Title>(catalogueTitles[0]);
  const [playerOpen, setPlayerOpen] = useState(false);
  const [playing, setPlaying] = useState(false);
  const [muted, setMuted] = useState(false);
  const [volume, setVolume] = useState(75);
  const [position, setPosition] = useState(0);
  const [mediaTime, setMediaTime] = useState(0);
  const [mediaDuration, setMediaDuration] = useState(0);
  const [catalog, setCatalog] = useState<CatalogEntry[] | null>(null);
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [accessibilityOpen, setAccessibilityOpen] = useState(false);
  const [videoQuality, setVideoQuality] = useState<VideoQuality>('auto');
  const [activeVideoHeight, setActiveVideoHeight] = useState(0);
  const [audioQuality, setAudioQuality] = useState<Quality>('best');
  const [audioTrack, setAudioTrack] = useState('English');
  const [captionSize, setCaptionSize] = useState('Medium');
  const [playbackSpeed, setPlaybackSpeed] = useState('1×');
  const [playbackMode, setPlaybackMode] = useState<Modality>('video');
  const [qualityNotice, setQualityNotice] = useState('');
  const [captions, setCaptions] = useState(false);
  const [autoCaptions, setAutoCaptions] = useState(false);
  const [captionError, setCaptionError] = useState<string | null>(null);
  const [captionLanguage, setCaptionLanguage] = useState('en');
  const [activeCaption, setActiveCaption] = useState('');
  const captionTrackRef = useRef<HTMLTrackElement | null>(null);
  const playerFullscreenRef = useRef(false);
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const audioRef = useRef<HTMLAudioElement | null>(null);
  const activeMedia = () => playbackMode === 'video' ? videoRef.current : audioRef.current;
  const resumeRef = useRef<ResumePosition | null>(null);
  const bunny = catalog?.find(entry => !entry.demo && entry.kind === 'video' && entry.title.toLowerCase() === 'big buck bunny');
  const content = useMemo<Title[]>(() => [
    ...catalogueTitles,
    ...(catalog ?? []).filter(entry => !entry.demo && entry.id !== bunny?.id).map(entry => ({
      id: entry.id, modality: entry.kind, title: entry.title,
      category: entry.kind === 'video' ? 'Film' : 'Podcast',
      genre: entry.kind === 'video' ? 'Video' : 'Audio',
      length: '', year: '', description: 'From the media server.',
      shade: 'from-zinc-300 to-zinc-900', progress: 0,
    })),
  ], [catalog, bunny?.id]);
  const posterImages = useMemo(() => {
    const images = { ...catalogueArtwork };
    for (const entry of catalog ?? []) if (entry.coverImages || entry.coverImage) images[entry.id] = entry.coverImages ?? entry.coverImage!;
    return images;
  }, [catalog]);

  useEffect(() => {
    try { localStorage.setItem('prototype-family-profiles', JSON.stringify(profiles)); } catch { /* Storage may be unavailable. */ }
  }, [profiles]);

  useEffect(() => {
    try { localStorage.setItem('prototype-account-email', accountEmail); localStorage.setItem('prototype-plan', plan); } catch { /* Storage may be unavailable. */ }
  }, [accountEmail, plan]);

  useEffect(() => {
    try { localStorage.setItem('viewing-activity', JSON.stringify(activity)); } catch { /* Storage may be unavailable. */ }
  }, [activity]);

  useEffect(() => {
    try { localStorage.setItem('saved-library', JSON.stringify(library)); } catch { /* Storage may be unavailable. */ }
  }, [library]);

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

  const sectionItems = content.filter((item) =>
    section === 'Home' ||
    (section === 'Movies' && item.category === 'Film') ||
    (section === 'Series' && item.category === 'Series') ||
    (section === 'Podcasts' && item.modality === 'audio') ||
    (section === 'My Library' && library.includes(item.id))
  );
  const genreOptions = ['All genres', ...Array.from(new Set([...(genresBySection[section] ?? []), ...sectionItems.map((item) => item.genre)])).sort()];
  const available = sectionItems.filter((item) => {
    const matchesSection =
      section === 'Home' ||
      (section === 'Movies' && item.category === 'Film') ||
      (section === 'Series' && item.category === 'Series') ||
      (section === 'Podcasts' && item.modality === 'audio') ||
      (section === 'My Library' && library.includes(item.id));
    const matchesGenre = genreFilter === 'All genres' || item.genre === genreFilter;
    return matchesSection && matchesGenre && item.title.toLowerCase().includes(query.toLowerCase());
  });
  const isLocalTitle = selected.id.startsWith('local-');
  const mediaEntry = selected.id === 'vid-01' && bunny ? bunny : catalog?.find(entry =>
    isLocalTitle ? entry.id === selected.id : entry.demo && entry.kind === playbackMode);
  const captionTracks = playbackMode !== 'video' ? [] : selected.id === 'video-pattern'
    ? [{ language: 'en', label: 'English', url: '/captions/color-and-motion.vtt' }]
    : mediaEntry?.captionTracks?.length ? mediaEntry.captionTracks
    : mediaEntry?.captions ? [{ language: 'en', label: 'English', url: mediaEntry.captions }] : [];
  const selectedCaption = captionTracks.find(track => track.language === captionLanguage) ?? captionTracks[0];
  const captionSource = selectedCaption?.url;
  const hasCaptions = Boolean(captionSource && captionError !== captionSource);
  const captionsVisible = captions && hasCaptions;
  const noise = useNoiseCaptionPrompt(playerOpen && hasCaptions ? selected.id : null, autoCaptions, playing && !captionsVisible);

  useEffect(() => {
    const track = captionTrackRef.current?.track;
    setActiveCaption('');
    if (!track) return;
    const updateCaption = () => {
      setActiveCaption(captionsVisible
        ? Array.from(track.activeCues ?? []).map(cue => (cue as VTTCue).text).join('\n')
        : '');
    };
    track.addEventListener('cuechange', updateCaption);
    track.mode = captionsVisible ? 'hidden' : 'disabled';
    updateCaption();
    return () => { track.removeEventListener('cuechange', updateCaption); };
  }, [captionsVisible, captionSource, playerOpen]);

  const adaptive = playbackMode === 'video' && videoQuality === 'auto' ? mediaEntry?.adaptive : null;
  const profile = playbackMode === 'audio' ? audioQuality : videoQuality === 'auto' ? '720p' : videoQuality;
  const rendition = mediaEntry?.renditions?.[profile];
  const legacyQuality = profile === '360p' || profile === 'save-data' ? 'save-data' : 'best';
  const playlist = adaptive ?? rendition?.playlist ?? null;
  const file = rendition?.file ?? `/media/${playbackMode}/${legacyQuality}`;
  const activeProfile = adaptive && activeVideoHeight ? `${activeVideoHeight}p` : profile;
  const selectedBytes = mediaEntry?.renditions?.[activeProfile]?.bytes ?? mediaEntry?.versions?.[legacyQuality]?.bytes;
  const ready = playerOpen && catalog !== null;
  useMediaPlayback(playbackMode === 'video' ? videoRef : audioRef, ready ? playlist : null,
    ready ? file : null, resumeRef, setQualityNotice, setPlaying);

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

  const recordViewing = () => {
    const episode = selected.episodes ? selectedEpisode : null;
    const entry: ActivityEntry = { id: selected.id, title: selected.title, category: selected.category, genre: selected.genre, episode, playedAt: new Date().toISOString() };
    setActivity(current => addActivity(current, entry));
  };

  const openPlayer = (item: Title, episode = selectedEpisode) => {
    const sameSource = item.id === selected.id ||
      (!item.id.startsWith('local-') && !isLocalTitle && item.modality === playbackMode);
    const previous = activeMedia();
    setSelected(item);
    if (item.episodes) setSelectedEpisode(episode);
    setEpisodePicker(null);
    setPlaybackMode(item.modality);
    setPlayerOpen(true);
    setPlaying(Boolean(playerOpen && sameSource && previous && !previous.paused));
    setSettingsOpen(false);
    setAccessibilityOpen(false);
    setPosition(0);
    setMediaTime(0);
    if (!playerOpen || !sameSource) {
      setMediaDuration(0);
      setActiveVideoHeight(0);
    }
    resumeRef.current = null;
    setQualityNotice('');
    setCaptions(false);
    setCaptionError(null);
    if (playerOpen && previous && sameSource) {
      previous.currentTime = 0;
      void previous.play().catch(() => setQualityNotice('Press play to start playback.'));
    }

  };

  const closePlayer = () => {
    if (playerFullscreenRef.current && document.fullscreenElement) {
      void document.exitFullscreen().catch(() => {});
    }
    playerFullscreenRef.current = false;
    setPlayerOpen(false);
    setPlaying(false);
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

  const changeAudioQuality = (value: Quality) => {
    if (value === audioQuality) return;
    rememberPosition();
    setAudioQuality(value);
    setQualityNotice('');
  };

  const loadMediaMetadata = (media: HTMLMediaElement) => {
    media.volume = volume / 100;
    media.muted = muted;
    if (playbackMode === 'audio') media.playbackRate = Number(playbackSpeed.replace('×', ''));
    updateMediaDuration(media);
    const previous = resumeRef.current;
    resumeRef.current = null;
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

  const updateMediaTime = (media: HTMLMediaElement) => {
    setMediaTime(media.currentTime * 1000);
    setPosition(media.duration ? media.currentTime / media.duration * 100 : 0);
  };

  const updateMediaDuration = (media: HTMLMediaElement) => {
    setMediaDuration(Number.isFinite(media.duration) ? media.duration * 1000 : 0);
  };

  const playNextEpisode = () => {
    if (!selected.episodes || selectedEpisode >= selected.episodes) return;
    const next = selectedEpisode + 1;
    setSelectedEpisode(next);
    setPosition(0);
    setPlaying(true);
    setQualityNotice(`Episode ${next} is now playing.`);
    const media = activeMedia();
    if (media) { media.currentTime = 0; void media.play().catch(() => setQualityNotice('Press play to start playback.')); }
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
    if (media) {
      if (next) void media.play().catch(() => setQualityNotice('Press play to start playback.'));
      else media.pause();
    }
  };

  const seekPlayback = (event: React.ChangeEvent<HTMLInputElement>) => {
    const next = Number(event.currentTarget.value);
    setPosition(next);
    const media = activeMedia();
    if (media && Number.isFinite(media.duration)) media.currentTime = next / 100 * media.duration;
  };

  const skipPlayback = (seconds: number) => {
    const media = activeMedia();
    if (!media || !Number.isFinite(media.duration)) return;
    media.currentTime = Math.max(0, Math.min(media.duration, media.currentTime + seconds));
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

  const toggleCaptions = () => {
    if (!hasCaptions) return;
    noise.dismiss();
    setCaptions(!captions);
  };

  const toggleLibrary = (id: string) => {
    const item = content.find(title => title.id === id);
    if (item) setCollectionPrompt(item);
    setLibrary((current) => current.includes(id) ? current : [...current, id]);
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

  const toggleDownload = (id: string) => {
    setDownloads((current) => current.includes(id) ? current.filter((item) => item !== id) : [...current, id]);
  };

  const openDetails = (item: Title) => {
    setDetail(item);
    setSelectedEpisode(1);
  };

  const renderCard = (item: Title, showProgress = false, horizontal = false) => (
    <article key={item.id} className={`group w-[calc((100vw-60px)/2)] max-w-[190px] shrink-0 ${horizontal ? 'snap-start' : ''}`}>
      <div className="poster-slot relative aspect-square overflow-hidden rounded-xl">
        <button onClick={() => openDetails(item)} className="absolute inset-0 w-full overflow-hidden rounded-none text-left" aria-label={`View ${item.title}`}>
          {posterImages[item.id] ? <Artwork cover={posterImages[item.id]} className="absolute inset-0 size-full transition-transform duration-500 group-hover:scale-105" /> : <span aria-hidden="true" className="absolute inset-0 grid place-items-center text-[#eeeeee]/50"><Icon name={item.modality === 'audio' ? 'volume' : 'play'} size={42} /></span>}
        </button>
        {showProgress && <div className="absolute inset-x-0 bottom-0 h-1 bg-[#202020]/20"><div className="h-full bg-[#cdf100]" style={{ width: `${item.progress}%` }} /></div>}
      </div>
      <button onClick={() => openDetails(item)} className="mt-3 block w-full text-left"><h3 className="truncate font-bold tracking-tight">{item.title}</h3><p className="mt-1 truncate text-xs text-[#eeeeee]/75">{[item.year, item.genre, item.length].filter(Boolean).join(' · ')}</p></button>
    </article>
  );

  const renderShelf = (title: string, items: Title[], showProgress = false, horizontal = false) => (
    <section className="mb-14">
      <div className="mb-5 flex items-center justify-between">
        <h2 className="text-2xl font-black tracking-[-0.04em]">{title}</h2>
        <button onClick={() => setListView(title)} className="px-3 py-2 text-xs font-bold text-[#eeeeee]/75 hover:bg-[#003339] hover:text-[#eeeeee]">See all</button>
      </div>
      <div className={horizontal ? 'flex snap-x snap-mandatory gap-5 overflow-x-auto overscroll-x-contain pb-4' : 'flex flex-wrap gap-5'}>
        {(horizontal ? items : items.slice(0, 4)).map((item) => renderCard(item, showProgress, horizontal))}
      </div>
    </section>
  );

  useEffect(() => {
    if (!playerOpen) return;
    const handleKey = (event: KeyboardEvent) => {
      const target = event.target as HTMLElement;
      if (['INPUT', 'SELECT', 'TEXTAREA'].includes(target.tagName) || target.isContentEditable) return;
      const key = event.key.toLowerCase();
      if (key === 'arrowleft' || key === 'arrowright') {
        event.preventDefault();
        skipPlayback(key === 'arrowleft' ? -10 : 10);
      } else if (key === ' ') {
        event.preventDefault();
        togglePlayback();
      } else if (key === 'm') {
        toggleMuted();
      } else if (key === 'c' && playbackMode === 'video') {
        toggleCaptions();
      } else if (key === 'n' && selected.episodes) {
        playNextEpisode();
      } else if (key === 'e' && selected.episodes) {
        setEpisodePicker(selected);
      }
    };
    window.addEventListener('keydown', handleKey);
    return () => window.removeEventListener('keydown', handleKey);
  }, [playerOpen, playing, muted, captions, hasCaptions, playbackMode, selected, selectedEpisode]);

  return (
    <div className="app-shell min-h-screen bg-[#202020] text-[#eeeeee]">
      <header className={`${section === 'Home' && !query && !accountOpen && !detail && !listView ? 'hero-nav' : ''} ${navScrolled ? 'nav-scrolled' : 'nav-at-top'} fixed inset-x-0 top-0 z-40 border-0 text-[#eeeeee]`}>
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
            className="flex shrink-0 items-center gap-2 text-xl font-black tracking-[-0.05em]"
            aria-label="Go to home"
          >
            <span aria-hidden="true" className="grid size-9 place-items-center rounded-full bg-[#003339] text-xl leading-none text-[#cdf100]">✳</span> Stream Library
          </a>
          <nav className="hidden h-full items-center gap-2 lg:flex" aria-label="Primary navigation">
            {(['Home', 'Movies', 'Series', 'Podcasts', 'My Library'] as Section[]).map((item) => (
              <button key={item} onClick={() => { if (section !== item) { const url = new URL(window.location.href); url.searchParams.delete('collection'); url.searchParams.delete('explore'); window.history.replaceState(null, '', url); } setSection(item); setQuery(''); setGenreFilter('All genres'); setDetail(null); setAccountOpen(false); setListView(''); }} aria-current={(section === item || item === 'My Library' && section === 'Explore collections') && !accountOpen ? 'page' : undefined} className="px-3 py-2 text-sm font-bold text-[#eeeeee] hover:text-[#cdf100]"><span>{item}</span></button>
            ))}
          </nav>
          <label className="ml-auto hidden w-full max-w-[220px] items-center gap-2 text-[#eeeeee] rounded-full glass-panel border border-[#eeeeee]/25 bg-[#003339] px-4 py-2 focus-within:ring-2 focus-within:ring-[#cdf100] focus-within:ring-offset-2 lg:flex">
            <Icon name="search" size={17} />
            <input value={query} onChange={(event) => setQuery(event.target.value)} className="min-w-0 flex-1 bg-transparent text-sm outline-none" placeholder={section === 'Explore collections' ? 'Search collections' : 'Search titles'} />
          </label>
          <button onClick={() => setMobileMenuOpen(!mobileMenuOpen)} className={`${mobileMenuOpen ? 'hidden' : 'grid'} ml-auto size-10 place-items-center rounded-none text-[#eeeeee] hover:text-[#cdf100] lg:hidden`} aria-expanded={mobileMenuOpen} aria-label={mobileMenuOpen ? 'Close navigation menu' : 'Open navigation menu'}><Icon name={mobileMenuOpen ? 'close' : 'menu'} size={22} /></button>
          <button onClick={() => { setAccountOpen(true); setAccountTab('Overview'); setDetail(null); setListView(''); setMobileMenuOpen(false); }} className={`size-9 shrink-0 place-items-center rounded-full border border-[#eeeeee]/25 text-xs font-black ${mobileMenuOpen ? 'hidden lg:grid' : 'grid'} ${accountOpen ? 'bg-[#003339] text-[#eeeeee]' : ''}`} aria-label="Account settings">{profilePictures[1] ? <img src={profilePictures[1]} alt="" className="size-full rounded-full object-cover" /> : 'A'}</button>
        </div>
        {mobileMenuOpen && (
          <div className="mobile-menu absolute inset-x-0 top-0 z-50 h-dvh overflow-y-auto bg-[#202020] px-7 pb-10 pt-5 shadow-2xl sm:px-10 lg:hidden">
            <div className="flex items-center gap-3"><label className="flex min-w-0 flex-1 items-center gap-2 rounded-full border border-[#eeeeee]/25 bg-[#003339] px-4 py-3 text-[#eeeeee]"><Icon name="search" size={19} /><input value={query} onChange={(event) => setQuery(event.target.value)} onKeyDown={(event) => { if (event.key === 'Enter') setMobileMenuOpen(false); }} className="min-w-0 flex-1 bg-transparent text-sm outline-none" placeholder={section === 'Explore collections' ? 'Search collections' : 'Search titles'} /></label><button type="button" onClick={() => setMobileMenuOpen(false)} aria-label="Close navigation" className="grid size-11 shrink-0 place-items-center rounded-full border border-[#eeeeee]/25 bg-[#003339]"><Icon name="close" size={20} /></button></div>
            <nav className="mt-8 grid" aria-label="Mobile navigation">
              {(['Home', 'Movies', 'Series', 'Podcasts', 'My Library'] as Section[]).map((item) => (
                <button key={item} onClick={() => { if (section !== item) { const url = new URL(window.location.href); url.searchParams.delete('collection'); url.searchParams.delete('explore'); window.history.replaceState(null, '', url); } setSection(item); setQuery(''); setGenreFilter('All genres'); setDetail(null); setAccountOpen(false); setListView(''); setMobileMenuOpen(false); }} className={`flex items-center rounded-none border-b border-[#eeeeee]/20 py-5 text-left text-xl font-semibold hover:text-[#cdf100] ${(section === item || item === 'My Library' && section === 'Explore collections') && !accountOpen ? 'text-[#cdf100]' : 'text-[#eeeeee]'}`}><span>{item}</span></button>
              ))}
            </nav>
          </div>
        )}
      </header>

      <main className={section === 'Home' && !query && !accountOpen && !detail && !listView ? '' : 'pt-[72px]'}>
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
                    <div className="py-4"><dt className="text-[#eeeeee]/75">Email</dt><dd className="mt-1">{editingEmail ? <form onSubmit={(event) => { event.preventDefault(); const value = emailDraft.trim(); if (value) { setAccountEmail(value); setEditingEmail(false); } }} className="flex flex-wrap items-center gap-2"><input type="email" aria-label="Email" required autoFocus value={emailDraft} onChange={(event) => setEmailDraft(event.target.value)} className="min-w-0 max-w-full rounded-md border border-[#eeeeee]/50 px-2 py-1 text-sm" /><button className="text-xs font-bold underline">Save</button><button type="button" onClick={() => setEditingEmail(false)} className="text-xs font-bold underline">Cancel</button></form> : <div className="flex items-center justify-between gap-3"><span className="min-w-0 break-all font-bold">{accountEmail}</span><button onClick={() => { setEmailDraft(accountEmail); setEditingEmail(true); }} className="shrink-0 text-xs font-bold underline">Edit</button></div>}</dd></div>
                    <div className="py-4"><dt className="text-[#eeeeee]/75">Plan</dt><dd className="mt-1 flex items-center justify-between gap-3"><button onClick={() => setAccountTab('Membership')} className="text-left font-bold underline">{plan} · {planPrices[plan] ? `${planPrices[plan]} / month` : 'Price not set'}</button><button onClick={() => setAccountTab('Membership')} aria-label="Edit plan" className="shrink-0 text-xs font-bold underline">Edit</button></dd></div>
                  </dl>
                </div>
                <div className="rounded-2xl border border-[#eeeeee]/20 bg-[#003339]">
                  <div className="flex items-center justify-between border-b border-[#eeeeee]/25 p-5"><div><h2 className="text-xl font-black">Your family</h2><p className="mt-1 text-xs leading-5 text-[#eeeeee]/75">Manage your family profiles.</p></div>{profiles.length < 5 && <button onClick={() => setProfiles((current) => [...current, { id: Date.now(), name: `Profile ${current.length + 1}`, child: false }])} className="border border-[#eeeeee]/25 bg-[#003339] px-4 py-2 text-xs font-bold text-[#eeeeee] hover:bg-[#003339] hover:text-[#eeeeee]">Add profile</button>}</div>
                  <div className="divide-y divide-[#eeeeee]/10">
                    {profiles.map((profile) => (
                      <div key={profile.id} className="p-5">
                        <div className="flex items-center gap-4">
                          <span className="grid size-11 shrink-0 place-items-center overflow-hidden rounded-full bg-[#003339] font-black">{profilePictures[profile.id] ? <img src={profilePictures[profile.id]} alt="" className="size-full object-cover" /> : profile.name.charAt(0)}</span>
                          <div className="min-w-0 flex-1"><h3 className="font-black">{profile.name}</h3><p className="mt-0.5 text-xs text-[#eeeeee]/75">{profile.child ? 'Child profile' : 'Standard profile'}</p></div>
                          <button type="button" onClick={() => { setEditingProfile(editingProfile === profile.id ? null : profile.id); setRemovingProfile(null); setPictureError(''); }} aria-expanded={editingProfile === profile.id} aria-label={`Edit ${profile.name}'s profile`} className="shrink-0 text-xs font-bold underline">{editingProfile === profile.id ? 'Done' : 'Edit'}</button>
                        </div>
                        {editingProfile === profile.id && <div className="mt-4 border-t border-[#eeeeee]/20 pt-4">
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
              <summary onClick={(event) => { event.preventDefault(); setAccountTab(accountTab === 'Devices' ? null : 'Devices'); setAccountNotice(''); }} className="flex cursor-pointer list-none items-center justify-between gap-4 py-5 text-lg font-black [&::-webkit-details-marker]:hidden">Devices & downloads<Chevron direction={accountTab === 'Devices' ? 'up' : 'down'} /></summary>
              <div className="pb-6">
              <div className="grid gap-6 lg:grid-cols-[1.15fr_0.85fr]">
                <div className="rounded-2xl border border-[#eeeeee]/20 bg-[#003339]">
                  <div className="border-b border-[#eeeeee]/25 p-6"><h2 className="text-xl font-black">Active devices</h2><p className="mt-1 text-xs text-[#eeeeee]/75">Review devices with access to your account.</p></div>
                  <div className="divide-y divide-[#eeeeee]/10">
                    {activeDevices.map((device) => <div key={device.id} className="flex items-center gap-4 p-5"><span className="grid size-11 shrink-0 place-items-center rounded-full bg-[#003339]"><Icon name="devices" /></span><div className="min-w-0 flex-1"><p className="font-black">{device.name}</p><p className="mt-1 text-xs text-[#eeeeee]/75">{device.detail}</p></div>{device.current ? <span className="text-xs font-bold">This device</span> : <button onClick={() => { setActiveDevices((current) => current.filter((item) => item.id !== device.id)); setAccountNotice(`${device.name} was signed out.`); }} className="border border-[#eeeeee]/25 px-4 py-2 text-xs font-bold hover:bg-[#003339]">Sign out</button>}</div>)}
                  </div>
                </div>
                <div className="space-y-6">
                  <div className="rounded-2xl border border-[#eeeeee]/20 bg-[#003339] p-6"><h2 className="text-xl font-black">Downloads</h2><p className="mt-2 text-sm text-[#eeeeee]/75">{downloads.length} titles · 1.8 GB used</p><div className="mt-5 h-2 overflow-hidden rounded-full bg-[#003339]"><div className="h-full w-[18%] bg-[#003339]" /></div><p className="mt-2 text-xs text-[#eeeeee]/75">Up to 25 titles on 6 devices</p></div>
                  <div className="rounded-2xl border border-[#eeeeee]/20 bg-[#003339] p-6"><div className="flex items-center justify-between gap-4"><div><h3 className="font-black">Wi-Fi downloads only</h3><p className="mt-1 text-xs text-[#eeeeee]/75">Avoid mobile data charges.</p></div><Switch label="Wi-Fi downloads only" checked={wifiDownloads} onChange={setWifiDownloads} /></div></div>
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
                <ViewingActivity activity={activity} onClear={() => setActivity([])} titleIds={content.map(item => item.id)} preferences={{ autoplay, marketing, wifiDownloads, autoCaptions }} />
              </div>
              </div>
            </details>
          </section>
        )) : detail ? (
          <section className="mx-auto max-w-[1320px] px-5 py-5 sm:px-8 lg:py-7">
            <button onClick={() => setDetail(null)} className="mb-6 flex items-center gap-2 px-3 py-2 text-sm font-bold hover:bg-[#003339]"><Chevron direction="back" /> Back to {section}</button>
            <div className={`relative min-h-[520px] overflow-hidden rounded-[1.75rem] bg-[#003339] shadow-2xl sm:min-h-[600px]`}>
              {posterImages[detail.id] && <Artwork cover={posterImages[detail.id]} className="absolute inset-0 size-full" />}
              <div className="absolute inset-0 bg-gradient-to-r from-[#202020] via-[#202020]/75 to-transparent" />
              <div className="relative z-10 flex min-h-[520px] max-w-2xl flex-col justify-end p-6 text-[#eeeeee] sm:min-h-[600px] sm:p-12">
                {detail.category !== 'Film' && <p className="text-xs font-bold uppercase tracking-[0.18em] text-[#eeeeee]">{detail.category}</p>}
                <h1 className="mt-4 text-3xl font-black tracking-[-0.04em] sm:text-5xl lg:text-6xl">{detail.title}</h1>
                <p className="mt-4 text-sm font-semibold text-[#eeeeee]/85">{[detail.year, detail.genre, detail.length].filter(Boolean).join(' · ')}</p>
                <p className="mt-6 max-w-lg text-base leading-7 text-[#eeeeee]/85">{detail.description}</p>
                <div className="mt-8 flex flex-wrap gap-3">
                  {publisherLinks[detail.id] && !(detail.id === 'vid-01' && bunny) ? (
                    <a href={publisherLinks[detail.id]} target="_blank" rel="noreferrer" className="action-primary flex items-center gap-3 px-6 py-3.5 text-sm font-black"><Icon name="play" size={18} /> {detail.id === 'aud-02' ? 'Visit show' : detail.modality === 'video' ? 'Watch' : 'Listen'}</a>
                  ) : (
                    <button onClick={() => requestPlayback(detail)} className="action-primary flex items-center gap-3 px-6 py-3.5 text-sm font-black"><Icon name="play" size={18} /> {detail.modality === 'video' ? 'Watch' : 'Listen'}</button>
                  )}
                  <button onClick={() => toggleLibrary(detail.id)} aria-label={library.includes(detail.id) ? 'Manage saved title and collections' : 'Save to library'} title={library.includes(detail.id) ? 'Manage collections' : undefined} className={`action-secondary flex h-11 items-center justify-center gap-2 self-center text-xs font-bold ${library.includes(detail.id) ? 'w-11 border-[#cdf100] text-[#cdf100]' : 'px-4'}`}><Icon name="bookmark" size={17} />{!library.includes(detail.id) && <span>Save to library</span>}</button>
                  {!publisherLinks[detail.id] && <button onClick={() => toggleDownload(detail.id)} aria-label={downloads.includes(detail.id) ? 'Remove download' : 'Download'} title={downloads.includes(detail.id) ? 'Remove download' : undefined} className={`action-secondary flex h-11 items-center justify-center gap-2 self-center text-xs font-bold ${downloads.includes(detail.id) ? 'w-11 border-[#cdf100] text-[#cdf100]' : 'px-4'}`}><Icon name={downloads.includes(detail.id) ? 'check' : 'download'} size={17} />{!downloads.includes(detail.id) && <span>Download</span>}</button>}
                </div>
              </div>
            </div>
            {catalogueArtwork[detail.id] && <a className="mt-4 inline-block text-xs text-[#eeeeee]/80 underline" href="/artwork/credits.html" target="_blank" rel="noreferrer">Artwork credits</a>}
            {detail.id.startsWith('local-') && <CompressionStats key={`stats-${detail.id}`} id={detail.id} />}
            <Discussion key={detail.id} titleId={detail.id} profilePicture={profilePictures[1]} />
          </section>
        ) : section === 'Explore collections' ? (
          <section className="mx-auto max-w-[1320px] px-5 py-7 sm:px-8 lg:py-9">
            <button type="button" onClick={() => openLibraryView(false)} className="mb-6 flex items-center gap-2 text-sm font-bold text-[#eeeeee]/75 hover:text-[#cdf100]"><Chevron direction="back" /> My Library</button>
            <h1 className="mb-8 text-4xl font-black tracking-[-0.05em]">Explore collections</h1>
            <Collections mode="explore" query={query} titles={content} posterImages={posterImages} onOpenTitle={(item) => { const match = content.find(title => title.id === item.id); if (match) openDetails(match); }} />
          </section>
        ) : listView ? (
          <section className="mx-auto max-w-[1320px] px-5 py-7 sm:px-8 lg:py-9">
            <button onClick={() => setListView('')} className="mb-6 flex items-center gap-2 px-3 py-2 text-sm font-bold hover:bg-[#003339]"><Chevron direction="back" /> Back</button>
            <h1 className="mb-8 text-4xl font-black tracking-[-0.05em]">{listView}</h1>
            <div className="flex flex-wrap gap-5">{available.map((item) => renderCard(item, listView === 'Continue watching'))}</div>
          </section>
        ) : (
          <>
            {section === 'Home' && !query && (
              <section>
                <div className="hero-bloom relative overflow-hidden bg-[#003339] text-[#eeeeee] shadow-2xl">
                  {posterImages[content[0].id] && <Artwork cover={posterImages[content[0].id]} className="absolute inset-0 size-full opacity-65" />}
                  <div className="hero-fade absolute inset-0" aria-hidden="true" />
                  <div className="relative z-10 mx-auto flex min-h-[680px] max-w-[1320px] items-end px-6 pt-24 sm:min-h-[740px] sm:px-12 lg:px-16">
                    <div className="max-w-2xl py-12 sm:py-16">
                      <h1 className="text-[clamp(2.6rem,6vw,5.75rem)] font-black uppercase leading-[0.96] tracking-[-0.04em]">{content[0].title}</h1>
                      <p className="mt-6 max-w-sm text-sm leading-6 text-[#eeeeee]/85 sm:text-base">{content[0].description}</p>
                      <div className="mt-8 flex flex-wrap items-center gap-3">
                        {bunny ? (
                          <button onClick={() => openPlayer(content[0])} className="action-primary flex items-center gap-3 px-6 py-3.5 text-sm font-bold"><Icon name="play" size={18} /> Watch</button>
                        ) : catalog === null ? (
                          <button disabled className="action-primary flex items-center gap-3 px-6 py-3.5 text-sm font-bold opacity-50"><Icon name="play" size={18} /> Watch</button>
                        ) : (
                          <a href={publisherLinks[content[0].id]} target="_blank" rel="noreferrer" className="action-primary flex items-center gap-3 px-6 py-3.5 text-sm font-bold"><Icon name="play" size={18} /> Watch</a>
                        )}
                        <button onClick={() => openDetails(content[0])} className="action-secondary px-6 py-3.5 text-sm font-bold">More info</button>
                      </div>
                    </div>
                  </div>
                </div>
              </section>
            )}
            <div className={`relative z-10 mx-auto max-w-[1320px] px-5 pb-10 sm:px-8 ${section === 'Home' && !query ? 'pt-12 sm:pt-16' : 'pt-6'}`}>
              {section !== 'Home' && !(section === 'My Library' && collectionOpen) && (
                <div className="mb-10 border-b border-[#eeeeee]/25 pb-6">
                  <div className="flex flex-wrap items-end justify-between gap-4">
                    <h1 className="text-4xl font-black tracking-[-0.05em]">{section}</h1>
                    {(['Movies', 'Series', 'Podcasts'] as Section[]).includes(section) && <label className="flex items-center text-sm font-bold"><span className="relative inline-flex items-center"><select aria-label="Filter by genre" value={genreFilter} onChange={(event) => setGenreFilter(event.target.value)} className="appearance-none rounded-full glass-panel border border-[#eeeeee]/25 bg-[#003339] py-2 pl-4 pr-10 text-sm font-bold hover:bg-[#003339]">{genreOptions.map((genre) => <option key={genre}>{genre}</option>)}</select><Chevron direction="down" className="pointer-events-none absolute right-4 top-1/2 -translate-y-1/2 text-xl" /></span></label>}
                  </div>
                </div>
              )}
              {section === 'My Library' && (!query || collectionOpen) && <Collections onSelectionChange={setCollectionOpen} titles={content} posterImages={posterImages} onOpenTitle={(item) => { const match = content.find(title => title.id === item.id); if (match) openDetails(match); }} />}
              {section === 'My Library' && !collectionOpen && !query && <button type="button" onClick={() => openLibraryView(true)} className="library-discovery mb-12 -mt-4 flex min-h-36 w-full items-center justify-between gap-5 rounded-2xl border border-[#eeeeee]/20 px-7 py-8 text-left shadow-lg transition-transform hover:-translate-y-0.5 sm:min-h-40 sm:px-10"><span><span className="block text-2xl font-bold text-[#eeeeee]">Find your next watch</span><span className="mt-1 block text-sm text-[#eeeeee]/75">Browse collections shared by other viewers for fresh ideas.</span></span><Chevron /></button>}
              {section === 'My Library' ? (!collectionOpen && (
                <section>
                  <h2 className="mb-5 text-2xl font-black">Saved titles</h2>
                  {available.length ? <div className="flex flex-wrap gap-5">{available.map(item => renderCard(item))}</div> : <p className="border border-dashed border-[#eeeeee]/50 p-8 text-sm text-[#eeeeee]/75">{query ? 'No saved titles match your search.' : 'No saved titles yet.'}</p>}
                </section>
              )) : query ? (
                <>{renderShelf(`Search results for “${query}”`, available)}</>
              ) : available.length ? (
                <>
                  {renderShelf('Continue watching', available.filter((item) => item.progress > 20), true, section === 'Home')}
                  {renderShelf('Most popular', [...available].reverse(), false, section === 'Home')}
                  {renderShelf(section === 'Podcasts' ? 'More to listen to' : 'Recommended for you', available.slice(1).concat(available.slice(0, 1)), false, section === 'Home')}
                </>
              ) : (
                <div className="border border-dashed border-[#eeeeee]/50 py-16 text-center"><p className="font-bold">No titles found</p></div>
              )}
            </div>
          </>
        )}
      </main>

      {collectionPrompt && <AddToCollection titleId={collectionPrompt.id} category={collectionPrompt.category} onClose={() => setCollectionPrompt(null)} />}

      {playerOpen && (
        <div className="player-screen fixed inset-0 z-50 overflow-hidden bg-[#202020] text-[#eeeeee]">
          <header className="player-header absolute inset-x-0 top-0 z-30 flex min-h-16 items-center px-3 sm:px-8">
            <button onClick={closePlayer} className="flex items-center gap-2 px-3 py-2 text-sm font-bold hover:bg-[#003339]"><Chevron direction="back" /> Back</button>
            <p className="ml-6 hidden text-sm font-black sm:block">{selected.title}{selected.episodes ? ` · Episode ${selectedEpisode}` : ''}</p>
            <button onClick={closePlayer} className="ml-auto grid size-9 place-items-center" aria-label="Close"><Icon name="close" size={20} /></button>
          </header>

          <div className="relative h-full min-h-0">
            <div className="flex h-full flex-col">
              <div className="player-stage relative flex flex-1 items-center justify-center overflow-hidden">
                
                {playbackMode === 'video' && (
                  <video
                    ref={videoRef}
                    className={`absolute inset-0 h-full w-full bg-[#202020] object-contain captions-${captionSize.toLowerCase()}`}
                    playsInline
                    onLoadedMetadata={(event) => loadMediaMetadata(event.currentTarget)}
                    onResizeCapture={(event) => setActiveVideoHeight(event.currentTarget.videoHeight)}
                    onDurationChange={(event) => updateMediaDuration(event.currentTarget)}
                    onTimeUpdate={(event) => updateMediaTime(event.currentTarget)}
                    onPlay={() => { setPlaying(true); recordViewing(); }}
                    onPause={() => setPlaying(false)}
                    onEnded={() => setPlaying(false)}
                  >
                    {captionSource && <track key={captionSource} ref={captionTrackRef} kind="captions" label={selectedCaption.label} srcLang={selectedCaption.language} src={captionSource}
                      onError={() => { setCaptionError(captionSource); noise.dismiss(); setQualityNotice('Subtitles could not be loaded.'); }} />}
                  </video>
                )}
                {captionsVisible && activeCaption && <div aria-label="Captions" className={`pointer-events-none absolute bottom-32 left-1/2 z-20 w-[90%] -translate-x-1/2 whitespace-pre-line text-center font-semibold text-white sm:bottom-36 ${captionSize === 'Small' ? 'text-sm' : captionSize === 'Large' ? 'text-2xl' : 'text-lg'}`}><span className="rounded bg-black/85 px-2 py-1 [box-decoration-break:clone]">{activeCaption}</span></div>}
                {playbackMode === 'audio' && (
                  <audio
                    ref={audioRef}
                    onLoadedMetadata={(event) => loadMediaMetadata(event.currentTarget)}
                    onDurationChange={(event) => updateMediaDuration(event.currentTarget)}
                    onTimeUpdate={(event) => updateMediaTime(event.currentTarget)}
                    onPlay={() => { setPlaying(true); recordViewing(); }}
                    onPause={() => setPlaying(false)}
                    onEnded={() => setPlaying(false)}
                  />
                )}
                {playbackMode === 'audio' && (
                  <div className="relative z-10 flex w-full max-w-2xl flex-col items-center px-8">
                    <div className="audio-art grid aspect-square w-[min(42vw,16rem)] place-items-center rounded-3xl border"><Icon name="volume" size={68} /></div>
                    <div className="mt-6 flex h-12 w-full items-end justify-center gap-1 sm:mt-12 sm:h-16">
                      {Array.from({ length: 48 }).map((_, index) => <span key={index} className="audio-wave w-1 rounded-full" style={{ height: `${18 + (index * 19 % 47)}px` }} />)}
                    </div>
                  </div>
                )}

                {!playing && <button onClick={togglePlayback} aria-label="Play" className="absolute inset-0 z-20 m-auto grid size-20 place-items-center rounded-full bg-[#cdf100] text-[#202020]"><Icon name="play" size={30} /></button>}
                {qualityNotice && <button onClick={() => setQualityNotice('')} role="status" aria-live="polite" className="absolute left-1/2 top-16 z-20 w-[calc(100%-2rem)] max-w-lg -translate-x-1/2 border border-[#eeeeee]/30 bg-[#202020]/85 px-4 py-3 text-left text-xs font-semibold leading-5 shadow-xl">{qualityNotice}<span className="ml-3 text-[#eeeeee]/65">Dismiss</span></button>}
                {noise.prompt && !captionsVisible && <section aria-label="Subtitle suggestion" className="absolute left-1/2 top-20 z-30 w-[calc(100%-2rem)] max-w-md -translate-x-1/2 rounded-xl border border-[#eeeeee]/30 bg-[#202020] p-4 shadow-xl">
                  <p role="status" className="text-sm font-bold">There’s a lot of background noise. Turn on subtitles?</p>
                  <div className="mt-3 flex flex-wrap gap-3">
                    <button type="button" className="action-primary px-4 py-2 text-sm font-bold" onClick={() => { setCaptions(true); noise.dismiss(); }}>Turn on subtitles</button>
                    <button type="button" className="rounded-full border border-[#eeeeee]/30 px-4 py-2 text-sm font-bold" onClick={noise.dismiss}>Not now</button>
                  </div>
                </section>}

                <div className="player-controls absolute inset-x-0 bottom-0 px-3 pb-3 pt-10 sm:px-8 sm:pb-5 sm:pt-20">
                  <input type="range" min="0" max="100" step="0.1" value={position} onChange={seekPlayback} aria-label="Playback position" className="mb-2 block h-6 w-full cursor-pointer accent-white sm:mb-3" />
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
                      {playbackMode === 'video' && <button onClick={() => { setAccessibilityOpen(!accessibilityOpen); setSettingsOpen(false); }} className={`grid size-9 place-items-center ${accessibilityOpen || captionsVisible ? 'bg-[#003339] text-[#eeeeee]' : 'bg-[#003339]/10 hover:bg-[#003339]/20'}`} aria-label="Subtitle and accessibility settings" aria-expanded={accessibilityOpen}><Icon name="captions" size={22} /></button>}
                      <button onClick={() => { setSettingsOpen(!settingsOpen); setAccessibilityOpen(false); }} className={`grid size-9 place-items-center bg-[#003339]/10 hover:bg-[#003339]/20 ${settingsOpen ? 'bg-[#003339] text-[#eeeeee]' : ''}`} aria-label="Playback settings" aria-expanded={settingsOpen}><Icon name="sliders" size={21} /></button>
                    </div>
                  </div>
                </div>
              </div>
            </div>

            {settingsOpen && (
              <aside role="dialog" aria-label="Playback settings" className="player-panel fixed right-3 z-40 w-[calc(100vw-24px)] max-w-[360px] overflow-y-auto border shadow-2xl sm:right-6">
                <div className="sticky top-0 z-10 flex items-center justify-between border-b border-[#eeeeee]/20 bg-[#202020] px-4 py-3"><div><h2 className="font-black">Playback settings</h2><p className="mt-0.5 text-[11px] text-[#eeeeee]/75">Changes apply right away</p></div><button onClick={() => setSettingsOpen(false)} className="grid size-8 place-items-center rounded-full bg-[#003339]" aria-label="Close settings"><Icon name="close" size={17} /></button></div>
                <div className="space-y-5 p-4">
                  {playbackMode === 'video' && (
                    <label className="block">
                      <span className="mb-2 block text-xs font-bold text-[#eeeeee]/85">Video quality</span>
                      <select value={videoQuality} onChange={(event) => changeVideoQuality(event.target.value as VideoQuality)} className="h-10 w-full rounded-md border border-[#eeeeee]/30 bg-[#003339] px-3 text-xs font-bold">
                        <option value="auto" disabled={!mediaEntry?.adaptive}>Auto (adaptive)</option>
                        <option value="720p">720p (Best quality)</option>
                        <option value="480p" disabled={!mediaEntry?.renditions?.['480p']}>480p</option>
                        <option value="360p">360p (Data saver)</option>
                      </select>
                      {adaptive && activeVideoHeight > 0 && <span className="mt-2 block text-[11px] text-[#eeeeee]/75">Playing at {activeVideoHeight}p</span>}
                    </label>
                  )}

                  {playbackMode === 'audio' && (
                    <section>
                      <h3 className="mb-2 text-xs font-bold text-[#eeeeee]/85">Quality mode</h3>
                      <select aria-label="Audio quality" value={audioQuality} onChange={(event) => changeAudioQuality(event.target.value as Quality)} className="h-10 w-full rounded-md border border-[#eeeeee]/30 bg-[#003339] px-3 text-xs font-bold">
                        <option value="best">Best quality</option>
                        <option value="save-data">Data saver</option>
                      </select>
                    </section>
                  )}

                  <div className="flex items-center justify-between border border-[#eeeeee]/20 bg-[#003339] p-3">
                    <p className="text-xs font-bold">Compressed file size</p>
                    <span className="text-lg font-black text-[#eeeeee]">{selectedBytes == null ? 'Unavailable' : `${(selectedBytes / 1000000).toFixed(2)} MB`}</span>
                  </div>

                  {selected.category === 'Podcast' && (
                    <section className="border-t border-[#eeeeee]/20 pt-5">
                      <h3 className="mb-3 text-xs font-bold text-[#eeeeee]/85">Podcast playback</h3>
                      <label className="block">
                        <span className="mb-1.5 block text-[11px] text-[#eeeeee]/75">Audio language</span>
                        <select value={audioTrack} onChange={(event) => { setAudioTrack(event.target.value); setQualityNotice(`Audio changed to ${event.target.value}.`); }} className="h-10 w-full rounded-md border border-[#eeeeee]/30 bg-[#003339] px-3 text-xs font-bold">
                          <option>English</option><option>Português</option><option>Español</option><option>Français</option>
                        </select>
                      </label>
                      <div className="mt-3">
                        <span className="mb-1.5 block text-[11px] text-[#eeeeee]/75">Playback speed</span>
                        <div className="grid grid-cols-5 gap-1">
                          {['0.75×', '1×', '1.25×', '1.5×', '2×'].map((speed) => <button key={speed} onClick={() => { setPlaybackSpeed(speed); setQualityNotice(`Playback speed changed to ${speed}.`); if (audioRef.current) audioRef.current.playbackRate = Number(speed.replace('×', '')); }} aria-pressed={playbackSpeed === speed} className={`h-10 border text-xs font-bold ${playbackSpeed === speed ? 'border-[#eeeeee] bg-[#003339] text-[#eeeeee]' : 'border-[#eeeeee]/20'}`}>{speed}</button>)}
                        </div>
                      </div>
                    </section>
                  )}
                </div>
              </aside>
            )}

            {accessibilityOpen && playbackMode === 'video' && (
              <aside role="dialog" aria-label="Language and accessibility" className="player-panel fixed right-3 z-40 w-[calc(100vw-24px)] max-w-[360px] overflow-y-auto border shadow-2xl sm:right-20">
                <div className="sticky top-0 z-10 flex items-center justify-between border-b border-[#eeeeee]/20 bg-[#202020] px-4 py-3"><h2 className="font-black">Language & accessibility</h2><button onClick={() => setAccessibilityOpen(false)} className="grid size-8 place-items-center bg-[#003339]" aria-label="Close language and accessibility"><Icon name="close" size={17} /></button></div>
                <div className="space-y-5 p-4">
                  <section>
                    <div className="flex items-center justify-between gap-4"><h3 className="text-sm font-bold">Subtitles</h3><Switch label="Subtitles" checked={captionsVisible} onChange={toggleCaptions} disabled={!hasCaptions} dark /></div>
                    {captionTracks.length > 1 && <label className="mt-3 block text-xs font-semibold">Subtitle language
                      <select value={selectedCaption.language} onChange={(event) => { setCaptionLanguage(event.target.value); setCaptionError(null); }} className="mt-1 h-10 w-full rounded-md border border-[#eeeeee]/30 bg-[#003339] px-3 text-xs font-bold">
                        {captionTracks.map(track => <option key={track.language} value={track.language}>{track.label}</option>)}
                      </select>
                    </label>}
                    {hasCaptions ? <label className="mt-3 block text-xs font-semibold">Subtitle size
                      <select value={captionSize} onChange={(event) => setCaptionSize(event.target.value)} className="mt-1 h-10 w-full rounded-md border border-[#eeeeee]/30 bg-[#003339] px-3 text-xs font-bold">
                        <option>Small</option><option>Medium</option><option>Large</option>
                      </select>
                    </label> : <p className="mt-2 text-xs text-[#eeeeee]/75">Subtitles are unavailable for this title.</p>}
                  </section>
                  <section className="border-t border-[#eeeeee]/20 pt-5">
                    <div className="flex items-start justify-between gap-4">
                      <div><h3 className="text-sm font-bold">Noise-based subtitle suggestions</h3><p className="mt-1 text-xs text-[#eeeeee]/75">Use your microphone during playback to suggest subtitles when the room gets loud.</p></div>
                      <Switch label="Noise-based subtitle suggestions" checked={autoCaptions} onChange={setAutoCaptions} disabled={!hasCaptions && !autoCaptions} dark />
                    </div>
                    {noise.error && <p role="status" className="mt-3 text-xs">{noise.error}</p>}
                  </section>
                </div>
              </aside>
            )}
          </div>
        </div>
      )}

      {episodePicker && (
        <div className="fixed inset-0 z-[60] bg-[#202020]/75 backdrop-blur-sm">
          <button className="absolute inset-0 h-full w-full cursor-default" onClick={() => setEpisodePicker(null)} aria-label="Close episode list" />
          <section role="dialog" aria-modal="true" aria-label={`Choose an episode of ${episodePicker.title}`} className="episode-sheet absolute inset-x-0 bottom-0 max-h-[85dvh] overflow-y-auto rounded-t-[28px] border-t border-[#eeeeee]/20 p-5 pb-[max(1.25rem,env(safe-area-inset-bottom))] text-[#eeeeee] sm:p-8">
            <div className="mx-auto max-w-[1320px]">
              <div className="mb-7 flex flex-wrap items-start justify-between gap-5">
                <div>
                  <h2 className="text-3xl font-black tracking-tight">Episodes</h2>
                </div>
                <div className="flex shrink-0 items-center gap-2 sm:gap-3">
                  {episodePicker.category === 'Series' && <select className="h-10 rounded-full border border-[#eeeeee]/25 bg-[#003339] px-4 text-xs font-bold text-[#eeeeee]" aria-label="Select season"><option>Season 1</option></select>}
                  <button onClick={() => setEpisodePicker(null)} className="grid size-10 place-items-center rounded-none text-[#eeeeee] hover:text-[#cdf100]" aria-label="Close episodes"><Icon name="close" size={20} /></button>
                </div>
              </div>
              <div className="-mx-3 flex snap-x snap-mandatory gap-4 overflow-x-auto px-3 pb-8 pt-4">
                {Array.from({ length: episodePicker.episodes ?? 0 }).map((_, index) => {
                  const episode = index + 1;
                  const active = selected.id === episodePicker.id && selectedEpisode === episode;
                  return (
                    <button key={episode} onClick={() => openPlayer(episodePicker, episode)} aria-current={active ? 'true' : undefined} className={`episode-card relative w-[70vw] max-w-[240px] shrink-0 snap-start rounded-2xl border p-2.5 text-left hover:z-10 sm:w-[240px] ${active ? 'border-[#cdf100] bg-[#003339] shadow-[0_0_0_1px_rgba(205,241,0,.2)]' : 'border-[#eeeeee]/20 bg-[#202020] hover:border-[#eeeeee]/55'}`}>
                      <span className="episode-thumbnail relative block aspect-video w-full overflow-hidden rounded-xl"><span className="absolute bottom-3 left-3 rounded-full bg-[#202020]/75 px-2.5 py-1 text-[10px] font-bold text-[#eeeeee]">{active ? 'Now playing' : `Episode ${episode}`}</span></span>
                      <span className="mt-3 block px-1 text-[11px] font-medium text-[#eeeeee]/75">{episodePicker.modality === 'video' ? 42 + episode : 24 + episode} min</span>
                      <span className="mb-1 mt-1 block truncate px-1 text-sm font-bold text-[#eeeeee]">Name of episode {episode}</span>
                    </button>
                  );
                })}
              </div>
            </div>
          </section>
        </div>
      )}
    </div>
  );
}
