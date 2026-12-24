import { Suspense, useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { Canvas, useFrame, useThree } from '@react-three/fiber'
import { useGLTF, useAnimations } from '@react-three/drei'
import * as THREE from 'three'
import { MAPS } from '../lib/maps'
import { WalkBillboard } from './Billboard3D'
import { buildWalkWorld, ROAD_LIFT } from '../lib/walkWorld'
import { solveOrbitCamera } from '../lib/cameraCollision'
import { createPlayer, stepPlayer, PLAYER } from '../lib/walkController'
import { buildInteriorWorld, HOUSE } from '../lib/houseInterior'
import { makeVisitBuilding, nearestVisitBuilding } from '../lib/houseVisit'
import HouseInterior, { InteriorWatcher } from './HouseInterior'
import HouseInteriorPantai, { PantaiInteriorWatcher } from './HouseInteriorPantai'
import { buildPantaiInteriorWorld, makeInteriorCam, PW, PD, BALKON_D } from '../lib/houseInteriorPantai'
import HouseInteriorLpm, { LpmInteriorWatcher } from './HouseInteriorLpm'
import { buildLpmInteriorWorld, makeLpmInteriorCam, PW as LPM_PW, PD as LPM_PD, BALKON_D as LPM_BALKON_D } from '../lib/houseInteriorLpm'
import { cloneSkinnedScene } from '../lib/skinnedClone'
import { PHONE_OFFSET_POS, PHONE_OFFSET_ROT, PHONE_GRIP_SHIFT, PHONE_BACK_SHIFT, applyPhonePose, alignPhoneUpright } from './PhonePose'
import FoldablePhone from './FoldablePhone'
import BarPhone from './BarPhone'
import { getAnyPhoneVariant, isBarPhone } from './phoneCatalog'
import { useWalkNet, ANIM_IDLE, ANIM_WALK, ANIM_RUN, ANIM_JUMP } from '../lib/walkNet'
import RemotePlayers from './RemotePlayers'
import PhoneInventory from './PhoneInventory'
import PhoneButton from './PhoneButton'
import ChatPanel from './ChatPanel'
import ChatBubble3D from './ChatBubble3D'
import GatchaReveal from './GatchaReveal'
import PhoneOverlay from './phone/PhoneOverlay'
import RpCameraHud, { RpCaptureBridge } from './RpCameraHud'
import { getMyItems, equipItem, unequipItem, claimStarterBox } from '../lib/items'
import { addPantaiHouses, pantaiBackdropTransform } from '../lib/pantaiHouses'
import { addPantaiSeaHouses } from '../lib/pantaiLaut'
import { fetchHouseDoorStates, setHouseDoorLocked, doorErrorText } from '../lib/houseDoors'
import { addLpmHouses, lpmBackdropTransform } from '../lib/lpmHouses'
import { addHavenBar, collectHavenDoors, collectHavenSeats, updateHavenDoors, collectHavenMenuTables, setHavenMenuBookVisible, collectHavenBilliard } from '../lib/havenBar'
import { createBilliardGame, resetRack, shoot as shootBilliard, stepBilliard, aimGuide, billiardUiSnapshot, poolLocalToWorld, billiardCamPose, billiardBlendStep, billiardHidesCharacter, pickBilliardFromTap, poolBallColor, poolBallStripe, POOL_TABLE } from '../lib/havenBilliard'
import { HAVEN_MENU_FPP_SRC as havenMenuFpp } from '../assets/havenMenuFpp'
import { HAVEN_DRINKS, pickMenuTableFromTap, rayDistanceToPoint, createMenuAnim, startMenuOpen, startMenuClose, stepMenuAnim, menuAnimProgress, menuBookPose, buildMenuSpreads, nextSpreadIndex, prevSpreadIndex, swipeSpreadDir, menuFppBlend, menuFppPose, menuFppHidesCharacter, MENU_FPP_FOV, characterFppColors, recolorFppPixels, menuOpenGate } from '../lib/havenMenu'
import { addBank, collectBankDoors, collectBankSeats, collectBankInteract, updateBankDoors, pickBankInteractFromTap, nearestBankInteract } from '../lib/bank'
import {
  SEATED_CAM_TARGET_LIFT,
  SEATED_LOOK_DROP,
  SEAT_POPUP_KEEP_DIST,
  isTapGesture,
  pickSeatFromTap,
  seatedCamDist,
  shouldStand,
} from '../lib/havenSeatUx'
import { collectCullables, updateCullables, revealQueued, primeCullables } from '../lib/lpmPerf'
import { raiseTrees } from '../lib/treeRaise'
import { resolveTeleportSpawn } from '../lib/teleport'
import {
  lockTelegramSwipe,
  unlockTelegramSwipe,
  hapticSelect,
  requestTelegramFullscreen,
  exitTelegramFullscreen,
  lockTelegramOrientation,
  unlockTelegramOrientation,
} from '../lib/telegram'

// Mode Jelajahi paling enak dipakai landscape (kamera lebih lega, joystick &
// tombol lompat gak numpuk di layar sempit). Pas komponen ini kepasang, coba
// paksa ke landscape; pas kelepas (keluar mode Jelajahi), otomatis balik lagi
// ke portrait -- gak nyisa efek ke layar biasa (peta/beranda dkk tetap potret
// seperti biasa, sesuai desain mini app ini).
//
// Di Android/Telegram WebView biasanya BENERAN bisa dipaksa muter (lewat
// Screen Orientation API + fullscreen). Di iOS Safari, API paksa-orientasi
// ini emang gak didukung sama sekali (batasan dari Apple, bukan dari kode) --
// buat kasus itu kita cuma kasih ajakan buat muter HP-nya manual; begitu
// diputer, layout udah otomatis responsif jadi pas duluan.
function useLandscapeLock() {
  const [isLandscape, setIsLandscape] = useState(
    () => typeof window !== 'undefined' && window.innerWidth >= window.innerHeight
  )

  useEffect(() => {
    function check() {
      setIsLandscape(window.innerWidth >= window.innerHeight)
    }
    check()
    window.addEventListener('resize', check)
    window.addEventListener('orientationchange', check)

    requestTelegramFullscreen()
    let selfFullscreen = false
    try {
      if (document.documentElement.requestFullscreen && !document.fullscreenElement) {
        document.documentElement
          .requestFullscreen()
          .then(() => {
            selfFullscreen = true
          })
          .catch(() => {})
      }
    } catch {
      // Fullscreen API gak ada / ditolak browser -- lanjut aja, gak fatal.
    }
    try {
      screen.orientation?.lock?.('landscape')?.catch(() => {})
    } catch {
      // Screen Orientation API gak didukung (mis. iOS Safari) -- fallback-nya
      // ya ajakan muter manual di bawah (lihat isLandscape).
    }
    lockTelegramOrientation()

    return () => {
      window.removeEventListener('resize', check)
      window.removeEventListener('orientationchange', check)
      try {
        screen.orientation?.unlock?.()
      } catch {
        // diabaikan
      }
      unlockTelegramOrientation()
      exitTelegramFullscreen()
      if (selfFullscreen && document.fullscreenElement) {
        document.exitFullscreen?.().catch(() => {})
      }
    }
  }, [])

  return isLandscape
}

// Mode "Jelajahi": jalan-jalan langsung di dalam peta 3D (third-person)
// pakai karakter yang dipilih warga. Bisa jalan, lari, dan lompat.
//
//  - walkWorld.js      : bangun tanah + tembok + batang pohon dari data .glb
//  - walkController.js : fisika karakter (murni JS, sudah dites di Node)
//  - file ini          : jembatan ke three.js/React + kontrol sentuh/keyboard

// Sama seperti TownMap3D: file peta diekspor Z-up, diputar -90 derajat di X.
const AXIS_FIX = -Math.PI / 2

// Urutan penting: 'TPX_RoadsOutlines' harus dicek sebelum 'TPX_Roads'.
const GROUP_PREFIXES = ['TPX_RoadsOutlines', 'TPX_Roads', 'TPX_Buildings', 'TPX_Waterways', 'TPX_Trees', 'TPX_GreenAreas']

// Batang pohon = mesh kecil (32 vertex); tajuk = mesh besar (128 vertex).
const TRUNK_MAX_VERTS = 40

// Pohon di mode jelajah dibikin lebih tinggi (lib/treeRaise.js) supaya
// pandangan ke depan gak ketutup tajuk. Hanya di salinan scene mode jelajah.

// Kamera dikunci di jarak ini terus (gak ada lagi tombol/scroll buat zoom).
// curDist di WalkPlayer masih boleh lebih DEKAT dari angka ini kalau ada
// obstacle/bangunan nutupin (lihat komentar di WalkPlayer), tapi gak akan
// pernah lebih JAUH dari CAM_DEFAULT_DIST.
const CAM_DEFAULT_DIST = 6.5
const CAM_MIN_PITCH = 0.04
const CAM_MAX_PITCH = 1.25
const CAM_DEFAULT_PITCH = 0.42
// Kamera RP (kamera HP karakter): rentang miring lebih lebar biar bisa dongak.
// Jarak selfie = panjang lengan; FOV beda dikit antara kamera belakang & depan.
const RP_MIN_PITCH = -0.6
const RP_MAX_PITCH = 0.9
const RP_SELFIE_DIST = 0.95
const RP_FOV = { back: 62, front: 70 }
const WORLD_FOV = 55

// Tiang billboard kecil dianggap penghalang bulat (kayak batang pohon) supaya
// karakter gak tembus. Sengaja lebih lebar dari tiangnya yang tipis: panel
// billboard menggantung ~1.25 m di atas tanah & lebarnya 2.7 m, jadi tanpa
// jarak segini kepala karakter (1.75 m) bisa nembus ujung panel.
const BILLBOARD_COLLIDER_RADIUS = 0.9

// Kamera di dalam rumah: third-person dekat di belakang karakter (ala GTA).
// Ada plafon, jadi tinggi kamera dibatasi (maxY) dan sudut mendongak/menunduk
// dibatasi. Kalau ada tembok di belakang, kamera ditarik mendekat otomatis
// (castWalls2D di houseInterior.js). maxY = tinggi plafon - 0.3.
const INTERIOR_CAM = { pitch: 0.2, dist: 3.2, minPitch: 0.03, maxPitch: 0.5, maxY: HOUSE.wallH - 0.3 }

const JOY_RADIUS = 54 // px, jarak geser maksimum knob joystick

// Di dalam Rumah Pantai, cahaya scene sama dengan mode luar (peta asli terlihat di
// balik jendela, jadi harus ikut jam dunia). Interior sendiri tidak memakai lampu
// scene (kecerahannya dipanggang, lihat HouseInteriorPantai.jsx). Ambient ditambah
// sedikit supaya karakter tidak terlalu gelap di dalam rumah, terutama malam hari.
const PANTAI_CHAR_BOOST = 0.25

// Nama node bangunan bernomor ("TPX_Buildings_12") dari mesh itu atau induknya.
function buildingKeyOf(obj) {
  for (let o = obj; o; o = o.parent) {
    if (/^TPX_Buildings_\d+$/.test(o.name || '')) return o.name
  }
  return null
}

function groupOf(obj) {
  for (let o = obj; o; o = o.parent) {
    const n = o.name || ''
    for (const p of GROUP_PREFIXES) if (n.startsWith(p)) return p
  }
  return null
}

// Langit mengikuti jam dunia yang sama dengan `getWorldPhase` di App.jsx.
function getSky() {
  const hour = new Date().getHours()
  if (hour >= 5 && hour < 11) return { color: '#a9d4ff', sun: 1.15, ambient: 0.75, hemi: ['#dbeeff', '#6f8f6a'] }
  if (hour >= 11 && hour < 16) return { color: '#8cc4f5', sun: 1.3, ambient: 0.8, hemi: ['#d6ecff', '#6f8f6a'] }
  if (hour >= 16 && hour < 19) return { color: '#f2a273', sun: 1.0, ambient: 0.6, hemi: ['#ffd2b0', '#5a5a6e'] }
  return { color: '#1b2340', sun: 0.55, ambient: 0.6, hemi: ['#6b7fd9', '#232a45'] }
}

// ---------------------------------------------------------------------------
// Baca segitiga dari scene (koordinat dunia) buat dunia tabrakan.
// ---------------------------------------------------------------------------
function extractWorldData(root) {
  const out = { water: [], green: [], roads: [], floors: [], buildings: [], buildingBases: [], trunks: [], doors: [] }
  const perBuilding = new Map() // 'TPX_Buildings_12' -> [x,y,z,...] (segitiga bangunan itu)
  const targets = {
    TPX_Waterways: out.water,
    TPX_GreenAreas: out.green,
    TPX_RoadsOutlines: out.roads,
    TPX_Buildings: out.buildings,
  }
  const tmp = new THREE.Vector3()

  root.traverse((obj) => {
    if (!obj.isMesh || !obj.geometry) return
    // Daun pintu depan rumah panggung laut (lib/pantaiLaut.js): tabrakannya DINAMIS -- ruas
    // garis di bukaan pintu saat tertutup, dimatikan saat terbuka (DoorSystem + world.setDoorOpen).
    // Dibaca sekarang, selagi daun masih di posisi tertutup.
    const pd = obj.userData.pantaiDoor
    if (pd) {
      obj.updateWorldMatrix(true, false)
      const P = (x, y, z) => tmp.set(x, y, z).applyMatrix4(obj.matrixWorld).clone()
      const h0 = P(0, 0, 0), h1 = P(pd.w, 0, 0), top = P(0, 0, pd.h)
      out.doors.push({
        num: pd.num,
        x1: h0.x, z1: h0.z, x2: h1.x, z2: h1.z, // ruas daun tertutup (engsel -> ujung bebas)
        y1: Math.min(h0.y, top.y), y2: Math.max(h0.y, top.y),
        cx: (h0.x + h1.x) / 2, cz: (h0.z + h1.z) / 2, cy: h0.y, // titik tengah daun (buat jarak "dekat pintu")
        open: pd.open, // sudut ayun terbuka (rad)
      })
      return
    }
    // rumah lama yang sudah diganti, dan kulit visual rumah baru: bukan tabrakan
    if (obj.userData.replaced || obj.userData.noCollide) return
    // lantai rumah panggung laut (lib/pantaiLaut.js): pijakan tambahan, bukan jalan/tembok
    if (obj.userData.walkFloor) {
      const fp = obj.geometry.getAttribute('position')
      const fi = obj.geometry.index
      const fn = fi ? fi.count : fp.count
      for (let k = 0; k < fn; k++) {
        tmp.fromBufferAttribute(fp, fi ? fi.getX(k) : k).applyMatrix4(obj.matrixWorld)
        out.floors.push(tmp.x, tmp.y, tmp.z)
      }
      return
    }
    const grp = groupOf(obj)
    if (!grp) return
    const pos = obj.geometry.getAttribute('position')
    if (!pos) return

    const world = new Float32Array(pos.count * 3)
    for (let i = 0; i < pos.count; i++) {
      tmp.fromBufferAttribute(pos, i).applyMatrix4(obj.matrixWorld)
      world[i * 3] = tmp.x
      world[i * 3 + 1] = tmp.y
      world[i * 3 + 2] = tmp.z
    }

    if (grp === 'TPX_Trees') {
      if (pos.count > TRUNK_MAX_VERTS) return // tajuk: tembus
      let minX = Infinity, maxX = -Infinity, minY = Infinity, maxY = -Infinity, minZ = Infinity, maxZ = -Infinity
      for (let i = 0; i < world.length; i += 3) {
        minX = Math.min(minX, world[i]); maxX = Math.max(maxX, world[i])
        minY = Math.min(minY, world[i + 1]); maxY = Math.max(maxY, world[i + 1])
        minZ = Math.min(minZ, world[i + 2]); maxZ = Math.max(maxZ, world[i + 2])
      }
      out.trunks.push({
        x: (minX + maxX) / 2,
        z: (minZ + maxZ) / 2,
        r: Math.max(maxX - minX, maxZ - minZ) / 2,
        y0: minY,
        y1: maxY,
      })
      return
    }

    const target = targets[grp]
    if (!target) return

    // Untuk fisika tanah, kita butuh titik dasar bangunan yang BENAR.
    // Jangan mengambil semua sudut dinding: pada beberapa GLB, fasad lantai
    // atas diekspor sebagai mesh terpisah dengan sedikit pergeseran koordinat,
    // sehingga sistem lama bisa mengira atap sebagai "dasar" dan menarik
    // tanah sampai setinggi gedung. Ambil hanya vertex yang berada di level Y
    // terendah dari masing-masing mesh bangunan.
    if (grp === 'TPX_Buildings') {
      let minY = Infinity
      for (let i = 1; i < world.length; i += 3) minY = Math.min(minY, world[i])
      const BASE_EPS = 0.08
      for (let i = 0; i < world.length; i += 3) {
        if (world[i + 1] <= minY + BASE_EPS) {
          out.buildingBases.push(world[i], world[i + 2], minY)
        }
      }
    }

    const idx = obj.geometry.index
    const n = idx ? idx.count : pos.count
    let own = null
    if (grp === 'TPX_Buildings') {
      const bk = buildingKeyOf(obj)
      if (bk) {
        own = perBuilding.get(bk)
        if (!own) perBuilding.set(bk, (own = []))
      }
    }
    for (let k = 0; k < n; k++) {
      const v = idx ? idx.getX(k) : k
      target.push(world[v * 3], world[v * 3 + 1], world[v * 3 + 2])
      if (own) own.push(world[v * 3], world[v * 3 + 1], world[v * 3 + 2])
    }
  })

  const visit = []
  for (const [bk, tris] of perBuilding) {
    const number = Number(/(\d+)\s*$/.exec(bk)?.[1] || 0)
    visit.push(makeVisitBuilding(bk, number, tris))
  }

  return {
    water: Float32Array.from(out.water),
    green: Float32Array.from(out.green),
    roads: Float32Array.from(out.roads),
    floors: Float32Array.from(out.floors),
    buildings: Float32Array.from(out.buildings),
    buildingBases: Float32Array.from(out.buildingBases),
    trunks: out.trunks,
    doors: out.doors,
    visit,
  }
}

// ---------------------------------------------------------------------------
// Siapkan salinan scene peta khusus mode jalan. `scene` dari useGLTF di-cache
// & dipakai bareng TownMap3D (yang memodifikasinya), jadi di sini SELALU
// bekerja di salinan (clone) supaya peta tampilan luar gak ikut berubah.
// ---------------------------------------------------------------------------
function prepareWalkScene(scene, waterDrop = 0, interiorPlan = null, landExpand = 0, cell = 2) {
  const root = scene.clone(true)
  root.position.set(0, 0, 0)
  root.scale.set(1, 1, 1)
  root.rotation.set(AXIS_FIX, 0, 0)
  root.updateMatrixWorld(true)

  // Kawasan Pantai: rumah daratan diganti rumah 2 lantai baru (lib/pantaiHouses.js)
  if (interiorPlan === 'pantai') {
    addPantaiHouses(root)
    addPantaiSeaHouses(root) // area laut: rumah panggung + jembatan
    root.updateMatrixWorld(true)
  } else if (interiorPlan === 'lpm') {
    // LPM: rumah diganti "Rumah LPM" 2 lantai (lib/lpmHouses.js). waterDrop
    // dipakai menilai tanah saat penempatan (lihat addLpmHouses). landExpand
    // = perluasan daratan ke laut (lihat maps.js).
    addLpmHouses(root, waterDrop, landExpand, cell)
    // Bar THE HAVEN di distrik TERLARANG (lib/havenBar.js): menggantikan
    // kotak fasilitas F12 saja, pintu-pintunya geser membuka saat didekati.
    addHavenBar(root)
    addBank(root) // RP TOWN BANK di PUSAT KOTA, menggantikan kotak F19 saja
    root.updateMatrixWorld(true)
  }

  // pohon dinaikkan dulu, supaya batang (tabrakan) & tajuk (efek memudar)
  // yang dibaca di bawah sudah ikut tinggi barunya
  raiseTrees(root)
  root.updateMatrixWorld(true)

  // data tabrakan dibaca SEBELUM modifikasi visual di bawah
  const data = extractWorldData(root)

  // waterDrop: turunkan permukaan air (data tabrakan/tanah DAN visualnya di
  // bawah) supaya air gak rata dengan tanah. Gak ngaruh ke area yang bisa
  // dipijak (itu ditentukan bentuk poligon air di bidang XZ, bukan tingginya).
  if (waterDrop > 0) {
    for (let i = 1; i < data.water.length; i += 3) data.water[i] -= waterDrop
  }

  let groundColor = null
  const waterMat = new THREE.MeshStandardMaterial({
    color: '#3b9be0',
    roughness: 0.35,
    metalness: 0,
    flatShading: true,
    transparent: true,
    opacity: 0.88,
    polygonOffset: true,
    polygonOffsetFactor: 1,
    polygonOffsetUnits: 1,
  })
  const canopies = []
  // Cache clone material: 500 rumah & 717 pohon berbagi material yang sama,
  // jadi clone-nya cukup sekali per material asal, bukan sekali per mesh
  // (dulu tiap mesh rumah/pohon dapat material sendiri-sendiri = ribuan
  // material di memori GPU). Geometri memang sudah berbagi dari awal.
  const matCloneCache = new Map()
  const cloneMatShared = (mat) => {
    let m = matCloneCache.get(mat)
    if (!m) {
      m = mat.clone()
      matCloneCache.set(mat, m)
    }
    return m
  }
  const lift = new THREE.Vector3()
  const box = new THREE.Box3()
  const c = new THREE.Vector3()
  const s = new THREE.Vector3()

  root.traverse((obj) => {
    if (obj.isLine) {
      obj.visible = false // garis pusat jalan: gak perlu
      return
    }
    if (!obj.isMesh) return
    const grp = groupOf(obj)

    if (grp === 'TPX_Waterways') {
      obj.visible = true // TownMap3D menyembunyikannya di scene cache
      obj.material = waterMat
      if (waterDrop > 0 && obj.parent) {
        const inv = new THREE.Matrix4().copy(obj.parent.matrixWorld).invert()
        const a = new THREE.Vector3(0, 0, 0).applyMatrix4(inv)
        lift.set(0, -waterDrop, 0).applyMatrix4(inv).sub(a)
        obj.position.add(lift)
      }
    } else if (grp === 'TPX_RoadsOutlines') {
      // jalan diangkat ROAD_LIFT (di ruang dunia) -- harus sama dengan fisikanya
      if (obj.parent) {
        const inv = new THREE.Matrix4().copy(obj.parent.matrixWorld).invert()
        const a = new THREE.Vector3(0, 0, 0).applyMatrix4(inv)
        lift.set(0, ROAD_LIFT, 0).applyMatrix4(inv).sub(a)
        obj.position.add(lift)
      }
      obj.material = cloneMatShared(obj.material)
      obj.material.polygonOffset = true
      obj.material.polygonOffsetFactor = -2
      obj.material.polygonOffsetUnits = -2
    } else if (grp === 'TPX_Buildings') {
      obj.material = cloneMatShared(obj.material)
      if (obj.material.emissive) obj.material.emissive.set('#000000')
      obj.material.emissiveIntensity = 0
    } else if (grp === 'TPX_GreenAreas') {
      if (!groundColor && obj.material?.color) groundColor = obj.material.color.clone()
      // Mesh hijau di LPM itu dasar laut (menutupi area air, bukan daratan).
      // Kalau air diturunkan, dasar ini bakal nutupin air -> sembunyikan.
      // Tanah yang kelihatan tetap dari mesh tanah buatan (groundGeo).
      if (waterDrop > 0) obj.visible = false
    } else if (grp === 'TPX_Trees') {
      const count = obj.geometry?.getAttribute('position')?.count || 0
      if (count > TRUNK_MAX_VERTS) {
        // tajuk pohon: dibikin memudar kalau kamera/karakter ada di dalamnya.
        // Materialnya tetap berbagi dengan pohon lain; clone per pohon baru
        // dibuat saat tajuk ini benar-benar harus memudar (lihat WalkPlayer),
        // jadi 717 pohon tidak lagi memegang 717 material sendiri-sendiri.
        box.setFromObject(obj)
        box.getCenter(c)
        box.getSize(s)
        canopies.push({ mesh: obj, sharedMat: obj.material, mat: obj.material, cloned: false, x: c.x, y: c.y, z: c.z, r: Math.max(s.x, s.y, s.z) / 2, op: 1 })
      }
    }
  })
  root.updateMatrixWorld(true)

  return { root, data, canopies, groundColor: groundColor || new THREE.Color('#8ad384') }
}

// ---------------------------------------------------------------------------
// Karakter + fisika + kamera. Semua di satu useFrame supaya urutannya pasti:
// input -> fisika -> posisi model -> animasi -> kamera.
// ---------------------------------------------------------------------------
function WalkPlayer({ world, spawn, character, inputRef, selfRef, net, canopies, onReady, equippedPhone, phoneFoldT, camPreset, seatRef = null, onSeatChange = null, menuRef = null, billiardRef = null }) {
  const { scene: charScene, animations } = useGLTF(character.modelUrl)
  const { camera } = useThree()

  // Model karakter di-clone (SkeletonUtils, karena skinned mesh) supaya gak
  // rebutan objek dengan preview di layar Beranda.
  const model = useMemo(() => {
    const m = cloneSkinnedScene(charScene)
    m.traverse((o) => {
      if (o.isSkinnedMesh) o.frustumCulled = false
    })
    return m
  }, [charScene])

  // Model Quaternius ~3.3 satuan tinggi; peta ~1 satuan = 1 meter. Skala
  // dihitung dari ukuran aslinya biar semua karakter setinggi PLAYER.height.
  const scale = useMemo(() => {
    model.updateMatrixWorld(true)
    const box = new THREE.Box3().setFromObject(model)
    const h = box.max.y - box.min.y
    return h > 0.05 ? PLAYER.height / h : 0.53
  }, [model])

  const rootRef = useRef(null)
  const animRef = useRef(null)
  const shadowRef = useRef(null)
  const phoneGroupRef = useRef(null)
  const { actions } = useAnimations(animations, animRef)
  const stateRef = useRef(null)
  // HP baru dirender kalau udah kepastian nempel ke bone Fist.R (lihat efek
  // di bawah) -- kalau nggak, sebelum nempel itu grup-nya masih ada di
  // parent React biasa (origin model, deket kaki/tanah), jadi kalau HP-nya
  // langsung dirender dari awal, sempet keliatan sekilas kecil & di tanah.
  const [phoneAttached, setPhoneAttached] = useState(false)

  // ---- HP di tangan (equip) ------------------------------------------------
  // Karakter ini TERUS bergerak (Idle/Walk/Run/Jump lewat AnimationMixer),
  // jadi HP-nya di-attach sebagai child object3D ke bone Fist.R (lihat effect
  // di bawah) SEKALIGUS lengannya ditekuk ulang TIAP FRAME (lihat pemanggilan
  // applyPhonePose() di useFrame utama, bagian animasi) -- soalnya kalau
  // cuma di-attach doang tanpa ditekuk, tangan natural pas Idle/Walk itu
  // ngegantung di samping badan, jadi HP-nya keglued di tempat yang
  // ketutupan badan/kaki dari sudut kamera manapun (bukan hilang, cuma gak
  // kelihatan). Nekuk ulang tiap frame (bukan sekali di awal, beda dari
  // pose statis di CharacterPreview.jsx) perlu soalnya animation mixer
  // nge-reset rotasi bone itu tiap frame -- kalau ditekuk cuma sekali,
  // "ketekuknya" bakal ke-timpa lagi sama animasi Idle/Walk di frame
  // berikutnya.
  useEffect(() => {
    setPhoneAttached(false)
    // "Fist.R" di file .glb jadi "FistR" pas diparse GLTFLoader (titik
    // dibuang dari nama node) -- ini penyebab asli HP-nya gak pernah
    // nempel ke tangan (getObjectByName selalu balikin null).
    const fist = model.getObjectByName('FistR')
    const group = phoneGroupRef.current
    if (!fist || !group) return undefined
    fist.add(group)
    setPhoneAttached(true)
    return () => {
      // Kalau modelnya udah kebuang duluan (ganti karakter / unmount),
      // bone lama gak boleh dipanggil metodnya lagi -- makanya cek
      // `fist.parent` masih ada sebelum manggil `remove()`.
      if (fist.parent) fist.remove(group)
    }
  }, [model])

  // ---- jaga-jaga: pastiin grup HP TETEP nempel ke Fist.R tiap frame --------
  // Effect di atas cuma jalan SEKALI pas `model` pertama kali siap. Kalau
  // gara-gara race condition/urutan render grup itu balik ke parent lamanya
  // (`animRef`, lewat JSX biasa) -- makanya taro HP di posisi ASLI si model
  // (deket kaki/tanah, karena situ origin (0,0,0) rig-nya), PERSIS gejala
  // "HP nyangkut di tanah deket kaki" -- baris ini benerin ulang tiap frame,
  // jadi walau kejadian race-nya, paling lama ke-detect & kebenerin 1 frame
  // doang (gak keliatan mata).
  useFrame(() => {
    const fist = model.getObjectByName('FistR')
    const group = phoneGroupRef.current
    if (fist && group && group.parent !== fist) {
      fist.add(group)
      setPhoneAttached(true)
    }
  })

  const init = useCallback(() => {
    const inp = inputRef.current
    // kamera awal menghadap ke tengah peta
    const cx = (world.bounds.minX + world.bounds.maxX) / 2
    const cz = (world.bounds.minZ + world.bounds.maxZ) / 2
    const dx = cx - spawn.x, dz = cz - spawn.z
    inp.yaw = Math.hypot(dx, dz) > 1 ? Math.atan2(-dx, -dz) : 0
    // spawn.yaw (opsional) = arah hadap karakter -> kamera di belakangnya
    // (dipakai pas keluar rumah, biar hadap ke arah yang sama dengan pas masuk)
    if (spawn.yaw !== undefined) inp.yaw = spawn.yaw + Math.PI
    inp.pitch = camPreset?.pitch ?? CAM_DEFAULT_PITCH
    inp.dist = camPreset?.dist ?? CAM_DEFAULT_DIST
    return {
      p: createPlayer(spawn.x, spawn.y, spawn.z, Math.atan2(-Math.sin(inp.yaw), -Math.cos(inp.yaw))),
      tx: spawn.x,
      ty: spawn.y + 1.35,
      tz: spawn.z,
      curDist: inp.dist,
      camDistWanted: inp.dist,
      anim: null,
      seated: null,
      seatPhase: null,
      seatTimer: 0,
      ready: false,
    }
  }, [world, spawn, inputRef, camPreset])

  // Jump/duduk/berdiri cuma dimainkan sekali (bukan loop); sisanya loop biasa.
  useEffect(() => {
    ;['Jump', 'SitDown', 'StandUp'].forEach((name) => {
      const action = actions?.[name]
      if (action) {
        action.setLoop(THREE.LoopOnce, 1)
        action.clampWhenFinished = true
      }
    })
  }, [actions])

  useFrame((frameState, delta) => {
    if (!stateRef.current) stateRef.current = init()
    const s = stateRef.current
    const inp = inputRef.current
    let p = s.p

    if (inp.reset) {
      inp.reset = false
      if (seatRef) { seatRef.seated = null; seatRef.toggle = false; seatRef.chosen = null }
      if (onSeatChange) onSeatChange(null)
      stateRef.current = init()
      return
    }

    // ---- input -> fisika ----------------------------------------------------
    let mx = inp.joyX + inp.kbX
    let my = inp.joyY + inp.kbY
    // Buku menu lagi dipegang: karakter diam membaca sampai panel
    // ditutup dan buku balik ke meja. Pengecualian (user 24 Des 21:16):
    // menggerakkan analog/WASD atau lompat saat duduk + menu terbuka =
    // berdiri, dan menu ditutup aman bersamaan (kamera FPP balik ke
    // orbit lewat blend animasi tutup, tidak nyangkut FPP).
    const menuActive = !!menuRef?.anim && menuRef.anim.phase !== 'closed'
    // Mode biliard: karakter dibekukan di samping meja selama main +
    // transisi kamera keluar, orbit disimpan persis seperti menu FPP.
    const billiardActive = !!billiardRef && (billiardRef.active || billiardRef.blend > 0)
    const standFromMenu = menuActive && s.seated && s.seatPhase === 'seated' &&
      shouldStand(Math.hypot(mx, my), inp.jump)
    if (standFromMenu && menuRef.requestClose) menuRef.requestClose()
    if (billiardActive) {
      mx = 0; my = 0; inp.jump = false
      if (!s.poolCamSave) s.poolCamSave = { yaw: inp.yaw, pitch: inp.pitch, dist: inp.dist }
      inp.yaw = s.poolCamSave.yaw
      inp.pitch = s.poolCamSave.pitch
      inp.dist = s.poolCamSave.dist
    } else if (s.poolCamSave) {
      s.poolCamSave = null
    }
    if (menuActive && !standFromMenu) {
      mx = 0; my = 0; inp.jump = false
      // Kamera FPP menu: orbit orang ketiga dibekukan persis seperti
      // sebelum menu dibuka, drag layar tidak mengubahnya, jadi tutup
      // menu memulihkan sudut pandang sebelumnya.
      if (!s.fppCamSave) s.fppCamSave = { yaw: inp.yaw, pitch: inp.pitch, dist: inp.dist }
      inp.yaw = s.fppCamSave.yaw
      inp.pitch = s.fppCamSave.pitch
      inp.dist = s.fppCamSave.dist
    } else if (s.fppCamSave) {
      s.fppCamSave = null
    }
    const len = Math.hypot(mx, my)
    if (len > 1) {
      mx /= len
      my /= len
    }
    inp.moveX = mx
    inp.moveY = my
    // di dalam rumah kamera gak boleh turun di bawah tinggi tembok
    if (inp.rpFacing) inp.pitch = THREE.MathUtils.clamp(inp.pitch, RP_MIN_PITCH, RP_MAX_PITCH)
    else if (camPreset) inp.pitch = THREE.MathUtils.clamp(inp.pitch, camPreset.minPitch, camPreset.maxPitch)

    // ---- duduk di sofa/kursi/stool THE HAVEN --------------------------------
    // Popup Duduk (setelah furniture diklik, lihat HavenSeatWatcher) atau
    // E/F menaruh toggle + titik duduk pilihan di seatRef. Tidak ada popup
    // atau tombol Berdiri (instruksi user 23 Des 2026): berdiri otomatis
    // saat analog/WASD digerakkan atau lompat, di titik keluar kursi itu.
    if (seatRef?.toggle) {
      seatRef.toggle = false
      const target = seatRef.chosen || seatRef.near
      seatRef.chosen = null
      if (!s.seated && target && p.grounded) {
        s.seated = target
        s.seatPhase = 'sitting'
        s.seatTimer = 0.96
        // root digeser halus dari posisi berdiri ke titik duduk selama
        // animasi SitDown (0,96 dtk), bukan teleport melompat
        s.seatFrom = { x: p.x, y: p.y, z: p.z, yaw: p.yaw }
        s.seatTo = { x: s.seated.x, y: s.seated.y, z: s.seated.z, yaw: s.seated.yaw }
        p.vy = 0; p.speed = 0; p.grounded = true
        seatRef.seated = s.seated
        if (onSeatChange) onSeatChange(null) // popup Duduk tutup, tanpa popup Berdiri
      }
    }
    if (s.seated && s.seatPhase === 'seated' && shouldStand(len, inp.jump)) {
      inp.jump = false
      s.seatPhase = 'standing'
      s.seatTimer = 0.7
      s.seatFrom = { x: p.x, y: p.y, z: p.z, yaw: p.yaw }
      s.seatTo = { x: s.seated.exitX, y: s.seated.floorY, z: s.seated.exitZ, yaw: s.seated.yaw }
      p.vy = 0; p.speed = 0; p.grounded = true
    }
    if (s.seatPhase === 'sitting' || s.seatPhase === 'standing') {
      const seatDur = s.seatPhase === 'sitting' ? 0.96 : 0.7
      s.seatTimer -= delta
      if (s.seatFrom && s.seatTo) {
        const t = Math.min(1, Math.max(0, 1 - s.seatTimer / seatDur))
        const e = t * t * (3 - 2 * t)
        p.x = s.seatFrom.x + (s.seatTo.x - s.seatFrom.x) * e
        p.y = s.seatFrom.y + (s.seatTo.y - s.seatFrom.y) * e
        p.z = s.seatFrom.z + (s.seatTo.z - s.seatFrom.z) * e
        let dy = (s.seatTo.yaw - s.seatFrom.yaw) % (Math.PI * 2)
        if (dy > Math.PI) dy -= Math.PI * 2
        else if (dy < -Math.PI) dy += Math.PI * 2
        p.yaw = s.seatFrom.yaw + dy * e
      }
      if (s.seatTimer <= 0) {
        if (s.seatTo) { p.x = s.seatTo.x; p.y = s.seatTo.y; p.z = s.seatTo.z; p.yaw = s.seatTo.yaw }
        s.seatFrom = null
        s.seatTo = null
        if (s.seatPhase === 'standing') {
          s.seated = null
          if (seatRef) seatRef.seated = null
          if (onSeatChange) onSeatChange(null)
        }
        s.seatPhase = s.seated ? 'seated' : null
      }
    }

    let jumpedNow = false
    if (!s.seated) {
      let remaining = Math.min(delta, 0.1)
      while (remaining > 1e-4) {
        const h = Math.min(remaining, 1 / 60)
        stepPlayer(p, inp, h, world, inp.yaw)
        jumpedNow = jumpedNow || p.justJumped
        remaining -= h
      }
    } else {
      p.speed = 0
      p.vy = 0
      p.grounded = true
    }

    // Berdiri dekat meja lalu buka menu: badan menghadap meja/bukunya.
    if (menuActive && !s.seated && menuRef.anim.table) {
      const t = menuRef.anim.table
      const wantYaw = Math.atan2(t.x - p.x, t.z - p.z)
      let d = (wantYaw - p.yaw) % (Math.PI * 2)
      if (d > Math.PI) d -= Math.PI * 2
      else if (d < -Math.PI) d += Math.PI * 2
      p.yaw += d * (1 - Math.exp(-8 * delta))
    }

    // Mode kamera HP RP: kalau karakter diam, badannya pelan-pelan nengok ke
    // arah pandang kamera belakang / ke arah lensa kamera depan (selfie).
    // Keduanya sama: arah kamera orbit dibalik 180 derajat.
    if (inp.rpFacing && p.speed < 0.4) {
      let d = (inp.yaw + Math.PI - p.yaw) % (Math.PI * 2)
      if (d > Math.PI) d -= Math.PI * 2
      else if (d < -Math.PI) d += Math.PI * 2
      p.yaw += d * (1 - Math.exp(-9 * delta))
    }

    // jatuh ke tempat aneh / nilai rusak -> balik ke titik lahir
    if (!isFinite(p.x + p.y + p.z) || p.y < world.waterLevel - 40) {
      stateRef.current = init()
      return
    }

    // ---- posisi & arah model ---------------------------------------------------
    const root = rootRef.current
    if (root) {
      root.position.set(p.x, p.y, p.z)
      root.rotation.y = p.yaw
    }

    // ---- animasi ----------------------------------------------------------------
    let next = 'Idle'
    if (s.seatPhase === 'standing') next = actions?.StandUp ? 'StandUp' : 'Idle'
    else if (s.seated) next = actions?.SitDown ? 'SitDown' : 'Idle'
    else if (jumpedNow || (!p.grounded && p.airTime > 0.12)) next = 'Jump'
    else if (p.speed > 5.4) next = 'Run'
    else if (p.speed > 0.6) next = 'Walk'

    // posisi/arah/animasi sendiri dibagikan ke walkNet.js (dikirim ke pemain lain)
    const me = selfRef.current
    me.x = p.x
    me.y = p.y
    me.z = p.z
    me.yaw = p.yaw
    me.anim = next === 'Jump' ? ANIM_JUMP : next === 'Run' ? ANIM_RUN : next === 'Walk' ? ANIM_WALK : ANIM_IDLE
    me.ready = true
    if (next !== s.anim || jumpedNow) {
      const nextAction = actions?.[next] || actions?.Idle
      const prevAction = s.anim ? actions?.[s.anim] : null
      if (nextAction) {
        nextAction.reset().fadeIn(0.15).play()
        if (prevAction && prevAction !== nextAction) prevAction.fadeOut(0.15)
        s.anim = next
      }
    }
    const act = actions?.[s.anim]
    if (act) {
      if (s.anim === 'Walk') act.timeScale = THREE.MathUtils.clamp(p.speed / 3.6, 0.6, 1.5)
      else if (s.anim === 'Run') act.timeScale = THREE.MathUtils.clamp(p.speed / 6.5, 0.8, 1.3)
      else if (s.anim === 'Jump') act.timeScale = 1.6
      else act.timeScale = 1
    }

    // ---- lengan kanan ditekuk buat megang HP (kalau lagi equip) --------------
    // Ditekuk ULANG tiap frame, SETELAH animation mixer (di atas) ngatur pose
    // Idle/Walk/Run/Jump-nya -- lihat komentar panjang di deklarasi
    // phoneGroupRef di atas kenapa ini gak bisa cuma sekali di awal.
    if (equippedPhone) {
      // `animations` dipakai buat ngunci lengan kanan ke pose Idle (anti gerak-gerak, lihat PhonePose.jsx)
      const phoneFist = applyPhonePose(model, undefined, animations)
      // HP diorientasikan di world space (lihat PhonePose.jsx) --
      // dipanggil SETELAH mixer & tiap frame biar tetap tegak walau tangan
      // berayun pas Walk/Run.
      alignPhoneUpright(phoneGroupRef.current, phoneFist, model)
    }

    // ---- bayangan bulat di tanah -------------------------------------------------
    const shadow = shadowRef.current
    if (shadow) {
      const gy = world.groundY(p.x, p.z, p.y + 0.6)
      const base = gy === null ? p.y : gy
      const h = Math.max(0, p.y - base)
      const sc = Math.max(0.3, 1 - h * 0.25)
      shadow.position.set(p.x, base + 0.06, p.z)
      shadow.scale.set(sc, sc, sc)
      shadow.visible = inp.rpFacing !== 'back' && !menuFppHidesCharacter(menuRef?.anim ? menuFppBlend(menuRef.anim) : 0) && !billiardHidesCharacter(billiardRef?.blend || 0)
    }

    // ---- kamera orbit third-person --------------------------------------------------
    const kx = 1 - Math.exp(-14 * delta)
    const ky = 1 - Math.exp(-7 * delta)
    s.tx += (p.x - s.tx) * kx
    s.tz += (p.z - s.tz) * kx
    // Saat duduk target orbit dinaikkan di atas collider furniture
    // (lib/havenSeatUx.js): target lama ada di dalam collider sandaran
    // sofa/kursi sehingga kamera ditarik ke 0,30 m, sedangkan stool tanpa
    // sandaran bebas. Jarak duduk dibuat seimbang sama buat semua tipe.
    s.ty += (p.y + (s.seated ? SEATED_CAM_TARGET_LIFT : 1.35) - s.ty) * ky
    const distTarget = s.seated ? seatedCamDist(s.seated.type) : inp.dist
    s.camDistWanted += (distTarget - s.camDistWanted) * (1 - Math.exp(-3.5 * delta))

    // Camera collision (lib/cameraCollision.js): kamera ditarik mendekat
    // sebelum menembus dinding/slab lantai/plafon, dan tidak lagi terangkat
    // ke lantai di atasnya di dalam bangunan bertingkat seperti bar THE
    // HAVEN. Mendekat langsung, menjauh pelan-pelan biar gak "loncat".
    const cam = solveOrbitCamera({
      tx: s.tx, ty: s.ty, tz: s.tz,
      yaw: inp.yaw, pitch: inp.pitch, dist: s.camDistWanted,
      curDist: s.curDist, delta, world,
    })
    s.curDist = cam.dist
    let camX = cam.x
    let camY = cam.y
    let camZ = cam.z
    // di dalam rumah: kamera gak boleh tembus plafon
    if (camPreset && camY > camPreset.maxY) camY = camPreset.maxY

    // ---- kamera HP RP (muka / belakang) -----------------------------------------------
    // 'back'  = kamera belakang HP: dari posisi mata karakter, ngeliat ke depan
    //           (badan & HP disembunyiin biar gak nutupin lensa).
    // 'front' = kamera depan HP (selfie): lensa di depan wajah sejauh lengan,
    //           ngeliat balik ke karakter. Geser layar = muter sudut selfie.
    const rpFacing = inp.rpFacing || null
    // Blend kamera FPP menu: 0 = orbit orang ketiga, 1 = mata player.
    const fppBlend = !rpFacing && menuRef?.anim?.table ? menuFppBlend(menuRef.anim) : 0
    const wantFov = rpFacing ? RP_FOV[rpFacing] : WORLD_FOV + (MENU_FPP_FOV - WORLD_FOV) * fppBlend
    const wantNear = rpFacing || fppBlend > 0.5 ? 0.05 : 0.3
    if (Math.abs(camera.fov - wantFov) > 0.01 || camera.near !== wantNear) {
      camera.fov = wantFov
      camera.near = wantNear
      camera.updateProjectionMatrix()
    }
    model.visible = rpFacing !== 'back' && !menuFppHidesCharacter(fppBlend) && !billiardHidesCharacter(billiardRef?.blend || 0)
    if (phoneGroupRef.current) phoneGroupRef.current.visible = !rpFacing && !menuActive && !billiardActive
    if (rpFacing === 'back') {
      const eyeY = p.y + PLAYER.height * 0.92
      const fx = -Math.sin(inp.yaw), fz = -Math.cos(inp.yaw)
      camX = p.x + fx * 0.3
      camZ = p.z + fz * 0.3
      camY = eyeY
      if (world.castWalls2D(p.x, p.z, camX, camZ, eyeY - 0.2, eyeY + 0.2) < 1) { camX = p.x; camZ = p.z }
      if (camPreset && camY > camPreset.maxY) camY = camPreset.maxY
      const lookY = -Math.sin(inp.pitch), lookH = Math.cos(inp.pitch)
      camera.position.set(camX, camY, camZ)
      camera.lookAt(camX + fx * lookH * 5, camY + lookY * 5, camZ + fz * lookH * 5)
    } else if (rpFacing === 'front') {
      const headY = p.y + PLAYER.height * 0.88
      const sx = -Math.sin(inp.yaw), sz = -Math.cos(inp.yaw)
      const cpp = Math.cos(inp.pitch)
      const hitS = world.castWalls2D(p.x, p.z, p.x + sx * RP_SELFIE_DIST, p.z + sz * RP_SELFIE_DIST, headY - 0.3, headY + 0.3)
      const d = hitS >= 1 ? RP_SELFIE_DIST : RP_SELFIE_DIST * Math.max(0.3, hitS - 0.15)
      camX = p.x + sx * cpp * d
      camZ = p.z + sz * cpp * d
      camY = headY + Math.sin(inp.pitch) * d
      // terrain asli saja, bukan lantai pijak bertingkat (lihat cameraCollision.js)
      const gy = (world.terrainY || world.groundY)(camX, camZ, camY + 3)
      if (gy !== null && camY < gy + 0.3) camY = gy + 0.3
      if (camPreset && camY > camPreset.maxY) camY = camPreset.maxY
      camera.position.set(camX, camY, camZ)
      camera.lookAt(p.x, headY, p.z)
    } else if ((billiardRef?.blend || 0) > 0 && billiardRef.table) {
      // Kamera mode biliard: transisi dari orbit ke samping-atas meja,
      // seluruh meja terlihat, sumbu panjang horizontal di landscape.
      const blend = billiardRef.blend
      const aspect = camera.aspect || 16 / 9
      const pose = billiardCamPose(billiardRef.table, aspect)
      const bx = camX + (pose.x - camX) * blend
      const by = camY + (pose.y - camY) * blend
      const bz = camZ + (pose.z - camZ) * blend
      camera.position.set(bx, by, bz)
      camera.lookAt(
        s.tx + (pose.lookX - s.tx) * blend,
        s.ty + (pose.lookY - s.ty) * blend,
        s.tz + (pose.lookZ - s.tz) * blend,
      )
      camX = bx; camY = by; camZ = bz
    } else if (fppBlend > 0) {
      // FPP beneran: kamera bertransisi dari orbit ke mata karakter
      // menghadap meja (eye-level lantai meja), buku tangan besar di
      // overlay bawah layar. Menutup menu membalik blend ini persis.
      const pose = menuFppPose(p, menuRef.anim.table, !!s.seated)
      let eyeX = pose.x
      let eyeZ = pose.z
      // jangan tembus dinding di belakang mata
      if (world.castWalls2D(p.x, p.z, eyeX, eyeZ, pose.eyeY - 0.2, pose.eyeY + 0.2) < 1) {
        eyeX = p.x
        eyeZ = p.z
      }
      const sway = fppBlend >= 1 ? Math.sin(frameState.clock.elapsedTime * 1.4) * 0.008 : 0
      const orbitLookY = s.ty - (s.seated ? SEATED_LOOK_DROP : 0)
      const bx = camX + (eyeX - camX) * fppBlend
      const by = camY + (pose.y + sway - camY) * fppBlend
      const bz = camZ + (eyeZ - camZ) * fppBlend
      camera.position.set(bx, by, bz)
      camera.lookAt(
        s.tx + (pose.lookX - s.tx) * fppBlend,
        orbitLookY + (pose.lookY - orbitLookY) * fppBlend,
        s.tz + (pose.lookZ - s.tz) * fppBlend,
      )
      camX = bx; camY = by; camZ = bz
    } else {
      camera.position.set(camX, camY, camZ)
      // titik pandang duduk diturunkan dari target orbit yang tinggi supaya
      // karakter tetap di tengah layar dan orang di sekitarnya kelihatan
      camera.lookAt(s.tx, s.ty - (s.seated ? SEATED_LOOK_DROP : 0), s.tz)
    }

    // ---- tajuk pohon memudar kalau kamera/kepala di dalamnya ------------------------
    const headY = p.y + PLAYER.height
    for (let i = 0; i < canopies.length; i++) {
      const c = canopies[i]
      const px = p.x - c.x, pz = p.z - c.z
      if (px * px + pz * pz > (c.r + 12) * (c.r + 12) && c.op >= 0.999) continue
      const cx2 = camX - c.x, cy2 = camY - c.y, cz2 = camZ - c.z
      const hx = p.x - c.x, hy = headY - c.y, hz = p.z - c.z
      const rr = c.r * c.r * 0.9
      const inside = cx2 * cx2 + cy2 * cy2 + cz2 * cz2 < rr || hx * hx + hy * hy + hz * hz < rr
      const target = inside ? 0.25 : 1
      if (Math.abs(c.op - target) < 0.005) {
        // sudah pekat lagi: kembalikan material bersama, buang clone-nya
        if (target === 1 && c.cloned && c.mesh) {
          c.mesh.material = c.sharedMat
          c.mat = c.sharedMat
          c.cloned = false
        }
        continue
      }
      // baru clone material tajuk ini saat memang harus memudar, supaya
      // material bersama pohon lain tidak ikut berubah
      if (!c.cloned && c.mesh) {
        c.mat = c.sharedMat.clone()
        c.mesh.material = c.mat
        c.cloned = true
      }
      c.op += (target - c.op) * Math.min(1, delta * 8)
      const transparent = c.op < 0.999
      c.mat.opacity = c.op
      if (c.mat.transparent !== transparent) {
        c.mat.transparent = transparent
        c.mat.depthWrite = !transparent
        c.mat.needsUpdate = true
      }
    }

    if (!s.ready) {
      s.ready = true
      onReady()
    }
  })

  return (
    <>
      <group ref={rootRef}>
        <group scale={scale}>
          <group ref={animRef}>
            <primitive object={model} />
            {/* phoneGroupRef di-attach ke bone Fist.R lewat useEffect di atas
                (bukan lewat parent-child JSX biasa, soalnya Fist.R itu bone
                di DALAM model .glb, bukan node yang kita tulis manual di sini).
                Naruhnya di sini (bukan di luar <primitive>) gak masalah --
                React Three Fiber cuma butuh node-nya ke-mount sekali, abis itu
                posisi beneran di scene graph ditentuin oleh fist.add() di atas. */}
            <group ref={phoneGroupRef}>
              {equippedPhone && phoneAttached && (() => {
                const variant = getAnyPhoneVariant(equippedPhone)
                return (
                  <group position={PHONE_OFFSET_POS} rotation={PHONE_OFFSET_ROT}>
                    {/* Grup bersarang TAMBAHAN -- geser titik genggam ke
                        deket ujung bawah HP (bukan tengah), di sepanjang
                        sumbu Y si HP SENDIRI (SETELAH rotasi di atas
                        diterapkan). Lihat catatan panjang soal
                        PHONE_GRIP_SHIFT di PhonePose.jsx buat alasannya. */}
                    <group position={[0, PHONE_GRIP_SHIFT, PHONE_BACK_SHIFT]}>
                      {isBarPhone(variant) ? (
                        <BarPhone variant={variant} />
                      ) : (
                        <FoldablePhone variant={variant} foldT={phoneFoldT ?? 1} />
                      )}
                    </group>
                  </group>
                )
              })()}
            </group>
          </group>
        </group>
        <ChatBubble3D bubblesRef={net.bubblesRef} selfIdRef={net.selfIdRef} y={PLAYER.height + 0.35} />
      </group>
      <mesh ref={shadowRef} rotation-x={-Math.PI / 2} visible={false} renderOrder={2}>
        <circleGeometry args={[0.5, 20]} />
        <meshBasicMaterial
          color="#000000"
          transparent
          opacity={0.32}
          depthWrite={false}
          polygonOffset
          polygonOffsetFactor={-4}
          polygonOffsetUnits={-4}
        />
      </mesh>
    </>
  )
}

// ---------------------------------------------------------------------------
// Isi scene: peta (salinan), tanah buatan, laut, dan pemain.
// ---------------------------------------------------------------------------
// Dunia luar (scene salinan + tabrakan) di-cache per scene .glb, supaya keluar
// dari rumah gak perlu membangun ulang tanah & tabrakan satu peta penuh.
const WALK_CACHE = new WeakMap() // scene -> { built, world, defs }

function getWalkCache(scene, modelUrl) {
  let c = WALK_CACHE.get(scene)
  if (!c) {
    const mapDef = MAPS.find((m) => m.modelUrl === modelUrl)
    const built = prepareWalkScene(scene, mapDef?.walkWaterDrop ?? 0, mapDef?.interiorPlan || null, mapDef?.landExpand ?? 0, mapDef?.walkCell ?? 2)
    const defs = mapDef?.walkBillboards || []
    const world = buildWalkWorld({
      ...built.data,
      landExpand: mapDef?.landExpand ?? 0,
      cell: mapDef?.walkCell ?? 2,
      props: defs.map((b) => ({
        x: b.x,
        z: b.z,
        r: BILLBOARD_COLLIDER_RADIUS,
        y0: -1e4, // penghalang setinggi apa pun (tiang + panel)
        y1: 1e4,
      })),
    })
    c = { built, world, defs, groundVariation: mapDef?.groundVariation ?? 0 }
    WALK_CACHE.set(scene, c)
  }
  return c
}

// Pantau bangunan terdekat -> kabari TownWalk (cuma pas berubah) buat pop up
// "Masuki rumah".
function NearHouseWatcher({ buildings, selfRef, onNear }) {
  const acc = useRef(0)
  const last = useRef(null)
  useFrame((_, delta) => {
    acc.current += delta
    if (acc.current < 0.15) return
    acc.current = 0
    const me = selfRef.current
    if (!me.ready) return
    const b = nearestVisitBuilding(buildings, me.x, me.y, me.z)
    const k = b ? b.key : null
    if (k === last.current) return
    last.current = k
    onNear(b ? { key: b.key, number: b.number } : null)
  })
  return null
}

// ---------------------------------------------------------------------------
// Pintu depan rumah panggung laut: animasi daun pintu, tabrakan (pintu tertutup = tembok,
// terbuka = bisa dilewati), dan deteksi "dekat pintu" buat tombol di layar.
//   doorRt.current.open : Map<nomorRumah, bool>  keinginan buka/tutup (aksi sendiri + relay pemain lain)
//   doorRt.current.lock : Map<nomorRumah, { locked, mine, owned, supported }>  dari database
//   doorRt.current.lockLoaded : false sampai status kunci pertama kali terbaca.
// Selama status kunci belum terbaca, pintu dianggap TERKUNCI (aman dulu, bukan sebaliknya).
// Pintu terkunci selalu menutup dan mengabaikan status "terbuka" dari siapa pun.
// ---------------------------------------------------------------------------
const DOOR_NEAR = 2.6 // jarak (m) ke tengah daun pintu supaya tombol muncul
const DOOR_NEAR_Y = 3.0 // selisih tinggi maksimum (m)
const DOOR_SPEED = 3.2 // kecepatan ayun (1/detik) -> ~0,3 dtk penuh

function doorEffectiveLocked(rt, num) {
  if (!rt.lockLoaded) return true
  return !!rt.lock.get(num)?.locked
}

function DoorSystem({ doors, root, world, selfRef, doorRt, onNear }) {
  const anim = useMemo(
    () =>
      doors.map((d, i) => {
        const leaf = root.getObjectByName(`PantaiDaunPintuLaut_${d.num}`)
        // scene dipakai bareng antar-mount: lanjutkan dari sudut daun yang sekarang
        const t = leaf && d.open ? Math.max(0, Math.min(1, leaf.rotation.z / d.open)) : 0
        const pass = t > 0.5
        world.setDoorOpen(i, pass)
        return { d, i, leaf, t, pass }
      }),
    [doors, root, world]
  )
  const acc = useRef(0)
  const last = useRef('')
  useEffect(() => () => onNear(null), [onNear])

  useFrame((_, dt) => {
    const rt = doorRt.current
    for (const a of anim) {
      const num = a.d.num
      const locked = doorEffectiveLocked(rt, num)
      if (locked && rt.open.get(num)) rt.open.set(num, false) // dikunci -> menutup & lupakan status buka
      const target = rt.open.get(num) && !locked ? 1 : 0
      if (a.t !== target) {
        const step = dt * DOOR_SPEED
        a.t = a.t < target ? Math.min(target, a.t + step) : Math.max(target, a.t - step)
        if (a.leaf) a.leaf.rotation.z = a.d.open * (a.t * a.t * (3 - 2 * a.t))
      }
      const pass = a.t > 0.5
      if (pass !== a.pass) {
        a.pass = pass
        world.setDoorOpen(a.i, pass)
      }
    }

    acc.current += dt
    if (acc.current < 0.15) return
    acc.current = 0
    const me = selfRef.current
    let best = null
    if (me.ready) {
      let bd = DOOR_NEAR
      for (const a of anim) {
        if (Math.abs(me.y - a.d.cy) > DOOR_NEAR_Y) continue
        const dist = Math.hypot(me.x - a.d.cx, me.z - a.d.cz)
        if (dist < bd) {
          bd = dist
          best = a.d.num
        }
      }
    }
    let info = null
    if (best !== null) {
      const meta = rt.lock.get(best)
      info = {
        num: best,
        open: !!rt.open.get(best) && !doorEffectiveLocked(rt, best),
        locked: doorEffectiveLocked(rt, best),
        loading: !rt.lockLoaded,
        mine: !!meta?.mine,
        owned: !!meta?.owned,
        supported: meta ? meta.supported !== false : true,
      }
    }
    const k = info ? `${info.num}|${info.open}|${info.locked}|${info.loading}|${info.mine}|${info.owned}` : ''
    if (k === last.current) return
    last.current = k
    onNear(info)
  })
  return null
}

const NO_CANOPIES = []

// Isi scene saat karakter ada DI DALAM rumah.
function InteriorScene({ character, inputRef, selfRef, net, onReady, equippedPhone, phoneFoldT, onInfo, doorsRef }) {
  const world = useMemo(() => buildInteriorWorld({ isDoorOpen: (id) => !!doorsRef.current[id] }), [doorsRef])
  const spawn = useMemo(() => world.findSpawn(), [world])
  return (
    <>
      <HouseInterior doorsRef={doorsRef} />
      <WalkPlayer
        world={world}
        spawn={spawn}
        character={character}
        inputRef={inputRef}
        selfRef={selfRef}
        net={net}
        canopies={NO_CANOPIES}
        onReady={onReady}
        equippedPhone={equippedPhone}
        phoneFoldT={phoneFoldT}
        camPreset={INTERIOR_CAM}
      />
      <RemotePlayers peersRef={net.peersRef} peerIds={net.peerIds} selfRef={selfRef} bubblesRef={net.bubblesRef} world={world} />
      <InteriorWatcher selfRef={selfRef} doorsRef={doorsRef} onInfo={onInfo} />
    </>
  )
}

// Interior "Rumah Pantai" 2 lantai (peta Kawasan Pantai). Fisika & denahnya di
// lib/houseInteriorPantai.js, gambarnya di HouseInteriorPantai.jsx.
function InteriorScenePantai({ character, inputRef, selfRef, net, onReady, equippedPhone, phoneFoldT, onInfo, doorsRef, modelUrl, houseNumber, sky }) {
  const world = useMemo(() => buildPantaiInteriorWorld({ isDoorOpen: (id) => !!doorsRef.current[id] }), [doorsRef])
  const spawn = useMemo(() => world.findSpawn(), [world])
  const cam = useMemo(() => makeInteriorCam(world), [world])
  return (
    <>
      <PantaiMapBackdrop modelUrl={modelUrl} houseNumber={houseNumber} sky={sky} />
      <HouseInteriorPantai doorsRef={doorsRef} />
      <WalkPlayer
        world={world}
        spawn={spawn}
        character={character}
        inputRef={inputRef}
        selfRef={selfRef}
        net={net}
        canopies={NO_CANOPIES}
        onReady={onReady}
        equippedPhone={equippedPhone}
        phoneFoldT={phoneFoldT}
        camPreset={cam}
      />
      <RemotePlayers peersRef={net.peersRef} peerIds={net.peerIds} selfRef={selfRef} bubblesRef={net.bubblesRef} world={world} />
      <PantaiInteriorWatcher selfRef={selfRef} doorsRef={doorsRef} onInfo={onInfo} />
    </>
  )
}

// Interior "Rumah LPM" 2 lantai (peta LPM). Fisika & denahnya di
// lib/houseInteriorLpm.js, gambarnya di HouseInteriorLpm.jsx.
function InteriorSceneLpm({ character, inputRef, selfRef, net, onReady, equippedPhone, phoneFoldT, onInfo, doorsRef, modelUrl, houseNumber, sky }) {
  const world = useMemo(() => buildLpmInteriorWorld({ isDoorOpen: (id) => !!doorsRef.current[id] }), [doorsRef])
  const spawn = useMemo(() => world.findSpawn(), [world])
  const cam = useMemo(() => makeLpmInteriorCam(world), [world])
  return (
    <>
      <LpmMapBackdrop modelUrl={modelUrl} houseNumber={houseNumber} sky={sky} />
      <HouseInteriorLpm doorsRef={doorsRef} />
      <WalkPlayer
        world={world}
        spawn={spawn}
        character={character}
        inputRef={inputRef}
        selfRef={selfRef}
        net={net}
        canopies={NO_CANOPIES}
        onReady={onReady}
        equippedPhone={equippedPhone}
        phoneFoldT={phoneFoldT}
        camPreset={cam}
      />
      <RemotePlayers peersRef={net.peersRef} peerIds={net.peerIds} selfRef={selfRef} bubblesRef={net.bubblesRef} world={world} />
      <LpmInteriorWatcher selfRef={selfRef} doorsRef={doorsRef} onInfo={onInfo} />
    </>
  )
}

// Tampilan peta tanpa kabut & pemain: salinan scene, tanah buatan, laut, billboard.
// Dipakai WalkScene (mode luar) dan PantaiMapBackdrop (di balik jendela interior).
function mapSpan(world) {
  return Math.max(world.bounds.maxX - world.bounds.minX, world.bounds.maxZ - world.bounds.minZ)
}

// Noise nilai 2D halus (0..1) untuk variasi warna tanah: hash kisi + interpolasi smoothstep.
function hash2(i, j) {
  const s = Math.sin(i * 127.1 + j * 311.7) * 43758.5453
  return s - Math.floor(s)
}
function valueNoise(x, z) {
  const i = Math.floor(x), j = Math.floor(z)
  const fx = x - i, fz = z - j
  const u = fx * fx * (3 - 2 * fx), v = fz * fz * (3 - 2 * fz)
  const a = hash2(i, j), b = hash2(i + 1, j), c = hash2(i, j + 1), d = hash2(i + 1, j + 1)
  return a + (b - a) * u + (c - a) * v + (a - b - c + d) * u * v
}

function MapVisuals({ cached, clip }) {
  const { built, world } = cached
  const variation = cached.groundVariation || 0
  // Billboard kecil peta ini (posisi x/z diatur di lib/maps.js).
  // Tinggi tanah di kaki tiap billboard (kalau di luar daratan -> dilewati).
  const billboards = useMemo(
    () =>
      cached.defs
        .map((b) => ({ ...b, y: world.groundY(b.x, b.z, Infinity) }))
        .filter((b) => b.y !== null),
    [cached, world]
  )

  const groundGeo = useMemo(() => {
    const g = new THREE.BufferGeometry()
    g.setAttribute('position', new THREE.BufferAttribute(world.groundMesh.positions, 3))
    g.setIndex(new THREE.BufferAttribute(world.groundMesh.indices, 1))
    if (variation > 0) {
      // Variasi warna tanah (pengali warna dasar): bercak besar terang/gelap + bercak kecil + sedikit
      // semburat kekuningan, supaya tanah tidak satu warna rata. Interpolasi per titik -> batas lembut.
      const pos = world.groundMesh.positions
      const n = pos.length / 3
      const col = new Float32Array(n * 3)
      for (let k = 0; k < n; k++) {
        const x = pos[k * 3], z = pos[k * 3 + 2]
        const big = valueNoise(x / 38, z / 38) - 0.5                 // bercak ~40 m
        const mid = valueNoise(x / 13 + 7.3, z / 13 + 2.1) - 0.5     // bercak ~13 m
        const dry = Math.max(0, valueNoise(x / 55 + 31.7, z / 55 + 9.4) - 0.62) / 0.38 // area agak kering/kekuningan
        const l = Math.min(1.45, Math.max(0.55, 1 + variation * (big * 0.55 + mid * 0.45)))
        col[k * 3] = l * (1 + dry * 0.28 * variation)
        col[k * 3 + 1] = l * (1 - dry * 0.04 * variation)
        col[k * 3 + 2] = l * (1 - dry * 0.38 * variation)
      }
      g.setAttribute('color', new THREE.BufferAttribute(col, 3))
    }
    g.computeVertexNormals()
    g.computeBoundingSphere()
    return g
  }, [world, variation])

  const span = mapSpan(world)
  const cx = (world.bounds.minX + world.bounds.maxX) / 2
  const cz = (world.bounds.minZ + world.bounds.maxZ) / 2
  // (hanya diisi di latar interior) potong tanah & laut di kolom tapak rumah. Jangan kirim
  // clippingPlanes={undefined}: three.js mengharapkan null/array.
  const clipProps = clip ? { clippingPlanes: clip, clipIntersection: true } : {}

  return (
    <>
      <primitive object={built.root} />
      <mesh geometry={groundGeo}>
        <meshStandardMaterial
          color={built.groundColor}
          vertexColors={variation > 0}
          roughness={0.9}
          metalness={0}
          flatShading
          polygonOffset
          polygonOffsetFactor={2}
          polygonOffsetUnits={2}
          {...clipProps}
        />
      </mesh>
      {/* laut sampai cakrawala, sedikit di bawah mesh Waterways */}
      <mesh rotation-x={-Math.PI / 2} position={[cx, world.waterLevel - 0.12, cz]}>
        <planeGeometry args={[span * 10, span * 10]} />
        <meshBasicMaterial color="#2b86c9" {...clipProps} />
      </mesh>
      {billboards.map((b) => (
        <WalkBillboard key={`${b.x},${b.z}`} x={b.x} y={b.y} z={b.z} imageUrl={b.imageUrl ?? null} />
      ))}
    </>
  )
}

// Pintu geser bar THE HAVEN: membuka saat pemain mendekat, menutup saat jauh.
function HavenDoorAnimator({ root, selfRef }) {
  const doors = useMemo(() => collectHavenDoors(root), [root])
  const bankDoors = useMemo(() => collectBankDoors(root), [root])
  useFrame((_, dt) => {
    const me = selfRef.current
    if (me && doors.length) updateHavenDoors(doors, me, Math.min(dt, 0.05))
    if (me && bankDoors.length) updateBankDoors(bankDoors, me, Math.min(dt, 0.05))
  })
  return null
}

// Batas jarak gambar + pemuatan bertahap khusus peta LPM (lib/lpmPerf.js):
// rumah/pohon/fasilitas jauh disembunyikan, yang masuk radius dimunculkan
// maksimal 24 per frame dari yang terdekat. Tanah, jalan, air, dan bar
// THE HAVEN selalu tampil, jadi frame pertama langsung bisa dimainkan
// sementara rumah & pohon sekitar spawn menyusul dalam beberapa frame.
function DistanceCuller({ root, selfRef, spawn }) {
  const state = useMemo(() => {
    const items = collectCullables(root)
    const queue = []
    if (spawn) primeCullables(items, spawn.x, spawn.z, queue)
    return { items, queue, acc: 0 }
  }, [root, spawn])
  useFrame((_, delta) => {
    revealQueued(state.queue)
    state.acc += delta
    if (state.acc < 0.2) return
    state.acc = 0
    const me = selfRef.current
    if (!me || !me.ready) return
    updateCullables(state.items, me.x, me.z, state.queue)
  })
  return null
}


// Titik duduk THE HAVEN. Popup Duduk TIDAK muncul otomatis saat dekat
// furniture (instruksi user 23 Des 2026): popup hanya muncul setelah
// furniture diklik/di-tap, dan yang dipilih titik duduk terdekat dengan
// karakter dalam jangkauan (lib/havenSeatUx.js). Klik di tempat lain
// menutup popup, menjauh dari furniture juga menutupnya. seatRef.near
// tetap diisi diam-diam 5x/detik buat jalan pintas keyboard E/F.
function HavenSeatWatcher({ root, selfRef, seatRef, onSeatUi, onBankInteract, onBankNear, menuRef = null, onMenuOpen = null, onMenuBlocked = null, billiardRef = null, onBilliardOpen = null }) {
  const seats = useMemo(() => [...collectHavenSeats(root), ...collectBankSeats(root)], [root])
  const bankPoints = useMemo(() => collectBankInteract(root), [root])
  const menuTables = useMemo(() => collectHavenMenuTables(root), [root])
  const billiardTable = useMemo(() => collectHavenBilliard(root), [root])
  useEffect(() => {
    if (billiardRef && billiardTable) billiardRef.table = billiardTable
  }, [billiardRef, billiardTable])
  useEffect(() => {
    if (menuRef) menuRef.hideBook = (id) => setHavenMenuBookVisible(root, id, false)
  }, [root, menuRef])
  const camera = useThree((s) => s.camera)
  const state = useRef({ acc: 0 })
  useEffect(() => {
    seatRef.tap = (ndcX, ndcY) => {
      if (menuRef?.anim && menuRef.anim.phase !== 'closed') return null
      if (billiardRef?.active) return null
      const me = selfRef.current
      const dir = new THREE.Vector3(ndcX, ndcY, 0.5).unproject(camera).sub(camera.position).normalize()
      if (!seatRef.seated) {
        const bankPick = pickBankInteractFromTap(bankPoints, me, camera.position, dir)
        if (bankPick) {
          if (onSeatUi) onSeatUi(null)
          if (onBankInteract) onBankInteract(bankPick)
          return bankPick
        }
      }
      // Klik meja = menu buku, klik kursi = popup duduk. Kalau sinar tap
      // kena dua-duanya, yang sinarnya paling tepat yang menang.
      // Harus duduk dulu (user 24 Des 21:16): buku hanya terbuka bila
      // duduk di kursi/sofa/stool meja itu sendiri. Berdiri atau duduk
      // di meja lain -> menu tidak terbuka, kamera tidak masuk FPP,
      // cuma toast kecil "Duduk dulu di meja ini buat lihat menu".
      // Jangkauan tap diperlebar saat duduk supaya sofa VIP/rooftop
      // yang mejanya sampai 4,25 m tetap bisa mengklik bukunya.
      const menuPick = pickMenuTableFromTap(menuTables, me, camera.position, dir,
        seatRef.seated ? 5.2 : undefined)
      const seatPick = seatRef.seated ? null : pickSeatFromTap(seats, me, camera.position, dir)
      const seatRay = seatPick
        ? rayDistanceToPoint({ x: seatPick.x, y: seatPick.y + 0.55, z: seatPick.z }, camera.position, dir).rayDist
        : Infinity
      // Klik meja biliard VIP = masuk mode main (bukan buku menu,
      // meja ini memang tidak diberi buku). Menang bila sinarnya
      // paling tepat dibanding kursi/menu di sekitarnya.
      const poolPick = !seatRef.seated
        ? pickBilliardFromTap(billiardTable, me, camera.position, dir)
        : null
      if (poolPick && poolPick.rayDist <= seatRay &&
        (!menuPick || poolPick.rayDist <= menuPick.rayDist)) {
        if (onSeatUi) onSeatUi(null)
        if (onBilliardOpen) onBilliardOpen(poolPick.table)
        return poolPick.table
      }
      if (menuPick && menuPick.rayDist <= seatRay) {
        const gate = menuOpenGate(seatRef.seated, menuPick.table, menuTables)
        if (!gate.ok) {
          if (onSeatUi) onSeatUi(null)
          if (onMenuBlocked) onMenuBlocked(gate.toast)
          return null
        }
        if (onSeatUi) onSeatUi(null)
        setHavenMenuBookVisible(root, menuPick.table.id, false)
        if (onMenuOpen) onMenuOpen(menuPick.table)
        return menuPick.table
      }
      if (onSeatUi) onSeatUi(seatPick ? { near: seatPick } : null)
      return seatPick
    }
    return () => {
      seatRef.tap = null
      seatRef.near = null
      if (onSeatUi) onSeatUi(null)
    }
  }, [seats, bankPoints, menuTables, billiardTable, root, camera, selfRef, seatRef, onSeatUi, onBankInteract, menuRef, onMenuOpen, onMenuBlocked, billiardRef, onBilliardOpen])
  useFrame((_, delta) => {
    state.current.acc += delta
    if (state.current.acc < 0.2) return
    state.current.acc = 0
    const me = selfRef.current
    if (!me?.ready) return
    let best = null
    let bestDist = 1.7
    for (const seat of seats) {
      if (Math.abs(me.y - seat.floorY) > 1.3) continue
      const dist = Math.hypot(me.x - seat.x, me.z - seat.z)
      if (dist < bestDist) { best = seat; bestDist = dist }
    }
    seatRef.near = best
    if (onBankNear) onBankNear(seatRef.seated ? null : nearestBankInteract(bankPoints, me))
    // Menu bar hanya terbuka saat meja diklik/diketuk (feedback user
    // 24 Des 2026): tidak ada popup proximity saat dekat meja.
    const popup = seatRef.popup
    if (popup && (seatRef.seated || Math.abs(me.y - popup.floorY) > 1.3 ||
      Math.hypot(me.x - popup.x, me.z - popup.z) > SEAT_POPUP_KEEP_DIST)) {
      if (onSeatUi) onSeatUi(null)
    }
  })
  return null
}


// Buku menu yang dipegang karakter: beranimasi dari meja ke depan
// karakter sambil membuka (lib/havenMenu.js), panel minuman baru tampil
// setelah animasi selesai. Menutup panel menganimasikan buku balik ke
// meja, lalu buku fisik di meja ditampilkan lagi (tidak dobel).
function HavenHeldBook({ root, menuRef, selfRef, seatRef, onPanelReady, onClosed }) {
  const groupRef = useRef(null)
  const leftRef = useRef(null)
  const rightRef = useRef(null)
  const lastPhase = useRef('closed')
  const pageTex = useMemo(() => {
    const c = document.createElement('canvas')
    c.width = 256; c.height = 340
    const g = c.getContext('2d')
    g.fillStyle = '#f7efdb'; g.fillRect(0, 0, 256, 340)
    g.fillStyle = '#380d18'; g.textAlign = 'center'
    g.font = '700 34px Arial, sans-serif'; g.fillText('MENU', 128, 52)
    const cols = ['#d98a1d', '#e23b57', '#5fa84e', '#1d7fd1', '#6e1226', '#f08a1d']
    for (let i = 0; i < 6; i++) {
      const y = 92 + i * 40
      g.fillStyle = cols[i]; g.beginPath(); g.arc(42, y - 8, 13, 0, Math.PI * 2); g.fill()
      g.fillStyle = 'rgba(56,13,24,.75)'; g.fillRect(68, y - 16, 118, 9)
      g.fillStyle = 'rgba(56,13,24,.4)'; g.fillRect(68, y - 2, 88, 7)
      g.fillStyle = '#8a6238'; g.fillRect(202, y - 16, 34, 9)
    }
    const t = new THREE.CanvasTexture(c)
    t.colorSpace = THREE.SRGBColorSpace
    return t
  }, [])
  useEffect(() => () => {
    // Keluar mode Jelajahi di tengah menu: buku meja jangan hilang.
    const table = menuRef?.anim?.table
    if (table) setHavenMenuBookVisible(root, table.id, true)
  }, [root, menuRef])
  useFrame((_, delta) => {
    const anim = menuRef?.anim
    const group = groupRef.current
    if (!anim || !group) return
    const table = anim.table
    stepMenuAnim(anim, Math.min(delta, 0.05))
    if (anim.phase === 'open' && lastPhase.current === 'opening' && onPanelReady) onPanelReady()
    if (anim.phase === 'closed' && lastPhase.current === 'closing') {
      if (table) setHavenMenuBookVisible(root, table.id, true)
      if (onClosed) onClosed()
    }
    lastPhase.current = anim.phase
    if (anim.phase === 'closed' || !table) { group.visible = false; return }
    const me = selfRef.current
    if (!me?.ready) { group.visible = false; return }
    const pose = menuBookPose(table, me, !!seatRef?.seated, menuAnimProgress(anim))
    // Buku 3D hanya selama terbang ke tangan; begitu kamera FPP dan
    // buku overlay tangan besar tampil, buku 3D disembunyikan supaya
    // tidak menghalangi pandangan mata player.
    group.visible = menuAnimProgress(anim) < 0.85
    group.position.set(pose.x, pose.y, pose.z)
    group.rotation.order = 'YXZ'
    group.rotation.y = pose.yaw
    group.rotation.x = pose.tilt
    const wing = pose.open * 0.42
    if (leftRef.current) leftRef.current.rotation.y = wing
    if (rightRef.current) rightRef.current.rotation.y = -wing
    const sx = 0.55 + pose.open * 0.45
    group.scale.set(sx, 1, 1)
  })
  const pageMat = <meshStandardMaterial map={pageTex} roughness={0.9} />
  const coverMat = <meshStandardMaterial color="#380d18" roughness={0.65} />
  return (
    <group ref={groupRef} visible={false}>
      <group ref={leftRef}>
        <mesh position={[-0.17, 0, -0.014]}>
          <boxGeometry args={[0.35, 0.47, 0.016]} />
          {coverMat}
        </mesh>
        <mesh position={[-0.165, 0, 0.002]}>
          <planeGeometry args={[0.32, 0.44]} />
          {pageMat}
        </mesh>
      </group>
      <group ref={rightRef}>
        <mesh position={[0.17, 0, -0.014]}>
          <boxGeometry args={[0.35, 0.47, 0.016]} />
          {coverMat}
        </mesh>
        <mesh position={[0.165, 0, 0.002]}>
          <planeGeometry args={[0.32, 0.44]} />
          {pageMat}
        </mesh>
      </group>
      <mesh position={[0, 0, -0.02]}>
        <boxGeometry args={[0.045, 0.47, 0.03]} />
        <meshStandardMaterial color="#c9a24d" roughness={0.4} metalness={0.6} />
      </mesh>
    </group>
  )
}


// Biliard VIP lantai 2 yang benar-benar bisa dimainkan (user 24 Des
// 2026): bola dinamis di meja aktual, fisika lib/havenBilliard.js,
// stik + garis bidik saat membidik, suara klik prosedural ringan.
// Geometri bola bersama, tekstur nomor kecil 128x64 per bola, fisika
// hanya jalan saat mode main aktif dan bola bergerak.
function poolBallTexture(n) {
  const c = document.createElement('canvas')
  c.width = 128
  c.height = 64
  const g = c.getContext('2d')
  const color = poolBallColor(n)
  g.fillStyle = '#f7f3e8'
  g.fillRect(0, 0, 128, 64)
  if (n > 0 && !poolBallStripe(n)) {
    g.fillStyle = color
    g.fillRect(0, 0, 128, 64)
  } else if (n > 0) {
    g.fillStyle = color
    g.fillRect(0, 17, 128, 30)
  }
  if (n > 0) {
    for (const cx of [32, 96]) {
      g.fillStyle = '#f7f3e8'
      g.beginPath(); g.arc(cx, 32, 11, 0, Math.PI * 2); g.fill()
      g.fillStyle = '#1c1c20'
      g.font = '700 13px Arial, sans-serif'
      g.textAlign = 'center'
      g.textBaseline = 'middle'
      g.fillText(String(n), cx, 33)
    }
  } else {
    g.fillStyle = 'rgba(194,46,46,.75)'
    for (const cx of [32, 96]) { g.beginPath(); g.arc(cx, 32, 2.4, 0, Math.PI * 2); g.fill() }
  }
  const t = new THREE.CanvasTexture(c)
  t.colorSpace = THREE.SRGBColorSpace
  t.anisotropy = 2
  return t
}

function HavenBilliard({ root, billiardRef, onUi }) {
  const table = useMemo(() => collectHavenBilliard(root), [root])
  const ballRefs = useRef([])
  const cueRef = useRef(null)
  const ghostRef = useRef(null)
  const prevPos = useRef(new Map())
  const lastUi = useRef('')
  const audioRef = useRef(null)
  const lastClickAt = useRef(0)
  const ballGeo = useMemo(() => new THREE.SphereGeometry(POOL_TABLE.ballR * 1.25, 20, 14), [])
  const ballMats = useMemo(() => Array.from({ length: 16 }, (_, n) => new THREE.MeshStandardMaterial({
    map: poolBallTexture(n), roughness: 0.22, metalness: 0.02,
  })), [])
  const aimLine = useMemo(() => {
    const geo = new THREE.BufferGeometry().setFromPoints([new THREE.Vector3(), new THREE.Vector3()])
    const mat = new THREE.LineDashedMaterial({ color: 0xffffff, dashSize: 0.09, gapSize: 0.06, transparent: true, opacity: 0.85 })
    const line = new THREE.Line(geo, mat)
    line.frustumCulled = false
    line.visible = false
    return line
  }, [])
  useEffect(() => {
    if (billiardRef && table) billiardRef.table = table
    // bola dekorasi statis diganti bola dinamis ini
    root.traverse((o) => { if (o.name === 'HavenPoolDecor') o.visible = false })
  }, [root, billiardRef, table])
  useEffect(() => () => {
    ballGeo.dispose()
    ballMats.forEach((m) => { m.map?.dispose(); m.dispose() })
    aimLine.geometry.dispose()
    aimLine.material.dispose()
  }, [ballGeo, ballMats, aimLine])

  function playClick(strength, pocket) {
    const now = performance.now()
    if (now - lastClickAt.current < 45) return
    lastClickAt.current = now
    try {
      if (!audioRef.current) audioRef.current = new (window.AudioContext || window.webkitAudioContext)()
      const ctx = audioRef.current
      if (ctx.state === 'suspended') ctx.resume()
      const t = ctx.currentTime
      const osc = ctx.createOscillator()
      const gain = ctx.createGain()
      osc.type = 'triangle'
      osc.frequency.setValueAtTime(pocket ? 520 : 1500 + strength * 900, t)
      osc.frequency.exponentialRampToValueAtTime(pocket ? 180 : 700, t + 0.07)
      gain.gain.setValueAtTime(Math.min(0.16, 0.03 + strength * 0.13), t)
      gain.gain.exponentialRampToValueAtTime(0.0001, t + (pocket ? 0.22 : 0.08))
      osc.connect(gain).connect(ctx.destination)
      osc.start(t)
      osc.stop(t + 0.24)
    } catch { /* suara opsional */ }
  }

  useFrame((_, delta) => {
    const ref = billiardRef
    if (!ref || !table) return
    const dt = Math.min(delta, 0.05)
    ref.blend = billiardBlendStep(ref.blend || 0, !!ref.active, dt)
    const game = ref.game
    if (ref.active && game.phase === 'rolling') {
      const events = stepBilliard(game, dt)
      for (const ev of events) {
        if (ev.type === 'pocket' || ev.type === 'cuePocket') playClick(1, true)
        else if (ev.strength > 0.08) playClick(ev.strength, false)
      }
    }
    // sinkron HUD hanya saat ringkasan berubah
    if (ref.active && onUi) {
      const snap = billiardUiSnapshot(game)
      const key = JSON.stringify(snap)
      if (key !== lastUi.current) { lastUi.current = key; onUi(snap) }
    }
    const aiming = ref.active && game.phase === 'aim'
    for (const b of game.balls) {
      const mesh = ballRefs.current[b.n]
      if (!mesh) continue
      mesh.visible = b.active
      if (!b.active) continue
      const w = poolLocalToWorld(table, b.x, b.z)
      const prev = prevPos.current.get(b.n)
      if (prev) {
        const dx = w.x - prev.x
        const dz = w.z - prev.z
        const dist = Math.hypot(dx, dz)
        if (dist > 1e-6) {
          const axis = new THREE.Vector3(dz / dist, 0, -dx / dist)
          const q = new THREE.Quaternion().setFromAxisAngle(axis, dist / (POOL_TABLE.ballR * 1.25))
          mesh.quaternion.premultiply(q)
        }
      }
      prevPos.current.set(b.n, { x: w.x, z: w.z })
      mesh.position.set(w.x, w.y, w.z)
    }
    // garis bidik + cincin hantu titik kontak
    if (aiming) {
      const guide = aimGuide(game)
      const a = poolLocalToWorld(table, guide.from.x, guide.from.z)
      const bpos = poolLocalToWorld(table, guide.to.x, guide.to.z)
      const pos = aimLine.geometry.attributes.position
      pos.setXYZ(0, a.x, a.y + 0.01, a.z)
      pos.setXYZ(1, bpos.x, bpos.y + 0.01, bpos.z)
      pos.needsUpdate = true
      aimLine.computeLineDistances()
      aimLine.visible = true
      if (ghostRef.current) {
        ghostRef.current.visible = guide.contact !== null
        ghostRef.current.position.set(bpos.x, table.y - POOL_TABLE.ballR * 1.25 + 0.012, bpos.z)
      }
    } else {
      aimLine.visible = false
      if (ghostRef.current) ghostRef.current.visible = false
    }
    // stik cue di belakang bola putih, ditarik sesuai tenaga
    const cueMesh = cueRef.current
    if (cueMesh) {
      const striking = ref.strikeUntil && performance.now() < ref.strikeUntil
      cueMesh.visible = aiming || striking
      if (cueMesh.visible) {
        const cue = game.balls[0]
        const w = poolLocalToWorld(table, cue.x, cue.z)
        // arah bidik lokal (u,v) -> dunia: u ke +z, v ke -x
        const dir = new THREE.Vector3(-Math.sin(game.angle), 0, Math.cos(game.angle)).normalize()
        const pull = striking ? 0.02 : 0.1 + (ref.power || 0.5) * 0.3
        const tipDist = POOL_TABLE.ballR * 1.25 + pull
        const len = 1.75
        const center = new THREE.Vector3(w.x, w.y + 0.035, w.z)
          .addScaledVector(dir, -(tipDist + len / 2))
        cueMesh.position.copy(center)
        const axis = dir.clone()
        axis.y = 0.06
        axis.normalize()
        cueMesh.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), axis)
      }
    }
  })

  if (!table) return null
  return (
    <group>
      {Array.from({ length: 16 }, (_, n) => (
        <mesh
          key={n}
          ref={(m) => { ballRefs.current[n] = m }}
          geometry={ballGeo}
          material={ballMats[n]}
          castShadow
        />
      ))}
      <primitive object={aimLine} />
      <mesh ref={ghostRef} rotation-x={-Math.PI / 2} visible={false}>
        <ringGeometry args={[POOL_TABLE.ballR * 1.25 * 0.82, POOL_TABLE.ballR * 1.25, 24]} />
        <meshBasicMaterial color="#ffffff" transparent opacity={0.75} side={THREE.DoubleSide} />
      </mesh>
      <mesh ref={cueRef} visible={false}>
        <cylinderGeometry args={[0.013, 0.027, 1.75, 10]} />
        <meshStandardMaterial color="#c9a06a" roughness={0.45} />
      </mesh>
    </group>
  )
}

