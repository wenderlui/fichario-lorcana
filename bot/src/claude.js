// Cliente do Claude usado pelo bot (foto e conversa).
const Anthropic = require('@anthropic-ai/sdk');

// Chave vazia ou o exemplo do .env.example ("sk-ant-...") contam como "sem chave": o bot fica no modo grátis.
const KEY = (process.env.ANTHROPIC_API_KEY || '').trim();
const hasClaude = KEY.startsWith('sk-ant-') && !KEY.includes('...') && KEY.length > 20;

// Tempo-limite curto: se o Claude não responder em 20 s (2 tentativas, 40 s no máximo), o bot usa o modo grátis
// antes do limite de 1 min por mensagem.
const client = hasClaude ? new Anthropic({ apiKey: KEY, timeout: Number(process.env.CLAUDE_TIMEOUT_MS || 20000), maxRetries: 1 }) : null;
// Haiku por padrão: o mais barato. Para trocar, CLAUDE_MODEL no .env.
const MODEL = process.env.CLAUDE_MODEL || 'claude-haiku-5-5';

// Nos modelos maiores, se o modelo recusar um pedido, a API tenta de novo em outro na mesma chamada.
// O Haiku não tem isso, então lá não mandamos nada.
const FALLBACK = /haiku/.test(MODEL) ? {} : { betas: ['server-side-fallback-2026-07-01'], fallbacks: 'default' };

const textOf = (msg) => msg.content.filter((b) => b.type === 'text').map((b) => b.text).join('').trim();

module.exports = { client, hasClaude, MODEL, FALLBACK, textOf, Anthropic };
