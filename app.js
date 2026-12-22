import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';

// ---------- Product copy, written to Erica ----------
const PRODUCTS = [
  {
    id: 'cursor', name: 'Cursor',
    desc: 'Un cursore in pixel art da agganciare alle chiavi, che punta dritto a te. Dentro c\u2019è un tag NFC con il tuo profilo LinkedIn: a chiunque basta avvicinare il telefono per trovarti al volo. Il biglietto da visita più comodo che tu abbia mai avuto.',
    nfc: { where: 'sul cursore', what: 'il tuo profilo LinkedIn', url: 'https://www.linkedin.com/in/erica-morelli-307a37b7', label: 'Apri il profilo LinkedIn' },
  },
  {
    id: 'trophy', name: 'Canva Trophy',
    desc: 'World\u2019s best Canva designer: finalmente è ufficiale. Il premio per chi impagina tutto in un pomeriggio, partendo dal template giusto. E se la coppa è un po\u2019 storta e la scritta sborda dalla targhetta, chiamala licenza creativa. Nella base c\u2019è un cassettino con un tag NFC che apre il tuo portfolio Behance: chi passa dalla tua scrivania scopre subito come te lo sei guadagnato.',
    nfc: { where: 'sulla base del trofeo', what: 'il tuo portfolio Behance', url: 'https://www.behance.net/EricaMorelli', label: 'Apri il portfolio Behance' },
  },
  {
    id: 'bezier', name: 'Balocco Bézier',
    desc: 'Il dettaglio perfetto per l\u2019albero di Natale di una vera designer. Non il solito addobbo: alla base c\u2019è un tracciato vettoriale, con nodi e maniglie di Bézier che disegnano l\u2019abete curva dopo curva, fino alla stella in cima. Anche le palle di Natale, quest\u2019anno, passano dallo strumento penna.',
  },
];

// ---------- Views and transitions ----------
// Only the 3D stage (pedestal + gifts) travels: it grows out of the open box and shrinks back into it.
// Backgrounds, snow and text stay put and cross-fade.
const $ = (id) => document.getElementById(id);
const wait = (ms) => new Promise((r) => setTimeout(r, ms));
const calm = () => matchMedia('(prefers-reduced-motion: reduce)').matches;
let booting = null, busy = false;
const boot = () => booting || (booting = start());
function route() {
  if (busy) return;
  const inScene = location.hash === '#regalo';
  $('intro').classList.toggle('on', !inScene);
  $('scene').classList.toggle('on', inScene);
  if (!inScene) { closeSheet(); resetBox(); }
  if (inScene) boot().then(() => { stageTo(1); requestAnimationFrame(resize); });
}
function resetBox() { $('go').classList.remove('open', 'opened', 'closing'); $('intro').classList.remove('quiet'); $('tap').style.opacity = ''; }
// screen point of the box opening, as a world point at the stage's depth
function boxPoint() {
  const r = $('go').getBoundingClientRect();
  const ndc = new THREE.Vector2(((r.left + r.width / 2) / innerWidth) * 2 - 1, -((r.top + r.height * 0.44) / innerHeight) * 2 + 1);
  const ray = new THREE.Raycaster(); ray.setFromCamera(ndc, camera);
  return ray.ray.at(camera.position.distanceTo(controls.target), new THREE.Vector3());
}

$('go').addEventListener('click', async () => {
  const box = $('go'), intro = $('intro'), sc = $('scene');
  if (busy || box.classList.contains('open')) return;
  busy = true;
  box.classList.add('open');                       // lid flies off, beam and stars
  $('tap').style.opacity = 0;
  await Promise.all([boot(), wait(calm() ? 0 : 380)]);
  intro.classList.add('quiet');                    // texts fade, background and box stay
  sc.classList.add('trans', 'on');                 // scene layer on top, background still transparent
  resize();
  if (!calm()) await stageFly(boxPoint(), 0, 1, 1150, 'out');
  else stageTo(1);
  sc.classList.remove('trans');                    // scene background, snow and text fade in
  await wait(calm() ? 0 : 650);
  intro.classList.remove('on');
  resetBox();
  history.replaceState(null, '', '#regalo');
  busy = false;
});

