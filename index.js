const {
    default: makeWASocket,
    useMultiFileAuthState,
    DisconnectReason,
    fetchLatestBaileysVersion,
    makeCacheableSignalKeyStore
} = require('@whiskeysockets/baileys');
const pino = require('pino');
const readline = require('readline');
const fs = require('fs-extra');
const path = require('path');

// Importa todos os módulos da pasta ./comandos/
const { comandosFigurinhas } = require('./comandos/figurinhas');
const { comandosBrincadeiras, registrarMensagem } = require('./comandos/brincadeiras');
const { comandosJogos, verificarRespostaJogo } = require('./comandos/jogos');
const {
    comandosUtilidades,
    registrarCacheMensagem,
    monitorarApagadasEEditadas,
    verificarAFK,
    iniciarLoopLembretes
} = require('./comandos/utilidades');
const {
    comandosAdmin,
    filtroAdminMensagens,
    monitorarParticipantesAdmin,
    iniciarAgendamentosAdmin
} = require('./comandos/admin');
const { comandosInfo, registrarBotAtivo } = require('./comandos/info');

// Prefixos aceitos pelo bot
const PREFIXOS = ['/', '!', '.', '#', '-', '*', '$', '+', '&', '%', '?', '~', '^', '='];

// Cria pasta de sessões se não existir
if (!fs.existsSync('./sessoes')) fs.mkdirSync('./sessoes');

// Controle de estado para o comando /conectar no privado
const aguardandoNumero = new Map();

const rl = readline.createInterface({ input: process.stdin, output: process.stdout });
const question = (text) => new Promise((resolve) => rl.question(text, resolve));

