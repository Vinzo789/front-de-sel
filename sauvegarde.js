/* Ordre and Command : IA RISE - (c) 2026 Vinzo789. Tous droits réservés. Reproduction, modification et redistribution interdites sans autorisation écrite. */
'use strict';
const Sauvegarde=(()=>{
const FORMAT=1;
const MARQUE='front-de-sel/partie';
const EMPLACEMENTS=['1','2','3','4','5','6'];
const CLE_AUTO='auto';
const PERIODE_AUTO_S=300;
const TAILLE_FICHIER_MAX=24*1024*1024;
const TYPES_TABLEAUX={Uint8Array,Int8Array,Uint16Array,Int16Array,Uint32Array,Int32Array,Float32Array,Float64Array};
function estSimple(o){const p=Object.getPrototypeOf(o);return p===Object.prototype||p===null;}
function enfants(o){
if(Array.isArray(o))return o;
if(o instanceof Map){const r=[];for(const[k,v]of o){r.push(k);r.push(v);}return r;}
if(o instanceof Set)return[...o];
if(ArrayBuffer.isView(o))return[];
const r=[];for(const k of Object.keys(o))r.push(o[k]);return r;
}
function coder(racine,statiques,ancres){
statiques=statiques||new Map();ancres=ancres||new Map();
const compte=new Map(),pile=[racine];
while(pile.length){
const o=pile.pop();
if(o===null||typeof o!=='object'||statiques.has(o)||ancres.has(o))continue;
const c=compte.get(o)||0;compte.set(o,c+1);
if(c)continue;
for(const x of enfants(o))pile.push(x);
}
compte.set(racine,2);
const index=new Map(),table=[],file=[];
const ref=o=>{let i=index.get(o);if(i===undefined){i=table.length;index.set(o,i);table.push(null);file.push(o);}return{$:i};};
const val=(v,chemin)=>{
switch(typeof v){
case 'number':return Number.isFinite(v)?(Object.is(v,-0)?{$f:'-0'}:v):{$f:String(v)};
case 'string':case 'boolean':return v;
case 'undefined':return{$f:'u'};
case 'object':
if(v===null)return null;
if(statiques.has(v))return{$c:statiques.get(v)};
if(ancres.has(v))return{$a:ancres.get(v)};
return compte.get(v)>1?ref(v):corps(v,chemin);
}
throw new Error('valeur non enregistrable ('+typeof v+') : '+chemin);
};
const corps=(o,chemin)=>{
if(Array.isArray(o)){
if(Object.keys(o).length!==o.length)throw new Error('tableau à trous ou à champs : '+chemin);
const r=new Array(o.length);for(let i=0;i<o.length;i++)r[i]=val(o[i],chemin+'['+i+']');return r;
}
if(o instanceof Map){const r=[];let i=0;for(const[k,v]of o){r.push([val(k,chemin+'<clé '+i+'>'),val(v,chemin+'<'+i+'>')]);i++;}return{$m:r};}
if(o instanceof Set){const r=[];let i=0;for(const v of o)r.push(val(v,chemin+'<'+(i++)+'>'));return{$s:r};}
if(ArrayBuffer.isView(o)){
const nom=o.constructor&&o.constructor.name;
if(!Object.prototype.hasOwnProperty.call(TYPES_TABLEAUX,nom))throw new Error('tableau typé inconnu : '+chemin);
return{$t:nom,d:Array.from(o)};
}
if(!estSimple(o))throw new Error('objet non enregistrable ('+((o.constructor&&o.constructor.name)||'?')+') : '+chemin);
const r={};
for(const k of Object.keys(o)){
if(k.charCodeAt(0)===36||k==='__proto__')throw new Error('nom de champ réservé « '+k+' » : '+chemin);
r[k]=val(o[k],chemin+'.'+k);
}
return r;
};
ref(racine);
while(file.length){const o=file.shift(),i=index.get(o);table[i]=corps(o,'#'+i);}
return table;
}
function decoder(table,resoudre,ancres){
if(!Array.isArray(table)||!table.length)throw new Error('table vide');
ancres=ancres||[];
const typed=e=>{const T=Object.prototype.hasOwnProperty.call(TYPES_TABLEAUX,e.$t)?TYPES_TABLEAUX[e.$t]:null;
if(!T||!Array.isArray(e.d))throw new Error('tableau typé illisible');return new T(e.d);};
const estMarque=(e,m)=>e!==null&&typeof e==='object'&&!Array.isArray(e)&&Object.prototype.hasOwnProperty.call(e,m);
const coquilles=table.map(e=>Array.isArray(e)?[]:estMarque(e,'$m')?new Map():estMarque(e,'$s')?new Set():estMarque(e,'$t')?typed(e)
:(e!==null&&typeof e==='object')?{}:(()=>{throw new Error('entrée de table illisible');})());
const special=s=>{switch(s){case 'u':return undefined;case '-0':return-0;case 'Infinity':return Infinity;case '-Infinity':return-Infinity;case 'NaN':return NaN;}
throw new Error('nombre illisible');};
const val=v=>{
if(v===null||typeof v!=='object')return v;
if(Array.isArray(v)){const r=new Array(v.length);for(let i=0;i<v.length;i++)r[i]=val(v[i]);return r;}
if(Object.prototype.hasOwnProperty.call(v,'$')){const i=v.$;if(!Number.isInteger(i)||i<0||i>=coquilles.length)throw new Error('renvoi hors table');return coquilles[i];}
if(Object.prototype.hasOwnProperty.call(v,'$f'))return special(v.$f);
if(Object.prototype.hasOwnProperty.call(v,'$c')){if(!Array.isArray(v.$c))throw new Error('chemin illisible');return resoudre(v.$c);}
if(Object.prototype.hasOwnProperty.call(v,'$a')){const a=ancres[v.$a];if(!Number.isInteger(v.$a)||a===undefined)throw new Error('ancre inconnue');return a;}
if(Object.prototype.hasOwnProperty.call(v,'$m')){const m=new Map();remplirMap(m,v.$m);return m;}
if(Object.prototype.hasOwnProperty.call(v,'$s')){const s=new Set();for(const x of v.$s)s.add(val(x));return s;}
if(Object.prototype.hasOwnProperty.call(v,'$t'))return typed(v);
const r={};remplirObjet(r,v);return r;
};
const remplirObjet=(r,v)=>{for(const k of Object.keys(v)){if(k==='__proto__')continue;if(k.charCodeAt(0)===36)throw new Error('marque inconnue');r[k]=val(v[k]);}};
const remplirMap=(m,l)=>{if(!Array.isArray(l))throw new Error('Map illisible');for(const p of l){if(!Array.isArray(p)||p.length!==2)throw new Error('Map illisible');m.set(val(p[0]),val(p[1]));}};
for(let i=0;i<table.length;i++){
const e=table[i],c=coquilles[i];
if(Array.isArray(e)){for(let j=0;j<e.length;j++)c.push(val(e[j]));}
else if(c instanceof Map)remplirMap(c,e.$m);
else if(c instanceof Set){if(!Array.isArray(e.$s))throw new Error('Set illisible');for(const x of e.$s)c.add(val(x));}
else if(ArrayBuffer.isView(c)){}
else remplirObjet(c,e);
}
return coquilles[0];
}
function racinesStatiques(){
const r={UNITES,BATIMENTS,FACTIONS,POUVOIRS,DIFFICULTES,CYCLE_GALERIE};
if(typeof CARTE!=='undefined'&&CARTE)r.CARTE=CARTE;
return r;
}
function tableStatiques(){
const m=new Map(),R=racinesStatiques();
const voir=(o,chemin,prof)=>{
if(o===null||typeof o!=='object'||m.has(o))return;
m.set(o,chemin);
if(prof>=8||ArrayBuffer.isView(o)||o instanceof Map||o instanceof Set)return;
for(const k of Object.getOwnPropertyNames(o)){
if(Array.isArray(o)&&k==='length')continue;
const d=Object.getOwnPropertyDescriptor(o,k);
if(d&&'value' in d)voir(d.value,chemin.concat(k),prof+1);
}
};
for(const k of Object.keys(R))voir(R[k],[k],0);
return m;
}
function resoudreStatique(chemin){
const R=racinesStatiques();
let o=R;
for(const k of chemin){
if(typeof k!=='string'||o===null||typeof o!=='object'||!Object.prototype.hasOwnProperty.call(o,k))throw new Error('table du jeu inconnue : '+chemin.join('/'));
o=o[k];
}
if(o===null||typeof o!=='object'||o===R)throw new Error('table du jeu inconnue : '+chemin.join('/'));
return o;
}
function empechement(){
if(!enJeu)return 'Aucune partie en cours.';
if(MISSION)return 'Les missions de campagne ne se sauvegardent pas (escarmouche seulement).';
if(window.MODE_DEMO)return 'La vitrine ne se sauvegarde pas.';
if(modeReseau!==null&&roleMonde!=='hote')return 'En ligne, seul l’hôte peut sauvegarder la partie.';
if(surprise.demandee||surprise.actif)return 'Une partie en mode Surprises ne se sauvegarde pas.';
if(partieFinie)return 'La partie est terminée.';
if(evenements.some(ev=>typeof ev.fn==='function'))return 'Sauvegarde impossible à cet instant : réessayez dans quelques secondes.';
return null;
}
function resume(nom){
const liste=campsEnJeu().map(id=>{const C=camps[id];
return{id,faction:C.faction,equipe:C.equipe,ia:!!C.ia,elimine:!!C.elimine,pseudo:(modeReseau!==null&&pseudosEnLigne[id])||null};});
const R={nom:String(nom||'').slice(0,40),date:Date.now(),carte:CARTE.id,carteNom:CARTE.nom,temps:Math.round(temps),camps:liste,
enLigne:modeReseau!==null,difficulte,galeries:galeriesActives()===true,reserves:reservesDepart,
collecte:chargeCollecteurs===100?100:50,campJoueur};
if(brouillardActif())R.brouillard=true;
if(calculActif())R.batimentsIA=true;
if(iaHostileActive())R.iaHostile=true;
if(connexions!==null)R.connexions=true;
return R;
}
function capturer(nom){
const motif=empechement();
if(motif)throw new Error(motif);
const ancres=new Map();noeuds.forEach((n,i)=>ancres.set(n,i));
const vue=window.R3D&&R3D.vue?{x:R3D.vue.x,y:R3D.vue.y,distance:R3D.vue.distance}:null;
const racine={ents,projectiles,effets,evenements,camps,temps,prochainId,population,RELATIONS,alliance,pouvoirsActifs,
statsCamps,etatsIA,alertes,secoursT,secoursCamps,verifT,popMax,basesCarte,issuePartie,groupes,
noeuds:noeuds.map(n=>Object.assign({},n)),grille,vue};
if(brouillardActif()){racine.memoireVue=memoireVue;racine.brouillardT=brouillardT;}
if(iaHostile!==null)racine.iaHostile=iaHostile;
if(connexions!==null)racine.connexions=connexions;
const etat=coder(racine,tableStatiques(),ancres);
return{jeu:MARQUE,format:FORMAT,version:VERSION_FICHIERS,meta:resume(nom),dims:{cols:COLS,lignes:LIGNES,noeuds:noeuds.length},etat};
}
function probleme(sv,carteAttendue){
if(!sv||typeof sv!=='object'||sv.jeu!==MARQUE||!sv.meta||typeof sv.meta!=='object')return 'Ce n’est pas une sauvegarde de ce jeu.';
if(sv.format!==FORMAT||sv.version!==VERSION_FICHIERS)return 'Sauvegarde d’une autre version du jeu (version '+String(sv.version||'?').slice(0,8)+', jeu en version '+VERSION_FICHIERS+') : non reprenable.';
if(!Array.isArray(sv.etat))return 'Sauvegarde incomplète.';
const idC=sv.meta.carte;
if(typeof idC!=='string'||typeof CARTES==='undefined'||!Object.prototype.hasOwnProperty.call(CARTES,idC))return 'Carte inconnue de cette version du jeu.';
if(carteAttendue!==false){
if(!CARTE||CARTE.id!==idC)return 'La carte de la sauvegarde n’est pas chargée.';
if(!sv.dims||sv.dims.cols!==COLS||sv.dims.lignes!==LIGNES||sv.dims.noeuds!==noeuds.length)return 'La carte de la sauvegarde ne correspond plus à celle du jeu.';
}
return null;
}
function sansBalises(table){
const t=JSON.stringify(table);
if(typeof t!=='string'||!/[<>\\]/.test(t))return table;
return JSON.parse(t.replace(/</g,'‹').replace(/>/g,'›').replace(/\\(.)/g,(m,c)=>c==='"'?'”':m));
}
function voirReglagesIA(r,sv){
if(sv.meta.batimentsIA!==true&&(r.ents.some(e=>e&&((e.def&&e.def.calcul)||e.arret!==undefined||e.retournee!==undefined||e.protege!==undefined||e.gardeFou!==undefined
||e.delegue!==undefined||e.delegueImmobile!==undefined||e.arretJoueur!==undefined))
||Object.keys(r.camps).some(id=>{const C=r.camps[id];return C.donnees!==undefined||C.generation!==undefined||C.rechargesModele!==undefined||C.vol!==undefined||C.brouille!==undefined||C.sabotage!==undefined
||C.derive!==undefined||C.gardeFous!==undefined||C.incident!==undefined||C.delegues!==undefined||C.carte!==undefined;})||(r.connexions!==undefined&&Object.keys(r.connexions.infections).length)))
throw new Error('bâtiments d’IA sans le réglage');
if((sv.meta.iaHostile===true&&sv.meta.batimentsIA!==true)||(sv.meta.iaHostile!==true&&r.iaHostile!==undefined))throw new Error('IA hostile sans le réglage');
}
function controler(r,meta){
const tab=v=>Array.isArray(v),obj=v=>v!==null&&typeof v==='object'&&!Array.isArray(v);
if(!obj(r)||!tab(r.ents)||!tab(r.projectiles)||!tab(r.effets)||!tab(r.evenements)||!obj(r.camps)||!obj(r.etatsIA)||!tab(r.noeuds))throw new Error('état incomplet');
if(typeof r.temps!=='number'||!(r.temps>=0)||!Number.isInteger(r.prochainId)||r.prochainId<1)throw new Error('horloge illisible');
if(!(r.grille instanceof Uint8Array)||r.grille.length!==grille.length||r.noeuds.length!==noeuds.length)throw new Error('carte différente');
if(!(r.secoursCamps instanceof Set))throw new Error('état incomplet');
const ids=new Set();
const copiesZ=r.iaHostile&&r.iaHostile.base&&Array.isArray(r.iaHostile.base.copies)?r.iaHostile.base.copies:[];
const voirEnt=e=>{
if(!obj(e)||!Number.isInteger(e.id)||e.id<1||e.id>=r.prochainId||ids.has(e.id))throw new Error('entité illisible');
ids.add(e.id);
if(e.est==='unite'){if(!Object.prototype.hasOwnProperty.call(UNITES,e.type)||e.def!==UNITES[e.type])throw new Error('unité inconnue');if((e.camp==='Z')!==ANDROIDES.includes(e.type)&&!(e.camp==='Z'&&copiesZ.includes(e.type)))throw new Error('unité de l’IA hostile illisible');}
else if(e.est==='batiment'){if(!Object.prototype.hasOwnProperty.call(BATIMENTS,e.type)||e.def!==BATIMENTS[e.type])throw new Error('bâtiment inconnu');}
else throw new Error('entité illisible');
if(!Object.prototype.hasOwnProperty.call(r.camps,e.camp))throw new Error('camp inconnu');
if(typeof e.x!=='number'||typeof e.y!=='number'||!isFinite(e.x)||!isFinite(e.y))throw new Error('position illisible');
};
const voirSat=e=>{
if(e.sat===undefined||e.sat===null)return;
const D=e.def&&e.def.satellite,q=e.sat;
if(!D||!obj(q)||!Number.isInteger(q.stock)||!Number.isInteger(q.fab)||q.stock<0||q.fab<0||q.stock+q.fab>D.max)throw new Error('lanceur illisible');
if(typeof q.fabT!=='number'||!(q.fabT>=0)||q.fabT>D.temps)throw new Error('lanceur illisible');
};
const voirBombes=e=>{
const q=e.bombes,n=v=>typeof v==='number'&&isFinite(v);
if(e.para!==undefined&&e.para!==null&&(!obj(e.para)||![e.para.stock,e.para.fab].every(v=>Number.isInteger(v)&&v>=0)||!n(e.para.fabT)||e.para.fabT<0))throw new Error('batterie illisible');
if(e.est==='batiment'&&e.def.bombes){
const D=e.def.bombes;
if(!obj(q)||!Number.isInteger(q.stock)||!Number.isInteger(q.fab)||q.stock<0||q.fab<0||!n(q.fabT)||q.fabT<0||q.fabT>D.temps)throw new Error('base furtive illisible');
const siens=r.ents.filter(u=>obj(u)&&u.est==='unite'&&u.base===e),bord=siens.reduce((s,u)=>s+(+u.munitions||0),0);
if(q.stock+q.fab+bord>D.max||siens.length>1)throw new Error('base furtive illisible');
}else if(q!==undefined)throw new Error('base furtive illisible');
if(e.est==='unite'&&e.def.bombardier&&(!Number.isInteger(e.munitions)||e.munitions<0||e.munitions>e.def.munitions||!n(e.alt)||e.alt<0||e.alt>e.def.bombardier.alt))throw new Error('bombardier illisible');
if(obj(e.para)&&e.para.avionT!==undefined&&(!n(e.para.avionT)||e.para.avionT>r.temps+ZENITH_AVION.pause+1))throw new Error('batterie illisible');
};
const voirRecherche=e=>{
if(e.recherche===undefined||e.recherche===null)return;
const q=e.recherche,C=r.camps[e.camp];
if(e.est!=='batiment'||!e.def.calcul||e.def.calcul.genre!=='laboratoire'||!obj(q)||!obj(C))throw new Error('recherche illisible');
if(!Number.isInteger(q.gen)||q.gen<1||q.gen>=MODELES.length||q.gen!==C.generation+1)throw new Error('recherche illisible');
if(typeof q.reste!=='number'||!(q.reste>0)||q.reste>MODELES[q.gen].temps)throw new Error('recherche illisible');
};
const voirGardeFou=e=>{
if(e.gardeFou===undefined)return;
const q=e.gardeFou,C=r.camps[e.camp];
if(e.est!=='batiment'||!e.def.calcul||e.def.calcul.genre!=='laboratoire'||!obj(q)||!obj(C)||e.recherche)throw new Error('garde-fou illisible');
const acquis=C.gardeFous===undefined?0:C.gardeFous;
if(!Number.isInteger(q.niveau)||q.niveau<1||q.niveau>=GARDE_FOUS.length||q.niveau!==acquis+1)throw new Error('garde-fou illisible');
if(typeof q.reste!=='number'||!(q.reste>0)||q.reste>GARDE_FOUS[q.niveau].temps)throw new Error('garde-fou illisible');
};
const campConnu=id=>typeof id==='string'&&CAMPS_JOUEURS.includes(id)&&Object.prototype.hasOwnProperty.call(r.camps,id);
const infecte=id=>obj(r.connexions)&&obj(r.connexions.infections)&&Object.prototype.hasOwnProperty.call(r.connexions.infections,id);
const voirEffets=e=>{
const A=e.arret,T=e.retournee;
if(A!==undefined||T!==undefined){
const E=A!==undefined?A:T;
const max=(A!==undefined?Math.max(ATTAQUES.blackout.duree,ATTAQUES.zone.duree):ATTAQUES.controle.duree)*PARE_FEU.deux;
if(e.est!=='batiment'||e.type==='qg'||(A!==undefined&&T!==undefined)||!obj(E))throw new Error('effet d’attaque illisible');
const inc=A!==undefined&&obj(A)&&A.incident!==undefined;
if(inc){
const Cb=r.camps[e.camp];
if(A.incident!==true||typeof A.reste!=='number'||!(A.reste>0)||A.reste>INCIDENT.duree||A.par!==e.camp||!obj(Cb)||Cb.incident===undefined)throw new Error('effet d’attaque illisible');
if(typeof Cb.incident==='number'&&Cb.incident>0&&Cb.incident<=INCIDENT.duree&&A.reste>Cb.incident+1e-6)throw new Error('effet d’attaque illisible');
}
else if(A!==undefined&&obj(E)&&E.hostile==='lien'){
const max=e.def.calcul&&e.def.calcul.genre==='centrale'?CONNEXION.bugs.courant:Math.max(CONNEXION.bugs.panne,CONNEXION.bugs.defense);
if(E.par!=='X'||!infecte(e.camp)||e.def.depot||estAnnexe(e)||e.mort||e.enCours||typeof E.reste!=='number'||!(E.reste>0)||E.reste>max)throw new Error('effet d’attaque illisible');
}
else if(obj(E)&&E.hostile!==undefined){
const H=obj(r.iaHostile)?r.iaHostile:null,K=A!==undefined?{panne:IA_HOSTILE.panne.duree,purge:IA_HOSTILE.purge.duree,coupure:IA_HOSTILE.attaques.coupure.duree,pic:IA_HOSTILE.base.pic.duree}:null;
if(!H||E.par!=='X'||!CAMPS_JOUEURS.includes(e.camp)||(K?typeof E.hostile!=='string'||!Object.prototype.hasOwnProperty.call(K,E.hostile):E.hostile!==true)
||typeof E.reste!=='number'||!(E.reste>0)||E.reste>(K?K[E.hostile]:IA_HOSTILE.attaques.controle.duree))throw new Error('effet d’attaque illisible');
if(E.hostile==='pic'&&(!obj(H.base)||H.base.t===null||!e.def.calcul||e.def.calcul.genre==='centrale'))throw new Error('effet d’attaque illisible');
const F=obj(H.foyers)&&Object.prototype.hasOwnProperty.call(H.foyers,e.id)?H.foyers[e.id]:null;
if((E.hostile==='panne'||E.hostile==='purge')!==!!F&&!(E.hostile==='pic'&&F&&F.purge===null)||(E.hostile==='purge'&&F.purge!==E.reste)||(E.hostile==='panne'&&F.purge!==null))throw new Error('effet d’attaque illisible');
}
else if(typeof E.reste!=='number'||!(E.reste>0)||E.reste>max||!campConnu(E.par)||E.par===e.camp)throw new Error('effet d’attaque illisible');
if(T!==undefined&&!ATTAQUES.controle.types.includes(e.type))throw new Error('effet d’attaque illisible');
if(T!==undefined&&obj(T)&&T.incident!==undefined)throw new Error('effet d’attaque illisible');
}
if(e.protege!==undefined&&(e.est!=='batiment'||typeof e.protege!=='number'||!(e.protege>0)
||e.protege>Math.max(ATTAQUES.vol.duree,ATTAQUES.brouillage.duree)*PARE_FEU.deux+PROTECTION_ATTAQUE))throw new Error('protection illisible');
};
const fini=v=>typeof v==='number'&&isFinite(v);
const voirDelegue=e=>{
const m=e.delegue,q=e.delegueImmobile;
if(m!==undefined){
const C=r.camps[e.camp],D=obj(C)&&obj(C.delegues)?C.delegues:null,has=(o,k)=>Object.prototype.hasOwnProperty.call(o,k);
if(e.est!=='unite'||!obj(m)||typeof m.de!=='string'||!has(DELEGUES,m.de)||!D||D[m.de]!==true
||typeof m.genre!=='string'||!has(GENRES_DELEGUE,m.genre)||(GENRES_DELEGUE[m.genre]!==null&&GENRES_DELEGUE[m.genre]!==m.de)
||!fini(m.x)||!fini(m.y)||m.x<0||m.y<0||m.x>LARG||m.y>HAUT||!fini(m.t)||m.t<0||m.t>r.temps
||!(m.ordre===null||obj(m.ordre))||!(m.reprise===undefined||(obj(m.reprise)&&e.def.collecteur)))throw new Error('délégué illisible');
}
if(q!==undefined&&(e.est!=='unite'||!e.def.collecteur||!obj(q)||!fini(q.x)||!fini(q.y)||!fini(q.t)||q.t<0||q.t>r.temps))throw new Error('délégué illisible');
if(e.arretJoueur!==undefined){const Ca=r.camps[e.camp];
if(e.arretJoueur!==true||e.est!=='unite'||e.def.avion||e.def.collecteur||!obj(Ca)||Ca.ia===true)throw new Error('délégué illisible');}
};
const voirAttente=e=>{
const a=e.attente;
if(a===undefined||a===null)return;
if(!obj(a)||!fini(a.x)||!fini(a.y)||!(a.coupe===undefined||(a.coupe===true&&e.est==='unite'&&e.def.avion)))throw new Error('avion illisible');
};
const voirCapture=e=>{
const o=e.ordre;
if(!obj(o)||o.capture===undefined)return;
if(o.capture!==true||o.type!=='aller'||e.est!=='unite'||!e.def.ouvrier)throw new Error('ordre illisible');
};
const rayonMax=Math.max(...Object.getOwnPropertyNames(BATIMENTS).map(k=>BATIMENTS[k].taille||0))*TUILE/2;
const voirCombat=e=>{
const o=e.ordre;
if(!obj(o))return;
if(o.combat===undefined){if(o.cx!==undefined||o.cy!==undefined||o.cr!==undefined)throw new Error('ordre illisible');return;}
if(o.combat!==true||(o.type!=='aller'&&o.type!=='attaqueDeplacement')||e.est!=='unite'||!saitAttaquer(e)||e.def.ouvrier)throw new Error('ordre illisible');
if(!fini(o.cx)||!fini(o.cy)||!fini(o.cr)||o.cx<0||o.cy<0||o.cx>LARG||o.cy>HAUT||o.cr<0||o.cr>rayonMax)throw new Error('ordre illisible');
};
for(const e of r.ents){voirEnt(e);voirSat(e);voirBombes(e);voirRecherche(e);voirEffets(e);voirGardeFou(e);voirDelegue(e);voirAttente(e);voirCapture(e);voirCombat(e);if(e.occupants){if(!tab(e.occupants))throw new Error('immeuble illisible');e.occupants.forEach(u=>{voirEnt(u);voirEffets(u);voirGardeFou(u);voirDelegue(u);});}}
for(const id of Object.keys(r.camps)){
const C=r.camps[id];
if(!obj(C)||C.id!==id||typeof C.reserves!=='number'||!obj(C.recharges))throw new Error('camp illisible');
if(!Object.prototype.hasOwnProperty.call(FACTIONS,C.faction))throw new Error('camp illisible');
if(!CAMPS_JOUEURS.includes(id)&&id!=='N'&&id!=='X'&&!(id==='Z'&&obj(r.iaHostile)&&obj(r.iaHostile.base)))throw new Error('camp inconnu');
if(CAMPS_JOUEURS.includes(id)&&!Object.prototype.hasOwnProperty.call(COULEURS_CAMPS,id))throw new Error('camp illisible');
if(C.pseudo!=null&&(typeof C.pseudo!=='string'||C.pseudo.length>40))throw new Error('camp illisible');
if(CAMPS_JOUEURS.includes(id)&&((C.faction!=='halden'&&C.faction!=='karsk')||!EQUIPES_SOLO.includes(C.equipe)))throw new Error('camp illisible');
if(C.donnees!==undefined&&(typeof C.donnees!=='number'||!isFinite(C.donnees)||C.donnees<0||C.donnees>CALCUL.donneesMax))throw new Error('données illisibles');
if(C.generation!==undefined&&(!Number.isInteger(C.generation)||C.generation<0||C.generation>=MODELES.length||C.donnees===undefined))throw new Error('génération illisible');
if(C.rechargesModele!==undefined){
const R=C.rechargesModele;
if(!obj(R)||C.donnees===undefined)throw new Error('recharge de modèle illisible');
for(const k of Object.keys(R)){
const T=Object.prototype.hasOwnProperty.call(ATTAQUES,k)?ATTAQUES[k]:Object.prototype.hasOwnProperty.call(DEFENSES_MODELE,k)?DEFENSES_MODELE[k]:null;
if(!T||typeof R[k]!=='number'||!(R[k]>0)||R[k]>T.recharge)throw new Error('recharge de modèle illisible');
}
}
if(C.vol!==undefined){
const V=C.vol;
if(!obj(V)||C.donnees===undefined||!campConnu(V.par)||V.par===id||typeof V.reste!=='number'||!(V.reste>0)||V.reste>ATTAQUES.vol.duree*PARE_FEU.deux
||!Number.isInteger(V.pris)||V.pris<0||V.pris>=ATTAQUES.vol.plafond)throw new Error('vol illisible');
}
if(C.derive!==undefined&&(typeof C.derive!=='number'||!isFinite(C.derive)||C.derive<0||C.derive>DERIVE.max||C.donnees===undefined))throw new Error('dérive illisible');
if(C.gardeFous!==undefined&&(!Number.isInteger(C.gardeFous)||C.gardeFous<1||C.gardeFous>=GARDE_FOUS.length||C.donnees===undefined))throw new Error('garde-fou illisible');
if(C.incident!==undefined&&(typeof C.incident!=='number'||!(C.incident>0)||C.incident>INCIDENT.duree||C.donnees===undefined||C.derive!==DERIVE.max))throw new Error('incident illisible');
if(C.delegues!==undefined){
const D=C.delegues;
if(!obj(D)||C.donnees===undefined||!Object.keys(D).length||Object.keys(D).some(k=>!Object.prototype.hasOwnProperty.call(DELEGUES,k)||D[k]!==true))throw new Error('délégués illisibles');
}
if(C.carte!==undefined){
const K=C.carte,fin=v=>typeof v==='number'&&isFinite(v);
if(!obj(K)||!obj(C.delegues)||C.delegues.carte!==true||!fin(K.alerteT)||K.alerteT<0||K.alerteT>r.temps+DELEGUE.alertePause
||!obj(K.suivi)||Object.keys(K.suivi).some(k=>!/^[1-9][0-9]*$/.test(k)||!fin(K.suivi[k])||K.suivi[k]<0||K.suivi[k]>DELEGUE.approche)
||!tab(K.reperes)||K.reperes.length>DELEGUE.reperesMax
||K.reperes.some(q=>!obj(q)||!fin(q.x)||!fin(q.y)||!Number.isInteger(q.n)||q.n<1||!fin(q.t)||q.t>r.temps||q.t<r.temps-DELEGUE.repere-DELEGUE.periode))
throw new Error('lecture de la carte illisible');
}
if(obj(C.brouille)&&C.brouille.hostile==='lien'){
const Q=C.brouille;
if(Object.keys(Q).sort().join()!=='hostile,par,reste'||Q.par!=='X'||!infecte(id)||typeof Q.reste!=='number'||!(Q.reste>0)||Q.reste>CONNEXION.bugs.brouillage)throw new Error('brouillage illisible');
}
else if(obj(C.brouille)&&C.brouille.hostile!==undefined){
const Q=C.brouille;
if(!obj(r.iaHostile)||Q.hostile!==true||Q.par!=='X'||C.donnees===undefined||typeof Q.reste!=='number'||!(Q.reste>0)||Q.reste>IA_HOSTILE.attaques.brouillage.duree)throw new Error('brouillage illisible');
}
else if(C.brouille!==undefined){
const Q=C.brouille;
if(!obj(Q)||C.donnees===undefined||!campConnu(Q.par)||Q.par===id||typeof Q.reste!=='number'||!(Q.reste>0)||Q.reste>ATTAQUES.brouillage.duree*PARE_FEU.deux)throw new Error('brouillage illisible');
}
if(C.sabotage!==undefined&&(!obj(C.sabotage)||Object.keys(C.sabotage).join()!=='reste'||!obj(r.iaHostile)||C.donnees===undefined||typeof C.sabotage.reste!=='number'
||!(C.sabotage.reste>0)||C.sabotage.reste>IA_HOSTILE.attaques.sabotage.duree||!CAMPS_JOUEURS.includes(id)))throw new Error('sabotage illisible');
}
if(r.iaHostile!==undefined)voirIAHostile(r);
voirBaseHostile(r,meta);
voirConnexions(r,meta);
if(!CAMPS_JOUEURS.some(id=>r.camps[id]))throw new Error('aucun camp');
for(const id of Object.keys(r.etatsIA)){
const E=r.etatsIA[id],M=obj(E)?E.modeles:undefined;
if(M===undefined)continue;
const fin=v=>typeof v==='number'&&isFinite(v),heure=v=>v===null||(fin(v)&&v>=0&&v<=r.temps);
if(!obj(M)||!CAMPS_JOUEURS.includes(id)||!obj(r.camps[id])||r.camps[id].donnees===undefined
||!fin(M.ep)||M.ep<0||M.ep>IA_MODELES_COMMUNS.epargneMax||!heure(M.epT)||!heure(M.volT)||!fin(M.attT)||M.attT>r.temps
||!(M.garde===undefined||(fin(M.garde)&&M.garde>=0))||!(M.retard===undefined||typeof M.retard==='boolean')
||!obj(M.arrets)||Object.keys(M.arrets).some(k=>!/^[1-9][0-9]*$/.test(k)||!fin(M.arrets[k])||M.arrets[k]<0||M.arrets[k]>r.temps))
throw new Error('état de l’ordinateur illisible');
}
for(const id of Object.keys(r.etatsIA)){
const E=r.etatsIA[id],G=obj(E)?E.galerie:undefined;
if(G===undefined)continue;
if(!obj(G)||!(G.legersTires===undefined||(Number.isInteger(G.legersTires)&&G.legersTires>=0&&G.legersTires<=10000)))
throw new Error('galerie de l’ordinateur illisible');
}
for(const id of Object.keys(r.etatsIA)){
const E=r.etatsIA[id],F=obj(E)?E.furtif:undefined,fini=v=>typeof v==='number'&&isFinite(v)&&v>=0;
if(F===undefined)continue;
if(!obj(F)||!fini(F.ep)||!(F.epT===null||(fini(F.epT)&&F.epT<=r.temps))||!Number.isInteger(F.bases)||!Number.isInteger(F.avions)||F.bases<0||F.avions<0)
throw new Error('bombardier de l’ordinateur illisible');
}
for(const id of Object.keys(r.etatsIA)){
const E=r.etatsIA[id],A=obj(E)?E.avionsVus:undefined,fini=v=>typeof v==='number'&&isFinite(v)&&v>=0;
if(A===undefined)continue;
if(!obj(A)||Object.keys(A).some(k=>!/^[1-9][0-9]*$/.test(k)||!obj(A[k])||!fini(A[k].t)||A[k].t>r.temps||!fini(A[k].v)||!campConnu(A[k].c)))
throw new Error('avions vus par l’ordinateur illisibles');
}
for(const ev of r.evenements){
if(!obj(ev)||typeof ev.t!=='number'||typeof ev.nom!=='string'||!Object.prototype.hasOwnProperty.call(ACTIONS_DIFFEREES,ev.nom)||!tab(ev.args))throw new Error('événement illisible');
}
if(r.memoireVue!==undefined){
if(!obj(r.memoireVue))throw new Error('mémoire du brouillard illisible');
for(const q of Object.keys(r.memoireVue)){
const M=r.memoireVue[q];
if(!(CAMPS_JOUEURS.includes(q)&&Object.prototype.hasOwnProperty.call(r.camps,q))||!obj(M))throw new Error('mémoire du brouillard illisible');
for(const id of Object.keys(M)){
const b=M[id];
if(obj(b)&&b.aNous===true&&Number.isInteger(b.id)&&String(b.id)===id&&Object.keys(b).length===2)continue;
if(!obj(b)||!Number.isInteger(b.id)||String(b.id)!==id||b.est!=='batiment'||b.souvenir!==true)throw new Error('mémoire du brouillard illisible');
if(!Object.prototype.hasOwnProperty.call(BATIMENTS,b.type)||b.def!==BATIMENTS[b.type]||!Object.prototype.hasOwnProperty.call(r.camps,b.camp))throw new Error('mémoire du brouillard illisible');
if(typeof b.x!=='number'||typeof b.y!=='number'||!isFinite(b.x)||!isFinite(b.y)||!Number.isInteger(b.c)||!Number.isInteger(b.r))throw new Error('mémoire du brouillard illisible');
if(typeof b.pv!=='number'||typeof b.pvMax!=='number'||!(b.pvMax>0)||!tab(b.file)||b.file.length)throw new Error('mémoire du brouillard illisible');
}
}
if(r.brouillardT!==undefined&&(typeof r.brouillardT!=='number'||!isFinite(r.brouillardT)))throw new Error('mémoire du brouillard illisible');
}
if(r.statsCamps!==undefined&&(!obj(r.statsCamps)||Object.keys(r.statsCamps).some(id=>!CAMPS_JOUEURS.includes(id)||!obj(r.statsCamps[id])||['produites','perdues','detruites'].some(k=>!Number.isInteger(r.statsCamps[id][k])||r.statsCamps[id][k]<0))))throw new Error('statistiques illisibles');
}
function voirIAHostile(r){
const obj=v=>v!==null&&typeof v==='object'&&!Array.isArray(v),fin=v=>typeof v==='number'&&isFinite(v);
const non=()=>{throw new Error('IA hostile illisible');},H=r.iaHostile,camp=id=>typeof id==='string'&&CAMPS_JOUEURS.includes(id)&&Object.prototype.hasOwnProperty.call(r.camps,id);
const P=IA_HOSTILE.panne,num=k=> /^[1-9][0-9]*$/.test(k);
if(!obj(H)||Object.keys(H).sort().join()!=='base,blocages,derniere,fautif,fin,foyers,graine,phase,prochaine,propres,t,treve')non();
const T=H.treve,limite=IA_HOSTILE.treve.preavis+1e-6;
if(!obj(T)||Object.keys(T).sort().join()!=='membres,preavis'||!obj(T.membres)||!obj(T.preavis))non();
if(Object.keys(T.membres).some(k=>!camp(k)||T.membres[k]!==true))non();
if(Object.keys(T.preavis).some(k=>T.membres[k]!==true||!fin(T.preavis[k])||T.preavis[k]<=r.temps-0.1||T.preavis[k]>r.temps+limite))non();
if(obj(H.base)&&H.base.etape==='finie'&&fin(H.base.fin)&&r.temps>H.base.fin+limite+0.1&&Object.keys(T.membres).length)non();
if(!obj(H.base)||(H.phase==='active'&&H.base.etape==='finie'))non();
if((H.phase!=='active'&&H.phase!=='eradiquee')||!camp(H.fautif)||!fin(H.t)||H.t<0||H.t>r.temps)non();
if(!Number.isInteger(H.graine)||H.graine<0||H.graine>4294967295||!fin(H.prochaine)||!(H.prochaine>0)||H.prochaine>IA_HOSTILE.attaque.periode+1e-6)non();
if(!(H.derniere===null||CLES_HOSTILES.includes(H.derniere))||(H.derniere==='copie'&&H.base.etape!=='guerre'&&H.base.etape!=='finie')||!obj(H.foyers)||!obj(H.propres)||!obj(H.blocages))non();
if(Object.keys(H.blocages).some(k=>!camp(k)||!Number.isInteger(H.blocages[k])||H.blocages[k]<0||H.blocages[k]>=IA_HOSTILE.gardeFou.blocage))non();
if(Object.keys(H.propres).some(k=>!num(k)||H.propres[k]!==true||+k>=r.prochainId))non();
const ids=Object.keys(H.foyers);
if(H.phase==='active'?H.fin!==null||!ids.length:ids.length>0||!fin(H.fin)||H.fin<H.t||H.fin>r.temps)non();
for(const k of ids){
const F=H.foyers[k],b=num(k)?r.ents.find(e=>e.id===+k):null;
if(!b||b.est!=='batiment'||b.mort||b.enCours||!camp(b.camp)||!b.def.calcul||H.propres[k]!==undefined)non();
if(b.def.calcul.genre!=='centre'&&!(b.def.calcul.genre==='laboratoire'&&b.camp===H.fautif))non();
if(!obj(F)||Object.keys(F).sort().join()!=='panne,purge'||!fin(F.panne)||!(F.panne>0)||F.panne>P.periode*(1+P.ecart))non();
if(F.purge!==null&&(!fin(F.purge)||!(F.purge>0)||F.purge>IA_HOSTILE.purge.duree||!obj(b.arret)||b.arret.hostile!=='purge'))non();
}
}
function voirBaseHostile(r,meta){
const obj=v=>v!==null&&typeof v==='object'&&!Array.isArray(v),fin=v=>typeof v==='number'&&isFinite(v);
const non=()=>{throw new Error('base de l’IA hostile illisible');},D=IA_HOSTILE.base,H=r.iaHostile,B=obj(H)?H.base:null;
const Z=r.ents.filter(e=>e.camp==='Z'&&e.est==='batiment'&&!e.mort),U=r.ents.filter(e=>e.camp==='Z'&&e.est==='unite'&&!e.mort),nee=obj(B)&&B.etape!=='attente';
if(r.ents.some(e=>(e.type==='centreIA'||e.type==='usineAndroides')&&e.camp!=='Z'))non();
if(nee!==Object.prototype.hasOwnProperty.call(r.camps,'Z'))non();
for(const id of Object.keys(r.camps))if((r.camps[id].faction==='iaHostile')!==(id==='Z'))non();
const voirCampHostile=C=>{
if(Object.keys(C).filter(k=>k!=='subi').sort().join()!=='couleur,faction,id,points,recharges,reserves')non();
if(typeof C.couleur!=='string'||!/^#[0-9a-f]{6}$/i.test(C.couleur)||C.reserves!==0||!fin(C.points)||C.points<0||Object.keys(C.recharges).length)non();
if(C.subi!==undefined&&(!obj(C.subi)||Object.keys(C.subi).some(k=>!CAMPS_JOUEURS.includes(k)||!obj(r.camps[k])||!obj(C.subi[k])||!fin(C.subi[k].t)||!fin(C.subi[k].deg))))non();
};
if(!obj(B))return;
if(nee)voirCampHostile(r.camps.Z);
if(Object.keys(B).sort().join()!=='angle,apparait,avance,c,centre,chantier,cibles,copies,croissance,cyber,decouverte,essai,etape,fin,garde,inscrits,n,noeud,numero,perdus,pic,r,rang,seul,sortie,t,vague,visites,vus')non();
if(!['attente','cachee','guerre','finie'].includes(B.etape)||!fin(B.apparait)||B.apparait>H.t+D.attente.min+D.attente.ecart||!fin(B.essai)||B.essai>Math.max(B.apparait,r.temps+D.nouvelEssai))non();
if(!Number.isInteger(B.n)||B.n<0||B.n>D.paliers.length*D.essais||!Number.isInteger(B.rang)||B.rang<0)non();
if(!obj(B.decouverte)||!obj(B.vus)||!obj(B.inscrits))non();
if(!nee){
if(B.t!==null||B.centre!==null||B.c!==null||B.r!==null||B.angle!==null||B.noeud!==null||B.croissance!==null||B.pic!==null||B.fin!==null||B.rang!==0
||Object.keys(B.decouverte).length||Object.keys(B.vus).length||Object.keys(B.inscrits).length)non();
if(B.garde!==null||B.vague!==null||B.numero!==0||B.avance!==0||B.cibles!==null||B.chantier!==null||B.seul!==null
||JSON.stringify([B.sortie,B.visites,B.perdus])!=='[[],{},[]]'||U.length)non();
if(B.cyber!==null||JSON.stringify(B.copies)!=='[]')non();
return;
}
const age=r.temps-B.t;
if(!fin(B.t)||age<0||!fin(B.croissance)||B.croissance>r.temps+D.periode||!fin(B.pic)||B.pic>r.temps+D.pic.min+D.pic.ecart)non();
if(B.rang<D.depart.length||B.rang>D.depart.length+D.croissance.length*(Math.floor(age/D.periode+1e-6)+1))non();
if(!Number.isInteger(B.c)||!Number.isInteger(B.r)||B.c<0||B.r<0||B.c>=COLS||B.r>=LIGNES||!fin(B.angle)||B.angle<0||B.angle>Math.PI*2)non();
if(!(B.noeud===null||(Number.isInteger(B.noeud)&&B.noeud>=0&&B.noeud<noeuds.length)))non();
const finie=B.etape==='finie',types=new Set(D.depart.concat(D.croissance)),equipes=new Set(Object.keys(r.camps).filter(id=>CAMPS_JOUEURS.includes(id)).map(id=>r.camps[id].equipe));
const parCamp=meta.brouillard===true,cles=parCamp?new Set(Object.keys(r.camps).filter(id=>CAMPS_JOUEURS.includes(id))):equipes;
if(finie?!fin(B.fin)||B.fin<B.t||B.fin>r.temps||B.centre!==null:B.fin!==null)non();
if(Z.length>D.max||Z.some(b=>b.est!=='batiment'||!types.has(b.type)||(b.enCours&&!(obj(B.chantier)&&B.chantier.id===b.id))||b.arret!==undefined||b.retournee!==undefined))non();
const C=Z.filter(b=>b.type==='centreIA');
if(finie?C.length:C.length!==1||C[0].id!==B.centre||C[0].c!==B.c||C[0].r!==B.r)non();
const ids=new Set(Z.map(b=>String(b.id))),vrai=M=>obj(M)&&Object.keys(M).every(k=>ids.has(k)&&M[k]===true);
if(!vrai(B.inscrits)||Object.keys(B.vus).some(q=>!cles.has(q)||!vrai(B.vus[q])||Object.keys(B.vus[q]).some(k=>B.inscrits[k]!==true)||B.decouverte[q]===undefined))non();
if(Object.keys(B.decouverte).some(q=>!cles.has(q)||!fin(B.decouverte[q])||B.decouverte[q]<B.t||B.decouverte[q]>r.temps))non();
if((B.etape==='cachee'&&Object.keys(B.decouverte).length)||(B.etape==='guerre'&&!Object.keys(B.decouverte).length&&age<D.dormance-1e-6))non();
const G=IA_HOSTILE,W=G.vague,guerre=B.etape==='guerre',joueur=id=>typeof id==='string'&&CAMPS_JOUEURS.includes(id)&&obj(r.camps[id]);
if(!fin(B.garde)||B.garde>r.temps+G.garde.periode||!(guerre?fin(B.vague):B.vague===null||(finie&&fin(B.vague)))||B.vague>r.temps+W.periode)non();
if(!Number.isInteger(B.numero)||B.numero<0||(B.etape==='cachee'&&B.numero)||!fin(B.avance)||B.avance<0||B.avance>1)non();
if(guerre?!fin(B.cyber)||B.cyber>r.temps+G.attaque.guerre:B.cyber!==null)non();
if(!Array.isArray(B.copies)||new Set(B.copies).size!==B.copies.length||!B.copies.every(t=>typeof t==='string'&&G.copiables.includes(t))||(B.etape==='cachee'&&B.copies.length))non();
if(!Array.isArray(B.sortie)||B.sortie.length>W.base+Math.floor(D.max/W.par)+W.groupes||(!guerre&&B.sortie.length)
||B.sortie.some(q=>!obj(q)||Object.keys(q).sort().join()!=='camp,type'||!joueur(q.camp)||!(ANDROIDES.includes(q.type)||B.copies.includes(q.type))))non();
if(!obj(B.visites)||Object.keys(B.visites).some(k=>!joueur(k)||!Number.isInteger(B.visites[k])||B.visites[k]<1||B.visites[k]>B.numero))non();
if(B.cibles!==null&&(!guerre||!Array.isArray(B.cibles)||!B.cibles.length||B.cibles.length>W.groupes||new Set(B.cibles).size!==B.cibles.length||!B.cibles.every(joueur)))non();
if(!Array.isArray(B.perdus)||B.perdus.length+Z.length>D.max||(finie&&B.perdus.length)
||B.perdus.some(p=>!obj(p)||Object.keys(p).sort().join()!=='c,r,type'||!G.reconstruction.ordre.includes(p.type)||!Number.isInteger(p.c)||!Number.isInteger(p.r)||p.c<0||p.r<0||p.c>=COLS||p.r>=LIGNES))non();
if(B.chantier!==null&&(!obj(B.chantier)||finie||Object.keys(B.chantier).sort().join()!=='fin,id'||!Z.some(b=>b.id===B.chantier.id&&b.enCours)||!fin(B.chantier.fin)||B.chantier.fin>r.temps+G.reconstruction.chantier))non();
if(B.seul!==null&&(!equipes.has(B.seul)||!Object.keys(B.decouverte).some(q=>(parCamp?r.camps[q].equipe:q)===B.seul)))non();
if(U.length>G.androides.max||(finie&&U.length&&r.temps>B.fin+G.androides.eteints+1))non();
for(const u of U)if(u.garde===true?!Number.isInteger(u.ronde)||u.ronde<0||u.ronde>7||u.campVague!==undefined:u.garde!==undefined||u.ronde!==undefined||!joueur(u.campVague))non();
for(const b of Z){
const t=b.def.taille,v=B.inscrits[b.id]===true?3:0;
if(!Number.isInteger(b.c)||!Number.isInteger(b.r)||b.c<0||b.r<0||b.c+t>COLS||b.r+t>LIGNES||b.x!==(b.c+t/2)*TUILE||b.y!==(b.r+t/2)*TUILE)non();
for(let y=b.r;y<b.r+t;y++)for(let x=b.c;x<b.c+t;x++)if(r.grille[y*COLS+x]!==v)non();
}
}
function voirConnexions(r,meta){
const obj=v=>v!==null&&typeof v==='object'&&!Array.isArray(v),fin=v=>typeof v==='number'&&isFinite(v);
const non=()=>{throw new Error('connexions illisibles');},X=r.connexions,t=r.temps,a=(o,k)=>Object.prototype.hasOwnProperty.call(o,k);
if((X!==undefined)!==(meta.connexions===true))non();
if(X===undefined)return;
const camp=id=>typeof id==='string'&&CAMPS_JOUEURS.includes(id)&&a(r.camps,id),debout=id=>camp(id)&&!r.camps[id].elimine,champs=(o,L)=>obj(o)&&Object.keys(o).sort().join()===L;
const allies2=(p,q)=>p!==q&&r.camps[p].equipe===r.camps[q].equipe,date=(d,n)=>fin(d)&&d>t&&d<=t+n+1e-6;
if(!champs(X,'attente,dons,graine,infections,paires,ralentis')||!obj(X.dons)||!obj(X.paires)||!Array.isArray(X.attente)||!obj(X.infections)||!obj(X.ralentis))non();
if(!Number.isInteger(X.graine)||X.graine<0||X.graine>4294967295)non();
for(const cle of Object.keys(X.paires)){
const P=X.paires[cle],[p,q,reste]=cle.split('-');
if(reste!==undefined||!debout(p)||!debout(q)||!allies2(p,q))non();
if(clePaire(p,q)!==cle)non();
if(!champs(P,'etat,infections,par,rate,t,tirages'))non();
if(!['demande','active','coupee','refusee'].includes(P.etat))non();
if(P.par!==p&&P.par!==q)non();
if(!fin(P.t)||P.t<0||P.t>t||(P.etat==='demande'&&t>P.t+CONNEXION.demande+1e-6))non();
if(!obj(P.infections)||Object.keys(P.infections).some(k=>(k!==p&&k!==q)||!Number.isInteger(P.infections[k])||P.infections[k]<1||P.infections[k]>10000))non();
if(!Number.isInteger(P.tirages)||P.tirages<0||P.tirages>1e6)non();
if(P.rate!==null&&(P.etat!=='active'||P.tirages<1||!Array.isArray(P.rate)||!P.rate.length||new Set(P.rate).size!==P.rate.length||P.rate.some(m=>!clesMenace(p,q).includes(m))))non();
}
const vues=new Set();
for(const x of X.attente){
if(!champs(x,'a,chaine,de,vers')||typeof x.chaine!=='boolean'||!debout(x.de)||!debout(x.vers)||x.de===x.vers)non();
const cle=clePaire(x.de,x.vers);
if(!a(X.paires,cle)||X.paires[cle].etat!=='active')non();
if(x.chaine&&(!a(X.infections,x.de)||!obj(X.infections[x.de])||X.infections[x.de].source===x.vers||a(X.infections,x.vers)))non();
if(x.chaine&&(!date(x.a,CONNEXION.delaiChaine)||Math.abs(x.a-Math.max(X.infections[x.de].t,X.paires[cle].t)-CONNEXION.delaiChaine)>1e-6))non();
if(!x.chaine&&(!obj(r.iaHostile)||r.iaHostile.fautif!==x.de))non();
if(!x.chaine&&(!fin(x.a)||Math.abs(x.a-r.iaHostile.t-CONNEXION.delaiEvasion)>1e-6))non();
if(!x.chaine&&x.a<=t&&r.ents.some(b=>b.camp===x.de&&!b.mort&&a(r.iaHostile.foyers,b.id)&&r.iaHostile.foyers[b.id].purge===null))non();
const quoi=x.de+x.vers+x.chaine;
if(vues.has(quoi))non();
vues.add(quoi);
}
for(const id of Object.keys(X.infections)){
const I=X.infections[id];
if(!debout(id)||r.camps[id].donnees===undefined)non();
if(!champs(I,'antivirus,chaine,dernier,evasion,prochain,source,t')||typeof I.evasion!=='boolean'||typeof I.chaine!=='boolean'||(I.chaine&&I.evasion))non();
if(!camp(I.source)||!allies2(id,I.source))non();
if(!fin(I.t)||I.t<0||I.t>t)non();
if(!date(I.prochain,CONNEXION.periode))non();
if(I.dernier!==null&&!BUGS_LIEN.includes(I.dernier))non();
if(I.antivirus!==null&&!date(I.antivirus,CONNEXION.antivirus.duree))non();
}
for(const k of Object.keys(X.ralentis)){
const R=X.ralentis[k],b= /^[1-9][0-9]*$/.test(k)?r.ents.find(e=>e.id===+k):null;
if(!b||b.type!=='usine'||b.mort||b.enCours)non();
if(!champs(R,'camp,fin')||R.camp!==b.camp||!a(X.infections,R.camp))non();
if(!date(R.fin,CONNEXION.bugs.usine))non();
}
for(const id of Object.keys(X.dons)){
const L=X.dons[id],D=CONNEXION.don;
if(!debout(id)||!Array.isArray(L)||!L.length)non();
if(L.some((d,i)=>!champs(d,'n,t')||!D.montants.includes(d.n)||!fin(d.t)||d.t<0||d.t>t||d.t+D.periode<=t||(i&&d.t<L[i-1].t)))non();
if(L.reduce((s,d)=>s+d.n,0)>D.plafond)non();
}
}
function restaurer(sv,opts){
opts=opts||{};
const motif=probleme(sv);
if(motif)throw new Error(motif);
let r;
try{
r=decoder(sansBalises(sv.etat),resoudreStatique,noeuds);controler(r,sv.meta);
voirReglagesIA(r,sv);
}
catch(err){throw new Error('Sauvegarde illisible ('+(err&&err.message||err)+').');}
const M=sv.meta;
if(typeof M.difficulte==='string'&&Object.prototype.hasOwnProperty.call(DIFFICULTES,M.difficulte))difficulte=M.difficulte;
optionGaleries=galeriesEnLigne=M.galeries===true;
optionBrouillard=brouillardEnLigne=M.brouillard===true;
optionCalcul=M.batimentsIA===true;
optionIAHostile=M.iaHostile===true;
if(modeReseau!==null||opts.enLigne===true){calculEnLigne=M.batimentsIA===true;iaHostileEnLigne=M.iaHostile===true;}
chargeCollecteurs=M.collecte===100?100:COLLECTEUR_HABITUEL.capacite;
appliquerChargeCollecteurs(chargeCollecteurs);
if(typeof M.reserves==='number'&&RESERVES_DEPART_CHOIX.includes(M.reserves))reservesDepart=M.reserves;
surprise.demandee=false;
ents=r.ents;projectiles=r.projectiles;effets=r.effets;evenements=r.evenements;camps=r.camps;
temps=r.temps;prochainId=r.prochainId;population=r.population;RELATIONS=r.RELATIONS;alliance=r.alliance===true;
pouvoirsActifs=r.pouvoirsActifs;statsCamps=r.statsCamps;etatsIA=r.etatsIA;ia=etatIA('I');
iaHostile=r.iaHostile===undefined?null:r.iaHostile;
for(const k in alertes)delete alertes[k];
Object.assign(alertes,r.alertes);
secoursT=r.secoursT;secoursCamps=r.secoursCamps;verifT=r.verifT;popMax=r.popMax;basesCarte=r.basesCarte;
issuePartie=r.issuePartie;groupes=r.groupes||{};
reinitialiserBrouillard();
arretsCalculVus={};generationsVues={};
if(M.brouillard===true&&r.memoireVue){memoireVue=r.memoireVue;brouillardT=typeof r.brouillardT==='number'?r.brouillardT:0;}
if(r.connexions!==undefined)connexions=r.connexions;
grille.set(r.grille);
noeuds.forEach((n,i)=>{for(const k of Object.keys(n))delete n[k];Object.assign(n,r.noeuds[i]);});
for(const id of Object.keys(camps)){if(CAMPS_JOUEURS.includes(id))camps[id].couleur=COULEURS_CAMPS[id];else if(id==='Z')camps[id].couleur=IA_HOSTILE.base.couleur;else delete camps[id].couleur;}
campJoueur=opts.campLocal&&camps[opts.campLocal]?opts.campLocal:(camps[M.campJoueur]?M.campJoueur:campsEnJeu()[0]);
for(const e of ents)if(e.selectionne)e.selectionne=false;
for(const q in memoireVue)for(const id in memoireVue[q])if(memoireVue[q][id].selectionne)memoireVue[q][id].selectionne=false;
selection=[];mode=null;partieFinie=false;enPause=false;
return{vue:r.vue||null,meta:M};
}
const BASE='frontDeSel.sauvegardes',MAGASIN='parties',PREFIXE_LS='frontDeSel.sauvegarde.';
let basePromise=null;
function ouvrirBase(){
if(basePromise)return basePromise;
basePromise=new Promise((ok,ko)=>{
let idb=null;try{idb=window.indexedDB;}catch(err){}
if(!idb){ko(new Error('IndexedDB absent'));return;}
let dem;try{dem=idb.open(BASE,1);}catch(err){ko(err);return;}
dem.onupgradeneeded=()=>{const b=dem.result;if(!b.objectStoreNames.contains(MAGASIN))b.createObjectStore(MAGASIN,{keyPath:'cle'});};
dem.onsuccess=()=>ok(dem.result);
dem.onerror=()=>ko(dem.error||new Error('IndexedDB refusé'));
dem.onblocked=()=>ko(new Error('IndexedDB bloqué'));
});
basePromise.catch(()=>{basePromise=null;});
return basePromise;
}
function transaction(mode,fn){
return ouvrirBase().then(b=>new Promise((ok,ko)=>{
let res;
const t=b.transaction(MAGASIN,mode),m=t.objectStore(MAGASIN);
const q=fn(m);
if(q)q.onsuccess=()=>{res=q.result;};
t.oncomplete=()=>ok(res);
t.onerror=()=>ko(t.error||new Error('écriture refusée'));
t.onabort=()=>ko(t.error||new Error('écriture annulée (place insuffisante ?)'));
}));
}
const cleValide=c=>EMPLACEMENTS.includes(c)||c===CLE_AUTO;
function ecrireStock(cle,sv){
if(!cleValide(cle))return Promise.reject(new Error('emplacement inconnu'));
const fiche={cle,meta:sv.meta,version:sv.version,texte:JSON.stringify(sv)};
return transaction('readwrite',m=>m.put(fiche)).then(()=>{try{localStorage.removeItem(PREFIXE_LS+cle);}catch(e){}return fiche.texte.length;},err=>{
try{localStorage.setItem(PREFIXE_LS+cle,JSON.stringify(fiche));}
catch(e){throw new Error('Le navigateur refuse d’enregistrer la partie (place insuffisante ou stockage interdit).');}
return transaction('readwrite',m=>m.delete(cle)).then(()=>fiche.texte.length,()=>fiche.texte.length);
});
}
function lireFiche(cle){
if(!cleValide(cle))return Promise.resolve(null);
return transaction('readonly',m=>m.get(cle)).then(f=>f||null,()=>null).then(f=>{
let s=null;
try{s=JSON.parse(localStorage.getItem(PREFIXE_LS+cle)||'null');}catch(e){s=null;}
if(!f)return s;
if(!s)return f;
const d=x=>x&&x.meta&&typeof x.meta.date==='number'?x.meta.date:0;
return d(s)>d(f)?s:f;
});
}
function lireStock(cle){
return lireFiche(cle).then(f=>{if(!f||typeof f.texte!=='string')return null;try{return JSON.parse(f.texte);}catch(e){return null;}});
}
function effacerStock(cle){
if(!cleValide(cle))return Promise.resolve();
try{localStorage.removeItem(PREFIXE_LS+cle);}catch(e){}
return transaction('readwrite',m=>m.delete(cle)).catch(()=>{});
}
function listerStock(){
return Promise.all(EMPLACEMENTS.concat([CLE_AUTO]).map(cle=>lireFiche(cle).then(f=>
f&&f.meta&&typeof f.texte==='string'?{cle,meta:f.meta,version:f.version,taille:f.texte.length}:{cle,vide:true})));
}
function nomFichier(sv){
const d=new Date(sv.meta.date||Date.now()),z=n=>String(n).padStart(2,'0');
const carte=String(sv.meta.carte||'partie').replace(/[^a-zA-Z0-9]+/g,'-');
return 'ordre-and-command_'+carte+'_'+d.getFullYear()+'-'+z(d.getMonth()+1)+'-'+z(d.getDate())+'_'+z(d.getHours())+'h'+z(d.getMinutes())+'.sauvegarde.json';
}
function telecharger(sv){
const blob=new Blob([JSON.stringify(sv)],{type:'application/json'}),url=URL.createObjectURL(blob);
const a=document.createElement('a');a.href=url;a.download=nomFichier(sv);
document.body.appendChild(a);a.click();a.remove();
setTimeout(()=>URL.revokeObjectURL(url),4000);
}
function lireFichier(fichier){
return new Promise((ok,ko)=>{
if(!fichier)return ko(new Error('Aucun fichier choisi.'));
if(fichier.size>TAILLE_FICHIER_MAX)return ko(new Error('Fichier trop gros pour être une sauvegarde de ce jeu.'));
const l=new FileReader();
l.onerror=()=>ko(new Error('Lecture du fichier impossible.'));
l.onload=()=>{
let sv=null;
try{sv=JSON.parse(String(l.result));}catch(e){return ko(new Error('Ce fichier n’est pas une sauvegarde de ce jeu.'));}
const pb=probleme(sv,false);
if(pb)return ko(new Error(pb));
ok(sv);
};
l.readAsText(fichier);
});
}
const ui={liste:null,erreur:'',info:'',occupe:false,armeSuppr:null,armeEcrase:null,dernierAutoT:0,autoEnCours:false,chargement:''};
const E=t=>echapper(t);
function texteDuree(s){s=Math.max(0,Math.round(+s||0));const m=Math.floor(s/60);return m+' min '+String(s%60).padStart(2,'0')+' s';}
function texteDate(ms){
const d=new Date(+ms||0),z=n=>String(n).padStart(2,'0');
return z(d.getDate())+'/'+z(d.getMonth()+1)+'/'+d.getFullYear()+' à '+z(d.getHours())+' h '+z(d.getMinutes());
}
function nomEmplacement(cle){return cle===CLE_AUTO?'Sauvegarde automatique':'Emplacement '+cle;}
function nomParDefaut(){return(CARTE?CARTE.nom:'Partie')+', '+texteDuree(temps);}
function campsDe(sv){
const r=decoder(sansBalises(sv.etat),resoudreStatique,noeuds);controler(r,sv.meta);voirReglagesIA(r,sv);
const pseudos={};for(const c of(Array.isArray(sv.meta.camps)?sv.meta.camps:[]))if(c&&typeof c.id==='string'&&typeof c.pseudo==='string')pseudos[c.id]=c.pseudo.slice(0,16);
return CAMPS_JOUEURS.filter(id=>r.camps[id]).map(id=>{const C=r.camps[id];
return{id,faction:C.faction,equipe:C.equipe,ia:!!C.ia,elimine:!!C.elimine,emplacement:C.emplacement,pseudo:pseudos[id]||null};});
}
function campsHtml(M){
const L=Array.isArray(M.camps)?M.camps.filter(c=>c&&Object.prototype.hasOwnProperty.call(COULEURS_CAMPS,c.id)).slice(0,8):[];
return L.map(c=>`<span class="pastille" title="${E((c.pseudo || (c.ia ? 'Ordinateur' : 'Joueur')) + ' · ' + (c.faction === 'karsk' ? 'Karsk' : 'Halden') + (c.elimine ? ' · éliminé' : ''))}" style="background:${COULEURS_CAMPS[c.id]};display:inline-block;width:12px;height:12px;border-radius:50%;margin-right:3px;opacity:${c.elimine ? .3 : 1}"></span>`).join('');
}
function resumeHtml(f){
const M=f.meta||{};
const carte=typeof CARTES!=='undefined'&&Object.prototype.hasOwnProperty.call(CARTES,M.carte)?CARTES[M.carte].nom:'carte inconnue';
const n=Array.isArray(M.camps)?M.camps.length:0;
return `${campsHtml(M)} <span class="note">${E(carte)} · ${E(texteDuree(M.temps))} de jeu · ${n} camps · ${M.enLigne ? 'en ligne' : 'hors ligne'} · sauvegardée le ${E(texteDate(M.date))}</span>`;
}
const ancienne=f=>f.version!==VERSION_FICHIERS;
function afficherEcran(){
montrerEcran('ecranSauvegardes');
ui.armeSuppr=null;rendreEcran();
rafraichir();
}
function rafraichir(){return listerStock().then(L=>{ui.liste=L;rendreEcran();},()=>{ui.liste=[];ui.erreur='Lecture des sauvegardes impossible dans ce navigateur.';rendreEcran();});}
function rendreEcran(){
const zone=el('ecranSauvegardes');if(!zone)return;
if(ui.chargement){zone.innerHTML=`<h2>Parties sauvegardées</h2><p class="info">${E(ui.chargement)}</p><p class="probleme">${E(ui.erreur)}</p>`;return;}
const L=ui.liste;
const lignes=!L?['<p class="note">Lecture…</p>']:L.map(f=>{
const titre=`<b class="qui" style="min-width:190px">${E(nomEmplacement(f.cle))}</b>`;
if(f.vide)return `<div class="empl ferme" style="flex-wrap:wrap">${titre}<span class="etatSiege">${f.cle === CLE_AUTO ? 'aucune pour l’instant (écrite toutes les 5 minutes de jeu)' : 'vide'}</span>
        ${f.cle === CLE_AUTO ? '' : `<button class="petit" type="button" data-importer="${f.cle}">Charger un fichier ici</button>`}</div>`;
const vieux=ancienne(f),nom=f.meta&&f.meta.nom?f.meta.nom:'sans nom';
const arme=ui.armeSuppr===f.cle;
return `<div class="empl" style="flex-wrap:wrap;row-gap:4px">${titre}<b>${E(nom)}</b><span style="flex-basis:100%">${resumeHtml(f)}</span>
        ${vieux ? `<span class="probleme" style="min-height:0">Ancienne version du jeu (${E(String(f.version || '?').slice(0, 8))}) : non reprenable.</span>`
          : `<button class="petit principal" type="button" data-reprendre="${f.cle}">Reprendre</button><button class="petit" type="button" data-ligne="${f.cle}">Reprendre en ligne</button>`}
        ${f.cle === CLE_AUTO ? '' : `<button class="petit" type="button" data-renommer="${f.cle}">Renommer</button>`}
        <button class="petit" type="button" data-fichier="${f.cle}">Enregistrer dans un fichier</button>
        <button class="petit" type="button" data-supprimer="${f.cle}">${arme ? 'Confirmer la suppression ?' : 'Supprimer'}</button></div>`;
});
zone.innerHTML=`<h2>Parties sauvegardées</h2>
      <p class="note">Six emplacements, plus une sauvegarde automatique écrite toutes les 5 minutes de jeu. Escarmouche seulement (pas les campagnes ni le mode Surprises).
      Pour sauvegarder : bouton « Sauvegarder » en haut de l’écran pendant une partie. En ligne, seul l’hôte sauvegarde ; pour reprendre, il rouvre un salon et chacun reprend son camp.</p>
      <div class="emplacements" style="max-width:860px">${lignes.join('')}</div>
      <p class="note">Les sauvegardes sont rangées dans ce navigateur, sur cet ordinateur : elles disparaissent si vous effacez les données du navigateur, et un autre ordinateur ne les voit pas.
      « Enregistrer dans un fichier » en fait une copie que vous gardez où vous voulez. Une sauvegarde ne se reprend qu’avec la version du jeu qui l’a écrite.
      Ne chargez qu’un fichier que vous avez enregistré vous-même ou reçu d’une personne de confiance.</p>
      <input type="file" id="fichierSauvegarde" accept=".json,application/json" style="display:none">
      <p class="probleme" id="sauvErreur">${E(ui.erreur)}</p><p class="info" id="sauvInfo">${E(ui.info)}</p>`;
const sur=(attr,fn)=>{for(const b of zone.querySelectorAll('[data-'+attr+']'))b.onclick=()=>{ui.erreur='';ui.info='';fn(b.dataset[attr]);};};
sur('reprendre',cle=>allerReprendre(cle,false));
sur('ligne',cle=>allerReprendre(cle,true));
sur('supprimer',cle=>{
if(ui.armeSuppr!==cle){ui.armeSuppr=cle;rendreEcran();return;}
ui.armeSuppr=null;effacerStock(cle).then(()=>{ui.info=nomEmplacement(cle)+' : supprimée.';return rafraichir();});
});
sur('renommer',cle=>{
const f=(ui.liste||[]).find(x=>x.cle===cle);if(!f)return;
const nom=window.prompt('Nom de la sauvegarde (40 signes au plus) :',f.meta.nom||'');
if(nom===null)return;
lireStock(cle).then(sv=>{if(!sv)return;sv.meta.nom=String(nom).trim().slice(0,40);return ecrireStock(cle,sv);}).then(rafraichir,err=>{ui.erreur=err.message;rendreEcran();});
});
sur('fichier',cle=>lireStock(cle).then(sv=>{if(sv){telecharger(sv);ui.info='Fichier enregistré dans le dossier des téléchargements : '+nomFichier(sv);}else ui.erreur='Sauvegarde illisible.';rendreEcran();}));
sur('importer',cle=>{
const champ=el('fichierSauvegarde');if(!champ)return;
champ.onchange=()=>{const fichier=champ.files&&champ.files[0];champ.value='';if(fichier)importer(cle,fichier);};
champ.click();
});
}
function importer(cle,fichier){
return lireFichier(fichier).then(sv=>ecrireStock(cle,sv)).then(()=>{ui.info='Fichier chargé dans l’'+nomEmplacement(cle).toLowerCase()+'.';return rafraichir();},
err=>{ui.erreur=err.message;rendreEcran();});
}
function ouvrirEcran(){ui.erreur='';ui.info='';ui.chargement='';afficherEcran();}
function derniere(){
return listerStock().then(L=>{
ui.liste=L;
const f=L.filter(x=>!x.vide&&!ancienne(x)).sort((a,b)=>(+b.meta.date||0)-(+a.meta.date||0))[0];
if(!f)return null;
const M=f.meta,carte=Object.prototype.hasOwnProperty.call(CARTES,M.carte)?CARTES[M.carte].nom:'carte inconnue';
return{cle:f.cle,texte:carte+', '+texteDuree(M.temps)+' de jeu. Sauvegardée le '+texteDate(M.date)+(M.enLigne?' (partie en ligne, reprise ici contre l’ordinateur)':'')+'.'};
});
}
function allerReprendre(cle,enLigneAussi){
const f=(ui.liste||[]).find(x=>x.cle===cle);if(!f||f.vide)return;
const p=new URLSearchParams(location.search);
for(const k of['mission','campagne','demo','surprises','surprise','galeries','reserves','collecte','salon','auto','echo','ligne','ecran'])p.delete(k);
p.set('carte',String(f.meta.carte));p.set('reprise',cle);
if(enLigneAussi)p.set('ligne','1');
location.href=location.pathname+'?'+p.toString();
}
function demarrerReprise(params){
const cle=params.get('reprise'),enLigneAussi=params.get('ligne')==='1';
ui.chargement='Chargement de la sauvegarde…';ui.erreur='';
montrerEcran('ecranSauvegardes');rendreEcran();
const echec=texte=>{ui.chargement='';ui.erreur=texte;retirerParametres();rendreEcran();rafraichir();};
lireStock(cle).then(sv=>{
if(!sv)return echec('Cet emplacement est vide ou illisible.');
const pb=probleme(sv);
if(pb)return echec(pb);
let liste;
try{liste=campsDe(sv);}catch(err){return echec('Sauvegarde illisible ('+err.message+').');}
if(enLigneAussi){
const pbL=problemeRepriseEnLigne(liste);
if(pbL)return echec(pbL);
const M=sv.meta;
if(typeof M.difficulte==='string'&&Object.prototype.hasOwnProperty.call(DIFFICULTES,M.difficulte))difficulte=M.difficulte;
galeriesEnLigne=M.galeries===true;
brouillardEnLigne=M.brouillard===true;
calculEnLigne=M.batimentsIA===true;
iaHostileEnLigne=M.iaHostile===true;
chargeCollecteurs=M.collecte===100?100:COLLECTEUR_HABITUEL.capacite;
if(typeof M.reserves==='number'&&RESERVES_DEPART_CHOIX.includes(M.reserves))reservesDepart=M.reserves;
ui.chargement='';
retirerParametres();
ouvrirSalonReprise(sv,liste);
return;
}
preparerLancement(null,()=>{
try{entrerDansPartie(poserReprise(sv,{}),{});ui.chargement='';}
catch(err){echec(err.message);}
});
},()=>echec('Lecture des sauvegardes impossible dans ce navigateur.'));
return true;
}
function retirerParametres(){
try{
const p=new URLSearchParams(location.search);
if(!p.has('reprise')&&!p.has('ligne'))return;
p.delete('reprise');p.delete('ligne');
const q=p.toString().replace(/=(?=&|$)/g,'');
history.replaceState(null,'',location.pathname+(q?'?'+q:''));
}catch(err){}
}
function poserReprise(sv,o){
const r=restaurer(sv,{campLocal:o.campLocal,enLigne:o.enLigne===true});
const tenus=new Set(o.tenus||[campJoueur]);
for(const id of campsEnJeu()){
const C=camps[id];
if(tenus.has(id))C.ia=false;
else if(!C.ia)confierCampAOrdinateur(id,difficulte);
}
return r;
}
function entrerDansPartie(r,o){
el('menu').classList.add('cache');
for(const id of['barre','panneau','mini'])el(id).classList.remove('cache');
el('bAbandon').textContent='Quitter';
construireBarrePouvoirs();
if(window.R3D&&R3D.vue){
if(r.vue&&isFinite(r.vue.x)&&isFinite(r.vue.y)&&isFinite(r.vue.distance)&&!o.enLigne){R3D.vue.distance=Math.max(200,Math.min(3000,r.vue.distance));centrerSur(r.vue.x,r.vue.y);}
else{const q=ents.find(b=>b.camp===campJoueur&&b.type==='qg'&&!b.mort)||ents.find(e=>e.camp===campJoueur&&!e.mort);R3D.vue.distance=820;if(q)centrerSur(q.x,q.y+120);}
}
{const d=el('difficulte');if(d)d.value=difficulte;}
signaturePanneau=null;signatureFab='';signatureBandeau='';
enJeu=true;
construireBandeauCamps();
jouerMusique('calme');
ui.dernierAutoT=temps;
retirerParametres();
const nom=r.meta&&r.meta.nom?'« '+r.meta.nom+' »':'';
if(o.enLigne)notifier('tous','Partie reprise d’une sauvegarde ('+texteDuree(temps)+' de jeu).','succes');
else{
if(!enPause)basculerPause();
message('Partie reprise '+nom+' : '+texteDuree(temps)+' de jeu. Elle est en pause : appuyez sur P pour continuer.','succes');
}
majBouton();
}
function majBouton(){
const b=el('bSauver');if(!b)return;
const voir=enJeu&&!partieFinie&&!MISSION&&!window.MODE_DEMO&&(modeReseau===null||roleMonde==='hote')&&!surprise.demandee&&!surprise.actif;
if(b.hidden===voir)b.hidden=!voir;
}
function ouvrirFenetre(){
const motif=empechement();
if(motif){message(motif,'alerte');return;}
ui.erreur='';ui.info='';ui.armeEcrase=null;ui.pauseMise=false;
ui.liste=null;
if(!enPause){ordonner({type:'pause',oui:true});ui.pauseMise=true;}
el('fenetreSauvegarde').classList.remove('cache');
rendreFenetre(nomParDefaut());
listerStock().then(L=>{ui.liste=L;rendreFenetre();},()=>{ui.liste=[];ui.erreur='Lecture des sauvegardes impossible dans ce navigateur.';rendreFenetre();});
}
function fermerFenetre(){
el('fenetreSauvegarde').classList.add('cache');
if(ui.pauseMise&&enPause)ordonner({type:'pause',oui:false});
ui.pauseMise=false;
}
function rendreFenetre(nomInitial){
const zone=el('fenetreSauvegardeCorps');if(!zone)return;
const champ=el('sauvNom'),nom=nomInitial!=null?nomInitial:champ?champ.value:nomParDefaut();
const L=ui.liste||EMPLACEMENTS.map(cle=>({cle,vide:true,attente:true}));
const lignes=L.filter(f=>f.cle!==CLE_AUTO).map(f=>{
const arme=ui.armeEcrase===f.cle;
return `<div class="empl" style="flex-wrap:wrap;row-gap:4px"><b class="qui" style="min-width:120px">${E(nomEmplacement(f.cle))}</b>
        ${f.attente ? '<span class="etatSiege">lecture…</span>' : f.vide ? '<span class="etatSiege">vide</span>' : `<b>${E(f.meta.nom || 'sans nom')}</b><span style="flex-basis:100%">${resumeHtml(f)}</span>`}
        <button class="petit${f.vide ? ' principal' : ''}" type="button" data-ici="${f.cle}"${ui.occupe || f.attente ? ' disabled' : ''}>${f.vide ? 'Sauvegarder ici' : arme ? 'Confirmer : remplacer ?' : 'Remplacer'}</button></div>`;
});
zone.innerHTML=`<label class="champ">Nom de la sauvegarde<input type="text" id="sauvNom" maxlength="40" value="${E(nom)}" autocomplete="off" style="width:320px"></label>
      <div class="emplacements" style="max-width:none">${lignes.join('')}</div>
      <p class="note">Rangées dans ce navigateur, sur cet ordinateur. « Enregistrer dans un fichier » en fait une copie à garder ailleurs.${modeReseau !== null ? ' En ligne : pour reprendre, vous rouvrirez un salon depuis « Parties sauvegardées » et chacun reprendra son camp.' : ''}</p>
      <div class="boutons"><button class="petit" id="bSauvFichier" type="button">Enregistrer dans un fichier</button>
      <button class="petit" id="bSauvFermer" type="button">Fermer</button></div>
      <p class="probleme">${E(ui.erreur)}</p><p class="info">${E(ui.info)}</p>`;
for(const b of zone.querySelectorAll('[data-ici]'))b.onclick=()=>{
const cle=b.dataset.ici,f=(ui.liste||[]).find(x=>x.cle===cle);
if(f&&!f.vide&&ui.armeEcrase!==cle){ui.armeEcrase=cle;ui.erreur='';ui.info='';rendreFenetre();return;}
sauvegarderDans(cle,el('sauvNom').value);
};
el('bSauvFichier').onclick=()=>{
try{const sv=capturer(String(el('sauvNom').value||'').trim()||nomParDefaut());telecharger(sv);ui.erreur='';ui.info='Fichier enregistré dans le dossier des téléchargements : '+nomFichier(sv);}
catch(err){ui.info='';ui.erreur=err.message;}
rendreFenetre();
};
el('bSauvFermer').onclick=fermerFenetre;
el('sauvNom').onkeydown=ev=>ev.stopPropagation();
}
function sauvegarderDans(cle,nom){
let sv;
try{sv=capturer(String(nom||'').trim()||nomParDefaut());}
catch(err){ui.erreur=err.message;ui.info='';rendreFenetre();return Promise.resolve({ok:false,motif:err.message});}
ui.occupe=true;ui.armeEcrase=null;rendreFenetre();
return ecrireStock(cle,sv).then(taille=>{
ui.occupe=false;ui.erreur='';ui.info='Partie sauvegardée dans l’'+nomEmplacement(cle).toLowerCase()+' ('+texteDuree(sv.meta.temps)+' de jeu).';
if(modeReseau!==null)notifier('tous','Partie sauvegardée par l’hôte ('+texteDuree(sv.meta.temps)+' de jeu).','info');
if(modeReseau==='hote'&&typeof ticHote==='function'){try{ticHote(true);}catch(e){}}
return listerStock().then(L=>{ui.liste=L;rendreFenetre();return{ok:true,cle,taille};});
},err=>{ui.occupe=false;ui.info='';ui.erreur=err.message;rendreFenetre();return{ok:false,motif:err.message};});
}
function autoMaintenant(){
if(ui.autoEnCours||empechement())return Promise.resolve(false);
let sv;try{sv=capturer('Automatique : '+nomParDefaut());}catch(err){console.warn('[Sauvegarde] automatique impossible :',err&&err.message);ui.dernierAutoT=temps;return Promise.resolve(false);}
ui.autoEnCours=true;ui.dernierAutoT=temps;
return ecrireStock(CLE_AUTO,sv).then(()=>{ui.autoEnCours=false;return true;},err=>{ui.autoEnCours=false;console.warn('[Sauvegarde] automatique impossible :',err&&err.message);return false;});
}
function tacheAuto(){
majBouton();
if(!enJeu){ui.dernierAutoT=0;return;}
if(temps<ui.dernierAutoT)ui.dernierAutoT=temps;
if(enPause||partieFinie||temps-ui.dernierAutoT<PERIODE_AUTO_S)return;
if(/[?&](verif|echo)(=|&|$)/.test(location.search))return;
autoMaintenant();
}
let initFait=false;
function initInterface(){
if(initFait)return;initFait=true;
const b=el('bSauver');if(b)b.onclick=()=>{b.blur();ouvrirFenetre();};
setInterval(tacheAuto,2000);
}
return{FORMAT,EMPLACEMENTS,CLE_AUTO,PERIODE_AUTO_S,coder,decoder,tableStatiques,resoudreStatique,empechement,capturer,probleme,restaurer,
ecrireStock,lireStock,effacerStock,listerStock,telecharger,lireFichier,nomFichier,
texteDuree,campsDe,afficherEcran,ouvrirEcran,derniere,reprendre:cle=>allerReprendre(cle,false),demarrerReprise,poserReprise,entrerDansPartie,ouvrirFenetre,fermerFenetre,sauvegarderDans,autoMaintenant,initInterface,etatInterface:ui};
})();