$('back').addEventListener('click', async () => {
  const box = $('go'), intro = $('intro'), sc = $('scene');
  if (busy) return;
  busy = true;
  closeSheet();
  box.classList.remove('open', 'closing');
  box.classList.add('opened');                     // home underneath: box open and glowing, texts hidden
  intro.classList.add('quiet', 'on');
  $('tap').style.opacity = 0;
  sc.classList.add('trans');                       // scene background, snow and text fade out
  if (!calm()) { await wait(250); await stageFly(boxPoint(), 1, 0, 1000, 'in'); }
  sc.classList.remove('on', 'trans');
  stageTo(1);
  history.replaceState(null, '', location.pathname + location.search);
  intro.classList.remove('quiet');                 // texts fade back in
  box.classList.remove('opened');
  box.classList.add('closing');                    // beam fades, stars fall in, lid drops back on
  await wait(calm() ? 0 : 1000);
  resetBox();
  busy = false;
});
addEventListener('hashchange', route);

// ---------- Bottom sheet ----------
const sheet = $('sheet'), scrim = $('scrim');
let current = -1;
function fillSheet(i) {
  const p = PRODUCTS[i], box = $('s-nfc');
  $('s-title').textContent = p.name;
  $('s-desc').textContent = p.desc;
  box.hidden = !p.nfc;
  if (!p.nfc) return;
  $('s-link').href = p.nfc.url;
  $('s-link').textContent = p.nfc.label;
}
let openedAt = 0;
function openSheet(i) {
  current = i;
  openedAt = performance.now();
  fillSheet(i);
  sheet.classList.add('on'); scrim.classList.add('on');
  sheet.setAttribute('aria-hidden', 'false');
  sheet.scrollTop = 0;
  $('chips').classList.add('hide');
  $('hint').style.opacity = 0;
  focusOn(i);
}
function closeSheet() {
  if (current < 0) return;
  current = -1;
  sheet.classList.remove('on'); scrim.classList.remove('on');
  sheet.setAttribute('aria-hidden', 'true');
  sheet.style.transform = '';
  $('chips').classList.remove('hide');
  focusOn(-1);
}
$('s-close').addEventListener('click', closeSheet);
// on touch screens the tap that opens the sheet is followed by a synthetic click on the new scrim: ignore it
scrim.addEventListener('click', () => { if (performance.now() - openedAt > 450) closeSheet(); });
addEventListener('keydown', (e) => { if (e.key === 'Escape') closeSheet(); });
// swipe down to close
{
  let y0 = null, dy = 0;
  sheet.addEventListener('touchstart', (e) => { if (sheet.scrollTop <= 0) { y0 = e.touches[0].clientY; dy = 0; sheet.style.transition = 'none'; } }, { passive: true });
  sheet.addEventListener('touchmove', (e) => {
    if (y0 === null) return;
    dy = Math.max(0, e.touches[0].clientY - y0);
    sheet.style.transform = `translateY(${dy}px)`;
  }, { passive: true });
  sheet.addEventListener('touchend', () => {
    if (y0 === null) return;
    sheet.style.transition = ''; sheet.style.transform = '';
    if (dy > 90) closeSheet();
    y0 = null;
  });
}

// ---------- 3D ----------
let renderer, scene, camera, controls, clock;
const objects = [];         // { group, anchor: Vector3 (local), view: {target, dist} }
const tween = { t: 1, fromT: new THREE.Vector3(), toT: new THREE.Vector3(), fromD: 0, toD: 0, fromO: 0, toO: 0 };
let viewOffset = 0;         // fraction of height the image is shifted up (for the sheet)
let ornamentPivot, snow, stage, selectedIdx = -1;
const fly = { on: false };
const OVERVIEW = { target: new THREE.Vector3(0, 4.6, 0), dist: 36 };
// placement knobs for the real models
const ARROW = { rx: 1.15, ry: 0.4, y: 0, scale: 1.2 };
const TROPHY = { ry: 0, scale: 1.15 };
const KEYRING = { r: 1.3 };
const TREE = { rx: 0.85, ry: 0, scale: 1 };

