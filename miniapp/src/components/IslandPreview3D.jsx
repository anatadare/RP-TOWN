import { useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react'
import { Canvas, useFrame, useThree } from '@react-three/fiber'
import { OrbitControls } from '@react-three/drei'
import * as THREE from 'three'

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
function Ocean() {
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
      <meshLambertMaterial color={C.ocean} flatShading />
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

// Atur kamera supaya seluruh scene muat di area kosong (di antara header & bottom nav)
function Rig({ portrait }) {
  const { camera, size } = useThree()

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
    const dist = Math.max(distW, distV) * FIT_MARGIN

    camera.position.set(0, Math.sin(ELEVATION) * dist, Math.cos(ELEVATION) * dist)
    camera.lookAt(0, 0.6, 0)
    camera.userData.fitDist = dist

    // geser tampilan supaya pulau berada di tengah area kosong, bukan di tengah layar penuh
    camera.aspect = aspect
    const shift = (TOP_INSET - BOTTOM_INSET) / 2
    camera.setViewOffset(size.width, size.height, 0, -shift, size.width, size.height)
    camera.updateProjectionMatrix()
  }, [camera, size, portrait])

  return null
}

function usePortrait() {
  const get = () => typeof window !== 'undefined' && window.innerHeight > window.innerWidth
  const [portrait, setPortrait] = useState(get)
  useEffect(() => {
    const onResize = () => setPortrait(get())
    window.addEventListener('resize', onResize)
    return () => window.removeEventListener('resize', onResize)
  }, [])
  return portrait
}

export default function IslandPreview3D() {
  const boxRef = useRef(null)
  const portrait = usePortrait()

  return (
    <div ref={boxRef} className="island-preview" aria-label="Preview pulau">
      <Canvas shadows dpr={[1, 2]} camera={{ fov: 38, near: 1, far: 1200, position: [0, 40, 25] }}>
        <color attach="background" args={[C.ocean]} />
        <hemisphereLight args={['#cfe9ff', '#1d5f94', 1.05]} />
        <directionalLight
          position={[14, 26, 10]}
          intensity={1.7}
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
        <Ocean />
        <Scene portrait={portrait} />
        <Rig portrait={portrait} />
        <OrbitControls
          target={[0, 0.6, 0]}
          enablePan={false}
          enableDamping
          dampingFactor={0.08}
          minPolarAngle={0.25}
          maxPolarAngle={1.3}
          minDistance={16}
          maxDistance={130}
        />
      </Canvas>
    </div>
  )
}
