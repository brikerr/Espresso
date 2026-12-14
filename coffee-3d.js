// Orthographic coffee studies. Local coordinates are right/up/front.
// A CPU depth buffer keeps the same manipulable geometry on machines without WebGL.
(function(global){
'use strict';
const {cos,sin,PI,abs,sqrt,pow,max,min,exp,floor}=Math, TAU=2*PI;
const mix=(a,b,t)=>a+(b-a)*t, clamp=x=>min(1,max(x,0)), ramp=(x,a,b)=>clamp((x-a)/(b-a)),smooth=x=>x*x*(3-2*x),ease=(x,a,b)=>smooth(ramp(x,a,b));
function tint(colors,s){let t=clamp(s)*(colors.length-1),i=min(colors.length-2,floor(t));return colors[i].map((c,j)=>mix(c,colors[i+1][j],t-i))}
let seed=23;
const rand=()=>((seed=seed*16807%2147483647)/2147483647);
const cache=new Map();
function grid(key,m,n,fn){
 if(cache.has(key))return cache.get(key);
 if(key.startsWith('cherrytrue'))for(const k of cache.keys())if(k.startsWith('cherrytrue'))cache.delete(k);
 const count=(m+1)*(n+1),v=new Float32Array(count*9),step=m+1;
 for(let j=0;j<=n;j++)for(let i=0;i<=m;i++){
  let k=(j*step+i)*9,p=fn(i/m,j/n);
  v[k]=p[0];v[k+1]=p[1];v[k+2]=p[2];v[k+3]=p[3]??1;v[k+4]=p[4]??i/m;v[k+5]=p[5]??j/n;
 }
 for(let j=0;j<=n;j++)for(let i=0;i<=m;i++){
  let k=(j*step+i)*9,a=i?k-9:k,b=i<m?k+9:k,c=j?k-step*9:k,d=j<n?k+step*9:k;
  let x=v[b]-v[a],y=v[b+1]-v[a+1],z=v[b+2]-v[a+2],u=v[d]-v[c],w=v[d+1]-v[c+1],r=v[d+2]-v[c+2];
  let A=y*r-z*w,B=z*u-x*r,C=x*w-y*u,l=sqrt(A*A+B*B+C*C)||1;
  v[k+6]=A/l;v[k+7]=B/l;v[k+8]=C/l;
 }
 const mesh={m,n,v,buf:new Float32Array(count*8)};if(!key.startsWith("dynamic"))cache.set(key,mesh);return mesh;
}
// Composable rigid transforms, Z roll followed by Y orbit and X tilt.
function transform(parent,x=0,y=0,z=0,s=1,rx=0,ry=0,rz=0,sy=s,sz=s){
 const a=cos(rx),b=sin(rx),c=cos(ry),d=sin(ry),e=cos(rz),f=sin(rz);
 let r=[c*e*s,-c*f*sy,d*sz,x,(a*f+b*d*e)*s,(a*e-b*d*f)*sy,-b*c*sz,y,(b*f-a*d*e)*s,(b*e+a*d*f)*sy,a*c*sz,z];
 if(!parent)return r;
 let q=[];
 for(let i=0;i<12;i+=4)for(let j=0;j<4;j++)q[i+j]=parent[i]*r[j]+parent[i+1]*r[j+4]+parent[i+2]*r[j+8]+(j===3?parent[i+3]:0);
 return q;
}
const noise=new Float32Array(512*512),grain=new Float32Array(noise.length),fine=new Float32Array(noise.length);
for(let i=0;i<noise.length;i++)noise[i]=rand()-.5;
function field(x,y){
 let a=x|0,b=y|0,i=(b&511)<<9,j=((b+1)&511)<<9,u=a&511,v=(a+1)&511;
 return mix(mix(noise[i+u],noise[i+v],x-a),mix(noise[j+u],noise[j+v],x-a),y-b);
}
for(let i=0;i<noise.length;i++){
 let x=i&511,y=i>>9;
 grain[i]=field(x/64,y/64)*.65+field(x/16,y/16)*.52+field(x/6,y/6)*.29+field(x/3,y/3)*.28+noise[i]*.27;
 fine[i]=noise[i]*.7+field(x/3,y/3)*.7+field(x/8,y/8)*.35;
}
function renderer(){
 let img,D,W,H,K,ctx,tex;
 // interpolate the illumination, depth and texture coordinates over each triangle
 function triangle(v,a,b,c){
  let ax=v[a],ay=v[a+1],bx=v[b],by=v[b+1],cx=v[c],cy=v[c+1];
  let x0=max(0,Math.ceil(min(ax,bx,cx))),x1=min(W-1,floor(max(ax,bx,cx))),y0=max(0,Math.ceil(min(ay,by,cy))),y1=min(H-1,floor(max(ay,by,cy)));
  if(x1<x0||y1<y0)return;
  let det=(bx-ax)*(cy-ay)-(cx-ax)*(by-ay);if(abs(det)<.0001)return;
  let du=(cy-ay)/det,dv=(ay-by)/det,eu=(ax-cx)/det,ev=(bx-ax)/det;
  for(let y=y0;y<=y1;y++){
   let u=(x0-ax)*du+(y-ay)*eu,w=(x0-ax)*dv+(y-ay)*ev;
   for(let x=x0,i=y*W+x;x<=x1;x++,i++,u+=du,w+=dv){
    let r=1-u-w;if(u<-.000001||w<-.000001||r<-.000001)continue;
    let z=r*v[a+2]+u*v[b+2]+w*v[c+2];if(z<=D[i])continue;
    D[i]=z;let f=r*v[a+3]+u*v[b+3]+w*v[c+3],g=r*v[a+4]+u*v[b+4]+w*v[c+4],
    s=r*v[a+5]+u*v[b+5]+w*v[c+5],t=r*v[a+6]+u*v[b+6]+w*v[c+6],j=((s|0)&511)+(((t|0)&511)<<9),p=grain[j],q=fine[j],h=i*4;
    f*=1+p*tex[3]+q*tex[4];g*=max(0,1+q*tex[5]);
    if(tex[6]===1){ // small waxy lenticels
     if(q>.638)g+=20;else if(q<-.64)f*=.88;
    }else if(tex[6]===2){ // wood grain
     f*=1+.084*sin(t*.33+p*4+sin(s*.012)*3)+.043*sin(t*1.63+p*8)+.12*grain[(((s>>3)&511)+(((t*2|0)&511)<<9))];
    }else if(tex[6]===3){ // foam
     f*=1+.072*sin(p*9+s*.025+sin(t*.026)*1.6);
     if(q<-.53)f*=.69;if(q>.56)g+=28;
     if(p+.26*q<-.535)f*=.84;
    }else if(tex[6]===4){ // coffee fissures
     f*=1-.27*max(0,1-abs(p+.12)*33)+.05*sin(s*.55+p*12);
    }
    let out=img.data;
    // Render the clear vessel after its contents. The reflected softbox is
    // strongest at grazing angles and along the polished edges.
    if(tex[6]===5){
     const alpha=clamp(f+g/260),under=(1-alpha)*out[h+3]/255,total=alpha+under;
     for(let k=0;k<3;k++)out[h+k]=((tex[k]+.48*g)*alpha+out[h+k]*under)/total;
     out[h+3]=255*total;
     continue;
    }
    out[h]=tex[0]*f+g;out[h+1]=tex[1]*f+g*.963;out[h+2]=tex[2]*f+g*.89;out[h+3]=255;
   }
  }
 }
 function draw(mesh,A,color,kind='matte',light=1){
  const {v,m,n,buf}=mesh;
  let gloss=materials[kind];tex=[...color,...gloss.slice(2)];
  let l0=1/(A[0]**2+A[4]**2+A[8]**2),l1=1/(A[1]**2+A[5]**2+A[9]**2),l2=1/(A[2]**2+A[6]**2+A[10]**2);
  for(let k=0,i=0;k<v.length;k+=9,i+=8){
   let x=v[k],y=v[k+1],z=v[k+2];
   buf[i]=W*.5+K*(A[0]*x+A[1]*y+A[2]*z+A[3]);buf[i+1]=H*.5-K*(A[4]*x+A[5]*y+A[6]*z+A[7]);buf[i+2]=K*(A[8]*x+A[9]*y+A[10]*z+A[11]);
   let a=v[k+6]*l0,b=v[k+7]*l1,c=v[k+8]*l2;
   let X=A[0]*a+A[1]*b+A[2]*c,Y=A[4]*a+A[5]*b+A[6]*c,Z=A[8]*a+A[9]*b+A[10]*c;
   let norm=(Z<0?-1:1)/(sqrt(X*X+Y*Y+Z*Z)||1);X*=norm;Y*=norm;Z*=norm;
   // Diffuse softbox high on the left, paper bounce and a weaker rear strip.
   const diffuse=clamp((-.51*X+.64*Y+.535*Z+.57)/1.57),rim=(1-Z)**3;
   const key=max(0,-.352*X+.369*Y+.858*Z),fill=max(0,.774*X+.238*Y+.585*Z);
   let inten=.407+.687*diffuse+.074*Y+.074*Z+.113*max(0,X-.33)+.046*rim;
   let spec=gloss[0]*(.55*pow(key,gloss[1]*.55)+.16*pow(key,gloss[1]*.119)+.23*pow(fill,19));
   spec+=rim*(10+gloss[0]*.26);
   let R=2*X*Z,B=2*Y*Z;
   if(kind==='glass'||kind==='smoke'){
    const gray=kind==='smoke';
    inten=(gray?.28:.048)+.42*rim;
    spec=18*exp(-((X+.58)**2)*22)+103*exp(-((X+.63)**2)*230)+46*exp(-((X-.79)**2)*590)+19*exp(-((X-.69)**2)*90)+47*rim;
   }else if(kind==='metal'||kind==='bronze'||kind==='graphite'){
    // Brushed anisotropic reflections, with long light and dark studio panels.
    const anod=kind==='graphite',brass=kind==='bronze';
    let x=R+.115*B;
    const soft=exp(-((x+.57)**2)*12),narrow=exp(-((x-.66)**2)*54);
    inten=.32+.17*Y+.19*Z+.32*soft+.2*narrow+.16*exp(-((B-.58)**2)*26)-.27*exp(-((x-.23)**2)*31)-.14*exp(-((x+.92)**2)*30);
    spec=(83*exp(-((x+.675)**2)*120)+58*exp(-((x-.73)**2)*154)+32*rim+22*max(0,Y)+54*exp(-((B-.71)**2)*98))*(anod?.32:brass?.69:1);
   }else if(kind==='glaze'||kind==='coffee'||kind==='skin'||kind==='pulp'||kind==='wood'){
    const rect=exp(-(((R+.52)/.24)**4+((B-.67)/.21)**4));
    const stripe=exp(-((R-.736)**2)*180-((B-.24)**2)*6);
    spec+=gloss[0]*(.35*rect+.41*stripe);
    if(kind==='glaze'){inten=.27+.61*inten+.095*max(0,Y);spec+=35*exp(-((X+.62)**2)*97)*max(0,Z);}
    if(kind==='skin')inten+=.064*max(0,-Y);
   }
   buf[i+3]=inten*v[k+3]*light;buf[i+4]=spec*v[k+3]*light;buf[i+5]=(v[k+4]+3)*512;buf[i+6]=(v[k+5]+3)*512;
  }
  for(let j=0;j<n;j++)for(let i=0;i<m;i++){
   let k=(j*(m+1)+i)*8,p=k+(m+1)*8;
   triangle(buf,k,k+8,p);triangle(buf,p,k+8,p+8);
  }
 }
 function finish(){
  // View-space contact shadows at two radii. Ignore disjoint surfaces behind the subject.
  const data=img.data, r=max(1,Math.round(.014*K)),b=r*4, offsets=[r,-r,W*r,-W*r,b,-b,W*b,-W*b,b+W*b,-b+W*b,b-W*b,-b-W*b];
  for(let i=0;i<D.length;i++){
   let z=D[i];if(z===-Infinity)continue;
   let acc=0;
   for(let j=0;j<12;j++){let d=D[i+offsets[j]]-z;
    if(d>0&&d<.71*K)acc+=min(1,d/(j<4?r:b))*(1-d/(.71*K))}
   let f=1-.047*max(0,acc-2.37),k=i*4;
   data[k]*=f;data[k+1]*=f;data[k+2]*=f;
  }
  ctx.putImageData(img,0,0);
 }
 return function(canvas,t,options={}){
  ctx=canvas.getContext('2d');
  if(!D||W!==canvas.width||H!==canvas.height){W=canvas.width;H=canvas.height;img=ctx.createImageData(W,H);D=new Float32Array(W*H)}
  img.data.fill(0);D.fill(-Infinity);K=min(W/3.18,H/2.61)*(options.zoom||1);
  let labels=[];
  function mark(A,x,y,z,title,slot){
   labels.push({x:.5+K/W*(A[0]*x+A[1]*y+A[2]*z+A[3]),y:.5-K/H*(A[4]*x+A[5]*y+A[6]*z+A[7]),title,slot});
  }
  scene(t,options,draw,mark);finish();return labels;
 };
}
// gloss strength, exponent, broad variation, micrograin, specular scatter, finish
const materials={
 glass:[0,0,0,0,0,5],smoke:[0,0,0,0,0,5],matte:[15,22,.12,.05,.6],leaf:[38,58,.16,.066,.4],skin:[144,85,.124,.053,.24,1],
 pulp:[112,88,.18,.068,.84,1],parchment:[26,40,.17,.13,.6],seed:[37,38,.16,.09,.9],
 roast:[53,70,.33,.16,1.24,4],metal:[80,72,.017,.038,.06],bronze:[70,61,.033,.046,.05],graphite:[32,46,.021,.081,.1],wood:[62,52,.19,.085,.22,2],
 liquor:[21,82,.106,.04,.22],chip:[29,38,.67,.64,.74,4],grounds:[9,30,.64,.69,1],glaze:[62,128,.014,.006,.03],coffee:[96,97,.085,.04,.24],foam:[30,58,.206,.086,.64,3]
};
const F=transform;
const green=[110,136,48],scarlet=[182,19,27],steel=[205,205,202],porcelain=[236,225,207];
const ripe=s=>tint([green,[163,166,34],[234,178,32],[219,68,14],scarlet,[138,9,26]],s);
function oval(m=36,n=21){return grid('o'+m+':'+n,m,n,(u,v)=>{
 let a=TAU*u,b=(v-.5)*3.1414;
 return [cos(b)*sin(a),sin(b),cos(a)*cos(b),1,u,.5*v];
})}
function rod(draw,A,key,path,rad,col,mat='wood',steps=13){
 draw(grid(key,10,steps,(u,v)=>{
  let a=TAU*u,p=path(v),r=rad*(1-.37*v+.04*sin(v*26));return [p[0]+r*cos(a),p[1],p[2]+r*sin(a),.94+.08*sin(3*a),u*.23,v*.6]
 }),A,col,mat);
}
function leafMesh(){
 return grid('leaf',50,70,(u,v)=>{
  const a=2*u-1,h=abs(a),b=v+(.05+.085*v)*h*(1-v),w=.27*pow(max(.00001,sin(v*PI)),.78)*(1+.043*sin(27*v)+.026*cos(39*v));
  let vein=abs(sin((v-.158*h+.032*h*h)*PI*9)),rib=exp(-h*52),ridge=exp(-vein*7);
  return [a*w+.05*v*v, v, .146*sin(v*PI)-.07*v*v+.074*h*h*sin(v*PI)+.009*ridge+.014*rib+.009*sin(h*21+v*19)+.018*sin(v*24)*h,
   .85+.1*sin(v*PI)+.40*ridge+.62*rib+.10*vein+.06*sin(v*21+h*19),u*.49,b];
 });
}
function twig(t,A,draw,mark,plucked=false){
 let main=grid('branch',18,56,(u,v)=>{
  let x=v*2.06-1.19,a=u*TAU,r=.036*(1.1-.58*v+.13*sin(v*32)+.09*sin(5*a));
  return [x,.26+.24*x+.094*sin(2.8*x)+cos(a)*r,.04*sin(x*4)+sin(a)*r,.95+.16*sin(6*a+v*8),v*1.5,u*.19]
 });
 draw(main,A,[113,83,36],'wood');
 for(let [x,y,z,l,r,tilt,turn] of [
 [-.9,-.011,-.04,.78,.55,-.26,.14],[-.79,.015,-.11,.78,-.38,-.33,-.3],[-.71,.01,-.02,.74,2.36,.15,.56],[-.13,.19,-.1,.92,.55,-.06,-.31],[.07,.29,-.12,.93,-.46,-.34,.26],[.69,.50,-.09,.75,-.96,-.05,-.11],[.68,.5,-.06,1.02,-2.25,.4,.25],[.61,.49,-.38,1.19,-2.85,-.19,.3],[.2,.27,-.22,1.06,2.51,-.17,-.08]]){
  let g=F(A,x,y,z,l,tilt,turn,r);
  rod(draw,A,'joint'+x,k=>[x,y+(.26+.24*x+.094*sin(2.8*x)-y)*k,z*(1-k)+.04*sin(x*4)*k],.013,[84,90,32],'matte',5);
  draw(leafMesh(),g,y>.4?[45,88,36]:[47,78,30],'leaf');
  rod(draw,g,'rib',v=>[.05*v*v,v,.146*sin(v*PI)-.07*v*v+.022],.003,[184,188,87],'matte',28);
 }
 let fruits=[[-.83,-.2,-.01,.135,.28],[-.57,-.17,.00,.158,.89],[-.74,-.38,.10,.155,.66],[-.32,.06,.05,.16,.91],[-.15,-.12,.11,.169,1.05],[.13,-.11,.05,.175,1.12],[.31,.06,.15,.153,.87],[.47,.26,.13,.152,.22],[.7,.23,.24,.136,.43],[.29,-.28,.25,.164,.45],[-.36,-.35,.26,.164,1.19],[-.055,.115,.31,.166,1.23],[.17,.145,.27,.17,.75],[-.06,-.39,.42,.19,1.02]];
 fruits.forEach(([x,y,z,r,k],i)=>{
  let dx=.09*cos(i*4),h=.26+.24*(x+dx)+.094*sin(2.8*(x+dx));
  rod(draw,A,'ped'+i,v=>[x+v*dx,y+(h-y)*v,z*(1-v)+.04*sin((x+dx)*4)*v],.016,[95,100,31],'matte',5);
  if(plucked&&i===13)return;
  let B=F(A,x,y,z,r,-.24,0,-dx*2);
  draw(oval(32,20),F(B,0,0,0,.93,0,0,0,1.12,.93),ripe(clamp(.1+.86*t*k)),'skin');
  draw(oval(12,7),F(B,0,-1.095,0,.126,0,0,0,.045,.12),[64,29,15]);
 });
}
function shell(half,opened=0){
 let slice=Math.min(1,opened);
 return grid('cherry'+half+':'+slice,half?40:70,52,(u,v)=>{
  let a=(u-.5)*PI*(1-slice)+(half?-.5*PI*slice:PI),b=(v-.5)*3.1414,r=cos(b)*(1+.026*cos(a*3+b)+.022*sin(2*b+.4));
  return [.889*r*sin(a),1.012*sin(b)-.117*exp(-r*r*19)*v,.84*r*cos(a),.96+.05*cos(5*a+2*b),(a/PI+.5)*1.6,v*1.5];
 });
}
function inside(kind){
 return grid('in'+kind,120,kind?23:6,(u,v)=>{
  let a=u*TAU,x=cos(a),y=sin(a),r=kind?(.91-.90*v):1-.09*v;
  let d=1+.022*sin(2*Math.asin(y)+.4)+.026*x*y;
  return [.892*x*r*d,1.012*y*r-.117*exp(-x*x*19)*max(0,y)*r,.006+(kind?.084*sin(PI*v)+.027*sin(26*a+17*v)*sin(v*PI)+.006*cos(a*74+v*12):.014*sin(v*PI)),
    kind?.91+.14*cos(23*a+v*5)*sin(v*PI)+.065*sin(53*a)-.32*v:.96+.23*v,x*.53*r,y*.6*r]
 });
}
function kernel(side){
 return grid('kernel'+side,64,46,(u,v)=>{
  let a=u*TAU,b=(v-.5)*3.141, h=sin(b),w=cos(b),f=sin(a);
  let x=side*(f>0?.489*f*w:-.125*f*-1*w);
  return [x+.023*sin(h*4),.725*h,.372*cos(a)*w*(1+.037*sin(11*f+4*h))-.07*h*h,
  .97+.035*cos(14*a+3*h)-.18*max(0,-f)+.04*sin(h*8+a),u,v*.92];
 });
}
function cherry(A,open,split,draw,mark,follow=false){
 let B=F(A,0,.16*split,-split*.46,1,0,-split*.37);
 draw(shell(false),B,scarlet,'skin');
 rod(draw,B,'stem',v=>[-.11*v+.024*sin(PI*v),.865+.326*v,-.045-v*.14],.087,[101,100,31],'wood');
 draw(oval(28,12),F(B,0,.91,-.022,.147,0,0,0,.074,.145),[98,91,25],'wood');
 draw(inside(0),B,[218,51,28],'skin');
 draw(inside(1),B,[241,166,76],'pulp');
 for(let side of [-1,1]){
  let k=F(A,side*(.149+.698*split)-.412*split,-.037-.14*split,.07+.51*split,1,0,side*(.083+split*.32),-side*.038);
  draw(kernel(side),F(k,-side*.19*split,0,-.050-.29*split,1.12,0,0,0,1.084,1.15),[251,212,141],'parchment');
  if(!follow||side<0)draw(kernel(side),F(k,0,0,.065+.33*split,.993),[184,178,112],'seed');
 }
 if(open<.999){
  
  draw(shell(true,open),A,scarlet,'skin');
 }
 if(open>.94&&split<.09){mark(B,.587,.689,0,'skin',-.60);mark(B,.727,.334,.04,'pulp',-.24);mark(A,.573,.041,.261,'parchment',.13);mark(A,.315,-.285,.39,'seed',.52)}
}
function bean(A,r,draw,mark){
 const g=grid('bean',142,92,(u,v)=>{
  let a=(u-.5)*TAU,b=(v-.5)*3.14145,x=sin(a),z=cos(a),y=sin(b),w=pow(cos(b),.84),d=x+.073*sin(4*y+.12)+.008*cos(y*23);
  let crease=z>0?exp(-abs(d)*24):0,edge=z>0?exp(-abs(abs(d)-.096)*13):0;
  let shag=.009*sin(18*a+9*y)+.004*cos(32*a+19*y)+.003*cos(a*52-27*y);
  return [(.696+.037*y)*w*x+.036*y*y,1.01*y+.04*x*w,
    w*(z*(z>0?.324:.558)-.241*crease+.05*edge+shag+.027*sin(y*5+x*2)),
    .98-.69*crease+.135*edge+shag*4+.04*sin(a*18),u*2.8,v*1.5];
 });
 let c=tint([[155,165,117],[188,180,113],[196,143,63],[151,81,32],[104,48,21],[56,26,16]],r);
 draw(g,A,c,r>.44?'roast':'seed');
 draw(grid('silver',6,110,(u,v)=>{
   let y=(v-.5)*1.81,w=sqrt(1-y*y),x=-.073*sin(4*y+.12)-.008*cos(y*23);
   return [.696*w*x+.036*y*y+(u-.5)*.023*(1+.7*sin(y*31)),y,w*(.198+.02*cos(y*47)+.01*sin(6*u)),.94+.23*sin(y*88)]
 }),A,tint([[215,199,152],[143,83,37]],r),'parchment');
 if(r>.6){mark(A,.36,.54,.24,'surface',-.53);mark(A,-.012,-.16,.26,'crease',.26)}
}

// Turned profiles are specified as [radius, elevation, optional ambient shade].
function turned(draw,A,name,profile,col,mat='metal',sweep=1,start=0,segments=96){
 draw(grid(name,segments,profile.length-1,(u,v)=>{
  let [r,y,f=1]=profile[Math.round(v*(profile.length-1))],a=(u*sweep+start)*TAU;
  return [r*sin(a),y,r*cos(a),f,u*2,y*.87]
 }),A,col,mat);
}
function disk(draw,A,key,r,y,h,col,mat='metal'){
 turned(draw,A,key,[[.0001,y-h,.6],[r*.97,y-h,.73],[r,y-h*.86],[r,y-h*.14],[r*.978,y],[.0001,y]],col,mat);
}
function burr(B,draw,upper){
 const A=upper?F(B,0,0,0,1,PI):B;
 turned(draw,A,'hub',[[.29,.026],[.29,-.157,.5],[.72,-.157,.62],[.756,-.13],[.756,-.02],[.738,.006],[.34,.006],[.29,.026]],steel);
 for(let i=0;i<32;i++){
  let C=F(A,0,0,0,1,0,i*TAU/32);
  draw(grid('flute',7,12,(u,v)=>{
   let a=(u*.96+v*1.55)*TAU/32,r=.294+.452*v,h=u<.72?u/.72:(1-u)/.28;
   return [r*cos(a),h*(.133-v*.021),r*sin(a),.49+.53*h];
  }),C,[188,186,181],'metal');
 }
}
const motes=Array.from({length:575},()=>[rand(),rand(),rand(),rand(),rand()]);
// The fixed ring and moving burr share an axis in the chamber. Leave the
// front sector open so the opposing cutting faces remain visible.
function mill(B,draw,angle,spread=0){
 const iron=[51,50,49],brass=[174,115,56],rim=[165,168,167];
 const gap=.309+.158*spread;
 const U=F(B,0,gap,0,1);
 burr(U,draw,true);burr(F(B,0,0,0,1,0,angle),draw,false);
 // Central feed has a real recessed, dark annular wall and a flared lip.
 turned(draw,U,'funnel',[[.291,.012,.25],[.291,.153,.37],[.301,.176,.58],[.359,.217,.72],[.455,.282,.95],[.505,.300],[.527,.298],[.534,.280],[.49,.18],[.47,.15,.6]],iron,'graphite');
 turned(draw,U,'feed-bead',[[.504,.291],[.505,.306],[.532,.306],[.537,.292],[.504,.291]],brass,'bronze');
 turned(draw,U,'seat',[[.455,.156,.7],[.492,.192],[.741,.192],[.768,.175],[.77,.143],[.754,.129]],rim);
 turned(draw,U,'band',[[.739,.174],[.79,.171],[.801,.155],[.801,.049],[.793,.03],[.748,.024]],iron,'graphite');
 turned(draw,B,'carrier',[[.754,-.015],[.788,-.021],[.8,-.035],[.8,-.135],[.774,-.169],[.725,-.17]],iron,'graphite');
 disk(draw,B,'drive',.298,.006,.156,[90,82,71],'graphite');
 // Housing cutaway, including the section faces at both ends.
 const sweep=.585,side=(1-sweep)/2;
 turned(draw,F(B,0,-.14,0,1,0,0,0,(gap+.607)/.916,1),'back',[[.805,0,.45],[.805,.56,.48],[.849,.56],[.87,.54],[.87,.008],[.805,0]],iron,'graphite',sweep,side);
 for(let sign of [-1,1]){
  let a=sign*side*TAU;
  const rail=F(B,.821*sin(a),-.145,.821*cos(a),1,0,a,0,gap+.461,1);
  turned(draw,rail,'rails',[[.001,0],[.059,0],[.059,1],[.001,1]],iron,'graphite',1,0,28);
  for(let level of [-.09,gap+.098]){
   const nut=F(B,.821*sin(a),level,.821*cos(a),1,0,a);
   disk(draw,nut,'trim',.061,0,.045,brass,'bronze');
  }
 }
 // Annular catch ring with an open throat above the basket.
 turned(draw,B,'collector',[[.449,-.303,.42],[.466,-.296,.6],[.80,-.137,.6],[.868,-.133],[.866,-.16],[.824,-.196],[.521,-.32],[.521,-.351],[.457,-.351],[.449,-.303]],rim);
 turned(draw,B,'lowertrim',[[.456,-.351],[.523,-.351],[.524,-.332],[.459,-.332]],iron,'graphite');
 for(let k=0;k<6;k++){
  let a=(k+.5)*TAU/6;
  const bolt=F(U,.632*sin(a),.193,.632*cos(a),1,0,a);
  disk(draw,bolt,'bolt',.042,.008,.01,[111,110,107]);
  turned(draw,bolt,'hex',[[.001,.01],[.02,.01],[.02,.008]],iron,'graphite',1,0,6);
 }
}
function groundRain(B,draw,s,height,rise=0){
 const chip=oval(6,4);
 for(let i=0;i<motes.length;i++){
  const [a,b,c,d,e]=motes[i],age=(s-a*.72)/(.20+.08*d);
  if(age<=0||age>=1)continue;
  let u=age*age,r=(.08+.35*sqrt(c))*(.94+.8*u),w=(.008+.026*d*d)*min(1,age*15,(1-age)*15);
  let phi=b*TAU+age*.36;
  draw(chip,F(B,r*cos(phi),mix(.499+rise,-.112+height,u),r*sin(phi),w,age*5,b*11,e*5,w*1.51,w*.87),[85+45*c,37+38*c,16+14*c],'grounds');
 }
}
function basket(A,draw,t,section){
 let sweep=1-.42*Number(section);
 turned(draw,A,(section===true||section===false?'basket'+section:'dynamic-wall'),[[.001,-.193,.56],[.79,-.193],[.819,-.171],[.86,.241],[.908,.243],[.919,.257],[.919,.28],[.904,.295],[.855,.295],[.83,.276],[.778,-.135,.62],[.002,-.135,.6]],steel,'metal',sweep,(1-sweep)/2);
 if(section)disk(draw,A,'basket-floor',.791,-.135,.058,steel);
 if(section)for(let i of [-1,1]){
  let a=i*.21*TAU*Number(section);
  draw(grid('wall',1,2,(u,v)=>[.78+v*.05+.03*u,-.17+v*.45,0]),F(A,0,0,0,1,0,a-PI/2),[197,198,196],'metal');
 }
}
const frontHeight=s=>1.16-1.32*ramp(s,.075,.963);
function puckLabels(A,mark,s,gap,h){
 mark(A,.495,gap-.067,.63,'screen',-.59);
 if(s>.24&&s<.80)mark(A,.09,-.135+h*frontHeight(s),.789,'wetting front',.67);
 else mark(A,.401,0,.68,'puck',.57);
}
function bed(A,draw,h,wet=0){
 const base=F(A,0,-.135,0,1,0,0,0,h,1);
 // Keep the grain field fixed in the coffee as the wetting front moves down.
 // Its slightly uneven edge illustrates differences in local infiltration rate.
 const top=ease(wet,.10,.31);
 const face=tint([[104,54,25],[49,21,8]],top);
 if(wet===0||wet>=.975){
  turned(draw,base,'puck',[[.01,0],[.775,0,.71],[.802,.98,.86],[.798,1],[.001,1]],tint([[100,53,24],[42,19,8]],top),'grounds');
 }else{
  const front=frontHeight(wet);
  draw(grid('dynamic-wetting',124,26,(u,v)=>{
   const a=u*TAU,r=.775+.027*v;
   const n=.046*sin(7*a+.7*v)+.026*cos(15*a+1.2*v)+.015*sin(29*a+4*v);
   const delta=v-front+n;
   const f=(.71+.15*v)*(1-.61*ease(delta,-.08,.045)+.13*exp(-delta*delta*220));
   return [r*sin(a),v,r*cos(a),f,2*u,.87*v];
  }),base,[100,53,24],'grounds');
  disk(draw,base,'puck-base',.775,.002,.002,[64,30,13],'grounds');
 }
 draw(grid('flat-puck',90,21,(u,v)=>{
  const x=v*cos(TAU*u),z=v*sin(TAU*u),n=grain[((x*162+187)|0)+512*((z*162+187)|0)];
  return [.797*x,1.01+.014*n,.797*z,.96+.11*n,x*.77,z*.77]
 }),base,face,'grounds');
 for(let i=0;i<245;i++){
  let [a,b,c,d,e]=motes[i],r=.775*sqrt(a),w=.006+.022*d;
  draw(oval(5,3),F(A,r*cos(b*TAU),h-.135,r*sin(b*TAU),w,d,0,c,w*(1.3-top*.5),w),[76+e*42-34*top,35+e*34-23*top,14+e*20-12*top],'grounds');
 }
}
function handle(A,draw){
 turned(draw,A,'tamp',[[.001,0,.52],[.785,0,.76],[.8,.02],[.8,.109],[.78,.144],[.34,.144],[.32,.166],[.24,.196],[.21,.224]],steel);
 turned(draw,A,'knob',[[.235,.204,.5],[.24,.216],[.244,.244],[.212,.29],[.167,.366],[.155,.425],[.159,.48],[.186,.55],[.252,.633],[.317,.715],[.356,.79],[.367,.85],[.36,.92],[.339,.968],[.308,1.005],[.257,1.036],[.19,1.06],[.124,1.073],[.001,1.081]],[115,54,23],'wood');
}
function cup(A,draw,s,q,study=null){
 const cut=study?.cut,coffeeOnly=study&&!study.espresso;
 turned(draw,A,'dish',[[.001,-.068],[.624,-.066],[.802,-.046],[1,-.003],[1.10,.043],[1.122,.079],[1.113,.101],[1.089,.112],[.954,.071],[.81,.04],[.52,.02,.83],[.43,.027,.8],[.37,.008,.64],[0,.009]],porcelain,'glaze');
 draw(grid('loop',24,58,(u,v)=>{
  let a=TAU*u,b=1.96-4.04*v,r=.079-.02*sin(v*PI);
  return [.637+(.267+r*cos(a))*cos(b),.466+(.222+r*cos(a))*sin(b)+.07*cos(b),r*sin(a),.87+.13*sin(v*PI)]
 }),A,porcelain,'glaze');
 const profile=[[.001,.015,.34],[.315,.015,.59],[.345,.028,.65],[.345,.069,.69],[.32,.09,.79],[.36,.117,.76],[.422,.158],[.494,.224],[.54,.307],[.592,.466],[.632,.641],[.666,.77],[.679,.804],[.676,.821],[.662,.837],[.64,.842],[.624,.837],[.613,.821],[.61,.799],[.575,.668,.97],[.545,.527,.86],[.48,.341,.72],[.41,.265,.64],[.32,.204,.53],[0,.198,.46]];
 // Only the porcelain is sectioned, leaving the full drink visible.
 const edge=.165;
 turned(draw,A,cut?'cup-section':'bowl',profile,porcelain,'glaze',cut?1-2*edge:1,cut?edge:0);
 if(cut)for(let side of [-1,1]){
  const wall=[0,1,2,3,4,5,6,7,8,9,10,11,12,13,14];
  const inside=[24,23,23,23,23,23,22,21,21,20,19,18,17,16,15];
  draw(grid('china-slice',2,wall.length-1,(u,v)=>{
   let j=Math.round(v*(wall.length-1)),a=profile[wall[j]],b=profile[inside[j]];
   return [0,mix(a[1],b[1],u),mix(a[0],b[0],u),.87+.12*v];
  }),F(A,0,0,0,1,0,side*edge*TAU),[243,229,206],'matte');
 }
 if(s<=.0001)return;
 const h=waterline(s),r=.003+(h<.265?mix(.32,.41,ramp(h,.204,.265)):h<.341?mix(.41,.48,ramp(h,.265,.341)):h<.527?mix(.48,.545,ramp(h,.341,.527)):h<.668?mix(.545,.575,ramp(h,.527,.668)):mix(.575,.610,ramp(h,.668,.799)));
 const B=F(A,0,h,0,r,0,0,0,1,r);
 if(cut){
  let lip=coffeeOnly?0:min((h-.204)*.47,.049*s**.5),dark=h-lip;
  const radius=y=>y<.265?mix(.32,.41,ramp(y,.204,.265)):y<.341?mix(.41,.48,ramp(y,.265,.341)):y<.527?mix(.48,.545,ramp(y,.341,.527)):y<.668?mix(.545,.575,ramp(y,.527,.668)):mix(.575,.61,ramp(y,.668,.799));
  draw(grid('dynamic-liqueur',92,24,(u,v)=>{
   let a=u*TAU,y=mix(.204,dark,v)+(coffeeOnly?.009*v**6:0),w=radius(min(y,dark))+(coffeeOnly?.003*v:0);
   return [w*sin(a),y,w*cos(a),.48+.52*v+.72*v**7+.35*(1-v)**5,u*2,v];
  }),A,coffeeOnly?[94,40,13]:[67,24,8],'liquor');
  if(lip)draw(grid('dynamic-head',98,8,(u,v)=>{
   let a=u*TAU,y=mix(dark,h,v)+.017*v**3,w=radius(min(h,y))+.003*v;
   return [w*sin(a),y,w*cos(a),.66+.36*v+.09*sin(a*7+v),u*2,.086*v];
  }),A,[191,114,46],'foam');
 }
 if(coffeeOnly){
  draw(grid('filter-surface',96,20,(u,v)=>[v*cos(TAU*u),.009*v**15,v*sin(TAU*u),1+.28*v**8]),B,[70,27,9],'coffee');
  return;
 }
 const flow=ease(q,6.064,6.19)*(1-ease(q,6.828,6.975)),time=q-6.077;
 const spin=1.62*s+.49*(1-exp(-max(0,q-6.7)*3));
 // Impact crater, spreading rings and the meniscus at the porcelain.
 function surface(v,a){
  const x=v*cos(a),z=v*sin(a),d=sqrt((x-.032*sin(time*28))**2+(z-.019*cos(time*19))**2);
  const swell=exp(-((d-.153)**2)*99)*.013-.053*exp(-d*d*84);
  const rings=sin(d*29-time*54)*.008*exp(-d*1.43)*ease(time-d*.24,0,.08)*(1-ease(time-d*.24,.785,1.21));
  return .017*v**24+flow*swell+rings+.0014*sin(7*x+spin)*sin(6*z-spin);
 }
 draw(grid('dynamic-foam',120,54,(u,v)=>{
  let a=TAU*u,b=a+spin*(1.16-.72*v*v)+.47*(1-v)**2;
  let x=v*cos(b),z=v*sin(b),noise=.12*sin(5*x+3*z)+.08*sin(8*z-3*x);
  const band=v+.16*v*sin(b*2+2*v+noise)+noise*.47+.045*sin(9*x-3*z+sin(z*6));
  const lacing=.11*sin(14*x+9*z+4*sin(6*z-3*x)+sin(7*x+9*z));
  const swirl=.054*sin(18*band+2.4*z)+.067*sin(10*band+5*x+sin(12*z))+.099*exp(-((band-.71)**2)*1150);
  let f=.96+lacing*.6+swirl+.12*v**12-.22*v**38-flow*.52*exp(-v*v*42);
  return [v*cos(a),surface(v,a),v*sin(a),f,.52*x+noise*.28,.52*z+.045*sin(4*x+z*4)]
 }),B,tint([[59,24,9],[118,49,12],[165,83,24],[181,108,45]],s),'foam');
 for(let j=0;j<310;j++){
  let [a,b,c,d,e]=motes[j],rad=.986-(j<205?.23:.82)*a*a,w=(.003+.017*c**4)*ease(s,0,.23);
  if(w<.0004)continue;
  let phi=TAU*b-(spin-2)*(1.16-.72*rad*rad),y=surface(rad,phi);
  draw(oval(8,5),F(B,rad*cos(phi),y+.0007,rad*sin(phi),w,0,0,0,w*.42,w),[83+89*d,36+57*d,11+39*d],'coffee');
 }
}
const waterline=s=>.206+.567*pow(s,.721);
const cupFill=q=>.018*ease(q,6.060,6.105)+.975*ease(q,6.113,6.864)+.007*ease(q,6.889,6.95);
// Bottomless basket study. The film and falling jet share one surface.
// Local time follows the scroll chapter, including while scrubbing backwards.
function espressoFlow(A,draw,q,length,small=false){
 if(length<=0||q<5.927||q>=6.955)return;
 const detail=small?24:48;
 const bead=small?oval(8,5):oval(12,8);
 const c=tint([[71,25,7],[132,51,12],[179,83,22],[213,134,57]],ramp(q,6.016,6.815));
 const collect=ease(q,5.972,6.116),cut=ease(q,6.722,6.812);
 // Small wet patches become a film under the holes, with an irregular rim.
 for(let i=0;i<(small?32:126);i++){
  const [a,b,d,e,f]=motes[i],t=5.927+.064*d+.02*a;
  const k=ease(q,t,t+.047)*(1-collect)*(1-.46*cut);
  if(k<.003||collect===1)continue;
  const phi=b*TAU,r=.64*sqrt(a)*(1-.31*collect),w=(.013+.029*f)*sqrt(k);
  draw(bead,F(A,r*cos(phi),.003,r*sin(phi),w,0,0,0,w*(.57+.47*e),w),c,'coffee');
 }
 for(const [x,z,start,w] of [[-.137,.15,5.952,.042],[.24,-.106,5.979,.037],[-.37,-.13,5.986,.031],[.045,.007,6.781,.032],[-.001,0,6.842,.021]]){
  const grow=ease(q,start,start+.049),age=ramp(q,start+.049,start+.108);
  if(!grow||age>=1)continue;
  const b=w*grow,l=b*(1.02+.64*grow-.58*ease(age,0,.31));
  draw(bead,F(A,x,-.87*l-length*age*age,z,b,0,0,0,l,b),c,'coffee');
 }
 const head=ramp(q,6.051,6.113)**1.76,tail=ramp(q,6.808,6.864)**2;
 const wet=ease(q,5.97,6.063)*(1-.82*ease(q,6.76,6.87));
 if(!wet)return;
 const root=.018*(1-collect)+.005*sin(q*21);
 const span=.555*wet;
 const width=(small?1.52:1)*(.019+.013*ease(q,6.051,6.221))*(1-.63*cut);
 // Travel time increases more slowly farther down the accelerated jet.
 const center=(z)=>root+.008*sin(24*q-3.6*sqrt(z+.04))+.0038*sin(46*q-7*sqrt(z+.04));
 const pigment=(a,z)=>1.04+.215*sin(5*a+1.7*sin(3*a-q*11)+4*sqrt(z)-17*q)+.105*cos(9*a+8*sqrt(z)-24*q);
 const lip=width*1.52*ease(q,6.02,6.051)*(1-ease(q,6.777,6.808));
 const join=.072*wet;
 const depth=length+.056-join;
 // One mesh keeps the specular reflection continuous around the neck.
 const stem=tail===0&&head>tail?(small?32:68):0;
 draw(grid('dynamic-collection',detail,26+stem,(u,v)=>{
  const j=Math.round(v*(26+stem)),a=u*TAU;
  if(j<=26){
   const p=1-j/26,edge=1+.055*sin(6*a+q*8)+.056*cos(9*a-q*13)+.028*sin(17*a+q*7);
   const r=lip+(span*edge-lip)*p*p+.038*wet*p*(1-p)**4;
   const drop=(.025*(1-p**8)+.047*(1-p)**4)*wet;
   return [center(0)+r*cos(a),.002*p-drop,r*sin(a),pigment(a,0)*(1-.19*p+.08*p*cos(13*a+5*p+q*14))];
  }
  const f=(j-26)/stem;
  return jet(a,head*f**1.68,f);
 }),A,c,'coffee');
 if(tail>0&&head>tail){
  draw(grid('dynamic-tail',36,52,(u,v)=>jet(u*TAU,mix(tail,head,v),v)),A,c,'coffee');
 }
 function jet(a,z,v){
  const far=ease(z,0,.055),phase=sqrt(z+.015);
  let r=width*1.52*pow(1+47*z,-.25)*(1+far*(.065*sin(48*q-12*phase)+.035*sin(2*a+12*z-q*23)));
  if(tail===0)r*=1-ease(q,6.777,6.81)*(1-v)**12;
  else r*=ease(v,0,.075);
  return [center(z)+r*cos(a),-join-depth*z,r*sin(a),pigment(a,z)];
 }
 if(head<=tail)return;
 if(head<1)draw(bead,F(A,center(head),-join-depth*head,0,width*1.27,0,0,0,width*1.8,width*1.27),c,'coffee');
}

// The staggered pattern follows the basket even when the camera turns.
// A single cached mesh keeps the face inexpensive during scroll playback.
function filterFace(A,draw){
 draw(grid('filter-face',80,3,(u,v)=>[.684*v*sin(TAU*u),-.001,.684*v*cos(TAU*u),.88+.12*v]),A,[177,167,154],'metal');
 draw(grid('filter-holes',6,holes.length*3-1,(u,v)=>{
  const i=Math.round(v*(holes.length*3-1)),[x,z]=holes[Math.floor(i/3)];
  const r=i%3===1?.009:0;
  return [x+r*cos(TAU*u),r?-.002:-.003,z+r*sin(TAU*u)];
 }),A,[45,32,24],'matte');
}
const holes=[];
for(let j=-13;j<=13;j++)for(let i=-13;i<=13;i++){
 const x=(i+.5*(j%2))*.049,z=j*.046;
 if(x*x+z*z<=.64**2)holes.push([x,z]);
}
// The head is seated on the basket before pre-infusion starts. The small
// space above the coffee is enlarged slightly so water remains visible.
function groupHead(B,draw,s,gap,bedY){
 const head=F(B,0,gap,0);
 disk(draw,head,'screen',.816,0,.085,[151,153,154]);
 disk(draw,head,'seal',.916,.022,.034,[49,45,40],'graphite');
 disk(draw,head,'collar',.97,.19,.186,steel);
 disk(draw,head,'group',.71,.346,.16,[72,67,60]);
 const ceiling=gap-.084,space=ceiling-bedY;
 if(s<=0||space<=0)return;
 // Short drips coalesce as the headspace fills. Avoid persistent free jets.
 const flood=ease(s,.105,.365);
 if(flood<1)for(let i=0;i<62;i++){
  const [a,b,c,d]=motes[i],r=.762*sqrt(a),x=r*cos(b*TAU),z=r*sin(b*TAU);
  const reach=ease(s,.072*c,.116+.072*c);
  if(!reach)continue;
  const len=space*reach,w=(.006+.007*d)*sqrt(reach)*(1-flood);
  draw(oval(8,7),F(B,x,ceiling-len*.5,z,w,0,0,0,len*.55,w),[173,165,152],'glaze');
  draw(oval(9,6),F(B,x,ceiling-len,z,w*1.56,0,0,0,w*1.94,w*1.56),[179,171,159],'glaze');
  const spot=.118*ease(reach,.88,1)*(1-flood);
  if(spot>.001)draw(oval(11,5),F(B,x,bedY+.005,z,spot,0,b,0,.009,spot*1.1),[44,19,8],'coffee');
 }
 if(flood>.002){
  const height=space*flood;
  draw(grid('dynamic-water',88,10,(u,v)=>{
   const a=TAU*u,r=.798+.02*v*flood;
   const y=bedY+v*height+.003*v*(1-flood)*sin(17*a+s*23);
   return [r*sin(a),y,r*cos(a),1+.33*v**7+.18*sin(7*a+4*v)];
  }),B,[181,148,104],'glass');
  if(flood<1)draw(grid('dynamic-level',72,9,(u,v)=>{
   const a=TAU*u,r=(.798+.02*flood)*v;
   return [r*sin(a),bedY+height+.003*(1-flood)*v*sin(17*a+s*23),r*cos(a)];
  }),B,[204,177,133],'glass');
 }
}
function brew(id,s,A,draw,mark,o){
 const spread=o.split||0;
 if(id===3){
  const B=F(A,0,-.515,0,.97,.31,-.14),G=F(B,0,.827,0,1);
  mill(G,draw,-2.62*s,spread);
  basket(B,draw,0,false);
  const fill=.341*ease(s,0,1);
  if(fill>.005)bed(B,draw,fill);
  groundRain(B,draw,s,fill);
  mark(G,.42,.562,.14,'feed',-.71);mark(G,.54,.134,.44,'burr',-.29);mark(B,.242,.363,.195,'grounds',.36);
 }else if(id===4){
  let p=ease(s,.13,.58),lift=ease(s,.71,1),h=.36-.122*p;
  const B=F(A,0,-.637,0,1.13,.28,-.08);
  basket(B,draw,s,false);bed(B,draw,h);
  handle(F(B,0,h-.125+.456*(1-p)+.32*lift+.24*spread,0,1),draw);
  mark(B,.203,.958+h-.125+.456*(1-p)+.32*lift+.24*spread,.21,'walnut',-.66);mark(B,.736,.078,.39,'basket',.53);
 }else if(id===5){
  let B=F(A,0,-.215,0,1.24,.125,-.14);
  basket(B,draw,s,true);bed(B,draw,.264,s);
  const h=.308+.285*spread;
  groupHead(B,draw,s,h,.129);
  puckLabels(B,mark,s,h,.264);
  filterFace(F(B,0,-.193,0),draw);
 }else{
  const q=id===7?7+s:5.92+1.04*s,level=cupFill(q);
  const B=id===7?F(A,0,-.208,0,.998,.52+.43*s,-.22):
    F(A,0,-.886,0,.846,-.21+.255*ease(q,6.002,6.223)+.16*ease(q,6.63,6.96),-.22);
  cup(B,draw,level,q);
  if(id===6){
   const G=F(B,0,1.844,0,.77);
   basket(G,draw,s,false);
   disk(draw,G,'lock',1,.442,.148,steel);
   const outlet=F(G,0,-.193,0);
   filterFace(outlet,draw);
   espressoFlow(outlet,draw,q,(1.844-waterline(level))/.77-.193);
   if(q<6.06)mark(G,.34,-.195,.49,'basket',-.11);
   else if(q<6.813)mark(G,0,-.68,0,'espresso',-.11);
  }else{
   mark(B,.232,.78,.19,'crema',-.64);mark(B,.52,.422,.268,'porcelain',.36);
  }
 }
}

// Coffee hardware, in local coordinates. The shared chart supplies time,
// cumulative input/output and pressure. No independent animation clocks.
function brewer(o,draw){
 const t=o.progress,fill=o.fill,inlet=o.water,turn=o.turn||0;
 const ink=[38,38,39],black=[19,19,21],ivory=[234,223,205],brass=[202,141,69],nut=[132,66,29],glass=[167,185,183];
 const metal=[201,205,208],gasket=[24,24,23],clay=[195,185,162];
 function lat(A,key,p,c=metal,m='metal',span=1,start=0,n=72){
  turned(draw,A,'hardware-'+key,p,c,m,span,start,n)
 }
 function cyl(A,x,y,z,r,h,c=metal,m='metal',rx=0,rz=0,N=48){
  const B=F(A,x,y,z,r,rx,0,rz,h,r);
  turned(draw,B,'machined'+N,[[0,-.5,.67],[.94,-.5,.76],[1,-.45],[1,.45],[.94,.5],[0,.5]],c,m,1,0,N);
 }
 function bead(A,x,y,z,r,sy,c=metal,m='metal',sz=r){
  draw(oval(22,14),F(A,x,y,z,r,0,0,0,sy,sz),c,m);
 }
 // A milled block with continuously rounded shoulders and corners.
 function block(A,x,y,z,w,h,d,r,c,m,rx=0,rz=0){
  const bevel=min(r*.58,h*.21,d*.25);
  const q=[[-h/2,bevel,-1],[-h/2,bevel],[-h/2+.3*bevel,.29*bevel],[-h/2+bevel,0],[h/2-bevel,0],[h/2-.3*bevel,.29*bevel],[h/2,bevel],[h/2,bevel,-1]];
  draw(grid('case'+[w,h,d,r].join('_'),48,7,(u,v)=>{
   let i=floor(4*u)%4,step=Math.round(48*u)%12;
   let a=(i+min(1,step/8))*PI/2;
   let [yy,b,cap]=q[Math.round(v*7)],xx=(w/2-r)*(i<2?1:-1),zz=(d/2-r)*(i===0||i===3?1:-1);
   if(step>8){if(i%2)xx*=1-(step-8)*.5;else zz*=1-(step-8)*.5}
   return [cap?0:xx+(r-b)*sin(a),yy,cap?0:zz+(r-b)*cos(a),.89+.11*v,u,yy]
  }),F(A,x,y,z,1,rx,0,rz),c,m);
 }
 // Swept tubes for handles, rails, spouts, electrical trim and steam pipes.
 function pipe(A,key,path,r,c=metal,m='metal',sides=12){
  const point=u=>{
   let limit=path.length-1,n=clamp(u)*limit,j=min(limit-1,floor(n)),f=n-j;
   return path[j].map((_,k)=>{
    let a=path[max(0,j-1)][k],b=path[j][k],c=path[j+1][k],d=path[min(limit,j+2)][k];
    return b+.5*f*(c-a+f*(2*a-5*b+4*c-d+f*(3*(b-c)+d-a)));
   })
  };
  draw(grid(key.startsWith('dynamic')?key:'pipe'+key,sides,(path.length-1)*7,(u,v)=>{
   const [x,y,z]=point(v),lo=point(v-.001),hi=point(v+.001);
   let [a,b,c]=hi.map((val,i)=>val-lo[i]),mag=Math.hypot(a,b,c)||1;
   a/=mag;b/=mag;c/=mag;
   let j=Math.hypot(a,b)||1,h=-b/j,k=a/j,l=cos(u*TAU)*r,w=sin(u*TAU)*r;
   return [x+l*h-w*c*k,y+l*k+w*c*h,z+w*j,1,u,v*2];
  }),A,c,m)
 }
 function drink(A,y,r,h,dark=false){
  if(h<.001)return;
  const V=F(A,0,y,0,r,0,0,0,h,r);
  lat(V,'tea',[[0,0],[.96,0,.49],[1,.04,.62],[1,.68,1],[1,.91,1.42],[1,.992,1.98],[.987,1,1.83],[.93,.997,1.1],[.7,.997,.82],[0,.997,.87]],dark?[72,27,10]:[106,43,12],'liquor')
 }
 function loop(A,key,x1,x2,y1,y2,w,col,mat){
  pipe(A,key,[[x1,y1,0],[x2-.06,y1,0],[x2,y1-.08,0],[x2-.025,y2+.11,0],[x2-.089,y2+.014,0],[x1,y2,0]],w,col,mat,18);
 }
 function coffeeCup(A,scale,esp){
  cup(F(A,0,.068*scale,0,scale,0,.08),draw,fill,esp?o.pourPhase:7+.84*fill,{cut:true,espresso:esp});
 }
 function espresso(A){
  // Steel chassis, rolled drip tray, inset slats, twin valve wheels and dial.
  for(let i of [-1,1])for(let j of [-1,1]){
   cyl(A,.727*i,-1.004,.63*j,.094,.094,ink,'graphite');
   cyl(A,.727*i,-.963,.63*j,.1,.036);
  }
  block(A,0,-.879,0,1.78,.194,1.61,.083,metal,'metal');
  block(A,0,-.772,.395,1.686,.038,.766,.055,ink,'graphite');
  for(let i=-12;i<=12;i++)block(A,i*.064,-.748,.405,.038,.026,.692,.014,metal,'metal');
  block(A,0,-.111,-.351,1.754,1.53,.875,.114,ivory,'glaze');
  block(A,0,-.122,.085,1.619,1.34,.075,.034,[86,85,81],'metal');
  block(A,0,.711,-.174,1.815,.521,1.345,.118,ivory,'glaze');
  block(A,0,.46,-.174,1.828,.038,1.354,.097,metal,'metal');
  block(A,0,.97,-.174,1.811,.047,1.334,.115,metal,'metal');
  block(A,0,1.001,-.174,1.646,.024,1.16,.095,ink,'graphite');
  for(let i=-5;i<=5;i++)block(A,0,1.018,-.174+i*.095,1.5,.014,.057,.018,metal,'metal');
  for(let z of [-.72,.292]){
   pipe(F(A,0,0,z),'guard',[[ -.772,.99,0],[-.772,1.077,0],[-.68,1.092,0],[.68,1.092,0],[.772,1.077,0],[.772,.99,0]],.014,metal,'metal');
  }
  for(let i of [-1,1]){
   let x=i*.628;
   cyl(A,x,.711,.53,.136,.097,metal,'metal',PI/2);
   cyl(A,x,.711,.608,.1,.075,brass,'bronze',PI/2);
   cyl(A,x,.711,.68,.145,.109,nut,'wood',PI/2);
   cyl(A,x,.711,.742,.064,.015,brass,'bronze',PI/2);
   cyl(A,x,.711,.753,.042,.009,ink,'graphite',PI/2);
   for(let j=0;j<9;j++){
    let a=j*TAU/9;
    cyl(A,x+.127*cos(a),.711+.127*sin(a),.677,.029,.105,nut,'wood',PI/2,0,14);
   }
   cyl(A,i*.323,.722,.515,.046,.031,metal,'metal',PI/2);
   cyl(A,i*.323,.722,.536,.033,.022,i===1&&t<1?[246,155,43]:ink,'glaze',PI/2);
  }
  const gauge=F(A,0,.718,.519,1,PI/2);
  cyl(gauge,0,0,0,.186,.081);cyl(gauge,0,.042,0,.164,.019,ink,'graphite');
  cyl(gauge,0,.053,0,.147,.009,ivory,'matte');
  for(let i=0;i<=24;i++){
   let g=F(gauge,0,0,0,1,0,2.27-i*4.54/24);
   block(g,0,.060,-.119,.006,.004,i%4?.016:.032,.002,i<19?ink:[172,56,26],'matte');
  }
  let needle=F(gauge,0,.065,0,1,0,2.27-4.54*o.pressure/12);
  block(needle,0,0,-.038,.012,.005,.152,.004,[160,40,21],'matte');cyl(gauge,0,.071,0,.016,.013,ink,'graphite');
  // Raised group, arm, walnut handle and articulated steam wand.
  const B=F(A,0,0,.488);
  block(B,0,.302,-.145,.551,.23,.452,.075,metal,'metal');
  lat(B,'head',[[.17,.462],[.17,.413],[.245,.406],[.255,.377],[.255,.207],[.283,.191],[.289,.123],[.245,.112],[.244,.069],[.27,.051],[.27,-.043],[.214,-.083],[.205,-.113],[.121,-.128],[.12,-.144],[0,-.144]]);
  cyl(B,0,.077,0,.263,.028,ink,'graphite');cyl(B,0,.193,0,.268,.015,brass,'bronze');
  cyl(B,0,.296,.26,.079,.067,metal,'metal',PI/2);
  cyl(B,0,.296,.30,.053,.017,brass,'bronze',PI/2);
  const arm=F(B,0,.012,0,1,0,-.53,-1.635);
  lat(arm,'lock',[[.064,.213],[.069,.341],[.046,.415],[.047,.515],[.079,.537],[.079,.56]]);
  lat(arm,'walnut',[[.06,.526],[.082,.551],[.083,.654],[.071,.854],[.084,1.054],[.098,1.141],[.085,1.184],[.001,1.186]],nut,'wood');
  cyl(arm,0,.57,0,.086,.027,brass,'bronze');cyl(arm,0,1.186,0,.076,.012);
  for(let i of [-1,1]){
   let x=i*.682;
   cyl(A,x,.406,.316,.073,.112);
   bead(A,x,.348,.316,.066,.063);
   pipe(A,'lance'+i,[[x,.33,.316],[i*.696,.178,.36],[i*.896,.036,.486],[i*.985,-.069,.589],[i*.995,-.439,.625]],.023);
   cyl(A,i*.995,-.447,.627,.036,.093);
   cyl(A,i*.995,-.316,.612,.031,.082,ink,'graphite')
  }
  coffeeCup(F(B,0,-.736,0),.427,true);
  if(o.pourPhase!=null){
   const outlet=F(B,0,-.144,0,.179);
   const len=(.736-.144-.427*(.068+waterline(fill)))/.179;
   espressoFlow(outlet,draw,o.pourPhase,len,true);
  }
 }
 function pourover(A){
  // A ribbed porcelain cone, pleated paper and the bed inside the filter.
  let V=F(A,0,.09,0);
  draw(grid('dripper',240,22,(u,v)=>{
   let a=u*TAU,r=.173+.628*v+.023*cos(30*a+2.7*v)*sin(PI*v)**.44;
   return [r*sin(a),.91*v,r*cos(a),.78+.2*v+.035*cos(30*a+2.7*v),u,v];
  }),V,ivory,'glaze');
  lat(V,'coneLip',[[.158,.06],[.177,.121],[.731,.905],[.744,.923],[.779,.925],[.801,.91],[.794,.885],[.77,.872]],ivory,'glaze');
  pipe(V,'ear',[[.698,.819,0],[.907,.826,0],[.983,.778,0],[.987,.676,0],[.904,.535,0],[.723,.377,0],[.406,.294,0]],.055,ivory,'glaze',18);
  draw(grid('paper',200,14,(u,v)=>{
   const a=u*TAU,r=.36+v*.37+.008*sin(56*a)*v;
   return [r*sin(a),.437+.552*v+.012*sin(a*3)*v,r*cos(a),.52+.48*v,u,v]
  }),V,[208,174,128],'parchment');
  const level=.603+.176*max(0,inlet-.87*fill)+.05*sin(min(1,t*4)*PI),r=.36+.67*(level-.437);
  draw(grid('bed-top',70,18,(u,v)=>{
   const a=TAU*u,x=v*cos(a),z=v*sin(a);
   return [x,.021*sin(3*a)*v*v+.024*cos(v*22)*v*v,z,1-.19*v**4,x*.4,z*.4]
  }),F(V,0,level,0,r,0,0,0,.74,r),tint([[129,69,28],[71,30,10]],ease(t,0,.07)),'grounds');
  cyl(V,0,.02,0,.606,.073,ivory,'glaze');
  cyl(V,0,-.026,0,.568,.027,brass,'bronze');
  cyl(V,0,-.058,0,.515,.046,ink,'graphite');
  // Borosilicate carafe. Its inner radius follows the same section as the glass.
  const wall=[[.427,.01],[.428,-.18],[.468,-.252],[.636,-.566],[.68,-.684],[.68,-.817],[.644,-.946],[.572,-1.02],[.475,-1.04],[.002,-1.04]];
  const inside=y=>{
   for(let i=1;i<wall.length;i++)if(y>=wall[i][1]){
    const [r1,y1]=wall[i-1],[r2,y2]=wall[i];return mix(r1,r2,(y-y1)/(y2-y1))-.019;
   }
   return .47;
  };
  lat(A,'glass-back',wall,glass,'glass',.5,.25,100);
  lat(A,'base-foot',[[.001,-1.031],[.485,-1.034],[.554,-1.019],[.584,-1.005],[.585,-1.025],[.542,-1.055],[.496,-1.061],[0,-1.059]],[142,143,134],'metal');
  let high=-1.022+.706*fill;
  if(fill>.0001){
   let profile=[[0,-1.024,.41]];
   for(let i=0;i<=26;i++){
    let f=i/26,y=mix(-1.023,high,f);profile.push([inside(y),y,.41+.35*f+f**4*.75]);
   }
   profile.push([inside(high)-.006,high+.006,2.04],[inside(high)-.026,high,.96],[.001,high,.73]);
   turned(draw,A,'dynamic-brew',profile,[99,38,9],'liquor');
  }
  if(o.flow>.004){
   const end=c=>.008+.003*sin(48*t+c);
   pipe(A,'dynamic-drip',[[0,.003,0],[0,high*.43,0],[end(1),high,0]],.008+.008*o.flow,[97,35,11],'coffee');
  }
  lat(A,'glass-front',wall,[184,186,176],'glass',.5,-.25,100);
  lat(A,'collar',[[.43,.017],[.459,.008],[.466,-.042],[.465,-.156],[.477,-.182],[.423,-.183]],nut,'wood');
  lat(A,'collar-gold',[[.468,-.124],[.468,-.14]],brass,'bronze');
  pipe(A,'serve-loop',[[.431,-.092,0],[.787,-.112,0],[.905,-.164,0],[.928,-.254,0],[.862,-.519,0],[.744,-.721,0],[.637,-.751,0]],.062,nut,'wood',20);
  for(let i=0;i<4;i++){
   let y=-.885+i*.143;
   lat(A,'scale'+i,[[inside(y)+.023,y],[inside(y+.012)+.023,y+.012]],ivory,'matte',.054,-.086,16);
  }
 }
 function aero(A){
  // A wide base spans the ceramic cup. The plunger follows the press phase.
  const down=ease(t,.75,1),d=-.36,head=.489-.738*down;
  coffeeCup(F(A,0,-1.104,0),.778,false);
  const H=F(A,0,d,0);
  cyl(H,0,-.012,0,.618,.056,ink,'graphite',0,0,8);
  cyl(H,0,-.084,0,.367,.108,ink,'graphite');
  for(let j=0;j<36;j++){
   let a=j/36*TAU;
   cyl(H,.367*sin(a),-.087,.367*cos(a),.009,.076,[74,74,71],'matte',0,0,8)
  }
  lat(A,'smoke-back',[[.323,-.325],[.323,.546]],[91,102,105],'matte',.5,.25);
  cyl(A,0,-.286,0,.308,.084,[75,37,17],'grounds');
  drink(A,-.25,.303,.696*inlet*(1-down),true);
  const pl=F(A,0,head,0);
  cyl(pl,0,.041,0,.312,.084,ink,'graphite');
  cyl(pl,0,.476,0,.275,.816,[85,89,88],'graphite');
  for(let i=0;i<4;i++){
   let v=F(pl,0,0,0,1,0,PI*i/2);block(v,0,.474,.276,.026,.788,.02,.009,[108,109,104],'graphite');
  }
  cyl(pl,0,.896,0,.388,.064,ink,'graphite');
  cyl(pl,0,.925,0,.351,.017,[86,88,86],'matte');
  lat(A,'smoke-front',[[.335,-.339],[.335,.554]],[90,103,110],'smoke',.5,-.25);
  cyl(A,0,.539,0,.351,.048,[61,64,62],'graphite');
  for(let i=0;i<4;i++){
   const B=F(A,0,-.194+.186*i,.34,1,PI/2);
   lat(B,'levelring',[[.05,0],[.059,0]],brass,'matte',1,0,32);
   // Numerals engraved in the front of the chamber.
   const mask=[6,91,79,102][i];
   for(let j=0;j<7;j++)if(mask&(1<<j)){
    const x=[0,1,1,0,-1,-1,0][j]*.016,y=[-2,-1,1,2,1,-1,0][j]*.016;
    block(B,x,.001,y,x?.007:.033,.004,x?.033:.007,.002,brass,'matte');
   }
   lat(A,'units'+i,[[.338,-.194+.186*i],[.338,-.186+.186*i]],brass,'matte',.061,-.118,16);
  }
  if(o.flow>.002)pipe(A,'dynamic-filter',[[0,-.483,0],[0,-.62,0],[0,-1.104+.778*(.068+waterline(fill)),0]],.005+.018*o.flow,[105,41,11],'coffee');
 }
 function french(A){
  // Place the pivot at the lip so stream, spout and receiving cup stay aligned.
  const push=ease(t,.799,.928),lift=ease(t,.9,.9375)*(1-ease(t,.986,1));
  const slope=lift*(.51+.83*fill),dx=-.08-.625*lift,dy=.427-.358*lift+.13*sin(PI*lift);
  const axis=F(A,dx,dy,0,1,0,0,slope);
  const B=F(axis,.629,-1.363,0);
  const rack=F(B,0,0,0);
  const chamber=[[.432,.098],[.462,.131],[.47,.189],[.47,1.38]];
  lat(B,'french-back',chamber,glass,'glass',.5,.25);
  for(let i=0;i<4;i++){
   let a=PI/4+i*PI/2,v=F(rack,0,0,0,1,0,a);
   block(v,0,.66,.469,.055,1.235,.036,.015,metal,'metal');
   block(v,0,.048,.466,.127,.096,.062,.023,ink,'graphite');
   for(let y of [.205,1.241])bead(v,0,y,.493,.019,.019,brass,'bronze');
  }
  loop(B,'walnut-handle',.449,.843,1.233,.354,.068,nut,'wood');
  const rod=1.255-.986*push;
  cyl(B,0,rod+.565,0,.024,1.163);
  cyl(B,0,rod,0,.453,.042,ink,'graphite');
  cyl(B,0,rod+.026,0,.452,.016,metal,'metal');
  cyl(B,0,rod+.046,0,.107,.042,ink,'graphite');
  cyl(B,0,.188,0,.449,.117,[72,36,16],'grounds');
  const H=.252+.872*inlet*(1-fill);
  if(inlet>.001){
   // Intersect the cylinder with a horizontal free surface as it tilts.
   const ratio=Math.tan(slope);
   const y0=t>.986?H-.43*ratio:mix(H,1.36-.536*ratio,lift);
   const past=(x)=>max(.248,min(1.372,y0-x*ratio));
   draw(grid('dynamic-presscoffee',92,12,(u,v)=>{
    const a=TAU*u,x=.459*sin(a);
    return [x,mix(.246,past(x),v),.459*cos(a),.42+.48*v+v**6*.87,u,v];
   }),B,[90,35,10],'liquor');
   draw(grid('dynamic-presssurface',84,22,(u,v)=>{
    const a=TAU*u,x=v*.459*sin(a);
    return [x,past(x),v*.459*cos(a),.92+.28*v**6,v*cos(a)*.5,v*sin(a)*.5];
   }),B,[111,50,20],'coffee');
  }
  lat(B,'french-front',chamber,glass,'glass',.5,-.25,110);
  lat(B,'rim-under',[[.452,.07],[.506,.074],[.509,.094],[.509,.253],[.484,.268],[.454,.268]]);
  lat(B,'rim-up',[[.465,1.182],[.503,1.187],[.505,1.309],[.486,1.322],[.464,1.316]]);
  lat(B,'gold-band',[[.511,.22],[.511,.233]],brass,'bronze');
  lat(B,'cover',[[.466,1.302],[.488,1.323],[.482,1.341],[.419,1.362],[.354,1.385],[.271,1.402],[.188,1.419],[.11,1.423],[.074,1.427],[.074,1.454],[.022,1.454]]);
  lat(B,'seam',[[.487,1.298],[.487,1.319]],ink,'graphite');
  draw(grid('spout-fp',24,4,(u,v)=>{
   const a=mix(-.5,.5,u),d=cos(a*PI);
   return [-.461*cos(a)-.174*v*d,1.247+.12*v+.03*a*a,.41*sin(a)*(1-v*.57)]
  }),B,metal,'metal');
  cyl(B,0,rod+1.21,0,.051,.136,brass,'bronze');
  bead(B,0,rod+1.274,0,.107,.092,nut,'wood');
  cyl(B,0,rod+1.36,0,.034,.013,brass,'bronze');
  const dest=-.874,base=-.95,r=.714;
  coffeeCup(F(A,dest,base,0,1,0,-.41),r,false);
  if(o.flow>.003&&t>.9375&&t<.987){
   const end=base+r*(.068+waterline(fill)),len=dy-end;
   const arc=Array.from({length:10},(_,i)=>{
    let v=i/9;return [mix(dx,dest,v*(2-v)),dy-len*v*v,0];
   });
   pipe(A,'dynamic-decant',arc,(.009+.022*o.flow)*(1-ease(t,.981,.987)),[138,57,17],'coffee',16);
  }
 }
 if(o.device==='frenchpress')french(F(null,.063,-.202+.178*ease(t,.8,.928),0,.855,.172,-.15+turn));
 if(o.device==='espresso')espresso(F(null,.06,0,0,.968,.212,-.36+turn));
 if(o.device==='pourover')pourover(F(null,-.085,-.02,0,.953,.316,-.22+turn));
 if(o.device==='aeropress')aero(F(null,0,-.086+.295*ease(t,.75,1),0,.87+.169*ease(t,.75,1),.205,-.275+turn));
}

// All chapters occupy one reversible timeline. Progress drives the same objects in
// the film and on the web, without playback state, video textures or chapter fades.
const stops=[0,.16,.30,.45,.55,.62,.734,.9,1];
const at=t=>max(0,stops.slice(1).findIndex((q,i)=>t<q||i===7));
function timeline(t){
 const i=at(t);return i+ramp(t,stops[i],stops[i+1]);
}
function journey(q,draw,mark){
 const E=(a,b)=>ease(q,a,b);
 // The cherry at the tip of the cluster grows into the cutaway.
 if(q<3.22){
  if(q<1.07){
   const reach=E(.56,1.07);
   const branch=F(null,.014-.045*reach,-.11+2.67*reach,-1.41*reach,.985+.036*reach,.075,-.15+.22*E(0,.77),-.119+.092*reach);
   twig(.41+.61*E(0,.75),branch,draw,mark,true)
  }
  const pick=E(.58,1.083),peel=E(1.07,1.34),free=E(1.62,2.08);
  const x=mix(-.047,-.16,pick),y=mix(-.563,-.05,pick);
  const size=.201+.786*pick;
  if(free<1){
   let fruit=F(null,x-free*.94,y+free*2.24,.486-free*1.22,size*(1-.46*free),
    -.079+.175*pick,.017+.521*pick-.52*free,-.09+.36*free);
   cherry(fruit,peel,0,draw,mark,true);
  }
  // The right-hand seed inside the open cherry is the actual roast mesh.
  if(q>.97&&q<3.27){
   let roast=E(2.014,2.82),pull=E(2.71,3.044),fall=E(3.041,3.258);
   const lift=E(1.62,1.89),settle=E(1.85,2.086);
   let X=.046+.448*lift-.494*settle,Y=-.062+.15*lift-.046*settle+1.046*pull-.913*fall;
   let Z=.53+.49*lift-.55*settle-.47*pull+pull*mix(.663,.344,fall);
   let radius=(.618+.232*free+.214*roast)*(1-.823*pull)*(1-.79*E(3.186,3.27));
   let a=-1.02+.31*lift+.26*settle+.77*roast+2.31*pull;
   let B=F(null,X,Y,Z,radius,.087+.166*roast+.36*pull,a,-.08-.44*free+.32*roast+.41*pull, radius*(1.092-.092*free),radius);
   bean(B,roast,draw, q>2.47&&q<2.72?mark:()=>{});
  }
 }
 if(q<2.71)return;
 // A single basket collects the grind, then rises into the group head.
 const enter=E(2.71,3.075),tampIn=E(3.80,4.15),down=E(4.15,4.50),up=E(4.57,4.988),
 fit=E(4.79,5.18),pullback=E(5.66,6.10),topside=E(6.78,7.26),over=E(7.19,8);
 const tilt=.327+.227*(1-E(3.157,3.464))-.067*tampIn-.04*fit-.106*E(5.19,5.4)-.327*E(5.68,5.95)+.255*E(6.004,6.206)+.091*E(6.55,6.8)+.355*topside+.79*over;
 const mag=.873+.154*tampIn+.091*fit-.376*pullback+.224*topside+.084*over;
 const y=-.663-2.51*(1-enter)+.031*tampIn+.395*fit+.822*pullback+.54*E(6.92,7.29)+1.16*topside+.935*over;
 const assembly=F(null,0,y,0,mag,tilt,-.138+.123*pullback);
 const opening=E(4.9,5.22)*(1-E(5.72,5.914));
 const wet=ramp(q,5.215,5.746);
 const fill=E(3.302,3.802),h=.355*fill-.127*down;
 if(q<7.33){
  basket(assembly,draw,0,opening||false);
  if(h>.003)bed(assembly,draw,h,wet);
 }
 if(q<3.956){
  const lift=E(3.75,3.955),rise=.116*E(3.22,3.40);
  const B=F(assembly,0,.827+rise+3.35*lift,0,1);
  mill(B,draw,-3.14*E(2.944,3.817));
  groundRain(assembly,draw,(q-3.234)/.583,h,rise+3.35*lift);
  if(q>3.34&&q<3.705){mark(B,.42,.562,.14,'feed',-.71);mark(B,.54,.134,.44,'burr',-.29);mark(assembly,.242,.364,.195,'grounds',.36)}
 }
 if(q>3.962&&q<5.06){
  let H=h-.131+.523*(1-down)+2.42*(1-E(3.962,4.185))+2.465*up;
  let tool=F(assembly,0,H,0,1);
  handle(tool,draw);
  if(q>4.26&&q<4.63){mark(tool,.24,.854,.19,'walnut',-.60);mark(assembly,.747,.071,.387,'basket',.55)}
 }
 if(q>4.943&&q<7.33){
  const gap=.308+2.245*(1-E(4.943,5.215));
  groupHead(assembly,draw,wet,gap,h-.135);
  if(q>5.24&&q<5.675)puckLabels(assembly,mark,wet,gap,h);
 }
 if(q<5.55)return;
 // Move from the underside of the filter to the cup. Pull the camera into
 // the crema only after the stream has pinched off.
 const level=cupFill(q);
 const cupY=mix(-.938,-.248,topside)+.019*over;
 const cy=mix(-2.38,cupY,E(5.66,6.015))+.162*topside+.127*over;
 // Both ends share the same vertical axis in model space.
 const distance=q<7.2?(y-cy)/(mag*cos(tilt)):0;
 const C=F(null,0,cy,-distance*mag*sin(tilt)*(1-E(6.96,7.2)),mag,tilt,-.32-.2*topside);
 cup(C,draw,level,q);
 const outlet=F(assembly,0,-.193,0);
 if(q>5.914&&q<7.33)filterFace(outlet,draw);
 espressoFlow(outlet,draw,q,distance-.193-waterline(level));
 if(q>5.947&&q<6.046)mark(assembly,.34,-.195,.49,'basket',-.16);
 if(q>6.21&&q<6.72)mark(assembly,0,-.58,0,'espresso',-.05);
 if(q>7.28&&q<7.76){
  mark(C,.231,.77,.191,'crema',-.63);mark(C,.515,.414,.27,'porcelain',.42);
 }
}
// The four ground samples share the same field of view and scale.
function particles(o,draw){
 const scale=o.microns/950;
 for(let i=0;i<Math.min(550,67/scale**1.65);i++){
  const [a,b,c,d,e]=motes[i],phi=b*TAU,r=sqrt(a)*1.43;
  const w=scale*(.115+.168*c)*(.7+.3*a),x=r*cos(phi)*1.27,z=r*sin(phi);
  const shape=i%9;
  draw(grid('chip'+shape,12,9,(u,v)=>{
   const p=u*TAU,t=(v-.5)*3.1415,h=cos(t);
   const k=.94+.21*sin(4*p+shape+t*3)*h+.12*cos(3*t+shape)+.087*sin(9*p-4*t)*h;
   return [h*cos(p)*k,sin(t)*k,h*sin(p)*k,.76+.31*abs(sin(3*p+shape+t)),u*.12,v*.09];
  }),F(null,x,z*.55+.086*(1-a),.35-a+e*.28,w,d*6,c*6,b*5,w*.72,w*.85),[137+55*d,71+44*d,36+25*d],'chip');
 }
}
function scene(t,o,draw,mark){
 if(o.device){brewer(o,draw);return}
 if(o.microns){particles(o,draw);return}
 if(o.vessel){
  const A=F(null,0,-.35*(1-ease(o.angle,0,.48)),0,1.275,.371+o.angle,-.17+(o.turn||0));
  cup(A,draw,o.fill,7+.84*o.fill,o);
  return;
 }
 if(o.story){journey(o.chapter??timeline(t),draw,mark);return}
 const id=o.id??at(t),s=o.phase??ramp(t,stops[id],stops[id+1]);
 const A=F(null,0,0,0,1,o.pitch||0,o.turn||0);
 if(id===0)twig(.5+.56*s,F(A,.02,-.11,0,1.035,.075,-.14+s*.21,-.119),draw,mark);
 if(id===1){
  const separate=o.split??ease(s,.77,.984);
  cherry(F(A,-.16+.15*separate,-.047,0,.964-.127*separate,.095,.538,-.09),o.open??ease(s,.01,.31),separate,draw,mark);
 }
 if(id===2)bean(F(A,-.048,0,0,.895+.187*s,.105,-.29+1.16*(1-s),-.53),s,draw,mark);
 if(id>=3)brew(id,s,A,draw,mark,o);
}
global.Coffee3D={renderer,scene,stops,at,timeline,cupFill};
})(typeof window==='undefined'?globalThis:window);
