// Modelos do Fichário Lorcana. Tudo que é do usuário fica em `AppData`, salvo no aparelho e,
// com login, na tabela `fichario_state` do Supabase.

/** As seis tintas de Lorcana. Ficam no campo `type` da carta (o mesmo lugar do antigo tipo de energia). */
export const INKS = ['amber', 'amethyst', 'emerald', 'ruby', 'sapphire', 'steel'] as const;
export type Ink = (typeof INKS)[number];

export const INK_NAME: Record<Ink, string> = {
  amber: 'Âmbar', amethyst: 'Ametista', emerald: 'Esmeralda', ruby: 'Rubi', sapphire: 'Safira', steel: 'Aço',
};

/** Converte a tinta da Lorcast ("Amber", "Sapphire"...). Sem tinta conhecida, fica Aço (a cor mais neutra). */
export function inkFromApi(t?: string | null): Ink {
  const k = (t ?? '').toLowerCase().trim();
  return (INKS as readonly string[]).includes(k) ? (k as Ink) : 'steel';
}

export const RARITIES = ['C', 'U', 'R', 'SR', 'L', 'E', 'EN', 'I', 'P'] as const;
export type Rarity = (typeof RARITIES)[number];

export const RARITY_NAME: Record<Rarity, string> = {
  C: 'Comum', U: 'Incomum', R: 'Rara', SR: 'Super Rara', L: 'Lendária', E: 'Épica', EN: 'Encantada', I: 'Icônica', P: 'Promo',
};
export const RARITY_SYMBOL: Record<Rarity, string> = {
  C: '●', U: '◆', R: '▲', SR: '◆◆', L: '⬟', E: 'EP', EN: '⬢', I: 'IC', P: 'PR',
};
/** Raridades que só existem em foil. */
export const isFoil = (r: Rarity) => ['E', 'EN', 'I'].includes(r);

/** Converte a raridade da Lorcast ("Common", "Super_rare", "Enchanted"...). */
export function rarityFromApi(s?: string | null): Rarity {
  switch ((s ?? '').toLowerCase().replace(/[\s-]+/g, '_').trim()) {
    case 'common': return 'C';
    case 'uncommon': return 'U';
    case 'rare': return 'R';
    case 'super_rare': return 'SR';
    case 'legendary': return 'L';
    case 'epic': return 'E';
    case 'enchanted': return 'EN';
    case 'iconic': return 'I';
    case 'promo': return 'P';
    default: return 'R';
  }
}

export type Variant = 'normal' | 'foil';
export const VARIANTS: Variant[] = ['normal', 'foil'];
export const VARIANT_NAME: Record<Variant, string> = { normal: 'Normal', foil: 'Foil' };

/** Preços de referência do TCGplayer (US$), normal e foil, que a Lorcast repassa. */
export type Prices = {
  usd: Partial<Record<Variant, number>>;
  updatedAt?: string | null;
  /** Código do produto no TCGplayer (para o link abrir a carta exata). */
  tcgplayerId?: number;
};

export type Card = {
  id: string; // código da coleção + número (ex.: 1-207) ou de coleção personalizada (c…-EVT01)
  setId: string;
  number: string;
  name: string;
  /** Tinta da carta (nas de duas tintas, a primeira). */
  type: Ink;
  /** Só nas cartas de duas tintas: as duas. */
  inks?: Ink[];
  rarity: Rarity;
  /** Imagem da Lorcast (tamanho normal); `cardImage` troca pelo pequeno ou grande. */
  image?: string | null;
  prices?: Prices | null;
  /** false = carta criada pelo usuário a partir do scan, fora do catálogo. */
  verified: boolean;
  /** true = dados incompletos (sem tinta, raridade e preço ainda). */
  partial?: boolean;
};

export type CardSet = {
  id: string; // código da coleção na Lorcast (ex.: 1, 2, P1, D23)
  name: string;
  code?: string | null; // número ou sigla impressa na carta (ex.: 1)
  official?: number | null; // número depois da barra (ex.: 204)
  total?: number | null; // com as Encantadas e Icônicas
  year?: number | null;
  serie?: string | null;
  logo?: string | null;
  symbol?: string | null;
  custom?: boolean;
};

export const collectible = (s: CardSet) => s.total ?? s.official ?? null;