function WalkScene({ modelUrl, character, inputRef, selfRef, net, sky, onReady, equippedPhone, phoneFoldT, enterable, enterableNumbers, onNearHouse, spawnOverride, teleportTarget, doorRt, onNearDoor, seatRef, onSeatUi, onBankInteract, onBankNear, menuRef, onMenuOpen, onMenuBlocked, onMenuPanelReady, onMenuClosed, billiardRef, onBilliardOpen, onBilliardUi }) {
  const { scene } = useGLTF(modelUrl)
  const cached = useMemo(() => getWalkCache(scene, modelUrl), [scene, modelUrl])
  const { built, world } = cached
  // Bangunan yang boleh dimasuki (kalau peta membatasi nomornya, lihat maps.js)
  const visitBuildings = useMemo(
    () => (enterableNumbers ? built.data.visit.filter((b) => enterableNumbers.includes(b.number)) : built.data.visit),
    [built, enterableNumbers]
  )

  // Peta LPM: mulai di depan bar THE HAVEN (TERLARANG) biar langsung bisa
  // dicoba; keluar rumah tetap balik ke titik keluar (spawnOverride).
  // Search bar bangunan TIDAK ada di mode Jelajahi: dia hanya tampil di
  // preview peta (App.jsx), sesuai instruksi user 22 Des 2026.
  // Teleport dari search preview peta (App.jsx): spawn di depan gedung/
  // rumah yang dipilih. Keluar rumah (spawnOverride) tetap menang.
  const teleportSpawn = useMemo(
    () =>
      teleportTarget
        ? resolveTeleportSpawn({
            buildingKey: teleportTarget.buildingKey,
            havenSpawn: built.root.userData.havenSpawn,
            bankSpawn: built.root.userData.bankSpawn,
            visit: built.data.visit,
            world,
          })
        : null,
    [teleportTarget, built, world]
  )
  const spawn = useMemo(
    () => spawnOverride || teleportSpawn || built.root.userData.havenSpawn || world.findSpawn(),
    [world, spawnOverride, teleportSpawn, built]
  )
  const span = mapSpan(world)
  const isLpm = !!built.root.userData.havenSpawn

  return (
    <>
      {/* LPM: fog menutup di 460 m, sejalan batas jarak gambar rumah 280 m /
          fasilitas 420 m (lib/lpmPerf.js), jadi rumah jauh tidak muncul
          tiba-tiba di depan mata dan GPU tidak menggambar 7 pulau sekaligus */}
      <fog attach="fog" args={isLpm ? [sky.color, 90, 460] : [sky.color, 110, Math.max(520, span * 1.3)]} />
      <MapVisuals cached={cached} />
      <WalkPlayer
        world={world}
        spawn={spawn}
        character={character}
        inputRef={inputRef}
        selfRef={selfRef}
        net={net}
        canopies={built.canopies}
        onReady={onReady}
        equippedPhone={equippedPhone}
        phoneFoldT={phoneFoldT}
        seatRef={seatRef}
        onSeatChange={onSeatUi}
        menuRef={menuRef}
        billiardRef={billiardRef}
      />
      <RemotePlayers peersRef={net.peersRef} peerIds={net.peerIds} selfRef={selfRef} bubblesRef={net.bubblesRef} world={world} />
      {enterable && <NearHouseWatcher buildings={visitBuildings} selfRef={selfRef} onNear={onNearHouse} />}
      {built.data.doors.length > 0 && (
        <DoorSystem doors={built.data.doors} root={built.root} world={world} selfRef={selfRef} doorRt={doorRt} onNear={onNearDoor} />
      )}
      <HavenDoorAnimator root={built.root} selfRef={selfRef} />
      {seatRef && <HavenSeatWatcher root={built.root} selfRef={selfRef} seatRef={seatRef} onSeatUi={onSeatUi} onBankInteract={onBankInteract} onBankNear={onBankNear} menuRef={menuRef} onMenuOpen={onMenuOpen} onMenuBlocked={onMenuBlocked} billiardRef={billiardRef} onBilliardOpen={onBilliardOpen} />}
      {billiardRef && <HavenBilliard root={built.root} billiardRef={billiardRef} onUi={onBilliardUi} />}
      {menuRef && <HavenHeldBook root={built.root} menuRef={menuRef} selfRef={selfRef} seatRef={seatRef} onPanelReady={onMenuPanelReady} onClosed={onMenuClosed} />}
      {isLpm && <DistanceCuller root={built.root} selfRef={selfRef} spawn={spawn} />}
    </>
  )
}

