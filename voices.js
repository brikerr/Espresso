/* Voices on coffee: the hero. A slow, revolving set of lines about coffee by writers,
   composers, painters and mathematicians. Every line is checked against a primary or
   scholarly source and carries a link to it; well-known misattributions (the Voltaire
   "slow poison" exchange, Talleyrand's "black as the devil", the Lincoln tea/coffee joke)
   are left out on purpose. */
(function () {
  var VOICES = [
    { q: 'I have measured out my life with coffee spoons.',
      who: 'T. S. Eliot', role: 'Poet',
      cite: '“The Love Song of J. Alfred Prufrock,” 1915',
      url: 'https://rpo.library.utoronto.ca/content/love-song-j-alfred-prufrock' },
    { q: 'Mm, how sweet the coffee tastes, lovelier than a thousand kisses.',
      orig: 'Ei! wie schmeckt der Coffee süße, lieblicher als tausend Küsse',
      who: 'J. S. Bach', role: 'Composer · words by Picander',
      cite: 'Coffee Cantata, BWV 211, c. 1734',
      url: 'https://en.wikipedia.org/wiki/Schweigt_stille,_plaudert_nicht,_BWV_211' },
    { q: 'Coffee, which makes the politician wise, and see through all things with his half-shut eyes.',
      who: 'Alexander Pope', role: 'Poet',
      cite: 'The Rape of the Lock, Canto III, 1714',
      url: 'https://www.poetryfoundation.org/poems/44908/the-rape-of-the-lock-canto-3' },
    { q: 'A mathematician is a machine which turns coffee into theorems.',
      who: 'Alfréd Rényi', role: 'Mathematician',
      cite: 'as quoted by Paul Erdős, “Child Prodigies,” 1971. Often credited to Erdős himself.',
      url: 'https://quoteinvestigator.com/?p=453753' },
    { q: 'Everything stirs. Ideas move off like the battalions of the Grand Army onto the field, and the battle begins.',
      who: 'Honoré de Balzac', role: 'Novelist',
      cite: 'Traité des excitants modernes, 1839 (our translation)',
      url: 'https://fr.wikisource.org/wiki/Trait%C3%A9_des_excitants_modernes' },
    { q: 'The café is a place where one can ruin oneself, go mad or commit a crime.',
      who: 'Vincent van Gogh', role: 'Painter',
      cite: 'Letter to Theo, Arles, September 1888, on The Night Café',
      url: 'https://webexhibits.org/vangogh/letter/18/534.htm' },
    { q: 'After a few months’ acquaintance with European “coffee,” one’s mind weakens, and his faith with it.',
      who: 'Mark Twain', role: 'Writer',
      cite: 'A Tramp Abroad, 1880',
      url: 'https://www.online-literature.com/twain/tramp-abroad/49/' },
    { q: 'He counted out sixty beans for every cup.', reported: true,
      who: 'Ludwig van Beethoven', role: 'Composer',
      cite: 'as recorded by his secretary Anton Schindler, Biographie von Ludwig van Beethoven, 1840',
      url: 'https://www.baristahustle.com/research-papers/beating-the-beat-on-beethovens-coffee-habits-part-2/' }
  ];

  var fig = document.getElementById('voQuote');
  var nav = document.getElementById('voIndex');
  var root = document.getElementById('voices');
  if (!fig || !nav || !root) return;

  var reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
  var HOLD = 7600, i = 0, timer = 0, started = 0, paused = false, visible = true;

  function esc(t) { return t.replace(/&/g, '&amp;').replace(/</g, '&lt;'); }
  function words(t) {
    return t.split(' ').map(function (w, k) {
      return '<span class="w" style="--k:' + k + '">' + esc(w) + '</span>';
    }).join(' ');
  }

  VOICES.forEach(function (v, k) {
    var b = document.createElement('button');
    b.type = 'button';
    b.innerHTML = '<span class="n">' + (k < 9 ? '0' : '') + (k + 1) + '</span><span class="nm">' + esc(v.who) + '</span><i></i>';
    b.setAttribute('aria-label', v.who);
    b.addEventListener('click', function () { show(k, true); });
    nav.appendChild(b);
  });
  var btns = nav.children;

  function show(k, user) {
    i = (k + VOICES.length) % VOICES.length;
    var v = VOICES[i];
    fig.classList.remove('in');
    fig.classList.toggle('reported', !!v.reported);
    fig.innerHTML =
      '<blockquote><p>' + words(v.q) + '</p>' +
      (v.orig ? '<p class="orig" lang="de">' + esc(v.orig) + '</p>' : '') + '</blockquote>' +
      '<figcaption><b>' + esc(v.who) + '</b><span class="role">' + esc(v.role) + '</span>' +
      '<cite><a href="' + v.url + '" target="_blank" rel="noopener">' + esc(v.cite) + '</a></cite></figcaption>';
    fig.style.setProperty('--n', v.q.split(' ').length);
    void fig.offsetWidth;
    fig.classList.add('in');
    for (var j = 0; j < btns.length; j++) btns[j].classList.toggle('on', j === i);
    root.style.setProperty('--turn', (i * 47) + 'deg');
    started = performance.now();
    if (user) paused = false;
    schedule();
  }

  function schedule() {
    clearTimeout(timer);
    if (reduce || paused || !visible) { nav.style.setProperty('--p', reduce ? 1 : 0); return; }
    timer = setTimeout(function () { show(i + 1); }, HOLD);
  }

  // progress tick under the active name
  (function tick(now) {
    if (!reduce && !paused && visible) nav.style.setProperty('--p', Math.min(1, (now - started) / HOLD));
    requestAnimationFrame(tick);
  })(performance.now());

  // hovering or focusing the quote holds it, so it can be read and its source clicked
  function hold(on) {
    paused = on;
    if (on) clearTimeout(timer);
    else { started = performance.now(); schedule(); }
    root.classList.toggle('held', on);
  }
  fig.addEventListener('mouseenter', function () { hold(true); });
  fig.addEventListener('mouseleave', function () { hold(false); });
  fig.addEventListener('focusin', function () { hold(true); });
  fig.addEventListener('focusout', function () { hold(false); });
  root.addEventListener('keydown', function (e) {
    if (e.key === 'ArrowRight') { show(i + 1, true); e.preventDefault(); }
    if (e.key === 'ArrowLeft') { show(i - 1, true); e.preventDefault(); }
  });

  if ('IntersectionObserver' in window) {
    new IntersectionObserver(function (es) {
      visible = es[0].isIntersecting;
      if (visible) { started = performance.now(); schedule(); } else clearTimeout(timer);
    }).observe(root);
  }

  // the top strip stays on the page's paper from the quotes through the story, until the lab's coffee
  var lab = document.getElementById('lab');
  function paper() {
    var on = !document.body.classList.contains('in-dark') && (!lab || lab.getBoundingClientRect().top > 68);
    if (document.body.classList.contains('on-paper') !== on) document.body.classList.toggle('on-paper', on);
  }
  addEventListener('scroll', paper, { passive: true });
  addEventListener('resize', paper);
  new MutationObserver(paper).observe(document.body, { attributes: true, attributeFilter: ['class'] });
  paper();

  var q = new URLSearchParams(location.search).get('voice');
  show(q ? (parseInt(q, 10) - 1) || 0 : 0);
  window.__voices = { show: show, list: VOICES };
})();
