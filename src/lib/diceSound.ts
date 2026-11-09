let ctx: AudioContext | null = null;

function getCtx(): AudioContext {
  if (!ctx) {
    const Ctor =
      window.AudioContext ||
      (window as unknown as { webkitAudioContext: typeof AudioContext })
        .webkitAudioContext;
    ctx = new Ctor();
  }
  return ctx;
}

/**
 * Синтезирует звук броска кубиков: серия коротких «кликов»
 * с постепенным замедлением + финальный глухой удар.
 * Длительность ~2 секунды, синхронизировано с анимацией.
 */
export async function playDiceRoll(): Promise<void> {
  try {
    const audioCtx = getCtx();
    if (audioCtx.state === 'suspended') {
      await audioCtx.resume();
    }

    const now = audioCtx.currentTime;
    const rollDuration = 1.9;

    // Буфер короткого «клика» — шум с быстрым затуханием
    const clickBuf = audioCtx.createBuffer(
      1,
      Math.floor(audioCtx.sampleRate * 0.05),
      audioCtx.sampleRate,
    );
    const clickData = clickBuf.getChannelData(0);
    for (let i = 0; i < clickData.length; i++) {
      const decay = Math.pow(1 - i / clickData.length, 3);
      clickData[i] = (Math.random() * 2 - 1) * decay;
    }

    // 20 кликов с ease-out — в начале часто, в конце редко
    const clickCount = 20;
    for (let i = 0; i < clickCount; i++) {
      const progress = i / clickCount;
      const t = now + Math.pow(progress, 0.8) * rollDuration;
      const volume = 0.25 * (1 - progress * 0.7);

      // Шумовой «клик»
      const src = audioCtx.createBufferSource();
      src.buffer = clickBuf;

      const filter = audioCtx.createBiquadFilter();
      filter.type = 'bandpass';
      filter.frequency.value = 800 + Math.random() * 800;
      filter.Q.value = 2.5;

      const gain = audioCtx.createGain();
      gain.gain.setValueAtTime(volume, t);
      gain.gain.exponentialRampToValueAtTime(0.001, t + 0.05);

      src.connect(filter);
      filter.connect(gain);
      gain.connect(audioCtx.destination);
      src.start(t);
      src.stop(t + 0.05);

      // Тональная составляющая — «тело» удара
      const osc = audioCtx.createOscillator();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(180 + Math.random() * 120, t);
      osc.frequency.exponentialRampToValueAtTime(60, t + 0.05);

      const oscGain = audioCtx.createGain();
      oscGain.gain.setValueAtTime(volume * 0.4, t);
      oscGain.gain.exponentialRampToValueAtTime(0.001, t + 0.05);

      osc.connect(oscGain);
      oscGain.connect(audioCtx.destination);
      osc.start(t);
      osc.stop(t + 0.05);
    }

    // Финальный глухой удар «кубик остановился»
    const finalTime = now + rollDuration;
    const finalSrc = audioCtx.createBufferSource();
    finalSrc.buffer = clickBuf;

    const finalFilter = audioCtx.createBiquadFilter();
    finalFilter.type = 'lowpass';
    finalFilter.frequency.value = 200;

    const finalGain = audioCtx.createGain();
    finalGain.gain.setValueAtTime(0.4, finalTime);
    finalGain.gain.exponentialRampToValueAtTime(0.001, finalTime + 0.15);

    finalSrc.connect(finalFilter);
    finalFilter.connect(finalGain);
    finalGain.connect(audioCtx.destination);
    finalSrc.start(finalTime);
    finalSrc.stop(finalTime + 0.15);
  } catch (e) {
    console.warn('Dice sound failed:', e);
  }
}