// Latar interior Rumah Pantai: PETA ASLI di balik jendela (bukan pemandangan buatan).
// Peta dari cache yang sama dengan mode luar (tidak dibangun ulang), lalu digeser/diputar
// supaya rumah yang dimasuki pas menumpuk di interior (lihat pantaiBackdropTransform).
// Interior & fisikanya tidak berubah. Cangkang rumah luar disembunyikan selama kita di
// dalamnya karena interior menggantikannya; rumah tetangga tetap terlihat.
const BACKDROP_SUN = [80, 140, 60] // arah matahari di dunia peta (sama dengan mode luar)

// Kolom tapak badan rumah di koordinat interior (x 0..PW, z 0..PD). Di dalam kolom ini
// tanah buatan, air, dan laut dipotong, karena interior menggantikannya: di rumah yang
// tidak punya data tanah (45-47) bidang air/tanah bisa lebih tinggi dari lantai interior
// dan menutupinya. Bidang sisi NEGATIF = bagian dalam kotak; dengan clipIntersection
// hanya fragmen yang ada di dalam keempatnya yang dibuang.
const FOOT = { x0: -0.25, x1: PW + 0.25, z0: -0.25, z1: PD + 0.25 }
function makeFootprintPlanes() {
  return [
    new THREE.Plane(new THREE.Vector3(1, 0, 0), -FOOT.x1),
    new THREE.Plane(new THREE.Vector3(-1, 0, 0), FOOT.x0),
    new THREE.Plane(new THREE.Vector3(0, 0, 1), -FOOT.z1),
    new THREE.Plane(new THREE.Vector3(0, 0, -1), FOOT.z0),
  ]
}
// Pohon yang tajuk/batangnya menimpa rumah (tapak + balkon + 0.5 m) disembunyikan selama
// kita di dalamnya; rumah baru jauh lebih besar dari petak rumah lama, jadi di 18 dari 21
// rumah ada pohon yang tumbuh di dalam ruangan.
const TREE_ZONE = new THREE.Box3(
  new THREE.Vector3(-0.5, -1e4, -BALKON_D - 0.5),
  new THREE.Vector3(PW + 0.5, 1e4, PD + 0.5),
)

