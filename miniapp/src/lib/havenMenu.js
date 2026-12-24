// Menu buku THE HAVEN (instruksi user 23 Des 2026): semua meja pelanggan
// punya buku menu, klik meja -> buku beranimasi ke tangan karakter dan
// terbuka, panel daftar MINUMAN saja (bar minuman doang, tanpa makanan),
// tiap minuman beserta gambar proseduralnya (gelas + warna + hiasan,
// digambar SVG di TownWalk, tanpa aset eksternal).
// Murni JS supaya bisa dites di Node (test-haven-menu.mjs).

// Harga koin kota contoh, konsisten saldo Bank contoh 1.250. Bukan uang
// asli, bukan Stars. visual: glass bentuk gelas, color/color2 warna
// minuman (gradasi), garnish hiasan, straw sedotan.
export const HAVEN_DRINKS = [
  // Kopi & teh
  { id: 'kopi-tubruk', cat: 'Kopi & Teh', name: 'Kopi Tubruk Haven', desc: 'Kopi hitam pekat, gula terpisah.', price: 15, visual: { glass: 'mug', color: '#3a2113', color2: '#5d3a1e', garnish: 'beans' } },
  { id: 'es-kopi-susu', cat: 'Kopi & Teh', name: 'Es Kopi Susu Gula Aren', desc: 'Es kopi susu manis gula aren.', price: 25, visual: { glass: 'tall', color: '#7a4a22', color2: '#d9b380', garnish: 'ice', straw: true } },
  { id: 'teh-melati', cat: 'Kopi & Teh', name: 'Teh Melati Panas', desc: 'Teh melati wangi, diseduh segar.', price: 12, visual: { glass: 'teacup', color: '#b06a1e', color2: '#e0a44a', garnish: 'steam' } },
  { id: 'matcha-latte', cat: 'Kopi & Teh', name: 'Matcha Latte', desc: 'Matcha lembut dengan susu segar.', price: 32, visual: { glass: 'mug', color: '#4e7d3a', color2: '#a8c686', garnish: 'foam' } },
  // Segar tanpa alkohol
  { id: 'es-jeruk', cat: 'Segar', name: 'Es Jeruk Peras', desc: 'Jeruk peras asli, segar manis.', price: 18, visual: { glass: 'juice', color: '#f08a1d', color2: '#ffc24d', garnish: 'citrus', straw: true } },
  { id: 'jus-alpukat', cat: 'Segar', name: 'Jus Alpukat Cokelat', desc: 'Alpukat kental siraman cokelat.', price: 30, visual: { glass: 'juice', color: '#5e8f3e', color2: '#8fbf5f', garnish: 'choco', straw: true } },
  { id: 'soda-gembira', cat: 'Segar', name: 'Soda Gembira', desc: 'Soda merah susu, klasik warung.', price: 20, visual: { glass: 'soda', color: '#e23b57', color2: '#ffb3c2', garnish: 'cherry', straw: true } },
  { id: 'virgin-mojito', cat: 'Segar', name: 'Virgin Mojito', desc: 'Mint, jeruk nipis, soda, tanpa alkohol.', price: 35, visual: { glass: 'tall', color: '#7fc46a', color2: '#d7f0c2', garnish: 'mint', straw: true } },
  { id: 'blue-lagoon-mocktail', cat: 'Segar', name: 'Blue Lagoon Mocktail', desc: 'Biru laut, lemon, soda.', price: 38, visual: { glass: 'coupe', color: '#1d7fd1', color2: '#7fd4ff', garnish: 'citrus' } },
  // Bir & wine
  { id: 'bir-draft', cat: 'Bir & Wine', name: 'Bir Draft Haven', desc: 'Bir draft dingin busa tebal.', price: 45, visual: { glass: 'beer', color: '#d98a1d', color2: '#f5c04d', garnish: 'foam' } },
  { id: 'bir-botol', cat: 'Bir & Wine', name: 'Bir Botol Dingin', desc: 'Bir botol disajikan sangat dingin.', price: 40, visual: { glass: 'bottle', color: '#8a5a1d', color2: '#c98a2e', garnish: 'label' } },
  { id: 'wine-merah', cat: 'Bir & Wine', name: 'Wine Merah', desc: 'Wine merah lembut aroma buah.', price: 85, visual: { glass: 'wine', color: '#6e1226', color2: '#a32444', garnish: 'grape' } },
  { id: 'wine-putih', cat: 'Bir & Wine', name: 'Wine Putih', desc: 'Wine putih segar dingin.', price: 85, visual: { glass: 'wine', color: '#e8d98a', color2: '#f7efc0', garnish: 'grape' } },
  // Koktail
  { id: 'mojito', cat: 'Koktail', name: 'Mojito Klasik', desc: 'Rum, mint, jeruk nipis, soda.', price: 75, visual: { glass: 'tall', color: '#5fa84e', color2: '#bfe6a8', garnish: 'mint', straw: true } },
  { id: 'margarita', cat: 'Koktail', name: 'Margarita', desc: 'Tequila, jeruk nipis, garam di bibir gelas.', price: 80, visual: { glass: 'margarita', color: '#cfe08a', color2: '#f2f7c8', garnish: 'citrus' } },
  { id: 'sunset-haven', cat: 'Koktail', name: 'Sunset Haven', desc: 'Gradasi jingga merah khas THE HAVEN.', price: 78, visual: { glass: 'coupe', color: '#e23b3b', color2: '#ffb03a', garnish: 'umbrella' } },
  { id: 'whisky-rocks', cat: 'Koktail', name: 'Whisky on the Rocks', desc: 'Whisky dengan es batu besar.', price: 95, visual: { glass: 'rocks', color: '#b06a1e', color2: '#e0a44a', garnish: 'ice' } },
  // VIP lantai 2
  { id: 'champagne-vip', cat: 'VIP', name: 'Champagne VIP', desc: 'Champagne perayaan lantai VIP.', price: 180, visual: { glass: 'flute', color: '#f2d98a', color2: '#fff3c4', garnish: 'bubbles' } },
  { id: 'martini-emas', cat: 'VIP', name: 'Martini Emas Haven', desc: 'Martini premium hiasan zaitun.', price: 150, visual: { glass: 'martini', color: '#d9c26a', color2: '#f7ecc0', garnish: 'olive' } },
]

