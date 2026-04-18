const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');
const restartBtn = document.getElementById('restartBtn');

const WORLD = {
 width: canvas.width,
 height: canvas.height,
 gravity: 1400,
};

const terrainCanvas = document.createElement('canvas');
terrainCanvas.width = WORLD.width;
terrainCanvas.height = WORLD.height;
const terrainCtx = terrainCanvas.getContext('2d');

const worm = {
 x: 290,
 y: 0,
 vx: 0,
 vy: 0,
 radius: 14,
 grounded: false,
 hitTimer: 0,
};

const grenade = {
 x: 620,
 y: -40,
 vx: -10,
 vy: 0,
 radius: 9,
 active: true,
 exploded: false,
};

const explosion = {
 active: false,
 x: 0,
 y: 0,
 radius: 60,
 timer: 0,
 duration: 0.4,
};

function resetTerrain() {
 terrainCtx.clearRect(0, 0, WORLD.width, WORLD.height);

 const groundGradient = terrainCtx.createLinearGradient(0, 250, 0, WORLD.height);
 groundGradient.addColorStop(0, '#6f9050');
 groundGradient.addColorStop(0.45, '#57753f');
 groundGradient.addColorStop(1, '#3f4f2f');

 terrainCtx.fillStyle = groundGradient;
 terrainCtx.beginPath();
 terrainCtx.moveTo(0, WORLD.height);

 for (let x = 0; x <= WORLD.width; x += 8) {
  const y = 335 + Math.sin(x * 0.008) * 44 + Math.cos(x * 0.016) * 15;
  terrainCtx.lineTo(x, y);
 }

 terrainCtx.lineTo(WORLD.width, WORLD.height);
 terrainCtx.closePath();
 terrainCtx.fill();
}

function alphaAt(x, y) {
 if (x < 0 || x >= WORLD.width || y < 0 || y >= WORLD.height) {
  return 0;
 }
 return terrainCtx.getImageData(Math.floor(x), Math.floor(y), 1, 1).data[3];
}

function groundYAtX(x) {
 for (let y = 0; y < WORLD.height; y += 1) {
  if (alphaAt(x, y) > 8) {
   return y;
  }
 }
 return WORLD.height - 1;
}

function spawnGrenade() {
 grenade.x = 620;
 grenade.y = -40;
 grenade.vx = -10;
 grenade.vy = 0;
 grenade.active = true;
 grenade.exploded = false;

 explosion.active = false;
 explosion.timer = 0;

 worm.hitTimer = 0;
}

function resetWorld() {
 resetTerrain();
 worm.x = 590;
 worm.y = groundYAtX(worm.x) - worm.radius;
 worm.vx = 0;
 worm.vy = 0;
 worm.grounded = true;
 spawnGrenade();
}

function resolveWormGround() {
 const footY = worm.y + worm.radius;
 const ground = groundYAtX(worm.x);

 if (footY >= ground) {
  worm.y = ground - worm.radius;
  worm.vy = Math.min(worm.vy, 0);
  worm.grounded = true;
  worm.vx *= 0.85;
 } else {
  worm.grounded = false;
 }

 if (worm.x < worm.radius) {
  worm.x = worm.radius;
  worm.vx = 0;
 }
 if (worm.x > WORLD.width - worm.radius) {
  worm.x = WORLD.width - worm.radius;
  worm.vx = 0;
 }
}

function explode(x, y) {
 explosion.active = true;
 explosion.x = x;
 explosion.y = y;
 explosion.timer = explosion.duration;

 terrainCtx.save();
 terrainCtx.globalCompositeOperation = 'destination-out';
 terrainCtx.beginPath();
 terrainCtx.arc(x, y, explosion.radius, 0, Math.PI * 2);
 terrainCtx.fill();
 terrainCtx.restore();

 const dx = worm.x - x;
 const dy = worm.y - y;
 const dist = Math.hypot(dx, dy) || 1;

 if (dist < explosion.radius * 2.4) {
  const force = (1 - dist / (explosion.radius * 2.4)) * 680;
  worm.vx += (dx / dist) * force;
  worm.vy += (dy / dist) * force - 120;
  worm.hitTimer = 0.45;
 }
}

