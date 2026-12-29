import { LoadingVeil } from './LoadingVeil';
import type { GameState, HUDData, ItemId, SaveSlotSummary, Screen, Settings, UIActions, Vec3 } from '../../core/types';
import { worldArtIcon } from '../../items/iconSet';
import { ITEMS } from '../../items/definitions';
import { activeLostPacks } from '../../survival/death';
import { keyLabel } from '../i18n';
import { drawCompass, type CompassMark } from './compass';
import { SECOND_CROUCH, secondCrouch } from '../../input/Input';
import { biomeText, CONTROLS, COPY, TIPS, type CopyKey } from './copy';
import { bearing, follow, wrap360 } from './heading';
import { MapView, type MapFrame, type MapSource } from './MapView';
import { PanelsV19 } from './PanelsV19';
import './ui-v19.css';

/** What UI.ts lends to the candidate. The candidate never owns game state; every command goes through the existing actions. */
export interface UiHost { root: HTMLElement; actions: UIActions; settings: () => Settings; state: () => GameState | null; hud: () => HUDData | null; saves: () => SaveSlotSummary[]; savesLocked: () => boolean; screen: () => Screen; refresh: () => void; format: (name: string, value: number) => string }
export interface UiGameHooks { canvas: HTMLCanvasElement; heading: () => number | null; openMap: () => void; openInventory: () => void; active: () => boolean; live: () => boolean; toolsOpen: () => boolean }
export interface MapHost { attachCandidate: (make: (source: MapSource) => MapView) => void }

const base = import.meta.env.DEV ? '/assets-qa/env-art/' : `${import.meta.env.BASE_URL}assets/world-art/`;
const mark = '<svg class="mark" viewBox="0 0 32 32" aria-hidden="true"><path d="M3 21c4-4 8-4 13 0s9 4 13 0M3 27c4-4 8-4 13 0s9 4 13 0M8 16 16 4l8 12"/></svg>';
const arrow = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="m8 4 8 8-8 8"/></svg>';
const PHASES = [['engine', 0, 14], ['terrain', 14, 23], ['world', 23, 81], ['physics', 81, 83], ['systems', 83, 90], ['gpu', 90, 100]] as const;
const DIALOGS = ['.v9-leave', '.new-game-confirm', '.delete-slot-confirm', '.save-browser', '.history-panel', '.help-panel', '.reset-confirm'];

/**
 * v0.19 interface. It re-dresses the existing screens: hook classes, `data-action` values,
 * translations and render functions of UI.ts stay the single source of behaviour, so saves and gameplay are untouched.
 */
