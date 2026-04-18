import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';

const viewport = document.getElementById('game');
const restartBtn = document.getElementById('restartBtn');

const WORLD = {
 width: 960,
 height: 540,
 halfWidth: 480,
 bottom: -260,
 gravity: 1150,
 depth: 96,
 terrainStep: 8,
};

const scene = new THREE.Scene();
scene.background = new THREE.Color(0x78bee8);
scene.fog = new THREE.Fog(0x78bee8, 860, 1500);

const camera = new THREE.PerspectiveCamera(38, 16 / 9, 0.1, 2200);
camera.position.set(135, 92, 790);
camera.lookAt(0, -82, 0);

const renderer = new THREE.WebGLRenderer({ antialias: true });
renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;
viewport.appendChild(renderer.domElement);

const controls = new OrbitControls(camera, renderer.domElement);
controls.target.set(0, -96, 0);
controls.enableDamping = true;
controls.dampingFactor = 0.08;
controls.enablePan = false;
controls.minDistance = 520;
controls.maxDistance = 1100;
controls.minPolarAngle = Math.PI * 0.34;
controls.maxPolarAngle = Math.PI * 0.62;
controls.maxAzimuthAngle = Math.PI * 0.22;
controls.minAzimuthAngle = -Math.PI * 0.22;
controls.update();

const ambient = new THREE.HemisphereLight(0xbfe8ff, 0x34421f, 2.1);
scene.add(ambient);

const sun = new THREE.DirectionalLight(0xfff1c4, 3.2);
sun.position.set(-220, 420, 360);
sun.castShadow = true;
sun.shadow.mapSize.set(2048, 2048);
scene.add(sun);

const fill = new THREE.DirectionalLight(0x7de0cc, 1.2);
fill.position.set(420, 150, 300);
scene.add(fill);

const terrainMaterial = new THREE.MeshStandardMaterial({
 color: 0x6e934d,
 roughness: 0.78,
 metalness: 0.02,
 side: THREE.DoubleSide,
});
const terrainRimMaterial = new THREE.MeshStandardMaterial({
 color: 0x2d3d29,
 roughness: 0.94,
 metalness: 0.01,
});

let terrainMesh;
let terrainTopLine;
let terrainBackLine;
let terrainHeights = [];

const worm = {
 x: 110,
 y: 0,
 vx: 0,
 vy: 0,
 radius: 17,
 grounded: false,
 hitTimer: 0,
 mesh: null,
 face: null,
};

const grenade = {
 x: 116,
 y: 220,
 vx: -26,
 vy: 0,
 radius: 9,
 active: true,
 mesh: null,
};

const explosion = {
 active: false,
 x: 0,
 y: 0,
 radius: 68,
 timer: 0,
 duration: 0.42,
 mesh: null,
 light: null,
};

const pointer = {
 downX: 0,
 downY: 0,
 moved: false,
};

const clickPlane = new THREE.Plane(new THREE.Vector3(0, 0, 1), -48);
const raycaster = new THREE.Raycaster();
const pointerNdc = new THREE.Vector2();
const worldPoint = new THREE.Vector3();

function terrainY(x) {
 return -122 + Math.sin((x + WORLD.halfWidth) * 0.012) * 34 + Math.cos(x * 0.023) * 13;
}

function resetTerrainData() {
 const count = Math.floor(WORLD.width / WORLD.terrainStep) + 1;
 terrainHeights = Array.from({ length: count }, (_, index) => {
  const x = -WORLD.halfWidth + index * WORLD.terrainStep;
  return terrainY(x);
 });
}

function sampleGroundY(worldX) {
 const clampedX = THREE.MathUtils.clamp(worldX, -WORLD.halfWidth, WORLD.halfWidth);
 const exact = (clampedX + WORLD.halfWidth) / WORLD.terrainStep;
 const left = Math.floor(exact);
 const right = Math.min(left + 1, terrainHeights.length - 1);
 const t = exact - left;
 return THREE.MathUtils.lerp(terrainHeights[left], terrainHeights[right], t);
}

