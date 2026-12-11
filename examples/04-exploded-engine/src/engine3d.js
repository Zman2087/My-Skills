// A generic 60-degree V12, built in code with three.js, and the scroll story around it.
// Bundled to ../assets/engine3d.js with `npm run build`. Without WebGL, Motion or with reduced motion the page keeps
// its static version (stills and text) and this file does nothing.
import * as THREE from "three";
import { RoomEnvironment } from "three/examples/jsm/environments/RoomEnvironment.js";
import { RoundedBoxGeometry } from "three/examples/jsm/geometries/RoundedBoxGeometry.js";

const D2R = Math.PI / 180;
const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
const seg = (p, a, b) => clamp((p - a) / (b - a), 0, 1);
const ease = (t) => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2);
const smooth = (p, a, b) => ease(seg(p, a, b));
const lerp = (a, b, t) => a + (b - a) * t;

// ---------- Geometry of the engine (metres) ----------
const G = { pitch: 0.105, stroke: 0.074, rod: 0.145, deck: 0.262, bank: 30 * D2R, stagger: 0.011 };
G.r = G.stroke / 2;
const THROWS = [0, 240, 120, 120, 240, 0].map((d) => d * D2R); // six throws, 120 degrees apart, mirror-symmetric
const SIDES = [-1, 1]; // -1 = left bank (z < 0), +1 = right bank
const axisOf = (s) => new THREE.Vector3(0, Math.cos(G.bank), s * Math.sin(G.bank));
const outOf = (s) => new THREE.Vector3(0, -Math.sin(G.bank), s * Math.cos(G.bank));
const xOf = (i, s) => (i - 2.5) * G.pitch + s * G.stagger;
const Y = new THREE.Vector3(0, 1, 0);

function textures() {
  const make = (w, h, draw) => { const c = document.createElement("canvas"); c.width = w; c.height = h; draw(c.getContext("2d"), w, h); return c; };
  const crinkle = new THREE.CanvasTexture(make(256, 256, (g, w, h) => {
    const img = g.createImageData(w, h);
    for (let i = 0; i < img.data.length; i += 4) { const v = 120 + Math.random() * 135; img.data[i] = img.data[i + 1] = img.data[i + 2] = v; img.data[i + 3] = 255; }
    g.putImageData(img, 0, 0);
  }));
  crinkle.wrapS = crinkle.wrapT = THREE.RepeatWrapping; crinkle.repeat.set(8, 2);
  const carbon = new THREE.CanvasTexture(make(64, 64, (g) => {
    for (let y = 0; y < 4; y++) for (let x = 0; x < 4; x++) {
      const along = (x + y) % 2 === 0, grd = along ? g.createLinearGradient(x * 16, 0, x * 16 + 16, 0) : g.createLinearGradient(0, y * 16, 0, y * 16 + 16);
      grd.addColorStop(0, "#151619"); grd.addColorStop(0.5, along ? "#3a3d43" : "#2b2e33"); grd.addColorStop(1, "#151619");
      g.fillStyle = grd; g.fillRect(x * 16, y * 16, 16, 16);
    }
  }));
  carbon.colorSpace = THREE.SRGBColorSpace; carbon.wrapS = carbon.wrapT = THREE.RepeatWrapping; carbon.repeat.set(18, 5);
  return { crinkle, carbon };
}

function materials(tex, cutPlane) {
  const std = (o) => new THREE.MeshStandardMaterial(o);
  const M = {
    cast: std({ color: 0x55595f, metalness: 0.6, roughness: 0.62 }),
    alu: std({ color: 0x7d8288, metalness: 0.85, roughness: 0.38 }),
    polished: std({ color: 0xc4c8cc, metalness: 1, roughness: 0.16 }),
    steel: std({ color: 0x8e9297, metalness: 1, roughness: 0.3 }),
    dark: std({ color: 0x4b4f55, metalness: 0.9, roughness: 0.4 }),
    black: std({ color: 0x141518, metalness: 0.2, roughness: 0.55 }),
    rubber: std({ color: 0x18191b, metalness: 0, roughness: 0.85 }),
    red: new THREE.MeshPhysicalMaterial({ color: 0x7c0911, metalness: 0.25, roughness: 0.5, roughnessMap: tex.crinkle, clearcoat: 0.25, clearcoatRoughness: 0.4 }),
    carbon: new THREE.MeshPhysicalMaterial({ map: tex.carbon, color: 0xb8bcc4, metalness: 0.4, roughness: 0.35, clearcoat: 1, clearcoatRoughness: 0.05 }),
    header: std({ vertexColors: true, metalness: 1, roughness: 0.3 }),
  };
  // Housings can be cut open: the cut side shows the dark inside of the casting.
  const cutable = (m) => {
    const c = m.clone();
    c.side = THREE.DoubleSide; c.clippingPlanes = [cutPlane]; c.clipShadows = true;
    c.onBeforeCompile = (sh) => { sh.fragmentShader = sh.fragmentShader.replace("#include <dithering_fragment>", "#include <dithering_fragment>\n if (!gl_FrontFacing) gl_FragColor = vec4(0.075, 0.078, 0.086, 1.0);"); };
    return c;
  };
  for (const k of ["cast", "alu", "red", "carbon", "black", "polished", "steel", "dark", "header"]) M[k + "Cut"] = cutable(M[k]);
  return M;
}

const at = (o, x, y, z) => { o.position.set(x, y, z); return o; };
const rbox = (w, h, d, m, r = 0.008) => new THREE.Mesh(new RoundedBoxGeometry(w, h, d, 3, Math.min(r, w / 2.2, h / 2.2, d / 2.2)), m);
const cylX = (r, len, m, seg = 32) => { const g = new THREE.CylinderGeometry(r, r, len, seg); g.rotateZ(Math.PI / 2); return new THREE.Mesh(g, m); };
const cylY = (r, len, m, seg = 32) => new THREE.Mesh(new THREE.CylinderGeometry(r, r, len, seg), m);
const onBank = (mesh, s, dist, perp = 0) => { mesh.rotation.x = s * G.bank; mesh.position.copy(axisOf(s).multiplyScalar(dist)).addScaledVector(outOf(s), perp); return mesh; };

