// Consulta de cartas de Disney Lorcana na Lorcast (gratuita, sem chave): https://lorcast.com
// Preços: TCGplayer (USD), normal e foil, quando a carta está listada.
// A mesma lógica do app (app/src/core/lorcast.ts) e do bot (bot/src/cards.js).

const BASE = 'https://api.lorcast.com/v0';

export type PriceVariant = { variant: string; market: number | null; low: number | null };

export type Card = {
  id: string; // código da coleção + número, ex.: 1-207 (o mesmo id do app)
  name: string; // nome + versão, ex.: Elsa - Spirit of Winter
  number: string;
  setName: string;
  setTotal: number | null;
  rarity: string | null;
  ink: string | null; // tinta em português (duas tintas: "Âmbar e Ametista")
  image: string | null; // URL pronta para <img> (AVIF)
  prices: PriceVariant[]; // TCGplayer, em USD
  priceUsd: number | null; // melhor preço de mercado para mostrar
};

const INK_NAME: Record<string, string> = {
  amber: 'Âmbar', amethyst: 'Ametista', emerald: 'Esmeralda', ruby: 'Rubi', sapphire: 'Safira', steel: 'Aço',
};

const RARITY_NAME: Record<string, string> = {
  common: 'Comum', uncommon: 'Incomum', rare: 'Rara', super_rare: 'Super Rara', legendary: 'Lendária',
  epic: 'Épica', enchanted: 'Encantada', iconic: 'Icônica', promo: 'Promo',
};

const stripZeros = (s: string) => s.replace(/^0+(?=\d)/, '').toLowerCase();
const num = (v: unknown): number | null => {
  const n = typeof v === 'string' ? Number(v) : v;
  return typeof n === 'number' && isFinite(n) && n > 0 ? n : null;
};

/** Separa "elsa 207/204" em nome + número. */
export function parseQuery(q: string): { name: string; number: string | null } {
  const tokens = q.trim().split(/\s+/);
  const last = tokens[tokens.length - 1] ?? '';
  const m = last.match(/^#?([a-z]{0,5}\d+[a-z]?)(?:\/\d+)?$/i);
  if (tokens.length > 1 && m) {
    return { name: tokens.slice(0, -1).join(' '), number: m[1] };
  }
  return { name: q.trim(), number: null };
}

async function getJson<T>(url: string): Promise<T | null> {
  const res = await fetch(url, { next: { revalidate: 3600 } });
  if (!res.ok) return null;
  return (await res.json()) as T;
}

/** Converte a carta da Lorcast no formato do site. */
export function mapCard(raw: any): Card {
  const normal = num(raw.prices?.usd);
  const foil = num(raw.prices?.usd_foil);
  const prices: PriceVariant[] = [];
  if (normal != null) prices.push({ variant: 'Normal', market: normal, low: null });
  if (foil != null) prices.push({ variant: 'Foil', market: foil, low: null });
  const inks: string[] = (Array.isArray(raw.inks) && raw.inks.length ? raw.inks : [raw.ink]).filter(Boolean);
  return {
    id: `${raw.set?.code ?? ''}-${raw.collector_number ?? ''}`,
    name: [raw.name, raw.version].filter(Boolean).join(' - '),
    number: String(raw.collector_number ?? ''),
    setName: raw.set?.name ?? '',
    setTotal: null, // a Lorcast não informa o total impresso da coleção
    rarity: raw.rarity ? RARITY_NAME[String(raw.rarity).toLowerCase()] ?? String(raw.rarity) : null,
    ink: inks.length ? inks.map((i) => INK_NAME[i.toLowerCase()] ?? i).join(' e ') : null,
    image: raw.image_uris?.digital?.large ?? raw.image_uris?.digital?.normal ?? null,
    prices,
    // Encantadas e Icônicas só têm foil; nas outras, o preço de referência é o da normal.
    priceUsd: normal ?? foil,
  };
}

export async function getCard(id: string): Promise<Card | null> {
  const i = id.lastIndexOf('-');
  if (i <= 0) return null;
  const raw = await getJson<any>(`${BASE}/cards/${encodeURIComponent(id.slice(0, i))}/${encodeURIComponent(id.slice(i + 1))}`);
  return raw ? mapCard(raw) : null;
}

/** Busca por nome (e número, se tiver). Retorna até `limit` cartas, mais novas primeiro. */
export async function searchCards(q: string, limit = 12): Promise<Card[]> {
  const { name, number } = parseQuery(q);
  if (name.length < 2) return [];

  // A Lorcast procura as palavras no nome e na versão; filtros (set:1) e "-palavra" saem do texto.
  const texto = name.replace(/[":]/g, ' ').split(/\s+/).filter((w) => w && !w.startsWith('-')).join(' ');
  if (texto.length < 2) return [];
  const r = await getJson<{ results?: any[] }>(`${BASE}/cards/search?q=${encodeURIComponent(texto)}`);
  const list = r?.results ?? [];
  if (!list.length) return [];

  let candidates = list;
  if (number) {
    const exact = list.filter((c) => stripZeros(String(c.collector_number)) === stripZeros(number));
    if (exact.length) candidates = exact;
  }
  return [...candidates]
    .sort((a, b) => String(b.released_at ?? '').localeCompare(String(a.released_at ?? '')))
    .slice(0, limit)
    .map(mapCard);
}

export const formatUsd = (n: number | null) =>
  n == null ? '—' : n.toLocaleString('en-US', { style: 'currency', currency: 'USD' });