function mat(color, o = {}) { return new THREE.MeshStandardMaterial({ color, roughness: 0.35, metalness: 0, ...o }); }
function shadowy(obj) { obj.traverse((m) => { if (m.isMesh) { m.castShadow = true; m.receiveShadow = true; } }); return obj; }

// Real product models (from the shop's own GLB, meshes in mm): load, convert to cm, tune materials
async function loadGifts() {
  $('loading').textContent = 'Tiro fuori i regali…';
  const { default: b64 } = await import('./gifts.js');
  const bin = Uint8Array.from(atob(b64), (c) => c.charCodeAt(0));
  const gltf = await new GLTFLoader().parseAsync(bin.buffer, '');
  const out = {};
  for (const name of ['freccia-nfc', 'canva-trophy', 'addobbo-bezier']) {
    const src = gltf.scene.getObjectByName(name);
    src.scale.setScalar(0.1);          // meshes are in mm: 1 unit = 1 cm
    src.position.set(0, 0, 0);
    src.traverse((m) => {
      if (!m.isMesh) return;
      m.castShadow = m.receiveShadow = true;
      const mt = m.material, gold = /gold/i.test(mt.name);
      mt.metalness = gold ? 0.35 : 0;
      mt.roughness = gold ? 0.32 : 0.7;
      mt.envMapIntensity = gold ? 3 : 0.6;
    });
    const g = new THREE.Group(); g.add(src);
    out[name] = g;
  }
  return out;
}

// A steel split ring plus a chain of alternating links following the given points
function keychain(points, ringCentre, ringRot) {
  const g = new THREE.Group(), steel = mat(0xc9ced6, { metalness: 1, roughness: 0.28, envMapIntensity: 2.2 });
  const curve = new THREE.CatmullRomCurve3(points), len = curve.getLength(), step = 0.42, n = Math.max(2, Math.round(len / step));
  const linkGeo = new THREE.TorusGeometry(0.2, 0.045, 8, 20); linkGeo.scale(1.45, 1, 1);
  const X = new THREE.Vector3(1, 0, 0), q = new THREE.Quaternion(), roll = new THREE.Quaternion();
  for (let k = 0; k <= n; k++) {
    const u = k / n, link = new THREE.Mesh(linkGeo, steel);
    link.position.copy(curve.getPointAt(u));
    q.setFromUnitVectors(X, curve.getTangentAt(u));
    roll.setFromAxisAngle(X, (k % 2) * Math.PI / 2);
    link.quaternion.copy(q).multiply(roll);
    g.add(link);
  }
  const ring = new THREE.Mesh(new THREE.TorusGeometry(KEYRING.r, 0.085, 10, 48), steel);
  ring.position.copy(ringCentre); ring.rotation.copy(ringRot);
  g.add(ring);
  g.traverse((m) => { if (m.isMesh) m.castShadow = true; });
  return g;
}

function snowfall() {
  const n = 260, pos = new Float32Array(n * 3);
  for (let i = 0; i < n; i++) { pos[i * 3] = (Math.random() - 0.5) * 50; pos[i * 3 + 1] = Math.random() * 40 - 6; pos[i * 3 + 2] = (Math.random() - 0.5) * 50; }
  const geo = new THREE.BufferGeometry(); geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  const c = document.createElement('canvas'); c.width = c.height = 32;
  const x = c.getContext('2d'), gr = x.createRadialGradient(16, 16, 0, 16, 16, 16);
  gr.addColorStop(0, '#fff'); gr.addColorStop(1, '#fff0'); x.fillStyle = gr; x.fillRect(0, 0, 32, 32);
  const pts = new THREE.Points(geo, new THREE.PointsMaterial({ size: 0.32, map: new THREE.CanvasTexture(c), transparent: true, depthWrite: false, opacity: 0.8 }));
  return pts;
}

