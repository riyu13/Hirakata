window.MatchGame = (() => {
  const { KanaData, KanaAudio, CSIStorage, KanaTaunts } = window;

  const MAX_MISTAKES = 3;
  const ROUND_SIZE = 5;

  const state = {
    phase: 'SETUP', // 'SETUP' | 'PLAYING' | 'GAME_OVER' | 'VICTORY'
    script: 'hiragana', // 'hiragana' | 'katakana' | 'both'
    category: 'five', // 'five' | 'basic' | 'dakuten' | 'combo' | 'all'
    mode: 'kana2romaji', // 'kana2romaji' | 'hira2kata' | 'audio2kana'
    selectedRowId: 'basic-0',
    rounds: [],
    roundIdx: 0,
    totalPairs: 0,
    totalMatched: 0,
    mistakes: 0,
    wrongLogs: [],
    selectedLeftId: null,
    selectedRightId: null,
    matchedIdsInRound: new Set(),
    locked: false,
    elapsedSec: 0,
    timerId: null,
    timerPaused: false,
    roundTimeoutId: null,
    wrongTimeoutId: null,
    onViewHistory: null,
    initialized: false
  };

  const $ = (id) => document.getElementById(id);

  function escapeHtml(str) {
    return String(str)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#39;');
  }

  function shuffle(arr) {
    const copy = arr.slice();
    for (let i = copy.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [copy[i], copy[j]] = [copy[j], copy[i]];
    }
    return copy;
  }

  function formatTimer(sec) {
    const m = Math.floor(sec / 60);
    const s = sec % 60;
    return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
  }

  function chunkArray(arr, size) {
    const chunks = [];
    for (let i = 0; i < arr.length; i += size) {
      chunks.push(arr.slice(i, i + size));
    }
    return chunks;
  }

  function buildAlignedPairs(hArr, kArr, groupName) {
    const pairs = [];
    for (let i = 0; i < hArr.length; i++) {
      if (!hArr[i].k || !kArr[i] || !kArr[i].k) continue;
      pairs.push({
        hira: hArr[i].k,
        kata: kArr[i].k,
        romaji: hArr[i].r,
        group: groupName
      });
    }
    return pairs;
  }

  function getRowGroups() {
    const hBasic = KanaData.HIRAGANA_BASIC.filter((x) => x.k);
    const kBasic = KanaData.KATAKANA_BASIC.filter((x) => x.k);
    const hDaku = KanaData.HIRAGANA_DAKU;
    const kDaku = KanaData.KATAKANA_DAKU;
    const hCombo = KanaData.HIRAGANA_COMBO;
    const kCombo = KanaData.KATAKANA_COMBO;

    const basicRows = [
      { id: 'basic-0', section: 'Dasar (per 5 huruf)', label: 'a – o', range: [0, 5] },
      { id: 'basic-1', section: 'Dasar (per 5 huruf)', label: 'ka – ko', range: [5, 10] },
      { id: 'basic-2', section: 'Dasar (per 5 huruf)', label: 'sa – so', range: [10, 15] },
      { id: 'basic-3', section: 'Dasar (per 5 huruf)', label: 'ta – to', range: [15, 20] },
      { id: 'basic-4', section: 'Dasar (per 5 huruf)', label: 'na – no', range: [20, 25] },
      { id: 'basic-5', section: 'Dasar (per 5 huruf)', label: 'ha – ho', range: [25, 30] },
      { id: 'basic-6', section: 'Dasar (per 5 huruf)', label: 'ma – mo', range: [30, 35] },
      { id: 'basic-7', section: 'Dasar (per 5 huruf)', label: 'ya – yo', range: [35, 38] },
      { id: 'basic-8', section: 'Dasar (per 5 huruf)', label: 'ra – ro', range: [38, 43] },
      { id: 'basic-9', section: 'Dasar (per 5 huruf)', label: 'wa – n', range: [43, 46] }
    ].map((def) => ({
      id: def.id,
      section: def.section,
      label: def.label,
      pairs: buildAlignedPairs(
        hBasic.slice(def.range[0], def.range[1]),
        kBasic.slice(def.range[0], def.range[1]),
        'Dasar'
      )
    }));

    const dakuRows = [
      { id: 'daku-0', label: 'ga – go', range: [0, 5] },
      { id: 'daku-1', label: 'za – zo', range: [5, 10] },
      { id: 'daku-2', label: 'da – do', range: [10, 15] },
      { id: 'daku-3', label: 'ba – bo', range: [15, 20] },
      { id: 'daku-4', label: 'pa – po', range: [20, 25] }
    ].map((def) => ({
      id: def.id,
      section: 'Dakuten & Handakuten (per 5 huruf)',
      label: def.label,
      pairs: buildAlignedPairs(
        hDaku.slice(def.range[0], def.range[1]),
        kDaku.slice(def.range[0], def.range[1]),
        'Dakuten'
      )
    }));

    const comboDefs = [
      'kya – kyo', 'sha – sho', 'cha – cho', 'nya – nyo',
      'hya – hyo', 'mya – myo', 'rya – ryo', 'gya – gyo',
      'ja – jo', 'bya – byo', 'pya – pyo'
    ];
    const comboRows = comboDefs.map((label, idx) => ({
      id: `combo-${idx}`,
      section: 'Kombinasi (per baris)',
      label,
      pairs: buildAlignedPairs(
        hCombo.slice(idx * 3, idx * 3 + 3),
        kCombo.slice(idx * 3, idx * 3 + 3),
        'Kombinasi'
      )
    }));

    return [...basicRows, ...dakuRows, ...comboRows];
  }

  function clearPendingTimers() {
    if (state.timerId) {
      clearInterval(state.timerId);
      state.timerId = null;
    }
    if (state.roundTimeoutId) {
      clearTimeout(state.roundTimeoutId);
      state.roundTimeoutId = null;
    }
    if (state.wrongTimeoutId) {
      clearTimeout(state.wrongTimeoutId);
      state.wrongTimeoutId = null;
    }
  }

  function startTimer() {
    if (state.timerId) clearInterval(state.timerId);
    state.timerPaused = false;
    state.timerId = setInterval(() => {
      if (state.phase !== 'PLAYING' || state.timerPaused) return;
      state.elapsedSec += 1;
      const el = $('match-hud-timer');
      if (el) el.textContent = formatTimer(state.elapsedSec);
    }, 1000);
  }

  function pauseTimerIfPlaying() {
    if (state.phase === 'PLAYING') {
      state.timerPaused = true;
    }
  }

  function resumeTimerIfPlaying() {
    if (state.phase === 'PLAYING') {
      state.timerPaused = false;
      if (!state.timerId) startTimer();
    }
  }

  function getScriptLabel() {
    if (state.mode === 'hira2kata') return 'Hiragana ↔ Katakana';
    if (state.script === 'hiragana') return 'Hiragana';
    if (state.script === 'katakana') return 'Katakana';
    return 'Hiragana + Katakana';
  }

  function getModeLabel() {
    if (state.mode === 'hira2kata') return 'Hiragana ↔ Katakana';
    if (state.mode === 'audio2kana') return 'Suara ↔ Kana';
    return 'Kana ↔ Romaji';
  }

  function getCategoryLabel() {
    if (state.category === 'five') {
      const row = getRowGroups().find((r) => r.id === state.selectedRowId);
      return row ? `Per 5 Huruf (${row.label})` : 'Per 5 Huruf';
    }
    if (state.category === 'basic') return 'Semua Huruf Dasar';
    if (state.category === 'dakuten') return 'Semua Dakuten';
    if (state.category === 'combo') return 'Semua Kombinasi';
    return 'Semua Karakter';
  }

  function buildGameRounds() {
    const hBasic = KanaData.HIRAGANA_BASIC.filter((x) => x.k);
    const kBasic = KanaData.KATAKANA_BASIC.filter((x) => x.k);
    const hDaku = KanaData.HIRAGANA_DAKU;
    const kDaku = KanaData.KATAKANA_DAKU;
    const hCombo = KanaData.HIRAGANA_COMBO;
    const kCombo = KanaData.KATAKANA_COMBO;

    let baseAligned = [];
    if (state.category === 'five') {
      const row = getRowGroups().find((r) => r.id === state.selectedRowId) || getRowGroups()[0];
      baseAligned = row.pairs;
    } else if (state.category === 'basic') {
      baseAligned = buildAlignedPairs(hBasic, kBasic, 'Dasar');
    } else if (state.category === 'dakuten') {
      baseAligned = buildAlignedPairs(hDaku, kDaku, 'Dakuten');
    } else if (state.category === 'combo') {
      baseAligned = buildAlignedPairs(hCombo, kCombo, 'Kombinasi');
    } else {
      baseAligned = [
        ...buildAlignedPairs(hBasic, kBasic, 'Dasar'),
        ...buildAlignedPairs(hDaku, kDaku, 'Dakuten'),
        ...buildAlignedPairs(hCombo, kCombo, 'Kombinasi')
      ];
    }

    const rounds = [];
    const makeItemsForScript = (pairs, scriptName, roundTag) => {
      // Ensure unique romaji per round when using kana2romaji or audio2kana
      const pool = state.category === 'five' ? pairs.slice() : shuffle(pairs);
      const chunks = state.category === 'five' ? [pool] : chunkArray(pool, ROUND_SIZE);
      chunks.forEach((chunk) => {
        // Merge single tiny trailing item into previous chunk if same script
        if (chunk.length === 1 && rounds.length > 0 && rounds[rounds.length - 1].script === scriptName && rounds[rounds.length - 1].items.length < 6) {
          const prev = rounds[rounds.length - 1];
          const extra = chunk[0];
          prev.items.push({
            pairId: `${scriptName}-${extra.hira}-${extra.kata}-${prev.items.length}`,
            kana: scriptName === 'Katakana' ? extra.kata : extra.hira,
            hira: extra.hira,
            kata: extra.kata,
            romaji: extra.romaji,
            script: scriptName
          });
          return;
        }
        rounds.push({
          script: scriptName,
          tag: roundTag,
          items: chunk.map((p, idx) => ({
            pairId: `${scriptName}-${p.hira}-${p.kata}-${idx}`,
            kana: scriptName === 'Katakana' ? p.kata : p.hira,
            hira: p.hira,
            kata: p.kata,
            romaji: p.romaji,
            script: scriptName
          }))
        });
      });
    };

    if (state.mode === 'hira2kata') {
      makeItemsForScript(baseAligned, 'Hiragana ↔ Katakana', 'Hiragana ↔ Katakana');
    } else if (state.script === 'hiragana') {
      makeItemsForScript(baseAligned, 'Hiragana', 'Hiragana');
    } else if (state.script === 'katakana') {
      makeItemsForScript(baseAligned, 'Katakana', 'Katakana');
    } else {
      // Keep each round single-script so identical romaji ('a', 'ka', etc.) never collide in the same round
      makeItemsForScript(baseAligned, 'Hiragana', 'Hiragana');
      makeItemsForScript(baseAligned, 'Katakana', 'Katakana');
    }

    return rounds;
  }

  function renderRowPicker() {
    const wrap = $('match-row-picker-wrap');
    const container = $('match-row-picker');
    if (state.category !== 'five') {
      wrap.classList.add('hidden');
      return;
    }
    wrap.classList.remove('hidden');
    container.innerHTML = '';

    const groups = getRowGroups();
    const sections = {};
    groups.forEach((g) => {
      if (!sections[g.section]) sections[g.section] = [];
      sections[g.section].push(g);
    });

    Object.entries(sections).forEach(([secTitle, rows]) => {
      const secEl = document.createElement('div');
      secEl.className = 'space-y-2';

      const heading = document.createElement('div');
      heading.className = 'text-xs font-semibold text-base-content/70';
      heading.textContent = secTitle;
      secEl.appendChild(heading);

      const grid = document.createElement('div');
      grid.className = 'match-row-grid';

      rows.forEach((row) => {
        const preview = state.script === 'katakana'
          ? row.pairs.map((p) => p.kata).join('')
          : row.pairs.map((p) => p.hira).join('');
        const isSel = state.selectedRowId === row.id;

        const btn = document.createElement('button');
        btn.type = 'button';
        btn.className = `match-row-btn ${isSel ? 'is-selected' : ''}`;
        btn.innerHTML = `
          <span class="font-kana text-sm font-semibold">${escapeHtml(preview)}</span>
          <span class="font-mono-num text-[11px] opacity-80">${escapeHtml(row.label)}</span>
        `;
        btn.addEventListener('click', () => {
          state.selectedRowId = row.id;
          renderRowPicker();
          updateSetupSummary();
        });
        grid.appendChild(btn);
      });

      secEl.appendChild(grid);
      container.appendChild(secEl);
    });
  }

  function updateSetupSummary() {
    const scriptGroupWrap = $('match-script-group');
    const isHiraKataMode = state.mode === 'hira2kata';
    scriptGroupWrap.classList.toggle('opacity-60', isHiraKataMode);
    document.querySelectorAll('.match-script-opt').forEach((btn) => {
      btn.disabled = isHiraKataMode;
    });

    const mult = !isHiraKataMode && state.script === 'both' ? 2 : 1;
    const catLabels = {
      five: 'Setiap 5 Huruf',
      basic: `Huruf Dasar (${46 * mult})`,
      dakuten: `Dakuten (${25 * mult})`,
      combo: `Kombinasi (${33 * mult})`,
      all: `Semua (${104 * mult})`
    };
    document.querySelectorAll('.match-cat-opt').forEach((btn) => {
      const val = btn.dataset.val;
      if (catLabels[val]) btn.textContent = catLabels[val];
    });

    const previewRounds = buildGameRounds();
    const totalPairs = previewRounds.reduce((acc, r) => acc + r.items.length, 0);
    const totalRounds = previewRounds.length;
    $('match-setup-summary').textContent = `${totalPairs} pasangan · ${totalRounds} ronde · Maks. ${MAX_MISTAKES} kesalahan`;
    $('match-setup-user').textContent = CSIStorage.getCurrentUser() || '-';
  }

  function syncPhaseVisibility() {
    $('match-setup-view').classList.toggle('hidden', state.phase !== 'SETUP');
    $('match-play-view').classList.toggle('hidden', state.phase !== 'PLAYING');
    $('match-gameover-view').classList.toggle('hidden', state.phase !== 'GAME_OVER');
    $('match-victory-view').classList.toggle('hidden', state.phase !== 'VICTORY');
  }

  function startNewGame() {
    clearPendingTimers();
    state.rounds = buildGameRounds();
    state.roundIdx = 0;
    state.totalPairs = state.rounds.reduce((acc, r) => acc + r.items.length, 0);
    state.totalMatched = 0;
    state.mistakes = 0;
    state.wrongLogs = [];
    state.selectedLeftId = null;
    state.selectedRightId = null;
    state.matchedIdsInRound = new Set();
    state.locked = false;
    state.elapsedSec = 0;
    state.phase = 'PLAYING';

    syncPhaseVisibility();
    updateHUD();
    renderCurrentRound();
    startTimer();
  }

  function setGameFeedback(text, tone = 'neutral') {
    const el = $('match-feedback');
    if (!el) return;
    el.textContent = text;
    el.className = 'min-h-[2.5rem] flex items-center justify-center text-sm font-medium text-center px-3 py-2 rounded-lg';
    if (tone === 'ok') {
      el.classList.add('bg-success/10', 'text-success');
    } else if (tone === 'err') {
      el.classList.add('bg-error/10', 'text-error');
    } else {
      el.classList.add('bg-base-200', 'text-base-content/75');
    }
  }

  function updateHUD() {
    const remaining = Math.max(0, MAX_MISTAKES - state.mistakes);
    const hearts = '♥'.repeat(remaining) + '♡'.repeat(MAX_MISTAKES - remaining);

    $('match-hud-title').textContent = `${getCategoryLabel()} · ${getModeLabel()}`;
    $('match-hud-round').textContent = `Ronde ${Math.min(state.roundIdx + 1, state.rounds.length)} / ${state.rounds.length}`;
    $('match-hud-matched').textContent = `Tercocokkan: ${state.totalMatched} / ${state.totalPairs}`;
    $('match-hud-lives').textContent = `${hearts} · Salah: ${state.mistakes} / ${MAX_MISTAKES}`;
    $('match-hud-lives').className = 'match-lives font-mono-num text-sm font-semibold ' +
      (remaining === 1 ? 'text-error' : remaining === 2 ? 'text-secondary' : 'text-primary');
    $('match-hud-timer').textContent = formatTimer(state.elapsedSec);

    const progressEl = $('match-progress-bar');
    progressEl.max = Math.max(1, state.totalPairs);
    progressEl.value = state.totalMatched;
  }

  function getLeftDisplay(item) {
    if (state.mode === 'hira2kata') {
      return { text: item.hira, isKana: true, isAudio: false, speakText: item.hira };
    }
    if (state.mode === 'audio2kana') {
      return { text: 'Putar Suara', isKana: false, isAudio: true, speakText: item.kana };
    }
    return { text: item.kana, isKana: true, isAudio: false, speakText: item.kana };
  }

  function getRightDisplay(item) {
    if (state.mode === 'hira2kata') {
      return { text: item.kata, isKana: true };
    }
    if (state.mode === 'audio2kana') {
      return { text: item.kana, isKana: true };
    }
    return { text: item.romaji, isKana: false };
  }

  function renderCurrentRound() {
    const round = state.rounds[state.roundIdx];
    if (!round) return;

    state.selectedLeftId = null;
    state.selectedRightId = null;
    state.matchedIdsInRound = new Set();
    state.locked = false;

    const roundScriptEl = $('match-round-badge');
    roundScriptEl.textContent = `Ronde ${state.roundIdx + 1}: ${round.tag} (${round.items.length} pasangan)`;

    const leftColTitle = state.mode === 'hira2kata'
      ? 'Hiragana'
      : state.mode === 'audio2kana'
        ? 'Suara (Dengar)'
        : round.tag;
    const rightColTitle = state.mode === 'hira2kata'
      ? 'Katakana'
      : state.mode === 'audio2kana'
        ? round.tag
        : 'Romaji';

    $('match-col-left-title').textContent = leftColTitle;
    $('match-col-right-title').textContent = rightColTitle;

    const leftWrap = $('match-col-left');
    const rightWrap = $('match-col-right');
    leftWrap.innerHTML = '';
    rightWrap.innerHTML = '';

    const leftOrder = shuffle(round.items);
    const rightOrder = shuffle(round.items);

    leftOrder.forEach((item) => {
      const disp = getLeftDisplay(item);
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.dataset.side = 'left';
      btn.dataset.pairId = item.pairId;
      btn.className = 'match-tile';
      btn.setAttribute('aria-pressed', 'false');

      if (disp.isAudio) {
        btn.innerHTML = `
          <span class="match-tile-audio">
            <svg class="w-5 h-5" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
              <polygon points="11 5 6 9 2 9 2 15 6 15 11 19 11 5"></polygon>
              <path d="M15.54 8.46a5 5 0 0 1 0 7.07"></path>
            </svg>
            <span class="text-sm font-semibold">Dengar</span>
          </span>
          <span class="match-tile-check" aria-hidden="true">✓</span>
        `;
      } else {
        btn.innerHTML = `
          <span class="font-kana text-3xl font-bold leading-none">${escapeHtml(disp.text)}</span>
          <span class="match-tile-check" aria-hidden="true">✓</span>
        `;
      }

      btn.addEventListener('click', () => handleTileClick('left', item, btn, disp.speakText));
      leftWrap.appendChild(btn);
    });

    rightOrder.forEach((item) => {
      const disp = getRightDisplay(item);
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.dataset.side = 'right';
      btn.dataset.pairId = item.pairId;
      btn.className = 'match-tile';
      btn.setAttribute('aria-pressed', 'false');

      if (disp.isKana) {
        btn.innerHTML = `
          <span class="font-kana text-3xl font-bold leading-none">${escapeHtml(disp.text)}</span>
          <span class="match-tile-check" aria-hidden="true">✓</span>
        `;
      } else {
        btn.innerHTML = `
          <span class="font-mono-num text-xl font-bold leading-none">${escapeHtml(disp.text)}</span>
          <span class="match-tile-check" aria-hidden="true">✓</span>
        `;
      }

      btn.addEventListener('click', () => handleTileClick('right', item, btn, disp.isKana ? disp.text : null));
      rightWrap.appendChild(btn);
    });

    setGameFeedback('', 'neutral');
    updateHUD();
  }

  function clearSideSelection(side) {
    document.querySelectorAll(`.match-tile[data-side="${side}"]`).forEach((btn) => {
      btn.classList.remove('is-selected');
      btn.setAttribute('aria-pressed', 'false');
    });
  }

  function handleTileClick(side, item, btn, speakText) {
    if (state.phase !== 'PLAYING' || state.locked) return;
    if (state.matchedIdsInRound.has(item.pairId)) return;

    if (speakText && state.mode === 'audio2kana' && side === 'left') {
      KanaAudio.speak(speakText, { rate: 0.88 });
    }

    if (side === 'left') {
      if (state.selectedLeftId === item.pairId) {
        if (state.mode !== 'audio2kana') {
          state.selectedLeftId = null;
          btn.classList.remove('is-selected');
          btn.setAttribute('aria-pressed', 'false');
        }
        return;
      }
      clearSideSelection('left');
      state.selectedLeftId = item.pairId;
      btn.classList.add('is-selected');
      btn.setAttribute('aria-pressed', 'true');
    } else {
      if (state.selectedRightId === item.pairId) {
        state.selectedRightId = null;
        btn.classList.remove('is-selected');
        btn.setAttribute('aria-pressed', 'false');
        return;
      }
      clearSideSelection('right');
      state.selectedRightId = item.pairId;
      btn.classList.add('is-selected');
      btn.setAttribute('aria-pressed', 'true');
    }

    if (state.selectedLeftId && state.selectedRightId) {
      evaluatePair();
    }
  }

  function evaluatePair() {
    const leftId = state.selectedLeftId;
    const rightId = state.selectedRightId;
    const leftBtn = document.querySelector(`.match-tile[data-side="left"][data-pair-id="${CSS.escape(leftId)}"]`);
    const rightBtn = document.querySelector(`.match-tile[data-side="right"][data-pair-id="${CSS.escape(rightId)}"]`);
    const round = state.rounds[state.roundIdx];
    const leftItem = round.items.find((x) => x.pairId === leftId);
    const rightItem = round.items.find((x) => x.pairId === rightId);

    if (leftId === rightId) {
      state.matchedIdsInRound.add(leftId);
      state.totalMatched += 1;
      state.selectedLeftId = null;
      state.selectedRightId = null;

      if (leftBtn) {
        leftBtn.classList.remove('is-selected');
        leftBtn.classList.add('is-matched');
        leftBtn.disabled = true;
      }
      if (rightBtn) {
        rightBtn.classList.remove('is-selected');
        rightBtn.classList.add('is-matched');
        rightBtn.disabled = true;
      }

      if (state.mode !== 'audio2kana' && leftItem) {
        KanaAudio.playSfx('match');
      } else {
        KanaAudio.playSfx('match');
      }

      setGameFeedback(
        `✓ Cocok! ${leftItem.kana} = ${state.mode === 'hira2kata' ? leftItem.kata : leftItem.romaji}`,
        'ok'
      );
      updateHUD();

      // Check round completion
      if (state.matchedIdsInRound.size === round.items.length) {
        if (state.roundIdx + 1 < state.rounds.length) {
          state.locked = true;
          KanaAudio.playSfx('round');
          setGameFeedback(`✓ Ronde ${state.roundIdx + 1} selesai! Menyiapkan ronde berikutnya...`, 'ok');
          state.roundTimeoutId = setTimeout(() => {
            state.roundIdx += 1;
            renderCurrentRound();
          }, 680);
        } else {
          handleVictory();
        }
      }
      return;
    }

    // Wrong match
    state.locked = true;
    state.mistakes += 1;
    KanaAudio.playSfx('wrong');

    const leftDisp = getLeftDisplay(leftItem);
    const rightDisp = getRightDisplay(rightItem);
    const correctRight = getRightDisplay(leftItem);
    state.wrongLogs.push({
      kana: state.mode === 'hira2kata' ? leftItem.hira : leftItem.kana,
      chosen: state.mode === 'audio2kana' ? `Dengar → ${rightDisp.text}` : `${leftDisp.text} → ${rightDisp.text}`,
      expected: state.mode === 'hira2kata'
        ? `${leftItem.hira} = ${leftItem.kata}`
        : `${leftItem.kana} = ${leftItem.romaji}`
    });

    if (leftBtn) leftBtn.classList.add('is-wrong');
    if (rightBtn) rightBtn.classList.add('is-wrong');
    updateHUD();

    if (state.mistakes >= MAX_MISTAKES) {
      setGameFeedback(`✗ Salah (${state.mistakes}/${MAX_MISTAKES}). Kesempatan habis — kembali ke awal!`, 'err');
      state.wrongTimeoutId = setTimeout(() => {
        handleGameOver();
      }, 650);
    } else {
      const leftChances = MAX_MISTAKES - state.mistakes;
      const tauntLine = KanaTaunts ? KanaTaunts.pick('matchWrong') : 'Belum cocok!';
      setGameFeedback(
        `✗ ${tauntLine} (Sisa ${leftChances} nyawa · Jawaban: ${leftItem.kana} = ${correctRight.text})`,
        'err'
      );
      state.wrongTimeoutId = setTimeout(() => {
        if (leftBtn) leftBtn.classList.remove('is-selected', 'is-wrong');
        if (rightBtn) rightBtn.classList.remove('is-selected', 'is-wrong');
        if (leftBtn) leftBtn.setAttribute('aria-pressed', 'false');
        if (rightBtn) rightBtn.setAttribute('aria-pressed', 'false');
        state.selectedLeftId = null;
        state.selectedRightId = null;
        state.locked = false;
      }, 720);
    }
  }

  function handleGameOver() {
    clearPendingTimers();
    state.phase = 'GAME_OVER';
    KanaAudio.playSfx('fail');

    const user = CSIStorage.getCurrentUser();
    CSIStorage.saveMatchResult({
      userName: user,
      categoryLabel: getCategoryLabel(),
      scriptLabel: getScriptLabel(),
      modeLabel: getModeLabel(),
      matched: state.totalMatched,
      total: state.totalPairs,
      mistakes: state.mistakes,
      durationSec: state.elapsedSec,
      won: false
    });

    $('match-go-user').textContent = user || '-';
    $('match-go-meta').textContent = `${getCategoryLabel()} · ${getModeLabel()}`;
    $('match-go-progress').textContent = `${state.totalMatched} / ${state.totalPairs}`;
    $('match-go-round').textContent = `Ronde ${state.roundIdx + 1} / ${state.rounds.length}`;
    $('match-go-time').textContent = formatTimer(state.elapsedSec);

    if (KanaTaunts) {
      const taunt = KanaTaunts.pick('gameOver');
      $('match-go-taunt-quote').textContent = `"${taunt.quote}"`;
      $('match-go-taunt-challenge').textContent = taunt.challenge;
    }

    const list = $('match-go-wrongs');
    list.innerHTML = '';
    state.wrongLogs.forEach((w, idx) => {
      const el = document.createElement('div');
      el.className = 'flex items-center justify-between gap-3 py-1.5 px-3 rounded-lg bg-base-100 border border-error/30 text-xs';
      el.innerHTML = `
        <span class="font-mono-num text-error font-semibold">✗ #${idx + 1}: ${escapeHtml(w.chosen)}</span>
        <span class="font-kana text-sm font-semibold text-primary">Benar: ${escapeHtml(w.expected)}</span>
      `;
      list.appendChild(el);
    });

    syncPhaseVisibility();
  }

  function handleVictory() {
    clearPendingTimers();
    state.phase = 'VICTORY';
    KanaAudio.playSfx('win');

    const user = CSIStorage.getCurrentUser();
    CSIStorage.saveMatchResult({
      userName: user,
      categoryLabel: getCategoryLabel(),
      scriptLabel: getScriptLabel(),
      modeLabel: getModeLabel(),
      matched: state.totalMatched,
      total: state.totalPairs,
      mistakes: state.mistakes,
      durationSec: state.elapsedSec,
      won: true
    });

    const userHistory = CSIStorage.getMatchHistory(user).filter(
      (r) => r.won && r.categoryLabel === getCategoryLabel() && r.modeLabel === getModeLabel()
    );
    const bestTime = userHistory.length
      ? Math.min(...userHistory.map((r) => r.durationSec))
      : state.elapsedSec;

    $('match-win-user').textContent = user || '-';
    $('match-win-meta').textContent = `${getCategoryLabel()} · ${getScriptLabel()} · ${getModeLabel()}`;
    $('match-win-score').textContent = `${state.totalMatched} / ${state.totalPairs}`;
    $('match-win-mistakes').textContent = `${state.mistakes} / ${MAX_MISTAKES}`;
    $('match-win-time').textContent = formatTimer(state.elapsedSec);
    $('match-win-best').textContent = formatTimer(bestTime);

    syncPhaseVisibility();
  }

  function goToSetup() {
    clearPendingTimers();
    state.phase = 'SETUP';
    syncPhaseVisibility();
    renderRowPicker();
    updateSetupSummary();
  }

  function bindEvents() {
    document.querySelectorAll('.match-script-opt').forEach((btn) => {
      btn.addEventListener('click', () => {
        state.script = btn.dataset.val;
        document.querySelectorAll('.match-script-opt').forEach((b) => {
          b.classList.toggle('btn-outline', b !== btn);
        });
        renderRowPicker();
        updateSetupSummary();
      });
    });

    document.querySelectorAll('.match-cat-opt').forEach((btn) => {
      btn.addEventListener('click', () => {
        state.category = btn.dataset.val;
        document.querySelectorAll('.match-cat-opt').forEach((b) => {
          b.classList.toggle('btn-outline', b !== btn);
        });
        renderRowPicker();
        updateSetupSummary();
      });
    });

    document.querySelectorAll('.match-mode-opt').forEach((btn) => {
      btn.addEventListener('click', () => {
        state.mode = btn.dataset.val;
        document.querySelectorAll('.match-mode-opt').forEach((b) => {
          b.classList.toggle('btn-outline', b !== btn);
        });
        renderRowPicker();
        updateSetupSummary();
      });
    });

    $('match-start-btn').addEventListener('click', startNewGame);
    $('match-restart-btn').addEventListener('click', startNewGame);
    $('match-back-setup-btn').addEventListener('click', goToSetup);
    $('match-go-retry-btn').addEventListener('click', startNewGame);
    $('match-go-setup-btn').addEventListener('click', goToSetup);
    $('match-win-retry-btn').addEventListener('click', startNewGame);
    $('match-win-setup-btn').addEventListener('click', goToSetup);
    $('match-win-history-btn').addEventListener('click', () => {
      if (state.onViewHistory) state.onViewHistory();
    });
  }

  function init(opts = {}) {
    state.onViewHistory = opts.onViewHistory || null;
    if (!state.initialized) {
      bindEvents();
      state.initialized = true;
    }
    if (state.phase === 'PLAYING') {
      resumeTimerIfPlaying();
      syncPhaseVisibility();
    } else {
      syncPhaseVisibility();
      renderRowPicker();
      updateSetupSummary();
    }
  }

  return {
    init,
    pauseTimerIfPlaying,
    goToSetup
  };
})();
