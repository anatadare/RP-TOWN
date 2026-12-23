// Optimasi performa mode Jelajahi peta LPM (HP mid-end).
//
// Peta LPM itu gugusan 7 pulau ~3,1 x 2,3 km dengan 500 rumah warga dan
// ~717 pohon. Menggambar semuanya sekaligus = ribuan draw call, padahal dari
// posisi pemain yang kelihatan cuma lingkungan dekatnya. Modul ini:
//  1. Batas jarak gambar: rumah/pohon/fasilitas di luar radius dari pemain
//     disembunyikan (visible=false), ditampilkan lagi saat pemain mendekat.
//     Tanah, jalan, air, dan bar THE HAVEN TIDAK pernah disembunyikan.
//  2. Pemuatan bertahap: objek yang masuk radius tidak ditampilkan sekaligus
//     dalam satu frame, tapi diantrekan dan dimunculkan maksimal
//     REVEAL_PER_FRAME per frame (diurutkan dari yang terdekat), supaya
//     teleport/masuk peta tidak membekukan layar.
// Tabrakan, data visit/search, dan pintu tidak terpengaruh: semuanya dibaca
// dari data dunia jalan yang dibangun terpisah, bukan dari visibility mesh.
//
// Rollback: hapus pemakaian modul ini di TownWalk (satu komponen
// DistanceCuller) dan semua objek kembali selalu tampil seperti semula.

export const LPM_CULL_RADIUS = {
  house: 280, // rumah warga: kelihatan jelas sampai ~280 m, fog menutup sisanya
  tree: 200, // pohon lebih kecil, cukup 200 m
  facility: 420, // kotak fasilitas besar, biar tetap jadi penanda dari jauh
}
const HYSTERESIS = 40 // sembunyikan lagi cuma kalau sudah lewat radius + ini
export const REVEAL_PER_FRAME = 24

const HOUSE_RE = /^TPX_Buildings_(\d+)$/
const FACILITY_RE = /^TPX_Buildings_(F\d+|Bank)$/
const TREE_RE = /^TPX_Trees_tree_(\d+)$/

// Kumpulkan objek yang boleh di-cull dari root scene mode Jelajahi.
// Posisi dunia (x, z) dibaca sekali: rumah/pohon/fasilitas tidak bergerak.
export function collectCullables(root) {
  const items = []
  root.updateWorldMatrix(true, true)
  root.traverse((obj) => {
    const name = obj.name || ''
    let kind = null
    if (HOUSE_RE.test(name) && obj.isGroup && obj.parent?.name === 'LpmHouses') kind = 'house' // grup rumah baru saja, bukan node lama yang diganti
    else if (FACILITY_RE.test(name) && obj.visible && !obj.userData.replaced) kind = 'facility'
    else if (TREE_RE.test(name)) kind = 'tree'
    if (!kind) return
    const e = obj.matrixWorld.elements
    items.push({
      obj,
      kind,
      x: e[12],
      z: e[14],
      radius: LPM_CULL_RADIUS[kind],
      shown: obj.visible !== false,
      queued: false,
    })
  })
  return items
}

// Satu langkah culling dari posisi pemain (px, pz). Objek yang harus muncul
// dimasukkan ke antrean `queue` (diurutkan terdekat dulu oleh pemanggil
// lewat sortQueue), objek yang harus hilang langsung disembunyikan.
// Mengembalikan jumlah objek yang sekarang tampil.
export function updateCullables(items, px, pz, queue) {
  let shown = 0
  for (const it of items) {
    const dx = it.x - px
    const dz = it.z - pz
    const d2 = dx * dx + dz * dz
    if (it.shown) {
      const hide = it.radius + HYSTERESIS
      if (d2 > hide * hide) {
        it.obj.visible = false
        it.shown = false
      } else shown++
    } else if (!it.queued && d2 <= it.radius * it.radius) {
      it.queued = true
      it.d2 = d2
      queue.push(it)
    }
  }
  return shown
}

// Munculkan maksimal `budget` objek dari antrean (yang terdekat dulu).
// Ini pemuatan bertahapnya: sisanya menunggu frame berikutnya.
export function revealQueued(queue, budget = REVEAL_PER_FRAME) {
  if (!queue.length) return 0
  queue.sort((a, b) => a.d2 - b.d2)
  const n = Math.min(budget, queue.length)
  for (let i = 0; i < n; i++) {
    const it = queue[i]
    it.obj.visible = true
    it.shown = true
    it.queued = false
  }
  queue.splice(0, n)
  return n
}

// Sembunyikan semua yang di luar radius dari titik awal (spawn), tampilkan
// yang di dalam radius lewat antrean bertahap. Dipanggil sekali saat masuk
// mode Jelajahi supaya frame pertama ringan: tanah/jalan/bar langsung
// tampil, rumah & pohon sekitar spawn menyusul dalam beberapa frame.
export function primeCullables(items, px, pz, queue) {
  for (const it of items) {
    const dx = it.x - px
    const dz = it.z - pz
    const d2 = dx * dx + dz * dz
    if (d2 <= it.radius * it.radius) {
      if (!it.shown && !it.queued) {
        it.queued = true
        it.d2 = d2
        queue.push(it)
      }
    } else if (it.shown) {
      it.obj.visible = false
      it.shown = false
    }
  }
}
