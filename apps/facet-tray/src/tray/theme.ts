import type { ThemeColors } from '@x10/shared/ui';

export interface TrayPalette {
  isDark: boolean;
  trayBgOuter: string;
  trayBgInner: string;
  velvetWell: string;
  velvetWellHover: string;
  brassStroke: string;
  brassHighlight: string;
  brassDim: string;
  textPrimary: string;
  textMuted: string;
  stoneBrilliant: string;
  stoneClear: string;
  stoneSmoky: string;
  stoneFrosted: string;
  stoneRough: string;
  specular: string;
  warnAmber: string;
  okViolet: string;
  infoSky: string;
}

/**
 * Lapidary jeweller's tray palette for both dark (deep velvet & brushed brass)
 * and light (warm dove suede & antique brass). Accent = violet; zero red+green.
 */
export function buildTrayPalette(colors: ThemeColors): TrayPalette {
  const isDark = colors.dark;
  if (isDark) {
    return {
      isDark: true,
      trayBgOuter: '#0c0a14',
      trayBgInner: '#1a1528',
      velvetWell: '#141021',
      velvetWellHover: '#1d1730',
      brassStroke: '#c9a66b',
      brassHighlight: '#ebd19c',
      brassDim: '#6d5836',
      textPrimary: '#f1edf9',
      textMuted: '#a69cbc',
      stoneBrilliant: '#9f7aea',
      stoneClear: '#7c5cbf',
      stoneSmoky: '#59477d',
      stoneFrosted: '#6f6c80',
      stoneRough: '#85654e',
      specular: '#ffffff',
      warnAmber: '#eab308',
      okViolet: '#c4b5fd',
      infoSky: '#60a5fa',
    };
  }

  return {
    isDark: false,
    trayBgOuter: '#e8e4ef',
    trayBgInner: '#f6f3fa',
    velvetWell: '#ebe6f3',
    velvetWellHover: '#e1daf0',
    brassStroke: '#9a7b45',
    brassHighlight: '#c4a468',
    brassDim: '#b8a582',
    textPrimary: '#1e1630',
    textMuted: '#5b5073',
    stoneBrilliant: '#6e56cf',
    stoneClear: '#7c66dc',
    stoneSmoky: '#8f82b0',
    stoneFrosted: '#9e9ab0',
    stoneRough: '#b07b4a',
    specular: '#ffffff',
    warnAmber: '#c98216',
    okViolet: '#5b3ec4',
    infoSky: '#2563eb',
  };
}