export class UiV19 {
  private map: MapView | null = null; private shown = 0; private drawn = NaN; private marksKey = ''; private lastFrame = 0; private opener: HTMLElement | null = null; private lockTimer = 0; private degrees = '';
  private leave: HTMLElement; private strip: HTMLCanvasElement; private hint: HTMLElement; private panels: PanelsV19; private veil!: LoadingVeil;
  constructor(private host: UiHost, private game: UiGameHooks) {
    const r = host.root; document.documentElement.classList.add('v19'); r.parentElement!.classList.add('v19');
    for (const s of ['.menu-screen', '.game-screen', '.inventory-screen', '.pause-screen', '.dead-screen', '.loading-screen', '.save-browser', '.new-game-confirm', '.delete-slot-confirm', '.notifications', '.history-panel', '.help-panel']) this.q(s).classList.add('v9');
    r.parentElement!.querySelector('.station-ui')?.classList.add('v9');
    for (const id of Object.keys(ITEMS) as ItemId[]) (ITEMS[id] as { icon: string }).icon = `${base}${worldArtIcon(id)}`;
    r.style.setProperty('--art-coast', `url("${new URL(`${base}ui-v19/coast.webp`, location.href)}")`); r.style.setProperty('--art-forest', `url("${new URL(`${base}ui-v19/forest.webp`, location.href)}")`); r.style.setProperty('--art-survivor', `url("${new URL(`${base}ui-v19/survivor.webp`, location.href)}")`);
    this.menu(); this.veil = new LoadingVeil(r, file => new URL(`${base}ui-v19/${file}`, location.href).toString(), () => matchMedia('(prefers-reduced-motion: reduce)').matches || !host.settings().menuMotion); this.pause(); this.inventory(); this.loadingScreen();
    this.q('.help-panel').innerHTML = '<div class="section-heading"><h2 data-t="controls"></h2><button class="close-button" data-action="help" data-l="close">×</button></div><dl data-o="controls"></dl><div class="field-guide-tip" data-t="controlsTip"></div>'; this.q('.history-panel .close-button').dataset.l = 'close';
    const dead = this.q('.dead-screen'); dead.querySelector('.eyebrow')!.remove(); dead.querySelector<HTMLElement>('h2')!.dataset.t = 'deadTitle'; dead.querySelector<HTMLElement>('p')!.dataset.t = 'deadText'; dead.querySelector<HTMLElement>('.text-button')!.dataset.t = 'leave';
    this.leave = document.createElement('div'); this.leave.className = 'confirm-overlay v9 v9-leave'; this.leave.hidden = true; this.leave.setAttribute('role', 'dialog'); this.leave.setAttribute('aria-modal', 'true');
    this.leave.innerHTML = '<div class="confirm-card"><button class="confirm-close" data-v9="stay" data-l="close">×</button><h2 data-t="leaveTitle"></h2><p></p><div><button class="primary-button" data-action="menu"></button><button data-v9="stay" data-t="stay"></button></div></div>'; r.append(this.leave);
    for (const s of ['.new-game-confirm', '.delete-slot-confirm', '.save-browser']) { const e = this.q(s); e.setAttribute('role', 'dialog'); e.setAttribute('aria-modal', 'true'); }
    const wrap = this.q('.compass-wrap'); this.strip = document.createElement('canvas'); this.strip.className = 'v9-compass'; this.strip.setAttribute('aria-hidden', 'true'); const read = document.createElement('p'); read.className = 'v9-heading'; read.innerHTML = '<b></b><span></span>'; wrap.append(this.strip, read);
    this.hint = document.createElement('p'); this.hint.className = 'v9-lock'; this.hint.hidden = true; this.hint.dataset.t = 'lock'; this.q('.game-screen').append(this.hint);
    r.addEventListener('click', this.click); r.parentElement!.addEventListener('click', this.mapClick); window.addEventListener('keydown', this.key, true);
    document.addEventListener('pointerlockchange', this.lockChanged); new MutationObserver(this.dialogs).observe(r, { attributes: true, attributeFilter: ['hidden'], subtree: true });
    // Slots and recipes are re-rendered on every change; put the keyboard focus back on the same slot, recipe or action.
    const inv = this.q('.inventory-screen'); let keep = ''; inv.addEventListener('focusin', e => { const d = (e.target as HTMLElement).dataset; keep = d.slot ? `[data-slot="${d.slot}"]` : d.recipe ? `[data-recipe="${d.recipe}"]` : d.action ? `[data-action="${d.action}"]` : ''; });
    new MutationObserver(() => { if (keep && host.screen() === 'inventory' && (!document.activeElement || document.activeElement === document.body)) inv.querySelector<HTMLElement>(keep)?.focus({ preventScroll: true }); }).observe(inv, { childList: true, subtree: true });
    const rc = this.q('.reset-confirm'); rc.setAttribute('role', 'alertdialog'); rc.setAttribute('aria-modal', 'true');
    this.panels = new PanelsV19({ root: r, settings: host.settings, screen: host.screen, format: host.format, cycle: (e, d) => this.cycle(e, d), arrows: (e, c) => this.arrows(e, c), first: e => this.focusables(e).find(x => !x.matches('.station-header button,[data-tech-action="close"],[data-hammer-action="close"]')) ?? this.focusables(e)[0] });
    host.refresh(); this.sync(); requestAnimationFrame(this.frame);
  }
  private q<T extends HTMLElement = HTMLElement>(s: string): T { return this.host.root.querySelector<T>(s)!; }
  private get cs(): boolean { return this.host.settings().language === 'cs'; }
  private t(k: CopyKey): string { return COPY[k][this.cs ? 1 : 0]; }
  private when(at?: number): string { if (!at) return ''; const m = Math.round((at - Date.now()) / 60000), f = new Intl.RelativeTimeFormat(this.cs ? 'cs' : 'en', { numeric: 'auto' }); return m > -1 ? this.cs ? 'před chvílí' : 'just now' : m > -60 ? f.format(m, 'minute') : m > -1440 ? f.format(Math.round(m / 60), 'hour') : f.format(Math.round(m / 1440), 'day'); }

