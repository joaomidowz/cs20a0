import type { Language } from './types';

const pt = {
  play: 'Jogar',
  playOnline: 'Jogar online',
  accountCta: 'Entrar ou criar conta',
  accountCtaTag: 'NOVO',
  accountCtaHint: 'Modo coleção: pacotes, time salvo, temporada e upgrader',
  heroHeadlineLine1: 'Monte uma Line',
  heroHeadlineLine2: 'Impossível e sobreviva',
  heroHeadlineAccent: 'AO MAJOR.',
  homeSeoEyebrow: 'COUNTER-STRIKE ATRAVÉS DAS ERAS',
  homeSeoTitle: 'Seu campeonato, sua line, sua história',
  homeSeoCopy: 'No cs13a0, você monta uma line de Counter-Strike com jogadores e elencos históricos, das raízes do CS 1.6 às eras do CS:GO e CS2. Escolha funções, combine posições e dispute um campeonato completo em uma campanha de Major simulada por seed. Cada jornada envolve mapas competitivos, veto, economia, táticas, utilitários e smokes, além de decisões que mudam o rumo das partidas. Compare estrelas, AWPers, riflers, capitães e suportes de diferentes temporadas, teste estilos de jogo e crie confrontos que nunca aconteceram. O cs13a0 é gratuito, roda no navegador e transforma a história competitiva em um desafio estratégico.',
  headline: 'Monte uma line impossível e sobreviva ao Major.',
  subheadline: 'Sorteie times lendários, escolha apenas um jogador por elenco e tente vencer dinastias como SK 2016, Astralis 2018, NaVi 2021, Vitality 2025 e outras.',
  curated: 'Base curada com 311 elencos time-ano, 1.555 versões de jogadores e 14 anos de Majors entre 2013 e 2026. Desafio atual: uma escolha por time sorteado, cinco picks, Stage 3, playoffs e final MD5.',
  chooseMode: 'Escolha sua fila',
  premier: 'Normal',
  premierDesc: 'Veja overall, atributos, título e raridade durante todo o draft. Ideal para a primeira run.',
  faceit: 'Ranked',
  faceitDesc: 'No Ranked você escolhe no feeling. Os números aparecem depois.',
  pro: 'PRO',
  proDesc: 'Draft totalmente cego, 1 reroll total e posições manuais antes do reveal.',
  proBlindOffer: 'Oferta PRO oculta',
  proBlindOfferDesc: 'Escolha sem ver nome, overall, função, raridade ou prêmios.',
  proHiddenPlayer: 'Jogador oculto',
  proBlindDraft: 'Draft cego',
  proRerollUsed: 'Reroll PRO usado',
  proChooseStyleTitle: 'Escolha o estilo do seu time',
  proChooseStyleDesc: 'O estilo só vale para esta run PRO e será aplicado depois das posições.',
  proAssignRolesTitle: 'Escolha manualmente as posições',
  proAssignRolesDesc: 'Cada posição deve ser usada uma vez. Os dados reais só aparecem no reveal.',
  proRevealTitle: 'PRO Reveal',
  proRevealDesc: 'Dados revelados. A simulação usa o overall efetivo desta run.',
  proConfirmRoles: 'Confirmar posições',
  proRoleMissing: 'Faltam posições obrigatórias',
  proRoleDuplicate: 'Há posição duplicada',
  proBaseOvr: 'OVR base',
  proEffectiveOvr: 'OVR PRO',
  proChosenRole: 'Escolhido',
  proRealRole: 'Real',
  proFitPrimary: 'posição correta',
  proFitSecondary: 'posição secundária aceitável',
  proFitIncompatible: 'fora de posição',
  proFitSevere: 'fora de posição grave',
  chooseStyle: 'Estilo da organização',
  aggressive: 'Agressivo',
  balanced: 'Equilibrado',
  tactical: 'Tático',
  aggressiveDesc: 'Mais firepower e entry, menos consistência.',
  tempo: 'Tempo',
  tempoDesc: 'Ritmo alto: pistol forte, momentum engata e joga no T.',
  reativo: 'Reativo',
  reativoDesc: 'Lê o jogo: forte no CT e punindo o round quebrado do rival.',
  resiliente: 'Resiliente',
  resilienteDesc: 'Cabeça fria: recupera de derrotas, clutch e série longa.',
  balancedDesc: 'Consistência e mental sem grandes riscos.',
  tacticalDesc: 'IGL, suporte e mental em primeiro plano.',
  rollTeam: 'Rolar time',
  teamReroll: 'Reroll de time',
  rerollTeam: 'Trocar time',
  teamRerolled: 'Time trocado',
  noRerollTeams: 'Sem outro time disponível',
  opportunity: 'Oportunidade',
  pickOne: 'Escolha apenas um jogador deste elenco.',
  choosePlayer: 'Escolher jogador',
  addAs: 'Adicionar como',
  close: 'Fechar',
  orgHud: 'HUD da organização',
  complete: 'Line confirmada',
  estimatedPower: 'Power estimado', coachSide: 'Prefere',
  startMajor: 'Começar Major',
  chooseMaps: 'Escolher mapas',
  chooseMapsTitle: 'Escolha seu map pool',
  chooseMapsDesc: 'Selecione exatamente três mapas. A afinidade soma os jogadores cuja equipe histórica prefere cada mapa.',
  mapsSelected: 'Mapas selecionados',
  playerAffinity: 'jogadores com afinidade',
  autoSelectMaps: 'Seleção automática',
  confirmMaps: 'Confirmar mapas',
  backToLineup: 'Voltar para a line',
  veto: 'Veto de mapas',
  ban: 'Ban',
  pick: 'Pick',
  decider: 'Decider',
  majorSetup: 'Configuração do Major',
  manual: 'Manual',
  automatic: 'Automático',
  configurationSaved: 'Configuração salva',
  simulationMode: 'Modo de simulação',
  speed: 'Velocidade',
  normal: 'Normal',
  fast: 'Rápido',
  ultra: 'Ultra',
  insta: 'Insta',
  gearAutomation: 'Automação',
  gearPicksBans: 'Picks e bans automáticos',
  gearPicksBansHint: 'Desligado: você faz o veto de mapas e escolhe o lado.',
  gearPause: 'Pausa tática automática',
  gearPauseHint: 'Ligado: a pausa é pedida sozinha depois de quatro rounds perdidos seguidos.',
  gearEconomy: 'Force ou save pós-pistol automático',
  gearEconomyHint: 'Desligado: você escolhe forçar ou salvar depois de perder o pistol.',
  gearSimple: 'Modo simples',
  gearSimpleHint: 'Ligado: esconde o kill feed e mostra só o resultado de cada round.',
  gearSettings: 'Configurações',
  enterMajor: 'Entrar no Stage 3',
  startSeries: 'Iniciar série',
  nextMatch: 'Próxima partida',
  skipMap: 'Pular mapa atual',
  round: 'Round',
  seriesChance: 'Chance aproximada',
  stage3: 'Stage 3',
  playoffs: 'Playoffs',
  quarterfinal: 'Quartas de final',
  semifinal: 'Semifinal',
  result: 'Resultado da run',
  champion: 'CAMPEÃO DO MAJOR',
  eliminated: 'RUN ENCERRADA',
  campaign: 'Campanha',
  placement: 'Colocação',
  seriesWon: 'Séries vencidas',
  seriesLost: 'Séries perdidas',
  mapsWon: 'Mapas vencidos',
  mapsLost: 'Mapas perdidos',
  maps: 'Mapas',
  record: 'Campanha',
  mapsPlayed: 'Mapas jogados',
  roundsWon: 'Rounds vencidos',
  roundsLost: 'Rounds perdidos',
  tryAgain: 'Tentar novamente',
  seeStats: 'Ver estatísticas',
  copySeed: 'Copiar seed',
  copyRunLink: 'Copiar link da run',
  downloadRunImage: 'Baixar imagem da run',
  shareImage: 'Compartilhar imagem',
  imageDownloaded: 'Imagem da run baixada',
  imageDownloadFailed: 'Não foi possível gerar a imagem. O link continua disponível.',
  shareRun: 'Compartilhar run',
  newSeed: 'Nova seed',
  playSameSeed: 'Jogar mesma seed',
  sameLineupNewMajor: 'Mesmo time, novo Major',
  copied: 'Link copiado',
  stats: 'Estatísticas da run',
  runMvp: 'MVP da Run',
  worstRating: 'Pior rating',
  majorMvp: 'MVP do Major',
  bestTeam: 'Melhor time',
  topPlayers: 'Top jogadores',
  teamRatings: 'Times por rating',
  clutchKing: 'Rei do clutch',
  highlightReel: 'Destaque',
  rating: 'Rating',
  awardsUnavailable: 'Prêmios indisponíveis para esta run.',
  showStats: 'Ver estatísticas',
  hideStats: 'Fechar estatísticas',
  team: 'Time',
  belowExpected: 'Abaixo do esperado',
  rating3: 'Rating 3.0',
  rating3Help: 'Rating 3.0 aproximado: a HLTV não publica os pesos oficiais. Combina KAST, abates, mortes, impacto, ADR e Round Swing; 1,00 é a média dos jogadores do Major.',
  statSwing: 'Swing',
  statKast: 'KAST',
  statUtility: 'Dano de utilitário',
  statOpenings: 'Aberturas V–D',
  statTrades: 'Trocas',
  backResult: 'Voltar ao resultado',
  composition: 'Leitura da composição',
  noAwper: 'Sem AWPer principal',
  noIgl: 'Sem IGL',
  manyRiflers: 'Muitos riflers',
  aggressiveLine: 'Line agressiva',
  tacticalLine: 'Line tática',
  revealed: 'Atributos revelados',
  hiddenStats: 'Atributos ocultos no Ranked',
  allMatches: 'Partidas da run',
  emptyTitle: 'Sua próxima era começa aqui.'
  ,modeIntro: 'Escolha quanto de informação você quer levar para a mesa.'
  ,noRepeat: 'Nenhum time pode aparecer duas vezes na mesma run.'
  ,majorRules: 'Stage 3: 3 vitórias classifica, 3 derrotas elimina. Toda série é MD3; a final é MD5.'
  ,autoDesc: 'O Major avança sozinho.'
  ,manualDesc: 'Controle série por série.'
  ,waitingResult: 'Aguardando primeiro resultado...'
  ,campaignRestoreFailed: 'Não foi possível restaurar esta campanha. O progresso salvo foi mantido.'
  ,statsSeed: 'Dados fictícios, coerentes e reproduzíveis pela seed.'
  ,map: 'Mapa'
  ,final: 'FINAL'
  ,waiting: 'AGUARDANDO'
  ,pending: 'A disputar'
  ,inProgress: 'Em andamento'
  ,mapInProgress: 'Mapa em progresso'
  ,live: 'Ao vivo'
  ,tbd: 'A definir'
  ,watchPause: 'Pausar'
  ,watchResume: 'Retomar'
  ,simPause: 'Pausar simulação'
  ,simResume: 'Retomar simulação'
  ,simPaused: 'Pausado'
  ,veryAggressive: 'muito agressivo'
  ,greatClutch: 'ótimo clutch'
  ,mainAwper: 'AWPer principal'
  ,tacticalProfile: 'perfil tático'
  ,consistentPlayer: 'jogador consistente'
  ,versatileProfile: 'perfil versátil'
  ,chooseStyleBeforeRoll: 'Escolha o estilo da sua organização antes de abrir a primeira oportunidade.'
  ,useAs: 'Usar como'
  ,howUsePlayer: 'Como deseja usar este jogador?', freeRolesHint: 'Funções livres neste modo: sem limite por posição.', dualRoleHint: 'Posição dupla'
  ,roleOccupied: 'Support já ocupado'
  ,samePlayerPicked: 'Mesmo jogador já escolhido'
  ,rifleLimitReached: 'Limite de rifles'
  ,lineHasAwper: 'AWPer já ocupado'
  ,lineHasIgl: 'IGL já ocupado'
  ,lineHasEntry: 'Entry já ocupado'
  ,lineHasLurker: 'Lurker já ocupado'
  ,orgComposition: 'Composição da organização'
  ,assignedRole: 'Função atribuída'
  ,invalidRole: 'Função indisponível'
  ,optional: 'opcional'
  ,noSupport: 'Sem support principal'
  ,compositionReady: 'Composição pronta para o servidor'
  ,featureDraftTitle: 'DRAFT CURADO'
  ,featureDraftDesc: 'Uma escolha por time. Cinco chances.'
  ,featureSeedTitle: 'SEED REAL'
  ,featureSeedDesc: 'Mesmo caminho, mesmas consequências.'
  ,featureRulesTitle: 'MR12 + OT'
  ,featureRulesDesc: 'Stage 3, playoffs e final MD5.'
  ,metaDescription: 'Draft de Counter-Strike com 311 elencos time-ano, 1.555 versões de jogadores e Major simulado por seed.'
  ,supportNudgeTitle: 'Curtiu o cs13a0?'
  ,supportNudgeMessage: 'Esse projeto é independente e mantido com tempo livre. Se quiser ajudar a manter domínio, melhorias e novas eras, apoie no Ko-fi.'
  ,supportOnKofi: 'Apoiar no Ko-fi'
  ,notNow: 'Agora não'
  ,footerDescription: 'Projeto independente de simulação e entretenimento competitivo.'
  ,sendFeedback: 'Enviar feedback'
  ,contact: 'Contato'
  ,independentProject: 'Projeto independente'
  ,curatedGameplayStats: 'Ratings e estatísticas são curados/adaptados para gameplay.'
  ,footerDisclaimer: 'cs13a0 é um projeto independente. Não é afiliado à Valve, HLTV, times, organizações ou jogadores. Ratings e estatísticas são curados/adaptados para gameplay.'
  ,about: 'Sobre'
  ,privacy: 'Privacidade'
  ,terms: 'Termos'
  ,aboutTitle: 'Sobre o cs13a0'
  ,aboutIntro: 'O cs13a0 é um simulador independente de draft e Major inspirado nas eras competitivas de Counter-Strike. A ideia é simples: você monta uma organização escolhendo jogadores de diferentes times e anos, define a identidade da sua line e tenta vencer uma simulação de Major contra equipes históricas e atuais.'
  ,aboutBorn: 'O projeto nasceu como uma experiência feita por fã, por amor ao CS e à história competitiva do jogo. A proposta não é criar um ranking oficial, mas uma experiência divertida, rejogável e com identidade própria.'
  ,aboutData: 'Os overalls, posições, títulos e estatísticas são curados e adaptados para gameplay. Alguns jogadores podem receber ajustes manuais para representar melhor impacto histórico, função, importância para a cena ou equilíbrio do jogo.'
  ,aboutBase: 'A base inicial é limitada e curada para manter o jogo leve, rápido e balanceável. Novos times, jogadores e eras podem ser adicionados com o tempo.'
  ,aboutFeedback: 'Feedbacks são bem-vindos. Se você encontrou um erro, quer sugerir um time ou jogador, ou tem uma ideia de melhoria, entre em contato.'
  ,aboutSupport: 'Se curtiu o projeto e quer ajudar a manter domínio, melhorias e novas eras, considere apoiar no Ko-fi.'
  ,playNow: 'Jogar agora'
  ,privacyTitle: 'Política de Privacidade'
  ,privacyNoAccount: 'O cs13a0 não exige cadastro. Você pode jogar diretamente no navegador, sem criar conta.'
  ,privacyLocalStorage: 'O jogo usa localStorage para salvar preferências locais, como idioma, tema claro/escuro, velocidade da simulação, modo manual/automático e dados da última run. O localStorage fica no seu navegador e não é enviado a servidores.'
  ,privacyFeedback: 'Se você enviar feedback pelo formulário ou e-mail, podem ser coletados: nome ou nickname (se informado), e-mail (se informado), jogador, time ou ano citado, sugestão, mensagem e seed da run (se enviada). O e-mail será usado apenas para responder ou entender melhor o feedback.'
  ,privacyKoFi: 'O projeto usa Ko-fi para apoio voluntário. Ao clicar no link do Ko-fi, você sai do cs13a0 e acessa uma plataforma externa, regida pela própria política de privacidade do Ko-fi.'
  ,privacyOnline: 'No modo online, nome do jogador, nome da organização, picks, resultados e seed da sala ficam somente na memória do servidor enquanto a sala existe. Nada disso é persistido em banco. Um token anônimo de retomada fica salvo apenas no localStorage deste navegador por até 120 segundos após a desconexão; reiniciar o servidor encerra as salas ativas.'
  ,privacyNoSell: 'Não vendemos dados pessoais. Não coletamos senhas. Não pedimos dados sensíveis.'
  ,privacyUpdates: 'Esta política pode ser atualizada conforme novas funcionalidades forem adicionadas.'
  ,privacyContact: 'Dúvidas sobre privacidade? Entre em contato:'
  ,termsTitle: 'Termos de Uso'
  ,termsIndependent: 'O cs13a0 é um projeto independente, criado por fãs, para entretenimento e simulação. Não é afiliado, patrocinado ou aprovado por Valve, HLTV, times, organizações ou jogadores.'
  ,termsTrademarks: 'Counter-Strike e marcas relacionadas pertencem aos seus respectivos proprietários.'
  ,termsGameplay: 'Ratings, overalls, posições e estatísticas são adaptados para gameplay. O usuário não deve interpretar os dados como ranking oficial.'
  ,termsConduct: 'O usuário não deve usar o site para assédio, spam ou abuso de formulário.'
  ,termsChanges: 'O projeto pode alterar jogadores, ratings, regras e modos a qualquer momento.'
  ,termsKoFi: 'O apoio via Ko-fi é voluntário e não compra vantagem dentro do jogo.'
  ,termsAvailability: 'O site pode ficar indisponível temporariamente por manutenção. Se houver modo online no futuro, salas podem expirar e dados temporários podem ser apagados.'
  ,termsContact: 'Dúvidas sobre os termos? Entre em contato:'
  ,contactTitle: 'Contato'
  ,contactIntro: 'Quer entrar em contato? Use o e-mail abaixo para sugerir correções, reportar bugs, propor melhorias ou falar sobre parcerias.'
  ,contactEmail: 'E-mail principal'
  ,contactSendEmail: 'Enviar e-mail'
  ,contactSuggestions: 'Você pode entrar em contato para: sugerir correção de jogador, sugerir novo time, reportar bug, sugerir melhoria visual, sugerir balanceamento ou falar sobre parcerias e divulgação.'
  ,footerNav: 'Navegação'
  ,credits: 'Créditos'
  ,creditsTitle: 'Créditos e licenças'
  ,creditsIntro: 'O cs13a0 é feito por fãs. Esta página registra de onde vêm os dados históricos, as bandeiras e as imagens do jogo, e sob quais licenças eles são usados.'
  ,creditsDataTitle: 'Dados históricos'
  ,creditsDataSource: 'Os dados históricos de times, elencos, técnicos e resultados de Majors vêm da Liquipedia, mantida pela comunidade, e são usados sob a licença Creative Commons Atribuição-CompartilhaIgual 3.0 (CC BY-SA 3.0).'
  ,creditsDataFiles: 'Os arquivos de dados da expansão histórica (teams.expansion.game.json, players.expansion.game.json, coaches.expansion.game.json, identities.game.json e, futuramente, o arquivo de qualifiers) são adaptações desse conteúdo e são distribuídos sob a mesma licença CC BY-SA 3.0.'
  ,creditsRatings: 'Os ratings, overalls e atributos do jogo são números modelados pelo próprio cs13a0 para gameplay. Eles não fazem parte dos dados da Liquipedia e não devem ser lidos como ranking oficial.'
  ,creditsSourcesTitle: 'Páginas consultadas'
  ,creditsSourcesIntro: 'Cada página da Liquipedia usada na importação fica registrada aqui com o id da revisão lida.'
  ,creditsSourcesEmpty: 'Nenhuma página registrada ainda. A lista aparece quando a importação histórica for publicada.'
  ,creditsRevision: 'revisão'
  ,creditsFlagsTitle: 'Bandeiras'
  ,creditsFlags: 'As bandeiras de países vêm do pacote flag-icons, distribuído sob a licença MIT e hospedado junto com o jogo.'
  ,creditsVisualsTitle: 'Escudos e avatares'
  ,creditsVisuals: 'Por padrão, os escudos de times e os avatares de jogadores são gerados pelo próprio jogo a partir de formas geométricas e cores derivadas do nome, sem reproduzir logo real de organização nem foto de pessoa. Algumas organizações e alguns campeonatos podem exibir o logo oficial deles, usado de forma nominativa (só pra identificação, sem sugerir afiliação, patrocínio ou endosso) — ver "Não afiliação" abaixo.'
  ,creditsAffiliationTitle: 'Não afiliação'
  ,creditsAffiliation: 'O cs13a0 não é afiliado, patrocinado nem endossado pela Valve, pela Liquipedia, pela HLTV, por organizadoras de torneios, times ou jogadores. Counter-Strike e as demais marcas citadas pertencem aos seus respectivos proprietários.'
  ,creditsLicenseLink: 'Texto da licença CC BY-SA 3.0'
  ,creditsLiquipediaLink: 'Liquipedia Counter-Strike'
  ,creditsFlagIconsLink: 'flag-icons no GitHub (licença MIT)'
  ,creditsContact: 'Encontrou um erro de atribuição ou quer pedir a remoção de algo? Entre em contato:'
  ,placementChampion: 'Campeão'
  ,placementRunnerUp: 'Vice-campeão'
  ,placement3to4: '3º–4º'
  ,placement5to8: '5º–8º'
  ,placementStage3: 'Eliminado no Stage 3'
  ,placementStage1: 'Eliminado no Stage 1'
  ,placementStage2: 'Eliminado no Stage 2'
  ,stage1: 'Stage 1'
  ,stage2: 'Stage 2'
  ,dynasty: 'Dinastia'
  ,dynastyDesc: 'Atributos visíveis como no Normal. Comece no Stage 1, ganhe prêmios, vire Legend e siga com a mesma organização por vários Majors.'
  ,dynastyMajorNumber: 'Major'
  ,dynastyChallenger: 'Challenger'
  ,dynastyLegend: 'Legend'
  ,dynastyTitles: 'Títulos'
  ,dynastyCash: 'Caixa'
  ,dynastyPrize: 'Premiação'
  ,dynastyEntry: 'Entrada'
  ,dynastyNextMajor: 'Próximo Major'
  ,dynastyEnd: 'Encerrar dinastia'
  ,cancel: 'Cancelar'
  ,dynastyEndConfirm: 'Encerrar a dinastia apaga o histórico e o caixa. Continuar?'
  ,dynastyHistory: 'Histórico da dinastia'
  ,dynastyCoach: 'Coach'
  ,coachDraftTitle: 'Escolha o coach'
  ,coachDraftDesc: 'Três coaches reais de times que você não usou no draft. O coach pesa na força do time, na pausa tática, no lado TR e na química com jogadores do time dele.'
  ,coachReroll: 'Sortear outros coaches'
  ,coachPick: 'Contratar'
  ,coachTactics: 'Tática'
  ,coachDiscipline: 'Disciplina'
  ,coachAggression: 'Agressão'
  ,coachDevelopment: 'Desenvolvimento'
  ,coachNeedsReview: 'Coach de ano vizinho, a confirmar'
  ,coachStaff: 'Comissão técnica'
  ,dynastyWindow: 'Janela de transferências'
  ,windowIntro: 'O elenco evoluiu com o Major. Venda, compre, troque o coach e confirme para ir ao próximo Major.'
  ,windowEvolution: 'Evolução do elenco'
  ,windowVersion: 'Nova versão'
  ,windowDrift: 'Rendimento'
  ,windowStable: 'Estável'
  ,windowCash: 'Caixa após as trocas'
  ,windowMovesLeft: 'Trocas restantes'
  ,windowLineup: 'Elenco'
  ,windowSell: 'Vender'
  ,windowSelling: 'Vendendo'
  ,windowProposals: 'Propostas pelos seus jogadores'
  ,windowMarket: 'Mercado'
  ,windowFocus: 'Para a posição mais fraca'
  ,windowTarget: 'Alvo livre (+25%)'
  ,windowSearch: 'Buscar jogador pelo nick'
  ,windowBuy: 'Comprar'
  ,windowPickSale: 'Escolha primeiro quem sai do elenco'
  ,windowMoves: 'Trocas feitas'
  ,windowUndo: 'Desfazer'
  ,windowCoachKeep: 'Manter coach'
  ,windowCoachOffers: 'Coaches disponíveis'
  ,windowHire: 'Contratar'
  ,windowConfirm: 'Confirmar e ir ao próximo Major'
  ,windowNoCash: 'Caixa insuficiente para essa troca'
  ,windowNoMoves: 'Sem trocas restantes nesta janela'
  ,windowInvalidMove: 'Essa troca não é possível'
  ,windowFixRoles: 'Ajuste as posições antes de confirmar'
  ,openTeam: 'Abrir time'
  ,openPlayerDetails: 'Abrir detalhes do jogador'
  ,dynastyEra: 'Era'
  ,lineageTitle: 'Linhagem'
  ,overviewStage: 'Estágio'
  ,overviewSwissWord: 'Suíço'
  ,overviewMyMatch: 'Minha partida'
  ,overviewMajor: 'Visão do Major'
  ,overviewStandings: 'Tabela'
  ,overviewBracket: 'Chaveamento'
  ,overviewPlayoffs: 'Playoffs'
  ,overviewEliminated: 'Eliminados'
  ,overviewTbd: 'A definir'
  ,overviewBuchholz: 'Buchholz'
  ,overviewActive: 'Em disputa'
  ,overviewQualified: 'Classificado'
  ,overviewOut: 'Eliminado'
  ,overviewChampion: 'Campeão'
  ,overviewInPlayoffs: 'Nos playoffs'
  ,overviewNoRounds: 'A primeira rodada ainda não começou.'
  ,overviewSwiss: 'Stage 3 · Suíço'
  ,overviewRecord: 'V–D'
  ,overviewRound: 'Rodada'
  ,mapNotPlayed: 'Não disputado'
  ,mapStart: 'Início do mapa'
  ,overviewCollapse: 'Recolher'
  ,overviewExpand: 'Expandir'
  ,overtime: 'Overtime'
  ,roleAwper: 'AWPer'
  ,roleIgl: 'Capitão'
  ,roleSupport: 'Suporte'
  ,roleRifler: 'Rifler'
  ,yourOrg: 'Sua Org'
  ,titleGoatCs: 'GOAT do CS'
  ,titleGoatCsgo: 'GOAT do CS:GO'
  ,titleGoatCsgoPeak: 'GOAT do CS:GO Peak'
  ,badge55Teams: '311 TIMES'
  ,badge275Players: '1.555 JOGADORES'
  ,badgeYears: '2013–2026'
  ,badgeSharedSeed: 'SEED COMPARTILHÁVEL'
  ,teams: 'times'
  ,teamsPageEyebrow: 'Arquivo de times'
  ,teamsPageTitle: 'Todos os times'
  ,teamsPageIntro: 'Elencos agrupados por ano e ordenados pela melhor campanha no Major. Abra qualquer time para ver os cinco jogadores, roles, overall e prêmios do player-year correto.'
  ,players: 'jogadores'
  ,playersPageEyebrow: 'Ranking de jogadores'
  ,playersPageTitle: 'Jogadores'
  ,playersPageIntro: 'Ranking visual por overall e por função, usando apenas os dados atuais de cada player-year.'
  ,playersFilters: 'Filtros de jogadores'
  ,year: 'Ano'
  ,all: 'Todos'
  ,role: 'Role'
  ,overallMin: 'Overall mínimo'
  ,overallMax: 'Overall máximo'
  ,onlyTop20: 'Apenas Top 20 HLTV'
  ,onlyMajorAwards: 'Apenas MVP/EVP'
  ,onlyMajorChampions: 'Apenas campeões de Major'
  ,overallRanking: 'Ranking geral por overall'
  ,byRole: 'Por função'
  ,roleRankings: 'Ranking por posição'
  ,top: 'Top'
  ,pistolRound: 'Pistol'
  ,pistols: 'Pistols'
  ,comeback: 'Virada'
  ,halfTime: 'Intervalo'
  ,tacticalTimeout: 'Pausa tática'
  ,roundInProgress: 'em andamento'
  ,timeoutsLeft: 'pausa restante'
  ,timeoutCalled: 'Pausa tática acionada'
  ,timeoutWindow: 'Momento ideal para pausar'
  ,timeoutEarly: 'Pausa cedo · efeito reduzido'
  ,timeoutLate: 'Pausa tardia · efeito reduzido'
  ,timeoutWindowHint: 'Pausar entre 2 e 4 derrotas seguidas dá o efeito máximo'
  ,pickSide: 'Escolha o lado inicial'
  ,pickSideHint: 'Seu adversário escolheu o mapa. Você começa de qual lado?'
  ,pickSideDecider: 'Você venceu a faca. Começa de qual lado?'
  ,sideCt: 'Começar de CT'
  ,sideT: 'Começar de TR'
  ,ecoCall: 'Call de economia'
  ,ecoCallHint: 'Vocês perderam o pistol. Como jogar o segundo round?'
  ,ecoCallForce: 'Forçar'
  ,ecoCallForceHint: 'Compra o que dá agora: chance real no round 2, economia arriscada se perder.'
  ,ecoCallSave: 'Guardar'
  ,ecoCallSaveHint: 'Entrega o round 2 para garantir um full buy no round 3.'
  ,money: 'dinheiro'
  ,vetoTitle: 'Veto de mapas'
  ,vetoYourTurn: 'Sua vez'
  ,vetoWaiting: 'Aguardando'
  ,vetoBanNow: 'Bana um mapa'
  ,vetoPickNow: 'Escolha um mapa'
  ,vetoBanned: 'Banido'
  ,vetoPicked: 'Pick'
  ,vetoDecider: 'Decider'
  ,vetoAvailable: 'Disponível'
  ,vetoOpponentTurn: 'O adversário está decidindo…'
  ,decisionCountdown: 'Decide em'
  ,opponentDeciding: 'Adversário decidindo…'
  ,killFeed: 'Feed de kills'
  ,topFraggers: 'Frags do mapa'
  ,sideLabel: 'Lado'
  ,offlineDecisionsFull: 'Veto, escolha de lado, call de economia e pausa tática nas suas mãos'
  ,offlineDecisionsPauseOnly: 'Pausa tática nas suas mãos; veto, escolha de lado e economia automáticos'
} as const;