function PantaiMapBackdrop({ modelUrl, houseNumber, sky }) {
  const { scene } = useGLTF(modelUrl)
  const gl = useThree((state) => state.gl)
  const cached = useMemo(() => getWalkCache(scene, modelUrl), [scene, modelUrl])
  const { built, world } = cached
  const place = useMemo(() => pantaiBackdropTransform(built.root, houseNumber), [built, houseNumber])
  const planes = useMemo(makeFootprintPlanes, [])

  // Semua perubahan pada peta bersama (scene cache dipakai juga mode luar) dicatat dan
  // dikembalikan saat keluar rumah.
  useEffect(() => {
    if (!place) return undefined
    const root = built.root
    root.updateWorldMatrix(true, true) // sekarang di bawah grup latar -> koordinat interior
    const hidden = []
    const hide = (o) => { if (o.visible) { o.visible = false; hidden.push(o) } }

    // cangkang rumah luar diganti interior; rumah tetangga tetap terlihat
    for (const n of [`PantaiRumah_${houseNumber}`, `PantaiKaca_${houseNumber}`]) {
      const o = root.getObjectByName(n)
      if (o) hide(o)
    }

    // pohon yang menimpa rumah (1 pohon = 1 grup berisi batang + tajuk)
    const box = new THREE.Box3()
    root.traverse((o) => {
      if (!o.isMesh || !o.geometry || groupOf(o) !== 'TPX_Trees') return
      box.setFromObject(o)
      if (box.intersectsBox(TREE_ZONE)) hide(/^TPX_Trees_tree/.test(o.parent?.name || '') ? o.parent : o)
    })

    // air (satu material bersama) dipotong di kolom tapak
    const waterMats = new Set()
    root.traverse((o) => { if (o.isMesh && groupOf(o) === 'TPX_Waterways') waterMats.add(o.material) })
    waterMats.forEach((m) => { m.clippingPlanes = planes; m.clipIntersection = true; m.needsUpdate = true })
    const prevLocal = gl.localClippingEnabled
    gl.localClippingEnabled = true

    return () => {
      hidden.forEach((o) => { o.visible = true })
      waterMats.forEach((m) => { m.clippingPlanes = null; m.clipIntersection = false; m.needsUpdate = true })
      gl.localClippingEnabled = prevLocal
    }
  }, [built, houseNumber, place, planes, gl])

  // matahari ikut diputar seperti petanya, jadi sisi bangunan yang terang sama dengan di luar
  const sun = useMemo(
    () => (place ? new THREE.Vector3(...BACKDROP_SUN).applyQuaternion(new THREE.Quaternion(...place.quaternion)).toArray() : BACKDROP_SUN),
    [place]
  )

  return (
    <>
      <fog attach="fog" args={[sky.color, 110, Math.max(520, mapSpan(world) * 1.3)]} />
      <directionalLight position={sun} intensity={sky.sun} />
      {place && (
        <group position={place.position} quaternion={place.quaternion} scale={place.scale}>
          <MapVisuals cached={cached} clip={planes} />
        </group>
      )}
    </>
  )
}