  // ---- markup (hook classes and data-action values are the ones UI.ts already uses) ----
  private menu(): void {
    const m = this.q('.menu-screen'), seed = this.q('.seed-control'), meta = [...m.querySelectorAll('.menu-footer>span:first-child')].map(e => e.textContent!.split('•').slice(0, 2).join(', '))[0] ?? '';
    const link = (cls: string, action: string, i18n: string, small: string, sub = false) => `<button class="${cls}${sub ? ' sec' : ''}" data-action="${action}"><strong ${i18n}></strong>${small}</button>`;
    m.innerHTML = `<div class="shade"></div><main class="in"><div class="brand">${mark}<h1>Tideland</h1></div><p class="sub" data-t="tagline"></p>
      <button class="cont continue-game" data-action="continue"><b data-i18n="continue"></b><span data-o="continue"></span><small class="continue-meta" hidden></small>${arrow}</button>
      <nav class="ml">${link('new-game', 'new', 'data-i18n="newGame"', '<small data-t="slotAndSeed"></small>')}${link('load-game', 'load', 'data-i18n="load"', '<small class="save-count" hidden></small><small data-o="slots"></small>')}${link('development-island-entry', 'developmentIsland', 'data-i18n="developmentIsland"', '<small data-t="devIsland"></small>')}${link('', 'settings', 'data-i18n="settings"', '')}${link('', 'help', 'data-i18n="controls"', '', true)}${link('', 'history', 'data-i18n="history"', '', true)}${link('', 'benchmark', 'data-benchmark-menu-title', '<small data-benchmark-menu-meta hidden></small>', true)}</nav>
      <footer class="ft menu-footer"><span>${meta}</span><span data-t="localSaves"></span><span class="save-footer-status" hidden></span></footer></main><aside class="world" data-o="world"></aside>`;
    seed.innerHTML = '<label for="world-seed" data-t="seed"></label><input id="world-seed" type="text" maxlength="24" autocomplete="off" spellcheck="false"><span data-t="seedHint"></span>'; this.q('.save-browser header').after(seed);
  }
  private pause(): void {
    const b = (a: string, k: string, small = '') => `<button data-${a}><strong ${k}></strong>${small}</button>`;
    this.q('.pause-screen').innerHTML = `<main class="in"><h1 data-t="paused"></h1><p class="st"><i></i><span data-o="saved"></span></p><button class="cont" data-action="resume"><b data-t="resume"></b><span data-t="orEsc"></span>${arrow}</button>
      <nav class="ml pause-nav">${b('action="save"', 'data-i18n="saveWorld"')}${b('action="manageSaves"', 'data-i18n="manageSaves"', '<small data-o="slots"></small>')}${b('action="settings"', 'data-i18n="settings"')}${b('action="help"', 'data-i18n="controls"')}${b('v9="leave"', 'data-t="leave"')}</nav></main><aside class="card side" data-o="side"></aside>`;
  }
  private inventory(): void {
    const s = this.q('.inventory-screen'), eq = this.q('.equipment-readout'), fig = this.q('.survivor-figure'), vit = this.q('.survivor-vitals');
    const bp = this.q('.inventory-backpack'), belt = this.q('.inventory-belt'), det = this.q('.item-detail'), tabs = this.q('.craft-tabs'), grid = this.q('.recipe-grid'), near = this.q('.station-switch'), find = this.q('.recipe-search'), bagBox = this.q('.field-pack'), rd = this.q('.recipe-detail'), cq = this.q('.craft-queue'), use = this.q('.slot-usage'), info = this.q('.inventory-world-info');
    s.innerHTML = `<header class="hd">${mark}<nav class="tabs"><button class="on" aria-current="page"><span data-t="inventory"></span><kbd data-key="inventory"></kbd></button><button data-v9="openMap"><span data-t="map"></span><kbd data-key="map"></kbd></button></nav><button class="close" data-action="resume"><span data-t="close"></span><kbd>Esc</kbd><i aria-hidden="true">×</i></button></header>
      <div class="cols"><section class="pn p-eq"><header><h2 data-t="equipment"></h2></header></section><section class="pn p-bp"><header><h2 data-t="backpack"></h2></header></section><section class="pn p-cr"><header><h2 data-t="crafting"></h2></header></section></div>`;
    const [a, b, c] = [...s.querySelectorAll<HTMLElement>('.pn')] as [HTMLElement, HTMLElement, HTMLElement]; const figure = document.createElement('div'); figure.className = 'figure'; figure.append(fig, eq); a.append(figure, vit); b.prepend(det); const tidy = document.createElement('button'); tidy.className = 'tidy'; tidy.dataset.action = 'sortPack'; tidy.innerHTML = '<span data-t="sortPack"></span>'; b.querySelector('header')!.append(use, tidy); b.append(bp, bagBox); const h = document.createElement('header'); h.className = 'belt-head'; h.innerHTML = '<h2 data-t="belt"></h2><span data-t="beltKeys"></span>'; const hint = document.createElement('p'); hint.className = 'hint'; hint.innerHTML = '<span data-t="hintDrag"></span><span data-t="hintShift"></span><span data-t="hintRight"></span>'; info.hidden = true; b.append(h, belt, hint, info); const list = document.createElement('div'); list.className = 'craft-list'; list.append(grid, rd, cq); const body = document.createElement('div'); body.className = 'craft-body'; body.append(tabs, list); c.querySelector('header')!.append(find); c.append(near, body);
  }
  private loadingScreen(): void {
    const s = this.q('.loading-screen'), v = s.querySelector('.loading-top small')?.textContent ?? ''; const tip = TIPS[Math.floor(Math.random() * TIPS.length)]!;
    s.innerHTML = `<div class="shade"></div><header class="top">${mark}<b>Tideland</b><small>${v.replace(' · ', ', ')}</small></header><div class="low"><div class="now"><h1 class="loading-status"></h1><p class="loading-detail"></p></div><p class="pct"><span class="loading-percent"></span></p>
      <div class="loading-bar" role="progressbar" aria-valuemin="0" aria-valuemax="100" aria-valuenow="0"><i class="loading-bar-fill" hidden></i>${PHASES.map(([k]) => `<div data-load-phase="${k}"><span></span><b hidden></b></div>`).join('')}</div><p class="tip"><span><b data-t="tip"></b> <span data-tip="${TIPS.indexOf(tip)}"></span></span><span data-t="firstLoad"></span></p><span class="loading-phase" hidden></span></div>`;
  }
  /** The same picture from the first paint until the live world shows through. */
  setLoading(loading: boolean): void { this.busy = loading; this.picture(); }
  private get beside(): boolean { return this.host.root.classList.contains('preparing'); }
  private busy = false;
  /** Loading always has a picture; the menu has one unless the player chose a view of the live island. */
  private picture(): void {
    const s = this.host.settings(), kind = s.menuBackdrop === 'forest' ? 'forest' as const : 'coast' as const, menu = this.host.screen() === 'menu' || (this.host.screen() === 'settings' && !this.game.active());
    this.veil.show(this.busy ? kind : menu && !this.game.live() && !this.host.root.classList.contains('benchmark-running') && (s.menuBackdrop === 'coast' || s.menuBackdrop === 'forest') ? kind : null, this.busy && !this.beside);
  }
  get menuPicture(): boolean { return this.veil.opaque; }
  refreshPicture(): void { this.picture(); }
  get veilCovers(): boolean { return this.veil.covers; }
  loading(value: number): void { for (const [k, a, b] of PHASES) this.q(`[data-load-phase="${k}"]`)?.style.setProperty('--p', `${Math.max(0, Math.min(1, (value - a) / (b - a))) * 100}%`); }

