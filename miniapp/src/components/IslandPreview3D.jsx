import { useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react'
import { Canvas, useFrame, useThree } from '@react-three/fiber'
import { OrbitControls } from '@react-three/drei'
import * as THREE from 'three'
import AdBillboard from './Billboard3D'

// ============================================================
// Preview pulau kecil 3D untuk layar pemilih peta (di luar peta asli).
// 1 pulau kecil: 1 rumah di tengah + 5 pohon, dan 3 rumah panggung di area air
// yang disambung dermaga kayu. Semuanya dibuat dari primitif three.js
// (tanpa file .glb) jadi ringan & langsung tampil.
//
// Ini HANYA tampilan preview. Peta asli (TownMap3D / TownWalk / file .glb)
// tidak disentuh sama sekali — baru dimuat saat pemain menekan "Jelajahi".
// ============================================================

// Peta yang memakai preview pulau kecil ini (key dari lib/maps.js). Peta lain
// tetap memakai preview lamanya (LPM = gambar 2D, lainnya = Peta 3D).
// Kosongkan array ini untuk mematikan preview pulau sepenuhnya.
const ISLAND_PREVIEW_MAP_KEYS = ['kawasan-pantai']
export const hasIslandPreview = (mapKey) => ISLAND_PREVIEW_MAP_KEYS.includes(mapKey)

const TOP_INSET = 130 // area header + pemilih peta di atas (px)
const BOTTOM_INSET = 84 // bottom nav (px)
const ELEVATION = THREE.MathUtils.degToRad(58) // sudut kamera dari permukaan laut

// Panjang & lebar area yang harus muat di layar (satuan dunia).
const SPAN_LONG = 27
const SPAN_CROSS = 23
// Makin besar = pulau makin kecil di layar (banyak laut di sekelilingnya, seperti referensi).
const FIT_MARGIN = 1.7
const CENTER_X = 7 // titik tengah isi scene di sumbu X (pulau di kiri, rumah air di kanan)

const WATER_Y = 0
const LAND_Y = 0.55
const PIER_Y = 0.95

const C = {
  ocean: '#0b78c2',
  sand: '#d9e8c6',
  shallow: '#4fc3e8',
  trunk: '#7a4a2a',
  leaf: '#1fb524',
  wall: '#efe9dc',
  roof: '#8b8173',
  wood: '#b07a45',
  woodDark: '#6b4423',
  plank: '#a0693a',
  cabinRoof: '#8a5a30',
  door: '#4a2d17',
}

// ---------- Laut ----------
export function Ocean({ color }) {
  const geo = useMemo(() => {
    const g = new THREE.PlaneGeometry(420, 420, 110, 110)
    g.rotateX(-Math.PI / 2)
    g.userData.base = g.attributes.position.array.slice()
    return g
  }, [])

  useFrame(({ clock }) => {
    const t = clock.elapsedTime
    const pos = geo.attributes.position
    const base = geo.userData.base
    for (let i = 0; i < pos.count; i++) {
      const x = base[i * 3]
      const z = base[i * 3 + 2]
      pos.array[i * 3 + 1] = WATER_Y + Math.sin(x * 0.32 + t * 0.9) * 0.1 + Math.cos(z * 0.27 + t * 0.7) * 0.09
    }
    pos.needsUpdate = true
  })

  return (
    <mesh geometry={geo} receiveShadow>
      <meshLambertMaterial color={color} flatShading />
    </mesh>
  )
}

// ---------- Pulau ----------
function Island() {
  const geo = useMemo(() => {
    const g = new THREE.CylinderGeometry(4.6, 5.4, 1.4, 14, 1)
    const p = g.attributes.position
    for (let i = 0; i < p.count; i++) {
      const x = p.getX(i)
      const z = p.getZ(i)
      const a = Math.atan2(z, x)
      const k = 1 + Math.sin(a * 3 + 0.6) * 0.09 + Math.sin(a * 5 + 1.7) * 0.06
      p.setX(i, x * k)
      p.setZ(i, z * k)
    }
    g.computeVertexNormals()
    return g
  }, [])

  return (
    <group>
      {/* gradasi air dangkal di sekitar pulau */}
      <mesh position={[0, WATER_Y + 0.26, 0]} rotation={[-Math.PI / 2, 0, 0]}>
        <circleGeometry args={[7, 40]} />
        <meshBasicMaterial color={C.shallow} transparent opacity={0.28} depthWrite={false} />
      </mesh>
      <mesh geometry={geo} position={[0, LAND_Y - 0.7, 0]} castShadow receiveShadow>
        <meshLambertMaterial color={C.sand} flatShading />
      </mesh>
    </group>
  )
}

function Tree({ x, z, s = 1 }) {
  return (
    <group position={[x, LAND_Y, z]} scale={s}>
      <mesh position={[0, 0.28, 0]} castShadow>
        <cylinderGeometry args={[0.08, 0.12, 0.56, 6]} />
        <meshLambertMaterial color={C.trunk} flatShading />
      </mesh>
      <mesh position={[0, 1.18, 0]} scale={[1, 1.06, 1]} castShadow>
        <icosahedronGeometry args={[0.8, 1]} />
        <meshLambertMaterial color={C.leaf} flatShading />
      </mesh>
    </group>
  )
}

// 5 pohon melingkar di sekeliling rumah tengah
const TREES = Array.from({ length: 5 }, (_, i) => {
  const a = (Math.PI * 2 * i) / 5 + 0.35
  const r = 2.85 + (i % 2) * 0.25
  return { x: Math.cos(a) * r, z: Math.sin(a) * r, s: 0.92 + ((i * 37) % 10) / 80 }
})

function PyramidRoof({ radius, height, color, y }) {
  return (
    <mesh position={[0, y, 0]} rotation={[0, Math.PI / 4, 0]} castShadow>
      <coneGeometry args={[radius, height, 4]} />
      <meshLambertMaterial color={color} flatShading />
    </mesh>
  )
}

function CenterHouse() {
  return (
    <group position={[0, LAND_Y, 0]}>
      <mesh position={[0, 0.55, 0]} castShadow receiveShadow>
        <boxGeometry args={[1.9, 1.1, 1.9]} />
        <meshLambertMaterial color={C.wall} flatShading />
      </mesh>
      <PyramidRoof radius={1.65} height={1.0} color={C.roof} y={1.6} />
    </group>
  )
}

// ---------- Dermaga & rumah panggung ----------
function Pier({ from, to, width = 1 }) {
  const dx = to[0] - from[0]
  const dz = to[1] - from[1]
  const len = Math.hypot(dx, dz)
  const theta = Math.atan2(dz, dx)
  const posts = Math.max(2, Math.round(len / 1.3))
  const ux = dx / len
  const uz = dz / len
  const px = -uz // arah tegak lurus dermaga
  const pz = ux

  return (
    <group>
      <mesh position={[(from[0] + to[0]) / 2, PIER_Y, (from[1] + to[1]) / 2]} rotation={[0, -theta, 0]} castShadow receiveShadow>
        <boxGeometry args={[len, 0.12, width]} />
        <meshLambertMaterial color={C.plank} flatShading />
      </mesh>
      {Array.from({ length: posts + 1 }, (_, i) => {
        const f = i / posts
        const cx = from[0] + dx * f
        const cz = from[1] + dz * f
        return [-1, 1].map((side) => (
          <mesh key={`${i}-${side}`} position={[cx + px * (width / 2) * side, PIER_Y + 0.15, cz + pz * (width / 2) * side]} castShadow>
            <cylinderGeometry args={[0.07, 0.07, 1.6, 6]} />
            <meshLambertMaterial color={C.woodDark} flatShading />
          </mesh>
        ))
      })}
    </group>
  )
}

function StiltHouse({ x, z, faceTo }) {
  // pintu menghadap ke arah dermaga (faceTo = titik yang dituju pintu)
  const yaw = -Math.atan2(faceTo[1] - z, faceTo[0] - x)
  return (
    <group position={[x, 0, z]} rotation={[0, yaw, 0]}>
      {[
        [-1.3, -1.3],
        [1.3, -1.3],
        [-1.3, 1.3],
        [1.3, 1.3],
      ].map(([sx, sz]) => (
        <mesh key={`${sx}${sz}`} position={[sx, PIER_Y - 0.6, sz]} castShadow>
          <cylinderGeometry args={[0.11, 0.11, 2.1, 6]} />
          <meshLambertMaterial color={C.woodDark} flatShading />
        </mesh>
      ))}
      <mesh position={[0, PIER_Y + 0.05, 0]} castShadow receiveShadow>
        <boxGeometry args={[3.1, 0.15, 3.1]} />
        <meshLambertMaterial color={C.plank} flatShading />
      </mesh>
      <mesh position={[0, PIER_Y + 0.13 + 0.55, 0]} castShadow receiveShadow>
        <boxGeometry args={[2.1, 1.1, 2.1]} />
        <meshLambertMaterial color={C.wood} flatShading />
      </mesh>
      <mesh position={[1.06, PIER_Y + 0.13 + 0.4, 0]}>
        <boxGeometry args={[0.06, 0.7, 0.5]} />
        <meshLambertMaterial color={C.door} flatShading />
      </mesh>
      <group position={[0, PIER_Y + 0.13 + 1.1, 0]}>
        <PyramidRoof radius={1.8} height={0.95} color={C.cabinRoof} y={0.47} />
      </group>
    </group>
  )
}

// Titik-titik tata letak (sumbu X = arah dermaga dari pulau)
const PIER_START = [3.4, 0]
const JUNCTION = [10, 0]
const HOUSES = [
  { x: 15.2, z: 0 },
  { x: 13.2, z: -6.4 },
  { x: 13.2, z: 6.4 },
]

// ---------- Waktu dunia: Pagi / Siang / Sore (Senja) / Malam ----------
// Jam yang sama dengan getWorldPhase() di App.jsx dan langit peta 3D asli:
// Pagi 05-11, Siang 11-16, Senja 16-19, Malam 19-05. Matahari dipakai di siang
// hari (naik 05:00-06:30, turun & oranye 16:30-19:00), bulan di malam hari.
// Disalin ringkas dari CelestialBody (TownMap3D.jsx) supaya file peta asli
// tidak perlu diubah.
export function getSunPhase(t) {
  const ramp = (a, b, x) => THREE.MathUtils.clamp((x - a) / (b - a), 0, 1)
  let sun = 0
  if (t >= 5 && t < 6.5) sun = ramp(5, 6.5, t)
  else if (t >= 6.5 && t < 16.5) sun = 1
  else if (t >= 16.5 && t < 19) sun = 1 - ramp(16.5, 19, t)
  const inDusk = t >= 16.5 && t < 19
  const inDawn = t >= 5 && t < 6.5
  const sunset = inDusk ? ramp(16.5, 19, t) : inDawn ? 1 - ramp(5, 6.5, t) : 0
  return { sun, sunset }
}

// Tampilan laut & cahaya per fase (warna disamakan dengan getSky() di TownWalk).
export function getLook(t) {
  if (t >= 5 && t < 11) return { name: 'pagi', ocean: '#1d86cc', hemi: ['#dbeeff', '#1d5f94', 0.95], dir: ['#fff4dc', 1.5] }
  if (t >= 11 && t < 16) return { name: 'siang', ocean: '#0b78c2', hemi: ['#cfe9ff', '#1d5f94', 1.05], dir: ['#ffffff', 1.7] }
  if (t >= 16 && t < 19) return { name: 'senja', ocean: '#2b7cc0', hemi: ['#ffe2cc', '#3f5f96', 1.1], dir: ['#ffcfa6', 1.45] }
  return { name: 'malam', ocean: '#0f4585', hemi: ['#9fb4f0', '#1c3262', 1.15], dir: ['#b4c4ff', 0.95] }
}

// Jam sekarang (desimal, mis. 17.5 = 17:30), diperbarui tiap 30 detik.
export function useHour() {
  const get = () => {
    const d = new Date()
    return d.getHours() + d.getMinutes() / 60
  }
  const [hour, setHour] = useState(get)
  useEffect(() => {
    const id = setInterval(() => setHour(get()), 30_000)
    return () => clearInterval(id)
  }, [])
  return hour
}

let glowTex = null
function getGlowTexture() {
  if (glowTex) return glowTex
  const size = 128
  const canvas = document.createElement('canvas')
  canvas.width = size
  canvas.height = size
  const ctx = canvas.getContext('2d')
  const g = ctx.createRadialGradient(size / 2, size / 2, 0, size / 2, size / 2, size / 2)
  g.addColorStop(0, 'rgba(255,255,255,1)')
  g.addColorStop(0.35, 'rgba(255,255,255,0.55)')
  g.addColorStop(1, 'rgba(255,255,255,0)')
  ctx.fillStyle = g
  ctx.fillRect(0, 0, size, size)
  glowTex = new THREE.CanvasTexture(canvas)
  return glowTex
}

const SKY_TMP = new THREE.Vector3()
const SUN_COLOR = new THREE.Color('#fff3c4')
const SUNSET_COLOR = new THREE.Color('#ff7a3d')
const MOON_COLOR = new THREE.Color('#eaf1ff')
const MOON_GLOW = new THREE.Color('#9fb8ff')

// Lintasan benda langit di layar (koordinat dunia): matahari bergerak kiri -> kanan
// dari 05:00 sampai 19:00, bulan kiri -> kanan dari 19:00 sampai 05:00.
// Rentang X dibedakan HP (potret) vs desktop supaya tetap masuk bingkai kamera.
const ARC_PORTRAIT = { x: 8, y: 48, z: 8, hump: 4 }
const ARC_LANDSCAPE = { x: 18, y: 30, z: 12, hump: 8 }

function arcPosition(progress, portrait) {
  const a = portrait ? ARC_PORTRAIT : ARC_LANDSCAPE
  const p = THREE.MathUtils.clamp(progress, 0, 1)
  return [(p * 2 - 1) * a.x, a.y + Math.sin(p * Math.PI) * a.hump, a.z]
}

// Satu benda langit: kind 'sun' (hanya siang hari) atau 'moon' (hanya malam hari).
// Muncul/menghilang lewat crossfade di jam transisi (bukan tiba-tiba).
// `screen` (opsional): tempel ke LAYAR, bukan dunia -> dipakai peta besar yang memenuhi layar (LPM),
// supaya matahari/bulan tetap kelihatan di pita atas walau kamera digeser/diputar.
//   { depthK, sizeK, xNdc: [kiri, kanan], yPx, humpPx, shiftPx }
export function SkyBody({ kind, hour, portrait, screen = null }) {
  const isSun = kind === 'sun'
  const radius = screen ? (isSun ? 1 : 0.77) : isSun ? 2.6 : 2.0
  const groupRef = useRef()
  const spinRef = useRef()
  const glowRef = useRef()
  const glowMatRef = useRef()
  const bodyMatRef = useRef()
  const glowTexture = useMemo(() => getGlowTexture(), [])

  const { sun, sunset } = getSunPhase(hour)
  const strength = isSun ? sun : 1 - sun
  // progres lintasan: matahari 05->19, bulan 19->05 (lewat tengah malam)
  // Bulan masuk dari kiri saat senja (matahari turun di kanan) & keluar di kanan saat pagi.
  const moonProgress = hour >= 19 ? (hour - 19) / 10 : hour < 5 ? (hour + 5) / 10 : hour < 12 ? 1 : 0
  const progress = isSun ? (hour - 5) / 14 : moonProgress
  const position = arcPosition(progress, portrait)
  const color = isSun ? SUN_COLOR.clone().lerp(SUNSET_COLOR, sunset) : MOON_COLOR
  const glow = isSun ? color : MOON_GLOW

  useFrame(({ clock, camera, size }) => {
    const t = clock.elapsedTime
    if (screen && groupRef.current) {
      const depth = camera.position.length() * screen.depthK
      const th = Math.tan(THREE.MathUtils.degToRad(camera.fov) / 2)
      const p = THREE.MathUtils.clamp(progress, 0, 1)
      const ndcX = THREE.MathUtils.lerp(screen.xNdc[0], screen.xNdc[1], p)
      // yPx dihitung dari atas layar; kamera punya view offset (shiftPx) yang menggeser isi ke bawah
      const ndcY = 1 - (2 * (screen.yPx - screen.humpPx * Math.sin(p * Math.PI) - screen.shiftPx)) / size.height
      SKY_TMP.set(ndcX * depth * th * camera.aspect, ndcY * depth * th, -depth)
      camera.localToWorld(SKY_TMP)
      groupRef.current.position.copy(SKY_TMP)
      groupRef.current.scale.setScalar(depth * screen.sizeK)
    }
    if (spinRef.current) spinRef.current.rotation.y = t * 0.05
    if (bodyMatRef.current) bodyMatRef.current.opacity = strength
    if (glowMatRef.current) glowMatRef.current.opacity = 0.9 * strength
    const pulse = 1 + Math.sin(t * 1.6 + (isSun ? 0 : 2)) * 0.05
    if (glowRef.current) glowRef.current.scale.setScalar(radius * 4.6 * pulse)
  })

  return (
    <group ref={groupRef} position={screen ? undefined : position} visible={strength > 0.01}>
      <sprite ref={glowRef} renderOrder={0}>
        <spriteMaterial ref={glowMatRef} color={glow} map={glowTexture} transparent depthWrite={false} blending={THREE.AdditiveBlending} fog={false} toneMapped={false} />
      </sprite>
      <group ref={spinRef}>
        <mesh renderOrder={1}>
          <icosahedronGeometry args={[radius, 1]} />
          <meshBasicMaterial ref={bodyMatRef} color={color} transparent fog={false} toneMapped={false} />
        </mesh>
      </group>
    </group>
  )
}

// Billboard di laut sebelah utara pulau (koordinat lokal scene, sama seperti pulau & dermaga).
// Gambar iklannya ikut `billboard.imageUrl` dari lib/maps.js (kosong = putih polos).
const BILLBOARD_LOCAL = [-2, -9.6]
const BILLBOARD_PANEL_WIDTH = 7 // lebar panel (satuan dunia); makin besar = billboard makin besar

function IslandBillboard({ portrait, imageUrl }) {
  const footprint = useMemo(() => {
    // lokal -> dunia (ikut translasi CENTER_X & putaran mode potret di <Scene>)
    const lx = BILLBOARD_LOCAL[0] - CENTER_X
    const lz = BILLBOARD_LOCAL[1]
    const wx = portrait ? -lz : lx
    const wz = portrait ? lx : lz
    // AdBillboard memakai ukuran area (maxDim * 0.16 = lebar panel); y dipilih supaya dasar tiang pas di permukaan laut.
    const maxDim = BILLBOARD_PANEL_WIDTH / 0.16
    // AdBillboard menaruh dasar tiang di center.y - size.y/2 + maxDim*0.01; dibalik di sini supaya dasarnya pas di laut.
    const baseY = -0.05
    return { center: { x: wx, y: baseY + 0.5 - maxDim * 0.01, z: wz }, size: { x: maxDim, y: 1, z: maxDim } }
  }, [portrait])
  return <AdBillboard footprint={footprint} offsetXFactor={0} offsetZFactor={0} imageUrl={imageUrl ?? null} />
}

function Scene({ portrait }) {
  return (
    // Mode potret: putar scene supaya dermaga memanjang ke bawah layar (lebih pas buat HP).
    <group rotation={[0, portrait ? -Math.PI / 2 : 0, 0]}>
      <group position={[-CENTER_X, 0, 0]}>
        <Island />
        <CenterHouse />
        {TREES.map((t, i) => (
          <Tree key={i} {...t} />
        ))}

        <Pier from={PIER_START} to={JUNCTION} />
        <mesh position={[JUNCTION[0], PIER_Y, JUNCTION[1]]} castShadow receiveShadow>
          <boxGeometry args={[1.8, 0.14, 1.8]} />
          <meshLambertMaterial color={C.plank} flatShading />
        </mesh>
        {HOUSES.map((h) => (
          <Pier key={`p${h.x}${h.z}`} from={JUNCTION} to={[h.x, h.z]} width={0.9} />
        ))}
        {HOUSES.map((h) => (
          <StiltHouse key={`h${h.x}${h.z}`} x={h.x} z={h.z} faceTo={JUNCTION} />
        ))}
      </group>
    </group>
  )
}

// Pose kamera. JAUH = seluruh pulau muat di layar (sudut tinggi). DEKAT = hasil zoom
// saat peta diketuk: lebih dekat & sudut rendah (horizon kelihatan), sudut serendah
// batas OrbitControls (maxPolarAngle). Jaraknya = jarak yang membuat lebar terlihat = NEAR_WIDTH_*.
const TARGET = new THREE.Vector3(0, 0.6, 0)
const FAR_POLAR = Math.PI / 2 - ELEVATION
const NEAR_POLAR = 1.3 // rad dari atas; = maxPolarAngle di OrbitControls
// Lebar dunia yang terlihat di layar saat zoom (di bidang target). Dihitung dari LEBAR layar,
// bukan dari jarak jauh, supaya pulau + rumah air + billboard muat sama baiknya di HP pendek/tinggi.
const NEAR_WIDTH_PORTRAIT = 28
const NEAR_WIDTH_LANDSCAPE = 36
const NEAR_MIN_DIST = 16
const ZOOM_MS = 1000

const easeInOut = (x) => (x < 0.5 ? 4 * x * x * x : 1 - Math.pow(-2 * x + 2, 3) / 2)
const lerpAngle = (a, b, t) => a + Math.atan2(Math.sin(b - a), Math.cos(b - a)) * t

// Atur kamera: muat di area kosong (di antara header & bottom nav) + animasi zoom
// jauh <-> dekat saat `zoomed` berubah.
function CameraRig({ portrait, zoomed }) {
  const { camera, size, controls } = useThree()
  const fit = useRef(60)
  const near = useRef(40)
  const anim = useRef(null)
  const zoomedRef = useRef(zoomed)
  const mounted = useRef(false)

  const place = (r, polar, az) => {
    camera.position.set(
      TARGET.x + r * Math.sin(polar) * Math.sin(az),
      TARGET.y + r * Math.cos(polar),
      TARGET.z + r * Math.sin(polar) * Math.cos(az),
    )
    camera.lookAt(TARGET)
    if (controls) controls.update()
  }
  const poseFor = (z) =>
    z
      ? { r: near.current, polar: NEAR_POLAR }
      : { r: fit.current, polar: FAR_POLAR }

  // ukuran layar / orientasi berubah: hitung ulang jarak "muat" lalu langsung pindah (tanpa animasi)
  useLayoutEffect(() => {
    const availH = Math.max(120, size.height - TOP_INSET - BOTTOM_INSET)
    const vfov = THREE.MathUtils.degToRad(camera.fov)
    const aspect = size.width / size.height
    const hfov = 2 * Math.atan(Math.tan(vfov / 2) * aspect)
    const spanH = portrait ? SPAN_CROSS : SPAN_LONG
    const spanV = portrait ? SPAN_LONG : SPAN_CROSS

    const distW = spanH / 2 / Math.tan(hfov / 2)
    const neededV = spanV * Math.sin(ELEVATION) + 5 // tinggi tampak di layar (dengan tinggi rumah)
    const distV = (neededV / (2 * Math.tan(vfov / 2))) * (size.height / availH)
    fit.current = Math.max(distW, distV) * FIT_MARGIN
    const visibleW = portrait ? NEAR_WIDTH_PORTRAIT : NEAR_WIDTH_LANDSCAPE
    near.current = THREE.MathUtils.clamp(visibleW / (2 * Math.tan(hfov / 2)), NEAR_MIN_DIST, fit.current * 0.95)

    // geser tampilan supaya pulau berada di tengah area kosong, bukan di tengah layar penuh
    camera.aspect = aspect
    const shift = (TOP_INSET - BOTTOM_INSET) / 2
    camera.setViewOffset(size.width, size.height, 0, -shift, size.width, size.height)
    camera.updateProjectionMatrix()

    anim.current = null
    if (controls) controls.enabled = true
    const { r, polar } = poseFor(zoomedRef.current)
    place(r, polar, 0)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [camera, size, portrait, controls])

  // diketuk: animasikan dari posisi kamera SEKARANG (boleh sudah diputar user) ke pose tujuan
  useEffect(() => {
    zoomedRef.current = zoomed
    if (!mounted.current) {
      mounted.current = true
      return
    }
    const off = camera.position.clone().sub(TARGET)
    const from = {
      r: off.length(),
      polar: Math.acos(THREE.MathUtils.clamp(off.y / off.length(), -1, 1)),
      az: Math.atan2(off.x, off.z),
    }
    const to = poseFor(zoomed)
    anim.current = { from, to: { ...to, az: 0 }, t0: performance.now() }
    if (controls) controls.enabled = false
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [zoomed])

  useFrame(() => {
    const an = anim.current
    if (!an) return
    const k = Math.min(1, (performance.now() - an.t0) / ZOOM_MS)
    const e = easeInOut(k)
    place(
      an.from.r + (an.to.r - an.from.r) * e,
      an.from.polar + (an.to.polar - an.from.polar) * e,
      lerpAngle(an.from.az, an.to.az, e),
    )
    if (k >= 1) {
      anim.current = null
      if (controls) controls.enabled = true
    }
  })

  return null
}

export function usePortrait() {
  const get = () => typeof window !== 'undefined' && window.innerHeight > window.innerWidth
  const [portrait, setPortrait] = useState(get)
  useEffect(() => {
    const onResize = () => setPortrait(get())
    window.addEventListener('resize', onResize)
    return () => window.removeEventListener('resize', onResize)
  }, [])
  return portrait
}

export default function IslandPreview3D({ billboard = null }) {
  const boxRef = useRef(null)
  const portrait = usePortrait()
  const hour = useHour()
  const look = getLook(hour)
  const [zoomed, setZoomed] = useState(false)

  // Ketukan = jari/mouse naik di titik yang hampir sama dengan saat turun & singkat.
  // Geseran (memutar) dan cubit 2 jari TIDAK dihitung ketukan.
  const tap = useRef(null)
  const onPointerDown = (e) => {
    if (tap.current) tap.current.multi = true // jari ke-2 = cubit
    else tap.current = { x: e.clientX, y: e.clientY, t: performance.now(), multi: false }
  }
  const onPointerUp = (e) => {
    const d = tap.current
    tap.current = null
    if (!d || d.multi) return
    const moved = Math.hypot(e.clientX - d.x, e.clientY - d.y)
    if (moved < 8 && performance.now() - d.t < 400) setZoomed((z) => !z)
  }
  const onPointerCancel = () => {
    tap.current = null
  }

  return (
    <div
      ref={boxRef}
      className="island-preview"
      aria-label="Preview pulau"
      onPointerDown={onPointerDown}
      onPointerUp={onPointerUp}
      onPointerCancel={onPointerCancel}
    >
      <Canvas shadows dpr={[1, 2]} camera={{ fov: 38, near: 1, far: 1200, position: [0, 40, 25] }}>
        <color attach="background" args={[look.ocean]} />
        <hemisphereLight color={look.hemi[0]} groundColor={look.hemi[1]} intensity={look.hemi[2]} />
        <directionalLight
          position={[14, 26, 10]}
          color={look.dir[0]}
          intensity={look.dir[1]}
          castShadow
          shadow-mapSize={[1024, 1024]}
          shadow-camera-left={-22}
          shadow-camera-right={22}
          shadow-camera-top={22}
          shadow-camera-bottom={-22}
          shadow-camera-near={1}
          shadow-camera-far={80}
          shadow-bias={-0.0006}
        />
        <Ocean color={look.ocean} />
        <Scene portrait={portrait} />
        <IslandBillboard portrait={portrait} imageUrl={billboard?.imageUrl} />
        <SkyBody kind="sun" hour={hour} portrait={portrait} />
        <SkyBody kind="moon" hour={hour} portrait={portrait} />
        <CameraRig portrait={portrait} zoomed={zoomed} />
        <OrbitControls
          makeDefault
          target={[0, 0.6, 0]}
          enablePan={false}
          enableDamping
          dampingFactor={0.08}
          minPolarAngle={0.25}
          maxPolarAngle={1.3}
          minDistance={14}
          maxDistance={130}
        />
      </Canvas>
    </div>
  )
}
