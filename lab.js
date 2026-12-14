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
    var H = narrow ? 248 : 328, padL = 44, padR = narrow ? 12 : 170, padT = 30, padB = 30;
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
      txt(narrow ? '0'+(pi+1) : '0'+(pi+1)+'  /  '+c.phaseNames[pi], { x: xs(bounds[pi]) + 3, y: padT - 9, class: 'lab-ptitle sm' }, svg);
    }
    // target band (ideal yield 18–22%)
    el('rect', { x: padL, y: ys(22), width: pw, height: ys(18) - ys(22), class: 'lab-target' }, svg);
    txt('18–22% reference', { x: padL + 6, y: ys(22) + 12, class: 'lab-fdepth' }, svg);
    // grid
    [0, 5, 10, 15, 20, 25].forEach(function (v) {
      el('line', { x1: padL, x2: padL + pw, y1: ys(v), y2: ys(v), class: v ? 'lab-grid' : 'lab-axis' }, svg);
      txt(v + '%', { x: padL - 6, y: ys(v) + 3, class: 'lab-tick', 'text-anchor': 'end' }, svg);
    });
    timeTicks(T).filter((t,i,a)=>i===a.length-1||!narrow||i%2===0&&i<a.length-2).forEach(function (t) {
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
    let lock=null;
    readout.innerHTML='<div class="cx-total"></div><div class="cx-legend">'+GROUPS.map((g,i)=>'<button type="button" aria-pressed="false"><i class="sw s'+(i+1)+'"></i>'+g.name+' <b></b></button>').join('')+'</div>';
    const labels=readout.querySelectorAll('button'),values=readout.querySelectorAll('b');
    function focus(group){
      let active=group==null?lock:group;
      svg.classList.toggle('focusing',active!=null);
      svg.querySelectorAll('[data-g]').forEach(n=>n.classList.toggle('focus',+n.dataset.g===active));
      labels.forEach((b,i)=>{b.setAttribute('aria-pressed',lock===i);b.classList.toggle('dim',active!=null&&active!==i)});
    }
    function wire(b,i){
      b.onmouseenter=()=>focus(i);b.onmouseleave=()=>focus(null);
      b.onclick=()=>{lock=lock===i?null:i;focus(null)};
    }
    labels.forEach(wire);
    svg.querySelectorAll('.lab-slabel[data-g]').forEach(n=>wire(n,+n.dataset.g));
    LINK.ext=tn=>{
      const ex=extraction(brew,grind,tn);
      cross.style.display='';
      vline.setAttribute('x1',xs(tn*T));vline.setAttribute('x2',xs(tn*T));
      dot.setAttribute('cx',xs(tn*T));dot.setAttribute('cy',ys(ex.total));
      const total=ex.total*parseFloat(c.dose)/100;
      readout.firstChild.textContent=(pinned&&!running?'Held  ·  ':'')+clock(tn*T)+'  ·  '+ex.total.toFixed(1)+'% yield  ·  '+total.toFixed(2)+' g dissolved';
      values.forEach((b,i)=>b.textContent=(ex.parts[i]*parseFloat(c.dose)/100).toFixed(2)+' g');
    };
    bindChart(hit,svg,padL,pw,(t,cy)=>{
      if(t==null){focus(null);return}
      const height=(padT+ph-cy)/ph*yMax;
      const gi=tops[Math.round(t*N)].findIndex(v=>height<=v);
      focus(gi<0?null:gi);
    });
  }
  const LINK={};
  // ============================================================
  // 2. BREWING CONTROL CHART
  // ============================================================
  function drawControl() {
    var host = document.getElementById('labControl');
    if (!host) return;
    var W = host.clientWidth || 420, H = W<370?245:306, padL = 48, padR = 16, padT = 28, padB = 36;
    var pw = W - padL - padR, ph = H - padT - padB;
    var brew = state.activeBrew, isEsp = brew === 'espresso';
    var x0 = 13, x1 = 27;
    var y0 = isEsp ? 6 : 0.8, y1 = isEsp ? 14 : 1.95;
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
      if (W>351 && ly > y0 && ly < y1 - (y1 - y0) * 0.1) txt('1:' + R, { x: xs(lx) - 3, y: ys(ly) - 4, class: 'lab-tick', 'text-anchor': 'end' }, gr);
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
      if(on){
        el('circle',{cx,cy,r:11,fill:'none',stroke:'var(--primary)',opacity:'.52'},svg);
        const above=cy>padT+40;
        txt(GRIND_NAMES[cur],{x:cx+(above?-12:12),y:cy+(above?-20:25),'text-anchor':above?'end':'start',class:'lab-flabel'},svg);
      }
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
      tip.innerHTML = '<span><b>' + GRIND_NAMES[cur] + '</b></span><span>Yield <b>' + p.ey.toFixed(1) + '%</b></span><span>TDS <b>' + p.tds.toFixed(isEsp ? 1 : 2) + '%</b></span><span>' + verdict(p.ey, p.tds, tgt) + '</span>';
    }
    ctlIdle();
  }
  function verdict(ey, tds, tgt) {
    var e = ey < 18 ? 'under-extracted' : ey > 22 ? 'over-extracted' : 'balanced';
    var s = tds < tgt[0] ? 'weak' : tds > tgt[1] ? 'strong' : 'in range';
    return e === 'balanced' && s === 'in range' ? '<b>Within reference</b>' : '<b>' + s.charAt(0).toUpperCase() + s.slice(1) + ', ' + e + '</b>';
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
    var W = host.clientWidth || 420, H = W<370?245:306, padL = 14, padR = 14, padT = 26, padB = 36;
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
      if (gi === cur) el('path', { 'pointer-events':'none', d: d + 'L' + xs(Math.pow(10, hi)) + ',' + ys(0) + 'L' + xs(Math.pow(10, lo)) + ',' + ys(0) + 'Z', class: 'lab-area' }, svg);
      el('path', gi === cur ? { d: d, class: 'lab-line draw', pathLength: 1 } : { d: d, class: 'lab-ghost', 'data-g': gi }, svg);
      if (gi !== cur) {
        var ch = el('path', { d: d, class: 'lab-curvehit' }, svg);
        ch.addEventListener('mouseenter', function () {
          svg.querySelector('.lab-ghost[data-g="' + gi + '"]').classList.add('hot');
          document.getElementById('labPSDTip').innerHTML = '<span><b>' + GRIND_NAMES[gi] + '</b> &middot; peak ' + MODE_UM[gi] + ' \u00b5m &middot; surface index ' + (surfaceIndex(gi) / surfaceIndex(2)).toFixed(2) + '\u00d7 medium</span>';
        });
        ch.addEventListener('mouseleave', function () { svg.querySelectorAll('.lab-ghost.hot').forEach(function (n) { n.classList.remove('hot'); }); psdIdle(); });
        ch.addEventListener('click', function () { var b = document.querySelector('#grindGroup .gbtn[data-grind="' + gi + '"]'); if (b) b.click(); });
      }
      var px = xs(MODE_UM[gi]), py = ys(psd(gi, MODE_UM[gi]));
      if(gi===cur){
        el('circle',{cx:px,cy:py,r:4.5,class:'lab-dot'},svg);
        txt(MODE_UM[gi]+' µm',{x:px,y:py-13,class:'lab-flabel','text-anchor':'middle'},svg);
      }
    });
    txt('Relative amount',{x:padL,y:13,class:'lab-punit'},svg);
    txt('Fines', { x: xs(45), y: ys(psd(cur, 45)) - 8, class: 'lab-fdepth', 'text-anchor': 'middle' }, svg);
    function psdIdle() {
    var si = surfaceIndex(cur) / surfaceIndex(2);
    document.getElementById('labPSDTip').innerHTML = '<span>Peak <b>' + MODE_UM[cur] + ' µm</b></span><span>Surface index <b>' + si.toFixed(2) + '×</b> medium</span>';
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
      // The pump cuts out as the stream breaks and residual drops drain.
      p *= 1 - smooth(t0 + .78 * (T - t0), t0 + .86 * (T - t0), t);
      return { inn: inn, out: out, aux: p, firstDrop: t0 };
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
    var padL = 48, padR = narrow ? 12 : 130, padT = 16, gap = 46, h1 = narrow?168:212, h2 = 96, padB = 28;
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
    const gapShape=line('inn', y1)+S.slice().reverse().map((point,i)=>'L'+xs((1-i/N)*T).toFixed(1)+','+y1(point.out).toFixed(1)).join('')+'Z';
    el('path',{d:gapShape,fill:'var(--primary)',opacity:'.114'},svg);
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
    timeTicks(T).filter((t,i,a)=>i===a.length-1||!narrow||i%2===0&&i<a.length-2).forEach(function (t) {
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
      tip.innerHTML = '<span><b>' + (pinned&&!running?'Held · ':'') + fmtTime(tn * T) + '</b> &middot; Phase ' + ph + ' (' + c.phaseNames[ph - 1] + ')</span><span><i class="ln l2"></i>Water in <b>' + s.inn.toFixed(1) + ' g</b></span><span><i class="ln"></i>Coffee out <b>' + s.out.toFixed(1) + ' g</b></span><span>Difference <b>' + Math.max(0,s.inn-s.out).toFixed(1) + ' g</b></span><span>' +
        (isEsp ? 'Pressure <b>' + s.aux.toFixed(1) + ' bar</b>' : 'Slurry <b>' + s.aux.toFixed(0) + '°C</b>') + '</span>';
      if (!external && LINK.ext) LINK.ext(tn);
    }
    bindChart(hit,svg,padL,pw);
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
      '<a href="#composition" class="insp-link">See the full extraction curve <span class="material-symbols-outlined">south</span></a>';
    box.classList.add('open');
    document.body.classList.add('inspector-open');
    box.querySelector('.insp-link').onclick=()=>{seek(b[ph]/cfg().time3,true);closeInspector()};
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
  // A single timeline drives the cutaway, chemistry and mass balance.
  const $=id=>document.getElementById(id);
  let position=1, pinned=false, closeup=false, running=false, startTime=null;
  let paintCup, currentImage='', lastFine=0, queued=false, tickId=0;
  const clock=sec=>Math.floor(Math.round(sec)/60)+':'+String(Math.round(sec)%60).padStart(2,'0');
  const brewerNames={espresso:'Espresso machine',pourover:'Pour-over dripper and server',aeropress:'AeroPress',frenchpress:'French press'};
  function brewFrame(brew,g,progress){
    const T=brewConfigs[brew].time3,t=progress*T,s=trace(brew,g,t),final=trace(brew,g,T);
    const delta=.002*T;
    const rate=(trace(brew,g,Math.min(T,t+delta)).out-trace(brew,g,Math.max(0,t-delta)).out)/(delta*2);
    const flow=Math.min(1,rate/({espresso:2.3,pourover:1.6,aeropress:6.8,frenchpress:21}[brew]));
    // The first falling drop reaches the cup at the onset of the trace.
    const pourPhase=brew!=='espresso'?null:t<s.firstDrop
      ?6.06+(t-s.firstDrop)*.104
      :6.06+.9*(t-s.firstDrop)/(T-s.firstDrop);
    return {device:brew,progress,pourPhase,flow:t>0&&t<T?flow:0,water:s.inn/final.inn,pressure:s.aux,fill:s.out/final.out,out:s.out};
  }
  let yaw=0,drag=null,method='';
  function requestCup(fast){
    if(!paintCup)return;
    const canvas=$('cxCup'),brew=state.activeBrew,g=grindNow(),frame=brewFrame(brew,g,position);
    const small=canvas.clientWidth<425;
    const width=fast?(small?480:584):Math.max(780,Math.min(1280,Math.ceil(canvas.clientWidth*2.25)));
    const image=[brew,g,width,small,closeup,yaw,position.toFixed(5)].join('/');
    if(currentImage===image)return;
    currentImage=image;
    const height=Math.round(width*(small?.745:.625));
    if(canvas.width!==width||canvas.height!==height){canvas.width=width;canvas.height=height}
    const options=closeup?{vessel:true,cut:true,angle:0,turn:yaw,espresso:brew==='espresso',fill:frame.fill,zoom:1.07}:{...frame,turn:yaw};
    paintCup(canvas,0,options);
    const name=closeup?'Cup cutaway':brewerNames[brew];
    const label=name+', '+frame.out.toFixed(1)+' grams collected';
    if(canvas.getAttribute('aria-label')!==label)canvas.setAttribute('aria-label',label);
  }
  function setupViews(){
    const angles=document.querySelectorAll('.cx-angles button'),canvas=$('cxCup');
    angles.forEach((b,i)=>b.onclick=()=>{
      closeup=!!i;angles.forEach((btn,j)=>btn.setAttribute('aria-pressed',i===j));
      renderMoment(false);
    });
    const rotate=angle=>{
      yaw=Math.max(-.42,Math.min(.60,angle));
      if(!queued){queued=true;requestAnimationFrame(()=>{queued=false;requestCup(true)})}
      clearTimeout(lastFine);lastFine=setTimeout(()=>requestCup(false),140);
    };
    canvas.onpointerdown=e=>{
      if(e.button||!e.isPrimary)return;
      drag={x:e.clientX,start:yaw,pointer:e.pointerId};canvas.setPointerCapture(e.pointerId);
    };
    canvas.onpointermove=e=>{
      if(drag&&drag.pointer===e.pointerId)rotate(drag.start+2.4*(e.clientX-drag.x)/canvas.clientWidth);
    };
    canvas.onlostpointercapture=canvas.onpointercancel=canvas.onpointerup=()=>{drag=null};
    canvas.ondblclick=()=>rotate(0);
    canvas.onkeydown=e=>{
      if(!['ArrowLeft','ArrowRight','Home'].includes(e.key))return;
      e.stopPropagation();e.preventDefault();rotate(e.key==='Home'?0:yaw+(e.key==='ArrowRight'?.12:-.12));
    };
  }
  function renderMoment(fast){
    const c=cfg(), brew=state.activeBrew,g=grindNow(),t=position*c.time3;
    const s=trace(brew,g,t),ex=extraction(brew,g,position),espresso=brew==='espresso';
    const phase=t<c.time1?0:t<c.time2?1:2;
    $('cxPhase').textContent=BREW_NAMES[brew]+'  /  '+(position===1?'Brew complete':'Phase 0'+(phase+1)+' · '+c.phaseNames[phase]);
    $('cxTime').value=t;
    $('cxTime').style.setProperty('--pos',position*100+'%');
    $('cxTime').setAttribute('aria-valuetext',t.toFixed(1)+' seconds, '+s.out.toFixed(1)+' grams collected');
    $('cxClock').textContent=clock(t);
    $('cxValue').innerHTML=s.out.toFixed(1)+(brew==='pourover'&&!closeup?' <em>g in the carafe</em>':' <em>g in the cup</em>');
    $('cxYield').textContent=ex.total.toFixed(1)+'%';
    $('cxWater').textContent=s.inn.toFixed(1)+' g';
    $('cxAux').textContent=espresso?s.aux.toFixed(1)+' bar':Math.round(s.aux)+' °C';
    const grams=ex.total*parseFloat(c.dose)/100;
    const process={
      espresso:t<s.firstDrop?'Water spreads over the grounds and works down through the puck.':t<s.firstDrop+2?'Dark drops collect beneath the basket and join into a stream.':'The stream lightens as the cup fills. The gauge follows the pressure curve below.',
      pourover:t<20?'The first pour wets the grounds in the paper filter before coffee reaches the carafe.':'Gravity draws the brew through the paper filter. The carafe collects each pour.',
      aeropress:t<90?'The coffee steeps inside the chamber. A few drops can pass through the filter.':'The plunger pushes coffee through the filter into the cup below.',
      frenchpress:t<192?'The coffee steeps in the glass carafe. The cup stays empty during immersion.':t<225?'The mesh plunger separates the grounds from the brew before pouring.':'The mesh holds back the grounds as coffee pours into the cup.'
    }[brew];
    $('cxStory').textContent=position===1
      ? 'Of the '+parseFloat(c.dose)+' g of dry coffee, about '+grams.toFixed(1)+' g dissolved. That’s '+ex.total.toFixed(1)+'% of the original dose.'
      : t===0?'Start with '+parseFloat(c.dose)+' g of dry coffee. Press play or drag the slider to follow the brew.'
      : process;
    LINK.ext(position); LINK.trace(position);
    const held=pinned&&!running;
    for (const svg of document.querySelectorAll('#labExtraction svg,#labTrace svg')) svg.classList.toggle('lab-pinned',held);
    if(fast){
      if(!queued){queued=true;requestAnimationFrame(()=>{queued=false;requestCup(true)})}
      clearTimeout(lastFine);lastFine=setTimeout(()=>requestCup(false),155);
    }else requestCup(false);
  }
  function playback(on){
    running=on; startTime=null;cancelAnimationFrame(tickId);
    $('cxPlay').setAttribute('aria-label',on?'Pause brew':position>=1?'Replay brew':'Play brew');
    $('cxPlay').querySelector('path').setAttribute('d',on?'M5 4h5v16H5ZM14 4h5v16h-5Z':'M6 3L21 12L6 21Z');
    if(on) tickId=requestAnimationFrame(tick);
  }
  // Reserve the last quarter of the replay for pressing and decanting.
  // The inverse map keeps manual seeking, pause and resume reversible.
  function mapTime(x,reverse=false){
    if(state.activeBrew!=='frenchpress')return x;
    const a=reverse?[0,.8,.9375,.986,1]:[0,.49,.68,.9,1];
    const b=reverse?[0,.49,.68,.9,1]:[0,.8,.9375,.986,1];
    let i=1;while(i<4&&x>a[i])i++;
    return b[i-1]+(x-a[i-1])*(b[i]-b[i-1])/(a[i]-a[i-1]);
  }
  function tick(ms){
    if(!running)return;
    if(startTime===null)startTime=ms-12000*mapTime(position,true);
    position=mapTime(Math.min(1,(ms-startTime)/12000));
    renderMoment(position<1);
    if(position<1)tickId=requestAnimationFrame(tick);
    else {pinned=false; playback(false)}
  }
  function seek(tn,hold){
    position=Math.min(1,Math.max(0,tn));pinned=hold;
    playback(false);renderMoment(true);
  }
  function bindChart(hit,svg,padL,pw,hover){
    const fraction=e=>Math.min(1,Math.max(0,(e.clientX-svg.getBoundingClientRect().left-padL)/pw));
    hit.style.cursor='crosshair';
    hit.addEventListener('pointermove',e=>{
      if(e.pointerType==='touch'||pinned||running)return;
      const t=fraction(e);if(hover)hover(t,e.clientY-svg.getBoundingClientRect().top);
      position=t;renderMoment(true);
    });
    hit.addEventListener('pointerleave',()=>{
      if(hover)hover(null,0);
      if(!pinned&&!running){position=1;renderMoment(false)}
    });
    hit.addEventListener('click',e=>{
      const t=fraction(e),clear=pinned&&Math.abs(position-t)*pw<7;
      if(hover)hover(clear?null:t,e.clientY-svg.getBoundingClientRect().top);
      seek(clear?1:t,!clear);
    });
  }
  function refreshStudy(){
    if(method!==state.activeBrew){
      method=state.activeBrew;startTime=null;yaw=0;closeup=false;drag=null;
      document.querySelectorAll('.cx-angles button').forEach((btn,j)=>btn.setAttribute('aria-pressed',j===0));
    }
    $('cxMethod').value=state.activeBrew;
    $('cxGrind').value=grindNow();
    $('cxTime').max=cfg().time3;
    $('cxEnd').textContent=clock(cfg().time3);
    $('cxUnits').textContent=state.activeBrew==='espresso'?'Pressure':'Slurry';
    Array.from($('cxSamples').children).forEach((btn,i)=>btn.setAttribute('aria-pressed',i===grindNow()));
    renderMoment(false);
  }
  function initStudy(){
    paintCup=window.Coffee3D.renderer();
    const chips=window.Coffee3D.renderer();
    const changeGrind=i=>document.querySelector('#grindGroup [data-grind="'+i+'"]').click();
    $('cxMethod').onchange=e=>document.querySelector('#brewToggle [data-brew="'+e.target.value+'"]').click();
    $('cxGrind').onchange=e=>changeGrind(e.target.value);
    $('cxPlay').onclick=()=>{
      if(position>=1)position=0;
      pinned=true;playback(!running);renderMoment(false);
    };
    $('cxTime').oninput=e=>seek(e.target.valueAsNumber/cfg().time3,true);
    setupViews();
    MODE_UM.forEach((size,i)=>{
      let btn=document.createElement('button');
      btn.type='button';btn.innerHTML='<canvas aria-hidden="true" width="412" height="202"></canvas>'+GRIND_NAMES[i]+'<small>'+size+' µm</small>';
      $('cxSamples').appendChild(btn);btn.onclick=()=>changeGrind(i);
      chips(btn.firstChild,0,{microns:size,zoom:1.13});
    });
    document.addEventListener('visibilitychange',()=>{if(document.hidden&&running)playback(false)});
    if('IntersectionObserver' in window)new IntersectionObserver(entries=>{
      if(!entries[0].isIntersecting&&running)playback(false);
    }).observe($('cxTime'));
    if(document.body.hasAttribute('data-review')&&!location.hash){
      const target=$('inside');
      let initial=null;
      const show=()=>{
        if(initial!=null&&Math.abs(scrollY-initial)>65)return;
        initial=target.getBoundingClientRect().top+scrollY-92;
        window.scrollTo({top:initial,behavior:'instant'});
      };
      requestAnimationFrame(show);
      if(document.fonts)document.fonts.ready.then(()=>requestAnimationFrame(show));
    }
  }
  var FRESH = '';
  function drawAll(fresh) {
    FRESH = fresh ? ' fresh' : '';
    var n = document.getElementById('labBrewName');
    if (n) n.textContent = BREW_NAMES[state.activeBrew] + ', ' + GRIND_NAMES[grindNow()].toLowerCase() + ' grind';
    var cap = document.getElementById('labControlCaption');
    if (cap) cap.textContent = state.activeBrew === 'espresso'
      ? 'The box marks 18–22% yield and 8–12% strength (TDS). The ring marks your grind at the end of the brew. Select another dot to compare.'
      : 'The box marks a filter reference of 18–22% yield and 1.15–1.35% strength (TDS). Select a dot to compare another grind.';
    drawExtraction(); drawControl(); drawPSD(); drawTrace(); refreshStudy();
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
    document.addEventListener('keydown', function (e) { if (e.key === 'Escape') { closeInspector();if(pinned)seek(1,false); } });
    var rt;
    window.addEventListener('resize', function () { clearTimeout(rt); rt = setTimeout(function () { drawAll(false); }, 120); });
    if (document.fonts && document.fonts.ready) document.fonts.ready.then(function () { drawAll(false); });
    initStudy(); setupReveal();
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
  window.espressoLab = { brewFrame, mapTime, extraction: extraction, openInspector: openInspector, closeInspector: closeInspector };
})();