function headerTube(points, radius) {
  const curve = new THREE.CatmullRomCurve3(points, false, "centripetal");
  const tubular = 64, radial = 14, geo = new THREE.TubeGeometry(curve, tubular, radius, radial, false);
  const col = new Float32Array(geo.attributes.position.count * 3);
  const stops = [[0, [0.62, 0.4, 0.2]], [0.2, [0.3, 0.27, 0.45]], [0.45, [0.55, 0.57, 0.6]], [1, [0.6, 0.62, 0.65]]];
  for (let i = 0; i <= tubular; i++) {
    const t = i / tubular; let k = 0; while (k < stops.length - 2 && t > stops[k + 1][0]) k++;
    const [t0, c0] = stops[k], [t1, c1] = stops[k + 1], f = clamp((t - t0) / (t1 - t0), 0, 1);
    for (let j = 0; j <= radial; j++) { const o = (i * (radial + 1) + j) * 3; for (let c = 0; c < 3; c++) col[o + c] = lerp(c0[c], c1[c], f); }
  }
  geo.setAttribute("color", new THREE.BufferAttribute(col, 3));
  return geo;
}

function gear(r, thick, teeth, m) {
  const g = new THREE.Group();
  g.add(cylX(r * 0.9, thick, m, 48));
  const tooth = new THREE.BoxGeometry(thick, r * 0.16, r * 0.12);
  const inst = new THREE.InstancedMesh(tooth, m, teeth), d = new THREE.Object3D();
  for (let k = 0; k < teeth; k++) { const a = (k / teeth) * Math.PI * 2; d.position.set(0, Math.cos(a) * r * 0.95, Math.sin(a) * r * 0.95); d.rotation.set(a, 0, 0); d.updateMatrix(); inst.setMatrixAt(k, d.matrix); }
  g.add(inst);
  return g;
}

