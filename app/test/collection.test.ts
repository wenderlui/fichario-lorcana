import { describe, expect, it } from 'vitest';
import * as C from '../src/core/collection';
import { emptyData } from '../src/core/models';
import { appData } from '../src/core/normalize';
import { arielU, elsaEN, mk, stitch, sample, setFirst } from './helpers';

describe('coleção', () => {
  it('adicionar segue a coleção, tira dos desejos e guarda nas recentes', () => {
    let d = C.toggleWish(emptyData(), elsaEN, setFirst);
    expect(d.wishlist).toEqual(['1-207']);
    d = C.addCard(d, elsaEN, setFirst);
    expect(d.owned['1-207']).toMatchObject({ quantity: 1, variant: 'foil' });
    expect(d.wishlist).toEqual([]);
    expect(d.followedSets).toEqual(['1']);
    expect(d.recent[0]).toBe('1-207');
    d = C.addCard(d, elsaEN, setFirst);
    expect(d.owned['1-207'].quantity).toBe(2);
  });

  it('não altera os dados originais (Desfazer seguro)', () => {
    const before = sample();
    const copy = JSON.stringify(before);
    C.addCard(before, elsaEN, setFirst);
    C.removeCard(before, '1-1');
    expect(JSON.stringify(before)).toBe(copy);
  });

  it('totais e repetidas', () => {
    const d = sample();
    const t = C.totals(d);
    expect(t.copies).toBe(6);
    expect(t.unique).toBe(4);
    expect(t.valueUSD).toBeCloseTo(0.25 + 18 * 3.6 + 1.1 * 3 + 350 * 0.85, 2);
    expect(t.estimate).toBe(true);
    expect(C.duplicates(d).map((x) => [x.card.id, x.extra])).toEqual([['1-23', 2]]);
    expect(C.ownedInSet(d, '1')).toBe(3);
  });

  it('editar, remover e tirar repetida', () => {
    let d = C.removeOneDuplicate(sample(), '1-23');
    expect(d.owned['1-23'].quantity).toBe(2);
    expect(C.removeOneDuplicate(d, '1-1').owned['1-1'].quantity).toBe(1);
    const added = d.owned['11-125'].addedAt;
    d = C.updateCard(d, '11-125', { ...d.owned['11-125'], condition: 'DMG', grade: 'psa9' });
    expect(d.owned['11-125']).toMatchObject({ condition: 'DMG', grade: 'psa9', addedAt: added });
    d = C.updateCard(d, '11-125', { ...d.owned['11-125'], quantity: 0 });
    expect(d.owned['11-125']).toBeUndefined();
    expect(d.knownCards['11-125']).toBeUndefined();
  });

  it('remover coleção leva cartas, desejos e meta; esvaziar mantém a coleção', () => {
    const s = { ...sample(), goal: { set: '1', deadline: 'dezembro' } };
    const u = C.unfollow(s, '1');
    expect(u.followedSets).toEqual(['11']);
    expect(C.ownedInSet(u, '1')).toBe(0);
    expect(u.wishlist).toEqual([]);
    expect(u.goal).toBeNull();
    const e = C.clearSet(sample(), '1');
    expect(e.followedSets).toContain('1');
    expect(C.ownedInSet(e, '1')).toBe(0);
  });

  it('coleção personalizada: cria, reaproveita pelo nome e não tem preço', () => {
    let r = C.addCustomCard(emptyData(), { setName: 'Promos de evento', setCode: 'EVT', name: 'Stitch Carimbado', number: 'EVT01/??', type: 'sapphire' }, 'abc');
    expect(r.cardId).toBe('cabc-EVT01');
    expect(C.cardById(r.data, r.cardId)).toMatchObject({ verified: false, prices: null });
    expect(C.setById(r.data, 'cabc')?.custom).toBe(true);
    r = C.addCustomCard(r.data, { setName: 'promos de EVENTO', name: 'Stitch', number: 'EVT01', type: 'sapphire' }, 'zzz');
    expect(r.data.customSets.length).toBe(1);
    expect(r.cardId).toBe('cabc-EVT01b');
    expect(C.totals(r.data).valueUSD).toBe(0);
  });

  it('CSV protegido contra fórmulas', () => {
    const d = C.addCard(emptyData(), mk('s-1', 's', '1', '=HYPERLINK("x"), mal', {}, 2), { id: 's', name: 'Teste' });
    const csv = C.toCSV(d);
    expect(csv.startsWith('colecao,numero,carta')).toBe(true);
    expect(csv).toContain(`"'=HYPERLINK(""x""), mal"`);
    expect(csv).toContain(',2.00');
  });

  it('texto para mandar a um amigo', () => {
    const t = C.shareText(sample());
    expect(t).toContain('Quero:\n• Elsa - Spirit of Winter ⬢ (1 207)');
    expect(t).toContain('Stitch - Rock Star ● (1 23) ×2');
  });

  it('dados salvos voltam iguais e dados estranhos são descartados', () => {
    const d = sample();
    expect(appData(JSON.parse(JSON.stringify(d)))).toEqual(d);
    const weird = appData({
      owned: { '1-1': { quantity: 2 }, ghost: { quantity: 1 }, '1-23': { quantity: 0 } },
      knownCards: { '1-1': arielU, '1-23': stitch, x: { id: 'outro', setId: 's' } },
      layout: { home: ['wish', 'hack', 'value', 'wish'], theme: 'arco-iris', grid: 7 },
      settings: { usdToBRL: -3 }, futureField: true,
    });
    expect(Object.keys(weird.owned)).toEqual(['1-1']);
    expect(weird.owned['1-1']).toMatchObject({ quantity: 2, condition: 'NM', variant: 'normal' });
    expect(weird.knownCards.x).toBeUndefined();
    expect(weird.layout).toEqual({ home: ['wish', 'value'], theme: 'amethyst', grid: 3 });
    expect(weird.settings.usdToBRL).toBe(5.8);
    expect(appData(null)).toEqual(emptyData());
  });
});

describe('junção da nuvem com o aparelho (nuvem fora do ar)', () => {
  it('não perde cartas de nenhum dos dois lados', async () => {
    const { mergeData } = await import('../src/core/collection');
    const { emptyData } = await import('../src/core/models');
    const remote = emptyData();
    remote.owned = { a: { quantity: 1, condition: 'NM', variant: 'normal', grade: 'none', lang: 'EN' } } as any;
    remote.wishlist = ['b', 'c'];
    remote.followedSets = ['1'];
    const local = emptyData();
    local.owned = { b: { quantity: 2, condition: 'LP', variant: 'foil', grade: 'none', lang: 'EN' } } as any;
    local.followedSets = ['11'];
    local.layout = { ...local.layout, theme: 'sapphire' } as any;
    const m = mergeData(remote, local);
    expect(Object.keys(m.owned).sort()).toEqual(['a', 'b']);
    expect(m.wishlist).toEqual(['c']); // 'b' agora é carta que tem
    expect(m.followedSets.sort()).toEqual(['1', '11']);
    expect((m.layout as any).theme).toBe('sapphire');
  });
});