function carveTerrain(cx, cy, radius) {
 for (let i = 0; i < terrainHeights.length; i += 1) {
  const x = -WORLD.halfWidth + i * WORLD.terrainStep;
  const dx = x - cx;
  if (Math.abs(dx) > radius) continue;

  const craterBottom = cy - Math.sqrt(radius * radius - dx * dx) * 0.58;
  if (craterBottom < terrainHeights[i]) {
   terrainHeights[i] = Math.max(WORLD.bottom + 24, craterBottom);
  }
 }
 rebuildTerrainMesh();
}

function makeTerrainGeometry() {
 const shape = new THREE.Shape();
 shape.moveTo(-WORLD.halfWidth, WORLD.bottom);
 shape.lineTo(-WORLD.halfWidth, terrainHeights[0]);

 for (let i = 1; i < terrainHeights.length; i += 1) {
  shape.lineTo(-WORLD.halfWidth + i * WORLD.terrainStep, terrainHeights[i]);
 }

 shape.lineTo(WORLD.halfWidth, WORLD.bottom);
 shape.closePath();

 const geometry = new THREE.ExtrudeGeometry(shape, {
  depth: WORLD.depth,
  bevelEnabled: false,
  steps: 1,
 });
 geometry.translate(0, 0, -WORLD.depth / 2);
 geometry.computeVertexNormals();
 return geometry;
}

function rebuildTerrainMesh() {
 const geometry = makeTerrainGeometry();

 if (!terrainMesh) {
  terrainMesh = new THREE.Mesh(geometry, [terrainMaterial, terrainRimMaterial]);
  terrainMesh.castShadow = true;
  terrainMesh.receiveShadow = true;
  scene.add(terrainMesh);
 } else {
  terrainMesh.geometry.dispose();
  terrainMesh.geometry = geometry;
 }

 const linePoints = terrainHeights.map((height, index) => new THREE.Vector3(
  -WORLD.halfWidth + index * WORLD.terrainStep,
  height + 1,
  WORLD.depth / 2 + 1,
 ));

 const lineGeometry = new THREE.BufferGeometry().setFromPoints(linePoints);
 if (!terrainTopLine) {
  terrainTopLine = new THREE.Line(lineGeometry, new THREE.LineBasicMaterial({ color: 0xd6e58b }));
  scene.add(terrainTopLine);
 } else {
  terrainTopLine.geometry.dispose();
  terrainTopLine.geometry = lineGeometry;
 }

 const backLinePoints = terrainHeights.map((height, index) => new THREE.Vector3(
  -WORLD.halfWidth + index * WORLD.terrainStep,
  height + 1,
  -WORLD.depth / 2 - 1,
 ));

 const backLineGeometry = new THREE.BufferGeometry().setFromPoints(backLinePoints);
 if (!terrainBackLine) {
  terrainBackLine = new THREE.Line(backLineGeometry, new THREE.LineBasicMaterial({ color: 0x263821 }));
  scene.add(terrainBackLine);
 } else {
  terrainBackLine.geometry.dispose();
  terrainBackLine.geometry = backLineGeometry;
 }
}

function createWorm() {
 const group = new THREE.Group();
 const body = new THREE.Mesh(
  new THREE.SphereGeometry(worm.radius, 32, 18),
  new THREE.MeshStandardMaterial({ color: 0xff8f72, roughness: 0.62 }),
 );
 body.scale.set(1.28, 0.82, 0.72);
 body.castShadow = true;
 group.add(body);

 const face = new THREE.Group();
 const eyeMaterial = new THREE.MeshStandardMaterial({ color: 0x211711, roughness: 0.55 });
 const eyeGeometry = new THREE.SphereGeometry(2.1, 12, 8);
 const leftEye = new THREE.Mesh(eyeGeometry, eyeMaterial);
 leftEye.position.set(-5, 3, 11);
 const rightEye = new THREE.Mesh(eyeGeometry, eyeMaterial);
 rightEye.position.set(6, 3, 11);
 face.add(leftEye, rightEye);

 const mouth = new THREE.Mesh(
  new THREE.BoxGeometry(13, 1.8, 1.6),
  new THREE.MeshStandardMaterial({ color: 0x3a2418, roughness: 0.8 }),
 );
 mouth.position.set(1, -6, 11);
 mouth.rotation.z = -0.12;
 face.add(mouth);
 group.add(face);

 worm.mesh = group;
 worm.face = face;
 scene.add(group);
}

