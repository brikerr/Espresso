/* The life of a shot: one scroll-scrubbed scene, from cherry to cup.
   Every element is a pure function of scroll progress t (0..1), so scrolling back un-brews it.
   window.__storyT overrides t (handy for screenshots). */
(function(){
var NS='http://www.w3.org/2000/svg';
var root=document.getElementById('story');if(!root)return;var world=document.getElementById('storyWorld');
function el(tag,attrs,parent){var e=document.createElementNS(NS,tag);for(var k in attrs)e.setAttribute(k,attrs[k]);(parent||world).appendChild(e);return e;}
function clamp(x,a,b){return Math.max(a,Math.min(b,x));}
function ramp(t,a,b){return clamp((t-a)/(b-a),0,1);}
function ease(x){return x<.5?4*x*x*x:1-Math.pow(-2*x+2,3)/2;}
function lerp(a,b,t){return a+(b-a)*t;}
function hex(h){return [parseInt(h.slice(1,3),16),parseInt(h.slice(3,5),16),parseInt(h.slice(5,7),16)];}
function mix(stops,t){t=clamp(t,0,1);var n=stops.length-1,i=Math.min(n-1,Math.floor(t*n)),f=t*n-i,a=hex(stops[i]),b=hex(stops[i+1]);return 'rgb('+a.map(function(v,k){return Math.round(lerp(v,b[k],f));}).join(',')+')';}
var RIPE=['#8FA65A','#C9B25A','#D88A3A','#B03A2A'];
var ROAST=['#9EAA6A','#D7B46A','#B57A3A','#7A4524','#3E2213'];
var STREAM=['#2E160A','#6A3416','#A8692F','#D9B474'];
var STREAM_D=['#8A5A34','#A8692F','#C98A4A','#E8C88A'];
var rnd=(function(s){return function(){s=(s*16807)%2147483647;return (s-1)/2147483646;};})(42);

// ---------- branch (farm) ----------
var branch=el('g',{});
el('path',{class:'c',d:'M-20,120 C60,104 140,112 200,124 C260,136 340,128 420,104'},branch);
function leaf(x,y,ang,L,W,par){var g=el('g',{transform:'translate('+x+','+y+') rotate('+ang+')'},par);
 el('path',{class:'c',d:'M0,0 Q'+(L*.45)+','+W+' '+L+',0 Q'+(L*.45)+','+(-W)+' 0,0 Z',fill:'rgba(74,44,26,.05)'},g);
 el('path',{class:'d',d:'M4,0 L'+(L-6)+',0'},g);return g;}
var leaves=[[70,111,-125,58,15],[92,112,118,62,15],[270,132,-62,58,15],[292,131,64,64,16],[352,121,-40,48,13],[30,116,150,46,12],[150,116,-100,40,11]].map(function(a){return leaf(a[0],a[1],a[2],a[3],a[4],branch);});
var cl=[[176,152,13,.85],[214,160,13,.95],[226,140,12,.6],[186,176,12,.3]];
var others=cl.map(function(c){var g=el('g',{},branch);el('path',{class:'d',d:'M'+c[0]+','+(c[1]-c[2])+' L'+(c[0]+(200-c[0])*.4)+',126'},g);var ci=el('circle',{class:'c',cx:c[0],cy:c[1],r:c[2]},g);el('circle',{class:'d',cx:c[0]+c[2]*.35,cy:c[1]+c[2]*.45,r:1.6},g);return {g:g,ci:ci,lag:c[3]};});
el('path',{class:'d',d:'M200,126 L200,186'},branch);

// ---------- hero cherry -> section ----------
var cherry=el('g',{});
var skinL=el('path',{class:'c',d:'M0,-1 A1,1 0 0 0 0,1'},cherry), skinR=el('path',{class:'c',d:'M0,-1 A1,1 0 0 1 0,1'},cherry);
var skinFill=el('circle',{cx:0,cy:0,r:1,stroke:'none'},cherry);
cherry.insertBefore(skinFill,cherry.firstChild);
var navel=el('circle',{class:'d',cx:.35,cy:.45,r:.1},cherry);
var pulp=el('circle',{class:'d',cx:0,cy:0,r:.84},cherry);
var parch=el('ellipse',{class:'d',cx:0,cy:0,rx:.66,ry:.74,'stroke-dasharray':'2 4'},cherry);

// ---------- beans ----------
var beans=[];
function makeBean(side){var g=el('g',{});var body=el('ellipse',{class:'c',cx:0,cy:0,rx:22,ry:40},g);
 var cr=el('path',{class:'d',d:'M0,-33 C-8,-12 8,12 0,33'},g);var crack=el('path',{class:'c',d:'M-5,-6 L2,-1 L-3,5 L4,10',opacity:0},g);return {g:g,body:body,crack:crack,side:side};}
beans.push(makeBean(-1));beans.push(makeBean(1));
var labels=el('g',{});
function lab(x,y,t,x2,y2){var g=el('g',{opacity:0},labels);el('path',{class:'d',d:'M'+x2+','+y2+' L'+(x-4)+','+(y-3)},g);el('text',{class:'lbl',x:x,y:y},g).textContent=t;return g;}
var lSkin=lab(296,150,'skin',258,168), lPulp=lab(296,198,'pulp',254,198), lPar=lab(296,246,'parchment',240,228), lSeed=lab(296,272,'seed (bean)',222,236);
var lCrack=lab(296,170,'first crack · 196 °C',248,186);

// ---------- grinder particles, basket, tamper ----------
var basket=el('g',{opacity:0});
el('path',{class:'c',d:'M128,330 L272,330 L264,378 C263,383 260,386 255,386 L145,386 C140,386 137,383 136,378 Z',fill:'rgba(74,44,26,.04)'},basket);
el('path',{class:'c',d:'M110,330 L128,330 M272,330 L332,330 L332,338 L274,338'},basket);
el('path',{class:'c',d:'M186,386 L186,398 L214,398 L214,386 M192,398 L189,408 M208,398 L211,408'},basket);
var puckFill=el('path',{d:'M134,352 L266,352 L262,378 C261,382 259,384 255,384 L145,384 C141,384 139,382 138,378 Z',fill:'#5A3418',opacity:0},basket);
var lPuck=lab(296,364,'18 g · 9 bar',258,362); basket.appendChild(lPuck);
var parts=[];var NP=170;
for(var i=0;i<NP;i++){var big=rnd()<.42, r=big?lerp(2.2,3.6,rnd()):lerp(.7,1.3,rnd());
 var side=i%2?1:-1, a=rnd()*Math.PI*2, rr=Math.sqrt(rnd());
 var sx=200+side*26+Math.cos(a)*rr*20, sy=196+Math.sin(a)*rr*38;
 var bx=lerp(140,260,rnd()), by=lerp(356,382,rnd());
 var p=el('circle',{cx:sx,cy:sy,r:r,fill:'#3E2213',opacity:0});
 parts.push({e:p,sx:sx,sy:sy,bx:bx,by:by,ty:lerp(358,383,(by-356)/26),d:rnd()*.5,big:big});}
var tamper=el('g',{opacity:0});
el('path',{class:'c',d:'M140,0 L260,0 L260,8 L140,8 Z',fill:'rgba(74,44,26,.06)'},tamper);
el('path',{class:'c',d:'M190,0 L194,-30 C186,-38 186,-56 200,-60 C214,-56 214,-38 206,-30 L210,0'},tamper);

// ---------- shot: group head, water, stream, cup ----------
var head=el('g',{opacity:0});
el('path',{class:'c',d:'M118,296 L282,296 L282,318 L118,318 Z',fill:'rgba(74,44,26,.05)'},head);
el('path',{class:'d',d:'M126,324 L274,324','stroke-dasharray':'2 4'},head);
var water=[];for(var w=0;w<9;w++){water.push(el('path',{class:'d',d:'M'+(146+w*13.5)+',328 L'+(146+w*13.5)+',350','stroke-dasharray':'3 5',opacity:0}));}
var stream1=el('path',{d:'',fill:'#2E160A'}), stream2=el('path',{d:'',fill:'#2E160A'});
var cup=el('g',{opacity:0});
var cupLiquid=el('path',{d:'',fill:'#3A1E10'},cup);
var crema=el('path',{d:'',fill:'#C98A2B',opacity:0},cup);
el('path',{class:'c',d:'M160,450 L240,450 L236,488 C235,500 225,508 212,508 L188,508 C175,508 165,500 164,488 Z'},cup);
el('path',{class:'c',d:'M237,462 C252,462 256,474 250,482 C246,488 238,488 235,486'},cup);
el('path',{class:'c',d:'M130,516 C150,522 250,522 270,516 M140,513 L260,513'},cup);
var bubbles=[];for(var b=0;b<14;b++){bubbles.push(el('circle',{class:'d',cx:lerp(166,234,rnd()),cy:0,r:lerp(.6,1.4,rnd()),opacity:0},cup));}
var steam=el('g',{opacity:0},cup);
[[186,0],[200,.4],[214,.8]].forEach(function(s){el('path',{d:'M'+s[0]+',440 C'+(s[0]-5)+',430 '+(s[0]+5)+',422 '+s[0]+',410',class:'d st-steam',style:'animation-delay:'+s[1]+'s'},steam);});
var lStream=lab(262,416,'',212,412);


// ---------- chapters / clock ----------
var CH=[[0,'The farm'],[.16,'Processing'],[.3,'The roast'],[.45,'The grind'],[.55,'The tamp'],[.62,'The shot'],[.9,'The cup']];
var chapEl=document.getElementById('storyChap'),timeEl=document.getElementById('storyTime'),prog=document.getElementById('storyProg'),ro=document.getElementById('storyReadout');
function R(pairs){return pairs.map(function(p){return '<div><span>'+p[0]+'</span>'+p[1]+'</div>';}).join('');}
function streamPath(x,top,bot,w){return 'M'+(x-w)+','+top+' L'+(x+w)+','+top+' L'+(x+w*.7)+','+bot+' L'+(x-w*.7)+','+bot+' Z';}

function render(T){
 var t=clamp(T/0.84,0,1);
 var dark=document.documentElement.getAttribute('data-theme')==='dark';
 // camera: follow the action down the world
 var cam=lerp(0,-150,ease(ramp(t,.43,.53)))+lerp(0,-110,ease(ramp(t,.6,.68)));
 world.setAttribute('transform','translate(0,'+cam+')');
 // farm: ripen + sway
 var ripe=ramp(t,.0,.13), sway=Math.sin(performance.now()/1400)*1.2*(1-ramp(t,.12,.18));
 branch.setAttribute('transform','rotate('+sway+' 200 124)');
 branch.setAttribute('opacity',1-ramp(t,.13,.2));
 others.forEach(function(o){o.ci.setAttribute('fill',mix(RIPE,ripe*o.lag));o.ci.setAttribute('fill-opacity',.32);});
 // hero cherry: grows from the cluster to the centre, then opens
 var z=ease(ramp(t,.12,.2)), R0=lerp(14,64,z), cx=lerp(200,200,z), cy=lerp(196,196,z);
 cherry.setAttribute('transform','translate('+cx+','+lerp(198,196,z)+') scale('+R0+')');
 skinFill.setAttribute('fill',mix(RIPE,ripe));skinFill.setAttribute('fill-opacity',lerp(.32,.18,z));
 var open=ease(ramp(t,.2,.29));
 skinL.setAttribute('transform','translate('+(-open*.5)+',0) rotate('+(-open*25)+')');
 skinR.setAttribute('transform','translate('+(open*.5)+',0) rotate('+(open*25)+')');
 [skinL,skinR].forEach(function(s){s.setAttribute('opacity',1-ramp(t,.25,.31));});
 skinFill.setAttribute('opacity',1-open);navel.setAttribute('opacity',.5*(1-ramp(t,.17,.2)));
 pulp.setAttribute('opacity',.5*ramp(t,.18,.21)*(1-ramp(t,.27,.31)));
 parch.setAttribute('opacity',.5*ramp(t,.19,.22)*(1-ramp(t,.29,.32)));
 
 var seedsIn=ramp(t,.18,.22);
 // labels in section
 lSkin.setAttribute('opacity',ramp(t,.2,.22)*(1-ramp(t,.25,.27)));
 lPulp.setAttribute('opacity',ramp(t,.205,.225)*(1-ramp(t,.26,.28)));
 lPar.setAttribute('opacity',ramp(t,.21,.23)*(1-ramp(t,.27,.29)));
 lSeed.setAttribute('opacity',ramp(t,.215,.235)*(1-ramp(t,.29,.31)));
 // beans: appear inside cherry, roast, crack, then shatter
 var roast=ramp(t,.3,.44), swell=lerp(1,1.22,ease(roast)), shatter=ramp(t,.445,.47);
 beans.forEach(function(b){
  var bx=200+b.side*lerp(20,26,z)*1, tilt=lerp(0,b.side*-14,ease(roast));
  var sc=lerp(.82,1,seedsIn)*swell*lerp(1,.96,shatter);
  b.g.setAttribute('transform','translate('+bx+',196) rotate('+tilt+') scale('+sc*0.72+','+sc+')');
  b.g.setAttribute('opacity',seedsIn*(1-shatter));
  b.body.setAttribute('fill',mix(ROAST,roast));b.body.setAttribute('fill-opacity',lerp(.28,.75,roast));
  b.crack.setAttribute('opacity',ramp(t,.4,.41)*(1-shatter));
 });
 lCrack.setAttribute('opacity',ramp(t,.4,.41)*(1-ramp(t,.435,.45)));
 // grind: particles fall into the basket
 basket.setAttribute('opacity',ramp(t,.43,.47)*(1-ramp(t,.93,.97)));
 var tampT=ease(ramp(t,.55,.585)), lift=ease(ramp(t,.59,.62));
 parts.forEach(function(p){
  var f=ease(ramp(t,.445+p.d*.06,.51+p.d*.06));
  var x=lerp(p.sx,p.bx,f), y=lerp(p.sy,p.by,f)-Math.sin(f*Math.PI)*-18;
  y=lerp(y,p.ty,tampT);
  p.e.setAttribute('cx',x.toFixed(1));p.e.setAttribute('cy',y.toFixed(1));
  p.e.setAttribute('fill',dark?'#C9A27A':'#3E2213');p.e.setAttribute('opacity',ramp(t,.445,.455)*(1-ramp(t,.585,.6))*(p.big?.85:.6));
 });
 puckFill.setAttribute('opacity',ramp(t,.575,.6)*lerp(.55,.85,ramp(t,.62,.9)));
 lPuck.setAttribute('opacity',ramp(t,.58,.6)*(1-ramp(t,.66,.68)));
 // tamper
 tamper.setAttribute('opacity',ramp(t,.53,.55)*(1-ramp(t,.6,.62)));
 tamper.setAttribute('transform','translate(0,'+(lerp(250,344,tampT)-lift*60)+')');
 // shot
 var shot=ramp(t,.64,.92), sec=shot*30;
 head.setAttribute('opacity',ramp(t,.6,.63)*(1-ramp(t,.93,.97)));
 water.forEach(function(w,i){w.setAttribute('opacity',ramp(t,.64,.66)*(1-ramp(t,.9,.93))*.5);w.setAttribute('stroke-dashoffset',-(t*900+i*3)%8);});
 cup.setAttribute('opacity',ramp(t,.58,.63));
 var flow=ramp(t,.68,.71)*(1-ramp(t,.9,.92));
 var lvl=lerp(507,472,ease(ramp(t,.69,.92)));
 var sc=mix(dark?STREAM_D:STREAM,ramp(t,.68,.9));
 var w=lerp(.4,1.5,flow);
 stream1.setAttribute('d',flow>0?streamPath(189,410,lerp(410,lvl,Math.min(1,flow*1.4)),w):'');
 stream2.setAttribute('d',flow>0?streamPath(211,410,lerp(410,lvl,Math.min(1,flow*1.4)),w):'');
 stream1.setAttribute('fill',sc);stream2.setAttribute('fill',sc);
 cupLiquid.setAttribute('d','M'+lerp(164,160,(507-lvl)/45)+','+lvl+' L'+lerp(236,240,(507-lvl)/45)+','+lvl+' L236,488 C235,500 225,508 212,508 L188,508 C175,508 165,500 164,488 Z');
 cupLiquid.setAttribute('opacity',ramp(t,.69,.7)*.85);cupLiquid.setAttribute('fill',dark?'#6A3E22':'#3A1E10');
 var cr=ramp(t,.8,.97);crema.setAttribute('opacity',cr*.9);
 crema.setAttribute('d','M161,'+lvl+' L239,'+lvl+' L238.6,'+(lvl+lerp(1,8,cr))+' L161.4,'+(lvl+lerp(1,8,cr))+' Z');
 bubbles.forEach(function(b,i){b.setAttribute('cy',(lvl+2+(i%3)*2).toFixed(1));b.setAttribute('opacity',ramp(t,.86+i*.004,.9+i*.004)*.8);});
 steam.setAttribute('opacity',ramp(t,.95,.99));
 lStream.setAttribute('opacity',flow>0?.9:0);
 lStream.querySelector('text').textContent=sec<10?'acids · caffeine':(sec<20?'sugars · body':'bitters');
 // chapter + clock
 var ci=0;CH.forEach(function(c,i){if(t>=c[0])ci=i;});chapEl.textContent=CH[ci][1];
 var tt;
 if(t<.16)tt='Month '+Math.max(1,Math.round(lerp(1,8,ramp(t,0,.14))));
 else if(t<.3)tt='Week '+Math.max(1,Math.round(lerp(1,3,ramp(t,.16,.29))));
 else if(t<.45){var m=lerp(0,12,ramp(t,.3,.44));tt=Math.floor(m)+':'+String(Math.floor((m%1)*60)).padStart(2,'0')+' min';}
 else if(t<.55)tt=lerp(0,3,ramp(t,.45,.53)).toFixed(1)+' s';
 else if(t<.64)tt='0.5 s';
 else tt=sec.toFixed(1)+' s';
 timeEl.textContent=tt;prog.style.width=(t*100)+'%';
 // readouts
 var h;
 if(t<.16)h=R([['Ripeness',Math.round(ripe*100)+'%'],['Altitude','1,900 m'],['Origin','Yirgacheffe']]);
 else if(t<.3)h=R([['Seeds','2'],['Moisture','11%'],['Process','Washed']]);
 else if(t<.45)h=R([['Bean temp',Math.round(lerp(20,218,ease(roast)))+' °C'],['Mass lost',Math.round(lerp(0,16,roast))+'%'],['Volume','+'+Math.round(lerp(0,60,roast))+'%']]);
 else if(t<.62)h=R([['Dose','18.0 g'],['Median size','~250 µm'],['Fines','~12%']]);
 else h=R([['Pressure',(sec<4?lerp(2,9,sec/4):9).toFixed(1)+' bar'],['In cup',Math.round(lerp(0,36,ease(ramp(t,.69,.92))))+' g'],['TDS',(ramp(t,.69,.92)>0?lerp(16,10,ramp(t,.69,.92)).toFixed(1):'–')+'%'],['Yield',Math.round(lerp(0,20,ramp(t,.69,.92)))+'%']]);
 if(ro.__h!==h){ro.innerHTML=h;ro.__h=h;}
}
var story=root.querySelector('.story-track'),beatsEls=[].slice.call(root.querySelectorAll('.story-beat'));
function progress(){var r=story.getBoundingClientRect(),H=r.height-innerHeight;return clamp(-r.top/H,0,1);}
var visible=false,raf=0;
function frame(){raf=0;var t=window.__storyT!=null?window.__storyT:progress();render(t);
 var mid=innerHeight*.6;beatsEls.forEach(function(b){var rr=b.getBoundingClientRect();b.classList.toggle('on',rr.top<mid&&rr.bottom>mid*.5);});
 if(visible)raf=requestAnimationFrame(frame);}
new IntersectionObserver(function(es){visible=es[0].isIntersecting;if(visible&&!raf)raf=requestAnimationFrame(frame);},{rootMargin:'200px 0px'}).observe(story);
// ---------- the ending: the cup fills the screen (?ending=fill, default) or spills over it (?ending=spill) ----------
// story-gl.js draws it with a shader from root.__end; without WebGL a coffee disc grows from the cup instead.
var MODE=(/[?&]ending=spill\b/.test(location.search))?'spill':'fill';root.setAttribute('data-ending',MODE);
var flood=document.createElement('div');flood.className='story-flood';flood.setAttribute('aria-hidden','true');
root.appendChild(flood);
var sceneEl=document.getElementById('storyScene');
// FILL: the coffee already in the cup is what fills the screen. First it rises to the brim (in the
// drawing), then the same liquid, crema and all, spreads past the cup until it is the whole screen.
// One DOM layer does this with or without WebGL, so every browser sees the same ending.
var CUPL=[58,30,16],CUPD=[106,62,34],END_C=[46,23,9];
function rgbL(a,b,k){return 'rgb('+a.map(function(v,i){return Math.round(lerp(v,b[i],k));}).join(',')+')';}
function renderFlood(T){
 var dark=document.documentElement.getAttribute('data-theme')==='dark';
 var f1=ramp(T,.85,.9),f2=ramp(T,.895,.985),vh=innerHeight,vw=innerWidth,tb=story.getBoundingClientRect().bottom;
 var e=root.__end||(root.__end={});
 ro.style.opacity=1-ramp(T,.85,.88);
 // stage 1: the level rises to the brim, the liquid turns opaque and the crema thickens
 if(f1>0&&MODE==='fill'){
  var lv=lerp(472,450.5,ease(f1));
  cupLiquid.setAttribute('d','M'+lerp(164,160,(507-lv)/45)+','+lv+' L'+lerp(236,240,(507-lv)/45)+','+lv+' L236,488 C235,500 225,508 212,508 L188,508 C175,508 165,500 164,488 Z');
  cupLiquid.setAttribute('opacity',lerp(.85,1,f1));
  crema.setAttribute('opacity',lerp(.9,1,f1));
  crema.setAttribute('d','M160.2,'+lv+' L239.8,'+lv+' L239.4,'+(lv+8)+' L160.6,'+(lv+8)+' Z');
  bubbles.forEach(function(bb,i){bb.setAttribute('cy',(lv+2+(i%3)*2).toFixed(1));});
 }
 var cr=crema.getBoundingClientRect();
 e.x=cr.left+cr.width/2;e.y=cr.top+cr.height/2;e.r=Math.max(10,cr.width/2);e.f=MODE==='fill'?0:ramp(T,.85,.985);e.tb=tb;e.mode=MODE;
 if(MODE!=='fill'){sceneEl.style.transform='';flood.style.display=root.classList.contains('has-gl')?'none':flood.style.display;return;}
 // stage 2: dive into the cup. The scene zooms about the coffee until the liquid is the whole screen;
 // the cup's line-art stays (hairline at any zoom) until the coffee has passed beyond it.
 if(f2<=0){
  sceneEl.style.transform='';sceneEl.style.visibility='';root.classList.remove('diving');
  var lr=cupLiquid.getBoundingClientRect(),sr=sceneEl.getBoundingClientRect();
  if(lr.width>2&&sr.width>2)zoomFrom={ox:(lr.left+lr.width/2-sr.left),oy:(lr.top+lr.height*.62-sr.top),w:lr.width,h:lr.height,cx:lr.left+lr.width/2,cy:lr.top+lr.height*.62};
 }else if(zoomFrom){
  var g=ease(f2),K=1.3*Math.max(vw/zoomFrom.w,vh/(zoomFrom.h*.62)),k=Math.exp(Math.log(K)*g);
  var dx=(vw/2-zoomFrom.cx)*g,dy=(vh/2-zoomFrom.cy)*g;
  root.classList.add('diving');
  // once the backing is opaque the zoomed drawing is hidden, so it can never spill over the lab below
  sceneEl.style.visibility=f2>=.97?'hidden':'';
  sceneEl.style.transformOrigin=zoomFrom.ox+'px '+zoomFrom.oy+'px';
  sceneEl.style.transform='translate('+dx.toFixed(1)+'px,'+dy.toFixed(1)+'px) scale('+k.toFixed(3)+')';
  cupLiquid.setAttribute('fill',rgbL(dark?CUPD:CUPL,END_C,ramp(f2,.2,.9)));
  bubbles.forEach(function(bb){bb.setAttribute('opacity',(.8*(1-ramp(f2,0,.3))).toFixed(3));});
  steam.setAttribute('opacity',1-ramp(f2,0,.25));
 }
 // a flat coffee backing takes over once the screen is all coffee; it is the lab's own top colour, so
 // the story hands over to the lab with no seam and no paper can flash through on a fast scroll
 var FADE=1,on=f2>.9&&tb+FADE>0;
 if(!on){flood.style.display='none';return;}
 var st=flood.style;st.display='block';st.left='0';st.top='0';st.width='100vw';st.height=Math.min(vh,tb+FADE)+'px';
 st.opacity=ramp(f2,.9,.97).toFixed(3);
}
var zoomFrom=null;
// ---------- one header: while the story is on screen, its clock lives in the frosted top strip ----------
var hud=document.createElement('div');hud.className='story-hud';hud.setAttribute('aria-hidden','true');
var clockEl=root.querySelector('.story-clock'),progEl=root.querySelector('.story-progress');
hud.appendChild(chapEl);hud.appendChild(timeEl);hud.appendChild(progEl);document.body.appendChild(hud);
if(clockEl)clockEl.remove();
function renderHud(T){var r=story.getBoundingClientRect();var on=r.top<innerHeight*.5&&r.bottom>innerHeight*.5&&T<.955;
 if(document.body.classList.contains('in-story')!==on)document.body.classList.toggle('in-story',on);}
// the header goes coffee-dark once the crema has filled the screen, and stays so through the lab
var labEl=document.getElementById('lab');
function checkDark(){var r=story.getBoundingClientRect(),T=root.__storyT||0;
 var dark=(T>.955&&r.bottom>68)||(labEl&&labEl.getBoundingClientRect().top<68);
 if(document.body.classList.contains('in-dark')!==dark)document.body.classList.toggle('in-dark',dark);}
addEventListener('scroll',checkDark,{passive:true});
var outro=root.querySelector('.story-outro');
var _render=render;render=function(T){root.__storyT=T;_render(T);renderFlood(T);renderHud(T);prog.style.width=(Math.min(1,T/.955)*100).toFixed(2)+'%';if(outro){outro.style.setProperty('--so',ramp(T,.93,1).toFixed(3));outro.style.setProperty('--sb',ramp(T,.975,.99).toFixed(3));}};
render(0);
})();
