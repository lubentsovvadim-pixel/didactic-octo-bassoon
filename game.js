(() => {
"use strict";
const canvas=document.getElementById("game"),ctx=canvas.getContext("2d",{alpha:false});
const $=id=>document.getElementById(id);
const WORLD=3600,FOOD_TARGET=520,BOTS=14,STEP=5.5;
let w=0,h=0,dpr=1,state="menu",player=null,snakes=[],food=[],camera={x:1800,y:1800},last=0,raf=0;
const input={x:0,y:0,active:false,boost:false,mouseX:0,mouseY:0};
const palettes={
 aurora:["#39eaff","#8d78ff","#f4a8ff"],
 plasma:["#c56cff","#5c72ff","#ff79cf"],
 ember:["#ffb34e","#ff5e78","#ffe58a"],
 mint:["#56ffd0","#28a9b9","#b8ff8d"]
};
const rand=(a,b)=>a+Math.random()*(b-a),clamp=(v,a,b)=>Math.max(a,Math.min(b,v));
const hypot=Math.hypot;
function resize(){dpr=Math.min(devicePixelRatio||1,2);w=innerWidth;h=innerHeight;canvas.width=Math.round(w*dpr);canvas.height=Math.round(h*dpr);ctx.setTransform(dpr,0,0,dpr,0,0)}
addEventListener("resize",resize);resize();
function angleDiff(a,b){let d=(b-a+Math.PI)%(Math.PI*2);if(d<0)d+=Math.PI*2;return d-Math.PI}
function wrap(v){return (v+Math.PI*2)%(Math.PI*2)}
function makeSnake(name,x,y,isPlayer=false,skin="aurora"){
 const a=rand(0,Math.PI*2),len=isPlayer?24:rand(22,39),s={name,x,y,angle:a,target:a,isPlayer,skin,len,score:0,alive:true,boost:false,speed: isPlayer?145:rand(112,132),trail:[],aiTimer:0,aiTarget:null,personality:rand(0,1),phase:rand(0,Math.PI*2)};
 for(let i=0;i<len*STEP;i+=STEP)s.trail.push({x:x-Math.cos(a)*i,y:y-Math.sin(a)*i});
 return s;
}
function reset(){
 snakes=[];food=[];
 player=makeSnake(($("nickname").value.trim()||"Игрок").slice(0,16),WORLD/2,WORLD/2,true,$("skin").value);snakes.push(player);
 const names=["Пиксель","Кусь","Гремлин","Кобра","Улитка","Неон","Ракета","Тень","Пончик","Зевс","Искра","Бублик","Шторм","Вжух"];
 for(let i=0;i<BOTS;i++)snakes.push(makeSnake(names[i],rand(250,WORLD-250),rand(250,WORLD-250),false,["aurora","plasma","ember","mint"][i%4]));
 for(let i=0;i<FOOD_TARGET;i++)spawnFood(rand(45,WORLD-45),rand(45,WORLD-45));
 camera.x=player.x;camera.y=player.y;
}
function spawnFood(x,y,n=1){for(let i=0;i<n;i++)food.push({x:x+rand(-9,9),y:y+rand(-9,9),r:rand(3.2,5.5),color:["#69efff","#8dffad","#ffd078","#d19aff","#ff8acb"][Math.floor(rand(0,5))],pulse:rand(0,6)})}
function steer(s,dt){
 if(s.isPlayer){
  if(input.active){s.target=Math.atan2(input.y,input.x)}
  else if(!("ontouchstart" in window)){const dx=input.mouseX-w/2,dy=input.mouseY-h/2;if(hypot(dx,dy)>8)s.target=Math.atan2(dy,dx)}
 }else{
  s.aiTimer-=dt;
  if(s.aiTimer<=0){
   s.aiTimer=rand(.18,.48);
   let best=null,bd=Infinity;
   for(const f of food){const d=(f.x-s.x)**2+(f.y-s.y)**2;if(d<bd){bd=d;best=f}}
   let desired=best?Math.atan2(best.y-s.y,best.x-s.x):s.angle+rand(-1,1);
   // Anticipate bodies and turn away before contact.
   for(const other of snakes){if(!other.alive||other===s)continue;for(let i=0;i<other.trail.length;i+=Math.max(3,Math.floor(other.trail.length/18))){const p=other.trail[i],dx=p.x-s.x,dy=p.y-s.y,d=hypot(dx,dy);if(d<95&&d>0){const away=Math.atan2(-dy,-dx);desired=wrap(desired+angleDiff(desired,away)*(1-d/95)*.9)}}}
   const edge=170;if(s.x<edge)desired=0;if(s.x>WORLD-edge)desired=Math.PI;if(s.y<edge)desired=Math.PI/2;if(s.y>WORLD-edge)desired=-Math.PI/2;
   s.target=desired;
  }
 }
 const maxTurn=(s.isPlayer?3.4:2.1)*dt;
 s.angle=wrap(s.angle+clamp(angleDiff(s.angle,s.target),-maxTurn,maxTurn));
}
function move(s,dt){
 s.boost=s.isPlayer?input.boost:(s.len>28&&Math.random()<.018);
 const speed=s.speed*(s.boost&&s.len>12?1.55:1);
 if(s.boost&&s.len>12&&Math.random()<dt*7){s.len=Math.max(12,s.len-.16);if(s.trail.length>30)s.trail.splice(-3,3)}
 const nx=s.x+Math.cos(s.angle)*speed*dt,ny=s.y+Math.sin(s.angle)*speed*dt;
 s.x=nx;s.y=ny;
 // Keep trail samples at a fixed world-space distance. This prevents
 // the snake from changing apparent length with device frame rate.
 let gap=hypot(s.x-s.trail[0].x,s.y-s.trail[0].y);
 while(gap>=STEP){
  const t=STEP/gap,px=s.trail[0].x+(s.x-s.trail[0].x)*t,py=s.trail[0].y+(s.y-s.trail[0].y)*t;
  s.trail.unshift({x:px,y:py});
  gap=hypot(s.x-s.trail[0].x,s.y-s.trail[0].y);
 }
 const maxPoints=Math.max(24,Math.floor(s.len*STEP/STEP)+2);if(s.trail.length>maxPoints)s.trail.length=maxPoints;
}
function kill(s){if(!s.alive)return;s.alive=false;for(let i=0;i<s.trail.length;i+=5){const p=s.trail[i];spawnFood(p.x,p.y,1)}if(s.isPlayer){$("finalLength").textContent=Math.floor(s.len);state="over";$("hud").classList.add("hidden");$("gameover").classList.remove("hidden")}}
function update(dt){
 for(const s of snakes){if(!s.alive)continue;steer(s,dt);move(s,dt)}
 for(const s of snakes){if(!s.alive)continue;for(let i=food.length-1;i>=0;i--){const f=food[i];if(hypot(f.x-s.x,f.y-s.y)<15){food.splice(i,1);s.len+=.75;s.score++}}}
 while(food.length<FOOD_TARGET)spawnFood(rand(30,WORLD-30),rand(30,WORLD-30));
 // Arena boundary and body collision checks at spatially sampled trail points.
 for(const s of snakes){if(!s.alive)continue;if(s.x<18||s.y<18||s.x>WORLD-18||s.y>WORLD-18){kill(s);continue}
  for(const other of snakes){if(!other.alive)continue;const start=other===s?Math.floor(85/STEP):0;for(let i=start;i<other.trail.length;i+=4){const p=other.trail[i];if(hypot(s.x-p.x,s.y-p.y)<11){kill(s);break}}if(!s.alive)break}
 }
 snakes=snakes.filter(s=>s.alive||s.isPlayer);
 camera.x+=(player.x-camera.x)*(1-Math.exp(-dt*5.2));camera.y+=(player.y-camera.y)*(1-Math.exp(-dt*5.2));
 const sorted=[...snakes].sort((a,b)=>b.len-a.len);$("length").textContent=Math.floor(player.len);$("rank").textContent=sorted.indexOf(player)+1;
 $("leaders").innerHTML=sorted.slice(0,5).map(s=>`<li>${esc(s.name)} · ${Math.floor(s.len)}</li>`).join("");
}
function esc(v){return v.replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]))}
function visible(x,y,margin=80){return x>camera.x-w/2-margin&&x<camera.x+w/2+margin&&y>camera.y-h/2-margin&&y<camera.y+h/2+margin}
function drawBackground(ox,oy){
 ctx.fillStyle="#061321";ctx.fillRect(0,0,w,h);
 const grad=ctx.createRadialGradient(w*.5,h*.48,20,w*.5,h*.5,Math.max(w,h)*.8);grad.addColorStop(0,"#102d43");grad.addColorStop(.58,"#091c2e");grad.addColorStop(1,"#040b16");ctx.fillStyle=grad;ctx.fillRect(0,0,w,h);
 ctx.save();ctx.translate(ox,oy);
 const grid=100;ctx.lineWidth=1;ctx.strokeStyle="rgba(105,185,220,.065)";
 const x0=Math.floor((camera.x-w/2)/grid)*grid,y0=Math.floor((camera.y-h/2)/grid)*grid;
 for(let x=x0;x<camera.x+w/2+grid;x+=grid){ctx.beginPath();ctx.moveTo(x, camera.y-h/2-100);ctx.lineTo(x,camera.y+h/2+100);ctx.stroke()}
 for(let y=y0;y<camera.y+h/2+grid;y+=grid){ctx.beginPath();ctx.moveTo(camera.x-w/2-100,y);ctx.lineTo(camera.x+w/2+100,y);ctx.stroke()}
 ctx.strokeStyle="rgba(77,222,255,.35)";ctx.lineWidth=6;ctx.strokeRect(0,0,WORLD,WORLD);
 ctx.restore();
}
function drawFood(ox,oy,t){
 for(const f of food){if(!visible(f.x,f.y,15))continue;const x=f.x+ox,y=f.y+oy,r=f.r*(1+.12*Math.sin(t*.002+f.pulse));ctx.save();ctx.shadowBlur=15;ctx.shadowColor=f.color;ctx.fillStyle=f.color;ctx.beginPath();ctx.arc(x,y,r,0,Math.PI*2);ctx.fill();ctx.restore();ctx.fillStyle="#ffffff99";ctx.beginPath();ctx.arc(x-r*.28,y-r*.3,r*.25,0,Math.PI*2);ctx.fill()}
}
function smoothPath(points,ox,oy){ctx.beginPath();ctx.moveTo(points[0].x+ox,points[0].y+oy);for(let i=1;i<points.length-1;i++){const mx=(points[i].x+points[i+1].x)/2,my=(points[i].y+points[i+1].y)/2;ctx.quadraticCurveTo(points[i].x+ox,points[i].y+oy,mx+ox,my+oy)}if(points.length>1){const p=points[points.length-1];ctx.lineTo(p.x+ox,p.y+oy)}}
function drawSnake(s,ox,oy,t){
 const pts=s.trail;if(pts.length<2)return;const pal=palettes[s.skin]||palettes.aurora;const width=clamp(10+Math.sqrt(s.len)*1.25,12,22);
 ctx.save();smoothPath(pts,ox,oy);ctx.lineCap="round";ctx.lineJoin="round";
 ctx.strokeStyle="#020711";ctx.lineWidth=width+7;ctx.shadowColor=pal[0];ctx.shadowBlur= s.isPlayer?24:13;ctx.stroke();
 const g=ctx.createLinearGradient(pts[0].x+ox-width,pts[0].y+oy,pts[0].x+ox+width,pts[0].y+oy);g.addColorStop(0,pal[1]);g.addColorStop(.48,pal[0]);g.addColorStop(1,pal[2]);
 ctx.shadowBlur=s.isPlayer?16:9;ctx.strokeStyle=g;ctx.lineWidth=width;ctx.stroke();
 ctx.shadowBlur=0;smoothPath(pts,ox,oy);ctx.strokeStyle="rgba(255,255,255,.35)";ctx.lineWidth=Math.max(2,width*.16);ctx.stroke();
 const hx=s.x+ox,hy=s.y+oy,headR=width*.62;
 ctx.shadowColor=pal[0];ctx.shadowBlur=18;const hg=ctx.createRadialGradient(hx-headR*.3,hy-headR*.4,1,hx,hy,headR*1.3);hg.addColorStop(0,"#ffffff");hg.addColorStop(.22,pal[0]);hg.addColorStop(1,pal[1]);ctx.fillStyle=hg;ctx.beginPath();ctx.arc(hx,hy,headR,0,Math.PI*2);ctx.fill();ctx.shadowBlur=0;
 const perp=s.angle+Math.PI/2,forward=s.angle;
 for(const side of [-1,1]){const ex=hx+Math.cos(forward)*headR*.3+Math.cos(perp)*side*headR*.48,ey=hy+Math.sin(forward)*headR*.3+Math.sin(perp)*side*headR*.48;ctx.fillStyle="#f8ffff";ctx.beginPath();ctx.arc(ex,ey,headR*.29,0,Math.PI*2);ctx.fill();ctx.fillStyle="#06111c";ctx.beginPath();ctx.arc(ex+Math.cos(forward)*2.1,ey+Math.sin(forward)*2.1,headR*.13,0,Math.PI*2);ctx.fill()}
 ctx.restore();
}
function draw(t){const ox=w/2-camera.x,oy=h/2-camera.y;drawBackground(ox,oy);drawFood(ox,oy,t);for(const s of snakes)if(s.alive)drawSnake(s,ox,oy,t)}
function frame(t){if(state!=="playing")return;const dt=Math.min(.032,Math.max(.001,(t-last)/1000));last=t;update(dt);draw(t);raf=requestAnimationFrame(frame)}
function start(){cancelAnimationFrame(raf);input.boost=false;reset();state="playing";$("menu").classList.add("hidden");$("pause").classList.add("hidden");$("gameover").classList.add("hidden");$("hud").classList.remove("hidden");last=performance.now();raf=requestAnimationFrame(frame)}
function pause(){if(state!=="playing")return;state="paused";cancelAnimationFrame(raf);$("pause").classList.remove("hidden")}
function resume(){if(state!=="paused")return;state="playing";$("pause").classList.add("hidden");last=performance.now();raf=requestAnimationFrame(frame)}
$("playBtn").onclick=start;$("againBtn").onclick=start;$("pauseBtn").onclick=pause;$("resumeBtn").onclick=resume;
$("quitBtn").onclick=$("menuBtn").onclick=()=>{state="menu";cancelAnimationFrame(raf);$("hud").classList.add("hidden");$("pause").classList.add("hidden");$("gameover").classList.add("hidden");$("menu").classList.remove("hidden");draw(performance.now())};
function setJoy(e){const r=$("joystick").getBoundingClientRect(),cx=r.left+r.width/2,cy=r.top+r.height/2,dx=e.clientX-cx,dy=e.clientY-cy,m=hypot(dx,dy),max=39;const kx=dx/m*Math.min(max,m),ky=dy/m*Math.min(max,m);$("joyKnob").style.transform=`translate(${m?kx:0}px,${m?ky:0}px)`;if(m>5){input.x=dx;input.y=dy;input.active=true}}
const joy=$("joystick");joy.addEventListener("pointerdown",e=>{e.preventDefault();joy.setPointerCapture(e.pointerId);setJoy(e)});joy.addEventListener("pointermove",e=>{if(e.buttons||e.pressure)setJoy(e)});function releaseJoy(){input.active=false;$("joyKnob").style.transform="translate(0,0)"}joy.addEventListener("pointerup",releaseJoy);joy.addEventListener("pointercancel",releaseJoy);
const boost=$("boostBtn");boost.addEventListener("pointerdown",e=>{e.preventDefault();boost.setPointerCapture(e.pointerId);input.boost=true});boost.addEventListener("pointerup",()=>input.boost=false);boost.addEventListener("pointercancel",()=>input.boost=false);
canvas.addEventListener("pointermove",e=>{input.mouseX=e.clientX;input.mouseY=e.clientY});
addEventListener("keydown",e=>{if(e.code==="Space"){e.preventDefault();input.boost=true}if(e.code==="Escape"){if(state==="playing")pause();else if(state==="paused")resume()}});
addEventListener("keyup",e=>{if(e.code==="Space")input.boost=false});
addEventListener("blur",()=>{input.boost=false;releaseJoy()});
draw(performance.now());
})();