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
var Q=.32; // isometric squash: a circle of radius r reads as an ellipse r × r·Q
function E(cx,cy,rx,ry){return 'M'+(cx-rx)+','+cy+' A'+rx+','+ry+' 0 1 0 '+(cx+rx)+','+cy+' A'+rx+','+ry+' 0 1 0 '+(cx-rx)+','+cy+' Z';}
function FR(cx,cy,rx,ry){return 'M'+(cx-rx)+','+cy+' A'+rx+','+ry+' 0 0 0 '+(cx+rx)+','+cy;}
function BK(cx,cy,rx,ry){return 'M'+(cx-rx)+','+cy+' A'+rx+','+ry+' 0 0 1 '+(cx+rx)+','+cy;}
// a vertical solid (cylinder or frustum): ghost body, back rim hairline, front rim (optionally key)
function solid(cx,y0,r0,y1,r1,par,o){o=o||{};var g=el('g',{},par);
 el('path',{class:'d',d:BK(cx,y1,r1,r1*Q),'stroke-dasharray':'2 3'},g);
 var body=el('path',{class:'c',d:'M'+(cx-r0)+','+y0+' L'+(cx-r1)+','+y1+' A'+r1+','+(r1*Q)+' 0 0 0 '+(cx+r1)+','+y1+' L'+(cx+r0)+','+y0+' A'+r0+','+(r0*Q)+' 0 0 1 '+(cx-r0)+','+y0+' Z',fill:o.fill||'var(--story-ghost)'},g);
 if(o.top!==false)el('path',{class:'c',d:E(cx,y0,r0,r0*Q),fill:o.topFill||'var(--story-ghost)'},g);
 if(o.rim)el('path',{class:'d',d:E(cx,y0+.6,r0-o.rim,(r0-o.rim)*Q)},g);
 if(o.key)el('path',{class:'k',d:FR(cx,y0,r0,r0*Q)},g);
 return g;}
var rnd=(function(s){return function(){s=(s*16807)%2147483647;return (s-1)/2147483646;};})(42);

// ---------- branch (farm) ----------
var branch=el('g',{});
el('path',{class:'c',d:'M-20,120 C60,104 140,112 200,124 C260,136 340,128 420,104'},branch);
function leaf(x,y,ang,L,W,par){var g=el('g',{transform:'translate('+x+','+y+') rotate('+ang+')'},par);
 el('path',{class:'c',d:'M0,0 Q'+(L*.45)+','+W+' '+L+',0 Q'+(L*.45)+','+(-W)+' 0,0 Z',fill:'var(--story-ghost)'},g);
 el('path',{class:'d',d:'M4,0 L'+(L-6)+',0'},g);return g;}
var leaves=[[70,111,-125,58,15],[92,112,118,62,15],[270,132,-62,58,15],[292,131,64,64,16],[352,121,-40,48,13],[30,116,150,46,12],[150,116,-100,40,11]].map(function(a){return leaf(a[0],a[1],a[2],a[3],a[4],branch);});
var cl=[[176,152,13,.85],[214,160,13,.95],[226,140,12,.6],[186,176,12,.3]];
var others=cl.map(function(c){var g=el('g',{},branch);el('path',{class:'d',d:'M'+c[0]+','+(c[1]-c[2])+' L'+(c[0]+(200-c[0])*.4)+',126'},g);var ci=el('circle',{class:'c',cx:c[0],cy:c[1],r:c[2]},g);el('circle',{class:'d',cx:c[0]+c[2]*.35,cy:c[1]+c[2]*.45,r:1.6},g);return {g:g,ci:ci,lag:c[3]};});
el('path',{class:'d',d:'M200,126 L200,186'},branch);

// ---------- hero cherry -> section ----------
var cherry=el('g',{});
var skinL=el('path',{class:'k',d:'M0,-1 A1,1 0 0 0 0,1'},cherry), skinR=el('path',{class:'k',d:'M0,-1 A1,1 0 0 1 0,1'},cherry);
var shade=el('path',{d:'M.62,-.78 A1,1 0 0 1 -.78,.62 A1.15,1.15 0 0 0 .62,-.78 Z',fill:'#000',opacity:.12,stroke:'none'},cherry);
var skinFill=el('circle',{cx:0,cy:0,r:1,stroke:'none'},cherry);
cherry.insertBefore(skinFill,cherry.firstChild);
var navel=el('circle',{class:'d',cx:.35,cy:.45,r:.1},cherry);
var pulp=el('circle',{class:'d',cx:0,cy:0,r:.84},cherry);
var parch=el('ellipse',{class:'d',cx:0,cy:0,rx:.66,ry:.74,'stroke-dasharray':'2 4'},cherry);

