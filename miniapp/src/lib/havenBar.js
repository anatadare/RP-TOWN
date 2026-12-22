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
// (1.25, 1.12, 1.25) seperti model aslinya. Wrapper TPX_Buildings_Haven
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
function sofaIn(parent,x,y,z,ry,len,mat){
  const g=new THREE.Group(); g.position.set(x,y,z); g.rotation.y=ry; parent.add(g);
  ibox(len,0.42,0.95,mat,0,0.32,0,g);
  ibox(len,0.72,0.26,mat,0,0.72,-0.4,g);
  ibox(0.28,0.62,0.95,mat,-len/2+0.14,0.52,0,g);
  ibox(0.28,0.62,0.95,mat, len/2-0.14,0.52,0,g);
  const n=Math.max(2,Math.round(len/0.85));
  for(let i=0;i<n;i++) ibox(len/n-0.07,0.14,0.8,mat,-len/2+len*(i+0.5)/n,0.58,0.03,g);
  return g;
}
function chairIn(parent,x,y,z,ry){
  const g=new THREE.Group(); g.position.set(x,y,z); g.rotation.y=ry; parent.add(g);
  ibox(0.46,0.06,0.44,M.leather,0,0.46,0,g);
  ibox(0.46,0.52,0.06,M.leather,0,0.76,-0.2,g);
  [[-0.19,-0.18],[0.19,-0.18],[-0.19,0.18],[0.19,0.18]].forEach(l=>ibox(0.05,0.46,0.05,M.steel,l[0],0.23,l[1],g));
}
function doorLeaf(parent,yBase,x,z,w,open,alongZ,id){
  // sliding version: leaf covers the gap, slides sideways over the wall
  if(alongZ){
    solidLeaf(id,parent,x-0.08,yBase,z+w/2,Math.abs(w),2.05,0,-Math.abs(w)-0.08,[x,yBase+1.1,z+w/2],M.woodH,true);
  }else{
    const cx=x+w/2;
    solidLeaf(id,parent,cx,yBase,z+0.08,Math.abs(w),2.05,(w>0?-1:1)*(Math.abs(w)+0.08),0,[cx,yBase+1.1,z],M.woodH,false);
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

// ---------- site: terrace, sidewalk, parking (trimmed to the map plot) ----------
const groundMat = new THREE.MeshStandardMaterial({color:0x4a4442, roughness:1});
const plot = box(31.5,0.1,20.5,groundMat,-1.6,-0.05,1.9); plot.castShadow=false;
const terrace=box(8.4,0.14,13.6,M.deck,-13.2,0.07,0.4); terrace.castShadow=false;
const walk=box(31.5,0.14,2.6,M.concrete,-1.6,0.07,7.55); walk.castShadow=false;
const parking=box(13.5,0.12,5.2,M.asphalt,3.4,0.06,11.4); parking.castShadow=false;
for(let i=0;i<5;i++){ const ln=box(0.14,0.02,4.6,M.white,-2.2+i*2.9,0.13,11.4); ln.castShadow=false; }
const curb=box(13.5,0.16,0.3,M.concrete,3.4,0.08,14.1); curb.castShadow=false;

// ---------- L1 shell: 18 x 12.5 grid, h 4.0, front z=+6.25 (hollow, real interior) ----------
box(11.42,4,0.25,M.brick,-3.29,2,-6.12);                     // back wall, west of EXIT door
box(1.62,4,0.25,M.brick,8.19,2,-6.12);                       // back wall, east of EXIT door
box(0.96,1.85,0.25,M.brick,6.9,3.08,-6.12);                  // header over EXIT door
box(0.25,4,11.55,M.brick,8.87,2,-0.475);                     // right wall, south of staff door
box(0.25,1.85,0.95,M.brick,8.87,3.08,5.78);                  // header over staff door
box(0.25,4,4.25,M.brick,-8.87,2,-4.12);                      // left wall, back segment
box(0.25,4,0.45,M.brick,-8.87,2,6.02);                       // left wall, front pier
box(0.25,1.14,7.8,M.woodH,-8.87,3.43,1.9);                   // left header over glass
box(0.25,0.12,7.8,M.dark,-8.87,0.06,1.9);                    // left sill
// front wall (hidden in Interior Lt.1 cutaway)
box(3.55,4,0.25,M.brick,-7.22,2,6.12,gFront1);
box(6.85,4,0.25,M.brick,5.57,2,6.12,gFront1);
box(7.6,1.14,0.25,M.dark,-1.65,3.43,6.12,gFront1);
box(7.6,0.12,0.25,M.dark,-1.65,0.06,6.12,gFront1);
box(11.6,1.25,0.28,M.dark,-3.2,3.38,6.32,gFront1);           // fascia band
box(0.7,4,0.7,M.dark,-5.9,2,6.1,gFront1);
box(0.7,4,0.7,M.dark,2.6,2,6.1,gFront1);
// storefront glass (real interior behind), entrance doors separate
plane(5.31,2.75,M.glass,-0.5,1.48,6.18,0,gFront1);
for(let i=0;i<=4;i++) box(0.09,2.75,0.09,M.darker,-3.16+i*1.33,1.48,6.2,gFront1);
box(7.7,0.1,0.1,M.darker,-1.65,2.88,6.2,gFront1); box(7.7,0.1,0.1,M.darker,-1.65,0.1,6.2,gFront1);
// left glass wall + vertical wood slats between panes
plane(7.8,2.75,M.glass,-8.87,1.48,1.9,-Math.PI/2);
for(let i=0;i<=5;i++){
  box(0.09,2.75,0.09,M.darker,-8.9,1.48,-1.9+i*1.56);
  box(0.12,2.75,0.2,M.woodV,-8.98,1.48,-1.9+i*1.56);
}
box(0.14,4,0.55,M.woodH,-9.02,2,5.95);
box(0.14,4,0.55,M.woodH,-9.02,2,-2.2);
// entrance: glass double doors + canopy, under main sign
const doorGlass1=new THREE.MeshPhysicalMaterial({color:0xffd9b0,roughness:.08,transparent:true,opacity:.3});
glassLeaf('utamaKiri',gFront1,-4.96,0.05,6.2,1.18,2.62,-1.2,[-4.35,1.3,6.2],doorGlass1);
glassLeaf('utamaKanan',gFront1,-3.74,0.05,6.2,1.18,2.62,1.2,[-4.35,1.3,6.2],doorGlass1);
box(2.5,0.1,0.14,M.darker,-4.35,2.86,6.2,gFront1);
box(2.4,0.05,0.34,M.steel,-4.35,0.03,6.2,gFront1);
const canopy=box(3.6,0.14,1.15,M.darker,-4.35,2.98,6.85,gFront1); canopy.rotation.x=0.1;
[-6.35,-2.35].forEach(x=>{
  box(0.16,0.34,0.14,M.darker,x,2.1,6.3,gFront1);
  const s=new THREE.Mesh(new THREE.SphereGeometry(0.09,10,8),M.bulb); s.position.set(x,2.1,6.43); gFront1.add(s);
});

// neon signs L1
function neonSign(tex,w,h,x,y,z,ry,parent){
  const m=plane(w,h,new THREE.MeshBasicMaterial({map:tex,transparent:true,side:THREE.DoubleSide,toneMapped:false}),x,y,z,ry,parent);
  m.castShadow=false; return m;
}
neonSign(neonTex([
  {text:'THE HAVEN',size:118,y:118,color:'#ff4dd8'},
  {text:'BAR & LOUNGE',size:56,y:222,color:'#39e6ff'}
],1024,300),4.6,1.35,-3.55,3.42,6.52,0,gFront1);
neonSign(neonTex([
  {text:'LIVE MUSIC - COCKTAILS',size:74,y:96,color:'#ff4dd8'}
],1280,190),4.9,0.73,6.05,3.15,6.36,0,gFront1);

// ---------- L1 roof terrace slab + parapet + purple neon trim ----------
PARENT=gUpper;
// slab segmented around the internal-stair opening (x 7.45..9.15, z -3.3..0.9)
box(16.7,0.32,13,M.dark,-0.9,4.16,0);
box(1.8,0.32,3.2,M.dark,8.35,4.16,-4.9);
box(1.8,0.32,5.6,M.dark,8.35,4.16,3.7);
box(16.55,0.1,12.8,M.deck,-0.875,4.36,0).castShadow=false;
box(1.75,0.1,3.1,M.deck,8.275,4.36,-4.85).castShadow=false;
box(1.75,0.1,5.5,M.deck,8.275,4.36,3.65).castShadow=false;
function neonStrip(w,d,x,y,z,parent){
  const s=box(w,0.07,d,M.neonPurple,x,y,z,parent); s.castShadow=false; return s;
}
neonStrip(18.56,0.07,0,4.05,6.52);
neonStrip(0.07,13.06,-9.28,4.05,0);
neonStrip(0.07,13.06,9.28,4.05,0);

// balcony railing: glass + top rail + posts (front & left)
function railing(x1,z1,x2,z2){
  const len=Math.hypot(x2-x1,z2-z1), ang=Math.atan2(z2-z1,x2-x1);
  const g=new THREE.Group(); g.position.set((x1+x2)/2,4.41,(z1+z2)/2); g.rotation.y=-ang; PARENT.add(g);
  const gl=box(len,0.95,0.04,M.railGlass,0,0.52,0,g); gl.castShadow=false;
  box(len,0.07,0.09,M.steel,0,1.03,0,g);
  const n=Math.max(2,Math.round(len/1.7));
  for(let i=0;i<=n;i++) box(0.06,1.05,0.06,M.steel,-len/2+len*i/n,0.52,0,g);
}
railing(-9.05,6.3,9.05,6.3);
railing(-9.05,6.3,-9.05,-3.4);
railing(9.05,5.46,9.05,3.2); // opening z 5.46..6.3: stair top landing enters the balcony here

// hanging plants on parapet front
for(let i=0;i<8;i++){
  const x=-8.2+i*2.05; // stops short of the stair entry corner
  box(0.9,0.34,0.42,M.potGrey,x,4.5,6.18);
  const bush=new THREE.Mesh(new THREE.SphereGeometry(0.42,8,6),i%2?M.green:M.green2);
  bush.scale.set(1.25,0.62,0.8); bush.position.set(x,4.78,6.18); bush.castShadow=true; PARENT.add(bush);
  const vine=box(0.42,0.55+((i*37)%3)*0.14,0.12,M.green,x+0.15,4.12,6.56); vine.castShadow=false;
}

// ---------- L2 indoor VIP shell (right), footprint within 15x12 grid ----------
const L2Y=4.41, L2H=3.55, L2F=L2Y+0.0425; // L2F = top of VIP floor finish; internal stair lands flush on it
box(8.2,L2H,0.25,M.brick,4.9,L2Y+L2H/2,-5.87);               // back wall
box(0.25,L2H,8.9,M.brick,8.87,L2Y+L2H/2,-1.55);              // right wall
box(0.25,L2H,4.8,M.dark,0.92,L2Y+L2H/2,-3.6);                // left wall, back segment
box(0.25,0.85,4.1,M.dark,0.92,L2Y+L2H-0.42,0.85);            // left header over glass
box(0.25,0.5,4.1,M.dark,0.92,L2Y+0.25,0.85);                 // left sill
plane(4.1,2.2,M.glass,0.92,L2Y+1.6,0.85,-Math.PI/2);         // glass to pergola rooftop
for(let i=0;i<=3;i++) box(0.09,2.2,0.09,M.darker,0.9,L2Y+1.6,-1.2+i*1.37);
// vertical wood slats on right wall exterior
box(0.18,L2H,5.2,M.woodV,9.05,L2Y+L2H/2,-3.4);
box(0.18,L2H,2.6,M.woodV,9.05,L2Y+L2H/2,1.6);
// roof slab + neon trim + AC units (hidden in Interior Lt.2 cutaway)
box(9.0,0.34,9.7,M.dark,4.9,L2Y+L2H+0.17,-1.55,gRoof);
neonStrip(9.06,0.07,4.9,L2Y+L2H+0.02,3.33,gRoof);
neonStrip(0.07,9.76,9.43,L2Y+L2H+0.02,-1.55,gRoof);
neonStrip(0.07,9.76,0.37,L2Y+L2H+0.02,-1.55,gRoof);
function acUnit(x,z,w){
  box(w,0.85,1.5,M.potGrey,x,L2Y+L2H+0.76,z,gRoof);
  const fan=new THREE.Mesh(new THREE.CylinderGeometry(0.42,0.42,0.08,20),M.darker);
  fan.position.set(x-w/4,L2Y+L2H+1.22,z); gRoof.add(fan);
}
acUnit(1.8,-3.6,2.4); acUnit(6.4,-4.2,2.0);
const duct=new THREE.Mesh(new THREE.CylinderGeometry(0.34,0.34,1.1,14),M.potGrey);
duct.position.set(8.2,L2Y+L2H+0.85,-2.2); duct.castShadow=true; gRoof.add(duct);

// VIP glass front + double door from the balcony (hidden in Interior Lt.2 cutaway)
PARENT=gFront2;
box(1.7,L2H,0.18,M.woodV,8.15,L2Y+L2H/2,2.95);               // front-right wood pier
box(6.5,0.85,0.25,M.dark,4.05,L2Y+L2H-0.42,2.82);            // header
box(4.55,0.25,0.25,M.dark,3.07,L2Y+0.12,2.82);               // sill (door side open)
plane(4.5,2.5,M.glass,3.1,L2Y+1.45,2.9);
for(let i=0;i<=3;i++) box(0.09,2.5,0.09,M.darker,0.85+i*1.5,L2Y+1.45,2.93);
box(6.5,0.1,0.1,M.darker,4.05,L2Y+2.72,2.93);
const doorGlass=new THREE.MeshPhysicalMaterial({color:0xffd9b0,roughness:.08,transparent:true,opacity:.3});
glassLeaf('vipKiri',gFront2,5.83,L2Y,2.97,0.9,2.3,-0.95,[6.3,L2Y+1.2,2.95],doorGlass);
glassLeaf('vipKanan',gFront2,6.77,L2Y,2.97,0.9,2.3,0.95,[6.3,L2Y+1.2,2.95],doorGlass);
box(2.02,0.12,0.14,M.darker,6.3,L2Y+2.41,2.94);
box(0.1,2.41,0.14,M.darker,5.35,L2Y+1.2,2.94);
box(0.1,2.41,0.14,M.darker,7.25,L2Y+1.2,2.94);
box(1.9,0.05,0.3,M.steel,6.3,L2Y+0.025,2.98);
const doorLight=box(1.9,0.05,0.05,M.bulb,6.3,L2Y+2.53,2.98); doorLight.castShadow=false;
neonSign(neonTex([
  {text:'VIP LOUNGE & ROOFTOP',size:76,y:98,color:'#ff4dd8'}
],1280,195),4.7,0.72,5.4,L2Y+3.12,3.0,0,gFront2);
PARENT=gUpper;

// ---------- rooftop pergola + outdoor bar (left) ----------
// back wall wood slats with bottle shelves
box(7.6,3.1,0.24,M.woodV,-2.9,L2Y+1.55,-5.9);
shelfUnit(gUpper,'upper',-2.9,L2Y+0.95,-5.62,6.4,2.1,3,0);
box(6.6,1.06,0.85,M.woodH,-2.9,L2Y+0.53,-4.55);          // outdoor bar counter
box(6.9,0.09,1.05,M.darker,-2.9,L2Y+1.1,-4.55);
// pergola posts + beams
const pergola=new THREE.Group(); gUpper.add(pergola);
[-8.6,-5.4,-2.2,0.9].forEach(x=>{
  box(0.3,3.15,0.3,M.woodBeam,x,L2Y+1.57,4.9,pergola);
  box(0.3,3.15,0.3,M.woodBeam,x,L2Y+1.57,-2.6,pergola);
  const brace=box(0.16,1.15,0.16,M.woodBeam,x,L2Y+2.72,4.42,pergola); brace.rotation.x=0.72;
});
box(10.4,0.34,0.34,M.woodBeam,-3.85,L2Y+3.28,4.9,pergola);
box(10.4,0.34,0.34,M.woodBeam,-3.85,L2Y+3.28,-2.6,pergola);
for(let i=0;i<9;i++) box(0.22,0.26,8.6,M.woodBeam,-8.7+i*1.22,L2Y+3.52,1.15,pergola);

// string lights: catenary wires + bulbs
const bulbGeo=new THREE.SphereGeometry(0.055,8,6);
const bulbPts=[];
function stringLight(x1,y1,z1,x2,y2,z2,sag,n,parent){
  const pts=[];
  for(let i=0;i<=24;i++){
    const t=i/24;
    pts.push(new THREE.Vector3(
      x1+(x2-x1)*t, y1+(y2-y1)*t - Math.sin(t*Math.PI)*sag, z1+(z2-z1)*t));
  }
  const line=new THREE.Line(new THREE.BufferGeometry().setFromPoints(pts),M.wire);
  (parent||root).add(line);
  for(let i=1;i<n;i++){
    const t=i/n;
    bulbPts.push([x1+(x2-x1)*t, y1+(y2-y1)*t-Math.sin(t*Math.PI)*sag-0.09, z1+(z2-z1)*t, parent===gUpper?1:0]);
  }
}
// pergola strings
for(let i=0;i<4;i++){
  const z=-2.2+i*2.2;
  stringLight(-8.6,L2Y+3.1,z,0.9,L2Y+3.1,z,0.42,15,gUpper);
}
stringLight(-8.6,L2Y+3.1,4.9,-8.6,L2Y+3.1,-2.6,0.4,12,gUpper);
// ground terrace strings on poles (left)
[[-16.9,6.4],[-16.9,0.4],[-16.9,-5.2]].forEach(p=>box(0.12,3.6,0.12,M.darker,p[0],1.8,p[1]));
stringLight(-16.9,3.55,6.4,-9.2,3.7,5.6,0.5,12);
stringLight(-16.9,3.55,0.4,-9.2,3.7,1.2,0.5,12);
stringLight(-16.9,3.55,-5.2,-9.2,3.7,-3.4,0.5,12);
stringLight(-16.9,3.55,6.4,-16.6,3.55,-5.2,0.55,16);
const dummy=new THREE.Object3D();
[[0,root],[1,gUpper]].forEach(pair=>{
  const pts=bulbPts.filter(p=>p[3]===pair[0]);
  const im=new THREE.InstancedMesh(bulbGeo,M.bulb,pts.length);
  pts.forEach((p,i)=>{ dummy.position.set(p[0],p[1],p[2]); dummy.updateMatrix(); im.setMatrixAt(i,dummy.matrix); });
  pair[1].add(im);
});

// ---------- furniture: tables, chairs, stools, sofas, planters ----------
PARENT=root;
function tableSet(x,y,z,ry,parent){
  const g=new THREE.Group(); g.position.set(x,y,z); g.rotation.y=ry||0; (parent||root).add(g);
  box(1.05,0.07,1.05,M.tableTop,0,0.74,0,g);
  box(0.09,0.74,0.09,M.steel,0,0.37,0,g);
  [[-0.78,0,Math.PI/2],[0.78,0,-Math.PI/2],[0,-0.78,0],[0,0.78,Math.PI]].forEach(c=>{
    const ch=new THREE.Group(); ch.position.set(c[0],0,c[1]); ch.rotation.y=c[2]; g.add(ch);
    box(0.46,0.06,0.44,M.chair,0,0.46,0,ch);
    box(0.46,0.55,0.06,M.chair,0,0.78,-0.21,ch);
    [[-0.19,-0.18],[0.19,-0.18],[-0.19,0.18],[0.19,0.18]].forEach(l=>box(0.05,0.46,0.05,M.steel,l[0],0.23,l[1],ch));
  });
  return g;
}
function stool(x,y,z,parent){
  const g=new THREE.Group(); g.position.set(x,y,z); (parent||root).add(g);
  const seat=new THREE.Mesh(new THREE.CylinderGeometry(0.21,0.21,0.07,14),M.tableTop);
  seat.position.y=0.78; seat.castShadow=true; g.add(seat);
  box(0.06,0.78,0.06,M.steel,0,0.39,0,g);
  const base=new THREE.Mesh(new THREE.CylinderGeometry(0.2,0.22,0.04,14),M.steel);
  base.position.y=0.02; g.add(base);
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
// ground terrace tables (left) + front tables
tableSet(-13.6,0.14,4.6,0.2); tableSet(-11.4,0.14,4.4,-0.15);
tableSet(-13.8,0.14,1.6,0.1); tableSet(-11.5,0.14,1.4,0.35);
tableSet(-13.5,0.14,-1.8,-0.2); tableSet(-11.6,0.14,-2.1,0.15);
tableSet(0.6,0.14,8.6,0.1); tableSet(3.4,0.14,8.6,-0.1); tableSet(6.2,0.14,8.6,0.2);
planter(-16.2,0.14,3.2,3.4,Math.PI/2); planter(-16.2,0.14,-2.6,3.4,Math.PI/2);
planter(6.3,0.14,7.1,4.6,0);
pottedPlant(-6.6,0.14,7.3,1.15); pottedPlant(-2.1,0.14,7.3,1.15);
pottedPlant(-8.2,L2Y,5.6,1.0,gUpper); pottedPlant(0.2,L2Y,-3.6,1.0,gUpper);
// rooftop: high tables + stools along balcony, sofas under pergola
PARENT=gUpper;
[-6.8,-4.2,-1.6,1.2,3.8].forEach(x=>{ // east end kept clear: stair entry to VIP door path
  const t=new THREE.Mesh(new THREE.CylinderGeometry(0.42,0.42,0.06,16),M.tableTop);
  t.position.set(x,L2Y+1.06,5.35); t.castShadow=true; gUpper.add(t);
  box(0.07,1.06,0.07,M.steel,x,L2Y+0.53,5.35);
  stool(x-0.62,L2Y,5.35,gUpper); stool(x+0.62,L2Y,5.35,gUpper);
});
for(let i=0;i<7;i++) stool(-5.6+i*0.92,L2Y,-3.55,gUpper);
function sofa(x,z,ry){
  const g=new THREE.Group(); g.position.set(x,L2Y,z); g.rotation.y=ry; gUpper.add(g);
  const sm=new THREE.MeshStandardMaterial({color:0x8b7d72,roughness:1});
  box(2.5,0.45,1.0,sm,0,0.32,0,g); box(2.5,0.75,0.28,sm,0,0.72,-0.42,g);
  box(0.3,0.65,1.0,sm,-1.22,0.55,0,g); box(0.3,0.65,1.0,sm,1.22,0.55,0,g);
}
sofa(-6.9,1.8,Math.PI/2); sofa(-6.9,-1.2,Math.PI/2);
tableSet(-4.6,L2Y,0.4,0.3,gUpper);
PARENT=root;

// ---------- external steel stair, right side (switchback, two parallel lanes) ----------
// Lower lane (outer) rises from the front sidewalk pad to a mid landing;
// upper lane (inner) rises back to a top landing flush with the L2 balcony
// deck, entering through the opening in the right balcony railing, then
// across the balcony to the VIP glass door. 27 risers x 0.158 m, tread
// 0.27 m, lane width 1.12 m, mid landing 1.2 m deep.
const stair=new THREE.Group(); root.add(stair);
const PAD_Y=0.14, DECK_Y=L2Y;                 // sidewalk pad top / balcony deck top
const RISER=(DECK_Y-PAD_Y)/27, TREAD=0.27, LANE_W=1.12;
const IN_X=9.95, OUT_X=11.13;                // lane centres (inner / outer)
const LAND_Z0=0.75, LAND_Z1=1.95;            // mid landing z range
const MID_Y=PAD_Y+13*RISER;                  // mid landing level (13 risers up)
const TOP_Z=LAND_Z1+13*TREAD;                // 5.46: upper flight meets top landing
// concrete pad under the stair, flush with and joining the front sidewalk
const stairPad=box(3.1,0.14,6.6,M.concrete,10.55,0.07,3.6,stair); stairPad.castShadow=false;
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
    slopedBeam(ex,zStart-dir*0.05,yStart-0.12,zB+dir*0.1,yB-0.12,0.05,0.3,M.darker); // stringer
    slopedBeam(ex,zStart-dir*0.18,yStart+0.95,zB+dir*0.28,yB+0.95,0.055,0.055);      // handrail
    slopedBeam(ex,zStart-dir*0.05,yStart+0.52,zB+dir*0.15,yB+0.52,0.04,0.04);        // mid rail
    for(let i=0;i<risers-1;i+=2){
      const z=zStart+dir*TREAD*(i+0.5), y=yStart+RISER*(i+1);
      box(0.035,0.95,0.035,M.steel,ex,y+0.475,z,stair);                               // balusters
    }
    box(0.06,1.0,0.06,M.steel,ex,yStart+0.5,zStart-dir*0.12,stair);                   // newel posts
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
flight(OUT_X,LAND_Z1+12*TREAD,-1,PAD_Y,13);   // lower flight: sidewalk up to mid landing
flight(IN_X,LAND_Z1,1,MID_Y,14);              // upper flight: mid landing up to balcony
// mid landing (bordes) spanning both lanes
box(2.36,0.1,LAND_Z1-LAND_Z0,M.steel,(IN_X+OUT_X)/2,MID_Y-0.05,(LAND_Z0+LAND_Z1)/2,stair);
box(2.36,0.22,0.06,M.darker,(IN_X+OUT_X)/2,MID_Y-0.16,LAND_Z0+0.03,stair);
box(0.06,0.22,LAND_Z1-LAND_Z0,M.darker,OUT_X+LANE_W/2-0.03,MID_Y-0.16,(LAND_Z0+LAND_Z1)/2,stair);
guardRail(IN_X-LANE_W/2+0.03,LAND_Z0+0.03,OUT_X+LANE_W/2-0.03,LAND_Z0+0.03,MID_Y); // north guard
guardRail(IN_X-LANE_W/2+0.03,LAND_Z0+0.03,IN_X-LANE_W/2+0.03,LAND_Z1-0.05,MID_Y);  // west guard
guardRail(OUT_X+LANE_W/2-0.03,LAND_Z0+0.03,OUT_X+LANE_W/2-0.03,LAND_Z1-0.05,MID_Y);// east guard
// top landing flush with the balcony deck, bridging the gap to the deck edge;
// west side open through the balcony railing opening onto the deck
box(1.58,0.12,0.96,M.steel,9.8,DECK_Y-0.09,TOP_Z+0.48,stair);
box(1.58,0.03,0.96,M.deck,9.8,DECK_Y-0.015,TOP_Z+0.48,stair).castShadow=false;
guardRail(9.05,TOP_Z+0.9,10.56,TOP_Z+0.9,DECK_Y);        // south guard, in line with front railing
guardRail(10.56,TOP_Z+0.22,10.56,TOP_Z+0.9,DECK_Y);      // east guard
// support posts: mid landing corners, flight stringers, top landing corner
[[9.55,LAND_Z0+0.18,MID_Y-0.1],[11.53,LAND_Z0+0.18,MID_Y-0.1],
 [11.62,3.55,0.95],[9.48,3.7,2.95],[10.42,TOP_Z+0.8,DECK_Y-0.12]].forEach(p=>{
  box(0.1,p[2]-PAD_Y,0.1,M.steel,p[0],(p[2]+PAD_Y)/2,p[1],stair);
});
// side door under the top landing (staff) + handle + small wall light
solidLeaf('staf',root,9.06,0,5.78,0.95,2.15,0,-1.0,[9.06,1.1,5.78],M.darker,true);
const dl=new THREE.Mesh(new THREE.SphereGeometry(0.08,10,8),M.bulb); dl.position.set(9.2,2.5,5.78); root.add(dl);

// ---------- INTERIOR Lantai 1: Main Bar & Entertainment ----------
PARENT = gIn1;
// floor finishes
ibox(17.9,0.12,12.4,M.floorIn,0,0.06,0).receiveShadow=true;
ibox(9.2,0.035,6.0,M.deck,-0.7,0.135,0.35);                 // wood rug under bar island
ibox(4.4,0.03,3.6,M.deck,5.9,0.13,3.6);                     // wood patch, high tables
// interior columns
box(0.34,3.85,0.34,M.dark,-5.3,2.05,2.9); box(0.34,3.85,0.34,M.dark,3.6,2.05,2.9);

// --- central bar island ---
const barG=new THREE.Group(); gIn1.add(barG);
function counter(w,d,x,z,h){
  ibox(w,h||0.92,d,M.counterWood,x,0.12+(h||0.92)/2,z,barG);
  ibox(w+0.24,0.08,d+0.24,M.stoneTop,x,0.12+(h||0.92)+0.04,z,barG);
  const strip=ibox(w*0.92,0.045,0.03,M.bulb,x,0.32,z+d/2+0.02,barG); strip.castShadow=false;
}
counter(5.6,0.62,-0.7,1.75);                                // front counter
counter(0.62,2.5,-3.5,0.32); counter(0.62,2.5,2.1,0.32);    // side counters
counter(5.6,0.55,-0.7,-1.3,0.85);                           // back prep counter
const footRail=cyl(0.03,0.03,5.2,M.brass,-0.7,0.3,2.22,barG); footRail.rotation.z=Math.PI/2;
// back-bar bottle tower + neon
shelfUnit(gIn1,'in1',-0.7,0.12,-1.98,4.9,2.95,4,0);
neonSign(neonTex([{text:'THE HAVEN',size:104,y:104,color:'#ff4dd8'}],1024,210),2.7,0.55,-0.7,3.32,-1.8,0,gIn1);
// canopy frame over island + pendants
[[-3.75,2.05],[2.35,2.05],[-3.75,-1.75],[2.35,-1.75]].forEach(p=>box(0.16,3.2,0.16,M.woodBeam,p[0],1.72,p[1],barG));
ibox(6.5,0.18,0.22,M.woodBeam,-0.7,3.36,2.05,barG); ibox(6.5,0.18,0.22,M.woodBeam,-0.7,3.36,-1.75,barG);
for(let i=0;i<4;i++) ibox(0.16,0.12,4.1,M.woodBeam,-3.6+i*1.95,3.48,0.15,barG);
for(let i=0;i<5;i++) pendant(gIn1,-3.0+i*1.15,3.36,2.2,1.75,0.17);
for(let i=0;i<3;i++) pendant(gIn1,-2.4+i*1.7,3.36,2.35,-1.3,0.14);
// taps, POS, glasses on counters
[-1.9,-0.7,0.5].forEach(x=>{ cyl(0.035,0.045,0.34,M.brass,x,1.2,-1.3,barG); const sp=cyl(0.02,0.02,0.22,M.brass,x,1.34,-1.18,barG); sp.rotation.x=Math.PI/2.4; });
const pos=ibox(0.42,0.3,0.04,M.screen,1.55,1.32,-1.25,barG); pos.rotation.x=-0.28;
for(let i=0;i<8;i++) cyl(0.035,0.03,0.11,M.cream,-3.1+i*0.62+(i%3)*0.1,1.18,1.62+(i%2)*0.22,barG,8);
// stools around island
for(let i=0;i<6;i++) stool(-3.05+i*0.95,0.12,2.62,gIn1);
[-0.55,0.35,1.25].forEach(z=>{ stool(-4.32,0.12,z,gIn1); stool(2.92,0.12,z,gIn1); });

// --- booths along left glass wall ---
[-2.7,-0.7,1.3,3.3].forEach(z=>{
  ibox(0.58,0.5,1.72,M.burgundy,-8.42,0.37,z);
  ibox(0.2,0.95,1.72,M.burgundy,-8.68,0.82,z);
  ibox(0.98,0.06,1.5,M.tableTop,-7.52,0.78,z);
  ibox(0.09,0.66,0.09,M.steel,-7.52,0.45,z);
  chairIn(gIn1,-6.78,0.12,z-0.42,-Math.PI/2); chairIn(gIn1,-6.78,0.12,z+0.42,-Math.PI/2);
  pendant(gIn1,-7.52,3.85,2.35,z,0.2);
});
// L-sofa front-left corner
sofaIn(gIn1,-7.35,0.12,5.15,Math.PI/2,2.5,M.burgundy);
sofaIn(gIn1,-6.15,0.12,4.35,0,2.3,M.burgundy);
ibox(1.1,0.07,0.6,M.tableTop,-6.5,0.48,5.15); ibox(0.08,0.36,0.08,M.steel,-6.5,0.3,5.15);
// round tables mid-right + high tables front-right
tableSet(5.1,0.12,0.9,0.3,gIn1); tableSet(5.1,0.12,2.75,-0.2,gIn1);
[[4.7,4.9],[6.5,4.9],[5.6,3.55]].forEach(p=>{
  cyl(0.44,0.44,0.06,M.tableTop,p[0],1.12,p[1],gIn1,18);
  ibox(0.07,1.0,0.07,M.steel,p[0],0.62,p[1]);
  stool(p[0]-0.68,0.12,p[1],gIn1); stool(p[0]+0.68,0.12,p[1],gIn1);
});

// --- back rooms partition (toilet umum | dapur & gudang) ---
const partZ=-4.2;
ibox(2.2,3.8,0.18,M.plaster,-7.7,2.02,partZ);               // x -8.8..-6.6
ibox(5.7,3.8,0.18,M.plaster,-2.65,2.02,partZ);              // x -5.5..0.2 (door gaps toilet -6.6..-5.5, kitchen 0.2..1.1)
ibox(2.6,3.8,0.18,M.plaster,2.4,2.02,partZ);                // x 1.1..3.7
ibox(0.18,3.8,1.85,M.plaster,-4.9,2.02,-5.12);              // toilet/kitchen divider
ibox(1.1,1.6,0.18,M.plaster,-6.05,3.1,partZ);               // headers over doors
ibox(0.9,1.6,0.18,M.plaster,0.65,3.1,partZ);
ibox(2.2,1.05,0.05,M.woodH,-7.7,0.65,partZ+0.12);
ibox(5.7,1.05,0.05,M.woodH,-2.65,0.65,partZ+0.12);
ibox(2.6,1.05,0.05,M.woodH,2.4,0.65,partZ+0.12);
doorLeaf(gIn1,0.12,-6.6,partZ,0.95,0.85,false,'toilet1'); doorLeaf(gIn1,0.12,1.1,partZ,-0.85,-0.7,false,'dapur');
neonSign(neonTex([{text:'TOILET',size:92,y:92,color:'#39e6ff'}],640,185),1.5,0.43,-6.05,2.72,partZ+0.12,0,gIn1);
neonSign(neonTex([{text:'DAPUR',size:92,y:92,color:'#ffb46b'}],640,185),1.5,0.43,0.65,2.72,partZ+0.12,0,gIn1);
// toilet umum interior
ibox(3.7,0.04,1.8,M.tile,-6.85,0.14,-5.12);
wcUnit(gIn1,-8.15,0.12,-5.55,0); wcUnit(gIn1,-7.15,0.12,-5.55,0);
ibox(0.06,1.7,0.85,M.plaster,-7.65,0.97,-5.55);
sinkUnit(gIn1,-5.55,0.12,-5.7,1.5,0);
// dapur & gudang interior
shelfUnit(gIn1,'in1',-1.6,0.12,-5.78,4.6,2.5,3,0);
ibox(0.95,1.95,0.8,M.steel,-4.25,1.1,-5.55); ibox(0.95,1.95,0.8,M.steel,-4.25,1.1,-4.68);
ibox(2.6,0.9,0.65,M.steel,-1.7,0.57,-4.62); ibox(2.7,0.06,0.72,M.stoneTop,-1.7,1.05,-4.62);
[[-2.5,-4.62],[-1.9,-4.62]].forEach(p=>cyl(0.17,0.17,0.03,M.darker,p[0],1.1,p[1],gIn1,16));
[[1.9,-5.5],[1.9,-4.75],[2.75,-5.5]].forEach((p,i)=>{
  ibox(0.72,0.55,0.72,i%2?M.planter:M.woodH,p[0],0.4,p[1]);
  ibox(0.62,0.48,0.62,M.woodH,p[0],0.92,p[1]);
});
cyl(0.3,0.34,0.85,M.steel,3.15,0.55,-4.7,gIn1,14);          // keg

// --- live stage right-back + staff/emergency room behind ---
ibox(3.15,0.34,3.1,M.woodH,5.85,0.29,-2.75);
const stageGlow=ibox(3.15,0.05,0.05,M.neonPurple,5.85,0.44,-1.18); stageGlow.castShadow=false;
ibox(3.15,3.8,0.18,M.brickIn,5.85,2.02,-4.32);              // backdrop wall
ibox(0.18,3.8,1.75,M.plaster,4.28,2.02,-5.18);
neonSign(neonTex([
  {text:'THE HAVEN',size:96,y:92,color:'#ff4dd8'},
  {text:'BAR & LOUNGE',size:52,y:182,color:'#39e6ff'}],1024,240),2.9,0.68,5.85,2.85,-4.2,0,gIn1);
// drum kit
const drumM=new THREE.MeshStandardMaterial({color:0x8a2432,roughness:.4});
const bass=cyl(0.36,0.36,0.42,drumM,6.55,0.84,-3.55,gIn1,20); bass.rotation.x=Math.PI/2;
cyl(0.34,0.34,0.03,M.cream,6.55,0.84,-3.32,gIn1,20).rotation.x=Math.PI/2;
cyl(0.19,0.19,0.16,drumM,6.15,1.28,-3.5,gIn1,14); cyl(0.21,0.21,0.16,drumM,6.95,1.28,-3.5,gIn1,14);
cyl(0.2,0.2,0.14,M.steel,5.95,0.95,-3.15,gIn1,14);
[[5.8,-3.7],[7.3,-3.75]].forEach(p=>{
  cyl(0.025,0.025,1.15,M.steel,p[0],1.05,p[1],gIn1,8);
  const cy=cyl(0.3,0.3,0.025,M.brass,p[0],1.66,p[1],gIn1,18); cy.rotation.z=0.16;
});
// mic stands, keyboard, guitar + amp, speakers, monitors
[[4.95,-1.95],[5.85,-1.8]].forEach(p=>{
  cyl(0.022,0.022,1.55,M.darker,p[0],1.24,p[1],gIn1,8);
  const mic=cyl(0.045,0.055,0.2,M.darker,p[0],2.06,p[1]+0.06,gIn1,10); mic.rotation.x=0.7;
});
ibox(1.15,0.09,0.36,M.darker,4.85,1.32,-3.35);
[[-0.4],[0.4]].forEach(o=>{ const leg=ibox(0.05,0.95,0.05,M.steel,4.85+o[0],0.9,-3.35); leg.rotation.z=o[0]>0?0.35:-0.35; });
ibox(0.55,0.62,0.42,M.darker,7.05,0.77,-2.5);
const gtr=new THREE.Mesh(new THREE.SphereGeometry(0.3,12,10),M.leather);
gtr.scale.set(1,1.25,0.32); gtr.position.set(7.0,0.85,-2.15); gtr.rotation.z=0.24; gIn1.add(gtr);
const neck=ibox(0.07,0.85,0.05,M.woodBeam,7.22,1.45,-2.15); neck.rotation.z=0.24;
[[4.5,-1.45],[7.2,-1.45]].forEach(p=>{
  ibox(0.52,1.05,0.45,M.darker,p[0],0.99,p[1]);
  cyl(0.17,0.17,0.04,M.chair,p[0],1.2,p[1]+0.24,gIn1,16).rotation.x=Math.PI/2;
  cyl(0.1,0.1,0.04,M.chair,p[0],0.72,p[1]+0.24,gIn1,14).rotation.x=Math.PI/2;
});
[[5.2,-1.55],[6.5,-1.55]].forEach(p=>{ const mon=ibox(0.55,0.34,0.4,M.darker,p[0],0.6,p[1]); mon.rotation.x=-0.5; });
// lighting truss + spot heads
const truss=cyl(0.045,0.045,3.4,M.steel,5.85,3.5,-1.65,gIn1,10); truss.rotation.z=Math.PI/2;
[4.55,5.4,6.3,7.15].forEach((x,i)=>{
  const head=cyl(0.09,0.13,0.3,M.darker,x,3.32,-1.65,gIn1,12); head.rotation.x=0.65;
  const lens=cyl(0.105,0.105,0.03,i%2?M.cyanGlow:M.neonPurple,x,3.2,-1.56,gIn1,12); lens.rotation.x=0.65; lens.castShadow=false;
});
// staff / emergency room behind stage
solidLeaf('exit',gIn1,6.9,0.12,-5.98,0.95,2.15,-1.0,0,[6.9,1.2,-6.0],M.darker,false);
neonSign(neonTex([{text:'EXIT',size:110,y:100,color:'#3dff7a'}],512,200),0.85,0.33,6.9,2.55,-5.9,0,gIn1);
[[5.0,-5.5],[5.85,-5.5]].forEach(p=>{ ibox(0.72,0.55,0.72,M.planter,p[0],0.4,p[1]); ibox(0.62,0.48,0.62,M.woodH,p[0],0.92,p[1]); });
ibox(1.5,1.9,0.45,M.chair,7.95,1.07,-5.55);                  // lockers

// --- internal stair, right wall, up to VIP ---
const stX=8.15, stZ0=3.55, RISERS=23, rH=(L2F-0.12)/RISERS, rT=0.27;
// 22 treads + landing as riser 23: last tread top 0.12+22*rH, landing top L2F,
// landing front edge z = stZ0-rT*22 = -2.39, inside slab opening z -3.3..0.9
for(let i=0;i<RISERS-1;i++){
  const ty=0.12+rH*(i+1), tz=stZ0-rT*(i+0.5);
  ibox(1.15,0.07,rT+0.05,M.woodH,stX,ty-0.035,tz);
  ibox(1.15,0.025,0.035,M.brass,stX,ty-0.012,tz+(rT+0.05)/2-0.017); // nosing
}
const stLen=Math.hypot(rT*(RISERS-1),rH*(RISERS-1));
const stAng=Math.atan2(rH*(RISERS-1),rT*(RISERS-1));
const stringer=ibox(0.06,0.34,stLen,M.darker,stX-0.55,(0.12+L2F)/2-0.18,stZ0-rT*(RISERS-1)/2);
stringer.rotation.x=stAng;
// handrails end at z=-2.39, y=L2F+1.0: exactly the landing edge / guard top rail
const hand=ibox(0.055,0.055,stLen,M.steel,stX-0.55,(0.12+L2F)/2+1.0,stZ0-rT*(RISERS-1)/2);
hand.rotation.x=stAng;
const wallHand=ibox(0.05,0.05,stLen,M.steel,8.66,(0.12+L2F)/2+1.0,stZ0-rT*(RISERS-1)/2);
wallHand.rotation.x=stAng;
for(let i=0;i<RISERS-1;i+=2){
  const y=0.12+rH*(i+1), z=stZ0-rT*(i+0.5);
  ibox(0.04,1.0,0.04,M.steel,stX-0.55,y+0.5,z);
}
for(let i=2;i<RISERS-1;i+=4){
  const y=0.12+rH*(i+1), z=stZ0-rT*(i+0.5);
  ibox(0.13,0.04,0.04,M.steel,8.71,y+0.97,z); // wall-rail brackets
}
ibox(0.06,1.0,0.06,M.steel,stX-0.55,0.62,stZ0+0.07); // bottom newel, entry lane east of it stays clear
solidLeaf('gudangTangga',gIn1,stX-0.6,0.12,0.55,0.85,1.7,0,0.9,[stX-0.6,1.0,0.55],M.woodH,true); // under-stair storage door
pottedPlant(6.95,0.12,4.05,1.1,gIn1); // west of stair entry, not in the approach lane
pottedPlant(-8.15,0.12,-3.55,1.0,gIn1);
pottedPlant(3.15,0.12,5.55,1.0,gIn1);
// TV screen on right wall + poster
ibox(0.07,1.05,1.85,M.darker,8.72,2.35,4.7);
const tv=plane(1.7,0.92,M.screen,8.67,2.35,4.7,-Math.PI/2,gIn1); tv.castShadow=false;
neonSign(neonTex([{text:'LIVE',size:120,y:105,color:'#ff4dd8'}],512,215),0.95,0.4,3.05,2.5,partZ+0.12,0,gIn1);

// ceiling, beams, ducts (hidden in cutaway)
PARENT=gCeil1;
// ceiling segmented around the stair opening (x 7.45..8.95, z -3.3..0.9), same as slab above
ibox(16.4,0.1,12.4,M.ceilMat,-0.75,3.92,0).castShadow=true;
ibox(1.5,0.1,2.9,M.ceilMat,8.2,3.92,-4.75);
ibox(1.5,0.1,5.3,M.ceilMat,8.2,3.92,3.55);
[-4.8,2.4,4.8].forEach(z=>ibox(17.9,0.3,0.26,M.dark,0,3.72,z));
[-2.4,0].forEach(z=>ibox(16.4,0.3,0.26,M.dark,-0.75,3.72,z)); // stop west of stairwell headroom
const duct1=cyl(0.27,0.27,15.95,M.potGrey,-0.525,3.5,-3.5,gCeil1,16); duct1.rotation.z=Math.PI/2;
const duct2=cyl(0.22,0.22,17,M.potGrey,0,3.55,3.6,gCeil1,14); duct2.rotation.z=Math.PI/2;
PARENT=root;

// ---------- INTERIOR Lantai 2: VIP Lounge ----------
PARENT=gIn2;
// floor finish segmented around the stair opening (x 7.45..8.83, z -3.3..0.9)
ibox(6.475,0.045,8.55,M.deck,4.2125,L2Y+0.02,-1.55);
ibox(1.375,0.045,2.525,M.deck,8.1375,L2Y+0.02,-4.5625);
ibox(1.375,0.045,1.825,M.deck,8.1375,L2Y+0.02,1.8125);
ibox(4.7,0.03,3.5,M.rug,3.7,L2Y+0.055,-0.5);
// billiard table
const pool=new THREE.Group(); pool.position.set(3.7,L2Y,-0.5); gIn2.add(pool);
ibox(2.9,0.3,1.64,M.woodH,0,0.66,0,pool);
ibox(2.56,0.07,1.3,M.felt,0,0.84,0,pool);
ibox(2.9,0.09,0.17,M.woodBeam,0,0.85,0.735,pool); ibox(2.9,0.09,0.17,M.woodBeam,0,0.85,-0.735,pool);
ibox(0.17,0.09,1.3,M.woodBeam,1.365,0.85,0,pool); ibox(0.17,0.09,1.3,M.woodBeam,-1.365,0.85,0,pool);
[[-1.28,-0.65],[0,-0.68],[1.28,-0.65],[-1.28,0.65],[0,0.68],[1.28,0.65]].forEach(p=>cyl(0.075,0.075,0.05,M.darker,p[0],0.88,p[1],pool,12));
[[-1.25,-0.62],[1.25,-0.62],[-1.25,0.62],[1.25,0.62]].forEach(p=>ibox(0.18,0.55,0.18,M.woodBeam,p[0],0.28,p[1],pool));
const ballCols=[0xf2c230,0x2456c8,0xc22e2e,0x5b2a86,0xe07b24,0x1e7a4c,0x7a2e2e,0x222226];
let bi=0;
for(let r=0;r<4;r++) for(let k=0;k<=r;k++){
  const b=new THREE.Mesh(new THREE.SphereGeometry(0.047,12,10),
    new THREE.MeshStandardMaterial({color:ballCols[bi++%8],roughness:.25}));
  b.position.set(0.62+r*0.085,0.925,(k-r/2)*0.098); pool.add(b);
}
const cueBall=new THREE.Mesh(new THREE.SphereGeometry(0.047,12,10),M.cream);
cueBall.position.set(-0.75,0.925,0.12); pool.add(cueBall);
const cue=cyl(0.014,0.02,1.45,M.tableTop,-0.25,0.94,0.3,pool,8);
cue.rotation.z=Math.PI/2; cue.rotation.y=0.35;
// billiard pendant bar
ibox(1.9,0.06,0.08,M.darker,3.7,L2Y+2.25,-0.5);
[-0.75,0,0.75].forEach(o=>pendant(gIn2,3.7+o,L2Y+3.45,L2Y+2.05,-0.5,0.24));
// DJ booth back-left/center
ibox(2.7,0.18,1.7,M.deck,2.6,L2Y+0.09,-4.65);
ibox(1.95,1.02,0.82,M.dark,2.6,L2Y+0.69,-4.5);
ibox(2.05,0.07,0.92,M.stoneTop,2.6,L2Y+1.24,-4.5);
const djFrame=ibox(1.7,0.72,0.04,M.cyanGlow,2.6,L2Y+0.66,-4.07); djFrame.castShadow=false;
ibox(1.5,0.54,0.03,M.dark,2.6,L2Y+0.66,-4.05);
const djStrip=ibox(1.95,0.05,0.04,M.neonPurple,2.6,L2Y+1.12,-4.07); djStrip.castShadow=false;
[-0.48,0.48].forEach(o=>{ cyl(0.21,0.21,0.05,M.darker,2.6+o,L2Y+1.31,-4.5,gIn2,20); cyl(0.16,0.16,0.02,M.chair,2.6+o,L2Y+1.35,-4.5,gIn2,20); });
ibox(0.34,0.06,0.4,M.chair,2.6,L2Y+1.31,-4.5);
[[1.35],[3.85]].forEach(p=>{
  ibox(0.05,1.5,0.05,M.steel,p[0],L2Y+0.75,-4.85);
  ibox(0.42,0.62,0.38,M.darker,p[0],L2Y+1.8,-4.85);
  cyl(0.13,0.13,0.04,M.chair,p[0],L2Y+1.85,-4.64,gIn2,14).rotation.x=Math.PI/2;
});
neonSign(neonTex([
  {text:'VIP',size:130,y:100,color:'#ff4dd8'},
  {text:'LOUNGE',size:64,y:205,color:'#39e6ff'}],640,270),1.7,0.72,2.6,L2Y+2.45,-5.7,0,gIn2);
// burgundy L-sofas left + coffee tables
sofaIn(gIn2,1.62,L2Y,1.15,Math.PI/2,2.7,M.burgundy);
sofaIn(gIn2,2.85,L2Y,2.18,Math.PI,2.5,M.burgundy);
ibox(1.15,0.07,0.62,M.tableTop,2.75,L2Y+0.44,1.15); ibox(0.08,0.4,0.08,M.steel,2.75,L2Y+0.22,1.15);
sofaIn(gIn2,1.62,L2Y,-2.15,Math.PI/2,2.5,M.burgundy);
sofaIn(gIn2,2.75,L2Y,-3.25,0,2.3,M.burgundy);
ibox(1.05,0.07,0.58,M.tableTop,2.7,L2Y+0.44,-2.15); ibox(0.08,0.4,0.08,M.steel,2.7,L2Y+0.22,-2.15);
// mini bar VIP right + bottle shelf + stools
counter2(0.62,2.8,6.55,-0.1);
shelfUnit(gIn2,'in2',5.8,L2Y,-3.62,1.9,2.5,3,0);
[-1.15,-0.1,0.95].forEach(z=>stool(5.72,L2Y,z,gIn2));
pendant(gIn2,6.55,L2Y+3.45,L2Y+2.3,-0.85,0.17); pendant(gIn2,6.55,L2Y+3.45,L2Y+2.3,0.65,0.17);
neonSign(neonTex([{text:'MINI BAR',size:84,y:88,color:'#ffb46b'}],768,180),1.5,0.35,5.8,L2Y+2.78,-3.5,0,gIn2);
// cocktail high table near glass
cyl(0.44,0.44,0.06,M.tableTop,4.55,L2Y+1.06,1.85,gIn2,18);
ibox(0.07,1.02,0.07,M.steel,4.55,L2Y+0.53,1.85);
stool(3.9,L2Y,1.85,gIn2); stool(5.2,L2Y,1.85,gIn2);
// toilet VIP back-right
ibox(0.18,3.5,1.15,M.plaster,6.9,L2Y+1.75,-5.22);
ibox(0.18,1.5,0.95,M.plaster,6.9,L2Y+2.75,-4.18);
ibox(1.9,3.5,0.18,M.plaster,7.85,L2Y+1.75,-3.7);
doorLeaf(gIn2,L2Y,6.9,-4.65,0.85,0.8,true,'toiletVip');
ibox(1.8,0.04,2.0,M.tile,7.85,L2Y+0.05,-4.75);
wcUnit(gIn2,8.25,L2Y,-5.35,0);
sinkUnit(gIn2,7.35,L2Y,-5.62,1.05,0);
neonSign(neonTex([{text:'TOILET VIP',size:80,y:88,color:'#39e6ff'}],832,180),1.45,0.31,6.78,L2Y+2.35,-4.18,-Math.PI/2,gIn2);
// stairwell landing + guard railing around opening. Built in gIn1 (always visible)
// so the stair-to-L2 connection reads in the Interior Lt. 1 cutaway too, where
// the rest of the upper floor is hidden. Landing z -3.3..-2.39 meets the last
// tread riser at z=-2.39; exit west from the landing onto the VIP floor.
ibox(1.38,0.41,0.91,M.dark,8.14,4.205,-2.845,gIn1);       // landing slab chunk in the opening
ibox(1.38,0.045,0.91,M.deck,8.14,L2Y+0.02,-2.845,gIn1);   // finish, top = L2F flush with VIP floor
ibox(1.05,0.415,0.91,M.dark,6.925,4.1975,-2.845,gIn1);    // exit apron slab west of landing
ibox(1.05,0.047,0.91,M.deck,6.925,L2Y+0.021,-2.845,gIn1); // apron finish at L2F level
ibox(0.06,0.06,3.29,M.steel,7.45,L2F-0.03,-0.745,gIn1);   // opening west edge trim
ibox(1.38,0.06,0.06,M.steel,8.14,L2F-0.03,0.9,gIn1);      // opening south edge trim
function guard2(x1,z1,x2,z2){
  const len=Math.hypot(x2-x1,z2-z1), ang=Math.atan2(z2-z1,x2-x1);
  const g=new THREE.Group(); g.position.set((x1+x2)/2,L2F,(z1+z2)/2); g.rotation.y=-ang; gIn1.add(g);
  ibox(len,0.06,0.06,M.steel,0,1.0,0,g); ibox(len,0.04,0.04,M.steel,0,0.55,0,g);
  const n=Math.max(2,Math.round(len/0.55));
  for(let i=0;i<=n;i++) ibox(0.04,1.0,0.04,M.steel,-len/2+len*i/n,0.5,0,g);
}
guard2(7.45,-2.39,7.45,0.9); // west guard; gap z -3.3..-2.39 is the landing exit
guard2(7.45,0.9,8.8,0.9);    // south guard
ibox(0.21,0.055,0.055,M.steel,7.525,L2F+1.0,-2.39,gIn1); // handrail-to-guard connector at landing corner
pottedPlant(1.55,L2Y,-5.25,1.15,gIn2); pottedPlant(4.55,L2Y,-5.3,1.0,gIn2);
pottedPlant(8.3,L2Y,2.15,1.0,gIn2);
// L2 ceiling beams + duct (hidden with roof in cutaway)
PARENT=gRoof;
[-4.6,-2.2,0.2,2.4].forEach(z=>ibox(8.1,0.28,0.24,M.dark,4.9,L2Y+L2H-0.2,z));
const duct3=cyl(0.24,0.24,8.4,M.potGrey,7.9,L2Y+L2H-0.55,-1.55,gRoof,14); duct3.rotation.x=Math.PI/2;
PARENT=root;

// interior lights (day/night intensities registered)
addIntLight(0xffb46b,-0.7,2.95,0.7,0.3,1.1,15,gIn1);
addIntLight(0xffa95e,-7.2,2.8,0.4,0.2,0.75,11,gIn1);
addIntLight(0xc44dff,5.85,3.0,-2.1,0.35,1.0,10,gIn1);
addIntLight(0xffc98a,3.8,L2Y+2.9,-0.6,0.3,1.05,14,gIn2);
addIntLight(0x39c8ff,2.6,L2Y+1.7,-3.8,0.18,0.65,8,gIn2);
buildBottles();
  return { root, doors: DOORS }
}

// ---- collider & lantai pijak (koordinat model, anak root yang ter-skala) ----
// Collider = box tak terlihat; extractWorldData mengambil segitiga vertikalnya
// jadi segmen dinding (termasuk rentang y-nya, jadi railing lantai 2 tidak
// menghalangi pemain di lantai 1 dan sebaliknya). Celah ditinggalkan di semua
// bukaan pintu; daun pintu gesernya sendiri tidak punya collider, tapi pintu
// sudah terbuka penuh sebelum pemain sampai (radius buka > jarak tabrak).
function addHavenCollision(root) {
  const mat = new THREE.MeshBasicMaterial({ visible: false })
  function wall(w, h, d, x, y, z) {
    const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat)
    m.position.set(x, y, z)
    m.name = 'HavenTabrak'
    m.visible = false
    root.add(m)
    return m
  }
  // dinding dari rentang x/z dan rentang y (lebih gampang dibaca)
  const wx = (x1, x2, z, y1, y2) => wall(x2 - x1, y2 - y1, 0.24, (x1 + x2) / 2, (y1 + y2) / 2, z)
  const wz = (z1, z2, x, y1, y2) => wall(0.24, y2 - y1, z2 - z1, x, (y1 + y2) / 2, (z1 + z2) / 2)
  const box2 = (x1, x2, z1, z2, y1, y2) => wall(x2 - x1, y2 - y1, z2 - z1, (x1 + x2) / 2, (y1 + y2) / 2, (z1 + z2) / 2)

  // eksterior lantai 1 (celah: pintu utama, EXIT belakang, pintu staf kanan)
  wx(-9, -5.45, 6.18, 0, 4); wx(-3.15, 9, 6.18, 0, 4)
  wx(-9, 6.42, -6.18, 0, 4); wx(7.38, 9, -6.18, 0, 4)
  wz(-6.25, 6.25, -8.95, 0, 4)
  wz(-6.25, 5.3, 8.95, 0, 4)
  // partisi belakang lantai 1 (celah toilet & dapur) + sekat toilet/dapur
  wx(-8.8, -6.6, -4.2, 0, 3.9); wx(-5.5, 0.2, -4.2, 0, 3.9); wx(1.1, 3.7, -4.2, 0, 3.9)
  wz(-6.1, -4.2, -4.9, 0, 3.9)
  // panggung + dinding backdrop-nya
  box2(4.28, 7.43, -4.35, -1.18, 0, 1.0)
  wx(4.28, 7.43, -4.32, 1.0, 3.9)
  wz(-6.1, -4.32, 4.28, 0, 3.9)
  // pulau bar tengah, booth kiri, sofa L depan-kiri, kolom
  box2(-3.85, 2.45, -1.65, 2.1, 0, 1.25)
  box2(-8.85, -6.95, -3.65, 4.25, 0, 1.1)
  box2(-8.65, -5.0, 3.85, 6.05, 0, 1.1)
  box2(-5.5, -5.1, 2.7, 3.1, 0, 3.9); box2(3.4, 3.8, 2.7, 3.1, 0, 3.9)
  // meja-meja lantai 1
  ;[[5.1, 0.9], [5.1, 2.75]].forEach((p) => box2(p[0] - 0.45, p[0] + 0.45, p[1] - 0.45, p[1] + 0.45, 0, 0.85))
  ;[[4.7, 4.9], [6.5, 4.9], [5.6, 3.55]].forEach((p) => box2(p[0] - 0.28, p[0] + 0.28, p[1] - 0.28, p[1] + 0.28, 0, 1.15))
  // isi toilet umum & dapur
  box2(-8.65, -6.7, -6.05, -5.05, 0, 0.9); box2(-6.32, -4.78, -6.05, -5.38, 0, 0.95)
  box2(-4.72, -3.78, -6.0, -4.25, 0, 2.0); box2(-3.0, -0.4, -4.95, -4.28, 0, 1.05)
  box2(-3.9, 0.7, -6.05, -5.5, 0, 2.5); box2(1.5, 3.15, -5.95, -4.35, 0, 1.3)
  // ruang staf belakang panggung
  box2(7.5, 8.42, -5.8, -5.3, 0, 1.95); box2(4.6, 6.25, -5.9, -5.1, 0, 1.25)
  // sisi barat tangga dalam (gudang bawah tangga tertutup, masuk dari depan)
  wz(-2.39, 3.55, 7.55, 0, 2.3)

  const L2 = 4.41
  // VIP lantai 2 (celah pintu VIP di depan)
  wx(0.8, 9, -5.95, L2, L2 + 3.5)
  wz(-6, 2.95, 8.9, L2, L2 + 3.5)
  wz(-6, 2.95, 0.92, L2, L2 + 3.5)
  wx(0.8, 5.35, 2.95, L2, L2 + 3.5); wx(7.25, 9, 2.95, L2, L2 + 3.5)
  // partisi toilet VIP (celah pintu di sisi barat)
  wz(-5.85, -4.65, 6.9, L2, L2 + 3.5); wx(6.9, 8.85, -3.7, L2, L2 + 3.5)
  // plafon VIP (slab atap visualnya noCollide): collider ini khusus supaya
  // camera collision menahan kamera di bawah atap, bukan menembusnya saat
  // pitch tinggi. Rentang y-nya jauh di atas kepala pemain lantai 2, jadi
  // tidak menghalangi jalan.
  box2(0.4, 9.4, -6.4, 3.3, L2 + 3.55, L2 + 3.89)
  // dinding belakang rooftop pergola + railing balkon/rooftop
  wx(-6.7, 0.9, -5.9, L2, L2 + 3.1)
  wz(-6.3, 6.3, -9.05, L2, L2 + 1.05)
  wx(-9.05, 9.05, 6.3, L2, L2 + 1.05)
  wz(3.2, 5.46, 9.05, L2, L2 + 1.05)
  // guard bukaan tangga dalam di lantai 2 (celah keluar di ujung utara)
  wz(-2.39, 0.9, 7.45, L2, L2 + 1.0)
  wx(7.45, 8.83, 0.9, L2, L2 + 1.0)
  // furnitur VIP: biliar, DJ, sofa L, mini bar + rak, meja koktail, toilet
  box2(2.25, 5.15, -1.32, 0.32, L2, L2 + 0.95)
  box2(1.6, 3.6, -5.5, -3.95, L2, L2 + 1.3)
  box2(1.12, 2.12, -0.22, 2.52, L2, L2 + 1.0)
  box2(1.6, 4.12, 1.68, 2.68, L2, L2 + 1.0)
  box2(1.12, 2.12, -3.42, -0.88, L2, L2 + 1.0)
  box2(1.6, 3.92, -3.72, -2.78, L2, L2 + 1.0)
  box2(6.22, 6.88, -1.52, 1.32, L2, L2 + 1.1)
  box2(4.82, 6.78, -3.88, -3.38, L2, L2 + 2.5)
  box2(4.12, 4.98, 1.42, 2.28, L2, L2 + 1.1)
  box2(7.9, 8.65, -5.8, -5.0, L2, L2 + 0.9); box2(6.95, 7.8, -5.9, -5.32, L2, L2 + 0.95)
  // sofa & meja rooftop pergola
  box2(-7.45, -6.35, 0.5, 3.1, L2, L2 + 1.0); box2(-7.45, -6.35, -2.5, 0.1, L2, L2 + 1.0)
  box2(-6.2, -5.9, -3.7, 5.5, L2, L2 + 0.3) // deretan stool outdoor bar (rendah)
  box2(-6.25, -0.45, -5.05, -4.05, L2, L2 + 1.15)

  // tangga luar: sisi-sisi jalur, guard bordes tengah & landing atas
  wz(1.95, 5.35, 11.66, 0, 2.7)          // sisi timur jalur bawah
  wz(1.95, 5.35, 10.54, 0, 2.7)          // pemisah dua jalur (bawah)
  wz(1.95, 5.5, 9.42, 1.9, 5.5)          // sisi barat jalur atas
  wz(1.95, 5.5, 10.54, 1.9, 5.5)         // pemisah dua jalur (atas)
  wx(9.42, 11.66, 0.75, 2.2, 3.3)        // guard utara bordes tengah
  wz(0.75, 1.95, 9.42, 2.2, 3.3); wz(0.75, 1.95, 11.66, 2.2, 3.3)
  wx(9.05, 10.56, 6.36, L2, L2 + 1.05)   // guard selatan landing atas
  wz(5.6, 6.36, 10.56, L2, L2 + 1.05)    // guard timur landing atas
  // mobil parkir + planter depan
  box2(-0.15, 2.55, 10.25, 12.35, 0, 1.5); box2(5.65, 8.35, 10.25, 12.35, 0, 1.5)
  box2(4.0, 8.6, 6.75, 7.45, 0, 0.75)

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
  // tapak plot: teras barat, trotoar depan, parkir, pad tangga, belakang bar
  floor(-17.4, 14.2, -8.4, 14.2, 0.14)
  // lantai 1
  floor(-8.95, 8.95, -6.2, 6.2, 0.14)
  // dek lantai 2 (balkon + rooftop + lantai VIP), bukaan tangga dikecualikan
  floor(-9.05, 7.45, -6.3, 6.3, L2 + 0.045)
  floor(7.45, 9.05, 0.9, 6.3, L2 + 0.045)
  floor(7.45, 9.05, -6.3, -3.3, L2 + 0.045)
  floor(7.45, 8.83, -3.3, -2.39, L2 + 0.045) // landing atas tangga dalam
  // anak tangga dalam (22 pijakan, naik ke utara)
  const rH = (4.4525 - 0.12) / 23
  for (let i = 0; i < 22; i++) {
    const tz = 3.55 - 0.27 * (i + 0.5)
    floor(7.55, 8.75, tz - 0.16, tz + 0.16, 0.12 + rH * (i + 1))
  }
  // anak tangga luar: jalur bawah (naik ke utara), bordes, jalur atas, landing
  const RISER = (L2 - 0.14) / 27
  for (let i = 0; i < 12; i++) {
    const tz = 1.95 + 0.27 * (12 - i - 0.5)
    floor(10.57, 11.69, tz - 0.16, tz + 0.16, 0.14 + RISER * (i + 1))
  }
  floor(9.39, 11.69, 0.72, 1.98, 0.14 + 13 * RISER)
  for (let i = 0; i < 13; i++) {
    const tz = 1.95 + 0.27 * (i + 0.5)
    floor(9.39, 10.51, tz - 0.16, tz + 0.16, 0.14 + RISER * (14 + i))
  }
  floor(9.0, 10.6, 5.42, 6.42, L2 + 0.045)
}

// Pasang bar ke scene peta LPM (setelah addLpmHouses). Hanya kotak
// fasilitas TPX_Buildings_F12 yang disembunyikan + ditandai replaced
// (visual & collider-nya hilang); tidak ada rumah warga yang disembunyikan.
// Return daftar nomor rumah yang diganti (selalu kosong di peta baru),
// dicatat juga di scene.userData.havenReplaced.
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
  const { root, doors } = buildHavenModel()
  addHavenCollision(root)
  root.traverse((o) => {
    if (o.isMesh && o.name !== 'HavenTabrak' && o.name !== 'HavenLantai') o.userData.noCollide = true
  })
  // Grup luar: posisi plot + putar -90 derajat di sumbu z lokal (atas)
  // supaya depan bangunan menghadap -x (barat, ke ujung jalan minor).
  // Grup dalam: putar model Y-up ke frame lokal GLB Z-up (depan +z model
  // jadi -y lokal, lalu grup luar memutarnya jadi -x).
  const wrap = new THREE.Group()
  wrap.name = 'TPX_Buildings_Haven'
  wrap.position.set(PX, PY, BASE)
  wrap.rotation.z = -Math.PI / 2
  const tilt = new THREE.Group()
  tilt.rotation.x = Math.PI / 2
  tilt.add(root)
  wrap.add(tilt)
  scene.add(wrap)
  // pusat tiap pintu dalam koordinat dunia mode Jelajahi:
  // model (mx, my, mz) -> lokal (PX - 1.25mz, PY - 1.25mx, BASE + 1.12my)
  // -> dunia (lokalX, lokalZ, -lokalY)
  doors.forEach((d) => {
    const [mx, my, mz] = d.center
    d.leaf.userData.havenDoor = {
      id: d.id,
      closedX: d.closedX,
      closedZ: d.closedZ,
      slideX: d.slideX,
      slideZ: d.slideZ,
      centerWorld: [PX - mz * SX, BASE + my * SY, -(PY - mx * SX)],
    }
  })
  scene.userData.havenBar = true
  scene.userData.havenReplaced = replaced
  // titik spawn mode Jelajahi: di parkir depan pintu utama (sisi barat
  // bangunan), menghadap bar ke timur (yaw PI/2 = menghadap +X dunia)
  scene.userData.havenSpawn = {
    x: PX - 10.8 * SX,
    y: BASE + 0.14 * SY,
    z: -(PY - -4.35 * SX),
    yaw: Math.PI / 2,
  }
  return replaced
}

// Kumpulkan daun pintu dari scene mana pun (termasuk hasil clone TownWalk,
// yang userData-nya ikut ter-clone sebagai data polos).
export function collectHavenDoors(root) {
  const doors = []
  if (!root) return doors
  root.traverse((o) => {
    const d = o.userData?.havenDoor
    if (d) { o.position.x = d.closedX; o.position.z = d.closedZ; doors.push({ ...d, leaf: o, t: 0, target: 0 }) }
  })
  return doors
}

// Buka pintu yang pemainnya dekat (radius buka 3.4 m, tutup lagi lewat 4.2 m),
// geser daunnya halus ke samping. pos = posisi pemain dunia {x, y, z}.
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
