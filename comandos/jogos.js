const partidasForca = new Map();
const partidasQuiz = new Map();
const partidasVelha = new Map();

const palavrasForca = ['COMPUTADOR', 'ELEFANTE', 'BRASIL', 'ASTRONAUTA', 'CHOCOLATE', 'GUITARRA', 'CACHORRO', 'PROGRAMACAO'];
const perguntasQuiz = [
    { p: 'Qual é o maior planeta do Sistema Solar?', r: 'jupiter' },
    { p: 'Quantos estados tem o Brasil? (responda em número)', r: '26' },
    { p: 'Qual animal é conhecido como o rei da selva?', r: 'leao' },
    { p: 'Em que continente fica o Egito?', r: 'africa' },
    { p: 'Qual é a capital do Japão?', r: 'toquio' }
];

function normalizar(str) {
    return str.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').trim();
}

async function comandosJogos(sock, m, from, sender, comando, texto, args, responder) {
    switch (comando) {
        case 'ppt': {
            const opcoes = ['pedra', 'papel', 'tesoura'];
            const escolhaUser = normalizar(texto);
            if (!opcoes.includes(escolhaUser)) return responder('Escolha: `/ppt pedra`, `/ppt papel` ou `/ppt tesoura`');
            const escolhaBot = opcoes[Math.floor(Math.random() * 3)];

            let res = '🤝 *Empate!*';
            if (
                (escolhaUser === 'pedra' && escolhaBot === 'tesoura') ||
                (escolhaUser === 'papel' && escolhaBot === 'pedra') ||
                (escolhaUser === 'tesoura' && escolhaBot === 'papel')
            ) res = '🎉 *Você venceu!*';
            else if (escolhaUser !== escolhaBot) res = '🤖 *Eu venci!*';

            await responder(`Você: *${escolhaUser}*\nBot: *${escolhaBot}*\n\n${res}`);
            break;
        }

        case 'dado': {
            await responder(`🎲 O dado caiu no número: *${Math.floor(Math.random() * 6) + 1}*!`);
            break;
        }

        case 'moeda': {
            const lado = Math.random() < 0.5 ? 'Cara 🪙' : 'Coroa 👑';
            await responder(`A moeda caiu em: *${lado}*!`);
            break;
        }
        case 'forca': {
            let jogo = partidasForca.get(from);
            if (!jogo || texto === 'novo') {
                const palavra = palavrasForca[Math.floor(Math.random() * palavrasForca.length)];
                jogo = { palavra, acertos: [], erros: 0 };
                partidasForca.set(from, jogo);
                const oculta = palavra.split('').map(() => '_').join(' ');
                return responder(`😵 *JOGO DA FORCA INICIADO!*\n\nPalavra: \`${oculta}\`\nUse \`/forca <letra>\` para tentar!`);
            }

            const letra = normalizar(texto).toUpperCase();
            if (!letra || letra.length !== 1) return responder('Envie apenas uma letra! Ex: `/forca A`');
            if (jogo.acertos.includes(letra)) return responder(`A letra *${letra}* já foi usada!`);

            jogo.acertos.push(letra);
            if (!jogo.palavra.includes(letra)) jogo.erros++;

            const oculta = jogo.palavra.split('').map(l => (jogo.acertos.includes(l) ? l : '_')).join(' ');
            if (!oculta.includes('_')) {
                partidasForca.delete(from);
                return responder(`🎉 *PARABÉNS!* Você acertou a palavra: *${jogo.palavra}*!`);
            }
            if (jogo.erros >= 6) {
                partidasForca.delete(from);
                return responder(`💀 *FIM DE JOGO!* Você foi enforcado. A palavra era: *${jogo.palavra}*`);
            }

            await responder(`😵 *FORCA* (Erros: ${jogo.erros}/6)\n\nPalavra: \`${oculta}\`\nLetras usadas: ${jogo.acertos.join(', ')}`);
            break;
        }

        case 'quiz': {
            let q = partidasQuiz.get(from);
            if (!q || !texto) {
                q = perguntasQuiz[Math.floor(Math.random() * perguntasQuiz.length)];
                partidasQuiz.set(from, q);
                return responder(`🧠 *QUIZ:*\n${q.p}\n\nResponda usando: \`/quiz <sua resposta>\``);
            }

            if (normalizar(texto) === q.r) {
                partidasQuiz.delete(from);
                await responder(`✅ *RESPOSTA CORRETA!* Mandou bem!`);
            } else {
                await responder(`❌ Resposta errada! Tente novamente com \`/quiz <resposta>\` ou digite \`/quiz\` sem nada para trocar.`);
            }
            break;
        }

        case 'adedonha':
        case 'stop': {
            const letras = 'ABCDEFGHIJLMNOPQRSTUV';
            const letra = letras[Math.floor(Math.random() * letras.length)];
            await responder(
                `🛑 *ADEDONHA (STOP)*\n\n` +
                `🔤 *Letra sorteada:* *${letra}*\n` +
                `📋 *Temas:* Nome • País/Cidade • Fruta • Animal • Cor • Objeto`
            );
            break;
        }
        case 'velha': {
            let tab = partidasVelha.get(from);
            const pos = parseInt(texto) - 1;

            if (!tab || texto === 'novo' || isNaN(pos)) {
                tab = ['1️⃣', '2️⃣', '3️⃣', '4️⃣', '5️⃣', '6️⃣', '7️⃣', '8️⃣', '9️⃣'];
                partidasVelha.set(from, tab);
                const visual = `${tab[0]}${tab[1]}${tab[2]}\n${tab[3]}${tab[4]}${tab[5]}\n${tab[6]}${tab[7]}${tab[8]}`;
                return responder(`⭕ *JOGO DA VELHA (vs Bot)* ❌\n\n${visual}\n\nEscolha uma casa: \`/velha 1\` até \`9\``);
            }

            if (pos < 0 || pos > 8 || tab[pos] === '❌' || tab[pos] === '⭕') {
                return responder('❌ Posição inválida ou já ocupada!');
            }

            tab[pos] = '❌';
            const venceu = (s) => [
                [0,1,2],[3,4,5],[6,7,8],[0,3,6],[1,4,7],[2,5,8],[0,4,8],[2,4,6]
            ].some(([a,b,c]) => tab[a] === s && tab[b] === s && tab[c] === s);

            const desenhar = () => `${tab[0]}${tab[1]}${tab[2]}\n${tab[3]}${tab[4]}${tab[5]}\n${tab[6]}${tab[7]}${tab[8]}`;

            if (venceu('❌')) {
                partidasVelha.delete(from);
                return responder(`🎉 *VOCÊ VENCEU!*\n\n${desenhar()}`);
            }

            const livres = tab.map((v, i) => (v !== '❌' && v !== '⭕' ? i : null)).filter(v => v !== null);
            if (!livres.length) {
                partidasVelha.delete(from);
                return responder(`🤝 *DEU VELHA (EMPATE)!*\n\n${desenhar()}`);
            }

            const jogadaBot = livres[Math.floor(Math.random() * livres.length)];
            tab[jogadaBot] = '⭕';

            if (venceu('⭕')) {
                partidasVelha.delete(from);
                return responder(`🤖 *O BOT VENCEU!*\n\n${desenhar()}`);
            }

            await responder(`⭕ *JOGO DA VELHA* ❌\n\n${desenhar()}\n\nSua vez: \`/velha <número>\``);
            break;
        }
    }
}

module.exports = { comandosJogos };
