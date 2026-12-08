        case 'notas': case 'anotacoes': {
            const lista = notasGrupo.get(from) || [];
            if (!lista.length) return responder('📭 Nenhuma anotação salva. Use `/anotar texto` para criar.');
            await responder(`📝 *ANOTAÇÕES DO GRUPO:*\n\n${lista.map((n, i) => `*${i + 1}.* ${n}`).join('\n')}`);
            break;
        }

        case 'afk': case 'ausente': {
            listaAfk.set(sender, texto || 'Sem motivo informado');
            await responder(`💤 Você ficou ausente (AFK).\nMotivo: *${texto || 'Sem motivo'}*`);
            break;
        }

        case 'niver': case 'aniversario': {
            const dataNiver = args[0];
            if (!dataNiver || !dataNiver.includes('/')) return responder('🎂 Use: `/niver 25/12`');
            const alvo = m.message.extendedTextMessage?.contextInfo?.mentionedJid?.[0] || sender;
            const lista = aniversarios.get(from) || new Map();
            lista.set(alvo, dataNiver);
            aniversarios.set(from, lista);
            await sock.sendMessage(from, { text: `🎂 Aniversário de ${tag(alvo)} salvo para *${dataNiver}*!`, mentions: [alvo] }, { quoted: m });
            break;
        }

        case 'aniversarios': case 'nivers': {
            const lista = aniversarios.get(from);
            if (!lista || !lista.size) return responder('🎂 Nenhum aniversário cadastrado aqui.');
            const linhas = [...lista.entries()].map(([id, dt]) => `• ${dt} - ${tag(id)}`).join('\n');
            await sock.sendMessage(from, { text: `🎉 *ANIVERSARIANTES:*\n\n${linhas}`, mentions: [...lista.keys()] }, { quoted: m });
            break;
        }

        case 'lembrete': case 'lembrar': {
            const tempoStr = args[0]?.toLowerCase();
            const msgLembrete = args.slice(1).join(' ');
            if (!tempoStr || !msgLembrete) return responder('⏰ Use: `/lembrete 30min texto` ou `/lembrete 2h texto`');
            let ms = 0;
            if (tempoStr.endsWith('min')) ms = parseInt(tempoStr) * 60000;
            else if (tempoStr.endsWith('h')) ms = parseInt(tempoStr) * 3600000;
            else ms = parseInt(tempoStr) * 60000;
            if (isNaN(ms) || ms <= 0) return responder('❌ Tempo inválido! Ex: `10min` ou `2h`.');

            const userLemb = lembretesAtivos.get(sender) || [];
            const idTimer = setTimeout(async () => {
                await sock.sendMessage(from, { text: `⏰ *LEMBRETE* ${tag(sender)}:\n${msgLembrete}`, mentions: [sender] });
            }, ms);
            userLemb.push({ texto: msgLembrete, tempo: tempoStr, timer: idTimer });
            lembretesAtivos.set(sender, userLemb);
            await responder(`✅ Lembrete criado para daqui a *${tempoStr}*!`);
            break;
        }

        case 'lembretes': case 'meuslembretes': {
            const userLemb = lembretesAtivos.get(sender) || [];
            if (!userLemb.length) return responder('📭 Você não tem lembretes ativos.');
            await responder(`⏰ *SEUS LEMBRETES:*\n\n${userLemb.map((l, i) => `*${i + 1}.* (${l.tempo}) ${l.texto}`).join('\n')}`);
            break;
        }

        case 'cancelarlembrete': case 'rmlembrete': {
            const idx = parseInt(texto) - 1;
            const userLemb = lembretesAtivos.get(sender) || [];
            if (!userLemb[idx]) return responder('❌ Número inválido. Veja em `/lembretes`.');
            clearTimeout(userLemb[idx].timer);
            userLemb.splice(idx, 1);
            await responder('🗑️ Lembrete cancelado!');
            break;
        }

        case 'lista': case 'presenca': {
            if (!texto) return responder('📋 Use: `/lista Churrasco | 10` (o limite de vagas é opcional)');
            const [titulo, vagas] = texto.split('|').map(s => s.trim());
            listasPresenca.set(from, { titulo, vagas: parseInt(vagas) || 0, participantes: [] });
            await responder(`📋 *LISTA ABERTA: ${titulo}*\nVagas: ${vagas || 'Ilimitadas'}\n\nDigite \`/vou\` para entrar!`);
            break;
        }

        case 'vou': case 'euvou': {
            const l = listasPresenca.get(from);
            if (!l) return responder('❌ Nenhuma lista aberta no momento.');
            if (l.participantes.includes(sender)) return responder('✅ Você já está na lista!');
            if (l.vagas > 0 && l.participantes.length >= l.vagas) return responder('🚫 Lista lotada!');
            l.participantes.push(sender);
            const nomes = l.participantes.map((id, i) => `${i + 1}. ${tag(id)}`).join('\n');
            await sock.sendMessage(from, { text: `📋 *${l.titulo}*\n\n${nomes}`, mentions: l.participantes }, { quoted: m });
            break;
        }

        case 'naovou': {
            const l = listasPresenca.get(from);
            if (!l) return responder('❌ Nenhuma lista aberta.');
            l.participantes = l.participantes.filter(id => id !== sender);
            await responder('❌ Você saiu da lista.');
            break;
        }

        case 'fecharlista': case 'encerrarlista': {
            listasPresenca.delete(from);
            await responder('🔒 Lista de presença encerrada!');
            break;
        }

        case 'fazernick': case 'nick': case 'fontes': {
            if (!texto) return responder('✨ Use: `/fazernick Seu Nome`');
            const mapa = { a:'α', b:'в', c:'¢', d:'∂', e:'є', f:'ƒ', g:'g', h:'н', i:'ι', j:'נ', k:'к', l:'ℓ', m:'м', n:'η', o:'σ', p:'ρ', q:'q', r:'я', s:'ѕ', t:'т', u:'υ', v:'ν', w:'ω', x:'χ', y:'у', z:'z' };
            const estilizado = texto.toLowerCase().split('').map(c => mapa[c] || c).join('');
            await responder(`✨ *Nick gerado:*\n\n• ꧁${estilizado}꧂\n• ★彡[${texto}]彡★\n• 么 ${estilizado}`);
            break;
        }

        case 'tagme': case 'marcarme': {
            await sock.sendMessage(from, { text: `👋 Olá ${tag(sender)}!`, mentions: [sender] }, { quoted: m });
            break;
        }

        case 'wame': case 'linkzap': {
            const alvo = m.message.extendedTextMessage?.contextInfo?.mentionedJid?.[0] || sender;
            const num = alvo.split('@')[0];
            await responder(`📲 *Link direto:*\nhttps://wa.me{num}`);
            break;
        }
    }
}

