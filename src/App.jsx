import { Gamepad2, MessageSquare, Play, Search, Shuffle, Star, X } from 'lucide-react';
import { useEffect, useMemo, useState } from 'react';
import { AddGameModal } from './components/AddGameModal';
import { ChatDrawer } from './components/ChatDrawer';
import { CornerWidget } from './components/CornerWidget';
import { GameStage } from './components/GameStage';
import { GameTile } from './components/GameTile';
import { ReactiveBackdrop } from './components/ReactiveBackdrop';
import { SettingsModal, TAB_CLOAK_PRESETS } from './components/SettingsModal';
import { useLiveSocial } from './hooks/useLiveSocial';
import { applyThemeSettings } from './utils/themeUtils';

const FAVORITES_STORAGE_KEY = 'recess_arcade_favorites';
const SETTINGS_STORAGE_KEY = 'recess_arcade_settings';
const DEFAULT_SETTINGS = {
  cloakPreset: 'default',
  customTabTitle: '',
  themeId: 'midnight',
  accentColor: '#F59E0B',
  showClock: true,
  clock24h: false,
  showDate: false,
  showWeather: false,
  weatherUnit: 'F',
  weatherCity: '',
  weatherCoords: null,
  showBattery: false,
  cornerPosition: 'bottom-right',
};
const FILTER_TABS = ['All', 'Arcade', 'Puzzles', 'Sports', 'Shooter', 'Horror', 'Simulation', 'My Favorites'];

function GameThumbnail({ src, title, category }) {
  const [failed, setFailed] = useState(false);

  if (!src || failed) {
    return (
      <div className="flex h-full w-full flex-col items-center justify-center bg-gradient-to-br from-[var(--bg-elevated)] via-[var(--bg-surface)] to-[var(--bg-canvas)] p-6 text-center">
        <Gamepad2 className="h-9 w-9 text-[var(--accent-text)] opacity-85" aria-hidden="true" />
        <span className="mt-2 font-display text-sm font-semibold text-[var(--text-primary)]">{title}</span>
        <span className="mt-0.5 text-xs text-[var(--text-muted)]">{category}</span>
      </div>
    );
  }

  return (
    <img
      src={src}
      alt={`${title} game preview`}
      referrerPolicy="no-referrer"
      loading="lazy"
      onError={() => setFailed(true)}
      className="h-full w-full object-cover transition-transform duration-200 group-hover:scale-[1.03]"
    />
  );
}