type TranslationKey = keyof typeof pt;

const dictionaries: Record<Language, Record<TranslationKey, string>> = {
  'pt-BR': pt,
  es: {
    ...pt,
    play: 'Jugar', headline: 'Monta una alineación imposible y sobrevive al Major.', subheadline: 'Sortea equipos legendarios, elige solo un jugador por plantilla e intenta vencer dinastías históricas.', curated: 'Base curada con 311 plantillas equipo-año, 1.555 versiones de jugadores y 14 años de Majors entre 2013 y 2026. Desafío actual: una elección por equipo sorteado, cinco picks, Stage 3, playoffs y final MD5.', chooseMode: 'Elige tu cola', premierDesc: 'Mira el overall y los atributos durante el draft. Ideal para la primera partida.', faceitDesc: 'En Faceit eliges por intuición. Los números aparecen después.', chooseStyle: 'Estilo de la organización', aggressive: 'Agresivo', balanced: 'Equilibrado', tactical: 'Táctico', aggressiveDesc: 'Más potencia y entry, menos consistencia.', tempo: 'Tempo', tempoDesc: 'Ritmo alto: pistolas fuertes, momentum rápido, juega por el lado T.', reativo: 'Reactivo', reativoDesc: 'Lee el juego: fuerte en CT y castiga el round roto del rival.', resiliente: 'Resiliente', resilienteDesc: 'Cabeza fría: se recupera de derrotas, clutch y serie larga.', balancedDesc: 'Consistencia y mental sin grandes riesgos.', tacticalDesc: 'IGL, apoyo y mental en primer plano.', rollTeam: 'Sortear equipo', teamReroll: 'Reroll de equipo', rerollTeam: 'Cambiar equipo', teamRerolled: 'Equipo cambiado', noRerollTeams: 'No hay otro equipo disponible', opportunity: 'Oportunidad', pickOne: 'Elige solo un jugador de esta plantilla.', choosePlayer: 'Elegir jugador', close: 'Cerrar', orgHud: 'HUD de la organización', complete: 'Alineación confirmada', estimatedPower: 'Poder estimado', coachSide: 'Prefiere', startMajor: 'Comenzar Major', majorSetup: 'Configuración del Major', manual: 'Manual', automatic: 'Automático', simulationMode: 'Modo de simulación', speed: 'Velocidad', normal: 'Normal', fast: 'Rápido', ultra: 'Ultra', insta: 'Insta', enterMajor: 'Entrar al Stage 3', startSeries: 'Iniciar serie', nextMatch: 'Siguiente partida', skipMap: 'Saltar mapa actual', round: 'Ronda', seriesChance: 'Probabilidad aproximada', result: 'Resultado de la partida', champion: 'CAMPEÓN DEL MAJOR', eliminated: 'PARTIDA FINALIZADA', campaign: 'Campaña', placement: 'Posición', seriesWon: 'Series ganadas', seriesLost: 'Series perdidas', mapsWon: 'Mapas ganados', mapsLost: 'Mapas perdidos', tryAgain: 'Intentar de nuevo', seeStats: 'Ver estadísticas', copySeed: 'Copiar seed', shareRun: 'Compartir partida', newSeed: 'Nueva seed', copied: 'Enlace copiado', stats: 'Estadísticas de la partida', runMvp: 'MVP de la partida', backResult: 'Volver al resultado', composition: 'Lectura de composición', noAwper: 'Sin AWPer principal', noIgl: 'Sin IGL', manyRiflers: 'Demasiados riflers', aggressiveLine: 'Alineación agresiva', tacticalLine: 'Alineación táctica', revealed: 'Atributos revelados', hiddenStats: 'Atributos ocultos en Faceit', allMatches: 'Partidas de la run', emptyTitle: 'Tu próxima era empieza aquí.', modeIntro: 'Elige cuánta información quieres llevar a la mesa.', noRepeat: 'Un equipo no puede aparecer dos veces en la misma partida.', majorRules: 'Stage 3: 3 victorias clasifican y 3 derrotas eliminan. Todas las series son MD3; la final es MD5.', autoDesc: 'El Major avanza solo.', manualDesc: 'Controla cada serie.', waitingResult: 'Esperando el primer resultado...', statsSeed: 'Datos ficticios, coherentes y reproducibles por la seed.', map: 'Mapa', final: 'FINAL', waiting: 'ESPERANDO', veryAggressive: 'muy agresivo', greatClutch: 'gran clutch', mainAwper: 'AWPer principal', tacticalProfile: 'perfil táctico', consistentPlayer: 'jugador consistente', versatileProfile: 'perfil versátil', chooseStyleBeforeRoll: 'Elige el estilo de tu organización antes de abrir la primera oportunidad.', useAs: 'Usar como', howUsePlayer: '¿Cómo quieres usar este jugador?', freeRolesHint: 'Funciones libres en este modo: sin límite por posición.', dualRoleHint: 'Posición doble', roleOccupied: 'Función ocupada', samePlayerPicked: 'El mismo jugador ya fue elegido', rifleLimitReached: 'Límite de rifles alcanzado', lineHasAwper: 'Tu equipo ya tiene un AWPer', lineHasIgl: 'Tu equipo ya tiene un IGL', lineHasEntry: 'Tu equipo ya tiene un entry/opener', lineHasLurker: 'Tu equipo ya tiene un lurker/closer', orgComposition: 'Composición de la organización', assignedRole: 'Función asignada', invalidRole: 'Elige una función válida para este jugador.', optional: 'opcional', noSupport: 'Sin support principal'
  },
  en: {
    ...pt,
    play: 'Play', headline: 'Build an impossible lineup and survive the Major.', subheadline: 'Roll legendary teams, choose one player from each roster, and try to beat historic dynasties.', curated: 'Curated pool with 311 team-year rosters, 1,555 player versions, and 14 Major years from 2013 through 2026. Current challenge: one pick per rolled team, five picks, Stage 3, playoffs, and a BO5 final.', chooseMode: 'Choose your queue', premierDesc: 'See overall, attributes, title, and rarity throughout the draft. Best for a first run.', faceitDesc: 'In Faceit you pick by feel. The numbers appear later.', chooseStyle: 'Organization style', aggressive: 'Aggressive', balanced: 'Balanced', tactical: 'Tactical', aggressiveDesc: 'More firepower and entry, less consistency.', tempo: 'Tempo', tempoDesc: 'High pace: strong pistols, fast momentum, plays from the T side.', reativo: 'Reactive', reativoDesc: 'Reads the game: strong on CT and punishing the rival\'s broken rounds.', resiliente: 'Resilient', resilienteDesc: 'Cold head: recovers from losses, clutch and long series.', balancedDesc: 'Consistency and mental with no major risks.', tacticalDesc: 'IGL, support, and mental come first.', rollTeam: 'Roll team', teamReroll: 'Team reroll', rerollTeam: 'Reroll team', teamRerolled: 'Team rerolled', noRerollTeams: 'No other team available', opportunity: 'Opportunity', pickOne: 'Choose only one player from this roster.', choosePlayer: 'Choose player', close: 'Close', orgHud: 'Organization HUD', complete: 'Lineup confirmed', estimatedPower: 'Estimated power', coachSide: 'Prefers', startMajor: 'Start Major', majorSetup: 'Major setup', manual: 'Manual', automatic: 'Automatic', simulationMode: 'Simulation mode', speed: 'Speed', normal: 'Normal', fast: 'Fast', ultra: 'Ultra', insta: 'Insta', enterMajor: 'Enter Stage 3', startSeries: 'Start series', nextMatch: 'Next match', skipMap: 'Skip current map', round: 'Round', seriesChance: 'Approximate chance', result: 'Run result', champion: 'MAJOR CHAMPION', eliminated: 'RUN OVER', campaign: 'Campaign', placement: 'Placement', seriesWon: 'Series won', seriesLost: 'Series lost', mapsWon: 'Maps won', mapsLost: 'Maps lost', tryAgain: 'Try again', seeStats: 'View statistics', copySeed: 'Copy seed', shareRun: 'Share run', newSeed: 'New seed', copied: 'Link copied', stats: 'Run statistics', runMvp: 'Run MVP', backResult: 'Back to result', composition: 'Composition readout', noAwper: 'No primary AWPer', noIgl: 'No IGL', manyRiflers: 'Too many riflers', aggressiveLine: 'Aggressive lineup', tacticalLine: 'Tactical lineup', revealed: 'Attributes revealed', hiddenStats: 'Attributes hidden in Faceit', allMatches: 'Run matches', emptyTitle: 'Your next era starts here.', modeIntro: 'Choose how much information you want at the table.', noRepeat: 'A team cannot appear twice in the same run.', majorRules: 'Stage 3: 3 wins qualify and 3 losses eliminate. Every series is BO3; the final is BO5.', autoDesc: 'The Major advances on its own.', manualDesc: 'Control each series.', waitingResult: 'Waiting for the first result...', statsSeed: 'Fictional, coherent data reproducible by seed.', map: 'Map', final: 'FINAL', waiting: 'WAITING', veryAggressive: 'very aggressive', greatClutch: 'great clutch player', mainAwper: 'primary AWPer', tacticalProfile: 'tactical profile', consistentPlayer: 'consistent player', versatileProfile: 'versatile profile', chooseStyleBeforeRoll: 'Choose your organization style before opening the first opportunity.', useAs: 'Use as', howUsePlayer: 'How do you want to use this player?', freeRolesHint: 'Free roles in this mode: no per-position limit.', dualRoleHint: 'Dual position', roleOccupied: 'Role occupied', samePlayerPicked: 'Same player already selected', rifleLimitReached: 'Rifle limit reached', lineHasAwper: 'Your lineup already has an AWPer', lineHasIgl: 'Your lineup already has an IGL', lineHasEntry: 'Your lineup already has an entry/opener', lineHasLurker: 'Your lineup already has a lurker/closer', orgComposition: 'Organization composition', assignedRole: 'Assigned role', invalidRole: 'Choose a valid role for this player.', optional: 'optional', noSupport: 'No primary support'
  }
};

