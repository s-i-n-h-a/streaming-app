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
import { useEffect, useRef, useState } from 'react';

type Modality = 'video' | 'audio';
type Quality = 'best' | 'save-data';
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

const posterImages: Record<string, string> = {}; // Add licensed movie and podcast artwork by title ID.

const content = [
  { id: 'vid-01', modality: 'video' as const, category: 'Film', title: 'Name of the Movie', length: 'Length', year: 'Year', genre: 'Drama', description: 'A short description of the movie goes here.', shade: 'from-zinc-200 to-zinc-950', progress: 38 },
  { id: 'vid-02', modality: 'video' as const, category: 'Film', title: 'Name of the Movie', length: 'Length', year: 'Year', genre: 'Thriller', description: 'A short description of the movie goes here.', shade: 'from-zinc-400 to-black', progress: 67 },
  { id: 'vid-05', modality: 'video' as const, category: 'Film', title: 'Name of the Movie', length: 'Length', year: 'Year', genre: 'Documentary', description: 'A short description of the movie goes here.', shade: 'from-zinc-300 to-zinc-800', progress: 14 },
  { id: 'vid-07', modality: 'video' as const, category: 'Film', title: 'Name of the Movie', length: 'Length', year: 'Year', genre: 'Comedy', description: 'A short description of the movie goes here.', shade: 'from-zinc-200 to-zinc-800', progress: 29 },
  { id: 'vid-03', modality: 'video' as const, category: 'Series', title: 'Name of the Series', length: 'Length', episodes: 8, year: 'Year', genre: 'Drama', description: 'A short description of the series goes here.', shade: 'from-zinc-100 to-zinc-700', progress: 22 },
  { id: 'vid-04', modality: 'video' as const, category: 'Series', title: 'Name of the Series', length: 'Length', episodes: 8, year: 'Year', genre: 'Sci-Fi', description: 'A short description of the series goes here.', shade: 'from-zinc-700 to-black', progress: 51 },
  { id: 'vid-06', modality: 'video' as const, category: 'Series', title: 'Name of the Series', length: 'Length', episodes: 8, year: 'Year', genre: 'Crime', description: 'A short description of the series goes here.', shade: 'from-zinc-500 to-zinc-950', progress: 44 },
  { id: 'aud-01', modality: 'audio' as const, category: 'Podcast', title: 'Name of the Podcast', length: 'Length', episodes: 8, year: 'Year', genre: 'Culture', description: 'A short description of the podcast goes here.', shade: 'from-zinc-200 to-zinc-800', progress: 45 },
  { id: 'aud-02', modality: 'audio' as const, category: 'Podcast', title: 'Name of the Podcast', length: 'Length', episodes: 8, year: 'Year', genre: 'News', description: 'A short description of the podcast goes here.', shade: 'from-zinc-400 to-zinc-950', progress: 73 },
  { id: 'aud-03', modality: 'audio' as const, category: 'Podcast', title: 'Name of the Podcast', length: 'Length', episodes: 8, year: 'Year', genre: 'Technology', description: 'A short description of the podcast goes here.', shade: 'from-zinc-300 to-zinc-900', progress: 18 },
];

const genresBySection: Partial<Record<Section, string[]>> = {
  Movies: ['Action', 'Adventure', 'Animation', 'Comedy', 'Crime', 'Documentary', 'Drama', 'Family', 'Fantasy', 'History', 'Horror', 'Music', 'Mystery', 'Romance', 'Sci-Fi', 'Thriller', 'War', 'Western'],
  Series: ['Action', 'Adventure', 'Animation', 'Comedy', 'Crime', 'Documentary', 'Drama', 'Family', 'Fantasy', 'History', 'Horror', 'Kids', 'Mystery', 'Reality', 'Romance', 'Sci-Fi', 'Thriller'],
  Podcasts: ['Arts', 'Business', 'Comedy', 'Culture', 'Education', 'Fiction', 'Health & Fitness', 'History', 'Music', 'News', 'Science', 'Society', 'Sports', 'Technology', 'True Crime'],
};

const qualityDetails = {
  best: { label: 'Best quality', description: 'Sharper picture and sound', bitrate: '5.2 Mbps', saving: '25%' },
  'save-data': { label: 'Save data', description: 'Watch using less data', bitrate: '700 kbps', saving: '82%' },
};

