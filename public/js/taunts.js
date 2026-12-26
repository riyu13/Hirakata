window.KanaTaunts = (() => {
  const POOLS = {
    gameOver: [
      {
        quote: 'Haah, gitu doang dek, katanya mau ke Jepang?',
        challenge: 'Tantangan: Ulangi sekarang dan selesaikan ronde ini tanpa salah 1 kali pun!'
      },
      {
        quote: 'Baru 3× salah udah gugur? Paspor Jepang-nya bisa ngambek tuh.',
        challenge: 'Tantangan: Buktikan dalam percobaan berikutnya minimal nyisa 2 nyawa!'
      },
      {
        quote: 'Duh dek, ini baru Hiragana & Katakana lho, belum ketemu Kanji.',
        challenge: 'Tantangan: Gas ulang dari awal dan habiskan semua pasangan sekarang!'
      },
      {
        quote: 'Sakura aja nunggu mekar, masa kamu kalah sama 5 huruf doang?',
        challenge: 'Tantangan: Fokus 10 detik, ulangi ronde, dan klaim kemenangan bersih!'
      },
      {
        quote: 'Katanya siap kerja & liburan di Tokyo, kok disuruh cocokin kana masih nyasar?',
        challenge: 'Tantangan: Tebus kesalahanmu — wajib tembus 100% ronde ini!'
      },
      {
        quote: 'Konbini di Jepang nanti bingung lihat kamu bengong baca label harga.',
        challenge: 'Tantangan: Ulangi dari awal dan selesaikan lebih cepat dari tadi!'
      }
    ],
    matchWrong: [
      'Eits, meleset dek! Katanya mau ke Jepang, masa ini lupa?',
      'Waduh salah! Fokus dulu, nanti salah naik kereta di Shinjuku lho.',
      'Haah, ketuker lagi? Nyawa makin tipis nih, berani tamatin nggak?',
      'Bukan yang itu! Yuk buktikan kamu bukan cuma jago di angan-angan.',
      'Salah tuh! Senpai aja geleng-geleng, ayo tebus di klik berikutnya!'
    ],
    testLow: [
      {
        quote: 'Haah, gitu doang dek, katanya mau ke Jepang?',
        challenge: 'Tantangan: Jangan kabur! Ulangi tes ini sampai tembus minimal 80%.'
      },
      {
        quote: 'Skor segini mah baru nyampe gerbang bandara, belum terbang ke Jepang.',
        challenge: 'Tantangan: Cek karakter yang salah di bawah, lalu balas dendam dengan skor 80%+!'
      },
      {
        quote: 'Aduh dek, papan stasiun Tokyo bisa bikin kamu nyasar kalau begini.',
        challenge: 'Tantangan: Hafalin yang meleset barusan, lalu ulangi tes dan libas semuanya!'
      },
      {
        quote: 'Baru pemanasan kana aja udah kewalahan, yakin kuat lawan Kanji nanti?',
        challenge: 'Tantangan: Ulangi sekarang — target naik minimal 20% dari skor ini!'
      }
    ],
    testMid: [
      {
        quote: 'Lumayan sih, tapi nanggung banget dek! Mau ke Jepang kok cuma setengah hati?',
        challenge: 'Tantangan: Sedikit lagi! Ulangi tes dan tembus 90% biar makin pede.'
      },
      {
        quote: 'Hampir oke, cuma masih ada aja yang selip. Jangan puas di zona nyaman dong!',
        challenge: 'Tantangan: Berani ulangi tanpa 1 kesalahan pun?'
      },
      {
        quote: 'Standar Jepang itu rapi & teliti lho, masih belum cukup kalau segini doang.',
        challenge: 'Tantangan: Sapu bersih semua karakter yang salah di percobaan berikutnya!'
      }
    ],
    testWrong: [
      'Haah, meleset dek! Katanya mau ke Jepang?',
      'Salah tuh! Jangan sampai salah baca menu ramen nanti.',
      'Waduh kepleset! Awas yang berikutnya jangan sampai salah lagi.',
      'Bukan itu! Fokus, Tokyo nggak nunggu orang yang lengah.'
    ],
    writeWrong: [
      'Haah, gitu doang dek, urutan goresannya masih ketuker?',
      'Waduh arahnya nyasar! Huruf Jepang itu butuh rapi, ayo ulangi.',
      'Salah goresan nih! Katanya mau nulis lancar di Jepang, masa kalah sama 1 huruf?',
      'Tarik garisnya yang mantap dong — buktikan goresan berikutnya langsung tepat!'
    ],
    readLow: [
      {
        quote: 'Haah, gitu doang dek, bacanya masih tersendat — katanya mau ngobrol di Jepang?',
        challenge: 'Tantangan: Dengar contoh audionya sekali, lalu baca ulang sampai tembus 80%+!'
      },
      {
        quote: 'Suara masih malu-malu nih, orang Jepang di seberang nggak kedengeran lho.',
        challenge: 'Tantangan: Buka suara lebih lantang dan kejar target baca sampai selesai!'
      },
      {
        quote: 'Baru baca separuh udah berhenti? Semangatnya jangan setengah-setengah dong!',
        challenge: 'Tantangan: Ulangi bacaan ini dari awal dan selesaikan sampai 100%!'
      }
    ]
  };

  const lastPick = {};

  function pick(poolKey) {
    const list = POOLS[poolKey];
    if (!list || !list.length) return '';
    if (list.length === 1) return list[0];
    let idx = Math.floor(Math.random() * list.length);
    if (idx === lastPick[poolKey]) {
      idx = (idx + 1 + Math.floor(Math.random() * (list.length - 1))) % list.length;
    }
    lastPick[poolKey] = idx;
    return list[idx];
  }

  return { pick };
})();