Object.assign(dictionaries.es, {
  campaignRestoreFailed: 'No se pudo restaurar esta campaña. El progreso guardado se mantuvo.',
  overviewInPlayoffs: 'En los playoffs', pistolRound: 'Pistol', pistols: 'Pistols', comeback: 'Remontada', halfTime: 'Descanso', tacticalTimeout: 'Pausa táctica', roundInProgress: 'en curso', timeoutsLeft: 'pausa restante', timeoutCalled: 'Pausa táctica pedida', timeoutWindow: 'Momento ideal para pausar', timeoutEarly: 'Pausa temprana · efecto reducido', timeoutLate: 'Pausa tardía · efecto reducido', timeoutWindowHint: 'Pausar entre 2 y 4 derrotas seguidas da el efecto máximo',
  pickSide: 'Elige el lado inicial', pickSideHint: 'Tu rival eligió el mapa. ¿De qué lado empiezas?', pickSideDecider: 'Ganaste el cuchillo. ¿De qué lado empiezas?', sideCt: 'Empezar de CT', sideT: 'Empezar de TR',
  ecoCall: 'Call de economía', ecoCallHint: 'Perdieron el pistol. ¿Cómo jugar la segunda ronda?', ecoCallForce: 'Forzar', ecoCallForceHint: 'Compra lo que alcanza: opción real en la ronda 2, economía en riesgo si pierden.', ecoCallSave: 'Guardar', ecoCallSaveHint: 'Cede la ronda 2 para asegurar un full buy en la ronda 3.', money: 'dinero',
  vetoTitle: 'Veto de mapas', vetoYourTurn: 'Tu turno', vetoWaiting: 'Esperando', vetoBanNow: 'Banea un mapa', vetoPickNow: 'Elige un mapa', vetoBanned: 'Baneado', vetoPicked: 'Pick', vetoDecider: 'Decider', vetoAvailable: 'Disponible', vetoOpponentTurn: 'El rival está decidiendo…', decisionCountdown: 'Decide en', opponentDeciding: 'Rival decidiendo…', killFeed: 'Feed de kills', topFraggers: 'Frags del mapa', sideLabel: 'Lado',
  offlineDecisionsFull: 'Veto, elección de lado, call de economía y pausa táctica en tus manos', offlineDecisionsPauseOnly: 'Pausa táctica en tus manos; veto, elección de lado y economía automáticos',
  quarterfinal: 'Cuartos de final',
  semifinal: 'Semifinal',
  playSameSeed: 'Jugar con la misma seed',
  premier: 'Normal',
  faceit: 'Ranked',
  faceitDesc: 'En Ranked eliges por intuición. Los números aparecen después.',
  pro: 'PRO',
  proDesc: 'Draft totalmente ciego, 1 reroll total y posiciones manuales antes del reveal.',
  placementStage1: 'Eliminado en el Stage 1', placementStage2: 'Eliminado en el Stage 2', stage1: 'Stage 1', stage2: 'Stage 2',
  dynasty: 'Dinastía', dynastyDesc: 'Atributos visibles como en Normal. Empieza en el Stage 1, gana premios, conviértete en Legend y sigue con la misma organización durante varios Majors.',
  dynastyMajorNumber: 'Major', dynastyChallenger: 'Challenger', dynastyLegend: 'Legend', dynastyTitles: 'Títulos', dynastyCash: 'Caja', dynastyPrize: 'Premio', dynastyEntry: 'Entrada',
  dynastyNextMajor: 'Próximo Major', cancel: 'Cancelar', dynastyEnd: 'Cerrar dinastía', dynastyEndConfirm: 'Cerrar la dinastía borra el historial y la caja. ¿Continuar?', dynastyHistory: 'Historial de la dinastía',
  dynastyCoach: 'Coach', coachDraftTitle: 'Elige el coach', coachDraftDesc: 'Tres coaches reales de equipos que no usaste en el draft. El coach influye en la fuerza del equipo, la pausa táctica, el lado T y la química con jugadores de su equipo.', coachReroll: 'Sortear otros coaches', coachPick: 'Contratar', coachTactics: 'Táctica', coachDiscipline: 'Disciplina', coachAggression: 'Agresión', coachDevelopment: 'Desarrollo', coachNeedsReview: 'Coach de un año cercano, por confirmar', coachStaff: 'Cuerpo técnico',
  dynastyWindow: 'Ventana de fichajes', windowIntro: 'La plantilla evolucionó con el Major. Vende, compra, cambia el coach y confirma para ir al siguiente Major.', windowEvolution: 'Evolución de la plantilla', windowVersion: 'Nueva versión', windowDrift: 'Rendimiento', windowStable: 'Estable', windowCash: 'Caja tras los fichajes', windowMovesLeft: 'Cambios restantes', windowLineup: 'Plantilla', windowSell: 'Vender', windowSelling: 'Vendiendo', windowProposals: 'Ofertas por tus jugadores', windowMarket: 'Mercado', windowFocus: 'Para la posición más débil', windowTarget: 'Objetivo libre (+25%)', windowSearch: 'Buscar jugador por nick', windowBuy: 'Comprar', windowPickSale: 'Elige primero quién sale de la plantilla', windowMoves: 'Cambios hechos', windowUndo: 'Deshacer', windowCoachKeep: 'Mantener coach', windowCoachOffers: 'Coaches disponibles', windowHire: 'Contratar', windowConfirm: 'Confirmar e ir al siguiente Major', windowNoCash: 'Caja insuficiente para ese cambio', windowNoMoves: 'Sin cambios restantes en esta ventana', windowInvalidMove: 'Ese cambio no es posible', windowFixRoles: 'Ajusta las posiciones antes de confirmar', openTeam: 'Abrir equipo', openPlayerDetails: 'Abrir detalles del jugador', dynastyEra: 'Era', lineageTitle: 'Linaje',
  overviewStage: 'Etapa', overviewSwissWord: 'Suizo',
  proBlindOffer: 'Oferta PRO oculta',
  proBlindOfferDesc: 'Elige sin ver nombre, overall, función, rareza ni premios.',
  proHiddenPlayer: 'Jugador oculto',
  proBlindDraft: 'Draft ciego',
  proRerollUsed: 'Reroll PRO usado',
  proChooseStyleTitle: 'Elige el estilo de tu equipo',
  proChooseStyleDesc: 'El estilo solo vale para esta run PRO y se aplicará después de las posiciones.',
  proAssignRolesTitle: 'Elige manualmente las posiciones',
  proAssignRolesDesc: 'Cada posición debe usarse una sola vez. Los datos reales aparecen solo en el reveal.',
  proRevealTitle: 'PRO Reveal',
  proRevealDesc: 'Datos revelados. La simulación usa el overall efectivo de esta run.',
  proConfirmRoles: 'Confirmar posiciones',
  proRoleMissing: 'Faltan posiciones obligatorias',
  proRoleDuplicate: 'Hay posición duplicada',
  proBaseOvr: 'OVR base',
  proEffectiveOvr: 'OVR PRO',
  proChosenRole: 'Elegido',
  proRealRole: 'Real',
  proFitPrimary: 'posición correcta',
  proFitSecondary: 'posición secundaria aceptable',
  proFitIncompatible: 'fuera de posición',
  proFitSevere: 'fuera de posición grave',
  hiddenStats: 'Atributos ocultos en Ranked',
  addAs: 'Añadir como',
  pending: 'Por disputar',
  inProgress: 'En curso',
  mapInProgress: 'Mapa en curso',
  live: 'En vivo',
  tbd: 'Por definir',
  watchPause: 'Pausar',
  watchResume: 'Reanudar',
  simPause: 'Pausar simulación',
  simResume: 'Reanudar simulación',
  simPaused: 'En pausa',
  downloadRunImage: 'Descargar imagen de la partida',
  shareImage: 'Compartir imagen',
  copyRunLink: 'Copiar enlace de la partida',
  worstRating: 'Peor rating',
  majorMvp: 'MVP del Major',
  bestTeam: 'Mejor equipo',
  topPlayers: 'Mejores jugadores',
  teamRatings: 'Equipos por rating',
  clutchKing: 'Rey del clutch',
  highlightReel: 'Destacado',
  rating: 'Rating',
  awardsUnavailable: 'Premios no disponibles para esta partida.',
  showStats: 'Ver estadísticas',
  hideStats: 'Cerrar estadísticas',
  team: 'Equipo',
  belowExpected: 'Por debajo de lo esperado',
  rating3: 'Rating 3.0',
  rating3Help: 'Rating 3.0 aproximado: HLTV no publica los pesos oficiales. Combina KAST, bajas, muertes, impacto, ADR y Round Swing; 1,00 es la media de los jugadores del Major.',
  statSwing: 'Swing',
  statKast: 'KAST',
  statUtility: 'Daño de utilidad',
  statOpenings: 'Aperturas G–P',
  statTrades: 'Intercambios',
  configurationSaved: 'Configuración guardada',
  automatic: 'Automático',
  manual: 'Manual',
  normal: 'Normal',
  fast: 'Rápido',
  ultra: 'Ultra',
  samePlayerPicked: 'El mismo jugador ya fue elegido',
  invalidRole: 'Función no disponible',
  rifleLimitReached: 'Límite de rifles',
  lineHasAwper: 'AWPer ya ocupado',
  lineHasIgl: 'IGL ya ocupado',
  roleOccupied: 'Support ya ocupado',
  lineHasEntry: 'Entry ya ocupado',
  lineHasLurker: 'Lurker ya ocupado',
  mapsPlayed: 'Mapas jugados',
  roundsWon: 'Rondas ganadas',
  roundsLost: 'Rondas perdidas',
  maps: 'Mapas',
  record: 'Récord',
  imageDownloaded: 'Imagen de la partida descargada',
  imageDownloadFailed: 'No se pudo generar la imagen. El enlace sigue disponible.',
  supportNudgeTitle: '¿Te gustó cs13a0?',
  supportNudgeMessage: 'Este proyecto es independiente y se mantiene en tiempo libre. Si quieres ayudar a mantener el dominio, mejoras y nuevas eras, apóyalo en Ko-fi.',
  supportOnKofi: 'Apoyar en Ko-fi',
  notNow: 'Ahora no',
  footerDescription: 'Proyecto independiente de simulación y entretenimiento competitivo.',
  sendFeedback: 'Enviar feedback',
  contact: 'Contacto',
  independentProject: 'Proyecto independiente',
  curatedGameplayStats: 'Ratings y estadísticas son curados/adaptados para gameplay.',
  footerDisclaimer: 'cs13a0 es un proyecto independiente. No está afiliado a Valve, HLTV, equipos, organizaciones ni jugadores. Los ratings y las estadísticas son curados/adaptados para gameplay.',
  compositionReady: 'Composición lista para el servidor',
  featureDraftTitle: 'DRAFT CURADO',
  featureDraftDesc: 'Una elección por equipo. Cinco oportunidades.',
  featureSeedTitle: 'SEED REAL',
  featureSeedDesc: 'Mismo camino, mismas consecuencias.',
  featureRulesTitle: 'MR12 + OT',
  featureRulesDesc: 'Stage 3, playoffs y final MD5.',
  metaDescription: 'Draft de Counter-Strike con 311 plantillas equipo-año, 1.555 versiones de jugadores y Major simulado por seed.'
});

