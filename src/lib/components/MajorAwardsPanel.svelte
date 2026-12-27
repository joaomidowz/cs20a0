<script lang="ts">
  import PlayerIcon from '$lib/components/PlayerIcon.svelte';
  import TeamBadge from './TeamBadge.svelte';
  import { translate, translatePlacement, translateTeamName } from '$lib/game/i18n';
  import type { Language, MajorAwards, MajorPlayerAward, MajorTeamAward } from '$lib/game/types';

  /** Awards of the whole Major (null when the run carried no kill feed). */
  export let awards: MajorAwards | null = null;
  export let language: Language = 'pt-BR';
  /** Team of the viewer, highlighted with the accent colour wherever it appears. */
  export let userTeamId: string | null = null;
  export let userTeamName: string | undefined = undefined;
  /** Campeonato em andamento: ninguém tem colocação nem é o MVP ainda. Troca o rótulo e esconde a colocação. */
  export let soFar = false;
  export let onTeam: ((teamId: string) => void) | null = null;
  /** Carreira: a foto de cada jogador. Com ela, a lista e os destaques ganham rosto (sem foto, o ícone). */
  export let photoOf: ((award: MajorPlayerAward) => string | null) | null = null;
  let broken: Record<string, boolean> = {};

  $: t = (key: Parameters<typeof translate>[1]) => translate(language, key);
  const isUser = (teamId: string) => userTeamId !== null && teamId === userTeamId;
  const teamName = (award: { teamName?: string; name?: string }, lang: Language) => translateTeamName(lang, award.teamName ?? award.name ?? '', userTeamName);
  const multiKills = (award: MajorPlayerAward) => `${award.multiKills.ace} / ${award.multiKills.quad} / ${award.multiKills.triple}`;
  const openTeam = (teamId: string) => onTeam?.(teamId);
  const teamRecord = (team: MajorTeamAward) => `${team.mapsWon}–${team.mapsLost}`;
  $: isRating3 = awards?.ratingModel === 'v3';
  $: ratingLabel = isRating3 ? t('rating3') : t('rating');
  const signed = (value: number) => `${value > 0 ? '+' : ''}${value.toFixed(2)}%`;
</script>

