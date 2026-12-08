const {
    default: makeWASocket,
    useMultiFileAuthState,
    DisconnectReason,
    fetchLatestBaileysVersion,
    makeCacheableSignalKeyStore
} = require('@whiskeysockets/baileys');
const pino = require('pino');
const fs = require('fs-extra');
const path = require('path');
const http = require('http');

let ultimoCodigo = 'Aguardando geração... Recarregue a página em 5 segundos.';
let statusBot = 'Desconectado';

http.createServer((req, res) => {
    res.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8' });
    res.end(`
        <body style="font-family:sans-serif;text-align:center;padding:40px;background:#111;color:#fff;">
            <h2>🤖 Bot WhatsApp Online</h2>
            <p>Status: <b>${statusBot}</b></p>
            <div style="font-size:32px;letter-spacing:4px;background:#222;padding:20px;border-radius:12px;margin:20px auto;max-width:320px;">
                ${ultimoCodigo}
            </div>
            <button onclick="location.reload()" style="padding:12px 24px;font-size:16px;border-radius:8px;cursor:pointer;">🔄 Atualizar Código</button>
        </body>
    `);
}).listen(process.env.PORT || 8000);

const { comandosFigurinhas } = require('./comandos/figurinhas');
const { comandosBrincadeiras } = require('./comandos/brincadeiras');
const { comandosJogos } = require('./comandos/jogos');
const { comandosUtilidades } = require('./comandos/utilidades');
const { comandosAdmin, getConfig, mutados } = require('./comandos/admin');
const { comandosInfo, registrarBotAtivo } = require('./comandos/info');

const PREFIXOS = ['/', '!', '.', '#', '-', '*', '$', '+', '&', '%', '?', '~', '^', '='];
if (!fs.existsSync('./sessoes')) fs.mkdirSync('./sessoes');
const aguardandoNumero = new Map();

