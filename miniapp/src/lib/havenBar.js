// Bar THE HAVEN di distrik TERLARANG peta LPM.
//
// Modelnya port dari model yang sudah disetujui user
// (~/workspace/rp-town/bar-the-haven/index.html): eksterior + interior dua
// lantai, tangga luar kanan ke balkon/pintu VIP, tangga dalam ke lantai 2.
// Di sini model dipasang ke scene peta LPM (frame lokal GLB: x timur,
// y selatan, z atas) menggantikan bangunan oranye nomor 12 di TERLARANG, lengkap
// dengan collider dinding, lantai pijak (walkFloor) buat tangga/balkon, dan
// pintu geser yang membuka saat pemain mendekat (updateHavenDoors).
//
// Koordinat model bar: Y ke atas, depan bangunan +z, skala root
// (1.25, 1.12, 1.25) seperti model aslinya. Update 22 Des 2026 malam:
// tapak diperlebar dari 18x12,5 menjadi 20,8x14,9 satuan model
// (26x18,625 m di dunia) dan tiap lantai ditinggikan 1,5 m dunia;
// ukuran furnitur sengaja tidak diubah, ruang ekstra dipakai buat jalur
// lewat, keliling meja biliar, WC, dan dapur. Update 23 Des 2026:
// dapur + toilet umum lantai 1 dilebarkan tepat 4 m dunia (3,2 satuan
// model) ke belakang (-z) sebagai annex satu lantai selebar dapur+toilet
// saja (x -10,4..4,8, z -10,65..-7,45); ruang utama, panggung, tangga,
// VIP, dan rooftop tidak berubah. Tapak maksimum sekarang 26x22,625 m. Wrapper TPX_Buildings_Haven
// memutar model ke frame lokal GLB dengan depan menghadap -x (barat, ke
// arah ujung jalan minor terdekat di barat F12): model (x, y, z) -> lokal
// (PX - 1.25z, PY - 1.25x, BASE + 1.12y). Parkir & pintu utama jadi di sisi
// barat bangunan, menghadap jalan itu; tangga luar di sisi utara.
// Nama grup sengaja TPX_Buildings_* supaya extractWorldData di TownWalk
// mengambil collider-nya sebagai dinding bangunan, tapi tanpa nomor supaya
// tidak memicu pop-up "Masuki rumah" — pemain jalan masuk langsung lewat
// pintu gesernya.

import * as THREE from 'three'

// Titik kotak fasilitas nomor 12 (node TPX_Buildings_F12, bangunan
// oranye/merah di lingkaran user) di peta LPM baru (gugusan 7 pulau,
// tata letak tetap LpmFixedLayout): sisi timur pulau TERLARANG, daratan
// +3,2 m di atas air. Di sekitarnya tidak ada rumah warga (yang terdekat
// >300 m), jadi mengganti kotak F12 saja tidak menghilangkan rumah apa pun.
// Jalan terdekat adalah ujung jalan minor ~50 m di barat-barat daya titik
// ini, makanya depan bangunan diarahkan ke barat (lihat di atas).
export const HAVEN_PLOT = { x: 652.34, y: 292.52, base: 3.2 }
const SX = 1.25
const SY = 1.12
// Dimensi model (sebelum skala root) dan dunia (meter). Tinggi lantai 1
// diukur ke dek lantai 2, tinggi lantai 2 ke sisi bawah slab atap.
export const HAVEN_LAYOUT = {
  model: { halfWidth: 10.4, halfDepth: 7.45, annexDepth: 3.2, annexBackZ: -10.65, annexEastX: 4.8, l1Height: 5.34, l2DeckY: 5.75, l2Height: 4.89, roofTopY: 10.98 },
  world: {
    width: 20.8 * SX,
    depth: (7.45 + 10.65) * SX,
    mainDepth: 14.9 * SX,
    annexDepth: 3.2 * SX,
    l1Height: 5.34 * SY,
    l2Height: 4.89 * SY,
    totalHeight: 10.98 * SY,
  },
}

// Presisi duduk (screenshot HP user 23 Des 2026, semua kursi & sofa):
// pose akhir SitDown karakter Quaternius (skala tinggi 1,75 m, diukur dari
// tulang Hips/UpperLeg/LowerLeg/Foot di file .glb) menaruh pinggul hanya
// 0,30 m di atas root dan 0,22 m di belakang root, underside pantat/paha
// ~0,22 m di atas root, betis vertikal di root. Rumus lama root =
// permukaan dudukan - 0,48 membuat pinggul 0,18 m DI BAWAH permukaan,
// makanya badan tenggelam terpotong di sofa/kursi/stool. Root sekarang
// permukaan - 0,22 (pantat tepat menyentuh dudukan), dan root digeser ke
// depan per tipe supaya pinggul di atas dudukan dan betis tidak masuk ke
// badan sofa/bangku yang dalam (sofa 1,19 m, paha karakter cuma 0,23 m,
// jadi duduknya di tepi depan dudukan seperti anak kecil di sofa besar).
export const HAVEN_SEAT_POSE = {
  hipsAboveRoot: 0.30,
  hipsBehindRoot: 0.22,
  buttAboveRoot: 0.22,
  rootDrop: 0.22,
  shinRadius: 0.06,
  torsoBack: 0.16,
  halfBodyWidth: 0.25,
  forwardByKind: { sofa: 0.57, rooftop: 0.60, booth: 0.44, kursi: 0.18, stool: 0.22 },
}

