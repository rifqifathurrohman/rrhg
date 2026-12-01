// =============================================================
//  RRHG 3D Viewer — procedural 2-stroke sportbike (Three.js)
//  Front of bike = +X, up = +Y, width = Z. Units ≈ meters.
// =============================================================
import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';

const v3 = (x, y, z = 0) => new THREE.Vector3(x, y, z);
const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v));
const UP = v3(0, 1, 0);

function rod(a, b, r, mat, seg = 14) {
  const m = new THREE.Mesh(new THREE.CylinderGeometry(r, r, a.distanceTo(b), seg), mat);
  m.position.copy(a).add(b).multiplyScalar(0.5);
  m.quaternion.setFromUnitVectors(UP, b.clone().sub(a).normalize());
  return m;
}

// tube with variable radius along a curve (expansion chamber!)
function chamberGeo(curve, rFn, segs = 140, rad = 28) {
  const frames = curve.computeFrenetFrames(segs, false);
  const pos = [], idx = [];
  const P = new THREE.Vector3(), n = new THREE.Vector3();
  for (let i = 0; i <= segs; i++) {
    const t = i / segs;
    curve.getPointAt(t, P);
    const N = frames.normals[i], B = frames.binormals[i], r = rFn(t);
    for (let j = 0; j <= rad; j++) {
      const v = (j / rad) * Math.PI * 2, s = Math.sin(v), c = -Math.cos(v);
      n.set(c * N.x + s * B.x, c * N.y + s * B.y, c * N.z + s * B.z).normalize();
      pos.push(P.x + r * n.x, P.y + r * n.y, P.z + r * n.z);
    }
  }
  for (let i = 1; i <= segs; i++)
    for (let j = 1; j <= rad; j++) {
      const a = (rad + 1) * (i - 1) + (j - 1), b = (rad + 1) * i + (j - 1), c = (rad + 1) * i + j, d = (rad + 1) * (i - 1) + j;
      idx.push(a, b, d, b, c, d);
    }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setIndex(idx);
  g.computeVertexNormals();
  return g;
}

function shapeFrom(fn) {
  const s = new THREE.Shape();
  fn(s);
  return s;
}

function extrude(shape, depth, bevel, mat) {
  const g = new THREE.ExtrudeGeometry(shape, {
    depth, bevelEnabled: true, bevelThickness: bevel, bevelSize: bevel, bevelSegments: 5, curveSegments: 24,
  });
  g.translate(0, 0, -depth / 2);
  return new THREE.Mesh(g, mat);
}

const lum = (hex) => {
  const c = new THREE.Color(hex);
  return 0.2126 * c.r + 0.7152 * c.g + 0.0722 * c.b;
};

// ------------------------------------------------------------
//  Decal = shape-shaped plane with a canvas livery painted on it
// ------------------------------------------------------------
function makeDecal(shape, zFace, draw, taper = null, segs = 24) {
  // segs harus sama dengan curveSegments bodinya, supaya stiker menempel pas (tidak tenggelam/berkedip)
  const geo = new THREE.ShapeGeometry(shape, segs);
  geo.computeBoundingBox();
  const bb = geo.boundingBox;
  const w = bb.max.x - bb.min.x, h = bb.max.y - bb.min.y;
  const uv = geo.attributes.uv, p = geo.attributes.position;
  for (let i = 0; i < p.count; i++) uv.setXY(i, (p.getX(i) - bb.min.x) / w, (p.getY(i) - bb.min.y) / h);

  const W = 1024, H = Math.round((1024 * h) / w);
  const sides = [1, -1].map((side) => {
    const canvas = document.createElement('canvas');
    canvas.width = W; canvas.height = H;
    const tex = new THREE.CanvasTexture(canvas);
    tex.colorSpace = THREE.SRGBColorSpace;
    tex.anisotropy = 8;
    const mat = new THREE.MeshPhysicalMaterial({
      map: tex, transparent: true, side: THREE.DoubleSide, roughness: 0.3, clearcoat: 1, clearcoatRoughness: 0.08,
      polygonOffset: true, polygonOffsetFactor: -4, polygonOffsetUnits: -4,
    });
    let mesh;
    if (taper) {
      const g = geo.clone();
      const pp = g.attributes.position;
      for (let i = 0; i < pp.count; i++) pp.setZ(i, side * (zFace + 0.004) * taper(pp.getX(i), pp.getY(i)));
      g.computeVertexNormals();
      mesh = new THREE.Mesh(g, mat);
    } else {
      mesh = new THREE.Mesh(geo, mat);
      mesh.position.z = side * (zFace + 0.003);
    }
    return { canvas, tex, mesh, mirrored: side < 0 };
  });

  const X = (x) => ((x - bb.min.x) / w) * W;
  const Y = (y) => ((bb.max.y - y) / h) * H;
  const S = W / w; // px per meter

  function paint(livery, opts) {
    for (const s of sides) {
      const ctx = s.canvas.getContext('2d');
      ctx.clearRect(0, 0, W, H);
      const poly = (pts, color) => {
        ctx.fillStyle = color;
        ctx.beginPath();
        pts.forEach(([x, y], i) => (i ? ctx.lineTo(X(x), Y(y)) : ctx.moveTo(X(x), Y(y))));
        ctx.closePath();
        ctx.fill();
      };
      // text that stays readable on the mirrored (left) side
      const text = (str, x, y, size, color, font = 'Anton', rot = 0) => {
        ctx.save();
        ctx.translate(X(x), Y(y));
        if (s.mirrored) ctx.scale(-1, 1);
        ctx.rotate(s.mirrored ? -rot : rot);
        ctx.font = `${size * S}px ${font}, Impact, sans-serif`;
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillStyle = color;
        ctx.fillText(str, 0, 0);
        ctx.restore();
      };
      draw({ ctx, poly, text, X, Y, S, livery, ...opts });
      s.tex.needsUpdate = true;
    }
  }
  return { meshes: sides.map((s) => s.mesh), paint };
}


// =============================================================
//  BEBEK / UNDERBONE (Suzuki Satria 2-tak) — profil diukur dari
//  foto samping unit asli (skala 1.6 mm/px), lebar dari foto
//  depan & belakang. Depan = +X, atas = +Y, lebar = Z.
// =============================================================
const UB_S = 0.0016;
const P = (px, py) => new THREE.Vector2((px - 718) * UB_S, (775 - py) * UB_S);
const P3 = (px, py, z = 0) => v3((px - 718) * UB_S, (775 - py) * UB_S, z);
const clamp01 = (v) => Math.min(1, Math.max(0, v));

function splineShape(pts) {
  const v = pts.map(([x, y]) => P(x, y));
  const s = new THREE.Shape();
  s.moveTo(v[0].x, v[0].y);
  s.splineThru(v.slice(1).concat([v[0]]));
  return s;
}