function update(dt) {
 if (grenade.active) {
  grenade.vy += WORLD.gravity * dt;
  grenade.x += grenade.vx * dt;
  grenade.y += grenade.vy * dt;

  if (grenade.y + grenade.radius >= groundYAtX(grenade.x)) {
   grenade.active = false;
   grenade.exploded = true;
   explode(grenade.x, grenade.y);
  }
 }

 worm.vy += WORLD.gravity * dt;
 worm.x += worm.vx * dt;
 worm.y += worm.vy * dt;

 resolveWormGround();

 if (explosion.active) {
  explosion.timer -= dt;
  if (explosion.timer <= 0) {
   explosion.active = false;
  }
 }

 worm.hitTimer = Math.max(0, worm.hitTimer - dt);
}

function drawBackground() {
 const skyGradient = ctx.createLinearGradient(0, 0, 0, WORLD.height);
 skyGradient.addColorStop(0, '#85cbff');
 skyGradient.addColorStop(1, '#6aa9ff');
 ctx.fillStyle = skyGradient;
 ctx.fillRect(0, 0, WORLD.width, WORLD.height);
}

function drawWorm() {
 const shocked = worm.hitTimer > 0;

 ctx.save();
 ctx.translate(worm.x, worm.y);

 ctx.fillStyle = shocked ? '#ffb8b8' : '#ff8e72';
 ctx.beginPath();
 ctx.ellipse(0, 0, worm.radius * 1.2, worm.radius, 0, 0, Math.PI * 2);
 ctx.fill();

 ctx.fillStyle = '#2f1b11';
 ctx.beginPath();
 ctx.arc(-4, -3, 2.2, 0, Math.PI * 2);
 ctx.arc(6, -3, 2.2, 0, Math.PI * 2);
 ctx.fill();

 ctx.strokeStyle = shocked ? '#ffe8cf' : '#35241a';
 ctx.lineWidth = 2;
 ctx.beginPath();
 ctx.moveTo(-5, 5);
 ctx.lineTo(7, 4);
 ctx.stroke();

 ctx.restore();
}

function drawGrenade() {
 if (!grenade.active) return;

 ctx.save();
 ctx.translate(grenade.x, grenade.y);

 ctx.fillStyle = '#2f3a42';
 ctx.beginPath();
 ctx.arc(0, 0, grenade.radius, 0, Math.PI * 2);
 ctx.fill();

 ctx.strokeStyle = '#87939d';
 ctx.lineWidth = 2;
 ctx.beginPath();
 ctx.moveTo(-3, -8);
 ctx.quadraticCurveTo(3, -14, 8, -8);
 ctx.stroke();

 ctx.restore();
}

function drawExplosion() {
 if (!explosion.active) return;
 const t = explosion.timer / explosion.duration;
 const r = explosion.radius * (1.4 - t * 0.4);

 ctx.save();
 ctx.globalAlpha = Math.max(0, t);
 const blastGradient = ctx.createRadialGradient(
  explosion.x,
  explosion.y,
  0,
  explosion.x,
  explosion.y,
  r,
 );
 blastGradient.addColorStop(0, '#fff6bf');
 blastGradient.addColorStop(0.35, '#ffb24f');
 blastGradient.addColorStop(1, '#ff4c27');

 ctx.fillStyle = blastGradient;
 ctx.beginPath();
 ctx.arc(explosion.x, explosion.y, r, 0, Math.PI * 2);
 ctx.fill();
 ctx.restore();
}

function render() {
 drawBackground();
 ctx.drawImage(terrainCanvas, 0, 0);
 drawExplosion();
 drawWorm();
 drawGrenade();

 ctx.fillStyle = 'rgba(8, 16, 26, 0.58)';
 ctx.fillRect(12, 12, 270, 62);
 ctx.fillStyle = '#dce4ff';
 ctx.font = '16px sans-serif';
 ctx.fillText('Демо: граната + реакция червяка + деформируемая земля', 20, 36);
 ctx.fillText('Нажми R для нового взрыва', 20, 58);
}

let lastTs = performance.now();

function frame(ts) {
 const dt = Math.min((ts - lastTs) / 1000, 0.033);
 lastTs = ts;

 update(dt);
 render();

 requestAnimationFrame(frame);
}

window.addEventListener('keydown', (event) => {
 if (event.key.toLowerCase() === 'r') {
  resetWorld();
 }
});

resetWorld();
requestAnimationFrame(frame);

if (restartBtn) {
 restartBtn.addEventListener('click', () => {
  resetWorld();
 });
}
