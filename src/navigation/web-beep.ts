let audio: AudioContext | null = null;

/** Hay que llamarla al pulsar un botón: el navegador no deja sonar a una web que nadie ha tocado. */
export function allowSound() {
  audio ??= new AudioContext();
  void audio.resume().catch(() => {});
}

/** Tres pitidos y, donde se puede, vibración. */
export function beep() {
  navigator.vibrate?.([400, 200, 400]);
  if (audio?.state !== "running") return;
  for (const delay of [0, 0.35, 0.7]) {
    const at = audio.currentTime + delay;
    const tone = audio.createOscillator();
    const volume = audio.createGain();
    tone.frequency.value = 880;
    volume.gain.setValueAtTime(0.4, at);
    volume.gain.exponentialRampToValueAtTime(0.001, at + 0.25);
    tone.connect(volume).connect(audio.destination);
    tone.start(at);
    tone.stop(at + 0.25);
  }
}
