// Camera collision buat kamera orbit third-person mode Jelajahi.
//
// Bug yang diperbaiki (laporan user 22 Des 2026): saat karakter masuk bar
// THE HAVEN dan berada di lantai 1, kamera menembus ke lantai 2. Dua sebab:
//   1. Kamera diangkat ke "tanah di bawah kamera" memakai groundY(camY + 3),
//      yang di dalam bar mengembalikan slab lantai 2 (8,19 m) sebagai tanah,
//      jadi kamera lantai 1 (5,4-7,4 m) terangkat ke 8,64 m, di atas slab.
//   2. Cast penghalang lama cuma 2D (castWalls2D, dinding vertikal), jadi
//      pitch tinggi kamera naik menembus slab lantai/plafon tanpa terdeteksi.
//
// Perbaikannya di sini, murni JS supaya bisa dites di Node:
//   - jarak kamera dibatasi cast dinding 2D lama DAN cast segmen 3D
//     (world.castSegment3D: segitiga bangunan + lantai pijak), ditarik
//     mendekat dengan margin sebelum menyentuh penghalang;
//   - pengangkatan anti-tenggelam hanya memakai terrainY (tanah asli,
//     tanpa lantai pijak bertingkat), dan dibatalkan kalau pengangkatan itu
//     sendiri akan menembus geometri;
//   - mendekat karena penghalang itu langsung, menjauh lagi halus
//     (eksponensial) supaya kamera tidak meloncat saat halangan hilang.
//
// Dunia interior rumah tidak punya castSegment3D/terrainY: solver jatuh
// kembali ke perilaku lama (castWalls2D + groundY + clamp plafon camPreset
// di TownWalk), jadi interior rumah tidak berubah perilakunya.

const CAM_MARGIN = 0.35 // jarak aman kamera dari penghalang (meter)
const CAM_MIN_DIST = 0.3 // kamera tidak lebih dekat dari ini ke target

export function solveOrbitCamera({ tx, ty, tz, yaw, pitch, dist, curDist, delta, world }) {
  const cp = Math.cos(pitch)
  const dirX = Math.sin(yaw) * cp
  const dirY = Math.sin(pitch)
  const dirZ = Math.cos(yaw) * cp

  // cast dinding 2D lama (dinding vertikal di rentang tinggi segmen kamera)
  const yLow = Math.min(ty, ty + dirY * dist) - 0.2
  const yHigh = Math.max(ty, ty + dirY * dist) + 0.2
  const hit2D = world.castWalls2D(tx, tz, tx + dirX * dist, tz + dirZ * dist, yLow, yHigh)
  const hLen = Math.max(0.5, dist * cp)
  // Penghalang lebih dekat dari jarak minimum (mis. bangku booth mepet
  // dinding): berhenti sebelum penghalang, jangan menembusnya demi
  // jarak minimum.
  const wanted2D =
    hit2D >= 1
      ? dist
      : Math.min(dist * Math.max(CAM_MIN_DIST / dist, hit2D - CAM_MARGIN / hLen), hit2D * dist * 0.9)

  // cast segmen 3D (dinding + slab lantai/plafon + collider furnitur)
  const hit3D = world.castSegment3D
    ? world.castSegment3D(tx, ty, tz, tx + dirX * dist, ty + dirY * dist, tz + dirZ * dist)
    : 1
  // Penghalang yang sangat dekat (sudut ruangan sempit): margin penuh tidak
  // muat, jadi kamera berhenti di 85% jarak ke penghalang daripada
  // menembusnya demi jarak minimum.
  const hitDist3D = hit3D * dist
  const wanted3D =
    hit3D >= 1
      ? dist
      : hitDist3D - CAM_MARGIN >= CAM_MIN_DIST
        ? hitDist3D - CAM_MARGIN
        : hitDist3D * 0.85

  const wantedDist = Math.min(dist, wanted2D, wanted3D)
  let nextDist = curDist === undefined || curDist === null ? wantedDist : curDist
  nextDist =
    wantedDist < nextDist
      ? wantedDist
      : nextDist + (wantedDist - nextDist) * (1 - Math.exp(-3 * delta))
  nextDist = Math.min(nextDist, dist)

  let camX = tx + dirX * nextDist
  let camY = ty + dirY * nextDist
  const camZ = tz + dirZ * nextDist

  // Jangan tenggelam ke tanah: angkat kamera ke atas terrain asli. Lantai
  // pijak bertingkat (slab lantai 2 bar) sengaja tidak dihitung di sini.
  const groundAt = world.terrainY || world.groundY
  const groundUnderCam = groundAt(camX, camZ, camY + 3)
  if (groundUnderCam !== null && camY < groundUnderCam + 0.45) {
    const liftedY = groundUnderCam + 0.45
    // Pengangkatan tidak boleh menembus geometri (mis. atap di atas lereng).
    const liftHit = world.castSegment3D
      ? world.castSegment3D(tx, ty, tz, camX, liftedY, camZ)
      : 1
    if (liftHit >= 1) camY = liftedY
  }

  return { x: camX, y: camY, z: camZ, dist: nextDist, wantedDist, hit2D, hit3D }
}