module.exports = { comandosUtilidades, notasGrupo, listaAfk };
        case 'ytsearch': case 'yts': case 'yt': case 'buscayt': {
            if (!texto) return responder('🔎 Use: `/ytsearch nome da música`');
            const r = await yts(texto);
            const lista = r.videos.slice(0, 5).map((v, i) => `*${i + 1}.* ${v.title} (${v.timestamp})\n🔗 ${v.url}`).join('\n\n');
            await responder(`🎬 *RESULTADOS YOUTUBE:*\n\n${lista}`);
            break;
        }

        case 'play': case 'musica': case 'tocar': case 'ytmp3': {
            if (!texto) return responder('🎵 Use: `/play nome ou link`');
            await responder('⏳ Buscando e baixando áudio...');
            try {
                const r = await yts(texto);
                const video = r.videos[0];
                if (!video) return responder('❌ Música não encontrada.');
                const stream = ytdl(video.url, { filter: 'audioonly', quality: 'highestaudio' });
                const chunks = [];
                for await (const chunk of stream) chunks.push(chunk);
                await sock.sendMessage(from, {
                    audio: Buffer.concat(chunks),
                    mimetype: 'audio/mp4',
                    fileName: `${video.title}.mp3`
                }, { quoted: m });
            } catch { await responder('❌ Erro ao baixar o áudio do YouTube.'); }
            break;
        }

        case 'playvideo': case 'ytmp4': case 'ytvideo': {
            if (!texto) return responder('🎥 Use: `/playvideo nome ou link`');
            await responder('⏳ Buscando e baixando vídeo...');
            try {
                const r = await yts(texto);
                const video = r.videos[0];
                if (!video) return responder('❌ Vídeo não encontrado.');
                const stream = ytdl(video.url, { filter: 'audioandvideo', quality: 'lowest' });
                const chunks = [];
                for await (const chunk of stream) chunks.push(chunk);
                await sock.sendMessage(from, {
                    video: Buffer.concat(chunks),
                    caption: `🎬 *${video.title}*`
                }, { quoted: m });
            } catch { await responder('❌ Erro ao baixar o vídeo.'); }
            break;
        }

        case 'baixar': case 'download': case 'dl': case 'tiktok': case 'insta': case 'reels': {
            if (!texto.startsWith('http')) return responder('📥 Use: `/baixar <link do TikTok, Insta, X ou Kwai>`');
            await responder('⏳ Baixando vídeo...');
            try {
                const { data } = await axios.get(`https://tikwm.com{encodeURIComponent(texto)}`);
                if (data?.data?.play) {
                    await sock.sendMessage(from, { video: { url: data.data.play }, caption: '✅ Baixado!' }, { quoted: m });
                } else {
                    await responder('❌ Não foi possível baixar esse link agora.');
                }
            } catch { await responder('❌ Erro ao processar o link.'); }
            break;
        }

        case 'falar': case 'tts': case 'voz': {
            const q = m.message.extendedTextMessage?.contextInfo?.quotedMessage;
            const fala = texto || q?.conversation || q?.extendedTextMessage?.text;
            if (!fala) return responder('🗣️ Use: `/falar seu texto` ou responda uma mensagem.');
            const url = `https://google.com{encodeURIComponent(fala.slice(0, 200))}&tl=pt-BR&client=tw-ob`;
            await sock.sendMessage(from, { audio: { url }, mimetype: 'audio/mp4', ptt: true }, { quoted: m });
            break;
        }

        case 'tomp3': case 'mp3': case 'toaudio': {
            const q = m.message.extendedTextMessage?.contextInfo?.quotedMessage;
            const vid = m.message.videoMessage || q?.videoMessage;
            if (!vid) return responder('🎵 Responda a um vídeo com `/tomp3`!');
            const stream = await downloadContentFromMessage(vid, 'video');
            let buf = Buffer.from([]);
            for await (const c of stream) buf = Buffer.concat([buf, c]);
            const inF = `./v_${Date.now()}.mp4`, outF = `./a_${Date.now()}.mp3`;
            fs.writeFileSync(inF, buf);
            exec(`ffmpeg -i ${inF} -vn -acodec libmp3lame ${outF}`, async (err) => {
                if (!err && fs.existsSync(outF)) {
                    await sock.sendMessage(from, { audio: fs.readFileSync(outF), mimetype: 'audio/mp4' }, { quoted: m });
                }
                if (fs.existsSync(inF)) fs.unlinkSync(inF);
                if (fs.existsSync(outF)) fs.unlinkSync(outF);
            });
            break;
        }

        case 'notas': case 'anotacoes': {
            const lista = notasGrupo.get(from) || [];
            if (!lista.length) return responder('📭 Nenhuma anotação neste chat. Admins usam `/anotar texto`.');
            await responder(`📒 *ANOTAÇÕES:*\n\n${lista.map((n, i) => `*${i + 1}.* ${n}`).join('\n')}`);
            break;
        }

        case 'afk': case 'ausente': {
            listaAfk.set(sender, texto || 'Sem motivo informado');
            await responder(`💤 ${tag(sender)} agora está AFK: _${texto || 'Ausente'}_`);
            break;
        }

        case 'niver': case 'aniversario': {
            if (!texto) return responder('🎂 Use: `/niver 25/12`');
            const alvo = m.message.extendedTextMessage?.contextInfo?.mentionedJid?.[0] || sender;
            const mapa = aniversarios.get(from) || new Map();
            mapa.set(alvo, texto.split(' ')[0]);
            aniversarios.set(from, mapa);
            await responder(`🎉 Aniversário de ${tag(alvo)} salvo para *${texto.split(' ')[0]}*!`);
            break;
        }

        case 'aniversarios': case 'nivers': {
            const mapa = aniversarios.get(from);
            if (!mapa || !mapa.size) return responder('🎂 Nenhum aniversário cadastrado ainda.');
            const linhas = [...mapa.entries()].map(([id, data]) => `• ${tag(id)} — *${data}*`).join('\n');
            await sock.sendMessage(from, { text: `🎂 *ANIVERSARIANTES:*\n\n${linhas}`, mentions: [...mapa.keys()] }, { quoted: m });
            break;
        }

        case 'lembrete': case 'lembrar': {
            const tempoStr = args[0]?.toLowerCase() || '';
            const msgLembrete = args.slice(1).join(' ');
            const num = parseInt(tempoStr);
            if (!num || !msgLembrete) return responder('⏰ Use: `/lembrete 30min Estudar` ou `/lembrete 2h Reunião`');
            const ms = tempoStr.includes('h') ? num * 3600000 : num * 60000;
            const id = Date.now().toString().slice(-4);
            const timer = setTimeout(async () => {
                await sock.sendMessage(from, { text: `⏰ *LEMBRETE:* ${tag(sender)}\n📌 ${msgLembrete}`, mentions: [sender] });
                lembretesAtivos.delete(id);
            }, ms);
            lembretesAtivos.set(id, { sender, texto: msgLembrete, timer });
            await responder(`✅ Lembrete *#${id}* criado para daqui a *${tempoStr}*!`);
            break;
        }

        case 'lembretes': case 'meuslembretes': {
            const meus = [...lembretesAtivos.entries()].filter(([, v]) => v.sender === sender);
            if (!meus.length) return responder('📭 Você não tem lembretes ativos.');
            await responder(`⏰ *SEUS LEMBRETES:*\n\n${meus.map(([id, v]) => `*#${id}* — ${v.texto}`).join('\n')}`);
            break;
        }

        case 'cancelarlembrete': case 'rmlembrete': {
            const item = lembretesAtivos.get(texto.replace('#', '').trim());
            if (!item || item.sender !== sender) return responder('❌ Lembrete não encontrado.');
            clearTimeout(item.timer);
            lembretesAtivos.delete(texto.replace('#', '').trim());
            await responder('🗑️ Lembrete cancelado!');
            break;
        }

        case 'lista': case 'presenca': {
            if (!texto) return responder('📋 Use: `/lista Futebol Quinta | 10`');
            const [titulo, vagas] = texto.split('|').map(s => s.trim());
            listasPresenca.set(from, { titulo, vagas: parseInt(vagas) || 0, nomes: [] });
            await responder(`📋 *LISTA ABERTA: ${titulo.toUpperCase()}*\nVagas: ${vagas || 'Ilimitadas'}\n\nUse \`/vou\` para entrar ou \`/naovou\` para sair.`);
            break;
        }

        case 'vou': case 'euvou': {
            const l = listasPresenca.get(from);
            if (!l) return responder('❌ Nenhuma lista aberta. Crie com `/lista Título`.');
            if (!l.nomes.includes(sender)) l.nomes.push(sender);
            const txt = l.nomes.map((id, i) => `${i + 1}. ${tag(id)}`).join('\n');
            await sock.sendMessage(from, { text: `📋 *${l.titulo.toUpperCase()}*\n\n${txt}`, mentions: l.nomes }, { quoted: m });
            break;
        }

        case 'naovou': {
            const l = listasPresenca.get(from);
            if (!l) return responder('❌ Nenhuma lista aberta.');
            l.nomes = l.nomes.filter(id => id !== sender);
            await responder(`👋 ${tag(sender)} saiu da lista.`);
            break;
        }

        case 'fecharlista': case 'encerrarlista': {
            listasPresenca.delete(from);
            await responder('🔒 Lista de presença encerrada.');
            break;
        }

        case 'fazernick': case 'nick': case 'fontes': {
            if (!texto) return responder('✨ Use: `/fazernick Davi`');
            const estilos = [
                texto.toUpperCase().split('').join(' '),
                `꧁༒☬ ${texto} ☬༒꧂`,
                `★彡[${texto}]彡★`,
                `『${texto}』`
            ];
            await responder(`✨ *ESTILOS DE NICK:*\n\n${estilos.join('\n')}`);
            break;
        }

        case 'tagme': case 'marcarme': {
            await sock.sendMessage(from, { text: `👀 ${tag(sender)}`, mentions: [sender] }, { quoted: m });
            break;
        }

        case 'wame': case 'linkzap': {
            const alvo = m.message.extendedTextMessage?.contextInfo?.mentionedJid?.[0] || sender;
            const num = alvo.split('@')[0];
            await responder(`🔗 https://wa.me{num}`);
            break;
        }
    }
}

module.exports = { comandosUtilidades, notasGrupo };