async function start() {
  const host = $('scene');
  renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true });
  renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
  renderer.shadowMap.enabled = true;
  renderer.toneMapping = THREE.NoToneMapping; // no tone curve: keeps the artCode brand colours true
  host.prepend(renderer.domElement);

  scene = new THREE.Scene();
  const pmrem = new THREE.PMREMGenerator(renderer);
  scene.environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
  scene.environmentIntensity = 0.35;

  camera = new THREE.PerspectiveCamera(38, 1, 0.5, 300);
  const key = new THREE.DirectionalLight(0xffffff, 0.95);
  key.position.set(12, 28, 16); key.castShadow = true;
  key.shadow.mapSize.set(1024, 1024);
  Object.assign(key.shadow.camera, { left: -16, right: 16, top: 16, bottom: -16, near: 1, far: 80 });
  key.shadow.radius = 6; key.shadow.bias = -0.0005;
  scene.add(key, new THREE.HemisphereLight(0xffffff, 0x0b1d3c, 0.3));
  const rim = new THREE.PointLight(0x54a7f8, 30, 60); rim.position.set(-14, 12, -10); scene.add(rim);

  // pedestal
  const ped = new THREE.Mesh(new THREE.CylinderGeometry(9.6, 9.9, 1.2, 96), mat(0xe9eef6, { roughness: 0.7 }));
  ped.position.y = -0.6; ped.receiveShadow = true;
  stage = new THREE.Group(); scene.add(stage); stage.add(ped);
  const ring = new THREE.Mesh(new THREE.TorusGeometry(9.75, 0.12, 8, 120), mat(0x27ffff, { emissive: 0x27ffff, emissiveIntensity: 0.6 }));
  ring.rotation.x = Math.PI / 2; ring.position.y = -0.05; stage.add(ring);

  let gifts;
  try { gifts = await loadGifts(); }
  catch (err) { $('loading').textContent = 'I pacchi non si aprono: ricarica la pagina.'; throw err; }

  // All three gifts are shown at about the same size; the trophy is a little taller, as in reality.
  const sitOnPedestal = (o) => { o.updateMatrixWorld(true); o.position.y -= new THREE.Box3().setFromObject(o).min.y; };

  // Canva trophy: centre back, plaque towards the viewer, artCode colour variant
  const trophy = gifts['canva-trophy'];
  trophy.scale.setScalar(TROPHY.scale);
  trophy.position.set(0, 0, 1.6); trophy.rotation.y = TROPHY.ry;
  const ARTCODE = [[/pedestal|tray/, '#ec007f'], [/piede|coppa/, '#5d84ff'], [/plaque/i, '#9bc4ed'], [/text/i, '#ec007f']];
  trophy.traverse((m) => {
    if (!m.isMesh) return;
    let n = '', p = m;
    while (p && p !== trophy) { n += ' ' + p.name; p = p.parent; }
    const hit = ARTCODE.find(([re]) => re.test(n));
    if (!hit) return;
    m.material = m.material.clone();
    m.material.color.set(hit[1]);
    Object.assign(m.material, { metalness: 0, roughness: 0.7, envMapIntensity: 0.6 });
  });

  // Freccia NFC: standing on the left, leaning back so its face shows
  const arrow = gifts['freccia-nfc'];
  arrow.children[0].rotation.set(ARROW.rx, 0, 0);
  arrow.scale.setScalar(ARROW.scale);
  arrow.traverse((m) => {     // exact artCode shop colours: top shell pink, bottom shell blue
    if (!m.isMesh) return;
    const n = m.name + ' ' + m.parent.name;
    m.material.color.set(/Pink|Top/.test(n) ? '#ec007f' : '#5d84ff');
  });
  arrow.position.set(-4.8, 0, -2.4); arrow.rotation.y = ARROW.ry;
  sitOnPedestal(arrow);

  // Addobbo Bézier: standing on the right
  const bez = gifts['addobbo-bezier'];
  bez.children[0].rotation.set(TREE.rx, TREE.ry, 0);   // upright, leaning back a little
  bez.scale.setScalar(TREE.scale);
  bez.position.set(4.6, 0, -2.6); bez.rotation.y = -0.45;
  sitOnPedestal(bez);
  ornamentPivot = new THREE.Group(); ornamentPivot.add(bez);
  stage.add(trophy, arrow, ornamentPivot);
  scene.updateMatrixWorld(true);

  // Keychains: split ring + short chain through each gift's hole (hole positions in mm, from the meshes)
  const arrowHole = arrow.children[0].localToWorld(new THREE.Vector3(8.6, 3, 26.8));
  const ringC = arrowHole.clone().add(new THREE.Vector3(-0.8, 0, 3.0)); ringC.y = 0.12;
  const toRing = ringC.clone().sub(arrowHole).setY(0).normalize();
  const ringA = ringC.clone().addScaledVector(toRing, -KEYRING.r);
  const midA = arrowHole.clone().lerp(ringA, 0.5); midA.y = Math.max(0.15, midA.y * 0.35);
  arrow.attach(keychain([arrowHole, midA, ringA], ringC, new THREE.Euler(Math.PI / 2, 0, 0)));
  sitOnPedestal(arrow); ARROW.y = arrow.position.y;

  const treeHole = bez.children[0].localToWorld(new THREE.Vector3(0, 2.3, -40.5));
  const out = new THREE.Vector3(0.75, 0, 0.66).normalize();           // drape towards the outer edge
  const tringC = treeHole.clone().addScaledVector(out, 3.4 + KEYRING.r); tringC.y = 0.12;
  const maxR = 9.6 - KEYRING.r - 0.25;                                // keep the ring on the pedestal
  if (Math.hypot(tringC.x, tringC.z) > maxR) { const k = maxR / Math.hypot(tringC.x, tringC.z); tringC.x *= k; tringC.z *= k; }
  out.set(tringC.x - treeHole.x, 0, tringC.z - treeHole.z).normalize();
  const tringA = tringC.clone().addScaledVector(out, -KEYRING.r);
  const tmid = treeHole.clone().addScaledVector(out, 2.3); tmid.y = treeHole.y * 0.55;
  bez.attach(keychain([treeHole, tmid, tringA], tringC, new THREE.Euler(Math.PI / 2, 0, 0)));
  sitOnPedestal(bez);
  scene.updateMatrixWorld(true);
  const centre = (o) => new THREE.Box3().setFromObject(o).getCenter(new THREE.Vector3());

  objects.push(
    { group: arrow, dist: 27, center: centre(arrow) },
    { group: trophy, dist: 36, center: centre(trophy) },
    { group: bez, dist: 30, center: centre(bez) },
  );
  objects.forEach((o, i) => o.group.traverse((m) => { m.userData.idx = i; }));

  snow = snowfall(); scene.add(snow);

  controls = new OrbitControls(camera, renderer.domElement);
  controls.enablePan = false; controls.enableDamping = true; controls.dampingFactor = 0.08;
  controls.minDistance = 10; controls.maxDistance = 70;
  controls.minPolarAngle = 0.35; controls.maxPolarAngle = 1.5;
  controls.autoRotate = true; controls.autoRotateSpeed = 0.7;
  controls.target.copy(OVERVIEW.target);
  camera.position.set(0, 14, 33);
  controls.addEventListener('start', () => { controls.autoRotate = false; $('hint').style.opacity = 0; });

  // chips: visually hidden buttons, so keyboard and screen-reader users can open each gift
  $('chips').innerHTML = PRODUCTS.map((p, i) => `<button class="chip" data-i="${i}"><i>${i + 1}</i><span></span></button>`).join('');
  [...$('chips').children].forEach((b, i) => {
    b.lastChild.textContent = PRODUCTS[i].name;
    b.addEventListener('click', () => openSheet(i));
  });

  // tap to select
  const ray = new THREE.Raycaster(), ndc = new THREE.Vector2();
  let down = null;
  renderer.domElement.addEventListener('pointerdown', (e) => { down = { x: e.clientX, y: e.clientY, t: performance.now() }; });
  renderer.domElement.addEventListener('pointerup', (e) => {
    if (!down || busy) { down = null; return; }
    const moved = Math.hypot(e.clientX - down.x, e.clientY - down.y), dt = performance.now() - down.t;
    down = null;
    if (moved > 8 || dt > 500) return;
    const r = renderer.domElement.getBoundingClientRect();
    ndc.set(((e.clientX - r.left) / r.width) * 2 - 1, -((e.clientY - r.top) / r.height) * 2 + 1);
    ray.setFromCamera(ndc, camera);
    const hit = ray.intersectObjects(objects.map((o) => o.group), true).find((h) => h.object.userData.idx !== undefined);
    if (hit) openSheet(hit.object.userData.idx);
    else if (current >= 0) closeSheet();
  });

  addEventListener('resize', resize);
  resize();
  $('loading').remove();
  clock = new THREE.Clock();
  renderer.compile(scene, camera);                 // compile shaders now, not during the first transition
  renderer.setAnimationLoop(tick);
}

