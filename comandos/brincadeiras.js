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
        case 'piada': {
            const piadas = [
                'O que o pato disse para a pata? Vem quá!',
                'Por que o livro de matemática se suicidou? Porque tinha muitos problemas.',
                'Qual é o rei dos queijos? O reiqueijão!',
                'O que o zero disse para o oito? Belo cinto!',
                'Por que a plantinha não foi atendida no hospital? Porque só tinha médico de plantão.'
            ];
            await responder(`😂 *PIADA:*\n${piadas[Math.floor(Math.random() * piadas.length)]}`);
            break;
        }

        case 'cantada': {
            const cantadas = [
                'Você não é GPS, mas me deixa sem rumo!',
                'Se beleza fosse tempo, você seria a eternidade.',
                'Me chama de previsão do tempo e diz que tá rolando um clima.',
                'Você tem um mapa? Porque me perdi no brilho dos seus olhos.'
            ];
            await responder(`😏 *CANTADA:*\n${cantadas[Math.floor(Math.random() * cantadas.length)]}`);
            break;
        }

        case 'eununca': {
            const frases = [
                'Eu nunca fingi que não vi uma mensagem para não responder.',
                'Eu nunca stalkeei alguém e curti foto antiga sem querer.',
                'Eu nunca dormi na aula ou no trabalho.',
                'Eu nunca falei sozinho na frente do espelho.'
            ];
            await responder(`🙈 *EU NUNCA...*\n${frases[Math.floor(Math.random() * frases.length)]}`);
            break;
        }

        case 'verdade':
        case 'desafio': {
            const lista = comando === 'verdade'
                ? ['Qual foi sua maior vergonha?', 'Quem é seu crush no grupo?', 'Qual mentira você conta sempre?']
                : ['Mande um áudio cantando!', 'Coloque a foto de perfil que o grupo escolher por 1h.', 'Mande "oi sumido(a)" no privado de alguém.'];
            await responder(`🔥 *${comando.toUpperCase()}:*\n${lista[Math.floor(Math.random() * lista.length)]}`);
            break;
        }

        case 'casar': {
            if (!alvo || alvo === sender) return responder('Marque quem você quer pedir em casamento: `/casar @pessoa`');
            casamentos.set(sender, alvo);
            casamentos.set(alvo, sender);
            await enviarMarcado(`💍 *CASAMENTO REALIZADO!*\n${tag(sender)} e ${tag(alvo)} agora estão oficialmente casados! 🎉`, [sender, alvo]);
            break;
        }

        case 'divorcio': {
            const par = casamentos.get(sender);
            if (!par) return responder('Você nem está casado(a)!');
            casamentos.delete(sender);
            casamentos        case 'amigosecreto': {
            if (!from.endsWith('@g.us')) return responder('Use em um grupo!');
            const sub = args[0]?.toLowerCase();
            const lista = amigoSecreto.get(from) || [];

            if (sub === 'entrar') {
                if (lista.includes(sender)) return responder('Você já está na lista!');
                lista.push(sender);
                amigoSecreto.set(from, lista);
                return responder(`🎁 Você entrou no Amigo Secreto! Total: *${lista.length}* pessoas.`);
            }

            if (sub === 'sortear') {
                if (lista.length < 3) return responder('Precisa de pelo menos 3 pessoas! Use `/amigosecreto entrar`.');
                const embaralhado = [...lista].sort(() => 0.5 - Math.random());
                for (let i = 0; i < embaralhado.length; i++) {
                    const amigo = embaralhado[(i + 1) % embaralhado.length];
                    await sock.sendMessage(embaralhado[i], { text: `🤫 *AMIGO SECRETO*\nVocê tirou: @${amigo.split('@')[0]}!`, mentions: [amigo] });
                }
                amigoSecreto.delete(from);
                return responder('✅ Sorteio feito! Olhem o privado de vocês.');
            }

            await responder('🎁 *AMIGO SECRETO*\n• `/amigosecreto entrar`\n• `/amigosecreto sortear`');
            break;
        }

        case 'level':
        case 'perfil': {
            const pessoa = alvo || sender;
            const xp = levels.get(pessoa) || 0;
            const nivel = Math.floor(xp / 100) + 1;
            const par = casamentos.get(pessoa);
            const statusCasamento = par ? tag(par) : 'Solteiro(a)';
            const mencoes = par ? [pessoa, par] : [pessoa];

            await enviarMarcado(
                `👤 *PERFIL DE* ${tag(pessoa)}\n\n` +
                `⭐ *Nível:* ${nivel}\n` +
                `✨ *XP:* ${xp}\n` +
                `💍 *Estado Civil:* ${statusCasamento}`,
                mencoes
            );
            break;
        }
    }
}

module.exports = { comandosBrincadeiras };
.delete(par);
            await enviarMarcado(`💔 ${tag(sender)} pediu divórcio de ${tag(par)}.`, [sender, par]);
            break;
        }