export default function App() {
  const [catalogGames, setCatalogGames] = useState([]);
  const [favorites, setFavorites] = useState(() => {
    try {
      const raw = localStorage.getItem(FAVORITES_STORAGE_KEY);
      const parsed = raw ? JSON.parse(raw) : [];
      return Array.isArray(parsed) ? parsed.filter((id) => typeof id === 'string') : [];
    } catch {
      return [];
    }
  });

  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState('');
  const [activeFilter, setActiveFilter] = useState('All');
  const [searchQuery, setSearchQuery] = useState('');
  const [activeGame, setActiveGame] = useState(null);
  const [focusMode, setFocusMode] = useState(false);
  const [modalTab, setModalTab] = useState(null);
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [chatOpen, setChatOpen] = useState(false);
  const [settings, setSettings] = useState(() => {
    try {
      const raw = localStorage.getItem(SETTINGS_STORAGE_KEY);
      const parsed = raw ? JSON.parse(raw) : null;
      if (parsed && typeof parsed === 'object' && !Array.isArray(parsed)) {
        return {
          ...DEFAULT_SETTINGS,
          ...parsed,
          customTabTitle: typeof parsed.customTabTitle === 'string' ? parsed.customTabTitle : '',
        };
      }
      return DEFAULT_SETTINGS;
    } catch {
      return DEFAULT_SETTINGS;
    }
  });
  const social = useLiveSocial();
  const {
    onlineCount,
    status: presenceStatus,
    incomingRequests,
    currentUser,
    syncedGames,
    addOwnerGame,
    deleteOwnerGame,
  } = social;
  const isOwner = Boolean(currentUser?.isOwner);

  useEffect(() => {
    let cancelled = false;
    async function loadGamesJson() {
      setLoading(true);
      setLoadError('');
      try {
        const res = await fetch('./games.json');
        if (!res.ok) throw new Error(`HTTP ${res.status}`);
        const data = await res.json();
        if (!cancelled) {
          setCatalogGames(Array.isArray(data) ? data : []);
        }
      } catch {
        if (!cancelled) {
          setLoadError('Unable to load /games.json catalog.');
        }
      } finally {
        if (!cancelled) setLoading(false);
      }
    }
    void loadGamesJson();
    return () => {
      cancelled = true;
    };
  }, []);

  useEffect(() => {
    if (Array.isArray(syncedGames)) {
      setCatalogGames(syncedGames);
      if (activeGame && !syncedGames.some((g) => g.id === activeGame.id)) {
        setFocusMode(false);
        setActiveGame(null);
      }
    }
  }, [syncedGames, activeGame]);

  useEffect(() => {
    if (settings.cloakPreset === 'custom') {
      const customTitle = String(settings.customTabTitle || '').trim();
      document.title = customTitle || TAB_CLOAK_PRESETS[0].title;
      return;
    }
    const preset = TAB_CLOAK_PRESETS.find((p) => p.id === settings.cloakPreset);
    document.title = preset ? preset.title : TAB_CLOAK_PRESETS[0].title;
  }, [settings.cloakPreset, settings.customTabTitle]);

  useEffect(() => {
    applyThemeSettings(settings.themeId, settings.accentColor);
  }, [settings.themeId, settings.accentColor]);

  const allGames = catalogGames;

  const featuredGame = useMemo(
    () => allGames.find((g) => g.featured) ?? allGames[0] ?? null,
    [allGames]
  );

  const favoriteGames = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return allGames.filter((g) => {
      if (!favorites.includes(g.id)) return false;
      if (!q) return true;
      return (g.title || '').toLowerCase().includes(q);
    });
  }, [allGames, favorites, searchQuery]);

  const filteredGames = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return allGames.filter((g) => {
      if (activeFilter === 'My Favorites' && !favorites.includes(g.id)) return false;
      if (
        activeFilter !== 'All' &&
        activeFilter !== 'My Favorites' &&
        g.category !== activeFilter
      ) {
        return false;
      }
      if (!q) return true;
      return (g.title || '').toLowerCase().includes(q);
    });
  }, [allGames, activeFilter, favorites, searchQuery]);

  const toggleFavorite = (id) => {
    setFavorites((prev) => {
      const next = prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id];
      localStorage.setItem(FAVORITES_STORAGE_KEY, JSON.stringify(next));
      return next;
    });
  };

  const updateSettings = (patch) => {
    setSettings((prev) => {
      const next = { ...prev, ...patch };
      try {
        localStorage.setItem(SETTINGS_STORAGE_KEY, JSON.stringify(next));
      } catch {
        // Ignore storage quota errors
      }
      return next;
    });
  };

  const resetSettings = () => {
    setSettings(DEFAULT_SETTINGS);
    try {
      localStorage.setItem(SETTINGS_STORAGE_KEY, JSON.stringify(DEFAULT_SETTINGS));
    } catch {
      // Ignore storage quota errors
    }
  };

  const launchGame = (game) => {
    setActiveGame(game);
    setFocusMode(false);
  };

  const handleAddOwnerGame = async (payload) => {
    const res = await addOwnerGame(payload);
    if (res.ok && Array.isArray(res.games)) {
      setCatalogGames(res.games);
      if (res.game) launchGame(res.game);
    }
    return res;
  };

  const handleDeleteOwnerGame = async (id) => {
    const res = await deleteOwnerGame(id);
    if (res.ok && Array.isArray(res.games)) {
      setCatalogGames(res.games);
    }
    if (activeGame?.id === id) {
      setFocusMode(false);
      setActiveGame(null);
    }
  };

  const handleRandomGame = () => {
    if (!allGames.length) return;
    const pool = activeGame
      ? allGames.filter((g) => g.id !== activeGame.id)
      : allGames;
    const list = pool.length ? pool : allGames;
    const pick = list[Math.floor(Math.random() * list.length)];
    launchGame(pick);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleSelectAllGames = () => {
    setFocusMode(false);
    setActiveGame(null);
    setActiveFilter('All');
    window.setTimeout(() => {
      document.getElementById('catalog-section')?.scrollIntoView({ behavior: 'smooth' });
    }, 40);
  };

  return (
    <>
      <ReactiveBackdrop themeId={settings.themeId} accentColor={settings.accentColor} />
      <div className="relative z-10 min-h-screen flex flex-col bg-transparent text-[var(--text-primary)]">
        <header className="sticky top-0 z-40 border-b border-[var(--border-subtle)] bg-[var(--bg-canvas-alpha)] backdrop-blur-sm">
        <div className="mx-auto flex max-w-7xl items-center justify-between gap-8 px-6 py-4">
          <button
            type="button"
            onClick={() => setActiveGame(null)}
            className="font-display text-xl font-bold tracking-tight text-[var(--text-primary)] hover:text-[var(--accent-text)] transition-colors whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-2 focus-visible:outline-[var(--accent)] rounded"
          >
            The Cove
          </button>

          <nav
            aria-label="Primary navigation"
            className="flex items-center gap-5 sm:gap-7 text-sm font-medium text-[var(--text-secondary)]"
          >
            <button
              type="button"
              onClick={handleSelectAllGames}
              className="hidden sm:inline-block hover:text-[var(--text-primary)] hover:underline underline-offset-4 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              All Games
            </button>
            <button
              type="button"
              onClick={() => setSettingsOpen(true)}
              className="hover:text-[var(--text-primary)] hover:underline underline-offset-4 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              Settings
            </button>
            {isOwner && (
              <button
                type="button"
                onClick={() => setModalTab('add')}
                className="hover:text-[var(--text-primary)] hover:underline underline-offset-4 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
              >
                Add Game
              </button>
            )}
          </nav>

          <div className="flex items-center gap-4 shrink-0">
            <button
              type="button"
              onClick={() => setChatOpen(true)}
              className="inline-flex items-center gap-2 rounded-lg border border-[var(--border-strong)] bg-[var(--bg-surface)] px-3.5 py-2 text-sm font-medium text-[var(--text-primary)] transition-colors duration-150 hover:bg-[var(--bg-elevated)] whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-2 focus-visible:outline-[var(--accent)]"
            >
              <MessageSquare className="h-4 w-4 text-[var(--accent-text)]" aria-hidden="true" />
              <span>
                Chat{incomingRequests.length > 0 ? ` (${incomingRequests.length})` : ''}
              </span>
            </button>

            <button
              type="button"
              onClick={handleRandomGame}
              disabled={!allGames.length}
              className="inline-flex items-center gap-2 rounded-lg bg-[var(--accent)] px-4 py-2 text-sm font-semibold text-[var(--accent-on)] transition-colors duration-150 hover:bg-[var(--accent-hover)] disabled:opacity-50 whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-2 focus-visible:outline-[var(--accent)]"
            >
              <Shuffle className="h-4 w-4" aria-hidden="true" />
              <span>Random Game</span>
            </button>

            <div
              className="hidden sm:flex items-center gap-2 text-xs text-[var(--text-secondary)] whitespace-nowrap shrink-0"
              aria-live="polite"
              title={
                presenceStatus === 'connected'
                  ? 'Live WebSocket connection active'
                  : 'Reconnecting to live presence stream'
              }
            >
              <span
                className={`h-2 w-2 rounded-full ${
                  presenceStatus === 'connected' ? 'bg-emerald-400' : 'bg-[var(--accent)]'
                }`}
                aria-hidden="true"
              />
              <span className="font-mono-tabular font-medium text-[var(--text-primary)]">
                {onlineCount === null ? '—' : onlineCount}
              </span>
              <span className="text-[var(--text-muted)]">
                {onlineCount === 1 ? 'person online' : 'people online'}
                {presenceStatus !== 'connected' && onlineCount !== null ? ' · Syncing' : ''}
              </span>
            </div>
          </div>
        </div>
      </header>

      <main className="flex-1">
        {activeGame ? (
          <GameStage
            game={activeGame}
            allGames={allGames}
            isFavorite={favorites.includes(activeGame.id)}
            isOwner={isOwner}
            focusMode={focusMode}
            onToggleFocusMode={() => setFocusMode((f) => !f)}
            onToggleFavorite={toggleFavorite}
            onSelectGame={(g) => setActiveGame(g)}
            onBack={() => {
              setFocusMode(false);
              setActiveGame(null);
            }}
            onDeleteGame={handleDeleteOwnerGame}
          />
        ) : (
          <>
            {featuredGame && (
              <section
                className="border-b border-[var(--border-subtle)] backdrop-blur-[2px]"
                style={{ backgroundColor: 'color-mix(in srgb, var(--bg-hero) 68%, transparent)' }}
              >
                <div className="mx-auto grid max-w-7xl grid-cols-1 items-stretch gap-8 px-6 py-10 lg:grid-cols-12 lg:py-12">
                  <div className="flex flex-col justify-center lg:col-span-6">
                    <p className="text-xs font-medium text-[var(--accent-text)]">
                      <span>Featured Game</span>
                      <span aria-hidden="true"> · </span>
                      <span>{featuredGame.category}</span>
                      <span aria-hidden="true"> · </span>
                      <span>{featuredGame.players}</span>
                    </p>
                    <h1
                      className="font-display mt-3 text-4xl font-bold tracking-tight text-[var(--text-primary)] sm:text-5xl"
                      style={{ textWrap: 'balance' }}
                    >
                      Play {featuredGame.title} directly in your browser.
                    </h1>
                    <p className="mt-4 max-w-xl text-base leading-relaxed text-[var(--text-secondary)]">
                      {featuredGame.description} Every game in this library loads from its own <code className="font-mono text-sm text-[var(--accent-text)]">iframeUrl</code> stored inside <code className="font-mono text-sm text-[var(--accent-text)]">games.json</code>.
                    </p>
                    <div className="mt-7 flex flex-wrap items-center gap-4">
                      <button
                        type="button"
                        onClick={() => launchGame(featuredGame)}
                        className="inline-flex items-center gap-2 rounded-lg bg-[var(--accent)] px-5 py-2.5 text-sm font-semibold text-[var(--accent-on)] transition-colors duration-150 hover:bg-[var(--accent-hover)] whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-2 focus-visible:outline-[var(--accent)]"
                      >
                        <Play className="h-4 w-4 fill-current" aria-hidden="true" />
                        <span>Play {featuredGame.title}</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => setModalTab('json')}
                        className="rounded-lg border border-[var(--border-strong)] bg-[var(--bg-surface)] px-4 py-2.5 text-sm font-medium text-[var(--text-primary)] transition-colors duration-150 hover:bg-[var(--bg-elevated)] whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-2 focus-visible:outline-[var(--accent)]"
                      >
                        Inspect games.json
                      </button>
                    </div>
                  </div>

                  <div className="lg:col-span-6">
                    <button
                      type="button"
                      onClick={() => launchGame(featuredGame)}
                      className="group relative block h-64 w-full overflow-hidden rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] text-left sm:h-80 lg:h-full lg:min-h-[320px] cursor-pointer focus-visible:outline-2 focus-visible:outline-[var(--accent)]"
                    >
                      <GameThumbnail
                        src={featuredGame.thumbnailUrl || featuredGame.thumbnail}
                        title={featuredGame.title}
                        category={featuredGame.category}
                      />
                      <div className="absolute inset-0 bg-gradient-to-t from-black/80 via-black/25 to-transparent" />
                      <div className="absolute bottom-5 left-5 right-5 flex items-end justify-between gap-4">
                        <div>
                          <p className="text-xs text-slate-300">{featuredGame.controls}</p>
                          <p className="font-display text-xl font-bold text-white">
                            {featuredGame.title}
                          </p>
                        </div>
                        <span className="inline-flex items-center gap-1.5 rounded-lg bg-[var(--accent)] px-3.5 py-2 text-xs font-semibold text-[var(--accent-on)] whitespace-nowrap shrink-0">
                          <Play className="h-3.5 w-3.5 fill-current" aria-hidden="true" />
                          <span>Launch</span>
                        </span>
                      </div>
                    </button>
                  </div>
                </div>
              </section>
            )}

            {activeFilter !== 'My Favorites' && favoriteGames.length > 0 && (
              <section id="favorites-section" className="mx-auto max-w-7xl px-6 pt-10 pb-2">
                <div className="mb-5 flex items-center justify-between gap-4">
                  <div className="flex items-center gap-2.5">
                    <Star className="h-5 w-5 fill-current text-[var(--accent-text)]" aria-hidden="true" />
                    <h2 className="font-display text-2xl font-bold tracking-tight text-[var(--text-primary)]">
                      My Favorites
                    </h2>
                    <span className="font-mono-tabular text-sm text-[var(--text-muted)]">
                      ({favoriteGames.length})
                    </span>
                  </div>
                  <button
                    type="button"
                    onClick={() => setActiveFilter('My Favorites')}
                    className="text-xs font-medium text-[var(--accent-text)] hover:underline underline-offset-4 cursor-pointer"
                  >
                    View Only Favorites
                  </button>
                </div>

                <div className="grid grid-cols-2 gap-4 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5">
                  {favoriteGames.map((game) => (
                    <GameTile
                      key={`fav-${game.id}`}
                      game={game}
                      isFavorite
                      isOwner={isOwner}
                      onLaunch={launchGame}
                      onToggleFavorite={toggleFavorite}
                      onDelete={(id) => void handleDeleteOwnerGame(id)}
                    />
                  ))}
                </div>
              </section>
            )}

            <section id="catalog-section" className="mx-auto max-w-7xl px-6 py-10">
              <div className="mb-8 flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
                <div>
                  <h2 className="font-display text-2xl font-bold tracking-tight text-[var(--text-primary)]">
                    {activeFilter === 'My Favorites' ? 'My Favorites' : 'Game Library'}
                  </h2>
                  <p className="mt-1 text-sm text-[var(--text-muted)]">
                    <span className="font-mono-tabular text-[var(--text-primary)]">{filteredGames.length}</span>{' '}
                    {filteredGames.length === 1 ? 'game' : 'games'}{' '}
                    {activeFilter === 'My Favorites' ? 'starred' : 'available'}
                    <span aria-hidden="true"> · </span>
                    <span>Instant iframe playback</span>
                  </p>
                </div>

                <div className="flex flex-col gap-3 sm:flex-row sm:items-center">
                  <div
                    role="tablist"
                    aria-label="Filter games by category"
                    className="flex flex-wrap items-center gap-1 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-1"
                  >
                    {FILTER_TABS.map((tab) => (
                      <button
                        key={tab}
                        type="button"
                        role="tab"
                        aria-selected={activeFilter === tab}
                        onClick={() => setActiveFilter(tab)}
                        className={`rounded-md px-3 py-1.5 text-xs font-medium transition-colors duration-150 whitespace-nowrap shrink-0 cursor-pointer ${
                          activeFilter === tab
                            ? 'bg-[var(--accent)] text-[var(--accent-on)] font-semibold'
                            : 'text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
                        }`}
                      >
                        {tab}
                      </button>
                    ))}
                  </div>

                  <div className="relative">
                    <label htmlFor="game-title-search" className="sr-only">
                      Filter games by title
                    </label>
                    <Search
                      className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[var(--text-muted)]"
                      aria-hidden="true"
                    />
                    <input
                      id="game-title-search"
                      type="text"
                      value={searchQuery}
                      onChange={(e) => setSearchQuery(e.target.value)}
                      placeholder="Filter by title..."
                      className="w-full rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-surface)] py-2 pl-9 pr-9 text-sm text-[var(--text-primary)] placeholder:text-[var(--text-muted)] focus:border-[var(--accent)] focus:outline-none sm:w-60"
                    />
                    {searchQuery && (
                      <button
                        type="button"
                        onClick={() => setSearchQuery('')}
                        aria-label="Clear search"
                        className="absolute right-2 top-1/2 -translate-y-1/2 rounded p-1 text-[var(--text-muted)] transition-colors hover:text-[var(--text-primary)] focus-visible:outline-2 focus-visible:outline-[var(--accent)] cursor-pointer"
                      >
                        <X className="h-3.5 w-3.5" aria-hidden="true" />
                      </button>
                    )}
                  </div>
                </div>
              </div>

              {loading ? (
                <div className="grid grid-cols-2 gap-4 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5">
                  {Array.from({ length: 10 }).map((_, idx) => (
                    <div
                      key={idx}
                      className="aspect-[4/3] animate-pulse rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)]"
                    />
                  ))}
                </div>
              ) : loadError ? (
                <div className="rounded-xl border border-red-500/30 bg-[var(--bg-surface)] p-8 text-center">
                  <p className="font-display text-lg font-semibold text-[var(--text-primary)]">
                    Could not load games.json
                  </p>
                  <p className="mt-1 text-sm text-[var(--text-muted)]">{loadError}</p>
                </div>
              ) : allGames.length === 0 ? (
                <div className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-12 text-center">
                  <Gamepad2
                    className="mx-auto h-10 w-10 text-[var(--accent-text)] opacity-85"
                    aria-hidden="true"
                  />
                  <h3 className="font-display mt-3 text-xl font-bold text-[var(--text-primary)]">
                    No games in the catalog yet
                  </h3>
                  <p className="mx-auto mt-1.5 max-w-md text-sm text-[var(--text-muted)]">
                    {isOwner
                      ? 'Add a game using an iframe URL to publish it to games.json for everyone.'
                      : 'No games have been published by the site owner yet. Open Chat to hang out or check back soon.'}
                  </p>
                  <div className="mt-6 flex flex-wrap items-center justify-center gap-3">
                    {isOwner && (
                      <button
                        type="button"
                        onClick={() => setModalTab('add')}
                        className="rounded-lg bg-[var(--accent)] px-4 py-2 text-sm font-semibold text-[var(--accent-on)] hover:bg-[var(--accent-hover)] cursor-pointer"
                      >
                        Add Game
                      </button>
                    )}
                    <button
                      type="button"
                      onClick={() => setModalTab('json')}
                      className="rounded-lg border border-[var(--border-strong)] bg-[var(--bg-elevated)] px-4 py-2 text-sm font-medium text-[var(--text-primary)] hover:bg-[var(--bg-hover)] cursor-pointer"
                    >
                      Inspect games.json
                    </button>
                  </div>
                </div>
              ) : filteredGames.length === 0 ? (
                <div className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-12 text-center">
                  {activeFilter === 'My Favorites' && !searchQuery.trim() ? (
                    <>
                      <Star
                        className="mx-auto h-9 w-9 text-[var(--accent-text)] opacity-80"
                        aria-hidden="true"
                      />
                      <p className="font-display mt-3 text-lg font-semibold text-[var(--text-primary)]">
                        No favorites yet
                      </p>
                      <p className="mt-1 text-sm text-[var(--text-muted)]">
                        Click the star icon on any game tile or while playing to add it to My Favorites.
                      </p>
                    </>
                  ) : (
                    <>
                      <p className="font-display text-lg font-semibold text-[var(--text-primary)]">
                        No matching games found
                      </p>
                      <p className="mt-1 text-sm text-[var(--text-muted)]">
                        Try clearing your search or switching back to All Games.
                      </p>
                    </>
                  )}
                  <button
                    type="button"
                    onClick={() => {
                      setActiveFilter('All');
                      setSearchQuery('');
                    }}
                    className="mt-5 rounded-lg bg-[var(--accent)] px-4 py-2 text-sm font-semibold text-[var(--accent-on)] hover:bg-[var(--accent-hover)] cursor-pointer"
                  >
                    {activeFilter === 'My Favorites' ? 'Browse All Games' : 'Reset Filters'}
                  </button>
                </div>
              ) : (
                <div className="grid grid-cols-2 gap-4 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5">
                  {filteredGames.map((game) => (
                    <GameTile
                      key={game.id}
                      game={game}
                      isFavorite={favorites.includes(game.id)}
                      isOwner={isOwner}
                      onLaunch={launchGame}
                      onToggleFavorite={toggleFavorite}
                      onDelete={(id) => void handleDeleteOwnerGame(id)}
                    />
                  ))}
                </div>
              )}
            </section>
          </>
        )}
      </main>

      <footer
        className="border-t border-[var(--border-subtle)] backdrop-blur-sm"
        style={{ backgroundColor: 'color-mix(in srgb, var(--bg-canvas) 75%, transparent)' }}
      >
        <div className="mx-auto flex max-w-7xl flex-col items-start justify-between gap-4 px-6 py-6 text-xs text-[var(--text-muted)] sm:flex-row sm:items-center">
          <p>The Cove · Standalone HTML5 games loaded from games.json iframes</p>
          <div className="flex items-center gap-5">
            <button
              type="button"
              onClick={() => setSettingsOpen(true)}
              className="hover:text-[var(--text-primary)] transition-colors cursor-pointer"
            >
              Settings
            </button>
            {isOwner && (
              <button
                type="button"
                onClick={() => setModalTab('add')}
                className="hover:text-[var(--text-primary)] transition-colors cursor-pointer"
              >
                Add Iframe Game
              </button>
            )}
            <button
              type="button"
              onClick={() => setModalTab('json')}
              className="hover:text-[var(--text-primary)] transition-colors cursor-pointer"
            >
              View games.json
            </button>
          </div>
        </div>
      </footer>

      <CornerWidget settings={settings} />

      {modalTab && (
        <AddGameModal
          initialTab={modalTab}
          isOwner={isOwner}
          games={allGames}
          onClose={() => setModalTab(null)}
          onAddGame={handleAddOwnerGame}
        />
      )}

      {settingsOpen && (
        <SettingsModal
          settings={settings}
          onUpdateSettings={updateSettings}
          onResetSettings={resetSettings}
          onClose={() => setSettingsOpen(false)}
        />
      )}

      <ChatDrawer
        isOpen={chatOpen}
        onClose={() => setChatOpen(false)}
        social={social}
      />
      </div>
    </>
  );
}
