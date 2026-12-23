// Teleport dari hasil search preview peta LPM ke mode Jelajahi.
// Murni JavaScript supaya bisa dites di Node: TownWalk menyuplai spawn
// THE HAVEN/Bank dari scene, daftar bangunan visit (kotak rumah), dan
// world tabrakan buat memvalidasi titik rumah.
import { HAVEN_BUILDING_KEY, BANK_BUILDING_KEY } from './buildings'
import { teleportSpotForBuilding } from './houseVisit'

// Titik teleport aman buat satu entry directory:
// - THE HAVEN / Bank: spawn resmi di depan pintu utama menghadap gedung.
// - Rumah No. N: titik di depan kotak rumah (teleportSpotForBuilding),
//   divalidasi ada tanah, bukan air, bukan di dalam bangunan, dan lapang
//   dari tembok/batang. Kalau kandidat sisi gagal, coba gap lebih jauh,
//   terakhir titik jalan/darat terdekat dari pusat rumah (findSpawn).
// Return { x, y, z, yaw } atau null.
export function resolveTeleportSpawn({ buildingKey, havenSpawn, bankSpawn, visit = [], world }) {
  if (buildingKey === HAVEN_BUILDING_KEY) return havenSpawn || null
  if (buildingKey === BANK_BUILDING_KEY) return bankSpawn || null
  const target = visit.find((b) => b.key === buildingKey)
  if (!target || !world) return null
  const groundY = (x, z) => {
    if (world.isWaterXZ && world.isWaterXZ(x, z)) return null
    if (world.insideBuilding && world.insideBuilding(x, z)) return null
    const y = world.groundY(x, z, Infinity)
    if (y === null || y === undefined || !Number.isFinite(y)) return null
    if (world.clearanceAt && world.clearanceAt(x, z, 1.2) < 1.2) return null
    return y
  }
  for (const gap of [2.8, 4.5, 7]) {
    const spot = teleportSpotForBuilding(target, groundY, visit, gap)
    if (spot) return spot
  }
  const cx = (target.minX + target.maxX) / 2
  const cz = (target.minZ + target.maxZ) / 2
  const near = world.findSpawn(cx, cz)
  if (!near) return null
  return { ...near, yaw: Math.atan2(cx - near.x, cz - near.z) }
}
