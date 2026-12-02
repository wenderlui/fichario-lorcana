import { useColorScheme } from 'react-native';
import { Ink } from '../core/models';

/** Cor de cada tinta de Lorcana. */
export const INK_COLOR: Record<Ink, string> = {
  amber: '#E8A317', amethyst: '#7D3F8C', emerald: '#2E8B3E', ruby: '#C8102E', sapphire: '#0E7CC0', steel: '#8C96A3',
};

/** Cores do topo do app conforme a tinta escolhida como tema. */
export const THEME_COLORS: Record<Ink, [string, string]> = {
  amber: ['#C98A0A', '#8F6200'], amethyst: ['#7A3B8A', '#552764'], emerald: ['#2A8040', '#1C5C2D'],
  ruby: ['#C41E3A', '#8E1429'], sapphire: ['#1670B8', '#0F4F86'], steel: ['#5F6B78', '#414A55'],
};

export const INK_ICON: Record<Ink, string> = {
  amber: 'sunny', amethyst: 'diamond', emerald: 'leaf', ruby: 'flame', sapphire: 'water', steel: 'shield',
};

export const FIXED = {
  brand: '#1E2A5A', ink: '#16171C', lens: '#2A8FE6', lcd: '#0F2B25', lcdText: '#7DF0B6', lcdDim: '#3E8C6C',
  gold: '#C9921B', good: '#1C8A57', bad: '#C8332D', frameA: '#F8DC57', frameB: '#E4B11F',
};

export type Palette = { bg: string; surface: string; sunk: string; pocket: string; text: string; muted: string; line: string };

const LIGHT: Palette = { bg: '#F1F3F8', surface: '#FFFFFF', sunk: '#E6E9F1', pocket: '#D8DCE6', text: '#1A1C24', muted: '#5F6677', line: '#D7DBE5' };
const DARK: Palette = { bg: '#0F1218', surface: '#181C25', sunk: '#1F2430', pocket: '#262C3A', text: '#EEF0F5', muted: '#99A1B3', line: '#2A3040' };

export function usePalette(): Palette {
  return useColorScheme() === 'dark' ? DARK : LIGHT;
}
