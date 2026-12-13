/* ============================================================
   THE LAB — deep-dive section and phase inspector for Espresso
   Extraction kinetics, brewing control chart, grind distribution
   and brew trace. All curves are modelled (first-order extraction
   kinetics calibrated to each method's target yield), not
   measurements, and the page says so.
   Reads the page's globals: state, brewConfigs.
   ============================================================ */
(function () {
  'use strict';
  var NS = 'http://www.w3.org/2000/svg';
  var GRIND_NAMES = ['Fine', 'Med-Fine', 'Medium', 'Coarse'];
  var BREW_NAMES = { espresso: 'Espresso', pourover: 'Pour-Over', aeropress: 'AeroPress', frenchpress: 'French Press' };

  // Compound groups, fastest to slowest. emax = % of dose that can dissolve.
  var GROUPS = [
    { key: 'acids', name: 'Acids', emax: 6.2, k: 4.2 },
    { key: 'caffeine', name: 'Caffeine', emax: 1.7, k: 3.5 },
    { key: 'sugars', name: 'Sugars & Maillard', emax: 8.4, k: 1.75 },
    { key: 'melanoidins', name: 'Melanoidins (body)', emax: 6.2, k: 0.98 },
    { key: 'bitters', name: 'Bitter polyphenols', emax: 5.5, k: 0.42 }
  ];
  var GRIND_FACTOR = [1.3, 1.0, 0.82, 0.65];

  // ---------- Model ----------
  function cfg() { return brewConfigs[state.activeBrew]; }
  function eyAt(tn, m, gf) { // tn = t / T
    var sum = 0;
    GROUPS.forEach(function (g) { sum += g.emax * (1 - Math.exp(-g.k * m * gf * tn)); });
    return sum;
  }
  var calib = {};
  function methodScale(brew) {
    if (calib[brew]) return calib[brew];
    var c = brewConfigs[brew], target = c.yieldNum, lo = 0.05, hi = 10;
    for (var i = 0; i < 60; i++) { var mid = (lo + hi) / 2; if (eyAt(1, mid, 1) < target) lo = mid; else hi = mid; }
    calib[brew] = (lo + hi) / 2;
    return calib[brew];
  }
  function gfFor(brew, grind) { return GRIND_FACTOR[grind] / GRIND_FACTOR[brewConfigs[brew].defaultGrind]; }
  function groupAt(g, tn, brew, grind) {
    return g.emax * (1 - Math.exp(-g.k * methodScale(brew) * gfFor(brew, grind) * tn));
  }
  function extraction(brew, grind, tn) {
    var parts = GROUPS.map(function (g) { return groupAt(g, tn, brew, grind); });
    var total = parts.reduce(function (a, b) { return a + b; }, 0);
    return { parts: parts, total: total };
  }
  function rEff(brew) { var c = brewConfigs[brew]; return c.yieldNum / c.tdsNum; }
  function grindNow() { return Math.round(state.targetGrind); }

  function fmtTime(s) {
    if (s < 60) return Math.round(s) + 's';
    var m = Math.floor(s / 60), r = Math.round(s % 60);
    if (r === 60) { m++; r = 0; }
    return m + ':' + (r < 10 ? '0' : '') + r;
  }

  // ---------- SVG helpers ----------
  // Render a readout's fullest state once, keep its height as a floor, then go back to idle.
  function reserve(node, full, back) {
    node.style.minHeight = '';
    full(); var h1 = node.offsetHeight; back(); var h0 = node.offsetHeight;
    node.style.minHeight = Math.max(h0, h1) + 'px';
  }
  function el(tag, attrs, parent) {
    var n = document.createElementNS(NS, tag);
    for (var k in attrs) n.setAttribute(k, attrs[k]);
    if (parent) parent.appendChild(n);
    return n;
  }
  function txt(str, attrs, parent) { var t = el('text', attrs, parent); t.textContent = str; return t; }
  function niceTicks(lo, hi, n) {
    var span = hi - lo, step = Math.pow(10, Math.floor(Math.log10(span / n)));
    var err = span / n / step;
    if (err >= 7.5) step *= 10; else if (err >= 3.5) step *= 5; else if (err >= 1.5) step *= 2;
    var out = [];
    for (var v = Math.ceil(lo / step) * step; v <= hi + 1e-9; v += step) out.push(+v.toFixed(6));
    return out;
  }
  function timeTicks(T) {
    var step = T <= 40 ? 5 : T <= 130 ? 15 : 30;
    var out = []; for (var t = 0; t <= T + 0.01; t += step) out.push(t); return out;
  }

  // ============================================================
  // 1. EXTRACTION OVER THE BREW (stacked area)
  // ============================================================
  function drawExtraction() {
    var host = document.getElementById('labExtraction');
    if (!host) return;
    var W = host.clientWidth || 900, narrow = W < 640;
    var H = narrow ? 320 : 420, padL = 44, padR = narrow ? 12 : 170, padT = 30, padB = 30;
    var pw = W - padL - padR, ph = H - padT - padB;
    var brew = state.activeBrew, c = cfg(), T = c.time3, grind = grindNow();
    var yMax = 28;
    var xs = function (t) { return padL + t / T * pw; };
    var ys = function (v) { return padT + ph - v / yMax * ph; };
    host.innerHTML = '';
    var svg = el('svg', { width: W, height: H, viewBox: '0 0 ' + W + ' ' + H, class: 'lab-svg' + FRESH, role: 'img',
      'aria-label': 'Stacked area chart of extraction yield by compound group over the brew' }, host);

    // phase bands
    var bounds = [0, c.time1, c.time2, c.time3];
    for (var pi = 0; pi < 3; pi++) {
      el('rect', { x: xs(bounds[pi]), y: padT, width: xs(bounds[pi + 1]) - xs(bounds[pi]), height: ph, class: pi % 2 ? 'lab-band alt' : 'lab-band' }, svg);
      txt('Phase ' + (pi + 1) + ' · ' + c.phaseNames[pi], { x: xs(bounds[pi]) + 6, y: padT - 9, class: 'lab-ptitle sm' }, svg);
    }
    // target band (ideal yield 18–22%)
    el('rect', { x: padL, y: ys(22), width: pw, height: ys(18) - ys(22), class: 'lab-target' }, svg);
    txt('Ideal yield 18–22%', { x: padL + 6, y: ys(22) + 12, class: 'lab-fdepth' }, svg);
    // grid
    [0, 5, 10, 15, 20, 25].forEach(function (v) {
      el('line', { x1: padL, x2: padL + pw, y1: ys(v), y2: ys(v), class: v ? 'lab-grid' : 'lab-axis' }, svg);
      txt(v + '%', { x: padL - 6, y: ys(v) + 3, class: 'lab-tick', 'text-anchor': 'end' }, svg);
    });
    timeTicks(T).forEach(function (t) {
      txt(fmtTime(t), { x: xs(t), y: H - 9, class: 'lab-tick', 'text-anchor': t === 0 ? 'start' : t >= T ? 'end' : 'middle' }, svg);
    });

    // hatch patterns (dark lines on the cream band, light lines on the roast band)
    var defs = el('defs', {}, svg);
    [[1, 'rgba(37,20,9,.38)'], [3, 'rgba(243,230,210,.34)']].forEach(function (h) {
      var pat = el('pattern', { id: 'labHatch' + h[0], width: 4, height: 4, patternUnits: 'userSpaceOnUse', patternTransform: 'rotate(45)' }, defs);
      el('line', { x1: 0, y1: 0, x2: 0, y2: 4, stroke: h[1], 'stroke-width': 1.1 }, pat);
    });

    // stacked areas
    var N = 120, cum = [];
    for (var i = 0; i <= N; i++) cum.push(extraction(brew, grind, i / N).parts);
    var base = new Array(N + 1).fill(0);
    GROUPS.forEach(function (g, gi) {
      var top = base.map(function (b, i) { return b + cum[i][gi]; });
      var d = 'M' + xs(0) + ',' + ys(top[0]);
      for (var i = 1; i <= N; i++) d += 'L' + xs(i / N * T).toFixed(1) + ',' + ys(top[i]).toFixed(1);
      for (var j = N; j >= 0; j--) d += 'L' + xs(j / N * T).toFixed(1) + ',' + ys(base[j]).toFixed(1);
      el('path', { d: d + 'Z', class: 'lab-stack s' + (gi + 1), 'data-g': gi }, svg);
      // alternate bands carry a fine hatch so neighbours on the roast ramp stay distinct
      if (gi === 1 || gi === 3) el('path', { d: d + 'Z', class: 'lab-hatch', fill: 'url(#labHatch' + gi + ')', 'data-g': gi }, svg);
      // direct label at the right end
      if (!narrow) {
        var mid = (top[N] + base[N]) / 2;
        el('line', { x1: xs(T) + 2, x2: xs(T) + 10, y1: ys(mid), y2: ys(mid), class: 'lab-leader' }, svg);
        txt(g.name, { x: xs(T) + 14, y: ys(mid) + 3.5, class: 'lab-slabel', 'data-g': gi }, svg);
      }
      base = top;
    });
    // total line
    var dTot = '';
    for (var k = 0; k <= N; k++) dTot += (k ? 'L' : 'M') + xs(k / N * T).toFixed(1) + ',' + ys(base[k]).toFixed(1);
    el('path', { d: dTot, class: 'lab-total draw', pathLength: 1 }, svg);
    var tops = cum.map(function (parts) { var acc = 0; return parts.map(function (v) { acc += v; return acc; }); });
    txt('Total ' + base[N].toFixed(1) + '%', { x: xs(T) - 4, y: ys(base[N]) - 8, class: 'lab-flabel', 'text-anchor': 'end' }, svg);

    // crosshair + compound focus
    var cross = el('g', { style: 'display:none' }, svg);
    var vline = el('line', { y1: padT, y2: padT + ph, class: 'lab-hline' }, cross);
    var dot = el('circle', { r: 4, class: 'lab-dot' }, cross);
    var hit = el('rect', { x: padL, y: padT, width: pw, height: ph, fill: 'transparent', style: 'cursor:crosshair' }, svg);
    var readout = document.getElementById('labExtReadout');
    var lastTn = null;
    function focus(gi) {
      var g = gi == null ? EXT.lock : gi;
      svg.classList.toggle('focusing', g != null);
      svg.querySelectorAll('[data-g]').forEach(function (n) { n.classList.toggle('focus', +n.getAttribute('data-g') === g); });
      var lg = readout.querySelector('.lab-legend');
      if (lg) { lg.classList.toggle('focusing', g != null); lg.querySelectorAll('[data-g]').forEach(function (n) { n.classList.toggle('on', +n.getAttribute('data-g') === g); }); }
    }
    function idle() {
      if (EXT.pinT != null) { setT(EXT.pinT, true); return; }
      cross.style.display = 'none';
      readout.innerHTML = legendHTML();
      wireLegend(); focus(null);
    }
    function wireLegend() {
      readout.querySelectorAll('.lab-legend [data-g]').forEach(function (n) {
        var gi = +n.getAttribute('data-g');
        n.addEventListener('mouseenter', function () { focus(gi); });
        n.addEventListener('mouseleave', function () { focus(null); });
        n.addEventListener('click', function () { EXT.lock = EXT.lock === gi ? null : gi; focus(null); });
      });
    }
    function setT(tn, external) {
      lastTn = tn;
      var ex = extraction(brew, grind, tn);
      cross.style.display = '';
      vline.setAttribute('x1', xs(tn * T)); vline.setAttribute('x2', xs(tn * T));
      dot.setAttribute('cx', xs(tn * T)); dot.setAttribute('cy', ys(ex.total));
      var tds = ex.total / rEff(brew), g = EXT.hover != null ? EXT.hover : EXT.lock;
      readout.innerHTML = (EXT.pinT != null ? '<span class="lab-pin">Pinned</span>' : '') + '<span><b>' + fmtTime(tn * T) + '</b></span><span>Yield <b>' + ex.total.toFixed(1) + '%</b></span>' +
        '<span>TDS if stopped here <b>' + tds.toFixed(tds < 3 ? 2 : 1) + '%</b></span>' +
        (g != null
          ? '<span><i class="sw s' + (g + 1) + '"></i>' + GROUPS[g].name + ' <b>' + ex.parts[g].toFixed(2) + '% of dose</b></span><span><b>' + Math.round(ex.parts[g] / GROUPS[g].emax * 100) + '%</b> of what it can give</span><span><b>' + Math.round(ex.parts[g] / ex.total * 100 || 0) + '%</b> of the cup</span>'
          : GROUPS.map(function (gg, gi) { return '<span><i class="sw s' + (gi + 1) + '"></i>' + gg.name + ' <b>' + Math.round(ex.parts[gi] / ex.total * 100 || 0) + '%</b></span>'; }).join(''));
      if (!external && LINK.trace) LINK.trace(tn);
    }
    function move(e) {
      var r = svg.getBoundingClientRect();
      var cx = (e.touches ? e.touches[0].clientX : e.clientX) - r.left, cy = (e.touches ? e.touches[0].clientY : e.clientY) - r.top;
      var tn = Math.max(0, Math.min(1, (cx - padL) / pw));
      // which band is under the pointer?
      var idx = Math.round(tn * N), v = (padT + ph - cy) / ph * yMax, gi = null;
      for (var k = 0; k < GROUPS.length; k++) { if (v <= tops[idx][k]) { gi = k; break; } }
      EXT.hover = gi; focus(gi);
      if (EXT.pinT == null) setT(tn);
      else setT(EXT.pinT, true);
    }
    hit.addEventListener('mousemove', move);
    hit.addEventListener('touchmove', function (e) { move(e); e.preventDefault(); }, { passive: false });
    hit.addEventListener('mouseleave', function () { EXT.hover = null; idle(); if (LINK.trace && EXT.pinT == null) LINK.trace(null); });
    hit.addEventListener('click', function () {
      if (EXT.pinT != null) { EXT.pinT = null; EXT.lock = null; svg.classList.remove('lab-pinned'); if (lastTn != null) setT(lastTn); return; }
      EXT.pinT = lastTn; EXT.lock = EXT.hover; svg.classList.add('lab-pinned'); setT(EXT.pinT, true); focus(null);
    });
    svg.querySelectorAll('.lab-slabel[data-g]').forEach(function (n) {
      var gi = +n.getAttribute('data-g');
      n.addEventListener('mouseenter', function () { EXT.hover = gi; focus(gi); });
      n.addEventListener('mouseleave', function () { EXT.hover = null; focus(null); });
      n.addEventListener('click', function () { EXT.lock = EXT.lock === gi ? null : gi; focus(null); });
    });
    reserve(readout, function () { setT(1, true); }, idle);
    LINK.ext = function (tn) { if (EXT.pinT != null) return; if (tn == null) idle(); else setT(tn, true); };
    if (EXT.pinT != null) svg.classList.add('lab-pinned');
    idle();
  }
  var EXT = { pinT: null, lock: null, hover: null };
  var LINK = { ext: null, trace: null };
  function legendHTML() {
    return '<span class="lab-legend">' + GROUPS.map(function (g, gi) {
      return '<span data-g="' + gi + '"><i class="sw s' + (gi + 1) + '"></i>' + g.name + '</span>';
    }).join('') + '</span>';
  }

  // ============================================================
  // 2. BREWING CONTROL CHART
  // ============================================================
  function drawControl() {
    var host = document.getElementById('labControl');
    if (!host) return;
    var W = host.clientWidth || 420, H = 380, padL = 48, padR = 16, padT = 28, padB = 36;
    var pw = W - padL - padR, ph = H - padT - padB;
    var brew = state.activeBrew, isEsp = brew === 'espresso';
    var x0 = 14, x1 = 26;
    var y0 = isEsp ? 6 : 0.9, y1 = isEsp ? 14 : 1.8;
    var tgt = isEsp ? [8, 12] : [1.15, 1.35];
    var xs = function (v) { return padL + (v - x0) / (x1 - x0) * pw; };
    var ys = function (v) { return padT + ph - (v - y0) / (y1 - y0) * ph; };
    host.innerHTML = '';
    var svg = el('svg', { width: W, height: H, viewBox: '0 0 ' + W + ' ' + H, class: 'lab-svg' + FRESH, role: 'img',
      'aria-label': 'Brewing control chart: strength against extraction yield' }, host);
    var clip = el('clipPath', { id: 'ccClip' }, el('defs', {}, svg));
    el('rect', { x: padL, y: padT, width: pw, height: ph }, clip);
    // target box
    el('rect', { x: xs(18), y: ys(tgt[1]), width: xs(22) - xs(18), height: ys(tgt[0]) - ys(tgt[1]), class: 'lab-target box' }, svg);
    txt('Ideal', { x: xs(18) + 6, y: ys(tgt[1]) + 13, class: 'lab-flabel' }, svg);
    // region labels
    var rl = [['Strong · sour', x0 + 0.3, y1, 'start', 14], ['Strong · bitter', x1 - 0.3, y1, 'end', 14],
      ['Weak · sour', x0 + 0.3, y0, 'start', -6], ['Weak · bitter', x1 - 0.3, y0, 'end', -6]];
    rl.forEach(function (r) { txt(r[0], { x: xs(r[1]), y: ys(r[2]) + r[4], class: 'lab-region', 'text-anchor': r[3] }, svg); });
    // grid + ticks
    [16, 18, 20, 22, 24].forEach(function (v) {
      el('line', { x1: xs(v), x2: xs(v), y1: padT, y2: padT + ph, class: 'lab-grid' }, svg);
      txt(v + '%', { x: xs(v), y: H - 18, class: 'lab-tick', 'text-anchor': 'middle' }, svg);
    });
    txt('Extraction yield', { x: padL + pw, y: H - 3, class: 'lab-punit', 'text-anchor': 'end' }, svg);
    niceTicks(y0, y1, 4).forEach(function (v) {
      el('line', { x1: padL, x2: padL + pw, y1: ys(v), y2: ys(v), class: 'lab-grid' }, svg);
      txt(v + '%', { x: padL - 6, y: ys(v) + 3, class: 'lab-tick', 'text-anchor': 'end' }, svg);
    });
    txt('Strength (TDS)', { x: padL, y: padT - 12, class: 'lab-punit' }, svg);
    // brew-ratio lines: TDS = EY / R
    var Rs = isEsp ? [1.5, 2, 2.5, 3] : [12, 14, 16, 18];
    var gr = el('g', { 'clip-path': 'url(#ccClip)' }, svg);
    Rs.forEach(function (R) {
      el('line', { x1: xs(x0), y1: ys(x0 / R), x2: xs(x1), y2: ys(x1 / R), class: 'lab-iso' }, gr);
      var lx = Math.min(x1 - 0.2, y1 * R - 0.2), ly = lx / R;
      if (ly > y0 && ly < y1 - (y1 - y0) * 0.1) txt('1:' + R, { x: xs(lx) - 3, y: ys(ly) - 4, class: 'lab-tick', 'text-anchor': 'end' }, gr);
    });
    // the four grinds for this method, joined
    var R = rEff(brew), pts = GRIND_NAMES.map(function (n, gi) {
      var ey = extraction(brew, gi, 1).total; return { gi: gi, ey: ey, tds: ey / R };
    });
    el('path', { d: pts.map(function (p, i) { return (i ? 'L' : 'M') + xs(p.ey).toFixed(1) + ',' + ys(p.tds).toFixed(1); }).join(''), class: 'lab-path' }, svg);
    var cur = grindNow();
    var tip = document.getElementById('labControlTip');
    pts.forEach(function (p) {
      var on = p.gi === cur;
      var cx = Math.max(padL + 4, Math.min(padL + pw - 4, xs(p.ey))), cy = Math.max(padT + 4, Math.min(padT + ph - 4, ys(p.tds)));
      var dEl = el('circle', { cx: cx, cy: cy, r: on ? 6.5 : 4.5, class: on ? 'lab-feat on' : 'lab-feat' }, svg);
      txt(GRIND_NAMES[p.gi], { x: cx + 9, y: cy + (p.gi % 2 ? 13 : -7), class: on ? 'lab-flabel' : 'lab-fdepth' }, svg);
      var hitc = el('circle', { cx: cx, cy: cy, r: 14, fill: 'transparent', style: 'cursor:pointer' }, svg);
      hitc.addEventListener('mouseenter', function () {
        tip.innerHTML = '<span><b>' + GRIND_NAMES[p.gi] + '</b></span><span>Yield <b>' + p.ey.toFixed(1) + '%</b></span><span>TDS <b>' + p.tds.toFixed(isEsp ? 1 : 2) + '%</b></span><span>' + verdict(p.ey, p.tds, tgt) + '</span>';
      });
      hitc.addEventListener('mouseleave', ctlIdle);
      hitc.addEventListener('click', function () {
        var b = document.querySelector('#grindGroup .gbtn[data-grind="' + p.gi + '"]'); if (b) b.click();
      });
      void dEl;
    });
    function ctlIdle() {
      var p = pts[cur];
      tip.innerHTML = '<span>Your grind: <b>' + GRIND_NAMES[cur] + '</b></span><span>Yield <b>' + p.ey.toFixed(1) + '%</b></span><span>TDS <b>' + p.tds.toFixed(isEsp ? 1 : 2) + '%</b></span><span>' + verdict(p.ey, p.tds, tgt) + '</span>';
    }
    ctlIdle();
  }
  function verdict(ey, tds, tgt) {
    var e = ey < 18 ? 'under-extracted' : ey > 22 ? 'over-extracted' : 'balanced';
    var s = tds < tgt[0] ? 'weak' : tds > tgt[1] ? 'strong' : 'in range';
    return e === 'balanced' && s === 'in range' ? '<b>In the ideal box</b>' : '<b>' + s.charAt(0).toUpperCase() + s.slice(1) + ', ' + e + '</b>';
  }

  // ============================================================
  // 3. GRIND PARTICLE SIZE DISTRIBUTION
  // ============================================================
  var MODE_UM = [260, 400, 620, 950], FINES = [0.2, 0.16, 0.13, 0.1];
  function psd(gi, d) {
    var main = Math.exp(-Math.pow(Math.log(d / MODE_UM[gi]) / 0.36, 2) / 2);
    var fines = Math.exp(-Math.pow(Math.log(d / 45) / 0.55, 2) / 2);
    return (1 - FINES[gi]) * main + FINES[gi] * 1.6 * fines;
  }
  function surfaceIndex(gi) {
    var s = 0, w = 0;
    for (var l = 0; l <= 200; l++) { var d = Math.pow(10, 1 + l / 200 * 2.4), v = psd(gi, d); s += v / d; w += v; }
    return s / w;
  }
  function drawPSD() {
    var host = document.getElementById('labPSD');
    if (!host) return;
    var W = host.clientWidth || 420, H = 380, padL = 14, padR = 14, padT = 26, padB = 36;
    var pw = W - padL - padR, ph = H - padT - padB;
    var lo = 1, hi = 3.4; // log10 microns: 10 µm to 2.5 mm
    var xs = function (d) { return padL + (Math.log10(d) - lo) / (hi - lo) * pw; };
    var ys = function (v) { return padT + ph - v / 1.05 * ph; };
    var cur = grindNow();
    host.innerHTML = '';
    var svg = el('svg', { width: W, height: H, viewBox: '0 0 ' + W + ' ' + H, class: 'lab-svg' + FRESH, role: 'img',
      'aria-label': 'Particle size distribution for the four grind settings' }, host);
    [10, 30, 100, 300, 1000].forEach(function (d) {
      el('line', { x1: xs(d), x2: xs(d), y1: padT, y2: padT + ph, class: 'lab-grid' }, svg);
      txt(d >= 1000 ? d / 1000 + ' mm' : d + ' µm', { x: xs(d), y: H - 18, class: 'lab-tick', 'text-anchor': d === 10 ? 'start' : 'middle' }, svg);
    });
    txt('Particle size (log)', { x: padL + pw, y: H - 3, class: 'lab-punit', 'text-anchor': 'end' }, svg);
    el('line', { x1: padL, x2: padL + pw, y1: padT + ph, y2: padT + ph, class: 'lab-axis' }, svg);
    var order = [0, 1, 2, 3].filter(function (g) { return g !== cur; }).concat([cur]);
    order.forEach(function (gi) {
      var d = '';
      for (var l = 0; l <= 160; l++) { var um = Math.pow(10, lo + l / 160 * (hi - lo)); d += (l ? 'L' : 'M') + xs(um).toFixed(1) + ',' + ys(psd(gi, um)).toFixed(1); }
      if (gi === cur) el('path', { d: d + 'L' + xs(Math.pow(10, hi)) + ',' + ys(0) + 'L' + xs(Math.pow(10, lo)) + ',' + ys(0) + 'Z', class: 'lab-area' }, svg);
      el('path', gi === cur ? { d: d, class: 'lab-line draw', pathLength: 1 } : { d: d, class: 'lab-ghost', 'data-g': gi }, svg);
      if (gi !== cur) {
        var ch = el('path', { d: d, class: 'lab-curvehit' }, svg);
        ch.addEventListener('mouseenter', function () {
          svg.querySelector('.lab-ghost[data-g="' + gi + '"]').classList.add('hot');
          document.getElementById('labPSDTip').innerHTML = '<span><b>' + GRIND_NAMES[gi] + '</b> &middot; peak ' + MODE_UM[gi] + ' \u00b5m &middot; fines ' + Math.round(FINES[gi] * 100) + '% &middot; surface area ' + (surfaceIndex(gi) / surfaceIndex(2)).toFixed(2) + '\u00d7 medium</span>';
        });
        ch.addEventListener('mouseleave', function () { svg.querySelectorAll('.lab-ghost.hot').forEach(function (n) { n.classList.remove('hot'); }); psdIdle(); });
        ch.addEventListener('click', function () { var b = document.querySelector('#grindGroup .gbtn[data-grind="' + gi + '"]'); if (b) b.click(); });
      }
      var px = xs(MODE_UM[gi]), py = ys(psd(gi, MODE_UM[gi]));
      txt(GRIND_NAMES[gi], { x: px, y: py - 7, class: gi === cur ? 'lab-flabel' : 'lab-fdepth', 'text-anchor': 'middle' }, svg);
    });
    txt('Fines', { x: xs(45), y: ys(psd(cur, 45)) - 8, class: 'lab-fdepth', 'text-anchor': 'middle' }, svg);
    function psdIdle() {
    var si = surfaceIndex(cur) / surfaceIndex(2);
    document.getElementById('labPSDTip').innerHTML = '<span>Peak <b>' + MODE_UM[cur] + ' µm</b></span><span>Fines <b>' + Math.round(FINES[cur] * 100) + '%</b> of mass</span><span>Surface area <b>' + si.toFixed(2) + '×</b> medium</span>';
    }
    psdIdle();
  }

  // ============================================================
  // 4. BREW TRACE: water in vs coffee out, plus pressure or temperature
  // ============================================================
  function smooth(a, b, x) { var t = Math.max(0, Math.min(1, (x - a) / (b - a))); return t * t * (3 - 2 * t); }
  function trace(brew, grind, t) {
    var c = brewConfigs[brew], dose = parseFloat(c.dose), T = c.time3;
    var slow = [1.25, 1, 0.85, 0.7][grind];
    if (brew === 'espresso') {
      var t0 = 6.5 * slow, out = 2 * dose * Math.pow(smooth(t0, T, t), 1.05);
      var inn = 1.1 * dose * smooth(0, t0, t) + out;
      var p = t < 5 ? 3 * smooth(0, 3, t) : t < 8 ? 3 + 6 * smooth(5, 8, t) : 9 - 2 * smooth(20, T, t) * (1.2 - 0.2 * slow);
      return { inn: inn, out: out, aux: p };
    }
    var water = Math.round(dose * parseFloat(c.ratio.split(':')[1]));
    var ret = 2 * dose, Tamb = 22;
    if (brew === 'pourover') {
      var inP = 45 * smooth(0, 10, t) + (water * 0.6 - 45) * smooth(45, 75, t) + (water * 0.4) * smooth(90, 120, t);
      var outP = (water - ret) * Math.pow(smooth(20, T * (0.92 + 0.08 * slow), t), 1.15);
      return { inn: inP, out: Math.min(outP, Math.max(0, inP - ret * 0.4)), aux: Tamb + (92 - Tamb) * Math.exp(-t / 900) - 4 * smooth(120, T, t) };
    }
    if (brew === 'aeropress') {
      return { inn: water * smooth(0, 10, t), out: 6 * smooth(10, 60, t) + (water - ret - 6) * smooth(90, T, t), aux: Tamb + (85 - Tamb) * Math.exp(-t / 420) };
    }
    return { inn: water * smooth(0, 8, t), out: (water - ret) * smooth(T - 15, T, t), aux: Tamb + (94 - Tamb) * Math.exp(-t / 700) };
  }
  function drawTrace() {
    var host = document.getElementById('labTrace');
    if (!host) return;
    var W = host.clientWidth || 900, narrow = W < 640;
    var padL = 48, padR = narrow ? 12 : 130, padT = 16, gap = 40, h1 = 250, h2 = 100, padB = 28;
    var H = padT + h1 + gap + h2 + padB, pw = W - padL - padR;
    var brew = state.activeBrew, c = cfg(), T = c.time3, grind = grindNow(), isEsp = brew === 'espresso';
    var N = 160, S = [];
    for (var i = 0; i <= N; i++) S.push(trace(brew, grind, i / N * T));
    var gMax = 0; S.forEach(function (s) { gMax = Math.max(gMax, s.inn, s.out); });
    var gt = niceTicks(0, gMax * 1.05, 4), gStep = gt[1] - gt[0];
    gMax = Math.ceil(gMax * 1.05 / gStep) * gStep;
    var aLo = isEsp ? 0 : 60, aHi = isEsp ? 10 : 96;
    var xs = function (t) { return padL + t / T * pw; };
    var y1 = function (g) { return padT + h1 - g / gMax * h1; };
    var top2 = padT + h1 + gap;
    var y2 = function (v) { return top2 + h2 - (v - aLo) / (aHi - aLo) * h2; };
    host.innerHTML = '';
    var svg = el('svg', { width: W, height: H, viewBox: '0 0 ' + W + ' ' + H, class: 'lab-svg' + FRESH, role: 'img',
      'aria-label': 'Water in and coffee out over the brew, with ' + (isEsp ? 'pump pressure' : 'slurry temperature') }, host);
    // phase dividers
    [c.time1, c.time2].forEach(function (t) {
      el('line', { x1: xs(t), x2: xs(t), y1: padT, y2: top2 + h2, class: 'lab-divider' }, svg);
    });
    // top chart grid
    niceTicks(0, gMax, 4).forEach(function (g) {
      el('line', { x1: padL, x2: padL + pw, y1: y1(g), y2: y1(g), class: g ? 'lab-grid' : 'lab-axis' }, svg);
      txt(g + ' g', { x: padL - 6, y: y1(g) + 3, class: 'lab-tick', 'text-anchor': 'end' }, svg);
    });
    function line(key, ys) { return S.map(function (s, i) { return (i ? 'L' : 'M') + xs(i / N * T).toFixed(1) + ',' + ys(s[key]).toFixed(1); }).join(''); }
    el('path', { d: line('inn', y1), class: 'lab-line2' }, svg);
    el('path', { d: line('out', y1), class: 'lab-line draw', pathLength: 1 }, svg);
    var last = S[N];
    if (!narrow) {
      txt('Water in ' + Math.round(last.inn) + ' g', { x: xs(T) + 8, y: y1(last.inn) + 3, class: 'lab-slabel' }, svg);
      txt('Coffee out ' + Math.round(last.out) + ' g', { x: xs(T) + 8, y: y1(last.out) + 3 + (Math.abs(y1(last.inn) - y1(last.out)) < 14 ? 12 : 0), class: 'lab-slabel' }, svg);
    }
    // bottom strip
    niceTicks(aLo, aHi, 2).forEach(function (v) {
      el('line', { x1: padL, x2: padL + pw, y1: y2(v), y2: y2(v), class: 'lab-grid' }, svg);
      txt(v + (isEsp ? ' bar' : '°'), { x: padL - 6, y: y2(v) + 3, class: 'lab-tick', 'text-anchor': 'end' }, svg);
    });
    el('line', { x1: padL, x2: padL + pw, y1: top2 + h2, y2: top2 + h2, class: 'lab-axis' }, svg);
    el('path', { d: line('aux', y2), class: 'lab-line3' }, svg);
    txt(isEsp ? 'Pump pressure' : 'Slurry temperature', { x: padL, y: top2 - 8, class: 'lab-ptitle sm' }, svg);
    timeTicks(T).forEach(function (t) {
      txt(fmtTime(t), { x: xs(t), y: H - 8, class: 'lab-tick', 'text-anchor': t === 0 ? 'start' : t >= T ? 'end' : 'middle' }, svg);
    });
    // crosshair
    var cross = el('g', { style: 'display:none' }, svg);
    var vl = el('line', { y1: padT, y2: top2 + h2, class: 'lab-hline' }, cross);
    var d1 = el('circle', { r: 4, class: 'lab-dot alt' }, cross), d2 = el('circle', { r: 4, class: 'lab-dot' }, cross), d3 = el('circle', { r: 4, class: 'lab-dot alt2' }, cross);
    var hit = el('rect', { x: padL, y: padT, width: pw, height: top2 + h2 - padT, fill: 'transparent' }, svg);
    var tip = document.getElementById('labTraceTip');
    function idle() { tip.innerHTML = '<span class="lab-legend"><span><i class="ln l2"></i>Water in</span><span><i class="ln"></i>Coffee out</span><span><i class="ln l3"></i>' + (isEsp ? 'Pressure' : 'Temperature') + '</span></span>'; }
    var phaseIdx = function (t) { return t < c.time1 ? 1 : t < c.time2 ? 2 : 3; };
    function setT(tn, external) {
      if (tn == null) { cross.style.display = 'none'; idle(); return; }
      var s = trace(brew, grind, tn * T), x = xs(tn * T);
      cross.style.display = '';
      vl.setAttribute('x1', x); vl.setAttribute('x2', x);
      d1.setAttribute('cx', x); d1.setAttribute('cy', y1(s.inn));
      d2.setAttribute('cx', x); d2.setAttribute('cy', y1(s.out));
      d3.setAttribute('cx', x); d3.setAttribute('cy', y2(s.aux));
      var ph = phaseIdx(tn * T);
      tip.innerHTML = '<span><b>' + fmtTime(tn * T) + '</b> &middot; Phase ' + ph + ' (' + c.phaseNames[ph - 1] + ')</span><span>Water in <b>' + Math.round(s.inn) + ' g</b></span><span>Coffee out <b>' + Math.round(s.out) + ' g</b></span><span>Held in grounds <b>' + Math.max(0, Math.round(s.inn - s.out)) + ' g</b></span><span>' +
        (isEsp ? 'Pressure <b>' + s.aux.toFixed(1) + ' bar</b>' : 'Slurry <b>' + s.aux.toFixed(0) + '°C</b>') + '</span>';
      if (!external && LINK.ext) LINK.ext(tn);
    }
    function move(e) {
      var r = svg.getBoundingClientRect();
      var tn = Math.max(0, Math.min(1, ((e.touches ? e.touches[0].clientX : e.clientX) - r.left - padL) / pw));
      setT(tn);
    }
    hit.addEventListener('mousemove', move);
    hit.addEventListener('touchmove', function (e) { move(e); e.preventDefault(); }, { passive: false });
    hit.addEventListener('mouseleave', function () { cross.style.display = 'none'; idle(); if (LINK.ext) LINK.ext(null); });
    hit.addEventListener('click', function () {
      var a = document.getElementById('labExtraction'); if (a) a.scrollIntoView({ behavior: 'smooth', block: 'center' });
    });
    LINK.trace = function (tn) { setT(tn, true); };
    reserve(tip, function () { setT(1, true); cross.style.display = 'none'; }, idle);
    idle();
  }

  // ============================================================
  // INSPECTOR (side panel on phase click)
  // ============================================================
  var openPhase = 0;
  function openInspector(ph) {
    var box = document.getElementById('inspector');
    if (!box || !ph) return;
    openPhase = ph;
    var brew = state.activeBrew, c = cfg(), info = c.phaseInfo[ph], grind = grindNow(), T = c.time3;
    var b = [0, c.time1, c.time2, c.time3], a0 = b[ph - 1] / T, a1 = b[ph] / T;
    var e0 = extraction(brew, grind, a0), e1 = extraction(brew, grind, a1);
    var gained = e1.parts.map(function (v, i) { return v - e0.parts[i]; });
    var gainedTot = e1.total - e0.total;
    var bar = '<div class="insp-bar">' + gained.map(function (v, i) {
      return '<span class="s' + (i + 1) + '" style="flex:' + Math.max(0.001, v).toFixed(3) + '" title="' + GROUPS[i].name + '"></span>';
    }).join('') + '</div>';
    var rows = gained.map(function (v, i) { return { i: i, v: v }; }).sort(function (x, y) { return y.v - x.v; });
    var parts = title(info.title);
    box.innerHTML =
      '<button class="insp-close" aria-label="Close inspector"><span class="material-symbols-outlined">close</span></button>' +
      '<div class="eyebrow">Phase ' + ph + ' &middot; ' + fmtTime(b[ph - 1]) + '–' + fmtTime(b[ph]) + ' &middot; ' + BREW_NAMES[brew] + '</div>' +
      '<h3>' + parts[1] + '</h3>' +
      '<p class="insp-sub">' + GRIND_NAMES[grind] + ' grind</p>' +
      '<dl class="insp-metrics">' +
        '<div><dt>Extracted in this phase</dt><dd>' + gainedTot.toFixed(1) + '% of the dose</dd></div>' +
        '<div><dt>Running yield at end</dt><dd>' + e1.total.toFixed(1) + '%</dd></div>' +
        '<div><dt>Share of the final cup</dt><dd>' + Math.round(gainedTot / extraction(brew, grind, 1).total * 100) + '%</dd></div>' +
      '</dl>' +
      '<div class="insp-label">What dissolved</div>' + bar +
      '<ul class="insp-break">' + rows.map(function (r) {
        return '<li><i class="sw s' + (r.i + 1) + '"></i>' + GROUPS[r.i].name + '<b>' + Math.round(r.v / gainedTot * 100) + '%</b></li>';
      }).join('') + '</ul>' +
      '<ul class="insp-items">' + info.items.slice(0, 3).map(function (t) { return '<li>' + t + '</li>'; }).join('') + '</ul>' +
      '<a href="#lab" class="insp-link">See the full extraction curve <span class="material-symbols-outlined">south</span></a>';
    box.classList.add('open');
    document.body.classList.add('inspector-open');
    box.querySelector('.insp-close').addEventListener('click', closeInspector);
  }
  function title(t) { var p = t.split(' — '); return [p[0], p[1] || p[0]]; }
  function closeInspector() {
    var box = document.getElementById('inspector');
    openPhase = 0;
    if (box) box.classList.remove('open');
    document.body.classList.remove('inspector-open');
  }

  // ============================================================
  // WIRING
  // ============================================================
  var FRESH = '';
  function drawAll(fresh) {
    FRESH = fresh ? ' fresh' : '';
    var n = document.getElementById('labBrewName');
    if (n) n.textContent = BREW_NAMES[state.activeBrew] + ', ' + GRIND_NAMES[grindNow()].toLowerCase() + ' grind';
    var cap = document.getElementById('labControlCaption');
    if (cap) cap.textContent = state.activeBrew === 'espresso'
      ? 'Espresso target: 18–22% yield at 8–12% TDS. Dots show where each grind lands at a fixed 1:2 ratio; click one to switch.'
      : 'Filter target (SCA): 18–22% yield at 1.15–1.35% TDS. Dots show where each grind lands at this method’s ratio; click one to switch.';
    drawExtraction(); drawControl(); drawPSD(); drawTrace();
    if (openPhase) openInspector(openPhase);
  }
  var lastKey = '';
  function watch() {
    var key = state.activeBrew + '|' + grindNow() + '|' + state.isDark;
    if (key !== lastKey) { var first = !lastKey; lastKey = key; drawAll(!first); }
    requestAnimationFrame(watch);
  }
  function init() {
    var canvas = document.getElementById('extraction');
    canvas.addEventListener('click', function () {
      if (typeof tour !== 'undefined' && tour.active) return;
      if (state.hoveredPhase > 0) {
        openInspector(state.hoveredPhase);
        var pt = document.getElementById('phaseTooltip'); if (pt) pt.classList.remove('visible');
      } else closeInspector();
    });
    document.addEventListener('keydown', function (e) { if (e.key === 'Escape') closeInspector(); });
    var rt;
    window.addEventListener('resize', function () { clearTimeout(rt); rt = setTimeout(function () { drawAll(false); }, 120); });
    if (document.fonts && document.fonts.ready) document.fonts.ready.then(function () { drawAll(false); });
    setupReveal();
    watch();
  }
  function setupReveal() {
    var lab = document.getElementById('lab');
    if (!lab || !('IntersectionObserver' in window) || window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    lab.classList.add('lab-reveal');
    var io = new IntersectionObserver(function (entries) {
      entries.forEach(function (e) { if (e.isIntersecting) { var row = e.target.parentElement && e.target.parentElement.classList.contains('lab-row') ? e.target.parentElement.children : [e.target]; Array.prototype.forEach.call(row, function (n) { n.classList.add('in'); io.unobserve(n); }); } });
    }, { threshold: 0.15, rootMargin: '0px 0px -6% 0px' });
    lab.querySelectorAll('.lab-head, .lab-card').forEach(function (n) { io.observe(n); });
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init); else init();
  window.espressoLab = { extraction: extraction, openInspector: openInspector, closeInspector: closeInspector };
})();