  /** Language, saves and key labels. Called by UI.ts after setSettings and setSaveSlots. */
  sync(): void {
    const r = this.host.root, cs = this.cs, s = this.host.settings(), saves = this.host.saves(), used = saves.filter(x => x.exists), last = [...used].sort((a, b) => (b.savedAt ?? 0) - (a.savedAt ?? 0))[0], out = (k: string, h: string) => r.querySelectorAll<HTMLElement>(`[data-o="${k}"]`).forEach(e => { e.innerHTML = h; });
    r.querySelectorAll<HTMLElement>('[data-t]').forEach(e => { e.textContent = this.t(e.dataset.t as CopyKey); }); r.querySelectorAll<HTMLElement>('[data-l]').forEach(e => e.setAttribute('aria-label', this.t(e.dataset.l as CopyKey))); r.querySelectorAll<HTMLElement>('[data-tip]').forEach(e => { e.textContent = TIPS[Number(e.dataset.tip)]![cs ? 1 : 0]; });
    r.parentElement!.querySelectorAll<HTMLElement>('[data-key]').forEach(e => { e.textContent = keyLabel(s.keybinds[e.dataset.key as keyof Settings['keybinds']]); });
    this.q('.menu-screen').dataset.backdrop = s.menuBackdrop; this.q('.menu-screen').classList.toggle('no-saves', !last);
    out('controls', CONTROLS.map(([k, en, czech]) => `<dt>${k.split(' ').concat(k === '{crouch}' && secondCrouch(s.keybinds) ? keyLabel(SECOND_CROUCH) : []).map(x => `<kbd>${x.startsWith('{') ? keyLabel(s.keybinds[x.slice(1, -1) as keyof Settings['keybinds']]) : x}</kbd>`).join(' ')}</dt><dd>${cs ? czech : en}</dd>`).join(''));
    out('slots', cs ? `${used.length} z 5 pozic` : `${used.length} of 5 slots`); out('continue', last ? `${cs ? 'Svět' : 'World'} ${last.slot}, ${cs ? 'uloženo' : 'saved'} ${this.when(last.savedAt)}` : '');
    const min = Math.floor((last?.elapsed ?? 0) / 60), world = this.q('.menu-screen .world'); world.hidden = !last; out('world', last ? `<h3>${cs ? 'Svět' : 'World'} ${last.slot}</h3><p>${cs ? 'Odehráno' : 'Played'} ${min < 60 ? `${min} min` : `${Math.floor(min / 60)} h ${min % 60} min`}<br>${cs ? 'Stavební díly' : 'Building parts'}: ${last.structures ?? 0}<br>Seed ${last.seed}</p>` : '');
    this.map?.setLanguage(cs); this.side(); this.panels.sync(); this.picture();
  }
  private side(): void {
    const s = this.host.state(), h = this.host.hud(), k = this.host.settings().keybinds, cs = this.cs; if (!s || !h) return; const w = s.progression?.weather.kind ?? 'clear', hour = h.timeOfDay, clock = `${Math.floor(hour)}:${String(Math.floor(hour % 1 * 60)).padStart(2, '0')}`, row = (a: CopyKey, v: string | number) => `<dt>${this.t(a)}</dt><dd>${v}</dd>`, key = (c: string, n: CopyKey) => `<kbd>${c}</kbd><span>${this.t(n)}</span>`, last = Math.max(0, ...this.host.saves().map(x => x.savedAt ?? 0));
    this.q('[data-o="side"]').innerHTML = `<h2>${this.t('time')} ${clock}</h2><dl>${row('place', biomeText(h.biome, cs))}${row('weather', this.t(w === 'clear' ? 'clearSky' : w).toLowerCase())}${row('health', Math.ceil(h.stats.health))}${row('water', Math.ceil(h.stats.thirst))}${row('food', Math.ceil(h.stats.hunger))}</dl><div class="keys">${key(keyLabel(k.inventory), 'kInventory')}${key(keyLabel(k.map), 'kMap')}${key(keyLabel(k.interact), 'kUse')}${key(keyLabel(k.sprint), 'kSprint')}${key(keyLabel(k.crouch), 'kCrouch')}${key('1–6', 'kBelt')}</div>`;
    this.q('[data-o="saved"]').textContent = this.host.savesLocked() ? cs ? 'Hra stojí. Tahle relace se neukládá.' : 'The game is stopped. This session is not saved.' : last ? cs ? `Hra stojí. Poslední uložení ${this.when(last)}.` : `The game is stopped. Last save ${this.when(last)}.` : cs ? 'Hra stojí.' : 'The game is stopped.';
  }