function createGrenade() {
 grenade.mesh = new THREE.Group();
 const shell = new THREE.Mesh(
  new THREE.SphereGeometry(grenade.radius, 24, 14),
  new THREE.MeshStandardMaterial({ color: 0x29343c, roughness: 0.48, metalness: 0.22 }),
 );
 shell.castShadow = true;
 grenade.mesh.add(shell);

 const pin = new THREE.Mesh(
  new THREE.TorusGeometry(5, 0.9, 8, 18),
  new THREE.MeshStandardMaterial({ color: 0xb8c4ca, roughness: 0.35, metalness: 0.55 }),
 );
 pin.position.set(2, 7, 0);
 pin.rotation.x = Math.PI / 2;
 grenade.mesh.add(pin);
 scene.add(grenade.mesh);
}

function createExplosion() {
 explosion.mesh = new THREE.Mesh(
  new THREE.SphereGeometry(1, 32, 16),
  new THREE.MeshBasicMaterial({ color: 0xffb347, transparent: true, opacity: 0 }),
 );
 scene.add(explosion.mesh);

 explosion.light = new THREE.PointLight(0xff8d3d, 0, 260);
 scene.add(explosion.light);
}

function createBackdrop() {
 const platform = new THREE.Mesh(
  new THREE.PlaneGeometry(1400, 780),
  new THREE.MeshBasicMaterial({ color: 0x79bee9, side: THREE.DoubleSide }),
 );
 platform.position.set(0, 0, -150);
 scene.add(platform);

 const sea = new THREE.Mesh(
  new THREE.PlaneGeometry(1400, 180),
  new THREE.MeshStandardMaterial({ color: 0x2c8da0, roughness: 0.88, metalness: 0.04 }),
 );
 sea.position.set(0, WORLD.bottom - 6, 8);
 sea.rotation.x = -Math.PI / 2;
 scene.add(sea);
}

function spawnGrenade(x = 122, y = 214, vx = -28) {
 grenade.x = THREE.MathUtils.clamp(x, -WORLD.halfWidth + grenade.radius, WORLD.halfWidth - grenade.radius);
 grenade.y = y;
 grenade.vx = vx;
 grenade.vy = 0;
 grenade.active = true;
 grenade.mesh.visible = true;
 explosion.active = false;
 explosion.timer = 0;
 explosion.mesh.material.opacity = 0;
 explosion.light.intensity = 0;
 worm.hitTimer = 0;
}

function dropGrenadeAt(screenX, screenY) {
 const rect = renderer.domElement.getBoundingClientRect();
 pointerNdc.x = ((screenX - rect.left) / rect.width) * 2 - 1;
 pointerNdc.y = -((screenY - rect.top) / rect.height) * 2 + 1;

 raycaster.setFromCamera(pointerNdc, camera);
 if (!raycaster.ray.intersectPlane(clickPlane, worldPoint)) return;

 const x = THREE.MathUtils.clamp(worldPoint.x, -WORLD.halfWidth + grenade.radius, WORLD.halfWidth - grenade.radius);
 const y = Math.max(worldPoint.y, sampleGroundY(x) + 150);
 spawnGrenade(x, y, 0);
}

function resetWorld() {
 resetTerrainData();
 rebuildTerrainMesh();
 worm.x = 110;
 worm.y = sampleGroundY(worm.x) + worm.radius;
 worm.vx = 0;
 worm.vy = 0;
 worm.grounded = true;
 spawnGrenade();
}

function resolveWormGround() {
 const ground = sampleGroundY(worm.x);
 if (worm.y - worm.radius <= ground) {
  worm.y = ground + worm.radius;
  worm.vy = Math.max(worm.vy, 0);
  worm.vx *= 0.84;
  worm.grounded = true;
 } else {
  worm.grounded = false;
 }

 if (worm.x < -WORLD.halfWidth + worm.radius) {
  worm.x = -WORLD.halfWidth + worm.radius;
  worm.vx = 0;
 }
 if (worm.x > WORLD.halfWidth - worm.radius) {
  worm.x = WORLD.halfWidth - worm.radius;
  worm.vx = 0;
 }
}