// Latar interior Rumah LPM: PETA ASLI di balik jendela (bukan pemandangan buatan).
// Sama seperti PantaiMapBackdrop, tapi dengan ukuran Rumah LPM (PW 12, PD 10,
// balkon 1.2 m) dan cangkang LpmRumah_N / LpmKaca_N yang disembunyikan.
// Carport & pagar (LpmCarport_N) TIDAK disembunyikan: posisinya di depan rumah
// (di luar interior), jadi terlihat wajar dari jendela depan.
const LPM_FOOT = { x0: -0.25, x1: LPM_PW + 0.25, z0: -0.25, z1: LPM_PD + 0.25 }
function makeLpmFootprintPlanes() {
  return [
    new THREE.Plane(new THREE.Vector3(1, 0, 0), -LPM_FOOT.x1),
    new THREE.Plane(new THREE.Vector3(-1, 0, 0), LPM_FOOT.x0),
    new THREE.Plane(new THREE.Vector3(0, 0, 1), -LPM_FOOT.z1),
    new THREE.Plane(new THREE.Vector3(0, 0, -1), LPM_FOOT.z0),
  ]
}
const LPM_TREE_ZONE = new THREE.Box3(
  new THREE.Vector3(-0.5, -1e4, -LPM_BALKON_D - 0.5),
  new THREE.Vector3(LPM_PW + 0.5, 1e4, LPM_PD + 0.5),
)

function LpmMapBackdrop({ modelUrl, houseNumber, sky }) {
  const { scene } = useGLTF(modelUrl)
  const gl = useThree((state) => state.gl)
  const cached = useMemo(() => getWalkCache(scene, modelUrl), [scene, modelUrl])
  const { built, world } = cached
  const place = useMemo(() => lpmBackdropTransform(built.root, houseNumber), [built, houseNumber])
  const planes = useMemo(makeLpmFootprintPlanes, [])

  // Semua perubahan pada peta bersama (scene cache dipakai juga mode luar) dicatat dan
  // dikembalikan saat keluar rumah.
  useEffect(() => {
    if (!place) return undefined
    const root = built.root
    root.updateWorldMatrix(true, true) // sekarang di bawah grup latar -> koordinat interior
    const hidden = []
    const hide = (o) => { if (o.visible) { o.visible = false; hidden.push(o) } }

    // cangkang rumah luar diganti interior; rumah tetangga tetap terlihat
    for (const n of [`LpmRumah_${houseNumber}`, `LpmKaca_${houseNumber}`]) {
      const o = root.getObjectByName(n)
      if (o) hide(o)
    }

    // pohon yang menimpa rumah (1 pohon = 1 grup berisi batang + tajuk)
    const box = new THREE.Box3()
    root.traverse((o) => {
      if (!o.isMesh || !o.geometry || groupOf(o) !== 'TPX_Trees') return
      box.setFromObject(o)
      if (box.intersectsBox(LPM_TREE_ZONE)) hide((o.parent?.name || '').startsWith('TPX_Trees_tree') ? o.parent : o)
    })

    // air (satu material bersama) dipotong di kolom tapak
    const waterMats = new Set()
    root.traverse((o) => { if (o.isMesh && groupOf(o) === 'TPX_Waterways') waterMats.add(o.material) })
    waterMats.forEach((m) => { m.clippingPlanes = planes; m.clipIntersection = true; m.needsUpdate = true })
    const prevLocal = gl.localClippingEnabled
    gl.localClippingEnabled = true

    return () => {
      hidden.forEach((o) => { o.visible = true })
      waterMats.forEach((m) => { m.clippingPlanes = null; m.clipIntersection = false; m.needsUpdate = true })
      gl.localClippingEnabled = prevLocal
    }
  }, [built, houseNumber, place, planes, gl])

  // matahari ikut diputar seperti petanya, jadi sisi bangunan yang terang sama dengan di luar
  const sun = useMemo(
    () => (place ? new THREE.Vector3(...BACKDROP_SUN).applyQuaternion(new THREE.Quaternion(...place.quaternion)).toArray() : BACKDROP_SUN),
    [place]
  )

  return (
    <>
      <fog attach="fog" args={[sky.color, 110, Math.max(520, mapSpan(world) * 1.3)]} />
      <directionalLight position={sun} intensity={sky.sun} />
      {place && (
        <group position={place.position} quaternion={place.quaternion} scale={place.scale}>
          <MapVisuals cached={cached} clip={planes} />
        </group>
      )}
    </>
  )
}

// ---------------------------------------------------------------------------
// Kontrol: joystick melayang (sentuh kiri), geser kanan = putar kamera,
// tombol lompat, plus keyboard (WASD/panah, Shift lari, Spasi lompat) &
// mouse (drag = putar kamera, roda = zoom) buat dites di desktop.
// ---------------------------------------------------------------------------
function WalkControls({ inputRef, minPitch = CAM_MIN_PITCH, maxPitch = CAM_MAX_PITCH, onTap = null }) {
  const zoneRef = useRef(null)
  const baseRef = useRef(null)
  const knobRef = useRef(null)
  const pointers = useRef(new Map()) // pointerId -> { role, x, y, ox, oy }

  useEffect(() => {
    const keys = new Set()
    function sync() {
      const inp = inputRef.current
      const x = (keys.has('KeyD') || keys.has('ArrowRight') ? 1 : 0) - (keys.has('KeyA') || keys.has('ArrowLeft') ? 1 : 0)
      const y = (keys.has('KeyW') || keys.has('ArrowUp') ? 1 : 0) - (keys.has('KeyS') || keys.has('ArrowDown') ? 1 : 0)
      const l = Math.hypot(x, y) || 1
      const gain = keys.has('ShiftLeft') || keys.has('ShiftRight') ? 1 : 0.62
      inp.kbX = (x / l) * gain
      inp.kbY = (y / l) * gain
    }
    // Lagi ngetik (kolom chat) -> WASD/Spasi jangan ikut gerakin karakter.
    const typing = (e) => {
      const t = e.target
      return !!t && (t.tagName === 'INPUT' || t.tagName === 'TEXTAREA' || t.isContentEditable)
    }
    function onDown(e) {
      if (typing(e)) return
      if (e.code === 'Space') {
        e.preventDefault()
        if (!e.repeat) inputRef.current.jump = true
        return
      }
      keys.add(e.code)
      sync()
    }
    function onUp(e) {
      if (typing(e)) return
      keys.delete(e.code)
      sync()
    }
    function onBlur() {
      keys.clear()
      sync()
    }
    window.addEventListener('keydown', onDown)
    window.addEventListener('keyup', onUp)
    window.addEventListener('blur', onBlur)
    return () => {
      window.removeEventListener('keydown', onDown)
      window.removeEventListener('keyup', onUp)
      window.removeEventListener('blur', onBlur)
    }
  }, [inputRef])

  function showJoystick(ox, oy) {
    const zone = zoneRef.current
    const base = baseRef.current
    if (!zone || !base) return
    const rect = zone.getBoundingClientRect()
    base.style.left = `${ox - rect.left}px`
    base.style.top = `${oy - rect.top}px`
    base.style.opacity = '1'
    if (knobRef.current) knobRef.current.style.transform = 'translate(-50%, -50%)'
  }

  function hideJoystick() {
    if (baseRef.current) baseRef.current.style.opacity = '0'
    inputRef.current.joyX = 0
    inputRef.current.joyY = 0
  }

  function handleDown(e) {
    const zone = zoneRef.current
    if (!zone) return
    zone.setPointerCapture(e.pointerId)
    const rect = zone.getBoundingClientRect()
    // sentuhan di 45% kiri layar = joystick; sisanya (dan semua klik mouse) = kamera
    const isMove = e.pointerType !== 'mouse' && e.clientX - rect.left < rect.width * 0.45
    const hasMove = [...pointers.current.values()].some((v) => v.role === 'move')
    const role = isMove && !hasMove ? 'move' : 'look'
    pointers.current.set(e.pointerId, { role, x: e.clientX, y: e.clientY, ox: e.clientX, oy: e.clientY, t0: performance.now() })
    if (role === 'move') showJoystick(e.clientX, e.clientY)
  }

  function handleMove(e) {
    const ptr = pointers.current.get(e.pointerId)
    if (!ptr) return
    const inp = inputRef.current
    if (ptr.role === 'move') {
      let dx = e.clientX - ptr.ox
      let dy = e.clientY - ptr.oy
      const l = Math.hypot(dx, dy)
      if (l > JOY_RADIUS) {
        dx = (dx / l) * JOY_RADIUS
        dy = (dy / l) * JOY_RADIUS
      }
      inp.joyX = dx / JOY_RADIUS
      inp.joyY = -dy / JOY_RADIUS
      if (knobRef.current) knobRef.current.style.transform = `translate(calc(-50% + ${dx}px), calc(-50% + ${dy}px))`
    } else {
      const dx = e.clientX - ptr.x
      const dy = e.clientY - ptr.y
      ptr.x = e.clientX
      ptr.y = e.clientY
      inp.yaw -= dx * 0.0055
      inp.pitch = THREE.MathUtils.clamp(inp.pitch + dy * 0.004, minPitch, maxPitch)
    }
  }

  function handleUp(e) {
    const ptr = pointers.current.get(e.pointerId)
    if (!ptr) return
    pointers.current.delete(e.pointerId)
    if (ptr.role === 'move') hideJoystick()
    // Tap/klik diam (bukan drag kamera, bukan geser analog) diteruskan
    // sebagai klik furniture: popup Duduk hanya muncul dari sini.
    if (e.type === 'pointerup' && onTap && isTapGesture({
      dx: e.clientX - ptr.ox,
      dy: e.clientY - ptr.oy,
      durationMs: performance.now() - ptr.t0,
    })) {
      const rect = zoneRef.current?.getBoundingClientRect()
      if (rect?.width && rect?.height) {
        onTap(((e.clientX - rect.left) / rect.width) * 2 - 1, -(((e.clientY - rect.top) / rect.height) * 2 - 1))
      }
    }
  }

  // Kamera dikunci: inp.dist gak pernah diubah lagi di sini (jarak zoom
  // "wanted" tetap di CAM_DEFAULT_DIST selamanya). Yang tetap jalan adalah
  // logic curDist di WalkPlayer, yang narik kamera lebih deket kalau ada
  // bangunan/obstacle nutupin pandangan -- itu gak disentuh sama sekali.
  return (
    <>
      <div
        ref={zoneRef}
        className="walk-zone"
        onPointerDown={handleDown}
        onPointerMove={handleMove}
        onPointerUp={handleUp}
        onPointerCancel={handleUp}
        onContextMenu={(e) => e.preventDefault()}
      >
        <div ref={baseRef} className="walk-joy-base">
          <div ref={knobRef} className="walk-joy-knob" />
        </div>
      </div>
      <button
        type="button"
        className="walk-jump"
        aria-label="Lompat"
        onPointerDown={(e) => {
          e.preventDefault()
          e.stopPropagation()
          inputRef.current.jump = true
        }}
        onContextMenu={(e) => e.preventDefault()}
      >
        <svg width="26" height="26" viewBox="0 0 24 24" fill="none">
          <path d="M12 19V6M6 11.5l6-6 6 6" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" />
        </svg>
        <span>Lompat</span>
      </button>
    </>
  )
}

