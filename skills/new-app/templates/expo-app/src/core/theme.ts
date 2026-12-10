import { useColorScheme } from 'react-native';

/** Design tokens (contrast ratios are WCAG 2.x, measured against the background named). Screens use these, never raw colours or sizes, so light/dark and rebrands stay one edit. */
const palettes = {
  light: {
    background: '#FFFFFF',
    surface: '#F3F5F7',
    text: '#14181C',
    textMuted: '#4A5561', // 7.6:1 on background
    primary: '#1F4D78', // 8.8:1 with white text
    onPrimary: '#FFFFFF',
    danger: '#A3261B', // 7.4:1 on background
    border: '#C9D1D9',
  },
  dark: {
    background: '#101418',
    surface: '#1B2128',
    text: '#EEF1F4',
    textMuted: '#AAB4BE', // 8.8:1 on background
    primary: '#9CC3EA', // 10.0:1 with the dark text below
    onPrimary: '#101418',
    danger: '#FF9C92', // 9.2:1 on background
    border: '#38424C',
  },
} as const;

export type Palette = { readonly [K in keyof (typeof palettes)['light']]: string };

export const spacing = { xs: 4, sm: 8, md: 16, lg: 24, xl: 32 } as const;

/** Font sizes scale with the user's text-size setting (allowFontScaling stays on). */
export const fontSize = { body: 16, small: 14, title: 20, heading: 28 } as const;

/** Minimum touch target: 44 pt (Apple HIG) and 48 dp (Material); 48 satisfies both. */
export const minTouchTarget = 48;

export const radius = { sm: 6, md: 12 } as const;

/** The palette for the current system appearance. */
export function usePalette(): Palette {
  return useColorScheme() === 'dark' ? palettes.dark : palettes.light;
}
