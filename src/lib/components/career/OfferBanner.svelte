<script lang="ts" context="module">
  /** O rosto de uma proposta: de onde é o time, em que língua ele joga e com quem você jogaria. */
  export interface OfferLook {
    orgId: string | null;
    orgName: string;
    flag: string | null;
    country: string | null;
    region: string | null;
    call: { label: string; note: string; bad: boolean } | null;
    /** O quinteto com você dentro, no lugar de quem sai. */
    squad: Array<{ nick: string; photo: string | null; you: boolean }>;
  }
</script>

<script lang="ts">
  // O topo de toda proposta (sorteio do começo, meio e fim de temporada): escudo grande, o quinteto, a região e a call.
  import PlayerIcon from '$lib/components/PlayerIcon.svelte';
  import TeamBadge from '$lib/components/TeamBadge.svelte';

  export let look: OfferLook;
  export let label: string;
  export let title: string;
  /** Sobe de nível ou mantém: o rótulo leva a cor. */
  export let up = false;

  let broken: Record<string, boolean> = {};
  let noFlag = false;
  // A palavra mais comprida cabe na linha: o nome diminui, nunca parte no meio.
  $: longest = Math.max(...title.split(' ').map((word) => word.length));
</script>

<span class="banner">
  <span class="bill" style={`--len:${longest}`}>
    <span class="shade" aria-hidden="true"><TeamBadge orgId={look.orgId} name={look.orgName} size="xl" /></span>
    <TeamBadge orgId={look.orgId} name={look.orgName} size="lg" />
    <span class="who"><small class:up>{label}</small><b>{title}</b></span>
  </span>
  {#if look.squad.length}
    <span class="squad" aria-label={`Elenco com você: ${look.squad.map((mate) => mate.nick).join(', ')}`} role="img">
      {#each look.squad as mate (mate.nick)}
        <span class="mate" class:you={mate.you}>
          <span class="pic">{#if mate.photo && !broken[mate.nick]}<img src={mate.photo} alt="" loading="lazy" decoding="async" on:error={() => (broken = { ...broken, [mate.nick]: true })} />{:else}<PlayerIcon nick={mate.nick} />{/if}</span>
          <i>{mate.you ? 'Você' : mate.nick}</i>
        </span>
      {/each}
    </span>
  {/if}
  {#if look.region || look.call}
    <span class="tags">
      {#if look.region}
        <span class="tag">
          {#if look.flag && !noFlag}<img class="flag" src={`/flags/${look.flag}.svg`} alt="" width="26" height="18" on:error={() => (noFlag = true)} />
          {:else}<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true"><circle cx="12" cy="12" r="9" /><path d="M3 12h18M12 3c2.600 2.700 2.600 15.300 0 18M12 3c-2.600 2.700-2.600 15.300 0 18" /></svg>{/if}
          <span><b>{look.country ?? look.region}</b><i>{look.country ? look.region : 'Elenco misto'}</i></span>
        </span>
      {/if}
      {#if look.call}
        <span class="tag" class:bad={look.call.bad}>
          <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linejoin="miter" aria-hidden="true"><path d="M3 4h18v12H11l-5 5v-5H3z" /><path d="M7.500 8.500h9M7.500 12h6" /></svg>
          <span><b>{look.call.label}</b><i>{look.call.note}</i></span>
        </span>
      {/if}
    </span>
  {/if}
</span>

<style>
  .banner { container-type: inline-size; display: grid; gap: 8px; min-width: 0; }
  .bill { position: relative; display: flex; align-items: center; gap: 12px; min-width: 0; min-height: 76px; padding: 10px 12px; overflow: hidden; border: 1px solid var(--line); background: var(--surface); }
  .bill > :global(.team-badge) { position: relative; flex: none; width: 54px; height: 54px; }
  /* O mesmo escudo, enorme e apagado, sangrando pela direita. */
  .shade { position: absolute; top: 50%; right: -18px; translate: 0 -50%; opacity: .16; pointer-events: none; -webkit-mask-image: linear-gradient(to left, #000 35%, transparent 96%); mask-image: linear-gradient(to left, #000 35%, transparent 96%); }
  .shade :global(.team-badge) { width: 150px; height: 150px; }
  .who { position: relative; display: grid; gap: 4px; min-width: 0; }
  small { color: var(--muted); font: 700 13px/1.2 var(--body); }
  small.up { color: var(--accent); }
  .who b { color: var(--text); font: 900 clamp(15px, calc((100cqi - 92px) / var(--len) / .54), 26px)/.98 var(--display); text-transform: uppercase; overflow-wrap: break-word; }
  .squad { display: grid; grid-template-columns: repeat(5, minmax(0, 1fr)); gap: 4px; }
  .mate { display: grid; gap: 3px; min-width: 0; }
  .pic { display: block; height: 52px; overflow: hidden; border: 1px solid var(--line); background: #2b373f; color: #a3b1ba; }
  .pic img { display: block; width: 100%; height: 100%; object-fit: cover; object-position: 50% 0; }
  .you .pic { border-color: var(--accent); background: color-mix(in srgb, var(--accent) 26%, #11181c); color: #c8ff32; }
  .squad i { overflow: hidden; color: var(--muted); font: 600 11px/1.2 var(--body); text-align: center; text-overflow: ellipsis; white-space: nowrap; }
  .you i { color: var(--accent); }
  .tags { display: grid; grid-template-columns: repeat(auto-fit, minmax(min(100%, 122px), 1fr)); gap: 6px; }
  .tag { display: flex; align-items: center; gap: 9px; min-width: 0; min-height: 42px; padding: 5px 9px; border: 1px solid var(--line); background: var(--surface); color: var(--muted); }
  .tag > svg, .flag { flex: none; }
  .flag { width: 26px; height: 18px; object-fit: cover; }
  .tag > span { display: grid; gap: 1px; min-width: 0; }
  .tag b { color: var(--text); font: 700 13px/1.2 var(--body); }
  .tag i { color: var(--muted); font: 500 12px/1.2 var(--body); font-style: normal; }
  .tag.bad, .tag.bad i { color: var(--accent-2); }
</style>