// stage transition: from/to the box point, scale a -> b, with a half turn for flair
function stageTo(k) { if (!stage) return; stage.position.set(0, 0, 0); stage.scale.setScalar(k); stage.rotation.y = 0; }
function stageFly(point, a, b, ms, mode) {
  return new Promise((done) => Object.assign(fly, { on: true, t: 0, ms, a, b, point, mode, done }));
}
const easeOut = (x) => 1 - Math.pow(1 - x, 3) * (1 - 1.7 * x * (1 - x) * 0.6);   // soft overshoot
const easeIn = (x) => x * x * x;

function resize() {
  if (!renderer || !controls) return;
  const w = innerWidth, h = innerHeight;
  renderer.setSize(w, h, false);
  camera.aspect = w / h;
  // fit the scene's width on narrow portrait screens
  camera.fov = 40;
  // overview distance: fit ~30 cm of scene width whatever the aspect ratio
  const hfov = 2 * Math.atan(Math.tan(THREE.MathUtils.degToRad(camera.fov / 2)) * camera.aspect);
  const d = Math.max(30, 9.8 / Math.tan(hfov / 2));
  if (selectedIdx < 0 && tween.t >= 1 && Math.abs(OVERVIEW.dist - d) > 0.1) {
    camera.position.sub(controls.target).setLength(d).add(controls.target);
  }
  OVERVIEW.dist = d;
  controls.maxDistance = d * 1.4;
  applyOffset();
}
function applyOffset() {
  const w = innerWidth, h = innerHeight;
  if (viewOffset > 0.001) camera.setViewOffset(w, h, 0, h * viewOffset, w, h); else camera.clearViewOffset();
  camera.updateProjectionMatrix();
}