Object.assign(dictionaries.en, {
  campaignRestoreFailed: 'This campaign could not be restored. Your saved progress was kept.',
  playOnline: 'Play online',
  accountCta: 'Sign in or create account',
  accountCtaTag: 'NEW',
  accountCtaHint: 'Collection mode: packs, saved team, season and upgrader',
  heroHeadlineLine1: 'Build an Impossible',
  heroHeadlineLine2: 'Lineup and Survive',
  heroHeadlineAccent: 'THE MAJOR.',
  homeSeoEyebrow: 'COUNTER-STRIKE THROUGH THE ERAS',
  homeSeoTitle: 'Your tournament, your lineup, your story',
  homeSeoCopy: 'In cs13a0, you build a Counter-Strike lineup with players and historic rosters, from the roots of CS 1.6 through the CS:GO and CS2 eras. Choose roles, combine positions, and compete in a full championship through a seed-based Major campaign. Each run features competitive maps, vetoes, economy, tactics, utility, and smokes, plus decisions that can change the course of a match. Compare stars, AWPers, riflers, IGLs, and supports from different seasons, test playstyles, and create matchups that never happened. cs13a0 is free, runs in your browser, and turns competitive history into a strategic challenge.',
  quarterfinal: 'Quarterfinals',
  semifinal: 'Semifinal',
  playSameSeed: 'Play the same seed',
  premier: 'Normal',
  faceit: 'Ranked',
  faceitDesc: 'In Ranked you pick by feel. The numbers appear later.',
  pro: 'PRO',
  proDesc: 'Fully blind draft, 1 total reroll, and manual positions before reveal.',
  placementStage1: 'Eliminated in Stage 1', placementStage2: 'Eliminated in Stage 2', stage1: 'Stage 1', stage2: 'Stage 2',
  dynasty: 'Dynasty', dynastyDesc: 'Attributes visible like Normal. Start in Stage 1, earn prize money, become a Legend and keep the same organization across Majors.',
  dynastyMajorNumber: 'Major', dynastyChallenger: 'Challenger', dynastyLegend: 'Legend', dynastyTitles: 'Titles', dynastyCash: 'Cash', dynastyPrize: 'Prize', dynastyEntry: 'Entry',
  dynastyNextMajor: 'Next Major', cancel: 'Cancel', dynastyEnd: 'End dynasty', dynastyEndConfirm: 'Ending the dynasty erases its history and cash. Continue?', dynastyHistory: 'Dynasty history',
  dynastyCoach: 'Coach', coachDraftTitle: 'Pick your coach', coachDraftDesc: 'Three real coaches from teams you did not draft from. The coach shapes team strength, the tactical timeout, the T side and chemistry with players from their own team.', coachReroll: 'Draw other coaches', coachPick: 'Hire', coachTactics: 'Tactics', coachDiscipline: 'Discipline', coachAggression: 'Aggression', coachDevelopment: 'Development', coachNeedsReview: 'Coach from a nearby year, to be confirmed', coachStaff: 'Coaching staff',
  dynastyWindow: 'Transfer window', windowIntro: 'The roster evolved with the Major. Sell, buy, swap the coach and confirm to move on to the next Major.', windowEvolution: 'Roster evolution', windowVersion: 'New version', windowDrift: 'Form', windowStable: 'Stable', windowCash: 'Cash after moves', windowMovesLeft: 'Moves left', windowLineup: 'Roster', windowSell: 'Sell', windowSelling: 'Selling', windowProposals: 'Offers for your players', windowMarket: 'Market', windowFocus: 'For the weakest position', windowTarget: 'Free target (+25%)', windowSearch: 'Search player by nick', windowBuy: 'Buy', windowPickSale: 'Pick who leaves the roster first', windowMoves: 'Moves made', windowUndo: 'Undo', windowCoachKeep: 'Keep coach', windowCoachOffers: 'Available coaches', windowHire: 'Hire', windowConfirm: 'Confirm and go to the next Major', windowNoCash: 'Not enough cash for this move', windowNoMoves: 'No moves left in this window', windowInvalidMove: 'This move is not possible', windowFixRoles: 'Fix the positions before confirming', openTeam: 'Open team', openPlayerDetails: 'Open player details', dynastyEra: 'Era', lineageTitle: 'Lineage',
  overviewStage: 'Stage', overviewSwissWord: 'Swiss',
  proBlindOffer: 'Hidden PRO offer',
  proBlindOfferDesc: 'Pick without seeing name, overall, role, rarity, or awards.',
  proHiddenPlayer: 'Hidden player',
  proBlindDraft: 'Blind draft',
  proRerollUsed: 'PRO reroll used',
  proChooseStyleTitle: 'Choose your team style',
  proChooseStyleDesc: 'The style only applies to this PRO run and is applied after positions.',
  proAssignRolesTitle: 'Manually assign positions',
  proAssignRolesDesc: 'Each position must be used once. Real data only appears on reveal.',
  proRevealTitle: 'PRO Reveal',
  proRevealDesc: 'Data revealed. The simulation uses this run effective overall.',
  proConfirmRoles: 'Confirm positions',
  proRoleMissing: 'Required positions missing',
  proRoleDuplicate: 'Duplicate position selected',
  proBaseOvr: 'Base OVR',
  proEffectiveOvr: 'PRO OVR',
  proChosenRole: 'Chosen',
  proRealRole: 'Real',
  proFitPrimary: 'correct position',
  proFitSecondary: 'acceptable secondary position',
  proFitIncompatible: 'out of position',
  proFitSevere: 'severe out of position',
  hiddenStats: 'Attributes hidden in Ranked',
  addAs: 'Add as',
  pending: 'To play',
  inProgress: 'In progress',
  mapInProgress: 'Map in progress',
  live: 'Live',
  tbd: 'TBD',
  watchPause: 'Pause',
  watchResume: 'Resume',
  simPause: 'Pause simulation',
  simResume: 'Resume simulation',
  simPaused: 'Paused',
  downloadRunImage: 'Download run image',
  shareImage: 'Share image',
  copyRunLink: 'Copy run link',
  worstRating: 'Worst rating',
  majorMvp: 'Major MVP',
  bestTeam: 'Best team',
  topPlayers: 'Top players',
  teamRatings: 'Teams by rating',
  clutchKing: 'Clutch king',
  highlightReel: 'Highlight reel',
  rating: 'Rating',
  awardsUnavailable: 'Awards unavailable for this run.',
  showStats: 'View statistics',
  hideStats: 'Hide statistics',
  team: 'Team',
  belowExpected: 'Below expectations',
  rating3: 'Rating 3.0',
  rating3Help: 'Approximate Rating 3.0: HLTV does not publish the official weights. It combines KAST, kills, deaths, impact, ADR and Round Swing; 1.00 is the average player of the Major.',
  statSwing: 'Swing',
  statKast: 'KAST',
  statUtility: 'Utility damage',
  statOpenings: 'Openings W–L',
  statTrades: 'Trades',
  configurationSaved: 'Settings saved',
  automatic: 'Automatic',
  manual: 'Manual',
  normal: 'Normal',
  fast: 'Fast',
  ultra: 'Ultra',
  samePlayerPicked: 'Same player already selected',
  invalidRole: 'Role unavailable',
  rifleLimitReached: 'Rifle limit',
  lineHasAwper: 'AWPer already occupied',
  lineHasIgl: 'IGL already occupied',
  roleOccupied: 'Support already occupied',
  lineHasEntry: 'Entry already occupied',
  lineHasLurker: 'Lurker already occupied',
  mapsPlayed: 'Maps played',
  roundsWon: 'Rounds won',
  roundsLost: 'Rounds lost',
  maps: 'Maps',
  record: 'Record',
  imageDownloaded: 'Run image downloaded',
  imageDownloadFailed: 'The image could not be generated. The link is still available.',
  supportNudgeTitle: 'Enjoying cs13a0?',
  supportNudgeMessage: 'This is an independent project built in spare time. If you want to help cover the domain, improvements, and new eras, support it on Ko-fi.',
  supportOnKofi: 'Support on Ko-fi',
  notNow: 'Not now',
  footerDescription: 'Independent competitive simulation and entertainment project.',
  sendFeedback: 'Send feedback',
  contact: 'Contact',
  independentProject: 'Independent project',
  curatedGameplayStats: 'Ratings and stats are curated/adapted for gameplay.',
  footerDisclaimer: 'cs13a0 is an independent project. It is not affiliated with Valve, HLTV, teams, organizations, or players. Ratings and stats are curated/adapted for gameplay.',
  compositionReady: 'Composition ready for the server',
  featureDraftTitle: 'CURATED DRAFT',
  featureDraftDesc: 'One pick per team. Five chances.',
  featureSeedTitle: 'REAL SEED',
  featureSeedDesc: 'Same path, same consequences.',
  featureRulesTitle: 'MR12 + OT',
  featureRulesDesc: 'Stage 3, playoffs, and a BO5 final.',
  metaDescription: 'Counter-Strike draft with 311 team-year rosters, 1,555 player versions, and a seeded Major simulation.',
  about: 'About',
  privacy: 'Privacy',
  terms: 'Terms',
  aboutTitle: 'About cs13a0',
  aboutIntro: 'cs13a0 is an independent draft and Major simulator inspired by Counter-Strike competitive eras. The idea is simple: you build an organization by picking players from different teams and years, define your lineup identity, and try to win a Major simulation against historic and current squads.',
  aboutBorn: 'The project was born as a fan-made experience, out of love for CS and the competitive history of the game. The goal is not to create an official ranking, but a fun, replayable experience with its own identity.',
  aboutData: 'Overalls, positions, titles, and stats are curated and adapted for gameplay. Some players may receive manual adjustments to better represent historical impact, role, importance to the scene, or game balance.',
  aboutBase: 'The initial pool is limited and curated to keep the game light, fast, and balanced. New teams, players, and eras can be added over time.',
  aboutFeedback: 'Feedback is welcome. If you found an error, want to suggest a team or player, or have an improvement idea, get in touch.',
  aboutSupport: 'If you enjoyed the project and want to help cover the domain, improvements, and new eras, consider supporting on Ko-fi.',
  playNow: 'Play now',
  privacyTitle: 'Privacy Policy',
  privacyNoAccount: 'cs13a0 does not require an account. You can play directly in the browser without signing up.',
  privacyLocalStorage: 'The game uses localStorage to save local preferences such as language, light/dark theme, simulation speed, manual/auto mode, and data from the last run. localStorage stays in your browser and is not sent to any servers.',
  privacyFeedback: 'If you send feedback via the form or email, the following may be collected: name or nickname (if provided), email (if provided), player, team, or year mentioned, suggestion, message, and run seed (if submitted). Your email will only be used to respond or better understand the feedback.',
  privacyKoFi: 'The project uses Ko-fi for voluntary support. When you click the Ko-fi link, you leave cs13a0 and access an external platform governed by Ko-fi\'s own privacy policy.',
  privacyOnline: 'In online mode, player name, organization name, picks, results, and the room seed exist only in server memory while the room is active. None of this is persisted in a database. An anonymous resume token stays only in this browser localStorage for up to 120 seconds after disconnecting; restarting the server ends active rooms.',
  privacyNoSell: 'We do not sell personal data. We do not collect passwords. We do not ask for sensitive information.',
  privacyUpdates: 'This policy may be updated as new features are added.',
  privacyContact: 'Questions about privacy? Get in touch:',
  termsTitle: 'Terms of Use',
  termsIndependent: 'cs13a0 is an independent project, created by fans, for entertainment and simulation. It is not affiliated with, sponsored by, or approved by Valve, HLTV, teams, organizations, or players.',
  termsTrademarks: 'Counter-Strike and related trademarks belong to their respective owners.',
  termsGameplay: 'Ratings, overalls, positions, and stats are adapted for gameplay. Users should not interpret the data as an official ranking.',
  termsConduct: 'Users must not use the site for harassment, spam, or form abuse.',
  termsChanges: 'The project may change players, ratings, rules, and modes at any time.',
  termsKoFi: 'Support via Ko-fi is voluntary and does not buy any in-game advantage.',
  termsAvailability: 'The site may be temporarily unavailable for maintenance. If an online mode is introduced in the future, rooms may expire and temporary data may be deleted.',
  termsContact: 'Questions about the terms? Get in touch:',
  contactTitle: 'Contact',
  contactIntro: 'Want to get in touch? Use the email below to suggest corrections, report bugs, propose improvements, or discuss partnerships.',
  contactEmail: 'Main email',
  contactSendEmail: 'Send email',
  contactSuggestions: 'You can contact us to: suggest a player correction, suggest a new team, report a bug, suggest a visual improvement, suggest balance changes, or discuss partnerships and promotion.',
  footerNav: 'Navigation',
  credits: 'Credits',
  creditsTitle: 'Credits and licenses',
  creditsIntro: 'cs13a0 is fan-made. This page records where the historical data, the flags and the images of the game come from, and under which licenses they are used.',
  creditsDataTitle: 'Historical data',
  creditsDataSource: 'Historical data about teams, rosters, coaches and Major results comes from the community-maintained Liquipedia and is used under the Creative Commons Attribution-ShareAlike 3.0 license (CC BY-SA 3.0).',
  creditsDataFiles: 'The historical expansion data files (teams.expansion.game.json, players.expansion.game.json, coaches.expansion.game.json, identities.game.json and, later, the qualifiers file) are adaptations of that content and are distributed under the same CC BY-SA 3.0 license.',
  creditsRatings: 'Ratings, overalls and attributes are numbers modeled by cs13a0 itself for gameplay. They are not part of the Liquipedia data and must not be read as an official ranking.',
  creditsSourcesTitle: 'Pages consulted',
  creditsSourcesIntro: 'Every Liquipedia page used by the import is recorded here with the id of the revision that was read.',
  creditsSourcesEmpty: 'No page recorded yet. The list appears once the historical import is published.',
  creditsRevision: 'revision',
  creditsFlagsTitle: 'Flags',
  creditsFlags: 'Country flags come from the flag-icons package, distributed under the MIT license and hosted alongside the game.',
  creditsVisualsTitle: 'Crests and avatars',
  creditsVisuals: 'By default, team crests and player avatars are generated by the game itself from geometric shapes and colors derived from the name, without reproducing a real organization logo or a photo of a person. Some organizations and tournaments may display their official logo, used nominatively (identification only, not implying affiliation, sponsorship or endorsement) — see "No affiliation" below.',
  creditsAffiliationTitle: 'Non-affiliation',
  creditsAffiliation: 'cs13a0 is not affiliated with, sponsored by or endorsed by Valve, Liquipedia, HLTV, tournament organizers, teams or players. Counter-Strike and the other trademarks mentioned belong to their respective owners.',
  creditsLicenseLink: 'CC BY-SA 3.0 license text',
  creditsLiquipediaLink: 'Liquipedia Counter-Strike',
  creditsFlagIconsLink: 'flag-icons on GitHub (MIT license)',
  creditsContact: 'Found an attribution mistake or want something removed? Get in touch:',
  placementChampion: 'Champion',
  placementRunnerUp: 'Runner-up',
  placement3to4: '3rd–4th',
  placement5to8: '5th–8th',
  placementStage3: 'Eliminated in Stage 3',
  overviewMyMatch: 'My match',
  overviewMajor: 'Major overview',
  overviewStandings: 'Standings',
  overviewBracket: 'Bracket',
  overviewPlayoffs: 'Playoffs',
  overviewEliminated: 'Eliminated',
  overviewTbd: 'TBD',
  overviewBuchholz: 'Buchholz',
  overviewActive: 'Active',
  overviewQualified: 'Qualified',
  overviewOut: 'Eliminated',
  overviewChampion: 'Champion',
  overviewInPlayoffs: 'In the playoffs',
  overviewNoRounds: 'The first round has not started yet.',
  overviewSwiss: 'Stage 3 · Swiss',
  overviewRecord: 'W–L',
  overviewRound: 'Round',
  mapNotPlayed: 'Not played',
  mapStart: 'Map start',
  overviewCollapse: 'Collapse',
  overviewExpand: 'Expand',
  overtime: 'Overtime',
  roleAwper: 'AWPer',
  roleIgl: 'Captain',
  roleSupport: 'Support',
  roleRifler: 'Rifler',
  yourOrg: 'Your Org',
  titleGoatCs: 'GOAT of CS',
  titleGoatCsgo: 'GOAT of CS:GO',
  titleGoatCsgoPeak: 'GOAT of CS:GO Peak',
  badge55Teams: '311 TEAMS',
  badge275Players: '1,555 PLAYERS',
  badgeYears: '2013–2026',
  badgeSharedSeed: 'SHAREABLE SEED',
  teams: 'teams',
  teamsPageEyebrow: 'Team archive',
  teamsPageTitle: 'All teams',
  teamsPageIntro: 'Rosters grouped by year and sorted by their best Major campaign. Open any team to inspect the five players, roles, overall, and awards from the correct player-year.',
  players: 'players',
  playersPageEyebrow: 'Player rankings',
  playersPageTitle: 'Players',
  playersPageIntro: 'Visual rankings by overall and role, using only the current data for each player-year.',
  playersFilters: 'Player filters',
  year: 'Year',
  all: 'All',
  role: 'Role',
  overallMin: 'Minimum overall',
  overallMax: 'Maximum overall',
  onlyTop20: 'HLTV Top 20 only',
  onlyMajorAwards: 'MVP/EVP only',
  onlyMajorChampions: 'Major champions only',
  overallRanking: 'Overall ranking',
  byRole: 'By role',
  roleRankings: 'Role rankings',
  top: 'Top'
});

