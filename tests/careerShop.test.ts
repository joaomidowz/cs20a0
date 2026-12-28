import { describe, expect, it } from 'vitest';
import { createPlayerCareer, startSeason, type PlayerCareerState } from '../src/lib/game/playerCareer/engine';
import { buyThing, openShop, ownedThings, SHOP, SHOP_SIZE, shelfOf, shelfViews, shopItem, thingsOf } from '../src/lib/game/playerCareer/shop';

const base = (patch: Partial<PlayerCareerState> = {}): PlayerCareerState => ({
  ...startSeason({ ...createPlayerCareer({ nick: 'Loja', country: 'Brazil', role: 'rifler', seed: 'loja' } as never), pendingDraw: null, orgId: 'furia-2026', overall: 84 } as PlayerCareerState), money: 60000, ...patch
});

describe('a vitrine', () => {
  it('tem mais de 50 coisas, com id único, e nada promete overall, atributo ou forma', () => {
    expect(SHOP.length).toBeGreaterThanOrEqual(50);
    expect(new Set(SHOP.map((item) => item.id)).size).toBe(SHOP.length);
    const allowed = ['morale', 'mind', 'fatigue', 'team', 'fame', 'pressure', 'home', 'rep'];
    for (const item of SHOP) for (const key of [...Object.keys(item.fx), ...Object.keys(item.dud?.fx ?? {})]) expect(allowed).toContain(key);
    // Voz da casa: sem travessão.
    for (const item of SHOP) expect(`${item.text}${item.hint}${item.dud?.line ?? ''}`).not.toMatch(/[—–]/);
  });

  it('mostra até quatro, de tipos diferentes, e muda de um campeonato para o outro', () => {
    const seen = new Set<string>();
    for (let index = 0; index < 60; index += 1) {
      const state = base({ seed: `v${index}` });
      const { ids } = shelfOf(state);
      expect(ids.length).toBeLessThanOrEqual(SHOP_SIZE);
      expect(new Set(ids.map((id) => shopItem(id)!.kind)).size).toBe(ids.length);
      expect(ids.filter((id) => shopItem(id)!.usd > state.money!).length).toBeLessThanOrEqual(1);
      ids.forEach((id) => seen.add(id));
    }
    expect(seen.size).toBeGreaterThan(30);
    const state = base();
    const later = { ...state, calendar: state.calendar!.map((entry, at) => (at === 0 ? { ...entry, status: 'PLAYED' as const } : entry)) };
    expect(shelfOf(later).ids).not.toEqual(shelfOf(state).ids);
  });

  it('as ofertas não trocam ao recarregar nem depois de gastar', () => {
    const open = openShop(base());
    expect(openShop(open)).toBe(open);
    expect(shelfOf(JSON.parse(JSON.stringify(open)))).toEqual(shelfOf(open));
    expect(shelfOf({ ...open, money: 0 })).toEqual(shelfOf(open));
  });

  it('comprar desconta, guarda a coisa e só vale uma vez; sem dinheiro não compra', () => {
    const open = openShop(base());
    const view = shelfViews(open).find((entry) => !entry.missing)!;
    const done = buyThing(open, view.item.id);
    expect(done.state.money).toBe(open.money! - view.item.usd);
    expect(done.state.overall).toBe(open.overall);
    expect(done.state.trained).toEqual(open.trained);
    expect(done.state.form).toBe(open.form);
    expect(buyThing(open, view.item.id)).toEqual(done);
    expect(ownedThings(done.state).map((thing) => thing.id)).toEqual([view.item.id]);
    expect(buyThing(done.state, view.item.id).state).toBe(done.state);
    const poor = { ...open, money: 0 };
    expect(buyThing(poor, view.item.id).state).toBe(poor);
  });

  it('o que é seu não volta, a não ser o que se repete', () => {
    const things = SHOP.filter((item) => item.again === undefined).map((item) => ({ id: item.id, season: 1, at: '1:0' }));
    for (let index = 0; index < 20; index += 1) {
      const state = base({ seed: `r${index}`, seasonNumber: 5, wallet: { things } });
      for (const id of shelfOf(state).ids) expect(shopItem(id)!.again !== undefined || id.startsWith('lembranca:')).toBe(true);
    }
  });

  it('a furada às vezes vem, e save antigo abre sem nada comprado', () => {
    const results = Array.from({ length: 40 }, (_, index) => {
      const state = base({ seed: `f${index}` });
      const at = shelfOf(state).at;
      return buyThing({ ...state, wallet: { shelf: { at, ids: ['mouse-barato'] } } }, 'mouse-barato').state;
    }).map((state) => Boolean(thingsOf(state)[0].bad));
    expect(new Set(results).size).toBe(2);
    expect(thingsOf(base({ wallet: undefined }))).toEqual([]);
  });
});
