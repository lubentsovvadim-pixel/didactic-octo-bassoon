(() => {
"use strict";
const canvas=document.getElementById("game"),ctx=canvas.getContext("2d");
const $=id=>document.getElementById(id);
const WORLD=3200,FOOD_COUNT=620,BOT_COUNT=13;
let W=0,H=0,dpr=1,state="menu",player=null,snakes=[],food=[],camera={x:0,y:0},pointer={x:0,y:0,down:false},last=0,raf=0;
const rand=(a,b)=>a+Math.random()*(b-a),dist=(a,b)=>Math.hypot(a.x-b.x,a.y-b.y),clamp=(v,a,b)=>Math.max(a,Math.min(b,v));
const skins={neon:["#38e8ff","#b56bff"],ocean:["#00c6a7","#1479ff"],sunset:["#ffb347","#ff477e"],toxic:["#b5ff3d","#21c879"]};
function resize(){dpr=Math.min(devicePixelRatio||1,2);W=innerWidth;H=innerHeight;canvas.width=Math.floor(W*dpr);canvas.height=Math.floor(H*dpr);ctx.setTransform(dpr,0,0,dpr,0,0)}
addEventListener("resize",resize);resize();
function makeSnake(name,x,y,isPlayer=false,skin="neon"){return {name,x,y,angle:rand(0,Math.PI*2),speed:2.05,base:2.05,boost:false,segments:[],length:isPlayer?18:rand(18,34),isPlayer,skin,alive:true,think:0,targetAngle:0,score:0}}
function reset(){
 snakes=[];food=[];
 player=makeSnake($("nickname").value.trim()||"Игрок",WORLD/2,WORLD/2,true,$("skin").value);snakes.push(player);
 for(let i=0;i<BOT_COUNT;i++){let b=makeSnake(["Шустрик","Пиксель","Кобра","Бублик","Неон","Тень","Ракета","Улитка","Гремлин","Вжух","Пончик","Зевс","Кусь"][i],rand(200,WORLD-200),rand(200,WORLD-200),false,["neon","ocean","sunset","toxic"][i%4]);snakes.push(b)}
 for(let i=0;i<FOOD_COUNT;i++)food.push({x:rand(40,WORLD-40),y:rand(40,WORLD-40),r:rand(3,6),c:["#65f6ff","#8dff9d","#ffd36b","#c59aff"][Math.floor(rand(0,4))],v:1});
 for(const s of snakes){s.segments=[];for(let i=0;i<s.length;i++)s.segments.push({x:s.x-Math.cos(s.angle)*i*7,y:s.y-Math.sin(s.angle)*i*7})}
 camera.x=player.x;camera.y=player.y;
}
function wrapAngle(a){while(a>Math.PI)a-=Math.PI*2;while(a< -Math.PI)a+=Math.PI*2;return a}
function addFood(x,y,n=1){for(let i=0;i<n;i++)food.push({x:x+rand(-18,18),y:y+rand(-18,18),r:rand(3,6),c:["#65f6ff","#8dff9d","#ffd36b","#c59aff"][Math.floor(rand(0,4))],v:1})}
function turn(s,dt){
 if(s.isPlayer){const wx=pointer.x-W/2+camera.x,wy=pointer.y-H/2+camera.y;s.targetAngle=Math.atan2(wy-s.y,wx-s.x)}
 else{
  s.think-=dt;if(s.think<=0){s.think=rand(.3,1.3);let nearest=null,nd=1e9;for(const f of food){let d=(f.x-s.x)**2+(f.y-s.y)**2;if(d<nd){nd=d;nearest=f}}if(nearest&&Math.random()<.78)s.targetAngle=Math.atan2(nearest.y-s.y,nearest.x-s.x);else s.targetAngle+=rand(-1.6,1.6);
   // steer away from arena edge
   if(s.x<220)s.targetAngle=0;if(s.x>WORLD-220)s.targetAngle=Math.PI;if(s.y<220)s.targetAngle=Math.PI/2;if(s.y>WORLD-220)s.targetAngle=-Math.PI/2;
  }
 }
 const diff=wrapAngle(s.targetAngle-s.angle);s.angle+=clamp(diff,-2.8*dt,2.8*dt);
}
function move(s,dt){
 s.boost=s.isPlayer?pointer.down:(Math.random()<.008);
 s.speed=s.base*(s.boost&&s.length>12?1.65:1);
 if(s.boost&&s.length>12&&Math.random()<.22){s.length-=.035; if(s.segments.length>8)s.segments.pop()}
 s.x+=Math.cos(s.angle)*s.speed*60*dt;s.y+=Math.sin(s.angle)*s.speed*60*dt;
 s.segments.unshift({x:s.x,y:s.y});
 const wanted=Math.max(12,Math.floor(s.length));while(s.segments.length>wanted)s.segments.pop();
}
function update(dt){
 for(const s of snakes){if(!s.alive)continue;turn(s,dt);move(s,dt)}
 // food pickup
 for(const s of snakes){if(!s.alive)continue;for(let i=food.length-1;i>=0;i--){if(Math.hypot(food[i].x-s.x,food[i].y-s.y)<15){food.splice(i,1);s.length+=.65;s.score+=1}}}
 while(food.length<FOOD_COUNT)addFood(rand(30,WORLD-30),rand(30,WORLD-30));
 // collisions: head into another snake's body
 for(const s of snakes){if(!s.alive)continue;
  if(s.x<12||s.y<12||s.x>WORLD-12||s.y>WORLD-12){kill(s);continue}
  for(const other of snakes){if(!other.alive)continue;for(let i=other===s?12:0;i<other.segments.length;i+=3){if(Math.hypot(s.x-other.segments[i].x,s.y-other.segments[i].y)<10){kill(s);break}}if(!s.alive)break}
 }
 snakes=snakes.filter(s=>s.alive||s.isPlayer);
 camera.x+=(player.x-camera.x)*Math.min(1,dt*5);camera.y+=(player.y-camera.y)*Math.min(1,dt*5);
 $("length").textContent=Math.floor(player.length);const sorted=[...snakes].sort((a,b)=>b.length-a.length);$("rank").textContent=sorted.indexOf(player)+1;
 $("leaders").innerHTML=sorted.slice(0,5).map(s=>`<li>${escapeHtml(s.name)} · ${Math.floor(s.length)}</li>`).join("");
}
function escapeHtml(t){return t.replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]))}
function kill(s){if(!s.alive)return;s.alive=false;for(let i=0;i<s.segments.length;i+=3)addFood(s.segments[i].x,s.segments[i].y,1);if(s.isPlayer){$("finalLength").textContent=Math.floor(s.length);state="over";$("hud").classList.add("hidden");$("gameover").classList.remove("hidden")}}
function draw(){
 ctx.clearRect(0,0,W,H);const ox=W/2-camera.x,oy=H/2-camera.y;
 ctx.fillStyle="#091827";ctx.fillRect(0,0,W,H);
 // subtle arena grid
 ctx.save();ctx.translate(ox,oy);ctx.strokeStyle="rgba(104,170,205,.075)";ctx.lineWidth=1;
 const step=80;for(let x=0;x<=WORLD;x+=step){ctx.beginPath();ctx.moveTo(x,0);ctx.lineTo(x,WORLD);ctx.stroke()}for(let y=0;y<=WORLD;y+=step){ctx.beginPath();ctx.moveTo(0,y);ctx.lineTo(WORLD,y);ctx.stroke()}
 ctx.strokeStyle="rgba(89,219,255,.28)";ctx.lineWidth=5;ctx.strokeRect(0,0,WORLD,WORLD);
 // food glow
 for(const f of food){ctx.shadowBlur=12;ctx.shadowColor=f.c;ctx.fillStyle=f.c;ctx.beginPath();ctx.arc(f.x,f.y,f.r,0,Math.PI*2);ctx.fill()}ctx.shadowBlur=0;
 for(const s of snakes)if(s.alive)drawSnake(s);
 ctx.restore();
}
function drawSnake(s){
 const colors=skins[s.skin]||skins.neon;
 for(let i=s.segments.length-1;i>=0;i--){const p=s.segments[i],t=i/Math.max(1,s.segments.length-1),r=9*(1-t*.23);ctx.fillStyle=i%2===0?colors[0]:colors[1];ctx.shadowBlur=s.isPlayer?13:7;ctx.shadowColor=colors[0];ctx.beginPath();ctx.arc(p.x,p.y,r,0,Math.PI*2);ctx.fill()}
 ctx.shadowBlur=0;const h=s.segments[0]||s;ctx.fillStyle="#f5fbff";ctx.beginPath();ctx.arc(h.x,h.y,3.2,0,Math.PI*2);ctx.arc(h.x+Math.cos(s.angle)*5,h.y+Math.sin(s.angle)*5,3.2,0,Math.PI*2);ctx.fill();
 ctx.fillStyle="#06111c";ctx.beginPath();ctx.arc(h.x+Math.cos(s.angle)*6,h.y+Math.sin(s.angle)*6,1.5,0,Math.PI*2);ctx.fill();
}
function frame(t){if(state!=="playing")return;const dt=Math.min(.035,(t-last)/1000||.016);last=t;update(dt);draw();raf=requestAnimationFrame(frame)}
function start(){cancelAnimationFrame(raf);reset();state="playing";$("menu").classList.add("hidden");$("pause").classList.add("hidden");$("gameover").classList.add("hidden");$("hud").classList.remove("hidden");$("touchBoost").classList.remove("hidden");last=performance.now();raf=requestAnimationFrame(frame)}
function pause(){if(state!=="playing")return;state="paused";cancelAnimationFrame(raf);$("pause").classList.remove("hidden");$("touchBoost").classList.add("hidden")}
function resume(){if(state!=="paused")return;state="playing";$("pause").classList.add("hidden");$("touchBoost").classList.remove("hidden");last=performance.now();raf=requestAnimationFrame(frame)}
$("playBtn").onclick=start;$("againBtn").onclick=start;$("pauseBtn").onclick=pause;$("resumeBtn").onclick=resume;
$("quitBtn").onclick=$("menuBtn").onclick=()=>{state="menu";$("hud").classList.add("hidden");$("pause").classList.add("hidden");$("gameover").classList.add("hidden");$("touchBoost").classList.add("hidden");$("menu").classList.remove("hidden");draw()};
function setPointer(e){const r=canvas.getBoundingClientRect();pointer.x=e.clientX-r.left;pointer.y=e.clientY-r.top}
canvas.addEventListener("pointermove",e=>{setPointer(e)});canvas.addEventListener("pointerdown",e=>{setPointer(e);canvas.setPointerCapture?.(e.pointerId)});canvas.addEventListener("pointerup",()=>{});canvas.addEventListener("contextmenu",e=>e.preventDefault());
$("touchBoost").addEventListener("pointerdown",e=>{e.preventDefault();pointer.down=true;$("touchBoost").setPointerCapture(e.pointerId)});$("touchBoost").addEventListener("pointerup",()=>pointer.down=false);$("touchBoost").addEventListener("pointercancel",()=>pointer.down=false);
addEventListener("keydown",e=>{if(e.code==="Space"){e.preventDefault();pointer.down=true}if(e.code==="Escape"){if(state==="playing")pause();else if(state==="paused")resume()}});addEventListener("keyup",e=>{if(e.code==="Space")pointer.down=false});
draw();
})();