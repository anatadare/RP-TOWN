// Biliard VIP lantai 2 THE HAVEN (user 24 Des 2026: "bikin biliard di
// atas beneran bisa di mainin", ringan di HP mid-end).
//
// Fisika murni 2D di bidang meja, satuan model bar (meja aktual di
// havenBar.js: felt 2,56 x 1,30, bantalan dalam x +-1,28 / z +-0,65,
// bola r 0,047, 6 pocket di sudut + tengah sisi panjang). 16 bola saja,
// tanpa tekstur besar, mode hanya aktif saat pemain di meja.
// Murni JS supaya bisa dites di Node (test-haven-billiard.mjs).
//
// Koordinat lokal meja: u = sepanjang meja (model x, -1,28..1,28),
// v = melintang (model z, -0,65..0,65). Dunia: model +x -> dunia +z,
// model +z -> dunia -x, skala 1,25 (lihat havenBar toWorld).

export const POOL_TABLE = {
  halfLength: 1.28,
  halfWidth: 0.65,
  ballR: 0.047,
  pocketR: 0.082,
  pockets: [
    [-1.28, -0.65], [0, -0.68], [1.28, -0.65],
    [-1.28, 0.65], [0, 0.68], [1.28, 0.65],
  ],
  cueStart: [-0.78, 0],
  rackApexX: 0.55,
  headStringX: -0.85,
}

// Warna standar bola 1-8; 9-15 stripe warna yang sama urut.
export const POOL_BALL_COLORS = [
  '#f2c230', '#2456c8', '#c22e2e', '#5b2a86',
  '#e07b24', '#1e7a4c', '#7a2e2e', '#222226',
]
export function poolBallColor(n) {
  if (n === 0) return '#f7f3e8'
  return POOL_BALL_COLORS[(n - 1) % 8]
}
export function poolBallStripe(n) {
  return n > 8
}

// Susunan rack segitiga: bola 1 di apex, bola 8 di tengah baris 3,
// sudut belakang solid + stripe.
const RACK_ROWS = [
  [1],
  [9, 2],
  [10, 8, 3],
  [4, 14, 7, 11],
  [5, 13, 6, 15, 12],
]

export function createBilliardGame() {
  const game = {
    balls: [],
    phase: 'aim', // 'aim' | 'rolling' | 'over'
    angle: 0, // arah bidik cue, radian di bidang (u,v); 0 = ke rack (+u)
    shots: 0,
    pocketed: [], // nomor bola objek yang sudah masuk, urut masuknya
    message: 'Geser buat bidik, atur tenaga, lalu Pukul. Masukkan semua bola, bola 8 terakhir.',
    result: null, // 'win' | 'lose' | null
    shotPocketed: [],
    shotCuePocketed: false,
  }
  resetRack(game)
  return game
}

export function resetRack(game) {
  const r = POOL_TABLE.ballR
  const balls = [{
    n: 0, x: POOL_TABLE.cueStart[0], z: POOL_TABLE.cueStart[1],
    vx: 0, vz: 0, active: true,
  }]
  const dx = Math.sqrt(3) * r + 0.0012
  const dz = 2 * r + 0.0012
  RACK_ROWS.forEach((row, ri) => {
    row.forEach((n, k) => {
      balls.push({
        n,
        x: POOL_TABLE.rackApexX + ri * dx,
        z: (k - ri / 2) * dz,
        vx: 0, vz: 0, active: true,
      })
    })
  })
  balls.sort((a, b) => a.n - b.n)
  game.balls = balls
  game.phase = 'aim'
  game.angle = 0
  game.shots = 0
  game.pocketed = []
  game.result = null
  game.shotPocketed = []
  game.shotCuePocketed = false
  game.message = 'Geser buat bidik, atur tenaga, lalu Pukul. Masukkan semua bola, bola 8 terakhir.'
  return game
}

export function cueBall(game) {
  return game.balls[0]
}

export function remainingBalls(game) {
  return game.balls.filter((b) => b.n > 0 && b.active).length
}

export function ballsMoving(game) {
  return game.balls.some((b) => b.active && (b.vx !== 0 || b.vz !== 0))
}