// ---------- beans ----------
var beans=[];
function makeBean(side){var g=el('g',{});var sideF=el('ellipse',{cx:2.5,cy:3.5,rx:22,ry:40,stroke:'none'},g);var body=el('ellipse',{class:'k',cx:0,cy:0,rx:22,ry:40},g);
 var cr=el('path',{class:'d',d:'M0,-33 C-8,-12 8,12 0,33'},g);var crack=el('path',{class:'c',d:'M-5,-6 L2,-1 L-3,5 L4,10',opacity:0},g);return {g:g,body:body,sideF:sideF,crack:crack,side:side};}
beans.push(makeBean(-1));beans.push(makeBean(1));
var labels=el('g',{});
function lab(x,y,t,x2,y2){var g=el('g',{opacity:0},labels);el('path',{class:'d',d:'M'+x2+','+y2+' L'+(x-4)+','+(y-3)},g);el('text',{class:'lbl',x:x,y:y},g).textContent=t;return g;}
var lSkin=lab(296,150,'skin',258,168), lPulp=lab(296,198,'pulp',254,198), lPar=lab(296,246,'parchment',240,228), lSeed=lab(296,272,'seed (bean)',222,236);
var lCrack=lab(296,170,'first crack · 196 °C',248,186);

// ---------- grinder particles, basket, tamper ----------
var basket=el('g',{opacity:0});
// the basket as a frustum, then the spout (no handle: the basket reads on its own)
solid(200,330,72,376,60,basket,{rim:4});
solid(200,396,15,406,11,basket,{});
el('path',{class:'c',d:'M192,408 L190,414 M208,408 L210,414'},basket);
var puckG=el('g',{opacity:0},basket);
el('path',{d:'M137,354 L142,374 A58,18.6 0 0 0 258,374 L263,354 Z',fill:'#59381F',stroke:'none'},puckG);
el('path',{d:E(200,354,63,20.2),fill:'#7E5434',stroke:'none'},puckG);
// one clean cylinder outline: the top's far rim, both sides and the bottom's front arc; the top's
// near rim is a thin lighter edge, so nothing sticks out past the silhouette
el('path',{class:'c',d:BK(200,354,63,20.2)+' L258,374 A58,18.6 0 0 1 142,374 Z',fill:'none'},puckG);
el('path',{d:FR(200,354,63,20.2),fill:'none',stroke:'#A87850','stroke-width':1,'vector-effect':'non-scaling-stroke'},puckG);
var puckDots=[];for(var q=0;q<46;q++){var qa=rnd()*6.283,qr=Math.sqrt(rnd())*.9;puckDots.push(el('circle',{cx:(200+Math.cos(qa)*qr*59).toFixed(1),cy:(354+Math.sin(qa)*qr*18.5).toFixed(1),r:(.5+rnd()*.9).toFixed(2),fill:'#2A170C',opacity:.55},puckG));}
var puckFill=puckG;
// the basket's front wall, drawn again over the puck so the coffee reads as sitting inside it
var wallG=el('g',{},basket);
el('path',{d:'M128,330 L140,376 A60,19.2 0 0 0 260,376 L272,330 A72,23 0 0 1 128,330 Z',fill:'var(--story-glass)',stroke:'none'},wallG);
el('path',{class:'c',d:'M128,330 L140,376 M272,330 L260,376'},wallG);el('path',{class:'c',d:FR(200,376,60,19.2)},wallG);el('path',{class:'c',d:FR(200,330,72,23.04)},wallG);
var lPuck=lab(286,398,'18 g · 9 bar',250,376); basket.appendChild(lPuck);
var parts=[];var NP=170;
for(var i=0;i<NP;i++){var big=rnd()<.42, r=big?lerp(1.8,3,rnd()):lerp(.6,1.1,rnd());
 var side=i%2?1:-1, a=rnd()*Math.PI*2, rr=Math.sqrt(rnd());
 var sx=200+side*26+Math.cos(a)*rr*20, sy=196+Math.sin(a)*rr*38;
 var pa=rnd()*6.283, pr=Math.sqrt(rnd()), bx=200+Math.cos(pa)*pr*59, by=354+Math.sin(pa)*pr*18.5-(1-pr)*9;
 var p=el('circle',{cx:sx,cy:sy,r:r,fill:'#3E2213',opacity:0});
 parts.push({e:p,sx:sx,sy:sy,bx:bx,by:by,ty:by+(1-pr)*9,d:rnd()*.5,big:big});}
