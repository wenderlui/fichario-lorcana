import { describe, expect, it } from 'vitest';
import { cardImage, LorcastClient, mapCard, mapSet, parseQuery, searchQuery, splitId } from '../src/core/lorcast';
import { inkFromApi, rarityFromApi } from '../src/core/models';
import { conditionTable, explainValue, headlineUSD, storeLinks, valueOf } from '../src/core/pricing';
import { fold, money, numberLess } from '../src/core/text';
import { arielU, elsaEN, fakeFetch, fixture } from './helpers';

describe('Lorcast', () => {
  it('lê uma carta real da API (preço em texto, só foil)', () => {
    const c = mapCard(fixture('card-1-207.json'));
    expect(c).toMatchObject({ id: '1-207', setId: '1', number: '207', name: 'Elsa - Spirit of Winter', type: 'amethyst', rarity: 'EN', verified: true });
    expect(c.prices?.usd).toEqual({ foil: 934.63 });
    expect(c.prices?.tcgplayerId).toBe(510153);
    expect(c.inks).toBeUndefined();
    expect(cardImage(c.image, 'high')).toBe('https://cards.lorcast.io/card/digital/large/crd_cbc18e77d7ec4d50bf19650a9a559686.avif?1709690747');
    expect(cardImage(c.image, 'low')).toContain('/digital/small/');
  });

  it('carta de duas tintas guarda as duas', () => {
    const c = mapCard(fixture('card-8-5-duas-tintas.json'));
    expect(c).toMatchObject({ id: '8-5', type: 'amber', inks: ['amber', 'amethyst'], rarity: 'R' });
    expect(c.prices?.usd).toEqual({ normal: 0.17, foil: 0.46 });
  });

  it('item sem versão fica só com o nome', () => {
    const plasma = mapCard(fixture('set-1-cards.json')[2]);
    expect(plasma).toMatchObject({ id: '1-204', name: 'Plasma Blaster', type: 'steel', rarity: 'R' });
  });

  it('coleção: conta as cartas e acha o número depois da barra', async () => {
    const { fn, calls } = fakeFetch([[200, fixture('set-1.json')], [200, fixture('set-1-cards.json')]]);
    const r = await new LorcastClient(fn, undefined, async () => {}).set('1');
    expect(calls).toEqual(['https://api.lorcast.com/v0/sets/1', 'https://api.lorcast.com/v0/sets/1/cards']);
    expect(r!.set).toMatchObject({ id: '1', name: 'The First Chapter', code: '1', official: 204, total: 5, year: 2023 });
    expect(r!.cards.map((c) => c.number)).toEqual(['1', '2', '204', '205', '207']);
    expect(r!.cards.every((c) => !c.partial)).toBe(true);
  });

  it('lista de coleções: mais novas primeiro, id = código', async () => {
    const { fn } = fakeFetch([[200, fixture('sets.json')]]);
    const sets = await new LorcastClient(fn, undefined, async () => {}).sets();
    expect(sets[0]).toMatchObject({ id: '14', name: 'Hyperia City', year: 2026 });
    expect(sets.at(-1)).toMatchObject({ id: 'P1', name: 'Promo Set 1' });
    expect(mapSet({ code: 'D23', name: 'D23 Collection' })).toMatchObject({ id: 'D23', official: null, total: null });
  });

  it('busca: nome, número, mais novas primeiro, com repetição em erro 500', async () => {
    const { fn, calls } = fakeFetch([[500, null], [200, fixture('search-elsa.json')]]);
    const client = new LorcastClient(fn, undefined, async () => {});
    const r = await client.search('elsa 207/204', 5);
    expect(calls[1]).toBe('https://api.lorcast.com/v0/cards/search?q=elsa');
    expect(r.map((x) => x.card.id)).toEqual(['1-207']);
    expect(r[0].set).toMatchObject({ id: '1', name: 'The First Chapter' });
    const todas = await new LorcastClient(fakeFetch([[200, fixture('search-elsa.json')]]).fn).search('elsa');
    expect(todas.map((x) => x.card.id)).toEqual(['11-125', '10-45', '8-60', '1-207']);
  });

  it('scan: com o código da coleção vai direto na carta; sem ele, usa a versão', async () => {
    const a = fakeFetch([[200, fixture('card-1-207.json')]]);
    const hit = await new LorcastClient(a.fn, undefined, async () => {}).find('Elsa - Spirit of Winter', '207', 204, '1');
    expect(a.calls).toEqual(['https://api.lorcast.com/v0/cards/1/207']);
    expect(hit?.card.id).toBe('1-207');
    const b = fakeFetch([[200, fixture('search-elsa.json')]]);
    const hit2 = await new LorcastClient(b.fn, undefined, async () => {}).find('Elsa - Exploring the Unknown', '045', null, null);
    expect(b.calls[0]).toBe('https://api.lorcast.com/v0/cards/search?q=Elsa');
    expect(hit2?.card.id).toBe('10-45');
  });

  it('desiste depois das tentativas e não repete erro 400', async () => {
    const a = fakeFetch([[502, null], [502, null], [502, null]]);
    await expect(new LorcastClient(a.fn, undefined, async () => {}).get('/x')).rejects.toThrow('502');
    expect(a.calls.length).toBe(3);
    const b = fakeFetch([[400, null]]);
    await expect(new LorcastClient(b.fn, undefined, async () => {}).get('/x')).rejects.toThrow('400');
    expect(b.calls.length).toBe(1);
    const c = fakeFetch([[404, null]]);
    expect(await new LorcastClient(c.fn, undefined, async () => {}).card('1-999')).toBeNull();
    expect(await new LorcastClient(c.fn, undefined, async () => {}).card('sem-numero-')).toBeNull();
  });

  it('texto da busca: sem filtros nem "-palavra", traço da versão vira espaço', () => {
    expect(searchQuery('Elsa - Spirit of Winter')).toBe('Elsa Spirit of Winter');
    expect(searchQuery('stitch set:1 "x"')).toBe('stitch set 1 x');
    expect(searchQuery("Ursula's -Return")).toBe("Ursula's");
  });

  it('separa nome e número como o site; separa o id', () => {
    expect(parseQuery('elsa 207/204')).toEqual({ name: 'elsa', number: '207' });
    expect(parseQuery('stitch')).toEqual({ name: 'stitch', number: null });
    expect(parseQuery('mickey mouse #125f')).toEqual({ name: 'mickey mouse', number: '125f' });
    expect(splitId('D23-12')).toEqual({ set: 'D23', number: '12' });
    expect(splitId('semtraco')).toBeNull();
  });

  it('converte raridades e tintas da Lorcast', () => {
    expect(rarityFromApi('Common')).toBe('C');
    expect(rarityFromApi('Super_rare')).toBe('SR');
    expect(rarityFromApi('Legendary')).toBe('L');
    expect(rarityFromApi('Epic')).toBe('E');
    expect(rarityFromApi('Enchanted')).toBe('EN');
    expect(rarityFromApi('Iconic')).toBe('I');
    expect(rarityFromApi('Promo')).toBe('P');
    expect(rarityFromApi(undefined)).toBe('R');
    expect(inkFromApi('Sapphire')).toBe('sapphire');
    expect(inkFromApi(null)).toBe('steel');
  });
});

