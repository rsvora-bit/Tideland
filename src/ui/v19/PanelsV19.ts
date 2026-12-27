import { DEFAULT_SETTINGS } from '../../config/balance';
import type { Settings } from '../../core/types';
import { messageText } from './messages';
import { HAMMER_CS, PANEL_COPY, type PanelKey } from './panelCopy';
import { matchesSetting } from './settingsSearch';
import './panels-v19.css';

export interface PanelHost { root: HTMLElement; settings: () => Settings; screen: () => string; format: (name: string, value: number) => string; cycle: (e: HTMLElement, d: number) => void; arrows: (e: HTMLElement, code: string) => void; first: (e: HTMLElement) => HTMLElement | undefined }
const OVERLAYS = ['.hammer-overlay', '.tech-tree-overlay', '.station-ui'];
/** Czech text of the hammer panel, whose markup is English only. Unknown text is returned unchanged. */
export function hammerText(text: string, cs: boolean): string { if (!cs) return text; let out = text; for (const [from, to] of HAMMER_CS) out = typeof to === 'string' ? out.replace(from, to) : out.replace(from, to); return out; }

const KEEP = /^(HUD|FPS|FOV|F\d+|CPU|GPU|Y|X|V-SYNC|RMB|LMB)$/;
/** The game stores labels in capitals; the candidate shows them as sentences and leaves abbreviations alone. */
export function sentence(text: string): string { if (text !== text.toUpperCase()) return text; return text.split(' ').map((w, i) => KEEP.test(w) ? w : i ? w.toLocaleLowerCase('cs') : w.charAt(0) + w.slice(1).toLocaleLowerCase('cs')).join(' ').replaceAll(' & ', ' + '); }

/**
 * Settings, stations, research, maintenance, benchmark, console and tooltips of the v0.19 interface candidate (QA/DEV only).
 * Existing nodes are moved and dressed, never re-created: values, bindings, `data-*` hooks and handlers stay those of the game.
 */
export class PanelsV19 {
  private readonly tip = document.createElement('div'); private tipTimer = 0; private tipFor: HTMLElement | null = null; private row: HTMLElement | null = null; private keep = new Map<HTMLElement, string>(); private readonly top: HTMLElement;
  constructor(private host: PanelHost) {
    this.top = host.root.parentElement!; this.settingsScreen(); this.tip.className = 'v9 v9-tip'; this.tip.setAttribute('role', 'tooltip'); this.tip.id = 'v9-tip'; this.tip.hidden = true; this.top.append(this.tip);
    this.top.addEventListener('pointerover', e => this.hover(e.target as HTMLElement, 420)); this.top.addEventListener('focusin', e => { if ((e.target as HTMLElement).matches(':focus-visible')) this.hover(e.target as HTMLElement, 650); }); for (const n of ['pointerdown', 'dragstart', 'wheel']) this.top.addEventListener(n, () => this.hideTip(), { capture: true, passive: true });
    window.addEventListener('keydown', this.key, true); this.adopt();
    const notes = this.top.querySelector('.notifications'); if (notes) new MutationObserver(l => { for (const r of l) for (const n of r.addedNodes) { const m = (n as HTMLElement).querySelector?.('.notification-message'); if (m) m.textContent = messageText(m.textContent!, this.cs); } }).observe(notes, { childList: true });
    // The game appends these panels at different moments; dress each one when it arrives.
    new MutationObserver(() => this.adopt()).observe(this.top, { childList: true }); new MutationObserver(() => this.adopt()).observe(host.root, { childList: true });
  }
  private get cs(): boolean { return this.host.settings().language === 'cs'; }
  private t(k: PanelKey): string { return PANEL_COPY[k][this.cs ? 1 : 0]; }
  private all(s: string): HTMLElement[] { return [...this.top.querySelectorAll<HTMLElement>(s)]; }
  private adopt(): void {
    for (const s of [...OVERLAYS, '.dev-terminal', '.benchmark-overlay']) for (const e of this.all(s)) { e.classList.add('v9'); if (e.dataset.v9Panel || !OVERLAYS.includes(s)) continue; e.dataset.v9Panel = '1'; e.setAttribute('role', 'dialog'); e.setAttribute('aria-modal', 'true');
      e.addEventListener('focusin', x => { const d = (x.target as HTMLElement).dataset; this.keep.set(e, d.slot ? `[data-container="${d.container}"][data-slot="${d.slot}"]` : d.techId ? `[data-tech-id="${d.techId}"]` : d.techAction ? `[data-tech-action="${d.techAction}"]` : d.hammerAction ? `[data-hammer-action="${d.hammerAction}"]` : d.action ? `[data-action="${d.action}"]` : ''); });
      const render = () => { if (s === '.hammer-overlay') this.hammer(e); if (e.hidden) { this.keep.delete(e); this.hideTip(); return; } const a = document.activeElement; if (a && e.contains(a) || a?.closest('.dev-terminal')) return; if (OVERLAYS.slice(0, OVERLAYS.indexOf(s)).some(o => this.all(o).some(x => !x.hidden))) return; /* research lies above the workbench */ const k = this.keep.get(e); ((k && e.querySelector<HTMLElement>(k)) || this.host.first(e))?.focus({ preventScroll: true }); };
      new MutationObserver(render).observe(e, { childList: true, attributes: true, attributeFilter: ['hidden'] }); render(); }
  }
  private hammer(e: HTMLElement): void { const w = document.createTreeWalker(e, NodeFilter.SHOW_TEXT); for (let n = w.nextNode(); n; n = w.nextNode()) { const v = n.nodeValue!, t = hammerText(v, this.cs); if (t !== v) n.nodeValue = t; } }