export const HAVEN_DRINK_CATS = [...new Set(HAVEN_DRINKS.map((d) => d.cat))]

// Jangkauan klik meja dan toleransi sinar tap, sejalan UX duduk.
export const MENU_TAP_REACH = 2.8
export const MENU_TAP_RAY_TOLERANCE = 0.62
export const MENU_NEAR_DIST = 2.3

export function rayDistanceToPoint(point, rayOrigin, rayDir) {
  const dirLen = Math.hypot(rayDir.x, rayDir.y, rayDir.z)
  if (!dirLen) return { rayDist: Infinity, along: -1 }
  const dx = rayDir.x / dirLen
  const dy = rayDir.y / dirLen
  const dz = rayDir.z / dirLen
  const ox = point.x - rayOrigin.x
  const oy = point.y - rayOrigin.y
  const oz = point.z - rayOrigin.z
  const along = ox * dx + oy * dy + oz * dz
  const px = ox - dx * along
  const py = oy - dy * along
  const pz = oz - dz * along
  return { rayDist: Math.hypot(px, py, pz), along }
}

// Pilih meja menu dari klik/tap: dalam jangkauan karakter, se-lantai,
// sinar klik melewati dekat buku di atas meja. Dari kandidat dipilih
// sinar paling tepat, lalu karakter terdekat.
export function pickMenuTableFromTap(tables, me, rayOrigin, rayDir, reach = MENU_TAP_REACH) {
  if (!tables?.length || !me?.ready) return null
  let best = null
  let bestRay = Infinity
  let bestChar = Infinity
  for (const table of tables) {
    if (Math.abs(me.y - table.floorY) > 1.6) continue
    const charDist = Math.hypot(me.x - table.x, me.z - table.z)
    if (charDist > reach) continue
    const { rayDist, along } = rayDistanceToPoint(
      { x: table.x, y: table.y + 0.12, z: table.z }, rayOrigin, rayDir)
    if (along < 0 || along > 14 || rayDist > MENU_TAP_RAY_TOLERANCE) continue
    if (rayDist < bestRay - 1e-9 || (Math.abs(rayDist - bestRay) <= 1e-9 && charDist < bestChar)) {
      best = table
      bestRay = rayDist
      bestChar = charDist
    }
  }
  return best ? { table: best, rayDist: bestRay, charDist: bestChar } : null
}

export function nearestMenuTable(tables, me) {
  if (!tables?.length || !me?.ready) return null
  let best = null
  let bestDist = MENU_NEAR_DIST
  for (const table of tables) {
    if (Math.abs(me.y - table.floorY) > 1.6) continue
    const dist = Math.hypot(me.x - table.x, me.z - table.z)
    if (dist < bestDist) { best = table; bestDist = dist }
  }
  return best
}

