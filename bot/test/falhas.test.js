// O bot com a Lorcast fora do ar, com o banco dando erro e com comando errado: sempre responde algo útil.
const test = require('node:test');
const assert = require('node:assert');
const seg = require('../src/seguranca');

const realFetch = global.fetch;
test.afterEach(() => { global.fetch = realFetch; require('../src/cards')._limparCache(); });

test('Lorcast fora: tenta de novo e depois avisa que a base não respondeu', async () => {
  let chamadas = 0;
  global.fetch = async () => { chamadas++; throw new Error('getaddrinfo ENOTFOUND'); };
  const { searchCards } = require('../src/cards');
  await assert.rejects(searchCards('stitch 23'), (err) => err instanceof seg.ServicoFora && err.servico === 'Lorcast');
  assert.strictEqual(chamadas, 2);
});

test('Lorcast com erro 500 na primeira vez e certo na segunda: funciona', async () => {
  let chamadas = 0;
  global.fetch = async (url) => {
    chamadas++;
    if (chamadas === 1) return new Response('erro', { status: 500 });
    assert.ok(url.startsWith('https://api.lorcast.com/v0/cards/search?q='));
    return Response.json({ results: [{ name: 'Stitch', version: 'Rock Star', collector_number: '23', ink: 'Amber', rarity: 'Rare', set: { code: '1', name: 'The First Chapter' }, prices: { usd: '0.4', usd_foil: 1.2 }, released_at: '2023-08-18' }] });
  };
  const { searchCards } = require('../src/cards');
  const cards = await searchCards('stitch');
  assert.strictEqual(cards[0].name, 'Stitch - Rock Star');
  assert.strictEqual(cards[0].id, '1-23');
  assert.strictEqual(cards[0].ink, 'Âmbar');
  assert.deepStrictEqual(cards[0].prices.map((p) => [p.variant, p.market]), [['Normal', 0.4], ['Foil', 1.2]]);
  assert.strictEqual(cards[0].priceUsd, 0.4);
});

test('carta que não existe (404) é "não achei", não erro', async () => {
  global.fetch = async () => new Response('', { status: 404 });
  const { searchCards } = require('../src/cards');
  assert.deepStrictEqual(await searchCards('naoexiste'), []);
});

test('comando errado responde com sugestão em vez de ficar calado', async () => {
  const { handleCommand } = require('../src/commands');
  const respostas = [];
  await handleCommand('!cartaa stitch', async (c) => respostas.push(c.text));
  assert.match(respostas[0], /Você quis dizer \*!carta\*/);
  await handleCommand('!', async (c) => respostas.push(c.text));
  assert.match(respostas[1], /Faltou o comando/);
});

test('imagem da carta falhou: manda só o texto', async () => {
  global.fetch = async (url) => {
    if (url.includes('cards.lorcast.io')) return new Response('', { status: 500 }); // imagem fora do ar
    return Response.json({ results: [{ ...{ name: 'Stitch', version: 'Rock Star', collector_number: '23', ink: 'Amber', rarity: 'Rare', set: { code: '1', name: 'The First Chapter' }, prices: { usd: '0.4', usd_foil: 1.2 }, released_at: '2023-08-18' }, image_uris: { digital: { large: 'https://cards.lorcast.io/card/digital/large/x.avif' } } }] });
  };
  const { handleCommand } = require('../src/commands');
  const enviados = [];
  await handleCommand('!carta stitch', async (c) => {
    if (c.image) throw new Error('imagem não baixou');
    enviados.push(c.text);
  });
  assert.match(enviados[0], /Stitch - Rock Star/);
  assert.match(enviados[0], /Tinta: Âmbar/);
});

test('!personalizar explica que é no app e manda o link', async () => {
  const { handleCommand } = require('../src/commands');
  const r = [];
  await handleCommand('!personalizar', async (c) => r.push(c.text));
  assert.match(r[0], /Personalizar é no app/);
  assert.match(r[0], /\/personalizar/);
  assert.match(r[0], /não mudo o app de ninguém/);
});

test('cache: a mesma busca de novo não chama a Lorcast', async () => {
  let chamadas = 0;
  global.fetch = async (url) => {
    chamadas++;
    return Response.json({ results: [{ name: 'Stitch', version: 'Rock Star', collector_number: '23', ink: 'Amber', rarity: 'Rare', set: { code: '1', name: 'The First Chapter' }, prices: { usd: '0.4', usd_foil: 1.2 }, released_at: '2023-08-18' }] });
  };
  const { searchCards } = require('../src/cards');
  await searchCards('stitch');
  const primeira = chamadas;
  await searchCards('stitch');
  assert.strictEqual(chamadas, primeira);
});

test('foto com o código da coleção vai direto na carta', async () => {
  const urls = [];
  global.fetch = async (url) => {
    urls.push(url);
    return Response.json({ name: 'Elsa', version: 'Spirit of Winter', collector_number: '207', ink: 'Amethyst', rarity: 'Enchanted',
      set: { code: '1', name: 'The First Chapter' }, prices: { usd_foil: '934.63' } });
  };
  const { searchCards } = require('../src/cards');
  const cards = await searchCards('Elsa - Spirit of Winter 207', { set: '1' });
  assert.deepStrictEqual(urls, ['https://api.lorcast.com/v0/cards/1/207']);
  assert.strictEqual(cards[0].rarity, 'Encantada');
  assert.strictEqual(cards[0].priceUsd, 934.63); // Encantada só tem foil
});

test('carta de duas tintas mostra as duas', () => {
  const { mapCard } = require('../src/cards');
  const c = mapCard({ name: 'Antonio Madrigal', version: 'Friend to All', collector_number: '5', ink: null, inks: ['Amber', 'Amethyst'], set: { code: '8' }, prices: {} });
  assert.strictEqual(c.ink, 'Âmbar e Ametista');
  assert.strictEqual(c.priceUsd, null);
});
