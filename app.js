/* مصحف — layout engine + UI. Text: Tanzil (CC BY 3.0, verbatim). Fonts: Scheherazade New, Amiri Quran (OFL 1.1). */
(function () {
  'use strict';
  var Q = window.QURAN, P = window.PAGES, T = window.TOPICS || { surahs: {}, source: '' };
  var AR = '٠١٢٣٤٥٦٧٨٩';
  var ar = function (n) { return String(n).replace(/[0-9]/g, function (d) { return AR[+d]; }); };
  var $ = function (s) { return document.querySelector(s); };
  var TOTAL = P.length;

  /* ---------------- state ---------------- */
  var KEY = 'mushaf.v1';
  var S = { page: 0, maxPage: 0, theme: 'auto', zoom: 1, font: 'shahrazad', topicMode: 'all', topicSel: 1, khatma: { start: null, days: 30 }, surah: 1, tafsirBook: 3 };
  try { var raw = localStorage.getItem(KEY); if (raw) Object.assign(S, JSON.parse(raw)); } catch (e) {}
  if (S.page >= TOTAL) S.page = 0;
  (function () { var m = /[?&]theme=(dark|light)/.exec(location.search); if (m) S.theme = m[1]; })();

  function save() { try { localStorage.setItem(KEY, JSON.stringify(S)); } catch (e) {} }

  /* ---------------- index ---------------- */
  var surahPage = {}, ayahPage = {}, juzPage = {}, pageSu = [], pageJuz = [], juzOrd = [];
  (function () {
    var su = 1, ord = 0, ayahOrd = {};
    Q.surahs.forEach(function (s, si) {
      s.ayat.forEach(function (_, ai) { ayahOrd[(si + 1) + ':' + (ai + 1)] = ++ord; });
    });
    Q.juz.forEach(function (j, i) { juzOrd[i + 1] = ayahOrd[j[0] + ':' + j[1]]; });
    P.forEach(function (pg, pi) {
      var first = null, firstOrd = null;
      pg.forEach(function (ln) {
        if (ln.h !== undefined) {
          su = ln.h;
          if (surahPage[su] === undefined) surahPage[su] = pi;
        }
        if (first === null) first = su;
        if (ln.g) ln.g.forEach(function (sg) {
          var k = su + ':' + sg.a;
          if (ayahPage[k] === undefined) ayahPage[k] = pi;
          if (firstOrd === null) firstOrd = ayahOrd[k];
        });
      });
      pageSu[pi] = [first, su];
      pageJuz[pi] = firstOrd;
    });
    Q.juz.forEach(function (j, i) {
      var p = ayahPage[j[0] + ':' + j[1]];
      if (p !== undefined) juzPage[i + 1] = p;
    });
  })();

  /* The juz label is the juz of the page's first ayah: a juz that begins half way down a page
     starts on the next page, which is how the printed mushaf numbers its pages. */
  function juzOf(page) {
    var best = 1, o = pageJuz[page];
    for (var j = 1; j <= 30; j++) if (juzOrd[j] !== undefined && juzOrd[j] <= o) best = j;
    return best;
  }
  // Only surahs whose sections come from the book are shown; our own readings stay behind a flag
  // until the user says he wants them.
  function topicsOf(su) {
    var l = T.surahs[String(su)] || null;
    if (!l) return null;
    var src = T.src ? T.src[String(su)] : 'book';
    if (src !== 'book' && !T.showOurs) return null;
    return l;
  }
  function topicOf(su, a) {
    var list = topicsOf(su);
    if (!list) return 0;
    for (var i = 0; i < list.length; i++) if (a >= list[i].from && a <= list[i].to) return i + 1;
    return 0;
  }

  /* ---------------- render ---------------- */
  var pageEl = $('#page'), stage = $('#stage');

  function render() {
    var pg = P[S.page], su = pageSu[S.page][0];
    var frag = document.createDocumentFragment();
    pg.forEach(function (ln) {
      if (ln.h !== undefined) {
        su = ln.h;
        var b = document.createElement('div');
        b.className = 'band';
        var bt = document.createElement('span');
        bt.className = 'bandT';
        bt.textContent = 'سُورَةُ ' + Q.surahs[su - 1].name;
        b.appendChild(bt);
        frag.appendChild(b);
        return;
      }
      if (ln.b !== undefined) {
        var bi = document.createElement('div');
        bi.className = 'bis';
        bi.textContent = Q.bismillah;
        frag.appendChild(bi);
        return;
      }
      var line = document.createElement('div');
      var nGaps = 0;
      if (ln.g) ln.g.forEach(function (sg) { nGaps += (sg.e - sg.b + 1); });
      nGaps = Math.max(1, nGaps - 1);
      var slackPerGap = ln.r !== undefined ? (curContent * (1 - ln.r)) / nGaps : 0;
      line.className = 'ln' + (ln.r !== undefined && slackPerGap > 0.28 * curFs ? ' short' : '');
      ln.g.forEach(function (sg) {
        var words = Q.surahs[su - 1].ayat[sg.a - 1];
        var t = topicOf(su, sg.a);
        for (var i = sg.b; i <= sg.e; i++) {
          var w = document.createElement('span');
          w.className = 'w';
          w.dataset.s = su; w.dataset.a = sg.a; w.dataset.i = i;
          if (t) { w.dataset.t = t; }
          w.textContent = words[i];
          if (sg.mk && i === sg.e) {
            var m = document.createElement('span');
            m.className = 'mk';
            m.textContent = '۝' + ar(sg.a);
            w.appendChild(m);
          }
          line.appendChild(w);
        }
      });
      frag.appendChild(line);
    });
    pageEl.replaceChildren(frag);
    var su0 = pageSu[S.page][0], su1 = pageSu[S.page][1];
    $('#surahName').textContent = su0 === su1 ? Q.surahs[su0 - 1].name : Q.surahs[su0 - 1].name + ' ← ' + Q.surahs[su1 - 1].name;
    $('#posInfo').textContent = 'الجزء ' + ar(juzOf(S.page)) + ' · صفحة ' + ar(S.page + 1) + ' من ' + ar(TOTAL);
    $('#pnum').textContent = ar(S.page + 1);
    $('#prev').disabled = S.page === 0;
    $('#next').disabled = S.page === TOTAL - 1;
    S.surah = su0;
    /* the topic key bar sits above the page and can be several rows tall, so the page is
       fitted only after the bar has been laid out: fitting first leaves the page too tall
       on any page where the bar grows, and its last line ends up under the footer. */
    renderKey(su0, su1);
    fitPage();
    if (S.page > S.maxPage) S.maxPage = S.page;
    save();
    updateKhatma();
    document.title = Q.surahs[su0 - 1].name + ' · مصحف';
    toHash();
  }

  // Fit the page to its own widest line, then justify what is left.
  // The 604-page grid comes from the Madinah mushaf, whose letters are narrower than ours,
  // so each page gets its own type size; within a page every line keeps the same size.
  function fitPage() {
    var cs = getComputedStyle(pageEl);
    var W = pageEl.clientWidth - parseFloat(cs.paddingLeft) - parseFloat(cs.paddingRight);
    var lines = pageEl.querySelectorAll('.ln');
    if (!lines.length) return;
    pageEl.style.fontSize = curFs.toFixed(2) + 'px';
    var maxNat = 0;
    // Words are flex items, so the font's own space advance never applies: the only gap
    // between them is what justification adds. Budget a floor of one space advance into
    // the fit, so no line can ever end up with words touching.
    var minGap = 0.20 * curFs;
    for (var i = 0; i < lines.length; i++) {
      var ws = lines[i].children, nat = 0;
      for (var j = 0; j < ws.length; j++) nat += ws[j].getBoundingClientRect().width;
      nat += Math.max(0, ws.length - 1) * minGap;
      if (nat > maxNat) maxNat = nat;
    }
    var scale = maxNat > 0 ? W / maxNat : 1;
    /* No floor worth clipping for: a word hidden under the frame is worse than small type,
       so the fit may shrink as far as it needs. The loop below guarantees the rest. */
    scale = Math.max(0.35, Math.min(1.6, scale));
    var rows = pageEl.children.length || 15;
    var availH = (stage.clientHeight || 600) - 14 - padY;
    var lh = availH / rows;
    var fs = Math.min(curFs * scale, lh / 1.72);
    pageEl.style.fontSize = fs.toFixed(2) + 'px';
    pageEl.style.setProperty('--lh', lh.toFixed(1) + 'px');
    /* Justification adds gaps on top of the words' own widths, so measure what actually
       landed and shrink again until no line is wider than its frame. */
    for (var pass = 0; pass < 8; pass++) {
      justifyLines();
      var over = 0, frame = 0;
      for (var q = 0; q < lines.length; q++) {
        var o = lines[q].scrollWidth - lines[q].clientWidth;
        if (o > over) over = o;
        if (lines[q].clientWidth > frame) frame = lines[q].clientWidth;
      }
      if (over <= 1 || frame <= 0) break;
      fs = Math.max(4, fs * Math.max(0.6, frame / (frame + over)));
      pageEl.style.fontSize = fs.toFixed(2) + 'px';
    }
    centreBands();
  }

  // The surah title sits between two rules. Centring its line box does not centre its
  // ink: the two gaps come out different, and by a different amount on every device,
  // because the offset belongs to whichever font the device supplies. Measure the ink
  // (canvas gives the ink's own ascent and descent; a zero-height inline block gives the
  // baseline) and move the title by half the difference, so both gaps are equal and stay
  // equal for any font. A transform is used, so the page's own measurements never change.
  function centreBands() {
    var bands = pageEl.querySelectorAll('.band');
    if (!bands.length) return;
    var cv = centreBands.cv || (centreBands.cv = document.createElement('canvas').getContext('2d'));
    for (var i = 0; i < bands.length; i++) {
      var b = bands[i], t = b.firstElementChild;
      if (!t) continue;
      t.style.transform = 'none';
      var mark = t.__mark;
      if (!mark) {
        mark = document.createElement('span');
        mark.style.cssText = 'display:inline-block;width:0;height:0;overflow:hidden';
        t.appendChild(mark);
        t.__mark = mark;
      }
      var cs = getComputedStyle(b);
      cv.font = cs.fontStyle + ' ' + cs.fontWeight + ' ' + cs.fontSize + ' ' + cs.fontFamily;
      var m = cv.measureText(t.firstChild.nodeValue || t.textContent);
      var baseline = mark.getBoundingClientRect().bottom;
      var br = b.getBoundingClientRect();
      var top = br.top + parseFloat(cs.borderTopWidth);
      var bottom = br.bottom - parseFloat(cs.borderBottomWidth);
      var gapAbove = (baseline - m.actualBoundingBoxAscent) - top;
      var gapBelow = bottom - (baseline + m.actualBoundingBoxDescent);
      var shift = (gapBelow - gapAbove) / 2;
      t.style.transform = 'translateY(' + shift.toFixed(2) + 'px)';
    }
  }

  // Real mushaf justification without touching the text: every line hugs the right edge and
  // its word gaps widen only up to a cap; leftover space stays at the left margin.
  function justifyLines() {
    var cs = getComputedStyle(pageEl);
    var W = pageEl.clientWidth - parseFloat(cs.paddingLeft) - parseFloat(cs.paddingRight);
    var cap = 0.42 * parseFloat(cs.fontSize);
    var lines = pageEl.querySelectorAll('.ln');
    for (var i = 0; i < lines.length; i++) {
      var line = lines[i], ws = line.children, n = ws.length;
      line.style.justifyContent = 'flex-start';
      line.style.gap = '0px';
      if (n < 2) continue;
      var natural = 0;
      for (var j = 0; j < n; j++) natural += ws[j].getBoundingClientRect().width;
      var fs = parseFloat(cs.fontSize);
      var g = (W - natural) / (n - 1);
      // The gap floor applies to every line, centred ones included: a centred line with
      // gap 0 is how words ended up welded on the pages that carry short lines.
      line.style.gap = Math.max(0.20 * fs, Math.min(g, cap)).toFixed(2) + 'px';
      var fill = natural / W;
      if (fill < 0.72) line.style.justifyContent = 'center';
    }
  }

  // Which ayahs of a surah this page actually shows, and which surahs open on it.
  function pageFacts() {
    var pg = P[S.page], cur = pageSu[S.page][0], starts = [], ayahs = {};
    pg.forEach(function (ln) {
      if (ln.h !== undefined) { cur = ln.h; if (starts.indexOf(cur) < 0) starts.push(cur); return; }
      if (!ln.g) return;
      ln.g.forEach(function (w) {
        if (!w.a) return;
        if (!ayahs[cur]) ayahs[cur] = {};
        ayahs[cur][w.a] = 1;
      });
    });
    return { starts: starts, ayahs: ayahs };
  }

  function renderKey(su0, su1) {
    var bar = $('#keybar'), f = pageFacts(), groups = [], order = [];
    // A page can carry more than two surahs (e.g. the end of one, a whole short one,
    // and the start of the next). Every surah on the page gets its group.
    for (var q = su0; q <= su1; q++) order.push(q);
    order.forEach(function (s) {
      if (!s) return;
      for (var k = 0; k < groups.length; k++) if (groups[k].su === s) return;
      var all = topicsOf(s);
      if (!all) return;
      var opens = f.starts.indexOf(s) >= 0;
      var here = all.filter(function (t) {
        var m = f.ayahs[s] || {};
        for (var a = t.from; a <= t.to; a++) if (m[a]) return true;
        return false;
      });
      // A page that opens the surah carries its full index; any other page carries only
      // the sections that are actually on it.
      var list = opens ? all : here;
      if (!list.length) return;
      groups.push({ su: s, list: list, opens: opens });
    });
    if (!groups.length) { bar.hidden = true; bar.innerHTML = ''; return; }
    bar.hidden = false;
    var h = '<button class="chip' + (S.topicMode === 'all' ? ' on' : '') + '" data-k="all" style="--c:110 106 92"><i style="background:linear-gradient(90deg,rgb(47 111 208),rgb(176 62 110))"></i>كل الألوان</button>';
    var named = groups.length > 1 || su0 !== su1 || !groups[0].opens;
    groups.forEach(function (g) {
      var label = 'سورة ' + Q.surahs[g.su - 1].name + (g.opens ? ' · الفهرس' : '');
      if (named) h += '<span class="kname">' + label + '</span>';
      g.list.forEach(function (t) {
        var i = topicsOf(g.su).indexOf(t);
        var c = 'var(--t' + ((i % 6) + 1) + ')';
        var on = (S.topicMode === 'one' && S.topicSel === i + 1) ? ' on' : '';
        h += '<button class="chip' + on + '" data-k="' + (i + 1) + '" style="--c:' + c + '"><i></i>' + t.t + '</button>';
      });
    });
    h += '<button class="chip' + (S.topicMode === 'off' ? ' on' : '') + '" data-k="off" style="--c:110 106 92"><i style="background:transparent;border:1.5px solid currentColor"></i>إطفاء</button>';
    bar.innerHTML = h;
  }

  $('#keybar').addEventListener('click', function (e) {
    var b = e.target.closest('.chip'); if (!b) return;
    var k = b.dataset.k;
    if (k === 'all') S.topicMode = 'all';
    else if (k === 'off') S.topicMode = 'off';
    else { S.topicMode = 'one'; S.topicSel = +k; }
    applyTopicMode();
    save(); renderKey(pageSu[S.page][0], pageSu[S.page][1]);
  });

  function applyTopicMode() {
    document.body.dataset.topicMode = S.topicMode;
    document.body.dataset.sel = S.topicSel;
  }

  /* ---------------- page nav ---------------- */
  function go(p) {
    p = Math.max(0, Math.min(TOTAL - 1, p));
    if (p === S.page) return;
    S.page = p; render();
    stage.scrollTop = 0; stage.scrollLeft = 0;
  }
  $('#prev').onclick = function () { go(S.page - 1); };
  $('#next').onclick = function () { go(S.page + 1); };
  $('#pnum').onclick = function () { openIndex('page'); };
  $('#btnIndex').onclick = function () { openIndex('surah'); };
  $('#btnTopics').onclick = function () { openTopics(); };
  $('#btnSet').onclick = function () { openSettings(); };
  $('#khatma').onclick = function () { openKhatma(); };

  /* ---------------- sheet ---------------- */
  var sheet = $('#sheet'), sheetIn = $('#sheetIn'), scrim = $('#scrim');
  var sheetOpenedAt = 0;
  function openSheet(html) {
    sheetIn.innerHTML = '<div class="grab"></div>' + html;
    sheet.hidden = false; scrim.hidden = false; sheetOpenedAt = Date.now();
  }
  function closeSheet() {
    sheet.hidden = true; scrim.hidden = true; sheetIn.innerHTML = '';
    /* a build that arrived while he was reading lands now, at a quiet moment */
    if (pendingReload) {
      var v = pendingReload; pendingReload = null;
      try { sessionStorage.setItem(RELOAD_KEY, v); } catch (e) {}
      location.reload();
    }
  }
  /* the click a touch synthesises after touchend lands on the scrim that the same
     touch just revealed, which used to close a word card the moment it opened */
  scrim.onclick = function () { if (Date.now() - sheetOpenedAt < 500) return; closeSheet(); };

  /* ---------------- word meaning ---------------- */
  var loading = {};
  function loadWbw(su) {
    if (window.WBW && window.WBW[su]) return Promise.resolve(window.WBW[su]);
    if (loading[su]) return loading[su];
    loading[su] = new Promise(function (res, rej) {
      var s = document.createElement('script');
      s.src = 'data/wbw/' + su + '.js';
      s.onload = function () { res(window.WBW ? window.WBW[su] : null); };
      s.onerror = function () { rej(new Error('load')); };
      document.head.appendChild(s);
    });
    return loading[su];
  }

  function openWord(su, a, i) {
    var word = Q.surahs[su - 1].ayat[a - 1][i];
    var ayah = Q.surahs[su - 1].ayat[a - 1].join(' ');
    openSheet('<div class="wcard"><div class="big">' + word + '</div>' +
      '<div class="tr" id="wtr">&nbsp;</div>' +
      '<div class="gl" id="wgl" style="color:var(--ink2);font-size:13px">…</div>' +
      '<div class="aya">' + ayah + ' <span class="mk">۝' + ar(a) + '</span></div>' +
      '<div class="ref">سورة ' + Q.surahs[su - 1].name + ' · الآية ' + ar(a) + '</div>' +
      '<button class="btn" id="wtf">تفسير الآية</button></div>');
    if ($('#wtf')) $('#wtf').onclick = function () { openAyah(su, a); };
    loadWbw(su).then(function (d) {
      var g = d && d[a] && d[a][i];
      var tr = document.getElementById('wtr'), gl = document.getElementById('wgl');
      if (!tr || !gl) return;
      if (g && g[0]) {
        tr.textContent = g[1] || '';
        gl.textContent = g[0];
        gl.style.color = 'var(--ink)';
        gl.style.fontSize = '17px';
      } else {
        tr.textContent = '';
        gl.textContent = 'المعنى غير متاح لهذه الكلمة';
      }
    }).catch(function () {
      var gl = document.getElementById('wgl');
      if (gl) gl.textContent = 'تعذّر تحميل المعاني — افتح الصفحة وأنت متصل مرة واحدة.';
    });
  }

  /* ---------------- index panel ---------------- */
  function openIndex(tab) {
    tab = tab || 'surah';
    var html = '<h3>الفهرس</h3><div class="seg" id="itabs">' +
      '<button data-t="surah" class="' + (tab === 'surah' ? 'on' : '') + '">السور</button>' +
      '<button data-t="juz" class="' + (tab === 'juz' ? 'on' : '') + '">الأجزاء</button>' +
      '<button data-t="page" class="' + (tab === 'page' ? 'on' : '') + '">صفحة</button></div>' +
      '<div id="ibody"></div>';
    openSheet(html);
    $('#itabs').onclick = function (e) {
      var b = e.target.closest('button'); if (!b) return;
      Array.prototype.forEach.call(this.children, function (x) { x.classList.toggle('on', x === b); });
      body(b.dataset.t);
    };
    function body(t) {
      var el = $('#ibody');
      if (t === 'surah') {
        el.innerHTML = Q.surahs.map(function (s) {
          return '<div class="row" data-p="' + surahPage[s.n] + '"><span class="n">' + ar(s.n) + '</span><span class="t">' + s.name + '</span><span class="n">' + (s.type === 'Meccan' ? 'مكية' : 'مدنية') + '</span></div>';
        }).join('');
      } else if (t === 'juz') {
        el.innerHTML = Object.keys(juzPage).map(function (j) {
          var st = Q.juz[+j - 1];
          return '<div class="row" data-p="' + juzPage[j] + '"><span class="n">' + ar(+j) + '</span><span class="t">الجزء ' + ar(+j) + '</span><span class="n">' + Q.surahs[st[0] - 1].name + ' ' + ar(st[1]) + '</span></div>';
        }).join('');
      } else {
        el.innerHTML = '<div class="row"><span class="t"><input class="inp" id="pin" inputmode="numeric" placeholder="رقم الصفحة من ١ إلى ' + ar(TOTAL) + '"></span></div>' +
          '<button class="btn primary" id="pgo">اذهب</button>';
        $('#pgo').onclick = function () {
          var v = parseInt(($('#pin').value || '').replace(/[٠-٩]/g, function (d) { return AR.indexOf(d); }), 10);
          if (v >= 1 && v <= TOTAL) { go(v - 1); closeSheet(); }
        };
      }
    }
    body(tab);
    $('#ibody').onclick = function (e) {
      var r = e.target.closest('.row[data-p]'); if (!r) return;
      go(+r.dataset.p); closeSheet();
    };
  }

  /* ---------------- topics panel ---------------- */
  function openTopics() {
    var su = pageSu[S.page][0], list = topicsOf(su);
    if (!list) {
      openSheet('<h3>المواضيع</h3><div class="hint">المواضيع الملونة متاحة في سورة الملك، وفي خمس سور من الجزء الثلاثين: النبأ، النازعات، المطففين، الغاشية، الفجر. والباقي يتضاف سورة سورة.<br><br>' +
        'افتح سورة منهم من الفهرس، وهتلاقي المفتاح فوق الصفحة.</div>');
      return;
    }
    var h = '<h3>مواضيع سورة ' + Q.surahs[su - 1].name + '</h3><div class="hint" style="margin-bottom:8px">اضغط على الموضوع تنط له.</div>';
    list.forEach(function (t, i) {
      var c = 'var(--t' + ((i % 6) + 1) + ')';
      h += '<div class="row" data-a="' + t.from + '" style="--c:' + c + '"><span class="dot"></span><span class="t">' + t.t + '</span><span class="n" dir="ltr">' + ar(t.from) + '–' + ar(t.to) + '</span></div>';
    });
    var fromBook = T.src && T.src[String(su)] === 'book';
    h += '<div class="src">' + (fromBook
      ? 'التصنيف: من ' + (T.source || '') + '. الألوان من عندنا.'
      : 'التصنيف: قراءة لنا في السورة، مش من كتاب. الألوان من عندنا.') + '</div>';
    openSheet(h);
    $('#sheetIn').onclick = function (e) {
      var r = e.target.closest('.row[data-a]'); if (!r) return;
      go(ayahPage[su + ':' + r.dataset.a]); closeSheet();
    };
  }

  /* ---------------- ayah tafsir ----------------
     Text comes from the Quranpedia API, which serves the same data as their dated dump
     (version 2026-12-22, book ids taken from that dump and checked against its list of
     books removed for copyright). Their licence allows use inside apps without
     attribution; the source is credited in the card and in licences.html anyway.
     The text is inserted as plain text, never as markup. */
  var TF = {
    books: [
      { id: 3,   short: 'السعدي',   name: 'تيسير الكريم الرحمن' },
      { id: 136, short: 'ابن كثير', name: 'تفسير القرآن العظيم' },
      { id: 2,   short: 'البغوي',   name: 'معالم التنزيل' },
      { id: 366, short: 'القرطبي',  name: 'الجامع لأحكام القرآن' },
      { id: 4,   short: 'الطبري',   name: 'جامع البيان في تأويل آي القرآن' }
    ],
    mem: {}
  };
  function tfBook(id) { for (var i = 0; i < TF.books.length; i++) if (TF.books[i].id === id) return TF.books[i]; return TF.books[0]; }
  function tfPlain(html) {
    return String(html || '')
      .replace(/<br\s*\/?>/gi, '\n')
      .replace(/<\/(p|h[1-6]|div|li|tr)>/gi, '\n')
      .replace(/<[^>]*>/g, '')
      .replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&quot;/g, '"').replace(/&#39;/g, "'").replace(/&nbsp;/g, ' ').replace(/&amp;/g, '&')
      .replace(/\r/g, '')
      .replace(/[ \t]+\n/g, '\n').replace(/\n{3,}/g, '\n\n')
      .trim();
  }
  function tfGet(su, a, id) {
    var k = su + ':' + a + ':' + id;
    if (TF.mem[k] !== undefined) return Promise.resolve(TF.mem[k]);
    return fetch('https://api.quranpedia.net/v1/ayah/' + su + '/' + a + '/book/' + id, { mode: 'cors' })
      .then(function (r) { if (!r.ok) throw new Error('http ' + r.status); return r.json(); })
      .then(function (d) {
        var t = (d && d.content ? d.content : []).map(function (c) { return tfPlain(c.text); }).filter(Boolean).join('\n\n');
        TF.mem[k] = t; return t;
      });
  }
  function tfLoad(su, a, id, tried) {
    tried = tried || [];
    tried.push(id);
    return tfGet(su, a, id).then(function (t) {
      if (t) return { text: t, book: tfBook(id), fell: tried.length > 1 };
      var next = [3, 2].filter(function (x) { return tried.indexOf(x) < 0; })[0];
      if (next) return tfLoad(su, a, next, tried);
      return { text: '', book: tfBook(id), fell: false };
    });
  }

  function openAyah(su, a) {
    var name = Q.surahs[su - 1].name;
    var ayah = Q.surahs[su - 1].ayat[a - 1].join(' ');
    var book = tfBook(S.tafsirBook || 3);
    var h = '<div class="acard">' +
      '<div class="ahead">سورة ' + name + ' · الآية ' + ar(a) + '</div>' +
      '<div class="aaya">' + ayah + ' <span class="mk">۝' + ar(a) + '</span></div>' +
      '<div class="seg wrap" id="tbk">' +
        TF.books.map(function (b) {
          return '<button data-b="' + b.id + '" class="' + (b.id === book.id ? 'on' : '') + '">' + b.short + '</button>';
        }).join('') + '</div>' +
      '<div class="tbody" id="tbody"><div class="hint">…</div></div>' +
      '<div class="bname" id="bname"></div>' +
      '<div class="afoot">' +
        (su <= 60 || su >= 78
          ? '<a class="alink" href="https://elsharawy.com/surah/' + su + '" target="_blank" rel="noopener noreferrer">استمع للشعراوي ↗</a>'
          : '') +
        '<a class="asrc" href="https://quranpedia.net" target="_blank" rel="noopener noreferrer">المصدر: quranpedia.net</a>' +
      '</div></div>';
    openSheet(h);
    function show(id) {
      var body = document.getElementById('tbody');
      var cap = document.getElementById('bname');
      if (!body) return;
      body.innerHTML = '<div class="hint">…جارٍ تحميل التفسير</div>';
      if (cap) cap.textContent = '';
      tfLoad(su, a, id).then(function (r) {
        var b2 = document.getElementById('tbody'), c2 = document.getElementById('bname');
        if (!b2) return;
        if (!r.text) { b2.innerHTML = '<div class="hint">لا يوجد نص لهذه الآية في هذا الكتاب.</div>'; return; }
        b2.textContent = r.text;
        b2.scrollTop = 0;
        if (c2) c2.textContent = '— ' + r.book.name + (r.fell ? ' (لا يوجد نص في الكتاب المختار لهذه الآية)' : '');
      }).catch(function () {
        var b2 = document.getElementById('tbody');
        if (b2) b2.innerHTML = '<div class="hint">تعذّر تحميل التفسير. افتح الصفحة وأنت متصل مرة واحدة، وبعدها يشتغل من غير نت.</div>';
      });
    }
    $('#tbk').onclick = function (e) {
      var b = e.target.closest('button'); if (!b) return;
      S.tafsirBook = +b.dataset.b; save();
      Array.prototype.forEach.call(this.children, function (x) { x.classList.toggle('on', x === b); });
      show(S.tafsirBook);
    };
    show(book.id);
  }

  /* ---------------- khatma ---------------- */
  function todayStr() { var d = new Date(); return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0'); }
  function khatmaInfo() {
    var k = S.khatma || {};
    var read = Math.min(TOTAL, S.maxPage + 1);
    if (!k.start) return { started: false, read: read, pct: read / TOTAL };
    var st = new Date(k.start + 'T00:00:00');
    var now = new Date(); now.setHours(0, 0, 0, 0);
    var elapsed = Math.max(0, Math.round((now - st) / 86400000));
    var left = Math.max(1, k.days - elapsed);
    var remain = Math.max(0, TOTAL - read);
    var perDay = Math.max(1, Math.ceil(remain / left));
    return { started: true, day: elapsed + 1, days: k.days, read: read, pct: read / TOTAL, perDay: perDay, remain: remain, done: remain === 0 };
  }
  function updateKhatma() {
    var k = khatmaInfo();
    $('#kFill').style.width = (k.pct * 100).toFixed(2) + '%';
    if (!k.started) {
      $('#kTitle').textContent = 'ختمة';
      $('#kStat').textContent = ar(k.read) + ' من ' + ar(TOTAL) + ' · اضغط لتبدأ';
      return;
    }
    $('#kTitle').textContent = 'اليوم ' + ar(k.day) + ' من ' + ar(k.days);
    $('#kStat').textContent = k.done ? 'خلصت الختمة 🤍' : 'وردك ' + ar(k.perDay) + ' صفحة · ' + ar(k.read) + '/' + ar(TOTAL);
  }
  function openKhatma() {
    var k = khatmaInfo();
    var h = '<h3>الختمة</h3>' + (k.started
      ? '<div class="hint">بدأت ' + S.khatma.start + ' · ' + ar(k.days) + ' يومًا.<br>فاضل ' + ar(k.remain) + ' صفحة، وورد اليوم ' + ar(k.perDay) + ' صفحة. لو فوّت يوم، الورد بيكبر لوحده.</div>'
      : '<div class="hint">اختار المدة، والتطبيق يقسّم عليك الصفحات ويعدّل الورد لو فاتك يوم.</div>') +
      '<div class="seg" id="kd" style="margin-top:12px">' +
      [30, 60, 90].map(function (d) { return '<button data-d="' + d + '" class="' + (k.started && k.days === d ? 'on' : '') + '">' + ar(d) + ' يوم</button>'; }).join('') +
      '</div>' +
      (k.started ? '<button class="btn" id="kreset">إلغاء الختمة والبدء من جديد</button>' : '<button class="btn primary" id="kstart">ابدأ الختمة</button>');
    openSheet(h);
    var picked = k.started ? k.days : 30;
    $('#kd').onclick = function (e) {
      var b = e.target.closest('button'); if (!b) return;
      picked = +b.dataset.d;
      Array.prototype.forEach.call(this.children, function (x) { x.classList.toggle('on', x === b); });
    };
    if ($('#kstart')) $('#kstart').onclick = function () { S.khatma = { start: todayStr(), days: picked }; S.maxPage = S.page; save(); updateKhatma(); closeSheet(); };
    if ($('#kreset')) $('#kreset').onclick = function () { S.khatma = { start: null, days: 30 }; save(); updateKhatma(); closeSheet(); };
  }

  /* ---------------- settings (long-press the title) ---------------- */
  function openSettings() {
    var h = '<h3>الإعدادات</h3>' +
      '<div class="hint">المظهر</div>' +
      '<div class="seg" id="thm">' +
      [['auto', 'تلقائي'], ['light', 'نهاري'], ['warm', 'دافئ'], ['dark', 'ليلي']].map(function (x) {
        return '<button data-v="' + x[0] + '" class="' + (S.theme === x[0] ? 'on' : '') + '">' + x[1] + '</button>';
      }).join('') + '</div>' +
      '<div class="hint" style="margin:-6px 0 12px">تلقائي يتبع إعداد الموبايل.</div>' +
      '<div class="hint" style="margin-top:6px">كل الصفحات: ' + ar(TOTAL) + ' صفحة · ' + ar(15) + ' سطر في الصفحة.</div>' +
      '<div class="hint">الصفحة مكتوبة بخط المصحف، والتكبير بالصبعين.</div>' +
      '<button class="btn" id="lic">الترخيص والمصادر</button>' +
      '<div class="src">النص: مشروع تنزيل (CC BY 3.0) · الخطوط: شهرزاد وأميري قرآن (OFL 1.1)</div>';
    openSheet(h);
    $('#thm').onclick = function (e) {
      var b = e.target.closest('button'); if (!b) return;
      S.theme = b.dataset.v; save(); applyTheme();
      Array.prototype.forEach.call(this.children, function (x) { x.classList.toggle('on', x === b); });
    };
    $('#lic').onclick = function () { location.href = 'licences.html'; };
  }

  /* ---------------- theme + zoom ---------------- */
  function applyTheme() { document.documentElement.dataset.theme = S.theme; }
  /* the page is set in one mushaf font and does not change: no picker, no stored choice */
  function applyFont() { document.documentElement.dataset.qfont = 'shahrazad'; }
  var baseW = 358, padX = 32, padY = 22;
  var curFs = 19, curContent = 358;
  function fit() { applyZoom(); }
  function applyZoom() {
    var z = S.zoom || 1;
    var vw = stage.clientWidth || window.innerWidth;
    var pageW = Math.min(vw - 16, 414) * z;
    var content = pageW - padX - 2;
    var fs = 19 * (content / baseW);
    var availH = (stage.clientHeight || 600) - 14 - padY;
    var fsH = availH / (15 * 2.05);
    if (fsH < fs) fs = fsH;
    fs = Math.max(11, fs);
    curFs = fs; curContent = content;
    pageEl.style.width = pageW.toFixed(1) + 'px';
    pageEl.style.fontSize = fs.toFixed(2) + 'px';
    var lh = Math.max(fs * 1.72, Math.min(availH / 15, fs * 2.6));
    pageEl.style.setProperty('--lh', lh.toFixed(1) + 'px');
    stage.style.justifyContent = z > 1.01 ? 'flex-start' : 'center';
    if (pageEl.querySelector('.ln')) fitPage();
  }

  /* ---------------- gestures ---------------- */
  var t0 = null, moved = false, lastTap = 0, pinch = null, axis = null, swiped = false;
  function sheetOpen() { return !sheet.hidden; }
  function canTurn() { return !sheetOpen() && S.zoom < 1.05 && t0 && !t0.edge; }
  stage.addEventListener('touchstart', function (e) {
    if (e.touches.length === 2) {
      pinch = { d: dist(e.touches), z: S.zoom };
      axis = null; t0 = null;
      return;
    }
    if (e.touches.length === 1) {
      var t = e.touches[0];
      t0 = { x: t.clientX, y: t.clientY, time: Date.now(),
             edge: t.clientX < 18 || t.clientX > (window.innerWidth - 18) };
      moved = false; axis = null; swiped = false;
    }
  }, { passive: true });
  stage.addEventListener('touchmove', function (e) {
    if (pinch && e.touches.length === 2) {
      e.preventDefault();
      var r = dist(e.touches) / pinch.d;
      S.zoom = Math.max(1, Math.min(2.4, pinch.z * r));
      applyZoom();
      return;
    }
    if (!t0 || e.touches.length !== 1) return;
    var t = e.touches[0], dx = t.clientX - t0.x, dy = t.clientY - t0.y;
    if (Math.abs(dx) > 8 || Math.abs(dy) > 8) moved = true;
    /* settle the axis once per gesture: clearly vertical stays a scroll, clearly
       horizontal becomes a page turn, and it does not switch halfway through. */
    if (!axis && (Math.abs(dx) > 12 || Math.abs(dy) > 12)) {
      axis = Math.abs(dx) > Math.abs(dy) * 1.5 ? 'x' : 'y';
    }
    /* once the gesture is ours, consume it, so the browser does not read it as its
       own back-swipe (Chrome) or edge navigation (Safari). Vertical stays untouched. */
    if (axis === 'x' && canTurn()) e.preventDefault();
  }, { passive: false });
  stage.addEventListener('touchcancel', function () { t0 = null; pinch = null; axis = null; }, { passive: true });
  stage.addEventListener('touchend', function (e) {
    if (pinch) {
      if (e.touches.length === 0) { pinch = null; save(); }
      return;
    }
    if (!t0) return;
    var t = e.changedTouches[0];
    var dx = t.clientX - t0.x, dy = t.clientY - t0.y, dt = Date.now() - t0.time;
    /* one horizontal gesture turns one page, at normal zoom, with no sheet open.
       Left is forward, the same direction as the › button and the arrow keys. */
    if (axis === 'x' && !swiped && canTurn() &&
        Math.abs(dx) > 48 && Math.abs(dx) > Math.abs(dy) * 1.6) {
      swiped = true;
      lastTouch = Date.now();          /* swallow the click a swipe would otherwise fire */
      if (dx < 0) go(S.page + 1); else go(S.page - 1);
      t0 = null;
      return;
    }
    if (!moved && dt < 350) {
      var now = Date.now();
      if (now - lastTap < 300) { S.zoom = S.zoom > 1.05 ? 1 : 1.8; applyZoom(); save(); lastTap = 0; t0 = null; return; }
      lastTap = now;
      var mk = e.target.closest ? e.target.closest('.mk') : null;
      if (mk && S.zoom < 1.05) { var pw = mk.closest('.w'); lastTouch = Date.now(); t0 = null; openAyah(+pw.dataset.s, +pw.dataset.a); return; }
      var w = e.target.closest ? e.target.closest('.w') : null;
      if (w && S.zoom < 1.05) { lastTouch = Date.now(); t0 = null; openWord(+w.dataset.s, +w.dataset.a, +w.dataset.i); return; }
    }
    t0 = null;
  }, { passive: true });
  var lastTouch = 0;
  pageEl.addEventListener('click', function (e) {
    if (Date.now() - lastTouch < 700) return;
    var mk = e.target.closest ? e.target.closest('.mk') : null;
    if (mk && S.zoom < 1.05) { var pw = mk.closest('.w'); openAyah(+pw.dataset.s, +pw.dataset.a); return; }
    var w = e.target.closest ? e.target.closest('.w') : null;
    if (w && S.zoom < 1.05) openWord(+w.dataset.s, +w.dataset.a, +w.dataset.i);
  });
  function dist(ts) { var dx = ts[0].clientX - ts[1].clientX, dy = ts[0].clientY - ts[1].clientY; return Math.hypot(dx, dy); }

  document.addEventListener('keydown', function (e) {
    if (e.key === 'ArrowLeft') go(S.page + 1);
    else if (e.key === 'ArrowRight') go(S.page - 1);
    else if (e.key === 'Escape') closeSheet();
  });
  document.querySelector('.top .title').addEventListener('dblclick', openSettings);
  var pressTimer;
  document.querySelector('.top .title').addEventListener('touchstart', function () {
    pressTimer = setTimeout(openSettings, 650);
  }, { passive: true });
  document.querySelector('.top .title').addEventListener('touchend', function () { clearTimeout(pressTimer); });
  document.querySelector('.top .title').addEventListener('touchmove', function () { clearTimeout(pressTimer); });

  /* ---------------- deep link (#p=12&t=one&sel=2) ---------------- */
  function fromHash() {
    var h = location.hash.replace(/^#/, ''); if (!h) return false;
    var q = new URLSearchParams(h);
    if (q.has('p')) { var n = parseInt(q.get('p'), 10); if (n >= 1 && n <= TOTAL) S.page = n - 1; }
    if (q.has('t')) S.topicMode = q.get('t');
    if (q.has('sel')) S.topicSel = +q.get('sel');
    return true;
  }
  function toHash() {
    try { history.replaceState(null, '', '#p=' + (S.page + 1)); } catch (e) {}
  }


  /* ---- optional continuous-column view (preview mode: ?flow) ---- */
  function renderFlow() {
    var su = pageSu[S.page][0];
    var box = document.createElement('div');
    box.className = 'page flow';
    box.style.display = 'block';
    box.style.lineHeight = '2.35';
    box.style.textAlign = 'right';
    var startA = 1;
    P[S.page].forEach(function (ln) { if (ln.g && ln.g.length) ln.g.forEach(function (sg) { if (startA === 1 && sg.a > 1) startA = Math.min(startA === 1 ? sg.a : startA, sg.a); }); });
    var band = document.createElement('div'); band.className = 'band'; band.style.height = 'auto'; band.textContent = 'سُورَةُ ' + Q.surahs[su - 1].name; box.appendChild(band);
    if (su !== 1 && su !== 9) { var bi = document.createElement('div'); bi.className = 'bis'; bi.style.height = 'auto'; bi.textContent = Q.bismillah; box.appendChild(bi); }
    var words0 = Q.surahs[su - 1].ayat;
    for (var a = 1; a <= words0.length; a++) {
      var words = words0[a - 1], t = topicOf(su, a), span = document.createElement('span');
      span.style.display = 'inline';
      for (var i = 0; i < words.length; i++) {
        var w = document.createElement('span'); w.className = 'w'; if (t) w.dataset.t = t; w.textContent = words[i];
        span.appendChild(w); span.appendChild(document.createTextNode(' '));
      }
      var m = document.createElement('span'); m.className = 'mk'; m.textContent = ar(a); span.appendChild(m);
      span.appendChild(document.createTextNode(' '));
      box.appendChild(span);
    }
    pageEl.replaceChildren(box);
    pageEl.style.fontSize = '18.6px';
    pageEl.style.width = '374px';
  }

  /* ---------------- boot ---------------- */
  applyTheme();
  applyFont();
  fromHash();
  applyTopicMode();
  fit();
  if (location.search.indexOf('flow') >= 0) { renderFlow(); } else { render(); }
  window.addEventListener('resize', function () { fit(); render(); });
  window.addEventListener('orientationchange', function () { setTimeout(function () { fit(); render(); }, 250); });
  if (document.fonts && document.fonts.ready) document.fonts.ready.then(function () {
    /* Safari lays out with the fallback's metrics and does not always relayout the flex word
       boxes when the webfont arrives; one re-render after the font is in fixes that. */
    render(); centreBands();
  });
  if ('serviceWorker' in navigator) navigator.serviceWorker.register('sw.js').catch(function () {});

  /* ---- land on the new build without asking him to close and reopen the tab ----
     The worker serves files cache-first, so an open page keeps running the previous build
     until it loads again. When a new worker activates it messages every page; the page
     reloads itself once for that version, and only once: the version is written to
     sessionStorage before reloading, so a second message for the same version is ignored.
     It also waits while a sheet or the tafsir card is open, and reloads when that closes. */
  var RELOAD_KEY = 'mushaf.reloadedFor';
  var pendingReload = null;
  function buildReload(v) {
    if (!v) return;
    if (sessionStorage.getItem(RELOAD_KEY) === v) return;
    if (sheetOpen()) { pendingReload = v; return; }
    try { sessionStorage.setItem(RELOAD_KEY, v); } catch (e) {}
    location.reload();
  }
  if ('serviceWorker' in navigator) {
    navigator.serviceWorker.addEventListener('message', function (e) {
      var d = e.data || {};
      if (d.type === 'sw-activated') buildReload(d.v);
    });
  }
})();
