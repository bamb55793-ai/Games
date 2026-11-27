import { Check, Copy, Download, X } from 'lucide-react';
import { useState } from 'react';
import { isSafeIframeUrl, parseIframeSpec } from '../utils/gameUtils';

export function AddGameModal({
  initialTab,
  isOwner,
  games,
  onClose,
  onAddGame,
}) {
  const [tab, setTab] = useState(isOwner ? initialTab : 'json');
  const [title, setTitle] = useState('');
  const [category, setCategory] = useState('Arcade');
  const [players, setPlayers] = useState('1 Player');
  const [controls, setControls] = useState('Keyboard / Mouse');
  const [description, setDescription] = useState('');
  const [thumbnailUrl, setThumbnailUrl] = useState('');
  const [iframeInput, setIframeInput] = useState('');
  const [error, setError] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [copied, setCopied] = useState(false);

  const formattedJson = JSON.stringify(games, null, 2);

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!isOwner) {
      setError('Only the site owner can add games.');
      return;
    }
    setError('');

    const cleanTitle = title.trim();
    if (!cleanTitle) {
      setError('Enter a game title.');
      return;
    }

    const rawIframe = iframeInput.trim();
    let resolvedIframeUrl = rawIframe;

    if (!rawIframe.includes('<iframe')) {
      if (!isSafeIframeUrl(rawIframe)) {
        setError('Provide a valid iframe URL (https:// or /games/...) or an <iframe> tag.');
        return;
      }
      resolvedIframeUrl = rawIframe;
    } else {
      const parsed = parseIframeSpec(rawIframe, cleanTitle);
      if (!parsed) {
        setError('Could not read a valid src attribute from that <iframe> tag.');
        return;
      }
      resolvedIframeUrl = parsed.src;
    }

    const cleanThumbnail = thumbnailUrl.trim();
    if (cleanThumbnail && !isSafeIframeUrl(cleanThumbnail)) {
      setError('Thumbnail URL must be a valid https:// or relative / path.');
      return;
    }

    setSubmitting(true);
    const result = await onAddGame({
      title: cleanTitle,
      thumbnailUrl: cleanThumbnail,
      iframeUrl: resolvedIframeUrl,
      category,
      players: players.trim() || '1 Player',
      controls: controls.trim() || 'Keyboard / Mouse',
      description:
        description.trim() ||
        'Browser game loaded directly from its stored iframe URL.',
    });
    setSubmitting(false);

    if (!result?.ok) {
      setError(result?.error || 'Could not save game.');
      return;
    }
    onClose();
  };

  const handleCopyJson = async () => {
    try {
      await navigator.clipboard.writeText(formattedJson);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 1800);
    } catch {
      setError('Copy failed. You can download games.json instead.');
    }
  };

  const handleDownloadJson = () => {
    const blob = new Blob([formattedJson], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'games.json';
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4 backdrop-blur-xs"
      role="dialog"
      aria-modal="true"
      aria-labelledby="modal-heading"
    >
      <div className="w-full max-w-2xl overflow-hidden rounded-xl border border-[var(--border-strong)] bg-[var(--bg-surface)] text-[var(--text-primary)] shadow-2xl">
        <div className="flex items-center justify-between border-b border-[var(--border-subtle)] px-6 py-4">
          <div className="flex items-center gap-4">
            <h2 id="modal-heading" className="font-display text-lg font-bold text-[var(--text-primary)]">
              JSON Game Catalog
            </h2>
            {isOwner && (
              <div className="flex items-center gap-1 rounded-lg bg-[var(--bg-canvas)] p-1">
                <button
                  type="button"
                  onClick={() => setTab('add')}
                  className={`rounded-md px-3 py-1.5 text-xs font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                    tab === 'add'
                      ? 'bg-[var(--bg-elevated)] text-[var(--text-primary)]'
                      : 'text-[var(--text-muted)] hover:text-[var(--text-primary)]'
                  }`}
                >
                  Add Iframe Game
                </button>
                <button
                  type="button"
                  onClick={() => setTab('json')}
                  className={`rounded-md px-3 py-1.5 text-xs font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                    tab === 'json'
                      ? 'bg-[var(--bg-elevated)] text-[var(--text-primary)]'
                      : 'text-[var(--text-muted)] hover:text-[var(--text-primary)]'
                  }`}
                >
                  Inspect games.json
                </button>
              </div>
            )}
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label="Close modal"
            className="rounded-lg p-2 text-[var(--text-muted)] transition-colors hover:bg-[var(--bg-elevated)] hover:text-[var(--text-primary)] cursor-pointer"
          >
            <X className="h-4 w-4" aria-hidden="true" />
          </button>
        </div>

        {tab === 'add' && isOwner ? (
          <form onSubmit={handleSubmit} className="space-y-4 p-6">
            <p className="text-sm text-[var(--text-muted)]">
              Add a game using an <code className="font-mono text-xs text-[var(--accent-text)]">&lt;iframe&gt;</code> snippet or direct game URL. Saved directly to <code className="font-mono text-xs text-[var(--text-primary)]">/public/games.json</code> for all visitors.
            </p>

            {error && (
              <div className="rounded-lg border border-red-500/40 bg-red-500/10 px-4 py-2.5 text-sm text-red-400">
                {error}
              </div>
            )}

            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <label className="block">
                <span className="mb-1.5 block text-xs font-medium text-[var(--text-secondary)]">Game Title</span>
                <input
                  type="text"
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                  placeholder="e.g. Retro Racer"
                  className="w-full rounded-lg border border-[var(--border-strong)] bg-[var(--bg-canvas)] px-3.5 py-2.5 text-sm text-[var(--text-primary)] placeholder:text-[var(--text-muted)] focus:border-[var(--accent)] focus:outline-none"
                />
              </label>

              <label className="block">
                <span className="mb-1.5 block text-xs font-medium text-[var(--text-secondary)]">Category</span>
                <select
                  value={category}
                  onChange={(e) => setCategory(e.target.value)}
                  className="w-full rounded-lg border border-[var(--border-strong)] bg-[var(--bg-canvas)] px-3.5 py-2.5 text-sm text-[var(--text-primary)] focus:border-[var(--accent)] focus:outline-none"
                >
                  <option value="Arcade">Arcade</option>
                  <option value="Puzzles">Puzzles</option>
                  <option value="Sports">Sports</option>
                  <option value="Shooter">Shooter</option>
                  <option value="Horror">Horror</option>
                  <option value="Simulation">Simulation</option>
                </select>
              </label>
            </div>

            <label className="block">
              <span className="mb-1.5 block text-xs font-medium text-[var(--text-secondary)]">
                Iframe URL (or &lt;iframe&gt; HTML)
              </span>
              <input
                type="text"
                value={iframeInput}
                onChange={(e) => setIframeInput(e.target.value)}
                placeholder="https://example.com/game or <iframe src='...'></iframe>"
                className="w-full rounded-lg border border-[var(--border-strong)] bg-[var(--bg-canvas)] px-3.5 py-2.5 font-mono text-xs text-[var(--text-primary)] placeholder:text-[var(--text-muted)] focus:border-[var(--accent)] focus:outline-none"
              />
            </label>

            <label className="block">
              <span className="mb-1.5 block text-xs font-medium text-[var(--text-secondary)]">
                Thumbnail URL (optional)
              </span>
              <input
                type="text"
                value={thumbnailUrl}
                onChange={(e) => setThumbnailUrl(e.target.value)}
                placeholder="https://example.com/thumbnail.jpg"
                className="w-full rounded-lg border border-[var(--border-strong)] bg-[var(--bg-canvas)] px-3.5 py-2.5 font-mono text-xs text-[var(--text-primary)] placeholder:text-[var(--text-muted)] focus:border-[var(--accent)] focus:outline-none"
              />
            </label>

            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <label className="block">
                <span className="mb-1.5 block text-xs font-medium text-[var(--text-secondary)]">Players</span>
                <input
                  type="text"
                  value={players}
                  onChange={(e) => setPlayers(e.target.value)}
                  className="w-full rounded-lg border border-[var(--border-strong)] bg-[var(--bg-canvas)] px-3.5 py-2.5 text-sm text-[var(--text-primary)] focus:border-[var(--accent)] focus:outline-none"
                />
              </label>

              <label className="block">
                <span className="mb-1.5 block text-xs font-medium text-[var(--text-secondary)]">Controls</span>
                <input
                  type="text"
                  value={controls}
                  onChange={(e) => setControls(e.target.value)}
                  className="w-full rounded-lg border border-[var(--border-strong)] bg-[var(--bg-canvas)] px-3.5 py-2.5 text-sm text-[var(--text-primary)] focus:border-[var(--accent)] focus:outline-none"
                />
              </label>
            </div>

            <label className="block">
              <span className="mb-1.5 block text-xs font-medium text-[var(--text-secondary)]">Description</span>
              <input
                type="text"
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                placeholder="Brief one-line summary of the game"
                className="w-full rounded-lg border border-[var(--border-strong)] bg-[var(--bg-canvas)] px-3.5 py-2.5 text-sm text-[var(--text-primary)] placeholder:text-[var(--text-muted)] focus:border-[var(--accent)] focus:outline-none"
              />
            </label>

            <div className="flex items-center justify-end gap-3 border-t border-[var(--border-subtle)] pt-4">
              <button
                type="button"
                onClick={onClose}
                className="rounded-lg border border-[var(--border-strong)] bg-[var(--bg-elevated)] px-4 py-2 text-sm font-medium text-[var(--text-primary)] hover:bg-[var(--bg-hover)] cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={submitting}
                className="rounded-lg bg-[var(--accent)] px-4 py-2 text-sm font-semibold text-[var(--accent-on)] hover:bg-[var(--accent-hover)] disabled:opacity-50 cursor-pointer"
              >
                {submitting ? 'Saving...' : 'Save to Catalog'}
              </button>
            </div>
          </form>
        ) : (
          <div className="space-y-4 p-6">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <p className="text-sm text-[var(--text-muted)]">
                Each game object stores <code className="font-mono text-xs text-[var(--accent-text)]">id</code>, <code className="font-mono text-xs text-[var(--accent-text)]">title</code>, <code className="font-mono text-xs text-[var(--accent-text)]">thumbnailUrl</code>, and <code className="font-mono text-xs text-[var(--accent-text)]">iframeUrl</code> inside <code className="font-mono text-xs text-[var(--text-primary)]">/public/games.json</code>.
              </p>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={handleCopyJson}
                  className="inline-flex items-center gap-1.5 rounded-lg border border-[var(--border-strong)] bg-[var(--bg-elevated)] px-3 py-1.5 text-xs font-medium text-[var(--text-primary)] hover:bg-[var(--bg-hover)] cursor-pointer"
                >
                  {copied ? (
                    <Check className="h-3.5 w-3.5 text-emerald-400" aria-hidden="true" />
                  ) : (
                    <Copy className="h-3.5 w-3.5" aria-hidden="true" />
                  )}
                  <span>{copied ? 'Copied' : 'Copy JSON'}</span>
                </button>
                <button
                  type="button"
                  onClick={handleDownloadJson}
                  className="inline-flex items-center gap-1.5 rounded-lg bg-[var(--accent)] px-3 py-1.5 text-xs font-semibold text-[var(--accent-on)] hover:bg-[var(--accent-hover)] cursor-pointer"
                >
                  <Download className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>Download games.json</span>
                </button>
              </div>
            </div>

            <pre className="max-h-96 overflow-auto rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-canvas)] p-4 font-mono text-xs leading-relaxed text-[var(--text-secondary)]">
              {formattedJson}
            </pre>
          </div>
        )}
      </div>
    </div>
  );
}
