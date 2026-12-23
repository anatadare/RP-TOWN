// RP TOWN BANK di distrik PUSAT KOTA peta LPM (desain user 23 Des 2026:
// eksterior klasik batu krem + blueprint interior A-101). Menggantikan
// HANYA kotak fasilitas F19 di persimpangan utama PUSAT KOTA; nol rumah
// warga hilang (rumah terdekat ~67 m). Depan bangunan menghadap barat
// seperti THE HAVEN (model +z -> dunia -x), parkir armored car di sisi
// kanan model (utara dunia). Interior bisa dimasuki langsung lewat pintu
// geser; kursi bisa diduduki, ATM/teller/CS/vault bisa diinteraksi
// (panel UI di TownWalk.jsx, saldo contoh lokal bukan uang asli).
import * as THREE from 'three'
import { HAVEN_SEAT_POSE } from './havenBar'

export const BANK_PLOT = { x: 1661.84, y: 1408.54, base: 3.2 }
export const BANK_LAYOUT = {
  model: { halfWidth: 12, halfDepth: 8, height: 6.2 },
  world: { width: 24, depth: 16, height: 6.2 },
}
const HW = 12, HD = 8, H = 6.2

function canvasTex(w, h, draw) {
  const c = document.createElement('canvas'); c.width = w; c.height = h
  draw(c.getContext('2d'), w, h)
  const t = new THREE.CanvasTexture(c)
  t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4
  return t
}
function textTex(text, fg, bg, size = 90) {
  return canvasTex(1024, 192, (g, w, h) => {
    if (bg) { g.fillStyle = bg; g.fillRect(0, 0, w, h) }
    g.font = `700 ${size}px Arial, Helvetica, sans-serif`
    g.textAlign = 'center'; g.textBaseline = 'middle'
    g.fillStyle = fg; g.fillText(text, w / 2, h / 2 + 4)
  })
}

