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
