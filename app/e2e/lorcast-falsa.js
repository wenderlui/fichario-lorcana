// Lorcast falsa para os testes no navegador, com as respostas salvas em test/fixtures (sem internet).
const fs = require('fs');
const path = require('path');

const FIX = path.resolve(__dirname, '..', 'test', 'fixtures');
const fixture = (nome) => fs.readFileSync(path.join(FIX, nome), 'utf8');

/** Lorcast falsa com respostas salvas (as mesmas dos testes de regras): o teste não depende da internet. */
async function lorcastFalsa(page) {
  await page.route('https://api.lorcast.com/**', (route) => {
    const u = new URL(route.request().url());
    const json = (body) => route.fulfill({ status: 200, contentType: 'application/json', body });
    if (u.pathname.endsWith('/cards/search')) {
      return json((u.searchParams.get('q') ?? '').toLowerCase().includes('elsa') ? fixture('search-elsa.json') : '{"results":[]}');
    }
    if (u.pathname.endsWith('/cards/1/207')) return json(fixture('card-1-207.json'));
    if (u.pathname.endsWith('/sets/1/cards')) return json(fixture('set-1-cards.json'));
    if (u.pathname.endsWith('/sets/1')) return json(fixture('set-1.json'));
    if (u.pathname.endsWith('/sets')) return json(fixture('sets.json'));
    return route.fulfill({ status: 404, body: '' });
  });
  await page.route('https://cards.lorcast.io/**', (route) => route.fulfill({ status: 404, body: '' }));
}

module.exports = { lorcastFalsa };