const subtitleCopy: Record<string, string> = {
  English: 'Subtitle text appears here.',
  Português: 'O texto das legendas aparece aqui.',
  Español: 'El texto de los subtítulos aparece aquí.',
  Français: 'Le texte des sous-titres apparaît ici.',
};

// The Python client uses VLC for playback; the original wireframe remains the UI.
function sendStreamCommand(command: string, payload: Record<string, string | boolean | number>) {
  let body: Record<string, string | number>;
  if (command === 'play') body = { action: 'play', kind: String(payload.modality), quality: String(payload.quality || 'best') };
  else if (command === 'quality') body = { action: 'quality', quality: String(payload.quality) };
  else if (command === 'seek') body = { action: 'seek', time: Number(payload.time) };
  else if (command === 'volume') body = { action: 'volume', volume: payload.muted ? 0 : Number(payload.level) };
  else if (command === 'speed') body = { action: 'speed', speed: Number(String(payload.speed).replace('×', '')) };
  else if (['pause', 'resume', 'stop'].includes(command)) body = { action: command };
  else return;
  void fetch('/api/player', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) })
    .then(async response => { if (!response.ok) { const result = await response.json(); throw new Error(result.error || 'Player command failed'); } })
    .catch(error => window.dispatchEvent(new CustomEvent('stream:error', { detail: error.message || 'Cannot reach the Python server.' })));
}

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
  const [detail, setDetail] = useState<typeof content[number] | null>(null);
  const [collectionPrompt, setCollectionPrompt] = useState<typeof content[number] | null>(null);
  const [selectedEpisode, setSelectedEpisode] = useState(1);
  const [episodePicker, setEpisodePicker] = useState<typeof content[number] | null>(null);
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
        if (Array.isArray(parsed)) return parsed.filter((id): id is string => typeof id === 'string' && content.some(item => item.id === id));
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
  const [selected, setSelected] = useState(content[0]);
  const [playerOpen, setPlayerOpen] = useState(false);
  const [playing, setPlaying] = useState(false);
  const [muted, setMuted] = useState(false);
  const [volume, setVolume] = useState(75);
  const [position, setPosition] = useState(0);
  const [mediaTime, setMediaTime] = useState(0);
  const [mediaDuration, setMediaDuration] = useState(0);
  const [mediaSizes, setMediaSizes] = useState<Record<string, number | null>>({});
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [accessibilityOpen, setAccessibilityOpen] = useState(false);
  const [automatic, setAutomatic] = useState(true);
  const [quality, setQuality] = useState<Quality>('best');
  const [resolution, setResolution] = useState('Auto');
  const [audioTrack, setAudioTrack] = useState('English');
  const [subtitleLanguage, setSubtitleLanguage] = useState('English');
  const [captionSize, setCaptionSize] = useState('Medium');
  const [playbackSpeed, setPlaybackSpeed] = useState('1×');
  const [playbackMode, setPlaybackMode] = useState<Modality>('video');
  const [qualityNotice, setQualityNotice] = useState('');
  const [captions, setCaptions] = useState(false);
  const [autoCaptions, setAutoCaptions] = useState(true);
  const [ambientLevel, setAmbientLevel] = useState(12);
  const [monitoring, setMonitoring] = useState(false);
  const streamRef = useRef<MediaStream | null>(null);
  const audioContextRef = useRef<AudioContext | null>(null);
  const frameRef = useRef<number | null>(null);
  const playerFullscreenRef = useRef(false);
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const audioRef = useRef<HTMLAudioElement | null>(null);
  const activeMedia = () => playbackMode === 'video' ? videoRef.current : audioRef.current;
  const videoResumeRef = useRef<{ time: number; playing: boolean } | null>(null);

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
  const contextCaptions = playbackMode === 'video' && autoCaptions && ambientLevel > 55;
  const captionsVisible = playbackMode === 'video' && (captions || contextCaptions);
  const selectedQuality = playbackMode === 'audio' || automatic ? quality : resolution === '360p' ? 'save-data' : 'best';
  const selectedBytes = mediaSizes[`${playbackMode}-${selectedQuality}`];
  const estimatedMegabytes = selectedBytes == null ? 0 : selectedBytes / 1000000;


  useEffect(() => {
    fetch('/api/catalog').then(response => response.json()).then(entries => {
      const sizes: Record<string, number | null> = {};
      for (const entry of entries) for (const [quality, version] of Object.entries(entry.versions as Record<string, { bytes: number | null }>)) sizes[`${entry.kind}-${quality}`] = version.bytes;
      setMediaSizes(sizes);
    }).catch(() => {});
    const report = (event: Event) => setQualityNotice((event as CustomEvent<string>).detail);
    window.addEventListener('stream:error', report);
    return () => window.removeEventListener('stream:error', report);
  }, []);

  const stopNoiseDetection = () => {
    if (frameRef.current) cancelAnimationFrame(frameRef.current);
    streamRef.current?.getTracks().forEach((track) => track.stop());
    void audioContextRef.current?.close();
    streamRef.current = null;
    audioContextRef.current = null;
    setMonitoring(false);
    setAmbientLevel(12);
  };

  const startNoiseDetection = async () => {
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      const context = new AudioContext();
      const analyser = context.createAnalyser();
      analyser.fftSize = 256;
      context.createMediaStreamSource(stream).connect(analyser);
      const samples = new Uint8Array(analyser.frequencyBinCount);
      streamRef.current = stream;
      audioContextRef.current = context;
      setMonitoring(true);
      const measure = () => {
        analyser.getByteFrequencyData(samples);
        setAmbientLevel(Math.min(100, Math.round(samples.reduce((sum, value) => sum + value, 0) / samples.length * 1.45)));
        frameRef.current = requestAnimationFrame(measure);
      };
      measure();
    } catch {
      setMonitoring(false);
    }
  };

  useEffect(() => () => {
    if (frameRef.current) cancelAnimationFrame(frameRef.current);
    streamRef.current?.getTracks().forEach((track) => track.stop());
    void audioContextRef.current?.close();
  }, []);

  const recordViewing = () => {
    const episode = selected.episodes ? selectedEpisode : null;
    const entry: ActivityEntry = { id: selected.id, title: selected.title, category: selected.category, genre: selected.genre, episode, playedAt: new Date().toISOString() };
    setActivity(current => addActivity(current, entry));
  };

  const openPlayer = (item: typeof content[number], episode = selectedEpisode) => {
    setSelected(item);
    if (item.episodes) setSelectedEpisode(episode);
    setEpisodePicker(null);
    setPlaybackMode(item.modality);
    setPlayerOpen(true);
    setPlaying(true);
    setSettingsOpen(false);
    setAccessibilityOpen(false);
    setPosition(0);
    setMediaTime(0);
    setMediaDuration(0);
    videoResumeRef.current = null;
    setQualityNotice('Demo: placeholder titles share one video or audio sample.');
    const previous = activeMedia();
    if (playerOpen && previous && item.modality === playbackMode) {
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
    stopNoiseDetection();
    activeMedia()?.pause();
  };

  const prepareQualityChange = (next: Quality) => {
    const media = activeMedia();
    if (next !== selectedQuality && media) {
      videoResumeRef.current = { time: media.currentTime, playing: !media.paused };
    }
  };

  const changeAutomatic = (value: boolean) => {
    setAutomatic(value);
    const next = value ? quality : resolution === '360p' ? 'save-data' : 'best';
    prepareQualityChange(next);
    setResolution(value ? 'Auto' : resolution === 'Auto' ? (quality === 'best' ? '720p' : '360p') : resolution);
    setQualityNotice(value ? 'Choose a quality preset. Automatic adaptation is not implemented.' : 'Choose between the two available compressed resolutions.');
  };

  const changeQuality = (value: Quality) => {
    prepareQualityChange(value);
    setQuality(value);
    setQualityNotice(value === 'save-data' ? 'Data saver is on. This title will use less data.' : 'Best quality is on. Playback may use more data when your connection allows.');
  };

  const changeResolution = (value: string) => {
    prepareQualityChange(value === '360p' ? 'save-data' : 'best');
    setResolution(value);
    setQualityNotice(`Video quality changed to ${value}.`);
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

  const requestPlayback = (item: typeof content[number]) => {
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
    const next = !captions;
    setCaptions(next);
    sendStreamCommand('captions', { contentId: selected.id, enabled: next, language: subtitleLanguage });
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

  const openDetails = (item: typeof content[number]) => {
    setDetail(item);
    setSelectedEpisode(1);
  };

  const renderCard = (item: typeof content[number], showProgress = false, horizontal = false) => (
    <article key={item.id} className={`group w-[calc((100vw-60px)/2)] max-w-[190px] shrink-0 ${horizontal ? 'snap-start' : ''}`}>
      <div className="poster-slot relative aspect-[2/3] overflow-hidden rounded-xl">
        <button onClick={() => openDetails(item)} className="absolute inset-0 w-full overflow-hidden rounded-none text-left" aria-label={`View ${item.title}`}>
          {posterImages[item.id] && <img src={posterImages[item.id]} alt="" className="absolute inset-0 size-full object-cover transition-transform duration-500 group-hover:scale-105" />}
        </button>
        {showProgress && <div className="absolute inset-x-0 bottom-0 h-1 bg-[#202020]/20"><div className="h-full bg-[#cdf100]" style={{ width: `${item.progress}%` }} /></div>}
      </div>
      <button onClick={() => openDetails(item)} className="mt-3 block text-left"><h3 className="font-bold tracking-tight">{item.title}</h3><p className="mt-1 text-xs text-[#eeeeee]/75">{item.year} · {item.genre} · {item.length}</p></button>
    </article>
  );

  const renderShelf = (title: string, items: typeof content, showProgress = false, horizontal = false) => (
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
      if (['INPUT', 'SELECT', 'TEXTAREA'].includes(target.tagName)) return;
      const key = event.key.toLowerCase();
      if (key === ' ') {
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
  }, [playerOpen, playing, muted, captions, subtitleLanguage, playbackMode, selected, selectedEpisode]);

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
            <span aria-hidden="true" className="grid size-9 place-items-center rounded-full bg-[#003339] text-xl leading-none text-[#cdf100]">✳</span> Name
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
              {posterImages[detail.id] ? <img src={posterImages[detail.id]} alt="" className="absolute inset-0 size-full object-cover" /> : null}
              <div className="absolute inset-0 bg-gradient-to-r from-[#202020] via-[#202020]/75 to-transparent" />
              <div className="relative z-10 flex min-h-[520px] max-w-2xl flex-col justify-end p-6 text-[#eeeeee] sm:min-h-[600px] sm:p-12">
                {detail.category !== 'Film' && <p className="text-xs font-bold uppercase tracking-[0.18em] text-[#eeeeee]">{detail.category}</p>}
                <h1 className="mt-4 text-3xl font-black tracking-[-0.04em] sm:text-5xl lg:text-6xl">{detail.title}</h1>
                <p className="mt-4 text-sm font-semibold text-[#eeeeee]/85">{detail.year} · {detail.genre} · {detail.length}</p>
                <p className="mt-6 max-w-lg text-base leading-7 text-[#eeeeee]/85">{detail.description}</p>
                <div className="mt-8 flex flex-wrap gap-3">
                  <button onClick={() => requestPlayback(detail)} className="action-primary flex items-center gap-3 px-6 py-3.5 text-sm font-black"><Icon name="play" size={18} /> {detail.modality === 'video' ? 'Watch' : 'Listen'}</button>
                  <button onClick={() => toggleLibrary(detail.id)} aria-label={library.includes(detail.id) ? 'Manage saved title and collections' : 'Save to library'} title={library.includes(detail.id) ? 'Manage collections' : undefined} className={`action-secondary flex h-11 items-center justify-center gap-2 self-center text-xs font-bold ${library.includes(detail.id) ? 'w-11 border-[#cdf100] text-[#cdf100]' : 'px-4'}`}><Icon name="bookmark" size={17} />{!library.includes(detail.id) && <span>Save to library</span>}</button>
                  <button onClick={() => toggleDownload(detail.id)} aria-label={downloads.includes(detail.id) ? 'Remove download' : 'Download'} title={downloads.includes(detail.id) ? 'Remove download' : undefined} className={`action-secondary flex h-11 items-center justify-center gap-2 self-center text-xs font-bold ${downloads.includes(detail.id) ? 'w-11 border-[#cdf100] text-[#cdf100]' : 'px-4'}`}><Icon name={downloads.includes(detail.id) ? 'check' : 'download'} size={17} />{!downloads.includes(detail.id) && <span>Download</span>}</button>
                </div>
              </div>
            </div>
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
                  {posterImages[content[0].id] ? <img src={posterImages[content[0].id]} alt="" className="absolute inset-0 size-full object-cover opacity-65" /> : null}
                  <div className="hero-fade absolute inset-0" aria-hidden="true" />
                  <div className="relative z-10 mx-auto flex min-h-[680px] max-w-[1320px] items-end px-6 pt-24 sm:min-h-[740px] sm:px-12 lg:px-16">
                    <div className="max-w-2xl py-12 sm:py-16">
                      <p className="mb-6 inline-flex items-center gap-2 rounded-full border border-[#ecffb6]/50 px-3 py-1.5 text-xs font-semibold uppercase tracking-[0.12em]">Popular this week</p>
                      <h1 className="text-[clamp(2.6rem,6vw,5.75rem)] font-black uppercase leading-[0.96] tracking-[-0.04em]">{content[0].title}</h1>
                      <p className="mt-6 max-w-sm text-sm leading-6 text-[#eeeeee]/85 sm:text-base">{content[0].description}</p>
                      <div className="mt-8 flex flex-wrap items-center gap-3"><button onClick={() => openPlayer(content[0])} className="flex items-center gap-3 bg-[#cdf100] px-6 py-3.5 text-sm font-bold text-[#202020] hover:bg-[#003339]"><Icon name="play" size={18} /> Play now</button><button onClick={() => openDetails(content[0])} className="border border-[#ecffb6]/60 px-5 py-3.5 text-sm font-bold text-[#eeeeee] hover:bg-[#eeeeee]/10 hover:text-[#eeeeee]">More info</button></div>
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
                    className="absolute inset-0 h-full w-full bg-[#202020] object-contain"
                    src={`/media/video/${selectedQuality}`}
                    playsInline
                    onLoadedMetadata={(event) => {
                      const video = event.currentTarget;
                      video.volume = volume / 100;
                      video.muted = muted;
                      setMediaDuration(Number.isFinite(video.duration) ? video.duration * 1000 : 0);
                      const previous = videoResumeRef.current;
                      if (previous) {
                        videoResumeRef.current = null;
                        video.currentTime = Math.min(previous.time, video.duration || previous.time);
                        if (previous.playing) void video.play().catch(() => setQualityNotice('Press play to resume video.'));
                        else video.pause();
                      } else {
                        void video.play().catch(() => { setPlaying(false); setQualityNotice('Press play to start video.'); });
                      }
                    }}
                    onTimeUpdate={(event) => {
                      const video = event.currentTarget;
                      setMediaTime(video.currentTime * 1000);
                      setPosition(video.duration ? video.currentTime / video.duration * 100 : 0);
                    }}
                    onPlay={() => { setPlaying(true); recordViewing(); }}
                    onPause={() => setPlaying(false)}
                    onEnded={() => setPlaying(false)}
                    onError={() => setQualityNotice('Video could not be loaded. Check that the Python server is running and the sample files exist.')}
                  />
                )}
                {playbackMode === 'audio' && <audio ref={audioRef} src={`/media/audio/${selectedQuality}`} onLoadedMetadata={(event) => {
                  const media = event.currentTarget;
                  media.volume = volume / 100; media.muted = muted; media.playbackRate = Number(playbackSpeed.replace('×', ''));
                  setMediaDuration(Number.isFinite(media.duration) ? media.duration * 1000 : 0);
                  const previous = videoResumeRef.current;
                  if (previous) { videoResumeRef.current = null; media.currentTime = Math.min(previous.time, media.duration || previous.time); if (previous.playing) void media.play().catch(() => setQualityNotice('Press play to resume audio.')); else media.pause(); }
                  else void media.play().catch(() => { setPlaying(false); setQualityNotice('Press play to start audio.'); });
                }} onTimeUpdate={(event) => { const media = event.currentTarget; setMediaTime(media.currentTime * 1000); setPosition(media.duration ? media.currentTime / media.duration * 100 : 0); }} onPlay={() => { setPlaying(true); recordViewing(); }} onPause={() => setPlaying(false)} onEnded={() => setPlaying(false)} onError={() => setQualityNotice('Audio could not be loaded. Check the media server.')} />}
                {playbackMode === 'audio' && (
                  <div className="relative z-10 flex w-full max-w-2xl flex-col items-center px-8">
                    <div className="audio-art grid aspect-square w-[min(42vw,16rem)] place-items-center rounded-3xl border"><Icon name="volume" size={68} /></div>
                    <div className="mt-6 flex h-12 w-full items-end justify-center gap-1 sm:mt-12 sm:h-16">
                      {Array.from({ length: 48 }).map((_, index) => <span key={index} className="audio-wave w-1 rounded-full" style={{ height: `${18 + (index * 19 % 47)}px` }} />)}
                    </div>
                  </div>
                )}

                {!playing && <button onClick={togglePlayback} aria-label="Play" className="absolute inset-0 m-auto grid size-20 place-items-center rounded-full bg-[#cdf100] text-[#202020]"><Icon name="play" size={30} /></button>}
                {qualityNotice && <button onClick={() => setQualityNotice('')} role="status" aria-live="polite" className="absolute left-1/2 top-16 z-20 w-[calc(100%-2rem)] max-w-lg -translate-x-1/2 border border-[#eeeeee]/30 bg-[#202020]/85 px-4 py-3 text-left text-xs font-semibold leading-5 shadow-xl">{qualityNotice}<span className="ml-3 text-[#eeeeee]/65">Dismiss</span></button>}
                {captionsVisible && <div aria-live="polite" className={`absolute bottom-32 left-1/2 w-max max-w-[calc(100%-2rem)] -translate-x-1/2 bg-[#202020]/90 px-5 py-2 text-center font-semibold sm:bottom-20 ${captionSize === 'Small' ? 'text-xs' : captionSize === 'Large' ? 'text-lg' : 'text-sm'}`}>Demo subtitle: {subtitleCopy[subtitleLanguage]}</div>}
                {contextCaptions && <span className="absolute left-5 top-5 bg-[#003339] px-3 py-2 text-[10px] font-black uppercase text-[#eeeeee]">Subtitles enabled automatically</span>}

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
                    <>
                      <section>
                        <h3 className="mb-2 text-xs font-bold text-[#eeeeee]/85">Video quality</h3>
                        <div className="grid grid-cols-2 gap-2">
                          <button onClick={() => changeAutomatic(true)} className={`h-10 border px-3 text-xs font-bold ${automatic ? 'border-[#eeeeee] bg-[#003339] text-[#eeeeee]' : 'border-[#eeeeee]/20'}`}>Preset</button>
                          <button onClick={() => changeAutomatic(false)} className={`h-10 border px-3 text-xs font-bold ${!automatic ? 'border-[#eeeeee] bg-[#003339] text-[#eeeeee]' : 'border-[#eeeeee]/20'}`}>Choose myself</button>
                        </div>
                        <p className="mt-2 text-[11px] leading-4 text-[#eeeeee]/75">{automatic ? 'Choose a quality preset. Automatic adaptation is not implemented.' : 'Your chosen resolution stays fixed.'}</p>
                        {automatic && (
                          <label className="mt-3 block">
                            <span className="mb-1.5 block text-[11px] text-[#eeeeee]/75">Mode</span>
                            <select value={quality} onChange={(event) => changeQuality(event.target.value as Quality)} className="h-10 w-full rounded-md border border-[#eeeeee]/30 bg-[#003339] px-3 text-xs font-bold">
                              <option value="best">Best quality</option>
                              <option value="save-data">Data saver</option>
                            </select>
                          </label>
                        )}
                      </section>

                      {!automatic && (
                        <section>
                          <h3 className="mb-2 text-xs font-bold text-[#eeeeee]/85">Resolution</h3>
                          <div className="grid grid-cols-3 gap-2">
                            {['720p', '360p'].map((option) => <button key={option} onClick={() => changeResolution(option)} className={`h-10 border px-2 text-xs font-bold ${resolution === option ? 'border-[#eeeeee] bg-[#003339] text-[#eeeeee]' : 'border-[#eeeeee]/20'}`}>{option}</button>)}
                          </div>
                        </section>
                      )}
                    </>
                  )}

                  {playbackMode === 'audio' && (
                    <section>
                      <h3 className="mb-2 text-xs font-bold text-[#eeeeee]/85">Quality mode</h3>
                      <select value={quality} onChange={(event) => changeQuality(event.target.value as Quality)} className="h-10 w-full rounded-md border border-[#eeeeee]/30 bg-[#003339] px-3 text-xs font-bold">
                        <option value="best">Best quality</option>
                        <option value="save-data">Data saver</option>
                      </select>
                    </section>
                  )}

                  {playbackMode === 'video' && <section className="border-t border-[#eeeeee]/20 pt-4">
                    <div className="flex items-center justify-between gap-4"><h3 className="text-xs font-bold">Subtitles</h3><Switch label="Subtitles" checked={captions} onChange={() => toggleCaptions()} dark /></div>
                    <div className="mt-4 grid grid-cols-2 gap-3">
                      <label className="min-w-0"><span className="mb-1.5 block text-[11px] text-[#eeeeee]/75">Language</span><select value={subtitleLanguage} onChange={(event) => { setSubtitleLanguage(event.target.value); setQualityNotice(`Subtitles changed to ${event.target.value}.`); }} className="h-10 w-full rounded-md border border-[#eeeeee]/30 bg-[#003339] px-3 text-xs font-bold"><option>English</option><option>Português</option><option>Español</option><option>Français</option></select></label>
                      <label className="min-w-0"><span className="mb-1.5 block text-[11px] text-[#eeeeee]/75">Size</span><select value={captionSize} onChange={(event) => setCaptionSize(event.target.value)} className="h-10 w-full rounded-md border border-[#eeeeee]/30 bg-[#003339] px-3 text-xs font-bold"><option>Small</option><option>Medium</option><option>Large</option></select></label>
                    </div>
                  </section>}

                  <div className="flex items-center justify-between border border-[#eeeeee]/20 bg-[#003339] p-3">
                    <p className="text-xs font-bold">Compressed file size</p>
                    <span className="text-lg font-black text-[#eeeeee]">{selectedBytes == null ? 'Unavailable' : `${estimatedMegabytes.toFixed(2)} MB`}</span>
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
                  <label className="block">
                    <span className="mb-1.5 block text-[11px] text-[#eeeeee]/75">Audio language</span>
                    <select value={audioTrack} onChange={(event) => { setAudioTrack(event.target.value); setQualityNotice(`Audio changed to ${event.target.value}.`); }} className="h-10 w-full rounded-md border border-[#eeeeee]/30 bg-[#003339] px-3 text-xs font-bold">
                      <option>English</option><option>Português</option><option>Español</option><option>Français</option><option>English · Audio description</option>
                    </select>
                  </label>
                  <section>
                    <h3 className="mb-2 text-xs font-bold text-[#eeeeee]/85">Subtitles</h3>
                    <div className="grid grid-cols-2 gap-2">
                      <button onClick={() => { if (captions) toggleCaptions(); }} className={`h-10 border text-xs font-bold ${!captions ? 'border-[#eeeeee] bg-[#003339] text-[#eeeeee]' : 'border-[#eeeeee]/20'}`}>Off</button>
                      <button onClick={() => { if (!captions) toggleCaptions(); }} className={`h-10 border text-xs font-bold ${captions ? 'border-[#eeeeee] bg-[#003339] text-[#eeeeee]' : 'border-[#eeeeee]/20'}`}>On</button>
                    </div>
                  </section>
                  {captions && (
                    <>
                      <label className="block">
                        <span className="mb-1.5 block text-[11px] text-[#eeeeee]/75">Subtitle language</span>
                        <select value={subtitleLanguage} onChange={(event) => { setSubtitleLanguage(event.target.value); setQualityNotice(`Subtitles changed to ${event.target.value}.`); }} className="h-10 w-full rounded-md border border-[#eeeeee]/30 bg-[#003339] px-3 text-xs font-bold">
                          <option>English</option><option>Português</option><option>Español</option><option>Français</option>
                        </select>
                      </label>
                      <div>
                        <span className="mb-1.5 block text-[11px] text-[#eeeeee]/75">Subtitle size</span>
                        <div className="grid grid-cols-3 gap-2">
                          {['Small', 'Medium', 'Large'].map((size) => <button key={size} onClick={() => setCaptionSize(size)} className={`h-10 border text-xs font-bold ${captionSize === size ? 'border-[#eeeeee] bg-[#003339] text-[#eeeeee]' : 'border-[#eeeeee]/20'}`}>{size}</button>)}
                        </div>
                      </div>
                    </>
                  )}
                  <section className="border-t border-[#eeeeee]/20 pt-5">
                    <div className="flex items-start justify-between gap-4">
                      <div><h3 className="text-sm font-bold">Subtitles in noisy places</h3><p className="mt-1 text-[11px] leading-4 text-[#eeeeee]/75">Turn subtitles on when it’s hard to hear.</p></div>
                      <Switch label="Subtitles in noisy places" checked={autoCaptions} onChange={setAutoCaptions} dark />
                    </div>
                    {autoCaptions && <button onClick={monitoring ? stopNoiseDetection : startNoiseDetection} className="mt-3 flex h-10 w-full items-center justify-center gap-2 border border-[#eeeeee]/30 text-xs font-bold"><Icon name="volume" size={15} /> {monitoring ? `Listening · ${ambientLevel}%` : 'Check background noise'}</button>}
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
