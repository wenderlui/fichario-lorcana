import { describe, expect, it } from 'vitest';
import { localParse } from '../src/core/localParser';
import * as P from '../src/core/personalization';
import { emptyData } from '../src/core/models';
import { allCards, elsaEN, sample } from './helpers';

const sets = new Set(['1', '11', '14']);
const parse = (text: string, d = sample()) =>
  P.validate(localParse(text, d, allCards).actions, d, (id) => allCards.some((c) => c.id === id), (id) => sets.has(id));

describe('leitura local dos pedidos', () => {
  it('entende os pedidos mais comuns', () => {
    expect(parse('Comece pela minha lista de desejos')).toEqual([{ op: 'set_home', blocks: ['wish', 'value', 'alerts', 'collections'] }]);
    expect(parse('Deixe o app com a cor da tinta Safira')).toEqual([{ op: 'set_theme', type: 'sapphire' }]);
    expect(parse('Fichário 4×4')).toEqual([{ op: 'set_grid', cols: 4 }]);
    expect(parse('Mostrar preços em reais')).toEqual([{ op: 'set_br', on: true }]);
    expect(parse('sem preços em reais')).toEqual([{ op: 'set_br', on: false }]);
    expect(parse('Esconda os alertas de preço')).toEqual([{ op: 'set_home', blocks: ['value', 'collections'] }]);
    expect(parse('tire o valor da coleção')).toEqual([{ op: 'set_home', blocks: ['alerts', 'collections'] }]);
    expect(parse('Quero completar a First Chapter até dezembro')).toEqual([{ op: 'set_goal', goal: { set: '1', deadline: 'dezembro' } }]);
    expect(parse('volte ao padrão')).toEqual([{ op: 'reset' }]);
    expect(parse('deixa tudo roxo')).toEqual([{ op: 'set_theme', type: 'amethyst' }]);
    expect(parse('Quero um modo de batalha')).toEqual([{ op: 'feature_request', text: 'Quero um modo de batalha' }]);
  });

  it('escolhe a carta certa para o destaque', () => {
    expect(parse('Coloque minha Ariel SR em destaque')).toEqual([{ op: 'set_favorite', card: '1-2' }]);
    expect(parse('coloque minha carta mais valiosa em destaque')).toEqual([{ op: 'set_favorite', card: '11-125' }]);
  });

  it('cria álbuns inteligentes', () => {
    const [a] = parse('Crie um álbum só com Elsa') as any;
    expect(a.album).toEqual({ name: 'Minhas cartas de Elsa', filter: { name: 'Elsa' } });
    const [e] = parse('álbum com as encantadas') as any;
    expect(e.album).toEqual({ name: 'Encantadas', filter: { rarity: ['EN'] } });
    const [b] = parse('álbum de cartas acima de 290 reais') as any;
    expect(b.album).toEqual({ name: 'Acima de R$ 290', filter: { minPrice: 50 } });
    const [c] = parse('crie um álbum com as cartas que faltam da Winterspell') as any;
    expect(c.album.filter).toEqual({ set: '11', owned: 'miss' });
  });
});

describe('ações', () => {
  it('descarta o que não existe ou é inválido', () => {
    const v = P.validate([
      { op: 'set_theme', type: 'arco-iris' }, { op: 'set_grid', cols: 7 }, { op: 'set_favorite', card: 'inventada' },
      { op: 'set_goal', set: 'nope' }, { op: 'rm -rf' }, { op: 'set_home', blocks: ['wish', 'hack', 'wish'] },
      { op: 'create_smart_album', name: '  Caras ', filter: { rarity: ['EN', 'XX'], minPrice: -5, set: 'nope', owned: 'talvez' } },
    ], emptyData(), () => false, () => false);
    expect(v).toEqual([{ op: 'set_home', blocks: ['wish'] }, { op: 'create_smart_album', album: { name: 'Caras', filter: { rarity: ['EN'] } } }]);
  });

  it('aplica, guarda versão, garante blocos e restaura', () => {
    let d = sample();
    const before = d.layout;
    d = P.apply(d, [{ op: 'set_theme', type: 'sapphire' }, { op: 'set_favorite', card: '1-207' }, { op: 'set_goal', goal: { set: '1', deadline: '' } }],
      (id) => (id === elsaEN.id ? elsaEN : null));
    expect(d.layout.theme).toBe('sapphire');
    expect(d.layout.home).toEqual(['value', 'favorite', 'goal', 'alerts', 'collections']);
    expect(d.history.length).toBe(1);
    expect(d.history[0].layout).toEqual(before);
    d = P.apply(d, [{ op: 'feature_request', text: 'modo batalha' }]);
    expect(d.history.length).toBe(1);
    expect(d.requests).toEqual(['modo batalha']);
    d = P.restore(d, 0);
    expect(d.layout).toEqual(before);
    expect(d.goal).toBeNull();
  });

  it('filtros dos álbuns inteligentes', () => {
    const d = sample();
    const pick = (f: any) => allCards.filter((c) => P.matches(f, c, d)).map((c) => c.id);
    expect(pick({ name: 'elsa' })).toEqual(['1-207', '11-125']);
    expect(pick({ type: 'amber' })).toEqual(['1-1', '1-2']);
    expect(pick({ minPrice: 50, owned: 'miss' })).toEqual(['1-207']);
    expect(pick({ lang: 'FR' })).toEqual(['1-2']);
    expect(P.describeFilter({ minPrice: 50, owned: 'miss' }, () => null)).toBe('acima de US$ 50,00, que faltam');
  });
});