Object.assign(dictionaries.es, {
  playOnline: 'Jugar online',
  accountCta: 'Entrar o crear cuenta',
  accountCtaTag: 'NUEVO',
  accountCtaHint: 'Modo colección: sobres, equipo guardado, temporada y upgrader',
  heroHeadlineLine1: 'Arma una alineación',
  heroHeadlineLine2: 'imposible y sobrevive',
  heroHeadlineAccent: 'AL MAJOR.',
  homeSeoEyebrow: 'COUNTER-STRIKE A TRAVÉS DE LAS ERAS',
  homeSeoTitle: 'Tu campeonato, tu alineación, tu historia',
  homeSeoCopy: 'En cs13a0, armas una alineación de Counter-Strike con jugadores y plantillas históricas, desde las raíces de CS 1.6 hasta las eras de CS:GO y CS2. Elige roles, combina posiciones y disputa un campeonato completo en una campaña de Major simulada por seed. Cada recorrido incluye mapas competitivos, vetos, economía, tácticas, utilidades y smokes, además de decisiones que pueden cambiar el rumbo de las partidas. Compara estrellas, AWPers, riflers, capitanes y supports de distintas temporadas, prueba estilos de juego y crea enfrentamientos que nunca ocurrieron. cs13a0 es gratis, funciona en el navegador y transforma la historia competitiva en un desafío estratégico.',
  about: 'Sobre',
  privacy: 'Privacidad',
  terms: 'Términos',
  aboutTitle: 'Sobre cs13a0',
  aboutIntro: 'cs13a0 es un simulador independiente de draft e Major inspirado en las eras competitivas de Counter-Strike. La idea es simple: armas una organización eligiendo jugadores de diferentes equipos y años, defines la identidad de tu alineación e intentas vencer una simulación de Major contra equipos históricos y actuales.',
  aboutBorn: 'El proyecto nació como una experiencia hecha por fans, por amor al CS y a la historia competitiva del juego. La propuesta no es crear un ranking oficial, sino una experiencia divertida, rejugable y con identidad propia.',
  aboutData: 'Los overalls, posiciones, títulos y estadísticas son curados y adaptados para gameplay. Algunos jugadores pueden recibir ajustes manuales para representar mejor el impacto histórico, la función, la importancia para la escena o el equilibrio del juego.',
  aboutBase: 'La base inicial es limitada y curada para mantener el juego ligero, rápido y balanceable. Nuevos equipos, jugadores y eras pueden ser añadidos con el tiempo.',
  aboutFeedback: 'Los feedbacks son bienvenidos. Si encontraste un error, quieres sugerir un equipo o jugador, o tienes una idea de mejoria, contáctanos.',
  aboutSupport: 'Si te gustó el proyecto y quieres ayudar a mantener el dominio, mejorias y nuevas eras, considera apoyar en Ko-fi.',
  playNow: 'Jugar ahora',
  privacyTitle: 'Política de Privacidad',
  privacyNoAccount: 'cs13a0 no requiere cuenta. Puedes jugar directamente en el navegador sin registrarte.',
  privacyLocalStorage: 'El juego usa localStorage para guardar preferencias locales como idioma, tema claro/oscuro, velocidad de simulación, modo manual/automático y datos de la última partida. El localStorage se queda en tu navegador y no se envía a servidores.',
  privacyFeedback: 'Si envías feedback por formulario o correo, pueden ser recopilados: nombre o nickname (si se proporciona), correo electrónico (si se proporciona), jugador, equipo o año mencionado, sugerencia, mensaje y seed de la partida (si se envía). El correo se usará solo para responder o entender mejor el feedback.',
  privacyKoFi: 'El proyecto usa Ko-fi para apoyo voluntario. Al hacer clic en el enlace de Ko-fi, sales de cs13a0 y accedes a una plataforma externa, regida por la propia política de privacidad de Ko-fi.',
  privacyOnline: 'En el modo online, el nombre del jugador, la organización, los picks, resultados y la seed de la sala existen solo en la memoria del servidor mientras la sala está activa. Nada se persiste en una base de datos. Un token anónimo de reanudación queda solo en el localStorage de este navegador hasta 120 segundos después de desconectarse; reiniciar el servidor termina las salas activas.',
  privacyNoSell: 'No vendemos datos personales. No recopilamos contraseñas. No pedimos datos sensibles.',
  privacyUpdates: 'Esta política puede ser actualizada conforme se añadan nuevas funcionalidades.',
  privacyContact: '¿Dudas sobre privacidad? Contáctanos:',
  termsTitle: 'Términos de Uso',
  termsIndependent: 'cs13a0 es un proyecto independiente, creado por fans, para entretenimiento y simulación. No está afiliado, patrocinado ni aprobado por Valve, HLTV, equipos, organizaciones ni jugadores.',
  termsTrademarks: 'Counter-Strike y marcas relacionadas pertenecen a sus respectivos propietarios.',
  termsGameplay: 'Los ratings, overalls, posiciones y estadísticas son adaptados para gameplay. El usuario no debe interpretar los datos como ranking oficial.',
  termsConduct: 'El usuario no debe usar el sitio para acoso, spam o abuso de formulario.',
  termsChanges: 'El proyecto puede alterar jugadores, ratings, reglas y modos en cualquier momento.',
  termsKoFi: 'El apoyo vía Ko-fi es voluntario y no compra ventaja dentro del juego.',
  termsAvailability: 'El sitio puede estar temporalmente no disponible por mantenimiento. Si se introduce un modo online en el futuro, las salas pueden expirar y los datos temporales pueden ser eliminados.',
  termsContact: '¿Dudas sobre los términos? Contáctanos:',
  contactTitle: 'Contacto',
  contactIntro: '¿Quieres ponerte en contacto? Usa el correo de abajo para sugerir correcciones, reportar bugs, proponer mejoras o hablar sobre colaboraciones.',
  contactEmail: 'Correo principal',
  contactSendEmail: 'Enviar correo',
  contactSuggestions: 'Puedes contactarnos para: sugerir corrección de jugador, sugerir nuevo equipo, reportar un bug, sugerir mejora visual, sugerir cambios de balance o hablar sobre colaboraciones y difusión.',
  footerNav: 'Navegación',
  credits: 'Créditos',
  creditsTitle: 'Créditos y licencias',
  creditsIntro: 'cs13a0 está hecho por fans. Esta página registra de dónde vienen los datos históricos, las banderas y las imágenes del juego, y bajo qué licencias se usan.',
  creditsDataTitle: 'Datos históricos',
  creditsDataSource: 'Los datos históricos de equipos, plantillas, entrenadores y resultados de Majors vienen de Liquipedia, mantenida por la comunidad, y se usan bajo la licencia Creative Commons Atribución-CompartirIgual 3.0 (CC BY-SA 3.0).',
  creditsDataFiles: 'Los archivos de datos de la expansión histórica (teams.expansion.game.json, players.expansion.game.json, coaches.expansion.game.json, identities.game.json y, más adelante, el archivo de qualifiers) son adaptaciones de ese contenido y se distribuyen bajo la misma licencia CC BY-SA 3.0.',
  creditsRatings: 'Los ratings, overalls y atributos del juego son números modelados por el propio cs13a0 para gameplay. No forman parte de los datos de Liquipedia y no deben leerse como ranking oficial.',
  creditsSourcesTitle: 'Páginas consultadas',
  creditsSourcesIntro: 'Cada página de Liquipedia usada en la importación queda registrada aquí con el id de la revisión leída.',
  creditsSourcesEmpty: 'Ninguna página registrada todavía. La lista aparece cuando se publique la importación histórica.',
  creditsRevision: 'revisión',
  creditsFlagsTitle: 'Banderas',
  creditsFlags: 'Las banderas de países vienen del paquete flag-icons, distribuido bajo la licencia MIT y alojado junto con el juego.',
  creditsVisualsTitle: 'Escudos y avatares',
  creditsVisuals: 'Por defecto, los escudos de equipos y los avatares de jugadores los genera el propio juego a partir de formas geométricas y colores derivados del nombre, sin reproducir un logo real de organización ni una foto de una persona. Algunas organizaciones y algunos torneos pueden mostrar su logo oficial, usado de forma nominativa (solo identificación, sin sugerir afiliación, patrocinio o aval) — ver "Sin afiliación" abajo.',
  creditsAffiliationTitle: 'No afiliación',
  creditsAffiliation: 'cs13a0 no está afiliado, patrocinado ni respaldado por Valve, Liquipedia, HLTV, organizadores de torneos, equipos o jugadores. Counter-Strike y las demás marcas mencionadas pertenecen a sus respectivos propietarios.',
  creditsLicenseLink: 'Texto de la licencia CC BY-SA 3.0',
  creditsLiquipediaLink: 'Liquipedia Counter-Strike',
  creditsFlagIconsLink: 'flag-icons en GitHub (licencia MIT)',
  creditsContact: '¿Encontraste un error de atribución o quieres pedir que se retire algo? Contáctanos:',
  placementChampion: 'Campeón',
  placementRunnerUp: 'Subcampeón',
  placement3to4: '3º–4º',
  placement5to8: '5º–8º',
  placementStage3: 'Eliminado en el Stage 3',
  overviewMyMatch: 'Mi partido',
  overviewMajor: 'Vista del Major',
  overviewStandings: 'Tabla',
  overviewBracket: 'Llaves',
  overviewPlayoffs: 'Playoffs',
  overviewEliminated: 'Eliminados',
  overviewTbd: 'Por definir',
  overviewBuchholz: 'Buchholz',
  overviewActive: 'En disputa',
  overviewQualified: 'Clasificado',
  overviewOut: 'Eliminado',
  overviewChampion: 'Campeón',
  overviewNoRounds: 'La primera ronda aún no comenzó.',
  overviewSwiss: 'Stage 3 · Suizo',
  overviewRecord: 'V–D',
  overviewRound: 'Ronda',
  mapNotPlayed: 'No disputado',
  mapStart: 'Inicio del mapa',
  overviewCollapse: 'Contraer',
  overviewExpand: 'Expandir',
  overtime: 'Overtime',
  roleAwper: 'AWPer',
  roleIgl: 'Capitán',
  roleSupport: 'Soporte',
  roleRifler: 'Rifler',
  yourOrg: 'Tu Org',
  titleGoatCs: 'GOAT del CS',
  titleGoatCsgo: 'GOAT del CS:GO',
  titleGoatCsgoPeak: 'GOAT del CS:GO Peak',
  compositionReady: 'Composición lista para el servidor',
  featureDraftTitle: 'DRAFT CURADO',
  featureDraftDesc: 'Una elección por equipo. Cinco oportunidades.',
  featureSeedTitle: 'SEED REAL',
  featureSeedDesc: 'Mismo camino, mismas consecuencias.',
  featureRulesTitle: 'MR12 + OT',
  featureRulesDesc: 'Stage 3, playoffs y final MD5.',
  metaDescription: 'Draft de Counter-Strike con 311 plantillas equipo-año, 1.555 versiones de jugadores y Major simulado por seed.',
  badge55Teams: '311 EQUIPOS',
  badge275Players: '1.555 JUGADORES',
  badgeYears: '2013–2026',
  badgeSharedSeed: 'SEED COMPARTIBLE',
  teams: 'equipos',
  teamsPageEyebrow: 'Archivo de equipos',
  teamsPageTitle: 'Todos los equipos',
  teamsPageIntro: 'Plantillas agrupadas por año y ordenadas por su mejor campaña en Major. Abre cualquier equipo para ver los cinco jugadores, roles, overall y premios del player-year correcto.',
  players: 'jugadores',
  playersPageEyebrow: 'Ranking de jugadores',
  playersPageTitle: 'Jugadores',
  playersPageIntro: 'Ranking visual por overall y función, usando solo los datos actuales de cada player-year.',
  playersFilters: 'Filtros de jugadores',
  year: 'Año',
  all: 'Todos',
  role: 'Role',
  overallMin: 'Overall mínimo',
  overallMax: 'Overall máximo',
  onlyTop20: 'Solo Top 20 HLTV',
  onlyMajorAwards: 'Solo MVP/EVP',
  onlyMajorChampions: 'Solo campeones de Major',
  overallRanking: 'Ranking general por overall',
  byRole: 'Por función',
  roleRankings: 'Ranking por posición',
  top: 'Top'
});

