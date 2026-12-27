// src/lib/components/career/moreBelow.ts
// "Mais embaixo": quando a tela não cabe, um botão no pé do que rola avisa e desce uma página. Some assim que você rola,
// e nem aparece quando tudo coube. Serve para uma caixa com rolagem própria e para a página inteira (celular).
export function moreBelow(node: HTMLElement, options: { label?: string; page?: boolean } = {}) {
  const button = document.createElement('button');
  button.type = 'button';
  button.className = 'cx-more';
  button.hidden = true;
  const paint = (label = 'Mais embaixo') => {
    button.innerHTML = '<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.8" aria-hidden="true"><path d="M5 9l7 7 7-7" /></svg>';
    button.append(label);
  };
  paint(options.label);
  const scroller = () => (options.page ? document.scrollingElement ?? document.documentElement : node);
  let frame = 0;
  const check = () => {
    frame = 0;
    const box = scroller();
    const rolls = options.page || /auto|scroll/.test(getComputedStyle(node).overflowY);
    button.hidden = !rolls || box.scrollTop > 24 || box.scrollHeight - box.clientHeight < 40;
    // O conteúdo pode ter entrado depois do botão: ele é sempre o último.
    if (node.lastElementChild !== button) node.append(button);
  };
  const queue = () => { frame ||= requestAnimationFrame(check); };
  const go = () => {
    const calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
    scroller().scrollBy({ top: scroller().clientHeight * 0.75, behavior: calm ? 'auto' : 'smooth' });
  };
  const target: HTMLElement | Window = options.page ? window : node;
  button.addEventListener('click', go);
  target.addEventListener('scroll', queue, { passive: true });
  window.addEventListener('resize', queue);
  const grown = new MutationObserver((changes) => { if (changes.some((change) => change.target !== button)) queue(); });
  grown.observe(node, { childList: true, subtree: true });
  const sized = new ResizeObserver(queue);
  sized.observe(node);
  queue();
  return {
    update(next: { label?: string; page?: boolean } = {}) { options = { ...options, ...next }; paint(options.label); queue(); },
    destroy() {
      cancelAnimationFrame(frame);
      grown.disconnect(); sized.disconnect();
      target.removeEventListener('scroll', queue);
      window.removeEventListener('resize', queue);
      button.remove();
    }
  };
}
