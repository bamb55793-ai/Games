import { ArrowLeft, Eye, EyeOff, Maximize2, RotateCw, Star, Trash2 } from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import { parseIframeSpec } from '../utils/gameUtils';

export function GameStage({
  game,
  allGames,
  isFavorite,
  isOwner,
  focusMode,
  onToggleFocusMode,
  onToggleFavorite,
  onSelectGame,
  onBack,
  onDeleteGame,
}) {
  const containerRef = useRef(null);
  const iframeRef = useRef(null);
  const [reloadNonce, setReloadNonce] = useState(0);

  const iframeSpec = parseIframeSpec(game.iframeUrl || game.iframe, game.title);

  useEffect(() => {
    setReloadNonce(0);
    const timer = window.setTimeout(() => {
      iframeRef.current?.focus();
    }, 120);
    return () => window.clearTimeout(timer);
  }, [game.id]);

  const handleFullscreen = () => {
    const el = containerRef.current;
    if (!el) return;
    if (document.fullscreenElement) {
      void document.exitFullscreen();
    } else {
      void el.requestFullscreen?.();
    }
  };

  const handleReload = () => {
    setReloadNonce((n) => n + 1);
    window.setTimeout(() => {
      iframeRef.current?.focus();
    }, 120);
  };

  if (focusMode) {
    return (
      <div ref={containerRef} className="fixed inset-0 z-50 bg-[var(--bg-canvas)]">
        {iframeSpec ? (
          <iframe
            key={`${game.id}-${reloadNonce}`}
            ref={iframeRef}
            src={iframeSpec.src}
            title={iframeSpec.title}
            allow={iframeSpec.allow}
            allowFullScreen
            className="block h-full w-full border-0 bg-[var(--bg-canvas)]"
          />
        ) : (
          <div className="flex h-full flex-col items-center justify-center p-8 text-center">
            <h2 className="font-display text-xl font-semibold text-[var(--text-primary)]">
              Invalid Iframe Entry
            </h2>
            <p className="mt-2 max-w-md text-sm text-[var(--text-muted)]">
              This game entry does not contain a valid iframe source URL.
            </p>
          </div>
        )}

        <div className="fixed right-4 top-4 z-50 flex items-center gap-2">
          <button
            type="button"
            onClick={handleReload}
            className="inline-flex items-center gap-1.5 rounded-lg border border-[var(--border-strong)] bg-[var(--bg-surface)]/95 px-3 py-1.5 text-xs font-medium text-[var(--text-primary)] backdrop-blur-sm hover:bg-[var(--bg-elevated)] cursor-pointer"
          >
            <RotateCw className="h-3.5 w-3.5" aria-hidden="true" />
            <span>Reload</span>
          </button>
          <button
            type="button"
            onClick={onToggleFocusMode}
            className="inline-flex items-center gap-1.5 rounded-lg bg-[var(--accent)] px-3 py-1.5 text-xs font-semibold text-[var(--accent-on)] shadow-lg hover:bg-[var(--accent-hover)] cursor-pointer"
          >
            <EyeOff className="h-3.5 w-3.5" aria-hidden="true" />
            <span>Exit Game Only</span>
          </button>
        </div>
      </div>
    );
  }

  return (
    <section className="mx-auto w-full max-w-7xl px-6 py-8">
      <div className="mb-6 flex flex-wrap items-center justify-between gap-4 border-b border-[var(--border-subtle)] pb-5">
        <div className="flex items-center gap-4 min-w-0">
          <button
            type="button"
            onClick={onBack}
            className="inline-flex items-center gap-2 rounded-lg border border-[var(--border-strong)] bg-[var(--bg-surface)] px-3.5 py-2 text-sm font-medium text-[var(--text-primary)] transition-colors duration-150 hover:bg-[var(--bg-elevated)] whitespace-nowrap shrink-0 cursor-pointer"
          >
            <ArrowLeft className="h-4 w-4" aria-hidden="true" />
            <span>All Games</span>
          </button>

          <div className="min-w-0">
            <h1 className="font-display text-2xl font-bold tracking-tight text-[var(--text-primary)] truncate">
              {game.title}
            </h1>
            <p className="mt-0.5 text-xs text-[var(--text-muted)] truncate">
              <span>{game.category}</span>
              <span aria-hidden="true"> · </span>
              <span>{game.players}</span>
              <span aria-hidden="true"> · </span>
              <span>{game.controls}</span>
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2.5 shrink-0">
          <button
            type="button"
            onClick={handleReload}
            className="inline-flex items-center gap-2 rounded-lg border border-[var(--border-strong)] bg-[var(--bg-surface)] px-3.5 py-2 text-sm font-medium text-[var(--text-primary)] transition-colors duration-150 hover:bg-[var(--bg-elevated)] whitespace-nowrap shrink-0 cursor-pointer"
          >
            <RotateCw className="h-4 w-4" aria-hidden="true" />
            <span>Reload</span>
          </button>

          <button
            type="button"
            onClick={() => onToggleFavorite(game.id)}
            aria-pressed={isFavorite}
            className={`inline-flex items-center gap-2 rounded-lg border px-3.5 py-2 text-sm font-medium transition-colors duration-150 whitespace-nowrap shrink-0 cursor-pointer ${
              isFavorite
                ? 'border-[var(--accent-border)] bg-[var(--accent-soft)] text-[var(--accent-text)]'
                : 'border-[var(--border-strong)] bg-[var(--bg-surface)] text-[var(--text-primary)] hover:bg-[var(--bg-elevated)]'
            }`}
          >
            <Star className={`h-4 w-4 ${isFavorite ? 'fill-current' : ''}`} aria-hidden="true" />
            <span>{isFavorite ? 'Favorited' : 'Favorite'}</span>
          </button>

          {isOwner && onDeleteGame && (
            <button
              type="button"
              onClick={() => onDeleteGame(game.id)}
              className="inline-flex items-center gap-2 rounded-lg border border-red-500/30 bg-red-500/10 px-3.5 py-2 text-sm font-medium text-red-400 transition-colors duration-150 hover:bg-red-500/20 whitespace-nowrap shrink-0 cursor-pointer"
            >
              <Trash2 className="h-4 w-4" aria-hidden="true" />
              <span>Remove</span>
            </button>
          )}

          <button
            type="button"
            onClick={onToggleFocusMode}
            className="inline-flex items-center gap-2 rounded-lg border border-[var(--border-strong)] bg-[var(--bg-surface)] px-3.5 py-2 text-sm font-medium text-[var(--text-primary)] transition-colors duration-150 hover:bg-[var(--bg-elevated)] whitespace-nowrap shrink-0 cursor-pointer"
          >
            <Eye className="h-4 w-4" aria-hidden="true" />
            <span>Game Only</span>
          </button>

          <button
            type="button"
            onClick={handleFullscreen}
            className="inline-flex items-center gap-2 rounded-lg bg-[var(--accent)] px-4 py-2 text-sm font-semibold text-[var(--accent-on)] transition-colors duration-150 hover:bg-[var(--accent-hover)] whitespace-nowrap shrink-0 cursor-pointer"
          >
            <Maximize2 className="h-4 w-4" aria-hidden="true" />
            <span>Fullscreen</span>
          </button>
        </div>
      </div>

      <div
        ref={containerRef}
        className="relative w-full overflow-hidden rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-hero)] shadow-lg"
      >
        {iframeSpec ? (
          <iframe
            key={`${game.id}-${reloadNonce}`}
            ref={iframeRef}
            src={iframeSpec.src}
            title={iframeSpec.title}
            allow={iframeSpec.allow}
            allowFullScreen
            className="block h-[72vh] min-h-[500px] w-full border-0 bg-[var(--bg-canvas)]"
          />
        ) : (
          <div className="flex h-[500px] flex-col items-center justify-center p-8 text-center">
            <h2 className="font-display text-xl font-semibold text-[var(--text-primary)]">
              Invalid Iframe Entry
            </h2>
            <p className="mt-2 max-w-md text-sm text-[var(--text-muted)]">
              This game entry does not contain a valid iframe source URL. Remove or update the entry in your JSON catalog.
            </p>
          </div>
        )}
      </div>

      <div className="mt-6 flex flex-col gap-6 lg:flex-row lg:items-center lg:justify-between border-t border-[var(--border-subtle)] pt-6">
        <div className="max-w-2xl">
          <h2 className="text-sm font-semibold text-[var(--text-primary)]">About {game.title}</h2>
          <p className="mt-1 text-sm leading-relaxed text-[var(--text-muted)]">{game.description}</p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <span className="mr-1 text-xs font-medium text-[var(--text-muted)]">Switch Game:</span>
          {allGames.map((item) => (
            <button
              key={item.id}
              type="button"
              onClick={() => onSelectGame(item)}
              className={`rounded-lg px-3 py-1.5 text-xs font-medium transition-colors duration-150 whitespace-nowrap shrink-0 cursor-pointer ${
                item.id === game.id
                  ? 'bg-[var(--accent)] text-[var(--accent-on)] font-semibold'
                  : 'border border-[var(--border-subtle)] bg-[var(--bg-surface)] text-[var(--text-secondary)] hover:bg-[var(--bg-elevated)] hover:text-[var(--text-primary)]'
              }`}
            >
              {item.title}
            </button>
          ))}
        </div>
      </div>
    </section>
  );
}
