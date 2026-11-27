import { Battery, BatteryCharging, Clock, Cloud, CloudLightning, CloudRain, Snowflake, Sun } from 'lucide-react';
import { useEffect, useState } from 'react';

function WeatherIcon({ code }) {
  if (code === 0 || code === 1) {
    return <Sun className="h-3.5 w-3.5 text-[var(--accent-text)]" aria-hidden="true" />;
  }
  if ((code >= 61 && code <= 67) || (code >= 80 && code <= 82) || (code >= 51 && code <= 57)) {
    return <CloudRain className="h-3.5 w-3.5 text-[var(--accent-text)]" aria-hidden="true" />;
  }
  if ((code >= 71 && code <= 77) || code === 85 || code === 86) {
    return <Snowflake className="h-3.5 w-3.5 text-[var(--accent-text)]" aria-hidden="true" />;
  }
  if (code >= 95) {
    return <CloudLightning className="h-3.5 w-3.5 text-[var(--accent-text)]" aria-hidden="true" />;
  }
  return <Cloud className="h-3.5 w-3.5 text-[var(--text-muted)]" aria-hidden="true" />;
}

export function CornerWidget({ settings }) {
  const {
    showClock,
    clock24h,
    showDate,
    showWeather,
    weatherUnit,
    weatherCity,
    weatherCoords,
    showBattery,
    cornerPosition,
  } = settings;

  const [now, setNow] = useState(() => new Date());
  const [weather, setWeather] = useState(null);
  const [weatherStatus, setWeatherStatus] = useState('idle');
  const [battery, setBattery] = useState(null);

  const anyEnabled = showClock || showDate || showWeather || showBattery;

  useEffect(() => {
    if (!showClock && !showDate) return;
    setNow(new Date());
    const id = window.setInterval(() => setNow(new Date()), 1000);
    return () => window.clearInterval(id);
  }, [showClock, showDate]);

  useEffect(() => {
    if (!showWeather) {
      setWeather(null);
      setWeatherStatus('idle');
      return;
    }

    let cancelled = false;

    async function fetchWeather() {
      const city = String(weatherCity || '').trim();
      const hasCoords =
        weatherCoords &&
        Number.isFinite(weatherCoords.lat) &&
        Number.isFinite(weatherCoords.lon);

      if (!city && !hasCoords) {
        setWeather(null);
        setWeatherStatus('needs_location');
        return;
      }

      setWeatherStatus('loading');
      try {
        const query = city
          ? `city=${encodeURIComponent(city)}`
          : `lat=${encodeURIComponent(weatherCoords.lat)}&lon=${encodeURIComponent(
              weatherCoords.lon
            )}`;
        const res = await fetch(`/api/weather?${query}`);
        if (!res.ok) throw new Error('Weather error');
        const data = await res.json();
        if (!cancelled) {
          setWeather(data);
          setWeatherStatus('ready');
        }
      } catch {
        if (!cancelled) {
          setWeather(null);
          setWeatherStatus('error');
        }
      }
    }

    void fetchWeather();
    const timer = window.setInterval(fetchWeather, 15 * 60 * 1000);
    return () => {
      cancelled = true;
      window.clearInterval(timer);
    };
  }, [showWeather, weatherCity, weatherCoords]);

  useEffect(() => {
    if (!showBattery || typeof navigator === 'undefined' || !navigator.getBattery) {
      setBattery(null);
      return;
    }

    let batteryObj = null;
    let cancelled = false;

    const syncBattery = () => {
      if (!batteryObj || cancelled) return;
      setBattery({
        level: Math.round(batteryObj.level * 100),
        charging: Boolean(batteryObj.charging),
      });
    };

    navigator
      .getBattery()
      .then((bat) => {
        if (cancelled) return;
        batteryObj = bat;
        syncBattery();
        bat.addEventListener('levelchange', syncBattery);
        bat.addEventListener('chargingchange', syncBattery);
      })
      .catch(() => {
        if (!cancelled) setBattery(null);
      });

    return () => {
      cancelled = true;
      if (batteryObj) {
        batteryObj.removeEventListener('levelchange', syncBattery);
        batteryObj.removeEventListener('chargingchange', syncBattery);
      }
    };
  }, [showBattery]);

  if (!anyEnabled) return null;

  const timeString = now.toLocaleTimeString([], {
    hour: '2-digit',
    minute: '2-digit',
    hour12: !clock24h,
  });
  const dateString = now.toLocaleDateString([], {
    weekday: 'short',
    month: 'short',
    day: 'numeric',
  });

  const posClass =
    cornerPosition === 'bottom-left'
      ? 'bottom-3 left-3'
      : cornerPosition === 'top-right'
      ? 'top-20 right-3'
      : 'bottom-3 right-3';

  const parts = [];

  if (showClock) {
    parts.push(
      <span key="clock" className="inline-flex items-center gap-1.5 font-mono-tabular font-medium text-[var(--text-primary)]">
        <Clock className="h-3.5 w-3.5 text-[var(--accent-text)]" aria-hidden="true" />
        <span>{timeString}</span>
      </span>
    );
  }

  if (showDate) {
    parts.push(
      <span key="date" className="text-[var(--text-secondary)]">
        {dateString}
      </span>
    );
  }

  if (showWeather) {
    if (weatherStatus === 'ready' && weather) {
      const temp = weatherUnit === 'C' ? `${weather.tempC}°C` : `${weather.tempF}°F`;
      parts.push(
        <span key="weather" className="inline-flex items-center gap-1.5 text-[var(--text-primary)]">
          <WeatherIcon code={weather.code} />
          <span className="font-mono-tabular font-medium">{temp}</span>
          <span className="text-[var(--text-muted)]">
            {weather.condition}
            {weather.city && weather.city !== 'Local' ? ` · ${weather.city}` : ''}
          </span>
        </span>
      );
    } else if (weatherStatus === 'needs_location') {
      parts.push(
        <span key="weather-prompt" className="text-[var(--text-muted)]">
          Set city in Settings
        </span>
      );
    } else if (weatherStatus === 'loading') {
      parts.push(
        <span key="weather-loading" className="text-[var(--text-muted)]">
          Loading weather…
        </span>
      );
    } else if (weatherStatus === 'error') {
      parts.push(
        <span key="weather-err" className="text-[var(--text-muted)]">
          Weather unavailable
        </span>
      );
    }
  }

  if (showBattery && battery) {
    parts.push(
      <span key="battery" className="inline-flex items-center gap-1 font-mono-tabular text-[var(--text-secondary)]">
        {battery.charging ? (
          <BatteryCharging className="h-3.5 w-3.5 text-emerald-400" aria-hidden="true" />
        ) : (
          <Battery className="h-3.5 w-3.5 text-[var(--text-muted)]" aria-hidden="true" />
        )}
        <span>{battery.level}%</span>
      </span>
    );
  }

  if (parts.length === 0) return null;

  return (
    <div
      aria-live="off"
      className={`pointer-events-none fixed ${posClass} z-30 flex items-center gap-2 rounded-lg border border-[var(--border-strong)] bg-[var(--bg-surface)]/95 px-3 py-1.5 text-xs shadow-lg backdrop-blur-sm`}
    >
      {parts.map((part, idx) => (
        <span key={idx} className="inline-flex items-center gap-2 whitespace-nowrap">
          {idx > 0 && (
            <span aria-hidden="true" className="text-[var(--text-muted)]">
              ·
            </span>
          )}
          {part}
        </span>
      ))}
    </div>
  );
}
