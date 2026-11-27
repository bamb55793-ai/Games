export const SITE_THEMES = [
  {
    id: 'midnight',
    label: 'Midnight Slate',
    swatch: '#0F141B',
    vars: {
      '--bg-canvas': '#0F141B',
      '--bg-canvas-alpha': 'rgba(15, 20, 27, 0.95)',
      '--bg-hero': '#121822',
      '--bg-surface': '#171E28',
      '--bg-elevated': '#1E2734',
      '--bg-hover': '#273244',
      '--text-primary': '#F1F5F9',
      '--text-secondary': '#CBD5E1',
      '--text-muted': '#94A3B8',
      '--border-subtle': 'rgba(255, 255, 255, 0.08)',
      '--border-strong': 'rgba(255, 255, 255, 0.14)',
    },
    isLight: false,
  },
  {
    id: 'ocean',
    label: 'Velvet Navy',
    swatch: '#0B1120',
    vars: {
      '--bg-canvas': '#0B1120',
      '--bg-canvas-alpha': 'rgba(11, 17, 32, 0.95)',
      '--bg-hero': '#0F172A',
      '--bg-surface': '#152038',
      '--bg-elevated': '#1D2B48',
      '--bg-hover': '#25365A',
      '--text-primary': '#F1F5F9',
      '--text-secondary': '#CBD5E1',
      '--text-muted': '#94A3B8',
      '--border-subtle': 'rgba(255, 255, 255, 0.09)',
      '--border-strong': 'rgba(255, 255, 255, 0.16)',
    },
    isLight: false,
  },
  {
    id: 'forest',
    label: 'Deep Forest',
    swatch: '#0B1512',
    vars: {
      '--bg-canvas': '#0B1512',
      '--bg-canvas-alpha': 'rgba(11, 21, 18, 0.95)',
      '--bg-hero': '#0F1D18',
      '--bg-surface': '#142620',
      '--bg-elevated': '#1B322A',
      '--bg-hover': '#234036',
      '--text-primary': '#ECFDF5',
      '--text-secondary': '#CBD5E1',
      '--text-muted': '#94A3B8',
      '--border-subtle': 'rgba(255, 255, 255, 0.09)',
      '--border-strong': 'rgba(255, 255, 255, 0.16)',
    },
    isLight: false,
  },
  {
    id: 'charcoal',
    label: 'Warm Charcoal',
    swatch: '#151210',
    vars: {
      '--bg-canvas': '#151210',
      '--bg-canvas-alpha': 'rgba(21, 18, 16, 0.95)',
      '--bg-hero': '#1C1816',
      '--bg-surface': '#241F1C',
      '--bg-elevated': '#2E2824',
      '--bg-hover': '#3A322D',
      '--text-primary': '#F5F5F4',
      '--text-secondary': '#D6D3D1',
      '--text-muted': '#A8A29E',
      '--border-subtle': 'rgba(255, 255, 255, 0.09)',
      '--border-strong': 'rgba(255, 255, 255, 0.16)',
    },
    isLight: false,
  },
  {
    id: 'plum',
    label: 'Crimson Noir',
    swatch: '#160F14',
    vars: {
      '--bg-canvas': '#160F14',
      '--bg-canvas-alpha': 'rgba(22, 15, 20, 0.95)',
      '--bg-hero': '#1E141B',
      '--bg-surface': '#271A23',
      '--bg-elevated': '#32222D',
      '--bg-hover': '#3F2B39',
      '--text-primary': '#FAF5FF',
      '--text-secondary': '#E2D4E0',
      '--text-muted': '#A799A5',
      '--border-subtle': 'rgba(255, 255, 255, 0.09)',
      '--border-strong': 'rgba(255, 255, 255, 0.16)',
    },
    isLight: false,
  },
  {
    id: 'daylight',
    label: 'Clean Light',
    swatch: '#F8FAFC',
    vars: {
      '--bg-canvas': '#F8FAFC',
      '--bg-canvas-alpha': 'rgba(248, 250, 252, 0.95)',
      '--bg-hero': '#F1F5F9',
      '--bg-surface': '#FFFFFF',
      '--bg-elevated': '#E2E8F0',
      '--bg-hover': '#CBD5E1',
      '--text-primary': '#0F172A',
      '--text-secondary': '#334155',
      '--text-muted': '#64748B',
      '--border-subtle': 'rgba(15, 23, 42, 0.10)',
      '--border-strong': 'rgba(15, 23, 42, 0.18)',
    },
    isLight: true,
  },
];