function buildHavenModel() {
// ---------- procedural textures ----------
function canvasTex(w,h,draw,rx,ry){
  const c=document.createElement('canvas'); c.width=w; c.height=h;
  draw(c.getContext('2d'),w,h);
  const t=new THREE.CanvasTexture(c);
  t.wrapS=t.wrapT=THREE.RepeatWrapping; t.repeat.set(rx||1,ry||1);
  t.colorSpace=THREE.SRGBColorSpace; t.anisotropy=4; return t;
}
const brickTex = canvasTex(512,512,(g,w,h)=>{
  g.fillStyle='#5d4034'; g.fillRect(0,0,w,h);
  const bh=21,bw=64;
  for(let y=0,row=0;y<h;y+=bh,row++){
    for(let x=-bw;x<w+bw;x+=bw){
      const ox=(row%2)*bw/2, r=Math.random();
      const tone=88+r*32;
      g.fillStyle=`rgb(${tone+20},${tone*0.6|0},${tone*0.48|0})`;
      g.fillRect(x+ox+2,y+2,bw-4,bh-4);
      g.fillStyle='rgba(0,0,0,.13)'; g.fillRect(x+ox+2,y+bh-6,bw-4,3);
      g.fillStyle='rgba(255,220,190,.07)'; g.fillRect(x+ox+2,y+2,bw-4,3);
    }
  }
},3,1.4);
const woodVTex = canvasTex(512,512,(g,w,h)=>{
  g.fillStyle='#4a3220'; g.fillRect(0,0,w,h);
  for(let x=0;x<w;x+=26){
    const t=78+Math.random()*38;
    g.fillStyle=`rgb(${t+34},${t*0.72|0},${t*0.45|0})`; g.fillRect(x+2,0,22,h);
    g.fillStyle='rgba(0,0,0,.35)'; g.fillRect(x,0,2,h);
    g.strokeStyle='rgba(40,22,10,.35)';
    for(let i=0;i<5;i++){ g.beginPath(); const gx=x+4+Math.random()*18;
      g.moveTo(gx,0); g.bezierCurveTo(gx+3,h*.33,gx-3,h*.66,gx,h); g.stroke(); }
  }
},2.2,1);
const woodHTex = canvasTex(512,512,(g,w,h)=>{
  g.fillStyle='#54381f'; g.fillRect(0,0,w,h);
  for(let y=0;y<h;y+=34){
    const t=88+Math.random()*40;
    g.fillStyle=`rgb(${t+36},${t*0.7|0},${t*0.42|0})`; g.fillRect(0,y+2,w,30);
    g.fillStyle='rgba(0,0,0,.4)'; g.fillRect(0,y,w,2);
  }
},1.6,1.6);
const deckTex = canvasTex(512,512,(g,w,h)=>{
  g.fillStyle='#7a6a58'; g.fillRect(0,0,w,h);
  for(let y=0;y<h;y+=42){
    const t=112+Math.random()*26;
    g.fillStyle=`rgb(${t+14},${t*0.88|0},${t*0.7|0})`; g.fillRect(0,y+2,w,38);
    g.fillStyle='rgba(30,22,16,.55)'; g.fillRect(0,y,w,2);
  }
},4,3);
const concreteTex = canvasTex(512,512,(g,w,h)=>{
  g.fillStyle='#75726e'; g.fillRect(0,0,w,h);
  for(let i=0;i<9000;i++){ const t=96+Math.random()*36;
    g.fillStyle=`rgba(${t},${t},${t-4},.5)`; g.fillRect(Math.random()*w,Math.random()*h,2,2); }
  g.strokeStyle='rgba(40,40,42,.65)'; g.lineWidth=3;
  g.strokeRect(0,0,w,h); g.beginPath(); g.moveTo(w/2,0); g.lineTo(w/2,h); g.stroke();
},6,4);
const asphaltTex = canvasTex(512,512,(g,w,h)=>{
  g.fillStyle='#333338'; g.fillRect(0,0,w,h);
  for(let i=0;i<12000;i++){ const t=42+Math.random()*38;
    g.fillStyle=`rgba(${t},${t},${t+5},.6)`; g.fillRect(Math.random()*w,Math.random()*h,2,2); }
},5,3);

// neon sign texture (transparent, glowing text + rounded border)
function neonTex(lines, w, h){
  const c=document.createElement('canvas'); c.width=w; c.height=h;
  const g=c.getContext('2d');
  g.clearRect(0,0,w,h);
  g.strokeStyle='#39e6ff'; g.lineWidth=7; g.shadowColor='#19c8ff'; g.shadowBlur=26;
  const r=34, x=16,y=16,ww=w-32,hh=h-32;
  g.beginPath();
  g.moveTo(x+r,y); g.lineTo(x+ww-r,y); g.arcTo(x+ww,y,x+ww,y+r,r);
  g.lineTo(x+ww,y+hh-r); g.arcTo(x+ww,y+hh,x+ww-r,y+hh,r);
  g.lineTo(x+r,y+hh); g.arcTo(x,y+hh,x,y+hh-r,r);
  g.lineTo(x,y+r); g.arcTo(x,y,x+r,y,r); g.closePath(); g.stroke(); g.stroke();
  g.textAlign='center'; g.textBaseline='middle';
  lines.forEach(L=>{
    g.font=`700 ${L.size}px Arial, Helvetica, sans-serif`;
    g.shadowColor=L.color; g.shadowBlur=30;
    g.strokeStyle=L.color; g.lineWidth=3.2;
    g.strokeText(L.text, w/2, L.y);
    g.shadowBlur=14; g.strokeText(L.text, w/2, L.y);
    g.fillStyle='rgba(255,255,255,.92)'; g.shadowBlur=6;
    g.font=`700 ${L.size}px Arial, Helvetica, sans-serif`;
    g.globalAlpha=.55; g.fillText(L.text, w/2, L.y); g.globalAlpha=1;
  });
  const t=new THREE.CanvasTexture(c); t.colorSpace=THREE.SRGBColorSpace; t.anisotropy=8; return t;
}

// ---------- materials ----------
const M = {
  brick:  new THREE.MeshStandardMaterial({map:brickTex, roughness:.92}),
  dark:   new THREE.MeshStandardMaterial({color:0x232326, roughness:.72, metalness:.25}),
  darker: new THREE.MeshStandardMaterial({color:0x161618, roughness:.6, metalness:.4}),
  woodV:  new THREE.MeshStandardMaterial({map:woodVTex, roughness:.85}),
  woodH:  new THREE.MeshStandardMaterial({map:woodHTex, roughness:.85}),
  woodBeam:new THREE.MeshStandardMaterial({color:0x4a3018, roughness:.9}),
  deck:   new THREE.MeshStandardMaterial({map:deckTex, roughness:.9}),
  concrete:new THREE.MeshStandardMaterial({map:concreteTex, roughness:.96}),
  asphalt:new THREE.MeshStandardMaterial({map:asphaltTex, roughness:.98}),
  steel:  new THREE.MeshStandardMaterial({color:0x2b2b2e, roughness:.45, metalness:.75}),
  roof:   new THREE.MeshStandardMaterial({color:0x3a3a3e, roughness:.95}),
  glass:  new THREE.MeshPhysicalMaterial({color:0x9fc4d8, roughness:.08, metalness:0, transparent:true, opacity:.22}),
  railGlass:new THREE.MeshPhysicalMaterial({color:0xbfe0ea, roughness:.1, transparent:true, opacity:.28}),
  green:  new THREE.MeshStandardMaterial({color:0x1e4526, roughness:1}),
  green2: new THREE.MeshStandardMaterial({color:0x2b5c30, roughness:1}),
  planter:new THREE.MeshStandardMaterial({color:0x5c4632, roughness:.95}),
  potGrey:new THREE.MeshStandardMaterial({color:0x62626a, roughness:.9}),
  tableTop:new THREE.MeshStandardMaterial({color:0x8a6238, roughness:.8}),
  chair:  new THREE.MeshStandardMaterial({color:0x3c3c40, roughness:.55, metalness:.5}),
  neonPurple:new THREE.MeshBasicMaterial({color:0xe04dff,toneMapped:false}),
  neonCyan:new THREE.MeshBasicMaterial({color:0x39e6ff}),
  bulb:new THREE.MeshBasicMaterial({color:0xffd9a0,toneMapped:false}),
  wire:new THREE.MeshBasicMaterial({color:0x111111}),
  white:new THREE.MeshStandardMaterial({color:0xd8d8d8, roughness:.9}),
  brickIn:new THREE.MeshStandardMaterial({map:brickTex, color:0xc09a84, roughness:.95}),
  plaster:new THREE.MeshStandardMaterial({color:0x3a2f26, roughness:.95}),
  burgundy:new THREE.MeshStandardMaterial({color:0x380d18, roughness:.95}),
  rug:new THREE.MeshStandardMaterial({color:0x38141e, roughness:1}),
  leather:new THREE.MeshStandardMaterial({color:0x63391e, roughness:.8}),
  counterWood:new THREE.MeshStandardMaterial({map:woodHTex, color:0x8f653c, roughness:.75}),
  stoneTop:new THREE.MeshStandardMaterial({color:0x2e2c2e, roughness:.35, metalness:.15}),
  brass:new THREE.MeshStandardMaterial({color:0xc9a24d, roughness:.3, metalness:.85}),
  felt:new THREE.MeshStandardMaterial({color:0x1f7a4d, roughness:1}),
  cream:new THREE.MeshStandardMaterial({color:0xd9c9b4, roughness:.6}),
  ceilMat:new THREE.MeshStandardMaterial({color:0x2a2726, roughness:1}),
  floorIn:new THREE.MeshStandardMaterial({map:concreteTex, color:0x77685a, roughness:.9}),
  tile:new THREE.MeshStandardMaterial({color:0x8fa3a8, roughness:.5}),
  screen:new THREE.MeshBasicMaterial({color:0x14455c,toneMapped:false}),
  cyanGlow:new THREE.MeshBasicMaterial({color:0x39e6ff,toneMapped:false})
};

const root = new THREE.Group();
root.scale.set(1.25,1.12,1.25); // building enlarged so the interior fits comfortably
const gFront1=new THREE.Group(), gUpper=new THREE.Group(), gFront2=new THREE.Group(),
      gRoof=new THREE.Group(), gCeil1=new THREE.Group(), gIn1=new THREE.Group(), gIn2=new THREE.Group();
root.add(gFront1,gUpper,gFront2,gRoof,gCeil1,gIn1); gUpper.add(gIn2);
let PARENT=root;
// Registri titik duduk + kotak furnitur (koordinat model). Diisi helper
// furnitur di bawah supaya tidak ada sofa/kursi bersandar/stool yang
// terlewat; kotak furnitur dipakai tes untuk memastikan tidak ada yang
// bertumpuk dan keliling biliar bebas.
const SEATS = []
const FURNITURE = []
const MENU_TABLES = []
let menuSeq = 0
let seatSeq = 0
function registerFurniture(label, x, z, w, d, yBase = 0, ry = 0) {
  const c = Math.abs(Math.cos(ry || 0)), sn = Math.abs(Math.sin(ry || 0))
  const hw = (w * c + d * sn) / 2, hd = (w * sn + d * c) / 2
  FURNITURE.push({ label, x1: x - hw, x2: x + hw, z1: z - hd, z2: z + hd, yBase })
}
// opts (satuan model): kind buat geser root per tipe, back/front = jarak
// titik duduk ke tepi belakang/depan permukaan dudukan, baseFront = jarak
// ke muka badan furniture yang solid sampai lantai (betis harus di depan
// itu), side = jarak ke sandaran tangan/tepi samping terdekat.
const SEAT_GEOM_DEFAULT = {
  sofa: { back: 0.35, front: 0.35, baseFront: 0.395, side: 0.3 },
  kursi: { back: 0.17, front: 0.22, baseFront: 0, side: 0.23 },
  stool: { back: 0.21, front: 0.21, baseFront: 0, side: 0.21 },
}
function addSeat(label, type, x, y, z, ry, seatH, exitRy = ry, exitDist = 0.9, opts = {}) {
  SEATS.push({
    id: `haven-seat-${++seatSeq}`,
    label, type, kind: opts.kind || type, x, y, z, ry, seatH,
    geom: { ...SEAT_GEOM_DEFAULT[type], ...opts },
    exitX: x + Math.sin(exitRy) * exitDist,
    exitZ: z + Math.cos(exitRy) * exitDist,
  })
}
function rotatedOffset(x, z, ry, ox, oz) {
  const c = Math.cos(ry || 0), sn = Math.sin(ry || 0)
  return [x + ox * c + oz * sn, z - ox * sn + oz * c]
}
// Buku menu 3D di semua meja pelanggan (user 23 Des 2026): sampul
// burgundy bertuliskan MENU, geometri/material/tekstur bersama biar
// ringan di HP mid-end. Meja biliar TIDAK diberi buku. Klik meja di
// TownWalk menyembunyikan buku meja itu dan menganimasikan buku pegang
// ke tangan karakter; meja lain bukunya tetap ada.
const menuCoverTex = canvasTex(256,340,(g,w,h)=>{
  g.fillStyle='#380d18'; g.fillRect(0,0,w,h);
  g.strokeStyle='#c9a24d'; g.lineWidth=6; g.strokeRect(14,14,w-28,h-28);
  g.fillStyle='#c9a24d'; g.textAlign='center';
  g.font='700 44px Arial, sans-serif'; g.fillText('MENU',w/2,120);
  g.font='700 25px Arial, sans-serif'; g.fillText('THE HAVEN',w/2,175);
  g.font='400 21px Arial, sans-serif'; g.fillText('BAR & LOUNGE',w/2,212);
  g.beginPath(); g.moveTo(58,252); g.lineTo(w-58,252); g.stroke();
},1,1);
const menuCoverMat = new THREE.MeshStandardMaterial({color:0x380d18, roughness:.65});
const menuPagesMat = new THREE.MeshStandardMaterial({color:0xf2e7cf, roughness:.9});
const menuTopMat = new THREE.MeshStandardMaterial({map:menuCoverTex, roughness:.65});
const menuCoverGeo = new THREE.BoxGeometry(0.34,0.035,0.46);
const menuPagesGeo = new THREE.BoxGeometry(0.315,0.026,0.435);
const menuTopGeo = new THREE.PlaneGeometry(0.34,0.46);
function addMenuBook(parent,label,lx,ly,lz,ry,mx,my,mz,floorY){
  const id = `haven-menu-${++menuSeq}`;
  const g = new THREE.Group();
  g.position.set(lx,ly,lz); g.rotation.y = ry || 0;
  g.name = 'HavenMenuBook'; g.userData.havenMenuBookId = id;
  const cover = new THREE.Mesh(menuCoverGeo, menuCoverMat); cover.castShadow = true; g.add(cover);
  const pages = new THREE.Mesh(menuPagesGeo, menuPagesMat); pages.position.set(0.012,0.004,0); g.add(pages);
  const top = new THREE.Mesh(menuTopGeo, menuTopMat);
  top.rotation.x = -Math.PI/2; top.position.y = 0.019; g.add(top);
  (parent || PARENT).add(g);
  MENU_TABLES.push({ id, label, x: mx, y: my, z: mz, ry: ry || 0, floorY });
  return g;
}
function box(w,h,d,mat,x,y,z,parent){
  const m=new THREE.Mesh(new THREE.BoxGeometry(w,h,d),mat);
  m.position.set(x,y,z); m.castShadow=true; m.receiveShadow=true;
  (parent||PARENT).add(m); return m;
}
function plane(w,h,mat,x,y,z,ry,parent){
  const m=new THREE.Mesh(new THREE.PlaneGeometry(w,h),mat);
  m.position.set(x,y,z); if(ry)m.rotation.y=ry;
  m.receiveShadow=true; (parent||PARENT).add(m); return m;
}


// ---------- sliding doors (open on approach, see updateHavenDoors) ----------
const DOORS=[];
function slidingLeaf(id,parent,x,y,z,slideX,slideZ,center){
  const g=new THREE.Group(); g.position.set(x,y,z); g.name='HavenDoor_'+id; parent.add(g);
  DOORS.push({id,leaf:g,closedX:x,closedZ:z,slideX,slideZ,center,t:0,target:0});
  return g;
}
function glassLeaf(id,parent,x,y,z,w,h,slideX,center,mat){
  const g=slidingLeaf(id,parent,x,y,z,slideX,0,center);
  plane(w,h,mat,0,h/2+0.08,0,0,g);
  box(w,0.09,0.08,M.darker,0,h+0.1,0,g);
  box(w,0.3,0.05,M.darker,0,0.17,0.01,g);
  box(0.07,h,0.08,M.darker,-w/2+0.035,h/2+0.08,0,g);
  box(0.07,h,0.08,M.darker, w/2-0.035,h/2+0.08,0,g);
  const hx=(slideX<0?1:-1)*(w/2-0.16);
  box(0.045,0.85,0.045,M.steel,hx,1.15,0.12,g);
  box(0.04,0.04,0.12,M.steel,hx,1.5,0.06,g);
  box(0.04,0.04,0.12,M.steel,hx,0.8,0.06,g);
  return g;
}
function solidLeaf(id,parent,x,y,z,w,h,slideX,slideZ,center,mat,alongZ){
  const g=slidingLeaf(id,parent,x,y,z,slideX,slideZ,center);
  if(alongZ){
    box(0.08,h,w,mat,0,h/2,0,g);
    box(0.1,0.5,0.05,M.brass,0.09,1.02,w/2-0.14,g);
  }else{
    box(w,h,0.08,mat,0,h/2,0,g);
    box(0.05,0.5,0.1,M.brass,(slideX<0?1:-1)*(w/2-0.14),1.02,0.09,g);
  }
  return g;
}

// ---------- interior helpers ----------
function ibox(w,h,d,mat,x,y,z,parent){
  const m=box(w,h,d,mat,x,y,z,parent||PARENT); m.castShadow=false; return m;
}
function cyl(rt,rb,h,mat,x,y,z,parent,seg){
  const m=new THREE.Mesh(new THREE.CylinderGeometry(rt,rb,h,seg||14),mat);
  m.position.set(x,y,z); m.receiveShadow=true; (parent||PARENT).add(m); return m;
}
const BOTTLE_COLORS=[0xb97a30,0x8a5a24,0x4a6b35,0x7a2e2e,0xc9a24d,0x3a5a6b,0xd8cfc0];
const bottleSets={root:[],upper:[],in1:[],in2:[]};
let _seed=1234567; function rnd(){ _seed=(_seed*16807)%2147483647; return _seed/2147483647; }
// bottle shelf unit facing +z (rotate with ry); bottles instanced per visibility group
function shelfUnit(parent,setKey,x,yBase,z,w,h,levels,ry){
  const g=new THREE.Group(); g.position.set(x,yBase,z); g.rotation.y=ry||0; parent.add(g);
  ibox(w,h,0.09,M.woodBeam,0,h/2,-0.17,g);
  ibox(0.09,h,0.4,M.woodBeam,-w/2+0.045,h/2,0,g);
  ibox(0.09,h,0.4,M.woodBeam, w/2-0.045,h/2,0,g);
  ibox(w,0.09,0.42,M.woodBeam,0,h-0.045,0,g);
  const cos=Math.cos(ry||0), sin=Math.sin(ry||0);
  for(let l=0;l<levels;l++){
    const sy=0.55+l*(h-0.85)/Math.max(1,levels-1);
    ibox(w-0.1,0.06,0.38,M.woodH,0,sy,0,g);
    const strip=ibox(w-0.2,0.035,0.03,M.bulb,0,sy+0.42,0.16,g); strip.castShadow=false;
    for(let bx=-w/2+0.32;bx<w/2-0.25;bx+=0.21){
      if(rnd()<0.14) continue;
      const lz=(rnd()-0.5)*0.12;
      bottleSets[setKey].push([x+bx*cos+lz*sin, yBase+sy+0.03, z-bx*sin+lz*cos,
        BOTTLE_COLORS[(rnd()*7)|0], 0.8+rnd()*0.45]);
    }
  }
  return g;
}
function buildBottles(){
  const geo=new THREE.CylinderGeometry(0.048,0.055,0.34,8); geo.translate(0,0.17,0);
  const mat=new THREE.MeshStandardMaterial({roughness:.25,metalness:.1});
  const parents={root:root,upper:gUpper,in1:gIn1,in2:gIn2};
  const dummy=new THREE.Object3D(), col=new THREE.Color();
  Object.keys(bottleSets).forEach(k=>{
    const list=bottleSets[k]; if(!list.length) return;
    const im=new THREE.InstancedMesh(geo,mat,list.length);
    list.forEach((b,i)=>{
      dummy.position.set(b[0],b[1],b[2]); dummy.scale.set(1,b[4],1);
      dummy.rotation.set(0,0,0); dummy.updateMatrix();
      im.setMatrixAt(i,dummy.matrix); im.setColorAt(i,col.setHex(b[3]));
    });
    if(im.instanceColor) im.instanceColor.needsUpdate=true;
    parents[k].add(im);
  });
}
function pendant(parent,x,yTop,yShade,z,r){
  cyl(0.012,0.012,yTop-yShade,M.darker,x,(yTop+yShade)/2,z,parent,6);
  const shade=new THREE.Mesh(new THREE.CylinderGeometry(0.045,r||0.18,0.22,16,1,true),
    new THREE.MeshStandardMaterial({color:0x232326,roughness:.5,metalness:.6,side:THREE.DoubleSide}));
  shade.position.set(x,yShade,z); parent.add(shade);
  const b=new THREE.Mesh(new THREE.SphereGeometry(0.05,10,8),M.bulb);
  b.position.set(x,yShade-0.08,z); parent.add(b);
}
function sofaIn(parent,x,y,z,ry,len,mat,label='Sofa',exitDist=1.05){
  const g=new THREE.Group(); g.position.set(x,y,z); g.rotation.y=ry; parent.add(g);
  registerFurniture(label,x,z,len,0.95,y,ry);
  const seatCount=Math.max(2,Math.round((len-0.7)/0.8));
  for(let i=0;i<seatCount;i++){
    const ox=seatCount===1?0:-((len-1.0)/2)+(len-1.0)*i/(seatCount-1);
    const [sx,sz]=rotatedOffset(x,z,ry,ox,0.08);
    addSeat(label,'sofa',sx,y,sz,ry,0.65,ry,exitDist,{side:(len/2-0.28)-Math.abs(ox)});
  }
  ibox(len,0.42,0.95,mat,0,0.32,0,g);
  ibox(len,0.72,0.26,mat,0,0.72,-0.4,g);
  ibox(0.28,0.62,0.95,mat,-len/2+0.14,0.52,0,g);
  ibox(0.28,0.62,0.95,mat, len/2-0.14,0.52,0,g);
  const n=Math.max(2,Math.round(len/0.85));
  for(let i=0;i<n;i++) ibox(len/n-0.07,0.14,0.8,mat,-len/2+len*(i+0.5)/n,0.58,0.03,g);
  return g;
}
function chairIn(parent,x,y,z,ry,label='Kursi'){
  const g=new THREE.Group(); g.position.set(x,y,z); g.rotation.y=ry; parent.add(g);
  registerFurniture(label,x,z,0.5,0.5,y,ry);
  addSeat(label,'kursi',x,y,z,ry,0.49,ry+Math.PI,0.85);
  ibox(0.46,0.06,0.44,M.leather,0,0.46,0,g);
  ibox(0.46,0.52,0.06,M.leather,0,0.76,-0.2,g);
  [[-0.19,-0.18],[0.19,-0.18],[-0.19,0.18],[0.19,0.18]].forEach(l=>ibox(0.05,0.46,0.05,M.steel,l[0],0.23,l[1],g));
}
function doorLeaf(parent,yBase,x,z,w,open,alongZ,id){
  // sliding version: leaf covers the gap, slides sideways over the wall
  if(alongZ){
    solidLeaf(id,parent,x-0.08,yBase,z+w/2,Math.abs(w),2.3,0,-Math.abs(w)-0.08,[x,yBase+1.2,z+w/2],M.woodH,true);
  }else{
    const cx=x+w/2;
    solidLeaf(id,parent,cx,yBase,z+0.08,Math.abs(w),2.3,(w>0?-1:1)*(Math.abs(w)+0.08),0,[cx,yBase+1.2,z],M.woodH,false);
  }
}
function wcUnit(parent,x,y,z,ry){
  const g=new THREE.Group(); g.position.set(x,y,z); g.rotation.y=ry||0; parent.add(g);
  ibox(0.46,0.55,0.18,M.cream,0,0.72,-0.3,g);
  cyl(0.21,0.15,0.42,M.cream,0,0.21,0.02,g,14);
  cyl(0.24,0.24,0.06,M.white,0,0.45,0.02,g,14);
}
function sinkUnit(parent,x,y,z,w,ry){
  const g=new THREE.Group(); g.position.set(x,y,z); g.rotation.y=ry||0; parent.add(g);
  ibox(w,0.82,0.52,M.counterWood,0,0.41,0,g);
  ibox(w+0.06,0.05,0.58,M.stoneTop,0,0.85,0,g);
  const n=Math.max(1,Math.round(w/0.75));
  for(let i=0;i<n;i++){
    const bx=-w/2+w*(i+0.5)/n;
    cyl(0.19,0.13,0.13,M.cream,bx,0.9,0,g,14);
    cyl(0.025,0.025,0.24,M.brass,bx,1.0,-0.2,g,8);
  }
  const mir=plane(w*0.9,0.85,new THREE.MeshStandardMaterial({color:0xaac4cc,roughness:.08,metalness:.8}),0,1.55,-0.27,0,g);
  mir.castShadow=false;
}
function counter2(w,d,x,z){ // mini-bar counter on L2 floor
  ibox(w,0.98,d,M.counterWood,x,L2Y+0.49,z,gIn2);
  ibox(w+0.22,0.08,d+0.22,M.stoneTop,x,L2Y+1.02,z,gIn2);
  const strip=ibox(0.03,0.045,d*0.92,M.bulb,x-w/2-0.02,L2Y+0.25,z,gIn2); strip.castShadow=false;
}
const INT_LIGHTS=[];
function addIntLight(color,x,y,z,day,night,dist,parent){
  const l=new THREE.PointLight(color,night*16,dist);
  l.position.set(x,y,z); l.userData={d:day,n:night};
  parent.add(l); INT_LIGHTS.push(l); return l;
}

// ---------- dimensi baru: tapak 20,8 x 14,9, lantai +1,5 m dunia ----------
const HW = HAVEN_LAYOUT.model.halfWidth      // x -10,4..10,4 (26 m)
const HD = HAVEN_LAYOUT.model.halfDepth      // z -7,45..7,45 (18,625 m)
const BZ = HAVEN_LAYOUT.model.annexBackZ     // dinding belakang annex dapur/toilet, z -10,65
const AX = HAVEN_LAYOUT.model.annexEastX     // tepi timur annex, x 4,8 (sekat dapur/panggung)
const L1H = HAVEN_LAYOUT.model.l1Height      // 5,34 model = 5,98 m
const L2Y = HAVEN_LAYOUT.model.l2DeckY       // dek lantai 2, 5,75 model
const L2H = HAVEN_LAYOUT.model.l2Height      // 4,89 model = 5,48 m
const L2F = L2Y + 0.045                      // permukaan lantai VIP

// ---------- site: teras barat, trotoar depan, parkir ----------
const groundMat = new THREE.MeshStandardMaterial({color:0x4a4442, roughness:1});
const plot = box(38,0.1,32.5,groundMat,-2,-0.05,0.75); plot.castShadow=false;
const terrace=box(8.6,0.14,15.8,M.deck,-14.9,0.07,0); terrace.castShadow=false;
const walk=box(31,0.14,2.2,M.concrete,-1,0.07,8.65); walk.castShadow=false;
const parking=box(17,0.12,6.2,M.asphalt,-1,0.06,13.1); parking.castShadow=false;
for(let i=0;i<6;i++){ const ln=box(0.14,0.02,5.4,M.white,-8+i*2.8,0.13,13.1); ln.castShadow=false; }
const curb=box(17,0.16,0.3,M.concrete,-1,0.08,16.35); curb.castShadow=false;
const backWalk=box(17.5,0.14,1.7,M.concrete,-2.8,0.07,-11.65); backWalk.castShadow=false;

// ---------- cangkang lantai 1 (dinding belakang & kanan polos penuh) ----------
box(HW-AX,L1H,0.25,M.brick,(AX+HW)/2,L1H/2,-HD+0.13);       // belakang timur annex: tanpa pintu EXIT
box(0.25,L1H,HD*2,M.brick,HW-0.13,L1H/2,0);                  // kanan: tanpa pintu staf bawah tangga
box(0.25,L1H,8.45,M.brick,-HW+0.13,L1H/2,-6.425);            // kiri belakang + annex (z -10,65..-2,2)
// annex dapur/toilet: dinding belakang baru + pipi timur, bata sama,
// jendela tinggi buram buat cahaya toilet (barat) dan dapur (tengah)
box(AX+HW,L1H,0.25,M.brick,(AX-HW)/2,L1H/2,BZ+0.13);
const annexD = -BZ-HD; box(0.25,L1H,annexD,M.brick,AX-0.13,L1H/2,(BZ-HD)/2); // z -10,65..-7,45
box(AX+HW+0.16,0.22,0.34,M.dark,(AX-HW)/2,L1H-0.11,BZ+0.1);
box(0.34,0.22,annexD+0.16,M.dark,AX-0.1,L1H-0.11,(BZ-HD)/2);
[[-8.4],[-4.6],[-0.8],[3.0]].forEach(([x])=>{
  plane(1.7,1.05,M.glass,x,3.85,BZ-0.01,Math.PI);
  box(1.82,0.09,0.09,M.darker,x,4.42,BZ-0.03);
  box(1.82,0.09,0.09,M.darker,x,3.28,BZ-0.03);
  box(0.09,1.14,0.09,M.darker,x-0.88,3.85,BZ-0.03);
  box(0.09,1.14,0.09,M.darker,x+0.88,3.85,BZ-0.03);
  box(0.06,1.05,0.06,M.darker,x,3.85,BZ-0.03);
});
plane(1.7,1.05,M.glass,AX+0.01,3.85,-9.05,Math.PI/2);
box(0.09,0.09,1.82,M.darker,AX+0.03,4.42,-9.05);
box(0.09,0.09,1.82,M.darker,AX+0.03,3.28,-9.05);
box(0.14,L1H,0.55,M.woodH,-HW-0.15,L1H/2,-10.35);
box(0.25,L1H,0.75,M.brick,-HW+0.13,L1H/2,7.075);             // kiri depan
box(0.25,0.79,8.9,M.woodH,-HW+0.13,4.945,2.25);              // header kaca kiri
box(0.25,0.12,8.9,M.dark,-HW+0.13,0.06,2.25);                // sill kaca kiri
// dinding depan (disembunyikan di cutaway Interior Lt.1)
box(3.9,L1H,0.25,M.brick,-8.45,L1H/2,HD-0.13,gFront1);
box(6.2,L1H,0.25,M.brick,7.3,L1H/2,HD-0.13,gFront1);
box(10.7,0.79,0.25,M.dark,-1.15,4.945,HD-0.13,gFront1);
box(8.1,0.12,0.25,M.dark,0.15,0.06,HD-0.13,gFront1);
box(10.5,1.35,0.28,M.dark,-2.5,4.65,HD+0.13,gFront1);        // fascia
box(0.7,L1H,0.7,M.dark,-6.7,L1H/2,HD-0.15,gFront1);
box(0.7,L1H,0.7,M.dark,-3.7,L1H/2,HD-0.15,gFront1);
// kaca storefront + kaca dinding kiri
plane(8.1,4.3,M.glass,0.15,2.4,HD+0.05,0,gFront1);
for(let i=0;i<=6;i++) box(0.09,4.3,0.09,M.darker,-3.9+i*1.35,2.4,HD+0.07,gFront1);
box(10.8,0.1,0.1,M.darker,-1.15,4.58,HD+0.07,gFront1);
box(8.2,0.1,0.1,M.darker,0.15,0.14,HD+0.07,gFront1);
plane(8.9,4.3,M.glass,-HW,2.4,2.25,-Math.PI/2);
for(let i=0;i<=6;i++){
  box(0.09,4.3,0.09,M.darker,-HW-0.03,2.4,-2.2+i*1.48);
  box(0.12,4.3,0.2,M.woodV,-HW-0.11,2.4,-2.2+i*1.48);
}
box(0.14,L1H,0.55,M.woodH,-HW-0.15,L1H/2,6.95);
box(0.14,L1H,0.55,M.woodH,-HW-0.15,L1H/2,-2.45);
// pintu utama kaca ganda geser + kanopi
const doorGlass1=new THREE.MeshPhysicalMaterial({color:0xffd9b0,roughness:.08,transparent:true,opacity:.3});
glassLeaf('utamaKiri',gFront1,-5.85,0.05,HD+0.07,1.28,4.35,-1.32,[-5.2,2.2,HD],doorGlass1);
glassLeaf('utamaKanan',gFront1,-4.55,0.05,HD+0.07,1.28,4.35,1.32,[-5.2,2.2,HD],doorGlass1);
box(2.75,0.1,0.14,M.darker,-5.2,4.52,HD+0.07,gFront1);
box(2.6,0.05,0.34,M.steel,-5.2,0.03,HD+0.07,gFront1);
const canopy=box(3.8,0.14,1.25,M.darker,-5.2,4.72,HD+0.7,gFront1); canopy.rotation.x=0.1;
[-7.35,-3.05].forEach(x=>{
  box(0.16,0.34,0.14,M.darker,x,3.1,HD+0.17,gFront1);
  const s=new THREE.Mesh(new THREE.SphereGeometry(0.09,10,8),M.bulb); s.position.set(x,3.1,HD+0.3); gFront1.add(s);
});
function neonSign(tex,w,h,x,y,z,ry,parent){
  const m=plane(w,h,new THREE.MeshBasicMaterial({map:tex,transparent:true,side:THREE.DoubleSide,toneMapped:false}),x,y,z,ry,parent);
  m.castShadow=false; return m;
}
neonSign(neonTex([
  {text:'THE HAVEN',size:118,y:118,color:'#ff4dd8'},
  {text:'BAR & LOUNGE',size:56,y:222,color:'#39e6ff'}
],1024,300),5.2,1.52,-3.4,4.72,HD+0.32,0,gFront1);
neonSign(neonTex([
  {text:'LIVE MUSIC - COCKTAILS',size:74,y:96,color:'#ff4dd8'}
],1280,190),5.4,0.8,6.9,4.35,HD+0.06,0,gFront1);

// ---------- slab dek lantai 2 + railing balkon ----------
PARENT=gUpper;
// slab bersegmen di sekitar bukaan tangga dalam (x 8,85..10,4, z -3,67..0,8)
box(19.25,0.41,HD*2,M.dark,-0.775,5.545,0);
box(1.55,0.41,3.78,M.dark,9.625,5.545,-5.56);
box(1.55,0.41,6.65,M.dark,9.625,5.545,4.125);
box(19.1,0.05,14.6,M.deck,-0.85,L2Y-0.025,0).castShadow=false;
// atap annex dapur/toilet rata dek lantai 2: slab + permukaan dek di
// belakang dinding pergola/VIP, parapet rendah + planter + AC, tidak
// dibuka jadi area rooftop baru supaya ruang atas tidak berubah.
box(AX+HW,0.41,-BZ-HD,M.dark,(AX-HW)/2,5.545,(BZ-HD)/2);
box(AX+HW-0.1,0.05,-BZ-HD-0.1,M.deck,(AX-HW)/2,L2Y-0.025,(BZ-HD)/2).castShadow=false;
box(AX+HW,0.55,0.22,M.brick,(AX-HW)/2,L2Y+0.27,BZ+0.11);
box(0.22,0.55,-BZ-HD,M.brick,AX-0.11,L2Y+0.27,(BZ-HD)/2);
box(0.22,0.55,-BZ-HD,M.brick,-HW+0.11,L2Y+0.27,(BZ-HD)/2);
[-8.6,-5.2,-1.8,1.6].forEach(x=>{
  box(1.5,0.4,0.5,M.potGrey,x,L2Y+0.2,BZ+0.55);
  const bush=new THREE.Mesh(new THREE.SphereGeometry(0.42,8,6),M.green);
  bush.scale.set(1.7,0.62,0.75); bush.position.set(x,L2Y+0.52,BZ+0.55); bush.castShadow=true; PARENT.add(bush);
});
box(1.9,0.85,1.3,M.potGrey,3.4,L2Y+0.43,-8.35);
const annexFan=new THREE.Mesh(new THREE.CylinderGeometry(0.4,0.4,0.08,18),M.darker);
annexFan.position.set(3.05,L2Y+0.89,-8.35); PARENT.add(annexFan);
const kitchenVent=new THREE.Mesh(new THREE.CylinderGeometry(0.3,0.36,1.15,14),M.potGrey);
kitchenVent.position.set(-0.8,L2Y+0.58,-8.5); kitchenVent.castShadow=true; PARENT.add(kitchenVent);
box(1.45,0.05,3.68,M.deck,9.625,L2Y-0.025,-5.56).castShadow=false;
box(1.45,0.05,6.55,M.deck,9.625,L2Y-0.025,4.125).castShadow=false;
function neonStrip(w,d,x,y,z,parent){
  const s=box(w,0.07,d,M.neonPurple,x,y,z,parent); s.castShadow=false; return s;
}
neonStrip(HW*2+0.16,0.07,0,5.28,HD+0.07);
neonStrip(AX+HW+0.16,0.07,(AX-HW)/2,5.28,BZ-0.07);
neonStrip(0.07,-BZ-HD+0.16,AX+0.07,5.28,(BZ-HD)/2);
neonStrip(0.07,HD*2+0.16,-HW-0.07,5.28,0);
neonStrip(0.07,-BZ-HD,-HW-0.07,5.28,(BZ-HD)/2);
neonStrip(0.07,HD*2+0.16,HW+0.07,5.28,0);
function railing(x1,z1,x2,z2){
  const len=Math.hypot(x2-x1,z2-z1), ang=Math.atan2(z2-z1,x2-x1);
  const g=new THREE.Group(); g.position.set((x1+x2)/2,L2Y,(z1+z2)/2); g.rotation.y=-ang; PARENT.add(g);
  const gl=box(len,0.95,0.04,M.railGlass,0,0.52,0,g); gl.castShadow=false;
  box(len,0.07,0.09,M.steel,0,1.03,0,g);
  const n=Math.max(2,Math.round(len/1.7));
  for(let i=0;i<=n;i++) box(0.06,1.05,0.06,M.steel,-len/2+len*i/n,0.52,0,g);
}
railing(-10.2,7.25,10.2,7.25);
railing(-10.2,7.25,-10.2,-4.6);
railing(10.2,6.15,10.2,4.1); // bukaan z 6,15..7,25: landing tangga luar masuk balkon
for(let i=0;i<8;i++){
  const x=-9+i*2.05;
  box(0.9,0.34,0.42,M.potGrey,x,L2Y+0.17,7.0);
  const bush=new THREE.Mesh(new THREE.SphereGeometry(0.42,8,6),i%2?M.green:M.green2);
  bush.scale.set(1.25,0.62,0.8); bush.position.set(x,L2Y+0.45,7.0); bush.castShadow=true; PARENT.add(bush);
  const vine=box(0.42,0.55+((i*37)%3)*0.14,0.12,M.green,x+0.15,L2Y-0.35,7.52); vine.castShadow=false;
}

// ---------- cangkang VIP lantai 2 (x -1,2..10,4, z -7,1..4,1) ----------
box(11.6,L2H,0.25,M.brick,4.6,L2Y+L2H/2,-6.97);
box(0.25,L2H,11.2,M.brick,HW-0.13,L2Y+L2H/2,-1.5);
box(0.25,L2H,3.7,M.dark,-1.2,L2Y+L2H/2,-5.25);
box(0.25,L2H,1.3,M.dark,-1.2,L2Y+L2H/2,3.45);
box(0.25,0.99,6.2,M.dark,-1.2,L2Y+L2H-0.495,-0.3);
box(0.25,0.5,6.2,M.dark,-1.2,L2Y+0.25,-0.3);
plane(6.2,3.4,M.glass,-1.2,L2Y+2.2,-0.3,-Math.PI/2);
for(let i=0;i<=4;i++) box(0.09,3.4,0.09,M.darker,-1.22,L2Y+2.2,-3.4+i*1.55);
box(0.18,L2H,5.6,M.woodV,HW+0.05,L2Y+L2H/2,-4.2);
box(0.18,L2H,3.2,M.woodV,HW+0.05,L2Y+L2H/2,2.2);
// atap VIP + trim neon + AC
box(12.4,0.34,11.9,M.dark,4.6,L2Y+L2H+0.17,-1.5,gRoof);
neonStrip(12.46,0.07,4.6,L2Y+L2H+0.02,4.48,gRoof);
neonStrip(0.07,11.96,HW+0.22,L2Y+L2H+0.02,-1.5,gRoof);
neonStrip(0.07,11.96,-1.62,L2Y+L2H+0.02,-1.5,gRoof);
function acUnit(x,z,w){
  box(w,0.85,1.5,M.potGrey,x,L2Y+L2H+0.76,z,gRoof);
  const fan=new THREE.Mesh(new THREE.CylinderGeometry(0.42,0.42,0.08,20),M.darker);
  fan.position.set(x-w/4,L2Y+L2H+1.22,z); gRoof.add(fan);
}
acUnit(0.8,-4.4,2.4); acUnit(6.8,-5.0,2.0);
const duct=new THREE.Mesh(new THREE.CylinderGeometry(0.34,0.34,1.1,14),M.potGrey);
duct.position.set(9.2,L2Y+L2H+0.85,-2.8); duct.castShadow=true; gRoof.add(duct);
// depan VIP: kaca + pintu ganda geser dari balkon
PARENT=gFront2;
box(1.95,L2H,0.18,M.woodV,9.425,L2Y+L2H/2,4.1);
box(0.3,L2H,0.25,M.dark,-1.05,L2Y+L2H/2,4.1);
box(7.65,0.99,0.25,M.dark,2.925,L2Y+L2H-0.495,4.1);
box(6.8,0.25,0.25,M.dark,2.5,L2Y+0.12,4.1);
plane(6.8,3.65,M.glass,2.5,L2Y+2.05,4.18);
for(let i=0;i<=4;i++) box(0.09,3.65,0.09,M.darker,-0.9+i*1.7,L2Y+2.05,4.21);
box(7.65,0.1,0.1,M.darker,2.925,L2Y+3.92,4.21);
const doorGlass=new THREE.MeshPhysicalMaterial({color:0xffd9b0,roughness:.08,transparent:true,opacity:.3});
glassLeaf('vipKiri',gFront2,7.18,L2Y,4.25,0.83,3.65,-0.88,[7.6,L2Y+1.8,4.1],doorGlass);
glassLeaf('vipKanan',gFront2,8.02,L2Y,4.25,0.83,3.65,0.88,[7.6,L2Y+1.8,4.1],doorGlass);
box(1.86,0.12,0.14,M.darker,7.6,L2Y+3.78,4.22);
box(0.1,3.78,0.14,M.darker,6.7,L2Y+1.89,4.22);
box(0.1,3.78,0.14,M.darker,8.5,L2Y+1.89,4.22);
box(1.75,0.05,0.3,M.steel,7.6,L2Y+0.025,4.26);
const doorLight=box(1.75,0.05,0.05,M.bulb,7.6,L2Y+3.95,4.26); doorLight.castShadow=false;
neonSign(neonTex([
  {text:'VIP LOUNGE & ROOFTOP',size:76,y:98,color:'#ff4dd8'}
],1280,195),5.6,0.85,4.6,L2Y+4.35,4.3,0,gFront2);
PARENT=gUpper;

// ---------- rooftop pergola + bar outdoor (barat) ----------
box(8.8,4.2,0.24,M.woodV,-5.8,L2Y+2.1,-6.95);
shelfUnit(gUpper,'upper',-5.8,L2Y+1.15,-6.62,7.2,2.7,4,0);
registerFurniture('Rak botol rooftop',-5.8,-6.62,7.2,0.45,L2Y,0);
box(7.4,1.06,0.9,M.woodH,-5.8,L2Y+0.53,-5.55);
box(7.7,0.09,1.1,M.darker,-5.8,L2Y+1.1,-5.55);
registerFurniture('Bar outdoor rooftop',-5.8,-5.55,7.4,0.9,L2Y,0);
const pergola=new THREE.Group(); gUpper.add(pergola);
[-9.9,-7,-4.1,-1.5].forEach(x=>{
  box(0.3,4.35,0.3,M.woodBeam,x,L2Y+2.17,3.7,pergola);
  box(0.3,4.35,0.3,M.woodBeam,x,L2Y+2.17,-3.2,pergola);
  const brace=box(0.16,1.15,0.16,M.woodBeam,x,L2Y+3.85,3.22,pergola); brace.rotation.x=0.72;
});
box(9.6,0.34,0.34,M.woodBeam,-5.7,L2Y+4.5,3.7,pergola);
box(9.6,0.34,0.34,M.woodBeam,-5.7,L2Y+4.5,-3.2,pergola);
for(let i=0;i<8;i++) box(0.22,0.26,7.9,M.woodBeam,-10+i*1.28,L2Y+4.75,0.25,pergola);
// lampu string
const bulbGeo=new THREE.SphereGeometry(0.055,8,6);
const bulbPts=[];
function stringLight(x1,y1,z1,x2,y2,z2,sag,n,parent){
  const pts=[];
  for(let i=0;i<=24;i++){
    const t=i/24;
    pts.push(new THREE.Vector3(x1+(x2-x1)*t, y1+(y2-y1)*t - Math.sin(t*Math.PI)*sag, z1+(z2-z1)*t));
  }
  const line=new THREE.Line(new THREE.BufferGeometry().setFromPoints(pts),M.wire);
  (parent||root).add(line);
  for(let i=1;i<n;i++){
    const t=i/n;
    bulbPts.push([x1+(x2-x1)*t, y1+(y2-y1)*t-Math.sin(t*Math.PI)*sag-0.09, z1+(z2-z1)*t, parent===gUpper?1:0]);
  }
}
for(let i=0;i<4;i++){
  const z=-2.6+i*2.1;
  stringLight(-9.9,L2Y+4.3,z,-1.5,L2Y+4.3,z,0.42,15,gUpper);
}
stringLight(-9.9,L2Y+4.3,3.7,-9.9,L2Y+4.3,-3.2,0.4,12,gUpper);
[[-18.8,6.8],[-18.8,0.4],[-18.8,-5.8]].forEach(p=>box(0.12,4.6,0.12,M.darker,p[0],2.3,p[1]));
stringLight(-18.8,4.55,6.8,-10.6,4.75,5.8,0.5,12);
stringLight(-18.8,4.55,0.4,-10.6,4.75,1.2,0.5,12);
stringLight(-18.8,4.55,-5.8,-10.6,4.75,-4.2,0.5,12);
stringLight(-18.8,4.55,6.8,-18.5,4.55,-5.8,0.55,16);
const dummy=new THREE.Object3D();
[[0,root],[1,gUpper]].forEach(pair=>{
  const pts=bulbPts.filter(p=>p[3]===pair[0]);
  const im=new THREE.InstancedMesh(bulbGeo,M.bulb,pts.length);
  pts.forEach((p,i)=>{ dummy.position.set(p[0],p[1],p[2]); dummy.updateMatrix(); im.setMatrixAt(i,dummy.matrix); });
  pair[1].add(im);
});

// ---------- furnitur luar & rooftop (semua kursi/stool/sofa bisa diduduki) ----------
PARENT=root;
function tableSet(x,y,z,ry,parent,label='Meja dan kursi'){
  const g=new THREE.Group(); g.position.set(x,y,z); g.rotation.y=ry||0; (parent||root).add(g);
  registerFurniture(label,x,z,2.02,2.02,y,ry||0);
  box(1.05,0.07,1.05,M.tableTop,0,0.74,0,g);
  addMenuBook(g,label,0,0.795,0,0.18,x,y+0.795,z,y);
  box(0.09,0.74,0.09,M.steel,0,0.37,0,g);
  [[-0.78,0,Math.PI/2],[0.78,0,-Math.PI/2],[0,-0.78,0],[0,0.78,Math.PI]].forEach(c=>{
    const ch=new THREE.Group(); ch.position.set(c[0],0,c[1]); ch.rotation.y=c[2]; g.add(ch);
    box(0.46,0.06,0.44,M.chair,0,0.46,0,ch);
    box(0.46,0.55,0.06,M.chair,0,0.78,-0.21,ch);
    [[-0.19,-0.18],[0.19,-0.18],[-0.19,0.18],[0.19,0.18]].forEach(l=>box(0.05,0.46,0.05,M.steel,l[0],0.23,l[1],ch));
    const [sx,sz]=rotatedOffset(x,z,ry||0,c[0],c[1]);
    const face=(ry||0)+c[2];
    addSeat(label,'kursi',sx,y,sz,face,0.49,face+Math.PI,0.85,{back:0.18});
  });
  return g;
}
function stool(x,y,z,parent,ry=0,exitRy=null,label='Stool bulat'){
  const g=new THREE.Group(); g.position.set(x,y,z); (parent||root).add(g);
  registerFurniture(label,x,z,0.44,0.44,y,0);
  const seat=new THREE.Mesh(new THREE.CylinderGeometry(0.21,0.21,0.07,14),M.tableTop);
  seat.position.y=0.78; seat.castShadow=true; g.add(seat);
  box(0.06,0.78,0.06,M.steel,0,0.39,0,g);
  const base=new THREE.Mesh(new THREE.CylinderGeometry(0.2,0.22,0.04,14),M.steel);
  base.position.y=0.02; g.add(base);
  addSeat(label,'stool',x,y,z,ry,0.815,exitRy===null?ry:exitRy,0.85);
}
function planter(x,y,z,w,ry){
  const g=new THREE.Group(); g.position.set(x,y,z); g.rotation.y=ry||0; root.add(g);
  box(w,0.55,0.6,M.planter,0,0.28,0,g);
  const n=Math.max(2,Math.round(w/0.7));
  for(let i=0;i<n;i++){
    const b=new THREE.Mesh(new THREE.SphereGeometry(0.34,8,6),i%2?M.green2:M.green);
    b.scale.set(1,0.85,0.9); b.position.set(-w/2+0.4+i*(w-0.8)/(n-1),0.72,0);
    b.castShadow=true; g.add(b);
  }
}
function pottedPlant(x,y,z,s,parent){
  const pot=new THREE.Mesh(new THREE.CylinderGeometry(0.3*s,0.24*s,0.55*s,12),M.potGrey);
  pot.position.set(x,y+0.28*s,z); pot.castShadow=true; (parent||root).add(pot);
  for(let i=0;i<6;i++){
    const leaf=new THREE.Mesh(new THREE.ConeGeometry(0.13*s,1.05*s,6),i%2?M.green2:M.green);
    const a=i/6*Math.PI*2;
    leaf.position.set(x+Math.cos(a)*0.16*s,y+0.95*s,z+Math.sin(a)*0.16*s);
    leaf.rotation.set(Math.sin(a)*0.5,0,Math.cos(a)*0.5); leaf.castShadow=true; (parent||root).add(leaf);
  }
}
// teras barat: 8 set meja, jarak antarset lega
[5,1.7,-1.6,-4.9].forEach(z=>{
  tableSet(-16.6,0.14,z,0.12,root,'Meja teras barat');
  tableSet(-13.7,0.14,z-0.15,-0.1,root,'Meja teras barat');
});
// meja depan (jalur pintu utama x -5,2 tetap bebas)
tableSet(1.2,0.14,9.0,0.1,root,'Meja depan bar');
tableSet(4.4,0.14,9.0,-0.1,root,'Meja depan bar');
tableSet(7.6,0.14,9.0,0.2,root,'Meja depan bar');
planter(-18.5,0.14,3.3,3.4,Math.PI/2); planter(-18.5,0.14,-3.2,3.4,Math.PI/2);
planter(5.2,0.14,8.05,5.2,0);
pottedPlant(-7.6,0.14,8.25,1.15); pottedPlant(-2.8,0.14,8.25,1.15);
planter(-8.2,0.14,-11.55,4.2,0); planter(1.8,0.14,-11.55,4.2,0); // planter jalan belakang annex
pottedPlant(-9.5,L2Y,6.55,1.0,gUpper); pottedPlant(-1.75,L2Y,-4.35,1.0,gUpper);
// balkon: meja tinggi + stool (ujung timur bebas buat jalur tangga ke pintu VIP)
PARENT=gUpper;
[-7.2,-4.4,-1.6,1.2,4.0].forEach(x=>{
  const t=new THREE.Mesh(new THREE.CylinderGeometry(0.42,0.42,0.06,16),M.tableTop);
  t.position.set(x,L2Y+1.06,6.15); t.castShadow=true; gUpper.add(t);
  box(0.07,1.06,0.07,M.steel,x,L2Y+0.53,6.15);
  registerFurniture('Meja tinggi balkon',x,6.15,0.9,0.9,L2Y,0);
  addMenuBook(gUpper,'Meja tinggi balkon',x,L2Y+1.11,6.15,0.15,x,L2Y+1.11,6.15,L2Y);
  stool(x-0.68,L2Y,6.15,gUpper,Math.PI/2,-Math.PI/2,'Stool balkon');
  stool(x+0.68,L2Y,6.15,gUpper,-Math.PI/2,Math.PI/2,'Stool balkon');
});
for(let i=0;i<7;i++) stool(-8.8+i*1.0,L2Y,-4.55,gUpper,Math.PI,0,'Stool bar outdoor');
function sofa(x,z,ry,label='Sofa rooftop'){
  const g=new THREE.Group(); g.position.set(x,L2Y,z); g.rotation.y=ry; gUpper.add(g);
  const sm=new THREE.MeshStandardMaterial({color:0x8b7d72,roughness:1});
  box(2.5,0.45,1.0,sm,0,0.32,0,g); box(2.5,0.75,0.28,sm,0,0.72,-0.42,g);
  box(0.3,0.65,1.0,sm,-1.22,0.55,0,g); box(0.3,0.65,1.0,sm,1.22,0.55,0,g);
  registerFurniture(label,x,z,2.74,1.0,L2Y,ry);
  [-0.62,0.62].forEach(ox=>{
    const [sx,sz]=rotatedOffset(x,z,ry,ox,0.08);
    addSeat(label,'sofa',sx,L2Y,sz,ry,0.545,ry,1.05,{kind:'rooftop',back:0.36,front:0.42,baseFront:0.42,side:1.07-Math.abs(ox)});
  });
}
sofa(-9.35,1.9,Math.PI/2); sofa(-9.35,-1.5,Math.PI/2);
tableSet(-6.3,L2Y,0.2,0.25,gUpper,'Meja pergola rooftop');
PARENT=root;

// ---------- tangga luar switchback sisi timur (36 riser) ----------
// Jalur bawah (luar) naik dari pad depan ke bordes tengah, jalur atas
// (dalam) naik balik ke landing setinggi dek balkon, masuk lewat bukaan
// railing timur lalu jalan ke pintu VIP. Dinding di bawah landing sekarang
// polos: pintu staf dihapus sesuai instruksi user.
const stair=new THREE.Group(); root.add(stair);
const PAD_Y=0.14, DECK_Y=L2Y;
const RISER=(DECK_Y-PAD_Y)/36, TREAD=0.27, LANE_W=1.12;
const IN_X=11.35, OUT_X=12.53;
const LAND_Z0=1.2, LAND_Z1=2.4;
const MID_Y=PAD_Y+18*RISER;
const TOP_Z=LAND_Z1+17*TREAD; // 6,99
const stairPad=box(3.2,0.14,7.4,M.concrete,11.85,0.07,4.1,stair); stairPad.castShadow=false;
function slopedBeam(x,zA,yA,zB,yB,w,h,mat){
  const len=Math.hypot(zB-zA,yB-yA);
  const m=box(w,h,len,mat||M.steel,x,(yA+yB)/2,(zA+zB)/2,stair);
  m.rotation.x=-Math.atan2(yB-yA,zB-zA);
  return m;
}
function flight(cx,zStart,dir,yStart,risers){
  for(let i=0;i<risers-1;i++){
    const z=zStart+dir*TREAD*(i+0.5), y=yStart+RISER*(i+1);
    box(LANE_W,0.06,TREAD+0.04,M.steel,cx,y-0.03,z,stair);
    const nosing=box(LANE_W,0.025,0.03,M.darker,cx,y-0.012,z-dir*(TREAD/2+0.005),stair);
    nosing.castShadow=false;
  }
  const zB=zStart+dir*TREAD*(risers-1), yB=yStart+RISER*(risers-1);
  [-1,1].forEach(s=>{
    const ex=cx+s*(LANE_W/2-0.03);
    slopedBeam(ex,zStart-dir*0.05,yStart-0.12,zB+dir*0.1,yB-0.12,0.05,0.3,M.darker);
    slopedBeam(ex,zStart-dir*0.18,yStart+0.95,zB+dir*0.28,yB+0.95,0.055,0.055);
    slopedBeam(ex,zStart-dir*0.05,yStart+0.52,zB+dir*0.15,yB+0.52,0.04,0.04);
    for(let i=0;i<risers-1;i+=2){
      const z=zStart+dir*TREAD*(i+0.5), y=yStart+RISER*(i+1);
      box(0.035,0.95,0.035,M.steel,ex,y+0.475,z,stair);
    }
    box(0.06,1.0,0.06,M.steel,ex,yStart+0.5,zStart-dir*0.12,stair);
    box(0.06,1.0,0.06,M.steel,ex,yB+0.5,zB+dir*0.22,stair);
  });
}
function guardRail(x1,z1,x2,z2,baseY){
  const len=Math.hypot(x2-x1,z2-z1), ang=Math.atan2(z2-z1,x2-x1);
  const g=new THREE.Group(); g.position.set((x1+x2)/2,baseY,(z1+z2)/2); g.rotation.y=-ang; stair.add(g);
  box(len,0.06,0.06,M.steel,0,1.02,0,g);
  box(len,0.04,0.04,M.steel,0,0.55,0,g);
  const n=Math.max(2,Math.round(len/0.42));
  for(let i=0;i<=n;i++) box(0.04,1.02,0.04,M.steel,-len/2+len*i/n,0.51,0,g);
}
flight(OUT_X,TOP_Z,-1,PAD_Y,18);
flight(IN_X,LAND_Z1,1,MID_Y,18);
box(2.36,0.1,LAND_Z1-LAND_Z0,M.steel,(IN_X+OUT_X)/2,MID_Y-0.05,(LAND_Z0+LAND_Z1)/2,stair);
box(2.36,0.22,0.06,M.darker,(IN_X+OUT_X)/2,MID_Y-0.16,LAND_Z0+0.03,stair);
box(0.06,0.22,LAND_Z1-LAND_Z0,M.darker,OUT_X+LANE_W/2-0.03,MID_Y-0.16,(LAND_Z0+LAND_Z1)/2,stair);
guardRail(IN_X-LANE_W/2+0.03,LAND_Z0+0.03,OUT_X+LANE_W/2-0.03,LAND_Z0+0.03,MID_Y);
guardRail(IN_X-LANE_W/2+0.03,LAND_Z0+0.03,IN_X-LANE_W/2+0.03,LAND_Z1-0.05,MID_Y);
guardRail(OUT_X+LANE_W/2-0.03,LAND_Z0+0.03,OUT_X+LANE_W/2-0.03,LAND_Z1-0.05,MID_Y);
// landing atas rata dek balkon; sisi barat terbuka lewat bukaan railing
box(1.9,0.12,0.95,M.steel,11.15,DECK_Y-0.09,TOP_Z+0.21,stair);
box(1.9,0.03,0.95,M.deck,11.15,DECK_Y-0.015,TOP_Z+0.21,stair).castShadow=false;
guardRail(10.2,TOP_Z+0.62,12.06,TOP_Z+0.62,DECK_Y);
guardRail(12.06,TOP_Z+0.05,12.06,TOP_Z+0.62,DECK_Y);
[[10.95,LAND_Z0+0.18,MID_Y-0.1],[12.95,LAND_Z0+0.18,MID_Y-0.1],
 [13.02,4.8,1.25],[10.88,4.9,4.2],[11.85,TOP_Z+0.5,DECK_Y-0.12]].forEach(p=>{
  box(0.1,p[2]-PAD_Y,0.1,M.steel,p[0],(p[2]+PAD_Y)/2,p[1],stair);
});
// lampu dinding di bekas posisi pintu staf (dindingnya tetap polos)
const dl=new THREE.Mesh(new THREE.SphereGeometry(0.08,10,8),M.bulb); dl.position.set(HW+0.18,3.2,6.6); root.add(dl);

// ---------- INTERIOR lantai 1: bar utama & hiburan ----------
PARENT=gIn1;
ibox(20.5,0.12,14.6,M.floorIn,0,0.06,0).receiveShadow=true;
ibox(AX+HW-0.2,0.12,-BZ-HD,M.floorIn,(AX-HW)/2,0.06,(BZ-HD)/2).receiveShadow=true; // lantai annex
ibox(10.4,0.035,6.4,M.deck,-1.1,0.135,0.5);
ibox(5.2,0.03,4.4,M.deck,6.0,0.13,3.8);
box(0.34,5.1,0.34,M.dark,-6.4,2.67,3.6); box(0.34,5.1,0.34,M.dark,3.9,2.67,3.6);
registerFurniture('Kolom lantai 1',-6.4,3.6,0.34,0.34,0.12,0);
registerFurniture('Kolom lantai 1',3.9,3.6,0.34,0.34,0.12,0);

// pulau bar tengah (ukuran furnitur sama, ruang kelilingnya yang dilebarkan)
const barG=new THREE.Group(); gIn1.add(barG);
function counter(w,d,x,z,h){
  ibox(w,h||0.92,d,M.counterWood,x,0.12+(h||0.92)/2,z,barG);
  ibox(w+0.24,0.08,d+0.24,M.stoneTop,x,0.12+(h||0.92)+0.04,z,barG);
  const strip=ibox(w*0.92,0.045,0.03,M.bulb,x,0.32,z+d/2+0.02,barG); strip.castShadow=false;
}
counter(6.6,0.65,-1.1,2.05);
counter(0.65,3.1,-4.35,0.45); counter(0.65,3.1,2.15,0.45);
counter(6.6,0.6,-1.1,-1.25,0.85);
registerFurniture('Pulau bar lantai 1',-1.1,0.4,7.2,4.0,0.12,0);
const footRail=cyl(0.03,0.03,6.2,M.brass,-1.1,0.3,2.55,barG); footRail.rotation.z=Math.PI/2;
shelfUnit(gIn1,'in1',-1.1,0.12,-2.05,5.4,3.7,5,0);
registerFurniture('Menara botol lantai 1',-1.1,-2.05,5.4,0.45,0.12,0);
neonSign(neonTex([{text:'THE HAVEN',size:104,y:104,color:'#ff4dd8'}],1024,210),3.1,0.64,-1.1,4.55,-1.82,0,gIn1);
[[-4.85,2.45],[2.65,2.45],[-4.85,-1.85],[2.65,-1.85]].forEach(p=>box(0.16,4.5,0.16,M.woodBeam,p[0],2.37,p[1],barG));
ibox(7.8,0.18,0.22,M.woodBeam,-1.1,4.62,2.45,barG); ibox(7.8,0.18,0.22,M.woodBeam,-1.1,4.62,-1.85,barG);
for(let i=0;i<5;i++) ibox(0.16,0.12,4.7,M.woodBeam,-4.7+i*1.8,4.76,0.3,barG);
for(let i=0;i<6;i++) pendant(gIn1,-3.9+i*1.12,4.62,3.05,2.05,0.17);
for(let i=0;i<4;i++) pendant(gIn1,-3.4+i*1.55,4.62,3.2,-1.25,0.14);
[-2.5,-1.1,0.3].forEach(x=>{ cyl(0.035,0.045,0.34,M.brass,x,1.2,-1.25,barG); const sp=cyl(0.02,0.02,0.22,M.brass,x,1.34,-1.13,barG); sp.rotation.x=Math.PI/2.4; });
const pos=ibox(0.42,0.3,0.04,M.screen,1.7,1.32,-1.2,barG); pos.rotation.x=-0.28;
for(let i=0;i<9;i++) cyl(0.035,0.03,0.11,M.cream,-3.9+i*0.68+(i%3)*0.1,1.18,1.92+(i%2)*0.22,barG,8);
for(let i=0;i<6;i++) stool(-3.9+i*1.12,0.12,3.15,gIn1,Math.PI,0,'Stool bar lantai 1');
[-0.7,0.45,1.6].forEach(z=>{
  stool(-5.35,0.12,z,gIn1,Math.PI/2,-Math.PI/2,'Stool bar lantai 1');
  stool(3.15,0.12,z,gIn1,-Math.PI/2,Math.PI/2,'Stool bar lantai 1');
});

// booth sepanjang kaca kiri (bangku + meja + 2 kursi bersandar)
[-4.3,-1.7,0.9,3.5].forEach(z=>{
  ibox(0.58,0.5,1.72,M.burgundy,-9.85,0.37,z);
  ibox(0.2,0.95,1.72,M.burgundy,-10.12,0.82,z);
  ibox(0.98,0.06,1.5,M.tableTop,-8.95,0.78,z);
  ibox(0.09,0.66,0.09,M.steel,-8.95,0.45,z);
  registerFurniture('Booth lantai 1',-9.35,z,1.75,1.72,0.12,0);
  addMenuBook(gIn1,'Meja booth lantai 1',-8.95,0.83,z,0.12,-8.95,0.83,z,0.12);
  [-0.42,0.42].forEach(oz=>{
    addSeat('Bangku booth lantai 1','sofa',-9.85,0.12,z+oz,Math.PI/2,0.62,
      Math.atan2(2.4,-oz),Math.hypot(2.4,oz),
      {kind:'booth',back:0.17,front:0.29,baseFront:0.29,side:0.44}); // berdiri lagi di lorong timur booth
  });
  chairIn(gIn1,-8.15,0.12,z-0.42,-Math.PI/2,'Kursi booth lantai 1');
  chairIn(gIn1,-8.15,0.12,z+0.42,-Math.PI/2,'Kursi booth lantai 1');
  pendant(gIn1,-8.95,5.15,3.2,z,0.2);
});
// lounge sofa L depan-kiri
sofaIn(gIn1,-8.2,0.12,6.7,Math.PI,2.8,M.burgundy,'Sofa lounge lantai 1',1.5);
sofaIn(gIn1,-9.75,0.12,5.35,Math.PI/2,1.6,M.burgundy,'Sofa lounge lantai 1',2.0);
ibox(1.15,0.07,0.62,M.tableTop,-8.35,0.48,5.65); ibox(0.08,0.36,0.08,M.steel,-8.35,0.3,5.65);
registerFurniture('Meja kopi lounge lantai 1',-8.35,5.65,1.15,0.62,0.12,0);
addMenuBook(gIn1,'Meja kopi lounge lantai 1',-8.35,0.535,5.65,-0.1,-8.35,0.535,5.65,0.12);
// meja bundar + meja tinggi sisi timur
tableSet(5.9,0.12,0,0,gIn1,'Meja lantai 1 timur');
tableSet(5.9,0.12,2.85,0,gIn1,'Meja lantai 1 timur');
[[5.3,5.85],[7.3,5.85],[6.9,4.35]].forEach(p=>{
  cyl(0.44,0.44,0.06,M.tableTop,p[0],1.12,p[1],gIn1,18);
  ibox(0.07,1.0,0.07,M.steel,p[0],0.62,p[1]);
  registerFurniture('Meja tinggi lantai 1',p[0],p[1],0.9,0.9,0.12,0);
  addMenuBook(gIn1,'Meja tinggi lantai 1',p[0],1.17,p[1],0.2,p[0],1.17,p[1],0.12);
  stool(p[0]-0.68,0.12,p[1],gIn1,Math.PI/2,-Math.PI/2,'Stool meja tinggi lantai 1');
  stool(p[0]+0.68,0.12,p[1],gIn1,-Math.PI/2,Math.PI/2,'Stool meja tinggi lantai 1');
});

// ruang belakang: WC umum (barat) | dapur & gudang (tengah), partisi z -5
const partZ=-5.0;
ibox(2.8,5.1,0.18,M.plaster,-9.0,2.67,partZ);                // x -10,4..-7,6
ibox(6.95,5.1,0.18,M.plaster,-3.075,2.67,partZ);             // x -6,55..0,4 (celah pintu WC -7,6..-6,55)
ibox(1.05,2.75,0.18,M.plaster,-7.075,3.845,partZ);           // header pintu WC
ibox(3.45,5.1,0.18,M.plaster,3.075,2.67,partZ);              // x 1,35..4,8 (celah dapur 0,4..1,35)
ibox(0.95,2.75,0.18,M.plaster,0.875,3.845,partZ);            // header pintu dapur
ibox(0.18,5.1,5.65,M.plaster,-6.4,2.67,-7.825);              // sekat WC/dapur sampai dinding annex
ibox(2.8,1.05,0.05,M.woodH,-9.0,0.65,partZ+0.12);
ibox(6.95,1.05,0.05,M.woodH,-3.075,0.65,partZ+0.12);
ibox(3.45,1.05,0.05,M.woodH,3.075,0.65,partZ+0.12);
doorLeaf(gIn1,0.12,-7.6,partZ,1.0,0.9,false,'toilet1');
doorLeaf(gIn1,0.12,1.35,partZ,-0.9,-0.8,false,'dapur');
neonSign(neonTex([{text:'TOILET',size:92,y:92,color:'#39e6ff'}],640,185),1.6,0.46,-7.075,3.15,partZ+0.12,0,gIn1);
neonSign(neonTex([{text:'DAPUR',size:92,y:92,color:'#ffb46b'}],640,185),1.6,0.46,0.875,3.15,partZ+0.12,0,gIn1);
// WC umum setelah pelebaran 4 m: 3 bilik kloset di dinding barat,
// wastafel dobel di dinding belakang, bangku + tanaman di timur,
// lorong tengah lega dari pintu ke wastafel.
ibox(3.7,0.04,5.35,M.tile,-8.4,0.14,-7.825);
[-9.85,-8.5,-7.15].forEach(z=>{
  wcUnit(gIn1,-9.8,0.12,z,Math.PI/2);
  registerFurniture('Kloset WC umum',-9.8,z,0.55,0.85,0.12,Math.PI/2);
});
[-9.18,-7.83].forEach(z=>ibox(1.05,1.9,0.06,M.plaster,-9.8,1.07,z));
sinkUnit(gIn1,-7.35,0.12,-10.22,1.5,0);
registerFurniture('Wastafel WC umum',-7.35,-10.22,1.56,0.6,0.12,0);
ibox(0.45,0.45,1.9,M.woodH,-6.85,0.35,-7.6);
registerFurniture('Bangku WC umum',-6.85,-7.6,0.45,1.9,0.12,0);
ibox(0.4,1.5,1.1,M.woodH,-6.82,0.87,-9.3);
registerFurniture('Lemari handuk WC umum',-6.82,-9.3,0.4,1.1,0.12,0);
pottedPlant(-9.7,0.12,-5.65,0.95,gIn1);
pendant(gIn1,-8.4,5.15,3.35,-6.6,0.18);
pendant(gIn1,-8.4,5.15,3.35,-9.4,0.18);
// dapur & gudang setelah pelebaran 4 m: rak + wastafel cuci di dinding
// belakang, kulkas dinding barat, pulau persiapan di tengah dengan
// lorong keliling, krat + keg di timur, koridor pintu tetap bebas.
shelfUnit(gIn1,'in1',-1.2,0.12,-10.22,5.6,3.2,4,0);
registerFurniture('Rak dapur',-1.2,-10.22,5.6,0.45,0.12,0);
shelfUnit(gIn1,'in1',3.1,0.12,-10.22,2.6,3.2,4,0);
registerFurniture('Rak gudang dapur',3.1,-10.22,2.6,0.45,0.12,0);
sinkUnit(gIn1,-5.35,0.12,-10.22,1.5,0);
registerFurniture('Wastafel dapur',-5.35,-10.22,1.56,0.6,0.12,0);
ibox(0.95,2.1,0.8,M.steel,-5.75,1.17,-9.05); ibox(0.95,2.1,0.8,M.steel,-5.75,1.17,-8.0);
registerFurniture('Kulkas dapur',-5.75,-9.05,0.95,0.8,0.12,0);
registerFurniture('Kulkas dapur',-5.75,-8.0,0.95,0.8,0.12,0);
ibox(0.7,0.9,2.2,M.steel,-5.9,0.57,-6.15); ibox(0.78,0.06,2.3,M.stoneTop,-5.9,1.05,-6.15);
registerFurniture('Meja kerja dapur barat',-5.9,-6.15,0.7,2.2,0.12,0);
ibox(3.4,0.9,0.7,M.steel,-2.6,0.57,-7.6); ibox(3.5,0.06,0.78,M.stoneTop,-2.6,1.05,-7.6);
registerFurniture('Meja persiapan dapur',-2.6,-7.6,3.4,0.7,0.12,0);
[[-3.5,-7.6],[-2.8,-7.6]].forEach(p=>cyl(0.17,0.17,0.03,M.darker,p[0],1.1,p[1],gIn1,16));
ibox(2.6,0.9,0.7,M.steel,1.9,0.57,-7.6); ibox(2.7,0.06,0.78,M.stoneTop,1.9,1.05,-7.6);
registerFurniture('Kompor dapur',1.9,-7.6,2.6,0.7,0.12,0);
[[1.3,-7.6],[2.0,-7.6],[2.7,-7.6]].forEach(p=>cyl(0.16,0.16,0.03,M.darker,p[0],1.1,p[1],gIn1,16));
[[2.2,-9.3],[3.4,-9.3],[2.2,-8.45],[3.4,-8.45]].forEach((p,i)=>{
  ibox(0.72,0.55,0.72,i%2?M.planter:M.woodH,p[0],0.4,p[1]);
  ibox(0.62,0.48,0.62,M.woodH,p[0],0.92,p[1]);
  registerFurniture('Krat gudang dapur',p[0],p[1],0.72,0.72,0.12,0);
});
cyl(0.3,0.34,0.85,M.steel,4.25,0.55,-7.0,gIn1,14);
registerFurniture('Keg dapur',4.25,-7.0,0.68,0.68,0.12,0);
pendant(gIn1,-2.6,5.15,3.3,-7.6,0.2);
pendant(gIn1,1.9,5.15,3.3,-7.6,0.2);
pendant(gIn1,-1.2,5.15,3.3,-9.6,0.18);

// panggung live music timur-belakang (dinding belakangnya polos, tanpa EXIT)
ibox(3.9,0.34,3.3,M.woodH,6.75,0.29,-3.35);
registerFurniture('Panggung live music',6.75,-3.35,3.9,3.3,0.12,0);
const stageGlow=ibox(3.9,0.05,0.05,M.neonPurple,6.75,0.44,-1.68); stageGlow.castShadow=false;
ibox(3.9,5.1,0.18,M.brickIn,6.75,2.67,-5.0);
ibox(0.18,5.1,5.65,M.plaster,4.8,2.67,-7.825); // sekat dapur/panggung sampai annex
neonSign(neonTex([
  {text:'THE HAVEN',size:96,y:92,color:'#ff4dd8'},
  {text:'BAR & LOUNGE',size:52,y:182,color:'#39e6ff'}],1024,240),3.2,0.75,6.75,3.7,-4.88,0,gIn1);
const drumM=new THREE.MeshStandardMaterial({color:0x8a2432,roughness:.4});
const bass=cyl(0.36,0.36,0.42,drumM,7.55,0.84,-4.15,gIn1,20); bass.rotation.x=Math.PI/2;
cyl(0.34,0.34,0.03,M.cream,7.55,0.84,-3.92,gIn1,20).rotation.x=Math.PI/2;
cyl(0.19,0.19,0.16,drumM,7.15,1.28,-4.1,gIn1,14); cyl(0.21,0.21,0.16,drumM,7.95,1.28,-4.1,gIn1,14);
cyl(0.2,0.2,0.14,M.steel,6.95,0.95,-3.75,gIn1,14);
[[6.8,-4.3],[8.3,-4.35]].forEach(p=>{
  cyl(0.025,0.025,1.15,M.steel,p[0],1.05,p[1],gIn1,8);
  const cy=cyl(0.3,0.3,0.025,M.brass,p[0],1.66,p[1],gIn1,18); cy.rotation.z=0.16;
});
[[5.7,-2.35],[6.7,-2.2]].forEach(p=>{
  cyl(0.022,0.022,1.55,M.darker,p[0],1.24,p[1],gIn1,8);
  const mic=cyl(0.045,0.055,0.2,M.darker,p[0],2.06,p[1]+0.06,gIn1,10); mic.rotation.x=0.7;
});
ibox(1.15,0.09,0.36,M.darker,5.55,1.32,-3.9);
[[-0.4],[0.4]].forEach(o=>{ const leg=ibox(0.05,0.95,0.05,M.steel,5.55+o[0],0.9,-3.9); leg.rotation.z=o[0]>0?0.35:-0.35; });
ibox(0.55,0.62,0.42,M.darker,8.05,0.77,-2.95);
const gtr=new THREE.Mesh(new THREE.SphereGeometry(0.3,12,10),M.leather);
gtr.scale.set(1,1.25,0.32); gtr.position.set(8.0,0.85,-2.6); gtr.rotation.z=0.24; gIn1.add(gtr);
const neck=ibox(0.07,0.85,0.05,M.woodBeam,8.22,1.45,-2.6); neck.rotation.z=0.24;
[[5.25,-1.95],[8.25,-1.95]].forEach(p=>{
  ibox(0.52,1.05,0.45,M.darker,p[0],0.99,p[1]);
  cyl(0.17,0.17,0.04,M.chair,p[0],1.2,p[1]+0.24,gIn1,16).rotation.x=Math.PI/2;
  cyl(0.1,0.1,0.04,M.chair,p[0],0.72,p[1]+0.24,gIn1,14).rotation.x=Math.PI/2;
});
[[6.1,-2.0],[7.4,-2.0]].forEach(p=>{ const mon=ibox(0.55,0.34,0.4,M.darker,p[0],0.6,p[1]); mon.rotation.x=-0.5; });
const truss=cyl(0.045,0.045,3.9,M.steel,6.75,4.45,-2.05,gIn1,10); truss.rotation.z=Math.PI/2;
[5.25,6.25,7.25,8.25].forEach((x,i)=>{
  const head=cyl(0.09,0.13,0.3,M.darker,x,4.27,-2.05,gIn1,12); head.rotation.x=0.65;
  const lens=cyl(0.105,0.105,0.03,i%2?M.cyanGlow:M.neonPurple,x,4.15,-1.96,gIn1,12); lens.rotation.x=0.65; lens.castShadow=false;
});

// tangga dalam sisi timur: 31 pijakan + landing, naik ke utara ke VIP
const stX=9.55, stZ0=5.6, RISERS=32, rH=(L2F-0.12)/RISERS, rT=0.27;
for(let i=0;i<RISERS-1;i++){
  const ty=0.12+rH*(i+1), tz=stZ0-rT*(i+0.5);
  ibox(1.25,0.07,rT+0.05,M.woodH,stX,ty-0.035,tz);
  ibox(1.25,0.025,0.035,M.brass,stX,ty-0.012,tz+(rT+0.05)/2-0.017);
}
const stLen=Math.hypot(rT*(RISERS-1),rH*(RISERS-1));
const stAng=Math.atan2(rH*(RISERS-1),rT*(RISERS-1));
const stringer=ibox(0.06,0.34,stLen,M.darker,stX-0.6,(0.12+L2F)/2-0.18,stZ0-rT*(RISERS-1)/2);
stringer.rotation.x=stAng;
const hand=ibox(0.055,0.055,stLen,M.steel,stX-0.6,(0.12+L2F)/2+1.0,stZ0-rT*(RISERS-1)/2);
hand.rotation.x=stAng;
const wallHand=ibox(0.05,0.05,stLen,M.steel,HW-0.24,(0.12+L2F)/2+1.0,stZ0-rT*(RISERS-1)/2);
wallHand.rotation.x=stAng;
for(let i=0;i<RISERS-1;i+=2){
  const y=0.12+rH*(i+1), z=stZ0-rT*(i+0.5);
  ibox(0.04,1.0,0.04,M.steel,stX-0.6,y+0.5,z);
}
for(let i=2;i<RISERS-1;i+=4){
  const y=0.12+rH*(i+1), z=stZ0-rT*(i+0.5);
  ibox(0.13,0.04,0.04,M.steel,HW-0.19,y+0.97,z);
}
ibox(0.06,1.0,0.06,M.steel,stX-0.6,0.62,stZ0+0.07);
// dinding barat bawah tangga + gudang bawah tangga (pintu geser tetap ada)
ibox(0.14,2.5,2.0,M.plaster,8.9,1.37,0.35);
ibox(0.14,2.5,3.35,M.plaster,8.9,1.37,4.125);
ibox(0.14,0.6,0.9,M.plaster,8.9,2.32,1.8);
ibox(1.4,2.2,0.14,M.plaster,9.6,1.22,0.8);
ibox(1.4,1.65,0.14,M.plaster,9.6,0.945,2.8); // di bawah pijakan tangga, tidak menembus jalur naik
solidLeaf('gudangTangga',gIn1,8.82,0.12,1.8,0.9,1.9,0,0.95,[8.82,1.05,1.8],M.woodH,true);
ibox(0.62,0.48,0.62,M.woodH,9.75,0.36,1.35);
ibox(0.62,0.48,0.62,M.planter,9.75,0.36,2.25);
pottedPlant(8.25,0.12,6.35,1.1,gIn1);
pottedPlant(-9.65,0.12,-4.35,1.0,gIn1);
pottedPlant(3.55,0.12,6.75,1.0,gIn1);
ibox(0.07,1.05,1.85,M.darker,HW-0.18,3.3,6.6);
const tv=plane(1.7,0.92,M.screen,HW-0.23,3.3,6.6,-Math.PI/2,gIn1); tv.castShadow=false;
neonSign(neonTex([{text:'LIVE',size:120,y:105,color:'#ff4dd8'}],512,215),0.95,0.4,3.35,3.35,partZ+0.12,0,gIn1);

// plafon lantai 1 bersegmen di sekitar bukaan tangga (x 8,85..10,4, z -3,67..0,8)
PARENT=gCeil1;
ibox(19.25,0.1,14.6,M.ceilMat,-0.775,5.24,0).castShadow=true;
ibox(AX+HW-0.2,0.1,-BZ-HD,M.ceilMat,(AX-HW)/2,5.24,(BZ-HD)/2).castShadow=true; // plafon annex
ibox(1.55,0.1,3.63,M.ceilMat,9.625,5.24,-5.485);
ibox(1.55,0.1,6.5,M.ceilMat,9.625,5.24,4.05);
[-9.2,-5.8,3.4,5.8].forEach(z=>ibox(z<-7?AX+HW-0.2:20.5,0.3,0.26,M.dark,z<-7?(AX-HW)/2:0,5.02,z));
[-2.9,0].forEach(z=>ibox(19.25,0.3,0.26,M.dark,-0.775,5.02,z));
const duct1=cyl(0.27,0.27,18.6,M.potGrey,-1.1,4.82,-4.3,gCeil1,16); duct1.rotation.z=Math.PI/2;
const duct2=cyl(0.22,0.22,19.8,M.potGrey,0,4.87,4.6,gCeil1,14); duct2.rotation.z=Math.PI/2;
PARENT=root;

// ---------- INTERIOR lantai 2: VIP lounge, biliar lega di tengah ----------
PARENT=gIn2;
// lantai VIP bersegmen di sekitar bukaan tangga (x 8,85..10,4, z -3,67..0,8)
ibox(10.05,0.045,11.2,M.deck,3.825,L2Y+0.02,-1.5);
ibox(1.55,0.045,3.43,M.deck,9.625,L2Y+0.02,-5.385);
ibox(1.55,0.045,3.3,M.deck,9.625,L2Y+0.02,2.45);
ibox(5.6,0.03,4.2,M.rug,4.2,L2Y+0.055,-0.7);
// meja biliar: bebas >1,4 m dunia di semua sisi buat berdiri + ayun stik
const pool=new THREE.Group(); pool.position.set(4.2,L2Y,-0.7); gIn2.add(pool);
ibox(2.9,0.3,1.64,M.woodH,0,0.66,0,pool);
ibox(2.56,0.07,1.3,M.felt,0,0.84,0,pool);
ibox(2.9,0.09,0.17,M.woodBeam,0,0.85,0.735,pool); ibox(2.9,0.09,0.17,M.woodBeam,0,0.85,-0.735,pool);
ibox(0.17,0.09,1.3,M.woodBeam,1.365,0.85,0,pool); ibox(0.17,0.09,1.3,M.woodBeam,-1.365,0.85,0,pool);
[[-1.28,-0.65],[0,-0.68],[1.28,-0.65],[-1.28,0.65],[0,0.68],[1.28,0.65]].forEach(p=>cyl(0.075,0.075,0.05,M.darker,p[0],0.88,p[1],pool,12));
[[-1.25,-0.62],[1.25,-0.62],[-1.25,0.62],[1.25,0.62]].forEach(p=>ibox(0.18,0.55,0.18,M.woodBeam,p[0],0.28,p[1],pool));
registerFurniture('Meja biliar VIP',4.2,-0.7,2.9,1.64,L2Y,0);
// Bola + stik dekorasi statis (tampilan peta). Di mode Jelajahi grup ini
// disembunyikan dan diganti bola dinamis yang bisa dimainkan
// (lib/havenBilliard.js + HavenBilliard di TownWalk).
const poolDecor=new THREE.Group(); poolDecor.name='HavenPoolDecor'; pool.add(poolDecor);
const ballCols=[0xf2c230,0x2456c8,0xc22e2e,0x5b2a86,0xe07b24,0x1e7a4c,0x7a2e2e,0x222226];
let bi=0;
for(let r=0;r<4;r++) for(let k=0;k<=r;k++){
  const b=new THREE.Mesh(new THREE.SphereGeometry(0.047,12,10),
    new THREE.MeshStandardMaterial({color:ballCols[bi++%8],roughness:.25}));
  b.position.set(0.62+r*0.085,0.925,(k-r/2)*0.098); poolDecor.add(b);
}
const cueBall=new THREE.Mesh(new THREE.SphereGeometry(0.047,12,10),M.cream);
cueBall.position.set(-0.75,0.925,0.12); poolDecor.add(cueBall);
const cue=cyl(0.014,0.02,1.45,M.tableTop,-0.25,0.94,0.3,poolDecor,8);
cue.rotation.z=Math.PI/2; cue.rotation.y=0.35;
ibox(1.9,0.06,0.08,M.darker,4.2,L2Y+2.75,-0.7);
[-0.75,0,0.75].forEach(o=>pendant(gIn2,4.2+o,L2Y+4.75,L2Y+2.55,-0.7,0.24));
// DJ booth utara-tengah
ibox(2.7,0.18,1.7,M.deck,4.7,L2Y+0.09,-6.15);
ibox(1.95,1.02,0.82,M.dark,4.7,L2Y+0.69,-6.0);
ibox(2.05,0.07,0.92,M.stoneTop,4.7,L2Y+1.24,-6.0);
registerFurniture('DJ booth VIP',4.7,-6.15,2.7,1.7,L2Y,0);
const djFrame=ibox(1.7,0.72,0.04,M.cyanGlow,4.7,L2Y+0.66,-5.57); djFrame.castShadow=false;
ibox(1.5,0.54,0.03,M.dark,4.7,L2Y+0.66,-5.55);
const djStrip=ibox(1.95,0.05,0.04,M.neonPurple,4.7,L2Y+1.12,-5.57); djStrip.castShadow=false;
[-0.48,0.48].forEach(o=>{ cyl(0.21,0.21,0.05,M.darker,4.7+o,L2Y+1.31,-6.0,gIn2,20); cyl(0.16,0.16,0.02,M.chair,4.7+o,L2Y+1.35,-6.0,gIn2,20); });
ibox(0.34,0.06,0.4,M.chair,4.7,L2Y+1.31,-6.0);
[[3.35],[6.05]].forEach(p=>{
  ibox(0.05,1.5,0.05,M.steel,p[0],L2Y+0.75,-6.35);
  ibox(0.42,0.62,0.38,M.darker,p[0],L2Y+1.8,-6.35);
  cyl(0.13,0.13,0.04,M.chair,p[0],L2Y+1.85,-6.14,gIn2,14).rotation.x=Math.PI/2;
});
neonSign(neonTex([
  {text:'VIP',size:130,y:100,color:'#ff4dd8'},
  {text:'LOUNGE',size:64,y:205,color:'#39e6ff'}],640,270),1.9,0.8,4.7,L2Y+3.35,-6.82,0,gIn2);
// dua lounge sofa L di barat, tidak lagi bertumpuk dengan biliar/DJ
sofaIn(gIn2,0.05,L2Y,1.15,Math.PI/2,2.9,M.burgundy,'Sofa VIP selatan',2.2);
sofaIn(gIn2,1.55,L2Y,3.15,Math.PI,2.8,M.burgundy,'Sofa VIP selatan',1.5);
ibox(1.15,0.07,0.62,M.tableTop,1.35,L2Y+0.44,1.15); ibox(0.08,0.4,0.08,M.steel,1.35,L2Y+0.22,1.15);
registerFurniture('Meja kopi VIP selatan',1.35,1.15,1.15,0.62,L2Y,0);
addMenuBook(gIn2,'Meja kopi VIP selatan',1.35,L2Y+0.495,1.15,0.1,1.35,L2Y+0.495,1.15,L2Y);
sofaIn(gIn2,0.05,L2Y,-2.75,Math.PI/2,2.7,M.burgundy,'Sofa VIP utara',2.2);
sofaIn(gIn2,1.45,L2Y,-4.65,0,2.6,M.burgundy,'Sofa VIP utara',1.35);
ibox(1.05,0.07,0.58,M.tableTop,1.3,L2Y+0.44,-2.75); ibox(0.08,0.4,0.08,M.steel,1.3,L2Y+0.22,-2.75);
registerFurniture('Meja kopi VIP utara',1.3,-2.75,1.05,0.58,L2Y,0);
addMenuBook(gIn2,'Meja kopi VIP utara',1.3,L2Y+0.495,-2.75,-0.12,1.3,L2Y+0.495,-2.75,L2Y);
// mini bar VIP timur + rak botol dinding timur + stool
counter2(0.65,3.2,7.95,-0.7);
registerFurniture('Mini bar VIP',7.95,-0.7,0.9,3.45,L2Y,0);
shelfUnit(gIn2,'in2',10.02,L2Y,-3.55,2.2,2.9,4,-Math.PI/2);
registerFurniture('Rak botol mini bar VIP',10.02,-3.55,0.45,2.2,L2Y,0);
[-1.8,-0.7,0.4].forEach(z=>stool(7.0,L2Y,z,gIn2,Math.PI/2,-Math.PI/2,'Stool mini bar VIP'));
pendant(gIn2,7.95,L2Y+4.75,L2Y+2.8,-1.55,0.17); pendant(gIn2,7.95,L2Y+4.75,L2Y+2.8,0.15,0.17);
neonSign(neonTex([{text:'MINI BAR',size:84,y:88,color:'#ffb46b'}],768,180),1.6,0.38,7.95,L2Y+3.55,-2.42,0,gIn2);
// meja koktail selatan biliar
[[4.7,2.85],[7.35,2.85]].forEach(p=>{
  cyl(0.44,0.44,0.06,M.tableTop,p[0],L2Y+1.06,p[1],gIn2,18);
  ibox(0.07,1.02,0.07,M.steel,p[0],L2Y+0.53,p[1]);
  registerFurniture('Meja koktail VIP',p[0],p[1],0.9,0.9,L2Y,0);
  addMenuBook(gIn2,'Meja koktail VIP',p[0],L2Y+1.11,p[1],0.18,p[0],L2Y+1.11,p[1],L2Y);
  stool(p[0]-0.68,L2Y,p[1],gIn2,Math.PI/2,-Math.PI/2,'Stool koktail VIP');
  stool(p[0]+0.68,L2Y,p[1],gIn2,-Math.PI/2,Math.PI/2,'Stool koktail VIP');
});
// WC VIP timur-utara yang lega
ibox(0.18,4.7,1.55,M.plaster,8.3,L2Y+2.35,-6.325);
ibox(0.18,2.35,0.85,M.plaster,8.3,L2Y+3.525,-5.125);
ibox(2.1,4.7,0.18,M.plaster,9.35,L2Y+2.35,-4.7);
doorLeaf(gIn2,L2Y,8.3,-5.55,0.85,0.8,true,'toiletVip');
ibox(1.95,0.04,2.25,M.tile,9.35,L2Y+0.05,-5.9);
wcUnit(gIn2,9.75,L2Y,-6.65,0);
sinkUnit(gIn2,8.95,L2Y,-6.85,1.05,0);
registerFurniture('Kloset WC VIP',9.75,-6.65,0.55,0.85,L2Y,0);
registerFurniture('Wastafel WC VIP',8.95,-6.85,1.11,0.6,L2Y,0);
neonSign(neonTex([{text:'TOILET VIP',size:80,y:88,color:'#39e6ff'}],832,180),1.55,0.34,8.18,L2Y+3.0,-5.125,-Math.PI/2,gIn2);
// landing tangga dalam + guard bukaan (di gIn1 supaya tetap terbaca di cutaway)
ibox(1.55,0.41,0.9,M.dark,9.625,5.545,-3.22,gIn1);
ibox(1.55,0.045,0.9,M.deck,9.625,L2Y+0.02,-3.22,gIn1);
ibox(1.05,0.41,0.9,M.dark,8.325,5.545,-3.22,gIn1);
ibox(1.05,0.045,0.9,M.deck,8.325,L2Y+0.02,-3.22,gIn1);
ibox(0.06,0.06,4.47,M.steel,8.85,L2F-0.03,-1.435,gIn1);
ibox(1.55,0.06,0.06,M.steel,9.625,L2F-0.03,0.8,gIn1);
function guard2(x1,z1,x2,z2){
  const len=Math.hypot(x2-x1,z2-z1), ang=Math.atan2(z2-z1,x2-x1);
  const g=new THREE.Group(); g.position.set((x1+x2)/2,L2F,(z1+z2)/2); g.rotation.y=-ang; gIn1.add(g);
  ibox(len,0.06,0.06,M.steel,0,1.0,0,g); ibox(len,0.04,0.04,M.steel,0,0.55,0,g);
  const n=Math.max(2,Math.round(len/0.55));
  for(let i=0;i<=n;i++) ibox(0.04,1.0,0.04,M.steel,-len/2+len*i/n,0.5,0,g);
}
guard2(8.85,-2.77,8.85,0.8); // celah keluar landing z -3,67..-2,77
guard2(8.85,0.8,10.35,0.8);
ibox(0.21,0.055,0.055,M.steel,8.925,L2F+1.0,-2.77,gIn1);
pottedPlant(-0.55,L2Y,-6.45,1.15,gIn2); pottedPlant(6.75,L2Y,-6.45,1.0,gIn2);
pottedPlant(9.75,L2Y,3.45,1.0,gIn2);
// balok plafon VIP
PARENT=gRoof;
[-5.6,-3.0,-0.4,2.2,3.7].forEach(z=>ibox(11.4,0.28,0.24,M.dark,4.6,L2Y+L2H-0.2,z));
const duct3=cyl(0.24,0.24,10.6,M.potGrey,8.9,L2Y+L2H-0.55,-1.5,gRoof,14); duct3.rotation.x=Math.PI/2;
PARENT=root;

// lampu interior (intensitas siang/malam terdaftar)
addIntLight(0xffb46b,-1.1,4.35,0.7,0.3,1.1,17,gIn1);
addIntLight(0xffd9a0,-0.8,4.4,-8.2,0.25,0.8,13,gIn1); // dapur annex
addIntLight(0xbfe0ea,-8.4,4.4,-8.2,0.2,0.6,9,gIn1); // toilet annex
addIntLight(0xffa95e,-8.2,4.1,0.4,0.2,0.75,12,gIn1);
addIntLight(0xc44dff,6.75,4.35,-2.6,0.35,1.0,11,gIn1);
addIntLight(0xffc98a,4.2,L2Y+4.1,-0.7,0.3,1.05,16,gIn2);
addIntLight(0x39c8ff,4.7,L2Y+2.4,-5.2,0.18,0.65,9,gIn2);
buildBottles();
  return { root, doors: DOORS, seats: SEATS, furniture: FURNITURE, menuTables: MENU_TABLES }
}