function buildBankModel() {
  const stoneTex = canvasTex(512, 512, (g, w, h) => {
    g.fillStyle = '#d8cfc0'; g.fillRect(0, 0, w, h)
    for (let y = 0; y < h; y += 64) for (let x = 0; x < w; x += 128) {
      const t = 205 + Math.random() * 22
      g.fillStyle = `rgb(${t},${t - 12},${t - 34})`
      g.fillRect(x + ((y / 64) % 2) * 64 - 64 + 3, y + 3, 122, 58)
    }
    g.strokeStyle = 'rgba(120,105,85,.55)'; g.lineWidth = 3
    for (let y = 0; y <= h; y += 64) { g.beginPath(); g.moveTo(0, y); g.lineTo(w, y); g.stroke() }
  })
  stoneTex.wrapS = stoneTex.wrapT = THREE.RepeatWrapping; stoneTex.repeat.set(4, 1.4)
  const M = {
    stone: new THREE.MeshStandardMaterial({ map: stoneTex, roughness: .92 }),
    stonePlain: new THREE.MeshStandardMaterial({ color: 0xdcd2c2, roughness: .92 }),
    stoneDark: new THREE.MeshStandardMaterial({ color: 0xb9ac97, roughness: .95 }),
    gold: new THREE.MeshStandardMaterial({ color: 0xc9a24d, roughness: .32, metalness: .85 }),
    dark: new THREE.MeshStandardMaterial({ color: 0x2a2d33, roughness: .6, metalness: .35 }),
    glass: new THREE.MeshPhysicalMaterial({ color: 0x9fc4d8, roughness: .08, transparent: true, opacity: .3 }),
    cream: new THREE.MeshStandardMaterial({ color: 0xf2ead9, roughness: .9 }),
    floor: new THREE.MeshStandardMaterial({ color: 0xcfc4ae, roughness: .55 }),
    wood: new THREE.MeshStandardMaterial({ color: 0x7a5636, roughness: .8 }),
    woodDark: new THREE.MeshStandardMaterial({ color: 0x54381f, roughness: .85 }),
    navy: new THREE.MeshStandardMaterial({ color: 0x24466e, roughness: .75 }),
    chair: new THREE.MeshStandardMaterial({ color: 0x3c4a5a, roughness: .8 }),
    sofa: new THREE.MeshStandardMaterial({ color: 0x5a6e7f, roughness: .95 }),
    steel: new THREE.MeshStandardMaterial({ color: 0x8a929c, roughness: .35, metalness: .8 }),
    screen: new THREE.MeshBasicMaterial({ color: 0x1d6f8e, toneMapped: false }),
    green: new THREE.MeshStandardMaterial({ color: 0x2b5c30, roughness: 1 }),
    asphalt: new THREE.MeshStandardMaterial({ color: 0x3a3a3e, roughness: .98 }),
    concrete: new THREE.MeshStandardMaterial({ color: 0xbdb6a8, roughness: .96 }),
    white: new THREE.MeshStandardMaterial({ color: 0xf4f1e8, roughness: .85 }),
    red: new THREE.MeshStandardMaterial({ color: 0xb03a2e, roughness: .7 }),
    vanBlue: new THREE.MeshStandardMaterial({ color: 0x3a6ea8, roughness: .5, metalness: .3 }),
    vault: new THREE.MeshStandardMaterial({ color: 0x6b7280, roughness: .3, metalness: .85 }),
  }
  // geometri bersama: satu unit box diskalakan per mesh
  const unitBox = new THREE.BoxGeometry(1, 1, 1)
  const unitCyl = new THREE.CylinderGeometry(0.5, 0.5, 1, 14)
  const root = new THREE.Group()
  const SEATS = [], FURNITURE = [], DOORS = [], INTERACT = []
  let seatSeq = 0
  function box(w, h, d, mat, x, y, z, parent = root) {
    const m = new THREE.Mesh(unitBox, mat)
    m.scale.set(w, h, d); m.position.set(x, y, z)
    m.castShadow = true; m.receiveShadow = true; parent.add(m); return m
  }
  function cyl(r, h, mat, x, y, z, parent = root) {
    const m = new THREE.Mesh(unitCyl, mat)
    m.scale.set(r * 2, h, r * 2); m.position.set(x, y, z)
    m.castShadow = true; m.receiveShadow = true; parent.add(m); return m
  }
  function plane(w, h, mat, x, y, z, ry = 0, parent = root) {
    const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), mat)
    m.position.set(x, y, z); m.rotation.y = ry; parent.add(m); return m
  }
  function register(label, x, z, w, d, ry = 0) {
    const c = Math.abs(Math.cos(ry)), s = Math.abs(Math.sin(ry))
    const hw = (w * c + d * s) / 2, hd = (w * s + d * c) / 2
    FURNITURE.push({ label, x1: x - hw, x2: x + hw, z1: z - hd, z2: z + hd, yBase: 0 })
  }
  function addSeat(label, type, x, z, ry, seatH, exitRy, exitDist = 0.95) {
    SEATS.push({
      id: `bank-seat-${++seatSeq}`, label, type, kind: type, x, y: 0, z, ry, seatH,
      geom: type === 'sofa'
        ? { back: 0.35, front: 0.35, baseFront: 0.4, side: 0.55 }
        : { back: 0.21, front: 0.2, baseFront: 0, side: 0.27 },
      exitX: x + Math.sin(exitRy) * exitDist, exitZ: z + Math.cos(exitRy) * exitDist,
    })
  }
  function chair(x, z, ry, label) {
    const g = new THREE.Group(); g.position.set(x, 0, z); g.rotation.y = ry; root.add(g)
    register(label, x, z, 0.56, 0.56, ry)
    addSeat(label, 'kursi', x, z, ry, 0.55, ry + Math.PI)
    box(0.52, 0.07, 0.5, M.chair, 0, 0.51, 0, g)
    box(0.52, 0.55, 0.07, M.chair, 0, 0.82, -0.24, g)
    for (const [lx, lz] of [[-0.22, -0.2], [0.22, -0.2], [-0.22, 0.2], [0.22, 0.2]])
      box(0.05, 0.5, 0.05, M.steel, lx, 0.25, lz, g)
  }
  function sofa(x, z, ry, len, label) {
    const g = new THREE.Group(); g.position.set(x, 0, z); g.rotation.y = ry; root.add(g)
    register(label, x, z, len, 0.95, ry)
    const n = Math.max(2, Math.round((len - 0.7) / 0.8))
    for (let i = 0; i < n; i++) {
      const ox = -((len - 1) / 2) + (len - 1) * i / (n - 1)
      const c = Math.cos(ry), s = Math.sin(ry)
      addSeat(label, 'sofa', x + ox * c + 0.08 * s, z - ox * s + 0.08 * c, ry, 0.62, ry, 1.1)
    }
    box(len, 0.42, 0.95, M.sofa, 0, 0.32, 0, g)
    box(len, 0.72, 0.26, M.sofa, 0, 0.72, -0.4, g)
    box(0.28, 0.62, 0.95, M.sofa, -len / 2 + 0.14, 0.52, 0, g)
    box(0.28, 0.62, 0.95, M.sofa, len / 2 - 0.14, 0.52, 0, g)
  }
  function slidingDoor(id, x, z, w, slideX, slideZ, alongZ = false) {
    const g = new THREE.Group(); g.position.set(x, 0, z); g.name = 'BankDoor_' + id; root.add(g)
    if (alongZ) {
      box(0.08, 2.6, w, M.glass, 0, 1.38, 0, g)
      box(0.1, 0.1, w, M.dark, 0, 2.72, 0, g)
      box(0.1, 0.35, w, M.dark, 0, 0.18, 0, g)
    } else {
      box(w, 2.6, 0.08, M.glass, 0, 1.38, 0, g)
      box(w, 0.1, 0.1, M.dark, 0, 2.72, 0, g)
      box(w, 0.35, 0.1, M.dark, 0, 0.18, 0, g)
      box(0.05, 0.8, 0.05, M.gold, (slideX < 0 ? 1 : -1) * (w / 2 - 0.14), 1.15, 0.1, g)
    }
    DOORS.push({ id, leaf: g, closedX: x, closedZ: z, slideX, slideZ, center: [x, 1.3, z], t: 0, target: 0 })
  }
  function signPlane(text, w, h, x, y, z, ry, fg = '#c9a24d', bg = null, size = 96) {
    const mat = new THREE.MeshBasicMaterial({ map: textTex(text, fg, bg, size), transparent: !bg, toneMapped: false })
    return plane(w, h, mat, x, y, z, ry)
  }

  // ---------- tapak: trotoar, tangga, parkir armored car ----------
  const plot = box(40, 0.12, 30, M.concrete, 1, -0.06, 2); plot.castShadow = false
  const park = box(9, 0.14, 15, M.asphalt, 17.5, 0.01, -1); park.castShadow = false
  signPlane('ARMORED CAR', 7.5, 1.4, 17.5, 0.1, 4.6, 0, '#e8c832', null, 80)
    .rotation.x = -Math.PI / 2
  for (let i = 0; i < 4; i++) box(0.16, 0.03, 12, M.white, 14.2 + i * 2.2, 0.09, -2).castShadow = false
  // tangga masuk lebar + ramp samping
  for (let i = 0; i < 3; i++) box(6.4, 0.16, 0.62, M.stonePlain, 0, 0.08 + i * 0.14, 10.1 - i * 0.62)
  const ramp = box(1.6, 0.12, 3.4, M.stoneDark, 4.6, 0.22, 9.4); ramp.rotation.x = 0.13
  // planter + semak fasad
  for (const px of [-7.5, 7.5]) {
    box(4.6, 0.55, 0.9, M.stonePlain, px, 0.28, 9.1)
    for (let i = 0; i < 4; i++) cyl(0.42, 0.55, M.green, px - 1.7 + i * 1.13, 0.78, 9.1)
  }
  // patung singa stylized di pedestal mengapit tangga
  for (const sx of [-3.9, 3.9]) {
    box(1.1, 0.9, 1.5, M.stonePlain, sx, 0.45, 9.7)
    const g = new THREE.Group(); g.position.set(sx, 0.9, 9.7); root.add(g)
    box(0.62, 0.72, 1.05, M.stoneDark, 0, 0.5, -0.05, g)          // badan duduk
    box(0.5, 0.5, 0.42, M.stoneDark, 0, 1.08, 0.34, g)            // kepala
    cyl(0.42, 0.3, M.stoneDark, 0, 1.05, 0.18, g).rotation.x = Math.PI / 2 // surai
    box(0.16, 0.62, 0.16, M.stoneDark, -0.2, 0.31, 0.42, g)       // kaki depan
    box(0.16, 0.62, 0.16, M.stoneDark, 0.2, 0.31, 0.42, g)
    box(0.7, 0.22, 0.5, M.stoneDark, 0, 0.11, -0.42, g)           // kaki belakang
  }
  // lampu jalan klasik, bangku, hidran, rak sepeda
  for (const lx of [-10.5, 10.5]) {
    cyl(0.07, 3.6, M.dark, lx, 1.8, 11.2)
    cyl(0.22, 0.42, M.dark, lx, 3.8, 11.2)
    const bulb = new THREE.Mesh(new THREE.SphereGeometry(0.13, 10, 8),
      new THREE.MeshBasicMaterial({ color: 0xffd9a0, toneMapped: false }))
    bulb.position.set(lx, 3.78, 11.2); root.add(bulb)
  }
  // bangku eksterior di trotoar depan fasad (z > HD, di luar gedung)
  box(1.9, 0.09, 0.55, M.wood, -10.8, 0.55, 10); box(1.9, 0.5, 0.08, M.wood, -10.8, 0.92, 9.72)
  cyl(0.16, 0.62, M.red, 8.8, 0.31, 11.6); cyl(0.2, 0.14, M.red, 8.8, 0.68, 11.6)
  for (let i = 0; i < 3; i++) {
    const hoop = new THREE.Mesh(new THREE.TorusGeometry(0.42, 0.035, 8, 20, Math.PI), M.steel)
    hoop.position.set(-9.6 + i * 0.85, 0.02, 11.8); root.add(hoop)
  }
  // mobil lapis baja biru bertuliskan BANK
  {
    const g = new THREE.Group(); g.position.set(17.5, 0, -3.4); root.add(g)
    box(2.5, 1.9, 5.6, M.vanBlue, 0, 1.45, -0.6, g)
    box(2.4, 1.15, 1.5, M.vanBlue, 0, 1.05, 2.9, g)
    box(2.2, 0.62, 0.08, M.glass, 0, 1.42, 3.62, g)
    box(2.54, 0.34, 5.64, M.white, 0, 1.15, -0.6, g)
    for (const [wx, wz] of [[-1.18, 2.7], [1.18, 2.7], [-1.18, -2.4], [1.18, -2.4]]) {
      const wheel = cyl(0.46, 0.3, M.dark, wx, 0.46, wz, g); wheel.rotation.z = Math.PI / 2
    }
    const t = new THREE.MeshBasicMaterial({ map: textTex('BANK', '#ffffff', null, 110), transparent: true, toneMapped: false })
    plane(2.6, 0.5, t, -1.28, 1.85, -0.6, -Math.PI / 2, g)
    plane(2.6, 0.5, t, 1.28, 1.85, -0.6, Math.PI / 2, g)
    register('Mobil lapis baja', 17.5, -3.4, 2.6, 7.4)
  }

  // ---------- cangkang gedung ----------
  // dinding belakang & kiri penuh; kanan ada pintu staf; depan ada pintu
  // utama + dua jendela lengkung besar (bukaan kaca asli)
  box(HW * 2, H, 0.3, M.stone, 0, H / 2, -HD + 0.15)
  box(0.3, H, HD * 2, M.stone, -HW + 0.15, H / 2, 0)
  // kanan: celah pintu staf z -7..-5.4
  box(0.3, H, 1, M.stone, HW - 0.15, H / 2, -7.5)
  box(0.3, H, 13.4, M.stone, HW - 0.15, H / 2, 1.3)
  box(0.3, H - 2.8, 1.6, M.stone, HW - 0.15, (H + 2.8) / 2, -6.2)
  // depan z=HD: segmen di luar bukaan pintu (-1.7..1.7) & jendela
  // (-9.2..-5.6 dan 5.6..9.2, y 0.9..4.7)
  for (const [x1, x2] of [[-HW, -9.2], [-5.6, -1.7], [1.7, 5.6], [9.2, HW]])
    box(x2 - x1, H, 0.3, M.stone, (x1 + x2) / 2, H / 2, HD - 0.15)
  for (const cx of [-7.4, 7.4]) {
    box(3.6, 0.9, 0.3, M.stone, cx, 0.45, HD - 0.15)
    box(3.6, H - 4.7, 0.3, M.stone, cx, (H + 4.7) / 2, HD - 0.15)
    box(3.6, 3.8, 0.06, M.glass, cx, 2.8, HD - 0.15).castShadow = false
    box(0.09, 3.8, 0.1, M.dark, cx, 2.8, HD - 0.12)
    box(3.6, 0.09, 0.1, M.dark, cx, 2.8, HD - 0.12)
    const arch = new THREE.Mesh(new THREE.TorusGeometry(1.8, 0.11, 8, 24, Math.PI), M.stonePlain)
    arch.position.set(cx, 4.7, HD + 0.02); root.add(arch)
  }
  box(3.4, H - 2.85, 0.3, M.stone, 0, (H + 2.85) / 2, HD - 0.15) // ambang atas pintu
  box(3.9, 2.85, 0.08, M.glass, 0, 1.42, HD - 0.34).castShadow = false // kaca belakang daun geser
  // jendela lengkung samping (visual kaca di dinding kiri/kanan)
  for (const wz of [-4.5, 0, 4.5]) {
    box(0.08, 3.6, 2.2, M.glass, -HW - 0.02, 2.9, wz).castShadow = false
    box(0.1, 3.6, 0.09, M.dark, -HW - 0.04, 2.9, wz)
  }
  for (const wz of [-1.5, 3.5]) {
    box(0.08, 3.6, 2.2, M.glass, HW + 0.02, 2.9, wz).castShadow = false
    box(0.1, 3.6, 0.09, M.dark, HW + 0.04, 2.9, wz)
  }
  // lantai interior + plafon/atap
  box(HW * 2, 0.14, HD * 2, M.floor, 0, 0.07, 0).castShadow = false
  box(HW * 2 + 0.7, 0.35, HD * 2 + 0.7, M.stonePlain, 0, H + 0.17, 0)
  // cornice emas + parapet balustrade
  box(HW * 2 + 0.5, 0.42, 0.24, M.gold, 0, H - 0.45, HD + 0.12)
  box(HW * 2 + 0.5, 0.42, 0.24, M.gold, 0, H - 0.45, -HD - 0.12)
  box(0.24, 0.42, HD * 2 + 0.5, M.gold, -HW - 0.12, H - 0.45, 0)
  box(0.24, 0.42, HD * 2 + 0.5, M.gold, HW + 0.12, H - 0.45, 0)
  const balGeo = new THREE.CylinderGeometry(0.09, 0.13, 0.72, 8)
  const balusters = []
  for (let x = -HW + 0.5; x <= HW - 0.4; x += 0.62) { balusters.push([x, HD - 0.25]); balusters.push([x, -HD + 0.25]) }
  for (let z = -HD + 1.1; z <= HD - 1; z += 0.62) { balusters.push([-HW + 0.25, z]); balusters.push([HW - 0.25, z]) }
  const bal = new THREE.InstancedMesh(balGeo, M.stonePlain, balusters.length)
  const dummy = new THREE.Object3D()
  balusters.forEach(([x, z], i) => { dummy.position.set(x, H + 0.7, z); dummy.updateMatrix(); bal.setMatrixAt(i, dummy.matrix) })
  root.add(bal)
  box(HW * 2, 0.16, 0.4, M.stonePlain, 0, H + 1.12, HD - 0.25)
  box(HW * 2, 0.16, 0.4, M.stonePlain, 0, H + 1.12, -HD + 0.25)
  box(0.4, 0.16, HD * 2, M.stonePlain, -HW + 0.25, H + 1.12, 0)
  box(0.4, 0.16, HD * 2, M.stonePlain, HW - 0.25, H + 1.12, 0)
  // atap: AC, ventilasi, parabola
  box(3.2, 1.3, 2, M.steel, -7.5, H + 1, -4.5)
  cyl(0.55, 0.25, M.dark, -8.3, H + 1.78, -4.5); cyl(0.55, 0.25, M.dark, -6.7, H + 1.78, -4.5)
  box(1.8, 1, 1.4, M.steel, 5.5, H + 0.85, -5)
  const duct = cyl(0.32, 1.6, M.steel, 2.5, H + 0.9, -5.5); duct.rotation.z = Math.PI / 2.6
  const dish = new THREE.Mesh(new THREE.SphereGeometry(0.95, 16, 10, 0, Math.PI * 2, 0, Math.PI / 3),
    new THREE.MeshStandardMaterial({ color: 0xd8dde2, roughness: .5, side: THREE.DoubleSide }))
  dish.position.set(9.3, H + 1.25, -5.6); dish.rotation.x = Math.PI * 0.78; root.add(dish)
  cyl(0.05, 1.1, M.dark, 9.3, H + 0.85, -5.6)
  // kolom Ionic mengapit pintu + papan emas + perisai + jam digital
  for (const cx of [-2.55, 2.55]) {
    cyl(0.42, 4.9, M.stonePlain, cx, 2.65, HD + 0.75)
    box(1.15, 0.32, 1.15, M.stonePlain, cx, 0.22, HD + 0.75)
    box(1.2, 0.34, 1.2, M.stonePlain, cx, 5.28, HD + 0.75)
    for (const vx of [-0.38, 0.38]) {
      const volute = new THREE.Mesh(new THREE.TorusGeometry(0.17, 0.07, 8, 18), M.stonePlain)
      volute.position.set(cx + vx, 5.12, HD + 1.32); root.add(volute)
    }
  }
  box(7.6, 1.05, 0.35, M.stonePlain, 0, 5.85, HD + 0.55)
  signPlane('RP TOWN BANK', 7.2, 0.95, 0, 5.85, HD + 0.75, 0, '#b8860b', null, 104)
  const shield = cyl(0.52, 0.14, M.gold, 0, H + 0.95, HD + 0.1); shield.rotation.x = Math.PI / 2
  signPlane('12:00', 1.7, 0.5, 0, 3.35, HD + 0.06, 0, '#ffb020', '#14161c', 120)

  // pintu geser utama (2 daun) + pintu staf
  slidingDoor('utama-kiri', -0.85, HD - 0.15, 1.7, -1.75, 0)
  slidingDoor('utama-kanan', 0.85, HD - 0.15, 1.7, 1.75, 0)
  slidingDoor('staf', HW - 0.15, -6.2, 1.6, 0, 1.7, true)
  signPlane('STAFF ONLY', 1.7, 0.42, HW + 0.06, 3.15, -6.2, Math.PI / 2, '#ffffff', '#8a2f27', 72)

  // ---------- partisi interior ----------
  // vault kiri-atas: x -12..-6.4, z -8..-2.8, dinding tebal, pintu bulat
  box(0.4, 4.6, 5.2, M.stoneDark, -6.4, 2.3, -5.4)
  box(5.6, 4.6, 0.4, M.stoneDark, -9.2, 2.3, -2.8)
  // ruang staf antara vault & teller: x -6.4..-3.4, z -8..-2.8, pintu ke teller
  box(0.25, 4.2, 3.4, M.cream, -3.4, 2.1, -6.3)
  box(0.25, 4.2, 0.9, M.cream, -3.4, 2.1, -3.25)
  box(3, 4.2, 0.25, M.cream, -4.9, 2.1, -2.8)
  // sekat ATM kiri-depan (bukaan lebar ke ruang tunggu)
  box(0.25, 3.4, 4.6, M.cream, -8.6, 1.7, 5.7)
  // backdrop teller
  box(11.5, 3.6, 0.25, M.navy, 1.2, 1.8, -5.8)
  signPlane('TELLER', 3.4, 0.7, 1.2, 3.15, -5.65, 0, '#e8c832', null, 110)

  // ---------- vault: pintu bulat + isi brankas ----------
  {
    const door = cyl(1.25, 0.32, M.vault, -6.25, 1.45, -5.4); door.rotation.z = Math.PI / 2
    const ring = new THREE.Mesh(new THREE.TorusGeometry(0.52, 0.07, 10, 28), M.gold)
    ring.position.set(-6.02, 1.45, -5.4); ring.rotation.y = Math.PI / 2; root.add(ring)
    cyl(0.16, 0.22, M.gold, -6.0, 1.45, -5.4).rotation.z = Math.PI / 2
    for (let i = 0; i < 8; i++) {
      const a = i / 8 * Math.PI * 2
      cyl(0.09, 0.2, M.dark, -6.05, 1.45 + Math.sin(a) * 0.95, -5.4 + Math.cos(a) * 0.95).rotation.z = Math.PI / 2
    }
    signPlane('RUANG KHAZANAH', 3.6, 0.62, -6.15, 3.35, -5.4, Math.PI / 2, '#e8c832', null, 72)
    // tumpukan emas terlihat samar lewat celah? tidak: vault tertutup.
    INTERACT.push({ id: 'vault', kind: 'vault', label: 'Ruang Khazanah (Vault)', x: -5.7, z: -5.4 })
  }

  // ---------- ATM x3 dinding kiri ----------
  for (let i = 0; i < 3; i++) {
    const z = 5.2 - i * 2.6
    const g = new THREE.Group(); g.position.set(-11.35, 0, z); g.rotation.y = Math.PI / 2; root.add(g)
    box(0.95, 1.75, 0.62, M.navy, 0, 0.88, 0, g)
    box(0.68, 0.52, 0.05, M.screen, 0, 1.32, 0.33, g).castShadow = false
    box(0.6, 0.09, 0.05, M.dark, 0, 0.92, 0.33, g)
    box(0.34, 0.26, 0.05, M.steel, 0, 0.58, 0.33, g)
    const t = new THREE.MeshBasicMaterial({ map: textTex('ATM', '#39e6ff', null, 120), transparent: true, toneMapped: false })
    plane(0.8, 0.3, t, 0, 1.95, 0.2, 0, g)
    register(`ATM ${i + 1}`, -11.35, z, 0.7, 1.0)
    INTERACT.push({ id: `atm-${i + 1}`, kind: 'atm', label: `ATM ${i + 1}`, x: -10.55, z })
  }

  // ---------- ruang tunggu: 8 kursi + meja + tanaman ----------
  for (let r = 0; r < 2; r++) for (let i = 0; i < 4; i++)
    chair(-6.6 + i * 1.35, 4.9 - r * 2.5, Math.PI, 'Kursi tunggu')
  box(1.1, 0.08, 2.6, M.wood, -1.15, 0.48, 3.65); register('Meja ruang tunggu', -1.15, 3.65, 1.1, 2.6)
  for (const [px, pz] of [[-8, 7.1], [3.2, 7.1], [11, 7.1]]) {
    cyl(0.34, 0.55, M.stoneDark, px, 0.28, pz); cyl(0.5, 0.85, M.green, px, 0.95, pz)
    register('Tanaman', px, pz, 0.8, 0.8)
  }

  // ---------- teller 1-4 + antrean ----------
  for (let i = 0; i < 4; i++) {
    const x = -2.6 + i * 2.55
    box(2.3, 1.12, 0.85, M.woodDark, x, 0.56, -3.35)
    box(2.45, 0.09, 1.0, M.cream, x, 1.16, -3.35)
    box(2.3, 0.75, 0.06, M.glass, x, 1.62, -3.05).castShadow = false
    box(0.62, 0.42, 0.05, M.screen, x - 0.45, 1.48, -3.85).castShadow = false
    chair(x + 0.55, -4.35, 0, `Kursi teller ${i + 1}`)
    signPlane(`TELLER ${i + 1}`, 1.7, 0.4, x, 2.35, -3.2, 0, '#ffffff', '#24466e', 76)
    register(`Loket teller ${i + 1}`, x, -3.35, 2.45, 1.0)
    INTERACT.push({ id: `teller-${i + 1}`, kind: 'teller', label: `Teller ${i + 1}`, x, z: -2.55 })
  }
  for (let i = 0; i < 4; i++) {
    const x = -2.6 + i * 2.55
    cyl(0.05, 0.95, M.steel, x - 0.9, 0.48, -1.15)
    cyl(0.05, 0.95, M.steel, x + 0.9, 0.48, -1.15)
    const rope = cyl(0.035, 1.8, M.navy, x, 0.88, -1.15); rope.rotation.z = Math.PI / 2
  }

  // ---------- customer service kanan: 2 meja + kursi tamu + sofa ----------
  signPlane('CUSTOMER SERVICE', 4.2, 0.65, 9.4, 3.4, 2.6, -Math.PI / 2, '#24466e', null, 72)
  for (let i = 0; i < 2; i++) {
    const z = 0.6 + i * 3.6
    box(1.0, 0.78, 2.2, M.wood, 9.6, 0.39, z)
    box(1.12, 0.07, 2.34, M.cream, 9.6, 0.82, z)
    box(0.05, 0.42, 0.62, M.screen, 9.85, 1.12, z).castShadow = false
    register(`Meja customer service ${i + 1}`, 9.6, z, 1.12, 2.34)
    chair(8.35, z - 0.55, Math.PI / 2, 'Kursi customer service')
    chair(8.35, z + 0.55, Math.PI / 2, 'Kursi customer service')
    chair(10.75, z, -Math.PI / 2, `Kursi staf CS ${i + 1}`)
    INTERACT.push({ id: `cs-${i + 1}`, kind: 'cs', label: `Customer Service ${i + 1}`, x: 8.6, z })
  }
  sofa(9.2, -6.9, 0, 3.4, 'Sofa tunggu CS')

  // ---------- ruang staf: meja, lemari, kursi ----------
  box(1.9, 0.78, 0.9, M.wood, -4.9, 0.39, -6.9); register('Meja ruang staf', -4.9, -6.9, 1.9, 0.9)
  // lemari menempel dinding belakang ruang staf, jauh dari pintu vault
  box(2.4, 2.0, 0.5, M.woodDark, -4.9, 1.0, -7.65); register('Lemari ruang staf', -4.9, -7.65, 2.4, 0.5)
  chair(-4.9, -5.9, Math.PI, 'Kursi ruang staf')

  // lampu interior
  for (const [lx, lz] of [[-6, 2], [1, 1], [8, 1], [1, -3]]) {
    const l = new THREE.PointLight(0xffe2b0, 14, 17)
    l.position.set(lx, 5.2, lz); root.add(l)
    cyl(0.03, 0.8, M.dark, lx, 5.8, lz)
    const shade = cyl(0.34, 0.3, M.gold, lx, 5.35, lz); shade.castShadow = false
  }
  return { root, doors: DOORS, seats: SEATS, furniture: FURNITURE, interact: INTERACT }
}