function focusOn(i) {
  if (!controls) return;
  selectedIdx = i;
  tween.t = 0;
  tween.fromT.copy(controls.target);
  tween.fromD = camera.position.distanceTo(controls.target);
  tween.fromO = viewOffset;
  if (i < 0) { tween.toT.copy(OVERVIEW.target); tween.toD = OVERVIEW.dist; tween.toO = 0; }
  else { tween.toT.copy(objects[i].center); tween.toD = objects[i].dist; tween.toO = 0.24; controls.autoRotate = false; }
}

const tmp = new THREE.Vector3(), dir = new THREE.Vector3();
function tick() {
  const dt = Math.min(clock.getDelta(), 0.05), t = clock.elapsedTime;
  const sc = $('scene');
  if (!sc.classList.contains('on')) return;        // hidden: no rendering
  if (fly.on) {
    fly.t = Math.min(1, fly.t + (dt * 1000) / fly.ms);
    const k = fly.mode === 'out' ? easeOut(fly.t) : easeIn(fly.t);
    const s = THREE.MathUtils.lerp(fly.a, fly.b, k);              // 0 = inside the box, 1 = in place
    stage.scale.setScalar(Math.max(0.001, s));
    stage.position.copy(fly.point).multiplyScalar(1 - Math.min(1, s));
    stage.rotation.y = (1 - s) * (fly.mode === 'out' ? -1.4 : 1.4);
    if (fly.t >= 1) { fly.on = false; fly.done(); }
  }
  // 3D snow belongs to the background: fade it with the scene background
  const snowTarget = sc.classList.contains('trans') ? 0 : 0.8;
  snow.material.opacity += (snowTarget - snow.material.opacity) * Math.min(1, dt * 5);
  if (tween.t < 1) {
    tween.t = Math.min(1, tween.t + dt / 0.9);
    const k = 1 - Math.pow(1 - tween.t, 3);
    dir.copy(camera.position).sub(controls.target).normalize();
    controls.target.lerpVectors(tween.fromT, tween.toT, k);
    camera.position.copy(controls.target).addScaledVector(dir, THREE.MathUtils.lerp(tween.fromD, tween.toD, k));
    viewOffset = THREE.MathUtils.lerp(tween.fromO, tween.toO, k);
    applyOffset();
  }
  // gentle life
  objects.forEach((o, i) => {
    const sel = i === selectedIdx;
    if (i === 0) o.group.position.y = THREE.MathUtils.lerp(o.group.position.y, ARROW.y + (sel ? 0.8 + Math.sin(t * 2) * 0.25 : 0), 0.08);
  });
  const p = snow.geometry.attributes.position;
  for (let k = 0; k < p.count; k++) {
    let y = p.getY(k) - dt * (1.2 + (k % 5) * 0.25);
    if (y < -6) y = 34;
    p.setY(k, y); p.setX(k, p.getX(k) + Math.sin(t + k) * dt * 0.3);
  }
  p.needsUpdate = true;
  controls.update();
  renderer.render(scene, camera);
}

