import { Gamepad2, Play, Star, Trash2 } from 'lucide-react';
import { useState } from 'react';

function GameTileArtwork({ src, title }) {
  const [failed, setFailed] = useState(false);

  if (!src || failed) {
    return (
      <div className="flex h-full w-full items-center justify-center bg-gradient-to-br from-[var(--bg-elevated)] via-[var(--bg-surface)] to-[var(--bg-canvas)]">
        <Gamepad2 className="h-10 w-10 text-[var(--accent-text)] opacity-80" aria-hidden="true" />
      </div>
    );
  }

  return (
    <img
      src={src}
      alt={title}
      referrerPolicy="no-referrer"
      loading="lazy"
      onError={() => setFailed(true)}
      className="h-full w-full object-cover transition-transform duration-200 group-hover:scale-[1.06]"
    />
  );
}

export function GameTile({
  game,
  isFavorite,
  isOwner,
  onLaunch,
  onToggleFavorite,
  onDelete,
}) {
  const [tilt, setTilt] = useState({ rx: 0, ry: 0, hover: false, gx: 50, gy: 50 });

  const handlePointerMove = (e) => {
    const rect = e.currentTarget.getBoundingClientRect();
    const x = (e.clientX - rect.left) / rect.width;
    const y = (e.clientY - rect.top) / rect.height;
    const ry = (x - 0.5) * 14;
    const rx = (0.5 - y) * 14;
    setTilt({
      rx,
      ry,
      hover: true,
      gx: Math.round(x * 100),
      gy: Math.round(y * 100),
    });
  };

  const handlePointerLeave = () => {
    setTilt({ rx: 0, ry: 0, hover: false, gx: 50, gy: 50 });
  };

  return (
    <div
      onMouseMove={handlePointerMove}
      onMouseLeave={handlePointerLeave}
      style={{
        transform: tilt.hover
          ? `perspective(700px) rotateX(${tilt.rx.toFixed(2)}deg) rotateY(${tilt.ry.toFixed(
              2
            )}deg) translateY(-6px) scale(1.03)`
          : 'perspective(700px) rotateX(0deg) rotateY(0deg) translateY(0px) scale(1)',
        transition: tilt.hover
          ? 'transform 90ms cubic-bezier(0.16, 1, 0.3, 1), box-shadow 180ms ease'
          : 'transform 260ms cubic-bezier(0.16, 1, 0.3, 1), box-shadow 260ms ease',
      }}
      className={`group relative aspect-[4/3] w-full overflow-hidden rounded-xl border bg-[var(--bg-surface)] ${
        tilt.hover
          ? 'border-[var(--accent-border)] shadow-2xl'
          : 'border-[var(--border-subtle)] shadow-md'
      }`}
    >
      <button
        type="button"
        onClick={() => onLaunch(game)}
        aria-label={`Play ${game.title}`}
        className="relative block h-full w-full cursor-pointer focus-visible:outline-2 focus-visible:outline-[var(--accent)]"
      >
        <GameTileArtwork
          src={game.thumbnailUrl || game.thumbnail}
          title={game.title}
        />

        {/* Subtle pointer specular sheen */}
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 opacity-0 transition-opacity duration-200 group-hover:opacity-100"
          style={{
            background: `radial-gradient(circle at ${tilt.gx}% ${tilt.gy}%, rgba(255,255,255,0.18), transparent 60%)`,
          }}
        />

        {/* Hover/focus scrim + popping title */}
        <div
          className="pointer-events-none absolute inset-0 flex items-end bg-gradient-to-t from-black/90 via-black/45 to-transparent p-3.5 opacity-0 transition-opacity duration-200 group-hover:opacity-100 group-focus-within:opacity-100"
        >
          <div className="flex w-full translate-y-2 items-center justify-between gap-2 transition-transform duration-200 group-hover:translate-y-0 group-focus-within:translate-y-0">
            <span className="font-display text-sm font-bold tracking-tight text-white truncate">
              {game.title}
            </span>
            <span className="inline-flex h-7 w-7 shrink-0 items-center justify-center rounded-lg bg-[var(--accent)] text-[var(--accent-on)] shadow">
              <Play className="h-3.5 w-3.5 fill-current" aria-hidden="true" />
            </span>
          </div>
        </div>
      </button>

      {/* Hover-only utility icons in top-right so resting tile is purely the picture */}
      <div className="absolute right-2 top-2 z-10 flex items-center gap-1.5 opacity-0 transition-opacity duration-150 group-hover:opacity-100 group-focus-within:opacity-100">
        {isOwner && (
          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              onDelete(game.id);
            }}
            aria-label={`Remove ${game.title}`}
            className="rounded-lg border border-white/20 bg-black/70 p-1.5 text-slate-200 backdrop-blur-sm transition-colors hover:border-red-400/60 hover:text-red-300 cursor-pointer"
          >
            <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
          </button>
        )}
        <button
          type="button"
          onClick={(e) => {
            e.stopPropagation();
            onToggleFavorite(game.id);
          }}
          aria-pressed={isFavorite}
          aria-label={isFavorite ? `Remove ${game.title} from favorites` : `Favorite ${game.title}`}
          className={`rounded-lg border p-1.5 backdrop-blur-sm transition-colors cursor-pointer ${
            isFavorite
              ? 'border-[var(--accent-border)] bg-black/75 text-[var(--accent-text)]'
              : 'border-white/20 bg-black/70 text-slate-200 hover:text-white'
          }`}
        >
          <Star className={`h-3.5 w-3.5 ${isFavorite ? 'fill-current' : ''}`} aria-hidden="true" />
        </button>
      </div>
    </div>
  );
}