  // ---- settings ----
  private settingsScreen(): void {
    const s = this.host.root.querySelector<HTMLElement>('.settings-screen')!, pages = s.querySelector<HTMLElement>('.settings-pages')!; s.classList.add('v9');
    const nav = s.querySelector<HTMLElement>('.settings-sidebar nav')!; nav.setAttribute('role', 'tablist'); nav.setAttribute('aria-orientation', 'vertical');
    const head: Record<string, [string, PanelKey][]> = { gameplay: [['.setting-row:has([data-language])', 'gInterface'], ['.menu-presentation-row', 'gMenu'], ['.setting-buttons', 'gData']], controls: [['.setting-row', 'gMouse']], graphics: [['.quality-row', 'gPreset']], audio: [['.setting-row', 'gVolume']] };
    for (const page of pages.querySelectorAll<HTMLElement>('.settings-page')) { const id = page.dataset.settingsPage!, tab = nav.querySelector<HTMLElement>(`[data-settings-tab="${id}"]`)!; page.id = `v9-page-${id}`; page.setAttribute('role', 'tabpanel'); page.setAttribute('aria-labelledby', `v9-tab-${id}`); tab.id = `v9-tab-${id}`; tab.setAttribute('role', 'tab'); tab.setAttribute('aria-controls', page.id);
      for (const [sel, key] of head[id] ?? []) { const h = document.createElement('div'); h.className = 'settings-subheading'; h.innerHTML = `<span data-p="${key}"></span>`; page.querySelector(sel)!.before(h); }
      // one section per heading, with its own entry under the active category
      const sub = document.createElement('div'); sub.className = 'v9-sub'; sub.dataset.for = id; let group: HTMLElement | null = null, n = 0; for (const child of [...page.children] as HTMLElement[]) { if (child.matches('.settings-page-title')) continue; if (child.matches('.settings-subheading')) { group = document.createElement('section'); group.className = 'v9-group'; group.id = `v9-${id}-${n++}`; child.before(group); const b = document.createElement('button'); b.dataset.v9Group = group.id; const label = child.querySelector('span')!; b.append(label.cloneNode(true)); sub.append(b); } group?.append(child); }
      tab.after(sub); }
    const find = document.createElement('div'); find.className = 'v9-search'; find.setAttribute('role', 'search'); find.innerHTML = '<svg viewBox="0 0 20 20" aria-hidden="true"><circle cx="8.5" cy="8.5" r="5.5"/><path d="m13 13 4.5 4.5"/></svg><input type="text" autocomplete="off" spellcheck="false"><button data-v9-search-clear hidden>×</button>'; nav.before(find); this.field = find.querySelector('input')!; const none = document.createElement('p'); none.className = 'v9-search-none'; none.dataset.p = 'searchNone'; none.setAttribute('role', 'status'); none.hidden = true; pages.prepend(none);
    this.field.addEventListener('input', () => this.search()); find.querySelector('button')!.addEventListener('click', () => { this.clearSearch(); this.field!.focus(); });
    s.querySelector<HTMLElement>('[data-settings-page="controls"] .settings-subheading:has([data-i18n="keybinds"]) small')!.dataset.p = 'rebind';
    const ask = s.querySelector<HTMLElement>('.reset-confirm > span')!; delete ask.dataset.i18n; ask.dataset.p = 'deleteAll';
    const detail = document.createElement('aside'); detail.className = 'v9-detail'; detail.setAttribute('aria-live', 'off'); detail.innerHTML = '<div class="v9-crosshair" hidden><i></i></div><h3></h3><p></p><dl hidden><dt data-p="now"></dt><dd data-d="now"></dd><dt data-p="standard"></dt><dd data-d="std"></dd></dl><button class="btn" data-v9-default data-p="restore" hidden></button>'; pages.after(detail);
    s.addEventListener('pointerover', e => this.describe((e.target as HTMLElement).closest<HTMLElement>('.setting-row,.keybind-row,.save-reset-row'))); s.addEventListener('focusin', e => this.describe((e.target as HTMLElement).closest<HTMLElement>('.setting-row,.keybind-row,.save-reset-row'))); for (const n of ['input', 'change', 'click']) s.addEventListener(n, () => requestAnimationFrame(() => { this.describe(this.row); this.tabs(); }));
    s.addEventListener('click', e => { const t = e.target as HTMLElement; if (t.closest('[data-settings-tab],[data-v9-group]')) this.clearSearch(); const g = t.closest<HTMLElement>('[data-v9-group]')?.dataset.v9Group; if (g) { const x = s.querySelector<HTMLElement>(`#${g}`)!; x.scrollIntoView({ block: 'start', behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'instant' : 'smooth' }); this.mark(g); } if (t.closest('[data-v9-default]')) this.restore(); if (t.closest('[data-settings-tab]')) pages.scrollTop = 0; });
    pages.addEventListener('scroll', () => { const y = pages.getBoundingClientRect().top + 90, end = pages.scrollTop + pages.clientHeight >= pages.scrollHeight - 4, open = [...pages.querySelectorAll<HTMLElement>('.settings-page.active .v9-group')], at = end ? open.at(-1) : open.filter(x => x.getBoundingClientRect().top <= y).at(-1) ?? open[0]; if (at) this.mark(at.id); }, { passive: true });
    new MutationObserver(() => this.tabs()).observe(nav, { attributes: true, attributeFilter: ['class'], subtree: true }); this.tabs();
  }
  private field: HTMLInputElement | null = null;
  /** Shows every matching row of every category at once, working and with its current value, under the headings it belongs to. */
  private search(): void {
    const s = this.host.root.querySelector<HTMLElement>('.settings-screen')!, query = this.field!.value.trim(); s.toggleAttribute('data-searching', !!query); s.querySelector<HTMLElement>('[data-v9-search-clear]')!.hidden = !query; let found = 0, first: HTMLElement | null = null;
    for (const page of s.querySelectorAll<HTMLElement>('.settings-page')) { const section = this.host.root.querySelector(`[data-settings-tab="${page.dataset.settingsPage}"] b`)?.textContent ?? '';
      for (const row of page.querySelectorAll<HTMLElement>('.setting-row,.keybind-row,.save-reset-row,.setting-buttons')) { const group = row.closest('.v9-group')?.querySelector('.settings-subheading span')?.textContent ?? '', label = row.querySelector<HTMLElement>('label,span')?.textContent ?? '', name = row.matches('.quality-row') && row.querySelector('[data-quality]') ? 'quality' : row.querySelector('[data-language]') ? 'language' : this.value(row)?.name ?? null, hit = !query || matchesSetting(query, name, `${section} ${group} ${label}`); row.toggleAttribute('data-miss', !hit); if (hit) { found++; first ??= row; } }
      for (const group of page.querySelectorAll<HTMLElement>('.v9-group,.keybind-group')) group.toggleAttribute('data-miss', !!query && !group.querySelector(':is(.setting-row,.keybind-row,.save-reset-row,.setting-buttons):not([data-miss])')); }
    s.querySelector<HTMLElement>('.v9-search-none')!.hidden = !query || found > 0; if (query) { s.querySelector('.settings-pages')!.scrollTop = 0; if (first) this.describe(first); }
  }
  private clearSearch(): void { if (!this.field?.value) return; this.field.value = ''; this.search(); }
  private mark(id: string): void { this.all('[data-v9-group]').forEach(b => b.toggleAttribute('data-on', b.dataset.v9Group === id)); }
  private tabs(): void { this.all('[data-settings-tab]').forEach(b => { const on = b.classList.contains('active'); if (b.getAttribute('aria-selected') !== String(on)) b.setAttribute('aria-selected', String(on)); b.tabIndex = on ? 0 : -1; const sub = b.nextElementSibling as HTMLElement; if (sub?.classList.contains('v9-sub') && sub.hidden === on) { sub.hidden = !on; if (on) { this.mark((sub.firstElementChild as HTMLElement).dataset.v9Group!); this.describe(this.host.root.querySelector<HTMLElement>(`#v9-page-${b.dataset.settingsTab} .setting-row`)); } } }); }
  /** name, current and default value of a row, or null when the row has no single value */
  private value(row: HTMLElement): { name: keyof Settings; now: string; std: string; same: boolean } | null {
    const now = this.host.settings(), onOff = (v: unknown) => this.t(v ? 'on' : 'off'), range = row.querySelector<HTMLInputElement>('[data-setting]'), tog = row.querySelector<HTMLElement>('[data-toggle]'), sel = row.querySelector<HTMLSelectElement>('select'), eff = row.querySelector<HTMLElement>('[data-effect-quality],[data-shadow-quality]'), style = row.querySelector<HTMLElement>('[data-shader-style]');
    const name = (range?.dataset.setting ?? tog?.dataset.toggle ?? sel?.dataset.graphicsSetting ?? sel?.dataset.settingSelect ?? eff?.dataset.effectQuality ?? (style ? 'shaderStyle' : eff ? 'shadowQuality' : undefined)) as keyof Settings | undefined; if (!name || !(name in DEFAULT_SETTINGS)) return null; const a = now[name], d = DEFAULT_SETTINGS[name], text = (v: unknown) => range ? this.host.format(name, Number(v)) : tog ? onOff(v) : sel ? [...sel.options].find(o => o.value === String(v))?.textContent ?? String(v) : style ? row.querySelector(`[data-shader-style="${String(v)}"] b`)?.textContent ?? String(v) : [...row.querySelectorAll<HTMLElement>('button')].find(b => (b.dataset.value ?? b.dataset.shadowQuality) === v)?.textContent ?? String(v); return { name, now: text(a), std: text(d), same: a === d };
  }
  private describe(row: HTMLElement | null): void {
    if (!row?.isConnected) return; this.row = row; const p = this.host.root.querySelector<HTMLElement>('.v9-detail')!, label = row.querySelector<HTMLElement>('label>span') ?? row.querySelector<HTMLElement>('span>b') ?? row.querySelector<HTMLElement>('span')!, small = row.querySelector<HTMLElement>('label>small,span>small'), v = this.value(row), set = (e: Element, t: string) => { if (e.textContent !== t) e.textContent = t; }; row.closest('.settings-pages')?.querySelectorAll('.on-row').forEach(x => x !== row && x.classList.remove('on-row')); row.classList.add('on-row');
    set(p.querySelector('h3')!, label.textContent ?? ''); set(p.querySelector('p')!, row.matches('.keybind-row') ? this.t('rebindHelp') : small?.textContent ?? ''); p.querySelector('dl')!.hidden = !v; const b = p.querySelector<HTMLElement>('[data-v9-default]')!; b.hidden = !v || v.same; if (v) { set(p.querySelector('[data-d="now"]')!, v.now); set(p.querySelector('[data-d="std"]')!, v.std); }
    const cross = p.querySelector<HTMLElement>('.v9-crosshair')!, s = this.host.settings(); cross.hidden = !v || !String(v.name).startsWith('crosshair'); cross.style.setProperty('--s', String(s.crosshairScale)); cross.style.setProperty('--o', String(s.crosshairOpacity));
  }
  /** Puts one value back by operating the game's own control, so it is applied and saved exactly like a manual change. */
  private restore(): void {
    const row = this.row, v = row && this.value(row); if (!row || !v) return; const d = String(DEFAULT_SETTINGS[v.name]), field = row.querySelector<HTMLInputElement | HTMLSelectElement>('[data-setting],select'); if (field) { field.value = d; field.dispatchEvent(new Event('input', { bubbles: true })); field.dispatchEvent(new Event('change', { bubbles: true })); field.focus(); } else { const b = [...row.querySelectorAll<HTMLElement>('button')].find(x => (x.dataset.value ?? x.dataset.shaderStyle ?? x.dataset.shadowQuality) === d); b?.click(); b?.focus(); }
  }
  sync(): void { if (this.field) { this.field.placeholder = this.t('search'); this.field.setAttribute('aria-label', this.t('search')); this.field.nextElementSibling!.setAttribute('aria-label', this.t('searchClear')); } this.all('[data-p]').forEach(e => { e.textContent = this.t(e.dataset.p as PanelKey); }); this.all('.settings-screen :is(.setting-row > label > span, .save-reset-row > span > b, .keybind-row > span, .v9-sub span, .settings-sidebar-status b, .settings-sidebar-status small)').forEach(e => { const t = sentence(e.textContent ?? ''); if (t !== e.textContent) e.textContent = t; }); this.all('.settings-screen option').forEach(o => { const v = (o as HTMLOptionElement).value as PanelKey; const t = v in PANEL_COPY ? this.t(v) : sentence(o.textContent ?? ''); if (t !== o.textContent) o.textContent = t; }); this.describe(this.row); this.adopt(); }
  /** Called when the settings screen opens. */
  opened(): void { this.clearSearch(); const s = this.host.root.querySelector<HTMLElement>('.settings-screen')!; setTimeout(() => { if (this.host.screen() === 'settings') s.querySelector<HTMLElement>('[data-settings-tab].active')?.focus({ preventScroll: true }); }, 0); this.describe(this.row ?? s.querySelector('.settings-page.active .setting-row')); }