// ---- collider & lantai pijak (koordinat model, anak root yang ter-skala) ----
// Collider = box tak terlihat; extractWorldData mengambil segitiga vertikalnya
// jadi segmen dinding (termasuk rentang y-nya). Celah hanya di bukaan pintu
// yang masih ada; dinding belakang dan dinding bawah tangga luar sekarang
// penuh tanpa celah. Daun pintu geser tidak punya collider, tapi pintu
// sudah terbuka penuh sebelum pemain sampai.
function addHavenCollision(root, furniture = []) {
  const mat = new THREE.MeshBasicMaterial({ visible: false })
  function wall(w, h, d, x, y, z) {
    const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat)
    m.position.set(x, y, z)
    m.name = 'HavenTabrak'
    m.visible = false
    root.add(m)
    return m
  }
  const wx = (x1, x2, z, y1, y2) => wall(x2 - x1, y2 - y1, 0.24, (x1 + x2) / 2, (y1 + y2) / 2, z)
  const wz = (z1, z2, x, y1, y2) => wall(0.24, y2 - y1, z2 - z1, x, (y1 + y2) / 2, (z1 + z2) / 2)
  const box2 = (x1, x2, z1, z2, y1, y2) => wall(x2 - x1, y2 - y1, z2 - z1, (x1 + x2) / 2, (y1 + y2) / 2, (z1 + z2) / 2)
  const { halfWidth: HW, halfDepth: HD, annexBackZ: BZ, annexEastX: AX, l1Height: L1H, l2DeckY: L2, l2Height: L2H } = HAVEN_LAYOUT.model
  const MID_Y = 0.14 + 18 * ((L2 - 0.14) / 36) // bordes tengah tangga luar

  // eksterior lantai 1 (satu-satunya celah: pintu utama di depan)
  wx(-HW, -6.5, HD, 0, L1H); wx(-3.9, HW, HD, 0, L1H)
  wx(AX, HW, -HD, 0, L1H) // belakang timur annex tetap tertutup
  wx(-HW, AX, BZ, 0, L1H) // dinding belakang annex dapur/toilet
  wz(BZ, -HD, AX, 0, L1H) // pipi timur annex
  wz(BZ, HD, -HW, 0, L1H)
  wz(-HD, HD, HW, 0, L1H)
  // partisi belakang lantai 1 (celah WC & dapur) + sekat WC/dapur
  wx(-HW, -7.6, -5, 0, 5.2); wx(-6.55, 0.4, -5, 0, 5.2); wx(1.35, 4.8, -5, 0, 5.2)
  wz(BZ, -5, -6.4, 0, 5.2)
  wx(4.8, 8.7, -5, 0, 5.2); wz(BZ, -5, 4.8, 0, 5.2) // backdrop panggung + sekat dapur
  // dinding barat bawah tangga dalam (celah pintu gudang z 1,35..2,25)
  wz(-2.77, 1.35, 8.9, 0, 2.6); wz(2.25, 5.6, 8.9, 0, 2.6)
  wx(8.9, HW, 0.8, 0, 2.3); wx(8.9, HW, 2.8, 0, 1.75) // partisi gudang di bawah pijakan

  // VIP lantai 2 (celah pintu VIP di depan)
  wx(-1.2, HW, -7.1, L2, L2 + L2H)
  wz(-7.1, 4.1, HW, L2, L2 + L2H)
  wz(-7.1, 4.1, -1.2, L2, L2 + L2H)
  wx(-1.2, 6.75, 4.1, L2, L2 + L2H); wx(8.45, HW, 4.1, L2, L2 + L2H)
  // partisi WC VIP (celah pintu di sisi barat z -5,55..-4,7)
  wz(-7.1, -5.55, 8.3, L2, L2 + 4.7); wx(8.3, HW, -4.7, L2, L2 + 4.7)
  // plafon VIP: collider khusus camera collision supaya kamera tidak
  // menembus atap saat pitch tinggi; jauh di atas kepala pemain.
  box2(-1.6, HW + 0.4, -7.5, 4.5, L2 + L2H, L2 + L2H + 0.34)
  // parapet atap annex (di belakang pergola/VIP, bukan area rooftop)
  wx(-HW, AX, BZ + 0.11, L2, L2 + 0.55); wz(BZ, -HD, AX - 0.11, L2, L2 + 0.55); wz(BZ, -HD, -HW + 0.11, L2, L2 + 0.55)
  // dinding belakang pergola + railing balkon/rooftop
  wx(-10.2, -1.4, -6.95, L2, L2 + 4.2)
  wz(-7.25, 7.25, -10.2, L2, L2 + 1.05)
  wx(-10.2, 10.2, 7.25, L2, L2 + 1.05)
  wz(4.1, 6.15, 10.2, L2, L2 + 1.05)
  // guard bukaan tangga dalam (celah keluar landing di utara)
  wz(-2.77, 0.8, 8.85, L2, L2 + 1.0)
  wx(8.85, HW, 0.8, L2, L2 + 1.0)

  // furnitur terdaftar (sofa/kursi/stool/meja/panggung/dll) jadi collider
  // setinggi ~1 satuan model dari lantainya; pemain duduk melewati fisika
  // ini lewat state duduk, berdiri lagi di titik keluar di luar kotak.
  furniture.forEach((f) => box2(f.x1, f.x2, f.z1, f.z2, f.yBase, f.yBase + 1.05))

  // tangga luar: sisi jalur, guard bordes & landing atas
  wz(2.4, 7.0, 13.09, 0, 3.2)
  wz(2.4, 7.0, 11.94, 0, 3.2)
  wz(2.4, 6.6, 10.79, 2.6, L2 + 1.0) // berhenti di tepi landing: celah masuk dari balkon
  wz(2.4, 7.0, 11.94, 2.6, L2 + 1.0)
  wx(10.79, 13.09, 1.2, MID_Y - 0.2, MID_Y + 1.05)
  wz(1.2, 2.4, 10.79, MID_Y - 0.2, MID_Y + 1.05)
  wz(1.2, 2.4, 13.09, MID_Y - 0.2, MID_Y + 1.05)
  wx(10.2, 12.06, 7.61, L2, L2 + 1.05)
  wz(7.04, 7.61, 12.06, L2, L2 + 1.05)
  // planter depan
  box2(2.6, 7.8, 7.75, 8.35, 0, 0.75)

  // ---- lantai pijak ----
  const floorMat = new THREE.MeshBasicMaterial({ visible: false })
  function floor(x1, x2, z1, z2, y) {
    const m = new THREE.Mesh(new THREE.PlaneGeometry(x2 - x1, z2 - z1), floorMat)
    m.rotation.x = -Math.PI / 2
    m.position.set((x1 + x2) / 2, y, (z1 + z2) / 2)
    m.name = 'HavenLantai'
    m.visible = false
    m.userData.walkFloor = true
    root.add(m)
  }
  floor(-20.5, 15.5, -13.5, 17.5, 0.14)        // tapak plot/teras/trotoar/parkir/jalan belakang
  floor(-HW, HW, -HD, HD, 0.14)                // lantai 1
  floor(-HW, AX, BZ, -HD, 0.14)                // lantai annex dapur/toilet
  floor(-10.2, 8.85, -7.25, 7.25, L2 + 0.045)  // dek barat + VIP
  floor(8.85, 10.2, 0.8, 7.25, L2 + 0.045)     // dek timur selatan bukaan
  floor(8.85, 10.2, -7.25, -3.67, L2 + 0.045)  // dek timur utara bukaan
  floor(8.85, 10.2, -3.67, -2.77, L2 + 0.045)  // landing tangga dalam
  // anak tangga dalam (31 pijakan naik ke utara)
  const rH = (L2 + 0.045 - 0.12) / 32
  for (let i = 0; i < 31; i++) {
    const tz = 5.6 - 0.27 * (i + 0.5)
    floor(8.9, 10.2, tz - 0.16, tz + 0.16, 0.12 + rH * (i + 1))
  }
  // anak tangga luar: jalur bawah, bordes, jalur atas, landing atas
  const RISER = (L2 - 0.14) / 36
  for (let i = 0; i < 17; i++) {
    const tz = 2.4 + 0.27 * (17 - i - 0.5)
    floor(11.97, 13.09, tz - 0.16, tz + 0.16, 0.14 + RISER * (i + 1))
  }
  floor(10.79, 13.09, 1.17, 2.43, 0.14 + 18 * RISER)
  for (let i = 0; i < 17; i++) {
    const tz = 2.4 + 0.27 * (i + 0.5)
    floor(10.79, 11.91, tz - 0.16, tz + 0.16, 0.14 + RISER * (19 + i))
  }
  floor(10.2, 12.1, 6.7, 7.65, L2 + 0.045)
}