  // ---- map ----
  attachMap(map: MapHost): void { map.attachCandidate(source => { this.map = new MapView(source, mark, () => { const p = this.host.state()?.progression; return p?.stations.find(x => x.id === p.spawnId)?.position; }, { read: () => this.host.state()?.progression?.mapMarkers ?? [], write: list => { const p = this.host.state()?.progression; if (p) p.mapMarkers = list; } }); this.map.setLanguage(this.cs); return this.map; }); this.host.root.parentElement!.querySelector('.station-ui')?.classList.add('v9'); this.sync(); }

  // ---- screens, focus and pointer lock ----
  screenChanged(screen: Screen, previous: Screen): void {
    window.clearTimeout(this.lockTimer); this.hint.hidden = true; this.leave.hidden = true; this.picture();
    if (screen === 'pause') { this.side(); if (previous !== 'settings') this.opener = null; }
    // GameApp focuses the canvas in the same task; run after it.
    if (screen === 'pause' || screen === 'menu') setTimeout(() => { if (this.host.screen() === screen && !this.dialog() && !this.game.toolsOpen()) this.focusables(this.q(`.${screen}-screen`))[0]?.focus({ preventScroll: true }); }, 0);
    if (screen === 'settings') this.panels.opened();
    if (screen === 'playing') this.lockTimer = window.setTimeout(() => { void this.relock(); }, 60);
  }
  private wantsLock(): boolean { return this.host.screen() === 'playing' && this.game.active() && !this.game.toolsOpen() && !document.pointerLockElement; }
  /** Screens close without a lock request today, so the player had to guess that a click is needed. Ask once; show a hint if the browser refuses (Esc cool-down). */
  private async relock(): Promise<void> { if (!this.wantsLock()) return; try { await this.game.canvas.requestPointerLock(); } catch { /* the hint below covers a refusal */ } this.lockTimer = window.setTimeout(() => { this.hint.hidden = !this.wantsLock(); }, 200); }
  private lockChanged = (): void => { if (document.pointerLockElement) this.hint.hidden = true; };
  private dialog(): HTMLElement | null { for (const s of DIALOGS) { const e = this.host.root.querySelector<HTMLElement>(s); if (e && !e.hidden) return e; } return null; }
  private focusables(e: HTMLElement): HTMLElement[] { return [...e.querySelectorAll<HTMLElement>('button,input,select,summary,a[href]')].filter(x => !(x as HTMLButtonElement).disabled && x.tabIndex >= 0 && x.getClientRects().length > 0); }
  private dialogs = (list: MutationRecord[]): void => {
    for (const m of list) { const e = m.target as HTMLElement; if (!DIALOGS.some(s => e.matches(s))) continue;
      if (!e.hidden) { if (!e.contains(document.activeElement)) { const a = document.activeElement as HTMLElement | null; if (a?.matches('button')) this.opener ??= a; const f = this.focusables(e); (f.find(x => x.matches('.danger-button~button:not(.danger-button),.primary-button,.save-slot-primary')) ?? f[0])?.focus({ preventScroll: true }); } }
      else if (!this.dialog() && this.opener?.isConnected) { this.opener.focus({ preventScroll: true }); this.opener = null; } }
  };
  private click = (event: MouseEvent): void => {
    const a = (event.target as HTMLElement).closest<HTMLElement>('[data-v9]')?.dataset.v9;
    if (a === 'leave') { this.leave.querySelector('p')!.textContent = this.t(this.host.savesLocked() ? 'leaveUnsaved' : 'leaveSaved'); this.leave.querySelector('.primary-button')!.textContent = this.t(this.host.savesLocked() ? 'leaveYesUnsaved' : 'leaveYes'); this.leave.hidden = false; }
    if (a === 'stay') this.leave.hidden = true; if (a === 'openMap') this.game.openMap();
  };
  private mapClick = (event: MouseEvent): void => { if ((event.target as HTMLElement).closest('[data-v9="openInventory"]')) this.game.openInventory(); };
  private key = (e: KeyboardEvent): void => {
    if (e.repeat && e.code === 'Escape' || this.game.toolsOpen()) return; const stop = () => { e.preventDefault(); e.stopImmediatePropagation(); }, screen = this.host.screen(), k = this.host.settings().keybinds, at = document.activeElement as HTMLElement | null, typing = !!at?.matches('input,select,textarea') || !!at?.closest('.dev-terminal'), dlg = this.dialog();
    if (at?.closest('.dev-terminal') || document.querySelector('.benchmark-overlay')) return;
    if (dlg) {
      if (e.code === 'Escape') { stop(); const close = dlg.querySelector<HTMLElement>('[data-v9="stay"],[data-action="cancelNew"],[data-action="deleteSlotCancel"],[data-action="saveBrowserClose"],[data-action="resetCancel"],.close-button'); close?.click(); }
      else if (e.code === 'Tab') { stop(); this.cycle(dlg, e.shiftKey ? -1 : 1); } return;
    }
    if (screen === 'inventory') {
      if (e.code === 'Escape' || e.code === k.inventory) { if (!typing || e.code === 'Escape') { stop(); this.host.actions.resume(); } return; }
      if (e.code === k.map && !typing) { stop(); this.game.openMap(); return; }
      if (e.code.startsWith('Arrow') && !typing) { stop(); this.arrows(this.q('.inventory-screen'), e.code); } return;
    }
    if (screen === 'station' && this.map && !this.host.root.parentElement!.querySelector<HTMLElement>('.map-v19')?.hidden) {
      // A marker's name is being typed: letters must not reach the game, Escape and Enter only end the edit.
      const form = this.map.form; if (form) { if (e.code === 'Escape' || typing && e.key === 'Enter' && !e.isComposing) { stop(); this.map.closeEditor(); return; } if (e.code === 'Tab') { stop(); this.cycle(form, e.shiftKey ? -1 : 1); return; } if (typing) { e.stopImmediatePropagation(); return; } }
      if (e.code === k.map && at?.matches('button')) { stop(); this.host.root.parentElement!.querySelector<HTMLElement>('.map-v19 [data-map="close"]')?.click(); } else if (e.code === k.inventory) { stop(); this.game.openInventory(); } return;
    }
    if (screen === 'menu' || screen === 'pause') { const s = this.q(`.${screen}-screen`); if (e.code === 'Tab') { stop(); this.cycle(s, e.shiftKey ? -1 : 1); } else if (e.code === 'ArrowDown' || e.code === 'ArrowUp') { stop(); this.cycle(s, e.code === 'ArrowUp' ? -1 : 1); } }
  };
  private cycle(e: HTMLElement, d: number): void { const f = this.focusables(e), i = f.indexOf(document.activeElement as HTMLElement); f[i < 0 ? (d > 0 ? 0 : f.length - 1) : (i + d + f.length) % f.length]?.focus(); }
  /** Spatial focus between slots, recipes and buttons. */
  private arrows(e: HTMLElement, code: string): void {
    const f = this.focusables(e), at = document.activeElement as HTMLElement, v = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] }[code]!; if (!f.includes(at)) { (e.querySelector<HTMLElement>('.item-slot') ?? f[0])?.focus(); return; }
    const c = (x: HTMLElement) => { const q = x.getBoundingClientRect(); return [q.left + q.width / 2, q.top + q.height / 2] as const; }, [ax, ay] = c(at); let best: HTMLElement | null = null, score = Infinity;
    for (const x of f) { if (x === at) continue; const [bx, by] = c(x), along = (bx - ax) * v[0]! + (by - ay) * v[1]!, across = Math.abs((bx - ax) * v[1]!) + Math.abs((by - ay) * v[0]!); if (along < 4) continue; const s = along + across * 2.4; if (s < score) { score = s; best = x; } } best?.focus({ preventScroll: false });
  }

  // ---- compass: reads the live view direction every frame, not the 10 Hz HUD snapshot ----
  private frame = (now: number): void => {
    requestAnimationFrame(this.frame); const dt = Math.min(.1, (now - this.lastFrame) / 1000); this.lastFrame = now; if (this.host.screen() !== 'playing' || !this.host.settings().showCompass) return;
    const h = this.game.heading(), s = this.host.state(); if (h === null || !s) return; this.shown = Math.abs(this.shown) > 1e4 ? wrap360(h) : follow(this.shown, h, dt);
    const p = s.player.position, g = s.progression, marks: CompassMark[] = [], home = g?.stations.find(x => x.id === g.spawnId), add = (kind: CompassMark['kind'], q: { x: number; z: number }) => { if (Math.hypot(q.x - p.x, q.z - p.z) > 3) marks.push({ kind, heading: bearing(p, q) }); };
    if (home) add('home', home.position); for (const b of activeLostPacks(s)) add('pack', b.position as Vec3); if (g?.waypoint) add('target', g.waypoint);
    // The three nearest own markers; the strip has no room for all of them.
    if (g?.mapMarkers?.length) { const far = (m: { x: number; z: number }) => Math.hypot(m.x - p.x, m.z - p.z); for (const m of [...g.mapMarkers].sort((a, b) => far(a) - far(b)).slice(0, 3)) add('own', m); }
    const key = marks.map(m => m.kind + m.heading.toFixed(1)).join() + this.cs + this.strip.clientWidth; if (Math.abs(this.shown - this.drawn) < .01 && key === this.marksKey) return; this.drawn = this.shown; this.marksKey = key; drawCompass(this.strip, this.shown, marks, this.cs);
    const deg = `${String(Math.round(wrap360(this.shown)) % 360).padStart(3, '0')}°`; if (deg !== this.degrees) { this.degrees = deg; this.q('.v9-heading b').textContent = deg; }
  };
  hud(h: HUDData): void { const e = this.q('.v9-heading span'), t = biomeText(h.biome, this.cs); if (e.textContent !== t) e.textContent = t; }
  /** Read-only state for browser checks. */
  inspect(): { heading: number; hint: boolean; dialog: string | null; focus: string; map: boolean } { const a = document.activeElement; return { heading: wrap360(this.shown), hint: !this.hint.hidden, dialog: this.dialog()?.className ?? null, focus: a ? `${a.tagName}.${a.className}` : '', map: !!this.map }; }
}
export type { MapFrame };
