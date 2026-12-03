/**
 * A short two-note chime made in the browser, so no audio file is needed. Browsers keep sound off until the
 * person has clicked or pressed a key on the page, so if sound is blocked the chime plays on their next click.
 */
export function playNotificationChime(): void {
  try {
    const AudioCtor = window.AudioContext ?? (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (!AudioCtor) return;
    const ctx = new AudioCtor();
    const notes = [
      { freq: 880, at: 0 },
      { freq: 1175, at: 0.18 },
    ];

    const play = () => {
      const start = ctx.currentTime;
      for (const note of notes) {
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();
        osc.type = "sine";
        osc.frequency.value = note.freq;
        gain.gain.setValueAtTime(0.0001, start + note.at);
        gain.gain.exponentialRampToValueAtTime(0.2, start + note.at + 0.02);
        gain.gain.exponentialRampToValueAtTime(0.0001, start + note.at + 0.45);
        osc.connect(gain).connect(ctx.destination);
        osc.start(start + note.at);
        osc.stop(start + note.at + 0.5);
      }
      window.setTimeout(() => void ctx.close().catch(() => {}), 1200);
    };

    if (ctx.state === "running") {
      play();
      return;
    }
    const unlock = () => {
      window.removeEventListener("pointerdown", unlock);
      window.removeEventListener("keydown", unlock);
      void ctx.resume().then(play).catch(() => {});
    };
    window.addEventListener("pointerdown", unlock);
    window.addEventListener("keydown", unlock);
  } catch {
    // No audio support on this device: the bell still shows the count.
  }
}