// ---------- Home snow: same look as the 3D snowfall (soft round sprites, opacity 0.8, slow sway) ----------
{
  const cv = $('snow'), cx = cv.getContext('2d'), flakes = [];
  const still = matchMedia('(prefers-reduced-motion: reduce)').matches;
  // the same radial-gradient sprite the 3D scene uses
  const spr = document.createElement('canvas'); spr.width = spr.height = 32;
  const sx = spr.getContext('2d'), gr = sx.createRadialGradient(16, 16, 0, 16, 16, 16);
  gr.addColorStop(0, '#fff'); gr.addColorStop(1, '#fff0'); sx.fillStyle = gr; sx.fillRect(0, 0, 32, 32);
  let w = 0, h = 0, dpr = 1, last = 0;
  const size = () => {
    dpr = Math.min(devicePixelRatio || 1, 2); w = cv.clientWidth; h = cv.clientHeight;
    cv.width = w * dpr; cv.height = h * dpr;
  };
  // depth d: near flakes are larger and fall faster, like perspective in the 3D scene
  for (let i = 0; i < 110; i++) { const d = Math.random(); flakes.push({ x: Math.random(), y: Math.random(), s: 2 + d * 3, v: 25 + d * 30, k: i }); }
  const draw = (t) => {
    requestAnimationFrame(draw);
    if (!$('intro').classList.contains('on')) { last = t; return; }
    if (cv.clientWidth !== w || cv.clientHeight !== h) size();
    const dt = Math.min((t - last) / 1000 || 0, 0.05); last = t;
    cx.setTransform(dpr, 0, 0, dpr, 0, 0); cx.clearRect(0, 0, w, h);
    cx.globalAlpha = 0.8;
    for (const f of flakes) {
      if (!still) { f.y += (f.v * dt) / h; f.x += (Math.sin(t / 1000 + f.k) * 10 * dt) / w; }
      if (f.y > 1.02) { f.y = -0.02; f.x = Math.random(); }
      cx.drawImage(spr, f.x * w - f.s / 2, f.y * h - f.s / 2, f.s, f.s);
    }
  };
  requestAnimationFrame(draw);
}

route();
// build the 3D scene in the background while Erica reads the home, so the opening stays smooth
(window.requestIdleCallback || ((f) => setTimeout(f, 1200)))(() => boot(), { timeout: 2500 });
