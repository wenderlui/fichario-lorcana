import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { addCard, toggleWish } from '../src/core/collection';
import { AppData, Card, CardSet, emptyData } from '../src/core/models';

export const fixture = (name: string) => JSON.parse(readFileSync(join(__dirname, 'fixtures', name), 'utf8'));

export const setFirst: CardSet = { id: '1', name: 'The First Chapter', code: '1', official: 204, total: 216, year: 2023 };
export const setWinter: CardSet = { id: '11', name: 'Winterspell', code: '11', official: 204, total: 242, year: 2026 };

export const mk = (id: string, setId: string, number: string, name: string, o: Partial<Card> = {}, usd?: number, variant: 'normal' | 'foil' = 'normal'): Card => ({
  id, setId, number, name, type: 'amethyst', rarity: 'C', image: null, verified: true,
  prices: usd != null ? { usd: { [variant]: usd } } : null, ...o,
});

export const elsaEN = mk('1-207', '1', '207', 'Elsa - Spirit of Winter', { rarity: 'EN' }, 934.63, 'foil');
export const arielU = mk('1-1', '1', '1', 'Ariel - On Human Legs', { type: 'amber', rarity: 'U' }, 0.25);
export const arielSR = mk('1-2', '1', '2', 'Ariel - Spectacular Singer', { type: 'amber', rarity: 'SR' }, 18, 'foil');
export const elsaL = mk('11-125', '11', '125', 'Elsa - Concerned Sister', { type: 'ruby', rarity: 'L' }, 350, 'foil');
export const stitch = mk('1-23', '1', '23', 'Stitch - Rock Star', { type: 'sapphire' }, 1.1);
export const allCards = [elsaEN, arielU, arielSR, elsaL, stitch];

export function sample(): AppData {
  let d = emptyData();
  d = addCard(d, arielU, setFirst);
  d = addCard(d, arielSR, setFirst, { quantity: 1, condition: 'NM', variant: 'foil', grade: 'psa10', lang: 'FR' });
  d = addCard(d, stitch, setFirst, { quantity: 3 });
  d = addCard(d, elsaL, setWinter, { quantity: 1, condition: 'LP', variant: 'foil' });
  d = toggleWish(d, elsaEN, setFirst);
  return d;
}

/** fetch falso: responde em sequência e guarda as URLs pedidas. */
export function fakeFetch(responses: Array<[number, any]>) {
  const calls: string[] = [];
  const fn = async (url: string) => {
    calls.push(url);
    const [status, body] = responses.length ? responses.shift()! : [500, null];
    return { ok: status >= 200 && status < 300, status, json: async () => body };
  };
  return { fn, calls };
}
