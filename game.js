(() => {
  "use strict";

  const canvas = document.getElementById("game");
  const ctx = canvas.getContext("2d");
  const overlay = document.getElementById("overlay");
  const overlayEyebrow = document.getElementById("overlayEyebrow");
  const overlayTitle = document.getElementById("overlayTitle");
  const overlayText = document.getElementById("overlayText");
  const overlayBtn = document.getElementById("overlayBtn");
  const levelLabel = document.getElementById("levelLabel");
  const statusLabel = document.getElementById("statusLabel");
  const deathsLabel = document.getElementById("deathsLabel");

  const W = canvas.width, H = canvas.height;
  const FLOOR_Y = 465;
  let keys = Object.create(null);
  let deaths = 0, levelIndex = 0, state = "playing", soundOn = true;
  let audioCtx = null, frame = 0, cameraShake = 0;

  const levels = [
    {
      name: "01", hint: "Reach the green door",
      start: [70, FLOOR_Y - 42], door: [875, FLOOR_Y - 76],
      platforms: [{x:0,y:FLOOR_Y,w:960,h:75}],
      spikes: [{x:270,y:FLOOR_Y-28,w:48,h:28},{x:490,y:FLOOR_Y-28,w:48,h:28},{x:700,y:FLOOR_Y-28,w:48,h:28}],
      hidden: [{x:390,y:FLOOR_Y-28,w:48,h:28,triggerX:320,triggerW:125}],
      movers: []
    },
    {
      name: "02", hint: "The floor is not your friend",
      start: [65, FLOOR_Y - 42], door: [875, FLOOR_Y - 76],
      platforms: [{x:0,y:FLOOR_Y,w:960,h:75}],
      spikes: [{x:220,y:FLOOR_Y-28,w:48,h:28},{x:610,y:FLOOR_Y-28,w:48,h:28}],
      hidden: [{x:390,y:FLOOR_Y-28,w:55,h:28,triggerX:320,triggerW:145},{x:760,y:FLOOR_Y-28,w:45,h:28,triggerX:690,triggerW:125}],
      movers: [{x:500,y:330,r:18,axis:"x",range:75,speed:1.8,origin:500}]
    },
    {
      name: "03", hint: "A little patience goes a long way",
      start: [65, FLOOR_Y - 42], door: [875, 245],
      platforms: [{x:0,y:FLOOR_Y,w:300,h:75},{x:390,y:385,w:190,h:22},{x:680,y:310,w:280,h:22}],
      spikes: [{x:180,y:FLOOR_Y-28,w:48,h:28},{x:440,y:357,w:48,h:28}],
      hidden: [{x:300,y:FLOOR_Y-28,w:50,h:28,triggerX:240,triggerW:140}],
      movers: [{x:610,y:270,r:17,axis:"y",range:65,speed:2,origin:270}]
    }
  ];

  let player, current, particles = [], trapTimers = [];

  function beep(freq=220, duration=.08, type="square") {
    if (!soundOn) return;
    try {
      audioCtx ||= new (window.AudioContext || window.webkitAudioContext)();
      const osc = audioCtx.createOscillator(), gain = audioCtx.createGain();
      osc.type = type; osc.frequency.value = freq;
      gain.gain.setValueAtTime(.045, audioCtx.currentTime);
      gain.gain.exponentialRampToValueAtTime(.001, audioCtx.currentTime + duration);
      osc.connect(gain); gain.connect(audioCtx.destination);
      osc.start(); osc.stop(audioCtx.currentTime + duration);
    } catch (_) {}
  }

  function loadLevel(index) {
    levelIndex = index;
    current = structuredClone(levels[levelIndex]);
    player = {x:current.start[0], y:current.start[1], w:30, h:42, vx:0, vy:0, grounded:false, facing:1, invuln:0};
    particles = [];
    trapTimers = current.hidden.map(() => 0);
    state = "playing";
    overlay.classList.add("hidden");
    levelLabel.textContent = `LEVEL ${current.name}`;
    statusLabel.textContent = current.hint;
    deathsLabel.textContent = `Deaths: ${deaths}`;
  }

  function rects(a,b) {
    return a.x < b.x+b.w && a.x+a.w > b.x && a.y < b.y+b.h && a.y+a.h > b.y;
  }

  function die(message="A trap got you.") {
    if (state !== "playing") return;
    state = "dead"; deaths++; deathsLabel.textContent = `Deaths: ${deaths}`;
    cameraShake = 9; beep(110,.22,"sawtooth");
    overlayEyebrow.textContent = "TRY AGAIN";
    overlayTitle.textContent = "Ouch!";
    overlayText.textContent = message;
    overlayBtn.textContent = "Retry level";
    overlay.classList.remove("hidden");
  }

  function win() {
    if (state !== "playing") return;
    state = "won"; beep(660,.12,"triangle"); setTimeout(()=>beep(880,.16,"triangle"),100);
    overlayEyebrow.textContent = "NICE WORK";
    overlayTitle.textContent = levelIndex === levels.length-1 ? "You escaped!" : "Level clear!";
    overlayText.textContent = levelIndex === levels.length-1 ? `All stages complete. Total deaths: ${deaths}.` : "The next trap room is waiting.";
    overlayBtn.textContent = levelIndex === levels.length-1 ? "Play again" : "Next level →";
    overlay.classList.remove("hidden");
  }

  function update() {
    frame++;
    if (state !== "playing") return;
    const left = keys.ArrowLeft || keys.KeyA;
    const right = keys.ArrowRight || keys.KeyD;
    const jump = keys.Space || keys.ArrowUp || keys.KeyW;
    const speed = 4.5;
    player.vx = (right ? speed : 0) - (left ? speed : 0);
    if (player.vx) player.facing = Math.sign(player.vx);
    player.x += player.vx;
    player.x = Math.max(0, Math.min(W-player.w, player.x));

    if (jump && player.grounded && !player.jumpHeld) {
      player.vy = -12.8; player.grounded = false; beep(340,.07,"triangle");
    }
    player.jumpHeld = !!jump;
    player.vy = Math.min(player.vy + .62, 14);
    const oldY = player.y;
    player.y += player.vy;
    player.grounded = false;

    for (const p of current.platforms) {
      if (player.vy >= 0 && oldY + player.h <= p.y + 4 &&
          player.y + player.h >= p.y && player.x + player.w > p.x && player.x < p.x+p.w) {
        player.y = p.y-player.h; player.vy = 0; player.grounded = true;
      }
    }

    current.hidden.forEach((h,i) => {
      if (player.x+player.w > h.triggerX && player.x < h.triggerX+h.triggerW) trapTimers[i] = Math.min(1,trapTimers[i]+.08);
      const active = trapTimers[i] > .2;
      if (active && rects(player,{x:h.x,y:h.y-h.h,w:h.w,h:h.h})) die("Surprise! Watch for hidden spikes.");
    });

    for (const s of current.spikes) if (rects(player,{x:s.x+5,y:s.y+7,w:s.w-10,h:s.h-7})) die();
    current.movers.forEach(m => {
      const offset = Math.sin(frame*m.speed/45)*m.range;
      const mx = m.axis==="x" ? m.origin+offset : m.x;
      const my = m.axis==="y" ? m.origin+offset : m.y;
      if (Math.hypot(player.x+player.w/2-mx, player.y+player.h/2-my) < m.r+15) die("The moving hazard caught you.");
    });

    const d = {x:current.door[0],y:current.door[1],w:42,h:76};
    if (rects(player,d)) win();
    if (player.y > H+60) die("You fell into the void.");
  }

  function drawBackground() {
    ctx.fillStyle = "#ededeb"; ctx.fillRect(0,0,W,H);
    ctx.strokeStyle = "rgba(30,35,45,.055)"; ctx.lineWidth=1;
    for(let x=0;x<W;x+=40){ctx.beginPath();ctx.moveTo(x,0);ctx.lineTo(x,H);ctx.stroke();}
    for(let y=0;y<H;y+=40){ctx.beginPath();ctx.moveTo(0,y);ctx.lineTo(W,y);ctx.stroke();}
    ctx.fillStyle="rgba(25,28,36,.06)";
    ctx.font="bold 92px Space Grotesk, sans-serif";ctx.fillText("TRAPBOUND",28,112);
  }

  function drawSpike(s, reveal=1) {
    ctx.save(); ctx.translate(s.x,s.y);
    ctx.fillStyle="#e83e4d";
    const count=Math.max(1,Math.floor(s.w/18));
    for(let i=0;i<count;i++){
      const sw=s.w/count, h=s.h*reveal;
      ctx.beginPath();ctx.moveTo(i*sw,s.h);ctx.lineTo(i*sw+sw/2,s.h-h);ctx.lineTo((i+1)*sw,s.h);ctx.closePath();ctx.fill();
    }
    ctx.restore();
  }

  function draw() {
    ctx.save();
    if(cameraShake>0){ctx.translate((Math.random()-.5)*cameraShake,(Math.random()-.5)*cameraShake);cameraShake*=.82;}
    drawBackground();
    // platforms
    for(const p of current.platforms){
      ctx.fillStyle="#30333d";ctx.fillRect(p.x,p.y,p.w,p.h);
      ctx.fillStyle="#555a68";ctx.fillRect(p.x,p.y,p.w,5);
    }
    // fixed spikes
    current.spikes.forEach(s=>drawSpike(s));
    // triggered spikes
    current.hidden.forEach((h,i)=>drawSpike(h,trapTimers[i]>.2?Math.min(1,(trapTimers[i]-.2)*3):0));
    // moving saws
    current.movers.forEach(m=>{
      const off=Math.sin(frame*m.speed/45)*m.range;
      const x=m.axis==="x"?m.origin+off:m.x, y=m.axis==="y"?m.origin+off:m.y;
      ctx.save();ctx.translate(x,y);ctx.rotate(frame*.08);
      ctx.fillStyle="#555b69";ctx.strokeStyle="#252936";ctx.lineWidth=3;
      ctx.beginPath();
      for(let i=0;i<24;i++){const a=i*Math.PI/12,r=i%2?m.r*.78:m.r*1.15;ctx.lineTo(Math.cos(a)*r,Math.sin(a)*r);}
      ctx.closePath();ctx.fill();ctx.stroke();
      ctx.fillStyle="#d9dce4";ctx.beginPath();ctx.arc(0,0,6,0,Math.PI*2);ctx.fill();
      ctx.restore();
    });
    // exit
    const [dx,dy]=current.door;
    ctx.fillStyle="#8edb53";ctx.fillRect(dx,dy,42,76);
    ctx.fillStyle="#d9ffb8";ctx.fillRect(dx+7,dy+8,28,68);
    ctx.fillStyle="#34452c";ctx.beginPath();ctx.arc(dx+29,dy+42,3,0,Math.PI*2);ctx.fill();
    // player shadow and body
    ctx.fillStyle="rgba(0,0,0,.16)";ctx.beginPath();ctx.ellipse(player.x+15,Math.min(FLOOR_Y,player.y+player.h+5),14,4,0,0,Math.PI*2);ctx.fill();
    ctx.fillStyle="#4169e8";ctx.fillRect(player.x,player.y,player.w,player.h);
    ctx.fillStyle="#6f8dff";ctx.fillRect(player.x+4,player.y+4,player.w-8,8);
    ctx.fillStyle="#fff";
    const eyeX=player.facing>0?player.x+20:player.x+7;
    ctx.fillRect(eyeX,player.y+16,5,6);
    ctx.fillStyle="#17213d";ctx.fillRect(eyeX+2,player.y+18,2,3);
    ctx.restore();
  }

  function loop(){update();draw();requestAnimationFrame(loop);}
  window.addEventListener("keydown",e=>{
    if(["Space","ArrowUp","ArrowDown","ArrowLeft","ArrowRight"].includes(e.code))e.preventDefault();
    keys[e.code]=true;
  });
  window.addEventListener("keyup",e=>{keys[e.code]=false;});
  window.addEventListener("blur",()=>{keys=Object.create(null);});
  document.getElementById("restartBtn").addEventListener("click",()=>loadLevel(levelIndex));
  document.getElementById("soundBtn").addEventListener("click",e=>{
    soundOn=!soundOn;e.currentTarget.textContent=`Sound: ${soundOn?"On":"Off"}`;
    e.currentTarget.setAttribute("aria-pressed",String(soundOn));
  });
  overlayBtn.addEventListener("click",()=>{
    if(state==="won" && levelIndex<levels.length-1)loadLevel(levelIndex+1);
    else if(state==="won") {deaths=0;loadLevel(0);}
    else loadLevel(levelIndex);
  });

  // Basic touch controls: hold left/right halves, tap upper area to jump.
  let touchDirection = null;
  canvas.addEventListener("pointerdown",e=>{
    const r=canvas.getBoundingClientRect(), x=(e.clientX-r.left)/r.width*W, y=(e.clientY-r.top)/r.height*H;
    if(y<H*.72){keys.Space=true;return;}
    touchDirection=x<W/2?"ArrowLeft":"ArrowRight";keys[touchDirection]=true;
  });
  canvas.addEventListener("pointerup",()=>{keys.Space=false;if(touchDirection)keys[touchDirection]=false;touchDirection=null;});
  canvas.addEventListener("pointercancel",()=>{keys.Space=false;keys.ArrowLeft=false;keys.ArrowRight=false;touchDirection=null;});

  loadLevel(0);
  loop();
})();
