<script lang="ts">
  // O rosto de uma notícia: a foto do jogador, quando o projeto já tem uma registrada, ou o escudo do time.
  import TeamBadge from '$lib/components/TeamBadge.svelte';
  import { careerPhotoFor, licensedImageSrc, ownPhotoFor } from '$lib/game/visuals/licensed';
  import { myPhoto } from './myPhoto';
  import type { NewsItem } from '$lib/game/playerCareer/news';

  /** Uma notícia ou um jogador premiado. */
  export let item: Pick<NewsItem, 'nick' | 'orgId' | 'orgName' | 'you'>;
  export let big = false;

  let broken = false;
  const photoOf = (news: typeof item) => {
    if (!news.nick) return null;
    const found = news.you ? ownPhotoFor(news.nick) : careerPhotoFor({ nickname: news.nick });
    return found ? licensedImageSrc(found) : null;
  };
  $: photo = (item.you && item.nick ? $myPhoto : null) ?? photoOf(item);
</script>

<span class="face" class:big aria-hidden="true">
  {#if photo && !broken}
    <img src={photo} alt="" decoding="async" on:error={() => (broken = true)} />
  {:else if item.orgId}
    <TeamBadge orgId={item.orgId} name={item.orgName} size={big ? 'lg' : 'sm'} />
  {:else}
    <span class="mono">CS</span>
  {/if}
</span>

<style>
  .face { display: grid; place-items: center; width: 40px; height: 40px; overflow: hidden; background: var(--surface-2); }
  .face.big { width: var(--face, 96px); height: var(--face, 96px); }
  .face img { width: 100%; height: 100%; object-fit: cover; object-position: top; }
  .mono { color: var(--muted); font: 900 14px/1 var(--display); }
  .big .mono { font-size: 30px; }
</style>
