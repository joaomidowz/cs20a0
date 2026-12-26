<script lang="ts">
  // A sua foto na ficha: colocar, trocar e tirar. Só neste aparelho (myPhoto.ts).
  import PlayerIcon from '$lib/components/PlayerIcon.svelte';
  import './hub.css';
  import type { Language } from '$lib/game/types';
  import { clearMyPhoto, MAX_FILE_MB, myPhoto, setMyPhoto, type PhotoError } from './myPhoto';

  export let nick: string;
  export let language: Language = 'pt-BR';

  const COPY = {
    'pt-BR': { add: 'Colocar minha foto', change: 'Trocar foto', remove: 'Tirar', note: 'Aparece na sua carta, na partida e nas notícias. Fica só neste aparelho.', busy: 'Abrindo…',
      type: 'Esse arquivo não é uma imagem.', size: `Imagem grande demais. O limite é ${MAX_FILE_MB} MB.`, read: 'Não deu para abrir essa imagem. Tente JPG ou PNG.', space: 'O navegador não deixou guardar. A foto vale até fechar a página.' },
    en: { add: 'Add my photo', change: 'Change photo', remove: 'Remove', note: 'Shows on your card, in matches and in the news. It stays on this device only.', busy: 'Opening…',
      type: 'That file is not an image.', size: `Image too large. The limit is ${MAX_FILE_MB} MB.`, read: 'Could not open that image. Try JPG or PNG.', space: 'The browser did not let us save it. The photo lasts until you close the page.' },
    es: { add: 'Poner mi foto', change: 'Cambiar foto', remove: 'Quitar', note: 'Aparece en tu carta, en la partida y en las noticias. Se queda solo en este dispositivo.', busy: 'Abriendo…',
      type: 'Ese archivo no es una imagen.', size: `Imagen demasiado grande. El límite es ${MAX_FILE_MB} MB.`, read: 'No se pudo abrir esa imagen. Prueba con JPG o PNG.', space: 'El navegador no dejó guardarla. La foto dura hasta cerrar la página.' }
  };
  $: copy = COPY[language as keyof typeof COPY] ?? COPY['pt-BR'];

  let input: HTMLInputElement;
  let busy = false;
  let error: PhotoError | null = null;

  async function pick() {
    const file = input.files?.[0];
    input.value = '';
    if (!file) return;
    busy = true;
    error = await setMyPhoto(file);
    busy = false;
  }
</script>

<div class="my-photo">
  <span class="frame" aria-hidden="true">{#if $myPhoto}<img src={$myPhoto} alt="" />{:else}<PlayerIcon {nick} />{/if}</span>
  <div class="side">
    <div class="acts">
      <input bind:this={input} type="file" accept="image/*" hidden on:change={pick} />
      <button type="button" class="cx-btn" disabled={busy} on:click={() => input.click()}>{busy ? copy.busy : $myPhoto ? copy.change : copy.add}</button>
      {#if $myPhoto}<button type="button" class="cx-btn" on:click={() => { error = null; clearMyPhoto(); }}>{copy.remove}</button>{/if}
    </div>
    <p class:bad={error} role={error ? 'alert' : undefined}>{error ? copy[error] : copy.note}</p>
  </div>
</div>

<style>
  .my-photo { display: flex; align-items: center; gap: 12px; margin-bottom: 14px; }
  .frame { display: grid; flex: none; place-items: center; width: 76px; height: 76px; overflow: hidden; border: 1px solid var(--line); background: var(--surface-2); color: var(--muted); font: 900 30px/1 var(--display); }
  .frame img { width: 100%; height: 100%; object-fit: cover; }
  .side { display: grid; gap: 7px; min-width: 0; }
  .acts { display: flex; flex-wrap: wrap; gap: 6px; }
  .acts .cx-btn { padding: 0 14px; }
  p { margin: 0; color: var(--muted); font: 500 13px/1.4 var(--body); }
  .bad { color: var(--accent-2); }
</style>
