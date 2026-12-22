import { useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react'
import { Canvas, useFrame, useThree } from '@react-three/fiber'
import { OrbitControls } from '@react-three/drei'
import * as THREE from 'three'
import AdBillboard from './Billboard3D'
import DATA from '../lib/lpmMiniatureData'
import { lpmPreviewTarget } from '../lib/lpmPreviewTargets'
import { Ocean, SkyBody, getLook, useHour, usePortrait } from './IslandPreview3D'

// ============================================================
// Preview peta LPM sebagai MINIATUR 3D (pengganti gambar 2D di layar pemilih peta).
// 8 pulau dengan rumah, pohon, danau, sungai & jembatan, plus matahari/bulan sesuai
// jam dan billboard di laut. Bentuk pulau/posisi rumah/pohon/jembatan diambil dari
// gambar referensi peta LPM (lib/lpmMiniatureData.js). Semuanya primitif three.js,
// tanpa file .glb.
//
// Ini HANYA tampilan preview. Peta asli LPM (TownWalk / lpm.glb) tidak disentuh --
// baru dimuat saat pemain menekan "Jelajahi".
// ============================================================

// Peta yang memakai miniatur ini (key dari lib/maps.js). Kosongkan array untuk kembali
// ke preview 2D lama (MapPreview2D) tanpa ubah apa pun lagi.
const LPM_MINIATURE_MAP_KEYS = ['lpm']
export const hasLpmMiniature = (mapKey) => LPM_MINIATURE_MAP_KEYS.includes(mapKey)

const TOP_INSET = 130 // area header + pemilih peta di atas (px)
const BOTTOM_INSET = 84 // bottom nav (px)
const ELEVATION = THREE.MathUtils.degToRad(62) // sudut kamera dari permukaan laut (hampir dari atas, sedikit miring)
const SHIFT_PX = (TOP_INSET - BOTTOM_INSET) / 2

const LAND_Y = 0.55 // tinggi tepi pantai
const TOP_Y = LAND_Y + 0.12 // tinggi permukaan krem di atas pantai
const CLIFF_BOTTOM = -1.3
const BRIDGE_Y = 0.7

const C = {
  rim: '#d6c39b',
  cliff: '#a98f5c',
  core: '#c3c3a6',
  coreSide: '#b0b093',
  shallow: '#4fc3e8',
  trunk: '#7a4a2a',
  leaf: ['#1fb524', '#25a826', '#1b9f2a'],
  wall: '#efe9dc',
  roof: '#8b8173',
  roofDark: '#6f675b',
  door: '#c4631a',
  window: '#7e8da0',
  plank: '#9a928c',
  post: '#5e5650',
}

// ---------- bentuk dari data ----------
// Data: (x, z). Shape three.js memakai (x, y) dengan y = -z, lalu dirotasi supaya y -> -z dunia.
const toShape = (outer, holes = []) => {
  const sh = new THREE.Shape(outer.map(([x, z]) => new THREE.Vector2(x, -z)))
  holes.forEach((h) => sh.holes.push(new THREE.Path(h.map(([x, z]) => new THREE.Vector2(x, -z)))))
  return sh
}
const extruded = (outer, holes, depth) => {
  const g = new THREE.ExtrudeGeometry(toShape(outer, holes), { depth, bevelEnabled: false, curveSegments: 1 })
  g.rotateX(-Math.PI / 2) // sisi y shape -> -z dunia, kedalaman ekstrusi -> naik (+y)
  return g
}

function Islands() {
  const parts = useMemo(
    () =>
      DATA.islands.map((isl) => {
        const base = extruded(isl.outer, isl.holes, LAND_Y - CLIFF_BOTTOM)
        const tops = isl.inner.map((p) => extruded(p.outer, p.holes, 0.12))
        // lapisan air dangkal: bentuk pulau diperbesar sedikit dari titik tengahnya
        const cx = isl.outer.reduce((a, p) => a + p[0], 0) / isl.outer.length
        const cz = isl.outer.reduce((a, p) => a + p[1], 0) / isl.outer.length
        const grown = isl.outer.map(([x, z]) => [cx + (x - cx) * 1.07, cz + (z - cz) * 1.07])
        const halo = new THREE.ShapeGeometry(toShape(grown), 1)
        halo.rotateX(-Math.PI / 2)
        return { base, tops, halo }
      }),
    [],
  )
  return (
    <group>
      {parts.map((p, i) => (
        <group key={i}>
          <mesh geometry={p.halo} position={[0, 0.22, 0]}>
            <meshBasicMaterial color={C.shallow} transparent opacity={0.3} depthWrite={false} />
          </mesh>
          <mesh geometry={p.base} position={[0, CLIFF_BOTTOM, 0]} castShadow receiveShadow>
            <meshLambertMaterial attach="material-0" color={C.rim} flatShading />
            <meshLambertMaterial attach="material-1" color={C.cliff} flatShading />
          </mesh>
          {p.tops.map((g, j) => (
            <mesh key={j} geometry={g} position={[0, LAND_Y, 0]} receiveShadow>
              <meshLambertMaterial attach="material-0" color={C.core} flatShading />
              <meshLambertMaterial attach="material-1" color={C.coreSide} flatShading />
            </mesh>
          ))}
        </group>
      ))}
    </group>
  )
}

function Tree({ x, z, d, shade }) {
  const r = (d / 2) * 0.98
  const trunkH = r * 0.7
  return (
    <group position={[x, TOP_Y, z]}>
      <mesh position={[0, trunkH / 2, 0]} castShadow>
        <cylinderGeometry args={[r * 0.13, r * 0.18, trunkH, 6]} />
        <meshLambertMaterial color={C.trunk} flatShading />
      </mesh>
      <mesh position={[0, trunkH + r * 0.72, 0]} scale={[1, 1.05, 1]} castShadow>
        <icosahedronGeometry args={[r, 1]} />
        <meshLambertMaterial color={C.leaf[shade % C.leaf.length]} flatShading />
      </mesh>
    </group>
  )
}

// Atap pelana (prisma segitiga): bubungan memanjang di sumbu X.
function gableRoofGeometry(w, d, h) {
  const a = [-w / 2, 0, d / 2] // depan-kiri bawah
  const b = [w / 2, 0, d / 2] // depan-kanan bawah
  const c = [w / 2, 0, -d / 2] // belakang-kanan bawah
  const e = [-w / 2, 0, -d / 2] // belakang-kiri bawah
  const rl = [-w / 2, h, 0] // bubungan kiri
  const rr = [w / 2, h, 0] // bubungan kanan
  const tri = (p, q, r) => [...p, ...q, ...r]
  const v = [
    ...tri(a, b, rr), ...tri(a, rr, rl), // lereng depan
    ...tri(c, e, rl), ...tri(c, rl, rr), // lereng belakang
    ...tri(e, a, rl), // gable kiri
    ...tri(b, c, rr), // gable kanan
  ]
  const g = new THREE.BufferGeometry()
  g.setAttribute('position', new THREE.Float32BufferAttribute(v, 3))
  g.computeVertexNormals()
  return g
}

function House({ x, z, yaw }) {
  const W = 2.5
  const Dp = 2.2
  const Hh = 1.15
  const roofGeo = useMemo(() => gableRoofGeometry(W + 0.5, Dp + 0.5, 1.0), [])
  return (
    <group position={[x, TOP_Y, z]} rotation={[0, THREE.MathUtils.degToRad(yaw), 0]}>
      <mesh position={[0, Hh / 2, 0]} castShadow receiveShadow>
        <boxGeometry args={[W, Hh, Dp]} />
        <meshLambertMaterial color={C.wall} flatShading />
      </mesh>
      <mesh geometry={roofGeo} position={[0, Hh, 0]} castShadow>
        <meshLambertMaterial color={C.roof} flatShading side={THREE.DoubleSide} />
      </mesh>
      {/* pintu & jendela di sisi depan (+z) */}
      <mesh position={[-0.2, 0.42, Dp / 2 + 0.02]}>
        <boxGeometry args={[0.5, 0.84, 0.06]} />
        <meshLambertMaterial color={C.door} flatShading />
      </mesh>
      {[0.78, -0.95].map((wx) => (
        <mesh key={wx} position={[wx, 0.65, Dp / 2 + 0.02]}>
          <boxGeometry args={[0.45, 0.4, 0.05]} />
          <meshLambertMaterial color={C.window} flatShading />
        </mesh>
      ))}
    </group>
  )
}

function Bridge({ pts, w }) {
  const { segs, joints, posts } = useMemo(() => {
    const segs = []
    const posts = []
    for (let i = 0; i < pts.length - 1; i++) {
      const [x0, z0] = pts[i]
      const [x1, z1] = pts[i + 1]
      const len = Math.hypot(x1 - x0, z1 - z0)
      segs.push({ cx: (x0 + x1) / 2, cz: (z0 + z1) / 2, len, ang: Math.atan2(z1 - z0, x1 - x0) })
      const n = Math.max(0, Math.floor(len / 3.2))
      for (let k = 1; k <= n; k++) {
        const f = k / (n + 1)
        posts.push([x0 + (x1 - x0) * f, z0 + (z1 - z0) * f])
      }
    }
    return { segs, joints: pts.slice(1, -1), posts }
  }, [pts])
  return (
    <group>
      {segs.map((s, i) => (
        <mesh key={i} position={[s.cx, BRIDGE_Y, s.cz]} rotation={[0, -s.ang, 0]} castShadow receiveShadow>
          <boxGeometry args={[s.len, 0.14, w]} />
          <meshLambertMaterial color={C.plank} flatShading />
        </mesh>
      ))}
      {joints.map(([x, z], i) => (
        <mesh key={i} position={[x, BRIDGE_Y, z]} castShadow receiveShadow>
          <cylinderGeometry args={[w / 2, w / 2, 0.14, 12]} />
          <meshLambertMaterial color={C.plank} flatShading />
        </mesh>
      ))}
      {posts.map(([x, z], i) => (
        <mesh key={i} position={[x, (BRIDGE_Y - 0.07 + CLIFF_BOTTOM) / 2, z]} castShadow>
          <cylinderGeometry args={[0.13, 0.13, BRIDGE_Y - 0.07 - CLIFF_BOTTOM, 6]} />
          <meshLambertMaterial color={C.post} flatShading />
        </mesh>
      ))}
    </group>
  )
}

// ---------- Billboard di laut (laut terbuka di antara pulau kiri-atas, kiri-bawah & tengah) ----------
// Sengaja di tengah peta, bukan di tepi depan, supaya tidak menutupi pulau saat kamera zoom dari bawah.
// Gambar iklan ikut `billboard.imageUrl` dari lib/maps.js (kosong = polos).
const BILLBOARD_LOCAL = [-10.7, -3.3]
const BILLBOARD_PANEL_WIDTH = 8.5

function LpmBillboard({ portrait, imageUrl }) {
  const footprint = useMemo(() => {
    // lokal -> dunia (ikut putaran mode potret di <Scene>)
    const [lx, lz] = BILLBOARD_LOCAL
    const wx = portrait ? -lz : lx
    const wz = portrait ? lx : lz
    // AdBillboard menaruh dasar tiang di center.y - size.y/2 + maxDim*0.01; dibalik supaya dasarnya pas di laut.
    const maxDim = BILLBOARD_PANEL_WIDTH / 0.16
    const baseY = -0.05
    return { center: { x: wx, y: baseY + 0.5 - maxDim * 0.01, z: wz }, size: { x: maxDim, y: 1, z: maxDim } }
  }, [portrait])
  return <AdBillboard footprint={footprint} offsetXFactor={0} offsetZFactor={0} imageUrl={imageUrl ?? null} />
}

// Penanda hasil search bar preview: cincin cyan berdenyut + pin di titik
// bangunan yang dipilih (koordinat lokal miniatur, ikut putaran potret).
function FocusMarker({ target }) {
  const ref = useRef(null)
  useFrame(({ clock }) => {
    if (!ref.current) return
    const k = 1 + Math.sin(clock.elapsedTime * 4) * 0.18
    ref.current.scale.set(k, 1, k)
  })
  if (!target) return null
  return (
    <group position={[target.x, TOP_Y + 0.12, target.z]}>
      <mesh ref={ref} rotation={[-Math.PI / 2, 0, 0]}>
        <ringGeometry args={[1.05, 1.35, 40]} />
        <meshBasicMaterial color="#7fe7ff" transparent opacity={0.95} side={THREE.DoubleSide} depthWrite={false} />
      </mesh>
      <mesh position={[0, 1.15, 0]}>
        <coneGeometry args={[0.42, 1.15, 18]} />
        <meshBasicMaterial color="#ff4dd8" />
      </mesh>
      <mesh position={[0, 1.95, 0]}>
        <sphereGeometry args={[0.42, 18, 14]} />
        <meshBasicMaterial color="#ff4dd8" />
      </mesh>
    </group>
  )
}

function Scene({ portrait, focusTarget }) {
  return (
    // Mode potret: putar peta 90 derajat supaya sisi panjangnya vertikal (lebih pas di layar HP).
    <group rotation={[0, portrait ? -Math.PI / 2 : 0, 0]}>
      <Islands />
      <FocusMarker target={focusTarget} />
      {DATA.bridges.map((b, i) => (
        <Bridge key={i} pts={b.pts} w={b.w} />
      ))}
      {DATA.trees.map(([x, z, d], i) => (
        <Tree key={i} x={x} z={z} d={d} shade={i} />
      ))}
      {DATA.houses.map(([x, z, yaw], i) => (
        <House key={i} x={x} z={z} yaw={yaw} />
      ))}
    </group>
  )
}

// ---------- Kamera ----------
// Interaksi SAMA dengan preview Kawasan Pantai (IslandPreview3D): 1 jari / drag = putar,
// cubit / scroll = zoom, tanpa geser. Ketuk peta = zoom pelan ke sudut rendah (horizon kelihatan),
// ketuk lagi = kembali. Geseran, putaran & cubit 2 jari TIDAK dihitung ketukan.
//
// Pose kamera. JAUH = seluruh peta muat di layar (sudut tinggi). DEKAT = hasil zoom saat diketuk:
// lebih dekat & sudut serendah batas OrbitControls (maxPolarAngle). Jarak DEKAT dihitung dari
// LEBAR layar supaya hasilnya sama baiknya di HP pendek/tinggi.
const TARGET = new THREE.Vector3(0, 0.3, 0)
const FAR_POLAR = Math.PI / 2 - ELEVATION
const NEAR_POLAR = 1.3 // rad dari atas; = maxPolarAngle di OrbitControls
const NEAR_WIDTH_PORTRAIT = 30 // lebar dunia yang terlihat saat zoom (di bidang target)
const NEAR_WIDTH_LANDSCAPE = 46
const NEAR_MIN_DIST = 20
const ZOOM_MS = 1000

const easeInOut = (x) => (x < 0.5 ? 4 * x * x * x : 1 - Math.pow(-2 * x + 2, 3) / 2)
const lerpAngle = (a, b, t) => a + Math.atan2(Math.sin(b - a), Math.cos(b - a)) * t

// Atur kamera: peta muat di area kosong (antara header & bottom nav) + animasi zoom jauh <-> dekat.
function CameraRig({ portrait, zoomed, focusTarget, focusNonce }) {
  const { camera, size, controls } = useThree()
  const fit = useRef(100)
  const near = useRef(60)
  const anim = useRef(null)
  const zoomedRef = useRef(zoomed)
  const mounted = useRef(false)
  const targetRef = useRef(TARGET.clone())
  const focusDist = useRef(24)
  const lastFocusNonce = useRef(null)
  // Koordinat lokal miniatur -> dunia (ikut putaran mode potret di <Scene>).
  const focusWorld = focusTarget
    ? new THREE.Vector3(portrait ? -focusTarget.z : focusTarget.x, 0.3, portrait ? focusTarget.x : focusTarget.z)
    : null
  const focusWorldRef = useRef(null)
  focusWorldRef.current = focusWorld

  const place = (r, polar, az, target = targetRef.current) => {
    targetRef.current.copy(target)
    camera.position.set(
      target.x + r * Math.sin(polar) * Math.sin(az),
      target.y + r * Math.cos(polar),
      target.z + r * Math.sin(polar) * Math.cos(az),
    )
    camera.lookAt(target)
    if (controls) {
      controls.target.copy(target)
      controls.update()
    }
  }
  const startAnim = (to, toTarget) => {
    const off = camera.position.clone().sub(targetRef.current)
    const from = {
      r: off.length(),
      polar: Math.acos(THREE.MathUtils.clamp(off.y / Math.max(off.length(), 0.001), -1, 1)),
      az: Math.atan2(off.x, off.z),
    }
    anim.current = { from, to: { ...to, az: 0 }, fromTarget: targetRef.current.clone(), toTarget: toTarget.clone(), t0: performance.now() }
    if (controls) controls.enabled = false
  }
  const poseFor = (z) => (z ? { r: near.current, polar: NEAR_POLAR } : { r: fit.current, polar: FAR_POLAR })

  // ukuran layar / orientasi berubah: hitung ulang jarak "muat" lalu langsung pindah (tanpa animasi)
  useLayoutEffect(() => {
    const availH = Math.max(120, size.height - TOP_INSET - BOTTOM_INSET)
    const vfov = THREE.MathUtils.degToRad(camera.fov)
    const aspect = size.width / size.height
    const hfov = 2 * Math.atan(Math.tan(vfov / 2) * aspect)
    const spanH = (portrait ? DATA.depth : DATA.width) + 4
    const spanV = (portrait ? DATA.width : DATA.depth) + 4
    const distW = spanH / 2 / Math.tan(hfov / 2)
    const distV = ((spanV * Math.sin(ELEVATION) + 4) / (2 * Math.tan(vfov / 2))) * (size.height / availH)
    fit.current = Math.max(distW, distV)
    const visibleW = portrait ? NEAR_WIDTH_PORTRAIT : NEAR_WIDTH_LANDSCAPE
    near.current = THREE.MathUtils.clamp(visibleW / (2 * Math.tan(hfov / 2)), NEAR_MIN_DIST, fit.current * 0.95)
    focusDist.current = THREE.MathUtils.clamp(17 / (2 * Math.tan(hfov / 2)), 13, near.current)

    // geser tampilan supaya peta berada di tengah area kosong, bukan di tengah layar penuh
    camera.aspect = aspect
    camera.setViewOffset(size.width, size.height, 0, -SHIFT_PX, size.width, size.height)
    camera.updateProjectionMatrix()

    anim.current = null
    if (controls) {
      controls.enabled = true
      controls.minDistance = 8
      controls.maxDistance = fit.current * 1.35
    }
    const focused = zoomedRef.current && focusWorldRef.current
    const { r, polar } = focused ? { r: focusDist.current, polar: NEAR_POLAR } : poseFor(zoomedRef.current)
    place(r, polar, 0, focused ? focusWorldRef.current : TARGET)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [camera, size, portrait, controls])

  // diketuk: animasikan dari posisi kamera SEKARANG (boleh sudah diputar user) ke pose tujuan
  useEffect(() => {
    zoomedRef.current = zoomed
    if (!mounted.current) {
      mounted.current = true
      return
    }
    if (lastFocusNonce.current === focusNonce && focusNonce) return // animasi fokus yang jalan
    const toTarget = zoomed && focusWorldRef.current ? focusWorldRef.current : TARGET
    const to = zoomed && focusWorldRef.current ? { r: focusDist.current, polar: NEAR_POLAR } : poseFor(zoomed)
    startAnim(to, toTarget)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [zoomed])

  // Hasil search bar preview dipilih: kamera bergerak + zoom ke bangunan itu.
  useEffect(() => {
    if (!focusNonce || !focusWorldRef.current) return
    lastFocusNonce.current = focusNonce
    zoomedRef.current = true
    startAnim({ r: focusDist.current, polar: NEAR_POLAR }, focusWorldRef.current)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [focusNonce])

  useFrame(() => {
    const an = anim.current
    if (!an) return
    const k = Math.min(1, (performance.now() - an.t0) / ZOOM_MS)
    const e = easeInOut(k)
    place(
      an.from.r + (an.to.r - an.from.r) * e,
      an.from.polar + (an.to.polar - an.from.polar) * e,
      lerpAngle(an.from.az, an.to.az, e),
      an.fromTarget.clone().lerp(an.toTarget, e),
    )
    if (k >= 1) {
      anim.current = null
      if (controls) controls.enabled = true
    }
  })

  return null
}

export default function LpmMiniature3D({ billboard = null, focusRequest = null }) {
  const portrait = usePortrait()
  const hour = useHour()
  const look = getLook(hour)
  const [zoomed, setZoomed] = useState(false)
  const [focusTarget, setFocusTarget] = useState(null)
  useEffect(() => {
    if (!focusRequest?.buildingKey) return
    const target = lpmPreviewTarget(focusRequest.buildingKey)
    if (!target) return
    setFocusTarget(target)
    setZoomed(true)
  }, [focusRequest])
  // Matahari/bulan menempel ke layar di pita atas (di bawah header), bergerak kiri -> kanan sesuai jam.
  const sky = { depthK: 0.45, sizeK: 0.021, xNdc: [-0.62, 0.62], yPx: 66, humpPx: 12, shiftPx: SHIFT_PX }

  // Ketukan = jari/mouse naik di titik yang hampir sama dengan saat turun & singkat.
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
      className="island-preview"
      aria-label="Miniatur peta LPM"
      onPointerDown={onPointerDown}
      onPointerUp={onPointerUp}
      onPointerCancel={onPointerCancel}
    >
      <Canvas shadows dpr={[1, 2]} camera={{ fov: 38, near: 1, far: 1500, position: [0, 100, 60] }}>
        <color attach="background" args={[look.ocean]} />
        <hemisphereLight color={look.hemi[0]} groundColor={look.hemi[1]} intensity={look.hemi[2]} />
        <directionalLight
          position={[26, 46, 20]}
          color={look.dir[0]}
          intensity={look.dir[1]}
          castShadow
          shadow-mapSize={[2048, 2048]}
          shadow-camera-left={-44}
          shadow-camera-right={44}
          shadow-camera-top={44}
          shadow-camera-bottom={-44}
          shadow-camera-near={1}
          shadow-camera-far={140}
          shadow-bias={-0.0006}
        />
        <Ocean color={look.ocean} />
        <Scene portrait={portrait} focusTarget={focusTarget} />
        <LpmBillboard portrait={portrait} imageUrl={billboard?.imageUrl} />
        <SkyBody kind="sun" hour={hour} portrait={portrait} screen={sky} />
        <SkyBody kind="moon" hour={hour} portrait={portrait} screen={sky} />
        <CameraRig portrait={portrait} zoomed={zoomed} focusTarget={focusTarget} focusNonce={focusRequest?.nonce || null} />
        <OrbitControls
          makeDefault
          target={[TARGET.x, TARGET.y, TARGET.z]}
          enablePan={false}
          enableDamping
          dampingFactor={0.08}
          minPolarAngle={0.25}
          maxPolarAngle={1.3}
        />
      </Canvas>
    </div>
  )
}
