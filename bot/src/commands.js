// Comandos do bot. Cada função recebe `reply(conteudo)` para responder.
const { searchCards, cardCaption, usd, imagemJpeg } = require('./cards');
const db = require('./db');
const { comandoDesconhecido } = require('./seguranca');

const INICIO = Date.now();

const SITE_URL = (process.env.SITE_URL || '').replace(/\/$/, '');
const APP_URL = (process.env.APP_URL || 'https://wenderlui.github.io/fichario-lorcana/app').replace(/\/$/, '');

const PERSONALIZAR = `🎨 *Personalizar é no app*, cada um no seu: cor, fichário 3×3 ou 4×4, tela de início, álbuns e meta.\nAbra ${APP_URL}/personalizar (ou *Perfil › Personalizar com IA*) e peça do seu jeito, ex.: _deixa tudo na cor da tinta Safira e começa pela lista de desejos_.\nO app mostra o que vai mudar antes de aplicar e dá para desfazer.\nAqui no grupo eu não mudo o app de ninguém 🙂`;

const AJUDA = `🃏 *Fichário Lorcana — comandos*

*!carta elsa 207* — preço, tinta e raridade
📷 Foto da carta com legenda *!carta* — identifica pela foto
↩️ Ou responda uma foto com *!carta*

*!troca wender* — cartas de troca de alguém
*!quemtem stitch* — quem tem essa carta pra trocar
*!galera* — quem está cadastrado
*!site* — link do site de trocas
*!personalizar* — como mudar a cor e o visual do seu app
*!status* — ver se o bot, a base de cartas e o banco estão funcionando

💬 *Ou só converse comigo:* comece com "bot" ou me marque com @. Ex.: _bot, quanto vale a elsa 207?_ ou _bot, alguém tem stitch pra trocar?_
No privado, é só mandar a mensagem ou a foto.`;

async function sendCardResults(cards, reply, intro = '') {
  if (!cards.length) {
    return reply({ text: `${intro}Não achei essa carta 😕\nTente o nome em inglês e o número, ex: *!carta stitch 23*` });
  }
  const [best, ...others] = cards;
  let caption = intro + cardCaption(best);
  if (others.length) {
    caption +=
      '\n\n_Outras versões:_\n' +
      others.slice(0, 4).map((c) => `• ${c.name} — ${c.setName} #${c.number} · ${usd(c.priceUsd)}`).join('\n');
  }
  if (best.image) {
    // A Lorcast só tem AVIF: converte para JPEG. Se não der (sem o sharp, imagem fora do ar), manda só o texto.
    try {
      const jpeg = await imagemJpeg(best.image);
      if (jpeg) return await reply({ image: jpeg, mimetype: 'image/jpeg', caption });
    } catch (err) {
      console.error('Imagem da carta falhou, mandando só o texto:', err.message);
    }
  }
  return reply({ text: caption });
}

