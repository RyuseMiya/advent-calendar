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

  /* ---------- 紙のめくれ方 ---------- */

  const PI = Math.PI;
  const GAP = 12;                 // 下に重なった紙の、見えている幅
  const OPEN = 26 * PI / 180;     // 絵本は、まっ平らには開かない。見ていないほうのページは、これだけ起きている
  const COLS = 28, ROWS = 6, BASE = 20;
  // 紙の切り口。[横の割合, 横のずれ, 縦の割合, 縦のずれ]。とじ目の側だけ、まっすぐ
  const EDGE = [[0, 0, 0, 0], [26, 0, 0, 2], [44, 0, 0, 0], [61, 0, 0, 3], [79, 0, 0, 1], [100, 0, 0, 3], [100, -2, 46, 0], [100, 0, 100, -2], [84, 0, 100, 0], [63, 0, 100, -3], [42, 0, 100, 0], [21, 0, 100, -2], [0, 0, 100, 0]];
  // とじ目に近いほど暗い。[とじ目からの幅, 濃さ]
  const NODO = [[0, .5], [4, .31], [11, .14], [22, .05], [36, 0]];
  const NODO_IRO = { dark: "4,6,18", light: "92,56,30" };

  function cut(left) {
    return "polygon(" + EDGE.map(p => "calc(" + (left ? 100 - p[0] : p[0]) + "% + " + (left ? -p[1] : p[1]) + "px) calc(" + p[2] + "% + " + p[3] + "px)").join(",") + ")";
  }

  function nodo(left, iro) {
    return "linear-gradient(" + (left ? 270 : 90) + "deg," + NODO.map(s => "rgba(" + NODO_IRO[iro] + "," + s[1] + ") " + s[0] + "px").join(",") + ")";
  }

  function clamp(x) { return x < 0 ? 0 : x > 1 ? 1 : x; }
  function smooth(x) { x = clamp(x); return x * x * (3 - 2 * x); }

  // 絵本の置き方。c は見ている所（0: 右のページ　1: 左のページ）
  function view(W, H, c) {
    return { W: W, H: H, ax: (W + GAP) / 2, ay: H / 2, far: W * 4.4, spine: (W + GAP) * c, right: OPEN * c, left: PI - OPEN * (1 - c) };
  }

  // 平らなページを、とじ目から見て angle の向きに置く
  function lay(node, v, angle, onLeft) {
    const turn = onLeft ? PI - angle : -angle;
    node.style.transform = Math.abs(turn) < .0005
      ? "translate(" + (v.spine - (onLeft ? v.W : 0)).toFixed(2) + "px,0px)"
      : "translate(" + v.ax + "px," + v.ay + "px) perspective(" + v.far + "px) translate3d(" + (v.spine - v.ax).toFixed(3) + "px," + -v.ay + "px,0px) rotateY(" + turn.toFixed(5) + "rad)" + (onLeft ? " translateX(" + -v.W + "px)" : "");
  }

  // めくれていく紙を、横から見た形。とじ目から外へ、少しずつ向きを足していく
  // t: めくれた割合　q: 上から下への割合　leaf.soft: やわらかさ　leaf.lead: つかんだ角が先に行く量
  const X = new Float64Array(COLS + 1), Z = new Float64Array(COLS + 1), A = new Float64Array(COLS + 1);
  function bend(v, t, leaf, q) {
    const u = clamp(t + leaf.lead * (q - .5) * Math.min(1, t / .07) * Math.pow(1 - t, 1.4));
    const all = v.left - v.right, step = v.W / COLS;
    const turned = s => v.right + all * smooth(u * (1 + leaf.soft) - leaf.soft * Math.pow(1 - s, 1.4));
    let x = 0, z = 0;
    for (let i = 0; i <= COLS; i++) {
      X[i] = x; Z[i] = z; A[i] = turned(i / COLS);
      const a = turned(Math.min(1, (i + .5) / COLS));
      x += Math.cos(a) * step; z += Math.sin(a) * step;
    }
  }

  // 紙の外側のはしが、画面の横のどこに見えるか
  function rim(v, t, leaf, q) {
    bend(v, t, leaf, q);
    return v.ax + (v.spine + X[COLS] - v.ax) / (1 - Z[COLS] / v.far);
  }

  // 空からの光。左上がいちばん明るい。lo から hi までの空が見えているとき、n を向いた面が受ける明るさ
  const SKY = 2.05, SUN = .5;
  function lit(lo, hi, n) {
    lo = Math.max(lo, 0); hi = Math.min(hi, PI);
    if (hi <= lo) return 0;
    const g = a => Math.sin(a - n) + SUN / 2 * (Math.sin(2 * a - SKY - n) / 2 + a * Math.cos(SKY - n));
    return Math.max(0, g(hi) - g(lo));
  }
  function aim(x, z) { const a = Math.atan2(z, x); return a < -PI / 2 ? a + 2 * PI : a; }   // 向き。-90度から270度まで

  /* ---------- ページを、見たままの絵に写す ---------- */

  const rises = {};
  // 文字の上のはしから、文字の並ぶ線まで
  function rise(p, font) {
    if (rises[font] === undefined) {
      const mark = document.createElement("span"), box = document.createElement("span"), r = document.createRange();
      mark.style.cssText = "display:inline-block;width:0;height:0";
      box.style.cssText = "position:absolute;left:0;top:0;white-space:nowrap";
      box.textContent = "あ";
      box.appendChild(mark);
      p.appendChild(box);
      r.setStart(box.firstChild, 0); r.setEnd(box.firstChild, 1);
      rises[font] = mark.getBoundingClientRect().bottom - r.getBoundingClientRect().top;
      box.remove();
    }
    return rises[font];
  }

  function rgb(text) { return (text.match(/[\d.]+/g) || [0, 0, 0]).map(Number); }

  function trace(face, left, cv, k) {
    const c = cv.getContext("2d"), box = face.getBoundingClientRect();
    cv.width = Math.round(box.width * k); cv.height = Math.round(box.height * k);
    const kx = cv.width / box.width, ky = cv.height / box.height;
    const px = x => Math.round((x - box.left) * kx) / kx, py = y => Math.round((y - box.top) * ky) / ky;
    c.setTransform(kx, 0, 0, ky, 0, 0);
    c.beginPath();
    EDGE.forEach(p => {
      const x = box.width * p[0] / 100 + p[1];
      c.lineTo(left ? box.width - x : x, box.height * p[2] / 100 + p[3]);
    });
    c.clip();
    c.textBaseline = "alphabetic";

    function picture(n, s, x, y, w, h) {
      const nw = n.naturalWidth, nh = n.naturalHeight;
      if (!n.complete || !nw || !nh) return;
      const z = s.objectFit === "cover" ? Math.max(w / nw, h / nh) : Math.min(w / nw, h / nh);
      const at = s.objectPosition.split(" ").map(parseFloat);
      c.save();
      c.beginPath(); c.rect(x, y, w, h); c.clip();
      c.drawImage(n, x + (w - nw * z) * at[0] / 100, y + (h - nh * z) * at[1] / 100, nw * z, nh * z);
      c.restore();
    }

    function letters(n) {
      const s = getComputedStyle(n.parentNode), em = parseFloat(s.fontSize), r = document.createRange();
      c.font = s.fontWeight + " " + s.fontSize + " " + s.fontFamily;
      c.fillStyle = s.color;
      const up = rise(n.parentNode, c.font);
      Array.from(n.data).forEach((ch, i) => {
        if (!ch.trim()) return;
        r.setStart(n, i); r.setEnd(n, i + 1);
        const b = r.getBoundingClientRect();
        // 行の頭などで、左の余白を詰められたかっこ
        const tight = "「『（".indexOf(ch) >= 0 && b.width < em * .8 ? em - b.width : 0;
        // 行の高さは、ブラウザと同じように、画素の切れ目にそろえる
        c.fillText(ch, b.left - box.left - tight, Math.round((b.top - box.top) * ky) / ky + up);
      });
    }

    (function walk(n) {
      if (n.nodeType === 3) { if (n.data.trim()) letters(n); return; }
      if (n.nodeType !== 1) return;
      const s = getComputedStyle(n), b = n.getBoundingClientRect();
      const x = px(b.left), y = py(b.top), w = px(b.right) - x, h = py(b.bottom) - y;
      if (n.tagName === "IMG") { if (n.style.visibility !== "hidden") picture(n, s, x, y, w, h); return; }
      if (rgb(s.backgroundColor)[3] !== 0) { c.fillStyle = s.backgroundColor; c.fillRect(x, y, w, h); }
      const line = parseFloat(s.borderTopWidth);
      if (line) { c.strokeStyle = s.borderTopColor; c.lineWidth = line; c.strokeRect(x + line / 2, y + line / 2, w - line, h - line); }
      n.childNodes.forEach(walk);
    })(face);

    const shade = face.querySelector(".n-nodo");
    if (shade) {
      const W = box.width, w = NODO[NODO.length - 1][0], g = left ? c.createLinearGradient(W, 0, W - w, 0) : c.createLinearGradient(0, 0, w, 0);
      NODO.forEach(s => g.addColorStop(s[0] / w, "rgba(" + NODO_IRO[shade.parentNode.classList.contains("n-kurai") ? "dark" : "light"] + "," + s[1] + ")"));
      c.fillStyle = g;
      c.fillRect(left ? W - w : 0, 0, w, box.height);
    }
  }

  // 影の中の色。紙の色を深くして、少しだけ紫へ寄せる
  function dusk(face) {
    const c = rgb(getComputedStyle(face).backgroundColor);
    return [c[0] * .25 / 255, c[1] * .19 / 255, c[2] * .28 / 255 + .012];
  }

  /* ---------- めくれる紙を描く道具。使えない端末では null ---------- */

  function easel() {
    const cv = document.createElement("canvas"), fine = Math.min(window.devicePixelRatio || 1, 3);
    const opt = { alpha: true, antialias: fine < 2.5, depth: false, stencil: false };
    let gl = null, two = true, lost = false;
    try {
      gl = cv.getContext("webgl2", opt);
      if (!gl) { two = false; gl = cv.getContext("webgl", opt); }
    } catch (e) { gl = null; }
    if (!gl) return null;
    cv.className = "n-gl";
    cv.addEventListener("webglcontextlost", () => { lost = true; });

    function part(type, text) { const s = gl.createShader(type); gl.shaderSource(s, text); gl.compileShader(s); return s; }
    const pen = gl.createProgram();
    gl.attachShader(pen, part(gl.VERTEX_SHADER, `
attribute vec3 p; attribute vec3 a;
uniform vec3 e; uniform vec2 r;
varying vec3 k;
void main() {
  k = a;
  float w = 1. - p.z / e.z;
  vec2 s = (2. * e.xy / r - 1.) * w + 2. * p.xy / r;
  gl_Position = vec4(s.x, -s.y, 0., w);
}`));
    gl.attachShader(pen, part(gl.FRAGMENT_SHADER, `
#ifdef GL_FRAGMENT_PRECISION_HIGH
precision highp float;
#else
precision mediump float;
#endif
uniform sampler2D m; uniform vec4 s;
varying vec3 k;
void main() {
  float d = clamp(1. - k.z, 0., 1.);
  vec4 c = texture2D(m, k.xy);
  if (s.a > 1.5) gl_FragColor = vec4(s.rgb * k.z, 1.) * k.x;
  else if (s.a > .5) {
    float grain = fract(sin(dot(floor(gl_FragCoord.xy), vec2(12.9898, 78.233))) * 43758.5453) - .5;
    gl_FragColor = vec4(s.rgb, 1.) * clamp(d + grain * .008 * step(.004, d), 0., 1.) * c.a;
  } else {
    gl_FragColor = vec4(mix(c.rgb, s.rgb * c.a, d) + c.rgb * max(k.z - 1., 0.), c.a);
  }
}`));
    gl.bindAttribLocation(pen, 0, "p");
    gl.bindAttribLocation(pen, 1, "a");
    gl.linkProgram(pen);
    if (!gl.getProgramParameter(pen, gl.LINK_STATUS)) return null;
    gl.useProgram(pen);
    const at = name => gl.getUniformLocation(pen, name), uE = at("e"), uR = at("r"), uS = at("s");

    // 面ごとの、三角形のつなぎ方。とじ目の側から順に描く
    const ids = [];
    function grid(cols) {
      const from = ids.length;
      for (let i = 0; i < cols; i++) for (let j = 0; j < ROWS; j++) {
        const a = i * (ROWS + 1) + j, b = a + ROWS + 1;
        ids.push(a, b, a + 1, b, b + 1, a + 1);
      }
      return { from: from * 2, count: ids.length - from };
    }
    const gLeaf = grid(COLS), gBase = grid(BASE), gRim = grid(1);
    gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, gl.createBuffer());
    gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, new Uint16Array(ids), gl.STATIC_DRAW);
    gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
    const N = ROWS + 1, at0 = { front: 0, back: (COLS + 1) * N };
    at0.rim = at0.back * 2; at0.right = at0.rim + 2 * N; at0.left = at0.right + (BASE + 1) * N;
    const data = new Float32Array((at0.left + (BASE + 1) * N) * 6);
    gl.enableVertexAttribArray(0);
    gl.enableVertexAttribArray(1);
    gl.enable(gl.BLEND);
    gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
    gl.frontFace(gl.CW);

    const sharp = two && gl.getExtension("EXT_texture_filter_anisotropic");
    const skins = [0, 1].map(() => {
      const t = gl.createTexture();
      gl.bindTexture(gl.TEXTURE_2D, t);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, two ? gl.LINEAR_MIPMAP_LINEAR : gl.LINEAR);
      if (sharp) gl.texParameteri(gl.TEXTURE_2D, sharp.TEXTURE_MAX_ANISOTROPY_EXT, 4);
      return t;
    });
    gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, true);
    const sheet = document.createElement("canvas");
    let tone = null, w = 0, h = 0;

    // めくる紙の表と裏を写す。faces: 表、裏、下の右のページ、下の左のページ
    function load(faces) {
      w = cv.clientWidth; h = cv.clientHeight;
      cv.width = Math.round(w * fine); cv.height = Math.round(h * fine);
      gl.viewport(0, 0, cv.width, cv.height);
      [0, 1].forEach(i => {
        trace(faces[i], i === 1, sheet, fine);
        gl.bindTexture(gl.TEXTURE_2D, skins[i]);
        gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, sheet);
        if (two) gl.generateMipmap(gl.TEXTURE_2D);
      });
      tone = faces.map(f => f && dusk(f));
      // 紙の切り口は白っぽく、表紙の切り口は少し暗い
      const edge = rgb(getComputedStyle(faces[0]).backgroundColor).slice(0, 3).map(x => x / 255);
      tone.rim = edge.map(x => (faces[3] ? x * .55 + .42 : x * .8 + .07));
    }

    function set(n, x, y, z, u, v, l) {
      n *= 6;
      data[n] = x; data[n + 1] = y; data[n + 2] = z; data[n + 3] = u; data[n + 4] = v; data[n + 5] = l;
    }

    // 紙と、下のページに落ちる影の形を決める
    function build(v, t, leaf) {
      const c = Math.cos, s = Math.sin, dx = v.spine - v.ax;
      const rx = v.W * c(v.right), rz = v.W * s(v.right);
      const lx = tone[3] ? v.W * c(v.left) : -1e6, lz = tone[3] ? v.W * s(v.left) : 0;     // 閉じた絵本には、まだ左のページがない
      const near = smooth(Math.min(t, 1 - t) / .07);     // 紙が下のページに着いている間は、影を出さない
      for (let j = 0; j <= ROWS; j++) {
        const q = j / ROWS, y = q * v.H - v.ay;
        bend(v, t, leaf, q);
        for (let i = 0; i <= COLS; i++) {
          const a = A[i], x = X[i], z = Z[i], d = i / COLS * v.W;
          // 表：とじ目の側と、外側の紙と、左のページにはさまれた空が見える
          let lo = a, hi = Math.min(a + PI, aim(lx - x, lz - z));
          for (let m = i + 1; m <= COLS; m++) lo = Math.max(lo, aim(X[m] - x, Z[m] - z));
          for (let m = 0; m < i; m++) { const g = Math.atan2(Z[m] - z, X[m] - x); hi = Math.min(hi, g < 0 ? g + 2 * PI : g); }
          const f = lit(lo, hi, a + PI / 2);
          // 裏：右のページの上に開いた空が見える
          const b = lit(Math.max(a - PI, aim(rx - x, rz - z)), a, a - PI / 2);
          const f0 = lit(v.right, aim(lx - d * c(v.right), lz - d * s(v.right)), v.right + PI / 2);
          const b0 = lit(aim(rx - d * c(v.left), rz - d * s(v.left)), v.left, v.left - PI / 2);
          const glow = leaf.thick > 2 ? 0 : .28;            // 薄い紙は、向こう側の光が少し透ける
          const F = 1 + ((f + glow * b) / f0 - 1) * .86, B = 1 + ((b + glow * f) / b0 - 1) * .86;
          const nx = -s(a) * leaf.thick, nz = c(a) * leaf.thick;
          set(at0.front + i * N + j, dx + x + nx * t, y, z + nz * t, i / COLS, q, F);
          set(at0.back + i * N + j, dx + x - nx * (1 - t), y, z - nz * (1 - t), 1 - i / COLS, q, B);
          if (i === COLS) {
            // 紙の切り口。紙の輪郭（EDGE）に合わせる。1画素より細いときは、その分うすくする
            const cutIn = .3 + (q < .46 ? q / .46 : (1 - q) / .54) * 2, ex = dx + x - c(a) * cutIn, ez = z - s(a) * cutIn;
            const ey = j ? j < ROWS ? y : y - 2 : y + 3;
            const fx = ex + nx * t, fz = ez + nz * t, bx = ex - nx * (1 - t), bz = ez - nz * (1 - t);
            const wide = clamp(Math.abs(fx / (1 - fz / v.far) - bx / (1 - bz / v.far)) * fine);
            // 見えている面のほうへ少し重ねて、すき間をなくす
            set(at0.rim + j, fx - clamp(.5 + c(a) * 3) * .5, ey, fz, wide, 0, 1);
            set(at0.rim + N + j, bx + clamp(.5 - c(a) * 3) * .5, ey, bz, wide, 0, .86);
          }
        }
        for (let i = 0; i <= BASE; i++) {
          const d = i / BASE * v.W;
          let x = d * c(v.right), z = d * s(v.right), hi = aim(lx - x, lz - z);
          const r0 = lit(v.right, hi, v.right + PI / 2);
          for (let m = 1; m <= COLS; m++) { const g = Math.atan2(Z[m] - z, X[m] - x); if (g > -.5) hi = Math.min(hi, Math.max(g, 0)); }
          set(at0.right + i * N + j, dx + x, y, z, i / BASE, q, 1 - (1 - lit(v.right, hi, v.right + PI / 2) / r0) * .74 * near);
          x = d * c(v.left); z = d * s(v.left);
          let lo = Math.max(0, aim(rx - x, rz - z));
          const l0 = lit(lo, v.left, v.left - PI / 2);
          for (let m = 1; m <= COLS; m++) lo = Math.max(lo, aim(X[m] - x, Z[m] - z));
          set(at0.left + i * N + j, dx + x, y, z, 1 - i / BASE, q, 1 - (1 - lit(lo, v.left, v.left - PI / 2) / l0) * .74 * near);
        }
      }
    }

    function mesh(g, from) {
      gl.vertexAttribPointer(0, 3, gl.FLOAT, false, 24, from * 24);
      gl.vertexAttribPointer(1, 3, gl.FLOAT, false, 24, from * 24 + 12);
      gl.drawElements(gl.TRIANGLES, g.count, gl.UNSIGNED_SHORT, g.from);
    }

    function ink(c, kind) { gl.uniform4f(uS, c[0], c[1], c[2], kind); }

    // x、y: 絵本の置いてある所
    function draw(v, t, leaf, x, y) {
      if (lost) return;
      build(v, t, leaf);
      gl.bufferData(gl.ARRAY_BUFFER, data, gl.DYNAMIC_DRAW);
      gl.clearColor(0, 0, 0, 0);
      gl.clear(gl.COLOR_BUFFER_BIT);
      gl.uniform3f(uE, x + v.ax, y + v.ay, v.far);
      gl.uniform2f(uR, w, h);
      gl.disable(gl.CULL_FACE);
      gl.bindTexture(gl.TEXTURE_2D, skins[0]);
      ink(tone[2], 1); mesh(gBase, at0.right);
      if (tone[3]) { gl.bindTexture(gl.TEXTURE_2D, skins[1]); ink(tone[3], 1); mesh(gBase, at0.left); }
      gl.enable(gl.CULL_FACE);
      gl.cullFace(gl.BACK);
      gl.bindTexture(gl.TEXTURE_2D, skins[0]);
      ink(tone[0], 0); mesh(gLeaf, at0.front);
      gl.cullFace(gl.FRONT);
      gl.bindTexture(gl.TEXTURE_2D, skins[1]);
      ink(tone[1], 0); mesh(gLeaf, at0.back);
      gl.disable(gl.CULL_FACE);
      ink(tone.rim, 2); mesh(gRim, at0.rim);
    }

    return {
      node: cv, load: load, draw: draw,
      ok: () => !lost && !gl.isContextLost(),
      wipe: () => { if (!lost) { gl.clearColor(0, 0, 0, 0); gl.clear(gl.COLOR_BUFFER_BIT); } },
      free: () => { const x = gl.getExtension("WEBGL_lose_context"); if (x) x.loseContext(); cv.remove(); }
    };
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