// Garis bidik: dari cue searah angle sampai bola pertama yang kena
// (lingkaran hantu 2r) atau bantalan. contact = nomor bola pertama.
export function aimGuide(game) {
  const cue = cueBall(game)
  const dx = Math.cos(game.angle)
  const dz = Math.sin(game.angle)
  const r = POOL_TABLE.ballR
  let bestT = Infinity
  let contact = null
  for (const b of game.balls) {
    if (b.n === 0 || !b.active) continue
    const ox = b.x - cue.x
    const oz = b.z - cue.z
    const along = ox * dx + oz * dz
    if (along <= 0) continue
    const perp2 = ox * ox + oz * oz - along * along
    const reach = 2 * r
    if (perp2 >= reach * reach) continue
    const t = along - Math.sqrt(reach * reach - perp2)
    if (t < bestT) { bestT = t; contact = b.n }
  }
  // jarak ke bantalan
  let railT = Infinity
  if (dx > 1e-9) railT = Math.min(railT, (POOL_TABLE.halfLength - r - cue.x) / dx)
  if (dx < -1e-9) railT = Math.min(railT, (-POOL_TABLE.halfLength + r - cue.x) / dx)
  if (dz > 1e-9) railT = Math.min(railT, (POOL_TABLE.halfWidth - r - cue.z) / dz)
  if (dz < -1e-9) railT = Math.min(railT, (-POOL_TABLE.halfWidth + r - cue.z) / dz)
  const t = Math.min(bestT, railT)
  return {
    from: { x: cue.x, z: cue.z },
    to: { x: cue.x + dx * t, z: cue.z + dz * t },
    contact: bestT <= railT ? contact : null,
    dist: t,
  }
}

// power 0..1 -> kecepatan awal cue (satuan model/detik).
export function shoot(game, power) {
  if (game.phase !== 'aim') return false
  const p = Math.min(1, Math.max(0.05, power))
  const speed = 0.55 + p * 3.35
  const cue = cueBall(game)
  cue.vx = Math.cos(game.angle) * speed
  cue.vz = Math.sin(game.angle) * speed
  game.phase = 'rolling'
  game.shots += 1
  game.shotPocketed = []
  game.shotCuePocketed = false
  game.message = 'Bola meluncur…'
  return true
}

const FRICTION_LIN = 0.34 // perlambatan tetap (satuan/detik^2)
const FRICTION_EXP = 0.42 // gesekan proporsional kecepatan
const STOP_SPEED = 0.018
const BALL_RESTITUTION = 0.96
const RAIL_RESTITUTION = 0.82

function pocketCheck(game, b, events) {
  for (const [px, pz] of POOL_TABLE.pockets) {
    const d = Math.hypot(b.x - px, b.z - pz)
    if (d < POOL_TABLE.pocketR) {
      b.active = false
      b.vx = 0
      b.vz = 0
      if (b.n === 0) {
        game.shotCuePocketed = true
        events.push({ type: 'cuePocket', n: 0, strength: 1 })
      } else {
        game.shotPocketed.push(b.n)
        game.pocketed.push(b.n)
        events.push({ type: 'pocket', n: b.n, strength: 1 })
      }
      return true
    }
  }
  return false
}

