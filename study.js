/* From branch to cup | interface for the eight scroll-driven studies */
(function(){
'use strict';
const root=document.getElementById('story'),track=root.querySelector('.story-track'),stage=root.querySelector('.story-stage'),copy=root.querySelector('.story-beats');
const {renderer,stops,at}=window.Coffee3D;
const names=['Coffee branch','Coffee cherry','Roasted bean','Flat burrs','Tamper & basket','Inside the puck','The pour','Espresso'];
const titles=['branch','cherry','bean','burrs','tamper','puck','pour','cup'];
const sources=[
 ['Perfect Daily Grind · Picking cherries','https://perfectdailygrind.com/2016/04/how-ripe-is-too-ripe-a-video-guide-to-coffee-cherry-picking/'],
 ['Perfect Daily Grind · Inside a cherry','https://perfectdailygrind.com/2016/04/origin-insight-dissecting-the-coffee-cherry-in-2-videos/'],
 ['Textural changes during roasting','https://www.sciencedirect.com/science/article/pii/S0023643800907497'],
 ['The role of fines in espresso extraction','https://pubmed.ncbi.nlm.nih.gov/38453983/'],
 ['Permeability of packed coffee beds','https://www.sciencedirect.com/science/article/pii/S0260877414004737'],
 ['The physics of espresso foam','https://pmc.ncbi.nlm.nih.gov/articles/PMC3140933/'],
 ['X-ray imaging of water in a coffee bed','https://doi.org/10.1063/5.0245167'],
 ['Clive Coffee · Reading a bottomless shot','https://clivecoffee.com/blogs/learn/how-to-use-a-bottomless-portafilter-clive-coffee']
];
const facts=[
 ['Ripening','Fourteen cherries share this branch. Move the slider and watch the fruit ripen at different rates. The greenest cherries are tucked near the growing tip.',
 'Follow the small stems back to the branch. Cherries grow in clusters at the nodes where the leaves meet the stem. Selective pickers can visit the same tree several times, leaving the less mature fruit for another pass.',0],
 ['Dissection','Slide left to close the cherry. Move right to separate the two seeds from the fruit and their papery coverings.',
 'The flat faces of the seeds grow against one another. The curved surfaces face out. During washed processing the skin and pulp are removed first. A sticky layer called mucilage clings to the parchment, which protects the seed as it dries.',1],
 ['Roast','Turn the bean over to find its rounded back. As the roast progresses, the surface darkens and the pale strip in the central crease becomes easier to see.',
 'A bean can grow larger and weigh less at the same time. Water leaves as vapour and the cellular structure expands. Listen to a roaster and you can hear a series of pops called first crack. The clock and temperatures here illustrate one roast profile.',2],
 ['Grinding','Look through the bronze rim to see the feed opening. Move the slider to turn the lower burr beneath the fixed one and follow the grounds into the basket. The cutaway and enlarged gap reveal the grooves.',
 'Two grinds with the same median particle size can contain very different amounts of fine powder. In espresso experiments, increasing the proportion of particles smaller than 100 micrometres slowed the flow through the bed.',3],
 ['Compression','Watch the flat steel base meet the grounds. Its edge fits just inside the basket. At the end of the stroke the tamper lifts away.',
 'The space left between particles forms a network of passages. Packing changes how readily water travels through that network. A level surface can still conceal a less dense patch of grounds underneath.',4],
 ['Wetting','Move the slider to follow the dark band down through the puck. The basket wall is cut away so you can see where water has reached.',
 'The boundary between wetter and drier grounds is called the wetting front. Researchers have tracked it with X-rays during espresso brewing. Here the boundary is exaggerated so you can follow it as pressure builds.',6],
 ['Extraction','Start at the left of the slider to see the first beads. Follow them into a stream, then watch the last drops fall.',
 'A bottomless portafilter leaves the perforated basket exposed. A spouted one collects the same flow and redirects it. The colour varies with the coffee. In this example, 18 grams of grounds yield 36 grams of espresso, a brew ratio of 1 to 2.',7],
 ['View into cup','Tilt the cup toward you. The thin golden surface is crema, a foam carried by the liquid espresso underneath.',
 'As espresso leaves the high-pressure basket, dissolved carbon dioxide forms bubbles. The liquid between them drains and bubbles merge. Notice how a shot changes as it rests. In this example, 36 grams at 10% dissolved solids contain 3.6 grams of extracted coffee.',5]
];
const icons={open:'M14 4h6v6M20 4 10 14M10 5H5v14h14v-5',left:'M19 12H5m6-6-6 6 6 6',right:'M5 12h14m-6-6 6 6-6 6',close:'M5 5l14 14M19 5 5 19',plus:'M5 12h14M12 5v14',minus:'M5 12h14',reset:'M4 10A8 8 0 1 1 6 17M4 4v6h6'};
const ico=k=>'<svg viewBox="0 0 24 24" aria-hidden="true"><path d="'+icons[k]+'"/></svg>';
const $=(s,p=root)=>p.querySelector(s);
const make=(el,cls,parent,html='')=>{let n=document.createElement(el);n.className=cls;n.innerHTML=html;parent.appendChild(n);return n};
function button(node,cls,icon,txt,label){
 let b=make('button','sc-btn '+cls,node,ico(icon)+(txt||''));b.type='button';if(label)b.setAttribute('aria-label',label);return b;
}
const beats=[...copy.querySelectorAll('.story-beat')].slice(0,8),reduced=matchMedia('(prefers-reduced-motion: reduce)');
const surface=make('button','sc-art',stage,'<canvas aria-hidden="true"></canvas>'),canvas=$('canvas',surface);
const nav=make('nav','sc-nav',copy);nav.setAttribute('aria-label','Story chapters');
const previous=button(nav,'','left','','Previous chapter'),counter=make('span','sc-count',nav),next=button(nav,'','right','','Next chapter');
const hint=make('span','sc-note',nav,'Scroll to brew');
const box=make('dialog','sc-dialog',root,'<div class="sc-caption"><span class="sc-tiny"></span></div><div class="sc-detail"><div><canvas class="sc-canvas" tabindex="0"></canvas><div class="sc-tools"><span>Drag to rotate</span></div></div><div class="sc-info"><div class="sc-tiny">From branch to cup</div><h2 id="sc-title"></h2><p></p><label class="sc-range" for="sc-progress"><span></span><output></output></label><input type="range" id="sc-progress" min="0" max="100" step="1"><details><summary>Field notes</summary><p></p><a rel="noopener" target="_blank"></a></details><div class="sc-move"></div></div></div>');
box.setAttribute('aria-labelledby','sc-title');
const view=$('.sc-canvas'),tools=$('.sc-tools'),move=$('.sc-move'),range=$('#sc-progress'),close=button($('.sc-caption'),'sc-close','close','','Close detail');
const smaller=button(tools,'','minus','','Zoom out'),bigger=button(tools,'','plus','','Zoom in'),reset=button(tools,'','reset','','Reset view');
const prior=button(move,'','left','Previous','Previous model'),after=button(move,'','right','Next','Next model');
let current=-1,T=0,index=0,yaw=0,pitch=0,zoom=1,drag=null,renderFrame=0;
const pad=n=>String(n).padStart(2,'0'),presets=[.48,.52,.68,.52,.5,.54,.51,.56];
const chapterProgress=i=>stops[i]+(stops[i+1]-stops[i])*presets[i];
let last='',timer,dirty=true;
// Play and manual scrolling use the same timeline. User input always wins.
const iris=make('div','sc-iris',root);iris.setAttribute('aria-hidden','true');
const player=make('button','sc-btn sc-play',nav);player.type='button';nav.insertBefore(player,hint);
const frames=[0,108,264,396,503,596,714,861,990];
let playing=false,run=0;
function playLabel(){
 const word=playing?'Pause':T>.997?'Replay':'Play';
 player.setAttribute('aria-label',word+' story');
 player.innerHTML='<svg viewBox="0 0 24 24" aria-hidden="true"><path d="'+(playing?'M8 5v14M16 5v14':'M6 4l13 8-13 8Z')+'"/></svg><span>'+word+'</span>';
}
function pause(){if(playing){playing=false;run++;playLabel()}}
player.onclick=()=>{
 if(playing){pause();return}
 const it=++run;
 let progress=window.Coffee3D.timeline(T);
 if(progress>7.976)progress=0;
 const i=Math.floor(progress);
 let frame=frames[i]+(frames[i+1]-frames[i])*(progress-i);
 playing=true;playLabel();let lastTick;
 function play(now){
  if(!playing||it!==run)return;
  if(lastTick!==undefined)frame+=Math.max(0,Math.min(72,now-lastTick))*.030;
  lastTick=now;
  let j=frames.findIndex(x=>x>frame)-1;
  const t=j<0?1:stops[j]+(stops[j+1]-stops[j])*(frame-frames[j])/(frames[j+1]-frames[j]);
  const rect=track.getBoundingClientRect();
  scrollTo(0,scrollY+rect.top+(rect.height-innerHeight)*.84*t);
  if(j<0){pause();return}
  requestAnimationFrame(play)
 }
 requestAnimationFrame(play);
};
for(const event of ['wheel','touchmove','pointerdown','keydown']){
 addEventListener(event,e=>{if(!player.contains(e.target))pause()},{passive:true,capture:true});
}
document.addEventListener('visibilitychange',()=>{if(document.hidden)pause()});
playLabel();
function go(i){
 pause();
 let r=track.getBoundingClientRect(),progress=i===8?1:chapterProgress(i)*.84;
 window.scrollTo({top:scrollY+r.top+(r.height-innerHeight)*progress,behavior:reduced.matches?'instant':'smooth'});
}
previous.onclick=()=>go(Math.max(0,current-1));next.onclick=()=>go(current+1);
const paint=renderer(),second=renderer();

function size(c,fast){
 const w=Math.max(c.clientWidth,1),h=Math.max(1,c.clientHeight),ratio=Math.min(fast?Math.min(1.5,Math.max(1.15,devicePixelRatio)):Math.max(2,devicePixelRatio),Math.sqrt((fast?475000:2200000)/(w*h)));
 const W=Math.round(w*ratio),H=Math.round(h*ratio);
 if(c.width!==W||c.height!==H){c.width=W;c.height=H}
}
function annotation(c,points){
 const g=c.getContext('2d'),w=c.width,h=c.height,d=w/c.clientWidth;
 const ink=getComputedStyle(root).getPropertyValue('--story-ink').trim();
 g.save();g.strokeStyle=g.fillStyle=ink;g.lineWidth=d*.85;
 g.font=(c.clientWidth<520?10:12)*d+'px Menlo, monospace';g.textBaseline='middle';
 // Keep the entire word inside the opaque part of the stage's 3% edge fade.
 const inset=(c===canvas?w*.03:0)+6*d;
 for(let p of points){
  let x=p.x*w,y=p.y*h,tx=w-g.measureText(p.title).width-inset,ty=h*(.5+p.slot*.49);
  if(tx<x+d*14)continue;
  g.beginPath();g.moveTo(x,y);g.lineTo(tx-22*d,ty);g.lineTo(tx-6*d,ty);g.stroke();
  g.beginPath();g.arc(x,y,d*2.1,0,Math.PI*2);g.fill();g.fillText(p.title,tx,ty);
 }
 g.restore();
}
function renderArt(fast){
 if(current<0||surface.hidden)return;
 size(canvas,fast);
 const params=reduced.matches&&!playing?{id:current,phase:presets[current],zoom:.88}:{story:true,zoom:.965};
 const labels=paint(canvas,T,params);
 annotation(canvas,labels);
}
function update(raw){
 let signature=raw.toFixed(6);
 if(!dirty&&update.previous===signature)return;
 update.previous=signature;
 const oldT=T;
 T=Math.max(0,Math.min(1,raw/.84));let i=at(T);
 if(!playing&&((oldT>.997)!==(T>.997)))playLabel();
 if(current!==i||dirty){
  current=i;beats.forEach((el,k)=>{el.classList.toggle('on',k===i);el.inert=k!==i});
  previous.disabled=i===0;counter.textContent=pad(i+1)+' / 08';
  next.setAttribute('aria-label',i===7?'Finish the shot':'Next chapter');
  surface.setAttribute('aria-label','Inspect '+names[i]+' in 3D');
  hint.textContent=i===7?'To the lab':'Scroll to brew';
 }
 let fade=Math.max(0,Math.min(1,(raw-.84)/.055));
 surface.hidden=raw>=.925;
 const finish=Math.min(1,Math.max(0,(raw-.85)/.074));
 if(finish>0&&raw<.99){
  const r=surface.getBoundingClientRect(),radius=finish*finish*Math.hypot(innerWidth,innerHeight);
  iris.style.clipPath='circle('+radius+'px at '+(r.left+r.width*.5)+'px '+(r.top+r.height*.43)+'px)';
  iris.style.display='block';
 }else iris.style.display='none';
 if(raw>=.925&&raw<.99)iris.style.clipPath='none';
 copy.style.opacity=1-fade;copy.inert=fade>=1;
 let key=T.toFixed(5)+'-'+surface.hidden;
 if(!dirty&&key===last)return;
 last=key;dirty=false;clearTimeout(timer);
 renderArt(true);timer=setTimeout(()=>renderArt(false),130);
}
function invalidate(){dirty=true;update(root.__storyT||0)}
const watch=new MutationObserver(invalidate);watch.observe(document.documentElement,{attributeFilter:['data-theme']});
function drawDetail(){
 renderFrame=0;if(!box.open)return;
 size(view,!!drag);
 const p=range.valueAsNumber/100,split=index===1?Math.max(0,(p-.59)/.41):0;
 const markers=second(view,0,{id:index,phase:p,zoom:zoom*[.776,.846-.155*split,.96,1.02,.87,.95,.777,.96][index],turn:yaw,pitch,open:Math.min(1,p/.37),split});
 if(Math.abs(yaw)+Math.abs(pitch)<.22&&zoom<=1.02)annotation(view,markers);
 const stage=index===1?(p<.08?'Whole':p<.37?'Opening':p<=.59?'Cutaway':'Separated'):
  index===5?(p===0?'Dry grounds':p<.22?'First contact':p<.92?'Wetting front':'Wet puck'):
  index===6?(p<.02?'Basket':p<.13?'Beading':p<.2?'Merging':p<.58?'Steady flow':p<.85?'Blonding':p<1?'Last drops':'In the cup'):range.value+'%';
 $('.sc-range output').textContent=stage;
 range.setAttribute('aria-valuetext',stage);
 smaller.disabled=zoom<=.65;bigger.disabled=zoom>=1.85;
}
function schedule(){if(!renderFrame)renderFrame=requestAnimationFrame(drawDetail)}
function home(){drag=null;zoom=1;yaw=0;pitch=0;range.value=presets[index]*100;schedule()}
function inspect(i){
 pause();
 index=(i+8)%8;
 const [label,a,b,key]=facts[index];
 $('#sc-title').textContent=names[index];$('.sc-caption span').textContent='Study '+pad(index+1)+' / 08';
 $('.sc-info > p').textContent=a;$('.sc-range span').textContent=label;$('.sc-info details p').textContent=b;
 const link=$('.sc-info details a');link.textContent=sources[key][0]+' ↗';link.href=sources[key][1];
 $('.sc-info details').open=false;view.setAttribute('aria-label',names[index]+'. Drag or use arrow keys to rotate. Plus and minus to zoom.');
 if(!box.open){box.showModal();document.documentElement.classList.add('sc-lock')}
 box.scrollTop=0;home();
}
beats.forEach((el,k)=>button(el,'sc-inspect','open','Inspect '+titles[k]).onclick=()=>inspect(k));
surface.onclick=()=>inspect(current);prior.onclick=()=>inspect(index-1);after.onclick=()=>inspect(index+1);
close.onclick=()=>box.close();box.addEventListener('close',()=>{document.documentElement.classList.remove('sc-lock');drag=null});
box.addEventListener('click',e=>{if(e.target===box){const r=box.getBoundingClientRect();if(e.clientX<r.left||e.clientX>r.right||e.clientY<r.top||e.clientY>r.bottom)box.close()}});
range.oninput=schedule;reset.onclick=home;
function magnify(d){zoom=Math.max(.65,Math.min(1.85,zoom+d));schedule()}
smaller.onclick=()=>magnify(-.2);bigger.onclick=()=>magnify(.2);
view.onpointerdown=e=>{if(drag)return;drag=[e.clientX,e.clientY,yaw,pitch,e.pointerId];view.setPointerCapture(e.pointerId)};
view.onpointermove=e=>{
 if(!drag||e.pointerId!==drag[4])return;
 yaw=drag[2]+(e.clientX-drag[0])*.012;pitch=Math.min(1.45,Math.max(-1.45,drag[3]+(e.clientY-drag[1])*.012));schedule()
};
view.onlostpointercapture=()=>{drag=null;schedule()};
view.onkeydown=e=>{
 const k=e.key;if(!['ArrowLeft','ArrowRight','ArrowDown','ArrowUp','+','=','-','Home'].includes(k))return;
 e.preventDefault();e.stopPropagation();
 if(k==='Home')home();else if(k==='-'||k==='+'||k==='=')magnify(k==='-'?-.2:.2);
 else {yaw+=k==='ArrowLeft'?-.16:k==='ArrowRight'?.16:0;pitch+=k==='ArrowDown'?.16:k==='ArrowUp'?-.16:0;schedule()}
};
addEventListener('resize',()=>{invalidate();schedule()});
root.classList.add('has-studies');root.drawStudy=update;invalidate();
const shotStart=location.hash==='#pour'||(!location.hash&&document.body.hasAttribute('data-pour'));
if(shotStart||location.hash==='#studies'||document.body.hasAttribute('data-proof')){
 const start=()=>{
  const r=track.getBoundingClientRect();
  const offset=shotStart ? .84*(stops[5]+.215*(stops[6]-stops[5])) : 0;
  scrollTo({top:r.top+scrollY+offset*(r.height-innerHeight),behavior:'instant'});
 };
 requestAnimationFrame(start);
}
})();
