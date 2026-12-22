// Naikkan semua pohon di salinan scene mode jelajah.
// Tiap pohon = 1 grup TPX_Trees_tree_N berisi batang + tajuk, sumbu lokal
// Z-up, tanah di z = 0 dan batang tertanam sampai z = -1.
//  - tajuk digeser ke atas (bentuk/ukurannya tetap),
//  - batang dipanjangkan ke atas dengan dasar TETAP, jadi jangkar
//    ketinggian tanah & tabrakan batang (dibaca dari mesh ini) tetap akurat.
// Geometri dipakai bareng scene cache, jadi yang diubah cuma position/scale
// objek salinan -- geometri & scene asli gak tersentuh.
//
// PENTING (model terkompres meshopt + KHR_mesh_quantization, lpm.glb):
// gltfpack memecah node 'trunk'/'crown' jadi grup berisi mesh anak tanpa
// nama, dan mesh anak itu memegang transform kuantisasi (scale ~0,048,
// translation -19,-19,-1) sementara posisi vertex di geometri masih dalam
// satuan terkuantisasi (bbox tajuk min.z = 133, bukan ~5,4 m). Jadi:
//  - batang & tajuk dikelompokkan per grup pohon TPX_Trees_tree_N, BUKAN
//    per parent langsung (parent-nya sekarang beda: 'trunk' vs 'crown'),
//  - bbox dibaca dalam ruang lokal grup pohon lewat matriks relatif mesh,
//    bukan bbox geometri mentah + position (itu bikin tajuk terangkat
//    ~105 satuan lokal = ~190 m ke langit dan hilang dari pandangan),
//  - yang digeser/dipanjangkan node anak langsung grup pohon ('trunk' /
//    'crown'), transform kuantisasi di dalamnya tidak disentuh.

import * as THREE from 'three'

// Batang pohon = mesh kecil (24-32 vertex); tajuk = mesh besar (60-128 vertex).
const TRUNK_MAX_VERTS = 40

// Pohon di mode jelajah dibikin lebih tinggi supaya pandangan ke depan gak
// ketutup tajuk (di peta aslinya bagian bawah tajuk cuma ~1-7 m dari tanah).
// Ini HANYA berlaku di mode jelajah -- peta tampilan luar (TownMap3D) tidak
// disentuh karena pemanggil bekerja di salinan (clone) scene.
//   tinggi bawah tajuk baru = max(tinggi lama * TREE_RAISE_MULT, TREE_MIN_CLEARANCE)
// Mau lebih tinggi/rendah? Cukup ubah 2 angka ini.
export const TREE_RAISE_MULT = 1.8
export const TREE_MIN_CLEARANCE = 8 // meter dari tanah ke bawah tajuk (ruang lokal pohon)

const TREE_GROUP_RE = /^TPX_Trees_tree_\d+$/

function inTreeGroup(obj) {
  for (let o = obj; o; o = o.parent) {
    if ((o.name || '').startsWith('TPX_Trees')) return true
  }
  return false
}

// Bbox mesh dalam ruang lokal grup pohonnya (sumbu Z-up, satuan pohon).
function localBox(tree, mesh) {
  if (!mesh.geometry.boundingBox) mesh.geometry.computeBoundingBox()
  mesh.updateWorldMatrix(true, false)
  const rel = new THREE.Matrix4()
    .copy(tree.matrixWorld)
    .invert()
    .multiply(mesh.matrixWorld)
  return mesh.geometry.boundingBox.clone().applyMatrix4(rel)
}

export function raiseTrees(root) {
  root.updateMatrixWorld(true)
  const groups = new Map() // grup pohon -> { tree, trunk: {mesh,node}, crown: {mesh,node} }
  root.traverse((obj) => {
    if (!obj.isMesh || !obj.geometry || !obj.parent || !inTreeGroup(obj)) return
    // Grup pohon = leluhur TPX_Trees_tree_N terdekat; node = anak langsung
    // grup itu yang memuat mesh ini (mesh itu sendiri di model lama, grup
    // 'trunk'/'crown' di model terkompres). Tanpa grup pohon, pakai parent
    // langsung seperti perilaku lama.
    let tree = null
    let node = obj
    for (let o = obj.parent; o; o = o.parent) {
      if (TREE_GROUP_RE.test(o.name || '')) {
        tree = o
        break
      }
      node = o
    }
    if (!tree) {
      tree = obj.parent
      node = obj
    }
    const count = obj.geometry.getAttribute('position')?.count || 0
    let g = groups.get(tree)
    if (!g) {
      g = { tree }
      groups.set(tree, g)
    }
    if (count > TRUNK_MAX_VERTS) g.crown = { mesh: obj, node }
    else g.trunk = { mesh: obj, node }
  })

  let raised = 0
  for (const { tree, trunk, crown } of groups.values()) {
    if (!crown) continue
    const bottom = localBox(tree, crown.mesh).min.z
    const newBottom = Math.max(bottom * TREE_RAISE_MULT, TREE_MIN_CLEARANCE)
    const lift = newBottom - bottom
    if (lift <= 0) continue

    crown.node.position.z += lift
    raised++

    if (trunk) {
      const tb = localBox(tree, trunk.mesh)
      const baseZ = tb.min.z // ~ -1 (dasar batang)
      const topZ = tb.max.z
      if (topZ <= baseZ) continue
      const k = (topZ + lift - baseZ) / (topZ - baseZ)
      // Petakan z -> baseZ + k*(z - baseZ): dasar tetap, puncak ikut naik.
      trunk.node.scale.z *= k
      trunk.node.position.z = baseZ + k * (trunk.node.position.z - baseZ)
    }
  }
  root.updateMatrixWorld(true)
  return raised
}
