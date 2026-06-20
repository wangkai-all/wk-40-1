export interface ThemeConfig {
  id: string;
  name: string;
  colors: {
    primary: string;
    secondary: string;
    accent: string;
    background: string;
    surface: string;
    text: string;
    textMuted: string;
    border: string;
  };
  fonts: {
    heading: string;
    body: string;
  };
  borderRadius: string;
  shadow: string;
}

export const DEFAULT_THEME: ThemeConfig = {
  id: 'light',
  name: '浅色主题',
  colors: {
    primary: '#3B82F6',
    secondary: '#10B981',
    accent: '#F59E0B',
    background: '#FFFFFF',
    surface: '#F9FAFB',
    text: '#111827',
    textMuted: '#6B7280',
    border: '#E5E7EB'
  },
  fonts: {
    heading: 'system-ui, -apple-system, sans-serif',
    body: 'system-ui, -apple-system, sans-serif'
  },
  borderRadius: '0.75rem',
  shadow: '0 4px 6px -1px rgba(0,0,0,0.1)'
};

export const THEMES: Record<string, ThemeConfig> = {
  light: DEFAULT_THEME,
  dark: {
    id: 'dark',
    name: '深色主题',
    colors: {
      primary: '#60A5FA',
      secondary: '#34D399',
      accent: '#FBBF24',
      background: '#111827',
      surface: '#1F2937',
      text: '#F9FAFB',
      textMuted: '#9CA3AF',
      border: '#374151'
    },
    fonts: {
      heading: 'system-ui, -apple-system, sans-serif',
      body: 'system-ui, -apple-system, sans-serif'
    },
    borderRadius: '0.75rem',
    shadow: '0 4px 6px -1px rgba(0,0,0,0.3)'
  },
  ocean: {
    id: 'ocean',
    name: '海洋蓝',
    colors: {
      primary: '#0EA5E9',
      secondary: '#06B6D4',
      accent: '#8B5CF6',
      background: '#F0F9FF',
      surface: '#FFFFFF',
      text: '#0C4A6E',
      textMuted: '#0369A1',
      border: '#BAE6FD'
    },
    fonts: {
      heading: 'system-ui, -apple-system, sans-serif',
      body: 'system-ui, -apple-system, sans-serif'
    },
    borderRadius: '0.75rem',
    shadow: '0 4px 6px -1px rgba(14,165,233,0.1)'
  },
  forest: {
    id: 'forest',
    name: '森林绿',
    colors: {
      primary: '#059669',
      secondary: '#10B981',
      accent: '#84CC16',
      background: '#F0FDF4',
      surface: '#FFFFFF',
      text: '#14532D',
      textMuted: '#166534',
      border: '#BBF7D0'
    },
    fonts: {
      heading: 'system-ui, -apple-system, sans-serif',
      body: 'system-ui, -apple-system, sans-serif'
    },
    borderRadius: '0.75rem',
    shadow: '0 4px 6px -1px rgba(5,150,105,0.1)'
  },
  sunset: {
    id: 'sunset',
    name: '日落橙',
    colors: {
      primary: '#EA580C',
      secondary: '#F97316',
      accent: '#EAB308',
      background: '#FFF7ED',
      surface: '#FFFFFF',
      text: '#7C2D12',
      textMuted: '#C2410C',
      border: '#FED7AA'
    },
    fonts: {
      heading: 'system-ui, -apple-system, sans-serif',
      body: 'system-ui, -apple-system, sans-serif'
    },
    borderRadius: '0.75rem',
    shadow: '0 4px 6px -1px rgba(234,88,12,0.1)'
  },
  purple: {
    id: 'purple',
    name: '典雅紫',
    colors: {
      primary: '#7C3AED',
      secondary: '#8B5CF6',
      accent: '#EC4899',
      background: '#FAF5FF',
      surface: '#FFFFFF',
      text: '#4C1D95',
      textMuted: '#6D28D9',
      border: '#E9D5FF'
    },
    fonts: {
      heading: 'system-ui, -apple-system, sans-serif',
      body: 'system-ui, -apple-system, sans-serif'
    },
    borderRadius: '0.75rem',
    shadow: '0 4px 6px -1px rgba(124,58,237,0.1)'
  }
};

export const getThemeById = (themeId: string | null | undefined): ThemeConfig => {
  if (!themeId) return DEFAULT_THEME;
  return THEMES[themeId] || DEFAULT_THEME;
};

export const mergeThemeWithCustom = (themeId: string, customConfig?: object | null): ThemeConfig => {
  const baseTheme = getThemeById(themeId);
  if (!customConfig) return baseTheme;
  return {
    ...baseTheme,
    ...customConfig,
    colors: {
      ...baseTheme.colors,
      ...(customConfig as any).colors
    }
  };
};

export const generateThemeCSS = (theme: ThemeConfig): string => {
  return `
    :root {
      --color-primary: ${theme.colors.primary};
      --color-secondary: ${theme.colors.secondary};
      --color-accent: ${theme.colors.accent};
      --color-background: ${theme.colors.background};
      --color-surface: ${theme.colors.surface};
      --color-text: ${theme.colors.text};
      --color-text-muted: ${theme.colors.textMuted};
      --color-border: ${theme.colors.border};
      --font-heading: ${theme.fonts.heading};
      --font-body: ${theme.fonts.body};
      --border-radius: ${theme.borderRadius};
      --shadow: ${theme.shadow};
    }
  `.trim();
};
