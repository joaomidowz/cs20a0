<script lang="ts">
  // Código da sala e sair, na faixa da partida. Onde não cabe tudo em linha (celular em pé e janela estreita) vira o botão
  // "Sala", que abre os dois por cima: nada fica embaixo da engrenagem nem some.
  export let code = '';
  export let armed = false;
  export let labels: { room: string; roomCode: string; copy: string; leave: string; confirm: string };
  export let onCopy: () => void = () => {};
  export let onLeave: () => void = () => {};

  let root: HTMLDivElement;
  let open = false;
</script>

<svelte:window on:pointerdown={(event) => { if (open && !root?.contains(event.target as Node)) open = false; }} on:keydown={(event) => { if (event.key === 'Escape') open = false; }} />

<div class="room-chip" class:open bind:this={root}>
  <button class="frame-btn toggle" type="button" aria-expanded={open} on:click={() => open = !open}>{labels.room}</button>
  <div class="room-items">
    <button class="frame-btn link code" type="button" title={labels.copy} aria-label={`${labels.roomCode} ${code}. ${labels.copy}`} on:click={onCopy}><small>{labels.roomCode}</small><b>{code}</b><em>{labels.copy}</em></button>
    <button class="frame-btn link" class:armed type="button" on:click={onLeave}>{armed ? labels.confirm : labels.leave}</button>
  </div>
</div>

<style>
  .room-items { display: flex; align-items: center; gap: 4px; }
  .toggle.toggle.toggle.toggle { display: none; }
  .code b { font: 700 13px/1 var(--body); letter-spacing: .06em; }
  .code small, .code em { display: none; }
  @media (max-width: 679px), (min-width: 1024px) and (max-width: 1279px) {
    .room-chip { position: relative; z-index: 9; margin-left: auto; }
    .toggle.toggle.toggle.toggle { display: inline-flex; padding: 0 10px; }
    .open .toggle.toggle.toggle.toggle { border-color: var(--accent); color: var(--accent); }
    .room-items { position: absolute; top: calc(100% + 6px); right: 0; display: none; width: 220px; border: 1px solid var(--line); background: var(--surface); box-shadow: var(--shadow); }
    .open .room-items { display: grid; gap: 0; }
    .room-items .frame-btn.frame-btn.link { justify-content: flex-start; width: 100%; height: auto; min-height: 52px; padding: 8px 14px; border: 0; color: var(--text); text-align: left; }
    .room-items .frame-btn.frame-btn.link.armed { color: var(--accent-2); }
    .room-items .code.code.code.link { display: grid; grid-template-columns: 1fr auto; gap: 4px 10px; min-height: 64px; border-bottom: 1px solid var(--line); }
    .code small { display: block; grid-column: 1 / -1; color: var(--muted); font: 600 12px/1.1 var(--body); letter-spacing: 0; }
    .code b { font-size: 17px; }
    .code em { display: block; align-self: center; color: var(--accent); font: 700 12.5px/1.1 var(--body); letter-spacing: 0; }
  }
</style>
