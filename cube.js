'use strict';
/* Dependency-free 3D cube. World coordinates are x=right, y=up, z=front. */
const $=id=>document.getElementById(id);
const V=(x=0,y=0,z=0)=>[x,y,z], add=(a,b)=>a.map((x,i)=>x+b[i]), sub=(a,b)=>a.map((x,i)=>x-b[i]), mul=(a,s)=>a.map(x=>x*s), dot=(a,b)=>a.reduce((s,x,i)=>s+x*b[i],0), cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]], norm=a=>Math.hypot(...a), unit=a=>mul(a,1/norm(a)), axisVec=i=>[+(i===0),+(i===1),+(i===2)];
const colors={U:'#ffdb43',D:'#f5f5ed',R:'#f24c53',L:'#f79a3c',F:'#2eb46d',B:'#3b76d9'};
const definitions={U:[1,1,-1],D:[1,-1,1],R:[0,1,-1],L:[0,-1,1],F:[2,1,-1],B:[2,-1,1],M:[0,0,1],E:[1,0,1],S:[2,0,-1]};
const faceNames={U:'Atas',D:'Bawah',R:'Kanan',L:'Kiri',F:'Depan',B:'Belakang'};
const round=a=>a.map(Math.round);
function rotate(v,axis,a){const c=Math.cos(a),s=Math.sin(a),k=axisVec(axis);return add(add(mul(v,c),mul(cross(k,v),s)),mul(k,dot(k,v)*(1-c)))}
function parse(token){const d=definitions[token[0]];if(!d)throw new Error('Gerakan tidak dikenal: '+token);return {axis:d[0],layer:d[1],q:d[2]*(token.endsWith('2')?2:token.endsWith("'")?-1:1),token}}
function moveFrom(axis,layer,q){const key=Object.keys(definitions).find(k=>definitions[k][0]===axis&&definitions[k][1]===layer);return key+(q===definitions[key][2]?'':"'")}
function inverse(token){return token.endsWith('2')?token:token.endsWith("'")?token[0]:token+"'"}
function initialCube(){const out=[];for(let x=-1;x<=1;x++)for(let y=-1;y<=1;y++)for(let z=-1;z<=1;z++){if(!x&&!y&&!z)continue;let p=V(x,y,z),stickers=[];for(const [face,[a,l]] of Object.entries(definitions)){if(l&&p[a]===l)stickers.push({n:mul(axisVec(a),l),face})}out.push({p,stickers})}return out}
function apply(cube,move){for(const piece of cube){if(piece.p[move.axis]===move.layer){piece.p=round(rotate(piece.p,move.axis,move.q*Math.PI/2));for(const s of piece.stickers)s.n=round(rotate(s.n,move.axis,move.q*Math.PI/2))}}}
function isSolved(cube){const sides=new Map();for(const p of cube)for(const s of p.stickers){const key=s.n.join(',');if(!sides.has(key))sides.set(key,s.face);else if(sides.get(key)!==s.face)return false}return sides.size===6}
function signature(cube){return cube.map(p=>p.p.join(',')+':'+p.stickers.map(s=>s.face+s.n.join(',')).join(';')).join('|')}
/* The pure engine is also used by the included node tests. */
if(typeof module!=='undefined'&&module.exports)module.exports={initialCube,apply,parse,inverse,isSolved,signature,rotate,moveFrom};
if(typeof document!=='undefined')start();
function start(){
const canvas=$('cube'),ctx=canvas.getContext('2d'),viewer=$('viewer');
let cube=initialCube(),history=[],yaw=.58,pitch=.46,mode='turn',animation=null,queue=[],pointer=null,hitRegions=[],w=1,h=1,dpr=1,zoom=1,busy=false,showScramble=false,startedAt=0,elapsed=0,sessionCount=0,frameNeeded=true,lesson=0;
const reduce=window.matchMedia('(prefers-reduced-motion: reduce)').matches;
function basis(){return {right:V(Math.cos(yaw),0,-Math.sin(yaw)),up:V(-Math.sin(yaw)*Math.sin(pitch),Math.cos(pitch),-Math.cos(yaw)*Math.sin(pitch)),eye:V(Math.sin(yaw)*Math.cos(pitch),Math.sin(pitch),Math.cos(yaw)*Math.cos(pitch))}}
let camera=basis();
function project(p){const z=dot(p,camera.eye),s=Math.min(w,h)*.185*zoom*7.5/(7.5-z);return [w/2+dot(p,camera.right)*s,h*.47-dot(p,camera.up)*s,z]}
const normalList=[V(1,0,0),V(-1,0,0),V(0,1,0),V(0,-1,0),V(0,0,1),V(0,0,-1)];
function tangents(n){const a=Math.abs(n[1])>.9?V(1,0,0):V(0,1,0);return [a,cross(n,a)]}
function corners(p,n,half,depth){const [a,b]=tangents(n),center=add(p,mul(n,depth));return [add(add(center,mul(a,-half)),mul(b,-half)),add(add(center,mul(a,half)),mul(b,-half)),add(add(center,mul(a,half)),mul(b,half)),add(add(center,mul(a,-half)),mul(b,half))]}
function transform(p,active){return active?rotate(p,animation.move.axis,animation.angle):p}
function shape(poly,r=3){ctx.beginPath();for(let i=0;i<poly.length;i++){const p=poly[i],prev=poly[(i+poly.length-1)%poly.length],next=poly[(i+1)%poly.length];const t=Math.min(.24,r/Math.max(1,Math.hypot(p[0]-prev[0],p[1]-prev[1]))),u=Math.min(.24,r/Math.max(1,Math.hypot(next[0]-p[0],next[1]-p[1])));const from=[p[0]+(prev[0]-p[0])*t,p[1]+(prev[1]-p[1])*t],to=[p[0]+(next[0]-p[0])*u,p[1]+(next[1]-p[1])*u];if(!i)ctx.moveTo(...from);else ctx.lineTo(...from);ctx.quadraticCurveTo(p[0],p[1],to[0],to[1])}ctx.closePath()}
function shade(color,f){const n=parseInt(color.slice(1),16);return 'rgb('+[n>>16,(n>>8)&255,n&255].map(x=>Math.round(x*f)).join(',')+')'}
function render(){
  camera=basis();ctx.setTransform(dpr,0,0,dpr,0,0);ctx.clearRect(0,0,w,h);
  const shadowY=h*.84,shadow=ctx.createRadialGradient(w/2,shadowY,0,w/2,shadowY,Math.min(w,h)*.40);
  shadow.addColorStop(0,'#060c09a0');shadow.addColorStop(.55,'#060c093a');shadow.addColorStop(1,'#060c0900');ctx.save();ctx.translate(w/2,shadowY);ctx.scale(1,.30);ctx.translate(-w/2,-shadowY);ctx.fillStyle=shadow;ctx.fillRect(0,0,w,h*2);ctx.restore();
  const surfaces=[];hitRegions=[];
  for(const piece of cube){
    const active=animation&&piece.p[animation.move.axis]===animation.move.layer;
    for(const n of normalList){
      const nn=transform(n,active),pos=transform(add(piece.p,mul(n,.475)),active);if(dot(nn,sub(mul(camera.eye,7.5),pos))<.01)continue;
      const points=corners(piece.p,n,.477,.477).map(p=>project(transform(p,active))),sticker=piece.stickers.find(s=>dot(s.n,n)>.99);
      surfaces.push({depth:dot(pos,camera.eye),points,sticker,piece,n,nn,stickerPoints:sticker?corners(piece.p,n,.398,.484).map(p=>project(transform(p,active))):null});
    }
  }
  surfaces.sort((a,b)=>a.depth-b.depth);
  for(const face of surfaces){
    shape(face.points,4);ctx.fillStyle='#15191a';ctx.fill();ctx.strokeStyle='#0d1111';ctx.lineWidth=.8;ctx.stroke();
    if(face.sticker){const f=Math.max(.70,.85+.13*dot(face.nn,V(.30,.85,.44)));shape(face.stickerPoints,5);ctx.fillStyle=shade(colors[face.sticker.face],f);ctx.fill();ctx.strokeStyle='rgba(255,255,255,.16)';ctx.lineWidth=.7;ctx.stroke();
      if(!animation)hitRegions.push({poly:face.stickerPoints,p:face.piece.p.slice(),n:face.n.slice()});
    }
  }
}
function size(){const b=viewer.getBoundingClientRect();w=Math.max(b.width,1);h=Math.max(b.height,1);dpr=Math.min(window.devicePixelRatio||1,2);canvas.width=Math.round(w*dpr);canvas.height=Math.round(h*dpr);render()}
new ResizeObserver(size).observe(viewer);size();
function inside(p,poly){let b=false;for(let i=0,j=poly.length-1;i<poly.length;j=i++){const a=poly[i],c=poly[j];if((a[1]>p[1])!==(c[1]>p[1])&&p[0]<(c[0]-a[0])*(p[1]-a[1])/(c[1]-a[1])+a[0])b=!b}return b}
function pick(x,y){for(let i=hitRegions.length-1;i>=0;i--)if(inside([x,y],hitRegions[i].poly))return hitRegions[i];return null}
function local(e){const b=canvas.getBoundingClientRect();return [e.clientX-b.left,e.clientY-b.top]}
function pointerDown(e){if(pointer||busy||animation)return;if(e.button!==0&&e.pointerType==='mouse'&&e.button!==2)return;const [x,y]=local(e);const hit=mode==='turn'&&!e.shiftKey&&e.button!==2?pick(x,y):null;pointer={id:e.pointerId,x,y,lastX:x,lastY:y,hit,moved:false};canvas.setPointerCapture(e.pointerId);canvas.classList.add('dragging')}
function pointerMove(e){if(!pointer||pointer.id!==e.pointerId)return;const [x,y]=local(e),g=pointer,dx=x-g.x,dy=y-g.y;
  if(g.hit){if(!g.moved&&Math.hypot(dx,dy)>18){const n=g.hit.n,p=g.hit.p;let best=null;for(let a=0;a<3;a++){if(Math.abs(n[a])>.5)continue;const v=axisVec(a),point=add(p,mul(n,.50)),projected=project(add(point,mul(cross(v,n),.40))),base=project(point),vx=projected[0]-base[0],vy=projected[1]-base[1],val=(dx*vx+dy*vy)/Math.max(1,Math.hypot(vx,vy));if(!best||Math.abs(val)>Math.abs(best.val))best={axis:a,val};}
      if(best){g.moved=true;enqueue([moveFrom(best.axis,p[best.axis],Math.sign(best.val))],'user');}
    }
  }else{yaw-=(x-g.lastX)*.009;pitch=Math.max(-1.48,Math.min(1.48,pitch+(y-g.lastY)*.009));g.moved=true;render()}
  g.lastX=x;g.lastY=y;
}
function pointerEnd(e){if(pointer&&pointer.id===e.pointerId){pointer=null;canvas.classList.remove('dragging');if(canvas.hasPointerCapture(e.pointerId))canvas.releasePointerCapture(e.pointerId)}}
canvas.addEventListener('pointerdown',pointerDown);canvas.addEventListener('pointermove',pointerMove);canvas.addEventListener('pointerup',pointerEnd);canvas.addEventListener('pointercancel',pointerEnd);canvas.addEventListener('lostpointercapture',()=>{pointer=null;canvas.classList.remove('dragging')});canvas.addEventListener('contextmenu',e=>e.preventDefault());
canvas.addEventListener('wheel',e=>{e.preventDefault();zoom=Math.max(.7,Math.min(1.45,zoom-e.deltaY*.001));render()},{passive:false});
function setMode(next){mode=next;$('turnMode').classList.toggle('selected',mode==='turn');$('orbitMode').classList.toggle('selected',mode==='orbit');$('turnMode').setAttribute('aria-pressed',mode==='turn');$('orbitMode').setAttribute('aria-pressed',mode==='orbit');$('hint').textContent=mode==='turn'?'Geser keping untuk memutar lapisan. Geser area kosong untuk mengubah sudut pandang.':'Geser dari mana saja untuk melihat seluruh sisi. Roda mouse untuk zoom.';$('viewLabel').textContent=mode==='turn'?'GESER KEPING / SWIPE':'GESER UNTUK MELIHAT 3D'}
$('turnMode').onclick=()=>setMode('turn');$('orbitMode').onclick=()=>setMode('orbit');$('viewReset').onclick=()=>{yaw=.58;pitch=.46;zoom=1;render()};
function clock(){const t=startedAt?elapsed+Date.now()-startedAt:elapsed;const sec=Math.floor(t/1000);$('timer').textContent=String(Math.floor(sec/60)).padStart(2,'0')+':'+String(sec%60).padStart(2,'0')}
setInterval(clock,300);
function stopClock(){if(startedAt){elapsed+=Date.now()-startedAt;startedAt=0}clock()}
function update(){const centerColors={};for(const p of cube){if(p.stickers.length===1){const f=Object.keys(definitions).find(k=>definitions[k][1]&&dot(p.stickers[0].n,mul(axisVec(definitions[k][0]),definitions[k][1]))>.99);if(f)centerColors[f]=colors[p.stickers[0].face]}}for(const el of document.querySelectorAll('[data-face-color]'))el.style.setProperty('--c',centerColors[el.dataset.faceColor]||colors[el.dataset.faceColor]);const solved=isSolved(cube);$('status').textContent=busy?'Berputar…':solved?'Selesai':'Belum selesai';$('status').classList.toggle('scrambled',!solved);$('moveCount').textContent=sessionCount;$('undo').disabled=busy||!history.some(x=>x.kind==='user');$('solve').disabled=busy||!history.length||solved;$('scramble').disabled=busy;$('reset').disabled=busy;document.querySelectorAll('#moves button,.formula button').forEach(b=>b.disabled=busy);$('clearHistoryView').textContent=showScramble?'Sembunyikan acakan':'Tampilkan acakan';const list=history.filter(x=>showScramble||x.kind!=='scramble').slice(-100),el=$('history');el.replaceChildren();for(const x of list){const span=document.createElement('span');span.textContent=x.token;if(x.kind==='scramble')span.className='scr';el.append(span)}if(!list.length)el.textContent='Belum ada gerakan.';el.scrollTop=el.scrollHeight;if(solved&&!busy)stopClock()}
function enqueue(tokens,kind='user',onDone=null){if(busy||!tokens.length)return;queue=tokens.map(token=>({move:parse(token),kind}));busy=true;if(kind==='user'&&!startedAt)startedAt=Date.now();update();const advance=()=>{if(!queue.length){animation=null;busy=false;onDone?.();update();render();return}const job=queue.shift(),start=performance.now(),duration=reduce?1:job.kind==='scramble'?65:job.kind==='solve'?95:tokens.length>1?230:200;animation={move:job.move,angle:0};function frame(now){const t=Math.min(1,(now-start)/duration),ease=t*t*(3-2*t);animation.angle=job.move.q*Math.PI/2*ease;render();if(t<1){requestAnimationFrame(frame);return}apply(cube,job.move);if(job.kind==='user'){history.push({token:job.move.token,kind:'user'});sessionCount++}else if(job.kind==='scramble'){history.push({token:job.move.token,kind:'scramble'})}else if(job.kind==='undo'){history.pop();sessionCount=Math.max(0,sessionCount-1)}animation=null;advance()}requestAnimationFrame(frame)};advance()}
function reset(){if(busy)return;cube=initialCube();history=[];sessionCount=0;elapsed=0;startedAt=0;update();clock();render()}
$('reset').onclick=reset;
$('scramble').onclick=()=>{if(busy)return;reset();const keys=Object.keys(faceNames),tokens=[];let last='';while(tokens.length<22){let k=keys[Math.floor(Math.random()*keys.length)];if(k===last)continue;last=k;tokens.push(k+['',"'",'2'][Math.floor(Math.random()*3)])}enqueue(tokens,'scramble')};
$('undo').onclick=()=>{const last=history.at(-1);if(last?.kind==='user')enqueue([inverse(last.token)],'undo')};
$('solve').onclick=()=>{if(!history.length)return;stopClock();enqueue(history.slice().reverse().map(x=>inverse(x.token)),'solve',()=>{history=[];sessionCount=0;elapsed=0;clock()})};
$('clearHistoryView').onclick=()=>{showScramble=!showScramble;update()};
for(const face of ['U','D','R','L','F','B']){const r=document.createElement('div');r.className='move-row';const label=document.createElement('div');label.className='move-label';const swatch=document.createElement('i');swatch.dataset.faceColor=face;swatch.style.setProperty('--c',colors[face]);label.append(swatch,faceNames[face]);r.append(label);for(const suffix of ['',"'","2"]){const b=document.createElement('button');b.textContent=face+suffix;b.setAttribute('aria-label',faceNames[face]+(suffix==="'"?' berlawanan jarum jam':suffix==='2'?' 180 derajat':' searah jarum jam'));b.onclick=()=>enqueue([face+suffix]);r.append(b)}$('moves').append(r)}
document.addEventListener('keydown',e=>{if(e.ctrlKey||e.altKey||e.metaKey||/INPUT|TEXTAREA|SELECT|BUTTON/.test(document.activeElement?.tagName||''))return;const k=e.key.toUpperCase();if(definitions[k]&&k.length===1){e.preventDefault();enqueue([k+(e.shiftKey?"'":'')])}else if(['ARROWLEFT','ARROWRIGHT','ARROWUP','ARROWDOWN'].includes(k)){e.preventDefault();if(k==='ARROWLEFT')yaw+=.17;if(k==='ARROWRIGHT')yaw-=.17;if(k==='ARROWUP')pitch=Math.min(1.48,pitch+.17);if(k==='ARROWDOWN')pitch=Math.max(-1.48,pitch-.17);render()}});
const stages=[
{title:'Cross putih',desc:'Buat tanda plus putih, lalu cocokkan warna tepi dengan pusat sisi samping. Cara mudah: buat daisy putih di sekeliling pusat kuning, cocokkan warna samping, lalu putar sisi tersebut dua kali.',pattern:'xDxDDDxDx',side:'Sisi putih',forms:[]},
{title:'Sudut lapisan pertama',desc:'Putih tetap di bawah. Letakkan sudut putih pada posisi atas-depan-kanan, tepat di atas tempatnya. Ulangi rumus hingga keping masuk dengan orientasi benar.',pattern:'DDDDDDDDD',side:'Sisi putih',forms:[['Masukkan sudut',"R U R' U'"]]},
{title:'Lapisan tengah',desc:'Cari tepi pada lapisan atas yang tidak mengandung warna kuning. Cocokkan warna depan dengan pusat, lalu pilih arah kiri atau kanan sesuai warna tepi yang lain.',pattern:'FFFFFFxxx',side:'Dua lapisan samping',forms:[['Ke kanan',"U R U' R' U' F' U F"],['Ke kiri',"U' L' U L U F U' F'"]]},
{title:'Cross kuning',desc:'Kuning menghadap atas. Jika pola garis, posisikan mendatar. Jika pola L, posisikan kedua tepi kuning di kiri dan belakang. Ulangi sesuai bentuk sampai tanda plus terbentuk.',pattern:'xUxUUUxUx',side:'Sisi kuning',forms:[['Cross kuning',"F R U R' U' F'"]]},
{title:'Cocokkan tepi kuning',desc:'Putar U hingga dua sisi cocok. Jika bersebelahan, letakkan keduanya di kanan dan belakang. Jika berlawanan, jalankan rumus sekali, lalu cari pasangan yang bersebelahan.',pattern:'xUxUUUxUx',side:'Sisi kuning',forms:[['Tukar tepi',"R U R' U R U2 R' U"]]},
{title:'Posisi sudut kuning',desc:'Cari sudut yang sudah berada di lokasi benar, meskipun warnanya belum menghadap atas. Letakkan sudut tersebut di depan-kanan-atas. Jika belum ada, jalankan rumus sekali.',pattern:'xUxUUUxUx',side:'Posisi sudut',forms:[['Tukar sudut',"U R U' L' U R' U' L"]]},
{title:'Orientasi sudut kuning',desc:"Posisikan sudut belum benar di depan-kanan-atas. Ulangi R' D' R D sampai kuning menghadap atas. Putar hanya U ke sudut berikutnya; jangan ubah pegangan. Setelah semua kuning menghadap atas, sejajarkan U.",pattern:'UUUUUUUUU',side:'Sisi kuning',forms:[['Putar sudut',"R' D' R D"]]}
];
stages.forEach((s,i)=>{const b=document.createElement('button');b.innerHTML='<span class="step-circle">'+(i+1)+'</span><span>'+s.title+'</span>';b.setAttribute('role','tab');b.onclick=()=>setLesson(i);$('stepList').append(b)});
function setLesson(i,scroll=true){lesson=i;const s=stages[i];Array.from($('stepList').children).forEach((b,j)=>{b.classList.toggle('selected',j===i);b.setAttribute('aria-selected',j===i)});$('stepCount').textContent=(i+1)+' / 7';$('lessonTitle').textContent=s.title;$('lessonDesc').textContent=s.desc;$('lessonSide').textContent=s.side;$('lessonGrid').replaceChildren();for(const c of s.pattern){const div=document.createElement('i');div.style.background=colors[c]||'#6e7e71';$('lessonGrid').append(div)}$('lessonFormula').replaceChildren();for(const [label,formula] of s.forms){const div=document.createElement('div');div.className='formula';const code=document.createElement('code');code.textContent=formula;const b=document.createElement('button');b.textContent='Jalankan';b.setAttribute('aria-label','Jalankan '+label);b.disabled=busy;b.onclick=()=>{document.querySelector('#simulator').scrollIntoView({behavior:reduce?'instant':'smooth'});enqueue(formula.split(' '))};div.append(code,b);$('lessonFormula').append(div)}$('prevStep').disabled=i===0;$('nextStep').disabled=i===stages.length-1;if(scroll){const el=$('stepList'),b=el.children[i];if(el.scrollWidth>el.clientWidth)el.scrollLeft=Math.max(0,b.offsetLeft-el.offsetLeft-(el.clientWidth-b.offsetWidth)/2)}}
$('prevStep').onclick=()=>setLesson(Math.max(0,lesson-1));$('nextStep').onclick=()=>setLesson(Math.min(6,lesson+1));setLesson(0,false);update();render();
}