async function handleCommand(text, reply) {
  const [rawCmd, ...rest] = text.slice(1).trim().split(/\s+/);
  const cmd = rawCmd.toLowerCase();
  const arg = rest.join(' ').trim().slice(0, 80);
  if (!cmd) return reply({ text: 'Faltou o comando depois do *!*. Mande *!ajuda* para ver os comandos.' });

  switch (cmd) {
    case 'ajuda':
    case 'help':
    case 'comandos':
      return reply({ text: AJUDA });

    case 'carta':
    case 'preco':
    case 'preço': {
      if (!arg) return reply({ text: 'Manda o nome da carta, ex: *!carta elsa 207*\nOu uma foto com a legenda *!carta*' });
      const cards = await searchCards(arg);
      return sendCardResults(cards, reply);
    }

    case 'site':
      return reply({ text: SITE_URL ? `🌐 ${SITE_URL}` : 'O site ainda não foi configurado (SITE_URL).' });

    case 'troca':
    case 'trocas': {
      if (!db.supabase) return reply({ text: 'Banco de dados não configurado.' });
      if (!arg) return reply({ text: 'Manda o usuário, ex: *!troca wender*' });
      const res = await db.profileCards(arg);
      if (!res) return reply({ text: `Não achei o usuário *${arg}*. Veja quem está cadastrado com *!galera*.` });
      const { profile, cards } = res;
      if (!cards.length) return reply({ text: `${profile.display_name} ainda não adicionou cartas de troca.` });
      const total = cards.reduce((s, c) => s + (Number(c.price_usd) || 0) * c.quantity, 0);
      const lines = cards
        .slice(0, 25)
        .map((c) => `• ${c.name} #${c.number} (${c.condition})${c.quantity > 1 ? ` ${c.quantity}x` : ''} — ${usd(c.price_usd == null ? null : Number(c.price_usd))}`);
      return reply({
        text:
          `📒 *Trocas de ${profile.display_name}* (${cards.length} cartas · ~${usd(total)})\n\n` +
          lines.join('\n') +
          (cards.length > 25 ? `\n… e mais ${cards.length - 25}` : '') +
          (SITE_URL ? `\n\nPedir troca: ${SITE_URL}/perfil/${profile.username}` : ''),
      });
    }

    case 'quemtem': {
      if (!db.supabase) return reply({ text: 'Banco de dados não configurado.' });
      if (arg.length < 2) return reply({ text: 'Manda o nome, ex: *!quemtem elsa*' });
      const rows = await db.whoHas(arg);
      if (!rows.length) return reply({ text: `Ninguém tem *${arg}* pra troca ainda.` });
      return reply({
        text:
          `🔎 *Quem tem “${arg}”*\n\n` +
          rows
            .map((r) => `• ${r.name} #${r.number} — ${r.profiles.display_name} (${r.condition}) · ${usd(r.price_usd == null ? null : Number(r.price_usd))}`)
            .join('\n'),
      });
    }

    case 'galera': {
      if (!db.supabase) return reply({ text: 'Banco de dados não configurado.' });
      const members = await db.listMembers();
      if (!members.length) return reply({ text: `Ninguém cadastrado ainda.${SITE_URL ? ` Crie sua conta: ${SITE_URL}` : ''}` });
      return reply({ text: '👥 *Galera cadastrada*\n\n' + members.map((p) => `• ${p.display_name} — !troca ${p.username}`).join('\n') });
    }

    case 'personalizar':
    case 'personalizacao':
      return reply({ text: PERSONALIZAR });

    case 'status':
      return reply({ text: await statusText() });

    default:
      return reply({ text: comandoDesconhecido(cmd) });
  }
}

/** !status: o que está funcionando agora. */
async function statusText() {
  const { hasClaude, MODEL } = require('./claude');
  // Mesma busca dos comandos, que já tenta de novo se a primeira falhar.
  const lorcast = await require('./cards').getCard('1-207').then(Boolean).catch(() => false);
  const banco = await db.ping().catch(() => false);
  const min = Math.round((Date.now() - INICIO) / 60000);
  const ligado = min < 60 ? `${min} min` : `${Math.floor(min / 60)} h ${min % 60} min`;
  return [
    '🩺 *Status do bot*',
    `• Ligado há ${ligado}`,
    `• Base de cartas (Lorcast): ${lorcast ? '✅' : '❌ fora do ar'}`,
    `• Banco de trocas: ${db.supabase ? (banco ? '✅' : '❌ fora do ar') : '⚪ não configurado'}`,
    `• Claude (foto e conversa livre): ${hasClaude ? `✅ ${MODEL}` : '⚪ modo grátis'}`,
  ].join('\n');
}

async function handlePhoto(buffer, mimetype, reply) {
  if (!require('./claude').hasClaude) {
    return reply({ text: '📷 Identificar pela foto precisa do Claude, que ainda não está ligado neste bot.\nMande o nome e o número da carta: *!carta elsa 207*' });
  }
  const { identifyCard } = require('./vision');
  const id = await identifyCard(buffer, mimetype);
  if (!id.found || !id.name) {
    return reply({ text: 'Não consegui ler a carta 😕 Tenta uma foto mais de perto, reta e com boa luz.' });
  }
  const query = id.number ? `${id.name} ${id.number}` : id.name;
  const cards = await searchCards(query, { set: id.set_code });
  const intro = `📷 Identifiquei: _${id.name}${id.number ? ` #${id.number}${id.set_total ? `/${id.set_total}` : ''}` : ''}${id.set_code ? ` · coleção ${id.set_code}` : ''}_\n\n`;
  return sendCardResults(cards, reply, intro);
}

module.exports = { handleCommand, handlePhoto, PERSONALIZAR };