function explode(x, y) {
 explosion.active = true;
 explosion.x = x;
 explosion.y = y;
 explosion.timer = explosion.duration;
 explosion.mesh.position.set(x, y, 42);
 explosion.light.position.set(x, y, 78);
 carveTerrain(x, y, explosion.radius);

 const dx = worm.x - x;
 const dy = worm.y - y;
 const dist = Math.hypot(dx, dy) || 1;
 const reach = explosion.radius * 2.3;

 if (dist < reach) {
  const force = (1 - dist / reach) * 720;
  worm.vx += (dx / dist) * force;
  worm.vy += (dy / dist) * force + 135;
  worm.hitTimer = 0.48;
 }
}

function update(dt) {
 if (grenade.active) {
  grenade.vy -= WORLD.gravity * dt;
  grenade.x += grenade.vx * dt;
  grenade.y += grenade.vy * dt;
  grenade.mesh.rotation.x += dt * 5.5;
  grenade.mesh.rotation.z -= dt * 2.4;

  if (grenade.y - grenade.radius <= sampleGroundY(grenade.x)) {
   grenade.active = false;
   grenade.mesh.visible = false;
   explode(grenade.x, grenade.y);
  }
 }

 worm.vy -= WORLD.gravity * dt;
 worm.x += worm.vx * dt;
 worm.y += worm.vy * dt;
 resolveWormGround();

 if (explosion.active) {
  explosion.timer -= dt;
  const t = Math.max(0, explosion.timer / explosion.duration);
  const scale = 1 + (1 - t) * 88;
  explosion.mesh.scale.setScalar(scale);
  explosion.mesh.material.opacity = t * 0.62;
  explosion.light.intensity = t * 230;
  if (explosion.timer <= 0) {
   explosion.active = false;
   explosion.mesh.material.opacity = 0;
   explosion.light.intensity = 0;
  }
 }

 worm.hitTimer = Math.max(0, worm.hitTimer - dt);
}

function syncMeshes() {
 worm.mesh.position.set(worm.x, worm.y, 42);
 worm.mesh.rotation.z = THREE.MathUtils.clamp(-worm.vx * 0.003, -0.55, 0.55);
 worm.mesh.children[0].material.color.set(worm.hitTimer > 0 ? 0xffb9a8 : 0xff8f72);
 worm.face.rotation.z = Math.sin(performance.now() * 0.012) * (worm.hitTimer > 0 ? 0.12 : 0.03);

 grenade.mesh.position.set(grenade.x, grenade.y, 48);
}

function resize() {
 const rect = viewport.getBoundingClientRect();
 renderer.setSize(rect.width, rect.height, false);
 camera.aspect = rect.width / Math.max(1, rect.height);
 camera.updateProjectionMatrix();
}

let lastTs = performance.now();

function frame(ts) {
 const dt = Math.min((ts - lastTs) / 1000, 0.033);
 lastTs = ts;

 update(dt);
 syncMeshes();
 controls.update();
 renderer.render(scene, camera);
 requestAnimationFrame(frame);
}

window.addEventListener('resize', resize);
window.addEventListener('keydown', (event) => {
 if (event.key.toLowerCase() === 'r') {
  resetWorld();
 }
});

renderer.domElement.addEventListener('pointerdown', (event) => {
 pointer.downX = event.clientX;
 pointer.downY = event.clientY;
 pointer.moved = false;
});

renderer.domElement.addEventListener('pointermove', (event) => {
 if (Math.hypot(event.clientX - pointer.downX, event.clientY - pointer.downY) > 6) {
  pointer.moved = true;
 }
});

renderer.domElement.addEventListener('pointerup', (event) => {
 if (!pointer.moved) {
  dropGrenadeAt(event.clientX, event.clientY);
 }
});

createBackdrop();
createWorm();
createGrenade();
createExplosion();
resetWorld();
resize();
requestAnimationFrame(frame);

restartBtn.addEventListener('click', resetWorld);
