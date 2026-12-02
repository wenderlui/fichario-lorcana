// Catálogo de cartas: Lorcast (https://lorcast.com), base aberta de Disney Lorcana, grátis e sem chave.
// Preços: TCGplayer (US$), normal e foil. A mesma fonte do site (web/lib/lorcast.ts) e do bot (bot/src/cards.js).
import { Card, CardSet, Ink, inkFromApi, INKS, Rarity, rarityFromApi, Variant } from './models';

export const LORCAST = 'https://api.lorcast.com/v0';

export type Fetch = (url: string, init?: { signal?: AbortSignal }) => Promise<{ ok: boolean; status: number; json(): Promise<any> }>;

/** Imagem da carta em tamanho pequeno ou grande (a Lorcast guarda `small`, `normal` e `large`, em AVIF). */
export const cardImage = (url: string | null | undefined, size: 'low' | 'high' = 'low') =>
  url ? url.replace(/\/card\/digital\/(small|normal|large)\//, `/card/digital/${size === 'low' ? 'small' : 'large'}/`) : null;

/** Nosso id de carta: código da coleção + número (ex.: "1-207"). O número pode ter letra ("125f"). */
export const cardId = (setCode: string, number: string) => `${setCode}-${number}`;

/** Separa "1-207" em coleção e número. */
export function splitId(id: string): { set: string; number: string } | null {
  const i = id.lastIndexOf('-');
  return i > 0 && i < id.length - 1 ? { set: id.slice(0, i), number: id.slice(i + 1) } : null;
}

/** Nome completo da carta de Lorcana: "Elsa - Spirit of Winter". */
export const fullName = (raw: any) => [raw?.name, raw?.version].filter((s) => typeof s === 'string' && s.trim()).join(' - ');

/** A Lorcast manda preço como número ou texto ("934.63"). */
const price = (v: unknown): number | null => {
  const n = typeof v === 'string' ? Number(v) : v;
  return typeof n === 'number' && isFinite(n) && n > 0 ? n : null;
};

/** Raridades que contam no número depois da barra (Encantadas, Épicas e Icônicas vêm depois). */
const BASE_RARITIES: Rarity[] = ['C', 'U', 'R', 'SR', 'L'];

/** Converte `/sets` ou `/sets/{code}` da Lorcast. Contagem de cartas só vem quando passamos as cartas. */
export function mapSet(raw: any, cards?: Card[]): CardSet {
  let official: number | null = null;
  if (cards?.length) {
    const nums = cards.filter((c) => BASE_RARITIES.includes(c.rarity) && /^\d+$/.test(c.number)).map((c) => Number(c.number));
    official = nums.length ? Math.max(...nums) : null;
  }
  return {
    id: String(raw?.code ?? raw?.id),
    name: String(raw?.name ?? raw?.code ?? ''),
    code: raw?.code != null ? String(raw.code) : null,
    official,
    total: cards?.length ? cards.length : null,
    year: raw?.released_at ? Number(String(raw.released_at).slice(0, 4)) || null : null,
    serie: null,
    logo: null,
    symbol: null,
  };
}

/** Converte uma carta da Lorcast na nossa carta. */
export function mapCard(raw: any): Card {
  const setCode = String(raw.set?.code ?? '');
  const number = String(raw.collector_number ?? '');
  const usd: Partial<Record<Variant, number>> = {};
  const normal = price(raw.prices?.usd), foil = price(raw.prices?.usd_foil);
  if (normal != null) usd.normal = normal;
  if (foil != null) usd.foil = foil;
  const tcgplayerId = Number.isFinite(raw.tcgplayer_id) ? (raw.tcgplayer_id as number) : undefined;
  // Cartas de duas tintas vêm com `ink: null` e a lista em `inks`.
  const inkList = (Array.isArray(raw.inks) && raw.inks.length ? raw.inks : [raw.ink]).filter(Boolean)
    .map((i: string) => i.toLowerCase()).filter((i: string): i is Ink => (INKS as readonly string[]).includes(i));
  const rarity = rarityFromApi(raw.rarity);
  return {
    id: cardId(setCode, number),
    setId: setCode,
    number,
    name: fullName(raw),
    type: inkList[0] ?? inkFromApi(raw.ink),
    ...(inkList.length > 1 ? { inks: inkList } : {}),
    rarity,
    image: raw.image_uris?.digital?.normal ?? raw.image_uris?.digital?.large ?? null,
    prices: Object.keys(usd).length ? { usd, ...(tcgplayerId ? { tcgplayerId } : {}) } : null,
    verified: true,
  };
}

/** Separa "elsa 207/204" em nome + número (igual ao site). */
export function parseQuery(q: string): { name: string; number: string | null } {
  const tokens = q.trim().split(/\s+/);
  const last = tokens[tokens.length - 1] ?? '';
  const m = last.match(/^#?([a-z]{0,5}\d+[a-z]?)(?:\/\d+)?$/i);
  if (tokens.length > 1 && m) return { name: tokens.slice(0, -1).join(' '), number: m[1] };
  return { name: q.trim(), number: null };
}

const stripZeros = (s: string) => s.replace(/^0+(?=\d)/, '').toLowerCase();
const sortNumber = (n: string) => { const m = n.match(/^(\d+)(.*)$/); return m ? Number(m[1]) + (m[2] ? 0.5 : 0) : Infinity; };

/**
 * Texto da busca na Lorcast. Ela procura as palavras no nome e na versão ("elsa spirit of winter" acha a
 * "Elsa - Spirit of Winter"), mas entende filtros (set:1) e "-palavra" como "sem": tiramos isso do texto.
 */
export const searchQuery = (name: string) =>
  name.replace(/[":]/g, ' ').split(/\s+/).filter((w) => w && !w.startsWith('-')).join(' ');

export type Sleep = (ms: number) => Promise<void>;

export class LorcastClient {
  constructor(
    private fetchFn: Fetch = (u, i) => fetch(u, i as RequestInit) as any,
    private base = LORCAST,
    private sleep: Sleep = (ms) => new Promise((r) => setTimeout(r, ms)),
    private attempts = 3,
  ) {}

  /** GET com nova tentativa em falhas passageiras (rede, 429, 5xx). 404 vira null. */
  async get<T = any>(path: string): Promise<T | null> {
    let lastErr: unknown = null;
    for (let i = 0; i < this.attempts; i++) {
      try {
        const res = await this.fetchFn(this.base + path);
        if (res.ok) return (await res.json()) as T;
        if (res.status === 404) return null;
        lastErr = new Error(`Lorcast respondeu ${res.status}`);
        if (res.status !== 429 && res.status < 500) break;
      } catch (e) {
        lastErr = e;
      }
      if (i < this.attempts - 1) await this.sleep(500 * 2 ** i);
    }
    throw lastErr ?? new Error('Falha na Lorcast');
  }

  /** Uma carta pelo nosso id ("1-207"). A coleção vem só com nome e código. */
  async card(id: string): Promise<{ card: Card; set: CardSet } | null> {
    const p = splitId(id);
    if (!p) return null;
    const raw = await this.get(`/cards/${encodeURIComponent(p.set)}/${encodeURIComponent(p.number)}`);
    return raw ? { card: mapCard(raw), set: mapSet(raw.set ?? { code: p.set }) } : null;
  }

  async sets(): Promise<CardSet[]> {
    const raw = (await this.get<{ results?: any[] }>('/sets'))?.results ?? [];
    return raw.map((s) => mapSet(s)).reverse(); // a Lorcast lista das mais antigas para as mais novas
  }

  /** A coleção com todas as cartas (a Lorcast já manda tinta, raridade e preço de cada uma). */
  async set(id: string): Promise<{ set: CardSet; cards: Card[] } | null> {
    const [meta, rawCards] = await Promise.all([
      this.get(`/sets/${encodeURIComponent(id)}`),
      this.get<any[]>(`/sets/${encodeURIComponent(id)}/cards`),
    ]);
    if (!meta) return null;
    const cards = (rawCards ?? []).map(mapCard).sort((a, b) => sortNumber(a.number) - sortNumber(b.number) || a.number.localeCompare(b.number));
    return { set: mapSet(meta, cards), cards };
  }

  private async searchRaw(name: string): Promise<any[]> {
    const q = searchQuery(name);
    if (q.length < 2) return [];
    const r = await this.get<{ results?: any[] }>(`/cards/search?q=${encodeURIComponent(q)}`);
    return r?.results ?? [];
  }

  /** Busca por nome (e número, se tiver). As mais novas primeiro. */
  async search(q: string, limit = 12): Promise<{ card: Card; set: CardSet }[]> {
    const { name, number } = parseQuery(q);
    if (name.length < 2) return [];
    const list = await this.searchRaw(name);
    let candidates = list;
    if (number) {
      const exact = list.filter((c) => stripZeros(String(c.collector_number)) === stripZeros(number));
      if (exact.length) candidates = exact;
    }
    return [...candidates]
      .sort((a, b) => String(b.released_at ?? '').localeCompare(String(a.released_at ?? '')))
      .slice(0, limit)
      .map((c) => ({ card: mapCard(c), set: mapSet(c.set ?? {}) }));
  }

  /**
   * Acha a carta lida no scan: nome + número. Lorcana imprime o número da coleção na carta
   * ("207/204 · EN · 1"); com ele, vai direto na carta certa.
   */
  async find(name: string, number: string, official: number | null, setCode?: string | null): Promise<{ card: Card; set: CardSet } | null> {
    const n = stripZeros(number.split('/')[0] ?? '');
    if (setCode && n) {
      const direct = await this.card(cardId(setCode, n)).catch(() => null);
      if (direct) return direct;
    }
    if (!name.trim()) return null;
    // Busca pelo nome sem a versão: a leitura da versão na foto pode vir com uma palavra diferente.
    const list = await this.searchRaw(name.split(' - ')[0]);
    const hits = list.filter((c) => stripZeros(String(c.collector_number)) === n)
      .sort((a, b) => String(b.released_at ?? '').localeCompare(String(a.released_at ?? '')));
    // Sem o código da coleção, a versão (o subtítulo) ajuda a escolher entre as cartas de mesmo número.
    const wanted = name.toLowerCase();
    const pick = hits.find((c) => fullName(c).toLowerCase() === wanted) ?? hits[0];
    void official; // Lorcana não muda o total por coleção como Pokémon; o código da coleção resolve
    return pick ? { card: mapCard(pick), set: mapSet(pick.set ?? {}) } : null;
  }
}
