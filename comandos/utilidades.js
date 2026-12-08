const axios = require('axios');
const yts = require('yt-search');
const ytdl = require('@distube/ytdl-core');
const fs = require('fs');
const { exec } = require('child_process');
const { downloadContentFromMessage } = require('@whiskeysockets/baileys');

const notasGrupo = new Map();
const listaAfk = new Map();
const aniversarios = new Map();
const listasPresenca = new Map();
const lembretesAtivos = new Map();
const configAnti = new Map();

async function comandosUtilidades(sock, m, from, sender, comando, texto, args, responder) {
    const tag = (jid) => `@${jid.split('@')[0]}`;

    switch (comando) {
        case 'cep': {
            const cep = texto.replace(/\D/g, '');
            if (cep.length !== 8) return responder('📮 Use: /cep 30130010');
            try {
                const { data } = await axios.get(`https://viacep.com.br{cep}/json/`);
                if (data.erro) return responder('❌ CEP não encontrado.');
                await responder(`📍 *CEP ${data.cep}*\nRua: ${data.logradouro}\nBairro: ${data.bairro}\nCidade: ${data.localidade} - ${data.uf}`);
            } catch { await responder('❌ Erro ao buscar CEP.'); }
            break;
        }

        case 'ddd': {
            const ddd = texto.replace(/\D/g, '');
            if (ddd.length !== 2) return responder('📞 Use: /ddd 21');
            try {
                const { data } = await axios.get(`https://brasilapi.com.br{ddd}`);
                await responder(`📞 *DDD ${ddd} (${data.state})*\nCidades: ${data.cities.slice(0, 15).join(', ')}...`);
            } catch { await responder('❌ DDD não encontrado.'); }
            break;
        }

        case 'moedas': case 'dolar': case 'euro': case 'bitcoin': case 'cotacao': {
            try {
                const { data } = await axios.get('https://awesomeapi.com.br');
                await responder(`💰 *COTAÇÕES HOJE*\n\n🇺🇸 Dólar: R$ ${parseFloat(data.USDBRL.bid).toFixed(2)}\n🇪🇺 Euro: R$ ${parseFloat(data.EURBRL.bid).toFixed(2)}\n₿ Bitcoin: R$ ${parseFloat(data.BTCBRL.bid).toLocaleString('pt-BR')}`);
            } catch { await responder('❌ Erro ao buscar cotações.'); }
            break;
        }

        case 'converter': case 'conversao': {
            const [valor, de, para] = args;
            if (!valor || !de || !para) return responder('💱 Use: /converter 100 usd brl');
            try {
                const par = `${de.toUpperCase()}-${para.toUpperCase()}`;
                const { data } = await axios.get(`https://awesomeapi.com.br{par}`);
                const cot = parseFloat(data[`${de.toUpperCase()}${para.toUpperCase()}`].bid);
                await responder(`💱 ${valor} ${de.toUpperCase()} = *${(parseFloat(valor) * cot).toFixed(2)} ${para.toUpperCase()}*`);
            } catch { await responder('❌ Moedas inválidas.'); }
            break;
        }

        case 'clima': case 'tempo': case 'previsao': {
            if (!texto) return responder('🌦️ Use: /clima Rio de Janeiro');
            try {
                const { data } = await axios.get(`https://wttr.in{encodeURIComponent(texto)}?format=j1`);
                const c = data.current_condition[0];
                await responder(`🌍 *Clima em ${texto}*\n🌡️ Temp: ${c.temp_C}°C (Sensação: ${c.FeelsLikeC}°C)\n💧 Umidade: ${c.humidity}%`);
            } catch { await responder('❌ Cidade não encontrada.'); }
            break;
        }

        case 'feriados': case 'feriado': {
            try {
                const ano = new Date().getFullYear();
                const { data } = await axios.get(`https://brasilapi.com.br{ano}`);
                const lista = data.map(f => `• ${f.date.split('-').reverse().join('/')} - ${f.name}`).join('\n');
                await responder(`📅 *FERIADOS ${ano}:*\n\n${lista}`);
            } catch { await responder('❌ Erro ao buscar feriados.'); }
            break;
        }

        case 'wiki': case 'wikipedia': {
            if (!texto) return responder('📚 Use: /wiki Brasil');
            try {
                const { data } = await axios.get(`https://wikipedia.org{encodeURIComponent(texto)}`);
                await responder(`📖 *${data.title}*\n\n${data.extract}`);
            } catch { await responder('❌ Artigo não encontrado.'); }
            break;
        }

        case 'encurtar': case 'encurtarlink': {
            if (!texto.startsWith('http')) return responder('🔗 Use: /encurtar https://site.com');
            try {
                const { data } = await axios.get(`https://tinyurl.com{encodeURIComponent(texto)}`);
                await responder(`🔗 *Link encurtado:*\n${data}`);
            } catch { await responder('❌ Erro ao encurtar link.'); }
            break;
        }

        case 'calc': case 'calcular': case 'conta': {
            if (!texto) return responder('🧮 Use: /calc 25 * 4');
            try {
                const expr = texto.replace(/[^0-9+\-*/().% ]/g, '');
                const res = Function(`"use strict"; return (${expr})`)();
                await responder(`🧮 ${expr} = *${res}*`);
            } catch { await responder('❌ Conta inválida.'); }
            break;
        }

        case 'signo': case 'horoscopo': {
            const [dia, mes] = texto.split('/').map(Number);
            if (!dia || !mes || mes < 1 || mes > 12) return responder('♈ Use: /signo 25/12');
            const signos = [
                [20, 'Capricórnio ♑'], [19, 'Aquário ♒'], [20, 'Peixes ♓'], [20, 'Áries ♈'],
                [20, 'Touro ♉'], [20, 'Gêmeos ♊'], [22, 'Câncer ♋'], [22, 'Leão ♌'],
                [22, 'Virgem ♍'], [22, 'Libra ♎'], [21, 'Escorpião ♏'], [21, 'Sagitário ♐'], [31, 'Capricórnio ♑']
            ];
            const signo = dia <= signos[mes - 1][0] ? signos[mes - 1][1] : signos[mes][1];
            await responder(`✨ Seu signo é: *${signo}*`);
            break;
        }
        case 'ytsearch': case 'yts': case 'yt': case 'buscayt': {
            if (!texto) return responder('🔎 Use: /ytsearch nome da música');
            const r = await yts(texto);
            const lista = r.videos.slice(0, 5).map((v, i) => `*${i + 1}.* ${v.title} (${v.timestamp})\n🔗 ${v.url}`).join('\n\n');
            await responder(`🎬 *RESULTADOS YOUTUBE:*\n\n${lista}`);
            break;
        }

        case 'play': case 'musica': case 'tocar': case 'ytmp3': {
            if (!texto) return responder('🎵 Use: /play nome ou link');
            await responder('⏳ Buscando e baixando áudio...');
            try {
                const r = await yts(texto);
                const video = r.videos[0];
                if (!video) return responder('❌ Música não encontrada.');
                const stream = ytdl(video.url, { filter: 'audioonly', quality: 'highestaudio' });
                const chunks = [];
                for await (const chunk of stream) chunks.push(chunk);
                await sock.sendMessage(from, { audio: Buffer.concat(chunks), mimetype: 'audio/mp4', fileName: `${video.title}.mp3` }, { quoted: m });
            } catch { await responder('❌ Erro ao baixar o áudio.'); }
            break;
        }

        case 'playvideo': case 'ytmp4': case 'ytvideo': {
            if (!texto) return responder('🎥 Use: /playvideo nome ou link');
            await responder('⏳ Buscando e baixando vídeo...');
            try {
                const r = await yts(texto);
                const video = r.videos[0];
                if (!video) return responder('❌ Vídeo não encontrado.');
                const stream = ytdl(video.url, { filter: 'audioandvideo', quality: 'lowest' });
                const chunks = [];
                for await (const chunk of stream) chunks.push(chunk);
                await sock.sendMessage(from, { video: Buffer.concat(chunks), caption: `🎬 *${video.title}*` }, { quoted: m });
            } catch { await responder('❌ Erro ao baixar o vídeo.'); }
            break;
        }

        case 'baixar': case 'download': case 'dl': case 'tiktok': case 'insta': case 'reels': {
            if (!texto.startsWith('http')) return responder('📥 Use: /baixar <link>');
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
            if (!fala) return responder('🗣️ Use: /falar seu texto ou responda uma mensagem.');
            const url = `https://google.com{encodeURIComponent(fala.slice(0, 200))}&tl=pt-BR&client=tw-ob`;
            await sock.sendMessage(from, { audio: { url }, mimetype: 'audio/mp4', ptt: true }, { quoted: m });
            break;
        }

        case 'tomp3': case 'mp3': case 'toaudio': {
            const q = m.message.extendedTextMessage?.contextInfo?.quotedMessage;
            const vid = m.message.videoMessage || q?.videoMessage;
            if (!vid) return responder('🎵 Responda a um vídeo com /tomp3!');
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
        case 'antiapagar': {
            const atual = configAnti.get(from) || { antiapagar: false, antieditar: false };
            atual.antiapagar = args[0]?.toLowerCase() === 'on';
            configAnti.set(from, atual);
            await responder(`🕵️ Anti-apagar *${atual.antiapagar ? 'ATIVADO' : 'DESATIVADO'}*.`);
            break;
        }

        case 'antieditar': {
            const atual = configAnti.get(from) || { antiapagar: false, antieditar: false };
            atual.antieditar = args[0]?.toLowerCase() === 'on';
            configAnti.set(from, atual);
            await responder(`✏️ Anti-editar *${atual.antieditar ? 'ATIVADO' : 'DESATIVADO'}*.`);
            break;
        }

        case 'notas': case 'anotacoes': {
            const lista = notasGrupo.get(from) || [];
            if (!lista.length) return responder('📭 Nenhuma anotação neste chat. Admins usam /anotar texto.');
            await responder(`📒 *ANOTAÇÕES:*\n\n${lista.map((n, i) => `*${i + 1}.* ${n}`).join('\n')}`);
            break;
        }

        case 'afk': case 'ausente': {
            listaAfk.set(sender, texto || 'Sem motivo informado');
            await responder(`💤 ${tag(sender)} agora está AFK: _${texto || 'Ausente'}_`);
            break;
        }

        case 'niver': case 'aniversario': {
            if (!texto) return responder('🎂 Use: /niver 25/12');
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
            if (!num || !msgLembrete) return responder('⏰ Use: /lembrete 30min Estudar ou /lembrete 2h Reunião');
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
            const idBusca = texto.replace('#', '').trim();
            const item = lembretesAtivos.get(idBusca);
            if (!item || item.sender !== sender) return responder('❌ Lembrete não encontrado.');
            clearTimeout(item.timer);
            lembretesAtivos.delete(idBusca);
            await responder('🗑️ Lembrete cancelado!');
            break;
        }

        case 'lista': case 'presenca': {
            if (!texto) return responder('📋 Use: /lista Futebol Quinta | 10');
            const [titulo, vagas] = texto.split('|').map(s => s.trim());
            listasPresenca.set(from, { titulo, vagas: parseInt(vagas) || 0, nomes: [] });
            await responder(`📋 *LISTA ABERTA: ${titulo.toUpperCase()}*\nVagas: ${vagas || 'Ilimitadas'}\n\nUse /vou para entrar ou /naovou para sair.`);
            break;
        }

        case 'vou': case 'euvou': {
            const l = listasPresenca.get(from);
            if (!l) return responder('❌ Nenhuma lista aberta. Crie com /lista Título.');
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
            if (!texto) return responder('✨ Use: /fazernick Davi');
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

module.exports = { comandosUtilidades, notasGrupo, configAnti };
