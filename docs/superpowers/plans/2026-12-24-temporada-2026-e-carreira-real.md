# Temporada 2026 final + Carreira com jogadores reais

Branch: `feat/majors-2026-carreira-visual` (a partir de `origin/main` 922f236). Aguardando aprovação do dono.

## Decisões do dono (2026-12-24)
- Força em 2026: FURIA 96 > Vitality 95 > Falcons 91. Todos os titulares dos dois campeões de Major com 85+.
- O mérito vale por função para todos os times da chave: entry, AWP, IGL, suporte, lurker, clutch, MVP e EVP.
- Elencos de 2026 trocados pelos finais (Singapura). O rebalanceamento vale no solo, na carreira e no online.
- Cartas antigas: mudou de time, a carta segue para o time novo. Sem time: antes dos 34 anos vira free agent; senão, aposenta.
  Quem já tem a carta no online continua com ela; caixas e sorteios só dão quem está na ativa.
- Carreira: só jogadores reais nos Tiers S, A e B; inventado só no Tier C.
- Visual da carreira: "Central do jogador". Pastas: só remover worktrees repetidos.

## Fatos conferidos (HLTV)
| Time | Títulos em 2026 | Outros resultados |
|---|---|---|
| FURIA | 4: PGL Singapore (Major), BLAST Rivals S2, PGL Masters Bucharest, Thunderpick | vice em Colônia (Major) e Kraków; 1º no ranking de 21/12 |
| Vitality | 6: Kraków, Cluj-Napoca, Rotterdam, Rio, BLAST Rivals S1, StarSeries Fall | quartas nos dois Majors; 4º |
| Falcons | 1: IEM Cologne (Major) | vice em CAC, Astana e Bounty S1; Stage 3 em Singapura; 13º |

Limites: as stats por jogador da HLTV têm verificação anti-robô e não serão raspadas. O Top 20 de 2026 só fecha em 09/01/2027.

## Etapa 1: dados de 2026
1. Levantar MVPs e EVPs dos 23 eventos do ano e a colocação dos 32 times de Singapura.
2. Um script único (substitui `apply-singapore-2026.mjs`) com a fonte de cada mudança; pode rodar de novo sem duplicar.
3. Elencos finais, times novos (1win, Nemiga…), regra das cartas antigas, coaches e campeões de Major.
4. Overall = resultado do ano (Major > super-elite > elite > big) + prêmios + função. Atributos sobem pela função.
5. Aplicar os mesmos dados no Studio (`cs13a0-management`), senão o próximo `data:pull` desfaz tudo. Lá há mudanças sem commit:
   mexer só depois de o dono dizer o que fazer com elas.

Overalls de partida (calibrar no laboratório):
| FURIA | | Vitality | | Falcons | |
|---|---|---|---|---|---|
| molodoy | 97 | ZywOo | 97 | m0NESY | 96 |
| FalleN | 95 | ropz | 93 | NiKo | 92 |
| KSCERATO | 94 | flameZ | 92 | kyousuke | 91 |
| yuurih | 91 | apEX | 92 | karrigan | 90 |
| YEKINDAR | 91 | mezii | 90 | TeSeS | 86 |

Aceite: FURIA > Vitality > Falcons em séries simuladas, com zebra possível; nenhum time de 2026 passa de Vitality 2025 e
Astralis 2019; nenhuma carta some de coleção.

## Etapa 2: carreira com reais
Hoje: 356 de 2.010 vagas inventadas no início e 774 na temporada 11 (42 das 80 nos 16 melhores times).
1. Importar os nicks reais do pacote local de 2026 (983 fotos, 250 times) e das academias; só nick, time e ID, sem as fotos.
2. Vagas dos Tiers S, A e B preenchidas por: jovens reais, reservas, free agents e gente do tier de baixo.
3. Time sem 5 reais desce para o Tier C. Inventado só nasce e joga no Tier C; não é promovido.
4. Idade desconhecida fica marcada como estimada. A regra liga na temporada seguinte dos saves existentes.
5. Ranking inicial atualizado para 21/12/2026.

Aceite: 0 inventados em S, A e B nas temporadas 1 a 12, em várias seeds; saves antigos abrem sem reescrever o passado.

## Etapa 3: Central do jogador
1. Topo: próximo jogo e botão principal, visíveis sem rolar no celular.
2. Sua carta grande + 4 indicadores (forma, mental, cansaço, moral). Os outros 11 números vão para abas.
3. Quinteto inteiro visível, sem corte. Calendário e mundo ocupam a metade vazia do desktop.
4. Criação e sorteio no mesmo estilo; acentos corrigidos ("Títulos", "Fãs").
5. Quebrar a página de 4.329 linhas em componentes só onde a tela muda. Cantos retos, padrão do cs13a0.

## Etapa 4: online e entrega
1. Testar caixas, coleção, lineup salva e fila com cartas aposentadas e que mudaram de time.
2. Suíte completa, build e carreira jogada no navegador (desktop e celular).
3. Commit por etapa. Push e deploy só com ok do dono.

## Fora deste plano
- Unificar `cs20a0-career` (24 commits próprios) e as mudanças soltas de `cs20a0`, `-grupos` e `-carreira-prod`.