// ---- Harus duduk dulu baru bisa klik buku menu (user 24 Des 21:16) ----
// Buku hanya terbuka bila player duduk di kursi/sofa/stool yang
// terasosiasi dengan meja itu. Asosiasi: meja berbuku terdekat se-lantai
// dalam 4,5 m yang benar-benar dihadap titik duduk (dot arah hadap ke
// meja > 0,25). Angka dari ukur layout asli: kursi meja 0,5-1,2 m,
// sofa booth/lounge 1,3-1,5 m, sofa VIP sampai 2,29 m, sofa rooftop
// 3,39-4,25 m menghadap meja pergola. Stool bar/mini-bar tanpa meja
// buku jaraknya 3-8,3 m dan tidak menghadap meja mana pun (dot <= 0,07),
// jadi tidak terasosiasi dan tidak bisa membuka menu.
export const MENU_SEAT_TABLE_MAX_DIST = 4.5
export const MENU_SEAT_FACING_MIN = 0.25
export const MENU_SIT_FIRST_TOAST = 'Duduk dulu di meja ini buat lihat menu'

export function seatMenuTable(seat, tables) {
  if (!seat || !tables?.length) return null
  const fx = Math.sin(seat.yaw)
  const fz = Math.cos(seat.yaw)
  let best = null
  let bestDist = MENU_SEAT_TABLE_MAX_DIST
  for (const table of tables) {
    if (Math.abs(seat.floorY - table.floorY) > 1.6) continue
    const dx = table.x - seat.x
    const dz = table.z - seat.z
    const dist = Math.hypot(dx, dz)
    if (dist > bestDist || dist < 1e-6) continue
    const facing = (fx * dx + fz * dz) / dist
    if (facing <= MENU_SEAT_FACING_MIN) continue
    best = table
    bestDist = dist
  }
  return best
}

// Gate klik buku/meja: ok hanya bila duduk di meja itu sendiri.
// Berdiri, duduk di meja lain, atau duduk di stool bar tanpa meja
// buku semuanya ditolak dengan toast petunjuk singkat.
export function menuOpenGate(seatedSeat, table, tables) {
  if (!table) return { ok: false, reason: 'no-table', toast: MENU_SIT_FIRST_TOAST, seatTable: null }
  if (!seatedSeat) return { ok: false, reason: 'standing', toast: MENU_SIT_FIRST_TOAST, seatTable: null }
  const seatTable = seatMenuTable(seatedSeat, tables)
  if (!seatTable) return { ok: false, reason: 'seat-without-table', toast: MENU_SIT_FIRST_TOAST, seatTable: null }
  if (seatTable.id !== table.id) return { ok: false, reason: 'other-table', toast: MENU_SIT_FIRST_TOAST, seatTable }
  return { ok: true, reason: 'seated-at-table', toast: null, seatTable }
}

// Mesin animasi buku: opening (meja -> tangan, membuka) -> open ->
// closing (tangan -> meja, menutup) -> closed. Panel minuman tampil
// setelah opening selesai, jadi urutannya buku dipegang dulu baru daftar.
export const MENU_OPEN_SECONDS = 0.8
export const MENU_CLOSE_SECONDS = 0.65

export function createMenuAnim() {
  return { phase: 'closed', t: 0, table: null }
}

export function startMenuOpen(anim, table) {
  anim.phase = 'opening'
  anim.t = 0
  anim.table = table
  return anim
}

export function startMenuClose(anim) {
  if (anim.phase === 'closed' || anim.phase === 'closing') return anim
  // Menutup dari tengah opening: balik dari progres saat ini.
  anim.t = anim.phase === 'opening' ? 1 - anim.t : 0
  anim.phase = 'closing'
  return anim
}

export function stepMenuAnim(anim, dt) {
  if (anim.phase === 'opening') {
    anim.t = Math.min(1, anim.t + dt / MENU_OPEN_SECONDS)
    if (anim.t >= 1) anim.phase = 'open'
  } else if (anim.phase === 'closing') {
    anim.t = Math.min(1, anim.t + dt / MENU_CLOSE_SECONDS)
    if (anim.t >= 1) { anim.phase = 'closed'; anim.table = null; anim.t = 0 }
  }
  return anim
}

// Progres 0 di meja tertutup, 1 di tangan terbuka penuh.
export function menuAnimProgress(anim) {
  if (anim.phase === 'closed') return 0
  if (anim.phase === 'open') return 1
  if (anim.phase === 'opening') return anim.t
  return 1 - anim.t // closing
}