var tamper=el('g',{opacity:0});
// a thick steel base sized to sit just inside the basket wall, a narrow neck, and a rounded palm knob on top
solid(200,-14,62,8,62,tamper,{rim:5});
el('path',{class:'c',d:'M192,-15 C191,-26 192,-36 188,-46 C183,-55 178,-61 179,-68 C180,-80 191,-85 200,-85 C209,-85 220,-80 221,-68 C222,-61 217,-55 212,-46 C208,-36 209,-26 208,-15 A8,2.6 0 0 1 192,-15 Z',fill:'var(--story-paper)'},tamper);
// the neck meets the base on its visible front edge only: an edge-weight arc, no line across the solid handle
el('path',{class:'c',d:FR(200,-15,8,2.6),fill:'none'},tamper);
el('path',{class:'d',d:'M206,-22 C205,-32 206,-40 210,-48 C215,-56 217,-62 216,-70 M212,-80 C216,-77 218,-73 218,-68'},tamper);
// ---------- shot: group head, water, stream, cup ----------
var head=el('g',{opacity:0});
solid(200,252,80,276,80,head,{rim:12});
el('path',{class:'d',d:E(200,252,24,24*Q)},head);
var dots='';for(var gx=-64;gx<=64;gx+=9)for(var gy=-18;gy<=18;gy+=4.5){if((gx/68)*(gx/68)+(gy/21.8)*(gy/21.8)<.8)dots+='M'+(200+gx)+','+(276+gy)+' h.01 ';}
el('path',{d:dots,stroke:'var(--story-hair)','stroke-width':1.4,'stroke-linecap':'round'},head);
// water: a faint blue sheet from the shower screen to the basket rim, with heavier falling streams
var waterG=el('g',{opacity:0});
el('path',{d:'M140,300 L136,328 A64,20.5 0 0 0 264,328 L260,300 A60,19.2 0 0 1 140,300 Z',style:'fill:var(--story-water-tint);stroke:none'},waterG);
var water=[];for(var w=0;w<11;w++){var wx=140+w*12;var dy=Math.abs(wx-200)*.12;water.push(el('path',{d:'M'+wx+','+(296+dy)+' L'+wx+','+(330+dy),'stroke-dasharray':'7 5','stroke-linecap':'round',style:'stroke:var(--story-water);stroke-width:1.5','vector-effect':'non-scaling-stroke'},waterG));}
var stream1=el('path',{d:'',fill:'#2E160A'}), stream2=el('path',{d:'',fill:'#2E160A'});
var cup=el('g',{opacity:0});
// saucer, then the coffee body seen through the porcelain, the porcelain, and the crema seen through the mouth
el('path',{class:'c',d:E(200,508,74,74*Q),fill:'var(--story-ghost)'},cup);
el('path',{class:'d',d:FR(200,511,74,74*Q)},cup);
el('path',{class:'d',d:E(200,507,36,36*Q)},cup);
el('path',{class:'d',d:BK(200,500,30,30*Q),'stroke-dasharray':'2 3'},cup);
var cupLiquid=el('path',{d:'',fill:'#3A1E10'},cup);
el('path',{class:'c',d:'M158,448 L170,500 A30,9.6 0 0 0 230,500 L242,448 A42,13.4 0 0 1 158,448 Z',fill:'var(--story-glass)'},cup);
var mouthId='storyMouth';var cp=el('clipPath',{id:mouthId},cup);el('path',{d:E(200,448.6,38.6,38.6*Q)},cp);
var surf=el('g',{'clip-path':'url(#'+mouthId+')'},cup);
var inner=el('path',{d:E(200,448.6,38.6,38.6*Q),fill:'var(--story-ghost)',stroke:'none'},surf);
var crema=el('path',{d:'',fill:'#C98A2B',opacity:0},surf);
var stripes=el('path',{d:'',fill:'none',stroke:'#7A4A1C','stroke-width':.6,opacity:0,'vector-effect':'non-scaling-stroke'},surf);
var cremaKey=el('path',{class:'k',d:'',opacity:0},surf);
el('path',{class:'c',d:'M158,448 L170,500 A30,9.6 0 0 0 230,500 L242,448'},cup);
el('path',{class:'c',d:E(200,448,42,42*Q)},cup);
el('path',{class:'d',d:E(200,448.6,38.6,38.6*Q)},cup);
el('path',{class:'c',d:'M241,456 C262,452 264,480 235,486 M240,463 C254,462 254,476 236,479',fill:'none'},cup);
var bubbles=[];for(var b=0;b<22;b++){var ba=rnd()*6.283,bu=.55+.4*Math.sqrt(rnd());bubbles.push({e:el('circle',{cx:0,cy:0,r:lerp(.5,1.6,rnd()*rnd()).toFixed(2),fill:'none',stroke:'#6A3E16','stroke-width':.5,opacity:0},surf),c:Math.cos(ba)*bu,s:Math.sin(ba)*bu});}
var steam=el('g',{opacity:0},cup);
[[186,0],[200,.4],[214,.8]].forEach(function(s){el('path',{d:'M'+s[0]+',440 C'+(s[0]-5)+',430 '+(s[0]+5)+',422 '+s[0]+',410',class:'d st-steam',style:'animation-delay:'+s[1]+'s'},steam);});
var lStream=lab(262,416,'',212,412);


