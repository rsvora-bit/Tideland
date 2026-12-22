import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { AudioMixer } from '../../../src/audio/AudioMixer';
import type { Settings } from '../../../src/core/types';

const settings = { masterVolume: 0.8, effectsVolume: 0.7, musicVolume: 0.5, ambientVolume: 0.6 } as Settings;

class FakeParam {
  value: number;
  calls: { kind: 'value' | 'target'; value: number; tau?: number }[] = [];
  constructor(v = 0) { this.value = v; }
  setValueAtTime(v: number) { this.value = v; this.calls.push({ kind: 'value', value: v }); return this; }
  setTargetAtTime(v: number, _t: number, tau: number) { this.value = v; this.calls.push({ kind: 'target', value: v, tau }); return this; }
}
class FakeNode {
  connect(n: FakeNode) { return n; }
  disconnect() {}
}
class FakeGain extends FakeNode { gain = new FakeParam(1); }
class FakeFilter extends FakeNode { type = 'lowpass'; frequency = new FakeParam(350); Q = new FakeParam(1); }
class FakePanner extends FakeNode {
  panningModel = 'equalpower'; distanceModel = 'inverse'; refDistance = 1; maxDistance = 10000; rolloffFactor = 1;
  positionX = new FakeParam(); positionY = new FakeParam(); positionZ = new FakeParam();
}
class FakeSource extends FakeNode {
  buffer: { duration: number } | null = null; loop = false; playbackRate = new FakeParam(1);
  onended: (() => void) | null = null;
  start() {}
  stop() {}
}
class FakeOsc extends FakeNode { type = 'sine'; frequency = new FakeParam(440); start() {} }
class FakeCompressor extends FakeNode { threshold = new FakeParam(); knee = new FakeParam(); ratio = new FakeParam(); attack = new FakeParam(); release = new FakeParam(); reduction = 0; }
class FakeAnalyser extends FakeNode { fftSize = 2048; getFloatTimeDomainData(a: Float32Array) { a.fill(0); } }
class FakeContext {
  sampleRate = 8000; currentTime = 0; state: 'running' | 'suspended' | 'closed' = 'running'; baseLatency = 0.01;
  destination = new FakeNode();
  listener = {
    positionX: new FakeParam(), positionY: new FakeParam(), positionZ: new FakeParam(),
    forwardX: new FakeParam(), forwardY: new FakeParam(), forwardZ: new FakeParam(),
    upX: new FakeParam(), upY: new FakeParam(), upZ: new FakeParam(),
  };
  gains: FakeGain[] = [];
  createGain() { const g = new FakeGain(); this.gains.push(g); return g; }
  createBiquadFilter() { return new FakeFilter(); }
  createPanner() { return new FakePanner(); }
  createOscillator() { return new FakeOsc(); }
  createDynamicsCompressor() { return new FakeCompressor(); }
  createAnalyser() { return new FakeAnalyser(); }
  createBufferSource() { return new FakeSource(); }
  createBuffer(_c: number, length: number, rate: number) { return { duration: length / rate, copyToChannel() {} }; }
  async resume() { this.state = 'running'; }
  async suspend() { this.state = 'suspended'; }
  async close() { this.state = 'closed'; }
}

describe('AudioMixer smooth layer transitions', () => {
  const g = globalThis as unknown as { AudioContext?: unknown };
  let ctx: FakeContext;

  beforeEach(() => {
    ctx = new FakeContext();
    g.AudioContext = class {
      constructor() { return ctx; }
    };
  });
  afterEach(() => { delete g.AudioContext; });

  it('ramps newly started ambient beds smoothly and glides discrete shore probe steps without jumps', async () => {
    const mixer = new AudioMixer(settings);
    await mixer.start();
    mixer.setWorldActive(true);
    mixer.setListener({ x: 0, y: 1.6, z: 0 }, { x: 0, y: 0, z: -1 });

    // Every started ambient bed has an entry gain anchored at 0 before targeting 1
    const fadedEntryGains = ctx.gains.filter(node =>
      node.gain.calls.length >= 2 &&
      node.gain.calls[0]?.kind === 'value' &&
      node.gain.calls[0].value === 0 &&
      node.gain.calls[1]?.kind === 'target' &&
      node.gain.calls[1].value === 1,
    );
    expect(fadedEntryGains.length).toBeGreaterThanOrEqual(4);

    // Step shore proximity discontinuously and confirm smoothed glide of directional surf loop
    mixer.setShore({ proximity: 0.2, distance: 40, dirX: 1, dirZ: 0 });
    mixer.update(0.15);
    const farLoop = mixer.diagnostics().loops.find(l => l.id === '__surf');
    expect(farLoop).toBeDefined();

    mixer.setShore({ proximity: 0.9, distance: 9, dirX: 0, dirZ: 1 });
    mixer.update(0.05);
    const midGain = mixer.diagnostics().loops.find(l => l.id === '__surf')!.gain;
    // Should glide smoothly intermediate rather than jumping straight to full 0.9 proximity gain (~0.43)
    expect(midGain).toBeLessThan(0.32);

    // Volume preservation check
    mixer.setSettings({ ...settings, ambientVolume: 0.25 });
    expect(mixer.diagnostics().buses.ambience).toBe(0.25);

    await mixer.dispose();
  });
});