function addBankCollision(root, furniture) {
  const mat = new THREE.MeshBasicMaterial({ visible: false })
  function wall(w, h, d, x, y, z) {
    const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat)
    m.position.set(x, y, z); m.name = 'BankTabrak'; m.visible = false; root.add(m)
  }
  const wx = (x1, x2, z, y1 = 0, y2 = H) => wall(x2 - x1, y2 - y1, 0.3, (x1 + x2) / 2, (y1 + y2) / 2, z)
  const wz = (z1, z2, x, y1 = 0, y2 = H) => wall(0.3, y2 - y1, z2 - z1, x, (y1 + y2) / 2, (z1 + z2) / 2)
  // eksterior: celah pintu utama & pintu staf saja; jendela tetap tertutup
  wx(-HW, -1.7, HD); wx(1.7, HW, HD)
  wx(-HW, HW, -HD)
  wz(-HD, HD, -HW)
  wz(-HD, -7, HW); wz(-5.4, HD, HW)
  // vault tertutup penuh (pintu bulat tidak bisa ditembus)
  wz(-8, -2.8, -6.4, 0, 4.6); wx(-12, -6.4, -2.8, 0, 4.6)
  // ruang staf: celah pintu ke teller z -4.6..-3.7 di x=-3.4
  wz(-8, -4.6, -3.4, 0, 4.2); wz(-3.7, -2.8, -3.4, 0, 4.2)
  wx(-6.4, -3.4, -2.8, 0, 4.2)
  // sekat ATM & backdrop teller
  wz(3.4, 8, -8.6, 0, 3.4)
  wx(-4.55, 6.95, -5.8, 0, 3.6)
  // plafon: kamera tidak menembus atap
  wall(HW * 2 + 0.7, 0.35, HD * 2 + 0.7, 0, H + 0.17, 0)
  // furnitur jadi collider setinggi ~1,05 m
  furniture.forEach((f) => wall(f.x2 - f.x1, 1.05, f.z2 - f.z1, (f.x1 + f.x2) / 2, 0.525, (f.z1 + f.z2) / 2))
  // kolom, singa, planter, tiang antrean
  for (const cx of [-2.55, 2.55]) wall(0.95, 5.4, 0.95, cx, 2.7, HD + 0.75)
  for (const sx of [-3.9, 3.9]) wall(1.15, 2.1, 1.55, sx, 1.05, 9.7)
  for (const px of [-7.5, 7.5]) wall(4.6, 0.9, 0.95, px, 0.45, 9.1)
  // lantai pijak: tapak + interior + tangga/ramp
  const floorMat = new THREE.MeshBasicMaterial({ visible: false })
  function floor(x1, x2, z1, z2, y) {
    const m = new THREE.Mesh(new THREE.PlaneGeometry(x2 - x1, z2 - z1), floorMat)
    m.rotation.x = -Math.PI / 2
    m.position.set((x1 + x2) / 2, y, (z1 + z2) / 2)
    m.name = 'BankLantai'; m.visible = false; m.userData.walkFloor = true; root.add(m)
  }
  floor(-19, 23, -13, 17, 0.14)
  floor(-HW, HW, -HD, HD, 0.15)
  floor(-3.2, 3.2, 8, 10.6, 0.3)
  floor(3.8, 5.4, 7.8, 11, 0.3)
}

