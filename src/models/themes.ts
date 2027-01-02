export type ThemeCategory = 'hot' | 'art' | 'dark' | 'light' | 'minimal';

export interface AppThemePreset {
  id: string;
  name: string;
  categories: ThemeCategory[];
  badge?: 'MỚI' | 'HOT';
  isLight: boolean;
  /** Đường dẫn tương đối tới tranh nền nghệ thuật trong public/themes/ */
  wallpaperUrl?: string;
  /** Lớp phủ mềm giúp chữ và danh sách bài hát luôn dễ đọc trên nền tranh */
  overlayGradient?: string;
  vars: {
    bgMain: string;
    bgCard: string;
    bgInput: string;
    borderColor: string;
    textMain: string;
    textMuted: string;
    accent: string;
    accentHover: string;
    accentText: string;
    accentRgb: string;
    danger: string;
  };
  bgPattern: string;
  posterBg: string;
}

export const DEFAULT_THEME_ID = 'smoke-dark';

export const APP_THEMES: AppThemePreset[] = [
  // === BỘ TRANH NGHỆ THUẬT ĐỘC QUYỀN ===
  {
    id: 'fireworks-night',
    name: 'Đêm Pháo Hoa',
    categories: ['hot', 'art', 'dark'],
    badge: 'HOT',
    isLight: false,
    wallpaperUrl: './themes/fireworks-night.jpg',
    overlayGradient:
      'linear-gradient(180deg, rgba(6, 12, 32, 0.34) 0%, rgba(6, 12, 32, 0.42) 55%, rgba(6, 12, 32, 0.72) 100%)',
    vars: {
      bgMain: '#070E24',
      bgCard: '#101B3B',
      bgInput: '#182752',
      borderColor: 'rgba(148, 184, 255, 0.24)',
      textMain: '#F8FAFC',
      textMuted: '#CBD5E1',
      accent: '#FACC15',
      accentHover: '#EAB308',
      accentText: '#141204',
      accentRgb: '250, 204, 21',
      danger: '#FB7185',
    },
    bgPattern: 'none',
    posterBg: 'linear-gradient(180deg, #07112B 0%, #030712 100%)',
  },
  {
    id: 'galaxy-whale',
    name: 'Cá Voi Ngân Hà',
    categories: ['hot', 'art', 'dark'],
    badge: 'HOT',
    isLight: false,
    wallpaperUrl: './themes/galaxy-whale.jpg',
    overlayGradient:
      'linear-gradient(180deg, rgba(10, 8, 28, 0.3) 0%, rgba(10, 8, 28, 0.4) 55%, rgba(10, 8, 28, 0.72) 100%)',
    vars: {
      bgMain: '#0D0A22',
      bgCard: '#181338',
      bgInput: '#231C4F',
      borderColor: 'rgba(167, 139, 250, 0.26)',
      textMain: '#F5F3FF',
      textMuted: '#C4B5FD',
      accent: '#A78BFA',
      accentHover: '#8B5CF6',
      accentText: '#160B2E',
      accentRgb: '167, 139, 250',
      danger: '#FB7185',
    },
    bgPattern: 'none',
    posterBg: 'linear-gradient(180deg, #17103B 0%, #09061A 100%)',
  },
  {
    id: 'jellyfish-abyss',
    name: 'Sứa Đại Dương',
    categories: ['hot', 'art', 'dark'],
    badge: 'MỚI',
    isLight: false,
    wallpaperUrl: './themes/jellyfish-abyss.jpg',
    overlayGradient:
      'linear-gradient(180deg, rgba(4, 14, 28, 0.28) 0%, rgba(4, 14, 28, 0.38) 55%, rgba(4, 14, 28, 0.72) 100%)',
    vars: {
      bgMain: '#041020',
      bgCard: '#0B1E36',
      bgInput: '#132D4D',
      borderColor: 'rgba(56, 189, 248, 0.25)',
      textMain: '#F0F9FF',
      textMuted: '#9DD3ED',
      accent: '#38BDF8',
      accentHover: '#0EA5E9',
      accentText: '#041624',
      accentRgb: '56, 189, 248',
      danger: '#FB7185',
    },
    bgPattern: 'none',
    posterBg: 'linear-gradient(180deg, #071F3A 0%, #030A14 100%)',
  },
  {
    id: 'fuji-sunset',
    name: 'Hoàng Hôn Phú Sĩ',
    categories: ['hot', 'art', 'dark'],
    badge: 'HOT',
    isLight: false,
    wallpaperUrl: './themes/fuji-sunset.jpg',
    overlayGradient:
      'linear-gradient(180deg, rgba(16, 12, 34, 0.28) 0%, rgba(16, 12, 34, 0.38) 55%, rgba(16, 12, 34, 0.72) 100%)',
    vars: {
      bgMain: '#131026',
      bgCard: '#201B3B',
      bgInput: '#2D2652',
      borderColor: 'rgba(251, 146, 60, 0.28)',
      textMain: '#FFF7ED',
      textMuted: '#D6C2D9',
      accent: '#FB923C',
      accentHover: '#F97316',
      accentText: '#230E03',
      accentRgb: '251, 146, 60',
      danger: '#F87171',
    },
    bgPattern: 'none',
    posterBg: 'linear-gradient(180deg, #2B1E4A 0%, #120E24 100%)',
  },
  {
    id: 'space-voyage',
    name: 'Du Hành Vũ Trụ',
    categories: ['hot', 'art', 'dark'],
    badge: 'MỚI',
    isLight: false,
    wallpaperUrl: './themes/space-voyage.jpg',
    overlayGradient:
      'linear-gradient(180deg, rgba(5, 11, 24, 0.32) 0%, rgba(5, 11, 24, 0.38) 55%, rgba(5, 11, 24, 0.7) 100%)',
    vars: {
      bgMain: '#060D1A',
      bgCard: '#101E33',
      bgInput: '#192C47',
      borderColor: 'rgba(125, 211, 252, 0.22)',
      textMain: '#F1F5F9',
      textMuted: '#B4CCE6',
      accent: '#38BDF8',
      accentHover: '#0EA5E9',
      accentText: '#051524',
      accentRgb: '56, 189, 248',
      danger: '#F87171',
    },
    bgPattern: 'none',
    posterBg: 'linear-gradient(180deg, #050912 0%, #102A4A 100%)',
  },
  {
    id: 'sakura-moon',
    name: 'Trăng Anh Đào',
    categories: ['hot', 'art', 'dark'],
    badge: 'HOT',
    isLight: false,
    wallpaperUrl: './themes/sakura-moon.jpg',
    overlayGradient:
      'linear-gradient(180deg, rgba(20, 12, 32, 0.32) 0%, rgba(20, 12, 32, 0.4) 55%, rgba(20, 12, 32, 0.72) 100%)',
    vars: {
      bgMain: '#160E24',
      bgCard: '#241838',
      bgInput: '#32224C',
      borderColor: 'rgba(244, 114, 182, 0.26)',
      textMain: '#FDF2F8',
      textMuted: '#D8B4D2',
      accent: '#F472B6',
      accentHover: '#EC4899',
      accentText: '#260818',
      accentRgb: '244, 114, 182',
      danger: '#FB7185',
    },
    bgPattern: 'none',
    posterBg: 'linear-gradient(180deg, #211236 0%, #120B1C 100%)',
  },
  {
    id: 'lofi-window',
    name: 'Phòng Mưa Lo-fi',
    categories: ['hot', 'art', 'dark'],
    badge: 'MỚI',
    isLight: false,
    wallpaperUrl: './themes/lofi-window.jpg',
    overlayGradient:
      'linear-gradient(180deg, rgba(12, 13, 26, 0.32) 0%, rgba(12, 13, 26, 0.42) 55%, rgba(12, 13, 26, 0.75) 100%)',
    vars: {
      bgMain: '#111221',
      bgCard: '#1C1D33',
      bgInput: '#282945',
      borderColor: 'rgba(251, 191, 36, 0.25)',
      textMain: '#FEF9EC',
      textMuted: '#C5C2D6',
      accent: '#FBBF24',
      accentHover: '#F59E0B',
      accentText: '#1F1604',
      accentRgb: '251, 191, 36',
      danger: '#F87171',
    },
    bgPattern: 'none',
    posterBg: 'linear-gradient(180deg, #1E1E38 0%, #0E0F1C 100%)',
  },
  {
    id: 'synthwave-drive',
    name: 'Hoàng Hôn 80s',
    categories: ['hot', 'art', 'dark'],
    badge: 'HOT',
    isLight: false,
    wallpaperUrl: './themes/synthwave-drive.jpg',
    overlayGradient:
      'linear-gradient(180deg, rgba(14, 8, 28, 0.32) 0%, rgba(14, 8, 28, 0.42) 55%, rgba(14, 8, 28, 0.74) 100%)',
    vars: {
      bgMain: '#110924',
      bgCard: '#1E123B',
      bgInput: '#2C1B52',
      borderColor: 'rgba(232, 121, 249, 0.28)',
      textMain: '#FDF4FF',
      textMuted: '#D0B4E0',
      accent: '#E879F9',
      accentHover: '#D946EF',
      accentText: '#210729',
      accentRgb: '232, 121, 249',
      danger: '#FB7185',
    },
    bgPattern: 'none',
    posterBg: 'linear-gradient(180deg, #27124A 0%, #0D071C 100%)',
  },
  {
    id: 'neon-street',
    name: 'Phố Đêm Neon',
    categories: ['art', 'dark'],
    badge: 'MỚI',
    isLight: false,
    wallpaperUrl: './themes/neon-street.jpg',
    overlayGradient:
      'linear-gradient(180deg, rgba(10, 10, 26, 0.38) 0%, rgba(10, 10, 26, 0.45) 55%, rgba(10, 10, 26, 0.76) 100%)',
    vars: {
      bgMain: '#0C0B1C',
      bgCard: '#171630',
      bgInput: '#232145',
      borderColor: 'rgba(34, 211, 238, 0.25)',
      textMain: '#F1F5F9',
      textMuted: '#A5B4CE',
      accent: '#22D3EE',
      accentHover: '#06B6D4',
      accentText: '#061B22',
      accentRgb: '34, 211, 238',
      danger: '#FB7185',
    },
    bgPattern: 'none',
    posterBg: 'linear-gradient(180deg, #161033 0%, #090814 100%)',
  },
  {
    id: 'aurora-lake',
    name: 'Cực Quang Đêm',
    categories: ['art', 'dark'],
    badge: 'HOT',
    isLight: false,
    wallpaperUrl: './themes/aurora-lake.jpg',
    overlayGradient:
      'linear-gradient(180deg, rgba(6, 20, 18, 0.3) 0%, rgba(6, 20, 18, 0.4) 55%, rgba(6, 20, 18, 0.72) 100%)',
    vars: {
      bgMain: '#071714',
      bgCard: '#102924',
      bgInput: '#183A33',
      borderColor: 'rgba(52, 211, 153, 0.25)',
      textMain: '#ECFDF5',
      textMuted: '#9AC7BA',
      accent: '#34D399',
      accentHover: '#10B981',
      accentText: '#042219',
      accentRgb: '52, 211, 153',
      danger: '#F87171',
    },
    bgPattern: 'none',
    posterBg: 'linear-gradient(180deg, #0D2E27 0%, #06120F 100%)',
  },
  {
    id: 'ink-mountain',
    name: 'Thủy Mặc Giang Nam',
    categories: ['hot', 'art', 'light'],
    badge: 'MỚI',
    isLight: true,
    wallpaperUrl: './themes/ink-mountain.jpg',
    overlayGradient:
      'linear-gradient(180deg, rgba(247, 244, 236, 0.22) 0%, rgba(247, 244, 236, 0.38) 55%, rgba(240, 235, 224, 0.65) 100%)',
    vars: {
      bgMain: '#F2EEE6',
      bgCard: '#FAF8F3',
      bgInput: '#EAE4D8',
      borderColor: 'rgba(71, 85, 105, 0.22)',
      textMain: '#1E242B',
      textMuted: '#58626E',
      accent: '#334155',
      accentHover: '#1E293B',
      accentText: '#F8FAFC',
      accentRgb: '51, 65, 85',
      danger: '#DC2626',
    },
    bgPattern: 'none',
    posterBg: 'linear-gradient(180deg, #F5F1E8 0%, #E3DDD0 100%)',
  },
  {
    id: 'lavender-meadow',
    name: 'Đồng Oải Hương',
    categories: ['hot', 'art', 'light'],
    badge: 'MỚI',
    isLight: true,
    wallpaperUrl: './themes/lavender-meadow.jpg',
    overlayGradient:
      'linear-gradient(180deg, rgba(248, 245, 255, 0.2) 0%, rgba(248, 245, 255, 0.38) 55%, rgba(237, 233, 254, 0.66) 100%)',
    vars: {
      bgMain: '#EFEAFC',
      bgCard: '#FAF8FF',
      bgInput: '#E7E0FA',
      borderColor: 'rgba(124, 58, 237, 0.2)',
      textMain: '#20153A',
      textMuted: '#604E85',
      accent: '#7C3AED',
      accentHover: '#6D28D9',
      accentText: '#F8FAFC',
      accentRgb: '124, 58, 237',
      danger: '#DC2626',
    },
    bgPattern: 'none',
    posterBg: 'linear-gradient(180deg, #F3EEFF 0%, #DFD4FA 100%)',
  },
  {
    id: 'summer-clouds',
    name: 'Mây Trời Mùa Hạ',
    categories: ['art', 'light'],
    badge: 'MỚI',
    isLight: true,
    wallpaperUrl: './themes/summer-clouds.jpg',
    overlayGradient:
      'linear-gradient(180deg, rgba(240, 249, 255, 0.25) 0%, rgba(240, 249, 255, 0.42) 55%, rgba(224, 242, 254, 0.68) 100%)',
    vars: {
      bgMain: '#DDF2FD',
      bgCard: '#F4FAFF',
      bgInput: '#E6F5FE',
      borderColor: 'rgba(14, 116, 174, 0.22)',
      textMain: '#0C2438',
      textMuted: '#3E627D',
      accent: '#0284C7',
      accentHover: '#0369A1',
      accentText: '#F8FAFC',
      accentRgb: '2, 132, 199',
      danger: '#DC2626',
    },
    bgPattern: 'none',
    posterBg: 'linear-gradient(180deg, #C7ECFC 0%, #E8F8FF 100%)',
  },

  // === BỘ TRANH NGHỆ THUẬT VECTOR MINH HỌA ===
  {
    id: 'lantern-river',
    name: 'Đêm Đèn Lồng',
    categories: ['art', 'dark'],
    badge: 'HOT',
    isLight: false,
    vars: {
      bgMain: '#120D1B',
      bgCard: '#21182E',
      bgInput: '#2F2242',
      borderColor: 'rgba(245, 158, 11, 0.28)',
      textMain: '#FEF9EE',
      textMuted: '#D6BE9B',
      accent: '#F59E0B',
      accentHover: '#D97706',
      accentText: '#1F1403',
      accentRgb: '245, 158, 11',
      danger: '#F87171',
    },
    bgPattern: 'none',
    posterBg: 'linear-gradient(180deg, #0D1029 0%, #241630 58%, #150E1E 100%)',
  },
  {
    id: 'desert-dusk',
    name: 'Sa Mạc Hoàng Hôn',
    categories: ['art', 'dark'],
    badge: 'MỚI',
    isLight: false,
    vars: {
      bgMain: '#1D1116',
      bgCard: '#2E1B22',
      bgInput: '#3E252E',
      borderColor: 'rgba(249, 115, 22, 0.26)',
      textMain: '#FFF5EB',
      textMuted: '#D9B1A3',
      accent: '#F97316',
      accentHover: '#EA580C',
      accentText: '#220C03',
      accentRgb: '249, 115, 22',
      danger: '#FB7185',
    },
    bgPattern: 'none',
    posterBg: 'linear-gradient(180deg, #2D1836 0%, #7C2D12 56%, #291214 100%)',
  },
  {
    id: 'bamboo-mist',
    name: 'Rừng Trúc Sương Mai',
    categories: ['art', 'light'],
    badge: 'MỚI',
    isLight: true,
    vars: {
      bgMain: '#E3F3EC',
      bgCard: '#F4FBF8',
      bgInput: '#D7EDE3',
      borderColor: 'rgba(5, 150, 105, 0.22)',
      textMain: '#0D261F',
      textMuted: '#3E6B5C',
      accent: '#059669',
      accentHover: '#047857',
      accentText: '#F8FAFC',
      accentRgb: '5, 150, 105',
      danger: '#DC2626',
    },
    bgPattern: 'none',
    posterBg: 'linear-gradient(180deg, #ECFDF5 0%, #CBEBE0 100%)',
  },

  // === BỘ TỐI GIẢN & ĐỒ HỌA HIỆN ĐẠI ===
  {
    id: 'smoke-dark',
    name: 'Trắng Khói',
    categories: ['dark', 'minimal'],
    isLight: false,
    vars: {
      bgMain: '#181C23',
      bgCard: '#222832',
      bgInput: '#2B3340',
      borderColor: '#384354',
      textMain: '#F1F5F9',
      textMuted: '#94A3B8',
      accent: '#E2E8F0',
      accentHover: '#CBD5E1',
      accentText: '#0F172A',
      accentRgb: '226, 232, 240',
      danger: '#EF4444',
    },
    bgPattern: 'none',
    posterBg:
      'radial-gradient(circle at 30% 25%, rgba(226, 232, 240, 0.22) 0%, transparent 55%), linear-gradient(160deg, #252C38 0%, #181C23 65%, #12161C 100%)',
  },
  {
    id: 'midnight-blue',
    name: 'Xanh Kiêu Hãnh',
    categories: ['dark', 'minimal'],
    isLight: false,
    vars: {
      bgMain: '#060D21',
      bgCard: '#0E1A38',
      bgInput: '#16254A',
      borderColor: '#243A6B',
      textMain: '#F1F5F9',
      textMuted: '#93AEDB',
      accent: '#60A5FA',
      accentHover: '#3B82F6',
      accentText: '#051026',
      accentRgb: '96, 165, 250',
      danger: '#F87171',
    },
    bgPattern: 'none',
    posterBg:
      'radial-gradient(130% 60% at 50% 10%, rgba(37, 99, 235, 0.45) 0%, transparent 55%), linear-gradient(180deg, #07112B 0%, #030712 100%)',
  },
  {
    id: 'cosmic-retro',
    name: 'Vũ Trụ Retro',
    categories: ['dark', 'minimal'],
    isLight: false,
    vars: {
      bgMain: '#120D1C',
      bgCard: '#1C152B',
      bgInput: '#271E3B',
      borderColor: '#3E315C',
      textMain: '#F5F3FF',
      textMuted: '#B3A4D1',
      accent: '#C084FC',
      accentHover: '#A855F7',
      accentText: '#1A0B2E',
      accentRgb: '192, 132, 252',
      danger: '#F87171',
    },
    bgPattern: 'none',
    posterBg:
      'radial-gradient(circle at 80% 22%, rgba(192, 132, 252, 0.35) 0%, transparent 40%), linear-gradient(135deg, #0D0914 0%, #241338 45%, #3B1845 72%, #110B1A 100%)',
  },
  {
    id: 'obsidian-gold',
    name: 'Đen Vàng Sang',
    categories: ['dark', 'minimal'],
    isLight: false,
    vars: {
      bgMain: '#131316',
      bgCard: '#1E1E24',
      bgInput: '#292931',
      borderColor: '#3C3C47',
      textMain: '#FAF7F0',
      textMuted: '#A1A1AA',
      accent: '#EAB308',
      accentHover: '#CA8A04',
      accentText: '#1A1403',
      accentRgb: '234, 179, 8',
      danger: '#EF4444',
    },
    bgPattern: 'none',
    posterBg:
      'radial-gradient(circle at 50% 22%, rgba(234, 179, 8, 0.32) 0%, transparent 52%), linear-gradient(165deg, #24221D 0%, #131316 70%, #0C0C0E 100%)',
  },
  {
    id: 'cream-vintage',
    name: 'Giấy Kem Cổ Điển',
    categories: ['light', 'minimal'],
    isLight: true,
    vars: {
      bgMain: '#F2ECE1',
      bgCard: '#FAF7F0',
      bgInput: '#EBE3D5',
      borderColor: '#DDD2BF',
      textMain: '#231C14',
      textMuted: '#6E604E',
      accent: '#C2410C',
      accentHover: '#9A3412',
      accentText: '#FFFDF8',
      accentRgb: '194, 65, 12',
      danger: '#DC2626',
    },
    bgPattern: 'none',
    posterBg:
      'radial-gradient(circle at 25% 20%, rgba(251, 146, 60, 0.25) 0%, transparent 50%), linear-gradient(160deg, #FBF8F1 0%, #EFE5D3 100%)',
  },
  {
    id: 'cloud-light',
    name: 'Xám Xi Măng',
    categories: ['light', 'minimal'],
    isLight: true,
    vars: {
      bgMain: '#E4E9F0',
      bgCard: '#F8FAFC',
      bgInput: '#EEF2F6',
      borderColor: '#CBD5E1',
      textMain: '#0F172A',
      textMuted: '#475569',
      accent: '#334155',
      accentHover: '#1E293B',
      accentText: '#F1F5F9',
      accentRgb: '51, 65, 85',
      danger: '#DC2626',
    },
    bgPattern: 'none',
    posterBg:
      'radial-gradient(circle at 30% 25%, rgba(255, 255, 255, 0.85) 0%, transparent 50%), linear-gradient(160deg, #F1F5F9 0%, #CBD5E1 100%)',
  },
];