{#snippet face(award: MajorPlayerAward)}
  {@const photo = photoOf?.(award) ?? null}
  {#if photo && !broken[award.playerId]}<img src={photo} alt="" loading="lazy" decoding="async" on:error={() => (broken = { ...broken, [award.playerId]: true })} />{:else}<PlayerIcon nick={award.name} />{/if}
{/snippet}

<section class="major-awards" aria-label={t('majorMvp')}>
  {#if !awards || !awards.mvp}
    <p class="awards-empty">{t('awardsUnavailable')}</p>
  {:else}
    {@const mvp = awards.mvp}
    <div class="awards-hero">
      <article class="award-card mvp-card reveal" class:so-far={soFar} class:is-user={isUser(mvp.teamId)}>
        <span class="award-eyebrow">{soFar ? 'Melhor jogador' : t('majorMvp')}</span>
        <div class="award-player">
          <div class="avatar large">{@render face(mvp)}</div>
          <div class="award-identity">
            <h2>{mvp.name}</h2>
            {#if onTeam}
              <button class="team-link" type="button" on:click={() => openTeam(mvp.teamId)}>{teamName(mvp, language)}</button>
            {:else}
              <p>{teamName(mvp, language)}</p>
            {/if}
            {#if !soFar}<small>{translatePlacement(language, mvp.placement)}</small>{/if}
          </div>
          <div class="award-rating"><small>{ratingLabel}</small><b>{mvp.rating.toFixed(2)}</b></div>
        </div>
        <div class="award-numbers">
          <span><small>K / D</small><b>{mvp.kills} / {mvp.deaths}</b></span>
          <span><small>K/D</small><b>{mvp.kdRatio.toFixed(2)}</b></span>
          {#if mvp.swing !== undefined}<span><small>{t('statSwing').toUpperCase()}</small><b>{signed(mvp.swing)}</b></span>{/if}
          {#if mvp.kast !== undefined}<span><small>{t('statKast')}</small><b>{mvp.kast.toFixed(1)}%</b></span>{/if}
          {#if mvp.adr !== undefined}<span><small>ADR</small><b>{mvp.adr}</b></span>{/if}
          <span><small>CLUTCHES</small><b>{mvp.clutches}</b></span>
          <span><small>ACE / 4K / 3K</small><b>{multiKills(mvp)}</b></span>
          <span><small>OPENINGS</small><b>{mvp.openingKills}</b></span>
          <span><small>{t('maps')}</small><b>{mvp.mapsPlayed}</b></span>
        </div>
      </article>
      {#if awards.topTeam}
        {@const team = awards.topTeam}
        <article class="award-card team-card-award reveal" class:is-user={isUser(team.teamId)} style="--lineup-delay:60ms">
          <span class="award-eyebrow">{t('bestTeam')}</span>
          <div class="award-team">
            {#if onTeam}
              <button class="team-link big" type="button" on:click={() => openTeam(team.teamId)}>{teamName(team, language)}</button>
            {:else}
              <h2>{teamName(team, language)}</h2>
            {/if}
            {#if !soFar}<small>{translatePlacement(language, team.placement)}</small>{/if}
          </div>
          <div class="award-rating"><small>{ratingLabel}</small><b>{team.rating.toFixed(2)}</b></div>
          <div class="award-numbers two">
            <span><small>{t('maps')}</small><b>{teamRecord(team)}</b></span>
            <span><small>ROUNDS</small><b>{team.roundsWon}–{team.roundsLost}</b></span>
          </div>
        </article>
      {/if}
    </div>

    {#if awards.clutchKing || awards.highlightReel}
      <div class="awards-minis">
        {#if awards.clutchKing}
          {@const king = awards.clutchKing}
          <article class="award-mini reveal" class:is-user={isUser(king.teamId)} style="--lineup-delay:120ms">
            <span class="award-eyebrow">{t('clutchKing')}</span>
            {#if photoOf}<i class="pic" aria-hidden="true">{@render face(king)}</i>{/if}
            <strong>{king.name}</strong>
            <small>{teamName(king, language)}</small>
            <b>{king.clutches} <i>CLUTCHES</i></b>
          </article>
        {/if}
        {#if awards.highlightReel}
          {@const reel = awards.highlightReel}
          <article class="award-mini reveal" class:is-user={isUser(reel.teamId)} style="--lineup-delay:180ms">
            <span class="award-eyebrow">{t('highlightReel')}</span>
            {#if photoOf}<i class="pic" aria-hidden="true">{@render face(reel)}</i>{/if}
            <strong>{reel.name}</strong>
            <small>{teamName(reel, language)}</small>
            <b>{reel.multiKills.ace} <i>ACE</i> · {reel.multiKills.quad} <i>4K</i> · {reel.multiKills.triple} <i>3K</i></b>
          </article>
        {/if}
      </div>
    {/if}

    <div class="awards-columns">
      <article class="award-list">
        <span class="award-eyebrow">{t('topPlayers')}</span>
        <ol>
          {#each awards.topPlayers as award, index (award.playerId + award.teamId)}
            <li class="reveal" class:is-user={isUser(award.teamId)} class:is-mvp={index === 0} class:has-swing={award.swing !== undefined} class:has-pic={photoOf} style={`--lineup-delay:${240 + Math.min(index, 7) * 60}ms`}>
              <span class="rank">{index + 1}</span>
              {#if photoOf}<i class="pic" aria-hidden="true">{@render face(award)}</i>{/if}
              <span class="who"><strong>{award.name}</strong><small>{teamName(award, language)}</small></span>
              <span class="line"><small>K–D</small>{award.kills}–{award.deaths}</span>
              {#if award.swing !== undefined}<span class="line"><small>{t('statSwing').toUpperCase()}</small>{signed(award.swing)}</span>{/if}
              <b>{award.rating.toFixed(2)}</b>
            </li>
          {/each}
        </ol>
      </article>
      <article class="award-list teams">
        <span class="award-eyebrow">{t('teamRatings')}</span>
        <div class="team-table-wrap">
          <table>
            <thead><tr><th>#</th><th class="left">{t('team')}</th><th>{ratingLabel}</th><th>{t('maps')}</th>{#if !soFar}<th class="left placement">{t('placement')}</th>{/if}</tr></thead>
            <tbody>
              {#each awards.teams as team, index (team.teamId)}
                <tr class="reveal" class:is-user={isUser(team.teamId)} style={`--lineup-delay:${240 + Math.min(index, 7) * 60}ms`}>
                  <td>{index + 1}</td>
                  <td class="left">
                    <TeamBadge id={team.teamId} name={teamName(team, language)} />
                    {#if onTeam}<button class="team-link" type="button" on:click={() => openTeam(team.teamId)}>{teamName(team, language)}</button>{:else}{teamName(team, language)}{/if}
                  </td>
                  <td><b>{team.rating.toFixed(2)}</b></td>
                  <td>{teamRecord(team)}</td>
                  {#if !soFar}<td class="left placement">{translatePlacement(language, team.placement)}</td>{/if}
                </tr>
              {/each}
            </tbody>
          </table>
        </div>
      </article>
    </div>
  {/if}
  {#if isRating3}<p class="awards-help">{t('rating3Help')}</p>{/if}
</section>

<style>
  .major-awards{display:grid;gap:12px;margin-bottom:18px;min-width:0}
  /* Tela rara (fim do Major): cada linha entra com 60 ms de defasagem, na mesma curva do resto do reveal. */
  .reveal{animation:offline-lineup-in var(--dur-reveal) var(--ease-out-strong) backwards;animation-delay:var(--lineup-delay,0ms)}
  @media (prefers-reduced-motion:reduce){.reveal{animation:none}}
  .awards-help{margin:12px 0 0;color:var(--muted);font-size:.75rem;line-height:1.5}
  .awards-empty{margin:0;padding:14px 16px;border:1px solid var(--line);color:var(--muted);font-size:.75rem;text-transform:uppercase;letter-spacing:.03em}
  .award-eyebrow{display:block;color:var(--muted);font-size:.75rem;font-weight:900;letter-spacing:.03em;text-transform:uppercase}
  .awards-hero{display:grid;gap:12px}
  .award-card{position:relative;padding:18px;border:1px solid var(--line);background:linear-gradient(155deg,var(--surface-2),var(--surface));overflow:hidden}
  .mvp-card{border-color:color-mix(in srgb,var(--accent) 60%,var(--line));box-shadow:inset 4px 0 var(--accent)}
  .mvp-card:not(.so-far)::after{content:'MVP';position:absolute;right:-6px;top:-18px;color:color-mix(in srgb,var(--accent) 12%,transparent);font:900 6.5rem var(--display);letter-spacing:-.05em;pointer-events:none}
  .award-player{position:relative;z-index:1;display:grid;grid-template-columns:auto 1fr auto;align-items:center;gap:12px;margin-top:12px}
  .award-identity{display:grid;gap:2px;min-width:0}
  .award-identity h2,.award-team h2{margin:0;font-size:2.1rem;text-transform:none;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
  .award-identity p{margin:0;color:var(--accent);font-size:.75rem;font-weight:800;text-transform:uppercase}
  .award-identity small,.award-team small{color:var(--muted);font-size:.75rem;font-weight:800;letter-spacing:.03em;text-transform:uppercase}
  .team-link{padding:0;border:0;color:var(--accent);background:none;font:800 .75rem var(--body);text-align:left;text-transform:uppercase;cursor:pointer}
  .team-link:hover{text-decoration:underline}
  .team-link.big{font:900 2.1rem var(--display);color:var(--text);text-transform:uppercase;line-height:1}
  .award-rating{display:grid;justify-items:end;padding:10px 12px;border-left:3px solid var(--accent);background:var(--surface-2)}
  .award-rating small{color:var(--muted);font-size:.75rem;font-weight:800;letter-spacing:.03em;text-transform:uppercase}
  .award-rating b{font-size:2.6rem;line-height:.85;color:var(--accent)}
  .award-numbers{display:grid;grid-template-columns:repeat(3,1fr);gap:7px;margin-top:14px}
  .award-numbers.two{grid-template-columns:repeat(2,1fr)}
  .award-numbers span{padding:9px 8px;border:1px solid var(--line);background:rgb(0 0 0 / 8%)}
  .award-numbers small,.award-numbers b{display:block}
  .award-numbers small{color:var(--muted);font-size:.75rem;font-weight:800;letter-spacing:.03em;text-transform:uppercase}
  .award-numbers b{margin-top:4px;font-size:1.05rem}
  .team-card-award{display:grid;align-content:start;gap:12px}
  .award-team{display:grid;gap:3px;margin-top:2px}
  .awards-minis{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:12px}
  .award-mini{display:grid;gap:3px;padding:14px;border:1px solid var(--line);background:var(--surface)}
  .award-mini strong{font-size:1.5rem;line-height:1;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
  .award-mini small{color:var(--muted);font-size:.75rem;font-weight:800;letter-spacing:.03em;text-transform:uppercase}
  .award-mini b{margin-top:6px;color:var(--accent);font-size:1.3rem}
  .award-mini i{color:var(--muted);font:800 .75rem var(--body);letter-spacing:.03em}
  .awards-columns{display:grid;gap:12px}
  .award-list{padding:14px;border:1px solid var(--line);background:var(--surface);min-width:0}
  .award-list ol{display:grid;gap:4px;margin:10px 0 0;padding:0;list-style:none}
  .award-list li{display:grid;grid-template-columns:auto 1fr auto auto;align-items:center;gap:10px;padding:8px 10px;border:1px solid var(--line);background:var(--surface-2)}
  .award-list li.has-swing{grid-template-columns:auto 1fr auto auto auto}
  .award-list li.is-mvp{border-color:color-mix(in srgb,var(--accent) 60%,var(--line))}
  .avatar :global(img),.pic :global(img){display:block;width:100%;height:100%;object-fit:cover;object-position:50% 0}
  .pic{display:block;width:40px;height:40px;overflow:hidden;background:#2b373f;color:#a9b6be;font-style:normal}
  .award-mini{position:relative}.award-mini .pic{position:absolute;right:14px;top:14px;width:64px;height:64px}
  .award-list li.has-pic{grid-template-columns:auto 40px 1fr auto auto;padding-block:5px}.award-list li.has-pic.has-swing{grid-template-columns:auto 40px 1fr auto auto auto}
  .award-list .rank{display:grid;place-items:center;width:26px;height:26px;border:1px solid var(--line);color:var(--muted);font:900 .75rem var(--body)}
  .award-list li.is-mvp .rank{border-color:var(--accent);color:var(--accent)}
  .award-list .who{display:grid;min-width:0}
  .award-list .who strong{font-size:1.05rem;line-height:1.05;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
  .award-list .who small{color:var(--muted);font-size:.75rem;font-weight:800;letter-spacing:.03em;text-transform:uppercase;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
  .award-list .line{display:grid;justify-items:end;font-size:.78rem}
  .award-list .line small{color:var(--muted);font-size:.75rem;font-weight:800;letter-spacing:.03em}
  .award-list li>b{min-width:44px;font-size:1.3rem;text-align:right}
  .team-table-wrap{margin-top:10px;overflow-x:auto}
  table{width:100%;border-collapse:collapse;font-size:.75rem}
  th{padding:6px 8px;border-bottom:1px solid var(--line);color:var(--muted);font-size:.75rem;font-weight:900;letter-spacing:.03em;text-transform:uppercase;text-align:right;white-space:nowrap}
  td{padding:8px;border-bottom:1px solid var(--line);text-align:right;white-space:nowrap}
  th.left,td.left{text-align:left}
  td.placement{color:var(--muted);font-size:.75rem;font-weight:800;letter-spacing:.03em;text-transform:uppercase}
  td b{font-size:.95rem}td :global(.team-badge){width:22px;height:22px;margin-right:8px;vertical-align:middle}
  tr.is-user td{background:color-mix(in srgb,var(--accent) 10%,transparent);color:var(--accent)}
  tr.is-user .team-link{color:var(--accent)}
  .is-user.award-card,.is-user.award-mini,li.is-user{border-color:var(--accent);box-shadow:inset 3px 0 var(--accent)}
  li.is-user .who strong,li.is-user>b{color:var(--accent)}
  @media (min-width:680px){.awards-hero{grid-template-columns:1.5fr 1fr}.awards-columns{grid-template-columns:1fr 1.15fr}}
  @media (max-width:679px){.award-player{grid-template-columns:auto minmax(0,1fr) auto}.award-numbers{grid-template-columns:repeat(3,minmax(0,1fr));gap:4px}.award-numbers span{padding:8px 6px}.award-numbers small{overflow:hidden;font-size:.6875rem;letter-spacing:0;text-overflow:ellipsis;white-space:nowrap}.award-numbers b{font-size:1rem}.awards-minis{grid-template-columns:1fr}.award-identity h2,.team-link.big{font-size:1.7rem}.mvp-card::after{font-size:4.5rem}}
  /* Celular: o nome tem a linha inteira e os números descem para baixo dele. A colocação já está na chave. */
  @media (max-width:559px){
    .award-list{padding:12px}
    .award-list li,.award-list li.has-swing{grid-template-columns:26px auto minmax(0,1fr) auto;gap:3px 10px}
    .award-list .rank{grid-row:1/span 2}.award-list .who{grid-column:2/4;display:flex;align-items:baseline;gap:7px}
    .award-list .who strong{flex:none;max-width:65%}.award-list .who small{font-weight:600;letter-spacing:0;text-transform:none}
    .award-list .line{grid-row:2;grid-column:2;display:flex;gap:5px;justify-self:start}.award-list .line+.line{grid-column:3}
    .award-list .line small{font-weight:600;letter-spacing:0}
    .award-list li.has-pic,.award-list li.has-pic.has-swing{grid-template-columns:22px 42px auto minmax(0,1fr) auto}
    .has-pic .pic{grid-row:1/span 2;grid-column:2;width:42px;height:42px}.award-list .has-pic .rank{width:22px}.award-list .has-pic .who{grid-column:3/5}
    .award-list .has-pic .line{grid-column:3}.award-list .has-pic .line+.line{grid-column:4/6;justify-self:end}.award-list .line{white-space:nowrap}.award-list li.has-pic{column-gap:8px}
    .award-mini .pic{position:static;width:48px;height:48px}
    .award-list li>b{grid-column:4;grid-row:1/span 2}
    /* Com foto o rating fica na linha do nome: embaixo o Swing usa a largura toda. */
    .award-list li.has-pic>b{grid-column:5;grid-row:1}
    .placement{display:none}th,td{padding-inline:4px}td.left{width:100%;max-width:0;overflow:hidden;text-overflow:ellipsis}
  }
</style>
