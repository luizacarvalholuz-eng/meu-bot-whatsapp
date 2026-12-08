const { Sticker, StickerTypes } = require('wa-sticker-formatter');
const { downloadContentFromMessage } = require('@whiskeysockets/baileys');
const { createCanvas, loadImage } = require('canvas');
const Jimp = require('jimp');
const GIFEncoder = require('gif-encoder-2');
const axios = require('axios');
const fs = require('fs');
const { exec } = require('child_process');

const pacotesUsuarios = new Map();

async function obterMidia(m) {
    const quoted = m.message.extendedTextMessage?.contextInfo?.quotedMessage;
    const msg = m.message.imageMessage ? { type: 'image', data: m.message.imageMessage }
              : m.message.videoMessage ? { type: 'video', data: m.message.videoMessage }
              : quoted?.imageMessage ? { type: 'image', data: quoted.imageMessage }
              : quoted?.videoMessage ? { type: 'video', data: quoted.videoMessage }
              : quoted?.stickerMessage ? { type: 'sticker', data: quoted.stickerMessage }
              : null;
    if (!msg) return null;
    const stream = await downloadContentFromMessage(msg.data, msg.type);
    let buffer = Buffer.from([]);
    for await (const chunk of stream) buffer = Buffer.concat([buffer, chunk]);
    return { buffer, type: msg.type };
}

function gerarCanvasTexto(texto, fundo, corTexto, contorno = false) {
    const canvas = createCanvas(512, 512);
    const ctx = canvas.getContext('2d');
    if (fundo !== 'transparent') {
        ctx.fillStyle = fundo;
        ctx.fillRect(0, 0, 512, 512);
    }
    ctx.fillStyle = corTexto;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.font = 'bold 68px Sans-Serif';

    const palavras = texto.split(' ');
    const linhas = [];
    let atual = '';
    for (let p of palavras) {
        if (ctx.measureText(atual + p).width > 450) {
            linhas.push(atual.trim());
            atual = p + ' ';
        } else {
            atual += p + ' ';
        }
    }
    linhas.push(atual.trim());

    let y = 256 - ((linhas.length - 1) * 80) / 2;
    for (let l of linhas) {
        if (contorno) {
            ctx.strokeStyle = '#000000';
            ctx.lineWidth = 10;
            ctx.strokeText(l, 256, y);
        }
        ctx.fillText(l, 256, y);
        y += 80;
    }
    return canvas.toBuffer('image/png');
}

