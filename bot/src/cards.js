// Consulta de cartas de Disney Lorcana na Lorcast (gratuita, sem chave): https://lorcast.com
// A mesma lógica do app (app/src/core/lorcast.ts) e do site (web/lib/lorcast.ts).
const { ServicoFora } = require('./seguranca');
const BASE = 'https://api.lorcast.com/v0';

const INK_NAME = { amber: 'Âmbar', amethyst: 'Ametista', emerald: 'Esmeralda', ruby: 'Rubi', sapphire: 'Safira', steel: 'Aço' };
const RARITY_NAME = {
  common: 'Comum', uncommon: 'Incomum', rare: 'Rara', super_rare: 'Super Rara', legendary: 'Lendária',
  epic: 'Épica', enchanted: 'Encantada', iconic: 'Icônica', promo: 'Promo',
};

const stripZeros = (s) => String(s).replace(/^0+(?=\d)/, '').toLowerCase();
const num = (v) => {
  const n = typeof v === 'string' ? Number(v) : v;
  return typeof n === 'number' && Number.isFinite(n) && n > 0 ? n : null;
};

/** "elsa 207/204" → { name: "elsa", number: "207", total: "204" } */
function parseQuery(q) {
  const tokens = q.trim().split(/\s+/);
  const last = tokens[tokens.length - 1] || '';
  const m = last.match(/^#?([a-z]{0,5}\d+[a-z]?)(?:\/(\d+))?$/i);
  if (tokens.length > 1 && m) return { name: tokens.slice(0, -1).join(' '), number: m[1], total: m[2] || null };
  return { name: q.trim(), number: null, total: null };
}

/**
 * Busca JSON na Lorcast. 404 = não existe (null). Rede fora, demora ou erro 5xx: tenta mais uma vez
 * e, se falhar de novo, lança ServicoFora (o bot avisa "a Lorcast não respondeu", não "não achei").
 */
// Cache curto: a mesma carta pedida várias vezes responde na hora e alivia a Lorcast.
const CACHE_MS = 10 * 60 * 1000;
const CACHE_MAX = 500;
const cache = new Map(); // url -> { em, valor }

async function getJson(url, tentativas = 2) {
  const hit = cache.get(url);
  if (hit && Date.now() - hit.em < CACHE_MS) return hit.valor;
  const valor = await getJsonSemCache(url, tentativas);
  cache.set(url, { em: Date.now(), valor });
  if (cache.size > CACHE_MAX) cache.delete(cache.keys().next().value);
  return valor;
}

async function getJsonSemCache(url, tentativas) {
  let ultimo;
  for (let i = 0; i < tentativas; i++) {
    try {
      const res = await fetch(url, { signal: AbortSignal.timeout(12000) });
      if (res.status === 404) return null;
      if (res.ok) return await res.json();
      ultimo = new Error(`HTTP ${res.status}`);
      if (res.status < 500 && res.status !== 429) break;
    } catch (err) {
      ultimo = err;
    }
    if (i < tentativas - 1) await new Promise((r) => setTimeout(r, 800));
  }
  throw new ServicoFora('Lorcast', ultimo);
}

/** Converte a carta da Lorcast no formato do bot. */
function mapCard(raw) {
  const normal = num(raw.prices && raw.prices.usd);
  const foil = num(raw.prices && raw.prices.usd_foil);
  const prices = [];
  if (normal != null) prices.push({ variant: 'Normal', market: normal, low: null });
  if (foil != null) prices.push({ variant: 'Foil', market: foil, low: null });
  const inks = (Array.isArray(raw.inks) && raw.inks.length ? raw.inks : [raw.ink]).filter(Boolean);
  const set = raw.set || {};
  const img = raw.image_uris && raw.image_uris.digital;
  return {
    id: `${set.code || ''}-${raw.collector_number || ''}`,
    name: [raw.name, raw.version].filter(Boolean).join(' - '),
    number: String(raw.collector_number || ''),
    setName: set.name || '',
    setCode: set.code || null,
    setTotal: null, // a Lorcast não informa o total impresso
    rarity: raw.rarity ? RARITY_NAME[String(raw.rarity).toLowerCase()] || raw.rarity : null,
    ink: inks.length ? inks.map((i) => INK_NAME[String(i).toLowerCase()] || i).join(' e ') : null,
    image: (img && (img.large || img.normal)) || null, // AVIF: o WhatsApp não mostra, veja imagemJpeg()
    releasedAt: raw.released_at || '',
    prices,
    // Encantadas e Icônicas só têm foil; nas outras, o preço de referência é o da normal.
    priceUsd: normal != null ? normal : foil,
  };
}

/** Uma carta pelo id "coleção-número" (ex.: "1-207"). */
async function getCard(id) {
  const i = String(id).lastIndexOf('-');
  if (i <= 0) return null;
  const raw = await getJson(`${BASE}/cards/${encodeURIComponent(id.slice(0, i))}/${encodeURIComponent(id.slice(i + 1))}`);
  return raw ? mapCard(raw) : null;
}

/** Busca por nome (+ número e código da coleção, se tiver). Mais novas primeiro. */
async function searchCards(q, { limit = 6, set = null } = {}) {
  const parsed = parseQuery(q);
  if (parsed.name.length < 2) return [];

  // Com o código da coleção e o número (lidos na foto), vai direto na carta.
  if (set && parsed.number) {
    const direto = await getCard(`${set}-${stripZeros(parsed.number)}`).catch(() => null);
    if (direto) return [direto];
  }

  // A Lorcast procura as palavras no nome e na versão; filtros (set:1) e "-palavra" saem do texto.
  const texto = parsed.name.replace(/[":]/g, ' ').split(/\s+/).filter((w) => w && !w.startsWith('-')).join(' ');
  if (texto.length < 2) return [];
  const r = await getJson(`${BASE}/cards/search?q=${encodeURIComponent(texto)}`);
  const list = (r && Array.isArray(r.results) && r.results) || [];
  if (!list.length) return [];

  let candidates = list;
  if (parsed.number) {
    const exact = list.filter((c) => stripZeros(c.collector_number) === stripZeros(parsed.number));
    if (exact.length) candidates = exact;
  }
  // Prioriza o nome exato (sem a versão ou com ela) e as cartas mais recentes.
  const lower = parsed.name.toLowerCase();
  const exato = (c) => Number(String(c.name).toLowerCase() === lower || [c.name, c.version].filter(Boolean).join(' - ').toLowerCase() === lower);
  return [...candidates]
    .sort((a, b) => exato(b) - exato(a) || String(b.released_at || '').localeCompare(String(a.released_at || '')))
    .slice(0, limit)
    .map(mapCard);
}

/**
 * As imagens da Lorcast são AVIF, que o WhatsApp não mostra. Converte para JPEG com o `sharp`
 * (dependência opcional). Sem o sharp, ou se a imagem não baixar, devolve null e o bot manda só o texto.
 */
async function imagemJpeg(url) {
  let sharp;
  try { sharp = require('sharp'); } catch { return null; }
  try {
    const res = await fetch(url, { signal: AbortSignal.timeout(12000) });
    if (!res.ok) return null;
    const avif = Buffer.from(await res.arrayBuffer());
    return await sharp(avif).jpeg({ quality: 85 }).toBuffer();
  } catch (err) {
    console.error('Não deu para converter a imagem da carta:', err.message);
    return null;
  }
}

const usd = (n) => (n == null ? '—' : `$${n.toFixed(2)}`);

/** Texto bonito para o WhatsApp */
function cardCaption(c) {
  const lines = [
    `*${c.name}*`,
    `${c.setName} · #${c.number}${c.setTotal ? `/${c.setTotal}` : ''}`,
  ];
  if (c.ink) lines.push(`Tinta: ${c.ink}`);
  if (c.rarity) lines.push(`Raridade: ${c.rarity}`);
  if (c.prices.length) {
    lines.push('', '💵 *TCGplayer (mercado)*');
    c.prices.forEach((p) => lines.push(`• ${p.variant}: ${usd(p.market)}`));
  } else {
    lines.push('', '💵 Sem preço no TCGplayer');
  }
  return lines.join('\n');
}

module.exports = { searchCards, getCard, parseQuery, cardCaption, usd, mapCard, imagemJpeg, _limparCache: () => cache.clear() };