export function addBank(scene) {
  if (!scene || scene.userData.bank) return scene?.userData.bankReplaced || []
  const { x: PX, y: PY, base: BASE } = BANK_PLOT
  const replaced = []
  const facility = scene.getObjectByName('TPX_Buildings_F19')
  if (facility) {
    facility.visible = false
    facility.userData.replaced = true
    facility.traverse((o) => { if (o.isMesh) o.userData.replaced = true })
    scene.userData.bankReplacedFacility = 'TPX_Buildings_F19'
  }
  const { root, doors, seats, furniture, interact } = buildBankModel()
  addBankCollision(root, furniture)
  root.traverse((o) => {
    if (o.isMesh && o.name !== 'BankTabrak' && o.name !== 'BankLantai') o.userData.noCollide = true
  })
  const wrap = new THREE.Group()
  wrap.name = 'TPX_Buildings_Bank'
  wrap.position.set(PX, PY, BASE)
  wrap.rotation.z = -Math.PI / 2
  const tilt = new THREE.Group()
  tilt.rotation.x = Math.PI / 2
  tilt.add(root); wrap.add(tilt); scene.add(wrap)
  // model (mx,my,mz) -> dunia (PX-mz, BASE+my, -(PY-mx)); depan ke barat
  const toWorld = (mx, my, mz) => [PX - mz, BASE + my, -(PY - mx)]
  doors.forEach((d) => {
    d.leaf.userData.bankDoor = {
      id: d.id, closedX: d.closedX, closedZ: d.closedZ,
      slideX: d.slideX, slideZ: d.slideZ, centerWorld: toWorld(...d.center),
    }
  })
  const pose = HAVEN_SEAT_POSE
  scene.userData.bankSeats = seats.map((s) => {
    const [cx, floorY, cz] = toWorld(s.x, s.y, s.z)
    const [exitX, , exitZ] = toWorld(s.exitX, s.y, s.exitZ)
    const yaw = Math.atan2(-Math.cos(s.ry), Math.sin(s.ry))
    const fx = Math.sin(yaw), fz = Math.cos(yaw)
    const fwd = pose.forwardByKind[s.kind] ?? 0.18
    const seatTopY = floorY + s.seatH
    const x = cx + fx * fwd, z = cz + fz * fwd, y = seatTopY - pose.rootDrop
    const hipsOffset = fwd - pose.hipsBehindRoot
    return {
      id: s.id, label: s.label, type: s.type, kind: s.kind, x, y, z, floorY, yaw,
      exitX, exitZ, centerX: cx, centerZ: cz, seatTopY, forwardShift: fwd,
      hipsX: cx + fx * hipsOffset, hipsY: y + pose.hipsAboveRoot, hipsZ: cz + fz * hipsOffset,
      hipsOffset, buttY: y + pose.buttAboveRoot, feetY: y + 0.01,
      backClearance: hipsOffset - pose.torsoBack + s.geom.back,
      frontClearance: s.geom.front - hipsOffset,
      shinClearance: fwd - pose.shinRadius - s.geom.baseFront,
      sideClearance: s.geom.side - pose.halfBodyWidth,
    }
  })
  scene.userData.bankInteract = interact.map((it) => {
    const [x, y, z] = toWorld(it.x, 0, it.z)
    return { ...it, x, y, z, floorY: y }
  })
  scene.userData.bankFurniture = furniture
  scene.userData.bankLayout = BANK_LAYOUT
  scene.userData.bank = true
  scene.userData.bankReplaced = replaced
  const [spawnX, spawnY, spawnZ] = toWorld(0, 0.14, 14)
  scene.userData.bankSpawn = { x: spawnX, y: spawnY, z: spawnZ, yaw: Math.PI / 2 }
  return replaced
}

