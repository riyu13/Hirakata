(() => {
  const { KanaData, KanaAudio, CSIStorage, StrokeUI, MatchGame, ReadingPractice, KanaTaunts } = window;

  let currentScreen = 'flashcard';
  let strokeReady = false;

  // ─── ELEMENT HELPERS ───
  const $ = (id) => document.getElementById(id);

  function formatDateTime(iso) {
    try {
      return new Intl.DateTimeFormat('id-ID', {
        day: '2-digit',
        month: 'short',
        year: 'numeric',
        hour: '2-digit',
        minute: '2-digit'
      }).format(new Date(iso));
    } catch {
      return iso;
    }
  }

  function escapeHtml(str) {
    return String(str)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#39;');
  }

  // ─── AUTH / LOGIN PROFILE FLOW ───
  function syncAuthUI() {
    const user = CSIStorage.getCurrentUser();
    const loginGate = $('login-gate');
    const workspace = $('app-workspace');
    const navUserBtn = $('nav-user-btn');

    if (!user) {
      loginGate.classList.remove('hidden');
      workspace.classList.add('hidden');
      navUserBtn.textContent = 'Masuk';
      renderRecentProfiles($('recent-profiles-wrap'), $('recent-profiles-list'), (chosen) => {
        CSIStorage.setCurrentUser(chosen);
        syncAuthUI();
      });
      setTimeout(() => $('login-name-input').focus(), 50);
    } else {
      loginGate.classList.add('hidden');
      workspace.classList.remove('hidden');
      navUserBtn.textContent = `${user} · Ganti`;
      $('test-setup-user').textContent = user;
      $('write-prog-user').textContent = user;
      updateWritingProgressBar();
      showScreen(currentScreen);
    }
  }

  function renderRecentProfiles(wrapEl, listEl, onPick) {
    const profiles = CSIStorage.getProfiles();
    listEl.innerHTML = '';
    if (!profiles.length) {
      wrapEl.classList.add('hidden');
      return;
    }
    wrapEl.classList.remove('hidden');
    profiles.forEach((name) => {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'btn btn-xs btn-outline btn-primary';
      btn.textContent = name;
      btn.addEventListener('click', () => onPick(name));
      listEl.appendChild(btn);
    });
  }

  $('login-gate-form').addEventListener('submit', (e) => {
    e.preventDefault();
    const raw = $('login-name-input').value.trim();
    const errEl = $('login-gate-error');
    if (raw.length < 2) {
      errEl.textContent = 'Nama minimal terdiri dari 2 karakter.';
      errEl.classList.remove('hidden');
      return;
    }
    errEl.classList.add('hidden');
    CSIStorage.setCurrentUser(raw);
    $('login-name-input').value = '';
    syncAuthUI();
  });

  $('nav-user-btn').addEventListener('click', () => {
    const user = CSIStorage.getCurrentUser();
    if (!user) {
      $('login-name-input').focus();
      return;
    }
    $('modal-name-input').value = user;
    renderRecentProfiles($('modal-profiles-wrap'), $('modal-profiles-list'), (chosen) => {
      CSIStorage.setCurrentUser(chosen);
      $('profile-modal').close();
      syncAuthUI();
    });
    $('profile-modal').showModal();
  });

  $('profile-modal-form').addEventListener('submit', (e) => {
    e.preventDefault();
    const nextName = $('modal-name-input').value.trim();
    if (nextName.length < 2) return;
    CSIStorage.setCurrentUser(nextName);
    $('profile-modal').close();
    syncAuthUI();
  });

  $('modal-cancel-btn').addEventListener('click', () => $('profile-modal').close());
  $('modal-logout-btn').addEventListener('click', () => {
    CSIStorage.logoutUser();
    $('profile-modal').close();
    syncAuthUI();
  });

  const SCREEN_LABELS = {
    flashcard: 'Flashcard',
    table: 'Tabel & Urutan',
    write: 'Latihan Menulis',
    reading: 'Membaca',
    match: 'Game',
    test: 'Tes',
    history: 'Riwayat'
  };

  function setMenuOpen(open) {
    const panel = $('nav-menu-panel');
    const btn = $('nav-menu-btn');
    if (!panel || !btn) return;
    panel.classList.toggle('hidden', !open);
    btn.setAttribute('aria-expanded', open ? 'true' : 'false');
  }

  // ─── SCREEN NAVIGATION ───
  function showScreen(name) {
    if (currentScreen === 'match' && name !== 'match' && MatchGame) {
      MatchGame.pauseTimerIfPlaying();
    }
    if (currentScreen === 'reading' && name !== 'reading' && ReadingPractice) {
      ReadingPractice.pauseIfActive();
    }
    currentScreen = name;
    document.querySelectorAll('.screen').forEach((el) => el.classList.add('hidden'));
    const target = $('screen-' + name);
    if (target) target.classList.remove('hidden');

    const menuLabel = $('nav-menu-label');
    if (menuLabel) {
      menuLabel.textContent = SCREEN_LABELS[name] || 'Menu';
    }

    document.querySelectorAll('.nav-tab').forEach((btn) => {
      const isMatch = btn.dataset.screen === name;
      btn.classList.toggle('is-active', isMatch);
    });

    setMenuOpen(false);

    if (name === 'table') {
      ensureStrokeReady().then(() => {
        buildTables();
        inspectTableChar(selectedTableKana);
      });
    } else if (name === 'write') {
      ensureStrokeReady().then(() => {
        initWriteScreen();
      });
    } else if (name === 'reading' && ReadingPractice) {
      ReadingPractice.init({
        onViewHistory: () => showScreen('history')
      });
    } else if (name === 'match' && MatchGame) {
      MatchGame.init({
        onViewHistory: () => showScreen('history')
      });
    } else if (name === 'test') {
      $('test-setup-user').textContent = CSIStorage.getCurrentUser() || '-';
    } else if (name === 'history') {
      renderHistoryScreen();
    }
  }

  const navMenuBtn = $('nav-menu-btn');
  if (navMenuBtn) {
    navMenuBtn.addEventListener('click', (e) => {
      e.stopPropagation();
      const panel = $('nav-menu-panel');
      const isHidden = panel.classList.contains('hidden');
      setMenuOpen(isHidden);
    });
  }

  document.addEventListener('click', (e) => {
    const wrap = $('nav-menu-wrap');
    if (wrap && !wrap.contains(e.target)) {
      setMenuOpen(false);
    }
  });

  document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape') setMenuOpen(false);
  });

  document.querySelectorAll('.nav-tab').forEach((btn) => {
    btn.addEventListener('click', () => {
      const targetScreen = btn.dataset.screen;
      const label = SCREEN_LABELS[targetScreen] || btn.textContent.trim();
      setMenuOpen(false);
      if (!CSIStorage.getCurrentUser()) {
        currentScreen = targetScreen;
        const menuLabel = $('nav-menu-label');
        if (menuLabel) menuLabel.textContent = label;
        const errEl = $('login-gate-error');
        if (errEl) {
          errEl.textContent = `Masukkan nama Anda terlebih dahulu untuk membuka menu ${label}.`;
          errEl.classList.remove('hidden');
        }
        const nameInp = $('login-name-input');
        if (nameInp) nameInp.focus();
        return;
      }
      showScreen(targetScreen);
    });
  });

  $('brand-link').addEventListener('click', (e) => {
    e.preventDefault();
    if (CSIStorage.getCurrentUser()) showScreen('flashcard');
  });

  async function ensureStrokeReady() {
    if (strokeReady) return;
    await KanaData.loadStrokeBundle();
    strokeReady = true;
  }

  // ─── 1. FLASHCARD SCREEN ───
  let deck = [];
  let deckIdx = 0;
  let isFlipped = false;

  function buildDeck() {
    const useH = $('fc-hiragana').checked;
    const useK = $('fc-katakana').checked;
    const useDaku = $('fc-dakuten').checked;
    const useCombo = $('fc-combo').checked;

    deck = [];
    if (useH) {
      deck.push(...KanaData.HIRAGANA_BASIC.filter((x) => x.k).map((x) => ({ ...x, type: 'Hiragana' })));
      if (useDaku) deck.push(...KanaData.HIRAGANA_DAKU.map((x) => ({ ...x, type: 'Hiragana · Dakuten' })));
      if (useCombo) deck.push(...KanaData.HIRAGANA_COMBO.map((x) => ({ ...x, type: 'Hiragana · Kombinasi' })));
    }
    if (useK) {
      deck.push(...KanaData.KATAKANA_BASIC.filter((x) => x.k).map((x) => ({ ...x, type: 'Katakana' })));
      if (useDaku) deck.push(...KanaData.KATAKANA_DAKU.map((x) => ({ ...x, type: 'Katakana · Dakuten' })));
      if (useCombo) deck.push(...KanaData.KATAKANA_COMBO.map((x) => ({ ...x, type: 'Katakana · Kombinasi' })));
    }

    deckIdx = 0;
    const emptyAlert = $('fc-empty-alert');
    if (!deck.length) {
      emptyAlert.classList.remove('hidden');
      $('fc-progress').textContent = '0 / 0';
      return;
    }
    emptyAlert.classList.add('hidden');
    showCard();
  }

  function showCard() {
    if (!deck.length) return;
    const c = deck[deckIdx];
    $('fc-kana').textContent = c.k;
    $('fc-romaji').textContent = c.r;
    $('fc-badge').textContent = c.type;
    $('fc-badge-back').textContent = c.type;
    $('fc-progress').textContent = `${deckIdx + 1} / ${deck.length}`;
    if (isFlipped) {
      $('fc-card-inner').classList.remove('is-flipped');
      isFlipped = false;
    }
  }

  function flipCard() {
    if (!deck.length) return;
    isFlipped = !isFlipped;
    $('fc-card-inner').classList.toggle('is-flipped', isFlipped);
  }

  function nextCard() {
    if (!deck.length) return;
    deckIdx = (deckIdx + 1) % deck.length;
    showCard();
  }

  function prevCard() {
    if (!deck.length) return;
    deckIdx = (deckIdx - 1 + deck.length) % deck.length;
    showCard();
  }

  function shuffleDeck() {
    for (let i = deck.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [deck[i], deck[j]] = [deck[j], deck[i]];
    }
    deckIdx = 0;
    showCard();
  }

  function playFlashcardAudio() {
    if (!deck.length) return;
    KanaAudio.speak(deck[deckIdx].k);
  }

  ['fc-hiragana', 'fc-katakana', 'fc-dakuten', 'fc-combo'].forEach((id) => {
    $(id).addEventListener('change', buildDeck);
  });
  ['fc-audio-front-btn', 'fc-audio-back-btn', 'fc-audio-action-btn'].forEach((id) => {
    $(id).addEventListener('click', (e) => {
      e.stopPropagation();
      playFlashcardAudio();
    });
  });
  $('fc-card-wrap').addEventListener('click', flipCard);
  $('fc-card-wrap').addEventListener('keydown', (e) => {
    if (e.key === 'Enter' || e.key === ' ') {
      e.preventDefault();
      flipCard();
    }
  });
  $('fc-prev-btn').addEventListener('click', prevCard);
  $('fc-next-btn').addEventListener('click', nextCard);
  $('fc-shuffle-btn').addEventListener('click', shuffleDeck);

  $('fc-view-stroke-btn').addEventListener('click', () => {
    if (!deck.length) return;
    selectedTableKana = deck[deckIdx].k;
    showScreen('table');
  });

  $('fc-practice-write-btn').addEventListener('click', () => {
    if (!deck.length) return;
    jumpToWriteChar(deck[deckIdx].k);
  });

  document.addEventListener('keydown', (e) => {
    if (!CSIStorage.getCurrentUser()) return;
    if (currentScreen === 'flashcard') {
      if (e.key === 'ArrowRight') nextCard();
      if (e.key === 'ArrowLeft') prevCard();
      if (e.key === 's' || e.key === 'S') {
        e.preventDefault();
        playFlashcardAudio();
      }
      if (e.key === ' ' && document.activeElement !== $('fc-card-wrap')) {
        e.preventDefault();
        flipCard();
      }
    } else if (currentScreen === 'test' && !$('test-active').classList.contains('hidden')) {
      if ((e.key === 'r' || e.key === 'R') && curQMode === 'audio2kana' && document.activeElement !== $('test-type-inp')) {
        e.preventDefault();
        playTestAudio(0.88);
      }
    }
  });

  // ─── 2. TABEL & URUTAN PENULISAN SCREEN ───
  let tablesBuilt = false;
  let selectedTableKana = 'あ';
  let tableAnimator = null;

  function buildTables() {
    if (!tablesBuilt) {
      renderTableGrid('grid-hiragana', KanaData.HIRAGANA_BASIC);
      renderTableGrid('grid-hiragana-daku', KanaData.HIRAGANA_DAKU);
      renderTableGrid('grid-hiragana-combo', KanaData.HIRAGANA_COMBO);
      renderTableGrid('grid-katakana', KanaData.KATAKANA_BASIC);
      renderTableGrid('grid-katakana-daku', KanaData.KATAKANA_DAKU);
      renderTableGrid('grid-katakana-combo', KanaData.KATAKANA_COMBO);
      tablesBuilt = true;
    }
    highlightSelectedTableCell();
  }

  function renderTableGrid(gridId, items) {
    const el = $(gridId);
    el.innerHTML = '';
    items.forEach((item) => {
      if (!item.k) {
        const empty = document.createElement('div');
        empty.className = 'h-16 rounded-lg';
        el.appendChild(empty);
        return;
      }
      const strokes = KanaData.getStrokeCount(item.k);
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.dataset.kana = item.k;
      btn.className = 'kana-table-cell flex flex-col items-center justify-center py-2 px-1 rounded-lg border border-base-300 bg-base-100 hover:border-secondary transition-colors cursor-pointer';
      btn.innerHTML = `
        <span class="font-kana text-2xl leading-tight text-primary">${escapeHtml(item.k)}</span>
        <span class="font-mono-num text-[11px] text-base-content/70 mt-0.5">${escapeHtml(item.r)}</span>
        <span class="font-mono-num text-[10px] text-base-content/45">${strokes ? strokes + 'g' : ''}</span>
      `;
      btn.addEventListener('click', () => inspectTableChar(item.k));
      el.appendChild(btn);
    });
  }

  function highlightSelectedTableCell() {
    document.querySelectorAll('.kana-table-cell').forEach((cell) => {
      const isSelected = cell.dataset.kana === selectedTableKana;
      cell.classList.toggle('bg-primary', isSelected);
      cell.classList.toggle('border-primary', isSelected);
      cell.classList.toggle('bg-base-100', !isSelected);
      cell.classList.toggle('border-base-300', !isSelected);

      const spans = cell.querySelectorAll('span');
      if (spans[0]) {
        spans[0].classList.toggle('text-primary-content', isSelected);
        spans[0].classList.toggle('text-primary', !isSelected);
      }
      if (spans[1]) {
        spans[1].classList.toggle('text-primary-content/85', isSelected);
        spans[1].classList.toggle('text-base-content/70', !isSelected);
      }
      if (spans[2]) {
        spans[2].classList.toggle('text-primary-content/65', isSelected);
        spans[2].classList.toggle('text-base-content/45', !isSelected);
      }
    });
  }

  function inspectTableChar(kana) {
    selectedTableKana = kana;
    highlightSelectedTableCell();

    const item = KanaData.findItem(kana) || { k: kana, r: '', type: 'Kana' };
    const totalStrokes = StrokeUI.renderStrokeSteps($('table-stroke-steps'), kana);

    $('table-insp-kana').textContent = item.k;
    $('table-insp-romaji').textContent = item.r;
    $('table-insp-meta').textContent = `${item.type} · ${totalStrokes} goresan`;

    if (tableAnimator) tableAnimator.destroy();
    const speed = parseFloat($('table-anim-speed').value) || 1;
    $('table-anim-pause').textContent = 'Jeda';
    tableAnimator = StrokeUI.createAnimator($('table-animator'), kana, { speed, autoPlay: true });
  }

  document.querySelectorAll('.table-filter-btn').forEach((btn) => {
    btn.addEventListener('click', () => {
      const filter = btn.dataset.tableFilter;
      document.querySelectorAll('.table-filter-btn').forEach((b) => {
        const active = b === btn;
        b.classList.toggle('bg-primary', active);
        b.classList.toggle('text-primary-content', active);
        b.classList.toggle('text-base-content/70', !active);
      });
      document.querySelectorAll('[data-script-section]').forEach((sec) => {
        const script = sec.dataset.scriptSection;
        const show = filter === 'all' || filter === script;
        sec.classList.toggle('hidden', !show);
      });
    });
  });

  $('table-anim-play').addEventListener('click', () => {
    $('table-anim-pause').textContent = 'Jeda';
    if (tableAnimator) tableAnimator.play();
  });
  $('table-anim-pause').addEventListener('click', () => {
    if (!tableAnimator) return;
    const paused = tableAnimator.pauseResume();
    $('table-anim-pause').textContent = paused ? 'Lanjutkan' : 'Jeda';
  });
  $('table-anim-show').addEventListener('click', () => {
    if (tableAnimator) tableAnimator.showAll();
  });
  $('table-anim-speed').addEventListener('change', () => {
    if (!tableAnimator) return;
    const speed = parseFloat($('table-anim-speed').value) || 1;
    tableAnimator = tableAnimator.setSpeed(speed);
  });
  $('table-audio-btn').addEventListener('click', () => {
    KanaAudio.speak(selectedTableKana);
  });
  $('table-go-write-btn').addEventListener('click', () => {
    jumpToWriteChar(selectedTableKana);
  });
  $('write-audio-btn').addEventListener('click', () => {
    if (writePool.length && writePool[writeIdx]) {
      KanaAudio.speak(writePool[writeIdx].k);
    }
  });

  // ─── 3. LATIHAN MENULIS SCREEN ───
  let writeScript = 'Hiragana';
  let writeGroup = 'Dasar';
  let writePool = [];
  let writeIdx = 0;
  let writeMode = 'guided';
  let writeQuizCtrl = null;
  let writeGuideAnim = null;
  let freeCanvasCtrl = null;
  let writeInitialized = false;

  function getWritePool(script, group) {
    if (script === 'Hiragana') {
      if (group === 'Dasar') return KanaData.HIRAGANA_BASIC.filter((x) => x.k);
      if (group === 'Dakuten') return KanaData.HIRAGANA_DAKU;
      return KanaData.HIRAGANA_COMBO;
    }
    if (group === 'Dasar') return KanaData.KATAKANA_BASIC.filter((x) => x.k);
    if (group === 'Dakuten') return KanaData.KATAKANA_DAKU;
    return KanaData.KATAKANA_COMBO;
  }

  function jumpToWriteChar(kana) {
    const item = KanaData.findItem(kana);
    if (item) {
      writeScript = item.script;
      writeGroup = item.group;
      $('write-script-select').value = writeScript;
      $('write-group-select').value = writeGroup;
      writePool = getWritePool(writeScript, writeGroup);
      populateWriteCharSelect();
      const idx = writePool.findIndex((x) => x.k === kana);
      writeIdx = idx >= 0 ? idx : 0;
    }
    showScreen('write');
  }

  function populateWriteCharSelect() {
    const sel = $('write-char-select');
    sel.innerHTML = '';
    writePool.forEach((item, idx) => {
      const opt = document.createElement('option');
      opt.value = String(idx);
      opt.textContent = `${item.k} (${item.r})`;
      sel.appendChild(opt);
    });
    sel.value = String(writeIdx);
  }

  function initWriteScreen() {
    if (!writeInitialized) {
      writePool = getWritePool(writeScript, writeGroup);
      populateWriteCharSelect();
      freeCanvasCtrl = StrokeUI.createFreeCanvas($('write-free-canvas'), {
        brushSize: parseInt($('write-brush-range').value, 10) || 10
      });
      writeInitialized = true;
    }
    loadCurrentWriteChar();
    updateWritingProgressBar();
  }

  function loadCurrentWriteChar() {
    if (!writePool.length) return;
    const item = writePool[writeIdx];
    $('write-char-select').value = String(writeIdx);

    const totalStrokes = StrokeUI.renderStrokeSteps($('write-guide-steps'), item.k);
    $('write-info-kana').textContent = item.k;
    $('write-info-romaji').textContent = item.r;
    $('write-info-meta').textContent = `${writeScript} · ${writeGroup} · ${totalStrokes} goresan`;
    $('write-free-ghost').textContent = item.k;

    if (writeGuideAnim) writeGuideAnim.destroy();
    writeGuideAnim = StrokeUI.createAnimator($('write-guide-animator'), item.k, {
      size: item.k.length > 1 ? 116 : 160,
      autoPlay: false
    });
    writeGuideAnim.showAll();

    updateMasteryBadge(item.k);

    if (writeMode === 'guided') {
      startGuidedForCurrent(item);
    } else if (freeCanvasCtrl) {
      freeCanvasCtrl.clear();
      freeCanvasCtrl.resize();
    }
  }

  function updateMasteryBadge(kana) {
    const user = CSIStorage.getCurrentUser();
    const mastery = CSIStorage.getWritingMastery(user);
    const rec = mastery[kana];
    const el = $('write-mastery-status');
    if (rec) {
      el.className = 'text-xs font-semibold text-success text-right';
      el.textContent = `✓ Dikuasai (${rec.attempts}× latihan)`;
    } else {
      el.className = 'text-xs font-medium text-base-content/60 text-right';
      el.textContent = 'Belum dilatih';
    }
  }

  function updateWritingProgressBar() {
    const user = CSIStorage.getCurrentUser();
    if (!user) return;
    const mastery = CSIStorage.getWritingMastery(user);
    const allChars = KanaData.getAllItems();
    const practicedCount = allChars.filter((item) => Boolean(mastery[item.k])).length;
    $('write-prog-user').textContent = user;
    $('write-prog-count').textContent = `${practicedCount} / ${allChars.length}`;
    $('write-prog-bar').value = practicedCount;
    $('write-prog-bar').max = allChars.length;
  }

  function setWriteFeedback(text, tone) {
    const fb = $('write-feedback');
    fb.textContent = text;
    fb.className = 'min-h-[2.5rem] flex items-center justify-center text-sm font-medium text-center px-3 py-2 rounded-lg';
    if (tone === 'ok') {
      fb.classList.add('bg-success/10', 'text-success');
    } else if (tone === 'err') {
      fb.classList.add('bg-error/10', 'text-error');
    } else {
      fb.classList.add('bg-base-200', 'text-base-content/75');
    }
  }

  function startGuidedForCurrent(item) {
    if (writeQuizCtrl) writeQuizCtrl.destroy();
    const showOutline = $('write-outline-toggle').checked;
    setWriteFeedback('', 'neutral');

    writeQuizCtrl = StrokeUI.createWritingQuiz($('write-quiz-canvas'), item.k, {
      showOutline,
      onProgress: ({ completedStrokes, totalStrokes, mistakes, status }) => {
        $('write-stroke-counter').textContent = `Goresan: ${completedStrokes} / ${totalStrokes}`;
        $('write-mistake-counter').textContent = `Kesalahan: ${mistakes}`;
        if (status === 'correct' && completedStrokes < totalStrokes) {
          setWriteFeedback(`✓ Goresan ${completedStrokes} tepat! Lanjutkan goresan berikutnya.`, 'ok');
        }
      },
      onMistake: ({ strokeNum, mistakes }) => {
        $('write-mistake-counter').textContent = `Kesalahan: ${mistakes}`;
        const tease = KanaTaunts ? KanaTaunts.pick('writeWrong') : 'Urutan atau arah goresan kurang tepat, coba lagi.';
        setWriteFeedback(`✗ Goresan ke-${strokeNum}: ${tease}`, 'err');
      },
      onFinish: ({ totalStrokes, mistakes, accuracy }) => {
        $('write-stroke-counter').textContent = `Goresan: ${totalStrokes} / ${totalStrokes}`;
        const user = CSIStorage.getCurrentUser();
        CSIStorage.markWritingMastered(user, item.k, mistakes);
        updateMasteryBadge(item.k);
        updateWritingProgressBar();
        setWriteFeedback(
          `✓ Selesai menulis "${item.k}" · Akurasi ${accuracy}% · Disimpan ke profil ${user}`,
          'ok'
        );
      }
    });
  }

  $('write-script-select').addEventListener('change', (e) => {
    writeScript = e.target.value;
    writePool = getWritePool(writeScript, writeGroup);
    writeIdx = 0;
    populateWriteCharSelect();
    loadCurrentWriteChar();
  });

  $('write-group-select').addEventListener('change', (e) => {
    writeGroup = e.target.value;
    writePool = getWritePool(writeScript, writeGroup);
    writeIdx = 0;
    populateWriteCharSelect();
    loadCurrentWriteChar();
  });

  $('write-char-select').addEventListener('change', (e) => {
    writeIdx = parseInt(e.target.value, 10) || 0;
    loadCurrentWriteChar();
  });

  $('write-prev-btn').addEventListener('click', () => {
    if (!writePool.length) return;
    writeIdx = (writeIdx - 1 + writePool.length) % writePool.length;
    loadCurrentWriteChar();
  });

  $('write-next-btn').addEventListener('click', () => {
    if (!writePool.length) return;
    writeIdx = (writeIdx + 1) % writePool.length;
    loadCurrentWriteChar();
  });

  $('write-random-btn').addEventListener('click', () => {
    if (!writePool.length) return;
    writeIdx = Math.floor(Math.random() * writePool.length);
    loadCurrentWriteChar();
  });

  document.querySelectorAll('.write-mode-btn').forEach((btn) => {
    btn.addEventListener('click', () => {
      writeMode = btn.dataset.writeMode;
      document.querySelectorAll('.write-mode-btn').forEach((b) => {
        const active = b === btn;
        b.classList.toggle('bg-primary', active);
        b.classList.toggle('text-primary-content', active);
        b.classList.toggle('text-base-content/70', !active);
      });
      $('write-guided-pane').classList.toggle('hidden', writeMode !== 'guided');
      $('write-free-pane').classList.toggle('hidden', writeMode !== 'free');
      loadCurrentWriteChar();
    });
  });

  $('write-outline-toggle').addEventListener('change', (e) => {
    if (writeQuizCtrl) writeQuizCtrl.setOutline(e.target.checked);
  });
  $('write-hint-btn').addEventListener('click', () => {
    if (writeQuizCtrl) writeQuizCtrl.hint();
  });
  $('write-reset-quiz-btn').addEventListener('click', () => {
    if (writePool.length) startGuidedForCurrent(writePool[writeIdx]);
  });
  $('write-preview-play').addEventListener('click', () => {
    if (writeGuideAnim) writeGuideAnim.play();
  });

  $('write-free-ghost-toggle').addEventListener('change', (e) => {
    $('write-free-ghost').classList.toggle('hidden', !e.target.checked);
  });
  $('write-free-grid-toggle').addEventListener('change', (e) => {
    $('write-free-grid').classList.toggle('kana-grid-bg', e.target.checked);
  });
  $('write-brush-range').addEventListener('input', (e) => {
    const val = parseInt(e.target.value, 10) || 10;
    $('write-brush-val').textContent = String(val);
    if (freeCanvasCtrl) freeCanvasCtrl.setBrushSize(val);
  });
  $('write-free-undo').addEventListener('click', () => {
    if (freeCanvasCtrl) freeCanvasCtrl.undo();
  });
  $('write-free-clear').addEventListener('click', () => {
    if (freeCanvasCtrl) freeCanvasCtrl.clear();
  });

  // ─── 4. TES SCREEN ───
  const testCfg = {
    type: 'both',
    level: 'basic',
    qtype: 'kana2romaji',
    anstype: 'multiple',
    count: '20'
  };
  let testQ = [];
  let testIdx = 0;
  let testCorrect = 0;
  let testMissed = [];
  let curQMode = 'kana2romaji';
  let testLocked = false;

  document.querySelectorAll('.setup-opt').forEach((btn) => {
    btn.addEventListener('click', () => {
      const grp = btn.dataset.group;
      document.querySelectorAll(`.setup-opt[data-group="${grp}"]`).forEach((b) => {
        b.classList.add('btn-outline');
      });
      btn.classList.remove('btn-outline');
      testCfg[grp] = btn.dataset.val;
    });
  });

  function buildTestPool() {
    const pool = [];
    const addH = testCfg.type === 'both' || testCfg.type === 'hiragana';
    const addK = testCfg.type === 'both' || testCfg.type === 'katakana';
    const addDaku = testCfg.level === 'dakuten' || testCfg.level === 'all';
    const addCombo = testCfg.level === 'all';

    if (addH) {
      pool.push(...KanaData.HIRAGANA_BASIC.filter((x) => x.k).map((x) => ({ ...x, type: 'Hiragana' })));
      if (addDaku) pool.push(...KanaData.HIRAGANA_DAKU.map((x) => ({ ...x, type: 'Hiragana · Dakuten' })));
      if (addCombo) pool.push(...KanaData.HIRAGANA_COMBO.map((x) => ({ ...x, type: 'Hiragana · Kombinasi' })));
    }
    if (addK) {
      pool.push(...KanaData.KATAKANA_BASIC.filter((x) => x.k).map((x) => ({ ...x, type: 'Katakana' })));
      if (addDaku) pool.push(...KanaData.KATAKANA_DAKU.map((x) => ({ ...x, type: 'Katakana · Dakuten' })));
      if (addCombo) pool.push(...KanaData.KATAKANA_COMBO.map((x) => ({ ...x, type: 'Katakana · Kombinasi' })));
    }
    return pool;
  }

  function startTest() {
    const errEl = $('test-setup-error');
    const pool = buildTestPool();
    if (!pool.length) {
      errEl.textContent = 'Pilih minimal satu jenis karakter.';
      errEl.classList.remove('hidden');
      return;
    }
    errEl.classList.add('hidden');

    for (let i = pool.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [pool[i], pool[j]] = [pool[j], pool[i]];
    }
    const n = testCfg.count === 'all' ? pool.length : Math.min(parseInt(testCfg.count, 10), pool.length);
    testQ = pool.slice(0, n);
    testIdx = 0;
    testCorrect = 0;
    testMissed = [];
    testLocked = false;

    $('test-setup').classList.add('hidden');
    $('test-result').classList.add('hidden');
    $('test-active').classList.remove('hidden');
    showTestQ();
  }

  function getQMode() {
    if (testCfg.qtype === 'mixed') return Math.random() < 0.5 ? 'kana2romaji' : 'romaji2kana';
    return testCfg.qtype;
  }

  function playTestAudio(rate = 0.88) {
    if (testIdx >= testQ.length) return;
    const q = testQ[testIdx];
    const warnEl = $('test-audio-warn');
    warnEl.classList.add('hidden');
    KanaAudio.speak(q.k, {
      rate,
      onNoVoice: (msg) => {
        warnEl.textContent = msg;
        warnEl.classList.remove('hidden');
      }
    });
  }

  function showTestQ() {
    if (testIdx >= testQ.length) {
      showResult();
      return;
    }
    testLocked = false;
    const q = testQ[testIdx];
    curQMode = getQMode();

    $('test-counter').textContent = `Soal ${testIdx + 1} / ${testQ.length}`;
    $('test-score-live').textContent = `Benar: ${testCorrect}`;
    $('progress-fill').value = Math.round((testIdx / testQ.length) * 100);
    $('test-feedback').textContent = '';
    $('test-feedback').className = 'min-h-[1.5rem] text-center text-sm font-medium';

    const display = $('test-q-display');
    const audioBox = $('test-audio-box');
    const label = $('test-q-label');
    const scriptName = q.type.startsWith('Hiragana') ? 'Hiragana' : 'Katakana';

    if (curQMode === 'kana2romaji') {
      display.classList.remove('hidden');
      audioBox.classList.add('hidden');
      label.textContent = 'Apa pelafalan romaji dari karakter ini?';
      display.className = 'font-kana text-7xl font-bold text-primary leading-none';
      display.textContent = q.k;
    } else if (curQMode === 'audio2kana') {
      display.classList.add('hidden');
      audioBox.classList.remove('hidden');
      label.textContent = testCfg.anstype === 'multiple'
        ? `Dengarkan suara lalu pilih karakter ${scriptName} yang tepat:`
        : `Dengarkan suara lalu ketik romaji atau karakter ${scriptName}:`;
      setTimeout(() => playTestAudio(0.88), 120);
    } else {
      display.classList.remove('hidden');
      audioBox.classList.add('hidden');
      label.textContent = 'Karakter mana yang sesuai dengan romaji ini?';
      display.className = 'font-mono-num text-5xl font-bold text-primary leading-none';
      display.textContent = q.r;
    }

    if (testCfg.anstype === 'multiple') {
      $('test-options').classList.remove('hidden');
      $('test-type-wrap').classList.add('hidden');
      renderOptions(q);
    } else {
      $('test-options').classList.add('hidden');
      $('test-type-wrap').classList.remove('hidden');
      const inp = $('test-type-inp');
      inp.value = '';
      if (curQMode === 'kana2romaji') {
        inp.placeholder = 'Ketik romaji...';
      } else if (curQMode === 'audio2kana') {
        inp.placeholder = 'Ketik romaji (contoh: ka) atau kana...';
      } else {
        inp.placeholder = 'Ketik kana (contoh: あ / ア)...';
      }
      inp.className = 'input input-bordered flex-1 font-mono-num bg-base-100 focus:border-primary';
      inp.disabled = false;
      inp.focus();
    }
  }

  function renderOptions(q) {
    const pool = buildTestPool();
    const wrong = pool.filter((x) => x.r !== q.r).sort(() => Math.random() - 0.5).slice(0, 3);
    const choices = [...wrong, q].sort(() => Math.random() - 0.5);
    const wrap = $('test-options');
    wrap.innerHTML = '';

    choices.forEach((c) => {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'test-opt-btn btn btn-outline border-base-300 bg-base-100 hover:border-secondary hover:bg-base-100 h-auto py-4 flex flex-col gap-0.5 text-primary';
      if (curQMode === 'kana2romaji') {
        btn.innerHTML = `<span class="font-mono-num text-xl font-bold">${escapeHtml(c.r)}</span>`;
      } else {
        btn.innerHTML = `<span class="font-kana text-3xl leading-none">${escapeHtml(c.k)}</span>`;
      }
      btn.dataset.romaji = c.r;
      btn.addEventListener('click', () => checkChoice(btn, q));
      wrap.appendChild(btn);
    });
  }

  function checkChoice(btn, q) {
    if (testLocked) return;
    testLocked = true;

    const btns = document.querySelectorAll('.test-opt-btn');
    btns.forEach((b) => {
      b.disabled = true;
      if (b.dataset.romaji === q.r) {
        b.classList.remove('btn-outline', 'border-base-300', 'bg-base-100');
        b.classList.add('btn-success', 'text-white');
      }
    });

    const correct = btn.dataset.romaji === q.r;
    const fb = $('test-feedback');
    if (correct) {
      testCorrect += 1;
      fb.textContent = `✓ Benar! ${q.k} (${q.r})`;
      fb.classList.add('text-success');
    } else {
      btn.classList.remove('btn-outline', 'border-base-300', 'bg-base-100');
      btn.classList.add('btn-error', 'text-white');
      testMissed.push(q);
      const tease = KanaTaunts ? KanaTaunts.pick('testWrong') : 'Salah.';
      fb.textContent = `✗ ${tease} Jawaban benar: ${q.k} (${q.r})`;
      fb.classList.add('text-error');
    }
    setTimeout(() => {
      testIdx += 1;
      showTestQ();
    }, 950);
  }

  function checkTyped() {
    if (testLocked) return;
    const inp = $('test-type-inp');
    const val = inp.value.trim().toLowerCase();
    const q = testQ[testIdx];
    if (!val) return;
    testLocked = true;
    inp.disabled = true;

    const fb = $('test-feedback');
    const romajiVariants = q.r.toLowerCase().split('/').map((s) => s.trim());
    let correct = false;
    if (curQMode === 'kana2romaji') {
      correct = romajiVariants.includes(val);
    } else if (curQMode === 'audio2kana') {
      correct = romajiVariants.includes(val) || val === q.k;
    } else {
      correct = val === q.k;
    }

    if (correct) {
      testCorrect += 1;
      inp.classList.add('input-success');
      fb.textContent = `✓ Benar! ${q.k} (${q.r})`;
      fb.classList.add('text-success');
    } else {
      inp.classList.add('input-error');
      testMissed.push(q);
      const tease = KanaTaunts ? KanaTaunts.pick('testWrong') : 'Salah.';
      fb.textContent = `✗ ${tease} Jawaban benar: ${q.k} (${q.r})`;
      fb.classList.add('text-error');
    }
    setTimeout(() => {
      testIdx += 1;
      showTestQ();
    }, 950);
  }

  $('start-test-btn').addEventListener('click', startTest);
  $('test-audio-play-btn').addEventListener('click', () => playTestAudio(0.88));
  $('test-audio-slow-btn').addEventListener('click', () => playTestAudio(0.65));
  $('test-check-typed-btn').addEventListener('click', checkTyped);
  $('test-type-inp').addEventListener('keydown', (e) => {
    if (e.key === 'Enter') {
      e.preventDefault();
      checkTyped();
    }
  });

  function showResult() {
    $('test-active').classList.add('hidden');
    $('test-result').classList.remove('hidden');
    $('progress-fill').value = 100;

    const pct = Math.round((testCorrect / testQ.length) * 100);
    const typeLabels = { both: 'Hiragana + Katakana', hiragana: 'Hiragana', katakana: 'Katakana' };
    const levelLabels = { basic: 'Dasar', dakuten: '+ Dakuten', all: 'Semua' };
    const modeLabels = {
      kana2romaji: 'Kana → Romaji',
      romaji2kana: 'Romaji → Kana',
      audio2kana: 'Ujian Suara',
      mixed: 'Campur'
    };

    // Save result into browser localStorage
    const saved = CSIStorage.saveTestResult({
      userName: CSIStorage.getCurrentUser(),
      typeLabel: typeLabels[testCfg.type],
      levelLabel: levelLabels[testCfg.level],
      modeLabel: `${modeLabels[testCfg.qtype]} (${testCfg.anstype === 'multiple' ? 'PG' : 'Ketik'})`,
      correct: testCorrect,
      total: testQ.length,
      accuracy: pct,
      missed: testMissed.map((m) => ({ k: m.k, r: m.r }))
    });

    // Retrieve participant name & accumulated browser history directly from localStorage
    const browserUser = CSIStorage.getCurrentUser() || saved.userName;
    const summary = CSIStorage.getUserSummary(browserUser);

    $('result-user-name').textContent = summary.userName;
    $('result-correct').textContent = String(testCorrect);
    $('result-total').textContent = String(testQ.length);
    $('result-kana').textContent = pct >= 80 ? '合格' : pct >= 50 ? '頑張れ' : '練習';
    $('result-title').textContent = pct >= 80 ? 'Luar Biasa!' : pct >= 50 ? 'Masih Nanggung Nih!' : 'Belum Cukup Buat ke Jepang!';
    $('result-meta').textContent = `Akurasi ${pct}% · ${testQ.length} soal · ${saved.typeLabel} (${saved.levelLabel})`;

    const tauntBox = $('result-taunt-box');
    if (tauntBox) {
      if (pct < 80 && KanaTaunts) {
        const taunt = KanaTaunts.pick(pct < 60 ? 'testLow' : 'testMid');
        $('result-taunt-quote').textContent = `"${taunt.quote}"`;
        $('result-taunt-challenge').textContent = taunt.challenge;
        tauntBox.classList.remove('hidden');
      } else {
        tauntBox.classList.add('hidden');
      }
    }

    const ml = $('missed-list');
    ml.innerHTML = '';
    if (!testMissed.length) {
      ml.innerHTML = '<span class="text-sm font-medium text-success">✓ Sempurna! Tidak ada karakter yang salah.</span>';
    } else {
      testMissed.forEach((m) => {
        const chip = document.createElement('button');
        chip.type = 'button';
        chip.className = 'flex flex-col items-center px-3 py-1.5 rounded-lg bg-base-100 border border-error/30 hover:border-secondary transition-colors cursor-pointer';
        chip.title = 'Klik untuk melihat urutan penulisan';
        chip.innerHTML = `<span class="font-kana text-xl text-primary leading-tight">${escapeHtml(m.k)}</span><span class="font-mono-num text-[11px] text-base-content/70">${escapeHtml(m.r)}</span>`;
        chip.addEventListener('click', () => {
          selectedTableKana = m.k;
          showScreen('table');
        });
        ml.appendChild(chip);
      });
    }

    // Populate browser-retrieved history summary card on the result screen
    $('result-browser-owner').textContent = `Profil browser: ${summary.userName}`;
    $('result-stat-total').textContent = String(summary.totalTests);
    $('result-stat-avg').textContent = `${summary.avgAccuracy}%`;
    $('result-stat-best').textContent = `${summary.bestAccuracy}%`;

    const tbody = $('result-recent-tbody');
    tbody.innerHTML = '';
    summary.recentTests.forEach((rec) => {
      const tr = document.createElement('tr');
      tr.innerHTML = `
        <td>${escapeHtml(formatDateTime(rec.dateISO))}</td>
        <td>${escapeHtml(rec.typeLabel)} · ${escapeHtml(rec.levelLabel)}</td>
        <td class="text-right">${rec.correct}/${rec.total}</td>
        <td class="text-right font-semibold ${rec.accuracy >= 80 ? 'text-success' : rec.accuracy >= 50 ? 'text-primary' : 'text-error'}">${rec.accuracy}%</td>
      `;
      tbody.appendChild(tr);
    });
  }

  $('retry-test-btn').addEventListener('click', () => {
    $('test-result').classList.add('hidden');
    startTest();
  });
  $('go-setup-btn').addEventListener('click', () => {
    $('test-result').classList.add('hidden');
    $('test-active').classList.add('hidden');
    $('test-setup').classList.remove('hidden');
  });
  $('result-view-history-btn').addEventListener('click', () => showScreen('history'));

  // ─── 5. RIWAYAT SCREEN ───
  let historyScope = 'current';

  function renderHistoryScreen() {
    const currentUser = CSIStorage.getCurrentUser();
    const records = historyScope === 'current'
      ? CSIStorage.getTestHistory(currentUser)
      : CSIStorage.getAllTestHistory();

    const mastery = CSIStorage.getWritingMastery(currentUser);
    const masteryKeys = Object.keys(mastery);

    const totalTests = records.length;
    const avgAccuracy = totalTests
      ? Math.round(records.reduce((s, r) => s + r.accuracy, 0) / totalTests)
      : 0;
    const bestAccuracy = totalTests
      ? Math.max(...records.map((r) => r.accuracy))
      : 0;

    $('hist-stat-tests').textContent = String(totalTests);
    $('hist-stat-user').textContent = historyScope === 'current' ? `Peserta: ${currentUser}` : 'Semua peserta browser';
    $('hist-stat-avg').textContent = `${avgAccuracy}%`;
    $('hist-stat-best').textContent = `${bestAccuracy}%`;
    $('hist-stat-writing').textContent = String(masteryKeys.length);

    const tbody = $('history-tbody');
    const emptyEl = $('history-empty');
    tbody.innerHTML = '';

    if (!records.length) {
      emptyEl.classList.remove('hidden');
    } else {
      emptyEl.classList.add('hidden');
      records.forEach((rec) => {
        const missedTxt = rec.missed && rec.missed.length
          ? rec.missed.slice(0, 6).map((m) => m.k).join(' ') + (rec.missed.length > 6 ? '…' : '')
          : 'Tidak ada';
        const tr = document.createElement('tr');
        tr.innerHTML = `
          <td class="font-mono-num whitespace-nowrap">${escapeHtml(formatDateTime(rec.dateISO))}</td>
          <td class="font-medium text-primary">${escapeHtml(rec.userName)}</td>
          <td>${escapeHtml(rec.typeLabel)} · ${escapeHtml(rec.levelLabel)}</td>
          <td class="text-base-content/70">${escapeHtml(rec.modeLabel)}</td>
          <td class="text-right font-mono-num">${rec.correct}/${rec.total}</td>
          <td class="text-right font-mono-num font-semibold ${rec.accuracy >= 80 ? 'text-success' : rec.accuracy >= 50 ? 'text-primary' : 'text-error'}">${rec.accuracy}%</td>
          <td class="font-kana text-sm text-base-content/75">${escapeHtml(missedTxt)}</td>
        `;
        tbody.appendChild(tr);
      });
    }

    const matchRecords = historyScope === 'current'
      ? CSIStorage.getMatchHistory(currentUser)
      : CSIStorage.getAllMatchHistory();
    const matchTbody = $('history-match-tbody');
    const matchEmpty = $('history-match-empty');
    matchTbody.innerHTML = '';

    if (!matchRecords.length) {
      matchEmpty.classList.remove('hidden');
    } else {
      matchEmpty.classList.add('hidden');
      matchRecords.forEach((rec) => {
        const mm = String(Math.floor((rec.durationSec || 0) / 60)).padStart(2, '0');
        const ss = String((rec.durationSec || 0) % 60).padStart(2, '0');
        const tr = document.createElement('tr');
        tr.innerHTML = `
          <td class="font-mono-num whitespace-nowrap">${escapeHtml(formatDateTime(rec.dateISO))}</td>
          <td class="font-medium text-primary">${escapeHtml(rec.userName)}</td>
          <td>${escapeHtml(rec.categoryLabel)}</td>
          <td class="text-base-content/70">${escapeHtml(rec.modeLabel)}</td>
          <td class="text-right font-mono-num">${rec.matched}/${rec.total}</td>
          <td class="text-right font-mono-num">${rec.mistakes}/3</td>
          <td class="text-right font-mono-num">${mm}:${ss}</td>
          <td class="font-semibold ${rec.won ? 'text-success' : 'text-error'}">${rec.won ? '✓ Selesai' : '✗ Gagal 3×'}</td>
        `;
        matchTbody.appendChild(tr);
      });
    }

    const readingRecords = historyScope === 'current'
      ? CSIStorage.getReadingHistory(currentUser)
      : CSIStorage.getAllReadingHistory();
    const readingTbody = $('history-reading-tbody');
    const readingEmpty = $('history-reading-empty');
    if (readingTbody && readingEmpty) {
      readingTbody.innerHTML = '';
      if (!readingRecords.length) {
        readingEmpty.classList.remove('hidden');
      } else {
        readingEmpty.classList.add('hidden');
        readingRecords.forEach((rec) => {
          const mm = String(Math.floor((rec.durationSec || 0) / 60)).padStart(2, '0');
          const ss = String((rec.durationSec || 0) % 60).padStart(2, '0');
          const tr = document.createElement('tr');
          tr.innerHTML = `
            <td class="font-mono-num whitespace-nowrap">${escapeHtml(formatDateTime(rec.dateISO))}</td>
            <td class="font-medium text-primary">${escapeHtml(rec.userName)}</td>
            <td>${escapeHtml(rec.passageTitle)}</td>
            <td class="text-base-content/70">${escapeHtml(rec.levelLabel)}</td>
            <td class="text-right font-mono-num">${rec.matched}/${rec.total}</td>
            <td class="text-right font-mono-num font-semibold ${rec.accuracy >= 80 ? 'text-success' : rec.accuracy >= 50 ? 'text-primary' : 'text-error'}">${rec.accuracy}%</td>
            <td class="text-right font-mono-num">${rec.cpm || 0}/mnt</td>
            <td class="text-right font-mono-num">${mm}:${ss}</td>
          `;
          readingTbody.appendChild(tr);
        });
      }
    }

    const writingList = $('history-writing-list');
    writingList.innerHTML = '';
    if (!masteryKeys.length) {
      writingList.innerHTML = '<span class="text-sm text-base-content/60">Belum ada karakter yang selesai dilatih menulis pada mode terpandu.</span>';
    } else {
      masteryKeys.forEach((k) => {
        const info = KanaData.findItem(k);
        const rec = mastery[k];
        const btn = document.createElement('button');
        btn.type = 'button';
        btn.className = 'flex items-center gap-2 px-3 py-1.5 rounded-lg bg-base-200 border border-base-300 hover:border-secondary cursor-pointer';
        btn.innerHTML = `
          <span class="font-kana text-xl text-primary">${escapeHtml(k)}</span>
          <span class="font-mono-num text-xs text-base-content/70">${info ? escapeHtml(info.r) : ''} · ${rec.attempts}×</span>
        `;
        btn.addEventListener('click', () => jumpToWriteChar(k));
        writingList.appendChild(btn);
      });
    }
  }

  document.querySelectorAll('.history-scope-btn').forEach((btn) => {
    btn.addEventListener('click', () => {
      historyScope = btn.dataset.historyScope;
      document.querySelectorAll('.history-scope-btn').forEach((b) => {
        const active = b === btn;
        b.classList.toggle('bg-primary', active);
        b.classList.toggle('text-primary-content', active);
        b.classList.toggle('text-base-content/70', !active);
      });
      renderHistoryScreen();
    });
  });

  $('history-clear-btn').addEventListener('click', () => {
    const user = CSIStorage.getCurrentUser();
    $('clear-history-desc').textContent =
      historyScope === 'current'
        ? `Riwayat tes dan latihan menulis untuk "${user}" di browser ini akan dihapus.`
        : 'Seluruh riwayat tes dan latihan menulis semua peserta di browser ini akan dihapus.';
    $('clear-history-modal').showModal();
  });

  $('clear-cancel-btn').addEventListener('click', () => $('clear-history-modal').close());
  $('clear-confirm-btn').addEventListener('click', () => {
    const user = CSIStorage.getCurrentUser();
    if (historyScope === 'current') {
      CSIStorage.clearTestHistory(user);
      CSIStorage.clearWritingMastery(user);
      CSIStorage.clearMatchHistory(user);
      CSIStorage.clearReadingHistory(user);
    } else {
      CSIStorage.clearTestHistory();
      CSIStorage.clearWritingMastery();
      CSIStorage.clearMatchHistory();
      CSIStorage.clearReadingHistory();
    }
    $('clear-history-modal').close();
    updateWritingProgressBar();
    renderHistoryScreen();
  });

  // ─── INIT ───
  buildDeck();
  syncAuthUI();
})();
