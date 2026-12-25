<script lang="ts">
  // A notícia em imagem (540 x 675), para mandar no WhatsApp. Fica fora da tela; shareImage.ts tira a foto dela.
  import './hub.css';
  import NewsFace from './NewsFace.svelte';
  import type { NewsItem } from '$lib/game/playerCareer/news';

  export let item: NewsItem;
  export let nick: string;
</script>

<div class="off" aria-hidden="true">
  <section id="career-news-card" class="card">
    <header><b>cs13a0</b><span>{item.when}</span></header>
    <NewsFace {item} big />
    {#if item.tag}<i class="nw-tag {item.tag.tone}">{item.tag.text}</i>{/if}
    <h2>{item.title}</h2>
    <p>{item.text}</p>
    {#if item.score}<strong>{item.score.replace('-', ' a ')}</strong>{/if}
    <dl>{#each item.numbers.slice(0, 4) as [label, value] (label)}<div><dt>{label}</dt><dd>{value}</dd></div>{/each}</dl>
    <footer>Carreira de {nick} · cs13a0.com</footer>
  </section>
</div>

<style>
  .off { position: absolute; left: -10000px; top: 0; }
  .card { display: flex; flex-direction: column; gap: 18px; box-sizing: border-box; width: 540px; height: 675px; padding: 34px; background: #0b0f0d; color: #f2f5ef; }
  header, footer { display: flex; justify-content: space-between; color: #9aa59c; font: 700 17px/1.2 var(--body); }
  header b { color: #f2f5ef; font: 900 24px/1 var(--display); }
  i { align-self: flex-start; font-size: 18px; }
  h2 { margin: 0; font: 900 46px/1.02 var(--display); text-transform: uppercase; overflow-wrap: anywhere; }
  p { margin: 0; font: 500 21px/1.4 var(--body); }
  strong { font: 900 54px/1 var(--display); }
  dl { display: grid; gap: 8px; margin: auto 0 0; }
  dl div { display: flex; justify-content: space-between; gap: 16px; padding-top: 8px; border-top: 1px solid #2a332d; font: 600 17px/1.3 var(--body); }
  dt { color: #9aa59c; }
  dd { margin: 0; text-align: right; }
</style>
