/* Ordre and Command : IA RISE - (c) 2026 Vinzo789. Tous droits réservés. Reproduction, modification et redistribution interdites sans autorisation écrite. */
'use strict';
(function(){
const R3D=window.R3D=window.R3D||{};
const cacheLin={};
function lin(hex){return cacheLin[hex]||(cacheLin[hex]=new THREE.Color(hex).convertSRGBToLinear());}
function rng(graine){let s=(graine>>>0)||1;return()=>{s=(Math.imul(s,1664525)+1013904223)>>>0;return s / 4294967296;};}
const GAB={};
function gab(cle,f){return GAB[cle]||(GAB[cle]=f());}
function nonIndexe(g){return g.index?g.toNonIndexed():g;}
function facettes(g){g=nonIndexe(g);g.computeVertexNormals();return g;}
const gBoite=()=>gab('boite',()=>nonIndexe(new THREE.BoxGeometry(1,1,1)));
const gCyl=(seg,k,plat)=>gab('cyl'+seg+'_'+k+(plat?'p':''),()=>{
const g=new THREE.CylinderGeometry(0.5*k,0.5,1,seg,1);return plat?facettes(g):nonIndexe(g);});
const gPyr=k=>gab('pyr'+k,()=>facettes(new THREE.CylinderGeometry(0.5*k*Math.SQRT2,0.5*Math.SQRT2,1,4,1).rotateY(Math.PI/4)));
const gVoute=seg=>gab('voute'+seg,()=>facettes(new THREE.CylinderGeometry(0.5,0.5,1,seg,1,true,-Math.PI/2,Math.PI).rotateX(-Math.PI/2)));
const gDemiDisque=seg=>gab('dd'+seg,()=>nonIndexe(new THREE.CircleGeometry(0.5,seg,0,Math.PI)));
const gCalotte=()=>gab('calotte',()=>nonIndexe(new THREE.SphereGeometry(1,18,5,0,Math.PI*2,0,0.62).rotateX(Math.PI).translate(0,1,0)));
const gSac=()=>gab('sac',()=>facettes(new THREE.CylinderGeometry(0.5,0.5,1,6).rotateZ(Math.PI/2)));
const gCaillou=()=>gab('caillou',()=>facettes(new THREE.IcosahedronGeometry(0.5,0)));
const gPlan=()=>gab('plan',()=>nonIndexe(new THREE.PlaneGeometry(1,1).rotateX(-Math.PI/2)));
const gTore=()=>gab('tore',()=>nonIndexe(new THREE.TorusGeometry(0.5,0.1,6,14).rotateX(Math.PI/2)));
const gCone=seg=>gab('cone'+seg,()=>nonIndexe(new THREE.ConeGeometry(0.5,1,seg)));
const gVouteLisse=seg=>gab('vouteL'+seg,()=>nonIndexe(new THREE.CylinderGeometry(0.5,0.5,1,seg,1,true,-Math.PI/2,Math.PI).rotateX(-Math.PI/2)));
const gHalo=seg=>gab('halo'+seg,()=>{
const p=[],n=[],k=0.34,y1=-0.2;
for(let i=0;i<seg;i++){
const a0=i/seg*Math.PI*2,a1=(i+1)/seg*Math.PI*2;
const c0=Math.cos(a0)*0.5,s0=Math.sin(a0)*0.5,c1=Math.cos(a1)*0.5,s1=Math.sin(a1)*0.5;
p.push(0,0.5,0,c1*k,y1,s1*k,c0*k,y1,s0*k);
p.push(c0*k,y1,s0*k,c1*k,y1,s1*k,c1,-0.5,s1);
p.push(c0*k,y1,s0*k,c1,-0.5,s1,c0,-0.5,s0);
}
for(let i=0;i<p.length;i+=3)n.push(0,1,0);
const g=new THREE.BufferGeometry();
g.setAttribute('position',new THREE.Float32BufferAttribute(p,3));
g.setAttribute('normal',new THREE.Float32BufferAttribute(n,3));
return g;
});
const PENTE_HALO=Math.PI/2-0.92;
const CANAUX_NUIT={nuit:1,nuitF:1};
const _m4=new THREE.Matrix4(),_q=new THREE.Quaternion(),_eu=new THREE.Euler();
const _pos=new THREE.Vector3(),_ech=new THREE.Vector3(),_nm=new THREE.Matrix3();
const _va=new THREE.Vector3(),_vb=new THREE.Vector3(),_vc=new THREE.Vector3(),_Y=new THREE.Vector3(0,1,0);
class Bati{
constructor(graine,canalUnique){
this.canaux={};this.h=rng(graine||7);this.unique=canalUnique||null;
this.fenetres=null;this.hf=rng((graine||7)*31+5);
}
tampon(n){if(this.unique&&!CANAUX_NUIT[n])n=this.unique;return this.canaux[n]||(this.canaux[n]={p:[],n:[],c:[],u:[]});}
poser(canal,geo,couleur,m,o){
o=o||{};
const t=this.tampon(canal);
const P=geo.attributes.position,N=geo.attributes.normal,UV=geo.attributes.uv;
_nm.getNormalMatrix(m);
const ao=o.ao===undefined?0.22:o.ao;
const cA=lin(couleur),cB=o.rayures?lin(o.rayures):null,parTri=o.parTri||2;
const kv=(o.varia?1+(this.h()-0.5)*o.varia:1)*(o.gain===undefined?1:o.gain);
for(let i=0;i<P.count;i++){
_va.fromBufferAttribute(P,i);
const ly=_va.y;
_va.applyMatrix4(m);
t.p.push(_va.x,_va.y,_va.z);
_vb.fromBufferAttribute(N,i).applyMatrix3(_nm).normalize();
t.n.push(_vb.x,_vb.y,_vb.z);
const c=(cB&&(Math.floor(Math.floor(i/3)/parTri)%2))?cB:cA;
const f=(1-ao*(0.5-Math.min(0.5,ly)))*kv;
t.c.push(c.r*f,c.g*f,c.b*f);
if(o.uv)t.u.push(o.uv[0]+UV.getX(i)*(o.uv[2]-o.uv[0]),o.uv[1]+UV.getY(i)*(o.uv[3]-o.uv[1]));
}
return this;
}
piece(canal,geo,couleur,x,y,z,sx,sy,sz,rx,ry,rz,o){
_pos.set(x,y,z);_ech.set(sx,sy,sz);_eu.set(rx||0,ry||0,rz||0,'YXZ');_q.setFromEuler(_eu);
_m4.compose(_pos,_q,_ech);return this.poser(canal,geo,couleur,_m4,o);
}
boite(canal,couleur,x0,y0,z0,x1,y1,z1,o){
if(canal==='vitre'&&this.fenetres&&!this.unique&&!(o&&o.nuit===0))this.eclairerVitrage(x0,y0,z0,x1,y1,z1);
return this.piece(canal,gBoite(),couleur,(x0+x1)/2,(y0+y1)/2,(z0+z1)/2,
Math.abs(x1-x0)||0.05,Math.abs(y1-y0)||0.05,Math.abs(z1-z0)||0.05,0,0,0,o);
}
boiteC(canal,couleur,x,y,z,sx,sy,sz,ry,o){
if(canal==='feux'&&!this.unique)this.halo(x,y,z,3.4+Math.max(sx,sz),couleur,'nuitF',0.9);
return this.piece(canal,gBoite(),couleur,x,y,z,sx,sy,sz,0,ry||0,0,o);
}
halo(x,y,z,r,couleur,canal,gain){
return this.piece(canal||'nuit',gHalo(10),couleur,x,y,z,2*r,0.001,2*r,PENTE_HALO,0,0,{ao:1,gain:gain===undefined?1:gain});
}
flaque(x,y,z,r,couleur,gain,rz){
return this.piece('nuit',gHalo(14),couleur,x,y,z,2*r,0.001,2*(rz||r),0,0,0,{ao:1,gain:gain===undefined?0.4:gain});
}
faisceau(xa,ya,za,xb,yb,zb,r,couleur,gain){
_vc.set(xa-xb,ya-yb,za-zb);const L=_vc.length();if(L<1e-4)return this;
_vc.divideScalar(L);_q.setFromUnitVectors(_Y,_vc);
_pos.set((xa+xb)/2,(ya+yb)/2,(za+zb)/2);_ech.set(2*r,L,2*r);
_m4.compose(_pos,_q,_ech);return this.poser('nuit',gCone(12),couleur,_m4,{ao:1,gain:gain===undefined?0.2:gain});
}
eclairerVitrage(x0,y0,z0,x1,y1,z1){
const F=this.fenetres,h=this.hf;
const dx=Math.abs(x1-x0),dy=Math.abs(y1-y0),dz=Math.abs(z1-z0);
if(dy<1.2)return;
const xa=Math.min(x0,x1),ya=Math.min(y0,y1),za=Math.min(z0,z1),d=0.12;
const teinte=()=>F.teintes[Math.floor(h()*F.teintes.length)%F.teintes.length];
if(Math.min(dx,dz)>1.6){
this.piece('nuit',gBoite(),teinte(),xa+dx/2,ya+dy/2,za+dz/2,dx+2*d,Math.max(0.4,dy-0.3),dz+2*d,0,0,0,{ao:0,gain:0.5*F.gain});
return;
}
if(Math.max(dx,dz)<1.5)return;
const selonX=dx>=dz,L=selonX?dx:dz,e=selonX?dz:dx;
const nu=Math.max(1,Math.round(L/F.pas)),nv=Math.max(1,Math.round(dy/F.etage));
const lu=L/nu,lv=dy/nv,mu=Math.min(0.3,lu*0.1),mv=Math.min(0.25,lv*0.1);
for(let j=0;j<nv;j++)for(let i=0;i<nu;i++){
if(h()>F.taux)continue;
const c=teinte(),g=(0.5+0.5*h())*F.gain;
const u=(i+0.5)*lu,v=ya+(j+0.5)*lv;
if(selonX)this.piece('nuit',gBoite(),c,xa+u,v,za+e/2,lu-2*mu,lv-2*mv,e+2*d,0,0,0,{ao:0,gain:g});
else this.piece('nuit',gBoite(),c,xa+e/2,v,za+u,e+2*d,lv-2*mv,lu-2*mu,0,0,0,{ao:0,gain:g});
}
}
cyl(canal,couleur,x,y0,z,r,h,seg,o){
o=o||{};
return this.piece(canal,gCyl(seg||16,o.effile||1,o.plat),couleur,x,y0+h/2,z,2*r,h,2*r,0,0,0,o);
}
cylH(canal,couleur,x,y,z,r,long,axe,seg,o){
o=Object.assign({ao:0},o);
return axe==='x'?this.piece(canal,gCyl(seg||16,1),couleur,x,y,z,2*r,long,2*r,0,0,Math.PI/2,o)
:this.piece(canal,gCyl(seg||16,1),couleur,x,y,z,2*r,long,2*r,Math.PI/2,0,0,o);
}
poutre(canal,couleur,x1,y1,z1,x2,y2,z2,ep,o){
_vc.set(x2-x1,y2-y1,z2-z1);const L=_vc.length();if(L<1e-4)return this;
_vc.divideScalar(L);_q.setFromUnitVectors(_Y,_vc);
_pos.set((x1+x2)/2,(y1+y2)/2,(z1+z2)/2);_ech.set(ep,L,ep);
_m4.compose(_pos,_q,_ech);return this.poser(canal,gBoite(),couleur,_m4,Object.assign({ao:0},o));
}
decal(x,y,z,sx,sz,region,ry){return this.piece('decal',gPlan(),'#ffffff',x,y,z,sx,1,sz,0,ry||0,0,{uv:region,ao:0});}
tri2(canal,couleur,a,b,c){this.tri(canal,couleur,a,b,c);return this.tri(canal,couleur,a,c,b);}
tri(canal,couleur,a,b,c){
const t=this.tampon(canal),col=lin(couleur);
_va.set(b[0]-a[0],b[1]-a[1],b[2]-a[2]);_vb.set(c[0]-a[0],c[1]-a[1],c[2]-a[2]);_va.cross(_vb).normalize();
for(const p of[a,b,c]){t.p.push(p[0],p[1],p[2]);t.n.push(_va.x,_va.y,_va.z);t.c.push(col.r,col.g,col.b);}
return this;
}
nappe(canal,x0,z0,x1,z1,nx,nz,hauteur,teintes){
const P=[];
for(let j=0;j<=nz;j++)for(let i=0;i<=nx;i++){
const x=x0+(x1-x0)*i/nx,z=z0+(z1-z0)*j/nz;P.push([x,hauteur(x,z),z]);
}
const id=(i,j)=>P[j*(nx+1)+i];
for(let j=0;j<nz;j++)for(let i=0;i<nx;i++){
const a=id(i,j),b=id(i+1,j),c=id(i,j+1),d=id(i+1,j+1);
this.tri(canal,teintes[Math.floor(this.h()*teintes.length)],a,c,b);
this.tri(canal,teintes[Math.floor(this.h()*teintes.length)],b,c,d);
}
return this;
}
construire(){
const out={};
for(const n in this.canaux){
const t=this.canaux[n];if(!t.p.length)continue;
const g=new THREE.BufferGeometry();
g.setAttribute('position',new THREE.Float32BufferAttribute(t.p,3));
g.setAttribute('normal',new THREE.Float32BufferAttribute(t.n,3));
g.setAttribute('color',new THREE.Float32BufferAttribute(t.c,3));
if(t.u.length)g.setAttribute('uv',new THREE.Float32BufferAttribute(t.u,2));
g.computeBoundingBox();g.computeBoundingSphere();
out[n]=g;
}
return out;
}
}
const CANAL_CORPS={opaque:0,metal:1,metal2:2,vitre:3,filet:4,emis:5,couvercle:6,jauge:7,feux:8};
const DOUBLE_FACE={metal2:1,filet:1};
const FUSIONS=new WeakMap();
function fusionner(geos){
if(!geos)return geos;
if(FUSIONS.has(geos))return FUSIONS.get(geos);
const out={},parts=[];
let n=0;
for(const c in geos){
if(CANAL_CORPS[c]===undefined){out[c]=geos[c];continue;}
const nb=geos[c].attributes.position.count;
parts.push([c,geos[c],false]);n+=nb;
if(DOUBLE_FACE[c]){parts.push([c,geos[c],true]);n+=nb;}
}
if(parts.length){
const P=new Float32Array(n*3),N=new Float32Array(n*3),C=new Float32Array(n*3),K=new Float32Array(n);
let o=0;
for(const[c,g,copie]of parts){
const p=g.attributes.position.array,nm=g.attributes.normal.array,col=g.attributes.color.array,nb=p.length/3;
const k=CANAL_CORPS[c]+(copie?10:0);
for(let i=0;i<nb;i++){
const s=copie?(i-i%3)+2-i%3:i,d=(o+i)*3;
P[d]=p[s*3];P[d+1]=p[s*3+1];P[d+2]=p[s*3+2];
const f=copie?-1:1;
N[d]=f*nm[s*3];N[d+1]=f*nm[s*3+1];N[d+2]=f*nm[s*3+2];
C[d]=col[s*3];C[d+1]=col[s*3+1];C[d+2]=col[s*3+2];
K[o+i]=k;
}
o+=nb;
}
const g=new THREE.BufferGeometry();
g.setAttribute('position',new THREE.BufferAttribute(P,3));
g.setAttribute('normal',new THREE.BufferAttribute(N,3));
g.setAttribute('color',new THREE.BufferAttribute(C,3));
g.setAttribute('aCanal',new THREE.BufferAttribute(K,1));
g.computeBoundingBox();g.computeBoundingSphere();
out.corps=g;
}
FUSIONS.set(geos,out);
return out;
}
function treillis(B,canal,couleurs,cx,cz,y0,y1,l0,l1,etages,ep){
const col=i=>Array.isArray(couleurs)?couleurs[i%couleurs.length]:couleurs;
const S=[[-1,-1],[1,-1],[1,1],[-1,1]];
const coin=(y,l,s)=>[cx+s[0]*l/2,y,cz+s[1]*l/2];
for(let i=0;i<etages;i++){
const ya=y0+(y1-y0)*i/etages,yb=y0+(y1-y0)*(i+1)/etages;
const la=l0+(l1-l0)*i/etages,lb=l0+(l1-l0)*(i+1)/etages;
for(let k=0;k<4;k++){
const a=coin(ya,la,S[k]),b=coin(yb,lb,S[k]),c=coin(yb,lb,S[(k+1)%4]),d=coin(ya,la,S[(k+1)%4]);
B.poutre(canal,col(i),...a,...b,ep*1.5);
B.poutre(canal,col(i),...b,...c,ep);
if((i+k)%2)B.poutre(canal,col(i),...a,...c,ep*0.7);else B.poutre(canal,col(i),...d,...b,ep*0.7);
}
}
}
function parabole(B,x,y,z,r,elev,az,couleur){
const th=Math.PI/2-elev;
B.piece('metal2',gCalotte(),couleur||'#e4e7e6',x,y,z,r,r,r,0,az,-th,{ao:0});
const ax=Math.sin(th)*Math.cos(az),ay=Math.cos(th),azz=-Math.sin(th)*Math.sin(az);
const fx=x+ax*r*0.8,fy=y+ay*r*0.8,fz=z+azz*r*0.8;
B.poutre('metal2','#33383d',x,y,z,fx,fy,fz,r*0.07);
B.boiteC('metal2','#33383d',fx,fy,fz,r*0.2,r*0.2,r*0.2);
}
function sacs(B,xa,za,xb,zb,rangs,y0){
const L=Math.hypot(xb-xa,zb-za),n=Math.max(1,Math.round(L/3.3)),ang=Math.atan2(zb-za,xb-xa);
for(let r=0;r<rangs;r++)for(let i=0;i<n-(r%2);i++){
const f=(i+0.5+(r%2)*0.5) / n;
B.piece('opaque',gSac(),B.h()<0.5?'#b6a57c':'#a08f66',xa+(xb-xa)*f,(y0||1.4)+0.65+r*1.2,za+(zb-za)*f,
3.3,1.35,2.2,0,-ang+(B.h()-0.5)*0.16,0,{ao:0.3,varia:0.12});
}
}
function caisse(B,x,y,z,s,couleur,ry){
B.boiteC('opaque',couleur,x,y+s*0.4,z,s*1.3,s*0.8,s,ry,{varia:0.15});
B.boiteC('opaque','#3d3a2c',x,y+s*0.8+0.08,z,s*1.32,0.16,s*0.25,ry,{ao:0});
}
function fut(B,x,y,z,couleur){
B.cyl('metal',couleur,x,y,z,1.35,3.4,10,{varia:0.15});
B.cyl('metal','#2f2f2a',x,y+3.4,z,1.1,0.12,10,{ao:0});
}
function lampadaire(B,x,z,h,lumiere,couleur,y0){
y0=y0===undefined?1.4:y0;const d=y0-1.4;
B.cyl('metal',couleur||'#4a5056',x,y0,z,0.35,h,6);
B.boite('metal',couleur||'#4a5056',x-0.3,h+1+d,z-0.3,x+2.6,h+1.6+d,z+0.3);
B.boite('emis',lumiere,x+1.2,h+0.6+d,z-0.6,x+2.8,h+1.0+d,z+0.6);
B.halo(x+2,h+0.8+d,z,3.6,lumiere,'nuit',0.8);
B.faisceau(x+2,h+0.6+d,z,x+2.4,y0+0.2,z,6.5,lumiere,0.12);
B.flaque(x+2.4,y0+0.34,z,10.5,lumiere,0.42);
}
function projecteur(B,x,y,z,xb,yb,zb,r,lumiere,couleur,gain){
B.boiteC('metal',couleur||'#3a4046',x,y,z,1.6,1.1,1.3);
B.boiteC('emis',lumiere,x+Math.sign(xb-x)*0.2,y-0.5,z+Math.sign(zb-z)*0.45,1.2,0.5,0.7);
B.halo(x,y-0.3,z+0.5,3,lumiere,'nuit',0.75);
B.faisceau(x,y-0.4,z,xb,yb,zb,r*0.55,lumiere,(gain||1)*0.11);
B.flaque(xb,yb+0.34,zb,r,lumiere,(gain||1)*0.34);
}
function vehicule(B,x,z,ry,corps,long,larg){
long=long||9;larg=larg||4.2;
const c=Math.cos(ry),s=Math.sin(ry),P=(dx,dz)=>[x+dx*c+dz*s,z-dx*s+dz*c];
let p=P(0,0);B.boiteC('opaque',corps,p[0],2.9,p[1],long,2.2,larg,ry);
p=P(long*0.12,0);B.boiteC('vitre','#2b3c4a',p[0],4.6,p[1],long*0.45,1.3,larg*0.9,ry,{ao:0});
for(const dx of[-long*0.32,long*0.32])for(const dz of[-larg/2,larg/2]){
p=P(dx,dz);B.piece('opaque',gCyl(10,1),'#1e1f20',p[0],1.9,p[1],2.1,0.9,2.1,Math.PI/2,ry,0,{ao:0});
}
}
function camion(B,x,z,ry,corps,bache){
const c=Math.cos(ry),s=Math.sin(ry),P=(dx,dz)=>[x+dx*c+dz*s,z-dx*s+dz*c];
let p=P(5.5,0);B.boiteC('opaque',corps,p[0],4,p[1],4,4.4,4.6,ry);
p=P(6.4,0);B.boiteC('vitre','#28332f',p[0],5,p[1],2.4,1.4,4.7,ry,{ao:0});
p=P(-1.5,0);B.boiteC('opaque',bache,p[0],4.8,p[1],9.5,4.6,4.9,ry,{varia:0.1});
p=P(1,0);B.boiteC('opaque','#2a2a24',p[0],2.1,p[1],15,1,3.6,ry,{ao:0});
for(const dx of[-4.5,-1.8,5.5])for(const dz of[-2.3,2.3]){
p=P(dx,dz);B.piece('opaque',gCyl(10,1),'#1e1f20',p[0],1.9,p[1],2.6,1,2.6,Math.PI/2,ry,0,{ao:0});
}
}
function toleOndulee(B,canal,c1,c2,x0,z0,x1,z1,y){
B.boite(canal,c1,x0,y,z0,x1,y+0.4,z1,{ao:0});
for(let x=x0+0.9;x<x1-0.4;x+=1.8)B.boite(canal,c2,x-0.35,y+0.4,z0,x+0.35,y+0.85,z1,{ao:0});
}
function dalle(B,P,d,h,teinte,o){
o=o||{};
const S=P.style||'neutre',H=S==='halden',K=S==='karsk';
const base=teinte||P.dalle,joint=H?'#7d7a72':K?'#6f6650':'#7f7d76';
const D=d+3.2,ent=o.enterre||0.6;
B.piece('opaque',gPyr(d/D),H?'#8f8b80':K?'#857a5e':'#8c897f',0,(h-0.25-ent)/2,0,2*D,h-0.25+ent,2*D,0,0,0,{ao:0.5});
B.boite('opaque',joint,-d,h-0.6,-d,d,h-0.25,d,{ao:0});
const hs=rng(Math.round(d*131+h*977)+(H?1:K?2:3));
if(d>20){
if(!H){
const taches=K?['#8a7d5f','#7f7358','#a39573']:['#aaa79d','#a09d94','#c6c3b9'];
for(let i=0,n=Math.round(d/5);i<n;i++){
const x=(hs()-0.5)*2*(d-6),z=(hs()-0.5)*2*(d-6);
B.boiteC('opaque',taches[i%3],x,h+0.03,z,3+hs()*7,0.06,2+hs()*5,Math.floor(hs()*4)*Math.PI/2,{ao:0});
}
}else{
for(let i=0;i<3;i++){
const x=(hs()-0.5)*2*(d-8),z=d-4-hs()*6;
B.boiteC('metal','#5c666e',x,h+0.04,z,3.2,0.08,3.2,0,{ao:0});
B.boiteC('opaque','#3a4147',x,h+0.05,z,2.5,0.1,2.5,0,{ao:0});
}
for(const sx of[-1,1])for(const sz of[-1,1]){
B.boite('opaque',P.ligne,sx*(d-2.2),h,sz*(d-2.2)-0.25,sx*(d-7.5),h+0.07,sz*(d-2.2)+0.25,{ao:0});
B.boite('opaque',P.ligne,sx*(d-2.2)-0.25,h,sz*(d-2.2),sx*(d-2.2)+0.25,h+0.07,sz*(d-7.5),{ao:0});
}
}
}
if(H){
for(const s of[-1,1]){
B.flaque(0,h+0.34,s*(d+0.2),d*1.02,P.accent,0.3,5.5);
B.flaque(s*(d+0.2),h+0.34,0,5.5,P.accent,0.3,d*1.02);
}
}
const n=Math.max(2,Math.round(2*d/19)),pas=2*d/n,j=0.45;
for(let i=0;i<n;i++)for(let k=0;k<n;k++){
const x0=-d+i*pas+j,z0=-d+k*pas+j;
B.boite('opaque',base,x0,h-0.5,z0,x0+pas-2*j,h,z0+pas-2*j,{ao:0,varia:H?0.07:K?0.13:0.08});
}
if(H){
for(const[a,b,c,e]of[[-d-0.6,-d-0.6,d+0.6,-d+0.4],[-d-0.6,d-0.4,d+0.6,d+0.6],[-d-0.6,-d,-d+0.4,d],[d-0.4,-d,d+0.6,d]])
B.boite('opaque',P.acierF,a,h-0.7,b,c,h+0.15,e,{ao:0});
for(const[a,b,c,e]of[[-d-0.2,-d-0.2,d+0.2,-d+0.15],[-d-0.2,d-0.15,d+0.2,d+0.2],[-d-0.2,-d,-d+0.15,d],[d-0.15,-d,d+0.2,d]])
B.boite('emis',P.accent,a,h+0.15,b,c,h+0.3,e,{ao:0});
}else{
const L=4.2,blanc=K?'#ddd5c2':'#f0f3f4';
for(let s=-d;s<d-0.1;s+=L){
const coul=Math.round((s+d)/L)%2?P.accent:blanc,e=Math.min(d,s+L)-0.15;
B.boite('opaque',coul,s,h-0.6,-d-0.6,e,h+0.5,-d+0.5,{ao:0.2});
B.boite('opaque',coul,s,h-0.6,d-0.5,e,h+0.5,d+0.6,{ao:0.2});
const s2=Math.max(s,-d+0.5),e2=Math.min(e,d-0.5);
B.boite('opaque',coul,-d-0.6,h-0.6,s2,-d+0.5,h+0.5,e2,{ao:0.2});
B.boite('opaque',coul,d-0.5,h-0.6,s2,d+0.6,h+0.5,e2,{ao:0.2});
}
}
}
const ATLAS={};
const reg=(x,y,w,h)=>[x/512,1-(y+h)/512,(x+w)/512,1-y/512];
const R_HELI=reg(0,0,256,256),R_EMBLEME=reg(256,0,256,256),R_DRAPEAU=reg(0,256,256,160),
R_DANGER=reg(256,256,256,64),R_ANNEAU=reg(256,320,192,192);
const R_PISTE09=reg(0,416,96,96),R_PISTE27=reg(96,416,96,96),
R_PLACES=[reg(448,320,64,64),reg(448,384,64,64),reg(448,448,64,64)];
function poly(g,n,r,rot){g.beginPath();for(let i=0;i<n;i++){const a=rot+i/n*Math.PI*2;g.lineTo(Math.cos(a)*r,Math.sin(a)*r);}g.closePath();}
function lettreH(g,coul){g.fillStyle=coul;g.fillRect(-40,-56,22,112);g.fillRect(18,-56,22,112);g.fillRect(-18,-11,36,22);}
function emblemeHalden(g,F,r){
poly(g,6,r,Math.PI/6);g.fillStyle=F.fonce;g.fill();
g.lineWidth=r*0.13;g.strokeStyle=F.couleur;g.stroke();
g.fillStyle='#f2f6f8';
const b=r*0.17;for(let i=0;i<3;i++){const h=r*(0.35+i*0.22);g.fillRect(-r*0.42+i*b*1.45,r*0.42-h,b,h);}
g.fillStyle=F.couleur;g.beginPath();g.arc(r*0.42,-r*0.3,r*0.12,0,Math.PI*2);g.fill();
}
function emblemeKarsk(g,F,r){
poly(g,4,r,0);g.fillStyle=F.couleur;g.fill();g.lineWidth=r*0.11;g.strokeStyle=F.fonce;g.stroke();
g.fillStyle='#f1ebdd';
g.fillRect(-r*0.42,r*0.05,r*0.84,r*0.2);g.fillRect(-r*0.3,-r*0.17,r*0.6,r*0.2);g.fillRect(-r*0.16,-r*0.39,r*0.32,r*0.2);
g.fillStyle='#66653f';g.fillRect(-r*0.42,r*0.3,r*0.84,r*0.08);
}
const BLEU_REGIE='#2b7bbd';
function emblemeRegie(g,F,r){
g.beginPath();g.arc(0,0,r,0,Math.PI*2);g.fillStyle=BLEU_REGIE;g.fill();
g.lineWidth=r*0.1;g.strokeStyle='#f4f8fa';g.stroke();
g.fillStyle='#f4f8fa';g.beginPath();
g.moveTo(0,-r*0.62);g.bezierCurveTo(r*0.18,-r*0.3,r*0.4,-r*0.05,r*0.4,r*0.14);
g.arc(0,r*0.14,r*0.4,0,Math.PI);g.bezierCurveTo(-r*0.4,-r*0.05,-r*0.18,-r*0.3,0,-r*0.62);g.fill();
g.strokeStyle=BLEU_REGIE;g.lineWidth=r*0.07;
for(const y of[r*0.12,r*0.3]){g.beginPath();for(let x=-r*0.32;x<=r*0.32;x+=r*0.04)g.lineTo(x,y+Math.sin(x/r*14)*r*0.035);g.stroke();}
}
function atlas(fac){
if(ATLAS[fac])return ATLAS[fac];
const cv=document.createElement('canvas');cv.width=cv.height=512;
const g=cv.getContext('2d'),F=infoFaction(fac),H=facBase(fac)==='halden',N=!H&&facBase(fac)!=='karsk';
g.save();g.translate(128,128);
if(N){
g.fillStyle='#b9bcb8';g.beginPath();g.arc(0,0,126,0,Math.PI*2);g.fill();
g.strokeStyle=BLEU_REGIE;g.lineWidth=12;g.beginPath();g.arc(0,0,96,0,Math.PI*2);g.stroke();
lettreH(g,'#f4f6f6');
}else if(H){
poly(g,8,126,Math.PI/8);g.fillStyle='#2d3237';g.fill();
g.strokeStyle=F.couleur;g.lineWidth=11;g.beginPath();g.arc(0,0,92,0,Math.PI*2);g.stroke();
g.strokeStyle='#e8ebe8';g.lineWidth=4;g.setLineDash([14,10]);poly(g,8,114,Math.PI/8);g.stroke();g.setLineDash([]);
lettreH(g,'#f0f4f6');
}else{
g.fillStyle='#8a8576';g.beginPath();g.arc(0,0,126,0,Math.PI*2);g.fill();
const h=rng(5);for(let i=0;i<70;i++){g.fillStyle=`rgba(40,35,25,${0.05 + h()*0.08})`;g.beginPath();g.arc((h()-.5)*220,(h()-.5)*220,4+h()*16,0,Math.PI*2);g.fill();}
g.strokeStyle=F.couleur;g.lineWidth=13;g.strokeRect(-78,-78,156,156);
lettreH(g,'#efe9dc');
}
g.restore();
g.save();g.translate(384,128);(N?emblemeRegie:H?emblemeHalden:emblemeKarsk)(g,F,112);g.restore();
g.save();g.translate(0,256);
if(N){
g.fillStyle='#f2f5f6';g.fillRect(0,0,256,160);
g.fillStyle=BLEU_REGIE;g.beginPath();g.moveTo(0,160);
for(let x=0;x<=256;x+=8)g.lineTo(x,112+Math.sin(x/256*Math.PI*3)*10);
g.lineTo(256,160);g.closePath();g.fill();
g.translate(62,64);emblemeRegie(g,F,40);
}else if(H){
g.fillStyle=F.fonce;g.fillRect(0,0,256,160);
g.fillStyle=F.couleur;g.beginPath();g.moveTo(0,160);g.lineTo(70,160);g.lineTo(256,30);g.lineTo(256,0);g.lineTo(200,0);g.closePath();g.fill();
g.translate(62,52);emblemeHalden(g,F,36);
}else{
g.fillStyle=F.couleur;g.fillRect(0,0,256,160);
g.fillStyle='#66653f';g.fillRect(0,50,256,60);
g.fillStyle=F.fonce;g.fillRect(0,48,256,3);g.fillRect(0,109,256,3);
g.translate(128,80);emblemeKarsk(g,F,54);
}
g.restore();
g.save();g.beginPath();g.rect(256,256,256,64);g.clip();
g.fillStyle='#d8a52c';g.fillRect(256,256,256,64);g.fillStyle='#1f1d1a';
for(let x=236;x<540;x+=40){g.beginPath();g.moveTo(x,320);g.lineTo(x+20,320);g.lineTo(x+84,256);g.lineTo(x+64,256);g.fill();}
g.restore();
g.save();g.translate(352,416);
g.strokeStyle=N?BLEU_REGIE:F.couleur;g.lineWidth=9;g.beginPath();g.arc(0,0,86,0,Math.PI*2);g.stroke();
g.lineWidth=3;g.setLineDash([10,8]);g.beginPath();g.arc(0,0,72,0,Math.PI*2);g.stroke();g.setLineDash([]);
g.restore();
g.save();
g.textAlign='center';g.textBaseline='middle';
g.fillStyle=H?'#ecece6':N?'#f2f2ec':'#d9d2c0';
g.font='bold 76px Arial, Helvetica, sans-serif';
g.save();g.translate(48,468);g.rotate(Math.PI);g.fillText('09',0,0,88);g.restore();g.fillText('27',144,468,88);
g.fillStyle=H?'#e9bd3c':N?'#e9bd3c':'#cfa94a';
g.font='bold 54px Arial, Helvetica, sans-serif';
for(let i=0;i<3;i++)g.fillText(String(i+1),480,354+i*64,56);
g.restore();
const tex=new THREE.CanvasTexture(cv);
tex.encoding=THREE.sRGBEncoding;
if(R3D.renderer)tex.anisotropy=Math.min(8,R3D.renderer.capabilities.getMaxAnisotropy());
return(ATLAS[fac]=tex);
}
const TEINTES={normal:'#ffffff',abime:'#d6cdc2',critique:'#a39a90',eteint:'#b4b0ab',rouille:'#93705a'};
const OMBRE={opaque:true,metal:true,metal2:true,vitre:true,filet:true};
const LUMINEUX={emis:1,feux:1,couvercle:1,jauge:1,nuit:1,nuitF:1};
function ombreCanal(canal){return!!OMBRE[canal];}
const OMBRE_DRAPEAU=true;
const MATS={};
function materiau(canal,fac,etat){
const marquage=canal==='decal'||canal==='drapeau';
if(marquage)etat='normal';
const cle=marquage?canal+'_'+fac:canal;
const ens=MATS[etat]||(MATS[etat]={});
return ens[cle]||(ens[cle]=creerMateriau(canal,fac,etat));
}
const PHYS={
opaque:{sans:[0.88,0.02,1],env:[0.84,0.02,0.45]},
metal:{sans:[0.48,0.38,1],env:[0.36,0.72,1.0]},
metal2:{sans:[0.45,0.30,1],env:[0.34,0.60,0.9]},
vitre:{sans:[0.10,0.75,1],env:[0.05,0.92,1.35]},
filet:{sans:[1.00,0.00,1],env:[1.00,0.00,0.3]},
decal:{sans:[0.80,0.00,1],env:[0.80,0.00,0.4]},
drapeau:{sans:[0.90,0.00,1],env:[0.90,0.00,0.4]},
};
const LUEUR_VITRE={sans:{normal:'#123047',abime:'#0f283c',critique:'#0b1d2c'},env:{normal:'#0b2233',abime:'#091b29',critique:'#06121c'}};
const REGISTRE=[];
let envVu=null;
function accorder(r){
if(r.canal==='corps'||r.canal==='corpsAnim'){accorderCorps(r);return;}
const p=PHYS[r.canal];if(!p)return;
const v=envVu?p.env:p.sans,m=r.mat;
m.roughness=v[0];m.metalness=v[1];
m.envMapIntensity=v[2]*(r.etat==='abime'?0.7:r.etat==='critique'?0.45:1);
if(r.canal==='vitre')m.emissive.copy(lin((envVu?LUEUR_VITRE.env:LUEUR_VITRE.sans)[r.etat]||'#0b1d2c'));
}
function inscrire(mat,canal,etat){const r={mat,canal,etat};REGISTRE.push(r);accorder(r);return mat;}
function suivreEnvironnement(){
const env=(R3D.scene&&R3D.scene.environment)||null;
if(env===envVu)return;
envVu=env;
for(const r of REGISTRE)accorder(r);
}
const MATS_NUIT=[];
function materiauNuit(etat){
const m=new THREE.MeshBasicMaterial({vertexColors:true,toneMapped:false,transparent:true,blending:THREE.AdditiveBlending,
depthWrite:false,side:THREE.DoubleSide,polygonOffset:true,polygonOffsetFactor:-1,polygonOffsetUnits:-1});
m.onBeforeCompile=sh=>{
sh.fragmentShader=sh.fragmentShader.replace('#include <fog_fragment>',
'vec3 lumiereNuit = gl_FragColor.rgb;\n#include <fog_fragment>\n#ifdef USE_FOG\n  gl_FragColor.rgb = lumiereNuit * (1.0 - 0.75*fogFactor);\n#endif');
};
m.customProgramCacheKey=()=>'nuit-additif';
m.userData.gain=etat==='abime'?0.55:etat==='critique'?0.25:etat==='eteint'?0:1;
m.visible=false;
MATS_NUIT.push(m);
return m;
}
let matTemoinNuit=null;
function temoinNuit(){
if(matTemoinNuit)return matTemoinNuit;
const m=materiauNuit('normal');MATS_NUIT.splice(MATS_NUIT.indexOf(m),1);
m.visible=true;m.color.setScalar(0);
return(matTemoinNuit=m);
}
function creerMateriau(canal,fac,etat){
const teinte=lin(TEINTES[etat]);
switch(canal){
case 'opaque':return inscrire(new THREE.MeshStandardMaterial({vertexColors:true,color:teinte}),canal,etat);
case 'metal':return inscrire(new THREE.MeshStandardMaterial({vertexColors:true,color:teinte}),canal,etat);
case 'metal2':return inscrire(new THREE.MeshStandardMaterial({vertexColors:true,color:teinte,side:THREE.DoubleSide}),canal,etat);
case 'vitre':return inscrire(new THREE.MeshStandardMaterial({vertexColors:true,color:teinte,emissive:lin('#123047').clone()}),canal,etat);
case 'filet':return inscrire(new THREE.MeshStandardMaterial({vertexColors:true,color:teinte,side:THREE.DoubleSide}),canal,etat);
case 'decal':return inscrire(new THREE.MeshStandardMaterial({map:atlas(fac),color:teinte,alphaTest:0.5,
polygonOffset:true,polygonOffsetFactor:-2,polygonOffsetUnits:-2}),canal,etat);
case 'drapeau':return inscrire(new THREE.MeshStandardMaterial({map:atlas(fac),color:teinte,side:THREE.DoubleSide}),canal,etat);
case 'corps':return inscrire(creerCorps(etat,null),canal,etat);
case 'corpsAnim':return inscrire(creerCorps(etat,null,true),canal,etat);
case 'nuit':case 'nuitF':return materiauNuit(etat);
default:
return new THREE.MeshBasicMaterial({vertexColors:true,toneMapped:false,
color:lin(etat==='normal'?'#ffffff':etat==='abime'?'#8c8c8c':'#333333')});
}
}
const U_TEMPS={value:0},U_ARRET={value:0};
const CANAUX_PHYS=['opaque','metal','metal2','vitre','filet'];
const GLSL_MASQUE=`
    float cBrut = aCanal, copie = step(9.5, cBrut), cc = cBrut - 10.0*copie;
    float lum = step(4.5, cc);
    vec4 mw = modelMatrix[3];
    float phaseB = fract(mw.x*0.01371 + mw.z*0.02913);
    float cache = 0.0;
    if(abs(cc - 8.0) < 0.5) cache = step(0.4, fract(uTemps*0.8 + phaseB));
    if(uMode > 1.5) cache = max(cache, max(lum, copie));
    else if(uMode > 0.5 && abs(cc - 5.0) < 0.5) cache = max(cache, step(sin(uTemps*23.0 + phaseB*40.0), 0.3));
    if(cache > 0.5) gl_Position = vec4(0.0, 0.0, -2.0, 1.0);`;
function phaseLumieres(x,z){const v=x*0.01371+z*0.02913;return v-Math.floor(v);}
const GLSL_ANIM_DECL=`
    attribute vec4 aPivot;
    attribute vec3 aAnimB;
    uniform float uTempsA;
    vec3 tournerY(vec3 v, float a){ float c = cos(a), s = sin(a); return vec3(c*v.x + s*v.z, v.y, -s*v.x + c*v.z); }
    float angleAnim(){
      vec4 mw = modelMatrix[3];
      float ph = fract(mw.x*0.01371 + mw.z*0.02913)*6.28;
      return aAnimB.z < 1.5 ? ph + uTempsA*aPivot.w : aAnimB.y + sin(uTempsA*aPivot.w + ph)*aAnimB.x;
    }`;
const GLSL_ANIM_POS='\n  float angA = angleAnim();\n  transformed = tournerY(transformed - aPivot.xyz, angA) + aPivot.xyz;';
function shaderAnim(sh,normales,temps){
sh.uniforms.uTempsA=temps||U_TEMPS;
sh.vertexShader=sh.vertexShader
.replace('#include <common>','#include <common>'+GLSL_ANIM_DECL)
.replace('#include <begin_vertex>','#include <begin_vertex>'+GLSL_ANIM_POS);
if(normales)sh.vertexShader=sh.vertexShader
.replace('#include <beginnormal_vertex>','#include <beginnormal_vertex>\n  objectNormal = tournerY(objectNormal, angleAnim());');
}
function shaderCorps(sh,u){
sh.uniforms.uPhys=u.uPhys;sh.uniforms.uLum=u.uLum;sh.uniforms.uMode=u.uMode;sh.uniforms.uTemps=U_TEMPS;
if(u.anim)shaderAnim(sh,true,u.temps);
sh.vertexShader=sh.vertexShader
.replace('#include <common>','#include <common>\nattribute float aCanal;\nuniform vec3 uPhys[5];\nuniform float uMode;\nuniform float uTemps;\nvarying vec4 vMat;\nvarying float vLum;')
.replace('#include <project_vertex>','#include <project_vertex>'+GLSL_MASQUE+
'\n    vLum = lum;\n    int ic = int(min(cc, 4.0) + 0.5);\n    vMat = vec4(uPhys[ic], step(2.5, cc)*step(cc, 3.5));');
sh.fragmentShader=sh.fragmentShader
.replace('#include <common>','#include <common>\nuniform vec3 uLum;\nvarying vec4 vMat;\nvarying float vLum;')
.replace('#include <roughnessmap_fragment>','#include <roughnessmap_fragment>\nroughnessFactor *= vMat.x;')
.replace('#include <metalnessmap_fragment>','#include <metalnessmap_fragment>\nmetalnessFactor *= vMat.y;')
.replace('#include <envmap_physical_pars_fragment>',THREE.ShaderChunk.envmap_physical_pars_fragment.replace(/envMapIntensity;/g,'(envMapIntensity*vMat.z);'))
.replace('#include <emissivemap_fragment>','#include <emissivemap_fragment>\ntotalEmissiveRadiance *= vMat.w;')
.replace('#include <tonemapping_fragment>','#include <tonemapping_fragment>\nif(vLum > 0.5) gl_FragColor = vec4(vColor*uLum, 1.0);');
}
function creerCorps(etat,uCoupe,anim){
const m=new THREE.MeshStandardMaterial({vertexColors:true,color:lin(TEINTES[etat]),roughness:1,metalness:1,emissive:lin('#123047').clone()});
const u={uPhys:{value:CANAUX_PHYS.map(()=>new THREE.Vector3())},
uLum:{value:lin(etat==='normal'?'#ffffff':etat==='abime'?'#8c8c8c':'#333333').clone()},
temps:etat==='eteint'?U_ARRET:U_TEMPS,
uMode:{value:uCoupe?2:etat==='critique'?1:0},anim:!!anim};
m.userData.u=u;
m.onBeforeCompile=sh=>shaderCorps(sh,u);
const cle=anim?'corps-bati-anim':'corps-bati';
m.customProgramCacheKey=()=>cle;
if(uCoupe)rendreCoupable(m,uCoupe,true);
return m;
}
function accorderCorps(r){
const m=r.mat,u=m.userData.u;
m.roughness=1;m.metalness=1;
CANAUX_PHYS.forEach((c,i)=>{const v=envVu?PHYS[c].env:PHYS[c].sans;u.uPhys.value[i].set(v[0],v[1],v[2]);});
m.envMapIntensity=r.etat==='abime'?0.7:r.etat==='critique'?0.45:1;
m.emissive.copy(lin((envVu?LUEUR_VITRE.env:LUEUR_VITRE.sans)[r.etat]||'#0b1d2c'));
}
const matsOmbreCorps={};
function ombreCorps(anim,arret){
const k=anim?(arret?'animArret':'anim'):'fixe';
if(matsOmbreCorps[k])return matsOmbreCorps[k];
const m=new THREE.MeshDepthMaterial({depthPacking:THREE.RGBADepthPacking});
m.onBeforeCompile=sh=>{
sh.uniforms.uTemps=U_TEMPS;
if(anim)shaderAnim(sh,false,arret?U_ARRET:U_TEMPS);
sh.vertexShader=sh.vertexShader.replace('#include <common>','#include <common>\nattribute float aCanal;')
.replace('#include <project_vertex>','#include <project_vertex>\n  float cc = aCanal - 10.0*step(9.5, aCanal);\n  if(cc > 4.5) gl_Position = vec4(0.0, 0.0, -2.0, 1.0);');
};
const cle='ombre-corps-bati-'+(anim?'anim':'fixe');
m.customProgramCacheKey=()=>cle;
return(matsOmbreCorps[k]=m);
}
function maillageCorps(geo,mat,canal){
const me=new THREE.Mesh(geo,mat);
me.userData.canal=canal||'corps';me.castShadow=true;me.receiveShadow=true;
me.customDepthMaterial=ombreCorps(!!geo.attributes.aPivot);
return me;
}
function animShader(a){return(a.type==='rotation'||a.type==='balayage')&&a.geos&&!a.enfant;}
function animsFusionnees(m){
if(m.animsF!==undefined)return m.animsF;
const parts=[];
for(const a of m.anims){
if(!animShader(a))continue;
const f=fusionner(a.geos),cles=Object.keys(f);
if(cles.length!==1||!f.corps)continue;
parts.push([a,f.corps]);
}
if(!parts.length)return(m.animsF=null);
let n=0;for(const[,g]of parts)n+=g.attributes.position.count;
const P=new Float32Array(n*3),N=new Float32Array(n*3),C=new Float32Array(n*3),K=new Float32Array(n),
PV=new Float32Array(n*4),AB=new Float32Array(n*3);
let o=0;
for(const[a,g]of parts){
const nb=g.attributes.position.count;
const p=g.attributes.position.array;
for(let i=0;i<nb;i++){
P[(o+i)*3]=p[i*3]+a.x;P[(o+i)*3+1]=p[i*3+1]+a.y;P[(o+i)*3+2]=p[i*3+2]+a.z;
PV[(o+i)*4]=a.x;PV[(o+i)*4+1]=a.y;PV[(o+i)*4+2]=a.z;PV[(o+i)*4+3]=a.vitesse;
AB[(o+i)*3]=a.amplitude||0;AB[(o+i)*3+1]=a.base||0;AB[(o+i)*3+2]=a.type==='rotation'?1:2;
}
N.set(g.attributes.normal.array,o*3);C.set(g.attributes.color.array,o*3);K.set(g.attributes.aCanal.array,o);
o+=nb;
}
const g=new THREE.BufferGeometry();
g.setAttribute('position',new THREE.BufferAttribute(P,3));
g.setAttribute('normal',new THREE.BufferAttribute(N,3));
g.setAttribute('color',new THREE.BufferAttribute(C,3));
g.setAttribute('aCanal',new THREE.BufferAttribute(K,1));
g.setAttribute('aPivot',new THREE.BufferAttribute(PV,4));
g.setAttribute('aAnimB',new THREE.BufferAttribute(AB,3));
g.computeBoundingBox();
const bb=g.boundingBox;
for(const[a,gg]of parts){
gg.computeBoundingBox();const b=gg.boundingBox;
const r=Math.max(Math.hypot(b.min.x,b.min.z),Math.hypot(b.max.x,b.max.z),Math.hypot(b.min.x,b.max.z),Math.hypot(b.max.x,b.min.z));
bb.expandByPoint(new THREE.Vector3(a.x-r,a.y+b.min.y,a.z-r));bb.expandByPoint(new THREE.Vector3(a.x+r,a.y+b.max.y,a.z+r));
}
g.boundingSphere=bb.getBoundingSphere(new THREE.Sphere());
return(m.animsF={g,anims:new Set(parts.map(([a])=>a))});
}
const NUIT_AMBIANCE={midi:0,aube:0.5,crepuscule:1,brume:0.65};
let nuit=-1,sombreCible=0,tNuit=0;
function suivreAssombrissement(){
const f=R3D.assombrir;
if(typeof f!=='function'||f.suiviBatiments)return;
const g=function(k){sombreCible=Math.max(0,Math.min(1,+k||0));return f.apply(this,arguments);};
g.suiviBatiments=true;
R3D.assombrir=g;
}
function majNuit(){
suivreAssombrissement();
const base=NUIT_AMBIANCE[R3D.ambiance];
const cible=Math.max(base===undefined?0.3:base,sombreCible);
const t=(typeof performance!=='undefined'?performance.now():Date.now())/1000;
const dt=Math.max(0,Math.min(0.1,t-tNuit));tNuit=t;
nuit=nuit<0?cible:nuit+(cible-nuit)*Math.min(1,dt*0.9);
if(Math.abs(cible-nuit)<0.003)nuit=cible;
const actif=nuit>0.02&&R3D.qualite==='haute';
const sig=actif?nuit:-1;
if(sig===sigNuit&&MATS_NUIT.length===nbMatsNuit)return;
sigNuit=sig;nbMatsNuit=MATS_NUIT.length;
for(const m of MATS_NUIT){m.visible=actif;if(actif)m.color.setScalar(nuit*m.userData.gain);}
}
let sigNuit=null,nbMatsNuit=0;
function rendreCoupable(m,uniforme,enchainer){
const avant=enchainer?m.onBeforeCompile:null;
m.onBeforeCompile=sh=>{
if(avant)avant(sh);
sh.uniforms.uCoupe=uniforme;
sh.vertexShader='varying float vHautMonde;\n'+sh.vertexShader.replace('#include <project_vertex>',
'#include <project_vertex>\n  vHautMonde = (modelMatrix * vec4(transformed, 1.0)).y;');
sh.fragmentShader='uniform float uCoupe;\nvarying float vHautMonde;\n'+sh.fragmentShader
.replace('void main() {','void main() {\n  if(vHautMonde > uCoupe) discard;')
.replace('#include <dithering_fragment>','#include <dithering_fragment>\n  if(!gl_FrontFacing) gl_FragColor.rgb *= 0.35;\n'+
'  if(vHautMonde > uCoupe - 0.7) gl_FragColor.rgb = mix(gl_FragColor.rgb, vec3(1.0, 0.72, 0.32), 0.75);');
};
const cleAvant=avant?m.customProgramCacheKey():'';
m.customProgramCacheKey=()=>avant?'coupe-chantier-'+cleAvant:'coupe-chantier';
m.side=THREE.DoubleSide;
m.needsUpdate=true;
}
const POSTES=[];
function prendrePoste(){
let p=POSTES.find(q=>q.libre);
if(!p){p={u:{value:0},mats:{},libre:true};POSTES.push(p);}
p.libre=false;return p;
}
function rendrePoste(p){if(p){p.libre=true;p.u.value=-1e6;}}
function matCoupable(p,canal,fac){
const cle=canal+'_'+fac;
if(!p.mats[cle]&&(canal==='corps'||canal==='corpsAnim'))p.mats[cle]=inscrire(creerCorps('normal',p.u,canal==='corpsAnim'),canal,'normal');
if(!p.mats[cle]){
p.mats[cle]=materiau(canal,fac,'normal').clone();rendreCoupable(p.mats[cle],p.u);
inscrire(p.mats[cle],canal,'normal');
}
return p.mats[cle];
}
const CANAUX_COUPABLES=['corps','corpsAnim','decal','drapeau'];
const PAL={
halden:{dalle:'#b3b0a6',asphalte:'#3f4246',panneau:'#e1e4e5',panneau2:'#c4cbd0',acier:'#56636e',acierF:'#363e46',
acierC:'#9aa5ae',toit:'#4c565f',accent:'#3fa7ff',accentF:'#1c4f80',vitre:'#3d6585',lumiere:'#79ccff',ligne:'#ecece6'},
karsk:{dalle:'#9a8c6c',asphalte:'#57534a',beton:'#8a826d',beton2:'#6f6a5a',olive:'#66653f',oliveF:'#4a4930',
tole:'#807c64',tole2:'#69664f',rouille:'#8a5a3a',accent:'#e2533f',accentF:'#7e2418',vitre:'#25302f',lumiere:'#ffcf7a',ligne:'#e6dfcf',bois:'#8b6b46'},
neutre:{dalle:'#bab7ae',asphalte:'#4a4d50',panneau:'#eef1f2',panneau2:'#d3dbe0',acier:'#6b7b86',acierF:'#3e4a53',
acierC:'#a9b5bd',toit:'#5d7380',accent:'#2b7bbd',accentF:'#174c74',vitre:'#4a6f8a',lumiere:'#cfe9ff',ligne:'#f2f2ec',
beton:'#aaa698',beton2:'#8d8a7e',olive:'#7f8c94',oliveF:'#5d6a72',tole:'#c9ced0',tole2:'#aeb5b8',rouille:'#8a6a52',
bois:'#9a7a52',conduite:'#3a77a6',eau:'#2f6d8c'},
};
PAL.halden.style='halden';PAL.karsk.style='karsk';PAL.neutre.style='neutre';
const SEP_VAR='@';
function facBase(cle){const i=cle.indexOf(SEP_VAR);return i<0?cle:cle.slice(0,i);}
function couleurVar(cle){const i=cle.indexOf(SEP_VAR);return i<0?null:cle.slice(i+1);}
const FONCES={};
function foncer(hex){return FONCES[hex]||(FONCES[hex]='#'+new THREE.Color(hex).multiplyScalar(0.47).getHexString());}
function melange(a,b,t){return '#'+new THREE.Color(a).lerp(new THREE.Color(b),t).getHexString();}
function variante(campId){
const c=typeof camps!=='undefined'&&camps[campId];
if(!c)return 'neutre';
const fac=c.faction;
if(fac!=='halden'&&fac!=='karsk')return fac;
const coul=typeof c.couleur==='string'&& /^#[0-9a-f]{6}$/i.test(c.couleur)?c.couleur.toLowerCase():null;
return!coul||coul===PAL[fac].accent?fac:fac+SEP_VAR+coul;
}
const PALC={};
function palette(fac){
if(PALC[fac])return PALC[fac];
const base=facBase(fac),coul=couleurVar(fac);
const P=Object.assign({},PAL.neutre,PAL[base]||{});
if(coul){P.accent=coul;P.accentF=foncer(coul);}
return(PALC[fac]=P);
}
function paletteRegie(P){return P.style==='neutre'?P:Object.assign({},PAL.neutre,{accent:P.accent,accentF:P.accentF,style:P.style});}
const REGIE_DEFAUT={nom:'Régie des eaux de Varenne',couleur:'#e8eef2',fonce:'#5d7380',clair:'#ffffff'};
const INFOV={};
function infoFaction(fac){
const coul=couleurVar(fac),F=(typeof FACTIONS!=='undefined'&&FACTIONS[facBase(fac)])||REGIE_DEFAUT;
if(!coul)return F;
return INFOV[fac]||(INFOV[fac]=Object.assign({},F,{couleur:coul,fonce:foncer(coul)}));
}
const FILET=['#5e5f3f','#4b4c32','#77724d','#3e3f2a','#686545'];
const FENETRES={
halden:{taux:0.5,pas:4.6,etage:4.6,gain:0.9,teintes:['#ffe6bd','#fff1d8','#cfe6ff','#ffe6bd']},
karsk:{taux:0.42,pas:4.2,etage:4.2,gain:0.95,teintes:['#ffc46b','#ffb655','#ffd590']},
neutre:{taux:0.45,pas:4.4,etage:4.4,gain:0.85,teintes:['#ffe9c4','#fff1d6','#ffdca6']},
};
function qgHalden(m,P){
const B=m.statique;
dalle(B,P,58,1.5);
B.boite('opaque',P.asphalte,-56,1.5,22,56,1.65,56,{ao:0});
B.boite('opaque','#d2cfc6',-56,1.5,17,56,2.2,22,{ao:0.1});
for(let i=0;i<6;i++)B.boite('opaque',P.ligne,21.6+i*6,1.65,42,22.2+i*6,1.75,54,{ao:0});
B.boite('opaque',P.accent,-40,1.65,34,-8,1.75,36,{ao:0});
B.boite('opaque',P.panneau,-52,1.5,-52,16,19,16);
for(const[y0,y1]of[[5,9],[12.4,16.4]]){
B.boite('vitre',P.vitre,-50,y0,16,14,y1,16.6,{ao:0});
B.boite('vitre',P.vitre,-52.6,y0,-50,-52,y1,14,{ao:0});
B.boite('vitre',P.vitre,16,y0,-50,16.6,y1,14,{ao:0});
}
for(let x=-50;x<=14;x+=6.4)B.boite('metal',P.acierC,x-0.3,4.4,16,x+0.3,17,17,{ao:0});
for(let z=-50;z<=14;z+=6.4){
B.boite('metal',P.acierC,-53,4.4,z-0.3,-52,17,z+0.3,{ao:0});
B.boite('metal',P.acierC,16,4.4,z-0.3,17,17,z+0.3,{ao:0});
}
B.boite('opaque',P.toit,-51.5,19,-51.5,15.5,19.4,15.5,{ao:0});
for(const[a,b,c,d]of[[-52.5,-52.5,16.5,-51],[-52.5,15,16.5,16.5],[-52.5,-52.5,-51,16.5],[15,-52.5,16.5,16.5]])
B.boite('opaque',P.acier,a,19,b,c,21,d,{ao:0});
B.boite('emis',P.lumiere,-52.5,21,15.8,16.5,21.5,16.5);
B.boite('emis',P.lumiere,15.8,21,-52.5,16.5,21.5,16.5);
B.decal(2,19.45,-1,22,22,R_EMBLEME);
for(const[x,z]of[[-6,-46],[4,-46]]){B.boite('metal','#b9c0c4',x,19.4,z,x+7,23,z+5);B.cyl('metal','#3c4248',x+3.5,23,z+2.5,1.8,0.4,10,{ao:0});}
for(const z of[-9,2])for(let i=0;i<4;i++){
const x=-47+i*8;
B.boite('metal',P.acierC,x-0.4,19.4,z-0.4,x+6.4,20.2,z+4.4,{ao:0});
B.piece('vitre',gBoite(),'#5d8fb5',x+3,20.6,z+2,6.2,0.3,4.2,0.28,0,0,{ao:0});
}
for(const[x,z]of[[-48,9.5],[-40,9.5],[-32,9.5]]){
B.boite('metal','#c3c9cd',x,19.4,z,x+6.5,22.2,z+4.5);
B.cyl('metal','#2d3338',x+3.25,22.2,z+2.25,1.6,0.3,10,{ao:0});
}
B.boite('opaque','#79838b',-12,19.4,-14.6,15,19.55,-12.6,{ao:0});
B.boite('opaque','#79838b',-24,19.4,-16,-21.6,19.55,14,{ao:0});
B.boite('opaque',P.panneau2,-48,19,-48,-14,46,-16);
B.boite('vitre',P.vitre,-47,21,-16,-15,44,-15.4,{ao:0});
B.boite('vitre',P.vitre,-14,21,-47,-13.4,44,-17,{ao:0});
for(let y=21;y<=44.2;y+=4.6){
B.boite('metal',P.acierC,-47.6,y,-15.6,-14.4,y+0.6,-15,{ao:0});
B.boite('metal',P.acierC,-13.6,y,-47.6,-13,y+0.6,-16.4,{ao:0});
}
for(let x=-46;x<=-16;x+=5)B.boite('metal',P.acierC,x-0.25,21,-15.8,x+0.25,44,-15,{ao:0});
B.boite('opaque',P.acierF,-49,46,-49,-13,48,-15);
B.boite('emis',P.lumiere,-49.2,46.6,-15.3,-12.8,47.4,-14.7);
B.boite('emis',P.lumiere,-13.3,46.6,-49.2,-12.7,47.4,-14.8);
B.boite('metal',P.acierC,-45,48,-45,-35,52,-37);
treillis(B,'metal',P.acierC,-23,-26,48,84,5,1.8,6,0.45);
B.cyl('metal',P.acierC,-23,84,-26,0.35,9,6);
B.cyl('metal',P.acierC,-42,48,-21,0.3,14,5);
B.cyl('metal',P.acierC,-19,48,-42,0.3,11,5);
B.boiteC('feux','#ff3626',-23,93.6,-26,1.6,1.6,1.6);
B.boiteC('feux','#ff3626',-23,66,-26,2.6,1.2,2.6);
for(const[x,z]of[[26,-50],[50,-50],[26,-24],[50,-24]])B.cyl('metal',P.acier,x,1.5,z,1.3,11,8);
B.poutre('metal',P.acier,26,6,-50,50,11,-50,0.6);B.poutre('metal',P.acier,26,11,-24,50,6,-24,0.6);
B.cyl('opaque',P.acierF,38,12.5,-37,18,1.8,8,{plat:true,ao:0.1});
B.decal(38,14.32,-37,31,31,R_HELI);
for(let i=0;i<8;i++){const a=i/8*Math.PI*2+Math.PI/8;B.boiteC('emis',i%2?'#7dff9a':P.lumiere,38+Math.cos(a)*16.6,14.6,-37+Math.sin(a)*16.6,1,0.6,1);}
B.boite('metal',P.acierC,16,13,-41,22.5,13.6,-35,{ao:0});
B.poutre('metal',P.acierC,22,13.3,-21,22,1.8,-10,2.2);
B.boite('opaque',P.panneau2,20,1.5,-14,56,13,17);
for(let i=0;i<3;i++){
B.boite('metal','#8f9aa2',22.5+i*11.3,1.5,17,31.5+i*11.3,10,17.5,{ao:0.15,rayures:'#7b858d',parTri:2});
}
B.boite('emis',P.lumiere,20,11,17,56,11.6,17.6);
B.boite('opaque',P.toit,20.5,13,-13.5,55.5,13.4,16.5,{ao:0});
for(let r=0;r<3;r++){
B.piece('vitre',gBoite(),'#1d3450',38,15.2,-8+r*8.6,32,0.35,6.2,0.32,0,0,{ao:0});
B.boite('metal',P.acier,23,13.4,-8.6+r*8.6,53,14.6,-7.6+r*8.6,{ao:0});
}
B.boite('metal',P.acier,-38,9,16,-10,9.8,27);
B.boite('emis',P.lumiere,-38,8.7,26.4,-10,9.1,27);
B.boite('metal',P.acierC,-37,1.5,26,-36.3,9,26.7);B.boite('metal',P.acierC,-11.7,1.5,26,-11,9,26.7);
B.boite('vitre',P.vitre,-32,1.5,16,-16,8.5,16.9,{ao:0});
for(const x of[-50,-26,2])lampadaire(B,x,29,9,P.lumiere,P.acier);
vehicule(B,25,48,Math.PI/2,'#2d343b');vehicule(B,37,48,Math.PI/2,'#e5e8ea');vehicule(B,49,48,Math.PI/2,'#2d343b');
B.boite('opaque',P.acierF,-48,1.6,23,-45,12,25);B.boite('emis',P.accent,-47.6,6,25,-45.4,11,25.3);
m.corps=[-52,-52,16,16,21];
m.points=[[-30,47,-30],[-10,20,-20],[38,15,-37],[36,13.5,0],[-40,20,4]];
const radar=new Bati(0,'metal2');radar.cyl('metal',P.acierF,0,0,0,0.8,2.5,8);
radar.boiteC('metal','#dfe3e5',0,3.2,0,13,1.6,0.9);radar.boiteC('emis',P.lumiere,0,4.1,0,12,0.3,0.4);
m.anims.push({type:'rotation',vitesse:1.4,x:-40,y:52,z:-41,bati:radar});
const p1=new Bati(0,'metal2');p1.cyl('metal',P.acier,0,0,0,1,4,8);parabole(p1,0,5.2,0,5.5,0.75,0,'#eef0ef');
m.anims.push({type:'balayage',vitesse:0.35,amplitude:0.9,base:0.6,x:8,y:19.4,z:-26,bati:p1});
const p2=new Bati(0,'metal2');p2.cyl('metal',P.acier,0,0,0,0.8,3,8);parabole(p2,0,4,0,3.8,0.5,0,'#eef0ef');
m.anims.push({type:'rotation',vitesse:-0.3,x:-6,y:19.4,z:-34,bati:p2});
}
function qgKarsk(m,P){
const B=m.statique;
dalle(B,P,58,1.4);
B.boite('opaque',P.asphalte,-56,1.4,26,56,1.55,56,{ao:0});
for(let i=0;i<4;i++)B.boite('opaque',P.ligne,-50+i*9,1.55,40,-46+i*9,1.62,41,{ao:0});
B.piece('opaque',gPyr(0.86),'#6c6553',-18,9.2,-16,72,15.6,64,0,0,0,{ao:0.35});
B.boite('opaque',P.beton,-48.6,16.6,-43.2,12.6,17.4,11.2,{ao:0});
B.boite('opaque',P.accent,-48.8,17.4,9.6,12.8,17.7,11.4,{ao:0});
for(const z of[-5,1,7]){B.cyl('metal','#5b5a48',-46,17.4,z,1.3,2.6,8);B.cyl('metal','#2f2e26',-46,20,z,1.6,0.5,8,{ao:0});}
for(let i=0;i<10;i++){const a0=i/10*Math.PI*2,a1=a0+0.55;sacs(B,-14+Math.cos(a0)*6,1+Math.sin(a0)*6,-14+Math.cos(a1)*6,1+Math.sin(a1)*6,2,17.4);}
B.cyl('metal','#34352b',-14,17.4,1,0.6,3.4,6);
B.poutre('metal','#2a2a23',-14,20.6,1,-7.5,21.2,5,0.5);
for(let i=0;i<3;i++)caisse(B,-25+i*3.6,17.4,-5.5,2.6,P.olive,0.1*i);
B.decal(-34,17.45,2,15,15,R_EMBLEME);
B.boite('opaque',P.beton2,-44,17.4,-42,2,30,-8);
for(let x=-40;x<0;x+=6)B.boite('vitre',P.vitre,x,22.5,-8,x+3.6,25,-7.4,{ao:0});
B.boite('opaque',P.accent,-44.4,27,-8.6,2.4,29,-7.4,{ao:0});
toleOndulee(B,'metal',P.tole,P.tole2,-45,-43,3,-7,30);
B.boite('opaque',P.accent,-45.2,30.9,-27,3.2,31.3,-21,{ao:0});
B.boite('opaque',P.beton,-12,30,-40,0,37,-28);
B.boite('vitre',P.vitre,-12.3,33,-40.3,0.3,35.5,-27.7,{ao:0});
B.boite('opaque',P.beton2,-13,37,-41,1,38,-27,{ao:0});
sacs(B,-12,-27.5,0,-27.5,1,38);
treillis(B,'metal',[P.accent,'#dcd6c8'],-30,-32,31,86,3.2,2.2,7,0.5);
for(const[x,z]of[[-44,-42],[2,-42],[-44,-8],[2,-8]])B.poutre('metal','#35352f',-30,72,-32,x,31,z,0.18);
B.boiteC('feux','#ff3626',-30,87.4,-32,1.6,1.6,1.6);
B.boiteC('feux','#ff3626',-30,60,-32,2.6,1.2,2.6);
B.cyl('opaque',P.beton,36,1.4,-36,18,0.8,24,{ao:0});
B.decal(36,2.24,-36,32,32,R_HELI);
for(let i=0;i<9;i++){const a0=Math.PI*(0.9+i*0.13),a1=a0+0.12;sacs(B,36+Math.cos(a0)*20.5,-36+Math.sin(a0)*20.5,36+Math.cos(a1)*20.5,-36+Math.sin(a1)*20.5,2,1.4);}
for(const x of[16,36,56])for(const z of[-10,22])B.boite('metal',P.oliveF,x-0.8,1.4,z-0.8,x+0.8,12,z+0.8);
toleOndulee(B,'metal',P.olive,P.oliveF,14,-12,57,24,12);
B.boite('opaque',P.accent,14,13.25,4,57,13.5,8,{ao:0});
camion(B,26,6,Math.PI/2,P.olive,'#6f6b48');camion(B,46,6,Math.PI/2,P.olive,'#5d5a3c');
sacs(B,-56,24,-22,24,2,1.4);sacs(B,-10,24,10,24,2,1.4);
for(const[x,z]of[[20,30],[54,30],[20,54],[54,54],[37,42]])B.cyl('metal',P.oliveF,x,1.4,z,0.4,x===37?11:8.5,5);
B.nappe('filet',18,28,56,56,12,9,(x,z)=>7.5+3.2*Math.exp(-((x-37)**2+(z-42)**2)/60)+Math.sin(x*0.9)*0.3+Math.cos(z*1.1)*0.3,FILET);
camion(B,37,36,0,P.olive,'#5d5a3c');
for(let i=0;i<6;i++)fut(B,-52+(i%3)*3,1.4,30+Math.floor(i/3)*3,i%2?P.olive:P.rouille);
B.boite('metal','#5b5c49',-30,1.4,30,-20,5.6,36);B.cyl('metal','#2f302a',-22,5.6,32,0.6,3,6);
for(const x of[-52,0])lampadaire(B,x,20,8,P.lumiere,P.oliveF);
m.corps=[-54,-48,18,16,18];
m.points=[[-22,31,-26],[-6,38,-34],[-40,18,0],[36,13,6],[10,18,-2]];
const p1=new Bati(0,'metal2');p1.cyl('metal',P.oliveF,0,0,0,1.2,4,8);parabole(p1,0,5.5,0,6.5,0.7,0,'#cfcbb8');
m.anims.push({type:'balayage',vitesse:0.25,amplitude:1.1,base:-0.4,x:-8,y:31.2,z:-16,bati:p1});
const radar=new Bati(0,'metal2');radar.cyl('metal',P.oliveF,0,0,0,0.8,2.5,8);
radar.piece('metal2',gBoite(),'#a9a58f',0,4,0,1,3,11,0.25,0,0);radar.boiteC('emis',P.lumiere,0,2.6,0,1.2,0.5,1.2);
m.anims.push({type:'rotation',vitesse:1.1,x:-6,y:38,z:-34,bati:radar});
const p2=new Bati(0,'metal2');p2.cyl('metal',P.oliveF,0,0,0,0.7,2.6,8);parabole(p2,0,3.6,0,3.2,0.4,0,'#cfcbb8');
m.anims.push({type:'rotation',vitesse:0.22,x:4,y:17.4,z:4,bati:p2});
}
function caserneHalden(m,P){
const B=m.statique;
dalle(B,P,38,1.5);
B.boite('opaque',P.asphalte,6,1.5,4,36,1.65,36,{ao:0});
for(const[a,b,c,d]of[[8,6,34,6.6],[8,33.4,34,34],[8,6,8.6,34],[33.4,6,34,34],[20.7,6,21.3,34]])B.boite('opaque',P.ligne,a,1.65,b,c,1.75,d,{ao:0});
B.boite('opaque',P.panneau,-36,1.5,-36,30,14,-14);
B.boite('vitre',P.vitre,-34,5.5,-14,28,10,-13.4,{ao:0});
B.boite('emis',P.lumiere,-36,11.6,-13.9,30,12.2,-13.3);
for(let x=-34;x<=28;x+=7.75)B.boite('metal',P.acierC,x-0.3,1.5,-13.9,x+0.3,14,-13.2,{ao:0});
B.boite('opaque',P.toit,-35.5,14,-35.5,29.5,14.4,-14.5,{ao:0});
B.boite('opaque',P.accent,-35.5,14.4,-18.5,29.5,14.7,-15,{ao:0});
B.boite('opaque',P.panneau,-35,14.4,-35,-6,22,-17);
B.boite('vitre',P.vitre,-34,16.4,-17,-7,20.2,-16.4,{ao:0});
B.boite('vitre',P.vitre,-6,16.4,-34,-5.4,20.2,-18,{ao:0});
for(let x=-34;x<=-7;x+=4.5)B.boite('metal',P.acierC,x-0.25,14.4,-17.1,x+0.25,22,-16.3,{ao:0});
B.boite('emis',P.lumiere,-35,20.8,-16.9,-6,21.3,-16.3);
B.boite('opaque',P.toit,-34.6,22,-34.6,-6.4,22.4,-17.4,{ao:0});
for(const[a,b,c,d]of[[-35.2,-35.2,-5.8,-34.2],[-35.2,-18,-5.8,-16.8],[-35.2,-35.2,-34.2,-16.8],[-6.8,-35.2,-5.8,-16.8]])
B.boite('opaque',P.acier,a,22,b,c,23.2,d,{ao:0});
B.boite('opaque',P.accent,-34.2,22.4,-20.6,-6.8,22.7,-18,{ao:0});
B.decal(-20.5,22.45,-27.2,12,12,R_EMBLEME);
for(const x of[-2,8,18]){B.boite('metal','#b9c0c4',x,14.4,-32,x+6,17.4,-26);B.cyl('metal','#3c4248',x+3,17.4,-29,1.6,0.3,10,{ao:0});}
B.boite('opaque',P.panneau2,-36,1.5,-4,2,11,33);
B.boite('vitre',P.vitre,2,5,-2,2.6,8.5,31,{ao:0});
B.boite('vitre',P.vitre,-34,5,33,0,8.5,33.6,{ao:0});
B.boite('emis',P.lumiere,2,9.4,-4,2.7,10,33);
B.boite('opaque',P.toit,-35.5,11,-3.5,1.5,11.4,32.5,{ao:0});
B.boite('opaque',P.accent,-2.5,11.4,-3.5,1.5,11.7,32.5,{ao:0});
B.boite('metal','#b9c0c4',-26,11.4,8,-16,14,16);
B.boite('vitre',P.vitre,-22,1.5,-14,-6,9.5,-4,{ao:0});
for(const x of[-22,-14,-6])B.boite('metal',P.acier,x-0.4,1.5,-14,x+0.4,10,-4,{ao:0});
B.boite('metal',P.acier,-22.4,9.5,-14,-5.6,10.2,-4,{ao:0});
for(const z of[12,20,28])B.boite('opaque','#9aa2a8',11,1.65,z,18,3.4,z+1);
B.cyl('metal','#c8cdd0',30,1.5,10,0.45,30,8);
B.cyl('opaque',P.acierF,30,1.5,10,1.6,1,8);
lampadaire(B,34,30,8,P.lumiere,P.acier);
m.corps=[-36,-36,30,33,14.5];
m.points=[[-20,22.5,-26],[10,14.5,-20],[-18,11.5,14]];
m.anims.push({type:'drapeau',x:30.4,y:31,z:10,long:13,haut:8.5});
}
function caserneKarsk(m,P){
const B=m.statique;
dalle(B,P,38,1.4);
B.boite('opaque',P.asphalte,12,1.4,-6,37,1.55,37,{ao:0});
const hutte=(x0,x1,z,r)=>{
const cx=(x0+x1)/2,L=x1-x0;
B.boite('opaque',P.beton2,x0-0.8,1.4,z-r-0.8,x1+0.8,2.2,z+r+0.8,{ao:0});
B.piece('opaque',gVoute(28),P.tole,cx,2.2,z,2*r,2*r,L,0,Math.PI/2,0,{rayures:P.tole2,ao:0.2});
for(const dx of[-L*0.25,L*0.25])B.piece('opaque',gVoute(28),P.accent,cx+dx,2.2,z,2*r+0.5,2*r+0.5,3.2,0,Math.PI/2,0,{ao:0.15});
B.piece('opaque',gDemiDisque(28),P.beton2,x1,2.2,z,2*r,2*r,1,0,Math.PI/2,0,{ao:0.1});
B.piece('opaque',gDemiDisque(28),P.beton2,x0,2.2,z,2*r,2*r,1,0,-Math.PI/2,0,{ao:0.1});
B.boite('opaque',P.accentF,x1,2.2,z-2.6,x1+0.5,8.5,z+2.6,{ao:0});
B.boite('emis',P.lumiere,x1+0.3,9.2,z-0.7,x1+0.9,9.8,z+0.7);
for(let x=x0+6;x<x1-3;x+=8)B.boite('vitre',P.vitre,x,4,z+r*0.84,x+2.4,6,z+r*0.96,{ao:0});
};
hutte(-35,16,-22,12.5);
hutte(-35,8,15,10.5);
for(const[x,z]of[[24,-34],[33,-34],[24,-25],[33,-25]])B.poutre('opaque',P.bois,x,1.4,z,x+(x<28?1.2:-1.2),19,z+(z<-30?1.2:-1.2),0.9);
B.boite('opaque',P.bois,23.5,19,-34,33.5,20,-24.6,{ao:0});
sacs(B,24,-25,33,-25,1,20);sacs(B,33,-34,33,-25,1,20);
for(const[x,z]of[[24.5,-33.5],[32.5,-33.5],[24.5,-25.1],[32.5,-25.1]])B.boite('opaque',P.bois,x-0.3,20,z-0.3,x+0.3,24.5,z+0.3,{ao:0});
toleOndulee(B,'metal',P.olive,P.oliveF,22.5,-35,34.5,-23.6,24.5);
B.boite('emis',P.lumiere,27.5,23.5,-25,29.5,24,-24.4);
B.decal(24,1.6,6,15,15,R_EMBLEME);
B.cyl('metal','#bdb8a8',26,1.4,26,0.45,30,8);
B.cyl('opaque',P.beton2,26,1.4,26,2,1,8);
sacs(B,18,34,36,34,2,1.4);
sacs(B,-36,35,4,35,2,1.4);
for(let i=0;i<4;i++)caisse(B,13+(i%2)*4,1.55+Math.floor(i/2)*2.6,20+(i%2),3,i%2?P.olive:'#5a5938',i*0.2);
for(let i=0;i<4;i++)fut(B,14+i*3,1.55,30,i%2?P.rouille:P.olive);
lampadaire(B,10,-6,8,P.lumiere,P.oliveF);
m.corps=[-35,-35,16,26,15];
m.points=[[-10,15,-22],[-14,13,15],[28,24,-29]];
m.anims.push({type:'drapeau',x:26.4,y:31,z:26,long:13,haut:8.5});
}
function usineHalden(m,P){
const B=m.statique;
dalle(B,P,58,1.5);
B.boite('opaque',P.asphalte,-56,1.5,25,56,1.65,56,{ao:0});
B.boite('opaque',P.asphalte,29,1.5,-12,56,1.65,25,{ao:0});
for(let z=-10;z<54;z+=8)B.boite('opaque',P.ligne,42.6,1.65,z,43.4,1.75,z+4,{ao:0});
B.boite('opaque',P.panneau2,-54,1.5,-52,28,26,24);
for(let y=6;y<25;y+=5){B.boite('metal','#aeb7bd',-54.4,y,24,28.4,y+0.4,24.4,{ao:0});B.boite('metal','#aeb7bd',-54.4,y,-52,-54,y+0.4,24,{ao:0});}
B.boite('emis',P.lumiere,-54.4,25,24.2,28.4,25.7,24.8);
B.boite('opaque','#15181b',-40,1.5,24.1,-4,22,24.4,{ao:0});
B.boite('metal',P.acier,-42,1.5,24,-40,23.5,25.2);B.boite('metal',P.acier,-4,1.5,24,-2,23.5,25.2);
B.boite('metal',P.acier,-42,22,24,-2,24,25.2);
B.boite('emis',P.lumiere,-42.2,2,25.2,-41.6,23.4,25.5);B.boite('emis',P.lumiere,-2.4,2,25.2,-1.8,23.4,25.5);
B.decal(-22,1.72,28.5,36,6,R_DANGER);
for(let k=0;k<5;k++){
const z0=-52+k*15.2,z1=z0+15.2,L=Math.hypot(15.2,7),a=Math.atan2(7,15.2);
B.piece('opaque',gBoite(),P.toit,-13,29.5,(z0+z1)/2,82.6,0.6,L,-a,0,0,{ao:0});
B.boite('vitre',P.vitre,-54,26,z1-0.5,28,33,z1,{ao:0});
for(const x of[-54.3,28.3])B.tri2('opaque',P.panneau2,[x,26,z0],[x,26,z1],[x,33,z1]);
if(k===2)B.piece('opaque',gBoite(),P.accent,-13,29.85,(z0+z1)/2,82.8,0.2,4,-a,0,0,{ao:0});
}
for(const x of[-47,-36]){
B.cyl('metal',P.acierC,x,26,-46,2.6,26,14);
B.cyl('opaque',P.accent,x,47,-46,2.75,2,14,{ao:0});
B.cyl('metal',P.acierF,x,52,-46,2.9,0.8,14,{ao:0});
m.cheminees.push([x,53,-46]);
}
B.boite('opaque',P.panneau,30,1.5,-52,56,17,-14);
for(const y of[5,11]){B.boite('vitre',P.vitre,31,y,-14,55,y+3.4,-13.4,{ao:0});B.boite('vitre',P.vitre,56,y,-51,56.6,y+3.4,-15,{ao:0});}
B.boite('opaque',P.toit,30.5,17,-51.5,55.5,17.4,-14.5,{ao:0});
B.boite('emis',P.lumiere,30,17.4,-14.6,56,17.9,-14);
B.decal(43,17.45,-33,19,19,R_EMBLEME);
for(const x of[32,54]){
for(const z of[-9,21,52])B.boite('metal',P.acier,x-1,1.5,z-1,x+1,22,z+1);
B.boite('metal',P.acierF,x-1.2,22,-10,x+1.2,23.6,53,{ao:0});
}
B.boite('metal','#59646d',37,1.65,26,49,6,44,{ao:0.25});
B.boite('metal','#4b555d',39,6,31,47,8.4,40);
for(let i=0;i<4;i++)B.boite('metal','#7f8b94',33.5,1.65+i*0.8,2+i*0.3,41,2.35+i*0.8,10-i*0.3,{ao:0});
for(const x of[-54,-14])lampadaire(B,x,30,9,P.lumiere,P.acier);
m.corps=[-54,-52,28,24,33];
m.points=[[-30,33,-20],[0,33,-40],[43,17.5,-30],[-10,33,10],[-45,33,-10]];
const pont=new Bati(0,'metal');
pont.boite('opaque',P.accent,-12,0,-1.2,12,2.2,1.2);
pont.boite('metal',P.acierF,-2,-1.6,-2,2,0.2,2);
pont.poutre('metal','#25292d',0,-1.6,0,0,-13,0,0.25);
pont.boite('metal','#d8a52c',-1.2,-15,-1.2,1.2,-13,1.2);
m.anims.push({type:'pont',x:43,y:23.6,z:18,amplitude:22,bati:pont});
const porte=new Bati(0,'metal');
porte.boite('metal','#a8b2b9',-18,-20.5,0,18,0,0.6,{ao:0.15,rayures:'#929da5',parTri:2});
porte.boite('opaque',P.accent,-18,-12,0.62,18,-10.5,0.75,{ao:0});
m.anims.push({type:'porte',x:-22,y:22,z:24.5,bati:porte});
}
function usineKarsk(m,P){
const B=m.statique;
dalle(B,P,58,1.4);
B.boite('opaque',P.beton2,-56,1.4,23,56,1.55,56,{ao:0});
B.boite('opaque',P.beton2,28,1.4,-18,56,1.55,23,{ao:0});
B.boite('opaque',P.beton,-54,1.4,-52,26,20,22);
for(let x=-54;x<=26;x+=10)B.boite('opaque',P.beton2,x-1.2,1.4,22,x+1.2,20,23.6,{ao:0.25});
B.piece('opaque',gVoute(30),P.tole,-14,20,-15,80,26,74,0,0,0,{rayures:P.tole2,ao:0.2});
for(const z of[-35,-12])B.piece('opaque',gVoute(30),P.accent,-14,20,z,80.6,26.6,4,0,0,0,{ao:0.1});
B.piece('opaque',gDemiDisque(30),P.beton2,-14,20,22,80,26,1,0,0,0,{ao:0.1});
B.piece('opaque',gDemiDisque(30),P.beton2,-14,20,-52,80,26,1,0,Math.PI,0,{ao:0.1});
for(let x=-48;x<20;x+=9)B.boite('vitre',P.vitre,x,13,22,x+5,17,22.8,{ao:0});
B.boite('opaque','#151512',-36,1.4,22.2,0,17,22.6,{ao:0});
B.boite('opaque',P.accent,-38,1.4,22,-36,19,24.4,{ao:0});B.boite('opaque',P.accent,0,1.4,22,2,19,24.4,{ao:0});
B.boite('opaque',P.accentF,-38,17,22,2,19.5,24.4,{ao:0});
B.boite('emis',P.lumiere,-19,20.2,23.4,-17,21,24.4);
B.decal(-18,1.62,27,36,6,R_DANGER);
sacs(B,-52,27,-40,27,2,1.55);sacs(B,4,27,16,27,2,1.55);
B.boite('opaque',P.beton2,30,1.4,-52,56,14,-22);
toleOndulee(B,'metal',P.olive,P.oliveF,29.5,-52.5,56.5,-21.5,14);
for(const x of[37,49]){
B.cyl('opaque','#8c5444',x,14,-44,3.4,44,14,{effile:0.78,ao:0.15});
for(const y of[40,50])B.cyl('opaque',y===50?'#dcd6c8':P.accent,x,y,-44,3.4*(1-0.22*(y-14)/44)+0.15,3,14,{ao:0,effile:0.98});
B.cyl('opaque','#2c2a26',x,57.7,-44,2.75,0.6,14,{ao:0});
m.cheminees.push([x,58.5,-44]);
}
B.decal(43,14.9,-30,12,12,R_EMBLEME);
for(const x of[31,54]){
for(const z of[-16,18,52])B.boite('metal',P.oliveF,x-1,1.55,z-1,x+1,21,z+1);
B.boite('metal','#3f3e2b',x-1.2,21,-17,x+1.2,22.6,53,{ao:0});
}
B.boite('metal','#5b5a3a',36,1.55,28,49,6.5,46,{ao:0.25});
B.cyl('metal','#4e4d33',42.5,6.5,37,5,2.6,12);
for(let i=0;i<9;i++)B.piece('metal',gCaillou(),i%2?P.rouille:'#5d5a48',-50+B.h()*14,2.2,36+B.h()*16,3+B.h()*3,1.6+B.h()*2,3+B.h()*3,0,B.h()*3,0);
for(let i=0;i<6;i++)fut(B,-30+(i%3)*3,1.55,34+Math.floor(i/3)*3,i%2?P.olive:P.rouille);
for(let i=0;i<4;i++)caisse(B,-14+i*4.2,1.55,40,3.2,P.olive,0);
for(const x of[-54,22])lampadaire(B,x,30,9,P.lumiere,P.oliveF);
m.corps=[-54,-52,26,22,33];
m.points=[[-30,31,-20],[0,31,-38],[43,15,-30],[-10,33,0],[-45,26,-10]];
const pont=new Bati(0,'metal');
pont.boite('opaque',P.accent,-12.5,0,-1.2,12.5,2.2,1.2,{rayures:'#e8e2d2',parTri:4});
pont.boite('metal',P.oliveF,-2,-1.6,-2,2,0.2,2);
pont.poutre('metal','#25292d',0,-1.6,0,0,-12,0,0.25);
pont.boite('metal','#d8a52c',-1.2,-14,-1.2,1.2,-12,1.2);
m.anims.push({type:'pont',x:42.5,y:22.6,z:18,amplitude:24,bati:pont});
const porte=new Bati(0,'metal');
porte.boite('metal',P.olive,-18,-15.6,0,18,0,0.6,{ao:0.15,rayures:P.oliveF,parTri:2});
m.anims.push({type:'porte',x:-18,y:17,z:22.7,bati:porte});
}
function relaisHalden(m,P){
const B=m.statique;
dalle(B,P,38,1.5,'#aaa69b');
B.decal(6,1.55,-6,34,34,R_ANNEAU);
for(let i=-36;i<=36;i+=6){
for(const[x,z]of[[i,-36],[i,36],[-36,i],[36,i]])if(!(z===36&&i>8&&i<22))B.boite('metal',P.acierC,x-0.25,1.5,z-0.25,x+0.25,6,z+0.25,{ao:0});
}
for(const y of[3,5.8]){
B.boite('metal',P.acierC,-36,y,-36.15,36,y+0.2,-35.85,{ao:0});B.boite('metal',P.acierC,-36.15,y,-36,-35.85,y+0.2,36,{ao:0});
B.boite('metal',P.acierC,35.85,y,-36,36.15,y+0.2,36,{ao:0});B.boite('metal',P.acierC,-36,y,35.85,8,y+0.2,36.15,{ao:0});
B.boite('metal',P.acierC,22,y,35.85,36,y+0.2,36.15,{ao:0});
}
for(const[x,z]of[[-5,-17],[17,-17],[-5,5],[17,5]])B.boite('opaque','#c9c6bd',x-2,1.5,z-2,x+2,3,z+2);
treillis(B,'metal',['#aab4bc','#aab4bc','#aab4bc',P.accent],6,-6,2.5,88,22,4,8,0.6);
B.boiteC('metal',P.acierF,6,46,-6,15,0.6,15);
B.boiteC('metal',P.acierF,6,72,-6,10,0.6,10);
B.cyl('metal',P.acierC,6,88,-6,0.4,7,6);
B.boiteC('feux','#ff3626',6,95.6,-6,1.8,1.8,1.8);
for(const[dx,dz]of[[-7,-7],[7,7],[-7,7],[7,-7]])B.boiteC('feux','#ff3626',6+dx,46.8,-6+dz,1,1,1);
for(const a of[0,2.1,4.2])B.boiteC('metal','#e9ecee',6+Math.cos(a)*3.2,78,-6-Math.sin(a)*3.2,0.8,7,2.4,a);
B.boite('opaque',P.panneau,-33,1.5,8,-9,11,32);
B.boite('emis',P.lumiere,-33,8.8,32,-9,9.4,32.6);B.boite('emis',P.lumiere,-9,8.8,8,-8.4,9.4,32);
B.boite('metal',P.acier,-24,1.5,32,-19,7.6,32.5);
B.boite('opaque',P.toit,-32.5,11,8.5,-9.5,11.4,31.5,{ao:0});
B.decal(-21,11.45,20,15,15,R_EMBLEME);
B.boite('metal','#b9c0c4',-31,11.4,10,-26,14,15);
B.poutre('metal',P.acierF,-9,7,14,2,7,4,1.2);
B.boite('opaque',P.panneau2,-33,1.5,-33,-13,9,-23);
B.boite('opaque',P.toit,-33.3,9,-33.3,-12.7,9.5,-22.7,{ao:0});
B.boite('opaque',P.accent,-33.3,9.5,-25.4,-12.7,9.8,-23.6,{ao:0});
for(let x=-31;x<-14;x+=2.2)B.boite('metal',P.acierC,x,3,-22.9,x+1.2,8,-22.6,{ao:0});
B.cyl('metal',P.acierF,-16,9.5,-30,0.8,4,8);B.cyl('metal','#2a2f33',-16,13.5,-30,1,0.4,8,{ao:0});
for(let i=0;i<4;i++){
const x=-32+i*5;
B.boite('metal','#d7dcdf',x,1.5,-16,x+4,6.5,-11);
B.boite('emis',i%2?'#7dff9a':P.lumiere,x+0.6,5.2,-11,x+1.6,5.8,-10.7);
}
B.boite('metal',P.acierF,-13,2.6,-28.5,-5,3.2,-27,{ao:0});
B.boite('metal',P.acierF,-6.5,2.6,-28.5,-5,3.2,-15,{ao:0});
for(let r=0;r<3;r++){
B.piece('vitre',gBoite(),'#1d3450',20,4,14+r*7.5,26,0.35,5.4,0.35,0,0,{ao:0});
B.boite('metal',P.acier,8,1.5,13.8+r*7.5,9,3.8,14.8+r*7.5);B.boite('metal',P.acier,31,1.5,13.8+r*7.5,32,3.8,14.8+r*7.5);
}
m.corps=[-14,-24,26,12,30];
m.points=[[6,46,-6],[-21,11.5,20],[6,72,-6]];
const tete=new Bati(0,'metal2');tete.cyl('metal',P.acierF,0,0,0,1,2,8);
for(const a of[0,Math.PI*2/3,Math.PI*4/3]){tete.boiteC('metal','#eef0f1',Math.cos(a)*3,2.5,Math.sin(a)*3,1,5,3,-a+Math.PI/2);}
tete.boiteC('emis',P.lumiere,0,2.4,0,1.6,0.6,1.6);
m.anims.push({type:'rotation',vitesse:0.5,x:6,y:84,z:-6,bati:tete});
const pa=new Bati(0,'metal2');pa.poutre('metal',P.acierF,0,0,0,7,0,0,0.6);parabole(pa,8.5,0,0,4.6,0.25,0,'#eef0ef');
m.anims.push({type:'balayage',vitesse:0.3,amplitude:0.7,base:0,x:6,y:60,z:-6,bati:pa});
const pb=new Bati(0,'metal2');pb.poutre('metal',P.acierF,0,0,0,8,0,0,0.6);parabole(pb,10,0,0,5.6,0.35,0,'#eef0ef');
m.anims.push({type:'rotation',vitesse:0.16,x:6,y:40,z:-6,bati:pb});
}
function depotKarsk(m,P){
const B=m.statique;
dalle(B,P,38,1.4);
B.boite('opaque',P.beton2,-32,1.4,-32,18,1.6,-8,{ao:0});
for(const x of[-22,-6,10])B.boite('opaque',P.beton,x-2,1.6,-26,x+2,5,-14);
B.cylH('opaque',P.olive,-6,12,-20,8.5,42,'x',22);
for(const x of[-27,15])B.cylH('opaque',P.oliveF,x,12,-20,7.6,1.2,'x',22);
for(const x of[-16,4])B.cylH('opaque',P.accent,x,12,-20,8.7,1.6,'x',22);
B.boite('opaque',P.accent,-27,20.3,-21.5,15,20.7,-18.5,{ao:0});
B.boite('metal','#4a4a3a',-20,20.7,-24,6,21,-22,{ao:0});
for(let x=-20;x<=6;x+=2.6)B.boite('metal','#4a4a3a',x-0.15,21,-24,x+0.15,22.4,-23.7,{ao:0});
B.poutre('metal','#4a4a3a',8,1.6,-11,6,20.8,-22.5,0.4);B.poutre('metal','#4a4a3a',10,1.6,-11,8,20.8,-22.5,0.4);
B.cyl('metal','#4a4a3a',0,20.6,-20,1.6,1.4,10);
B.cyl('opaque',P.olive,24,1.4,-24,7.5,18,20);
B.cyl('opaque',P.accent,24,17,-24,7.65,2,20,{ao:0});
B.piece('opaque',gCone(20),P.oliveF,24,21.1,-24,15.2,2.4,15.2,0,0,0,{ao:0});
B.poutre('metal','#4a4a3a',15,6,-21,17,6,-22,1.4);
B.boite('metal','#5a5a44',18,1.4,-6,24,7,-2);
B.boite('emis','#ff3a2a',19,7,-4.6,20.4,7.6,-3.4);
B.poutre('metal','#3a3a30',10,3,-12,18,3,-4,0.9);
B.poutre('metal','#2b2b26',24,3,-4,30,1.6,2,0.6);
for(let i=0;i<14;i++){
const cx=-32+(i%5)*6.4,cz=8+Math.floor(i/5)*8,n=1+(i*7%3);
for(let k=0;k<n;k++)caisse(B,cx+(k%2)*0.6,1.4+k*3,cz,3.8,(i+k)%3===0?P.bois:(i+k)%3===1?P.olive:'#55553a',(B.h()-0.5)*0.3);
}
for(const[x,z]of[[-35,5],[1,5],[-35,33],[1,33],[-17,19]])B.cyl('metal',P.oliveF,x,1.4,z,0.4,x===-17?13:10,5);
B.nappe('filet',-37,4,3,35,13,10,(x,z)=>9.5+3.4*Math.exp(-((x+17)**2+(z-19)**2)/70)-0.6*Math.cos(x*0.7)+Math.sin(z*0.8)*0.4,FILET);
for(let i=0;i<12;i++)fut(B,10+(i%4)*3,1.4,10+Math.floor(i/4)*3,[P.olive,P.rouille,P.accent,'#4b4c3a'][i%4]);
B.decal(26,1.5,24,13,13,R_EMBLEME);
sacs(B,6,35,36,35,2,1.4);sacs(B,35,8,35,32,2,1.4);
camion(B,22,-10,0,P.olive,'#5f5c3e');
lampadaire(B,-34,-4,8,P.lumiere,P.oliveF);
m.corps=[-30,-32,32,-6,22];
m.points=[[-6,20,-20],[24,22,-24],[-17,12,19],[16,5,14]];
}
function camionCiterne(B,x,z,ry,cabine,cuve,bande){
const c=Math.cos(ry),s=Math.sin(ry),P=(dx,dz)=>[x+dx*c+dz*s,z-dx*s+dz*c];
let p=P(6,0);B.boiteC('opaque',cabine,p[0],4.1,p[1],4.2,4.6,4.8,ry);
p=P(7.1,0);B.boiteC('vitre','#2b3c4a',p[0],5.2,p[1],2.2,1.5,4.9,ry,{ao:0});
p=P(0,0);B.boiteC('opaque','#2a2c2e',p[0],2.2,p[1],17,1,3.6,ry,{ao:0});
p=P(-2.4,0);B.piece('opaque',gCyl(16,1),cuve,p[0],5.4,p[1],5.4,10.5,5.4,0,ry,Math.PI/2,{ao:0});
if(bande)B.piece('opaque',gCyl(16,1),bande,p[0],5.4,p[1],5.55,1.6,5.55,0,ry,Math.PI/2,{ao:0});
for(const dx of[-6,-3.6,6])for(const dz of[-2.3,2.3]){
p=P(dx,dz);B.piece('opaque',gCyl(10,1),'#1e1f20',p[0],1.9,p[1],2.6,1,2.6,Math.PI/2,ry,0,{ao:0});
}
}
function paletteBidons(B,x,y,z,P,couches){
B.boite('opaque',P.bois,x-3,y,z-2.4,x+3,y+0.8,z+2.4,{varia:0.15});
for(let k=0;k<couches;k++)for(let i=0;i<3;i++)for(let j=0;j<2;j++){
const bx=x-2+i*2,bz=z-1.1+j*2.2,by=y+0.8+k*2.6;
B.cyl('opaque','#4f9fd3',bx,by,bz,0.95,2.3,8,{varia:0.1,ao:0.15});
B.cyl('opaque','#eef1f2',bx,by+2.3,bz,0.35,0.3,6,{ao:0});
}
}
function stationRegie(m,P0){
const B=m.statique,P=paletteRegie(P0),h0=1.4;
dalle(B,P,38,h0);
B.boite('opaque','#9ea19b',-35,h0,-35,4,3.2,-9,{ao:0.1});
B.boite('opaque',P.panneau,-34.6,3.2,-34.6,3.6,13,-9.4);
B.boite('opaque',P.accent,-34.9,10.6,-34.9,3.9,11.8,-9.1,{ao:0});
B.boite('opaque',P.toit,-34.2,13,-34.2,3.2,13.4,-9.8,{ao:0});
for(const[a,b,c,d]of[[-34.6,-34.6,3.6,-33.8],[-34.6,-10.2,3.6,-9.4],[-34.6,-34.6,-33.8,-9.4],[2.8,-34.6,3.6,-9.4]])
B.boite('opaque',P.panneau2,a,13,b,c,14.2,d,{ao:0});
for(let x=-32;x<0;x+=6)if(x<-16||x>-6)B.boite('vitre',P.vitre,x,5.6,-9.4,x+3.6,8.8,-8.9,{ao:0});
for(let z=-32;z<-11;z+=6)B.boite('vitre',P.vitre,3.6,5.6,z,4.1,8.8,z+3.6,{ao:0});
B.boite('metal','#9aa4aa',-15,h0,-9.4,-7,8.4,-8.8,{ao:0.1,rayures:'#8b959b',parTri:2});
B.boite('opaque',P.accent,-15.6,8.4,-9.4,-6.4,9.2,-8.6,{ao:0});
B.boite('emis',P.lumiere,-14,9.2,-8.9,-8,9.6,-8.3);
for(const z of[-32,-20])B.boite('metal','#c3c9cd',-14,13.4,z,-6,15.4,z+8);
B.decal(-25,13.45,-22,14,14,R_EMBLEME);
B.cyl('opaque','#d5d6d0',22,h0,-20,3.4,25,16,{plat:true});
B.cyl('opaque',P.panneau,22,26.4,-20,4,6,20,{effile:2.5,plat:true,ao:0.1});
B.cyl('opaque',P.panneau,22,32.4,-20,10,8,20,{ao:0.05});
B.cyl('opaque',P.accent,22,35.4,-20,10.15,1.8,20,{ao:0});
B.cyl('metal',P.acierF,22,32.2,-20,11.2,0.4,20,{ao:0});
B.piece('opaque',gCone(20),P.panneau2,22,41.6,-20,21,2.4,21,0,0,0,{ao:0});
B.cyl('metal',P.acierC,22,42.8,-20,0.25,3,6);
B.boiteC('feux','#ff3626',22,46,-20,1.2,1.2,1.2);
for(const dx of[-0.8,0.8])B.boite('metal','#5c6469',22+dx-0.15,h0,-16.6,22+dx+0.15,32.2,-16.3,{ao:0});
for(let y=3;y<32;y+=1.8)B.boite('metal','#5c6469',21,y,-16.5,23,y+0.2,-16.3,{ao:0});
B.cylH('metal',P.conduite,15.6,4.2,-24,1.3,23,'x',12);
B.cyl('metal',P.conduite,26.2,h0,-24,1.3,26,12);
for(const x of[8,18])B.boite('opaque','#9ea19b',x-1,h0,-25.5,x+1,3,-22.5);
B.piece('metal',gTore(),'#d23a2a',9.5,6.4,-24,3,3,3,0,0,0,{ao:0});
B.cyl('metal','#3a3f43',9.5,4.8,-24,0.3,1.6,6);
for(let i=0;i<3;i++){
const x=-28+i*11;
B.boite('opaque','#a9aaa3',x-4.5,h0,2,x+4.5,2.6,10);
B.cylH('metal',P.accent,x+1.6,5,6,2.1,5.4,'x',14);
for(let k=0;k<4;k++)B.cylH('metal',P.accentF,x-0.2+k*1.2,5,6,2.25,0.3,'x',14);
B.boite('metal','#4d565c',x-0.6,2.6,4.4,x+4.6,3.2,7.6,{ao:0});
B.cyl('metal','#5a6a74',x-2.6,2.6,6,1.9,4,12);
B.cylH('metal',P.conduite,x-2.6,4.2,-2.6,0.9,13.2,'z',10);
B.cylH('metal',P.conduite,x-2.6,3.4,12,0.9,8,'z',10);
B.cyl('metal','#3a3f43',x-2.6,6.6,6,0.25,1.4,6);
B.piece('metal',gTore(),'#d23a2a',x-2.6,8.1,6,2.4,2.4,2.4,0,0,0,{ao:0});
}
B.cylH('metal',P.conduite,-8.5,3.4,16,1.7,57,'x',14);
for(let x=-34;x<=18;x+=8)B.boite('opaque','#9ea19b',x-1,h0,14.5,x+1,2.2,17.5);
B.cylH('metal',P.conduite,20,3.4,19.5,1.7,7,'z',14);
for(const[a,b,c,d]of[[12,22,35,23.6],[12,34,35,35.6],[12,23.6,13.6,34],[33.4,23.6,35,34]])
B.boite('opaque','#c9c6bc',a,h0,b,c,3.8,d,{ao:0.2});
B.boite('vitre',P.eau,13.6,h0,23.6,33.4,3.1,34,{ao:0});
for(let x=14;x<34;x+=2.4)B.boite('metal',P.acierC,x,3.8,22.6,x+0.25,5.2,22.9,{ao:0});
B.boite('metal',P.acierC,12,5.2,22.6,35,5.45,22.9,{ao:0});
for(let i=0;i<3;i++){
const x=-2+i*4.4;
B.boite('metal','#d7dcdf',x,h0,-4,x+3.6,7,-1.2);
B.boite('emis',i%2?'#7dff9a':P.lumiere,x+0.6,5.6,-1.2,x+1.6,6.2,-0.9);
}
B.boite('metal','#6f7a80',4,h0,4,10,8,10);
for(const x of[5,7,9])B.cyl('metal','#c4b49a',x,8,7,0.45,2.4,6);
vehicule(B,-20,28,0,'#eef1f2');
B.boite('opaque',P.accent,-24.5,3.95,25.9,-15.5,4.3,30.1,{ao:0});
lampadaire(B,-34,20,8,P.lumiere,P.acier);lampadaire(B,6,31,8,P.lumiere,P.acier);
m.corps=[-35,-35,4,-9,14];
m.points=[[-16,14,-22],[22,40,-20],[-17,6,6],[0,7,-2]];
for(const z of[-28,-16]){
const v=new Bati(0,'metal2');
v.cyl('metal','#3a4046',0,0,0,0.6,0.6,8);
for(let k=0;k<4;k++)v.boiteC('metal','#9aa4aa',0,0.4,0,6.4,0.2,1.2,k*Math.PI/4);
m.anims.push({type:'rotation',vitesse:5,x:-10,y:15.4,z,bati:v});
}
}
const GRIS_NEUTRE={accent:'#8f979c',accentF:'#4f565b'};
function extracteurPompage(m,P0){
const P=Object.assign({},paletteRegie(P0),P0.style==='neutre'?GRIS_NEUTRE:null);
const B=m.statique,h0=1.2,acier='#59636a',jaune='#c9a23a';
dalle(B,P,36,h0);
B.boite('opaque','#9c9a92',-31,h0,-6,12,2.2,6,{ao:0.2});
B.cyl('metal','#4a5258',-26,2.2,0,1.6,3,10);
B.cyl('metal','#6b767d',-26,5.2,0,0.7,2.2,8);
for(const dz of[-2.2,2.2])B.piece('metal',gTore(),'#c8382a',-26,4.2,dz,2,2,2,Math.PI/2,0,0,{ao:0});
for(const dz of[-3.6,3.6]){
B.poutre('metal',acier,-14,2.2,dz,-8.4,18.4,dz*0.35,1.1);
B.poutre('metal',acier,-2,2.2,dz,-7.6,18.4,dz*0.35,1.1);
B.poutre('metal',acier,-12.5,7,dz*0.9,-3.5,7,dz*0.9,0.6);
}
B.boite('metal','#3d454b',-9.4,18.2,-1.8,-6.6,19,1.8,{ao:0});
B.boite('metal','#4e585f',3,2.2,-2.6,11,7.4,2.6);
B.boite('opaque',P.accent,2.8,7.4,-2.8,11.2,8.2,2.8,{ao:0});
for(const dz of[-3.4,3.4]){
B.boiteC('metal','#2f3539',7,7.2,dz,1.4,9,0.8);
B.piece('metal',gCyl(14,1),'#3a4146',7,3.6,dz,6.4,0.9,6.4,Math.PI/2,0,0);
}
B.boite('metal','#7a858c',13,2.2,-2,18,5.8,2);
B.cylH('metal','#2f3539',15.5,4,2.6,0.5,1.8,'z',8);
B.cyl('opaque','#cfd1cc',22,h0,-18,9,13,20,{ao:0.15});
B.cyl('opaque',P.accent,22,h0+9.5,-18,9.15,1.6,20,{ao:0});
B.piece('opaque',gCone(20),'#b9bcb7',22,h0+14.2,-18,18.4,2.4,18.4,0,0,0,{ao:0});
B.cyl('metal',acier,22,h0+13,-18,9.4,0.4,20,{ao:0});
for(const dx of[-0.8,0.8])B.boite('metal','#5c6469',22+dx-0.15,h0,-8.95,22+dx+0.15,h0+13.4,-8.7,{ao:0});
for(let y=h0+1.2;y<h0+13;y+=1.6)B.boite('metal','#5c6469',21,y,-8.9,23,y+0.2,-8.7,{ao:0});
B.cyl('opaque','#d8d9d4',24,h0,15,6.2,9,18,{ao:0.15});
B.cyl('opaque',P.accent,24,h0+6.2,15,6.35,1.2,18,{ao:0});
B.piece('opaque',gCone(18),'#b9bcb7',24,h0+9.9,15,12.6,1.8,12.6,0,0,0,{ao:0});
B.cylH('metal',jaune,-26,3.2,6.5,0.7,5,'z',10);
B.cylH('metal',jaune,-3.5,3.2,9,0.8,45,'x',10);
B.cylH('metal',jaune,19,3.2,-0.5,0.8,19,'z',10);
B.cylH('metal',jaune,19,3.2,12,0.8,6,'z',10);
for(const x of[-20,-8,4,16])B.boite('opaque','#8f8d86',x-0.6,h0,8.2,x+0.6,2.6,9.8,{ao:0});
B.cyl('metal','#4a5258',19,h0,-9.5,1.1,3.4,10);
B.piece('metal',gTore(),'#c8382a',19,5.2,9,2,2,2,0,0,0,{ao:0});
B.boite('metal','#d6dadc',-4,h0,18,2,h0+6.5,22);
B.boite('opaque',P.accent,-4.2,h0+6.5,17.8,2.2,h0+7.1,22.2,{ao:0});
B.boite('emis','#7dff9a',-2.6,h0+4.4,22,-1.4,h0+5.2,22.3);
lampadaire(B,-30,24,8,P.lumiere,P.acier);
const bal=new Bati(0,'metal');
bal.boite('metal','#4a5359',-17,-0.9,-1,15,0.9,1);
bal.boite('metal',P.accent,-6,0.9,-1.05,6,1.4,1.05,{ao:0});
bal.boite('metal','#3d464c',-19.6,-4.6,-1.3,-16.4,2.2,1.3);
bal.boite('metal','#3d464c',-20.8,-3.6,-1.1,-19.4,1.2,1.1);
bal.boite('metal','#2a3035',-18.4,-13,-0.25,-17.9,-4.6,0.25);
bal.boite('metal','#2f3539',13.6,-10.6,-0.6,14.6,-0.9,0.6);
m.anims.push({type:'balancier',vitesse:1.3,amplitude:0.2,x:-8,y:19.6,z:0,bati:bal});
m.corps=[-31,-27,31,24,16];
m.points=[[22,15,-18],[-8,19,0],[7,8,0]];
}
const PAVES_VILLE=['#cdbb9c','#c3b192','#d6c6a8','#bba98b'];
function parcellePavee(B,d,h0,teintes,talus){
const D=d+3.2;
B.piece('opaque',gPyr(d/D),talus||'#9c9284',0,(h0-0.25-0.6)/2,0,2*D,h0-0.25+0.6,2*D,0,0,0,{ao:0.5});
B.boite('opaque','#857b6c',-d,h0-0.6,-d,d,h0-0.25,d,{ao:0});
const n=10,l=2*d/n;
for(let i=0;i<n;i++)for(let j=0;j<n;j++)
B.boite('opaque',teintes[Math.floor(B.h()*teintes.length)],-d+i*l+0.25,h0-0.3,-d+j*l+0.25,-d+(i+1)*l-0.25,h0,-d+(j+1)*l-0.25,{ao:0});
}
function immeubleVille(m,P0){
const B=m.statique,h0=1.2,neutre=P0.style==='neutre';
const accent=neutre?GRIS_NEUTRE.accent:P0.accent;
const mur='#e0c49a',mur2='#d4b68a',pierre='#b39674',clair='#f0e5ce',volet='#5b7d5c',vitre='#2f3e45',fer='#2f3336';
parcellePavee(B,58,h0,PAVES_VILLE);
const x0=-36,x1=36,z0=-32,z1=24,H=11,toit=h0+3*H;
B.boite('opaque',mur,x0,h0,z0,x1,toit,z1,{ao:0.15});
B.boite('opaque',mur2,x0+0.05,h0+H,z0-0.05,x1-0.05,h0+H+0.3,z1+0.05,{ao:0});
B.boite('opaque',pierre,x0-0.4,h0,z0-0.4,x1+0.4,h0+2.6,z1+0.4,{ao:0.3});
for(const y of[h0+H,h0+2*H])B.boite('opaque',clair,x0-0.6,y-0.4,z0-0.6,x1+0.6,y+0.5,z1+0.6,{ao:0});
B.boite('opaque',clair,x0-1,toit,z0-1,x1+1,toit+1,z1+1,{ao:0});
for(const[a,b,c,d]of[[x0-0.6,z0-0.6,x1+0.6,z0+0.6],[x0-0.6,z1-0.6,x1+0.6,z1+0.6],[x0-0.6,z0,x0+0.6,z1],[x1-0.6,z0,x1+0.6,z1]]){
B.boite('opaque',mur,a,toit+1,b,c,toit+3,d,{ao:0});
B.boite('opaque',accent,a-0.05,toit+3,b-0.05,c+0.05,toit+3.5,d+0.05,{ao:0});
}
B.boite('opaque','#b9ad9b',x0+0.6,toit+0.6,z0+0.6,x1-0.6,toit+1.05,z1-0.6,{ao:0});
const fenetreZ=(x,y,z,s)=>{
B.boite('vitre',vitre,x-2.1,y,z,x+2.1,y+6,z+s*0.25);
B.boite('opaque',clair,x-2.8,y-0.6,z,x+2.8,y,z+s*0.9,{ao:0});
for(const k of[-1,1])B.boite('opaque',volet,x+k*2.3,y-0.1,z,x+k*4.4,y+6.1,z+s*0.45,{ao:0});
};
const fenetreX=(x,y,z,s)=>{
B.boite('vitre',vitre,x,y,z-2.1,x+s*0.25,y+6,z+2.1);
B.boite('opaque',clair,x,y-0.6,z-2.8,x+s*0.9,y,z+2.8,{ao:0});
for(const k of[-1,1])B.boite('opaque',volet,x,y-0.1,z+k*2.3,x+s*0.45,y+6.1,z+k*4.4,{ao:0});
};
for(let f=0;f<3;f++){
const y=h0+f*H+3;
for(const x of[-26,-13,13,26]){fenetreZ(x,y,z1,1);fenetreZ(x,y,z0,-1);}
if(f>0)fenetreZ(0,y,z0,-1);
if(f>0)fenetreZ(0,y,z1,1);
for(const z of[-21,-4,13]){fenetreX(x1,y,z,1);fenetreX(x0,y,z,-1);}
if(f>0)for(const x of[-19.5,19.5]){
const yb=h0+f*H+0.4;
B.boite('opaque',clair,x-5,yb,z1,x+5,yb+0.8,z1+3.6,{ao:0});
B.boite('metal',fer,x-5,yb+3.6,z1+3.3,x+5,yb+4,z1+3.6,{ao:0});
for(let k=0;k<=8;k++)B.boite('metal',fer,x-5+k*1.25-0.12,yb+0.8,z1+3.3,x-5+k*1.25+0.12,yb+3.6,z1+3.6,{ao:0});
for(const s of[-1,1])B.boite('metal',fer,x+s*5-0.15,yb+0.8,z1,x+s*5+0.15,yb+4,z1+3.6,{ao:0});
}
}
B.boite('opaque',clair,-4,h0,z1,4,h0+8.6,z1+0.5,{ao:0});
B.boite('opaque','#5b3b26',-3,h0,z1+0.3,3,h0+7.6,z1+0.7,{ao:0});
B.cylH('opaque','#5b3b26',0,h0+7.6,z1+0.5,3,0.4,'z',12);
B.boite('opaque',accent,-6,h0+9.6,z1,6,h0+10.2,z1+4.2,{ao:0});
for(const s of[-1,1])B.boite('metal',fer,s*5.6-0.15,h0+8.6,z1+3.8,s*5.6+0.15,h0+9.6,z1+4.1,{ao:0});
B.boite('opaque',mur2,16,toit+1,-28,30,toit+8,-15,{ao:0.15});
B.boite('opaque',clair,15.5,toit+8,-28.5,30.5,toit+8.8,-14.5,{ao:0});
B.boite('opaque','#5b3b26',21,toit+1,-14.9,25,toit+6.4,-14.6,{ao:0});
B.cyl('metal','#9aa3a6',-25,toit+1,-21,4.2,5.5,14);
B.cyl('metal','#7e878a',-25,toit+6.5,-21,4.4,0.5,14,{ao:0});
for(const[x,z]of[[-30,4],[-12,4],[-30,18],[-12,18]])B.boite('opaque','#8a6a44',x-0.5,toit+1,z-0.5,x+0.5,toit+7,z+0.5,{ao:0});
for(let k=0;k<7;k++)B.boite('opaque','#8a6a44',-31,toit+7,3+k*2.5,-11,toit+7.5,3.6+k*2.5,{ao:0});
for(const x of[-6,4]){B.boite('opaque','#a8603c',x,toit+1,18,x+6,toit+2.6,21,{ao:0});B.boiteC('opaque','#5f7d45',x+3,toit+3.4,19.5,5.4,1.8,2.6,0,{ao:0});}
if(!neutre){
B.cyl('metal','#c9ccce',27,toit+1,18,0.7,36,6);
B.boite('opaque',accent,27.7,toit+23,17.2,49.7,toit+36.5,18.8,{ao:0});
B.boite('opaque',clair,27.7,toit+28.8,17.1,49.7,toit+30.4,18.9,{ao:0});
}
B.cyl('opaque',clair,0,h0,42,6.5,1.6,18);
B.cyl('opaque','#3f7f95',0,h0+1.2,42,5.6,0.5,18,{ao:0});
B.cyl('opaque',clair,0,h0,42,1,4.4,8);
for(const[x,z]of[[-48,40],[48,40],[-48,-46],[48,-46],[-44,52],[44,52]]){
B.cyl('opaque','#6b5235',x,h0,z,0.7,2.5,6);
B.piece('opaque',gCone(10),'#3f5e34',x,h0+9.5,z,6,14,6,0,0,0,{ao:0.25,varia:0.15});
}
B.boite('opaque','#8a6a44',14,h0+1.6,44,24,h0+2.2,47,{ao:0});
for(const x of[15,23])B.boite('metal',fer,x-0.3,h0,44.5,x+0.3,h0+1.6,46.5,{ao:0});
lampadaire(B,-20,46,9,P0.lumiere,'#3a3f43',h0);
m.corps=[x0,z0,x1,z1,toit+3];
m.points=[[0,toit,-4],[-20,h0+2*H,z1],[20,h0+H,z1],[-25,toit+6,-21]];
}
function immeubleRuine(m,P0){
const B=m.statique,h0=1.2,mur='#c9b18d',brule='#3b3632',gris=['#8f877c','#a39887','#6f6860','#b9a988'];
parcellePavee(B,58,h0,['#b6a78d','#a99a80','#bfb196','#9d8f77'],'#857d72');
const x0=-36,x1=36,z0=-32,z1=24;
const pan=(xa,za,xb,zb,n,hmin,hmax)=>{
for(let i=0;i<n;i++){
const a=i/n,b=(i+1)/n,h=hmin+B.h()*(hmax-hmin);
const xs=xa+(xb-xa)*a,zs=za+(zb-za)*a,xe=xa+(xb-xa)*b,ze=za+(zb-za)*b;
const ex=xa===xb?0.8:0,ez=za===zb?0.8:0;
B.boite('opaque',mur,Math.min(xs,xe)-ex,h0,Math.min(zs,ze)-ez,Math.max(xs,xe)+ex,h0+h,Math.max(zs,ze)+ez,{ao:0.25});
B.boite('opaque',brule,Math.min(xs,xe)-ex-0.05,h0+h-0.8,Math.min(zs,ze)-ez-0.05,Math.max(xs,xe)+ex+0.05,h0+h,Math.max(zs,ze)+ez+0.05,{ao:0});
}
};
pan(x0,z1,x1,z1,6,2,12);pan(x0,z0,x1,z0,6,3,16);pan(x0,z0,x0,z1,5,2,14);pan(x1,z0,x1,z1,5,2,10);
B.boite('opaque',mur,x0-0.8,h0,z0-0.8,x0+9,h0+24,z0+0.8,{ao:0.2});
B.boite('opaque',mur,x0-0.8,h0,z0-0.8,x0+0.8,h0+21,z0+10,{ao:0.2});
B.boite('opaque',brule,x0+2.6,h0+15,z0+0.85,x0+6.6,h0+20,z0+0.95,{ao:0});
B.boite('opaque',mur,x1-7,h0,z1-0.8,x1+0.8,h0+17,z1+0.8,{ao:0.2});
B.boite('opaque',brule,x1-5.5,h0+6,z1+0.85,x1-2.5,h0+11,z1+0.95,{ao:0});
B.piece('opaque',gBoite(),'#b7aa96',-12,h0+5,-10,30,0.9,20,0.32,0.2,0.12,{ao:0.3});
B.piece('opaque',gBoite(),'#a99c88',14,h0+3.5,6,24,0.9,18,-0.28,-0.35,0.1,{ao:0.3});
for(let i=0;i<46;i++){
const x=x0+2+B.h()*(x1-x0-4),z=z0+2+B.h()*(z1-z0+8),s=1.5+B.h()*4;
B.piece('opaque',gBoite(),gris[Math.floor(B.h()*gris.length)],x,h0+s*0.3,z,s,s*0.6,s*(0.6+B.h()*0.6),B.h()*0.6,B.h()*3.14,B.h()*0.6,{ao:0.3,varia:0.2});
}
for(const[x,z,r]of[[-6,-6,14],[12,10,10],[-24,14,8]])B.cyl('opaque',brule,x,h0+0.02,z,r,0.06,14,{ao:0});
m.corps=[x0,z0,x1,z1,14];
m.points=[[-4,8,-4],[14,6,8],[-30,20,-28]];
}
function entrepotRegie(m,P0){
const B=m.statique,P=paletteRegie(P0),h0=1.4;
dalle(B,P,38,h0);
const x0=-35,x1=5,z0=-35,z1=5,hm=9,fl=10,cx=(x0+x1)/2;
B.boite('opaque',P.beton2,x0,h0,z0,x1,3,z1,{ao:0.1});
B.boite('opaque',P.panneau,x0+0.2,3,z0+0.2,x1-0.2,hm,z1-0.2);
B.boite('opaque',P.accent,x0,hm-1.4,z0,x1,hm-0.4,z1,{ao:0});
B.piece('opaque',gVoute(18),P.tole,cx,hm,(z0+z1)/2,x1-x0,2*fl,z1-z0,0,0,0,{rayures:P.tole2,parTri:2,ao:0});
B.piece('opaque',gDemiDisque(18),P.panneau2,cx,hm,z1-0.15,x1-x0,2*fl,1,0,0,0,{ao:0});
B.piece('opaque',gDemiDisque(18),P.panneau2,cx,hm,z0+0.15,x1-x0,2*fl,1,0,Math.PI,0,{ao:0});
B.boite('vitre','#8fb3c9',x0+2,hm+fl-0.4,-26,x1-2,hm+fl+0.5,-14,{ao:0});
B.boite('metal','#a8b2b9',-25,h0,z1-0.2,-5,8.2,z1+0.4,{ao:0.15,rayures:'#929da5',parTri:2});
B.boite('opaque',P.accent,-26,8.2,z1-0.2,-4,9.2,z1+0.6,{ao:0});
B.boite('opaque',P.accent,-26,h0,z1-0.2,-25,8.2,z1+0.6,{ao:0});
B.boite('opaque',P.accent,-5,h0,z1-0.2,-4,8.2,z1+0.6,{ao:0});
B.boite('emis',P.lumiere,-20,13.2,z1+0.1,-10,13.7,z1+0.6);
for(let z=-32;z<2;z+=6)B.boite('vitre',P.vitre,x0-0.5,5.4,z,x0,7.2,z+4,{ao:0});
B.boite('opaque',P.beton,x1,h0,-31,20,4.6,2,{ao:0.2});
B.boite('opaque','#d8a52c',19.4,4.6,-31,20,4.75,2,{ao:0});
for(const z of[-27,-19,-11,-3])B.boite('opaque','#1f2022',20,2.4,z-1.4,20.8,4.2,z+1.4,{ao:0});
for(const z of[-26,-12])B.boite('metal','#9aa4aa',x1,4.6,z,x1+0.5,8.6,z+8,{ao:0.1,rayures:'#8b959b',parTri:2});
B.boite('opaque',P.beton2,20,h0,-31,26,4.6,-27,{ao:0});
for(const z of[-31.5,-14,3])B.cyl('metal',P.acier,21.5,h0,z,0.45,11.6,8);
toleOndulee(B,'metal',P.tole,P.tole2,x1,-33,23,4.5,12.6);
B.boite('opaque',P.accent,22.4,12.4,-33,23,13,4.5,{ao:0});
B.boite('emis',P.lumiere,10,12.6,-20,16,13,-18);
paletteBidons(B,11,4.6,-24,P,2);paletteBidons(B,11,4.6,-16,P,1);paletteBidons(B,16,4.6,-8,P,2);
camionCiterne(B,30,-19,0,P.panneau,'#dfe5e8',P.accent);
for(let i=0;i<8;i++){
const x=-30+(i%4)*8,z=13+Math.floor(i/4)*8;
if(i===5)continue;
if(i%3===2){
B.boite('opaque',P.bois,x-3,h0,z-2.4,x+3,h0+0.8,z+2.4,{varia:0.15});
for(let k=0;k<2;k++)caisse(B,x+(k?1.2:-1.3),h0+0.8,z,2.6,'#c4a679',(B.h()-0.5)*0.4);
}else paletteBidons(B,x,h0,z,P,1+(i%2));
}
B.boite('opaque','#e0912c',-11.5,2.4,19,-6.5,5,22.6);
B.boite('metal','#2d3135',-10.5,5,19.4,-8,8.6,22.2,{ao:0});
B.boite('metal','#2d3135',-12.4,h0,19.2,-11.7,10,22.4,{ao:0});
for(const z of[19.6,22])B.boite('metal','#4a4f53',-15.6,h0+0.3,z-0.3,-12.4,h0+0.6,z+0.3,{ao:0});
for(const x of[-11,-7])for(const z of[18.9,22.7])B.piece('opaque',gCyl(10,1),'#1e1f20',x,2.4,z,2,0.6,2,Math.PI/2,0,0,{ao:0});
B.boite('opaque',P.panneau,24,h0,9,36,8,22);
B.boite('opaque',P.accent,23.8,6.2,8.8,36.2,7,22.2,{ao:0});
B.boite('opaque',P.toit,24.2,8,9.2,35.8,8.4,21.8,{ao:0});
for(const x of[26,31])B.boite('vitre',P.vitre,x,3.4,22,x+3.4,5.6,22.5,{ao:0});
B.boite('metal',P.acier,24,h0,15,23.5,6,18,{ao:0});
B.decal(30,8.45,15.5,10,10,R_EMBLEME);
B.cyl('metal','#c8cdd0',30,h0,29,0.45,30,8);
B.cyl('opaque',P.acierF,30,h0,29,1.6,1,8);
vehicule(B,10,30,0,'#eef1f2');
lampadaire(B,-34,9,8,P.lumiere,P.acier);lampadaire(B,2,34,8,P.lumiere,P.acier);
m.corps=[-35,-35,5,5,19];
m.points=[[-15,19,-15],[12,13,-14],[-18,4,18],[30,8,15]];
m.anims.push({type:'drapeau',x:30.4,y:30.4,z:29,long:13,haut:8.5});
}
function tourelleHalden(m,P){
const B=m.statique;
dalle(B,P,17,1.5);
B.cyl('opaque',P.acierF,0,1.5,0,13,1.4,8,{plat:true,ao:0.2});
B.cyl('opaque',P.panneau2,0,2.9,0,12,2.6,8,{plat:true,effile:0.86});
B.cyl('emis',P.accent,0,3.9,0,11.75,0.35,8,{plat:true,effile:0.98});
B.cyl('metal',P.acier,0,5.5,0,7.6,0.6,16,{ao:0});
B.boite('metal',P.acierC,6,2.9,5,9,4.8,8.2,{ao:0.1});
B.boite('metal',P.acierF,-14.5,1.5,-14.5,-10.5,5.5,-10.5);
B.boite('emis','#7dff9a',-13.6,4.2,-10.5,-12.6,4.8,-10.2);
B.boite('metal',P.acierF,-10.5,1.55,-12.8,-6,2.1,-11.8,{ao:0});
for(const[x,z]of[[14,-14],[-14,14],[14,14]])B.boite('opaque','#d2cfc6',x-0.8,1.5,z-0.8,x+0.8,3.4,z+0.8,{ao:0.2});
m.corps=[-13,-13,13,13,11];
m.points=[[0,10,0],[-5,5,6]];
const T=new Bati(0,'metal');
T.cyl('metal',P.acierF,0,0,0,6.4,1.2,16,{ao:0});
T.piece('metal',gPyr(0.72),P.panneau,-0.6,3.6,0,11.5,4.8,9.5,0,0,0,{ao:0.2});
T.piece('metal',gBoite(),P.panneau2,4.6,3.2,0,3.4,4.2,7.4,0,0,-0.55,{ao:0.1});
T.boite('metal',P.accent,-4.6,5.95,-3.1,1.8,6.15,-1.9,{ao:0});
T.boite('metal',P.accent,-4.6,5.95,1.9,1.8,6.15,3.1,{ao:0});
T.boite('metal',P.acierF,-4.2,6,-1.4,-0.4,7.8,1.4);
T.boite('emis',P.lumiere,-0.45,6.5,-0.9,-0.1,7.3,0.9);
T.boite('metal',P.acierF,-7,2.2,-2.2,-5.4,5,2.2);
T.cyl('metal',P.acierC,-5.6,7.8,2.4,0.15,3.2,5);
const C=new Bati(0,'metal');
C.cylH('metal',P.acierF,1.8,0,0,1.25,4,'x',12);
C.cylH('metal','#2d3338',8.5,0,0,0.62,12,'x',10);
C.boiteC('metal','#2d3338',14.6,0,0,1.8,1.5,1.5);
for(const x of[6,10])C.cylH('metal',P.acier,x,0,0,0.85,0.5,'x',10);
m.anims.push({type:'arme',x:0,y:6.1,z:0,bati:T,enfant:{x:3.6,y:3.4,z:0,bati:C},recul:2.2});
}
function bunkerKarsk(m,P){
const B=m.statique;
B.piece('opaque',gPyr(0.5),'#8a7c58',0,1.3,0,38,3.8,38,0,0,0,{ao:0.45,varia:0.05});
B.piece('opaque',gPyr(0.8),'#7d7151',0,3.6,0,24,1.6,24,0,0,0,{ao:0.2});
B.cyl('opaque',P.beton,0,1,0,12.6,8,8,{plat:true,effile:0.8,ao:0.35});
B.cyl('opaque',P.beton2,0,9,0,10.4,0.9,8,{plat:true,effile:0.96,ao:0});
B.cyl('opaque',P.accent,0,9.9,0,9.98,0.22,8,{plat:true,ao:0});
B.cyl('opaque',P.beton,0,10.12,0,9.6,0.25,8,{plat:true,ao:0});
for(let k=0;k<8;k++){
const a=k*Math.PI/4+Math.PI/8;
if(Math.sin(a)<-0.5)continue;
const r=10.35,x=Math.cos(a)*r,z=Math.sin(a)*r;
B.piece('opaque',gBoite(),'#1b1a16',x,5.6,z,0.9,1.1,4.2,0,-a,0.31,{ao:0});
}
B.boite('opaque',P.beton2,-4,0,-15.5,4,6.4,-9.5,{ao:0.3});
B.boite('opaque',P.beton,-4.4,6.4,-16,4.4,7.2,-9.5,{ao:0});
B.boite('metal',P.oliveF,-2.2,0.8,-15.8,2.2,5.4,-15.4,{ao:0.1});
B.boite('opaque',P.accent,-2.6,5.4,-15.9,2.6,5.9,-15.4,{ao:0});
for(let i=0;i<9;i++){
const a0=Math.PI*(0.05+i*0.1),a1=a0+0.1;
sacs(B,Math.cos(a0)*16,Math.sin(a0)*16,Math.cos(a1)*16,Math.sin(a1)*16,2,0.8);
}
sacs(B,-16,-2,-16,-9,2,0.8);sacs(B,16,-2,16,-9,2,0.8);
caisse(B,-8,1.5,-15,2.6,P.olive,0.2);caisse(B,-5.6,1.5,-16.4,2.4,P.olive,-0.1);
fut(B,7,1.5,-15,P.olive);fut(B,9.6,1.5,-14,P.rouille);
B.decal(-4.4,10.42,-4.4,5.5,5.5,R_EMBLEME);
m.corps=[-12,-12,12,12,10];
m.points=[[0,10,0],[-7,6,4],[6,6,5]];
const T=new Bati(0,'metal');
T.cyl('metal',P.oliveF,0,0,0,3.2,1,12,{ao:0});
T.cyl('metal','#3a3a30',0,1,0,0.6,2,8);
T.piece('metal',gBoite(),P.olive,3.4,3.4,0,0.6,3.4,7.2,0,0,0.18,{ao:0.1});
T.boite('metal',P.accent,3.1,4.9,-3.6,3.9,5.3,3.6,{ao:0});
T.boite('metal','#4a4a3a',-1.8,2.2,1.6,0.6,3.6,3.4);
T.boite('metal',P.oliveF,-3,1,-1.2,-1.4,3.6,1.2);
const C=new Bati(0,'metal');
for(const dz of[-1.1,1.1]){
C.boite('metal','#2e2f2a',-1.6,-0.6,dz-0.5,1.4,0.6,dz+0.5);
C.cylH('metal','#23241f',4.6,0,dz,0.42,7,'x',8);
C.cylH('metal','#3d3e36',2.2,0,dz,0.62,2.2,'x',8);
}
C.boite('metal','#4a4a3a',-0.8,-1.6,-2.4,0.8,-0.4,-1.4);
m.anims.push({type:'arme',x:0,y:10.3,z:0,bati:T,enfant:{x:0.8,y:3,z:0,bati:C},recul:0.6});
}
function batterie(m,P,K){
const B=m.statique,beton=K?P.beton:'#b4b0a4',beton2=K?P.beton2:'#98958a';
const coque=K?P.olive:P.panneau,coque2=K?P.oliveF:P.panneau2,sombre=K?'#3a3a30':P.acierF;
dalle(B,P,17,1.5);
if(K){
B.cyl('opaque',beton,0,1.5,0,14,3.8,6,{plat:true,effile:0.86,ao:0.35});
B.cyl('opaque',P.accent,0,4.5,0,12.25,0.6,6,{plat:true,ao:0});
B.cyl('opaque',beton2,0,5.1,0,12.1,0.4,6,{plat:true,ao:0});
for(let k=0;k<6;k++){
if(k===4)continue;
const a0=k*Math.PI/3+0.12,a1=(k+1)*Math.PI/3-0.12,r=9.2;
sacs(B,Math.cos(a0)*r,Math.sin(a0)*r,Math.cos(a1)*r,Math.sin(a1)*r,1,5.5);
}
}else{
B.piece('opaque',gPyr(0.88),beton,0,3.3,0,25,3.6,25,0,0,0,{ao:0.35});
B.boite('emis',P.accent,-11.3,4.35,-11.3,11.3,4.75,11.3,{ao:0});
B.boite('opaque',beton2,-10.6,5.1,-10.6,10.6,5.5,10.6,{ao:0});
for(const[x,z]of[[-6,0],[6,0],[0,-6],[0,6]])B.boiteC('opaque','#e8c23a',x,5.55,z,Math.abs(x)?0.8:3.4,0.08,Math.abs(z)?0.8:3.4,0,{ao:0});
}
B.cyl('metal',sombre,0,5.5,0,3.4,1,12,{ao:0.2});
B.cyl('metal',K?'#4a4a3a':P.acier,0,6.5,0,2.5,2.5,12,{ao:0});
const mx=-8.2,mz=-8.2,hm=15;
B.cyl('metal',sombre,mx,5.5,mz,1.3,1,8,{ao:0});
if(K){
for(const[dx,dz]of[[-0.9,-0.9],[0.9,-0.9],[0,1]])B.poutre('metal','#4a4a3a',mx+dx*1.6,6.5,mz+dz*1.6,mx,hm,mz,0.35);
}else B.cyl('metal',P.acierC,mx,6.5,mz,0.5,hm-6.5,8);
B.boite('metal',coque2,mx+2.2,5.5,mz-1.2,mx+5.6,8.6,mz+1.4,{ao:0.15});
B.boite('emis',K?'#ffcf7a':'#7dff9a',mx+5.6,7.4,mz-0.6,mx+5.8,7.9,mz+0.2,{ao:0});
caisse(B,7.6,5.5,-7.4,2.4,K?P.olive:P.acierF,0.2);
caisse(B,7.8,5.5,-4.8,2.2,K?P.olive:P.acierF,-0.1);
B.decal(-6.8,5.6,7,5,5,R_EMBLEME);
m.corps=[-12.5,-12.5,12.5,12.5,15];
m.points=[[0,13,0],[-8,13,-8],[5,7,6]];
const R=new Bati(0);
R.cyl('metal',sombre,0,0,0,0.9,0.8,8);
R.piece('metal',gBoite(),coque,0.6,2.6,0,0.5,3.6,8,0,0,-0.3,{ao:0});
R.piece('metal',gBoite(),K?P.accent:P.accent,0.82,4.3,0,0.55,0.5,8.1,0,0,-0.3,{ao:0});
R.boite('metal',sombre,-1.4,0.8,-0.6,0.2,2,0.6);
m.anims.push({type:'rotation',vitesse:K?1.6:2.1,x:mx,y:hm,z:mz,bati:R});
const T=new Bati(0);
T.cyl('metal',sombre,0,0,0,4.4,0.9,14,{ao:0});
T.boite('metal',coque,-2.8,0.9,-1.8,2.4,4.8,1.8,{ao:0.15});
T.boite('metal',sombre,-4.6,1.1,-1.4,-2.8,3.8,1.4,{ao:0});
T.boite('metal',P.accent,-2.85,4.1,-1.85,2.45,4.5,1.85,{ao:0});
T.boite('metal',sombre,-0.8,1.6,-2.6,0.8,4.2,2.6,{ao:0});
const t=0.48,ca=Math.cos(t),sa=Math.sin(t),cx=0.6,cy=4.4,cz=-4.6,L=7.4;
T.piece('metal',gBoite(),coque2,cx,cy,cz,L,3.8,3.6,0,0,t,{ao:0.1});
T.piece('metal',gBoite(),P.accent,cx-ca*1.4,cy-sa*1.4,cz,1.1,3.95,3.75,0,0,t,{ao:0});
for(const dn of[-0.9,0.9])for(const dz of[-0.85,0.85]){
const px=cx+ca*(L/2)-sa*dn,py=cy+sa*(L/2)+ca*dn;
T.piece('metal',gCyl(10,1),'#15181a',px,py,cz+dz,1.3,0.12,1.3,0,0,t-Math.PI/2,{ao:0});
T.piece('emis',gCyl(8,0.4),K?'#ffb04a':'#ff6a4a',px+ca*0.3,py+sa*0.3,cz+dz,1,0.5,1,0,0,t-Math.PI/2,{ao:0});
}
T.boite('metal',coque,-2.6,1.8,2.4,2.8,4.8,5.4,{ao:0.1});
T.boite('metal',sombre,-0.5,4.8,3,1.5,5.8,4.8);
T.boite('emis',K?P.lumiere:P.lumiere,1.5,5.05,3.4,1.6,5.55,4.4,{ao:0});
const C=new Bati(0,'metal');
C.cylH('metal',sombre,1.2,0,0,1.05,2.6,'x',10);
for(const dz of[-0.62,0.62]){
C.cylH('metal','#2a2f33',5.6,0,dz,0.36,9,'x',8);
C.cylH('metal','#3b4246',9.6,0,dz,0.55,1.4,'x',8);
}
const E=new Bati(0,'emis');
E.boiteC('emis','#ffe1a0',0,0,0,3,0.9,2.4,0,{ao:0});
E.piece('emis',gBoite(),'#ffb85a',0.4,0,0,1.6,2.2,1.2,0,0,0,{ao:0});
m.anims.push({type:'arme',x:0,y:9,z:0,bati:T,enfant:{x:2.6,y:3.3,z:3.9,bati:C,eclair:{x:11.6,y:0,z:0,bati:E}},recul:1.6});
}
function batterieHalden(m,P){batterie(m,P,false);}
function batterieKarsk(m,P){batterie(m,P,true);}
const H_PISTE=1.0;
const AERO={places:[[-55,-15],[-15,-15],[25,-15]],tour:[60,-58]};
function solAeroport(B,P,S){
const h=H_PISTE,ya=h+0.14,yl=ya+0.09,yj=h+0.09;
dalle(B,P,78,h,null,{enterre:2.6});
const L=(x0,z0,x1,z1,c)=>B.boite('opaque',c||S.ligne,x0,ya,z0,x1,yl,z1,{ao:0});
const J=(x0,z0,x1,z1,c)=>B.boite('opaque',c||S.jaune,x0,h,z0,x1,yj,z1,{ao:0});
B.boite('opaque',S.asphalte,-77.5,h,30,77.5,ya,75,{ao:0});
for(const[x0,z0,x1,z1]of S.reprises)B.boite('opaque',S.asphalte2,x0,h,z0,x1,ya+0.035,z1,{ao:0});
for(const sx of[-1,1])for(const[z,l]of[[49.6,30],[50.9,22],[54.2,26],[55.5,34]])
B.boite('opaque',S.gomme,sx*12,h,z-0.3,sx*(12+l),ya+0.065,z+0.3,{ao:0});
L(-75.5,31.2,75.5,31.9);L(-75.5,73.1,75.5,73.8);
for(let cx=-42;cx<=42;cx+=14)L(cx-4,52.1,cx+4,52.9);
for(const sx of[-1,1]){
for(const zc of[36.5,40.5,44.5,48.5,56.5,60.5,64.5,68.5])L(sx*62,zc-1.2,sx*73,zc+1.2);
for(const[z0,z1]of[[43.5,47],[58,61.5]])L(sx*26,z0,sx*34,z1);
}
B.decal(-54,ya+0.05,52.5,13,13,R_PISTE09,-Math.PI/2);
B.decal(54,ya+0.05,52.5,13,13,R_PISTE27,Math.PI/2);
const feu=(x,y,z,c,t,r,g)=>{
B.boiteC('emis',c,x,y+t*0.4,z,t,t*0.8,t);
B.halo(x,y+t,z,r,c,'nuit',g===undefined?0.85:g);
};
for(let x=-66;x<=66;x+=12){feu(x,ya,30.55,S.feuBord,0.9,3.2);feu(x,ya,74.45,S.feuBord,0.9,3.2);}
for(let i=0;i<8;i++){const z=34+i*5.3;feu(-76.6,ya,z,'#49ff8c',0.8,2.7);feu(76.6,ya,z,'#ff4f3d',0.8,2.7);}
for(let x=-35;x<=35;x+=14)feu(x,ya-0.2,52.5,'#fff6dd',0.6,1.9,0.6);
for(let i=0;i<4;i++){
const x=-61+i*3.2,c=i<2?'#ff4f3d':'#fff6dd';
B.boite('metal','#3a3f45',x-0.8,h,76,x+0.8,h+1,77.1);
B.boite('emis',c,x-0.55,h+0.35,76.9,x+0.55,h+1.06,77.2);
B.halo(x,h+0.9,77.2,1.8,c,'nuit',0.6);
}
AERO.places.forEach(([px,pz],i)=>{
J(px-0.3,pz-18,px+0.3,25.4);
J(px-4,pz+21,px+4,pz+21.6);
J(px-7,25.4,px+7,26);J(px-7,26.8,px+7,27.4);
for(let k=0;k<4;k++)J(px-6.7+k*3.6,28.2,px-4.1+k*3.6,28.8);
const l=5,e=0.25;
for(const[cx,sx]of[[px-17,1],[px+17,-1]])for(const[cz,sz]of[[pz-19,1],[pz+19,-1]]){
J(cx,cz-e,cx+sx*l,cz+e,S.ligne);J(cx-e,cz,cx+e,cz+sz*l,S.ligne);
}
B.decal(px+5.5,h+0.05,pz+27,7,7,R_PLACES[i]);
for(const z of[pz+25,pz+35])for(const sx of[-1,1])feu(px+sx*11,h,z,'#4f8dff',0.6,2.1,0.7);
B.flaque(px,h+0.34,pz,21,S.projecteur,0.26);
});
for(const x of[-35,5])for(let z=-33;z<3;z+=5)J(x-0.2,z,x+0.2,z+2.6,S.rouge);
B.decal(-35,h+0.05,15,13,13,R_EMBLEME);
}
function mancheAir(m,B,x,z,y0,coulMat){
B.cyl('opaque','#8a8f94',x,y0,z,1.4,0.5,8,{ao:0});
B.cyl('metal',coulMat,x,y0,z,0.3,13.4,6);
B.boiteC('emis','#ff5a3a',x,y0+13.8,z,0.7,0.7,0.7);
B.halo(x,y0+13.8,z,2.6,'#ff5a3a','nuit',0.7);
B.decal(x,y0+0.05,z,10,10,R_ANNEAU);
const M=new Bati(0,'metal2');
M.piece('metal2',gTore(),'#3a3f43',1.1,0,0,3.4,3.4,3.4,0,0,Math.PI/2,{ao:0});
let px=1.2,py=0,r=1.55;
for(let i=0;i<5;i++){
const lg=2.3,d=0.05+i*0.07,ax=Math.cos(d),ay=-Math.sin(d);
M.piece('metal2',gCyl(8,0.86),i%2?'#f4f1ea':'#f0762b',px+ax*lg/2,py+ay*lg/2,0,2*r,lg,2*r,0,0,-Math.PI/2-d,{ao:0});
px+=ax*lg;py+=ay*lg;r*=0.86;
}
m.anims.push({type:'balayage',vitesse:0.9,amplitude:0.3,base:0.12,x,y:y0+12.4,z,bati:M});
}
function phareAerodrome(R,y,blanc,vert){
R.faisceau(0.8,y,0,54,y-10,0,9,blanc,0.2);
R.faisceau(-0.8,y,0,-54,y-10,0,9,vert,0.2);
}
function aeroportHalden(m,P){
const B=m.statique,h=H_PISTE;
solAeroport(B,P,{asphalte:'#34373b',asphalte2:'#3e4246',gomme:'#25272a',ligne:P.ligne,jaune:'#e9bd3c',rouge:'#d8473a',
feuBord:'#fff3d6',projecteur:'#dfeeff',reprises:[[-30,58,-8,66],[18,35,44,42]]});
const porte=new Bati(0,'metal');
const z0=-76.5,z1=-41,zm=(z0+z1)/2,hm=8.6,fl=6.6;
AERO.places.forEach(([cx],i)=>{
B.boite('opaque',P.panneau,cx-15,h,z0,cx-13.8,hm,z1);
B.boite('opaque',P.panneau,cx+13.8,h,z0,cx+15,hm,z1);
B.boite('opaque',P.panneau2,cx-15,h,z0,cx+15,hm,z0+1);
B.piece('opaque',gDemiDisque(20),P.panneau2,cx,hm,z0+0.1,30,2*fl,1,0,Math.PI,0,{ao:0});
for(const sx of[-1,1])B.boite('opaque',P.accent,cx+sx*14.9,hm-2.2,z0+1,cx+sx*15.15,hm-1.2,z1-0.4,{ao:0});
B.piece('metal',gVouteLisse(20),P.toit,cx,hm,zm,30.6,2*fl,z1-z0+0.6,0,0,0,{ao:0,rayures:'#434c55',parTri:2});
for(const z of[z0+5,z1-5])B.piece('opaque',gVoute(20),P.accent,cx,hm,z,31.1,2*fl+0.5,1.4,0,0,0,{ao:0});
B.piece('emis',gVoute(20),P.lumiere,cx,hm+0.05,z1+0.15,30.9,2*fl+0.3,0.5,0,0,0,{ao:0});
B.piece('vitre',gDemiDisque(20),P.vitre,cx,hm+0.3,z1-0.35,28.4,2*fl-1.2,1,0,0,0,{ao:0});
B.piece('nuit',gDemiDisque(20),'#ffdfae',cx,hm+0.35,z1-0.3,27.6,2*fl-1.8,1,0,0,0,{ao:0,gain:0.5});
for(const dx of[-9,-3,3,9]){
const yy=hm+0.3+(fl-0.6)*Math.sqrt(1-(dx/14.2)*(dx/14.2));
B.boite('metal',P.acierC,cx+dx-0.2,hm,z1-0.4,cx+dx+0.2,yy,z1-0.1,{ao:0});
}
B.boite('metal',P.acier,cx-14,hm-0.5,z1-0.9,cx+14,hm+0.3,z1+0.2);
B.boite('emis',P.lumiere,cx-11.5,hm-0.85,z1-0.2,cx+11.5,hm-0.5,z1+0.15);
for(const sx of[-1,1])B.boite('opaque',P.panneau2,cx+sx*12,h,z1-1.2,cx+sx*13.8,hm-0.5,z1);
B.boite('opaque','#0f1215',cx-13.8,h,z1-9,cx+13.8,hm-0.5,z1-8.6,{ao:0});
B.boite('opaque','#23282d',cx-13.8,h,z1-8.6,cx+13.8,h+0.12,z1-0.8,{ao:0});
B.piece('nuit',gBoite(),'#ffdfae',cx,(h+hm-0.5)/2,z1-8.5,23.6,hm-0.9-h,0.1,0,0,0,{ao:0,gain:0.3});
porte.boite('metal','#b3bcc3',cx-12,h-(hm-0.5),0,cx+12,0,0.45,{ao:0.12,rayures:'#9fa9b1',parTri:2});
porte.boite('metal',P.accent,cx-12,h-(hm-0.5)+2.6,0.45,cx+12,h-(hm-0.5)+3.3,0.52,{ao:0});
for(const sx of[-1,1])projecteur(B,cx+sx*10.5,hm+1.1,z1+0.5,cx+sx*6,h,-24,14,'#eaf4ff',P.acierF,0.9);
B.boite('metal','#b9c0c4',cx-3,hm+fl-0.5,zm-9,cx+3,hm+fl+1.2,zm-4);
B.cyl('metal','#3c4248',cx,hm+fl+1.2,zm-6.5,1.5,0.3,10,{ao:0});
if(i===1)B.boiteC('feux','#ff3626',cx,hm+fl+0.9,z1-4,1.2,1.2,1.2);
B.decal(cx,h+0.05,z1+3,24,3.4,R_DANGER);
});
m.anims.push({type:'porte',x:0,y:hm-0.5,z:z1-0.75,bati:porte});
for(const x of[-35,5]){
B.boite('metal','#d7dcdf',x-3.4,h,-60,x+3.4,h+4.6,-52);
B.boite('opaque',P.accent,x-3.5,h+2.2,-60.1,x+3.5,h+2.9,-51.9,{ao:0});
B.boite('emis','#7dff9a',x-2.6,h+3.4,-52,x-1.6,h+4,-51.8);
B.cylH('metal',P.acierF,x,h+1,-49.5,0.5,5,'z',8);
for(let k=0;k<3;k++)caisse(B,x-2.4+k*2.4,h,-68-(k%2),2.6,k%2?'#c9ced2':P.acierC,0.1*k);
}
vehicule(B,-35,-45.5,0,'#e9c53a',7,3.6);
vehicule(B,5,-45.5,Math.PI,'#eef1f2',7,3.6);
const[tx,tz]=AERO.tour;
const octo=(canal,couleur,y0,r,hh,effile,o)=>B.piece(canal,gCyl(8,effile||1,true),couleur,tx,y0+hh/2,tz,2*r,hh,2*r,0,Math.PI/8,0,o);
B.boite('opaque',P.panneau,tx-10,h,tz-10,tx+10,8.5,tz+10);
B.boite('vitre',P.vitre,tx-8.5,3.8,tz+10,tx+8.5,6.6,tz+10.5,{ao:0});
B.boite('vitre',P.vitre,tx-10.5,3.8,tz-8.5,tx-10,6.6,tz+8.5,{ao:0});
B.boite('emis',P.lumiere,tx-10,7.3,tz+10,tx+10,7.8,tz+10.5);
B.boite('metal',P.acier,tx-1.8,h,tz+10,tx+1.8,3.5,tz+10.4,{ao:0.1});
B.boite('opaque',P.toit,tx-9.6,8.5,tz-9.6,tx+9.6,8.9,tz+9.6,{ao:0});
for(const[a,b,c,d]of[[-10.2,-10.2,10.2,-9.4],[-10.2,9.4,10.2,10.2],[-10.2,-10.2,-9.4,10.2],[9.4,-10.2,10.2,10.2]])
B.boite('opaque',P.acier,tx+a,8.5,tz+b,tx+c,9.7,tz+d,{ao:0});
B.boite('metal','#b9c0c4',tx+3.5,8.9,tz-8.5,tx+8.5,11.4,tz-4.5);
B.cyl('metal','#3c4248',tx+6,11.4,tz-6.5,1.5,0.3,10,{ao:0});
octo('opaque',P.panneau2,8.5,4.6,29.5,1,{ao:0.12});
for(const y of[16,24,32])octo('metal',P.acierC,y,4.85,0.6,1,{ao:0});
B.boite('vitre',P.vitre,tx-1,10.5,tz+4.1,tx+1,36.5,tz+4.45,{ao:0});
B.boite('emis',P.accent,tx+1.6,10.5,tz+4.15,tx+1.9,36.5,tz+4.42);
octo('opaque',P.acierF,38,4.6,3.6,1.52,{ao:0.1});
octo('metal',P.acier,41.6,8.6,0.5,1,{ao:0});
for(let i=0;i<8;i++){
const a0=Math.PI/8+i*Math.PI/4,a1=a0+Math.PI/4,r=8.4;
B.poutre('metal',P.acierC,tx+Math.sin(a0)*r,43.4,tz+Math.cos(a0)*r,tx+Math.sin(a1)*r,43.4,tz+Math.cos(a1)*r,0.22);
B.poutre('metal',P.acierC,tx+Math.sin(a0)*r,42.1,tz+Math.cos(a0)*r,tx+Math.sin(a0)*r,43.4,tz+Math.cos(a0)*r,0.22);
}
octo('opaque',P.panneau,42.1,7,1,1,{ao:0});
octo('vitre',P.vitre,43.1,6.9,5.4,1.28,{ao:0});
octo('nuit','#bfe4ff',43.3,6.98,5,1.28,{ao:0,gain:0.3});
for(let i=0;i<8;i++){
const a=Math.PI/8+i*Math.PI/4;
B.poutre('metal',P.acierF,tx+Math.sin(a)*6.95,43.1,tz+Math.cos(a)*6.95,tx+Math.sin(a)*8.9,48.5,tz+Math.cos(a)*8.9,0.4);
}
octo('emis',P.accent,48.3,9.3,0.35,1,{ao:0});
octo('opaque',P.toit,48.6,9.9,1.1,0.9,{ao:0});
B.halo(tx,48.4,tz+9,7,P.accent,'nuit',0.5);
B.cyl('metal',P.acierC,tx+4,49.7,tz-4,0.25,9.5,5);
B.cyl('metal',P.acierC,tx-4.5,49.7,tz+2,0.2,6,5);
B.boiteC('feux','#ff3626',tx+4,59.6,tz-4,1.3,1.3,1.3);
B.boite('metal','#c3c9cd',tx-5.5,49.7,tz-5.5,tx-2,51.6,tz-2.5);
const radar=new Bati(0,'metal2');
radar.cyl('metal',P.acierF,0,0,0,0.9,2.4,8);
radar.piece('metal',gBoite(),'#dfe3e5',0,3.6,0,11,2.6,0.7,0.22,0,0);
radar.boiteC('metal',P.accent,0,5,0.32,11,0.3,0.5);
radar.boite('metal',P.acierF,-0.5,1.6,-1.6,0.5,2.6,0);
phareAerodrome(radar,1.4,'#f2fff2','#5dffa0');
m.anims.push({type:'rotation',vitesse:1.1,x:tx,y:49.7,z:tz,bati:radar});
for(const[a,b,c,d]of[[50,-38,76,-37],[50,-13,76,-12],[50,-38,51,-12],[75,-38,76,-12]])
B.boite('opaque','#c9c6bd',a,h,b,c,h+1.5,d,{ao:0.2});
B.boite('opaque','#8f8b82',51,h,-37,75,h+0.12,-13,{ao:0});
for(const x of[57,69]){
B.cyl('metal','#e9edef',x,h,-27,5.4,12,18,{ao:0.25});
B.cyl('opaque',P.accent,x,h+8.4,-27,5.52,1.6,18,{ao:0});
B.piece('metal',gCone(18),'#dfe4e7',x,h+12.9,-27,10.9,1.8,10.9,0,0,0,{ao:0});
B.cyl('metal',P.acierF,x,h+13.6,-27,0.5,0.8,8);
for(const dx of[-0.8,0.8])B.boite('metal','#5c6469',x+dx-0.15,h,-21.5,x+dx+0.15,h+12,-21.2,{ao:0});
for(let y=h+1.4;y<h+12;y+=1.7)B.boite('metal','#5c6469',x-0.9,y,-21.45,x+0.9,y+0.2,-21.25,{ao:0});
B.cylH('metal',P.acierC,x,h+1.3,-18,0.55,8,'z',8);
}
B.cylH('metal',P.acierC,63,h+1.3,-14.4,0.55,12.6,'x',8);
B.cylH('metal',P.acierC,63,h+1.3,-12.6,0.55,3.6,'z',8);
B.boite('metal','#6f7a80',60,h,-11,66,h+3.6,-7);
B.boite('emis','#7dff9a',60.6,h+2.6,-7,61.6,h+3.2,-6.8);
B.piece('metal',gTore(),'#d23a2a',64.5,h+4.3,-9,2.2,2.2,2.2,0,0,0,{ao:0});
B.decal(63,h+0.05,-3.5,22,3.2,R_DANGER);
camionCiterne(B,62,5,Math.PI,P.panneau,'#dfe5e8',P.accent);
mancheAir(m,B,73,22,h,'#d7dcdf');
lampadaire(B,-76.6,-22,9,P.lumiere,P.acier,h);lampadaire(B,-76.6,12,9,P.lumiere,P.acier,h);
lampadaire(B,73.5,-5,9,P.lumiere,P.acier,h);lampadaire(B,46,-40,9,P.lumiere,P.acier,h);
m.corps=[-70,z0,40,z1,hm+fl+0.4];
m.volumes=[[-70,z0,40,z1,hm+fl],[tx-10,tz-10,tx+10,tz+10,50],[50,-38,76,-12,h+14],[-77,-77,77,77,h+0.8]];
m.points=[[-55,15,zm],[-15,15,zm],[25,15,zm],[tx,47,tz],[63,14,-27],[tx,10,tz+5]];
}
function aeroportKarsk(m,P){
const B=m.statique,h=H_PISTE;
solAeroport(B,P,{asphalte:'#474339',asphalte2:'#3b382f',gomme:'#2a2823',ligne:'#d9d2c0',jaune:'#cfa94a',rouge:'#b9432f',
feuBord:'#ffd38a',projecteur:'#ffe2b0',reprises:[[-52,34,-30,41],[-6,57,22,68],[40,44,58,50],[-70,60,-58,70]]});
const porte=new Bati(0,'metal');
const z0=-76,z1=-41.5,zm=(z0+z1)/2,fl=12.5,hp=8.4;
AERO.places.forEach(([cx],i)=>{
B.piece('opaque',gVoute(14),P.beton,cx,h,zm,29,2*fl,z1-z0,0,0,0,{ao:0.3});
for(const z of[z0+1,z0+12,zm+5.5,z1-1])B.piece('opaque',gVoute(14),P.beton2,cx,h,z,30,2*fl+0.8,2,0,0,0,{ao:0.2});
B.piece('opaque',gDemiDisque(14),P.beton2,cx,h,z0+0.1,29,2*fl,1,0,Math.PI,0,{ao:0.1});
B.piece('opaque',gDemiDisque(14),'#7d7663',cx,h,z1-1.6,28.6,2*fl-0.4,1,0,0,0,{ao:0.15});
B.boite('opaque','#12110e',cx-10.5,h,z1-1.55,cx+10.5,hp,z1-1.35,{ao:0});
B.piece('nuit',gBoite(),'#ffc56e',cx,(h+hp)/2,z1-1.3,20.4,hp-h-0.4,0.06,0,0,0,{ao:0,gain:0.32});
for(const sx of[-1,1]){
B.boite('opaque',P.beton,cx+sx*10.5,h,z1-1.6,cx+sx*12.7,9.8,z1+0.2,{ao:0.25});
B.boite('opaque',P.beton2,cx+sx*12.7,h,z1-0.6,cx+sx*14.4,6.2,z1+2.2,{ao:0.3});
B.boite('opaque',P.beton2,cx+sx*12.9,h,z1+2.2,cx+sx*14.4,3.4,z1+4.6,{ao:0.3});
}
B.boite('opaque',P.beton,cx-12.7,hp,z1-1.6,cx+12.7,10.2,z1+0.4,{ao:0});
B.boite('opaque',P.accent,cx-12.9,10.2,z1-1.4,cx+12.9,10.6,z1+0.6,{ao:0});
B.boite('metal',P.oliveF,cx-1.5,10.6,z1-0.4,cx+1.5,11.7,z1+0.5);
B.boite('emis',P.lumiere,cx-1.1,10.8,z1+0.5,cx+1.1,11.5,z1+0.7);
B.halo(cx,11.2,z1+0.9,4,P.lumiere,'nuit',0.8);
B.faisceau(cx,11,z1+0.6,cx,h,z1+10,9,P.lumiere,0.11);
B.flaque(cx,h+0.34,z1+10,14,P.lumiere,0.36);
porte.boite('metal',P.olive,cx-10.5,h-hp,0,cx+10.5,0,0.5,{ao:0.15,rayures:P.oliveF,parTri:2});
porte.boite('metal',P.accent,cx-10.5,h-hp+5,0.5,cx+10.5,h-hp+5.8,0.58,{ao:0});
B.decal(cx,h+0.05,z1+6.6,22,3.2,R_DANGER);
});
m.anims.push({type:'porte',x:0,y:hp,z:z1-1.2,bati:porte});
for(const x of[-35,5,-72.5])B.piece('opaque',gPyr(0.35),'#857a5a',x,h+3.2,-59,x<-70?7:12,6.4,33,0,0,0,{ao:0.4});
sacs(B,40.6,-74,40.6,-45,3,h);
B.nappe('filet',-32.5,-73,2.5,-46,12,8,(x,z)=>{
const u=(x+15)/15.4,arc=u*u<1?Math.sqrt(1-u*u):0;
return h+Math.max(0.6,13*arc+1.3)+Math.sin(x*0.8+z*0.3)*0.3+Math.cos(z*0.9)*0.25;
},FILET);
for(const x of[-35,5]){
B.boite('metal',P.oliveF,x-3.6,h+0.9,-39.4,x+3.6,h+1.4,-36.2,{ao:0});
for(const dz of[-0.9,0.9]){
B.cylH('metal','#5d5f4a',x,h+2,-37.8+dz,0.62,5.6,'x',8);
B.cylH('metal','#d8a52c',x-2.1,h+2,-37.8+dz,0.64,0.5,'x',8);
}
for(const dx of[-2.6,2.6])for(const dz of[-1.7,1.7])B.piece('opaque',gCyl(8,1),'#1e1f20',x+dx,h+0.55,-37.8+dz,1.1,0.4,1.1,Math.PI/2,0,0,{ao:0});
}
for(let i=0;i<5;i++)caisse(B,-75,h+Math.floor(i/3)*2.5,-37+(i%3)*4.2+Math.floor(i/3)*2,3,i%2?P.olive:'#5a5938',0.12*i);
const[tx,tz]=AERO.tour;
B.boite('opaque',P.beton2,tx-8,h,tz-8,tx+8,4.2,tz+8,{ao:0.3});
B.boite('metal',P.oliveF,tx-1.6,h,tz+8,tx+1.6,3.5,tz+8.3,{ao:0.1});
B.boite('opaque',P.accent,tx-2,3.5,tz+8,tx+2,3.9,tz+8.4,{ao:0});
sacs(B,tx-9.5,tz+9.8,tx-3,tz+9.8,2,h);sacs(B,tx+3,tz+9.8,tx+9.5,tz+9.8,2,h);
B.boite('opaque',P.beton,tx-4.6,4.2,tz-4.6,tx+4.6,30,tz+4.6,{ao:0.2});
for(let y=9;y<26;y+=5.2)B.boite('opaque',P.beton2,tx-4.75,y,tz-4.75,tx+4.75,y+0.35,tz+4.75,{ao:0});
for(const y of[11,16.2,21.4])B.boite('vitre',P.vitre,tx-0.8,y,tz+4.6,tx+0.8,y+2.6,tz+4.85,{ao:0});
B.boite('opaque',P.accent,tx-4.8,26.4,tz-4.8,tx+4.8,28.2,tz+4.8,{ao:0});
B.boite('opaque','#dcd6c8',tx-4.8,28.2,tz-4.8,tx+4.8,30,tz+4.8,{ao:0});
B.piece('opaque',gPyr(1.75),P.beton2,tx,31.4,tz,9.6,2.8,9.6,0,0,0,{ao:0.2});
B.boite('opaque',P.beton,tx-8.6,32.8,tz-8.6,tx+8.6,33.9,tz+8.6,{ao:0});
B.boite('vitre',P.vitre,tx-8.1,33.9,tz-8.1,tx+8.1,37,tz+8.1,{ao:0});
for(const[sx,sz]of[[-1,-1],[1,-1],[-1,1],[1,1]])B.boite('opaque',P.beton,tx+sx*8-0.6,33.9,tz+sz*8-0.6,tx+sx*8+0.6,37,tz+sz*8+0.6,{ao:0});
for(const d of[-2.7,2.7]){
B.boite('opaque',P.beton,tx+d-0.25,33.9,tz+8,tx+d+0.25,37,tz+8.4,{ao:0});
B.boite('opaque',P.beton,tx-8.4,33.9,tz+d-0.25,tx-8,37,tz+d+0.25,{ao:0});
B.boite('opaque',P.beton,tx+8,33.9,tz+d-0.25,tx+8.4,37,tz+d+0.25,{ao:0});
}
B.boite('opaque',P.beton2,tx-9.6,37,tz-9.6,tx+9.6,38.1,tz+9.6,{ao:0});
B.boite('opaque',P.accent,tx-9.7,37.3,tz+9.6,tx+9.7,37.8,tz+9.75,{ao:0});
sacs(B,tx-8.6,tz+8.6,tx+8.6,tz+8.6,1,38.1);sacs(B,tx+8.6,tz-8.6,tx+8.6,tz+8.6,1,38.1);
treillis(B,'metal',[P.accent,'#dcd6c8'],tx+5,tz-5,38.1,58,2.6,1.5,5,0.4);
for(const[x,z]of[[tx-9,tz-9],[tx+9,tz+9],[tx-9,tz+9]])B.poutre('metal','#35352f',tx+5,53,tz-5,x,38.1,z,0.16);
B.boiteC('feux','#ff3626',tx+5,58.9,tz-5,1.4,1.4,1.4);
const radar=new Bati(0,'metal2');
radar.cyl('metal',P.oliveF,0,0,0,0.9,2.6,8);
radar.piece('metal2',gBoite(),'#a9a58f',0,4.4,0,1,3.6,12,0.22,0,0);
for(const dz of[-4,0,4])radar.boite('metal','#5b5a48',-0.7,2.8,dz-0.2,0.7,6,dz+0.2);
phareAerodrome(radar,1.6,'#fff0d0','#7dffb0');
m.anims.push({type:'rotation',vitesse:0.9,x:tx-3,y:38.1,z:tz+2,bati:radar});
for(const x of[56,63,70])B.boite('opaque',P.beton,x-1.6,h,-32,x+1.6,h+3.4,-22);
B.cylH('opaque',P.olive,63,h+7.6,-27,5.2,22,'x',18);
for(const x of[52.4,73.6])B.cylH('opaque',P.oliveF,x,h+7.6,-27,4.6,1,'x',18);
for(const x of[58,68])B.cylH('opaque',P.accent,x,h+7.6,-27,5.32,1.3,'x',18);
B.boite('metal','#4a4a3a',55,h+12.8,-27.8,71,h+13.05,-26.2,{ao:0});
for(let x=55;x<=71;x+=2.6)B.boite('metal','#4a4a3a',x-0.12,h+13.05,-27.8,x+0.12,h+14.3,-27.6,{ao:0});
B.cyl('metal','#4a4a3a',63,h+12.6,-27,1.3,1.2,10);
B.boite('metal','#5a5a44',55,h,-18.5,61,h+4.2,-14.5);
B.boite('emis','#ff3a2a',56,h+4.2,-17,57.4,h+4.8,-15.8);
B.halo(56.7,h+4.8,-16.4,2.6,'#ff3a2a','nuit',0.7);
B.poutre('metal','#3a3a30',58,h+2.4,-22.5,58,h+2.4,-18.5,0.9);
for(let i=0;i<8;i++)fut(B,65.5+(i%4)*2.9,h,-19+Math.floor(i/4)*2.9,[P.olive,P.rouille,P.accent,'#4b4c3a'][i%4]);
sacs(B,51,-11,77,-11,2,h);sacs(B,50.4,-37,50.4,-13,2,h);
B.decal(63,h+0.05,-6,22,3.2,R_DANGER);
camionCiterne(B,62,4,Math.PI,P.olive,P.oliveF,P.accent);
mancheAir(m,B,73,22,h,'#bdb8a8');
lampadaire(B,-76.6,12,9,P.lumiere,P.oliveF,h);lampadaire(B,73.5,-5.5,9,P.lumiere,P.oliveF,h);
lampadaire(B,46,-39.5,9,P.lumiere,P.oliveF,h);
m.corps=[-69.5,z0,39.5,z1,h+fl+0.4];
m.volumes=[[-69.5,z0,39.5,z1,h+fl],[tx-9.6,tz-9.6,tx+9.6,tz+9.6,39],[50,-37,77,-11,h+14],[-77,-77,77,77,h+0.8]];
m.points=[[-55,14,zm],[-15,15,zm],[25,14,zm],[tx,38,tz],[63,14,-27],[tx,20,tz+5]];
}
function decombresAeroport(B,fac){
const h=B.h,F=infoFaction(fac),d=77,K=facBase(fac)==='karsk';
const calcine='#'+new THREE.Color(F.fonce).multiplyScalar(0.5).getHexString();
const teintes=['#2c2723','#3d3630','#4f463d','#5f564c','#383430'];
const T=()=>teintes[Math.floor(h()*5)];
const gravat=(x,z,s,tas)=>B.piece('opaque',gCaillou(),h()<0.1?calcine:T(),x,1+s*0.2+(tas||0),z,s,s*(0.5+h()*0.5),s*(0.7+h()*0.6),h()*3,h()*3,h()*3,{ao:0.4});
B.boite('opaque','#2f2a25',-d-2,0,-d-2,d+2,0.9,d+2,{ao:0});
B.boite('opaque','#211e1b',-d,0.9,30,d,1.05,75,{ao:0});
for(let cx=-42;cx<=42;cx+=14)if(h()<0.65)B.boite('opaque','#6f6a60',cx-4,1.05,52.1,cx-1+h()*5,1.12,52.9,{ao:0});
for(const[x,z,r]of[[-48,50,9],[-12,62,7],[20,44,10],[52,60,8],[-30,12,8],[34,-6,7]]){
B.cyl('opaque','#141210',x,0.95,z,r,0.22,14,{ao:0});
for(let i=0;i<12;i++){const a=i/12*Math.PI*2+h();gravat(x+Math.cos(a)*(r+0.5),z+Math.sin(a)*(r+0.5),2+h()*3);}
}
for(const[cx]of AERO.places){
const zm=-58.5,R=14.5,Hf=K?12:14;
for(const zr of[zm-11,zm+9]){
const n=9,cassure=2+Math.floor(h()*5);
for(let k=0;k<n;k++){
if(k===cassure||k===cassure+1||h()<0.12)continue;
const a0=Math.PI*k/n,a1=Math.PI*(k+1)/n;
B.poutre('opaque',K?'#514b40':'#41464b',cx-Math.cos(a0)*R,0.9+Math.sin(a0)*Hf,zr,cx-Math.cos(a1)*R,0.9+Math.sin(a1)*Hf,zr+(h()-0.5)*1.5,2.2,{ao:0.3});
}
}
for(let i=0;i<44;i++){const x=cx+(h()-0.5)*30,z=zm+(h()-0.5)*34;gravat(x,z,3+h()*8,Math.max(0,1-Math.abs(x-cx)/15)*6*h());}
for(let i=0;i<5;i++){
const x=cx+(h()-0.5)*26,z=zm+(h()-0.5)*30;
B.piece('opaque',gBoite(),h()<0.4?calcine:'#4a443d',x,3,z,8+h()*10,0.6,5+h()*5,(h()-0.5)*1.2,h()*3,(h()-0.5)*1.2,{ao:0});
B.poutre('metal','#3a2c24',x,1,z,x+(h()-0.5)*14,3+h()*12,z+(h()-0.5)*14,0.7);
}
}
const[tx,tz]=AERO.tour,gFut=K?gBoite():gCyl(8,1,true);
B.boite('opaque',T(),tx-8,0.9,tz-8,tx+8,3.4,tz+8,{ao:0.4});
B.piece('opaque',gFut,'#4a443d',tx,7.4,tz,9,13,9,0.08,0.3,-0.1,{ao:0.4});
B.piece('opaque',gFut,calcine,tx+3,4.6,tz+22,9,16,9,Math.PI/2-0.12,0.2,0.3,{ao:0.3});
B.piece('opaque',gBoite(),'#3d3630',tx+6,4.4,tz+37,15,6,14,0.2,0.5,0.25,{ao:0.4});
for(let i=0;i<26;i++)gravat(tx+(h()-0.5)*30,tz+4+h()*38,2+h()*5);
B.cyl('opaque','#141210',63,0.95,-25,16,0.2,16,{ao:0});
for(const x of[57,69])B.cyl('metal','#2a2420',x,0.9,-27,5.4,2.4+h()*3,12,{ao:0.3,effile:0.9+Math.floor(h()*3)*0.1});
for(let i=0;i<40;i++)gravat((h()-0.5)*2*d,-40+h()*68,1.5+h()*3.5);
eclatsCamp(B,fac,8,d*0.8,1);
return B.construire();
}
function fabriquerCiterne(){
const B=new Bati(31),J=new Bati(),C=new Bati();
B.cyl('opaque','#b6af9e',0,0,0,21,1.2,28,{ao:0});
B.cyl('opaque','#8e8676',0,0,0,22,0.6,28,{ao:0});
const cuves=[[-8,-7],[8,-7],[0,6]];
for(const[x,z]of cuves){
B.cyl('opaque','#ddd8c9',x,1.2,z,6.4,14,22,{ao:0.3});
for(const y of[3,12])B.cyl('opaque','#7fa0b3',x,1.2+y,z,6.55,0.9,22,{ao:0});
B.piece('opaque',gCone(22),'#cfc9b9',x,16.3,z,13,2.2,13,0,0,0,{ao:0});
C.cyl('couvercle','#5fc2ff',x,17.1,z,1.9,0.5,12,{ao:0});
B.poutre('metal','#6f7a80',x,3.2,z,0,3.2,-2.6,1.1);
}
B.cyl('metal','#6f7a80',0,1.2,-2.6,1.4,6,10);
B.piece('metal',gTore(),'#d23a2a',0,7.6,-2.6,3.6,3.6,3.6,0,0,0,{ao:0});
B.cyl('metal','#3a3f43',0,7.2,-2.6,0.3,0.8,6);
for(const dx of[-1,1])B.boite('metal','#5c6469',-8+dx-0.15,1.2,-0.45,-8+dx+0.15,16,-0.15,{ao:0});
for(let y=2.5;y<16;y+=1.6)B.boite('metal','#5c6469',-9,y,-0.4,-7,y+0.2,-0.2,{ao:0});
B.boite('metal','#7c8a8f',12,1.2,4,17,5,9);B.cylH('metal','#5a6468',10,3,6.5,0.7,5,'x',8);
B.boite('opaque','#24282b',-11,1.2,14.3,11,2,18,{ao:0});
J.boite('jauge','#3fb4ff',0,0,0,1,0.5,2.9,{ao:0});
return{statique:B.construire(),jauge:J.construire().jauge,couvercles:C.construire().couvercle};
}
function fabriquerDecombres(taille,fac,graine,type){
if(type==='aeroport'||type==='baseFurtive')return decombresAeroport(new Bati(graine),fac);
const B=new Bati(graine),t=taille*TUILE,d=t/2-6,h=B.h,F=infoFaction(fac);
const k1=taille===1;
const calcine='#'+new THREE.Color(F.fonce).multiplyScalar(0.5).getHexString();
const teintes=['#2c2723','#3d3630','#4f463d','#5f564c','#383430'];
B.boite('opaque','#2f2a25',-d-3,0,-d-3,d+3,1.1,d+3,{ao:0});
for(const cote of[0,1,2,3])for(let k=-d;k<d;k+=7+h()*5){
if(h()<0.3)continue;
const hh=2+h()*h()*(taille===3?16:k1?5:10),l=(k1?3:4)+h()*(k1?3:6),ep=1.6;
const x=cote<2?k+l/2:(cote===2?-d:d),z=cote<2?(cote===0?-d:d):k+l/2;
B.boiteC('opaque',teintes[Math.floor(h()*5)],x,1.1+hh/2,z,cote<2?l:ep,hh,cote<2?ep:l,(h()-0.5)*0.2);
}
const n=taille===3?120:k1?26:65;
for(let i=0;i<n;i++){
const r=Math.sqrt(h())*d*0.95,a=h()*Math.PI*2,s=(k1?2:3)+h()*(taille===3?10:k1?4:7);
const col=h()<0.1?calcine:teintes[Math.floor(h()*5)];
const tas=(1-r/d)*(taille===3?9:k1?3:6);
B.piece('opaque',gCaillou(),col,Math.cos(a)*r,1+s*0.2+tas*h(),Math.sin(a)*r,s,s*(0.5+h()*0.5),s*(0.7+h()*0.6),h()*3,h()*3,h()*3,{ao:0.4});
}
const kp=k1?0.5:1;
for(let i=0;i<(taille===3?10:k1?3:6);i++){
const x=(h()-0.5)*d*1.6,z=(h()-0.5)*d*1.6;
B.piece('opaque',gBoite(),h()<0.4?calcine:'#4a443d',x,3*kp,z,(8+h()*10)*kp,0.6,(5+h()*5)*kp,(h()-0.5)*1.2,h()*3,(h()-0.5)*1.2,{ao:0});
B.poutre('metal','#3a2c24',x,1,z,x+(h()-0.5)*14*kp,3+h()*12*kp,z+(h()-0.5)*14*kp,0.7);
}
eclatsCamp(B,fac,taille===3?11:k1?3:7,d,kp);
return B.construire();
}
function eclatsCamp(B,fac,n,d,kp){
const base=facBase(fac);
if(base!=='halden'&&base!=='karsk'&&base!=='iaHostile')return;
const P=palette(fac),h=rng(977+n*31),sale='#'+new THREE.Color(P.accent).multiplyScalar(base==='iaHostile'?0.3:0.8).getHexString();
for(let i=0;i<n;i++){
const x=(h()-0.5)*d*1.5,z=(h()-0.5)*d*1.5;
B.piece('opaque',gBoite(),i%3===2?P.accentF:sale,x,2.2*kp+h()*2,z,(8+h()*8)*kp,0.8,(3.2+h()*2.4)*kp,(h()-0.5)*0.9,h()*3,(h()-0.5)*0.9,{ao:0.2});
}
}
const CYCLE_GALERIE={ouvert:4,sorti:7.5,dresse:8.5,depart:10.5,ecart:0.6,rabattu:12.5,rentre:16,ferme:19.5};
function berceauGalerie(coque,sombre){
const R=new Bati(0,'metal');
R.boite('metal',sombre,-1.7,-0.5,-1,1.7,0.7,18,{ao:0});
for(const z of[3.5,13]){R.boite('metal',coque,-3.9,0.3,z,3.9,1.2,z+1.4,{ao:0});for(const x of[-3.9,3.2])R.boite('metal',coque,x,1.2,z,x+0.7,4.8,z+1.4,{ao:0});}
R.boite('metal',sombre,-2.8,-0.6,-1.8,2.8,2.4,1.4,{ao:0});
return R;
}
function missileLegerGalerie(P,K){
const corpsM=K?'#6f6d49':'#dfe2e4',pointe=K?P.accentF:'#2f353b';
const rM=K?2.9:2.4,lM=K?25:31,lP=K?6.6:9.4;
const M=new Bati(0,'opaque');
M.cylH('opaque',corpsM,0,0,2+lM/2,rM,lM,'z',14);
M.piece('opaque',gCone(14),pointe,0,0,2+lM+lP/2,2*rM,lP,2*rM,Math.PI/2,0,0,{ao:0});
M.cylH('opaque',P.accent,0,0,2+lM*0.82,rM+0.12,2.6,'z',14);
if(!K)M.cylH('opaque',P.accent,0,0,2+lM*0.66,rM+0.12,1,'z',14);
M.cylH('opaque','#2a2d30',0,0,8,rM+0.12,1.4,'z',14);
M.cylH('opaque','#18191a',0,0,1.1,rM*0.72,1.8,'z',10);
const e=rM+1.1;
for(const[x,y,sx,sy]of[[e,0,3.4,0.35],[-e,0,3.4,0.35],[0,e,0.35,3.4],[0,-e,0.35,3.4]])M.piece('opaque',gBoite(),pointe,x,y,4.8,sx,sy,5.4,0,0,0,{ao:0});
return M;
}
function missileLourdGalerie(P,K){
const corpsM=K?'#6f6d49':'#dfe2e4',pointe=K?P.accentF:'#2f353b';
const G=new Bati(0,'opaque');
const rG=K?4.6:4.1,yG=3.6;
const cyG=(coul,za,zb,r,k)=>G.piece('opaque',gCyl(16,k||1),coul,0,0,(za+zb)/2,2*r,zb-za,2*r,Math.PI/2,0,0,{ao:0});
cyG('#18191a',-1,0.6,rG*0.7);
let lG;
if(K){
cyG(corpsM,0.5,26,rG);cyG('#2a2d30',6.5,8,rG+0.12);
cyG(P.ligne,19.4,20.6,rG+0.12);cyG(P.accent,21.2,25.2,rG+0.14);
cyG(P.accentF,26,27.2,rG+0.1);
G.piece('opaque',gCone(16),P.accent,0,0,27.2+4.6,2*rG,9.2,2*rG,Math.PI/2,0,0,{ao:0});
lG=36.4;
}else{
cyG(corpsM,0.5,20,rG);cyG('#2a2d30',5.6,7,rG+0.12);
cyG(P.accent,13,16.2,rG+0.12);cyG(P.accent,17.4,18.4,rG+0.12);
cyG('#2a2d30',20,21.4,rG+0.15);
cyG(corpsM,21.4,33,rG,0.82);cyG(P.accent,28.6,30.4,rG*0.88+0.1,0.97);
G.piece('opaque',gCone(16),pointe,0,0,33+6,2*rG*0.82,12,2*rG*0.82,Math.PI/2,0,0,{ao:0});
lG=45;
}
const eG=rG+(K?1.15:1.3),lA=K?2.3:2.6;
for(let k=0;k<4;k++){
const a=Math.PI/4+k*Math.PI/2;
G.piece('opaque',gBoite(),K?P.accentF:pointe,Math.cos(a)*eG,Math.sin(a)*eG,4.4,lA,0.5,7.2,0,0,a,{ao:0});
}
return{G,lG,yG};
}
const TRAPPE={entrouvert:0.03,courbe:'vive'};
const TRAPPES={
halden:{tx:12.5,tz:16,axe:'z',mx:28,mz:21,sx:32,sz:36},
karsk:{tx:24,tz:15,axe:'x',mx:28,mz:32,sx:36,sz:36},
};
const T_DALLE=1.4,T_MARGELLE=2.6,T_FOND=1.5,T_PROFONDEUR=58,T_PIVOT=3,T_ECH=0.9;
function vantail(c,w,lz,coul){
const V=new Bati(0,'metal'),xa=-c*0.15,xj=-c*(w-0.25),x0=Math.min(xa,xj),x1=Math.max(xa,xj);
const rg=(u,v)=>[Math.min(u,v),Math.max(u,v)];
V.boite('metal',coul.base,x0,-0.9,-lz,x1,0,lz,{ao:0.15});
for(const[za,zb]of[[-lz+1.2,-1],[1,lz-1.2]])V.boite('metal',coul.panneau,x0+1,0,za,x1-1,0.18,zb,{ao:0.1});
for(const f of[-0.53,0.53])V.boite('metal',coul.accent,x0+0.6,0.18,f*lz-1.1,x1-0.6,0.26,f*lz+1.1,{ao:0});
const[ja,jb]=rg(xj,xj+c*0.9);
V.boite('metal','#1c1e20',ja,0,-lz,jb,0.3,lz,{ao:0});
const nr=Math.max(3,Math.round(2*lz/6));
for(let i=0;i<nr;i++){const z=-lz+2+i*(2*lz-4)/(nr-1);V.boite('metal',coul.sombre,x0+0.8,-1.4,z-0.4,x1-0.8,-0.9,z+0.4,{ao:0});}
const[ra,rb]=rg(xj+c*0.6,xj+c*1.6);
V.boite('metal',coul.sombre,ra,-1.4,-lz+0.6,rb,-0.9,lz-0.6,{ao:0});
const[ya,yb]=rg(xj,xj+c*0.5);
V.boite('metal','#e8c23a',ya,-1.2,-lz,yb,-0.9,lz,{ao:0});
return V;
}
function tableElevatrice(P,coul,lx,lz){
const C=new Bati(0,'metal'),zP=T_PIVOT;
C.boite('metal',coul.table,-lx,-2.5,-lz,lx,0,lz,{ao:0.2});
C.boite('metal','#3a3f44',-lx+1.2,0,-lz+1.2,lx-1.2,0.1,lz-1.2,{ao:0});
for(const s of[-1,1]){
C.boite('metal','#e8c23a',s*lx-0.6,0,-lz,s*lx+0.6,0.14,lz,{ao:0});
C.boite('metal','#e8c23a',-lx,0,s*lz-0.6,lx,0.14,s*lz+0.6,{ao:0});
}
for(const x of[-3.9,3.9])C.boite('metal',coul.sombre,x-0.7,0,zP-1.8,x+0.7,3.6,zP+1.8,{ao:0});
C.piece('metal',gBoite(),coul.sombre,0,1.6,Math.min(lz-3,zP+10),9,0.6,4,0.7,0,0,{ao:0});
C.boite('metal',P.accent,-lx,-1.6,-lz-0.05,lx,-0.9,lz+0.05,{ao:0});
return C;
}
function galerieTrappe(m,P,K){
const B=m.statique,D=TRAPPES[K?'karsk':'halden'],tx=D.tx,tz=D.tz,yD=T_DALLE,yM=T_MARGELLE;
const coul=K?{beton:'#9b9583',beton2:'#8b8574',base:P.oliveF,panneau:P.olive,sombre:'#3a3a30',table:P.oliveF,accent:P.accent}
:{beton:'#a29c89',beton2:'#928c7a',base:'#6c7177',panneau:'#80868c',sombre:P.acierF,table:P.panneau2,accent:P.accent};
B.boite('opaque',coul.beton,-D.sx,-8,-D.sz,D.sx,yD,D.sz,{ao:0.3,varia:0.04});
for(const s of[-1,1]){
B.boite('opaque',P.accent,s*(D.sx-1.4)-0.9,yD,-D.sz,s*(D.sx-1.4)+0.9,yD+0.06,D.sz,{ao:0});
B.boite('opaque',P.accent,-D.sx,yD,s*(D.sz-1.4)-0.9,D.sx,yD+0.06,s*(D.sz-1.4)+0.9,{ao:0});
}
B.boite('opaque',coul.beton2,-D.mx,yD,-D.mz,D.mx,yM,-tz,{ao:0.2});
B.boite('opaque',coul.beton2,-D.mx,yD,tz,D.mx,yM,D.mz,{ao:0.2});
for(const s of[-1,1])B.boite('opaque',coul.beton2,s*tx,yD,-tz,s*D.mx,yM,tz,{ao:0.2});
B.boite('opaque','#0b0c0d',-tx,-8,-tz,tx,T_FOND,tz,{ao:0});
B.boite('opaque','#24272a',-tx,T_FOND,-tz,tx,yM-0.02,-tz+0.35,{ao:0});
B.boite('opaque','#24272a',-tx,T_FOND,tz-0.35,tx,yM-0.02,tz,{ao:0});
for(const s of[-1,1])B.boite('opaque','#24272a',s*(tx-0.35),T_FOND,-tz,s*tx,yM-0.02,tz,{ao:0});
if(D.axe==='z'){
for(const s of[-1,1])B.decal(0,yM+0.03,s*(tz+2.3),2*tx+6,4,R_DANGER);
for(const s of[-1,1])for(const z of[-11,0,11])B.cylH('metal',coul.sombre,s*tx,yM,z,0.5,5,'z',8,{ao:0});
}else{
for(const s of[-1,1])B.decal(s*(tx+2.3),yM+0.03,0,2*tz+6,4,R_DANGER,Math.PI/2);
for(const s of[-1,1])for(const x of[-18,-6,6,18])B.cylH('metal',coul.sombre,x,yM,s*tz,0.5,5,'x',8,{ao:0});
}
const grille=(x,z,long)=>{
const a=long?4.5:2.5,c=long?2.5:4.5;
B.boite('metal',coul.sombre,x-a,yD,z-c,x+a,yD+0.5,z+c,{ao:0});
for(let k=0;k<4;k++){
const o=-1.7+k*1.15;
if(long)B.boite('metal',P.acier,x-3.8,yD+0.5,z+o-0.25,x+3.8,yD+0.75,z+o+0.25,{ao:0});
else B.boite('metal',P.acier,x+o-0.25,yD+0.5,z-3.8,x+o+0.25,yD+0.75,z+3.8,{ao:0});
}
};
if(K){B.decal(-32,yD+0.08,24,6.5,6.5,R_EMBLEME);grille(32,-14,false);grille(32,14,false);}
else{B.decal(-19,yD+0.08,28,9,9,R_EMBLEME);grille(-17,-29,true);grille(17,-29,true);}
m.corps=[-D.sx,-D.sz,D.sx,D.sz,4];
m.points=[[0,3,0],[-D.sx*0.6,3,-D.sz*0.75],[D.sx*0.6,3,D.sz*0.75]];
for(const s of[-1,1]){
if(D.axe==='z')m.anims.push({type:'galerie',role:'vantail',cote:s,rotY:0,x:s*tx,y:yM,z:0,bati:vantail(s,tx,tz-0.4,coul)});
else m.anims.push({type:'galerie',role:'vantail',cote:-s,rotY:Math.PI/2,x:0,y:yM,z:s*tz,bati:vantail(-s,tz,tx-0.4,coul)});
}
const cL=K?16.9:21.3,cG=K?17.7:22,tables=[];
const table=(x,rang,charge,lx,lz)=>{
const en={x:0,y:2.4,z:T_PIVOT,bati:berceauGalerie(K?P.olive:P.panneau,coul.sombre)};
if(charge!=='lourd')en.eclair={x:0,y:3.9,z:0,centre:cL,bati:missileLegerGalerie(P,K)};
if(charge!=='leger'){const L=missileLourdGalerie(P,K);en.lourd={x:0,y:L.yG,z:0,centre:cG,bati:L.G};}
m.anims.push({type:'galerie',role:'table',rang,charge,x,y:yM+0.2,z:0,course:T_PROFONDEUR,levee:1.36,
bati:tableElevatrice(P,coul,lx,lz),enfant:en});
tables.push({x:x*T_ECH,lx:lx*T_ECH,lz:lz*T_ECH,rang,charge});
};
if(K){table(-12,0,'leger',11.3,tz-0.7);table(12,1,'leger',11.3,tz-0.7);table(0,0,'lourd',11.3,tz-0.7);}
else table(0,0,'mixte',tx-0.7,tz-0.7);
reduireModele(m,T_ECH);
m.trappe={tx:tx*T_ECH,tz:tz*T_ECH,axe:D.axe,margelle:yM*T_ECH,tables};
}
function galerieHalden(m,P){galerieTrappe(m,P,false);}
function galerieKarsk(m,P){galerieTrappe(m,P,true);}
function reduireBati(B,k){for(const c in B.canaux){const p=B.canaux[c].p;for(let i=0;i<p.length;i++)p[i]*=k;}}
function reduireModele(m,k){
reduireBati(m.statique,k);
m.corps=m.corps.map(v=>v*k);m.points=m.points.map(p=>p.map(v=>v*k));m.cheminees=m.cheminees.map(p=>p.map(v=>v*k));
for(const a of m.anims){
a.x*=k;a.y*=k;a.z*=k;if(a.course)a.course*=k;if(a.bati)reduireBati(a.bati,k);
const e=a.enfant;
if(!e)continue;
e.x*=k;e.y*=k;e.z*=k;if(e.bati)reduireBati(e.bati,k);
if(e.eclair){e.eclair.x*=k;e.eclair.y*=k;e.eclair.z*=k;if(e.eclair.centre)e.eclair.centre*=k;if(e.eclair.bati)reduireBati(e.eclair.bati,k);}
if(e.lourd){e.lourd.x*=k;e.lourd.y*=k;e.lourd.z*=k;if(e.lourd.centre)e.lourd.centre*=k;if(e.lourd.bati)reduireBati(e.lourd.bati,k);}
}
}
function lissG(a,b,t){const k=Math.max(0,Math.min(1,(t-a)/(b-a)));return k*k*(3-2*k);}
const FUSEE={pret:9,fumee:7,decollage:4,hauteur:1300};
function poseFusee(sat,temps,sortie){
const p=sortie||{};
p.etages=p.etages||[0,0,0];
p.etages[0]=p.etages[1]=p.etages[2]=0;p.hauteur=0;p.echelle=1;p.fumee=false;p.vol=0;
if(!sat||!(sat.fab>0)||!(temps>0))return p;
const reste=Math.max(0,Math.min(temps,+sat.fabT||0)),duree=Math.max(1,temps-FUSEE.pret);
const k=Math.min(1,(temps-reste)/duree)*3;
for(let i=0;i<3;i++)p.etages[i]=Math.max(0,Math.min(1,k-i));
p.fumee=reste<=FUSEE.fumee;
if(reste<FUSEE.decollage){
const u=(FUSEE.decollage-reste)/FUSEE.decollage;
p.vol=u;p.hauteur=FUSEE.hauteur*u*u;p.echelle=u>0.9?Math.max(0.001,1-(u-0.9)/0.1):1;
}
return p;
}
const _poseF={};
function poseTrappe(galT,galN,sortie){
const g=sortie||{},C=CYCLE_GALERIE,e=TRAPPE.entrouvert;
g.n=typeof galN==='number'?galN:9;
if(!Number.isFinite(galT)){g.ouverte=false;g.t=-1;g.vantaux=0;g.table=0;return g;}
const t=Math.max(0,galT);
let v;
if(TRAPPE.courbe==='lisse')v=lissG(0,C.ouvert,t)-lissG(C.rentre,C.ferme,t);
else if(t<C.ouvert){const k=t/C.ouvert;v=1-(1-k)*(1-k);}
else if(t<C.rentre)v=1;
else{const k=Math.min(1,(t-C.rentre)/(C.ferme-C.rentre));v=1-k*k;}
g.ouverte=true;g.t=t;
g.vantaux=e+(1-e)*v;
g.table=lissG(C.ouvert,C.dresse,t)-lissG(C.rabattu,C.rentre,t);
return g;
}
const _poseT={};
function departGalerie(type,fac,rang,lourd){
const m=modele(type,fac);
let d=null;
for(const a of m.anims)if(a.type==='galerie'&&a.role==='table'){
if(lourd?a.charge!=='leger':a.charge!=='lourd'&&a.rang===(rang||0)){d=a;break;}
}
if(!d||!d.enfant)return null;
const e=d.enfant,E=lourd?e.lourd:e.eclair;
if(!E)return null;
const th=lourd?Math.PI/2:d.levee,y0=E.y,z0=-(E.z+(E.centre||0));
return{x:d.x+e.x-E.x,y:d.y+e.y+y0*Math.cos(th)-z0*Math.sin(th),z:d.z+e.z+y0*Math.sin(th)+z0*Math.cos(th)};
}
const CYCLE_INTERCEPTION={pointe:0.7,depart:0.8,vol:0.45,tenu:3.2,repos:4.5};
const _poseL={levee:0,vol:0,parti:false};
function poseLanceur(t){
const g=_poseL,C=CYCLE_INTERCEPTION;
if(!Number.isFinite(t)||t<0||t>=C.repos){g.levee=g.vol=0;g.parti=false;return g;}
g.levee=lissG(0,C.pointe,t)-lissG(C.tenu,C.repos,t);
g.vol=Math.max(0,Math.min(1,(t-C.depart)/C.vol));
g.parti=t>=C.depart+C.vol;
return g;
}
function intercepteur(r,long,xn,dn,hn,lf,corps,coiffe,aile,env){
const M=new Bati(0);
M.piece('opaque',gCone(12),coiffe,xn,0,0,dn,hn,dn,0,0,-Math.PI/2,{ao:0});
const xc=xn-hn/2,xq=xc-long;
M.cylH('opaque',corps,(xc+xq)/2,0,0,r,long,'x',12);
M.cylH('opaque','#22262a',xq+0.5,0,0,r+0.06,1,'x',12);
for(const[y,z,sy,sz]of[[1,0,env,0.22],[-1,0,env,0.22],[0,1,0.22,env],[0,-1,0.22,env]])
M.boiteC('opaque',aile,xq+1.7,y*(r+env/2),z*(r+env/2),2.8,sy,sz,0,{ao:0});
M.piece('emis',gCone(8),'#fff0c0',xq-lf*0.25,0,0,2.3*r,lf*0.5,2.3*r,0,0,Math.PI/2,{ao:0});
M.piece('emis',gCone(8),'#ff9a3a',xq-lf*0.6,0,0,1.9*r,lf*0.8,1.9*r,0,0,Math.PI/2,{ao:0});
return M;
}
function parasol(m,P,K){
const B=m.statique,h0=1.5;
const beton=K?P.beton:'#b4b0a4',beton2=K?P.beton2:'#98958a';
const coque=K?P.olive:P.panneau,coque2=K?P.oliveF:P.panneau2,sombre=K?'#3a3a30':P.acierF;
const acier=K?'#4a4a3a':P.acier,noir=K?'#15150f':'#1b2024';
dalle(B,P,37,h0);
const rp=25,hp=K?2.6:3.1,ys=hp+0.05;
if(K)B.cyl('opaque',beton,0,h0,0,rp,hp-h0,8,{plat:true,effile:0.95,ao:0.35});
else{
B.cyl('opaque',beton2,0,h0,0,rp,0.8,32,{ao:0.3});
B.cyl('emis',P.accent,0,h0+0.8,0,rp-0.2,0.35,32,{ao:0});
B.cyl('opaque',beton,0,h0+1.15,0,rp-0.6,hp-h0-1.15,32,{ao:0});
}
const rs=K?rp*0.95-1.4:rp-2.2,ta=K?'#958d75':'#d6d4cc',tb=melange(P.accent,K?'#8a826d':'#c2c1b9',K?0.45:0.36);
for(let k=0;k<8;k++){
const a0=k*Math.PI/4,a1=a0+Math.PI/4,c0=Math.cos(a0),s0=Math.sin(a0);
B.tri('opaque',k%2?ta:tb,[0,ys,0],[Math.cos(a1)*rs,ys,Math.sin(a1)*rs],[c0*rs,ys,s0*rs]);
B.boiteC('opaque',K?P.accent:P.ligne,c0*(rs+12)/2,ys+0.05,s0*(rs+12)/2,rs-12,0.1,K?1.2:0.9,-a0,{ao:0});
B.boiteC('opaque',K?P.ligne:P.accent,c0*(rs-0.9),ys+0.07,s0*(rs-0.9),1.8,0.14,K?2.6:2.2,-a0,{ao:0});
}
if(!K){
B.boite('opaque',P.panneau,-35,h0,-35,-20,9.4,-24.5);
B.boite('vitre',P.vitre,-33.6,5.4,-24.5,-24.6,8,-24.2);
B.boite('vitre',P.vitre,-20,5.4,-33.4,-19.7,8,-27);
B.boite('metal',P.acier,-23.6,h0,-24.5,-20.8,7.4,-24.25,{ao:0});
B.boite('opaque',P.toit,-35.5,9.4,-35.5,-19.5,10,-24,{ao:0});
B.boite('opaque',P.accent,-35.5,10,-25.6,-19.5,10.25,-24,{ao:0});
B.decal(-29.5,10.08,-31,7.5,7.5,R_EMBLEME);
B.cyl('metal',P.acierC,-21.5,10,-33.5,0.28,7,6,{ao:0});
B.boite('metal','#b9c0c4',-34,10,-34.5,-31,11.6,-32);
B.poutre('metal',P.acierF,-21,h0+0.35,-24,-15.5,h0+0.35,-18,1.3);
B.boite('opaque',P.panneau2,21,h0,-35,35,7.6,-26.5);
B.boite('opaque',P.toit,20.7,7.6,-35.3,35.3,8.1,-26.2,{ao:0});
for(let x=22.5;x<33;x+=2.3)B.boite('metal',P.acierC,x,3,-26.5,x+1.3,6.6,-26.2,{ao:0});
B.boite('emis','#7dff9a',33.2,6.7,-26.5,34.4,7.1,-26.3,{ao:0});
B.cyl('metal',P.acierF,31.5,8.1,-32,0.9,3.4,8);B.cyl('metal','#2a2f33',31.5,11.5,-32,1.15,0.4,8,{ao:0});
B.poutre('metal',P.acierF,22,h0+0.35,-26,16,h0+0.35,-19.5,1.3);
B.boite('metal',P.acierF,-35.6,h0,24.4,-21.4,h0+0.7,35.1,{ao:0});
for(const[z,y]of[[25,h0+0.7],[30.2,h0+0.7],[27.6,h0+4.9]]){
B.boite('opaque',P.panneau,-35,y,z,-22,y+4.2,z+4.4,{ao:0.15});
B.boite('opaque',P.accent,-22,y+0.3,z+0.3,-21.75,y+3.9,z+4.1,{ao:0});
B.boite('opaque',P.accent,-30.5,y+4.2,z,-28.5,y+4.3,z+4.4,{ao:0});
}
B.decal(28,h0+0.06,30.5,14,3.5,R_DANGER);
lampadaire(B,32.5,23,13,P.lumiere,P.acierC,h0);
for(const[x,z]of[[21.5,34.6],[34.6,34.6]])B.boite('opaque','#d2cfc6',x-0.8,h0,z-0.8,x+0.8,h0+1.9,z+0.8,{ao:0.2});
}else{
B.boite('opaque',P.beton2,-35,h0,-35,-21,6.6,-25,{ao:0.35});
B.boite('opaque',noir,-33,4.3,-25,-23,5.5,-24.85,{ao:0});
B.boite('opaque',noir,-21,4.3,-33,-20.85,5.5,-27,{ao:0});
B.boite('opaque',P.accent,-35.1,5.9,-25.12,-20.88,6.6,-24.9,{ao:0});
toleOndulee(B,'metal',P.tole,P.tole2,-36,-36,-20,-24,6.6);
sacs(B,-36,-22.8,-24.5,-22.8,2,h0);
B.cyl('metal',sombre,-22.5,7.4,-33,0.3,8,6,{ao:0});
for(const[dx,dz]of[[2.4,1],[-3,2.6],[-1,-2.6]])B.poutre('metal','#2a2a24',-22.5,14.8,-33,-22.5+dx,7.5,-33+dz,0.14);
caisse(B,25,h0,-31,3.2,P.olive,0.1);caisse(B,30.5,h0,-30,3,P.olive,-0.15);caisse(B,27.5,h0,-27,2.6,P.bois,0.3);
for(const[x,z]of[[21,-35],[35,-35],[21,-24.5],[35,-24.5]])B.cyl('opaque',P.bois,x,h0,z,0.35,6.2,6,{ao:0.2});
B.nappe('filet',20.4,-35.6,35.6,-23.9,6,5,(x,z)=>h0+6.3+Math.sin(x*0.9)*0.4+Math.cos(z*0.8)*0.4-(Math.abs(x-28)>7||z<-35||z>-24.5?1.3:0),FILET);
for(const x of[-33,-24.5])B.boite('opaque',P.bois,x-0.5,h0,24.5,x+0.5,h0+1.6,35.2,{ao:0.2});
for(const z of[27,32.6]){
B.cylH('opaque',P.olive,-28.5,h0+4.35,z,2.75,15,'x',12);
B.cylH('opaque',P.accent,-22.4,h0+4.35,z,2.9,1.4,'x',12);
B.cylH('metal',noir,-20.95,h0+4.35,z,2.3,0.2,'x',12);
}
fut(B,31,h0,31,P.olive);fut(B,33.6,h0,28.4,P.rouille);fut(B,28.2,h0,32.8,P.olive);
caisse(B,23.5,h0,31.5,2.8,P.olive,0.2);
const rm=rp*0.95-3.2;
for(const k of[3,4,5,6,7,0]){
const a0=k*Math.PI/4+0.08,a1=(k+1)*Math.PI/4-0.08;
sacs(B,Math.cos(a0)*rm,Math.sin(a0)*rm,Math.cos(a1)*rm,Math.sin(a1)*rm,2,hp-0.1);
}
}
m.corps=[-18,-18,18,18,21];
m.points=[[0,16,0],[-28,9,-30],[12,7,10]];
const T=new Bati(0);
T.cyl('metal',acier,0,0,0,12.6,1.2,20,{ao:0});
T.cyl('metal',sombre,0,1.2,0,10.6,0.7,20,{ao:0});
for(const s of[-1,1]){
T.boite('metal',coque,-4.4,1.9,s*9.7,3.8,9.8,s*11.3,{ao:0.15});
T.boite('opaque',P.accent,-4.5,8.5,s*9.65,3.9,9.3,s*11.35,{ao:0});
T.poutre('metal',sombre,-10,2.1,s*10.5,-3.6,8.2,s*10.5,1.2);
T.poutre('metal',sombre,8.5,2.1,s*10.5,3.2,6.6,s*10.5,1);
}
T.boite('metal',coque2,-11.4,1.9,-5.5,-6.4,6,5.5,{ao:0.15});
T.boite('metal',noir,-11.6,2.7,-4.6,-11.4,5.2,4.6,{ao:0});
T.boite('emis',K?'#ffcf7a':'#7dff9a',-6.4,4.8,-4.8,-6.25,5.4,-3.6,{ao:0});
T.boite('metal',sombre,3.6,1.9,-2.2,8.4,3.8,2.2,{ao:0});
const C=new Bati(0);
let ex,ey,ez,M;
if(!K){
C.boite('opaque',coque,-5,-1.5,-9,15.2,10.5,9,{ao:0.12});
C.boite('metal',noir,15.2,-1.2,-8.7,15.45,10.2,8.7,{ao:0});
for(let i=0;i<=4;i++){const z=-8.5+i*4.25;C.boite('opaque',coque2,15.2,-1.5,z-0.32,16.1,10.5,z+0.32,{ao:0});}
for(let j=0;j<=3;j++){const y=-1.5+j*4;C.boite('opaque',coque2,15.2,Math.max(-1.5,y-0.32),-9,16.1,Math.min(10.5,y+0.32),9,{ao:0});}
for(let j=0;j<3;j++)for(let i=0;i<4;i++){
if(i===2&&j===1)continue;
C.piece('opaque',gCone(12),P.accent,15.8,0.5+j*4,-6.375+i*4.25,3.3,3,3.3,0,0,-Math.PI/2,{ao:0});
}
for(const x of[-2.2,10.6])C.boite('metal',coque2,x-0.35,-1.75,-9.25,x+0.35,10.75,9.25,{ao:0});
C.boite('opaque',P.accent,2.6,-1.56,-9.08,6.2,10.58,9.08,{ao:0});
C.boite('metal',noir,-5.3,-0.4,-8,-5,9.4,8,{ao:0});
for(let y=1;y<9.4;y+=2.1)C.boite('metal',coque2,-5.55,y-0.3,-8,-5.3,y+0.3,8,{ao:0});
ex=15.5;ey=4.5;ez=2.125;
M=intercepteur(1.4,9,0.3,3.3,3,9.8,'#eef0f1',P.accent,'#2f353b',1.2);
}else{
const tz=[-5.9,0,5.9],ty=[1.5,7.4],rt=2.75;
C.boite('metal',sombre,-5,-2,-8.8,14.6,-1.1,8.8,{ao:0});
for(let j=0;j<2;j++)for(let i=0;i<3;i++){
const y=ty[j],z=tz[i];
C.cylH('opaque',coque,5.25,y,z,rt,20.5,'x',14);
C.cylH('opaque',P.accent,12.9,y,z,rt+0.12,1.8,'x',14);
C.cylH('metal',noir,15.45,y,z,rt-0.4,0.25,'x',14);
C.cylH('metal',coque2,-5.2,y,z,rt-0.7,0.5,'x',10);
if(!(i===2&&j===1))C.piece('opaque',gCone(12),P.accent,15.9,y,z,4.5,3.2,4.5,0,0,-Math.PI/2,{ao:0});
}
for(const x of[-1.6,9.4]){
for(const s of[-1,1])C.boite('metal',coque2,x-0.5,-2,s*8.65,x+0.5,10.8,s*9.35,{ao:0});
C.boite('metal',coque2,x-0.5,10.15,-9.35,x+0.5,10.8,9.35,{ao:0});
C.boite('metal',coque2,x-0.5,4.1,-8.7,x+0.5,4.8,8.7,{ao:0});
}
ex=15.5;ey=7.4;ez=5.9;
M=intercepteur(1.85,8.5,0.4,4.5,3.2,10.2,'#7a7852',P.accent,P.accentF,0.7);
}
for(const s of[-1,1])C.cylH('metal',sombre,0,0,s*9.45,2.3,0.6,'z',12);
C.boite('metal',sombre,5.5,-2.6,-2,9,-1.5,2,{ao:0});
const kL=1.25;
for(const X of[T,C,M])reduireBati(X,kL);
m.anims.push({type:'lanceur',x:0,y:hp,z:0,bati:T,elevRepos:0.66,elevTir:1.08,course:(K?60:70)*kL,hMax:hp+(8.2+20)*kL,
enfant:{x:0,y:8.2*kL,z:0,bati:C,eclair:{x:ex*kL,y:ey*kL,z:ez*kL,bati:M}}});
}
function parasolHalden(m,P){parasol(m,P,false);}
function parasolKarsk(m,P){parasol(m,P,true);}
function radarVeille(m,P,K){
const B=m.statique,h0=1.5,sombre=K?'#3a3a30':P.acierF;
dalle(B,P,17,h0);
const R=new Bati(0);
let mx,mz,hm;
if(!K){
mx=-2;mz=-6;hm=20.5;
B.boite('opaque',P.panneau,-13,h0,-13.5,9,8,-1.5,{ao:0.25});
B.boite('opaque',P.toit,-13.4,8,-13.9,9.4,8.5,-1.1,{ao:0});
B.boite('opaque',P.accent,-13.4,8.5,-2.7,9.4,8.75,-1.1,{ao:0});
B.boite('emis',P.lumiere,-12,6.5,-1.5,3,7,-1.3,{ao:0});
B.boite('metal',P.acier,4.5,h0,-1.5,7.7,6.8,-1.25,{ao:0});
B.boite('metal','#b9c0c4',4.4,8.5,-12.6,8.4,10.3,-9.2);
B.boiteC('feux','#ff3626',6.4,10.8,-10.9,1,1,1);
B.decal(-9,8.56,-8.4,6,6,R_EMBLEME);
B.cyl('metal',sombre,mx,8.5,mz,2.3,1,10,{ao:0});
B.cyl('metal',P.acierC,mx,9.5,mz,0.85,hm-9.5,8,{ao:0});
for(let k=0;k<3;k++){const a=k*2.094+0.5;B.poutre('metal',P.acier,mx+Math.cos(a)*4.6,8.6,mz+Math.sin(a)*4.6,mx,15.5,mz,0.4);}
B.boite('metal','#d7dcdf',-13,h0,6,-7.5,6.4,11.5);
B.boite('emis','#7dff9a',-12.2,5,11.5,-11.2,5.6,11.65,{ao:0});
B.boite('metal',P.acierF,-11,h0+0.05,-1.5,-9.6,h0+0.6,6,{ao:0});
for(const[x,z]of[[14,14],[14,-14],[2,14]])B.boite('opaque','#d2cfc6',x-0.8,h0,z-0.8,x+0.8,h0+1.9,z+0.8,{ao:0.2});
m.corps=[-13,-13.5,9,-1.5,9];
const t=0.2,ct=Math.cos(t),st=Math.sin(t),px=1.7,py=6.2;
R.cyl('metal',sombre,0,0,0,1.7,1.3,10,{ao:0});
R.boite('metal',sombre,-1.3,1.3,-1.7,1.1,5,1.7,{ao:0});
R.boite('metal',P.acier,-3.4,3,-3.4,-0.6,8,3.4,{ao:0.1});
const hP=10,lP=22;
R.piece('opaque',gBoite(),P.accent,px-0.25*ct,py-0.25*st,0,0.6,hP+1,lP+1,0,0,t,{ao:0});
R.piece('opaque',gBoite(),'#8f9aa3',px+0.1*ct,py+0.1*st,0,0.6,hP,lP,0,0,t,{ao:0});
const nu=7,nv=3,j=0.45,lu=(lP-j*(nu+1))/nu,lv=(hP-j*(nv+1))/nv;
for(let b=0;b<nv;b++)for(let a=0;a<nu;a++){
const z=-lP/2+j+lu/2+a*(lu+j),v=-hP/2+j+lv/2+b*(lv+j);
R.piece('opaque',gBoite(),(a+b)%2?'#eef1f2':'#e2e7ea',px+0.44*ct-v*st,py+0.44*st+v*ct,z,0.14,lv,lu,0,0,t,{ao:0});
}
R.piece('metal',gBoite(),sombre,px-0.62*ct,py-0.62*st,0,0.5,hP+0.2,lP+0.2,0,0,t,{ao:0});
for(const z of[-7.5,0,7.5])R.piece('metal',gBoite(),P.acier,px-1.1*ct,py-1.1*st,z,0.7,hP+0.2,0.8,0,0,t,{ao:0});
R.piece('metal',gBoite(),P.acierC,px-st*(hP/2+1.3),py+ct*(hP/2+1.3),0,0.45,0.45,14,0,0,t,{ao:0});
for(const z of[-5,5])R.piece('metal',gBoite(),P.acierC,px-st*(hP/2+0.8),py+ct*(hP/2+0.8),z,0.3,1.2,0.3,0,0,t,{ao:0});
}else{
mx=3;mz=-5;hm=19.5;
B.boite('opaque',P.beton2,mx-4.6,h0,mz-4.6,mx+4.6,h0+1.1,mz+4.6,{ao:0.3});
treillis(B,'metal',[P.olive,P.olive,P.oliveF,P.accent],mx,mz,h0+1.1,hm-0.6,7.2,3.2,4,0.5);
B.boiteC('metal',sombre,mx,hm-0.3,mz,4.4,0.6,4.4,0,{ao:0});
for(const[x,z]of[[-15,-15],[15,-15],[15,9],[-9,-1]]){
B.poutre('metal','#2a2a24',x,h0+0.8,z,mx,hm-3,mz,0.16);
B.boite('opaque',P.beton2,x-1.1,h0,z-1.1,x+1.1,h0+0.9,z+1.1,{ao:0.2});
}
B.boite('opaque',P.tole,-14.5,h0,3,-4,6.6,12.5,{ao:0.3});
B.boite('opaque',P.accent,-14.6,5.5,12.4,-3.9,6.3,12.6,{ao:0});
B.boite('opaque','#15150f',-11.5,h0,12.5,-8.6,5,12.58,{ao:0});
toleOndulee(B,'metal',P.tole,P.tole2,-15.2,2.4,-3.4,13.1,6.6);
sacs(B,-3,4,-3,13,2,h0);
fut(B,9,h0,11,P.rouille);fut(B,11.8,h0,12.6,P.olive);caisse(B,4.5,h0,12,2.4,P.olive,0.2);
B.poutre('metal','#2a2a24',-4,h0+0.3,6,mx-2.5,h0+1.2,mz+3.5,0.5);
B.decal(9.5,h0+0.06,2.5,6,6,R_EMBLEME);
m.corps=[-6,-10,9,12.5,8];
const F4=38,xr=z=>0.9+z*z/F4,yb=1.8,yt=11;
R.cyl('metal',sombre,0,0,0,1.6,1.2,8,{ao:0});
R.boite('metal',P.oliveF,-1.1,1.2,-1.3,1.1,6,1.3,{ao:0});
R.boite('metal',P.oliveF,-3.6,1.2,-1.6,-1.1,4.2,1.6,{ao:0});
for(let i=-6;i<=6;i++){
const z=i*2,bout=Math.abs(i)===6;
R.boiteC('opaque',bout?P.accent:i%2?P.olive:'#7b7950',xr(z),(yb+yt)/2,z,bout?0.5:0.3,yt-yb,1.25,Math.atan(2*z/F4),{ao:0});
}
for(const[y,c,e]of[[yb,P.accent,0.8],[(yb+yt)/2,P.oliveF,0.5],[yt,P.accent,1]])
for(let i=-6;i<6;i++)R.poutre('opaque',c,xr(i*2)-0.1,y,i*2,xr(i*2+2)-0.1,y,i*2+2,e);
for(const s of[-1,1]){
R.poutre('metal',sombre,xr(4),yb,s*4,9.5,6,0,0.35);
R.poutre('metal',sombre,-1,2.2,s*1,xr(9)-0.3,6.4,s*9,0.4);
}
R.boiteC('opaque',P.accent,9.9,6,0,2,1.8,2.6,0,{ao:0});
}
m.points=[[mx,hm+5,mz],[0,7,4]];
m.anims.push({type:'rotation',vitesse:K?0.8:1.15,x:mx,y:hm,z:mz,bati:R});
}
function radarHalden(m,P){radarVeille(m,P,false);}
function radarKarsk(m,P){radarVeille(m,P,true);}
function zenith(m,P,K){
const B=m.statique,h0=1.5;
const beton=K?P.beton:'#b4b0a4',beton2=K?P.beton2:'#98958a';
const coque=K?P.olive:P.panneau,coque2=K?P.oliveF:P.panneau2,sombre=K?'#3a3a30':P.acierF;
const acier=K?'#4a4a3a':P.acier,noir=K?'#15150f':'#1b2024';
dalle(B,P,37,h0);
const hs=K?6.5:8;
const T=new Bati(0),C=new Bati(0);
let M,el,ex,ey,ez,ox;
T.cyl('metal',sombre,0,0,0,13,1.4,20,{ao:0});
T.cyl('metal',acier,0,1.4,0,11,0.8,20,{ao:0});
if(!K){
B.piece('opaque',gPyr(0.9),beton,0,(h0+hs-1)/2,0,50,hs-1-h0,50,0,0,0,{ao:0.35});
B.boite('emis',P.accent,-22.7,hs-1,-22.7,22.7,hs-0.55,22.7,{ao:0});
B.boite('opaque',beton2,-22.2,hs-0.55,-22.2,22.2,hs,22.2,{ao:0});
for(let i=0;i<4;i++)B.boite('opaque',beton2,-5,h0,22+i*2.2,5,hs-(i+1)*(hs-h0)/5,24.2+i*2.2,{ao:0.2});
for(const[x,z]of[[-17,0],[17,0],[0,-17],[0,17]])B.boiteC('opaque','#e8c23a',x,hs+0.05,z,Math.abs(x)?1:9,0.1,Math.abs(z)?1:9,0,{ao:0});
B.decal(15.5,hs+0.06,15.5,8,8,R_EMBLEME);
treillis(B,'metal',[P.acierC,P.acierC,P.acierC,P.acierC,P.acierC,P.accent],-16.5,-16.5,hs,42,5.2,3.6,6,0.45);
B.boiteC('metal',P.acierF,-16.5,42.3,-16.5,5.4,0.6,5.4,0,{ao:0});
B.boiteC('feux','#ff3626',-16.5,43.4,-16.5,1.4,1.4,1.4);
B.poutre('metal',P.acierF,-15,30,-15,-8.5,30,-8.5,1.4);
for(const z of[-22,-8]){
B.cylH('opaque',P.panneau,31.5,h0+4.2,z,3.6,12,'z',14);
B.cylH('opaque',P.accent,31.5,h0+4.2,z-3,3.72,1.4,'z',14);
for(const dz of[-4,4])B.boite('metal',P.acierF,28.8,h0,z+dz-0.5,34.2,h0+2,z+dz+0.5,{ao:0});
}
B.boite('opaque',P.panneau2,27.5,h0,6,35.5,7,20,{ao:0.25});
for(let z=7.5;z<19;z+=2.4)B.boite('metal',P.acierC,27.2,3,z,27.5,6,z+1.4,{ao:0});
B.boite('opaque',P.toit,27.2,7,5.7,35.8,7.5,20.3,{ao:0});
B.boite('opaque',P.panneau,-35.5,h0,-10,-27.5,8.6,8,{ao:0.25});
B.boite('vitre',P.vitre,-27.5,5.2,-8,-27.2,7.6,6);
B.boite('opaque',P.toit,-35.9,8.6,-10.4,-27.1,9.2,8.4,{ao:0});
B.boite('opaque',P.accent,-28.6,9.2,-10.4,-27.1,9.45,8.4,{ao:0});
lampadaire(B,-31,26,13,P.lumiere,P.acierC,h0);
T.boite('metal',coque2,-9.6,2.2,-9.6,9.6,3.6,9.6,{ao:0.15});
T.boite('opaque',P.accent,-9.7,2.7,-9.7,9.7,3.2,9.7,{ao:0});
const rt=3.7,d=4.3,L=30.5;
for(const y of[-d,d])for(const z of[-d,d]){
C.cylH('opaque',coque,0.5+L/2,y,z,rt,L,'x',16);
C.cylH('opaque',P.accent,25.6,y,z,rt+0.12,2.6,'x',16);
C.cylH('metal',noir,9.4,y,z,rt+0.1,0.9,'x',16);
C.cylH('metal',noir,31.05,y,z,rt-0.4,0.25,'x',16);
if(!(y<0&&z>0))C.piece('opaque',gCone(14),P.accent,32.2,y,z,6.4,4.6,6.4,0,0,-Math.PI/2,{ao:0});
}
for(const x of[4,18.5])C.boite('metal',sombre,x,-8.4,-8.4,x+1.1,8.4,8.4,{ao:0});
C.boite('metal',coque2,0,-1.2,-1.2,30,1.2,1.2,{ao:0});
C.boite('metal',sombre,0,-8.8,-8.8,0.7,8.8,8.8,{ao:0});
el=Math.PI/2;ox=0;ex=31.2;ey=-d;ez=d;
M=intercepteur(2.6,17,1,6.4,4.6,11,'#eef0f1',P.accent,'#2f353b',0.9);
m.corps=[-22,-22,22,22,30];
m.points=[[0,30,0],[-16.5,30,-16.5],[31,8,12]];
}else{
B.cyl('opaque',beton,0,h0,0,27,hs-1-h0,6,{plat:true,effile:0.85,ao:0.35});
B.cyl('opaque',P.accent,0,hs-1,0,23.1,0.6,6,{plat:true,ao:0});
B.cyl('opaque',beton2,0,hs-0.4,0,22.8,0.4,6,{plat:true,ao:0});
for(let k=0;k<6;k++){
const a0=k*Math.PI/3+Math.PI/6+0.1,a1=(k+1)*Math.PI/3+Math.PI/6-0.1,r=20;
if(k===0||k===1)continue;
sacs(B,Math.cos(a0)*r,Math.sin(a0)*r,Math.cos(a1)*r,Math.sin(a1)*r,2,hs-0.1);
}
B.decal(0,hs+0.06,15.5,7,7,R_EMBLEME);
treillis(B,'metal',[P.olive,P.oliveF,P.olive,P.oliveF,P.olive,P.accent],12,-13,hs,41,5.6,4,6,0.5);
B.boiteC('metal',sombre,12,41.3,-13,6,0.6,6,0,{ao:0});
B.boiteC('feux','#ff3626',12,42.3,-13,1.4,1.4,1.4);
B.poutre('metal',sombre,10.5,29,-11.5,4,29,-5,1.3);
B.boite('opaque',P.tole,-36,h0,-14,-27,6.8,2,{ao:0.3});
B.boite('opaque',P.accent,-27.1,5.6,-14.1,-26.9,6.4,2.1,{ao:0});
B.boite('opaque',noir,-27,h0,-8,-26.92,5.2,-5,{ao:0});
toleOndulee(B,'metal',P.tole,P.tole2,-36.6,-14.6,-26.4,2.6,6.8);
sacs(B,-36,4,-27,4,2,h0);
B.boite('metal',sombre,28,h0+1.2,-16,35,h0+2,6,{ao:0});
for(const z of[-12,2])for(const x of[28.6,34.4])B.piece('opaque',gCyl(10,1),'#1e1f20',x,h0+1.3,z,2.6,1,2.6,0,0,Math.PI/2,{ao:0});
B.cylH('opaque','#7a7852',31.5,h0+4.9,-6,2.9,17,'z',14);
B.piece('opaque',gCone(14),P.accent,31.5,h0+4.9,5,6,5,6,Math.PI/2,0,0,{ao:0});
fut(B,30,h0,14,P.olive);fut(B,33,h0,16.4,P.rouille);caisse(B,30.5,h0,21,3,P.olive,0.2);
T.boite('metal',coque2,-10,2.2,-11.5,6,3.4,11.5,{ao:0.15});
T.boite('opaque',P.accent,-10.1,2.6,-11.6,6.1,3,11.6,{ao:0});
el=1.45;ox=-2;
const ce=Math.cos(el),se=Math.sin(el),ax=ox+22*ce-4.6*se,ay=3.4+22*se+4.6*ce;
for(const s of[-1,1]){T.poutre('metal',sombre,-10.5,2,s*9,ax,ay,s*9,1);T.poutre('metal',sombre,-10.5,2,s*9,ox+10.5*ce-4.6*se,3.4+10.5*se+4.6*ce,s*9,0.7);}
const rt=3.9,tz=[-8.3,0,8.3],L=32;
for(const z of tz){
C.cylH('opaque',coque,0.5+L/2,0,z,rt,L,'x',16);
C.cylH('opaque',P.accent,L-4.7,0,z,rt+0.12,2.6,'x',16);
C.cylH('metal',noir,8.6,0,z,rt+0.1,0.9,'x',16);
C.cylH('metal',noir,L+0.55,0,z,rt-0.4,0.25,'x',16);
if(z!==tz[2])C.piece('opaque',gCone(14),P.accent,L+1.8,0,z,6.8,4.8,6.8,0,0,-Math.PI/2,{ao:0});
}
for(const s of[-1,1])C.boite('metal',coque2,0,3.6,s*10.4-0.6,L-1.5,4.9,s*10.4+0.6,{ao:0});
for(const x of[3,10.5,22])C.boite('metal',coque2,x,3.2,-12.4,x+1.1,5.2,12.4,{ao:0});
for(const x of[10.5,22])for(const s of[-1,1])C.boite('metal',coque2,x,-4.2,s*12.3-0.35,x+1.1,4,s*12.3+0.35,{ao:0});
C.boite('metal',sombre,-0.3,-4.4,-12.6,0.7,5.2,12.6,{ao:0});
ex=L+0.7;ey=0;ez=tz[2];
M=intercepteur(2.8,17,1.1,6.8,4.8,10,'#7a7852',P.accent,P.accentF,0.8);
m.corps=[-22,-22,22,22,30];
m.points=[[0,30,0],[12,30,-13],[-31,7,-6]];
}
m.anims.push({type:'lanceur',x:0,y:hs,z:0,bati:T,elevRepos:el,elevTir:el,course:DEPART_ZENITH.course,hMax:hs+3.4+38,
enfant:{x:ox,y:3.4,z:0,bati:C,eclair:{x:ex,y:ey,z:ez,bati:M}}});
}
const DEPART_ZENITH={course:130};
function zenithHalden(m,P){zenith(m,P,false);}
function zenithKarsk(m,P){zenith(m,P,true);}
function lanceurSatellites(m,P){
const B=m.statique,h0=1.2,acier='#6b767d',blanc='#e9eae6',beton='#9c9a92',fx=10,fz=4;
dalle(B,P,56,h0);
B.cyl('opaque',beton,fx,h0,fz,17,1.8,8,{ao:0.2});
B.cyl('metal','#3a4146',fx,h0+1.8,fz,7,1.4,12);
B.boite('opaque','#5a5852',fx-4,h0,fz+15,fx+4,h0+0.6,fz+34,{ao:0});
const y0=h0+3.2;
const E1=new Bati(0,'opaque'),E2=new Bati(0,'opaque'),E3=new Bati(0,'opaque');
E1.cyl('opaque',blanc,0,0,0,4.4,15,16,{ao:0.1});
for(const dz of[-6,6]){
E1.cyl('opaque','#d5d7d2',0,0,dz,1.7,15,10,{ao:0.1});
E1.piece('opaque',gCone(10),P.accent,0,16.6,dz,3.4,3.2,3.4,0,0,0,{ao:0});
E1.cyl('opaque','#3a4146',0,-1.4,dz,1.9,1.4,10,{ao:0});
}
E1.cyl('opaque','#3a4146',0,-1.6,0,3.4,1.6,12,{ao:0});
E2.cyl('opaque',blanc,0,0,0,4.4,15,16,{ao:0.1});
E2.cyl('opaque',P.accent,0,2,0,4.5,4,16,{ao:0});
E2.cyl('opaque','#2f3539',0,11.5,0,4.5,0.8,16,{ao:0});
E3.cyl('opaque','#f4f4f0',0,0,0,5.4,8,16,{ao:0});
E3.piece('opaque',gCone(16),'#f4f4f0',0,13,0,10.8,10,10.8,0,0,0,{ao:0});
E3.piece('opaque',gCone(12),P.accent,0,18.6,0,2.4,2.4,2.4,0,0,0,{ao:0});
m.anims.push({type:'fusee',etage:0,x:fx,y:y0,z:fz,bati:E1});
m.anims.push({type:'fusee',etage:1,x:fx,y:y0+15,z:fz,bati:E2});
m.anims.push({type:'fusee',etage:2,x:fx,y:y0+30,z:fz,bati:E3});
const tx=fx-16;
treillis(B,'metal',['#aab4bc','#aab4bc','#aab4bc',P.accent],tx,fz,h0,46,7,5.5,8,0.5);
B.boite('metal','#4e585f',tx-4,46,fz-4,tx+4,46.8,fz+4,{ao:0});
B.boite('emis','#ff5a4a',tx-0.5,46.8,fz-0.5,tx+0.5,48,fz+0.5);
for(const y of[y0+13,y0+31]){
B.boite('metal',acier,tx+2.6,y,fz-1.1,fx-4.2,y+0.5,fz+1.1,{ao:0});
B.boite('metal','#8a959c',tx+2.6,y+0.5,fz-1.1,fx-4.2,y+2.2,fz-0.9,{ao:0});
B.boite('metal','#8a959c',tx+2.6,y+0.5,fz+0.9,fx-4.2,y+2.2,fz+1.1,{ao:0});
}
B.boite('opaque','#d9d6cc',-50,h0,-50,-20,12,-30,{ao:0.2});
B.boite('opaque',P.accent,-50.5,12,-50.5,-19.5,13.2,-29.5,{ao:0});
B.boite('metal','#27333d',-47,6,-29.95,-23,9.6,-29.7,{ao:0});
B.boite('metal','#4e585f',-30,h0,-29.9,-26,5.4,-29.7,{ao:0});
B.poutre('metal',acier,-44,13.2,-44,-44,34,-44,0.7);
B.poutre('metal',acier,-46.5,27,-44,-41.5,27,-44,0.4);
B.poutre('metal',acier,-46,31,-44,-42,31,-44,0.4);
B.boite('emis','#ff5a4a',-44.4,34,-44.4,-43.6,34.9,-43.6);
B.cyl('metal',acier,-27,13.2,-40,0.6,3,8,{ao:0});
B.piece('opaque',gCone(14),'#eceee9',-27,18,-40,8,3.2,8,Math.PI,0,0.35,{ao:0});
B.cyl('opaque','#cfd1cc',38,h0,38,10,14,20,{ao:0.15});
B.cyl('opaque',P.accent,38,h0+9.5,38,10.15,1.8,20,{ao:0});
B.piece('opaque',gCone(20),'#b9bcb7',38,h0+15.3,38,20.4,2.6,20.4,0,0,0,{ao:0});
B.cylH('metal','#c9a23a',24,3,30,0.8,22,'x',10);
B.cylH('metal','#c9a23a',fx+3,3,21,0.8,18,'z',10);
for(const x of[16,24,32])B.boite('opaque','#8f8d86',x-0.6,h0,29.2,x+0.6,2.4,30.8,{ao:0});
B.boite('metal','#7a858c',-46,h0,30,-32,7,40);
B.boite('opaque',P.accent,-46.2,7,29.8,-31.8,7.7,40.2,{ao:0});
B.boite('opaque','#8a7a55',-26,h0,34,-20,5.2,40,{ao:0.2});
m.corps=[-52,-52,50,50,48];
m.points=[[fx,40,fz],[-36,12,-40],[38,15,38]];
}
function teintesCalcul(P){
const K=P.style==='karsk';
return{mur:K?P.beton:P.panneau,mur2:K?P.beton2:P.panneau2,acier:K?P.tole2:P.acier,acierC:K?P.tole:P.acierC,
toit:K?P.oliveF:P.toit,noir:'#2a2f33',eau:'#2f6d8c',blanc:'#eef0f1',iso:'#d9d2c0'};
}
function ventilateur(B,x,y,z,r,coul){
B.cyl('metal',coul,x,y,z,r,1.2,14,{ao:0});
B.cyl('opaque','#2a2f33',x,y+1.2,z,r*0.86,0.2,14,{ao:0});
B.boite('metal','#c9cfd3',x-r*0.75,y+1.4,z-0.35,x+r*0.75,y+1.7,z+0.35,{ao:0});
B.boite('metal','#c9cfd3',x-0.35,y+1.4,z-r*0.75,x+0.35,y+1.7,z+r*0.75,{ao:0});
}
function isolateur(B,x,y,z,coul){for(let i=0;i<3;i++)B.cyl('opaque',coul,x,y+i*1.4,z,1.1,0.9,8,{ao:0});}
function centraleRefroidissement(m,P){
const B=m.statique,h0=1.2,T=teintesCalcul(P);
dalle(B,P,56,h0);
B.boite('opaque',T.mur,-52,h0,-46,-12,30,2,{ao:0.25});
B.boite('opaque',T.toit,-52.4,30,-46.4,-11.6,31.4,2.4,{ao:0});
B.boite('opaque',P.accent,-52.5,24,-46.5,-11.5,27.5,2.5,{ao:0});
B.boite('vitre',P.vitre,-48,9,2,-16,16,2.3);
B.boite('opaque',T.noir,-11.9,h0,-36,-11.6,17,-20,{ao:0});
B.boiteC('opaque','#f2c230',-50,18.5,2.3,3,3,0.3,0,{ao:0});
B.boite('metal',T.acier,-44,31.4,-38,-26,39,-20,{ao:0.2});
ventilateur(B,-18,31.4,-8,4.6,T.acier);
B.cylH('metal',T.acierC,-2,12,-14,1.6,20,'x',10);
B.cylH('metal',T.acierC,-4,7,-2,1.3,16,'x',10);
const tx=24,tz=-12;
B.cyl('opaque',T.eau,tx,h0,tz,32,0.6,28,{ao:0});
B.cyl('opaque',T.noir,tx,h0+0.6,tz,28,4.8,24,{ao:0,effile:0.98});
for(let i=0;i<14;i++){const a=i/14*Math.PI*2;B.poutre('opaque',T.mur2,tx+Math.cos(a)*27.5,h0+0.6,tz+Math.sin(a)*27.5,tx+Math.cos(a)*27.2,h0+5.6,tz+Math.sin(a)*27.2,1.4);}
const y1=h0+5.6;
B.cyl('opaque',T.mur,tx,y1,tz,27.6,40,24,{ao:0.15,effile:0.62});
B.cyl('opaque',T.mur,tx,y1+40,tz,17.1,14,24,{ao:0,effile:1.1});
for(let i=0;i<12;i++){
const a=i/12*Math.PI*2,c=Math.cos(a),s=Math.sin(a);
B.poutre('opaque',T.mur2,tx+c*27.9,y1,tz+s*27.9,tx+c*17.3,y1+40,tz+s*17.3,0.9);
}
B.cyl('opaque',P.accent,tx,y1+52,tz,19.1,3.6,24,{ao:0});
B.cyl('opaque',T.mur,tx,y1+55.6,tz,19.3,2.2,24,{ao:0});
B.cyl('opaque',T.noir,tx,y1+57.7,tz,17.4,0.3,24,{ao:0});
m.vapeur=[[tx,y1+60,tz]];
for(const x0 of[-46,-20]){
B.boite('metal',T.acier,x0,h0,28,x0+18,13.8,44,{ao:0.2});
B.boite('opaque',P.accent,x0-0.2,10.5,27.8,x0+18.2,11.5,44.2,{ao:0});
isolateur(B,x0+5,13.8,36,T.iso);isolateur(B,x0+13,13.8,36,T.iso);
}
const px=38,pz=45;
treillis(B,'metal',T.acier,px,pz,h0,50,9,2.5,5,0.6);
B.poutre('metal',T.acier,px-13,41,pz,px+13,41,pz,1.2);
B.poutre('metal',T.acier,px-9,48,pz,px+9,48,pz,1);
for(const dx of[-12,12])isolateur(B,px+dx,37,pz,T.iso);
B.poutre('metal',T.noir,-33,18,36,px-12,38,pz,0.35);
B.poutre('metal',T.noir,-7,18,36,px+12,38,pz,0.35);
m.corps=[-52,-46,52,50,60];
m.points=[[-32,30,-22],[tx,40,tz],[-30,14,36]];
}
function laboTourBandeaux(m,P){
const B=m.statique,h0=1.2,T=teintesCalcul(P),hs=13;
dalle(B,P,56,h0);
B.boite('opaque',T.mur2,-44,h0,-44,44,hs,44,{ao:0.25});
B.boite('opaque',P.dalle,-44.4,hs,-44.4,44.4,hs+0.8,44.4,{ao:0});
for(const s of[-1,1]){
B.boite('vitre',P.vitre,-40,3.4,s*44-0.15,40,9.6,s*44+0.15);
B.boite('vitre',P.vitre,s*44-0.15,3.4,-40,s*44+0.15,9.6,40);
}
B.boite('opaque',T.noir,-6,h0,44,6,9.6,44.4,{ao:0});
const y0=hs+0.8,y1=y0+62;
B.boite('opaque',T.noir,-20,y0,-20,20,y1,20,{ao:0.15});
B.boite('opaque',T.toit,-20.4,y1,-20.4,20.4,y1+1.2,20.4,{ao:0});
B.boite('opaque',P.accent,-20.3,y0,-20.3,20.3,y0+5.6,20.3,{ao:0});
for(const y of[y0+10,y0+30,y0+50])for(const s of[-1,1]){
B.boite('vitre','#46525e',-18,y,s*20-0.2,18,y+5,s*20+0.2);
B.boite('vitre','#46525e',s*20-0.2,y,-18,s*20+0.2,y+5,18);
}
[[y0+20,P.lumiere],[y0+40,P.lumiere]].forEach(([y,c])=>{
B.boite('emis',c,-19,y,-20.3,19,y+6.4,20.3);
B.boite('emis',c,-20.3,y,-19,20.3,y+6.4,19);
});
B.boite('opaque','#555c63',-20.3,y0+57,-19,20.3,y0+60,19,{ao:0});
B.boite('opaque',P.accent,18.2,y0,18.2,21.4,y1+1.6,21.4,{ao:0});
B.boite('metal',T.acier,-14,y1+1.2,-14,-2,y1+6,-2,{ao:0.2});
parabole(B,10,y1+7,-8,4.5,0.6,2.2,'#e4e7e6');
B.cyl('metal',T.acier,10,y1+1.2,-8,0.5,5.8,6,{ao:0});
B.poutre('metal',T.acier,0,y1+1.2,0,0,y1+29,0,0.8);
B.poutre('metal',T.acier,-6,y1+1.2,8,-6,y1+18,8,0.5);
B.poutre('metal',T.acier,6,y1+1.2,8,6,y1+12,8,0.5);
B.boiteC('feux','#5fd08a',0,y1+29.8,0,1.8,1.8,1.8,0);
B.boite('metal',T.acier,22,hs+0.8,-38,42,hs+8.8,-25);
ventilateur(B,27,hs+8.8,-31.5,3.6,T.acier);ventilateur(B,37,hs+8.8,-31.5,3.6,T.acier);
B.boite('metal',T.acier,-38,hs+0.8,22,-25,hs+8.8,42);
ventilateur(B,-31.5,hs+8.8,27,3.6,T.acier);ventilateur(B,-31.5,hs+8.8,37,3.6,T.acier);
m.corps=[-44,-44,44,44,y1];
m.points=[[0,y0+30,0],[-30,hs,30],[30,hs,-30]];
}
function siloCalcul(m,P){
const B=m.statique,h0=1.2,T=teintesCalcul(P);
dalle(B,P,36,h0);
B.cyl('metal',T.acier,0,h0,0,32.8,4,28,{ao:0.2});
for(let i=-2;i<=2;i++){const a=Math.PI/2+i*0.5;B.boiteC('emis',P.lumiere,Math.cos(a)*29,h0+4.1,Math.sin(a)*29,2.2,0.6,2.2,0);}
B.cyl('opaque',P.accent,0,h0+4,0,24.8,4,28,{ao:0});
const y0=h0+8,y1=y0+27;
B.cyl('opaque',T.mur,0,y0,0,24,27,28,{ao:0.15});
for(let i=0;i<16;i++){const a=(i+0.5)/16*Math.PI*2;B.poutre('opaque',T.mur2,Math.cos(a)*24.3,y0,Math.sin(a)*24.3,Math.cos(a)*24.3,y1,Math.sin(a)*24.3,1);}
B.boite('opaque',T.noir,-4,y0,23.6,4,y0+11,24.6,{ao:0});
for(const dx of[-12.6,-10])B.poutre('metal',T.acier,dx,y0,21.6,dx,y1,21.6,0.4);
for(let y=y0+2;y<y1;y+=2.4)B.poutre('metal',T.acier,-12.6,y,21.6,-10,y,21.6,0.3);
B.poutre('metal',T.eau,13,y0,20.4,13,y1,20.4,1.6);
B.poutre('metal',T.blanc,16.4,y0,18.2,16.4,y1,18.2,1.6);
B.cyl('emis',P.lumiere,0,y1,0,25.2,2.8,28);
B.cyl('opaque',T.toit,0,y1+2.8,0,22.4,2,28,{ao:0});
ventilateur(B,0,y1+4.8,0,12.8,T.acier);
B.poutre('metal',T.acier,12,y1+4.8,-12,12,y1+22,-12,0.6);
B.boiteC('feux',P.accent,12,y1+22.8,-12,1.6,1.6,1.6,0);
B.boite('metal',T.acier,24,h0,-37.6,37.6,13,-24.8,{ao:0.2});
ventilateur(B,30.8,13,-31.2,4,T.acier);
B.cylH('metal',T.eau,22,5.6,-24,1.2,9,'x',8);
B.boite('metal',T.acier,-36.8,h0,24.8,-22.4,10.8,36.8,{ao:0.2});
ventilateur(B,-29.6,10.8,30.8,4,T.acier);
B.boite('opaque',P.dalle,-2,h0+0.05,32,2,h0+0.12,36,{ao:0});
m.corps=[-33,-33,33,33,y1+4];
m.points=[[0,y0+14,0],[31,10,-31],[-29,8,31]];
}
PAL.iaHostile={style:'ia',dalle:'#50555f',asphalte:'#2b2e35',acier:'#6a717e',acierF:'#383d46',acierC:'#8d94a2',panneau:'#5b616d',
panneau2:'#4a4f5a',toit:'#2c3037',accent:'#ff4fd8',accentF:'#6b2260',lumiere:'#ff9be8',noir:'#15171b'};
function dalleIA(B,P,d,h){
const D=d+3.2;
B.piece('opaque',gPyr(d/D),'#33363d',0,(h-0.85)/2,0,2*D,h+0.35,2*D,0,0,0,{ao:0.4});
B.boite('opaque',P.noir,-d,h-0.6,-d,d,h-0.22,d,{ao:0});
const n=Math.max(2,Math.round(2*d/19)),pas=2*d/n,j=0.5;
for(let i=0;i<n;i++)for(let k=0;k<n;k++)
B.boite('opaque',P.dalle,-d+i*pas+j,h-0.5,-d+k*pas+j,-d+(i+1)*pas-j,h,-d+(k+1)*pas-j,{ao:0,varia:0.14});
const l=d*0.34;
for(const sx of[-1,1])for(const sz of[-1,1]){
B.boite('emis',P.accent,sx*(d-1),h,sz*(d-1),sx*(d-l),h+0.3,sz*(d-1.9),{ao:0});
B.boite('emis',P.accent,sx*(d-1),h,sz*(d-1.9),sx*(d-1.9),h+0.3,sz*(d-l),{ao:0});
B.flaque(sx*(d-l*0.4),h+0.34,sz*(d-l*0.4),l*1.1,P.accent,0.35);
}
}
function griffeIA(B,P,x0,y0,z0,x1,y1,z1,e){
B.poutre('metal',P.acierF,x0,y0,z0,x1,y1,z1,e);
const L=Math.hypot(x0,z0)||1,ox=x0/L*e*0.56,oz=z0/L*e*0.56,u=(a,b,t)=>a+(b-a)*t;
B.poutre('metal',P.acier,u(x0,x1,0.05)+ox*0.5,u(y0,y1,0.05)+e*0.2,u(z0,z1,0.05)+oz*0.5,u(x0,x1,0.4)+ox*0.5,u(y0,y1,0.4)+e*0.2,u(z0,z1,0.4)+oz*0.5,e*0.9);
B.poutre('emis',P.accent,u(x0,x1,0.45)+ox*1.2,u(y0,y1,0.45)+e*0.25,u(z0,z1,0.45)+oz*1.2,u(x0,x1,0.94)+ox*1.2,u(y0,y1,0.94)+e*0.25,u(z0,z1,0.94)+oz*1.2,e*0.26);
}
function anneauIA(B,canal,coul,x,y,z,r,ep){B.piece(canal,gTore(),coul,x,y,z,2*r,ep*10,2*r,0,0,0,{ao:0});}
function centreIAHostile(m,P){
const B=m.statique,h0=1.4;
dalleIA(B,P,36,h0);
B.cyl('metal',P.acierF,0,h0,0,32,4,8,{plat:true,effile:0.93,ao:0.2});
B.cyl('emis',P.accent,0,h0+4,0,27.5,0.5,8,{plat:true,ao:0});
B.cyl('opaque',P.panneau2,0,h0+4.1,0,26.2,1.6,8,{plat:true,ao:0});
const y0=h0+5.7;
B.piece('metal',gPyr(0.8),P.panneau2,0,y0+16,0,33,32,33,0,0,0,{ao:0.3});
B.piece('metal',gPyr(0.7),P.acierF,0,y0+35,0,25,6,25,0,0,0,{ao:0});
B.boite('emis',P.accent,-9.2,y0+37.8,-9.2,9.2,y0+38.5,9.2,{ao:0});
const pente=Math.atan2(16.5-13.2,32);
for(let f=0;f<4;f++){
const a=f*Math.PI/2,c=Math.cos(a),s=Math.sin(a),pl=(u,y,dr)=>{const r=16.5-(y-y0)/32*3.3+dr;return[c*u+s*r,y,-s*u+c*r];};
for(const u of[-9.6,-4.8,0,4.8,9.6]){
const ha=u===0?27:Math.abs(u)<5?22:14,q=pl(u,y0+3+ha/2,0.05);
B.piece('emis',gBoite(),u===0?P.lumiere:P.accent,q[0],q[1],q[2],u===0?1.7:0.9,ha,0.7,-pente,a,0,{ao:0});
}
for(const u of[-7.2,-2.4,2.4,7.2])for(let k=0;k<5;k++){
const q=pl(u,y0+4.5+k*4.6,0.1);B.piece('metal',gBoite(),k%2?P.acier:P.acierF,q[0],q[1],q[2],3,3.2,0.9,-pente,a,0,{ao:0});
}
const q=pl(0,y0+14,9);B.halo(q[0],q[1],q[2],12,P.accent,'nuit',0.35);
}
for(const sx of[-1,1])for(const sz of[-1,1]){
griffeIA(B,P,sx*27,h0+1,sz*27,sx*19.5,y0+33,sz*19.5,5.4);
B.poutre('metal',P.acierF,sx*19.5,y0+31.5,sz*19.5,sx*9.5,y0+49,sz*9.5,3.8);
B.poutre('metal',P.acierC,sx*9.9,y0+48,sz*9.9,sx*5.8,y0+51.5,sz*5.8,2);
B.boiteC('metal',P.acier,sx*27,h0+3,sz*27,8.5,6,8.5,Math.PI/4,{ao:0.2});
}
const yn=y0+47;
B.cyl('emis',P.accent,0,y0+38.4,0,1.6,4,8,{ao:0,effile:0.4});
m.corps=[-25,-25,25,25,y0+38];
m.points=[[0,y0+38,0],[-14,24,12],[14,18,-12]];
const R=new Bati(0);
R.piece('emis',facettes(new THREE.IcosahedronGeometry(1,1)),P.lumiere,0,0,0,5.6,6.4,5.6,0,0,0,{ao:0.5});
m.anims.push({type:'rotation',vitesse:0.7,x:0,y:yn,z:0,bati:R});
const N=new Bati(0);
anneauIA(N,'metal',P.acierC,0,0,0,9.6,0.5);
for(let k=0;k<6;k++){const a=k*Math.PI/3;N.boiteC('emis',P.accent,Math.cos(a)*10,0,Math.sin(a)*10,2.2,1.5,1.2,-a+Math.PI/2,{ao:0});}
m.anims.push({type:'rotation',vitesse:-1.1,x:0,y:yn,z:0,bati:N});
B.halo(0,yn,0,20,P.accent,'nuit',0.9);
}
function carcasseIA(B,P,x,y,z,complet){
B.piece('metal',gPyr(1.35),P.acier,x,y-2.2,z,4.2,4.4,2.8,0,0,0,{ao:0.2});
B.boiteC('metal',P.acierC,x,y+1,z,1.8,1.6,2,0,{ao:0});B.boiteC('emis',P.accent,x,y+1,z+1.05,1.5,0.45,0.15,0,{ao:0});
B.boiteC('emis',P.lumiere,x,y-1.6,z+1.95,1,1,0.3,0,{ao:0});
if(complet)for(const s of[-1,1]){
B.boiteC('metal',P.acierF,x+s*3.7,y-2.6,z,1.5,5.4,1.7,0,{ao:0});B.boiteC('metal',P.acierF,x+s*1.1,y-7.6,z,1.4,6,1.7,0,{ao:0});
}
}
function usineAndroidesIA(m,P){
const B=m.statique,h0=1.4;
dalleIA(B,P,56,h0);
const cx=-14,cz=-19,lx=76,lz=64;
B.piece('metal',gPyr(0.84),P.panneau,cx,h0+11,cz,lx,22,lz,0,0,0,{ao:0.35});
B.piece('metal',gPyr(0.9),P.acierF,cx,h0+24,cz,lx*0.8,4,lz*0.78,0,0,0,{ao:0});
for(const dx of[-22,-11,0,11,22]){
B.boite('emis',P.accent,cx+dx-0.9,h0+25.9,cz-19,cx+dx+0.9,h0+26.5,cz+19,{ao:0});
B.flaque(cx+dx,h0+26.7,cz,5,P.accent,0.4,22);
}
for(const s of[-1,1])for(const dz of[-22,-8,6,20]){
B.poutre('metal',P.acierF,cx+s*lx*0.52,h0,cz+dz,cx+s*lx*0.41,h0+23,cz+dz,3.4);
B.poutre('emis',P.accent,cx+s*(lx*0.49+0.5),h0+5,cz+dz+7,cx+s*(lx*0.44+0.4),h0+17,cz+dz+7,0.8);
}
const px=cx-4,zp=cz+lz/2+2.5;
B.boite('metal',P.acierF,px-21,h0,zp-9,px-15,h0+21,zp);B.boite('metal',P.acierF,px+15,h0,zp-9,px+21,h0+21,zp);
B.boite('metal',P.acier,px-22,h0+17,zp-10,px+22,h0+23,zp+0.6,{ao:0});
B.boite('emis',P.accentF,px-15,h0,zp-4,px+15,h0+17,zp-3.6,{ao:0});
for(const u of[-9,0,9])B.boite('emis',P.accent,px+u-0.7,h0,zp-3.6,px+u+0.7,h0+17,zp-3.4,{ao:0});
B.boite('emis',P.accent,px-19,h0+19.2,zp+0.6,px+19,h0+20.6,zp+0.9,{ao:0});
B.flaque(px,h0+0.34,zp+9,17,P.accent,0.55,12);
B.boite('metal',P.acierF,px-9,h0,zp,px+9,h0+1.6,53,{ao:0});
for(let z=zp+1;z<52;z+=3.2)B.boite('metal',P.acier,px-8,h0+1.6,z,px+8,h0+2,z+1.6,{ao:0});
for(const s of[-1,1])B.boite('emis',P.accent,px+s*9.4-0.3,h0+1.2,zp,px+s*9.4+0.3,h0+1.7,53,{ao:0});
for(const s of[-1,1]){B.poutre('metal',P.acier,px+s*15,h0,50,px+s*12,h0+20,50,2);B.boite('metal',P.acierF,px+s*12-1,h0+19,zp,px+s*12+1,h0+21,52,{ao:0});}
B.boite('metal',P.acierF,px-13,h0+19.4,49,px+13,h0+21.4,51,{ao:0});
carcasseIA(B,P,px,h0+13,46,true);
B.poutre('metal',P.noir,px,h0+14.5,46,px,h0+20,49.5,0.5);
for(const z of[-38,-14,10]){
const x=42;
B.cyl('metal',P.acierF,x,h0,z,9.5,3,12,{ao:0.2});anneauIA(B,'emis',P.accent,x,h0+3.2,z,8,0.35);
for(let k=0;k<5;k++){const a=Math.PI*0.75+k*Math.PI*0.375;B.poutre('metal',P.acier,x+Math.cos(a)*8,h0+3,z-Math.sin(a)*8,x+Math.cos(a)*8,h0+25,z-Math.sin(a)*8,1.3);}
B.cyl('metal',P.panneau2,x,h0+24,z,9.6,4.5,12,{ao:0,effile:0.72});B.cyl('emis',P.accent,x,h0+28.5,z,4.2,0.5,12,{ao:0});
carcasseIA(B,P,x,h0+17,z,true);
B.halo(x,h0+14,z+6,10,P.accent,'nuit',0.5);
B.poutre('metal',P.noir,x-8,h0+4,z,cx+lx*0.46,h0+7,z,1.6);
}
B.cyl('metal',P.acierF,34,h0,40,5,3,10,{ao:0});B.poutre('metal',P.acier,34,h0+3,40,28,h0+17,38,2.6);B.poutre('metal',P.acierC,28,h0+17,38,12,h0+12,37,1.8);
B.boiteC('emis',P.accent,28,h0+17,38,3,3,3,0.4,{ao:0});B.boiteC('metal',P.acierF,11,h0+11,37,2.4,3.4,2.4,0.4,{ao:0});
for(const[x,z,h]of[[-46,-44,24],[-40,-46,15]]){B.poutre('metal',P.acierF,x,h0+18,z,x-3,h0+18+h,z-2,1.1);B.boiteC('emis',P.accent,x-3,h0+18+h,z-2,1.4,2.2,1.4,0,{ao:0});}
m.corps=[-50,-50,22,14,h0+26];
m.points=[[-30,26,-20],[0,26,-34],[42,28,-14],[-12,26,4]];
const porte=new Bati(0,'metal');
porte.boite('metal',P.panneau2,-15,-17,0,15,0,0.7,{ao:0.1,rayures:P.acierF,parTri:2});
for(const y of[-5,-11])porte.boite('metal',P.acier,-15,y,0.7,15,y+1,1.1,{ao:0});
m.anims.push({type:'porte',x:px,y:h0+17,z:zp-2,bati:porte});
const pont=new Bati(0);
pont.boite('metal',P.acierC,-12.5,0,-1.4,12.5,2.2,1.4,{ao:0});pont.boite('emis',P.accent,-10,2.2,-0.5,10,2.6,0.5,{ao:0});
pont.poutre('metal',P.noir,0,0,0,0,-5,0,0.5);carcasseIA(pont,P,0,-7,0,false);
m.anims.push({type:'pont',x:px,y:h0+21,z:30,amplitude:10,bati:pont});
}
function centraleIA(m,P){
const B=m.statique,h0=1.4;
dalleIA(B,P,56,h0);
B.cyl('metal',P.acierF,0,h0,0,31,5,12,{plat:true,effile:0.88,ao:0.3});
B.cyl('opaque',P.panneau2,0,h0+5,0,26,2.4,12,{plat:true,effile:0.94,ao:0});
anneauIA(B,'emis',P.accent,0,h0+5.4,0,25.6,0.5);
const y0=h0+7.4,H=44;
B.cyl('metal',P.acier,0,y0,0,12,6,12,{plat:true,effile:0.62,ao:0.2});
B.cyl('emis',P.lumiere,0,y0+5,0,3.6,H-10,12,{ao:0});
for(let k=0;k<4;k++)B.cyl('emis',P.accent,0,y0+7.5+k*8.4,0,5.4,4.6,12,{ao:0.2});
B.cyl('metal',P.acier,0,y0+H-6,0,7.4,6,12,{plat:true,effile:1.5,ao:0});
B.cyl('metal',P.acierF,0,y0+H,0,13,4,12,{plat:true,effile:0.7,ao:0});B.cyl('emis',P.accent,0,y0+H+4,0,5.5,0.6,12,{ao:0});
for(let k=0;k<6;k++){
const a=k*Math.PI/3+0.3,c=Math.cos(a),s=Math.sin(a),pts=[[23,0],[20.5,16],[16.5,32],[10,H+1]];
for(let i=0;i<3;i++)B.poutre('metal',i===1?P.acier:P.acierF,c*pts[i][0],y0+pts[i][1]-0.5,s*pts[i][0],c*pts[i+1][0],y0+pts[i+1][1]+0.5,s*pts[i+1][0],3);
B.poutre('emis',P.accent,c*22.6,y0+15.5,s*22.6,c*19,y0+30,s*19,0.7);
}
anneauIA(B,'metal',P.acierC,0,y0+16,0,20.6,0.8);anneauIA(B,'metal',P.acierC,0,y0+32,0,16.6,0.7);
for(const[x,z]of[[-40,-38],[40,-38],[-40,38],[40,38]]){
B.cyl('metal',P.acierF,x,h0,z,11,3,8,{plat:true,effile:0.9,ao:0.2});
B.cyl('metal',P.panneau,x,h0+3,z,7.6,20,12,{ao:0.2});
for(const y of[7,13,19])B.cyl('emis',P.accent,x,h0+y,z,7.85,1.3,12,{ao:0});
B.cyl('metal',P.acierF,x,h0+23,z,8.4,3,12,{ao:0,effile:0.6});B.cyl('metal',P.acierC,x,h0+26,z,1.4,5,8,{ao:0});B.cyl('emis',P.lumiere,x,h0+31,z,1.9,1.8,8,{ao:0});
const L=Math.hypot(x,z),ux=x/L,uz=z/L;
for(const d of[-2.4,2.4])B.poutre('metal',d<0?P.acier:P.noir,x-ux*8-uz*d,h0+3.4,z-uz*8+ux*d,ux*25-uz*d,h0+4.4,uz*25+ux*d,2.2);
B.poutre('metal',P.noir,x-ux,h0+30,z-uz,ux*14,y0+37,uz*14,0.6);
B.halo(x,h0+31,z,7,P.accent,'nuit',0.7);B.flaque(x,h0+0.34,z,15,P.accent,0.3);
}
B.halo(0,y0+22,0,30,P.accent,'nuit',0.8);B.flaque(0,h0+0.36,0,42,P.accent,0.45);
for(const x of[-13,5]){B.boite('metal',P.acier,x,h0,41,x+9,h0+6,47,{ao:0.2});B.boite('emis',P.accent,x+1,h0+3.6,47,x+8,h0+4.8,47.3,{ao:0});}
m.corps=[-27,-27,27,27,y0+H-6];
m.points=[[0,y0+26,0],[-40,26,38],[40,26,-38]];
const R=new Bati(0);
anneauIA(R,'metal',P.acierF,0,0,0,12.4,1.1);
for(let k=0;k<4;k++){const a=k*Math.PI/2;R.boiteC('metal',P.acierC,Math.cos(a)*12.4,0,Math.sin(a)*12.4,4.4,4.2,3,-a+Math.PI/2,{ao:0});R.boiteC('emis',P.accent,Math.cos(a)*14.1,0,Math.sin(a)*14.1,2.6,2.2,0.5,-a+Math.PI/2,{ao:0});}
m.anims.push({type:'rotation',vitesse:1.3,x:0,y:y0+23.5,z:0,bati:R});
}
function tourelleSolIA(m,P){
const B=m.statique,h0=1.4;
dalleIA(B,P,17,h0);
for(let k=0;k<3;k++){
const a=Math.PI/6+k*Math.PI*2/3,c=Math.cos(a),s=Math.sin(a);
B.poutre('metal',P.acierF,c*14.5,h0,s*14.5,c*8,h0+5.6,s*8,4.4);B.boiteC('metal',P.acier,c*14.5,h0+1.2,s*14.5,5.4,2.4,5.4,-a,{ao:0.2});
B.poutre('emis',P.accent,c*14.2,h0+2.9,s*14.2,c*9.6,h0+6.8,s*9.6,0.8);
}
B.cyl('metal',P.panneau2,0,h0,0,10,6,6,{plat:true,effile:0.78,ao:0.3});B.cyl('emis',P.accent,0,h0+6,0,7.4,0.5,12,{ao:0});
m.corps=[-12,-12,12,12,13];
m.points=[[0,12,0],[-5,6,6]];
const T=new Bati(0);
T.cyl('metal',P.acierF,0,0,0,6.4,1.4,12,{ao:0});
T.piece('metal',gPyr(0.6),P.panneau,-1,4,0,14,5.4,11,0,0,0,{ao:0.25});
T.piece('metal',gBoite(),P.acier,5.2,3.5,0,3.4,4.4,7,0,0,-0.6,{ao:0});
T.piece('emis',gCyl(10,1),P.lumiere,6.9,4.1,0,2.9,0.5,2.9,0,0,Math.PI/2-0.6,{ao:0});
for(const s of[-1,1]){T.boite('metal',P.acierF,-4,1.8,s*5-1.6,4.4,5.4,s*5+1.6,{ao:0});T.boite('emis',P.accent,-3.4,5.4,s*5-0.5,2.6,5.8,s*5+0.5,{ao:0});}
T.boite('emis',P.accent,-4,6.65,-0.7,1.4,7,0.7,{ao:0});
for(const s of[-1,1])T.poutre('metal',P.noir,-5.5,5,s*2,-9,8.5,s*3,0.6);
const C=new Bati(0);
for(const s of[-1,1]){
C.cylH('metal',P.acierF,1.4,0,s*5,1.35,5,'x',10);C.cylH('metal',P.noir,8,0,s*5,0.75,12,'x',8);
C.cylH('metal',P.acierC,13.6,0,s*5,1.15,2,'x',8);C.cylH('emis',P.accent,6.2,0,s*5,1.0,1.2,'x',8);
}
const E=new Bati(0,'emis');
for(const s of[-1,1]){E.boiteC('emis','#ffe3f8',0,0,s*5,3.6,1.2,1.6,0,{ao:0});E.boiteC('emis',P.accent,0.8,0,s*5,2.4,2.4,2.6,0.5,{ao:0});}
m.anims.push({type:'arme',x:0,y:h0+6.4,z:0,bati:T,enfant:{x:2.6,y:3.4,z:0,bati:C,eclair:{x:16.4,y:0,z:0,bati:E}},recul:2});
}
function tourelleAirIA(m,P){
const B=m.statique,h0=1.4;
dalleIA(B,P,17,h0);
B.cyl('metal',P.panneau2,0,h0,0,9.5,4,6,{plat:true,effile:0.8,ao:0.3});B.cyl('emis',P.accent,0,h0+4,0,6.6,0.45,12,{ao:0});
B.cyl('metal',P.acierF,0,h0+4,0,3.4,9,8,{plat:true,effile:0.8,ao:0.1});
for(let k=0;k<4;k++){const a=k*Math.PI/2+Math.PI/4,c=Math.cos(a),s=Math.sin(a);B.poutre('metal',P.acier,c*13,h0,s*13,c*2.6,h0+11,s*2.6,1.8);B.boiteC('metal',P.acierF,c*13,h0+0.8,s*13,3.6,1.6,3.6,-a,{ao:0});}
m.corps=[-12,-12,12,12,17];
m.points=[[0,16,0],[-6,8,5]];
const R=new Bati(0);
R.cyl('metal',P.acierF,0,0,0,0.9,1,8,{ao:0});
for(const a of[-0.7,-0.35,0,0.35,0.7])R.boiteC('metal',P.acierC,Math.cos(a)*5-3.4,2.6,Math.sin(a)*5,0.5,2.8,1.9,-a,{ao:0});
R.boiteC('emis',P.accent,0.4,2.6,0,1,1,1,0,{ao:0});R.boite('metal',P.noir,-0.3,0.8,-0.3,1.6,1.6,0.3,{ao:0});
B.cyl('metal',P.acierF,-9.5,h0,-9.5,0.9,13,8,{ao:0});
m.anims.push({type:'rotation',vitesse:1.8,x:-9.5,y:h0+13,z:-9.5,bati:R});
const T=new Bati(0);
T.cyl('metal',P.acierF,0,0,0,4.2,1,10,{ao:0});
T.boite('metal',P.panneau,-3.4,1,-2.4,2.8,5.6,2.4,{ao:0.15});T.boite('emis',P.accent,-2.6,5.6,-0.6,1.8,6,0.6,{ao:0});T.boite('emis',P.lumiere,2.8,3.6,-1.3,3,4.6,1.3,{ao:0});
T.boite('metal',P.acierF,-1,2.4,-7,1,4.2,7,{ao:0});
const t=0.72,ca=Math.cos(t),sa=Math.sin(t),L=9.5,ox=0.6,oy=4.6;
for(const s of[-1,1]){
const z=s*7;
T.piece('metal',gBoite(),P.acier,ox,oy,z,L,5,5,0,0,t,{ao:0.15});T.piece('metal',gBoite(),P.acierF,ox+ca*(L/2-0.5),oy+sa*(L/2-0.5),z,1.2,5.5,5.5,0,0,t,{ao:0});
T.piece('emis',gBoite(),P.accent,ox-sa*2.6,oy+ca*2.6,z,L*0.6,0.4,0.8,0,0,t,{ao:0});
for(const dn of[-1.2,1.2])for(const dz of[-1.2,1.2]){
const u=L/2+0.8,x=ox+ca*u-sa*dn,y=oy+sa*u+ca*dn;
T.piece('emis',gCyl(8,0.3),P.accent,x,y,z+dz,1.7,1.8,1.7,0,0,t-Math.PI/2,{ao:0});
}
}
const C=new Bati(0);
C.cylH('metal',P.acierF,1,0,0,1.1,3,'x',10);
for(const dz of[-0.75,0.75]){C.cylH('metal',P.noir,6,0,dz,0.42,8,'x',8);C.cylH('metal',P.acierC,9.6,0,dz,0.62,1.2,'x',8);}
const E=new Bati(0,'emis');
E.boiteC('emis','#ffe3f8',0,0,0,3,1,2.2,0,{ao:0});E.boiteC('emis',P.accent,0.6,0,0,1.8,2.2,1.4,0,{ao:0});
m.anims.push({type:'arme',x:0,y:h0+12.8,z:0,bati:T,enfant:{x:2.6,y:2.6,z:0,bati:C,eclair:{x:11.4,y:0,z:0,bati:E}},recul:1.2});
}
const FABRIQUES_IA={centreIA:centreIAHostile,usineAndroides:usineAndroidesIA,centrale:centraleIA,tourelle:tourelleSolIA,batterie:tourelleAirIA};
function echafaudageIA(m){
const[x0,z0,x1,z1,h]=m.corps,B=new Bati(3),N=new Bati();
for(const x of[x0-2,x1+2])for(const z of[z0-2,z1+2]){B.boite('metal','#2c3037',x-0.8,1.4,z-0.8,x+0.8,h+3,z+0.8,{ao:0});B.boite('emis','#ff4fd8',x-0.5,h+3,z-0.5,x+0.5,h+4.4,z+0.5,{ao:0});}
for(const[a,b,c,d]of[[x0-1,z0-1,x1+1,z0],[x0-1,z1,x1+1,z1+1],[x0-1,z0,x0,z1],[x1,z0,x1+1,z1]])N.boite('emis','#ff4fd8',a,-0.4,b,c,0.4,d,{ao:0});
return{echaf:B.construire(),niveau:N.construire(),mat:{},fleche:{},grue:{x:0,y:0,z:0}};
}
function iaEteinte(b){
if(b.eteint===true)return true;
if(b.camp!=='Z')return false;
try{return typeof iaHostile!=='undefined'&&!!iaHostile&&!!iaHostile.base&&iaHostile.base.etape==='finie';}catch(err){return false;}
}
function baseFurtive(m,P,K){
const B=m.statique,h=H_PISTE,ya=h+0.14,yl=ya+0.09,ligne=K?'#d9d2c0':P.ligne,jaune=K?'#cfa94a':'#e9bd3c';
const mur=K?P.beton:P.panneau,mur2=K?P.beton2:P.panneau2,sombre=K?P.oliveF:P.acierF;
dalle(B,P,78,h,null,{enterre:2.6});
B.boite('opaque',K?'#474339':'#34373b',-77.5,h,32,77.5,ya,76,{ao:0});
for(const z of[33,74.4])B.boite('opaque',ligne,-75.5,ya,z,75.5,yl,z+0.7,{ao:0});
for(let x=-42;x<=42;x+=14)B.boite('opaque',ligne,x-4,ya,53.6,x+4,yl,54.4,{ao:0});
for(const s of[-1,1])for(let i=0;i<8;i++){const z=37+i*4.8;B.boite('opaque',ligne,s*62,ya,z-1.2,s*73,yl,z+1.2,{ao:0});}
for(let x=-66;x<=66;x+=12)for(const z of[32.4,75.6]){B.boiteC('emis',K?'#ffd38a':'#fff3d6',x,ya+0.35,z,0.9,0.7,0.9);B.halo(x,ya+0.9,z,3.2,K?'#ffd38a':'#fff3d6','nuit',0.8);}
B.boite('opaque',K?'#5a5547':'#4a4e53',-36,h,-24,36,h+0.05,32,{ao:0});
B.boite('opaque',jaune,-0.4,h,-24,0.4,h+0.1,32,{ao:0});
for(const[cx,sx]of[[-35,1],[35,-1]])for(const[cz,sz]of[[-17,1],[21,-1]]){
B.boite('opaque',ligne,cx,h,cz-0.3,cx+sx*8,h+0.1,cz+0.3,{ao:0});B.boite('opaque',ligne,cx-0.3,h,cz,cx+0.3,h+0.1,cz+sz*8,{ao:0});
}
B.decal(0,h+0.12,26.5,60,3.4,R_DANGER);
const z0=-76,z1=-28,zm=(z0+z1)/2,hp=12;
const porte=new Bati(0,'metal');
if(K){
const fl=20;
B.piece('opaque',gVoute(18),mur,0,h,zm,82,2*fl,z1-z0,0,0,0,{ao:0.3});
for(const z of[z0+1.2,z0+16,z0+31,z1-1.2])B.piece('opaque',gVoute(18),mur2,0,h,z,83.4,2*fl+1.2,2.4,0,0,0,{ao:0.2});
B.piece('opaque',gDemiDisque(18),mur2,0,h,z0+0.1,82,2*fl,1,0,Math.PI,0,{ao:0.1});
B.piece('opaque',gDemiDisque(18),'#7d7663',0,h,z1-1.6,81,2*fl-0.6,1,0,0,0,{ao:0.15});
B.boite('opaque',mur,-34,hp,z1-1.6,34,hp+2,z1+0.6,{ao:0});
B.boite('opaque',P.accent,-34.2,hp+2,z1-1.4,34.2,hp+2.7,z1+0.8,{ao:0});
for(const s of[-1,1]){
B.boite('opaque',mur2,s*32,h,z1-1,s*37,hp+0.4,z1+3.4,{ao:0.3});B.boite('opaque',mur2,s*33,h,z1+3.4,s*37,6,z1+8,{ao:0.3});
B.piece('opaque',gPyr(0.35),'#857a5a',s*41,h+4.4,zm,17,8.8,z1-z0-2,0,0,0,{ao:0.4});
}
B.nappe('filet',-30,-73,14,-46,16,8,(x,z)=>h+Math.max(0.6,20.6*Math.sqrt(Math.max(0,1-(x/41)*(x/41)))+1.2)+Math.sin(x*0.8+z*0.3)*0.3,FILET);
for(const s of[-1,1])projecteur(B,s*22,hp+3.8,z1+1,s*14,h,-8,18,P.lumiere,sombre,0.9);
}else{
B.boite('opaque',mur,-40,h,z0,40,8,z1-0.8);
B.piece('opaque',gPyr(0.62),'#7f8a94',0,12.6,zm,81.6,9.6,z1-z0+1.2,0,0,0,{ao:0.15});
B.piece('opaque',gPyr(0.9),'#66717b',0,18,zm,50,1.4,29,0,0,0,{ao:0});
B.boite('opaque',mur2,-36,h,z1-5,36,hp+1.4,z1,{ao:0.1});
B.boite('emis',P.lumiere,-33,hp+0.3,z1,33,hp+0.75,z1+0.3);
B.boite('opaque',P.accent,-36.1,hp+1.4,z1-5,36.1,hp+2.2,z1+0.2,{ao:0});
for(const s of[-1,1]){
B.piece('opaque',gPyr(0.6),mur2,s*38,h+6,z1-2,9,12,9,0,0,0,{ao:0.2});
B.boite('opaque',P.accent,s*40,5.6,z0+1,s*40.3,6.6,z1-6,{ao:0});
projecteur(B,s*24,hp+2.8,z1+0.6,s*14,h,-8,18,'#eaf4ff',sombre,0.9);
B.boite('metal','#b9c0c4',s*13-3,18.6,zm-7,s*13+3,20.2,zm+3);
}
}
B.boite('opaque','#0f1215',-32,h,z1-0.2,32,hp,z1+0.05,{ao:0});
B.piece('nuit',gBoite(),'#ffdfae',0,(h+hp)/2,z1+0.1,62,hp-h-0.6,0.06,0,0,0,{ao:0,gain:0.3});
for(let i=0;i<4;i++)porte.boite('metal',K?P.olive:'#aab4bc',-32+i*16+0.15,h-hp,0,-16+i*16-0.15,0,0.55,{ao:0.15,rayures:K?P.oliveF:'#98a3ac',parTri:2});
porte.boite('metal',P.accent,-32,h-hp+4.4,0.55,32,h-hp+5.4,0.65,{ao:0});
m.anims.push({type:'porte',x:0,y:hp,z:z1+0.1,bati:porte});
B.decal(0,h+0.07,z1+5,64,3.4,R_DANGER);
B.piece('opaque',gPyr(0.55),K?'#857a5a':'#8d9182',-59,h+4,-56,30,8,34,0,0,0,{ao:0.4});
B.boite('opaque',mur2,-69,h,-41,-49,8,-38.4,{ao:0.25});B.boite('metal',sombre,-65,h,-38.4,-53,6.4,-38,{ao:0.1});
B.boite('opaque',P.accent,-69.2,8,-41.2,-48.8,8.7,-38.2,{ao:0});B.decal(-59,h+0.05,-34.6,14,3,R_DANGER);
for(const x of[-66,-56]){
B.boite('metal','#c9a53a',x-3,h+0.9,-26,x+3,h+1.6,-13,{ao:0});
for(const dx of[-1.5,1.5]){
B.cylH('metal',K?'#8a8f78':'#aeb7bf',x+dx,h+2.6,-20,0.95,10,'z',12);B.piece('metal',gCone(12),K?'#8a8f78':'#aeb7bf',x+dx,h+2.6,-13.6,1.9,2.8,1.9,Math.PI/2,0,0,{ao:0});
B.cylH('metal',P.accent,x+dx,h+2.6,-17,1.0,0.7,'z',12);B.boiteC('metal',sombre,x+dx,h+2.6,-24.6,3,0.2,1.6);B.boiteC('metal',sombre,x+dx,h+2.6,-24.6,0.2,3,1.6);
}
for(const dx of[-2.6,2.6])for(const z of[-24,-15])B.piece('opaque',gCyl(10,1),'#1e1f20',x+dx,h+0.8,z,1.6,0.8,1.6,0,0,Math.PI/2,{ao:0});
}
B.boite('opaque',mur,50,h,-70,74,9,-46);B.boite('opaque',mur2,53,9,-67,71,13,-52);
B.boite('vitre',P.vitre,53.5,9.8,-52,70.5,12.2,-51.6,{ao:0});B.boite('opaque',P.accent,49.8,7.6,-46,74.2,8.6,-45.7,{ao:0});
B.boite('metal',sombre,59,h,-46,65,5.4,-45.6,{ao:0});
B.cyl('metal',P.acierC||'#8a8f94',62,13,-60,0.7,5,8);
const antenne=new Bati(0,'metal2');
antenne.piece('metal',gBoite(),K?'#a9a58f':'#dfe3e5',0,2.6,0,13,3.6,0.8,0.22,0,0);antenne.boite('metal',sombre,-0.6,0,-0.6,0.6,2.2,0.6);
m.anims.push({type:'rotation',vitesse:0.8,x:62,y:18,z:-60,bati:antenne});
B.boiteC('feux','#ff3626',72,9.7,-68,1.3,1.3,1.3);
camionCiterne(B,58,-24,Math.PI,K?P.olive:P.panneau,'#dfe5e8',P.accent);
mancheAir(m,B,73,24,h,'#d7dcdf');
lampadaire(B,-76,6,9,P.lumiere,P.acier,h);lampadaire(B,73.5,-8,9,P.lumiere,P.acier,h);
m.corps=[-41,z0,41,z1,21];m.volumes=[[-41,z0,41,z1,21],[-77,-77,77,77,h+0.8]];m.points=[[0,15,zm]];
}
const FABRIQUES={
aiguille:{halden:galerieHalden},terrier:{karsk:galerieKarsk},
parasol:{halden:parasolHalden,karsk:parasolKarsk},radar:{halden:radarHalden,karsk:radarKarsk},
zenith:{halden:zenithHalden,karsk:zenithKarsk},
qg:{halden:qgHalden,karsk:qgKarsk},caserne:{halden:caserneHalden,karsk:caserneKarsk},
usine:{halden:usineHalden,karsk:usineKarsk},relais:{halden:relaisHalden,karsk:relaisHalden},
depot:{halden:depotKarsk,karsk:depotKarsk},
aeroport:{halden:aeroportHalden,karsk:aeroportKarsk},
baseFurtive:{halden:(m,P)=>baseFurtive(m,P,false),karsk:(m,P)=>baseFurtive(m,P,true)},
station:{neutre:stationRegie},entrepot:{neutre:entrepotRegie},
extracteur:{neutre:extracteurPompage},
lanceur:{neutre:lanceurSatellites},
centrale:{neutre:centraleRefroidissement},laboratoire:{neutre:laboTourBandeaux},centreDonnees:{neutre:siloCalcul},
immeuble:{neutre:immeubleVille,ruine:immeubleRuine},
tourelle:{halden:tourelleHalden},bunker:{karsk:bunkerKarsk},
batterie:{halden:batterieHalden,karsk:batterieKarsk},
};
function fabrique(type,fac){
if(fac==='iaHostile'&&FABRIQUES_IA[type])return FABRIQUES_IA[type];
const F=FABRIQUES[type];
if(!F)return null;
return F[fac]||F.halden||F[Object.keys(F)[0]];
}
const MODELES={};
function modele(type,fac){
const cle=type+'_'+fac;
if(MODELES[cle])return MODELES[cle];
const taille=BATIMENTS[type].taille;
const base=facBase(fac);
const m={type,fac,base,taille,statique:new Bati(type.length*97+base.length),anims:[],points:[],cheminees:[],corps:[-30,-30,30,30,20]};
const f=fabrique(type,base);
m.statique.fenetres=FENETRES[palette(fac).style]||FENETRES.neutre;
if(f)f(m,palette(fac));
else{
const P=palette(fac),d=taille*TUILE/2-2;
dalle(m.statique,P,d,1.4);
m.statique.boite('opaque',P.panneau2,-d*0.7,1.4,-d*0.7,d*0.7,12,d*0.7);
m.statique.boite('opaque',P.accent,-d*0.72,10,-d*0.72,d*0.72,11,d*0.72,{ao:0});
m.corps=[-d*0.7,-d*0.7,d*0.7,d*0.7,12];m.points=[[0,12,0]];
}
if(couleurVar(fac)&&base==='halden'&&f&&type!=='aeroport'&&type!=='baseFurtive'&&!BATIMENTS[type].galerie&&!BATIMENTS[type].extracteur&&!BATIMENTS[type].immeuble&&!BATIMENTS[type].satellite&&!BATIMENTS[type].calcul)cadreCamp(m,palette(fac));
m.geos=m.statique.construire();
for(const a of m.anims){
if(a.bati)a.geos=a.bati.construire();
if(a.enfant&&a.enfant.bati)a.enfant.geos=a.enfant.bati.construire();
if(a.enfant&&a.enfant.eclair)a.enfant.eclair.geos=a.enfant.eclair.bati.construire();
if(a.enfant&&a.enfant.lourd)a.enfant.lourd.geos=a.enfant.lourd.bati.construire();
}
m.hMax=0;
for(const c in m.geos)if(c!=='decal'&&!CANAUX_NUIT[c])m.hMax=Math.max(m.hMax,m.geos[c].boundingBox.max.y);
for(const a of m.anims){
if(a.geos)for(const c in a.geos)if(!CANAUX_NUIT[c])m.hMax=Math.max(m.hMax,a.y+a.geos[c].boundingBox.max.y);
if(a.enfant&&a.enfant.geos)for(const c in a.enfant.geos)m.hMax=Math.max(m.hMax,a.y+a.enfant.y+a.enfant.geos[c].boundingBox.max.y);
if(a.hMax)m.hMax=Math.max(m.hMax,a.hMax);
}
m.echafaudage=base==='iaHostile'&&FABRIQUES_IA[type]?echafaudageIA(m):fabriquerEchafaudage(m);
return(MODELES[cle]=m);
}
function cadreCamp(m,P){
const[x0,z0,x1,z1,h]=m.corps,B=m.statique,o=0.5;
const l=Math.max(2.5,Math.min(5,Math.min(x1-x0,z1-z0)*0.09)),y0=h-1.6,y1=h+0.7;
const c=P.accent;
B.boite('opaque',c,x0-o,y0,z0-o,x1+o,y1,z0-o+l,{ao:0});
B.boite('opaque',c,x0-o,y0,z1+o-l,x1+o,y1,z1+o,{ao:0});
B.boite('opaque',c,x0-o,y0,z0-o+l,x0-o+l,y1,z1+o-l,{ao:0});
B.boite('opaque',c,x1+o-l,y0,z0-o+l,x1+o,y1,z1+o-l,{ao:0});
}
function fabriquerEchafaudage(m){
const[x0,z0,x1,z1,h]=m.corps,o=2.4,B=new Bati(3),N=new Bati(),G=new Bati(0,'metal'),F=new Bati(0,'metal');
const cote=(xa,za,xb,zb)=>{
const L=Math.hypot(xb-xa,zb-za),n=Math.max(2,Math.ceil(L/8));
for(let i=0;i<=n;i++){
const x=xa+(xb-xa)*i/n,z=za+(zb-za)*i/n;
B.boite('metal','#9aa0a4',x-0.3,1.4,z-0.3,x+0.3,h+3,z+0.3,{ao:0});
if(i<n){const xn=xa+(xb-xa)*(i+1)/n,zn=za+(zb-za)*(i+1)/n;B.poutre('metal','#8d9397',x,1.6,z,xn,Math.min(h,8),zn,0.25);}
}
for(let y=6;y<=h+1;y+=6){
B.poutre('metal','#d6a83a',xa,y+1.2,za,xb,y+1.2,zb,0.3);
const nx=(zb-za)/L,nz=-(xb-xa)/L;
B.poutre('metal','#a8824a',xa+nx*0.9,y,za+nz*0.9,xb+nx*0.9,y,zb+nz*0.9,1.8);
}
};
cote(x0-o,z1+o,x1+o,z1+o);
cote(x1+o,z1+o,x1+o,z0-o);
cote(x0-o,z0-o,x0-o,z1+o);
for(const[a,b,c,d]of[[x0-1,z0-1,x1+1,z0],[x0-1,z1,x1+1,z1+1],[x0-1,z0,x0,z1],[x1,z0,x1+1,z1]])
N.boite('metal','#e8b23a',a,-0.6,b,c,0.6,d,{ao:0});
const t=m.taille*TUILE,gx=-t/2+5,gz=-t/2+5,hg=Math.min(80,Math.max(h+22,40));
treillis(G,'metal','#e0b13a',gx,gz,1.4,hg,3.2,3.2,Math.round(hg/6),0.35);
G.boite('opaque','#8a8f94',gx-3,1.4,gz-3,gx+3,3,gz+3);
const L=t*0.82;
F.boite('metal','#e0b13a',-1.4,0,-1.4,1.4,3,1.4);
F.boite('metal','#3a3f45',0.6,3,-1.6,3.6,6,1.6);
F.boite('vitre','#2b3c4a',3.6,3.6,-1.4,3.8,5.6,1.4,{ao:0});
for(const dz of[-0.9,0.9])F.poutre('metal','#e0b13a',0,6.6,dz,L,6.6,dz,0.35);
F.poutre('metal','#e0b13a',0,9,0,L*0.7,7,0,0.25);
F.poutre('metal','#e0b13a',0,6.6,0,-12,6.6,0,0.9);
F.boite('opaque','#8a8f94',-13,4.4,-1.8,-9,7.4,1.8);
F.boite('metal','#e0b13a',-0.6,6.6,-0.6,0.6,10,0.6);
F.boite('metal','#3a3f45',L*0.62-1,5.4,-1,L*0.62+1,6.4,1);
F.poutre('metal','#202326',L*0.62,5.4,0,L*0.62,5.4-hg*0.55,0,0.18);
F.boite('metal','#d8a52c',L*0.62-0.9,3.6-hg*0.55,-0.9,L*0.62+0.9,5.4-hg*0.55,0.9);
return{echaf:B.construire(),niveau:N.construire(),mat:G.construire(),fleche:F.construire(),grue:{x:gx,y:hg,z:gz}};
}
const DRAPEAUX={};
function geoDrapeau(fac){
if(DRAPEAUX[fac])return DRAPEAUX[fac];
const L=13,H=8.5,g=new THREE.PlaneGeometry(L,H,12,6);
g.translate(L/2,-H/2,0);
const uv=g.attributes.uv;
for(let i=0;i<uv.count;i++)uv.setXY(i,R_DRAPEAU[0]+uv.getX(i)*(R_DRAPEAU[2]-R_DRAPEAU[0]),R_DRAPEAU[1]+uv.getY(i)*(R_DRAPEAU[3]-R_DRAPEAU[1]));
const base=Float32Array.from(g.attributes.position.array);
return(DRAPEAUX[fac]={g,base,L,t:-1});
}
function onduler(d,temps){
if(d.t===temps)return;d.t=temps;
const p=d.g.attributes.position,b=d.base;
for(let i=0;i<p.count;i++){
const x=b[i*3],y=b[i*3+1],k=x / d.L;
p.setXYZ(i,x-k*k*0.8,y-k*1.2+Math.sin(x*0.5-temps*4.6+y*0.2)*0.4*k,Math.sin(x*0.42-temps*5.2)*1.5*k+Math.sin(x*0.9-temps*7.1)*0.4*k);
}
p.needsUpdate=true;d.g.computeVertexNormals();
}
const matInvisible=new THREE.MeshBasicMaterial({visible:false});
let groupe,geoProxy;
function instancier(m,fnMat,sansFusion){
const g=new THREE.Group(),meshes=[];
const ajouter=(parent,geos)=>{
if(!sansFusion)geos=fusionner(geos);
for(const canal in geos){
const me=canal==='corps'?maillageCorps(geos[canal],fnMat(canal)):new THREE.Mesh(geos[canal],fnMat(canal));
me.userData.canal=canal;
if(canal!=='corps'){me.castShadow=sansFusion?ombreCanal(canal):false;me.receiveShadow=!LUMINEUX[canal];}
me.matrixAutoUpdate=false;
parent.add(me);meshes.push(me);
}
};
ajouter(g,m.geos);
const AF=sansFusion||(R3D.Batiments&&R3D.Batiments.animsJS)?null:animsFusionnees(m);
if(AF){const me=maillageCorps(AF.g,fnMat('corpsAnim'),'corpsAnim');me.matrixAutoUpdate=false;g.add(me);meshes.push(me);}
const anims=m.anims.filter(a=>!(AF&&AF.anims.has(a))).map(a=>{
const p=new THREE.Group();p.position.set(a.x,a.y,a.z);g.add(p);
if(a.type==='drapeau'){
const me=new THREE.Mesh(geoDrapeau(m.base).g,fnMat('drapeau'));me.userData.canal='drapeau';
me.castShadow=OMBRE_DRAPEAU&&!sansFusion;p.add(me);meshes.push(me);
}else ajouter(p,a.geos);
let enfant=null;
if(a.enfant&&a.enfant.geos){
enfant=new THREE.Group();enfant.position.set(a.enfant.x,a.enfant.y,a.enfant.z);
p.add(enfant);ajouter(enfant,a.enfant.geos);
}
let eclair=null;
if(enfant&&a.enfant.eclair&&a.enfant.eclair.geos){
const E=a.enfant.eclair;
eclair=new THREE.Group();eclair.position.set(E.x,E.y,E.z);eclair.scale.setScalar(0.001);
enfant.add(eclair);ajouter(eclair,E.geos);
}
let lourd=null;
if(enfant&&a.enfant.lourd&&a.enfant.lourd.geos){
const G=a.enfant.lourd;
lourd=new THREE.Group();lourd.position.set(G.x,G.y,G.z);lourd.visible=false;
enfant.add(lourd);ajouter(lourd,G.geos);
}
if(a.type==='lanceur'){p.rotation.y=-Math.PI/2;if(enfant)enfant.rotation.z=a.elevRepos;if(eclair)eclair.scale.setScalar(1);}
if(a.type==='galerie'&&a.role==='table')p.visible=false;
if(a.type==='fusee')p.visible=false;
if(a.type==='galerie'&&a.role==='vantail')p.rotation.y=a.rotY||0;
return{def:a,pivot:p,enfant,eclair,lourd};
});
return{groupe:g,meshes,anims};
}
const SEL={};
let matSelJ,matSelI,matSelN;
function geoSelection(taille){
if(SEL[taille])return SEL[taille];
const B=new Bati(),d=taille*TUILE/2+3,l=taille*TUILE*0.22,e=2.2;
for(const sx of[-1,1])for(const sz of[-1,1]){
B.boite('emis','#ffffff',sx*d-(sx>0?l:0),0,sz*d-e/2,sx*d+(sx<0?l:0),0.4,sz*d+e/2,{ao:0});
B.boite('emis','#ffffff',sx*d-e/2,0,sz*d-(sz>0?l:0),sx*d+e/2,0.4,sz*d+(sz<0?l:0),{ao:0});
}
return(SEL[taille]=B.construire().emis);
}
const etats=new Map();
function varianteBatiment(b){return b.ruine?'ruine':variante(b.camp);}
function creer(b){
const fac=varianteBatiment(b),m=modele(b.type,fac),t=m.taille*TUILE;
degagerEmprise(b.x,b.y,m.taille);
const racine=new THREE.Group();racine.userData.entId=b.id;
const inst=instancier(m,canal=>materiau(canal,fac,'normal'));
racine.add(inst.groupe);
let proxy;
if(m.volumes){
proxy=new THREE.Group();
for(const[x0,z0,x1,z1,hv]of m.volumes){
const v=new THREE.Mesh(geoProxy,matInvisible);
v.scale.set(x1-x0,hv,z1-z0);v.position.set((x0+x1)/2,hv/2,(z0+z1)/2);
proxy.add(v);
}
}else{
proxy=new THREE.Mesh(geoProxy,matInvisible);
proxy.scale.set(t-6,m.corps[4]+4,t-6);proxy.position.y=(m.corps[4]+4)/2;
}
proxy.userData.entId=b.id;racine.add(proxy);
const local=typeof campLocal==='function'?campLocal():'J';
const sel=new THREE.Mesh(geoSelection(m.taille),b.camp===local?matSelJ:b.camp==='N'?matSelN:matSelI);
sel.position.y=1.9;sel.visible=false;racine.add(sel);
groupe.add(racine);
return{b,camp:b.camp,ruine:!!b.ruine,fac,m,racine,inst,proxy,sel,etat:'normal',chantier:null,porte:0,
activite:(!b.enCours&&b.file&&b.file.length)?1:0,
phase:(b.id*0.618)%1,tFumee:Math.random()*0.3,tFeu:0,tChem:0,rally:null,
feux:inst.meshes.filter(me=>me.userData.canal==='feux'||me.userData.canal==='nuitF'),
lumieres:inst.meshes.filter(me=>me.userData.canal==='emis'||me.userData.canal==='nuit')};
}
function appliquerEtat(s){
const etat=s.etat;
for(const me of s.inst.meshes)me.material=materiau(me.userData.canal,s.fac,etat);
if(s.fac==='iaHostile')for(const me of s.inst.meshes)if(me.userData.canal==='corpsAnim')me.customDepthMaterial=ombreCorps(true,etat==='eteint');
}
function demarrerChantier(s){
const poste=prendrePoste(),E=s.m.echafaudage,objets=[];
for(const me of s.inst.meshes){
const c=me.userData.canal;
if(LUMINEUX[c]){me.visible=false;continue;}
me.material=matCoupable(poste,c,s.fac);me.castShadow=false;
}
const mk=(geos,parent)=>{geos=fusionner(geos);for(const c in geos)parent.add(c==='corps'?maillageCorps(geos[c],materiau(c,s.fac,'normal')):new THREE.Mesh(geos[c],materiau(c,s.fac,'normal')));};
const echaf=new THREE.Group();mk(E.echaf,echaf);s.racine.add(echaf);objets.push(echaf);
const niveau=new THREE.Group();mk(E.niveau,niveau);s.racine.add(niveau);objets.push(niveau);
const grue=new THREE.Group();mk(E.mat,grue);s.racine.add(grue);objets.push(grue);
const fleche=new THREE.Group();mk(E.fleche,fleche);fleche.position.set(E.grue.x,E.grue.y,E.grue.z);grue.add(fleche);
s.chantier={u:poste.u,poste,objets,niveau,fleche};
}
function finirChantier(s){
const C=s.chantier;if(!C)return;
for(const o of C.objets)s.racine.remove(o);
rendrePoste(C.poste);
for(const me of s.inst.meshes){me.visible=true;me.castShadow=me.userData.canal==='corps';}
s.chantier=null;
appliquerEtat(s);
}
let geoRallyMat,geoRallyFanion,geoRallyAnneau,matRallyMat,matRallyFanion,matRallyAnneau,matRallyLigne;
function creerRally(){
const g=new THREE.Group();
const mat=new THREE.Mesh(geoRallyMat,matRallyMat);mat.position.y=12;mat.castShadow=true;g.add(mat);
const fan=new THREE.Mesh(geoRallyFanion,matRallyFanion);fan.position.y=23.5;g.add(fan);
const an=new THREE.Mesh(geoRallyAnneau,matRallyAnneau);an.rotation.x=-Math.PI/2;an.position.y=0.6;g.add(an);
const lg=new THREE.BufferGeometry();lg.setAttribute('position',new THREE.Float32BufferAttribute([0,0,0,1,0,1],3));
const ligne=new THREE.Line(lg,matRallyLigne);ligne.frustumCulled=false;
groupe.add(g);groupe.add(ligne);
return{g,fan,an,ligne};
}
function majRally(s,b,temps){
const montrer=b.camp===(typeof campLocal==='function'?campLocal():'J')&&b.selectionne&&b.rally;
if(!montrer){if(s.rally){s.rally.g.visible=s.rally.ligne.visible=false;}return;}
if(!s.rally)s.rally=creerRally();
const R=s.rally,H=R3D.hauteurSol(b.rally.x,b.rally.y);
R.g.visible=R.ligne.visible=true;
R.g.position.set(b.rally.x,H,b.rally.y);
R.fan.rotation.y=Math.sin(temps*3)*0.25;
R.an.scale.setScalar(1+0.15*Math.sin(temps*4));
const p=R.ligne.geometry.attributes.position;
const dx=b.rally.x-b.x,dy=b.rally.y-b.y,L=Math.hypot(dx,dy)||1,r0=Math.min(L,s.m.taille*TUILE/2+4);
p.setXYZ(0,b.x+dx/L*r0,R3D.hauteurSol(b.x,b.y)+1.2,b.y+dy/L*r0);p.setXYZ(1,b.rally.x,H+1.2,b.rally.y);
p.needsUpdate=true;R.ligne.computeLineDistances();
}
function retirer(s){
groupe.remove(s.racine);
if(s.chantier){rendrePoste(s.chantier.poste);s.chantier=null;}
if(s.rally){groupe.remove(s.rally.g);groupe.remove(s.rally.ligne);s.rally.ligne.geometry.dispose();}
}
const E=()=>R3D.Effets;
function fumee(x,y,h,k){const e=E();if(e&&e.emettreFumee)e.emettreFumee(x,y,h,k);}
function feu(x,y,h,k){const e=E();if(e&&e.emettreFeu)e.emettreFeu(x,y,h,k);}
function fumeesTrappe(s,b,dt){
const T=s.m.trappe,cur=Number.isFinite(b.galT)?b.galT:null,prev=s.galPrec,E=R3D.Effets;
s.galPrec=cur;
if(!(dt>0)||s.chantier||cur===null||!E||!E.emettreFumeeGrise)return;
let p0;
if(prev===null||prev===undefined){if(cur>0.4)return;p0=-1e-6;}
else{if(cur<prev||cur-prev>0.5)return;p0=prev;}
const C=CYCLE_GALERIE,passe=x=>p0<x&&cur>=x;
const fg=(x,z,h,k)=>E.emettreFumeeGrise(b.x+x,b.y+z,h,k);
for(const[seuil,k]of[[0,1.8],[0.5,1.1],[1.1,0.7]])if(passe(seuil)){
for(const f of[-0.6,0,0.6]){
if(T.axe==='z'){fg(0,f*T.tz,T.margelle,k);fg(-T.tx,f*T.tz,T.margelle,k*0.6);fg(T.tx,f*T.tz,T.margelle,k*0.6);}
else{fg(f*T.tx,0,T.margelle,k);fg(f*T.tx,-T.tz,T.margelle,k*0.6);fg(f*T.tx,T.tz,T.margelle,k*0.6);}
}
}
const n=typeof b.galN==='number'?b.galN:9,lourd=b.galLourd===true;
const fin=C.depart+(lourd?0:C.ecart*(Math.min(2,n)-1))+0.2;
const q=t=>Math.floor((t-C.dresse)/0.3);
if(cur>=C.dresse&&p0<fin&&q(Math.min(cur,fin))>q(Math.max(p0,C.dresse-1e-6))){
for(const tb of T.tables){
const engagee=tb.charge==='lourd'?lourd:tb.charge==='leger'?!lourd&&tb.rang<n:tb.rang<n;
if(!engagee)continue;
for(const[sx,sz]of[[-1,-1],[1,-1],[-1,1],[1,1]])fg(tb.x+sx*tb.lx*1.15,sz*tb.lz*1.15,T.margelle+2.5,T.tables.length>1?1.6:3);
}
}
if(passe(C.ferme-0.5)&&E.emettrePoussiere){
for(const f of[-0.7,0,0.7]){
if(T.axe==='z'){E.emettrePoussiere(b.x-T.tx*1.1,b.y+f*T.tz,0.5);E.emettrePoussiere(b.x+T.tx*1.1,b.y+f*T.tz,0.5);}
else{E.emettrePoussiere(b.x+f*T.tx,b.y-T.tz*1.1,0.5);E.emettrePoussiere(b.x+f*T.tx,b.y+T.tz*1.1,0.5);}
}
}
}
function extinctionIA(s,temps,dt,etat){
if(s.kEteint===undefined){s.kEteint=s.animeVu?0:1;U_ARRET.value=U_TEMPS.value;}
s.kEteint=Math.min(1,s.kEteint+dt/(1+s.phase*0.8));
return s.kEteint>=1||Math.sin(temps*41+s.phase*20)*Math.sin(temps*13+s.phase*9)<s.kEteint-0.35?'eteint':etat;
}
function majBatiment(s,b,temps,dt){
const H=R3D.hauteurSol(b.x,b.y),m=s.m,phL=phaseLumieres(b.x,b.y);
s.racine.position.set(b.x,H,b.y);
if(b.enCours&&!s.chantier)demarrerChantier(s);
if(!b.enCours&&s.chantier)finirChantier(s);
if(s.chantier){
const p=Math.max(0,Math.min(1,b.progres)),hc0=m.corps[4]+2;
const C=s.chantier,hc=p<0.85?1.7+(p/0.85)*(hc0-1.7):hc0+(p-0.85)/0.15*(m.hMax-hc0+0.5);
C.u.value=H+hc;
C.niveau.visible=hc<m.corps[4]+0.5;
C.niveau.position.y=Math.min(hc,m.corps[4]);
C.fleche.rotation.y=-0.8+Math.sin(temps*0.22+s.phase*6)*0.9;
}
const ref=b.pvMax*(b.enCours?0.1+0.9*Math.min(1,b.progres):1);
const k=b.pv / Math.max(1,ref);
const etat=b.ruine?'normal':k<0.25&&!b.enCours?'critique':k<0.5?'abime':'normal';
const eteint=s.fac==='iaHostile'&&iaEteinte(b);
const aspect=eteint?extinctionIA(s,temps,dt,etat):etat;
if(aspect!==s.etat){s.etat=aspect;if(!s.chantier)appliquerEtat(s);}
if(dt>0&&etat!=='normal'&&m.points.length){
s.tFumee-=dt;
if(s.tFumee<=0){
s.tFumee=etat==='critique'?0.16:0.3;
const p=m.points[Math.floor(Math.random()*m.points.length)];
fumee(b.x+p[0]+(Math.random()-.5)*6,b.y+p[2]+(Math.random()-.5)*6,H+p[1],etat==='critique'?0.9:0.55);
}
if(etat==='critique'){
s.tFeu-=dt;
if(s.tFeu<=0){
s.tFeu=0.14;
const p=m.points[Math.floor(Math.random()*Math.min(3,m.points.length))];
feu(b.x+p[0]+(Math.random()-.5)*8,b.y+p[2]+(Math.random()-.5)*8,H+p[1],0.8);
}
}
}
const prod=!eteint&&!b.enCours&&((b.file&&b.file.length>0)||b.assemble===true);
if(dt>0)s.activite+=((prod?1:0)-s.activite)*Math.min(1,dt*1.2);
if(prod&&dt>0&&m.cheminees.length){
s.tChem-=dt;
if(s.tChem<=0){s.tChem=0.22;for(const c of m.cheminees)fumee(b.x+c[0],b.y+c[2],H+c[1],0.45);}
}
if(m.trappe)fumeesTrappe(s,b,dt);
if(m.vapeur&&!b.enCours&&dt>0){
s.tVap=(s.tVap||0)-dt;
if(s.tVap<=0){s.tVap=0.3;for(const c of m.vapeur)fumee(b.x+c[0],b.y+c[2],H+c[1],0.55);}
}
for(const a of s.inst.anims){
const d=a.def;
if(d.type==='rotation')a.pivot.rotation.y=phL*6.28+temps*d.vitesse;
else if(d.type==='balayage')a.pivot.rotation.y=d.base+Math.sin(temps*d.vitesse+phL*6.28)*d.amplitude;
else if(d.type==='balancier')a.pivot.rotation.z=Math.sin(temps*d.vitesse+s.phase*6.28)*d.amplitude;
else if(d.type==='porte')a.pivot.scale.y=Math.max(0.06,1-0.94*s.activite);
else if(d.type==='pont')a.pivot.position.z=d.z+Math.sin(temps*0.45+s.phase*6.28)*d.amplitude*s.activite;
else if(d.type==='galerie'){
const p=poseTrappe(b.galT,b.galN,_poseT);
if(d.role==='vantail')a.pivot.rotation.set(0,d.rotY||0,-d.cote*Math.PI*p.vantaux);
else{
const cycleLourd=b.galLourd===true;
const engagee=d.charge==='lourd'?cycleLourd:d.charge==='leger'?!cycleLourd&&d.rang<p.n:d.rang<p.n;
const actif=engagee&&p.ouverte&&!s.chantier;
a.pivot.visible=actif&&p.table>0;
a.pivot.position.y=d.y-d.course*(1-(actif?p.table:0));
const lourd=d.charge==='lourd'||(d.charge==='mixte'&&cycleLourd&&!!a.lourd);
if(a.enfant)a.enfant.rotation.set(lourd?Math.PI/2:d.levee,Math.PI,0);
const parti=actif&&p.t>=CYCLE_GALERIE.depart+CYCLE_GALERIE.ecart*(lourd?0:d.rang);
if(a.eclair){a.eclair.visible=!lourd;a.eclair.scale.setScalar(parti?0.001:1);}
if(a.lourd){a.lourd.visible=lourd;a.lourd.scale.setScalar(parti?0.001:1);}
}
}
else if(d.type==='fusee'){
const q=b.sat,T=b.def&&b.def.satellite?b.def.satellite.temps:45;
let reste=q?+q.fabT||0:0;
if(d.etage===0){
if(q&&q.fab>0&&reste===Math.round(reste)&&reste>0){
if(s.satRef!==reste||!(s.satT<=reste)){s.satRef=reste;s.satT=reste;}
else if(dt>0)s.satT=Math.max(reste-1,s.satT-dt);
reste=s.satT;
}else{s.satRef=null;s.satT=reste;}
s.satReste=reste;
poseFusee(q&&q.fab>0&&!s.chantier?{fab:q.fab,fabT:reste}:null,T,_poseF);
if(dt>0&&_poseF.fumee){
s.tFusee=(s.tFusee||0)-dt;
if(s.tFusee<=0){
s.tFusee=_poseF.vol>0?0.05:0.16;
const wx=b.x+d.x,wy=b.y+d.z,hf=H+d.y+_poseF.hauteur;
const fumee=(x,y,h,k)=>{const e=E();if(e&&e.emettreFumeeGrise)e.emettreFumeeGrise(x,y,h,k);else if(e&&e.emettreFumee)e.emettreFumee(x,y,h,k);};
if(_poseF.vol>0){
if(_poseF.echelle>0.05){feu(wx,wy,hf-3,1);feu(wx+(Math.random()-.5)*3,wy+(Math.random()-.5)*3,hf-8,0.8);fumee(wx,wy,hf-12,0.9);}
if(_poseF.vol<0.35)fumee(wx+(Math.random()-.5)*26,wy+(Math.random()-.5)*26,H+d.y,1);
}else fumee(wx+(Math.random()-.5)*14,wy+(Math.random()-.5)*14,H+d.y-1,0.5);
}
}
}
const e=_poseF.etages[d.etage]||0;
a.pivot.visible=e>0;
if(e>0){
a.pivot.position.y=d.y+_poseF.hauteur;
a.pivot.scale.set(_poseF.echelle,Math.max(0.001,e)*_poseF.echelle,_poseF.echelle);
}
}
else if(d.type==='lanceur'){
const p=poseLanceur(temps-b.intT),ang=Number.isFinite(b.angleT)?b.angleT:Math.PI/2;
const elev=d.elevRepos+(d.elevTir-d.elevRepos)*p.levee;
a.pivot.rotation.y=-ang;
if(a.enfant)a.enfant.rotation.z=elev;
if(a.eclair){
const E=d.enfant.eclair,dist=d.course*p.vol*p.vol;
a.eclair.position.x=E.x+dist;
a.eclair.scale.setScalar(p.parti||s.chantier?0.001:1);
if(dt>0&&p.vol>0&&p.vol<0.75&&!s.chantier){
const ce=Math.cos(elev),se=Math.sin(elev),u=E.x+dist*0.45;
const lx=d.enfant.x+u*ce-E.y*se,ly=d.enfant.y+u*se+E.y*ce,lz=d.enfant.z+E.z;
const wx=b.x+d.x+lx*Math.cos(ang)-lz*Math.sin(ang),wy=b.y+d.z+lx*Math.sin(ang)+lz*Math.cos(ang);
if(p.vol<0.4)feu(wx,wy,H+d.y+ly,0.7);
fumee(wx,wy,H+d.y+ly,0.6);
}
}
}
else if(d.type==='arme'){
const ang=typeof b.angleT==='number'?b.angleT:Math.PI/2;
a.pivot.rotation.y=-ang;
if(a.enfant){
const tir=temps-(typeof b.tirT==='number'?b.tirT:-99);
const k=(tir>=0&&tir<0.15)?1-tir/0.15:0;
a.enfant.position.x=d.enfant.x-k*(d.recul||0);
if(s.fac==='iaHostile')a.enfant.rotation.z=eteint?-0.2*s.kEteint:0;
if(a.eclair){
const on=k>0.25&&!s.chantier;
a.eclair.scale.setScalar(on?0.5+k*0.7:0.001);
if(on)a.eclair.rotation.x=temps*37%6.28;
}
}
}
}
const allume=((temps*0.8+phL)%1)<0.4;
for(const f of s.feux)f.visible=!s.chantier&&allume;
if(!s.chantier&&etat==='critique'){const vac=Math.sin(temps*23+phL*40)>0.3;for(const l of s.lumieres)l.visible=vac;}
else if(!s.chantier)for(const l of s.lumieres)l.visible=true;
if(dt>0)s.animeVu=true;
s.sel.visible=!!b.selectionne;
majRally(s,b,temps);
}
const MAX_DECOMBRES=20,decombres=[],GEO_DECOMBRES={};
const VIE_DECOMBRES=90,ENFONCEMENT=18,PROFONDEUR=26;
function poserDecombres(s){
const b=s.b,taille=s.m.taille,v=b.id%2,aero=s.m.type==='aeroport'||s.m.type==='baseFurtive',cle=(aero?'aero':taille)+s.fac+v;
const demiB=taille*TUILE/2;
for(const[id,o]of etats)if(o!==s&&!o.b.mort&&
Math.abs(o.b.x-b.x)<demiB+o.m.taille*TUILE/2-3&&Math.abs(o.b.y-b.y)<demiB+o.m.taille*TUILE/2-3)return;
const geos=geoDecombres(taille,s.fac,v,s.m.type);
if(decombres.length>=MAX_DECOMBRES)enleverDecombres(decombres[0]);
const g=new THREE.Group();
const fg=fusionner(geos);
for(const c in fg){const me=c==='corps'?maillageCorps(fg[c],materiau(c,s.fac,'normal')):new THREE.Mesh(fg[c],materiau(c,s.fac,'normal'));me.receiveShadow=true;g.add(me);}
const sol=R3D.hauteurSol(b.x,b.y);
g.position.set(b.x,sol,b.y);
g.rotation.y=aero?0:Math.floor(Math.random()*4)*Math.PI/2;
groupe.add(g);
decombres.push({g,x:b.x,y:b.y,sol,demi:taille*TUILE/2-3,r:taille*TUILE*0.3,reste:22,t:1.5,age:0});
}
function geoDecombres(taille,fac,v,type){
const aero=type==='aeroport'||type==='baseFurtive',cle=(aero?'aero':taille)+fac+v;
return GEO_DECOMBRES[cle]||(GEO_DECOMBRES[cle]=fabriquerDecombres(taille,fac,101+taille*13+v*7+facBase(fac).length,type));
}
function enleverDecombres(d){
const i=decombres.indexOf(d);if(i<0)return;
decombres.splice(i,1);groupe.remove(d.g);
}
function degagerEmprise(x,y,taille){
const demi=taille*TUILE/2;
for(const d of decombres.slice())
if(Math.abs(d.x-x)<demi+d.demi&&Math.abs(d.y-y)<demi+d.demi)enleverDecombres(d);
}
function majDecombres(dt){
if(dt<=0)return;
for(const d of decombres.slice()){
d.age+=dt;
if(d.age>=VIE_DECOMBRES){enleverDecombres(d);continue;}
const k=(d.age-(VIE_DECOMBRES-ENFONCEMENT)) / ENFONCEMENT;
if(k>0)d.g.position.y=d.sol-k*k*PROFONDEUR;
if(d.reste<=0)continue;
d.reste-=dt;d.t-=dt;
if(d.t<=0){d.t=0.9;fumee(d.x+(Math.random()-.5)*d.r,d.y+(Math.random()-.5)*d.r,4,0.1+0.25*d.reste/22);}
}
}
const CR_PAR_CHAMP=36,RAYON_CHAMP=48,RAYON_TACHE=58,SECT_TACHE=18,STRIDE_CR=10;
const COUL_CRISTAUX=[lin('#f4f2ee'),lin('#f2bccb'),lin('#aee9e1')];
const LUEUR_AMBIANCE={midi:0.04,aube:0.2,crepuscule:0.28,brume:0.22};
let champs=null,geoCristal=null,matCristal=null,matTache=null;
const _cP=new THREE.Vector3(),_cQ=new THREE.Quaternion(),_cS=new THREE.Vector3(),
_cM=new THREE.Matrix4(),_cE=new THREE.Euler(),_mZ=new THREE.Matrix4().makeScale(0,0,0);
function aleaGraine(graine){
let s=(graine>>>0)||1;
return()=>{s=(s+0x6D2B79F5)>>>0;let t=s;t=Math.imul(t^t>>>15,t|1);
t^=t+Math.imul(t^t>>>7,t|61);return((t^t>>>14)>>>0) / 4294967296;};
}
function fabriquerCristal(){
const pos=[],nf=6,yb=-0.25,yh=0.7,rh=0.78,pointe=[0.08,1,-0.05];
const pt=(r,a,y)=>[r*Math.cos(a),y,r*Math.sin(a)];
for(let i=0;i<nf;i++){
const a0=i/nf*Math.PI*2,a1=(i+1)/nf*Math.PI*2;
const b0=pt(1,a0,yb),b1=pt(1,a1,yb),h0=pt(rh,a0,yh),h1=pt(rh,a1,yh);
pos.push(...b0,...h0,...b1,...b1,...h0,...h1,...h0,...pointe,...h1);
}
const g=new THREE.BufferGeometry();
g.setAttribute('position',new THREE.Float32BufferAttribute(pos,3));
g.computeVertexNormals();
return g;
}
function materiauxChamps(){
geoCristal=fabriquerCristal();
matCristal=new THREE.MeshStandardMaterial({color:0xffffff,roughness:0.3,metalness:0,
emissive:lin('#dff3f5'),emissiveIntensity:LUEUR_AMBIANCE.midi});
const cv=document.createElement('canvas');cv.width=64;cv.height=4;
const cx=cv.getContext('2d'),gr=cx.createLinearGradient(0,0,64,0);
gr.addColorStop(0,'rgba(255,255,255,0.92)');gr.addColorStop(0.6,'rgba(255,255,255,0.7)');
gr.addColorStop(1,'rgba(255,255,255,0)');
cx.fillStyle=gr;cx.fillRect(0,0,64,4);
const tex=new THREE.CanvasTexture(cv);
tex.wrapS=tex.wrapT=THREE.ClampToEdgeWrapping;
matTache=new THREE.MeshStandardMaterial({color:lin('#bdb7ad'),map:tex,transparent:true,depthWrite:false,
roughness:1,metalness:0,polygonOffset:true,polygonOffsetFactor:-2,polygonOffsetUnits:-2});
}
function construireChamps(liste){
if(!geoCristal)materiauxChamps();
if(champs){groupe.remove(champs.cristaux);groupe.remove(champs.tache);champs.tache.geometry.dispose();}
const N=liste.length,NC=N*CR_PAR_CHAMP;
const D=new Float32Array(NC*STRIDE_CR),sig=new Float32Array(N*2);
const cristaux=new THREE.InstancedMesh(geoCristal,matCristal,NC);
cristaux.castShadow=true;cristaux.receiveShadow=true;
cristaux.frustumCulled=false;
const VPC=1+2*SECT_TACHE,posT=new Float32Array(N*VPC*3),uvT=new Float32Array(N*VPC*2),idx=[];
for(let i=0;i<N;i++){
const n=liste[i];sig[i*2]=n.x;sig[i*2+1]=n.y;
const r=aleaGraine(Math.imul(Math.round(n.x),73856093)^Math.imul(Math.round(n.y),19349663)^0x5a17);
const nbAmas=3+Math.floor(r()*3),amas=[];
for(let a=0;a<nbAmas;a++){
const d=a===0?r()*8:16+r()*20,an=r()*Math.PI*2;
amas.push(Math.cos(an)*d,Math.sin(an)*d);
}
const pb=0.35+r()*0.4,pr=r()*0.55,pt=r()*0.55,tot=pb+pr+pt;
for(let j=0;j<CR_PAR_CHAMP;j++){
const a=j%nbAmas,coeur=j<nbAmas,epars=j>=CR_PAR_CHAMP-8;
const d=epars?0:Math.pow(r(),0.7)*(coeur?2:15),an=r()*Math.PI*2;
let px=amas[a*2]+Math.cos(an)*d,pz=amas[a*2+1]+Math.sin(an)*d;
if(epars){const re=RAYON_CHAMP*Math.sqrt(r()),ae=r()*Math.PI*2;px=Math.cos(ae)*re;pz=Math.sin(ae)*re;}
const dc=Math.hypot(px,pz);
if(dc>RAYON_CHAMP){px*=RAYON_CHAMP/dc;pz*=RAYON_CHAMP/dc;}
const eclat=epars||(!coeur&&r()<0.28);
const h=eclat?2.5+r()*2:(6+r()*12)*(coeur?1.35:1.15-d/13*0.4);
const ray=eclat?h*(0.6+r()*0.3):h*(0.2+r()*0.12);
const rang=j===0?0:coeur?r()*0.08:Math.min(0.97,Math.min(1,dc/RAYON_CHAMP)*0.7+r()*0.3);
_cE.set((r()-0.5)*0.8,r()*Math.PI*2,(r()-0.5)*0.8);_cQ.setFromEuler(_cE);
const o=(i*CR_PAR_CHAMP+j)*STRIDE_CR,wx=n.x+px,wz=n.y+pz;
D[o]=wx;D[o+1]=R3D.hauteurSol(wx,wz);D[o+2]=wz;
D[o+3]=_cQ.x;D[o+4]=_cQ.y;D[o+5]=_cQ.z;D[o+6]=_cQ.w;
D[o+7]=ray;D[o+8]=h;D[o+9]=rang;
const c=r()*tot;
cristaux.setColorAt(i*CR_PAR_CHAMP+j,COUL_CRISTAUX[c<pb?0:c<pb+pr?1:2]);
cristaux.setMatrixAt(i*CR_PAR_CHAMP+j,_mZ);
}
const v0=i*VPC;
const poser=(v,x,z,u)=>{posT[v*3]=x;posT[v*3+1]=R3D.hauteurSol(x,z)+0.5;posT[v*3+2]=z;uvT[v*2]=u;uvT[v*2+1]=0.5;};
poser(v0,n.x,n.y,0);
for(let s=0;s<SECT_TACHE;s++){
const an=s/SECT_TACHE*Math.PI*2,R=RAYON_TACHE*(0.82+r()*0.3);
poser(v0+1+s,n.x+Math.cos(an)*R*0.5,n.y+Math.sin(an)*R*0.5,0.5);
poser(v0+1+SECT_TACHE+s,n.x+Math.cos(an)*R,n.y+Math.sin(an)*R,1);
const s1=(s+1)%SECT_TACHE,m0=v0+1+s,m1=v0+1+s1,e0=m0+SECT_TACHE,e1=m1+SECT_TACHE;
idx.push(v0,m1,m0,m0,m1,e1,m0,e1,e0);
}
}
cristaux.instanceMatrix.needsUpdate=true;
if(cristaux.instanceColor)cristaux.instanceColor.needsUpdate=true;
const gT=new THREE.BufferGeometry();
gT.setAttribute('position',new THREE.BufferAttribute(posT,3));
gT.setAttribute('uv',new THREE.BufferAttribute(uvT,2));
gT.setIndex(idx);gT.computeVertexNormals();
const tache=new THREE.Mesh(gT,matTache);
tache.receiveShadow=true;tache.renderOrder=-1;tache.frustumCulled=false;
groupe.add(tache);groupe.add(cristaux);
champs={liste,N,VPC,D,sig,cristaux,tache,posRef:posT.slice(),k:new Float32Array(N).fill(-1)};
}
function majChamps(liste){
if(!groupe)return;
if(!liste||!liste.length){if(champs)champs.cristaux.visible=champs.tache.visible=false;return;}
let refaire=!champs||champs.liste!==liste||champs.N!==liste.length;
if(!refaire)for(let i=0;i<champs.N;i++)
if(champs.sig[i*2]!==liste[i].x||champs.sig[i*2+1]!==liste[i].y){refaire=true;break;}
if(refaire)construireChamps(liste);
const C=champs;C.cristaux.visible=C.tache.visible=true;
const lueur=LUEUR_AMBIANCE[R3D.ambiance];
matCristal.emissiveIntensity=lueur===undefined?0.1:lueur;
let mM=false,mT=false;
const pos=C.tache.geometry.attributes.position;
for(let i=0;i<C.N;i++){
const n=liste[i];
const k=n.reste<=0?0:Math.max(0.01,Math.round((n.max>0?Math.min(1,n.reste/n.max):0)*100)/100);
if(k===C.k[i])continue;
const etaitVide=C.k[i]===0;
C.k[i]=k;mM=true;
const taille=0.7+0.3*k;
for(let j=0;j<CR_PAR_CHAMP;j++){
const o=(i*CR_PAR_CHAMP+j)*STRIDE_CR;
const s=k<=0?0:Math.min(1,(k-C.D[o+9]*0.65)/0.12);
if(s<=0){C.cristaux.setMatrixAt(i*CR_PAR_CHAMP+j,_mZ);continue;}
const f=(0.35+0.65*s)*taille;
_cP.set(C.D[o],C.D[o+1],C.D[o+2]);_cQ.set(C.D[o+3],C.D[o+4],C.D[o+5],C.D[o+6]);
_cS.set(C.D[o+7]*f,C.D[o+8]*f,C.D[o+7]*f);
C.cristaux.setMatrixAt(i*CR_PAR_CHAMP+j,_cM.compose(_cP,_cQ,_cS));
}
if(k===0||etaitVide){
const a=pos.array,v0=i*C.VPC*3;
for(let v=0;v<C.VPC*3;v++)a[v0+v]=k===0?C.posRef[v0+(v%3)]:C.posRef[v0+v];
mT=true;
}
}
if(mM)C.cristaux.instanceMatrix.needsUpdate=true;
if(mT)pos.needsUpdate=true;
}
let temoins=null,imagesTemoins=0;
let fantomeObj=null,fantomeCle="",matFantomeOK,matFantomeKO,matFantomeOKu,matFantomeKOu,matGrille,matEmprise;
const GRILLES={};
function grilleEmprise(taille){
if(GRILLES[taille])return GRILLES[taille];
const t=taille*TUILE,pts=[];
for(let i=0;i<=taille;i++){const v=-t/2+i*TUILE;pts.push(v,0,-t/2,v,0,t/2,-t/2,0,v,t/2,0,v);}
const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.Float32BufferAttribute(pts,3));
const plan=new THREE.PlaneGeometry(t,t).rotateX(-Math.PI/2);
return(GRILLES[taille]={lignes:g,plan});
}
function construireFantome(type,fac){
const m=modele(type,fac),racine=new THREE.Group();
const inst=instancier(m,()=>matFantomeOK,true);
for(const me of inst.meshes){me.castShadow=me.receiveShadow=false;if(me.userData.canal==='decal'||CANAUX_NUIT[me.userData.canal])me.visible=false;}
racine.add(inst.groupe);
const G=grilleEmprise(m.taille);
const lignes=new THREE.LineSegments(G.lignes,matGrille);lignes.position.y=1.2;racine.add(lignes);
const plan=new THREE.Mesh(G.plan,matEmprise);plan.position.y=1.0;racine.add(plan);
racine.userData.inst=inst;
return racine;
}
const IMAGES_PRECHAUFFE=3;
let prechauffe=null,imagesPrechauffe=0;
function variantesPresentes(){
const v=new Set(['halden','karsk','neutre']);
if(typeof camps!=='undefined'&&camps)for(const id in camps){
if(id==='Z')continue;
try{const f=variante(id);if(PAL[facBase(f)])v.add(f);}catch(e){}
}
return[...v];
}
function typesPossibles(base){
const out=[];
if(typeof BATIMENTS==='undefined')return out;
if(base==='iaHostile')return Object.keys(FABRIQUES_IA).filter(t=>BATIMENTS[t]);
const F=typeof FACTIONS!=='undefined'?FACTIONS:{};
const propres=f=>{const x=F[f]||{};return[x.special,x.defense,x.galerie].concat(x.extras||[]).filter(Boolean);};
const miens=new Set(propres(base)),autres=new Set();
for(const f in F)if(f!==base)for(const t of propres(f))autres.add(t);
for(const type in BATIMENTS){
if(!!BATIMENTS[type].neutre!==(base==='neutre'))continue;
if(autres.has(type)&&!miens.has(type))continue;
out.push(type);
}
return out;
}
function prechaufferBatiments(){
if(!groupe||typeof BATIMENTS==='undefined')return null;
const t0=performance.now();
if(prechauffe){groupe.remove(prechauffe);prechauffe=null;}
const P=new THREE.Group();P.name='prechauffage-batiments';P.position.set(0,-10000,0);
let nbModeles=0,nbMaillages=0;
const poser=(geo,mat,ombre)=>{
const me=new THREE.Mesh(geo,mat);
me.frustumCulled=false;me.castShadow=!!ombre;me.receiveShadow=true;
if(geo.attributes.aCanal)me.customDepthMaterial=ombreCorps(!!geo.attributes.aPivot);
P.add(me);nbMaillages++;
};
const poserGeos=(geos,fac)=>{
if(!geos)return;
geos=fusionner(geos);
for(const c in geos){
if(CANAUX_NUIT[c])continue;
poser(geos[c],materiau(c,fac,'normal'),c==='corps'||(c==='drapeau'&&OMBRE_DRAPEAU));
materiau(c,fac,'abime');materiau(c,fac,'critique');
}
};
const variantes=variantesPresentes();
let msModeles=0;
for(const fac of variantes){
for(const type of typesPossibles(facBase(fac))){
let m,a0=performance.now();
try{m=modele(type,fac);}catch(e){continue;}
msModeles+=performance.now()-a0;
nbModeles++;
poserGeos(m.geos,fac);
const AF=animsFusionnees(m);
if(AF){poser(AF.g,materiau('corpsAnim',fac,'normal'),true);materiau('corpsAnim',fac,'abime');materiau('corpsAnim',fac,'critique');}
for(const a of m.anims){
if(a.type==='drapeau')poser(geoDrapeau(m.base).g,materiau('drapeau',fac,'normal'),true);
if(!(AF&&AF.anims.has(a)))poserGeos(a.geos,fac);
if(a.enfant){poserGeos(a.enfant.geos,fac);if(a.enfant.eclair)poserGeos(a.enfant.eclair.geos,fac);if(a.enfant.lourd)poserGeos(a.enfant.lourd.geos,fac);}
}
const E=m.echafaudage;
if(E){poserGeos(E.echaf,fac);poserGeos(E.niveau,fac);poserGeos(E.mat,fac);poserGeos(E.fleche,fac);}
}
}
const temoinCorps=fusionner(new Bati(1).boite('opaque','#888888',0,0,0,1,1,1).construire());
for(const fac of variantes){
poser(temoinCorps.corps,materiau('corps',fac,'normal'),true);
materiau('corps',fac,'abime');materiau('corps',fac,'critique');
for(const c of['decal','drapeau'])poser(geoProxy,materiau(c,fac,'normal'),c==='drapeau'&&OMBRE_DRAPEAU);
}
poser(geoProxy,temoinNuit());
const tailles=new Set();for(const type in BATIMENTS)tailles.add(BATIMENTS[type].taille);
const unModele=MODELES[Object.keys(MODELES)[0]];
if(unModele&&unModele.geos.opaque){poser(unModele.geos.opaque,matFantomeOK,false);poser(unModele.geos.opaque,matFantomeKO,false);}
poser(geoProxy,matFantomeOKu,false);poser(geoProxy,matFantomeKOu,false);
for(const t of tailles){
const sg=geoSelection(t);poser(sg,matSelJ);poser(sg,matSelI);poser(sg,matSelN);
const G=grilleEmprise(t),l=new THREE.LineSegments(G.lignes,matGrille);l.frustumCulled=false;P.add(l);
poser(G.plan,matEmprise);
}
poser(geoRallyMat,matRallyMat,true);poser(geoRallyFanion,matRallyFanion);poser(geoRallyAnneau,matRallyAnneau);
const lg=new THREE.BufferGeometry();lg.setAttribute('position',new THREE.Float32BufferAttribute([0,0,0,1,0,1],3));
const ligne=new THREE.Line(lg,matRallyLigne);ligne.computeLineDistances();ligne.frustumCulled=false;P.add(ligne);
groupe.add(P);prechauffe=P;imagesPrechauffe=IMAGES_PRECHAUFFE;
if(temoins){temoins.visible=true;imagesTemoins=Math.max(imagesTemoins,IMAGES_PRECHAUFFE);}
return{modeles:nbModeles,maillages:nbMaillages,variantes:variantes.length,ms:Math.round(performance.now()-t0),
msModeles:Math.round(msModeles)};
}
let fileModeles=[],signatureCamps='',tourCamps=0;
function majFileModeles(){
if(++tourCamps<15)return;
tourCamps=0;
if(typeof camps==='undefined'||!camps)return;
let sig='';
for(const id in camps){try{sig+=variante(id)+',';}catch(e){}}
if(sig===signatureCamps)return;
signatureCamps=sig;fileModeles=[];
for(const fac of variantesPresentes())for(const type of typesPossibles(facBase(fac)))
if(!MODELES[type+'_'+fac])fileModeles.push([type,fac]);
if(camps.Z&&typeof IA_HOSTILE!=='undefined')for(const type of new Set([...IA_HOSTILE.base.depart,...IA_HOSTILE.base.croissance]))
if(!MODELES[type+'_'+variante('Z')])fileModeles.push([type,variante('Z')]);
}
function avancerFileModeles(){
majFileModeles();
while(fileModeles.length){
const[type,fac]=fileModeles.shift();
if(MODELES[type+'_'+fac])continue;
try{modele(type,fac);}catch(e){}
return;
}
}
R3D.Batiments={
HAUTEUR_PISTE:H_PISTE,
get CYCLE_GALERIE(){return Object.assign({},CYCLE_GALERIE);},
poseTrappe(galT,galN){return poseTrappe(galT,galN);},
poseFusee(sat,temps){return poseFusee(sat,temps);},
get FUSEE(){return Object.assign({},FUSEE);},
animsModele(type,camp){return modele(type,variante(camp)).anims.map(x=>({type:x.type,etage:x.etage,geos:!!x.geos}));},
infoModele(type,fac){
const m=modele(type,fac);
let sommets=0;for(const c in m.geos)sommets+=m.geos[c].attributes.position.count;
return{sansModele:!FABRIQUES[type]&&!(FABRIQUES_IA[type]&&facBase(fac)==='iaHostile'),hMax:m.hMax,canaux:Object.keys(m.geos).sort(),sommets,vapeur:!!m.vapeur};
},
departGalerie(type,camp,rang,lourd){return departGalerie(type,variante(camp),rang,lourd);},
get reglageTrappe(){return TRAPPE;},
init(){
groupe=new THREE.Group();groupe.name='batiments';R3D.scene.add(groupe);
geoProxy=new THREE.BoxGeometry(1,1,1);
matSelJ=new THREE.MeshBasicMaterial({color:lin('#5dff7c'),transparent:true,opacity:0.9,depthWrite:false,toneMapped:false});
matSelI=new THREE.MeshBasicMaterial({color:lin('#ff5a43'),transparent:true,opacity:0.9,depthWrite:false,toneMapped:false});
matSelN=new THREE.MeshBasicMaterial({color:lin('#bfe3ff'),transparent:true,opacity:0.9,depthWrite:false,toneMapped:false});
const fant=(c,em,vc)=>new THREE.MeshStandardMaterial({color:lin(c),emissive:lin(em),vertexColors:vc,
roughness:0.7,transparent:true,opacity:0.62});
matFantomeOK=fant('#9dffb0','#145a24',true);matFantomeKO=fant('#ff9a8a','#6a140c',true);
matFantomeOKu=fant('#5dff7c','#1f7a35',false);matFantomeKOu=fant('#ff4a3a','#8a2014',false);
matGrille=new THREE.LineBasicMaterial({color:lin('#5dff7c'),transparent:true,opacity:0.85,depthWrite:false,toneMapped:false});
matEmprise=new THREE.MeshBasicMaterial({color:lin('#5dff7c'),transparent:true,opacity:0.16,depthWrite:false,toneMapped:false});
geoRallyMat=new THREE.CylinderGeometry(0.8,0.8,24,6);
geoRallyFanion=new THREE.BufferGeometry();
geoRallyFanion.setAttribute('position',new THREE.Float32BufferAttribute([0,0.5,0,0,-8.5,0,16,-4,0,0,0.5,0,16,-4,0,0,-8.5,0],3));
geoRallyFanion.computeVertexNormals();
geoRallyAnneau=new THREE.RingGeometry(6.5,9.5,32);
matRallyMat=new THREE.MeshStandardMaterial({color:lin('#d9dcdc'),roughness:0.5});
matRallyFanion=new THREE.MeshBasicMaterial({color:lin('#5dff7c'),side:THREE.DoubleSide,toneMapped:false});
matRallyAnneau=new THREE.MeshBasicMaterial({color:lin('#5dff7c'),transparent:true,opacity:0.8,depthWrite:false,toneMapped:false,side:THREE.DoubleSide});
matRallyLigne=new THREE.LineDashedMaterial({color:lin('#5dff7c'),dashSize:8,gapSize:6,transparent:true,opacity:0.85,toneMapped:false});
if(typeof noeuds!=='undefined')majChamps(noeuds);
const temoin=prendrePoste();temoin.u.value=-1e6;
const geoTemoin=new THREE.BufferGeometry();
geoTemoin.setAttribute('position',new THREE.Float32BufferAttribute([0,0,0,0,0,0,0,0,0],3));
geoTemoin.setAttribute('normal',new THREE.Float32BufferAttribute([0,1,0,0,1,0,0,1,0],3));
geoTemoin.setAttribute('uv',new THREE.Float32BufferAttribute([0,0,0,0,0,0],2));
geoTemoin.setAttribute('color',new THREE.Float32BufferAttribute([1,1,1,1,1,1,1,1,1],3));
geoTemoin.setAttribute('aCanal',new THREE.Float32BufferAttribute([0,0,0],1));
geoTemoin.setAttribute('aPivot',new THREE.Float32BufferAttribute(new Array(12).fill(0),4));
geoTemoin.setAttribute('aAnimB',new THREE.Float32BufferAttribute([0,0,1,0,0,1,0,0,1],3));
temoins=new THREE.Group();temoins.name='temoins-chantier';
for(const fac of Object.keys(FACTIONS))for(const c of CANAUX_COUPABLES){
const me=new THREE.Mesh(geoTemoin,matCoupable(temoin,c,fac));
me.frustumCulled=false;me.castShadow=false;me.receiveShadow=true;temoins.add(me);
}
groupe.add(temoins);imagesTemoins=3;
},
hauteurBarre(type,fac){
if(!BATIMENTS[type])return 0;
const facs=fac&&FACTIONS[fac]?[fac]:!FABRIQUES[type]&&FABRIQUES_IA[type]?['iaHostile']:FABRIQUES[type]?Object.keys(FABRIQUES[type]):Object.keys(FACTIONS);
let h=0;
for(const f of facs)h=Math.max(h,modele(type,f).corps[4]);
return h+6;
},
sync(ents,listeNoeuds,temps,dt){
if(!groupe)return;
if(imagesTemoins>0&&--imagesTemoins===0)temoins.visible=false;
if(imagesPrechauffe>0&&--imagesPrechauffe===0&&prechauffe){groupe.remove(prechauffe);prechauffe=null;}
for(const fac in DRAPEAUX)onduler(DRAPEAUX[fac],temps);
U_TEMPS.value=temps;
majNuit();
const pulse=0.7+0.3*Math.sin(temps*6);
matSelJ.opacity=matSelI.opacity=matSelN.opacity=pulse;
const vus=new Set();
for(const b of ents){
if(b.est!=='batiment'||!camps[b.camp])continue;
vus.add(b.id);
let s=etats.get(b.id);
if(s&&(s.camp!==b.camp||s.ruine!==!!b.ruine)){retirer(s);etats.delete(b.id);s=null;}
if(!s){s=creer(b);etats.set(b.id,s);}
majBatiment(s,b,temps,dt);
}
for(const[id,s]of etats)if(!vus.has(id)){retirer(s);if(s.b.mort)poserDecombres(s);etats.delete(id);}
majDecombres(dt);
majChamps(listeNoeuds);
if(dt>0)avancerFileModeles();
},
fantome(type,facKey,c,r,valide,campId){
if(!groupe)return;
if(!type||!BATIMENTS[type]){if(fantomeObj)fantomeObj.visible=false;return;}
const id=campId||(typeof campJoueur!=='undefined'?campJoueur:'J');
const v=id&&typeof camps!=='undefined'&&camps[id]&&camps[id].faction===facKey?variante(id):facKey;
const cle=type+'_'+v;
if(cle!==fantomeCle){
if(fantomeObj)groupe.remove(fantomeObj);
fantomeObj=construireFantome(type,v);fantomeCle=cle;
groupe.add(fantomeObj);
}
const t=BATIMENTS[type].taille,x=(c+t/2)*TUILE,y=(r+t/2)*TUILE;
fantomeObj.visible=true;
fantomeObj.position.set(x,R3D.hauteurSol(x,y),y);
for(const me of fantomeObj.userData.inst.meshes)
me.material=me.userData.canal==='drapeau'?materiau('drapeau',v,'normal')
:me.geometry.attributes.color?(valide?matFantomeOK:matFantomeKO):(valide?matFantomeOKu:matFantomeKOu);
const coul=lin(valide?'#5dff7c':'#ff4a3a');
matGrille.color.copy(coul);matEmprise.color.copy(coul);
},
racines(){const out=[];for(const s of etats.values())out.push(s.proxy);return out;},
prechauffer(){try{return(this.dernierPrechauffage=prechaufferBatiments());}catch(e){if(typeof console!=='undefined')console.error('Batiments.prechauffer',e);return null;}},
};
})();
