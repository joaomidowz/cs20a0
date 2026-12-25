<script lang="ts">
  // O radar da página inicial: uma partida de exemplo entre dois elencos históricos, round a round. Cada kill apaga um
  // ponto no radar e entra no feed, com os ícones da Transmissão. É vitrine: não vale nada e não é lida por leitor de tela.
  import { onMount } from 'svelte';
  import TeamBadge from '$lib/components/TeamBadge.svelte';
  import { CURRENT_CATALOG_VERSION, getCatalog } from '$lib/game/catalog';
  import { homeCopy } from '$lib/game/homeCopy';
  import { WEAPON_ICONS } from '$lib/game/sandbox/weaponIcons';
  import type { HistoricalTeam, Language } from '$lib/game/types';

  export let language: Language = 'pt-BR';

  type Who = 'a' | 'b';
  type Gun = keyof typeof WEAPON_ICONS;
  interface Blip { nick: string; awper: boolean; x: number; y: number; dead: boolean }
  interface Side { team: HistoricalTeam; name: string; orgId: string | null; power: number; score: number; blips: Blip[] }
  interface Kill { id: number; who: Who; killer: string; victim: string; gun: Gun }

  const HALF = 12;
  // Sempre o catálogo de hoje, seja qual for a versão da run guardada.
  const { teams, getTeamPlayers, teamOrgId } = getCatalog(CURRENT_CATALOG_VERSION);
  const pool = teams.filter((team) => (team.teamPowerPreview ?? team.power ?? 0) >= 80 && getTeamPlayers(team).length >= 5);
  const find = (name: string, year: number, fallback: number) => pool.find((team) => team.year === year && (team.name ?? '').startsWith(name)) ?? pool[fallback];

  /** Cada time nasce de um lado do radar (0 a 100, com o centro em 50). */
  const spawn = (who: Who, index: number) => (who === 'a' ? { x: 24 + index * 5, y: 80 - index * 3 } : { x: 76 - index * 5, y: 20 + index * 3 });
  const side = (team: HistoricalTeam, who: Who): Side => ({
    team,
    name: `${team.name ?? ''} ${team.year ?? ''}`.trim(),
    orgId: teamOrgId(team),
    power: team.teamPowerPreview ?? team.power ?? 82,
    score: 0,
    blips: getTeamPlayers(team).slice(0, 5).map((player, index) => ({ nick: player.nickname ?? '', awper: (player.role ?? '').includes('awp'), dead: false, ...spawn(who, index) }))
  });

  // O primeiro confronto é fixo, para a página pronta e a página aberta serem iguais; os seguintes são sorteados.
  let a = side(find('SK', 2016, 0), 'a');
  let b = side(find('Vitality', 2025, 1), 'b');
  let round = 1;
  let done = false;
  let feed: Kill[] = [];
  let serial = 0;

  $: copy = homeCopy(language);
  $: alive = [a, b].map((team) => team.blips.filter((blip) => !blip.dead).length);

  const any = <T,>(list: readonly T[]): T => list[Math.floor(Math.random() * list.length)];
  function newMatch() {
    const first = any(pool);
    const rivals = pool.filter((team) => team.name !== first.name);
    const second = any(rivals);
    a = side(first, 'a');
    b = side(second, 'b');
    round = 1;
    feed = [];
    done = false;
  }
  function newRound() {
    round += 1;
    for (const [team, who] of [[a, 'a'], [b, 'b']] as const) team.blips = team.blips.map((blip, index) => ({ ...blip, dead: false, ...spawn(who, index) }));
    a = a; b = b;
    feed = [];
  }
  const gunOf = (blip: Blip, who: Who): Gun => {
    const ct = (who === 'a') === (round <= HALF);
    if (round === 1 || round === HALF + 1) return ct ? 'usp' : 'glock';
    if (blip.awper) return 'awp';
    return Math.random() < 0.12 ? 'deagle' : ct ? 'm4a1' : 'ak47';
  };
  /** Anda para o meio, sem sair do círculo. */
  function walk(blip: Blip): Blip {
    if (blip.dead) return blip;
    const x = blip.x + (50 - blip.x) * 0.16 + (Math.random() - 0.5) * 13;
    const y = blip.y + (50 - blip.y) * 0.16 + (Math.random() - 0.5) * 13;
    const far = Math.hypot(x - 50, y - 50);
    return far > 42 ? { ...blip, x: 50 + ((x - 50) / far) * 42, y: 50 + ((y - 50) / far) * 42 } : { ...blip, x, y };
  }
  /** Um passo da partida; devolve quanto esperar até o próximo. */
  function step(): number {
    if (done) { newMatch(); return 1200; }
    if (!alive[0] || !alive[1]) { newRound(); return 1100; }
    a.blips = a.blips.map(walk);
    b.blips = b.blips.map(walk);
    const who: Who = Math.random() < a.power / (a.power + b.power) ? 'a' : 'b';
    const [ours, theirs] = who === 'a' ? [a, b] : [b, a];
    const killer = any(ours.blips.filter((blip) => !blip.dead));
    const victim = any(theirs.blips.filter((blip) => !blip.dead));
    victim.dead = true;
    feed = [...feed, { id: ++serial, who, killer: killer.nick, victim: victim.nick, gun: gunOf(killer, who) }].slice(-4);
    const over = theirs.blips.every((blip) => blip.dead);
    if (over) ours.score += 1;
    a = a; b = b;
    if (!over) return 650 + Math.random() * 700;
    // Treze vence; no 12 a 12 a prorrogação pede dois de vantagem.
    done = ours.score > HALF && ours.score - theirs.score >= (theirs.score >= HALF ? 2 : 1);
    return done ? 4200 : 1500;
  }

  onMount(() => {
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
      a.score = 13; b.score = 11; round = 24; done = true;
      return;
    }
    let timer = 0;
    const loop = () => { timer = window.setTimeout(loop, document.hidden ? 1000 : step()); };
    timer = window.setTimeout(loop, 900);
    return () => window.clearTimeout(timer);
  });
