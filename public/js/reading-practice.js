window.ReadingPractice = (() => {
  const { ReadingData, KanaAudio, CSIStorage, KanaTaunts } = window;
  const $ = (id) => document.getElementById(id);

  const SpeechRec = window.SpeechRecognition || window.webkitSpeechRecognition || null;

  let initialized = false;
  let onViewHistoryCb = null;

  // State
  let activePassage = null;
  let levelFilter = 'all';
  let showRomaji = true;
  let showTranslation = false;
  let fontSizeClass = 'read-size-lg';

  let matchedSet = new Set();
  let cursorIdx = 0;
  let elapsedSec = 0;
  let timerInterval = null;
  let startTimeMs = null;

  // Speech recognition state
  let recognition = null;
  let userWantsRecording = false;
  let restartTimer = null;
  let finalizedTranscript = '';
  let lastInterimTranscript = '';

  // Mic level meter state
  let mediaStream = null;
  let audioCtx = null;
  let analyser = null;
  let levelRaf = null;

  // Full passage TTS state
  let isPlayingSample = false;
  let sampleIdx = 0;

  function escapeHtml(str) {
    return String(str)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#39;');
  }

  function formatTime(sec) {
    const s = Math.max(0, Math.floor(sec));
    const mm = String(Math.floor(s / 60)).padStart(2, '0');
    const ss = String(s % 60).padStart(2, '0');
    return `${mm}:${ss}`;
  }

  function setStatus(text, tone = 'neutral') {
    const el = $('read-mic-status');
    if (!el) return;
    el.textContent = text;
    el.classList.remove('text-error', 'text-success', 'text-secondary', 'text-primary', 'text-base-content/70');
    if (tone === 'rec') el.classList.add('text-error');
    else if (tone === 'ok') el.classList.add('text-success');
    else if (tone === 'warn') el.classList.add('text-secondary');
    else el.classList.add('text-base-content/70');
  }

  function renderPassageList() {
    const listEl = $('read-passage-list');
    if (!listEl) return;
    listEl.innerHTML = '';

    const items = ReadingData.PASSAGES.filter(
      (p) => levelFilter === 'all' || p.level === levelFilter
    );

    items.forEach((p) => {
      const charCount = ReadingData.getTotalChars(p.segments);
      const isSelected = activePassage && activePassage.id === p.id;
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = `read-passage-card ${isSelected ? 'is-selected' : ''}`;
      btn.innerHTML = `
        <div class="flex items-center justify-between gap-2 w-full">
          <span class="font-semibold text-sm text-left leading-tight">${escapeHtml(p.title)}</span>
          <span class="read-level-tag">${escapeHtml(p.level)}</span>
        </div>
        <div class="flex items-center justify-between gap-2 w-full text-xs read-passage-meta">
          <span>${escapeHtml(p.script)}</span>
          <span class="font-mono-num">${p.segments.length} frasa · ${charCount} huruf</span>
        </div>
      `;
      btn.addEventListener('click', () => selectPassage(p));
      listEl.appendChild(btn);
    });
  }

  function selectPassage(passage) {
    stopRecording();
    stopSampleAudio();
    activePassage = passage;
    resetProgress(false);
    renderPassageList();
    renderReaderHeader();
    renderSegments();
    updateStatsUI();
    $('read-result-box').classList.add('hidden');
  }

  function renderReaderHeader() {
    if (!activePassage) return;
    const totalChars = ReadingData.getTotalChars(activePassage.segments);
    $('read-title').textContent = activePassage.title;
    $('read-meta').textContent = `${activePassage.script} · ${activePassage.level} · ${activePassage.segments.length} frasa · ${totalChars} huruf`;

    const transWrap = $('read-translation-wrap');
    const transText = $('read-translation-text');
    if (activePassage.translation) {
      transText.textContent = activePassage.translation;
      transWrap.classList.toggle('hidden', !showTranslation);
    } else {
      transText.textContent = 'Tidak ada terjemahan untuk teks kustom.';
      transWrap.classList.toggle('hidden', !showTranslation);
    }
  }

  function renderSegments() {
    const container = $('read-segments');
    if (!container || !activePassage) return;
    container.innerHTML = '';
    container.className = `read-segments-flow ${fontSizeClass}`;

    let paraDiv = document.createElement('div');
    paraDiv.className = 'read-para';

    activePassage.segments.forEach((seg, idx) => {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.dataset.idx = String(idx);
      btn.className = 'read-seg';
      if (matchedSet.has(idx)) btn.classList.add('is-matched');
      else if (idx === cursorIdx) btn.classList.add('is-current');
      btn.title = 'Klik untuk mendengar & pindah ke frasa ini';

      const kanaSpan = document.createElement('span');
      kanaSpan.className = 'font-kana read-seg-kana';
      kanaSpan.textContent = seg.k;
      btn.appendChild(kanaSpan);

      if (showRomaji && seg.r) {
        const romSpan = document.createElement('span');
        romSpan.className = 'font-mono-num read-seg-romaji';
        romSpan.textContent = seg.r;
        btn.appendChild(romSpan);
      }

      btn.addEventListener('click', () => {
        stopSampleAudio();
        cursorIdx = idx;
        updateSegmentClasses(false);
        KanaAudio.speak(seg.k, { rate: 0.85 });
        updateStatsUI();
      });

      paraDiv.appendChild(btn);

      if (seg.br) {
        container.appendChild(paraDiv);
        paraDiv = document.createElement('div');
        paraDiv.className = 'read-para';
      }
    });

    if (paraDiv.childNodes.length) {
      container.appendChild(paraDiv);
    }
  }

  function updateSegmentClasses(scrollActive = true) {
    const container = $('read-segments');
    if (!container) return;
    container.querySelectorAll('.read-seg').forEach((btn) => {
      const idx = Number(btn.dataset.idx);
      const isMatched = matchedSet.has(idx);
      const isCurrent = !isMatched && idx === cursorIdx;
      btn.classList.toggle('is-matched', isMatched);
      btn.classList.toggle('is-current', isCurrent);
      if (isCurrent && scrollActive) {
        btn.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
      }
    });
  }

  function advanceCursor() {
    if (!activePassage) return;
    const total = activePassage.segments.length;
    while (cursorIdx < total && matchedSet.has(cursorIdx)) {
      cursorIdx += 1;
    }
  }

  function updateStatsUI() {
    if (!activePassage) return;
    const total = activePassage.segments.length;
    const matched = matchedSet.size;
    const pct = total ? Math.round((matched / total) * 100) : 0;

    let charsRead = 0;
    matchedSet.forEach((idx) => {
      if (activePassage.segments[idx]) {
        charsRead += [...activePassage.segments[idx].k].length;
      }
    });
    const mins = elapsedSec / 60;
    const cpm = mins >= 0.08 && charsRead > 0 ? Math.round(charsRead / mins) : 0;

    $('read-progress-text').textContent = `${matched} / ${total} frasa (${pct}%)`;
    $('read-progress-bar').max = Math.max(1, total);
    $('read-progress-bar').value = matched;
    $('read-timer').textContent = formatTime(elapsedSec);
    $('read-cpm').textContent = `${cpm} huruf/mnt`;
    $('read-chars-count').textContent = `${charsRead} / ${ReadingData.getTotalChars(activePassage.segments)} huruf`;
  }

  function resetProgress(redraw = true) {
    matchedSet = new Set();
    cursorIdx = 0;
    elapsedSec = 0;
    startTimeMs = null;
    finalizedTranscript = '';
    lastInterimTranscript = '';
    stopTimer();
    $('read-transcript-final').textContent = '-';
    $('read-transcript-interim').textContent = '';
    $('read-result-box').classList.add('hidden');
    if (redraw) {
      updateSegmentClasses(true);
      updateStatsUI();
    }
  }

  // ─── TIMER ───
  function startTimer() {
    if (timerInterval) return;
    if (startTimeMs === null) {
      startTimeMs = Date.now() - elapsedSec * 1000;
    }
    timerInterval = setInterval(() => {
      elapsedSec = Math.floor((Date.now() - startTimeMs) / 1000);
      updateStatsUI();
    }, 500);
  }

  function stopTimer() {
    if (timerInterval) {
      clearInterval(timerInterval);
      timerInterval = null;
    }
  }

  // ─── SPEECH MATCHING ───
  function evaluateSpokenText(rawText) {
    if (!activePassage || !rawText) return;
    const normSpoken = ReadingData.normalizeJp(rawText);
    const rawCompact = String(rawText).replace(/[\s　、。！？「」『』（）()・〜~ー\-.,!?:;]/g, '').toLowerCase();
    if (!normSpoken && !rawCompact) return;

    const segs = activePassage.segments;
    const total = segs.length;
    let newlyMatched = 0;

    // Scan from cursorIdx across a generous lookahead window so long phrases spoken together match cleanly
    const windowEnd = Math.min(total, cursorIdx + 7);
    let searchTextNorm = normSpoken;
    let searchTextRaw = rawCompact;

    for (let i = cursorIdx; i < windowEnd; i++) {
      if (matchedSet.has(i)) continue;
      const cands = ReadingData.getSegmentCandidates(segs[i]);
      let foundPos = -1;
      let foundLen = 0;

      for (const cand of cands) {
        if (!cand) continue;
        // Prefer matching inside normalized hiragana string first
        const pNorm = searchTextNorm.indexOf(cand);
        if (pNorm !== -1) {
          foundPos = pNorm;
          foundLen = cand.length;
          break;
        }
        // Fallback: raw Kanji/Katakana string match
        const pRaw = searchTextRaw.indexOf(cand);
        if (pRaw !== -1) {
          foundPos = -2; // matched via raw
          foundLen = cand.length;
          searchTextRaw = searchTextRaw.slice(pRaw + cand.length);
          break;
        }
      }

      if (foundPos !== -1) {
        matchedSet.add(i);
        newlyMatched += 1;
        if (foundPos >= 0) {
          searchTextNorm = searchTextNorm.slice(foundPos + foundLen);
        }
      } else if (i === cursorIdx) {
        // Also allow fuzzy 1-char tolerance on longer segments (>= 4 chars)
        const base = ReadingData.normalizeJp(segs[i].k);
        if (base.length >= 4 && searchTextNorm.length >= base.length - 1) {
          const prefix = base.slice(0, Math.min(3, base.length));
          const suffix = base.slice(-2);
          if (searchTextNorm.includes(prefix) && searchTextNorm.includes(suffix)) {
            matchedSet.add(i);
            newlyMatched += 1;
          }
        }
      }
    }

    if (newlyMatched > 0) {
      advanceCursor();
      updateSegmentClasses(true);
      updateStatsUI();
      if (matchedSet.size >= total) {
        finishSession(true);
      }
    }
  }

  // ─── LIVE MIC LEVEL METER ───
  async function startLevelMeter() {
    const bar = $('read-mic-level');
    if (!bar || !navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) return;
    try {
      mediaStream = await navigator.mediaDevices.getUserMedia({ audio: true });
      const AudioCtx = window.AudioContext || window.webkitAudioContext;
      if (!AudioCtx) return;
      audioCtx = new AudioCtx();
      const source = audioCtx.createMediaStreamSource(mediaStream);
      analyser = audioCtx.createAnalyser();
      analyser.fftSize = 256;
      source.connect(analyser);
      const data = new Uint8Array(analyser.frequencyBinCount);

      const tick = () => {
        if (!userWantsRecording || !analyser) return;
        analyser.getByteFrequencyData(data);
        let sum = 0;
        for (let i = 0; i < data.length; i++) sum += data[i];
        const avg = sum / data.length;
        const pct = Math.min(100, Math.round((avg / 90) * 100));
        bar.style.width = `${pct}%`;
        levelRaf = requestAnimationFrame(tick);
      };
      tick();
    } catch {
      // Ignore meter error; speech recognition may still handle permission dialog
    }
  }

  function stopLevelMeter() {
    if (levelRaf) {
      cancelAnimationFrame(levelRaf);
      levelRaf = null;
    }
    const bar = $('read-mic-level');
    if (bar) bar.style.width = '0%';
    if (mediaStream) {
      mediaStream.getTracks().forEach((t) => t.stop());
      mediaStream = null;
    }
    if (audioCtx) {
      audioCtx.close().catch(() => {});
      audioCtx = null;
    }
    analyser = null;
  }

  // ─── SPEECH RECOGNITION (AUTO-RESTART FOR LONG READING) ───
  function createRecognition() {
    if (!SpeechRec) return null;
    const rec = new SpeechRec();
    rec.lang = 'ja-JP';
    rec.continuous = true;
    rec.interimResults = true;
    rec.maxAlternatives = 3;

    rec.onstart = () => {
      setStatus('Mikrofon aktif — silakan baca terus dengan suara jelas...', 'rec');
      syncMicButtons(true);
    };

    rec.onresult = (event) => {
      let interim = '';
      let chunkFinal = '';

      for (let i = event.resultIndex; i < event.results.length; i++) {
        const res = event.results[i];
        const best = res[0] ? res[0].transcript : '';
        if (res.isFinal) {
          chunkFinal += best + ' ';
          // Check all alternatives for better Japanese matching
          for (let a = 0; a < res.length; a++) {
            evaluateSpokenText(res[a].transcript);
          }
        } else {
          interim += best;
        }
      }

      if (chunkFinal.trim()) {
        finalizedTranscript = (finalizedTranscript + ' ' + chunkFinal.trim()).trim();
        // Keep last ~500 chars visible so UI stays snappy on huge marathons
        const displayFinal = finalizedTranscript.length > 500
          ? '… ' + finalizedTranscript.slice(-500)
          : finalizedTranscript;
        $('read-transcript-final').textContent = displayFinal;
      }

      lastInterimTranscript = interim.trim();
      $('read-transcript-interim').textContent = lastInterimTranscript;
      if (lastInterimTranscript) {
        evaluateSpokenText(lastInterimTranscript);
      }
    };

    rec.onerror = (event) => {
      if (event.error === 'not-allowed' || event.error === 'service-not-allowed') {
        userWantsRecording = false;
        setStatus('Izin mikrofon ditolak. Aktifkan izin mikrofon di browser Anda lalu coba lagi.', 'warn');
        stopRecording();
        return;
      }
      if (event.error === 'audio-capture') {
        userWantsRecording = false;
        setStatus('Mikrofon tidak ditemukan pada perangkat ini.', 'warn');
        stopRecording();
        return;
      }
      if (event.error === 'no-speech' || event.error === 'aborted') {
        // Keep alive silently during reading pauses
        return;
      }
      setStatus(`Kendala pengenalan suara (${event.error}). Mencoba menyambung ulang...`, 'warn');
    };

    rec.onend = () => {
      if (userWantsRecording) {
        // Seamless auto-restart so users can read very long passages without stopping!
        clearTimeout(restartTimer);
        restartTimer = setTimeout(() => {
          if (!userWantsRecording) return;
          try {
            recognition = createRecognition();
            if (recognition) recognition.start();
          } catch {
            // Retry once more briefly
            setTimeout(() => {
              if (!userWantsRecording) return;
              try {
                recognition = createRecognition();
                if (recognition) recognition.start();
              } catch {
                stopRecording();
              }
            }, 350);
          }
        }, 120);
      } else {
        syncMicButtons(false);
      }
    };

    return rec;
  }

  function syncMicButtons(recording) {
    const startBtn = $('read-mic-start-btn');
    const stopBtn = $('read-mic-stop-btn');
    const dot = $('read-mic-dot');
    if (startBtn) startBtn.classList.toggle('hidden', recording);
    if (stopBtn) stopBtn.classList.toggle('hidden', !recording);
    if (dot) dot.classList.toggle('is-active', recording);
  }

  function startRecording() {
    if (!activePassage) return;
    stopSampleAudio();
    $('read-result-box').classList.add('hidden');

    if (!SpeechRec) {
      $('read-browser-warn').classList.remove('hidden');
      setStatus('Browser ini belum mendukung pengenalan suara mikrofon (Web Speech API).', 'warn');
      return;
    }

    userWantsRecording = true;
    startTimer();
    syncMicButtons(true);
    startLevelMeter();

    try {
      recognition = createRecognition();
      if (recognition) recognition.start();
    } catch {
      setStatus('Gagal memulai mikrofon. Coba tekan Mulai lagi.', 'warn');
      stopRecording();
    }
  }

  function stopRecording() {
    userWantsRecording = false;
    clearTimeout(restartTimer);
    stopTimer();
    stopLevelMeter();
    if (recognition) {
      try {
        recognition.onend = null;
        recognition.stop();
      } catch {
        // ignore
      }
      recognition = null;
    }
    syncMicButtons(false);
    if (elapsedSec > 0 && matchedSet.size < (activePassage ? activePassage.segments.length : 0)) {
      setStatus('Dijeda', 'neutral');
    } else if (elapsedSec === 0) {
      setStatus('Siap', 'neutral');
    }
  }

  // ─── FULL PASSAGE SAMPLE TTS ───
  function stopSampleAudio() {
    isPlayingSample = false;
    if ('speechSynthesis' in window) {
      try { window.speechSynthesis.cancel(); } catch { /* ignore */ }
    }
    const playBtn = $('read-sample-play-btn');
    const stopBtn = $('read-sample-stop-btn');
    if (playBtn) playBtn.classList.remove('hidden');
    if (stopBtn) stopBtn.classList.add('hidden');
  }

  function playSampleFrom(startIdx, rate = 0.88) {
    if (!activePassage || !activePassage.segments.length) return;
    stopRecording();
    isPlayingSample = true;
    sampleIdx = startIdx;

    $('read-sample-play-btn').classList.add('hidden');
    $('read-sample-stop-btn').classList.remove('hidden');

    const step = () => {
      if (!isPlayingSample || !activePassage) return;
      if (sampleIdx >= activePassage.segments.length) {
        stopSampleAudio();
        return;
      }
      const current = activePassage.segments[sampleIdx];
      cursorIdx = sampleIdx;
      updateSegmentClasses(true);
      KanaAudio.speak(current.k, {
        rate,
        onEnd: () => {
          if (!isPlayingSample) return;
          sampleIdx += 1;
          setTimeout(step, 180);
        }
      });
    };
    step();
  }

  // ─── FINISH & SAVE SESSION ───
  function finishSession(autoComplete = false) {
    if (!activePassage) return;
    stopRecording();
    stopSampleAudio();

    const total = activePassage.segments.length;
    const matched = matchedSet.size;
    const accuracy = total ? Math.round((matched / total) * 100) : 0;
    let charsRead = 0;
    matchedSet.forEach((idx) => {
      if (activePassage.segments[idx]) {
        charsRead += [...activePassage.segments[idx].k].length;
      }
    });
    const mins = Math.max(elapsedSec / 60, 0.05);
    const cpm = charsRead > 0 ? Math.round(charsRead / mins) : 0;
    const user = CSIStorage.getCurrentUser() || 'Peserta';

    CSIStorage.saveReadingResult({
      userName: user,
      passageTitle: activePassage.title,
      levelLabel: activePassage.level,
      matched,
      total,
      charsRead,
      accuracy,
      durationSec: elapsedSec,
      cpm
    });

    if (autoComplete || accuracy >= 80) {
      KanaAudio.playSfx('win');
      setStatus('Luar biasa! Seluruh bacaan selesai dibaca dan hasil tersimpan.', 'ok');
    } else {
      KanaAudio.playSfx('round');
      setStatus('Sesi latihan membaca selesai dan disimpan ke riwayat browser.', 'ok');
    }

    const tauntBox = $('read-res-taunt-box');
    if (tauntBox) {
      if (accuracy < 75 && KanaTaunts) {
        const taunt = KanaTaunts.pick('readLow');
        $('read-res-taunt-quote').textContent = `"${taunt.quote}"`;
        $('read-res-taunt-challenge').textContent = taunt.challenge;
        tauntBox.classList.remove('hidden');
      } else {
        tauntBox.classList.add('hidden');
      }
    }

    $('read-res-user').textContent = user;
    $('read-res-score').textContent = `${matched} / ${total}`;
    $('read-res-acc').textContent = `${accuracy}%`;
    $('read-res-time').textContent = formatTime(elapsedSec);
    $('read-res-cpm').textContent = `${cpm}`;
    $('read-result-box').classList.remove('hidden');
    $('read-result-box').scrollIntoView({ behavior: 'smooth', block: 'nearest' });
  }

  // ─── EVENTS ───
  function bindEvents() {
    // Level filter chips
    document.querySelectorAll('.read-filter-btn').forEach((btn) => {
      btn.addEventListener('click', () => {
        levelFilter = btn.dataset.readLevel;
        document.querySelectorAll('.read-filter-btn').forEach((b) => {
          const active = b === btn;
          b.classList.toggle('bg-primary', active);
          b.classList.toggle('text-primary-content', active);
          b.classList.toggle('text-base-content/70', !active);
        });
        renderPassageList();
      });
    });

    // Toggles
    $('read-romaji-toggle').addEventListener('change', (e) => {
      showRomaji = e.target.checked;
      renderSegments();
    });
    $('read-trans-toggle').addEventListener('change', (e) => {
      showTranslation = e.target.checked;
      renderReaderHeader();
    });
    $('read-size-select').addEventListener('change', (e) => {
      fontSizeClass = e.target.value;
      const container = $('read-segments');
      if (container) container.className = `read-segments-flow ${fontSizeClass}`;
    });

    // Mic & session controls
    $('read-mic-start-btn').addEventListener('click', startRecording);
    $('read-mic-stop-btn').addEventListener('click', stopRecording);
    $('read-reset-btn').addEventListener('click', () => {
      stopRecording();
      stopSampleAudio();
      resetProgress(true);
      setStatus('Siap', 'neutral');
    });
    $('read-finish-btn').addEventListener('click', () => finishSession(false));
    $('read-manual-skip-btn').addEventListener('click', () => {
      if (!activePassage) return;
      if (cursorIdx < activePassage.segments.length) {
        matchedSet.add(cursorIdx);
        cursorIdx += 1;
        advanceCursor();
        updateSegmentClasses(true);
        updateStatsUI();
        if (matchedSet.size >= activePassage.segments.length) {
          finishSession(true);
        }
      }
    });

    // Sample audio playback
    $('read-sample-play-btn').addEventListener('click', () => playSampleFrom(cursorIdx, 0.88));
    $('read-sample-slow-btn').addEventListener('click', () => playSampleFrom(cursorIdx, 0.65));
    $('read-sample-stop-btn').addEventListener('click', stopSampleAudio);

    // Result actions
    $('read-res-retry-btn').addEventListener('click', () => {
      resetProgress(true);
      setStatus('Siap', 'neutral');
    });
    $('read-res-history-btn').addEventListener('click', () => {
      if (onViewHistoryCb) onViewHistoryCb();
    });

    // Custom long text panel
    $('read-custom-toggle-btn').addEventListener('click', () => {
      $('read-custom-panel').classList.toggle('hidden');
    });
    $('read-custom-apply-btn').addEventListener('click', () => {
      const raw = $('read-custom-input').value.trim();
      const errEl = $('read-custom-error');
      const segs = ReadingData.parseCustomText(raw);
      if (!segs.length) {
        errEl.textContent = 'Tempel atau ketik minimal satu kata/kalimat bahasa Jepang terlebih dahulu.';
        errEl.classList.remove('hidden');
        return;
      }
      errEl.classList.add('hidden');
      const customPassage = {
        id: 'custom-' + Date.now(),
        title: 'Teks Bacaan Kustom',
        level: 'Kustom',
        script: 'Campur',
        desc: 'Bacaan yang Anda masukkan sendiri untuk latihan mikrofon.',
        translation: '',
        segments: segs
      };
      $('read-custom-panel').classList.add('hidden');
      selectPassage(customPassage);
    });
  }

  function init(options = {}) {
    if (options.onViewHistory) onViewHistoryCb = options.onViewHistory;
    $('read-setup-user').textContent = CSIStorage.getCurrentUser() || '-';

    if (!SpeechRec) {
      $('read-browser-warn').classList.remove('hidden');
    } else {
      $('read-browser-warn').classList.add('hidden');
    }

    if (!initialized) {
      initialized = true;
      bindEvents();
      // Start on a medium-long story or first passage
      selectPassage(ReadingData.PASSAGES[0]);
    } else {
      renderPassageList();
      updateStatsUI();
    }
  }

  function pauseIfActive() {
    if (userWantsRecording) stopRecording();
    if (isPlayingSample) stopSampleAudio();
  }

  return {
    init,
    pauseIfActive
  };
})();