function stepPhysics(game, h, events) {
  const r = POOL_TABLE.ballR
  const hl = POOL_TABLE.halfLength
  const hw = POOL_TABLE.halfWidth
  for (const b of game.balls) {
    if (!b.active) continue
    const sp = Math.hypot(b.vx, b.vz)
    if (sp > 0) {
      const dec = (FRICTION_LIN + FRICTION_EXP * sp) * h
      const ns = Math.max(0, sp - dec)
      if (ns < STOP_SPEED) { b.vx = 0; b.vz = 0 } else {
        b.vx *= ns / sp
        b.vz *= ns / sp
      }
    }
    b.x += b.vx * h
    b.z += b.vz * h
    if (pocketCheck(game, b, events)) continue
    // bantalan
    if (b.x < -hl + r) {
      b.x = -hl + r
      if (b.vx < 0) { events.push({ type: 'rail', n: b.n, strength: Math.min(1, -b.vx / 2) }); b.vx = -b.vx * RAIL_RESTITUTION }
    } else if (b.x > hl - r) {
      b.x = hl - r
      if (b.vx > 0) { events.push({ type: 'rail', n: b.n, strength: Math.min(1, b.vx / 2) }); b.vx = -b.vx * RAIL_RESTITUTION }
    }
    if (b.z < -hw + r) {
      b.z = -hw + r
      if (b.vz < 0) { events.push({ type: 'rail', n: b.n, strength: Math.min(1, -b.vz / 2) }); b.vz = -b.vz * RAIL_RESTITUTION }
    } else if (b.z > hw - r) {
      b.z = hw - r
      if (b.vz > 0) { events.push({ type: 'rail', n: b.n, strength: Math.min(1, b.vz / 2) }); b.vz = -b.vz * RAIL_RESTITUTION }
    }
  }
  // tumbukan bola-bola (massa sama, elastis)
  const balls = game.balls
  for (let i = 0; i < balls.length; i++) {
    const a = balls[i]
    if (!a.active) continue
    for (let j = i + 1; j < balls.length; j++) {
      const b = balls[j]
      if (!b.active) continue
      let dx = b.x - a.x
      let dz = b.z - a.z
      let d = Math.hypot(dx, dz)
      const minD = 2 * r
      if (d >= minD) continue
      if (d < 1e-9) { dx = 1; dz = 0; d = 1 }
      const nx = dx / d
      const nz = dz / d
      const overlap = (minD - d) / 2
      a.x -= nx * overlap
      a.z -= nz * overlap
      b.x += nx * overlap
      b.z += nz * overlap
      const rvx = b.vx - a.vx
      const rvz = b.vz - a.vz
      const vn = rvx * nx + rvz * nz
      if (vn < 0) {
        const impulse = -(1 + BALL_RESTITUTION) / 2 * vn
        a.vx -= impulse * nx
        a.vz -= impulse * nz
        b.vx += impulse * nx
        b.vz += impulse * nz
        events.push({ type: 'hit', n: b.n, strength: Math.min(1, Math.abs(vn) / 2.4) })
      }
    }
  }
}

function respawnCue(game) {
  const cue = cueBall(game)
  const r = POOL_TABLE.ballR
  // cari titik bebas di garis head (x tetap), geser z sampai tidak nabrak
  for (let k = 0; k <= 20; k++) {
    const z = (k % 2 === 0 ? 1 : -1) * Math.ceil(k / 2) * 2.2 * r
    if (Math.abs(z) > POOL_TABLE.halfWidth - r) break
    const blocked = game.balls.some((b) => b.n > 0 && b.active &&
      Math.hypot(b.x - POOL_TABLE.headStringX, b.z - z) < 2.1 * r)
    if (!blocked) {
      cue.x = POOL_TABLE.headStringX
      cue.z = z
      break
    }
  }
  cue.vx = 0
  cue.vz = 0
  cue.active = true
}

function resolveShot(game) {
  const eightDown = game.shotPocketed.includes(8)
  const remaining = remainingBalls(game)
  if (eightDown) {
    game.phase = 'over'
    if (remaining === 0 && !game.shotCuePocketed) {
      game.result = 'win'
      game.message = `Menang! Bola 8 masuk terakhir dalam ${game.shots} pukulan. Rack ulang buat main lagi.`
    } else {
      game.result = 'lose'
      game.message = game.shotCuePocketed
        ? 'Bola 8 masuk tapi bola putih ikut masuk. Rack selesai, rack ulang buat coba lagi.'
        : `Bola 8 masuk duluan, masih ada ${remaining} bola. Rack selesai, rack ulang buat coba lagi.`
    }
    return
  }
  if (game.shotCuePocketed) respawnCue(game)
  game.phase = 'aim'
  // bidik awal ke bola terdekat biar enak lanjut
  const cue = cueBall(game)
  let best = null
  let bestD = Infinity
  for (const b of game.balls) {
    if (b.n === 0 || !b.active) continue
    const d = Math.hypot(b.x - cue.x, b.z - cue.z)
    if (d < bestD) { bestD = d; best = b }
  }
  if (best) game.angle = Math.atan2(best.z - cue.z, best.x - cue.x)
  if (game.shotCuePocketed && game.shotPocketed.length) {
    game.message = `Bola ${game.shotPocketed.join(', ')} masuk, tapi foul: bola putih ikut masuk dan kembali ke garis head.`
  } else if (game.shotCuePocketed) {
    game.message = 'Foul: bola putih masuk lubang, kembali ke garis head. Bidik lagi.'
  } else if (game.shotPocketed.length) {
    game.message = `Bola ${game.shotPocketed.join(', ')} masuk! Sisa ${remaining} bola, lanjut bidik.`
  } else {
    game.message = `Tidak ada bola masuk. Sisa ${remaining} bola, bidik lagi.`
  }
}