describe('preços', () => {
  it('formata dinheiro sem depender do aparelho', () => {
    expect(money.usd(1234.5)).toBe('US$ 1.234,50');
    expect(money.brl(1000000)).toBe('R$ 1.000.000,00');
    expect(money.usd(999.999)).toBe('US$ 1.000,00');
  });

  it('usa o preço real da variante e marca estimativas', () => {
    const c = { ...arielU, prices: { usd: { normal: 10, foil: 40 } } };
    expect(valueOf(c, { quantity: 1, condition: 'NM', variant: 'normal', grade: 'none', lang: 'EN' })).toEqual({ unitUSD: 10, estimate: false });
    expect(valueOf(c, { quantity: 1, condition: 'NM', variant: 'foil', grade: 'none', lang: 'EN' })).toEqual({ unitUSD: 40, estimate: false });
    const soNormal = { ...arielU, prices: { usd: { normal: 10 } } };
    expect(valueOf(soNormal, { quantity: 1, condition: 'NM', variant: 'foil', grade: 'none', lang: 'EN' })).toEqual({ unitUSD: 25, estimate: true });
    expect(valueOf(c, { quantity: 1, condition: 'LP', variant: 'normal', grade: 'none', lang: 'EN' })?.unitUSD).toBeCloseTo(8.5);
    expect(valueOf({ ...c, prices: null }, { quantity: 1, condition: 'NM', variant: 'normal', grade: 'none', lang: 'EN' })).toBeNull();
    expect(headlineUSD(c)).toBe(10);
    expect(headlineUSD(elsaEN)).toBe(934.63); // Encantada: só tem foil
    expect(conditionTable(c).map((r) => r.usd)).toEqual([10, 8.5, 7, 18, 36]);
  });

  it('só mostra as lojas do Brasil quando pedido', () => {
    expect(storeLinks(elsaEN, 'The First Chapter', false).map((s) => s.name)).toEqual(['TCGplayer', 'eBay', 'PriceCharting', 'Cardmarket']);
    const br = storeLinks(elsaEN, 'The First Chapter', true);
    expect(br.filter((s) => s.brazil).map((s) => s.name)).toEqual(['Mercado Livre']);
    expect(br[0].url).toContain('productLineName=lorcana-tcg');
    expect(br[3].url).toContain('/Lorcana/');
    // Com o total da coleção, as lojas buscam como os vendedores escrevem: 207/204
    const certo = storeLinks(elsaEN, 'The First Chapter', false, 204);
    expect(certo[1].url).toContain(encodeURIComponent('Elsa - Spirit of Winter 207/204 The First Chapter'));
  });

  it('link do TCGplayer abre a carta exata quando a Lorcast traz o código do produto', () => {
    const card = mapCard(fixture('card-1-207.json'));
    expect(storeLinks(card, 'The First Chapter', false, 204)[0].url).toBe('https://www.tcgplayer.com/product/510153');
  });

  it('explica o que mudou o preço', () => {
    const c = { ...arielU, prices: { usd: { normal: 10 } } };
    const base = { quantity: 1, condition: 'NM', variant: 'normal', grade: 'none', lang: 'EN' } as const;
    expect(explainValue(c, base)[0]).toMatch(/Preço do TCGplayer para Normal/);
    expect(explainValue(c, { ...base, variant: 'foil' })[0]).toMatch(/Sem preço próprio para Foil: usando o de Normal × 2,5/);
    expect(explainValue(c, { ...base, condition: 'LP' }).join(' ')).toMatch(/85%/);
    expect(explainValue(c, { ...base, grade: 'psa10' }).join(' ')).toMatch(/PSA 10.*3,6×/);
    expect(explainValue(c, base).join(' ')).toMatch(/idioma não muda/);
  });

  it('texto: acentos e números de carta', () => {
    expect(fold('Âmbar Aço')).toBe('ambar aco');
    expect(['10', '2', '125f', '1', '207', 'P1'].sort(numberLess)).toEqual(['1', '2', '10', '125f', '207', 'P1']);
  });
});