// Pasang bar ke scene peta LPM. Hanya kotak fasilitas TPX_Buildings_F12
// yang disembunyikan + ditandai replaced; nol rumah warga hilang.
export function addHavenBar(scene) {
  if (!scene || scene.userData.havenBar) return scene?.userData.havenReplaced || []
  const { x: PX, y: PY, base: BASE } = HAVEN_PLOT
  const replaced = []
  const facility = scene.getObjectByName('TPX_Buildings_F12')
  if (facility) {
    facility.visible = false
    facility.userData.replaced = true
    facility.traverse((o) => { if (o.isMesh) o.userData.replaced = true })
    scene.userData.havenReplacedFacility = 'TPX_Buildings_F12'
  }
  const { root, doors, seats, furniture, menuTables } = buildHavenModel()
  addHavenCollision(root, furniture)
  root.traverse((o) => {
    if (o.isMesh && o.name !== 'HavenTabrak' && o.name !== 'HavenLantai') o.userData.noCollide = true
  })
  const wrap = new THREE.Group()
  wrap.name = 'TPX_Buildings_Haven'
  wrap.position.set(PX, PY, BASE)
  wrap.rotation.z = -Math.PI / 2
  const tilt = new THREE.Group()
  tilt.rotation.x = Math.PI / 2
  tilt.add(root)
  wrap.add(tilt)
  scene.add(wrap)
  // model (mx, my, mz) -> dunia (PX - 1.25mz, BASE + 1.12my, -(PY - 1.25mx))
  const toWorld = (mx, my, mz) => [PX - mz * SX, BASE + my * SY, -(PY - mx * SX)]
  doors.forEach((d) => {
    const [mx, my, mz] = d.center
    d.leaf.userData.havenDoor = {
      id: d.id,
      closedX: d.closedX,
      closedZ: d.closedZ,
      slideX: d.slideX,
      slideZ: d.slideZ,
      centerWorld: toWorld(mx, my, mz),
    }
  })
  // Titik duduk dunia: posisi root karakter saat pose SitDown selesai.
  // Root digeser ke depan dari titik tengah dudukan per tipe (lihat
  // HAVEN_SEAT_POSE) dan tingginya permukaan dudukan - rootDrop, jadi
  // pantat tepat di permukaan, pinggul di atas dudukan, betis di depan
  // badan furniture. Metadata ukur (seatTopY, hips*, clearance) dipakai
  // test-seat-ux.mjs buat memverifikasi semua 134 titik.
  const pose = HAVEN_SEAT_POSE
  scene.userData.havenSeats = seats.map((s) => {
    const [cx, floorY, cz] = toWorld(s.x, s.y, s.z)
    const [exitX, , exitZ] = toWorld(s.exitX, s.y, s.exitZ)
    const yaw = Math.atan2(-Math.cos(s.ry), Math.sin(s.ry))
    const fx = Math.sin(yaw)
    const fz = Math.cos(yaw)
    const fwd = pose.forwardByKind[s.kind] ?? 0.18
    const seatTopY = floorY + s.seatH * SY
    const x = cx + fx * fwd
    const z = cz + fz * fwd
    const y = seatTopY - pose.rootDrop
    const hipsOffset = fwd - pose.hipsBehindRoot
    return {
      id: s.id,
      label: s.label,
      type: s.type,
      kind: s.kind,
      x,
      y,
      z,
      floorY,
      yaw,
      exitX,
      exitZ,
      centerX: cx,
      centerZ: cz,
      seatTopY,
      forwardShift: fwd,
      hipsX: cx + fx * hipsOffset,
      hipsY: y + pose.hipsAboveRoot,
      hipsZ: cz + fz * hipsOffset,
      hipsOffset,
      buttY: y + pose.buttAboveRoot,
      feetY: y + 0.01,
      backClearance: hipsOffset - pose.torsoBack + s.geom.back * SX,
      frontClearance: s.geom.front * SX - hipsOffset,
      shinClearance: fwd - pose.shinRadius - s.geom.baseFront * SX,
      sideClearance: s.geom.side * SX - pose.halfBodyWidth,
    }
  })
  scene.userData.havenFurniture = furniture
  // Meja menu dunia: posisi buku di atas meja + lantai mejanya, buat
  // klik meja dan animasi buku ke tangan di TownWalk.
  scene.userData.havenMenuTables = menuTables.map((t) => {
    const [x, y, z] = toWorld(t.x, t.y, t.z)
    const [, floorY] = toWorld(t.x, t.floorY, t.z)
    return { id: t.id, label: t.label, x, y, z, floorY }
  })
  // Meja biliard VIP lantai 2 dunia: pusat bola di atas felt
  // (model 4,2 / L2Y+0,925 / -0,7), buat mode main biliard.
  const [poolX, poolY, poolZ] = toWorld(4.2, HAVEN_LAYOUT.model.l2DeckY + 0.925, -0.7)
  const [, poolFloorY] = toWorld(4.2, HAVEN_LAYOUT.model.l2DeckY, -0.7)
  scene.userData.havenBilliard = {
    label: 'Meja biliar VIP', x: poolX, y: poolY, z: poolZ, floorY: poolFloorY,
  }
  scene.userData.havenLayout = HAVEN_LAYOUT
  scene.userData.havenBar = true
  scene.userData.havenReplaced = replaced
  // spawn Jelajahi: parkir depan pintu utama (sisi barat), menghadap bar
  const [spawnX, spawnY, spawnZ] = toWorld(-5.2, 0.14, 13.0)
  scene.userData.havenSpawn = { x: spawnX, y: spawnY, z: spawnZ, yaw: Math.PI / 2 }
  return replaced
}

