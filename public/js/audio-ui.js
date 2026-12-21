window.KanaAudio = (() => {
  let cachedJaVoice = null;
  let voicesChecked = false;

  // Map particles/ambiguous kana to unambiguous katakana equivalents for Japanese TTS
  const TTS_MAP = {
    'は': 'ハ',
    'へ': 'ヘ',
    'を': 'ヲ'
  };

  function resolveVoice() {
    if (!('speechSynthesis' in window)) return null;
    const voices = window.speechSynthesis.getVoices() || [];
    if (!voices.length) return null;
    voicesChecked = true;
    const jaVoices = voices.filter((v) => v.lang && v.lang.toLowerCase().startsWith('ja'));
    if (!jaVoices.length) return null;
    cachedJaVoice =
      jaVoices.find((v) => v.localService) ||
      jaVoices.find((v) => /google|kyoko|otoya|nanami|keita|haruka|ichiro|ayumi/i.test(v.name)) ||
      jaVoices[0];
    return cachedJaVoice;
  }

  if ('speechSynthesis' in window && typeof window.speechSynthesis.addEventListener === 'function') {
    window.speechSynthesis.addEventListener('voiceschanged', () => {
      resolveVoice();
    });
  }

  function playFallbackTone() {
    const AudioCtx = window.AudioContext || window.webkitAudioContext;
    if (!AudioCtx) return;
    try {
      const ctx = new AudioCtx();
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(523.25, ctx.currentTime);
      osc.frequency.exponentialRampToValueAtTime(659.25, ctx.currentTime + 0.12);
      gain.gain.setValueAtTime(0.08, ctx.currentTime);
      gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + 0.22);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start();
      osc.stop(ctx.currentTime + 0.24);
      osc.onended = () => ctx.close().catch(() => {});
    } catch {
      // Ignore audio context restrictions
    }
  }

  function speak(kana, options = {}) {
    const rate = options.rate || 0.88;
    const onStart = options.onStart;
    const onEnd = options.onEnd;
    const onNoVoice = options.onNoVoice;

    if (!('speechSynthesis' in window) || typeof window.SpeechSynthesisUtterance !== 'function') {
      playFallbackTone();
      if (onNoVoice) onNoVoice('Browser ini belum mendukung fitur suara (Speech Synthesis).');
      if (onEnd) onEnd();
      return false;
    }

    const voice = cachedJaVoice || resolveVoice();
    if (voicesChecked && !voice) {
      playFallbackTone();
      if (onNoVoice) onNoVoice('Suara bahasa Jepang (ja-JP) tidak tersedia di perangkat/browser ini.');
    }

    try {
      window.speechSynthesis.cancel();
      const text = TTS_MAP[kana] || kana;
      const utter = new window.SpeechSynthesisUtterance(text);
      utter.lang = 'ja-JP';
      utter.rate = rate;
      utter.pitch = 1.0;
      if (voice) utter.voice = voice;

      utter.onstart = () => {
        if (onStart) onStart();
      };
      utter.onend = () => {
        if (onEnd) onEnd();
      };
      utter.onerror = () => {
        if (onEnd) onEnd();
      };

      if (onStart) onStart();
      window.speechSynthesis.speak(utter);
      return true;
    } catch {
      playFallbackTone();
      if (onEnd) onEnd();
      return false;
    }
  }

  function playSfx(type) {
    const AudioCtx = window.AudioContext || window.webkitAudioContext;
    if (!AudioCtx) return;
    try {
      const ctx = new AudioCtx();
      const now = ctx.currentTime;
      const playNote = (freq, start, dur, wave = 'sine', vol = 0.07) => {
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();
        osc.type = wave;
        osc.frequency.setValueAtTime(freq, start);
        gain.gain.setValueAtTime(0.0001, start);
        gain.gain.linearRampToValueAtTime(vol, start + 0.015);
        gain.gain.exponentialRampToValueAtTime(0.0001, start + dur);
        osc.connect(gain);
        gain.connect(ctx.destination);
        osc.start(start);
        osc.stop(start + dur + 0.02);
      };

      if (type === 'match') {
        playNote(523.25, now, 0.14, 'triangle', 0.07);
        playNote(659.25, now + 0.07, 0.18, 'triangle', 0.07);
      } else if (type === 'wrong') {
        playNote(220, now, 0.16, 'sawtooth', 0.045);
        playNote(175, now + 0.09, 0.2, 'sawtooth', 0.045);
      } else if (type === 'round') {
        playNote(523.25, now, 0.12, 'triangle', 0.07);
        playNote(659.25, now + 0.08, 0.12, 'triangle', 0.07);
        playNote(783.99, now + 0.16, 0.24, 'triangle', 0.08);
      } else if (type === 'win') {
        playNote(523.25, now, 0.14, 'triangle', 0.08);
        playNote(659.25, now + 0.1, 0.14, 'triangle', 0.08);
        playNote(783.99, now + 0.2, 0.14, 'triangle', 0.08);
        playNote(1046.5, now + 0.3, 0.34, 'triangle', 0.09);
      } else if (type === 'fail') {
        playNote(293.66, now, 0.18, 'sawtooth', 0.045);
        playNote(246.94, now + 0.14, 0.18, 'sawtooth', 0.045);
        playNote(196.0, now + 0.28, 0.36, 'sawtooth', 0.05);
      }

      setTimeout(() => ctx.close().catch(() => {}), 900);
    } catch {
      // Ignore audio restrictions
    }
  }

  return {
    speak,
    playSfx,
    isSupported: () => 'speechSynthesis' in window
  };
})();