// ---------------------------------------------------------------------------

// Gambar minuman prosedural (user 23 Des 2026: panel beserta gambarnya):
// gelas + warna minuman + hiasan digambar SVG, beda tiap minuman,
// tanpa aset eksternal dan ringan buat HP.
function DrinkImage({ drink }) {
  const v = drink.visual
  const gid = `drink-${drink.id}`
  const liquid = `url(#${gid})`
  const glassStroke = 'rgba(90,70,50,.55)'
  const straw = v.straw ? <line x1="40" y1="6" x2="34" y2="30" stroke="#e23b57" strokeWidth="3.4" strokeLinecap="round" /> : null
  const ice = v.garnish === 'ice' ? (
    <g fill="rgba(255,255,255,.75)"><rect x="24" y="26" width="9" height="9" rx="2" transform="rotate(14 28 30)" /><rect x="35" y="34" width="8" height="8" rx="2" transform="rotate(-12 39 38)" /></g>
  ) : null
  const garnish = {
    cherry: <g><path d="M42 18 Q46 8 52 7" fill="none" stroke="#4e7d3a" strokeWidth="2" /><circle cx="42" cy="20" r="5.5" fill="#c2183f" /></g>,
    citrus: <g><circle cx="45" cy="17" r="8" fill="#ffb03a" stroke="#f08a1d" strokeWidth="2.4" /><path d="M45 9 V25 M37 17 H53 M39.5 11.5 L50.5 22.5 M50.5 11.5 L39.5 22.5" stroke="#ffe6b0" strokeWidth="1.6" /></g>,
    mint: <g fill="#3f9e4d"><ellipse cx="43" cy="14" rx="4" ry="8" transform="rotate(28 43 14)" /><ellipse cx="50" cy="17" rx="4" ry="7" transform="rotate(62 50 17)" /></g>,
    olive: <g><line x1="34" y1="10" x2="40" y2="24" stroke="#c9a24d" strokeWidth="2" /><circle cx="41" cy="26" r="4.6" fill="#6b8f3a" /><circle cx="41" cy="26" r="1.8" fill="#c2183f" /></g>,
    umbrella: <g><path d="M32 20 L50 6 L54 22 Q43 15 32 20Z" fill="#ff7ab0" /><line x1="43" y1="14" x2="38" y2="30" stroke="#8a6238" strokeWidth="2" /></g>,
    grape: <g fill="#7a3a8f"><circle cx="46" cy="13" r="4" /><circle cx="52" cy="17" r="4" /><circle cx="47" cy="20" r="4" /></g>,
    beans: <g fill="#2a160b"><ellipse cx="25" cy="56" rx="4.6" ry="3.2" transform="rotate(24 25 56)" /><ellipse cx="37" cy="57" rx="4.6" ry="3.2" transform="rotate(-18 37 57)" /></g>,
    steam: <g fill="none" stroke="rgba(234,246,255,.8)" strokeWidth="2.2" strokeLinecap="round"><path d="M26 16 q-3 -5 0 -9" /><path d="M36 16 q-3 -5 0 -9" /></g>,
    choco: <path d="M20 24 q6 7 12 0 q6 7 12 0" fill="none" stroke="#4a2a16" strokeWidth="3.4" strokeLinecap="round" />,
    bubbles: <g fill="rgba(255,255,255,.85)"><circle cx="29" cy="40" r="1.9" /><circle cx="34" cy="31" r="1.5" /><circle cx="31" cy="22" r="1.2" /><circle cx="36" cy="46" r="1.6" /></g>,
    label: <g><rect x="24" y="34" width="16" height="13" rx="2" fill="#f2e7cf" /><text x="32" y="43.5" textAnchor="middle" fontSize="7.5" fontWeight="700" fill="#380d18">HAVEN</text></g>,
    foam: null,
  }[v.garnish]
  const foam = v.garnish === 'foam' ? (
    <g fill="#fff7e8"><circle cx="23" cy="21" r="6" /><circle cx="32" cy="18" r="7" /><circle cx="41" cy="21" r="6" /></g>
  ) : null
  let body = null
  if (v.glass === 'mug' || v.glass === 'beer') {
    body = (<g>{foam}<rect x="17" y="20" width="29" height="34" rx="4" fill={liquid} stroke={glassStroke} strokeWidth="2" /><path d="M46 27 q11 3 0 17" fill="none" stroke={glassStroke} strokeWidth="3.4" /></g>)
  } else if (v.glass === 'teacup') {
    body = (<g><path d="M15 26 h32 q-2 18 -16 18 q-14 0 -16 -18Z" fill={liquid} stroke={glassStroke} strokeWidth="2" /><path d="M47 30 q9 2 0 10" fill="none" stroke={glassStroke} strokeWidth="3" /><ellipse cx="31" cy="51" rx="19" ry="3.6" fill="rgba(234,246,255,.35)" /></g>)
  } else if (v.glass === 'bottle') {
    body = (<g><path d="M28 8 h8 v10 q7 4 7 13 v23 h-22 v-23 q0 -9 7 -13Z" fill={liquid} stroke={glassStroke} strokeWidth="2" /><rect x="27" y="5" width="10" height="5" rx="1.6" fill="#c9a24d" /></g>)
  } else if (v.glass === 'wine' || v.glass === 'coupe' || v.glass === 'margarita' || v.glass === 'martini' || v.glass === 'flute') {
    const bowl = v.glass === 'wine' ? 'M20 12 h24 q1 20 -12 22 q-13 -2 -12 -22Z'
      : v.glass === 'flute' ? 'M25 8 h14 q1 24 -7 27 q-8 -3 -7 -27Z'
      : v.glass === 'martini' ? 'M14 14 h36 L32 34Z'
      : v.glass === 'margarita' ? 'M14 16 q18 14 36 0 q-3 13 -18 15 q-15 -2 -18 -15Z'
      : 'M15 16 h34 q-2 14 -17 15 q-15 -1 -17 -15Z'
    body = (<g><path d={bowl} fill={liquid} stroke={glassStroke} strokeWidth="2" /><line x1="32" y1="34" x2="32" y2="50" stroke={glassStroke} strokeWidth="2.6" /><line x1="21" y1="53" x2="43" y2="53" stroke={glassStroke} strokeWidth="3" strokeLinecap="round" /></g>)
  } else if (v.glass === 'rocks') {
    body = (<g><path d="M17 24 h30 l-3 30 h-24Z" fill={liquid} stroke={glassStroke} strokeWidth="2" /></g>)
  } else {
    body = (<g><path d="M19 16 h26 l-3.4 38 h-19.2Z" fill={liquid} stroke={glassStroke} strokeWidth="2" /></g>)
  }
  return (
    <svg className="walk-drink-img" viewBox="0 0 64 64" role="img" aria-label={`Gambar ${drink.name}`}>
      <defs>
        <linearGradient id={gid} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor={v.color2} />
          <stop offset="100%" stopColor={v.color} />
        </linearGradient>
      </defs>
      <ellipse cx="32" cy="57" rx="17" ry="3.4" fill="rgba(90,64,34,.22)" />
      {straw}
      {body}
      <path d="M23 20 q-2 16 1 30" fill="none" stroke="rgba(255,255,255,.55)" strokeWidth="3" strokeLinecap="round" />
      {ice}
      {garnish}
    </svg>
  )
}


function MenuBookPage({ title, drinks, onOrder, selectedId }) {
  return (
    <>
      <div className="walk-menu-page-title">{title}</div>
      <div className="walk-menu-page-items">
        {drinks.map((drink) => (
          <div key={drink.id} className={`walk-menu-book-item${selectedId === drink.id ? ' is-selected' : ''}`}>
            <DrinkImage drink={drink} />
            <div className="walk-menu-book-name">{drink.name}</div>
            <div className="walk-menu-book-desc">{drink.desc}</div>
            <div className="walk-menu-book-buy">
              <span>{drink.price} Koin</span>
              <button type="button" className="walk-menu-order-btn" onClick={() => onOrder(drink)}>Pesan</button>
            </div>
          </div>
        ))}
        {drinks.length === 0 && <div className="walk-menu-page-empty">THE HAVEN</div>}
      </div>
    </>
  )
}

// Buku menu orang pertama: dua tangan memegang buku terbuka besar,
// lembaran digeser swipe kiri/kanan, ketuk tepi halaman, atau panah,
// dengan animasi membalik halaman (page flip).

// Aset tangan+buku FPP di-recolor per karakter aktif (lengan mengikuti
// outfit, kulit mengikuti skin tone), di-cache per kombinasi warna.
const fppRecolorCache = new Map()
function useFppBookSrc(character) {
  const { sleeve, skin } = characterFppColors(character)
  const key = `${sleeve}|${skin}`
  const [src, setSrc] = useState(() => fppRecolorCache.get(key) || havenMenuFpp)
  useEffect(() => {
    const cached = fppRecolorCache.get(key)
    if (cached) { setSrc(cached); return undefined }
    let alive = true
    const img = new Image()
    img.onload = () => {
      try {
        const canvas = document.createElement('canvas')
        canvas.width = img.naturalWidth
        canvas.height = img.naturalHeight
        const ctx = canvas.getContext('2d')
        ctx.drawImage(img, 0, 0)
        const imageData = ctx.getImageData(0, 0, canvas.width, canvas.height)
        recolorFppPixels(imageData.data, sleeve, skin, canvas.width)
        ctx.putImageData(imageData, 0, 0)
        const url = canvas.toDataURL('image/webp', 0.9)
        fppRecolorCache.set(key, url)
        if (alive) setSrc(url)
      } catch { if (alive) setSrc(havenMenuFpp) }
    }
    img.src = havenMenuFpp
    return () => { alive = false }
  }, [key, sleeve, skin])
  return src
}

function HavenMenuBook({ tableLabel, orderMsg, selectedId, onOrder, onClose, character }) {
  const fppSrc = useFppBookSrc(character)
  const spreads = useMemo(() => buildMenuSpreads(HAVEN_DRINKS), [])
  const [index, setIndex] = useState(0)
  const [flipDir, setFlipDir] = useState(0)
  const touchRef = useRef(null)
  const flipTimer = useRef(null)
  useEffect(() => () => clearTimeout(flipTimer.current), [])

  const goTo = useCallback((dir) => {
    setIndex((prev) => {
      const next = dir > 0 ? nextSpreadIndex(prev, spreads.length) : prevSpreadIndex(prev, spreads.length)
      if (next === prev) return prev
      hapticSelect()
      setFlipDir(dir)
      clearTimeout(flipTimer.current)
      flipTimer.current = setTimeout(() => setFlipDir(0), 460)
      return next
    })
  }, [spreads.length])

  const spread = spreads[index]
  return (
    <div className="walk-menu-book-wrap" role="dialog" aria-label="Menu minuman THE HAVEN">
      {orderMsg && <div className="walk-menu-book-msg">{orderMsg}</div>}
      <div
        className="walk-menu-book"
        onTouchStart={(e) => { const t = e.touches[0]; touchRef.current = { x: t.clientX, y: t.clientY } }}
        onTouchEnd={(e) => {
          const start = touchRef.current
          touchRef.current = null
          if (!start) return
          const t = e.changedTouches[0]
          const dir = swipeSpreadDir(t.clientX - start.x, t.clientY - start.y)
          if (dir) goTo(dir)
        }}
      >
        <img className="walk-menu-fpp-img" src={fppSrc} alt="" draggable="false" />
        <div className="walk-menu-book-ribbon">MENU MINUMAN - THE HAVEN</div>
        <div className="walk-menu-page is-left">
          <MenuBookPage title={spread.cat.toUpperCase()} drinks={spread.left} onOrder={onOrder} selectedId={selectedId} />
        </div>
        <div className="walk-menu-page is-right">
          <MenuBookPage title={spread.cat.toUpperCase()} drinks={spread.right} onOrder={onOrder} selectedId={selectedId} />
        </div>
        {flipDir !== 0 && <div key={`${index}-${flipDir}`} className={`walk-menu-flip-leaf ${flipDir > 0 ? 'is-next' : 'is-prev'}`} aria-hidden="true" />}
        <button type="button" className="walk-menu-edge is-left" aria-label="Halaman sebelumnya" onClick={() => goTo(-1)} />
        <button type="button" className="walk-menu-edge is-right" aria-label="Halaman berikutnya" onClick={() => goTo(1)} />
        <div className="walk-menu-book-foot">
          <button type="button" className="walk-menu-arrow" aria-label="Halaman sebelumnya" disabled={index === 0} onClick={() => goTo(-1)}>‹</button>
          <span className="walk-menu-page-indicator">
            {tableLabel} · Halaman {index + 1}/{spreads.length}
            <span className="walk-menu-dots">{spreads.map((_, i) => <i key={i} className={i === index ? 'is-active' : ''} />)}</span>
          </span>
          <button type="button" className="walk-menu-arrow" aria-label="Halaman berikutnya" disabled={index === spreads.length - 1} onClick={() => goTo(1)}>›</button>
        </div>
        <button type="button" className="walk-menu-book-close" aria-label="Tutup menu" onClick={onClose}>×</button>
      </div>
    </div>
  )
}


// HUD biliard UI A satu jempol minimal (user 24 Des 2026): TANPA bar
// atas/judul/skor permanen. Drag layar memutar bidikan, panah kiri
// bawah bidik halus, meter tenaga vertikal kanan, tombol Pukul bulat
// besar tahan-lepas. Info bola masuk/foul/menang/kalah hanya toast
// kecil sebentar. Overlay di atas zona joystick/kamera.
function HavenBilliardHud({ ui, billiardRef, onClose, onRack }) {
  const [power, setPower] = useState(55)
  const [toast, setToast] = useState('')
  const dragRef = useRef(null)
  const holdRef = useRef(null)
  const fineRef = useRef(null)
  const toastTimer = useRef(null)
  const lastMsgRef = useRef('')
  const game = billiardRef.game
  const aiming = ui.phase === 'aim'

  // Toast status: muncul saat pesan game berubah setelah pukulan
  // pertama (bola masuk/foul/selesai), hilang sendiri. Pesan awal
  // instruksi tidak jadi toast karena sudah ada hint bawah.
  useEffect(() => {
    const key = `${ui.shots}|${ui.phase}|${ui.message}`
    if (key === lastMsgRef.current) return
    lastMsgRef.current = key
    if (ui.shots === 0 && ui.phase !== 'over') return
    const text = ui.phase === 'over'
      ? `${ui.message} Skor akhir ${ui.pocketed.length}/15 \u00b7 ${ui.shots} pukulan.`
      : ui.message
    setToast(text)
    if (toastTimer.current) clearTimeout(toastTimer.current)
    toastTimer.current = setTimeout(() => setToast(''), ui.phase === 'over' ? 5200 : 2600)
  }, [ui.shots, ui.phase, ui.message, ui.pocketed.length])

  useEffect(() => () => {
    if (holdRef.current) clearInterval(holdRef.current.timer)
    if (fineRef.current) clearInterval(fineRef.current)
    if (toastTimer.current) clearTimeout(toastTimer.current)
  }, [])

  function setPowerBoth(v) {
    const clamped = Math.min(100, Math.max(5, Math.round(v)))
    setPower(clamped)
    billiardRef.power = clamped / 100
  }
  function doShoot() {
    if (!aiming) return
    hapticSelect()
    billiardRef.strikeUntil = performance.now() + 150
    setTimeout(() => {
      shootBilliard(game, billiardRef.power || power / 100)
    }, 150)
  }
  function holdStart(e) {
    e.preventDefault()
    if (!aiming || holdRef.current) return
    e.currentTarget.setPointerCapture?.(e.pointerId)
    const start = performance.now()
    setPowerBoth(15)
    holdRef.current = { start, timer: setInterval(() => {
      const t = (performance.now() - start) / 900
      setPowerBoth(15 + Math.min(1, t) * 85)
    }, 40) }
  }
  function holdEnd() {
    if (!holdRef.current) return
    clearInterval(holdRef.current.timer)
    holdRef.current = null
    doShoot()
  }
  function holdCancel() {
    if (!holdRef.current) return
    clearInterval(holdRef.current.timer)
    holdRef.current = null
  }
  // Bidik halus: tahan panah, bidikan berputar pelan dan presisi.
  function fineStart(dir) {
    return (e) => {
      e.preventDefault()
      if (!aiming || fineRef.current) return
      e.currentTarget.setPointerCapture?.(e.pointerId)
      game.angle += dir * 0.004
      fineRef.current = setInterval(() => { game.angle += dir * 0.0032 }, 16)
    }
  }
  function fineEnd() {
    if (!fineRef.current) return
    clearInterval(fineRef.current)
    fineRef.current = null
  }
  return (
    <div className="walk-pool" role="dialog" aria-label="Biliard VIP THE HAVEN">
      <div
        className="walk-pool-aim"
        onPointerDown={(e) => {
          e.currentTarget.setPointerCapture(e.pointerId)
          dragRef.current = { x: e.clientX, y: e.clientY }
        }}
        onPointerMove={(e) => {
          const d = dragRef.current
          if (!d || !aiming) return
          const dx = e.clientX - d.x
          d.x = e.clientX
          d.y = e.clientY
          game.angle += dx * 0.0052
        }}
        onPointerUp={() => { dragRef.current = null }}
        onPointerCancel={() => { dragRef.current = null }}
      />
      {toast && <div className="walk-pool-toast" role="status">{toast}</div>}
      <div className="walk-pool-corner">
        <div className="walk-pool-corner-item">
          <button type="button" className="walk-pool-icon-btn" aria-label="Keluar dari biliard" onClick={onClose}>
            <span aria-hidden="true">\u2190|</span>
          </button>
          <span className="walk-pool-corner-label">Keluar</span>
        </div>
        <div className="walk-pool-corner-item">
          <button
            type="button" className="walk-pool-icon-btn" aria-label="Rack ulang"
            disabled={ui.phase === 'rolling'} onClick={onRack}
          >
            <span aria-hidden="true">\u21bb</span>
          </button>
          <span className="walk-pool-corner-label">Rack</span>
        </div>
      </div>
      <div className="walk-pool-fine">
        <div className="walk-pool-fine-btns">
          <button
            type="button" className="walk-pool-fine-btn" aria-label="Bidik halus ke kiri"
            disabled={!aiming}
            onPointerDown={fineStart(-1)} onPointerUp={fineEnd}
            onPointerCancel={fineEnd} onContextMenu={(e) => e.preventDefault()}
          >\u2039</button>
          <button
            type="button" className="walk-pool-fine-btn" aria-label="Bidik halus ke kanan"
            disabled={!aiming}
            onPointerDown={fineStart(1)} onPointerUp={fineEnd}
            onPointerCancel={fineEnd} onContextMenu={(e) => e.preventDefault()}
          >\u203a</button>
        </div>
        <span className="walk-pool-fine-label">bidik halus</span>
      </div>
      {ui.shots === 0 && (
        <div className="walk-pool-hint">Geser layar buat bidik</div>
      )}
      <div className="walk-pool-power-meter" aria-label={`Tenaga ${power} persen`}>
        <span className="walk-pool-power-label">Tenaga</span>
        <span className="walk-pool-power-pct">{power}%</span>
        <div className="walk-pool-power-track">
          <div className="walk-pool-power-fill" style={{ height: `${power}%` }} />
          <div className="walk-pool-power-knob" style={{ bottom: `calc(${power}% - 7px)` }} />
        </div>
        <span className="walk-pool-power-bolt" aria-hidden="true">\u26a1</span>
      </div>
      <button
        type="button"
        className="walk-pool-shoot"
        disabled={!aiming}
        aria-label="Tahan untuk isi tenaga, lepas untuk memukul"
        onPointerDown={holdStart}
        onPointerUp={holdEnd}
        onPointerCancel={holdCancel}
        onContextMenu={(e) => e.preventDefault()}
      >
        <span className="walk-pool-shoot-main">
          {ui.phase === 'rolling' ? 'Meluncur\u2026' : ui.phase === 'over' ? 'Selesai' : 'Pukul'}
        </span>
        {aiming && <span className="walk-pool-shoot-sub">tahan-lepas</span>}
      </button>
    </div>
  )
}

