/* 街のしくみ */
(function () {
  "use strict";

  const C = window.CONFIG;
  const W = C.words;
  const KEY = "botasuke-no-hako";

  // この画面で扱える、特別なしかけの名前。その日のデータの needs と照らし合わせる
  const KNOWS = ["ocha", "kutsushita"];

  /* ---------- 言葉 ---------- */

  // 空白、ひらがなとカタカナ、全角と半角の違いをそろえる
  function norm(s) {
    return String(s === null || s === undefined ? "" : s)
      .normalize("NFKC")
      .replace(/[\s​﻿]+/g, "")
      .toLowerCase()
      .replace(/[ァ-ヶ]/g, c => String.fromCharCode(c.charCodeAt(0) - 96));
  }

  // 合図の言葉を、そのままの形では置かないための計算
  function digest(s) {
    let a = 0xdeadbeef, b = 0x41c6ce57;
    for (let i = 0; i < s.length; i++) {
      const c = s.charCodeAt(i);
      a = Math.imul(a ^ c, 2654435761);
      b = Math.imul(b ^ c, 1597334677);
    }
    a = Math.imul(a ^ (a >>> 16), 2246822507) ^ Math.imul(b ^ (b >>> 13), 3266489909);
    b = Math.imul(b ^ (b >>> 16), 2246822507) ^ Math.imul(a ^ (a >>> 13), 3266489909);
    return (b >>> 0).toString(36) + (a >>> 0).toString(36);
  }

  function same(a, b) {
    return a.length === b.length && a.every((x, i) => x === b[i]);
  }

  /* ---------- 判定 ---------- */

  // 選んだ順番を、先頭から1手ずつ見る。合わない手が出たら、そこで話が止まる
  function judge(h, order) {
    const lines = [];
    for (let i = 0; i < order.length; i++) {
      const head = order.slice(0, i + 1);
      const hit = h.answers.find(a => same(a.order.slice(0, i + 1), head));
      if (!hit) {
        const miss = h.fails.find(f => same(f.when, head));
        lines.push({ item: order[i], text: miss ? miss.text : W.nothing });
        return { ok: false, lines: lines, written: !!miss };
      }
      lines.push({ item: order[i], text: hit.steps[i] });
    }
    return { ok: true, lines: lines, written: true };
  }

  // 何度かつまずいたときに、先に枠へ入れておく品物
  function helpFor(h, count) {
    const order = h.answers[0].order;
    if (count >= 5 && h.slots >= 3) return order.slice(0, 2);
    if (count >= 3) return order.slice(0, 1);
    return [];
  }

  // 品物の絵。人の名前のIDは、ファイル名に使わない
  const ALIAS = { aibou: "0", ryuse: "1" };
  function itemImage(id) {
    return "img/i-" + (ALIAS[id] || id) + ".svg";
  }

  window.Machi = { norm: norm, judge: judge, helpFor: helpFor, itemImage: itemImage, knows: KNOWS };

  const root = document.getElementById("app");
  if (!root) return;

  /* ---------- 日時 ---------- */

  // 日本時間で書いた日時を、端末の時間帯に関係なく読む
  function jst(s) {
    const m = /^(\d{4})-(\d{1,2})-(\d{1,2})(?:[T ](\d{1,2}):(\d{2}))?/.exec(String(s || ""));
    return m ? Date.UTC(+m[1], m[2] - 1, +m[3], (+m[4] || 0) - 9, +m[5] || 0) : NaN;
  }

  const query = new URLSearchParams(location.search);
  const peek = digest(query.get("check") || "") === "1m8cbytmjtzon";
  const asked = peek && query.get("at") ? jst(query.get("at")) : NaN;
  const shift = isNaN(asked) ? 0 : asked - Date.now();

  function now() { return Date.now() + shift; }

  function isOpen(n) {
    return now() >= jst(C.open.special[n] || C.month + "-" + n + "T" + C.open.time);
  }

  // 今日は何日の箱の日か
  function today() {
    const passed = C.days.filter(n => now() >= jst(C.month + "-" + n));
    return passed.length ? passed[passed.length - 1] : C.days[0];
  }

  /* ---------- 覚えておくこと ---------- */

  const saveKey = peek ? KEY + "-peek" : KEY;
  let memory = null;       // 端末に書けないときは、開いている間だけ覚えておく
  let writable = true;

  function blank() {
    return { intro: false, opened: {}, solved: {}, tried: {}, guess: {}, memo: {}, heard: {}, cleared: {}, stars: 0, stage: {} };
  }

  function read() {
    let raw = memory, d = null;
    if (writable) {
      try { raw = localStorage.getItem(saveKey); } catch (e) { writable = false; }
    }
    try { d = JSON.parse(raw); } catch (e) { d = null; }
    if (!d || typeof d !== "object" || Array.isArray(d)) d = {};
    const base = blank();
    Object.keys(base).forEach(k => {
      if (d[k] === null || Array.isArray(d[k]) || typeof d[k] !== typeof base[k]) d[k] = base[k];
    });
    return d;
  }

  function change(fn) {
    const d = read();
    fn(d);
    memory = JSON.stringify(d);
    if (writable) {
      try { localStorage.setItem(saveKey, memory); } catch (e) { writable = false; }
    }
    save = d;
  }

  let save = read();

  /* ---------- その日の中身 ---------- */

  const data = {};
  const held = {};         // 扱えないしかけのある日。ページを読み直してから使う
  const missed = {};
  let ready = false;       // 最初の読みこみが済んだか
  let stale = false;       // ページを読み直したほうがよいか

  window.registerDay = d => {
    if (d.needs && KNOWS.indexOf(d.needs) < 0) { held[d.day] = d; stale = true; }
    else data[d.day] = d;
  };

  function fetchOnce(n) {
    return new Promise(done => {
      const s = document.createElement("script");
      const end = () => {
        clearTimeout(timer);
        s.remove();
        if (!data[n]) missed[n] = (missed[n] || 0) + 1;
        done(!!data[n]);
      };
      const timer = setTimeout(end, 8000);
      s.onload = end;
      s.onerror = end;
      s.src = "days/day" + n + ".js?t=" + Math.floor(Date.now() / 600000) + (missed[n] ? "&r=" + missed[n] : "");
      document.head.appendChild(s);
    });
  }

  async function fetchDay(n) {
    // 必ずあるはずの日は、電波が悪いときのために少しねばる
    let left = save.opened[n] || n === C.days[0] ? 3 : 1;
    while (left > 0) {
      if (data[n] || await fetchOnce(n)) return true;
      if (held[n]) return false;
      left -= 1;
      if (left) await new Promise(r => setTimeout(r, 500));
    }
    return false;
  }

  // 開いている日のうち、手元に無いものを集める。1つでも集まったら true
  async function gather() {
    const need = C.days.filter(n => isOpen(n) && !data[n]);
    const got = (await Promise.all(need.map(fetchDay))).some(Boolean);
    if (got && ready) stale = true;
    return got;
  }

  // ページを読み直す。短い間に続けては読み直さない。next は、そのあとに見せる箱の日
  function renew(next) {
    if (!stale || peek || !writable) return false;
    try {
      const last = +sessionStorage.getItem(KEY + "-at") || 0;
      if (Date.now() - last < 60000) return false;
      sessionStorage.setItem(KEY + "-at", String(Date.now()));
      if (next) sessionStorage.setItem(KEY + "-next", String(next));
    } catch (e) { return false; }
    location.reload();
    return true;
  }

  function takeNext() {
    try {
      const n = sessionStorage.getItem(KEY + "-next");
      sessionStorage.removeItem(KEY + "-next");
      return n;
    } catch (e) { return null; }
  }

  function days() {
    return C.days.filter(n => data[n] && isOpen(n)).map(n => data[n]);
  }

  /* ---------- サブクエスト ---------- */

  const sides = {};        // 読みこんだゲーム
  let running = null;      // 動いているゲーム

  window.registerSide = s => { if (s && s.day && typeof s.play === "function") sides[s.day] = s; };

  // ゲームは、遊ぶときに初めて読みこむ
  function loadSide(q) {
    return new Promise(done => {
      if (sides[q.day]) return done(true);
      const s = document.createElement("script");
      const end = () => { clearTimeout(timer); s.remove(); done(!!sides[q.day]); };
      const timer = setTimeout(end, 10000);
      s.onload = end;
      s.onerror = end;
      s.src = "days/" + q.game + ".js?t=" + Math.floor(Date.now() / 600000);
      document.head.appendChild(s);
    });
  }

  // いま遊べるサブクエスト。コードを入れた日の分だけ。1日に1つなら side、いくつもあるなら sides に書く。
  // after のあるものは、その前のものが済むまで出さない
  function quests() {
    const list = [];
    openedDays().forEach(d => (d.sides || [d.side]).forEach(q => {
      if (!q || !C.places.some(p => p.id === q.place)) return;
      if (q.after && !save.cleared[q.after]) return;
      list.push(Object.assign({}, q, { day: d.day, key: q.id || String(d.day) }));
    }));
    return list;
  }

  function over(q) { return !!save.cleared[q.key]; }

  function stopGame() {
    document.documentElement.classList.remove("playing");
    if (!running) return;
    const r = running;
    running = null;
    try { r.stop(); } catch (e) { /* 止まらなくても、次の画面へ進む */ }
  }

  function openedDays() {
    return days().filter(d => save.opened[d.day]);
  }

  // いま街で起きていること
  function active() {
    const list = [];
    openedDays().forEach(d => d.happenings.forEach(h => {
      if (save.solved[h.id]) return;
      if (h.after && !save.solved[h.after]) return;
      list.push(h);
    }));
    return list;
  }

  // 品物は、お題ごとに決めてあればそれを、無ければその日の5個を使う
  function itemsOf(h) {
    return h.items || days().find(d => d.happenings.indexOf(h) >= 0).items;
  }

  // これまでに会った相手と、その絵
  function met() {
    const list = [];
    function push(who, pic) {
      if (!who) return;
      let one = list.find(m => m.id === who.id);
      if (!one) { one = { id: who.id, name: who.name, pics: [] }; list.push(one); }
      one.pics.push(pic);
    }
    openedDays().forEach(d => {
      push(d.gift.meets, { image: d.gift.image, gift: d });
      d.happenings.forEach(h => {
        if (save.solved[h.id]) push(h.meets, { image: h.imageAfter, event: h });
      });
    });
    return list;
  }

  function placeName(id) {
    return C.places.find(p => p.id === id).name;
  }

  function status() {
    const marks = active();
    if (marks.length) return marks[0].call || W.noisy.replace("○○", placeName(marks[0].place));
    if (days().some(d => !save.opened[d.day])) return W.boxReady;
    const last = openedDays().pop();
    return last && today() <= last.day ? last.done || W.done : W.quiet;
  }

  // 場所を押したときの文。お題が解けると変わる場所がある
  function idleOf(p) {
    let text = p.idle;
    openedDays().forEach(d => d.happenings.forEach(h => {
      if (h.idle && h.idle[p.id] && save.solved[h.id]) text = h.idle[p.id];
    }));
    return text;
  }

  // その日の分が終わって、初めて地図に出たときだけ、先に見せる文のある日
  function parting() {
    return openedDays().find(d => d.close && !save.heard["d" + d.day] && d.happenings.every(h => save.solved[h.id]));
  }

  // 一度だけ見せる文を、見せ終わったと覚える
  function heard(key) {
    if (key && !save.heard[key]) change(d => { d.heard[key] = Date.now(); });
  }

  /* ---------- 画面の部品 ---------- */

  function el(tag, attrs) {
    const n = document.createElement(tag);
    Object.keys(attrs || {}).forEach(k => {
      const v = attrs[k];
      if (v === null || v === undefined || v === false) return;
      if (k === "class") n.className = v;
      else if (k === "style") Object.assign(n.style, v);
      else if (k === "on") Object.keys(v).forEach(type => n.addEventListener(type, v[type]));
      else n.setAttribute(k, v === true ? "" : v);
    });
    for (let i = 2; i < arguments.length; i++) add(n, arguments[i]);
    return n;
  }

  function add(n, kid) {
    if (kid === null || kid === undefined || kid === false) return;
    if (Array.isArray(kid)) kid.forEach(k => add(n, k));
    else n.appendChild(typeof kid === "object" ? kid : document.createTextNode(kid));
  }

  const cutter = window.Intl && Intl.Segmenter ? new Intl.Segmenter("ja", { granularity: "word" }) : null;
  if (cutter) document.documentElement.classList.add("cut");

  // ひと続きの文の中で、行を変えてもよい所にしるしを入れる
  function soft(text) {
    if (!cutter) return text;
    let last = "";
    return Array.from(cutter.segment(text), s => {
      const cut = /[ぁ-ん]$/.test(last) && !/(^[おご]|[きしちひみりぎじびれせけめえげねべ])$/.test(last) && /^[^ぁ-んー、。」？！…]/.test(s.segment);
      last = s.segment;
      return [cut ? el("wbr") : null, last];
    });
  }

  // 読点や句点までのひと続きが長くて、行を変えてよい所が1つも無いときは、まん中に近い「て」「と」などのあとに1つだけ作る
  function middle(parts, text) {
    if (typeof parts === "string" || text.length < 16 || parts.some(p => p[0])) return parts;
    let at = 0, best = -1, gap = Infinity;
    parts.forEach((p, i) => {
      at += p[1].length;
      const rest = text.length - at, next = parts[i + 1];
      if (next && /[てでとにを]$/.test(p[1]) && /^[^はもへをがにでとの、。」？！…ー]/.test(next[1]) && at >= 5 && rest >= 5 && Math.abs(at - rest) < gap) { gap = Math.abs(at - rest); best = i + 1; }
    });
    if (best > 0) parts[best][0] = el("wbr");
    return parts;
  }

  // 品物の名前は、言葉の切れ目で行を変える。5文字より長い言葉があるときは、ふつうに折り返す
  function words(text) {
    const parts = cutter ? Array.from(cutter.segment(text), s => s.segment) : [];
    if (parts.length < 2 || parts.some(p => p.length > 5)) return text;
    return el("span", { class: "words" }, parts.map((p, i) => [i ? el("wbr") : null, p]));
  }

  // 言葉の途中で行が変わらないように、読点や句点の切れ目で分けておく。\n の所では必ず行を変える
  function phrase(text) {
    return text.split("\n").map((line, i) => [
      i ? el("br") : null,
      (line.match(/[^、。]+[、。」]*/g) || []).map(x => el("span", { class: "ph" }, middle(soft(x), x)))
    ]);
  }

  function button(label, fn, cls) {
    return el("button", { type: "button", class: "btn " + (cls || ""), on: { click: fn } }, label);
  }

  function picture(src, cls, alt) {
    return el("img", { class: cls, src: src, alt: alt || "", draggable: "false" });
  }

  function itemArt(id, cls) {
    return picture(itemImage(id), cls);
  }

  // 相棒の小さな絵と、そのとなりの文
  function partner(text) {
    return text ? el("div", { class: "helper" }, itemArt("aibou", "helper-art"), el("p", {}, typeof text === "string" ? soft(text) : text)) : null;
  }

  function foot() {
    const n = el("div", { class: "foot" });
    for (let i = 0; i < arguments.length; i++) add(n, arguments[i]);
    return n;
  }

  function bar(title, label, back, more) {
    return el("header", { class: "bar" },
      el("button", { type: "button", class: "back", on: { click: back } }, label),
      title ? el("h1", {}, title) : null, more);
  }

  function preload(list) {
    list.forEach(src => { new Image().src = src; });
  }

  function intoView(n) {
    if (n.scrollIntoView) n.scrollIntoView({ block: "nearest" });
  }

  let screen = "";

  function paint(name) {
    const page = el("main", { class: "page page-" + name });
    for (let i = 1; i < arguments.length; i++) add(page, arguments[i]);
    stopGame();
    screen = name;
    closeSheet();
    root.textContent = "";
    if (peek) root.appendChild(peekLabel());
    root.appendChild(page);
    window.scrollTo(0, 0);
  }

  function peekLabel() {
    const t = new Date(now() + 9 * 3600000);
    const two = v => ("0" + v).slice(-2);
    const when = (t.getUTCMonth() + 1) + "月" + t.getUTCDate() + "日 " + two(t.getUTCHours()) + ":" + two(t.getUTCMinutes());
    const bad = query.get("at") && isNaN(asked) ? "（at の日時を読めません）" : "";
    return el("p", { class: "peek" }, "確認中 " + when + bad);
  }

  /* 下から出る紙 */
  let sheet = null;

  function closeSheet() {
    if (sheet) sheet.remove();
    sheet = null;
    document.documentElement.classList.remove("still");
  }

  // done があるときは、「とじる」を押すまで閉じない
  function openSheet(title, body, done) {
    const shut = () => { closeSheet(); if (done) done(); };
    closeSheet();
    sheet = el("div", { class: "veil", on: { click: e => { if (e.target === sheet && !done) shut(); } } },
      el("div", { class: "sheet", role: "dialog", "aria-label": title },
        el("h2", {}, title),
        body,
        el("div", { class: "sheet-foot" }, button("とじる", shut, "btn-plain"))));
    document.body.appendChild(sheet);
    document.documentElement.classList.add("still");
  }

  /* ---------- 画面の出入り ---------- */

  // 端末の「戻る」を使っても、地図に戻れるようにする
  let deep = !!(history.state && history.state.deep);

  function deeper(show) {
    if (!deep) {
      try { history.pushState({ deep: true }, ""); deep = true; } catch (e) { deep = false; }
    }
    show();
  }

  function home() {
    if (deep) history.back();
    else toMap();
  }

  window.addEventListener("popstate", e => {
    deep = !!(e.state && e.state.deep);
    if (screen !== "intro") toMap();
  });

  // 地図に戻る。その間に新しい日が開いていないかも見ておく
  async function toMap() {
    if (renew()) return;
    let key = showMap();
    const got = await gather();
    if (screen === "map") {
      if (renew()) return;
      if (got) key = showMap();
    }
    heard(key);
  }

  /* ---------- はじめの場面 ---------- */

  function showIntro(i) {
    const s = C.intro[i];
    const next = () => {
      if (i + 1 < C.intro.length) return showIntro(i + 1);
      change(d => { d.intro = true; });
      deeper(showBox);
    };
    paint("intro",
      picture(s.image, "art"),
      el("p", { class: "tale" }, phrase(s.text)),
      foot(button("つぎへ", next)));
  }

  /* ---------- 地図 ---------- */

  function showMap() {
    const marks = active();
    const first = parting();
    const words = el("span", {}, phrase(first ? first.close : status()));
    const say = first
      ? el("button", { type: "button", class: "say say-more", on: { click: () => tell(null) } }, words)
      : el("p", { class: "say", role: "status" }, words);
    let chosen = null;

    function at(box) {
      return {
        left: box[0] / C.map.w * 100 + "%", top: box[1] / C.map.h * 100 + "%",
        width: box[2] / C.map.w * 100 + "%", height: box[3] / C.map.h * 100 + "%"
      };
    }

    function tell(spot, text) {
      if (chosen) chosen.classList.remove("spot-chosen");
      chosen = chosen === spot ? null : spot;
      if (chosen) chosen.classList.add("spot-chosen");
      say.classList.remove("say-more");
      words.textContent = "";
      add(words, phrase(chosen ? text : status()));
    }

    const games = quests();
    const extra = [];
    const places = C.places.map(p => {
      const h = marks.find(m => m.place === p.id);
      const here = games.filter(x => x.place === p.id);
      // 同じ日のものは、ひとまとまり（絵本の1冊目と2冊目など）
      const groups = [];
      here.forEach(x => { const g = groups.find(g => g[0].day === x.day); if (g) g.push(x); else groups.push([x]); });
      const reps = groups.map(g => g.find(x => !over(x)) || g[g.length - 1]);
      if (reps.length > 1) {
        // 絵本、本編、ゲームのどれにするか、押したときに選ぶ
        const ask = reps.some(x => !over(x));
        const pick = () => choose(p, h, reps);
        if (h && ask) extra.push(el("button", {
          type: "button", class: "spot spot-ask", style: at([p.box[0], p.box[1], 56, 56]), "aria-label": p.name + " ？",
          on: { click: pick }
        }, el("span", { class: "hatena" }, "？")));
        return el("button", { type: "button", class: "spot", style: at(p.box), on: { click: pick } },
          h ? el("span", { class: "bang" }, "！") : ask ? el("span", { class: "hatena" }, "？") : null, el("span", { class: "tag" }, p.name));
      }
      const q = here.find(x => !over(x)) || here[here.length - 1];
      const ask = q && !over(q);
      // お題と同じ場所のときは、「？」だけを別のボタンにする
      if (h && ask) extra.push(el("button", {
        type: "button", class: "spot spot-ask", style: at([p.box[0], p.box[1], 56, 56]), "aria-label": p.name + " ？",
        on: { click: () => deeper(() => showSide(q)) }
      }, el("span", { class: "hatena" }, "？")));
      return el("button", {
        type: "button", class: "spot", style: at(p.box),
        on: { click: e => (h ? deeper(() => showEvent(h)) : q ? deeper(() => showSide(q)) : tell(e.currentTarget, idleOf(p))) }
      }, h ? el("span", { class: "bang" }, "！") : ask ? el("span", { class: "hatena" }, "？") : null, el("span", { class: "tag" }, p.name));
    });

    const doors = { box: showBox, note: () => showNote("met"), board: showBoard };
    const gates = C.gates.map(g => el("button", {
      type: "button", class: "spot spot-gate", style: at(g.box),
      on: { click: () => deeper(doors[g.id]) }
    }, el("span", { class: "tag" }, g.name)));

    paint("map",
      el("div", { class: "say-wrap" }, say),
      el("div", { class: "sky" }),
      el("div", { class: "map" },
        el("img", { class: "map-art", src: "img/map.svg", alt: "", width: C.map.w, height: C.map.h, draggable: "false" }),
        places, extra, gates));

    marks.forEach(h => preload([h.imageBefore, h.imageAfter]));
    games.forEach(q => preload([over(q) && q.past ? q.past.scene : q.image]));
    seen = view();
    return first && "d" + first.day;
  }

  // ひとつの場所で、どれを遊ぶかを選ぶ。本編のお題と、日ごとのサブクエスト
  function choose(p, h, reps) {
    const go = f => { closeSheet(); deeper(f); };
    const list = [];
    if (h) list.push(tile({
      image: h.imageBefore, mark: el("span", { class: "bang" }, "！"), name: W.pickMain || "さわがしい", go: W.pickMainGo || "見に行く",
      play: () => go(() => showEvent(h))
    }));
    reps.forEach(q => {
      const done = over(q), book = !!q.past;
      list.push(tile({
        image: done && book ? q.past.image : q.image,
        mark: done ? null : el("span", { class: "hatena" }, "？"),
        name: q.pick ? q.pick.name : book ? (W.pickBook || "絵本") : p.name,
        go: q.pick ? q.pick.go : book ? (done ? "読み返す" : "ひらく") : "遊ぶ",
        play: () => go(() => showSide(q))
      }));
    });
    openSheet(p.name, el("div", { class: "memory-list which" }, list));
  }

  // 地図の見え方を表すしるし。変わっていなければ描き直さない
  let seen = "";
  function view() {
    return status() + active().map(h => h.id).join() + "|" + quests().map(q => q.key + (over(q) ? "+" : "")).join();
  }

  /* ---------- 木箱 ---------- */

  async function tryWord(word) {
    await gather();
    const w = norm(word);
    const all = days().concat(C.days.filter(n => held[n]).map(n => held[n]));
    const hit = all.find(d => d.code && [d.code.main].concat(d.code.also || []).some(c => norm(c) === w));
    if (hit) {
      change(d => { if (!d.opened[hit.day]) d.opened[hit.day] = Date.now(); });
      return { day: hit };
    }
    const t = today();
    return { text: all.some(d => d.day === t) ? W.boxWrong : W.boxAsleep };
  }

  function showBox() {
    const msg = el("p", { class: "box-msg", role: "status" });
    const input = el("input", {
      type: "text", class: "word", id: "word", name: "word", maxlength: "30",
      autocomplete: "off", autocapitalize: "off", autocorrect: "off", spellcheck: "false", enterkeyhint: "done"
    });
    let busy = false;

    async function submit(e) {
      e.preventDefault();
      if (busy) return;
      if (!norm(input.value)) { input.focus(); return; }
      busy = true;
      const slow = setTimeout(() => { msg.textContent = "……"; }, 400);
      const r = await tryWord(input.value);
      clearTimeout(slow);
      busy = false;
      if (screen !== "box") return;
      input.blur();
      if (r.day) {
        if (!renew(r.day.day)) showGift(r.day, true);
      } else {
        msg.textContent = r.text;
        intoView(msg);
      }
    }

    // 言葉のいらない日は、開く時刻が来ると引き出しが光り、押すだけで開く
    const loose = n => days().find(x => x.day === n && !x.code && !save.opened[n]);

    function unseal(d) {
      change(s => { if (!s.opened[d.day]) s.opened[d.day] = Date.now(); });
      if (!renew(d.day)) showGift(d, true);
    }

    function cell(n) {
      const d = openedDays().find(x => x.day === n), f = !d && loose(n);
      return d
        ? el("button", { type: "button", class: "cell cell-open", "aria-label": n + "日 " + d.gift.name, on: { click: () => showGift(d, false, showBox) } },
            picture(d.gift.image, "cell-art"))
        : f ? el("button", { type: "button", class: "cell cell-glow", on: { click: () => unseal(f) } }, String(n))
          : el("button", { type: "button", class: "cell", on: { click: () => input.focus() } }, String(n));
    }

    const cells = C.days.map(cell);

    paint("box",
      bar("木箱", "地図へ", home),
      el("div", { class: "hako" }, cells),
      el("form", { class: "ask", on: { submit: submit } },
        el("label", { for: "word" }, W.boxAsk),
        el("div", { class: "ask-row" }, input, el("button", { type: "submit", class: "btn" }, "開ける")),
        msg));

    // 開く時刻を過ぎたのにまだ読みこんでいない日があれば、読みこんでから光らせる
    gather().then(() => {
      if (screen !== "box") return;
      cells.forEach((c, i) => {
        if (c.classList.contains("cell-open") || c.classList.contains("cell-glow") || !loose(C.days[i])) return;
        cells[i] = cell(C.days[i]);
        c.replaceWith(cells[i]);
      });
    });
  }

  // 文を1つずつ足していく
  function teller(list, lines, onAdd) {
    let i = 0;
    return {
      more: () => i < lines.length,
      next: () => {
        const n = onAdd(lines[i]);
        i += 1;
        list.appendChild(n);
        return n;
      }
    };
  }

  // かぎかっこでくくった文は、紙に書いたメモとして見せる
  function isMemo(line) { return /^「[^」]*」$/.test(line); }

  function letter(line, plain) {
    return el("p", { class: isMemo(line) ? "memo-line" : plain }, phrase(line));
  }

  // 解いたあとの、相棒のひとこと。書いたメモのときは、紙で見せる
  function beside(h) {
    if (!h.beside) return null;
    return isMemo(h.beside) ? el("div", { class: "letter scrap" }, letter(h.beside)) : partner(phrase(h.beside));
  }

  function showGift(d, fresh, back) {
    const lines = d.gift.text;
    if (!fresh) {
      return paint("gift",
        picture(d.gift.image, "gift-art", d.gift.name),
        el("h1", { class: "gift-name" }, d.gift.name),
        el("div", { class: "letter" }, lines.map(x => letter(x, ""))),
        foot(button("もどる", back)));
    }

    const text = el("div", { class: "letter letter-one", role: "status" });
    const bottom = foot();

    function show(i) {
      text.textContent = "";
      bottom.textContent = "";
      add(text, letter(lines[i], "tale"));
      add(bottom, i + 1 < lines.length ? button("つぎへ", () => show(i + 1)) : button("街へ出る", home));
    }

    paint("gift", picture(d.gift.image, "art"), text, bottom);
    show(0);
  }

  /* ---------- ハプニング ---------- */

  // お題の紙。昔の出来事のお題には、上に小さく「思い出」と書く
  function lead(h) {
    return el("p", { class: "lead" }, h.memory ? el("span", { class: "lead-tag" }, "思い出") : null, phrase(h.text));
  }

  // 遊び方。初めてのときは自分から開き、そのあとはいつでも見られる
  function showRules(h, done) {
    const mini = t => el("span", { class: "mini" }, t);
    const marks = [
      el("span", { class: "bang" }, "！"),
      el("span", { class: "plate" }, itemArt(itemsOf(h)[0].id)),
      [mini("一"), el("span", { class: "then" }), mini("二")],
      el("span", { class: "mini-go" })
    ];
    openSheet(W.rule, el("ol", { class: "rules" }, W.rules.map((t, i) => el("li", {},
      el("span", { class: "rule-mark", "aria-hidden": "true" }, marks[i]), el("p", {}, phrase(t))))), done);
  }

  function showEvent(h, back) {
    const again = typeof back === "function";
    const misses = [];       // もう一度遊ぶときに、うまくいかなかった並べ方
    const items = itemsOf(h);
    const work = el("div", { class: "work" });
    const bottom = foot();
    let slots = [];
    let sync = null;

    function begin() {
      const count = again ? misses.length : (save.tried[h.id] || []).length;
      const help = helpFor(h, count);
      slots = [];
      for (let i = 0; i < h.slots; i++) slots.push(help[i] || null);
      lay(help.length ? W.helper : again || count || save.heard[h.id] ? null : h.guide);
    }

    function put(id) {
      const used = slots.indexOf(id);
      const free = slots.indexOf(null);
      if (used >= 0) slots[used] = null;
      else if (free >= 0) slots[free] = id;
      sync();
    }

    // 品物と枠をならべる。note は、品物の上に出す相棒からの一言
    function lay(note) {
      const cards = items.map(it => el("button", { type: "button", class: "item", on: { click: () => put(it.id) } },
        el("span", { class: "plate" }, itemArt(it.id)), el("span", { class: "item-name" }, words(it.name))));
      const frames = slots.map((id, i) => el("button", {
        type: "button", class: "slot", on: { click: () => { slots[i] = null; sync(); } }
      }));
      const go = button("やってみる", play, "btn-go");

      work.textContent = "";
      work.parentNode.classList.toggle("noted", !!note);
      add(work, [partner(note), el("div", { class: "items" }, cards)]);
      bottom.textContent = "";
      add(bottom, [
        el("div", { class: "slots" }, frames.map((f, i) => (i ? [el("span", { class: "then", "aria-hidden": "true" }), f] : f))),
        go
      ]);

      sync = () => {
        cards.forEach((c, i) => {
          const used = slots.indexOf(items[i].id) >= 0;
          c.classList.toggle("item-used", used);
          c.setAttribute("aria-pressed", String(used));
        });
        frames.forEach((f, i) => {
          const it = items.find(x => x.id === slots[i]);
          const mark = it ? it.id : "";
          if (f.getAttribute("data-in") === mark) return;
          f.setAttribute("data-in", mark);
          f.setAttribute("aria-label", (i + 1) + "番目 " + (it ? it.name : "空き"));
          f.classList.toggle("slot-full", !!it);
          f.disabled = !it;
          f.textContent = "";
          add(f, it ? itemArt(it.id) : "一二三四五"[i]);
        });
        go.disabled = slots.indexOf(null) >= 0;
      };
      sync();
    }

    function play() {
      const order = slots.slice();
      const r = judge(h, order);
      if (h.guide && !again) heard(h.id);
      const list = el("div", { class: "story" });
      const t = teller(list, r.lines, line => el("div", { class: "line" },
        el("span", { class: "plate" }, itemArt(line.item)), el("p", {}, soft(line.text))));

      function step() {
        const n = t.next();
        bottom.textContent = "";
        if (t.more()) add(bottom, button("つぎへ", step));
        else if (r.ok) add(bottom, button("つぎへ", () => finish(order)));
        else {
          const key = order.join(",");
          if (again) { if (misses.indexOf(key) < 0) misses.push(key); }
          else change(d => {
            const tried = Array.isArray(d.tried[h.id]) ? d.tried[h.id] : [];
            if (tried.indexOf(key) < 0) tried.push(key);
            d.tried[h.id] = tried;
          });
          add(bottom, button("もう一度考える", () => { begin(); window.scrollTo(0, 0); }));
        }
        intoView(n);
      }

      work.textContent = "";
      work.appendChild(list);
      step();
    }

    function finish(order) {
      if (again) {
        return paint("ending",
          picture(h.imageAfter, "scene", h.meets ? h.meets.name : ""),
          el("p", { class: "lead" }, phrase(h.ending)),
          beside(h),
          foot(button("もどる", back)));
      }
      const known = h.meets && met().some(m => m.id === h.meets.id);
      change(d => { d.solved[h.id] = { order: order, at: Date.now() }; });
      paint("ending",
        picture(h.imageAfter, "scene", h.meets ? h.meets.name : ""),
        el("p", { class: "lead" }, phrase(h.ending)),
        beside(h),
        el("p", { class: "aside" }, h.meets && !known ? W.newPage.replace("○○", h.meets.name) : W.newPicture),
        foot(button("地図へ", home)));
    }

    paint("event",
      bar("", again ? "もどる" : "地図へ", again ? back : home, el("button", { type: "button", class: "back ask-rule", on: { click: () => showRules(h) } }, W.rule)),
      picture(h.imageBefore, "scene"),
      lead(h),
      work, bottom);
    preload([h.imageAfter]);
    begin();
    if (!save.heard.rule && !again) showRules(h, () => heard("rule"));
  }

  /* ---------- サブクエスト ---------- */

  // 入口。past のあるもの（絵本）は、済んだ分をならべて、読み返せるようにする
  function showSide(q, trouble, back) {
    const msg = el("p", { class: "aside side-msg", role: "status" }, trouble ? W.storm : null);
    const shelf = q.past ? quests().filter(x => x.past && x.day === q.day && x.place === q.place && over(x)) : [];
    const read = q.past && over(q);
    let busy = false;

    async function go(x, leave) {
      if (busy) return;
      busy = true;
      const slow = setTimeout(() => { msg.textContent = "……"; }, 400);
      const ok = await loadSide(x);
      clearTimeout(slow);
      busy = false;
      if (screen !== "side") return;
      if (ok) playSide(x, leave);
      else { msg.textContent = W.storm; intoView(msg); }
    }

    paint("side",
      picture(read ? q.past.scene : q.image, "scene"),
      el("p", { class: "lead" }, phrase(read ? q.past.text : q.text)),
      shelf.length ? el("div", { class: "memory-list shelf" }, shelf.map(x => tile({
        image: x.past.image, name: "『" + x.past.name + "』", go: "もう一度読む", play: () => go(x, () => showSide(q, false, back))
      }))) : null,
      msg,
      foot(back ? button("もどる", back, "btn-plain") : button("地図へ", home, "btn-plain"), read ? null : button(q.go || "遊んでみる", () => go(q, back), q.go && "btn-go")));
  }

  // 入口を通らずに始める。読みこめないときは、入口にもどる
  async function openSide(q, back) {
    const from = screen;
    const ok = await loadSide(q);
    if (screen !== from) return;
    if (ok) playSide(q, back);
    else showSide(q, true, back);
  }

  function playSide(q, back) {
    const box = el("div", { class: "game" });
    paint("game", box);
    document.documentElement.classList.add("playing");
    try {
      running = sides[q.day].play(box, {
        id: q.key,
        cleared: over(q),
        clear: () => change(s => {
          if (!s.cleared[q.key]) s.cleared[q.key] = Date.now();
          s.stars = Object.keys(s.cleared).length;
        }),
        back: back || home,
        label: back ? "もどる" : "地図へ",
        el: el,
        phrase: phrase,
        stage: save.stage[q.key],
        reach: n => change(s => { if (!(s.stage[q.key] >= n)) s.stage[q.key] = n; })
      });
    } catch (e) {
      showSide(q, true, back);
    }
  }

  /* 解いたあとで読み返す */
  function showPast(h, back) {
    const r = judge(h, save.solved[h.id].order || h.answers[0].order);
    paint("past",
      picture(h.imageAfter, "scene", h.meets ? h.meets.name : ""),
      lead(h),
      el("div", { class: "story" }, r.lines.map(line => el("div", { class: "line" },
        el("span", { class: "plate" }, itemArt(line.item)), el("p", {}, soft(line.text))))),
      el("p", { class: "lead" }, phrase(h.ending)),
      beside(h),
      foot(button("もどる", back)));
  }

  /* ---------- ノート ---------- */

  // 予想に選べる相手。街の人と、これまでに会った相手
  function choices(m) {
    const list = [
      { id: "unknown", name: "まだ\u200bわからない", image: "img/p0.svg" },
      { id: "self", name: "本人", image: portrait(m) }
    ];
    C.people.forEach(p => { if (p.id !== m.id) list.push(p); });
    met().forEach(x => {
      if (x.id !== m.id && !C.people.some(p => p.id === x.id)) list.push({ id: x.id, name: x.name, image: x.pics[0].image });
    });
    return list;
  }

  function portrait(m) {
    const p = C.people.find(x => x.id === m.id);
    return p ? p.image : m.pics[0].image;
  }

  function showNote(tab, y) {
    const tabs = [["met", "会った相手"], ["gifts", "もらった物"], ["town", "街の人"], ["again", "思い出"]];
    const body = { met: noteMet, gifts: noteGifts, town: noteTown, again: noteAgain }[tab]();
    paint("note",
      bar("ノート", "地図へ", home),
      el("div", { class: "tabs" }, tabs.map(t => el("button", {
        type: "button", class: "tab" + (t[0] === tab ? " tab-on" : ""), "aria-pressed": String(t[0] === tab),
        on: { click: () => showNote(t[0]) }
      }, t[1]))),
      body);
    if (y) window.scrollTo(0, y);
  }

  function noteMet() {
    const list = met();
    if (!list.length) return el("p", { class: "empty" }, W.metEmpty);
    return el("div", { class: "cards" }, list.map(m => {
      const pick = el("button", { type: "button", class: "pick", on: { click: choose } });

      function label() {
        const c = choices(m).find(x => x.id === (save.guess[m.id] || "unknown")) || choices(m)[0];
        pick.textContent = "";
        add(pick, [picture(c.image, "pick-art"), el("span", {}, c.name)]);
      }

      function choose() {
        const cur = save.guess[m.id] || "unknown";
        openSheet(m.name + "の中身は？", el("div", { class: "faces" }, choices(m).map(c => el("button", {
          type: "button", class: "face" + (c.id === cur ? " face-on" : ""), "aria-pressed": String(c.id === cur),
          on: { click: () => { change(d => { d.guess[m.id] = c.id; }); label(); closeSheet(); } }
        }, picture(c.image, "face-art"), el("span", {}, c.name)))));
      }

      const last = m.pics.filter(p => p.event).pop();
      label();
      return el("article", { class: "card" },
        el("div", { class: "pics" + (m.pics.length > 1 ? " pics-many" : "") }, m.pics.map(p => el("button", {
          type: "button", class: "pic" + (p.gift ? " pic-gift" : ""), "aria-label": m.name + "の絵",
          on: {
            click: () => {
              const y = window.scrollY;
              const back = () => showNote("met", y);
              if (p.event) showPast(p.event, back);
              else showGift(p.gift, false, back);
            }
          }
        }, picture(p.image)))),
        el("h2", {}, m.name),
        last ? el("p", { class: "card-text" }, phrase(last.event.ending)) : null,
        el("div", { class: "row" }, el("span", { class: "row-name" }, "中身の予想"), pick),
        el("label", { class: "row" }, el("span", { class: "row-name" }, "メモ"),
          el("input", {
            type: "text", class: "memo", maxlength: "60", autocomplete: "off", enterkeyhint: "done", value: save.memo[m.id] || "",
            on: {
              input: e => { const v = e.target.value; change(d => { d.memo[m.id] = v; }); },
              keydown: e => { if (e.key === "Enter" && !e.isComposing) e.target.blur(); }
            }
          })));
    }));
  }

  function noteGifts() {
    const list = openedDays();
    if (!list.length) return el("p", { class: "empty" }, W.giftEmpty);
    return el("div", { class: "gifts" }, list.map(d => el("button", {
      type: "button", class: "gift", on: { click: () => showGift(d, false, () => showNote("gifts")) }
    }, picture(d.gift.image), el("span", { class: "gift-open" }, d.gift.name))),
    save.stars > 0 ? el("div", { class: "gift gift-star" }, picture("img/kakera.svg"), el("span", {}, "星のかけら　" + save.stars + "つ")) : null);
  }

  // 絵と名前のついた、押せる札
  function tile(m) {
    return el("button", { type: "button", class: "memory", on: { click: m.play } },
      el("span", { class: "memory-pic" }, picture(m.image), m.mark),
      el("span", { class: "memory-place" }, m.name),
      el("span", { class: "memory-go" }, m.go));
  }

  // これまでに解いたお題と、クリアしたサブクエスト。押すと、もう一度遊べる
  function noteAgain() {
    const games = quests().filter(over);
    const groups = openedDays().map(d => {
      const list = d.happenings.filter(h => save.solved[h.id]).map(h => ({
        image: h.imageBefore, mark: el("span", { class: "bang" }, "！"), name: placeName(h.place), go: "もう一度遊ぶ", start: back => showEvent(h, back)
      }));
      games.filter(q => q.day === d.day).forEach(q => list.push({
        image: q.past ? q.past.image : q.image, mark: el("span", { class: "hatena" }, "？"),
        name: q.past ? "『" + q.past.name + "』" : placeName(q.place), go: q.past ? "もう一度読む" : "もう一度遊ぶ",
        start: back => (q.past ? openSide(q, back) : showSide(q, false, back))
      }));
      return list.length ? { day: d.day, list: list } : null;
    }).filter(Boolean);
    if (!groups.length) return el("p", { class: "empty" }, "まだ、思い出はない。");
    return el("div", { class: "memories" }, groups.map(x => [
      el("h2", { class: "memory-day" }, x.day + "日"),
      el("div", { class: "memory-list" }, x.list.map(m => tile(Object.assign(m, {
        play: () => { const y = window.scrollY; deeper(() => m.start(() => showNote("again", y))); }
      }))))
    ]));
  }

  function noteTown() {
    return el("div", { class: "folks" }, C.people.map(p => el("div", { class: "folk" },
      picture(p.image, "folk-art"),
      el("div", {}, el("h2", {}, p.name), el("p", {}, soft(p.text))))));
  }

  /* ---------- 掲示板 ---------- */

  async function showBoard() {
    function draw() {
      const lines = days().filter(d => d.rumor).map(d => d.rumor);
      paint("board",
        bar("掲示板", "地図へ", home),
        el("div", { class: "board" }, lines.length
          ? lines.map(t => el("p", { class: "slip" }, phrase(t)))
          : el("p", { class: "board-empty" }, W.boardEmpty)));
    }
    draw();
    if (await gather() && screen === "board") draw();
  }

  /* ---------- はじまり ---------- */

  // 開けたはずの日が読めないときは、減ったように見せずに待ってもらう
  function lost() {
    return C.days.some(n => save.opened[n] && isOpen(n) && !data[n]);
  }

  function showStorm() {
    paint("storm",
      el("p", { class: "tale" }, phrase(W.storm)),
      foot(button("もう一度見る", start)));
  }

  async function start() {
    if (!save.intro) {
      preload(C.intro.map(s => s.image));
      showIntro(0);
      await gather();
      ready = true;
      return;
    }
    const slow = setTimeout(() => paint("wait", el("p", { class: "tale" }, W.wait)), 1200);
    await gather();
    clearTimeout(slow);
    if (renew()) return;
    if (lost()) return showStorm();
    ready = true;
    const next = data[takeNext()];
    if (next && save.opened[next.day]) showGift(next, true);
    else heard(showMap());
  }

  // 地図を見ている間と、画面が前に戻ったときに、街の様子を見直す
  async function comeBack() {
    if (document.visibilityState !== "visible" || screen !== "map") return;
    await gather();
    if (screen !== "map" || renew() || seen === view()) return;
    const y = window.scrollY;
    heard(showMap());
    window.scrollTo(0, y);
  }

  document.addEventListener("visibilitychange", comeBack);
  window.addEventListener("pageshow", e => { if (e.persisted) comeBack(); });
  setInterval(comeBack, 60000);

  start();
})();