// lebar meruncing: z dikali fn(x,y)
function taperGeo(geo, fn) {
  const p = geo.attributes.position;
  for (let i = 0; i < p.count; i++) p.setZ(i, p.getZ(i) * fn(p.getX(i), p.getY(i)));
  p.needsUpdate = true;
  geo.computeVertexNormals();
  return geo;
}

function bodyPanel(shape, depth, bevel, mat, fn) {
  const g = new THREE.ExtrudeGeometry(shape, {
    depth, bevelEnabled: true, bevelThickness: bevel, bevelSize: bevel, bevelSegments: 6, curveSegments: 48,
  });
  g.translate(0, 0, -depth / 2);
  if (fn) taperGeo(g, fn);
  return new THREE.Mesh(g, mat);
}

function buildUnderbone({ bike, bodywork, M, airCooled }) {
  const decals = [];
  const R = 0.285;
  const FRONT = P3(1112, 598), REAR = P3(322, 600);
  FRONT.y = R; REAR.y = R;
  const HEAD = P3(965, 262);
  const PIVOT = P3(575, 560);
  const silverPlastic = new THREE.MeshPhysicalMaterial({ color: 0xc8c8c8, metalness: 0.55, roughness: 0.35, clearcoat: 0.6 });
  const amber = new THREE.MeshStandardMaterial({ color: 0xff9a1a, emissive: 0xff7a00, emissiveIntensity: 0.7 });

  // ---------- roda palang 6 + cakram ganda ----------
  function wheel(center, front) {
    const g = new THREE.Group();
    g.position.copy(center);
    const spin = new THREE.Group();
    g.add(spin);
    spin.add(new THREE.Mesh(new THREE.TorusGeometry(0.245, 0.042, 24, 72), M.rubber));
    spin.add(new THREE.Mesh(new THREE.TorusGeometry(0.205, 0.013, 12, 72), M.wheel));
    for (let i = 0; i < 6; i++) {
      const a = (i / 6) * Math.PI * 2;
      const sp = new THREE.Mesh(new RoundedBoxGeometry(0.17, 0.03, 0.026, 2, 0.008), M.wheel);
      sp.position.set(Math.cos(a) * 0.105, Math.sin(a) * 0.105, 0);
      sp.rotation.z = a;
      spin.add(sp);
    }
    const hub = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.04, 0.11, 24), M.alu);
    hub.rotation.x = Math.PI / 2;
    spin.add(hub);
    const disc = new THREE.Mesh(new THREE.CylinderGeometry(front ? 0.13 : 0.11, front ? 0.13 : 0.11, 0.005, 48), M.disc);
    disc.rotation.x = Math.PI / 2;
    disc.position.z = front ? 0.05 : -0.055;
    spin.add(disc);
    if (!front) {
      const spr = new THREE.Mesh(new THREE.CylinderGeometry(0.085, 0.085, 0.01, 36), M.gold);
      spr.rotation.x = Math.PI / 2;
      spr.position.z = 0.06;
      spin.add(spr);
    }
    const cal = new THREE.Mesh(new RoundedBoxGeometry(0.07, 0.045, 0.035, 2, 0.01), M.black);
    cal.position.set(front ? -0.1 : 0.04, front ? 0.07 : 0.09, front ? 0.065 : -0.07);
    cal.rotation.z = front ? 0.6 : -0.4;
    g.add(cal);
    bike.add(g);
    return { g, spin };
  }
  const wF = wheel(FRONT, true);
  const wR = wheel(REAR, false);

  // ---------- garpu depan ----------
  const forkDir = HEAD.clone().sub(FRONT);
  for (const z of [-0.07, 0.07]) {
    const a = v3(FRONT.x, FRONT.y, z);
    const mid = a.clone().add(forkDir.clone().multiplyScalar(0.55));
    const top = a.clone().add(forkDir.clone().multiplyScalar(1.04));
    bike.add(rod(a, mid, 0.026, M.alu));
    bike.add(rod(mid.clone().sub(forkDir.clone().multiplyScalar(0.05)), top, 0.018, M.chrome));
  }

  // ---------- rangka underbone (kelihatan saat Lepas Bodi) ----------
  const spine = new THREE.CatmullRomCurve3([HEAD, P3(890, 350), P3(790, 455), P3(700, 515), PIVOT]);
  bike.add(new THREE.Mesh(new THREE.TubeGeometry(spine, 48, 0.034, 12), M.alu));
  for (const z of [-0.07, 0.07]) {
    const rail = new THREE.CatmullRomCurve3([P3(700, 500, z * 0.6), P3(560, 430, z), P3(400, 360, z), P3(230, 310, z * 0.7)]);
    bike.add(new THREE.Mesh(new THREE.TubeGeometry(rail, 32, 0.014, 8), M.alu));
    bike.add(rod(v3(PIVOT.x, PIVOT.y, z), v3(REAR.x, REAR.y, z * 1.15), 0.024, M.alu)); // swing arm (di dalam cover silver ±0.11)
    bike.add(rod(P3(690, 615, z * 2), P3(690, 615, z * 3.4), 0.011, M.chrome)); // footpeg
    bike.add(rod(P3(605, 690, z * 1.4), P3(590, 772, z * 2), 0.012, M.black)); // standar tengah
  }
  // baut poros swing arm: menonjol keluar dari cover silver (cover di z ±0.11) + kepala baut
  bike.add(rod(v3(PIVOT.x, PIVOT.y, -0.125), v3(PIVOT.x, PIVOT.y, 0.125), 0.018, M.alu));
  for (const z of [-0.128, 0.128]) {
    const nut = new THREE.Mesh(new THREE.CylinderGeometry(0.024, 0.024, 0.012, 6), M.chrome);
    nut.rotation.x = Math.PI / 2;
    nut.position.set(PIVOT.x, PIVOT.y, z);
    bike.add(nut);
  }
  bike.add(rod(P3(470, 575), P3(560, 445), 0.012, M.chrome)); // monoshock
  bike.add(rod(P3(485, 555), P3(545, 465), 0.028, M.red || M.tail, 16));
  for (const dy of [0.05, -0.05]) bike.add(rod(v3(0.02, 0.33 + dy * 0.6, 0.075), v3(REAR.x, REAR.y + dy * 1.4, 0.075), 0.006, M.black, 6));

  // ---------- mesin 2-tak jet cooled ----------
  const crank = new THREE.Mesh(new RoundedBoxGeometry(0.3, 0.24, 0.24, 3, 0.05), M.black);
  crank.position.copy(P3(735, 560));
  bike.add(crank);
  const clutch = new THREE.Mesh(new THREE.CylinderGeometry(0.13, 0.13, 0.035, 40), M.black);
  clutch.rotation.x = Math.PI / 2;
  clutch.position.copy(P3(740, 560, 0.125));
  bike.add(clutch);
  const ring = new THREE.Mesh(new THREE.TorusGeometry(0.085, 0.008, 8, 40, Math.PI * 0.9), M.red || M.tail);
  ring.position.copy(P3(740, 560, 0.145));
  ring.rotation.z = Math.PI * 1.05;
  bike.add(ring);
  const mag = new THREE.Mesh(new THREE.CylinderGeometry(0.1, 0.1, 0.03, 32), M.engine);
  mag.rotation.x = Math.PI / 2;
  mag.position.copy(P3(760, 555, -0.125));
  bike.add(mag);
  const cyl = new THREE.Group();
  cyl.position.copy(P3(855, 505));
  cyl.rotation.z = 0.38; // silinder rebah ke depan
  bike.add(cyl);
  cyl.add(new THREE.Mesh(new RoundedBoxGeometry(0.2, 0.13, 0.13, 2, 0.02), M.engine));
  for (let i = 0; i < 6; i++) {
    const fin = new THREE.Mesh(new THREE.BoxGeometry(0.008, 0.18, 0.18), M.alu);
    fin.position.x = -0.07 + i * 0.03;
    cyl.add(fin);
  }
  const shroud = new THREE.Mesh(new RoundedBoxGeometry(0.16, 0.2, 0.06, 3, 0.025), M.black); // tutup kipas "Jet Cooled"
  shroud.position.set(-0.02, 0.0, -0.085); // di dalam bodi depan, tidak sejajar sisinya
  cyl.add(shroud);
  bike.add(rod(P3(660, 470), P3(560, 455), 0.028, M.alu)); // karbu

  // ---------- knalpot racing (expansion chamber kanan) ----------
  const path = new THREE.CatmullRomCurve3([
    P3(880, 545, 0.05), P3(896, 612, 0.1), P3(852, 664, 0.15), P3(760, 680, 0.175), P3(650, 668, 0.18),
    P3(560, 632, 0.175), P3(482, 578, 0.165), P3(428, 530, 0.16),
  ]);
  const rFn = (t) =>
    t < 0.12 ? 0.018 + (t / 0.12) * 0.006
    : t < 0.45 ? 0.024 + ((t - 0.12) / 0.33) * 0.034
    : t < 0.62 ? 0.058
    : t < 0.9 ? 0.058 - ((t - 0.62) / 0.28) * 0.036
    : 0.022;
  bike.add(new THREE.Mesh(chamberGeo(path, rFn), M.chamber));
  const silA = P3(432, 526, 0.165), silB = P3(240, 426, 0.165);
  bike.add(rod(silA, silB, 0.036, M.chamber, 24));
  const endCap = rod(silB, silB.clone().add(silB.clone().sub(silA).normalize().multiplyScalar(0.03)), 0.017, M.chrome, 16);
  bike.add(endCap);
  const badge = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.03, 0.004, 24), M.black);
  badge.scale.set(1.5, 1, 0.9);
  badge.position.copy(silA.clone().lerp(silB, 0.6)).add(v3(0, 0, 0.034));
  badge.rotation.set(Math.PI / 2, 0, Math.atan2(silB.y - silA.y, silB.x - silA.x));
  bike.add(badge);
  const stinger = silB.clone().add(silB.clone().sub(silA).normalize().multiplyScalar(0.05));

  // ---------- bodi ----------
  const tFront = (x, y) => 0.58 + 0.42 * clamp01((y - 0.15) / 0.55);
  const tRear = (x, y) => 0.5 + 0.5 * clamp01((x + 0.89) / 0.55);
  const tSeat = (x, y) => 0.62 + 0.38 * clamp01((x + 0.86) / 0.45);

  // bodi depan "Lumba"
  const frontShape = splineShape([
    [862, 256], [930, 240], [1000, 242], [1042, 292], [1056, 332], [1016, 402], [996, 480], [966, 565],
    [916, 640], [882, 668], [866, 624], [842, 652], [812, 668], [792, 630], [790, 552], [772, 472], [760, 434], [812, 390], [840, 332],
  ]);
  const FD = 0.28, FB = 0.035;
  bodywork.add(bodyPanel(frontShape, FD, FB, M.body, tFront));
  const frontDecal = makeDecal(frontShape, FD / 2 + FB, ({ poly, text, ctx, X, Y, S, livery, label, brand }) => {
    poly([[0.06, 0.26], [0.2, 0.24], [0.56, 0.78], [0.42, 0.86]], livery.secondary);
    // kotak catur ala Satria RR
    ctx.fillStyle = livery.accent;
    for (let i = 0; i < 7; i++) for (let j = 0; j < 2; j++) {
      if ((i + j) % 2) continue;
      const cx = 0.14 + i * 0.05 + j * 0.03, cy = 0.33 + i * 0.07 - j * 0.04;
      ctx.fillRect(X(cx), Y(cy + 0.03), 0.03 * S, 0.03 * S);
    }
    const big = brand === 'SUZUKI' && /SATRIA/.test(label) ? 'RR' : label.split(' ')[0];
    text(big, 0.33, 0.66, big.length > 3 ? 0.07 : 0.11, lum(livery.body) > 0.55 ? '#d7141f' : '#f4f4f4', 'Anton', -0.35);
    text(label, 0.25, 0.45, 0.032, lum(livery.secondary) > 0.55 ? '#111' : '#fff', 'Anton', -1.0);
  }, tFront, 48);
  frontDecal.meshes.forEach((m) => bodywork.add(m));
  decals.push(frontDecal);

  // batok setang + lampu depan
  const batokShape = splineShape([[845, 172], [882, 132], [942, 120], [992, 150], [1012, 202], [1000, 252], [930, 264], [860, 256], [840, 214]]);
  bodywork.add(bodyPanel(batokShape, 0.26, 0.03, M.body, (x, y) => 0.75 + 0.25 * clamp01((y - 0.8) / 0.2)));
  const hl = new THREE.Mesh(new RoundedBoxGeometry(0.05, 0.075, 0.17, 2, 0.015), M.head);
  hl.position.copy(P3(1022, 228));
  hl.rotation.z = -0.35;
  bodywork.add(hl);
  for (const z of [-0.155, 0.155]) {
    const sein = new THREE.Mesh(new RoundedBoxGeometry(0.06, 0.035, 0.05, 2, 0.012), amber);
    sein.position.copy(P3(1008, 236, z));
    bodywork.add(sein);
  }
  // plat nomor depan putih
  const plate = new THREE.Mesh(new RoundedBoxGeometry(0.012, 0.11, 0.2, 2, 0.01), new THREE.MeshStandardMaterial({ color: 0xf4f1ea, roughness: 0.5 }));
  plate.position.copy(P3(1062, 318));
  plate.rotation.z = -0.5;
  bodywork.add(plate);
  const speedo = new THREE.Mesh(new RoundedBoxGeometry(0.12, 0.02, 0.18, 2, 0.008), M.black);
  speedo.position.copy(P3(930, 124));
  speedo.rotation.z = -0.15;
  bodywork.add(speedo);

  // setang, grip, spion
  for (const s of [-1, 1]) {
    const a = P3(905, 150, s * 0.14), b = P3(840, 128, s * 0.34);
    bike.add(rod(a, b, 0.011, M.chrome));
    bike.add(rod(b.clone().lerp(a, 0.4), b, 0.018, M.rubber));
    const m0 = P3(880, 140, s * 0.2), m1 = P3(860, 20, s * 0.28);
    bike.add(rod(m0, m1, 0.006, M.black));
    const mir = new THREE.Mesh(new RoundedBoxGeometry(0.02, 0.05, 0.1, 2, 0.01), M.black);
    mir.position.copy(m1);
    bike.add(mir);
  }

  // bodi tengah
  const centerShape = splineShape([[636, 346], [700, 334], [780, 358], [836, 388], [800, 430], [740, 446], [680, 440], [640, 410]]);
  bodywork.add(bodyPanel(centerShape, 0.15, 0.025, M.body)); // ±0.10: lebih ramping dari buntut (±0.125) & cover silver (±0.11)

  // cover samping silver (khas Satria)
  const silverShape = splineShape([[452, 440], [560, 428], [660, 432], [716, 470], [702, 530], [622, 568], [520, 566], [456, 520]]);
  bodywork.add(bodyPanel(silverShape, 0.18, 0.02, silverPlastic));

  // bodi belakang / buntut
  const rearShape = splineShape([
    [163, 292], [200, 276], [262, 268], [400, 282], [560, 296], [650, 322], [668, 352], [620, 392],
    [545, 425], [470, 446], [330, 446], [250, 420], [195, 370], [166, 330],
  ]);
  const RD = 0.2, RB = 0.025;
  bodywork.add(bodyPanel(rearShape, RD, RB, M.body, tRear));
  const rearDecal = makeDecal(rearShape, RD / 2 + RB, ({ poly, text, livery, number, brand }) => {
    const ink = lum(livery.body) > 0.55 ? '#111' : '#fff';
    poly([[-0.9, 0.69], [-0.5, 0.58], [-0.05, 0.5], [-0.05, 0.545], [-0.5, 0.625], [-0.9, 0.74]], livery.secondary);
    poly([[-0.9, 0.745], [-0.5, 0.63], [-0.05, 0.552], [-0.05, 0.566], [-0.5, 0.645], [-0.9, 0.76]], livery.accent);
    text(brand, -0.44, 0.69, 0.065, ink, 'Anton', 0.08);
    text(number, -0.8, 0.66, 0.05, lum(livery.secondary) > 0.55 ? '#111' : '#fff', 'Anton', 0.2);
  }, tRear, 48);
  rearDecal.meshes.forEach((m) => bodywork.add(m));
  decals.push(rearDecal);

  // jok panjang
  const seatShape = splineShape([[238, 262], [330, 257], [450, 267], [560, 279], [640, 286], [678, 299], [690, 324], [660, 346], [560, 330], [450, 316], [330, 302], [250, 294]]);
  bodywork.add(bodyPanel(seatShape, 0.21, 0.035, M.seat, tSeat));

  // stoplamp + behel
  const tl = new THREE.Mesh(new RoundedBoxGeometry(0.045, 0.075, 0.15, 3, 0.02), M.tail);
  tl.position.copy(P3(172, 308));
  tl.rotation.z = 0.5;
  bodywork.add(tl);
  for (const z of [-0.085, 0.085]) {
    const rail = new THREE.CatmullRomCurve3([P3(305, 300, z), P3(255, 268, z), P3(214, 250, z * 0.8), P3(205, 252, 0)]);
    bike.add(new THREE.Mesh(new THREE.TubeGeometry(rail, 24, 0.011, 8), M.chrome));
  }

  // spakbor belakang (hitam) & depan
  const mudShape = splineShape([[262, 420], [205, 432], [150, 466], [100, 508], [108, 522], [170, 494], [240, 456], [276, 440]]);
  bike.add(bodyPanel(mudShape, 0.09, 0.01, M.black));
  const fenderShape = splineShape([[1000, 352], [1080, 362], [1160, 378], [1228, 408], [1215, 421], [1150, 406], [1070, 399], [1000, 398]]);
  bike.add(bodyPanel(fenderShape, 0.11, 0.02, M.body, (x, y) => 0.75 + 0.25 * clamp01((0.75 - x) / 0.2)));

  return { decals, stinger, wF, wR };
}