async function iniciarSessao(pastaSessao, numeroParaParear = null, jidSolicitante = null, sockPrincipal = null) {
    const caminho = path.join('./sessoes', pastaSessao);
    fs.ensureDirSync(caminho);
    const { state, saveCreds } = await useMultiFileAuthState(caminho);
    const { version } = await fetchLatestBaileysVersion();

    const sock = makeWASocket({
        version,
        logger: pino({ level: 'silent' }),
        printQRInTerminal: false,
        auth: {
            creds: state.creds,
            keys: makeCacheableSignalKeyStore(state.keys, pino({ level: 'silent' }))
        },
        browser: ['Ubuntu', 'Chrome', '20.0.04']
    });

    if (!sock.authState.creds.registered && numeroParaParear) {
        const numLimpo = numeroParaParear.replace(/[^0-9]/g, '');
        setTimeout(async () => {
            try {
                const code = await sock.requestPairingCode(numLimpo);
                if (pastaSessao === 'principal') ultimoCodigo = code;
                console.log(`\n==============================\n🔑 CÓDIGO DE PAREAMENTO: ${code}\n==============================\n`);
                if (sockPrincipal && jidSolicitante) {
                    await sockPrincipal.sendMessage(jidSolicitante, { text: `🔑 *CÓDIGO DE PAREAMENTO:* ${code}` });
                }
            } catch (err) {
                console.error('Erro ao gerar código:', err);
            }
        }, 4000);
    }

    sock.ev.on('creds.update', saveCreds);

    sock.ev.on('connection.update', (update) => {
        const { connection, lastDisconnect } = update;
        if (connection === 'close') {
            if (pastaSessao === 'principal') statusBot = 'Reconectando...';
            const statusCode = lastDisconnect?.error?.output?.statusCode;
            if (statusCode !== DisconnectReason.loggedOut) {
                iniciarSessao(pastaSessao, numeroParaParear);
            } else {
                fs.emptyDirSync(caminho);
                iniciarSessao(pastaSessao, numeroParaParear);
            }
        } else if (connection === 'open') {
            if (pastaSessao === 'principal') {
                statusBot = 'Conectado ✅';
                ultimoCodigo = 'CONECTADO!';
            }
            const jidBot = sock.user.id.split(':')[0] + '@s.whatsapp.net';
            if (registrarBotAtivo) registrarBotAtivo(jidBot, true);
            console.log(`✅ Sessão [${pastaSessao}] conectada!`);
            if (sockPrincipal && jidSolicitante) {
                sockPrincipal.sendMessage(jidSolicitante, { text: '✅ *Bot conectado no seu número!*' });
            }
        }
    });

    sock.ev.on('messages.upsert', async ({ messages }) => {
        const m = messages[0];
        if (!m.message) return;

        const from = m.key.remoteJid;
        const isGroup = from.endsWith('@g.us');
        const myJid = sock.user.id.split(':')[0] + '@s.whatsapp.net';
        const sender = m.key.fromMe ? myJid : (isGroup ? m.key.participant : from);
        const body = m.message.conversation || m.message.extendedTextMessage?.text || m.message.imageMessage?.caption || m.message.videoMessage?.caption || '';

        if (m.key.fromMe && !PREFIXOS.some(p => body.startsWith(p)) && !aguardandoNumero.has(from)) return;

        const responder = (txt, mentions = []) => sock.sendMessage(from, { text: txt, mentions }, { quoted: m });

        if (!isGroup && aguardandoNumero.has(from) && !PREFIXOS.some(p => body.startsWith(p))) {
            const numLimpo = body.replace(/[^0-9]/g, '');
            if (numLimpo.length >= 12) {
                aguardandoNumero.delete(from);
                await responder('⏳ Gerando código de 8 dígitos...');
                iniciarSessao(numLimpo, numLimpo, from, sock);
            } else {
                await responder('⚠️ Envie com DDI e DDD juntos. Ex: *5521988887777*');
            }
            return;
        }

        let cfg = null;
        let isAdmin = false;
        let groupMetadata = null;
        if (isGroup) {
            cfg = getConfig(from);
            groupMetadata = await sock.groupMetadata(from);
            const admins = groupMetadata.participants.filter(p => p.admin).map(p => p.id);
            isAdmin = admins.includes(sender);

            if (!m.key.fromMe && mutados.get(from)?.has(sender)) return sock.sendMessage(from, { delete: m.key });
            if (!m.key.fromMe && cfg.antilink && !isAdmin && /(https?:\/\/|chat\.whatsapp\.com)/i.test(body)) {
                return sock.sendMessage(from, { delete: m.key });
            }
            if (cfg.autosticker && (m.message.imageMessage || m.message.videoMessage) && !PREFIXOS.some(p => body.startsWith(p))) {
                return comandosFigurinhas(sock, m, from, sender, 's', '', [], responder);
            }
        }

        const prefixoUsado = PREFIXOS.find(p => body.startsWith(p));
        if (!prefixoUsado) return;

        const args = body.slice(prefixoUsado.length).trim().split(/ +/);
        const comando = args.shift().toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '');
        const texto = args.join(' ');

        if (isGroup && cfg) {
            if (!cfg.botAtivo && comando !== 'bot') return;
            if (cfg.soadm && !isAdmin) return;
        }

        const foiInfo = await comandosInfo(sock, m, from, sender, comando, texto, args, groupMetadata, responder, iniciarSessao, aguardandoNumero);
        if (foiInfo) return;

        await comandosAdmin(sock, m, from, sender, comando, texto, args, responder);
        await comandosFigurinhas(sock, m, from, sender, comando, texto, args, responder);
        await comandosBrincadeiras(sock, m, from, sender, comando, texto, args, responder);
        await comandosJogos(sock, m, from, sender, comando, texto, args, responder);
        await comandosUtilidades(sock, m, from, sender, comando, texto, args, responder);
    });
}

async function iniciarTudo() {
    const NUMERO_PRINCIPAL = process.env.NUMERO_BOT || '5521987840357';
    await iniciarSessao('principal', NUMERO_PRINCIPAL);

    const pastas = fs.readdirSync('./sessoes');
    for (const pasta of pastas) {
        if (pasta !== 'principal') iniciarSessao(pasta);
    }
}

iniciarTudo();
