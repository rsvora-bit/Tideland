import { cardinal, turn, wrap360 } from './heading';

export interface CompassMark { heading: number; kind: 'target' | 'home' | 'pack' | 'own' }
const COLOR = { target: '#d98f62', home: '#83b9b2', pack: '#e27f72', own: '#f2d48a' } as const;

/** Continuous strip: 130° across, a tick every 5°, numbers every 15°, letters on the eight winds. */
export function drawCompass(canvas: HTMLCanvasElement, heading: number, marks: readonly CompassMark[], cs: boolean): void {
  const w = canvas.clientWidth, h = canvas.clientHeight, r = window.devicePixelRatio || 1, c = canvas.getContext('2d'); if (!w || !h || !c) return;
  const W = Math.round(w * r), H = Math.round(h * r); if (canvas.width !== W || canvas.height !== H) { canvas.width = W; canvas.height = H; }
  const u = h / 4.4, step = w / 130; c.setTransform(r, 0, 0, r, 0, 0); c.clearRect(0, 0, w, h); c.textAlign = 'center'; c.shadowColor = 'rgb(0 0 0 / 85%)'; c.shadowBlur = 4;
  for (let a = Math.ceil((heading - 66) / 5) * 5; a <= heading + 66; a += 5) {
    const v = wrap360(a), x = w / 2 + (a - heading) * step, wind = v % 45 === 0, major = v % 15 === 0;
    c.globalAlpha = major ? 1 : .5; c.fillStyle = '#ebeadd'; c.fillRect(x - .75, u * 1.9, 1.5, major ? u * .7 : u * .4);
    if (wind) { const main = v % 90 === 0; c.font = `${main ? 700 : 600} ${u * (main ? 1.75 : 1.2)}px 'Barlow Condensed', sans-serif`; c.fillStyle = v === 0 ? COLOR.target : '#ebeadd'; c.fillText(cardinal(v, cs), x, u * 1.5); }
    else if (major) { c.font = `500 ${u * .95}px 'Barlow Condensed', sans-serif`; c.fillStyle = '#cfd6ca'; c.fillText(String(v), x, u * 1.4); }
  }
  c.globalAlpha = 1;
  for (const m of marks) {
    // Marks outside the strip wait at its edge, so the player knows which way to turn.
    const d = turn(heading, m.heading), edge = Math.abs(d) > 52; if (edge && m.kind === 'own') continue; const x = w / 2 + Math.max(-52, Math.min(52, d)) * step, y = u * 3.25, k = u * (edge ? .36 : .48); c.globalAlpha = edge ? .75 : 1; c.fillStyle = COLOR[m.kind]; c.beginPath();
    if (m.kind === 'own') { c.moveTo(x, y + k); c.lineTo(x - k * .8, y - k * .7); c.lineTo(x + k * .8, y - k * .7); } else if (m.kind === 'target') { c.moveTo(x, y - k); c.lineTo(x + k, y); c.lineTo(x, y + k); c.lineTo(x - k, y); } else if (m.kind === 'home') c.arc(x, y, k * .85, 0, 7); else c.rect(x - k * .75, y - k * .75, k * 1.5, k * 1.5); c.fill();
  }
  c.globalAlpha = 1; c.fillStyle = '#fff'; c.beginPath(); c.moveTo(w / 2 - u * .38, u * 4.35); c.lineTo(w / 2 + u * .38, u * 4.35); c.lineTo(w / 2, u * 3.85); c.fill();
}
