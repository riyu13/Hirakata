window.CSIStorage = (() => {
  const KEYS = {
    CURRENT_USER: 'csi_hirakata_current_user',
    PROFILES: 'csi_hirakata_profiles',
    TEST_HISTORY: 'csi_hirakata_test_history',
    WRITING_MASTERY: 'csi_hirakata_writing_mastery',
    MATCH_HISTORY: 'csi_hirakata_match_history',
    READING_HISTORY: 'csi_hirakata_reading_history'
  };

  function safeParse(raw, fallback) {
    if (!raw) return fallback;
    try {
      return JSON.parse(raw);
    } catch {
      return fallback;
    }
  }

  function getCurrentUser() {
    const val = localStorage.getItem(KEYS.CURRENT_USER);
    return val ? val.trim() : '';
  }

  function setCurrentUser(name) {
    const clean = String(name || '').trim().slice(0, 60);
    if (!clean) return '';
    localStorage.setItem(KEYS.CURRENT_USER, clean);
    const profiles = getProfiles().filter((p) => p.toLowerCase() !== clean.toLowerCase());
    profiles.unshift(clean);
    localStorage.setItem(KEYS.PROFILES, JSON.stringify(profiles.slice(0, 12)));
    return clean;
  }

  function logoutUser() {
    localStorage.removeItem(KEYS.CURRENT_USER);
  }

  function getProfiles() {
    return safeParse(localStorage.getItem(KEYS.PROFILES), []);
  }

  function getAllTestHistory() {
    return safeParse(localStorage.getItem(KEYS.TEST_HISTORY), []);
  }

  function getTestHistory(userName) {
    const all = getAllTestHistory();
    if (!userName) return all;
    return all.filter((r) => (r.userName || '').toLowerCase() === userName.toLowerCase());
  }

  function saveTestResult(entry) {
    const all = getAllTestHistory();
    const userFromBrowser = getCurrentUser() || 'Peserta';
    const record = {
      id: Date.now().toString(36) + Math.random().toString(36).slice(2, 6),
      userName: entry.userName || userFromBrowser,
      dateISO: new Date().toISOString(),
      typeLabel: entry.typeLabel,
      levelLabel: entry.levelLabel,
      modeLabel: entry.modeLabel,
      correct: entry.correct,
      total: entry.total,
      accuracy: entry.accuracy,
      missed: entry.missed || []
    };
    all.unshift(record);
    localStorage.setItem(KEYS.TEST_HISTORY, JSON.stringify(all.slice(0, 100)));
    return record;
  }

  function clearTestHistory(userName) {
    if (!userName) {
      localStorage.removeItem(KEYS.TEST_HISTORY);
      return;
    }
    const remaining = getAllTestHistory().filter(
      (r) => (r.userName || '').toLowerCase() !== userName.toLowerCase()
    );
    localStorage.setItem(KEYS.TEST_HISTORY, JSON.stringify(remaining));
  }

  function getAllWritingMastery() {
    return safeParse(localStorage.getItem(KEYS.WRITING_MASTERY), {});
  }

  function getWritingMastery(userName) {
    const all = getAllWritingMastery();
    const key = (userName || getCurrentUser() || 'Peserta').toLowerCase();
    return all[key] || {};
  }

  function markWritingMastered(userName, kana, mistakes) {
    const all = getAllWritingMastery();
    const key = (userName || getCurrentUser() || 'Peserta').toLowerCase();
    if (!all[key]) all[key] = {};
    const prev = all[key][kana] || { attempts: 0, bestMistakes: 999 };
    all[key][kana] = {
      attempts: prev.attempts + 1,
      bestMistakes: Math.min(prev.bestMistakes, mistakes),
      lastPracticedAt: new Date().toISOString()
    };
    localStorage.setItem(KEYS.WRITING_MASTERY, JSON.stringify(all));
    return all[key][kana];
  }

  function clearWritingMastery(userName) {
    if (!userName) {
      localStorage.removeItem(KEYS.WRITING_MASTERY);
      return;
    }
    const all = getAllWritingMastery();
    delete all[userName.toLowerCase()];
    localStorage.setItem(KEYS.WRITING_MASTERY, JSON.stringify(all));
  }

  function getUserSummary(userName) {
    const tests = getTestHistory(userName);
    const mastery = getWritingMastery(userName);
    const masteredKeys = Object.keys(mastery);
    const totalTests = tests.length;
    const avgAccuracy = totalTests
      ? Math.round(tests.reduce((acc, item) => acc + item.accuracy, 0) / totalTests)
      : 0;
    const bestAccuracy = totalTests
      ? Math.max(...tests.map((item) => item.accuracy))
      : 0;
    return {
      userName: userName || getCurrentUser() || 'Peserta',
      totalTests,
      avgAccuracy,
      bestAccuracy,
      masteredCount: masteredKeys.length,
      recentTests: tests.slice(0, 5),
      mastery
    };
  }

  function getAllMatchHistory() {
    return safeParse(localStorage.getItem(KEYS.MATCH_HISTORY), []);
  }

  function getMatchHistory(userName) {
    const all = getAllMatchHistory();
    if (!userName) return all;
    return all.filter((r) => (r.userName || '').toLowerCase() === userName.toLowerCase());
  }

  function saveMatchResult(entry) {
    const all = getAllMatchHistory();
    const userFromBrowser = getCurrentUser() || 'Peserta';
    const record = {
      id: Date.now().toString(36) + Math.random().toString(36).slice(2, 6),
      userName: entry.userName || userFromBrowser,
      dateISO: new Date().toISOString(),
      categoryLabel: entry.categoryLabel,
      scriptLabel: entry.scriptLabel,
      modeLabel: entry.modeLabel,
      matched: entry.matched,
      total: entry.total,
      mistakes: entry.mistakes,
      durationSec: entry.durationSec,
      won: Boolean(entry.won)
    };
    all.unshift(record);
    localStorage.setItem(KEYS.MATCH_HISTORY, JSON.stringify(all.slice(0, 100)));
    return record;
  }

  function clearMatchHistory(userName) {
    if (!userName) {
      localStorage.removeItem(KEYS.MATCH_HISTORY);
      return;
    }
    const remaining = getAllMatchHistory().filter(
      (r) => (r.userName || '').toLowerCase() !== userName.toLowerCase()
    );
    localStorage.setItem(KEYS.MATCH_HISTORY, JSON.stringify(remaining));
  }

  function getAllReadingHistory() {
    return safeParse(localStorage.getItem(KEYS.READING_HISTORY), []);
  }

  function getReadingHistory(userName) {
    const all = getAllReadingHistory();
    if (!userName) return all;
    return all.filter((r) => (r.userName || '').toLowerCase() === userName.toLowerCase());
  }

  function saveReadingResult(entry) {
    const all = getAllReadingHistory();
    const userFromBrowser = getCurrentUser() || 'Peserta';
    const record = {
      id: Date.now().toString(36) + Math.random().toString(36).slice(2, 6),
      userName: entry.userName || userFromBrowser,
      dateISO: new Date().toISOString(),
      passageTitle: entry.passageTitle,
      levelLabel: entry.levelLabel,
      matched: entry.matched,
      total: entry.total,
      charsRead: entry.charsRead || 0,
      accuracy: entry.accuracy,
      durationSec: entry.durationSec || 0,
      cpm: entry.cpm || 0
    };
    all.unshift(record);
    localStorage.setItem(KEYS.READING_HISTORY, JSON.stringify(all.slice(0, 100)));
    return record;
  }

  function clearReadingHistory(userName) {
    if (!userName) {
      localStorage.removeItem(KEYS.READING_HISTORY);
      return;
    }
    const remaining = getAllReadingHistory().filter(
      (r) => (r.userName || '').toLowerCase() !== userName.toLowerCase()
    );
    localStorage.setItem(KEYS.READING_HISTORY, JSON.stringify(remaining));
  }

  return {
    getCurrentUser,
    setCurrentUser,
    logoutUser,
    getProfiles,
    getAllTestHistory,
    getTestHistory,
    saveTestResult,
    clearTestHistory,
    getWritingMastery,
    markWritingMastered,
    clearWritingMastery,
    getAllMatchHistory,
    getMatchHistory,
    saveMatchResult,
    clearMatchHistory,
    getAllReadingHistory,
    getReadingHistory,
    saveReadingResult,
    clearReadingHistory,
    getUserSummary
  };
})();
