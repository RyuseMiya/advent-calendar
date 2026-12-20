/* 枕元の絵本 */
(function () {
  "use strict";

  const BOOKS = [
    {
      id: "s19a",
      titleBefore: "しろいかげ",
      titleAfter: "あかいてぶくろ",
      leaves: {
        steps:  { front: "ざく、ざく、ざく。足音が、女の子を追いかけます。", back: "どんどん、近づいてきます。" },
        shadow: { front: "ふりむくと、白くて大きな影が、手をのばしていました。", back: "女の子は、思わず声をあげました。" },
        mouth:  { front: "影は、口を大きくあけて、", back: "女の子を、ひとのみにしてしまいました。" },
        glove:  { front: "雪の上に、赤い手ぶくろがひとつ、落ちています。", back: "女の子のすがたは、もう見えません。" }
      },
      start: ["steps", "shadow", "mouth", "glove"],
      eat: "mouth",
      answer: ["glove", "steps", "shadow"],
      near: [
        { order: ["steps", "shadow", "glove"], text: "最後に、女の子がいなくなってしまう。まだ、こわい夢のままだ。" }
      ],
      hint: "「手ぶくろは、いつ落としたのでしょう」",
      lastPage: ["「おとしもの、ですよ」", "大きな手が、赤い手ぶくろを、そっとはめてくれました。"],
      morning: ["朝。なんだか、とてもいい夢を見た気がする。", "枕元の絵本が、1枚だけ薄くなっている。題名は『あかいてぶくろ』。", "枕元で、謎の動物が、指をくわえて眠っている。"]
    },
    {
      id: "s19b",
      titleBefore: "くらいいえ",
      titleAfter: "ないしょのよる",
      leaves: {
        dark:  { front: "家に帰ると、明かりがぜんぶ消えていました。", back: "「ただいま」と言っても、返事がありません。" },
        eyes:  { front: "くらやみの中で、たくさんの目が、こちらを見ています。", back: "くすくす、と小さな声がしました。" },
        fire:  { front: "みんなで、ゆれる火をかこみます。", back: "ナイフが、きらりと光りました。" },
        door:  { front: "女の子は、にげようとしました。", back: "でも、とびらは、もう開きません。" },
        jump:  { front: "「せーの」", back: "いっせいに、とびついてきました。" }
      },
      start: ["dark", "eyes", "fire", "door", "jump"],
      eat: "door",
      answer: ["dark", "eyes", "jump", "fire"],
      near: [
        { order: ["dark", "eyes", "fire", "jump"], text: "とびついてくる前に、みんなもう集まっている。どこか、話がつながらない。" }
      ],
      hint: "「ナイフは、何を切るものでしょう」",
      lastPage: ["「メリークリスマス！」", "ケーキは、みんなの数に切り分けられました。女の子のぶんは、いちばん大きいひと切れです。"],
      morning: ["朝。また、いい夢を見た気がする。", "絵本は、また1枚薄くなっている。題名は『ないしょのよる』。", "謎の動物は、まだ、すやすや眠っている。"]
    }
  ];

  const WORDS = {
    sleep: "布団に入って、絵本をひらいた。\n……いつのまにか、眠ってしまった。",
    sniff: "謎の動物が、絵本のにおいをかいでいる。1枚だけなら、食べてくれそうだ。",
    rule: "1枚食べると、表と裏がいっしょに消える。残りは、好きな順に並べられる。",
    which: "どの紙を、食べてもらう？",
    order: "残りの紙を、読む順に押す。",
    chew: "もぐもぐ……",
    spit: "もぐもぐ……ぺっ。おいしくなかったらしい。まだ、こわい夢のままだ。",
    gap: "満足そうな顔をしている。でも、話がうまくつながらない。",
    memo: "ボタ助が、メモを1枚持ってきた。",
    star: "星のかけらを、ひとつ見つけた。",
    end: "おしまい"
  };

  // 絵の名前。紙は [もとの絵, 明るい絵, 光のさす所（横、縦の割合）]
  const ART = {
    s19a: {
      cover: ["a-9", "a-10"], color: ["a1", "a2"], bed: "-1", sniff: "-3", room: "-12", last: "a-8",
      steps: ["a-1", "a-5", .11, .34], shadow: ["a-2", "a-6", .91, .5], mouth: ["a-3"], glove: ["a-4", "a-7", .73, .42]
    },
    s19b: {
      cover: ["b-11", "b-12"], color: ["b1", "b2"], bed: "-15", sniff: "-4", room: "-13", last: "b-10",
      dark: ["b-1", "b-6", .5, .92], eyes: ["b-2", "b-7", .54, .62], fire: ["b-3", "b-8", .5, .46], door: ["b-4"], jump: ["b-5", "b-9", .5, .5]
    }
  };
  const MATE = { wait: "-5", hold: "-6", chew: ["-7", "-8"], spit: "-9", glad: "-10", memo: "-11", sleep: "-14" };

  function src(name) { return "img/s19" + name + ".svg"; }

  function same(a, b) { return a.length === b.length && a.every((x, i) => x === b[i]); }

  // 食べた紙と、並べた順番から、どうなるかを決める
  function judge(book, eat, order) {
    if (eat !== book.eat) return { good: false, eaten: false, text: WORDS.spit };
    if (same(order, book.answer)) return { good: true, eaten: true, text: "" };
    const near = book.near.find(x => same(x.order, order));
    return { good: false, eaten: true, text: near ? near.text : WORDS.gap };
  }

  const STYLE = `
html.playing, html.playing body { overflow: hidden; overscroll-behavior: none; }
.game.n-game { touch-action: manipulation; }
.n-root { position: fixed; z-index: 1; left: 0; right: 0; top: 0; bottom: 0; max-width: 480px; margin: 0 auto; display: flex; flex-direction: column; overflow: hidden; background: var(--yoru); -webkit-user-select: none; user-select: none; -webkit-touch-callout: none; transition: background-color .6s; }
.n-root [hidden] { display: none !important; }
.n-mezame { background: #ABCAD8; }
.n-sora { position: absolute; left: 0; right: 0; top: 0; bottom: 0; opacity: 0; background: center bottom / cover no-repeat; pointer-events: none; }
.n-yoru { background-color: #10152B; background-image: url(img/s19-16.svg); }
.n-ake { background-color: #82587F; background-image: url(img/s19-18.svg); transition: opacity 1.3s; }
.n-hiru { background-color: #F6CF87; background-image: url(img/s19-17.svg); transition: opacity 1.3s; }
.n-asa { background-color: #ABCAD8; background-image: url(img/s19-19.svg); }
.n-yume .n-yoru, .n-mezame .n-asa { opacity: 1; }
.n-bar { position: relative; z-index: 4; flex: none; display: flex; align-items: center; justify-content: space-between; min-height: 56px; padding: 4px 12px; }
.n-heya .n-bar, .n-mezame .n-bar { position: absolute; left: 0; right: 0; top: 0; }
.n-bar .ask-rule { background: #F8D68C; }
.n-stage { position: relative; z-index: 2; flex: 1; min-height: 0; display: flex; flex-direction: column; }
.n-root .foot { position: relative; flex: none; background: none; }
.n-maku { position: absolute; z-index: 9; left: 0; right: 0; top: 0; bottom: 0; opacity: 0; pointer-events: none; transition: opacity .6s; }
.n-shut { opacity: 1; pointer-events: auto; }
@keyframes n-deru { from { opacity: 0; } }

/* 絵と文の場面 */
.n-scene { flex: 1; min-height: 0; display: flex; flex-direction: column; overflow-y: auto; }
.n-scene .scene { flex: none; max-height: 46vh; max-height: max(190px, 100svh - 300px); object-fit: cover; object-position: 50% 70%; }
.n-scene .lead { flex: none; }
.n-yume .n-scene .scene, .n-yume .n-scene .lead, .n-mezame .n-scene > * { animation: n-deru .6s backwards; }
.n-tana { flex: none; min-height: 0; overflow: hidden; display: flex; align-items: center; justify-content: center; width: 100%; aspect-ratio: 400 / 280; max-height: 46vh; max-height: max(190px, 100svh - 300px); background: linear-gradient(#C6CFCF 0 58%, #E9E4D8 58% 61%, #C9B98C 61%); }
.n-hoshi { background: #2A3952; }
.n-hoshi img { width: auto; height: 100%; min-height: 0; animation: n-hoshi .7s .15s backwards cubic-bezier(.3, 1.5, .5, 1); }
@keyframes n-hoshi { from { opacity: 0; transform: scale(.4); } }

/* 絵本 */
.n-yomu { flex: 1; min-height: 0; display: flex; flex-direction: column; }
.n-book { flex: 1; min-height: 0; display: flex; align-items: center; justify-content: center; padding: 0 0 12px; cursor: pointer; touch-action: manipulation; }
.n-stack { position: relative; width: calc(100% - 44px); max-width: 410px; height: 100%; max-height: 150vw; max-height: calc((min(100vw, 480px) - 44px) * 1.38); animation: n-deru .5s; }
.n-shita { position: absolute; left: 0; top: 0; width: 100%; height: 100%; clip-path: var(--kiri); background: #232B48; transition: opacity .25s, background-color .6s; }
.n-s1 { transform: translate(4px, 4px); }
.n-s2 { transform: translate(8px, 8px); background: #1B2240; }
.n-s3 { transform: translate(12px, 12px); background: #232B48; }
.n-shiro .n-s1, .n-shiro .n-s3 { background: #EFDDB8; }
.n-shiro .n-s2 { background: #DCC594; }
.n-sheet { position: absolute; left: 0; top: 0; width: 100%; height: 100%; }
.n-ura { animation: n-ura .17s ease-in forwards; }
.n-omote { animation: n-omote .19s ease-out; }
.n-saru { z-index: 2; transform-origin: 0 50%; animation: n-saru .4s cubic-bezier(.45, .05, .75, .6) forwards; pointer-events: none; }
@keyframes n-ura { to { transform: scaleX(.02) skewY(4deg); } }
@keyframes n-omote { from { transform: scaleX(.02) skewY(-4deg); } }
@keyframes n-saru { to { transform: scaleX(.02) skewY(-9deg); } }
.n-saru::after { content: ""; position: absolute; left: 0; right: 0; top: 0; bottom: 0; background: #0B0F1F; clip-path: var(--kiri); opacity: .34; animation: n-kage .4s; }
@keyframes n-kage { from { opacity: 0; } }
.n-face { position: absolute; left: 0; top: 0; width: 100%; height: 100%; display: flex; flex-direction: column; padding: 14px 14px 10px; overflow: hidden; clip-path: var(--kiri); }
.n-kurai { background: #2D3654; color: #E2E7F4; }
.n-akarui { background: #FFF8E8; color: var(--sumi); }
.n-face > img { flex: 0 1 auto; width: 100%; min-height: 0; aspect-ratio: 4 / 3; object-fit: cover; object-position: 50% 40%; }
.n-bun { flex: 1 0 auto; display: flex; flex-direction: column; align-items: center; justify-content: center; padding: 8px 2px 4px; font-size: 20px; font-size: clamp(17px, 5.3vw, 22px); line-height: 1.75; text-align: center; }
.n-bun p + p { margin-top: 4px; }
.n-saigo .n-bun { font-size: 18px; font-size: clamp(16px, 4.8vw, 20px); line-height: 1.6; }
.n-owari { align-self: center; margin-top: 6px; color: #A2382E; font-size: 17px; letter-spacing: .2em; text-indent: .2em; }
.n-ato { opacity: 0; transition: opacity .7s; }
.n-deta { opacity: 1; }

/* 光がさして、絵が明るくなる */
.n-hikari { position: absolute; left: 0; top: 0; width: 100%; height: 100%; clip-path: circle(0px at var(--x, 50%) var(--y, 30%)); }
.n-hikari.n-on { clip-path: circle(var(--r, 900px) at var(--x, 50%) var(--y, 30%)); transition: clip-path 1.1s .035s cubic-bezier(.45, 0, .5, 1); }
.n-wa.n-on { clip-path: circle(calc(var(--r, 900px) + 12px) at var(--x, 50%) var(--y, 30%)); transition-delay: 0s; }
.n-wa::before { content: ""; position: absolute; left: 0; right: 0; top: 0; bottom: 0; background: #FFE29A; clip-path: var(--kiri); }
.n-hikari.n-ima { transition: none; }

/* 表紙 */
.n-cover { align-items: center; justify-content: center; padding: 26px 22px 26px 34px; background: var(--c); color: var(--m); }
.n-cover::before { content: ""; position: absolute; left: 0; top: 0; bottom: 0; width: 5.5%; background: rgba(0, 0, 0, .2); }
.n-cover::after { content: ""; position: absolute; left: 9%; right: 4%; top: 3%; bottom: 3%; border: 3px solid var(--f); }
.n-dai { flex: none; position: relative; z-index: 1; margin-bottom: 7%; padding: .42em .7em; background: var(--f); font-size: 26px; font-size: clamp(22px, 7vw, 31px); line-height: 1.2; letter-spacing: .08em; text-indent: .08em; white-space: nowrap; }
.n-cover > img { width: 76%; aspect-ratio: 1 / 1; object-fit: contain; }
.n-a1 { --c: #1C2840; --f: #3A4A68; --m: #DCE3F0; }
.n-a2 { --c: #B9402F; --f: #F3D9B4; --m: #2B2B2B; }
.n-b1 { --c: #211C33; --f: #423A5C; --m: #E0DAF0; }
.n-b2 { --c: #37604F; --f: #F2CF86; --m: #2B2B2B; }
/* 閉じた絵本。紙が1枚ぬけて、薄くなる */
.n-hon { position: relative; height: 76%; aspect-ratio: 78 / 92; margin: 0 12px 0 0; margin-left: max(0px, 164px - 40vw); background: #8A7F68; box-shadow: 3px 2px 0 #F3EAD6, 4px 3px 0 #B7A98B, 7px 5px 0 #F3EAD6, 8px 6px 0 #B7A98B, 11px 8px 0 #F3EAD6, 12px 9px 0 #B7A98B, 15px 11px 0 #F3EAD6, 16px 12px 0 #B7A98B; transition: box-shadow .9s; }
.n-usui { box-shadow: 3px 2px 0 #F3EAD6, 4px 3px 0 #B7A98B, 7px 5px 0 #F3EAD6, 8px 6px 0 #B7A98B, 11px 8px 0 #F3EAD6, 12px 9px 0 #B7A98B; }
.n-hon .n-cover { padding: 8px 5px 8px 12px; clip-path: none; }
.n-hon .n-cover::after { border-width: 2px; }
.n-hon .n-dai { font-size: 16px; padding: .3em .25em; letter-spacing: 0; text-indent: 0; }

/* 紙を選ぶ、並べる */
.n-nazo { flex: 1; min-height: 0; display: flex; flex-direction: column; animation: n-deru .35s; }
.n-guide { flex: none; padding: 0 18px 8px; color: #F3EFE6; font-size: 17px; line-height: 1.5; text-align: center; text-wrap: balance; }
.n-list { flex: 1; min-height: 0; display: flex; flex-direction: column; padding: 2px 12px; overflow-y: auto; overscroll-behavior: contain; touch-action: pan-y; }
.n-cards { margin: auto 0; display: flex; flex-direction: column; gap: 7px; }
.n-card { --h: clamp(68px, (100vh - 214px) / var(--n, 5) - 7px, 98px); position: relative; flex: none; display: flex; align-items: center; gap: 10px; width: 100%; min-height: var(--h); padding: 0 0 0 7px; background: #35405F; color: #EEF1F9; line-height: 1.4; text-align: left; clip-path: var(--kiri); transition: transform .13s ease-in; }
@supports (height: 1svh) { .n-card { --h: clamp(68px, (100svh - 214px) / var(--n, 5) - 7px, 98px); } }
.n-card:active { background: #3E4A6D; }
.n-kami { flex: 1; min-width: 0; display: flex; align-items: center; gap: 10px; }
.n-kami img { flex: none; width: calc((var(--h) - 12px) * 1.3333); max-width: 104px; height: calc(var(--h) - 12px); max-height: 78px; object-fit: cover; }
.n-tx { display: block; flex: 1; min-width: 0; font-size: 17px; }
.n-tab { flex: none; align-self: stretch; display: flex; align-items: center; justify-content: center; width: 33px; background: #51608A; color: #FFFFFF; font-size: 16px; line-height: 1; white-space: nowrap; writing-mode: vertical-rl; }
.n-mekuri { transform: scaleY(.05); }
.n-sode { background: #28324F; }
.n-sode .n-tx { padding-left: 12px; }
.n-erabu .n-card { box-shadow: inset 0 0 0 4px var(--akari); }
.n-erabu .n-tab { visibility: hidden; }
.n-erabu .n-mate { animation: n-yure .7s ease-in-out infinite alternate; }
@keyframes n-yure { from { transform: rotate(-4deg); } to { transform: rotate(4deg) translateY(-3px); } }
.n-both { min-height: 0; padding: 7px 10px 7px 8px; background: #28324F; }
.n-both:active { background: #35405F; }
.n-mini { position: relative; flex: none; align-self: flex-start; width: 64px; height: 50px; margin-top: 2px; }
.n-mini img { width: 100%; height: 100%; object-fit: cover; opacity: .62; }
.n-ban { position: absolute; left: -2px; top: -3px; display: flex; align-items: center; justify-content: center; width: 27px; height: 27px; border: 2px dashed #B8C2D8; border-radius: 50%; background: #28324F; color: var(--sumi); font: 700 17px/1 "Hiragino Sans", "Yu Gothic", "Noto Sans CJK JP", sans-serif; }
.n-both .n-tx { flex: none; font-size: 16px; line-height: 1.42; }
.n-tx + .n-tx { margin-top: 4px; padding-top: 4px; border-top: 1px solid #55648C; }
.n-ts { flex: 1; min-width: 0; }
.n-oita { background: #46547C; }
.n-oita:active { background: #51608A; }
.n-oita .n-mini img { opacity: 1; }
.n-oita .n-ban { border: 2px solid #F3EFE6; background: var(--akari); }
.n-foot { flex: none; display: flex; align-items: center; gap: 8px; padding: 8px 14px calc(10px + env(safe-area-inset-bottom)); }
.n-foot .btn { flex: 1; padding: 6px 8px; letter-spacing: 0; white-space: nowrap; }
.n-foot .btn-plain, .n-veil .btn-plain { background: #51608A; }
.n-foot .btn:disabled { background: #35405F; color: #A9B4C4; }
.n-mate { flex: none; width: 74px; height: 66px; object-fit: contain; }
.n-tobu .n-tab { visibility: hidden; }
.n-tobu { position: absolute; z-index: 8; margin: 0; pointer-events: none; transition: transform .4s cubic-bezier(.5, 0, .8, .5), opacity .4s ease-in; }

/* 食べたあと */
.n-kekka { flex: 1; min-height: 0; display: flex; flex-direction: column; }
.n-dobutsu { position: relative; flex: 1; min-height: 0; display: flex; align-items: center; justify-content: center; padding: 4px 12px 14px; }
.n-dobutsu img { width: 74%; max-width: 310px; max-height: 100%; object-fit: contain; }
.n-kamu img { position: absolute; left: 13%; animation: n-kamu .46s steps(1) infinite; }
.n-kamu img + img { animation-delay: -.23s; }
@keyframes n-kamu { 0% { opacity: 1; } 50% { opacity: 0; } }
.n-kekka .lead { flex: none; min-height: 84px; display: flex; align-items: center; margin-top: 0; }
.n-kekka .foot { min-height: 70px; margin-top: 0; }
.n-pyon img { animation: n-pyon .4s; }
@keyframes n-pyon { 30% { transform: translateY(5px) scale(1.03, .95); } 60% { transform: translateY(-9px) scale(.98, 1.03); } }
.n-memo { flex: none; width: min(82%, 340px); margin: 0 auto; padding: 36px 18px 24px; background: linear-gradient(#F0B04A 0 14px, #F8D68C 14px); color: var(--sumi); font-size: 19px; line-height: 1.7; text-align: center; transform: rotate(-1deg); }
.n-kekka .n-memo { margin: 14px auto 16px; }
.n-veil { position: absolute; z-index: 8; left: 0; right: 0; top: 0; bottom: 0; display: flex; flex-direction: column; align-items: center; justify-content: center; gap: 26px; background: rgba(12, 16, 34, .84); animation: n-deru .2s; }
.n-veil .btn { min-width: 168px; }

@media (min-width: 385px) and (min-height: 630px) {
  .n-both .n-tx { font-size: 17px; }
  .n-mini { width: 72px; height: 57px; }
}
@media (max-height: 560px) {
  .n-saigo .n-bun { padding-top: 6px; line-height: 1.5; }
  .n-owari { margin-top: 0; font-size: 16px; }
}
@media (max-width: 350px) {
  .n-tx { font-size: 16px; }
  .n-list { padding-left: 8px; padding-right: 8px; }
  .n-kami img { max-width: 66px; max-height: 56px; }
  .n-kami, .n-card { gap: 7px; }
  .n-tab { width: 29px; }
  .n-mini { width: 52px; height: 42px; }
  .n-mate { width: 58px; height: 52px; }
  .n-foot { gap: 6px; padding-left: 8px; padding-right: 8px; }
  .n-foot .btn { font-size: 17px; }
}
@media (prefers-reduced-motion: reduce) {
  .n-root, .n-root * { animation-duration: 1ms !important; animation-delay: 0s !important; transition-duration: 1ms !important; transition-delay: 0s !important; }
  .n-kamu img { animation: none; }
  .n-kamu img + img { opacity: 0; }
}`;

  function styled() {
    if (document.getElementById("s19-style")) return;
    const s = document.createElement("style");
    s.id = "s19-style";
    s.textContent = STYLE;
    document.head.appendChild(s);
  }

  const HOLD = 450;        // 場面が変わってから、押せるようになるまで
  const kept = {};         // つまずいた回数とメモ。ページを開いている間だけ覚えておく
  const loading = {};      // 読みこんだ絵

  function load(name) {
    if (!loading[name]) {
      loading[name] = new Promise(done => {
        const i = new Image();
        i.onload = () => done(i);
        i.onerror = () => { delete loading[name]; done(null); };
        i.src = src(name);
      });
    }
    return loading[name];
  }

  /* ---------- 遊ぶ ---------- */

  function play(box, host) {
    const book = BOOKS.find(b => b.id === host.id);
    if (!book) throw new Error("no book");
    const art = ART[book.id];
    const note = kept[book.id] || (kept[book.id] = { miss: 0, memo: false });
    const el = host.el, phrase = host.phrase;
    const calm = !!(window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches);
    const timers = new Set();
    let dead = false;

    styled();

    function later(fn, ms) {
      const id = setTimeout(() => { timers.delete(id); if (!dead) fn(); }, calm ? Math.min(ms, 30) : ms);
      timers.add(id);
      return id;
    }

    function cancel(id) { clearTimeout(id); timers.delete(id); }

    // 絵がそろうまで待つ。長くは待たない
    function ready(names) {
      return new Promise(done => {
        const t = later(done, 4000);
        Promise.all(names.map(load)).then(() => { cancel(t); if (!dead) done(); });
      });
    }

    function pic(name, cls) {
      const n = el("img", { class: cls, src: src(name), alt: "", draggable: "false" });
      let left = 2;
      n.addEventListener("error", () => {
        if (left-- > 0) later(() => { n.src = src(name) + "?r=" + left; }, 900);
        else n.style.visibility = "hidden";
      });
      return n;
    }

    function btn(label, fn, cls) {
      return el("button", { type: "button", class: "btn" + (cls ? " " + cls : ""), on: { click: fn } }, label);
    }

    /* 画面の土台 */
    const ake = el("div", { class: "n-sora n-ake" }), hiru = el("div", { class: "n-sora n-hiru" });
    const back = el("button", { type: "button", class: "back", on: { click: () => host.back() } }, host.label);
    const memo = el("button", { type: "button", class: "back ask-rule", hidden: true, on: { click: openMemo } }, "メモ");
    const bar = el("div", { class: "n-bar" }, back, memo);
    const stage = el("div", { class: "n-stage" });
    const maku = el("div", { class: "n-maku" });
    const root = el("div", { class: "n-root" },
      el("div", { class: "n-sora n-yoru" }), ake, hiru, el("div", { class: "n-sora n-asa" }), bar, stage, maku);

    // heya: 夜の部屋　yume: 夢の中　mezame: 朝
    function mood(name) { root.className = "n-root n-" + name; }
    // 0: 夜　1: 夜明け　2: 明るい空
    function warm(v) {
      ake.style.opacity = Math.min(v, 1);
      hiru.style.opacity = Math.max(v - 1, 0);
    }
    function put(node, withMemo) {
      stage.textContent = "";
      stage.appendChild(node);
      memo.hidden = !(withMemo && note.memo);
    }

    // 画面を色でおおって、その間に次の場面を用意する
    function cross(color, inMs, fn, outMs) {
      maku.style.background = color;
      maku.style.transitionDuration = inMs + "ms";
      maku.classList.add("n-shut");
      later(() => Promise.resolve(fn()).then(() => later(() => {
        maku.style.transitionDuration = outMs + "ms";
        maku.classList.remove("n-shut");
      }, 80)), inMs + 60);
    }

    // 続けて押しても、次の場面を読まないまま通りすぎないように、出てすぐは受けつけない
    function scene(o) {
      const at = Date.now();
      put(el("div", { class: "n-scene" },
        o.top || pic(o.image, "scene"),
        el("p", { class: "lead" }, phrase(o.text)),
        el("div", { class: "foot" }, o.label ? btn(o.label, () => { if (Date.now() - at > HOLD) o.next(); }) : null)));
    }

    /* ---------- 絵本を読む ---------- */

    function face(kids, bright, cls) {
      return el("div", { class: "n-face " + (bright ? "n-akarui" : "n-kurai") + (cls || "") }, kids);
    }

    function words(lines, cls) {
      return el("div", { class: "n-bun" }, lines.map(t => el("p", { class: cls }, phrase(t))));
    }

    function front(k, bright) { return face([pic(art[k][bright ? 1 : 0]), words([book.leaves[k].front])], bright); }
    function behind(k, bright) { return face([words([book.leaves[k].back])], bright); }

    function cover(after) {
      const i = after ? 1 : 0;
      return el("div", { class: "n-face n-cover n-" + art.color[i] },
        el("span", { class: "n-dai" }, after ? book.titleAfter : book.titleBefore), pic(art.cover[i]));
    }

    function lastPage(first) {
      const late = first ? "n-ato" : null;
      return face([pic(art.last, late), words(book.lastPage, late), first ? null : el("p", { class: "n-owari" }, WORDS.end)], true, " n-saigo");
    }

    // 文はそのままで、絵だけが明るくなる
    function shine(k, i) {
      return (sheet, finish) => {
        const rings = Array.from(sheet.querySelectorAll(".n-hikari"));
        const s = sheet.getBoundingClientRect(), p = sheet.querySelector(".n-akarui img").getBoundingClientRect();
        const x = p.left - s.left + p.width * art[k][2], y = p.top - s.top + p.height * art[k][3];
        const r = Math.hypot(Math.max(x, s.width - x), Math.max(y, s.height - y)) + 24;
        sheet.style.setProperty("--x", x.toFixed(1) + "px");
        sheet.style.setProperty("--y", y.toFixed(1) + "px");
        sheet.style.setProperty("--r", r.toFixed(1) + "px");
        function run(now) {
          rings.forEach(n => { if (now) n.classList.add("n-ima"); n.classList.add("n-on"); });
          warm(1 + i / (book.answer.length - 1));
          timer = later(finish, now ? 30 : 1300);
        }
        let timer = later(() => run(false), 1000);
        return () => { cancel(timer); run(true); };
      };
    }

    // 最後のページ。まっ白な紙に、絵と文が順に出てくる
    function appear(sheet, finish) {
      const parts = Array.from(sheet.querySelectorAll(".n-ato"));
      const ids = parts.map((n, i) => later(() => {
        n.classList.add("n-deta");
        if (i + 1 === parts.length) ids.push(later(finish, 700));
      }, 450 + i * 1250));
      return () => { ids.forEach(cancel); parts.forEach(n => n.classList.add("n-deta")); finish(); };
    }

    // after: 明るい話か　first: 解けてすぐの1回目か
    function pagesOf(after, first) {
      const list = first ? [] : [{ leaf: -1, pics: [art.cover[after ? 1 : 0]], make: () => cover(after) }];
      (after ? book.answer : book.start).forEach((k, i) => {
        if (first) {
          list.push({
            leaf: i, pics: art[k].slice(0, 2), then: shine(k, i),
            make: () => [front(k, false), el("div", { class: "n-hikari n-wa" }), el("div", { class: "n-hikari" }, front(k, true))]
          });
        } else list.push({ leaf: i, pics: [art[k][after ? 1 : 0]], make: () => front(k, after) });
        list.push({ leaf: i, pics: [], make: () => behind(k, after) });
      });
      if (after) list.push({ leaf: 99, pics: [art.last], make: () => lastPage(first), then: first ? appear : null });
      return list;
    }

    // o.bright: 下の紙の色　o.label: 読み終えたときのボタン　o.done: 読み終えたあと　o.stay: 紙を押しても終わらない
    function read(pages, o) {
      const stack = el("div", { class: "n-stack" + (o.bright ? " n-shiro" : "") },
        [3, 2, 1].map(n => el("div", { class: "n-shita n-s" + n })));
      const go = btn("めくる", () => next(true));
      let at = 0, busy = true, rest = null, sheet = null, ended = false, since = 0;

      function fresh(p) { return el("div", { class: "n-sheet" }, p.make()); }

      function under() {
        const left = new Set(pages.slice(at).map(p => p.leaf)).size - 1;
        Array.from(stack.querySelectorAll(".n-shita")).forEach((n, i) => { n.style.opacity = 3 - i <= left ? 1 : 0; });
        if (o.first && pages[at].leaf >= book.answer.length - 1) stack.classList.add("n-shiro");
      }

      function land() {
        busy = false;
        since = Date.now();
        const p = pages[at];
        if (p.then) rest = p.then(sheet, () => { rest = null; since = Date.now(); });
        // 次の絵を、先に読みこんでおく
        pages.slice(at + 1, at + 4).forEach(q => q.pics.forEach(load));
      }

      async function turn() {
        busy = true;
        const from = pages[at], to = pages[at + 1];
        if (to.pics.length) await ready(to.pics);
        if (dead) return;
        at += 1;
        go.textContent = at + 1 < pages.length ? "めくる" : o.label;
        if (from.leaf === to.leaf) {
          // 同じ紙の裏
          sheet.className = "n-sheet n-ura";
          later(() => {
            const n = fresh(to);
            n.classList.add("n-omote");
            stack.replaceChild(n, sheet);
            sheet = n;
            later(land, 190);
          }, 170);
        } else {
          // 次の紙
          const old = sheet;
          sheet = fresh(to);
          stack.insertBefore(sheet, old);
          under();
          old.classList.add("n-saru");
          later(() => { old.remove(); land(); }, 430);
        }
      }

      function next(byButton) {
        if (busy || ended) return;
        if (rest) { const f = rest; rest = null; f(); return; }
        if (at + 1 < pages.length) turn();
        else if ((byButton || !o.stay) && Date.now() - since > HOLD) { ended = true; o.done(); }
      }

      const holder = el("div", { class: "n-book", on: { click: () => next(false) } }, stack);
      // 左へはらっても、めくれる
      let sx = null, sy = 0;
      holder.addEventListener("touchstart", e => {
        const t = e.touches[0];
        sx = e.touches.length === 1 ? t.clientX : null;
        sy = t.clientY;
      }, { passive: true });
      holder.addEventListener("touchend", e => {
        if (sx === null) return;
        const t = e.changedTouches[0], dx = t.clientX - sx, dy = t.clientY - sy;
        sx = null;
        if (dx < -40 && Math.abs(dx) > Math.abs(dy) * 1.4) next(false);
      }, { passive: true });

      sheet = fresh(pages[0]);
      stack.appendChild(sheet);
      under();
      put(el("div", { class: "n-yomu" }, holder, el("div", { class: "foot" }, go)));
      later(land, 250);
    }

    /* ---------- 食べてもらう紙を選ぶ ---------- */

    function choose() {
      const guide = el("p", { class: "n-guide", role: "status" }, phrase(WORDS.rule));
      const cards = el("div", { class: "n-cards" });
      const foot = el("div", { class: "n-foot" });
      const all = el("div", { class: "n-nazo" }, guide, el("div", { class: "n-list" }, cards), foot);
      const mate = pic(MATE.wait, "n-mate");
      let picking = false, given = false;

      function pick(on) {
        picking = on;
        all.classList.toggle("n-erabu", on);
        guide.textContent = "";
        host.el("span", {}, phrase(on ? WORDS.which : WORDS.rule)).childNodes.forEach(n => guide.appendChild(n.cloneNode(true)));
        foot.textContent = "";
        foot.appendChild(mate);
        foot.appendChild(on ? btn("やめる", () => pick(false), "btn-plain") : btn("食べてもらう", () => pick(true)));
      }

      function card(k) {
        let turned = false, moving = false;
        const paper = el("span", { class: "n-kami" });
        const tab = el("span", { class: "n-tab" });
        const n = el("button", { type: "button", class: "n-card", "data-k": k, on: { click: () => (picking ? give() : flip()) } }, paper, tab);

        function fill() {
          paper.textContent = "";
          if (!turned) paper.appendChild(pic(art[k][0]));
          paper.appendChild(el("span", { class: "n-tx" }, phrase(book.leaves[k][turned ? "back" : "front"])));
          tab.textContent = turned ? "表を見る" : "裏を見る";
          n.classList.toggle("n-sode", turned);
        }

        function flip() {
          if (moving) return;
          moving = true;
          n.classList.add("n-mekuri");
          later(() => { turned = !turned; fill(); n.classList.remove("n-mekuri"); moving = false; }, 135);
        }

        // 紙が、謎の動物のところへ飛んでいく
        function give() {
          if (given) return;
          given = true;
          const a = n.getBoundingClientRect(), m = mate.getBoundingClientRect(), r = root.getBoundingClientRect();
          const fly = n.cloneNode(true);
          fly.classList.add("n-tobu");
          Object.assign(fly.style, { left: a.left - r.left + "px", top: a.top - r.top + "px", width: a.width + "px" });
          root.appendChild(fly);
          n.style.visibility = "hidden";
          fly.getBoundingClientRect();
          fly.style.transform = "translate(" + (m.left + m.width / 2 - a.left - a.width / 2) + "px," + (m.top + m.height * .6 - a.top - a.height / 2) + "px) scale(.16) rotate(14deg)";
          fly.style.opacity = ".3";
          later(() => { fly.remove(); arrange(k, false); }, 420);
        }

        fill();
        return n;
      }

      book.start.forEach(k => cards.appendChild(card(k)));
      all.style.setProperty("--n", book.start.length);
      pick(false);
      put(all, true);
    }

    /* ---------- 残りの紙を並べる ---------- */

    // eaten: もう食べ終えているとき。紙はもどせない
    function arrange(eat, eaten) {
      const order = [];
      const cards = el("div", { class: "n-cards" });
      const go = btn("読んでみる", () => attempt(eat, eaten, order.slice()));
      const list = book.start.filter(k => k !== eat).map(k => {
        const ban = el("span", { class: "n-ban" });
        return {
          k: k, ban: ban,
          node: el("button", { type: "button", class: "n-card n-both", "data-k": k, on: { click: () => toggle(k) } },
            el("span", { class: "n-mini" }, pic(art[k][0]), ban),
            el("span", { class: "n-ts" },
              el("span", { class: "n-tx" }, phrase(book.leaves[k].front)),
              el("span", { class: "n-tx" }, phrase(book.leaves[k].back))))
        };
      });

      function show() {
        list.forEach(c => {
          const i = order.indexOf(c.k);
          c.node.classList.toggle("n-oita", i >= 0);
          c.node.setAttribute("aria-pressed", String(i >= 0));
          c.ban.textContent = i >= 0 ? String(i + 1) : "";
        });
        go.disabled = order.length < list.length;
      }

      // 選んだ紙を、上から順に並べる
      function toggle(k) {
        const i = order.indexOf(k);
        if (i >= 0) order.splice(i, 1); else order.push(k);
        const was = list.map(c => c.node.getBoundingClientRect().top);
        const rank = c => (order.indexOf(c.k) >= 0 ? order.indexOf(c.k) : 10 + list.indexOf(c));
        const focused = document.activeElement;
        list.slice().sort((a, b) => rank(a) - rank(b)).forEach(c => cards.appendChild(c.node));
        if (focused && cards.contains(focused)) focused.focus({ preventScroll: true });
        show();
        list.forEach((c, j) => {
          c.node.style.transition = "none";
          c.node.style.transform = "";
          const d = was[j] - c.node.getBoundingClientRect().top;
          if (Math.abs(d) < 1 || calm) { c.node.style.transition = ""; return; }
          c.node.style.zIndex = c.k === k ? 2 : 1;
          c.node.style.transform = "translateY(" + d + "px)";
          c.node.getBoundingClientRect();
          c.node.style.transition = "transform .26s cubic-bezier(.2, .7, .3, 1)";
          c.node.style.transform = "";
        });
      }

      list.forEach(c => cards.appendChild(c.node));
      show();
      put(el("div", { class: "n-nazo" },
        el("p", { class: "n-guide", role: "status" }, phrase(WORDS.order)),
        el("div", { class: "n-list" }, cards),
        el("div", { class: "n-foot" }, pic(eaten ? MATE.glad : MATE.hold, "n-mate"), eaten ? null : btn("紙をもどす", choose, "btn-plain"), go)), true);
    }

    /* ---------- 読んでみた結果 ---------- */

    function attempt(eat, eaten, order) {
      const r = judge(book, eat, order);
      if (r.good) host.clear();
      else note.miss += 1;
      const animal = el("div", { class: "n-dobutsu" });
      const line = el("p", { class: "lead", role: "status" });
      const foot = el("div", { class: "foot" });

      function pose(names, cls) {
        animal.className = "n-dobutsu" + (cls ? " " + cls : "");
        animal.textContent = "";
        names.forEach(n => animal.appendChild(pic(n)));
      }

      function say(text) {
        line.textContent = "";
        line.appendChild(el("span", {}, phrase(text)));
        line.style.visibility = text ? "" : "hidden";
      }

      function again() {
        if (note.miss >= 3 && !note.memo) { note.memo = true; bring(onward); }
        else onward();
      }

      function onward() {
        if (r.eaten) arrange(eat, true);
        else choose();
      }

      function result() {
        if (r.good) {
          pose([MATE.glad], "n-pyon");
          say("");
          later(() => read(pagesOf(true, true), { first: true, label: "つぎへ", done: wake }), 1300);
          return;
        }
        pose([r.eaten ? MATE.glad : MATE.spit], "n-pyon");
        say(r.text);
        foot.appendChild(btn("もう一度考える", again));
      }

      put(el("div", { class: "n-kekka" }, animal, line, foot), true);
      if (eaten) { result(); return; }
      pose([MATE.hold]);
      say("");
      later(() => {
        pose(MATE.chew, "n-kamu");
        say(WORDS.chew);
        later(result, 1500);
      }, 450);
    }

    /* ---------- メモ ---------- */

    function memoPaper() { return el("div", { class: "n-memo" }, el("p", {}, phrase(book.hint))); }

    function bring(onward) {
      put(el("div", { class: "n-kekka" },
        el("div", { class: "n-dobutsu" }, pic(MATE.memo)),
        el("p", { class: "lead", role: "status" }, el("span", {}, phrase(WORDS.memo))),
        memoPaper(),
        el("div", { class: "foot" }, btn("もう一度考える", onward))));
    }

    function openMemo() {
      const at = Date.now();
      const veil = el("div", { class: "n-veil", role: "dialog", "aria-label": "メモ", on: { click: e => { if (e.target === veil && Date.now() - at > 350) veil.remove(); } } },
        memoPaper(), btn("とじる", () => veil.remove(), "btn-plain"));
      root.appendChild(veil);
    }

    /* ---------- はじまりと、朝 ---------- */

    function dream() {
      cross("#0B0F1F", 1100, () => {
        mood("yume");
        warm(0);
        return ready([art.cover[0], art[book.start[0]][0]]).then(() => read(pagesOf(false, false), { label: "つぎへ", done: sniff }));
      }, 700);
    }

    function sniff() {
      scene({ image: art.sniff, text: WORDS.sniff, label: "つぎへ", next: choose });
      [MATE.wait, MATE.hold, MATE.spit, MATE.glad].concat(MATE.chew).forEach(load);
    }

    function wake() {
      cross("#FFF3D6", 1000, () => ready([art.room, art.cover[1], MATE.sleep]).then(() => {
        warm(0);
        mood("mezame");
        morning(0);
      }), 800);
    }

    function morning(n) {
      if (n === 1) {
        const hon = el("div", { class: "n-hon" }, cover(true));
        scene({ top: el("div", { class: "n-tana" }, hon), text: book.morning[1], label: "つぎへ", next: () => morning(2) });
        later(() => hon.classList.add("n-usui"), 900);
      } else if (n === 3) {
        back.hidden = true;
        const star = el("img", { src: "img/kakera.svg", alt: "", draggable: "false" });
        scene({ top: el("div", { class: "n-tana n-hoshi" }, star), text: WORDS.star, label: host.label, next: () => host.back() });
      } else scene({ image: n ? MATE.sleep : art.room, text: book.morning[n], label: "つぎへ", next: () => morning(n + 1) });
    }

    box.classList.add("n-game");
    box.appendChild(root);
    if (document.activeElement && document.activeElement.blur) document.activeElement.blur();

    if (host.cleared) {
      // 読み返すとき。明るい話だけ
      mood("yume");
      hiru.style.transition = "none";
      warm(2);
      read(pagesOf(true, false), { bright: true, label: host.label, done: () => host.back(), stay: true });
    } else {
      mood("heya");
      [art.cover[0]].concat(book.start.map(k => art[k][0])).forEach(load);
      if (book.id === BOOKS[0].id) {
        scene({ image: art.bed, text: WORDS.sleep });
        later(dream, 500);
      } else scene({ image: art.bed, text: WORDS.sleep, label: "つぎへ", next: dream });
    }

    return {
      stop: () => {
        dead = true;
        timers.forEach(clearTimeout);
        timers.clear();
        box.classList.remove("n-game");
      }
    };
  }

  window.registerSide({ day: 19, play: play, judge: judge, books: BOOKS });
})();