async function comandosFigurinhas(sock, m, from, sender, comando, texto, args, responder) {
    const enviarFig = async (buffer, pack = 'Bot WhatsApp', author = 'Figurinhas', tipo = StickerTypes.FULL) => {
        const sticker = new Sticker(buffer, { pack, author, type, quality: 60 });
        await sock.sendMessage(from, await sticker.toMessage(), { quoted: m });
    };

    switch (comando) {
        case 's': case 'f': case 'fig': case 'figurinha': case 'sticker': {
            const tipo = (texto.includes('recortada') || texto.includes('crop')) ? StickerTypes.CROPPED : StickerTypes.FULL;
            const midia = await obterMidia(m);
            if (!midia) return responder('🖼️ Envie ou responda uma foto/vídeo com `/s`!');
            await enviarFig(midia.buffer, 'Bot WhatsApp', 'Figurinhas', tipo);
            break;
        }

        case 'toimg': case 'togif': {
            const midia = await obterMidia(m);
            if (!midia || midia.type !== 'sticker') return responder('Responda uma figurinha!');
            const inFile = `./temp_${Date.now()}.webp`;
            const outFile = `./temp_${Date.now()}.${comando === 'togif' ? 'mp4' : 'png'}`;
            fs.writeFileSync(inFile, midia.buffer);
            exec(`ffmpeg -i ${inFile} ${outFile}`, async (err) => {
                if (!err && fs.existsSync(outFile)) {
                    const buf = fs.readFileSync(outFile);
                    await sock.sendMessage(from, comando === 'togif' ? { video: buf, gifPlayback: true } : { image: buf }, { quoted: m });
                }
                if (fs.existsSync(inFile)) fs.unlinkSync(inFile);
                if (fs.existsSync(outFile)) fs.unlinkSync(outFile);
            });
            break;
        }

        case 'take': case 'rename': case 'roubar': {
            const midia = await obterMidia(m);
            if (!midia || midia.type !== 'sticker') return responder('Responda uma figurinha com `/take Pacote | Autor`');
            const [pack, author] = texto.split('|').map(s => s.trim());
            await enviarFig(midia.buffer, pack || 'Meu Pacote', author || 'Bot');
            break;
        }

        case 'ttp': {
            if (!texto) return responder('Ex: `/ttp bom dia`');
            await enviarFig(gerarCanvasTexto(texto, 'transparent', '#FFFFFF', true), 'TTP', 'Bot');
            break;
        }
        case 'attp': {
            if (!texto) return responder('Ex: `/attp sextou`');
            const encoder = new GIFEncoder(512, 512);
            encoder.start(); encoder.setRepeat(0); encoder.setDelay(120); encoder.setTransparent(0x000000);
            const canvas = createCanvas(512, 512);
            const ctx = canvas.getContext('2d');
            for (let cor of ['#FF0000', '#00FF00', '#0000FF', '#FFFF00', '#FF00FF', '#00FFFF']) {
                ctx.clearRect(0, 0, 512, 512);
                ctx.font = 'bold 65px Sans-Serif'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
                ctx.strokeStyle = '#000000'; ctx.lineWidth = 8; ctx.strokeText(texto, 256, 256);
                ctx.fillStyle = cor; ctx.fillText(texto, 256, 256);
                encoder.addFrame(ctx);
            }
            encoder.finish();
            await enviarFig(encoder.out.getData(), 'ATTP', 'Bot');
            break;
        }

        case 'brat': case 'bratbranco': case 'bratrosa': case 'bratpreto': case 'bratvinho': case 'bratazul': {
            if (!texto) return responder(`Ex: /${comando} hoje não`);
            const temas = {
                brat: ['#8ACE00', '#000000'], bratbranco: ['#FFFFFF', '#000000'], bratrosa: ['#FF69B4', '#000000'],
                bratpreto: ['#000000', '#FFFFFF'], bratvinho: ['#5E1914', '#FFFFFF'], bratazul: ['#1E90FF', '#FFFFFF']
            };
            const [bg, fg] = temas[comando];
            await enviarFig(gerarCanvasTexto(texto.toLowerCase(), bg, fg, false), 'Brat', 'Bot');
            break;
        }

        case 'bratanimado': {
            if (!texto) return responder('Ex: `/bratanimado hoje não`');
            const encoder = new GIFEncoder(512, 512);
            encoder.start(); encoder.setRepeat(0); encoder.setDelay(350);
            const canvas = createCanvas(512, 512);
            const ctx = canvas.getContext('2d');
            let acc = '';
            for (let p of texto.toLowerCase().split(' ')) {
                acc += p + ' ';
                ctx.fillStyle = '#8ACE00'; ctx.fillRect(0, 0, 512, 512);
                ctx.fillStyle = '#000000'; ctx.font = 'bold 60px Sans-Serif'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
                ctx.fillText(acc.trim(), 256, 256);
                encoder.addFrame(ctx);
            }
            encoder.finish();
            await enviarFig(encoder.out.getData(), 'Brat', 'Bot');
            break;
        }

        case 'redonda': {
            const midia = await obterMidia(m);
            if (!midia || midia.type !== 'image') return responder('Envie/responda uma foto com `/redonda`!');
            const img = await Jimp.read(midia.buffer);
            img.resize(512, 512).circle();
            await enviarFig(await img.getBufferAsync(Jimp.MIME_PNG), 'Redonda', 'Bot');
            break;
        }

        case 'emojimix': {
            const emojis = texto.split('+').map(e => e.trim());
            if (emojis.length < 2) return responder('Use: `/emojimix 😂+🔥`');
            try {
                const u1 = emojis[0].codePointAt(0).toString(16);
                const u2 = emojis[1].codePointAt(0).toString(16);
                const link = 'https://gstatic.com' + u1 + '/u' + u1 + '_u' + u2 + '.png';
                const res = await axios.get(link, { responseType: 'arraybuffer' });
                await enviarFig(Buffer.from(res.data), 'EmojiMix', 'Bot');
            } catch {
                await responder('❌ Não deu para misturar esses emojis.');
            }
            break;
        }

        case 'qc': {
            const q = m.message.extendedTextMessage?.contextInfo?.quotedMessage;
            const msgTxt = q?.conversation || q?.extendedTextMessage?.text || texto;
            if (!msgTxt) return responder('Responda uma mensagem com `/qc`!');
            await enviarFig(gerarCanvasTexto(`"${msgTxt}"`, '#1F2C34', '#FFFFFF', false), 'Quote', 'Bot');
            break;
        }

        case 'addpacote': {
            const midia = await obterMidia(m);
            if (!midia || midia.type !== 'sticker') return responder('Responda uma figurinha!');
            const lista = pacotesUsuarios.get(sender) || [];
            lista.push(midia.buffer);
            pacotesUsuarios.set(sender, lista);
            await responder(`✅ Adicionada! Total: *${lista.length}*`);
            break;
        }

        case 'limparpacote':
            pacotesUsuarios.delete(sender);
            await responder('🗑️ Pacote esvaziado.');
            break;

        case 'pacote': {
            const lista = pacotesUsuarios.get(sender) || [];
            if (!lista.length) return responder('Seu pacote está vazio!');
            for (let buf of lista) await enviarFig(buf, texto || 'Meu Pacote', 'Bot');
            break;
        }

        case 'wasted': case 'preso': case 'rip': case 'procurado':
        case 'desfoque': case 'pixel': case 'inverter': case 'cinza':
        case 'sepia': case 'espelho': case 'triste': case 'brilho': case 'contraste': {
            const midia = await obterMidia(m);
            if (!midia || midia.type !== 'image') return responder(`Envie/responda uma foto com /${comando}!`);
            const img = await Jimp.read(midia.buffer);
            img.resize(512, 512);

            if (comando === 'desfoque') img.blur(8);
            if (comando === 'pixel') img.pixelate(16);
            if (comando === 'inverter') img.invert();
            if (comando === 'cinza' || comando === 'wasted') img.greyscale();
            if (comando === 'sepia') img.sepia();
            if (comando === 'espelho') img.mirror(true, false);
            if (comando === 'triste') img.greyscale().color([{ apply: 'blue', params: [60] }]);
            if (comando === 'brilho') img.brightness(0.4);
            if (comando === 'contraste') img.contrast(0.5);

            let finalBuffer = await img.getBufferAsync(Jimp.MIME_PNG);
            if (['wasted', 'preso', 'rip', 'procurado'].includes(comando)) {
                const canvas = createCanvas(512, 512);
                const ctx = canvas.getContext('2d');
                ctx.drawImage(await loadImage(finalBuffer), 0, 0, 512, 512);
                if (comando === 'wasted') {
                    ctx.fillStyle = 'rgba(0,0,0,0.5)'; ctx.fillRect(0, 200, 512, 110);
                    ctx.fillStyle = '#FF0000'; ctx.font = 'bold 70px Sans-Serif'; ctx.textAlign = 'center';
                    ctx.fillText('WASTED', 256, 280);
                } else if (comando === 'preso') {
                    ctx.fillStyle = '#333333';
                    for (let x = 40; x < 512; x += 65) ctx.fillRect(x, 0, 18, 512);
                } else if (comando === 'rip') {
                    ctx.fillStyle = 'rgba(0,0,0,0.6)'; ctx.fillRect(0, 380, 512, 132);
                    ctx.fillStyle = '#FFFFFF'; ctx.font = 'bold 60px Serif'; ctx.textAlign = 'center';
                    ctx.fillText('✝ R.I.P. ✝', 256, 465);
                } else if (comando === 'procurado') {
                    ctx.strokeStyle = '#8B4513'; ctx.lineWidth = 30; ctx.strokeRect(0, 0, 512, 512);
                    ctx.fillStyle = '#8B4513'; ctx.font = 'bold 55px Serif'; ctx.textAlign = 'center';
                    ctx.fillText('PROCURADO', 256, 75);
                }
                finalBuffer = canvas.toBuffer('image/png');
            }

            if (texto.includes('fig')) await enviarFig(finalBuffer, comando.toUpperCase(), 'Bot');
            else await sock.sendMessage(from, { image: finalBuffer }, { quoted: m });
            break;
        }
    }
}

module.exports = { comandosFigurinhas };