export const CONDITIONS = ['NM', 'LP', 'MP', 'HP', 'DMG'] as const;
export type Condition = (typeof CONDITIONS)[number];
export const CONDITION_NAME: Record<Condition, string> = {
  NM: 'Quase nova', LP: 'Pouco jogada', MP: 'Moderadamente jogada', HP: 'Muito jogada', DMG: 'Danificada',
};
export const CONDITION_MULT: Record<Condition, number> = { NM: 1, LP: 0.85, MP: 0.7, HP: 0.5, DMG: 0.3 };

export const GRADES = ['none', 'psa9', 'psa10', 'cgc95'] as const;
export type Grade = (typeof GRADES)[number];
export const GRADE_NAME: Record<Grade, string> = { none: 'Sem graduação', psa9: 'PSA 9', psa10: 'PSA 10', cgc95: 'CGC 9.5' };
export const GRADE_MULT: Record<Grade, number> = { none: 1, psa9: 1.8, psa10: 3.6, cgc95: 2.2 };

export const LANGS = ['EN', 'FR', 'DE', 'IT', 'JP', 'ZH'] as const;
export type Lang = (typeof LANGS)[number];
export const LANG_NAME: Record<Lang, string> = { EN: 'Inglês', FR: 'Francês', DE: 'Alemão', IT: 'Italiano', JP: 'Japonês', ZH: 'Chinês' };

export type OwnedCard = {
  quantity: number;
  condition: Condition;
  variant: Variant;
  grade: Grade;
  lang: Lang;
  addedAt?: string;
};

export type CustomSet = { id: string; name: string; code: string; cards: Card[] };

export type Settings = {
  showBRL: boolean;
  usdToBRL: number;
  priceAlerts: boolean;
  defaultCondition: Condition;
  defaultLang: Lang;
};

export type Profile = { trainerName: string; favoriteType: Ink };

export const HOME_BLOCKS = ['value', 'alerts', 'collections', 'wish', 'recent', 'goal', 'favorite'] as const;
export type HomeBlock = (typeof HOME_BLOCKS)[number];
export const BLOCK_NAME: Record<HomeBlock, string> = {
  value: 'Valor da coleção', alerts: 'Alertas de preço', collections: 'Minhas coleções', wish: 'Lista de desejos',
  recent: 'Últimas adicionadas', goal: 'Meta', favorite: 'Carta em destaque',
};
export const DEFAULT_HOME: HomeBlock[] = ['value', 'alerts', 'collections'];

export type Layout = { home: HomeBlock[]; theme: Ink; grid: 3 | 4 };

export type SmartFilter = {
  name?: string;
  type?: Ink;
  rarity?: Rarity[];
  minPrice?: number;
  maxPrice?: number;
  set?: string;
  owned?: 'have' | 'miss';
  lang?: Lang;
};
export type SmartAlbum = { name: string; filter: SmartFilter };
export type Goal = { set: string; deadline: string };
export type LayoutVersion = { at: string; layout: Layout; smart: SmartAlbum[]; goal: Goal | null; favorite: string | null; showBRL: boolean };

export type AppData = {
  version: number;
  followedSets: string[];
  owned: Record<string, OwnedCard>;
  wishlist: string[];
  settings: Settings;
  profile: Profile;
  layout: Layout;
  smart: SmartAlbum[];
  goal: Goal | null;
  favorite: string | null;
  customSets: CustomSet[];
  recent: string[];
  requests: string[];
  history: LayoutVersion[];
  /** Cópia das cartas e coleções que o usuário tem ou deseja, para abrir sem internet. */
  knownCards: Record<string, Card>;
  knownSets: Record<string, CardSet>;
};

export const DATA_VERSION = 1;

export function emptyData(): AppData {
  return {
    version: DATA_VERSION, followedSets: [], owned: {}, wishlist: [],
    settings: { showBRL: false, usdToBRL: 5.8, priceAlerts: true, defaultCondition: 'NM', defaultLang: 'EN' },
    profile: { trainerName: '', favoriteType: 'amethyst' },
    layout: { home: [...DEFAULT_HOME], theme: 'amethyst', grid: 3 },
    smart: [], goal: null, favorite: null, customSets: [], recent: [], requests: [], history: [],
    knownCards: {}, knownSets: {},
  };
}
