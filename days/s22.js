/* 家から始まる、追いかけっこ */
(function () {
  "use strict";

  const W = 192, H = 160, G = 136;   // 画面の大きさ（点の数）と、ふつうの地面の高さ
  const STEP = 1 / 120;
  const FALL = 700, DROP = 300;      // 落ちるときの重さと、いちばん速い落ち方
  const CLIMB = 40;                  // はしごや壁を登る速さ
  const WAIT = 30;                   // 先へ進めずにいたら、顔のボタンを光らせるまでの秒

  // 3匹の体。当たる大きさは、見た目より少し小さい。foot は絵の足元の行
  const BODY = {
    bota: { w: 10, h: 11, run: 72, jump: 250, toss: 310, foot: 17 },
    baku: { w: 16, h: 16, run: 54, jump: 190, heavy: true, foot: 20 },
    momo: { w: 12, h: 14, run: 70, jump: 220, toss: 200, glide: 30, air: 80, foot: 17 }
  };
  const ORDER = ["bota", "baku", "momo"];
  const NAME = { bota: "ボタ助", baku: "バク", momo: "モモンガ" };

  // 色は、街の絵と同じものから選ぶ
  const P = {
    k: "#2B2B2B", z: "#45464B",
    w: "#F3EFE6", t: "#D3DBE1", s: "#AEBDCB", c: "#E3DAC8",
    Y: "#141D2C", y: "#1E2A3F", u: "#2A3952", v: "#3D5070", x: "#5A708F",
    a: "#F0B04A", A: "#F8D68C", o: "#D98F2E",
    r: "#C9483C", R: "#A2382E",
    g: "#3E5C4C", G: "#2C4337", h: "#5F806C", H: "#8FB07A",
    b: "#8A5E3C", B: "#553723", n: "#BC8D5E", N: "#37241A",
    m: "#93513B", M: "#7A3F2D", f: "#E4D2AD",
    p: "#E3B4A2", q: "#C98F7E",
    l: "#9A78B8", L: "#6C5090",
    i: "#6C93AC", I: "#4B7089", j: "#A9C5D1",
    d: "#BDABD2", D: "#A08BBA", e: "#D9CDE7", E: "#7F699A",   // 19日の絵と同じ薄紫
    K: "#A68D78", J: "#86705E", O: "#C9B6A2", Q: "#F1E8D8",   // 20日の絵と同じ茶色
    S: "#DDA15E", T: "#B97B3E", U: "#EBC48F", V: "#E8909C"    // 逃げた子の毛の色
  };

  /* ---------- 点で描く道具 ---------- */

  function paper(w, h) {
    const c = document.createElement("canvas");
    c.width = w; c.height = h;
    return c;
  }

  function pen(c) {
    const x = c.getContext("2d");
    x.imageSmoothingEnabled = false;
    return x;
  }

  function fill(x, l, t, w, h, k) {
    x.fillStyle = P[k];
    x.fillRect(l, t, w, h);
  }

  // 文字の並びで描いた絵。. は透き通る所
  function dots(rows) {
    const c = paper(rows[0].length, rows.length), x = pen(c);
    rows.forEach((r, j) => { for (let i = 0; i < r.length; i++) if (r[i] !== ".") fill(x, i, j, 1, 1, r[i]); });
    return c;
  }

  function mirror(c) {
    const m = paper(c.width, c.height), x = pen(m);
    x.translate(c.width, 0);
    x.scale(-1, 1);
    x.drawImage(c, 0, 0);
    return m;
  }

  // 正方形の絵を、90度ずつ回す
  function turn(c, q) {
    const m = paper(c.width, c.height), x = pen(m);
    x.translate(c.width / 2, c.height / 2);
    x.rotate(q * Math.PI / 2);
    x.drawImage(c, -c.width / 2, -c.height / 2);
    return m;
  }

  // 同じ形を、ひと色で塗る
  function shadow(c, k) {
    const m = paper(c.width, c.height), x = pen(m);
    x.drawImage(c, 0, 0);
    x.globalCompositeOperation = "source-in";
    fill(x, 0, 0, c.width, c.height, k);
    return m;
  }

  // 点の表。描いてから、まわりを縁取りできる
  function grid(w, h) {
    const g = [];
    for (let j = 0; j < h; j++) g.push(new Array(w).fill("."));
    const get = (i, j) => (i >= 0 && j >= 0 && i < w && j < h ? g[j][i] : ".");
    const put = (cx, cy, rx, ry, k, shade, n) => {
      for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) {
        const dx = (i + .5 - cx) / rx, dy = (j + .5 - cy) / ry;
        if (Math.pow(Math.abs(dx), n) + Math.pow(Math.abs(dy), n) <= 1) g[j][i] = (shade && shade(dx, dy)) || k;
      }
    };
    return {
      get: get,
      set(i, j, k) { i = Math.round(i); j = Math.round(j); if (i >= 0 && j >= 0 && i < w && j < h) g[j][i] = k; },
      oval(cx, cy, rx, ry, k, shade) { put(cx, cy, rx, ry, k, shade, 2); },
      // 角の丸い四角
      blob(cx, cy, rx, ry, k, shade) { put(cx, cy, rx, ry, k, shade, 4); },
      edge(k) {
        const add = [];
        for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) {
          if (g[j][i] === "." && [[1, 0], [-1, 0], [0, 1], [0, -1]].some(d => { const v = get(i + d[0], j + d[1]); return v !== "." && v !== k; })) add.push([i, j]);
        }
        add.forEach(p => { g[p[1]][p[0]] = k; });
      },
      top(i) { for (let j = 0; j < h; j++) if (g[j][i] !== ".") return j; return h; },
      make() { return dots(g.map(r => r.join(""))); }
    };
  }

  /* ---------- 3匹と、逃げた子 ---------- */

  // 白くて丸い子。右を向いた絵。pose: 0 立つ / 1・2 歩く / 3 跳ぶ。cheek で、ほっぺがふくらむ
  function botaPic(pose, o) {
    o = o || {};
    const g = grid(20, 20), cx = 10;
    const rx = pose === 3 ? 6.5 : 7, ry = pose === 3 ? 6.3 : 5.8;
    const lift = pose === 3 ? 1 : pose === 1 ? 1 : 0;
    const cy = (o.ball ? 10 : 17 - ry - lift);
    g.oval(cx, cy, rx, ry, "w", (dx, dy) => (dx * .3 + dy * .95 > .62 ? "c" : ""));
    if (o.cheek) g.oval(cx + 5.4, cy + 1.7, 3.5, 2.9, "w", (dx, dy) => (dy > .5 ? "c" : ""));
    [cx - 5, cx + 2].forEach(ex => { const t = g.top(ex); for (let a = 0; a < 2; a++) { g.set(ex + a, t - 1, "p"); g.set(ex + a, t - 2, "p"); } });
    const ey = Math.round(cy - 1.6), e1 = cx, e2 = cx + 3;
    if (o.shut) [e1, e2].forEach(e => { g.set(e - 1, ey + 1, "k"); g.set(e, ey, "k"); g.set(e + 1, ey + 1, "k"); });
    else [e1, e2].forEach(e => { g.set(e, ey, "k"); g.set(e, ey + 1, "k"); });
    g.set(e1 - 2, ey + 2, "p"); g.set(e2 + 2, ey + 2, "p");
    if (o.cheek) g.set(e2 + 3, ey + 3, "p");
    if (!o.shut) g.set(e1 + 1.5, ey + 2, "q");
    g.edge("k");
    // 足は縁取りの上から描いて、桃色の先だけをのぞかせる
    if (pose !== 3 && !o.ball) {
      const f = pose === 1 ? [-1, 1] : pose === 2 ? [1, -1] : [0, 0];
      [cx - 5 + f[0], cx + 2 + f[1]].forEach(fx => { g.set(fx, 17, "p"); g.set(fx + 1, 17, "q"); });
    }
    return g.make();
  }

  // 薄紫の子。丸い体に白いパンツ、少し長い鼻。pose: 0 立つ / 1・2 歩く / 3 跳ぶ / 4 鼻を上へ伸ばす
  function bakuPic(pose) {
    const g = grid(28, 22);
    const up = pose === 1 || pose === 3 ? 1 : 0;
    const cx = 11.5, cy = 11.6 - up, rx = 9.6, ry = 8.4;
    [[6.2, 3.2], [11.8, 2.4]].forEach(([ex, ey]) => g.oval(ex, ey - up, 2.7, 2.5, "d"));
    g.oval(cx, cy, rx, ry, "d", (dx, dy) => {
      if (dy > .3) return (dy > .3 && dy < .42) || dx * .45 + dy > 1.02 ? "t" : "w";
      if (dx * -.5 + dy * .75 > .28) return "D";
      if (dy < -.5 && dx > -.7 && dx < .15) return "e";
      return "";
    });
    [[6, 2.6], [11.6, 1.8]].forEach(([ex, ey]) => { g.set(ex, ey - up, "p"); g.set(ex + 1, ey - up, "p"); g.set(ex, ey + 1 - up, "p"); g.set(ex + 1, ey + 1 - up, "q"); });
    const ey = Math.round(8.4 - up);
    g.set(16, ey, "k"); g.set(16, ey + 1, "k");
    g.set(18, ey + 3, "p");
    const ty = Math.round(cy - 1.6);
    if (pose === 4) {
      for (let i = 0; i < 9; i++) { const x = 19 + Math.min(2, i >> 2); g.set(x, ty - i, "d"); g.set(x + 1, ty - i, i > 6 ? "d" : "D"); }
      g.set(21, ty - 9, "p");
    } else {
      [[19, 0], [20, 0], [21, 0], [22, 0], [23, 1], [24, 1], [24, 2]].forEach(([x, y]) => g.set(x, ty + y, "d"));
      [[19, 1], [20, 1], [21, 1], [22, 1], [23, 2]].forEach(([x, y]) => g.set(x, ty + y, "D"));
      g.set(24, ty + 3, "p");
      g.set(19, ty + 3, "k"); g.set(20, ty + 3, "k");
    }
    g.edge("k");
    if (pose !== 3) {
      const f = pose === 1 ? [-1, 1] : pose === 2 ? [1, -1] : [0, 0];
      [5 + f[0], 14 + f[1]].forEach(fx => { for (let a = 0; a < 3; a++) g.set(fx + a, 20, a === 2 ? "D" : "d"); });
    }
    return g.make();
  }

  // 茶色の四角い子。pose: 0 立つ / 1・2 歩く / 3 跳ぶ / 5 体を広げる / 6 壁にしがみつく（背中を見せる）
  function momoPic(pose) {
    const g = grid(22, 20);
    if (pose === 5) {
      // 体を広げると、四角になる。角から手足が出る
      g.oval(2.4, 12, 2.6, 1.7, "J", (dx, dy) => (dy < -.1 ? "O" : ""));
      g.blob(10.6, 12, 7.4, 4.4, "K", (dx, dy) => (Math.abs(dx) < .68 && Math.abs(dy) < .5 ? "Q" : ""));
      g.oval(17.6, 8.2, 3.4, 3.1, "K", (dx, dy) => (dy > .4 && dx > 0 ? "O" : ""));
      [[16, 5.4], [19.2, 5.2]].forEach(([ex, ey]) => g.oval(ex, ey, 1.4, 1.3, "K"));
      g.set(16, 5.4, "O"); g.set(19.2, 5.2, "O");
      g.set(18, 7, "w"); g.set(19, 7, "k"); g.set(18, 8, "k"); g.set(19, 8, "k");
      g.set(20.6, 9.2, "p");
      g.edge("k");
      [[3, 7], [2, 6], [18, 13], [19, 14], [3, 17], [2, 18], [18, 17], [19, 18]].forEach(([x, y]) => g.set(x, y, "p"));
      return g.make();
    }
    if (pose === 6) {
      g.blob(11, 11, 6.6, 5.8, "K", (dx, dy) => (Math.abs(dx) < .5 && Math.abs(dy) < .5 ? "J" : ""));
      g.oval(11, 4.4, 4.2, 3.3, "K");
      [[7.8, 1.8], [14.2, 1.8]].forEach(([ex, ey]) => g.oval(ex, ey, 1.6, 1.5, "K"));
      g.set(7.8, 1.8, "O"); g.set(14.2, 1.8, "O");
      for (let j = 16; j < 20; j++) { g.set(10, j, "J"); g.set(11, j, "J"); g.set(12, j, j > 17 ? "O" : "J"); }
      g.edge("k");
      [[3.6, 5.6], [18.4, 5.6], [3.6, 16], [18.4, 16]].forEach(([x, y]) => { g.set(x, y, "p"); g.set(x, y + 1, "p"); });
      return g.make();
    }
    const up = pose === 1 || pose === 3 ? 1 : 0;
    // 平たくて、ふさふさのしっぽ
    g.oval(3.2, 13.6 - up, 3.4, 2, "J", (dx, dy) => (dy < -.15 && dx < .6 ? "O" : ""));
    g.blob(11.4, 11.8 - up, 6, 5.1, "K", (dx, dy) => (dx > -.3 && dx < .9 && dy > -.05 && dy < .9 ? "Q" : dx < -.6 && dy > .25 ? "J" : ""));
    g.oval(14.4, 5.8 - up, 4.3, 3.7, "K", (dx, dy) => (dy > .42 && dx > -.1 ? "O" : ""));
    [[11.6, 2.4], [15.8, 2.0]].forEach(([ex, ey]) => g.oval(ex, ey - up, 1.5, 1.4, "K"));
    g.set(11.6, 2.4 - up, "O"); g.set(15.8, 2.0 - up, "O");
    const ey = Math.round(4.4 - up);
    g.set(15, ey, "w"); g.set(16, ey, "k"); g.set(15, ey + 1, "k"); g.set(16, ey + 1, "k"); g.set(17, ey + 1, "k");
    g.set(18.6, ey + 2, "p");
    g.edge("k");
    if (pose === 3) { g.set(18, 11 - up, "p"); g.set(7, 17 - up, "p"); g.set(15, 17 - up, "p"); }
    else {
      const f = pose === 1 ? [-1, 1] : pose === 2 ? [1, -1] : [0, 0];
      [7 + f[0], 14 + f[1]].forEach(fx => { g.set(fx, 17, "p"); g.set(fx + 1, 17, "q"); });
      g.set(18, 12, "p");
    }
    return g.make();
  }

  // 逃げた子。明るい茶色と白のぶちで、背中のまん中に白い帯。pose: 0 すわる / 1・2 走る / 3 跳ぶ。o.puff でほっぺがふくらむ
  function chanPic(pose, o) {
    o = o || {};
    const g = grid(24, 18);
    const up = pose === 1 ? 1 : 0;
    const cx = 11, cy = (pose === 3 ? 9.2 : 10) - up, rx = pose === 3 ? 9.8 : 9, ry = pose === 3 ? 5.4 : 6;
    g.oval(cx, cy, rx, ry, "S", (dx, dy) => {
      if (dy > .42 && dx > -.75) return "w";                    // おなか
      if (dx > .5 && dy > .1) return "w";                       // 胸とあご
      if (Math.abs(dx + .08) < .13 && dy < .5) return "w";      // 背中の白い帯
      if (dx > .48 && dy > -.62) return "U";                    // 目のまわりから鼻にかけて
      if (dx * -.35 + dy * .9 > .35) return "T";
      return "";
    });
    if (o.puff) g.oval(cx + 6.6, cy + 2.4, 4, 3.3, "U", (dx, dy) => (dy > .35 ? "w" : ""));
    g.oval(15, cy - 5.4, 1.8, 1.7, "S");
    g.set(15, cy - 5.4, "p");
    const ey = Math.round(cy - 2.4);
    g.set(16, ey, "k"); g.set(17, ey, "k"); g.set(16, ey + 1, "k"); g.set(17, ey + 1, "k"); g.set(16, ey, "w");
    g.set(Math.round(cx + rx) - 1, ey + 2, "V");
    g.edge("k");
    if (pose !== 3) {
      const f = pose === 1 ? [-1, 1] : pose === 2 ? [1, -1] : [0, 0];
      [5 + f[0], 14 + f[1]].forEach(fx => { g.set(fx, 16, "p"); g.set(fx + 1, 16, "q"); });
    } else { g.set(3, 13, "p"); g.set(19, 13, "p"); }
    return g.make();
  }

  /* ---------- 小さな物 ---------- */

  const KEY = [
    ".kkk......",
    "kaAak.....",
    "ka.akkkkkk",
    "kaoakaaaok",
    ".kkk.koko.",
    ".....k.k.."
  ];
  // 落ちているマフラー。ゆるく曲がった帯と、両はしのふさ
  function scarfPic() {
    const g = grid(26, 11);
    for (let i = 0; i <= 60; i++) {
      const t = i / 60, x = 3 + 19 * t, y = 4.6 + 2.1 * Math.sin(t * Math.PI * 1.8 + .3);
      g.set(x, y - 1, t > .4 && t < .62 ? "o" : "A"); g.set(x, y, "a"); g.set(x, y + 1, "a"); g.set(x, y + 2, "o");
    }
    [[1, 5], [2, 7], [23, 7], [24, 5]].forEach(([x, y]) => { g.set(x, y, "a"); g.set(x, y + 1, "o"); });
    g.edge("k");
    return g.make();
  }
  const NUTS = [
    [".kkk.", "kBBBk", "kbnnk", "knnnk", ".knk.", "..k.."],               // どんぐり
    [".kkk.", "kbnbk", "knbnk", "kbnbk", ".kkk."],                        // くるみ
    ["..k..", ".kwk.", ".kkk.", ".kwk.", ".kkk.", "..k.."],               // ひまわりの種
    [".kkkk.", "kffcfk", "kfcffk", ".kkkk."]                              // 落花生
  ];
  const STAR = [
    "......k......",
    ".....kak.....",
    ".....kAk.....",
    "....kAAAk....",
    "kkkkkAwAkkkkk",
    "kaAAAAwAAAAak",
    ".kaAAAAAAAak.",
    "..kaAAAAAak..",
    "...kAAAAak...",
    "..kAAakAaak..",
    ".kAak...kaak.",
    ".kkk.....kkk."
  ];
  const ICICLE = ["kwk", "kwk", "ktk", "kt.", ".k."].map(r => (r + "...").slice(0, 3));

  let pics = null;
  function makePics() {
    if (pics) return pics;
    const both = list => ({ r: list, l: list.map(mirror) });
    pics = {
      bota: both([0, 1, 2, 3].map(n => botaPic(n))),
      botaFull: both([0, 1, 2, 3].map(n => botaPic(n, { cheek: true }))),
      roll: [0, 1, 2, 3].map(q => turn(botaPic(0, { ball: true, shut: true }), q)),
      baku: both([0, 1, 2, 3, 4].map(n => bakuPic(n))),
      momo: both([0, 1, 2, 3, 5].map(n => momoPic(n))),
      cling: momoPic(6),
      chan: both([0, 1, 2, 3].map(n => chanPic(n))),
      puff: both([chanPic(0, { puff: true })]),
      key: dots(KEY),
      scarf: scarfPic(),
      nuts: NUTS.map(dots),
      star: dots(STAR),
      icicle: dots(ICICLE)
    };
    pics.face = {
      bota: pics.bota.r[0], baku: pics.baku.r[0], momo: pics.momo.r[0]
    };
    return pics;
  }

  /* ---------- 背景を描く道具 ---------- */

  function snowTop(x, l, t, w) {
    fill(x, l, t - 3, w, 3, "w");
    for (let i = l; i < l + w; i += 5) fill(x, i + 2, t - 4, 2, 1, "w");
    fill(x, l, t - 1, w, 1, "t");
  }

  function lamp(x, l, base) {
    fill(x, l, base - 34, 2, 34, "z"); fill(x, l - 2, base - 3, 6, 3, "z");
    fill(x, l - 2, base - 40, 6, 6, "a"); fill(x, l - 3, base - 42, 8, 2, "N"); fill(x, l - 1, base - 44, 4, 2, "w");
    for (let j = -6; j <= 6; j++) for (let i = -6; i <= 7; i++) if ((i + j) % 2 === 0 && i * i + j * j < 40 && i * i + j * j > 14) fill(x, l + i, base - 37 + j, 1, 1, "A");
  }

  function bricks(x, l, t, w, h, k, line) {
    fill(x, l, t, w, h, k);
    for (let j = t; j < t + h; j += 5) {
      fill(x, l, j, w, 1, line);
      for (let i = l + ((j - t) / 5 % 2 ? 0 : 5); i < l + w; i += 10) fill(x, i, j, 1, 5, line);
    }
  }

  function windowLit(x, l, t, w, h, on) {
    fill(x, l - 1, t - 1, w + 2, h + 2, "N");
    fill(x, l, t, w, h, on ? "a" : "u");
    if (on) { fill(x, l, t, w, 1, "A"); fill(x, l + (w >> 1), t, 1, h, "o"); }
    else fill(x, l + (w >> 1), t, 1, h, "y");
  }

  // 夜空と、遠くの丘と町（18日と同じ描き方）
  function paintSky() {
    const c = paper(W, H), x = pen(c);
    fill(x, 0, 0, W, H, "y");
    fill(x, 0, 0, W, 34, "Y");
    for (let i = 0; i < W; i += 2) fill(x, i + 1, 34, 1, 1, "Y"), fill(x, i, 36, 1, 1, "Y");
    fill(x, 0, 92, W, H - 92, "u");
    for (let i = 0; i < W; i += 2) fill(x, i, 90, 1, 1, "u"), fill(x, i + 1, 88, 1, 1, "u");
    for (let j = -7; j <= 7; j++) for (let i = -7; i <= 7; i++) {
      if (i * i + j * j <= 49 && (i - 3) * (i - 3) + (j + 2) * (j + 2) > 36) fill(x, 158 + i, 22 + j, 1, 1, "A");
    }
    return c;
  }

  function paintHills() {
    const c = paper(384, H), x = pen(c), tau = Math.PI * 2;
    for (let i = 0; i < 384; i++) {
      const t = Math.round(84 + 12 * Math.sin(i / 384 * tau * 2) + 7 * Math.sin(i / 384 * tau * 5 + 1) + 3 * Math.sin(i / 384 * tau * 11));
      fill(x, i, t, 1, H - t, "v");
      if (t < 84) fill(x, i, t, 1, Math.max(1, Math.round((84 - t) / 3)), "s");
    }
    return c;
  }

  function paintTown() {
    const c = paper(256, H), x = pen(c);
    const houses = [[6, 30, 112], [40, 22, 106], [66, 36, 116], [110, 26, 110], [142, 40, 102], [190, 24, 112], [220, 30, 108]];
    houses.forEach(([l, w, t]) => {
      fill(x, l, t, w, H - t, "y");
      for (let j = 0; j < 6; j++) fill(x, l - 2 + j, t - 6 + j, w + 4 - j * 2, 1, j < 2 ? "t" : "u");
      for (let i = l + 4; i < l + w - 4; i += 7) for (let j = t + 5; j < 124; j += 9) if ((i * 7 + j * 3) % 5 < 3) fill(x, i, j, 2, 3, (i + j) % 3 ? "o" : "a");
    });
    fill(x, 0, 124, 256, H - 124, "s");
    for (let i = 0; i < 256; i += 3) fill(x, i, 124, 1, 1, "t");
    return c;
  }

  const mid = o => o.x + o.w / 2;
  // 茶色い子を動かしていて、しがみつける所の前に立っている（とくぎを押せば、しがみつける）
  const atWall = (st, S) => {
    const m = st.who.momo;
    return st.me === "momo" && m.mode === "free" && m.ground && S.climbs.some(z => mid(m) > z.x && mid(m) < z.x + z.w && m.y + m.h > z.y + 2 && m.y < z.y + z.h);
  };
  function overlap(a, b) {
    return a.x < b.x + b.w && a.x + a.w > b.x && a.y < b.y + b.h && a.y + a.h > b.y;
  }

  // 横、縦の順に動かして、ぶつかったら止める。地面にいるときは、3点までの段は上がれる
  function move(o, dt, solids, ledges) {
    const was = o.ground;
    o.hitX = false;
    o.x += o.vx * dt;
    for (const s of solids) if (overlap(o, s)) {
      const rise = o.y + o.h - s.y;
      if (was && rise > 0 && rise <= 3.01 && !solids.some(q => q !== s && overlap({ x: o.x, y: s.y - o.h, w: o.w, h: o.h }, q))) { o.y = s.y - o.h; continue; }
      if (o.vx > 0) o.x = s.x - o.w; else if (o.vx < 0) o.x = s.x + s.w;
      o.vx = 0; o.hitX = true;
    }
    const before = o.y + o.h;
    o.y += o.vy * dt;
    o.ground = false;
    for (const s of solids) if (overlap(o, s)) {
      if (o.vy > 0) { o.y = s.y - o.h; o.ground = true; } else if (o.vy < 0) o.y = s.y + s.h;
      o.vy = 0;
    }
    if (o.vy >= 0) for (const l of ledges) {
      if (o.x + o.w > l.x && o.x < l.x + l.w && before <= l.y + .01 && o.y + o.h >= l.y) { o.y = l.y - o.h; o.vy = 0; o.ground = true; }
    }
    // 下り坂では、足もとに吸いつける。足もとの足場がいくつかあるときは、いちばん高いものに乗せる
    // （低いほうに乗せると、高い足場にめりこみ、次のこまで横へ押し出されてしまう）
    if (was && !o.ground && o.vy >= 0) {
      const probe = { x: o.x, y: o.y + 2, w: o.w, h: o.h };
      let s = null;
      for (const q of solids) if (overlap(probe, q) && q.y >= o.y + o.h - .01 && (!s || q.y < s.y)) s = q;
      if (s) { o.y = s.y - o.h; o.vy = 0; o.ground = true; }
    }
  }

  // 決まった並びで出る、でたらめな数
  function dice(seed) {
    let s = seed;
    return () => (s = (s * 16807) % 2147483647) / 2147483647;
  }

  /* ---------- ステージ1：わたしの家の中 ---------- */

  function house() {
    const gateA = { x: 288, y: 76, w: 8, h: 60, want: 0, open: 0, look: "pet", hole: true };   // 鍵のかかった柵の扉
    const shutter = { x: 466, y: 28, w: 6, h: 32, want: 0, open: 0, look: "shutter" };       // 台所の小さな戸
    const glass = { x: 808, y: 30, w: 8, h: 106, want: 0, open: 0, look: "glass" };          // ベランダへの窓
    const cord = { drop: 0, pulled: 0 };
    const S = {
      n: 1, width: 880, inside: true,
      solids: [
        { x: -60, y: -100, w: 1000, h: 106 },   // 天井
        { x: -60, y: G, w: 1000, h: 60 },       // 床
        { x: -60, y: -100, w: 60, h: 400 },     // 左の壁
        { x: 880, y: -100, w: 60, h: 400 },     // 右のはし
        { x: 56, y: 6, w: 52, h: 117 },         // 本棚。下に13点のすき間がある
        { x: 412, y: 6, w: 66, h: 22 },         // 吊り戸棚
        { x: 808, y: 6, w: 8, h: 24 },          // 窓の上の壁
        { x: 868, y: 108, w: 8, h: 28 }         // ベランダの柵
      ],
      ledges: [
        { x: 356, y: 112, w: 24 }, { x: 384, y: 86, w: 32 }, { x: 420, y: 60, w: 46 },   // 踏み台、棚、台所の台
        { x: 472, y: 60, w: 104 },                                                       // テーブル
        { x: 668, y: 116, w: 96 }, { x: 676, y: 64, w: 80 }                              // ソファの座面と背もたれ
      ],
      doors: [gateA, shutter, glass],
      plates: [{ x: 316, w: 24, y: G, door: shutter, down: false }],
      keys: [{ x: 22, y: G, holder: null, used: false, door: gateA }],
      ladders: [], climbs: [], waters: [], checks: [],
      touches: [{ box: { x: 728, y: 38, w: 14, h: 19 }, then: api => { cord.drop = .001; api.sound("cord"); api.moved(); } }],
      pulls: [{ x: 790, w: 24, deep: 0, ready: () => cord.drop >= 1 && !glass.want, then: api => { cord.pulled = .001; glass.want = 1; api.sound("window"); api.moved(); } }],
      chan: { x: 846, y: G, face: -1, near: a => a.x > 818 },
      starts: { bota: [196, G], momo: [218, G], baku: [244, G] },
      tips: [
        { id: "gap", text: "ボタ助なら、くぐれそうだ", when: st => st.list.some(a => mid(a) < 140) },
        { id: "lock", text: "鍵がかかっているらしい", when: st => !gateA.want && st.list.some(a => a.x + a.w >= 287 && a.x < 288) },
        { id: "keep", text: "とくぎで、ほっぺにしまえる", when: st => mid(st.who.bota) < 50 },
        { id: "hole", text: "鍵穴の前で、とくぎで出せる", when: st => st.who.bota.hold && mid(st.who.bota) > 236 && !gateA.want },
        { id: "plate", text: "バクなら、重さで沈められそうだ", when: st => st.list.some(a => !a.b.heavy && a.ground && a.y + a.h === G && a.x + a.w > 318 && a.x < 338) },
        { id: "glide", text: "モモンガなら、ジャンプの長押しで飛べそうだ", when: st => st.list.some(a => a.ground && a.y + a.h <= 61 && mid(a) > 480) },
        { id: "pull", text: "バクなら、鼻でひもを引けそうだ", when: () => cord.drop >= 1 }
      ],
      need(st) {
        const m = st.who.momo;
        if (!gateA.want) return "bota";
        if (cord.drop <= 0) return shutter.open > .5 || (m.y + m.h <= 61 && mid(m) > 472) ? "momo" : "baku";
        if (!glass.want) return "baku";
        return null;
      },
      work(st, dt) {
        if (cord.drop > 0 && cord.drop < 1) cord.drop = Math.min(1, cord.drop + dt * 3);
        if (cord.pulled > 0 && cord.pulled < 1) cord.pulled = Math.min(1, cord.pulled + dt * 4);
      },
      cord: cord, gateA: gateA, shutter: shutter, glass: glass
    };
    S.back = paintHouse(S);
    return S;
  }

  function paintHouse(S) {
    const c = paper(S.width, H), x = pen(c);
    // 窓の外。夜で、雪が積もっている
    fill(x, 816, 0, 64, H, "y"); fill(x, 816, 0, 64, 30, "Y");
    for (let i = 0; i < 10; i++) fill(x, 818 + (i * 23) % 60, 4 + (i * 37) % 60, 1, 1, i % 3 ? "t" : "A");
    fill(x, 816, 98, 64, 38, "u");
    for (let j = 0; j < 6; j++) fill(x, 814 + j, 92 + j, 68 - j * 2, 1, j < 2 ? "t" : "u");
    fill(x, 834, 106, 6, 8, "a"); fill(x, 852, 106, 6, 8, "o");
    fill(x, 816, 112, 52, 2, "z"); for (let i = 820; i < 868; i += 8) fill(x, i, 114, 1, 22, "z");
    fill(x, 816, G, 64, H - G, "s"); fill(x, 816, G, 64, 3, "w"); fill(x, 816, G + 3, 64, 1, "t");
    fill(x, 868, 108, 8, 28, "z"); fill(x, 869, 109, 6, 26, "x"); snowTop(x, 868, 108, 8);

    // 壁紙と天井
    fill(x, 0, 0, 808, H, "c");
    for (let j = 12; j < 126; j += 8) for (let i = (j / 8) % 2 ? 4 : 0; i < 808; i += 8) fill(x, i, j, 1, 1, "f");
    fill(x, 0, 0, 808, 6, "b"); fill(x, 0, 5, 808, 1, "B");
    fill(x, 0, 6, 56, 123, "f");
    for (let j = 10; j < 126; j += 8) for (let i = (j / 8) % 2 ? 4 : 0; i < 56; i += 8) fill(x, i, j, 1, 1, "c");
    fill(x, 0, 129, 808, 7, "f"); fill(x, 0, 129, 808, 1, "n");
    // 床
    fill(x, 0, G, 816, H - G, "n"); fill(x, 0, G, 816, 1, "B");
    for (let j = G + 6; j < H; j += 6) fill(x, 0, j, 816, 1, "b");
    for (let j = G; j < H; j += 6) for (let i = (((j - G) / 6) % 2) * 20; i < 816; i += 40) fill(x, i, j + 1, 1, 5, "b");

    // 本棚
    fill(x, 56, 6, 52, 117, "b"); fill(x, 58, 8, 48, 104, "B");
    const books = ["r", "i", "g", "a", "l", "R", "h", "o", "I", "L", "m", "j"];
    [[8, 33], [35, 59], [61, 85], [87, 110]].forEach(([top, bot], row) => {
      fill(x, 58, bot, 48, 2, "n");
      let i = 60, n = row * 5;
      while (i < 104) {
        const bw = 3 + (n * 7) % 3, bh = bot - top - 3 - (n * 5) % 7;
        if (i + bw > 104) break;
        fill(x, i, bot - bh, bw, bh, books[n % books.length]);
        fill(x, i, bot - bh + 2, bw, 1, "w");
        i += bw + (n % 4 === 3 ? 2 : 0);
        n += 1;
      }
    });
    fill(x, 56, 112, 52, 11, "b"); fill(x, 58, 114, 48, 1, "n"); fill(x, 78, 117, 8, 2, "n");
    fill(x, 56, 122, 52, 1, "B");
    // 本棚の下のすき間は、暗い
    fill(x, 58, 123, 48, 13, "N"); fill(x, 56, 123, 2, 13, "b"); fill(x, 106, 123, 2, 13, "b");
    fill(x, 56, 129, 2, 7, "B"); fill(x, 106, 129, 2, 7, "B");
    // ほこり
    fill(x, 30, 133, 4, 2, "s"); fill(x, 31, 132, 2, 1, "s");

    // ケージ。扉が開いて、空っぽ
    fill(x, 124, 130, 60, 6, "z"); fill(x, 125, 131, 58, 1, "s");
    fill(x, 126, 124, 56, 6, "f"); for (let i = 128; i < 182; i += 3) fill(x, i, 124 + (i % 2), 2, 1, "n");
    fill(x, 126, 92, 56, 2, "s");
    for (let i = 126; i <= 180; i += 4) fill(x, i, 94, 1, 30, "s");
    fill(x, 126, 108, 56, 1, "s");
    fill(x, 132, 112, 18, 12, "b"); fill(x, 130, 110, 22, 2, "B"); fill(x, 138, 116, 6, 8, "N");   // 小さな小屋
    fill(x, 162, 118, 10, 6, "w"); fill(x, 163, 119, 8, 2, "t"); fill(x, 164, 117, 2, 1, "n"); fill(x, 168, 117, 2, 1, "f");  // 餌の皿
    fill(x, 182, 100, 1, 22, "s"); fill(x, 183, 101, 12, 1, "s"); fill(x, 183, 121, 12, 1, "s");   // 開いた扉
    for (let i = 186; i < 195; i += 4) fill(x, i, 101, 1, 21, "s");

    // 柵の扉の柱
    [284, 296].forEach(l => { fill(x, l, 70, 4, 66, "B"); fill(x, l + 1, 71, 2, 64, "b"); fill(x, l - 1, 68, 6, 3, "B"); });

    // 踏み板から台所の戸までの線
    for (let i = 342; i < 452; i += 4) fill(x, i, 132, 2, 1, "x");
    for (let j = 66; j < 132; j += 4) fill(x, 452, j, 1, 2, "x");
    for (let i = 452; i < 466; i += 4) fill(x, i, 66, 2, 1, "x");

    // 踏み台、棚、台所の台、吊り戸棚
    fill(x, 356, 112, 24, 4, "n"); fill(x, 356, 115, 24, 1, "b"); fill(x, 358, 116, 3, 20, "b"); fill(x, 375, 116, 3, 20, "b"); fill(x, 360, 126, 16, 2, "b");
    fill(x, 384, 86, 32, 3, "n"); fill(x, 384, 88, 32, 1, "b"); fill(x, 388, 89, 2, 6, "z"); fill(x, 410, 89, 2, 6, "z");
    fill(x, 392, 78, 6, 8, "j"); fill(x, 393, 76, 4, 2, "w"); fill(x, 402, 80, 8, 6, "r"); fill(x, 403, 79, 6, 1, "w");
    fill(x, 420, 60, 46, 4, "n"); fill(x, 420, 63, 46, 1, "b"); fill(x, 424, 64, 2, 8, "z"); fill(x, 460, 64, 2, 8, "z");
    for (let i = 428; i < 458; i += 8) { fill(x, i, 66, 1, 10, "z"); fill(x, i - 2, 76, 5, 3, i % 16 ? "s" : "x"); }
    fill(x, 412, 6, 66, 22, "b"); fill(x, 414, 8, 30, 18, "n"); fill(x, 446, 8, 30, 18, "n");
    fill(x, 442, 15, 1, 4, "B"); fill(x, 448, 15, 1, 4, "B"); fill(x, 412, 27, 66, 1, "B");

    // テーブル
    fill(x, 472, 60, 104, 4, "m"); fill(x, 472, 63, 104, 1, "M");
    fill(x, 476, 64, 4, 72, "M"); fill(x, 568, 64, 4, 72, "M"); fill(x, 480, 70, 88, 2, "M");
    fill(x, 524, 52, 12, 8, "w"); fill(x, 522, 51, 16, 1, "t"); fill(x, 526, 49, 3, 3, "r"); fill(x, 530, 48, 3, 4, "a");

    // 壁の絵と時計
    fill(x, 594, 30, 36, 26, "B"); fill(x, 596, 32, 32, 22, "j"); fill(x, 596, 46, 32, 8, "h"); fill(x, 606, 38, 10, 8, "w");
    fill(x, 642, 28, 14, 14, "w"); fill(x, 643, 29, 12, 12, "c"); fill(x, 648, 31, 1, 5, "k"); fill(x, 649, 35, 4, 1, "k");

    // ソファ
    fill(x, 676, 64, 80, 52, "g"); fill(x, 676, 64, 80, 3, "h");
    for (let i = 680; i < 752; i += 24) fill(x, i, 70, 20, 40, "h"), fill(x, i + 1, 71, 18, 1, "H");
    fill(x, 668, 112, 96, 12, "g"); fill(x, 668, 112, 96, 4, "h"); fill(x, 670, 113, 92, 1, "H");
    fill(x, 664, 106, 12, 18, "G"); fill(x, 756, 106, 12, 18, "G"); fill(x, 664, 106, 12, 2, "g"); fill(x, 756, 106, 12, 2, "g");
    fill(x, 670, 124, 4, 12, "B"); fill(x, 758, 124, 4, 12, "B");
    // ひもを掛ける金具
    fill(x, 733, 40, 4, 2, "z"); fill(x, 735, 42, 2, 4, "z"); fill(x, 733, 45, 2, 1, "z");

    // カーテンと窓の枠
    fill(x, 776, 26, 32, 2, "B");
    for (let i = 778; i < 792; i += 3) fill(x, i, 28, 3, 104, i % 2 ? "r" : "R");
    fill(x, 808, 6, 8, 24, "b"); fill(x, 808, 29, 8, 1, "B");
    fill(x, 798, 28, 8, 3, "z"); fill(x, 801, 31, 2, 2, "z");   // ひもを通す滑車
    return c;
  }

  /* ---------- ステージ2：雪の屋根と夜の公園 ---------- */

  function roofs() {
    const see = { up: "left" };                     // シーソーは、左が上がっている
    const bridge = { out: 0 }, latch = { on: 0 }, button = { on: 0 };
    const parkGate = { x: 552, y: 88, w: 6, h: 48, want: 0, open: 0, look: "bars" };
    const topGate = { x: 980, y: -200, w: 8, h: 244, want: 0, open: 0, look: "tall" };
    const rope = { x: 292, y: 88, w: 12, h: 48, out: false, side: 1, trig: { x: 306, y: 72, w: 16, h: 16 } };
    const rope2 = { x: 842, y: 44, w: 12, h: 92, out: false, side: 1, trig: { x: 846, y: 28, w: 20, h: 16 } };
    // シーソーの板の高さ。448から504まで
    const plank = px => { const l = see.up === "left" ? 78 : 86, r = see.up === "left" ? 86 : 78; return l + (r - l) * Math.max(0, Math.min(56, px - 448)) / 56; };
    const onHalf = (a, side) => { const c = mid(a); return side === "left" ? c >= 448 && c < 476 : c >= 476 && c < 504; };
    const S = {
      n: 2, width: 1120, sky: true,
      solids: [
        { x: -60, y: 80, w: 260, h: 120 },      // 左の家
        { x: 304, y: 88, w: 224, h: 112 },      // 右の家
        { x: 552, y: 36, w: 6, h: 52 },         // 公園の柵（下は門）
        { x: -60, y: G, w: 720, h: 60 },        // 道と公園
        { x: 810, y: G, w: 400, h: 60 },        // 池の向こう
        { x: 660, y: 158, w: 150, h: 40 },      // 池の底
        { x: 660, y: 148, w: 12, h: 10 }, { x: 798, y: 148, w: 12, h: 10 },   // 池の段
        { x: 900, y: 16, w: 36, h: 15 }, { x: 930, y: 31, w: 6, h: 13 },      // 木のうろ（上と奥）
        { x: 948, y: 44, w: 260, h: 150 },      // 高い塀
        { x: -60, y: -300, w: 60, h: 600 }, { x: 1120, y: -300, w: 60, h: 600 }
      ],
      ledges: [{ x: 506, y: 20, w: 20 }, { x: 852, y: 44, w: 96 }, { x: 878, y: 30, w: 22 }],   // 煙突の上、木の上、幹を越える枝
      doors: [parkGate, topGate],
      plates: [], keys: [],
      ladders: [
        { x: 200, y: 80, w: 12, h: 56, out: true, side: -1 },
        rope,
        { x: 528, y: 88, w: 12, h: 48, out: true, side: -1 },
        rope2
      ],
      climbs: [{ x: 862, y: 44, w: 20, h: 92 }],
      waters: [{ x: 660, y: 138, w: 150, h: 24 }],
      touches: [
        { box: { x: 560, y: 96, w: 14, h: 40 }, then: api => { latch.on = 1; parkGate.want = 1; api.sound("click"); api.sound("gate"); api.moved(); } },
        { box: { x: 924, y: 32, w: 6, h: 12 }, then: api => { button.on = 1; topGate.want = 1; api.sound("click"); api.sound("gate"); api.moved(); } }
      ],
      pulls: [{ x: 722, w: 28, deep: 150, ready: () => !bridge.out, then: api => { bridge.out = .001; api.sound("lever"); api.sound("bridge"); api.moved(); } }],
      chan: { x: 1050, y: 44, face: -1, near: a => a.x > 990 && a.y + a.h <= 46 },
      starts: { bota: [40, 80], momo: [64, 80], baku: [92, 80] },
      checks: [{ x: 60, y: 80 }, { x: 340, y: 88 }, { x: 600, y: G }, { x: 836, y: G }],
      // ここからは、だれを使うかは書かない。新しい操作の説明だけ
      tips: [
        { id: "ladder", text: "はしごは、ジャンプを押し続けると登れる", when: st => st.list.some(a => a.mode === "free" && S.ladders.some(L => L.out && L.u >= 1 && mid(a) > L.x && mid(a) < L.x + L.w && a.y + a.h > L.y + 2)) },
        { id: "cling", text: "とくぎで、しがみつける", when: st => atWall(st, S) },
        { id: "up", text: "ジャンプを押し続けると、登れる", when: st => st.list.some(a => a.mode === "cling") }
      ],
      need(st) {
        const b = st.who.bota;
        if (!rope.out) return "momo";
        if (!parkGate.want) {
          if (see.up === "right") return "baku";
          return onHalf(b, "right") && b.ground && b.mode === "free" ? "baku" : "bota";
        }
        if (!bridge.out) return "baku";
        if (!rope2.out) return "momo";
        if (!topGate.want) return "bota";
        return null;
      },
      extra() {
        const solids = [];
        for (let i = 0; i < 14; i++) { const x = 448 + i * 4, top = plank(x + 2); solids.push({ x: x, y: top, w: 4, h: 88 - top }); }
        return { solids: solids, ledges: bridge.out >= 1 ? [{ x: 656, y: G, w: 158 }] : [] };
      },
      work(st, dt, api) {
        if (bridge.out > 0 && bridge.out < 1) bridge.out = Math.min(1, bridge.out + dt * 1.6);
        // 上がっている側に、重い子が乗ったら、反対側が跳ね上がる
        const heavy = st.list.find(a => a.b.heavy && a.mode === "free" && a.ground && onHalf(a, see.up) && a.y + a.h < 87.5);
        if (!heavy) return;
        const low = see.up === "left" ? "right" : "left";
        const riders = st.list.filter(o => o !== heavy && !o.b.heavy && o.mode === "free" && o.ground && onHalf(o, low));
        see.up = low;
        api.sound("boing");
        // 板の中にめりこんだ子は、板の上へ出す
        st.list.forEach(o => {
          if (o.x + o.w <= 448 || o.x >= 504 || o.mode === "ladder" || o.mode === "cling") return;
          let top = 88;
          for (let i = 0; i < 14; i++) { const x = 448 + i * 4; if (o.x + o.w > x && o.x < x + 4) top = Math.min(top, plank(x + 2)); }
          if (o.y + o.h > top) o.y = top - o.h;
        });
        riders.forEach(o => {
          o.vy = -o.b.toss; o.ground = false; o.coyote = 0; o.buffer = 0; o.glide = false; o.vx = 0;
          const peak = o.y + o.h - o.b.toss * o.b.toss / (2 * FALL);   // いちばん高い所での足もと
          // 右から跳ね上がって、煙突の上まで届くなら、板より上へ出てから煙突の上へ向かう
          o.toss = { vx: low === "right" && peak < 18 ? (516 - mid(o)) / (o.b.toss / FALL + Math.sqrt(2 * (20 - peak) / FALL) - .03) : 0 };
        });
      },
      see: see, plank: plank, bridge: bridge, latch: latch, button: button, rope: rope, rope2: rope2, parkGate: parkGate, topGate: topGate
    };
    S.back = paintRoofs(S);
    return S;
  }

  function paintRoofs(S) {
    const c = paper(S.width, H), x = pen(c);
    // 左の家
    fill(x, 0, 80, 200, 56, "m");
    for (let j = 84; j < G; j += 6) fill(x, 0, j, 200, 1, "M");
    fill(x, -4, 76, 208, 6, "B"); snowTop(x, -4, 77, 208);
    [16, 60, 104, 148].forEach((l, i) => windowLit(x, l, 96, 14, 16, i % 2 === 0));
    fill(x, 120, 50, 12, 26, "B"); fill(x, 119, 48, 14, 2, "w");
    // 鉄のはしご（2本）
    [[200, 80], [528, 88]].forEach(([l, t]) => {
      fill(x, l + 1, t, 1, G - t, "z"); fill(x, l + 10, t, 1, G - t, "z");
      for (let j = t + 3; j < G; j += 6) fill(x, l + 1, j, 10, 1, "x");
    });
    // 家と家の間の道
    fill(x, 200, G, 104, H - G, "w"); fill(x, 200, G + 14, 104, H - G - 14, "t");
    for (let i = 204; i < 304; i += 7) fill(x, i, G + 4 + (i % 3), 3, 1, "t");
    lamp(x, 250, G);
    // 右の家
    fill(x, 304, 88, 224, 48, "f");
    for (let j = 92; j < G; j += 6) fill(x, 304, j, 224, 1, "c");
    fill(x, 300, 84, 230, 6, "G"); snowTop(x, 300, 85, 230);
    [320, 368, 416, 464].forEach((l, i) => windowLit(x, l, 100, 14, 16, i % 3 !== 1));
    fill(x, 492, 116, 16, 20, "B"); fill(x, 504, 126, 2, 2, "a");
    // 煙突（上に乗れる）
    bricks(x, 506, 20, 20, 64, "m", "M");
    fill(x, 504, 18, 24, 4, "M"); snowTop(x, 504, 19, 24);
    for (let j = 0; j < 3; j++) fill(x, 512 + j * 3, 12 - j * 4, 2, 2, "s");
    // 柵の手前の地面
    fill(x, 528, G, 32, H - G, "w"); fill(x, 528, G + 14, 32, H - G - 14, "t");
    // 公園。雪の地面
    fill(x, 552, G, 568, H - G, "w"); fill(x, 552, G + 14, 568, H - G - 14, "t");
    for (let i = 556; i < 1120; i += 7) fill(x, i, G + 4 + (i % 3), 3, 1, "t");
    // 柵（上の部分）と、公園の中の柵
    fill(x, 552, 36, 6, 52, "z"); fill(x, 553, 36, 1, 52, "x");
    fill(x, 550, 34, 10, 3, "z"); fill(x, 551, 33, 8, 1, "w");
    for (let i = 580; i < 652; i += 8) { fill(x, i, 112, 2, 24, "z"); fill(x, i - 1, 110, 4, 2, "z"); }
    fill(x, 578, 118, 76, 2, "z");
    lamp(x, 616, G);
    // 池（水は後から描く）
    fill(x, 660, G, 150, H - G, "v");
    fill(x, 660, 148, 12, 10, "x"); fill(x, 798, 148, 12, 10, "x");
    fill(x, 660, 158, 150, 2, "x");
    for (let i = 664; i < 806; i += 9) fill(x, i, 156, 3, 2, "s");
    fill(x, 656, G - 2, 6, 4, "s"); fill(x, 808, G - 2, 6, 4, "s");
    // 高い木
    fill(x, 862, 44, 20, 92, "b");
    for (let j = 48; j < G; j += 7) { fill(x, 865 + (j % 3), j, 1, 4, "B"); fill(x, 874 - (j % 4), j + 2, 1, 4, "n"); }
    fill(x, 860, G - 4, 24, 4, "b"); fill(x, 858, G - 2, 28, 2, "B");
    fill(x, 852, 44, 96, 4, "b"); fill(x, 852, 44, 96, 1, "n"); fill(x, 852, 47, 96, 1, "B");
    snowTop(x, 852, 44, 96);
    // うろのある幹（上と奥は壁）
    fill(x, 900, 16, 36, 28, "b");
    for (let j = 18; j < 31; j += 6) fill(x, 904 + (j % 4), j, 1, 4, "B");
    fill(x, 900, 31, 30, 13, "N"); fill(x, 900, 31, 30, 1, "B");
    snowTop(x, 900, 16, 36);
    // 幹の上へ登る枝
    fill(x, 878, 30, 22, 3, "b"); fill(x, 878, 32, 22, 1, "B"); fill(x, 884, 33, 2, 2, "b");
    snowTop(x, 878, 30, 22);
    // 葉
    [[858, 6, 30], [884, -4, 40], [924, 2, 30], [890, 18, 18]].forEach(([l, t, r]) => {
      for (let j = -r; j <= r; j++) for (let i = -r; i <= r; i++) {
        if (i * i + j * j > r * r * .3 && i * i + j * j <= r * r && t + j < 30 && (l + i < 900 || t + j < 13 || l + i > 936)) {
          if ((i * 3 + j * 5) % 7 === 0) continue;
          fill(x, l + i, t + j, 1, 1, j < -r * .3 ? "h" : "g");
        }
      }
    });
    // 高い塀と、上の門の柱
    bricks(x, 948, 44, 172, 92, "x", "v");
    fill(x, 948, 42, 172, 3, "s"); snowTop(x, 948, 44, 172);
    fill(x, 974, 0, 6, 44, "x"); fill(x, 988, 0, 6, 44, "x");
    fill(x, 972, 0, 24, 4, "s"); fill(x, 975, 4, 1, 40, "v"); fill(x, 989, 4, 1, 40, "v");
    return c;
  }

  /* ---------- ステージ3：路地 ---------- */

  function alley() {
    const awning = { out: 0 };
    const small = { x: 520, y: 104, w: 10, h: 32, want: 0, open: 0, look: "small", hole: true };
    const rnd = dice(20261222);
    const icicles = [];
    for (let ix = 150; ix <= 330; ix += 6) icicles.push({ x: ix, y: 0, vy: 0, state: "hang", t: rnd() * .4 });
    const S = {
      n: 3, width: 760, alley: true,
      solids: [
        { x: -60, y: G, w: 900, h: 60 },
        { x: -60, y: -300, w: 60, h: 600 },
        { x: 520, y: -300, w: 10, h: 404 },     // 小さな扉の上の壁
        { x: 680, y: -300, w: 80, h: 423 },     // 最後の建物。下に13点のすきま
        { x: 760, y: -300, w: 60, h: 600 }
      ],
      ledges: [{ x: 386, y: 50, w: 70 }],       // 塀の上
      doors: [small],
      plates: [{ x: 104, w: 24, y: G, down: false }],
      keys: [{ x: 444, y: 50, holder: null, used: false, door: small }],
      ladders: [],
      climbs: [{ x: 390, y: 50, w: 62, h: 86 }],
      waters: [], touches: [], pulls: [],
      chan: { x: 626, y: G, face: -1, near: a => a.x > 532 && Math.abs(mid(a) - 626) < 60, hide: true },
      starts: { bota: [40, G], momo: [62, G], baku: [86, G] },
      checks: [{ x: 40, y: G }, { x: 356, y: G }, { x: 560, y: G }],
      // だれを使うかは書かない。操作の説明だけ（ステージ3から始めたときにも出るように）
      tips: [
        { id: "cling", text: "とくぎで、しがみつける", when: st => atWall(st, S) },
        { id: "up", text: "ジャンプを押し続けると、登れる", when: st => st.list.some(a => a.mode === "cling") },
        { id: "hole", text: "鍵穴の前で、とくぎで出せる", when: st => st.who.bota.hold && mid(st.who.bota) > 480 && !small.want }
      ],
      need(st) {
        const bota = st.who.bota, momo = st.who.momo, key = S.keys[0], held = S.plates[0].down;
        if (small.want) return "bota";
        if (key.holder === bota) return "bota";
        if (key.holder === momo) return mid(bota) > 340 || held ? "bota" : "baku";
        return mid(momo) > 340 || held ? "momo" : "baku";
      },
      work(st, dt, api) {
        const want = S.plates[0].down ? 1 : 0;
        awning.out += Math.max(-dt * 3, Math.min(dt * 3, want - awning.out));
        const cover = 146 + 190 * awning.out;                 // 屋根がここまで出ている
        const busy = st.list.some(a => mid(a) > 108 && mid(a) < 372);   // 近くにだれかいる間だけ、つららが落ちる
        icicles.forEach(c => {
          c.t -= dt;
          if (c.state === "hang") {
            if (!busy) return;
            // 屋根に守られていない子の真上なら、すぐに揺れる
            const under = c.x >= cover && st.list.some(a => a.mode === "free" && a.safe <= 0 && Math.abs(mid(a) + a.vx * .3 - c.x) < 4);
            if (c.t <= 0 || under) { c.state = "shake"; c.t = under ? .06 : .1; }
          } else if (c.state === "shake") {
            if (c.t <= 0) { c.state = "fall"; c.y = 0; c.vy = 60; }
          } else if (c.state === "fall") {
            c.vy += 900 * dt; c.y += c.vy * dt;
            const tip = 62 + c.y;
            if (c.x < cover && tip >= 70) { c.state = "stuck"; c.t = .45; c.y = 8; api.tap(); return; }
            for (const a of st.list) {
              if (a.mode !== "free" || a.safe > 0) continue;
              if (overlap({ x: c.x - 1.5, y: tip - 6, w: 3, h: 6 }, { x: a.x + 1, y: a.y + 1, w: a.w - 2, h: a.h - 1 })) { api.hurt(a, c.x); c.state = "grow"; c.t = .25; api.crash(c.x, tip); return; }
            }
            if (tip >= G) { c.state = "grow"; c.t = .25; api.crash(c.x, G); }
          } else if (c.state === "stuck") {
            if (c.t <= 0) { c.state = "grow"; c.t = .25; api.crash(c.x, 70); }
          } else if (c.t <= 0) { c.state = "hang"; c.t = .05 + rnd() * .3; }
        });
      },
      icicles: icicles, awning: awning, small: small
    };
    S.back = paintAlley(S);
    return S;
  }

  function paintAlley(S) {
    const c = paper(S.width, H), x = pen(c);
    // 夜空のすき間
    fill(x, 0, 0, S.width, H, "y"); fill(x, 0, 0, S.width, 14, "Y");
    for (let i = 0; i < 30; i++) fill(x, (i * 59) % S.width, 2 + (i * 13) % 12, 1, 1, i % 4 ? "t" : "A");
    // 奥の建物
    bricks(x, 0, 12, 146, 124, "u", "y");
    [[16, 30], [56, 30], [96, 30], [16, 74], [96, 74]].forEach(([l, t], i) => windowLit(x, l, t, 14, 18, i % 2 === 0));
    // 踏み板から、屋根の箱までの線
    for (let i = 130; i < 140; i += 4) fill(x, i, 133, 2, 1, "x");
    for (let j = 72; j < 133; j += 4) fill(x, 140, j, 1, 2, "x");
    // つららの家。軒と、屋根の出るところ
    fill(x, 146, 14, 192, 122, "v");
    for (let j = 18; j < 50; j += 7) fill(x, 146, j, 192, 1, "u");
    [170, 214, 258, 302].forEach((l, i) => windowLit(x, l, 22, 14, 18, i !== 2));
    fill(x, 142, 50, 200, 6, "B"); fill(x, 142, 50, 200, 1, "b"); snowTop(x, 142, 51, 200);
    fill(x, 146, 56, 192, 80, "u");
    for (let j = 60; j < G; j += 8) for (let i = 146 + ((j / 8) % 2) * 6; i < 338; i += 12) fill(x, i, j, 8, 1, "y");
    fill(x, 138, 64, 10, 10, "z"); fill(x, 139, 65, 8, 8, "x"); fill(x, 140, 68, 6, 1, "z");   // 屋根をしまう箱
    fill(x, 200, 98, 20, 38, "B"); fill(x, 202, 100, 16, 36, "N"); fill(x, 214, 118, 2, 2, "a");
    fill(x, 266, 92, 30, 22, "N"); fill(x, 268, 94, 26, 18, "o"); fill(x, 280, 94, 1, 18, "N");
    // 塀のある所
    bricks(x, 338, 30, 182, 106, "u", "y");
    [[352, 40], [470, 40]].forEach(([l, t]) => windowLit(x, l, t, 14, 18, l > 400));
    fill(x, 386, 50, 70, 86, "x");
    for (let j = 50; j < G; j += 6) { fill(x, 386, j, 70, 1, "v"); for (let i = 386 + ((j / 6) % 2) * 7; i < 456; i += 14) fill(x, i, j, 1, 6, "v"); }
    fill(x, 384, 48, 74, 3, "s"); snowTop(x, 384, 50, 74);
    // ツタ（しがみつける所）
    for (let i = 392; i < 452; i += 5) for (let j = 56 + (i % 9); j < G; j += 7 + (i % 3)) {
      fill(x, i, j, 2, 2, (i + j) % 3 ? "g" : "h");
      if ((i + j) % 4 === 0) fill(x, i + 1, j + 2, 1, 3, "G");
    }
    // 小さな扉の建物
    fill(x, 520, 0, 160, G, "m");
    for (let j = 4; j < G; j += 6) fill(x, 520, j, 160, 1, "M");
    fill(x, 518, 100, 14, 4, "B");
    [[548, 30], [600, 30], [548, 76]].forEach(([l, t], i) => windowLit(x, l, t, 14, 18, i === 1));
    // 最後のすきま。建物と建物の間が細く暗い
    fill(x, 680, 0, 80, G, "v");
    for (let j = 4; j < G; j += 6) fill(x, 680, j, 80, 1, "u");
    fill(x, 696, 0, 12, 123, "Y"); fill(x, 697, 0, 10, 123, "k");
    fill(x, 680, 123, 80, 13, "k"); fill(x, 680, 123, 80, 1, "Y");
    fill(x, 676, 112, 8, 11, "b"); fill(x, 676, 112, 8, 1, "n"); snowTop(x, 676, 112, 8);
    // 地面
    fill(x, 0, G, S.width, H - G, "w"); fill(x, 0, G + 14, S.width, H - G - 14, "t");
    for (let i = 4; i < S.width; i += 7) fill(x, i, G + 4 + (i % 3), 3, 1, "t");
    fill(x, 680, G, 80, 3, "s");
    lamp(x, 58, G); lamp(x, 600, G);
    return c;
  }

  const STAGES = [house, roofs, alley];

  /* ---------- 音 ----------
     音ボタンを押すまでは鳴らさない。曲は、雪の夜を走って追いかけるような、はずむピコピコ曲 */

  const BEAT = 60 / 144 / 2;          // 8分音符1つの長さ（秒）
  // 歌のふし。[高さ(MIDIの番号), 8分音符いくつ]。1小節は8つ。0は休み
  const TUNE = [
    [76, 2], [79, 1], [76, 1], [84, 2], [79, 2],
    [81, 1], [79, 1], [77, 1], [76, 1], [74, 2], [71, 2],
    [72, 2], [76, 1], [81, 1], [84, 2], [81, 2],
    [81, 1], [79, 1], [77, 1], [76, 1], [77, 2], [72, 2],
    [76, 2], [79, 1], [76, 1], [84, 2], [79, 2],
    [83, 1], [81, 1], [79, 1], [77, 1], [74, 2], [79, 2],
    [81, 2], [77, 1], [81, 1], [79, 2], [74, 2],
    [72, 4], [0, 2], [79, 1], [81, 1],
    [84, 2], [81, 1], [77, 1], [81, 2], [84, 2],
    [86, 2], [83, 1], [79, 1], [83, 2], [86, 2],
    [88, 2], [86, 1], [83, 1], [79, 2], [83, 2],
    [84, 1], [83, 1], [81, 1], [76, 1], [81, 4],
    [77, 1], [81, 1], [86, 2], [84, 1], [81, 1], [77, 2],
    [79, 1], [83, 1], [86, 2], [83, 1], [79, 1], [74, 2],
    [76, 1], [79, 1], [84, 2], [81, 1], [84, 1], [81, 2],
    [84, 2], [79, 2], [74, 1], [76, 1], [79, 2]
  ];
  // 半小節ごとの和音
  const HARM = "C C G G Am Am F F C C G G F G C C F F G G Em Em Am Am Dm Dm G G C F C G".split(" ");
  const CHORD = {                     // [低い音, その5度上, 和音]
    C: [48, 55, [60, 64, 67]], Am: [45, 52, [57, 60, 64]], F: [41, 48, [57, 60, 65]],
    G: [43, 50, [59, 62, 67]], Dm: [50, 57, [57, 62, 65]], Em: [52, 59, [59, 64, 67]]
  };
  const LOOP = HARM.length * 4;       // 1回りのこま数

  function sounder() {
    let ac = null, on = false, held = false, want = true;
    let song = false, fadeEnd = 0, at = 0, pos = 0;
    let out = null, fx = null, bgm = null, lead = null, chord = null, bass = null, drum = null, waves = null, grain = null;
    const hz = m => 440 * Math.pow(2, (m - 69) / 12);

    // こまごとの、歌のふしの音
    const notes = [];
    let k = 0;
    TUNE.forEach(n => { notes[k] = n[0] ? n : null; for (let i = 1; i < n[1]; i++) notes[k + i] = null; k += n[1]; });

    function boot() {
      const A = window.AudioContext || window.webkitAudioContext;
      if (!A) return;
      try { ac = new A(); build(); } catch (e) {
        try { const r = ac && ac.close && ac.close(); if (r && r.catch) r.catch(() => {}); } catch (x) { /* そのまま */ }
        ac = null;
      }
    }

    function build() {
      const gain = (v, to) => { const g = ac.createGain(); g.gain.value = v; if (to) g.connect(to); return g; };
      const squeeze = ac.createDynamicsCompressor();
      squeeze.threshold.value = -12; squeeze.knee.value = 8; squeeze.ratio.value = 4;
      squeeze.attack.value = .003; squeeze.release.value = .25;
      squeeze.connect(ac.destination);
      out = gain(0, squeeze);
      fx = gain(.9, out);
      bgm = gain(0, out);
      lead = gain(1, bgm);
      const echo = ac.createDelay(1), soft = ac.createBiquadFilter(), again = gain(.25), wet = gain(.16, bgm);
      echo.delayTime.value = BEAT * 1.5;
      soft.type = "lowpass"; soft.frequency.value = 2400;
      lead.connect(echo); echo.connect(soft); soft.connect(again); again.connect(echo); soft.connect(wet);
      chord = gain(1, bgm);
      const low = ac.createBiquadFilter();
      low.type = "lowpass"; low.frequency.value = 1100; low.connect(bgm);
      bass = gain(1, low);
      drum = gain(1, bgm);
      const wave = d => {
        const n = 40, re = new Float32Array(n), im = new Float32Array(n);
        for (let i = 1; i < n; i++) re[i] = 2 / (i * Math.PI) * Math.sin(i * Math.PI * d);
        return ac.createPeriodicWave(re, im);
      };
      waves = { thin: wave(.125), mid: wave(.25) };
      grain = ac.createBuffer(1, ac.sampleRate, ac.sampleRate);
      const d = grain.getChannelData(0);
      for (let i = 0; i < d.length; i += 2) { d[i] = Math.random() < .5 ? -1 : 1; if (i + 1 < d.length) d[i + 1] = d[i]; }
    }

    function voice(to, wave, f0, f1, t, len, vol, sus, wob) {
      const o = ac.createOscillator(), g = ac.createGain();
      if (typeof wave === "string") o.type = wave; else o.setPeriodicWave(wave);
      o.frequency.setValueAtTime(f0, t);
      if (f1) o.frequency.exponentialRampToValueAtTime(f1, t + len);
      const s = sus === undefined ? .7 : sus, d = Math.min(.08, len * .4), r = Math.min(.04, len * .3);
      g.gain.setValueAtTime(0, t);
      g.gain.linearRampToValueAtTime(vol, t + .005);
      g.gain.linearRampToValueAtTime(vol * s, t + d);
      g.gain.setValueAtTime(vol * s, t + len - r);
      g.gain.linearRampToValueAtTime(0, t + len);
      if (wob && len > .3) {
        const l = ac.createOscillator(), w = ac.createGain();
        l.frequency.value = 5.5;
        w.gain.setValueAtTime(0, t);
        w.gain.linearRampToValueAtTime(0, t + .2);
        w.gain.linearRampToValueAtTime(f0 * .008, t + .4);
        l.connect(w); w.connect(o.frequency);
        l.start(t); l.stop(t + len + .05);
      }
      o.connect(g); g.connect(to);
      o.start(t); o.stop(t + len + .05);
    }

    function hiss(to, t, len, vol, f0, f1, type, rise) {
      const s = ac.createBufferSource(), f = ac.createBiquadFilter(), g = ac.createGain();
      s.buffer = grain; s.loop = true;
      f.type = type || "bandpass";
      f.frequency.setValueAtTime(f0, t);
      if (f1) f.frequency.exponentialRampToValueAtTime(f1, t + len);
      if (rise) { g.gain.setValueAtTime(.001, t); g.gain.exponentialRampToValueAtTime(vol, t + rise); } else g.gain.setValueAtTime(vol, t);
      g.gain.exponentialRampToValueAtTime(.001, t + len);
      s.connect(f); f.connect(g); g.connect(to);
      s.start(t, Math.random() * .8); s.stop(t + len + .02);
    }

    // 曲の1こま
    function beat(i, t) {
      const c = CHORD[HARM[i >> 2]], q = i & 3, s = i & 7, n = notes[i];
      if (n) voice(lead, waves.mid, hz(n[0]), 0, t, n[1] * BEAT - .02, .14, .72, n[1] > 2);
      voice(bass, "square", hz(q % 2 ? c[0] + 12 : c[0]), 0, t, BEAT - .03, .08, .6);
      if (q === 1 || q === 3) c[2].forEach(m => voice(chord, waves.thin, hz(m), 0, t, .08, .028, .3));
      hiss(drum, t, .03, s % 2 ? .04 : .02, 7000, 0, "highpass");
      if (s === 2 || s === 6) hiss(drum, t, .09, .06, 1800, 900);
      if (s === 0 || s === 4) voice(drum, "triangle", 160, 50, t, .1, .2, .5);
    }

    function startSong() {
      if (!ac || (song && !fadeEnd)) return;
      const now = ac.currentTime;
      song = true; fadeEnd = 0; pos = 0; at = now + .08;
      bgm.gain.cancelScheduledValues(now);
      bgm.gain.setValueAtTime(.45, now);
    }

    function stopSong(fade) {
      if (!ac || !song) return;
      const now = ac.currentTime;
      fadeEnd = now + fade;
      bgm.gain.cancelScheduledValues(now);
      bgm.gain.setValueAtTime(bgm.gain.value, now);
      bgm.gain.linearRampToValueAtTime(0, fadeEnd);
    }

    function tick() {
      if (!ac || !on || held || !song) return;
      const now = ac.currentTime;
      if (fadeEnd && now > fadeEnd) { song = false; fadeEnd = 0; return; }
      if (at < now) at = now + .03;
      try { while (at < now + .15) { beat(pos, at); pos = (pos + 1) % LOOP; at += BEAT; } } catch (e) { song = false; }
    }

    function blip(kind) {
      const t = ac.currentTime + .005, S = fx, W = waves;
      if (kind === "jump") voice(S, W.mid, 330, 700, t, .11, .09, .8);
      else if (kind === "swap") { voice(S, W.thin, hz(84), 0, t, .05, .07, .7); voice(S, W.thin, hz(91), 0, t + .05, .08, .07, .7); }
      else if (kind === "pick") { voice(S, "triangle", 600, 1400, t, .07, .12, .7); voice(S, W.thin, hz(96), 0, t + .06, .06, .05, .6); }
      else if (kind === "put") voice(S, "triangle", 900, 300, t, .08, .1, .7);
      else if (kind === "unlock") {
        voice(S, W.thin, 1500, 0, t, .03, .06, .5); voice(S, W.thin, 1100, 0, t + .07, .03, .06, .5);
        voice(S, "triangle", 180, 120, t + .14, .25, .08, .7); hiss(S, t + .14, .25, .04, 700, 300, "lowpass");
      }
      else if (kind === "plate") { voice(S, "triangle", 200, 90, t, .12, .14, .6); hiss(S, t, .05, .04, 900, 0, "lowpass"); }
      else if (kind === "light") voice(S, W.thin, 700, 0, t, .03, .035, .5);
      else if (kind === "gate") { hiss(S, t, .25, .05, 1200, 400, "bandpass", .05); voice(S, W.thin, 440, 660, t, .2, .04, .6); }
      else if (kind === "cord") { hiss(S, t, .12, .06, 3000, 800); voice(S, "triangle", 900, 300, t, .14, .08, .7); }
      else if (kind === "window") {
        voice(S, "triangle", 220, 330, t, .3, .08, .7);
        [84, 88, 91].forEach((m, i) => voice(S, W.thin, hz(m), 0, t + .15 + i * .06, .1, .06, .7));
        hiss(S, t + .1, .6, .03, 5000, 0, "highpass", .2);
      }
      else if (kind === "pull") voice(S, W.mid, 260, 520, t, .12, .07, .8);
      else if (kind === "nope") voice(S, W.mid, 240, 200, t, .07, .045, .7);
      else if (kind === "unroll") for (let i = 0; i < 6; i++) hiss(S, t + i * .05, .04, .05, 1600 - i * 150, 0, "bandpass");
      else if (kind === "climb") hiss(S, t, .03, .025, 2400, 0, "bandpass");
      else if (kind === "glide") hiss(S, t, .35, .03, 900, 2200, "bandpass", .1);
      else if (kind === "boing") { voice(S, W.mid, 200, 900, t, .22, .09, .8); voice(S, "triangle", 120, 60, t, .12, .14, .6); }
      else if (kind === "splash") { hiss(S, t, .4, .13, 4000, 400, "lowpass"); voice(S, W.mid, 700, 170, t, .2, .05, .7); }
      else if (kind === "sink") { hiss(S, t, .3, .07, 2000, 300, "lowpass"); voice(S, "triangle", 300, 120, t, .25, .06, .7); }
      else if (kind === "lever") { voice(S, "triangle", 300, 150, t, .1, .12, .7); hiss(S, t, .06, .04, 1500, 0, "bandpass"); }
      else if (kind === "bridge") { hiss(S, t + .05, .5, .05, 400, 900, "bandpass", .1); [72, 76, 79, 84].forEach((m, i) => voice(S, W.thin, hz(m), 0, t + .2 + i * .07, .09, .06, .7)); }
      else if (kind === "click") voice(S, W.thin, 1800, 1200, t, .04, .07, .6);
      else if (kind === "crash") { hiss(S, t, .1, .05, 6000, 2000, "highpass"); voice(S, W.thin, 2600, 1800, t, .04, .02, .6); }
      else if (kind === "hit") { voice(S, "square", 320, 90, t, .24, .09, .8); hiss(S, t, .16, .12, 1400, 300, "lowpass"); }
      else if (kind === "land") hiss(S, t, .05, .05, 900, 0, "lowpass");
      else if (kind === "back") voice(S, "triangle", 392, 880, t, .14, .1, .8);
      else if (kind === "hop") { voice(S, W.mid, 520, 1100, t, .09, .07, .8); voice(S, W.mid, 700, 1400, t + .12, .08, .05, .8); }
      else if (kind === "away") [79, 84, 88, 91, 96].forEach((m, i) => voice(S, W.thin, hz(m), 0, t + i * .05, .08, .07, .7));
      else if (kind === "found") {
        [[84, 0, .1], [88, .1, .1], [91, .2, .1], [96, .3, .4]].forEach(n => voice(S, W.mid, hz(n[0]), 0, t + n[1], n[2], .1, .75, true));
        voice(S, "triangle", hz(60), 0, t + .3, .5, .14, .8);
      }
      else if (kind === "star") {
        [88, 91, 95, 100].forEach((m, i) => voice(S, W.thin, hz(m), 0, t + i * .06, .1, .08, .7));
        voice(S, W.thin, hz(100), 0, t + .26, .5, .06, .7, true);
      } else if (kind === "done") {
        [[79, 0, .11], [84, .12, .11], [88, .24, .11], [91, .36, .32], [88, .72, .12], [91, .84, .7]].forEach(n => voice(S, W.mid, hz(n[0]), 0, t + n[1], n[2], .12, .75, true));
        [[60, 0, .34], [55, .36, .34], [60, .72, .82]].forEach(n => voice(S, "triangle", hz(n[0]), 0, t + n[1], n[2], .16, .8));
        [76, 79, 84].forEach(m => voice(S, W.thin, hz(m), 0, t + .84, .7, .035, .7));
      }
    }

    function session(type) {
      try { if (navigator.audioSession) navigator.audioSession.type = type; } catch (e) { /* 使えなくてもよい */ }
    }

    return {
      get on() { return on; },
      set(v) {
        on = !!v;
        session(on ? "playback" : "auto");
        if (on && !ac) boot();
        if (!ac) return;
        const now = ac.currentTime;
        out.gain.cancelScheduledValues(now);
        out.gain.setValueAtTime(out.gain.value, now);
        if (on) {
          if (!held && ac.state !== "running") { const r = ac.resume(); if (r && r.catch) r.catch(() => {}); }
          // 押したその場で、一度だけ鳴らしておく（鳴らないままの端末があるため）
          const s = ac.createBufferSource();
          s.buffer = ac.createBuffer(1, 1, ac.sampleRate);
          s.connect(ac.destination);
          s.start(0);
          out.gain.linearRampToValueAtTime(2, now + .03);
          if (want) startSong();
        } else {
          out.gain.linearRampToValueAtTime(0, now + .06);
          song = false; fadeEnd = 0;
        }
      },
      music(v) {
        want = v;
        if (!ac || !on) return;
        if (v) startSong(); else stopSong(1.2);
      },
      tick: tick,
      hold() {
        held = true;
        try { if (ac && ac.state === "running") { const r = ac.suspend(); if (r && r.catch) r.catch(() => {}); } } catch (e) { /* そのまま */ }
      },
      free() {
        held = false;
        try { if (ac && on) { const r = ac.resume(); if (r && r.catch) r.catch(() => {}); } } catch (e) { /* そのまま */ }
      },
      play(kind) { if (on && ac && !held) try { blip(kind); } catch (e) { /* 鳴らなくても遊べる */ } },
      close() {
        if (on) session("auto");
        on = false; song = false;
        if (ac && ac.close) { const r = ac.close(); if (r && r.catch) r.catch(() => {}); }
        ac = null;
      }
    };
  }

  /* ---------- 見た目の決まり ---------- */

  const STYLE = `
html.playing, html.playing body { overflow: hidden; overscroll-behavior: none; }
.page-game { height: 100vh; height: 100svh; min-height: 0; overflow: hidden; }
.game { flex: 1; min-height: 0; display: flex; flex-direction: column; -webkit-user-select: none; user-select: none; -webkit-touch-callout: none; touch-action: none; }
.game [hidden] { display: none !important; }
.q-bar { flex: none; display: flex; align-items: center; gap: 8px; min-height: 56px; padding: 4px 12px; }
.q-faces { flex: 1; display: flex; justify-content: center; gap: 6px; }
.q-face { position: relative; width: 52px; height: 46px; background: var(--yoru-usui); clip-path: var(--kiri); }
.q-face[aria-pressed="true"] { background: var(--yuki); }
.q-face.q-near { animation: q-glow 1.1s ease-in-out infinite; }
.q-face[aria-pressed="true"].q-near { animation-name: q-glow-on; }
@keyframes q-glow { 0%, 100% { background: var(--yoru-usui); } 50% { background: #8C7A52; } }
@keyframes q-glow-on { 0%, 100% { background: var(--yuki); } 50% { background: #F8D68C; } }
.q-pic { position: absolute; left: 50%; top: 50%; width: 42px; height: 33px; margin: -16.5px 0 0 -21px; image-rendering: pixelated; image-rendering: crisp-edges; }
.q-sound { flex: none; position: relative; width: 52px; height: 44px; background: var(--yuki); color: var(--sumi); clip-path: var(--kiri); }
.q-sound svg { position: absolute; left: 50%; top: 50%; width: 28px; height: 28px; margin: -14px 0 0 -14px; }
.q-sound .q-wave { display: none; }
.q-sound[aria-pressed="true"] .q-wave { display: inline; }
.q-sound[aria-pressed="true"] .q-off { display: none; }
.q-bar .back { flex: none; }
.q-frame { position: relative; flex: none; width: 100%; aspect-ratio: 6 / 5; background: #141D2C; overflow: hidden; }
.q-view { position: absolute; left: 0; top: 0; width: 100%; height: 100%; }
.q-tip { position: absolute; left: 8px; top: 8px; max-width: calc(100% - 16px); margin: 0; padding: 6px 10px; background: rgba(243, 239, 230, .94); color: var(--sumi); font-size: 16px; line-height: 1.45; clip-path: var(--kiri); }
.q-name { position: absolute; left: 50%; top: 27%; transform: translate(-50%, -50%); margin: 0; padding: 8px 20px; background: rgba(20, 29, 44, .84); color: var(--yuki); font-size: 18px; letter-spacing: .12em; white-space: nowrap; clip-path: var(--kiri); pointer-events: none; }
.q-rest { position: absolute; left: 0; top: 0; right: 0; bottom: 0; display: flex; align-items: center; justify-content: center; background: rgba(20, 29, 44, .66); }
.q-rest .btn { min-width: 168px; }
.q-pad { flex: 1; min-height: 0; display: flex; align-items: flex-end; justify-content: space-between; gap: 10px; padding: 8px 14px calc(14px + env(safe-area-inset-bottom)); }
.q-arrows { display: flex; gap: 10px; }
.q-col { display: flex; flex-direction: column; align-items: flex-end; gap: 8px; }
.q-key { position: relative; flex: none; width: 84px; height: clamp(54px, 11vh, 84px); background: var(--yoru-usui); clip-path: var(--kiri); }
.q-key.on { background: #566E92; }
.q-tri { position: absolute; left: 50%; top: 50%; width: 0; height: 0; border-top: 15px solid transparent; border-bottom: 15px solid transparent; }
.q-left .q-tri { border-right: 22px solid var(--yuki); margin: -15px 0 0 -13px; }
.q-right .q-tri { border-left: 22px solid var(--yuki); margin: -15px 0 0 -9px; }
.q-skill { width: 124px; height: clamp(44px, 7.5vh, 60px); background: var(--yuki); color: var(--sumi); font-size: 18px; letter-spacing: .06em; }
.q-skill.on { background: #D3CBBB; }
.q-jump { width: 124px; height: clamp(52px, 11vh, 88px); background: var(--shu); color: var(--yuki); font-size: 20px; letter-spacing: .06em; }
.q-jump.on { background: var(--shu-fukai); }
@supports (height: 1svh) {
  .q-key { height: clamp(54px, 11svh, 84px); }
  .q-skill { height: clamp(44px, 7.5svh, 60px); }
  .q-jump { height: clamp(52px, 11svh, 88px); }
}
.q-end { flex: 1; min-height: 0; display: flex; flex-direction: column; }
.q-tale { padding: 18px 24px 8px; font-size: 19px; line-height: 1.8; }
.q-end .foot { margin-top: auto; }
@media (max-width: 360px) {
  .q-bar { gap: 6px; padding-left: 8px; padding-right: 8px; }
  .q-faces { gap: 4px; }
  .q-face { width: 46px; height: 44px; }
  .q-sound { width: 46px; }
  .q-key { width: 70px; }
  .q-skill, .q-jump { width: 108px; }
  .q-pad { padding-left: 10px; padding-right: 10px; }
}`;

  function styled() {
    if (document.getElementById("s22-style")) return;
    const s = document.createElement("style");
    s.id = "s22-style";
    s.textContent = STYLE;
    document.head.appendChild(s);
  }

  function el(tag, cls, text) {
    const n = document.createElement(tag);
    if (cls) n.className = cls;
    if (text) n.textContent = text;
    return n;
  }

  /* ---------- 遊ぶ ---------- */

  const TITLE = ["わたしの家の中", "雪の屋根と夜の公園", "路地"];
  const STORY = [
    "すきまの奥に、ボタンちゃんがいた。",
    "そこには、だれかがためこんだ木の実や種が、山のように並んでいた。",
    "ボタンちゃんは、ほっぺをぱんぱんにふくらませている。",
    "すきまの入口に、見覚えのある黄色いマフラーが落ちていた。",
    "ボタ助が、ボタンちゃんをそっと抱えて、3匹で家まで連れて帰った。",
    "星のかけらを、ひとつ見つけた。"
  ];
  const MARK = dotsLater(["kkkkkkk", "kAAAAAk", ".kAAAk.", "..kAk..", "...k..."]);
  const UP = dotsLater(["...k...", "..kAk..", ".kAAAk.", "kkkkkkk"]);

  // 絵は、遊ぶときに初めて作る
  function dotsLater(rows) { let c = null; return () => c || (c = dots(rows)); }

  // 絵のまわりの透き通った所を除いた枠
  function bounds(c) {
    const d = pen(c).getImageData(0, 0, c.width, c.height).data;
    let l = c.width, t = c.height, r = -1, b = -1;
    for (let j = 0; j < c.height; j++) for (let i = 0; i < c.width; i++) {
      if (d[(j * c.width + i) * 4 + 3]) { if (i < l) l = i; if (i > r) r = i; if (j < t) t = j; if (j > b) b = j; }
    }
    return { l: l, t: t, w: r - l + 1, h: b - t + 1 };
  }

  function play(box, host) {
    const leave = host.label || "地図へ";   // 遊び終えたときのボタン
    styled();
    const pic = makePics();
    const snd = sounder();
    const far = { sky: paintSky(), hills: paintHills(), town: paintTown() };

    // 画面の部品
    const bar = el("div", "q-bar");
    const back = el("button", "back", leave);
    back.type = "button";
    const faces = el("div", "q-faces");
    const face = {};
    ORDER.forEach(id => {
      const b = el("button", "q-face");
      b.type = "button";
      b.setAttribute("aria-label", NAME[id]);
      b.setAttribute("aria-pressed", "false");
      const c = el("canvas", "q-pic"), src = pic.face[id], f = bounds(src);
      c.width = 28; c.height = 22;
      pen(c).drawImage(src, f.l, f.t, f.w, f.h, Math.floor((28 - f.w) / 2), Math.floor((22 - f.h) / 2), f.w, f.h);
      b.appendChild(c);
      b.addEventListener("click", () => pick(id));
      faces.appendChild(b);
      face[id] = b;
    });
    const loud = el("button", "q-sound");
    loud.type = "button";
    loud.setAttribute("aria-label", "音");
    loud.setAttribute("aria-pressed", "false");
    loud.innerHTML = '<svg viewBox="0 0 28 28" aria-hidden="true"><path d="M4 10h5l7-6v20l-7-6H4z" fill="#2B2B2B"/>'
      + '<path class="q-wave" d="M19.5 9.5q3 4.5 0 9M22.5 6.5q5.5 7.5 0 15" fill="none" stroke="#2B2B2B" stroke-width="2.4" stroke-linecap="round"/>'
      + '<path class="q-off" d="M19 10l7 8M26 10l-7 8" fill="none" stroke="#C9483C" stroke-width="2.6" stroke-linecap="round"/></svg>';
    bar.appendChild(back);
    bar.appendChild(faces);
    bar.appendChild(loud);

    const frame = el("div", "q-frame");
    const view = el("canvas", "q-view");
    const tipBox = el("p", "q-tip");
    tipBox.setAttribute("role", "status");
    tipBox.hidden = true;
    const nameBox = el("p", "q-name");
    nameBox.hidden = true;
    const rest = el("div", "q-rest");
    const again = el("button", "btn", "つづける");
    again.type = "button";
    rest.appendChild(again);
    rest.hidden = true;
    frame.appendChild(view);
    frame.appendChild(tipBox);
    frame.appendChild(nameBox);
    frame.appendChild(rest);

    const pad = el("div", "q-pad");
    const arrows = el("div", "q-arrows");
    const col = el("div", "q-col");
    const kl = el("button", "q-key q-left"), kr = el("button", "q-key q-right");
    const ks = el("button", "q-key q-skill", "とくぎ"), kj = el("button", "q-key q-jump", "ジャンプ");
    [[kl, "左へ"], [kr, "右へ"]].forEach(([b, n]) => { b.appendChild(el("span", "q-tri")); b.setAttribute("aria-label", n); });
    [kl, kr, ks, kj].forEach(b => { b.type = "button"; b.tabIndex = -1; });
    arrows.appendChild(kl);
    arrows.appendChild(kr);
    col.appendChild(ks);
    col.appendChild(kj);
    pad.appendChild(arrows);
    pad.appendChild(col);

    const end = el("div", "q-end");
    const tale = el("p", "q-tale");
    tale.setAttribute("role", "status");
    const endFoot = el("div", "foot");
    end.appendChild(tale);
    end.appendChild(endFoot);
    end.hidden = true;

    box.appendChild(bar);
    box.appendChild(frame);
    box.appendChild(pad);
    box.appendChild(end);
    if (document.activeElement && document.activeElement.blur) document.activeElement.blur();

    const buf = paper(W, H), bx = pen(buf);
    let vx = pen(view);

    // 画面の大きさに合わせて、にじまないように描き写す
    function fit() {
      const r = view.getBoundingClientRect(), d = window.devicePixelRatio || 1;
      const w = Math.max(W, Math.round(r.width * d)), h = Math.max(H, Math.round(r.height * d));
      if (view.width !== w || view.height !== h) { view.width = w; view.height = h; vx = pen(view); }
      rects = null;
    }

    /* 押しているボタン */
    const keys = { left: false, right: false, jump: false, skill: false };
    const kb = { left: false, right: false, jump: false, skill: false };
    const touches = new Map();
    let rects = null, jumpHit = false, skillHit = false;

    function measure() {
      rects = [["left", kl], ["right", kr], ["skill", ks], ["jump", kj]].map(([k, b]) => [k, b.getBoundingClientRect()]);
    }

    // 指の下のボタン。少し外れていても、いちばん近いボタンにする
    function which(cx, cy) {
      if (!rects) measure();
      let best = "", near = 1e9;
      rects.forEach(([k, r]) => {
        const dx = cx < r.left ? r.left - cx : cx > r.right ? cx - r.right : 0;
        const dy = cy < r.top ? r.top - cy : cy > r.bottom ? cy - r.bottom : 0;
        if (dx > 8 || dy > 10 || dx + dy >= near) return;
        near = dx + dy;
        best = k;
      });
      return best;
    }

    function sync() {
      const held = { left: kb.left, right: kb.right, jump: kb.jump, skill: kb.skill };
      touches.forEach(k => { if (k) held[k] = true; });
      if (held.jump && !keys.jump && st.mode === "play") jumpHit = true;
      if (held.skill && !keys.skill && st.mode === "play") skillHit = true;
      keys.left = held.left; keys.right = held.right; keys.jump = held.jump; keys.skill = held.skill;
      kl.classList.toggle("on", keys.left);
      kr.classList.toggle("on", keys.right);
      kj.classList.toggle("on", keys.jump);
      ks.classList.toggle("on", keys.skill);
    }

    function letGo() {
      touches.clear();
      kb.left = kb.right = kb.jump = kb.skill = false;
      sync();
      jumpHit = false;
      skillHit = false;
    }

    function down(e) {
      e.preventDefault();
      if (e.pointerType === "mouse" && pad.setPointerCapture) try { pad.setPointerCapture(e.pointerId); } catch (x) { /* なくてもよい */ }
      touches.set(e.pointerId, which(e.clientX, e.clientY));
      sync();
    }
    function slide(e) {
      if (!touches.has(e.pointerId)) return;
      touches.set(e.pointerId, which(e.clientX, e.clientY));
      sync();
    }
    function up(e) {
      touches.delete(e.pointerId);
      sync();
    }
    function hold(e) { if (e.cancelable) e.preventDefault(); }

    function key(e, on) {
      const k = e.key;
      const name = k === "ArrowLeft" ? "left" : k === "ArrowRight" ? "right"
        : k === " " || k === "Spacebar" || k === "ArrowUp" ? "jump"
        : k === "ArrowDown" || k === "x" || k === "X" || k === "z" || k === "Z" ? "skill" : "";
      if (!name) {
        if (!on || paused || e.repeat) return;
        if (k === "1" || k === "2" || k === "3") { e.preventDefault(); pick(ORDER[+k - 1]); }
        else if (k === "c" || k === "C") { e.preventDefault(); pick(ORDER[(ORDER.indexOf(st.me) + 1) % 3]); }
        return;
      }
      e.preventDefault();
      if (on && paused) return;
      kb[name] = on;
      sync();
    }
    const keyDown = e => key(e, true), keyUp = e => key(e, false);

    /* 止めると、続きから */
    let paused = false, alive = true, raf = 0, last = 0, acc = 0;

    function sleep() {
      if (paused || !alive || st.mode === "end") return;
      paused = true;
      letGo();
      rest.hidden = false;
      cancelAnimationFrame(raf);
      snd.hold();
    }
    function wake() {
      if (!paused || !alive) return;
      paused = false;
      rest.hidden = true;
      snd.free();
      last = performance.now();
      acc = 0;
      raf = requestAnimationFrame(loop);
    }
    const seen = () => { if (document.hidden) sleep(); };
    const block = e => e.preventDefault();

    pad.addEventListener("pointerdown", down);
    pad.addEventListener("pointermove", slide);
    pad.addEventListener("pointerup", up);
    pad.addEventListener("pointercancel", up);
    pad.addEventListener("lostpointercapture", up);
    [pad, frame].forEach(n => {
      n.addEventListener("touchstart", e => { if (!e.target.closest(".q-rest")) hold(e); }, { passive: false });
      n.addEventListener("touchmove", hold, { passive: false });
    });
    box.addEventListener("contextmenu", block);
    document.addEventListener("gesturestart", block);
    window.addEventListener("keydown", keyDown);
    window.addEventListener("keyup", keyUp);
    document.addEventListener("visibilitychange", seen);
    window.addEventListener("blur", sleep);
    window.addEventListener("pagehide", sleep);
    window.addEventListener("resize", fit);
    back.addEventListener("click", () => host.back());
    again.addEventListener("click", wake);
    loud.addEventListener("click", () => {
      snd.set(!snd.on);
      loud.setAttribute("aria-pressed", String(snd.on));
    });

    /* 遊んでいる間の様子 */
    const st = {
      mode: "play",                 // play 動ける / turn 次のステージへ / end 最後の場面
      n: 0, S: null, list: [], who: {}, me: "bota",
      cam: 0, time: 0, calm: 0, fx: [], mark: 0, turnT: 0, fadeIn: 0,
      flakes: [], chan: null, seen: {}, queue: [], tipT: 0, nameT: 0, tapT: 0, need: null,
      first: !host.cleared, story: null
    };
    for (let i = 0; i < 30; i++) st.flakes.push({ x: (i * 53) % W, y: (i * 37) % H, sp: 7 + (i * 7) % 11, ph: i * .7, big: i % 5 === 0 });

    const inView = px => px > st.cam - 10 && px < st.cam + W + 10;
    const camFor = a => Math.max(0, Math.min(st.S.width - W, mid(a) - W / 2 + a.face * 12));
    const wet = a => st.S.waters.some(w => overlap(a, { x: w.x, y: w.y + 2, w: w.w, h: w.h }));

    // 仕掛けから呼ぶもの
    const api = {
      sound: k => snd.play(k),
      moved: () => { st.calm = 0; },
      hurt: (a, from) => hurt(a, from, false),
      crash: (cx, cy) => { shards(cx, cy); if (st.tapT <= 0 && inView(cx)) { snd.play("crash"); st.tapT = .1; } },
      tap: () => { if (st.tapT <= 0) { snd.play("light"); st.tapT = .1; } }
    };

    function puff(cx, cy, k) {
      for (let i = 0; i < 8; i++) {
        const a = i / 8 * Math.PI * 2;
        st.fx.push({ x: cx, y: cy, vx: Math.cos(a) * 34, vy: Math.sin(a) * 34 - 20, life: .45, k: k || "w" });
      }
    }
    function spark(cx, cy) {
      for (let i = 0; i < 6; i++) {
        const a = i / 6 * Math.PI * 2 + .3;
        st.fx.push({ x: cx, y: cy, vx: Math.cos(a) * 26, vy: Math.sin(a) * 26, life: .4, k: i % 2 ? "A" : "w" });
      }
    }
    function shards(cx, cy) {
      for (let i = 0; i < 4; i++) st.fx.push({ x: cx, y: cy - 1, vx: (i - 1.5) * 22, vy: -40 - (i % 2) * 20, life: .3, k: i % 2 ? "w" : "t" });
    }
    function splash(cx, cy) {
      for (let i = 0; i < 9; i++) st.fx.push({ x: cx + i - 4, y: cy, vx: (i - 4) * 11, vy: -70 - (i % 3) * 25, life: .55, k: i % 2 ? "j" : "w" });
    }

    function animal(id, at) {
      const b = BODY[id];
      return {
        id: id, b: b, w: b.w, h: b.h, x: at[0] - b.w / 2, y: at[1] - b.h, vx: 0, vy: 0, face: 1,
        ground: true, coyote: 0, buffer: 0, walk: 0, mode: "free", hurt: 0, safe: 0, kind: "",
        hold: null, check: { x: at[0], y: at[1] }, glide: false, landed: false, toss: false,
        rope: null, zone: null, nose: 0, puff: 0, step: 0
      };
    }

    // ステージを始める。3匹とも入口から
    function begin(n) {
      const S = STAGES[n - 1]();
      st.n = n;
      st.S = S;
      st.list = ORDER.map(id => animal(id, S.starts[id]));
      st.who = {};
      st.list.forEach(a => { st.who[a.id] = a; });
      S.keys.forEach(k => { k.home = { x: k.x, y: k.y }; k.vy = 0; });
      S.ladders.forEach(L => { L.u = L.out ? 1 : 0; });
      st.chan = { x: S.chan.x, y: S.chan.y, base: S.chan.y, face: S.chan.face, state: "sit", t: 0, look: 2 };
      st.calm = 0;
      st.fx = [];
      st.mode = "play";
      st.need = null;
      ORDER.forEach(k => face[k].classList.remove("q-near"));
      pick("bota", true);
      st.cam = camFor(st.who.bota);
      world();
      if (host.reach) try { host.reach(n); } catch (e) { /* 残せなくても遊べる */ }
      nameBox.textContent = TITLE[n - 1];
      nameBox.hidden = false;
      st.nameT = 2.2;
    }

    function pick(id, quiet) {
      if (!quiet && st.mode !== "play") return;
      if (!quiet && st.me !== id) snd.play("swap");
      st.me = id;
      st.mark = 1.4;
      ORDER.forEach(k => face[k].setAttribute("aria-pressed", String(k === id)));
      jumpHit = false;
      skillHit = false;
    }

    function tip(text) {
      st.queue.push(text);
    }

    // いまぶつかる物と、乗れる物
    let solids = [], ledges = [];
    function world() {
      const S = st.S;
      solids = S.solids.concat(S.doors.filter(d => d.open < .5));
      ledges = S.ledges.slice();
      if (S.extra) { const e = S.extra(); solids = solids.concat(e.solids); ledges = ledges.concat(e.ledges); }
    }

    function hurt(a, from, water) {
      if (a.mode === "hurt") return;
      a.mode = "hurt"; a.hurt = 0; a.kind = water ? "water" : "hit";
      a.glide = false; a.toss = false; a.rope = null; a.zone = null; a.buffer = 0;
      if (water) { a.vx *= .2; a.vy = 20; splash(mid(a), st.S.waters[0].y); snd.play("splash"); }
      else { a.vx = (mid(a) < from ? -1 : 1) * 50; a.vy = -120; a.ground = false; snd.play("hit"); }
      // 持っていた鍵は、もとの場所へ
      if (a.hold) { const k = a.hold; a.hold = null; k.holder = null; k.x = k.home.x; k.y = k.home.y; k.vy = 0; }
      if (a.id === st.me) { jumpHit = false; skillHit = false; }
    }

    function respawn(a) {
      const c = a.check;
      a.x = c.x - a.w / 2; a.y = c.y - a.h; a.vx = 0; a.vy = 0; a.face = 1;
      a.mode = "free"; a.ground = true; a.safe = 1.4; a.hurt = 0;
      if (inView(c.x) || a.id === st.me) snd.play("back");
    }

    function ladderAt(a) {
      return st.S.ladders.find(L => L.out && L.u >= 1 && mid(a) > L.x - 2 && mid(a) < L.x + L.w + 2 && a.y < L.y + L.h && a.y + a.h > L.y + 2);
    }

    /* 1匹分、動かす */
    function step(a, dt) {
      const me = a.id === st.me && st.mode === "play";
      const dir = me ? (keys.right ? 1 : 0) - (keys.left ? 1 : 0) : 0;
      const hold = me && keys.jump;
      a.landed = false;
      if (a.safe > 0) a.safe -= dt;
      if (a.nose > 0) a.nose -= dt;
      if (a.puff > 0) a.puff -= dt;

      if (a.mode === "hurt") {
        a.hurt += dt;
        const water = a.kind === "water";
        a.vy = Math.min(a.vy + (water ? 120 : FALL) * dt, water ? 30 : DROP);
        if (a.ground) a.vx *= Math.pow(.02, dt);
        move(a, dt, solids, ledges);
        if (a.hurt > (water ? .9 : .8)) respawn(a);
        return;
      }

      // はしご。ジャンプを押している間だけ登る。左右を押すと、手を放す
      if (a.mode === "ladder") {
        const L = a.rope;
        a.vx = 0; a.vy = 0; a.ground = false; a.glide = false;
        if (dir) { a.mode = "free"; a.rope = null; a.face = dir; a.vx = dir * 40; a.coyote = 0; return; }
        if (hold) {
          a.y -= CLIMB * dt;
          a.step += dt;
          if (a.step > .16) { a.step = 0; snd.play("climb"); }
          if (a.y + a.h <= L.y + .5) {
            a.y = L.y - a.h; a.x = L.side > 0 ? L.x + L.w : L.x - a.w; a.face = L.side;
            a.mode = "free"; a.rope = null; a.ground = true; a.vy = 0;
          }
        }
        return;
      }

      // 木や壁にしがみついている。ジャンプを押している間だけ登り、左右に動ける
      if (a.mode === "cling") {
        const z = a.zone;
        a.vx = 0; a.vy = 0; a.ground = false; a.glide = false;
        if (dir) {
          a.face = dir;
          a.x += dir * CLIMB * dt;
          if (mid(a) < z.x || mid(a) > z.x + z.w) { a.mode = "free"; a.zone = null; a.vx = dir * 30; return; }
        }
        if (hold) {
          a.y -= CLIMB * dt;
          a.step += dt;
          if (a.step > .16) { a.step = 0; snd.play("climb"); }
          if (a.y + a.h <= z.y + .5) { a.y = z.y - a.h; a.mode = "free"; a.zone = null; a.ground = true; a.vy = 0; }
        }
        if (a.y + a.h > z.y + z.h) a.y = z.y + z.h - a.h;
        return;
      }

      const water = wet(a);
      if (water && !a.b.heavy) { hurt(a, 0, true); return; }
      const slow = water ? .6 : 1;
      if (a.toss) {
        // 跳ね上げられている間は、勝手に動かない。板より上へ出てから、横へ進む
        if (a.ground && a.vy >= 0) a.toss = false;
        else if (a.y + a.h < 75) a.vx = a.toss.vx;
      } else if (dir) {
        a.vx += dir * (a.ground ? 900 : 560) * dt;
        const top = a.glide ? a.b.air : a.b.run * slow;
        if (Math.abs(a.vx) > top) a.vx = Math.sign(a.vx) * top;
        a.face = dir;
      } else {
        const f = (a.ground ? 1100 : a.glide ? 160 : 420) * dt;
        a.vx = Math.abs(a.vx) <= f ? 0 : a.vx - Math.sign(a.vx) * f;
      }

      if (me && jumpHit && !a.toss) a.buffer = .13;
      a.coyote = a.ground ? .1 : a.coyote - dt;
      if (a.buffer > 0) {
        a.buffer -= dt;
        const L = ladderAt(a);
        if (L) {
          const at = L.x + L.w / 2 - a.w / 2;
          a.mode = "ladder"; a.rope = L; a.step = 0;
          a.x = L.side > 0 ? Math.min(at, L.x + L.w - a.w) : Math.max(at, L.x);
          a.vx = 0; a.vy = 0; a.buffer = 0; a.glide = false;
          snd.play("climb");
          return;
        }
        if (a.coyote > 0) { a.vy = -a.b.jump * (water ? .7 : 1); a.coyote = 0; a.buffer = 0; a.ground = false; snd.play("jump"); }
      }

      a.vy = Math.min(a.vy + (water ? FALL * .35 : FALL) * dt, water ? 70 : DROP);
      // ジャンプを押し続けていると、体を広げてゆっくり落ちる
      const glide = !!a.b.glide && hold && !a.ground && a.vy > 0 && !water && !a.toss;
      if (glide) { if (!a.glide) snd.play("glide"); a.vy = Math.min(a.vy, a.b.glide); }
      a.glide = glide;

      const air = !a.ground, fall = a.vy;
      move(a, dt, solids, ledges);
      if (air && a.ground) { a.landed = true; if (me && fall > 170) snd.play("land"); }
      if (a.ground && Math.abs(a.vx) > 4) a.walk += dt * Math.abs(a.vx) / 9; else a.walk = 0;
      if (a.y > H + 60) { a.vy = 0; respawn(a); }
    }

    /* とくぎ */
    function skill(a) {
      if (a.mode === "hurt" || a.toss) return;
      if (a.id === "bota") cheek(a);
      else if (a.id === "baku") nose(a);
      else hug(a);
    }

    function give(k, b) {
      if (k.holder) k.holder.hold = null;
      k.holder = b;
      b.hold = k;
      snd.play("pick");
      st.calm = 0;
    }

    // ほっぺにしまう／出す
    function cheek(a) {
      const S = st.S;
      if (a.hold) {
        const k = a.hold;
        const d = S.doors.find(d => d.hole && k.door === d && !d.want && a.y + a.h > d.y && a.y < d.y + d.h && mid(a) > d.x - 14 && mid(a) < d.x + d.w + 14);
        a.hold = null;
        k.holder = null;
        if (d) { k.used = true; d.want = 1; snd.play("unlock"); spark(d.x + d.w / 2, d.y + d.h - 22); st.calm = 0; return; }
        k.x = mid(a) + a.face * 7; k.y = a.y + a.h - 4; k.vy = 0;
        snd.play("put");
        return;
      }
      const k = S.keys.find(k => !k.used && !k.holder && Math.abs(k.x - mid(a)) < 11 && k.y > a.y - 6 && k.y < a.y + a.h + 6);
      if (k) { give(k, a); return; }
      const m = st.who.momo, mk = S.keys.find(k => k.holder === m);
      if (mk && overlap({ x: a.x - 8, y: a.y - 8, w: a.w + 16, h: a.h + 16 }, m)) { give(mk, a); return; }
      a.puff = .3;
      snd.play("nope");
    }

    // 鼻でひもを引く
    function nose(a) {
      a.nose = .45;
      const p = a.ground && st.S.pulls.find(p => mid(a) > p.x && mid(a) < p.x + p.w && a.y + a.h >= p.deep);
      if (p && p.ready()) { p.then(api); return; }
      snd.play("pull");
    }

    // しがみつく／放す
    function hug(a) {
      if (a.mode === "cling") { a.mode = "free"; a.zone = null; a.vy = 0; snd.play("land"); return; }
      const z = st.S.climbs.find(z => mid(a) > z.x && mid(a) < z.x + z.w && a.y + a.h > z.y + 2 && a.y < z.y + z.h);
      if (z && a.mode === "free") { a.mode = "cling"; a.zone = z; a.vx = 0; a.vy = 0; a.glide = false; a.step = 0; snd.play("climb"); return; }
      snd.play("nope");
    }

    /* 1こま分、進める */
    function tick(dt) {
      st.time += dt;
      if (st.mark > 0) st.mark -= dt;
      if (st.tapT > 0) st.tapT -= dt;
      if (st.fadeIn > 0) st.fadeIn -= dt;
      if (st.nameT > 0) { st.nameT -= dt; if (st.nameT <= 0) nameBox.hidden = true; }
      if (st.tipT > 0) { st.tipT -= dt; if (st.tipT <= 0) tipBox.hidden = true; }
      else if (st.queue.length && st.mode === "play") { tipBox.textContent = st.queue.shift(); tipBox.hidden = false; st.tipT = 4.2; }

      if (st.mode === "play") playTick(dt);
      else if (st.mode === "turn") {
        st.turnT += dt;
        if (st.turnT >= .6) { begin(st.n + 1); st.fadeIn = .6; }
      } else if (st.mode === "end" && st.story) st.story.t += dt;

      st.fx.forEach(f => {
        f.life -= dt;
        f.x += f.vx * dt;
        f.y += f.vy * dt;
        f.vy += 160 * dt;
      });
      st.fx = st.fx.filter(f => f.life > 0);
      st.flakes.forEach(f => { f.y += f.sp * dt; if (f.y > H) f.y -= H + 4; });
      if (st.mode === "play" || st.mode === "turn") {
        const want = camFor(st.who[st.me]);
        st.cam += (want - st.cam) * Math.min(1, dt * 6);
      }
    }

    function playTick(dt) {
      const S = st.S;
      st.calm += dt;
      S.doors.forEach(d => { const sp = dt * 2.4; d.open += Math.max(-sp, Math.min(sp, d.want - d.open)); });
      S.ladders.forEach(L => { if (L.out && L.u < 1) L.u = Math.min(1, L.u + dt * 2.2); });
      world();

      const me = st.who[st.me];
      if (skillHit) { skillHit = false; skill(me); }
      st.list.forEach(a => { if (a !== me) step(a, dt); });
      step(me, dt);
      jumpHit = false;
      if (S.work) S.work(st, dt, api);

      // 踏み板。重い子が乗っている間だけ沈む
      S.plates.forEach(p => {
        const on = st.list.some(a => a.b.heavy && a.mode === "free" && a.ground && Math.abs(a.y + a.h - p.y) < .5 && a.x + a.w > p.x + 2 && a.x < p.x + p.w - 2);
        if (on !== p.down) { p.down = on; snd.play("plate"); if (on) st.calm = 0; }
        if (p.door) {
          const d = p.door, busy = d.open >= .5 && st.list.some(a => overlap(a, d));
          d.want = on || busy ? 1 : 0;
        }
      });

      // 鍵。落ちている鍵は、下へ落ちる
      S.keys.forEach(k => {
        if (k.holder || k.used) return;
        const o = { x: k.x - 3, y: k.y - 4, w: 6, h: 4, vx: 0, vy: Math.min(k.vy + FALL * dt, DROP), ground: false };
        move(o, dt, solids, ledges);
        k.vy = o.ground ? 0 : o.vy;
        k.x = o.x + 3;
        k.y = o.y + 4;
      });
      // 茶色い子は、さわると鍵を持つ。白い子にさわると、渡す
      const m = st.who.momo, b = st.who.bota;
      if (m.mode !== "hurt" && !m.hold) {
        const k = S.keys.find(k => !k.used && !k.holder && overlap({ x: k.x - 5, y: k.y - 7, w: 10, h: 7 }, m));
        if (k) give(k, m);
      }
      if (m.hold && m.mode !== "hurt" && !b.hold && b.mode !== "hurt" && overlap(b, m)) give(m.hold, b);

      // さわると動く仕掛けと、巻いたはしご
      S.touches.forEach(t => {
        if (t.done) return;
        if (st.list.some(a => a.mode !== "hurt" && overlap(a, t.box))) { t.done = true; t.then(api); }
      });
      S.ladders.forEach(L => {
        if (L.out || !L.trig) return;
        if (st.list.some(a => a.mode !== "hurt" && overlap(a, L.trig))) { L.out = true; L.u = 0; snd.play("unroll"); st.calm = 0; }
      });

      // 戻る場所
      st.list.forEach(a => {
        if (a.mode !== "free" || !a.ground) return;
        S.checks.forEach(c => { if (Math.abs(mid(a) - c.x) < 16 && Math.abs(a.y + a.h - c.y) < 2) a.check = c; });
      });

      // 逃げた子
      const c = st.chan;
      c.t += dt;
      if (c.state === "sit") {
        if (st.list.some(a => a.mode !== "hurt" && S.chan.near(a))) { c.state = "run"; c.t = 0; c.face = 1; snd.play("hop"); st.calm = 0; }
        else if (c.t > c.look) { c.face = -c.face; c.t = 0; c.look = 1.4 + ((Math.round(c.x) * 7 + Math.round(st.time * 13)) % 20) / 10; }
      } else if (c.state === "run") {
        if (S.chan.hide) {
          c.x += 46 * dt;
          if (c.x > 706) { c.state = "gone"; c.t = 0; }
        } else {
          c.x += 70 * dt;
          c.y = c.base - Math.abs(Math.sin(c.t * Math.PI / .42)) * 30;
          if (Math.floor(c.t / .42) !== Math.floor((c.t - dt) / .42)) snd.play("hop");
          if (c.x > st.cam + W + 24 || c.x > S.width + 24) { c.state = "gone"; c.t = 0; snd.play("away"); }
        }
      } else if (c.state === "gone" && !S.chan.hide && c.t > .5 && st.n < 3) { st.mode = "turn"; st.turnT = 0; letGo(); }

      // 最後のすきまに、白い子が入った
      if (S.n === 3 && b.mode === "free" && mid(b) > 690 && b.y + b.h > 126) startStory();

      // 説明と、先へ進めないときの合図
      S.tips.forEach(t => { if (!st.seen[t.id] && t.when(st)) { st.seen[t.id] = true; tip(t.text); } });
      const need = st.calm >= WAIT ? S.need(st) : null;
      if (need !== st.need) { st.need = need; ORDER.forEach(k => face[k].classList.toggle("q-near", k === need)); }
    }

    /* 最後の場面 */
    function startStory() {
      st.mode = "end";
      snd.music(false);
      letGo();
      pad.hidden = true;
      tipBox.hidden = true;
      nameBox.hidden = true;
      faces.hidden = true;
      end.hidden = false;
      st.queue = [];
      ORDER.forEach(k => face[k].classList.remove("q-near"));
      host.clear();
      st.story = { i: 0, t: 0 };
      snd.play("found");
      show(0);
    }

    function show(i) {
      const lastLine = st.first ? 5 : 4;
      st.story.i = i;
      st.story.t = 0;
      tale.textContent = "";
      if (host.el && host.phrase) tale.appendChild(host.el("span", {}, host.phrase(STORY[i])));
      else tale.textContent = STORY[i];
      endFoot.textContent = "";
      const b = el("button", "btn", i < lastLine ? "つぎへ" : leave);
      b.type = "button";
      b.addEventListener("click", () => {
        if (i >= lastLine) { host.back(); return; }
        show(i + 1);
        snd.play(["", "away", "pick", "light", "done", "star"][i + 1]);
      });
      endFoot.appendChild(b);
    }

    /* 描く */
    function tile(c, off) {
      const o = ((Math.round(off) % c.width) + c.width) % c.width;
      for (let a = -o; a < W; a += c.width) bx.drawImage(c, a, 0);
    }

    function night(cam, t) {
      bx.drawImage(far.sky, 0, 0);
      for (let i = 0; i < 22; i++) {
        const sx = (i * 89 + 13) % W, sy = 6 + (i * 41) % 60;
        if ((t * 1.5 + i * .37) % 3 < 2.5) fill(bx, sx, sy, 1, 1, i % 4 ? "t" : "A");
      }
      tile(far.hills, cam * .2);
      tile(far.town, cam * .5);
    }

    function snow(cam, t) {
      st.flakes.forEach(f => {
        const fx = (((Math.round(f.x + Math.sin(t + f.ph) * 3 - cam * .9)) % W) + W) % W;
        fill(bx, fx, Math.round(f.y), f.big ? 2 : 1, f.big ? 2 : 1, "w");
      });
    }

    function door(d, cam) {
      const l = Math.round(d.x) - cam, u = d.open;
      if (l > W + 16 || l + d.w < -16) return;
      if (d.look === "pet") {
        // 柵の扉。開くと、左の柱の側へ回る
        const w = Math.max(2, Math.round(12 * (1 - u))), x0 = l - 2;
        fill(bx, x0, d.y + 2, w, 3, "b"); fill(bx, x0, d.y + d.h - 5, w, 3, "b");
        for (let i = 0; i < w; i += 3) fill(bx, x0 + i, d.y + 5, 2, d.h - 10, "n");
        if (u < .5) { fill(bx, l + 1, d.y + 38, 6, 9, "z"); fill(bx, l + 2, d.y + 39, 4, 7, "x"); fill(bx, l + 3, d.y + 41, 2, 2, "k"); fill(bx, l + 3, d.y + 43, 2, 1, "k"); }
      } else if (d.look === "shutter") {
        const h = Math.round(d.h * (1 - u));
        if (h > 0) {
          fill(bx, l - 1, d.y, d.w + 2, h, "b"); fill(bx, l, d.y, d.w, h, "n");
          for (let j = 3; j < h; j += 5) fill(bx, l, d.y + j, d.w, 1, "b");
          fill(bx, l - 1, d.y + h - 1, d.w + 2, 1, "B");
        }
      } else if (d.look === "glass") {
        const h = Math.round(d.h * (1 - u));
        fill(bx, l, d.y, d.w, 2, "B");
        if (h > 2) {
          fill(bx, l, d.y, d.w, h, "B"); fill(bx, l + 1, d.y + 1, d.w - 2, h - 2, "j");
          for (let j = 6; j < h - 8; j += 14) fill(bx, l + 2, d.y + j, 1, 6, "w");
          fill(bx, l + 1, d.y + Math.round(h / 2), d.w - 2, 1, "B");
        }
      } else if (d.look === "bars") {
        const top = Math.round(d.y + d.h * u), h = d.y + d.h - top;
        if (h > 0) { fill(bx, l, top, d.w, h, "z"); for (let i = 1; i < d.w; i += 2) fill(bx, l + i, top, 1, h, "x"); fill(bx, l - 1, top, d.w + 2, 2, "z"); }
      } else if (d.look === "tall") {
        const bot = Math.round(44 * (1 - u));
        if (bot > 0) { fill(bx, l, 0, d.w, bot, "z"); for (let i = 1; i < d.w; i += 3) fill(bx, l + i, 0, 1, bot, "x"); fill(bx, l - 1, bot - 2, d.w + 2, 2, "z"); }
      } else if (d.look === "small") {
        const w = Math.max(2, Math.round((d.w + 2) * (1 - u)));
        fill(bx, l - 1, d.y, w, d.h, "B"); fill(bx, l, d.y + 1, Math.max(1, w - 2), d.h - 1, "b");
        if (u < .5) { fill(bx, l + 1, d.y + 5, 7, 1, "n"); fill(bx, l + 1, d.y + 15, 7, 1, "n"); fill(bx, l + 3, d.y + 19, 4, 6, "z"); fill(bx, l + 4, d.y + 20, 2, 2, "k"); fill(bx, l + 4, d.y + 22, 2, 1, "k"); }
      }
    }

    // 巻いてある縄ばしごと、下ろした縄ばしご
    function rope(L, cam) {
      const l = L.x - cam;
      if (l > W + 16 || l + L.w < -16) return;
      if (!L.out) {
        const rx = (L.side > 0 ? L.x + L.w + 2 : L.x - 12) - cam, ry = L.y - 6;
        fill(bx, rx, ry, 10, 6, "B"); fill(bx, rx + 1, ry + 1, 8, 4, "n"); fill(bx, rx + 3, ry + 2, 4, 2, "b"); fill(bx, rx + 4, ry + 3, 2, 1, "B");
        return;
      }
      const len = Math.round(L.h * L.u);
      fill(bx, l + 1, L.y - 2, 1, len + 2, "n"); fill(bx, l + L.w - 2, L.y - 2, 1, len + 2, "n");
      for (let j = 4; j < len; j += 6) fill(bx, l + 1, L.y + j, L.w - 2, 1, "b");
    }

    function houseThings(S, cam) {
      const c = S.cord;
      if (c.drop <= 0) {
        // 窓の滑車から、ソファの上の金具まで、ひもが張ってある
        for (let i = 0; i <= 64; i += 2) fill(bx, 801 - i - cam, Math.round(32 + 11 * i / 64), 1, 1, "n");
        fill(bx, 733 - cam, 43, 5, 3, "n"); fill(bx, 734 - cam, 44, 3, 1, "b");
      } else {
        const len = Math.round(74 * c.drop + 5 * c.pulled);
        fill(bx, 801 - cam, 32, 1, len, "n");
        fill(bx, 800 - cam, 32 + len, 3, 4, "r"); fill(bx, 801 - cam, 33 + len, 1, 2, "R");
      }
    }

    function roofThings(S, cam) {
      // シーソー
      if (448 - cam < W && 504 - cam > 0) {
        for (let j = 0; j < 6; j++) fill(bx, 475 - (j >> 1) - cam, 83 + j, 2 + 2 * (j >> 1), 1, j ? "z" : "x");
        for (let px = 448; px < 504; px++) {
          const y = Math.round(S.plank(px + .5));
          fill(bx, px - cam, y, 1, 3, "n"); fill(bx, px - cam, y + 2, 1, 1, "b");
          if (px === 448 || px === 503) fill(bx, px - cam, y, 1, 3, "B");
        }
      }
      // 公園の門の留め金
      const lx = 562 - cam;
      fill(bx, lx, 108, 4, 8, "z"); fill(bx, lx + 1, 109, 2, 6, "x");
      if (S.latch.on) fill(bx, lx + 3, 113, 4, 1, "a"); else fill(bx, lx + 3, 104, 1, 5, "a");
      // 池の中のレバー
      const px = 736 - cam;
      fill(bx, px, 148, 2, 10, "z");
      if (S.bridge.out > 0) { fill(bx, px + 2, 150, 5, 1, "r"); fill(bx, px + 6, 149, 2, 2, "R"); }
      else { fill(bx, px, 141, 1, 7, "r"); fill(bx, px - 1, 139, 3, 2, "R"); }
      // うろの奥のスイッチ
      fill(bx, 928 - cam, 35, 2, 8, "z");
      if (S.button.on) fill(bx, 927 - cam, 37, 1, 4, "R"); else fill(bx, 925 - cam, 37, 3, 4, "r");
    }

    function alleyThings(S, cam, t) {
      const cover = 146 + 190 * S.awning.out;
      S.icicles.forEach(c => {
        const l = c.x - 1 - cam;
        if (l < -4 || l > W + 4) return;
        if (c.state === "hang") bx.drawImage(pic.icicle, l, 57);
        else if (c.state === "shake") bx.drawImage(pic.icicle, l + (Math.floor(t * 40) % 2 ? 1 : -1), 57);
        else if (c.state === "fall" || c.state === "stuck") bx.drawImage(pic.icicle, l, Math.round(57 + c.y));
        else bx.drawImage(pic.icicle, 0, 0, 3, 2, l, 57, 3, 2);
      });
      // 日よけの屋根
      if (S.awning.out > 0) {
        const r = Math.round(cover);
        for (let px = 146; px < r; px++) fill(bx, px - cam, 70, 1, 4, Math.floor((px - 146) / 6) % 2 ? "w" : "r");
        for (let px = 146; px < r; px += 3) fill(bx, px - cam, 74, 2, 1, Math.floor((px - 146) / 6) % 2 ? "t" : "R");
        fill(bx, 146 - cam, 69, r - 146, 1, "z"); fill(bx, r - 1 - cam, 69, 2, 6, "z");
      }
      bx.drawImage(pic.scarf, 652 - cam, G - 10);
    }

    function behind(S, cam, t) {
      if (S.n === 1) houseThings(S, cam);
      else if (S.n === 2) roofThings(S, cam);
      else alleyThings(S, cam, t);
      S.doors.forEach(d => door(d, cam));
      S.plates.forEach(p => {
        const l = p.x - cam;
        if (l > W || l + p.w < 0) return;
        if (p.down) { fill(bx, l, G - 1, p.w, 1, "z"); fill(bx, l + 2, G - 1, p.w - 4, 1, "a"); }
        else { fill(bx, l, G - 2, p.w, 2, "z"); fill(bx, l + 1, G - 2, p.w - 2, 1, "x"); }
      });
      S.ladders.forEach(L => { if (L.trig) rope(L, cam); });
      S.keys.forEach(k => {
        if (k.used || k.holder) return;
        const l = Math.round(k.x - 5) - cam, top = Math.round(k.y) - 6;
        bx.drawImage(pic.key, l, top);
        if (Math.floor(t * 2.5) % 4 === 0) fill(bx, l + 2, top + 1, 1, 1, "w");
      });
    }

    function before(S, cam, t) {
      S.waters.forEach(w => {
        const l = w.x - cam;
        if (l > W || l + w.w < 0) return;
        bx.globalAlpha = .62;
        fill(bx, l, w.y, w.w, H - w.y, "i");
        bx.globalAlpha = 1;
        for (let i = 0; i < w.w; i++) if ((i + Math.floor(t * 5)) % 9 < 5) fill(bx, l + i, w.y, 1, 1, "j");
      });
      if (S.bridge && S.bridge.out > 0) {
        const len = Math.round(158 * S.bridge.out);
        fill(bx, 656 - cam, G, len, 3, "n"); fill(bx, 656 - cam, G + 2, len, 1, "b");
        for (let i = 0; i < len; i += 6) fill(bx, 656 + i - cam, G, 1, 3, "b");
      }
      const m = st.who.momo;
      if (m.hold && m.mode !== "hurt") bx.drawImage(pic.key, Math.round(mid(m)) - 5 - cam, Math.round(m.y) - 8);
    }

    // 3匹のうちの1匹
    function body(a, cam) {
      if (a.safe > 0 && Math.floor(a.safe * 12) % 2) return;
      if (a.mode === "hurt" && a.kind === "water" && Math.floor(a.hurt * 14) % 2) return;
      const right = a.face > 0, feet = Math.round(a.y + a.h), cx = mid(a);
      const pose = a.mode === "hurt" || (!a.ground && a.mode === "free") ? 3
        : a.mode === "ladder" ? 1 + (Math.floor(a.y / 4) & 1) : a.walk > 0 ? 1 + (Math.floor(a.walk) % 2) : 0;
      if (a.id === "bota" && a.mode === "hurt" && a.kind === "hit") {
        bx.drawImage(pic.roll[Math.floor(a.hurt * 12) % 4], Math.round(cx - 10) - cam, Math.round(a.y + a.h / 2 - 10));
        return;
      }
      let c, ox, oy;
      if (a.id === "bota") { c = (a.hold || a.puff > 0 ? pic.botaFull : pic.bota)[right ? "r" : "l"][pose]; ox = 10; oy = 18; }
      else if (a.id === "baku") { c = pic.baku[right ? "r" : "l"][a.nose > 0 && a.mode !== "hurt" ? 4 : pose]; ox = right ? 11.5 : 16.5; oy = 21; }
      else if (a.mode === "cling") { c = pic.cling; ox = 11; oy = 17; }
      else if (a.glide) { c = pic.momo[right ? "r" : "l"][4]; ox = right ? 10.6 : 11.4; oy = 18; }
      else { c = pic.momo[right ? "r" : "l"][pose]; ox = right ? 11.4 : 10.6; oy = 18; }
      bx.drawImage(c, Math.round(cx - ox) - cam, feet - oy);
    }

    // 逃げた子。最後のすきまでは、建物の陰に入っていく
    function girl(cam, t) {
      const c = st.chan;
      if (!c || c.state === "gone") return;
      const right = c.face > 0, set = pic.chan[right ? "r" : "l"];
      let pose = 0;
      if (c.state === "run") pose = st.S.chan.hide ? 1 + (Math.floor(c.t * 10) % 2) : (c.y < c.base - 2 ? 3 : 0);
      else if (Math.floor(t * 3) % 9 === 0) pose = 2;
      const l = Math.round(c.x - (right ? 11 : 13)) - cam;
      if (l < -26 || l > W + 2) return;
      if (st.S.chan.hide) {
        bx.save();
        bx.beginPath();
        bx.rect(0, 0, 680 - cam, H);
        bx.rect(680 - cam, 123, W, H);
        bx.clip();
        bx.drawImage(set[pose], l, Math.round(c.y) - 17);
        bx.restore();
      } else bx.drawImage(set[pose], l, Math.round(c.y) - 17);
    }

    function draw() {
      if (st.mode === "end") { story(); return; }
      const S = st.S, cam = Math.round(st.cam), t = st.time;
      if (S.sky) night(cam, t);
      bx.drawImage(S.back, cam, 0, W, H, 0, 0, W, H);
      behind(S, cam, t);
      st.list.forEach(a => { if (a.id !== st.me) body(a, cam); });
      body(st.who[st.me], cam);
      girl(cam, t);
      before(S, cam, t);
      st.fx.forEach(f => fill(bx, Math.round(f.x) - cam, Math.round(f.y), 1, 1, f.k));
      if (!S.inside) snow(cam, t);
      // 操作している子の目じるし
      const me = st.who[st.me];
      if (st.mode === "play" && st.mark > 0 && Math.floor(st.mark * 6) % 2 === 0 && me.mode !== "hurt") {
        bx.drawImage(MARK(), Math.round(mid(me)) - 3 - cam, Math.max(1, Math.round(me.y) - (me.id === "baku" ? 13 : 10)));
      }
      // 画面より上にいる子
      st.list.forEach(a => { if (a.y + a.h < 2) bx.drawImage(UP(), Math.round(mid(a)) - 3 - cam, 1); });
      const dark = st.mode === "turn" ? Math.min(1, st.turnT / .6) : Math.max(0, st.fadeIn / .6);
      if (dark > 0) { bx.globalAlpha = dark; fill(bx, 0, 0, W, H, "Y"); bx.globalAlpha = 1; }
      vx.imageSmoothingEnabled = false;
      vx.drawImage(buf, 0, 0, view.width, view.height);
    }

    /* 最後の場面を描く */
    const ease = u => (u <= 0 ? 0 : u >= 1 ? 1 : u * u * (3 - 2 * u));

    // 木の実と種を、山のように積む。毎回同じ並びになるように、決まった種から並べる
    function heap(cx, rows, seed) {
      const r0 = dice(seed);
      for (let r = 0; r < rows; r++) {
        const n = Math.max(1, Math.round((rows - r) * 1.6)), span = (n - 1) * 4;
        for (let k = 0; k < n; k++) {
          const nut = pic.nuts[Math.floor(r0() * 4)];
          bx.drawImage(nut, Math.round(cx - span / 2 + k * 4 + (r0() - .5) * 2 - nut.width / 2), 120 - nut.height - r * 3 + Math.round(r0()));
        }
      }
    }

    // すきまの奥
    function cave(i, t) {
      fill(bx, 0, 0, W, H, "k");
      for (let j = 0; j < 40; j += 5) for (let k = (j / 5) % 2 ? 0 : 6; k < W; k += 12) fill(bx, k, j, 11, 4, "Y");
      fill(bx, 0, 40, W, 2, "Y");
      for (let j = 42; j < 120; j++) for (let k = 0; k < 20 - (j % 3); k++) if ((k + j) % 2 === 0) fill(bx, k, j, 1, 1, "u");
      fill(bx, 0, 120, W, 40, "N");
      for (let k = 0; k < W; k += 5) fill(bx, k + (k % 3), 123 + (k % 4), 1, 1, "b");
      heap(14, 6, 11); heap(86, 6, 12); heap(110, 3, 13); heap(170, 8, 14);
      if (i < 2) bx.drawImage(pic.chan.r[Math.floor(t * 2) % 6 === 0 ? 2 : 0], 128 - 11, 120 - 17);
      else bx.drawImage(pic.puff.l[0], 128 - 13, 120 - 17);
      bx.drawImage(pic.bota.r[0], 50 - 10, 120 - 18);
      const dim = i === 0 ? .58 : i === 1 ? .08 + .5 * (1 - ease(t / .9)) : .08;
      bx.globalAlpha = dim;
      fill(bx, 0, 0, W, H, "k");
      bx.globalAlpha = 1;
    }

    // すきまの入口
    function mouth(t) {
      const S = st.S, cam = 568;
      bx.drawImage(S.back, cam, 0, W, H, 0, 0, W, H);
      bx.drawImage(pic.scarf, 652 - cam, G - 10);
      bx.save();
      bx.beginPath();
      bx.rect(0, 0, 680 - cam, H);
      bx.rect(680 - cam, 123, W, H);
      bx.clip();
      bx.drawImage(pic.bota.l[0], 690 - 10 - cam, G - 18);
      bx.restore();
      snow(cam, st.time);
    }

    // 家へ帰る道
    function homeward(i, t) {
      const T = st.time, go = -T * 16;
      bx.drawImage(far.sky, 0, 0);
      for (let k = 0; k < 22; k++) {
        const sx = (k * 89 + 13) % W, sy = 6 + (k * 41) % 60;
        if ((T * 1.5 + k * .37) % 3 < 2.5) fill(bx, sx, sy, 1, 1, k % 4 ? "t" : "A");
      }
      tile(far.hills, go * .2);
      tile(far.town, go * .5);
      fill(bx, 0, G, W, H - G, "w");
      fill(bx, 0, G + 14, W, H - G - 14, "t");
      for (let k = 0; k < W + 8; k += 7) fill(bx, ((Math.round(k - go) % (W + 8)) + W + 8) % (W + 8) - 4, G + 4 + (k % 3), 3, 1, "t");
      const f = 1 + (Math.floor(T * 5) % 2);
      bx.drawImage(pic.baku.l[f], 62 - 16.5 | 0, G - 21);
      bx.drawImage(pic.momo.l[f], Math.round(96 - 10.6), G - 18);
      bx.drawImage(pic.bota.l[f], 130 - 10, G - 18);
      bx.drawImage(pic.chan.l[0], 132 - 13, G - 9 - 17);
      if (i === 5) {
        const u = Math.min(1, t / .6), sy = Math.round(74 - u * 44 + Math.sin(T * 3) * 1.5);
        bx.drawImage(pic.star, 90, sy);
        if (u >= 1 && Math.floor(T * 5) % 3 === 0) { fill(bx, 85, sy + 1, 1, 3, "A"); fill(bx, 84, sy + 2, 3, 1, "A"); fill(bx, 108, sy + 8, 1, 1, "w"); }
      }
      snow(go, T);
    }

    function story() {
      const s = st.story, i = s.i, t = s.t;
      let z = 1, fx = W / 2, fy = H / 2;
      if (i <= 2) {
        cave(i, t);
        if (i === 2) { z = 1 + 1.3 * ease(t / .8); fx = 126; fy = 108; }
      } else if (i === 3) {
        mouth(t);
        z = 1 + ease(t / .8); fx = 104; fy = 124;
      } else homeward(i, t);
      vx.imageSmoothingEnabled = false;
      if (z > 1.001) {
        const sw = W / z, sh = H / z;
        const sx = Math.max(0, Math.min(W - sw, fx - sw / 2)), sy = Math.max(0, Math.min(H - sh, fy - sh / 2));
        vx.drawImage(buf, sx, sy, sw, sh, 0, 0, view.width, view.height);
      } else vx.drawImage(buf, 0, 0, view.width, view.height);
    }

    function loop(now) {
      if (!alive || paused) return;
      const dt = Math.min(.1, Math.max(0, (now - last) / 1000));
      last = now;
      acc += dt;
      while (acc >= STEP) { tick(STEP); acc -= STEP; }
      draw();
      snd.tick();
      raf = requestAnimationFrame(loop);
    }

    // 途中でやめていたら、そのステージの最初から
    begin(host.cleared ? 1 : host.stage === 2 || host.stage === 3 ? host.stage : 1);
    fit();
    draw();
    last = performance.now();
    raf = requestAnimationFrame(loop);
    if (document.hidden) sleep();

    return {
      state: st,
      // 外から動かして確かめるためのもの
      press(k, on) { kb[k] = !!on; sync(); },
      pick: id => pick(id),
      ahead(sec) { for (let i = 0, n = Math.round(sec / STEP); i < n; i++) tick(STEP); draw(); },
      stop() {
        alive = false;
        cancelAnimationFrame(raf);
        window.removeEventListener("keydown", keyDown);
        window.removeEventListener("keyup", keyUp);
        document.removeEventListener("visibilitychange", seen);
        document.removeEventListener("gesturestart", block);
        window.removeEventListener("blur", sleep);
        window.removeEventListener("pagehide", sleep);
        window.removeEventListener("resize", fit);
        snd.close();
      }
    };
  }

  if (window.registerSide) window.registerSide({ day: 22, play: play });
})();
