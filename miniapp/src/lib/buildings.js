// Prefix nama node bangunan di file .glb (sama kayak yang dipakai TownMap3D).
// Ditaro di sini (bukan cuma di TownMap3D) supaya bisa dipakai bareng
// fitur search bangunan di App.jsx tanpa duplikasi string.
export const BUILDING_PREFIX = 'TPX_Buildings_'

// Bar THE HAVEN di distrik TERLARANG peta LPM: grupnya bernama
// TPX_Buildings_Haven (tanpa nomor, lihat lib/havenBar.js), jadi entry
// search-nya dibuat khusus di sini supaya bisa dicari pakai nama.
export const HAVEN_BUILDING_KEY = 'TPX_Buildings_Haven'

export const BANK_BUILDING_KEY = 'TPX_Buildings_Bank'

export function bankDirectoryEntry() {
  return {
    buildingKey: BANK_BUILDING_KEY,
    number: 0,
    name: 'RP TOWN BANK',
    emoji: '🏦',
    population: 0,
    isClaimed: false,
    sub: 'Bank · PUSAT KOTA',
    room: null,
  }
}

export function havenDirectoryEntry() {
  return {
    buildingKey: HAVEN_BUILDING_KEY,
    number: 0,
    name: 'THE HAVEN Bar & Lounge',
    emoji: '🍸',
    population: 0,
    isClaimed: false,
    sub: 'Bar · TERLARANG',
    room: null,
  }
}

// Ambil nomor urut bangunan dari nama node, contoh: "TPX_Buildings_12" -> 12.
// Dipakai buat urutan default (kalau population sama) & label placeholder.
export function buildingNumber(buildingKey) {
  const match = /(\d+)\s*$/.exec(buildingKey || '')
  return match ? Number(match[1]) : 0
}

// Label default buat bangunan yang belum punya room/nama custom.
// Nanti kalau bangunan sudah "disewa" user, ini akan diganti nama custom
// mereka (lewat rooms.name) — jadi placeholder ini cuma dipakai sementara.
export function placeholderBuildingLabel(buildingKey) {
  return `Bangunan ${buildingNumber(buildingKey)}`
}

// Gabungin daftar nomor node bangunan (hasil scan model 3D) dengan daftar
// room yang sudah ke-assign, jadi satu daftar "bangunan" yang seragam buat
// ditampilin di search bar — baik yang sudah punya room maupun yang belum.
// `opts.houseLabel(number)` / `opts.houseSub` (opsional): label & sub-label
// buat bangunan bernomor yang belum punya room. Dipakai peta LPM supaya
// rumahnya tampil sebagai "Rumah No. N" (bukan "Bangunan N") dan bisa
// dicari pakai nomor rumahnya.
export function buildBuildingDirectory(buildingKeys, roomsOnMap, opts = {}) {
  const roomByKey = {}
  roomsOnMap.forEach((r) => {
    if (r.building_key) roomByKey[r.building_key] = r
  })

  return buildingKeys
    .map((key) => {
      if (key === HAVEN_BUILDING_KEY) return havenDirectoryEntry()
      if (key === BANK_BUILDING_KEY) return bankDirectoryEntry()
      const room = roomByKey[key]
      if (room) {
        return {
          buildingKey: key,
          number: buildingNumber(key),
          name: room.name,
          emoji: room.emoji || '📍',
          population: room.occupantCount || 0,
          isClaimed: true,
          sub: null,
          room,
        }
      }
      const number = buildingNumber(key)
      return {
        buildingKey: key,
        number,
        name: opts.houseLabel ? opts.houseLabel(number) : placeholderBuildingLabel(key),
        emoji: opts.houseEmoji || '🏚️',
        population: 0,
        isClaimed: false,
        sub: opts.houseSub || null,
        room: null,
      }
    })
    .sort((a, b) => a.number - b.number)
}