/* 絵本。右のページと左のページを、とじ目でつないで置く */
.n-yomu { flex: 1; min-height: 0; display: flex; flex-direction: column; }
.n-book { flex: 1; min-height: 0; display: flex; align-items: center; padding: 0 0 12px 16px; cursor: pointer; touch-action: pan-y pinch-zoom; }
.n-stack { position: relative; flex: none; width: calc(100% - 28px); height: 100%; max-height: 150vw; max-height: calc((min(100vw, 480px) - 44px) * 1.38); animation: n-deru .5s; }
.n-half { position: absolute; left: 0; top: 0; width: 100%; height: 100%; transform-origin: 0 0; will-change: transform; }
.n-migi .n-shita, .n-migi .n-face, .n-migi .n-kage, .n-migi .n-wa::before { clip-path: ${cut(false)}; }
.n-hidari .n-shita, .n-hidari .n-face, .n-hidari .n-kage { clip-path: ${cut(true)}; }
.n-shita { position: absolute; left: 0; top: 0; width: 100%; height: 100%; background: #232B48; transition: transform .35s, opacity .25s, background-color .6s; }
.n-shita:nth-child(2) { background: #1B2240; }
.n-shiro .n-shita { background: #EFDDB8; }
.n-shiro .n-shita:nth-child(2) { background: #DCC594; }
.n-stack .n-shita:first-child { background: var(--c); }
.n-sheet { position: absolute; left: 0; top: 0; width: 100%; height: 100%; }
.n-kage { position: absolute; left: 0; top: 0; width: 100%; height: 100%; background: #04060F; opacity: 0; pointer-events: none; }
.n-shiro .n-kage { background: #6B4638; }
.n-nodo { position: absolute; left: 0; top: 0; bottom: 0; width: 36px; pointer-events: none; }
.n-hidari .n-nodo { left: auto; right: 0; }
.n-kurai > .n-nodo { background: ${nodo(false, "dark")}; }
.n-akarui > .n-nodo { background: ${nodo(false, "light")}; }
.n-hidari .n-kurai > .n-nodo { background: ${nodo(true, "dark")}; }
.n-hidari .n-akarui > .n-nodo { background: ${nodo(true, "light")}; }
.n-gl { position: absolute; z-index: 5; left: 0; top: 0; width: 100%; height: 100%; pointer-events: none; }
.n-face { position: absolute; left: 0; top: 0; width: 100%; height: 100%; display: flex; flex-direction: column; padding: 14px 17px 10px; overflow: hidden; }
.n-kurai { background: #2D3654; color: #E2E7F4; }
.n-akarui { background: #FFF8E8; color: var(--sumi); }
.n-mikaeshi { background: var(--f); }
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
.n-wa::before { content: ""; position: absolute; left: 0; right: 0; top: 0; bottom: 0; background: #FFE29A; }
.n-hikari.n-ima { transition: none; }

/* 表紙 */
.n-cover { align-items: center; justify-content: center; padding: 26px 22px 26px 34px; background: var(--c); color: var(--m); }
.n-se { position: absolute; left: 0; top: 0; bottom: 0; width: 5.5%; background: rgba(0, 0, 0, .2); }
.n-waku { position: absolute; left: 9%; right: 4%; top: 3%; bottom: 3%; border: 3px solid var(--f); }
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
.n-hon .n-waku { border-width: 2px; }
.n-hon .n-dai { font-size: 16px; padding: .3em .25em; letter-spacing: 0; text-indent: 0; }

/* 紙を選ぶ、並べる */
.n-nazo { flex: 1; min-height: 0; display: flex; flex-direction: column; animation: n-deru .35s; }
.n-guide { flex: none; padding: 0 18px 8px; color: #F3EFE6; font-size: 17px; line-height: 1.5; text-align: center; text-wrap: balance; }
.n-list { flex: 1; min-height: 0; display: flex; flex-direction: column; padding: 2px 12px; overflow-y: auto; overscroll-behavior: contain; touch-action: pan-y; }
.n-cards { margin: auto 0; display: flex; flex-direction: column; gap: 7px; }
.n-card { --h: clamp(68px, (100vh - 214px) / var(--n, 5) - 7px, 98px); position: relative; flex: none; display: flex; align-items: center; gap: 10px; width: 100%; min-height: var(--h); padding: 0 0 0 7px; background: #35405F; color: #EEF1F9; line-height: 1.4; text-align: left; clip-path: var(--kiri); }
@supports (height: 1svh) { .n-card { --h: clamp(68px, (100svh - 214px) / var(--n, 5) - 7px, 98px); } }
.n-card:active { background: #3E4A6D; }
.n-kami { flex: 1; min-width: 0; display: flex; align-items: center; gap: 10px; }
.n-kami img { flex: none; width: calc((var(--h) - 12px) * 1.3333); max-width: 104px; height: calc(var(--h) - 12px); max-height: 78px; object-fit: cover; }
.n-tx { display: block; flex: 1; min-width: 0; font-size: 17px; }
.n-tab { flex: none; align-self: stretch; display: flex; align-items: center; justify-content: center; width: 33px; background: #51608A; color: #FFFFFF; font-size: 16px; line-height: 1; white-space: nowrap; writing-mode: vertical-rl; }
.n-mekuri { z-index: 2; will-change: transform; }
.n-teri { position: absolute; left: 0; right: 0; top: 0; bottom: 0; opacity: 0; pointer-events: none; }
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
    let dead = false, brush = null, bare = false;

    styled();

    // めくれる紙を描く道具。使えない端末では null
    function brushed() {
      if (calm || bare) return null;
      if (brush && !brush.ok()) { brush.free(); brush = null; }
      if (!brush) {
        brush = easel();
        if (brush) root.appendChild(brush.node); else bare = true;
      }
      return brush;
    }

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

    // 画面に置いた絵が、写せるようになるまで待つ
    function shown(nodes) {
      const wait = [];
      nodes.forEach(n => n.querySelectorAll("img").forEach(i => {
        if (!i.complete) wait.push(new Promise(done => ["load", "error"].forEach(e => i.addEventListener(e, done, { once: true }))));
      }));
      return wait.length ? Promise.race([Promise.all(wait), new Promise(done => later(done, 1500))]) : null;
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
      return el("div", { class: "n-face " + (bright ? "n-akarui" : "n-kurai") + (cls || "") }, kids, el("i", { class: "n-nodo" }));
    }

    function words(lines, cls) {
      return el("div", { class: "n-bun" }, lines.map(t => el("p", { class: cls }, phrase(t))));
    }

    function front(k, bright) { return face([pic(art[k][bright ? 1 : 0]), words([book.leaves[k].front])], bright); }
    function behind(k, bright) { return face([words([book.leaves[k].back])], bright); }

    function cover(after) {
      const i = after ? 1 : 0;
      return el("div", { class: "n-face n-cover n-" + art.color[i] },
        el("i", { class: "n-se" }), el("span", { class: "n-dai" }, after ? book.titleAfter : book.titleBefore), pic(art.cover[i]), el("i", { class: "n-waku" }));
    }

    // 表紙の内側
    function lining(after) { return el("div", { class: "n-sheet" }, face([], after, " n-mikaeshi")); }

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
        let timer = later(() => run(false), 800);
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

    // 読む順のページ。back は紙の裏で、めくると左のページになる
    // after: 明るい話か　first: 解けてすぐの1回目か
    function pagesOf(after, first) {
      const list = first ? [] : [{ cover: true, pics: [art.cover[after ? 1 : 0]], make: () => cover(after) }];
      (after ? book.answer : book.start).forEach((k, i) => {
        if (first) {
          list.push({
            pics: art[k].slice(0, 2), then: shine(k, i),
            make: () => [front(k, false), el("div", { class: "n-hikari n-wa" }), el("div", { class: "n-hikari" }, front(k, true))]
          });
        } else list.push({ pics: [art[k][after ? 1 : 0]], make: () => front(k, after) });
        list.push({ back: true, pics: [], make: () => behind(k, after) });
      });
      if (after) list.push({ pics: [art.last], make: () => lastPage(first), then: first ? appear : null });
      return list;
    }

    function half(left) {
      const under = [0, 1, 2].map(() => el("div", { class: "n-shita" }));     // 表紙、奥の紙、手前の紙
      const slot = el("div", { class: "n-oku" }), kage = el("div", { class: "n-kage" });
      return { left: left, under: under, slot: slot, kage: kage, node: el("div", { class: "n-half " + (left ? "n-hidari" : "n-migi") }, under, slot, kage) };
    }

    // o.after: 明るい話か　o.first: 解けてすぐの1回目か　o.label: 読み終えたときのボタン　o.done: 読み終えたあと　o.stay: 紙を押しても終わらない
    function read(pages, o) {
      const L = half(true), R = half(false), white = o.after && !o.first;
      const stack = el("div", { class: "n-stack n-" + art.color[white ? 1 : 0] + (white ? " n-shiro" : "") }, L.node, R.node);
      const go = btn("めくる", () => press(true));
      const leaves = pages.filter(p => !p.back).length;
      let at = 0, busy = true, rest = null, ended = false, since = 0;
      let W = 0, H = 0, ox = 0, oy = 0;       // 絵本の大きさと、置いてある所
      let next = null, hand = null, slid = false, strokes = 0;
      let rate = 1, gone = 0, far = 0, more = false;     // ひとりでに動いている間の、速さ、時間、進み具合、続けてめくるか

      function sheet(i) { const p = pages[i]; return p.node || (p.node = el("div", { class: "n-sheet" }, p.make())); }
      function top(n) { const f = n.querySelectorAll(".n-face"); return f[f.length - 1]; }   // いま見えている面

      // 何枚めくったところか
      function turned(i) { return pages.slice(0, i + 1).filter(p => !p.back).length - (pages[i].back ? 0 : 1); }

      // 下に重なった紙。左へめくった分だけ、右が減って左が増える
      function pile(h, n, on) {
        const k = Math.max(0, Math.min(n, 2)), d = h.left ? -4 : 4;
        [k + 1, 2, 1].forEach((step, i) => {
          h.under[i].style.transform = "translate(" + d * step + "px," + 4 * step + "px)";
          h.under[i].style.opacity = on && (!i || k >= step) ? 1 : 0;
        });
      }
      function pileR(n) { pile(R, leaves - n - 1, true); }
      function pileL(n) { const hard = pages[0].cover ? 1 : 0; pile(L, n - hard - 1, n >= hard); }

      // 絵本の大きさと場所。画素の切れ目にそろえて、文字がにじまないようにする
      function measure() {
        const s = stack.style;
        s.width = s.height = s.marginTop = s.alignSelf = "";
        const a = stack.getBoundingClientRect(), b = holder.getBoundingClientRect(), c = root.getBoundingClientRect();
        W = Math.floor(a.width); H = Math.floor(a.height); ox = Math.round(a.left - c.left); oy = Math.round(a.top - c.top);
        s.width = W + "px"; s.height = H + "px"; s.alignSelf = "flex-start"; s.marginTop = oy - (b.top - c.top) + "px";
      }

      // c: 見ている所（0: 右のページ　1: 左のページ）
      function place(c) {
        const v = view(W, H, c);
        lay(L.node, v, v.left, true);
        lay(R.node, v, v.right, false);
        L.kage.style.opacity = (.34 * (1 - c)).toFixed(3);
        R.kage.style.opacity = (.34 * c).toFixed(3);
        return v;
      }

      // 次にめくる紙の裏と、その下のページを、先に置いておく
      function prepare() {
        const p = pages[at];
        if (p.back || at + 1 >= pages.length) return;
        next = p.cover ? { back: lining(white), below: sheet(at + 1) } : { back: sheet(at + 1), below: pages[at + 2] ? sheet(at + 2) : lining(white) };
        next.back.style.visibility = "hidden";
        L.slot.appendChild(next.back);
        R.slot.insertBefore(next.below, R.slot.firstChild);
      }

      function named(i) { go.textContent = i + 1 >= pages.length ? o.label : pages[i].back ? "つぎへ" : "めくる"; }

      function land() {
        const p = pages[at];
        busy = false;
        since = Date.now();
        stack.classList.remove("n-ugoki");
        L.node.setAttribute("aria-hidden", String(!p.back));
        R.node.setAttribute("aria-hidden", String(!!p.back));
        if (o.first && turned(at) >= leaves - 2) {
          R.node.classList.add("n-shiro");
          stack.classList.remove("n-" + art.color[0]);
          stack.classList.add("n-" + art.color[1]);
        }
        prepare();
        if (p.then) rest = p.then(p.node, () => { rest = null; since = Date.now(); });
        // 次の絵を、先に読みこんでおく
        pages.slice(at + 1, at + 4).forEach(q => q.pics.forEach(load));
        if (more && !rest && at + 1 < pages.length) start(null);
        more = false;
      }

      /* 紙を1枚めくる。t は、めくれた割合 */
      function leaf(grip) {
        const p = pages[at], n = turned(at), old = p.node, cover = !!p.cover, mine = ++strokes;
        const back = next.back, below = next.below;
        const shape = cover ? { soft: 0, lead: 0, thick: 5 } : { soft: .5, lead: grip, thick: 1 };
        const gaze = t => (cover ? 0 : smooth((t - .22) / .54));      // めくれるのに合わせて、左のページへ目をうつす
        const look = t => view(W, H, gaze(t));
        const beside = cover ? null : L.slot.firstChild;              // いま左にあるページ
        let drawn = 0, gl = brushed(), rigid = null;
        if (gl) {
          L.node.style.transform = "none";
          try { gl.load([top(old), top(back), top(below), beside && top(beside)]); } catch (e) { gl = null; }
        }
        if (!gl) {
          // 紙をしならせられない端末では、板のように回す
          rigid = [half(false), half(true)];
          rigid.forEach((h, i) => {
            const copy = (i ? back : old).cloneNode(true);
            copy.style.visibility = "";
            h.slot.appendChild(copy);
            h.under.forEach(u => u.remove());
            stack.appendChild(h.node);
          });
        }
        pileR(n + 1);
        const ends = [rim(look(0), 0, shape, .5), rim(look(1), 1, shape, .5)];

        return {
          span: cover ? 1250 : 1120,
          pace: p => 1 - Math.pow(1 - p, cover ? 1.4 : 1.5),
          move: t => {
            const v = place(gaze(t));
            if (gl) gl.draw(v, t, shape, ox, oy);
            else {
              const a = v.right + (v.left - v.right) * smooth(t), over = Math.cos(a) * v.far < (v.ax - v.spine) * Math.sin(a);
              lay(rigid[0].node, v, a, false);
              lay(rigid[1].node, v, a, true);
              rigid[0].node.style.visibility = over ? "hidden" : "";
              rigid[1].node.style.visibility = over ? "" : "hidden";
              rigid[0].kage.style.opacity = rigid[1].kage.style.opacity = (.5 * Math.sin(Math.min(a, PI))).toFixed(3);
            }
            if (++drawn === (gl ? 3 : 1)) old.style.visibility = "hidden";
          },
          // 指が dx だけ動いたとき、紙のはしも同じだけ動くように、めくれる割合を決める
          reach: (dx, q) => {
            const to = ends[0] + dx * (ends[0] - ends[1]) / (W * .92);
            let a = 0, b = 1;
            for (let i = 0; i < 14; i++) { const m = (a + b) / 2; if (rim(look(m), m, shape, q) > to) a = m; else b = m; }
            return (a + b) / 2;
          },
          end: ok => {
            if (ok) {
              Array.from(L.slot.children).forEach(x => { if (x !== back) x.remove(); });
              back.style.visibility = "";
              L.node.style.visibility = "";
              old.remove();
              pileL(n + 1);
            } else pileR(n);
            old.style.visibility = "";
            if (rigid) rigid.forEach(h => h.node.remove());
            // 下のページが出そろってから、描いた紙を消す
            if (gl) requestAnimationFrame(() => requestAnimationFrame(() => { if (!dead && mine === strokes) gl.wipe(); }));
          }
        };
      }

      /* 左のページから、右のページへ目をうつす */
      function glance() {
        return {
          span: 620,
          pace: smooth,
          move: t => place(1 - t),
          reach: dx => clamp(-dx / (W * .92)),
          end: () => {}
        };
      }

      // ひとりでに動く。from から to まで、ms かける。pace: 時間の割合から、進む割合を決める
      function glide(m, from, to, ms, pace, then) {
        let last = 0;
        gone = far = 0;
        rate = 1;
        (function tick(now) {
          if (dead) return;
          if (now) { gone += (last ? Math.min(now - last, 40) : 8) * rate; last = now; }
          far = calm ? 1 : Math.min(gone / ms, 1);
          m.move(from + (to - from) * pace(far));
          if (far < 1) requestAnimationFrame(tick); else then();
        })(0);
      }

      // 指についていく。離したら、最後までめくるか、元にもどす
      function pull(m, h) {
        let t = 0, last = 0;
        (function tick(now) {
          if (dead) return;
          const gap = last ? Math.max(0, Math.min(now - last, 40)) : 8;     // はじめの1こまは、時刻が前後することがある
          last = now;
          t += (m.reach(h.dx, h.q) - t) * (1 - Math.exp(-gap / 24));
          m.move(t);
          if (!h.up) { requestAnimationFrame(tick); return; }
          const ok = h.v < -.25 || (t > .4 && h.v < .2), left = ok ? 1 - t : t;
          const ms = (ok ? 300 : 240) + left * (ok ? m.span * .62 : 420);
          const push = Math.abs(m.reach(h.dx + h.v * 16, h.q) - m.reach(h.dx, h.q)) / 16 * ms / Math.max(left, .05);
          if (ok) named(at + 1);
          // 離したときの速さのまま、続きを動く
          const v = (h.v < 0) === ok ? Math.min(push, 2.4) : 0;
          glide(m, t, ok ? 1 : 0, ms, p => smooth(p) + v * p * (1 - p) * (1 - p), () => settle(m, ok));
        })(performance.now());
      }

      function settle(m, ok) {
        m.end(ok);
        if (ok) at += 1;
        measure();
        place(pages[at].back ? 1 : 0);
        if (ok) { land(); return; }
        stack.classList.remove("n-ugoki");
        busy = false;
      }

      // h: 指で引いたとき。ボタンや紙を押したときは null
      async function start(h) {
        busy = true;
        gone = far = 0;
        more = false;
        const p = pages[at], need = pages[at + 1].pics.concat(!p.back && pages[at + 2] ? pages[at + 2].pics : []);
        if (need.length) await ready(need);
        if (!p.back) await shown([p.node, next.back, next.below]);
        if (dead) return;
        measure();
        stack.classList.add("n-ugoki");
        const m = p.back ? glance() : leaf(h ? Math.max(-1, Math.min((h.q - .4) / .35, 1)) * .16 : .15);
        if (h) { pull(m, h); return; }
        named(at + 1);
        glide(m, 0, 1, m.span, m.pace, () => settle(m, true));
      }

      function press(byButton) {
        if (ended) return;
        // 動いている間に押すと、早く進む。終わりぎわなら、続けて次をめくる
        if (busy) { if (gone > 260) { rate = 2.2; more = more || far > .5; } return; }
        if (rest) { const f = rest; rest = null; f(); return; }
        if (at + 1 < pages.length) start(null);
        else if ((byButton || !o.stay) && Date.now() - since > HOLD) { ended = true; o.done(); }
      }

      // 2本の指で広げて見ている間は、引くと紙ではなく画面が動くようにする
      const eye = window.visualViewport;
      function zoomed() { return !!eye && eye.scale > 1.05; }
      if (eye) eye.addEventListener("resize", function look() {
        if (dead || !stack.isConnected) eye.removeEventListener("resize", look);
        else holder.style.touchAction = zoomed() ? "auto" : "";
      });

      const holder = el("div", { class: "n-book", on: { click: () => { if (slid) slid = false; else press(false); } } }, stack);
      holder.addEventListener("pointerdown", e => {
        slid = false;
        if (!e.isPrimary || e.button || zoomed() || (hand && hand.on)) return;
        const b = stack.getBoundingClientRect();
        hand = { id: e.pointerId, x: e.clientX, y: e.clientY, q: clamp((e.clientY - b.top) / b.height), dx: 0, v: 0, on: false, up: false, log: [] };
      });
      holder.addEventListener("pointermove", e => {
        const h = hand;
        if (!h || e.pointerId !== h.id || h.up) return;
        const dx = e.clientX - h.x;
        if (!h.on) {
          if (Math.abs(dx) < 8 || Math.abs(dx) < Math.abs(e.clientY - h.y) * 1.2) return;
          slid = true;
          h.on = true;
          if (dx > 0 || busy || ended || rest || at + 1 >= pages.length) { h.late = dx < 0 && !busy; return; }
          h.x = e.clientX;
          try { holder.setPointerCapture(h.id); } catch (x) { /* なくても動く */ }
          h.pulls = true;
          start(h);
          return;
        }
        h.dx = Math.min(0, dx);
        h.log.push([e.timeStamp, h.dx]);
        if (h.log.length > 6) h.log.shift();
      });
      const leave = e => {
        const h = hand;
        if (!h || e.pointerId !== h.id) return;
        const a = h.log[0], b = h.log[h.log.length - 1];
        if (a && b[0] > a[0] && e.timeStamp - b[0] < 90) h.v = (b[1] - a[1]) / (b[0] - a[0]);
        h.up = true;
        hand = null;
        if (h.late && h.dx < -40) press(false);      // 紙を動かせない所では、押したのと同じ
      };
      holder.addEventListener("pointerup", leave);
      holder.addEventListener("pointercancel", leave);

      window.addEventListener("resize", function fit() {
        if (dead || !stack.isConnected) window.removeEventListener("resize", fit);
        else if (!busy) { measure(); place(pages[at].back ? 1 : 0); }
      });

      R.slot.appendChild(sheet(0));
      if (pages[0].cover) L.node.style.visibility = "hidden"; else L.slot.appendChild(lining(white));
      if (o.first) L.node.classList.add("n-shiro");
      pileL(turned(0));
      pileR(turned(0));
      named(0);
      put(el("div", { class: "n-yomu" }, holder, el("div", { class: "foot" }, go)));
      brushed();
      measure();
      place(0);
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
        const tab = el("span", { class: "n-tab" }), light = el("i", { class: "n-teri" });
        const n = el("button", { type: "button", class: "n-card", "data-k": k, on: { click: () => (picking ? give() : flip()) } }, paper, tab, light);

        function fill() {
          paper.textContent = "";
          if (!turned) paper.appendChild(pic(art[k][0]));
          paper.appendChild(el("span", { class: "n-tx" }, phrase(book.leaves[k][turned ? "back" : "front"])));
          tab.textContent = turned ? "表を見る" : "裏を見る";
          n.classList.toggle("n-sode", turned);
        }

        // 紙を裏返す。下のはしが手前に持ち上がり、上へ回って、裏が出る
        function flip() {
          if (moving) return;
          if (calm) { turned = !turned; fill(); return; }
          let from = 0, over = false;
          moving = true;
          n.classList.add("n-mekuri");
          requestAnimationFrame(function tick(now) {
            if (dead) return;
            from = from || now - 12;
            const p = Math.min((now - from) / 440, 1), a = PI * smooth(Math.pow(p, .86)), up = Math.sin(a);
            if (!over && a > PI / 2) { over = true; turned = !turned; fill(); }
            n.style.transform = "perspective(1000px) translateZ(" + (14 * up).toFixed(2) + "px) rotateX(" + ((over ? a - PI : a) * 180 / PI).toFixed(2) + "deg)";
            // 上を向いた面は明るく、下を向いた面は暗く
            light.style.background = over ? "#080C1C" : "#FFFFFF";
            light.style.opacity = (up * (over ? .6 : .26)).toFixed(3);
            if (p < 1) { requestAnimationFrame(tick); return; }
            n.style.transform = light.style.opacity = "";
            n.classList.remove("n-mekuri");
            moving = false;
          });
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
          later(() => read(pagesOf(true, true), { after: true, first: true, label: "つぎへ", done: wake }), 1300);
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
      read(pagesOf(true, false), { after: true, label: host.label, done: () => host.back(), stay: true });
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
        if (brush) brush.free();
        box.classList.remove("n-game");
      }
    };
  }

  window.registerSide({ day: 19, play: play, judge: judge, books: BOOKS });
})();
