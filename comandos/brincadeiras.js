const levels = new Map();
const casamentos = new Map();
const amigoSecreto = new Map();

function getMencao(m, sender) {
    const ctx = m.message.extendedTextMessage?.contextInfo;
    return ctx?.mentionedJid?.[0] || ctx?.participant || null;
}

function tag(jid) {
    return `@${jid.split('@')[0]}`;
}

async function comandosBrincadeiras(sock, m, from, sender, comando, texto, args, responder) {
    // Sistema automático de XP por mensagem    switch (comando) {
        case 'ship': {
            const mencoes = m.message.extendedTextMessage?.contextInfo?.mentionedJid || [];
            const p1 = mencoes[0] || sender;
            const p2 = mencoes[1] || alvo;
            if (!p2 || p1 === p2) return responder('Marque duas pessoas ou responda alguém: `/ship @pessoa`');
            const pct = Math.floor(Math.random() * 101);
            const barra = '❤️'.repeat(Math.floor(pct / 20)) + '🖤'.repeat(5 - Math.floor(pct / 20));
            await enviarMarcado(`💘 *SHIP DO DIA*\n\n${tag(p1)} + ${tag(p2)}\n📊 Compatibilidade: *${pct}%*\n${barra}`, [p1, p2]);
            break;
        }

        case 'casal':
        case 'sorteio': {
            if (!from.endsWith('@g.us')) return responder('Comando exclusivo para grupos!');
            const meta = await sock.groupMetadata(from);
            const membros = meta.participants.map(p => p.id);
            const s1 = membros[Math.floor(Math.random() * membros.length)];
            if (comando === 'sorteio') {
                return enviarMarcado(`🎉 *SORTEIO*\nO vencedor(a) foi: ${tag(s1)}!`, [s1]);
            }
            const s2 = membros[Math.floor(Math.random() * membros.length)];
            await enviarMarcado(`👩‍❤️‍👨 *CASAL DO GRUPO*\n${tag(s1)} & ${tag(s2)}!`, [s1, s2]);
            break;
        }

        case 'rank': {
            if (!from.endsWith('@g.us')) return responder('Comando exclusivo para grupos!');
            const meta = await sock.groupMetadata(from);
            const membros = meta.participants.map(p => p.id).sort(() => 0.5 - Math.random()).slice(0, 5);
            const titulo = texto || 'Mais Legais';
            const lista = membros.map((id, i) => `${i + 1}º - ${tag(id)} (${100 - i * 15}%)`).join('\n');
            await enviarMarcado(`🏆 *TOP 5 ${titulo.toUpperCase()}*\n\n${lista}`, membros);
            break;
        }

        case 'chance': {
            if (!texto) return responder('Ex: `/chance de eu ficar rico`');
            await responder(`🎲 A chance de *${texto}* é de *${Math.floor(Math.random() * 101)}%*!`);
            break;
        }

        case 'gadometro':
        case 'feometro':
        case 'belezometro':
        case 'qi': {
            const pessoa = alvo || sender;
            const valor = comando === 'qi' ? Math.floor(Math.random() * 160) + 40 : `${Math.floor(Math.random() * 101)}%`;
            await enviarMarcado(`📏 *MEDIDOR (${comando.toUpperCase()})*\nResultado de ${tag(pessoa)}: *${valor}*`, [pessoa]);
            break;
        }


    const xpAtual = (levels.get(sender) || 0) + Math.floor(Math.random() * 15) + 5;
    levels.set(sender, xpAtual);

    const alvo = getMencao(m, sender);
    const enviarMarcado = (txt, mencoes = []) => sock.sendMessage(from, { text: txt, mentions: mencoes }, { quoted: m });

