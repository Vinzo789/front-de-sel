/* Ordre and Command : IA RISE - (c) 2026 Vinzo789. Tous droits réservés. Reproduction, modification et redistribution interdites sans autorisation écrite. */
'use strict';
(function(){
const R3D=window.R3D=window.R3D||{};
const OPACITE=0.82;
const TEINTE='#05080c';
const PX=16;
const BORD=480;
const DEBORD=4200;
const MAILLE=100;
const DOUX=3;
let nappe=null,toile=null,g=null,texture=null,visible=false,L=0,H=0,dessins=0;
function creer(){
L=typeof LARG==='number'?LARG:3200;H=typeof HAUT==='number'?HAUT:2240;
toile=document.createElement('canvas');
toile.width=Math.ceil((L+2*BORD)/PX);toile.height=Math.ceil((H+2*BORD)/PX);
g=toile.getContext('2d');
texture=new THREE.CanvasTexture(toile);
texture.minFilter=THREE.LinearFilter;texture.magFilter=THREE.LinearFilter;texture.generateMipmaps=false;
texture.wrapS=texture.wrapT=THREE.ClampToEdgeWrapping;
const lx=L+2*DEBORD,lz=H+2*DEBORD,nx=Math.ceil(lx/MAILLE),nz=Math.ceil(lz/MAILLE);
const geo=new THREE.PlaneGeometry(lx,lz,nx,nz);
geo.rotateX(-Math.PI/2);
const pos=geo.attributes.position,uv=geo.attributes.uv;
for(let i=0;i<pos.count;i++){
const x=pos.getX(i)+L/2,z=pos.getZ(i)+H/2;
let h=0;
try{h=R3D.hauteurSol?R3D.hauteurSol(Math.max(0,Math.min(L,x)),Math.max(0,Math.min(H,z))):0;}catch(e){h=0;}
pos.setXYZ(i,x,Math.max(h,R3D.niveauMer||0)+1.5,z);
uv.setXY(i,(x+BORD)/(L+2*BORD),1-(z+BORD)/(H+2*BORD));
}
pos.needsUpdate=true;uv.needsUpdate=true;
const mat=new THREE.MeshBasicMaterial({map:texture,transparent:true,depthTest:false,depthWrite:false,fog:false,toneMapped:false});
nappe=new THREE.Mesh(geo,mat);
nappe.name='brouillardDeGuerre';nappe.frustumCulled=false;nappe.renderOrder=900;
nappe.castShadow=false;nappe.receiveShadow=false;nappe.visible=false;
R3D.scene.add(nappe);
}
function dessiner(vue){
const k=1/PX,o=BORD*k;
g.globalCompositeOperation='source-over';
g.clearRect(0,0,toile.width,toile.height);
g.globalAlpha=OPACITE;g.fillStyle=TEINTE;g.fillRect(0,0,toile.width,toile.height);
g.globalAlpha=1;
g.globalCompositeOperation='destination-out';
for(const s of vue.sources){
const x=s.x*k+o,y=s.y*k+o,r=s.r*k;
const d=g.createRadialGradient(x,y,Math.max(0,r-DOUX),x,y,r+DOUX);
d.addColorStop(0,'rgba(0,0,0,1)');d.addColorStop(1,'rgba(0,0,0,0)');
g.fillStyle=d;g.beginPath();g.arc(x,y,r+DOUX,0,Math.PI*2);g.fill();
}
g.fillStyle='rgba(0,0,0,1)';
for(const z of vue.zones){
const x=z.x*k+o,y=z.y*k+o,l=z.l*k,h=z.h*k;
g.fillRect(x,y,l,h);
g.globalAlpha=0.5;g.fillRect(x-DOUX/2,y-DOUX/2,l+DOUX,h+DOUX);g.globalAlpha=1;
}
g.globalCompositeOperation='source-over';
if(vue.zones.length){
g.strokeStyle='rgba(127,224,255,0.55)';g.lineWidth=1;
for(const z of vue.zones)g.strokeRect(z.x*k+o,z.y*k+o,z.l*k,z.h*k);
}
texture.needsUpdate=true;dessins++;
}
R3D.Brouillard={
maj(vue){
if(!vue){if(nappe&&visible){nappe.visible=false;visible=false;}return;}
if(!R3D.scene||typeof THREE==='undefined')return;
try{
if(!nappe)creer();
dessiner(vue);
if(!visible){nappe.visible=true;visible=true;}
}catch(e){if(typeof console!=='undefined')console.warn('[Brouillard] voile indisponible : '+(e&&e.message));}
},
actif(){return visible;},
info(){return{cree:!!nappe,visible,toile:toile?toile.width+'x'+toile.height:null,dessins};},
voileEn(x,y){
if(!toile||!visible)return 0;
const px=Math.round((x+BORD)/PX),py=Math.round((y+BORD)/PX);
if(px<0||py<0||px>=toile.width||py>=toile.height)return 1;
return+(g.getImageData(px,py,1,1).data[3]/255/OPACITE).toFixed(2);
},
};
})();