</script>

<div class="live" aria-hidden="true">
  <div class="scope">
    <i class="ring one"></i><i class="ring two"></i>
    {#key `${a.name}${round}`}
      {#each [a, b] as team, index}
        {#each team.blips as blip}<b class:foe={index === 1} class:dead={blip.dead} style={`translate: ${blip.x}cqw ${blip.y}cqw`}></b>{/each}
      {/each}
    {/key}
    <span class="sweep"></span>
  </div>

  <div class="board">
    <small>{copy.sample} · {done ? copy.final : `Round ${round}`}</small>
    {#each [a, b] as team, index}
      <div class="team" class:foe={index === 1} class:ahead={index === 0 ? a.score > b.score : b.score > a.score}>
        <TeamBadge id={team.team.id} orgId={team.orgId} name={team.team.name ?? ''} size="md" />
        <span>{team.name}</span>
        <em>{#each team.blips as blip}<i class:dead={blip.dead}></i>{/each}</em>
        <strong>{team.score}</strong>
      </div>
    {/each}
    <ul>
      {#each feed as kill (kill.id)}
        <li class:foe={kill.who === 'b'}><b class="who">{kill.killer}</b><span class="gun">{@html WEAPON_ICONS[kill.gun]}</span><b class="gone">{kill.victim}</b></li>
      {/each}
    </ul>
  </div>
</div>

<style>
  /* A cor de cada lado é a da Transmissão, nos dois temas: o palco é sempre escuro. */
  .live { --us: #c8ff32; --them: #ff9c94; position: relative; min-width: 0; height: 100%; container-type: size; }

  .scope { position: absolute; top: 0; right: 0; width: 100cqh; aspect-ratio: 1; overflow: hidden; border: 1px solid rgb(200 255 50 / .45); border-radius: 50%; background: rgb(8 12 10 / .82); container-type: size; }
  .scope::before, .scope::after { content: ''; position: absolute; background: rgb(200 255 50 / .16); }
  .scope::before { inset: 0 50% 0 auto; width: 1px; }
  .scope::after { inset: 50% 0 auto; height: 1px; }
  .ring { position: absolute; border: 1px solid rgb(200 255 50 / .2); border-radius: 50%; }
  .ring.one { inset: 17%; }
  .ring.two { inset: 34%; }
  .scope b { position: absolute; top: -1.7cqw; left: -1.7cqw; width: 3.4cqw; height: 3.4cqw; border-radius: 50%; background: var(--us); box-shadow: 0 0 3cqw var(--us); transition: translate .9s linear; animation: born .35s ease-out; }
  .scope b.foe { background: var(--them); box-shadow: 0 0 3cqw var(--them); }
  /* Quem cai vira um X, como no radar do jogo. */
  .scope b.dead { background: linear-gradient(45deg, transparent 42%, currentColor 42% 58%, transparent 58%), linear-gradient(-45deg, transparent 42%, currentColor 42% 58%, transparent 58%); border-radius: 0; box-shadow: none; color: var(--us); opacity: .6; transition: none; }
  .scope b.foe.dead { color: var(--them); }
  /* A varredura clareia o que acabou de passar e deixa o resto escurecer até a próxima volta. */
  .sweep { position: absolute; inset: 0; border-radius: 50%; background: conic-gradient(rgb(8 12 10 / .62), transparent 82%, rgb(200 255 50 / .34)); animation: scan 4.5s linear infinite; }

  .board { position: absolute; top: 50%; right: calc(100cqh + 24px); display: grid; gap: 5px; width: min(400px, calc(100cqw - 100cqh - 24px)); min-width: 210px; translate: 0 -50%; }
  .board > small { color: #ced6da; font: 600 13px/1.3 var(--body); }
  .team { display: grid; grid-template-columns: auto minmax(0, 1fr) auto auto; align-items: center; gap: 10px; min-height: clamp(40px, 15cqh, 60px); padding: 4px 12px 4px 6px; border-left: 3px solid var(--us); background: rgb(14 18 22 / .9); }
  .team.foe { border-color: var(--them); }
  .team > span { overflow: hidden; color: #fff; font: 900 clamp(17px, 6.4cqh, 25px)/1 var(--display); text-overflow: ellipsis; text-transform: uppercase; white-space: nowrap; }
  .team em { display: flex; gap: 3px; }
  .team em i { width: 5px; height: 14px; background: var(--us); }
  .team.foe em i { background: var(--them); }
  .team em i.dead { opacity: .22; }
  .team strong { min-width: 1.15em; color: #93a0a8; font: 900 clamp(28px, 11cqh, 44px)/1 var(--display); text-align: right; }
  .team.ahead strong { color: #fff; }

  ul { display: grid; align-content: start; justify-items: start; gap: 4px; height: calc(4 * 26px + 12px); margin: 4px 0 0; padding: 0; list-style: none; }
  li { display: flex; align-items: center; gap: 8px; height: 26px; padding: 0 9px; border: 1px solid #2c363e; background: rgb(11 14 17 / .86); animation: enter .2s ease-out; }
  li b { font: 700 13px/1 var(--body); }
  .who, .foe .gone { color: var(--us); }
  .gone, .foe .who { color: var(--them); }
  .gun { display: inline-flex; height: 15px; color: #f4f8f9; }
  .gun :global(svg) { width: auto; height: 100%; }

  /* Coluna estreita: o nome do time vale mais que a contagem de vivos, que o radar já mostra. */
  @container (max-width: 640px) { .team em { display: none; } }
  /* Tela baixa: duas linhas de feed bastam. */
  @container (max-height: 330px) { ul { height: 56px; } li:nth-last-child(n + 3) { display: none; } }

  @keyframes scan { to { rotate: 360deg; } }
  @keyframes born { from { opacity: 0; } }
  @keyframes enter { from { opacity: 0; translate: -6px 0; } }
  @media (prefers-reduced-motion: reduce) { .sweep, .scope b, li { animation: none; } }

  /* Celular: só o radar, solto ao lado do título, e o placar em uma linha embaixo dos dois. */
  /* Tablet em pé: ao lado do título só cabe o radar. */
  @media (min-width: 721px) and (max-width: 960px) { .board { display: none; } }
  @media (max-width: 720px) {
    .live { position: static; container-type: normal; }
    ul, .board > small, .team em, .team :global(.team-badge) { display: none; }
    .scope { top: 0; right: 0; width: 164px; }
    .board { position: absolute; top: auto; right: auto; bottom: 0; left: 0; grid-template-columns: repeat(2, minmax(0, 1fr)); width: 100%; min-width: 0; translate: none; }
    .team { grid-template-columns: minmax(0, 1fr) auto; min-height: 34px; padding: 2px 10px; }
    .team > span { font-size: 17px; }
    .team strong { font-size: 24px; }
  }
</style>