export function collectHavenDoors(root) {
  const doors = []
  if (!root) return doors
  root.traverse((o) => {
    const d = o.userData?.havenDoor
    if (d) { o.position.x = d.closedX; o.position.z = d.closedZ; doors.push({ ...d, leaf: o, t: 0, target: 0 }) }
  })
  return doors
}

export function collectHavenSeats(root) {
  return root?.userData?.havenSeats || []
}

// Buka pintu yang pemainnya dekat (radius buka 3,4 m, tutup lagi lewat
// 4,2 m), geser daunnya halus ke samping. pos = posisi pemain dunia.
export function updateHavenDoors(doors, pos, dt) {
  if (!doors?.length || !pos) return
  const step = Math.min(1, dt * 3.2)
  doors.forEach((d) => {
    const [cx, cy, cz] = d.centerWorld
    const dist = Math.hypot(pos.x - cx, pos.z - cz)
    const sameFloor = Math.abs(pos.y - (cy - 1.2)) < 2.4
    if (sameFloor && dist < 3.4) d.target = 1
    else if (!sameFloor || dist > 4.2) d.target = 0
    if (d.t !== d.target) {
      d.t += Math.sign(d.target - d.t) * Math.min(step, Math.abs(d.target - d.t))
      const e = d.t * d.t * (3 - 2 * d.t)
      d.leaf.position.x = d.closedX + d.slideX * e
      d.leaf.position.z = d.closedZ + d.slideZ * e
    }
  })
}

export function collectHavenMenuTables(root) {
  return root?.userData?.havenMenuTables || []
}

// Sembunyikan/tampilkan lagi buku fisik di satu meja (selama buku itu
// dipegang karakter, buku di mejanya tidak boleh dobel).
export function setHavenMenuBookVisible(root, id, visible) {
  if (!root || !id) return false
  let found = false
  root.traverse((o) => {
    if (o.userData?.havenMenuBookId === id) { o.visible = visible; found = true }
  })
  return found
}

export function collectHavenBilliard(root) {
  return root?.userData?.havenBilliard || null
}
