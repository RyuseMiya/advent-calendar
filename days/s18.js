/* 旅館のすみにある、古いゲーム機 */
(function () {
  "use strict";

  const W = 192, H = 160, G = 136;   // 画面の大きさ（点の数）と、地面の高さ
  const END = 2400;                  // 道の右の端
  const TUB = 2296;                  // 湯船の左の端
  const STEP = 1 / 120;
  const PW = 10, PH = 11;            // 白い子の体の大きさ（見た目より少し小さい）
  const RUN = 72, JUMP = 250, FALL = 700;
  const NEAR = 2, NEAR_AT = 4.95;    // 湯船に入るところは寄って見せる。跳ぶ前は2倍で、寄りはじめる時刻
  const CLOSE = 3;                   // 湯につかったら、3倍まで寄る
  const DIVE = 5.6;                  // 湯船へ跳びこむ時刻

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
    i: "#6C93AC", I: "#4B7089", j: "#A9C5D1"
  };

  /* ---------- 道のつくり ---------- */

  const dips = [[220, 252], [840, 876], [1320, 1352], [1868, 1900]];       // 浅いくぼみ
  const crates = [[152, 1], [420, 1], [676, 1], [1196, 1], [1460, 1], [1576, 1], [1800, 1], [1924, 1], [1940, 2], [1956, 1]];
  const ledges = [                                                         // 下から乗れる屋根
    { x: 28, w: 104, y: 96 }, { x: 696, w: 80, y: 96 }, { x: 1216, w: 64, y: 96 }, { x: 1596, w: 88, y: 96 }
  ];
  // 集める物。k は 0 薪、1 緑の薬草、2 紫の薬草、3 赤い実の薬草
  const goods = [
    { k: 0, x: 160, y: 111 }, { k: 1, x: 736, y: 87 }, { k: 0, x: 858, y: 137 },
    { k: 0, x: 1104, y: 127 }, { k: 2, x: 1248, y: 87 }, { k: 3, x: 1640, y: 87 }
  ];
  const rollers = [[300, 560], [780, 1000], [1360, 1560], [1700, 2080]];   // 雪玉が転がってくる所
  const drops = [[1072, 58], [1136, 58], [2150, 54], [2214, 54]];           // 屋根から雪が落ちる所
  const marks = [28, 280, 600, 790, 1000, 1180, 1370, 1560, 1700, 1830, 2080, 2262];   // やり直す所

  const solids = [];
  (function () {
    let from = -60;
    dips.forEach(d => {
      solids.push({ x: from, y: G, w: d[0] - from, h: 60 });
      solids.push({ x: d[0], y: G + 10, w: d[1] - d[0], h: 60 });
      from = d[1];
    });
    solids.push({ x: from, y: G, w: END + 60 - from, h: 60 });
    crates.forEach(c => solids.push({ x: c[0], y: G - 16 * c[1], w: 16, h: 16 * c[1] }));
    solids.push({ x: -60, y: -200, w: 62, h: 400 });
    solids.push({ x: TUB - 2, y: -200, w: 200, h: 400 });   // 湯船の手前で止まる
  })();

  function overlap(a, b) {
    return a.x < b.x + b.w && a.x + a.w > b.x && a.y < b.y + b.h && a.y + a.h > b.y;
  }

  // 横、縦の順に動かして、ぶつかったら止める
  function move(o, dt) {
    o.hitX = false;
    o.x += o.vx * dt;
    for (const s of solids) if (overlap(o, s)) {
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
  }

  function groundAt(x) {
    return !solids.some(s => overlap({ x: x, y: G - 9, w: 8, h: 8 }, s)) && solids.some(s => overlap({ x: x, y: G, w: 8, h: 1 }, s));
  }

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
    return {
      get: get,
      set(i, j, k) { i = Math.round(i); j = Math.round(j); if (i >= 0 && j >= 0 && i < w && j < h) g[j][i] = k; },
      oval(cx, cy, rx, ry, k, shade) {
        for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) {
          const dx = (i + .5 - cx) / rx, dy = (j + .5 - cy) / ry;
          if (dx * dx + dy * dy <= 1) g[j][i] = (shade && shade(dx, dy)) || k;
        }
      },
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

  /* ---------- 絵 ---------- */

  // 白くて丸い子。右を向いた絵。pose: 0 立つ / 1・2 歩く / 3 跳ぶ。足元が下から3つ目の行
  function botaPic(pose, o) {
    o = o || {};
    const g = grid(20, 20), cx = 10;
    const rx = pose === 3 ? 6.5 : 7, ry = pose === 3 ? 6.3 : 5.8;
    const lift = pose === 3 ? 1 : pose === 1 ? 1 : 0;
    const cy = (o.ball ? 10 : 17 - ry - lift);
    g.oval(cx, cy, rx, ry, "w", (dx, dy) => (dx * .3 + dy * .95 > .62 ? "c" : ""));
    [cx - 5, cx + 2].forEach(ex => { const t = g.top(ex); for (let a = 0; a < 2; a++) { g.set(ex + a, t - 1, "p"); g.set(ex + a, t - 2, "p"); } });
    if (o.towel) { const t = g.top(cx); for (let a = -3; a < 3; a++) { g.set(cx + a, t - 1, "w"); g.set(cx + a, t - 2, a === -3 || a === 2 ? "w" : "j"); } }
    const ey = Math.round(cy - 1.6), e1 = cx, e2 = cx + 3;
    if (o.shut) [e1, e2].forEach(e => { g.set(e - 1, ey + 1, "k"); g.set(e, ey, "k"); g.set(e + 1, ey + 1, "k"); });
    else [e1, e2].forEach(e => { g.set(e, ey, "k"); g.set(e, ey + 1, "k"); });
    g.set(e1 - 2, ey + 2, "p"); g.set(e2 + 2, ey + 2, "p");
    if (!o.shut) g.set(e1 + 1.5, ey + 2, "q");
    g.edge("k");
    // 足は縁取りの上から描いて、桃色の先だけをのぞかせる
    if (pose !== 3 && !o.ball && !o.towel) {
      const f = pose === 1 ? [-1, 1] : pose === 2 ? [1, -1] : [0, 0];
      [cx - 5 + f[0], cx + 2 + f[1]].forEach(fx => { g.set(fx, 17, "p"); g.set(fx + 1, 17, "q"); });
    }
    return g.make();
  }

  const WOOD = [
    "...NNNNNNN..",
    "..NbnnnnnNNN.",
    ".NbbbbBbNnnnN",
    ".NbBbbbbNnbnN",
    ".NbbbbbBNnnnN",
    "..NBBBBBBNNN.",
    "...NNNNNNN..."
  ];
  const HERBS = [
    [ // 緑の葉が三つ
      "...kkk.....",
      "..kHhHk....",
      "..khhhk.kk.",
      "...khkkkHHk",
      ".kk.kkhhhhk",
      "kHHkkk.khk.",
      "khhhhk..k..",
      ".kkhk.kk...",
      "...kGkk....",
      "...kGk.....",
      "....k......"
    ],
    [ // 紫の小さな花が縦に並ぶ
      "....kk...",
      "...klLk..",
      "..kllk...",
      "..kLlLk..",
      "...kllk..",
      "..kLllk..",
      "...kgk...",
      ".kkkgkkk.",
      "khhkgkhhk",
      ".kkkgkkk.",
      "....k...."
    ],
    [ // 赤い実
      "......kk...",
      "..kk.khhk..",
      ".khhkkhhhk.",
      ".khhhkkhhk.",
      "..khhkGkk..",
      "..kkkGkk...",
      ".krwkkrwk..",
      ".krrkkrrk..",
      "..kkkrwk...",
      ".....rrk...",
      "......k...."
    ]
  ];
  const CRATE = (function () {
    const r = [];
    for (let j = 0; j < 16; j++) {
      let s = "";
      for (let i = 0; i < 16; i++) {
        let k = "b";
        if (i === 0 || j === 0 || i === 15 || j === 15) k = "N";
        else if (j === 1) k = "n";
        else if (j === 7 || j === 8) k = j === 7 ? "B" : "n";
        else if (i === j || i === j + 1) k = "n";
        else if (i === j - 1) k = "B";
        else if ((i === 3 || i === 12) && (j === 3 || j === 12)) k = "N";
        s += k;
      }
      r.push(s);
    }
    return r;
  })();
  const BALL = [
    "...vvvv...",
    "..vwwwwvv.",
    ".vwwwwwwtv",
    "vwwwwwwwtv",
    "vwwwwwwttv",
    "vwwwwwwttv",
    "vwwwwwttsv",
    ".vtwtttsv.",
    "..vvssvv..",
    "...vvvv..."
  ];
  const LUMP = [
    "..vvvvv.",
    ".vwwwwtv",
    "vwwwwwwtv",
    "vwwwwwttv",
    ".vvtttvv.",
    "..vvvvv.."
  ].map(r => (r + ".").slice(0, 9));
  const PILE = [
    "....wwww....",
    "..wwwwwwtw..",
    ".wwwwwwwwtt.",
    "wwwwwwwwwttt"
  ];
  const FIRE = [
    ["...r....", "..rr..r.", "..rar.r.", ".rraarr.", ".raAaar.", "rraAAarr", "raAAAAar", ".rAAAAr.", "..rrrr.."],
    ["....r...", ".r..rr..", ".r.rar..", ".rraarr.", ".raaAar.", "rraAAarr", "raAAAAar", ".rAAAAr.", "..rrrr.."]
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

  let pics = null;
  function makePics() {
    if (pics) return pics;
    const right = [0, 1, 2, 3].map(n => botaPic(n));
    const ball = botaPic(0, { ball: true, shut: true });
    pics = {
      bota: { r: right, l: right.map(mirror) },
      roll: [0, 1, 2, 3].map(q => turn(ball, q)),
      soak: botaPic(0, { shut: true, towel: true }),
      wood: dots(WOOD.map(r => (r + "..").slice(0, 13))),
      herbs: HERBS.map(dots),
      crate: dots(CRATE),
      ball: [0, 1, 2, 3].map(q => turn(dots(BALL), q)),
      lump: dots(LUMP),
      pile: dots(PILE),
      fire: FIRE.map(dots),
      star: dots(STAR)
    };
    pics.goods = [pics.wood, pics.herbs[0], pics.herbs[1], pics.herbs[2]];
    pics.dim = pics.goods.map(c => shadow(c, "v"));
    pics.sky = paintSky();
    pics.hills = paintHills();
    pics.town = paintTown();
    pics.road = paintRoad();
    return pics;
  }

  /* ---------- 背景 ---------- */

  function paintSky() {
    const c = paper(W, H), x = pen(c);
    fill(x, 0, 0, W, H, "y");
    fill(x, 0, 0, W, 34, "Y");
    for (let i = 0; i < W; i += 2) fill(x, i + 1, 34, 1, 1, "Y"), fill(x, i, 36, 1, 1, "Y");
    fill(x, 0, 92, W, H - 92, "u");
    for (let i = 0; i < W; i += 2) fill(x, i, 90, 1, 1, "u"), fill(x, i + 1, 88, 1, 1, "u");
    // 月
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

  // 道。地面、建物、足場を一枚に描いておく
  function paintRoad() {
    const c = paper(END, H), x = pen(c);
    const lamp = l => {
      fill(x, l, 102, 2, G - 102, "z"); fill(x, l - 2, G - 3, 6, 3, "z");
      fill(x, l - 2, 96, 6, 6, "a"); fill(x, l - 3, 94, 8, 2, "N"); fill(x, l - 1, 92, 4, 2, "w");
      for (let j = -6; j <= 6; j++) for (let i = -6; i <= 7; i++) if ((i + j) % 2 === 0 && i * i + j * j < 40 && i * i + j * j > 14) fill(x, l + i, 99 + j, 1, 1, "A");
    };
    const snowTop = (l, t, w) => { fill(x, l, t - 3, w, 3, "w"); for (let i = l; i < l + w; i += 5) fill(x, i + 2, t - 4, 2, 1, "w"); fill(x, l, t - 1, w, 1, "t"); };

    // 喫茶店
    (function (l) {
      fill(x, l, 70, 112, G - 70, "m");
      for (let j = 74; j < G; j += 6) { fill(x, l, j, 112, 1, "M"); for (let i = l + ((j / 6) % 2 ? 3 : 9); i < l + 112; i += 12) fill(x, i, j + 1, 1, 5, "M"); }
      fill(x, l - 6, 60, 124, 10, "B"); snowTop(l - 6, 60, 124);
      fill(x, l + 86, 42, 9, 16, "B"); fill(x, l + 85, 40, 11, 2, "w");
      fill(x, l + 8, 106, 48, 22, "N"); fill(x, l + 10, 108, 44, 18, "A"); fill(x, l + 31, 108, 2, 18, "N"); fill(x, l + 10, 120, 44, 1, "o");
      [16, 24, 40].forEach(i => { fill(x, l + i, 115, 5, 4, "w"); fill(x, l + i + 5, 116, 1, 2, "w"); });
      fill(x, l + 68, 104, 22, 32, "N"); fill(x, l + 70, 106, 18, 30, "B"); fill(x, l + 73, 109, 12, 10, "a"); fill(x, l + 86, 122, 2, 2, "a");
      for (let i = 0; i < 13; i++) { const k = i % 2 ? "w" : "r"; fill(x, l + 4 + i * 8, 97, 8, 6, k); fill(x, l + 5 + i * 8, 103, 6, 1, k); }
      fill(x, l + 4, 96, 104, 1, "w");
      fill(x, l + 112, 82, 6, 2, "N"); fill(x, l + 113, 84, 10, 10, "N"); fill(x, l + 114, 85, 8, 8, "w"); fill(x, l + 116, 88, 4, 3, "B"); fill(x, l + 120, 89, 1, 1, "B");
    })(24);

    // 広場のツリー
    (function (cx) {
      fill(x, cx - 3, 120, 7, 16, "B");
      [[34, 70, 18, "h"], [52, 96, 28, "g"], [74, 124, 40, "G"]].forEach(([a, b, hw, k]) => {
        for (let j = a; j <= b; j++) {
          const w = Math.round(1 + (j - a) / (b - a) * hw);
          fill(x, cx - w, j, w * 2 + 1, 1, k);
          if (j - a < (b - a) * .3) fill(x, cx - w, j, w * 2 + 1, 1, "w");
          else if (j - a < (b - a) * .36) for (let i = -w; i <= w; i += 3) fill(x, cx + i, j, 2, 1, "w");
        }
      });
      fill(x, cx - 26, G - 4, 53, 4, "w"); fill(x, cx - 20, G - 6, 41, 2, "w");
      // 柵
      [cx - 46, cx + 38].forEach(l => { for (let i = 0; i < 10; i += 4) fill(x, l + i, 122, 2, 14, "n"); fill(x, l, 126, 10, 2, "b"); fill(x, l, 121, 10, 1, "w"); });
    })(640);

    // 屋台
    (function (l) {
      fill(x, l + 4, 100, 3, G - 100, "B"); fill(x, l + 73, 100, 3, G - 100, "B");
      fill(x, l, 96, 80, 1, "w");
      for (let i = 0; i < 10; i++) fill(x, l + i * 8, 97, 8, 5, i % 2 ? "R" : "r");
      fill(x, l, 102, 80, 1, "R");
      fill(x, l + 8, 104, 64, 9, "r"); for (let i = l + 10; i < l + 72; i += 8) fill(x, i + 5, 104, 1, 9, "R");
      fill(x, l + 30, 106, 20, 5, "w"); fill(x, l + 33, 107, 14, 1, "R"); fill(x, l + 33, 109, 10, 1, "R");
      fill(x, l + 6, 116, 68, 20, "b"); fill(x, l + 6, 116, 68, 2, "n"); fill(x, l + 6, 126, 68, 1, "B");
      fill(x, l + 48, 109, 14, 7, "z"); fill(x, l + 47, 108, 16, 1, "k");
    })(696);

    // 花屋
    (function (l) {
      fill(x, l, 70, 128, G - 70, "f");
      for (let j = 76; j < G; j += 8) fill(x, l, j, 128, 1, "c");
      fill(x, l - 6, 60, 140, 10, "G"); snowTop(l - 6, 60, 140);
      for (let i = 0; i < 16; i++) { const k = i % 2 ? "w" : "h"; fill(x, l + 4 + i * 7.5, 97, 8, 6, k); }
      fill(x, l + 4, 96, 120, 1, "w"); for (let i = 0; i < 16; i++) fill(x, l + 5 + i * 7.5, 103, 6, 1, i % 2 ? "w" : "h");
      fill(x, l + 10, 108, 54, 20, "B"); fill(x, l + 12, 110, 50, 16, "A");
      for (let i = l + 16; i < l + 60; i += 9) { fill(x, i, 118, 5, 8, "g"); fill(x, i + 1, 115, 3, 3, "r"); fill(x, i - 1, 117, 2, 2, "r"); }
      fill(x, l + 82, 104, 22, 32, "G"); fill(x, l + 85, 108, 16, 12, "a"); fill(x, l + 99, 122, 2, 2, "a");
      [l + 70, l + 110, l + 120].forEach(i => { fill(x, i, G - 7, 7, 7, "B"); fill(x, i - 1, G - 12, 9, 5, "g"); fill(x, i, G - 14, 2, 2, "r"); fill(x, i + 4, G - 15, 2, 2, "r"); fill(x, i + 2, G - 12, 2, 2, "r"); });
      fill(x, l + 40, 76, 48, 14, "w"); fill(x, l + 41, 77, 46, 12, "h"); fill(x, l + 58, 79, 12, 8, "w"); fill(x, l + 62, 81, 4, 4, "r");
    })(1040);

    // 物置
    (function (l) {
      fill(x, l + 4, 100, 56, G - 100, "n");
      for (let i = l + 4; i < l + 60; i += 6) fill(x, i, 100, 1, G - 100, "b");
      fill(x, l + 24, 110, 16, 26, "B"); fill(x, l + 37, 122, 2, 2, "a");
      fill(x, l, 96, 64, 1, "w"); fill(x, l, 97, 64, 4, "B"); fill(x, l, 101, 64, 1, "N");
    })(1216);

    // 薪小屋
    (function (l) {
      fill(x, l + 2, 100, 84, G - 100, "N");
      fill(x, l + 2, 100, 3, G - 100, "B"); fill(x, l + 83, 100, 3, G - 100, "B");
      for (let j = 0; j < 4; j++) for (let i = 0; i < 9; i++) {
        const a = l + 8 + i * 8 + (j % 2) * 4, b = G - 8 - j * 8;
        if (a > l + 78) continue;
        fill(x, a, b, 7, 7, "b"); fill(x, a + 1, b + 1, 5, 5, "n"); fill(x, a + 3, b + 3, 1, 1, "b");
      }
      fill(x, l, 96, 88, 1, "w"); fill(x, l, 97, 88, 4, "B"); fill(x, l, 101, 88, 1, "N");
    })(1596);

    // 温泉旅館
    (function (l) {
      fill(x, l, 64, END - l, G - 64, "b");
      for (let i = l; i < END; i += 24) fill(x, i, 64, 3, G - 64, "B");
      for (let i = l + 8; i < 2340; i += 24) { fill(x, i, 72, 13, 16, "B"); fill(x, i + 1, 73, 11, 14, "A"); fill(x, i + 6, 73, 1, 14, "B"); fill(x, i + 1, 79, 11, 1, "B"); }
      for (let i = l + 8; i < 2280; i += 24) { fill(x, i, 102, 13, 18, "B"); fill(x, i + 1, 103, 11, 16, "a"); fill(x, i + 6, 103, 1, 16, "B"); }
      fill(x, l, 92, END - l, 4, "N"); snowTop(l, 92, END - l);
      fill(x, l - 8, 42, END - l + 8, 14, "N"); snowTop(l - 8, 42, END - l + 8); fill(x, l - 8, 56, END - l + 8, 1, "B");
      fill(x, 2350, 100, 44, 36, "N"); fill(x, 2352, 102, 40, 34, "a");
      for (let i = 0; i < 4; i++) { fill(x, 2350 + i * 11, 100, 10, 16, "r"); fill(x, 2350 + i * 11, 116, 10, 1, "R"); }
      fill(x, 2361, 104, 10, 7, "w"); fill(x, 2364, 106, 4, 3, "r");
      [2342, 2396].forEach(i => { fill(x, i - 1, 96, 1, 4, "k"); fill(x, i - 3, 100, 5, 8, "a"); fill(x, i - 3, 104, 5, 1, "o"); fill(x, i - 3, 99, 5, 1, "k"); fill(x, i - 3, 108, 5, 1, "k"); });
      // 湯船の土台
      fill(x, TUB - 2, 120, 44, 16, "x");
      for (let j = 120; j < G; j += 4) for (let i = TUB - 2 + ((j / 4) % 2 ? 0 : 5); i < TUB + 42; i += 10) fill(x, i, j, 1, 4, "v");
      for (let j = 123; j < G; j += 4) fill(x, TUB - 2, j, 44, 1, "v");
      fill(x, TUB + 14, 126, 12, 10, "Y"); fill(x, TUB + 15, 125, 10, 1, "Y");
    })(2096);

    [280, 980, 1500, 2060].forEach(lamp);

    // 地面
    solids.forEach(s => {
      if (s.y < G || s.h !== 60) return;
      const l = Math.max(0, s.x), r = Math.min(END, s.x + s.w);
      fill(x, l, s.y, r - l, H - s.y, "w");
      for (let i = l; i < r; i += 6) fill(x, i + (i % 4), s.y + 3 + (i % 3), 3, 1, "t");
      for (let i = l; i < r; i += 2) fill(x, i + ((i / 2) % 2), s.y + 14, 1, 1, "t");
      fill(x, l, s.y + 15, r - l, H - s.y - 15, "t");
      for (let i = l; i < r; i += 9) fill(x, i + (i % 5), s.y + 18 + (i % 4), 2, 1, "s");
    });
    dips.forEach(d => { fill(x, d[0], G, 1, 10, "t"); fill(x, d[1] - 1, G, 1, 10, "s"); });
    [[8, 0], [404, 0], [1290, 0], [2040, 0]].forEach(([l]) => x.drawImage(dots(PILE), l, G - 4));

    // 木箱
    const box = dots(CRATE);
    crates.forEach(([l, n]) => {
      for (let i = 0; i < n; i++) x.drawImage(box, l, G - 16 * (i + 1));
      const t = G - 16 * n;
      fill(x, l, t - 2, 16, 2, "w"); fill(x, l + 2, t - 3, 11, 1, "w");
    });
    return c;
  }

  /* ---------- 音 ----------
     音ボタンを押すまでは鳴らさない。曲は、雪の夜の街を歩くような、ゆっくりめのピコピコ曲 */

  const BEAT = 60 / 126 / 2;          // 8分音符1つの長さ（秒）
  // 歌のふし。[高さ(MIDIの番号), 8分音符いくつ]。1小節は8つ。0は休み
  const TUNE = [
    [76, 2], [74, 1], [76, 1], [79, 2], [76, 2], [72, 2], [74, 1], [76, 1], [69, 4],
    [69, 2], [72, 1], [74, 1], [77, 2], [76, 2], [74, 4], [71, 2], [67, 2],
    [76, 2], [74, 1], [76, 1], [79, 2], [81, 2], [79, 2], [76, 2], [72, 1], [74, 1], [76, 2],
    [77, 2], [76, 1], [74, 1], [71, 2], [74, 2], [72, 6], [0, 2],
    [81, 3], [79, 1], [77, 2], [81, 2], [79, 3], [77, 1], [74, 4],
    [76, 2], [79, 2], [76, 1], [74, 1], [71, 2], [72, 2], [76, 2], [81, 4],
    [77, 2], [76, 1], [77, 1], [81, 2], [77, 2], [79, 4], [74, 2], [71, 2],
    [76, 3], [74, 1], [72, 2], [74, 2], [72, 4], [67, 1], [71, 1], [74, 2]
  ];
  // 半小節ごとの和音
  const HARM = "C C Am Am F F G G C C Am Am Dm G C C F F G G Em Em Am Am Dm Dm G G C C C G".split(" ");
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
      // ふしに、やまびこを少しだけ
      const echo = ac.createDelay(1), soft = ac.createBiquadFilter(), again = gain(.3), wet = gain(.2, bgm);
      echo.delayTime.value = BEAT * 1.5;
      soft.type = "lowpass"; soft.frequency.value = 2400;
      lead.connect(echo); echo.connect(soft); soft.connect(again); again.connect(echo); soft.connect(wet);
      chord = gain(1, bgm);
      const low = ac.createBiquadFilter();
      low.type = "lowpass"; low.frequency.value = 1100; low.connect(bgm);
      bass = gain(1, low);
      drum = gain(1, bgm);
      // 細い四角の波と、ふつうの四角の波
      const wave = d => {
        const n = 40, re = new Float32Array(n), im = new Float32Array(n);
        for (let i = 1; i < n; i++) re[i] = 2 / (i * Math.PI) * Math.sin(i * Math.PI * d);
        return ac.createPeriodicWave(re, im);
      };
      waves = { thin: wave(.125), mid: wave(.25) };
      // ザッという音のもと。昔のゲーム機のように、2点ずつ同じ値にする
      grain = ac.createBuffer(1, ac.sampleRate, ac.sampleRate);
      const d = grain.getChannelData(0);
      for (let i = 0; i < d.length; i += 2) { d[i] = Math.random() < .5 ? -1 : 1; if (i + 1 < d.length) d[i + 1] = d[i]; }
    }

    // ひとつの音。f1 があれば、そこまで高さを動かす。wob でふるわせる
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

    // ザッという音。rise があれば、だんだん大きくしてから消す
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
      const c = CHORD[HARM[i >> 2]], q = i & 3, s = i & 7, big = i >= LOOP / 2, n = notes[i];
      if (n) voice(lead, waves.mid, hz(n[0]), 0, t, n[1] * BEAT - .02, .15, .72, true);
      if (q === 0 || q === 2) voice(bass, "square", hz(q ? c[1] : c[0]), 0, t, BEAT * 2 - .03, .1, .62);
      else c[2].forEach(m => voice(chord, waves.thin, hz(m), 0, t, .1, .035, .3));
      hiss(drum, t, .03, s % 2 ? .045 : .022, 7000, 0, "highpass");
      if (s === 6 || (big && s === 2)) hiss(drum, t, .1, .07, 1800, 900);
      if (big && (s === 0 || s === 4)) voice(drum, "triangle", 160, 50, t, .1, .22, .5);
    }

    function startSong() {
      if (!ac || (song && !fadeEnd)) return;
      const now = ac.currentTime;
      song = true; fadeEnd = 0; pos = 0; at = now + .08;
      bgm.gain.cancelScheduledValues(now);
      bgm.gain.setValueAtTime(.5, now);
    }

    function stopSong(fade) {
      if (!ac || !song) return;
      const now = ac.currentTime;
      fadeEnd = now + fade;
      bgm.gain.cancelScheduledValues(now);
      bgm.gain.setValueAtTime(bgm.gain.value, now);
      bgm.gain.linearRampToValueAtTime(0, fadeEnd);
    }

    // 少し先までの音を、前もって並べておく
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
      else if (kind === "get") { voice(S, W.mid, hz(79), 0, t, .07, .1, .8); voice(S, W.mid, hz(84), 0, t + .07, .12, .1, .8); }
      else if (kind === "herb") [84, 88, 91, 96].forEach((m, i) => voice(S, W.thin, hz(m), 0, t + i * .045, .09, .085, .7));
      else if (kind === "hit") { voice(S, "square", 320, 90, t, .24, .09, .8); hiss(S, t, .16, .12, 1400, 300, "lowpass"); }
      else if (kind === "land") hiss(S, t, .05, .05, 900, 0, "lowpass");
      else if (kind === "burst") hiss(S, t, .12, .06, 1400, 500);
      else if (kind === "shake") { voice(S, W.thin, 2093, 0, t, .03, .035, .5); voice(S, W.thin, 1976, 0, t + .1, .03, .03, .5); }
      else if (kind === "miss") { voice(S, W.mid, hz(72), 0, t, .1, .08, .8); voice(S, W.mid, hz(67), 0, t + .12, .2, .08, .8); }
      else if (kind === "back") voice(S, "triangle", 392, 880, t, .14, .1, .8);
      else if (kind === "log") { hiss(S, t, .08, .06, 700); voice(S, "triangle", 220, 110, t, .07, .1, .6); }
      else if (kind === "fire") { hiss(S, t, .08, .06, 700); voice(S, "triangle", 220, 110, t, .07, .1, .6); hiss(S, t + .04, .5, .09, 300, 2600, "bandpass", .12); }
      else if (kind === "bubble") { const f = 700 + Math.random() * 500; voice(S, "triangle", f, f * 1.5, t, .05, .035, .6); }
      else if (kind === "plop") { voice(S, "triangle", 1500, 320, t, .11, .1, .7); hiss(S, t, .06, .03, 2500, 0, "lowpass"); }
      else if (kind === "ready") {
        [79, 81, 83, 86, 88, 91, 93, 95, 98].forEach((m, i) => voice(S, W.thin, hz(m), 0, t + i * .032, .09, .07, .7));
        const c = t + .32;
        voice(S, "triangle", hz(84), 0, c, .8, .14, .8);
        voice(S, W.mid, hz(88), 0, c, .7, .06, .75, true);
        voice(S, W.thin, hz(91), 0, c + .02, .66, .05, .75);
        voice(S, W.thin, hz(96), 0, c + .04, .64, .045, .75, true);
        hiss(S, c, .8, .03, 7000, 0, "highpass", .08);
      }
      else if (kind === "splash") { hiss(S, t, .5, .15, 4000, 400, "lowpass"); voice(S, W.mid, 700, 170, t, .26, .05, .7); hiss(S, t + .3, 1, .025, 2500, 0, "highpass", .3); }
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
      // 曲を流すかどうか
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
.g-bar { flex: none; display: flex; align-items: center; justify-content: space-between; min-height: 56px; padding: 4px 12px; }
.g-sound { position: relative; width: 52px; height: 44px; background: var(--yuki); color: var(--sumi); clip-path: var(--kiri); }
.g-sound svg { position: absolute; left: 50%; top: 50%; width: 28px; height: 28px; margin: -14px 0 0 -14px; }
.g-sound .g-wave { display: none; }
.g-sound[aria-pressed="true"] .g-wave { display: inline; }
.g-sound[aria-pressed="true"] .g-off { display: none; }
.g-frame { position: relative; flex: none; width: 100%; aspect-ratio: 6 / 5; background: #141D2C; overflow: hidden; }
.g-view { position: absolute; left: 0; top: 0; width: 100%; height: 100%; }
.g-say { position: absolute; left: 10px; right: 10px; bottom: 10px; padding: 8px 12px; background: var(--yuki); color: var(--sumi); font-size: 17px; line-height: 1.5; text-align: center; clip-path: var(--kiri); }
.g-rest { position: absolute; left: 0; top: 0; right: 0; bottom: 0; display: flex; align-items: center; justify-content: center; background: rgba(20, 29, 44, .66); }
.g-rest .btn { min-width: 168px; }
.g-pad { flex: 1; min-height: 0; display: flex; align-items: flex-end; justify-content: space-between; gap: 10px; padding: 12px 14px calc(18px + env(safe-area-inset-bottom)); }
.g-arrows { display: flex; gap: 10px; }
.g-key { position: relative; flex: none; width: 84px; height: 84px; background: var(--yoru-usui); clip-path: var(--kiri); }
.g-key.on { background: #566E92; }
.g-tri { position: absolute; left: 50%; top: 50%; width: 0; height: 0; border-top: 15px solid transparent; border-bottom: 15px solid transparent; }
.g-left .g-tri { border-right: 22px solid var(--yuki); margin: -15px 0 0 -13px; }
.g-right .g-tri { border-left: 22px solid var(--yuki); margin: -15px 0 0 -9px; }
.g-jump { width: 124px; height: 96px; background: var(--shu); color: var(--yuki); font-size: 20px; letter-spacing: .06em; }
.g-jump.on { background: var(--shu-fukai); }
.g-end { flex: 1; min-height: 0; display: flex; flex-direction: column; }
.g-tale { padding: 18px 24px 8px; font-size: 19px; line-height: 1.8; }
.g-end .foot { margin-top: auto; }
@media (max-width: 350px) {
  .g-key { width: 70px; height: 76px; }
  .g-jump { width: 108px; height: 88px; }
  .g-pad { padding-left: 10px; padding-right: 10px; }
}
@media (max-height: 600px) {
  .g-key { height: 72px; }
  .g-jump { height: 80px; }
  .g-pad { padding-top: 8px; padding-bottom: calc(10px + env(safe-area-inset-bottom)); }
}`;

  function styled() {
    if (document.getElementById("s18-style")) return;
    const s = document.createElement("style");
    s.id = "s18-style";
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

  function play(box, host) {
    const leave = host.label || "地図へ";   // 遊び終えたときのボタン
    styled();
    const pic = makePics();
    const snd = sounder();

    // 画面の部品
    const bar = el("div", "g-bar");
    const back = el("button", "back", leave);
    back.type = "button";
    const loud = el("button", "g-sound");
    loud.type = "button";
    loud.setAttribute("aria-label", "音");
    loud.setAttribute("aria-pressed", "false");
    loud.innerHTML = '<svg viewBox="0 0 28 28" aria-hidden="true"><path d="M4 10h5l7-6v20l-7-6H4z" fill="#2B2B2B"/>'
      + '<path class="g-wave" d="M19.5 9.5q3 4.5 0 9M22.5 6.5q5.5 7.5 0 15" fill="none" stroke="#2B2B2B" stroke-width="2.4" stroke-linecap="round"/>'
      + '<path class="g-off" d="M19 10l7 8M26 10l-7 8" fill="none" stroke="#C9483C" stroke-width="2.6" stroke-linecap="round"/></svg>';
    bar.appendChild(back);
    bar.appendChild(loud);

    const frame = el("div", "g-frame");
    const view = el("canvas", "g-view");
    const say = el("p", "g-say");
    say.setAttribute("role", "status");
    say.hidden = true;
    const rest = el("div", "g-rest");
    const again = el("button", "btn", "つづける");
    again.type = "button";
    rest.appendChild(again);
    rest.hidden = true;
    frame.appendChild(view);
    frame.appendChild(say);
    frame.appendChild(rest);

    const pad = el("div", "g-pad");
    const arrows = el("div", "g-arrows");
    const kl = el("button", "g-key g-left"), kr = el("button", "g-key g-right"), kj = el("button", "g-key g-jump", "ジャンプ");
    [[kl, "左へ"], [kr, "右へ"]].forEach(([b, name]) => { b.appendChild(el("span", "g-tri")); b.setAttribute("aria-label", name); });
    [kl, kr, kj].forEach(b => { b.type = "button"; b.tabIndex = -1; });
    arrows.appendChild(kl);
    arrows.appendChild(kr);
    pad.appendChild(arrows);
    pad.appendChild(kj);

    const end = el("div", "g-end");
    const tale = el("p", "g-tale");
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
    const keys = { left: false, right: false, jump: false };
    const kb = { left: false, right: false, jump: false };
    const touches = new Map();
    let rects = null, jumpHit = false;

    function measure() {
      rects = [["left", kl.getBoundingClientRect()], ["right", kr.getBoundingClientRect()], ["jump", kj.getBoundingClientRect()]];
    }

    function which(cx, cy) {
      if (!rects) measure();
      const hit = rects.find(([, r]) => cx >= r.left - 6 && cx <= r.right + 6 && cy >= r.top - 12 && cy <= r.bottom + 12);
      return hit ? hit[0] : "";
    }

    function sync() {
      const held = { left: kb.left, right: kb.right, jump: kb.jump };
      touches.forEach(k => { if (k) held[k] = true; });
      if (held.jump && !keys.jump && st.mode === "play") jumpHit = true;
      keys.left = held.left; keys.right = held.right; keys.jump = held.jump;
      kl.classList.toggle("on", keys.left);
      kr.classList.toggle("on", keys.right);
      kj.classList.toggle("on", keys.jump);
    }

    function letGo() {
      touches.clear();
      kb.left = kb.right = kb.jump = false;
      sync();
      jumpHit = false;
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
      const k = e.key === "ArrowLeft" ? "left" : e.key === "ArrowRight" ? "right" : e.key === " " || e.key === "Spacebar" || e.key === "ArrowUp" ? "jump" : "";
      if (!k) return;
      e.preventDefault();
      if (on && paused) return;
      kb[k] = on;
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
      n.addEventListener("touchstart", e => { if (!e.target.closest(".g-rest")) hold(e); }, { passive: false });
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
      mode: "play",                   // play 動ける / hurt 転がっている / goal 湯船の前 / end 終わり
      p: { x: marks[0] - PW / 2, y: G - PH, w: PW, h: PH, vx: 0, vy: 0, face: 1, ground: true, coyote: 0, buffer: 0, walk: 0, hurt: 0, safe: 0 },
      cam: 0, time: 0, hits: 0,
      got: goods.map(() => false),
      balls: [], fx: [],
      lumps: drops.map(d => ({ x: d[0], y: d[1], state: "sit", t: 0 })),
      rolls: rollers.map(() => ({ t: .9 })),
      flakes: [],
      near: false, goal: null, first: !host.cleared
    };
    for (let i = 0; i < 34; i++) st.flakes.push({ x: (i * 53) % W, y: (i * 37) % H, sp: 7 + (i * 7) % 11, ph: i * .7, big: i % 5 === 0 });

    const slow = () => st.hits >= 5;
    const camFor = px => Math.max(0, Math.min(END - W, px - W * .42));
    const inView = x => x > st.cam - 8 && x < st.cam + W + 8;   // 画面に見えている所か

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

    function hurt(b) {
      const p = st.p;
      st.mode = "hurt";
      st.hits += 1;
      p.hurt = 0;
      const dir = b.kind === "roll" ? -1 : (p.x + p.w / 2 < b.x + b.w / 2 ? -1 : 1);
      p.vx = dir * 60;
      p.vy = -130;
      p.ground = false;
      b.dead = "burst";
      jumpHit = false;
      snd.play("hit");
    }

    function respawn() {
      const p = st.p, px = p.x + p.w / 2;
      const m = marks.filter(x => x <= px - 4).pop() || marks[0];
      p.x = m - p.w / 2; p.y = G - p.h; p.vx = 0; p.vy = 0; p.face = 1; p.safe = 1.6;
      st.mode = "play";
      st.balls = st.balls.filter(b => Math.abs(b.x - m) > 260);
      st.lumps.forEach(l => { if (Math.abs(l.x - m) < 150) { l.state = "gone"; l.t = 0; } });
      st.rolls.forEach(r => { r.t = 1.2; });
      st.cam = camFor(m);
      jumpHit = false;
      snd.play("back");
    }

    function showSay() {
      say.textContent = "もう少し、集めてこよう。";
      say.hidden = false;
    }

    function startGoal() {
      st.mode = "goal";
      snd.music(false);
      st.goal = { t: 0, fly: [], tint: 0, fire: false, boil: false, jump: null, soak: false, star: false, steam: 0 };
      st.balls = [];
      say.hidden = true;
      letGo();
      pad.hidden = true;
      end.hidden = false;
      tale.textContent = "";
      endFoot.textContent = "";
      host.clear();
      const g = st.goal, p = st.p;
      const hole = { x: TUB + 20, y: 128 }, water = { x: TUB + 20, y: 112 };
      [.8, 1.15, 1.5].forEach(at => g.fly.push({ at: at, pic: pic.wood, to: hole, done: () => { snd.play(g.fire ? "log" : "fire"); g.fire = true; } }));
      [3.3, 3.7, 4.1].forEach((at, i) => g.fly.push({ at: at, pic: pic.herbs[i], to: water, done: () => {
        g.tint = i + 1; puff(water.x, water.y, "j"); snd.play("plop");
        if (i === 2) { spark(water.x, water.y - 6); spark(water.x - 10, water.y - 2); snd.play("ready"); }
      } }));
      g.from = () => ({ x: p.x + p.w / 2, y: p.y - 6 });
    }

    function lines(text, label, next) {
      tale.textContent = text;
      endFoot.textContent = "";
      const b = el("button", "btn", label);
      b.type = "button";
      b.addEventListener("click", next);
      endFoot.appendChild(b);
    }

    function finish() {
      st.mode = "end";
      snd.play("done");
      if (st.first) {
        lines("薬草の湯が、できあがった。", "つぎへ", () => {
          st.goal.star = st.time;
          spark(TUB + 20, 84);
          snd.play("star");
          lines("星のかけらを、ひとつ見つけた。", leave, () => host.back());
        });
      } else lines("薬草の湯が、できあがった。", leave, () => host.back());
    }

    /* 1こま分、進める */
    function tick(dt) {
      st.time += dt;
      const p = st.p;

      if (st.mode === "play") {
        const dir = (keys.right ? 1 : 0) - (keys.left ? 1 : 0);
        if (dir) {
          p.vx += dir * (p.ground ? 900 : 560) * dt;
          if (Math.abs(p.vx) > RUN) p.vx = Math.sign(p.vx) * RUN;
          p.face = dir;
        } else {
          const f = (p.ground ? 1100 : 420) * dt;
          p.vx = Math.abs(p.vx) <= f ? 0 : p.vx - Math.sign(p.vx) * f;
        }
        if (jumpHit) { p.buffer = .13; jumpHit = false; }
        p.coyote = p.ground ? .1 : p.coyote - dt;
        if (p.buffer > 0) {
          p.buffer -= dt;
          if (p.coyote > 0) { p.vy = -JUMP; p.coyote = 0; p.buffer = 0; p.ground = false; snd.play("jump"); }
        }
      } else jumpHit = false;

      if (st.mode === "hurt") {
        p.hurt += dt;
        if (p.ground) p.vx *= Math.pow(.02, dt);
        if (p.hurt > .8) respawn();
      }

      if (st.mode === "play" || st.mode === "hurt") {
        const air = !p.ground, fall = p.vy;
        p.vy = Math.min(p.vy + FALL * dt, 300);
        move(p, dt);
        if (air && p.ground && fall > 170 && st.mode === "play") snd.play("land");
        if (p.safe > 0) p.safe -= dt;
      }
      if (p.ground && Math.abs(p.vx) > 4) p.walk += dt * Math.abs(p.vx) / 9; else p.walk = 0;

      // 集める
      if (st.mode === "play") goods.forEach((it, i) => {
        if (st.got[i]) return;
        if (overlap({ x: p.x - 2, y: p.y - 2, w: p.w + 4, h: p.h + 4 }, { x: it.x - 5, y: it.y - 5, w: 10, h: 10 })) {
          st.got[i] = true;
          spark(it.x, it.y);
          snd.play(it.k === 0 ? "get" : "herb");
        }
      });

      // 転がってくる雪玉
      rollers.forEach((z, i) => {
        const r = st.rolls[i], px = p.x + p.w / 2;
        if (st.mode !== "play" || px < z[0] - 40 || px > z[1]) { r.t = Math.max(r.t, .9); return; }
        r.t -= dt;
        if (r.t > 0) return;
        const sx = Math.round(st.cam) + W + 12;
        if (st.balls.filter(b => b.zone === i).length >= 2 || !groundAt(sx)) { r.t = .25; return; }
        st.balls.push({ kind: "roll", zone: i, x: sx, y: G - 8, w: 8, h: 8, vx: -(slow() ? 25 : 34), vy: 0, spin: 0 });
        r.t = slow() ? 4 : 3.2;
      });

      // 屋根の雪
      st.lumps.forEach(l => {
        const px = p.x + p.w / 2, near = st.mode === "play" && px > l.x - 88 && px < l.x + 40;
        l.t += dt;
        if (l.state === "sit" && near) { l.state = "shake"; l.t = 0; if (inView(l.x)) snd.play("shake"); }
        else if (l.state === "shake" && l.t >= (slow() ? .95 : .7)) {
          l.state = "gone"; l.t = 0;
          st.balls.push({ kind: "drop", x: l.x - 3, y: l.y - 2, w: 6, h: 6, vx: 0, vy: 0 });
        } else if (l.state === "gone" && l.t >= (slow() ? 1.9 : 1.5)) { l.state = "sit"; l.t = 0; }
      });

      st.balls.forEach(b => {
        if (b.kind === "roll") {
          b.vy = Math.min(b.vy + FALL * dt, 300);
          move(b, dt);
          b.vx = -(slow() ? 25 : 34);
          if (b.hitX) b.dead = "burst";
          b.spin += dt * 6;
        } else {
          b.vy = Math.min(b.vy + (slow() ? 380 : 500) * dt, 260);
          move(b, dt);
          if (b.ground) b.dead = "burst";
        }
        if (b.y > H + 10 || b.x < st.cam - 40 || b.x > st.cam + W + 80) b.dead = b.dead || "gone";
        if (!b.dead && st.mode === "play" && p.safe <= 0 && overlap({ x: p.x + 2, y: p.y + 3, w: p.w - 4, h: p.h - 4 }, { x: b.x + 1, y: b.y + 1, w: b.w - 2, h: b.h - 2 })) hurt(b);
      });
      const broke = st.balls.filter(b => b.dead === "burst");
      broke.forEach(b => puff(b.x + b.w / 2, b.y + b.h / 2));
      if (broke.some(b => inView(b.x)) && st.mode === "play") snd.play("burst");
      st.balls = st.balls.filter(b => !b.dead);

      // 湯船の前
      if (st.mode === "play") {
        const px = p.x + p.w / 2;
        if (px >= TUB - 14 && p.ground) {
          if (st.got.every(Boolean)) startGoal();
          else if (!st.near) { st.near = true; showSay(); snd.play("miss"); }
        } else if (st.near && px < TUB - 44) { st.near = false; say.hidden = true; }
      }

      if (st.mode === "goal" || st.mode === "end") goalTick(dt);

      // 粒
      st.fx.forEach(f => {
        f.life -= dt;
        f.x += f.vx * dt;
        f.y += f.vy * dt;
        if (f.kind !== "steam") f.vy += 120 * dt;
      });
      st.fx = st.fx.filter(f => f.life > 0);
      st.flakes.forEach(f => { f.y += f.sp * dt; if (f.y > H) { f.y -= H + 4; } });

      const want = st.mode === "goal" || st.mode === "end" ? camFor(TUB) : camFor(p.x + p.w / 2);
      st.cam += (want - st.cam) * Math.min(1, dt * 7);
    }

    function goalTick(dt) {
      const g = st.goal, p = st.p;
      g.t += dt;
      const t = g.t;
      const stand = TUB - 16 - p.w / 2;
      if (!g.jump && !g.soak) {
        const d = stand - p.x;
        p.vx = Math.abs(d) > 1 ? Math.sign(d) * 50 : 0;
        p.face = 1;
        p.vy = Math.min(p.vy + FALL * dt, 300);
        move(p, dt);
      }
      g.fly.forEach(f => {
        if (t < f.at || f.landed) return;
        if (!f.start) f.start = g.from();
        f.u = Math.min(1, (t - f.at) / .38);
        if (f.u >= 1) { f.landed = true; f.done(); }
      });
      if (g.fire && t > 2.1) g.boil = true;
      if (g.boil && Math.random() < dt * 14) {
        st.fx.push({ kind: "bubble", x: TUB + 6 + Math.random() * 28, y: 112, vx: 0, vy: -10, life: .35, k: "w" });
        if (st.mode === "goal" && Math.random() < .3) snd.play("bubble");
      }
      if (t >= DIVE && !g.jump && !g.soak) { g.jump = { x0: p.x, y0: p.y, t: 0 }; snd.play("jump"); }
      if (g.jump) {
        g.jump.t += dt;
        const u = Math.min(1, g.jump.t / .55);
        p.x = g.jump.x0 + (TUB + 20 - p.w / 2 - g.jump.x0) * u;
        p.y = g.jump.y0 + (104 - g.jump.y0) * u - Math.sin(u * Math.PI) * 24;
        p.face = 1;
        if (u >= 1) { g.jump = null; g.soak = true; puff(TUB + 20, 110, "j"); puff(TUB + 14, 110, "w"); g.steam = t; snd.play("splash"); }
      }
      if (g.soak && t - g.steam < 2.4 && Math.random() < dt * 9) {
        st.fx.push({ kind: "steam", x: TUB + 4 + Math.random() * 32, y: 104, vx: (Math.random() - .5) * 6, vy: -14 - Math.random() * 8, life: 1.6, r: 2 + Math.random() * 2, k: "w" });
      }
      if (g.soak && Math.random() < dt * 2) st.fx.push({ kind: "steam", x: TUB + 8 + Math.random() * 24, y: 104, vx: 0, vy: -10, life: 1.4, r: 2, k: "w" });
      if (st.mode === "goal" && g.soak && t - g.steam > 1.2) finish();
    }

    /* 描く */
    function tile(c, off) {
      const o = Math.round(off) % c.width;
      for (let a = -o; a < W; a += c.width) bx.drawImage(c, a, 0);
    }

    function draw() {
      const cam = Math.round(st.cam), p = st.p, t = st.time;
      bx.drawImage(pic.sky, 0, 0);
      for (let i = 0; i < 22; i++) {
        const sx = (i * 89 + 13) % W, sy = 6 + (i * 41) % 60;
        if ((t * 1.5 + i * .37) % 3 < 2.5) fill(bx, sx, sy, 1, 1, i % 4 ? "t" : "A");
      }
      tile(pic.hills, cam * .2);
      tile(pic.town, cam * .5);
      bx.drawImage(pic.road, cam, 0, W, H, 0, 0, W, H);

      // ツリーの灯り
      if (cam < 700 && cam > 420) {
        [[34, 70, 18], [52, 96, 28], [74, 124, 40]].forEach(([a, b, hw], n) => {
          for (let k = 0; k < 3 + n * 2; k++) {
            const u = (k + .5) / (3 + n * 2) * 2 - 1, lx = Math.round(640 + u * hw * .8) - cam, ly = b - 3 - (k % 2) * 3;
            fill(bx, lx, ly, 2, 2, ((t * 2 + k + n) | 0) % 3 === 0 ? "A" : k % 3 ? "a" : "r");
          }
        });
        fill(bx, 639 - cam, 28, 3, 7, "a"); fill(bx, 637 - cam, 30, 7, 3, "a"); fill(bx, 640 - cam, 31, 1, 1, "A");
      }

      // 屋根の雪
      st.lumps.forEach(l => {
        const lx = l.x - cam;
        if (lx < -12 || lx > W + 12) return;
        if (l.state === "sit") bx.drawImage(pic.lump, lx - 4, l.y - 6);
        if (l.state === "shake") bx.drawImage(pic.lump, lx - 4 + (Math.floor(l.t * 20) % 2 ? 1 : -1), l.y - 6);
        if (l.state === "gone" && l.t > (slow() ? 1.3 : 1)) bx.drawImage(pic.lump, 0, 3, 9, 3, lx - 4, l.y - 3, 9, 3);
      });

      // 湯船
      if (TUB + 50 > cam && TUB - 10 < cam + W) {
        const tx = TUB - cam, g = st.goal || {};
        const tint = [["i", "j"], ["h", "j"], ["h", "H"], ["H", "w"]][g.tint || 0];
        if (g.fire) bx.drawImage(pic.fire[Math.floor(t * 8) % 2], tx + 16, 126);
        if (g.soak) {
          const s = pic.soak;
          bx.drawImage(s, tx + 20 - 10, 99);
        }
        fill(bx, tx, 108, 40, 2, "z");
        fill(bx, tx + 2, 110, 36, 2, tint[0]);
        fill(bx, tx + 6, 110, 8, 1, tint[1]); fill(bx, tx + 24, 111, 6, 1, tint[1]);
        fill(bx, tx + 1, 112, 38, 8, "z"); fill(bx, tx + 1, 112, 38, 1, "k"); fill(bx, tx + 4, 114, 30, 1, "x"); fill(bx, tx + 1, 119, 38, 1, "k");
      }

      // 集める物
      goods.forEach((it, i) => {
        if (st.got[i]) return;
        const c = pic.goods[it.k], ix = Math.round(it.x - c.width / 2) - cam, iy = Math.round(it.y - c.height / 2 + Math.sin(t * 3 + i) * 1.2);
        if (ix > -16 && ix < W + 16) bx.drawImage(c, ix, iy);
      });

      // 飛んでいく物
      if (st.goal) st.goal.fly.forEach(f => {
        if (!f.start || f.landed) return;
        const u = f.u, fx = f.start.x + (f.to.x - f.start.x) * u, fy = f.start.y + (f.to.y - f.start.y) * u - Math.sin(u * Math.PI) * 18;
        bx.drawImage(f.pic, Math.round(fx - f.pic.width / 2) - cam, Math.round(fy - f.pic.height / 2));
      });

      // 雪玉
      st.balls.forEach(b => {
        const c = b.kind === "roll" ? pic.ball[Math.floor(b.spin) % 4] : pic.lump;
        bx.drawImage(c, Math.round(b.x + b.w / 2 - c.width / 2) - cam, Math.round(b.y + b.h / 2 - c.height / 2));
      });

      // 白い子
      const g = st.goal;
      if (!(g && g.soak) && !(p.safe > 0 && Math.floor(p.safe * 12) % 2)) {
        let c;
        if (st.mode === "hurt") c = pic.roll[Math.floor(p.hurt * 12) % 4];
        else {
          const set = p.face > 0 ? pic.bota.r : pic.bota.l;
          c = !p.ground && !(g && !g.jump) ? set[3] : p.walk > 0 ? set[1 + (Math.floor(p.walk) % 2)] : set[0];
        }
        const dx = Math.round(p.x + p.w / 2 - 10) - cam, dy = st.mode === "hurt" ? Math.round(p.y + p.h / 2 - 10) : Math.round(p.y + p.h - 18);
        bx.drawImage(c, dx, dy);
      }

      // 粒
      st.fx.forEach(f => {
        const fx = Math.round(f.x) - cam, fy = Math.round(f.y);
        if (f.kind === "steam") {
          const r = Math.round(f.r + (1.6 - f.life) * 3);
          for (let j = -r; j <= r; j++) for (let i = -r; i <= r; i++) {
            if (i * i + j * j <= r * r && (i + j + fx + fy) % 2 === 0 && (f.life > .5 || (i + 2 * j) % 3 === 0)) fill(bx, fx + i, fy + j, 1, 1, "w");
          }
        } else fill(bx, fx, fy, f.kind === "bubble" ? 2 : 1, f.kind === "bubble" ? 2 : 1, f.k);
      });

      // 星のかけら
      if (st.goal && st.goal.star) {
        const u = Math.min(1, (t - st.goal.star) / .6), tx = TUB - cam;
        const sy = Math.round(78 - u * 42 + Math.sin(t * 3) * 1.5);
        bx.drawImage(pic.star, tx + 14, sy);
        if (u >= 1 && Math.floor(t * 5) % 3 === 0) {
          fill(bx, tx + 9, sy + 1, 1, 3, "A"); fill(bx, tx + 8, sy + 2, 3, 1, "A");
          fill(bx, tx + 32, sy + 8, 1, 1, "w");
        }
      }

      // 降る雪
      st.flakes.forEach(f => {
        const fx = (((Math.round(f.x + Math.sin(t + f.ph) * 3 - cam * .9)) % W) + W) % W;
        fill(bx, fx, Math.round(f.y), f.big ? 2 : 1, f.big ? 2 : 1, "w");
      });

      // 集めた物
      fill(bx, 2, 2, 84, 16, "Y");
      fill(bx, 2, 2, 84, 1, "v"); fill(bx, 2, 17, 84, 1, "v"); fill(bx, 2, 2, 1, 16, "v"); fill(bx, 85, 2, 1, 16, "v");
      const woods = goods.filter((it, i) => it.k === 0 && st.got[i]).length;
      [0, 0, 0, 1, 2, 3].forEach((k, n) => {
        const have = k === 0 ? n < woods : goods.some((it, i) => it.k === k && st.got[i]);
        const c = (have ? pic.goods : pic.dim)[k];
        bx.drawImage(c, 5 + n * 13 + Math.round((12 - c.width) / 2), 4 + Math.round((12 - c.height) / 2));
      });

      // 足りない物
      if (st.near && st.mode === "play") {
        const miss = [];
        goods.forEach((it, i) => { if (!st.got[i]) miss.push(it.k); });
        const w = miss.length * 13 + 6, l = Math.max(2, Math.min(W - w - 2, Math.round(p.x + p.w / 2 - w / 2) - cam)), top = Math.round(p.y) - 26;
        fill(bx, l, top, w, 17, "k"); fill(bx, l + 1, top + 1, w - 2, 15, "w");
        const tx = Math.round(p.x + p.w / 2) - cam;
        fill(bx, tx - 2, top + 16, 5, 1, "w"); fill(bx, tx - 1, top + 17, 3, 1, "w"); fill(bx, tx, top + 18, 1, 1, "k");
        miss.forEach((k, n) => { const c = pic.goods[k]; bx.drawImage(c, l + 4 + n * 13 + Math.round((12 - c.width) / 2), top + 3 + Math.round((12 - c.height) / 2)); });
      }

      vx.imageSmoothingEnabled = false;
      const z = lens();
      if (z > 1.001) {
        // 跳ぶ前は、白い子が立つ所と湯船のあいだを真ん中にし、つかったら湯船を真ん中にする
        const b = soakNear(), sw = W / z, sh = H / z, fx = TUB + 2 + 18 * b - cam, fy = 102 + 4 * b;
        const sx = Math.max(0, Math.min(W - sw, fx - sw / 2)), sy = Math.max(0, Math.min(H - sh, fy - sh / 2));
        vx.drawImage(buf, sx, sy, sw, sh, 0, 0, view.width, view.height);
      } else vx.drawImage(buf, 0, 0, view.width, view.height);
    }

    // いまの寄り具合。星のかけらが出るときは、もとの広さに戻す
    const ease = u => (u <= 0 ? 0 : u >= 1 ? 1 : u * u * (3 - 2 * u));
    function lens() {
      const g = st.goal;
      if (!g) return 1;
      let z = 1 + (NEAR - 1) * ease((g.t - NEAR_AT) / .6) + (CLOSE - NEAR) * soakNear();
      if (g.star) z = 1 + (z - 1) * (1 - ease((st.time - g.star) / .8));
      return z;
    }

    // 湯につかってから、もう一段寄るところの進み具合（0から1）
    function soakNear() {
      const g = st.goal;
      return g && g.soak ? ease((g.t - g.steam - .3) / .9) : 0;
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

    fit();
    st.cam = camFor(st.p.x);
    draw();
    last = performance.now();
    raf = requestAnimationFrame(loop);
    if (document.hidden) sleep();

    return {
      state: st,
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

  if (window.registerSide) window.registerSide({ day: 18, play: play });
})();