// Majukan fisika dt detik (substep tetap biar tumbukan tidak tembus).
// Mengembalikan event suara {type, n, strength}.
export function stepBilliard(game, dt) {
  const events = []
  if (game.phase !== 'rolling') return events
  let remaining = Math.min(dt, 0.05)
  while (remaining > 1e-9) {
    const h = Math.min(remaining, 1 / 240)
    stepPhysics(game, h, events)
    remaining -= h
    if (!ballsMoving(game)) break
  }
  if (!ballsMoving(game)) resolveShot(game)
  return events
}

// Ringkasan buat HUD React (snapshot, bukan referensi game).
export function billiardUiSnapshot(game) {
  return {
    phase: game.phase,
    shots: game.shots,
    pocketed: [...game.pocketed],
    remaining: remainingBalls(game),
    message: game.message,
    result: game.result,
  }
}

// ---- dunia: meja aktual dari havenBar (scene.userData.havenBilliard) ----
// table = { label, x, y, z (pusat bola dunia), floorY }
export function poolLocalToWorld(table, u, v) {
  return {
    x: table.x - v * 1.25,
    y: table.y,
    z: table.z + u * 1.25,
  }
}

// Kamera mode main: di samping meja (sumbu lebar dunia = x) agak tinggi,
// menghadap pusat meja, sumbu panjang meja jadi horizontal di layar
// landscape. aspect < 1 (portrait) kamera mundur lebih jauh.
export function billiardCamPose(table, aspect = 16 / 9) {
  const back = aspect < 1 ? 4.3 : 2.45
  const up = aspect < 1 ? 3.7 : 2.05
  return {
    x: table.x - back,
    y: table.y + up,
    z: table.z,
    lookX: table.x,
    lookY: table.y - 0.12,
    lookZ: table.z,
  }
}

export function billiardBlendStep(blend, active, dt) {
  const target = active ? 1 : 0
  const step = dt * 2.4
  if (blend < target) return Math.min(target, blend + step)
  return Math.max(target, blend - step)
}
export function billiardHidesCharacter(blend) {
  return blend > 0.45
}

// Klik meja biliard: pemain dekat meja se-lantai, sinar tap melewati
// dekat pusat meja. Reach dari pusat meja dunia (meja panjang 3,2 m).
export function pickBilliardFromTap(table, me, rayOrigin, rayDir) {
  if (!table || !me?.ready) return null
  if (Math.abs(me.y - table.floorY) > 1.6) return null
  const charDist = Math.hypot(me.x - table.x, me.z - table.z)
  if (charDist > 3.1) return null
  const dirLen = Math.hypot(rayDir.x, rayDir.y, rayDir.z)
  if (!dirLen) return null
  const dx = rayDir.x / dirLen
  const dy = rayDir.y / dirLen
  const dz = rayDir.z / dirLen
  const ox = table.x - rayOrigin.x
  const oy = table.y - rayOrigin.y
  const oz = table.z - rayOrigin.z
  const along = ox * dx + oy * dy + oz * dz
  if (along < 0 || along > 16) return null
  const px = ox - dx * along
  const py = oy - dy * along
  const pz = oz - dz * along
  const rayDist = Math.hypot(px, py, pz)
  if (rayDist > 1.15) return null
  return { table, rayDist, charDist }
}