Object.assign(dictionaries.es, {
  chooseMaps: 'Elegir mapas',
  chooseMapsTitle: 'Elige tu map pool',
  chooseMapsDesc: 'Selecciona exactamente tres mapas. La afinidad suma los jugadores cuyo equipo histórico prefiere cada mapa.',
  mapsSelected: 'Mapas seleccionados',
  playerAffinity: 'jugadores con afinidad',
  autoSelectMaps: 'Selección automática',
  confirmMaps: 'Confirmar mapas',
  backToLineup: 'Volver a la alineación',
  veto: 'Veto de mapas',
  ban: 'Ban',
  pick: 'Pick',
  decider: 'Decisivo',
  gearAutomation: 'Automatización',
  gearPicksBans: 'Picks y bans automáticos',
  gearPicksBansHint: 'Apagado: tú haces el veto de mapas y eliges el lado.',
  gearPause: 'Pausa táctica automática',
  gearPauseHint: 'Encendido: la pausa se pide sola tras cuatro rondas perdidas seguidas.',
  gearEconomy: 'Force o save tras el pistol automático',
  gearEconomyHint: 'Apagado: tú eliges forzar o salvar tras perder el pistol.',
  sameLineupNewMajor: 'Mismo equipo, nuevo Major',
  gearSimple: 'Modo simple',
  gearSimpleHint: 'Encendido: oculta el kill feed y muestra solo el resultado de cada ronda.',
  gearSettings: 'Ajustes'
});