  // ---- keyboard ----
  private key = (e: KeyboardEvent): void => {
    this.hideTip(); const at = document.activeElement as HTMLElement | null; if (at?.closest('.dev-terminal') || this.top.querySelector('.rebinding')) return; const stop = () => { e.preventDefault(); e.stopImmediatePropagation(); };
    if (this.host.root.querySelector('.reset-confirm:not([hidden])')) return; // handled as a dialog by UiV19
    const open = this.all(OVERLAYS.join()).filter(x => !x.hidden && x.getClientRects().length).sort((a, b) => OVERLAYS.findIndex(s => a.matches(s)) - OVERLAYS.findIndex(s => b.matches(s)))[0];
    if (open) { if (e.code === 'Tab') { stop(); this.host.cycle(open, e.shiftKey ? -1 : 1); } else if (e.code.startsWith('Arrow')) { const on = document.activeElement; /* The research tree knows its own neighbours. */ if (open.matches('.tech-tree-overlay[data-view="tree"]') && (on === open || on?.closest('.tt-world') || e.code === 'ArrowLeft' && on?.closest('.tt-detail'))) return; stop(); this.host.arrows(open, e.code); } return; }
    // Benchmark chooser and results: Escape leaves, Tab and arrows stay inside (a running benchmark has no buttons and keeps its own keys)
    const bench = this.top.querySelector<HTMLElement>('.benchmark-overlay:not([hidden]):has(.benchmark-card)');
    if (bench?.getClientRects().length) { if (e.code === 'Escape') { stop(); bench.querySelector<HTMLElement>('[data-action="benchmarkModeCancel"],[data-action="benchmarkClose"]')?.click(); this.host.root.querySelector<HTMLElement>('.menu-screen [data-action="benchmark"]')?.focus(); } else if (e.code === 'Tab') { stop(); this.host.cycle(bench, e.shiftKey ? -1 : 1); } else if (e.code.startsWith('Arrow') && !at?.matches('input')) { stop(); this.host.arrows(bench, e.code); } return; }
    if (this.host.screen() !== 'settings') return; const s = this.host.root.querySelector<HTMLElement>('.settings-screen')!;
    if (e.code === 'KeyF' && (e.ctrlKey || e.metaKey) || e.key === '/' && !at?.matches('input')) { stop(); this.field?.focus(); this.field?.select(); return; }
    if (e.code === 'Escape' && this.field?.value) { stop(); this.clearSearch(); this.field.focus(); return; }
    if (e.code === 'Tab') { stop(); this.host.cycle(s, e.shiftKey ? -1 : 1); return; }
    if (at?.matches('[data-settings-tab]') && /^Arrow(Up|Down)|^(Home|End)$/.test(e.code)) { stop(); const t = [...s.querySelectorAll<HTMLElement>('[data-settings-tab]')], i = t.indexOf(at), n = e.code === 'Home' ? 0 : e.code === 'End' ? t.length - 1 : (i + (e.code === 'ArrowDown' ? 1 : -1) + t.length) % t.length; t[n]!.click(); t[n]!.focus(); }
  };

