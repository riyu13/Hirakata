window.KanaData = (() => {
  const HIRAGANA_BASIC = [
    { k: 'あ', r: 'a' }, { k: 'い', r: 'i' }, { k: 'う', r: 'u' }, { k: 'え', r: 'e' }, { k: 'お', r: 'o' },
    { k: 'か', r: 'ka' }, { k: 'き', r: 'ki' }, { k: 'く', r: 'ku' }, { k: 'け', r: 'ke' }, { k: 'こ', r: 'ko' },
    { k: 'さ', r: 'sa' }, { k: 'し', r: 'shi' }, { k: 'す', r: 'su' }, { k: 'せ', r: 'se' }, { k: 'そ', r: 'so' },
    { k: 'た', r: 'ta' }, { k: 'ち', r: 'chi' }, { k: 'つ', r: 'tsu' }, { k: 'て', r: 'te' }, { k: 'と', r: 'to' },
    { k: 'な', r: 'na' }, { k: 'に', r: 'ni' }, { k: 'ぬ', r: 'nu' }, { k: 'ね', r: 'ne' }, { k: 'の', r: 'no' },
    { k: 'は', r: 'ha' }, { k: 'ひ', r: 'hi' }, { k: 'ふ', r: 'fu' }, { k: 'へ', r: 'he' }, { k: 'ほ', r: 'ho' },
    { k: 'ま', r: 'ma' }, { k: 'み', r: 'mi' }, { k: 'む', r: 'mu' }, { k: 'め', r: 'me' }, { k: 'も', r: 'mo' },
    { k: 'や', r: 'ya' }, { k: '', r: '' }, { k: 'ゆ', r: 'yu' }, { k: '', r: '' }, { k: 'よ', r: 'yo' },
    { k: 'ら', r: 'ra' }, { k: 'り', r: 'ri' }, { k: 'る', r: 'ru' }, { k: 'れ', r: 're' }, { k: 'ろ', r: 'ro' },
    { k: 'わ', r: 'wa' }, { k: '', r: '' }, { k: 'を', r: 'wo' }, { k: '', r: '' }, { k: 'ん', r: 'n' }
  ];

  const HIRAGANA_DAKU = [
    { k: 'が', r: 'ga' }, { k: 'ぎ', r: 'gi' }, { k: 'ぐ', r: 'gu' }, { k: 'げ', r: 'ge' }, { k: 'ご', r: 'go' },
    { k: 'ざ', r: 'za' }, { k: 'じ', r: 'ji' }, { k: 'ず', r: 'zu' }, { k: 'ぜ', r: 'ze' }, { k: 'ぞ', r: 'zo' },
    { k: 'だ', r: 'da' }, { k: 'ぢ', r: 'di/ji' }, { k: 'づ', r: 'du/tzu' }, { k: 'で', r: 'de' }, { k: 'ど', r: 'do' },
    { k: 'ば', r: 'ba' }, { k: 'び', r: 'bi' }, { k: 'ぶ', r: 'bu' }, { k: 'べ', r: 'be' }, { k: 'ぼ', r: 'bo' },
    { k: 'ぱ', r: 'pa' }, { k: 'ぴ', r: 'pi' }, { k: 'ぷ', r: 'pu' }, { k: 'ぺ', r: 'pe' }, { k: 'ぽ', r: 'po' }
  ];

  const HIRAGANA_COMBO = [
    { k: 'きゃ', r: 'kya' }, { k: 'きゅ', r: 'kyu' }, { k: 'きょ', r: 'kyo' },
    { k: 'しゃ', r: 'sha' }, { k: 'しゅ', r: 'shu' }, { k: 'しょ', r: 'sho' },
    { k: 'ちゃ', r: 'cha' }, { k: 'ちゅ', r: 'chu' }, { k: 'ちょ', r: 'cho' },
    { k: 'にゃ', r: 'nya' }, { k: 'にゅ', r: 'nyu' }, { k: 'にょ', r: 'nyo' },
    { k: 'ひゃ', r: 'hya' }, { k: 'ひゅ', r: 'hyu' }, { k: 'ひょ', r: 'hyo' },
    { k: 'みゃ', r: 'mya' }, { k: 'みゅ', r: 'myu' }, { k: 'みょ', r: 'myo' },
    { k: 'りゃ', r: 'rya' }, { k: 'りゅ', r: 'ryu' }, { k: 'りょ', r: 'ryo' },
    { k: 'ぎゃ', r: 'gya' }, { k: 'ぎゅ', r: 'gyu' }, { k: 'ぎょ', r: 'gyo' },
    { k: 'じゃ', r: 'ja' }, { k: 'じゅ', r: 'ju' }, { k: 'じょ', r: 'jo' },
    { k: 'びゃ', r: 'bya' }, { k: 'びゅ', r: 'byu' }, { k: 'びょ', r: 'byo' },
    { k: 'ぴゃ', r: 'pya' }, { k: 'ぴゅ', r: 'pyu' }, { k: 'ぴょ', r: 'pyo' }
  ];

  const KATAKANA_BASIC = [
    { k: 'ア', r: 'a' }, { k: 'イ', r: 'i' }, { k: 'ウ', r: 'u' }, { k: 'エ', r: 'e' }, { k: 'オ', r: 'o' },
    { k: 'カ', r: 'ka' }, { k: 'キ', r: 'ki' }, { k: 'ク', r: 'ku' }, { k: 'ケ', r: 'ke' }, { k: 'コ', r: 'ko' },
    { k: 'サ', r: 'sa' }, { k: 'シ', r: 'shi' }, { k: 'ス', r: 'su' }, { k: 'セ', r: 'se' }, { k: 'ソ', r: 'so' },
    { k: 'タ', r: 'ta' }, { k: 'チ', r: 'chi' }, { k: 'ツ', r: 'tsu' }, { k: 'テ', r: 'te' }, { k: 'ト', r: 'to' },
    { k: 'ナ', r: 'na' }, { k: 'ニ', r: 'ni' }, { k: 'ヌ', r: 'nu' }, { k: 'ネ', r: 'ne' }, { k: 'ノ', r: 'no' },
    { k: 'ハ', r: 'ha' }, { k: 'ヒ', r: 'hi' }, { k: 'フ', r: 'fu' }, { k: 'ヘ', r: 'he' }, { k: 'ホ', r: 'ho' },
    { k: 'マ', r: 'ma' }, { k: 'ミ', r: 'mi' }, { k: 'ム', r: 'mu' }, { k: 'メ', r: 'me' }, { k: 'モ', r: 'mo' },
    { k: 'ヤ', r: 'ya' }, { k: '', r: '' }, { k: 'ユ', r: 'yu' }, { k: '', r: '' }, { k: 'ヨ', r: 'yo' },
    { k: 'ラ', r: 'ra' }, { k: 'リ', r: 'ri' }, { k: 'ル', r: 'ru' }, { k: 'レ', r: 're' }, { k: 'ロ', r: 'ro' },
    { k: 'ワ', r: 'wa' }, { k: '', r: '' }, { k: 'ヲ', r: 'wo' }, { k: '', r: '' }, { k: 'ン', r: 'n' }
  ];

  const KATAKANA_DAKU = [
    { k: 'ガ', r: 'ga' }, { k: 'ギ', r: 'gi' }, { k: 'グ', r: 'gu' }, { k: 'ゲ', r: 'ge' }, { k: 'ゴ', r: 'go' },
    { k: 'ザ', r: 'za' }, { k: 'ジ', r: 'ji' }, { k: 'ズ', r: 'zu' }, { k: 'ゼ', r: 'ze' }, { k: 'ゾ', r: 'zo' },
    { k: 'ダ', r: 'da' }, { k: 'ヂ', r: 'di/ji' }, { k: 'ヅ', r: 'du/tzu' }, { k: 'デ', r: 'de' }, { k: 'ド', r: 'do' },
    { k: 'バ', r: 'ba' }, { k: 'ビ', r: 'bi' }, { k: 'ブ', r: 'bu' }, { k: 'ベ', r: 'be' }, { k: 'ボ', r: 'bo' },
    { k: 'パ', r: 'pa' }, { k: 'ピ', r: 'pi' }, { k: 'プ', r: 'pu' }, { k: 'ペ', r: 'pe' }, { k: 'ポ', r: 'po' }
  ];

  const KATAKANA_COMBO = [
    { k: 'キャ', r: 'kya' }, { k: 'キュ', r: 'kyu' }, { k: 'キョ', r: 'kyo' },
    { k: 'シャ', r: 'sha' }, { k: 'シュ', r: 'shu' }, { k: 'ショ', r: 'sho' },
    { k: 'チャ', r: 'cha' }, { k: 'チュ', r: 'chu' }, { k: 'チョ', r: 'cho' },
    { k: 'ニャ', r: 'nya' }, { k: 'ニュ', r: 'nyu' }, { k: 'ニョ', r: 'nyo' },
    { k: 'ヒャ', r: 'hya' }, { k: 'ヒュ', r: 'hyu' }, { k: 'ヒョ', r: 'hyo' },
    { k: 'ミャ', r: 'mya' }, { k: 'ミュ', r: 'myu' }, { k: 'ミョ', r: 'myo' },
    { k: 'リャ', r: 'rya' }, { k: 'リュ', r: 'ryu' }, { k: 'リョ', r: 'ryo' },
    { k: 'ギャ', r: 'gya' }, { k: 'ギュ', r: 'gyu' }, { k: 'ギョ', r: 'gyo' },
    { k: 'ジャ', r: 'ja' }, { k: 'ジュ', r: 'ju' }, { k: 'ジョ', r: 'jo' },
    { k: 'ビャ', r: 'bya' }, { k: 'ビュ', r: 'byu' }, { k: 'ビョ', r: 'byo' },
    { k: 'ピャ', r: 'pya' }, { k: 'ピュ', r: 'pyu' }, { k: 'ピョ', r: 'pyo' }
  ];

  let strokeBundlePromise = null;
  let strokeBundleCache = null;

  async function loadStrokeBundle() {
    if (strokeBundleCache) return strokeBundleCache;
    if (!strokeBundlePromise) {
      strokeBundlePromise = fetch('./public/data/kana-strokes.json')
        .then((res) => {
          if (!res.ok) throw new Error('Gagal memuat data urutan goresan');
          return res.json();
        })
        .then((data) => {
          strokeBundleCache = data;
          return data;
        });
    }
    return strokeBundlePromise;
  }

  function getStrokeCount(kanaStr) {
    if (!strokeBundleCache) return null;
    let total = 0;
    for (const ch of [...kanaStr]) {
      const entry = strokeBundleCache[ch];
      if (!entry) return null;
      total += entry.strokes.length;
    }
    return total;
  }

  function getAllItems() {
    return [
      ...HIRAGANA_BASIC.filter((x) => x.k).map((x) => ({ ...x, script: 'Hiragana', group: 'Dasar', type: 'Hiragana' })),
      ...HIRAGANA_DAKU.map((x) => ({ ...x, script: 'Hiragana', group: 'Dakuten', type: 'Hiragana · Dakuten' })),
      ...HIRAGANA_COMBO.map((x) => ({ ...x, script: 'Hiragana', group: 'Kombinasi', type: 'Hiragana · Kombinasi' })),
      ...KATAKANA_BASIC.filter((x) => x.k).map((x) => ({ ...x, script: 'Katakana', group: 'Dasar', type: 'Katakana' })),
      ...KATAKANA_DAKU.map((x) => ({ ...x, script: 'Katakana', group: 'Dakuten', type: 'Katakana · Dakuten' })),
      ...KATAKANA_COMBO.map((x) => ({ ...x, script: 'Katakana', group: 'Kombinasi', type: 'Katakana · Kombinasi' }))
    ];
  }

  function findItem(kana) {
    return getAllItems().find((item) => item.k === kana) || null;
  }

  return {
    HIRAGANA_BASIC,
    HIRAGANA_DAKU,
    HIRAGANA_COMBO,
    KATAKANA_BASIC,
    KATAKANA_DAKU,
    KATAKANA_COMBO,
    loadStrokeBundle,
    getStrokeBundleSync: () => strokeBundleCache,
    getStrokeCount,
    getAllItems,
    findItem
  };
})();