Object.assign(dictionaries.en, {
  chooseMaps: 'Choose maps',
  chooseMapsTitle: 'Choose your map pool',
  chooseMapsDesc: 'Select exactly three maps. Affinity counts players whose historical team prefers each map.',
  mapsSelected: 'Maps selected',
  playerAffinity: 'players with affinity',
  autoSelectMaps: 'Auto-select',
  confirmMaps: 'Confirm maps',
  backToLineup: 'Back to lineup',
  veto: 'Map veto',
  ban: 'Ban',
  pick: 'Pick',
  decider: 'Decider',
  pistolRound: 'Pistol', pistols: 'Pistols', comeback: 'Comeback', halfTime: 'Half time', tacticalTimeout: 'Tactical timeout', roundInProgress: 'in progress', timeoutsLeft: 'timeout left', timeoutCalled: 'Tactical timeout called', timeoutWindow: 'Ideal moment to pause', timeoutEarly: 'Early pause · reduced effect', timeoutLate: 'Late pause · reduced effect', timeoutWindowHint: 'Pausing after 2 to 4 straight losses gives the full effect',
  pickSide: 'Choose your starting side', pickSideHint: 'Your opponent picked the map. Which side do you start on?', pickSideDecider: 'You won the knife round. Which side do you start on?', sideCt: 'Start CT', sideT: 'Start T',
  ecoCall: 'Economy call', ecoCallHint: 'You lost the pistol. How do you play round two?', ecoCallForce: 'Force buy', ecoCallForceHint: 'Buy what you can now: a real shot at round 2, a broken economy if it fails.', ecoCallSave: 'Save', ecoCallSaveHint: 'Give up round 2 to guarantee a full buy in round 3.', money: 'money',
  vetoTitle: 'Map veto', vetoYourTurn: 'Your turn', vetoWaiting: 'Waiting', vetoBanNow: 'Ban a map', vetoPickNow: 'Pick a map', vetoBanned: 'Banned', vetoPicked: 'Pick', vetoDecider: 'Decider', vetoAvailable: 'Available', vetoOpponentTurn: 'Your opponent is deciding…', decisionCountdown: 'Decide in', opponentDeciding: 'Opponent deciding…', killFeed: 'Kill feed', topFraggers: 'Map frags', sideLabel: 'Side',
  offlineDecisionsFull: 'Veto, side pick, economy call and tactical timeout in your hands', offlineDecisionsPauseOnly: 'Tactical timeout in your hands; veto, side pick and economy automatic',
  gearAutomation: 'Automation',
  gearPicksBans: 'Automatic picks and bans',
  gearPicksBansHint: 'Off: you handle the map veto and the side pick.',
  gearPause: 'Automatic tactical pause',
  gearPauseHint: 'On: the pause is called for you after four straight lost rounds.',
  gearEconomy: 'Automatic force or save after the pistol',
  gearEconomyHint: 'Off: you choose to force or save after losing the pistol.',
  sameLineupNewMajor: 'Same lineup, new Major',
  gearSimple: 'Simple mode',
  gearSimpleHint: 'On: hides the kill feed and shows only each round result.',
  gearSettings: 'Settings'
});