// Komponen utama
// ---------------------------------------------------------------------------
export default function TownWalk({ mapKey, mapName, modelUrl, character, citizenId, initialEquippedItemId, teleportTarget, onExit, onChangeMap }) {
  const inputRef = useRef(null)
  if (!inputRef.current) {
    inputRef.current = {
      joyX: 0, joyY: 0, kbX: 0, kbY: 0,
      moveX: 0, moveY: 0,
      jump: false, reset: false,
      yaw: 0, pitch: CAM_DEFAULT_PITCH, dist: CAM_DEFAULT_DIST,
    }
  }
  // Posisi karakter sendiri (ditulis WalkPlayer tiap frame, dibaca walkNet
  // buat dikirim ke pemain lain di peta yang sama).
  const selfRef = useRef({ ready: false, x: 0, y: 0, z: 0, yaw: 0, anim: 0 })
  // ---- Masuk / keluar rumah -------------------------------------------------
  // `interior` = rumah yang lagi dimasuki ({ key, number }) atau null (di luar).
  // Interior = scene terpisah + room multiplayer terpisah per rumah.
  const mapDef = MAPS.find((m) => m.key === mapKey)
  const enterable = !!mapDef?.enterableBuildings
  const interiorPlan = mapDef?.interiorPlan || null // 'pantai'/'lpm' = rumah 2 lantai (lihat maps.js)
  const [interior, setInterior] = useState(null)
  // rumah Pantai & LPM punya jendela yang melihat keluar -> langit & cahaya luar tetap dipakai (bukan ruang gelap)
  const interiorOpen = !!interior && (interiorPlan === 'pantai' || interiorPlan === 'lpm')
  const [nearHouse, setNearHouse] = useState(null) // { key, number } | null
  const [returnSpot, setReturnSpot] = useState(null) // posisi di luar pas mau masuk -> tempat muncul lagi pas keluar
  // Duduk di THE HAVEN: seatRef dibaca WalkPlayer/HavenSeatWatcher,
  // seatUi cuma popup Duduk di HUD (muncul setelah furniture diklik,
  // tidak ada popup Berdiri; berdiri lewat analog/WASD/lompat).
  const seatRef = useRef({ near: null, seated: null, toggle: false, chosen: null, popup: null, tap: null })
  const [seatUi, setSeatUi] = useState(null)
  const handleSeatUi = useCallback((ui) => {
    seatRef.current.popup = ui?.near || null
    setSeatUi((prev) => {
      const prevKey = prev?.near?.id || ''
      const nextKey = ui?.near?.id || ''
      return prevKey === nextKey ? prev : ui
    })
  }, [])
  const toggleSeat = useCallback(() => {
    hapticSelect()
    seatRef.current.chosen = seatRef.current.popup || seatRef.current.near
    seatRef.current.toggle = true
  }, [])
  // Panel layanan RP TOWN BANK (ATM/teller/CS/vault): saldo contoh lokal
  // saja, bukan uang asli dan belum terhubung buku besar server.
  const [bankNear, setBankNear] = useState(null)
  const [bankPanel, setBankPanel] = useState(null)
  const [bankBalance, setBankBalance] = useState(1250)
  const [bankMsg, setBankMsg] = useState('')
  const handleBankNear = useCallback((point) => {
    setBankNear((prev) => (prev?.id === point?.id ? prev : point))
  }, [])
  const openBankPanel = useCallback((point) => {
    if (!point) return
    hapticSelect()
    setBankMsg('')
    setBankPanel(point)
  }, [])
  function bankAction(action) {
    hapticSelect()
    if (action === 'cek') setBankMsg(`Saldo contohmu ${bankBalance.toLocaleString('id-ID')} koin kota.`)
    else if (action === 'setor') { setBankBalance((b) => b + 100); setBankMsg('Setor contoh 100 koin kota berhasil.') }
    else if (action === 'tarik') {
      if (bankBalance < 100) setBankMsg('Saldo contoh tidak cukup untuk tarik 100.')
      else { setBankBalance((b) => b - 100); setBankMsg('Tarik contoh 100 koin kota berhasil.') }
    } else if (action === 'transfer') setBankMsg('Transfer antar pemain menyusul setelah buku besar server siap.')
    else if (action === 'rekening') setBankMsg('Rekening contohmu aktif. Buku besar server menyusul.')
    else if (action === 'info') setBankMsg('Bank buka tiap hari. Jaga PIN dan jangan bagikan ke siapa pun.')
    else if (action === 'vault') setBankMsg('Vault terkunci aman. Hanya staf bank yang boleh masuk.')
  }
  // Menu buku THE HAVEN: menuRef animasi buku meja -> tangan -> meja,
  // panel minuman tampil setelah buku terbuka di tangan karakter.
  const menuRef = useRef({ anim: createMenuAnim() })
  const [menuUi, setMenuUi] = useState(null) // { table, ready }
  const [menuSelected, setMenuSelected] = useState(null)
  const [menuOrderMsg, setMenuOrderMsg] = useState('')
  const openMenu = useCallback((table) => {
    if (!table || menuRef.current.anim.phase !== 'closed') return
    hapticSelect()
    menuRef.current.hideBook?.(table.id)
    startMenuOpen(menuRef.current.anim, table)
    setMenuSelected(null)
    setMenuOrderMsg('')
    setMenuUi({ table, ready: false })
  }, [])
  const closeMenu = useCallback(() => {
    if (menuRef.current.anim.phase === 'closed') return
    hapticSelect()
    startMenuClose(menuRef.current.anim)
    setMenuUi(null)
  }, [])
  // Berdiri dari duduk saat menu terbuka menutup menu lewat sini
  // (WalkPlayer), supaya kamera FPP pulih dan tidak nyangkut.
  useEffect(() => { menuRef.current.requestClose = closeMenu }, [closeMenu])
  // Toast kecil petunjuk duduk dulu: muncul saat buku diklik sambil
  // berdiri/duduk di meja lain, hilang sendiri, bukan popup besar.
  const [menuToast, setMenuToast] = useState('')
  const menuToastTimer = useRef(null)
  const showMenuToast = useCallback((msg) => {
    if (!msg) return
    hapticSelect()
    setMenuToast(msg)
    if (menuToastTimer.current) clearTimeout(menuToastTimer.current)
    menuToastTimer.current = setTimeout(() => setMenuToast(''), 2400)
  }, [])
  const handleMenuPanelReady = useCallback(() => {
    setMenuUi((prev) => (prev ? { ...prev, ready: true } : prev))
  }, [])
  function orderDrink(drink) {
    if (!drink || !menuUi) return
    hapticSelect()
    setMenuSelected(drink)
    setMenuOrderMsg(`Pesanan contoh tercatat: ${drink.name} (${drink.price} koin kota) di ${menuUi.table.label}. Pembayaran dan bar server menyusul, saldo contohmu belum berubah.`)
  }
  // Biliard VIP lantai 2: game + blend kamera di ref (dibaca per-frame),
  // ringkasan HUD di state. Klik meja biliard masuk mode main solo.
  const billiardRef = useRef(null)
  if (!billiardRef.current) {
    billiardRef.current = { game: createBilliardGame(), active: false, blend: 0, power: 0.55, table: null, strikeUntil: 0 }
  }
  const [billiardUi, setBilliardUi] = useState(null)
  const openBilliard = useCallback((table) => {
    if (!table || billiardRef.current.active) return
    if (menuRef.current.anim.phase !== 'closed' || seatRef.current.seated) return
    hapticSelect()
    billiardRef.current.table = table
    billiardRef.current.active = true
    setSeatUi(null)
    setBilliardUi(billiardUiSnapshot(billiardRef.current.game))
  }, [])
  const closeBilliard = useCallback(() => {
    hapticSelect()
    billiardRef.current.active = false
    setBilliardUi(null)
  }, [])
  const rackBilliard = useCallback(() => {
    hapticSelect()
    resetRack(billiardRef.current.game)
    setBilliardUi(billiardUiSnapshot(billiardRef.current.game))
  }, [])
  const handleBilliardUi = useCallback((snap) => {
    setBilliardUi((prev) => (prev ? snap : prev))
  }, [])
  const [interiorInfo, setInteriorInfo] = useState({ room: null, emoji: null, atDoor: false, door: null })
  // status pintu kamar yang lagi dibuka (id pintu -> true); direset tiap masuk rumah
  const doorsRef = useRef({})
  // Pintu depan rumah di luar (rumah panggung laut): status buka (sinkron antar pemain) & kunci
  // (dari database). Dibaca per-frame oleh DoorSystem, jadi disimpan di ref. Lihat lib/houseDoors.js.
  const doorRt = useRef({ open: new Map(), lock: new Map(), lockLoaded: false })
  const [nearDoor, setNearDoor] = useState(null) // info pintu terdekat (dari DoorSystem) | null
  const [doorBusy, setDoorBusy] = useState(false)
  const [doorMsg, setDoorMsg] = useState('')
  const hasOuterDoors = interiorPlan === 'pantai' // rumah panggung laut cuma ada di Kawasan Pantai
  const netKey = interior ? `${mapKey}-h${interior.number}` : mapKey
  const net = useWalkNet({ mapKey: netKey, characterId: character?.id, selfRef, doorRt })
  const sky = useMemo(getSky, [])
  const isLandscape = useLandscapeLock()
  const [ready, setReady] = useState(false)
  const [showHint, setShowHint] = useState(true)
  // Selalu dikasih tau di awal buat muter HP -- soalnya walau paksa-landscape
  // di kode ini BERHASIL, `isLandscape` bisa aja kebaca true padahal HP-nya
  // masih dipegang tegak (browser cuma ngerender kontennya "miring"), jadi
  // gak bisa cuma ngandelin `!isLandscape` doang buat mutusin nampilin hint.
  const [showRotateHint, setShowRotateHint] = useState(true)
  // Popup daftar peta -- gantiin tab map-switcher yang dulu nongkrong di
  // topbar, sekarang dipanggil dari tombol bulat kecil di kiri bawah.
  // Panel aksi di kiri bawah (tas / peta / HP) -- cuma satu yang boleh
  // kebuka sekaligus: 'inv' | 'map' | 'hp' | null. Popup-nya semua
  // bergulir ke kanan dari tombolnya masing-masing.
  const [activePanel, setActivePanel] = useState(null)
  const showMapPicker = activePanel === 'map'
  const togglePanel = (name) => setActivePanel((cur) => (cur === name ? null : name))
  const closePanel = () => setActivePanel(null)
  // Daftar HP yang BENERAN dimiliki warga ini (tabel citizen_items lewat
  // Supabase, migration-009-items.sql) -- bukan lagi "pilih bebas dari 54
  // varian yang ada di kode". `equippedCitizenItemId` nyimpen id BARIS
  // citizen_items yang lagi dipasang (bukan id varian), biar sinkron sama
  // kolom citizens.equipped_item_id di database. `equippedPhone` di bawah
  // tetap id VARIAN (diturunkan dari ownedItems) -- dipertahankan sebagai
  // nama variabel yang sama persis karena WalkPlayer/WalkScene di bawah
  // masih dapetin HP lewat getAnyPhoneVariant(id varian), gak perlu diubah.
  const [ownedItems, setOwnedItems] = useState([])
  const [equippedCitizenItemId, setEquippedCitizenItemId] = useState(initialEquippedItemId ?? null)
  const [phoneFoldT, setPhoneFoldT] = useState(1)
  // Layar HP (UI per brand) lagi terbuka atau nggak -- lihat components/phone/.
  const [phoneScreenOpen, setPhoneScreenOpen] = useState(false)
  // Kamera RP (foto dunia RP): layar HP ditutup, HUD tipis nongol di atas peta.
  // phoneStartApp = app yang langsung dibuka saat layar HP dibuka lagi (balik ke kamera Real).
  const [rpCam, setRpCam] = useState(false)
  // Kamera RP: 'back' = kamera belakang HP, 'front' = kamera depan (selfie).
  const [rpFacing, setRpFacing] = useState('back')
  const rpPrevPitch = useRef(null)
  const [phoneStartApp, setPhoneStartApp] = useState(null)
  // ---- Chat global room ---------------------------------------------------
  // Auto-buka CUMA SEKALI per sesi: pas ada chat masuk dari orang lain (atau
  // pas user buka sendiri duluan). Begitu sudah kejadian sekali, kalau user
  // nutup kotak chat gak akan dibuka paksa lagi -- cuma bisa lewat tombol.
  // Statusnya disimpan di sessionStorage biar tetap berlaku walau keluar-masuk
  // mode Jelajahi selama sesi yang sama.
  const CHAT_AUTO_KEY = 'rpt_chat_auto_done'
  const [chatOpen, setChatOpen] = useState(false)
  const [chatUnread, setChatUnread] = useState(0)
  const [chatMentionUnread, setChatMentionUnread] = useState(false)
  const chatAutoDoneRef = useRef(
    (() => {
      try {
        return sessionStorage.getItem(CHAT_AUTO_KEY) === '1'
      } catch {
        return false
      }
    })(),
  )
  const chatSeenRef = useRef(0) // jumlah pesan yang sudah diproses
  const chatOpenRef = useRef(false)
  chatOpenRef.current = chatOpen

  function markChatAutoDone() {
    chatAutoDoneRef.current = true
    try {
      sessionStorage.setItem(CHAT_AUTO_KEY, '1')
    } catch {
      // gak masalah
    }
  }

  function openChat() {
    markChatAutoDone() // user buka sendiri = pemicu "sekali" juga dianggap terpakai
    setChatOpen(true)
    setChatUnread(0)
    setChatMentionUnread(false)
  }

  function closeChat() {
    markChatAutoDone()
    setChatOpen(false)
  }

  const { messages: chatMessages, selfId: chatSelfId } = net
  useEffect(() => {
    if (chatMessages.length === 0) {
      chatSeenRef.current = 0
      return
    }
    const fresh = chatMessages.slice(chatSeenRef.current)
    chatSeenRef.current = chatMessages.length
    const fromOthers = fresh.filter((m) => m.i !== chatSelfId)
    if (fromOthers.length === 0) return
    if (chatOpenRef.current) return
    if (!chatAutoDoneRef.current) {
      markChatAutoDone()
      setChatOpen(true)
      setChatUnread(0)
      setChatMentionUnread(false)
      return
    }
    setChatUnread((n) => n + fromOthers.length)
    if (chatSelfId && fromOthers.some((m) => (m.mt || []).includes(chatSelfId))) setChatMentionUnread(true)
  }, [chatMessages, chatSelfId])

  const equippedPhone = ownedItems.find((it) => it.id === equippedCitizenItemId)?.item_type_id ?? null

  // Ambil kepemilikan HP sekali pas TownWalk dimount (atau citizenId-nya
  // ganti -- harusnya gak pernah ganti dalam 1 sesi, tapi dijaga aja).
  useEffect(() => {
    if (!citizenId) return
    let cancelled = false
    getMyItems(citizenId)
      .then((rows) => { if (!cancelled) setOwnedItems(rows) })
      .catch((err) => console.error('[RP Town] gagal ambil daftar HP:', err))
    return () => { cancelled = true }
  }, [citizenId])

  // Equip/unequip: update tampilan DULUAN (optimistic) biar HP langsung
  // nempel di tangan tanpa nunggu round-trip ke server, baru panggil
  // Supabase di belakang layar. Kalau request-nya gagal, balikin lagi ke
  // keadaan semula + kasih tau di console (gak ada toast system di app
  // ini sekarang, jadi baru sebatas log -- cukup buat ketauan pas development).
  function handleEquip(citizenItemId) {
    const prev = equippedCitizenItemId
    setEquippedCitizenItemId(citizenItemId)
    if (!citizenId) return
    equipItem(citizenId, citizenItemId).catch((err) => {
      console.error('[RP Town] gagal pasang HP:', err)
      setEquippedCitizenItemId(prev)
    })
  }

  function handleUnequip() {
    const prev = equippedCitizenItemId
    setPhoneScreenOpen(false)
    setEquippedCitizenItemId(null)
    if (!citizenId) return
    unequipItem(citizenId).catch((err) => {
      console.error('[RP Town] gagal lepas HP:', err)
      setEquippedCitizenItemId(prev)
    })
  }

  // Tombol manual "Buka Box HP" di PhoneInventory (cuma muncul kalau
  // ownedItems masih kosong) -- jaring pengaman buat warga yang
  // character_id-nya udah keisi DARI SEBELUM fitur box ini ada, jadi
  // gak pernah lewat CharacterSelect lagi (satu-satunya tempat box ini
  // otomatis kepanggil di App.jsx). Server (claim_starter_box) tetap
  // yang nolak kalau ternyata udah pernah diklaim -- pesan errornya
  // ditangkep & ditampilin apa adanya, gak ditebak-tebak di sini.
  const [boxClaiming, setBoxClaiming] = useState(false)
  const [boxClaimError, setBoxClaimError] = useState(null)
  // Hasil klaim (row item_types) -- dilempar ke GatchaReveal (dirender
  // di bawah) buat di-animasiin, sama persis polanya kayak di App.jsx.
  const [gatchaResult, setGatchaResult] = useState(null)

  function handleClaimStarterBox() {
    if (!citizenId || boxClaiming) return
    setBoxClaiming(true)
    setBoxClaimError(null)
    claimStarterBox(citizenId)
      .then((result) => {
        setGatchaResult(result)
        return getMyItems(citizenId)
      })
      .then((rows) => setOwnedItems(rows))
      .catch((err) => {
        console.error('[RP Town] gagal buka box awal:', err)
        setBoxClaimError(err.message || 'Gagal buka box, coba lagi.')
      })
      .finally(() => setBoxClaiming(false))
  }
  const handleReady = useCallback(() => setReady(true), [])

  // Status kunci pintu (pemilik & terkunci/tidak) diambil dari database tiap 8 detik selama
  // di luar rumah. Gagal baca -> pakai data sebelumnya (kalau belum pernah berhasil: pintu tetap terkunci).
  useEffect(() => {
    if (!hasOuterDoors || interior) return undefined
    let stop = false
    async function pull() {
      const res = await fetchHouseDoorStates(mapKey)
      if (stop || !res) return
      const lock = new Map()
      for (const [plot, row] of res.rows) {
        lock.set(plot, {
          locked: row.locked,
          owned: !!row.owner,
          mine: !!citizenId && row.owner === citizenId,
          supported: res.supported,
        })
      }
      doorRt.current.lock = lock
      doorRt.current.lockLoaded = true
    }
    pull()
    const timer = setInterval(pull, 8000)
    return () => {
      stop = true
      clearInterval(timer)
    }
  }, [hasOuterDoors, interior, mapKey, citizenId])

  // pesan singkat di pop up pintu (mis. gagal mengunci), hilang sendiri
  useEffect(() => {
    if (!doorMsg) return undefined
    const t = setTimeout(() => setDoorMsg(''), 3500)
    return () => clearTimeout(t)
  }, [doorMsg])

  // Buka / tutup pintu depan (kalau tidak terkunci). Status disebar ke pemain lain.
  function toggleOuterDoor() {
    const d = nearDoor
    if (!d || d.locked) return
    const next = !doorRt.current.open.get(d.num)
    doorRt.current.open.set(d.num, next)
    net.sendDoor(d.num, next)
    hapticSelect()
    setNearDoor((cur) => (cur && cur.num === d.num ? { ...cur, open: next } : cur))
  }

  // Pemilik mengunci / membuka kunci. Mengunci juga menutup pintu.
  async function lockOuterDoor(locked) {
    const d = nearDoor
    if (!d || !d.mine || doorBusy) return
    setDoorBusy(true)
    const res = await setHouseDoorLocked({ mapKey, plot: d.num, locked })
    setDoorBusy(false)
    if (!res.ok) {
      setDoorMsg(doorErrorText(res.reason))
      return
    }
    hapticSelect()
    const rt = doorRt.current
    rt.lock.set(d.num, { ...(rt.lock.get(d.num) || { owned: true, mine: true, supported: true }), locked })
    if (locked) {
      rt.open.set(d.num, false)
      net.sendDoor(d.num, false)
    }
  }

  function enterHouse(house) {
    if (!house || interior) return
    setNearDoor(null)
    const me = selfRef.current
    hapticSelect()
    setReturnSpot({ x: me.x, y: me.y, z: me.z, yaw: me.yaw })
    selfRef.current.ready = false // jangan kirim posisi luar ke room rumah
    setNearHouse(null)
    doorsRef.current = {} // semua pintu kamar tertutup lagi
    setInteriorInfo({ room: null, emoji: null, atDoor: false, door: null })
    setInterior({ key: house.key, number: house.number })
  }

  function exitHouse() {
    if (!interior) return
    hapticSelect()
    selfRef.current.ready = false
    setInteriorInfo({ room: null, emoji: null, atDoor: false, door: null })
    setInterior(null)
  }

  function toggleDoor() {
    const d = interiorInfo.door
    if (!d || d.blocked) return
    const next = !doorsRef.current[d.id]
    doorsRef.current[d.id] = next
    hapticSelect()
    setInteriorInfo((cur) => (cur.door ? { ...cur, door: { ...cur.door, open: next } } : cur))
  }

  // Tombol E (desktop) = aksi pop up yang lagi tampil (masuk / keluar rumah, buka / tutup pintu kamar).
  const doorActionRef = useRef(null)
  doorActionRef.current = interior
    ? interiorInfo.atDoor
      ? exitHouse
      : interiorInfo.door
        ? toggleDoor
        : null
    : menuUi
      ? closeMenu
      : bankPanel
        ? () => setBankPanel(null)
        : seatUi
          ? toggleSeat
          : bankNear
            ? () => openBankPanel(bankNear)
            : nearDoor
        ? nearDoor.locked
          ? null
          : toggleOuterDoor
        : nearHouse
          ? () => enterHouse(nearHouse)
          : null
  useEffect(() => {
    function onKey(e) {
      if ((e.code !== 'KeyE' && e.code !== 'KeyF') || e.repeat) return
      const t = e.target
      if (t && (t.tagName === 'INPUT' || t.tagName === 'TEXTAREA' || t.isContentEditable)) return
      if (doorActionRef.current) {
        doorActionRef.current()
      } else if (seatRef.current.near && !seatRef.current.seated) {
        // jalan pintas keyboard: duduk di titik terdekat tanpa popup
        toggleSeat()
      }
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [])

  function openRpCamera() {
    setPhoneScreenOpen(false)
    setRpCam(true)
  }
  // Nyalain / matiin kamera HP RP di dunia 3D (dibaca WalkPlayer lewat inputRef).
  // Pas masuk: simpan sudut kamera orbit & set sudut awal; pas keluar: balikin.
  useEffect(() => {
    const inp = inputRef.current
    if (rpCam) {
      if (rpPrevPitch.current === null) rpPrevPitch.current = inp.pitch
      inp.rpFacing = rpFacing
      inp.pitch = rpFacing === 'front' ? 0.12 : 0
    } else if (rpPrevPitch.current !== null) {
      inp.rpFacing = null
      inp.pitch = rpPrevPitch.current
      rpPrevPitch.current = null
    }
  }, [rpCam, rpFacing])
  function closeRpCamera({ backToPhone }) {
    setRpCam(false)
    if (backToPhone) {
      setPhoneStartApp('camera')
      setPhoneScreenOpen(true)
    }
  }

  // Ganti peta = Canvas remount (key) -> tampilkan loading lagi.
  useEffect(() => {
    setReady(false)
    setInterior(null)
    setNearHouse(null)
    setReturnSpot(null)
    setShowHint(true)
    const t = setTimeout(() => setShowHint(false), 6000)
    return () => clearTimeout(t)
  }, [mapKey])

  // Hint muter HP cuma perlu ditampilin sekali di awal masuk mode Jelajahi
  // (bukan tiap ganti peta) -- makanya efek terpisah dengan deps kosong.
  useEffect(() => {
    const t = setTimeout(() => setShowRotateHint(false), 5000)
    return () => clearTimeout(t)
  }, [])

  // Geser vertikal di Telegram bisa nutup/minimize mini app -- matikan selama
  // mode jalan, karena geser ke bawah dipakai buat mutar kamera.
  useEffect(() => {
    lockTelegramSwipe()
    return unlockTelegramSwipe
  }, [])

  // Lencana status multiplayer di bawah pemilih peta. Kosong (gak tampil)
  // kalau multiplayer gak tersedia -- mode Jelajahi tetap jalan solo.
  const netBadge =
    net.status === 'online'
      ? `👥 ${net.peerIds.length + 1} di ${interior ? 'rumah' : 'peta'} ini`
      : net.status === 'connecting'
        ? 'Menyambung…'
        : net.status === 'offline'
          ? 'Terputus, menyambung ulang…'
          : net.status === 'replaced'
            ? 'Akun ini dibuka di perangkat lain'
            : net.status === 'full'
              ? 'Peta lagi penuh (mode solo)'
              : null

  return (
    <div className={`walk-root${rpCam ? ' is-rpcam' : ''}`}>
      <Canvas
        key={mapKey}
        dpr={interiorOpen ? [1, 1.25] : [1, 1.5]}
        camera={{ fov: 55, near: 0.3, far: 4000 }}
        gl={{ antialias: true, powerPreference: 'high-performance' }}
      >
        <color attach="background" args={[interior && !interiorOpen ? '#14161f' : sky.color]} />
        {/* di dalam rumah (bukan Rumah Pantai/LPM) lampu luar diredupkan; lampu ruangan ada di
            HouseInterior. Rumah Pantai/LPM (interiorOpen): peta asli terlihat di balik jendela,
            jadi cahaya scene = cahaya mode luar (+ sedikit ambient buat karakter); matahari
            dipasang oleh PantaiMapBackdrop/LpmMapBackdrop supaya ikut arah petanya. Interior sendiri tidak
            memakai lampu scene. */}
        <ambientLight intensity={interior && !interiorOpen ? 0.25 : sky.ambient + (interiorOpen ? PANTAI_CHAR_BOOST : 0)} />
        <hemisphereLight args={[sky.hemi[0], sky.hemi[1], interior && !interiorOpen ? 0.2 : 0.55]} />
        {!interiorOpen && <directionalLight position={[80, 140, 60]} intensity={interior ? 0.2 : sky.sun} />}
        <Suspense fallback={null}>
          {interior && interiorPlan === 'pantai' ? (
            <InteriorScenePantai
              key={`in-${interior.key}`}
              modelUrl={modelUrl}
              houseNumber={interior.number}
              sky={sky}
              character={character}
              inputRef={inputRef}
              selfRef={selfRef}
              net={net}
              onReady={handleReady}
              equippedPhone={equippedPhone}
              phoneFoldT={phoneFoldT}
              onInfo={setInteriorInfo}
              doorsRef={doorsRef}
            />
          ) : interior && interiorPlan === 'lpm' ? (
            <InteriorSceneLpm
              key={`in-${interior.key}`}
              modelUrl={modelUrl}
              houseNumber={interior.number}
              sky={sky}
              character={character}
              inputRef={inputRef}
              selfRef={selfRef}
              net={net}
              onReady={handleReady}
              equippedPhone={equippedPhone}
              phoneFoldT={phoneFoldT}
              onInfo={setInteriorInfo}
              doorsRef={doorsRef}
            />
          ) : interior ? (
            <InteriorScene
              key={`in-${interior.key}`}
              character={character}
              inputRef={inputRef}
              selfRef={selfRef}
              net={net}
              onReady={handleReady}
              equippedPhone={equippedPhone}
              phoneFoldT={phoneFoldT}
              onInfo={setInteriorInfo}
              doorsRef={doorsRef}
            />
          ) : (
            <WalkScene
              key="outdoor"
              modelUrl={modelUrl}
              character={character}
              inputRef={inputRef}
              selfRef={selfRef}
              net={net}
              sky={sky}
              onReady={handleReady}
              equippedPhone={equippedPhone}
              phoneFoldT={phoneFoldT}
              enterable={enterable}
              enterableNumbers={mapDef?.enterableNumbers}
              onNearHouse={setNearHouse}
              spawnOverride={returnSpot}
              teleportTarget={mapKey === 'lpm' ? teleportTarget : null}
              doorRt={doorRt}
              onNearDoor={setNearDoor}
              seatRef={mapKey === 'lpm' ? seatRef.current : null}
              onSeatUi={handleSeatUi}
              onBankInteract={openBankPanel}
              onBankNear={handleBankNear}
              menuRef={mapKey === 'lpm' ? menuRef.current : null}
              onMenuOpen={openMenu}
              onMenuBlocked={showMenuToast}
              onMenuPanelReady={handleMenuPanelReady}
              onMenuClosed={() => {}}
              billiardRef={mapKey === 'lpm' ? billiardRef.current : null}
              onBilliardOpen={openBilliard}
              onBilliardUi={handleBilliardUi}
            />
          )}
        </Suspense>
        <RpCaptureBridge />
      </Canvas>

      <WalkControls
        inputRef={inputRef}
        minPitch={rpCam ? RP_MIN_PITCH : interior ? INTERIOR_CAM.minPitch : CAM_MIN_PITCH}
        maxPitch={rpCam ? RP_MAX_PITCH : interior ? INTERIOR_CAM.maxPitch : CAM_MAX_PITCH}
        onTap={!interior && !rpCam && !billiardUi ? (ndcX, ndcY) => seatRef.current.tap?.(ndcX, ndcY) : null}
      />

      {/* transisi masuk/keluar rumah: layar hitam yang memudar */}
      <div key={interior ? `in-${interior.key}` : 'out'} className="walk-fade" />

      {/* Popup duduk THE HAVEN: hanya muncul setelah furniture diklik,
          tidak ada popup Berdiri (berdiri lewat analog/WASD/lompat). */}
      {!interior && seatUi?.near && ready && !rpCam && (
        <div className="walk-enter-popup walk-seat-popup" role="dialog" aria-label={seatUi.near.label}>
          <div className="walk-enter-title">🪑 {seatUi.near.label}</div>
          <div className="walk-enter-sub">Tekan tombol ini atau E/F buat duduk</div>
          <button type="button" className="walk-enter-btn" onClick={toggleSeat}>
            Duduk
          </button>
        </div>
      )}

      {/* Prompt interaksi Bank saat dekat ATM/teller/CS/vault */}
      {!interior && bankNear && !bankPanel && !seatUi && ready && !rpCam && (
        <div className="walk-enter-popup" role="dialog" aria-label={bankNear.label}>
          <div className="walk-enter-title">🏦 {bankNear.label}</div>
          <div className="walk-enter-sub">Klik layanannya atau tekan tombol ini / E</div>
          <button type="button" className="walk-enter-btn" onClick={() => openBankPanel(bankNear)}>
            Buka layanan
          </button>
        </div>
      )}

      {/* Panel layanan Bank yang berfungsi (saldo contoh lokal) */}
      {!interior && bankPanel && ready && !rpCam && (
        <div className="walk-enter-popup walk-bank-panel" role="dialog" aria-label={bankPanel.label}>
          <div className="walk-enter-title">🏦 {bankPanel.label}</div>
          <div className="walk-enter-sub">
            Saldo contoh: {bankBalance.toLocaleString('id-ID')} koin kota
          </div>
          {bankMsg && <div className="walk-bank-msg">{bankMsg}</div>}
          <div className="walk-bank-actions">
            {bankPanel.kind === 'vault' ? (
              <button type="button" className="walk-enter-btn" onClick={() => bankAction('vault')}>
                Periksa vault
              </button>
            ) : bankPanel.kind === 'cs' ? (
              <>
                <button type="button" className="walk-enter-btn" onClick={() => bankAction('rekening')}>Rekening saya</button>
                <button type="button" className="walk-enter-btn walk-enter-btn-alt" onClick={() => bankAction('info')}>Info layanan</button>
              </>
            ) : (
              <>
                <button type="button" className="walk-enter-btn" onClick={() => bankAction('cek')}>Cek saldo</button>
                <button type="button" className="walk-enter-btn walk-enter-btn-alt" onClick={() => bankAction('setor')}>Setor 100</button>
                <button type="button" className="walk-enter-btn walk-enter-btn-alt" onClick={() => bankAction('tarik')}>Tarik 100</button>
                {bankPanel.kind === 'teller' && (
                  <button type="button" className="walk-enter-btn walk-enter-btn-alt" onClick={() => bankAction('transfer')}>Transfer</button>
                )}
              </>
            )}
            <button type="button" className="walk-enter-btn walk-enter-btn-alt" onClick={() => setBankPanel(null)}>
              Tutup
            </button>
          </div>
        </div>
      )}

      {/* Menu buku THE HAVEN: harus duduk di meja itu dulu baru buku
          bisa diklik (user 24 Des 21:16), tanpa popup proximity.
          Klik buku sambil berdiri/meja lain = toast kecil ini saja. */}
      {!interior && menuToast && ready && !rpCam && (
        <div className="walk-menu-toast" role="status">{menuToast}</div>
      )}

      {/* Buku menu orang pertama: tampil setelah buku 3D terbuka di
          tangan, lembaran bisa digeser (referensi user 24 Des 2026). */}
      {!interior && menuUi?.ready && ready && !rpCam && (
        <HavenMenuBook
          tableLabel={menuUi.table.label}
          orderMsg={menuOrderMsg}
          selectedId={menuSelected?.id}
          onOrder={orderDrink}
          onClose={closeMenu}
        character={character} />
      )}

      {/* HUD biliard VIP: drag bidik + tenaga + Pukul/Rack/Keluar */}
      {!interior && billiardUi && ready && !rpCam && (
        <HavenBilliardHud
          ui={billiardUi}
          billiardRef={billiardRef.current}
          onClose={closeBilliard}
          onRack={rackBilliard}
        />
      )}

      {/* Pop up masuk rumah: muncul pas karakter berdiri dekat dinding rumah */}
      {!interior && nearHouse && !nearDoor && !seatUi && ready && (
        <div className="walk-enter-popup" role="dialog" aria-label={`Rumah nomor ${nearHouse.number}`}>
          <div className="walk-enter-title">🏠 Rumah No. {nearHouse.number}</div>
          <div className="walk-enter-sub">{interiorPlan === 'lpm' ? '3 kamar tidur · 3 kamar mandi · dapur · ruang tamu' : '3 kamar tidur · 1 kamar mandi · dapur · ruang tamu'}</div>
          <button type="button" className="walk-enter-btn" onClick={() => enterHouse(nearHouse)}>
            Masuki rumah
          </button>
        </div>
      )}

      {/* Pop up pintu depan rumah panggung laut: buka / tutup, dan kunci khusus pemilik */}
      {!interior && nearDoor && ready && (
        <div className="walk-enter-popup" role="dialog" aria-label={`Pintu rumah nomor ${nearDoor.num}`}>
          <div className="walk-enter-title">🚪 Rumah No. {nearDoor.num}</div>
          <div className="walk-enter-sub">
            {doorMsg ||
              (nearDoor.loading
                ? 'Memeriksa kunci…'
                : nearDoor.locked
                  ? nearDoor.mine
                    ? '🔒 Terkunci · cuma kamu yang bisa membuka'
                    : '🔒 Pintu terkunci oleh pemilik'
                  : nearDoor.owned
                    ? nearDoor.mine
                      ? '🔓 Tidak terkunci · kuncilah saat pergi'
                      : 'Pintu tidak terkunci'
                    : 'Rumah belum berpenghuni')}
          </div>
          {!nearDoor.locked && (
            <button type="button" className="walk-enter-btn" onClick={toggleOuterDoor}>
              {nearDoor.open ? 'Tutup pintu' : 'Buka pintu'}
            </button>
          )}
          {nearDoor.mine && !nearDoor.loading && (
            <button
              type="button"
              className={nearDoor.locked ? 'walk-enter-btn' : 'walk-enter-btn walk-enter-btn-alt'}
              onClick={() => lockOuterDoor(!nearDoor.locked)}
              disabled={doorBusy}
            >
              {doorBusy ? 'Sebentar…' : nearDoor.locked ? '🔓 Buka kunci' : '🔒 Kunci pintu'}
            </button>
          )}
        </div>
      )}

      {/* di dalam rumah: nama ruangan + pop up keluar kalau dekat pintu depan */}
      {interior && (
        <>
          <div className="walk-room-badge">
            {interiorInfo.room ? `${interiorInfo.emoji} ${interiorInfo.room}` : `🏠 Rumah No. ${interior.number}`}
          </div>
          {!interiorInfo.atDoor && interiorInfo.door && (
            <div className="walk-enter-popup" role="dialog" aria-label={interiorInfo.door.name}>
              <div className="walk-enter-title">🚪 {interiorInfo.door.name}</div>
              <button type="button" className="walk-enter-btn" onClick={toggleDoor} disabled={interiorInfo.door.blocked}>
                {interiorInfo.door.blocked ? 'Menghalangi pintu' : interiorInfo.door.open ? 'Tutup pintu' : 'Buka pintu'}
              </button>
            </div>
          )}
          {interiorInfo.atDoor && (
            <div className="walk-enter-popup" role="dialog" aria-label="Keluar rumah">
              <div className="walk-enter-title">🚪 Pintu depan</div>
              <button type="button" className="walk-enter-btn" onClick={exitHouse}>
                Keluar rumah
              </button>
            </div>
          )}
        </>
      )}

      {(showRotateHint || !isLandscape) && (
        <div className="walk-rotate-hint">
          <span className="walk-rotate-hint-icon">🔄</span>
          Muter HP kamu ke mode landscape biar jalan-jalannya lebih nyaman
        </div>
      )}

      <div className="walk-topbar">
        <button type="button" className="walk-pill-btn" onClick={onExit}>
          ← Keluar
        </button>
        {netBadge && (
          <div className="walk-pill-btn" style={{ cursor: 'default', pointerEvents: 'none', fontSize: 11, padding: '6px 12px' }}>
            {netBadge}
          </div>
        )}
      </div>

      <div className="walk-side">
        <button
          type="button"
          className="walk-round-btn"
          aria-label="Balik ke titik awal"
          onClick={() => {
            hapticSelect()
            inputRef.current.reset = true
          }}
        >
          ↺
        </button>
      </div>

      {/* Chat global room -- tombol bulat merah di atas tas + kotak chat
          (swipe kanan = reply, @ = mention). Bubble di atas kepala karakter
          digambar di dalam Canvas (ChatBubble3D). */}
      <ChatPanel
        open={chatOpen}
        onToggle={() => (chatOpen ? closeChat() : openChat())}
        onClose={closeChat}
        messages={net.messages}
        selfId={net.selfId}
        peersRef={net.peersRef}
        online={net.status === 'online'}
        unread={chatUnread}
        mentionUnread={chatMentionUnread}
        onSend={net.sendChat}
      />

      {/* Tombol tas (inventory) -- persis di atas tombol pilih peta. Pilih
          salah satu HP yang BENERAN dimiliki warga (ownedItems di atas)
          buat langsung dipasang ke tangan karakter yang jalan di peta
          (lihat equippedPhone di atas + WalkPlayer). */}
      <PhoneInventory
        open={activePanel === 'inv'}
        onToggle={() => togglePanel('inv')}
        onClose={closePanel}
        items={ownedItems}
        equippedId={equippedCitizenItemId}
        onEquip={handleEquip}
        onUnequip={handleUnequip}
        onClaimStarterBox={handleClaimStarterBox}
        claimingStarterBox={boxClaiming}
        claimStarterBoxError={boxClaimError}
      />

      {/* Tombol HP -- persis di bawah tombol peta, ukuran sama. Dipisah dari
          tas karena paling sering dibuka: buka layar HP, buka/tutup HP lipat. */}
      <PhoneButton
        open={activePanel === 'hp'}
        onToggle={() => togglePanel('hp')}
        onClose={closePanel}
        variant={equippedPhone ? getAnyPhoneVariant(equippedPhone) : null}
        foldT={phoneFoldT}
        onOpenScreen={() => { setPhoneStartApp(null); setPhoneScreenOpen(true) }}
        onSetFold={setPhoneFoldT}
      />

      {/* Layar HP: popup penuh di Telegram HP, panel melayang di kanan untuk PC. */}
      {phoneScreenOpen && equippedPhone && (
        <PhoneOverlay
          variant={getAnyPhoneVariant(equippedPhone)}
          citizenId={citizenId}
          initialApp={phoneStartApp}
          onOpenRpCamera={openRpCamera}
          onClose={() => setPhoneScreenOpen(false)}
        />
      )}

      {rpCam && (
        <RpCameraHud
          facing={rpFacing}
          onFlip={() => setRpFacing((f) => (f === 'back' ? 'front' : 'back'))}
          onSwitchReal={() => closeRpCamera({ backToPhone: true })}
          onClose={() => closeRpCamera({ backToPhone: false })}
        />
      )}

      {/* Overlay animasi box -- posisinya fixed/inset:0 (lihat CSS),
          jadi aman ditaruh di mana aja di tree ini, nutupin semua UI
          Jelajahi pas lagi tampil. */}
      <GatchaReveal itemType={gatchaResult} onClose={() => setGatchaResult(null)} />

      {/* Tombol pilih peta -- bulat kecil merah, kiri bawah. Tap buka popup
          yang ngegulir ke kanan nampilin daftar peta (gantiin tab lama di
          topbar). Ada backdrop transparan biar tap di luar popup nutup. */}
      <div className="walk-map-picker">
        {showMapPicker && (
          <div className="walk-map-backdrop" onClick={closePanel} />
        )}
        <button
          type="button"
          className="walk-map-btn"
          aria-label="Pilih peta"
          aria-expanded={showMapPicker}
          onClick={() => {
            hapticSelect()
            togglePanel('map')
          }}
        >
          <img src="/icons/map-pin.png" alt="" className="walk-map-btn-icon" />
        </button>
        {showMapPicker && (
          <div className="walk-map-popup">
            {MAPS.map((m) => (
              <button
                key={m.key}
                type="button"
                className={`walk-map-popup-item${m.key === mapKey ? ' is-active' : ''}`}
                onClick={() => {
                  if (m.key !== mapKey) {
                    hapticSelect()
                    onChangeMap(m.key)
                  }
                  closePanel()
                }}
              >
                {m.name}
              </button>
            ))}
          </div>
        )}
      </div>

      {showHint && ready && (
        <p className="walk-hint">Geser kiri = jalan · Geser kanan = putar kamera · Tombol lompat di kanan bawah</p>
      )}

      {!ready && (
        <div className="walk-loading">
          <p>Menyiapkan {mapName || 'peta'}…</p>
        </div>
      )}
    </div>
  )
}
