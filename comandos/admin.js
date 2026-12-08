const { downloadContentFromMessage } = require('@whiskeysockets/baileys');
const { notasGrupo } = require('./utilidades');

const configGrupos = new Map();
const advertencias = new Map();
const mutados = new Map();
const palavrasProibidas = new Map();
const listaNegra = new Map();

function getConfig(from) {
    if (!configGrupos.has(from)) {
        configGrupos.set(from, {
            antilink: false,
            antifake: false,
            antipalavra: false,
            bemvindo: false,
            msgBemvindo: 'Bem-vindo(a) {membro} ao grupo *{grupo}*!',
            saida: false,
            msgSaida: 'Até mais, {membro}!',
            soadm: false,
            botAtivo: true,
            autosticker: false,
            maxAdv: 3,
            regras: 'Sem spam, sem links e respeite todos os membros.'
        });
    }
    return configGrupos.get(from);
}

async function comandosAdmin(sock, m, from, sender, comando, texto, args, responder) {
    if (!from.endsWith('@g.us')) return responder('🛡️ Comando exclusivo para grupos!');

    const meta = await sock.groupMetadata(from);
    const admins = meta.participants.filter(p => p.admin).map(p => p.id);
    const isAdmin = admins.includes(sender);
    const botId = sock.user.id.split(':')[0] + '@s.whatsapp.net';
    const isBotAdmin = admins.includes(botId);

    const cfg = getConfig(from);
    const ctx = m.message.extendedTextMessage?.contextInfo;
    const alvo = ctx?.mentionedJid?.[0] || ctx?.participant || null;
    const tag = (jid) => `@${jid.split('@')[0]}`;

    // Comandos liberados para membros comuns verem
    if (comando === 'regras') return responder(`📜 *REGRAS DO GRUPO:*\n\n${cfg.regras}`);
    if (comando === 'grupoinfo' || comando === 'infogp') {
        return responder(
            `📊 *STATUS DO GRUPO: ${meta.subject}*\n\n` +
            `🔗 Anti-link: ${cfg.antilink ? '✅' : '❌'}\n` +
            `🚫 Anti-fake: ${cfg.antifake ? '✅' : '❌'}\n` +
            `🤬 Anti-palavrão: ${cfg.antipalavra ? '✅' : '❌'}\n` +
            `👋 Boas-vindas: ${cfg.bemvindo ? '✅' : '❌'}\n` +
            `👮 Só Admins: ${cfg.soadm ? '✅' : '❌'}\n` +
            `⚠️ Limite Adv: ${cfg.maxAdv}`
        );
    }

    if (!isAdmin) return responder('❌ Apenas *administradores* podem usar este comando!');
    switch (comando) {
        case 'ban': case 'banir': case 'kick': case 'remover': {
            if (!isBotAdmin) return responder('❌ Preciso ser admin para remover alguém!');
            if (!alvo) return responder('Marque ou responda quem deseja remover.');
            if (admins.includes(alvo)) return responder('❌ Não posso remover outro admin.');
            await sock.groupParticipantsUpdate(from, [alvo], 'remove');
            await sock.sendMessage(from, { text: `🚫 ${tag(alvo)} foi removido(a) do grupo.`, mentions: [alvo] });
            break;
        }

        case 'promover': case 'daradmin': case 'promote': {
            if (!isBotAdmin) return responder('❌ Preciso ser admin!');
            if (!alvo) return responder('Marque alguém para promover.');
            await sock.groupParticipantsUpdate(from, [alvo], 'promote');
            await sock.sendMessage(from, { text: `👑 ${tag(alvo)} agora é administrador(a)!`, mentions: [alvo] });
            break;
        }

        case 'rebaixar': case 'tiraradmin': case 'demote': {
            if (!isBotAdmin) return responder('❌ Preciso ser admin!');
            if (!alvo) return responder('Marque alguém para rebaixar.');
            await sock.groupParticipantsUpdate(from, [alvo], 'demote');
            await sock.sendMessage(from, { text: `📉 ${tag(alvo)} não é mais administrador(a).`, mentions: [alvo] });
            break;
        }

        case 'fechar': case 'close': {
            if (!isBotAdmin) return responder('❌ Preciso ser admin!');
            await sock.groupSettingUpdate(from, 'announcement');
            await responder('🔒 Grupo fechado! Apenas admins podem enviar mensagens.');
            break;
        }

        case 'abrir': case 'open': {
            if (!isBotAdmin) return responder('❌ Preciso ser admin!');
            await sock.groupSettingUpdate(from, 'not_announcement');
            await responder('🔓 Grupo aberto! Todos podem enviar mensagens.');
            break;
        }

        case 'grupo': case 'gp': {
            if (!isBotAdmin) return responder('❌ Preciso ser admin!');
            if (texto === 'a') { await sock.groupSettingUpdate(from, 'not_announcement'); return responder('🔓 Grupo aberto!'); }
            if (texto === 'f') { await sock.groupSettingUpdate(from, 'announcement'); return responder('🔒 Grupo fechado!'); }
            await responder('Use `/grupo a` (abrir) ou `/grupo f` (fechar).');
            break;
        }

        case 'link': case 'linkgp': case 'convite': {
            if (!isBotAdmin) return responder('❌ Preciso ser admin!');
            const code = await sock.groupInviteCode(from);
            await responder(`🔗 *Link do grupo:*\nhttps://whatsapp.com{code}`);
            break;
        }

        case 'resetlink': case 'revogar': {
            if (!isBotAdmin) return responder('❌ Preciso ser admin!');
            await sock.groupRevokeInvite(from);
            await responder('🔄 Link do grupo redefinido com sucesso!');
            break;
        }

        case 'marcar': case 'todos': case 'hidetag': case 'tagall': {
            const membros = meta.participants.map(p => p.id);
            await sock.sendMessage(from, { text: `📢 *AVISO:* ${texto || 'Atenção todos!'}`, mentions: membros });
            break;
        }

        case 'del': case 'apagar': case 'delete': {
            if (!ctx?.stanzaId) return responder('Responda a mensagem que deseja apagar.');
            await sock.sendMessage(from, {
                delete: { remoteJid: from, fromMe: false, id: ctx.stanzaId, participant: ctx.participant }
            });
            break;
        }

        case 'nomegp': case 'setname': {
            if (!isBotAdmin) return responder('❌ Preciso ser admin!');
            if (!texto) return responder('Use: `/nomegp Novo Nome`');
            await sock.groupUpdateSubject(from, texto);
            await responder('✅ Nome do grupo atualizado!');
            break;
        }

        case 'descgp': case 'setdesc': {
            if (!isBotAdmin) return responder('❌ Preciso ser admin!');
            if (!texto) return responder('Use: `/descgp Nova descrição`');
            await sock.groupUpdateDescription(from, texto);
            await responder('✅ Descrição do grupo atualizada!');
            break;
        }

        case 'fotogp': case 'setfoto': {
            if (!isBotAdmin) return responder('❌ Preciso ser admin!');
            const img = m.message.imageMessage || ctx?.quotedMessage?.imageMessage;
            if (!img) return responder('Envie ou responda uma foto com `/fotogp`.');
            const stream = await downloadContentFromMessage(img, 'image');
            let buf = Buffer.from([]);
            for await (const c of stream) buf = Buffer.concat([buf, c]);
            await sock.updateProfilePicture(from, buf);
            await responder('✅ Foto do grupo atualizada!');
            break;
        }

        case 'enquete': case 'votacao': {
            const partes = texto.split('|').map(s => s.trim()).filter(Boolean);
            if (partes.length < 3) return responder('📊 Use: `/enquete Pergunta | Opção 1 | Opção 2`');
            await sock.sendMessage(from, {
                poll: { name: partes[0], values: partes.slice(1), selectableCount: 1 }
            });
            break;
        }
        case 'antilink': {
            cfg.antilink = args[0] === 'on';
            await responder(`🔗 Anti-link *${cfg.antilink ? 'ATIVADO' : 'DESATIVADO'}*.`);
            break;
        }

        case 'antifake': {
            cfg.antifake = args[0] === 'on';
            await responder(`🚫 Anti-fake (bloqueia DDI fora do +55) *${cfg.antifake ? 'ATIVADO' : 'DESATIVADO'}*.`);
            break;
        }

        case 'antipalavra': case 'antipalavrao': {
            cfg.antipalavra = args[0] === 'on';
            await responder(`🤬 Anti-palavrão *${cfg.antipalavra ? 'ATIVADO' : 'DESATIVADO'}*.`);
            break;
        }

        case 'addpalavra': {
            if (!texto) return responder('Use: `/addpalavra palavra1, palavra2`');
            const lista = palavrasProibidas.get(from) || [];
            texto.split(',').map(p => p.trim().toLowerCase()).forEach(p => { if (p && !lista.includes(p)) lista.push(p); });
            palavrasProibidas.set(from, lista);
            await responder(`✅ Palavras proibidas atualizadas (${lista.length}).`);
            break;
        }

        case 'rmpalavra': case 'delpalavra': {
            const lista = (palavrasProibidas.get(from) || []).filter(p => p !== texto.trim().toLowerCase());
            palavrasProibidas.set(from, lista);
            await responder('✅ Palavra removida da lista.');
            break;
        }

        case 'palavras': {
            const lista = palavrasProibidas.get(from) || [];
            await responder(lista.length ? `🤬 *Palavras proibidas:* ${lista.join(', ')}` : 'Nenhuma palavra proibida.');
            break;
        }

        case 'bemvindo': case 'boasvindas': case 'bv': {
            cfg.bemvindo = args[0] === 'on';
            const custom = args.slice(1).join(' ');
            if (custom) cfg.msgBemvindo = custom;
            await responder(`👋 Boas-vindas *${cfg.bemvindo ? 'ATIVADO' : 'DESATIVADO'}*.`);
            break;
        }

        case 'saida': case 'adeus': {
            cfg.saida = args[0] === 'on';
            const custom = args.slice(1).join(' ');
            if (custom) cfg.msgSaida = custom;
            await responder(`🚪 Aviso de saída *${cfg.saida ? 'ATIVADO' : 'DESATIVADO'}*.`);
            break;
        }

        case 'soadm': case 'soadmins': {
            cfg.soadm = args[0] === 'on';
            await responder(`👮 Modo Só Admins *${cfg.soadm ? 'ATIVADO' : 'DESATIVADO'}*.`);
            break;
        }

        case 'bot': {
            cfg.botAtivo = args[0] !== 'off';
            await responder(`🤖 Bot neste grupo está *${cfg.botAtivo ? 'LIGADO' : 'DESLIGADO'}*.`);
            break;
        }

        case 'autosticker': case 'autofig': {
            cfg.autosticker = args[0] === 'on';
            await responder(`🖼️ Auto-sticker *${cfg.autosticker ? 'ATIVADO' : 'DESATIVADO'}*.`);
            break;
        }

        case 'setregras': {
            if (!texto) return responder('Use: `/setregras suas regras aqui`');
            cfg.regras = texto;
            await responder('✅ Regras do grupo salvas!');
            break;
        }

        case 'maxadv': {
            const n = parseInt(texto);
            if (!n || n < 1) return responder('Use: `/maxadv 3`');
            cfg.maxAdv = n;
            await responder(`⚠️ Limite de advertências definido para *${n}*.`);
            break;
        }

        case 'adv': case 'advertir': case 'warn': {
            if (!alvo) return responder('Marque alguém para advertir: `/adv @pessoa motivo`');
            const chave = `${from}_${alvo}`;
            const atual = (advertencias.get(chave) || 0) + 1;
            advertencias.set(chave, atual);

            if (atual >= cfg.maxAdv && isBotAdmin && !admins.includes(alvo)) {
                advertencias.delete(chave);
                await sock.groupParticipantsUpdate(from, [alvo], 'remove');
                return sock.sendMessage(from, { text: `🚫 ${tag(alvo)} atingiu *${cfg.maxAdv}/${cfg.maxAdv}* advertências e foi removido(a)!`, mentions: [alvo] });
            }
            await sock.sendMessage(from, { text: `⚠️ ${tag(alvo)} recebeu uma advertência (*${atual}/${cfg.maxAdv}*).`, mentions: [alvo] });
            break;
        }

        case 'rmadv': case 'unwarn': {
            if (!alvo) return responder('Marque alguém: `/rmadv @pessoa`');
            const chave = `${from}_${alvo}`;
            const atual = Math.max(0, (advertencias.get(chave) || 0) - 1);
            advertencias.set(chave, atual);
            await sock.sendMessage(from, { text: `✅ Advertência removida de ${tag(alvo)} (*${atual}/${cfg.maxAdv}*).`, mentions: [alvo] });
            break;
        }

        case 'zeraradv': {
            if (!alvo) return responder('Marque alguém: `/zeraradv @pessoa`');
            advertencias.delete(`${from}_${alvo}`);
            await sock.sendMessage(from, { text: `✨ Advertências de ${tag(alvo)} zeradas!`, mentions: [alvo] });
            break;
        }

        case 'advs': {
            const pessoa = alvo || sender;
            const atual = advertencias.get(`${from}_${pessoa}`) || 0;
            await sock.sendMessage(from, { text: `⚠️ ${tag(pessoa)} possui *${atual}/${cfg.maxAdv}* advertência(s).`, mentions: [pessoa] });
            break;
        }

        case 'mute': case 'silenciar': {
            if (!alvo || admins.includes(alvo)) return responder('Marque um membro comum para silenciar.');
            const set = mutados.get(from) || new Set();
            set.add(alvo);
            mutados.set(from, set);
            await sock.sendMessage(from, { text: `🔇 ${tag(alvo)} foi silenciado(a). Suas mensagens serão apagadas.`, mentions: [alvo] });
            break;
        }

        case 'desmute': case 'dessilenciar': {
            if (!alvo) return responder('Marque alguém para tirar do mute.');
            const set = mutados.get(from) || new Set();
            set.delete(alvo);
            await sock.sendMessage(from, { text: `🔊 ${tag(alvo)} já pode falar novamente.`, mentions: [alvo] });
            break;
        }

        case 'mutados': {
            const set = mutados.get(from) || new Set();
            if (!set.size) return responder('Ninguém está silenciado neste grupo.');
            await sock.sendMessage(from, { text: `🔇 *Silenciados:*\n${[...set].map(tag).join('\n')}`, mentions: [...set] });
            break;
        }

        case 'anotar': case 'nota': {
            if (!texto) return responder('Use: `/anotar texto da anotação`');
            const lista = notasGrupo.get(from) || [];
            lista.push(texto);
            notasGrupo.set(from, lista);
            await responder(`📌 Anotação *#${lista.length}* salva! Veja com \`/notas\`.`);
            break;
        }

        case 'rmnota': case 'delnota': {
            const idx = parseInt(texto) - 1;
            const lista = notasGrupo.get(from) || [];
            if (isNaN(idx) || !lista[idx]) return responder('Número de anotação inválido.');
            lista.splice(idx, 1);
            notasGrupo.set(from, lista);
            await responder('🗑️ Anotação apagada!');
            break;
        }

        case 'listanegra': {
            const set = listaNegra.get(from) || new Set();
            const sub = args[0]?.toLowerCase();
            const num = (alvo || args[1] || '').replace(/\D/g, '') + '@s.whatsapp.net';
            if (sub === 'add' && num.length > 15) { set.add(num); listaNegra.set(from, set); return responder('🚫 Adicionado à lista negra.'); }
            if (sub === 'rm') { set.delete(num); return responder('✅ Removido da lista negra.'); }
            await responder('Use: `/listanegra add @pessoa` ou `/listanegra rm @pessoa`');
            break;
        }
    }
}

module.exports = { comandosAdmin, getConfig, mutados, palavrasProibidas, listaNegra };
