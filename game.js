(() => {
const canvas=document.getElementById('game'),ctx=canvas.getContext('2d');
canvas.width=1920;canvas.height=1080;
const W=960,H=540,GROUND=462,LEVELS=32;
const $=id=>document.getElementById(id);
let keys={},pressed={},gameState='menu',level=0,lives=3,score=0,energy=100,frame=0,camera=0,toastTimer=0,shake=0;
let player=null,platforms=[],coins=[],enemies=[],shots=[],particles=[],goal={x:900,y:GROUND-92},boss=null,levelLength=3000,worldTheme=['#65c7ff','#1c6bb0','#2a9b62','#165d48'];
const themes=[
 ['#65c7ff','#1c6bb0','#2a9b62','#165d48'],['#ffb45c','#b65b31','#bd7d36','#6b3d28'],
 ['#8ee8ed','#257e9b','#4eabb5','#20556d'],['#d4a0ff','#6846a5','#805bb5','#39285f'],
 ['#ffe27b','#b77b32','#9a9b43','#555c2d'],['#ff8e9b','#a53f69','#a85b75','#542b55'],
 ['#a6b8ff','#4e62b1','#6871bb','#2e376e'],['#b6efff','#5e91c7','#8a9fba','#344d70']
];
const worldNames=['Praderas Argentinas','Desierto Solar','Islas Flotantes','Bosque Mecánico','Montañas Doradas','Ciudad Robótica','Fortaleza Helada','Castillo del Rey Sombra'];
const clamp=(v,a,b)=>Math.max(a,Math.min(b,v));
function showToast(t){$('toast').textContent=t;$('toast').classList.add('show');toastTimer=110}
function hud(){$('lives').textContent=lives;$('energy').textContent=Math.round(energy);$('score').textContent=String(score).padStart(6,'0');$('world').textContent=`${Math.floor(level/4)+1}-${level%4+1}`}
function makeLevel(n){
 level=n;camera=0;frame=0;shots=[];foes=[];charge=0;held=false;particles=[];worldTheme=themes[Math.floor(n/4)];
 levelLength=3000+(n%4)*300;
 player={x:55,y:GROUND-64,w:34,h:64,vx:0,vy:0,ground:false,face:1,inv:0,anim:0,shootCd:0,specialCd:0};
 platforms=[{x:0,y:GROUND,w:levelLength,h:100}];
 // Platforms, with safe gaps and varied heights.
 for(let x=270;x<levelLength-250;x+=230+((x/230|0)%3)*28){
   let y=GROUND-82-((x/230|0)%3)*18;
   platforms.push({x,y,w:100+(x%3)*12,h:15});
   if(x%3<1) platforms.push({x:x+130,y:y-72,w:76,h:14});
 }
 coins=[];for(let x=170;x<levelLength-120;x+=125){coins.push({x,y:GROUND-90-(x%4)*13,r:9,taken:false})}
 enemies=[];for(let x=390;x<levelLength-(n%4===3?800:180);x+=360){enemies.push({home:x,x,y:GROUND-34,w:34,h:34,hp:2,max:2,cd:60,vx:(x%2?1:-1)*.7,alive:true,kind:(x/360|0)%2})}
 goal={x:levelLength-100,y:GROUND-92};
 boss=n%4===3?{giant:true,name:n===31?'TITÁN FINAL':'TITÁN DE ÓXIDO',x:levelLength-380,y:GROUND-160,w:120,h:160,hp:n===31?50:22+Math.floor(n/4)*3,max:n===31?50:22+Math.floor(n/4)*3,dir:-1,hit:0,vy:0,t:0,walk:0}:null;
 hud();showToast(`MUNDO ${Math.floor(n/4)+1}-${n%4+1}: ${PLACES[Math.floor(n/4)*2+(n%4>1?1:0)]}`);
}
for(const[type,on]of[['keydown',true],['keyup',false]])window.addEventListener(type,e=>{const k=e.key.toLowerCase();if(k==='z'||k==='shift')keys.dash=on});
// ===== SONIDO (generado por el navegador; solo escucha lo que pasa en el juego) =====
let AC=null,master=null,noise=null,muted=false,beat=0,nextNote=0,lastState='menu';
try{muted=localStorage.getItem('robotMute')==='1'}catch(e){}
function unlock(){
 if(!AC){const C=window.AudioContext||window.webkitAudioContext;if(!C)return;AC=new C();master=AC.createGain();master.gain.value=muted?0:.5;master.connect(AC.destination);
  noise=AC.createBuffer(1,AC.sampleRate,AC.sampleRate);const d=noise.getChannelData(0);for(let i=0;i<d.length;i++)d[i]=Math.random()*2-1}
 if(AC.state!=='running')AC.resume();
}
['pointerdown','pointerup','touchend','keydown','click'].forEach(t=>window.addEventListener(t,unlock,true));
function tone(f,to,dur,type='square',vol=.2,at=0){if(!AC||muted)return;const t=at||AC.currentTime,o=AC.createOscillator(),g=AC.createGain();o.type=type;o.frequency.setValueAtTime(f,t);o.frequency.exponentialRampToValueAtTime(to,t+dur);g.gain.setValueAtTime(vol,t);g.gain.exponentialRampToValueAtTime(.001,t+dur);o.connect(g);g.connect(master);o.start(t);o.stop(t+dur)}
function hiss(dur,vol,freq,at=0){if(!AC||muted)return;const t=at||AC.currentTime,s=AC.createBufferSource(),f=AC.createBiquadFilter(),g=AC.createGain();s.buffer=noise;f.type='lowpass';f.frequency.value=freq;g.gain.setValueAtTime(vol,t);g.gain.exponentialRampToValueAtTime(.001,t+dur);s.connect(f);f.connect(g);g.connect(master);s.start(t);s.stop(t+dur)}
const later=(notes,step,type,vol)=>notes.forEach((f,i)=>AC&&tone(f,f,step*1.4,type,vol,AC.currentTime+i*step));
const SFX={
 jump:()=>tone(240,620,.16,'square',.14),double:()=>tone(420,1100,.18,'square',.14),land:()=>hiss(.08,.18,500),
 shoot:()=>tone(900,180,.12,'square',.13),big:()=>{tone(600,60,.45,'sawtooth',.3);hiss(.3,.25,2500)},special:()=>{tone(300,1400,.3,'sawtooth',.18);hiss(.25,.15,4000)},
 dash:()=>hiss(.22,.3,1800),coin:()=>later([988,1319],.07,'square',.12),hit:()=>tone(220,90,.09,'triangle',.3),
 boom:()=>{hiss(.4,.45,1100);tone(140,35,.35,'triangle',.35)},enemy:()=>tone(330,150,.18,'sawtooth',.09),
 hurt:()=>tone(420,70,.4,'sawtooth',.25),quake:()=>{hiss(.55,.5,350);tone(80,30,.5,'sine',.5)},
 level:()=>later([523,659,784,1047],.1,'square',.15),win:()=>later([523,659,784,659,784,1047,1319],.16,'square',.17),over:()=>later([392,330,262,196],.22,'triangle',.3)};
// Música original: cada mundo tiene su tono y su velocidad.
function music(){
 if(!AC||muted||gameState!=='play'){nextNote=0;return}
 const w=Math.floor(level/4),base=[220,247,262,196,175,233,294,165][w],len=[.16,.17,.165,.18,.155,.14,.18,.15][w];
 if(nextNote<AC.currentTime)nextNote=AC.currentTime+.02;
 while(nextNote<AC.currentTime+.12){
  const minor=w>2&&w!==6,scale=minor?[0,3,5,7,10,12,15]:[0,2,4,7,9,12,14],mel=[0,2,4,2,5,4,2,-1,3,4,6,4,5,3,1,-1,0,2,4,5,6,5,4,-1,3,2,1,2,0,-1,0,-1],note=mel[beat%32],root=[0,0,5,7][Math.floor(beat/8)%4],hz=s=>base*Math.pow(2,s/12);
  if(note>=0)tone(hz(scale[note]+12),hz(scale[note]+12),len*.9,'square',.045,nextNote);
  if(beat%2===0)tone(hz(root-12),hz(root-12),len*1.7,'triangle',.16,nextNote);
  if(beat%4===2)hiss(.05,.08,6000,nextNote);if(beat%4===0)tone(120,45,.09,'sine',.22,nextNote);
  nextNote+=len;beat++}
}
setInterval(()=>{if(gameState!==lastState){if(gameState==='win')SFX.win();if(gameState==='over')SFX.over();lastState=gameState}music()},30);
const soundless=update;const silentUpdate=()=>{if(gameState==='play')powerTick(player);soundless()};
update=function(){
 if(gameState!=='play')return silentUpdate();
 const p=player,b={lv:level,lives,air:p.air2,jumping:p.jumping,dash:p.dash>0,ground:p.ground,vy:p.vy,coins:coins.filter(c=>c.taken).length,hp:enemies.map(e=>e.alive?e.hp:0),boss,bhp:boss&&boss.hp,bvy:boss&&boss.vy};
 const list=enemies;silentUpdate();
 if(level!==b.lv){SFX.level();return}
 if(lives<b.lives)SFX.hurt();
 if(player===p){
  if(p.air2===0&&b.air>0)SFX.double();else if(p.jumping&&!b.jumping)SFX.jump();
  if(p.dash>0&&!b.dash)SFX.dash();if(p.ground&&!b.ground&&b.vy>7)SFX.land()}
 if(coins.filter(c=>c.taken).length>b.coins)SFX.coin();
 for(const s of shots)if(!s.heard){s.heard=true;(s.big?SFX.big:s.special?SFX.special:SFX.shoot)()}
 if(foes.some(f=>!f.heard)){foes.forEach(f=>f.heard=true);SFX.enemy()}
 if(list===enemies)list.forEach((e,i)=>{const now=e.alive?e.hp:0;if(now<b.hp[i])(now<=0?SFX.boom:SFX.hit)()});
 if(b.boss){if(!boss)SFX.boom();else if(boss===b.boss){if(boss.hp<b.bhp)SFX.hit();if(b.bvy>0&&boss.vy===0)SFX.quake()}}
};
const muteBtn=document.createElement('button');muteBtn.id='muteBtn';muteBtn.type='button';
const label=()=>muteBtn.textContent=muted?'🔇 Sonido':'🔊 Sonido';label();
muteBtn.style.cssText='position:absolute;left:8px;bottom:8px;z-index:6;padding:7px 11px;border-radius:8px;background:#071a33cc;color:#fff;border:1px solid #5ac8ff;font-size:12px';
document.querySelector('.game-wrap').appendChild(muteBtn);
function toggleMute(){muted=!muted;unlock();if(master)master.gain.value=muted?0:.5;label();muteBtn.blur();try{localStorage.setItem('robotMute',muted?'1':'0')}catch(e){}}
muteBtn.addEventListener('click',toggleMute);
window.addEventListener('keydown',e=>{if(e.key.toLowerCase()==='m'&&!e.repeat)toggleMute()});
document.addEventListener('visibilitychange',()=>{if(AC)document.hidden?AC.suspend():AC.resume()});
// ===== PODERES =====
const POWERS={fly:['VUELO','#38c8ff'],kill:['INVENCIBLE','#ffc400'],speed:['SÚPER VELOCIDAD','#ff4fa0']};
let power={fly:0,kill:0,speed:0},items=[],itemsFor=null;
function powerTick(p){
 if(itemsFor!==enemies){itemsFor=enemies;power={fly:0,kill:0,speed:0};const k=Object.keys(POWERS);items=[.12,.42,.68].map((f,i)=>({type:k[(i+level)%3],x:levelLength*f,y:GROUND-58}))}
 for(const k in power)if(power[k]>0)power[k]--;
 items.forEach(it=>{if(!it.taken&&overlap(p,{x:it.x-16,y:it.y-16,w:32,h:32})){it.taken=true;power[it.type]=600;burst(it.x,it.y,POWERS[it.type][1],18);showToast('¡'+POWERS[it.type][0]+'!');SFX.level()}});
 if(power.kill>0){if(frame%4===0)burst(p.x+17,p.y+30,'#ffd83f',2);if(boss&&overlap(p,boss)&&frame%20===0){boss.hp-=3;boss.hit=10;if(boss.hp<=0){burst(boss.x+60,boss.y+80,'#ffd45a',40);boss=null;foes=[];score+=5000}}}
 if(power.speed>0&&Math.abs(p.vx)>3&&frame%3===0)burst(p.x+17-p.face*14,p.y+44,'#ff8fc4',2);
}
function icon(type,x,y){const c=POWERS[type][1];ball(x,y,11,c);dot(x,y,11,c);ctx.strokeStyle=INK;ctx.lineWidth=2;ctx.stroke();
 if(type==='kill')star(x,y,9,4,8,'#fff');
 else{ctx.beginPath();const pts=type==='speed'?[[2,-9],[-6,2],[-1,2],[-3,9],[6,-2],[1,-2]]:[[-9,-5],[-1,-1],[0,4],[1,-1],[9,-5],[6,4],[0,7],[-6,4]];pts.forEach(([a,b],i)=>ctx[i?'lineTo':'moveTo'](x+a,y+b));ctx.fillStyle='#fff';ctx.fill()}}
function drawItems(){
 items.forEach(it=>{if(!it.taken)icon(it.type,it.x-camera,it.y+Math.sin(frame*.08)*5)});
 let row=0;for(const k in power)if(power[k]>0){const y=34+row++*28;icon(k,24,y);box(42,y-6,120,12,INK,5,false);if(power[k]>150||frame%16<8)box(44,y-4,116*power[k]/600,8,POWERS[k][1],3,false)}
}
function start(){lives=3;score=0;energy=100;makeLevel(0);gameState='play';$('overlay').classList.add('hidden');hud()}
const INK='#10203f';
function box(x,y,w,h,c,r=5,line=true){ctx.beginPath();ctx.roundRect(x,y,w,h,Math.min(r,w/2,h/2));ctx.fillStyle=c;ctx.fill();if(line){ctx.lineWidth=2.5;ctx.strokeStyle=INK;ctx.stroke()}}
function dot(x,y,r,c){ctx.beginPath();ctx.arc(x,y,r,0,7);ctx.fillStyle=c;ctx.fill()}
function star(x,y,R,r,n,c,a=0){ctx.beginPath();for(let i=0;i<n*2;i++){let d=i%2?r:R,g=a+i*Math.PI/n-Math.PI/2;ctx.lineTo(x+Math.cos(g)*d,y+Math.sin(g)*d)}ctx.closePath();ctx.fillStyle=c;ctx.fill()}
function wrap(v,m){return((v%m)+m)%m}
// Paisajes argentinos. Cada mundo tiene dos lugares: niveles 1-2 y niveles 3-4.
const PLACES=['Buenos Aires · Plaza de Mayo','Buenos Aires · Obelisco','Jujuy · Quebrada de Humahuaca','Catamarca','Misiones · Cataratas del Iguazú','Iguazú · La selva','La Pampa · Estancias','La Pampa · Atardecer','Cuyo · Cordillera de los Andes','Mendoza · Viñedos','Patagonia · Glaciar Perito Moreno','Bariloche','Mar del Plata · Costa Atlántica','Córdoba','Monte de los Padres · Sitio histórico','Santiago del Estero'];
const placeId=()=>Math.floor(level/4)*2+(level%4>1?1:0);
// cielo (3), tierra, borde, detalle
const GRASS=['#8a5530','#5cc93b','#c98a50'],STONE=['#56607a','#aab4c8','#7d879c'],RED=['#a5502c','#e89a4a','#7a3420'],ICE=['#5a5f86','#ffffff','#a8d8ff'],
 BLUE=['#3b86e0','#6fb2f2','#cdeeff'],DUSK=['#f08a4a','#f7b267','#ffe3a8'],NIGHT=['#140c34','#2e1a5e','#6b3a8c'];
const LOOK=[[BLUE,STONE],[BLUE,GRASS],[BLUE,RED],[BLUE,RED],[BLUE,GRASS],[BLUE,GRASS],[BLUE,GRASS],[DUSK,GRASS],[BLUE,ICE],[BLUE,GRASS],[BLUE,ICE],[BLUE,GRASS],[BLUE,STONE],[BLUE,GRASS],[NIGHT,['#3b3150','#8a78a8','#c04060']],[['#8a5aa8','#e88ab0','#ffd8b0'],GRASS]];
// Fondos recortados de tus pósters, en el mismo orden que PLACES.
const FONDOS=['a0','b0','a1','b3','a2','b6','a3','b5','a4','b2','a5','b4','a6','b1','a7','b7'].map(n=>{const i=new Image();i.src=(window.FONDOS||{})[n]||`fondos/${n}.jpg`;return i});
function drawBackground(){
 ctx.fillStyle=LOOK[placeId()][0][1];ctx.fillRect(0,0,W,H);
 const img=FONDOS[placeId()];if(!img.width)return;
 const k=(GROUND+2)/img.height,wd=img.width*k,move=camera*.25;
 ctx.save();ctx.imageSmoothingEnabled=true;ctx.imageSmoothingQuality='high';
 // se alterna en espejo para que no se vea el corte al repetirse
 for(let i=Math.floor(move/wd);i*wd-move<W;i++){const x=i*wd-move;ctx.save();if(i%2){ctx.translate(x+wd,0);ctx.scale(-1,1)}else ctx.translate(x,0);ctx.drawImage(img,3,0,img.width-6,img.height,0,0,wd+1,GROUND+2);ctx.restore()}
 ctx.restore();
 // velo suave: separa el fondo del robot, los enemigos y las plataformas
 ctx.fillStyle='rgba(6,20,52,.2)';ctx.fillRect(0,0,W,GROUND+2);
}
function block(x,y,wd,ht,top){
 const id=placeId(),ground=LOOK[id][1],T=[0,0,0,0,0,...ground],w=ground===STONE?3:ground===ICE?6:ground===GRASS?0:7,P=(a,b,c,d,col)=>{ctx.fillStyle=col;ctx.fillRect(a,b,c,d)};
 x=Math.round(x);P(x,y,wd,ht,T[5]);
 for(let r=0,py=y+10;py<y+ht-5;py+=16,r++)for(let q=(r%2)*14;q<wd-10;q+=32){
  if(w===3||w===5){P(x+q+2,py,26,11,'#ffffff22');P(x+q+4,py+3,3,3,T[7]);P(x+q,py+13,30,2,'#00000055')}
  else if(w>=6||w===4){P(x+q+2,py,26,12,'#ffffff1c');P(x+q+2,py+12,28,3,'#00000055')}
  else{P(x+q+5,py+2,9,6,T[7]);P(x+q+20,py+8,5,4,'#00000040')}}
 P(x,y,wd,top,T[6]);P(x,y,wd,2,'#ffffff99');
 if(w===3)for(let q=0;q<wd-8;q+=20)P(x+q,y+top,10,4,T[7]);
 else if(w===6)for(let q=6;q<wd-8;q+=22){P(x+q,y+top,6,7,T[7]);P(x+q+2,y+top+7,2,6,T[7])}
 else if(w<3)for(let q=4;q<wd-6;q+=13){P(x+q,y+top,6,4,T[6]);P(x+q+2,y-3,2,3,T[6])}
 else P(x,y+top,wd,3,T[7]);
 if(wd!==128){ctx.strokeStyle=INK;ctx.lineWidth=2;ctx.strokeRect(x,y,wd,ht)}
}
function drawTerrain(){
 for(const p of platforms.slice(1)){const x=p.x-camera;if(x+p.w<0||x>W)continue;const w=Math.floor(level/4);
  if(false)for(let j=0;j<24;j+=6){ctx.fillStyle='#6b4630';ctx.fillRect(x+10+j*1.6,p.y+p.h+j,p.w-20-j*3.2,6)}
  block(x,p.y,p.w,p.h+6,7)}
 for(let x=-wrap(camera,128);x<W;x+=128)block(x,GROUND,128,H-GROUND+4,12);
}
const SPR={};['idle','walk','run','jump','fall','shot','charge','hurt','win','torso','legL','legR','armL','armR','runT','runB','runF','tanque0','tanque1','tanque2','canon','dron','coloso','tpI','tpD','tbI','tbD','tcuerpo'].forEach(n=>{SPR[n]=new Image();SPR[n].src=(window.SPRITES||{})[n]||`sprites/${n}.png`});
// Robot articulado: piernas y brazos se mueven por separado y las poses cambian de a poco.
const pose={amp:0,air:0,lean:0,ph:0,t:0};
function robot(p){
 const sp=Math.abs(p.vx),now=performance.now(),dt=Math.min(3,(now-(pose.t||now))/16.67);pose.t=now;
 const ease=(k,v,r)=>pose[k]+=(v-pose[k])*(1-Math.pow(1-r,dt));
 ease('amp',p.ground?Math.min(1,sp/3.6):0,.2);ease('air',p.ground?0:1,.25);ease('lean',Math.min(1,sp/5.6)*.14,.15);
 pose.ph+=(p.ground?Math.min(sp,6):0)*dt*.12;
 const a=pose.amp,j=pose.air,run=Math.max(0,Math.min(1,(sp-3.6)/2)),s=Math.sin(pose.ph),c=Math.cos(pose.ph);
 let whole=null;
 if(gameState==='win')whole='win';else if(p.inv>75)whole='hurt';else if(p.specialCd>45)whole='charge';else if(p.shootCd>6&&sp<1&&p.ground)whole='shot';else if(power.fly>0&&!p.ground)whole='jump';
 const sq=p.land>0?Math.sin(p.land/10*Math.PI/2)*.16:0,breath=Math.sin(now/420)*.012*(1-a);
 ctx.save();ctx.imageSmoothingEnabled=false;ctx.translate(p.x-camera+p.w/2,p.y+p.h+2);ctx.scale(p.face,1);
 if(p.inv>0&&frame%10<4)ctx.globalAlpha=.4;
 if(p.flip>0){ctx.translate(0,-32);ctx.rotate(-Math.sin(p.flip/22*Math.PI)*.25);ctx.translate(0,32)}
 if(p.dash>0){ctx.rotate(.22);ctx.scale(1.05,.92)}else ctx.rotate(pose.lean);ctx.scale(.53*(1+sq-breath),.53*(1-sq+breath));ctx.translate(-70,-158);
 const part=(n,px,py,ang,dx=0,dy=0)=>{const i=SPR[n];if(!i.width)return;ctx.save();ctx.translate(px+dx,py+dy);ctx.rotate(ang);ctx.drawImage(i,-px,-py);ctx.restore()};
 if(whole){const i=SPR[whole];if(i.width)ctx.drawImage(i,70-i.width/2,158-i.height-(whole==='win'?Math.abs(Math.sin(now/150))*24:0))}
 else if(p.ground&&sp>1.2){
  const f=(s+1)/2,bob=-Math.abs(c)*7;part('runB',54,92,-1.1*f,0,bob);part('runF',70,94,.9*(1-(1-f)),0,bob);part('runT',70,90,0,0,bob);
 }else{
  const stride=(18+6*run)*a,swing=(.24+.2*run)*a,lift=(17+10*run)*a,up=p.vy<0?1:.4;
  const bob=-Math.abs(s)*(3+4*run)*a-breath*200;
  part('legL',61,108,s*swing+j*.38*up,s*stride,-Math.max(0,c)*lift-j*14*up);
  part('legR',87,108,-s*swing-j*.3*up,-s*stride,-Math.max(0,-c)*lift-j*5*up);
  part('torso',70,110,0,0,bob);
  const arm=s*(.1+.14*run)*a,raise=j*(p.vy<0?.45:.8);
  part('armL',32,80,-arm+raise,0,bob);
  part('armR',108,84,p.shootCd>6?-.12:arm-raise,p.shootCd>6?8:0,bob);
 }
 ctx.restore();
}
function ball(x,y,r,c){const g=ctx.createRadialGradient(x,y,0,x,y,r*1.8);g.addColorStop(0,'#fff');g.addColorStop(.45,c);g.addColorStop(1,c+'00');dot(x,y,r*1.8,g)}
function metal(y,h,c){const g=ctx.createLinearGradient(0,y,0,y+h);g.addColorStop(0,'#fff');g.addColorStop(.25,c);g.addColorStop(1,'#241c3d');return g}
function drawEnemy(e){
 const x=e.x-camera+17,y=e.y,d=e.face||-1,fl=e.flash>0,col=c=>fl?'#fff':c;
 ctx.save();ctx.imageSmoothingEnabled=false;ctx.translate(x,y);if(fl&&frame%2)ctx.globalAlpha=.35;ctx.scale(d,1);
 const img=SPR[e.kind===1?'dron':'tanque'+(Math.abs(Math.floor(e.x/5))%3)];
 if(e.kind===1){if(img.width){const w=img.width*.82,h=img.height*.82;for(const k of[-10,8])ball(k,h/2+10,3+Math.sin(frame*.8+k)*1.5,'#7fe6ff');ctx.rotate(Math.sin(frame*.08+e.home)*.08);ctx.drawImage(img,-w/2,15-h/2,w,h)}}
 else if(img.width){const k=.72,shake=e.dash>0?(frame>>1)%2:0,back=e.wind>0?6*Math.min(1,(34-e.wind)/10):0;
  for(let i=0;i<3;i++){const t=(frame*.6+i*9)%27;ctx.fillStyle=`rgba(190,195,200,${.55*(1-t/27)})`;dot(-28-t*.5,8-t*.6,2+t*.14,ctx.fillStyle)}
  ctx.drawImage(img,-30,34-54*k-shake,84*k,54*k);const c=SPR.canon;if(c.width)ctx.drawImage(c,-30+(54-back)*k,34-41*k-shake,30*k,11*k);
  if(fl)for(let i=0;i<4;i++)star(Math.cos(frame+i*1.7)*20,12+Math.sin(frame*2+i*2)*12,5,1.5,4,'#ffe14d');
  if(e.dash>0)for(let i=0;i<3;i++)box(-42-i*7,12+i*7,12,3,'#ffffffaa',1,false)}
 ctx.restore();
 if(e.wind>0){ctx.font='bold 22px system-ui';ctx.fillStyle='#fff';ctx.strokeStyle=INK;ctx.lineWidth=4;ctx.strokeText('!',x-4,y-9);ctx.fillText('!',x-4,y-9)}
 if(e.hp<e.max){box(x-17,y-8,34,5,INK,2,false);box(x-16,y-7,32*e.hp/e.max,3,'#5dff8a',1,false)}
}
// Comportamiento de enemigos, balas y disparos.
let foes=[],charge=0,held=false;
function damage(e,n){e.hp-=n;e.flash=7;if(e.hp<=0){e.alive=false;score+=150;energy=Math.min(100,energy+8);burst(e.x+17,e.y+17,'#ffb347',14);burst(e.x+17,e.y+17,'#fff',8);particles.push({x:e.x+17,y:e.y+17,vx:0,vy:0,life:18,ring:1,c:'#ffd45a'});particles.push({x:e.x+2,y:e.y,vx:0,vy:-3,life:40,txt:'+150'});shake=6}}
function orb(x,y,vx,vy){foes.push({x,y,vx,vy,w:10,h:10,life:200})}
function updateEnemies(p){
 const rest=Math.max(70,150-level*3);
 enemies.forEach(e=>{if(!e.alive)return;
  const dx=p.x-e.x,near=Math.abs(dx)<330;e.flash--;e.cd=(e.cd??90)-1;
  if(near&&e.cd<=0&&!e.wind&&!e.dash){e.wind=34;e.face=Math.sign(dx)||1}
  if(Math.abs(dx)<260&&Math.abs(p.x-e.home)<260&&!e.wind&&!(e.dash>0))e.vx+=(Math.sign(dx)*(e.kind===1?1.3:1.6)-e.vx)*.06;
  let fired=false;if(e.wind>0&&--e.wind===0){fired=true;e.cd=rest}
  if(e.kind===1){e.y=GROUND-104+Math.sin(frame*.05+e.home)*7;if(!e.wind){e.x+=e.vx;e.face=near?Math.sign(dx):Math.sign(e.vx)}
   if(fired){const a=Math.atan2(p.y+30-e.y,dx);orb(e.x+12,e.y+20,Math.cos(a)*3.6,Math.sin(a)*3.6)}}
  else if(e.kind===2){if(fired){e.vy=-9;e.jx=e.face*2.2}
   if(e.vy!==undefined){e.vy+=.45;e.y+=e.vy;e.x+=e.jx;if(e.y>=GROUND-34){e.y=GROUND-34;delete e.vy;burst(e.x+17,GROUND,'#e8f6ff',8)}}else if(!e.wind){e.x+=e.vx;e.face=Math.sign(e.vx)}}
  else{if(fired)e.dash=38;if(e.dash>0){e.dash--;e.x+=e.face*4.2;if(frame%4===0)burst(e.x+17-e.face*18,GROUND,'#e8f6ff',2)}else if(!e.wind){e.x+=e.vx;e.face=Math.sign(e.vx)}}
  if(Math.abs(e.x-e.home)>220&&e.vy===undefined){e.vx=Math.sign(e.home-e.x)*.8;if(e.dash>0)e.dash=0;if(Math.abs(e.x-e.home)>250)e.x+=e.vx}
  if(overlap(p,e)){if(power.kill>0)damage(e,99);else if(p.dash>0){if(!(e.flash>0))damage(e,1)}else if(p.vy>0&&p.y+p.h-p.vy<=e.y+14){p.y=e.y-p.h;p.vy=-9;damage(e,1)}else hurt()}
 });
 if(boss){boss.cd=(boss.cd??100)-1;if(boss.cd<=0&&Math.abs(p.x-boss.x)<600){const rage=boss.hp<boss.max/2,a=Math.atan2(p.y+30-boss.y-boss.h+45,p.x-boss.x);for(const o of rage?[-.4,-.2,0,.2,.4]:[-.25,0,.25])orb(boss.x+boss.w/2,boss.y+boss.h-45,Math.cos(a+o)*4,Math.sin(a+o)*4);boss.cd=rage?75:115}}
 foes.forEach(f=>{f.x+=f.vx;f.y+=f.vy;f.life--;if(f.y>GROUND)f.life=0;if(f.life>0&&overlap(p,f)){f.life=0;hurt()}});foes=foes.filter(f=>f.life>0);
 shots.forEach(sh=>{sh.x+=sh.vx;sh.life--;const r=sh.big?{x:sh.x-6,y:sh.y-12,w:30,h:34}:{x:sh.x,y:sh.y,w:18,h:10};
  const n=sh.big?4:sh.special?2:1;
  enemies.forEach(e=>{if(sh.life>0&&e.alive&&!sh.seen.has(e)&&overlap(r,e)){sh.seen.add(e);damage(e,n);burst(sh.x,sh.y,'#bff6ff',6);if(!sh.big)sh.life=0}});
  if(sh.life>0&&boss&&!sh.seen.has(boss)&&overlap(r,boss)){sh.seen.add(boss);boss.hp-=n;boss.hit=8;burst(sh.x,sh.y,'#ff8fa0');if(!sh.big)sh.life=0;
   if(boss.hp<=0){burst(boss.x+36,boss.y+45,'#ffd45a',40);const dead=boss.name;boss=null;foes=[];score+=5000;showToast('¡'+dead+' DERROTADO!')}}
  foes.forEach(f=>{if(sh.life>0&&overlap(r,f)){f.life=0;burst(f.x,f.y,'#ff8fa0',5)}});
 });
 shots=shots.filter(sh=>sh.life>0);
}
function drawShots(){
 foes.forEach(f=>ball(f.x-camera+5,f.y+5,6+Math.sin(frame*.5),'#ff3b7a'));
 shots.forEach(sh=>{const x=sh.x-camera+9,y=sh.y+5,d=Math.sign(sh.vx),c=sh.special?'#ffc400':'#1fbfff',r=sh.big?15:sh.special?11:7;
  const g=ctx.createLinearGradient(x,0,x-d*r*6,0);g.addColorStop(0,c);g.addColorStop(1,c+'00');
  ctx.beginPath();ctx.moveTo(x,y-r);ctx.quadraticCurveTo(x-d*r*3,y-r*.7,x-d*r*6,y+Math.sin(frame)*3);ctx.quadraticCurveTo(x-d*r*3,y+r*.7,x,y+r);ctx.fillStyle=g;ctx.fill();
  ball(x,y,r,c);for(let i=0;i<(sh.big?4:2);i++){const a=frame*.5+i*1.7;star(x-d*i*5+Math.cos(a)*r,y+Math.sin(a)*r,4,1.5,4,'#fff')}});
 const p=player;if(!p)return;const x=p.x-camera+17+p.face*28,y=p.y+33;
 if(p.shootCd>8){ball(x,y,p.shootCd-6,'#5fe0ff');star(x,y,(p.shootCd-8)*4,3,6,'#ffffffcc',frame)}
 if(charge>10){const full=charge>=40,r=Math.min(40,charge)/4;ball(x,y,r,full?'#ffc400':'#5fe0ff');for(let i=0;i<5;i++){const a=frame*.25+i*1.26,q=full?20:34-charge*.4;star(x+Math.cos(a)*q,y+Math.sin(a)*q,4,1.5,4,'#fff')}}
}
function drawGiant(){
 const g=boss,x=g.x-camera+60,air=g.mode==='leap',charge=g.mode==='charge',wind=g.mode==='ready'||g.mode==='aim';
 const sw=air?0:Math.sin(g.walk),idle=Math.sin(frame*.08),crouch=wind?.09:g.land>0?g.land/90:0;
 if(wind){ctx.font='bold 34px system-ui';ctx.lineWidth=5;ctx.strokeStyle=INK;ctx.strokeText('!',x-6,g.y-28);ctx.fillStyle='#ffe14d';ctx.fillText('!',x-6,g.y-28)}
 ctx.save();ctx.imageSmoothingEnabled=false;ctx.translate(x,g.y+g.h+2);
 if(g.hp<g.max/2){ctx.globalAlpha=.3;dot(0,-85,95+idle*8,'#ff2d55');ctx.globalAlpha=1}
 if(g.hit>0&&frame%2)ctx.globalAlpha=.4;
 ctx.scale(g.dir>0?-1.2:1.2,1.2);ctx.rotate(charge?-.24:sw*.03);ctx.scale(1+crouch,1-crouch);ctx.translate(-60,-150);
 const part=(n,px,py,a,dx=0,dy=0)=>{const i=SPR[n];if(!i.width)return;ctx.save();ctx.translate(px+dx,py+dy);ctx.rotate(a);ctx.drawImage(i,-px,-py);ctx.restore()};
 const bob=-Math.abs(sw)*4+idle*1.5,swing=charge?.55:.34,arm=charge?-.8:air?-1.1:wind?.5:sw*.4+idle*.05;
 part('tbD',94,46,charge||air?arm:-arm,0,bob);
 part('tpD',80,92,air?-.45:-sw*swing,air?0:-sw*5,air?-14:-Math.max(0,-Math.cos(g.walk))*10);
 part('tpI',52,90,air?.5:sw*swing,air?0:sw*5,air?-10:-Math.max(0,Math.cos(g.walk))*10);
 part('tcuerpo',65,90,0,0,bob);
 part('tbI',36,40,arm,0,bob);
 ctx.restore();
 box(W-320,20,290,18,INK,8);box(W-317,23,284*Math.max(0,g.hp)/g.max,12,'#ff4665',5,false);ctx.fillStyle='#fff';ctx.font='bold 14px system-ui';ctx.fillText(g.name,W-320,55);
}
function drawBoss(){if(boss.giant)return drawGiant();
 const x=boss.x-camera,y=boss.y+Math.sin(frame*.06)*3;
 ctx.globalAlpha=.3;dot(x+36,y+45,66+Math.sin(frame*.1)*6,'#7b2cbf');ctx.globalAlpha=1;
 box(x-14,y+32,18,40,'#4b2a80',8);box(x+68,y+32,18,40,'#4b2a80',8);box(x+8,y+74,22,18,INK);box(x+42,y+74,22,18,INK);
 box(x,y+30,72,50,'#2c2560',14);box(x+8,y,56,38,'#6c5bc4',14);
 star(x+20,y-2,14,6,3,'#ffc83d');star(x+36,y-8,18,7,3,'#ffc83d');star(x+52,y-2,14,6,3,'#ffc83d');
 box(x+16,y+13,14,8,'#ff405e',3);box(x+42,y+13,14,8,'#ff405e',3);dot(x+36,y+54,11,boss.hit>0?'#fff':'#ff405e');
 box(W-260,20,230,16,INK,8);box(W-257,23,224*Math.max(0,boss.hp)/boss.max,10,'#ff4665',5,false);ctx.fillStyle='#fff';ctx.font='bold 13px system-ui';ctx.fillText('REY SOMBRA',W-260,52);
}
function drawWorld(){
 const t=worldTheme;drawBackground();
 drawTerrain();drawItems();
 coins.forEach(c=>{let x=c.x-camera;if(c.taken||x<-20||x>W+20)return;let y=c.y+Math.sin(frame*.08+c.x)*3;dot(x,y,15,'#fff3a455');star(x,y,13,6,5,'#b97800');star(x,y,10,4.5,5,'#ffd83f')});
 enemies.forEach(e=>{if(e.alive&&e.x-camera>-50&&e.x-camera<W+50)drawEnemy(e)});
 if(boss)drawBoss();
 const gx=goal.x-camera;box(gx,GROUND-116,7,116,'#f5fbff',3);dot(gx+3,GROUND-119,7,'#ffc83d');
 ['#74c7ff','#fff','#74c7ff'].forEach((c,i)=>{for(let k=0;k<48;k+=4){ctx.fillStyle=c;ctx.fillRect(gx+7+k,GROUND-112+i*11+Math.sin(frame*.1-k*.12)*3*k/48,5,11)}});star(gx+31,GROUND-96+Math.sin(frame*.1-3)*1.5,6,3,12,'#e9a817');
}
function draw(){
 ctx.setTransform(2,0,0,2,0,0);ctx.save();if(shake>0)ctx.translate(Math.random()*6-3,Math.random()*6-3);
 drawWorld();
 drawShots();
 particles.forEach(q=>{const x=q.x-camera;if(q.txt){ctx.font='bold 16px system-ui';ctx.lineWidth=3;ctx.strokeStyle=INK;ctx.strokeText(q.txt,x,q.y);ctx.fillStyle='#ffe14d';ctx.fillText(q.txt,x,q.y)}else if(q.ring){ctx.beginPath();ctx.arc(x,q.y,(19-q.life)*3,0,7);ctx.lineWidth=q.life/3;ctx.strokeStyle=q.c;ctx.stroke()}else star(x,q.y,6*q.life/30+1,2,4,q.c)});
 if(player)robot(player);
 ctx.restore();
}
function burst(x,y,c,n=10){for(let i=0;i<n;i++)particles.push({x,y,vx:Math.random()*6-3,vy:Math.random()*6-4,life:30,c})}
function overlap(a,b){return a.x<b.x+b.w&&a.x+a.w>b.x&&a.y<b.y+b.h&&a.y+a.h>b.y}
function fire(special=false,big=false){const p=player;if(special){if(p.specialCd>0||energy<30)return;energy-=30;p.specialCd=70}else{if(!big&&p.shootCd>0)return;p.shootCd=16}
 shots.push({x:p.x+(p.face>0?38:-22),y:p.y+28,vx:p.face*(big?12:special?10:11),special,big,life:65,seen:new Set()});if(big){shake=8;p.vx-=p.face*3}}
function hurt(){if(player.inv>0||player.dash>0||power.kill>0)return;lives--;shake=18;player.inv=100;player.vy=-6;player.vx=-player.face*4;hud();if(lives<=0){gameState='over';showEnd('¡FIN DE LA PARTIDA!','El Rey Sombra todavía domina el castillo. ¡Volvé a intentarlo!')}else showToast('¡CUIDADO! PERDISTE UNA VIDA')}
function showEnd(title,msg){$('overlay').classList.remove('hidden');$('overlay').querySelector('h1').innerHTML=title.replace(' ','<br>');$('overlay').querySelector('p').textContent=msg;$('startBtn').textContent='VOLVER A JUGAR'}
function nextLevel(){if(level===31){gameState='win';showEnd('¡ARGENTINA GANÓ!','Derrotaste al Rey Sombra y liberaste los ocho mundos. ¡HÉROE CELESTE Y BLANCO!');return}makeLevel(level+1)}
function update(){
 if(gameState!=='play')return;frame++;
 let p=player;
 const dir=keys.left?-1:keys.right?1:0;p.hold=dir&&dir===p.lastDir?(p.hold||0)+1:0;p.lastDir=dir;
 const acc=p.ground?.55:.4,max=(p.hold>35?5.6:3.6)*(power.speed>0?1.8:1),wasGround=p.ground;
 p.coyote=p.ground?7:Math.max(0,(p.coyote||0)-1);
 if(dir){p.face=dir;if(p.ground&&p.vx*dir<-2&&frame%3===0)burst(p.x+17,p.y+p.h,'#e8f6ff',3);p.vx+=dir*acc*(p.vx*dir<0?1.7:1)}else p.vx*=p.ground?.76:.93;
 p.vx=clamp(p.vx,-max,max);
 if(keys.jump&&!p.jumpLock){p.buffer=8;p.jumpLock=true}else p.buffer=Math.max(0,(p.buffer||0)-1);
 if(!keys.jump)p.jumpLock=false;
 if(p.ground)p.air2=1;
 if(p.buffer>0&&p.coyote<=0&&p.air2>0){p.air2=0;p.buffer=0;p.vy=-11;p.jumping=true;p.flip=22;burst(p.x+17,p.y+p.h,'#74c7ff',10)}
 p.flip=Math.max(0,(p.flip||0)-1);p.dashCd=(p.dashCd||0)-1;
 if(keys.dash&&!p.dashLock&&p.dashCd<=0){p.dash=16;p.dashCd=45}p.dashLock=keys.dash;
 if(p.dash>0){p.dash--;p.vx=p.face*11;p.vy=-.68;if(frame%3===0)burst(p.x+17,p.y+p.h-8,'#74c7ff',3)}
 if(p.buffer>0&&p.coyote>0){p.vy=-12.5;p.ground=false;p.jumping=true;p.buffer=p.coyote=0;burst(p.x+17,p.y+p.h,'#e8f6ff',7)}
 if(p.jumping&&!keys.jump&&p.vy<-4){p.vy*=.55;p.jumping=false}
 if(keys.shoot){if(!held)fire();held=true;charge++}else{if(held&&charge>=40)fire(false,true);held=false;charge=0}
if(keys.special)fire(true);
 p.shootCd=Math.max(0,p.shootCd-1);p.specialCd=Math.max(0,p.specialCd-1);p.inv=Math.max(0,p.inv-1);
 p.vy+=p.vy>0?.68:.58;p.vy=Math.min(p.vy,14);if(power.fly>0){if(keys.jump){p.vy+=(-5-p.vy)*.25;p.ground=false;if(p.y<30){p.y=30;p.vy=0}}else p.vy=Math.min(p.vy,1.6)}const fallV=p.vy;p.x+=p.vx;p.y+=p.vy;p.x=clamp(p.x,0,levelLength-p.w);p.ground=false;
 for(const q of platforms){if(p.x+p.w>q.x&&p.x<q.x+q.w&&p.y+p.h>=q.y&&p.y+p.h-p.vy<=q.y+5&&p.vy>=0){p.y=q.y-p.h;p.vy=0;p.ground=true}}
 p.land=Math.max(0,(p.land||0)-1);
 if(p.ground){p.jumping=false;if(!wasGround&&fallV>5){p.land=10;burst(p.x+6,p.y+p.h,'#e8f6ff',5);burst(p.x+28,p.y+p.h,'#e8f6ff',5)}
  p.step=(p.step||0)+Math.abs(p.vx);if(Math.abs(p.vx)>4.2&&frame%7===0)burst(p.x+17-p.face*14,p.y+p.h,'#e8f6ff',2)}
 if(p.y>H+80){hurt();p.y=GROUND-p.h;p.vy=0}
 updateEnemies(p);
 if(boss&&boss.giant){const g=boss,dx=p.x+17-(g.x+g.w/2),floor=GROUND-g.h,rage=g.hp<g.max/2,lo=levelLength-820,hi=levelLength-220;
  if(Math.abs(dx)<650){
   // ciclo: camina y esquiva, salta encima, camina, embiste
   g.mode??='walk';g.t++;g.land=Math.max(0,(g.land||0)-1);g.vx??=0;
   const toward=Math.sign(dx)||-1;
   if(g.mode==='walk'){g.dir=toward;const d=Math.abs(dx),want=d>230?toward*(rage?3.6:2.8):d<130?-toward*2.4:Math.sin(g.t*.07)*3;
    g.vx+=(want-g.vx)*.14;
    if(g.t>(rage?45:75)){g.t=0;g.step=((g.step||0)+1)%2;g.mode=g.step?'aim':'ready'}}
   else if(g.mode==='aim'){g.vx*=.6;g.dir=toward;if(g.t>(rage?16:24)){g.mode='leap';g.t=0;g.vy=-12.5;g.vx=clamp(dx/50,-8,8);burst(g.x+g.w/2,GROUND,'#e8f6ff',14)}}
   else if(g.mode==='ready'){g.vx*=.6;g.dir=toward;if(frame%5===0)burst(g.x+g.w/2-toward*30,GROUND,'#ffb347',4);if(g.t>(rage?26:38)){g.mode='charge';g.t=0}}
   else if(g.mode==='charge'){g.vx=g.dir*(rage?10:8);if(frame%3===0)burst(g.x+g.w/2-g.dir*40,GROUND-6,'#e8f6ff',4);if(g.t>34||(g.dir<0?g.x<=lo:g.x>=hi)){g.mode='walk';g.t=0;g.vx=0;shake=8}}
   g.x=clamp(g.x+g.vx,lo,hi);g.walk+=Math.abs(g.vx)*.055;
   if(g.mode==='leap'){g.vy+=.5;g.y+=g.vy;if(g.y>=floor){g.y=floor;g.vy=0;g.vx=0;g.mode='walk';g.t=0;g.land=14;shake=22;orb(g.x,GROUND-16,-5,0);orb(g.x+g.w,GROUND-16,5,0);burst(g.x+20,GROUND,'#c9a6ff',14);burst(g.x+100,GROUND,'#c9a6ff',14)}}
  }
  if(overlap(p,g)){if(p.vy>0&&p.y+p.h-p.vy<=g.y+24){p.vy=-11;p.air2=1;g.hp=Math.max(1,g.hp-1);g.hit=8}else hurt()}
 }else if(boss){boss.x+=boss.dir*.9;if(boss.x<levelLength-650||boss.x>levelLength-170)boss.dir*=-1;if(overlap(p,boss))hurt()}
 coins.forEach(c=>{if(!c.taken&&Math.abs((p.x+p.w/2)-c.x)<24&&Math.abs((p.y+p.h/2)-c.y)<40){c.taken=true;burst(c.x,c.y,'#ffd83f',8);score+=50;energy=Math.min(100,energy+2)}});
 particles=particles.filter(q=>{q.x+=q.vx;q.y+=q.vy;if(!q.txt&&!q.ring)q.vy+=.15;return --q.life>0});shake=Math.max(0,shake-1);energy=Math.min(100,energy+.04);if(boss)boss.hit--;if(toastTimer>0&&--toastTimer===0)$('toast').classList.remove('show');
 camera=clamp(p.x-W*.35,0,levelLength-W);
 if(!boss&&p.x>goal.x-15)nextLevel();
 hud();
}
let last=0,acum=0,prevCam=0;
const movers=()=>[player,...enemies,...shots,...foes,boss,...particles].filter(Boolean);
function snap(){prevCam=camera;for(const o of movers()){o.px=o.x;o.py=o.y}}
function smooth(a){
 const list=movers(),real=list.map(o=>[o.x,o.y]),cam=camera,mix=(from,to)=>from===undefined||Math.abs(to-from)>60?to:from+(to-from)*a;
 list.forEach(o=>{o.x=mix(o.px,o.x);o.y=mix(o.py,o.y)});camera=mix(prevCam,camera);
 draw();
 list.forEach((o,i)=>{[o.x,o.y]=real[i]});camera=cam;
}
function loop(now=0){acum+=Math.min(100,now-last);last=now;while(acum>=1000/60){snap();update();acum-=1000/60}smooth(acum*60/1000);requestAnimationFrame(loop)}
window.addEventListener('keydown',e=>{let k=e.key.toLowerCase();if(['arrowleft','arrowright','arrowup',' ','a','d','w','x','c'].includes(k))e.preventDefault();if(k==='arrowleft'||k==='a')keys.left=true;if(k==='arrowright'||k==='d')keys.right=true;if(k===' '||k==='arrowup'||k==='w')keys.jump=true;if(k==='x')keys.shoot=true;if(k==='c')keys.special=true});
window.addEventListener('keyup',e=>{let k=e.key.toLowerCase();if(k==='arrowleft'||k==='a')keys.left=false;if(k==='arrowright'||k==='d')keys.right=false;if(k===' '||k==='arrowup'||k==='w')keys.jump=false;if(k==='x')keys.shoot=false;if(k==='c')keys.special=false});
document.querySelectorAll('[data-key]').forEach(b=>{let k=b.dataset.key;const on=e=>{e.preventDefault();keys[k]=true;b.classList.add('pressed')},off=e=>{e.preventDefault();keys[k]=false;b.classList.remove('pressed')};b.addEventListener('pointerdown',on);['pointerup','pointercancel','pointerleave'].forEach(ev=>b.addEventListener(ev,off))});
$('startBtn').addEventListener('click',start);$('restartBtn').addEventListener('click',()=>{if(gameState==='play'){start()}else start()});
window.addEventListener('blur',()=>{keys={}});
window.addEventListener('keydown',e=>{if(e.key==='Enter'&&gameState!=='play'){e.preventDefault();start()}});
hud();loop();
})();
(()=>{const b=document.getElementById('fullBtn');b.addEventListener('click',async()=>{const on=document.body.classList.toggle('full');b.textContent=on?'✕ Salir':'⛶ Pantalla completa';b.blur();
try{if(on){await document.documentElement.requestFullscreen();await screen.orientation.lock('landscape')}else if(document.fullscreenElement)await document.exitFullscreen()}catch(e){}});
document.addEventListener('contextmenu',e=>e.preventDefault())})();


// Celular: deslizar el pulgar de ◀ a ▶ cambia de dirección sin levantar el dedo.
(()=>{const move=[...document.querySelectorAll('.move-buttons [data-key]')];
const send=(b,t)=>b.dispatchEvent(new PointerEvent(t,{cancelable:true}));
move.forEach(start=>{let active=null;
 start.addEventListener('pointerdown',e=>{if(e.isTrusted)active=start});
 start.addEventListener('pointermove',e=>{if(!active||!e.isTrusted)return;
  // se elige el botón más cercano al dedo, así no se pierde en el espacio entre los dos
  const near=move.map(b=>{const r=b.getBoundingClientRect();return[Math.abs(e.clientX-r.left-r.width/2),b]}).sort((a,b)=>a[0]-b[0])[0][1];
  if(near!==active){send(active,'pointerup');active=near;send(active,'pointerdown')}});
 ['pointerup','pointercancel','lostpointercapture'].forEach(t=>start.addEventListener(t,e=>{if(active&&e.isTrusted){send(active,'pointerup');active=null}}));
});})();
