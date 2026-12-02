import { Ink } from '../core/models';

/** Cor de cada tinta de Lorcana. */
export const INK_COLOR: Record<Ink, string> = {
  amber: '#E8A317', amethyst: '#7D3F8C', emerald: '#2E8B3E', ruby: '#C8102E', sapphire: '#0E7CC0', steel: '#8C96A3',
};

/**
 * Tema escuro por tinta: `accent` é a cor de destaque (botões, ícones, abas), clara para ler no fundo
 * azul-noite; `head` e `headDeep` são o topo das telas, escuros como um céu à noite com a cor da tinta.
 */
export const THEME_COLORS: Record<Ink, { accent: string; head: string; headDeep: string }> = {
  amber: { accent: '#F2B93B', head: '#3D2A06', headDeep: '#241903' },
  amethyst: { accent: '#B57EDC', head: '#2E1640', headDeep: '#1A0C26' },
  emerald: { accent: '#3FBF6B', head: '#0E3320', headDeep: '#071F13' },
  ruby: { accent: '#E5485F', head: '#3E0D1A', headDeep: '#24070F' },
  sapphire: { accent: '#4FA3E8', head: '#0D2A52', headDeep: '#071833' },
  steel: { accent: '#A7B1BF', head: '#232A36', headDeep: '#141922' },
};

export const INK_ICON: Record<Ink, string> = {
  amber: 'sunny', amethyst: 'diamond', emerald: 'leaf', ruby: 'flame', sapphire: 'water', steel: 'shield',
};

export const FIXED = {
  brand: '#141B45', ink: '#0B0F24', lens: '#2A8FE6', lcd: '#0A0E22', lcdText: '#F1D27A', lcdDim: '#9C8A55',
  gold: '#D4AF37', good: '#1C8A57', bad: '#C8332D', frameA: '#F8DC57', frameB: '#E4B11F',
};

export type Palette = { bg: string; surface: string; sunk: string; pocket: string; text: string; muted: string; line: string };

/** Sempre escuro: fundo azul-noite, cartões um pouco mais claros e texto cor de pergaminho. */
const NIGHT: Palette = { bg: '#0B0F24', surface: '#151B3A', sunk: '#1C2449', pocket: '#232C57', text: '#F4EFDF', muted: '#A9B0D0', line: '#2A3366' };

export function usePalette(): Palette {
  return NIGHT;
}