async function iniciarSessao(pastaSessao, numeroParaParear = null, jidSolicitante = null, sockPrincipal = null) {
    const caminho = path.join('./sessoes', pastaSessao);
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

    // Gera código de pareamento de 8 dígitos
    if (!sock.authState.creds.registered) {
        if (!numeroParaParear && pastaSessao === 'principal') {
            numeroParaParear = await question('\nDigite o número do bot principal com 55 + DDD + número (ex: 5521999999999): ');
        }
        if (numeroParaParear) {
            const numLimpo = numeroParaParear.replace(/[^0-9]/g, '');
            setTimeout(async () => {
                try {
                    const code = await sock.requestPairingCode(numLimpo);
                    const msgCodigo = `🔑 *CÓDIGO DE PAREAMENTO:* \`${code}\`\n\n1. Abra o WhatsApp\n2. Vá em *Dispositivos conectados* → *Conectar dispositivo*\n3. Toque em *Conectar com número de telefone* e digite o código acima.`;
                    console.log(`\n${msgCodigo}\n`);
                    if (sockPrincipal && jidSolicitante) {
                        await sockPrincipal.sendMessage(jidSolicitante, { text: msgCodigo });
                    }
                } catch (err) {
                    console.error('Erro ao gerar código:', err);
                    if (sockPrincipal && jidSolicitante) {
                        await sockPrincipal.sendMessage(jidSolicitante, { text: '❌ Erro ao gerar código. Verifique se digitou com 55 + DDD + número.' });
                    }
                }
            }, 3000);
        }
    }

    sock.ev.on('creds.update', saveCreds);

    sock.ev.on('connection.update', (update) => {
        const { connection, lastDisconnect } = update;
        if (connection === 'close') {
            const statusCode = lastDisconnect?.error?.output?.statusCode;
            if (statusCode !== DisconnectReason.loggedOut) {
                iniciarSessao(pastaSessao);
            } else {
                fs.removeSync(caminho);
            }
        } else if (connection === 'open') {
            const jidBot = sock.user.id.split(':')[0] + '@s.whatsapp.net';
            registrarBotAtivo(jidBot, true);
            console.log(`✅ Sessão [${pastaSessao}] conectada e online!`);
            if (sockPrincipal && jidSolicitante) {
                sockPrincipal.sendMessage(jidSolicitante, { text: '✅ *Bot conectado no seu número!* Adicione ele em um grupo e mande */menu*.' });
            }
        }
    });

    // Inicia tarefas em segundo plano apenas na sessão principal
    if (pastaSessao === 'principal') {
        iniciarLoopLembretes(sock);
        iniciarAgendamentosAdmin(sock);
    }

    // Eventos de edição/exclusão e entrada/saída de membros
    sock.ev.on('messages.update', (updates) => monitorarApagadasEEditadas(sock, updates));
    sock.ev.on('group-participants.update', (anu) => monitorarParticipantesAdmin(sock, anu));

    // Leitura de mensagens
    sock.ev.on('messages.upsert', async ({ messages }) => {
        const m = messages[0];
        if (!m.message || m.key.fromMe) return;

        const from = m.key.remoteJid;
        const isGroup = from.endsWith('@g.us');
        const sender = isGroup ? m.key.participant : from;

        const body = m.message.conversation ||
                     m.message.extendedTextMessage?.text ||
                     m.message.imageMessage?.caption ||
                     m.message.videoMessage?.caption || '';

        const responder = (txt, mentions = []) => sock.sendMessage(from, { text: txt, mentions }, { quoted: m });

        // Fluxo de resposta para o comando /conectar no privado
        if (!isGroup && aguardandoNumero.has(from) && !PREFIXOS.some(p => body.startsWith(p))) {
            const numLimpo = body.replace(/[^0-9]/g, '');
            if (numLimpo.length >= 12) {
                aguardandoNumero.delete(from);
                await responder('⏳ Gerando seu código de 8 dígitos, aguarde 3 segundos...');
                iniciarSessao(numLimpo, numLimpo, from, sock);
            } else {
                await responder('⚠️ Número inválido. Envie com DDI e DDD tudo junto. Ex: *5521988887777*');
            }
            return;
        }

        // Registra cache (anti-apagar/editar), contagem de mensagens (rank) e verifica AFK
        registrarCacheMensagem(m);
        registrarMensagem(from, sender);
        await verificarAFK(sock, m, from, sender, responder);

        // Verifica permissões de admin se for grupo
        let isAdmin = false;
        let isBotAdmin = false;
        let groupMetadata = null;
        if (isGroup) {
            groupMetadata = await sock.groupMetadata(from);
            const admins = groupMetadata.participants.filter(p => p.admin).map(p => p.id);
            isAdmin = admins.includes(sender);
            isBotAdmin = admins.includes(sock.user.id.split(':')[0] + '@s.whatsapp.net');
        }

        // Aplica filtros de moderação (anti-link, anti-palavra, mute, captcha, flood, respostas automáticas)
        const { bloqueado, cfg } = await filtroAdminMensagens(sock, m, from, sender, body, isAdmin, isBotAdmin, responder);
        if (bloqueado) return;

        // Auto-sticker se ativado no grupo
        if (isGroup && cfg?.autosticker && (m.message.imageMessage || m.message.videoMessage) && !PREFIXOS.some(p => body.startsWith(p))) {
            await comandosFigurinhas(sock, m, from, sender, 's', '', [], responder);
            return;
        }

        // Verifica se a mensagem é uma resposta a um jogo ativo (forca, quiz, velha, matemática, etc.)
        const acertouJogo = await verificarRespostaJogo(sock, m, from, sender, body, responder);
        if (acertouJogo) return;

        // Verifica se a mensagem começa com algum prefixo válido
        const prefixoUsado = PREFIXOS.find(p => body.startsWith(p));
        if (!prefixoUsado) return;

        const args = body.slice(prefixoUsado.length).trim().split(/ +/);
        const comando = args.shift().toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '');
        const texto = args.join(' ');

        // Regras de bloqueio do grupo (/bot off, /soadm on, /bloqcmd)
        if (isGroup && cfg) {
            if (!cfg.botAtivo && comando !== 'bot') return;
            if (cfg.soadm && !isAdmin) return;
            if (cfg.cmdsBloqueados?.includes(comando)) return;
        }

        // Roteia o comando para os módulos
        const foiInfo = await comandosInfo(sock, m, from, sender, comando, texto, args, groupMetadata, responder, iniciarSessao, aguardandoNumero);
        if (foiInfo) return;

        const foiAdmin = await comandosAdmin(sock, m, from, sender, comando, texto, args, isAdmin, isBotAdmin, groupMetadata, responder);
        if (foiAdmin) return;

        await comandosFigurinhas(sock, m, from, sender, comando, texto, args, responder);
        await comandosBrincadeiras(sock, m, from, sender, comando, texto, args, groupMetadata, responder);
        await comandosJogos(sock, m, from, sender, comando, texto, args, responder);
        await comandosUtilidades(sock, m, from, sender, comando, texto, args, isAdmin, responder);
    });
}

// Inicia a sessão principal e religa automaticamente todos os sub-bots salvos
async function iniciarTudo() {
    // Se quiser fixar o número principal para não precisar digitar no terminal, preencha abaixo (ex: '5521999999999')
    const NUMERO_PRINCIPAL = '';
    await iniciarSessao('principal', NUMERO_PRINCIPAL || null);

    const pastas = fs.readdirSync('./sessoes');
    for (const pasta of pastas) {
        if (pasta !== 'principal') {
            console.log(`🔄 Religando sub-bot: ${pasta}`);
            iniciarSessao(pasta);
        }
    }
}

iniciarTudo();
