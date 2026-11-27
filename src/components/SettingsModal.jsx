import { Check, MapPin, RotateCcw, Sliders, X } from 'lucide-react';
import { useEffect, useState } from 'react';
import { ACCENT_PRESETS, SITE_THEMES } from '../utils/themeUtils';

export const TAB_CLOAK_PRESETS = [
  { id: 'default', label: 'The Cove (Default)', title: 'The Cove — Unblocked Browser Games' },
  { id: 'docs', label: 'Google Docs', title: 'Untitled document - Google Docs' },
  { id: 'classroom', label: 'Google Classroom', title: 'Home - Classroom' },
  { id: 'khan', label: 'Khan Academy', title: 'Dashboard | Khan Academy' },
  { id: 'wikipedia', label: 'Wikipedia', title: 'Wikipedia, the free encyclopedia' },
  { id: 'custom', label: 'Custom Title', title: '' },
];

export function SettingsModal({
  settings,
  onUpdateSettings,
  onResetSettings,
  onClose,
}) {
  const [cityDraft, setCityDraft] = useState(settings.weatherCity || '');
  const [locationMsg, setLocationMsg] = useState('');

  useEffect(() => {
    const onKeyDown = (e) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [onClose]);

  const handleCitySubmit = (e) => {
    e.preventDefault();
    const cleaned = cityDraft.trim();
    setLocationMsg('');
    onUpdateSettings({
      showWeather: true,
      weatherCity: cleaned,
      weatherCoords: cleaned ? null : settings.weatherCoords,
    });
    if (cleaned) {
      setLocationMsg(`Weather set to ${cleaned}.`);
    }
  };

  const handleUseMyLocation = () => {
    setLocationMsg('');
    if (!navigator.geolocation) {
      setLocationMsg('Location access is not supported in this browser. Type a city instead.');
      return;
    }
    setLocationMsg('Checking location…');
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        setCityDraft('');
        onUpdateSettings({
          showWeather: true,
          weatherCity: '',
          weatherCoords: {
            lat: pos.coords.latitude,
            lon: pos.coords.longitude,
          },
        });
        setLocationMsg('Using your current location.');
      },
      () => {
        setLocationMsg('Location permission denied. Type a city name instead.');
      },
      { timeout: 6000 }
    );
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4 backdrop-blur-xs"
      role="dialog"
      aria-modal="true"
      aria-labelledby="settings-modal-heading"
    >
      <div className="w-full max-w-xl overflow-hidden rounded-xl border border-[var(--border-strong)] bg-[var(--bg-surface)] text-[var(--text-primary)] shadow-2xl">
        <div className="flex items-center justify-between border-b border-[var(--border-subtle)] px-6 py-4">
          <div className="flex items-center gap-2.5">
            <Sliders className="h-4 w-4 text-[var(--accent-text)]" aria-hidden="true" />
            <h2 id="settings-modal-heading" className="font-display text-lg font-bold text-[var(--text-primary)]">
              Settings
            </h2>
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label="Close settings"
            className="rounded-lg p-2 text-[var(--text-muted)] transition-colors hover:bg-[var(--bg-elevated)] hover:text-[var(--text-primary)] cursor-pointer"
          >
            <X className="h-4 w-4" aria-hidden="true" />
          </button>
        </div>

        <div className="max-h-[75vh] space-y-6 overflow-y-auto p-6">
          <section className="space-y-3">
            <div>
              <h3 className="text-sm font-semibold text-[var(--text-primary)]">Tab Cloak</h3>
              <p className="mt-0.5 text-xs text-[var(--text-muted)]">
                Change the browser tab title while you browse or play.
              </p>
            </div>

            <div className="grid grid-cols-2 gap-2 sm:grid-cols-3">
              {TAB_CLOAK_PRESETS.map((preset) => {
                const active = settings.cloakPreset === preset.id;
                return (
                  <button
                    key={preset.id}
                    type="button"
                    onClick={() => onUpdateSettings({ cloakPreset: preset.id })}
                    className={`flex items-center justify-between gap-2 rounded-lg border px-3 py-2 text-left text-xs font-medium transition-colors cursor-pointer ${
                      active
                        ? 'border-[var(--accent-border)] bg-[var(--accent-soft)] text-[var(--accent-text)]'
                        : 'border-[var(--border-subtle)] bg-[var(--bg-canvas)] text-[var(--text-secondary)] hover:border-[var(--border-strong)] hover:text-[var(--text-primary)]'
                    }`}
                  >
                    <span className="truncate">{preset.label}</span>
                    {active && <Check className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />}
                  </button>
                );
              })}
            </div>

            {settings.cloakPreset === 'custom' && (
              <label className="block pt-1">
                <span className="mb-1.5 block text-xs font-medium text-[var(--text-secondary)]">
                  Custom Tab Title
                </span>
                <input
                  type="text"
                  maxLength={80}
                  value={settings.customTabTitle}
                  onChange={(e) => onUpdateSettings({ customTabTitle: e.target.value })}
                  placeholder="e.g. Algebra Notes - Google Docs"
                  className="w-full rounded-lg border border-[var(--border-strong)] bg-[var(--bg-canvas)] px-3.5 py-2 text-sm text-[var(--text-primary)] placeholder:text-[var(--text-muted)] focus:border-[var(--accent)] focus:outline-none"
                />
              </label>
            )}
          </section>

          <section className="border-t border-[var(--border-subtle)] pt-5 space-y-4">
            <div>
              <h3 className="text-sm font-semibold text-[var(--text-primary)]">Website Color</h3>
              <p className="mt-0.5 text-xs text-[var(--text-muted)]">
                Pick a background palette and accent color for the whole site.
              </p>
            </div>

            <div className="space-y-2">
              <span className="block text-xs font-medium text-[var(--text-secondary)]">
                Background Theme
              </span>
              <div className="grid grid-cols-2 gap-2 sm:grid-cols-3">
                {SITE_THEMES.map((theme) => {
                  const active = settings.themeId === theme.id;
                  return (
                    <button
                      key={theme.id}
                      type="button"
                      onClick={() => onUpdateSettings({ themeId: theme.id })}
                      className={`flex items-center gap-2.5 rounded-lg border px-3 py-2 text-left text-xs font-medium transition-colors cursor-pointer ${
                        active
                          ? 'border-[var(--accent-border)] bg-[var(--accent-soft)] text-[var(--accent-text)]'
                          : 'border-[var(--border-subtle)] bg-[var(--bg-canvas)] text-[var(--text-secondary)] hover:border-[var(--border-strong)] hover:text-[var(--text-primary)]'
                      }`}
                    >
                      <span
                        className="h-4 w-4 rounded border border-white/25 shrink-0"
                        style={{ backgroundColor: theme.swatch }}
                        aria-hidden="true"
                      />
                      <span className="truncate">{theme.label}</span>
                    </button>
                  );
                })}
              </div>
            </div>

            <div className="space-y-2">
              <span className="block text-xs font-medium text-[var(--text-secondary)]">
                Accent Color
              </span>
              <div className="flex flex-wrap items-center gap-2">
                {ACCENT_PRESETS.map((preset) => {
                  const active =
                    settings.accentColor?.toLowerCase() === preset.hex.toLowerCase();
                  return (
                    <button
                      key={preset.id}
                      type="button"
                      onClick={() => onUpdateSettings({ accentColor: preset.hex })}
                      className={`inline-flex items-center gap-2 rounded-lg border px-3 py-1.5 text-xs font-medium transition-colors cursor-pointer ${
                        active
                          ? 'border-[var(--accent-border)] bg-[var(--accent-soft)] text-[var(--accent-text)]'
                          : 'border-[var(--border-subtle)] bg-[var(--bg-canvas)] text-[var(--text-secondary)] hover:border-[var(--border-strong)]'
                      }`}
                    >
                      <span
                        className="h-3 w-3 rounded-full shrink-0"
                        style={{ backgroundColor: preset.hex }}
                        aria-hidden="true"
                      />
                      <span>{preset.label}</span>
                    </button>
                  );
                })}

                <label className="inline-flex items-center gap-2 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-canvas)] px-2.5 py-1 text-xs font-medium text-[var(--text-secondary)] cursor-pointer hover:border-[var(--border-strong)]">
                  <input
                    type="color"
                    value={settings.accentColor || '#F59E0B'}
                    onChange={(e) => onUpdateSettings({ accentColor: e.target.value })}
                    aria-label="Pick custom accent color"
                    className="h-5 w-6 cursor-pointer border-0 bg-transparent p-0"
                  />
                  <span>Custom</span>
                </label>
              </div>
            </div>
          </section>

          <section className="border-t border-[var(--border-subtle)] pt-5 space-y-3">
            <div>
              <h3 className="text-sm font-semibold text-[var(--text-primary)]">Corner Widgets</h3>
              <p className="mt-0.5 text-xs text-[var(--text-muted)]">
                Show small live extras like the time, date, weather, or battery in the corner.
              </p>
            </div>

            <div className="space-y-2">
              <div className="flex items-center justify-between gap-4 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-canvas)] px-4 py-2.5">
                <div>
                  <p className="text-sm font-medium text-[var(--text-primary)]">Time in corner</p>
                  <p className="text-xs text-[var(--text-muted)]">Live local clock</p>
                </div>
                <div className="flex items-center gap-2 shrink-0">
                  {settings.showClock && (
                    <button
                      type="button"
                      onClick={() => onUpdateSettings({ clock24h: !settings.clock24h })}
                      className="rounded-md border border-[var(--border-strong)] bg-[var(--bg-elevated)] px-2.5 py-1 text-xs font-medium text-[var(--text-secondary)] hover:text-[var(--text-primary)] cursor-pointer"
                    >
                      {settings.clock24h ? '24h' : '12h'}
                    </button>
                  )}
                  <button
                    type="button"
                    role="switch"
                    aria-checked={settings.showClock}
                    onClick={() => onUpdateSettings({ showClock: !settings.showClock })}
                    className={`rounded-lg border px-3 py-1 text-xs font-semibold transition-colors whitespace-nowrap cursor-pointer ${
                      settings.showClock
                        ? 'border-[var(--accent)] bg-[var(--accent)] text-[var(--accent-on)]'
                        : 'border-[var(--border-strong)] bg-[var(--bg-elevated)] text-[var(--text-secondary)]'
                    }`}
                  >
                    {settings.showClock ? 'On' : 'Off'}
                  </button>
                </div>
              </div>

              <div className="flex items-center justify-between gap-4 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-canvas)] px-4 py-2.5">
                <div>
                  <p className="text-sm font-medium text-[var(--text-primary)]">Date</p>
                  <p className="text-xs text-[var(--text-muted)]">Day of week and short date</p>
                </div>
                <button
                  type="button"
                  role="switch"
                  aria-checked={settings.showDate}
                  onClick={() => onUpdateSettings({ showDate: !settings.showDate })}
                  className={`rounded-lg border px-3 py-1 text-xs font-semibold transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                    settings.showDate
                      ? 'border-[var(--accent)] bg-[var(--accent)] text-[var(--accent-on)]'
                      : 'border-[var(--border-strong)] bg-[var(--bg-elevated)] text-[var(--text-secondary)]'
                  }`}
                >
                  {settings.showDate ? 'On' : 'Off'}
                </button>
              </div>

              <div className="rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-canvas)] px-4 py-2.5 space-y-2.5">
                <div className="flex items-center justify-between gap-4">
                  <div>
                    <p className="text-sm font-medium text-[var(--text-primary)]">Local weather</p>
                    <p className="text-xs text-[var(--text-muted)]">Live temperature and sky conditions</p>
                  </div>
                  <div className="flex items-center gap-2 shrink-0">
                    {settings.showWeather && (
                      <button
                        type="button"
                        onClick={() =>
                          onUpdateSettings({ weatherUnit: settings.weatherUnit === 'C' ? 'F' : 'C' })
                        }
                        className="rounded-md border border-[var(--border-strong)] bg-[var(--bg-elevated)] px-2.5 py-1 text-xs font-medium text-[var(--text-secondary)] hover:text-[var(--text-primary)] cursor-pointer"
                      >
                        °{settings.weatherUnit}
                      </button>
                    )}
                    <button
                      type="button"
                      role="switch"
                      aria-checked={settings.showWeather}
                      onClick={() => onUpdateSettings({ showWeather: !settings.showWeather })}
                      className={`rounded-lg border px-3 py-1 text-xs font-semibold transition-colors whitespace-nowrap cursor-pointer ${
                        settings.showWeather
                          ? 'border-[var(--accent)] bg-[var(--accent)] text-[var(--accent-on)]'
                          : 'border-[var(--border-strong)] bg-[var(--bg-elevated)] text-[var(--text-secondary)]'
                      }`}
                    >
                      {settings.showWeather ? 'On' : 'Off'}
                    </button>
                  </div>
                </div>

                {settings.showWeather && (
                  <div className="border-t border-[var(--border-subtle)] pt-2.5 space-y-2">
                    <form onSubmit={handleCitySubmit} className="flex flex-wrap items-center gap-2">
                      <input
                        type="text"
                        maxLength={80}
                        value={cityDraft}
                        onChange={(e) => setCityDraft(e.target.value)}
                        placeholder="Enter city (e.g. Chicago)"
                        className="min-w-0 flex-1 rounded-md border border-[var(--border-strong)] bg-[var(--bg-surface)] px-3 py-1.5 text-xs text-[var(--text-primary)] placeholder:text-[var(--text-muted)] focus:border-[var(--accent)] focus:outline-none"
                      />
                      <button
                        type="submit"
                        className="rounded-md bg-[var(--accent)] px-3 py-1.5 text-xs font-semibold text-[var(--accent-on)] hover:bg-[var(--accent-hover)] whitespace-nowrap shrink-0 cursor-pointer"
                      >
                        Set City
                      </button>
                      <button
                        type="button"
                        onClick={handleUseMyLocation}
                        className="inline-flex items-center gap-1 rounded-md border border-[var(--border-strong)] bg-[var(--bg-elevated)] px-2.5 py-1.5 text-xs font-medium text-[var(--text-secondary)] hover:text-[var(--text-primary)] whitespace-nowrap shrink-0 cursor-pointer"
                      >
                        <MapPin className="h-3.5 w-3.5" aria-hidden="true" />
                        <span>Use Location</span>
                      </button>
                    </form>
                    {locationMsg && (
                      <p className="text-[11px] text-[var(--accent-text)]">{locationMsg}</p>
                    )}
                  </div>
                )}
              </div>

              <div className="flex items-center justify-between gap-4 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-canvas)] px-4 py-2.5">
                <div>
                  <p className="text-sm font-medium text-[var(--text-primary)]">Battery level</p>
                  <p className="text-xs text-[var(--text-muted)]">
                    Device battery percentage (when supported)
                  </p>
                </div>
                <button
                  type="button"
                  role="switch"
                  aria-checked={settings.showBattery}
                  onClick={() => onUpdateSettings({ showBattery: !settings.showBattery })}
                  className={`rounded-lg border px-3 py-1 text-xs font-semibold transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                    settings.showBattery
                      ? 'border-[var(--accent)] bg-[var(--accent)] text-[var(--accent-on)]'
                      : 'border-[var(--border-strong)] bg-[var(--bg-elevated)] text-[var(--text-secondary)]'
                  }`}
                >
                  {settings.showBattery ? 'On' : 'Off'}
                </button>
              </div>

              <div className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-canvas)] px-4 py-2.5">
                <span className="text-sm font-medium text-[var(--text-primary)]">Corner Position</span>
                <div className="flex items-center gap-1 rounded-md border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-0.5">
                  {[
                    { id: 'bottom-right', label: 'Bottom Right' },
                    { id: 'bottom-left', label: 'Bottom Left' },
                    { id: 'top-right', label: 'Top Right' },
                  ].map((pos) => (
                    <button
                      key={pos.id}
                      type="button"
                      onClick={() => onUpdateSettings({ cornerPosition: pos.id })}
                      className={`rounded px-2.5 py-1 text-xs font-medium whitespace-nowrap cursor-pointer ${
                        settings.cornerPosition === pos.id
                          ? 'bg-[var(--accent)] text-[var(--accent-on)] font-semibold'
                          : 'text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
                      }`}
                    >
                      {pos.label}
                    </button>
                  ))}
                </div>
              </div>
            </div>
          </section>
        </div>

        <div className="flex items-center justify-between gap-3 border-t border-[var(--border-subtle)] bg-[var(--bg-hero)] px-6 py-4">
          <button
            type="button"
            onClick={onResetSettings}
            className="inline-flex items-center gap-1.5 rounded-lg border border-[var(--border-strong)] bg-[var(--bg-elevated)] px-3 py-2 text-xs font-medium text-[var(--text-secondary)] hover:text-[var(--text-primary)] whitespace-nowrap shrink-0 cursor-pointer"
          >
            <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
            <span>Reset Defaults</span>
          </button>

          <button
            type="button"
            onClick={onClose}
            className="rounded-lg bg-[var(--accent)] px-4 py-2 text-sm font-semibold text-[var(--accent-on)] hover:bg-[var(--accent-hover)] whitespace-nowrap shrink-0 cursor-pointer"
          >
            Done
          </button>
        </div>
      </div>
    </div>
  );
}