export function collectBankDoors(root) {
  const doors = []
  if (!root) return doors
  root.traverse((o) => {
    const d = o.userData?.bankDoor
    if (d) { o.position.x = d.closedX; o.position.z = d.closedZ; doors.push({ ...d, leaf: o, t: 0, target: 0 }) }
  })
  return doors
}
export function collectBankSeats(root) { return root?.userData?.bankSeats || [] }
export function collectBankInteract(root) { return root?.userData?.bankInteract || [] }

// Pintu geser Bank: buka radius 3,4 m se-lantai, tutup lewat 4,2 m
// (sama persis pola THE HAVEN).
export function updateBankDoors(doors, pos, dt) {
  if (!doors?.length || !pos) return
  const step = Math.min(1, dt * 3.2)
  doors.forEach((d) => {
    const [cx, cy, cz] = d.centerWorld
    const dist = Math.hypot(pos.x - cx, pos.z - cz)
    const sameFloor = Math.abs(pos.y - (cy - 1.3)) < 2.4
    if (sameFloor && dist < 3.4) d.target = 1
    else if (!sameFloor || dist > 4.2) d.target = 0
    if (d.t !== d.target) {
      d.t += Math.sign(d.target - d.t) * Math.min(step, Math.abs(d.target - d.t))
      const e = d.t * d.t * (3 - 2 * d.t)
      d.leaf.position.x = d.closedX + d.slideX * e
      d.leaf.position.z = d.closedZ + d.slideZ * e
    }
  })
}

