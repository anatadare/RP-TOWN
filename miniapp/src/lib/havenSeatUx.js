// UX duduk THE HAVEN (instruksi user 23 Des 2026): kamera duduk seimbang
// buat semua tipe kursi, popup duduk hanya setelah furniture diklik/di-tap,
// dan berdiri otomatis saat analog/WASD digerakkan (tanpa popup Berdiri).
// Murni JS supaya bisa dites di Node (test-seat-ux.mjs).

// Jarak kamera saat duduk, sama buat sofa/kursi bersandar/stool bulat.
// Sebelumnya jarak mintanya 6,5 m buat semua, tapi target kamera sofa/kursi
// ada di dalam collider sandarannya sendiri sehingga collision menarik
// kamera ke minimum 0,30 m; stool tanpa sandaran bebas 6,5 m dan terasa
// oke kata user. 5,0 m = dekat ke patokan stool tapi tidak terlalu jauh.
export const SEATED_CAM_DIST = 5.0

// Tinggi target orbit kamera di atas root karakter saat duduk. Collider
// furniture bar tingginya ~1,18 m dari lantai; target lama (root + 1,05)
// ada di dalam/di tepi collider sofa & kursi, jadi cast kamera kena
// furniture sendiri di jarak ~0. Target 1,45 ada di atas collider itu,
// jadi kamera hanya dibatasi dinding/slab asli. Titik pandang (lookAt)
// tetap diturunkan di TownWalk supaya karakter tetap di tengah layar.
export const SEATED_CAM_TARGET_LIFT = 1.45
export const SEATED_LOOK_DROP = 0.3

// Jangkauan klik furniture: titik duduk harus sedekat ini dari karakter
// supaya popup muncul. Klik furniture jauh tidak memunculkan popup.
export const SEAT_TAP_REACH = 2.2
// Popup yang sudah terbuka ditutup kalau karakter menjauh sejauh ini.
export const SEAT_POPUP_KEEP_DIST = 2.8
// Jarak tegak lurus maksimum sinar klik ke titik duduk supaya terhitung
// mengklik furniture itu (toleransi tap di layar HP).
export const SEAT_TAP_RAY_TOLERANCE = 0.95

export function seatedCamDist() {
  return SEATED_CAM_DIST
}

// Tap/klik dibedakan dari drag kamera & geser joystick: gerakan kecil dan
// singkat. Drag memutar kamera atau menggerakkan analog selalu lebih jauh
// dari ini, jadi tidak salah terbaca sebagai klik furniture.
export function isTapGesture({ dx, dy, durationMs }) {
  return Math.hypot(dx, dy) <= 10 && durationMs <= 500
}

// Berdiri otomatis: analog digerakkan sedikit saja sudah cukup (tap diam
// di sisi joystick menghasilkan joy < 0,19, jadi tidak ikut memicu), WASD/
// panah menghasilkan kb 0,62, lompat juga membuat berdiri.
export function shouldStand(moveLen, jump) {
  return moveLen > 0.22 || !!jump
}

// Pilih titik duduk dari klik/tap: kandidat harus dalam jangkauan karakter
// dan se-lantai, dan sinar klik harus melewati dekat titik duduknya.
// Dari kandidat itu dipilih yang TERDEKAT DENGAN KARAKTER (permintaan
// user), bukan yang paling dekat dengan sinar.
export function pickSeatFromTap(seats, me, rayOrigin, rayDir) {
  if (!seats?.length || !me?.ready) return null
  const dirLen = Math.hypot(rayDir.x, rayDir.y, rayDir.z)
  if (!dirLen) return null
  const dx = rayDir.x / dirLen
  const dy = rayDir.y / dirLen
  const dz = rayDir.z / dirLen
  let best = null
  let bestCharDist = Infinity
  let bestRayDist = Infinity
  for (const seat of seats) {
    if (Math.abs(me.y - seat.floorY) > 1.3) continue
    const charDist = Math.hypot(me.x - seat.x, me.z - seat.z)
    if (charDist > SEAT_TAP_REACH) continue
    // titik tengah furniture kursi itu (sedikit di atas dudukan)
    const cx = seat.x
    const cy = seat.y + 0.55
    const cz = seat.z
    const ox = cx - rayOrigin.x
    const oy = cy - rayOrigin.y
    const oz = cz - rayOrigin.z
    const along = ox * dx + oy * dy + oz * dz
    if (along < 0 || along > 14) continue
    const px = ox - dx * along
    const py = oy - dy * along
    const pz = oz - dz * along
    const rayDist = Math.hypot(px, py, pz)
    if (rayDist > SEAT_TAP_RAY_TOLERANCE) continue
    if (charDist < bestCharDist - 1e-9 || (Math.abs(charDist - bestCharDist) <= 1e-9 && rayDist < bestRayDist)) {
      best = seat
      bestCharDist = charDist
      bestRayDist = rayDist
    }
  }
  return best
}
