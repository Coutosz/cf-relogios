/**
 * CF Relógios sound design — synthesized with the Web Audio API (no audio files, no requests).
 * Every cue is short (< 0.5 s) and quiet, inspired by watch mechanics: the tick of an
 * escapement, the click of a crown, a soft two-note chime. Nothing plays unless the visitor
 * turned sound ON, and only in response to their own action.
 */

let ctx: AudioContext | null = null;
let master: GainNode | null = null;

function audio(): { ctx: AudioContext; out: GainNode } | null {
  if (typeof window === "undefined") return null;
  const AC = window.AudioContext ?? (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
  if (!AC) return null;
  if (!ctx) {
    ctx = new AC();
    master = ctx.createGain();
    master.gain.value = 0.9;
    const comp = ctx.createDynamicsCompressor();
    comp.threshold.value = -18;
    master.connect(comp).connect(ctx.destination);
  }
  if (ctx.state === "suspended") void ctx.resume();
  return { ctx, out: master! };
}

/** A filtered noise burst: the "tick" of an escapement. */
function tick(at: number, level: number, freq = 3200) {
  const a = audio();
  if (!a) return;
  const { ctx: c, out } = a;
  const len = Math.floor(c.sampleRate * 0.03);
  const buf = c.createBuffer(1, len, c.sampleRate);
  const data = buf.getChannelData(0);
  for (let i = 0; i < len; i++) data[i] = (Math.random() * 2 - 1) * Math.exp(-i / (len * 0.09));
  const src = c.createBufferSource();
  src.buffer = buf;
  const bp = c.createBiquadFilter();
  bp.type = "bandpass";
  bp.frequency.value = freq;
  bp.Q.value = 3.5;
  const g = c.createGain();
  g.gain.value = level;
  src.connect(bp).connect(g).connect(out);
  src.start(at);
}

/** A soft bell-like partial with a quick attack and an exponential tail. */
function tone(at: number, freq: number, level: number, decay: number) {
  const a = audio();
  if (!a) return;
  const { ctx: c, out } = a;
  const osc = c.createOscillator();
  osc.type = "sine";
  osc.frequency.value = freq;
  const over = c.createOscillator();
  over.type = "sine";
  over.frequency.value = freq * 2.76; // inharmonic partial → metallic colour
  const g = c.createGain();
  const go = c.createGain();
  g.gain.setValueAtTime(0.0001, at);
  g.gain.exponentialRampToValueAtTime(level, at + 0.008);
  g.gain.exponentialRampToValueAtTime(0.0001, at + decay);
  go.gain.setValueAtTime(0.0001, at);
  go.gain.exponentialRampToValueAtTime(level * 0.18, at + 0.006);
  go.gain.exponentialRampToValueAtTime(0.0001, at + decay * 0.45);
  osc.connect(g).connect(out);
  over.connect(go).connect(out);
  osc.start(at);
  over.start(at);
  osc.stop(at + decay + 0.05);
  over.stop(at + decay + 0.05);
}

export type SoundCue = "tick" | "add" | "confirm";

export function playCue(cue: SoundCue) {
  const a = audio();
  if (!a) return;
  const t = a.ctx.currentTime + 0.01;
  switch (cue) {
    case "tick":
      tick(t, 0.22);
      break;
    case "add":
      // crown click, then a gentle fifth
      tick(t, 0.25, 2600);
      tick(t + 0.045, 0.14, 4200);
      tone(t + 0.07, 987.77, 0.05, 0.42);
      tone(t + 0.16, 1479.98, 0.035, 0.5);
      break;
    case "confirm":
      tone(t, 783.99, 0.045, 0.45);
      tone(t + 0.11, 1174.66, 0.04, 0.5);
      tone(t + 0.22, 1567.98, 0.035, 0.6);
      break;
  }
}