// the liquid as a level L: the body (seen through porcelain) and its surface ellipse
function cupR(L){return lerp(42,30,(L-448)/52)-3.6;}
function setCup(L,cr){var r=cupR(L),ry=r*Q;
 cupLiquid.setAttribute('d','M'+(200-r)+','+L+' L173,498 A27,8.6 0 0 0 227,498 L'+(200+r)+','+L+' A'+r+','+ry+' 0 0 0 '+(200-r)+','+L+' Z');
 crema.setAttribute('d',E(200,L,r,ry));cremaKey.setAttribute('d',FR(200,L,r,ry));
 // tiger striping: soft rings that drift toward the far wall, as crema does in a fresh cup
 var sd='';for(var k=1;k<5;k++){var rr=r*(1-k*.17);sd+=BK(200+k*1.2,L-k*ry*.12,rr,rr*Q)+' ';}stripes.setAttribute('d',sd);
 bubbles.forEach(function(b){b.e.setAttribute('cx',(200+b.c*r).toFixed(1));b.e.setAttribute('cy',(L+b.s*ry).toFixed(1));});
 return r;}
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
 skinFill.setAttribute('opacity',1-open);shade.setAttribute('opacity',.12*(1-open));navel.setAttribute('opacity',.5*(1-ramp(t,.17,.2)));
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
  b.body.setAttribute('fill',mix(ROAST,roast));b.body.setAttribute('fill-opacity',lerp(.55,1,roast));b.sideF.setAttribute('fill',mix(ROAST,Math.min(1,roast+.25)));b.sideF.setAttribute('opacity',lerp(.5,1,roast)*.9);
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
 puckFill.setAttribute('opacity',ramp(t,.575,.6));
 lPuck.setAttribute('opacity',ramp(t,.58,.6)*(1-ramp(t,.66,.68)));
 // tamper
 tamper.setAttribute('opacity',ramp(t,.53,.55)*(1-ramp(t,.6,.62)));
 tamper.setAttribute('transform','translate(0,'+(lerp(250,346,tampT)-lift*60)+')');
 // shot
 var chapter=window.Coffee3D.timeline(t), collected=window.Coffee3D.cupFill(chapter);
 var sec=6.5*ramp(chapter,5.215,6.06)+23.5*ramp(chapter,6.06,6.95),shot=sec/30;
 head.setAttribute('opacity',ramp(t,.6,.63)*(1-ramp(t,.93,.97)));
 waterG.setAttribute('opacity',ramp(t,.64,.66)*(1-ramp(t,.9,.93)));water.forEach(function(w,i){w.setAttribute('stroke-dashoffset',(-(t*1400+i*4)%12).toFixed(1));});
 cup.setAttribute('opacity',ramp(t,.58,.63));
 var flow=ramp(t,.68,.71)*(1-ramp(t,.9,.92));
 var lvl=lerp(498,466,ease(ramp(t,.69,.92)));
 var sc=mix(dark?STREAM_D:STREAM,ramp(t,.68,.9));
 var w=lerp(.4,1.5,flow);
 stream1.setAttribute('d',flow>0?streamPath(190,414,lerp(414,lvl,Math.min(1,flow*1.4)),w):'');
 stream2.setAttribute('d',flow>0?streamPath(210,414,lerp(414,lvl,Math.min(1,flow*1.4)),w):'');
 stream1.setAttribute('fill',sc);stream2.setAttribute('fill',sc);
 setCup(lvl);
 cupLiquid.setAttribute('opacity',ramp(t,.69,.7)*.9);cupLiquid.setAttribute('fill',dark?'#6A3E22':'#3A1E10');
 var cr=ramp(t,.8,.97);crema.setAttribute('opacity',ramp(t,.69,.7));crema.setAttribute('fill',mix(dark?['#6A3E22','#C98A2B']:['#3A1E10','#C98A2B'],cr));
 cremaKey.setAttribute('opacity',ramp(t,.86,.9));stripes.setAttribute('opacity',.35*ramp(t,.86,.92));
 bubbles.forEach(function(b,i){b.e.setAttribute('opacity',ramp(t,.86+i*.003,.9+i*.003)*.75);});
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
 else if(t<.62)tt='0.5 s';
 else tt=sec.toFixed(1)+' s';
 timeEl.textContent=tt;prog.style.width=(t*100)+'%';
 // readouts
 var h;
 if(t<.16)h=R([['Ripeness',Math.round(ripe*100)+'%'],['Altitude','1,900 m'],['Origin','Yirgacheffe']]);
 else if(t<.3)h=R([['Seeds','2'],['Covering','Parchment'],['Process','Washed']]);
 else if(t<.45)h=R([['Bean temp',Math.round(lerp(20,218,ease(roast)))+' °C'],['Mass lost',Math.round(lerp(0,16,roast))+'%'],['Volume','+'+Math.round(lerp(0,60,roast))+'%']]);
 else if(t<.62)h=R([['Dose','18.0 g'],['Median size','~250 µm'],['Fines','~12%']]);
 else {
  var pressure=window.espressoLab?window.espressoLab.brewFrame('espresso',1,sec/30).pressure:0;
  var tds=16-6*collected;
  h=R([['Pressure',pressure.toFixed(1)+' bar'],['In cup',(36*collected).toFixed(1)+' g'],['TDS',collected?tds.toFixed(1)+'%':'–'],['Yield',Math.round(2*collected*tds)+'%']]);
 }
 if(ro.__h!==h){ro.innerHTML=h;ro.__h=h;}
}
var story=root.querySelector('.story-track'),beatsEls=[].slice.call(root.querySelectorAll('.story-beat'));
function progress(){var r=story.getBoundingClientRect(),H=r.height-innerHeight;return clamp(-r.top/H,0,1);}
var visible=false,raf=0;
function frame(){raf=0;var t=window.__storyT!=null?window.__storyT:progress();render(t);
 if(root.drawStudy)root.drawStudy(t);else {var mid=innerHeight*.6;beatsEls.forEach(function(b){var rr=b.getBoundingClientRect();b.classList.toggle('on',rr.top<mid&&rr.bottom>mid*.5);});}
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
  var lv=lerp(466,450,ease(f1));setCup(lv);
  cupLiquid.setAttribute('opacity',lerp(.9,1,f1));
 }
 var cr=crema.getBoundingClientRect();
 e.x=cr.left+cr.width/2;e.y=cr.top+cr.height/2;e.r=Math.max(10,cr.width/2);e.f=MODE==='fill'?0:ramp(T,.85,.985);e.tb=tb;e.mode=MODE;
 if(MODE!=='fill'){sceneEl.style.transform='';flood.style.display=root.classList.contains('has-gl')?'none':flood.style.display;return;}
 // stage 2: dive into the cup. The scene zooms about the coffee until the liquid is the whole screen;
 // the cup's line-art stays (hairline at any zoom) until the coffee has passed beyond it.
 if(f2<=0){
  sceneEl.style.transform='';sceneEl.style.visibility='';root.classList.remove('diving');
  var lr=crema.getBoundingClientRect(),sr=sceneEl.getBoundingClientRect();
  if(lr.width>2&&sr.width>2)zoomFrom={ox:(lr.left+lr.width/2-sr.left),oy:(lr.top+lr.height/2-sr.top),w:lr.width,h:lr.height,cx:lr.left+lr.width/2,cy:lr.top+lr.height/2};
 }else if(zoomFrom){
  var g=ease(f2),K=1.25*Math.max(vw/zoomFrom.w,vh/zoomFrom.h),k=Math.exp(Math.log(K)*g);
  var dx=(vw/2-zoomFrom.cx)*g,dy=(vh/2-zoomFrom.cy)*g;
  root.classList.add('diving');
  // once the backing is opaque the zoomed drawing is hidden, so it can never spill over the lab below
  sceneEl.style.visibility=f2>=.97?'hidden':'';
  sceneEl.style.transformOrigin=zoomFrom.ox+'px '+zoomFrom.oy+'px';
  sceneEl.style.transform='translate('+dx.toFixed(1)+'px,'+dy.toFixed(1)+'px) scale('+k.toFixed(3)+')';
  crema.setAttribute('fill',rgbL([201,138,43],END_C,ramp(f2,.15,.85)));cremaKey.setAttribute('opacity',1-ramp(f2,0,.4));stripes.setAttribute('opacity',.35*(1-ramp(f2,.2,.6)));
  bubbles.forEach(function(bb){bb.e.setAttribute('opacity',(.75*(1-ramp(f2,0,.3))).toFixed(3));});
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