// ---------- Build ----------
function buildEngine(M) {
  const root = new THREE.Group();
  const parts = {};
  const part = (name, offset, rot, anchor) => { const g = new THREE.Group(); g.name = name; root.add(g); parts[name] = { group: g, offset, rot, anchor }; return g; };

  // Block: crankcase, two cylinder banks, ribs and mounts. Never moves.
  const block = part("block", new THREE.Vector3(), new THREE.Euler(), new THREE.Vector3(0.05, 0.02, -0.16));
  block.add(at(rbox(0.74, 0.18, 0.3, M.castCut, 0.02), 0, 0.01, 0));
  for (const s of SIDES) {
    block.add(onBank(rbox(0.72, 0.2, 0.14, M.castCut, 0.012), s, 0.16));
    for (let k = 0; k < 5; k++) { const rib = rbox(0.012, 0.15, 0.02, M.castCut, 0.004); rib.position.set(-0.28 + k * 0.14, 0.0, s * 0.155); block.add(rib); }
    const mount = rbox(0.09, 0.05, 0.06, M.darkCut, 0.01); mount.position.set(0.05, -0.02, s * 0.18); block.add(mount);
  }

  // Heads, cams, cam covers, one set per bank.
  const camShafts = [];
  for (const s of SIDES) {
    const side = s < 0 ? "L" : "R", ax = axisOf(s);
    const head = part("heads" + side, ax.clone().multiplyScalar(0.3), new THREE.Euler(s * 4 * D2R, 0, 0), new THREE.Vector3(0.36, 0, 0));
    head.add(onBank(rbox(0.72, 0.075, 0.165, M.aluCut, 0.01), s, G.deck + 0.0375));
    for (let i = 0; i < 6; i++) { // valve springs, visible when the cams come off
      for (const v of [-0.02, 0.02]) for (const p of [-0.036, 0.036]) {
        const spring = onBank(cylY(0.008, 0.022, M.steel, 12), s, G.deck + 0.085, p); spring.position.x = xOf(i, s) + v; head.add(spring);
      }
    }
    const cams = part("cams" + side, ax.clone().multiplyScalar(0.46), new THREE.Euler(s * 6 * D2R, 0, 0), new THREE.Vector3(0.38, 0, 0));
    for (const p of [-0.036, 0.036]) {
      const holder = new THREE.Group(); holder.position.copy(ax.clone().multiplyScalar(G.deck + 0.105)).addScaledVector(outOf(s), p); cams.add(holder);
      const shaft = new THREE.Group(); holder.add(shaft);
      shaft.add(cylX(0.01, 0.7, M.polished, 20));
      const lobeShape = new THREE.Shape(); lobeShape.absarc(0, 0, 0.016, 0.35 * Math.PI, 1.65 * Math.PI, false); lobeShape.absarc(0.014, 0, 0.008, -0.45 * Math.PI, 0.45 * Math.PI, false);
      const lobeGeo = new THREE.ExtrudeGeometry(lobeShape, { depth: 0.014, bevelEnabled: true, bevelSize: 0.001, bevelThickness: 0.001, curveSegments: 18 });
      lobeGeo.translate(0, 0, -0.007); lobeGeo.rotateY(Math.PI / 2);
      for (let i = 0; i < 6; i++) for (const v of [-0.02, 0.02]) {
        const lobe = new THREE.Mesh(lobeGeo, M.polished); lobe.position.x = xOf(i, s) + v; lobe.rotation.x = THROWS[i] + (p > 0 ? 1.2 : 0); shaft.add(lobe);
      }
      const cg = gear(0.04, 0.012, 36, M.steel); cg.position.x = 0.37; shaft.add(cg);
      camShafts.push({ shaft, dir: 1 });
    }
    const cover = part("covers" + side, ax.clone().multiplyScalar(0.62), new THREE.Euler(s * 11 * D2R, 0, 0), new THREE.Vector3(0.3, 0, 0));
    cover.add(onBank(rbox(0.7, 0.06, 0.155, M.redCut, 0.022), s, G.deck + 0.105));
    for (const p of [-0.05, 0.05]) { const fin = onBank(rbox(0.62, 0.012, 0.008, M.redCut, 0.003), s, G.deck + 0.14, p); cover.add(fin); }
    const coilRail = onBank(rbox(0.6, 0.012, 0.03, M.blackCut, 0.005), s, G.deck + 0.142); cover.add(coilRail);
    for (let i = 0; i < 6; i++) {
      const coil = onBank(cylY(0.013, 0.03, M.blackCut, 20), s, G.deck + 0.158); coil.position.x = xOf(i, s); cover.add(coil);
      for (const p of [-0.068, 0.068]) { const bolt = onBank(cylY(0.0045, 0.008, M.steelCut, 10), s, G.deck + 0.137, p); bolt.position.x = xOf(i, s); cover.add(bolt); }
    }
  }

  // Intake: carbon airbox in the valley, twelve polished trumpets, twelve runners down to the heads.
  const intake = part("intake", new THREE.Vector3(0, 0.55, 0), new THREE.Euler(0, 0, -5 * D2R), new THREE.Vector3(0.32, 0.5, 0));
  const plenumY = 0.43;
  intake.add(at(rbox(0.64, 0.075, 0.2, M.carbonCut, 0.03), 0, plenumY, 0));
  const trumpetProfile = [[0.0165, 0], [0.0165, 0.04], [0.019, 0.055], [0.026, 0.068], [0.032, 0.075], [0.034, 0.079], [0.031, 0.081]].map(([r, y]) => new THREE.Vector2(r, y));
  const trumpetGeo = new THREE.LatheGeometry(trumpetProfile, 40);
  for (const s of SIDES) for (let i = 0; i < 6; i++) {
    const t = new THREE.Mesh(trumpetGeo, M.polishedCut); t.position.set(xOf(i, s), plenumY + 0.03, s * 0.05); intake.add(t);
    const port = axisOf(s).multiplyScalar(G.deck + 0.04).addScaledVector(outOf(s), -0.085); port.x = xOf(i, s);
    const runner = new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3([port, new THREE.Vector3(xOf(i, s), port.y + 0.04, port.z * 0.55), new THREE.Vector3(xOf(i, s), plenumY - 0.03, s * 0.05)]), 24, 0.0125, 12), M.aluCut);
    intake.add(runner);
  }

  // Exhaust headers: six pipes per bank into one collector, heat-tinted near the ports.
  for (const s of SIDES) {
    const side = s < 0 ? "L" : "R";
    const hd = part("headers" + side, outOf(s).multiplyScalar(0.32).add(new THREE.Vector3(0, -0.08, 0)), new THREE.Euler(-s * 9 * D2R, 0, 0), new THREE.Vector3(0.2, 0.05, s * 0.3));
    const merge = new THREE.Vector3(-0.24, -0.1, s * 0.26);
    for (let i = 0; i < 6; i++) {
      const port = axisOf(s).multiplyScalar(G.deck + 0.035).addScaledVector(outOf(s), 0.085); port.x = xOf(i, s);
      const a = port.clone().addScaledVector(outOf(s), 0.06);
      const b = new THREE.Vector3(xOf(i, s) - 0.03, 0.06, s * (0.3 + 0.008 * (i % 2)));
      const c = new THREE.Vector3(lerp(xOf(i, s), merge.x, 0.6), -0.07, s * (0.285 - 0.01 * (i % 3)));
      hd.add(new THREE.Mesh(headerTube([port, a, b, c, merge.clone()], 0.0155), M.headerCut));
      const flange = onBank(rbox(0.05, 0.012, 0.04, M.darkCut, 0.004), s, G.deck + 0.035, 0.088); flange.rotation.x = s * G.bank + s * Math.PI / 2; flange.position.x = xOf(i, s); hd.add(flange);
    }
    const tail = new THREE.Mesh(headerTube([merge, new THREE.Vector3(-0.34, -0.12, s * 0.26), new THREE.Vector3(-0.56, -0.13, s * 0.25)], 0.03), M.headerCut);
    hd.add(tail);
  }

  // Pistons and rods: twelve separate units.
  const units = [];
  const pistonGeo = new THREE.CylinderGeometry(0.041, 0.041, 0.052, 40);
  const ringGeo = new THREE.TorusGeometry(0.0412, 0.0014, 6, 40); ringGeo.rotateX(Math.PI / 2);
  for (const s of SIDES) for (let i = 0; i < 6; i++) {
    const unit = part(`piston${s < 0 ? "L" : "R"}${i}`, axisOf(s).multiplyScalar(0.14 + 0.012 * i), new THREE.Euler(0, 0, s * 5 * D2R), axisOf(s).multiplyScalar(0.22).setX(xOf(i, s)));
    const crown = M.alu.clone(); crown.emissive = new THREE.Color(0xff6a1a); crown.emissiveIntensity = 0;
    const piston = new THREE.Group(); unit.add(piston);
    const body = new THREE.Mesh(pistonGeo, [crown, crown, crown]); body.position.y = 0.016; piston.add(body);
    for (const ry of [0.03, 0.022, 0.014]) { const ring = new THREE.Mesh(ringGeo, M.dark); ring.position.y = ry; piston.add(ring); }
    piston.add(cylX(0.011, 0.07, M.steel, 16));
    const rod = new THREE.Group(); unit.add(rod);
    const beam = rbox(0.016, G.rod, 0.026, M.steel, 0.005); beam.position.y = G.rod / 2; rod.add(beam);
    rod.add(cylX(0.029, 0.022, M.steel, 28));
    const small = cylX(0.016, 0.02, M.steel, 20); small.position.y = G.rod; rod.add(small);
    units.push({ s, i, piston, rod, crown, unit });
  }

  // Crankshaft: seven mains, six throws, webs with counterweights. Spins inside its explode group.
  const crankPart = part("crank", new THREE.Vector3(0, -0.32, 0), new THREE.Euler(0, 6 * D2R, 0), new THREE.Vector3(0.36, -0.02, 0));
  const crank = new THREE.Group(); crankPart.add(crank);
  for (let k = 0; k < 7; k++) { const main = cylX(0.03, 0.026, M.polished, 32); main.position.x = (k - 3) * G.pitch; crank.add(main); }
  const cwShape = new THREE.Shape(); cwShape.absarc(0, 0, 0.066, Math.PI * 0.15, Math.PI * 0.85, false); cwShape.lineTo(-0.025, 0); cwShape.lineTo(0.025, 0);
  const cwGeo = new THREE.ExtrudeGeometry(cwShape, { depth: 0.014, bevelEnabled: true, bevelSize: 0.002, bevelThickness: 0.002, curveSegments: 24 });
  cwGeo.translate(0, 0, -0.007); cwGeo.rotateY(Math.PI / 2);
  for (let i = 0; i < 6; i++) {
    const throwG = new THREE.Group(); throwG.position.x = (i - 2.5) * G.pitch; throwG.rotation.x = THROWS[i]; crank.add(throwG);
    // local +y now points at the pin angle THROWS[i]; counterweights face -y
    const pin = cylX(0.026, 0.05, M.polished, 28); pin.position.y = G.r; throwG.add(pin);
    for (const dx of [-0.032, 0.032]) {
      const arm = rbox(0.014, G.r + 0.04, 0.05, M.steel, 0.006); arm.position.set(dx, G.r / 2, 0); throwG.add(arm);
      const cw = new THREE.Mesh(cwGeo, M.steel); cw.position.x = dx; cw.rotation.x = Math.PI; throwG.add(cw);
    }
  }

  // Sump, flywheel, front drive.
  const sump = part("sump", new THREE.Vector3(0, -0.58, 0), new THREE.Euler(0, 0, 4 * D2R), new THREE.Vector3(0.3, -0.14, 0));
  sump.add(at(rbox(0.64, 0.075, 0.27, M.cast, 0.02), 0, -0.12, 0));
  for (let k = 0; k < 7; k++) { const fin = rbox(0.008, 0.03, 0.24, M.cast, 0.003); fin.position.set(-0.27 + k * 0.09, -0.165, 0); sump.add(fin); }

  const fly = part("flywheel", new THREE.Vector3(-0.28, 0, 0), new THREE.Euler(0, -8 * D2R, 0), new THREE.Vector3(-0.42, 0.1, 0));
  const flySpin = new THREE.Group(); flySpin.position.x = -0.4; fly.add(flySpin);
  flySpin.add(gear(0.16, 0.03, 120, M.steel));
  for (let k = 0; k < 6; k++) { const bolt = cylX(0.007, 0.036, M.dark, 10); const a = k / 6 * Math.PI * 2; bolt.position.set(0, Math.cos(a) * 0.05, Math.sin(a) * 0.05); flySpin.add(bolt); }

  const front = part("front", new THREE.Vector3(0.3, 0, 0), new THREE.Euler(0, 8 * D2R, 0), new THREE.Vector3(0.44, 0.06, 0));
  const pulleys = [];
  const addPulley = (y, z, r, m) => { const pg = new THREE.Group(); pg.position.set(0.42, y, z); front.add(pg); const d = cylX(r, 0.03, m, 48); pg.add(d); for (const gx of [-0.008, 0.008]) { const groove = cylX(r * 0.93, 0.003, M.dark, 48); groove.position.x = gx; pg.add(groove); } pulleys.push({ g: pg, ratio: 0.1 / r }); return pg; };
  addPulley(0, 0, 0.07, M.dark); addPulley(0.2, 0, 0.045, M.steel); addPulley(0.16, -0.17, 0.04, M.steel);
  const alt = cylX(0.055, 0.09, M.alu, 36); alt.position.set(0.37, 0.16, -0.17); front.add(alt);
  // The belt is the outline around the three pulleys (their convex hull), so it wraps each rim and runs straight between.
  const rims = [[0, 0, 0.07], [0.2, 0, 0.045], [0.16, -0.17, 0.04]], pts = [];
  for (const [py, pz, r] of rims) for (let k = 0; k < 96; k++) { const t = (k / 96) * Math.PI * 2; pts.push([py + Math.cos(t) * (r + 0.004), pz + Math.sin(t) * (r + 0.004)]); }
  pts.sort((p, q) => p[0] - q[0] || p[1] - q[1]);
  const cross = (o, p, q) => (p[0] - o[0]) * (q[1] - o[1]) - (p[1] - o[1]) * (q[0] - o[0]);
  const lower = [], upper = [];
  for (const p of pts) { while (lower.length > 1 && cross(lower[lower.length - 2], lower[lower.length - 1], p) <= 0) lower.pop(); lower.push(p); }
  for (const p of pts.slice().reverse()) { while (upper.length > 1 && cross(upper[upper.length - 2], upper[upper.length - 1], p) <= 0) upper.pop(); upper.push(p); }
  const hull = lower.slice(0, -1).concat(upper.slice(0, -1));
  const beltPath = new THREE.CurvePath();
  hull.forEach((p, i) => { const q = hull[(i + 1) % hull.length]; beltPath.add(new THREE.LineCurve3(new THREE.Vector3(0.42, p[0], p[1]), new THREE.Vector3(0.42, q[0], q[1]))); });
  const belt = new THREE.Mesh(new THREE.TubeGeometry(beltPath, hull.length * 2, 0.0055, 6, true), M.rubber);
  front.add(belt);

  root.traverse((o) => { if (o.isMesh || o.isInstancedMesh) { o.castShadow = true; o.receiveShadow = true; } });
  const box = new THREE.Box3();
  for (const pt of Object.values(parts)) if (pt.group.children.length && !pt.group.name.startsWith("piston")) { box.setFromObject(pt.group); pt.anchor = box.getCenter(new THREE.Vector3()); }
  return { root, parts, units, crank, camShafts, flySpin, pulleys };
}

