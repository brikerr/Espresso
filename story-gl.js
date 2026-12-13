/* The life of a shot: optional WebGL layers over the SVG story.
   1. Engraved ink: an etched hatch texture behind the scene. One scalar per pixel
      (tone) decides line thickness; the ink colour follows the story (ripe cherry,
      then the roast ramp, then sepia).
   2. Live crema: the ending sits on a top-down crema surface with tiger mottling and
      foam cells that slowly coarsen.
   Progressive enhancement only: with no WebGL, a lost context or reduced motion the
   SVG scene and flat coffee stay exactly as they are (reduced motion gets one still frame). */
(function () {
  var root = document.getElementById('story');
  if (!root) return;
  var stage = root.querySelector('.story-stage'), outro = root.querySelector('.story-outro');
  var reduce = window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches;

  var NOISE = [
    'float hash(vec2 p){p=fract(p*vec2(123.34,456.21));p+=dot(p,p+45.32);return fract(p.x*p.y);}',
    'float noise(vec2 p){vec2 i=floor(p),f=fract(p);vec2 u=f*f*(3.-2.*f);',
    ' return mix(mix(hash(i),hash(i+vec2(1,0)),u.x),mix(hash(i+vec2(0,1)),hash(i+vec2(1,1)),u.x),u.y);}',
    'float fbm(vec2 p){float v=0.,a=.5;for(int i=0;i<5;i++){v+=a*noise(p);p=p*2.03+vec2(1.7,9.2);a*=.5;}return v;}'
  ].join('\n');

  var VERT = 'attribute vec2 a;void main(){gl_Position=vec4(a,0.,1.);}';

  var INK = ['precision mediump float;',
    'uniform vec2 uRes;uniform float uTime;uniform vec3 uInk;uniform float uAmt;uniform float uScale;',
    NOISE,
    'void main(){',
    ' vec2 px=gl_FragCoord.xy; vec2 uv=px/uRes.y;',
    ' float n=fbm(uv*1.6+vec2(0.,uTime*.015));',
    // the engraving: parallel lines whose direction drifts with the field, like a burin following form
    ' float ang=.55+n*1.4; vec2 d=vec2(cos(ang),sin(ang));',
    ' float line=dot(px,d)/uScale+n*6.;',
    ' float w=.5+.5*cos(line*6.2831);',
    // tone: the scalar field. Darker toward the edges so the subject sits in a pool of light
    ' vec2 c=px/uRes-.5; c.x*=uRes.x/uRes.y;',
    ' float vig=smoothstep(.22,.85,length(c));',
    ' float tone=clamp(.12+.55*vig+.35*(fbm(uv*2.4-uTime*.01)-.5),0.,1.);',
    ' float ink=1.-smoothstep(tone-.12,tone+.12,w);',
    // a second, finer cross-hatch only in the darkest tones
    ' float w2=.5+.5*cos(dot(px,vec2(-d.y,d.x))/uScale*6.2831*1.3);',
    ' ink=max(ink,(1.-smoothstep(tone-.62,tone-.42,w2))*step(.55,tone));',
    ' float a=ink*uAmt;',
    ' gl_FragColor=vec4(uInk*a,a);',
    '}'].join('\n');

  var CREMA = ['precision mediump float;',
    'uniform vec2 uRes;uniform float uTime;uniform float uAlpha;uniform float uCell;',
    NOISE,
    'vec2 h2(vec2 p){return fract(sin(vec2(dot(p,vec2(127.1,311.7)),dot(p,vec2(269.5,183.3))))*43758.5453);}',
    // distance to the nearest foam-cell wall (two-pass voronoi)
    'float cells(vec2 x){vec2 n=floor(x),f=fract(x);vec2 mr;float md=8.;',
    ' for(int j=-1;j<=1;j++)for(int i=-1;i<=1;i++){vec2 g=vec2(i,j);vec2 o=h2(n+g);o=.5+.45*sin(uTime*.08+6.2831*o);vec2 r=g+o-f;float d=dot(r,r);if(d<md){md=d;mr=r;}}',
    ' md=8.;for(int j=-2;j<=2;j++)for(int i=-2;i<=2;i++){vec2 g=vec2(i,j);vec2 o=h2(n+g);o=.5+.45*sin(uTime*.08+6.2831*o);vec2 r=g+o-f;',
    '  if(dot(mr-r,mr-r)>.00001)md=min(md,dot(.5*(mr+r),normalize(r-mr)));}',
    ' return md;}',
    'void main(){',
    ' vec2 p=(gl_FragCoord.xy-.5*uRes)/uRes.y;',
    ' float r=length(p); float a=atan(p.y,p.x);',
    // a slow swirl, strongest near the centre, as if the cup was just set down
    ' a+=.35*exp(-r*2.2)*sin(uTime*.05)+.08*uTime*.02;',
    ' vec2 q=vec2(cos(a),sin(a))*r;',
    ' float f=fbm(q*3.4+vec2(fbm(q*1.8+uTime*.02),fbm(q*1.8-uTime*.017)));',
    ' vec3 base=mix(vec3(.47,.25,.09),vec3(.80,.55,.27),smoothstep(.25,.8,f));',
    // tiger mottling
    ' float spots=smoothstep(.6,.7,fbm(q*16.-uTime*.015))*smoothstep(.35,.6,f);',
    ' base=mix(base,vec3(.32,.16,.06),spots*.5);',
    // foam cells that coarsen as the cup rests
    ' float v=cells(q*uCell);',
    ' base+=(1.-smoothstep(.0,.05,v))*.035*smoothstep(.3,.7,f);',
    // keep it deep so cream type reads on top: dark centre, a darker rim at the cup wall
    ' float shade=mix(.42,.72,smoothstep(.05,.75,r))*mix(1.,.55,smoothstep(.85,1.25,r));',
    ' vec3 col=base*shade;',
    ' gl_FragColor=vec4(col*uAlpha,uAlpha);',
    '}'].join('\n');

  // The ending, drawn from the cup outwards. uMode 0 = fill: you look down into the cup and the
  // crema disc grows past the porcelain rim until it fills the screen. uMode 1 = spill: the cup
  // overflows and a liquid front with a crema edge runs out across the page.
  var END = ['precision mediump float;',
    'uniform vec2 uRes;uniform float uTime;uniform vec2 uC;uniform float uR;uniform float uF;uniform float uMode;',
    NOISE,
    'vec3 cremaCol(vec2 q,float t){',
    ' float f=fbm(q*3.4+vec2(fbm(q*1.8+t*.02),fbm(q*1.8-t*.017)));',
    ' vec3 c=mix(vec3(.47,.25,.09),vec3(.80,.55,.27),smoothstep(.25,.8,f));',
    ' float sp=smoothstep(.6,.7,fbm(q*16.-t*.015))*smoothstep(.35,.6,f);',
    ' return mix(c,vec3(.32,.16,.06),sp*.5);}',
    'void main(){',
    ' vec2 px=gl_FragCoord.xy; vec2 v=px-uC; float d=length(v); float a=atan(v.y,v.x);',
    ' vec3 col=vec3(0.); float alpha=0.;',
    ' if(uMode<.5){',
    // coordinates scale with the disc, so the texture grows with it: a push into the cup
    '  vec2 q=v/max(uR,1.)*.55;',
    '  float rimW=max(2.,uR*.11);',
    '  float inside=1.-smoothstep(uR-1.5,uR+1.5,d);',
    '  float rim=smoothstep(uR-1.5,uR+1.5,d)*(1.-smoothstep(uR+rimW-1.5,uR+rimW+1.5,d));',
    '  float shadow=(1.-smoothstep(uR+rimW,uR+rimW*2.2,d))*.18*(1.-inside-rim);',
    '  vec3 cr=cremaCol(q,uTime)*mix(.55,1.,smoothstep(0.,uR,d))*(1.-.25*smoothstep(uR*.8,uR,d));',
    '  float lit=.5+.5*dot(normalize(v+1e-4),normalize(vec2(-.6,.8)));',
    '  vec3 porc=mix(vec3(.86,.82,.76),vec3(.98,.96,.92),lit)*mix(1.,.9,smoothstep(uR,uR+rimW,d));',
    '  col=cr*inside+porc*rim; alpha=inside+rim+shadow;',
    ' } else {',
    // a liquid front with lobes and runs, from the cup outward
    '  vec2 dir=v/max(d,1.);',
    '  float n=fbm(dir*1.4+vec2(3.,uTime*.08))-.5;',
    '  float runs=pow(fbm(dir*3.2+vec2(9.,uTime*.04)),3.)*.6;',
    '  float R=uR*(1.+.22*n+runs*smoothstep(0.,.5,uF));',
    '  float body=1.-smoothstep(R-1.5,R+1.5,d);',
    '  float edge=smoothstep(R-max(6.,uR*.05),R,d)*body;',
    '  vec2 q=(px-.5*uRes)/uRes.y;',
    '  vec3 coffee=mix(vec3(.18,.09,.035),vec3(.29,.15,.07),fbm(q*3.+uTime*.03));',
    '  vec3 cr=cremaCol(q,uTime)*.6;',
    '  vec3 inner=mix(coffee,cr,smoothstep(.55,1.,uF));',
    '  float sheen=pow(max(0.,1.-abs(d-R*.92)/(uR*.06+4.)),2.)*.25*body;',
    '  col=mix(inner,vec3(.80,.55,.27),edge)+sheen; alpha=body;',
    '  float wet=(1.-smoothstep(R,R+10.,d))*(1.-body)*.12; col+=vec3(.2,.1,.04)*wet; alpha+=wet;',
    ' }',
    ' alpha*=smoothstep(0.,.08,uF); col=min(col,vec3(1.));',
    ' gl_FragColor=vec4(col*alpha,alpha);',
    '}'].join('\n');

  function make(canvas, frag, uniforms) {
    var gl = canvas.getContext('webgl', { premultipliedAlpha: true, antialias: false, alpha: true });
    if (!gl) return null;
    function sh(type, src) { var s = gl.createShader(type); gl.shaderSource(s, src); gl.compileShader(s); return gl.getShaderParameter(s, gl.COMPILE_STATUS) ? s : null; }
    var vs = sh(gl.VERTEX_SHADER, VERT), fs = sh(gl.FRAGMENT_SHADER, frag);
    if (!vs || !fs) return null;
    var pr = gl.createProgram(); gl.attachShader(pr, vs); gl.attachShader(pr, fs); gl.linkProgram(pr);
    if (!gl.getProgramParameter(pr, gl.LINK_STATUS)) return null;
    gl.useProgram(pr);
    var b = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, b);
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
    var loc = gl.getAttribLocation(pr, 'a'); gl.enableVertexAttribArray(loc); gl.vertexAttribPointer(loc, 2, gl.FLOAT, false, 0, 0);
    var u = {}; uniforms.forEach(function (n) { u[n] = gl.getUniformLocation(pr, n); });
    var lost = false;
    canvas.addEventListener('webglcontextlost', function (e) { e.preventDefault(); lost = true; canvas.style.display = 'none'; });
    return {
      gl: gl, u: u, ok: function () { return !lost; },
      size: function (scale) {
        var r = canvas.getBoundingClientRect(), d = Math.min(window.devicePixelRatio || 1, 1.5) * scale;
        var w = Math.max(1, Math.round(r.width * d)), h = Math.max(1, Math.round(r.height * d));
        if (canvas.width !== w || canvas.height !== h) { canvas.width = w; canvas.height = h; }
        gl.viewport(0, 0, w, h); gl.uniform2f(u.uRes, w, h); return d;
      },
      draw: function () { gl.drawArrays(gl.TRIANGLES, 0, 3); }
    };
  }

  // ---------- canvases ----------
  var inkC = document.createElement('canvas'); inkC.className = 'story-gl story-gl-ink'; inkC.setAttribute('aria-hidden', 'true');
  stage.insertBefore(inkC, stage.firstChild);
  var cremaC = document.createElement('canvas'); cremaC.className = 'story-gl story-gl-crema'; cremaC.setAttribute('aria-hidden', 'true');
  outro.insertBefore(cremaC, outro.firstChild);
  var endC = document.createElement('canvas'); endC.className = 'story-gl story-gl-end'; endC.setAttribute('aria-hidden', 'true');
  root.appendChild(endC);
  var ink = make(inkC, INK, ['uRes', 'uTime', 'uInk', 'uAmt', 'uScale']);
  var end = make(endC, END, ['uRes', 'uTime', 'uC', 'uR', 'uF', 'uMode']);
  if (!end) endC.remove();
  var crema = null; // the end layer draws the crema under the ending now
  if (!ink) inkC.remove();
  cremaC.remove();
  if (!ink && !crema && !end) return;
  if (end) root.classList.add('has-gl');

  // ink colour follows the story: ripening fruit, then the roast ramp, then sepia
  function hex(h) { return [parseInt(h.slice(1, 3), 16) / 255, parseInt(h.slice(3, 5), 16) / 255, parseInt(h.slice(5, 7), 16) / 255]; }
  function mixStops(stops, t) {
    t = Math.max(0, Math.min(1, t)); var n = stops.length - 1, i = Math.min(n - 1, Math.floor(t * n)), f = t * n - i, a = hex(stops[i]), b = hex(stops[i + 1]);
    return [a[0] + (b[0] - a[0]) * f, a[1] + (b[1] - a[1]) * f, a[2] + (b[2] - a[2]) * f];
  }
  function ramp(x, a, b) { return Math.max(0, Math.min(1, (x - a) / (b - a))); }
  var INK_LIGHT = ['#6E8A3A', '#A8862A', '#A8402A', '#7A3A22', '#8E7A3A', '#B57A3A', '#7A4524', '#4A2C1A'];
  var INK_DARK = ['#A8C07A', '#E0C070', '#E08A70', '#D9A080', '#D8C890', '#E0B080', '#D8B090', '#EADBC6'];
  function inkColour(t, dark) {
    // stops placed along scene time: farm (0-.16) -> processing (.16-.3) -> roast (.3-.45) -> rest
    var k = t < .16 ? ramp(t, 0, .16) * 2 / 7
      : t < .3 ? 2 / 7 + ramp(t, .16, .3) * 1 / 7
      : t < .45 ? 3 / 7 + ramp(t, .3, .45) * 3 / 7
      : 6 / 7 + ramp(t, .45, .6) * 1 / 7;
    return mixStops(dark ? INK_DARK : INK_LIGHT, k);
  }

  var visible = false, raf = 0, t0 = performance.now(), crT0 = 0;
  function frame(now) {
    raf = 0;
    var T = root.__storyT != null ? root.__storyT : 0, t = Math.min(1, T / 0.84);
    var dark = document.documentElement.getAttribute('data-theme') === 'dark';
    var time = reduce ? 20 : (now - t0) / 1000;
    if (ink && ink.ok()) {
      var d = ink.size(0.75), g = ink.gl, c = inkColour(t, dark);
      g.clearColor(0, 0, 0, 0); g.clear(g.COLOR_BUFFER_BIT);
      g.uniform1f(ink.u.uTime, time); g.uniform3f(ink.u.uInk, c[0], c[1], c[2]);
      g.uniform1f(ink.u.uAmt, (dark ? .16 : .2) * (1 - ramp(T, .86, .92)));
      g.uniform1f(ink.u.uScale, 5.5 * d);
      ink.draw();
    }
    var so = parseFloat(getComputedStyle(outro).getPropertyValue('--so')) || 0;
    if (crema && crema.ok()) {
      if (so > 0 && !crT0) crT0 = now;
      if (so <= 0) crT0 = 0;
      var cg = crema.gl; crema.size(0.6);
      cg.clearColor(0, 0, 0, 0); cg.clear(cg.COLOR_BUFFER_BIT);
      if (so > 0) {
        var rest = reduce ? 30 : (now - crT0) / 1000;
        cg.uniform1f(crema.u.uTime, time); cg.uniform1f(crema.u.uAlpha, so);
        cg.uniform1f(crema.u.uCell, 58 - 22 * Math.min(1, rest / 45)); // bubbles merge and grow over ~45 s
        crema.draw();
      }
    }
    var e = root.__end;
    if (end && end.ok() && e) {
      if (e.f <= 0 || e.tb + 120 <= 0) { endC.style.display = 'none'; }
      else {
        endC.style.display = 'block';
        // run 120px past the story into the lab and fade out there, so the crema melts into the lab's coffee ground
        var FADE = 120, hgt = Math.min(innerHeight, e.tb + FADE);
        endC.style.height = hgt + 'px';
        var m = e.tb + FADE < innerHeight ? 'linear-gradient(#000 calc(100% - ' + FADE + 'px), transparent)' : 'none';
        endC.style.webkitMaskImage = m; endC.style.maskImage = m;
        var dd = end.size(0.75), eg = end.gl, H = endC.height;
        var ef = e.f, k = ef < .5 ? 4 * ef * ef * ef : 1 - Math.pow(-2 * ef + 2, 3) / 2;
        var Rmax = Math.hypot(innerWidth, innerHeight) * (e.mode === 'spill' ? 1.25 : 1.1);
        eg.clearColor(0, 0, 0, 0); eg.clear(eg.COLOR_BUFFER_BIT);
        eg.uniform1f(end.u.uTime, time); eg.uniform1f(end.u.uF, ef);
        eg.uniform1f(end.u.uMode, e.mode === 'spill' ? 1 : 0);
        eg.uniform2f(end.u.uC, e.x * dd, H - e.y * dd);
        eg.uniform1f(end.u.uR, (e.r + (Rmax - e.r) * k) * dd);
        end.draw();
      }
    }
    if (visible && !reduce) raf = requestAnimationFrame(frame);
  }
  function kick() { if (!raf) raf = requestAnimationFrame(frame); }
  new IntersectionObserver(function (es) { visible = es.some(function (e) { return e.isIntersecting; }); if (visible) kick(); }, { rootMargin: '100px 0px' }).observe(root);
  // reduced motion: draw a still frame whenever the scroll position changes
  if (reduce) addEventListener('scroll', kick, { passive: true });
  addEventListener('resize', kick);
})();