export const translate = (language: Language, key: TranslationKey) => dictionaries[language][key] ?? pt[key];
export type { TranslationKey };

const titleTranslationMap: Record<string, TranslationKey> = {
  'GOAT do CS': 'titleGoatCs',
  'GOAT do CS:GO': 'titleGoatCsgo',
  'GOAT do CS:GO Peak': 'titleGoatCsgoPeak'
};

const legacyPlacementMap: Record<string, TranslationKey> = {
  'Eliminado no Stage 3': 'placementStage3',
  'Campeão': 'placementChampion'
};

export function translatePlacement(language: Language, placement: string): string {
  const key = (legacyPlacementMap[placement] ?? placement) as TranslationKey;
  if (key in dictionaries['pt-BR']) return translate(language, key);
  return placement;
}

export function translateTitle(language: Language, title: string): string {
  const mapped = titleTranslationMap[title];
  if (mapped) return translate(language, mapped);
  const key = title as TranslationKey;
  if (key in dictionaries['pt-BR']) return translate(language, key);
  return title;
}

/** `userName` replaces the user's placeholder org (`yourOrg`) when the player named it (Dinastia). */
export function translateTeamName(language: Language, name: string, userName?: string): string {
  if (userName && name === 'yourOrg') return userName;
  const key = name as TranslationKey;
  if (key in dictionaries['pt-BR']) return translate(language, key);
  return name;
}