// Order parts come off (and, reversed, go back on).
const ORDER = ["intake", "coversL", "coversR", "camsL", "camsR", "headsL", "headsR", "headersL", "headersR", "front", "flywheel", "pistons", "crank", "sump"];

// ---------- Page ----------
// What each part does, for the click-to-learn cards.
const INFO = {
  intake: ["Airbox and trumpets", "Air comes in through the airbox and is shared out to twelve trumpets, one per cylinder. Their length helps fill each cylinder at speed."],
  covers: ["Cam covers", "Keep the oil in and the dirt out over the camshafts. The red is just paint."],
  cams: ["Camshafts", "Four of them, two on each bank. Each lobe opens a valve at the right moment. They turn at half the speed of the crank."],
  heads: ["Cylinder heads", "They close off the top of each cylinder and carry the valves and spark plugs. This is where the fuel and air burn."],
  pistons: ["Pistons and rods", "Twelve of each. The burning charge pushes a piston down, and its rod turns that push into rotation at the crank."],
  block: ["Block", "The backbone: twelve cylinders in two banks of six, 60 degrees apart, with the crankshaft running along the bottom."],
  headers: ["Exhaust headers", "They carry the spent gas away from each cylinder. Pipes of equal length keep the pulses from getting in each other's way."],
  crank: ["Crankshaft", "It turns the up-and-down of the pistons into rotation. Six throws with two rods on each, so a cylinder fires every 60 degrees."],
  sump: ["Sump", "Holds the oil at the bottom of the engine, ready to be pumped back round."],
  flywheel: ["Flywheel", "A heavy disc at the back. It smooths out the pulses and connects the engine to the clutch."],
  front: ["Front drive", "Belts and pulleys turned by the crank. They drive the water pump, the alternator and the other accessories."],
};
const infoKey = (name) => (name.startsWith("piston") ? "pistons" : name.replace(/[LR]$/, ""));