export const ACCENT_PRESETS = [
  { id: 'amber', label: 'Amber', hex: '#F59E0B' },
  { id: 'emerald', label: 'Emerald', hex: '#10B981' },
  { id: 'sky', label: 'Sky Blue', hex: '#0EA5E9' },
  { id: 'violet', label: 'Violet', hex: '#8B5CF6' },
  { id: 'rose', label: 'Coral Red', hex: '#F43F5E' },
  { id: 'teal', label: 'Teal', hex: '#14B8A6' },
];

function parseHexRgb(hex) {
  const clean = String(hex || '').replace('#', '');
  if (!/^[0-9a-fA-F]{6}$/.test(clean)) return { r: 245, g: 158, b: 11 };
  return {
    r: parseInt(clean.slice(0, 2), 16),
    g: parseInt(clean.slice(2, 4), 16),
    b: parseInt(clean.slice(4, 6), 16),
  };
}

function getRelativeLuminance({ r, g, b }) {
  const toLinear = (c) => {
    const v = c / 255;
    return v <= 0.03928 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4);
  };
  return 0.2126 * toLinear(r) + 0.7152 * toLinear(g) + 0.0722 * toLinear(b);
}

function clampByte(n) {
  return Math.max(0, Math.min(255, Math.round(n)));
}

function mixRgb(rgb, targetRgb, ratio) {
  return {
    r: clampByte(rgb.r + (targetRgb.r - rgb.r) * ratio),
    g: clampByte(rgb.g + (targetRgb.g - rgb.g) * ratio),
    b: clampByte(rgb.b + (targetRgb.b - rgb.b) * ratio),
  };
}

function rgbToHex({ r, g, b }) {
  return `#${[r, g, b].map((v) => v.toString(16).padStart(2, '0')).join('')}`;
}

export function applyThemeSettings(themeId, accentHex) {
  const theme = SITE_THEMES.find((t) => t.id === themeId) || SITE_THEMES[0];
  const root = document.documentElement;

  for (const [key, value] of Object.entries(theme.vars)) {
    root.style.setProperty(key, value);
  }

  const rgb = parseHexRgb(accentHex);
  const lum = getRelativeLuminance(rgb);
  const onAccent = lum > 0.36 ? '#0F172A' : '#FFFFFF';
  const hoverHex = theme.isLight
    ? rgbToHex(mixRgb(rgb, { r: 0, g: 0, b: 0 }, 0.14))
    : rgbToHex(mixRgb(rgb, { r: 255, g: 255, b: 255 }, 0.18));
  const textHex = theme.isLight
    ? rgbToHex(mixRgb(rgb, { r: 0, g: 0, b: 0 }, 0.25))
    : rgbToHex(mixRgb(rgb, { r: 255, g: 255, b: 255 }, 0.32));

  root.style.setProperty('--accent', rgbToHex(rgb));
  root.style.setProperty('--accent-hover', hoverHex);
  root.style.setProperty('--accent-text', textHex);
  root.style.setProperty('--accent-soft', `rgba(${rgb.r}, ${rgb.g}, ${rgb.b}, 0.15)`);
  root.style.setProperty('--accent-border', `rgba(${rgb.r}, ${rgb.g}, ${rgb.b}, 0.42)`);
  root.style.setProperty('--accent-on', onAccent);
}
