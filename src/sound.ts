// Board sounds, synthesised with the Web Audio API (no audio files, so nothing
// to license or download). A wooden "tuk" for moves, a heavier knock for
// captures, and small chimes for check, promotion, game end and solved puzzles.
// On/off is remembered in localStorage ("chesslearn.sound").
import type { Move } from "chess.js";

export type SoundKind = "move" | "capture" | "check" | "castle" | "promote" | "end" | "success" | "wrong" | "win" | "lose";

const KEY = "chesslearn.sound";
let enabled = localStorage.getItem(KEY) !== "off";
let ctx: AudioContext | null = null;
let noise: AudioBuffer | null = null;

export function soundOn(): boolean {
  return enabled;
}

export function setSound(on: boolean) {
  enabled = on;
  localStorage.setItem(KEY, on ? "on" : "off");
}

function audio(): AudioContext | null {
  if (!ctx) {
    const AC = window.AudioContext ?? (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (!AC) return null;
    ctx = new AC();
    // Short burst of white noise, reused for every knock.
    noise = ctx.createBuffer(1, Math.floor(ctx.sampleRate * 0.12), ctx.sampleRate);
    const data = noise.getChannelData(0);
    for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1;
  }
  if (ctx.state === "suspended") void ctx.resume();
  return ctx;
}

/** A wooden knock: filtered noise click plus a short low "body" tone. */
function knock(c: AudioContext, at: number, { pitch = 1, gain = 0.5 } = {}) {
  const out = c.createGain();
  out.gain.value = gain;
  out.connect(c.destination);

  const src = c.createBufferSource();
  src.buffer = noise;
  const band = c.createBiquadFilter();
  band.type = "bandpass";
  band.frequency.value = 1700 * pitch;
  band.Q.value = 2.2;
  const clickEnv = c.createGain();
  clickEnv.gain.setValueAtTime(0.9, at);
  clickEnv.gain.exponentialRampToValueAtTime(0.001, at + 0.045);
  src.connect(band).connect(clickEnv).connect(out);
  src.start(at);
  src.stop(at + 0.06);

  const body = c.createOscillator();
  body.type = "sine";
  body.frequency.setValueAtTime(320 * pitch, at);
  body.frequency.exponentialRampToValueAtTime(140 * pitch, at + 0.08);
  const bodyEnv = c.createGain();
  bodyEnv.gain.setValueAtTime(0.0001, at);
  bodyEnv.gain.exponentialRampToValueAtTime(0.7, at + 0.004);
  bodyEnv.gain.exponentialRampToValueAtTime(0.001, at + 0.1);
  body.connect(bodyEnv).connect(out);
  body.start(at);
  body.stop(at + 0.12);
}

/** A soft bell-like note. */
function chime(c: AudioContext, at: number, freq: number, { gain = 0.12, length = 0.5 } = {}) {
  const osc = c.createOscillator();
  osc.type = "triangle";
  osc.frequency.value = freq;
  const env = c.createGain();
  env.gain.setValueAtTime(0.0001, at);
  env.gain.exponentialRampToValueAtTime(gain, at + 0.01);
  env.gain.exponentialRampToValueAtTime(0.0001, at + length);
  osc.connect(env).connect(c.destination);
  osc.start(at);
  osc.stop(at + length + 0.05);
}

export function playSound(kind: SoundKind) {
  if (!enabled) return;
  const c = audio();
  if (!c) return;
  const t = c.currentTime + 0.005;
  switch (kind) {
    case "move":
      knock(c, t);
      break;
    case "capture":
      knock(c, t, { pitch: 0.8, gain: 0.75 });
      knock(c, t + 0.035, { pitch: 1.15, gain: 0.35 });
      break;
    case "castle":
      knock(c, t);
      knock(c, t + 0.11, { pitch: 0.92 });
      break;
    case "check":
      knock(c, t);
      chime(c, t + 0.03, 988, { gain: 0.08, length: 0.25 });
      break;
    case "promote":
      knock(c, t);
      chime(c, t + 0.05, 659);
      chime(c, t + 0.15, 988);
      break;
    case "end":
      chime(c, t, 523, { length: 0.7 });
      chime(c, t + 0.14, 659, { length: 0.7 });
      chime(c, t + 0.28, 784, { length: 0.9 });
      break;
    case "win":
      // Little rising fanfare.
      chime(c, t, 523, { length: 0.25 });
      chime(c, t + 0.12, 659, { length: 0.25 });
      chime(c, t + 0.24, 784, { length: 0.25 });
      chime(c, t + 0.36, 1047, { gain: 0.14, length: 1.0 });
      chime(c, t + 0.36, 784, { gain: 0.08, length: 1.0 });
      break;
    case "lose":
      // Gentle falling notes, not a harsh buzzer.
      chime(c, t, 440, { gain: 0.09, length: 0.4 });
      chime(c, t + 0.22, 392, { gain: 0.09, length: 0.4 });
      chime(c, t + 0.44, 330, { gain: 0.09, length: 0.9 });
      break;
    case "success":
      chime(c, t, 784, { length: 0.4 });
      chime(c, t + 0.1, 1175, { length: 0.6 });
      break;
    case "wrong":
      chime(c, t, 330, { gain: 0.08, length: 0.25 });
      chime(c, t + 0.09, 262, { gain: 0.08, length: 0.3 });
      break;
  }
}

/** The right sound for a move that was just played (`check`/`over` describe the position after it). */
export function playMoveSound(move: Pick<Move, "captured" | "promotion" | "flags">, opts: { check?: boolean; over?: boolean } = {}) {
  if (opts.over) {
    // The win/lose/draw sound comes with the end-of-game card (celebrate.ts).
    playSound(move.captured ? "capture" : "move");
    return;
  }
  if (opts.check) playSound("check");
  else if (move.promotion) playSound("promote");
  else if (move.captured) playSound("capture");
  else if (move.flags.includes("k") || move.flags.includes("q")) playSound("castle");
  else playSound("move");
}

const ICON_ON =
  '<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M11 5 6 9H2v6h4l5 4V5z"/><path d="M15.5 8.5a5 5 0 0 1 0 7"/><path d="M19 5a10 10 0 0 1 0 14"/></svg>';
const ICON_OFF =
  '<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M11 5 6 9H2v6h4l5 4V5z"/><path d="m22 9-6 6"/><path d="m16 9 6 6"/></svg>';

/** Wire up a header button that turns sounds on and off. */
export function initSoundButton(btn: HTMLElement) {
  const render = () => {
    btn.innerHTML = enabled ? ICON_ON : ICON_OFF;
    const label = enabled ? "Sound on (click to mute)" : "Sound off (click to turn on)";
    btn.title = label;
    btn.setAttribute("aria-label", label);
    btn.setAttribute("aria-pressed", String(enabled));
  };
  render();
  btn.addEventListener("click", () => {
    setSound(!enabled);
    render();
    if (enabled) playSound("move");
  });
}
