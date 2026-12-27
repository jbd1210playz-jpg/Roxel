// Small sounds made on the spot, so there are no audio files to load.
export function makeSounds() {
  let audio, out, volume = 1;
  const wake = () => { if (audio) return; const Audio = window.AudioContext ?? window.webkitAudioContext; if (!Audio) return; audio = new Audio(); out = audio.createGain(); out.gain.value = volume * 0.25; out.connect(audio.destination); };
  // [wave, from Hz, to Hz, seconds, loudness]
  const KINDS = { jump: ["triangle", 240, 480, 0.14, 0.5], respawn: ["sine", 520, 180, 0.35, 0.6], chat: ["sine", 700, 940, 0.09, 0.4], photo: ["square", 1400, 700, 0.06, 0.2] };
  return {
    play(kind) {
      if (volume === 0) return;
      wake();
      if (!audio) return;
      if (audio.state === "suspended") audio.resume().catch(() => {});
      const [wave, from, to, time, loud] = KINDS[kind], tone = audio.createOscillator(), fade = audio.createGain(), t = audio.currentTime;
      tone.type = wave; tone.frequency.setValueAtTime(from, t); tone.frequency.exponentialRampToValueAtTime(to, t + time);
      fade.gain.setValueAtTime(loud, t); fade.gain.exponentialRampToValueAtTime(0.001, t + time);
      tone.connect(fade).connect(out); tone.start(t); tone.stop(t + time);
    },
    volume(v) { volume = v; if (out) out.gain.value = v * 0.25; },
    stop() { audio?.close().catch(() => {}); audio = null; },
  };
}