  // ---- tooltips: same text as before (title), readable and also shown for keyboard focus ----
  private hover(target: HTMLElement, wait: number): void {
    const e = target.closest?.<HTMLElement>('[title],[data-v9-title]'); if (!e) { if (!target.closest?.('.v9-tip')) this.hideTip(); return; } if (e.title) { e.dataset.v9Title = e.title; if (!e.textContent?.trim() && !e.getAttribute('aria-label')) e.setAttribute('aria-label', e.title); e.removeAttribute('title'); }
    if (e === this.tipFor) return; if (this.tipFor && !this.tipFor.isConnected && this.tipFor.dataset.v9Title === e.dataset.v9Title) { this.tipFor = e; return; } // panel re-rendered under the pointer
    this.hideTip(); this.tipFor = e; this.tipTimer = window.setTimeout(() => { const e = this.tipFor!; if (!e.isConnected || !e.dataset.v9Title) return; this.tip.textContent = e.dataset.v9Title; this.tip.hidden = false; const r = e.getBoundingClientRect(), b = this.tip.getBoundingClientRect(), above = r.top - b.height - 10; this.tip.style.left = `${Math.max(8, Math.min(innerWidth - b.width - 8, r.left + r.width / 2 - b.width / 2))}px`; this.tip.style.top = `${above > 8 ? above : Math.min(innerHeight - b.height - 8, r.bottom + 10)}px`; }, wait);
  }
  private hideTip(): void { window.clearTimeout(this.tipTimer); this.tipFor = null; this.tip.hidden = true; }
}