// Pilih titik interaksi Bank dari klik/tap: harus dalam jangkauan karakter
// dan sinar klik melewati dekat titiknya; dipilih terdekat ke karakter.
export const BANK_TAP_REACH = 2.8
export function pickBankInteractFromTap(points, me, rayOrigin, rayDir) {
  if (!points?.length || !me?.ready) return null
  const len = Math.hypot(rayDir.x, rayDir.y, rayDir.z)
  if (!len) return null
  const dx = rayDir.x / len, dy = rayDir.y / len, dz = rayDir.z / len
  let best = null, bestDist = Infinity
  for (const p of points) {
    if (Math.abs(me.y - p.floorY) > 1.6) continue
    const charDist = Math.hypot(me.x - p.x, me.z - p.z)
    if (charDist > BANK_TAP_REACH) continue
    const ox = p.x - rayOrigin.x, oy = p.y + 1.1 - rayOrigin.y, oz = p.z - rayOrigin.z
    const along = ox * dx + oy * dy + oz * dz
    if (along < 0 || along > 16) continue
    const rayDist = Math.hypot(ox - dx * along, oy - dy * along, oz - dz * along)
    if (rayDist > 1.15) continue
    if (charDist < bestDist) { best = p; bestDist = charDist }
  }
  return best
}
export function nearestBankInteract(points, me, maxDist = 2.2) {
  if (!points?.length || !me?.ready) return null
  let best = null, bestDist = maxDist
  for (const p of points) {
    if (Math.abs(me.y - p.floorY) > 1.6) continue
    const d = Math.hypot(me.x - p.x, me.z - p.z)
    if (d < bestDist) { best = p; bestDist = d }
  }
  return best
}
