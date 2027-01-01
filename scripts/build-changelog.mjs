// scripts/build-changelog.mjs
// A versão do jogo e o changelog, tirados do próprio histórico do git.
//
// A versão anda um décimo a cada dez commits (dez commits = 0.1), como o dono pediu: com 299 commits o jogo está
// na 2.9 e o commit 300 abre a 3.0.
//
// Roda à mão (`npm run changelog`) e o resultado é COMMITADO. Não dá para gerar no build da Vercel: ela clona o
// repositório raso, e `git log` lá não enxerga o histórico inteiro.
import { execFileSync } from 'node:child_process';
import { writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const git = (...args) => execFileSync('git', args, { cwd: root, encoding: 'utf8' });

/** Commits por décimo de versão. */
const COMMITS_PER_STEP = 10;
/** O changelog mostra as notas mais recentes; o resto vira "e mais N mudanças". */
const ENTRIES_SHOWN = 120;

const versionOf = (count) => (Math.floor(count / COMMITS_PER_STEP) / 10).toFixed(1);

// Do mais antigo para o mais novo, para o número da versão crescer junto com o histórico.
const raw = git('log', '--no-merges', '--reverse', '--date=short', '--pretty=%H%x1f%ad%x1f%s%x1f%b%x1e').split('\x1e');
const commits = raw.map((block) => block.trim()).filter(Boolean).map((block) => {
  const [hash, date, subject, body] = block.split('\x1f');
  return { hash, date, subject, body: (body ?? '').trim() };
});

/** Linhas de rodapé de commit (assinaturas, sessões, e-mails) que não são nota de release. */
const TRAILER_LINE = /^(co-authored-by|claude-session|signed-off-by|generated with|refs|reviewed-by|🤖)/i;

/** O título e a frase de cada nota: o assunto do commit sem o prefixo, e a primeira frase do corpo sem trailers. */
/** Commits de controle do changelog (registrando notas) não são nota de release para o jogador. */
const META_HASHES = new Set([
  '09399779cba8dd1ddf2b52f84f03bb96e2dcb1de',
  '2f07056d7f008d633781099d9edbb29c3601e394',
  // Anotação interna do changelog: mudanças seguintes ainda não estavam prontas para publicar.
  '85dbb7a28ef172ec6197e279c5341227cb226d6d',
  // Isenção de ranking da conta do dono: interna por decisão dele, nunca vira nota para o jogador.
  'f74bb3ee81008cf203cb3e5b8df0a08f027e024c',
  // Ajuste de equilíbrio interno por decisão do dono: não vira nota para o jogador.
  '8110bd4731c6c75485e6fde250298fa3abfe85b7'
]);
const isMetaCommit = (commit) => META_HASHES.has(commit.hash) || /^chore\(changelog\):/.test(commit.subject);

function noteOf(commit) {
  // Notas públicas aprovadas: manter os textos nas próximas regenerações.
  const pinned = {
    'c12d66e': {
      title: 'Carreira: o mundo também sofre, e a elite joga mais',
      summary: 'Ninguém mais fica no topo de graça. Todo time tem fase boa, fase ruim e desgaste, e quem ganha muito fica manjado. O melhor do mundo depende de quem lê o jogo: o IGL primeiro, depois o coach. Estudar um rival na semana vale o triplo de estudar no dia, mas pode não pegar, e a tela mostra a chance. Elite e Tier S jogam de 14 a 17 campeonatos por ano, com semana curta quando caem dois no mesmo mês. A proposta mostra o encaixe no time novo, e elenco que não se entende rende menos. O ranking agora é o cs13a0.org, um pouco da HLTV e um pouco da Valve, e mostra quantos pontos cada time ganhou ou perdeu. Entraram também as telas de emprestados e contratos. Carreira que já existe entra em tudo isso na próxima temporada.'
    },
    'bf38eb8': {
      title: 'Carreira: a sua escolha não entrega mais o round',
      summary: 'Ao escolher uma jogada antes do round, os cards já apagavam quem ia morrer, com o relógio ainda no começo. Agora todo round começa com os dez de pé, e cada um só cai quando a kill aparece na tela. A página inicial também ficou certa no celular deitado.'
    },
    '3e458fe': {
      title: 'Carreira: ano de elite sobe o seu teto',
      summary: 'Fechou o ano com rating 1,30 ou mais e no top 5 da HLTV? O seu teto sobe, mesmo com o do treino no máximo, e o overall já pode subir junto. O primeiro ano de elite vale um ponto, os próximos pedem cada vez mais anos, e ele vai até 97: 98 e 99 são só para quem já nasce com teto quase máximo. Carreira salva conta os anos que já passaram. Perdeu quatro ou mais seguidas para o mesmo time? Estudar esse time agora vale mais. E a tela de treino mostra o seu teto e o que falta para subir.'
    },
    '27ed81a': {
      title: 'Carreira: na lan e no Tier C, o time cresce com o seu treino',
      summary: 'Começo de carreira com mais chance de taça para quem se dedica. Na lan house e no Tier C, cada semana de treino que conta também melhora os seus quatro parceiros, e uma boa relação com eles faz render mais em quadra. Quem não treina continua com o time de sempre. Na virada do ano, metade do que eles evoluíram fica.'
    },
    '003f1d9': {
      title: 'Página inicial nova, com Player e Com conta na frente',
      summary: 'A página inicial ficou mais direta: Player e Com conta em destaque, e Normal, Ranked, Pro, Dinastia e Sem conta logo embaixo, tudo na mesma tela. Clicar em um modo abre a prateleira já na caixa dele, com o disco. Quem tem carreira salva continua com um toque.'
    },
    'c57b5ba': {
      title: 'Carreira: o defuse respeita o relógio',
      summary: 'Desarmar leva 5 segundos com kit e 10 sem, e agora o round segue isso do começo ao fim. Ninguém mais clica na C4 com tiro rolando, e se vocês limparem o bomb com 9 segundos e sem kit, não dá tempo. Quando a C4 explode com CT vivo, o jogo conta o motivo: faltou tempo ou eles guardaram a arma. E se você foi no defuse e perdeu o round, você cai tentando, em vez de ficar vivo vendo explodir.'
    },
    '93e1f42': {
      title: 'Carreira: estrela no seu time, vitrine e quem é quem no elenco',
      summary: 'Fez um grande ano num time que está crescendo? Uma estrela de um time maior pode vir jogar com você, e um gigante pode querer levar o parceiro que evoluiu ao seu lado: peça para ele ficar ou deixe ir. Derrubar um time muito mais forte agora rende fãs, moral, notícia e embalo no jogo seguinte. Em Meu dinheiro entrou a vitrine: mais de 70 coisas para comprar, quatro por vez, que mudam a cada campeonato, e tudo o que é seu fica na aba Coisas. Nada disso sobe o overall. E as cartas ganharam ícones de estrela, core, IGL, AWPer e emprestado, no seu time e nos outros: toque em Estrela e core na aba Time ou abra qualquer time. Todo time tem o seu core: os gigantes seguram, e os menores vendem quando a proposta é boa. No seu time, a grana da venda ajuda quem fica a evoluir.'
    },
    'a9c7da3': {
      title: 'Carreira: disputa de 3º lugar e notícias no meio do campeonato',
      summary: 'Perdeu a semi? Nos campeonatos que têm disputa de 3º lugar na vida real (PGL, inclusive o Major, Esports World Cup, IEM Beijing e FISSURE Playground) você ainda joga por ela, em MD3, e a colocação e o prêmio separam o 3º do 4º. O campeonato também ganhou notícias por dentro: quem caiu, quem passou e as zebras, dia a dia, sem adiantar resultado. E as empresárias agora têm silhueta de mulher. E o treino acima do teto ficou mais rápido enquanto você é novo: cada +1 pede 3 treinos até os 25 anos, 4 até os 30 e 5 até os 34, ou a metade em boa sequência.'
    },
    'b0a36b7': {
      title: 'Carreira: nove empresários, para o bem e para o mal',
      summary: 'São nove empresários, cada um com um jeito, uma comissão, um ponto forte e um fraco. Uns conseguem contrato melhor ou proposta de fora, outros podem te dar dor de cabeça. Quando alguém quiser cuidar da sua carreira, aparece um aviso na Central, e a ficha ganhou o botão Ver empresários.'
    },
    'd0d7e79': {
      title: 'Carreira: ficha, fim de ano e página inicial de cara nova',
      summary: 'A sua ficha completa agora abre com a sua foto, o overall, o time, os números da carreira e os troféus, e os tiers viraram uma escada. No celular, o fim de ano começa pelo resumo: quanto você subiu, rating, posição na HLTV e cada campeonato com a colocação. Na página inicial, quem já tem carreira continua com um toque, e as capas ganharam players. O jL agora tem foto, e o huNter- não fica mais sem a dele.'
    },
    '8e66893': {
      title: 'Carreira: o time que cresce com você',
      summary: 'Joga num time fora da elite? Agora, se você joga bem, seus parceiros evoluem a cada ano ao seu lado, e quem chega depois já entra mais forte. Dá para levar um time menor ao topo segurando o núcleo. Na sala de troféus, toque em qualquer título ou vice, de qualquer ano, para rever a campanha: quem você enfrentou, os placares, a final e a chave. O empurrão de azarão ficou mais justo: só vem contra time bem mais forte, ou contra quem ganhou os três últimos campeonatos. E o resultado do round só aparece depois da última kill.'
    },
    'ddb7814': {
      title: 'Carreira: a torcida ganhou rosto',
      summary: 'Seus fãs agora têm país. A ficha completa mostra onde você é mais querido, e com muito fã num lugar a arena de lá joga a seu favor. No mata-mata dos grandes tem fila de autógrafos: atender todo mundo cansa, chamar o elenco une o time. Antes da série, a mesa de análise mostra a campanha, o melhor mapa e o retrospecto e aposta num favorito. Ganhar contra a aposta traz mais fãs. Um fã de carteirinha acompanha você da estreia até a despedida. E quando um time famoso cai cedo, os comentários pesam: dá para fechar tudo, deixar com a equipe ou defender um parceiro.'
    },
    '1985e0b': {
      title: 'Carreira: dinheiro, negociação e empresário',
      summary: 'Seu dinheiro agora serve para alguma coisa. Toque em Caixa e compre setup novo, fisio particular, apartamento perto do treino, passagem para a família ver o campeonato grande ou a casa dos pais. Nada disso sobe overall: é conforto, cabeça e corpo. Depois do Major vem a sua parte dos adesivos, maior para quem vai mais longe. Nas propostas de fim de ano você faz um pedido: mais salário, multa menor, bônus por título ou contrato mais curto, e a proposta nunca some. Quem já é conhecido pode contratar um empresário. Nas carreiras novas, o clube fica com 20% da sua parte do prêmio.'
    },
    '361f86f': {
      title: 'Carreira: dia de jogo e arena',
      summary: 'Agora acontece coisa dentro da arena. Seu PC pode dar problema no meio da partida e você tem 5 segundos para reagir: cada problema tem um jeito certo de resolver. A produção pode parar o jogo e esfriar quem vinha embalado. Entre um mapa e outro dá para comer, rever o mapa com o coach ou aquecer a mão. No mata-mata dos grandes você escolhe se corta a torcida no fone ou deixa ela entrar. Na véspera tem dia de mídia, com foto e vídeo. E se o jogo antes do seu demorar, o seu horário anda de verdade.'
    },
    'f109a18': {
      title: 'Carreira: viagem e fuso',
      summary: 'Viajar agora pesa. Longe de casa o corpo demora uns dias para acostumar, e o time do outro lado também sente. Antes do campeonato você escolhe quando viajar: mais cedo, na data normal ou treinando em casa até o fim. Com dois campeonatos perto, dá para voltar para casa, ir direto ou tirar uns dias livres. A tela do dia mostra que horas são em casa e quanto do fuso falta, e o fim de ano conta quantos quilômetros e horas de voo você fez. O IEM Rio agora tem torcida a favor de quem é do Brasil.'
    },
    'c60daab': {
      title: 'Carreira: táticas de Train, Vertigo e Cobblestone',
      summary: 'Os três mapas entram no caderno com sete jogadas cada: execuções, viradas de bomb, avanços e defesas. Agora são 11 mapas e 77 táticas, com desenho, nas três línguas. A Cobblestone já usa o layout novo.'
    },
    'c4d1c0c': {
      title: 'Carreira: entrevista depois do jogo',
      summary: 'Ganhou o Major e ninguém te entrevistou? Corrigido. Agora quase todo jogo de campeonato grande tem repórter esperando, na vitória e na derrota, e nos menores também aparece. MVP sempre fala e título quase sempre. Quanto mais fãs você tem, e quanto mais famoso é perto dos seus parceiros, mais te chamam. A torcida brasileira também entra na conversa, e dá para falar direto com ela.'
    },
    'fd29734': {
      title: 'Carreira: bases, empréstimos e intocáveis',
      summary: 'A base alimenta o time de cima: vaga aberta olha primeiro para os garotos da casa. Empréstimo dura um ano e depois o jogador volta, sobe ou fica de vez, e o syph0 já começa 2026 emprestado na Nemiga. Os times grandes têm até três intocáveis, como ZywOo e apEX na Vitality e KSCERATO e yuurih na FURIA. Você também pode virar um: o clube não te vende, tem mais paciência e ouve você sobre o elenco. Veja no botão Entrosamento. Em carreira já começada, vale a partir do próximo ano.'
    },
    '6886b91': {
      title: 'Carreira: notícias de quem derrubou quem',
      summary: 'Ganhar do número 1 ou de um top 3 vindo de baixo agora vira notícia, com placar e fase, até com o campeonato ainda rolando. Também sai quando você cai para um time bem abaixo, quando alguém elimina o líder e quando um favorito para cedo no Major. As trocas de elenco contam se vieram depois de uma queda no Major.'
    },
    'ee40bdd': {
      title: 'Carreira: tabela do campeonato e C4',
      summary: 'Em "Os melhores até agora" todos os times contam os mesmos jogos: antes só entravam os mapas deles contra você. Os jogos dos outros também abrem com os números dos dez jogadores. No celular, o Swing não fica mais embaixo do rating. Na partida, a tela mostra quem está desarmando a C4 e se tem kit: com kit são 5 segundos, sem kit são 10.'
    },
    '6cad4ba': {
      title: 'Carreira: entrosamento e dinastia',
      summary: 'Agora conta há quanto tempo os cinco jogam juntos. O primeiro ano é de encaixe, do segundo em diante vem o auge, e depois de uns três anos o time desgasta. Elenco unido cresce mais rápido e segura o auge por mais tempo; trocar gente refaz parte do caminho. Vale para os outros times também. Sete títulos de Major ou Tier S em dois anos seguidos, com o elenco mantido, viram dinastia: tem notícia, lugar na sala de troféus e rivais estudando mais vocês. Veja no botão Entrosamento, na aba Time.'
    },
    '4a84852': {
      title: 'Carreira: treino e rotina',
      summary: 'A aba Treino ganhou o dia de treino: dois scrims contra times do seu nível, a revisão do coach em cima da sua última partida e um horário só seu. Treino ruim vira lição de casa, e deixar para amanhã não pune. Antes de Major e Tier S você escolhe o ritmo da semana, e antes do primeiro jogo, como foi a noite de véspera: jogo cedo premia quem dormiu. No meio do ano tem férias. Nada disso gasta bloco.'
    },
    '23ec1ed': {
      title: 'Carreira: voo só atrasa na chegada',
      summary: 'Voo atrasado e viagem cansativa só acontecem antes do primeiro jogo do campeonato. Depois disso, o que atrasa é a programação, e de vez em quando a van.'
    },
    '57f937f': {
      title: 'Carreira: staff e saúde',
      summary: 'O corpo avisa antes de doer: do incômodo à dor, você escolhe tratar, diminuir o treino ou seguir assim. Dá para fazer um tratamento de quatro semanas, e ele deixa um bônus até o fim do ano. Quase todo time grande agora tem staff, que ajuda na recuperação e pode te tirar de um campeonato para descansar, nunca do Major. Parceiro cansado aparece no elenco e dá para ajudar. E a tela que não cabe inteira mostra o botão Mais embaixo.'
    },
    '5ea9243': {
      title: 'Carreira: cansaço e mental antes do jogo',
      summary: 'A tela do dia mostra como você chega na partida: o cansaço geral, o mental e o cansaço do campeonato, lado a lado. Se o cansaço estiver tirando overall, aparece ali quanto.'
    },
    '2bea4f6': {
      title: 'Carreira: nasceu um Fenômeno',
      summary: 'Quem começa a carreira aos 16 ou 17 anos tem 1 chance em 20 de nascer Fenômeno: overall de 82 a 85, teto de lenda e proposta de time Tier S. Difícil é manter. Nos dois primeiros anos cobram rating alto, temporada abaixo disso derruba o dobro e baixa o teto, a imprensa cansa e os rivais já conhecem as suas demos.'
    },
    '756c483': {
      title: 'Carreira: on fire, time embalado e a chance do azarão',
      summary: 'Jogou bem duas séries seguidas, você fica on fire, e os adversários também podem ficar. Time com sequência de vitórias ganha o selo de embalado. Se você estiver voando contra um time mais forte, o seu time joga acima do normal. Nos campeonatos menores, a tela do dia abre na semi e na final, com ônibus de madrugada, PC emprestado, internet caindo e, às vezes, um olheiro na final.'
    },
    'ae4023a': {
      title: 'Carreira: a tela do dia do campeonato',
      summary: 'Antes dos seus jogos você treina uma habilidade, estuda um time com o coach, descansa, provoca ou conversa. Tem viagem ruim, gripe e desfalque, e campeonato longo cansa. Dá para provocar no meio da partida, fazer amigos, levar a sua dupla numa proposta e deixar rival para trás.'
    },
    'aa4aa2e': {
      title: 'Carreira: chave sem spoiler e ficha das partidas',
      summary: 'A chave só mostra o que já passou na tela, com horário e foto dos jogadores. Depois do campeonato, toque numa partida sua para ver mapas, placar e números dos dez. Simular o resto pede confirmação, e a sua kill brilha no placar.'
    },
    'ee76b92': {
      title: 'Carreira: propostas com imagem e ícones de jogador',
      summary: 'As propostas mostram escudo, elenco com você dentro, região e língua da call. Quem não tem foto ganhou ícone no lugar das letras. O fim de campeonato ficou mais limpo no celular, e cada escolha fora do treino puxa mais o hexágono.'
    },
    'a58f3f2': {
      title: 'Carreira: visual novo no celular',
      summary: 'As cinco abas foram redesenhadas: cartaz do campeonato com a força de cada time, treino com o número de cada habilidade e elenco com foto e relação. Toda ação agora é botão, no celular e no computador.'
    },
    'f860e68': {
      title: 'Carreira: chave nova e logos dos campeonatos',
      summary: 'A chave do campeonato ficou legível no celular, com nome e logo de cada time. Os campeonatos ganharam logo e mais 81 times também. Logos brancas que sumiam no fundo claro agora aparecem.'
    },
    'c519561': {
      title: 'Carreira: escolhas de round em inglês e espanhol',
      summary: 'Quem joga em inglês ou espanhol agora lê as situações do round, as opções e o resultado na própria língua. Antes, parte delas aparecia em português.'
    },
    '7bb62aa': {
      title: 'Carreira: as três escolhas do round cabem no celular',
      summary: 'No meio do round a terceira opção ficava cortada embaixo da tela do celular. Agora as três aparecem juntas, sem rolar.'
    },
    '14e8e29': {
      title: 'Carreira: tutorial completo e Mundo mais fácil de achar',
      summary: 'O tutorial agora explica o seu time, o calendário do ano e o mundo que anda sem você, e vem antes da primeira conversa com o coach. Na aba Mundo, corrida do Major, top jogadores, campeonatos, trocas, prêmios e números abrem com um toque.'
    },
    '07388ab': {
      title: 'Carreira: 2026 de verdade, Major pelo ranking e rounds com lógica',
      summary: 'Notícias e trocas seguem 2026 mês a mês em carreiras novas. O Major não tem mais qualificatória: vale o ranking, com vagas por região. De CT acabou o exec, e com gente a mais o time vai no retake. As kills passam mais devagar, atividades grandes dão de 2 a 4 de overall e dá para usar a sua foto, que fica só no seu aparelho.'
    },
    '7f38ad1': {
      title: 'Carreira: a jogada é do IGL',
      summary: 'Só o IGL escolhe qual jogada estudar e treinar. As outras funções treinam o que ele passar. E agora são duas escolhas de personalidade por vez.'
    },
    'dbfc7e7': {
      title: 'Carreira: veto do IGL e táticas da Overpass',
      summary: 'IGL com confiança alta do coach faz o veto dos mapas. Nos outros casos, o coach decide. E a Overpass ganhou as 7 jogadas dela.'
    },
    '648bfc4': {
      title: 'Carreira: a tática do time entra no round',
      summary: 'Chamaram a jogada: qual é a sua parte? Estudar ajuda a lembrar, e sair da call pode dar certo ou irritar o coach. O IGL escolhe a jogada e conversa com o time no intervalo.'
    },
    '8f5b39c': {
      title: 'Carreira: caderno de táticas',
      summary: 'A aba Táticas da ficha mostra as jogadas de TR e CT de cada mapa, com desenho, passo a passo e a parte de cada função. Dá para treinar, estudar e trocar. Jogada muito usada fica manjada.'
    },
    '6118ff5': {
      title: 'Carreira: o seu round vira assunto',
      summary: 'Clutch ganho, risco que deu certo ou erro que custou o mapa volta na entrevista, na conversa com o time e na live.'
    },
    '19160eb': {
      title: 'Carreira: onde pickar, pick de AWP e gap',
      summary: 'Escolha onde pickar no começo do round, abra na flash do parceiro, repique ou não, e decida se arrisca passar no gap.'
    },
    '808ce9f': {
      title: 'Carreira: muito mais situações de round',
      summary: 'Exec, defesa, retake, pós-plant, vantagem e desvantagem, montados com o que está acontecendo no round e o lugar em que você está. Você também escolhe se decide todas, só a decisiva ou nenhuma.'
    },
    'e6d632f': {
      title: 'Carreira: que tipo de jogador você é',
      summary: 'Toda semana você faz uma escolha fora do treino: família, festa, redes, estudo, elenco ou estrelismo. Não gasta bloco nem cansa. As escolhas e as entrevistas formam o seu perfil num hexágono, como influencer arrogante ou estudioso caseiro, e ele muda fãs, pressão e a confiança do coach.'
    },
    '6c1c211': {
      title: 'Carreira: campeonatos mudam de cidade',
      summary: 'Todo ano um ou dois campeonatos grandes trocam de sede, e às vezes um sai do calendário e entra um novo no lugar. As notícias de janeiro contam o que mudou. Major nunca é cancelado.'
    },
    'a63a5c0': {
      title: 'Carreira: times acabam, nascem e mudam de tier',
      summary: 'Times sobem e caem de tier na virada do ano, e uma organização pode acabar. Os cinco seguem juntos até alguém comprar o elenco, ou cada um vai para o mercado. Se for o seu time, você escolhe: seguir com o elenco sem salário, assinar com outro ou ficar livre. Carreiras em andamento entram na próxima temporada.'
    },
    '254354b': {
      title: 'Carreira: jogar com o FalleN na FURIA',
      summary: 'Entry ou AWPer brasileiro que se destaca muito pode ser chamado pela FURIA para aprender com o FalleN, na vaga de um dos estrangeiros. É raro, e o treino rende mais ao lado dele.'
    },
    'ee643ed': {
      title: 'Carreira: time forte repõe à altura',
      summary: 'Quando um titular de time grande para de jogar, quem entra é do nível dele. A disputa pelos títulos continua forte com o passar dos anos.'
    },
    'aa6b96f': {
      title: 'Carreira: FURIA com os cinco até o fim de 2027',
      summary: 'FalleN, yuurih, KSCERATO, YEKINDAR e molodoy têm contrato garantido até o fim de 2027: ninguém para e ninguém é trocado. Vale em carreira nova ou que ainda está em 2026.'
    },
    '50b8e79': {
      title: 'Carreira: boatos com selo e notícias do mundo',
      summary: 'Boato sai com selo e depois é confirmado ou desmentido. Toda troca de time tem a sua notícia, com o motivo: boato, contrato, fase, ranking ou reforço. E tem dinastias, quem voltou a jogar e onde estão os jogadores que saíram do topo.'
    },
    '27f2579': {
      title: 'Carreira: mercado vivo',
      summary: 'Os outros times mudam durante o ano: janela de trocas em julho, coaches demitidos, lesões, má fase depois do título e jogadores no banco. Também surgem boatos sobre você, que mexem com o coach e podem virar proposta. Carreiras em andamento entram na próxima temporada.'
    },
    '52486e5': {
      title: 'Carreira: palpites do Major, comparação de jogadores e torcida',
      summary: 'Escolha os 4 semifinalistas e o campeão do Major e ganhe medalha de ouro, prata ou bronze. Compare dois jogadores, veja a evolução do seu rating, guarde o autógrafo de cada Major e jogue com a torcida a favor em casa.'
    },
    'e1098b4': {
      title: 'Carreira: entrevistas',
      summary: 'O repórter pergunta antes ou depois do campeonato e você escolhe o tom. A resposta mexe com torcida, elenco, coach e rivalidade, promessa é cobrada e a sua frase vira manchete.'
    },
    '9e2d524': {
      title: 'Carreira: prêmios do mês e corrida do Major',
      summary: 'Melhores do mês e do ano por função, com indicados, e o Top 20 revelado do 20º ao 1º. O ranking mostra quem entraria hoje no Major e quantos pontos faltam para você, e há o retrospecto contra cada time.'
    },
    '08fdfe7': {
      title: 'Carreira: notícias, números e marcos',
      summary: 'O Mundo ganhou notícias do que aconteceu na sua carreira, seus números completos, 7 notas do seu estilo de jogo e os líderes do mundo. Marcos de mapas, kills e clutches ficam na sala de troféus.'
    },
    '3c4b0bb': {
      title: 'Links promocionais: coins para os primeiros a entrar',
      summary: 'Fique de olho nos stories: cada link promocional dá um bônus de coins para as primeiras contas que entrarem por ele, com as vagas mostradas na hora. O bônus soma às boas-vindas e cai na carteira assim que o login termina.'
    },
    '1539d0c': {
      title: 'Overall colorido só nas miniaturas do celular',
      summary: 'No celular a miniatura das cartas mostra o overall em um chip na cor da raridade; no desktop o número volta ao verde de sempre.'
    },
    '822321d8e213cce1609ab498b2536dbb3700d80e': {
      title: 'Fila Draft: pool mais forte, dicas de sinergia, deck no celular e coaches disputados',
      summary: 'O pool do snake agora traz só cartas fortes (2 GOATs, 3 Legends, 4 Superstars e 3 Elites por jogador) e a diferença entre os times vem da sinergia: durante o draft a sua line mostra o que falta e os temas que se formam, e cada carta do pool diz o que acrescentaria. No celular a navbar dá lugar a um deck fixo com as cinco vagas e uma barra de turno fixa mostra quem escolhe. Os coaches viraram um pool compartilhado de nove para a sala: quem contrata primeiro leva. A tela final da Fila Draft passa a mostrar coins, caixa, prêmios e pontos como a fila competitiva, e o overall das cartas ganhou um chip na cor da raridade.'
    },
    '659c2b6f4f577cf67ee94f39e7ff77be81e1e41f': {
      title: 'Hotfix: economia das caixas e venda de cartas',
      summary: 'Venda de jogadores e coaches ajustada para 40% do valor da carta; caixa Ouro a 12.000 coins e Prata a 5.000 coins para corrigir o lucro médio no ciclo de abrir, vender e recomprar.'
    },
    'ce52c6fa6fd85f1730e0f6897448d8c5101f3ef6': {
      title: 'Nova marca visual e modo app',
      summary: 'Ícone, favicon e imagem de compartilhamento renovados com a marca CS, e o jogo agora pode ser instalado como aplicativo na tela inicial do celular; links compartilhados mostram o banner novo.'
    },
    '808b51b4d28715693a64917dc4de8be952059093': {
      title: 'Menu estilizado no Time e entrada mais leve no online',
      summary: 'Função, coach e filtros do Time agora abrem em menu no estilo do jogo; quem está com conta entra no online já com seu nick e organização (sem digitar), o toggle do time da coleção virou chave on/off ao lado do Criar sala, e o card de buscar partida ficou compacto com o detalhe no botão de interrogação.'
    },
    '1023bbf0ec48d4ecf9334b5835c1079a83c188bf': {
      title: 'Login por código de 6 dígitos, além do link',
      summary: 'O e-mail de acesso passa a trazer um código que dá para digitar na tela de login quando o link não abre o jogo — vale no celular, no app instalado e em qualquer navegador.'
    },
    'd84c27502bfd6bbfa584368a9dc5e7268e821612': {
      title: 'Caixa do Major: prêmio pela colocação nas patentes do CS',
      summary: 'Todo Major ranqueado com o time da coleção (2+ jogadores) lacra uma caixa pela colocação final — 5º–8º Prata, 3º–4º Ouro, vice Supremo e campeão Global — e todas abrem no pé da Loja, com um aviso explicando o prêmio.'
    },
    'f3d708d7e300fcf0d7a4d3d002a7fbfd609c37af': {
      title: 'Pontuação da Season nova: toda partida conta e dominação paga',
      summary: 'Acabou o limite de 10 melhores por dia: agora toda partida ranqueada pontua (da 11ª do dia em diante vale metade). Campeão pontua mais (12), sair no suíço antes das quartas custa pontos, e mapa de 13 a 0 e série vencida sem perder mapa dão bônus.'
    },
    'dbbccf99fc9d1714f3bd60d05796c9f0f0e6514d': {
      title: 'Boost de Farm: 10 majors por dia sem ficar online',
      summary: 'Uma vez por dia, ative o boost na página do online e o servidor joga 10 majors com seu time salvo na hora — dá para fechar o jogo. Coins pela metade (como o solo) e missões de solo contam, mas NÃO vale ponto de temporada. Quer mais? Ative 20 majors por 3.000 coins.'
    },
    '93189983fa3b2c09926b94f4279b8b678d6390f0': {
      title: 'Boost de Farm agora é item da Loja, com interruptor no Solo',
      summary: 'Compre o item Boost de Farm na Loja por 4.500 coins (quantos quiser, fica de estoque) e ligue o interruptor abaixo dos botões de Solo: aí cada Major que você iniciar resolve 10 na hora, sem assistir, gastando 1 item. Time forte lucra mais do que gasta; o uso tem teto diário de 30 majors.'
    },
    '63613fde6bc7ccac47eb64cf5d59b40867cf83a0': {
      title: 'Planos de jogo rebalanceados: o meta fica plano',
      summary: 'Todos os seis planos de jogo foram recalibrados no motor real: o Tático voltou a ser opção (o coach agora define o estudo e a pausa tática forte vale em qualquer fila), o Agressivo tem dia bom em ~43% dos dias e não desmorona mais no dia ruim, o Equilibrado joga melhor as pistolas e converte a começada, e o Resiliente continua mortal em série longa — sem dominar tudo: nenhum confronto entre planos passa de 55% de chance.'
    },
    '6597df2e46c2062741098f798da19f6bc0e14823': {
      title: 'Nevasca do Agressivo e o antídoto da zebra (em testes)',
      summary: 'Ajustes competitivos em desenvolvimento: o Agressivo que engata 5+ rounds seguidos ganha o dobro de pressão, e um mapa vencido com 6+ seguidos carrega bônus para o próximo mapa da série — menos sorte, mais sequência construída. O Equilibrado virou o antídoto do Resiliente: contra ele, os trunfos de comeback (zebra, clutch, decididor e momentum) não disparam.'
    },
    '73add0b5f236b1b9bcd59144cbb37aa0d11fe0c3': {
      title: 'Poder, escalação, bots e coins rebalanceados',
      summary: 'Removemos o piso de 85 e o corte em 99: a nota agora acompanha o poder real até 99,9. Ajustamos os bônus e custos da escalação, incluímos a vaga IGL-Suporte, recalibramos os bots e aumentamos os prêmios do ranqueado (2,5×) e do Solo dos Campeões (4×).'
    },
    '25a94ec1d1c87cc57c64e9f1c8153a23914145c6': {
      title: 'Correção nos prêmios do Boost e na função de flusha',
      summary: 'Corrigimos a publicação dos prêmios do Boost e a função de flusha.'
    },
    '22c0c43defe84eed43711f83478de871ae0260bc': {
      title: 'Raridade GOAT de olofmeister restaurada',
      summary: 'Restauramos a raridade GOAT de olofmeister em 2015.'
    },
    '1217445cd449ebd4314359b66c3be73237a8b477': {
      title: 'Raridades históricas ajustadas',
      summary: 'Ajustamos as raridades de jogadores entre 2013 e 2015.'
    },
    '5d1556e7933129009051b1fc63d2e834f7ac69e8': {
      title: 'Overalls de f0rest e GeT_RiGhT atualizados',
      summary: 'Atualizamos os overalls de f0rest e GeT_RiGhT na temporada de 2014.'
    },
    '877444536f3fd2784ea5e7b89f021bf3ad2ed1db': {
      title: 'Funções de jogadores históricos corrigidas',
      summary: 'Corrigimos funções de jogadores no catálogo histórico.'
    },
    'fe3d9ecbf64c1709bec7ec479f0c47354ef69446': {
      title: 'Correção do voto de velocidade da final',
      summary: 'Corrigimos a votação da velocidade da final na fila rápida.'
    },
    '86b52226ac3acde49d9d2acdf9fe728be8c0e2a0': {
      title: 'Controles de Solo movidos para a partida',
      summary: 'Os controles de velocidade e voto da final agora ficam dentro da partida Solo.'
    },
    '772ca765cda4595adf87bd1e62c62cace822bb93': {
      title: 'Velocidade do Solo e voto da final configuráveis',
      summary: 'Adicionamos controles para a velocidade do Solo e a votação da final.'
    },
    '4efd54881f80e6bce288f4281665b435dff3ff75': {
      title: 'Confrontos entre planos explicados na wiki',
      summary: 'Esclarecemos como os planos de jogo se enfrentam no guia.'
    },
    '50d7078b4f3f797b974d394da4db67c5e2132ea9': {
      title: 'Wiki do jogo em três idiomas',
      summary: 'Publicamos uma wiki concisa em português, inglês e espanhol.'
    },
    '07887f82a7011698a4b2b84513bc0e5c44d2cf0e': {
      title: 'Correção da atualização de escalações salvas',
      summary: 'A escalação agora é atualizada corretamente depois de salvar as alterações.'
    },
    'f7d3a640f6266efcc7be9fd2b4897556c6189e76': {
      title: 'Correção de funções múltiplas do b1t',
      summary: 'Limitamos a alteração de funções múltiplas ao b1t, sem mudar outros jogadores.'
    },
    '63228f00e5b7aea74bf0d2dc66baca073957f578': {
      title: 'Funções secundárias respeitadas',
      summary: 'O jogo agora considera as funções secundárias registradas para cada jogador.'
    },
    // Notas de 2026-09-27/28 (chaves curtas: o hash completo é resolvido por prefixo abaixo).
    '85afe64': {
      title: 'Filtros de times, dia bom do Agressivo e contratos de cartas',
      summary: 'A página de times ganhou filtros combináveis por país, ano e organização. A coleção, o montador, o Upgrader e os Contratos filtram cartas por organização. Elencos mais consistentes aumentam a frequência de dia bom do Agressivo. No online, repetidas viram fragmentos para trade-ups e contratos de Lenda.'
    },
    '15e8113': {
      title: 'Animações e sons: o jogo responde ao que acontece',
      summary: 'Fila com radar e aviso de partida encontrada, sons de mapa e série decididos, campeão e eliminado, Upgrader e trade-up com vitória e derrota, pacotes com tremor, tampa e tensão de lenda e GOAT, poder do time deslizando no montador e avisos no canto superior. Botões respondem ao toque e o movimento reduzido do sistema é respeitado.'
    },
    '10c7b13': {
      title: 'Rating 3.0 nas partidas online, loading entre telas e chamada de conta',
      summary: 'As estatísticas do online passam a mostrar Rating 3.0 com Round Swing, KAST, assistências, trocas e multi-kills, calculados no servidor com a média do campo inteiro. A nota só explica o desempenho: não muda chance de vitória, coins nem pontos. A fila ganhou um radar único, as trocas de tela mostram o radar da home e a home destaca a entrada na conta.'
    }
  };
  if (pinned[commit.hash]) return pinned[commit.hash];
  const pinnedByPrefix = Object.keys(pinned).find((key) => key.length < 40 && commit.hash.startsWith(key));
  if (pinnedByPrefix) return pinned[pinnedByPrefix];
  if (isMetaCommit(commit)) return { title: '', summary: '' };
  const withoutType = commit.subject.replace(/^(feat|fix|chore|docs|test|refactor|perf|style|balance|merge)(\([^)]*\))?:\s*/i, '');
  const title = withoutType.charAt(0).toUpperCase() + withoutType.slice(1);
  const bodyWithoutTrailers = commit.body.split('\n').filter((line) => line.trim() && !TRAILER_LINE.test(line.trim()) && !/^https:\/\/claude\.ai\//.test(line.trim())).join('\n');
  const firstParagraph = bodyWithoutTrailers.split('\n\n')[0]?.replace(/\n/g, ' ').trim() ?? '';
  const sentence = firstParagraph.split(/(?<=\.)\s/)[0] ?? '';
  return { title, summary: sentence.length > 240 ? `${sentence.slice(0, 237)}…` : sentence };
}

const entries = commits.filter((commit) => !isMetaCommit(commit)).map((commit, index) => ({
  version: versionOf(index + 1),
  date: commit.date,
  hash: commit.hash.slice(0, 7),
  ...noteOf(commit)
}));

const version = versionOf(commits.length);
const shown = entries.slice(-ENTRIES_SHOWN).reverse();
const payload = { version, total: commits.length, generatedAt: new Date().toISOString().slice(0, 10), entries: shown };
writeFileSync(join(root, 'src/lib/data/changelog.json'), `${JSON.stringify(payload, null, 2)}\n`);
console.log(`changelog: versão ${version} (${commits.length} commits, ${shown.length} notas)`);