export function easeInOut(t) {
  const c = Math.min(1, Math.max(0, t))
  return c * c * (3 - 2 * c)
}

// Pose buku pada progres tertentu: posisi melengkung naik dari meja ke
// depan karakter (tangan), kemiringan dari rebah di meja ke tegak miring
// menghadap karakter, dan bukaan halaman mulai setelah buku terangkat.
export function menuBookPose(table, player, seated, progress) {
  const e = easeInOut(progress)
  const fx = Math.sin(player.yaw)
  const fz = Math.cos(player.yaw)
  const handX = player.x + fx * 0.48
  const handZ = player.z + fz * 0.48
  const handY = player.y + (seated ? 0.78 : 1.08)
  const arc = Math.sin(e * Math.PI) * 0.28
  return {
    x: table.x + (handX - table.x) * e,
    y: table.y + 0.05 + (handY - table.y - 0.05) * e + arc,
    z: table.z + (handZ - table.z) * e,
    yaw: player.yaw + Math.PI,
    tilt: -Math.PI / 2 + e * (Math.PI / 2 - 0.55),
    open: easeInOut((progress - 0.35) / 0.65),
    progress: e,
  }
}

// ---- Buku menu orang pertama (referensi user 24 Des 2026) ----
// Minuman disusun per spread halaman: 4 per spread (2 kiri, 2 kanan),
// kategori jadi judul halaman. Lembaran digeser swipe/ketuk tepi/panah.
export function buildMenuSpreads(drinks = HAVEN_DRINKS, perSpread = 4) {
  const spreads = []
  for (const cat of new Set(drinks.map((d) => d.cat))) {
    const items = drinks.filter((d) => d.cat === cat)
    for (let i = 0; i < items.length; i += perSpread) {
      const chunk = items.slice(i, i + perSpread)
      spreads.push({ cat, left: chunk.slice(0, 2), right: chunk.slice(2, 4) })
    }
  }
  return spreads
}

export function clampSpreadIndex(index, total) {
  return Math.min(Math.max(0, index), Math.max(0, total - 1))
}

export function nextSpreadIndex(index, total) {
  return clampSpreadIndex(index + 1, total)
}

export function prevSpreadIndex(index, total) {
  return clampSpreadIndex(index - 1, total)
}

// Swipe horizontal: geser kiri = halaman berikutnya, kanan = sebelumnya.
// Gerakan terlalu kecil atau dominan vertikal diabaikan.
export function swipeSpreadDir(dx, dy, threshold = 42) {
  if (Math.abs(dx) < threshold || Math.abs(dx) < Math.abs(dy) * 1.4) return 0
  return dx < 0 ? 1 : -1
}

// ---- Kamera FPP beneran saat menu dibuka (user 24 Des 2026 21:07) ----
// Bukan overlay di atas kamera orang ketiga: kamera pindah ke mata
// karakter, menghadap meja, karakter disembunyikan, buku tangan besar
// tampil di bawah layar. Blend mengikuti progres animasi buku, jadi
// membuka = kamera masuk ke mata, menutup = balik ke orbit sebelumnya.
export const MENU_FPP_EYE_STAND = 1.58 // m di atas lantai meja
export const MENU_FPP_EYE_SEATED = 1.18
export const MENU_FPP_FOV = 62
export const MENU_FPP_BACK = 0.12 // kamera sedikit di belakang mata
export const MENU_FPP_LOOK_DROP = 1.0 // pandang turun ~11 derajat ke meja

export function menuFppBlend(anim) {
  return easeInOut(menuAnimProgress(anim))
}

export function menuFppHidesCharacter(blend) {
  return blend > 0.5
}

// Pose kamera mata player yang berdiri/duduk di `player` menghadap
// `table`. floorY meja dipakai supaya lantai 1, teras, dan VIP
// lantai 2 semua eye-level di lantainya sendiri.
export function menuFppPose(player, table, seated) {
  const dx = table.x - player.x
  const dz = table.z - player.z
  const len = Math.hypot(dx, dz) || 1
  const fx = dx / len
  const fz = dz / len
  const eyeY = table.floorY + (seated ? MENU_FPP_EYE_SEATED : MENU_FPP_EYE_STAND)
  return {
    yaw: Math.atan2(dx, dz),
    fx,
    fz,
    eyeY,
    x: player.x - fx * MENU_FPP_BACK,
    y: eyeY,
    z: player.z - fz * MENU_FPP_BACK,
    lookX: player.x + fx * 5,
    lookY: eyeY - MENU_FPP_LOOK_DROP,
    lookZ: player.z + fz * 5,
  }
}

