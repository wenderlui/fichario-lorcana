// Identifica uma carta de Disney Lorcana a partir de uma foto, usando o Claude.
const { client, MODEL, FALLBACK, textOf } = require('./claude');

const PROMPT = `Esta é uma foto de uma carta de Disney Lorcana. Identifique a carta.
- name: nome oficial em INGLÊS, só o nome do personagem ou da carta, sem a versão (ex.: "Elsa"). Se a carta estiver em outro idioma, traduza para o nome oficial em inglês.
- version: a versão, o subtítulo embaixo do nome, em inglês (ex.: "Spirit of Winter"), ou null (itens e ações não têm).
- number: número de coleção antes da barra, na linha de baixo (em "207/204 · EN · 1" é "207").
- set_total: número depois da barra (no exemplo, "204"), ou null.
- set_code: número ou sigla da coleção no fim dessa linha (no exemplo, "1"), ou null.
- language: idioma impresso na carta (EN, FR, DE, IT, JA, ZH).
Se não for uma carta de Lorcana ou estiver ilegível, responda found = false e deixe o resto null.`;

const SCHEMA = {
  type: 'object',
  properties: {
    found: { type: 'boolean' },
    name: { type: ['string', 'null'] },
    version: { type: ['string', 'null'] },
    number: { type: ['string', 'null'] },
    set_total: { type: ['string', 'null'] },
    set_code: { type: ['string', 'null'] },
    language: { type: ['string', 'null'] },
  },
  required: ['found', 'name', 'version', 'number', 'set_total', 'set_code', 'language'],
  additionalProperties: false,
};

async function identifyCard(buffer, mimetype = 'image/jpeg') {
  if (!client) return { found: false };
  const media = ['image/jpeg', 'image/png', 'image/webp', 'image/gif'].includes(mimetype) ? mimetype : 'image/jpeg';
  const res = await client.beta.messages.create({
    model: MODEL,
    // O modelo pensa antes de responder e o pensamento conta aqui: com pouco espaço a resposta era cortada.
    max_tokens: 3000,
    ...FALLBACK,
    output_config: { effort: 'medium', format: { type: 'json_schema', schema: SCHEMA } },
    messages: [
      {
        role: 'user',
        content: [
          { type: 'image', source: { type: 'base64', media_type: media, data: buffer.toString('base64') } },
          { type: 'text', text: PROMPT },
        ],
      },
    ],
  }, { timeout: 45000, maxRetries: 0 }); // foto demora mais; uma tentativa só, para caber no limite de 1 min
  if (res.stop_reason !== 'end_turn') return { found: false };
  try {
    const id = JSON.parse(textOf(res));
    // A busca usa "Nome - Versão", igual à Lorcast.
    if (id.name && id.version) id.name = `${id.name} - ${id.version}`;
    return id;
  } catch {
    return { found: false };
  }
}

module.exports = { identifyCard };
