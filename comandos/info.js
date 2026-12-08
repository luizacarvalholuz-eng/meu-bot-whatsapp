const botsAtivos = new Set();

function registrarBotAtivo(jid, ativo = true) {
    if (ativo) botsAtivos.add(jid);
    else botsAtivos.delete(jid);
}

async function comandosInfo(sock, m, from, sender, comando, texto, args, groupMetadata, responder, iniciarSessao, aguardandoNumero) {
    const isGroup = from.endsWith('@g.us');

    switch (comando) {
        case 'ping':
        case 'pong':
        case 'speed':
        case 'velocidade': {
            const inicio = Date.now();
            const uptimeSeg = Math.floor(process.uptime());
            const horas = Math.floor(uptimeSeg / 3600);
            const mins = Math.floor((uptimeSeg % 3600) / 60);
            const segs = uptimeSeg % 60;
            const latencia = Date.now() - inicio;

            await responder(`🏓 *PONG!*\n\n⚡ Latência: *${latencia}ms*\n⏱️ Online há: *${horas}h ${mins}m ${segs}s*\n🤖 Sessões ativas: *${botsAtivos.size}*`);
            return true;
        }

        case 'bots':
        case 'zueirabots': {
            if (!isGroup) {
                await responder('🤖 Apenas este bot está ativo nesta conversa privada.');
                return true;
            }
            const membros = groupMetadata.participants.map(p => p.id);
            const botsNoGrupo = membros.filter(jid => botsAtivos.has(jid));

            if (!botsNoGrupo.length) {
                await responder('🤖 Apenas este bot está ativo no grupo.');
            } else {
                const lista = botsNoGrupo.map((j, i) => `${i + 1}. @${j.split('@')[0]}`).join('\n');
                await responder(`🤖 *BOTS ATIVOS NESTE GRUPO (${botsNoGrupo.length}):*\n\n${lista}`, botsNoGrupo);
            }
            return true;
        }

        case 'premium':
        case 'vip':
        case 'semdivulgacao': {
            await responder(`💎 *PLANO PREMIUM / VIP*\n\n✅ Sem mensagens de divulgação no grupo\n✅ Prioridade no processamento de figurinhas e downloads\n✅ Pode fazer vaquinha no grupo usando */apoiar*\n\nPara ativar, envie qualquer valor via Pix usando */apoiar* e mande o comprovante!`);
            return true;
        }

        case 'apoiar':
        case 'vaquinha':
        case 'doar': {
            const valor = texto ? `de *R$ ${texto}* ` : '';
            const chavePix = 'sua-chave-pix-aqui@email.com';
            await responder(`☕ *APOIAR O BOT / VAQUINHA*\n\nObrigado por ajudar ${valor}a manter o servidor online 24h! 🙌\n\n🔑 *Chave Pix:*\n\`${chavePix}\`\n\n_(Qualquer valor a partir de R$ 1,00 já ajuda muito!)_`);
            return true;
        }

        case 'conectar':
        case 'meubot':
        case 'querobot':
        case 'criarbot': {
            if (isGroup) {
                await responder('📲 Me chame no *privado* e mande */conectar* para ligar o bot no seu número!');
                return true;
            }
            const numDireto = texto.replace(/[^0-9]/g, '');
            if (numDireto.length >= 12) {
                await responder('⏳ Gerando seu código de 8 dígitos, aguarde 3 segundos...');
                iniciarSessao(numDireto, numDireto, from, sock);
            } else {
                aguardandoNumero.set(from, true);
                await responder('🤖 *Conectar Bot no seu número*\n\nEnvie agora o número com *55 + DDD + número* (tudo junto).\nExemplo: `5521988887777`');
            }
            return true;
        }

        case 'menu':
        case 'ajuda':
        case 'help':
        case 'comandos': {
            // O código completo do menu e subcategorias de comandos pode ser consultado diretamente na implementação original do arquivo info.js.
            await responder('🤖 *Menu do Bot*\n\nEnvie `/menu figurinhas`, `/menu brincadeiras`, `/menu jogos`, `/menu utilidades`, `/menu admin` ou `/menu info` para ver a lista de comandos.');
            return true;
        }
    }

    return false;
}

module.exports = { comandosInfo, registrarBotAtivo };