// ------------------------------------------------------------
export function createViewer(container, opts = {}) {
  const state = {
    livery: opts.livery,
    number: opts.number || '07',
    label: (opts.label || 'RRHG').toUpperCase(),
    rpm: 0.12, throttle: false, sound: true, autoRotate: true, fairing: true,
  };
  const airCooled = /udara/i.test(opts.cooling || '');

  // ---------- renderer / scene ----------
  const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true });
  renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.05;
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  container.prepend(renderer.domElement);

  const scene = new THREE.Scene();
  const pmrem = new THREE.PMREMGenerator(renderer);
  scene.environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;

  const camera = new THREE.PerspectiveCamera(35, 1, 0.05, 60);
  camera.position.set(6, 3.5, 6);

  const controls = new OrbitControls(camera, renderer.domElement);
  controls.target.set(0, 0.42, 0);
  controls.enableDamping = true;
  controls.dampingFactor = 0.08;
  controls.enablePan = false;
  controls.minDistance = 1.4;
  controls.maxDistance = 12;
  controls.maxPolarAngle = Math.PI / 2 - 0.04;
  controls.autoRotate = true;
  controls.autoRotateSpeed = 1.1;

  // lights
  scene.add(new THREE.HemisphereLight(0xfff4e0, 0x1a1815, 0.5));
  const key = new THREE.DirectionalLight(0xffffff, 2.2);
  key.position.set(2.5, 4.5, 3);
  key.castShadow = true;
  key.shadow.mapSize.set(2048, 2048);
  Object.assign(key.shadow.camera, { left: -2, right: 2, top: 2, bottom: -2, near: 0.5, far: 12 });
  key.shadow.bias = -0.0004;
  key.shadow.normalBias = 0.025;
  key.shadow.radius = 4;
  scene.add(key);
  const rim = new THREE.DirectionalLight(0xff3a20, 1.6);
  rim.position.set(-3, 2, -3);
  scene.add(rim);
  const fill = new THREE.DirectionalLight(0x6f8cff, 0.6);
  fill.position.set(-2, 1, 3);
  scene.add(fill);

  // showroom turntable
  const table = new THREE.Mesh(
    new THREE.CylinderGeometry(1.45, 1.5, 0.04, 96),
    new THREE.MeshStandardMaterial({ color: 0x1b1a18, roughness: 0.55, metalness: 0.3 })
  );
  table.position.y = 0.02;
  table.receiveShadow = true;
  scene.add(table);
  const ring = new THREE.Mesh(
    new THREE.TorusGeometry(1.47, 0.008, 8, 160),
    new THREE.MeshBasicMaterial({ color: 0xffd400 })
  );
  ring.rotation.x = Math.PI / 2;
  ring.position.y = 0.041;
  scene.add(ring);
  const floor = new THREE.Mesh(new THREE.PlaneGeometry(30, 30), new THREE.ShadowMaterial({ opacity: 0.35 }));
  floor.rotation.x = -Math.PI / 2;
  floor.receiveShadow = true;
  scene.add(floor);

  // ---------- materials ----------
  const M = {
    body: new THREE.MeshPhysicalMaterial({ color: state.livery.body, metalness: 0.15, roughness: 0.32, clearcoat: 1, clearcoatRoughness: 0.06 }),
    wheel: new THREE.MeshPhysicalMaterial({ color: state.livery.wheel, metalness: 0.3, roughness: 0.3, clearcoat: 0.6 }),
    rubber: new THREE.MeshStandardMaterial({ color: 0x141414, roughness: 0.92 }),
    black: new THREE.MeshStandardMaterial({ color: 0x1c1c1c, roughness: 0.6, metalness: 0.3 }),
    seat: new THREE.MeshStandardMaterial({ color: 0x121212, roughness: 0.85 }),
    alu: new THREE.MeshStandardMaterial({ color: 0xc9c9c9, metalness: 0.85, roughness: 0.32 }),
    chrome: new THREE.MeshStandardMaterial({ color: 0xffffff, metalness: 1, roughness: 0.08 }),
    gold: new THREE.MeshStandardMaterial({ color: 0xd7a83a, metalness: 1, roughness: 0.22 }),
    engine: new THREE.MeshStandardMaterial({ color: 0x55534f, metalness: 0.7, roughness: 0.45 }),
    chamber: new THREE.MeshStandardMaterial({ color: 0x9c9a96, metalness: 1, roughness: 0.26 }),
    disc: new THREE.MeshStandardMaterial({ color: 0xb0b0b0, metalness: 1, roughness: 0.35 }),
    spring: new THREE.MeshStandardMaterial({ color: 0xffd400, metalness: 0.4, roughness: 0.35 }),
    red: new THREE.MeshStandardMaterial({ color: 0xd7141f, metalness: 0.3, roughness: 0.4 }),
    glass: new THREE.MeshPhysicalMaterial({ color: 0x1e2430, metalness: 0, roughness: 0.04, transparent: true, opacity: 0.5, clearcoat: 1 }),
    head: new THREE.MeshStandardMaterial({ color: 0xffffff, emissive: 0xfff1c4, emissiveIntensity: 1.4 }),
    tail: new THREE.MeshStandardMaterial({ color: 0xff2010, emissive: 0xff1000, emissiveIntensity: 1.2 }),
  };

  const bike = new THREE.Group();
  bike.position.y = 0.04;
  scene.add(bike);
  const bodywork = new THREE.Group(); // removable for "Lepas Bodi"
  bike.add(bodywork);

  function buildSport() {
  const R = 0.325; // wheel radius
  const FRONT = v3(0.7, R), REAR = v3(-0.68, R);
  const HEAD = v3(0.47, 0.98), PIVOT = v3(-0.12, 0.52);

  // ---------- wheels ----------
  function wheel(center, front) {
    const g = new THREE.Group();
    g.position.copy(center);
    const spin = new THREE.Group();
    g.add(spin);
    spin.add(new THREE.Mesh(new THREE.TorusGeometry(0.27, 0.056, 24, 72), M.rubber));
    spin.add(new THREE.Mesh(new THREE.TorusGeometry(0.222, 0.016, 12, 72), M.wheel));
    for (let i = 0; i < 3; i++) {
      const a = (i / 3) * Math.PI * 2;
      const sp = new THREE.Mesh(new RoundedBoxGeometry(0.2, 0.045, 0.03, 2, 0.01), M.wheel);
      sp.position.set(Math.cos(a) * 0.12, Math.sin(a) * 0.12, 0);
      sp.rotation.z = a;
      spin.add(sp);
    }
    const hub = new THREE.Mesh(new THREE.CylinderGeometry(0.045, 0.045, 0.13, 24), M.alu);
    hub.rotation.x = Math.PI / 2;
    spin.add(hub);
    const disc = new THREE.Mesh(new THREE.CylinderGeometry(front ? 0.15 : 0.11, front ? 0.15 : 0.11, 0.006, 48), M.disc);
    disc.rotation.x = Math.PI / 2;
    disc.position.z = front ? 0.06 : -0.06;
    spin.add(disc);
    if (!front) {
      const spr = new THREE.Mesh(new THREE.CylinderGeometry(0.1, 0.1, 0.012, 36), M.gold);
      spr.rotation.x = Math.PI / 2;
      spr.position.z = 0.07;
      spin.add(spr);
    }
    const cal = new THREE.Mesh(new RoundedBoxGeometry(0.08, 0.05, 0.04, 2, 0.01), M.gold);
    cal.position.set(front ? -0.12 : 0.06, front ? 0.08 : 0.08, front ? 0.075 : -0.075);
    cal.rotation.z = front ? 0.6 : -0.5;
    g.add(cal);
    bike.add(g);
    return { g, spin };
  }
  const wF = wheel(FRONT, true);
  const wR = wheel(REAR, false);

  // front fender
  const fender = new THREE.Mesh(new THREE.TorusGeometry(0.33, 0.022, 10, 32, 1.25), M.body);
  fender.rotation.z = Math.PI / 2 - 0.2 - 0.625;
  fender.scale.z = 3.2;
  wF.g.add(fender);

  // ---------- fork ----------
  const forkDir = HEAD.clone().sub(FRONT);
  for (const z of [-0.085, 0.085]) {
    const a = v3(FRONT.x, FRONT.y, z);
    const mid = a.clone().add(forkDir.clone().multiplyScalar(0.5));
    const top = a.clone().add(forkDir.clone().multiplyScalar(1.06));
    bike.add(rod(a, mid, 0.032, M.black));
    bike.add(rod(mid.clone().sub(forkDir.clone().multiplyScalar(0.04)), top, 0.022, M.gold));
  }
  for (const t of [0.72, 1.02]) {
    const yoke = new THREE.Mesh(new RoundedBoxGeometry(0.08, 0.03, 0.24, 2, 0.01), M.alu);
    yoke.position.copy(FRONT.clone().add(forkDir.clone().multiplyScalar(t)));
    yoke.rotation.z = Math.atan2(forkDir.x, forkDir.y) * -1 + 0.0;
    bike.add(yoke);
  }
  // clip-ons
  for (const s of [-1, 1]) {
    const a = v3(HEAD.x - 0.01, HEAD.y + 0.02, s * 0.1);
    const b = v3(HEAD.x - 0.09, HEAD.y + 0.0, s * 0.3);
    bike.add(rod(a, b, 0.012, M.black));
    bike.add(rod(b.clone().lerp(a, 0.35), b, 0.019, M.rubber));
  }

  // ---------- frame (twin spar) ----------
  for (const z of [-0.13, 0.13]) {
    const spar = new THREE.CatmullRomCurve3([v3(HEAD.x, HEAD.y - 0.02, z * 0.5), v3(0.3, 0.88, z), v3(0.02, 0.76, z), v3(PIVOT.x, PIVOT.y, z)]);
    bike.add(new THREE.Mesh(new THREE.TubeGeometry(spar, 40, 0.036, 12), M.alu));
    // subframe
    bike.add(rod(v3(0.0, 0.8, z * 0.8), v3(-0.62, 0.93, z * 0.45), 0.014, M.black));
    bike.add(rod(v3(PIVOT.x, PIVOT.y + 0.05, z * 0.9), v3(-0.45, 0.86, z * 0.5), 0.012, M.black));
    // swingarm
    bike.add(rod(v3(PIVOT.x, PIVOT.y, z * 0.85), v3(REAR.x, REAR.y, z * 0.78), 0.03, M.alu));
    // footpegs
    bike.add(rod(v3(-0.2, 0.46, z * 0.9), v3(-0.2, 0.46, z * 1.7), 0.011, M.chrome));
  }
  bike.add(rod(v3(PIVOT.x, PIVOT.y, -0.14), v3(PIVOT.x, PIVOT.y, 0.14), 0.03, M.black));
  bike.add(rod(v3(-0.35, 0.46, -0.1), v3(-0.35, 0.46, 0.1), 0.02, M.alu));
  // rear shock
  const sA = v3(-0.06, 0.8, 0), sB = v3(-0.3, 0.47, 0);
  bike.add(rod(sA, sB, 0.014, M.chrome));
  bike.add(rod(sA.clone().lerp(sB, 0.15), sA.clone().lerp(sB, 0.75), 0.032, M.spring, 18));
  // chain
  for (const dy of [0.065, -0.065]) bike.add(rod(v3(0.02, 0.4 + dy * 0.6, 0.075), v3(REAR.x, REAR.y + dy * 1.5, 0.075), 0.007, M.black, 6));

  // ---------- engine ----------
  const crank = new THREE.Mesh(new RoundedBoxGeometry(0.36, 0.24, 0.24, 3, 0.05), M.engine);
  crank.position.set(0.05, 0.4, 0);
  bike.add(crank);
  const clutch = new THREE.Mesh(new THREE.CylinderGeometry(0.1, 0.1, 0.04, 36), M.alu);
  clutch.rotation.x = Math.PI / 2;
  clutch.position.set(0.0, 0.39, 0.13);
  bike.add(clutch);
  const magneto = clutch.clone();
  magneto.scale.set(0.8, 1, 0.8);
  magneto.position.z = -0.13;
  bike.add(magneto);
  const cyl = new THREE.Group();
  cyl.position.set(0.17, 0.56, 0);
  cyl.rotation.z = -0.38;
  bike.add(cyl);
  cyl.add(new THREE.Mesh(new RoundedBoxGeometry(0.15, 0.2, 0.15, 2, 0.02), M.engine));
  const headTop = new THREE.Mesh(new RoundedBoxGeometry(0.17, 0.06, 0.17, 2, 0.02), M.alu);
  headTop.position.y = 0.12;
  cyl.add(headTop);
  if (airCooled) {
    for (let i = 0; i < 6; i++) {
      const fin = new THREE.Mesh(new THREE.BoxGeometry(0.21, 0.008, 0.21), M.alu);
      fin.position.y = -0.07 + i * 0.03;
      cyl.add(fin);
    }
  }
  const plug = rod(v3(0, 0.15, 0), v3(0, 0.2, 0), 0.008, M.chrome);
  cyl.add(plug);
  // carb + airbox
  const carb = rod(v3(0.06, 0.62, 0), v3(-0.1, 0.66, 0), 0.03, M.alu);
  bike.add(carb);
  // radiator (liquid cooled)
  if (!airCooled) {
    const rad = new THREE.Mesh(new RoundedBoxGeometry(0.04, 0.26, 0.3, 2, 0.01), M.black);
    rad.position.set(0.34, 0.62, 0);
    rad.rotation.z = -0.3;
    bike.add(rad);
  }

  // ---------- expansion chamber (the soul) ----------
  const chamberPath = new THREE.CatmullRomCurve3([
    v3(0.25, 0.53, 0.0), v3(0.35, 0.44, 0.0), v3(0.37, 0.27, 0.03), v3(0.25, 0.135, 0.06),
    v3(0.0, 0.12, 0.09), v3(-0.27, 0.16, 0.13), v3(-0.44, 0.3, 0.165), v3(-0.52, 0.44, 0.175),
  ]);
  const rFn = (t) =>
    t < 0.12 ? 0.024 + (t / 0.12) * 0.006
    : t < 0.42 ? 0.03 + ((t - 0.12) / 0.3) * 0.042
    : t < 0.62 ? 0.072
    : t < 0.85 ? 0.072 - ((t - 0.62) / 0.23) * 0.05
    : 0.022;
  bike.add(new THREE.Mesh(chamberGeo(chamberPath, rFn), M.chamber));
  const silA = v3(-0.5, 0.43, 0.175), silB = v3(-0.86, 0.62, 0.175);
  bike.add(rod(silA, silB, 0.046, M.black, 24));
  const cap = rod(silB.clone().lerp(silA, 0.05), silB, 0.05, M.chrome, 24);
  bike.add(cap);
  const STINGER = silB.clone().add(silB.clone().sub(silA).normalize().multiplyScalar(0.03));

  // ---------- tank ----------
  const tank = new THREE.Mesh(new THREE.SphereGeometry(1, 48, 32), M.body);
  tank.scale.set(0.27, 0.12, 0.17);
  tank.position.set(0.2, 1.0, 0);
  tank.rotation.z = -0.12;
  bodywork.add(tank);
  const fcap = new THREE.Mesh(new THREE.CylinderGeometry(0.035, 0.035, 0.015, 24), M.alu);
  fcap.position.set(0.22, 1.12, 0);
  bodywork.add(fcap);

  // ---------- fairing ----------
  const fairShape = shapeFrom((s) => {
    s.moveTo(0.33, 0.3);
    s.lineTo(0.36, 0.55);
    s.lineTo(0.42, 0.62);
    s.lineTo(0.6, 0.72);
    s.quadraticCurveTo(0.86, 0.72, 0.9, 0.84);
    s.quadraticCurveTo(0.88, 0.97, 0.7, 1.03);
    s.lineTo(0.52, 1.05);
    s.lineTo(0.4, 0.94);
    s.quadraticCurveTo(0.28, 0.8, 0.18, 0.7);
    s.lineTo(0.02, 0.52);
    s.lineTo(-0.1, 0.4);
    s.lineTo(-0.08, 0.26);
    s.quadraticCurveTo(0.1, 0.2, 0.3, 0.22);
    s.quadraticCurveTo(0.35, 0.24, 0.33, 0.3);
  });
  const FD = 0.3, FB = 0.032;
  bodywork.add(extrude(fairShape, FD, FB, M.body));
  const fairDecal = makeDecal(fairShape, FD / 2 + FB, ({ poly, text, ctx, X, Y, S, livery, number, label }) => {
    const ink = lum(livery.body) > 0.55 ? '#111' : '#fff';
    poly([[-0.2, 0.1], [0.5, 0.1], [0.5, 0.285], [-0.2, 0.33]], livery.accent);
    poly([[0.02, 0.29], [0.2, 0.29], [0.6, 1.1], [0.42, 1.1]], livery.secondary);
    poly([[0.22, 0.29], [0.27, 0.29], [0.67, 1.1], [0.62, 1.1]], livery.accent);
    // number board
    ctx.fillStyle = '#f6f3ea';
    ctx.beginPath();
    ctx.ellipse(X(0.745), Y(0.86), 0.075 * S, 0.068 * S, 0, 0, Math.PI * 2);
    ctx.fill();
    text(number, 0.745, 0.858, 0.1, '#111');
    text('RRHG', 0.08, 0.43, 0.075, ink, 'Anton', -0.75);
    text('2-STROKE', 0.3, 0.255, 0.032, lum(livery.accent) > 0.55 ? '#111' : '#fff', 'Space Grotesk');
    text(label, 0.6, 0.67, 0.035, ink, 'Anton', -0.16);
  });
  fairDecal.meshes.forEach((m) => bodywork.add(m));

  // windscreen
  const screen = extrude(
    shapeFrom((s) => { s.moveTo(0.52, 1.04); s.lineTo(0.7, 1.02); s.quadraticCurveTo(0.66, 1.14, 0.55, 1.17); s.lineTo(0.49, 1.1); }),
    0.22, 0.01, M.glass
  );
  bodywork.add(screen);
  // headlights
  for (const z of [-0.075, 0.075]) {
    const hl = new THREE.Mesh(new THREE.CylinderGeometry(0.036, 0.036, 0.03, 24), M.head);
    hl.rotation.z = Math.PI / 2;
    hl.position.set(0.885, 0.85, z);
    bodywork.add(hl);
  }
  // mirrors
  for (const s of [-1, 1]) {
    bodywork.add(rod(v3(0.62, 0.98, s * 0.17), v3(0.6, 1.05, s * 0.25), 0.007, M.black));
    const mir = new THREE.Mesh(new RoundedBoxGeometry(0.05, 0.04, 0.09, 2, 0.012), M.body);
    mir.position.set(0.6, 1.06, s * 0.27);
    bodywork.add(mir);
  }

  // ---------- tail + seat ----------
  const tailShape = shapeFrom((s) => {
    s.moveTo(0.0, 0.78);
    s.lineTo(-0.1, 0.92);
    s.lineTo(-0.72, 1.02);
    s.quadraticCurveTo(-0.83, 1.02, -0.82, 0.96);
    s.lineTo(-0.5, 0.8);
  });
  const TD = 0.19, TB = 0.025;
  bodywork.add(extrude(tailShape, TD, TB, M.body));
  const tailDecal = makeDecal(tailShape, TD / 2 + TB, ({ poly, text, livery, number }) => {
    poly([[-0.05, 0.86], [-0.82, 0.975], [-0.82, 0.945], [-0.05, 0.83]], livery.secondary);
    text(number, -0.6, 0.9, 0.06, lum(livery.body) > 0.55 ? '#111' : '#fff');
  });
  tailDecal.meshes.forEach((m) => bodywork.add(m));
  const seat = extrude(
    shapeFrom((s) => { s.moveTo(-0.02, 0.95); s.quadraticCurveTo(-0.06, 1.0, -0.14, 0.99); s.lineTo(-0.46, 1.035); s.lineTo(-0.47, 0.975); s.lineTo(-0.1, 0.91); }),
    0.2, 0.02, M.seat
  );
  bodywork.add(seat);
  const tl = new THREE.Mesh(new RoundedBoxGeometry(0.03, 0.04, 0.13, 2, 0.01), M.tail);
  tl.position.set(-0.815, 0.985, 0);
  bodywork.add(tl);
  return { decals: [fairDecal, tailDecal], stinger: STINGER, wF, wR };
  }

  const built = opts.model === 'underbone' ? buildUnderbone({ bike, bodywork, M, airCooled }) : buildSport();
  const { wF, wR } = built;
  const STINGER = built.stinger;

  bike.traverse((o) => { if (o.isMesh && !o.material.transparent) { o.castShadow = true; o.receiveShadow = true; } });

  // ---------- livery ----------
  function paintAll() {
    const o = { number: state.number, label: state.label, brand: (opts.brand || 'RRHG').toUpperCase() };
    built.decals.forEach((d) => d.paint(state.livery, o));
  }
  function setLivery(l) {
    state.livery = l;
    M.body.color.set(l.body);
    M.wheel.color.set(l.wheel);
    paintAll();
  }
  setLivery(state.livery);
  if (document.fonts) document.fonts.ready.then(() => Promise.all(['400 60px Anton', '600 30px "Space Grotesk"'].map((f) => document.fonts.load(f)))).then(paintAll);

  // ---------- smoke (asap biru 2-tak) ----------
  const smokeTex = (() => {
    const c = document.createElement('canvas');
    c.width = c.height = 128;
    const g = c.getContext('2d');
    const gr = g.createRadialGradient(64, 64, 0, 64, 64, 64);
    gr.addColorStop(0, 'rgba(255,255,255,.9)');
    gr.addColorStop(0.4, 'rgba(255,255,255,.35)');
    gr.addColorStop(1, 'rgba(255,255,255,0)');
    g.fillStyle = gr;
    g.fillRect(0, 0, 128, 128);
    const t = new THREE.CanvasTexture(c);
    t.colorSpace = THREE.SRGBColorSpace;
    return t;
  })();
  const puffs = [];
  for (let i = 0; i < 90; i++) {
    const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: smokeTex, color: 0xc9d4ff, transparent: true, opacity: 0, depthWrite: false }));
    s.visible = false;
    s.userData = { life: 0, max: 1, vel: new THREE.Vector3() };
    scene.add(s);
    puffs.push(s);
  }
  let puffIdx = 0, emitAcc = 0;
  const stingerWorld = new THREE.Vector3();
  function emit(power) {
    const p = puffs[puffIdx++ % puffs.length];
    bike.localToWorld(stingerWorld.copy(STINGER));
    p.position.copy(stingerWorld);
    p.userData.life = 0;
    p.userData.max = 1.4 + Math.random() * 1.2;
    p.userData.vel.set(-0.35 - power * 1.4 - Math.random() * 0.3, 0.12 + Math.random() * 0.25, (Math.random() - 0.3) * 0.25);
    p.userData.s0 = 0.06 + power * 0.06;
    p.visible = true;
  }

  // ---------- engine sound (synth) ----------
  let audio = null;
  function initAudio() {
    if (audio) return;
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return;
    const ac = new AC();
    const master = ac.createGain();
    master.gain.value = 0;
    const shaper = ac.createWaveShaper();
    const curve = new Float32Array(1024);
    for (let i = 0; i < 1024; i++) { const x = (i / 1023) * 2 - 1; curve[i] = Math.tanh(x * 3.2); }
    shaper.curve = curve;
    const lp = ac.createBiquadFilter();
    lp.type = 'lowpass'; lp.Q.value = 6; lp.frequency.value = 900;
    const o1 = ac.createOscillator(); o1.type = 'sawtooth';
    const o2 = ac.createOscillator(); o2.type = 'square';
    const g1 = ac.createGain(); g1.gain.value = 0.5;
    const g2 = ac.createGain(); g2.gain.value = 0.22;
    const nb = ac.createBuffer(1, ac.sampleRate * 2, ac.sampleRate);
    const d = nb.getChannelData(0);
    for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
    const ns = ac.createBufferSource(); ns.buffer = nb; ns.loop = true;
    const bp = ac.createBiquadFilter(); bp.type = 'bandpass'; bp.frequency.value = 1400; bp.Q.value = 0.8;
    const ng = ac.createGain(); ng.gain.value = 0.18;
    o1.connect(g1).connect(shaper);
    o2.connect(g2).connect(shaper);
    ns.connect(bp).connect(ng).connect(shaper);
    shaper.connect(lp).connect(master).connect(ac.destination);
    o1.start(); o2.start(); ns.start();
    audio = { ac, master, lp, o1, o2 };
  }
  // HP: suara web baru boleh jalan setelah sentuhan selesai (touchend/click).
  // Dipanggil dari setiap sentuhan di halaman, jadi saat tombol GAS ditekan audio sudah "terbuka".
  function unlockAudio() {
    initAudio();
    if (!audio) return;
    try { if (navigator.audioSession) navigator.audioSession.type = 'playback'; } catch (e) {} // iPhone: tetap bunyi walau mode senyap
    if (audio.ac.state !== 'running') audio.ac.resume().catch(() => {});
    if (!audio.unlocked) {
      const b = audio.ac.createBuffer(1, 1, 22050); // buffer hening 1 sampel untuk membuka audio iOS
      const src = audio.ac.createBufferSource();
      src.buffer = b;
      src.connect(audio.ac.destination);
      src.start(0);
      audio.unlocked = true;
    }
  }
  function updateAudio() {
    if (!audio) return;
    const { ac, master, lp, o1, o2 } = audio;
    const t = ac.currentTime, r = state.rpm;
    const f = 28 + r * 230;
    o1.frequency.setTargetAtTime(f, t, 0.03);
    o2.frequency.setTargetAtTime(f * 2.01, t, 0.03);
    lp.frequency.setTargetAtTime(500 + r * 3800, t, 0.05);
    const vol = state.sound ? clamp((r - 0.14) / 0.86) * 0.22 : 0;
    master.gain.setTargetAtTime(vol, t, 0.06);
  }

  // ---------- camera views ----------
  const VIEWS = { three: v3(1, 0.42, 1), side: v3(0.02, 0.12, 1), front: v3(1, 0.18, 0.02), top: v3(0.02, 1, 0.01) };
  let tween = null;
  function viewDistance() {
    const tanH = Math.tan(THREE.MathUtils.degToRad(camera.fov / 2));
    return Math.max(3.9, 1.5 / (tanH * camera.aspect));
  }
  function setView(name) {
    const dir = (VIEWS[name] || VIEWS.three).clone().normalize();
    const to = controls.target.clone().add(dir.multiplyScalar(viewDistance()));
    tween = { from: camera.position.clone(), to, t: 0, dur: 1.0 };
  }

  // ---------- resize ----------
  function resize() {
    const w = container.clientWidth, h = container.clientHeight;
    if (!w || !h) return;
    renderer.setSize(w, h, false);
    camera.aspect = w / h;
    camera.updateProjectionMatrix();
  }
  new ResizeObserver(resize).observe(container);
  resize();
  setView('three');
  tween.dur = 2.2; // intro swoop

  // ---------- loop ----------
  let visible = true;
  new IntersectionObserver(([e]) => (visible = e.isIntersecting)).observe(container);
  const clock = new THREE.Clock();
  const IDLE = 0.12;
  renderer.setAnimationLoop(() => {
    const dt = Math.min(clock.getDelta(), 0.05);
    if (!visible) return;
    const time = clock.elapsedTime;

    // rpm physics
    if (state.throttle) state.rpm += (1 - state.rpm) * dt * 2.4 + Math.sin(time * 40) * 0.004;
    else state.rpm += (IDLE - state.rpm) * dt * 1.7;
    state.rpm = clamp(state.rpm, 0, 1);
    opts.onRpm && opts.onRpm(state.rpm);
    updateAudio();

    // rear wheel spins on the stand, bike vibrates
    wR.spin.rotation.z -= dt * Math.max(0, state.rpm - IDLE) * 40;
    const vib = 0.0006 + state.rpm * 0.0022;
    bike.position.y = 0.04 + Math.sin(time * (60 + state.rpm * 90)) * vib;
    bike.rotation.x = Math.sin(time * (47 + state.rpm * 70)) * vib * 0.6;

    // smoke: idle putt-putt + big clouds when revving
    emitAcc += dt * (2 + state.rpm * state.rpm * 45);
    while (emitAcc > 1) { emit(state.rpm); emitAcc -= 1; }
    for (const p of puffs) {
      if (!p.visible) continue;
      const u = p.userData;
      u.life += dt;
      const k = u.life / u.max;
      if (k >= 1) { p.visible = false; continue; }
      u.vel.multiplyScalar(1 - dt * 0.9);
      u.vel.y += dt * 0.08;
      p.position.addScaledVector(u.vel, dt);
      const sc = u.s0 + k * 0.9;
      p.scale.set(sc, sc, sc);
      p.material.opacity = Math.sin(Math.min(1, k * 4) * Math.PI / 2) * (1 - k) * 0.42;
    }

    // camera tween
    if (tween) {
      tween.t += dt / tween.dur;
      const e = 1 - Math.pow(1 - clamp(tween.t), 3);
      camera.position.lerpVectors(tween.from, tween.to, e);
      if (tween.t >= 1) tween = null;
    }
    controls.autoRotate = state.autoRotate && !tween;
    controls.update();
    renderer.render(scene, camera);
  });

  return {
    setLivery,
    setView,
    resize,
    throttle(on) {
      if (on) unlockAudio();
      state.throttle = on;
    },
    unlockAudio,
    toggleAutoRotate() { return (state.autoRotate = !state.autoRotate); },
    toggleSound() { return (state.sound = !state.sound); },
    toggleFairing() { state.fairing = !state.fairing; bodywork.visible = state.fairing; return !state.fairing; },
  };
}