function webglOK() { try { const c = document.createElement("canvas"); return !!(c.getContext("webgl2") || c.getContext("webgl")); } catch { return false; } }

function main() {
  const Motion = window.Motion;
  if (!Motion || !Motion.scroll || matchMedia("(prefers-reduced-motion: reduce)").matches || !webglOK()) return;
  const doc = document.documentElement;
  doc.classList.add("live");

  // Scene
  const canvas = document.querySelector(".gl");
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true, powerPreference: "high-performance" });
  renderer.setClearColor(0x000000, 0);
  renderer.toneMapping = THREE.ACESFilmicToneMapping; renderer.toneMappingExposure = 1.0;
  renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFShadowMap;
  renderer.localClippingEnabled = true;
  const scene = new THREE.Scene();
  const pmrem = new THREE.PMREMGenerator(renderer);
  scene.environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture; scene.environmentIntensity = 0.32;
  const key = new THREE.DirectionalLight(0xffe4c8, 3.4); key.position.set(1.8, 3.2, -1.6); key.castShadow = true;
  key.shadow.mapSize.set(2048, 2048); Object.assign(key.shadow.camera, { left: -1.4, right: 1.4, top: 1.4, bottom: -1.4, near: 0.5, far: 8 }); key.shadow.bias = -0.0012; key.shadow.normalBias = 0.045;
  scene.add(key);
  const rim = new THREE.DirectionalLight(0x9fb7ff, 2.6); rim.position.set(-2, 1.4, 2.2); scene.add(rim);
  const kick = new THREE.DirectionalLight(0xbfd0ff, 1.4); kick.position.set(-1.5, 0.6, -2.5); scene.add(kick);
  const warm = new THREE.PointLight(0xff7a3c, 0.0, 3, 2); warm.position.set(0, 0.1, -0.35); scene.add(warm);

  const cutPlane = new THREE.Plane(new THREE.Vector3(0, 0, 1), 5);
  const M = materials(textures(), cutPlane);
  const E = buildEngine(M);
  const spin = new THREE.Group(); spin.add(E.root); scene.add(spin);
  const ground = new THREE.Mesh(new THREE.PlaneGeometry(8, 8), new THREE.ShadowMaterial({ opacity: 0.42 }));
  ground.rotation.x = -Math.PI / 2; ground.position.y = -0.2; ground.receiveShadow = true; scene.add(ground);
  const camera = new THREE.PerspectiveCamera(28, 1, 0.05, 30);

  // Story state, driven by scroll (targets) and smoothed every frame.
  const sections = { drive: "#drive", inside: "#inside", apart: "#apart", round: "#round" };
  const target = {}, now = {};
  for (const [k, sel] of Object.entries(sections)) {
    target[k] = 0; now[k] = 0;
    const el = document.querySelector(sel);
    Motion.scroll((p) => { target[k] = p; }, { target: el, offset: ["start start", "end end"] });
  }

  // Drive: the drone shot plays by itself, then scroll drives the car shot into the engine bay. In the bay's last
  // frame the 3D engine appears exactly over the filmed one, then lifts up and out of the car.
  const drive = document.querySelector("#drive"), film = drive.querySelector(".film"), veil = document.querySelector(".veil");
  const glBg = document.querySelector(".gl-bg"); const band = document.querySelector(".band");
  const CLIP1 = 8; // seconds: the drone shot; the car shot follows it in the same file
  // The two red cam covers in the film's last frame (centres, as fractions of the frame), measured from the frame.
  const BAY = { l: [0.518, 0.6], r: [0.646, 0.592] };
  film.src = innerWidth < 900 ? film.dataset.srcSmall : film.dataset.src;
  film.load();
  let scrubbing = false;
  film.addEventListener("loadeddata", () => { if (!scrubbing) film.play().catch(() => {}); }, { once: true });
  film.addEventListener("timeupdate", () => { if (!scrubbing && film.currentTime >= CLIP1 - 0.08) { film.pause(); film.currentTime = CLIP1 - 0.05; } });
  const corner = new THREE.Vector3();
  function bayPoints() { // where the filmed cam covers are on screen (object-fit: cover with the CSS object-position)
    const bw = innerWidth, bh = innerHeight, vw = film.videoWidth || 1600, vh = film.videoHeight || 900;
    const k = Math.max(bw / vw, bh / vh), w = vw * k, h = vh * k;
    const pos = getComputedStyle(film).objectPosition.split(" ").map((v) => parseFloat(v) / 100);
    const ox = (bw - w) * pos[0], oy = (bh - h) * pos[1];
    return [BAY.l, BAY.r].map(([x, y]) => [ox + x * w, oy + y * h]);
  }
  function enginePoints() { // where the 3D cam covers are on screen now, left one first
    return ["coversL", "coversR"].map((key) => {
      corner.copy(E.parts[key].anchor).add(E.parts[key].group.position).applyMatrix4(spin.matrixWorld).project(camera);
      return [(corner.x * 0.5 + 0.5) * innerWidth, (-corner.y * 0.5 + 0.5) * innerHeight];
    }).sort((p, q) => p[0] - q[0]);
  }


  const lines = Array.from(document.querySelectorAll("[data-sec]"));
  const show = (p, a, b, f = 0.04) => (p <= 0 && a <= 0 ? 1 : clamp(Math.min((p - a) / f, (b - p) / f), 0, 1));
  const labels = Array.from(document.querySelectorAll(".label"));
  const info = { box: document.querySelector(".info"), name: document.querySelector(".info-name"), text: document.querySelector(".info-text") };
  let selected = null, interactive = false;
  const selAmt = {}; for (const k of Object.keys(INFO)) selAmt[k] = 0;
  function select(key) {
    if (!INFO[key]) return;
    selected = selected === key ? null : key;
    if (selected) { info.name.textContent = INFO[key][0]; info.text.textContent = INFO[key][1]; info.box.hidden = false; }
    else info.box.hidden = true;
  }
  document.querySelector(".info-close").addEventListener("click", () => { selected = null; info.box.hidden = true; });
  for (const el of labels) el.addEventListener("click", () => select(infoKey(el.dataset.part)));
  const ray = new THREE.Raycaster(), ndc = new THREE.Vector2();
  function pick(x, y) {
    ndc.set((x / innerWidth) * 2 - 1, -(y / innerHeight) * 2 + 1);
    ray.setFromCamera(ndc, camera);
    for (const hit of ray.intersectObject(E.root, true)) {
      let o = hit.object; while (o && !E.parts[o.name]) o = o.parent;
      if (o) { select(infoKey(o.name)); return; }
    }
  }
  const hud = { angle: document.querySelector(".hud-angle"), cyl: document.querySelector(".hud-cyl") };
  const live = document.querySelector(".gl-wrap");

  // Drag to turn the engine any way, with momentum (while it is apart, and in the round section). A tap picks a part.
  const pads = Array.from(document.querySelectorAll(".pad"));
  const qDrag = new THREE.Quaternion(), vel = { x: 0, y: 0 };
  let dragging = null;
  for (const pad of pads) {
    pad.addEventListener("pointerdown", (e) => { dragging = { x: e.clientX, y: e.clientY, x0: e.clientX, y0: e.clientY, t: performance.now(), t0: performance.now() }; vel.x = vel.y = 0; pad.setPointerCapture(e.pointerId); pad.classList.add("dragging"); });
    pad.addEventListener("pointermove", (e) => {
      if (!dragging) return;
      const t = performance.now(), dt = Math.max(8, t - dragging.t) / 1000, dx = e.clientX - dragging.x, dy = e.clientY - dragging.y;
      turn(dx * 0.008, dy * 0.008);
      vel.x = lerp(vel.x, (dx * 0.008) / dt, 0.5); vel.y = lerp(vel.y, (dy * 0.008) / dt, 0.5);
      Object.assign(dragging, { x: e.clientX, y: e.clientY, t });
    });
    pad.addEventListener("pointerup", (e) => {
      if (dragging && Math.hypot(e.clientX - dragging.x0, e.clientY - dragging.y0) < 6 && performance.now() - dragging.t0 < 500) { vel.x = vel.y = 0; pick(e.clientX, e.clientY); }
      dragging = null; pad.classList.remove("dragging");
    });
    pad.addEventListener("pointercancel", () => { dragging = null; pad.classList.remove("dragging"); });
    pad.addEventListener("keydown", (e) => {
      const k = { ArrowLeft: [-0.25, 0], ArrowRight: [0.25, 0], ArrowUp: [0, -0.25], ArrowDown: [0, 0.25] }[e.key];
      if (k) { e.preventDefault(); vel.x += k[0] * 3; vel.y += k[1] * 3; }
    });
  }
  const qa = new THREE.Quaternion(), camRight = new THREE.Vector3(), camUp = new THREE.Vector3();
  function turn(ax, ay) { // rotate about the screen's up and right axes, so it follows the pointer in any direction
    camera.matrixWorld.extractBasis(camRight, camUp, new THREE.Vector3());
    qa.setFromAxisAngle(camUp, ax); qDrag.premultiply(qa);
    qa.setFromAxisAngle(camRight, ay); qDrag.premultiply(qa);
  }

  // Camera keys: [position, target]
  const V = (x, y, z) => new THREE.Vector3(x, y, z);
  const K = {
    bay: [V(2.2, 0.95, 0), V(0, 0.08, 0)], // matches the last frame of the film: from the nose, looking down into the bay
    in0: [V(1.55, 0.95, -1.55), V(0.02, 0.12, 0)],
    in1: [V(0.35, 0.5, -2.25), V(0, 0.1, 0)],
    wide: [V(2.05, 1.25, -3.95), V(0, 0.17, 0)],
    round: [V(1.65, 0.9, -2.05), V(0, 0.1, 0)],
  };
  const camPos = new THREE.Vector3(), camTgt = new THREE.Vector3(), tmp = new THREE.Vector3();
  const mix = (a, b, t) => { camPos.copy(a[0]).lerp(b[0], t); camTgt.copy(a[1]).lerp(b[1], t); };

  function resize() {
    const w = innerWidth, h = innerHeight;
    renderer.setPixelRatio(Math.min(devicePixelRatio, 1.75)); renderer.setSize(w, h, false);
    camera.aspect = w / h; offAt = -1;
  }
  // Leave room for the words: the engine sits right of centre on wide screens and above them on tall ones.
  // At the hand-off from the film it is centred, like the engine in the film's last frame.
  let offAt = -1;
  function viewOffset(k) {
    if (Math.abs(k - offAt) < 0.002) return;
    offAt = k; const w = innerWidth, h = innerHeight;
    if (w / h > 1.1) camera.setViewOffset(w, h, -w * 0.14 * k, 0, w, h); else camera.setViewOffset(w, h, 0, h * 0.17 * k, w, h); // tall screens: engine in the top part, captions on the band below
    camera.updateProjectionMatrix();
  }
  addEventListener("resize", resize); resize();

  let theta = 0, prev = performance.now(), visible = true, glShown = 0;
  document.addEventListener("visibilitychange", () => { visible = !document.hidden; prev = performance.now(); });
  const OMEGA = (900 / 60 / 50) * Math.PI * 2; // 900 rpm, shown fifty times slower
  const fireAt = E.units.map((u) => { const tdc = ((u.s * 30 - THROWS[u.i] / D2R) % 360 + 360) % 360; return (tdc + (u.i >= 3 ? 360 : 0)) % 720; });
  const numberOf = (u) => (u.s < 0 ? 6 - u.i : 12 - u.i); // front to back, left bank 1–6, right bank 7–12
  let hudTick = 0;

  function frame(t) {
    const dt = Math.min(0.05, (t - prev) / 1000); prev = t;
    for (const k in target) now[k] += (target[k] - now[k]) * (1 - Math.exp(-dt / 0.14));
    const { drive: pd, inside: pi, apart: pa, round: pr } = now;

    // Drive film: the drone shot has played; scroll scrubs the car shot into the bay.
    if (!scrubbing && target.drive > 0.004) { scrubbing = true; film.pause(); }
    if (scrubbing && film.duration) {
      const want = CLIP1 + seg(pd, 0, 0.6) * (film.duration - CLIP1 - 0.06);
      if (!film.seeking && Math.abs(film.currentTime - want) > 0.02) film.currentTime = want;
    }
    // Hand-off: the 3D engine appears in the bay (0.62–0.7), then lifts out while the car drops away (0.72–1).
    const appear = smooth(pd, 0.62, 0.7), lift = pi > 0 || pa > 0 || pr > 0 ? 1 : smooth(pd, 0.72, 1);
    film.parentElement.style.opacity = (1 - smooth(pd, 0.8, 1)).toFixed(3);
    film.parentElement.style.transform = `translateY(${(lift * 18).toFixed(2)}svh)`;
    glBg.style.opacity = smooth(pd, 0.78, 1).toFixed(3);
    veil.style.opacity = Math.max(0.35 * appear * (1 - lift), pr > 0.97 ? smooth(pr, 0.97, 1) : 0).toFixed(3);

    // Captions
    for (const el of lines) {
      const p = now[el.dataset.sec], a = Number(el.dataset.from), b = Number(el.dataset.to), v = show(p, a, b);
      el.style.opacity = v.toFixed(3); el.style.transform = `translateY(${((1 - v) * 16).toFixed(1)}px)`;
    }

    // The engine is on screen from the end of the drive until the end of the page.
    const glTarget = pd > 0.58 && pr < 0.99 ? 1 : 0; glShown += (glTarget - glShown) * (1 - Math.exp(-dt / 0.2));
    live.style.opacity = (glShown * (pi > 0 || pa > 0 || pr > 0 ? 1 : appear)).toFixed(3);
    band.style.opacity = (glShown * lift).toFixed(3); // phones: a solid band under the captions once the engine is out of the car
    const holding = pa > 0.4 && pa < 0.7 && pr <= 0;
    interactive = holding || (pr > 0.02 && pr < 0.98);
    pads[0].style.pointerEvents = holding ? "auto" : "none";
    pads[pads.length - 1].style.pointerEvents = pr > 0.02 && pr < 0.98 ? "auto" : "none";
    if (!interactive && selected) { selected = null; info.box.hidden = true; }
    if (!visible || glShown < 0.002) { requestAnimationFrame(frame); return; }

    // Running: crank, pistons, rods, cams, flywheel, pulleys.
    theta = (theta + OMEGA * dt) % (Math.PI * 4);
    E.crank.rotation.x = theta; E.flySpin.rotation.x = theta;
    for (const c of E.camShafts) c.shaft.rotation.x = theta / 2;
    for (const p of E.pulleys) p.g.rotation.x = theta * p.ratio;
    const deg = (theta / D2R) % 720;
    let firing = null, best = 1e9;
    E.units.forEach((u, n) => {
      const phi = theta + THROWS[u.i], cy = G.r * Math.cos(phi), cz = G.r * Math.sin(phi);
      const ax = axisOf(u.s), along = cy * ax.y + cz * ax.z, perp = cz * ax.y - cy * ax.z;
      const pinDist = along + Math.sqrt(G.rod * G.rod - perp * perp);
      const x = xOf(u.i, u.s), crankPin = tmp.set(x, cy, cz);
      const pin = ax.clone().multiplyScalar(pinDist); pin.x = x;
      u.piston.position.copy(pin); u.piston.quaternion.setFromUnitVectors(Y, ax);
      u.rod.position.copy(crankPin);
      u.rod.quaternion.setFromUnitVectors(Y, pin.clone().sub(crankPin).normalize());
      const since = (deg - fireAt[n] + 720) % 720;
      u.crown.emissiveIntensity = since < 70 ? (1 - since / 70) * 1.6 : 0;
      if (since < best) { best = since; firing = u; }
    });
    warm.intensity = 0.35 + 0.25 * Math.max(...E.units.map((u) => u.crown.emissiveIntensity));
    if (t - hudTick > 120 && hud.angle) { hudTick = t; hud.angle.textContent = String(Math.round(deg % 360)).padStart(3, "0") + "°"; hud.cyl.textContent = String(numberOf(firing)); }

    // Cutaway: opens in the inside section, closes as the teardown starts.
    const cutAmt = smooth(pi, 0.25, 0.5) * (1 - smooth(pa, 0.0, 0.1));
    cutPlane.constant = lerp(5, 0.01, cutAmt);

    // Explode: out 0.1–0.4, hold (drag it, click parts), back 0.72–0.95.
    const e = pa < 0.55 ? smooth(pa, 0.1, 0.4) : 1 - smooth(pa, 0.72, 0.95);
    for (const k in selAmt) selAmt[k] += ((selected === k ? 1 : 0) - selAmt[k]) * (1 - Math.exp(-dt / 0.18));
    const n = ORDER.length, stepLen = 0.055, dur = 1 - stepLen * (n - 1);
    for (const [name, pt] of Object.entries(E.parts)) {
      if (name === "block") continue;
      const key = name.startsWith("piston") ? "pistons" : name, k = ORDER.indexOf(key);
      let local = ease(seg(e, k * stepLen, k * stepLen + dur));
      if (key === "pistons") { const idx = Number(name.slice(-1)); local = ease(seg(e, k * stepLen + idx * 0.012, k * stepLen + dur + idx * 0.012)); }
      pt.group.position.copy(pt.offset).multiplyScalar(local + 0.45 * selAmt[infoKey(name)] * local);
      pt.group.rotation.set(pt.rot.x * local, pt.rot.y * local, pt.rot.z * local);
    }
    ground.material.opacity = 0.42 * (1 - smooth(e, 0, 0.3));

    // Camera
    if (pr > 0) mix(K.round, K.round, 0);
    else if (pa > 0) { if (pa < 0.5) mix(K.in1, K.wide, smooth(pa, 0.02, 0.32)); else mix(K.wide, K.round, smooth(pa, 0.66, 0.97)); }
    else if (pi > 0.22) mix(K.in0, K.in1, smooth(pi, 0.22, 0.95));
    else mix(K.bay, K.in0, smooth(pi, 0, 0.22));
    viewOffset(pa > 0 || pr > 0 ? 1 : smooth(pi, 0.02, 0.22));
    const fit = camera.aspect < 1 ? Math.min(2.2, 1 / camera.aspect) : 1; // pull back on tall screens so the whole engine fits the width
    camera.position.copy(camPos).sub(camTgt).multiplyScalar(fit).add(camTgt);
    camera.lookAt(camTgt); camera.updateMatrixWorld();

    // Round: scroll turns it once; drag adds any rotation, with momentum.
    if (!dragging) { vel.x *= Math.exp(-dt * 2.2); vel.y *= Math.exp(-dt * 2.2); if (Math.abs(vel.x) + Math.abs(vel.y) > 1e-4) turn(vel.x * dt, vel.y * dt); }
    if (!interactive && !dragging) qDrag.slerp(new THREE.Quaternion(), 1 - Math.exp(-dt * 3)); // folds back to its working pose
    const qScroll = new THREE.Quaternion().setFromAxisAngle(Y, smooth(pr, 0.05, 0.95) * Math.PI * 2);
    spin.quaternion.copy(qDrag).multiply(qScroll);

    // Labels follow their parts while the engine is apart.
    const lab = pa > 0 && pr <= 0 ? smooth(pa, 0.38, 0.45) * (1 - smooth(pa, 0.66, 0.71)) : 0;
    for (const el of labels) {
      const pt = E.parts[el.dataset.part];
      if (!pt || lab <= 0.001) { el.style.opacity = "0"; el.style.pointerEvents = "none"; continue; }
      el.style.pointerEvents = lab > 0.5 ? "auto" : "none";
      tmp.copy(pt.anchor).add(pt.group.position).applyMatrix4(spin.matrixWorld).project(camera);
      const x = (tmp.x * 0.5 + 0.5) * innerWidth, y = (-tmp.y * 0.5 + 0.5) * innerHeight;
      el.style.opacity = lab.toFixed(3); el.style.transform = `translate(${x.toFixed(1)}px, ${y.toFixed(1)}px)`;
    }

    // In the bay, the canvas is moved and scaled so the 3D engine sits exactly on the filmed one; lifting undoes it.
    if (lift < 1) {
      // Two-point fit: scale and move the canvas so the 3D covers land on the filmed ones.
      const [fa, fb] = bayPoints(), [ea, eb] = enginePoints(), k = 1 - lift;
      const fitS = Math.hypot(fb[0] - fa[0], fb[1] - fa[1]) / Math.max(1, Math.hypot(eb[0] - ea[0], eb[1] - ea[1]));
      const mx = (fa[0] + fb[0]) / 2 - ((ea[0] + eb[0]) / 2) * fitS, my = (fa[1] + fb[1]) / 2 - ((ea[1] + eb[1]) / 2) * fitS;
      const sc = lerp(1, fitS, k), tx = lerp(0, mx, k), ty = lerp(0, my, k);
      canvas.style.transform = `translate(${tx.toFixed(1)}px, ${ty.toFixed(1)}px) scale(${sc.toFixed(4)})`;
    } else if (canvas.style.transform) canvas.style.transform = "";

    renderer.render(scene, camera);
    requestAnimationFrame(frame);
  }
  requestAnimationFrame(frame);
}

if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", main); else main();