// ---- Warna tangan FPP mengikuti karakter aktif (user 24 Des 2026) ----
// Belum ada sistem outfit terpisah: karakter = pilihan model (52 model
// di lib/characters.js). Warna lengan/kulit diturunkan dari id karakter
// aktif, dan bila nanti karakter punya field outfitSleeve/skinTone,
// field itu yang menang. Default putih: karakter dasar user tanktop/
// baju putih, bukan biru muda aset untuk semua orang.
const FPP_SLEEVE_BY_PREFIX = [
  [/^suit/, '#2b2f3a'],
  [/^chef/, '#f5f2ea'],
  [/^doctor/, '#f5f2ea'],
  [/^ninja_sand/, '#c9a86a'],
  [/^ninja/, '#23232b'],
  [/^knight_golden/, '#c9a227'],
  [/^knight/, '#9aa3ad'],
  [/^bluesoldier/, '#2f5fb3'],
  [/^soldier/, '#4a5d3a'],
  [/^worker/, '#d97b2f'],
  [/^kimono_female/, '#b03a5b'],
  [/^kimono/, '#3a4a7a'],
  [/^pirate/, '#7a3b2e'],
  [/^viking/, '#6b4a2f'],
  [/^witch/, '#5b3a8a'],
  [/^wizard/, '#3a4a9a'],
  [/^cowboy/, '#8a5a33'],
  [/^oldclassy/, '#3a3230'],
  [/^zombie/, '#5a6b4a'],
  [/^goblin/, '#6b5a3a'],
  [/^elf/, '#3f7a5a'],
  [/^cow$/, '#f0ead8'],
  [/^pug$/, '#c9a878'],
  [/^casual2/, '#2f7a7a'],
  [/^casual3/, '#d9a62f'],
  [/^casual_female/, '#d97a9a'],
]
const FPP_SKIN_BY_PREFIX = [
  [/^goblin/, '#7fae56'],
  [/^zombie/, '#9ab08a'],
  [/^elf/, '#f2d5c0'],
  [/^cow$/, '#e8dcc8'],
  [/^pug$/, '#c9a878'],
]
export const FPP_DEFAULT_SLEEVE = '#f7f4ec'
export const FPP_DEFAULT_SKIN = '#e8b898'

export function characterFppColors(character) {
  const id = character?.id || ''
  const sleeve = character?.outfitSleeve
    || FPP_SLEEVE_BY_PREFIX.find(([re]) => re.test(id))?.[1]
    || FPP_DEFAULT_SLEEVE
  const skin = character?.skinTone
    || FPP_SKIN_BY_PREFIX.find(([re]) => re.test(id))?.[1]
    || FPP_DEFAULT_SKIN
  return { sleeve, skin }
}

function hexRgb(hex) {
  const n = parseInt(hex.slice(1), 16)
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255]
}

// Recolor piksel aset tangan+buku: lengan biru muda -> warna outfit,
// kulit tangan -> skin tone karakter, shading asli dipertahankan lewat
// luminance. Halaman krem dan buku cokelat tidak disentuh (ambang
// saturasi/luminance di bawah memisahkannya dari kulit/lengan).
export function recolorFppPixels(data, sleeveHex, skinHex, width = 0) {
  const [sr, sg, sb] = hexRgb(sleeveHex)
  const [kr, kg, kb] = hexRgb(skinHex)
  for (let i = 0; i < data.length; i += 4) {
    const r = data[i], g = data[i + 1], b = data[i + 2], a = data[i + 3]
    if (a < 8) continue
    const lum = (0.299 * r + 0.587 * g + 0.114 * b) / 255
    const isSleeve = b > r + 18 && b >= g && lum > 0.35
    // Kulit hanya di zona tangan (sisi kiri/kanan aset) supaya noda
    // shading halaman krem di tengah tidak ikut ter-recolor.
    const px = width ? (i / 4) % width : 0
    const inHandZone = !width || px < width * 0.26 || px > width * 0.74
    const isSkin = inHandZone && r - b > 42 && g - b > 12 && r > g && lum > 0.3 && lum < 0.92
    if (isSleeve) {
      const k = 0.45 + lum * 0.75
      data[i] = Math.min(255, sr * k)
      data[i + 1] = Math.min(255, sg * k)
      data[i + 2] = Math.min(255, sb * k)
    } else if (isSkin) {
      const k = 0.5 + lum * 0.72
      data[i] = Math.min(255, kr * k)
      data[i + 1] = Math.min(255, kg * k)
      data[i + 2] = Math.min(255, kb * k)
    }
  }
  return data
}