export function getThemePresetById(id?: string): AppThemePreset {
  if (!id) return APP_THEMES.find((t) => t.id === DEFAULT_THEME_ID) || APP_THEMES[0];
  return APP_THEMES.find((t) => t.id === id) || APP_THEMES[0];
}

export function resolveActiveThemePreset(
  themeMode: 'dark' | 'light' | 'system',
  themeId?: string,
): AppThemePreset {
  if (themeId) {
    return getThemePresetById(themeId);
  }
  const prefersLight =
    typeof window !== 'undefined' &&
    window.matchMedia &&
    window.matchMedia('(prefers-color-scheme: light)').matches;
  const useLight = themeMode === 'light' || (themeMode === 'system' && prefersLight);
  return getThemePresetById(useLight ? 'cloud-light' : DEFAULT_THEME_ID);
}

export function applyThemePresetToDocument(preset: AppThemePreset): void {
  const root = document.documentElement;
  root.classList.toggle('theme-light', preset.isLight);
  root.style.setProperty('--bg-main', preset.vars.bgMain);
  root.style.setProperty('--bg-card', preset.vars.bgCard);
  root.style.setProperty('--bg-input', preset.vars.bgInput);
  root.style.setProperty('--border-color', preset.vars.borderColor);
  root.style.setProperty('--text-main', preset.vars.textMain);
  root.style.setProperty('--text-muted', preset.vars.textMuted);
  root.style.setProperty('--accent', preset.vars.accent);
  root.style.setProperty('--accent-hover', preset.vars.accentHover);
  root.style.setProperty('--accent-text', preset.vars.accentText);
  root.style.setProperty('--accent-rgb', preset.vars.accentRgb);
  root.style.setProperty('--danger', preset.vars.danger);
  root.style.setProperty('--bg-pattern', preset.bgPattern);
}
