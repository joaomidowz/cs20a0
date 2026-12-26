<script context="module" lang="ts">
  // Each instance clips its pattern with its own id: the same crest can appear many times on one page.
  let instanceCounter = 0;
</script>

<script lang="ts">
  import { crestFor, crestParts } from '$lib/game/visuals/crest';
  import { licensedImageSrc, orgLogoFor } from '$lib/game/visuals/licensed';
  import { badgeOf } from '$lib/game/playerCareer/shirts';

  export let id = '';
  export let name = '';
  export let size: 'sm' | 'md' | 'lg' | 'xl' = 'sm';
  export let highlight = false;
  /** Organization id from the identity layer; without one the crest is keyed by the name with the year stripped. */
  export let orgId: string | null = null;

  const clipId = `crest-clip-${(instanceCounter += 1)}`;
  // Generated crest by default; a licensed image only when `licensed-images.json` registers one for the org or the team-year.
  // Na carreira a organização de um time pode mudar: com o nome novo, o escudo é o da organização nova.
  $: worn = badgeOf(name);
  $: who = worn === undefined ? { orgId, name, id } : { orgId: null, name, id: worn ?? name };
  $: crest = crestFor(who);
  $: parts = crestParts(crest);
  $: licensed = worn === null ? null : orgLogoFor(who);
  // Logo que não carregou (rede caiu, arquivo sumiu): volta o escudo do jogo, nunca um quadrado vazio.
  let failedFile = '';
</script>

<span class="team-badge {size}" class:highlight aria-hidden="true">
  {#if licensed && licensed.file !== failedFile}
    <img class:night={licensed.backdrop === 'dark'} src={licensedImageSrc(licensed)} alt="" decoding="async" on:error={() => (failedFile = licensed?.file ?? '')} />
  {:else}
    <svg viewBox={parts.viewBox} focusable="false">
      <clipPath id={clipId}><path d={parts.shapePath} /></clipPath>
      <path d={parts.shapePath} fill={crest.primary} />
      <g clip-path={`url(#${clipId})`}>
        {#each parts.patternPaths as path}<path d={path} fill={crest.secondary} />{/each}
      </g>
      <path d={parts.shapePath} fill="none" stroke={crest.secondary} stroke-width="2.5" />
      <text
        x="32"
        y="33"
        text-anchor="middle"
        dominant-baseline="central"
        font-family={parts.fontFamily}
        font-weight="900"
        font-size={parts.fontSize}
        fill={crest.ink}
        stroke="#0b0e10"
        stroke-width="2"
        paint-order="stroke"
        letter-spacing=".5">{crest.initials}</text>
    </svg>
  {/if}
</span>

<style>
  .team-badge{display:inline-grid;grid-template:minmax(0,1fr)/minmax(0,1fr);flex:0 0 auto;place-items:center;width:26px;height:26px;border-radius:0}
  .team-badge.md{width:34px;height:34px}.team-badge.lg{width:44px;height:44px}.team-badge.xl{width:64px;height:64px}
  .team-badge svg{display:block;width:100%;height:100%;object-fit:contain}
  /*
   * Real logos come from Liquipedia in every combination of transparent/white/dark background and light or dark
   * artwork (allmode/lightmode/darkmode exports). A fixed near-white plate behind the image is the only backing
   * that keeps all of them legible regardless of our own dark theme; the generated crest above needs none of this
   * because it always paints its own opaque silhouette.
   */
  .team-badge img{display:block;width:100%;height:100%;object-fit:contain;background:#f4f2ec;border-radius:inherit;padding:12%;box-sizing:border-box}
  /* Arte branca: a mesma placa, em preto (backdrop: 'dark' no registro). */
  .team-badge img.night{background:#0b0e10;box-shadow:inset 0 0 0 1px rgb(255 255 255 / 16%)}
  .team-badge.highlight{box-shadow:0 0 0 2px var(--accent)}
</style>
