// Do que o Claude leu na foto até a carta no fichário.
import { AppData, Card, CardSet, INKS, Ink, RARITIES, Rarity } from './models';
import { Identification } from './claude';
import { cardById, setById, CustomDraft } from './collection';
import { fold, sanitizeCode } from './text';

export type ScanOutcome =
  | { kind: 'found'; card: Card; set: CardSet; isNewSet: boolean; confidence: number }
  | { kind: 'unknown'; draft: CustomDraft & { note: string } }
  | { kind: 'not_card' };

const num = (s: string) => s.split('/')[0].replace(/^0+(?=\d)/, '').toLowerCase();

export function draftFrom(id: Identification): CustomDraft & { note: string } {
  const setName = id.set_name.trim();
  let read = id.name || 'carta';
  if (id.number) read += ` nº ${id.number}${id.set_total ? '/' + id.set_total : ''}`;
  if (setName) read += ` · ${setName}`;
  else if (id.set_code) read += ` · coleção ${id.set_code}`;
  return {
    setName: setName.slice(0, 40) || 'Minhas cartas extras',
    setCode: sanitizeCode(setName.replace(/\s/g, ''), 3).toUpperCase(),
    name: id.name.slice(0, 30),
    number: sanitizeCode(id.number, 12),
    type: (INKS as readonly string[]).includes(id.type) ? (id.type as Ink) : 'steel',
    rarity: (RARITIES as readonly string[]).includes(id.rarity) ? (id.rarity as Rarity) : 'P',
    note: `A IA leu: ${read}. Esta carta não está no catálogo.`,
  };
}

/** Procura primeiro nas cartas que o app já conhece (sem internet), depois na Lorcast. */
export async function resolveScan(
  id: Identification, d: AppData,
  lookup: (name: string, number: string, official: number | null, setCode: string | null) => Promise<{ card: Card; set: CardSet } | null>,
): Promise<ScanOutcome> {
  if (!id.is_card || !id.name.trim()) return { kind: 'not_card' };
  const official = /^\d+$/.test(id.set_total.trim()) ? Number(id.set_total.trim()) : null;
  // Lorcana: o nome lido pode vir sem a versão ("Elsa" em vez de "Elsa - Spirit of Winter"); o código da coleção desempata.
  const sameName = (c: Card) => fold(c.name) === fold(id.name) || fold(c.name.split(' - ')[0]) === fold(id.name);
  const local = Object.values(d.knownCards).find((c) =>
    sameName(c) && num(c.number) === num(id.number) && (id.set_code ? c.setId.toLowerCase() === id.set_code.trim().toLowerCase() : official == null || setById(d, c.setId)?.official === official));
  if (local) {
    const set = setById(d, local.setId)!;
    return { kind: 'found', card: cardById(d, local.id)!, set, isNewSet: !d.followedSets.includes(set.id), confidence: id.confidence };
  }
  try {
    const hit = await lookup(id.name, id.number, official, id.set_code || null);
    if (hit) return { kind: 'found', card: hit.card, set: hit.set, isNewSet: !d.followedSets.includes(hit.set.id), confidence: id.confidence };
  } catch { /* sem internet: oferece a coleção personalizada */ }
  return { kind: 'unknown', draft: draftFrom(id) };
}
