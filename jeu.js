/* Ordre and Command : IA RISE - (c) 2026 Vinzo789. Tous droits réservés. Reproduction, modification et redistribution interdites sans autorisation écrite. */
'use strict';
const TUILE=40;
function tailleCarteDepuisAdresse(recherche,cartes){
const defaut={cols:80,lignes:56};
try{
const p=new URLSearchParams(recherche||''),id=p.get('carte');
if(p.get('mission')||!id||!cartes||!Object.prototype.hasOwnProperty.call(cartes,id))return defaut;
const t=cartes[id]&&cartes[id].taille;
if(t&&Number.isInteger(t.cols)&&Number.isInteger(t.lignes)&&t.cols>=40&&t.cols<=200&&t.lignes>=40&&t.lignes<=200)return{cols:t.cols,lignes:t.lignes};
}catch(err){}
return defaut;
}
const TAILLE_CARTE=tailleCarteDepuisAdresse(typeof location!=='undefined'?location.search:'',typeof CARTES!=='undefined'?CARTES:null);
const COLS=TAILLE_CARTE.cols,LIGNES=TAILLE_CARTE.lignes;
const LARG=COLS*TUILE,HAUT=LIGNES*TUILE;
let popMax=60;
const HAUTEUR_VOL=55;
const ALT_CROISIERE=90;
const LONG_CANON={operateur:8,conscrit:8,javelot:9,grenadier:9,traqueur:13,guetteur:13,lynx:17,bastion:26,ours:23,sentinelle:15,faucheur:8,grele:10,
tourelle:24,bunker:16,f15:14,f35:12,rafale:13,rempart:16,frelon:16,busard:14,taon:16,vautour:14,batterie:18,
androMitrailleur:16,androBazooka:10,androMissiles:3,droneIA:7,
geantColosse:26,geantEchassier:16,geantTarentule:29};
const HAUTEUR_TIR={androMitrailleur:13,androBazooka:18,androMissiles:23,geantColosse:32,geantEchassier:41,geantTarentule:36};
function hauteurBouche(u,plus){return HAUTEUR_TIR[u.type]||hauteurVisee(u)+(plus||0);}
const ALT_HELICO=45;
let graine=20341;
function alea(){graine=(graine*1103515245+12345)&0x7fffffff;return graine / 0x7fffffff;}
const EFFICACITE={
balle:{infanterie:1,leger:0.6,lourd:0.25,air:1,avion:0.6,batiment:0.3,vaisseau:0.3},
obus:{infanterie:0.45,leger:1,lourd:1,air:0,avion:0,batiment:0.9,vaisseau:0},
roquette:{infanterie:1,leger:0.9,lourd:0.7,air:0,avion:0,batiment:1.2,vaisseau:0},
aa:{infanterie:0.3,leger:0.3,lourd:0.1,air:1.6,avion:0.33,batiment:0.1,vaisseau:0.45},
drone:{infanterie:1,leger:1.1,lourd:0.7,air:0,avion:0,batiment:0.6,vaisseau:0},
frappe:{infanterie:1,leger:1,lourd:1,air:0.8,avion:0,batiment:1,vaisseau:0.8},
roquetteAT:{infanterie:0.25,leger:1.8,lourd:1.15,air:0.9,avion:0,batiment:1.1,vaisseau:0},
precision:{infanterie:1,leger:0.08,lourd:0.03,air:0,avion:0,batiment:0.03,vaisseau:0},
missileAir:{infanterie:0,leger:0,lourd:0,air:1.4,avion:1,batiment:0,vaisseau:0.9},
bombe:{infanterie:0.7,leger:0.8,lourd:1.15,air:0,avion:0,batiment:1.4,vaisseau:0},
canonAir:{infanterie:0.9,leger:0.5,lourd:0.15,air:1,avion:0.7,batiment:0.2,vaisseau:0.3},
mitrailleuse:{infanterie:1,leger:0.7,lourd:0.15,air:0,avion:0,batiment:0.25,vaisseau:0},
missileSol:{infanterie:0.35,leger:1,lourd:1.3,air:0,avion:0,batiment:1.2,vaisseau:0},
plasma:{infanterie:1,leger:1,lourd:0.8,air:1.2,avion:1.1,batiment:0.18,vaisseau:0},
rayon:{infanterie:1,leger:1,lourd:1,air:0,avion:0,batiment:1,vaisseau:0},
missileGalerie:{infanterie:1,leger:0.5,lourd:1,air:0.8,avion:0,batiment:1,vaisseau:0.5},
};
(function(){
const HELICO={balle:0.7,aa:0.55,frappe:0.8,roquetteAT:0.8,missileAir:1.2,canonAir:0.8,plasma:1.1,missileGalerie:0.8};
for(const k in EFFICACITE)EFFICACITE[k].helico=HELICO[k]||0;
})();
const UNITES={
technicien:{nom:'Technicien',cout:50,temps:7,pv:70,vitesse:75,rayon:8,forme:'ouvrier',blindage:'infanterie',
ouvrier:true,desc:'Ouvrier de Halden. Construit les bâtiments et répare ceux qui sont abîmés, gratuitement. Sans arme : protégez-le. Il ne récolte pas, c’est le rôle du collecteur.'},
operateur:{nom:'Opérateur',cout:110,temps:9,pv:95,vitesse:62,rayon:7,forme:'infanterie',blindage:'infanterie',role:'mitraillette',
arme:'balle',degats:15,cadence:0.9,portee:200,sol:true,air:true,
desc:'Fantassin à mitraillette, la base de l’armée. Fort contre l’infanterie et les drones ; en nombre, abat les hélicoptères lance-missiles. Faible contre les chars, les bâtiments et les hélicoptères à mitrailleuse.'},
javelot:{nom:'Javelot',cout:200,temps:11,pv:95,vitesse:55,rayon:7,forme:'infanterie',blindage:'infanterie',role:'bazooka',
arme:'roquetteAT',degats:60,cadence:2.8,portee:230,sol:true,air:true,pasAvion:true,
desc:'Fantassin à bazooka guidé. Fort contre les blindés légers, les drones et les hélicoptères lance-missiles ; abîme les chars et les bâtiments (à prix égal, le char l’emporte). Faible contre l’infanterie et les hélicoptères à mitrailleuse ; ne vise pas les avions.'},
traqueur:{nom:'Traqueur',cout:180,temps:11,pv:60,vitesse:58,rayon:7,forme:'infanterie',blindage:'infanterie',role:'sniper',
arme:'precision',degats:100,cadence:3.0,portee:340,sol:true,air:false,
desc:'Tireur de précision. Abat un fantassin d’un seul coup, de très loin. Inutile contre les blindés et les bâtiments ; ne tire pas en l’air. Fragile : gardez-le derrière la ligne.'},
mecano:{nom:'Mécano',cout:120,temps:9,pv:80,vitesse:62,rayon:7,forme:'infanterie',blindage:'infanterie',role:'reparateur',
repare:true,soigne:'infanterie',soin:14,soinBat:12,
desc:'Fantassin de soutien, sans arme. Soigne l’infanterie blessée et répare les bâtiments ; il soigne seul les alliés proches quand il n’a pas d’ordre. Clic droit sur un allié : le soigner.'},
lynx:{nom:'Lynx',cout:240,temps:13,pv:280,vitesse:125,rayon:13,forme:'vehicule',blindage:'leger',
arme:'balle',degats:13,cadence:0.3,portee:210,sol:true,air:true,
desc:'Blindé léger rapide à canon automatique. Fort contre l’infanterie et les drones ; bonne escorte contre les hélicoptères, surtout ceux à mitrailleuse. Faible contre les chars, les bazookas et les hélicoptères lance-missiles ; ne remplace pas la DCA contre les avions.'},
faucheur:{nom:'Faucheur',cout:300,temps:14,pv:150,vitesse:165,rayon:11,forme:'drone',blindage:'air',aerien:true,
arme:'drone',degats:30,cadence:1.1,portee:150,sol:true,air:false,
desc:'Drone d’attaque rapide qui survole le relief. Bon pour harceler les véhicules et l’infanterie. Fragile face à la DCA, aux mitraillettes et aux bazookas.'},
bastion:{nom:'Bastion',cout:520,temps:21,pv:720,vitesse:72,rayon:17,forme:'char',blindage:'lourd',
arme:'obus',degats:72,cadence:2.0,portee:235,sol:true,air:false,
desc:'Char moderne, cher et polyvalent. Fort contre les véhicules, les bazookas isolés et les bâtiments. Faible contre les bazookas en nombre, les hélicoptères à missiles et les avions : il ne tire pas en l’air.'},
rempart:{nom:'Rempart',cout:300,temps:14,pv:320,vitesse:95,rayon:14,forme:'antiair',blindage:'leger',
arme:'aa',degats:28,cadence:0.45,portee:330,sol:false,air:true,
desc:'DCA à roues : canons jumelés guidés par radar. Abat drones, hélicoptères et avions, et atteint le vaisseau-mère. Ne tire jamais au sol : escortez-la.'},
atelier:{nom:'Atelier mobile',cout:350,temps:15,pv:380,vitesse:85,rayon:14,forme:'atelier',blindage:'leger',
repare:true,soigne:'vehicules',soin:28,soinBat:18,
desc:'Véhicule de dépannage à grue, sans arme. Répare les véhicules, les hélicoptères et les bâtiments ; seul, il remet en état les alliés proches. Clic droit sur un allié : le réparer.'},
sapeur:{nom:'Sapeur',cout:50,temps:7,pv:85,vitesse:68,rayon:8,forme:'ouvrier',blindage:'infanterie',
ouvrier:true,desc:'Ouvrier de Karsk, un peu plus robuste. Construit les bâtiments et répare ceux qui sont abîmés, gratuitement. Sans arme. Il ne récolte pas, c’est le rôle du collecteur.'},
conscrit:{nom:'Conscrit',cout:65,temps:5,pv:80,vitesse:60,rayon:7,forme:'infanterie',blindage:'infanterie',role:'mitraillette',
arme:'balle',degats:9,cadence:0.8,portee:165,sol:true,air:true,bonusVaisseau:0.5,
desc:'Fantassin bon marché, rapide à former. Fort en nombre contre l’infanterie ; tire aussi sur les drones et les hélicoptères, sans grand effet. Faible seul, contre les chars et contre les hélicoptères.'},
grenadier:{nom:'Grenadier',cout:150,temps:9,pv:90,vitesse:54,rayon:7,forme:'infanterie',blindage:'infanterie',role:'bazooka',
arme:'roquetteAT',degats:50,cadence:2.8,portee:210,sol:true,air:true,pasAvion:true,
desc:'Fantassin à bazooka, bon marché. Fort contre les blindés, les drones et les hélicoptères lance-missiles ; abîme les bâtiments. Faible contre l’infanterie, l’artillerie et les hélicoptères à mitrailleuse ; ne vise pas les avions.'},
guetteur:{nom:'Guetteur',cout:140,temps:9,pv:65,vitesse:56,rayon:7,forme:'infanterie',blindage:'infanterie',role:'sniper',
arme:'precision',degats:96,cadence:3.2,portee:320,sol:true,air:false,
desc:'Tireur d’élite. Décime l’infanterie de très loin, un fantassin par tir. Sans effet sur les blindés et les bâtiments ; ne tire pas en l’air. Fragile.'},
infirmier:{nom:'Infirmier',cout:90,temps:8,pv:80,vitesse:60,rayon:7,forme:'infanterie',blindage:'infanterie',role:'reparateur',
repare:true,soigne:'infanterie',soin:12,soinBat:10,
desc:'Fantassin de soutien, sans arme. Soigne l’infanterie blessée et répare les bâtiments ; il soigne seul les alliés proches quand il n’a pas d’ordre. Clic droit sur un allié : le soigner.'},
ours:{nom:'Ours',cout:480,temps:21,pv:980,vitesse:55,rayon:19,forme:'char',blindage:'lourd',
arme:'obus',degats:78,cadence:2.4,portee:215,sol:true,air:false,
desc:'Char lourd, lent et très résistant. Fort contre les véhicules et les bâtiments. Faible contre les bazookas, les hélicoptères à missiles et les avions : il ne tire pas en l’air.'},
grele:{nom:'Grêle',cout:440,temps:19,pv:230,vitesse:62,rayon:15,forme:'artillerie',blindage:'leger',
arme:'roquette',degats:30,salve:4,zone:60,cadence:4.5,portee:440,porteeMin:130,sol:true,air:false,
desc:'Lance-roquettes multiple à très longue portée : écrase les groupes et les défenses de loin. Ne peut pas tirer de près (moins de 130) ni en l’air. Fragile au contact.'},
sentinelle:{nom:'Sentinelle',cout:280,temps:13,pv:330,vitesse:85,rayon:14,forme:'antiair',blindage:'leger',
arme:'aa',degats:26,cadence:0.45,portee:320,sol:false,air:true,
desc:'DCA de Karsk. Abat drones, hélicoptères et avions, et atteint le vaisseau-mère. Ne tire jamais au sol : escortez-la.'},
depanneuse:{nom:'Dépanneuse',cout:300,temps:14,pv:420,vitesse:75,rayon:15,forme:'atelier',blindage:'leger',
repare:true,soigne:'vehicules',soin:24,soinBat:15,
desc:'Véhicule de dépannage à grue, sans arme. Répare les véhicules, les hélicoptères et les bâtiments ; seule, elle remet en état les alliés proches. Clic droit sur un allié : le réparer.'},
collecteur:{nom:'Collecteur',cout:400,temps:16,pv:520,vitesse:58,rayon:15,forme:'collecteur',blindage:'leger',
collecteur:true,capacite:50,chargement:12.5,dechargement:2.5,
desc:'Véhicule de récolte, sans arme : votre seule source de revenu. Fait seul la navette entre le champ de minerai et le dépôt ou le QG. Robuste, mais protégez-le des raids.'},
convoi:{nom:'Convoi d’eau',cout:0,temps:0,pv:450,vitesse:52,rayon:14,forme:'camion',blindage:'leger',
desc:'Camion-citerne civil. Sans arme : il faut l’escorter.'},
f15:{nom:'F-15',cout:700,temps:26,pv:300,vitesse:330,rayon:15,forme:'avion',blindage:'avion',aerien:true,avion:true,
arme:'missileAir',portee:380,sol:true,air:true,chasse:true,munitions:6,virage:1.5,detection:560,
armeAir:{arme:'missileAir',degats:120,cadence:1.2,portee:380,cone:0.5},
armeSol:{arme:'canonAir',degats:18,cadence:0.25,portee:220},
desc:'Chasseur, le plus rapide. Fort contre tout ce qui vole : avions, hélicoptères, drones. Faible contre le sol (petit canon). Rentre se réarmer à l’aéroport.'},
f35:{nom:'F-35',cout:800,temps:28,pv:267,vitesse:270,rayon:14,forme:'avion',blindage:'avion',aerien:true,avion:true,
arme:'bombe',portee:180,sol:true,air:false,munitions:2,virage:1.5,detection:460,furtif:220,
armeSol:{arme:'bombe',degats:340,zone:50,cadence:1.5,portee:180},
desc:'Furtif d’attaque. Deux bombes guidées très puissantes contre les bâtiments et les blindés. Repéré seulement de près ; sans défense contre les chasseurs, et une DCA nombreuse l’abat avant qu’il ait tout largué.'},
rafale:{nom:'Rafale',cout:650,temps:24,pv:267,vitesse:300,rayon:14,forme:'avion',blindage:'avion',aerien:true,avion:true,
arme:'missileAir',portee:330,sol:true,air:true,munitions:4,virage:1.6,detection:500,
armeAir:{arme:'missileAir',degats:85,cadence:1.6,portee:330,cone:0.5},
armeSol:{arme:'bombe',degats:220,zone:44,cadence:1.5,portee:170},
desc:'Avion polyvalent : missiles contre ce qui vole, bombes contre le sol. Moyen partout, utile quand on ne sait pas ce qui vient. Craint la DCA.'},
frelon:{nom:'Frelon',cout:450,temps:18,pv:450,vitesse:150,rayon:14,forme:'helico',role:'mitrailleur',blindage:'helico',aerien:true,alt:ALT_HELICO,
arme:'mitrailleuse',degats:14,cadence:0.25,portee:230,sol:true,air:false,
desc:'Hélicoptère à mitrailleuse. Fort contre l’infanterie, bazookas compris ; fait du surplace et franchit le relief. Peu efficace contre les chars (dégâts faibles). Faible contre la DCA, les défenses mixtes, les blindés légers à canon et les chasseurs.'},
busard:{nom:'Busard',cout:600,temps:22,pv:620,vitesse:130,rayon:15,forme:'helico',role:'missiles',blindage:'helico',aerien:true,alt:ALT_HELICO,
arme:'missileSol',missile:true,degats:70,cadence:2.2,portee:290,sol:true,air:false,
desc:'Hélicoptère lance-missiles. Fort contre les chars, les blindés légers et les bâtiments ; fait du surplace et franchit le relief. Faible contre l’infanterie (bazookas et mitraillettes en nombre), la DCA, les défenses mixtes et les chasseurs.'},
taon:{nom:'Taon',cout:380,temps:16,pv:480,vitesse:140,rayon:14,forme:'helico',role:'mitrailleur',blindage:'helico',aerien:true,alt:ALT_HELICO,
arme:'mitrailleuse',degats:12,cadence:0.25,portee:220,sol:true,air:false,
desc:'Hélicoptère à mitrailleuse, rustique et bon marché. Fort contre l’infanterie, bazookas compris. Peu efficace contre les chars (dégâts faibles). Faible contre la DCA, les défenses mixtes, les blindés légers à canon et les chasseurs.'},
vautour:{nom:'Vautour',cout:520,temps:20,pv:680,vitesse:120,rayon:16,forme:'helico',role:'missiles',blindage:'helico',aerien:true,alt:ALT_HELICO,
arme:'missileSol',missile:true,degats:62,cadence:2.2,portee:280,sol:true,air:false,
desc:'Hélicoptère lance-missiles, lourd et blindé. Fort contre les chars, les blindés légers et les bâtiments. Faible contre les bazookas, la DCA, les défenses mixtes et les chasseurs.'},
vaisseauMere:{nom:'Vaisseau-mère',cout:3000,temps:0,pv:20000,vitesse:14,rayon:260,forme:'vaisseauMere',rendu:'aliens',
blindage:'vaisseau',aerien:true,alt:240,arme:'plasma',degats:34,cadence:0.5,portee:320,sol:true,air:true,bouclier:6000,
desc:'Vaisseau des Veilleurs. Bouclier puis coque, sans aucune réparation : chaque coup porté compte. Rayon dévastateur. Seuls l’antiaérien, les avions et les pouvoirs l’atteignent.'},
dard:{nom:'Dard',cout:120,temps:0,pv:110,vitesse:210,rayon:9,forme:'dard',blindage:'air',aerien:true,
arme:'plasma',degats:8,cadence:0.8,portee:170,sol:true,air:true,
desc:'Chasseur des Veilleurs, rapide et fragile. Lâché en escadrilles par le vaisseau-mère.'},
rodeur:{nom:'Rôdeur',cout:300,temps:0,pv:440,vitesse:62,rayon:16,forme:'rodeur',blindage:'leger',
arme:'plasma',degats:24,cadence:1.6,portee:200,sol:true,air:false,
desc:'Marcheur à quatre pattes des Veilleurs, déposé au sol par le vaisseau-mère.'},
};
const BATIMENTS={
qg:{nom:'Quartier général',taille:3,pv:3000,cout:0,temps:0,depot:true,aura:true,
desc:'Cœur de la base : s’il tombe avec le reste, la partie est perdue. Forme les ouvriers et les collecteurs, reçoit le minerai.'},
caserne:{nom:'Caserne',taille:2,pv:1100,cout:300,temps:22,desc:'Forme l’infanterie : mitraillettes, bazookas, tireurs d’élite et soutien. Premier bâtiment à construire ; elle ouvre l’usine.'},
usine:{nom:'Usine de blindés',taille:3,pv:1600,cout:600,temps:32,requiert:'caserne',
desc:'Produit les véhicules : blindés, chars, drones, DCA et dépannage. Ouvre l’aéroport et la batterie mixte.'},
relais:{nom:'Antenne relais',taille:2,pv:500,cout:200,temps:14,aura:true,
desc:'Propre à Halden. Vos unités à portée de l’antenne ou du QG font +25 % de dégâts. Fragile : placez-la à l’abri.'},
depot:{nom:'Dépôt de ravitaillement',taille:2,pv:850,cout:250,temps:16,aura:true,depot:true,
desc:'Reçoit le minerai des collecteurs (posez-le près d’un champ) et en produit. Pour Karsk, ravitaille aussi les unités proches : tir plus rapide et soin lent.'},
tourelle:{nom:'Tourelle automatique',taille:1,pv:900,cout:400,temps:18,
arme:'obus',degats:40,cadence:1.6,portee:260,sol:true,air:false,
desc:'Défense fixe de Halden à canon. Forte contre les véhicules et les chars. Faible contre l’infanterie en nombre ; ne tire pas en l’air.'},
bunker:{nom:'Bunker',taille:1,pv:1300,cout:350,temps:16,
arme:'balle',degats:12,cadence:0.35,portee:220,sol:true,air:true,
desc:'Défense fixe de Karsk, très solide, à mitrailleuses. Forte contre l’infanterie ; tire aussi en l’air. Faible contre les chars et l’artillerie.'},
batterie:{nom:'Batterie mixte',taille:1,pv:1100,cout:550,temps:22,requiert:'usine',
arme:'aa',degats:34,cadence:0.7,portee:300,sol:true,air:true,
armeSol:{arme:'obus',degats:26,cadence:1.0},armeAir:{arme:'aa',degats:34,cadence:0.7,missile:true,bonusHelico:2.4},
desc:'Défense fixe à canon et lance-missiles. Forte contre tout ce qui vole, hélicoptères et avions compris ; dégâts moyens au sol. Plus chère que la tourelle et le bunker.'},
aeroport:{nom:'Aéroport',taille:4,pv:2000,cout:900,temps:30,requiert:'usine',aeroport:true,
desc:'Produit les avions (trois places, réarmement et réparation au sol) et les hélicoptères (quatre au plus, sans place). Grand et précieux : défendez-le contre les airs.'},
station:{nom:'Station de pompage',taille:2,pv:2500,cout:0,temps:0,neutre:true,
desc:'Pompe l’eau de la nappe pour les villages de la côte.'},
entrepot:{nom:'Entrepôt de la Régie',taille:2,pv:1600,cout:0,temps:0,neutre:true,
desc:'Vivres et réserves d’eau des habitants.'},
aiguille:{nom:'Galerie Aiguille',taille:3,pv:1500,cout:1200,temps:40,requiert:'usine',
galerie:{lanceurs:1,coutMissile:400,tempsMissile:120,degats:1700,rayon:70,dispersion:0,
lourd:{cout:900,temps:240,degats:2500,rayon:130,dispersion:0,vol:8}},
desc:'Propre à Halden. Galerie enterrée : un missile précis, ou un lourd, n’importe où. Fermée, intouchable ; vulnérable 19,5 s à chaque tir. Jamais réparée.'},
terrier:{nom:'Terrier des Brisants',taille:3,pv:1900,cout:1000,temps:45,requiert:'usine',
galerie:{lanceurs:2,coutMissile:220,tempsMissile:60,degats:900,rayon:95,dispersion:45,
lourd:{cout:800,temps:220,degats:2500,rayon:160,dispersion:30,vol:8}},
desc:'Propre à Karsk. Galerie enterrée : une salve de deux missiles, sur un même point ou deux, ou un lourd, n’importe où. Fermée, intouchable ; vulnérable 19,5 s à chaque tir. Jamais réparée.'},
parasol:{nom:'Batterie Parasol',taille:2,pv:900,cout:600,temps:25,requiert:'usine',
defense:{genre:'parasol',limite:1,zone:560,coutMunition:120,tempsMunition:30,stockMax:4,chancesBase:25,chancesParRadar:50/3,chancesMax:75},
desc:'Défense antimissile : peut abattre en vol un missile léger qui vise sa zone (pas le lourd, qui vole trop haut). Munitions à fabriquer d’avance. Une seule par camp.'},
radar:{nom:'Radar de veille',taille:1,pv:350,cout:250,temps:14,requiert:'usine',
defense:{genre:'radar',limite:3},
desc:'Chaque radar en service augmente les chances de la Batterie Parasol (25 % sans radar, 75 % avec trois) ; il sert aussi à la Batterie Zénith. Fragile : à protéger.'},
zenith:{nom:'Batterie Zénith',taille:2,pv:1100,cout:900,temps:35,requiert:'usine',
defense:{genre:'zenith',limite:1,zone:900,coutMunition:300,tempsMunition:60,stockMax:2,chancesBase:15,chancesAvecRadars:[42,58,75]},
desc:'Défense de haute altitude : peut abattre un missile lourd qui vise sa zone (pas le léger), ou un bombardier furtif qui la survole. Une seule par camp.'},
};
Object.defineProperty(BATIMENTS,'extracteur',{enumerable:false,value:{nom:'Pompe à pétrole',taille:2,pv:1200,cout:0,temps:0,extracteur:true,
desc:'Pompe le pétrole du sous-sol. Un ouvrier la capture en restant 10 s à côté ; elle rapporte ensuite des réserves à son propriétaire. Jamais réparée.'}});
const EXTRACTEUR={duree:10,revenu:10,periode:5,approche:30,portee:60,valeur:300};
function estExtracteur(e){return!!(e&&e.def&&e.def.extracteur);}
Object.defineProperty(BATIMENTS,'immeuble',{enumerable:false,value:{nom:'Immeuble',taille:3,pv:1500,cout:0,temps:0,immeuble:true,
desc:'Immeuble de ville à occuper : cinq fantassins de combat au plus y entrent et tirent des fenêtres ; tant qu’il tient, il encaisse à leur place. Vide, il est neutre et intouchable.'}});
Object.defineProperty(BATIMENTS,'lanceur',{enumerable:false,value:{nom:'Lanceur de satellites',taille:3,pv:1200,cout:800,temps:35,requiert:'usine',
satellite:{limite:1,max:2,cout:800,temps:45,zone:800,vitesse:400,pas:0.85},
desc:'Lance jusqu’à deux satellites. Chacun montre un carré de la carte qui descend de haut en bas, puis recommence un peu plus à droite. Lanceur détruit : satellites perdus.'}});
Object.defineProperty(BATIMENTS,'baseFurtive',{enumerable:false,value:{nom:'Base furtive',taille:4,pv:1800,cout:1500,temps:45,requiert:'usine',
bombes:{limite:1,max:2,cout:800,temps:60},
desc:'Abrite un bombardier furtif et fabrique ses bombes, seule arme contre une galerie fermée.'}});
const BOMBARDIERS={b2:'B-2',hibou:'Hibou'};
for(const t in BOMBARDIERS)Object.defineProperty(UNITES,t,{enumerable:false,value:{nom:BOMBARDIERS[t],cout:1200,temps:50,pv:400,
vitesse:180,rayon:22,forme:'avion',blindage:'avion',aerien:true,avion:true,sol:false,air:false,munitions:2,virage:0.9,detection:0,furtif:220,
bombardier:{alt:600,montee:110,approche:160,chute:1.6,cadence:0.5,part:0.5,portee:340,cone:0.3},
desc:'N’attaque que les galeries de tir : deux bombes pour en détruire une. Trop haut pour la DCA ; craint la Batterie Zénith.'}});
function estBombardier(u){return!!(u&&u.def&&u.def.bombardier);}
function estBaseFurtive(b){return!!(b&&b.def&&b.def.bombes);}
function saitAttaquer(u){return!!(u&&u.def&&(u.def.arme||u.def.bombardier));}
function altCroisiere(u){return u.def.bombardier?u.def.bombardier.alt:ALT_CROISIERE;}
function monteeAvion(u){return u.def.bombardier?u.def.bombardier.montee:MONTEE;}
function altApproche(u){return u.def.bombardier?u.def.bombardier.approche:ALT_CROISIERE;}
function partVisible(e){
if(!estBombardier(e)||!(e.alt>220))return 1;
const doux=t=>{t=Math.max(0,Math.min(1,t));return t*t*(3-2*t);},v=R3D.vue;
return Math.max(1-doux((e.alt-220)/200),v?doux((v.distance/v.distanceMax-0.93)/0.06):1);
}
function horsAtteinte(e){return estBombardier(e)&&enVol(e);}
function estLanceur(e){return!!(e&&e.def&&e.def.satellite);}
Object.defineProperty(BATIMENTS,'centrale',{enumerable:false,value:{nom:'Centrale',taille:3,pv:1400,cout:600,temps:35,requiert:'usine',
calcul:{genre:'centrale',production:5,bonusEau:3},
desc:'Électricité des bâtiments d’IA : 5, ou 8 près de l’eau. Il en faut deux pour tout faire tourner loin de l’eau.'}});
Object.defineProperty(BATIMENTS,'laboratoire',{enumerable:false,value:{nom:'Laboratoire d’IA',taille:3,pv:1200,cout:700,temps:35,requiert:'centrale',
calcul:{genre:'laboratoire',limite:1,besoin:2,donnees:0.5},
desc:'Données : 0,5 par seconde avec 2 d’électricité. Ouvre les centres de données. Un par camp.'}});
Object.defineProperty(BATIMENTS,'centreDonnees',{enumerable:false,value:{nom:'Centre de données',taille:2,pv:900,cout:500,temps:25,requiert:'laboratoire',
calcul:{genre:'centre',limite:2,besoin:3,donnees:1},
desc:'Données : 1 par seconde avec 3 d’électricité, laboratoire en service. S’arrête en premier si le courant manque, et sans laboratoire. Deux par camp.'}});
Object.defineProperty(BATIMENTS,'centreIA',{enumerable:false,value:{nom:'Centre de données de l’IA',taille:2,pv:2700,cout:500,temps:25,
desc:'Cœur de l’IA hostile. Détruit, l’IA est éliminée pour toujours.'}});
Object.defineProperty(BATIMENTS,'usineAndroides',{enumerable:false,value:{nom:'Usine d’androïdes',taille:3,pv:BATIMENTS.usine.pv,cout:700,temps:35,
desc:'Usine de l’IA hostile.'}});
const TYPES_CALCUL=['centrale','laboratoire','centreDonnees'];
const CALCUL={eauCases:3,donneesMax:1e9};
const MODELES=[{cout:0,donnees:0,temps:0,elec:0},{cout:300,donnees:0,temps:45,elec:1},{cout:600,donnees:200,temps:75,elec:3},{cout:1000,donnees:500,temps:120,elec:6}];
const SOURCES_DONNEES={parUnite:2,pompe:0.1,satellite:0.25};
function estCalcul(e){return!!(e&&e.def&&e.def.calcul);}
const IMMEUBLE={places:5,partPV:0.5,valeur:800,entree:16,etage:11,sortieMax:6,delaiEntree:30,pied:150};
function estImmeuble(e){return!!(e&&e.def&&e.def.immeuble);}
function estAnnexe(e){return estExtracteur(e)||estImmeuble(e);}
function admisImmeuble(u){return!!(u&&u.est==='unite'&&u.def.forme==='infanterie'&&u.def.arme&&!u.def.repare&&!u.def.ouvrier);}
function estGalerie(e){return!!(e&&e.def&&e.def.galerie);}
function galerieFermee(e){return estGalerie(e)&&!e.enCours&&!!e.gal&&e.gal.t0===null;}
function estParasol(e){return!!(e&&e.def&&e.def.defense&&e.def.defense.genre==='parasol');}
function estRadar(e){return!!(e&&e.def&&e.def.defense&&e.def.defense.genre==='radar');}
function estZenith(e){return!!(e&&e.def&&e.def.defense&&e.def.defense.genre==='zenith');}
function estBatterie(e){return estParasol(e)||estZenith(e);}
const FACTIONS={
halden:{nom:'Groupe Halden',couleur:'#3fa7ff',fonce:'#1c4f80',clair:'#a8d8ff',
ouvrier:'technicien',special:'relais',defense:'tourelle',rayonAura:380,
auraTexte:'Dans le réseau de relais : +25 % de dégâts.',
extras:['depot'],antiair:'rempart',reparateurs:['mecano','atelier'],helicos:['frelon','busard'],
galerie:'aiguille',
production:{qg:['technicien','collecteur'],depot:['collecteur'],caserne:['operateur','javelot','traqueur','mecano'],
usine:['lynx','faucheur','bastion','rempart','atelier'],aeroport:['f15','f35','rafale','frelon','busard'],baseFurtive:['b2']},
iaVehicules:['lynx','bastion','faucheur','bastion','lynx','faucheur'],
iaInfanterie:['operateur','javelot','operateur','traqueur','operateur','javelot'],
victoire:'Les usines de Port-Calmes sont sécurisées. Le contrat est rempli — et la facture sera salée.',
defaite:'Halden se retire de Port-Calmes. Les actionnaires apprécieront peu.'},
karsk:{nom:'République de Karsk',couleur:'#e2533f',fonce:'#7e2418',clair:'#ffb4a8',
ouvrier:'sapeur',special:'depot',defense:'bunker',rayonAura:330,
auraTexte:'Ravitaillé : tir plus rapide et réparation lente.',
antiair:'sentinelle',reparateurs:['infirmier','depanneuse'],helicos:['taon','vautour'],
galerie:'terrier',
production:{qg:['sapeur','collecteur'],depot:['collecteur'],caserne:['conscrit','grenadier','guetteur','infirmier'],
usine:['ours','grele','sentinelle','depanneuse'],aeroport:['f15','f35','rafale','taon','vautour'],baseFurtive:['hibou']},
iaVehicules:['ours','grele','ours','sentinelle'],
iaInfanterie:['conscrit','conscrit','grenadier','conscrit','guetteur','conscrit','grenadier'],
victoire:'Le drapeau de Karsk flotte sur Port-Calmes. L’eau coulera désormais vers le nord.',
defaite:'Les divisions de Karsk refluent vers la frontière. La côte leur échappe.'},
neutre:{nom:'Régie des eaux de Varenne',couleur:'#e8eef2',fonce:'#5d7380',clair:'#ffffff',
ouvrier:null,special:null,defense:null,rayonAura:0,auraTexte:'',
production:{},iaVehicules:[],victoire:'',defaite:''},
aliens:{nom:'Les Veilleurs',couleur:'#7df9d0',fonce:'#1b2a33',clair:'#d9fff4',
ouvrier:null,special:null,defense:null,rayonAura:0,auraTexte:'',
production:{},iaVehicules:[],victoire:'',defaite:''},
};
Object.defineProperty(FACTIONS,'iaHostile',{enumerable:false,value:{nom:'IA hostile',couleur:'#ff4fd8',fonce:'#5a1c4c',clair:'#ffd6f5',
ouvrier:null,special:null,defense:null,rayonAura:0,auraTexte:'',
production:{},iaVehicules:[],victoire:'',defaite:''}});
const POUVOIRS={
halden:[
{cle:'frappe',nom:'Frappe de précision',cout:6,recharge:105,rayon:70,cible:true,
desc:'Un missile guidé frappe une petite zone après une seconde.'},
{cle:'essaim',nom:'Essaim',cout:20,recharge:450,rayon:180,cible:true,super:true,
desc:'Super-arme : une nuée de micro-drones s’abat sur une large zone.'},
],
karsk:[
{cle:'renforts',nom:'Renforts',cout:6,recharge:135,cible:false,
desc:'Cinq conscrits arrivent immédiatement au QG.'},
{cle:'marteau',nom:'Marteau',cout:20,recharge:450,rayon:220,cible:true,super:true,
desc:'Super-arme : barrage d’artillerie lourde sur une large zone.'},
],
neutre:[],
aliens:[],
};
const DIFFICULTES={
facile:{revenu:0.7,premiereVague:330,vague:5,vagueMul:0.7,
invasion:{pv:5600,bouclier:3000,rayonDeg:320,rayonZone:95,charge:4.5,rayonRecharge:67,defDeg:9,
escadrille:2,dardsMax:4,dardsT:98,rodeurs:1,rodeursMax:2,rodeursT:110,vitesse:12,observation:90}},
normal:{revenu:1.0,premiereVague:210,vague:7,vagueMul:1,
invasion:{pv:7000,bouclier:4000,rayonDeg:400,rayonZone:100,charge:4,rayonRecharge:67,defDeg:12,
escadrille:2,dardsMax:5,dardsT:80,rodeurs:1,rodeursMax:2,rodeursT:86,vitesse:14,observation:60}},
difficile:{revenu:1.35,premiereVague:150,vague:8,vagueMul:1.3,
invasion:{pv:10000,bouclier:5000,rayonDeg:500,rayonZone:110,charge:4,rayonRecharge:45,defDeg:16,
escadrille:3,dardsMax:9,dardsT:64,rodeurs:2,rodeursMax:5,rodeursT:69,vitesse:16,observation:40}},
};
DIFFICULTES.ultra={revenu:1.0,premiereVague:150,vague:8,vagueMul:1.3,invasion:DIFFICULTES.difficile.invasion};
function reglagesMission(){return DIFFICULTES[difficulte==='ultra'?'difficile':difficulte]||DIFFICULTES.normal;}
let ents=[],projectiles=[],effets=[],evenements=[],messages=[];
let prochainId=1,temps=0,enJeu=false,enPause=false,partieFinie=false;
let camps={},selection=[],groupes={};
let mode=null;
const alertes={};
function alerteDe(camp){return alertes[camp]||(alertes[camp]={t:-99,x:0,y:0});}
let population={J:0,I:0,K:0,L:0,N:0,X:0};
let RELATIONS={};
let issuePartie=null;
let alliance=false;
let pouvoirsActifs={J:true,I:true,K:true,L:true};
let optionGaleries=false;
let galeriesEnLigne=false;
let campJoueur='J';
function campLocal(){return campJoueur;}
function definirCampLocal(id){
if(!camps[id])return false;
campJoueur=id;
selectionner([]);groupes={};mode=null;
signaturePanneau=null;signatureFab='';signatureBandeau='';
if(enJeu){
construireBarrePouvoirs();construireBandeauCamps();
const q=ents.find(b=>b.camp===id&&b.type==='qg'&&!b.mort)||ents.find(e=>e.camp===id&&!e.mort);
if(q&&window.R3D&&R3D.vue)centrerSur(q.x,q.y+120);
}
return true;
}
const CAMPS_JOUEURS=['J','I','K','L','M','O','P','Q'];
const COULEURS_CAMPS={J:'#3fa7ff',I:'#e2533f',K:'#58c96b',L:'#e8c33f',M:'#f08a2e',O:'#a878e8',P:'#3fd0c4',Q:'#f07fb4'};
const CAMPS_EN_LIGNE=CAMPS_JOUEURS.slice(0,4);
const NOMS_COULEURS={J:'Bleu',I:'Rouge',K:'Vert',L:'Jaune',M:'Orange',O:'Violet',P:'Turquoise',Q:'Rose'};
function campsEnJeu(){return CAMPS_JOUEURS.filter(id=>camps[id]);}
function campsIA(){return campsEnJeu().filter(id=>camps[id].ia);}
function enVie(id){return!!camps[id]&&!camps[id].elimine;}
function equipeDe(id){const c=camps[id];return c&&c.equipe?c.equipe:id;}
function nomCamp(id){return id==='Z'?FACTIONS.iaHostile.nom:NOMS_COULEURS[id]||id;}
function horsJoueurs(camp){return camp==='X'||camp==='Z';}
function couleurCamp(id){const c=camps[id];return c&&typeof c.couleur==='string'?c.couleur:null;}
let difficulte='normal';
let statsCamps={};
function statsDe(camp){return statsCamps[camp]||(statsCamps[camp]={produites:0,perdues:0,detruites:0});}
const stats={};
for(const k of['produites','perdues','detruites'])Object.defineProperty(stats,k,{enumerable:true,
get(){return statsDe(campLocal())[k];},set(v){statsDe(campLocal())[k]=v;}});
const souris={x:0,y:0,mx:0,my:0,bas:false,dx:0,dy:0,dedans:false,miniBas:false};
const touches={};
const dist=(a,b)=>Math.hypot(a.x-b.x,a.y-b.y);
const distBord=(a,b)=>Math.hypot(a.x-b.x,a.y-b.y)-(b.rayon||0);
function diffAngle(a,b){let d=(b-a)%(Math.PI*2);if(d>Math.PI)d-=Math.PI*2;if(d<-Math.PI)d+=Math.PI*2;return d;}
function tournerVers(a,b,max){const d=diffAngle(a,b);return Math.abs(d)<=max?b:a+Math.sign(d)*max;}
function faction(campId){return FACTIONS[(camps[campId]||camps.N||{faction:'neutre'}).faction]||FACTIONS.neutre;}
function enMinSec(t){const m=Math.floor(t/60),s=Math.floor(t%60);return String(m).padStart(2,'0')+':'+String(s).padStart(2,'0');}
function echapper(t){return String(t==null?'':t).replace(/[&<>"]/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c]));}
function altitudeDe(e){
if(!e||!e.def||!e.def.aerien)return 0;
return typeof e.alt==='number'?e.alt:HAUTEUR_VOL;
}
function enVol(e){return!!(e&&e.def&&e.def.aerien)&&altitudeDe(e)>=6;}
function hauteurVisee(e){
if(!e||!e.def)return 8;
if(e.dans)return 7+IMMEUBLE.etage*(e.etage||0);
if(e.est==='batiment')return 18;
if(e.def.aerien)return Math.max(6,altitudeDe(e));
if(e.def.geant)return 26;
return{infanterie:8,ouvrier:8,vehicule:10,char:12,artillerie:11,antiair:11,camion:11,atelier:12}[e.def.forme]||8;
}
function distPolyligne(x,y,pts){
let best=Infinity;
if(!pts||!pts.length)return best;
if(pts.length===1)return Math.hypot(x-pts[0][0],y-pts[0][1]);
for(let i=0;i<pts.length-1;i++){
const[ax,ay]=pts[i],[bx,by]=pts[i+1],dx=bx-ax,dy=by-ay,l2=dx*dx+dy*dy;
const t=l2?Math.max(0,Math.min(1,((x-ax)*dx+(y-ay)*dy)/l2)):0;
best=Math.min(best,Math.hypot(x-(ax+dx*t),y-(ay+dy*t)));
}
return best;
}
const grille=new Uint8Array(COLS*LIGNES);
var CARTE=null;
var roches=[],bosquets=[],RIVIERES=[],PONTS=[],STRUCTURES=[],ROUTES=[],noeuds=[];
let coteBase=Infinity,coteOndes=null;
let basesCarte={J:{c:9,r:24},I:{c:68,r:24}};
const TYPES_STRUCTURES=['usine_dessal','village','port','raffinerie','ruines','phare','ferme','barrage'];
const MARGE_ROUTE=70;
function cote(x){
if(!coteOndes)return coteBase;
let y=coteBase;
for(const o of coteOndes)y+=o[0]*Math.sin(x/o[1]+o[2]);
return y;
}
function crete(x0,y0,x1,y1,n){
for(let i=0;i<n;i++){
const t=n>1?i/(n-1):0;
roches.push({x:x0+(x1-x0)*t+(alea()-.5)*40,y:y0+(y1-y0)*t+(alea()-.5)*30,r:40+alea()*26});
}
}
function nombre(v,def){return(typeof v==='number'&&isFinite(v))?v:def;}
function dansPont(p,x,y){
const a=nombre(p.angle,0),dx=x-p.x,dy=y-p.y;
const long=dx*Math.cos(a)+dy*Math.sin(a),trav=-dx*Math.sin(a)+dy*Math.cos(a);
return Math.abs(long)<=nombre(p.longueur,140)/2&&Math.abs(trav)<=Math.max(nombre(p.largeur,50)/2,28);
}
function avertirCarte(texte){console.warn('[Carte '+(CARTE&&CARTE.id||'?')+'] '+texte);}
function emplacementsCarte(carte){
const b=carte&&carte.bases,ok=e=>e&&isFinite(e.c)&&isFinite(e.r);
if(Array.isArray(b))return b.filter(ok);
if(b&&typeof b==='object')return['J','I'].map(k=>b[k]).filter(ok);
return[];
}
function extracteursCarte(carte){
const l=carte&&carte.extracteurs;
return Array.isArray(l)?l.filter(e=>e&&Number.isInteger(e.c)&&Number.isInteger(e.r)&&e.c>=0&&e.r>=0&&e.c+2<=COLS&&e.r+2<=LIGNES):[];
}
function immeublesCarte(carte){
const l=carte&&carte.immeubles;
return Array.isArray(l)?l.filter(e=>e&&Number.isInteger(e.c)&&Number.isInteger(e.r)&&e.c>=0&&e.r>=0&&e.c+3<=COLS&&e.r+3<=LIGNES):[];
}
function chargerCarte(carte,evitements){
CARTE=carte;
graine=nombre(carte.graine,20341);
roches.length=0;noeuds.length=0;
ROUTES=Array.isArray(carte.routes)?carte.routes.filter(rt=>Array.isArray(rt)&&rt.length>=2):[];
RIVIERES=Array.isArray(carte.rivieres)?carte.rivieres.filter(rv=>rv&&Array.isArray(rv.points)&&rv.points.length>=2)
.map(rv=>Object.assign({points:rv.points,largeur:nombre(rv.largeur,70)},rv.fondRond?{fondRond:true}:null)):[];
PONTS=Array.isArray(carte.ponts)?carte.ponts.filter(p=>p&&isFinite(p.x)&&isFinite(p.y))
.map(p=>({x:p.x,y:p.y,angle:nombre(p.angle,0),longueur:nombre(p.longueur,140),largeur:nombre(p.largeur,50)})):[];
bosquets=Array.isArray(carte.bosquets)?carte.bosquets.filter(b=>b&&isFinite(b.x)&&isFinite(b.y)&&b.r>0):[];
STRUCTURES=[];
for(const s of(Array.isArray(carte.structures)?carte.structures:[])){
if(!s||!isFinite(s.x)||!isFinite(s.y)||!(s.l>0)||!(s.h>0)){avertirCarte('structure invalide ignorée : '+JSON.stringify(s));continue;}
if(!TYPES_STRUCTURES.includes(s.type))avertirCarte('type de structure inconnu « '+s.type+' » (gardée comme obstacle).');
STRUCTURES.push({type:s.type,x:s.x,y:s.y,l:s.l,h:s.h,nom:s.nom||null});
}
if(carte.cote&&isFinite(carte.cote.base)){
coteBase=carte.cote.base;
coteOndes=(Array.isArray(carte.cote.ondes)?carte.cote.ondes:[]).filter(o=>Array.isArray(o)&&o.length>=2)
.map(o=>[nombre(o[0],0),nombre(o[1],100)||100,nombre(o[2],0)]);
}else{coteBase=Infinity;coteOndes=null;}
const empl=emplacementsCarte(carte);
if(empl.length>=2)basesCarte={J:empl[0],I:empl[1]};
for(const n of(Array.isArray(carte.noeuds)?carte.noeuds:[])){
if(!Array.isArray(n)||!isFinite(n[0])||!isFinite(n[1])){avertirCarte('champ de minerai invalide ignoré : '+JSON.stringify(n));continue;}
const q=nombre(n[2],3000);
noeuds.push({x:n[0],y:n[1],reste:q,max:q,rayon:40});
}
for(const c of(Array.isArray(carte.cretes)?carte.cretes:[])){
if(Array.isArray(c)&&c.length>=5)crete(c[0],c[1],c[2],c[3],Math.max(1,Math.round(c[4])));
else avertirCarte('crête invalide ignorée : '+JSON.stringify(c));
}
const bases=empl.map(b=>({x:(b.c+1.5)*TUILE,y:(b.r+1.5)*TUILE}));
const evit=evitements||[];
const Z=carte.zoneRochers||{x:150,y:120,l:LARG-300,h:HAUT-240};
const voulu=roches.length+Math.max(0,Math.round(nombre(carte.rochers,0)));
const maxEssais=Math.max(500,(voulu-roches.length)*12);
const margeRoutes=nombre(carte.margeRoutes,MARGE_ROUTE);
const sansRochers=(Array.isArray(carte.zonesSansRochers)?carte.zonesSansRochers:[]).filter(z=>z&&isFinite(z.x)&&isFinite(z.y)&&z.l>0&&z.h>0);
const centresExtr=extracteursCarte(carte).map(e=>({x:(e.c+1)*TUILE,y:(e.r+1)*TUILE}));
let essais=0;
while(roches.length<voulu&&essais++<maxEssais){
const x=Z.x+alea()*Z.l,y=Z.y+alea()*Z.h,r=22+alea()*22;
if(y>cote(x)-120)continue;
if(bases.some(b=>Math.hypot(x-b.x,y-b.y)<480))continue;
if(evit.some(z=>Math.hypot(x-z.x,y-z.y)<z.r))continue;
if(noeuds.some(n=>Math.hypot(n.x-x,n.y-y)<140))continue;
if(STRUCTURES.some(s=>x>s.x-80&&x<s.x+s.l+80&&y>s.y-80&&y<s.y+s.h+80))continue;
if(margeRoutes>0&&ROUTES.some(rt=>distPolyligne(x,y,rt)<margeRoutes))continue;
if(sansRochers.some(z=>x>z.x&&x<z.x+z.l&&y>z.y&&y<z.y+z.h))continue;
if(RIVIERES.some(rv=>distPolyligne(x,y,rv.points)<rv.largeur/2+r+30))continue;
if(PONTS.some(p=>Math.hypot(x-p.x,y-p.y)<p.longueur/2+80))continue;
if(bosquets.some(b=>Math.hypot(x-b.x,y-b.y)<b.r+r+20))continue;
if(centresExtr.length&&centresExtr.some(z=>Math.hypot(x-z.x,y-z.y)<150))continue;
roches.push({x,y,r});
}
for(let r=0;r<LIGNES;r++)for(let c=0;c<COLS;c++){
const x=(c+.5)*TUILE,y=(r+.5)*TUILE;
let v=0;
if(y>cote(x)-10)v=1;
else if(STRUCTURES.some(s=>x>s.x&&x<s.x+s.l&&y>s.y&&y<s.y+s.h))v=2;
else if(roches.some(k=>Math.hypot(k.x-x,k.y-y)<k.r))v=2;
else if(bosquets.some(b=>Math.hypot(b.x-x,b.y-y)<b.r))v=2;
else if(RIVIERES.some(rv=>distPolyligne(x,y,rv.points)<rv.largeur/2))v=1;
if(v===1&&y<=cote(x)-10&&PONTS.some(p=>dansPont(p,x,y)))v=0;
grille[r*COLS+c]=v;
}
}
function libreC(c,r){return c>=0&&r>=0&&c<COLS&&r<LIGNES&&grille[r*COLS+c]===0;}
function libre(x,y){return libreC(Math.floor(x/TUILE),Math.floor(y/TUILE));}
function plusProcheLibre(c,r){
if(libreC(c,r))return[c,r];
for(let d=1;d<25;d++){
let best=null,bd=1e9;
for(let dc=-d;dc<=d;dc++)for(let dr=-d;dr<=d;dr++){
if(Math.max(Math.abs(dc),Math.abs(dr))!==d)continue;
if(libreC(c+dc,r+dr)){const dd=dc*dc+dr*dr;if(dd<bd){bd=dd;best=[c+dc,r+dr];}}
}
if(best)return best;
}
return null;
}
function pointLibre(x,y){
const c=Math.max(0,Math.min(COLS-1,Math.floor(x/TUILE))),r=Math.max(0,Math.min(LIGNES-1,Math.floor(y/TUILE)));
if(libreC(c,r))return{x,y};
const p=plusProcheLibre(c,r);
return p?{x:(p[0]+.5)*TUILE,y:(p[1]+.5)*TUILE}:{x,y};
}
const NB=COLS*LIGNES;
const gS=new Float32Array(NB),fS=new Float32Array(NB),parent=new Int32Array(NB),etatA=new Uint8Array(NB);
const VOISIN_C=[1,-1,0,0,1,1,-1,-1],VOISIN_R=[0,0,1,-1,1,-1,1,-1],VOISIN_COUT=[1,1,1,1,1.414,1.414,1.414,1.414];
const MAX_ITER_CHEMIN=Math.max(7000,Math.ceil(7000*COLS*LIGNES/(80*56)));
const TAS=new Int32Array(8*MAX_ITER_CHEMIN+16);
function ligneLibre(x0,y0,x1,y1){
const d=Math.hypot(x1-x0,y1-y0),n=Math.ceil(d/10);
const px=d?-(y1-y0)/d*9:0,py=d?(x1-x0)/d*9:0;
for(let k=1;k<=n;k++){
const x=x0+(x1-x0)*k/n,y=y0+(y1-y0)*k/n;
if(!libre(x,y)||!libre(x+px,y+py)||!libre(x-px,y-py))return false;
}
return true;
}
function trouverChemin(x0,y0,x1,y1){
const s=plusProcheLibre(Math.floor(x0/TUILE),Math.floor(y0/TUILE));
const t=plusProcheLibre(Math.max(0,Math.min(COLS-1,Math.floor(x1/TUILE))),Math.max(0,Math.min(LIGNES-1,Math.floor(y1/TUILE))));
if(!s||!t)return null;
const tc=t[0],tr=t[1],deb=s[1]*COLS+s[0],fin=tr*COLS+tc;
etatA.fill(0);
let n=0;
const dx0=Math.abs(s[0]-tc),dy0=Math.abs(s[1]-tr);
gS[deb]=0;fS[deb]=dx0+dy0-0.586*Math.min(dx0,dy0);parent[deb]=-1;etatA[deb]=1;
TAS[n++]=deb;
let iter=0,trouve=false;
while(n&&iter++<MAX_ITER_CHEMIN){
const cur=TAS[0];
n--;
if(n){
TAS[0]=TAS[n];let k=0;
for(;;){
const l=2*k+1,r=l+1;let m=k;
if(l<n&&fS[TAS[l]]<fS[TAS[m]])m=l;
if(r<n&&fS[TAS[r]]<fS[TAS[m]])m=r;
if(m===k)break;
const x=TAS[m];TAS[m]=TAS[k];TAS[k]=x;k=m;
}
}
if(etatA[cur]===2)continue;
etatA[cur]=2;
if(cur===fin){trouve=true;break;}
const cc=cur%COLS,cr=(cur/COLS)|0;
for(let v=0;v<8;v++){
const dc=VOISIN_C[v],dr=VOISIN_R[v],nc=cc+dc,nr=cr+dr;
if(nc<0||nr<0||nc>=COLS||nr>=LIGNES||grille[nr*COLS+nc]!==0)continue;
if(dc&&dr&&(grille[cr*COLS+cc+dc]!==0||grille[(cr+dr)*COLS+cc]!==0))continue;
const ni=nr*COLS+nc;
if(etatA[ni]===2)continue;
const ng=gS[cur]+VOISIN_COUT[v];
if(etatA[ni]===1&&ng>=gS[ni])continue;
const dx=Math.abs(nc-tc),dy=Math.abs(nr-tr);
gS[ni]=ng;fS[ni]=ng+(dx+dy-0.586*Math.min(dx,dy));parent[ni]=cur;etatA[ni]=1;
let k=n++;TAS[k]=ni;
while(k>0){const p=(k-1)>>1;if(fS[TAS[p]]<=fS[TAS[k]])break;const x=TAS[p];TAS[p]=TAS[k];TAS[k]=x;k=p;}
}
}
if(!trouve)return null;
const pts=[];
for(let k=fin;k!==-1;k=parent[k])pts.push({x:(k%COLS+.5)*TUILE,y:(((k/COLS)|0)+.5)*TUILE});
pts.reverse();
if(libre(x1,y1))pts[pts.length-1]={x:x1,y:y1};
const lisse=[];let i=0,ox=x0,oy=y0;
while(i<pts.length){
let j=pts.length-1;
while(j>i&&!ligneLibre(ox,oy,pts[j].x,pts[j].y))j--;
lisse.push(pts[j]);ox=pts[j].x;oy=pts[j].y;i=j+1;
}
return lisse;
}
function creerBatiment(type,camp,c,r,fini,cache){
const D=BATIMENTS[type],t=D.taille;
const b={id:prochainId++,est:'batiment',type,def:D,camp,c,r,
x:(c+t/2)*TUILE,y:(r+t/2)*TUILE,rayon:t*TUILE/2,
pvMax:D.pv,pv:fini?D.pv:D.pv*0.1,enCours:!fini,progres:fini?1:0,
file:[],prodT:0,rally:null,mort:false,
angleT:Math.PI/2,tirT:-99,recharge:0,scan:cache?cache.scan:Math.random()*0.3,cible:null,rang:0,kills:0,
dansAura:false,auraT:0,toucheT:-99,nom:null};
if(D.galerie)Object.assign(b,{gal:{t0:null,cx:0,cy:0,n:0,tires:0,stock:0,fab:0,fabT:0,lourd:0,fabLourd:0,cycleLourd:false},galT:null,galN:0});
if(D.defense&&(D.defense.genre==='parasol'||D.defense.genre==='zenith'))b.para={stock:0,fab:0,fabT:0,autorise:{}};
if(D.extracteur)Object.assign(b,{capture:null,revenuT:0});
if(D.satellite)b.sat={stock:0,fab:0,fabT:0};
if(D.bombes)b.bombes={stock:0,fab:0,fabT:0};
if(D.calcul&&D.calcul.genre==='laboratoire')b.recherche=null;
if(D.immeuble)Object.assign(b,{occupants:[],ruine:false});
if(!cache)for(let rr=Math.max(0,r);rr<Math.min(LIGNES,r+t);rr++)for(let cc=Math.max(0,c);cc<Math.min(COLS,c+t);cc++)grille[rr*COLS+cc]=3;
ents.push(b);
return b;
}
function creerUnite(type,camp,x,y,scan){
const D=UNITES[type];
const u={id:prochainId++,est:'unite',type,def:D,camp,x,y,rayon:D.rayon,
pv:D.pv,pvMax:D.pv,angle:Math.PI/2,angleT:Math.PI/2,ordre:null,cible:null,chemin:null,dest:null,
repath:0,recharge:0,scan:scan===undefined?Math.random()*0.3:scan,kills:0,rang:0,charge:0,minage:0,dansAura:false,auraT:0,
enVague:false,mort:false,toucheT:-99,tirT:-99,nom:null};
if(D.avion)Object.assign(u,{alt:altCroisiere(u),vit:D.vitesse*0.7,auSol:false,phase:'vol',base:null,place:-1,
munitions:D.bombardier?0:D.munitions,attente:{x,y},rearmeT:0,pretT:temps,passe:null,passeT:0,degage:0,poursuiteT:0,
sensPiste:1,coteApproche:1,sensOrbite:prochainId%2?1:-1,remises:0,rechercheT:0});
if(D.forme==='helico')Object.assign(u,{alt:D.alt||ALT_HELICO,heliport:null});
if(D.repare)Object.assign(u,{repareT:-99,cibleSoin:null});
ents.push(u);
if(CAMPS_JOUEURS.includes(camp))statsDe(camp).produites++;
return u;
}
function positionSortie(b){
const p=plusProcheLibre(Math.floor(b.x/TUILE),Math.floor((b.y+b.rayon+20)/TUILE));
return p?{x:(p[0]+.5)*TUILE+(Math.random()-.5)*10,y:(p[1]+.5)*TUILE+(Math.random()-.5)*10}:{x:b.x,y:b.y+b.rayon+20};
}
function emplacementValide(type,c,r,marge){
const t=BATIMENTS[type].taille,m=marge?1:0;
for(let rr=r-m;rr<r+t+m;rr++)for(let cc=c-m;cc<c+t+m;cc++){
if(cc<0||rr<0||cc>=COLS||rr>=LIGNES)return false;
if(grille[rr*COLS+cc]!==0)return false;
}
const cx=(c+t/2)*TUILE,cy=(r+t/2)*TUILE,demi=t*TUILE/2+28;
if(noeuds.some(n=>Math.abs(n.x-cx)<demi&&Math.abs(n.y-cy)<demi))return false;
return true;
}
function emplacementLibrePour(camp,type,c,r){
if(emplacementValide(type,c,r,false))return true;
if(!baseMasquee())return false;
const q=cleVue(camp),L=batimentsHostiles().filter(b=>estInscrit(b)&&!connueDeEquipe(q,b));
if(!L.length)return false;
for(const b of L)poserSurGrille(b,0);
try{return emplacementValide(type,c,r,false);}finally{for(const b of L)poserSurGrille(b,3);}
}
function construireBatiment(camp,type,c,r,ouvriers){
const D=BATIMENTS[type],C=camps[camp];
if(C.reserves<D.cout)return null;
C.reserves-=D.cout;
const b=creerBatiment(type,camp,c,r,false);
for(const o of ouvriers){o.ordre={type:'construire',bat:b};o.chemin=null;o.cible=null;}
return b;
}
function commander(b,typeU){
const C=camps[b.camp],D=UNITES[typeU];
if(b.enCours)return false;
const motif=empechementProduction(b,typeU);
if(motif){notifier(b.camp,motif,motif===MOTIF_RESERVES?'alerte':undefined);return false;}
C.reserves-=D.cout;b.file.push(typeU);
return true;
}
const MOTIF_RESERVES='Réserves insuffisantes.';
function empechementProduction(b,typeU){
const C=camps[b.camp],D=UNITES[typeU];
if(b.file.length>=5)return 'La file de production est pleine.';
if(D.avion&&(aeroportPlein(b)||(D.bombardier&&bombardiersSansBase(b.camp).length)))return estBaseFurtive(b)?'Un seul bombardier par base.':'Les trois places de cet aéroport sont prises.';
if(D.forme==='helico'&&helicosPlein(b))return 'Cet aéroport a déjà '+HELICOS_PAR_AEROPORT+' hélicoptères (présents et commandés).';
if(!C||C.reserves<D.cout)return MOTIF_RESERVES;
return null;
}
function hostile(a,b){
if(a===b)return false;
if(a==='Z'||b==='Z'){const o=a==='Z'?b:a;return o!=='N'&&o!=='X'&&(a==='Z'||baseConnue(cleVue(a))||guerreHostile());}
if(a==='N'||b==='N')return!!RELATIONS[a+'_attaque_'+b];
if(a==='X'||b==='X')return true;
if(alliance||enTreve(a,b))return false;
return equipeDe(a)!==equipeDe(b);
}
function allies(a,b){
if(a===b||a==='N'||b==='N'||a==='X'||b==='X'||a==='Z'||b==='Z')return false;
return alliance||equipeDe(a)===equipeDe(b)||enTreve(a,b);
}
function enTreve(a,b){if(iaHostile===null)return false;const M=iaHostile.treve.membres;return M[a]===true&&M[b]===true;}
const RESERVES_ESCARMOUCHE={batiments:new Set(['aeroport','batterie','aiguille','terrier','parasol','radar','zenith','baseFurtive']),
unites:new Set(['f15','f35','rafale','javelot','traqueur','grenadier','guetteur',
'rempart','frelon','busard','taon','vautour','mecano','atelier','infirmier','depanneuse','b2','hibou'])};
function autorise(genre,type){
if(!MISSION)return true;
if(genre==='unites'&&type==='collecteur')return true;
const liste=MS.autorises&&MS.autorises[genre];
if(liste)return liste.has(type);
return!(RESERVES_ESCARMOUCHE[genre]&&RESERVES_ESCARMOUCHE[genre].has(type))||MS.debloques.has(genre+':'+type);
}
const BROUILLARD={
vueUnite:400,
vueBatiment:400,
vueQG:650,
memoireT:0.25,
iaAveugle:false,
};
let optionBrouillard=false,brouillardEnLigne=false;
let optionCalcul=false,calculEnLigne=false;
function calculActif(){return!MISSION&&!window.MODE_DEMO&&(modeReseau===null?optionCalcul===true:calculEnLigne===true);}
let optionIAHostile=false,iaHostile=null;
let baseEssai=0;
let iaHostileEnLigne=false;
function iaHostileActive(){return calculActif()&&(modeReseau===null?optionIAHostile:iaHostileEnLigne)===true;}
function presEau(c,r,taille){
const m=CALCUL.eauCases;
for(let rr=Math.max(0,r-m);rr<Math.min(LIGNES,r+taille+m);rr++)
for(let cc=Math.max(0,c-m);cc<Math.min(COLS,c+taille+m);cc++)if(grille[rr*COLS+cc]===1)return true;
return false;
}
function productionCentrale(b){const X=b.def.calcul;return X.production+(presEau(b.c,b.r,b.def.taille)?X.bonusEau:0);}
function repartirCourant(produit,consommateurs,acquise){
const rang=k=>k.genre==='laboratoire'?0:1;
const tries=consommateurs.slice().sort((a,b)=>rang(a)-rang(b)||a.id-b.id);
const servis=new Set();
let reste=produit,labo=false,generation=0;
for(const k of tries){
if(k.genre==='centre'&&!labo)continue;
if(k.besoin<=reste){reste-=k.besoin;servis.add(k.id);if(k.genre==='laboratoire'&&!labo){labo=true;generation=generationServie(reste,acquise);reste-=MODELES[generation].elec;}}
}
servis.generation=generation;
return servis;
}
function generationServie(courant,acquise){
let g=generationValide(acquise)?acquise:0;
while(g>0&&MODELES[g].elec>courant)g--;
return g;
}
function generationValide(g){return Number.isInteger(g)&&g>=0&&g<MODELES.length;}
function generationAcquise(camp){const C=camps[camp];return C&&generationValide(C.generation)?C.generation:0;}
function bilanElectricite(camp,sansPic){
let produit=0,demande=0,coupes=0,laboCoupe=false;
const conso=[];
for(let i=0;i<ents.length;i++){
const b=ents[i];
if(b.est!=='batiment'||b.mort||b.enCours||b.camp!==camp||!b.def.calcul)continue;
const X=b.def.calcul;
if(sansPic&&arretDePic(b)){demande+=X.besoin;conso.push({id:b.id,genre:X.genre,besoin:X.besoin,donnees:X.donnees});continue;}
if(b.arret){if(X.genre!=='centrale'){coupes++;if(X.genre==='laboratoire')laboCoupe=true;}continue;}
if(X.genre==='centrale')produit+=productionCentrale(b);
else{demande+=X.besoin;conso.push({id:b.id,genre:X.genre,besoin:X.besoin,donnees:X.donnees});}
}
const acquise=modeleEchappe(camp)?0:generationAcquise(camp);
const servis=repartirCourant(produit,conso,acquise);
const labo=laboCoupe||conso.some(k=>k.genre==='laboratoire');
let debit=0,arrets=coupes,sansLabo=0;
for(const k of conso){
if(servis.has(k.id)){debit+=k.donnees;continue;}
arrets++;
if(k.genre==='centre'&&!labo){sansLabo++;demande-=k.besoin;}
}
if(labo&&!laboCoupe)demande+=MODELES[acquise].elec;
return{produit,demande,servis,debit,arrets,labo,sansLabo,generation:servis.generation,acquise,coupes,laboCoupe};
}
function sourcesDonnees(camp){
let pompes=0,satellites=0;
for(let i=0;i<ents.length;i++){
const b=ents[i];
if(b.est!=='batiment'||b.mort||b.camp!==camp)continue;
if(b.def.extracteur)pompes++;
else if(b.sat&&!b.enCours)satellites+=b.sat.stock;
}
return{pompes,satellites,debit:pompes*SOURCES_DONNEES.pompe+satellites*SOURCES_DONNEES.satellite};
}
function laboratoireDe(camp){
for(let i=0;i<ents.length;i++){const b=ents[i];if(b.est==='batiment'&&!b.mort&&!b.enCours&&b.camp===camp&&b.def.calcul&&b.def.calcul.genre==='laboratoire')return b;}
return null;
}
const MOTIF_SANS_CALCUL='Les modèles ne se recherchent qu’avec le réglage « Bâtiments d’IA ».';
const MOTIF_DONNEES='Données insuffisantes.';
const MOTIF_RECHERCHE_EN_COURS='Une recherche est déjà en cours.';
const MOTIF_MODELES_ACQUIS='Toutes les générations sont acquises.';
function empechementRecherche(b){
if(!b||b.mort||!b.def||!b.def.calcul||b.def.calcul.genre!=='laboratoire')return 'Ce bâtiment n’est pas un laboratoire d’IA.';
if(!calculActif())return MOTIF_SANS_CALCUL;
if(b.enCours)return 'Le laboratoire est encore en construction.';
if(b.recherche)return MOTIF_RECHERCHE_EN_COURS;
if(modeleEchappe(b.camp))return MOTIF_MODELE_ECHAPPE;
if(b.gardeFou)return MOTIF_LABO_OCCUPE_GARDE_FOU;
const C=camps[b.camp],g=generationAcquise(b.camp)+1;
if(g>=MODELES.length)return MOTIF_MODELES_ACQUIS;
if(!C||C.reserves<MODELES[g].cout)return MOTIF_RESERVES;
if(!(C.donnees>=MODELES[g].donnees))return MOTIF_DONNEES;
return null;
}
function commanderRecherche(b){
const motif=empechementRecherche(b);
if(motif){if(b&&b.camp)notifier(b.camp,motif,motif===MOTIF_RESERVES||motif===MOTIF_DONNEES?'alerte':undefined);return false;}
const C=camps[b.camp],g=generationAcquise(b.camp)+1,M=MODELES[g];
C.reserves-=M.cout;C.donnees-=M.donnees;
b.recherche={gen:g,reste:M.temps};
return true;
}
function avancerRecherche(camp,B,dt){
const b=laboratoireDe(camp);
if(!b||!b.recherche||!B.servis.has(b.id))return;
b.recherche.reste-=dt;
if(b.recherche.reste>1e-9)return;
const g=b.recherche.gen;
b.recherche=null;
if(g>generationAcquise(camp))camps[camp].generation=g;
notifier(camp,'Modèle de génération '+g+' acquis.','succes');
}
function crediterDestruction(c,auteur){
if(!calculActif()||!c||c.est!=='unite'||!auteur||!auteur.camp||!CAMPS_JOUEURS.includes(auteur.camp))return;
const C=camps[auteur.camp];
if(!C||typeof C.donnees!=='number'||!hostile(auteur.camp,c.camp))return;
C.donnees+=SOURCES_DONNEES.parUnite;
}
const MOTIF_CALCUL_EN_LIGNE='Cette partie utilise les bâtiments d’IA, qui ne se jouent pas en ligne : reprenez-la hors ligne.';
let arretsCalculVus={};
let generationsVues={};
function majCalcul(dt){
if(!calculActif())return;
majAttaques(dt);
for(const id of campsEnJeu()){
const C=camps[id];
if(typeof C.donnees!=='number'||!isFinite(C.donnees)||C.donnees<0)C.donnees=0;
if(!generationValide(C.generation))C.generation=0;
const B=bilanElectricite(id);
C.donnees+=(B.debit+sourcesDonnees(id).debit)*dt;
avancerRecherche(id,B,dt);
avancerGardeFou(id,B,dt);
majDerive(id,B,dt);
const avant=arretsCalculVus[id]||0,arretsCourant=B.arrets-B.coupes;
const bug=courantCoupeParLien(id),pic=enPic(id)||bug,incLabo=(incidentEnCours(id)&&B.laboCoupe)||pic;
if(arretsCourant>avant&&!incLabo)notifier(id,texteArretCalcul(B,id),'alerte');
if(!incLabo)arretsCalculVus[id]=arretsCourant;
const gv=generationsVues[id];
if(B.labo&&!B.laboCoupe&&gv!==undefined&&B.generation<gv&&B.generation<B.acquise&&!bug)notifier(id,texteModeleReduit(B),'alerte');
if(!pic)generationsVues[id]=B.labo?B.generation:undefined;
}
if(iaHostile)majIAHostile(dt);
if(baseEssai)essaiBaseHostile();
majDelegues(dt);
}
function texteModeleReduit(B){
return(B.generation>0?'Modèle redescendu en génération '+B.generation:'Modèle à l’arrêt')+' : électricité insuffisante (génération '+B.acquise+' acquise). Construisez une centrale.';
}
function nomGeneration(g){return g>0?'G'+g:'aucun';}
function texteArretCalcul(B,camp){
const n=B.arrets-(B.coupes||0),elec=n-B.sansLabo;
const debut=n>1?n+' bâtiments d’IA à l’arrêt : ':'Un bâtiment d’IA est à l’arrêt : ';
const lab=B.laboCoupe&&camp!==undefined?laboratoireDe(camp):null,causeH=lab&&lab.arret?lab.arret.hostile:undefined;
if(causeH==='coupure')return debut+'le laboratoire d’IA subit une coupure de courant de l’IA hostile.';
if(causeH==='purge')return debut+'le laboratoire d’IA est en cours de purge.';
if(causeH==='panne')return debut+'le laboratoire d’IA, infecté, est en panne pour quelques secondes.';
if(B.laboCoupe)return debut+'le laboratoire d’IA subit un black-out.';
if(!B.sansLabo)return debut+'électricité insuffisante. Construisez une centrale.';
if(!elec)return debut+'plus de laboratoire d’IA en service. Reconstruisez-le.';
return debut+'électricité insuffisante et plus de laboratoire d’IA en service.';
}
const MOTIFS_LIMITE_CALCUL={laboratoire:'Un seul laboratoire d’IA par camp.',centre:'Deux centres de données au plus par camp.'};
function empechementCalcul(camp,type){
const D=BATIMENTS[type];
if(!D||!D.calcul||!D.calcul.limite)return null;
let n=0;
for(const b of ents)if(b.est==='batiment'&&b.camp===camp&&!b.mort&&b.type===type)n++;
return n>=D.calcul.limite?MOTIFS_LIMITE_CALCUL[D.calcul.genre]||'Limite atteinte pour ce bâtiment.':null;
}
function ligneEtatCalcul(b,proprietaire){
const X=b.def.calcul;
if(!proprietaire)return b.def.nom;
const B=bilanElectricite(b.camp);
if(X.genre==='centrale'){const p=productionCentrale(b);return 'Produit '+p+(p>X.production?' (+'+X.bonusEau+' eau)':'')+' · demandés : '+B.demande;}
if(X.genre==='laboratoire')return ligneEtatLaboratoire(b,B);
return B.servis.has(b.id)?'En service · '+String(X.donnees).replace('.',',')+' donnée'+(X.donnees>1?'s':'')+' par seconde'
:X.genre==='centre'&&!B.labo?'À l’arrêt : pas de laboratoire'
:X.genre==='centre'&&B.laboCoupe?'À l’arrêt : laboratoire à l’arrêt'
:'À l’arrêt : électricité insuffisante';
}
function ligneEtatLaboratoire(b,B){
const q=b.recherche,service=B.servis.has(b.id);
const rech=(q?' · recherche G'+q.gen+' : '+Math.max(1,Math.ceil(q.reste-1e-6))+' s'+(service?'':' (en pause)'):'')
+(b.gardeFou?' · garde-fou '+b.gardeFou.niveau+' : '+Math.max(1,Math.ceil(b.gardeFou.reste-1e-6))+' s'+(service?'':' (en pause)'):'');
if(!service)return 'À l’arrêt : électricité insuffisante'+rech;
return 'En service · modèle : '+(B.generation<B.acquise?'G'+B.generation+' sur G'+B.acquise+' (courant)':nomGeneration(B.generation))+rech;
}
const ATTAQUES={
blackout:{nom:'Black-out',gen:1,cout:250,recharge:90,duree:30,derive:5},
vol:{nom:'Vol de ressources',gen:2,cout:200,recharge:150,duree:60,part:0.4,plafond:500,derive:8},
brouillage:{nom:'Brouillage',gen:2,cout:300,recharge:120,duree:30,derive:5},
controle:{nom:'Prise de contrôle',gen:3,cout:500,recharge:180,duree:25,types:['tourelle','bunker','batterie'],derive:12},
zone:{nom:'Black-out de zone',gen:3,cout:700,recharge:240,duree:20,rayon:200,derive:12},
};
const CLES_ATTAQUES=Object.keys(ATTAQUES);
const DEFENSES_MODELE={
redemarrer:{nom:'Redémarrer',cout:100,recharge:45},
couper:{nom:'Couper un vol',cout:150,recharge:60,rendu:0.5},
};
const CLES_DEFENSES=Object.keys(DEFENSES_MODELE);
const PROTECTION_ATTAQUE=90;
const PARE_FEU={dessous:0.5,egal:1,un:1.5,deux:2};
function multiplicateurPareFeu(gAttaquant,gCible){
const ecart=gAttaquant-gCible;
if(ecart<0)return PARE_FEU.dessous;
if(ecart===0)return PARE_FEU.egal;
return ecart===1?PARE_FEU.un:PARE_FEU.deux;
}
function generationEnService(camp){return calculActif()&&camps[camp]?bilanElectricite(camp,true).generation:0;}
function aLArret(b){return!!(b&&b.arret);}
function estRetournee(b){return!!(b&&b.retournee);}
function campBrouille(camp){const C=camps[camp];return!!(C&&C.brouille);}
function armesCoupees(u){
if(!u||!u.def||!u.def.avion)return false;
if(roleMonde==='invite')return!!(invite.coupes&&invite.coupes.has(u.id));
return!!(u.base&&!u.base.mort&&aLArret(u.base));
}
function rechargeModele(camp,cle){const C=camps[camp],R=C&&C.rechargesModele;return R&&R[cle]>0?R[cle]:0;}
function poserRechargeModele(camp,cle,s){const C=camps[camp];(C.rechargesModele||(C.rechargesModele={}))[cle]=s;}
function secondesModele(s){return Math.max(1,Math.ceil(s-1e-6));}
function cibleVueParCamp(camp,b){
if(!brouillardActif()||!camps[camp]||(camps[camp].ia&&!ordinateurAveugle(camp)))return true;
return entiteVue(vueDe(camp),b);
}
const MOTIF_SANS_ATTAQUES='Les attaques de modèle ne se lancent qu’avec le réglage « Bâtiments d’IA ».';
const MOTIF_CIBLE_ENNEMIE='Visez un bâtiment ennemi.';
const MOTIF_CIBLE_QG='Le quartier général est hors d’atteinte des modèles.';
const MOTIF_CIBLE_GALERIE='Une galerie fermée est intouchable.';
const MOTIF_CIBLE_CHANTIER='Un chantier n’a rien à arrêter.';
const MOTIF_CIBLE_HORS_VUE='Bâtiment hors de vue : un modèle n’attaque que ce que vous voyez.';
const MOTIF_CIBLE_TOUCHEE='Ce bâtiment subit déjà une attaque.';
const MOTIF_CIBLE_DEFENSE='Visez une tourelle, un bunker ou une batterie mixte.';
const MOTIF_CIBLE_VEILLE='Visez un radar de veille ou un lanceur de satellites.';
const MOTIF_VOL_EN_COURS='Un vol est déjà en cours contre ce camp.';
const MOTIF_DEJA_BROUILLE='Ce camp est déjà brouillé.';
const MOTIF_LABO_ARRET='Le laboratoire est à l’arrêt.';
function empechementCibleAttaque(camp,b,sansVue){
if(!b||b.mort||b.est!=='batiment'||b.ruine||!CAMPS_JOUEURS.includes(b.camp)||!hostile(camp,b.camp))return MOTIF_CIBLE_ENNEMIE;
if(!sansVue&&!cibleVueParCamp(camp,b))return MOTIF_CIBLE_HORS_VUE;
if(b.type==='qg')return MOTIF_CIBLE_QG;
if(galerieFermee(b))return MOTIF_CIBLE_GALERIE;
if(b.enCours)return MOTIF_CIBLE_CHANTIER;
if(b.arret||b.retournee)return MOTIF_CIBLE_TOUCHEE;
if(b.protege>0)return 'Ce bâtiment est protégé encore '+secondesModele(b.protege)+' s.';
return null;
}
function empechementAttaque(b,cle,cible){
const A=Object.prototype.hasOwnProperty.call(ATTAQUES,cle)?ATTAQUES[cle]:null;
if(!A)return 'Attaque inconnue.';
if(!b||b.mort||!b.def||!b.def.calcul||b.def.calcul.genre!=='laboratoire')return 'Ce bâtiment n’est pas un laboratoire d’IA.';
if(!calculActif())return MOTIF_SANS_ATTAQUES;
if(b.enCours)return 'Le laboratoire est encore en construction.';
if(incidentEnCours(b.camp))return 'Incident du modèle : attaques coupées encore '+secondesModele(camps[b.camp].incident)+' s.';
if(aLArret(b))return MOTIF_LABO_ARRET;
if(modeleEchappe(b.camp))return MOTIF_MODELE_ECHAPPE;
const C=camps[b.camp],g=generationEnService(b.camp);
if(g<A.gen)return 'Il faut un modèle de génération '+A.gen+' en service (en service : '+nomGeneration(g)+').';
const r=rechargeModele(b.camp,cle);
if(r>0)return 'Recharge : encore '+secondesModele(r)+' s.';
if(!C||C.reserves<A.cout)return MOTIF_RESERVES;
if(cible===undefined)return null;
const m=empechementCibleAttaque(b.camp,cible);
if(m)return m;
if(cle==='controle'&&!A.types.includes(cible.type))return MOTIF_CIBLE_DEFENSE;
if(cle==='vol'&&camps[cible.camp].vol)return MOTIF_VOL_EN_COURS;
if(cle==='brouillage'){
if(!estRadar(cible)&&!estLanceur(cible))return MOTIF_CIBLE_VEILLE;
if(camps[cible.camp].brouille)return MOTIF_DEJA_BROUILLE;
}
return null;
}
function nomAttaquant(camp){return 'le camp '+nomCamp(camp);}
function lancerAttaque(b,cle,cible){
const motif=empechementAttaque(b,cle,cible||null);
if(motif){if(b&&b.camp)notifier(b.camp,motif,'alerte');return false;}
const A=ATTAQUES[cle],att=b.camp,vis=cible.camp;
const mult=multiplicateurPareFeu(generationEnService(att),generationEnService(vis)),duree=A.duree*mult,s=secondesModele(duree);
camps[att].reserves-=A.cout;
poserRechargeModele(att,cle,A.recharge);
ajouterDerive(att,A.derive);
const qui=nomAttaquant(att),fin=' (pare-feu ×'+String(mult).replace('.',',')+').';
if(cle==='blackout'){
cible.arret={reste:duree,par:att};cible.cible=null;
notifier(vis,'Black-out lancé par '+qui+' : '+cible.def.nom+' à l’arrêt '+s+' s.','alerte');
notifier(att,'Black-out : '+cible.def.nom+' à l’arrêt '+s+' s'+fin,'succes');
}else if(cle==='zone'){
const touches={},gAtt=generationEnService(att),durees={};
const dureeDe=c=>c in durees?durees[c]:(durees[c]=c===vis?duree:A.duree*multiplicateurPareFeu(gAtt,generationEnService(c)));
for(let i=0;i<ents.length;i++){
const e=ents[i];
if(e!==cible&&(Math.hypot(e.x-cible.x,e.y-cible.y)>A.rayon||empechementCibleAttaque(att,e,true)))continue;
const d=dureeDe(e.camp);
e.arret={reste:d,par:att};e.cible=null;
(touches[e.camp]||(touches[e.camp]={n:0,d})).n++;
}
let n=0;
for(const id in touches){const T=touches[id];n+=T.n;
notifier(id,'Black-out de zone lancé par '+qui+' : '+T.n+' bâtiment'+(T.n>1?'s':'')+' à l’arrêt '+secondesModele(T.d)+' s.','alerte');}
notifier(att,'Black-out de zone : '+n+' bâtiment'+(n>1?'s':'')+' à l’arrêt '+s+' s'+fin,'succes');
}else if(cle==='controle'){
cible.retournee={reste:duree,par:att};cible.cible=null;
notifier(vis,'Prise de contrôle par '+qui+' : notre défense ('+cible.def.nom+') tire sur nous pendant '+s+' s.','alerte');
notifier(att,'Prise de contrôle : '+cible.def.nom+' sous notre contrôle '+s+' s'+fin,'succes');
}else if(cle==='vol'){
camps[vis].vol={par:att,reste:duree,pris:0};
cible.protege=duree+PROTECTION_ATTAQUE;
notifier(vis,'Vol de ressources lancé par '+qui+' : '+Math.round(A.part*100)+' % du minerai déchargé lui revient pendant '+s+' s.','alerte');
notifier(att,'Vol de ressources : '+Math.round(A.part*100)+' % du minerai déchargé par '+nomAttaquant(vis)+' pendant '+s+' s'+fin,'succes');
}else if(cle==='brouillage'){
camps[vis].brouille={par:att,reste:duree};
for(let i=0;i<ents.length;i++){const e=ents[i];if(e.est==='batiment'&&!e.mort&&e.camp===vis&&(estRadar(e)||estLanceur(e)))e.protege=Math.max(e.protege||0,duree+PROTECTION_ATTAQUE);}
notifier(vis,'Brouillage lancé par '+qui+' : radars de veille et satellites aveugles '+s+' s.','alerte');
notifier(att,'Brouillage : radars et satellites du camp '+nomCamp(vis)+' aveugles '+s+' s'+fin,'succes');
}
return true;
}
function finEffetBatiment(b){
delete b.arret;delete b.retournee;
b.cible=null;
b.protege=PROTECTION_ATTAQUE;
}
function oublierEffetsModele(b){if(b.arret||b.retournee)finEffetBatiment(b);}
function rabattreProtections(camp,sansBonus){
const C=camps[camp];if(!C)return;
const base=Math.max(0,C.vol?C.vol.reste:0,C.brouille?C.brouille.reste:0);
for(let i=0;i<ents.length;i++){const e=ents[i];if(e.est!=='batiment'||e.mort||e.camp!==camp)continue;
const max=PROTECTION_ATTAQUE+Math.max(base,e.arret?e.arret.reste:0,e.retournee?e.retournee.reste:0);
if(e.protege>max)e.protege=max;
if(sansBonus&&e.protege!==undefined){const m=max-PROTECTION_ATTAQUE;if(e.protege>m)e.protege=m;if(!(e.protege>1e-9))delete e.protege;}}
}
function finVol(camp,texte,sansBonus){
const C=camps[camp],V=C&&C.vol;
if(!V)return;
delete C.vol;rabattreProtections(camp,sansBonus);
notifier(camp,V.pris>0?texte+' : '+V.pris+' de minerai pris à notre camp.':texte+' : rien ne nous a été pris.',V.pris>0?'alerte':undefined);
notifier(V.par,texte+' : '+V.pris+' de minerai pris.',V.pris>0?'succes':undefined);
}
function prelevementVol(camp,gain){
const C=camps[camp],V=C&&C.vol,A=ATTAQUES.vol;
if(!V||!(gain>0)||!camps[V.par])return 0;
const q=Math.min(Math.round(gain*A.part),A.plafond-V.pris);
if(q<=0)return 0;
V.pris+=q;camps[V.par].reserves+=q;
if(V.pris>=A.plafond)finVol(camp,'Vol de ressources terminé (plafond atteint)');
return q;
}
const MOTIF_RIEN_A_REDEMARRER='Aucun de vos bâtiments n’est à l’arrêt ni retourné.';
const MOTIF_PAS_A_REDEMARRER='Visez un de vos bâtiments à l’arrêt ou retournés.';
const MOTIF_AUCUN_VOL='Aucun vol de ressources en cours contre vous.';
const MOTIF_PIC_REDEMARRER='Baisse de tension : le bâtiment repart seul.';
const MOTIF_INCIDENT_REDEMARRER='Un bâtiment arrêté par un incident du modèle ne se redémarre pas : il repart seul à la fin de l’incident.';
function empechementDefenseModele(b,cle,cible){
const D=Object.prototype.hasOwnProperty.call(DEFENSES_MODELE,cle)?DEFENSES_MODELE[cle]:null;
if(!D)return 'Défense inconnue.';
if(!b||b.mort||!b.def||!b.def.calcul||b.def.calcul.genre!=='laboratoire')return 'Ce bâtiment n’est pas un laboratoire d’IA.';
if(!calculActif())return MOTIF_SANS_ATTAQUES;
if(b.enCours)return 'Le laboratoire est encore en construction.';
const C=camps[b.camp];
if(cle==='couper'&&!(C&&C.vol))return MOTIF_AUCUN_VOL;
if(cle==='redemarrer'&&cible===undefined&&!ents.some(e=>e.est==='batiment'&&!e.mort&&e.camp===b.camp&&((e.arret&&!e.arret.incident&&!arretDeFoyer(e)&&!arretDePic(e))||e.retournee)))return MOTIF_RIEN_A_REDEMARRER;
const r=rechargeModele(b.camp,cle);
if(r>0)return 'Recharge : encore '+secondesModele(r)+' s.';
if(!C||C.reserves<D.cout)return MOTIF_RESERVES;
if(cle==='redemarrer'&&cible&&cible.camp===b.camp&&cible.arret&&cible.arret.incident)return MOTIF_INCIDENT_REDEMARRER;
if(cle==='redemarrer'&&cible&&cible.camp===b.camp&&arretDeFoyer(cible))return MOTIF_FOYER_REDEMARRER;
if(cle==='redemarrer'&&cible&&cible.camp===b.camp&&arretDePic(cible))return MOTIF_PIC_REDEMARRER;
if(cle==='redemarrer'&&cible!==undefined&&(!cible||cible.mort||cible.est!=='batiment'||cible.camp!==b.camp||!(cible.arret||cible.retournee)))return MOTIF_PAS_A_REDEMARRER;
return null;
}
function lancerDefenseModele(b,cle,cible){
const motif=empechementDefenseModele(b,cle,cle==='redemarrer'?(cible||null):undefined);
if(motif){if(b&&b.camp)notifier(b.camp,motif,'alerte');return false;}
const D=DEFENSES_MODELE[cle],camp=b.camp,C=camps[camp];
C.reserves-=D.cout;
poserRechargeModele(camp,cle,D.recharge);
if(cle==='redemarrer'){
const retournee=!!cible.retournee,par=(cible.arret||cible.retournee).par;
const lien=!!cible.arret&&cible.arret.hostile==='lien',garde=cible.protege;
finEffetBatiment(cible);
if(lien){if(garde===undefined)delete cible.protege;else cible.protege=garde;}
notifier(camp,cible.def.nom+(retournee?' : défense reprise.':' : de nouveau en service.'),'succes');
if(!lien)notifier(par,'L’adversaire a '+(retournee?'repris sa défense':'redémarré son bâtiment')+' ('+cible.def.nom+').');
return true;
}
const V=C.vol,voleur=camps[V.par];
const rendu=voleur&&generationEnService(camp)>=generationEnService(V.par)?Math.max(0,Math.min(Math.floor(V.pris*D.rendu),Math.floor(voleur.reserves))):0;
if(rendu>0){voleur.reserves-=rendu;C.reserves+=rendu;}
delete C.vol;rabattreProtections(camp);
notifier(camp,'Vol coupé : '+V.pris+' de minerai pris'+(rendu>0?', '+rendu+' rendu'+(rendu>1?'s':'')+'.':', rien de rendu.'),'succes');
notifier(V.par,'Notre vol de ressources a été coupé'+(rendu>0?' : '+rendu+' de minerai rendu'+(rendu>1?'s':'')+'.':'.'),'alerte');
return true;
}
function majAttaques(dt){
const G={},hors=id=>{if(!(id in G))G[id]=generationEnService(id)===0;return G[id];};
const perdus={};
let coupeH=null;
const sansCourantH=()=>coupeH===null?(coupeH=effetsHostilesCoupes()):coupeH;
G.X=false;
for(let i=0;i<ents.length;i++){
const b=ents[i];
if(b.est!=='batiment'||b.mort)continue;
if(b.protege!==undefined&&!b.arret&&!b.retournee){b.protege-=dt;if(!(b.protege>1e-9))delete b.protege;}
const E=b.arret||b.retournee;
if(!E)continue;
E.reste-=dt;
if(b.arret&&b.arret.incident){if(!(E.reste>1e-9)){delete b.arret;b.cible=null;}continue;}
if(E.hostile){
if((E.reste>1e-9||E.hostile==='purge')&&!((E.hostile==='coupure'||b.retournee)&&sansCourantH()))continue;
if(b.retournee)notifier(b.camp,b.def.nom+' : de nouveau sous notre contrôle.','succes');
delete b.arret;delete b.retournee;b.cible=null;
continue;
}
const coupe=hors(E.par);
if(E.reste>1e-9&&!coupe)continue;
if(coupe)perdus[E.par]=true;
if(b.retournee)notifier(b.camp,b.def.nom+' : de nouveau sous notre contrôle.','succes');
finEffetBatiment(b);
if(coupe&&incidentEnCours(E.par))delete b.protege;
}
for(const id of campsEnJeu()){
const C=camps[id],R=C.rechargesModele;
if(R){
let n=0;
for(const k in R){R[k]-=dt;if(R[k]>1e-9)n++;else delete R[k];}
if(!n)delete C.rechargesModele;
}
if(C.vol){
C.vol.reste-=dt;
if(hors(C.vol.par)){perdus[C.vol.par]=true;finVol(id,'Vol de ressources interrompu',incidentEnCours(C.vol.par));}
else if(!(C.vol.reste>1e-9))finVol(id,'Vol de ressources terminé');
}
if(C.brouille){
C.brouille.reste-=dt;
const coupe=hors(C.brouille.par);
if(coupe)perdus[C.brouille.par]=true;
if(coupe||!(C.brouille.reste>1e-9)||(C.brouille.hostile===true&&sansCourantH())){
const sans=coupe&&incidentEnCours(C.brouille.par),parH=C.brouille.hostile===true;
delete C.brouille;rabattreProtections(id,sans);
notifier(id,'Brouillage terminé : '+(!parH?'radars et satellites':aVeille(id)?'minicarte et radars':'minicarte')+' de nouveau en service.','succes');
}
}
if(C.sabotage){
C.sabotage.reste-=dt;
if(!enVie(id))delete C.sabotage;
else if(!(C.sabotage.reste>1e-9)||sansCourantH()){delete C.sabotage;notifier(id,'Sabotage terminé : production à pleine vitesse.','succes');}
}
}
for(const id in perdus)notifier(id,'Plus aucun modèle en service : nos attaques en cours s’arrêtent.','alerte');
}
function ligneEtatAttaque(b){
if(b.arret&&b.arret.incident)return 'À l’arrêt (incident du modèle) : '+secondesModele(b.arret.reste)+' s';
if(arretDePic(b))return 'Baisse de tension : '+secondesModele(b.arret.reste)+' s';
if(b.arret&&b.arret.hostile==='lien')return 'À l’arrêt (système infecté) : '+secondesModele(b.arret.reste)+' s';
if(b.arret&&b.arret.hostile)return 'À l’arrêt (IA hostile) : '+secondesModele(b.arret.reste)+' s';
if(b.retournee&&b.retournee.hostile)return 'Sous contrôle de l’IA hostile : '+secondesModele(b.retournee.reste)+' s';
if(b.arret)return 'À l’arrêt (camp '+nomCamp(b.arret.par)+') : '+secondesModele(b.arret.reste)+' s';
if(b.retournee)return 'Sous contrôle du camp '+nomCamp(b.retournee.par)+' : '+secondesModele(b.retournee.reste)+' s';
return null;
}
function etiquetteModele(camp,cle){
const T=Object.prototype.hasOwnProperty.call(ATTAQUES,cle)?ATTAQUES[cle]:DEFENSES_MODELE[cle],r=rechargeModele(camp,cle);
return r>0?'recharge '+secondesModele(r)+' s':T.cout+' réserves';
}
function texteEffetsSubis(camp){
const C=camps[camp];
if(!C)return '';
let a=0,r=0;
for(let i=0;i<ents.length;i++){const b=ents[i];if(b.est!=='batiment'||b.mort||b.camp!==camp||arretDePic(b))continue;if(b.arret)a++;else if(b.retournee)r++;}
const P=[];
if(C.incident>0)P.push('incident du modèle ('+secondesModele(C.incident)+' s)');
if(modeleEchappe(camp))P.push('modèle évadé');
if(a)P.push(a+' bâtiment'+(a>1?'s':'')+' à l’arrêt');
if(r)P.push(r+' défense'+(r>1?'s':'')+' retournée'+(r>1?'s':''));
if(C.vol)P.push('vol en cours ('+secondesModele(C.vol.reste)+' s)');
if(infecteParLien(camp)){const I=connexions.infections[camp];P.push(I.antivirus===null?'systèmes infectés':'systèmes infectés, antivirus ('+secondesModele(I.antivirus-temps)+' s)');}
if(C.brouille)P.push((!C.brouille.hostile?'brouillage (':C.brouille.hostile==='lien'?'radars et satellites aveugles (':aVeille(camp)?'minicarte et radars brouillés (':'minicarte brouillée (')+secondesModele(C.brouille.reste)+' s)');
if(C.sabotage)P.push('production ralentie ('+secondesModele(C.sabotage.reste)+' s)');
return P.join(' · ');
}
const AIDE_ATTAQUES_COMMUNE=' Durée multipliée par 0,5 à 2 selon l’écart entre votre génération en service et celle de la cible (pare-feu). Jamais le QG, ni une galerie fermée, ni un chantier ; avec le brouillard, un bâtiment vu seulement ; le bâtiment touché est protégé '+PROTECTION_ATTAQUE+' s ensuite. Cliquez le bouton, puis la cible ; clic droit ou Échap : annuler.';
function aideAttaque(cle){
const A=ATTAQUES[cle];
const effet=cle==='blackout'?'Met un bâtiment ennemi à l’arrêt '+A.duree+' s : ni production, ni tir, ni électricité.'
:cle==='vol'?Math.round(A.part*100)+' % du minerai déchargé par le camp visé vous revient pendant '+A.duree+' s, '+A.plafond+' au plus. Visez n’importe lequel de ses bâtiments.'
:cle==='brouillage'?'Radars de veille et satellites du camp visé aveugles '+A.duree+' s. Visez un radar de veille ou un lanceur de satellites.'
:cle==='controle'?'Retourne une tourelle, un bunker ou une batterie mixte '+A.duree+' s : elle tire sur son propre camp.'
:'Met à l’arrêt '+A.duree+' s tous les bâtiments ennemis à '+Math.round(A.rayon/TUILE)+' cases au plus du bâtiment visé (de centre à centre).';
return effet+' Modèle de génération '+A.gen+' en service ; recharge '+A.recharge+' s ; dérive du modèle +'+A.derive+' (moins avec les garde-fous).'+AIDE_ATTAQUES_COMMUNE;
}
function aideDefense(cle){
const D=DEFENSES_MODELE[cle];
return(cle==='redemarrer'?'Remet en service un de vos bâtiments à l’arrêt, ou reprend une de vos défenses retournées : cliquez le bouton, puis le bâtiment.'
:'Arrête le vol de ressources que vous subissez ; la moitié du minerai déjà pris vous est rendue si votre génération en service est au moins celle du voleur.')
+' Recharge '+D.recharge+' s. Un laboratoire fini suffit, même à l’arrêt.';
}
function commencerViseeModele(id,cle,defense,fenetre){
const b=entiteParId(id);
const motif=!b?'Laboratoire introuvable.':defense?empechementDefenseModele(b,cle):empechementAttaque(b,cle);
if(motif){message(motif,'alerte');return;}
mode={type:'modele',id,cle,defense:!!defense};
if(fenetre)mode.fenetre=true;
message(defense?'Cliquez votre bâtiment à l’arrêt ou votre défense retournée. Clic droit ou Échap pour annuler.'
:ATTAQUES[cle].nom+' : cliquez le bâtiment ennemi visé. Clic droit ou Échap pour annuler.');
}
function viserModeleVers(sx,sy){
if(!mode||mode.type!=='modele')return;
const c=entiteSousEcran(sx,sy,true);
if(estFantome(c)){const L=entiteParId(mode.id);
message(mode.defense?empechementDefenseModele(L,mode.cle,c)||MOTIF_PAS_A_REDEMARRER:empechementAttaque(L,mode.cle,c)||MOTIF_CIBLE_HORS_VUE,'alerte');return;}
if(!c||c.est!=='batiment'){message(mode.defense?MOTIF_PAS_A_REDEMARRER:MOTIF_CIBLE_ENNEMIE,'alerte');return;}
const res=ordonner({type:mode.defense?'defenseModele':'attaqueModele',id:mode.id,cle:mode.cle,cibleId:c.id});
if(res.ok){if(!mode.defense)noterAttaqueIA(mode.cle,c);mode=null;}
}
function modeleViseeValide(){
const b=mode&&mode.type==='modele'?entiteParId(mode.id):null;
return!!(b&&!b.mort&&b.camp===campLocal()&&(mode.fenetre===true||selection.includes(b)));
}
const DERIVE={max:100,parMinute:[0,0,2,5],avertissements:[60,85],retour:50};
const GARDE_FOUS=[{cout:0,donnees:0,temps:0},{cout:200,donnees:50,temps:40},{cout:350,donnees:100,temps:40},{cout:500,donnees:150,temps:40}];
const REDUCTION_GARDE_FOU=0.25;
const INCIDENT={duree:40,batiments:2};
function niveauGardeFous(camp){const C=camps[camp],n=C&&C.gardeFous;return Number.isInteger(n)&&n>=0&&n<GARDE_FOUS.length?n:0;}
function facteurDerive(niveau){return Math.max(0,1-REDUCTION_GARDE_FOU*niveau);}
function hausseDerive(base,niveau){return base*facteurDerive(niveau);}
function deriveParSeconde(generation){return(DERIVE.parMinute[generation]||0)/60;}
function deriveDe(camp){const C=camps[camp],d=C&&C.derive;return typeof d==='number'&&isFinite(d)?d:0;}
function seuilsFranchis(avant,apres){return DERIVE.avertissements.filter(s=>avant<s&&s<=apres);}
function incidentEnCours(camp){const C=camps[camp];return!!(C&&C.incident>0);}
function texteAvertissementDerive(s){
return s>=DERIVE.avertissements[DERIVE.avertissements.length-1]
?'Dérive du modèle à '+s+' : incident à '+DERIVE.max+' (laboratoire et '+INCIDENT.batiments+' bâtiments à l’arrêt '+INCIDENT.duree+' s). Posez un garde-fou ou attaquez moins.'
:'Dérive du modèle à '+s+' : posez un garde-fou au laboratoire d’IA.';
}
function ajouterDerive(camp,base){
const C=camps[camp];
if(!calculActif()||!C||typeof C.donnees!=='number'||incidentEnCours(camp)||!(base>0))return 0;
const q=hausseDerive(base,niveauGardeFous(camp));
if(!(q>0))return 0;
const avant=deriveDe(camp),apres=Math.min(DERIVE.max,avant+q);
C.derive=apres;
const S=seuilsFranchis(avant,apres);
for(const s of S)notifier(camp,texteAvertissementDerive(s),'alerte');
if(connexions!==null&&S.includes(DERIVE.avertissements[DERIVE.avertissements.length-1]))avertirLies(camp);
return apres-avant;
}
function candidatsIncident(camp){
const L=[];
for(let i=0;i<ents.length;i++){
const b=ents[i];
if(b.est!=='batiment'||b.mort||b.enCours||b.ruine||b.camp!==camp||b.type==='qg')continue;
if(b.def.calcul&&b.def.calcul.genre==='laboratoire')continue;
if(b.arret||b.retournee)continue;
L.push(b);
}
return L;
}
function choisirIncident(liste,tirages,n){
const L=liste.slice(),pris=[];
for(let k=0;k<n&&L.length;k++){const t=Number(tirages[k])||0;pris.push(L.splice(Math.min(L.length-1,Math.max(0,Math.floor(t*L.length))),1)[0]);}
return pris;
}
function arretIncident(b,camp){b.arret={reste:INCIDENT.duree,par:camp,incident:true};b.cible=null;}
function declencherIncident(camp,tirages){
const C=camps[camp];
C.incident=INCIDENT.duree;C.derive=DERIVE.max;
const lab=laboratoireDe(camp);
if(lab&&!lab.arret)arretIncident(lab,camp);
const n=INCIDENT.batiments,T=tirages||Array.from({length:n},()=>Math.random());
const pris=choisirIncident(candidatsIncident(camp),T,n);
for(const b of pris)arretIncident(b,camp);
const t=textesIncident(nomAttaquant(camp),!!lab,pris.map(b=>b.def.nom));
notifier(camp,t.soi,'alerte');
for(const id of campsEnJeu())if(id!==camp)notifier(id,t.autres);
return pris;
}
function textesIncident(nomCamp,labo,noms){
const d=INCIDENT.duree,n=noms.length;
const liste=(labo?'laboratoire d’IA'+(n?' et ':''):'')+noms.join(', ');
const soi='Incident du modèle (dérive '+DERIVE.max+') : '+(liste?liste+' à l’arrêt '+d+' s, attaques coupées.':'attaques coupées '+d+' s.')+' Dérive ramenée à '+DERIVE.retour+' ensuite.';
const quoi=[labo?'son laboratoire':'',n?n+' bâtiment'+(n>1?'s':''):''].filter(Boolean).join(' et ');
const autres='Incident chez '+nomCamp+' : son modèle d’IA a dérivé, '+(quoi?quoi+' à l’arrêt '+d+' s.':'ses attaques sont coupées '+d+' s.');
return{soi,autres};
}
function majDerive(camp,B,dt){
const C=camps[camp];
if(C.incident!==undefined){
C.incident-=dt;
if(C.incident>1e-9)return;
delete C.incident;C.derive=DERIVE.retour;
notifier(camp,'Incident du modèle terminé : dérive ramenée à '+DERIVE.retour+'.','succes');
return;
}
ajouterDerive(camp,deriveParSeconde(B.generation)*dt);
const evasion=iaHostileActive()&&iaHostile===null&&B.generation===3&&deriveDe(camp)>=DERIVE.max;
const incident=deriveDe(camp)>=DERIVE.max;
if(deriveDe(camp)>=DERIVE.max)declencherIncident(camp);
if(evasion)declencherEvasion(camp);
if(connexions!==null&&incident){if(evasion&&modeleEchappe(camp))programmerContagion(camp);else contaminerParDerive(camp);}
}
const MOTIF_SANS_GARDE_FOUS='Les garde-fous ne se posent qu’avec le réglage « Bâtiments d’IA ».';
const MOTIF_LABO_OCCUPE_RECHERCHE='Le laboratoire est occupé : une recherche est en cours.';
const MOTIF_LABO_OCCUPE_GARDE_FOU='Le laboratoire est occupé : un garde-fou est en cours.';
const MOTIF_GARDE_FOUS_POSES='Les trois garde-fous sont posés.';
function empechementGardeFou(b){
if(!b||b.mort||!b.def||!b.def.calcul||b.def.calcul.genre!=='laboratoire')return 'Ce bâtiment n’est pas un laboratoire d’IA.';
if(!calculActif())return MOTIF_SANS_GARDE_FOUS;
if(b.enCours)return 'Le laboratoire est encore en construction.';
if(b.gardeFou)return MOTIF_LABO_OCCUPE_GARDE_FOU;
if(b.recherche)return MOTIF_LABO_OCCUPE_RECHERCHE;
const C=camps[b.camp],n=niveauGardeFous(b.camp)+1;
if(n>=GARDE_FOUS.length)return MOTIF_GARDE_FOUS_POSES;
if(!C||C.reserves<GARDE_FOUS[n].cout)return MOTIF_RESERVES;
if(!(C.donnees>=GARDE_FOUS[n].donnees))return MOTIF_DONNEES;
return null;
}
function commanderGardeFou(b){
const motif=empechementGardeFou(b);
if(motif){if(b&&b.camp)notifier(b.camp,motif,motif===MOTIF_RESERVES||motif===MOTIF_DONNEES?'alerte':undefined);return false;}
const C=camps[b.camp],n=niveauGardeFous(b.camp)+1,G=GARDE_FOUS[n];
C.reserves-=G.cout;C.donnees-=G.donnees;
b.gardeFou={niveau:n,reste:G.temps};
return true;
}
function avancerGardeFou(camp,B,dt){
const b=laboratoireDe(camp);
if(!b||!b.gardeFou||!B.servis.has(b.id))return;
b.gardeFou.reste-=dt;
if(b.gardeFou.reste>1e-9)return;
const n=b.gardeFou.niveau;
delete b.gardeFou;
if(n>niveauGardeFous(camp))camps[camp].gardeFous=n;
notifier(camp,'Garde-fou '+n+' posé : hausses de la dérive réduites de '+Math.round((1-facteurDerive(n))*100)+' %.','succes');
}
function laboArretIncident(camp){const l=laboratoireDe(camp);return!!(l&&l.arret&&l.arret.incident);}
function texteDeriveBarre(camp){return incidentEnCours(camp)?'incident':String(Math.floor(deriveDe(camp)+1e-9));}
function texteAideDerive(camp,B){
const n=niveauGardeFous(camp),v=deriveParSeconde(B.generation)*60*facteurDerive(n),f=x=>String(Math.round(x*100)/100).replace('.',',');
if(incidentEnCours(camp)){
let lab=false,k=0;
for(let i=0;i<ents.length;i++){const e=ents[i];if(e.est!=='batiment'||e.mort||e.camp!==camp||!e.arret||!e.arret.incident)continue;
if(e.def.calcul&&e.def.calcul.genre==='laboratoire')lab=true;else k++;}
const quoi=[lab?'laboratoire':'',k?k+' bâtiment'+(k>1?'s':''):''].filter(Boolean).join(' et ');
return 'Incident du modèle : '+(quoi?quoi+' à l’arrêt':'en cours')+' encore '+secondesModele(camps[camp].incident)+' s, attaques coupées ; la dérive repartira de '+DERIVE.retour+'.';
}
return 'Dérive du modèle : '+f(deriveDe(camp))+' sur '+DERIVE.max+' · '+(v>0?'+'+f(v)+' par minute ('+nomGeneration(B.generation)+' en service)':'stable (aucun modèle G2 ou G3 en service)')
+' · garde-fous : '+n+' sur '+(GARDE_FOUS.length-1)+(n?' (hausses −'+Math.round((1-facteurDerive(n))*100)+' %)':'')
+'. Chaque attaque la fait monter aussi. Avertissements à '+DERIVE.avertissements.join(' et ')+' ; à '+DERIVE.max+', incident de '+INCIDENT.duree+' s.';
}
function aideGardeFou(n){
const G=GARDE_FOUS[n];
return 'Garde-fou '+n+' : '+G.temps+' s au laboratoire en service (pas de recherche pendant ce temps) ; payé à la commande, sans remboursement. Chaque garde-fou retire '
+Math.round(REDUCTION_GARDE_FOU*100)+' % des hausses de la dérive (modèle en service et attaques). Laboratoire détruit : le garde-fou en cours est perdu, les niveaux posés restent.';
}
const IA_HOSTILE={
panne:{periode:45,ecart:0.25,duree:5,donnees:10},
purge:{duree:60,repos:10},
attaque:{periode:180,premiere:45,guerre:120,paliers:[{age:300,periode:120},{age:600,periode:60}],decalage:25,avantVague:10},
attaques:{coupure:{nom:'Coupure de courant',duree:15,part:0.3},brouillage:{nom:'Brouillage',duree:30},controle:{nom:'Retournement',duree:20,max:3},
sabotage:{nom:'Sabotage de la production',duree:30,vitesse:0.5},copie:{nom:'Vol de recherche',duree:0}},
copiables:['traqueur','lynx','bastion','frelon','busard','guetteur','ours','grele','taon','vautour'],
gardeFou:{duree:1/6,blocage:6},
base:{
couleur:'#ff4fd8',
attente:{min:240,ecart:60},
depart:['centreIA','centrale','usineAndroides','tourelle','batterie','tourelle'],
croissance:['tourelle','batterie','centrale','usineAndroides'],
periode:45,max:25,
vue:0.25,
dormance:120,
pillage:{debit:4,garde:1/4,voisin:500},
pic:{min:60,ecart:60,duree:3},
scan:0.4,
besoins:{centreIA:3,usineAndroides:2},
rayon:15,
marche:24,
tourelles:[5,0.4],
gisement:100,
route:50,pont:130,annexe:60,
avenue:60,
libres:215,
essais:12,
nouvelEssai:30,
paliers:[
{distance:1600,proche:500,marge:160,places:25,champs:5},
{distance:1200,proche:500,marge:120,places:25,champs:3},
{distance:1000,proche:500,marge:80,places:25,champs:2},
{distance:850,proche:600,marge:40,places:25,champs:1},
{distance:850,proche:800,marge:0,places:16,champs:1},
{distance:700,proche:800,marge:0,places:10,champs:1},
],
},
androides:{facteur:1,renfort:1.2,max:50,scan:0.4,chemin:1.75,eteints:20},
treve:{preavis:30,repos:5},
geants:{vague:5,max:3},
vague:{copies:1,premiere:30,periode:90,base:6,par:1.38,minimum:2,depart:0.5,manque:0.25,camps:3,groupes:3,seul:60,isole:300},
garde:{types:['androMitrailleur','androBazooka','androMissiles','androMitrailleur'],ages:[0,0,90,180],periode:60,ronde:[450,400,500,300],retour:600,joueur:700,
treve:{normal:2,normalMax:8,types:['androBazooka','androMissiles','androMitrailleur','androBazooka','androMitrailleur'],max:26,periode:12,geants:[250,300,200,350],pres:400}},
reconstruction:{ordre:['centrale','usineAndroides','tourelle','batterie'],chantier:20},
assaut:{ecart:240,marge:1.3,plancher:2250,pres:1200,part:0.25,menace:550,vagues:3},
};
function definirAndroide(type,nom,source,desc,plus){
const D=Object.assign({},UNITES[source],{nom,desc},plus),k=IA_HOSTILE.androides.facteur;
D.pv=Math.round(D.pv*k);D.degats=Math.round(D.degats*k*100)/100;
Object.defineProperty(UNITES,type,{enumerable:false,configurable:true,value:D});
}
const GEANTS_IA=['geantColosse','geantEchassier','geantTarentule'];
const ANDROIDES=['androMitrailleur','androBazooka','androMissiles','droneIA'].concat(GEANTS_IA);
function definirAndroides(){
definirAndroide('androMitrailleur','Androïde mitrailleur','operateur','Robot de l’IA hostile, deux mitrailleuses aux bras. Fort contre l’infanterie et les drones ; faible contre les chars.');
definirAndroide('androBazooka','Androïde bazooka','javelot','Robot trapu de l’IA hostile. Fort contre les blindés légers ; abîme les chars et les bâtiments. Faible contre l’infanterie.');
definirAndroide('androMissiles','Androïde lance-missiles','rempart','Robot antiaérien de l’IA hostile. Abat drones, hélicoptères et avions ; ne tire jamais au sol.',
{pv:160,vitesse:62,rayon:7,forme:'infanterie',blindage:'infanterie',role:'missiles'});
definirAndroide('droneIA','Drone','faucheur','Drone de l’IA hostile. Harcèle les collecteurs et les unités isolées. Fragile face à la DCA et aux mitraillettes.');
definirAndroide('geantColosse','Colosse','ours','Robot géant de l’IA hostile. Son canon lourd perce chars et bâtiments. Lent, il ne tire pas en l’air : hélicoptères à missiles, avions et bazookas en nombre.',
{geant:true,pv:1700,vitesse:46,rayon:24,degats:95,cadence:2.2,portee:240,cout:1000});
definirAndroide('geantEchassier','Échassier','ours','Robot géant de l’IA hostile, haut sur deux pattes. Ses missiles frappent de loin chars et bâtiments. Le moins blindé des trois ; il ne tire pas en l’air et craint l’infanterie.',
{geant:true,pv:1200,vitesse:60,rayon:22,arme:'missileSol',missile:true,role:'missiles',degats:85,cadence:2.4,portee:310,cout:900});
definirAndroide('geantTarentule','Tarentule','ours','Robot géant de l’IA hostile, forteresse à quatre pattes. Le plus résistant et le plus lent ; tourelle à deux canons rapides. Ne tire pas en l’air : attaquez-la du ciel.',
{geant:true,pv:2300,vitesse:36,rayon:28,degats:55,cadence:1.1,portee:220,cout:1150});
}
definirAndroides();
const CLES_HOSTILES=Object.keys(IA_HOSTILE.attaques);
const MOTIF_MODELE_ECHAPPE='Votre modèle s’est échappé : purgez d’abord vos centres infectés.';
const MOTIF_FOYER_REDEMARRER='Un centre infecté ne se redémarre pas : purgez-le.';
const MOTIF_RIEN_A_PURGER='Ce bâtiment n’est pas infecté.';
const MOTIF_PURGE_EN_COURS='La purge est déjà en cours.';
const MOTIF_PURGE_ARRET='Ce bâtiment est à l’arrêt : purgez-le quand il repartira.';
function hostileEnPhase(){return!!iaHostile&&iaHostile.phase==='active';}
function foyerDe(b){return hostileEnPhase()&&b&&b.est==='batiment'&&!b.mort&&!b.souvenir&&Object.prototype.hasOwnProperty.call(iaHostile.foyers,b.id)?iaHostile.foyers[b.id]:null;}
function foyersDuCamp(camp){return hostileEnPhase()?ents.filter(b=>b.camp===camp&&foyerDe(b)):[];}
function modeleEchappe(camp){return hostileEnPhase()&&iaHostile.fautif===camp&&foyersDuCamp(camp).length>0;}
function arretDeFoyer(b){return!!(b&&b.arret&&(b.arret.hostile==='panne'||b.arret.hostile==='purge'));}
function tirageHostile(){const s=tirageGraine(iaHostile);return s;}
function tirageGraine(objet){
const s=objet.graine=(objet.graine+0x6D2B79F5)>>>0;
let t=Math.imul(s^(s>>>15),s|1);
t^=t+Math.imul(t^(t>>>7),t|61);
return((t^(t>>>14))>>>0)/4294967296;
}
function graineHostile(camp){
let h=2166136261>>>0;
const aj=n=>{h=Math.imul(h^(Math.round(n)>>>0),16777619)>>>0;};
aj(temps*1000);aj(CAMPS_JOUEURS.indexOf(camp));aj(prochainId);aj(ents.length);
for(let i=ents.length-1;i>=0&&i>=ents.length-8;i--){aj(ents[i].x*10);aj(ents[i].y*10);}
return h;
}
function delaiPanneHostile(){const P=IA_HOSTILE.panne;return P.periode*(1-P.ecart+2*P.ecart*tirageHostile());}
function infecter(b){iaHostile.foyers[b.id]={panne:delaiPanneHostile(),purge:null};}
function centresSains(){return ents.filter(b=>b.est==='batiment'&&!b.mort&&!b.enCours&&b.def.calcul&&b.def.calcul.genre==='centre'&&CAMPS_JOUEURS.includes(b.camp)&&!iaHostile.foyers[b.id]&&!iaHostile.propres[b.id]);}
function sonHostile(camp){
if(roleMonde==='hote'&&(camp==='tous'||campsDistants().includes(camp)))hoteReseau.nouveautes.push(['son',{camp,cle:'alerte'}]);
if(!mondeMuet&&(camp==='tous'||camp===campLocal()))appelMusique('alerte');
}
function declencherEvasion(camp){
if(iaHostile)return false;
iaHostile={phase:'active',fautif:camp,t:temps,fin:null,graine:graineHostile(camp),foyers:{},propres:{},prochaine:IA_HOSTILE.attaque.premiere,derniere:null,blocages:{},base:null,treve:{membres:{},preavis:{}}};
iaHostile.base=nouvelleBaseHostile();
for(const b of centresSains())infecter(b);
const lab=laboratoireDe(camp),n=foyersHostiles();
if(!n&&lab)infecter(lab);
notifier('tous',v=>{
const k=foyersDuCamp(v).length,d=IA_HOSTILE.purge.duree;
const qui=v===camp?'IA hostile : notre modèle s’est échappé':'IA hostile : le modèle du camp '+nomCamp(camp)+' s’est échappé';
const quoi=n?' et infecte tous les centres de données.':v===camp?' et infecte notre laboratoire.':' et infecte son laboratoire.';
return{texte:qui+quoi+(k?' Sélectionnez '+(k>1?'les nôtres':'le nôtre')+' et purgez ('+d+' s'+(k>1?' chacun':'')+').'
:v===camp?' Nous n’avons aucun centre : notre modèle est perdu, il repart de zéro.':''),genre:'alerte'};
});
sonHostile('tous');
if(!foyersDuCamp(camp).length)perdreModele(camp);
verifierEradication();
return true;
}
function foyersHostiles(){return iaHostile?Object.keys(iaHostile.foyers).length:0;}
function perdreModele(camp){
const C=camps[camp];if(!C)return;
C.generation=0;
for(const b of ents)if(b.est==='batiment'&&b.camp===camp&&b.recherche)b.recherche=null;
}
function empechementPurge(b){
const F=foyerDe(b);
if(!F)return MOTIF_RIEN_A_PURGER;
if(F.purge!==null)return MOTIF_PURGE_EN_COURS;
if(b.arret&&!arretDeFoyer(b))return MOTIF_PURGE_ARRET;
return null;
}
function lancerPurge(b){
if(empechementPurge(b))return false;
foyerDe(b).purge=IA_HOSTILE.purge.duree;
b.arret={reste:IA_HOSTILE.purge.duree,par:'X',hostile:'purge'};b.cible=null;
notifier(b.camp,'Purge lancée : '+b.def.nom+' à l’arrêt '+IA_HOSTILE.purge.duree+' s. Un seul dégât l’annule.');
return true;
}
function annulerPurge(b){
const F=foyerDe(b);
if(!F||F.purge===null)return false;
F.purge=null;delete b.arret;
notifier(b.camp,'Purge annulée : '+b.def.nom+' a été touché. Relancez-la.','alerte');
if(connexions!==null)purgeManquee(b.camp);
return true;
}
function finirPurge(b){
delete iaHostile.foyers[b.id];iaHostile.propres[b.id]=true;delete b.arret;
perdreModele(b.camp);
notifier(b.camp,'Purge terminée : '+b.def.nom+' sain. Le modèle repart de zéro.','succes');
verifierEradication();
}
function detruireFoyer(b){
if(!foyerDe(b))return false;
delete iaHostile.foyers[b.id];
if(enVie(b.camp)){perdreModele(b.camp);notifier(b.camp,'Foyer détruit : '+b.def.nom+' infecté perdu. Le modèle repart de zéro.','alerte');}
verifierEradication();
return true;
}
function verifierEradication(){
if(!hostileEnPhase()||foyersHostiles())return false;
iaHostile.phase='eradiquee';iaHostile.fin=temps;
notifier('tous',guerreHostile()&&(iaHostile.base.numero>0||baseTrouvee())?'Infection éradiquée : plus aucun centre de données infecté. Reste la base de l’IA hostile.':'IA éradiquée : plus aucun centre de données infecté.','succes');
return true;
}
function majIAHostile(dt){
if(hostileEnPhase())majInfection(dt);
majBaseHostile(dt);
majTreve();
}
function dansTreve(camp){return iaHostile!==null&&iaHostile.treve.membres[camp]===true;}
function membresTreve(){return iaHostile===null?[]:campsEnJeu().filter(dansTreve);}
function treveEnVigueur(camp){return dansTreve(camp)&&membresTreve().some(k=>equipeDe(k)!==equipeDe(camp));}
function resteTreve(camp){
if(!dansTreve(camp))return null;
const p=iaHostile.treve.preavis[camp],f=baseFinie()?iaHostile.base.fin+IA_HOSTILE.treve.preavis:undefined;
return p===undefined&&f===undefined?null:Math.max(0,Math.min(p===undefined?Infinity:p,f===undefined?Infinity:f)-temps);
}
function empechementTreve(camp,oui){
if(iaHostile===null||baseFinie())return 'Pas de trêve à décider.';
if(alliance)return 'La trêve contre les envahisseurs vaut déjà pour tous.';
const dedans=dansTreve(camp),rompt=iaHostile.treve.preavis[camp]!==undefined;
if(!oui)return!dedans?'Nous ne sommes pas dans la trêve.':rompt?'La rupture est déjà annoncée.':temps-repriseTreve(camp)<IA_HOSTILE.treve.repos-1e-6?'Rupture annulée à l’instant : patientez quelques secondes.':null;
if(dedans)return rompt?null:'Nous sommes déjà dans la trêve.';
return equipesVivantes().length<2?'Plus aucun adversaire avec qui s’allier.':null;
}
const reprisesTreve=new WeakMap();
function repriseTreve(camp){const R=reprisesTreve.get(iaHostile.treve);return R&&R[camp]!==undefined?R[camp]:-Infinity;}
function deciderTreve(camp,oui){
const T=iaHostile.treve;
if(oui&&dansTreve(camp)){
delete T.preavis[camp];reprisesTreve.set(T,Object.assign(reprisesTreve.get(T)||{},{[camp]:temps}));
notifier(membresTreve(),v=>({texte:v===camp?'Trêve : nous y restons.':'Trêve : le camp '+nomCamp(camp)+' y reste finalement.',genre:'succes'}));
}else if(oui)entrerEnTreve([camp]);
else{
T.preavis[camp]=temps+IA_HOSTILE.treve.preavis;
notifier(membresTreve(),v=>({texte:v===camp?'Trêve rompue : les combats reprennent dans '+IA_HOSTILE.treve.preavis+' s.':'Le camp '+nomCamp(camp)+' rompt la trêve : '+(equipeDe(v)===equipeDe(camp)?'elle finit pour lui dans ':'nous serons de nouveau ennemis dans ')+IA_HOSTILE.treve.preavis+' s.',genre:'alerte'}));
}
}
function entrerEnTreve(L){
const T=iaHostile.treve,avant=membresTreve(),unis=unisContreIA();
for(const k of L){T.membres[k]=true;delete T.preavis[k];}
const noms=L.map(k=>'le camp '+nomCamp(k)).join(', '),seul=!membresTreve().some(k=>equipeDe(k)!==equipeDe(L[0]));
notifier('tous',v=>seul?(L.includes(v)?{texte:'Trêve proposée : elle vaudra avec chaque camp qui l’accepte.',genre:'info'}:{texte:'Trêve contre l’IA hostile proposée par '+noms+'.',genre:'info'})
:L.includes(v)||avant.includes(v)?{texte:'Trêve contre l’IA hostile : '+(L.includes(v)?'nous ne combattons plus les camps qui l’ont acceptée.':noms+(L.length>1?' acceptent.':' accepte.')),genre:'succes'}
:{texte:'Trêve contre l’IA hostile sans nous : '+noms+'.',genre:'alerte'});
if(!unis&&unisContreIA()){
notifier('tous','L’IA hostile a repéré la trêve : elle se renforce.','alerte');
const B=iaHostile.base;if(B&&B.garde!==null)B.garde=Math.min(B.garde,temps+IA_HOSTILE.garde.treve.periode);
}
cesserLeFeu(k=>camps[k].ia&&dansTreve(k),true);
}
function cesserLeFeu(rappel,retour){
const visee=u=>u.campVague||(u.ultra&&etatIA(u.camp).ultra?etatIA(u.camp).ultra.campCible:etatIA(u.camp).campCible);
for(const u of ents){
if(u.mort)continue;
if(u.cible&&!hostile(u.camp,u.cible.camp))u.cible=null;
const o=u.ordre;
if(o&&o.type==='attaquer'&&o.cible&&!hostile(u.camp,o.cible.camp))u.ordre=null;
if(!camps[u.camp]||!rappel(u.camp)||(retour&&u.est==='unite'&&cibleValable(u.camp,visee(u))))continue;
if(u.est==='unite'&&o&&o.type==='attaqueDeplacement'){u.ordre=null;u.chemin=null;}
if(retour&&u.enVague)u.enVague=false;
}
projectiles=projectiles.filter(p=>!(p.cible&&allies(p.camp,p.cible.camp)));
if(calculActif())arreterAttaquesModeleTreve();
}
function majTreve(){
const T=iaHostile.treve;if(!Object.keys(T.membres).length)return;
const sortir=k=>{delete T.membres[k];delete T.preavis[k];},tous=membresTreve();
for(const k of tous)if(!enVie(k))sortir(k);
if(alliance||(baseFinie()&&temps>=iaHostile.base.fin+IA_HOSTILE.treve.preavis-1e-6)){
const V=membresTreve();T.membres={};T.preavis={};
if(!alliance&&V.some(k=>equipeDe(k)!==equipeDe(V[0])))notifier(V,'L’IA hostile est vaincue : la trêve est finie, les combats reprennent.','alerte');
return;
}
for(const k of membresTreve())if(T.preavis[k]!==undefined&&temps>=T.preavis[k]-1e-6){
const V=membresTreve();sortir(k);
notifier(V,v=>({texte:v===k?'Nous avons quitté la trêve.':'Le camp '+nomCamp(k)+' a quitté la trêve'+(equipeDe(v)===equipeDe(k)?'.':' : il est de nouveau notre ennemi.'),genre:'alerte'}));
}
const L=membresTreve();
if(!L.some(k=>!camps[k].ia)){T.membres={};T.preavis={};return;}
if(!baseFinie()&&L.some(k=>!camps[k].ia&&T.preavis[k]===undefined)){
const N=campsEnJeu().filter(k=>enVie(k)&&camps[k].ia&&!dansTreve(k));
if(N.length)entrerEnTreve(N);
}
partagerBaseTreve();
}
function savoirPartage(camp){return dansTreve(camp)&&!!iaHostile.base&&!baseFinie()&&membresTreve().some(k=>cleVue(k)!==cleVue(camp));}
function partagerBaseTreve(){
const M=membresTreve();if(M.length<2||!iaHostile.base||iaHostile.base.t===null)return;
const cles=[...new Set(M.map(cleVue))],K=batimentsHostiles().filter(b=>cles.some(q=>connueDeEquipe(q,b)));
if(!K.length||cles.length<2)return;
for(const q of cles){
const N=K.filter(b=>!connueDeEquipe(q,b));
if(!N.length)continue;
trouverBase(q,N,cles);
if(brouillardActif()&&campsSuivis().map(cleVue).includes(q))retenirConnus(q);
}
}
function majInfection(dt){
const H=iaHostile;
for(const b of centresSains()){infecter(b);notifier(b.camp,'IA hostile : '+b.def.nom+' infecté dès sa mise en service.','alerte');}
for(let i=0;i<ents.length;i++){
const b=ents[i],F=foyerDe(b);
if(!F)continue;
if(F.purge!==null){
F.purge-=dt;
if(F.purge>1e-9)b.arret={reste:F.purge,par:'X',hostile:'purge'};else finirPurge(b);
continue;
}
F.panne-=dt;
if(F.panne>1e-9)continue;
F.panne=delaiPanneHostile();
if(b.arret)continue;
b.arret={reste:IA_HOSTILE.panne.duree,par:'X',hostile:'panne'};
const C=camps[b.camp];C.donnees=Math.max(0,(C.donnees||0)-IA_HOSTILE.panne.donnees);
}
if(H.phase!=='active'||guerreHostile())return;
H.prochaine-=dt;
if(H.prochaine>1e-9)return;
H.prochaine+=periodeCyber();
cyberattaque();
}
function ciblesHostiles(camp){return ents.filter(b=>b.est==='batiment'&&b.camp===camp&&!estAnnexe(b)&&!foyerDe(b)&&!empechementCibleAttaque('X',b,true));}
function aVeille(camp){return ents.some(b=>b.est==='batiment'&&!b.mort&&!b.enCours&&b.camp===camp&&(estRadar(b)||estLanceur(b)));}
function brouillable(camp){return!campBrouille(camp)&&(!camps[camp].ia||aVeille(camp));}
function defenseUtile(b){
const v=Object.assign({},b,{camp:'X'});
return ents.some(e=>e!==b&&e.camp===b.camp&&!e.mort&&!estExtracteur(e)&&distBord(b,e)<=b.def.portee&&peutCibler(v,e));
}
function defensesRetournables(camp){return ciblesHostiles(camp).filter(b=>ATTAQUES.controle.types.includes(b.type)&&defenseUtile(b));}
function filesActives(camp){return ents.filter(b=>b.est==='batiment'&&b.camp===camp&&!b.mort&&!b.enCours&&!b.arret&&!b.bloque&&b.file&&b.file.length>0);}
function unitesCopiables(camp){
const B=iaHostile.base||{copies:[]},P=FACTIONS[camps[camp].faction].production,L=[];
for(const bat in P)if(ents.some(b=>b.est==='batiment'&&b.camp===camp&&b.type===bat&&!b.mort&&!b.enCours))
for(const t of P[bat])if(IA_HOSTILE.copiables.includes(t)&&!B.copies.includes(t)&&!L.includes(t))L.push(t);
return L;
}
function attaquesHostilesPossibles(camp){
const purge=!guerreHostile();
return CLES_HOSTILES.filter(k=>k==='coupure'?ciblesHostiles(camp).length>0:k==='controle'?defensesRetournables(camp).length>0
:k==='sabotage'?!camps[camp].sabotage&&filesActives(camp).length>0:k==='copie'?!purge&&unitesCopiables(camp).length>0:purge&&brouillable(camp));
}
function periodeCyber(){
const A=IA_HOSTILE.attaque;
let p=guerreHostile()?A.guerre:A.periode;
for(const q of A.paliers)if(temps-iaHostile.t>=q.age-1e-6)p=Math.min(p,q.periode);
return p;
}
function cyberattaque(){
const ids=campsEnJeu().filter(enVie),H=iaHostile;
if(!ids.length)return false;
const vises=campsABrouiller(),avant=H.derniere;
const P=ids.map(camp=>vises.includes(camp)?['brouillage']:attaquesHostilesPossibles(camp).filter(k=>k!==avant));
const G=vises.length?['brouillage']:CLES_HOSTILES.filter(k=>P.some(L=>L.includes(k)));
if(!G.length){H.derniere=null;return false;}
const cle=H.derniere=G[Math.floor(tirageHostile()*G.length)];
let n=0;
ids.forEach((camp,i)=>{
const L=P[i].filter(q=>q!=='copie'||unitesCopiables(camp).length>0);
const k=!L.length?null:L.includes(cle)?cle:L[Math.floor(tirageHostile()*L.length)];
if(k!==null&&lancerCyberattaque(k,camp))n++;
});
return n>0;
}
function cyberHostile(){
const B=iaHostile.base;
if(B.etape!=='guerre'||temps<B.cyber)return false;
B.cyber+=periodeCyber();
if(!courantHostile())return false;
if(B.numero===0&&!baseTrouvee())return false;
return cyberattaque();
}
function vagueProbable(){return usinesHostiles().length>0&&unitesPretes()>=IA_HOSTILE.vague.minimum;}
function campsABrouiller(){
const B=iaHostile.base;
if(!guerreHostile()||iaHostile.derniere==='brouillage'||B.vague-temps>IA_HOSTILE.attaque.avantVague||!vagueProbable())return[];
if(B.cibles===null){const C=ciblesVague();if(!C.length)return[];B.cibles=C;}
return B.cibles.filter(id=>enVie(id)&&brouillable(id));
}
function effetsHostilesCoupes(){return iaHostile!==null&&!!iaHostile.base&&(iaHostile.base.etape==='guerre'||iaHostile.base.etape==='finie')&&!courantHostile();}
function vitesseProduction(b){const C=camps[b.camp],v=C&&C.sabotage?IA_HOSTILE.attaques.sabotage.vitesse:1;return usineRalentie(b)?Math.min(v,CONNEXION.vitesseUsine):v;}
function minicarteBrouillee(){const C=camps[campLocal()];return!!C&&!C.elimine&&!partieFinie&&!!C.brouille&&C.brouille.hostile===true;}
function partDureeHostile(niveau){return 1-IA_HOSTILE.gardeFou.duree*niveau;}
function bloquerHostile(camp){
const B=iaHostile.blocages,n=(B[camp]||0)+niveauGardeFous(camp),bloque=n>=IA_HOSTILE.gardeFou.blocage;
if(n)B[camp]=bloque?n-IA_HOSTILE.gardeFou.blocage:n;
return bloque;
}
function lancerCyberattaque(cle,camp){
const A=IA_HOSTILE.attaques[cle],duree=A.duree*partDureeHostile(niveauGardeFous(camp)),s=secondesModele(duree);
if(bloquerHostile(camp)){notifier(camp,'IA hostile, '+A.nom.toLowerCase()+' : attaque bloquée par nos garde-fous.','succes');return true;}
const L=ciblesHostiles(camp),tete='IA hostile, '+A.nom.toLowerCase()+' : ';
if(cle==='coupure'){
const n=Math.ceil(L.length*A.part),pris=choisirIncident(L,Array.from({length:n},()=>tirageHostile()),n);
if(!pris.length)return false;
for(const b of pris){b.arret={reste:duree,par:'X',hostile:'coupure'};b.cible=null;}
notifier(camp,tete+pris.length+' bâtiment'+(pris.length>1?'s':'')+' à l’arrêt '+s+' s.','alerte');
}else if(cle==='controle'){
const D=defensesRetournables(camp),n=guerreHostile()?Math.min(D.length,1+Math.floor(A.max*tirageHostile())):1;
const pris=choisirIncident(D,Array.from({length:n},()=>tirageHostile()),n);
if(!pris.length)return false;
for(const b of pris){b.retournee={reste:duree,par:'X',hostile:true};b.cible=null;}
notifier(camp,tete+(pris.length>1?pris.length+' de nos défenses tirent':'notre défense ('+pris[0].def.nom+') tire')+' sur nous pendant '+s+' s.','alerte');
}else if(cle==='sabotage'){
if(!filesActives(camp).length)return false;
camps[camp].sabotage={reste:duree};
notifier(camp,tete+'nos files d’unités avancent à moitié vitesse pendant '+s+' s.','alerte');
}else if(cle==='copie'){
const T=guerreHostile()?unitesCopiables(camp):[];
if(!T.length)return false;
const t=T[Math.min(T.length-1,Math.floor(tirageHostile()*T.length))];
iaHostile.base.copies.push(t);
notifier(camp,tete+'notre modèle « '+UNITES[t].nom+' » est copié ; ses prochaines vagues en auront.','alerte');
}else{
if(campBrouille(camp))return false;
camps[camp].brouille={par:'X',reste:duree,hostile:true};
notifier(camp,tete+'minicarte coupée'+(aVeille(camp)?', radars et satellites aveugles ':' ')+s+' s.','alerte');
}
sonHostile(camp);
return true;
}
const MARGE_EFFET_BASE=30;
function nouvelleBaseHostile(){
const A=IA_HOSTILE.base.attente,d=iaHostile.t+A.min+A.ecart*tirageHostile();
return{etape:'attente',apparait:d,essai:d,n:0,t:null,centre:null,c:null,r:null,angle:null,noeud:null,croissance:null,rang:0,pic:null,decouverte:{},vus:{},inscrits:{},fin:null,
garde:null,vague:null,numero:0,avance:0,sortie:[],visites:{},cibles:null,perdus:[],chantier:null,seul:null,cyber:null,copies:[]};
}
function baseFinie(){return iaHostile!==null&&!!iaHostile.base&&iaHostile.base.etape==='finie';}
function baseConnue(equipe){const B=iaHostile!==null?iaHostile.base:null;return!!B&&(B.decouverte[equipe]!==undefined||B.etape==='finie');}
function guerreHostile(){return iaHostile!==null&&!!iaHostile.base&&iaHostile.base.etape==='guerre';}
function baseTrouvee(){const B=iaHostile!==null?iaHostile.base:null;return!!B&&(B.etape==='finie'||Object.keys(B.decouverte).length>0);}
function batimentsHostiles(){return(entsVraisIA||ents).filter(b=>b.camp==='Z'&&b.est==='batiment'&&!b.mort);}
function connueDeEquipe(equipe,e){
if(!e||e.camp!=='Z'||e.souvenir)return true;
const B=iaHostile!==null?iaHostile.base:null;
if(!B||B.etape==='finie')return true;
if(e.est==='batiment'){const M=B.vus[equipe];return!!M&&M[e.id]===true;}
if(vuesDuPas===null)return pointVu(vueCle(equipe),e.x,e.y,e.rayon||0);
const V=vuesDuPas[equipe]||(vuesDuPas[equipe]=Object.assign(vueReelle(equipe),{deZ:new Map()}));
let v=V.deZ.get(e.id);
if(v===undefined)V.deZ.set(e.id,v=pointVu(V,e.x,e.y,e.rayon||0));
return v;
}
let vuesDuPas=null;
function vueReelle(equipe){
if(entsVraisIA===null)return vueCle(equipe);
const reduit=ents;ents=entsVraisIA;
try{return vueCle(equipe);}finally{ents=reduit;}
}
function hostileVue(camp,e){return e.camp==='Z'&&CAMPS_JOUEURS.includes(camp)&&connueDeEquipe(cleVue(camp),e);}
function ouvrirVues(){vuesDuPas=baseMasquee()?{}:null;}
function cacheeLocale(e){
if(!e||e.camp!=='Z'||partieFinie)return false;
const C=camps[campLocal()];
return!!C&&!C.elimine&&!connueDeEquipe(cleVue(campLocal()),e);
}
function baseMasquee(){return iaHostile!==null&&!!iaHostile.base&&iaHostile.base.t!==null&&iaHostile.base.etape!=='finie';}
function baseEnPartieInconnue(equipe){return baseMasquee()&&(baseConnue(equipe)||guerreHostile())&&(entsVraisIA||ents).some(e=>e.camp==='Z'&&!e.mort&&!connueDeEquipe(equipe,e));}
let effetsPouvoir=0;
function presDeBase(b,x,y){return typeof x==='number'&&Math.abs(x-b.x)<b.rayon+MARGE_EFFET_BASE&&Math.abs(y-b.y)<b.rayon+MARGE_EFFET_BASE;}
function marquerEffetBase(f){
if(effetsPouvoir>0||f.type==='ordre'||f.type==='marqueur'||f.type==='missile')return;
if(baseDuTir){f.baseZ=baseDuTir;return;}
for(const b of ents)if(b.camp==='Z'&&(presDeBase(b,f.x,f.y)||presDeBase(b,f.x1,f.y1)||presDeBase(b,f.x2,f.y2))){
f.baseZ={};
for(const id of campsEnJeu())if(connueDeEquipe(cleVue(id),b))f.baseZ[cleVue(id)]=true;
return;
}
}
let baseDuTir=null;
function marquerTirsOrphelins(c){
c.connuDe={};
for(const id of campsEnJeu())if(connueDeEquipe(cleVue(id),c))c.connuDe[cleVue(id)]=true;
for(const p of projectiles)marquerTir(p,c,p.cible);
}
function marquerTir(p,c,cible){
if(!p.camp||!(cible?cible===c:presDeBase(c,p.tx,p.ty)))return;
p.baseZ=Object.assign({},c.connuDe);
if(campsEnJeu().includes(p.camp))p.baseZ[cleVue(p.camp)]=true;
}
function effetCache(f){const C=camps[campLocal()];return!!f.baseZ&&!partieFinie&&!!C&&!C.elimine&&!f.baseZ[cleVue(campLocal())];}
function projectileCache(p){
if(p.baseZ)return effetCache(p)&&!tirEnVue(p);
const b=p.camp==='Z'?p.auteur:p.cible?(p.cible.camp==='Z'?p.cible:null)
:p.camp&&equipeDe(p.camp)!==equipeDe(campLocal())?ents.find(z=>z.camp==='Z'&&presDeBase(z,p.tx,p.ty)&&cacheeLocale(z)):null;
if(!b||!cacheeLocale(b))return false;
return!tirEnVue(p);
}
function tirEnVue(p){
const k=p.duree>0?Math.max(0,Math.min(1,p.t/p.duree)):1;
return pointVu(vueDe(campLocal()),p.sx+(p.tx-p.sx)*k,p.sy+(p.ty-p.sy)*k,40);
}
function coupMuet(camp,auteur){return!!auteur&&auteur.camp==='Z'&&!guerreHostile()&&!baseConnue(cleVue(camp));}
function baseOccupe(type,c,r,marge){
if(!baseMasquee())return null;
const t=BATIMENTS[type].taille,m=marge||0;
return batimentsHostiles().find(b=>c-m<b.c+b.def.taille&&c+t+m>b.c&&r-m<b.r+b.def.taille&&r+t+m>b.r)||null;
}
function estInscrit(b){const B=iaHostile!==null?iaHostile.base:null;return!B||B.inscrits[b.id]===true;}
function inscrireHostile(b){
if(estInscrit(b))return false;
iaHostile.base.inscrits[b.id]=true;
poserSurGrille(b,3);
const dedans=(x,y)=>Math.abs(x-b.x)<b.rayon&&Math.abs(y-b.y)<b.rayon;
for(const u of ents){
if(u.est!=='unite'||u.mort||!u.chemin)continue;
let x=u.x,y=u.y,touche=false;
for(const p of u.chemin){
const n=Math.max(1,Math.ceil(Math.hypot(p.x-x,p.y-y)/(TUILE/2)));
for(let i=1;i<=n&&!touche;i++)touche=dedans(x+(p.x-x)*i/n,y+(p.y-y)*i/n);
if(touche)break;
x=p.x;y=p.y;
}
if(touche){u.chemin=null;u.repath=0;}
}
return true;
}
function typeBaseCachee(n){const B=IA_HOSTILE.base;return n<B.depart.length?B.depart[n]:B.croissance[(n-B.depart.length)%B.croissance.length];}
function marquerSegment(M,ax,ay,bx,by,r){
const c0=Math.max(0,Math.floor((Math.min(ax,bx)-r)/TUILE)),c1=Math.min(COLS-1,Math.floor((Math.max(ax,bx)+r)/TUILE));
const r0=Math.max(0,Math.floor((Math.min(ay,by)-r)/TUILE)),r1=Math.min(LIGNES-1,Math.floor((Math.max(ay,by)+r)/TUILE));
const dx=bx-ax,dy=by-ay,l2=dx*dx+dy*dy,rr=r*r;
for(let l=r0;l<=r1;l++)for(let c=c0;c<=c1;c++){
const x=(c+.5)*TUILE,y=(l+.5)*TUILE,t=l2?Math.max(0,Math.min(1,((x-ax)*dx+(y-ay)*dy)/l2)):0;
const ex=x-ax-dx*t,ey=y-ay-dy*t;
if(ex*ex+ey*ey<rr)M[l*COLS+c]=1;
}
}
function masqueBaseCachee(){
const B=IA_HOSTILE.base,M=new Uint8Array(COLS*LIGNES);
for(const n of noeuds)marquerSegment(M,n.x,n.y,n.x,n.y,B.gisement+TUILE/2);
for(const rt of ROUTES)for(let i=0;i+1<rt.length;i++)marquerSegment(M,rt[i][0],rt[i][1],rt[i+1][0],rt[i+1][1],B.route+TUILE/2);
for(const p of PONTS){
const dx=Math.cos(p.angle)*p.longueur/2,dy=Math.sin(p.angle)*p.longueur/2;
marquerSegment(M,p.x-dx,p.y-dy,p.x+dx,p.y+dy,B.pont);
}
for(const b of ents)if(!b.mort&&b.est==='batiment'&&(estAnnexe(b)||b.camp==='N'))marquerSegment(M,b.x,b.y,b.x,b.y,b.rayon+B.annexe);
return M;
}
function vueDeTous(){
const V={equipe:null,sources:[],zones:[]};
for(const q of new Set(campsEnJeu().map(equipeDe))){const W=vueEquipe(q);V.sources.push(...W.sources);V.zones.push(...W.zones);}
return V;
}
function pasAutourBase(c,r,max){
const P=new Uint8Array(COLS*LIGNES),file=[];
const voir=(cc,rr,p)=>{const k=rr*COLS+cc;if(cc>=0&&rr>=0&&cc<COLS&&rr<LIGNES&&!P[k]&&grille[k]===0){P[k]=p;file.push(k);}};
for(let i=-1;i<=2;i++){voir(c+i,r-1,1);voir(c+i,r+2,1);voir(c-1,r+i,1);voir(c+2,r+i,1);}
for(let i=0;i<file.length;i++){
const k=file[i],p=P[k]+1,cc=k%COLS,rr=(k/COLS)|0;
if(p>max)break;
voir(cc+1,rr,p);voir(cc-1,rr,p);voir(cc,rr+1,p);voir(cc,rr-1,p);
}
return P;
}
function placeBaseCachee(n,base,X){
const B=IA_HOSTILE.base,type=typeBaseCachee(n),t=BATIMENTS[type].taille,petit=t===1;
let rang=0;for(let i=1;i<n;i++)if((BATIMENTS[typeBaseCachee(i)].taille===1)===petit)rang++;
const d=petit?B.tourelles[0]+B.tourelles[1]*rang:1,a=base.angle+rang*2.399963;
const cx=base.c+1,cy=base.r+1,vx=cx+Math.cos(a)*d,vy=cy+Math.sin(a)*d,R=B.rayon;
let best=null,bd=Infinity;
for(let r=Math.max(1,cy-R);r<=Math.min(LIGNES-t-1,cy+R-t);r++)for(let c=Math.max(1,cx-R);c<=Math.min(COLS-t-1,cx+R-t);c++){
const e=Math.hypot(c+t/2-vx,r+t/2-vy);
if(e>=bd-1e-9||Math.hypot(c+t/2-cx,r+t/2-cy)>R)continue;
if(!X.P[(r-1)*COLS+c-1]||grille[r*COLS+c]!==0)continue;
let ok=true;
for(let y=r;ok&&y<r+t;y++)for(let x=c;x<c+t;x++)if(X.M[y*COLS+x]){ok=false;break;}
if(!ok||!emplacementValide(type,c,r,true))continue;
if(X.V&&pointVu(X.V,(c+t/2)*TUILE,(r+t/2)*TUILE,t*TUILE/2+(X.marge||0)))continue;
if(X.unites&&!emplacementLibreIA(type,c,r))continue;
bd=e;best={type,c,r};
}
return best;
}
function poserSurGrille(p,v){const t=BATIMENTS[p.type].taille;for(let r=p.r;r<p.r+t;r++)for(let c=p.c;c<p.c+t;c++)grille[r*COLS+c]=v;}
function avenues(){
const N=COLS*LIGNES,L=new Uint8Array(N),G=new Int32Array(N),file=new Int32Array(N);
for(let r=1;r<LIGNES-1;r++)for(let c=1,k=r*COLS+1;c<COLS-1;c++,k++)
if(!(grille[k]||grille[k-1]||grille[k+1]||grille[k-COLS]||grille[k+COLS]||grille[k-COLS-1]||grille[k-COLS+1]||grille[k+COLS-1]||grille[k+COLS+1]))L[k]=1;
let g=0;
for(let s=0;s<N;s++){
if(!L[s]||G[s])continue;
let n=0;file[n++]=s;G[s]=++g;
for(let i=0;i<n;i++){const k=file[i];for(let v=0,q;v<4;v++)if(L[q=k+(v===0?1:v===1?-1:v===2?COLS:-COLS)]&&!G[q]){G[q]=g;file[n++]=q;}}
}
return G;
}
function casesCoupees(avant){
const apres=avenues(),T=new Map();
for(let k=0;k<avant.length;k++)if(apres[k]){let m=T.get(avant[k]);if(!m)T.set(avant[k],m=new Map());m.set(apres[k],(m.get(apres[k])||0)+1);}
let perdu=0;
for(const m of T.values()){let s=0,g=0;for(const n of m.values()){s+=n;if(n>g)g=n;}perdu+=s-g;}
return perdu;
}
function terresDesCamps(){
const Z=[];
for(const id of campsEnJeu()){
if(!enVie(id))continue;
const b=ents.find(e=>e.camp===id&&!e.mort&&e.type==='qg')||ents.find(e=>e.camp===id&&!e.mort&&e.est==='batiment'&&!estAnnexe(e));
if(!b)continue;
const s=caseSortieBatiment(b),z=Z.find(q=>q.vu[s[1]*COLS+s[0]]);
if(z)z.camps++;else Z.push({vu:casesJoignables(s).vu,camps:1});
}
return Z.sort((a,b)=>b.camps-a.camps)[0]||null;
}
function essaiBaseCachee(base,K,marge){
const B=IA_HOSTILE.base,garde=grille.slice(),plan=[{type:B.depart[0],c:base.c,r:base.r}];
try{
const P=pasAutourBase(base.c,base.r,B.marche);
poserSurGrille(plan[0],3);
for(let n=1;n<B.max;n++){
const d=n<B.depart.length,p=placeBaseCachee(n,base,{M:K.M,P,V:K.V,marge:d?marge:0,unites:d});
if(!p){if(d)return null;break;}
poserSurGrille(p,3);plan.push(p);
}
return{plan,coupe:casesCoupees(K.avenues)};
}finally{grille.set(garde);}
}
function contexteBaseCachee(){
const M=masqueBaseCachee(),L=COLS+1,S=new Int32Array(L*(LIGNES+1));
for(let r=0;r<LIGNES;r++)for(let c=0,s=0;c<COLS;c++){const k=r*COLS+c;s+=grille[k]===0&&!M[k]?1:0;S[(r+1)*L+c+1]=S[r*L+c+1]+s;}
const utiles=(c,r,d)=>{const a=Math.max(0,c-d),b=Math.min(COLS,c+d+1),h=Math.max(0,r-d),m=Math.min(LIGNES,r+d+1);return S[m*L+b]-S[h*L+b]-S[m*L+a]+S[h*L+a];};
return{M,utiles,V:vueDeTous(),terres:terresDesCamps(),avenues:avenues(),
bats:ents.filter(b=>b.est==='batiment'&&!b.mort&&CAMPS_JOUEURS.includes(b.camp)&&!estAnnexe(b))};
}
function placesPossiblesBase(K,pal){
const B=IA_HOSTILE.base,N=COLS*LIGNES,non=new Uint8Array(N),T=[];
if(!K.terres)return T;
for(const b of K.bats)marquerSegment(non,b.x-TUILE/2,b.y-TUILE/2,b.x-TUILE/2,b.y-TUILE/2,pal.distance);
for(const s of K.V.sources)marquerSegment(non,s.x-TUILE/2,s.y-TUILE/2,s.x-TUILE/2,s.y-TUILE/2,s.r+TUILE+pal.marge);
const vus=new Set();
noeuds.forEach((g,n)=>{
const cle=g.x+','+g.y;
if(g.reste<=0||vus.has(cle))return;
vus.add(cle);
const cases=[],d=Math.ceil(pal.proche/TUILE),gc=Math.floor(g.x/TUILE),gr=Math.floor(g.y/TUILE);
for(let r=Math.max(1,gr-d);r<=Math.min(LIGNES-3,gr+d);r++)for(let c=Math.max(1,gc-d);c<=Math.min(COLS-3,gc+d);c++){
const k=r*COLS+c;
if(non[k]||K.M[k]||K.M[k+1]||K.M[k+COLS]||K.M[k+COLS+1]||!K.terres.vu[k-COLS-1])continue;
const x=(c+1)*TUILE,y=(r+1)*TUILE;
if(Math.hypot(x-g.x,y-g.y)>pal.proche||K.utiles(c,r,10)<B.libres*Math.min(1,pal.places/B.max))continue;
if(!emplacementValide(B.depart[0],c,r,true)||pointVu(K.V,x,y,TUILE+pal.marge))continue;
cases.push([c,r]);
}
if(cases.length)T.push({n,L:cases});
});
return T;
}
function chercherBaseCachee(essai,tirer){
tirer=tirer||tirageHostile;
const B=IA_HOSTILE.base,p=Math.floor(essai/B.essais),pal=B.paliers[p],apres=n=>n<B.paliers.length*B.essais?{essai:n}:{echec:true};
if(!pal)return{echec:true};
const K=contexteBaseCachee(),T=placesPossiblesBase(K,pal);
if(T.length<pal.champs)return apres((p+1)*B.essais);
const G=T[Math.floor(tirer()*T.length)],[c,r]=G.L[Math.floor(tirer()*G.L.length)],angle=tirer()*Math.PI*2;
if(!emplacementLibreIA(B.depart[0],c,r))return apres(essai+1);
const E=essaiBaseCachee({c,r,angle},K,pal.marge);
if(!E||E.plan.length<pal.places||E.coupe>B.avenue)return apres(essai+1);
return{place:{c,r,x:(c+1)*TUILE,y:(r+1)*TUILE,angle,noeud:G.n,palier:p,plan:E.plan}};
}
function choisirBaseCachee(tirer){
let q={essai:0};
while(q.essai!==undefined)q=chercherBaseCachee(q.essai,tirer);
return q.place||null;
}
function prochainePlaceBase(base,n,cachee,poses){
const garde=poses&&poses.length?grille.slice():null;
try{
if(garde)for(const p of poses)poserSurGrille(p,3);
return placeBaseCachee(n,base,{M:masqueBaseCachee(),P:pasAutourBase(base.c,base.r,IA_HOSTILE.base.marche),V:cachee?vueDeTous():null,marge:20,unites:true});
}finally{if(garde)grille.set(garde);}
}
function majBaseHostile(dt){
const B=iaHostile.base;
if(!B)return;
if(B.etape==='finie'){eteindreAndroides();return;}
if(B.etape==='attente'){essayerApparition();return;}
const P=IA_HOSTILE.base.vue;
if(Math.floor(temps/P)!==Math.floor((temps-dt)/P))decouvrirHostile();
finirDormance();
const tic=Math.floor(temps)!==Math.floor(temps-dt);
produireAndroides(dt);
lancerVague();
cyberHostile();
if(tic)sortirAndroides();
renouvelerGarde();
if(tic)dirigerAndroides();
if(tic)dernierCampHostile();
avancerChantierHostile(dt);
reconstruireHostile();
croitreHostile();
pillerHostile(dt);
picHostile();
}
function essayerApparition(){
const B=iaHostile.base;
if(temps<B.apparait||temps<B.essai)return false;
const q=chercherBaseCachee(B.n);
if(q.place){poserBaseHostile(q.place);return true;}
B.n=q.echec?0:q.essai;
if(q.echec)B.essai=temps+IA_HOSTILE.base.nouvelEssai;
return false;
}
function poserBatimentHostile(p){return creerBatiment(p.type,'Z',p.c,p.r,true,{scan:IA_HOSTILE.base.scan*tirageHostile()});}
function preparerCampHostile(){camps.Z={id:'Z',faction:'iaHostile',couleur:IA_HOSTILE.base.couleur,reserves:0,points:0,recharges:{}};}
function poserBaseHostile(p){
const B=iaHostile.base,D=IA_HOSTILE.base;
preparerCampHostile();
const L=p.plan.slice(0,D.depart.length).map(poserBatimentHostile);
Object.assign(B,{etape:'cachee',t:temps,centre:L[0].id,c:p.c,r:p.r,angle:p.angle,noeud:p.noeud==null?null:p.noeud,n:0,garde:temps,avance:IA_HOSTILE.vague.depart,
croissance:temps+D.periode,rang:L.length,pic:temps+delaiPicHostile()});
}
function equipesVivantes(){return[...new Set(campsEnJeu().filter(enVie).map(equipeDe))];}
function groupesVivants(){return[...new Set(campsEnJeu().filter(enVie).map(cleVue))];}
function decouvrirHostile(){
const L=batimentsHostiles(),T=[];
for(const q of groupesVivants()){
const N=L.filter(b=>!connueDeEquipe(q,b));
if(!N.length)continue;
const V=vueParJoueur()?vueCamp(q):{equipe:q,sources:sourcesVue(q,!brouillardActif()),zones:zonesSatellites(q)},vus=N.filter(b=>pointVu(V,b.x,b.y,b.rayon));
if(vus.length)T.push([q,vus]);
}
for(const[q,vus]of T)trouverBase(q,vus,T.map(t=>t[0]));
}
function trouverBase(equipe,L,avec){
const B=iaHostile.base,M=B.vus[equipe]||(B.vus[equipe]={});
for(const b of L){M[b.id]=true;inscrireHostile(b);}
if(L.length)annoncerBase(equipe,L[0],false,avec);
}
function annoncerBase(equipe,b,detruit,avec){
const B=iaHostile.base;
if(B.decouverte[equipe]!==undefined)return false;
const premiere=!baseTrouvee(),siens=campsEnJeu().filter(id=>cleVue(id)===equipe),aussi=vueParJoueur()?avec||relies(equipe):[];
const debout=campsEnJeu().filter(k=>enVie(k)&&k!==equipe&&equipeDe(k)===equipeDe(equipe)),amis=premiere||!vueParJoueur()||debout.some(k=>B.decouverte[k]!==undefined)?[]:debout.filter(k=>!aussi.includes(k));
B.decouverte[equipe]=temps;
entrerEnGuerre();
for(const v of siens)alertes[v]={t:temps,x:b.x,y:b.y};
notifier(premiere?'tous':siens.concat(amis),v=>siens.includes(v)?{texte:detruit?'IA hostile : un bâtiment de sa base cachée est détruit ici. (Espace pour y aller)':'IA hostile : sa base est trouvée. (Espace pour y aller)',genre:'alerte'}
:aussi.includes(v)&&equipeDe(v)===equipeDe(equipe)?null
:vueParJoueur()&&equipeDe(v)===equipeDe(equipe)?{texte:texteBaseAllie(v,[equipe].concat(aussi)),genre:'alerte'}
:{texte:'IA hostile : sa base a été trouvée par un autre camp.',genre:'alerte'});
if(premiere)sonHostile('tous');else for(const v of siens)sonHostile(v);
return true;
}
function texteBaseAllie(v,trouveurs){
const t=trouveurs.find(k=>equipeDe(k)===equipeDe(v)&&!relies(v).includes(k))||trouveurs[0];
return 'IA hostile : sa base est trouvée par notre allié, le camp '+nomCamp(t)+'. Connectez-vous à lui pour la voir.';
}
function partagerTrouvaille(camp,L,detruit){
if(vueParJoueur())for(const k of relies(camp)){if(detruit)annoncerBase(k,L[0],true);else trouverBase(k,L);}
}
function decouvrirParPlacement(camp,o){
if(!baseMasquee()||!Object.prototype.hasOwnProperty.call(BATIMENTS,o.bat)||!estEntier(o.c)||!estEntier(o.r))return false;
const b=baseOccupe(o.bat,o.c,o.r,0);
if(!b||connueDeEquipe(cleVue(camp),b)||!emplacementVu(camp,o.bat,o.c,o.r)||!emplacementLibrePour(camp,o.bat,o.c,o.r))return false;
trouverBase(cleVue(camp),[b]);
partagerTrouvaille(camp,[b]);
return true;
}
function entrerEnGuerre(){
const B=iaHostile.base;
if(B.etape!=='cachee')return false;
B.etape='guerre';B.vague=temps+IA_HOSTILE.vague.premiere;
B.cyber=B.vague+IA_HOSTILE.attaque.decalage;
return true;
}
function finirDormance(){
const B=iaHostile.base;
if(B.etape==='cachee'&&temps>=B.t+IA_HOSTILE.base.dormance)entrerEnGuerre();
}
function croitreHostile(){
const B=iaHostile.base,D=IA_HOSTILE.base;
if(temps<B.croissance)return null;
B.croissance+=D.periode;
const L=batimentsHostiles();
if(L.length>=D.max)return null;
const poses=L.filter(b=>!estInscrit(b));
for(let k=0;k<D.croissance.length;k++){
const n=B.rang++;
if(!courantPourHostile(typeBaseCachee(n)))continue;
const p=prochainePlaceBase(B,n,!baseTrouvee(),poses);
if(p){while(B.perdus.length&&L.length+1+B.perdus.length>D.max)B.perdus.pop();return poserBatimentHostile(p);}
}
return null;
}
function gisementVoisin(x,y,max){
let best=null,bd=max;
noeuds.forEach((n,i)=>{const d=Math.hypot(n.x-x,n.y-y);if(d<bd&&n.reste>n.max*IA_HOSTILE.base.pillage.garde){bd=d;best=i;}});
return best;
}
function pillerHostile(dt){
const B=iaHostile.base,P=IA_HOSTILE.base.pillage;
if(B.noeud===null)return;
const n=noeuds[B.noeud],garde=n.max*P.garde;
if(n.reste>garde)n.reste=Math.max(garde,n.reste-P.debit*dt);
else B.noeud=gisementVoisin((B.c+1)*TUILE,(B.r+1)*TUILE,P.voisin);
}
function delaiPicHostile(){const P=IA_HOSTILE.base.pic;return P.min+P.ecart*tirageHostile();}
function arretDePic(b){return!!(b&&b.arret&&b.arret.hostile==='pic');}
function enPic(camp){return iaHostile!==null&&!!iaHostile.base&&ents.some(b=>b.camp===camp&&!b.mort&&arretDePic(b));}
function picHostile(){
const B=iaHostile.base;
if(temps<B.pic||baseTrouvee())return false;
B.pic=temps+delaiPicHostile();
for(const id of campsEnJeu().filter(enVie)){
let n=0;
for(const b of ents)if(b.camp===id&&b.est==='batiment'&&!b.mort&&!b.enCours&&b.def.calcul&&b.def.calcul.genre!=='centrale'&&!b.arret&&!b.retournee){
b.arret={reste:IA_HOSTILE.base.pic.duree,par:'X',hostile:'pic'};n++;
}
if(n)notifier(id,'Baisse de tension.','alerte');
}
return true;
}
function batimentHostileDetruit(c,auteur){
const B=iaHostile!==null?iaHostile.base:null;
if(!B)return;
if(c.id===B.centre)finirBase();
else if(B.etape!=='finie'&&auteur&&CAMPS_JOUEURS.includes(auteur.camp)&&camps[auteur.camp]){annoncerBase(cleVue(auteur.camp),c,true);partagerTrouvaille(auteur.camp,[c],true);}
for(const q in B.vus)delete B.vus[q][c.id];
delete B.inscrits[c.id];
if(B.etape!=='finie'){B.perdus.push({type:c.type,c:c.c,r:c.r});if(B.chantier&&B.chantier.id===c.id)B.chantier=null;}
}
function finirBase(){
const B=iaHostile.base;
for(const b of batimentsHostiles()){inscrireHostile(b);b.enCours=false;b.assemble=false;}
const libres=foyersHostiles();
if(libres)libererFoyers();
B.etape='finie';B.fin=temps;B.centre=null;
Object.assign(B,{avance:0,sortie:[],cibles:null,perdus:[],chantier:null,cyber:null});
for(const u of androidesHostiles()){if(u.def.aerien)tuer(u,null,true);else{u.ordre=null;u.cible=null;u.chemin=null;}}
notifier('tous','IA éliminée : son centre de données est détruit.'+(libres?' Les centres infectés sont libérés.':''),'succes');
}
function libererFoyers(){
const H=iaHostile,touches=new Set();
for(const b of(entsVraisIA||ents))if(foyerDe(b)){touches.add(b.camp);H.propres[b.id]=true;if(arretDeFoyer(b))delete b.arret;}
H.foyers={};H.phase='eradiquee';H.fin=temps;
for(const c of touches)if(enVie(c))perdreModele(c);
}
function bilanHostile(){
let produit=0,demande=0;
for(const b of batimentsHostiles()){if(b.enCours)continue;if(b.type==='centrale')produit+=productionCentrale(b);else demande+=IA_HOSTILE.base.besoins[b.type]||0;}
return{produit,demande};
}
function courantHostile(){
if(!baseMasquee())return false;
const C=entiteParId(iaHostile.base.centre),E=bilanHostile();
return!!C&&!C.mort&&E.produit>=E.demande;
}
function androidesHostiles(){return(entsVraisIA||ents).filter(u=>u.camp==='Z'&&u.est==='unite'&&!u.mort);}
function usinesHostiles(){return batimentsHostiles().filter(b=>b.type==='usineAndroides'&&!b.enCours);}
function centreBase(){const B=iaHostile.base;return{x:(B.c+1)*TUILE,y:(B.r+1)*TUILE};}
function rythmeHostile(){
if(!usinesHostiles().length)return 0;
return courantHostile()?1:IA_HOSTILE.vague.manque;
}
function produireAndroides(dt){
const B=iaHostile.base,k=rythmeHostile();
B.avance=Math.min(1,B.avance+dt/IA_HOSTILE.vague.periode*k);
for(const b of batimentsHostiles())if(b.type==='usineAndroides')b.assemble=k>0&&!b.enCours;
}
function tailleVague(){const V=IA_HOSTILE.vague;return V.base+Math.floor(batimentsHostiles().filter(b=>!b.enCours).length/V.par);}
const PAS_MAXIMAL=0.05;
function unitesPretes(){return Math.floor(Math.min(1,iaHostile.base.avance+PAS_MAXIMAL/IA_HOSTILE.vague.periode)*tailleVague()+1e-6);}
function compositionVague(T,groupes,copies,numero,plafond){
const G=Math.max(1,groupes||1),N=T+G-1,C=copies||[];
const missiles=Math.min(N,Math.max(G,Math.round(T/6))),bazookas=Math.min(N-missiles,Math.round(0.3*T)),drones=Math.min(N-missiles-bazookas,Math.floor(T/6));
const simples=N-missiles-bazookas-drones,k=C.length?Math.min(simples,plafond===undefined?2:plafond,T<12?1:2):0,L=[];
for(let i=0;i<missiles;i++)L.push('androMissiles');
for(let i=0;i<Math.max(bazookas,simples-k);i++){if(i<simples-k)L.push('androMitrailleur');if(i<bazookas)L.push('androBazooka');}
for(let i=0;i<k;i++)L.push(C[((numero||0)+i)%C.length]);
for(let i=0;i<drones;i++)L.push('droneIA');
return L;
}
function geantDeVague(numero,enVie){
const G=IA_HOSTILE.geants;
return numero<G.vague||enVie>=G.max?null:GEANTS_IA[(numero-G.vague)%GEANTS_IA.length];
}
function ciblesVague(){
const B=iaHostile.base,V=IA_HOSTILE.vague,L=campsEnJeu().filter(enVie),choix=[],vu=id=>B.visites[id]||0;
if(!L.length)return choix;
const dus=L.filter(id=>B.numero+1-vu(id)>=V.camps).length;
const G=Math.min(V.groupes,L.length,Math.max(L.length<=V.camps?1:Math.ceil(L.length/V.camps),dus));
while(choix.length<G){
const R=L.filter(id=>!choix.includes(id)),m=Math.min(...R.map(vu)),E=R.filter(id=>vu(id)===m);
choix.push(E[Math.min(E.length-1,Math.floor(tirageHostile()*E.length))]);
}
return choix;
}
function lancerVague(){
const B=iaHostile.base,V=IA_HOSTILE.vague;
if(B.etape!=='guerre'||temps<B.vague)return false;
B.vague+=V.periode;
const T=unitesPretes(),prevues=B.cibles===null?[]:B.cibles.filter(enVie);
B.cibles=null;
if(!usinesHostiles().length||T<V.minimum)return false;
let C=prevues.length?prevues:ciblesVague();
if(!C.length)return false;
if(C.length>T-1)C=C.slice().sort((a,b)=>campBrouille(b)-campBrouille(a)).slice(0,Math.max(1,T-1));
B.numero++;B.avance=0;
for(const id of C)B.visites[id]=B.numero;
B.sortie=compositionVague(T,C.length,B.copies,B.numero,V.copies).map((type,i)=>({camp:C[i%C.length],type}));
const geant=geantDeVague(B.numero,androidesHostiles().filter(u=>u.def.geant&&!u.garde).length);
if(geant)B.sortie.unshift({camp:C[0],type:geant});
if(B.numero===1){notifier('tous','IA hostile : ses androïdes attaquent.','alerte');sonHostile('tous');}
if(B.numero===IA_HOSTILE.geants.vague&&geant){notifier('tous','IA hostile : un robot géant marche avec ses androïdes.','alerte');sonHostile('tous');}
return true;
}
function renfortHostile(){
return campsEnJeu().some(id=>camps[id].ia&&['difficile','ultra'].includes(niveauIA(id)))?IA_HOSTILE.androides.renfort:1;
}
function sortieAndroide(b){
const p=plusProcheLibre(Math.floor(b.x/TUILE),Math.floor((b.y+b.rayon+20)/TUILE));
return p?{x:(p[0]+.5)*TUILE,y:(p[1]+.5)*TUILE}:{x:b.x,y:b.y+b.rayon+20};
}
function creerAndroide(type,b,plus){
const p=UNITES[type].aerien?{x:b.x,y:b.y+b.rayon+10}:sortieAndroide(b);
const u=Object.assign(creerUnite(type,'Z',p.x,p.y,(prochainId%5)/5*IA_HOSTILE.androides.scan),plus);
u.pv=u.pvMax=Math.round(u.def.pv*renfortHostile());
population.Z=(population.Z||0)+1;
return u;
}
function sortirAndroides(){
const B=iaHostile.base;
if(B.etape!=='guerre'||!B.sortie.length)return 0;
let n=androidesHostiles().length,k=0;
for(const b of usinesHostiles()){
if(!B.sortie.length||n>=IA_HOSTILE.androides.max)break;
const s=B.sortie.shift();
creerAndroide(s.type,b,{campVague:s.camp});n++;k++;
}
return k;
}
function campSuivantHostile(){
const B=iaHostile.base;let best=null;
for(const id of campsEnJeu())if(enVie(id)&&(best===null||(B.visites[id]||0)<(B.visites[best]||0)))best=id;
return best;
}
function dirigerAndroides(){
const L=androidesHostiles();
if(!L.length)return;
let aa=null;
for(const u of L){
if(u.garde){conduireGarde(u);continue;}
if(!enVie(u.campVague)){const c=campSuivantHostile();if(c===null)continue;u.campVague=c;u.ordre=null;}
if(u.type==='androMissiles'){conduireMissiles(u,L);continue;}
if(u.type==='droneIA'&&!u.cible&&(!u.ordre||u.ordre.type!=='attaquer')){
const c=cibleDrone(u,aa||(aa=ents.filter(e=>!e.mort&&!e.enCours&&e.def.arme&&e.def.air&&!e.def.avion&&e.camp!=='Z'&&hostile('Z',e.camp))));
if(c){u.ordre={type:'attaquer',cible:c};continue;}
}
if(!u.ordre&&!u.cible)avancerAndroide(u);
}
}
function avancerAndroide(u){
const c=cibleVague(u,'Z',u.campVague);
if(c)u.ordre={type:'attaqueDeplacement',x:c.x+(u.id%5-2)*20,y:c.y+(u.id%3-1)*20};
}
function conduireMissiles(u,L){
let ami=null,d0=Infinity;
for(const v of L)if(!v.garde&&v.campVague===u.campVague&&v.def.sol&&!v.def.aerien){const d=dist(u,v);if(d<d0){d0=d;ami=v;}}
if(ami){
delete u.seulT;
if(!u.cible&&d0>80){const d=d0||1;u.ordre={type:'attaqueDeplacement',x:ami.x-(ami.x-u.x)/d*50,y:ami.y-(ami.y-u.y)/d*50};}
return;
}
if(u.seulT===undefined)u.seulT=temps;
if(temps-u.seulT>=IA_HOSTILE.vague.seul&&L.filter(v=>v.garde&&v.type==='androMissiles').length<2){
u.garde=true;u.ronde=0;u.ordre=null;delete u.campVague;delete u.seulT;return;
}
if(!u.ordre&&!u.cible)avancerAndroide(u);
}
function cibleDrone(u,aa){
let best=null,bs=-Infinity;
const L=ents.filter(e=>e.camp===u.campVague&&e.est==='unite'&&!e.mort);
for(const e of L)if(e.def.collecteur&&peutCibler(u,e)){
let s=Infinity;for(const d of aa)s=Math.min(s,dist(d,e));
s=Math.min(s,2000)-dist(u,e)*0.001;
if(s>bs){bs=s;best=e;}
}
if(best)return best;
const armees=L.filter(e=>e.def.arme&&!e.def.avion);
for(const e of armees)if(peutCibler(u,e)&&!armees.some(v=>v!==e&&dist(v,e)<IA_HOSTILE.vague.isole)){const s=-dist(u,e);if(s>bs){bs=s;best=e;}}
return best;
}
function unisContreIA(){const L=membresTreve();return L.length&&treveEnVigueur(L[0])?L.length:0;}
function geantsDeTreve(n){const G=IA_HOSTILE.garde.treve;return n&&renfortHostile()===1?Math.max(n,Math.min(G.normalMax,n+G.normal)):n;}
function gardesVoulus(age,n,g){
const G=IA_HOSTILE.garde,L=G.types.filter((t,i)=>age>=G.ages[i]);
for(let i=0;i<g;i++)L.push(GEANTS_IA[i%GEANTS_IA.length]);
for(const t of G.treve.types)for(let i=0;i<n&&L.length<G.treve.max;i++)L.push(t);
return L;
}
function renouvelerGarde(){
const B=iaHostile.base,G=IA_HOSTILE.garde;
if(temps<B.garde)return 0;
const usine=usinesHostiles()[0],age=temps-B.t;
if(!usine)return 0;
const la=androidesHostiles(),types=la.filter(u=>u.garde).map(u=>u.type),libres=G.treve.max-types.length,manque=[],unis=unisContreIA(),geants=geantsDeTreve(unis);
gardesVoulus(age,unis,geants).forEach(t=>{const k=types.indexOf(t);if(k>=0)types.splice(k,1);else manque.push(t);});
const n=Math.min(age<1?2+geants:1,manque.length,libres,IA_HOSTILE.androides.max-la.length);
for(let i=0;i<n;i++)creerAndroide(manque[i],usine,{garde:true,ronde:(i*4+B.numero)%8});
if(n>0)B.garde=temps+(unis?G.treve.periode:G.periode);
return Math.max(0,n);
}
function conduireGarde(u){
const C=centreBase(),G=IA_HOSTILE.garde,d=dist(u,C),limite=G.retour-u.def.vitesse*1.1;
if(d>limite){
if(!(u.ordre&&u.ordre.type==='aller')){const k=Math.min(1,350/d),p=pointLibre(C.x+(u.x-C.x)*k,C.y+(u.y-C.y)*k);u.ordre={type:'aller',x:p.x,y:p.y};u.cible=null;u.chemin=null;}
return;
}
if(!u.cible&&unisContreIA()){
const e=assaillantBase(u,C,u.def.geant?G.treve.pres:limite),o=u.ordre;
if(e&&o&&Math.hypot(o.x-e.x,o.y-e.y)<60)return;
if(e&&cheminDansLimite(u,C,e.x,e.y,limite)){u.ordre={type:'attaqueDeplacement',x:e.x,y:e.y};u.chemin=null;return;}
}
if(u.ordre||u.cible)return;
for(let i=0;i<2;i++){
u.ronde=(u.ronde+1)%8;
const p=pointRonde(u,C,u.ronde,limite);
if(p){u.ordre={type:'attaqueDeplacement',x:p.x,y:p.y};u.chemin=null;return;}
}
}
function assaillantBase(u,C,limite){
let best=null,bd=Infinity;
for(const e of ents)if(e.est==='unite'&&!e.mort&&e.def.arme&&e.camp!=='Z'&&hostile('Z',e.camp)&&dist(e,C)<limite&&peutCibler(u,e)){const d=dist(u,e);if(d<bd){bd=d;best=e;}}
return best;
}
function pointRonde(u,C,k,limite){
const G=IA_HOSTILE.garde,a=k*Math.PI/4;
for(const r of u.def.geant?G.treve.geants:G.ronde){
const x=C.x+Math.cos(a)*r,y=C.y+Math.sin(a)*r;
if(!libre(x,y)||ents.some(b=>b.est==='batiment'&&!b.mort&&CAMPS_JOUEURS.includes(b.camp)&&Math.hypot(b.x-x,b.y-y)<G.joueur))continue;
if(cheminDansLimite(u,C,x,y,limite))return{x,y};
}
return null;
}
function cheminDansLimite(u,C,x,y,limite){const T=trouverChemin(u.x,u.y,x,y);return!!T&&T.every(p=>Math.hypot(p.x-C.x,p.y-C.y)<limite);}
function courantPourHostile(type){
const q=IA_HOSTILE.base.besoins[type]||0,E=q?bilanHostile():null;
return!q||E.produit>=E.demande+q;
}
function reconstruireHostile(){
const B=iaHostile.base;
if(temps<B.croissance||!B.perdus.length||B.chantier||batimentsHostiles().length>=IA_HOSTILE.base.max)return null;
for(const type of IA_HOSTILE.reconstruction.ordre){
if(!courantPourHostile(type))continue;
const i=B.perdus.findIndex(p=>p.type===type&&placeReconstruction(p));
if(i<0)continue;
const p=B.perdus.splice(i,1)[0],t=BATIMENTS[type].taille*TUILE/2,vu=pointVu(vueDeTous(),p.c*TUILE+t,p.r*TUILE+t,t);
B.croissance+=IA_HOSTILE.base.periode;
const b=creerBatiment(type,'Z',p.c,p.r,!vu,{scan:IA_HOSTILE.base.scan*tirageHostile()});
if(vu)B.chantier={id:b.id,fin:temps+IA_HOSTILE.reconstruction.chantier};
return b;
}
return null;
}
function placeReconstruction(p){
const l=BATIMENTS[p.type].taille*TUILE,x=p.c*TUILE,y=p.r*TUILE;
return emplacementValide(p.type,p.c,p.r,false)&&!baseOccupe(p.type,p.c,p.r,0)
&&!ents.some(u=>u.est==='unite'&&!u.mort&&!enVol(u)&&u.x>x-u.rayon&&u.x<x+l+u.rayon&&u.y>y-u.rayon&&u.y<y+l+u.rayon);
}
function avancerChantierHostile(dt){
const B=iaHostile.base,Q=B.chantier,D=IA_HOSTILE.reconstruction.chantier;
if(!Q)return;
const b=entiteParId(Q.id);
if(!b||b.mort){B.chantier=null;return;}
b.pv=Math.min(b.pvMax,b.pv+b.pvMax*0.9*dt/D);
b.progres=Math.max(0,Math.min(1,1-(Q.fin-temps)/D));
if(temps>=Q.fin){b.progres=1;b.enCours=false;B.chantier=null;}
}
function eteindreAndroides(){
if(temps<iaHostile.base.fin+IA_HOSTILE.androides.eteints)return;
for(const u of androidesHostiles())tuer(u,null,true);
}
function dernierCampHostile(){
const B=iaHostile.base,E=equipesVivantes();
if(B.etape!=='guerre'||E.length!==1)return false;
const q=E[0],siens=campsEnJeu().filter(id=>equipeDe(id)===q),L=batimentsHostiles(),C=entiteParId(B.centre);
const cles=groupesVivants();
if(B.seul!==q){
B.seul=q;
for(const k of cles)if(B.decouverte[k]===undefined)B.decouverte[k]=temps;
for(const v of siens)alertes[v]={t:temps,x:C.x,y:C.y};
notifier(siens,'Il ne reste que l’IA hostile : détruisez son centre de données. (Espace pour y aller)','alerte');
for(const v of siens)sonHostile(v);
}
for(const q of cles){const N=L.filter(b=>!connueDeEquipe(q,b));if(N.length)trouverBase(q,N);}
if(brouillardActif())for(const k of campsSuivis().map(cleVue))if(cles.includes(k))retenirBase(k);
return true;
}
function retenirConnus(cle){
const M=memoireVue[cle]||(memoireVue[cle]={});
for(const b of batimentsHostiles())if(!b.enCours&&connueDeEquipe(cle,b)&&!souvenirDans(M,b.id))M[b.id]=souvenirDe(b);
}
function retenirBase(cle){
const M=memoireVue[cle]||(memoireVue[cle]={});
for(const b of batimentsHostiles())if(!b.enCours&&!souvenirDans(M,b.id))M[b.id]=souvenirDe(b);
}
const TEXTE_DEFAITE_HOSTILE='L’IA hostile a éliminé tous les camps.';
const TEXTE_SANS_JOUEUR_HOSTILE='Plus aucun joueur ne tient face à l’IA hostile.';
function finHostile(camp){
if(!guerreHostile())return false;
const E=equipesVivantes();
if(!E.length)return{victoire:false,texte:TEXTE_DEFAITE_HOSTILE};
if(!enVie(camp)&&E.length===1)return{victoire:false,texte:faction(camp).defaite};
return enVie(camp)&&E.length===1?null:false;
}
function baseHostileVisee(id){
const n=niveauIA(id),q=cleVue(id);
return guerreHostile()&&!alliance&&(n==='difficile'||n==='ultra'||treveEnVigueur(id))&&baseConnue(q)&&ents.some(b=>b.camp==='Z'&&b.est==='batiment'&&!b.mort&&connueDeEquipe(q,b));
}
function baseAttaquable(id){
if(!baseHostileVisee(id))return false;
const A=IA_HOSTILE.assaut,bats=ents.filter(b=>b.camp===id&&b.est==='batiment'&&!b.mort&&!estAnnexe(b)),pres={};
let mienne=0;
for(const e of ents){
if(e.est!=='unite'||e.mort||!e.def.arme||e.def.ouvrier)continue;
if(e.camp===id){mienne+=valeurCombat(e);continue;}
if(!hostile(id,e.camp)||(e.def.avion&&enVol(e)))continue;
let d=Infinity;for(const b of bats)d=Math.min(d,dist(b,e));
if(d<A.menace)return false;
if(d<A.pres&&!horsJoueurs(e.camp))pres[e.camp]=(pres[e.camp]||0)+valeurCombat(e);
}
return Object.values(pres).every(v=>v<=mienne*A.part);
}
function forceConnueHostile(id){
const q=cleVue(id),Z=ents.filter(e=>e.camp==='Z'&&!e.mort&&connueDeEquipe(q,e)),bats=Z.filter(e=>e.est==='batiment');
let f=0;for(const e of Z)if(e.est==='batiment'||bats.some(b=>dist(b,e)<900))f+=valeurCombat(e);
return f;
}
function peutAssaillirHostile(id,force){
const A=IA_HOSTILE.assaut,E=etatIA(id);
return baseAttaquable(id)&&!(E.assautZ!==undefined&&temps-E.assautZ<A.ecart)&&force>=Math.max(A.plancher,A.marge*forceConnueHostile(id));
}
function cibleValable(id,c){return c==='Z'?baseHostileVisee(id):!!c&&enVie(c)&&hostile(id,c);}
function cibleBaseHostile(depuis,id){
const q=cleVue(id);let best=null,bs=Infinity;
for(const b of ents)if(b.camp==='Z'&&b.est==='batiment'&&!b.mort&&connueDeEquipe(q,b)){const s=dist(b,depuis)-(b.type==='centreIA'?1e6:0);if(s<bs){bs=s;best=b;}}
return best;
}
function cibleDuCamp(depuis,id,c){return c==='Z'?cibleBaseHostile(depuis,id):cibleVague(depuis,id,c);}
function groupeHostilePermis(id,g){
return!ents.some(b=>b.camp==='Z'&&b.est==='batiment'&&!b.mort&&Math.hypot(b.x-g.x,b.y-g.y)<500)||baseAttaquable(id);
}
function vagueContreHostile(id,ia,partants){
if(!guerreHostile())return false;
const n=ia.vaguesZ===undefined?IA_HOSTILE.assaut.vagues:ia.vaguesZ+1;
let force=0;for(const u of partants)force+=valeurCombat(u);
if((n>=IA_HOSTILE.assaut.vagues||!ia.campCible)&&peutAssaillirHostile(id,force)){ia.vaguesZ=0;ia.assautZ=temps;return true;}
if(ia.vaguesZ!==undefined)ia.vaguesZ=n;
return false;
}
const cyberEssai={k:-1,n:0};
function essaiBaseHostile(){
if(temps<5||!iaHostileActive()||modeReseau==='hote')return;
if(iaHostile===null)window.essaiIAHostile.apparaitre();
else if(baseEssai===2&&baseMasquee()&&temps>=iaHostile.base.t+5&&!baseConnue(cleVue(campLocal())))window.essaiIAHostile.decouvrir();
else if(baseEssai===4&&guerreHostile()){
const k=Math.floor(temps/35);
if(k!==cyberEssai.k){cyberEssai.k=k;for(const _ of CLES_HOSTILES)if(window.essaiIAHostile.attaque(CLES_HOSTILES[cyberEssai.n++%CLES_HOSTILES.length]))break;}
}
else if((baseEssai===3||baseEssai===4)&&iaHostile.base&&iaHostile.base.etape==='cachee'&&temps>=iaHostile.base.t+5){window.essaiIAHostile.guerre();window.essaiIAHostile.vague();}
}
function purgerModeleIA(id){
const L=foyersDuCamp(id);
if(!L.length||L.some(b=>foyerDe(b).purge!==null))return false;
const bats=ents.filter(b=>b.est==='batiment'&&!b.mort&&b.camp===id&&!estAnnexe(b));
if(releveRetardIA(id,[],bats).menace)return false;
const b=L.find(x=>!empechementPurge(x)&&!(temps-x.toucheT<IA_HOSTILE.purge.repos));
return!!b&&ordreModeleIA(id,{type:'purger',ids:[b.id]});
}
function ligneEtatFoyer(b){
const F=foyerDe(b);
if(!F)return null;
if(F.purge!==null)return 'Purge en cours : encore '+secondesModele(F.purge)+' s';
if(b.arret&&b.arret.hostile==='panne')return 'Infecté · panne : '+secondesModele(b.arret.reste)+' s';
return 'Infecté par l’IA hostile'+(b.arret?' · à l’arrêt '+secondesModele(b.arret.reste)+' s':'');
}
function calerCyber(s){const B=iaHostile.base;if(B.cyber===null)return;B.cyber-=s;while(B.cyber<temps-1e-6)B.cyber+=periodeCyber();}
window.essaiIAHostile={
evasion(camp){return iaHostileActive()&&enVie(camp||campLocal())?declencherEvasion(camp||campLocal()):false;},
purge(camp){const L=foyersDuCamp(camp||campLocal());for(const b of L)if(foyerDe(b))finirPurge(b);return L.length;},
attaque(cle,camp){return(guerreHostile()||(hostileEnPhase()&&cle!=='copie'))&&CLES_HOSTILES.includes(cle)&&enVie(camp||campLocal())?lancerCyberattaque(cle,camp||campLocal()):false;},
cyber(){return guerreHostile()?this.avancerBase(iaHostile.base.cyber-temps):false;},
etat(){return iaHostile?JSON.parse(JSON.stringify(iaHostile)):null;},
apparaitre(c,r){
if(!iaHostileActive()||hostileEnPhase()||(iaHostile&&iaHostile.base&&iaHostile.base.t!==null))return false;
const camp=campLocal();
if(!iaHostile)iaHostile={phase:'eradiquee',fautif:camp,t:temps,fin:temps,graine:graineHostile(camp),foyers:{},propres:{},prochaine:IA_HOSTILE.attaque.periode,derniere:null,blocages:{},base:null,treve:{membres:{},preavis:{}}};
if(!iaHostile.base)iaHostile.base=nouvelleBaseHostile();
iaHostile.base.apparait=Math.min(iaHostile.base.apparait,temps);iaHostile.base.essai=temps;
const E=c===undefined?null:essaiBaseCachee({c,r,angle:0},contexteBaseCachee(),0);
const p=c===undefined?choisirBaseCachee():E&&{c,r,angle:0,noeud:gisementVoisin((c+1)*TUILE,(r+1)*TUILE,Infinity),plan:E.plan};
if(p)poserBaseHostile(p);
return!!p;
},
decouvrir(camp){const L=batimentsHostiles(),q=camp||campLocal();if(!L.length||!enVie(q))return false;trouverBase(cleVue(q),L);partagerTrouvaille(q,L);return true;},
avancerBase(s){const B=iaHostile&&iaHostile.base;if(!B)return false;for(const k of['apparait','essai','t','croissance','pic','garde','vague'])if(B[k]!==null)B[k]-=s;if(B.chantier)B.chantier.fin-=s;calerCyber(s);return true;},
guerre(){if(!baseMasquee()||iaHostile.base.etape!=='cachee')return false;const B=iaHostile.base;B.t=Math.min(B.t,temps-IA_HOSTILE.base.dormance);return entrerEnGuerre();},
vague(n){if(!baseMasquee())return false;this.guerre();const B=iaHostile.base;B.avance=n===undefined?1:Math.max(0,Math.min(1,n/tailleVague()));calerCyber(B.vague-temps);B.vague=temps;return lancerVague();},
avance(x){if(!baseMasquee())return false;iaHostile.base.avance=Math.max(0,Math.min(1,+x||0));return true;},
};
const DELEGUES={
logistique:{nom:'Logistique',court:'Logistique',gen:1},
tactique:{nom:'Tactique',court:'Tactique',gen:2},
defense:{nom:'Défense',court:'Défense',gen:3},
carte:{nom:'Lecture de la carte',court:'Carte',gen:2,brouillard:true},
};
const CLES_DELEGUES=Object.keys(DELEGUES);
const GENRES_DELEGUE={abri:'logistique',passage:'logistique',reparer:'logistique',esquive:'tactique',repli:'tactique',defense:'defense',retour:null};
const DELEGUE={
periode:0.5,
menace:320,
reprise:400,
abriMin:6,
cede:5,recule:12,
reparation:1400,
repliPv:0.3,reprisePv:0.8,repliMax:45,
rayonBase:600,groupe:320,proportion:1.6,poursuite:1100,
approche:1300,
approcheGain:30,
approcheMin:3,
alertePause:45,
suivi:2,
repere:60,
repereCase:320,
reperesMax:48,
};
const MOTIF_SANS_DELEGUES='Les délégués ne servent qu’avec le réglage « Bâtiments d’IA ».';
const MOTIF_CARTE_SANS_BROUILLARD='La lecture de la carte ne sert qu’avec le brouillard de guerre.';
function deleguesDe(camp){const C=camps[camp],D=C&&C.delegues;return D&&typeof D==='object'?D:null;}
function delegueCoche(camp,cle){const D=deleguesDe(camp);return!!(D&&D[cle]===true);}
function empechementDelegue(camp,cle){
if(!calculActif())return MOTIF_SANS_DELEGUES;
if(!Object.prototype.hasOwnProperty.call(DELEGUES,cle))return 'Délégué inconnu.';
const D=DELEGUES[cle];
if(generationAcquise(camp)<D.gen)return 'Délégué '+D.nom.toLowerCase()+' : génération '+D.gen+' à rechercher d’abord.';
if(D.brouillard&&!brouillardActif())return MOTIF_CARTE_SANS_BROUILLARD;
return null;
}
function delegueActif(camp,cle){
const C=camps[camp],D=DELEGUES[cle];
if(!calculActif()||!C||C.ia||C.elimine||!D||!delegueCoche(camp,cle)||incidentEnCours(camp))return false;
if(D.brouillard&&!brouillardActif())return false;
return generationEnService(camp)>=D.gen;
}
function etatDelegue(camp,cle){
const D=DELEGUES[cle];
if(!delegueCoche(camp,cle))return 'décoché';
if(incidentEnCours(camp))return 'coupé : incident du modèle ('+secondesModele(camps[camp].incident)+' s)';
if(D.brouillard&&!brouillardActif())return 'sans effet : pas de brouillard de guerre';
const g=generationEnService(camp);
return g>=D.gen?'actif':'en attente : G'+D.gen+' en service requise ('+nomGeneration(g)+' en service)';
}
const AIDES_DELEGUES={
logistique:'collecteurs coincés qui cèdent le passage ; collecteurs menacés qui rentrent au dépôt puis reprennent ; ouvriers sans ordre qui réparent le bâtiment entamé le plus proche',
tactique:'unités sans ordre qui sortent d’une zone de tir annoncée ; blessées (moins de 30 % de leurs points de vie) qui vont se faire réparer, puis reviennent à 80 %',
defense:'unités sans ordre qui vont à la rencontre des ennemis armés à moins de '+DELEGUE.rayonBase+' px d’un bâtiment (environ '+String(DELEGUE.proportion).replace('.',',')+' fois leur force), puis rentrent',
carte:'alerte « armée ennemie en approche » et repère de la dernière position vue sur la carte réduite ('+DELEGUE.repere+' s), seulement ce que vous avez vu',
};
function aideDelegue(camp,cle){
const D=DELEGUES[cle];
return 'Délégué '+D.nom.toLowerCase()+' (G'+D.gen+(D.brouillard?', brouillard de guerre':'')+') : '+AIDES_DELEGUES[cle]
+'. Ne contredit jamais vos ordres, ne dépense rien ; coupé pendant un incident du modèle. État : '+etatDelegue(camp,cle)+'.';
}
function commanderDelegue(camp,cle,actif){
const C=camps[camp];
if(actif){(C.delegues||(C.delegues={}))[cle]=true;return true;}
if(C.delegues){delete C.delegues[cle];if(!Object.keys(C.delegues).length)delete C.delegues;}
for(const u of ents)if(u.camp===camp){if(u.delegue&&u.delegue.de===cle)delete u.delegue;if(cle==='logistique')delete u.delegueImmobile;}
if(cle==='carte')delete C.carte;
return true;
}
function lacherDelegues(liste){for(const u of liste)if(u&&u.delegue)delete u.delegue;}
function leverArretJoueur(liste){for(const u of liste)if(u&&u.arretJoueur)delete u.arretJoueur;}
function librePourDelegue(u){
if(u.mort||u.dans||u.demo||u.arretJoueur)return false;
const m=u.delegue;
if(m){if(u.ordre&&u.ordre!==m.ordre&&u.ordre!==m.reprise){delete u.delegue;return false;}return true;}
return!u.ordre&&!u.gare;
}
function ordreDelegue(u,de,genre,ordre,plus){
const m0=u.delegue,p=m0?{x:m0.x,y:m0.y}:(u.repos?{x:u.repos.x,y:u.repos.y}:{x:u.x,y:u.y});
u.ordre=ordre;u.chemin=null;if(ordre)u.cible=null;
u.delegue=Object.assign({de,genre,ordre,x:p.x,y:p.y,t:temps},plus||null);
return u.delegue;
}
function marquerDelegue(u,de,genre){
const m0=u.delegue,p=m0?{x:m0.x,y:m0.y}:(u.repos?{x:u.repos.x,y:u.repos.y}:{x:u.x,y:u.y});
u.delegue={de,genre,ordre:u.ordre||null,x:p.x,y:p.y,t:temps};
}
function renvoyerDelegue(u){
const m=u.delegue;
if(!m)return;
if(Math.hypot(u.x-m.x,u.y-m.y)<40){delete u.delegue;if(u.ordre===m.ordre)u.ordre=null;return;}
const p=pointLibre(m.x,m.y);
ordreDelegue(u,m.de,'retour',{type:'aller',x:p.x,y:p.y});
}
function ennemisVusDelegue(camp){
const V=brouillardActif()?vueDe(camp):null,L=[];
for(const e of ents){
if(e.est!=='unite'||e.mort||e.demo||e.camp==='N'||e.camp==='X'||!hostile(camp,e.camp)||!e.def.arme||e.def.ouvrier)continue;
if(e.def.avion&&enVol(e))continue;
if(e.camp==='Z'&&(baseFinie()||!connueDeEquipe(cleVue(camp),e)))continue;
if(V&&!entiteVue(V,e))continue;
L.push(e);
}
return{L,V};
}
function zonesDelegue(camp){
const debord={frappe:0,essaim:50,marteau:80},Z=[];
for(const f of effets){
if(f.type==='marqueur'&&f.pouvoir&&f.camp&&f.camp!==camp&&!allies(camp,f.camp))Z.push({x:f.x,y:f.y,r:f.r+(f.pouvoir in debord?debord[f.pouvoir]:80)+15});
else if(f.type==='chargeSol')Z.push({x:f.x,y:f.y,r:f.rayon+15});
}
return Z;
}
function directionCardinale(dx,dy){
if(!dx&&!dy)return 'tout près';
const N=['à l’est','au sud-est','au sud','au sud-ouest','à l’ouest','au nord-ouest','au nord','au nord-est'];
return N[((Math.round(Math.atan2(dy,dx)/(Math.PI/4))%8)+8)%8];
}
function groupesDelegue(intrus,r){
const groupes=[],vu=new Set();
for(const m of intrus){
if(vu.has(m))continue;
const membres=[m];vu.add(m);
for(let k=0;k<membres.length;k++)for(const n of intrus)if(!vu.has(n)&&dist(membres[k],n)<r){vu.add(n);membres.push(n);}
let force=0;for(const e of membres)force+=Math.max(80,valeurCombat(e));
groupes.push({membres,force,tete:barycentre(membres)});
}
return groupes.sort((a,b)=>b.force-a.force);
}
function majDelegues(dt){
if(!calculActif())return;
const P=DELEGUE.periode;
if(Math.floor(temps/P)===Math.floor((temps-dt)/P))return;
for(const id of campsEnJeu()){
if(!deleguesDe(id))continue;
const C=camps[id];
if(C.carte&&C.carte.reperes.length)C.carte.reperes=C.carte.reperes.filter(r=>temps-r.t<=DELEGUE.repere);
if(C.ia||C.elimine)continue;
const actifs=CLES_DELEGUES.filter(k=>delegueActif(id,k));
if(!actifs.length)continue;
reflechirDelegues(id,actifs,dt);
}
}
function reflechirDelegues(camp,actifs,dt){
const uns=[],bats=[];
for(const e of ents)if(e.camp===camp&&!e.mort){if(e.est==='unite')uns.push(e);else if(!e.def.immeuble&&!e.def.extracteur)bats.push(e);}
for(const u of uns){
const m=u.delegue;
if(!m)continue;
if((m.genre==='retour'||m.genre==='reparer')&&u.ordre!==m.ordre)delete u.delegue;
else if((m.genre==='abri'||m.genre==='passage')&&!actifs.includes('logistique'))delete u.delegue;
}
const vus=ennemisVusDelegue(camp);
if(actifs.includes('logistique'))delegueLogistique(camp,uns,vus.L);
let pris=new Set();
if(actifs.includes('tactique'))pris=delegueTactique(camp,uns);
if(actifs.includes('defense'))delegueDefense(camp,uns,bats,vus.L,pris);
if(actifs.includes('carte'))delegueCarte(camp,bats,vus);
}
function delegueLogistique(camp,uns,ennemis){
const menaceSur=(x,y,r)=>ennemis.some(e=>Math.hypot(e.x-x,e.y-y)<r);
for(const c of uns){
if(!c.def.collecteur||c.mort||c.gare)continue;
const m=c.delegue;
if(m&&(m.de!=='logistique'||!librePourDelegue(c)))continue;
if(m&&m.genre==='abri'){
const R=m.reprise,n=R&&R.noeud;
const menace=menaceSur(c.x,c.y,DELEGUE.reprise)||(n&&menaceSur(n.x,n.y,DELEGUE.reprise));
if(menace||temps-m.t<DELEGUE.abriMin){if(!c.ordre)c.inactifT=0;continue;}
delete c.delegue;c.ordre=R&&(!n||n.reste>0)?R:null;c.chemin=null;
continue;
}
if(m&&m.genre==='passage'){
if(c.ordre===m.ordre&&temps-m.t<12)continue;
const R=m.reprise;delete c.delegue;delete c.delegueImmobile;
c.ordre=R&&(!R.noeud||R.noeud.reste>0)?R:null;c.chemin=null;
continue;
}
const o=c.ordre;
if(!o||o.type!=='recolter'){delete c.delegueImmobile;continue;}
const n=o.noeud;
if(menaceSur(c.x,c.y,DELEGUE.menace)||(n&&!o.retour&&dist(c,n)<200&&menaceSur(n.x,n.y,DELEGUE.menace))){
const d=depotProche(c);
if(d&&dist(c,d)>150){
const dx=c.x-d.x,dy=c.y-d.y,dd=Math.hypot(dx,dy)||1,k=(d.rayon||60)+50;
const p=pointLibre(d.x+dx/dd*k,d.y+dy/dd*k);
ordreDelegue(c,'logistique','abri',{type:'aller',x:p.x,y:p.y},{reprise:o});
delete c.delegueImmobile;
continue;
}
}
if(c.travaille){delete c.delegueImmobile;continue;}
const r=c.delegueImmobile;
if(!r||Math.hypot(c.x-r.x,c.y-r.y)>8){c.delegueImmobile={x:c.x,y:c.y,t:temps};continue;}
if(n&&dist(c,n)<120)continue;
if(o.retour){const d=depotProche(c);if(d&&distBord(c,d)<150)continue;}
const duree=temps-r.t;
if(!o.retour&&duree>=DELEGUE.cede){
const d=depotProche(c);
if(!d)continue;
const dx=c.x-d.x,dy=c.y-d.y,dd=Math.hypot(dx,dy)||1,k=(d.rayon||60)+50;
const p=pointLibre(d.x+dx/dd*k,d.y+dy/dd*k);
ordreDelegue(c,'logistique','passage',{type:'aller',x:p.x,y:p.y},{reprise:o});
delete c.delegueImmobile;
}else if(o.retour&&duree>=DELEGUE.recule&&n){
const dx=n.x-c.x,dy=n.y-c.y,dd=Math.hypot(dx,dy)||1,k=Math.min(160,dd);
const p=pointLibre(c.x+dx/dd*k,c.y+dy/dd*k);
ordreDelegue(c,'logistique','passage',{type:'aller',x:p.x,y:p.y},{reprise:o});
delete c.delegueImmobile;
}
}
for(const u of uns){
if(!u.def.ouvrier||!librePourDelegue(u))continue;
const m=u.delegue;
if(m&&(m.de!=='logistique'||u.ordre===m.ordre))continue;
if(m)delete u.delegue;
const b=batimentAReparer(u,DELEGUE.reparation);
if(b)ordreDelegue(u,'logistique','reparer',{type:'reparer',bat:b});
}
}
function delegueTactique(camp,uns){
const pris=new Set(),zones=zonesDelegue(camp);
const karsk=camps[camp].faction==='karsk';
const reparateurs=uns.filter(r=>r.def.repare&&!r.mort);
for(const u of uns){
if(u.def.ouvrier||u.def.collecteur||u.def.avion||!(u.def.arme||u.def.repare)||!librePourDelegue(u))continue;
const m=u.delegue;
if(m&&m.de!=='tactique'&&m.de!=='defense'&&m.genre!=='retour')continue;
if(!enVol(u)){
const z=zones.find(z=>Math.hypot(u.x-z.x,u.y-z.y)<=z.r+10);
if(z){
const dx=u.x-z.x,dy=u.y-z.y,d=Math.hypot(dx,dy),k=(z.r+40)/(d||1);
const p=pointLibre(z.x+(d?dx:1)*k,z.y+dy*k);
if(!(m&&m.genre==='esquive'&&u.ordre&&Math.hypot(u.ordre.x-p.x,u.ordre.y-p.y)<30))ordreDelegue(u,'tactique','esquive',{type:'aller',x:p.x,y:p.y});
pris.add(u);continue;
}
if(m&&m.genre==='esquive'){
if(u.ordre===m.ordre||zones.some(z=>Math.hypot(m.x-z.x,m.y-z.y)<=z.r+10)){pris.add(u);continue;}
renvoyerDelegue(u);pris.add(u);continue;
}
}
if(!u.def.arme)continue;
if(m&&m.genre==='repli'){
if(u.pv>=u.pvMax*DELEGUE.reprisePv||temps-m.t>DELEGUE.repliMax)renvoyerDelegue(u);
pris.add(u);continue;
}
if(m&&m.genre==='retour')continue;
if(u.pv<u.pvMax*DELEGUE.repliPv&&!u.def.aerien){
const genre=u.def.forme==='infanterie'?'infanterie':'vehicules';
const rep=plusProche(u,reparateurs.filter(r=>r.def.soigne===genre));
const abri=rep||(karsk?depotProche(u):null);
if(abri&&dist(u,abri)>120){
const p=pointLibre(abri.x+(abri.est==='batiment'?(abri.rayon||60)+30:40),abri.y);
ordreDelegue(u,'tactique','repli',{type:'aller',x:p.x,y:p.y});
pris.add(u);continue;
}
}
}
return pris;
}
function delegueDefense(camp,uns,bats,ennemis,pris){
const intrus=ennemis.filter(e=>bats.some(b=>dist(b,e)<DELEGUE.rayonBase));
const groupes=groupesDelegue(intrus,DELEGUE.groupe);
const libres=uns.filter(u=>u.def.arme&&!u.def.ouvrier&&!u.def.collecteur&&!u.def.avion&&!pris.has(u)&&libreDefense(u));
const engages=new Set();
for(const g of groupes){
const besoin=DELEGUE.proportion*g.force;
const cand=libres.filter(u=>!engages.has(u)&&g.membres.some(e=>peutCibler(u,e)&&efficacite(u.def.arme,e)>0))
.map(u=>({u,d:dist(u,g.tete)})).filter(c=>c.d<=DELEGUE.poursuite).sort((a,b)=>a.d-b.d);
let engage=0;
for(const{u}of cand){
if(engage>=besoin)break;
engages.add(u);engage+=valeurCombat(u);
const m=u.delegue;
if(u.cible&&g.membres.includes(u.cible)){if(!m||m.genre!=='defense')marquerDelegue(u,'defense','defense');continue;}
if(m&&m.genre==='defense'&&u.ordre&&u.ordre.type==='attaqueDeplacement'&&Math.hypot(u.ordre.x-g.tete.x,u.ordre.y-g.tete.y)<=120)continue;
ordreDelegue(u,'defense','defense',{type:'attaqueDeplacement',x:g.tete.x,y:g.tete.y});
}
}
for(const u of libres)if(!engages.has(u)&&u.delegue&&u.delegue.genre==='defense')renvoyerDelegue(u);
}
function libreDefense(u){
if(!librePourDelegue(u))return false;
const m=u.delegue;
return!m||m.genre==='defense'||(m.genre==='retour'&&m.de==='defense');
}
function delegueCarte(camp,bats,vus){
const C=camps[camp],K=C.carte||(C.carte={alerteT:0,suivi:{},reperes:[]}),V=vus.V;
if(!V)return;
const cases=new Map(),T=DELEGUE.repereCase;
for(const e of vus.L){
const k=Math.floor(e.x/T)+Math.floor(e.y/T)*1000,c=cases.get(k);
if(c){c.x+=e.x;c.y+=e.y;c.n++;}else cases.set(k,{x:e.x,y:e.y,n:1});
}
K.reperes=K.reperes.filter(r=>temps-r.t<=DELEGUE.repere&&!pointVu(V,r.x,r.y,0));
for(const c of cases.values())K.reperes.push({x:Math.round(c.x/c.n),y:Math.round(c.y/c.n),n:c.n,t:temps});
if(K.reperes.length>DELEGUE.reperesMax)K.reperes.splice(0,K.reperes.length-DELEGUE.reperesMax);
const S=DELEGUE.suivi;
if(Math.floor(temps/S)===Math.floor((temps-DELEGUE.periode)/S)||!bats.length)return;
const suivi={},proches=[];
for(const e of vus.L){
let d=Infinity;for(const b of bats){const x=dist(b,e);if(x<d)d=x;}
if(d>DELEGUE.approche)continue;
const avant=K.suivi[e.id];
suivi[e.id]=Math.round(d);
if(typeof avant==='number'&&d<avant-DELEGUE.approcheGain)proches.push(e);
}
K.suivi=suivi;
if(proches.length>=DELEGUE.approcheMin&&temps>=K.alerteT){
const qg=bats.find(b=>b.type==='qg')||bats[0],g=barycentre(proches);
notifier(camp,texteApprocheDelegue(proches.length,directionCardinale(g.x-qg.x,g.y-qg.y)),'alerte');
K.alerteT=temps+DELEGUE.alertePause;
}
}
function texteApprocheDelegue(n,ou){return 'Lecture de la carte : armée ennemie en approche '+ou+' ('+n+' unités vues).';}
function brouillardActif(){
return!MISSION&&!window.MODE_DEMO&&(modeReseau===null?optionBrouillard===true:brouillardEnLigne===true);
}
let memoireVue={};
let brouillardT=0;
function reinitialiserBrouillard(){memoireVue={};brouillardT=0;vueLocaleCourante=null;connexions=null;reinitialiserEncart();}
function sourcesVue(equipe,commences){
const S=[];
for(let i=0;i<ents.length;i++){
const e=ents[i];
if(e.mort||e.camp==='N'||e.camp==='X'||equipeDe(e.camp)!==equipe)continue;
if(commences&&e.enCours&&!(e.progres>0))continue;
S.push({x:e.x,y:e.y,r:e.est==='unite'?BROUILLARD.vueUnite:e.type==='qg'?BROUILLARD.vueQG:BROUILLARD.vueBatiment});
}
return S;
}
function parcoursSatellite(){
const D=BATIMENTS.lanceur.satellite,pas=D.zone*D.pas,cols=Math.max(1,Math.ceil(LARG/pas)),duree=(HAUT+D.zone)/D.vitesse;
return{pas,cols,duree,tour:cols*duree};
}
function zoneSatellite(t,decalage){
const D=BATIMENTS.lanceur.satellite,P=parcoursSatellite();
let u=((+t||0)+(decalage||0)*P.tour)%P.tour;if(u<0)u+=P.tour;
const col=Math.min(P.cols-1,Math.floor(u/P.duree));
return{x:col*P.pas,y:-D.zone+(u-col*P.duree)*D.vitesse,l:D.zone,h:D.zone};
}
function zonesSatellites(equipe,yeux){
const Z=[];
if(!brouillardActif())return Z;
const rangs={};let j=0;
for(const id of campsEnJeu())if(equipeDe(id)===equipe)rangs[id]=j++;
const part=1/(2*Math.max(4,j));
for(let k=0;k<ents.length;k++){
const b=ents[k];
if(!b.sat||b.mort||b.enCours||!(b.sat.stock>0)||rangs[b.camp]===undefined||(yeux&&!yeux.has(b.camp)))continue;
if(b.arret||campBrouille(b.camp))continue;
for(let i=0;i<b.sat.stock;i++)Z.push(zoneSatellite(temps,i/2+rangs[b.camp]*part));
}
return Z;
}
const MOTIF_SANS_BROUILLARD='Le lanceur de satellites ne sert qu’avec le brouillard de guerre.';
const MOTIF_UN_LANCEUR='Un seul lanceur de satellites par camp.';
const MOTIF_SATELLITES_PLEINS='Deux satellites au plus, en orbite ou en préparation.';
function empechementLanceur(camp,type){
const D=BATIMENTS[type];
if(!D||!D.satellite)return null;
let n=0;
for(const b of ents)if(b.est==='batiment'&&b.camp===camp&&!b.mort&&b.type===type)n++;
return n>=D.satellite.limite?MOTIF_UN_LANCEUR:null;
}
function empechementSatellite(b){
if(!estLanceur(b)||b.mort||!b.sat)return 'Ce bâtiment ne lance pas de satellite.';
if(!brouillardActif())return MOTIF_SANS_BROUILLARD;
if(b.enCours)return 'Le lanceur est encore en construction.';
const q=b.sat,D=b.def.satellite;
if(q.stock+q.fab>=D.max)return D.max===2?MOTIF_SATELLITES_PLEINS:D.max+' satellites au plus, en orbite ou en préparation.';
const C=camps[b.camp];
if(!C||C.reserves<D.cout)return MOTIF_RESERVES;
return null;
}
function commanderSatellite(b){
const motif=empechementSatellite(b);
if(motif){if(b&&b.camp)notifier(b.camp,motif,motif===MOTIF_RESERVES?'alerte':undefined);return false;}
const q=b.sat,D=b.def.satellite;
camps[b.camp].reserves-=D.cout;
if(q.fab===0)q.fabT=D.temps;
q.fab++;
return true;
}
function majLanceur(b,dt){
const q=b.sat,D=b.def.satellite;
if(q.fab<=0)return;
q.fabT-=dt;
if(q.fabT>0)return;
q.fab--;q.stock++;
q.fabT=q.fab>0?q.fabT+D.temps:0;
notifier(b.camp,'Satellite en orbite ('+q.stock+' sur '+D.max+').','succes');
}
function ligneEtatLanceur(b,proprietaire){
const D=b.def.satellite;
if(!proprietaire||!b.sat)return 'Lanceur de satellites';
const q=b.sat;
return 'Satellites en orbite : '+q.stock+' / '+D.max+(q.fab>0?' · lancement dans '+Math.max(1,Math.ceil(q.fabT-1e-6))+' s'+(q.fab>1?' (+'+(q.fab-1)+' en attente)':''):'');
}
function vueEquipe(equipe){return{cle:equipe,equipe,sources:sourcesVue(equipe),zones:zonesSatellites(equipe)};}
function vueParJoueur(){return brouillardActif();}
function cleVue(camp){return vueParJoueur()?camp:equipeDe(camp);}
function memoireDe(camp){return memoireVue[cleVue(camp)];}
function yeuxDe(camp){return new Set([camp].concat(relies(camp)));}
const CONNEXION={
reponseIA:2,
demande:60,
cout:500,
pause:120,
apresCoupure:180,
echecCoupure:0.4,
delaiEvasion:60,
delaiChaine:60,
premier:10,periode:45,
bugs:{panne:20,courant:15,brouillage:30,defense:20,usine:30},
vitesseUsine:0.5,
antivirus:{cout:1000,duree:45},
tolerance:2,
epargne:16,
don:{montants:[100,300],plafond:300,periode:20,demande:300,resteIA:600},
};
const BUGS_LIEN=Object.keys(CONNEXION.bugs);
let connexions=null;
function nouvellesConnexions(camp){return{graine:graineHostile(camp),paires:{},attente:[],infections:{},ralentis:{},dons:{}};}
function clePaire(a,b){return CAMPS_JOUEURS.indexOf(a)<CAMPS_JOUEURS.indexOf(b)?a+'-'+b:b+'-'+a;}
function paireDe(a,b){return connexions===null?null:connexions.paires[clePaire(a,b)]||null;}
function relies(camp){return connexions===null?[]:CAMPS_JOUEURS.filter(k=>k!==camp&&enVie(k)&&enVie(camp)&&(paireDe(camp,k)||{}).etat==='active');}
function infecteParLien(camp){return connexions!==null&&Object.prototype.hasOwnProperty.call(connexions.infections,camp);}
function etatLien(camp,allie){
const P=paireDe(camp,allie);
if(!P)return{etat:'aucune',reste:0};
if(P.etat==='active')return{etat:'active',reste:0};
if(P.etat==='demande')return{etat:P.par===camp?'demande':'recue',reste:Math.max(0,P.t+CONNEXION.demande-temps)};
const reste=P.t+(P.etat==='refusee'?CONNEXION.pause:CONNEXION.apresCoupure)-temps;
return reste>1e-6?{etat:'pause',reste}:{etat:'aucune',reste:0};
}
const MOTIF_LIEN_MISSION='Pas de connexion entre alliés en mission.',MOTIF_COUPURE_RATEE='La coupure a échoué : plus d’essai tant que cette menace dure.';
function lienPossible(){return!MISSION&&!window.MODE_DEMO;}
function motifCoutLien(camp){
const n=CONNEXION.cout,r=camps[camp].reserves;
return r>=n?null:'Il faut '+n+' réserves pour établir une connexion (vous en avez '+Math.max(0,Math.floor(r))+').';
}
function empechementLien(camp,type,allie,oui){
if(!lienPossible())return MOTIF_LIEN_MISSION;
if(typeof allie!=='string'||!CAMPS_JOUEURS.includes(allie)||allie===camp||!enVie(allie)||equipeDe(allie)!==equipeDe(camp))return 'Ce camp n’est pas un allié en jeu.';
const E=etatLien(camp,allie);
if(type==='repondreLien'&&E.etat==='recue'&&oui===true)return motifCoutLien(camp)||(motifCoutLien(allie)?'Le camp '+nomCamp(allie)+' n’a pas les '+CONNEXION.cout+' réserves de la connexion.':null);
if(type==='repondreLien')return E.etat==='recue'?null:'Aucune demande de connexion de ce camp.';
if(type==='couperLien')return E.etat==='active'?(coupureRatee(camp,allie)?MOTIF_COUPURE_RATEE:null):'Aucune connexion avec ce camp.';
if(E.etat==='active')return 'Déjà connecté au camp '+nomCamp(allie)+'.';
if(E.etat==='demande'||E.etat==='recue')return 'Une demande de connexion est déjà ouverte avec le camp '+nomCamp(allie)+'.';
return E.etat==='pause'?'Nouvelle demande possible dans '+secondesModele(E.reste)+' s.':motifCoutLien(camp);
}
function menacesLien(a,b){
if(connexions===null)return[];
const cle=clePaire(a,b),s=DERIVE.avertissements[DERIVE.avertissements.length-1];
return[a,b].filter(k=>deriveDe(k)>=s&&!incidentEnCours(k)&&deriveParSeconde(generationEnService(k))>0).map(k=>'derive-'+k)
.concat(connexions.attente.filter(x=>clePaire(x.de,x.vers)===cle).map(x=>(x.chaine?'chaine-':'evasion-')+x.vers));
}
function clesMenace(a,b){return['derive-','evasion-','chaine-'].flatMap(m=>[m+a,m+b]);}
function coupureRatee(a,b){const P=paireDe(a,b);return!!P&&P.rate!==null&&menacesLien(a,b).some(m=>P.rate.includes(m));}
function tirageCoupure(a,b){
const P=paireDe(a,b);P.tirages++;
let h=2166136261>>>0;
for(const n of[connexions.graine,CAMPS_JOUEURS.indexOf(a)+CAMPS_JOUEURS.indexOf(b),CAMPS_JOUEURS.indexOf(a)*CAMPS_JOUEURS.indexOf(b),P.tirages])h=Math.imul(h^n,16777619)>>>0;
return tirageGraine({graine:h});
}
function poserPaire(a,b,etat,par){
const P=connexions.paires[clePaire(a,b)]||(connexions.paires[clePaire(a,b)]={etat,par,t:temps,infections:{},tirages:0,rate:null});
P.etat=etat;P.par=par;P.t=temps;P.rate=null;
if(vuesDuPas!==null)vuesDuPas={};
return P;
}
function demanderLien(camp,allie){
if(connexions===null)connexions=nouvellesConnexions(camp);
poserPaire(camp,allie,'demande',camp);
notifier(camp,'Demande de connexion envoyée au camp '+nomCamp(allie)+'.');
notifier(allie,'Le camp '+nomCamp(camp)+' demande la connexion.','alerte');
}
function repondreLien(camp,allie,oui,gratuit){
poserPaire(camp,allie,oui?'active':'refusee',allie);
if(!oui){notifier(allie,'Le camp '+nomCamp(camp)+' refuse la connexion'+(infecteParLien(camp)?' : ses systèmes sont infectés.':camps[camp].ia&&motifCoutLien(camp)?' : il n’a pas '+CONNEXION.cout+' réserves.':'.'));return;}
if(!gratuit)for(const k of[camp,allie])camps[k].reserves-=CONNEXION.cout;
for(const[a,b]of[[camp,allie],[allie,camp]])notifier(a,'Connexion établie avec le camp '+nomCamp(b)+(vueParJoueur()?' : chacun voit ce que l’autre voit.':'.'),'succes');
if(vueParJoueur())partagerMemoire(camp,allie);
for(const[de,vers]of[[camp,allie],[allie,camp]]){
programmerChaine(de,[vers]);
if(contagionOuverte(de))programmerContagion(de,[vers]);
else if(deriveDe(de)>=DERIVE.avertissements[DERIVE.avertissements.length-1]&&!incidentEnCours(de))avertirLies(de,[vers]);
}
}
function couperLien(camp,allie){
const M=menacesLien(camp,allie);
if(M.length&&tirageCoupure(camp,allie)<CONNEXION.echecCoupure){
paireDe(camp,allie).rate=M;
const X=infecteParLien(camp)?[]:connexions.attente.filter(x=>x.de===allie&&x.vers===camp);
connexions.attente=connexions.attente.filter(x=>!X.includes(x));
notifier(camp,'La coupure de la connexion avec le camp '+nomCamp(allie)+' a échoué'+(X.length?' : l’infection nous atteint.':' : elle reste ouverte, plus d’essai tant que la menace dure.'),'alerte');
notifier(allie,'Le camp '+nomCamp(camp)+' a voulu couper notre connexion, sans y parvenir.');
propager(X.map(x=>[x.vers,x.de,!x.chaine,x.chaine]));
return;
}
poserPaire(camp,allie,'coupee',camp);
const sauves=connexions.attente.filter(x=>clePaire(x.de,x.vers)===clePaire(camp,allie));
connexions.attente=connexions.attente.filter(x=>!sauves.includes(x));
for(const[a,b]of[[camp,allie],[allie,camp]])notifier(a,'Connexion avec le camp '+nomCamp(b)+' coupée. Nouvelle demande possible dans '+CONNEXION.apresCoupure/60+' min.');
for(const x of sauves)notifier(x.vers,texteDangerEcarte(x),'succes');
}
const TEXTE_DANGER_ECARTE='Connexion coupée ou modèle purgé : nos systèmes ne seront pas infectés.',TEXTE_CHAINE_ECARTEE='Connexion coupée ou allié guéri : nos systèmes ne seront pas infectés.';
function texteDangerEcarte(x){return x.chaine?TEXTE_CHAINE_ECARTEE:TEXTE_DANGER_ECARTE;}
function partagerMemoire(a,b){
const suivis=campsSuivis(),B=baseMasquee()?iaHostile.base:null;
const dons=[[a,b],[b,a]].map(([de,vers])=>[vers,Object.values(memoireDe(de)||{}).filter(s=>!s.aNous),
B?batimentsHostiles().filter(z=>connueDeEquipe(cleVue(de),z)&&!connueDeEquipe(cleVue(vers),z)):[],!!B&&baseConnue(cleVue(de))]);
for(const[vers,S,Z,connue]of dons){
const avant=roleMonde==='hote'?new Set(Object.keys(memoireDe(vers)||{})):null;
if(suivis.includes(vers)){
const M=memoireVue[cleVue(vers)]||(memoireVue[cleVue(vers)]={});
for(const s of S)if(!Object.prototype.hasOwnProperty.call(M,s.id))M[s.id]=Object.assign({},s);
}
if(Z.length&&suivis.includes(vers)){const M=memoireVue[cleVue(vers)];for(const z of Z)if(!souvenirDans(M,z.id))M[z.id]=souvenirDe(z);}
if(Z.length)trouverBase(cleVue(vers),Z);
else if(connue&&!baseConnue(cleVue(vers)))B.decouverte[cleVue(vers)]=temps;
if(avant!==null)donnerMemoire(vers,Object.keys(memoireDe(vers)||{}).filter(id=>!avant.has(id)));
}
}
const MOTIF_DON_EN_LIGNE='L’envoi de réserves n’est pas encore possible en ligne.',MOTIF_DON_REFUSE='il en a besoin pour lui-même.';
function donPossible(){return lienPossible()&&roleMonde===null;}
function donsRecents(camp){const D=connexions!==null&&connexions.dons&&connexions.dons[camp]||[];return D.filter(d=>temps<d.t+CONNEXION.don.periode-1e-6);}
function resteDon(camp){return CONNEXION.don.plafond-donsRecents(camp).reduce((s,d)=>s+d.n,0);}
function attenteDon(camp,n){
let libre=resteDon(camp);
for(const d of donsRecents(camp)){if(libre>=n)break;libre+=d.n;if(libre>=n)return d.t+CONNEXION.don.periode-temps;}
return 0;
}
function empechementDon(camp,type,allie,n){
if(!lienPossible())return MOTIF_LIEN_MISSION;
if(!donPossible())return MOTIF_DON_EN_LIGNE;
if(typeof allie!=='string'||!relies(camp).includes(allie)||equipeDe(allie)!==equipeDe(camp))return 'Aucune connexion avec ce camp.';
const D=CONNEXION.don;
if(type==='demanderDon'){
if(!camps[allie].ia)return 'Seul un ordinateur répond à cette demande.';
const s=attenteDon(allie,D.demande);
return s>0?'Le camp '+nomCamp(allie)+' a déjà donné : nouvelle demande possible dans '+secondesModele(s)+' s.':null;
}
if(!D.montants.includes(n))return 'Montant non permis.';
const s=attenteDon(camp,n);
if(s>0)return 'Plafond de '+D.plafond+' réserves toutes les '+D.periode+' s : attendez '+secondesModele(s)+' s.';
return camps[camp].reserves>=n?null:'Il faut '+n+' réserves (vous en avez '+Math.max(0,Math.floor(camps[camp].reserves))+').';
}
function donner(camp,allie,n){
connexions.dons[camp]=donsRecents(camp).concat([{t:temps,n}]);
camps[camp].reserves-=n;camps[allie].reserves+=n;
notifier(camp,n+' réserves envoyées au camp '+nomCamp(allie)+'.','succes');
notifier(allie,'Le camp '+nomCamp(camp)+' nous envoie '+n+' réserves.','succes');
}
function ordinateurDonne(id){
const M=etatsIA[id]&&etatsIA[id].modeles,D=CONNEXION.don;
return camps[id].reserves-D.demande>=Math.max(D.resteIA,M&&M.garde||0);
}
function demanderDon(camp,allie){
if(!ordinateurDonne(allie)||!executerOrdre(allie,{type:'donner',allie:camp,montant:CONNEXION.don.demande}).ok)notifier(camp,'Le camp '+nomCamp(allie)+' refuse d’envoyer '+CONNEXION.don.demande+' réserves : '+MOTIF_DON_REFUSE);
}
function texteDon(camp){
const D=CONNEXION.don,r=resteDon(camp),min=Math.min(...D.montants),a=Math.max(0,Math.floor(camps[camp].reserves));
if(r<min)return 'Envoi : plafond atteint, attendez '+secondesModele(attenteDon(camp,min))+' s.';
if(a<min)return 'Envoi : il faut au moins '+min+' réserves (vous en avez '+a+').';
if(r<D.plafond)return 'Envoi : encore '+r+' tout de suite, '+D.plafond+' dans '+secondesModele(attenteDon(camp,D.plafond))+' s.';
return 'Envoi : '+D.plafond+' réserves au plus toutes les '+D.periode+' s'+(a<D.plafond?' (vous en avez '+a+').':'.');
}
function texteDemandeDon(allie){const s=attenteDon(allie,CONNEXION.don.demande);return s>0?'Il pourra redonner dans '+secondesModele(s)+' s.':'';}
function majConnexions(){
for(const cle of Object.keys(connexions.paires)){
const P=connexions.paires[cle];
if(P.etat!=='demande')continue;
const vers=cle.split('-').find(k=>k!==P.par),age=temps-P.t;
const oui=!infecteParLien(vers)&&!motifCoutLien(vers),attend=camps[vers].ia&&oui&&!!motifCoutLien(P.par);
if(camps[vers].ia&&!attend&&age>=CONNEXION.reponseIA-1e-6)executerOrdre(vers,{type:'repondreLien',allie:P.par,oui});
else if(age>=CONNEXION.demande-1e-6){notifier(P.par,attend?'Demande de connexion au camp '+nomCamp(vers)+' abandonnée : il vous manque des réserves ('+CONNEXION.cout+').':'Le camp '+nomCamp(vers)+' n’a pas répondu à la demande de connexion.');poserPaire(vers,P.par,'refusee',P.par);}
}
const echues=[];
for(const x of connexions.attente.slice()){
const tient=x.chaine?relies(x.de).includes(x.vers)&&infecteParLien(x.de):relies(x.de).includes(x.vers)&&modeleEchappe(x.de);
if(tient&&(temps<x.a-1e-6||(!x.chaine&&foyersEnPurge(x.de))))continue;
connexions.attente.splice(connexions.attente.indexOf(x),1);
const I=x.chaine?connexions.infections[x.de]:null,gueri=!!I&&I.antivirus!==null&&I.antivirus<=x.a+1e-6;
if(tient&&!gueri)echues.push([x.vers,x.de,!x.chaine,x.chaine]);else notifier(x.vers,texteDangerEcarte(x),'succes');
}
propager(echues);
for(const camp of Object.keys(connexions.infections)){
const I=connexions.infections[camp];
if(I.antivirus!==null&&temps>=I.antivirus-1e-6){finirAntivirus(camp);continue;}
if(temps<I.prochain-1e-6)continue;
I.prochain+=CONNEXION.periode;
lancerBug(camp);
}
for(const id of Object.keys(connexions.ralentis))if(temps>=connexions.ralentis[id].fin-1e-6)delete connexions.ralentis[id];
if(connexions.dons)for(const id of Object.keys(connexions.dons)){const L=donsRecents(id);if(L.length)connexions.dons[id]=L;else delete connexions.dons[id];}
for(const cle of Object.keys(connexions.paires)){const P=connexions.paires[cle];if(P.rate!==null&&!coupureRatee(...cle.split('-')))P.rate=null;}
}
function avertirLies(camp,vers){
const L=vers||relies(camp);
if(!L.length)return;
notifier(camp,'Nos alliés connectés seront infectés à '+DERIVE.max+'.','alerte');
for(const k of L){
notifier(k,'Le modèle du camp '+nomCamp(camp)+' dérive ('+Math.floor(deriveDe(camp)+1e-9)+' sur '+DERIVE.max+'). À '+DERIVE.max+', il nous infecte par la connexion. Coupez-la pour l’éviter.','alerte');
montrerLien(k,camp);
}
}
function contaminerParDerive(camp){propager(relies(camp).map(k=>[k,camp,false,false]));}
function propager(L){
const N=L.filter(x=>contaminer(...x)).map(x=>x[0]);
for(const camp of N)programmerChaine(camp);
return N.length;
}
function programmerChaine(camp,vers){
if(!infecteParLien(camp))return;
const s=CONNEXION.delaiChaine,L=(vers||relies(camp)).filter(k=>k!==connexions.infections[camp].source&&!infecteParLien(k)&&!connexions.attente.some(x=>x.chaine&&x.de===camp&&x.vers===k));
if(!L.length)return;
notifier(camp,'Nos systèmes infectés atteignent nos alliés connectés dans '+s+' s, sauf antivirus fini ou connexion coupée avant.','alerte');
for(const k of L){
connexions.attente.push({de:camp,vers:k,a:temps+s,chaine:true});
notifier(k,'Le camp '+nomCamp(camp)+' est infecté : l’infection nous atteint dans '+s+' s par la connexion. Coupez-la pour l’éviter.','alerte');
montrerLien(k,camp);
}
}
function contagionOuverte(camp){return modeleEchappe(camp)&&temps<iaHostile.t+CONNEXION.delaiEvasion-1e-6;}
function foyersEnPurge(camp){const L=foyersDuCamp(camp);return L.length>0&&L.every(b=>foyerDe(b).purge!==null);}
function purgeManquee(camp){
for(const x of connexions.attente.filter(y=>y.de===camp&&!y.chaine&&temps>=y.a-1e-6)){connexions.attente.splice(connexions.attente.indexOf(x),1);propager([[x.vers,camp,true,false]]);}
}
function programmerContagion(camp,vers){
if(!contagionOuverte(camp))return;
const a=iaHostile.t+CONNEXION.delaiEvasion,s=secondesModele(a-temps),L=(vers||relies(camp)).filter(k=>!connexions.attente.some(x=>!x.chaine&&x.de===camp&&x.vers===k));
if(!L.length)return;
notifier(camp,'Nos alliés connectés seront infectés dans '+s+' s par notre modèle évadé.','alerte');
for(const k of L){
connexions.attente.push({de:camp,vers:k,a,chaine:false});
notifier(k,'Le modèle évadé du camp '+nomCamp(camp)+' nous atteint dans '+s+' s par la connexion. Coupez-la pour l’éviter.','alerte');
montrerLien(k,camp);
}
}
function contaminer(vers,de,evasion,chaine){
if(infecteParLien(vers))return false;
connexions.infections[vers]={source:de,evasion:evasion===true,chaine:chaine===true,t:temps,prochain:temps+CONNEXION.premier,dernier:null,antivirus:null};
connexions.attente=connexions.attente.filter(x=>!x.chaine||x.vers!==vers);
const P=paireDe(de,vers);if(P)P.infections[vers]=(P.infections[vers]||0)+1;
notifier(vers,'Nos systèmes sont infectés par '+(chaine?'le camp '+nomCamp(de)+', infecté lui aussi':'l’IA du camp '+nomCamp(de))+' : un bug toutes les '+CONNEXION.periode+' s, jusqu’à l’antivirus.','alerte');
notifier(de,(chaine?'Nos systèmes infectés ont contaminé':'Notre modèle a infecté')+' le camp '+nomCamp(vers)+' par la connexion.','alerte');
sonHostile(vers);
return true;
}
function estDefenseLien(b){return!!b.def.arme||estBatterie(b);}
function estCentrale(b){return!!b.def.calcul&&b.def.calcul.genre==='centrale';}
function ciblesBug(camp,cle){
if(cle==='brouillage')return campBrouille(camp)?[]:ents.filter(b=>b.est==='batiment'&&!b.mort&&!b.enCours&&b.camp===camp&&(estRadar(b)||estLanceur(b)));
const L=candidatsIncident(camp).filter(b=>!b.def.depot&&!estAnnexe(b)&&!foyerDe(b));
return cle==='courant'?L.filter(estCentrale):cle==='defense'?L.filter(estDefenseLien):cle==='usine'?L.filter(b=>b.type==='usine'&&!usineRalentie(b))
:L.filter(b=>!estCentrale(b)&&!estDefenseLien(b));
}
function bugsPossibles(camp){return BUGS_LIEN.filter(k=>ciblesBug(camp,k).length>0);}
function lancerBug(camp,cle){
const I=connexions.infections[camp],L=cle?[cle]:bugsPossibles(camp).filter(k=>k!==I.dernier);
if(!L.length){I.dernier=null;return false;}
const k=L[Math.floor(tirageGraine(connexions)*L.length)],T=ciblesBug(camp,k),s=CONNEXION.bugs[k],tete='Système infecté : ';
if(!T.length)return false;
I.dernier=k;
const arreter=b=>{b.arret={reste:s,par:'X',hostile:'lien'};b.cible=null;};
if(k==='courant'){T.forEach(arreter);notifier(camp,tete+'centrales coupées '+s+' s.','alerte');return true;}
if(k==='brouillage'){camps[camp].brouille={par:'X',reste:s,hostile:'lien'};notifier(camp,tete+'radars et satellites aveugles '+s+' s.','alerte');return true;}
const b=T[Math.floor(tirageGraine(connexions)*T.length)];
if(k==='usine'){connexions.ralentis[b.id]={camp,fin:temps+s};notifier(camp,tete+b.def.nom+' à demi-vitesse '+s+' s.','alerte');return true;}
arreter(b);
notifier(camp,tete+b.def.nom+' à l’arrêt '+s+' s.','alerte');
return true;
}
function usineRalentie(b){return connexions!==null&&Object.prototype.hasOwnProperty.call(connexions.ralentis,b.id);}
function courantCoupeParLien(camp){return infecteParLien(camp)&&ents.some(b=>b.camp===camp&&!b.mort&&b.arret&&b.arret.hostile==='lien'&&estCentrale(b));}
const MOTIF_PAS_INFECTE='Nos systèmes ne sont pas infectés.';
function empechementAntivirus(camp){
if(!infecteParLien(camp))return MOTIF_PAS_INFECTE;
const I=connexions.infections[camp],n=CONNEXION.antivirus.cout,C=camps[camp];
if(I.antivirus!==null)return 'Antivirus en cours : encore '+secondesModele(I.antivirus-temps)+' s.';
return C.reserves>=n?null:'Il faut '+n.toLocaleString('fr-FR')+' réserves (vous en avez '+Math.max(0,Math.floor(C.reserves)).toLocaleString('fr-FR')+'). Vos collecteurs ne sont jamais touchés.';
}
function lancerAntivirus(camp){
if(empechementAntivirus(camp))return false;
camps[camp].reserves-=CONNEXION.antivirus.cout;
connexions.infections[camp].antivirus=temps+CONNEXION.antivirus.duree;
notifier(camp,'Antivirus lancé : nos systèmes seront sains dans '+CONNEXION.antivirus.duree+' s.','succes');
return true;
}
function finirAntivirus(camp){
delete connexions.infections[camp];
leverEffetsLien(camp);
notifier(camp,'Antivirus terminé : nos systèmes sont sains.','succes');
const sauves=connexions.attente.filter(x=>x.chaine&&x.de===camp);
connexions.attente=connexions.attente.filter(x=>!sauves.includes(x));
for(const x of sauves)notifier(x.vers,texteDangerEcarte(x),'succes');
}
function leverEffetsLien(camp){
for(const b of ents)if(b.est==='batiment'&&b.camp===camp&&b.arret&&b.arret.hostile==='lien'){delete b.arret;b.cible=null;}
const C=camps[camp];
if(C&&C.brouille&&C.brouille.hostile==='lien')delete C.brouille;
for(const id of Object.keys(connexions.ralentis))if(connexions.ralentis[id].camp===camp)delete connexions.ralentis[id];
}
function connexionIA(id,M){
if(!infecteParLien(id))return;
const I=connexions.infections[id],P=paireDe(id,I.source);
if(P&&P.etat==='active'&&(P.infections[id]||0)>=CONNEXION.tolerance)ordreModeleIA(id,{type:'couperLien',allie:I.source});
if(!empechementAntivirus(id)&&!((M.garde||0)>=camps[id].reserves)&&ordreModeleIA(id,{type:'antivirus'}))M.ep=0;
}
function retirerConnexions(camp){
const C=connexions;
for(const cle of Object.keys(C.paires))if(cle.split('-').includes(camp))delete C.paires[cle];
C.attente=C.attente.filter(x=>x.de!==camp&&x.vers!==camp);
delete C.infections[camp];
if(C.dons)delete C.dons[camp];
leverEffetsLien(camp);
if(vuesDuPas!==null)vuesDuPas={};
}
window.essaiConnexion={
allies(camp){const c=camp||campLocal();return campsEnJeu().filter(k=>k!==c&&enVie(k)&&equipeDe(k)===equipeDe(c));},
relier(allie,camp){
const c=camp||campLocal(),k=allie||this.allies(c)[0];
if(!lienPossible()||!k||!enVie(c)||!this.allies(c).includes(k)||relies(c).includes(k))return false;
if(connexions===null)connexions=nouvellesConnexions(c);
poserPaire(c,k,'demande',c);repondreLien(k,c,true,true);
return true;
},
demandeRecue(allie){const k=allie||this.allies()[0];return!!k&&executerOrdre(k,{type:'demanderLien',allie:campLocal()}).ok;},
contaminer(camp,de,evasion){
const c=camp||campLocal(),k=de||(connexions!==null&&relies(c)[0])||this.allies(c)[0];
if(!calculActif()||!k||!enVie(c)||(!relies(c).includes(k)&&!this.relier(k,c)))return false;
return propager([[c,k,evasion===true,false]])===1;
},
bug(cle,camp){const c=camp||campLocal();return infecteParLien(c)&&(cle===undefined||BUGS_LIEN.includes(cle))?lancerBug(c,cle):false;},
etat(){return connexions===null?null:JSON.parse(JSON.stringify(connexions));},
};
let lienEssai=0,lienEssaiFait=0;
function essaiLien(){
if(temps<5){lienEssaiFait=0;return;}
if(lienEssaiFait===0){lienEssaiFait=1;if(lienEssai===2)window.essaiConnexion.demandeRecue();else window.essaiConnexion.relier();}
else if(lienEssai===1&&lienEssaiFait===1&&temps>=15){lienEssaiFait=2;window.essaiConnexion.contaminer();}
}
function vueCamp(camp){
const eq=equipeDe(camp),yeux=yeuxDe(camp),sources=[];
for(let i=0;i<ents.length;i++){
const e=ents[i];
if(e.mort||e.camp==='N'||horsJoueurs(e.camp)||equipeDe(e.camp)!==eq)continue;
if(!yeux.has(e.camp)&&(e.est!=='batiment'||estAnnexe(e)))continue;
sources.push({x:e.x,y:e.y,r:e.est==='unite'?BROUILLARD.vueUnite:e.type==='qg'?BROUILLARD.vueQG:BROUILLARD.vueBatiment});
}
return{cle:camp,camp,equipe:eq,yeux,sources,zones:zonesSatellites(eq,yeux)};
}
function vueCle(cle){return vueParJoueur()?vueCamp(cle):vueEquipe(cle);}
function vueDe(camp){return vueCle(cleVue(camp));}
function aNosYeux(V,camp){return V.yeux?V.yeux.has(camp):equipeDe(camp)===V.equipe;}
function pointVu(V,x,y,marge){
const m=marge||0,S=V.sources,Z=V.zones;
for(let i=0;i<S.length;i++){const s=S[i],dx=x-s.x,dy=y-s.y,r=s.r+m;if(dx*dx+dy*dy<r*r)return true;}
for(let i=0;i<Z.length;i++){const z=Z[i];if(x>=z.x-m&&x<=z.x+z.l+m&&y>=z.y-m&&y<=z.y+z.h+m)return true;}
return false;
}
function entiteVue(V,e){
if(e.camp==='N'||e.camp==='X'||(equipeDe(e.camp)===V.equipe&&(!V.yeux||e.est==='batiment'||V.yeux.has(e.camp))))return true;
return pointVu(V,e.x,e.y,e.rayon||0);
}
function souvenirDe(b){
const s=Object.assign({},b);
s.souvenir=true;s.selectionne=false;s.cible=null;s.file=[];s.rally=null;s.prodT=0;
if(b.gal){s.gal=Object.assign({},b.gal,{cx:0,cy:0});delete s.gal.cx2;delete s.gal.cy2;}
if(b.para)s.para={stock:0,fab:0,fabT:0,autorise:{}};
if(b.capture)s.capture=null;
if(b.occupants)s.occupants=[];
if(b.bombes)s.bombes={stock:0,fab:0,fabT:0};
delete s.bord;
if(b.sat)s.sat={stock:0,fab:0,fabT:0};
delete s.flotte;
if(b.recherche)s.recherche=null;
delete s.arret;delete s.retournee;delete s.protege;
delete s.gardeFou;
return s;
}
function majMemoire(V){
const cle=V.cle===undefined?V.equipe:V.cle,M=memoireVue[cle]||(memoireVue[cle]={}),vivants=new Set();
for(let i=0;i<ents.length;i++){
const e=ents[i];
if(e.est!=='batiment'||e.mort)continue;
vivants.add(e.id);
if(e.camp!=='N'&&e.camp!=='X'&&equipeDe(e.camp)===V.equipe){
if(e.def.extracteur||e.def.immeuble){if(!M[e.id]||!M[e.id].aNous)M[e.id]={id:e.id,aNous:true};}
else if(M[e.id])delete M[e.id];
}
else if((roleMonde!=='invite'||e.camp!=='Z'||connueDeEquipe(cle,e))&&entiteVue(V,e)||(M[e.id]&&M[e.id].aNous))M[e.id]=souvenirDe(e);
}
for(const id in M){const s=M[id];if(!vivants.has(s.id)&&(s.aNous||pointVu(V,s.x,s.y,s.rayon||0)))delete M[id];}
return M;
}
function souvenirDans(M,id){const s=M&&Object.prototype.hasOwnProperty.call(M,id)?M[id]:null;return s&&!s.aNous?s:null;}
function campsSuivis(){
const L=[],vues=new Set();
for(const id of campsEnJeu()){
const C=camps[id];if(C.elimine)continue;
if(C.ia&&!ordinateurAveugle(id))continue;
const q=cleVue(id);if(!vues.has(q)){vues.add(q);L.push(id);}
}
return L;
}
function majBrouillard(dt){
if(!brouillardActif())return;
brouillardT-=dt;
if(brouillardT>0)return;
brouillardT=BROUILLARD.memoireT;
for(const id of campsSuivis())majMemoire(vueDe(id));
}
function cibleConnue(camp,e){
if(entiteVue(vueDe(camp),e))return true;
return e.est==='batiment'&&!!souvenirDans(memoireDe(camp),e.id);
}
function souvenirPerdu(camp,id){
if(!brouillardActif()||!camps[camp]||camps[camp].ia)return null;
const q=cleVue(camp),s=souvenirDans(memoireVue[q],id);
return s&&!pointVu(vueCle(q),s.x,s.y,s.rayon||0)?s:null;
}
function continuerVersSouvenir(u){
const o=u.ordre,capture=!!o&&o.type==='capturer',b=!o?null:capture?o.bat:o.type==='attaquer'?o.cible:null;
if(!b||b.est!=='batiment'||!(b.mort||(!capture&&galerieFermee(b))))return false;
const s=souvenirPerdu(u.camp,b.id);
if(!s||(galerieFermee(s)&&!estBombardier(u)))return false;
const groupe=ents.filter(v=>v.est==='unite'&&!v.mort&&(b.mort||!estBombardier(v))&&(b.mort?!galerieFermee(s)||estBombardier(v):true)&&v.camp===u.camp&&v.ordre&&v.ordre.type===o.type&&(capture?v.ordre.bat:v.ordre.cible)===b);
ordonnerFormation(groupe,s.x,s.y,'aller');
if(capture)for(const v of groupe)v.ordre.capture=true;
else marquerCombat(groupe,'aller',s);
return true;
}
function ordinateurAveugle(id){
const a=BROUILLARD.iaAveugle;
return(a===true||(!!a&&a[id]===true))&&brouillardActif();
}
function ordinateursVoientTout(){return campsIA().some(id=>!ordinateurAveugle(id));}
let vueLocaleCourante=null;
function calculerVueLocale(){
const C=camps[campLocal()];
if(!brouillardActif()||partieFinie||!C||C.elimine)return(vueLocaleCourante=null);
const V=vueDe(campLocal());
V.memoire=majMemoire(V);
return(vueLocaleCourante=V);
}
function vueLocale(e){const V=vueLocaleCourante;return V?entiteVue(V,e):!cacheeLocale(e);}
function connueLocale(e){const V=vueLocaleCourante;return V?entiteVue(V,e)||(e.est==='batiment'&&!!souvenirDans(V.memoire,e.id)):!cacheeLocale(e);}
function fantomeLocal(id,x,y){
const V=vueLocaleCourante;if(!V||!V.memoire)return null;
const disparu=s=>{const e=entiteParId(s.id);return!e||e.mort;};
if(id!=null){const s=souvenirDans(V.memoire,id);return s&&disparu(s)?s:null;}
for(const k in V.memoire){
const s=souvenirDans(V.memoire,k),r=s?(s.rayon||0):0;
if(s&&disparu(s)&&Math.abs(s.x-x)<r&&Math.abs(s.y-y)<r)return s;
}
return null;
}
function estFantome(c){return!!(c&&c.souvenir);}
function fantomeHostile(c){return estFantome(c)&&hostile(campLocal(),c.camp)?c:null;}
function fantomePompeNeutre(c){
const camp=campLocal();
return estFantome(c)&&c.camp==='N'&&estExtracteur(c)&&!refusCapture(camp,c)
&&selection.some(s=>s.camp===camp&&s.est==='unite'&&s.def.ouvrier)?c:null;
}
function pourCurseur(c){
const V=vueLocaleCourante;
if(!V||!c||c.est!=='batiment'||estFantome(c)||entiteVue(V,c))return c;
return souvenirDans(V.memoire,c.id)||c;
}
function pointVuLocal(x,y,marge){const V=vueLocaleCourante;return!V||pointVu(V,x,y,marge||0);}
function alerteMontrable(al){
const V=vueLocaleCourante;
if(!V||pointVu(V,al.x,al.y,0))return true;
for(const id in V.memoire){const s=V.memoire[id];if(!s.aNous&&Math.abs(s.x-al.x)<5&&Math.abs(s.y-al.y)<5)return true;}
return false;
}
function departGalerieCache(camp,b,x,y){
const V=vueLocaleCourante;
if(!V||equipeDe(camp)===V.equipe)return false;
return b?!connueLocale(b):!(typeof x==='number'&&typeof y==='number'&&pointVu(V,x,y,60));
}
const MOTIF_HORS_DE_VUE='On ne bâtit pas dans le brouillard.';
function emplacementVu(camp,type,c,r){
if(!brouillardActif()||!camps[camp]||(camps[camp].ia&&!ordinateurAveugle(camp)))return true;
const t=BATIMENTS[type].taille,V=vueDe(camp),x0=c*TUILE,y0=r*TUILE,l=t*TUILE;
return pointVu(V,x0+l/2,y0+l/2)&&pointVu(V,x0,y0)&&pointVu(V,x0+l,y0)&&pointVu(V,x0,y0+l)&&pointVu(V,x0+l,y0+l);
}
const LISTE_AFFICHEE=[];
function entitesAffichees(){
const V=vueLocaleCourante;
if(!V)return baseMasquee()?ents.filter(e=>!cacheeLocale(e)):ents;
const L=LISTE_AFFICHEE,M=V.memoire,vivants=new Set();
L.length=0;
for(let i=0;i<ents.length;i++){
const e=ents[i];
if(e.est==='batiment')vivants.add(e.id);
if(entiteVue(V,e))L.push(e);
else if(e.est==='batiment'&&souvenirDans(M,e.id))L.push(M[e.id]);
}
for(const id in M)if(!M[id].aNous&&!vivants.has(M[id].id))L.push(M[id]);
return L;
}
const EFFETS_AFFICHES=[],PROJECTILES_AFFICHES=[];
function effetsAffiches(){
const V=vueLocaleCourante;
if(!V)return baseMasquee()?effets.filter(f=>!effetCache(f)):effets;
const L=EFFETS_AFFICHES;L.length=0;
for(let i=0;i<effets.length;i++){
const f=effets[i];
if(f.type==='ordre'||(f.camp&&CAMPS_JOUEURS.includes(f.camp)&&aNosYeux(V,f.camp))||pointVu(V,f.x,f.y,40)||(typeof f.x2==='number'&&pointVu(V,f.x2,f.y2,40)))L.push(f);
}
return L;
}
function projectilesAffiches(){
const V=vueLocaleCourante;
if(!V)return baseMasquee()?projectiles.filter(p=>!projectileCache(p)):projectiles;
const L=PROJECTILES_AFFICHES;L.length=0;
for(let i=0;i<projectiles.length;i++){
const p=projectiles[i],k=p.duree>0?Math.max(0,Math.min(1,p.t/p.duree)):1;
if((p.camp&&CAMPS_JOUEURS.includes(p.camp)&&aNosYeux(V,p.camp))||pointVu(V,p.sx+(p.tx-p.sx)*k,p.sy+(p.ty-p.sy)*k,40))L.push(p);
}
return L;
}
function auraActive(b){return!!b.def.aura&&(b.type!=='depot'||faction(b.camp).special==='depot');}
function batimentsConstructibles(F){
const extras=(F.extras||[]).filter(t=>!MISSION||(MS.autorises&&MS.autorises.batiments&&MS.autorises.batiments.has(t)));
const liste=['caserne','usine',F.special,...extras,F.defense,'batterie','aeroport'];
if(F.galerie&&galeriesActives())liste.push(F.galerie);
if(F.galerie&&galeriesActives())liste.push('parasol','radar');
if(F.galerie&&galeriesActives())liste.push('zenith');
if(F.galerie&&galeriesActives())liste.push('baseFurtive');
if(F.galerie&&brouillardActif())liste.push('lanceur');
if(F.galerie&&calculActif())liste.push(...TYPES_CALCUL);
return liste;
}
function galeriesActives(){
return!MISSION&&!window.MODE_DEMO&&(modeReseau===null?optionGaleries===true:galeriesEnLigne===true);
}
const MOTIF_UNE_GALERIE='Une seule galerie par camp.';
function empechementGalerie(camp,type){
const D=BATIMENTS[type];
if(!D||!D.galerie)return null;
return ents.some(b=>b.est==='batiment'&&b.camp===camp&&!b.mort&&estGalerie(b))?MOTIF_UNE_GALERIE:null;
}
const MOTIFS_LIMITE_DEFENSE={parasol:'Une seule Batterie Parasol par camp.',radar:'Trois radars de veille au plus par camp.',
zenith:'Une seule Batterie Zénith par camp.'};
function empechementDefense(camp,type){
const D=BATIMENTS[type];
if(!D||!D.defense)return null;
let n=0;
for(const b of ents)if(b.est==='batiment'&&b.camp===camp&&!b.mort&&b.type===type)n++;
return n>=D.defense.limite?MOTIFS_LIMITE_DEFENSE[D.defense.genre]||'Limite atteinte pour ce bâtiment.':null;
}
function empechementLimite(camp,type){return empechementGalerie(camp,type)||empechementDefense(camp,type)||empechementLanceur(camp,type)||empechementCalcul(camp,type)||empechementBaseFurtive(camp,type);}
const MOTIF_UNE_BASE_FURTIVE='Une seule base furtive par camp.';
function empechementBaseFurtive(camp,type){
const D=BATIMENTS[type];
if(!D||!D.bombes)return null;
return ents.some(b=>b.est==='batiment'&&b.camp===camp&&!b.mort&&estBaseFurtive(b))?MOTIF_UNE_BASE_FURTIVE:null;
}
function dansAura(u){
const r2=(faction(u.camp).rayonAura||0)**2;
if(!r2)return false;
for(const b of ents){
if(b.est!=='batiment'||b.camp!==u.camp||b.enCours||b.mort||!auraActive(b)||b.arret)continue;
if((b.x-u.x)**2+(b.y-u.y)**2<r2)return true;
}
return false;
}
let cibleRetournee=null;
function peutCibler(u,e){
if(cibleRetournee!==null&&e.camp!==cibleRetournee)return false;
if(u.def.bombardier)return!e.mort&&!e.demo&&estGalerie(e)&&hostile(u.camp,e.camp);
if(horsAtteinte(e)&&!(u.def.avion&&u.def.armeAir&&Math.hypot(e.x-u.x,e.y-u.y)<=e.def.furtif))return false;
if(e.mort||e.demo||galerieFermee(e)||(e.camp==='Z'?!CAMPS_JOUEURS.includes(u.camp):!hostile(u.camp,e.camp)))return false;
if(e.camp==='Z'&&!connueDeEquipe(cleVue(u.camp),e))return false;
if(e.dans||e.ruine)return false;
if(e.est==='batiment')return!!u.def.sol;
if(!enVol(e))return!!u.def.sol;
if(e.def.furtif&&Math.hypot(e.x-u.x,e.y-u.y)>distanceReperage(u,e)&&!(u.def.avion&&u.def.armeAir&&repere(u.camp,e)))return false;
if(u.def.pasAvion&&(e.def.avion||e.def.blindage==='vaisseau'))return false;
return!!u.def.air;
}
const PORTEE_REPERAGE_AA=300;
function distanceReperage(u,e){return u.def.arme==='aa'?Math.max(e.def.furtif,PORTEE_REPERAGE_AA):e.def.furtif;}
function repere(camp,e){
for(const v of ents){
if(v.mort||v.camp!==camp||v.enCours||v===e)continue;
if(Math.hypot(v.x-e.x,v.y-e.y)<=distanceReperage(v,e))return true;
}
return false;
}
function chercherCible(u,rayon,auRepos,marge){
let best=null,bs=Infinity;
for(const e of ents){
if(!peutCibler(u,e))continue;
if(estExtracteur(e))continue;
if(e.camp==='Z'&&e.est==='unite'&&baseFinie())continue;
const d=marge?distBord(u,e)-marge:distBord(u,e);
if(d>rayon)continue;
if(auRepos&&e.est==='batiment'&&d>u.def.portee)continue;
if(u.def.porteeMin&&d<u.def.porteeMin)continue;
let score=d+(e.est==='batiment'?160:0)+(e.def.ouvrier?40:0);
const role=u.def.role;
if(role==='sniper'&&blindageDe(e)!=='infanterie')score+=400;
else if(role==='bazooka'&&blindageDe(e)==='infanterie')score+=150;
if(score<bs){bs=score;best=e;}
}
return best;
}
function deplacer(u,dt){
if(!u.chemin||!u.chemin.length)return true;
const p=u.chemin[0],dx=p.x-u.x,dy=p.y-u.y,d=Math.hypot(dx,dy),v=u.def.vitesse*dt;
if(d<=Math.max(v,4)){
if(libre(p.x,p.y)||!libre(u.x,u.y)){u.x=p.x;u.y=p.y;}
u.chemin.shift();
return!u.chemin.length;
}
u.angle=tournerVers(u.angle,Math.atan2(dy,dx),dt*7);
const nx=u.x+dx/d*v,ny=u.y+dy/d*v;
if(libre(nx,ny)||!libre(u.x,u.y)){u.x=nx;u.y=ny;}
else if(libre(nx,u.y))u.x=nx;
else if(libre(u.x,ny))u.y=ny;
else{u.chemin=null;u.repath=0;}
return false;
}
function allerVers(u,x,y,dt){
if(u.def.aerien){
const dx=x-u.x,dy=y-u.y,d=Math.hypot(dx,dy);
if(d<4)return true;
const v=Math.min(d,u.def.vitesse*dt);
u.x+=dx/d*v;u.y+=dy/d*v;
u.angle=tournerVers(u.angle,Math.atan2(dy,dx),dt*5);
return false;
}
const dest=u.dest;
if(!u.chemin||u.repath<=0||(dest&&Math.hypot(dest.x-x,dest.y-y)>48&&u.repath<1.2)){
u.chemin=trouverChemin(u.x,u.y,x,y)||[{x,y}];
u.dest={x,y};u.repath=u.camp==='Z'?IA_HOSTILE.androides.chemin:1.5+Math.random()*0.5;
}
return deplacer(u,dt);
}
function suivreChemin(u,dt){
const o=u.ordre,p=o.points[o.i];
if(!p){u.ordre=null;u.chemin=null;return;}
if(allerVers(u,p.x,p.y,dt)||Math.hypot(p.x-u.x,p.y-u.y)<26){
o.i++;u.chemin=null;u.repath=0;
if(o.i>=o.points.length){u.ordre=null;}
}
}
function majUnite(u,dt){
if(u.camp==='Z'&&baseFinie())return;
const D=u.def;
u.recharge-=dt;u.repath-=dt;u.scan-=dt;u.auraT-=dt;
if(u.rang===2&&D.forme!=='vaisseauMere')u.pv=Math.min(u.pvMax,u.pv+1*dt);
if(D.avion){majAvion(u,dt);return;}
if(D.forme==='vaisseauMere'){majVaisseauMere(u,dt);return;}
if(u.demo){u.cible=null;return;}
if(u.auraT<=0){u.auraT=0.5;u.dansAura=dansAura(u);}
const fac=camps[u.camp]?camps[u.camp].faction:'neutre';
if(u.dansAura&&fac==='karsk'&&temps-u.toucheT>4)u.pv=Math.min(u.pvMax,u.pv+3*dt);
if(D.ouvrier){majOuvrier(u,dt);return;}
if(D.collecteur){majCollecteur(u,dt);return;}
if(D.repare){majReparateur(u,dt);return;}
let o=u.ordre;
if(!D.arme){
if(o&&o.type==='chemin')suivreChemin(u,dt);
else if(o&&(o.type==='aller'||o.type==='attaqueDeplacement')){if(allerVers(u,o.x,o.y,dt)){u.ordre=null;u.chemin=null;}}
else if(o)u.ordre=null;
return;
}
if(o)u.repos=null;
else if(!u.repos){u.repos={x:u.x,y:u.y};u.retourRepos=false;}
if(o&&o.type==='occuper'){
u.cible=null;
const rip=riposteEnRoute(u,dt);
if(rip===2)return;
if(!rip)u.angleT=tournerVers(u.angleT,u.angle,dt*3);
marcherVersImmeuble(u,dt);return;
}
if(o&&o.type==='attaquer'){
if(o.cible.mort||!peutCibler(u,o.cible)){if(continuerVersSouvenir(u))o=u.ordre;else{u.ordre=null;u.cible=null;}}else u.cible=o.cible;
}else if(o&&o.type==='aller'){
u.cible=null;
}else{
const rentre=!!o&&o===u.ordreRetour;
if(u.cible&&(!peutCibler(u,u.cible)||distBord(u,u.cible)>(rentre?D.portee:D.portee+(o?260:200))))u.cible=null;
if(u.cible&&D.porteeMin&&distBord(u,u.cible)<D.porteeMin)u.cible=null;
if(!o&&u.cible&&!cibleAuRepos(u,u.cible)){u.cible=null;u.retourRepos=true;}
if(!u.cible&&u.scan<=0){
u.scan=u.camp==='Z'?IA_HOSTILE.androides.scan:0.3+Math.random()*0.2;
u.cible=chercherCible(u,D.portee+(rentre?0:o?180:(u.retourRepos?0:120)),!o);
}
}
if(u.cible){
const c=u.cible,d=distBord(u,c),ang=Math.atan2(c.y-u.y,c.x-u.x);
u.angleT=tournerVers(u.angleT,ang,dt*5);
if(d<=(D.porteeAir&&enVol(c)?D.porteeAir:D.portee)){
u.chemin=null;
if(D.forme==='infanterie'||D.forme==='artillerie')u.angle=tournerVers(u.angle,ang,dt*4);
if(u.recharge<=0&&Math.abs(diffAngle(u.angleT,ang))<0.3&&(!D.porteeMin||d>=D.porteeMin)){
let cad=D.cadence;
if(u.dansAura&&fac==='karsk')cad*=0.75;
u.recharge=cad;
tirer(u,c);
}
}else{
allerVers(u,c.x,c.y,dt);
}
return;
}
const rip=o&&o.type==='aller'?riposteEnRoute(u,dt):0;
if(rip===2)return;
if(!rip)u.angleT=tournerVers(u.angleT,u.angle,dt*3);
if(o&&(o.type==='aller'||o.type==='attaqueDeplacement')){
if(allerVers(u,o.x,o.y,dt)){u.ordre=null;u.chemin=null;}
}else if(o&&o.type==='chemin')suivreChemin(u,dt);
else if(!o&&u.repos){
const d=Math.hypot(u.repos.x-u.x,u.repos.y-u.y);
if(d>REPOS_TOLERANCE)u.retourRepos=true;
if(u.retourRepos){
if(d<16||allerVers(u,u.repos.x,u.repos.y,dt)){u.retourRepos=false;u.chemin=null;}
}
}
}
const LAISSE_REPOS=250,REPOS_TOLERANCE=80;
function cibleAuRepos(u,c){
const d=distBord(u,c);
if(d<=u.def.portee)return true;
if(c.est==='batiment')return false;
if(u.retourRepos||!u.repos)return false;
return Math.hypot(u.x-u.repos.x,u.y-u.repos.y)<LAISSE_REPOS;
}
function agresseurValable(u,a){
if(!a||a.mort||!peutCibler(u,a))return false;
if(!(temps-u.agresseurT<REGLES.riposteMemoire))return false;
const D=u.def,d=distBord(u,a);
if(d>(D.porteeAir&&enVol(a)?D.porteeAir:D.portee))return false;
return!(D.porteeMin&&d<D.porteeMin);
}
function noterAgresseur(c,ra){
if(c.agresseur&&c.agresseur!==ra&&agresseurValable(c,c.agresseur))return;
c.agresseur=ra;c.agresseurT=temps;
}
function riposteEnRoute(u,dt){
if(!REGLES.riposteEnRoute||!u.agresseur)return 0;
const a=u.agresseur;
if(!agresseurValable(u,a)){u.agresseur=null;return 0;}
const D=u.def,ang=Math.atan2(a.y-u.y,a.x-u.x),arret=!!REGLES.riposteArret;
u.angleT=tournerVers(u.angleT,ang,dt*5);
u.riposteT=temps;
if(arret&&(D.forme==='infanterie'||D.forme==='artillerie'))u.angle=tournerVers(u.angle,ang,dt*4);
if(u.recharge<=0&&Math.abs(diffAngle(u.angleT,ang))<0.3){
let cad=D.cadence;
if(u.dansAura&&camps[u.camp]&&camps[u.camp].faction==='karsk')cad*=0.75;
u.recharge=cad;
tirer(u,a);
}
return arret?2:1;
}
function depotProche(u){
let best=null,bd=Infinity;
for(const b of ents){
if(b.est!=='batiment'||b.camp!==u.camp||b.enCours||b.mort||!b.def.depot||b.arret)continue;
const d=dist(u,b);if(d<bd){bd=d;best=b;}
}
return best;
}
function noeudProche(e){
let best=null,bd=Infinity;
for(const n of noeuds){if(n.reste<=0)continue;const d=dist(e,n);if(d<bd){bd=d;best=n;}}
return best;
}
const REPARATION_RAYON=450;
function batimentAReparer(u,rayon){
let best=null,bd=rayon||REPARATION_RAYON;
for(const b of ents){
if(b.est!=='batiment'||b.mort||b.enCours||b.camp!==u.camp||b.pv>=b.pvMax*0.9)continue;
if(b.def.galerie||b.def.extracteur)continue;
if(b.def.immeuble&&camps[u.camp]&&camps[u.camp].ia)continue;
const d=dist(u,b);if(d<bd){bd=d;best=b;}
}
return best;
}
function majOuvrier(u,dt){
const o=u.ordre;
u.travaille=false;
if(!o)return;
if(o.type==='aller'||o.type==='attaqueDeplacement'){if(allerVers(u,o.x,o.y,dt)){u.ordre=null;u.chemin=null;}return;}
if(o.type==='chemin'){suivreChemin(u,dt);return;}
if(o.type==='construire'){
const b=o.bat;
if(b.mort||!b.enCours){
u.ordre=null;
const ch=ents.find(e=>e.est==='batiment'&&e.enCours&&!e.mort&&e.camp===u.camp&&dist(u,e)<600&&
!ents.some(v=>v!==u&&v.ordre&&v.ordre.type==='construire'&&v.ordre.bat===e));
if(ch)u.ordre={type:'construire',bat:ch};
else{const r=batimentAReparer(u);if(r)u.ordre={type:'reparer',bat:r};}
return;
}
if(distBord(u,b)>30){allerVers(u,b.x,b.y,dt);return;}
u.chemin=null;u.travaille=true;
u.angle=Math.atan2(b.y-u.y,b.x-u.x);
b.progres+=dt / b.def.temps;
b.pv=Math.min(b.pvMax,b.pv+b.pvMax*0.9*dt/b.def.temps);
if(b.progres>=1){
b.progres=1;b.enCours=false;
notifier(b.camp,b.def.nom+' : construction terminée.','succes');
}
return;
}
if(o.type==='reparer'){
const b=o.bat;
if(!b||b.mort||b.enCours||b.pv>=b.pvMax||estGalerie(b)||estExtracteur(b)){u.ordre=null;return;}
if(estImmeuble(b)&&(b.ruine||b.camp!==u.camp)){u.ordre=null;return;}
if(distBord(u,b)>30){allerVers(u,b.x,b.y,dt);return;}
u.chemin=null;u.travaille=true;
u.angle=Math.atan2(b.y-u.y,b.x-u.x);
if(seulReparateur(u,b))b.pv=Math.min(b.pvMax,b.pv+b.pvMax*0.5*dt/Math.max(20,b.def.temps||40));
return;
}
if(o.type==='capturer'){
const b=o.bat;
if(!b||b.mort||refusCapture(u.camp,b)){if(!continuerVersSouvenir(u)){u.ordre=null;u.chemin=null;}return;}
const d=distBord(u,b);
if(d>EXTRACTEUR.approche&&!(o.arrive&&d<=EXTRACTEUR.portee)){allerVers(u,b.x,b.y,dt);return;}
o.arrive=true;u.chemin=null;u.travaille=true;
u.angle=Math.atan2(b.y-u.y,b.x-u.x);
return;
}
u.ordre=null;
}
function seulReparateur(u,b){
if(b.repPar!==undefined&&b.repPar!==u.id&&temps-b.repT<0.25)return false;
b.repPar=u.id;b.repT=temps;
return true;
}
function poserExtracteurs(carte){
const l=[];
for(const e of extracteursCarte(carte))l.push(creerBatiment('extracteur','N',e.c,e.r,true));
return l;
}
function refusCapture(camp,b){
if(!estExtracteur(b))return 'Seule une pompe à pétrole peut être capturée.';
if(!camps[camp]||camps[camp].elimine)return 'Un camp éliminé ne capture plus.';
if(b.mort)return 'Cette pompe est détruite.';
if(b.camp===camp)return 'Cette pompe est déjà à vous.';
if(allies(camp,b.camp))return 'Cette pompe appartient à un allié.';
if(b.camp!=='N'&&!hostile(camp,b.camp))return 'Cette pompe ne peut pas être capturée.';
return null;
}
function capteursDe(b){
const l=[];
for(const u of ents){
if(u.mort||u.est!=='unite'||!u.def.ouvrier||!u.ordre||u.ordre.type!=='capturer'||u.ordre.bat!==b)continue;
if(distBord(u,b)<=EXTRACTEUR.portee&&!refusCapture(u.camp,b))l.push(u);
}
return l;
}
function majExtracteurs(dt){
for(let i=0;i<ents.length;i++){
const b=ents[i];
if(b.mort||!b.def.extracteur)continue;
revenuExtracteur(b,dt);
majCaptureExtracteur(b,dt);
}
}
function revenuExtracteur(b,dt){
const C=camps[b.camp];
if(!C||C.elimine||!CAMPS_JOUEURS.includes(b.camp))return;
if(b.arret)return;
b.revenuT=(b.revenuT||0)+dt;
while(b.revenuT>=EXTRACTEUR.periode-1e-9){b.revenuT-=EXTRACTEUR.periode;C.reserves+=EXTRACTEUR.revenu;}
}
function majCaptureExtracteur(b,dt){
const presents=capteursDe(b);
if(!presents.length){b.capture=null;return;}
const equipes=new Set(presents.map(u=>equipeDe(u.camp)));
if(equipes.size>1){
if(!b.capture)b.capture={camp:null,equipe:null,t:0,conteste:true};else b.capture.conteste=true;
return;
}
const eq=equipeDe(presents[0].camp);
let K=b.capture;
if(!K||K.equipe!==eq)K=b.capture={camp:presents[0].camp,equipe:eq,t:0,conteste:false};
K.conteste=false;
if(!presents.some(u=>u.camp===K.camp))K.camp=presents[0].camp;
K.t+=dt;
if(K.t>=EXTRACTEUR.duree-1e-9)capturerExtracteur(b,K.camp);
}
function capturerExtracteur(b,camp){
const ancien=b.camp;
b.camp=camp;b.capture=null;b.revenuT=0;b.cible=null;b.rally=null;
oublierEffetsModele(b);
notifier(camp,'Pompe capturée : +'+EXTRACTEUR.revenu+' réserves toutes les '+EXTRACTEUR.periode+' s.','succes');
if(CAMPS_JOUEURS.includes(ancien))
notifier(ancien,'Une pompe nous a été prise (camp '+nomCamp(camp)+').','alerte');
}
function rendreExtracteursNeutres(camp){
for(const b of ents)if(!b.mort&&estExtracteur(b)&&b.camp===camp){b.camp='N';b.revenuT=0;b.cible=null;b.rally=null;oublierEffetsModele(b);}
for(const u of ents)if(!u.mort&&u.camp===camp&&u.ordre&&u.ordre.type==='capturer'){u.ordre=null;u.chemin=null;}
}
const ENTREES_IMMEUBLES=[];
function poserImmeubles(carte){
const l=[];
for(const e of immeublesCarte(carte)){
const b=creerBatiment('immeuble','N',e.c,e.r,true);
b.quartier=typeof e.nom==='string'?e.nom:null;
l.push(b);
}
return l;
}
function refusOccuper(camp,b,u){
if(!estImmeuble(b))return 'Seul un immeuble peut être occupé.';
if(!camps[camp]||camps[camp].elimine)return 'Un camp éliminé n’occupe plus rien.';
if(b.mort||b.ruine)return 'Cet immeuble est en ruine : on n’y entre plus.';
if(b.camp!=='N'&&b.camp!==camp)
return allies(camp,b.camp)?'Cet immeuble est tenu par un allié : on n’entre pas chez un coéquipier.'
:hostile(camp,b.camp)?'Cet immeuble est tenu par l’ennemi : attaquez-le.':'Cet immeuble est tenu par un autre camp.';
if(b.occupants.length>=IMMEUBLE.places)return 'Cet immeuble est plein ('+IMMEUBLE.places+' occupants au plus).';
if(u&&!admisImmeuble(u))return 'Seule l’infanterie de combat entre dans un immeuble (ni ouvrier, ni soigneur, ni véhicule).';
return null;
}
function immeubleCru(camp,b){return!camps[camp]||camps[camp].ia?b:vueOrdre(camp,b);}
function distBordCarre(u,b){
const d=b.def.taille*TUILE/2;
return Math.hypot(Math.max(0,Math.abs(u.x-b.x)-d),Math.max(0,Math.abs(u.y-b.y)-d));
}
function pointEntreeImmeuble(u,b){
const d=b.def.taille*TUILE/2,m=TUILE/2,dx=u.x-b.x,dy=u.y-b.y;
const bx=v=>Math.max(-d+m,Math.min(d-m,v));
const p=Math.abs(dx)>=Math.abs(dy)?{x:b.x+Math.sign(dx||1)*(d+m),y:b.y+bx(dy)}:{x:b.x+bx(dx),y:b.y+Math.sign(dy||1)*(d+m)};
return pointLibre(p.x,p.y);
}
function marcherVersImmeuble(u,dt){
const o=u.ordre,b=o.bat;
if(!b||(refusOccuper(u.camp,b,u)&&refusOccuper(u.camp,immeubleCru(u.camp,b),u))){u.ordre=null;u.chemin=null;return;}
const d=distBordCarre(u,b)-u.rayon;
if(d<=IMMEUBLE.entree){u.chemin=null;if(!ENTREES_IMMEUBLES.includes(u))ENTREES_IMMEUBLES.push(u);return;}
if(d<IMMEUBLE.pied)o.t=(o.t||0)+dt;
if(o.t>IMMEUBLE.delaiEntree){u.ordre=null;u.chemin=null;notifier(u.camp,'Entrée impossible : un fantassin n’a pas pu atteindre l’immeuble.','alerte');return;}
if(o.x===undefined){
const p=pointEntreeImmeuble(u,b);
if(!trouverChemin(u.x,u.y,p.x,p.y)){u.ordre=null;u.chemin=null;return;}
o.x=p.x;o.y=p.y;
}
if(allerVers(u,o.x,o.y,dt)&&distBordCarre(u,b)-u.rayon>IMMEUBLE.entree){o.x=undefined;u.chemin=null;}
}
function traiterEntreesImmeubles(){
const l=ENTREES_IMMEUBLES.splice(0);
for(const u of l){
if(u.mort||u.dans||!u.ordre||u.ordre.type!=='occuper')continue;
const b=u.ordre.bat;
if(refusOccuper(u.camp,b,u)){u.ordre=null;u.chemin=null;continue;}
entrerImmeuble(u,b);
}
}
function entrerImmeuble(u,b){
const i=ents.indexOf(u);
if(i<0)return false;
ents.splice(i,1);
if(b.camp==='N'){
b.camp=u.camp;b.cible=null;b.rally=null;
oublierEffetsModele(b);
notifier(u.camp,'Immeuble occupé'+(b.quartier?' ('+b.quartier+')':'')+' : nos fantassins tirent des fenêtres.','succes');
}
u.dans=b;u.etage=b.occupants.length%3;b.occupants.push(u);
u.ordre=null;u.cible=null;u.chemin=null;u.dest=null;u.repos=null;u.retourRepos=false;
if(u.agresseur)u.agresseur=null;
u.x=b.x;u.y=b.y;u.dansAura=false;u.auraT=0;
if(u.recharge<0)u.recharge=0;
if(u.scan<0)u.scan=0;
if(u.selectionne){u.selectionne=false;selectionner(selection.filter(s=>s!==u));}
return true;
}
function casesSortie(b,n){
const t=b.def.taille,l=[];
for(let d=1;d<=IMMEUBLE.sortieMax&&l.length<n;d++){
const cand=[];
for(let r=b.r-d;r<b.r+t+d;r++)for(let c=b.c-d;c<b.c+t+d;c++){
if(Math.max(b.c-c,c-(b.c+t-1),b.r-r,r-(b.r+t-1))!==d||!libreC(c,r))continue;
const x=(c+.5)*TUILE,y=(r+.5)*TUILE;
cand.push({x,y,k:Math.hypot(x-b.x,y-b.y)});
}
cand.sort((a,c)=>a.k-c.k||a.y-c.y||a.x-c.x);
for(const q of cand){if(l.length>=n)break;l.push({x:q.x,y:q.y});}
}
return l;
}
function faireSortir(b,part){
const l=b.occupants.splice(0),cases=casesSortie(b,l.length);
l.forEach((u,k)=>{
const p=cases[k]||cases[cases.length-1]||pointLibre(b.x,b.y+b.rayon+20);
u.dans=null;
u.sortieT=temps;
if(typeof part==='number')u.pv=u.pv*part;
u.x=p.x;u.y=p.y;u.angle=u.angleT=Math.atan2(p.y-b.y,p.x-b.x);
u.ordre=null;u.cible=null;u.chemin=null;u.dest=null;u.repos=null;u.retourRepos=false;
if(u.agresseur)u.agresseur=null;
if(u.recharge<0)u.recharge=0;
ents.push(u);
});
return l;
}
function viderImmeuble(b){
const l=faireSortir(b);
if(!b.ruine){b.camp='N';b.cible=null;b.rally=null;oublierEffetsModele(b);}
return l;
}
function rendreImmeublesNeutres(camp){
for(const b of ents)if(!b.mort&&estImmeuble(b)&&b.camp===camp&&!b.ruine)viderImmeuble(b);
}
function tirOccupants(b,dt){
for(let i=0;i<b.occupants.length;i++){
const u=b.occupants[i],D=u.def;
u.recharge-=dt;u.scan-=dt;u.auraT-=dt;
if(u.auraT<=0){u.auraT=0.5;u.dansAura=dansAura(u);}
if(u.cible){
const d=distBord(u,u.cible)-b.rayon;
if(!peutCibler(u,u.cible)||d>D.portee||(D.porteeMin&&d<D.porteeMin))u.cible=null;
}
if(!u.cible&&u.scan<=0){u.scan=0.3+Math.random()*0.2;u.cible=chercherCible(u,D.portee,true,b.rayon);}
if(!u.cible){if(u.recharge<0)u.recharge=0;continue;}
if(u.recharge>0)continue;
let cad=D.cadence;
if(u.dansAura&&camps[u.camp]&&camps[u.camp].faction==='karsk')cad*=0.75;
u.recharge+=cad;
const c=u.cible,ang=Math.atan2(c.y-b.y,c.x-b.x),r=b.rayon-8;
u.angle=u.angleT=ang;
u.x=b.x+Math.cos(ang)*r;u.y=b.y+Math.sin(ang)*r;
try{tirer(u,c);}finally{u.x=b.x;u.y=b.y;}
b.tirT=temps;b.angleT=ang;
}
}
function effondrerImmeuble(b,auteur){
if(b.ruine||b.mort)return;
const ancien=b.camp;
b.pv=0;b.ruine=true;b.camp='N';b.cible=null;b.rally=null;
oublierEffetsModele(b);
const sortis=faireSortir(b,IMMEUBLE.partPV);
effetsDeMort(b);
if(auteur&&auteur.camp&&auteur.camp!==ancien&&camps[auteur.camp]){
if(!auteur.galerie)camps[auteur.camp].points+=IMMEUBLE.valeur/180;
if(auteur.est==='unite'&&!auteur.mort){
auteur.kills++;
const r=auteur.kills>=6?2:auteur.kills>=2?1:0;
if(r>auteur.rang){auteur.rang=r;notifier(auteur.camp,auteur.def.nom+' promu(e) '+(r===1?'vétéran.':'élite.'),'succes');}
}
}
for(const v of CAMPS_JOUEURS){
if(!camps[v]&&v!==campJoueur)continue;
if(ancien===v)statsDe(v).perdues++;
else if(CAMPS_JOUEURS.includes(ancien)&&equipeDe(ancien)!==equipeDe(v))statsDe(v).detruites++;
}
const q=b.quartier?' ('+b.quartier+')':'';
if(CAMPS_JOUEURS.includes(ancien))
notifier(ancien,'Notre immeuble s’est effondré'+q+' : '+sortis.length+' occupant'+(sortis.length>1?'s en sont sortis':' en est sorti')+', blessé'+(sortis.length>1?'s':'')+'.','alerte');
if(auteur&&auteur.camp&&auteur.camp!==ancien&&CAMPS_JOUEURS.includes(auteur.camp))
notifier(auteur.camp,'Immeuble ennemi effondré'+q+' : ses occupants sont dehors.','succes');
}
function ligneOccupantsImmeuble(b){
if(b.ruine)return 'En ruine : plus jamais occupable';
if(vueParJoueur()&&CAMPS_JOUEURS.includes(b.camp)&&equipeDe(b.camp)===equipeDe(campLocal())&&!yeuxDe(campLocal()).has(b.camp)&&!pointVuLocal(b.x,b.y,b.rayon))return 'Hors de vue : occupants inconnus';
const l=b.occupants.map(u=>u.def.nom+' '+Math.ceil(u.pv)+'/'+u.pvMax);
return 'Occupants : '+b.occupants.length+' / '+IMMEUBLE.places+(l.length?' — '+l.join(', '):'');
}
const SOIN_CONTACT=40,SOIN_AUTO=320,SOIN_EN_ROUTE=200;
function peutSoigner(u,e){
if(!e||e===u||e.mort||e.demo||e.pv>=e.pvMax-0.5)return false;
if(e.camp!==u.camp&&!allies(u.camp,e.camp))return false;
if(e.dans||e.ruine)return false;
if(e.def.immeuble&&camps[u.camp]&&camps[u.camp].ia)return false;
if(e.est==='batiment')return!e.enCours&&!e.def.neutre&&!e.def.galerie&&!e.def.extracteur;
const D=e.def;
if(D.avion||D.forme==='vaisseauMere')return false;
const fantassin=D.blindage==='infanterie';
return u.def.soigne==='infanterie'?fantassin:!fantassin;
}
function refusSoin(unites,cible){
const rep=unites.filter(u=>u.def.repare);
if(!rep.length||!cible||cible.mort||cible.est!=='unite')return null;
if(cible.camp!==rep[0].camp&&!allies(rep[0].camp,cible.camp))return null;
if(rep.some(u=>peutSoigner(u,cible)))return null;
if(rep.includes(cible)&&rep.length===1)return null;
const D=cible.def;
if(D.avion)return 'Les avions se réparent à l’aéroport, pas sur le terrain.';
if(D.forme==='vaisseauMere')return null;
const fantassin=D.blindage==='infanterie';
const F=camps[rep[0].camp]&&FACTIONS[camps[rep[0].camp].faction];
const[repInf,repVeh]=(F&&F.reparateurs)||['mecano','atelier'];
const nom=t=>(UNITES[t]&&UNITES[t].nom)||t;
if(fantassin&&rep.every(u=>u.def.soigne!=='infanterie'))
return rep[0].def.nom+' répare les véhicules, les hélicoptères et les bâtiments, pas l’infanterie : pour soigner un fantassin, il faut un '+nom(repInf)+'.';
if(!fantassin&&rep.every(u=>u.def.soigne==='infanterie'))
return rep[0].def.nom+' soigne l’infanterie et répare les bâtiments, pas les véhicules : pour '+D.nom+', il faut '+(repVeh==='depanneuse'?'une ':'un ')+nom(repVeh)+'.';
return null;
}
function patientProche(u,cx,cy,rayon){
let best=null,bd=Infinity;
for(const e of ents){
if(!peutSoigner(u,e))continue;
const d=Math.hypot(e.x-cx,e.y-cy)-(e.rayon||0);
if(d>rayon)continue;
const s=d+(e.est==='batiment'?150:0)+120*(e.pv/e.pvMax);
if(s<bd){bd=s;best=e;}
}
return best;
}
function soigner(u,e,dt){
if(!peutSoigner(u,e)){u.cibleSoin=null;return false;}
u.cibleSoin=e;
if(distBord(u,e)>SOIN_CONTACT){allerVers(u,e.x,e.y,dt);return true;}
u.chemin=null;
const ang=Math.atan2(e.y-u.y,e.x-u.x);
u.angle=tournerVers(u.angle,ang,dt*6);u.angleT=u.angle;
const k=e.est==='batiment'?u.def.soinBat:u.def.soin;
if(e.est!=='batiment'||seulReparateur(u,e))e.pv=Math.min(e.pvMax,e.pv+k*dt);
u.repareT=temps;u.travaille=true;
return e.pv<e.pvMax-0.5;
}
function majReparateur(u,dt){
const o=u.ordre;
u.travaille=false;
if(o)u.repos=null;else if(!u.repos)u.repos={x:u.x,y:u.y};
if(o&&o.type==='soigner'){
if(!soigner(u,o.cible,dt)){u.ordre=null;u.cibleSoin=null;}
return;
}
if(u.cibleSoin&&(!o||o.type==='attaqueDeplacement')){
if(soigner(u,u.cibleSoin,dt))return;
u.cibleSoin=null;
}
if((!o||o.type==='attaqueDeplacement')&&u.scan<=0){
u.scan=0.4+Math.random()*0.2;
const p=!o?patientProche(u,u.repos.x,u.repos.y,SOIN_AUTO):patientProche(u,u.x,u.y,SOIN_EN_ROUTE);
if(p){u.cibleSoin=p;soigner(u,p,dt);return;}
}
if(o&&o.type==='chemin'){suivreChemin(u,dt);return;}
if(o&&(o.type==='aller'||o.type==='attaqueDeplacement')){
if(allerVers(u,o.x,o.y,dt)){u.ordre=null;u.chemin=null;}
return;
}
if(o){u.ordre=null;return;}
const d=Math.hypot(u.repos.x-u.x,u.repos.y-u.y);
if(d>REPOS_TOLERANCE){if(allerVers(u,u.repos.x,u.repos.y,dt))u.chemin=null;}
}
const COLLECTE_DIST=30,COLLECTE_DEPOT=34,COLLECTE_REPRISE=1.5,COLLECTE_MENACE=420;
function champPour(u){
let best=null,bs=Infinity;
for(const n of noeuds){
if(n.reste<=0)continue;
let s=dist(u,n);
if(s-900>=bs)continue;
const SU=etatsIA[u.camp]&&etatsIA[u.camp].ultra&&estUltra(u.camp)?etatsIA[u.camp].ultra:null;
if(SU&&SU.champsMenaces.has(n)&&SU.champsMenaces.get(n)>temps)s+=900;
if(SU&&SU.analyse&&Object.values(SU.analyse.ennemis).some(K=>K.bats.some(b=>dist(b,n)<dist(u,n))))s+=500;
if(ents.some(b=>b.est==='batiment'&&!b.mort&&b.def.arme&&hostile(u.camp,b.camp)&&connueDeEquipe(cleVue(u.camp),b)&&dist(b,n)<COLLECTE_MENACE))s+=900;
if(s<bs){bs=s;best=n;}
}
return best;
}
const REGLES_COLLECTE={places:true,arrivee:6,patience:2.5,vue:80,couloir:36,halte:38};
const BLOCAGE_COLLECTE={duree:5,portee:48};
function ordreRecolte(n){return{type:'recolter',noeud:n,ox:(Math.random()-.5)*44,oy:(Math.random()-.5)*44,retour:false,decharge:0,
pl:0,pt:0,sur:false,qd:0,qx:0,qy:0,qt:0};}
function placesChamp(n){
const L=[];
for(let i=0;i<6;i++){const a=i*Math.PI/3;L.push({x:n.x+Math.cos(a)*42,y:n.y+Math.sin(a)*42,rang:0});}
for(let i=0;i<8;i++){const a=(i+.5)*Math.PI/4;L.push({x:n.x+Math.cos(a)*84,y:n.y+Math.sin(a)*84,rang:1});}
return L;
}
function quaisDepot(d){
const h=d.def.taille*TUILE/2,k=Math.max(1,Math.floor(2*h/38)),pas=2*h/k,e=h+22,L=[];
for(let i=0;i<k;i++){
const t=-h+pas*(i+.5);
L.push({x:d.x+t,y:d.y+e,rang:0},{x:d.x+t,y:d.y-e,rang:0},{x:d.x+e,y:d.y+t,rang:0},{x:d.x-e,y:d.y+t,rang:0});
}
return L;
}
function choisirPlace(u,L,prise){
const P=L.map((q,i)=>prise(i));
let best=-1,bs=Infinity;
for(let i=0;i<L.length;i++){
const q=L[i];
if(P[i]||!libre(q.x,q.y))continue;
let sc=Math.hypot(q.x-u.x,q.y-u.y)+q.rang*200;
for(let j=0;j<L.length;j++)if(P[j]&&Math.hypot(L[j].x-q.x,L[j].y-q.y)<50){sc+=60;break;}
if(sc<bs){bs=sc;best=i;}
}
return best;
}
function contournerChamp(u,n,tx,ty){
const du=Math.hypot(u.x-n.x,u.y-n.y);
if(du>220||du<1)return null;
const au=Math.atan2(u.y-n.y,u.x-n.x),at=Math.atan2(ty-n.y,tx-n.x);
let diff=at-au;while(diff>Math.PI)diff-=2*Math.PI;while(diff<-Math.PI)diff+=2*Math.PI;
const pas=40*Math.PI/180;
if(Math.abs(diff)<=pas)return null;
const a=au+(diff>0?pas:-pas),x=n.x+Math.cos(a)*100,y=n.y+Math.sin(a)*100;
return libre(x,y)?{x,y}:null;
}
function avancerCollecteur(u,tx,ty,dt){
if(esquiverCollecteurs(u,tx,ty,dt)&&(u.halteT||0)<3){u.halteT=(u.halteT||0)+dt;return false;}
u.halteT=Math.max(0,(u.halteT||0)-dt);
return allerVers(u,tx,ty,dt);
}
function esquiverCollecteurs(u,tx,ty,dt){
if(!REGLES_COLLECTE.places)return false;
if(Math.hypot(tx-u.x,ty-u.y)<36)return false;
let halte=false;
const p=u.chemin&&u.chemin.length?u.chemin[0]:{x:tx,y:ty};
let hx=p.x-u.x,hy=p.y-u.y;const hd=Math.hypot(hx,hy);
if(hd<1)return false;
hx /=hd;hy /=hd;
const rx=-hy,ry=hx;
let somme=0;
for(let i=0;i<ents.length;i++){
const c=ents[i];
if(c===u||c.est!=='unite'||!c.def.collecteur||c.mort)continue;
const dx=c.x-u.x,dy=c.y-u.y;
if(Math.abs(dx)>REGLES_COLLECTE.vue||Math.abs(dy)>REGLES_COLLECTE.vue)continue;
const d=Math.hypot(dx,dy);
if(d>=REGLES_COLLECTE.vue||d<0.01)continue;
if(dx*hx+dy*hy<=0)continue;
const cote=dx*rx+dy*ry;
if(Math.abs(cote)>=REGLES_COLLECTE.couloir)continue;
const poids=Math.min(1,(REGLES_COLLECTE.vue-d)/36);
let enFace=false,roule=false;
if(c.chemin&&c.chemin.length&&!c.travaille){
const q=c.chemin[0],cx=q.x-c.x,cy=q.y-c.y;
enFace=cx*hx+cy*hy<0;roule=true;
}
if(d<REGLES_COLLECTE.halte&&Math.abs(cote)<30&&(c.travaille||c.id<u.id))halte=true;
somme+=poids*(enFace?1:cote>0?-1:cote<0?1:(u.id<c.id?1:-1));
}
if(!somme)return halte;
const v=u.def.vitesse*dt*0.9*Math.max(-1,Math.min(1,somme));
const nx=u.x+rx*v,ny=u.y+ry*v;
if(libre(nx,ny)){u.x=nx;u.y=ny;}
return halte;
}
function majCollecteur(u,dt){
const D=u.def;
let o=u.ordre;
u.travaille=false;u.attenteDepot=false;
if(o&&(o.type==='aller'||o.type==='attaqueDeplacement')){
if(avancerCollecteur(u,o.x,o.y,dt)){u.ordre=null;u.chemin=null;u.inactifT=0;}
return;
}
if(o&&o.type==='chemin'){suivreChemin(u,dt);return;}
if(o&&o.type!=='recolter'){u.ordre=o=null;}
if(!o){
if(u.gare)return;
u.inactifT=(u.inactifT||0)+dt;
if(u.inactifT<COLLECTE_REPRISE)return;
u.inactifT=0;
const n=champPour(u);
if(!n&&!(u.charge>0))return;
u.ordre=o=ordreRecolte(n);
if(u.charge>0)o.retour=true;
}
if(u.charge>=D.capacite-1e-6)o.retour=true;
if(!o.retour&&(!o.noeud||o.noeud.reste<=0)){
const n=champPour(u);
if(n){Object.assign(o,ordreRecolte(n));}
else if(u.charge>0)o.retour=true;
else{u.ordre=null;u.chemin=null;return;}
}
if(o.retour){
const d=depotProche(u);
if(!d){u.chemin=null;u.attenteDepot=true;return;}
if(!REGLES_COLLECTE.places){
if(distBord(u,d)>COLLECTE_DEPOT){allerVers(u,d.x,d.y,dt);o.decharge=0;return;}
}else{
if(o.qd!==d.id){
const L=quaisDepot(d);
const i=choisirPlace(u,L,k=>ents.some(c=>c!==u&&c.est==='unite'&&c.def.collecteur&&!c.mort&&c.ordre
&&c.ordre.type==='recolter'&&c.ordre.retour&&c.ordre.qd===d.id&&c.ordre.qx===L[k].x&&c.ordre.qy===L[k].y));
o.qd=d.id;o.qt=0;o.pt=0;o.sur=false;o.bd=Infinity;o.bt=0;
if(i>=0){o.qx=L[i].x;o.qy=L[i].y;}else{o.qx=d.x;o.qy=d.y;}
}
const pres=distBord(u,d)<=COLLECTE_DEPOT;
if(pres)o.qt+=dt;
const dq=Math.hypot(o.qx-u.x,o.qy-u.y);
if(!(dq<(o.bd===undefined?Infinity:o.bd)-1))o.bt=(o.bt||0)+dt;else{o.bd=dq;o.bt=0;}
const bloque=o.bt>=BLOCAGE_COLLECTE.duree&&distBord(u,d)<=BLOCAGE_COLLECTE.portee;
const arrive=dq<=REGLES_COLLECTE.arrivee
||(pres&&(o.decharge>0||o.qt>=REGLES_COLLECTE.patience))||bloque;
if(!arrive){
const k=o.noeud&&dist(u,o.noeud)<100?contournerChamp(u,o.noeud,o.qx,o.qy):null;
if(k){u.repath=Math.min(u.repath,0.4);avancerCollecteur(u,k.x,k.y,dt);}
else avancerCollecteur(u,o.qx,o.qy,dt);
o.decharge=0;return;
}
}
u.chemin=null;u.travaille=true;
o.decharge+=dt;
if(o.decharge<D.dechargement)return;
const mult=camps[u.camp]&&camps[u.camp].ia?etatIA(u.camp).revenu:1;
let gain=Math.round(u.charge*mult);
if(calculActif())gain-=prelevementVol(u.camp,gain);
if(camps[u.camp])camps[u.camp].reserves+=gain;
if(u.camp===campJoueur)MS.recolte+=gain;
u.charge=0;o.retour=false;o.decharge=0;o.qd=0;o.qt=0;
return;
}
const n=o.noeud;
if(!REGLES_COLLECTE.places){
const tx=n.x+o.ox,ty=n.y+o.oy;
if(dist(u,n)>COLLECTE_DIST+14&&Math.hypot(tx-u.x,ty-u.y)>10){allerVers(u,tx,ty,dt);return;}
}else{
o.qd=0;
if(!o.pl){
const L=placesChamp(n);
const i=choisirPlace(u,L,k=>ents.some(c=>c!==u&&c.est==='unite'&&c.def.collecteur&&!c.mort&&c.ordre
&&c.ordre.type==='recolter'&&c.ordre.noeud===n&&c.ordre.pl===k+1));
if(i>=0){o.pl=i+1;o.ox=L[i].x-n.x;o.oy=L[i].y-n.y;}else o.pl=-1;
o.pt=0;o.sur=false;
}
const tx=n.x+o.ox,ty=n.y+o.oy,dz=Math.hypot(tx-u.x,ty-u.y);
const zone=dist(u,n)<=COLLECTE_DIST+14||dz<=20;
if(o.sur&&dz>16)o.sur=false;
if(!o.sur){
if(zone)o.pt+=dt;
if(dz<=REGLES_COLLECTE.arrivee||(zone&&(o.pl<0||o.pt>=REGLES_COLLECTE.patience)))o.sur=true;
else{
const k=contournerChamp(u,n,tx,ty);
if(k){u.repath=Math.min(u.repath,0.4);avancerCollecteur(u,k.x,k.y,dt);}
else avancerCollecteur(u,tx,ty,dt);
return;
}
}
}
u.chemin=null;u.travaille=true;
const q=Math.min(D.chargement*dt,D.capacite-u.charge,n.reste);
n.reste=Math.max(0,n.reste-q);u.charge+=q;u.recolteT=temps;
}
function majBatiment(b,dt){
if(b.enCours)return;
if(b.camp==='Z'&&baseFinie()){b.cible=null;return;}
if(b.arret){if(b.gal&&b.gal.t0!==null)majGalerie(b,dt);return;}
if(b.gal)majGalerie(b,dt);
if(b.para)majParasol(b,dt);
if(b.para&&b.def.defense.genre==='zenith')tirZenithSurBombardier(b);
if(b.bombes)majBombes(b,dt);
if(b.sat)majLanceur(b,dt);
if(b.def.arme){if(b.retournee)majDefenseRetournee(b,dt);else majDefense(b,dt);}
if(b.occupants&&b.occupants.length)tirOccupants(b,dt);
if(!b.file.length)return;
const type=b.file[0],D=UNITES[type];
if(population[b.camp]>=popMax){b.bloque=true;b.blocage='effectif';return;}
if(D.avion&&placeLibre(b)<0){b.bloque=true;b.blocage='places';return;}
b.bloque=false;
b.prodT+=dt*vitesseProduction(b);
if(b.prodT<D.temps)return;
b.prodT=0;b.file.shift();
if(D.avion){
const u=creerUnite(type,b.camp,b.x,b.y);
stationnerAvion(u,b,placeLibre(b));
population[b.camp]++;
if(b.rally)u.ordre={type:'aller',x:b.rally.x,y:b.rally.y};
notifier(b.camp,D.nom+(estBaseFurtive(b)?' prêt à la base furtive.':' prêt à l’aéroport.'),'succes');
return;
}
const p=D.aerien?{x:b.x,y:b.y+b.rayon+10}:positionSortie(b);
const u=creerUnite(type,b.camp,p.x,p.y);
population[b.camp]++;
if(D.forme==='helico')u.heliport=b;
if(D.collecteur){
const n=b.rally?noeuds.find(k=>k.reste>0&&Math.hypot(k.x-b.rally.x,k.y-b.rally.y)<k.rayon+20):null;
const c=n||champPour(u);
if(c)u.ordre=ordreRecolte(c);
notifier(b.camp,'Collecteur prêt : il part récolter.','succes');
}else if(D.ouvrier){
if(b.rally)u.ordre={type:'aller',x:b.rally.x,y:b.rally.y};
}else if(b.rally){
u.ordre={type:'attaqueDeplacement',x:b.rally.x+(Math.random()-.5)*40,y:b.rally.y+(Math.random()-.5)*40};
}else{
u.ordre={type:'aller',x:p.x+(Math.random()-.5)*60,y:p.y+30+Math.random()*30};
}
}
function majDefenseRetournee(b,dt){
const sien=b.camp;
b.camp=b.retournee.par;
cibleRetournee=b.retournee.hostile?sien:null;
try{majDefense(b,dt);}finally{b.camp=sien;cibleRetournee=null;}
}
function majDefense(b,dt){
const D=b.def;
b.recharge-=dt;b.scan-=dt;b.auraT-=dt;
if(b.auraT<=0){b.auraT=0.5;b.dansAura=dansAura(b);}
if(b.cible&&(b.cible.mort||!peutCibler(b,b.cible)||distBord(b,b.cible)>D.portee))b.cible=null;
if(!b.cible&&b.scan<=0){b.scan=b.camp==='Z'?IA_HOSTILE.base.scan:0.3+Math.random()*0.2;b.cible=chercherCible(b,D.portee);}
if(!b.cible)return;
const c=b.cible,ang=Math.atan2(c.y-b.y,c.x-b.x);
b.angleT=tournerVers(b.angleT,ang,dt*4);
if(b.recharge<=0&&Math.abs(diffAngle(b.angleT,ang))<0.25){
let cad=armeContre(b,c).cadence;
if(b.dansAura&&camps[b.camp]&&camps[b.camp].faction==='karsk')cad*=0.75;
b.recharge=cad;
tirer(b,c);
}
}
const PLACES_AEROPORT=[{x:-55,y:-15},{x:-15,y:-15},{x:25,y:-15}];
const PISTE_Y=52;
const PISTE_SEUIL=66;
const PISTE_ENVOL=80;
const TAXI=70,ACCEL_PISTE=260,FREINAGE=200,ACCEL_VOL=150,MONTEE=70,DESCENTE_MAX=90;
const APPROCHE_DIST=430;
const FINALE_PENTE=380;
const REARMEMENT=6;
const REPARATION_SOL=10;
const PISTE_DELAI_DECOLLAGE=2.6,PISTE_DELAI_ATTERRISSAGE=4;
const VITESSE_MISSILE=640,GUIDAGE_BOMBE=110;
const LAISSE_AVION=700;
const MARGE_CARTE_VOL=260;
const PLACES_BASE_FURTIVE=[{x:0,y:2}],PISTE_Y_BASE_FURTIVE=54;
function placesDe(b){return estBaseFurtive(b)?PLACES_BASE_FURTIVE:PLACES_AEROPORT;}
function pisteYDe(b){return estBaseFurtive(b)?PISTE_Y_BASE_FURTIVE:PISTE_Y;}
function avionsDe(b){const l=[];for(const u of ents)if(!u.mort&&u.base===b)l.push(u);return l;}
function aeroportPlein(b){return(roleMonde==='invite'?flotteAeroport(b).avions:avionsDe(b).length)+b.file.filter(t=>UNITES[t]&&UNITES[t].avion).length>=placesDe(b).length;}
const HELICOS_PAR_AEROPORT=4;
function helicosDe(b){let n=0;for(const u of ents)if(!u.mort&&u.heliport===b)n++;return n;}
function flotteAeroport(b){
if(roleMonde==='invite')return b.flotte&&!b.souvenir?b.flotte:{avions:0,helicos:0};
return{avions:avionsDe(b).length,helicos:helicosDe(b)};
}
function helicosPlein(b){return(roleMonde==='invite'?flotteAeroport(b).helicos:helicosDe(b))+b.file.filter(t=>UNITES[t]&&UNITES[t].forme==='helico').length>=HELICOS_PAR_AEROPORT;}
function placeLibre(b){
let prises=0;
for(const u of ents)if(!u.mort&&u.base===b&&u.place>=0)prises|=1<<u.place;
for(let i=0;i<placesDe(b).length;i++)if(!(prises&(1<<i)))return i;
return-1;
}
function stationnerAvion(u,b,place){
u.base=b;u.place=place>=0?place:0;
const p=placesDe(b)[u.place];
u.x=b.x+p.x;u.y=b.y+p.y;u.angle=u.angleT=Math.PI/2;
u.alt=0;u.vit=0;u.auSol=true;u.phase='sol';
u.attente=null;u.cible=null;u.passe=null;
if(!u.def.bombardier)u.munitions=u.def.munitions;
u.rearmeT=0;u.pretT=temps;
return u;
}
function baseAvion(u){
if(u.base&&!u.base.mort)return u.base;
u.base=null;u.place=-1;
if(temps<u.rechercheT)return null;
u.rechercheT=temps+1;
let best=null,bd=Infinity;
for(const b of ents){
if(b.est!=='batiment'||!(u.def.bombardier?b.def.bombes:b.def.aeroport)||b.camp!==u.camp||b.mort||b.enCours)continue;
if(aeroportPlein(b))continue;
const d=dist(u,b)+(b.arret?1e6:0);
if(d<bd){bd=d;best=b;}
}
if(best){u.base=best;u.place=placeLibre(best);}
return best;
}
function volVers(u,cap,dt,kv,sansRappel){
const D=u.def;
if(!sansRappel&&(u.x<-MARGE_CARTE_VOL||u.y<-MARGE_CARTE_VOL||u.x>LARG+MARGE_CARTE_VOL||u.y>HAUT+MARGE_CARTE_VOL))
cap=Math.atan2(HAUT/2-u.y,LARG/2-u.x);
u.angle=tournerVers(u.angle,cap,D.virage*dt);
const dv=D.vitesse*kv-u.vit;
u.vit=Math.max(90,u.vit+Math.max(-ACCEL_VOL*dt,Math.min(ACCEL_VOL*dt,dv)));
u.x+=Math.cos(u.angle)*u.vit*dt;u.y+=Math.sin(u.angle)*u.vit*dt;
}
function orbiter(u,px,py,dt,R,sens,kv,sansRappel){
const dx=u.x-px,dy=u.y-py,d=Math.hypot(dx,dy);
if(d>R*2.2){volVers(u,Math.atan2(-dy,-dx),dt,1,sansRappel);return;}
const ecart=Math.max(-1,Math.min(1,1.5*(d-R)/R));
volVers(u,Math.atan2(dy,dx)+sens*(Math.PI/2+ecart),dt,kv,sansRappel);
}
function rayonOrbite(u){return Math.max(150,1.3*0.7*u.def.vitesse/u.def.virage);}
function rayonApproche(u){return Math.max(130,1.3*0.6*u.def.vitesse/u.def.virage);}
function attendre(u,dt){orbiter(u,u.attente.x,u.attente.y,dt,rayonOrbite(u),u.sensOrbite||1,0.7);}
function chercherCibleAvion(u,offensif){
const D=u.def,A=u.attente;
if(D.bombardier)return null;
let best=null,bs=Infinity;
for(const e of ents){
if(!peutCibler(u,e))continue;
if(estExtracteur(e))continue;
const vole=enVol(e);
if(!offensif&&((!vole&&D.chasse)||(e.est==='batiment'&&!e.def.arme&&!(e.occupants&&e.occupants.length))))continue;
if(!vole&&D.chasse&&(e.est==='batiment'||(e.def.arme&&e.def.air)||!D.armeSol||efficacite(D.armeSol.arme,e)<0.5))continue;
const d=Math.hypot(e.x-u.x,e.y-u.y);
if(d>D.detection)continue;
if(A&&Math.hypot(e.x-A.x,e.y-A.y)>LAISSE_AVION)continue;
let score=d;
if(vole)score-=400;
else if(e.est==='batiment')score+=120;
else if(D.armeSol&&D.armeSol.arme==='bombe'&&e.def.blindage==='infanterie')score+=220;
if(score<bs){bs=score;best=e;}
}
return best;
}
function tirerAvion(u,c,A,d){
u.tirT=temps;u.recharge=A.cadence;u.poursuiteT=0;
if(A.arme==='missileAir'||A.arme==='bombe')u.munitions--;
const deg=A.degats*(1+0.2*(u.rang||0));
const h1=Math.max(4,u.alt-3);
if(A.arme==='missileAir'){
lancerProjectile({genre:'missileAir',arme:A.arme,sx:u.x,sy:u.y,tx:c.x,ty:c.y,h1,h2:hauteurVisee(c),t:0,
duree:Math.max(0.25,d/VITESSE_MISSILE),degats:deg,zone:0,camp:u.camp,auteur:u,cible:c});
}else if(A.arme==='bombe'){
lancerProjectile({genre:'bombe',arme:A.arme,sx:u.x,sy:u.y,tx:c.x,ty:c.y,h1,h2:0,t:0,
duree:Math.max(0.6,d/Math.max(120,u.vit)),degats:deg,zone:A.zone||50,camp:u.camp,auteur:u,cible:c});
}else{
infliger(c,deg*efficacite(A.arme,c),u);
const lg=LONG_CANON[u.type]||12,ex=u.x+Math.cos(u.angle)*lg,ey=u.y+Math.sin(u.angle)*lg;
effet('trait',{x1:ex,y1:ey,h1,x2:c.x,y2:c.y,h2:hauteurVisee(c),duree:0.07,couleur:'#fff1a8',largeur:1.5,arme:'balle'});
effet('eclair',{x:ex,y:ey,h:h1,duree:0.06,arme:'balle'});
}
}
function passeAttaque(u,c,dt){
if(u.def.bombardier){passeBombardier(u,c,dt);return;}
const D=u.def,vole=enVol(c),A=vole?D.armeAir:D.armeSol;
if(!A){u.cible=null;return;}
const dx=c.x-u.x,dy=c.y-u.y,cap=Math.atan2(dy,dx);
const d=Math.max(1,Math.hypot(dx,dy)-((c.rayon||0)>60?c.rayon*0.8:0));
u.angleT=cap;
if(u.passe==='degagement'){
u.passeT-=dt;
if(u.passeT>0&&d<u.degage){volVers(u,u.angle,dt,1);return;}
u.passe=null;
}
volVers(u,cap,dt,1);
const ecart=Math.abs(diffAngle(u.angle,cap)),virage=D.vitesse/D.virage;
if(d<=A.portee&&ecart<(A.cone||0.3)&&u.recharge<=0&&u.munitions>0&&!armesCoupees(u))tirerAvion(u,c,A,d);
u.poursuiteT+=dt;
const depassee=d<((c.rayon||0)>60?170:vole?70:45),coincee=d<virage*2&&ecart>1.1,longue=vole&&u.poursuiteT>6+(u.id%5)*0.6;
if(depassee||coincee||longue){
u.passe='degagement';u.poursuiteT=0;
u.degage=vole?virage*2.4:A.portee+virage*1.25;
u.passeT=vole?1.2+Math.random()*1.2:5;
}
}
function avionAuSol(u,dt){
const D=u.def,b=u.base;
if(!b){u.phase='vol';u.auSol=false;return;}
u.auSol=true;u.alt=0;u.vit=0;u.cible=null;u.passe=null;
u.angle=tournerVers(u.angle,Math.PI/2,dt*3);
if(b.arret)return;
if(u.pv<u.pvMax)u.pv=Math.min(u.pvMax,u.pv+REPARATION_SOL*dt);
if(D.bombardier){if(!chargerBombes(u,b,dt))return;}
else if(u.munitions<D.munitions){
u.rearmeT-=dt;
if(u.rearmeT>0)return;
u.munitions=D.munitions;u.pretT=temps;
}
let o=u.ordre;
if(o&&(o.type==='rentrer'||(o.type==='attaquer'&&(o.cible.mort||!peutCibler(u,o.cible))))){
if(continuerVersSouvenir(u))o=u.ordre;else u.ordre=o=null;
}
const but=o?(o.type==='attaquer'?o.cible:o.type==='chemin'?o.points[o.i]:o):u.attente;
if(!o&&u.pv<u.pvMax*0.66)return;
if(!but||!isFinite(but.x)||temps<(b.pisteT||0))return;
b.pisteT=temps+PISTE_DELAI_DECOLLAGE;
u.sensPiste=but.x>=b.x?1:-1;
u.phase='sortie';u.auSol=false;
}
function avionDecolle(u,dt){
const D=u.def,b=u.base,s=u.sensPiste||1;
if(!b){u.phase='vol';return;}
if(u.phase==='sortie'&&b.arret){u.phase='rangement';return;}
const cap=s>0?0:Math.PI,xSeuil=b.x-s*PISTE_SEUIL,yAxe=b.y+pisteYDe(b);
if(u.phase==='sortie'){
const dx=xSeuil-u.x,dy=yAxe-u.y,d=Math.hypot(dx,dy);
if(d>2){
u.vit=TAXI;
u.angle=tournerVers(u.angle,Math.atan2(dy,dx),dt*5);
const v=Math.min(d,TAXI*dt);u.x+=dx/d*v;u.y+=dy/d*v;
}else{
u.x=xSeuil;u.y=yAxe;u.vit=0;
u.angle=tournerVers(u.angle,cap,dt*4);
if(Math.abs(diffAngle(u.angle,cap))<0.03){u.angle=cap;u.phase='decollage';}
}
return;
}
u.vit=Math.min(D.vitesse,u.vit+ACCEL_PISTE*dt);
u.x+=s*u.vit*dt;
if((u.x-xSeuil)*s>PISTE_ENVOL)u.alt=Math.min(altCroisiere(u),u.alt+monteeAvion(u)*dt);
if(u.alt>=28)u.phase='vol';
}
function engagerApproche(u,b){
let s=u.x<=b.x?1:-1;
const xEntree=b.x-s*(PISTE_SEUIL+APPROCHE_DIST);
if(xEntree<0||xEntree>LARG)s=-s;
u.sensPiste=s;u.coteApproche=u.y>=b.y+pisteYDe(b)?1:-1;
u.phase='approche';u.cible=null;u.passe=null;
}
function avionSePose(u,dt){
const D=u.def,b=u.base;
if(!b){u.phase='vol';u.place=-1;return;}
const s=u.sensPiste||1,cap=s>0?0:Math.PI,xSeuil=b.x-s*PISTE_SEUIL,yAxe=b.y+pisteYDe(b);
const o=u.ordre,rappel=u.munitions>0&&!!o&&o.type!=='rentrer';
if(u.phase==='approche'){
if(rappel){u.phase='vol';return;}
const xe=xSeuil-s*APPROCHE_DIST,R=rayonApproche(u),cote=u.coteApproche||1,hA=altApproche(u);
if(u.alt<hA)u.alt=Math.min(hA,u.alt+monteeAvion(u)*dt);
else if(u.alt>hA&&Math.hypot(u.x-xe,u.y-yAxe)<900)u.alt=Math.max(hA,u.alt-monteeAvion(u)*dt);
if(Math.abs(u.x-xe)<80&&Math.abs(u.y-yAxe)<55&&Math.abs(diffAngle(u.angle,cap))<0.4&&u.alt<=hA+40&&temps>=(b.pisteT||0)){
b.pisteT=temps+PISTE_DELAI_ATTERRISSAGE;u.phase='finale';
return;
}
orbiter(u,xe,yAxe+cote*R,dt,R,s*cote,0.6,true);
return;
}
if(u.phase==='finale'){
if(rappel&&u.alt>30){u.phase='vol';return;}
const dAxe=(xSeuil-u.x)*s,lat=u.y-yAxe;
volVers(u,Math.atan2(yAxe-u.y,s*120),dt,0.55,true);
const voulue=altApproche(u)*Math.max(0,Math.min(1,dAxe/FINALE_PENTE));
u.alt=Math.max(voulue,u.alt-DESCENTE_MAX*dt);
if(dAxe<170){
const travers=Math.abs(lat)>45||Math.abs(diffAngle(u.angle,cap))>0.7;
if(dAxe>110&&travers&&u.remises<2){u.remises++;engagerApproche(u,b);return;}
u.y-=lat*Math.min(1,dt*5);
u.angle=tournerVers(u.angle,cap,dt*2.5);
}
if(dAxe<=0){u.alt=0;u.y=yAxe;u.angle=cap;u.remises=0;u.phase='roulage';}
return;
}
if(u.phase==='roulage'){
u.alt=0;u.angle=cap;u.y=yAxe;
u.vit=Math.max(TAXI,u.vit-FREINAGE*dt);
u.x+=s*u.vit*dt;
if(u.vit<=TAXI+1||(u.x-b.x)*s>PISTE_SEUIL-10){u.vit=TAXI;u.phase='rangement';}
return;
}
if(u.place<0)u.place=Math.max(0,placeLibre(b));
const p=placesDe(b)[u.place],dx=b.x+p.x-u.x,dy=b.y+p.y-u.y,d=Math.hypot(dx,dy);
u.alt=0;
if(d>2){
u.vit=TAXI;
u.angle=tournerVers(u.angle,Math.atan2(dy,dx),dt*5);
const v=Math.min(d,TAXI*dt);u.x+=dx/d*v;u.y+=dy/d*v;
}else{
u.x=b.x+p.x;u.y=b.y+p.y;u.vit=0;
u.angle=tournerVers(u.angle,Math.PI/2,dt*4);
if(Math.abs(diffAngle(u.angle,Math.PI/2))<0.05){
u.angle=Math.PI/2;u.phase='sol';u.auSol=true;
u.rearmeT=u.munitions<D.munitions?REARMEMENT:0;
if(u.munitions>=D.munitions)u.pretT=temps;
if(u.ordre&&u.ordre.type==='rentrer')u.ordre=null;
}
}
}
function avionEnVol(u,dt){
const D=u.def;
if(u.alt<altCroisiere(u))u.alt=Math.min(altCroisiere(u),u.alt+monteeAvion(u)*dt);
let o=u.ordre;
if(u.pv<u.pvMax*0.35&&baseAvion(u)&&(!o||o.type!=='rentrer')){u.ordre=o={type:'rentrer'};u.cible=null;u.passe=null;}
if(u.munitions<=0||(o&&o.type==='rentrer')){
u.cible=null;u.passe=null;
const b=baseAvion(u);
if(b){engagerApproche(u,b);return;}
if(o&&o.type==='rentrer')u.ordre=null;
if(!u.attente)u.attente={x:Math.max(0,Math.min(LARG,u.x)),y:Math.max(0,Math.min(HAUT,u.y))};
attendre(u,dt);
return;
}
if(armesCoupees(u)&&!(o&&((o.type==='aller'&&o.combat!==true)||o.type==='chemin'))){
u.cible=null;u.passe=null;u.poursuiteT=0;
if(o&&o.type==='attaquer'&&(o.cible.mort||!peutCibler(u,o.cible))&&!continuerVersSouvenir(u))u.ordre=null;
if(!u.attente)u.attente={x:Math.max(0,Math.min(LARG,u.x)),y:Math.max(0,Math.min(HAUT,u.y)),coupe:true};
attendre(u,dt);
return;
}
if(o&&o.type==='attaquer'&&(o.cible.mort||!peutCibler(u,o.cible))&&continuerVersSouvenir(u))o=u.ordre;
if(o&&o.type==='attaquer'){
if(o.cible.mort||!peutCibler(u,o.cible)){u.ordre=o=null;u.cible=null;u.passe=null;}
else u.cible=o.cible;
}else if(o&&(o.type==='aller'||o.type==='chemin')){
const p=o.type==='chemin'?o.points[o.i]:o;
u.cible=null;u.passe=null;
if(!p){u.ordre=null;}
else if(Math.hypot(p.x-u.x,p.y-u.y)<rayonOrbite(u)*1.3){
if(o.type==='chemin'&&++o.i<o.points.length)return;
u.attente={x:p.x,y:p.y};u.ordre=null;
}else{volVers(u,Math.atan2(p.y-u.y,p.x-u.x),dt,1);return;}
}else{
if(o&&o.type==='attaqueDeplacement'){
if(!u.attente||u.attente.x!==o.x||u.attente.y!==o.y)u.attente={x:o.x,y:o.y};
}else if(o)u.ordre=o=null;
const c=u.cible;
if(c&&(!peutCibler(u,c)||(u.attente&&Math.hypot(c.x-u.attente.x,c.y-u.attente.y)>LAISSE_AVION+150))){u.cible=null;u.passe=null;}
if(!u.cible&&u.scan<=0){u.scan=0.4+Math.random()*0.2;u.cible=chercherCibleAvion(u,!!o);}
}
if(u.cible){passeAttaque(u,u.cible,dt);return;}
u.poursuiteT=0;
if(!u.attente){u.ordre={type:'rentrer'};volVers(u,u.angle,dt,0.8);return;}
attendre(u,dt);
}
function majAvion(u,dt){
if(u.base&&u.base.mort){u.base=null;u.place=-1;}
if(u.attente&&u.attente.coupe&&!armesCoupees(u))u.attente=null;
if(u.ordre&&u.ordre.type==='attaquer'&&u.ordre.cible&&!u.def.bombardier&&galerieFermee(u.ordre.cible)&&!continuerVersSouvenir(u))u.ordre=null;
if(u.cible&&!u.def.bombardier&&galerieFermee(u.cible)){u.cible=null;u.passe=null;}
switch(u.phase){
case 'sol':avionAuSol(u,dt);break;
case 'sortie':case 'decollage':avionDecolle(u,dt);break;
case 'approche':case 'finale':case 'roulage':case 'rangement':avionSePose(u,dt);break;
default:avionEnVol(u,dt);
}
}
function bombardiersSansBase(camp){return ents.filter(u=>!u.mort&&u.est==='unite'&&u.camp===camp&&u.def.bombardier&&(!u.base||u.base.mort));}
function bombesABord(b){
if(roleMonde==='invite')return b.bord&&!b.souvenir?b.bord.bombes:0;
let n=0;for(const u of avionsDe(b).concat(bombardiersSansBase(b.camp)))if(u.def.bombardier)n+=u.munitions;
return n;
}
function empechementBombe(b){
if(!estBaseFurtive(b)||b.mort||!b.bombes)return 'Ce bâtiment ne fabrique pas de bombe.';
if(!galeriesActives())return MOTIF_SANS_GALERIES;
if(b.enCours)return 'La base est encore en construction.';
const q=b.bombes,D=b.def.bombes;
if(q.stock+q.fab+bombesABord(b)>=D.max)return 'Deux bombes au plus, prêtes, en fabrication ou à bord.';
const C=camps[b.camp];
return!C||C.reserves<D.cout?MOTIF_RESERVES:null;
}
function commanderBombe(b){
const motif=empechementBombe(b);
if(motif){if(b&&b.camp)notifier(b.camp,motif,motif===MOTIF_RESERVES?'alerte':undefined);return false;}
const q=b.bombes,D=b.def.bombes;
camps[b.camp].reserves-=D.cout;
if(q.fab===0)q.fabT=D.temps;
q.fab++;
return true;
}
function majBombes(b,dt){
const q=b.bombes,D=b.def.bombes;
if(q.fab<=0)return;
q.fabT-=dt;
if(q.fabT>0)return;
q.fab--;q.stock++;
q.fabT=q.fab>0?q.fabT+D.temps:0;
notifier(b.camp,'Bombe anti-abri prête.','succes');
}
function chargerBombes(u,b,dt){
if(u.munitions<u.def.munitions&&b.bombes&&b.bombes.stock>0){
if(!(u.rearmeT>0))u.rearmeT=REARMEMENT;
u.rearmeT-=dt;
if(u.rearmeT>0)return false;
u.rearmeT=0;b.bombes.stock--;u.munitions++;u.pretT=temps;
if(u.munitions<u.def.munitions&&b.bombes.stock>0)return false;
}
return u.munitions>0;
}
function degatsBombeAbri(u,c){return Math.ceil(c.pvMax*u.def.bombardier.part);}
function bombesEnChute(c){let n=0;for(const p of projectiles)if(p.abri===true&&p.cible===c)n++;return n;}
function passeBombardier(u,c,dt){
const D=u.def,B=D.bombardier,dx=c.x-u.x,dy=c.y-u.y,cap=Math.atan2(dy,dx),d=Math.max(1,Math.hypot(dx,dy));
u.angleT=cap;
if(u.passe==='degagement'){
u.passeT-=dt;
if(u.passeT>0&&d<u.degage){volVers(u,u.angle,dt,1);return;}
u.passe=null;
}
volVers(u,cap,dt,1);
const ecart=Math.abs(diffAngle(u.angle,cap)),virage=D.vitesse/D.virage,deg=degatsBombeAbri(u,c);
if(d<=B.portee&&d>80&&ecart<B.cone&&u.recharge<=0&&u.munitions>0&&!armesCoupees(u)&&bombesEnChute(c)*deg<c.pv){
u.munitions--;u.recharge=B.cadence;u.tirT=temps;
lancerProjectile({genre:'bombe',arme:'bombe',sx:u.x,sy:u.y,tx:c.x,ty:c.y,h1:Math.max(4,u.alt-4),h2:0,t:0,
duree:Math.min(B.chute,Math.max(0.6,d/Math.max(120,u.vit))),degats:deg,zone:120,camp:u.camp,auteur:u,cible:c,abri:true});
}
if(d<60||(d<virage*2&&ecart>1.1)){u.passe='degagement';u.degage=B.portee+virage*1.25;u.passeT=6;}
}
const ZENITH_AVION={pause:8,vol:2.8};
function tirZenithSurBombardier(b){
if(b.para.avionT!==undefined&&temps<b.para.avionT)return;
let c=null,bd=b.def.defense.zone;
for(const e of ents)if(!e.mort&&horsAtteinte(e)&&hostile(b.camp,e.camp)){const d=dist(b,e);if(d<=bd){bd=d;c=e;}}
if(!c)return;
b.para.avionT=temps+ZENITH_AVION.pause;
if(b.para.stock<1){notifier(b.camp,'Bombardier furtif ennemi à portée : aucune munition Zénith prête !','alerte');return;}
b.para.stock--;
const reussi=Math.random()*100<chancesInterception(b.camp,'zenith'),v=c.vit||0,duree=ZENITH_AVION.vol;
const x=Math.max(0,Math.min(LARG,c.x+Math.cos(c.angle)*v*duree)),y=Math.max(0,Math.min(HAUT,c.y+Math.sin(c.angle)*v*duree));
b.intT=temps;b.angleT=Math.atan2(y-b.y,x-b.x);
effet('intercepteur',{x0:b.x,y0:b.y,x,y,h:Math.round(altitudeDe(c)),duree,camp:b.camp,reussi,lourd:true,avion:true});
notifier(b.camp,'Bombardier furtif ennemi repéré : la Batterie Zénith tire.','alerte');
notifier(c.camp,'La Batterie Zénith ennemie tire sur notre bombardier !','alerte');
planifierAction(duree,'zenithBombardier',[b.camp,c,reussi]);
}
function rencontreBombardier(v,u,reussi){
if(u.mort||!camps[v])return;
if(!reussi||!enVol(u)){notifier(v,'La Batterie Zénith a manqué le bombardier.','alerte');return;}
notifier(v,'Bombardier furtif abattu !','succes');
notifier(u.camp,'Notre bombardier furtif a été abattu.','alerte');
tuer(u,{camp:v,est:'pouvoir'});
}
function blindageDe(e){return e.est==='batiment'?'batiment':(e.def.avion&&!enVol(e))?'leger':e.def.blindage;}
function efficacite(arme,c){
const ligne=EFFICACITE[arme],k=ligne?ligne[blindageDe(c)]:undefined;
return typeof k==='number'?k:1;
}
function bonusAntiaerien(D,c){
if(!D.bonusAir&&!D.bonusVaisseau)return 1;
if(blindageDe(c)==='vaisseau')return D.bonusVaisseau||1;
return D.bonusAir&&enVol(c)?D.bonusAir:1;
}
function armeContre(u,c){
const D=u.def;
if(u.est==='batiment'&&D.armeSol&&D.armeAir)return enVol(c)?D.armeAir:D.armeSol;
return D;
}
function tirer(u,c){
const D=u.def,A=armeContre(u,c);
u.tirT=temps;
let deg=A.degats*(1+0.2*(u.rang||0));
if(u.camp==='Z'&&u.est==='unite')deg*=renfortHostile();
if(A.bonusHelico&&blindageDe(c)==='helico')deg*=A.bonusHelico;
if(u.dansAura&&camps[u.camp]&&camps[u.camp].faction==='halden')deg*=1.25;
if(D.arme==='plasma'){tirPlasma(u,c,deg);return;}
if(A.missile){
const lg=LONG_CANON[u.type]||10;
const ex=u.x+Math.cos(u.angleT)*lg,ey=u.y+Math.sin(u.angleT)*lg;
const h1=hauteurBouche(u),h2=hauteurVisee(c),d=Math.hypot(c.x-ex,c.y-ey,h2-h1);
lancerProjectile({genre:'missileAir',arme:A.arme,sx:ex,sy:ey,tx:c.x,ty:c.y,h1:h1+2,h2,t:0,
duree:Math.max(0.15,d/480),degats:deg,zone:0,camp:u.camp,auteur:u,cible:c,role:D.role||null});
effet('eclair',{x:ex,y:ey,h:h1,duree:0.08,arme:'balle'});
return;
}
if(D.arme==='roquette'){
for(let k=0;k<(D.salve||1);k++){
const tx=c.x+(Math.random()-.5)*50,ty=c.y+(Math.random()-.5)*50;
lancerProjectile({sx:u.x,sy:u.y,tx,ty,t:-k*0.13,duree:Math.hypot(tx-u.x,ty-u.y)/330+0.25,
degats:deg,zone:D.zone,arme:'roquette',camp:u.camp,auteur:u});
}
return;
}
const lg=LONG_CANON[u.type]||10;
const ex=u.x+Math.cos(u.angleT)*lg,ey=u.y+Math.sin(u.angleT)*lg;
const h1=hauteurBouche(u),h2=hauteurVisee(c);
if(D.arme==='roquetteAT'){
const d=Math.hypot(c.x-ex,c.y-ey,h2-h1);
lancerProjectile({genre:'missileAir',arme:'roquetteAT',sx:ex,sy:ey,tx:c.x,ty:c.y,h1:hauteurBouche(u,4),h2,t:0,
duree:Math.max(0.12,d/420),degats:deg,zone:0,camp:u.camp,auteur:u,cible:c,role:'bazooka'});
effet('eclair',{x:ex,y:ey,h:hauteurBouche(u,4),duree:0.08,arme:'balle'});
return;
}
infliger(c,deg*efficacite(A.arme,c)*bonusAntiaerien(D,c),u);
const armeRendu=A.arme==='precision'||A.arme==='mitrailleuse'?'balle':A.arme;
effet('trait',{x1:ex,y1:ey,h1,x2:c.x,y2:c.y,h2,duree:A.arme==='obus'||A.arme==='precision'?0.12:0.06,
couleur:A.arme==='aa'?'#bfe9ff':'#fff1a8',largeur:A.arme==='obus'?3:1.5,arme:armeRendu,role:D.role});
effet('eclair',{x:ex,y:ey,h:h1,duree:0.06,arme:armeRendu});
if(A.arme==='obus'||A.arme==='drone')effet('explosion',{x:c.x,y:c.y,h:h2,r:A.arme==='obus'?16:11,duree:0.35});
}
function infliger(c,deg,auteur,percant){
if(c.mort||deg<=0||(galerieFermee(c)&&percant!==true))return;
if(c.camp==='N'&&estExtracteur(c))return;
if(c.dans||c.sortieT===temps||(c.def.immeuble&&(c.ruine||c.camp==='N')))return;
if(c.def.bouclier&&c.bouclier>0){deg=absorberBouclier(c,deg,auteur);if(deg<=0)return;}
c.pv-=deg;c.toucheT=temps;
noterCombat(c,auteur,deg);
if(iaHostile!==null&&c.est==='batiment'&&c.pv>0)annulerPurge(c);
if(auteur&&auteur.camp&&auteur.camp!==c.camp&&camps[c.camp]&&camps[auteur.camp]){
const s=camps[c.camp].subi||(camps[c.camp].subi={}),v=s[auteur.camp];
s[auteur.camp]={t:temps,deg:(v&&temps-v.t<90?v.deg:0)+deg};
}
if(CAMPS_JOUEURS.includes(c.camp)&&(c.est==='batiment'||c.def.ouvrier||c.def.collecteur)&&temps-alerteDe(c.camp).t>15&&!coupMuet(c.camp,auteur)){
alertes[c.camp]={t:temps,x:c.x,y:c.y};
if(!window.MODE_DEMO)notifier(c.camp,estExtracteur(c)?'Une de nos pompes est attaquée ! (Espace)':estImmeuble(c)?'Un de nos immeubles est attaqué ! (Espace)'
:c.est==='batiment'?'Notre base est attaquée ! (Espace pour y aller)':
c.def.collecteur?'Un collecteur est attaqué ! (Espace)':'Nos ouvriers sont attaqués ! (Espace)','alerte');
}
const ra=auteur&&auteur.dans?auteur.dans:auteur;
if(c.est==='unite'&&c.def.arme&&ra&&(ra.est==='unite'||ra.est==='batiment')&&!ra.mort
&&!c.cible&&!c.ordre&&!c.def.ouvrier&&peutCibler(c,ra))c.cible=ra;
if(REGLES.riposteEnRoute&&c.est==='unite'&&c.def.arme&&ra&&(ra.est==='unite'||ra.est==='batiment')&&!ra.mort
&&!c.def.ouvrier&&peutCibler(c,ra))noterAgresseur(c,ra);
if(c.pv<=0){if(c.def.immeuble)effondrerImmeuble(c,auteur);else tuer(c,auteur);}
}
function tuer(c,auteur,sansDecompte){
if(calculActif()&&c&&!c.mort){
if(c.recherche)notifier(c.camp,'Laboratoire détruit : recherche de la génération '+c.recherche.gen+' perdue.','alerte');
if(c.gardeFou)notifier(c.camp,'Laboratoire détruit : garde-fou '+c.gardeFou.niveau+' perdu.','alerte');
if(!sansDecompte)crediterDestruction(c,auteur);
}
if(connexions!==null&&c)delete connexions.ralentis[c.id];
if(iaHostile!==null&&c&&!c.mort&&c.est==='batiment')detruireFoyer(c);
if(c&&c.sat&&!c.mort&&c.sat.stock>0)notifier(c.camp,'Lanceur détruit : '+(c.sat.stock>1?c.sat.stock+' satellites perdus.':'satellite perdu.'),'alerte');
if(c.def&&c.def.immeuble){effondrerImmeuble(c,auteur);return;}
c.mort=true;c.pv=0;
effetsDeMort(c);
if(c.est==='batiment'){
const t=c.def.taille;
if(c.camp!=='Z'||estInscrit(c))for(let rr=Math.max(0,c.r);rr<Math.min(LIGNES,c.r+t);rr++)for(let cc=Math.max(0,c.c);cc<Math.min(COLS,c.c+t);cc++)grille[rr*COLS+cc]=0;
if(c.camp==='Z')batimentHostileDetruit(c,auteur);
notifier(c.camp,c.def.nom+' détruit(e) !','alerte');
if(c.def.aeroport||c.def.bombes)for(const u of ents){
if(u.mort||u.base!==c)continue;
if(enVol(u)){u.base=null;u.place=-1;}else tuer(u,auteur);
}
}
if(auteur&&auteur.camp&&auteur.camp!==c.camp&&camps[auteur.camp]){
if(!auteur.galerie)camps[auteur.camp].points+=(c.def.cout||(estExtracteur(c)?EXTRACTEUR.valeur:800)) / (c.est==='batiment'?180:220);
if(auteur.est==='unite'&&!auteur.mort){
auteur.kills++;
const r=auteur.kills>=6?2:auteur.kills>=2?1:0;
if(r>auteur.rang){
auteur.rang=r;
notifier(auteur.camp,auteur.def.nom+' promu(e) '+(r===1?'vétéran.':'élite.'),'succes');
}
}
}
if(!sansDecompte)for(const v of CAMPS_JOUEURS){
if(!camps[v]&&v!==campJoueur)continue;
if(c.camp===v)statsDe(v).perdues++;
else if(horsJoueurs(c.camp)||(CAMPS_JOUEURS.includes(c.camp)&&equipeDe(c.camp)!==equipeDe(v)))statsDe(v).detruites++;
}
if(c.def.forme==='vaisseauMere')vaisseauDetruit(c);
}
function effetsDeMort(c){
if(c.est==='batiment'&&c.camp==='Z'&&baseMasquee())marquerTirsOrphelins(c);
journalMuet++;
const pouvoir=effetsPouvoir;effetsPouvoir=0;
try{
const grand=c.est==='batiment'?1:(c.def.forme==='infanterie'||c.def.forme==='ouvrier')?0:0.5;
const h=hauteurVisee(c);
if(c.def.rendu==='aliens'){
}else if(grand>0){
effet('explosion',{x:c.x,y:c.y,h,r:c.est==='batiment'?c.rayon*1.2:c.rayon*2,duree:0.8,grande:true,
batiment:c.est==='batiment'});
for(let k=0;k<(c.est==='batiment'?6:2);k++)effet('fumee',{x:c.x+(Math.random()-.5)*c.rayon,y:c.y+(Math.random()-.5)*c.rayon,duree:1.6+Math.random()});
if(!enVol(c)&&!cacheeLocale(c))brulure(c.x,c.y,c.rayon*(c.est==='batiment'?1.3:1.6),c.camp);
}else{
effet('explosion',{x:c.x,y:c.y,h,r:7,duree:0.3});
}
}finally{journalMuet--;effetsPouvoir=pouvoir;}
}
function explosionZone(x,y,r,deg,arme,auteur,bord){
const perte=1-(typeof bord==='number'?bord:0.5);
for(const e of ents){
if(e.mort||e.camp===auteur.camp||allies(e.camp,auteur.camp)||(horsJoueurs(auteur.camp)&&(e.camp==='N'||horsJoueurs(e.camp))))continue;
if(galerieFermee(e))continue;
if(horsAtteinte(e))continue;
const d=Math.max(0,Math.hypot(e.x-x,e.y-y)-e.rayon*0.5);
if(d>r)continue;
const a=e.def.blindage==='vaisseau'&&auteur.pouvoir?'frappe':arme;
infliger(e,deg*(1-perte*d/r)*efficacite(a,e),auteur);
}
}
function brulure(x,y,r,camp){
if(journalReseau&&!journalMuet)journalReseau.effets.push({type:'brulure',x,y,r,camp});
if(vueParJoueur()&&!pointVuLocal(x,y,r)&&!(camp&&aNosYeux(vueLocaleCourante,camp)))return;
if(!mondeMuet&&window.R3D&&R3D.ajouterBrulure)R3D.ajouterBrulure(x,y,r);
}
function planifier(delai,fn){evenements.push({t:delai,fn});}
const ACTIONS_DIFFEREES={
frappe(x,y,P,auteur){explosionZone(x,y,P.rayon,300,'frappe',auteur);effet('explosion',{x,y,h:0,r:P.rayon,duree:0.9,grande:true});brulure(x,y,P.rayon*0.8,auteur.camp);},
essaim(x,y,P,auteur){
const a=Math.random()*Math.PI*2,d=Math.sqrt(Math.random())*P.rayon;
const px=x+Math.cos(a)*d,py=y+Math.sin(a)*d;
effet('trait',{x1:px-50,y1:py-50,h1:240,x2:px,y2:py,h2:0,duree:0.18,couleur:'#a8d8ff',largeur:1.5,arme:'drone'});
effet('explosion',{x:px,y:py,h:0,r:22,duree:0.4});
explosionZone(px,py,50,60,'frappe',auteur);
},
marteau(x,y,P,auteur){
const a=Math.random()*Math.PI*2,d=Math.sqrt(Math.random())*P.rayon;
const px=x+Math.cos(a)*d,py=y+Math.sin(a)*d;
effet('explosion',{x:px,y:py,h:0,r:40,duree:0.7,grande:true});
brulure(px,py,26,auteur.camp);
explosionZone(px,py,80,140,'roquette',auteur);
},
impactGalerie(fMissile,x,y,G,auteur){
if(fMissile.abattuA!==undefined)return;
explosionZone(x,y,G.rayon,G.degats,'missileGalerie',auteur,0.5);
effet('explosion',{x,y,h:0,r:G.rayon,duree:0.9,grande:true});
brulure(x,y,G.rayon*0.8,auteur.camp);
},
rencontreReussie(v,r,g,fMarqueur,credites,trajet){rencontreReussieA(v,r,g.camp,fMarqueur,credites,trajet);},
rencontreManquee(v,r,impactT,trajet,S){rencontreManquee(v,r,impactT,trajet);tirSuivantInterception(S,0);},
zenithBombardier(v,u,reussi){rencontreBombardier(v,u,reussi);},
};
function planifierAction(delai,nom,args){evenements.push({t:delai,nom,args});}
function batimentRenforts(campId){
return ents.find(b=>b.est==='batiment'&&b.camp===campId&&b.type==='qg'&&!b.mort)
||ents.find(b=>b.est==='batiment'&&b.camp===campId&&!b.mort&&!estGalerie(b)&&!estAnnexe(b))||null;
}
function empechementPouvoir(campId,P,x,y){
if(P.cible){
if(!isFinite(x)||!isFinite(y)||x<0||y<0||x>LARG||y>HAUT)return 'Cible hors de la carte.';
}
if(P.cle==='renforts'&&!batimentRenforts(campId))return 'Aucun bâtiment pour accueillir les renforts.';
return null;
}
function activerPouvoir(campId,cle,x,y,gratuit){
const C=camps[campId];
if(!C)return false;
const P=(POUVOIRS[C.faction]||[]).find(p=>p.cle===cle);
if(!P)return false;
const empeche=empechementPouvoir(campId,P,x,y);
if(empeche){
if(!gratuit)notifier(campId,empeche,'alerte');
return false;
}
if(!gratuit){
if(!pouvoirsActifs[campId]||C.points<P.cout||(C.recharges[cle]||0)>0)return false;
C.points-=P.cout;C.recharges[cle]=P.recharge;
}
const auteur={camp:campId,est:'pouvoir',pouvoir:true};
notifier('tous',v=>v===campId?{texte:P.nom+' déclenché(e).',genre:'succes'}
:allies(campId,v)?{texte:'Notre allié déclenche : '+P.nom+'.',genre:'succes'}
:P.cible?{texte:'Alerte : '+P.nom+' ennemi(e) en approche !',genre:'alerte'}
:{texte:'L’ennemi reçoit des renforts.',genre:'alerte'});
const coul=FACTIONS[C.faction].couleur;
switch(cle){
case 'frappe':
effet('marqueur',{x,y,camp:campId,r:P.rayon,duree:1.2,couleur:coul,pouvoir:cle});
effet('missile',{x,y,duree:1.2});
planifierAction(1.2,'frappe',[x,y,P,auteur]);
break;
case 'essaim':
effet('marqueur',{x,y,camp:campId,r:P.rayon,duree:2.2,couleur:coul,pouvoir:cle});
for(let k=0;k<26;k++)planifierAction(2.2+k*0.11,'essaim',[x,y,P,auteur]);
break;
case 'marteau':
effet('marqueur',{x,y,camp:campId,r:P.rayon,duree:2.6,couleur:coul,pouvoir:cle});
for(let k=0;k<16;k++)planifierAction(2.6+k*0.22,'marteau',[x,y,P,auteur]);
break;
case 'renforts':{
const qg=batimentRenforts(campId);
if(qg)for(let k=0;k<5;k++){
const p=positionSortie(qg);
const u=creerUnite('conscrit',campId,p.x+(k-2)*16,p.y);
u.ordre={type:'aller',x:p.x+(k-2)*22,y:p.y+40};
}
break;
}
}
return true;
}
const CYCLE_GALERIE={
ouverture:4,
sortie:7.5,
levee:8.5,
departs:[10.5,11.1],
vol:5,
rabat:12.5,
rentree:16,
duree:19.5,
};
const MOTIF_SANS_GALERIES='Galeries de tir désactivées dans cette partie.';
function nombreFr(v){return String(v).replace('.',',');}
function empechementFabrication(b){
if(!estGalerie(b)||b.mort)return 'Ce bâtiment ne fabrique pas de missile.';
if(!galeriesActives())return MOTIF_SANS_GALERIES;
if(b.enCours)return 'La galerie est encore en construction.';
const g=b.gal,G=b.def.galerie;
if(g.lourd>0||g.fabLourd>0)return MOTIF_GALERIE_LOURDE;
if(g.stock+g.fab>=G.lanceurs)return G.lanceurs>1?'Les deux lanceurs ont déjà leur missile (prêt ou en fabrication).'
:'Le lanceur a déjà son missile (prêt ou en fabrication).';
const C=camps[b.camp];
if(!C||C.reserves<G.coutMissile)return MOTIF_RESERVES;
return null;
}
const MOTIF_GALERIE_LOURDE='La galerie contient déjà un missile lourd (prêt ou en fabrication).';
const MOTIF_LOURD_GALERIE_PLEINE='Un missile lourd demande une galerie vide : elle a déjà un missile léger (prêt ou en fabrication).';
function empechementFabricationLourd(b){
if(!estGalerie(b)||b.mort||!b.def.galerie.lourd)return 'Ce bâtiment ne fabrique pas de missile lourd.';
if(!galeriesActives())return MOTIF_SANS_GALERIES;
if(b.enCours)return 'La galerie est encore en construction.';
const g=b.gal,L=b.def.galerie.lourd;
if(g.lourd>0||g.fabLourd>0)return MOTIF_GALERIE_LOURDE;
if(g.stock>0||g.fab>0)return MOTIF_LOURD_GALERIE_PLEINE;
const C=camps[b.camp];
if(!C||C.reserves<L.cout)return MOTIF_RESERVES;
return null;
}
function commanderMissileLourd(b){
const motif=empechementFabricationLourd(b);
if(motif){if(b&&b.camp)notifier(b.camp,motif,motif===MOTIF_RESERVES?'alerte':undefined);return false;}
const g=b.gal,L=b.def.galerie.lourd;
camps[b.camp].reserves-=L.cout;
g.fabLourd=1;g.fabT=L.temps;
return true;
}
function armeChargee(b){
const G=b.def.galerie;
return b.gal&&b.gal.lourd>0&&G.lourd?G.lourd:{degats:G.degats,rayon:G.rayon,dispersion:G.dispersion,vol:CYCLE_GALERIE.vol};
}
function armeDuCycle(b){
const G=b.def.galerie;
return b.gal&&b.gal.cycleLourd===true&&G.lourd?G.lourd:{degats:G.degats,rayon:G.rayon,dispersion:G.dispersion,vol:CYCLE_GALERIE.vol};
}
function commanderMissile(b){
const motif=empechementFabrication(b);
if(motif){if(b&&b.camp)notifier(b.camp,motif,motif===MOTIF_RESERVES?'alerte':undefined);return false;}
const g=b.gal,G=b.def.galerie;
camps[b.camp].reserves-=G.coutMissile;
if(g.fab===0)g.fabT=G.tempsMissile;
g.fab++;
return true;
}
function empechementTirGalerie(b,x,y,x2,y2){
if(!estGalerie(b)||b.mort)return 'Ce bâtiment ne tire pas.';
if(!galeriesActives())return MOTIF_SANS_GALERIES;
if(b.enCours)return 'La galerie est encore en construction.';
if(b.arret&&b.arret.incident)return 'La galerie est à l’arrêt (incident du modèle).';
if(b.arret&&b.arret.hostile==='lien')return 'La galerie est à l’arrêt (système infecté).';
if(b.arret&&b.arret.hostile)return 'La galerie est à l’arrêt (IA hostile).';
if(b.arret)return 'La galerie est à l’arrêt (black-out).';
if(b.gal.t0!==null)return 'Tir déjà en cours.';
if(b.gal.stock<1&&!(b.gal.lourd>0))return b.gal.fab>0||b.gal.fabLourd>0?'Aucun missile prêt : fabrication en cours.':'Aucun missile prêt : fabriquez-en un d’abord.';
if(!Number.isFinite(x)||!Number.isFinite(y)||x<0||y<0||x>LARG||y>HAUT)return 'Cible hors de la carte.';
if((x2!==undefined||y2!==undefined)&&(!Number.isFinite(x2)||!Number.isFinite(y2)||x2<0||y2<0||x2>LARG||y2>HAUT))
return 'Seconde cible hors de la carte.';
return null;
}
function ouvrirGalerie(b,x,y,x2,y2){
if(entsVraisIA&&ents!==entsVraisIA){
const masque=ents;ents=entsVraisIA;
try{return ouvrirGalerieReelle(b,x,y,x2,y2);}finally{ents=masque;}
}
return ouvrirGalerieReelle(b,x,y,x2,y2);
}
function ennemiALImpact(a,b,s){
if(hostile(a,b))return true;
if(!enTreve(a,b)||equipeDe(a)===equipeDe(b))return false;
const L=[resteTreve(a),resteTreve(b)].filter(x=>x!==null);
return L.length>0&&Math.min(...L)<=s;
}
function delaiDernierImpact(b){return CYCLE_GALERIE.departs[b.gal.n-1]+armeDuCycle(b).vol;}
function ouvrirGalerieReelle(b,x,y,x2,y2){
const motif=empechementTirGalerie(b,x,y,x2,y2);
if(motif){if(b&&b.camp)notifier(b.camp,motif,'alerte');return false;}
const g=b.gal,camp=b.camp;
const lourd=g.lourd>0;
if(lourd){g.lourd=0;g.n=1;g.cycleLourd=true;b.galLourd=true;}
else{g.n=Math.min(g.stock,b.def.galerie.lanceurs);g.stock-=g.n;}
g.t0=temps;g.cx=x;g.cy=y;g.tires=0;
if(!lourd&&g.n>1&&x2!==undefined){g.cx2=x2;g.cy2=y2;}else{delete g.cx2;delete g.cy2;}
b.galT=0;b.galN=g.n;
const delai=delaiDernierImpact(b);
for(const v of campsEnJeu())if(ennemiALImpact(camp,v,delai)){
alertes[v]={t:temps,x:b.x,y:b.y};
if(lourd&&etatsIA[v]&&etatsIA[v].defense)etatsIA[v].defense.lourdVu=true;
}
const depart=CYCLE_GALERIE.departs[0];
notifier('tous',v=>v===camp?{texte:b.def.nom+' : ouverture'+(lourd?', missile lourd':'')+', départ dans '+nombreFr(depart)+' s.',genre:'succes'}
:allies(camp,v)&&!ennemiALImpact(camp,v,delai)?{texte:lourd?'Notre allié ouvre sa galerie de tir : missile lourd.':'Notre allié ouvre sa galerie de tir.',genre:'info'}
:{texte:lourd?'Galerie ennemie en ouverture : missile lourd ! (Espace)':'Galerie ennemie en ouverture ! (Espace)',genre:'alerte'});
proposerInterceptions(b);
return true;
}
function departMissileGalerie(b,rang,dt){
const g=b.gal,G=armeDuCycle(b),camp=b.camp,vol=G.vol,lourd=g.cycleLourd===true;
let x=g.cx,y=g.cy;
if(rang===1&&g.cx2!==undefined){x=g.cx2;y=g.cy2;}
if(G.dispersion>0){
const a=Math.random()*Math.PI*2,d=Math.sqrt(Math.random())*G.dispersion;
x=Math.max(0,Math.min(LARG,x+Math.cos(a)*d));y=Math.max(0,Math.min(HAUT,y+Math.sin(a)*d));
}
const fMissile=effet('missile',lourd?{x,y,duree:vol,camp,galerie:rang+1,x0:b.x,y0:b.y,lourd:true}
:{x,y,duree:vol,camp,galerie:rang+1,x0:b.x,y0:b.y});
const fMarqueur=effet('marqueur',{x,y,camp,r:G.rayon,duree:vol,couleur:faction(camp).couleur,pouvoir:'galerie'});
if(rang===0){
const delai=delaiDernierImpact(b)-CYCLE_GALERIE.departs[0];
for(const v of campsEnJeu())if(ennemiALImpact(camp,v,delai)){
alertes[v]={t:temps,x,y};
if(etatsIA[v]&&etatsIA[v].defense)etatsIA[v].defense.subi=true;
}
notifier('tous',v=>v===camp?{texte:(lourd?'Missile lourd parti':g.n>1?'Salve partie':'Missile parti')+' : impact dans '+vol+' s.',genre:'succes'}
:allies(camp,v)&&!ennemiALImpact(camp,v,delai)?{texte:lourd?'Notre allié a lancé un missile lourd.':'Notre allié a lancé un missile.',genre:'info'}
:{texte:lourd?'Missile lourd ennemi en approche ! (Espace)':'Missile ennemi en approche ! (Espace)',genre:'alerte'});
}
if(tenterInterceptions(b,x,y,fMissile,fMarqueur,dt,lourd))return;
const auteur={camp,est:'galerie',galerie:true};
planifierAction(vol+dt*0.5,'impactGalerie',[fMissile,x,y,G,auteur]);
}
function majGalerie(b,dt){
const g=b.gal,G=b.def.galerie,C=CYCLE_GALERIE;
if(g.t0===null){
b.galT=null;b.galN=0;
if(g.fab>0){
g.fabT-=dt;
if(g.fabT<=0){
g.fab--;g.stock++;
g.fabT=g.fab>0?g.fabT+G.tempsMissile:0;
notifier(b.camp,b.def.nom+' : missile prêt'+(G.lanceurs>1?' ('+g.stock+' sur '+G.lanceurs+').':'.'),'succes');
}
}else if(g.fabLourd>0){
g.fabT-=dt;
if(g.fabT<=0){
g.fabLourd=0;g.lourd=1;g.fabT=0;
notifier(b.camp,b.def.nom+' : missile lourd prêt.','succes');
}
}
return;
}
const t=temps-g.t0,eps=1e-6;
while(g.tires<g.n&&t>=C.departs[g.tires]-eps){departMissileGalerie(b,g.tires,dt);g.tires++;}
if(t>=C.duree-eps){
g.t0=null;g.n=0;g.tires=0;b.galT=null;b.galN=0;delete g.cx2;delete g.cy2;
if(g.cycleLourd){g.cycleLourd=false;b.galLourd=false;}
notifier(b.camp,b.def.nom+' : fermeture terminée, de nouveau intouchable.');
return;
}
b.galT=t;b.galN=g.n;
}
const MOTIF_MUNITIONS_PLEINES='Quatre munitions au plus, prêtes ou en fabrication.';
const MOTIF_MUNITIONS_PLEINES_ZENITH='Deux munitions au plus, prêtes ou en fabrication.';
function empechementMunition(b){
if(!estBatterie(b)||b.mort||!b.para)return 'Ce bâtiment ne fabrique pas de munition.';
if(!galeriesActives())return MOTIF_SANS_GALERIES;
if(b.enCours)return 'La batterie est encore en construction.';
const p=b.para,D=b.def.defense;
if(p.stock+p.fab>=D.stockMax)return D.stockMax===4?MOTIF_MUNITIONS_PLEINES:D.stockMax===2?MOTIF_MUNITIONS_PLEINES_ZENITH
:D.stockMax+' munitions au plus, prêtes ou en fabrication.';
const C=camps[b.camp];
if(!C||C.reserves<D.coutMunition)return MOTIF_RESERVES;
return null;
}
function commanderMunition(b){
const motif=empechementMunition(b);
if(motif){if(b&&b.camp)notifier(b.camp,motif,motif===MOTIF_RESERVES?'alerte':undefined);return false;}
const p=b.para,D=b.def.defense;
camps[b.camp].reserves-=D.coutMunition;
if(p.fab===0)p.fabT=D.tempsMunition;
p.fab++;
return true;
}
function majParasol(b,dt){
const p=b.para,D=b.def.defense;
if(p.fab<=0)return;
p.fabT-=dt;
if(p.fabT>0)return;
p.fab--;p.stock++;
p.fabT=p.fab>0?p.fabT+D.tempsMunition:0;
notifier(b.camp,b.def.nom+' : munition prête ('+p.stock+' sur '+D.stockMax+').','succes');
}
function cleCycleGalerie(g){return g.id+'@'+(g.gal?g.gal.t0:'');}
function radarsActifs(camp){
let n=0;
if(campBrouille(camp))return 0;
for(const e of ents)if(e.camp===camp&&!e.mort&&!e.enCours&&!e.arret&&estRadar(e))n++;
return n;
}
function chancesDepuisRadars(n,genre){
if(genre==='zenith'){
const Z=BATIMENTS.zenith.defense,k=Math.max(0,Math.floor(n));
return k===0?Z.chancesBase:Z.chancesAvecRadars[Math.min(k,Z.chancesAvecRadars.length)-1];
}
const D=BATIMENTS.parasol.defense;
return Math.min(D.chancesMax,D.chancesBase+D.chancesParRadar*Math.max(0,n));
}
function chancesInterception(camp,genre){return chancesDepuisRadars(radarsActifs(camp),genre);}
const RENCONTRE_INTERCEPTION=3;
const ECART_RENCONTRES=0.5;
const DUREE_RESULTAT=6;
const INTERCEPTION_MISSILE={
leger:{genre:'parasol',rencontre:RENCONTRE_INTERCEPTION,volSuivant:1.5},
lourd:{genre:'zenith',rencontre:5,volSuivant:2},
};
const reglesInterception=lourd=>lourd?INTERCEPTION_MISSILE.lourd:INTERCEPTION_MISSILE.leger;
function batterieDe(camp,genre){
const voulu=genre||'parasol';
for(const e of ents)if(e.camp===camp&&e.para&&!e.mort&&!e.enCours&&!e.arret&&e.def.defense.genre===voulu)return e;
return null;
}
function dansZoneProtegee(bat,x,y){return Math.hypot(x-bat.x,y-bat.y)<=bat.def.defense.zone;}
function avanceMissile(f){return 0.65*f+0.35*f*f*(3-2*f);}
function hauteurRencontre(d,f,lourd){return(lourd?Math.max(420,Math.min(760,d*0.45)):Math.max(200,Math.min(560,d*0.3)))*4*f*(1-f);}
function galerieDeProposition(p){
for(const e of ents)if(e.id===p.galerie){
const memeCycle=!!e.gal&&(roleMonde==='invite'?e.gal.t0!==null&&Math.abs(e.gal.t0-p.t0)<=0.03:e.gal.t0===p.t0);
return!e.mort&&memeCycle&&e.gal.tires<e.gal.n?e:null;
}
return null;
}
function fixerReponse(camp,p,oui){
p.reponse=!!oui;
const bat=batterieDe(camp,p.genre);
if(bat){if(oui)bat.para.autorise[p.cle]=true;else delete bat.para.autorise[p.cle];}
}
function reponseOrdinateur(camp,p){
const bat=batterieDe(camp,p.genre);
fixerReponse(camp,p,!!(bat&&bat.para.stock>0));
}
function oublierInterceptionsFinies(camp,E){
for(const cle in E.propositions)if(!galerieDeProposition(E.propositions[cle]))delete E.propositions[cle];
for(const cle in E.resultats){
const r=E.resultats[cle];
if(r.tires===r.rencontres&&(r.t===null||temps-r.t>DUREE_RESULTAT))delete E.resultats[cle];
}
for(const genre of GENRES_BATTERIES){
const bat=batterieDe(camp,genre);
if(bat)for(const cle in bat.para.autorise)if(!E.propositions[cle])delete bat.para.autorise[cle];
}
}
const GENRES_BATTERIES=['parasol','zenith'];
function proposerInterceptions(g){
const cle=cleCycleGalerie(g),C=CYCLE_GALERIE,lourd=!!(g.gal&&g.gal.cycleLourd===true),R=reglesInterception(lourd);
for(const v of campsEnJeu()){
if(!ennemiALImpact(g.camp,v,delaiDernierImpact(g))||!enVie(v))continue;
if(!batterieDe(v,R.genre)){
if(lourd&&batterieDe(v,'parasol'))notifier(v,'Missile lourd : la Batterie Parasol ne peut rien.','info');
else if(!lourd&&batterieDe(v,'zenith'))notifier(v,'Missile léger : la Batterie Zénith ne peut rien.','info');
continue;
}
const Cv=camps[v];
if(!Cv.interception)Cv.interception={propositions:{},resultats:{}};
oublierInterceptionsFinies(v,Cv.interception);
const p={cle,camp:v,galerie:g.id,tireur:g.camp,gx:g.x,gy:g.y,t0:g.gal.t0,
depart:g.gal.t0+C.departs[0],n:g.gal.n,reponse:null,genre:R.genre,lourd};
Cv.interception.propositions[cle]=p;
if(Cv.ia)reponseOrdinateur(v,p);
}
}
function propositionOuverte(camp){
const C=camps[camp],E=C&&C.interception;
if(!E)return null;
let meilleure=null,tMin=Infinity;
for(const cle in E.propositions){
const p=E.propositions[cle],g=galerieDeProposition(p);
if(!g)continue;
const t=g.gal.t0+CYCLE_GALERIE.departs[g.gal.tires];
if(t<tMin){tMin=t;meilleure=p;}
}
return meilleure;
}
function propositionsOuvertes(camp,exclues){
const C=camps[camp],E=C&&C.interception,L=[];
if(!E)return L;
for(const cle in E.propositions){
const p=E.propositions[cle],g=galerieDeProposition(p);
if(!g||(exclues&&exclues[cle]))continue;
L.push({p,t:g.gal.t0+CYCLE_GALERIE.departs[g.gal.tires]});
}
return L.sort((a,b)=>a.t-b.t).map(x=>x.p);
}
function propositionEnCours(camp,exclues){
const vivante=q=>!!batterieDe(camp,q.genre);
const liste=exclues?propositionsOuvertes(camp,exclues).filter(vivante):null;
let p=liste?liste[0]:propositionOuverte(camp);
if(p&&!liste&&!vivante(p))p=propositionsOuvertes(camp).filter(vivante)[0];
const bat=p&&batterieDe(camp,p.genre);
if(!bat)return null;
const genre=bat.def.defense.genre;
const g=galerieDeProposition(p),prochain=g.gal.t0+CYCLE_GALERIE.departs[g.gal.tires];
const marge=roleMonde==='invite'?RESEAU.margeInterception:0;
return{cle:p.cle,camp,galerie:p.galerie,tireur:p.tireur,gx:p.gx,gy:p.gy,depart:p.depart,
prochainDepart:prochain,departDans:Math.max(0,prochain-temps-marge),n:p.n,restants:g.gal.n-g.gal.tires,
chances:chancesInterception(camp,genre),radars:radarsActifs(camp),munitions:bat.para.stock,fabrication:bat.para.fab,
reponse:p.reponse,ouvertes:liste?liste.length:1,armees:liste?liste.filter(q=>q.reponse===true).length:(p.reponse===true?1:0),
cles:liste?liste.map(q=>q.cle):[p.cle],genre,lourd:p.lourd===true,
genres:liste?liste.map(q=>q.genre||'parasol'):[genre],lignes:lignesProposition(camp,liste||[p])};
}
function lignesProposition(camp,liste){
const L=[];
for(const q of liste){
const genre=q.genre||'parasol';
let l=L.find(x=>x.genre===genre);
if(!l){
const b=batterieDe(camp,genre);
if(!b)continue;
l={genre,lourd:genre==='zenith',chances:chancesInterception(camp,genre),munitions:b.para.stock,fabrication:b.para.fab,
fabDans:b.para.fab>0?Math.max(0,b.para.fabT):null,ouvertes:0,armees:0};
L.push(l);
}
l.ouvertes++;if(q.reponse===true)l.armees++;
}
return L;
}
function repondreInterception(camp,oui,cle){
const C=camps[camp],E=C&&C.interception;
if(!E)return false;
const p=cle?E.propositions[cle]:propositionOuverte(camp);
if(!p||!galerieDeProposition(p)||!batterieDe(camp,p.genre))return false;
fixerReponse(camp,p,oui);
return true;
}
function resultatDuCycle(E,p){
return E.resultats[p.cle]||(E.resultats[p.cle]={cle:p.cle,galerie:p.galerie,tireur:p.tireur,n:p.n,missiles:0,
horsZone:0,sansMunition:0,tires:0,rencontres:0,abattus:0,parAllie:0,impactT:null,t:null,
genre:p.genre||'parasol',lourd:p.lourd===true});
}
function issueInterception(r){
if(r.tires>r.rencontres)return 'enVol';
const abattus=r.abattus+r.parAllie;
if(abattus>0)return abattus>=r.missiles?'reussie':'partielle';
if(r.tires>0)return 'manquee';
if(r.horsZone>0)return 'horsZone';
if(r.sansMunition>0)return 'sansMunition';
return null;
}
function resultatInterception(camp){
const C=camps[camp],E=C&&C.interception;
if(!E)return null;
let r=null;
for(const cle in E.resultats){
const x=E.resultats[cle];
if(x.t===null||(x.tires===x.rencontres&&temps-x.t>DUREE_RESULTAT))continue;
if(!r||x.t>r.t)r=x;
}
if(!r)return null;
const issue=issueInterception(r);
return issue?Object.assign({},r,{issue,impactDans:r.impactT===null?null:Math.max(0,r.impactT-temps)}):null;
}
const VOL_INTERCEPTEUR_SUIVANT=1.5,MARGE_DERNIERE_RENCONTRE=0.25;
const RAFALE_BATTERIE=1.5;
function tenterInterceptions(g,x,y,fMissile,fMarqueur,dt,lourd){
const cle=cleCycleGalerie(g),file=[];
for(const v of campsEnJeu()){
const E=camps[v].interception,p=E&&E.propositions[cle];
if(!p||!enVie(v))continue;
if(camps[v].ia&&p.reponse!==true)reponseOrdinateur(v,p);
if(p.reponse!==true)continue;
if(!batterieDe(v,p.genre))continue;
file.push({v,E,p});
}
if(!file.length)return false;
const vol=lourd?g.def.galerie.lourd.vol:CYCLE_GALERIE.vol;
return tirSuivantInterception({g,x,y,fMissile,fMarqueur,file,i:0,t0:temps,attente:[],lourd:!!lourd,vol},dt*0.5);
}
function tirSuivantInterception(S,marge){
const R=reglesInterception(S.lourd),vol=S.vol||CYCLE_GALERIE.vol,{g,x,y}=S,ecoule=temps-S.t0;
for(;S.i<S.file.length;S.i++){
const{v,E,p}=S.file[S.i],bat=enVie(v)?batterieDe(v,p.genre):null;
if(!bat)continue;
const suivant=ecoule>0;
const tV=suivant?ecoule+(S.lourd?R.volSuivant:VOL_INTERCEPTEUR_SUIVANT):R.rencontre;
if(tV>vol-MARGE_DERNIERE_RENCONTRE+1e-6)continue;
if(suivant&&p.reponse!==true)continue;
const r=resultatDuCycle(E,p);
r.missiles++;
const trajet=trajetVu(r,S);
if(!dansZoneProtegee(bat,x,y)){
r.horsZone++;trajet.issue='horsZone';
if(r.horsZone===1)notifier(v,'Missile hors de la zone protégée : pas d’interception.','info');
r.t=temps;continue;
}
if(bat.para.stock<1){
r.sansMunition++;trajet.issue='sansTir';
notifier(v,'Aucune munition prête : notre batterie ne tire pas.','alerte');
r.t=temps;S.attente.push({r,sansMunition:true,trajet});continue;
}
bat.para.stock--;
const reussi=Math.random()*100<chancesInterception(v,bat.def.defense.genre);
const duree=tV-ecoule,f=tV/vol,k=avanceMissile(f),rx=g.x+(x-g.x)*k,ry=g.y+(y-g.y)*k;
if(!(temps-bat.intT<RAFALE_BATTERIE))bat.intT=temps;
bat.angleT=Math.atan2(ry-bat.y,rx-bat.x);
effet('intercepteur',S.lourd?{x0:bat.x,y0:bat.y,x:rx,y:ry,h:hauteurRencontre(Math.hypot(x-g.x,y-g.y),f,true),duree,camp:v,reussi,lourd:true}
:{x0:bat.x,y0:bat.y,x:rx,y:ry,h:hauteurRencontre(Math.hypot(x-g.x,y-g.y),f),duree,camp:v,reussi});
r.tires++;r.t=temps;
trajet.tir=temps;trajet.rencontre=temps+duree;
if(reussi){
S.fMissile.abattuA=tV;
const credites=S.attente.slice();
for(let j=S.i+1;j<S.file.length;j++){
const s=S.file[j],b2=enVie(s.v)?batterieDe(s.v,s.p.genre):null;
if(b2&&dansZoneProtegee(b2,x,y)){
const r2=resultatDuCycle(s.E,s.p);if(r2.t===null)r2.t=temps;
credites.push({r:r2,nouveau:true,trajet:trajetVu(r2,S)});
}
}
S.i=S.file.length;
planifierAction(duree+marge,'rencontreReussie',[v,r,g,S.fMarqueur,credites,trajet]);
return S.t0===temps;
}
const impactT=S.t0+vol;
S.attente.push({r,trajet});
S.i++;
planifierAction(duree+marge,'rencontreManquee',[v,r,impactT,trajet,S]);
return false;
}
return false;
}
function trajetVu(r,S){
if(!r.trajets)r.trajets=[];
const t={depart:S.t0,vol:S.vol||CYCLE_GALERIE.vol,lourd:!!S.lourd,tir:null,rencontre:null,issue:null,abattuA:null};
r.trajets.push(t);
return t;
}
function rencontreManquee(v,r,impactT,trajet){
r.rencontres++;r.impactT=impactT;r.t=temps;
if(trajet)trajet.issue='manque';
const reste=Math.max(1,Math.ceil(impactT-temps-1e-6));
notifier(v,'Interception manquée — impact dans '+reste+' s.','alerte');
}
function rencontreReussieA(v,r,tireur,fMarqueur,credites,trajet){
r.rencontres++;r.abattus++;r.t=temps;
if(trajet){trajet.issue='abattu';trajet.abattuA=temps-trajet.depart;}
if(fMarqueur)fMarqueur.vie=0;
if(fMarqueur&&journalReseau&&!journalMuet)journalReseau.effets.push({type:'abattu',x:fMarqueur.x,y:fMarqueur.y,duree:0,camp:tireur});
for(const c of credites){
const a=c.r;
if(c.nouveau)a.missiles++;
if(c.sansMunition)a.sansMunition--;
a.parAllie++;a.t=temps;
if(c.trajet)c.trajet.abattuA=temps-c.trajet.depart;
}
notifier('tous',w=>w===v?{texte:'Interception réussie : missile abattu.',genre:'succes'}
:w===tireur?{texte:'Missile intercepté !',genre:'alerte'}
:allies(v,w)?{texte:'Notre allié a abattu un missile ennemi.',genre:'succes'}
:allies(tireur,w)?{texte:'Le missile de notre allié a été intercepté.',genre:'info'}:null);
}
function nouvelEtatIA(){
return{t:0,vague:7,premiereVague:210,revenu:1,indexVeh:0,indexInf:0,indexAvion:0,tourAvion:true,nAvions:0,besoin:null,active:true,
construit:true,vagues:null,cible:null,prochaineVague:Infinity,nVagues:0,attenteVague:0,frappeT:0,campCible:null};
}
let etatsIA={};
function etatIA(id){return etatsIA[id]||(etatsIA[id]=nouvelEtatIA());}
let ia=etatIA('I');
function reinitialiserIA(){etatsIA={};ia=etatIA('I');iaHostile=null;}
const IA_COLLECTEURS={facile:2,normal:3,difficile:3,ultra:3};
const IA_HELICOS={facile:1,normal:2,difficile:3,ultra:3};
function niveauIA(id){
const E=etatsIA[id],n=(E&&E.niveau)||difficulte;
return n==='ultra'&&MISSION?'difficile':n;
}
function niveauDur(id){const n=niveauIA(id);return n==='difficile'||n==='ultra';}
function estUltra(id){return!MISSION&&niveauIA(id)==='ultra';}
function lotAncienIA(id){const E=etatsIA[id];return!!(E&&E.lotAncien);}
function lotIA(id){return!MISSION&&niveauDur(id)&&!lotAncienIA(id);}
function lotDifficileIA(id){return lotIA(id)&&niveauIA(id)==='difficile';}
const RESERVE_COLLECTEUR=400;
const LOT_IA={attenteAvion:45,attentePlan:1e9,calme:true,avionSansChar:true,contact:700,contactVague:1100,menaceMin:300,
depotMin:600,depotMax:1500,depotLibre:450,depotsRebatis:2,recul:250,rappel:1,apresUltra:600,epargneUltra:4,epargneDifficile:4,ratioEpargne:1,
retraiteTete:true,sansUsure:true,rejoindre:true,blesses:'recule',abriLoin:1000,reculBlesse:300,posteDefense:true};
const REGLES={mortALElimination:true,riposteEnRoute:true,riposteArret:false,riposteMemoire:4};
function releveRetardIA(id,armee,bats){
const menace=ents.some(e=>e.est==='unite'&&!e.mort&&e.def.arme&&!(e.def.avion&&enVol(e))&&hostile(id,e.camp)&&bats.some(b=>dist(b,e)<550));
let moi=0;for(const u of armee)moi+=valeurCombat(u);
return{menace,moi,fort:menace?0:plusForteArmeeHostile(id)};
}
function enRetardIA(R,ratio){return R.menace||R.moi<(ratio||0.8)*R.fort;}
function champDepotIA(id,bats,qg){
if(!qg)return null;
let best=null,bd=Infinity;
for(const n of noeuds){
if(n.reste<LOT_IA.depotMin||bats.some(b=>b.def.depot&&dist(b,n)<LOT_IA.depotLibre))continue;
const d=dist(qg,n);
if(d>LOT_IA.depotMax||d>=bd)continue;
if(ents.some(e=>!e.mort&&e.est==='batiment'&&e.camp!=='N'&&hostile(id,e.camp)&&!estAnnexe(e)&&dist(e,n)<d*1.25))continue;
if(ents.some(e=>!e.mort&&e.est==='unite'&&e.def.arme&&!e.def.ouvrier&&!(e.def.avion&&enVol(e))&&hostile(id,e.camp)&&dist(e,n)<600))continue;
bd=d;best=n;
}
return best;
}
function centreDepotIA(n,qg){
const dx=qg.x-n.x,dy=qg.y-n.y,d=Math.hypot(dx,dy)||1;
return{x:n.x+dx/d*120,y:n.y+dy/d*120};
}
const IA_OUVRIERS_MAX=4;
const DEFENSE_AIR_COMMUN={partAvion:0.8,partAeroport:900,partFixe:0.35,fixesMax:5,mobilesMax:12,sol:0.6,chasseurs:0.34,chasseursMax:3,
memoire:120,dAbord:4,part:0.5,avionsMin:2,rayonCouvert:260,poste:95,ecartPoste:170};
const DEFENSE_AIR_IA={difficile:DEFENSE_AIR_COMMUN,ultra:DEFENSE_AIR_COMMUN};
function reglagesAirIA(id){const E=etatsIA[id];return MISSION||(E&&E.sansDefenseAir)?null:DEFENSE_AIR_IA[niveauIA(id)]||null;}
function aviationConnueIA(id){
const R=reglagesAirIA(id);if(!R)return null;
const ia=etatIA(id),vus=ordinateurAveugle(id)?ia.avionsVus||(ia.avionsVus={}):{},P={};
const du=c=>P[c]||(P[c]={avions:0,aeroports:0,valeur:0,sol:0});
for(const e of ents){
if(e.mort||e.demo||e.camp==='N'||horsJoueurs(e.camp)||!hostile(id,e.camp))continue;
if(e.est==='batiment'){if(e.def.aeroport)du(e.camp).aeroports++;}
else if(e.def.bombardier)continue;
else if(e.def.avion)vus[e.id]={t:temps,v:e.def.cout,c:e.camp};
else du(e.camp).sol+=valeurCombat(e);
}
for(const k in vus){const v=vus[k];if(temps-v.t>R.memoire){delete vus[k];continue;}
if(!hostile(id,v.c))continue;
const p=du(v.c);p.avions++;p.valeur+=v.v;}
const A={avions:0,aeroports:0,valeur:0};
for(const c in P){const p=P[c];if((p.avions<R.avionsMin&&p.aeroports<2)||p.valeur+p.aeroports*BATIMENTS.aeroport.cout<R.part*p.sol)continue;
A.avions+=p.avions;A.aeroports+=p.aeroports;A.valeur+=p.valeur;}
return A.avions||A.aeroports?A:null;
}
function besoinsAirIA(id,F,bats,armee){
const A=aviationConnueIA(id);if(!A)return null;
const R=reglagesAirIA(id),total=A.valeur*R.partAvion+A.aeroports*R.partAeroport;
const prixFixe=BATIMENTS.batterie.cout,prixDCA=F.antiair?UNITES[F.antiair].cout:300;
const fixes=Math.min(R.fixesMax,Math.max(1,Math.round(total*R.partFixe/prixFixe)));
const mobiles=Math.min(R.mobilesMax,Math.max(1,Math.round(total*(1-R.partFixe)/prixDCA)));
const n=bats.filter(b=>b.type==='batterie').length;
return{A,fixes,mobiles,chasseurs:A.avions?Math.min(R.chasseursMax,Math.ceil(A.avions*R.chasseurs)):0,manqueFixe:n<fixes,nFixes:n};
}
function pointsAirIA(id,bats){
const L=[],qg=bats.find(b=>b.type==='qg')||bats[0],compte=new Map();
for(const e of ents)if(e.camp===id&&!e.mort&&e.def.collecteur){const n=noeudProche(e);if(n)compte.set(n,(compte.get(n)||0)+1);}
let champ=null,k=0;for(const[n,c]of compte)if(c>k){k=c;champ=n;}
if(champ&&qg){
const d=bats.filter(b=>b.def.depot&&!b.enCours).sort((a,b)=>dist(a,champ)-dist(b,champ))[0]||qg,dd=dist(d,champ)||1,m=Math.min(dd,110);
if(dd<900)L.push({x:champ.x+(d.x-champ.x)/dd*m,y:champ.y+(d.y-champ.y)/dd*m});
}
const usine=bats.find(b=>b.type==='usine'),aero=bats.find(b=>b.def.aeroport);
if(usine)L.push(usine);if(qg)L.push(qg);if(aero)L.push(aero);
return L;
}
function construireDefenseAirIA(C,B,bats,ouvriers,gardeC){
const D=BATIMENTS.batterie;
if(!B.manqueFixe||!ouvriers.length||!autorise('batiments','batterie')||!bats.some(b=>b.type==='usine'&&!b.enCours))return;
if(ents.some(b=>b.camp===C.id&&b.est==='batiment'&&!b.mort&&b.enCours)||C.reserves-gardeC<D.cout)return;
const R=reglagesAirIA(C.id),couv=p=>bats.reduce((n,b)=>n+(b.def.arme&&b.def.air&&dist(b,p)<R.rayonCouvert?1:0),0);
let best=null,bs=Infinity;
pointsAirIA(C.id,bats).forEach((p,i)=>{const s=couv(p)*10+i;if(s<bs){bs=s;best=p;}});
const pos=best&&trouverEmplacement('batterie',best);
const o=ouvriers.find(o=>!o.ordre||o.ordre.type==='reparer')||ouvriers.find(u=>!(u.ordre&&u.ordre.type==='capturer'))||ouvriers[0];
if(pos)construireBatiment(C.id,'batterie',pos.c,pos.r,[o]);
}
function gardeAirIA(id,bats,armee){
const pris=new Set(),F=faction(id),R=reglagesAirIA(id);
if(!aviationConnueIA(id))return pris;
const P=pointsAirIA(id,bats);if(!P.length)return pris;
const dca=armee.filter(u=>u.type===F.antiair).sort((a,b)=>a.id-b.id);
dca.forEach((u,i)=>{
pris.add(u);u.enVague=false;if(u.ultra)u.ultra=null;
const p=P[Math.floor(i/2)%P.length],a=i*2.4,x=p.x+Math.cos(a)*R.poste,y=p.y+Math.sin(a)*R.poste;
if(u.cible||Math.hypot(u.x-x,u.y-y)<R.ecartPoste)return;
if(u.ordre&&u.ordre.type==='aller'&&effets.some(f=>f.type==='chargeSol'))return;
if(u.ordre&&u.ordre.type==='attaqueDeplacement'&&Math.hypot(u.ordre.x-x,u.ordre.y-y)<R.ecartPoste)return;
const q=pointLibre(x,y);u.ordre={type:'attaqueDeplacement',x:q.x,y:q.y};u.chemin=null;
});
return pris;
}
function gardeDefenseAirIA(id,B,n,gardeC){
const R=reglagesAirIA(id);
if(!B||!R||n>=R.dAbord)return gardeC;
return ents.some(e=>e.camp===id&&!e.mort&&e.def.collecteur)?0:gardeC;
}
function dcaAirPermiseIA(id,B,armee,mesDCA,F){
if(mesDCA>=B.mobiles)return false;
if(mesDCA<2)return true;
let moi=0;for(const u of armee)if(u.type!==F.antiair)moi+=valeurCombat(u);
const sol={};let fort=0;
for(const e of ents)if(!e.mort&&e.est==='unite'&&e.camp!=='N'&&!horsJoueurs(e.camp)&&!e.def.avion&&hostile(id,e.camp)){sol[e.camp]=(sol[e.camp]||0)+valeurCombat(e);fort=Math.max(fort,sol[e.camp]);}
return moi>=reglagesAirIA(id).sol*fort;
}
function economieIA(C,F,bats,ouvriers,armee,qg){
const ia=etatIA(C.id);
const libre=o=>!o.ordre||o.ordre.type==='reparer';
const chantiers=bats.filter(b=>b.enCours);
for(const b of chantiers){
if(!ouvriers.some(o=>o.ordre&&o.ordre.type==='construire'&&o.ordre.bat===b)){
const o=ouvriers.find(libre);
if(o){o.ordre={type:'construire',bat:b};o.chemin=null;}
}
}
for(const o of ouvriers)if(!o.ordre){const r=batimentAReparer(o,1400);if(r)o.ordre={type:'reparer',bat:r};}
const collecteurs=ents.filter(e=>e.camp===C.id&&e.est==='unite'&&!e.mort&&e.def.collecteur).length;
const prodC=bats.filter(b=>!b.enCours&&(F.production[b.type]||[]).includes('collecteur'));
const enFileC=prodC.reduce((n,b)=>n+b.file.filter(t=>t==='collecteur').length,0);
const U=estUltra(C.id);
const voulu=noeuds.some(n=>n.reste>0)?(U?collecteursUltra(C.id,bats):(IA_COLLECTEURS[niveauIA(C.id)]||3)):0;
const manqueC=prodC.length>0&&collecteurs+enFileC<voulu&&autorise('unites','collecteur');
const gardeC=manqueC?(U?gardeCollecteurUltra(C.id,collecteurs):RESERVE_COLLECTEUR):0;
if(manqueC){
const p=prodC.filter(b=>!b.file.length).sort((a,c)=>(a.type==='qg'?0:1)-(c.type==='qg'?0:1))[0];
if(p)commander(p,'collecteur');
if(collecteurs===0&&!prodC.some(b=>b.file.includes('collecteur'))){if(calculActif()&&!modelesCoupesIA(C.id))modelesBloquesIA(C);return;}
}else if(qg&&!qg.enCours&&qg.file.length<1&&ouvriers.length<(U?ouvriersUltra(C.id,ouvriers.length):IA_OUVRIERS_MAX))commander(qg,F.ouvrier);
const menaceAir=ents.some(e=>!e.mort&&hostile(C.id,e.camp)&&!horsJoueurs(e.camp)&&
((e.est==='batiment'&&e.def.aeroport)||(e.est==='unite'&&e.def.aerien&&!e.def.bombardier)));
const plan=(U?planUltra(C.id,F,bats,menaceAir)
:menaceAir?['caserne',F.special,'usine',F.special,'aeroport','batterie','caserne','usine',F.defense]
:['caserne',F.special,'usine',F.special,'aeroport','caserne','usine',F.defense,'batterie'])
.filter(t=>t&&BATIMENTS[t]&&((t!=='aeroport'&&t!=='batterie')||autorise('batiments',t)));
ia.champDepot=null;
if(!U&&lotDifficileIA(C.id)&&F.special!=='depot'&&(F.extras||[]).includes('depot')&&autorise('batiments','depot')){
const depots=bats.filter(b=>b.type==='depot'),vus=ia.depotsVus||(ia.depotsVus={});
for(const d of depots)vus[d.id]=true;
const perdus=Object.keys(vus).length-depots.length;
if(!depots.length&&perdus<=LOT_IA.depotsRebatis){
const n=champDepotIA(C.id,bats,qg),i=plan.indexOf(F.defense);
if(n&&i>=0){ia.champDepot=n;plan.splice(i,0,'depot');}
}
}
if(galeriesActives())ajouterGalerieAuPlan(C.id,F,plan,U);
const aero=bats.find(b=>b.def.aeroport&&!b.enCours&&!b.file.length&&avionsDe(b).length<PLACES_AEROPORT.length);
let avionVoulu=null,urgent=false;
const airB=besoinsAirIA(C.id,F,bats,armee);
if(aero){
const aviationAdverse=ents.some(e=>!e.mort&&hostile(C.id,e.camp)&&
((e.est==='unite'&&e.def.avion&&!e.def.bombardier&&enVol(e))||(e.est==='batiment'&&e.def.aeroport&&e.file.some(t=>UNITES[t]&&UNITES[t].avion))));
const mesF15=ents.filter(e=>e.camp===C.id&&e.type==='f15'&&!e.mort).length;
urgent=airB?mesF15<airB.chasseurs:aviationAdverse&&!mesF15;
avionVoulu=urgent?'f15':IA_AVIONS[ia.indexAvion%IA_AVIONS.length];
if(!autorise('unites',avionVoulu))avionVoulu=null;
if(U&&avionVoulu&&!avionUtileUltra(C.id,urgent,armee))avionVoulu=null;
}
const premierAvion=!!avionVoulu&&(ia.nAvions===0||avionsDe(aero).length===0);
ia.besoin=null;
let iBesoin=-1;
const galerieLibre=premierAvion&&galeriesActives()&&!!F.galerie&&plan.includes(F.galerie);
const galDue=!U&&galeriesActives()?galerieDueIA(C,F,plan,bats,armee,gardeC):SANS_GALERIE_DUE;
const epG=galDue.ep;
const veutGalerie=!!F.galerie&&plan.includes(F.galerie);
const defD=galeriesActives()?defenseDueIA(C,bats,armee,gardeC,galDue,veutGalerie):SANS_DEFENSE_DUE;
const epL=galeriesActives()?projetLourdIA(C,bats,armee,gardeC):0;
const epM=calculActif()&&!modelesCoupesIA(C.id)?epargneModelesIA(C,bats,armee,gardeC+epG+defD.ep+epL):0;
const epF=galeriesActives()?projetFurtifIA(C,bats,armee,gardeC+epG+defD.ep+epL+epM):0;
const epD=defD.ep,epGD=epG+epD+epL+epM+epF;
let avionLibere=false,planLibere=false,releveR=null;
const retardR=()=>releveR||(releveR=releveRetardIA(C.id,armee,bats));
if(lotDifficileIA(C.id)){
if(!premierAvion)ia.attenteAvionT=null;
else if(ia.attenteAvionT==null)ia.attenteAvionT=temps;
else{
const attente=temps-ia.attenteAvionT,calme=!(LOT_IA.calme&&enRetardIA(retardR()));
avionLibere=attente>LOT_IA.attenteAvion&&calme;
planLibere=attente>LOT_IA.attentePlan&&calme;
}
}
if(!chantiers.length&&(!premierAvion||galerieLibre||planLibere)){
const compte={};
if(galDue.due&&galDue.quoi==='galerie'&&epG>=BATIMENTS[F.galerie].cout){ia.besoin=F.galerie;iBesoin=plan.indexOf(F.galerie);}
else for(let i=0;i<plan.length;i++){
const t=plan[i];
compte[t]=(compte[t]||0)+1;
if(bats.filter(b=>b.type===t).length<compte[t]){
if(galDue.due&&BATIMENTS[t].galerie)continue;
ia.besoin=t;iBesoin=i;break;
}
}
if(galerieLibre&&!planLibere&&iBesoin!==plan.indexOf(F.galerie)){ia.besoin=null;iBesoin=-1;}
if(U&&ia.besoin&&!batimentPermisUltra(C.id,ia.besoin,bats)){ia.besoin=null;iBesoin=-1;}
if(ia.besoin){
const D=BATIMENTS[ia.besoin];
const ok=!D.requiert||bats.some(b=>b.type===D.requiert&&!b.enCours);
if(ok&&C.reserves-gardeC-(D.galerie?epD:epGD)>=D.cout&&ouvriers.length>=1&&(!D.galerie||!empechementGalerie(C.id,ia.besoin))){
const pos=D.galerie?emplacementGalerieIA(C.id,ia.besoin,qg||bats[0])
:trouverEmplacement(ia.besoin,U?centreChantierUltra(C.id,ia.besoin,qg||bats[0])
:ia.besoin==='depot'&&ia.champDepot&&qg?centreDepotIA(ia.champDepot,qg):(qg||bats[0]));
const o=ouvriers.find(libre)||ouvriers.find(u=>!(u.ordre&&u.ordre.type==='capturer'))||ouvriers[0];
if(pos&&o){
const nb=construireBatiment(C.id,ia.besoin,pos.c,pos.r,[o]);
if(nb&&D.galerie)noterGalerieIA(C.id,{quoi:'chantier',x:Math.round(nb.x),y:Math.round(nb.y)});
}
}
}
}
if(defD.due)construireDefenseIA(C,defD,bats,ouvriers,qg,gardeC);
if(airB)construireDefenseAirIA(C,airB,bats,ouvriers,(airB.nFixes?gardeC:gardeDefenseAirIA(C.id,airB,0,gardeC))+epGD);
const iAero=plan.indexOf('aeroport');
const apresAero=iAero>=0&&iBesoin>iAero&&ia.besoin!=='batterie'&&!(ia.besoin&&BATIMENTS[ia.besoin].galerie);
let reserveMin=(ia.besoin&&collecteurs>=2&&!apresAero
?(BATIMENTS[ia.besoin].galerie&&!U?0:BATIMENTS[ia.besoin].cout):0)+gardeC+epGD;
if(lotDifficileIA(C.id)){
const dtE=ia.epBatT==null?0:Math.min(2,Math.max(0,temps-ia.epBatT));
ia.epBatT=temps;
if(ia.besoin&&apresAero&&!BATIMENTS[ia.besoin].galerie){
const enRetard=enRetardIA(retardR(),LOT_IA.ratioEpargne);
if(!enRetard)ia.epBat=(ia.epBat||0)+LOT_IA.epargneDifficile*dtE;
ia.epBat=Math.min(BATIMENTS[ia.besoin].cout,ia.epBat||0,Math.max(0,C.reserves-reserveMin));
if(!enRetard)reserveMin+=ia.epBat;
}else ia.epBat=0;
}
const infanterie=armee.filter(u=>u.def.forme==='infanterie').length;
const aUsine=bats.some(b=>b.type==='usine'&&!b.enCours);
const blindeCombat=t=>!!(UNITES[t]&&UNITES[t].arme&&UNITES[t].sol&&!UNITES[t].aerien&&UNITES[t].forme!=='infanterie');
const blindes=armee.filter(u=>blindeCombat(u.type)).length;
const reserveChar=!MISSION&&blindes<3&&bats.some(b=>b.type==='usine'&&!b.enCours&&!b.file.length)?480:0;
let epargne=0;
if(!aUsine||niveauDur(C.id))ia.tourAvion=true;
const peuDAvions=!!aero&&avionsDe(aero).length<2;
if(avionVoulu&&(urgent||premierAvion||ia.tourAvion||peuDAvions)){
if(C.reserves-UNITES[avionVoulu].cout>=(peuDAvions?gardeC+epGD:reserveMin)+(urgent||(LOT_IA.avionSansChar&&avionLibere&&premierAvion)?0:reserveChar)){
if(commander(aero,avionVoulu)){ia.tourAvion=false;ia.nAvions++;if(!urgent)ia.indexAvion++;}
}else if(premierAvion||peuDAvions||armee.length>=6)epargne=UNITES[avionVoulu].cout;
}
const avionPrioritaire=LOT_IA.avionSansChar&&avionLibere&&premierAvion&&epargne>0;
const mesHelicos=armee.filter(u=>u.def.forme==='helico').length+bats.reduce((n,b)=>n+b.file.filter(t=>UNITES[t]&&UNITES[t].forme==='helico').length,0);
const aeroH=bats.find(b=>b.def.aeroport&&!b.enCours&&b.file.length<2&&!helicosPlein(b));
if(aeroH&&armee.length>=4&&mesHelicos<(IA_HELICOS[niveauIA(C.id)]||2)&&!U){
const types=(F.helicos||[]).filter(t=>autorise('unites',t));
if(types.length){
const t=types[(ia.indexHelico||0)%types.length];
const seuil=(mesHelicos===0?gardeC+epGD:reserveMin+epargne)+reserveChar;
if(C.reserves-UNITES[t].cout>=seuil&&commander(aeroH,t))ia.indexHelico=(ia.indexHelico||0)+1;
}
}
const appareilsAdverses=ents.filter(e=>!e.mort&&e.est==='unite'&&e.def.aerien&&!e.def.bombardier&&e.def.forme!=='vaisseauMere'&&hostile(C.id,e.camp)).length;
const enFile=t=>bats.reduce((n,b)=>n+b.file.filter(x=>x===t).length,0);
const mesDCA=armee.filter(u=>u.type===F.antiair).length+enFile(F.antiair);
ia.nVeh=ia.nVeh||0;ia.nDCA=ia.nDCA||0;
const dcaPermise=()=>(ia.nDCA+1)*3<=ia.nVeh+1;
const aDepanner=armee.filter(u=>u.def.forme!=='infanterie'&&!u.def.repare&&u.def.arme).length;
const[repInf,repVeh]=(F.reparateurs||[]).map(t=>autorise('unites',t)?t:null);
if(galeriesActives())fabriquerMissileIA(C,bats,reserveMin);
if(galeriesActives())munitionsDefenseIA(C,gardeC);
if(galeriesActives())acheterFurtifIA(C,bats,ouvriers,qg,gardeC+epG+defD.ep+epL+epM);
if(U){productionUltra(C,F,bats,armee,gardeC,reserveMin,epargne,airB);return;}
let charAttendu=0;
for(const b of MISSION?bats:bats.slice().sort((a,c)=>(c.type==='usine')-(a.type==='usine'))){
if(b.enCours||b.file.length>=2)continue;
let choix=null,dcaUrgente=false,dcaAir=false,prioriteChar=false;
if(b.type==='caserne'){
if(!aUsine||infanterie<8||C.reserves>900){
const liste=(F.iaInfanterie||[]).filter(t=>autorise('unites',t));
choix=liste.length?liste[(ia.indexInf||0)%liste.length]:F.production.caserne[0];
if(repInf&&infanterie>=5&&armee.filter(u=>u.type===repInf).length<2&&(ia.indexInf||0)%3===2)choix=repInf;
}
}else if(b.type==='usine'){
const liste=MISSION?F.iaVehicules:F.iaVehicules.filter(t=>autorise('unites',t));
choix=liste.length?liste[ia.indexVeh%liste.length]:null;
const dcaOk=F.antiair&&autorise('unites',F.antiair);
if(choix===F.antiair&&(!appareilsAdverses||(!MISSION&&!dcaPermise())))choix=liste.find(t=>t!==F.antiair)||null;
if(!MISSION&&dcaOk&&appareilsAdverses>=1&&mesDCA<Math.min(4,Math.ceil(appareilsAdverses/2))&&dcaPermise()){choix=F.antiair;dcaUrgente=true;}
if(airB&&dcaOk&&dcaAirPermiseIA(C.id,airB,armee,mesDCA,F)){dcaAir=choix!==F.antiair;choix=F.antiair;dcaUrgente=true;}
if(dcaOk&&ia.indexVeh%2===0&&vaisseauMere())choix=F.antiair;
else if(repVeh&&!(airB&&dcaUrgente)&&aDepanner>=3&&blindes>=2&&armee.filter(u=>u.type===repVeh).length+enFile(repVeh)<(niveauDur(C.id)?2:1))choix=repVeh;
prioriteChar=!MISSION&&((blindeCombat(choix)&&blindes<4)||(choix&&choix===repVeh));
if(prioriteChar&&!b.file.length)charAttendu=Math.max(charAttendu,UNITES[choix].cout);
}
const seuil=dcaUrgente&&choix===F.antiair?gardeDefenseAirIA(C.id,airB,mesDCA,gardeC)
:prioriteChar?(blindes<2&&blindeCombat(choix)?gardeC+epGD:reserveMin)+(avionPrioritaire?epargne:0)
:reserveMin+(b.type==='usine'||infanterie>=4?epargne:0)+(b.type==='caserne'&&infanterie>=4?charAttendu:0);
if(choix&&C.reserves-UNITES[choix].cout>=seuil){
const ok=commander(b,choix);
if(ok&&b.type==='usine'){ia.indexVeh++;ia.tourAvion=true;if(!(dcaAir&&choix===F.antiair)){ia.nVeh++;if(choix===F.antiair)ia.nDCA++;}}
if(ok&&b.type==='caserne')ia.indexInf=(ia.indexInf||0)+1;
}
}
}
const IA_CAPTURE={
normal:{pres:1000,loin:0},
difficile:{pres:1000,loin:2600},
ultra:{pres:1000,loin:2600},
};
const IA_CAPTURE_ZONES={menace:600,armee:700,conteste:15,attente:120};
function captureIA(id,bats,ouvriers,qg){
const R=IA_CAPTURE[niveauIA(id)];
if(!R||!qg||MISSION||ouvriers.length<2)return;
const M=IA_CAPTURE_ZONES;
if(!ents.some(b=>!b.mort&&b.def.extracteur))return;
const E=etatIA(id),K=E.capture||(E.capture={ouvrier:null,bat:null,contesteT:null,attente:{}});
const enCours=ouvriers.find(o=>o.ordre&&o.ordre.type==='capturer');
if(enCours){
const b=enCours.ordre.bat;
K.ouvrier=enCours.id;K.bat=b?b.id:null;
if(b&&b.capture&&b.capture.conteste){
if(K.contesteT==null)K.contesteT=temps;
else if(temps-K.contesteT>M.conteste){
executerOrdre(id,{type:'arret',ids:[enCours.id]});
K.attente[b.id]=temps+M.attente;K.contesteT=null;K.ouvrier=null;
}
}else K.contesteT=null;
return;
}
if(K.ouvrier!=null){
const w=ents.find(e=>e.id===K.ouvrier);
if((!w||w.mort)&&K.bat!=null)K.attente[K.bat]=temps+M.attente;
K.ouvrier=null;K.contesteT=null;
}
const cibles=[];
for(const b of ents){
if(b.mort||!b.def.extracteur||refusCapture(id,b)||K.attente[b.id]>temps)continue;
if(b.capture&&(b.capture.equipe===equipeDe(id)||b.capture.conteste))continue;
cibles.push(b);
}
if(!cibles.length)return;
const libres=ouvriers.filter(o=>!o.ordre||o.ordre.type==='reparer');
if(!libres.length)return;
const armeHostile=e=>!e.mort&&hostile(id,e.camp)&&((!!e.def.arme&&!e.def.ouvrier&&(e.est==='batiment'?!e.enCours:e.est==='unite'&&!(e.def.avion&&enVol(e))))
||!!(e.occupants&&e.occupants.length));
for(const e of ents)if(armeHostile(e)&&e.est==='unite'&&bats.some(b=>dist(b,e)<M.menace))return;
cibles.sort((a,c)=>dist(a,qg)-dist(c,qg));
let cible=null;
for(const b of cibles){
const d=dist(b,qg);
if(d>Math.max(R.pres,R.loin))break;
if(ents.some(e=>armeHostile(e)&&dist(e,b)<M.armee))continue;
cible=b;break;
if(d>Math.max(R.pres,R.loin))break;
}
if(!cible)return;
const o=libres.slice().sort((a,c)=>dist(a,cible)-dist(c,cible))[0];
executerOrdre(id,{type:'capturer',ids:[o.id],cibleId:cible.id});
K.ouvrier=o.id;K.bat=cible.id;
}
LOT_IA.immeubles={chemin:800,parImmeuble:3,tenus:2,calme:90,rayonCalme:600,retour:120,menace:600};
function immeublesIA(id,bats){
if(!lotIA(id)||!immeublesCarte(CARTE).length)return;
const R=LOT_IA.immeubles,E=etatIA(id),K=E.immeubles||(E.immeubles={calme:{},interdit:{}});
const menacee=ents.some(e=>e.est==='unite'&&!e.mort&&e.def.arme&&!e.def.ouvrier&&!(e.def.avion&&enVol(e))&&hostile(id,e.camp)
&&bats.some(b=>dist(b,e)<R.menace));
const enRoute=ents.filter(u=>!u.mort&&u.camp===id&&u.est==='unite'&&u.ordre&&u.ordre.type==='occuper');
if(menacee)for(const u of enRoute){u.ordre=null;u.chemin=null;}
const tenus=new Set();
for(const b of ents){
if(!estImmeuble(b)||b.ruine||b.camp!==id)continue;
const ennemi=(b.toucheT!=null&&temps-b.toucheT<1.5)
||ents.some(e=>!e.mort&&e.est==='unite'&&hostile(id,e.camp)&&!(e.def.avion&&enVol(e))&&dist(e,b)<R.rayonCalme);
if(ennemi||K.calme[b.id]==null)K.calme[b.id]=temps;
if(menacee||temps-K.calme[b.id]>=R.calme){
const sortants=b.occupants.slice();
if(executerOrdre(id,{type:'sortir',cibleId:b.id}).ok)for(const u of sortants)u.immeubleT=temps+R.retour;
K.interdit[b.id]=temps+R.retour;delete K.calme[b.id];
continue;
}
tenus.add(b.id);
}
if(menacee)return;
const compte={};
for(const u of enRoute){const b=u.ordre.bat;if(b){compte[b.id]=(compte[b.id]||0)+1;tenus.add(b.id);}}
const immeubles=ents.filter(b=>estImmeuble(b)&&!b.ruine&&!(K.interdit[b.id]>temps)&&!refusOccuper(id,b));
if(!immeubles.length)return;
for(const u of ents){
if(u.mort||u.camp!==id||!admisImmeuble(u)||!(u.enVague||u.ultra==='assaut')||u.immeubleT>temps)continue;
const o=u.ordre;
if(!o||(o.type!=='attaqueDeplacement'&&o.type!=='aller'))continue;
let best=null,bd=R.chemin;
for(const b of immeubles){
if(b.occupants.length+(compte[b.id]||0)>=Math.min(R.parImmeuble,IMMEUBLE.places))continue;
if(!tenus.has(b.id)&&tenus.size>=R.tenus)continue;
const d=distBordCarre(u,b);
if(d<bd){bd=d;best=b;}
}
if(!best)continue;
if(executerOrdre(id,{type:'occuper',ids:[u.id],cibleId:best.id}).ok){compte[best.id]=(compte[best.id]||0)+1;tenus.add(best.id);}
}
}
const IA_AVIONS=['rafale','f35','rafale'];
const IA_INTERCEPTION=1100;
const DELAI_SORTIE={facile:30,normal:14,difficile:6,ultra:6};
const ATTENTE_FRAPPE=3.5;
const risqueAccepte=n=>4+2*Math.max(0,n-1);
function defensesAA(camp){
return ents.filter(e=>!e.mort&&!e.enCours&&e.def.arme&&e.def.air&&!e.def.avion&&!e.def.pasAvion&&hostile(e.camp,camp)
&&connueDeEquipe(cleVue(camp),e));
}
function couvertureAA(camp,x,y,liste){
let n=0;
for(const e of liste||defensesAA(camp)){
if(Math.hypot(e.x-x,e.y-y)<e.def.portee+60)n+=e.def.arme==='aa'?3:1;
}
return n;
}
function risqueFrappe(camp,depuis,cible,liste){
const dx=cible.x-depuis.x,dy=cible.y-depuis.y,d=Math.hypot(dx,dy)||1;
const aa=liste||defensesAA(camp);
let pire=0;
for(let k=0;k<=5;k++){
const t=Math.min(d,k*140);
pire=Math.max(pire,couvertureAA(camp,cible.x-dx/d*t,cible.y-dy/d*t,aa));
}
return pire;
}
function cibleFrappe(camp,depuis,risqueMax,aa){
aa=aa||defensesAA(camp);
let best=null,bs=-Infinity,versZ=null;
for(const e of ents){
if(e.camp==='Z'&&!(versZ===null?(versZ=baseAttaquable(camp)):versZ))continue;
if(e.mort||e.est!=='batiment'||!hostile(camp,e.camp)||galerieFermee(e)||estAnnexe(e))continue;
const risque=risqueFrappe(camp,depuis,e,aa);
if(risqueMax!=null&&risque>risqueMax)continue;
const valeur=e.def.aeroport?5:(e.def.arme||e.type==='usine')?4:e.type==='qg'?2:3;
const s=valeur*100-risque*40-dist(depuis,e)*0.04+(e.pv<e.pvMax*0.5?60:0);
if(s>bs){bs=s;best=e;}
}
return best;
}
function cibleFrappeUnite(camp,depuis,risqueMax,aa){
aa=aa||defensesAA(camp);
let best=null,bs=-Infinity;
for(const e of ents){
if(e.mort||e.est!=='unite'||e.def.aerien||!hostile(camp,e.camp)||!peutCibler(depuis,e))continue;
const risque=risqueFrappe(camp,depuis,e,aa);
if(risque>risqueMax)continue;
const valeur=e.def.blindage==='lourd'?4:e.def.blindage==='leger'?3:e.def.ouvrier?1:2;
const s=valeur*100-risque*40-dist(depuis,e)*0.04;
if(s>bs){bs=s;best=e;}
}
return best;
}
function plusProcheDe(u,liste){
let best=null,bd=Infinity;
for(const e of liste){const d=dist(u,e);if(d<bd&&peutCibler(u,e)){bd=d;best=e;}}
return best;
}
function majIAAviation(camp,bats,avions,menacesSol){
if(!avions.length)return;
const ia=etatIA(camp);
const intrus=ents.filter(e=>!e.mort&&e.est==='unite'&&hostile(camp,e.camp)&&enVol(e)&&!e.def.bombardier&&
bats.some(b=>dist(b,e)<IA_INTERCEPTION));
const prets=[];
for(const u of avions){
const D=u.def,o=u.ordre;
if(u.phase!=='sol'&&u.phase!=='vol')continue;
if(armesCoupees(u))continue;
if(u.munitions<=0||(u.phase==='sol'&&u.munitions<D.munitions))continue;
if(u.phase==='vol'&&u.pv<u.pvMax*0.35){if(!o||o.type!=='rentrer'){u.ordre={type:'rentrer'};u.cible=null;u.attente=null;}continue;}
if(u.phase==='sol'&&u.pv<u.pvMax*0.66)continue;
const enMission=o&&o.type==='attaquer'&&!o.cible.mort;
if(D.armeAir&&intrus.length&&!(enMission&&enVol(o.cible))){
const c=plusProcheDe(u,intrus);
if(c){u.ordre={type:'attaquer',cible:c};continue;}
}
if(enMission||!D.armeSol||D.chasse)continue;
if(menacesSol.length){
const c=plusProcheDe(u,menacesSol);
if(c){u.ordre={type:'attaquer',cible:c};continue;}
}
if(u.phase==='sol'&&!o&&temps-u.pretT>=DELAI_SORTIE[niveauIA(camp)])prets.push(u);
}
if(prets.length&&(MISSION||temps>=ia.premiereVague)&&temps>=(ia.frappeT||0)){
const risqueMax=risqueAccepte(prets.length),aa=defensesAA(camp);
const c=cibleFrappe(camp,prets[0],risqueMax,aa)||cibleFrappeUnite(camp,prets[0],risqueMax,aa);
if(c)for(const u of prets)u.ordre={type:'attaquer',cible:c};
else ia.frappeT=temps+ATTENTE_FRAPPE;
}
}
const SEUIL_GROUPE_IA={super:6,petit:3};
function pouvoirsIA(C,menaces,armee){
const id=C.id;
if(!pouvoirsActifs[id])return;
const Ps=POUVOIRS[C.faction]||[],sup=Ps.find(p=>p.super);
for(const P of Ps){
if(C.points<P.cout||(C.recharges[P.cle]||0)>0)continue;
if(!P.super&&sup&&(C.recharges[sup.cle]||0)<=0)continue;
if(!P.cible){if(menaces.length||armee.length<4)activerPouvoir(id,P.cle);continue;}
const delai=galeriesActives()?delaiPouvoir(P):undefined;
let g=null;
for(const camp of[...campsEnJeu(),'X',...(guerreHostile()?['Z']:[])])if(hostile(id,camp)&&camp!=='N'){const h=meilleurGroupe(camp,delai);if(h&&camp==='Z'&&!groupeHostilePermis(id,h))continue;if(h&&(!g||h.score>g.score))g=h;}
if(g&&g.score>=(P.super?SEUIL_GROUPE_IA.super:SEUIL_GROUPE_IA.petit))activerPouvoir(id,P.cle,g.x,g.y);
}
}
const PERIODE_REFLEXION_IA=0.8;
function majIA(dt){
if(MISSION){
if(!ia.active)return;
ia.t-=dt;if(ia.t>0)return;ia.t=0.8;
majIAMission();return;
}
let reflechi=false;
for(const id of campsIA()){
const E=etatIA(id);
if(!E.active||camps[id].elimine)continue;
if(E.t>0)E.t-=dt;
if(E.t>0||reflechi)continue;
E.t=PERIODE_REFLEXION_IA;reflechi=true;
majIACamp(id,E);
}
}
function choisirCampCible(id,centre){
const ennemis=campsEnJeu().filter(c=>enVie(c)&&hostile(id,c));
if(ennemis.length<=1)return ennemis[0]||null;
let best=null,bs=Infinity;
for(const c of ennemis){
let d=Infinity,force=0,pression=0;
for(const e of ents){
if(e.mort)continue;
if(e.camp===c){
if(e.est==='batiment'){if(!galerieFermee(e)&&!estAnnexe(e))d=Math.min(d,dist(e,centre));}
else if(e.def.arme&&!e.def.ouvrier)force+=e.def.cout||0;
}else if(e.est==='unite'&&e.enVague&&e.camp!==id&&allies(id,e.camp)&&e.ordre&&e.ordre.type==='attaqueDeplacement'){
if(ents.some(b=>b.camp===c&&b.est==='batiment'&&!galerieFermee(b)&&!estAnnexe(b)&&Math.hypot(b.x-e.ordre.x,b.y-e.ordre.y)<500))pression++;
}
}
const subi=camps[id].subi&&camps[id].subi[c];
const riposte=subi&&temps-subi.t<90?(350+Math.min(subi.deg,2000)*0.2)*(1-(temps-subi.t)/90):0;
const deja=campsEnJeu().filter(o=>o!==id&&o!==c&&o!==campJoueur&&camps[o].ia&&etatsIA[o]&&etatsIA[o].campCible===c&&!allies(id,o)).length;
const s=d+force*0.08-Math.min(pression,6)*120-riposte+deja*150+Math.random()*600;
if(s<bs){bs=s;best=c;}
}
return best;
}
function auContactIA(id,u){
for(const e of ents)if(e.est==='batiment'&&!e.mort&&e.camp!=='N'&&!estAnnexe(e)&&hostile(id,e.camp)&&dist(e,u)<LOT_IA.contactVague)return true;
return false;
}
function menaceMajeureIA(id,menaces,armee,bats){
let m=0;for(const e of menaces)m+=valeurCombat(e);
if(m<LOT_IA.menaceMin)return false;
let maison=0;for(const u of armee)if(!u.enVague&&bats.some(b=>dist(b,u)<700))maison+=valeurCombat(u);
return m>maison;
}
const IA_MODELES={
facile:{gen:0,centres:0,gardeFous:3,seuilGF:50,gfAvantG3:false,attaques:[],ecart:Infinity,plafond:0,plafondAssaut:0,redemarrer:10,productionSeule:true,couper:15,debut:Infinity,epargne:2,armee:null},
normal:{gen:2,centres:1,gardeFous:1,seuilGF:50,gfAvantG3:false,attaques:['blackout'],ecart:180,plafond:70,plafondAssaut:70,redemarrer:10,productionSeule:true,couper:15,debut:300,epargne:8,armee:null},
difficile:{gen:3,centres:2,gardeFous:3,seuilGF:40,gfAvantG3:true,attaques:CLES_ATTAQUES,ecart:60,plafond:80,plafondAssaut:70,redemarrer:4,productionSeule:false,couper:0,debut:300,epargne:16,armee:'retard'},
ultra:{gen:3,centres:2,gardeFous:3,seuilGF:30,gfAvantG3:true,attaques:CLES_ATTAQUES,ecart:0,plafond:80,plafondAssaut:70,redemarrer:0,productionSeule:false,couper:0,debut:300,epargne:12,armee:'menace'},
};
const IA_MODELES_COMMUNS={contact:700,assaut:3,portee:600,zoneMin:3,eauRayon:600,epargneMax:1000};
function reglagesModelesIA(id){return IA_MODELES[niveauIA(id)]||IA_MODELES.normal;}
function modelesCoupesIA(id){const E=etatsIA[id];return!!(E&&E.sansModeles);}
function etatModelesIA(id){const E=etatIA(id);return E.modeles||(E.modeles={ep:0,epT:null,attT:-1e9,arrets:{},volT:null,garde:0,retard:false});}
function ordreModeleIA(id,o){const r=executerOrdre(id,o);return!!(r&&r.ok);}
function connaissanceIA(id){
if(!ordinateurAveugle(id))return()=>true;
const V=vueDe(id),M=memoireDe(id)||{};
return e=>entiteVue(V,e)||(e.est==='batiment'&&(e.type==='qg'||!!souvenirDans(M,e.id)));
}
function etapeModelesIA(id,R){
if(infecteParLien(id)&&connexions.infections[id].antivirus===null)return{quoi:'antivirus',cout:CONNEXION.antivirus.cout,donnees:0};
const lab=laboratoireDe(id),n=niveauGardeFous(id),libre=!!lab&&!lab.recherche&&!lab.gardeFou,gAcq=generationAcquise(id);
const gfDu=!!lab&&n<R.gardeFous&&(deriveDe(id)>=R.seuilGF||(R.gfAvantG3&&n<1&&gAcq>=2&&R.gen>=3));
if(gfDu&&libre&&camps[id].donnees>=GARDE_FOUS[n+1].donnees)return{quoi:'gardeFou',niveau:n+1,cout:GARDE_FOUS[n+1].cout,donnees:GARDE_FOUS[n+1].donnees};
if(R.gen<1||temps<R.debut)return null;
let centrales=0,labos=0,centres=0,prod=0;
for(const b of ents){
if(b.est!=='batiment'||b.mort||b.camp!==id||!b.def.calcul)continue;
const g=b.def.calcul.genre;
if(g==='centrale'){centrales++;prod+=productionCentrale(b);}
else if(g==='laboratoire')labos++;
else centres++;
}
const bat=type=>{const q=BATIMENTS[type].requiert;
if(q&&!ents.some(e=>e.est==='batiment'&&!e.mort&&!e.enCours&&e.camp===id&&e.type===q))return null;
return{quoi:'batiment',type,cout:BATIMENTS[type].cout,donnees:0};};
if(!centrales)return bat('centrale');
if(!labos)return bat('laboratoire');
if(!lab)return null;
const g=Math.max(gAcq,lab.recherche?lab.recherche.gen:0);
const besoin=(gen,k)=>BATIMENTS.laboratoire.calcul.besoin+MODELES[gen].elec+BATIMENTS.centreDonnees.calcul.besoin*k;
if(besoin(g,centres)>prod)return bat('centrale');
if(iaHostile!==null&&foyersDuCamp(id).length)return null;
const sansCentreNeuf=hostileEnPhase();
for(const[gen,k0]of[[1,0],[1,1],[2,1],[2,2],[3,2]]){
const k=sansCentreNeuf?Math.min(k0,centres):k0;
if(gen>R.gen||k>R.centres||(gen<=g&&k<=centres))continue;
if(besoin(Math.max(gen,g),Math.max(k,centres))>prod)return bat('centrale');
if(k>centres)return bat('centreDonnees');
if(!libre||gfDu)return null;
return{quoi:'recherche',gen,cout:MODELES[gen].cout,donnees:MODELES[gen].donnees};
}
return null;
}
function epargneModelesIA(C,bats,armee,deja){
const id=C.id;
if(!CAMPS_JOUEURS.includes(id)||C.elimine||typeof C.donnees!=='number')return 0;
const R=reglagesModelesIA(id),M=etatModelesIA(id);
const dt=M.epT==null?0:Math.min(2,Math.max(0,temps-M.epT));
M.epT=temps;M.garde=Math.max(0,deja||0);
const Rr=releveRetardIA(id,armeeModelesIA(id,armee),bats);
if(R.armee==='retard'&&!Rr.menace)Rr.fort=armeeViseeIA(id);
const retard=enRetardIA(Rr,LOT_IA.ratioEpargne);
M.retard=R.armee==='retard'?retard:R.armee==='menace'?Rr.menace:false;
const P=etapeModelesIA(id,R);
if(!P||!(P.cout>0)){M.ep=0;return 0;}
if(P.quoi==='antivirus')return(M.ep=Math.min(P.cout,(M.ep||0)+Math.max(R.epargne,CONNEXION.epargne)*dt,Math.max(0,C.reserves-M.garde)));
if((retard&&P.quoi!=='gardeFou')||C.donnees<P.donnees||(P.quoi==='batiment'&&!chantierModeleIA(id,P.type)))return 0;
M.ep=Math.min(P.cout,(M.ep||0)+R.epargne*dt,Math.max(0,C.reserves-M.garde));
return M.ep;
}
function armeeModelesIA(id,armee){
const L=armee.slice();
for(const u of ents)if(u.est==='unite'&&!u.mort&&u.camp===id&&u.def.avion&&u.def.arme)L.push(u);
return L;
}
function armeeViseeIA(id){
const c=etatsIA[id]&&etatsIA[id].campCible;
if(!c||!enVie(c)||!hostile(id,c))return plusForteArmeeHostile(id);
let v=0;for(const e of ents)if(e.est==='unite'&&!e.mort&&e.camp===c)v+=valeurCombat(e);
return v;
}
function modelesBloquesIA(C){
if(!CAMPS_JOUEURS.includes(C.id)||C.elimine||typeof C.donnees!=='number')return;
const M=etatModelesIA(C.id);
M.epT=temps;M.garde=Math.max(0,C.reserves);
}
function reservesModelesIA(id,M){return camps[id].reserves-(M.garde||0);}
function modelesIA(id){
if(!calculActif())return;
const C=camps[id];
if(!C||!C.ia||C.elimine||typeof C.donnees!=='number'||modelesCoupesIA(id))return;
const R=reglagesModelesIA(id),M=etatModelesIA(id),lab=laboratoireDe(id);
defensesModelesIA(id,R,M,lab);
if(iaHostile!==null)purgerModeleIA(id);
if(connexions!==null)connexionIA(id,M);
const P=etapeModelesIA(id,R);
if(P&&P.quoi!=='antivirus'&&reservesModelesIA(id,M)>=P.cout&&C.donnees>=P.donnees&&!(M.retard&&P.quoi!=='gardeFou')){
const ok=P.quoi==='gardeFou'?!empechementGardeFou(lab)&&ordreModeleIA(id,{type:'gardeFou',id:lab.id})
:P.quoi==='recherche'?!empechementRecherche(lab)&&ordreModeleIA(id,{type:'rechercherModele',id:lab.id})
:construireModeleIA(id,P.type);
if(ok)M.ep=0;
}
if(lab)attaquesModelesIA(id,R,M,lab);
}
function construireModeleIA(id,type){
const K=chantierModeleIA(id,type);
if(!K)return false;
const{o,bats,qg}=K;
const centre=qg||bats[0];
const vu=p=>!!p&&emplacementVu(id,type,p.c,p.r);
let pos=type==='centrale'?placeCentraleEauIA(centre):null;
if(!vu(pos))pos=trouverEmplacement(type,centre);
return vu(pos)&&ordreModeleIA(id,{type:'construire',bat:type,c:pos.c,r:pos.r,ouvrierIds:[o.id]});
}
function chantierModeleIA(id,type){
const bats=[],ouvriers=[];
let qg=null;
for(const e of ents){
if(e.mort||e.camp!==id)continue;
if(e.est==='batiment'){if(e.enCours)return null;if(!estAnnexe(e)){bats.push(e);if(e.type==='qg')qg=e;}}
else if(e.est==='unite'&&e.def.ouvrier)ouvriers.push(e);
}
if(!bats.length||(estUltra(id)&&!batimentPermisUltra(id,type,bats)))return null;
const o=ouvriers.find(u=>!u.ordre||u.ordre.type==='reparer')||ouvriers.find(u=>!(u.ordre&&(u.ordre.type==='capturer'||u.ordre.type==='construire')));
return o?{o,bats,qg}:null;
}
function placeCentraleEauIA(centre){
const RA=IA_MODELES_COMMUNS.eauRayon,t=BATIMENTS.centrale.taille;
const c0=Math.floor(centre.x/TUILE),r0=Math.floor(centre.y/TUILE),m=Math.ceil(RA/TUILE),eau=[];
for(let r=Math.max(0,r0-m);r<=Math.min(LIGNES-1,r0+m);r++)
for(let c=Math.max(0,c0-m);c<=Math.min(COLS-1,c0+m);c++){
if(grille[r*COLS+c]!==1)continue;
const d=Math.hypot((c+0.5)*TUILE-centre.x,(r+0.5)*TUILE-centre.y);
if(d<=RA)eau.push({c,r,d});
}
eau.sort((a,b)=>a.d-b.d);
for(let i=0;i<eau.length&&i<40;i+=8){
const w=eau[i],x=(w.c+0.5)*TUILE,y=(w.r+0.5)*TUILE,dx=centre.x-x,dy=centre.y-y,d=Math.hypot(dx,dy)||1;
const p=trouverEmplacement('centrale',{x:x+dx/d*3*TUILE,y:y+dy/d*3*TUILE});
if(p&&presEau(p.c,p.r,t))return p;
}
return null;
}
function rangRedemarrageIA(b){
if(b.def.calcul&&b.def.calcul.genre==='laboratoire')return 0;
if(b.retournee)return 1;
const i=['usine','caserne','aeroport'].indexOf(b.type);
if(i>=0)return 2+i;
return b.def.calcul&&b.def.calcul.genre==='centrale'?5:6;
}
function defensesModelesIA(id,R,M,lab){
const C=camps[id],vus={};
let choix=null,rang=Infinity;
for(const b of ents){
if(b.est!=='batiment'||b.mort||b.camp!==id||!(b.retournee||(b.arret&&!b.arret.incident)))continue;
if(arretDeFoyer(b))continue;
if(arretDePic(b))continue;
const t0=Object.prototype.hasOwnProperty.call(M.arrets,b.id)?M.arrets[b.id]:temps;
vus[b.id]=t0;
if(!lab||temps-t0<R.redemarrer)continue;
const k=rangRedemarrageIA(b);
if(R.productionSeule&&k>4)continue;
if(k<rang){rang=k;choix=b;}
}
M.arrets=vus;
if(choix&&!empechementDefenseModele(lab,'redemarrer',choix))ordreModeleIA(id,{type:'defenseModele',id:lab.id,cle:'redemarrer',cibleId:choix.id});
if(!C.vol){M.volT=null;return;}
if(M.volT===null)M.volT=temps;
if(lab&&temps-M.volT>=R.couper&&!empechementDefenseModele(lab,'couper'))ordreModeleIA(id,{type:'defenseModele',id:lab.id,cle:'couper'});
}
function campsAttaquantsIA(id){
const C=camps[id],L=[];
const aj=c=>{if(c&&c!==id&&CAMPS_JOUEURS.includes(c)&&hostile(id,c)&&!L.includes(c))L.push(c);};
if(C.vol)aj(C.vol.par);
if(C.brouille)aj(C.brouille.par);
for(const b of ents)if(b.est==='batiment'&&!b.mort&&b.camp===id){if(b.arret&&!b.arret.incident)aj(b.arret.par);if(b.retournee)aj(b.retournee.par);}
return L;
}
function plusProcheIA(liste,engages){
let best=null,bd=IA_MODELES_COMMUNS.portee;
for(const b of liste)for(const u of engages){const d=dist(b,u);if(d<bd){bd=d;best=b;}}
return best;
}
function cibleZoneIA(id,cibles,engages,connu){
const A=ATTAQUES.zone,P=IA_MODELES_COMMUNS.portee;
let best=null,bn=IA_MODELES_COMMUNS.zoneMin-1;
for(const b of cibles){
if(!engages.some(u=>dist(b,u)<P))continue;
let n=0;
for(const e of ents)if(e===b||(e.est==='batiment'&&!e.mort&&connu(e)&&Math.hypot(e.x-b.x,e.y-b.y)<=A.rayon&&!empechementCibleAttaque(id,e,true)))n++;
if(n>bn){bn=n;best=b;}
}
return best;
}
function cibleVolIA(id,cibles,connu){
const n={};
for(const u of ents)if(u.est==='unite'&&!u.mort&&u.def.collecteur&&CAMPS_JOUEURS.includes(u.camp)&&hostile(id,u.camp)&&connu(u))n[u.camp]=(n[u.camp]||0)+1;
let camp=null,bn=1;
for(const c of CAMPS_JOUEURS)if((n[c]||0)>bn&&!camps[c].vol){bn=n[c];camp=c;}
if(!camp)return null;
const L=cibles.filter(b=>b.camp===camp);
return L.find(b=>!b.def.arme)||L[0]||null;
}
function cibleProductionIA(id,cibles){
const E=etatsIA[id]||{},vise=E.campCible||(E.ultra&&E.ultra.campCible)||null;
const qg=ents.find(e=>e.est==='batiment'&&!e.mort&&e.camp===id&&e.type==='qg');
let best=null,bs=Infinity;
for(const b of cibles){
if(!['usine','caserne','aeroport'].includes(b.type)||!b.file||!b.file.length)continue;
const s=(b.camp===vise?0:1e6)+(qg?dist(b,qg):0);
if(s<bs){bs=s;best=b;}
}
return best;
}
function attaquesModelesIA(id,R,M,lab){
if(!R.attaques.length||temps-M.attT<R.ecart||incidentEnCours(id)||aLArret(lab)||generationEnService(id)<1)return;
const connu=connaissanceIA(id),cibles=[],base=[],engages=[];
for(const e of ents){
if(e.est!=='batiment'||e.mort||!CAMPS_JOUEURS.includes(e.camp)||!hostile(id,e.camp))continue;
if(!empechementCibleAttaque(id,e))cibles.push(e);
if(!estAnnexe(e)&&connu(e))base.push(e);
}
if(!cibles.length)return;
const C=IA_MODELES_COMMUNS.contact;
for(const u of ents)if(u.est==='unite'&&!u.mort&&u.camp===id&&u.def.arme&&!u.def.ouvrier&&!(u.def.avion&&enVol(u))&&base.some(b=>dist(b,u)<C))engages.push(u);
const assaut=engages.length>=IA_MODELES_COMMUNS.assaut,plafond=assaut?R.plafondAssaut:R.plafond,n=niveauGardeFous(id);
const essayer=(cle,cible)=>{
if(!cible||!R.attaques.includes(cle)||reservesModelesIA(id,M)<ATTAQUES[cle].cout||deriveDe(id)+hausseDerive(ATTAQUES[cle].derive,n)>plafond||empechementAttaque(lab,cle,cible))return false;
if(!ordreModeleIA(id,{type:'attaqueModele',id:lab.id,cle,cibleId:cible.id}))return false;
M.attT=temps;
return true;
};
for(const c of campsAttaquantsIA(id))if(essayer('blackout',cibles.find(b=>b.camp===c&&b.def.calcul&&b.def.calcul.genre==='laboratoire')))return;
if(assaut){
if(essayer('zone',cibleZoneIA(id,cibles,engages,connu)))return;
if(essayer('controle',plusProcheIA(cibles.filter(b=>ATTAQUES.controle.types.includes(b.type)),engages)))return;
const contact=new Set(cibles.filter(b=>engages.some(u=>dist(b,u)<IA_MODELES_COMMUNS.portee)).map(b=>b.camp));
if(essayer('brouillage',cibles.find(b=>contact.has(b.camp)&&(estRadar(b)||estLanceur(b)))))return;
essayer('blackout',plusProcheIA(cibles.filter(b=>b.def.arme),engages));
}else{
if(essayer('vol',cibleVolIA(id,cibles,connu)))return;
essayer('blackout',cibleProductionIA(id,cibles));
}
}
function arreterAttaquesModeleTreve(){
const touches=new Set();
for(const b of ents){
if(b.est!=='batiment'||b.mort)continue;
const E=b.arret||b.retournee;
if(!E||(b.arret&&b.arret.incident)||!CAMPS_JOUEURS.includes(E.par)||hostile(E.par,b.camp))continue;
finEffetBatiment(b);touches.add(b.camp);
}
for(const id of campsEnJeu()){
const C=camps[id];
if(C.vol&&!hostile(C.vol.par,id))finVol(id,'Vol de ressources arrêté par la trêve');
if(C.brouille&&!hostile(C.brouille.par,id)){delete C.brouille;rabattreProtections(id);touches.add(id);}
}
for(const id of touches)notifier(id,'Trêve : nos bâtiments touchés par un modèle allié repartent.','succes');
}
let entsVraisIA=null;
function majIACamp(id,ia){
const aveugle=ordinateurAveugle(id);
if(!aveugle&&!baseEnPartieInconnue(cleVue(id))){majIACampVoyant(id,ia);modelesIA(id);return;}
const vrais=ents,V=vueDe(id),M=memoireDe(id)||{};
const connus=vrais.filter(e=>connueDeEquipe(V.cle,e)&&(!aveugle||entiteVue(V,e)||(e.est==='batiment'&&(e.type==='qg'||!!souvenirDans(M,e.id)))));
const n0=connus.length;
ents=connus;entsVraisIA=vrais;
try{majIACampVoyant(id,ia);}
finally{
entsVraisIA=null;
if(ents!==connus)console.warn('[Brouillard] le tableau des entités a été remplacé pendant la réflexion de '+id);
ents=vrais;
for(let i=n0;i<connus.length;i++)vrais.push(connus[i]);
}
modelesIA(id);
}
function majIACampVoyant(id,ia){
const C=camps[id],F=FACTIONS[C.faction];
const bats=ents.filter(e=>e.camp===id&&e.est==='batiment'&&!e.mort&&!e.def.extracteur&&!e.def.immeuble);
const uns=ents.filter(e=>e.camp===id&&e.est==='unite'&&!e.mort);
const ouvriers=uns.filter(u=>u.def.ouvrier);
let armee=uns.filter(u=>!u.def.ouvrier&&!u.def.avion&&!u.def.collecteur);
const avions=uns.filter(u=>u.def.avion&&!u.def.bombardier);
const qg=bats.find(b=>b.type==='qg');
if(!bats.length)return;
esquiverRayon(uns);
const U=estUltra(id);
if(U)analyserUltra(id,etatUltra(id),bats,uns);
economieIA(C,F,bats,ouvriers,armee,qg);
if(galeriesActives())bombardierIA(id,uns);
captureIA(id,bats,ouvriers,qg);
immeublesIA(id,bats);
if(immeublesCarte(CARTE).length)armee=armee.filter(u=>!(u.ordre&&u.ordre.type==='occuper'));
const gardeAir=gardeAirIA(id,bats,armee);
if(gardeAir.size)armee=armee.filter(u=>!gardeAir.has(u));
const centre=qg||bats[0];
let rassemblement;
if(campsEnJeu().length<=2)rassemblement={x:centre.x+(centre.x>LARG/2?-280:280),y:centre.y};
else{
const dx=LARG/2-centre.x,dy=HAUT/2-centre.y,d=Math.hypot(dx,dy)||1;
rassemblement=pointLibre(centre.x+dx/d*280,centre.y+dy/d*280);
}
if(U){majUltra(id,ia,{C,F,bats,uns,armee,avions,qg,centre,rassemblement,gardeAir});return;}
const menaces=ents.filter(e=>hostile(id,e.camp)&&!e.mort&&e.est==='unite'&&!(e.def.avion&&enVol(e))&&bats.some(b=>dist(b,e)<550));
majIAAviation(id,bats,avions,menaces);
const vm=alliance?vaisseauMere():null;
const contreVaisseau=new Set();
if(vm){
for(const u of armee){
if(!peutCibler(u,vm)||efficacite(u.def.arme,vm)<=0)continue;
contreVaisseau.add(u);
const o=u.ordre;
if(o&&o.type==='aller')continue;
if(!(o&&o.type==='attaquer'&&o.cible===vm)){u.ordre={type:'attaquer',cible:vm};u.chemin=null;}
}
for(const u of avions){
const D=u.def;
if(D.armeAir&&u.phase==='sol'&&!u.ordre&&u.munitions>=D.munitions&&u.pv>=u.pvMax*0.66&&peutCibler(u,vm)&&!armesCoupees(u))
u.ordre={type:'attaquer',cible:vm};
}
}
const armeeAll=armee;
armee=armee.filter(u=>!contreVaisseau.has(u));
let aide=null;
if(!menaces.length){
const batsAllies=ents.filter(e=>e.est==='batiment'&&!e.mort&&allies(id,e.camp)&&!estAnnexe(e));
if(batsAllies.length){
const menace=e=>!e.mort&&e.est==='unite'&&hostile(id,e.camp)&&!(e.def.avion&&enVol(e))&&batsAllies.some(b=>dist(b,e)<550);
aide=ents.find(e=>e.def.forme!=='vaisseauMere'&&menace(e))||ents.find(e=>e.def.forme==='vaisseauMere'&&menace(e))||null;
}
}
const lot=lotDifficileIA(id)&&!alliance;
const retenueVague=lot&&menaces.length?!menaceMajeureIA(id,menaces,armee,bats):false;
if(menaces.length){
const m=menaces.find(e=>e.def.forme!=='vaisseauMere')||menaces[0];
for(const u of armee)if((!u.enVague||dist(u,m)<900)&&!u.cible){
if(retenueVague&&u.enVague&&auContactIA(id,u))continue;
u.ordre={type:'attaqueDeplacement',x:m.x,y:m.y};
}
}else if(aide){
for(const u of armee)if(!u.cible&&(!u.ordre||u.ordre.type!=='attaqueDeplacement'||Math.hypot(u.ordre.x-aide.x,u.ordre.y-aide.y)>300)){
if(lot&&u.enVague&&auContactIA(id,u))continue;
u.ordre={type:'attaqueDeplacement',x:aide.x+(Math.random()-.5)*120,y:aide.y+(Math.random()-.5)*120};
}
}else{
const dispo=armee.filter(u=>!u.enVague);
if(temps>ia.premiereVague&&dispo.length>=ia.vague){
const vaguesZ=ia.vaguesZ;
ia.campCible=choisirCampCible(id,centre);
if(vagueContreHostile(id,ia,dispo))ia.campCible='Z';
if(!ia.campCible&&treveEnVigueur(id))ia.vaguesZ=vaguesZ;
else{
for(const u of dispo)u.enVague=true;
ia.vague=Math.min(22,ia.vague+2);
}
}
for(const u of dispo)if(!u.ordre&&!u.cible&&dist(u,rassemblement)>220)
u.ordre={type:'aller',x:rassemblement.x+(Math.random()-.5)*160,y:rassemblement.y+(Math.random()-.5)*200};
}
if(!cibleValable(id,ia.campCible))ia.campCible=choisirCampCible(id,centre);
const cibleJ=alliance?(ents.find(e=>e.camp==='X'&&!e.mort&&e.def.forme==='vaisseauMere')||cibleVague(centre,id))
:ia.campCible?cibleDuCamp(centre,id,ia.campCible):null;
const ciblesCamp={};
const cibleDe=u=>{
if(!lot)return cibleJ;
const c=cibleValable(id,u.campVague)?u.campVague:ia.campCible;
u.campVague=c;
if(!c)return null;
return c in ciblesCamp?ciblesCamp[c]:(ciblesCamp[c]=cibleDuCamp(centre,id,c));
};
for(const u of armee)if(u.enVague&&!u.ordre&&!u.cible){
const b=cibleDe(u);
if(b)u.ordre={type:'attaqueDeplacement',x:b.x+(Math.random()-.5)*80,y:b.y+(Math.random()-.5)*80};
}
if(galeriesActives())riposteGalerieIA(id,C,bats);
pouvoirsIA(C,menaces,armeeAll);
if(galeriesActives())tirGalerieIA(id,bats);
if(galeriesActives())esquiveGalerieIA(id,uns);
}
const LAISSE_DEFENSE=700,DEFENSE_RAYON=700,RETOUR_POSTE_MAX=25,RETOUR_FINAL_MAX=20;
const MENACE_RAYON=550,MENACE_RAYON_DESARME=250,MENACE_GROUPE=220;
const DEFENSE_PROPORTION=1.5,AFFECTATION_BONUS=150,REAFFECTATION_ECART=300;
const LAISSE_REPRISE=150;
const estArmee=e=>!!e.def.arme&&!e.def.ouvrier;
const valeurUnite=e=>Math.max(30,e.def.cout||0);
function menacesDe(campDefenseur,bats){
if(!bats.length)return[];
return ents.filter(e=>e.est==='unite'&&!e.mort&&e.camp===campJoueur&&hostile(campDefenseur,e.camp)&&
!(e.def.avion&&enVol(e))&&
bats.some(b=>dist(b,e)<(estArmee(e)?MENACE_RAYON:MENACE_RAYON_DESARME)));
}
function grouperMenaces(menaces,bats){
const groupes=[],vu=new Set();
for(const m of menaces){
if(vu.has(m))continue;
const membres=[m];vu.add(m);
for(let k=0;k<membres.length;k++)for(const n of menaces)
if(!vu.has(n)&&dist(membres[k],n)<MENACE_GROUPE){vu.add(n);membres.push(n);}
let force=0;
for(const e of membres)force+=estArmee(e)?valeurUnite(e):valeurUnite(e)*0.5;
let bat=null,tete=null,bd=Infinity;
for(const b of bats)for(const e of membres){const d=dist(b,e);if(d<bd){bd=d;bat=b;tete=e;}}
groupes.push({membres:new Set(membres),force,bat,tete,d:bd});
}
return groupes.sort((a,c)=>c.force-a.force||a.d-c.d);
}
function repartirDefense(groupes,candidats){
const affect=new Map(),pris=new Set(),engages=new Map();
const eligible=(u,g)=>u.posteDefense
?dist(g.tete,u.posteDefense)<=LAISSE_DEFENSE+u.def.portee
:dist(u,g.bat)<DEFENSE_RAYON&&dist(u,g.tete)<=LAISSE_DEFENSE+u.def.portee;
for(const g of groupes){
const besoin=DEFENSE_PROPORTION*g.force;
const tenus=candidats.filter(u=>!pris.has(u)&&u.posteDefense&&u.cible&&!u.cible.mort&&g.membres.has(u.cible)&&eligible(u,g))
.sort((a,c)=>dist(a,a.cible)-dist(c,c.cible));
let engage=0,surplus=0;
for(const u of tenus){
if(engage>=besoin&&surplus++>=1)break;
affect.set(u,g);pris.add(u);engage+=valeurUnite(u);
}
engages.set(g,engage);
}
for(const g of groupes){
const besoin=DEFENSE_PROPORTION*g.force;
const liste=candidats.filter(u=>!pris.has(u)&&eligible(u,g))
.map(u=>({u,s:dist(u,g.tete)-(u.menaceBloc&&g.membres.has(u.menaceBloc)?AFFECTATION_BONUS:0)}))
.sort((a,c)=>a.s-c.s);
const ailleurs=u=>groupes.some(h=>h!==g&&eligible(u,h)&&dist(u,h.tete)<dist(u,g.tete)-REAFFECTATION_ECART);
const premiers=liste.filter(x=>!ailleurs(x.u)),derniers=liste.filter(x=>ailleurs(x.u));
let engage=engages.get(g);
for(const{u}of premiers.concat(derniers)){
if(engage>=besoin)break;
affect.set(u,g);pris.add(u);engage+=valeurUnite(u);
}
}
return affect;
}
function leverLaisse(u){
u.posteDefense=null;u.retourPoste=false;u.ordreRetour=null;u.menaceBloc=null;u.retourFinal=null;
u.ruptureLaisse=false;
}
function ennemiAPortee(u){
const c=u.cible,D=u.def;
if(c&&peutCibler(u,c)){
const d=distBord(u,c);
if(d<=D.portee&&(!D.porteeMin||d>=D.porteeMin))return true;
}
return!!chercherCible(u,D.portee);
}
function majIAMission(){
const C=camps.I,F=FACTIONS[C.faction];
const bats=ents.filter(e=>e.camp==='I'&&e.est==='batiment'&&!e.mort);
const uns=ents.filter(e=>e.camp==='I'&&e.est==='unite'&&!e.mort);
const ouvriers=uns.filter(u=>u.def.ouvrier),armee=uns.filter(u=>!u.def.ouvrier&&u.def.arme&&!u.def.avion);
const avions=uns.filter(u=>u.def.avion&&!u.nom);
const qg=bats.find(b=>b.type==='qg');
if(ia.construit&&bats.length)economieIA(C,F,bats,ouvriers,armee,qg);
const scripte=u=>u.ordre&&u.ordre.type==='chemin';
const menaces=menacesDe('I',bats);
const groupes=menaces.length?grouperMenaces(menaces,bats):[];
const candidats=armee.filter(u=>!u.nom&&!scripte(u)&&!u.enVague&&
(!u.posteDefense||dist(u,u.posteDefense)<=LAISSE_DEFENSE-(u.retourPoste&&u.ruptureLaisse?LAISSE_REPRISE:0)));
const affect=groupes.length?repartirDefense(groupes,candidats):new Map();
for(const u of armee){
if(u.nom||scripte(u))continue;
if(u.enVague){
if(!menaces.length||u.cible)continue;
const m=menaces[0];
if(dist(u,m)<900)u.ordre={type:'attaqueDeplacement',x:m.x,y:m.y};
continue;
}
const g=affect.get(u);
if(g){
const m=g.tete;
if(!u.posteDefense){
u.posteDefense={x:u.x,y:u.y};
u.ordre={type:'attaqueDeplacement',x:m.x+(Math.random()-.5)*40,y:m.y+(Math.random()-.5)*40};
}else if(u.retourPoste){
u.retourPoste=false;u.ordreRetour=null;u.retourFinal=null;u.ruptureLaisse=false;
u.ordre={type:'attaqueDeplacement',x:m.x,y:m.y};u.chemin=null;
}else if(!u.cible&&(!u.ordre||u.ordre.type!=='attaqueDeplacement'||Math.hypot(u.ordre.x-m.x,u.ordre.y-m.y)>60))
u.ordre={type:'attaqueDeplacement',x:m.x,y:m.y};
u.menaceBloc=m;
continue;
}
const poste=u.posteDefense;
if(!poste)continue;
if(ennemiAPortee(u)){
u.ordre=null;u.chemin=null;
leverLaisse(u);
continue;
}
if(!u.retourPoste){
u.retourPoste=true;u.retourDebut=temps;u.retourFinal=null;u.menaceBloc=null;
u.ruptureLaisse=dist(u,poste)>LAISSE_DEFENSE;
u.ordreRetour={type:'attaqueDeplacement',x:poste.x,y:poste.y};
u.ordre=u.ordreRetour;u.cible=null;u.chemin=null;
continue;
}
if(u.retourFinal){
if(u.ordre!==u.retourFinal||temps-u.retourFinalDebut>RETOUR_FINAL_MAX){
if(u.ordre===u.retourFinal)u.ordre=null;
leverLaisse(u);
}
continue;
}
if(dist(u,poste)<=60||(u.ordre!==u.ordreRetour&&!u.cible)){
if(u.ordre===u.ordreRetour)u.ordre=null;
leverLaisse(u);
continue;
}
if(temps-(u.retourDebut||0)>RETOUR_POSTE_MAX){
const p=pointLibre(poste.x,poste.y);
u.retourFinal={type:'aller',x:p.x,y:p.y};u.retourFinalDebut=temps;
u.ordre=u.retourFinal;u.cible=null;u.chemin=null;
}
}
const centre=qg||bats[0]||null;
if(ia.construit&&centre&&!menaces.length){
const rassemblement={x:centre.x+(centre.x>LARG/2?-280:280),y:centre.y};
for(const u of armee)if(!u.enVague&&!u.nom&&!u.ordre&&!u.cible&&dist(u,rassemblement)>220)
u.ordre={type:'aller',x:rassemblement.x+(Math.random()-.5)*160,y:rassemblement.y+(Math.random()-.5)*200};
}
if(ia.vagues&&temps>=ia.prochaineVague){
const V=ia.vagues;
const taille=Math.max(1,Math.round((nombre(V.taille,6)+nombre(V.croissance,0)*ia.nVagues)*reglagesMission().vagueMul));
const dispo=armee.filter(u=>!u.enVague&&!u.nom&&!scripte(u));
ia.attenteVague+=0.8;
const assez=dispo.length>=taille||(dispo.length&&(!ia.construit||ia.attenteVague>nombre(V.intervalle,150)/2));
if(assez){
for(const u of dispo.slice(0,taille)){u.enVague=true;u.ordre=null;leverLaisse(u);}
ia.nVagues++;ia.attenteVague=0;
ia.prochaineVague=temps+Math.max(10,nombre(V.intervalle,150));
}else if(!dispo.length&&!ia.construit){
ia.prochaineVague=temps+10;ia.attenteVague=0;
}
}
for(const u of armee){
if(!u.enVague||u.ordre||u.cible)continue;
let but=ia.cible&&Math.hypot(ia.cible.x-u.x,ia.cible.y-u.y)>160?ia.cible:null;
if(!but)but=cibleVague(centre||u,'I');
if(but)u.ordre={type:'attaqueDeplacement',x:but.x+(Math.random()-.5)*80,y:but.y+(Math.random()-.5)*80};
}
if(avions.length&&bats.length)majIAAviation('I',bats,avions,menaces);
pouvoirsIA(C,menaces,armee);
}
const EMPLACEMENT_MARGE_UNITE=20,EMPLACEMENT_MARGE_POSTE=60;
function emplacementLibreIA(type,c,r){
const t=BATIMENTS[type].taille;
const x0=c*TUILE,y0=r*TUILE,x1=(c+t)*TUILE,y1=(r+t)*TUILE;
const dedans=(p,m)=>p.x>x0-m&&p.x<x1+m&&p.y>y0-m&&p.y<y1+m;
for(const e of ents){
if(e.mort||e.est!=='unite')continue;
if(dedans(e,EMPLACEMENT_MARGE_UNITE+(e.rayon||0)))return false;
if(e.posteDefense&&dedans(e.posteDefense,EMPLACEMENT_MARGE_POSTE))return false;
}
return true;
}
const EMPLACEMENT_ECART_MAX=3;
function emplacementValideIA(type,c,r){return emplacementValide(type,c,r,true)&&!baseOccupe(type,c,r,1);}
function trouverEmplacement(type,centre){
const t=BATIMENTS[type].taille,cc=Math.floor(centre.x/TUILE),cr=Math.floor(centre.y/TUILE);
let base=null;
for(let rad=4;rad<16&&!base;rad++)for(let k=0;k<20;k++){
const a=k/20*Math.PI*2+rad;
const c=Math.round(cc+Math.cos(a)*rad-t/2),r=Math.round(cr+Math.sin(a)*rad-t/2);
if(emplacementValideIA(type,c,r)){base={c,r};break;}
}
if(!base)return null;
for(let d=0;d<=EMPLACEMENT_ECART_MAX;d++){
let best=null,bd=Infinity;
for(let dc=-d;dc<=d;dc++)for(let dr=-d;dr<=d;dr++){
if(Math.max(Math.abs(dc),Math.abs(dr))!==d)continue;
const c=base.c+dc,r=base.r+dr,dd=dc*dc+dr*dr;
if(dd<bd&&emplacementValideIA(type,c,r)&&emplacementLibreIA(type,c,r)){bd=dd;best={c,r};}
}
if(best)return best;
}
return base;
}
function cibleVague(centre,camp,seul){
let best=null,bd=Infinity;
for(const e of ents){
if(e.mort||(e.def.avion&&enVol(e)))continue;
if(galerieFermee(e))continue;
if(estExtracteur(e))continue;
if(estImmeuble(e))continue;
if(seul?e.camp!==seul:camp?!hostile(camp,e.camp):e.camp!==campJoueur)continue;
const d=dist(e,centre)+(e.est==='batiment'?0:400);
if(d<bd){bd=d;best=e;}
}
return best;
}
function listeGroupe(camp,delai){
return ents.filter(e=>e.camp===camp&&!e.mort&&!(e.def.avion&&enVol(e))&&!galerieFermee(e)
&&!(delai!=null&&galerieHorsDeAtteinte(e,delai,MARGE_RIPOSTE)));
}
function scoreGroupe(liste,x,y){
let s=0;
for(const f of liste)if(Math.hypot(f.x-x,f.y-y)<170)s+=f.est==='batiment'?2:f.def.forme==='vaisseauMere'?6:1;
return s;
}
function meilleurGroupe(camp,delai){
const liste=listeGroupe(camp,delai);
let best=null;
for(const e of liste){
const s=scoreGroupe(liste,e.x,e.y);
if(!best||s>best.score)best={x:e.x,y:e.y,score:s};
}
return best;
}
const PLACE_GALERIE={bord:3,degage:2,rayon:380,angle:1.05,distMin:120,distMax:300,choix:4};
const LOURD_IA={facteur:1.5,reserve:100,recherche:6,apres:480,epargneTaux:8,patience:240,pause:180,legersAvant:1};
const IA_GALERIE={
normal:{reserveMissile:150,valeurMin:0.9,attenteSeul:90,retenueValeur:500,retenueRayon:600,retenueAir:0,recherche:4,
riposteSuper:false,contreTir:false,esquive:false,apres:0,
epargneTaux:6,epargneMissile:false,retard:0.8,calme:45,domine:0,place:PLACE_GALERIE,lourd:null},
difficile:{reserveMissile:100,valeurMin:0.75,attenteSeul:90,retenueValeur:500,retenueRayon:600,retenueAir:0,recherche:3,
riposteSuper:true,contreTir:true,esquive:true,apres:0,
epargneTaux:6,epargneMissile:false,retard:0.8,calme:45,domine:0,place:PLACE_GALERIE,lourd:LOURD_IA,
surplus:true,tauxAuPrix:1000},
ultra:{reserveMissile:100,valeurMin:0.75,attenteSeul:90,retenueValeur:500,retenueRayon:600,retenueAir:1200,recherche:3,
riposteSuper:true,contreTir:true,esquive:false,apres:0,
retard:1,place:PLACE_GALERIE,lourd:LOURD_IA,avantAeroport:true},
};
function reglagesGalerieIA(id){return IA_GALERIE[niveauIA(id)]||null;}
function memoireGalerieIA(id){
const E=etatIA(id);
return E.galerie||(E.galerie={pretT:null,rechercheT:0,journal:[]});
}
function noterGalerieIA(id,ligne){
const J=memoireGalerieIA(id).journal;
J.push(Object.assign({t:Math.round(temps*10)/10},ligne));if(J.length>200)J.shift();
journalUltra(id,'galerie : '+ligne.quoi+(ligne.valeur?' (valeur '+Math.round(ligne.valeur)+')':''));
}
function galerieDuCamp(bats){return bats.find(b=>estGalerie(b)&&!b.enCours&&!b.mort)||null;}
function ajouterGalerieAuPlan(id,F,plan,U){
const R=reglagesGalerieIA(id);
if(!R||!F.galerie||!BATIMENTS[F.galerie])return;
if(!U&&temps<R.apres)return;
if(U){
const S=etatUltra(id);
if(!(S.domine||camps[id].reserves>1500||temps>600))return;
if(armeeEnRetardUltra(S,R))return;
}
let i=plan.indexOf('aeroport');
if(i<0){plan.push(F.galerie);return;}
if(U&&R.avantAeroport){plan.splice(i,0,F.galerie);return;}
if(plan[i+1]==='batterie')i++;
plan.splice(i+1,0,F.galerie);
}
function armeeEnRetardUltra(S,R){
const A=S.analyse;
return!A||(S.monArmee||0)<R.retard*A.plusForte;
}
function plusForteArmeeHostile(id){
const v={};
for(const e of ents)if(e.est==='unite'&&!e.mort&&!horsJoueurs(e.camp)&&hostile(id,e.camp))v[e.camp]=(v[e.camp]||0)+valeurCombat(e);
let m=0;for(const k in v)m=Math.max(m,v[k]);
return m;
}
function enDifficulteGalerieIA(id,armee,bats,R,M){
if(ents.some(e=>e.est==='unite'&&!e.mort&&e.def.arme&&!(e.def.avion&&enVol(e))&&hostile(id,e.camp)&&bats.some(b=>dist(b,e)<550)))M.menaceT=temps;
if(M.menaceT!=null&&temps-M.menaceT<R.calme)return true;
let moi=0;for(const u of armee)moi+=valeurCombat(u);
const fort=plusForteArmeeHostile(id);
return moi<R.retard*fort||(R.domine>0&&moi>R.domine*fort);
}
function epargneGalerieIA(C,armee,bats,gardeC,cout){
const R=reglagesGalerieIA(C.id),M=memoireGalerieIA(C.id);
const dt=M.epargneT==null?0:Math.min(2,Math.max(0,temps-M.epargneT));
M.epargneT=temps;
if(!R||!R.epargneTaux||enDifficulteGalerieIA(C.id,armee,bats,R,M))return 0;
const borne=Math.max(0,C.reserves-gardeC);
const taux=R.epargneTaux*(R.tauxAuPrix?cout / R.tauxAuPrix:1);
M.epargne=Math.min(cout,R.surplus&&borne>=cout?cout:(M.epargne||0)+taux*dt,borne);
return M.epargne;
}
const SANS_GALERIE_DUE=Object.freeze({due:false,quoi:null,ep:0});
function galerieDueIA(C,F,plan,bats,armee,gardeC){
const i=F.galerie?plan.indexOf(F.galerie):-1;
if(i<0)return SANS_GALERIE_DUE;
const g=bats.find(b=>estGalerie(b));
if(g){
const R=reglagesGalerieIA(C.id),G=g.def.galerie;
if(!R||!R.epargneMissile||g.enCours||g.gal.t0!==null||g.gal.stock+g.gal.fab>=G.lanceurs)return SANS_GALERIE_DUE;
return{due:true,quoi:'missile',ep:epargneGalerieIA(C,armee,bats,gardeC,G.coutMissile+R.reserveMissile)};
}
const iAero=plan.indexOf('aeroport'),fin=iAero>=0&&iAero<i?iAero+1:i;
const compte={};
for(let k=0;k<fin;k++){
const t=plan[k];compte[t]=(compte[t]||0)+1;
if(bats.filter(b=>b.type===t).length<compte[t])return SANS_GALERIE_DUE;
}
return{due:true,quoi:'galerie',ep:epargneGalerieIA(C,armee,bats,gardeC,BATIMENTS[F.galerie].cout)};
}
function centreGalerieIA(id,defaut){
const e=cibleVague(defaut,id);
if(!e)return defaut;
const dx=defaut.x-e.x,dy=defaut.y-e.y,d=Math.hypot(dx,dy)||1,m=TUILE*3;
return{x:Math.max(m,Math.min(LARG-m,defaut.x+dx/d*200)),y:Math.max(m,Math.min(HAUT-m,defaut.y+dy/d*200))};
}
function emplacementGalerieIA(id,type,defaut){
const R=reglagesGalerieIA(id),P=(R&&R.place)||PLACE_GALERIE,M=memoireGalerieIA(id);
if(!M.vise)M.vise=pointViseGalerieIA(id,defaut,P);
const t=BATIMENTS[type].taille,cands=[];
const c0=Math.max(P.bord,Math.floor((defaut.x-P.rayon)/TUILE)),c1=Math.min(COLS-P.bord-t,Math.ceil((defaut.x+P.rayon)/TUILE));
const r0=Math.max(P.bord,Math.floor((defaut.y-P.rayon)/TUILE)),r1=Math.min(LIGNES-P.bord-t,Math.ceil((defaut.y+P.rayon)/TUILE));
for(let r=r0;r<=r1;r++)for(let c=c0;c<=c1;c++){
const x=(c+t/2)*TUILE,y=(r+t/2)*TUILE;
if(Math.hypot(x-defaut.x,y-defaut.y)>P.rayon||!emplacementValideIA(type,c,r))continue;
cands.push({c,r,x,y,d:Math.hypot(x-M.vise.x,y-M.vise.y)});
}
cands.sort((a,b)=>a.d-b.d);
const trajets=trajetsRecolteIA(defaut);
const degagee=k=>zoneDegagee(k.c,k.r,t,P.degage)&&!trajets.some(s=>distanceSegment(k.x,k.y,s)<t*TUILE/2+TUILE);
const admises=cands.filter(degagee),libres=admises.filter(k=>emplacementLibreIA(type,k.c,k.r));
let p=tirerParmiProchesIA(libres.concat(admises.filter(k=>!libres.includes(k))),P.choix);
if(!p&&cands.length){
const depart=caseSortieBatiment(defaut),avant=casesJoignables(depart);
const sorties=ents.filter(e=>e.est==='batiment'&&!e.mort&&e.camp===id).map(caseSortieBatiment);
p=cands.find(k=>!galerieGene(k.c,k.r,t,depart,avant.n,sorties));
}
if(p)return{c:p.c,r:p.r};
M.repli=(M.repli||0)+1;
return trouverEmplacement(type,centreGalerieIA(id,defaut));
}
function tirerParmiProchesIA(liste,n){
if(!liste.length)return null;
return liste[Math.floor(Math.random()*Math.min(liste.length,Math.max(1,n||1)))];
}
function pointViseGalerieIA(id,defaut,P){
const e=cibleVague(defaut,id);
const a0=e?Math.atan2(defaut.y-e.y,defaut.x-e.x):0;
const a=a0+(Math.random()*2-1)*P.angle,d=P.distMin+Math.random()*(P.distMax-P.distMin);
return{x:defaut.x+Math.cos(a)*d,y:defaut.y+Math.sin(a)*d};
}
function zoneDegagee(c,r,t,m){
for(let rr=r-m;rr<r+t+m;rr++)for(let cc=c-m;cc<c+t+m;cc++)
if(cc<0||rr<0||cc>=COLS||rr>=LIGNES||grille[rr*COLS+cc]!==0)return false;
return true;
}
function trajetsRecolteIA(defaut){
return noeuds.filter(n=>n.reste>0&&Math.hypot(n.x-defaut.x,n.y-defaut.y)<640).map(n=>({x0:defaut.x,y0:defaut.y,x1:n.x,y1:n.y}));
}
function distanceSegment(x,y,s){
const dx=s.x1-s.x0,dy=s.y1-s.y0,l2=dx*dx+dy*dy;
const k=l2?Math.max(0,Math.min(1,((x-s.x0)*dx+(y-s.y0)*dy)/l2)):0;
return Math.hypot(x-s.x0-k*dx,y-s.y0-k*dy);
}
function caseSortieBatiment(b){
return plusProcheLibre(Math.floor(b.x/TUILE),Math.floor((b.y+(b.rayon||0)+20)/TUILE))||[Math.floor(b.x/TUILE),Math.floor(b.y/TUILE)];
}
function casesJoignables(depart){
const vu=new Uint8Array(COLS*LIGNES),k0=depart[1]*COLS+depart[0];
if(grille[k0]!==0)return{n:0,vu};
const file=[k0];vu[k0]=1;let n=0;
while(file.length){
const k=file.pop(),kc=k%COLS,kr=(k/COLS)|0;n++;
if(kc>0&&!vu[k-1]&&grille[k-1]===0){vu[k-1]=1;file.push(k-1);}
if(kc<COLS-1&&!vu[k+1]&&grille[k+1]===0){vu[k+1]=1;file.push(k+1);}
if(kr>0&&!vu[k-COLS]&&grille[k-COLS]===0){vu[k-COLS]=1;file.push(k-COLS);}
if(kr<LIGNES-1&&!vu[k+COLS]&&grille[k+COLS]===0){vu[k+COLS]=1;file.push(k+COLS);}
}
return{n,vu};
}
function galerieGene(c,r,t,depart,nAvant,sorties){
const cases=[];
for(let rr=r;rr<r+t;rr++)for(let cc=c;cc<c+t;cc++)cases.push(rr*COLS+cc);
for(const k of cases)grille[k]=3;
const apres=casesJoignables(depart);
for(const k of cases)grille[k]=0;
return apres.n<nAvant-t*t||sorties.some(s=>!apres.vu[s[1]*COLS+s[0]]);
}
function fabriquerMissileIA(C,bats,retenue){
const b=galerieDuCamp(bats),R=b&&reglagesGalerieIA(C.id);
if(!R||b.gal.t0!==null)return;
const G=b.def.galerie;
if(lourdVouluIA(C,b,R)){
if(commanderMissileLourd(b)){memoireGalerieIA(C.id).projetLourd=null;noterGalerieIA(C.id,{quoi:'commandeLourd'});}
return;
}
if(memoireGalerieIA(C.id).projetLourd)return;
if(C.reserves<G.coutMissile+R.reserveMissile||empechementFabrication(b))return;
if(commanderMissile(b))noterGalerieIA(C.id,{quoi:'commande',stock:b.gal.stock,fab:b.gal.fab});
}
function lourdVouluIA(C,b,R){
const L=R.lourd,G=b.def.galerie,g=b.gal;
if(!L||!G.lourd||!galeriesActives())return false;
if(g.stock>0||g.fab>0||g.lourd>0||g.fabLourd>0)return false;
if(temps<(L.apres||0))return false;
if((memoireGalerieIA(C.id).legersTires||0)<(L.legersAvant||0))return false;
if(C.reserves<G.lourd.cout+L.reserve||empechementFabricationLourd(b))return false;
const M=memoireGalerieIA(C.id);
if(M.projetLourd)return true;
if(M.lourdT!=null&&temps<M.lourdT)return M.lourdOk===true;
M.lourdT=temps+L.recherche;
M.lourdOk=lourdJustifieIA(C.id,G,L);
return M.lourdOk;
}
function projetLourdIA(C,bats,armee,gardeC){
const b=galerieDuCamp(bats),R=b&&reglagesGalerieIA(C.id),L=R&&R.lourd;
if(!L||!L.epargneTaux||!b.def.galerie.lourd||temps<L.apres)return 0;
const M=memoireGalerieIA(C.id),g=b.gal,G=b.def.galerie;
if((M.legersTires||0)<(L.legersAvant||0)){M.lourdEpT=temps;M.projetLourd=null;return 0;}
const dt=M.lourdEpT==null?0:Math.min(2,Math.max(0,temps-M.lourdEpT));
M.lourdEpT=temps;
if(g.lourd>0||g.fabLourd>0){M.projetLourd=null;M.lourdPauseT=temps+L.pause;return 0;}
if(g.stock>0||g.fab>0){M.projetLourd=null;return 0;}
if(M.projetLourd){
if(temps-M.projetLourd.t0>L.patience){
M.projetLourd=null;M.lourdPauseT=temps+L.pause;
noterGalerieIA(C.id,{quoi:'projetLourdAbandonne'});
return 0;
}
}else{
if(g.t0!==null||temps<(M.lourdPauseT||0))return 0;
if(M.lourdT==null||temps>=M.lourdT){M.lourdT=temps+L.recherche;M.lourdOk=lourdJustifieIA(C.id,G,L);}
if(!M.lourdOk)return 0;
M.projetLourd={t0:temps,ep:0};
noterGalerieIA(C.id,{quoi:'projetLourd'});
}
const P=M.projetLourd;
if(enDifficulteGalerieIA(C.id,armee,bats,R,M))return 0;
P.ep=Math.min(G.lourd.cout+L.reserve,P.ep+L.epargneTaux*dt,Math.max(0,C.reserves-gardeC));
return P.ep;
}
const IA_FURTIF={apres:420,epargneTaux:{difficile:7,ultra:9},basesMax:2,avionsMax:3};
function memoireFurtifIA(id){const E=etatIA(id);return E.furtif||(E.furtif={ep:0,epT:null,bases:0,avions:0});}
function galerieAViserIA(id){
const zeniths=ents.filter(z=>z.est==='batiment'&&!z.mort&&!z.enCours&&estZenith(z)&&hostile(id,z.camp));
const q=ents.find(b=>b.camp===id&&b.type==='qg'&&!b.mort)||{x:LARG/2,y:HAUT/2};
let best=null,bs=Infinity;
for(const e of ents){
if(e.est!=='batiment'||e.mort||e.enCours||!estGalerie(e)||!hostile(id,e.camp)||horsJoueurs(e.camp))continue;
if(zeniths.some(z=>dansZoneProtegee(z,e.x,e.y)))continue;
const s=e.pv/e.pvMax*1e5+dist(q,e);
if(s<bs){bs=s;best=e;}
}
return best;
}
function achatFurtifIA(C,bats){
if(!niveauDur(C.id)||MISSION||temps<IA_FURTIF.apres||!galerieAViserIA(C.id))return null;
const M=memoireFurtifIA(C.id),base=bats.find(estBaseFurtive),D=BATIMENTS.baseFurtive;
if(!base)return M.bases<IA_FURTIF.basesMax&&M.avions<IA_FURTIF.avionsMax&&bats.some(b=>b.type===D.requiert&&!b.enCours)?{quoi:'base',cout:D.cout,base:null}:null;
if(base.enCours||base.arret)return null;
const t=(faction(C.id).production.baseFurtive||[])[0];
if(!t)return null;
if(!avionsDe(base).length&&!base.file.length)return M.avions<IA_FURTIF.avionsMax?{quoi:'avion',cout:UNITES[t].cout,base,type:t}:null;
return base.bombes.stock+base.bombes.fab+bombesABord(base)<D.bombes.max?{quoi:'bombe',cout:D.bombes.cout,base}:null;
}
function projetFurtifIA(C,bats,armee,garde){
if(!niveauDur(C.id)||MISSION)return 0;
const a=achatFurtifIA(C,bats),M=a||etatIA(C.id).furtif?memoireFurtifIA(C.id):null;
if(!a){if(M){M.ep=0;M.epT=null;}return 0;}
const dt=M.epT==null?0:Math.min(2,Math.max(0,temps-M.epT));
M.epT=temps;
const R=reglagesDefenseIA(C.id);
if(R&&enDifficulteGalerieIA(C.id,armee,bats,R,memoireDefenseIA(C.id))){M.ep=0;return 0;}
const libre=Math.max(0,C.reserves-garde);
M.ep=libre>=a.cout*1.5?a.cout:Math.min(a.cout,M.ep+IA_FURTIF.epargneTaux[niveauIA(C.id)]*dt,libre);
return M.ep;
}
function acheterFurtifIA(C,bats,ouvriers,qg,garde){
const M=etatIA(C.id).furtif,a=M&&M.ep>0?achatFurtifIA(C,bats):null;
if(!a||M.ep<a.cout||C.reserves-garde<a.cout)return;
if(a.quoi==='bombe'){if(!empechementBombe(a.base)&&commanderBombe(a.base))M.ep=0;return;}
if(a.quoi==='avion'){if(!empechementProduction(a.base,a.type)&&commander(a.base,a.type)){M.ep=0;M.avions++;}return;}
if(!ouvriers.length||!qg||empechementLimite(C.id,'baseFurtive')||ents.some(e=>e.camp===C.id&&e.est==='batiment'&&e.enCours&&!e.mort))return;
const pos=trouverEmplacement('baseFurtive',qg),o=ouvriers.find(o=>!o.ordre||o.ordre.type==='reparer')||ouvriers.find(u=>!(u.ordre&&u.ordre.type==='capturer'))||ouvriers[0];
if(pos&&construireBatiment(C.id,'baseFurtive',pos.c,pos.r,[o])){M.ep=0;M.bases++;journalUltra(C.id,'base furtive');}
}
function bombardierIA(id,uns){
if(!niveauDur(id))return;
for(const u of uns)if(estBombardier(u)&&u.phase==='sol'&&u.munitions>0&&!armesCoupees(u)){
if(u.ordre&&u.ordre.type==='attaquer'&&u.ordre.cible&&!u.ordre.cible.mort)continue;
const c=galerieAViserIA(id);
if(c&&(u.munitions>=u.def.munitions||c.pv<=c.pvMax*u.def.bombardier.part))u.ordre={type:'attaquer',cible:c};
}
}
function lourdJustifieIA(id,G,L){
const camps_={};
for(const e of ents)if(e.est==='batiment'&&!e.mort&&hostile(id,e.camp)&&!horsJoueurs(e.camp)){
const c=camps_[e.camp]||(camps_[e.camp]={parasol:false,zenith:false});
if(estParasol(e)&&!e.enCours)c.parasol=true;
if(estZenith(e))c.zenith=true;
}
for(const k in camps_)if(camps_[k].parasol&&!camps_[k].zenith)return true;
const leger=meilleureZoneGalerie(id,G,G.lanceurs,0);
const lourd=meilleureZoneGalerie(id,G.lourd,1,0,delaiTirGalerie(1)-CYCLE_GALERIE.vol+G.lourd.vol);
return!!lourd&&lourd.valeur>0&&lourd.valeur>=L.facteur*(leger?leger.valeur:0);
}
const IA_DEFENSE={
normal:{radars:1,stockVise:2,reserveMunition:100,epargneTaux:6,partageGalerie:0.5,retard:0.8,calme:45,domine:0,distanceRadar:260,zenith:null,stockViseZenith:0},
difficile:{radars:2,stockVise:2,reserveMunition:100,epargneTaux:6,partageGalerie:0.5,retard:0.8,calme:45,domine:0,distanceRadar:260,zenith:'lourd',stockViseZenith:1},
ultra:{radars:3,stockVise:2,reserveMunition:100,epargneTaux:6,partageGalerie:0.5,retard:0.8,calme:45,domine:0,distanceRadar:260,zenith:'complet',stockViseZenith:1},
};
function reglagesDefenseIA(id){return IA_DEFENSE[niveauIA(id)]||null;}
function memoireDefenseIA(id){
const E=etatIA(id);
return E.defense||(E.defense={menace:false,epargne:0,epargneT:null,journal:[]});
}
function noterDefenseIA(id,ligne){
const J=memoireDefenseIA(id).journal;
J.push(Object.assign({t:Math.round(temps*10)/10},ligne));if(J.length>200)J.shift();
journalUltra(id,'défense : '+ligne.quoi+(ligne.type?' '+ligne.type:''));
}
function galerieHostileVue(id){
for(const e of ents)if(e.est==='batiment'&&!e.mort&&estGalerie(e)&&hostile(id,e.camp))return true;
return false;
}
function galerieHostileFinie(id){
for(const e of ents)if(e.est==='batiment'&&!e.mort&&!e.enCours&&estGalerie(e)&&hostile(id,e.camp))return true;
return false;
}
function prochaineDefenseIA(bats,R,zenithVoulue){
let parasol=null,radars=0,zenith=null;
for(const b of bats){
if(estParasol(b))parasol=b;
else if(estRadar(b)){if(b.enCours)return null;radars++;}
else if(estZenith(b))zenith=b;
}
if(!parasol)return 'parasol';
if(parasol.enCours)return null;
if(zenithVoulue&&!zenith&&radars>=1)return 'zenith';
if(zenith&&zenith.enCours)return null;
return radars<R.radars?'radar':null;
}
function zenithVoulueIA(id,R,M,bats){
if(!R.zenith||!galeriesActives())return false;
if(M.lourdVu)return true;
if(lotIA(id)&&M.menace)return true;
if(R.zenith!=='complet')return false;
const p=bats.find(b=>estParasol(b)&&!b.enCours);
if(!p||p.para.stock<R.stockVise||bats.filter(b=>estRadar(b)&&!b.enCours).length<R.radars)return false;
const R2=reglagesGalerieIA(id);
return!!R2&&!armeeEnRetardUltra(etatUltra(id),R2);
}
const SANS_DEFENSE_DUE=Object.freeze({due:false,quoi:null,ep:0});
const ATTENTE_RADAR_PERDU=60,RADARS_REBATIS_MAX=2;
function suivreRadarsIA(M,bats){
const vus={};
for(const b of bats)if(estRadar(b))vus[b.id]={x:b.x,y:b.y};
if(M.radars)for(const id in M.radars)if(!vus[id]){
(M.radarsPerdus||(M.radarsPerdus=[])).push({x:M.radars[id].x,y:M.radars[id].y,t:temps});
}
M.radars=vus;
}
function radarPermisIA(M){
const P=M.radarsPerdus;
if(!P||!P.length)return true;
return P.length<=RADARS_REBATIS_MAX&&temps-P[P.length-1].t>=ATTENTE_RADAR_PERDU;
}
function defenseDueIA(C,bats,armee,garde,galDue,veutGalerie){
const R=reglagesDefenseIA(C.id);
if(!R)return SANS_DEFENSE_DUE;
const M=memoireDefenseIA(C.id);
suivreRadarsIA(M,bats);
if(!M.menace)M.menace=galerieHostileVue(C.id);
if(!M.menace||!bats.some(b=>b.type==='usine'&&!b.enCours))return SANS_DEFENSE_DUE;
if(!M.galeriePosee&&bats.some(b=>estGalerie(b)))M.galeriePosee=true;
if(veutGalerie&&!M.subi&&!M.galeriePosee&&!(lotIA(C.id)&&galerieHostileFinie(C.id))){M.epargneT=null;return SANS_DEFENSE_DUE;}
let quoi=prochaineDefenseIA(bats,R,zenithVoulueIA(C.id,R,M,bats));
if(quoi==='radar'&&!radarPermisIA(M))quoi=null;
if(!quoi){M.epargneT=null;return SANS_DEFENSE_DUE;}
const dt=M.epargneT==null?0:Math.min(2,Math.max(0,temps-M.epargneT));
M.epargneT=temps;
if(enDifficulteGalerieIA(C.id,armee,bats,R,M))return{due:true,quoi,ep:0};
const cout=BATIMENTS[quoi].cout,galerieEpargnee=galDue.due&&galDue.quoi==='galerie';
const taux=R.epargneTaux*(galerieEpargnee?R.partageGalerie:1);
const surplus=C.reserves-garde>=cout;
M.epargne=Math.min(cout,surplus?cout:M.epargne+taux*dt,Math.max(0,C.reserves-garde));
return{due:true,quoi,ep:M.epargne};
}
function emplacementDefenseIA(type,bats,qg,R,perdus){
if(type==='parasol'||type==='zenith'){
const u=bats.find(b=>b.type==='usine'&&!b.enCours);
return trouverEmplacement(type,u?{x:(qg.x+u.x)/2,y:(qg.y+u.y)/2}:qg);
}
const autres=bats.filter(b=>estRadar(b)||estBatterie(b)),m=TUILE*3;
let point=qg,loin=-1;
for(let k=0;k<8;k++){
const a=k*Math.PI/4;
const x=Math.max(m,Math.min(LARG-m,qg.x+Math.cos(a)*R.distanceRadar)),y=Math.max(m,Math.min(HAUT-m,qg.y+Math.sin(a)*R.distanceRadar));
let d=Infinity;for(const b of autres)d=Math.min(d,Math.hypot(b.x-x,b.y-y));
if(perdus&&perdus.some(q=>Math.hypot(q.x-x,q.y-y)<TUILE*4))d=Math.min(d,0);
if(d>loin){loin=d;point={x,y};}
}
return trouverEmplacement(type,point);
}
function construireDefenseIA(C,d,bats,ouvriers,qg,garde){
const D=BATIMENTS[d.quoi],R=reglagesDefenseIA(C.id);
if(!R||!d.due||d.ep<D.cout||!ouvriers.length||!qg)return;
if(C.reserves-garde<D.cout||empechementLimite(C.id,d.quoi))return;
if(D.requiert&&!bats.some(b=>b.type===D.requiert&&!b.enCours))return;
if(ents.some(e=>e.camp===C.id&&e.est==='batiment'&&e.enCours&&!e.mort))return;
const pos=emplacementDefenseIA(d.quoi,bats,qg,R,memoireDefenseIA(C.id).radarsPerdus);
const o=ouvriers.find(o=>!o.ordre||o.ordre.type==='reparer')||ouvriers.find(u=>!(u.ordre&&u.ordre.type==='capturer'))||ouvriers[0];
if(!pos||!o)return;
const nb=construireBatiment(C.id,d.quoi,pos.c,pos.r,[o]);
if(nb){memoireDefenseIA(C.id).epargne=0;noterDefenseIA(C.id,{quoi:'chantier',type:d.quoi,x:Math.round(nb.x),y:Math.round(nb.y)});}
}
function munitionsDefenseIA(C,garde){
const R=reglagesDefenseIA(C.id),b=R&&batterieDe(C.id);
if(b){
const p=b.para,D=b.def.defense;
if(!(p.stock+p.fab>=R.stockVise||C.reserves-garde<D.coutMunition+R.reserveMunition||empechementMunition(b)))
if(commanderMunition(b))noterDefenseIA(C.id,{quoi:'munition',stock:p.stock,fab:p.fab});
}
const z=R&&R.stockViseZenith?batterieDe(C.id,'zenith'):null;
if(!z)return;
const q=z.para,X=z.def.defense;
if(q.stock+q.fab>=R.stockViseZenith||C.reserves-garde<X.coutMunition+R.reserveMunition||empechementMunition(z))return;
if(commanderMunition(z))noterDefenseIA(C.id,{quoi:'munitionZenith',stock:q.stock,fab:q.fab});
}
function degatsAttendusGalerie(G,n,e,d){
const dd=d+G.dispersion*0.5;
if(dd>G.rayon)return 0;
return G.degats*n*(1-0.5*dd/G.rayon)*efficacite('missileGalerie',e);
}
function valeurCibleGalerie(e,deg){
if(deg<=0)return 0;
const part=Math.min(1,deg / Math.max(1,e.pv));
if(e.est==='batiment'){
const prix=e.type==='qg'?1500:(e.def.cout||400);
const role=e.def.aeroport?1.6:e.type==='usine'?1.4:e.def.arme?1.3:e.type==='qg'?1.2:1;
return prix*role*part*(deg>=e.pv?1.5:1);
}
return Math.max(30,e.def.cout||0)*part*0.5;
}
function ciblesGalerieIA(id,delai){
const cibles=[],neutres=[];
let versZ=null;
for(const e of ents){
if(e.camp==='Z'&&e.est==='batiment'&&!(versZ===null?(versZ=baseAttaquable(id)):versZ))continue;
if(e.mort||e.demo||galerieFermee(e)||(e.def.avion&&enVol(e)))continue;
if(delai!=null&&galerieHorsDeAtteinte(e,delai,MARGE_CONTRE_TIR))continue;
if(e.camp==='N'){if(!allies(id,e.camp))neutres.push(e);continue;}
if(hostile(id,e.camp))cibles.push(e);
}
return{cibles,neutres};
}
function valeurZoneGalerie(G,n,liste,x,y){
let v=0;
for(const e of liste.cibles){
const d=Math.max(0,Math.hypot(e.x-x,e.y-y)-e.rayon*0.5);
if(d<=G.rayon)v+=valeurCibleGalerie(e,degatsAttendusGalerie(G,n,e,d));
}
for(const e of liste.neutres)if(Math.hypot(e.x-x,e.y-y)-e.rayon*0.5<=G.rayon+20)return 0;
return v;
}
function meilleureZoneGalerie(id,G,n,seuil,delai){
const liste=ciblesGalerieIA(id,delai!=null?delai:delaiTirGalerie(n));
let best=null,bestBat=null;
for(const c of liste.cibles){
const v=valeurZoneGalerie(G,n,liste,c.x,c.y);
if(v<=0)continue;
if(!best||v>best.valeur)best={x:c.x,y:c.y,valeur:v,cible:c};
if(c.est==='batiment'&&(!bestBat||v>bestBat.valeur))bestBat={x:c.x,y:c.y,valeur:v,cible:c};
}
if(bestBat&&bestBat.valeur>=(seuil||0))best=bestBat;
if(!best)return null;
let sx=0,sy=0,sp=0;
for(const e of liste.cibles){
const d=Math.max(0,Math.hypot(e.x-best.x,e.y-best.y)-e.rayon*0.5);
if(d>G.rayon)continue;
const p=valeurCibleGalerie(e,degatsAttendusGalerie(G,n,e,d));
sx+=e.x*p;sy+=e.y*p;sp+=p;
}
if(sp>0){
const x=sx/sp,y=sy/sp,v=valeurZoneGalerie(G,n,liste,x,y);
if(v>best.valeur)best={x,y,valeur:v,cible:best.cible};
}
return best;
}
function valeurEnnemiePres(id,x,y,rayon){
let s=0;
for(const e of ents)if(e.est==='unite'&&!e.mort&&hostile(id,e.camp)&&Math.hypot(e.x-x,e.y-y)<rayon)s+=e.def.cout||0;
return s;
}
function appareilMenacantPres(id,x,y,rayon){
return ents.some(e=>e.est==='unite'&&!e.mort&&e.def.aerien&&e.def.sol&&e.def.forme!=='vaisseauMere'&&
(!e.def.avion||enVol(e))&&hostile(id,e.camp)&&Math.hypot(e.x-x,e.y-y)<rayon);
}
function retenueGalerieIA(id,b,R){
if(valeurEnnemiePres(id,b.x,b.y,R.retenueRayon)>R.retenueValeur)return 'ennemis près de la galerie';
if(R.retenueAir>0&&appareilMenacantPres(id,b.x,b.y,R.retenueAir))return 'appareil ennemi à proximité';
return null;
}
function tirGalerieIA(id,bats){
const b=galerieDuCamp(bats),R=b&&reglagesGalerieIA(id);
if(!R)return;
const M=memoireGalerieIA(id),g=b.gal,G=b.def.galerie;
const lourd=g.lourd>0&&!!G.lourd;
if(g.t0!==null||(g.stock<1&&!lourd)){M.pretT=null;return;}
if(M.pretT===null)M.pretT=temps;
const n=lourd?1:Math.min(g.stock,G.lanceurs);
if(!lourd&&n<G.lanceurs&&temps-M.pretT<R.attenteSeul)return;
if(temps<M.rechercheT)return;
M.rechercheT=temps+R.recherche;
if(retenueGalerieIA(id,b,R))return;
const seuil=lourd?R.valeurMin*G.lourd.cout:R.valeurMin*G.coutMissile*n;
const z=lourd?meilleureZoneGalerie(id,G.lourd,1,seuil,CYCLE_GALERIE.departs[0]+G.lourd.vol):meilleureZoneGalerie(id,G,n,seuil);
if(!z||z.valeur<seuil||empechementTirGalerie(b,z.x,z.y))return;
if(ouvrirGalerie(b,z.x,z.y)){
M.pretT=null;if(!lourd)M.legersTires=(M.legersTires||0)+1;
noterGalerieIA(id,{quoi:lourd?'tirLourd':'tir',n,x:Math.round(z.x),y:Math.round(z.y),valeur:z.valeur,cible:z.cible.type,camp:z.cible.camp,cibleId:z.cible.id});
}
}
const DELAI_IMPACT_POUVOIR={frappe:1.2,essaim:2.2+25*0.11,marteau:2.6+15*0.22};
const MARGE_RIPOSTE=1;
const MARGE_CONTRE_TIR=0.5;
function delaiPouvoir(P){return DELAI_IMPACT_POUVOIR[P.cle]!=null?DELAI_IMPACT_POUVOIR[P.cle]:3;}
function delaiTirGalerie(n){return CYCLE_GALERIE.departs[Math.max(0,Math.min(n,CYCLE_GALERIE.departs.length)-1)]+CYCLE_GALERIE.vol;}
function resteOuvertureGalerie(b){return b.galT==null?0:CYCLE_GALERIE.duree-b.galT;}
function galerieHorsDeAtteinte(e,delai,marge){
return estGalerie(e)&&!e.enCours&&!(resteOuvertureGalerie(e)>delai+marge);
}
function galeriesOuvertesHostiles(id){
const l=[];
for(const e of ents)if(e.galT!=null&&!e.mort&&estGalerie(e)&&hostile(id,e.camp))l.push(e);
return l;
}
function galerieOuverteAtteignable(ouvertes,delai,marge){
let best=null;
for(const g of ouvertes)if(!galerieHorsDeAtteinte(g,delai,marge)&&(!best||resteOuvertureGalerie(g)>resteOuvertureGalerie(best)))best=g;
return best;
}
function superArmeVautRiposte(id,g,P){
const delai=delaiPouvoir(P);
if(estUltra(id)){
const A=etatUltra(id).analyse;
if(!A)return false;
let v=0;
voisinsUltra(A,g.x,g.y,P.rayon*0.9,e=>{if(!galerieHorsDeAtteinte(e,delai,MARGE_RIPOSTE))v+=valeurZoneUltra(e,true);});
return v>=SEUIL_ZONE_ULTRA.super;
}
return scoreGroupe(listeGroupe(g.camp,delai),g.x,g.y)>=SEUIL_GROUPE_IA.super;
}
function pouvoirsRiposteGalerieIA(id,C,ouvertes,R){
if(!pouvoirsActifs[id])return false;
const Ps=POUVOIRS[C.faction]||[];
for(const sup of[true,false])for(const P of Ps){
if(!P.cible||!!P.super!==sup||(P.super&&!R.riposteSuper))continue;
if(C.points<P.cout||(C.recharges[P.cle]||0)>0)continue;
const g=galerieOuverteAtteignable(ouvertes,delaiPouvoir(P),MARGE_RIPOSTE);
if(!g||(P.super&&!superArmeVautRiposte(id,g,P)))continue;
if(activerPouvoir(id,P.cle,g.x,g.y)){
noterGalerieIA(id,{quoi:'ripostePouvoir',pouvoir:P.cle,cible:g.type,camp:g.camp,cibleId:g.id,galT:Math.round(g.galT*100)/100});
return true;
}
}
return false;
}
function contreTirGalerieIA(id,bats,ouvertes,R){
const b=galerieDuCamp(bats);
if(!b||b.gal.t0!==null||b.gal.stock<1)return false;
const G=b.def.galerie,n=Math.min(b.gal.stock,G.lanceurs);
const cible=galerieOuverteAtteignable(ouvertes,delaiTirGalerie(n),MARGE_CONTRE_TIR);
if(!cible)return false;
const motif=retenueGalerieIA(id,b,R);
if(motif){noterRetenueGalerieIA(id,cible,motif);return false;}
if(valeurZoneGalerie(G,n,ciblesGalerieIA(id,delaiTirGalerie(n)),cible.x,cible.y)<=0||empechementTirGalerie(b,cible.x,cible.y))return false;
if(!ouvrirGalerie(b,cible.x,cible.y))return false;
{const M=memoireGalerieIA(id);M.pretT=null;M.legersTires=(M.legersTires||0)+1;}
noterGalerieIA(id,{quoi:'contreTir',n,cible:cible.type,camp:cible.camp,cibleId:cible.id,galT:Math.round(cible.galT*100)/100});
return true;
}
function noterRetenueGalerieIA(id,cible,motif){
const M=memoireGalerieIA(id),vues=M.retenues||(M.retenues={});
if(vues[cible.id]===cible.gal.t0)return;
vues[cible.id]=cible.gal.t0;
noterGalerieIA(id,{quoi:'retenue',motif,contreTir:true,cibleId:cible.id});
}
function riposteGalerieIA(id,C,bats){
const R=reglagesGalerieIA(id);
if(!R)return;
const ouvertes=galeriesOuvertesHostiles(id);
if(!ouvertes.length)return;
if(R.contreTir)contreTirGalerieIA(id,bats,ouvertes,R);
pouvoirsRiposteGalerieIA(id,C,ouvertes,R);
}
function zonesMissilesGalerie(id){
let zones=null;
for(const f of effets)if(f.type==='marqueur'&&f.pouvoir==='galerie'&&f.camp&&f.camp!==id&&!allies(id,f.camp))
(zones||(zones=[])).push({x:f.x,y:f.y,r:f.r+80+15});
return zones;
}
function esquiveGalerieIA(id,uns){
const R=reglagesGalerieIA(id);
if(!R||!R.esquive)return;
const zones=zonesMissilesGalerie(id);
if(zones)esquiverZonesUltra(uns.filter(u=>!u.def.avion),zones);
}
const ULTRA={
CASE:320,
RAYON_BASE:600,
RAYON_COLLECTEUR:380,
GROUPE_MENACE:320,
DEFENSE_PROPORTION:1.6,
ASSAUT_MARGE:1.35,
ASSAUT_MIN:1500,
RETRAITE:1.6,
GARNISON:0.15,
DIVERSION_AVANCE:6,
HARCELEURS:3,
HARCELEMENT_REPOS:25,
REPLI_PV:0.3,REPRISE_PV:0.8,REPLI_MAX:45,
SURVIE:0.02,
CHAMP_MENACE:25,
APPROCHE:1300,
ARMEE_MIN:600,
OUVRIERS:2,
REGROUPE_MIN:18,
ECHEC_MEMOIRE:180,
GARDES_CHAMP:2,
GARDE_MEMOIRE:150,
RECUL_ENTREE:70,
RECUL_SORTIE:150,
RECUL_DISTANCE:110,
POSTE_MAX:25,
REJOINT_ENTREE:380,REJOINT_SORTIE:250,
EN_ROUTE:0.5,
RETENUE_MAX:45,RETENUE_REPOS:90,
ASSAUT_PLANCHER:600,
COLLECTEUR_CEDE:5,
COLLECTEUR_RECULE:12,
CHAMP_ENCOMBRE:40,
REFLEXION_AVION:PERIODE_REFLEXION_IA+0.2,
};
function expansionUltra(id){
const S=etatUltra(id),A=S.analyse;
if(!A||S.menace>0||A.approche>250)return false;
return(S.monArmee||0)>=ULTRA.ARMEE_MIN+(S.plusForteRef||0)*0.75;
}
function treveUltra(){return alliance?vaisseauMere():null;}
function gardeCollecteurUltra(id,collecteurs){
return treveUltra()&&collecteurs>=2?0:RESERVE_COLLECTEUR;
}
function aviationUltra(id){
const S=etatUltra(id),A=S.analyse;
if(!A||S.menace>0||treveUltra()||temps<200)return false;
return A.dcaEnnemie===0&&A.aaEnnemie<6&&(S.monArmee||0)>=ULTRA.ARMEE_MIN+(S.plusForteRef||0)*0.5;
}
let JOURNAL_IA=[];
function journalUltra(id,texte){
if(typeof window==='undefined'||!window.JOURNAL_ULTRA)return;
const l=enMinSec(temps)+' '+id+' '+texte;
JOURNAL_IA.push(l);if(JOURNAL_IA.length>3000)JOURNAL_IA.shift();
if(window.JOURNAL_ULTRA==='console')console.log('[Ultra] '+l);
}
function etatUltra(id){
const E=etatIA(id);
return E.ultra||(E.ultra={analyse:null,phase:'regroupe',cible:null,campCible:null,assautT:0,retraiteT:0,
valeurDepart:0,harcelement:null,harceleT:0,champsMenaces:new Map(),axe:{x:0,y:0},champLointain:null});
}
function dpsContre(Da,Db){
const air=!!Db.aerien;
if(air?!Da.air:!Da.sol)return 0;
if(Da.pasAvion&&(Db.avion||Db.forme==='vaisseauMere'))return 0;
const W=(Da.armeSol||Da.armeAir)?(air?Da.armeAir:Da.armeSol):Da;
if(!W)return 0;
const arme=W.arme||Da.arme,ligne=EFFICACITE[arme],blind=Db.blindage||'batiment';
const k=ligne&&typeof ligne[blind]==='number'?ligne[blind]:1;
let d=(W.degats||0)*(W.salve||Da.salve||1) / (W.cadence||Da.cadence||1)*k;
if(W.bonusHelico&&blind==='helico')d*=W.bonusHelico;
if(Da.avion)d /=3;
return d;
}
function valeurCombat(e){
if(e.est==='batiment')return e.def.arme&&!e.enCours?(e.def.cout||400)+e.pvMax*0.4:0;
if(!e.def.arme||e.def.ouvrier)return 0;
const v=Math.max(30,e.def.cout||0)*(0.35+0.65*e.pv/e.pvMax);
return e.def.avion?v*0.5:v;
}
function cleCase(x,y){return Math.floor(x/ULTRA.CASE)+Math.floor(y/ULTRA.CASE)*1000;}
function voisinsUltra(A,x,y,r,fn){
const c0=Math.floor((x-r)/ULTRA.CASE),c1=Math.floor((x+r)/ULTRA.CASE);
const l0=Math.floor((y-r)/ULTRA.CASE),l1=Math.floor((y+r)/ULTRA.CASE);
for(let l=l0;l<=l1;l++)for(let c=c0;c<=c1;c++){
const liste=A.grille.get(c+l*1000);if(!liste)continue;
for(const e of liste)if(!e.mort&&Math.hypot(e.x-x,e.y-y)<=r)fn(e);
}
}
function forceEnnemie(A,x,y,r){let s=0;voisinsUltra(A,x,y,r,e=>{s+=valeurCombat(e);});return s;}
function barycentre(liste){
let x=0,y=0;for(const u of liste){x+=u.x;y+=u.y;}
return liste.length?{x:x/liste.length,y:y/liste.length}:null;
}
function analyserUltra(id,S,bats,uns){
const A={ennemis:{},grille:new Map(),zones:[],cibles:new Map(),appareils:0,aaEnnemie:0,dcaEnnemie:0,mesAppareils:0};
for(const e of ents){
if(e.mort||e.demo||galerieFermee(e)||e.camp==='N'||!hostile(id,e.camp))continue;
if(e.camp==='Z'&&baseFinie())continue;
const K=A.ennemis[e.camp]||(A.ennemis[e.camp]={camp:e.camp,armee:[],bats:[],eco:[],valeur:0});
if(e.est==='batiment'&&!estAnnexe(e))K.bats.push(e);
else if(e.def.collecteur||e.def.ouvrier)K.eco.push(e);
else if(e.def.arme){K.armee.push(e);K.valeur+=valeurCombat(e);}
if(e.est==='unite'&&e.def.aerien&&!e.def.bombardier&&e.def.forme!=='vaisseauMere')A.appareils++;
if(e.def.arme&&e.def.air&&!e.def.avion&&!e.def.pasAvion)A.aaEnnemie+=e.def.arme==='aa'?3:1;
if(e.def.arme==='aa'&&!horsJoueurs(e.camp))A.dcaEnnemie++;
const cout=Math.max(30,e.def.cout||(e.est==='batiment'?600:200));
const poids=e.est==='batiment'?(e.def.arme?cout:cout*0.25):(e.def.arme||e.def.collecteur?cout:0);
if(poids){const k=(e.est==='batiment'?'b:':'')+e.type,c=A.cibles.get(k);if(c)c.poids+=poids;else A.cibles.set(k,{def:e.def,poids});}
const k=cleCase(e.x,e.y),l=A.grille.get(k);if(l)l.push(e);else A.grille.set(k,[e]);
}
for(const K of Object.values(A.ennemis)){
const F=camps[K.camp]&&FACTIONS[camps[K.camp].faction];
if(F&&F.iaVehicules)for(const t of F.iaVehicules.concat(F.iaInfanterie||[])){
const c=A.cibles.get(t);if(c)c.poids+=60;else A.cibles.set(t,{def:UNITES[t],poids:60});
}
}
if(!A.cibles.size&&treveEnVigueur(id))for(const k of membresTreve()){
const F=FACTIONS[camps[k].faction];
for(const t of(F.iaVehicules||[]).concat(F.iaInfanterie||[])){const c=A.cibles.get(t);if(c)c.poids+=60;else A.cibles.set(t,{def:UNITES[t],poids:60});}
}
for(const u of uns)if(u.def.aerien&&!u.def.bombardier)A.mesAppareils++;
A.plusForte=0;A.approche=0;
for(const K of Object.values(A.ennemis)){
if(!horsJoueurs(K.camp))A.plusForte=Math.max(A.plusForte,K.valeur);
for(const e of K.armee)if(!(e.def.avion&&enVol(e))&&bats.some(b=>dist(b,e)<ULTRA.APPROCHE))A.approche+=valeurCombat(e);
}
S.plusForteRef=Math.max(A.plusForte,(S.plusForteRef||0)*0.99);
const debord={frappe:0,essaim:50,marteau:80};
for(const f of effets){
if(f.type==='marqueur'&&f.pouvoir&&f.camp&&f.camp!==id&&!allies(id,f.camp))A.zones.push({x:f.x,y:f.y,r:f.r+(f.pouvoir in debord?debord[f.pouvoir]:80)+15});
else if(f.type==='chargeSol')A.zones.push({x:f.x,y:f.y,r:f.rayon+15});
}
S.analyse=A;
return A;
}
function collecteursUltra(id,bats){
const depots=bats.filter(b=>b.def.depot&&!b.enCours);
let n=0;
for(const nd of noeuds)if(nd.reste>0&&depots.some(d=>dist(d,nd)<1500))n++;
const plafond=popMax>=60?7:popMax>=40?5:4;
const S=etatUltra(id);
if(S.rampeT===undefined){S.rampeT=temps;S.rampe=4;}
if(expansionUltra(id)){if(temps-S.rampeT>=90){S.rampe++;S.rampeT=temps;}}
else S.rampeT=Math.max(S.rampeT,temps-60);
const rampe=S.rampe;
const actuels=ents.filter(e=>e.camp===id&&!e.mort&&e.def.collecteur).length;
const voulu=Math.max(3,Math.min(plafond,n+2,rampe));
if(treveUltra()&&(S.antiAirTreve||0)<4)return Math.min(voulu,Math.max(2,actuels));
const blindes=camps[id].faction!=='karsk'?2:ents.filter(e=>e.camp===id&&!e.mort&&e.est==='unite'&&e.def.arme&&e.def.sol&&!e.def.aerien&&e.def.forme!=='infanterie'&&!e.def.repare).length;
if(temps<300&&blindes<2)return Math.min(voulu,3);
return S.menace>0?Math.min(voulu,Math.max(3,actuels)):voulu;
}
function planUltra(id,F,bats,menaceAir){
const S=etatUltra(id);
const riche=S.domine||camps[id].reserves>1500;
const expansion=expansionUltra(id),A=S.analyse;
const plan=['caserne','usine'];
if(treveUltra()){
const defAir=F.defense&&BATIMENTS[F.defense]&&BATIMENTS[F.defense].air;
if(defAir)plan.push(F.defense);
plan.push('batterie');
if(defAir)plan.push(F.defense);
plan.push('batterie','batterie');
return plan;
}
if(F.special&&(F.special!=='depot'||expansion))plan.push(F.special);
if(menaceAir||vaisseauMere())plan.push('batterie');
if(!riche&&temps<=600&&aviationUltra(id))plan.push('aeroport');
if(riche||temps>600)plan.push('aeroport','usine',F.defense,'caserne',F.special,'batterie');
S.champLointain=null;
if(expansion&&autorise('batiments','depot')){
const depots=bats.filter(b=>b.def.depot),qg=bats.find(b=>b.type==='qg')||bats[0];
let best=null,bd=Infinity;
for(const nd of noeuds){
if(nd.reste<600||depots.some(d=>dist(d,nd)<450))continue;
const d=dist(qg,nd);
if(d>1800||d>=bd)continue;
if(S.analyse&&forceEnnemie(S.analyse,nd.x,nd.y,500)>300)continue;
if(S.analyse&&Object.values(S.analyse.ennemis).some(K=>K.bats.some(b=>dist(b,nd)<d*1.25)))continue;
bd=d;best=nd;
}
if(best){
S.champLointain=best;
const voulus=Math.min(3,bats.filter(b=>b.type==='depot').length+1);
for(let k=plan.filter(t=>t==='depot').length;k<voulus;k++)plan.splice(3,0,'depot');
}
}
return plan;
}
function ouvriersUltra(id){
const S=etatUltra(id);
if(treveUltra())return 2;
if(S.menace>0)return 1;
return expansionUltra(id)?ULTRA.OUVRIERS+1:ULTRA.OUVRIERS;
}
function batimentPermisUltra(id,type,bats){
const S=etatUltra(id),A=S.analyse;
if(!(S.menace>0))return true;
if((type==='caserne'||type==='usine')&&!bats.some(b=>b.type===type))return true;
if(treveUltra()&&BATIMENTS[type]&&BATIMENTS[type].air)return true;
return type==='batterie'&&(!!vaisseauMere()||!!(A&&A.appareils));
}
function centreChantierUltra(id,type,defaut){
const S=etatUltra(id),F=faction(id);
if(BATIMENTS[type]&&BATIMENTS[type].galerie)return centreGalerieIA(id,defaut);
if(type==='depot'&&S.champLointain){
const n=S.champLointain,dx=defaut.x-n.x,dy=defaut.y-n.y,d=Math.hypot(dx,dy)||1;
return{x:n.x+dx/d*120,y:n.y+dy/d*120};
}
if(type===F.defense||type==='batterie'){
let ax=S.axe.x,ay=S.axe.y;
if(Math.hypot(ax,ay)<1){
const e=cibleVague(defaut,id);if(e){ax=e.x-defaut.x;ay=e.y-defaut.y;}
}
const d=Math.hypot(ax,ay)||1;
journalUltra(id,'défense fixe '+type+' sur l’axe ('+Math.round(ax/d*100)/100+', '+Math.round(ay/d*100)/100+')');
return{x:defaut.x+ax/d*220,y:defaut.y+ay/d*220};
}
return defaut;
}
function avionUtileUltra(id,urgent,armee){
const A=etatUltra(id).analyse;
if(urgent)return true;
if(!A||etatUltra(id).menace>0)return false;
return armee.length>=6&&aviationUltra(id);
}
function noteProductionUltra(t,cibles,mesCouts,total){
const D=UNITES[t];
let off=0,men=0;
for(const{def:Db,poids}of cibles.values()){
off+=poids*dpsContre(D,Db) / Math.max(1,Db.pv||1000);
men+=poids / Math.max(30,Db.cout||300)*dpsContre(Db,D) / D.pv;
}
const part=(mesCouts[t]||0) / Math.max(1,total);
return off*(1+(D.portee||150)/700) / (D.cout*(men+ULTRA.SURVIE)) / (1+4*part*part);
}
function productionUltra(C,F,bats,armee,gardeC,reserveMin,epargne,airB){
const id=C.id,A=etatUltra(id).analyse;
if(!A)return;
const mesCouts={},nb={};let total=0,veh=0,inf=0;
const compter=t=>{const D=UNITES[t];if(!D)return;mesCouts[t]=(mesCouts[t]||0)+D.cout;nb[t]=(nb[t]||0)+1;total+=D.cout;};
for(const u of armee){
compter(u.type);
if(u.def.arme&&u.def.forme!=='infanterie')veh++;
if(u.def.arme&&u.def.forme==='infanterie')inf++;
}
for(const b of bats)for(const t of b.file)compter(t);
if(treveUltra()){productionTreveUltra(C,F,bats,armee,gardeC);return;}
const[repInf,repVeh]=(F.reparateurs||[]).map(t=>t&&autorise('unites',t)?t:null);
const mesDCA=nb[F.antiair]||0;
const vm=vaisseauMere();
const dcaManque=F.antiair&&autorise('unites',F.antiair)&&A.appareils>0&&mesDCA<Math.min(4,Math.ceil(A.appareils/2));
const dcaAir=!!airB&&!!F.antiair&&autorise('unites',F.antiair)&&dcaAirPermiseIA(id,airB,armee,mesDCA,F);
const offres=[];
for(const b of bats){
if(b.enCours||b.file.length>=1)continue;
let liste;
if(b.type==='caserne'||b.type==='usine')liste=(F.production[b.type]||[]).filter(t=>UNITES[t]&&!UNITES[t].collecteur&&!UNITES[t].ouvrier&&!UNITES[t].avion);
else if(b.def.aeroport&&!helicosPlein(b)&&armee.length>=4&&aviationUltra(id))liste=(F.helicos||[]).slice();
else continue;
let best=null,bs=0;
for(const t of liste){
if(!autorise('unites',t))continue;
let s;
if(t===repVeh)s=veh>=3&&(nb[t]||0)<Math.min(2,1+Math.floor(veh/5))?1e6:0;
else if(t===repInf)s=inf>=5&&(nb[t]||0)<Math.min(2,1+Math.floor(inf/7))?1e6:0;
else if(t===F.antiair&&dcaAir)s=1e5;
else if(t===F.antiair&&!A.appareils&&!vm)s=0;
else if(t===F.antiair&&(dcaManque||(vm&&mesDCA<3)))s=1e5;
else s=noteProductionUltra(t,A.cibles,mesCouts,total);
if(s>bs){bs=s;best=t;}
}
if(best)offres.push({b,t:best,s:bs});
}
const S=etatUltra(id);
let monArmee=0;for(const u of armee)monArmee+=valeurCombat(u);
let plusForte=0;for(const K of Object.values(A.ennemis))if(!horsJoueurs(K.camp))plusForte=Math.max(plusForte,K.valeur);
const sansUsine=!bats.some(b=>b.type==='usine');
const urgence=(S.menace>0&&!(sansUsine&&(monArmee>=700||vm)))||monArmee<300||(!sansUsine&&monArmee<600+plusForte*0.5);
S.monArmee=monArmee;
const rang=o=>o.s>=1e6?(S.menace>0?2:0):o.s>=1e5||o.b.def.aeroport?0:1;
offres.sort((a,c)=>rang(a)-rang(c)||c.s-a.s);
const besoin=etatIA(id).besoin;
const coeur=besoin&&(((besoin==='caserne'||besoin==='usine')&&!bats.some(b=>b.type===besoin))||(besoin==='depot'&&S.champLointain)
||(besoin==='aeroport'&&!bats.some(b=>b.def.aeroport)&&aviationUltra(id))
||!!BATIMENTS[besoin].galerie);
const domine=monArmee>=plusForte*1.2+800;
S.domine=domine;
let resBat=besoin&&!coeur&&!domine?Math.max(0,reserveMin-BATIMENTS[besoin].cout):reserveMin;
const dtE=S.epBatT==null?0:Math.min(2,Math.max(0,temps-S.epBatT));
S.epBatT=temps;
if(lotIA(id)&&besoin&&!coeur&&!domine&&temps>LOT_IA.apresUltra){
if(!(S.menace>0))S.epBat=Math.min(BATIMENTS[besoin].cout,(S.epBat||0)+LOT_IA.epargneUltra*dtE,Math.max(0,C.reserves-gardeC));
resBat+=S.epBat||0;
}else S.epBat=0;
const usineAttendue=besoin==='usine'&&sansUsine&&bats.some(b=>b.type==='caserne'&&!b.enCours)
&&!(S.menace>0&&!vm&&monArmee<300);
const seuil=usineAttendue?Math.max(reserveMin,BATIMENTS.usine.cout):urgence?gardeC:resBat+(armee.length>=8&&domine?epargne:0);
for(const o of offres){
if(C.reserves-UNITES[o.t].cout<(dcaAir&&o.t===F.antiair?Math.min(seuil,gardeDefenseAirIA(id,airB,mesDCA,gardeC)):o.s>=1e5&&o.s<1e6?Math.min(gardeC,seuil):seuil)){if(S.menace>0&&rang(o)===2)continue;break;}
if(commander(o.b,o.t)){compter(o.t);journalUltra(id,'produit '+o.t+' ('+o.b.type+', note '+(o.s>=1e5?'besoin':o.s.toFixed(3))+')');}
}
journalReposUltra(id,S,bats,offres,seuil,C.reserves);
}
function journalReposUltra(id,S,bats,offres,seuil,reserves){
if(typeof window==='undefined'||!window.JOURNAL_ULTRA||!(S.menace>0)||temps-(S.reposT||-99)<5)return;
const u=bats.find(b=>b.type==='usine'&&!b.enCours&&!b.file.length);
if(!u)return;
S.reposT=temps;
const o=offres.find(x=>x.b===u),cout=o?UNITES[o.t].cout:0;
journalUltra(id,'usine au repos sous la menace : réserves '+Math.round(reserves)+(o?', offre '+o.t+' ('+cout+'), seuil '+Math.round(seuil)+
(reserves-cout<seuil?' : manque d’argent':' : payable, non achetée'):', aucune offre : défaut de décision'));
}
function productionTreveUltra(C,F,bats,armee,gardeC){
const id=C.id,S=etatUltra(id),besoin=etatIA(id).besoin;
let monArmee=0;for(const u of armee)monArmee+=valeurCombat(u);
S.monArmee=monArmee;S.domine=false;
const enFile=t=>bats.reduce((n,b)=>n+b.file.filter(x=>x===t).length,0);
const antiAir=armee.filter(u=>u.def.arme&&u.def.air&&!u.def.avion).length
+bats.reduce((n,b)=>n+b.file.filter(t=>UNITES[t]&&UNITES[t].air).length,0);
S.antiAirTreve=antiAir;
const dard=UNITES.dard,sansUsine=!bats.some(b=>b.type==='usine'&&!b.enCours);
const dca=F.antiair&&autorise('unites',F.antiair)?F.antiair:null;
const nDCA=armee.filter(u=>u.type===dca).length+(dca?enFile(dca):0);
const offres=[];
for(const b of bats){
if(b.enCours||b.file.length>=1)continue;
if(b.type==='usine'&&dca&&nDCA<8){offres.push({b,t:dca,rang:0});continue;}
if(b.type!=='caserne'&&b.type!=='usine')continue;
let best=null,bs=0;
for(const t of F.production[b.type]||[]){
const D=UNITES[t];
if(!D||!D.air||D.collecteur||D.ouvrier||D.avion||!autorise('unites',t))continue;
const s=dpsContre(D,dard) / D.cout;
if(s>bs){bs=s;best=t;}
}
if(best)offres.push({b,t:best,rang:1});
}
offres.sort((a,c)=>a.rang-c.rang);
for(const o of offres){
let seuil=gardeC;
if(o.rang===1){
if(sansUsine&&antiAir>=3)seuil=Math.max(seuil,BATIMENTS.usine.cout);
else if(!sansUsine&&dca&&nDCA<8&&antiAir>=1)seuil=Math.max(seuil,UNITES[dca].cout);
else if(besoin&&antiAir>=6)seuil=Math.max(seuil,BATIMENTS[besoin].cout);
if(antiAir>=14)continue;
}
if(C.reserves-UNITES[o.t].cout<seuil)continue;
if(commander(o.b,o.t))journalUltra(id,'trêve : produit '+o.t+' ('+antiAir+' unités antiaériennes)');
}
journalReposUltra(id,S,bats,offres,gardeC,C.reserves);
}
function majUltra(id,ia,ctx){
const S=etatUltra(id),A=S.analyse,{C,bats,armee,avions}=ctx;
for(const u of avions)if(u.phase==='vol'&&u.pv<u.pvMax*0.5&&(!u.ordre||u.ordre.type!=='rentrer')){u.ordre={type:'rentrer'};u.cible=null;u.attente=null;}
const menacesSol=[];
for(const K of Object.values(A.ennemis))for(const e of K.armee)
if(!(e.def.avion&&enVol(e))&&bats.some(b=>dist(b,e)<550))menacesSol.push(e);
majIAAviation(id,bats,avions,menacesSol);
const combattants=armee.filter(u=>u.def.arme),reparateurs=armee.filter(u=>u.def.repare);
const vm=alliance?vaisseauMere():null;
let libres=combattants;
if(vm){
const contre=[];
const legeres=combattants.filter(u=>peutCibler(u,vm)&&efficacite(u.def.arme,vm)>0&&efficacite(u.def.arme,vm)<0.4).length;
const surNous=vm.campVise===id&&bats.some(b=>dist(b,vm)<700)&&legeres>=6;
for(const u of combattants){
if(!peutCibler(u,vm)||efficacite(u.def.arme,vm)<=0){if(!u.def.air)eloignerDuVaisseauUltra(u,vm);continue;}
if(efficacite(u.def.arme,vm)<0.4&&!(surNous&&dist(u,vm)<650)){
if(u.ordre&&u.ordre.type==='attaquer'&&u.ordre.cible===vm){u.ordre=null;u.cible=null;}
eloignerDuVaisseauUltra(u,vm);
continue;
}
contre.push(u);
if(u.ordre&&u.ordre.type==='aller')continue;
if(!(u.ordre&&u.ordre.type==='attaquer'&&u.ordre.cible===vm)){u.ordre={type:'attaquer',cible:vm};u.chemin=null;}
}
for(const u of avions){
const D=u.def;
if(D.armeAir&&u.phase==='sol'&&!u.ordre&&u.munitions>=D.munitions&&u.pv>=u.pvMax*0.66&&peutCibler(u,vm)&&!armesCoupees(u))u.ordre={type:'attaquer',cible:vm};
}
libres=combattants.filter(u=>!contre.includes(u));
S.phase='regroupe';
if(!S.treve){
S.treve=true;journalUltra(id,'trêve : '+contre.length+' unités antiaériennes sur le vaisseau, le reste garde la base');
S.harcelement=null;S.harceleT=temps+ULTRA.HARCELEMENT_REPOS;
for(const u of combattants)if(u.ultra==='harcelement'||u.ultra==='diversion'||u.ultra==='assaut'){u.ultra=null;if(!contre.includes(u)){u.ordre=null;u.cible=null;}}
}
}
if(vm){
esquiverZonesUltra(ctx.uns.filter(u=>u.def.collecteur||u.def.ouvrier),A.zones);
for(const n of noeuds)if(n.reste>0&&dist(n,vm)<650)S.champsMenaces.set(n,temps+6);
}
esquiverZonesUltra(armee,A.zones);
if(ctx.gardeAir&&ctx.gardeAir.size)esquiverZonesUltra([...ctx.gardeAir],A.zones);
libres=replierBlessesUltra(id,S,libres,reparateurs,ctx);
libres=defendreUltra(id,S,A,ctx,libres);
degagerCollecteursUltra(id,S,ctx);
libres=gardesChampUltra(id,S,ctx,libres,!!vm);
if(!vm){
libres=harcelerUltra(id,S,A,ctx,libres);
attaquerUltra(id,S,A,ctx,libres);
}else for(const u of libres)if(!u.ordre&&!u.cible&&dist(u,ctx.rassemblement)>220)
u.ordre={type:'aller',x:ctx.rassemblement.x+(Math.random()-.5)*160,y:ctx.rassemblement.y+(Math.random()-.5)*160};
combattreUltra(id,S,A,combattants);
soutenirUltra(id,S,reparateurs,ctx);
if(galeriesActives())riposteGalerieIA(id,C,bats);
pouvoirsUltra(C,S,A,ctx);
if(galeriesActives())tirGalerieIA(id,bats);
}
function eloignerDuVaisseauUltra(u,vm){
if(u.mort||enVol(u))return;
const dx=u.x-vm.x,dy=u.y-vm.y,d=Math.hypot(dx,dy);
if(d>600||(u.ordre&&u.ordre.type==='aller'&&Math.hypot(u.ordre.x-vm.x,u.ordre.y-vm.y)>600))return;
const k=700/(d||1),p=pointLibre(vm.x+(d?dx:1)*k,vm.y+dy*k);
u.ordre={type:'aller',x:p.x,y:p.y};u.cible=null;u.chemin=null;
if(u.def.collecteur)u.ultraDetour=temps;
}
function esquiverZonesUltra(unites,zones){
if(!zones.length)return;
for(const u of unites){
if(u.mort||enVol(u))continue;
for(const z of zones){
const dx=u.x-z.x,dy=u.y-z.y,d=Math.hypot(dx,dy);
if(d>z.r+10)continue;
const k=(z.r+40)/(d||1),p=pointLibre(z.x+(d?dx:1)*k,z.y+dy*k);
u.ordre={type:'aller',x:p.x,y:p.y};u.cible=null;u.chemin=null;u.ultraEsquive=temps;
break;
}
}
}
function replierBlessesUltra(id,S,combattants,reparateurs,ctx){
const karsk=ctx.C.faction==='karsk';
const reste=[];
for(const u of combattants){
if(u.ultraRepli){
if(u.ultraRecule){
if(S.phase!=='assaut'||u.pv>=u.pvMax*ULTRA.REPRISE_PV){u.ultraRepli=0;u.ultraRecule=false;u.ordre=null;}
else continue;
}else if(u.pv>=u.pvMax*ULTRA.REPRISE_PV||temps-u.ultraRepli>ULTRA.REPLI_MAX){u.ultraRepli=0;u.ordre=null;}
else continue;
}
if(u.pv<u.pvMax*ULTRA.REPLI_PV&&u.def.forme!=='antiair'){
const genre=u.def.forme==='infanterie'?'infanterie':'vehicules';
const rep=plusProche(u,reparateurs.filter(r=>r.def.soigne===genre));
const abri=rep||(karsk?depotProche(u):null);
const loin=!!abri&&lotIA(id)&&LOT_IA.blesses&&u.ultra==='assaut'&&S.phase==='assaut'&&dist(u,abri)>LOT_IA.abriLoin;
if(loin&&LOT_IA.blesses==='recule'&&S.marche&&temps-S.marche.t<2){
const M=S.marche,p=pointLibre(M.x-M.fx*LOT_IA.reculBlesse,M.y-M.fy*LOT_IA.reculBlesse);
u.ultraRepli=temps;u.ultraRecule=true;u.cible=null;u.chemin=null;
u.ordre=Math.hypot(p.x-u.x,p.y-u.y)>120?{type:'aller',x:p.x,y:p.y}:null;
journalUltra(id,'repli de '+u.type+' ('+Math.round(u.pv)+' PV) derrière le groupe');
continue;
}else if(loin){reste.push(u);continue;}
if(abri&&dist(u,abri)>120){
u.ultraRepli=temps;u.cible=null;u.chemin=null;
const p=pointLibre(abri.x+(Math.random()-.5)*60,abri.y+(Math.random()-.5)*60);
u.ordre={type:'aller',x:p.x,y:p.y};
journalUltra(id,'repli de '+u.type+' ('+Math.round(u.pv)+' PV) vers '+(rep?rep.type:'le dépôt'));
continue;
}
}
reste.push(u);
}
return reste;
}
function degagerCollecteursUltra(id,S,ctx){
for(const c of ctx.uns){
if(!c.def.collecteur||c.mort)continue;
const o=c.ordre;
if(!o||o.type!=='recolter'||c.travaille){c.ultraImmobile=null;continue;}
const r=c.ultraImmobile;
if(!r||Math.hypot(c.x-r.x,c.y-r.y)>8){c.ultraImmobile={x:c.x,y:c.y,t:temps};continue;}
const duree=temps-r.t;
if(o.noeud&&dist(c,o.noeud)<120)continue;
if(o.retour){const d=depotProche(c);if(d&&distBord(c,d)<150)continue;}
if(!o.retour&&duree>=ULTRA.COLLECTEUR_CEDE){
if(o.noeud&&temps-(c.ultraCedeT||-999)<90)S.champsMenaces.set(o.noeud,temps+ULTRA.CHAMP_ENCOMBRE);
c.ultraCedeT=temps;
const d=depotProche(c);
if(!d){c.ordre=null;c.chemin=null;}
else{
const dx=c.x-d.x,dy=c.y-d.y,dd=Math.hypot(dx,dy)||1,k=(d.rayon||60)+50;
const p=pointLibre(d.x+dx/dd*k,d.y+dy/dd*k);
c.ordre={type:'aller',x:p.x,y:p.y};c.chemin=null;c.ultraDetour=temps;
}
c.ultraImmobile=null;
journalUltra(id,'collecteur coincé (vide) : il cède le passage');
}else if(o.retour&&duree>=ULTRA.COLLECTEUR_RECULE){
const n=o.noeud||noeudProche(c);
if(n){
const dx=n.x-c.x,dy=n.y-c.y,dd=Math.hypot(dx,dy)||1,k=Math.min(160,dd);
const p=pointLibre(c.x+dx/dd*k,c.y+dy/dd*k);
c.ordre={type:'aller',x:p.x,y:p.y};c.chemin=null;c.ultraDetour=temps;
journalUltra(id,'collecteur coincé (plein) : il recule vers son champ');
}
c.ultraImmobile=null;
}
}
}
function plusProche(u,liste){let best=null,bd=Infinity;for(const e of liste){const d=dist(u,e);if(d<bd){bd=d;best=e;}}return best;}
function defendreUltra(id,S,A,ctx,libres){
const proteges=ctx.bats,collecteurs=ctx.uns.filter(u=>u.def.collecteur);
const intrus=[];
for(const K of Object.values(A.ennemis))for(const e of K.armee.concat(K.eco)){
if(e.def.avion&&enVol(e))continue;
if(e.def.forme==='vaisseauMere'&&alliance)continue;
if(!e.def.arme&&!proteges.some(b=>dist(b,e)<250))continue;
let pres=proteges.some(b=>dist(b,e)<ULTRA.RAYON_BASE);
if(!pres&&e.def.arme)pres=collecteurs.some(c=>dist(c,e)<ULTRA.RAYON_COLLECTEUR);
if(pres)intrus.push(e);
}
const intrusAllies=[];
if(!intrus.length){
const batsAllies=ents.filter(b=>b.est==='batiment'&&!b.mort&&b.camp!==id&&allies(id,b.camp)&&!estAnnexe(b));
if(batsAllies.length)for(const K of Object.values(A.ennemis))for(const e of K.armee)
if(!(e.def.avion&&enVol(e))&&batsAllies.some(b=>dist(b,e)<550))intrusAllies.push(e);
}
for(const c of collecteurs){
const m=intrus.find(e=>e.def.arme&&dist(c,e)<320);
if(!m){
if(c.ultraDetour&&c.ordre&&c.ordre.type==='aller'&&temps-c.ultraDetour>12){c.ordre=null;c.chemin=null;c.ultraDetour=0;}
continue;
}
const n=noeudProche(c);if(n&&dist(c,n)<200){S.champsMenaces.set(n,temps+ULTRA.CHAMP_MENACE);S.champHarcele={n,t:temps};}
const d=depotProche(c);
if(d&&dist(c,d)>150&&!(c.ordre&&c.ordre.type==='aller')){
const dx=c.x-d.x,dy=c.y-d.y,dd=Math.hypot(dx,dy)||1,k=(d.rayon||60)+50;
const p=pointLibre(d.x+dx/dd*k,d.y+dy/dd*k);
c.ordre={type:'aller',x:p.x,y:p.y};c.chemin=null;c.ultraDetour=temps;
journalUltra(id,'collecteur détourné (menace '+m.type+')');
}
}
const tous=intrus.length?intrus:intrusAllies;
if(!tous.length){S.menace=0;return libres;}
const groupes=[],vu=new Set();
for(const m of tous){
if(vu.has(m))continue;
const membres=[m];vu.add(m);
for(let k=0;k<membres.length;k++)for(const n of tous)if(!vu.has(n)&&dist(membres[k],n)<ULTRA.GROUPE_MENACE){vu.add(n);membres.push(n);}
let force=0;for(const e of membres)force+=Math.max(80,valeurCombat(e));
groupes.push({membres,force,tete:barycentre(membres)});
}
groupes.sort((a,c)=>c.force-a.force);
let total=0;for(const u of libres)total+=valeurCombat(u);
const menaceTotale=groupes.reduce((s,g)=>s+g.force,0);
S.menace=intrus.length?menaceTotale:0;
if(intrus.length&&ctx.centre){
const g=groupes[0],dx=g.tete.x-ctx.centre.x,dy=g.tete.y-ctx.centre.y,d=Math.hypot(dx,dy)||1;
S.axe.x=S.axe.x*0.9+dx/d;S.axe.y=S.axe.y*0.9+dy/d;
}
const lot=lotIA(id);
let maison=0;
if(lot)for(const u of libres)if(u.ultra!=='assaut'&&proteges.some(b=>dist(b,u)<700))maison+=valeurCombat(u);
const rappelPermis=force=>!lot||(force>=LOT_IA.menaceMin&&maison<LOT_IA.rappel*force);
if(intrus.length&&menaceTotale>total*0.5&&S.phase!=='regroupe'&&rappelPermis(menaceTotale)){
journalUltra(id,'assaut abandonné : base menacée ('+Math.round(menaceTotale)+' contre '+Math.round(total)+')');
S.phase='regroupe';
for(const u of libres)if(u.ultra==='assaut')u.ultra=null;
}
const pris=new Set();
for(const g of groupes){
const besoin=ULTRA.DEFENSE_PROPORTION*g.force*(intrus.length?1:0.8);
const surBase=g.membres.some(e=>proteges.some(b=>dist(b,e)<ULTRA.RAYON_BASE));
const cand=libres.filter(u=>!pris.has(u)&&u.ultra!=='harcelement'&&u.ultra!=='diversion'
&&(u.ultra!=='garde'||dist(u,g.tete)<700)&&g.membres.some(m=>peutCibler(u,m)&&efficacite(u.def.arme,m)>0))
.map(u=>({u,d:dist(u,g.tete)+(u.ultra==='assaut'?1500:0)})).sort((a,c)=>a.d-c.d);
let engage=0;
for(const{u,d}of cand){
if(engage>=besoin)break;
if(u.ultra==='assaut'&&(!intrus.length||d-1500>1400||!rappelPermis(g.force)))continue;
if(!intrus.length&&d>2000)continue;
if(intrus.length&&!surBase&&d>1100)continue;
pris.add(u);engage+=valeurCombat(u);
if(u.ultra==='assaut')u.ultra=null;
if(lot&&LOT_IA.posteDefense&&u.ultraPoste&&temps-u.ultraPoste.t<=ULTRA.POSTE_MAX+2)continue;
if(!u.cible||!g.membres.includes(u.cible))
if(!u.ordre||u.ordre.type!=='attaqueDeplacement'||Math.hypot(u.ordre.x-g.tete.x,u.ordre.y-g.tete.y)>120){
u.ordre={type:'attaqueDeplacement',x:g.tete.x,y:g.tete.y};u.chemin=null;
}
}
if(engage&&temps-(S.journalDefenseT||-99)>5)S.journalDefenseT=temps,journalUltra(id,'défense : '+Math.round(engage)+' engagés contre une menace de '+Math.round(g.force)+(intrus.length?'':' (base alliée)'));
}
return libres.filter(u=>!pris.has(u));
}
function gardesChampUltra(id,S,ctx,libres,treve){
const H=S.champHarcele;
const actif=!treve&&H&&H.n.reste>0&&temps-H.t<ULTRA.GARDE_MEMOIRE&&libres.length>=6;
if(!actif){for(const u of libres)if(u.ultra==='garde')u.ultra=null;return libres;}
const gardes=libres.filter(u=>u.ultra==='garde');
if(gardes.length<ULTRA.GARDES_CHAMP){
const cand=libres.filter(u=>!u.ultra&&u.def.sol&&u.def.forme!=='antiair'&&!u.def.repare&&(u.def.vitesse>=115||u.def.portee>=300))
.sort((a,c)=>dist(a,H.n)-dist(c,H.n));
for(const u of cand.slice(0,ULTRA.GARDES_CHAMP-gardes.length)){u.ultra='garde';gardes.push(u);journalUltra(id,'garde de champ : '+u.type);}
}
const d=depotProche({x:H.n.x,y:H.n.y,camp:id})||ctx.centre;
const p=d?{x:H.n.x+(d.x-H.n.x)*0.3,y:H.n.y+(d.y-H.n.y)*0.3}:H.n;
for(const u of gardes)if(!u.cible&&dist(u,p)>160&&(!u.ordre||Math.hypot(u.ordre.x-p.x,u.ordre.y-p.y)>120)){
const q=pointLibre(p.x+(Math.random()-.5)*100,p.y+(Math.random()-.5)*100);
u.ordre={type:'attaqueDeplacement',x:q.x,y:q.y};u.chemin=null;
}
return libres.filter(u=>u.ultra!=='garde');
}
function harcelerUltra(id,S,A,ctx,libres){
const H=S.harcelement;
if(H){
const membres=libres.filter(u=>H.ids.has(u.id));
if(!membres.length||temps-H.t0>100){S.harcelement=null;S.harceleT=temps+ULTRA.HARCELEMENT_REPOS;for(const u of membres)u.ultra=null;}
else{
const c=barycentre(membres);
let mien=0;for(const u of membres)mien+=valeurCombat(u);
if(forceEnnemie(A,c.x,c.y,450)>mien*0.9){
journalUltra(id,'harcèlement : repli devant une force supérieure');
for(const u of membres){u.ultra=null;u.cible=null;u.ordre={type:'aller',x:ctx.rassemblement.x,y:ctx.rassemblement.y};u.chemin=null;u.ultraLibereT=temps;}
S.harcelement=null;S.harceleT=temps+ULTRA.HARCELEMENT_REPOS;
}else{
if(!H.cible||H.cible.mort||galerieFermee(H.cible)||enTreve(id,H.cible.camp)){H.cible=cibleHarcelement(id,A,c,mien);H.wp=null;if(!H.cible){for(const u of membres)u.ultra=null;S.harcelement=null;S.harceleT=temps+10;return libres;}}
if(H.wp&&Math.hypot(c.x-H.wp.x,c.y-H.wp.y)<150)H.wp=null;
for(const u of membres){
if(u.cible&&!u.cible.mort)continue;
const p=H.wp||H.cible;
if(!u.ordre||Math.hypot(u.ordre.x-p.x,u.ordre.y-p.y)>60){u.ordre={type:H.wp?'aller':'attaqueDeplacement',x:p.x,y:p.y};u.chemin=null;}
}
}
}
return libres.filter(u=>u.ultra!=='harcelement');
}
for(const u of libres)if(u.ultra==='harcelement')u.ultra=null;
if(temps<S.harceleT||libres.length<6||temps<100)return libres;
const rapides=libres.filter(u=>u.def.vitesse>=115&&u.def.sol&&u.def.forme!=='antiair'&&u.pv>u.pvMax*0.7&&u.ultra!=='assaut');
if(rapides.length<2)return libres;
const membres=rapides.sort((a,c)=>c.def.vitesse-a.def.vitesse).slice(0,ULTRA.HARCELEURS);
const c=barycentre(membres);let mien=0;for(const u of membres)mien+=valeurCombat(u);
const cible=cibleHarcelement(id,A,c,mien);
if(!cible){S.harceleT=temps+8;return libres;}
const mx=(c.x+cible.x)/2,my=(c.y+cible.y)/2,dx=cible.x-c.x,dy=cible.y-c.y,d=Math.hypot(dx,dy)||1;
let wp=null;
if(forceEnnemie(A,mx,my,450)>mien*0.4){
const cotes=[1,-1].map(s=>pointLibre(mx-dy/d*500*s,my+dx/d*500*s)).map(p=>({p,f:forceEnnemie(A,p.x,p.y,450)})).sort((a,b)=>a.f-b.f);
wp=cotes[0].p;
}
S.harcelement={ids:new Set(membres.map(u=>u.id)),cible,wp,t0:temps};
for(const u of membres){u.ultra='harcelement';u.ordre=null;}
journalUltra(id,'harcèlement : '+membres.map(u=>u.type).join(', ')+' vers '+cible.type+' de '+cible.camp+(wp?' par un détour':''));
return libres.filter(u=>u.ultra!=='harcelement');
}
function cibleHarcelement(id,A,depuis,mien){
let best=null,bs=0;
for(const K of Object.values(A.ennemis)){
if(horsJoueurs(K.camp))continue;
for(const e of K.eco.concat(K.bats)){
if(e.est==='batiment'&&e.def.arme)continue;
const danger=forceEnnemie(A,e.x,e.y,450);
if(danger>mien*0.5)continue;
const v=e.def.collecteur?900:e.def.ouvrier?300:e.def.aeroport||e.type==='depot'||e.type==='relais'?500:250;
const s=v / (400+dist(depuis,e));
if(s>bs){bs=s;best=e;}
}
}
return best;
}
function choisirObjectifUltra(id,S,A,depuis,minBesoin){
let best=null,bs=Infinity,mienne=0;
if(A.ennemis.Z)for(const e of ents)if(e.camp===id&&e.est==='unite'&&!e.mort&&!e.def.avion)mienne+=valeurCombat(e);
const versZ=!!A.ennemis.Z&&peutAssaillirHostile(id,mienne);
for(const K of Object.values(A.ennemis)){
if(K.camp==='Z'?!versZ||!K.bats.length:horsJoueurs(K.camp)||!enVie(K.camp)||!K.bats.length)continue;
let pression=0;
for(const o of campsEnJeu())if(o!==id&&allies(id,o)&&etatsIA[o]&&etatsIA[o].ultra&&etatsIA[o].ultra.phase==='assaut'&&etatsIA[o].ultra.campCible===K.camp)pression++;
const subi=camps[id].subi&&camps[id].subi[K.camp];
const riposte=subi&&temps-subi.t<90?400:0;
for(const b of K.bats){
const defense=forceEnnemie(A,b.x,b.y,550);
let retour=0;for(const e of K.armee)if(dist(e,b)<1200&&dist(e,b)>=550)retour+=valeurCombat(e);
const cle=K.camp==='Z'?(b.type==='centreIA'?600:b.type==='centrale'?150:0):b.def.aeroport||b.type==='usine'?300:b.type==='qg'?150:0;
let besoin=defense+retour;
if(S.echec&&temps-S.echec.t<ULTRA.ECHEC_MEMOIRE&&dist(b,S.echec)<900)besoin=Math.max(besoin,S.echec.ennemi);
const s=(minBesoin?besoin*2:besoin)+dist(depuis,b)*0.35-cle-pression*600-riposte;
if(s<bs){bs=s;best={b,camp:K.camp,besoin,pression};}
}
}
return best;
}
function forcesTeteUltra(id,A,enAssaut,cible){
const tete=cible?plusProche(cible,enAssaut):enAssaut[0];
const g=barycentre(enAssaut.filter(u=>dist(u,tete)<600))||tete;
let ami=0;
for(const e of ents)if(!e.mort&&e.est==='unite'&&e.def.arme&&!e.def.ouvrier&&!e.def.avion&&(e.camp===id||allies(id,e.camp))&&Math.hypot(e.x-g.x,e.y-g.y)<600)ami+=valeurCombat(e);
return{ami,ennemi:forceEnnemie(A,g.x,g.y,650),g};
}
function attaquerUltra(id,S,A,ctx,libres){
const R=ctx.rassemblement;
if((S.phase==='assaut'||S.phase==='diversion')&&S.campCible&&enTreve(id,S.campCible)){
for(const u of libres)if(u.ultra==='assaut'||u.ultra==='diversion'){u.ultra=null;u.ordre=null;u.chemin=null;}
S.cible=null;S.campCible=null;S.phase='regroupe';S.regroupeDepuis=temps;
journalUltra(id,'trêve : assaut abandonné');
}
for(const u of libres)if(u.ultra==='diversion'&&!u.ordre&&!u.cible)u.ultra=S.phase==='assaut'?'assaut':null;
if(S.phase==='regroupe')for(const u of libres)if(u.ultra==='assaut')u.ultra=null;
let total=0;for(const u of libres)total+=valeurCombat(u);
const enAssaut=libres.filter(u=>u.ultra==='assaut'),reserve=libres.filter(u=>u.ultra!=='assaut'&&u.ultra!=='diversion');
const auRassemblement=()=>{for(const u of reserve)if(u.ultra!=='assaut'&&!u.ordre&&!u.cible&&dist(u,R)>220)u.ordre={type:'aller',x:R.x+(Math.random()-.5)*160,y:R.y+(Math.random()-.5)*200};};
if(S.phase==='regroupe'){
auRassemblement();
if(temps<debutAssautsUltra(id))return;
if(temps<(S.regroupeJusqua||0))return;
if(temps-(S.regroupeDepuis||0)<40){
let loin=0;for(const u of libres)if(dist(u,R)>500)loin++;
if(loin>libres.length*0.3)return;
}
const plein=population[id]>=popMax-2;
const obj=choisirObjectifUltra(id,S,A,R,plein);
if(!obj)return;
const minimum=plein?800:Math.max(ULTRA.ASSAUT_PLANCHER,Math.min(ULTRA.ASSAUT_MIN,2*A.plusForte));
const marge=obj.pression?1.1:plein?0.8:ULTRA.ASSAUT_MARGE;
if(total<Math.max(minimum,marge*obj.besoin))return;
let enRoute=0;
for(const K of Object.values(A.ennemis)){
if(K.camp==='X')continue;
for(const e of K.armee){
if(e.def.avion&&enVol(e))continue;
let dn=Infinity;for(const b of ctx.bats)dn=Math.min(dn,dist(b,e));
if(dn>ULTRA.APPROCHE)continue;
let de=Infinity;for(const b of K.bats)de=Math.min(de,dist(b,e));
if(dn<de)enRoute+=valeurCombat(e);
}
}
const retenu=enRoute>=total*ULTRA.EN_ROUTE;
if(!retenu||temps-(S.retenueT0==null?temps:S.retenueT0)>ULTRA.RETENUE_MAX+ULTRA.RETENUE_REPOS)S.retenueT0=null;
if(retenu&&S.retenueT0==null)S.retenueT0=temps;
if(retenu&&temps-S.retenueT0<=ULTRA.RETENUE_MAX){
if(temps-(S.journalRouteT||-99)>10){S.journalRouteT=temps;journalUltra(id,'assaut retenu : armée ennemie en route vers nous ('+Math.round(enRoute)+' contre '+Math.round(total)+')');}
return;
}
const tri=libres.slice().sort((a,c)=>(a.def.cout||0)-(c.def.cout||0));
let garde=0;const garnison=new Set();
for(const u of tri){if(garde>=total*ULTRA.GARNISON||u.def.forme!=='infanterie')break;garnison.add(u);garde+=valeurCombat(u);}
const assaut=libres.filter(u=>!garnison.has(u));
let diversion=null;
if(assaut.length>=8){
const K=A.ennemis[obj.camp];
const autre=K.bats.filter(b=>dist(b,obj.b)>700).sort((a,c)=>forceEnnemie(A,a.x,a.y,450)-forceEnnemie(A,c.x,c.y,450))[0];
if(autre){
diversion=assaut.slice().sort((a,c)=>c.def.vitesse-a.def.vitesse).slice(0,2);
for(const u of diversion){u.ultra='diversion';u.ordre={type:'attaqueDeplacement',x:autre.x,y:autre.y};u.chemin=null;}
}
}
for(const u of assaut)if(!diversion||!diversion.includes(u))u.ultra='assaut';
for(const u of assaut)if(u.ultraLibereT===temps&&u.ordre&&u.ordre.type==='aller'){u.ordre=null;u.chemin=null;}
S.cible=obj.b;S.campCible=obj.camp;S.valeurDepart=total-garde;
if(obj.camp==='Z')etatIA(id).assautZ=temps;
S.phase=diversion?'diversion':'assaut';S.assautT=temps+(diversion?ULTRA.DIVERSION_AVANCE:0);
journalUltra(id,'assaut décidé contre '+obj.camp+' ('+obj.b.type+') : '+Math.round(total-garde)+' contre une défense de '+Math.round(obj.besoin)+
(diversion?', diversion de '+diversion.length:'')+(obj.pression?', avec un allié':''));
return;
}
if(S.phase==='diversion'){
auRassemblement();
if(temps>=S.assautT){S.phase='assaut';journalUltra(id,'assaut principal lancé');}
return;
}
if(S.phase==='retraite'){
for(const u of libres)if(u.ultra==='assaut')u.ultra=null;
const repliees=libres.filter(u=>S.retraiteIds&&S.retraiteIds.has(u.id));
let loin=0;for(const u of repliees)if(dist(u,R)>450)loin++;
if(loin<=repliees.length*0.2||temps-S.retraiteT>40){
S.phase='regroupe';S.regroupeJusqua=temps+ULTRA.REGROUPE_MIN;S.regroupeDepuis=temps;S.retraiteIds=null;
journalUltra(id,'retraite terminée : regroupement jusqu’à '+enMinSec(S.regroupeJusqua));
}
else for(const u of repliees)if(!u.cible&&dist(u,R)>300&&(!u.ordre||u.ordre.type!=='aller')){u.ordre={type:'aller',x:R.x+(Math.random()-.5)*160,y:R.y+(Math.random()-.5)*160};u.chemin=null;}
return;
}
if(lotIA(id)&&LOT_IA.rejoindre&&enAssaut.length)for(const u of reserve){
if(u.ultra||dist(u,R)<=900||!enAssaut.some(a=>dist(a,u)<600))continue;
u.ultra='assaut';enAssaut.push(u);
if(u.ordre&&u.ordre.type==='aller'&&!(u.ultraEsquive&&temps-u.ultraEsquive<2)&&!(u.ultraRecul&&temps-u.ultraRecul<1.5)){u.ordre=null;u.chemin=null;}
}
auRassemblement();
if(!enAssaut.length){
if(lotIA(id)&&S.cible&&!S.cible.mort)S.echec={x:S.cible.x,y:S.cible.y,t:temps,ennemi:Math.max(forceEnnemie(A,S.cible.x,S.cible.y,650),S.valeurDepart*0.8)};
S.phase='regroupe';return;
}
if(S.campCible==='Z'&&!baseHostileVisee(id)){S.cible=null;S.campCible=null;}
if(!S.cible||S.cible.mort||galerieFermee(S.cible)){
const c0=barycentre(enAssaut);
S.cible=S.campCible==='Z'||enVie(S.campCible)?cibleDuCamp(c0,id,S.campCible):null;
if(!S.cible){const o=choisirObjectifUltra(id,S,A,c0);S.cible=o&&o.b;S.campCible=o&&o.camp;}
if(!S.cible){S.phase='regroupe';return;}
journalUltra(id,'objectif suivant : '+S.cible.type+' de '+S.cible.camp);
}
const c=barycentre(enAssaut);
let mien=0,mienTotal=0;
for(const u of enAssaut){const v=valeurCombat(u);mienTotal+=v;if(dist(u,c)<600)mien+=v;}
let ennemi=forceEnnemie(A,c.x,c.y,650);
const lot=lotIA(id);
if(lot&&LOT_IA.retraiteTete){const T=forcesTeteUltra(id,A,enAssaut,S.cible);mien=T.ami;ennemi=T.ennemi;}
const use=lot&&LOT_IA.sansUsure?false:mienTotal<S.valeurDepart*0.3;
if((mien>0&&ennemi>ULTRA.RETRAITE*mien)||use){
journalUltra(id,'retraite générale : '+Math.round(mien)+' contre '+Math.round(ennemi));
S.phase='retraite';S.retraiteT=temps;S.retraiteIds=new Set(enAssaut.map(u=>u.id));
S.echec={x:S.cible?S.cible.x:c.x,y:S.cible?S.cible.y:c.y,t:temps,ennemi:Math.max(ennemi,S.valeurDepart*0.8)};
for(const u of enAssaut){u.cible=null;u.ordre={type:'aller',x:R.x+(Math.random()-.5)*160,y:R.y+(Math.random()-.5)*160};u.chemin=null;}
return;
}
const tireurs=enAssaut.filter(u=>u.def.sol);
if(!tireurs.length){S.phase='regroupe';for(const u of enAssaut)u.ultra=null;journalUltra(id,'assaut terminé : plus d’unité qui tire au sol');return;}
const g=barycentre(tireurs),gx=S.cible.x-g.x,gy=S.cible.y-g.y,dg=Math.hypot(gx,gy)||1,pasG=Math.min(dg,320);
const etape=dg<520?{x:S.cible.x,y:S.cible.y}:{x:g.x+gx/dg*pasG,y:g.y+gy/dg*pasG};
const fx=gx/dg,fy=gy/dg,enAvant=(u,x,y)=>(x-u.x)*fx+(y-u.y)*fy;
S.marche={x:g.x,y:g.y,fx,fy,t:temps};
const dr=Math.hypot(R.x-g.x,R.y-g.y)||1,arriere={x:g.x+(R.x-g.x)/dr*150,y:g.y+(R.y-g.y)/dr*150};
for(const u of enAssaut){
const o=u.ordre,aCible=u.cible&&!u.cible.mort;
if(u.ultraEsquive&&temps-u.ultraEsquive<2)continue;
if(u.ultraRecul&&temps-u.ultraRecul<1.5)continue;
if(!o&&u.repos&&enAvant(u,u.repos.x,u.repos.y)<-60){u.repos={x:u.x,y:u.y};u.retourRepos=false;}
if(u.ultraPoste){if(temps-u.ultraPoste.t>ULTRA.POSTE_MAX+2)u.ultraPoste=null;else continue;}
if(!u.def.sol){
if(!aCible&&(!o||o.type!=='attaqueDeplacement'||Math.hypot(o.x-arriere.x,o.y-arriere.y)>120)){
u.ordre={type:'attaqueDeplacement',x:arriere.x+(Math.random()-.5)*60,y:arriere.y+(Math.random()-.5)*60};u.chemin=null;
}
continue;
}
const dc=dist(u,g);
if(dc>ULTRA.REJOINT_ENTREE)u.ultraRejoint=true;else if(dc<ULTRA.REJOINT_SORTIE)u.ultraRejoint=false;
const attend=u.ultraRejoint&&(enAvant(g,u.x,u.y)>0||(lot&&dist(u,S.cible)<LOT_IA.contact));
const p=attend?{x:u.x,y:u.y}:u.ultraRejoint?g:etape;
const derriere=!!o&&o.type==='attaqueDeplacement'&&enAvant(u,o.x,o.y)<-60;
if(aCible){if(derriere)u.ordre={type:'attaqueDeplacement',x:p.x,y:p.y};continue;}
if(attend){
if(derriere||(o&&o.type==='attaqueDeplacement'&&enAvant(u,o.x,o.y)>60)){u.ordre=null;u.chemin=null;}
continue;
}
if(!o||o.type!=='attaqueDeplacement'||Math.hypot(o.x-p.x,o.y-p.y)>80){
u.ordre={type:'attaqueDeplacement',x:p.x+(Math.random()-.5)*60,y:p.y+(Math.random()-.5)*60};u.chemin=null;
}
}
}
function debutAssautsUltra(id){return(etatIA(id).premiereVague||150)*0.8;}
function prioriteCibleUltra(e,mesAppareils){
const D=e.def;
let p=e.est==='batiment'?(D.arme?600:80):Math.max(30,D.cout||200);
if(D.arme==='aa'&&e.est==='unite'&&mesAppareils)p*=2.2;
if(D.forme==='artillerie')p*=1.8;
if(D.repare)p*=1.8;
if(D.collecteur)p*=1.3;
if(e.pv<e.pvMax*0.35)p*=1.6;
return p;
}
function avionAPoursuivreUltra(A,u,pa){
for(const K of Object.values(A.ennemis))for(const e of K.armee){
if(e.mort||!e.def.avion||!enVol(e))continue;
const d=distBord(u,e);
if(d>pa&&d<=u.def.portee+180&&peutCibler(u,e))return true;
}
return false;
}
function combattreUltra(id,S,A,combattants){
const assigne=new Map();
for(const u of combattants){
const D=u.def;
if(u.mort||D.avion||u.ultraRepli||(u.ordre&&u.ordre.type==='aller')||(u.ordre&&u.ordre.type==='attaquer'&&u.ordre.cible&&u.ordre.cible.def.forme==='vaisseauMere'))continue;
const portee=D.portee+60;
const garde=D.sol&&D.portee>=300;
const chasseAvion=u.ultra==='assaut'&&S.phase==='assaut'&&!!D.air&&!!D.sol&&!D.aerien;
let best=null,bs=0,actuel=0,vuActuel=false,menace=null,dm=Infinity;
voisinsUltra(A,u.x,u.y,Math.max(portee,380),e=>{
const d=distBord(u,e);
if(garde&&e.est==='unite'&&e.def.arme&&e.def.sol&&!e.def.aerien&&e.def.portee<D.portee-40&&peutCibler(e,u)&&efficacite(e.def.arme,u)>0){
const m=d-e.def.portee;if(m<dm){dm=m;menace=e;}
}
if(d>portee||!peutCibler(u,e)||(D.porteeMin&&d<D.porteeMin))return;
if(chasseAvion&&e.def.avion&&enVol(e)&&d>(D.porteeAir||D.portee))return;
const k=efficacite(D.arme,e);
if(k<=0)return;
const dps=D.degats*(D.salve||1) / D.cadence*k;
let s=prioriteCibleUltra(e,A.mesAppareils)*dps / Math.max(1,e.pv);
if(d>D.portee)s*=0.6;
const deja=assigne.get(e)||0;
if(deja*2>e.pv)s*=0.3;
if(e===u.cible){actuel=s;vuActuel=true;}
if(s>bs){bs=s;best=e;}
});
const M=S.marche,borne=!!M&&u.ultra==='assaut'&&M.t===temps&&lotIA(id)&&(u.x-M.x)*M.fx+(u.y-M.y)*M.fy<-LOT_IA.recul;
if(garde&&menace&&dm<ULTRA.RECUL_ENTREE&&!borne){
const dx=u.x-menace.x,dy=u.y-menace.y,dd=Math.hypot(dx,dy)||1;
const k=Math.max(40,Math.min(ULTRA.RECUL_DISTANCE-dm,D.portee-10-(dm+menace.def.portee)));
const p=pointLibre(u.x+dx/dd*k,u.y+dy/dd*k);
if(libre(p.x,p.y)){u.ordre={type:'aller',x:p.x,y:p.y};u.cible=null;u.chemin=null;u.ultraRecul=temps;u.ultraPoste={t:temps};continue;}
}else if(!(garde&&menace&&dm<ULTRA.RECUL_SORTIE&&u.ultraPoste&&temps-u.ultraPoste.t<ULTRA.POSTE_MAX))u.ultraPoste=null;
if(!vuActuel&&best&&distBord(u,best)>D.portee&&u.cible&&!u.cible.mort&&peutCibler(u,u.cible)){
const e=u.cible,d=distBord(u,e),k=efficacite(D.arme,e);
if(k>0&&d<=D.portee+260&&!(D.porteeMin&&d<D.porteeMin)){
actuel=prioriteCibleUltra(e,A.mesAppareils)*(D.degats*(D.salve||1) / D.cadence*k) / Math.max(1,e.pv)*0.6;
if((assigne.get(e)||0)*2>e.pv)actuel*=0.3;
}
}
if(best&&best!==u.cible&&bs>actuel*1.25)u.cible=best;
if(chasseAvion){
const pa=D.porteeAir||D.portee;
if(u.cible&&!u.cible.mort&&u.cible.def.avion&&enVol(u.cible)&&distBord(u,u.cible)>pa){u.cible=null;u.chemin=null;}
if(!u.cible&&avionAPoursuivreUltra(A,u,pa))u.scan=Math.max(u.scan||0,ULTRA.REFLEXION_AVION);
}
const c=u.cible;
if(c&&!c.mort){const k=efficacite(D.arme,c);assigne.set(c,(assigne.get(c)||0)+D.degats*(D.salve||1) / D.cadence*k);}
}
}
function soutenirUltra(id,S,reparateurs,ctx){
if(!reparateurs.length)return;
const assaut=ctx.armee.filter(u=>u.ultra==='assaut'&&!u.mort);
const c=S.phase==='assaut'&&assaut.length>=3?barycentre(assaut):null;
for(const r of reparateurs){
if(r.cibleSoin&&!r.cibleSoin.mort)continue;
const p=c?{x:c.x+(ctx.rassemblement.x-c.x)*0.12,y:c.y+(ctx.rassemblement.y-c.y)*0.12}:ctx.rassemblement;
if(dist(r,p)>200&&(!r.ordre||Math.hypot(r.ordre.x-p.x,r.ordre.y-p.y)>150)){r.ordre={type:'attaqueDeplacement',x:p.x,y:p.y};r.chemin=null;}
}
}
function pouvoirsUltra(C,S,A,ctx){
const id=C.id;
if(!pouvoirsActifs[id])return;
const Ps=POUVOIRS[C.faction]||[],sup=Ps.find(p=>p.super);
for(const P of Ps){
if(C.points<P.cout||(C.recharges[P.cle]||0)>0)continue;
if(!P.super&&sup&&(C.recharges[sup.cle]||0)<=0&&C.points<sup.cout+P.cout)continue;
if(!P.cible){
if((S.menace>0||S.phase==='assaut')&&population[id]<popMax-5){activerPouvoir(id,P.cle);journalUltra(id,'pouvoir '+P.nom);}
continue;
}
const seuil=P.super?SEUIL_ZONE_ULTRA.super:SEUIL_ZONE_ULTRA.petit;
const z=meilleureZoneUltra(id,A,P.rayon,ctx,!!P.super,seuil,galeriesActives()?delaiPouvoir(P):undefined);
if(z){
if(activerPouvoir(id,P.cle,z.x,z.y))journalUltra(id,'pouvoir '+P.nom+' sur une zone de valeur '+Math.round(z.valeur)+
[' (cible éloignée)',' (groupe serré)',' (combat au contact)'][z.prio]+(z.cle?' (bâtiment clé)':''));
}
}
}
const SEUIL_ZONE_ULTRA={super:1800,petit:500};
function valeurZoneUltra(e,lourd){
return e.est==='batiment'
?(lourd||e.pv<400?(e.def.cout||600)*0.6+(e.def.aeroport||e.type==='usine'||e.type==='qg'?600:e.def.arme?400:0):0)
:Math.max(30,e.def.cout||0)*(e.def.avion&&enVol(e)?0:lourd?1:Math.min(1,300/Math.max(1,e.pv)));
}
function meilleureZoneUltra(id,A,rayon,ctx,lourd,seuil,delai){
seuil=seuil||0;
const fugace=e=>delai!=null&&galerieHorsDeAtteinte(e,delai,MARGE_RIPOSTE);
const valeurZone=e=>fugace(e)?0:valeurZoneUltra(e,lourd);
const miens=ctx.uns.filter(u=>!enVol(u)).concat(ctx.bats);
const engage=(x,y)=>miens.some(m=>Math.hypot(m.x-x,m.y-y)<300+(m.rayon||0));
let best=null,versZ=null;
for(const K of Object.values(A.ennemis)){
for(const c of K.armee.concat(K.bats)){
if(K.camp==='Z'&&K.bats.some(b=>dist(b,c)<500)&&!(versZ===null?(versZ=baseAttaquable(id)):versZ))continue;
if(c.def.forme==='vaisseauMere'||(c.def.avion&&enVol(c))||fugace(c))continue;
let v=0,cle=false,n=0;
voisinsUltra(A,c.x,c.y,rayon*0.9,e=>{v+=valeurZone(e);if(e.est==='unite'&&valeurZone(e)>0)n++;if(e.est==='batiment'&&(e.def.aeroport||e.type==='usine'||e.type==='qg'))cle=true;});
if(v<seuil&&!(lourd&&cle&&v>=1100))continue;
const prio=c.est==='unite'&&engage(c.x,c.y)?2:n>=3?1:0;
if(!best||prio>best.prio||(prio===best.prio&&v>best.valeur))best={x:c.x,y:c.y,valeur:v,cle,prio};
}
}
return best;
}
let journalReseau=null,journalMuet=0;
let mondeMuet=false;
let roleMonde=null;
let effetRecuDe;
function effet(type,p){
const f=Object.assign({type,vie:p.duree,max:p.duree},p);
if(effetRecuDe!==undefined){if(effetRecuDe!==null)f.baseZ=effetRecuDe;}
else if(baseMasquee())marquerEffetBase(f);
effets.push(f);
if(journalReseau&&!journalMuet&&type!=='ordre')journalReseau.effets.push(f);
return f;
}
function tireurAnnonce(p){
if(!p.auteur||!p.auteur.id)return 0;
return p.camp==='Z'||(p.cible?p.cible.camp==='Z':ents.some(z=>z.camp==='Z'&&presDeBase(z,p.tx,p.ty)))?p.auteur.id:0;
}
function lancerProjectile(p){
projectiles.push(p);
if(journalReseau&&!journalMuet)journalReseau.projectiles.push({genre:p.genre||'roquette',arme:p.arme==null?null:p.arme,
sx:p.sx,sy:p.sy,tx:p.tx,ty:p.ty,h1:typeof p.h1==='number'?p.h1:0,h2:typeof p.h2==='number'?p.h2:0,
duree:p.duree,t0:p.t,cible:p.cible&&p.cible.id?p.cible.id:0,zone:p.zone||0,z:baseMasquee()?tireurAnnonce(p):0});
return p;
}
let ecouteurNotifications=null;
function notifier(camp,texte,genre){
const vues=camp==='tous'?campsEnJeu():Array.isArray(camp)?camp:[camp];
for(const v of vues){
let t=typeof texte==='function'?texte(v):texte,g=genre;
if(t&&typeof t==='object'){g=t.genre;t=t.texte;}
if(t==null||t==='')continue;
if(v===campLocal()&&!mondeMuet)message(t,g);
if(ecouteurNotifications)ecouteurNotifications(v,t,g||'info');
}
}
function message(texte,genre){
messages.push({texte,genre:genre||'info',t:performance.now()});
if(messages.length>5)messages.shift();
afficherMessages();
}
function afficherMessages(){
const maintenant=performance.now();
messages=messages.filter(m=>maintenant-m.t<6000);
const zone=document.getElementById('messages');
zone.innerHTML='';
for(const m of messages){const d=document.createElement('div');d.className=m.genre;d.textContent=m.texte;zone.appendChild(d);}
}
setInterval(()=>{if(messages.length)afficherMessages();},1000);
const cv=document.getElementById('jeu');
const calque=document.getElementById('calque'),kctx=calque.getContext('2d');
const miniCv=document.getElementById('miniCv'),mctx=miniCv.getContext('2d');
const miniFond=document.createElement('canvas');miniFond.width=240;miniFond.height=168;
const ECH=240 / LARG;
let largEcran=0,hautEcran=0;
function redimensionner(){
const dpr=window.devicePixelRatio||1;
largEcran=innerWidth;hautEcran=innerHeight;
calque.width=largEcran*dpr;calque.height=hautEcran*dpr;
calque.style.width=largEcran+'px';calque.style.height=hautEcran+'px';
kctx.setTransform(dpr,0,0,dpr,0,0);
if(window.R3D&&R3D.redimensionner)R3D.redimensionner(largEcran,hautEcran);
}
addEventListener('resize',redimensionner);
function rond(g,x,y,r){g.beginPath();g.arc(x,y,r,0,Math.PI*2);}
function dessinerFondMinicarte(){
const g=miniFond.getContext('2d'),k=ECH;
g.fillStyle='#b6a377';g.fillRect(0,0,240,168);
g.fillStyle='#5f7a45';
for(const b of bosquets){rond(g,b.x*k,b.y*k,Math.max(2,b.r*k));g.fill();}
g.strokeStyle='#2f6f92';g.lineCap='round';g.lineJoin='round';
for(const rv of RIVIERES){g.lineWidth=Math.max(2,rv.largeur*k);g.beginPath();rv.points.forEach(([x,y],i)=>i?g.lineTo(x*k,y*k):g.moveTo(x*k,y*k));g.stroke();}
g.strokeStyle='#6b6152';g.lineWidth=2;
for(const rt of ROUTES){g.beginPath();rt.forEach(([x,y],i)=>i?g.lineTo(x*k,y*k):g.moveTo(x*k,y*k));g.stroke();}
g.strokeStyle='#8a6f4a';g.lineWidth=3;
for(const p of PONTS){
const dx=Math.cos(p.angle)*p.longueur/2,dy=Math.sin(p.angle)*p.longueur/2;
g.beginPath();g.moveTo((p.x-dx)*k,(p.y-dy)*k);g.lineTo((p.x+dx)*k,(p.y+dy)*k);g.stroke();
}
g.lineCap='butt';g.lineJoin='miter';
g.fillStyle='#7b7365';
for(const r of roches){rond(g,r.x*k,r.y*k,Math.max(1.5,r.r*k));g.fill();}
g.fillStyle='#c9cdcf';
for(const s of STRUCTURES)g.fillRect(s.x*k,s.y*k,s.l*k,s.h*k);
if(isFinite(cote(0))){
g.beginPath();g.moveTo(0,168);
for(let x=0;x<=LARG;x+=20)g.lineTo(x*k,Math.min(168,cote(x)*k));
g.lineTo(240,168);g.closePath();g.fillStyle='#245f80';g.fill();
}
}
const vue=()=>R3D.vue;
const hauteursModele={};
function hauteurModele(rendu,genre,type){
const cle=genre+':'+type;
if(hauteursModele[cle]===undefined){
let h=0;
try{h=(rendu&&rendu.hauteurBarre&&rendu.hauteurBarre(type))||0;}
catch(err){console.warn('[Rendu] hauteur de barre inconnue pour « '+type+' » :',err);}
hauteursModele[cle]=h;
}
return hauteursModele[cle];
}
function hauteurBarre(e){
if(e.est==='batiment')return hauteurModele(R3D.Batiments,'batiment',e.type)||e.def.taille*TUILE*0.55;
const h=hauteurModele(e.def.rendu==='aliens'?R3D.Aliens:R3D.Unites,'unite',e.type);
if(h)return h+altitudeDe(e);
if(e.def.aerien)return altitudeDe(e)+18;
return{infanterie:22,ouvrier:22,vehicule:24,char:28,artillerie:26,antiair:26,camion:26,atelier:28}[e.def.forme]||24;
}
function barreVie(g,x,y,l,k,epaisse){
const h=epaisse?5:3;
g.fillStyle='rgba(0,0,0,.7)';g.fillRect(x-l/2-1,y-1,l+2,h+2);
g.fillStyle=k>.6?'#6fd67c':k>.3?'#e8c34a':'#ef5a43';g.fillRect(x-l/2,y,l*Math.max(0,k),h);
}
function cercleSol(g,x,y,r,n){
g.beginPath();
for(let i=0;i<=n;i++){
const a=i/n*Math.PI*2,p=R3D.solVersEcran(x+Math.cos(a)*r,y+Math.sin(a)*r,1);
i?g.lineTo(p.x,p.y):g.moveTo(p.x,p.y);
}
}
function dessinerZones(g){
for(const z of MS.zones){
const coul=z.couleur||'#ffd27a';
g.save();
g.strokeStyle=coul;g.fillStyle=coul;g.lineWidth=2;
cercleSol(g,z.x,z.y,z.r,64);
g.globalAlpha=0.10;g.fill();
g.globalAlpha=0.9;g.setLineDash([12,8]);g.lineDashOffset=-temps*14;g.stroke();
g.setLineDash([]);
if(z.texte){
const p=R3D.solVersEcran(z.x,z.y,4);
if(p.devant&&p.x>-200&&p.x<largEcran+200&&p.y>-50&&p.y<hautEcran+50){
g.globalAlpha=1;g.font='bold 13px Segoe UI, sans-serif';g.textAlign='center';
const l=g.measureText(z.texte).width+14;
g.fillStyle='rgba(10,12,14,.72)';g.fillRect(p.x-l/2,p.y-11,l,21);
g.fillStyle=coul;g.fillText(z.texte,p.x,p.y+4);
g.textAlign='left';
}
}
g.restore();
}
}
function dessinerCalque(){
const g=kctx;
g.clearRect(0,0,largEcran,hautEcran);
if(MS.zones.length)dessinerZones(g);
const montrerAura=(mode&&mode.type==='placer'&&BATIMENTS[mode.bat].aura)||
selection.some(e=>e.camp===campJoueur&&e.est==='batiment'&&auraActive(e));
if(montrerAura){
const F=faction(campJoueur);
g.strokeStyle=couleurCamp(campJoueur)||F.couleur;g.globalAlpha=0.6;g.lineWidth=1.5;g.setLineDash([6,8]);
for(const b of ents)if(b.camp===campJoueur&&b.est==='batiment'&&auraActive(b)&&!b.enCours){cercleSol(g,b.x,b.y,F.rayonAura,64);g.stroke();}
if(mode&&mode.type==='placer'&&BATIMENTS[mode.bat].aura){
const{c,r,t}=cellulePlacement();cercleSol(g,(c+t/2)*TUILE,(r+t/2)*TUILE,F.rayonAura,64);g.stroke();
}
g.setLineDash([]);g.globalAlpha=1;
}
const portees=[];
if(mode&&mode.type==='placer'&&BATIMENTS[mode.bat].arme){const{c,r,t}=cellulePlacement();portees.push({x:(c+t/2)*TUILE,y:(r+t/2)*TUILE,p:BATIMENTS[mode.bat].portee});}
for(const e of selection)if(e.est==='batiment'&&e.def.arme)portees.push({x:e.x,y:e.y,p:e.def.portee,c:couleurCamp(e.camp)});
if(portees.length){
g.globalAlpha=0.55;g.lineWidth=1.5;g.setLineDash([4,6]);
for(const q of portees){g.strokeStyle=q.c||'#ffb36b';cercleSol(g,q.x,q.y,q.p,56);g.stroke();}
g.setLineDash([]);g.globalAlpha=1;
}
if(mode&&mode.type==='pouvoir'){
const P=POUVOIRS[camps[campJoueur].faction].find(p=>p.cle===mode.cle);
g.strokeStyle='#ffd27a';g.lineWidth=2;g.setLineDash([8,6]);cercleSol(g,souris.mx,souris.my,P.rayon,48);g.stroke();g.setLineDash([]);
}
if(mode&&mode.type==='galerie'){
const b=entiteParId(mode.id);
if(b&&estGalerie(b)){
const G=armeChargee(b);
g.strokeStyle='#ffd27a';g.lineWidth=2;g.setLineDash([8,6]);cercleSol(g,souris.mx,souris.my,G.rayon,48);g.stroke();
if(G.dispersion>0){g.globalAlpha=0.45;g.lineWidth=1.5;cercleSol(g,souris.mx,souris.my,G.rayon+G.dispersion,56);g.stroke();g.globalAlpha=1;}
g.setLineDash([]);
if(mode.p1){
g.lineWidth=3;cercleSol(g,mode.p1.x,mode.p1.y,G.rayon,48);g.stroke();
if(G.dispersion>0){g.globalAlpha=0.45;g.lineWidth=1.5;cercleSol(g,mode.p1.x,mode.p1.y,G.rayon+G.dispersion,56);g.stroke();g.globalAlpha=1;}
}
}
}
if(mode&&mode.type==='modele'&&mode.cle==='zone'){
g.strokeStyle='#ffd27a';g.lineWidth=2;g.setLineDash([8,6]);
const L=entiteParId(mode.id),v=entiteSousEcran(souris.x,souris.y,true),ok=!!(v&&v.est==='batiment'&&L&&!empechementAttaque(L,'zone',v));
cercleSol(g,ok?v.x:souris.mx,ok?v.y:souris.my,ATTAQUES.zone.rayon,48);g.stroke();g.setLineDash([]);
}
if(calculActif()){
for(const e of ents){
if(e.est!=='batiment'||e.mort||!(e.arret||e.retournee)||!vueLocale(e))continue;
g.strokeStyle=e.retournee?'#ff5a43':'#ffd27a';g.lineWidth=2.5;g.setLineDash([4,5]);g.lineDashOffset=-temps*10;
cercleSol(g,e.x,e.y,e.rayon+10,32);g.stroke();
}
g.setLineDash([]);
if(hostileEnPhase())dessinerFoyers(g);
g.setLineDash([]);g.lineDashOffset=0;
}
if(galeriesActives())dessinerZonesProtegees(g);
const loin=R3D.vue.distance>1200;
for(const e of entitesAffichees()){
const bouclier=!!e.def.bouclier&&e.bouclierMax>0;
if(e.ruine||e.souvenir||partVisible(e)<0.5)continue;
if(!(e.selectionne||bouclier||e.pv<e.pvMax||(e.est==='unite'&&e.rang>0)))continue;
if(loin&&e.est==='unite'&&!e.selectionne&&!bouclier&&e.pv>=e.pvMax*0.5)continue;
const p=R3D.solVersEcran(e.x,e.y,hauteurBarre(e));
if(!p.devant||p.x<-50||p.y<-50||p.x>largEcran+50||p.y>hautEcran+50)continue;
const large=e.est==='batiment'||bouclier;
const r=e.est==='batiment'?e.def.taille*TUILE*0.45:e.rayon*1.1;
const a=R3D.solVersEcran(e.x-r,e.y,0),b=R3D.solVersEcran(e.x+r,e.y,0);
const l=Math.max(large?24:10,Math.min(bouclier?200:large?140:60,Math.hypot(b.x-a.x,b.y-a.y)));
if(e.selectionne||bouclier||e.pv<e.pvMax){
barreVie(g,p.x,p.y,l,e.pv/e.pvMax,large);
const cc=couleurCamp(e.camp);
if(cc){const h=large?5:3;g.fillStyle='rgba(0,0,0,.7)';g.fillRect(p.x-l/2-7,p.y-1,5,h+2);g.fillStyle=cc;g.fillRect(p.x-l/2-6,p.y,3,h);}
}
if(bouclier){
g.fillStyle='rgba(0,0,0,.7)';g.fillRect(p.x-l/2-1,p.y-7,l+2,5);
g.fillStyle=FACTIONS.aliens.couleur;g.fillRect(p.x-l/2,p.y-6,l*Math.max(0,e.bouclier/e.bouclierMax),3);
}
if(e.est==='batiment'&&e.camp===campJoueur&&!e.enCours&&e.file.length){
g.fillStyle='rgba(0,0,0,.6)';g.fillRect(p.x-l/2-1,p.y+5,l+2,4);
g.fillStyle=e.bloque?'#ff7a5c':'#e0b04a';g.fillRect(p.x-l/2,p.y+6,l*e.prodT/UNITES[e.file[0]].temps,2);
}
if(e.est==='batiment'&&e.enCours){
g.fillStyle='rgba(0,0,0,.6)';g.fillRect(p.x-l/2-1,p.y+5,l+2,4);
g.fillStyle='#e0b04a';g.fillRect(p.x-l/2,p.y+6,l*e.progres,2);
}
if(e.est==='unite'&&e.rang>0){
g.fillStyle='#f2c94c';
for(let i=0;i<e.rang;i++){const x=p.x+l/2+3,y=p.y-2+i*5;
g.beginPath();g.moveTo(x,y);g.lineTo(x+4,y+3);g.lineTo(x+8,y);g.lineTo(x+8,y+2);g.lineTo(x+4,y+5);g.lineTo(x,y+2);g.closePath();g.fill();}
}
}
dessinerCaptures(g);
if(souris.bas&&(Math.abs(souris.x-souris.dx)>5||Math.abs(souris.y-souris.dy)>5)){
g.strokeStyle='#7dff8a';g.lineWidth=1;g.fillStyle='rgba(125,255,138,.08)';
const x=Math.min(souris.x,souris.dx),y=Math.min(souris.y,souris.dy),w=Math.abs(souris.x-souris.dx),h=Math.abs(souris.y-souris.dy);
g.fillRect(x,y,w,h);g.strokeRect(x,y,w,h);
}
if(enPause&&!partieFinie){
g.fillStyle='rgba(0,0,0,.4)';g.fillRect(0,0,largEcran,hautEcran);
g.fillStyle='#e8e3d6';g.font='bold 34px Segoe UI, sans-serif';g.textAlign='center';
g.fillText('PAUSE',largEcran/2,hautEcran/2);g.textAlign='left';
}
}
function dessinerFoyers(g){
g.save();
g.font='bold 12px Segoe UI, sans-serif';g.textAlign='center';g.textBaseline='middle';
for(const e of ents){
const F=foyerDe(e);
if(!F||!vueLocale(e))continue;
const coul=F.purge!==null?'#7fe3ff':'#ff4fd8',r=e.rayon+16;
g.lineWidth=5;g.strokeStyle='rgba(0,0,0,.45)';cercleSol(g,e.x,e.y,r,40);g.stroke();
g.lineWidth=2.5;g.strokeStyle=coul;cercleSol(g,e.x,e.y,r,40);g.stroke();
const p=R3D.solVersEcran(e.x,e.y,hauteurBarre(e));
if(!p.devant||p.x<-80||p.y<-40||p.x>largEcran+80||p.y>hautEcran+40)continue;
const t=F.purge!==null?'PURGE '+secondesModele(F.purge)+' s':'INFECTÉ',l=g.measureText(t).width+12,y=p.y-16;
g.fillStyle='rgba(10,12,14,.85)';g.fillRect(p.x-l/2,y-9,l,18);
if(F.purge!==null){g.fillStyle='rgba(127,227,255,.35)';g.fillRect(p.x-l/2,y-9,l*(1-F.purge/IA_HOSTILE.purge.duree),18);}
g.lineWidth=1;g.strokeStyle=coul;g.strokeRect(p.x-l/2,y-9,l,18);
g.fillStyle=coul;g.fillText(t,p.x,y+0.5);
}
g.restore();
}
function dessinerZonesProtegees(g){
const zones=[];
if(mode&&mode.type==='placer'&&BATIMENTS[mode.bat]&&BATIMENTS[mode.bat].defense&&BATIMENTS[mode.bat].defense.genre!=='radar'){
const{c,r,t}=cellulePlacement();
zones.push({x:(c+t/2)*TUILE,y:(r+t/2)*TUILE,r:BATIMENTS[mode.bat].defense.zone,c:couleurCamp(campJoueur)});
}
for(const e of selection)if(estBatterie(e)&&!e.mort)zones.push({x:e.x,y:e.y,r:e.def.defense.zone,c:couleurCamp(e.camp)});
if(!zones.length)return;
g.save();g.lineWidth=2;g.setLineDash([10,7]);
for(const z of zones){
const coul=z.c||'#3fa7ff';
g.strokeStyle=coul;g.fillStyle=coul;
cercleSol(g,z.x,z.y,z.r,72);
g.globalAlpha=0.07;g.fill();
g.globalAlpha=0.8;g.stroke();
}
g.restore();
}
function dessinerCaptures(g){
for(const e of ents){
if(e.mort||!e.def.extracteur||!e.capture||!pointVuLocal(e.x,e.y,e.rayon))continue;
const c=R3D.solVersEcran(e.x,e.y,1);
if(!c.devant||c.x<-150||c.y<-150||c.x>largEcran+150||c.y>hautEcran+150)continue;
const K=e.capture,r=e.def.taille*TUILE*0.78,k=Math.max(0,Math.min(1,K.t/EXTRACTEUR.duree));
g.save();
g.lineWidth=6;g.strokeStyle='rgba(0,0,0,.5)';cercleSol(g,e.x,e.y,r,48);g.stroke();
if(K.conteste){g.setLineDash([7,6]);g.lineWidth=2.5;g.strokeStyle='#ff9a5c';cercleSol(g,e.x,e.y,r,48);g.stroke();g.setLineDash([]);}
if(k>0){
const n=Math.max(2,Math.ceil(48*k));
g.beginPath();
for(let i=0;i<=n;i++){
const a=-Math.PI/2+i/n*k*Math.PI*2,p=R3D.solVersEcran(e.x+Math.cos(a)*r,e.y+Math.sin(a)*r,1);
i?g.lineTo(p.x,p.y):g.moveTo(p.x,p.y);
}
g.lineWidth=3.5;g.strokeStyle=couleurCamp(K.camp)||'#ffd27a';g.globalAlpha=K.conteste?0.5:1;g.stroke();
}
g.restore();
}
}
function cellulePlacement(){
const t=BATIMENTS[mode.bat].taille;
return{c:Math.round(souris.mx/TUILE-t/2),r:Math.round(souris.my/TUILE-t/2),t};
}
function dessiner(dt){
R3D.majCamera();
if(mode&&mode.type==='placer'){
const{c,r}=cellulePlacement();
R3D.Batiments.fantome(mode.bat,camps[campJoueur].faction,c,r,emplacementVu(campJoueur,mode.bat,c,r)&&emplacementLibrePour(campJoueur,mode.bat,c,r));
}else R3D.Batiments.fantome(null);
ouvrirVues();
const V=calculerVueLocale(),vus=entitesAffichees(),fx=effetsAffiches();
if((V||baseMasquee())&&selection.some(e=>!vueLocale(e)))selectionner(selection.filter(vueLocale));
R3D.Unites.sync(vus,temps,dt);
R3D.Batiments.sync(vus,noeuds,temps,dt);
if(R3D.Aliens&&R3D.Aliens.sync)R3D.Aliens.sync(vus,fx,temps,dt);
R3D.Effets.sync(fx,projectilesAffiches(),temps,dt);
if(R3D.Brouillard)R3D.Brouillard.maj(V);
R3D.rendre(temps,dt);
dessinerCalque();
const v=R3D.vue,maintenant=performance.now();
if(maintenant-miniDerniere>=125||v.x!==miniVue.x||v.y!==miniVue.y||v.distance!==miniVue.d||v.angle!==miniVue.a){
miniDerniere=maintenant;miniVue.x=v.x;miniVue.y=v.y;miniVue.d=v.distance;miniVue.a=v.angle;
dessinerMinicarte();
}
vuesDuPas=null;
}
let miniDerniere=-1e9;
const miniVue={x:NaN,y:NaN,d:NaN,a:NaN};
const COULEUR_MINERAI_MINI='#efe6d2';
const COULEUR_ALERTE_MINI='#ff4fd8';
const COULEUR_EXTRACTEUR_MINI='#9ea6ab';
const COULEUR_RUINE_MINI='#4a4e52';
const COULEUR_SOUVENIR_MINI='#8b8f94';
const COULEUR_REPERE_MINI='#ffffff';
const miniVoile=document.createElement('canvas');miniVoile.width=240;miniVoile.height=168;
function dessinerBrouillardMinicarte(g,V){
const h=miniVoile.getContext('2d'),k=ECH;
h.globalCompositeOperation='source-over';
h.clearRect(0,0,240,168);
h.fillStyle='rgba(12,16,22,0.72)';h.fillRect(0,0,240,168);
h.globalCompositeOperation='destination-out';h.fillStyle='#000';
for(const s of V.sources){h.beginPath();h.arc(s.x*k,s.y*k,s.r*k,0,Math.PI*2);h.fill();}
for(const z of V.zones)h.fillRect(z.x*k,z.y*k,z.l*k,z.h*k);
g.drawImage(miniVoile,0,0);
if(V.zones.length){g.strokeStyle='#7fe0ff';g.lineWidth=1;for(const z of V.zones)g.strokeRect(z.x*k,z.y*k,z.l*k,z.h*k);}
}
let miniNeige=null;
function dessinerMinicarteBrouillee(g){
const L=miniCv.width,H=miniCv.height;
if(!miniNeige){
miniNeige=document.createElement('canvas');miniNeige.width=L;miniNeige.height=H;
const h=miniNeige.getContext('2d');let s=7919;
h.fillStyle='#14171c';h.fillRect(0,0,L,H);
for(let y=0;y<H;y+=2)for(let x=0;x<L;x+=2){s=(s*16807)%2147483647;const v=20+(s>>8)%34;h.fillStyle='rgb('+v+','+(v+2)+','+(v+7)+')';h.fillRect(x,y,2,2);}
}
const t=Math.floor(temps*4),dx=(t*74)%L,dy=(t*46)%H;
for(const x of[dx-L,dx])for(const y of[dy-H,dy])g.drawImage(miniNeige,x,y);
g.save();g.textAlign='center';g.fillStyle='#ff8fe6';g.font='700 17px sans-serif';g.fillText('BROUILLÉE',L/2,H/2-2);
g.fillStyle='#d7dce2';g.font='13px sans-serif';g.fillText('encore '+secondesModele(camps[campLocal()].brouille.reste)+' s',L/2,H/2+17);g.restore();
}
function dessinerMinicarte(){
const g=mctx;
if(minicarteBrouillee()){dessinerMinicarteBrouillee(g);return;}
g.drawImage(miniFond,0,0);
g.fillStyle=COULEUR_MINERAI_MINI;
for(const n of noeuds)if(n.reste>0){
const x=n.x*ECH,y=n.y*ECH;
g.beginPath();g.moveTo(x,y-2.2);g.lineTo(x+1.6,y);g.lineTo(x,y+2.2);g.lineTo(x-1.6,y);g.closePath();g.fill();
}
for(const z of MS.zones){g.strokeStyle=z.couleur||'#ffd27a';g.lineWidth=1;rond(g,z.x*ECH,z.y*ECH,Math.max(3,z.r*ECH));g.stroke();}
if(vueLocaleCourante)dessinerBrouillardMinicarte(g,vueLocaleCourante);
for(const e of entitesAffichees()){
const F=faction(e.camp);
const coulCamp=couleurCamp(e.camp);
g.fillStyle=coulCamp||(allies(e.camp,campJoueur)?COULEUR_ALLIE:F.couleur);
if(e.souvenir){g.fillStyle=COULEUR_SOUVENIR_MINI;const t=e.def.taille*TUILE*ECH;g.fillRect(e.x*ECH-t/2,e.y*ECH-t/2,t,t);continue;}
if(e.def.forme==='vaisseauMere'){
g.strokeStyle=F.couleur;g.lineWidth=1.5;rond(g,e.x*ECH,e.y*ECH,Math.max(5,e.rayon*ECH*0.8));g.stroke();
rond(g,e.x*ECH,e.y*ECH,2.5);g.fill();
if(e.cibleRayon){g.strokeStyle='#ff7a5c';rond(g,e.cibleRayon.x*ECH,e.cibleRayon.y*ECH,4);g.stroke();}
}
else if(e.def.extracteur){
if(e.camp==='N')g.fillStyle=COULEUR_EXTRACTEUR_MINI;
rond(g,e.x*ECH,e.y*ECH,2.6);g.fill();g.strokeStyle='#1b1d1f';g.lineWidth=1;g.stroke();
}
else if(e.def.immeuble){
if(e.ruine)g.fillStyle=COULEUR_RUINE_MINI;else if(e.camp==='N')g.fillStyle=COULEUR_EXTRACTEUR_MINI;
const t=e.def.taille*TUILE*ECH;g.fillRect(e.x*ECH-t/2,e.y*ECH-t/2,t,t);
}
else if(e.est==='batiment'){const t=e.def.taille*TUILE*ECH;g.fillRect(e.x*ECH-t/2,e.y*ECH-t/2,t,t);}
else if(e.def.avion&&enVol(e)){
const x=Math.max(2,Math.min(238,e.x*ECH)),y=Math.max(2,Math.min(166,e.y*ECH));
g.fillStyle=coulCamp||(allies(e.camp,campJoueur)?COULEUR_ALLIE:F.clair);
g.beginPath();g.moveTo(x,y-2.6);g.lineTo(x+2.6,y);g.lineTo(x,y+2.6);g.lineTo(x-2.6,y);g.closePath();g.fill();
}
else g.fillRect(e.x*ECH-1,e.y*ECH-1,2.5,2.5);
}
for(const e of effetsAffiches())if(e.type==='marqueur'){g.strokeStyle=COULEUR_ALERTE_MINI;rond(g,e.x*ECH,e.y*ECH,e.r*ECH);g.stroke();}
dessinerReperesMinicarte(g);
for(const e of ents)if(e.galT!=null&&!e.mort&&estGalerie(e)&&hostile(campJoueur,e.camp)&&connueLocale(e)){
const x=e.x*ECH,y=e.y*ECH,r=5+2*Math.abs(Math.sin(performance.now()/180));
g.strokeStyle=COULEUR_ALERTE_MINI;g.lineWidth=1.5;rond(g,x,y,r);g.stroke();
g.beginPath();g.moveTo(x-r-3,y);g.lineTo(x+r+3,y);g.moveTo(x,y-r-3);g.lineTo(x,y+r+3);g.stroke();
g.lineWidth=1;
}
const coins=R3D.empriseVue();
if(coins){
g.strokeStyle='#fff';g.lineWidth=1;g.beginPath();
for(let i=0;i<coins.length;i++){const p=coins[i];if(i)g.lineTo(p.x*ECH,p.y*ECH);else g.moveTo(p.x*ECH,p.y*ECH);}
g.closePath();g.stroke();
}
}
function dessinerReperesMinicarte(g){
const camp=campLocal(),C=camps[camp],K=C&&C.carte;
if(!K||!K.reperes||!K.reperes.length||!vueLocaleCourante||!delegueCoche(camp,'carte'))return;
g.save();g.lineWidth=1.5;g.font='9px sans-serif';
for(const r of K.reperes){
const age=temps-r.t;
if(age<0.01||age>DELEGUE.repere||pointVuLocal(r.x,r.y))continue;
const x=r.x*ECH,y=r.y*ECH;
g.globalAlpha=Math.max(0.25,1-age/DELEGUE.repere);g.strokeStyle=COULEUR_REPERE_MINI;g.fillStyle=COULEUR_REPERE_MINI;
g.beginPath();g.moveTo(x-3,y-3);g.lineTo(x+3,y+3);g.moveTo(x+3,y-3);g.lineTo(x-3,y+3);g.stroke();
if(r.n>1)g.fillText(String(r.n),x+5,y-3);
}
g.restore();
}
const el=id=>document.getElementById(id);
let signaturePanneau=null;
function ecrireTexte(n,t){if(n){t=String(t);if(n.textContent!==t)n.textContent=t;}}
function majBarreCalcul(C){
const z=el('hCalcul');if(!z)return;
const actif=calculActif();
if(z.hidden===actif)z.hidden=!actif;
if(!actif)return;
const def=el('defense'),haut=def&&def.getClientRects().length?Math.round(def.getBoundingClientRect().bottom)+6:50;
if(z._haut!==haut){z._haut=haut;z.style.top=haut+'px';}
const B=bilanElectricite(campJoueur),e=el('hElec');
ecrireTexte(e,B.demande+' / '+B.produit);
if(e)e.classList.toggle('manque',B.arrets>0||(B.labo&&B.generation<B.acquise));
if(e){const t='Électricité des bâtiments d’IA et du modèle : '+B.demande+' demandée sur '+B.produit+' produite'+(B.arrets?' · '+B.arrets+' à l’arrêt':'')+(B.sansLabo?' (dont '+B.sansLabo+' sans laboratoire)':'');if(e.title!==t)e.title=t;}
ecrireTexte(el('hDon'),Math.floor(C.donnees||0));
const m=el('hGen'),S=sourcesDonnees(campJoueur),BM=enPic(campJoueur)?bilanElectricite(campJoueur,true):B;
const evade=modeleEchappe(campJoueur);
ecrireTexte(m,evade?'évadé':texteModeleBarre(BM));
if(m){m.classList.toggle('manque',evade||BM.generation<BM.acquise);
const t=evade?'Modèle évadé : aucun modèle en service. Purgez d’abord vos centres infectés.':BM.acquise?'Modèle en service : '+nomGeneration(BM.generation)+' · génération acquise : G'+BM.acquise+(BM.generation<BM.acquise?(BM.laboCoupe?(laboArretIncident(campJoueur)?' (laboratoire à l’arrêt : incident du modèle)':' (laboratoire à l’arrêt : black-out)'):BM.labo?' (électricité insuffisante)':' (pas de laboratoire)'):''):'Aucun modèle : recherchez la génération 1 au laboratoire d’IA';
if(m.title!==t)m.title=t;}
const d=el('hDon');
if(d){const t=texteDebitDonnees(B,S);if(d.title!==t)d.title=t;}
const dv=el('hDer');
if(dv){ecrireTexte(dv,texteDeriveBarre(campJoueur));const d=deriveDe(campJoueur),inc=incidentEnCours(campJoueur);
dv.classList.toggle('manque',inc||d>=DERIVE.avertissements[1]);dv.classList.toggle('vigil',!inc&&d>=DERIVE.avertissements[0]&&d<DERIVE.avertissements[1]);
const t=texteAideDerive(campJoueur,BM);if(dv.title!==t)dv.title=t;}
const zs=el('hSubi');
if(zs){const t=texteEffetsSubis(campJoueur);if(zs.hidden===!!t)zs.hidden=!t;ecrireTexte(zs,t);}
}
function texteModeleBarre(B){return!B.acquise?'—':B.generation<B.acquise?'G'+B.generation+' / G'+B.acquise:'G'+B.acquise;}
function texteDebitDonnees(B,S){
const f=v=>String(Math.round(v*100)/100).replace('.',',');
return 'Données : +'+f(B.debit+S.debit)+' par seconde (bâtiments '+f(B.debit)+' · '+S.pompes+' pompe'+(S.pompes>1?'s':'')+' '+f(S.pompes*SOURCES_DONNEES.pompe)
+' · '+S.satellites+' satellite'+(S.satellites>1?'s':'')+' '+f(S.satellites*SOURCES_DONNEES.satellite)+') ; +'+SOURCES_DONNEES.parUnite+' par unité ennemie détruite';
}
function texteCoutModele(M){return M.cout+' réserves'+(M.donnees?' + '+M.donnees+' données':'');}
function majBarre(){
majChoixDifficulte();
const C=camps[campJoueur];
ecrireTexte(el('hRes'),Math.floor(C.reserves));
ecrireTexte(el('hPts'),Math.floor(C.points));
ecrireTexte(el('hPop'),(population[campJoueur]||0)+' / '+popMax);
majBarreCalcul(C);
majBandeauCamps();
ecrireTexte(el('hTemps'),enMinSec(temps));
for(const P of POUVOIRS[C.faction]){
const b=el('pv_'+P.cle);if(!b)continue;
const rc=C.recharges[P.cle]||0;
const off=C.points<P.cout||rc>0;
if(b.disabled!==off)b.disabled=off;
ecrireTexte(b.querySelector('.c'),rc>0?'recharge '+Math.ceil(rc)+' s':P.cout+' points');
b.classList.toggle('actif',!!(mode&&mode.type==='pouvoir'&&mode.cle===P.cle));
}
}
let signatureBandeau='';
function construireBandeauCamps(){
const b=el('bandeauCamps');if(!b)return;
signatureBandeau='';
b.classList.toggle('cache',!!MISSION||!campsEnJeu().length||!!window.MODE_DEMO);
majBandeauCamps();
}
function majBandeauCamps(){
const b=el('bandeauCamps');if(!b||MISSION||b.classList.contains('cache'))return;
const ids=campsEnJeu();
const sig=ids.map(id=>id+(camps[id].elimine?'x':'')+(pseudosEnLigne[id]&&camps[id].ia?'o':'')).join('')+(alliance?'T':'')+signatureTreve()+(hostileEnPhase()?'h'+ids.map(id=>foyersDuCamp(id).length).join('.'):'')
+(lienPossible()?'c'+ids.map(id=>(lienBandeau(id)?etatLien(campJoueur,id).etat:'')+(marqueInfecte(id)?'v':'')).join('.'):'');
if(sig===signatureBandeau){majPausesLien(b);return;}
signatureBandeau=sig;
b.innerHTML=ids.map(id=>{
const C=camps[id],moi=id===campJoueur,ami=allies(id,campJoueur);
const rel=moi?'vous':ami?(equipeDe(id)===equipeDe(campJoueur)?'allié':'trêve'):'ennemi';
return `<div class="campB${C.elimine ? ' elimine' : ''}${foyersDuCamp(id).length || marqueInfecte(id) ? ' infecte' : ''}" title="${echapper(nomCamp(id) + ' — ' + faction(id).nom + ', équipe ' + equipeDe(id) + (C.ia ? ', ordinateur' : ''))}">`+
`<span class="pastille" style="background:${echapper(couleurCamp(id) || faction(id).couleur)}"></span>`+
`<span class="fac">${echapper(faction(id).nom)}</span><span class="eq">${echapper(equipeDe(id))}</span>`+
(pseudosEnLigne[id]?`<span class="eq">${echapper(C.ia ? 'ordinateur (' + pseudosEnLigne[id] + ' parti)' : pseudosEnLigne[id])}</span>`:'')+
(lienBandeau(id)?htmlLien(id):`<span class="etat">${C.elimine ? 'éliminé' : rel}</span>`)+htmlFoyersCamp(id)+(marqueInfecte(id)?'<span class="foyers" title="Une IA alliée a contaminé ses systèmes par une connexion : un bug toutes les '+CONNEXION.periode+' s, jusqu’à l’antivirus.">systèmes infectés</span>':'')+'</div>';
}).join('')+htmlFoyersTotal()+htmlTreve();
}
function marqueInfecte(id){return infecteParLien(id)&&enVie(id)&&equipeDe(id)===equipeDe(campJoueur);}
function lienBandeau(id){return lienPossible()&&id!==campJoueur&&enVie(id)&&enVie(campJoueur)&&equipeDe(id)===equipeDe(campJoueur);}
const LIEN_BANDEAU={
aucune:['allié · relier','demanderLien','Demander la connexion ('+CONNEXION.cout+' réserves pour chacun).'],
demande:['demande…',null,'Demande envoyée : réponse attendue.'],
recue:['accepter','repondreLien','Ce camp demande la connexion : cliquez pour accepter ('+CONNEXION.cout+' réserves pour chacun).'],
active:['relié','details','Connecté. Cliquez pour les détails, ou pour couper la connexion.'],
pause:['pause',null,'Connexion coupée ou refusée : attendez avant une nouvelle demande.'],
};
function partageLien(){return vueParJoueur()?' Chacun voit ce que voient les unités, les bâtiments et les satellites de l’autre.':'';}
function risqueLien(){return calculActif()?' Risque : si l’un de vos modèles d’IA dérive, il infecte l’autre.':'';}
function texteLien(id){const E=etatLien(campJoueur,id);return LIEN_BANDEAU[E.etat][0]+(E.etat==='pause'?' '+secondesModele(E.reste)+' s':'');}
function htmlLien(id){
const etat=etatLien(campJoueur,id).etat,L=LIEN_BANDEAU[etat];
return `<button type="button" class="lien ${etat}" data-allie="${echapper(id)}"${L[1] ? ` data-ordre="${L[1]}"` : ' disabled'} title="${echapper(L[2] + (etat === 'aucune' || etat === 'active' ? partageLien() : '') + (etat === 'aucune' ? risqueLien() : ''))}">${echapper(texteLien(id))}</button>`;
}
function majPausesLien(b){for(const x of b.querySelectorAll('button.lien.pause'))ecrireTexte(x,texteLien(x.dataset.allie));for(const x of b.querySelectorAll('[data-treve]'))ecrireTexte(x,boutonTreve(campJoueur)[1]);}
function clicLien(e){
const y=e.target&&e.target.closest?e.target.closest('button[data-treve]'):null;
if(y){y.blur();if(enJeu&&!partieFinie)ordonner({type:'treveHostile',oui:y.dataset.treve==='oui'});majBandeauCamps();majEncartTreve();return;}
const x=e.target&&e.target.closest?e.target.closest('button.lien[data-ordre]'):null;
if(!x)return;
x.blur();
if(x.dataset.ordre==='details'){const a=x.dataset.allie,c=campLocal();if((ENCART.reduit||!infecteParLien(c))&&detailLien(c)===a)fermerDetail(c,a);else{ENCART.detail=a;ENCART.choisi=ENCART.reduit=true;}majEncartLien();return;}
ordonner(x.dataset.ordre==='repondreLien'?{type:'repondreLien',allie:x.dataset.allie,oui:true}:{type:x.dataset.ordre,allie:x.dataset.allie});
majBandeauCamps();
}
el('bandeauCamps').addEventListener('click',clicLien);
const ENCART={reduit:false,detail:null,choisi:false,ecartes:{},infection:null,sig:''};
function reinitialiserEncart(){ENCART.reduit=ENCART.choisi=false;ENCART.detail=null;ENCART.ecartes={};ENCART.infection=null;ENCART.sig='';ENCART_TREVE.ecarte=null;reinitialiserFenetreIA();const b=el('connexion');if(b&&b.innerHTML){b.innerHTML='';b.className='cache';}}
function montrerLien(camp,allie){if(camp===campLocal()&&!mondeMuet){ENCART.detail=allie;ENCART.choisi=false;delete ENCART.ecartes[allie];}}
function attenteLien(allie,camp){const L=connexions.attente.filter(x=>x.de===allie&&x.vers===camp);return L.find(x=>!x.chaine)||L[0];}
function dangerLien(camp,allie){
if(infecteParLien(camp))return null;
const x=attenteLien(allie,camp);
if(x)return x.chaine?'chaine':'evasion';
return deriveDe(allie)>=DERIVE.avertissements[DERIVE.avertissements.length-1]&&!incidentEnCours(allie)?'derive':null;
}
function detailLien(camp){
const R=relies(camp),d=R.includes(ENCART.detail)?ENCART.detail:null;
if(d&&ENCART.choisi)return d;
const D=R.map(k=>[k,dangerLien(camp,k)]).filter(([k,x])=>x&&ENCART.ecartes[k]!==x),E=D.filter(x=>x[1]!=='derive'),P=(E.length?E:D).map(x=>x[0]);
return P.includes(d)?d:P[0]||d;
}
function fermerDetail(camp,allie){
const x=dangerLien(camp,allie);if(x)ENCART.ecartes[allie]=x;
if(ENCART.detail===allie)ENCART.detail=null;
ENCART.choisi=false;
}
function contenuEncartLien(camp){
if(connexions===null||!lienPossible()||partieFinie||!enVie(camp))return null;
const bouton=(action,texte,o)=>`<button type="button" data-action="${action}"${o && o.allie ? ` data-allie="${echapper(o.allie)}"` : ''}${o && o.gris ? ' disabled' : ''}${o && o.vif ? ` data-vif="${o.vif}"` : ''}>${texte}</button>`;
const vifs={};let html='';
const couper=k=>bouton('couper','Couper la connexion',{allie:k,gris:coupureRatee(camp,k)});
const menace=k=>coupureRatee(camp,k)?'<p class="doux">'+MOTIF_COUPURE_RATEE+'</p>':menacesLien(camp,k).length?'<p class="doux">Connexion menacée : la coupure échoue '+Math.round(CONNEXION.echecCoupure*10)+' fois sur 10, un seul essai.</p>':'';
const envoi=k=>{
vifs.don=texteDon(camp);if(camps[k].ia)vifs.demandeDon=texteDemandeDon(k);
return '<p class="doux" data-vif="don"></p>'+(camps[k].ia?'<p class="doux" data-vif="demandeDon"></p>':'')+'<div class="choix">'
+CONNEXION.don.montants.map(n=>bouton('donner'+n,'Envoyer '+n,{allie:k,gris:!!empechementDon(camp,'donner',k,n)})).join('')
+(camps[k].ia?bouton('demanderDon','Demander '+CONNEXION.don.demande,{allie:k,gris:!!empechementDon(camp,'demanderDon',k)}):'')+'</div>';
};
if(infecteParLien(camp)){
const I=connexions.infections[camp],n=CONNEXION.antivirus.cout.toLocaleString('fr-FR'),lance=I.antivirus!==null,raison=empechementAntivirus(camp),relie=relies(camp).includes(I.source);
vifs.antivirus=lance?'Antivirus : encore '+secondesModele(I.antivirus-temps)+' s':'Lancer l’antivirus · '+n+' réserves, '+CONNEXION.antivirus.duree+' s';
if(ENCART.reduit)html+=`<button type="button" class="ligne" data-action="deplier">Systèmes infectés · <span data-vif="court"></span></button>`;
vifs.court=lance?'antivirus '+secondesModele(I.antivirus-temps)+' s':'Antivirus';
if(!ENCART.reduit){
vifs.manque=lance||!raison?'':raison;
return{vifs,html:'<div class="tete">Nos systèmes sont infectés</div><p>'+echapper((I.chaine?'Le camp '+nomCamp(I.source)+', infecté lui aussi, nous a contaminés':I.evasion?'L’IA évadée du camp '+nomCamp(I.source)+' nous a contaminés':'L’IA du camp '+nomCamp(I.source)+' a dérivé et nous a contaminés')+' par la connexion. Un bug nous touche toutes les '+CONNEXION.periode+' s, jusqu’à l’antivirus.')+'</p>'
+(relie?'<p class="doux">Couper la connexion ne guérit pas.</p>'+menace(I.source):'')+'<p class="manque" data-vif="manque"></p><div class="choix">'+bouton('antivirus','',{gris:!!raison,vif:'antivirus'})
+(relie?bouton('reduire','Garder la connexion')+couper(I.source):bouton('reduire','Réduire'))+'</div>'};
}
}
const demande=CAMPS_JOUEURS.find(k=>k!==camp&&enVie(k)&&etatLien(camp,k).etat==='recue'),d=detailLien(camp);
if(demande){
const non=empechementLien(camp,'repondreLien',demande,true);
vifs.lienManque=non||'';
html+='<div class="tete">'+echapper('Le camp '+nomCamp(demande)+' demande la connexion.')+'</div><p>Elle coûte '+CONNEXION.cout+' réserves à chacun.'+(vueParJoueur()?' Chacun verra ce que voit l’autre.':'')+risqueLien()+'</p>'
+(infecteParLien(demande)&&!infecteParLien(camp)&&connexions.infections[demande].source!==camp?'<p class="danger">Ses systèmes sont infectés : ils nous atteindraient '+CONNEXION.delaiChaine+' s après.</p>':'')+'<p class="manque" data-vif="lienManque"></p><div class="choix">'
+bouton('accepter','Accepter',{allie:demande,gris:!!non})+bouton('refuser','Refuser',{allie:demande})+'</div>';
}
else if(d){
const danger=dangerLien(camp,d),x=attenteLien(d,camp);
if(danger)vifs.danger=danger==='chaine'?'Ses systèmes sont infectés et nous atteignent dans '+secondesModele(x.a-temps)+' s. Coupez la connexion pour l’éviter.':danger==='evasion'&&temps>=x.a-1e-6?'Son modèle évadé est en cours de purge : interrompue, il nous infecte aussitôt. Coupez la connexion pour l’éviter.':danger==='evasion'?'Son modèle évadé nous atteint dans '+secondesModele(x.a-temps)+' s. Coupez la connexion pour l’éviter.':'Son modèle dérive ('+Math.floor(deriveDe(d)+1e-9)+' sur '+DERIVE.max+'). À '+DERIVE.max+', il nous infecte. Coupez la connexion pour l’éviter.';
html+='<div class="tete">'+echapper('Connexion avec le camp '+nomCamp(d))+'</div>'+(danger?'<p class="danger" data-vif="danger"></p>':'<p>'+(vueParJoueur()?'Chacun voit ce que l’autre voit.':'Nos bases sont connectées.')+risqueLien()+'</p>')+menace(d)
+(donPossible()?envoi(d):'')
+'<div class="choix">'+couper(d)+bouton('fermer',danger?'Garder la connexion':'Fermer',{allie:d})+'</div>';
}
return html?{html,vifs}:null;
}
function majEncartLien(){
const b=el('connexion');if(!b)return;
const camp=campLocal(),I=infecteParLien(camp)?connexions.infections[camp].t:null;
if(ENCART.infection!==I){ENCART.infection=I;ENCART.reduit=false;if(I!==null){ENCART.detail=null;ENCART.choisi=false;}}
for(const k of Object.keys(ENCART.ecartes))if(!relies(camp).includes(k)||dangerLien(camp,k)!==ENCART.ecartes[k])delete ENCART.ecartes[k];
if(ENCART.detail!==null&&!relies(camp).includes(ENCART.detail))ENCART.detail=null;
const K=contenuEncartLien(camp);
if(!K){if(ENCART.sig){ENCART.sig='';b.innerHTML='';b.className='cache';}return;}
if(K.html!==ENCART.sig){ENCART.sig=K.html;b.className='';b.innerHTML=K.html;}
for(const x of b.querySelectorAll('[data-vif]')){const t=K.vifs[x.dataset.vif]||'';ecrireTexte(x,t);if(x.hidden!==!t)x.hidden=!t;}
const g=gaucheEncart(b);
if(b.style.left!==g)b.style.left=g;
if(b.classList.contains('decale')!==!!g)b.classList.toggle('decale',!!g);
}
function clicEncartLien(e){
const x=e.target&&e.target.closest?e.target.closest('button[data-action]'):null;
if(!x||x.disabled||!enJeu||partieFinie)return;
x.blur();
const a=x.dataset.action,allie=x.dataset.allie;
if(a==='reduire')ENCART.reduit=true;
else if(a==='deplier')ENCART.reduit=false;
else if(a==='fermer')fermerDetail(campLocal(),allie);
else if(a==='couper')ordonner({type:'couperLien',allie});
else if(a==='antivirus')ordonner({type:'antivirus'});
else if(a==='demanderDon')ordonner({type:'demanderDon',allie});
else if(/^donner\d+$/.test(a))ordonner({type:'donner',allie,montant:+a.slice(6)});
else ordonner({type:'repondreLien',allie,oui:a==='accepter'});
majEncartLien();majBandeauCamps();
}
if(el('connexion'))el('connexion').addEventListener('click',clicEncartLien);
const ENCART_TREVE={ecarte:null,sig:''};
function joueursEnTreve(){return membresTreve().filter(k=>!camps[k].ia&&k!==campLocal());}
function treveProposable(camp){return iaHostile!==null&&enVie(camp)&&empechementTreve(camp,true)===null&&!dansTreve(camp)&&(hostileEnPhase()||guerreHostile()&&(iaHostile.base.numero>0||baseConnue(cleVue(camp))));}
function boutonTreve(camp){
if(MISSION||iaHostile===null||!enVie(camp)||alliance)return null;
const s=resteTreve(camp);
if(s!==null&&baseFinie())return[null,'Fin de la trêve dans '+Math.ceil(s)+' s','L’IA hostile est vaincue : les combats reprennent après ce délai.'];
if(s!==null)return['oui','Rupture dans '+Math.ceil(s)+' s · annuler','La trêve tient encore jusque-là. Cliquez pour y rester.'];
if(dansTreve(camp))return['non',treveEnVigueur(camp)?'En trêve · rompre':'Trêve proposée · retirer','Rompre : les combats reprennent après '+IA_HOSTILE.treve.preavis+' s de préavis.'];
return treveProposable(camp)?['oui',joueursEnTreve().length?'Accepter la trêve':'Proposer une trêve','Trêve avec chaque camp qui l’accepte, jusqu’à la défaite de l’IA hostile.']:null;
}
function signatureTreve(){const B=iaHostile===null?null:boutonTreve(campJoueur);return B?'t'+B[0]+membresTreve().join('')+B[1].replace(/[0-9]+/g,''):'';}
function htmlTreve(){
const B=boutonTreve(campJoueur);if(!B)return '';
return `<div class="treve"><button type="button" class="lien" data-treve="${B[0] || ''}"${B[0] ? '' : ' disabled'} title="${echapper(B[2])}">${echapper(B[1])}</button></div>`;
}
function majEncartTreve(){
const b=el('treve');if(!b)return;
const camp=campLocal(),P=iaHostile===null?[]:joueursEnTreve(),E=ENCART_TREVE.ecarte;
if(iaHostile===null)ENCART_TREVE.ecarte=null;else if(E)ENCART_TREVE.ecarte=E.filter(k=>P.includes(k));
const html=MISSION||partieFinie||iaHostile===null||(ENCART_TREVE.ecarte&&P.every(k=>ENCART_TREVE.ecarte.includes(k)))||!treveProposable(camp)?''
:'<div class="tete">'+(P.length?echapper('Le camp '+P.map(nomCamp).join(', ')+' propose une trêve'):'Faire front contre l’IA hostile ?')+'</div><p>Les camps qui acceptent la trêve cessent de se combattre jusqu’à la défaite de l’IA. '
+(campsEnJeu().some(k=>camps[k].ia&&enVie(k))?'Les ordinateurs acceptent. ':'')+'Qui refuse reste l’ennemi de tous.</p><p class="doux">On peut la rompre à tout moment, avec '+IA_HOSTILE.treve.preavis+' s de préavis. L’IA hostile, elle, se renforcera.</p><div class="choix"><button type="button" data-treve="oui">'
+(P.length?'Accepter la trêve':'Proposer la trêve')+'</button><button type="button" data-treve="plus">'+(P.length?'Refuser':'Plus tard')+'</button></div>';
if(html!==ENCART_TREVE.sig){ENCART_TREVE.sig=html;b.innerHTML=html;b.className=html?'':'cache';}
if(!html)return;
const c=el('connexion'),h=c&&!c.classList.contains('cache')?c.getBoundingClientRect().height+8:0,bas=h?Math.round(190+h)+'px':'';
if(b.style.bottom!==bas)b.style.bottom=bas;
const g=gaucheEncart(b);
if(b.style.left!==g)b.style.left=g;
if(b.classList.contains('decale')!==!!g)b.classList.toggle('decale',!!g);
}
if(el('treve'))el('treve').addEventListener('click',e=>{
const x=e.target&&e.target.closest?e.target.closest('button[data-treve]'):null;
if(!x||!enJeu||partieFinie)return;
x.blur();
ENCART_TREVE.ecarte=joueursEnTreve();
if(x.dataset.treve==='oui')ordonner({type:'treveHostile',oui:true});
majEncartTreve();majBandeauCamps();
});
const FENETRE_IA={repliee:false,auto:false,encart:false,attente:[],journal:[],allies:{}};
const LARGEUR_FENETRE_IA=506;
function reinitialiserFenetreIA(){FENETRE_IA.auto=FENETRE_IA.encart=FENETRE_IA.repliee=false;FENETRE_IA.attente=[];FENETRE_IA.journal=[];FENETRE_IA.allies={};const b=el('fenetreIA');if(b&&!b.classList.contains('cache'))b.className='cache';}
function noterAttaqueIA(cle,c){
if(mondeMuet||cle==='vol'||cle==='brouillage')return;
FENETRE_IA.attente=FENETRE_IA.attente.filter(a=>a.cle!==cle).concat({cle,id:c.id,nom:c.def.nom,camp:c.camp,x:c.x,y:c.y,rayon:c.rayon||0,t:temps});
}
function majJournalIA(camp){
const F=FENETRE_IA;
F.attente=F.attente.filter(a=>{
if(!(rechargeModele(camp,a.cle)>0))return temps-a.t<5;
const b=entiteParId(a.id),E=b&&!b.mort?b.arret||b.retournee:null;
if(E&&E.par===camp)F.journal=F.journal.filter(l=>l.cle!==a.cle).concat(Object.assign({},a,{fin:temps+E.reste}));
return false;
});
if(!F.journal.length)return;
const sansModele=generationEnService(camp)===0;
F.journal=F.journal.filter(l=>{
if(sansModele||temps>=l.fin-1e-6||!enVie(l.camp)||!hostile(camp,l.camp))return false;
if(l.cle==='zone')return true;
const b=entiteParId(l.id);
if(!b||b.mort)return!pointVuLocal(l.x,l.y,l.rayon);
if(b.camp!==l.camp)return!vueLocale(b);
const E=b.arret||b.retournee;
if(!E||E.par!==camp)return false;
l.fin=temps+E.reste;
return true;
});
}
function evenementsIA(camp,journal,allie){
const L=[],C=camps[camp],dire=(genre,texte,s)=>L.push({genre,texte,s:s===undefined||s===null?null:s});
if(!C||!calculActif()||!enVie(camp))return L;
const chez=id=>'camp '+nomCamp(id),pluriel=(n,mot)=>n+' '+mot+(n>1?'s':'');
const G={},grouper=(cle,b,fin,s)=>{const g=G[cle]||(G[cle]={n:0,s:0,nom:b.def.nom,fin});g.n++;g.s=Math.max(g.s,s);};
if(C.incident>0)dire('subi','Incident de '+(allie?'son':'notre')+' modèle : attaques coupées',C.incident);
if(modeleEchappe(camp))dire('subi',(allie?'Son':'Notre')+' modèle s’est évadé : aucun modèle en service');
for(let i=0;i<ents.length;i++){
const b=ents[i];
if(b.est!=='batiment'||b.mort||b.camp!==camp)continue;
const F=foyerDe(b),E=b.arret||b.retournee;
if(F&&F.purge!==null&&F.purge!==undefined)grouper('purge',b,'purge du centre infecté',F.purge);
else if(E&&!E.incident&&!arretDePic(b))grouper((b.arret?'a':'r')+E.par+(E.hostile==='lien'?'l':''),b,
b.arret?'à l’arrêt ('+(E.hostile==='lien'?'système infecté':E.hostile?'IA hostile':chez(E.par))+')':'sous contrôle '+(E.hostile?'de l’IA hostile':'du '+chez(E.par)),E.reste);
if(usineRalentie(b))grouper('u',b,'ralentie (système infecté)',connexions.ralentis[b.id].fin-temps);
}
for(const k in G){const g=G[k];dire('subi',(g.n>1?pluriel(g.n,'bâtiment'):g.nom)+' : '+g.fin,g.s);}
if(C.vol)dire('subi','Vol de '+(allie?'ses':'nos')+' ressources ('+chez(C.vol.par)+') : '+Math.floor(C.vol.pris||0)+' pris',C.vol.reste);
if(C.brouille)dire('subi',!C.brouille.hostile?'Radars et satellites brouillés ('+chez(C.brouille.par)+')':C.brouille.hostile==='lien'?'Radars et satellites aveugles (système infecté)'
:(aVeille(camp)?'Minicarte et radars brouillés':'Minicarte brouillée')+' (IA hostile)',C.brouille.reste);
if(C.sabotage)dire('subi','Production ralentie (IA hostile)',C.sabotage.reste);
if(connexions!==null){
const atteint=allie?' l’atteint':' nous atteint';
if(infecteParLien(camp)){const I=connexions.infections[camp];dire('subi',(allie?'Ses':'Nos')+' systèmes sont infectés : antivirus '+(I.antivirus===null?'à lancer':'en cours'),I.antivirus===null?null:I.antivirus-temps);}
for(const x of connexions.attente)if(x.chaine){if(x.vers===camp)dire('subi','L’infection du '+chez(x.de)+atteint,x.a-temps);else if(x.de===camp&&!allie)dire('subi','Notre infection atteint le '+chez(x.vers),x.a-temps);}
else if(x.vers===camp){const passe=temps>=x.a-1e-6;
dire('subi',passe?'Modèle évadé du '+chez(x.de)+' : purge en cours, infection si elle échoue':'Le modèle évadé du '+chez(x.de)+atteint,passe?null:x.a-temps);}
else if(x.de===camp&&!allie){const passe=temps>=x.a-1e-6;dire('subi',passe?'Notre modèle évadé : purge en cours, le '+chez(x.vers)+' est infecté si elle échoue':'Notre modèle évadé atteint le '+chez(x.vers),passe?null:x.a-temps);}
if(!allie)for(const k of relies(camp))if(dangerLien(camp,k)==='derive')dire('subi','Dérive du modèle du '+chez(k)+', relié à nous : '+Math.floor(deriveDe(k)+1e-9)+' sur '+DERIVE.max);
}
if(allie)return L;
if(!incidentEnCours(camp)&&deriveDe(camp)>=DERIVE.avertissements[0])dire('subi','Dérive de notre modèle : '+texteDeriveBarre(camp)+' sur '+DERIVE.max);
if(hostileEnPhase())dire('hostile','IA hostile : '+pluriel(foyersHostiles(),'foyer')+(foyersDuCamp(camp).length?', dont '+foyersDuCamp(camp).length+' chez nous':''));
if(guerreHostile()){
const connue=baseConnue(cleVue(camp));
if(iaHostile.base.numero>0)dire('hostile','IA hostile : ses androïdes attaquent');
if(connue)dire('hostile',equipesVivantes().length===1?'IA hostile : détruisez son centre de données':'IA hostile : sa base est trouvée');
else if(baseTrouvee())dire('hostile','IA hostile : sa base est trouvée par un autre camp');
}
if(dansTreve(camp)){
const s=resteTreve(camp);
if(s!==null)dire('hostile',baseFinie()?'IA hostile vaincue : fin de la trêve':'Trêve : nous la rompons',s);
else dire('hostile',treveEnVigueur(camp)?'Trêve en vigueur contre l’IA hostile':'Trêve proposée : aucun adversaire n’y est pour l’instant');
if(!baseFinie())for(const k of membresTreve())if(k!==camp&&iaHostile.treve.preavis[k]!==undefined)dire('hostile','Trêve : le '+chez(k)+' la rompt',Math.max(0,iaHostile.treve.preavis[k]-temps));
}
const J=journal||[],zone=J.some(l=>l.cle==='zone');
for(const l of J)dire('nous',ATTAQUES[l.cle].nom+(l.cle==='zone'?'':' : '+l.nom)+' ('+chez(l.camp)+')',l.fin-temps);
for(const id of campsEnJeu())if(id!==camp&&enVie(id)){const V=camps[id];
if(V.vol&&V.vol.par===camp)dire('nous','Vol de ressources ('+chez(id)+') : '+Math.floor(V.vol.pris||0)+' pris',V.vol.reste);
if(V.brouille&&V.brouille.par===camp)dire('nous','Brouillage ('+chez(id)+')',V.brouille.reste);}
let n=0,s=0;
if(!zone)for(let i=0;i<ents.length;i++){const b=ents[i];if(b.est!=='batiment'||b.mort||b.camp===camp||!hostile(camp,b.camp))continue;
const E=b.arret||b.retournee;if(E&&E.par===camp&&!E.incident&&vueLocale(b)&&!J.some(l=>l.id===b.id)){n++;s=Math.max(s,E.reste);}}
if(n)dire('nous','Nos attaques : '+pluriel(n,'bâtiment')+' sous leur effet',s);
const lab=laboratoireDe(camp);
if(lab&&(lab.recherche||lab.gardeFou)){const pause=!bilanElectricite(camp,true).servis.has(lab.id)?' (en pause)':'';
if(lab.recherche)dire('info','Recherche de la génération '+lab.recherche.gen+pause,lab.recherche.reste);
if(lab.gardeFou)dire('info','Pose du garde-fou '+lab.gardeFou.niveau+pause,lab.gardeFou.reste);}
for(const id of campsEnJeu())if(id!==camp&&enVie(id)&&camps[id].incident>0)dire('info','Incident du modèle ('+chez(id)+')',camps[id].incident);
return L;
}
function raisonBoutonModele(lab,cle,parade){
return parade?empechementDefenseModele(lab,cle)
:cle==='brouillage'&&!galeriesActives()&&!brouillardActif()?'Ni radar de veille ni lanceur de satellites dans cette partie (galeries de tir et brouillard de guerre décochés).'
:empechementAttaque(lab,cle);
}
function majBoutonModele(b,lab){
const cle=b.dataset.modele,raison=raisonBoutonModele(lab,cle,!!b.dataset.defenseModele);
ecrireTexte(b.querySelector('.c'),etiquetteModele(lab.camp,cle));
if(b.disabled!==!!raison)b.disabled=!!raison;
const titre=raison?raison+' '+b.dataset.titre:b.dataset.titre;
if(b.title!==titre)b.title=titre;
b.classList.toggle('actif',!!(mode&&mode.type==='modele'&&mode.id===lab.id&&mode.cle===cle));
}
function ecrireEvenementsIA(z,L){
const D=[...z.children].filter(d=>d.tagName==='DIV'),fin=D.length<z.children.length?z.lastChild:null;
while(D.length>L.length)D.pop().remove();
while(D.length<L.length){const d=document.createElement('div');d.innerHTML='<span></span><b></b>';z.insertBefore(d,fin);D.push(d);}
L.forEach((x,i)=>{const d=D[i];if(d.className!==x.genre)d.className=x.genre;ecrireTexte(d.firstChild,x.texte);ecrireTexte(d.lastChild,x.s===null?'':secondesModele(x.s)+' s');});
}
function majAlliesIA(z,camp){
const R=relies(camp);let s=z.querySelector('section');
if(!R.length){if(s)s.remove();return;}
if(!s){s=document.createElement('section');z.appendChild(s);}
for(const d of[...s.children])if(!R.includes(d.dataset.camp))d.remove();
R.forEach((id,i)=>{
let d=[...s.children].find(x=>x.dataset.camp===id);
if(!d){d=document.createElement('div');d.dataset.camp=id;d.innerHTML='<button type="button" data-action="allie"><span class="fleche">▾</span><span class="nom"></span></button><div class="detail"></div>';s.insertBefore(d,s.children[i]||null);}
const L=evenementsIA(id,[],true),ouvert=FENETRE_IA.allies[id]===true,classe='allie'+(ouvert?'':' ferme')+(L.length?' touche':''),b=d.firstChild;
if(d.className!==classe)d.className=classe;
if(b.getAttribute('aria-expanded')!==String(ouvert))b.setAttribute('aria-expanded',String(ouvert));
ecrireTexte(b.lastChild,'Camp '+nomCamp(id)+' : '+(L.length?L.length+(L.length>1?' attaques':' attaque'):'aucune attaque')+' en cours');
ecrireEvenementsIA(d.lastChild,ouvert?L:[]);
});
}
function majFenetreIA(){
const b=el('fenetreIA');if(!b)return;
const camp=campLocal();
if(MISSION||partieFinie||!calculActif()||!camps[camp]||!enVie(camp)){if(!b.classList.contains('cache'))b.className='cache';return;}
if(!b.firstChild){
const bouton=(cle,T,parade)=>`<button type="button" class="modele${parade ? ' parade' : ''}" data-modele="${cle}"${parade ? ' data-defense-modele="1"' : ''} data-titre="${echapper(parade ? aideDefense(cle) : aideAttaque(cle))}">${echapper(T[cle].nom)}<span class="c"></span></button>`;
b.innerHTML='<button type="button" class="tete" data-action="replier"><span class="fleche">▾</span><b>IA</b><span class="compte"></span></button><div class="corps">'
+'<div class="ordres"><div class="lib">Attaquer</div>'+CLES_ATTAQUES.map(k=>bouton(k,ATTAQUES)).join('')+'<div class="lib">Se défendre</div>'+CLES_DEFENSES.map(k=>bouton(k,DEFENSES_MODELE,true)).join('')+'</div><div class="sans"></div><div class="liste"></div></div>';
}
majJournalIA(camp);
const encart=['connexion','treve'].some(id=>{const x=el(id);return!!x&&!x.classList.contains('cache');});
if(encart!==FENETRE_IA.encart){FENETRE_IA.encart=encart;
if(encart&&innerWidth<=1150&&!FENETRE_IA.repliee)FENETRE_IA.repliee=FENETRE_IA.auto=true;
else if(!encart&&FENETRE_IA.auto)FENETRE_IA.repliee=FENETRE_IA.auto=false;}
const c=el('bandeauCamps'),haut=c&&!c.classList.contains('cache')?Math.round(c.getBoundingClientRect().bottom+6):52,max=Math.max(60,innerHeight-190-haut);
const L=evenementsIA(camp,FENETRE_IA.journal),lab=laboratoireDe(camp),classe=FENETRE_IA.repliee?'repliee':max<330&&!(encart&&innerWidth<=1150)?'ouverte large':'ouverte';
if(b.className!==classe)b.className=classe;
ecrireTexte(b.querySelector('.compte'),L.length?L.length+' en cours':'rien en cours');
b.querySelector('.compte').classList.toggle('subi',L.some(x=>x.genre==='subi'));
const z=b.querySelector('.liste');
ecrireEvenementsIA(z,L);
majAlliesIA(z,camp);
const ordres=b.querySelector('.ordres'),sans=b.querySelector('.sans');
if(ordres.hidden===!!lab)ordres.hidden=!lab;
if(sans.hidden!==!!lab)sans.hidden=!!lab;
if(lab)for(const x of ordres.querySelectorAll('button'))majBoutonModele(x,lab);
else ecrireTexte(sans,ents.some(e=>e.est==='batiment'&&!e.mort&&e.camp===camp&&e.def.calcul&&e.def.calcul.genre==='laboratoire')?'Attaques et défenses : dès que le laboratoire d’IA sera construit.':'Attaques et défenses : construisez un laboratoire d’IA.');
if(b.style.top!==haut+'px')b.style.top=haut+'px';
if(b.style.maxHeight!==max+'px')b.style.maxHeight=max+'px';
}
function clicFenetreIA(e){
const x=e.target&&e.target.closest?e.target.closest('button'):null;
if(!x||x.disabled||!enJeu||partieFinie)return;
x.blur();
const lab=laboratoireDe(campLocal()),cle=x.dataset.modele;
if(x.dataset.action==='replier'){FENETRE_IA.repliee=!FENETRE_IA.repliee;FENETRE_IA.auto=false;}
else if(x.dataset.action==='allie'){const id=x.parentNode.dataset.camp;if(FENETRE_IA.allies[id])delete FENETRE_IA.allies[id];else FENETRE_IA.allies[id]=true;}
else if(cle&&lab){
if(cle==='couper')ordonner({type:'defenseModele',id:lab.id,cle});
else commencerViseeModele(lab.id,cle,!!x.dataset.defenseModele,true);
}
majFenetreIA();
}
if(el('fenetreIA')){
el('fenetreIA').addEventListener('click',e=>clicFenetreIA(e));
el('fenetreIA').addEventListener('contextmenu',e=>{e.preventDefault();if(mode&&mode.type==='modele')mode=null;});
}
function gaucheEncart(b){
let d=0;const h=b.getBoundingClientRect().top-6;
for(const id of['bandeauCamps','fenetreIA']){const z=el(id),B=z&&!z.classList.contains('cache')?z.getBoundingClientRect():null;if(B&&((B.bottom>h&&(id!=='fenetreIA'||FENETRE_IA.repliee||innerWidth>1150||FENETRE_IA.encart))||(id==='fenetreIA'&&!FENETRE_IA.repliee&&(innerWidth>1150||FENETRE_IA.encart))))d=Math.max(d,z.classList.contains('large')?B.left+LARGEUR_FENETRE_IA:B.right);}
return d?Math.round(d+8)+'px':'';
}
function htmlFoyersCamp(id){const n=foyersDuCamp(id).length;return n?`<span class="foyers" title="Centres infectés par l’IA hostile">${n} infecté${n > 1 ? 's' : ''}</span>`:'';}
function htmlFoyersTotal(){
if(!hostileEnPhase())return '';
const n=foyersHostiles();
return `<div class="hostile" title="Purgez ou détruisez tous les centres infectés pour éradiquer l’IA hostile.">IA HOSTILE : ${n} foyer${n > 1 ? 's' : ''}</div>`;
}
function construireBarrePouvoirs(){
const zone=el('pouvoirs');zone.innerHTML='';
if(!pouvoirsActifs[campJoueur])return;
for(const P of POUVOIRS[camps[campJoueur].faction]){
const b=document.createElement('button');
b.className='pouvoir'+(P.super?' super':'');b.id='pv_'+P.cle;b.title=P.desc;
b.innerHTML=`<b>${P.nom}</b><br><span class="c"></span>`;
b.onclick=()=>{
if(!P.cible){ordonner({type:'pouvoir',cle:P.cle});return;}
mode={type:'pouvoir',cle:P.cle};message('Choisissez la cible (clic gauche). Clic droit pour annuler.');
};
zone.appendChild(b);
}
}
function bombesDuBombardier(u){
if(roleMonde!=='invite')return u.munitions;
const b=ents.find(e=>e.est==='batiment'&&!e.mort&&e.camp===u.camp&&estBaseFurtive(e));
return b?bombesABord(b):0;
}
function etatAvion(u){
const coupe=armesCoupees(u);
if(u.def.bombardier){
const n=bombesDuBombardier(u),max=u.def.munitions;
if(u.phase==='sol')return coupe?'Cloué au sol : base à l’arrêt':u.rearmeT>0&&n<max&&u.base&&u.base.bombes&&u.base.bombes.stock>0?'Chargement d’une bombe ('+Math.ceil(u.rearmeT)+' s)'
:n<1?(u.ordre?'Attend une bombe pour partir':'Au sol, aucune bombe à bord'):'Stationné, prêt à décoller';
if(u.phase==='approche'||(n<1&&u.phase==='vol'))return u.base||roleMonde==='invite'?'Retour à la base':'Sans bombe : aucune base libre';
}
switch(u.phase){
case 'sol':return coupe?'Cloué au sol : aéroport à l’arrêt':u.munitions<u.def.munitions?'Réarmement ('+Math.ceil(Math.max(0,u.rearmeT))+' s)':'Stationné, prêt à décoller';
case 'sortie':return 'Roule vers la piste';
case 'decollage':return 'Décollage';
case 'approche':return 'Retour à l’aéroport';
case 'finale':return 'Atterrissage';
case 'roulage':case 'rangement':return 'Roule vers sa place';
}
if(u.munitions<=0)return u.base?'Retour à l’aéroport':'Sans munitions : aucun aéroport libre';
if(coupe)return 'Armes coupées : aéroport à l’arrêt';
if(u.cible)return 'Passe d’attaque';
if(u.ordre&&u.ordre.combat===true&&!pointVuLocal(u.ordre.cx,u.ordre.cy,u.ordre.cr))return 'Passe d’attaque';
if(u.ordre)return u.ordre.type==='rentrer'?'Retour à l’aéroport':u.ordre.type==='attaqueDeplacement'?'Patrouille offensive':'En route';
return 'En attente (cercle)';
}
function etatUnite(u){
if(u.def.avion)return etatAvion(u);
if(u.def.ouvrier){
if(!u.ordre)return 'Disponible';
if(u.ordre.type==='construire')return 'Construction';
if(u.ordre.type==='reparer')return 'Réparation';
if(u.ordre.type==='capturer'){
const K=u.ordre.bat&&u.ordre.bat.capture;
if(!u.travaille)return 'Capture : en route vers la pompe';
if(K&&K.conteste)return 'Capture : contestée (ouvriers ennemis sur place)';
return 'Capture'+(K&&K.equipe===equipeDe(u.camp)?' : '+Math.ceil(EXTRACTEUR.duree-K.t-1e-9)+' s':'');
}
if(u.ordre.type==='aller'&&u.ordre.capture===true)return 'Capture : en route vers la pompe';
return 'En mouvement';
}
if(u.def.collecteur){
const ch=Math.floor(u.charge||0)+' / '+u.def.capacite;
if(u.attenteDepot)return 'Chargé ('+ch+') : aucun dépôt ni QG pour décharger';
const o=u.ordre;
if(!o)return u.gare?'À l’arrêt (clic droit sur un champ pour reprendre)':(noeuds.some(n=>n.reste>0)?'Reprend la récolte…':'Plus aucun champ de minerai');
if(o.type!=='recolter')return 'En mouvement ('+ch+')';
if(o.retour)return u.travaille?'Déchargement ('+ch+')':'Rapporte le minerai ('+ch+')';
return u.travaille?'Chargement ('+ch+')':'Vers le champ de minerai ('+ch+')';
}
if(u.def.repare){
const p=u.cibleSoin;
if(p&&!p.mort)return(u.travaille?(u.def.soigne==='infanterie'&&p.est!=='batiment'?'Soigne : ':'Répare : '):'Rejoint : ')+p.def.nom;
return u.ordre?'En mouvement':'Disponible : soigne seul les alliés proches';
}
if(u.cible)return 'Au combat';
if(u.ordre&&u.ordre.combat===true&&!pointVuLocal(u.ordre.cx,u.ordre.cy,u.ordre.cr))return 'Au combat';
if(u.ordre)return u.ordre.type==='attaqueDeplacement'?'Progression offensive':'En mouvement';
return 'En position';
}
function suffixeCamp(e){
if(e.camp===campJoueur)return '';
if(e.camp==='N')return ' ('+FACTIONS.neutre.nom+')';
if(e.camp==='Z')return ' ('+FACTIONS.iaHostile.nom+')';
const coul=!MISSION&&couleurCamp(e.camp)?', '+nomCamp(e.camp):'';
return allies(e.camp,campJoueur)?' (allié'+coul+')':' (ennemi'+coul+')';
}
function descriptionFiche(e){return e.camp==='Z'?e.def.desc.replace(/ de (Halden|Karsk)(?![a-zà-ÿ])/,' de l’IA hostile'):e.def.desc;}
function construirePanneau(){
const infos=el('infos'),actions=el('actions');
infos.innerHTML='';actions.innerHTML='';
if(!selection.length){
infos.innerHTML=`<h3>${faction(campJoueur).nom}</h3><div class="desc">Sélectionnez une unité ou un bâtiment.<br>
      Clic gauche : sélectionner · Clic droit : ordonner · Glisser : sélection multiple.<br>
      Barre du bas : construire et produire sans rien sélectionner (F1 à F4 : onglets).</div>`;
return;
}
const e=selection[0],mien=e.camp===campJoueur;
if(selection.length>1){
const compte={};
for(const s of selection)compte[s.def.nom]=(compte[s.def.nom]||0)+1;
infos.innerHTML=`<h3>${selection.length} unités</h3><div class="desc">`+
Object.entries(compte).map(([n,k])=>`${k} × ${n}`).join('<br>')+'</div>';
}else if(e.camp==='Z'){
infos.innerHTML=`${htmlVignette(e.est === 'unite' ? 'unite' : 'batiment', e.type, factionVignette(e), 'vign')}<h3>${e.def.nom}${suffixeCamp(e)}</h3>
      <div class="barrePv"><i id="ipv"></i></div><div class="ligne" id="ipvt"></div><div class="ligne" id="ietat"></div>
      <div class="desc">${descriptionFiche(e)}</div>`;
}else if(e.est==='unite'){
infos.innerHTML=`${htmlVignette('unite', e.type, factionVignette(e), 'vign')}<h3>${e.def.nom}${suffixeCamp(e)}</h3><div class="desc">${e.def.desc}</div>
      <div class="barrePv"><i id="ipv"></i></div><div class="ligne" id="ipvt"></div>
      <div class="ligne" id="ietat"></div><div class="ligne" id="iaura"></div>`;
}else if(estGalerie(e)){
infos.innerHTML=`${htmlVignette('batiment', e.type, factionVignette(e), 'vign')}<h3>${e.def.nom}${suffixeCamp(e)}</h3>
      <div class="barrePv"><i id="ipv"></i></div><div class="ligne" id="ipvt"></div><div class="ligne" id="ietat"></div>
      <div class="desc">${e.def.desc}</div>`;
}else if(estExtracteur(e)){
infos.innerHTML=`${htmlVignette('batiment', e.type, factionVignette(e), 'vign')}<h3>${e.def.nom}</h3>
      <div class="barrePv"><i id="ipv"></i></div><div class="ligne" id="ipvt"></div><div class="ligne" id="iproprio"></div>
      <div class="ligne" id="irevenu"></div><div class="ligne" id="ietat"></div><div class="desc">${e.def.desc}</div>`;
}else if(estImmeuble(e)){
infos.innerHTML=`${htmlVignette('batiment', e.type, factionVignette(e), 'vign')}<h3>${e.def.nom}${e.quartier ? ' · ' + echapper(e.quartier) : ''}</h3>
      ${e.ruine ? '' : '<div class="barrePv"><i id="ipv"></i></div><div class="ligne" id="ipvt"></div>'}<div class="ligne" id="iproprio"></div>
      <div class="ligne" id="ietat"></div><div class="desc">${e.ruine ? 'En ruine : un obstacle, pour toute la partie.' : e.def.desc}</div>`;
}else if(e.def.defense){
infos.innerHTML=`${htmlVignette('batiment', e.type, factionVignette(e), 'vign')}<h3>${e.def.nom}${suffixeCamp(e)}</h3>
      <div class="barrePv"><i id="ipv"></i></div><div class="ligne" id="ipvt"></div><div class="ligne" id="ietat"></div>
      <div class="ligne" id="idef"></div><div class="desc">${e.def.desc}</div>`;
}else if(e.def.calcul&&e.def.calcul.genre==='laboratoire'&&mien&&calculActif()&&!e.enCours){
infos.innerHTML=`${htmlVignette('batiment', e.type, factionVignette(e), 'vign')}<h3>${e.def.nom}${suffixeCamp(e)}</h3>
      <div class="barrePv"><i id="ipv"></i></div><div class="ligne" id="ipvt"></div><div class="ligne" id="ietat"></div>
      <div class="deleg" id="ideleg"><span class="t">Délégués :</span>${CLES_DELEGUES.map(k => `<label data-cle="${k}"><input type="checkbox">${DELEGUES[k].court}</label>`).join('')}</div>`;
const id=e.id;
for(const l of infos.querySelectorAll('#ideleg label')){
const inp=l.querySelector('input'),cle=l.dataset.cle;
inp.onchange=()=>{ordonner({type:'delegue',id,cle,actif:inp.checked});rafraichirDelegues();};
}
}else{
infos.innerHTML=`${htmlVignette('batiment', e.type, factionVignette(e), 'vign')}<h3>${e.def.nom}${suffixeCamp(e)}</h3><div class="desc">${e.def.desc}</div>
      <div class="barrePv"><i id="ipv"></i></div><div class="ligne" id="ipvt"></div><div class="ligne" id="ietat"></div>`;
}
if(!mien)return;
const F=faction(campJoueur);
const ajouter=(html,titre,fn,extra)=>{
const b=document.createElement('button');b.className='act';b.innerHTML=html;b.title=titre||'';
b.onclick=fn;if(extra)extra(b);actions.appendChild(b);return b;
};
const unites=selection.filter(s=>s.est==='unite');
if(unites.length&&unites.every(u=>u.def.ouvrier)){
for(const t of batimentsConstructibles(F)){
if(!t||!BATIMENTS[t]||!autorise('batiments',t)||TYPES_CALCUL.includes(t))continue;
const D=BATIMENTS[t];
ajouter(`${D.nom}<span class="c">${D.cout} réserves</span>`,D.desc+(D.requiert?' Nécessite : '+BATIMENTS[D.requiert].nom+'.':''),
()=>{mode={type:'placer',bat:t};},
b=>{b.dataset.cout=D.cout;if(D.requiert)b.dataset.requiert=D.requiert;
if(D.galerie||D.defense||D.satellite||D.calcul||D.bombes){b.dataset.limite=t;b.dataset.titre=b.title;}});
}
}
if(unites.length&&unites.some(u=>(u.def.arme||u.def.repare)&&!u.def.ouvrier)){
ajouter('Attaque-déplacement<span class="c">touche A</span>','Les unités avancent et engagent tout ennemi en chemin ; les réparateurs soignent les blessés en route.',()=>{mode={type:'attaque'};});
}
if(unites.length){
if(unites.every(estBombardier))ajouter('Retour à la base<span class="c">touche S</span>','Le bombardier rentre se poser et attend sur sa place. Pour attaquer : clic droit sur une galerie de tir ennemie, même fermée.',arreter);
else if(unites.every(u=>u.def.avion))ajouter('Retour à l’aéroport<span class="c">touche S</span>','Les avions rentrent se poser et attendent sur leur place.',arreter);
else ajouter('Arrêt<span class="c">touche S</span>','Annule les ordres en cours.'+(calculActif()&&deleguesDe(campLocal())?' Les délégués n’y touchent plus avant votre prochain ordre.':'')+(unites.some(u=>u.def.avion)?' Les avions rentrent à leur aéroport.':''),arreter);
}
if(selection.length===1&&estImmeuble(e)&&!e.ruine&&e.occupants.length){
const id=e.id;
ajouter('Faire sortir<span class="c">'+e.occupants.length+' occupant'+(e.occupants.length>1?'s':'')+'</span>',
'Tous les occupants sortent ensemble, sans ordre, sur les cases libres autour ; l’immeuble redevient neutre et garde ses dégâts.',
()=>ordonner({type:'sortir',cibleId:id}));
}
if(selection.length===1&&e.est==='batiment'&&!e.enCours){
if(foyerDe(e)){
const id=e.id;
ajouter(`Purger<span class="c">${IA_HOSTILE.purge.duree} s, gratuit</span>`,
'Met ce bâtiment à l’arrêt '+IA_HOSTILE.purge.duree+' s, puis le guérit. Un seul dégât annule la purge : elle repart alors de zéro. À la fin, votre modèle est remis à zéro et la recherche en cours est perdue ; garde-fous et données restent.',
()=>ordonner({type:'purger',ids:[id]}),
b=>{b.dataset.purge='1';b.dataset.titre=b.title;b.classList.add('purge');});
}
if(e.type==='qg'&&infecteParLien(e.camp))
ajouter(`Antivirus<span class="c">${CONNEXION.antivirus.cout} réserves</span>`,
'Guérit nos systèmes, infectés par l’IA d’un allié, en '+CONNEXION.antivirus.duree+' s. Payé au lancement, jamais remboursé ; les bugs continuent jusqu’à la fin. Modèle, données et garde-fous restent.',
()=>ordonner({type:'antivirus'}),b=>{b.dataset.antivirus='1';b.dataset.titre=b.title;b.classList.add('purge');});
const prod=(F.production[e.type]||[]).filter(t=>autorise('unites',t));
for(const t of prod){
const D=UNITES[t];
ajouter(`${D.nom}<span class="c">${D.cout} réserves</span><span class="n" data-type="${t}"></span>`,
D.desc+' Clic droit : retirer de la file.',()=>commanderDepuisPanneau(e,t),
b=>{b.dataset.cout=D.cout;b.dataset.unite=t;if(D.avion)b.dataset.avion='1';if(D.forme==='helico')b.dataset.helico='1';
b.oncontextmenu=ev=>{ev.preventDefault();ordonner(!e.file.includes(t)&&(D.avion||D.forme==='helico')?{type:'retirer',unite:t}:{type:'retirer',batId:e.id,unite:t});};});
}
if(prod.length){
const f=document.createElement('div');f.className='file';f.id='ifile';actions.appendChild(f);
}
if(estGalerie(e)&&galeriesActives()){
const G=e.def.galerie,id=e.id;
ajouter(`Fabriquer un missile<span class="c">${G.coutMissile} réserves</span>`,
'Fabrique un missile ('+G.tempsMissile+' s, payé à la commande, sans remboursement). '+
(G.lanceurs>1?'Deux lanceurs : deux missiles au plus, prêts ou en fabrication.':'Un seul lanceur : un missile au plus, prêt ou en fabrication.')+
' La fabrication n’avance que galerie fermée.',
()=>ordonner({type:'fabriquerMissile',id}),
b=>{b.dataset.galFab='1';b.dataset.titre=b.title;});
if(G.lourd)ajouter(`Fabriquer un missile lourd<span class="c">${G.lourd.cout} réserves</span>`,
'Fabrique un missile lourd ('+G.lourd.temps+' s, payé à la commande, sans remboursement) : '+G.lourd.degats+' dégâts, rayon '+G.lourd.rayon+
', vol de '+G.lourd.vol+' s en haute altitude (seule la Batterie Zénith peut l’abattre). Il prend toute la galerie : seulement galerie vide, et pas de missile léger avec lui.',
()=>ordonner({type:'fabriquerMissileLourd',id}),
b=>{b.dataset.galLourd='1';b.dataset.titre=b.title;});
ajouter(`Tirer<span class="c">${etiquetteTirGalerie(e)}</span>`,
'Choisir un point de la carte (vue ou minicarte). La galerie s’ouvre et devient vulnérable pendant '+nombreFr(CYCLE_GALERIE.duree)+
' s ; départ à '+nombreFr(CYCLE_GALERIE.departs[0])+' s, impact '+CYCLE_GALERIE.vol+' s plus tard ('+(G.lourd?G.lourd.vol:8)+' s pour un missile lourd). Tout ce que la galerie contient part. L’ordre ne s’annule pas.',
()=>commencerViseeGalerie(id),
b=>{b.dataset.galTir='1';b.dataset.titre=b.title;});
}
if(estBatterie(e)&&galeriesActives()){
const X=e.def.defense,id=e.id;
ajouter(`Fabriquer une munition<span class="c">${X.coutMunition} réserves</span>`,
'Fabrique une munition d’interception ('+X.tempsMunition+' s, payée à la commande, sans remboursement). '+
X.stockMax+' au plus, prêtes ou en fabrication. Une munition par tir d’interception, réussi ou non.',
()=>ordonner({type:'fabriquerMunition',id}),
b=>{b.dataset.paraFab='1';b.dataset.titre=b.title;});
}
if(estBaseFurtive(e)&&galeriesActives()){
const X=e.def.bombes,id=e.id;
ajouter(`Fabriquer une bombe<span class="c">${X.cout} réserves</span>`,
'Fabrique une bombe anti-abri ('+X.temps+' s, payée à la commande, sans remboursement). '+X.max+
' au plus, prêtes, en fabrication ou à bord ; le bombardier les charge au sol. Deux bombes détruisent une galerie, même fermée.',
()=>ordonner({type:'fabriquerMunition',id}),
b=>{b.dataset.bombeFab='1';b.dataset.titre=b.title;});
}
if(estLanceur(e)&&brouillardActif()){
const X=e.def.satellite,id=e.id;
ajouter(`Lancer un satellite<span class="c">${X.cout} réserves</span>`,
'Prépare et lance un satellite ('+X.temps+' s, payé à la commande, sans remboursement). '+X.max+' au plus. '+
'Il montre un carré de '+Math.round(X.zone/TUILE)+' cases de côté qui descend la carte de haut en bas, puis recommence un peu plus à droite. Perdu si le lanceur est détruit.',
()=>ordonner({type:'lancerSatellite',id}),
b=>{b.dataset.satFab='1';b.dataset.titre=b.title;});
}
if(e.def.calcul&&e.def.calcul.genre==='laboratoire'&&calculActif()){
const g=Math.min(generationAcquise(e.camp)+1,MODELES.length-1),M=MODELES[g],id=e.id;
ajouter(`Rechercher la génération ${g}<span class="c">${texteCoutModele(M)}</span>`,
'Modèle de génération '+g+' : '+M.temps+' s de recherche, laboratoire en service ; payé à la commande, sans remboursement. '+
'En service, il prend '+M.elec+' d’électricité ; si elle manque, les centres de données s’arrêtent d’abord, puis le modèle redescend d’une génération. '+
'Laboratoire détruit : la recherche en cours est perdue, les générations acquises restent.',
()=>ordonner({type:'rechercherModele',id}),
b=>{b.dataset.rechFab='1';b.dataset.titre=b.title;});
{const n=Math.min(niveauGardeFous(e.camp)+1,GARDE_FOUS.length-1),G=GARDE_FOUS[n];
ajouter(`Garde-fou ${n}<span class="c">${texteCoutModele(G)}</span>`,aideGardeFou(n),
()=>ordonner({type:'gardeFou',id}),
b=>{b.dataset.gardeFou='1';b.dataset.titre=b.title;});}
for(const cle of CLES_ATTAQUES)
ajouter(`${ATTAQUES[cle].nom}<span class="c">${etiquetteModele(e.camp, cle)}</span>`,aideAttaque(cle),
()=>commencerViseeModele(id,cle,false),
b=>{b.dataset.modele=cle;b.dataset.titre=b.title;b.classList.add('modele');});
for(const cle of CLES_DEFENSES)
ajouter(`${DEFENSES_MODELE[cle].nom}<span class="c">${etiquetteModele(e.camp, cle)}</span>`,aideDefense(cle),
()=>cle==='couper'?ordonner({type:'defenseModele',id,cle}):commencerViseeModele(id,cle,true),
b=>{b.dataset.modele=cle;b.dataset.defenseModele='1';b.dataset.titre=b.title;b.classList.add('modele','parade');});
}
}
}
function ligneEtatDefense(b,proprietaire){
const X=b.def.defense;
if(X.genre==='parasol'||X.genre==='zenith'){
if(!proprietaire||!b.para)return{etat:'Défense antimissile · zone protégée de '+Math.round(X.zone/TUILE)+' cases de rayon',chances:''};
const p=b.para;
let etat='Munitions : '+p.stock+' / '+X.stockMax;
if(p.fab>0)etat+=' · fabrication '+Math.max(1,Math.ceil(p.fabT-1e-6))+' s'+(p.fab>1?' (+'+(p.fab-1)+' en attente)':'');
const n=radarsActifs(b.camp),max=BATIMENTS.radar.defense.limite;
if(X.genre==='zenith'&&n===0)return{etat,chances:'Chances : '+Math.round(chancesDepuisRadars(0,'zenith'))+' % — aucun radar'};
return{etat,chances:'Chances : '+Math.round(chancesDepuisRadars(n,X.genre))+' % — '+n+' radar'+(n>1?'s':'')+' sur '+max};
}
const n=radarsActifs(b.camp);
const etat=(campBrouille(b.camp)?'Brouillé':'En service')+' · radars du camp : '+n+' sur '+X.limite;
if(!proprietaire)return{etat,chances:''};
const L=[['Parasol','parasol'],['Zénith','zenith']].filter(x=>batterieDe(b.camp,x[1])).map(x=>x[0]+' : '+Math.round(chancesDepuisRadars(n,x[1]))+' %');
return{etat,chances:L.length?'Chances — '+L.join(' · '):'Aucune batterie antimissile en service.'};
}
function ligneEtatGalerie(b,proprietaire){
const g=b.gal,G=b.def.galerie,C=CYCLE_GALERIE;
if(!g)return '';
if(g.t0===null){
if(!proprietaire)return 'Fermée — intouchable';
if(g.lourd>0)return 'Fermée — missile lourd prêt';
if(g.fabLourd>0)return 'Fermée — missile lourd : fabrication '+Math.max(1,Math.ceil(g.fabT-1e-6))+' s';
if(g.stock===0&&g.fab===0)return 'Fermée — aucun missile (à fabriquer)';
const s=g.stock>1?'s':'';
const parts=[];
if(g.stock>0)parts.push(g.stock+' missile'+s+' prêt'+s+(G.lanceurs>1?' sur '+G.lanceurs:''));
if(g.fab>0)parts.push('Fabrication '+Math.max(1,Math.ceil(g.fabT-1e-6))+' s'+(g.fab>1?' (+'+(g.fab-1)+' en attente)':''));
return 'Fermée — '+parts.join(' · ');
}
if(!proprietaire)return 'Ouverte — vulnérable !';
const t=b.galT!==null&&b.galT!==undefined?b.galT:temps-g.t0;
const impact=g.n>0?C.departs[g.n-1]+armeDuCycle(b).vol:0;
let phase;
if(t<C.ouverture)phase='Ouverture…';
else if(g.tires<g.n)phase='Tir dans '+Math.max(1,Math.ceil(C.departs[g.tires]-t-1e-6))+' s';
else if(t<impact)phase='Impact dans '+Math.max(1,Math.ceil(impact-t-1e-6))+' s';
else if(t<C.rentree)phase='Repli…';
else phase='Fermeture…';
return(g.cycleLourd===true?'Lourd : ':'')+phase+' (vulnérable)';
}
function etiquetteTirGalerie(b){
const G=b.def.galerie;
if(b.gal&&b.gal.lourd>0&&G.lourd)return 'lourd, '+G.lourd.degats+' dégâts';
return(G.lanceurs>1?G.lanceurs+' × ':'')+G.degats+' dégâts';
}
function commencerViseeGalerie(id){
const b=entiteParId(id);
const motif=b?empechementTirGalerie(b,b.x,b.y):'Galerie introuvable.';
if(motif){message(motif,'alerte');return;}
mode={type:'galerie',id,p1:null};
message(viseeDeuxCibles(b)?'Choisissez la cible du premier missile (clic gauche, sur la vue ou la minicarte). Clic droit ou Échap pour annuler.'
:'Choisissez la cible (clic gauche, sur la vue ou la minicarte). Clic droit ou Échap pour annuler.');
}
function viseeDeuxCibles(b){
return!!(b&&b.gal&&b.def.galerie&&b.def.galerie.lanceurs>1&&!(b.gal.lourd>0)&&b.gal.stock>=2);
}
function tirerGalerieVers(x,y){
const p=pointOrdre(x,y);
if(!p||!mode||mode.type!=='galerie')return;
const b=entiteParId(mode.id);
if(!mode.p1&&viseeDeuxCibles(b)){
mode.p1={x:p.x,y:p.y};
message('Cible du second missile : clic gauche. Au même endroit : les deux missiles au même point. Clic droit ou Échap : annuler, rien n’est tiré.');
return;
}
const o={type:'tirGalerie',id:mode.id,x:p.x,y:p.y};
if(mode.p1){
o.x=mode.p1.x;o.y=mode.p1.y;
const G=b&&estGalerie(b)?armeChargee(b):null;
if(!G||Math.hypot(p.x-mode.p1.x,p.y-mode.p1.y)>G.rayon){o.x2=p.x;o.y2=p.y;}
}
const res=ordonner(o);
if(res.ok||res.code!=='coordonnees')mode=null;
}
function galerieViseeValide(){
const b=mode&&mode.type==='galerie'?entiteParId(mode.id):null;
return!!(b&&!b.mort&&estGalerie(b)&&b.camp===campLocal()&&selection.includes(b));
}
function rafraichirDelegues(){
const z=el('ideleg'),e=selection[0];
if(!z||!e)return;
for(const l of z.querySelectorAll('label')){
const cle=l.dataset.cle,inp=l.querySelector('input'),coche=delegueCoche(e.camp,cle),raison=coche?null:empechementDelegue(e.camp,cle);
if(inp.checked!==coche)inp.checked=coche;
if(inp.disabled!==!!raison)inp.disabled=!!raison;
const actif=delegueActif(e.camp,cle);
if(l.classList.contains('actif')!==actif)l.classList.toggle('actif',actif);
if(l.classList.contains('coupe')!==(coche&&!actif))l.classList.toggle('coupe',coche&&!actif);
const t=(raison?raison+' ':'')+aideDelegue(e.camp,cle);
if(l.title!==t)l.title=t;
}
}
function ligneBombes(b){
const q=b.bombes,n=bombesABord(b);
return 'Bombes : '+q.stock+' prête'+(q.stock>1?'s':'')+(n?', '+n+' à bord':'')+(q.fab>0?' · fabrication '+Math.max(1,Math.ceil(q.fabT-1e-6))+' s'+(q.fab>1?' (+'+(q.fab-1)+')':''):'');
}
function ligneEtatBaseFurtive(b,proprietaire){
if(!proprietaire||!b.bombes)return 'Base d’un bombardier furtif';
const la=roleMonde==='invite'?!!(b.bord&&b.bord.avion):avionsDe(b).length>0;
return ligneBombes(b)+(la?'':' · aucun bombardier');
}
function rafraichirPanneau(){
const e=selection[0];
rafraichirDelegues();
if(e&&selection.length===1){
const k=e.pv/e.pvMax,b=el('ipv');
if(b){
const w=(k*100)+'%',c=k>.6?'#6fd67c':k>.3?'#e8c34a':'#ef5a43';
if(b._w!==w){b._w=w;b.style.width=w;}
if(b._c!==c){b._c=c;b.style.background=c;}
}
const t=el('ipvt');if(t)ecrireTexte(t,'Points de vie : '+Math.ceil(e.pv)+' / '+e.pvMax+(e.rang?' · '+(e.rang===1?'Vétéran':'Élite'):''));
const s=el('ietat');
if(s){
if(e.camp==='Z'&&baseFinie())ecrireTexte(s,'Éteint');
else if(e.est==='unite')ecrireTexte(s,'État : '+etatUnite(e));
else if(e.enCours)ecrireTexte(s,'En construction : '+Math.floor(e.progres*100)+' %');
else if(foyerDe(e))ecrireTexte(s,ligneEtatFoyer(e));
else if(e.arret||e.retournee)ecrireTexte(s,ligneEtatAttaque(e));
else if(estGalerie(e))ecrireTexte(s,'État : '+ligneEtatGalerie(e,e.camp===campJoueur));
else if(estExtracteur(e))ecrireTexte(s,ligneCaptureExtracteur(e));
else if(estImmeuble(e))ecrireTexte(s,ligneOccupantsImmeuble(e));
else if(e.def.satellite)ecrireTexte(s,ligneEtatLanceur(e,e.camp===campJoueur));
else if(estCalcul(e))ecrireTexte(s,ligneEtatCalcul(e,e.camp===campJoueur));
else if(e.def.defense)ecrireTexte(s,ligneEtatDefense(e,e.camp===campJoueur).etat);
else if(e.def.arme)ecrireTexte(s,(e.cible?'Engage une cible':'En veille')+' · portée '+e.def.portee);
else if(e.file.length)ecrireTexte(s,e.bloque?(e.blocage==='places'?'Production suspendue : aucune place libre':'Production suspendue : effectif maximal atteint')
:'Production : '+UNITES[e.file[0]].nom+' ('+Math.floor(e.prodT/UNITES[e.file[0]].temps*100)+' %'+(e.camp===campJoueur&&vitesseProduction(e)<1?usineRalentie(e)?', ralentie : système infecté':', ralentie':'')+')');
else if(e.def.aeroport){const F=flotteAeroport(e);ecrireTexte(s,'Avions : '+F.avions+' / '+PLACES_AEROPORT.length+' · hélicoptères : '+F.helicos+' / '+HELICOS_PAR_AEROPORT);}
else if(estBaseFurtive(e))ecrireTexte(s,ligneEtatBaseFurtive(e,e.camp===campJoueur));
else if(e.camp==='Z')ecrireTexte(s,e.assemble?'Fabrique des androïdes':e.type==='centreIA'&&!courantHostile()?'Sans courant suffisant : cyberattaques suspendues':'En service');
else ecrireTexte(s,(e.def.neutre?'Installation civile':'Inactif')+(BATIMENTS[e.type].depot?' · reçoit les réserves':''));
}
const a=el('iaura');
if(a&&e.def.bombardier)ecrireTexte(a,'Bombes à bord : '+(e.camp===campJoueur?bombesDuBombardier(e):'?')+' / '+e.def.munitions);
else if(a&&e.def.avion)ecrireTexte(a,'Munitions : '+Math.max(0,e.munitions)+' / '+e.def.munitions);
else if(a)ecrireTexte(a,e.camp===campJoueur&&!e.def.ouvrier&&e.def.arme?(e.dansAura?faction(campJoueur).auraTexte:'Hors de portée du '+(camps[campJoueur].faction==='halden'?'réseau de relais.':'ravitaillement.')):'');
const f=el('ifile');
if(f)ecrireTexte(f,e.file.length?'File : '+e.file.map(t=>UNITES[t].nom).join(', '):'File vide · clic droit sur la carte : point de ralliement');
if(f&&estBaseFurtive(e)&&e.camp===campJoueur&&e.file.length)ecrireTexte(f,'File : '+e.file.map(t=>UNITES[t].nom).join(', ')+' · '+ligneBombes(e));
const d=el('idef');
if(d)ecrireTexte(d,e.enCours||!e.def.defense?'':e.arret&&estBatterie(e)?'Aucune interception pendant l’arrêt.':ligneEtatDefense(e,e.camp===campJoueur).chances);
const ip=el('iproprio'),ir=el('irevenu');
if(ip)ecrireTexte(ip,ligneProprioExtracteur(e,campJoueur));
if(ir)ecrireTexte(ir,ligneRevenuExtracteur(e,campJoueur));
}
for(const b of el('actions').querySelectorAll('button.act')){
if(b.dataset.cout){
const manque=b.dataset.requiert&&!ents.some(x=>x.camp===campJoueur&&x.type===b.dataset.requiert&&!x.enCours);
const limite=b.dataset.limite?empechementLimite(campJoueur,b.dataset.limite):null;
const off=camps[campJoueur].reserves<+b.dataset.cout||!!manque||!!limite;
if(b.disabled!==off)b.disabled=off;
if(b.dataset.limite){const titre=limite?limite+' '+b.dataset.titre:b.dataset.titre;if(b.title!==titre)b.title=titre;}
if((b.dataset.avion||b.dataset.helico)&&e&&(e.def.aeroport||e.def.bombes))b.classList.toggle('grise',placeAeroportPrise(e,b.dataset.unite)&&!aeroportDeRechange(e,b.dataset.unite));
}
if((b.dataset.galFab||b.dataset.galTir||b.dataset.galLourd)&&e&&estGalerie(e)){
const raison=b.dataset.galFab?empechementFabrication(e):b.dataset.galLourd?empechementFabricationLourd(e):empechementTirGalerie(e,e.x,e.y);
if(b.dataset.galTir){const c=b.querySelector('.c'),t=etiquetteTirGalerie(e);if(c&&c.textContent!==t)c.textContent=t;}
if(b.disabled!==!!raison)b.disabled=!!raison;
const titre=raison?raison+' '+b.dataset.titre:b.dataset.titre;
if(b.title!==titre)b.title=titre;
if(b.dataset.galTir)b.classList.toggle('actif',!!(mode&&mode.type==='galerie'&&mode.id===e.id));
}
if(b.dataset.paraFab&&e&&estBatterie(e)){
const raison=empechementMunition(e);
if(b.disabled!==!!raison)b.disabled=!!raison;
const titre=raison?raison+' '+b.dataset.titre:b.dataset.titre;
if(b.title!==titre)b.title=titre;
}
if(b.dataset.bombeFab&&e&&estBaseFurtive(e)){
const raison=empechementBombe(e);
if(b.disabled!==!!raison)b.disabled=!!raison;
const titre=raison?raison+' '+b.dataset.titre:b.dataset.titre;
if(b.title!==titre)b.title=titre;
}
if(b.dataset.rechFab&&e&&e.def.calcul){
const raison=empechementRecherche(e);
if(b.disabled!==!!raison)b.disabled=!!raison;
const titre=raison?raison+' '+b.dataset.titre:b.dataset.titre;
if(b.title!==titre)b.title=titre;
}
if(b.dataset.purge&&e){
const raison=empechementPurge(e);
if(b.disabled!==!!raison)b.disabled=!!raison;
const titre=raison?raison+' '+b.dataset.titre:b.dataset.titre;
if(b.title!==titre)b.title=titre;
}
if(b.dataset.antivirus&&e){
const raison=empechementAntivirus(e.camp);
if(b.disabled!==!!raison)b.disabled=!!raison;
const titre=raison?raison+' '+b.dataset.titre:b.dataset.titre;
if(b.title!==titre)b.title=titre;
}
if(b.dataset.gardeFou&&e&&e.def.calcul){
const raison=empechementGardeFou(e);
if(b.disabled!==!!raison)b.disabled=!!raison;
const titre=raison?raison+' '+b.dataset.titre:b.dataset.titre;
if(b.title!==titre)b.title=titre;
}
if(b.dataset.modele&&e&&e.def.calcul)majBoutonModele(b,e);
if(b.dataset.satFab&&e&&estLanceur(e)){
const raison=empechementSatellite(e);
if(b.disabled!==!!raison)b.disabled=!!raison;
const titre=raison?raison+' '+b.dataset.titre:b.dataset.titre;
if(b.title!==titre)b.title=titre;
}
const n=b.querySelector('.n');
if(n&&e){let k=0;for(const t of e.file)if(t===n.dataset.type)k++;ecrireTexte(n,k?k:'');}
}
}
function placeAeroportPrise(b,typeU){
const D=UNITES[typeU];
return!!D&&(D.avion?aeroportPlein(b):D.forme==='helico'?helicosPlein(b):false);
}
function aeroportDeRechange(b,typeU){
const D=UNITES[typeU],aerien=!!D&&(!!D.avion||D.forme==='helico');
if(!b||!aerien||!(placeAeroportPrise(b,typeU)||b.file.length>=5))return null;
let best=null;
for(const p of producteursDe(typeU,b.camp))if(p!==b&&p.file.length<5&&!placeAeroportPrise(p,typeU)&&(!best||p.file.length<best.file.length))best=p;
return best;
}
function commanderDepuisPanneau(b,typeU){
const autre=aeroportDeRechange(b,typeU);
if(!autre)return ordonner({type:'produire',batId:b.id,unite:typeU});
const res=ordonner({type:'produire',batId:autre.id,unite:typeU});
if(res.ok)message(UNITES[typeU].nom+' : cet aéroport est plein, commande passée à un autre aéroport.','info');
return res;
}
function ligneProprioExtracteur(e,vue){
if(e.camp==='N')return 'Propriétaire : neutre';
if(e.camp===vue)return 'Propriétaire : vous';
return 'Propriétaire : '+nomCamp(e.camp)+' ('+faction(e.camp).nom+(allies(e.camp,vue)?', allié':', ennemi')+')';
}
function ligneRevenuExtracteur(e,vue){
const t=EXTRACTEUR.revenu+' réserves toutes les '+EXTRACTEUR.periode+' s';
if(e.camp==='N')return 'Revenu : '+t+' pour qui le capture';
return 'Revenu : '+t+(e.camp===vue?' · prochain versement dans '+Math.max(0,Math.ceil(EXTRACTEUR.periode-(e.revenuT||0)-1e-9))+' s':'');
}
function ligneCaptureExtracteur(e){
if(!pointVuLocal(e.x,e.y,e.rayon))return 'Hors de vue : on ne sait pas si quelqu’un le capture';
const K=e.capture;
if(!K)return e.camp==='N'?'Aucune capture en cours · un ouvrier le capture par clic droit':'Aucune capture en cours';
if(K.conteste)return 'Capture contestée : ouvriers de deux équipes ennemies sur place';
return 'Capture en cours : '+Math.ceil(EXTRACTEUR.duree-K.t-1e-9)+' s ('+nomCamp(K.camp)+')';
}
function majPanneau(){
const sig=selection.map(e=>e.id+(e.enCours?'c':'')+(e.def.extracteur?e.camp:'')+(e.def.immeuble?e.camp+e.occupants.length+(e.ruine?'r':''):'')
+(e.def.calcul&&e.def.calcul.genre==='laboratoire'?'g'+generationAcquise(e.camp)+'f'+niveauGardeFous(e.camp):'')+(foyerDe(e)?'h':'')+(e.type==='qg'&&infecteParLien(e.camp)?'v':'')).join(',');
if(sig!==signaturePanneau){signaturePanneau=sig;construirePanneau();}
if(mode&&mode.type==='galerie'&&!galerieViseeValide())mode=null;
if(mode&&mode.type==='modele'&&!modeleViseeValide())mode=null;
const curseurMini=mode&&mode.type==='galerie'&&!minicarteBrouillee()?'crosshair':'';
if(miniCv.style.cursor!==curseurMini)miniCv.style.cursor=curseurMini;
rafraichirPanneau();
}
const ONGLETS_FAB=[{cle:'batiments',nom:'Bâtiments',touche:'F1'},{cle:'infanterie',nom:'Infanterie',touche:'F2'},
{cle:'vehicules',nom:'Véhicules',touche:'F3'},{cle:'avions',nom:'Aviation',touche:'F4'},
{cle:'calcul',nom:'IA',touche:'',option:true}];
function ongletsFabVisibles(){return ONGLETS_FAB.filter(o=>!o.option||calculActif());}
const PICTOS={
batiment:'data:image/svg+xml,'+encodeURIComponent('<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 48"><g fill="none" stroke="#9aa3a8" stroke-width="2.5" stroke-linejoin="round"><path d="M10 40V22l14-8 14 8v18z"/><path d="M38 40V28h16v12z"/><path d="M6 40h52"/><path d="M20 40v-9h8v9"/></g></svg>'),
unite:'data:image/svg+xml,'+encodeURIComponent('<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 48"><g fill="none" stroke="#9aa3a8" stroke-width="2.5" stroke-linejoin="round"><path d="M10 34h44l-5-9H15z"/><path d="M22 25l4-7h12l4 7"/><path d="M32 21h20"/><circle cx="18" cy="37" r="4"/><circle cx="32" cy="37" r="4"/><circle cx="46" cy="37" r="4"/></g></svg>'),
};
let vignettesInit=false;
function vignette(genre,type,fac){
try{
if(!window.R3D||!R3D.Vignettes||typeof R3D.Vignettes.image!=='function')return null;
if(!vignettesInit&&typeof R3D.Vignettes.init==='function'){vignettesInit=true;R3D.Vignettes.init();}
return R3D.Vignettes.image(genre,type,fac)||null;
}catch(err){return null;}
}
function htmlVignette(genre,type,fac,classe){
const src=vignette(genre,type,fac);
return `<img class="${classe || ''}${src ? '' : ' picto'}" alt="" data-vg="${genre}|${type}|${fac || ''}" src="${src || PICTOS[genre] || PICTOS.unite}">`;
}
function majVignettes(){
for(const img of document.querySelectorAll('img.picto[data-vg]')){
const[g,t,f]=img.dataset.vg.split('|');
const src=vignette(g,t,f||null);
if(src){img.src=src;img.classList.remove('picto');}
}
}
addEventListener('vignettes',majVignettes);
function factionVignette(e){
const f=camps[e.camp]&&camps[e.camp].faction;
return f==='halden'||f==='karsk'||f==='iaHostile'?f:'halden';
}
function prevoirVignettesHostile(enLigne){
const V=window.R3D&&R3D.Vignettes;
try{if(V&&typeof V.prevoirIAHostile==='function'&&(enLigne===undefined?optionIAHostile&&optionCalcul:enLigne===true))V.prevoirIAHostile();}catch(err){}
}
let ongletFab='batiments',signatureFab='';
function elementsOnglet(cle){
const F=faction(campJoueur),liste=[];
if(cle==='batiments'||cle==='calcul'){
for(const t of batimentsConstructibles(F))
if(t&&BATIMENTS[t]&&autorise('batiments',t)&&(cle==='calcul')===TYPES_CALCUL.includes(t))liste.push({genre:'batiment',type:t});
return liste;
}
const prendre=(bat,filtre)=>{for(const t of F.production[bat]||[])if(UNITES[t]&&filtre(UNITES[t])&&autorise('unites',t))liste.push({genre:'unite',type:t,producteur:bat});};
if(cle==='infanterie'){prendre('qg',D=>D.ouvrier);prendre('caserne',()=>true);}
else if(cle==='vehicules'){prendre('qg',D=>D.collecteur);prendre('usine',()=>true);}
else{prendre('aeroport',()=>true);if(galeriesActives())prendre('baseFurtive',()=>true);}
return liste;
}
function etatFab(it){
const C=camps[campJoueur];
if(it.genre==='batiment'){
const D=BATIMENTS[it.type];
const chantiers=ents.filter(b=>b.est==='batiment'&&b.camp===campJoueur&&!b.mort&&b.type===it.type&&b.enCours);
const progres=chantiers.reduce((m,b)=>Math.max(m,b.progres),0);
let raison=null;
if(D.requiert&&!ents.some(b=>b.camp===campJoueur&&b.type===D.requiert&&!b.enCours&&!b.mort))raison='Nécessite : '+BATIMENTS[D.requiert].nom+'.';
else if(empechementLimite(campJoueur,it.type))raison=empechementLimite(campJoueur,it.type);
else if(C.reserves<D.cout)raison='Réserves insuffisantes ('+D.cout+' nécessaires).';
return{raison,n:chantiers.length,progres:chantiers.length?progres:0};
}
const D=UNITES[it.type],prods=producteursDe(it.type);
let n=0,progres=0;
for(const b of prods){
n+=b.file.filter(t=>t===it.type).length;
if(b.file[0]===it.type)progres=Math.max(progres,b.prodT / D.temps);
}
let raison=null;
if(!prods.length)raison='Nécessite : '+BATIMENTS[it.producteur].nom+'.';
else if(D.bombardier&&prods.every(aeroportPlein))raison='Un seul bombardier à la fois (présent ou commandé).';
else if(D.avion&&prods.every(aeroportPlein))raison='Aéroport plein : trois avions au plus par aéroport (avions présents et commandés).';
else if(D.forme==='helico'&&prods.every(helicosPlein))raison='Quatre hélicoptères au plus par aéroport (présents et commandés).';
else if(prods.every(b=>b.file.length>=5))raison='Files de production pleines.';
else if(C.reserves<D.cout)raison='Réserves insuffisantes ('+D.cout+' nécessaires).';
return{raison,n,progres};
}
function ouvrierPour(x,y,camp){
camp=camp||campJoueur;
const ouvriers=ents.filter(u=>u.est==='unite'&&u.camp===camp&&!u.mort&&u.def.ouvrier);
const libres=ouvriers.filter(u=>!u.ordre||u.ordre.type==='reparer'||u.ordre.type==='aller');
const proche=l=>{let best=null,bd=Infinity;for(const u of l){const d=Math.hypot(u.x-x,u.y-y);if(d<bd){bd=d;best=u;}}return best;};
return proche(libres)||proche(ouvriers);
}
function clicFab(it){
const et=etatFab(it);
if(et.raison){message(et.raison,'alerte');return;}
if(it.genre==='batiment'){
if(!ents.some(u=>u.est==='unite'&&u.camp===campJoueur&&!u.mort&&u.def.ouvrier)){
message('Aucun ouvrier pour construire : formez-en un au QG (onglet Infanterie).','alerte');return;
}
mode={type:'placer',bat:it.type,barre:true};
message('Placez le bâtiment (clic gauche). Clic droit ou Échap : annuler. Maj : en placer plusieurs.');
return;
}
ordonner({type:'produire',unite:it.type});
}
function retirerFab(it){
if(it.genre!=='unite')return;
ordonner({type:'retirer',unite:it.type});
}
function choisirOngletFab(cle){if(ongletsFabVisibles().some(o=>o.cle===cle)){ongletFab=cle;signatureFab='';autoriserVignettesOnglet(cle);}}
function autoriserVignettesOnglet(cle){
try{
if(!enJeu||!camps[campJoueur]||!window.R3D||!R3D.Vignettes||typeof R3D.Vignettes.autoriser!=='function')return;
const fac=camps[campJoueur].faction==='karsk'?'karsk':'halden';
R3D.Vignettes.autoriser(elementsOnglet(cle).map(it=>it.genre+'|'+it.type+'|'+fac));
}catch(err){}
}
function construireFabrique(items){
const tabs=el('ongletsFab'),zone=el('boutonsFab');
if(!tabs||!zone)return;
tabs.innerHTML='';zone.innerHTML='';
zone.classList.toggle('cinq',items.length>8);
zone.classList.toggle('six',items.length>10);
zone.classList.toggle('sept',items.length>12);
for(const o of ongletsFabVisibles()){
const b=document.createElement('button');
b.className='onglet'+(o.cle===ongletFab?' actif':'');b.innerHTML=echapper(o.nom)+(o.touche?'<span class="tch">'+o.touche+'</span>':'');
b.title=o.cle==='calcul'?'Bâtiments d’IA':o.nom+' ('+o.touche+')';
b.onclick=()=>choisirOngletFab(o.cle);
tabs.appendChild(b);
}
cacherInfobulle();
if(!items.length){
const v=document.createElement('div');v.className='vide';
v.textContent=MISSION?'Rien de disponible dans cet onglet pour cette mission.':'Rien de disponible dans cet onglet.';
zone.appendChild(v);return;
}
const fac=camps[campJoueur].faction;
for(const it of items){
const D=it.genre==='batiment'?BATIMENTS[it.type]:UNITES[it.type];
const b=document.createElement('button');
b.className='fab';b.dataset.type=it.type;
b.innerHTML=htmlVignette(it.genre,it.type,fac)+
`<span class="nom">${echapper(D.nom)}</span><span class="c">${D.cout}</span><span class="n"></span><i class="prog"><b></b></i>`;
b.onclick=()=>clicFab(it);
b.oncontextmenu=ev=>{ev.preventDefault();retirerFab(it);};
b.onmouseenter=()=>montrerInfobulle(b);
b.onmouseleave=cacherInfobulle;
b._item=it;
zone.appendChild(b);
}
}
let infobulleBouton=null,signatureInfobulle='';
function ciblesTexte(D){
if(D.repare)return D.soigne==='infanterie'?'aucune (soigne l’infanterie, répare les bâtiments)':'aucune (répare véhicules, hélicoptères, bâtiments)';
if(!D.arme)return 'aucune (sans arme)';
const air=D.air?(D.pasAvion?'air (sauf avions)':'air'):null;
return[D.sol?'sol':null,air].filter(Boolean).join(' et ')||'aucune';
}
function contenuInfobulle(it,raison){
const bat=it.genre==='batiment',D=bat?BATIMENTS[it.type]:UNITES[it.type];
const requis=bat?(D.requiert?BATIMENTS[D.requiert].nom:'aucun'):BATIMENTS[it.producteur].nom;
const lignes=[['Durée',D.temps+' s'],[bat?'Requiert':'Produit par',requis],['Points de vie',D.pv]];
if(bat)lignes.push(['Taille',D.taille+' × '+D.taille+' cases']);
if(D.arme||D.repare)lignes.push(['Portée',D.arme?D.portee+(D.porteeMin?' (pas sous '+D.porteeMin+')':''):'contact']);
if(bat&&D.galerie){
const G=D.galerie;
lignes.push(['Portée','toute la carte'],['Missile',G.coutMissile+' réserves, '+G.tempsMissile+' s'+(G.lanceurs>1?' (chacun)':'')],
['Salve',(G.lanceurs>1?G.lanceurs+' × ':'')+G.degats+' dégâts, rayon '+G.rayon+(G.dispersion?', dispersion '+G.dispersion:'')],
['Fermée','intouchable'],['Limite','1 par camp']);
}else if(bat&&D.defense){
const X=D.defense;
if(X.genre==='parasol'||X.genre==='zenith')lignes.push(['Cibles',X.genre==='zenith'?'missile lourd ; bombardier furtif dans la zone':'missiles de galerie seulement'],
['Zone protégée','rayon de '+Math.round(X.zone/TUILE)+' cases (cercle en pointillés)'],
['Munition',X.coutMunition+' réserves, '+X.tempsMunition+' s ('+X.stockMax+' au plus)'],
['Chances',Math.round(chancesDepuisRadars(0,X.genre))+' % sans radar, '+Math.round(chancesDepuisRadars(3,X.genre))+' % avec trois']);
else lignes.push(['Effet','chances d’interception : '+[0,1,2,3].map(n=>Math.round(chancesDepuisRadars(n))+' %').join(' → ')+' (0 à 3 radars)'],['Portée','tout le camp']);
lignes.push(['Limite',X.limite+' par camp']);
}else if(bat&&D.bombes){
const X=D.bombes;
lignes.push(['Bombe',X.cout+' réserves, '+X.temps+' s ('+X.max+' au plus)'],['Abrite','un bombardier furtif'],['Limite',X.limite+' par camp']);
}else if(D.bombardier){
lignes.push(['Cibles','galeries de tir, même fermées'],['Bombes',D.munitions+' au plus, à acheter à la base'],['Dégâts','la moitié d’une galerie par bombe'],['Craint','Batterie Zénith, chasseurs proches']);
}else if(bat&&D.satellite){
const X=D.satellite;
lignes.push(['Satellite',X.cout+' réserves, '+X.temps+' s ('+X.max+' au plus)'],
['Zone vue','carré de '+Math.round(X.zone/TUILE)+' cases de côté, qui balaie la carte'],['Limite',X.limite+' par camp']);
}else if(bat&&D.calcul){
const X=D.calcul;
if(X.genre==='centrale')lignes.push(['Électricité','+'+X.production+', et +'+X.bonusEau+' à '+CALCUL.eauCases+' cases de l’eau au plus'],['Limite','aucune']);
else lignes.push(['Électricité','−'+X.besoin+' (en service)'],['Données',String(X.donnees).replace('.',',')+' par seconde'],
['À l’arrêt',X.genre==='centre'?'le premier si le courant manque':'après les centres de données'],['Limite',X.limite+' par camp']);
if(X.genre==='laboratoire')lignes.push(['Modèles','générations 1 à 3, recherchées ici (−'+MODELES.slice(1).map(M=>M.elec).join(', −')+' d’électricité)']);
}else lignes.push(['Cibles',ciblesTexte(D)]);
if(D.forme==='helico')lignes.push(['Limite',HELICOS_PAR_AEROPORT+' par aéroport']);
if(D.bombardier)lignes.push(['Limite','1 par camp']);
else if(D.avion)lignes.push(['Limite',PLACES_AEROPORT.length+' avions par aéroport']);
return htmlVignette(it.genre,it.type,camps[campJoueur].faction)+
`<div class="corps"><h4>${echapper(D.nom)}<span class="prix">${D.cout} réserves</span></h4>`+
(raison?`<div class="raison">${echapper(raison)}</div>`:'')+
`<div class="carac">${lignes.map(([k, v]) => `<span>${k}</span><b>${echapper(v)}</b>`).join('')}</div>`+
`<div class="desc">${echapper(D.desc)}</div>`+
`<div class="aide">${bat ? 'Clic : placer le bâtiment ; l’ouvrier libre le plus proche le construit.' : 'Clic : mettre en file · clic droit : retirer de la file.'}</div></div>`;
}
function montrerInfobulle(b){
infobulleBouton=b;signatureInfobulle='';
majInfobulle();
}
function cacherInfobulle(){
infobulleBouton=null;
const t=el('infobulle');if(t)t.classList.add('cache');
}
function majInfobulle(){
const t=el('infobulle'),b=infobulleBouton;
if(!t)return;
if(!b||!b.isConnected){if(b)cacherInfobulle();return;}
const et=etatFab(b._item),sig=b._item.type+'|'+(et.raison||'');
if(sig!==signatureInfobulle){signatureInfobulle=sig;t.innerHTML=contenuInfobulle(b._item,et.raison);}
t.classList.remove('cache');
const r=b.getBoundingClientRect(),h=t.offsetHeight,w=t.offsetWidth;
t.style.left=Math.max(8,Math.min(innerWidth-w-8,r.left+r.width/2-w/2))+'px';
t.style.top=Math.max(52,r.top-h-8)+'px';
}
function majFabrique(){
const zone=el('boutonsFab');
if(!zone||!camps[campJoueur])return;
if(!ongletsFabVisibles().some(o=>o.cle===ongletFab))ongletFab='batiments';
const items=elementsOnglet(ongletFab);
const sig=ongletFab+'|'+camps[campJoueur].faction+'|'+items.map(i=>i.type).join(',')+(calculActif()?'|ia':'');
if(sig!==signatureFab){signatureFab=sig;construireFabrique(items);}
for(const b of zone.querySelectorAll('button.fab')){
const it=b._item,et=etatFab(it);
b.classList.toggle('grise',!!et.raison);
b.classList.toggle('actif',!!(mode&&mode.type==='placer'&&mode.bat===it.type));
const n=b.querySelector('.n'),t=et.n?String(et.n):'';
if(n.textContent!==t)n.textContent=t;
const pg=b.querySelector('.prog b'),w=Math.round(Math.min(1,et.progres)*100)+'%';
if(pg&&pg._w!==w){pg._w=w;pg.style.width=w;}
}
if(infobulleBouton)majInfobulle();
}
function arreter(){
const ids=idsDe(selection.filter(u=>u.est==='unite'&&u.camp===campLocal()));
if(ids.length)ordonner({type:'arret',ids});
}
const FENETRE_DEFENSE={affiche:'',sig:'',fermees:{},vol:null};
function htmlPastilles(n,total,classe){
let s='<span class="pips'+(classe?' '+classe:'')+'">';
for(let i=0;i<total;i++)s+='<i'+(i<n?' class="on"':'')+'></i>';
return s+'</span>';
}
function secondesDefense(s){return Math.max(0,Math.ceil(s-1e-6));}
function donneesProposition(p,bat){
const D=BATIMENTS[p.genre==='zenith'?'zenith':'parasol'].defense;
const fabDans=bat&&bat.para&&bat.para.fab>0?Math.max(0,bat.para.fabT):null;
const lignes=p.lignes&&p.lignes.length>1?p.lignes.map(l=>{
const X=BATIMENTS[l.genre].defense;
return{genre:l.genre,lourd:l.lourd,nom:BATIMENTS[l.genre].nom,chances:Math.round(l.chances),munitions:l.munitions,stockMax:X.stockMax,
pretAvant:l.munitions>0||(l.fabDans!==null&&l.fabDans<=p.departDans)};
}):null;
return{genre:D.genre,lourd:p.lourd===true,nomBatterie:BATIMENTS[D.genre].nom,cle:p.cle,n:p.n,restants:p.restants,departDans:p.departDans,delai:CYCLE_GALERIE.departs[0],
chances:Math.round(p.chances),radars:p.radars,radarsMax:BATIMENTS.radar.defense.limite,
munitions:p.munitions,stockMax:D.stockMax,fabDans,
pretAvant:lignes?lignes.some(l=>l.pretAvant):p.munitions>0||(fabDans!==null&&fabDans<=p.departDans),
ouvertes:p.ouvertes||1,armees:p.armees||0,armee:p.ouvertes>1?p.armees>=p.ouvertes:p.reponse===true,lignes};
}
function signatureProposition(d){
return['P',d.cle,d.genre,d.armee,d.pretAvant,d.restants,d.ouvertes,d.armees,d.chances,d.radars,d.munitions,d.munitions===0&&d.fabDans!==null,
d.lignes?d.lignes.map(l=>l.genre+l.chances+':'+l.munitions+(l.pretAvant?'+':'-')).join(','):''].join('|');
}
function htmlPropositionDefense(d){
if(d.lignes)return htmlPropositionDeuxBatteries(d);
const salve=d.n>1,second=salve&&d.restants<d.n,vide=!d.pretAvant,plusieurs=d.ouvertes>1;
let boutons,pied;
if(d.armee){
boutons='<button class="actif" data-touche="i">Interception ordonnée</button>'+
'<button class="etroit" data-touche="l">Annuler <span class="tch">(L)</span></button>';
pied=vide?'<div class="raison">Aucune munition prête : la batterie ne pourra pas tirer.</div>'
:plusieurs?'<div class="regle">La batterie tirera à chaque départ, une munition par missile, s’il vise la zone qu’elle protège.</div>'
:'<div class="regle">La batterie tirera au départ du missile, s’il vise la zone qu’elle protège.</div>';
}else{
boutons='<button class="principal"'+(vide?' disabled':'')+' data-touche="i">Intercepter <span class="tch">(I)</span></button>'+
'<button data-touche="l">Laisser passer <span class="tch">(L)</span></button>';
pied=vide?(d.fabDans!==null
?'<div class="raison">Aucune munition prête avant le départ : la prochaine le sera dans <span class="fabDans"></span> s.</div>'
:'<div class="raison">Aucune munition prête : la batterie ne peut pas tirer. Fabriquez-en d’avance dans la fiche de la '+(d.nomBatterie||'Batterie Parasol')+'.</div>')
:d.munitions===0?'<div class="regle">Une munition sera prête dans <span class="fabDans"></span> s, avant le départ.</div>'
:plusieurs&&d.armees>0?'<div class="regle">Interception déjà ordonnée pour '+d.armees+' galerie'+(d.armees>1?'s':'')+' sur '+d.ouvertes+'. Une munition par missile.</div>'
:salve||plusieurs?'<div class="regle">Une munition par missile. La batterie ne tire que sur ceux qui visent la zone qu’elle protège.</div>'
:'<div class="regle">La batterie ne tire que si le missile vise la zone qu’elle protège.</div>';
}
return '<div class="tete"><span class="titre"'+(d.lourd&&!plusieurs?' style="white-space:normal"':'')+'>'+
(plusieurs?d.ouvertes+' galeries ennemies en ouverture':d.lourd?'Galerie ennemie en ouverture — missile lourd':'Galerie ennemie en ouverture')+'</span><span class="tch">Espace : voir</span></div>'+
(plusieurs?'<div class="sousTitre">Votre réponse vaut pour les '+d.ouvertes+' galeries</div>'
:second?'<div class="sousTitre">Salve : premier missile parti</div>':salve?'<div class="sousTitre">Salve de deux missiles</div>'
:d.lourd?'<div class="sousTitre">'+d.nomBatterie+' · haute altitude</div>':'')+
'<div class="compte"><span>'+(plusieurs?'Premier départ':second?'Départ du second missile':'Départ '+(salve?'des missiles':'du missile'))+' dans</span><b class="sec"></b></div>'+
'<div class="jauge"><i></i></div>'+
'<div class="rang"><span class="lib">Chances d’interception</span><b class="gros">'+d.chances+' %</b></div>'+
'<div class="rang sous">'+htmlPastilles(d.radars,d.radarsMax)+'<span>'+d.radars+' radar'+(d.radars>1?'s':'')+' sur '+d.radarsMax+
(salve?' · chances par missile':'')+'</span></div>'+
(d.genre==='zenith'&&d.radars===0?'<div class="raison" style="margin:0 0 4px">Sans radar de veille, la Batterie Zénith tire presque à l’aveugle.</div>':'')+
'<div class="rang"><span class="lib">Munitions d’interception</span>'+htmlPastilles(d.munitions,d.stockMax,'mun')+
'<b'+(d.munitions===0?' class="zero"':'')+'>'+echapper(d.munitions)+'</b></div>'+
'<div class="boutons">'+boutons+'</div>'+pied;
}
function htmlPropositionDeuxBatteries(d){
const vide=!d.pretAvant,sansMun=d.lignes.filter(l=>!l.pretAvant);
const boutons=d.armee?'<button class="actif" data-touche="i">Interception ordonnée</button><button class="etroit" data-touche="l">Annuler <span class="tch">(L)</span></button>'
:'<button class="principal"'+(vide?' disabled':'')+' data-touche="i">Intercepter <span class="tch">(I)</span></button><button data-touche="l">Laisser passer <span class="tch">(L)</span></button>';
const pied=sansMun.length?'<div class="raison">'+sansMun.map(l=>l.nom).join(' et ')+' : aucune munition prête avant le départ.</div>'
:d.armee?'<div class="regle">Chaque batterie tirera sur le missile qui la concerne, s’il vise la zone qu’elle protège.</div>'
:'<div class="regle">La Parasol tire sur le missile léger, la Zénith sur le lourd, s’il vise la zone qu’elle protège.</div>';
let s='<div class="tete"><span class="titre">'+d.ouvertes+' galeries ennemies en ouverture</span><span class="tch">Espace : voir</span></div>'+
'<div class="sousTitre">Votre réponse vaut pour les '+d.ouvertes+' galeries</div>'+
'<div class="compte"><span>Premier départ dans</span><b class="sec"></b></div><div class="jauge"><i></i></div>';
for(const l of d.lignes){
s+='<div class="rang"><span class="lib">'+l.nom+' · missile '+(l.lourd?'lourd':'léger')+'</span><b class="gros">'+l.chances+' %</b></div>'+
'<div class="rang sous"><span>Munitions</span>'+htmlPastilles(l.munitions,l.stockMax,'mun')+'<b'+(l.munitions===0?' class="zero"':'')+'>'+echapper(l.munitions)+'</b></div>';
}
s+='<div class="rang sous">'+htmlPastilles(d.radars,d.radarsMax)+'<span>'+d.radars+' radar'+(d.radars>1?'s':'')+' sur '+d.radarsMax+' (pour les deux)</span></div>';
return s+'<div class="boutons">'+boutons+'</div>'+pied;
}
function presentationResultat(r){
const deux=r.missiles>1;
const tombe=r.impactDans===0;
const impact=r.impactDans===null||r.impactDans===undefined?''
:r.impactDans>0?'Impact dans '+Math.max(1,secondesDefense(r.impactDans))+' s':'Impact : le missile est tombé.';
const marque=tombe?'Le missile a frappé au sol.':'Le point d’impact est marqué au sol.';
switch(r.issue){
case 'reussie':return{classe:'reussie',ton:'ok',verdict:'Interception réussie',tch:'tir d’interception',
suite:r.abattus===0&&r.parAllie>0?'Notre allié a abattu le missile.':deux?'Les deux missiles sont détruits en vol.':'Le missile est détruit en vol.'};
case 'partielle':return{classe:'partielle',ton:'mi',verdict:'Un missile abattu sur deux',tch:'tir d’interception',impact,suite:marque};
case 'manquee':return{classe:'manquee',ton:'ko',verdict:'Interception manquée',tch:'tir d’interception',impact,suite:marque};
case 'horsZone':return{classe:'neutre',ton:'',verdict:'Hors de la zone protégée',tch:'défense antimissile',
suite:'Le missile ne vise pas la zone de la batterie : elle n’a pas tiré.',libMun:'Munitions gardées'};
case 'sansMunition':return{classe:'manquee',ton:'ko',verdict:'Aucune munition prête',tch:'défense antimissile',
suite:'La batterie n’a pas pu tirer. Fabriquez des munitions d’avance dans sa fiche.'};
default:return{classe:'',ton:'',verdict:'',tch:'tir d’interception'};
}
}
function sortesRadar(r){
const k=Math.min(2,Math.max(1,r.missiles||1)),toutes=s=>k>1?[s,s]:[s];
switch(r.issue){
case 'reussie':return toutes('abattu');
case 'partielle':return['abattu','manque'];
case 'manquee':return toutes('manque');
case 'horsZone':return['horsZone'];
case 'sansMunition':return toutes('sansTir');
default:return toutes('abattu');
}
}
function avancementRadar(r,t){
const ecoule=Math.max(0,t-r.t);
if(r.issue==='enVol')return Math.min(0.69,0.22+0.48*ecoule/reglesInterception(r.lourd===true).rencontre);
return Math.min(1,0.7+0.3*ecoule/1.5);
}
function vueAltitude(r,t){
const lourd=r.lourd===true;
if(r.trajets&&r.trajets.length){
const L=r.trajets.slice(-2),d0=L[0].depart;
return{lourd,e:t-d0,missiles:L.map(x=>({d:x.depart-d0,vol:x.vol,tir:x.tir===null?null:x.tir-d0,
renc:x.rencontre===null?null:x.rencontre-d0,issue:x.issue,fin:x.abattuA===null?null:x.depart-d0+x.abattuA}))};
}
const R=reglesInterception(lourd),vol=lourd?8:CYCLE_GALERIE.vol,p=avancementRadar(r,t);
const e=p<=0.7?p/0.7*R.rencontre:R.rencontre+(p-0.7)/0.3*(vol-R.rencontre),dit=r.issue!=='enVol';
return{lourd,e,missiles:sortesRadar(r).map((s,i)=>{
const tire=s==='abattu'||s==='manque',d=i*0.6;
return{d,vol,tir:tire?d:null,renc:tire?d+R.rencontre:null,issue:dit?s:null,fin:dit&&s==='abattu'?d+R.rencontre:null};
})};
}
function ecranAltitudeSvg(v){
const borne=(x,a,b)=>Math.max(a,Math.min(b,x));
const W=276,H=160,SOL=134,G=34,D=268,PLAFOND=16,SEUIL=86;
const VERT='#6fd67c',ROUGE='#ff7a5c',BLEU='#3fa7ff',CLAIR='#d6ecff',OR='#f0b64a';
const f=n=>n.toFixed(1),lourd=v.lourd,e=v.e;
const q=(A,B,C,t)=>({x:(1-t)*(1-t)*A.x+2*t*(1-t)*B.x+t*t*C.x,y:(1-t)*(1-t)*A.y+2*t*(1-t)*B.y+t*t*C.y});
const trace=(A,B,C,t0,t1)=>{let d='';for(let i=0;i<=18;i++){const P=q(A,B,C,t0+(t1-t0)*i/18);d+=(i?'L':'M')+f(P.x)+' '+f(P.y);}return d;};
let s='<svg class="ecranRadar" xmlns="http://www.w3.org/2000/svg" viewBox="0 0 '+W+' '+H+'" width="'+W+'" height="'+H+'" role="img" aria-label="Écran radar d’altitude">';
s+='<rect width="'+W+'" height="'+H+'" fill="#050b08"/>';
s+='<rect x="'+G+'" y="'+PLAFOND+'" width="'+(D-G)+'" height="'+(SEUIL-PLAFOND)+'" fill="'+(lourd?'#0d2417':'#08130d')+'"/>';
s+='<rect x="'+G+'" y="'+SEUIL+'" width="'+(D-G)+'" height="'+(SOL-SEUIL)+'" fill="'+(lourd?'#08130d':'#0d2417')+'"/>';
let grille='';
for(let x=G;x<=D;x+=39)grille+='M'+x+' '+PLAFOND+'V'+SOL;
for(const y of[PLAFOND,51,110])grille+='M'+G+' '+y+'H'+D;
s+='<path d="'+grille+'" fill="none" stroke="'+VERT+'" stroke-opacity=".16"/>';
s+='<path d="M'+G+' '+SEUIL+'H'+D+'" stroke="'+VERT+'" stroke-opacity=".6" stroke-dasharray="5 4"/>';
s+='<path d="M'+(G-4)+' '+SOL+'H'+(D+4)+'" stroke="'+VERT+'" stroke-opacity=".6"/>';
const bx=G+(((e/3.5)%1+1)%1)*(D-G);
s+='<rect x="'+f(Math.max(G,bx-16))+'" y="'+PLAFOND+'" width="'+f(Math.min(16,bx-G))+'" height="'+(SOL-PLAFOND)+'" fill="'+VERT+'" fill-opacity=".06"/>';
s+='<path d="M'+f(bx)+' '+PLAFOND+'V'+SOL+'" stroke="'+VERT+'" stroke-opacity=".5"/>';
s+='<text transform="translate(12 '+((PLAFOND+SEUIL)/2)+') rotate(-90)" text-anchor="middle" fill="'+(lourd?VERT:'#4f7a59')+'">HAUTE</text>';
s+='<text transform="translate(12 '+((SEUIL+SOL)/2)+') rotate(-90)" text-anchor="middle" fill="'+(lourd?'#4f7a59':VERT)+'">BASSE</text>';
s+='<text transform="translate(24 '+((PLAFOND+SOL)/2)+') rotate(-90)" text-anchor="middle" fill="#4f7a59">altitude</text>';
s+='<text x="'+(D-4)+'" y="'+(PLAFOND+12)+'" text-anchor="end" fill="'+(lourd?OR:'#6d6a55')+'">Batterie Zénith</text>';
s+='<text x="'+(D-4)+'" y="'+(SEUIL+12)+'" text-anchor="end" fill="'+(lourd?'#6d6a55':OR)+'">Batterie Parasol</text>';
const O={x:196,y:SOL},Z=lourd?62:40;
s+='<path d="M'+(O.x-Z)+' '+(SOL+3)+'v4H'+Math.min(D,O.x+Z)+'v-4" fill="none" stroke="'+BLEU+'" stroke-width="1.5"/>';
s+='<text x="'+(O.x-10)+'" y="'+(SOL+20)+'" text-anchor="middle" fill="'+BLEU+'">zone protégée</text>';
s+='<path d="M'+(O.x-6.5)+' '+SOL+'l3.5 -6.5h6l3.5 6.5z" fill="'+BLEU+'"/>';
const deux=v.missiles.length>1,tirs=v.missiles.some(m=>m.tir!==null);
s+='<circle cx="'+(G+8)+'" cy="8" r="3.2" fill="'+ROUGE+'"/><text x="'+(G+15)+'" y="11.5" fill="#ffb4a0">'+
(deux?'missiles légers':'missile '+(lourd?'lourd':'léger'))+'</text>';
if(tirs)s+='<path d="M178 8h12" stroke="'+CLAIR+'" stroke-width="2" stroke-linecap="round"/><text x="195" y="11.5" fill="'+CLAIR+'">intercepteur'+(deux?'s':'')+'</text>';
let dessus='';
const eclat=(P,k)=>{
let rayons='';
for(let j=0;j<8;j++){const c=Math.cos(j*Math.PI/4+0.3),sn=Math.sin(j*Math.PI/4+0.3);rayons+='M'+f(14*c)+' '+f(14*sn)+'L'+f(20.5*c)+' '+f(20.5*sn);}
return '<g transform="translate('+f(P.x)+' '+f(P.y)+') scale('+k.toFixed(2)+')"><circle r="11" fill="'+VERT+'" fill-opacity=".22" stroke="'+VERT+'" stroke-width="2"/>'+
'<path d="'+rayons+'" stroke="'+VERT+'" stroke-width="1.8" stroke-linecap="round"/><circle r="3.6" fill="#f2fff4"/></g>';
};
v.missiles.forEach((m,i)=>{
const E={x:G,y:lourd?74:122-i*16},T={x:m.issue==='horsZone'?96:(deux?180+i*34:214),y:SOL};
const C={x:(E.x+T.x)/2+(m.issue==='horsZone'?0:8),y:lourd?-34:64-i*34};
const pm=borne((e-m.d)/m.vol,0,1),detruit=m.fin!==null&&e>=m.fin-1e-6;
const tm=detruit?borne((m.fin-m.d)/m.vol,0,1):pm,P=q(E,C,T,tm);
if(e<m.d)return;
s+='<path d="'+trace(E,C,T,0,tm)+'" fill="none" stroke="'+ROUGE+'" stroke-opacity=".65" stroke-width="1.8"/>';
for(let t=0.04;t<tm-0.04;t+=0.08){const K=q(E,C,T,t);s+='<circle cx="'+f(K.x)+'" cy="'+f(K.y)+'" r="2" fill="'+ROUGE+'" fill-opacity="'+(0.3+0.6*t/tm).toFixed(2)+'"/>';}
if(!detruit){
if(pm<1)s+='<path d="'+trace(E,C,T,tm,1)+'" fill="none" stroke="'+ROUGE+'" stroke-opacity=".8" stroke-width="1.4" stroke-dasharray="2.5 3.5"/>';
s+='<ellipse cx="'+T.x+'" cy="'+T.y+'" rx="8.5" ry="3" fill="'+ROUGE+'" fill-opacity="'+(pm>=1?'.6':'.28')+'" stroke="'+ROUGE+'" stroke-width="1.3"/>';
if(pm<1)dessus+='<circle cx="'+f(P.x)+'" cy="'+f(P.y)+'" r="7.5" fill="'+ROUGE+'" fill-opacity=".28"/><circle cx="'+f(P.x)+'" cy="'+f(P.y)+'" r="3.7" fill="'+ROUGE+'"/>';
if(m.issue==='horsZone')dessus+='<text x="'+(T.x+12)+'" y="'+(T.y-7)+'" fill="#ffb4a0">impact hors zone</text>';
else if(pm>=1)dessus+='<text x="'+(T.x+(deux&&i===0?-40:12))+'" y="'+(T.y-7)+'" fill="#ffb4a0">impact</text>';
}
if(m.tir!==null&&e>=m.tir){
const M=q(E,C,T,borne((m.renc-m.d)/m.vol,0,1)),Ci={x:O.x+(M.x-O.x)*0.15,y:O.y+(M.y-O.y)*0.7};
const ti=borne((e-m.tir)/Math.max(0.01,m.renc-m.tir),0,1);
s+='<path d="'+trace(O,Ci,M,0,ti)+'" fill="none" stroke="'+CLAIR+'" stroke-width="2" stroke-linecap="round"/>';
if(m.issue==='abattu'&&ti>=1)dessus+=eclat(M,0.6+0.4*borne((e-m.renc)/0.3,0,1));
else if(m.issue==='manque'&&ti>=1){
const n=Math.hypot(M.x-O.x,M.y-O.y)||1,X={x:M.x+(M.x-O.x)/n*20,y:M.y+(M.y-O.y)/n*20};
s+='<path d="M'+f(M.x)+' '+f(M.y)+'L'+f(X.x)+' '+f(X.y)+'" stroke="'+CLAIR+'" stroke-width="2" stroke-linecap="round"/>';
dessus+='<path d="M'+f(X.x-4.5)+' '+f(X.y-4.5)+'l9 9m0 -9l-9 9" stroke="'+CLAIR+'" stroke-width="1.8" stroke-linecap="round"/>';
}else{const I=q(O,Ci,M,ti);dessus+='<circle cx="'+f(I.x)+'" cy="'+f(I.y)+'" r="3" fill="'+CLAIR+'"/>';}
}
if(detruit&&m.issue!=='abattu'){
dessus+=eclat(P,0.75);
dessus+='<text x="'+f(P.x)+'" y="'+f(Math.max(PLAFOND+10,P.y-16))+'" text-anchor="middle" fill="'+VERT+'">allié</text>';
}
});
return s+dessus+'</svg>';
}
function htmlResultatDefense(r,munitions,stockMax,t){
const P=presentationResultat(r),fini=r.issue!=='enVol';
let s='<div class="tete"><span class="titre">'+(r.genre==='zenith'?BATIMENTS.zenith.nom:'Batterie Parasol')+'</span><span class="tch">'+P.tch+'</span></div>'+
ecranAltitudeSvg(vueAltitude(r,t));
if(fini){
s+='<div class="verdict '+P.ton+'">'+P.verdict+'</div>'+(P.impact?'<div class="impact">'+P.impact+'</div>':'')+
'<div class="suite">'+P.suite+'</div>';
if(munitions!==null)s+='<div class="rang"><span class="lib">'+(P.libMun||'Munitions restantes')+'</span>'+
htmlPastilles(munitions,stockMax,'mun')+'<b'+(munitions===0?' class="zero"':'')+'>'+echapper(munitions)+'</b></div>';
}else s+='<div class="verdict attente">Tir d’interception en cours…</div><div class="suite">&#160;</div><div class="rang">&#160;</div>';
return{classe:'resultat'+(P.classe?' '+P.classe:''),html:s};
}
function cacherDefense(boite){
FENETRE_DEFENSE.affiche='';FENETRE_DEFENSE.sig='';
if(boite){boite.classList.add('cache');boite.className='cache';boite.innerHTML='';}
}
function afficherProposition(boite,p){
const d=donneesProposition(p,batterieDe(campLocal(),p.genre)),sig=signatureProposition(d);
if(FENETRE_DEFENSE.affiche!=='proposition'||FENETRE_DEFENSE.sig!==sig){
boite.className='';boite.setAttribute('role','dialog');boite.innerHTML=htmlPropositionDefense(d);
FENETRE_DEFENSE.affiche='proposition';FENETRE_DEFENSE.sig=sig;
}
ecrireTexte(boite.querySelector('.sec'),secondesDefense(d.departDans)+' s');
const j=boite.querySelector('.jauge i'),w=Math.max(0,Math.min(100,d.departDans/d.delai*100)).toFixed(1)+'%';
if(j&&j._w!==w){j._w=w;j.style.width=w;}
const f=boite.querySelector('.fabDans');
if(f&&d.fabDans!==null)ecrireTexte(f,Math.max(1,secondesDefense(d.fabDans)));
}
function afficherResultat(boite,r){
const bat=batterieDe(campLocal(),r.genre);
if(!FENETRE_DEFENSE.vol||FENETRE_DEFENSE.vol.cle!==r.cle)FENETRE_DEFENSE.vol={cle:r.cle,t:r.t};
if(r.issue==='enVol')r=Object.assign({},r,{t:FENETRE_DEFENSE.vol.t});
const R=htmlResultatDefense(r,bat?bat.para.stock:null,BATIMENTS[r.genre==='zenith'?'zenith':'parasol'].defense.stockMax,temps);
const sig='R|'+R.classe+'|'+R.html;
if(FENETRE_DEFENSE.affiche==='resultat'&&FENETRE_DEFENSE.sig===sig)return;
boite.className=R.classe;boite.setAttribute('role','status');boite.innerHTML=R.html;
FENETRE_DEFENSE.affiche='resultat';FENETRE_DEFENSE.sig=sig;
}
function majFenetreDefense(){
const boite=el('defense'),camp=campLocal(),C=camps[camp],E=C&&C.interception;
if(!E||!boite||partieFinie){if(FENETRE_DEFENSE.affiche)cacherDefense(boite);return;}
const F=FENETRE_DEFENSE.fermees;
for(const cle in F)if(!E.propositions[cle])delete F[cle];
const p=propositionEnCours(camp,F);
if(p){afficherProposition(boite,p);return;}
const r=resultatInterception(camp);
if(r){afficherResultat(boite,r);return;}
if(FENETRE_DEFENSE.affiche)cacherDefense(boite);
}
function toucheDefense(k){
if(FENETRE_DEFENSE.affiche!=='proposition')return false;
const camp=campLocal(),p=propositionEnCours(camp,FENETRE_DEFENSE.fermees);
if(!p)return false;
const d=donneesProposition(p,batterieDe(camp,p.genre));
if(k==='i'){
if(!d.armee&&d.pretAvant)for(const cle of p.cles)ordonner({type:'repondreInterception',oui:true,cle});
}else if(k==='l'){
for(const cle of p.cles)if(ordonner({type:'repondreInterception',oui:false,cle}).ok&&!d.armee)FENETRE_DEFENSE.fermees[cle]=true;
}
majFenetreDefense();
return true;
}
if(el('defense'))el('defense').addEventListener('click',ev=>{
const b=ev.target.closest('button[data-touche]');
if(b&&!b.disabled&&enJeu&&!partieFinie)toucheDefense(b.dataset.touche);
});
function versMonde(sx,sy){return R3D.ecranVersSol(sx,sy)||{x:-9999,y:-9999};}
function entiteSous(x,y,garder){
let best=null,bd=Infinity;
for(const e of ents){
if(e.est==='unite'){
if(garder&&!garder(e))continue;
const d=Math.hypot(e.x-x,e.y-y);
if(d<e.rayon+6&&d<bd){bd=d;best=e;}
}
}
if(best)return best;
for(const e of ents)if(e.est==='batiment'&&Math.abs(e.x-x)<e.rayon&&Math.abs(e.y-y)<e.rayon&&(!garder||garder(e)))return e;
return null;
}
const RAYON_CLIC_VOL=22,RAYON_CLIC_SOL=26;
function entiteSousEcran(sx,sy,exact,selection){
const garder=!vueLocaleCourante&&!baseMasquee()?null:selection?vueLocale:connueLocale;
let racines=R3D.Unites.racines().concat(R3D.Batiments.racines());
if(R3D.Aliens&&R3D.Aliens.racines)racines=racines.concat(R3D.Aliens.racines()||[]);
const id=R3D.pick(sx,sy,racines);
if(id!=null){
const e=ents.find(x=>x.id===id);if(e&&!e.mort&&(!garder||garder(e)))return e;
if(!selection&&(!e||e.mort)){const f=fantomeLocal(id);if(f)return f;}
}
let best=null,bd=RAYON_CLIC_VOL;
for(const e of ents){
if(e.est!=='unite'||e.mort||!enVol(e)||partVisible(e)<0.5||(garder&&!garder(e)))continue;
const p=R3D.solVersEcran(e.x,e.y,altitudeDe(e));
if(!p.devant)continue;
const d=Math.hypot(p.x-sx,p.y-sy);
if(d<bd){bd=d;best=e;}
}
if(best)return best;
const m=versMonde(sx,sy),dessous=entiteSous(m.x,m.y,garder)||(selection?null:fantomeLocal(null,m.x,m.y));
if(dessous||exact)return dessous;
bd=RAYON_CLIC_SOL;
for(const e of ents){
if(e.est!=='unite'||e.mort||enVol(e)||(garder&&!garder(e)))continue;
const p=R3D.solVersEcran(e.x,e.y,6);
if(!p.devant)continue;
const d=Math.hypot(p.x-sx,p.y-sy);
if(d<bd){bd=d;best=e;}
}
return best;
}
function surEcran(e){
if(partVisible(e)<0.5)return null;
const p=R3D.solVersEcran(e.x,e.y,e.def.aerien?altitudeDe(e):6);
return p.devant?p:null;
}
function selectionner(liste){
for(const e of selection)e.selectionne=false;
selection=liste;
for(const e of selection)e.selectionne=true;
}
function ordonnerFormation(unites,x,y,type){
const n=unites.length,w=Math.ceil(Math.sqrt(n)),h=Math.ceil(n/w),esp=34;
unites.forEach((u,i)=>{
const ox=(i%w-(w-1)/2)*esp,oy=(Math.floor(i/w)-(h-1)/2)*esp;
u.ordre={type,x:x+ox,y:y+oy};u.cible=null;u.chemin=null;
});
}
const idsDe=liste=>liste.map(e=>e.id);
function pointOrdre(x,y){
if(!isFinite(x)||!isFinite(y)||x<-9000||y<-9000)return null;
return{x:Math.max(0,Math.min(LARG,x)),y:Math.max(0,Math.min(HAUT,y))};
}
function ordreDroit(x,y,cibleForcee){
const mes=selection.filter(e=>e.camp===campLocal());
const p=pointOrdre(x,y);
if(!mes.length||!p)return;
const o={type:'droit',ids:idsDe(mes),x:p.x,y:p.y};
if(cibleForcee!==undefined)o.cibleId=cibleForcee?cibleForcee.id:null;
ordonner(o);
}
function marquerCombat(unites,type,s){
for(const u of unites)if(u.est==='unite'&&saitAttaquer(u)&&!u.def.ouvrier&&u.ordre&&u.ordre.type===type)
Object.assign(u.ordre,{combat:true,cx:s.x,cy:s.y,cr:s.rayon||0});
}
function ordreSurFantome(x,y,f,attaque){
const camp=campLocal(),p=pointOrdre(x,y),mes=selection.filter(e=>e.camp===camp);
if(!p)return;
const marques=[],envoyer=o=>{const r=executerOrdre(camp,o);if(!r.ok&&r.genre)message(r.motif,r.genre);return r;};
const vise=u=>saitAttaquer(u)&&peutCibler(u,f);
if(!attaque&&estGalerie(f)&&galerieFermee(f)&&mes.some(estBombardier)&&mes.some(e=>!estBombardier(e))){
const tout=selection,B=tout.filter(estBombardier),A=tout.filter(e=>!estBombardier(e));
try{selection=B;ordreSurFantome(x,y,f,false);selection=A;ordreSurFantome(x,y,f,false);}finally{selection=tout;}
return;
}
if(galeriesActives()&&estGalerie(f)&&galerieFermee(f)&&mes.some(e=>e.est==='unite'&&e.def.arme&&!e.def.ouvrier)){
const avis='Galerie fermée : intouchable. Vos unités l’attendront devant.';
const ids=idsDe(attaque?mes.filter(e=>e.est==='unite'&&!e.def.ouvrier&&(e.def.arme||e.def.repare)):mes);
const r=envoyer({type:attaque?'attaqueDeplacement':'droit',ids,x:p.x,y:p.y,cibleId:null});
if(!r.ok)return;
if(roleMonde==='invite'){message(avis,'info');marques.push(attaque?{x:p.x,y:p.y,couleur:'#ff6b4a'}:{x:f.x,y:f.y,couleur:'#ff6b4a'});}
else{notifier(camp,avis);for(const m of r.retour||[])marques.push(m);}
for(const m of marques)effet('ordre',{x:m.x,y:m.y,duree:0.5,couleur:m.couleur});
return;
}
if(attaque){
const att=mes.filter(e=>e.est==='unite'&&!e.def.ouvrier&&vise(e));
if(!att.length||envoyer({type:'attaqueDeplacement',ids:idsDe(att),x:p.x,y:p.y,cibleId:null}).ok){
marques.push({x:p.x,y:p.y,couleur:'#ff6b4a'});
if(roleMonde!=='invite')marquerCombat(att,'attaqueDeplacement',f);
}
}else{
const unites=mes.filter(e=>e.est==='unite');
if(!unites.length)return ordreDroit(x,y,null);
const capteurs=estExtracteur(f)&&!refusCapture(camp,f)?unites.filter(u=>u.def.ouvrier):[];
const autres=unites.filter(u=>!capteurs.includes(u)),att=autres.filter(vise),reste=autres.filter(u=>!att.includes(u));
const vers=capteurs.concat(att);
if(vers.length&&!envoyer({type:'droit',ids:idsDe(vers),x:f.x,y:f.y,cibleId:null}).ok)return;
if(roleMonde!=='invite')for(const u of capteurs)if(u.ordre&&u.ordre.type==='aller')u.ordre.capture=true;
if(roleMonde!=='invite')marquerCombat(att,'aller',f);
if(roleMonde==='invite'&&!hostile(camp,f.camp))marques.push(...(retourOrdreLocal({type:'droit',ids:idsDe(unites),x:p.x,y:p.y,cibleId:null})||[]));
else if(roleMonde==='invite')marques.push({x:f.x,y:f.y,couleur:'#ff6b4a'});
else{
if(capteurs.length)marques.push({x:f.x,y:f.y,couleur:'#ffd27a'});
if(autres.length&&hostile(camp,f.camp))marques.push({x:f.x,y:f.y,couleur:'#ff6b4a'});
}
if(reste.length){const r=envoyer({type:'droit',ids:idsDe(reste),x:p.x,y:p.y,cibleId:null});
if(r.ok&&r.retour&&roleMonde!=='invite')for(const m of r.retour)marques.push(m);}
}
for(const m of marques)effet('ordre',{x:m.x,y:m.y,duree:0.5,couleur:m.couleur});
}
function clicDroitVue(sx,sy,x,y){
const c=entiteSousEcran(sx,sy);
if(fantomePompeNeutre(c))ordreSurFantome(x,y,c,false);
else if(fantomeHostile(c))ordreSurFantome(x,y,c,false);else ordreDroit(x,y,estFantome(c)?null:c);
}
function clicAttaqueVue(sx,sy,x,y){
const c=entiteSousEcran(sx,sy,true);
if(fantomeHostile(c))ordreSurFantome(x,y,c,true);else ordreAttaqueDeplacement(x,y,estFantome(c)?null:c);
}
function clicDroitMinicarte(x,y){
const f=fantomeHostile(fantomeLocal(null,x,y))||fantomePompeNeutre(fantomeLocal(null,x,y));
if(f)ordreSurFantome(x,y,f,false);else ordreDroit(x,y);
}
function ordreAttaqueDeplacement(x,y,cible){
const unites=selection.filter(e=>e.camp===campLocal()&&e.est==='unite'&&!e.def.ouvrier&&(e.def.arme||e.def.repare));
const p=pointOrdre(x,y);
if(!p)return;
if(!unites.length){effet('ordre',{x:p.x,y:p.y,duree:0.5,couleur:'#ff6b4a'});return;}
ordonner({type:'attaqueDeplacement',ids:idsDe(unites),x:p.x,y:p.y,cibleId:cible?cible.id:null});
}
function tenterPlacement(){
const{c,r}=cellulePlacement();
const ouvrierIds=idsDe(selection.filter(e=>e.camp===campLocal()&&e.est==='unite'&&e.def.ouvrier&&!e.mort));
const res=ordonner({type:'construire',bat:mode.bat,c,r,ouvrierIds});
if(!res.ok){if(res.code==='requis'||res.code==='ouvrier')mode=null;return;}
if(!touches.Shift)mode=null;
}
function ordonner(ordre){
const res=executerOrdre(campLocal(),ordre);
if(!res.ok&&res.genre)message(res.motif,res.genre);
if(res.retour)for(const r of res.retour)effet('ordre',{x:r.x,y:r.y,duree:0.5,couleur:r.couleur});
return res;
}
const TYPES_ORDRES=['droit','attaqueDeplacement','arret','ralliement','construire','produire','retirer',
'pouvoir','pause','abandon','alliance','proposerTreve','fabriquerMissile','tirGalerie','fabriquerMunition','repondreInterception',
'fabriquerMissileLourd','capturer','occuper','sortir','lancerSatellite','rechercherModele','attaqueModele','defenseModele','gardeFou','delegue','purger','demanderLien','repondreLien','couperLien','antivirus','treveHostile','donner','demanderDon'];
const ORDRES_LOCAUX=['pause','abandon','alliance','proposerTreve'];
const MAX_IDS_ORDRE=200;
const estEntier=v=>typeof v==='number'&&Number.isInteger(v);
const estNombre=v=>typeof v==='number'&&isFinite(v);
function dansCarte(x,y){return estNombre(x)&&estNombre(y)&&x>=0&&y>=0&&x<=LARG&&y<=HAUT;}
function entiteParId(id){
if(!estEntier(id))return null;
for(const e of ents)if(e.id===id)return e;
return null;
}
function entitesDeLOrdre(camp,ids,genre){
if(!Array.isArray(ids)||!ids.length)return 'Aucune entité désignée.';
if(ids.length>MAX_IDS_ORDRE)return 'Trop d’entités dans un seul ordre.';
const vus=new Set();
for(const id of ids){
if(!estEntier(id))return 'Identifiant d’entité invalide.';
if(vus.has(id))return 'Identifiant en double.';
vus.add(id);
}
const parId=new Map();
for(const e of ents)if(vus.has(e.id))parId.set(e.id,e);
const liste=[];
for(const id of ids){
const e=parId.get(id);
if(!e)return 'Entité inconnue ('+id+').';
if(e.mort)return 'Entité détruite ('+id+').';
if(e.camp!==camp)return 'Entité d’un autre camp ('+id+').';
if(genre&&e.est!==genre)return genre==='unite'?'Cet ordre ne s’adresse qu’à des unités.':'Cet ordre ne s’adresse qu’à des bâtiments.';
liste.push(e);
}
return liste;
}
function producteursDe(type,camp){
camp=camp||campJoueur;
const F=faction(camp);
return ents.filter(b=>b.est==='batiment'&&b.camp===camp&&!b.mort&&!b.enCours&&(F.production[b.type]||[]).includes(type));
}
function validerOrdre(camp,o){
const non=(motif,code,genre)=>({motif,code:code||'invalide',genre});
if(!o||typeof o!=='object'||Array.isArray(o))return non('Ordre illisible.');
const t=o.type;
if(typeof t!=='string'||!TYPES_ORDRES.includes(t))return non('Type d’ordre inconnu.');
if(typeof camp!=='string'||!CAMPS_JOUEURS.includes(camp)||!camps[camp])return non('Camp inconnu.');
const C=camps[camp];
if(ORDRES_LOCAUX.includes(t)&&camp!==campLocal())return non('Ordre réservé au joueur local.','reserve');
if(t==='pause')return o.oui===undefined||typeof o.oui==='boolean'?{}:non('Champ « oui » invalide.');
if(partieFinie)return non('La partie est terminée.','finie');
if(t==='abandon')return{};
if(t==='alliance'){
if(typeof o.oui!=='boolean')return non('Champ « oui » invalide.');
return surprise.etat==='dialogue'?{}:non('Aucune alliance à décider.','etat');
}
if(surprise.gel)return non('Partie figée (cinématique ou dialogue).','gel');
if(C.elimine)return non('Ce camp est éliminé : il ne donne plus d’ordre.','elimine');
if(t==='proposerTreve')return surprise.etat==='combat'&&!alliance?{}:non('Aucune trêve à proposer.','etat');
const cibleDe=()=>{
if(o.cibleId===undefined)return{cible:t==='droit'?undefined:null};
if(o.cibleId===null)return{cible:null};
const c=entiteParId(o.cibleId);
return c&&!c.mort&&connueDeEquipe(cleVue(camp),c)?{cible:c}:{motif:'Cible inconnue ou détruite.'};
};
switch(t){
case 'demanderLien':case 'repondreLien':case 'couperLien':{
if(t==='repondreLien'&&typeof o.oui!=='boolean')return non('Champ « oui » invalide.');
const m=empechementLien(camp,t,o.allie,o.oui);
return m?non(m,'lien','alerte'):{};
}
case 'donner':case 'demanderDon':{const m=empechementDon(camp,t,o.allie,o.montant);return m?non(m,'lien','alerte'):{};}
case 'treveHostile':{if(typeof o.oui!=='boolean')return non('Champ « oui » invalide.');const m=empechementTreve(camp,o.oui);return m?non(m,'treve','info'):{};}
case 'antivirus':{const m=empechementAntivirus(camp);return m?non(m,'lien','alerte'):{};}
case 'droit':case 'attaqueDeplacement':{
const l=entitesDeLOrdre(camp,o.ids,t==='attaqueDeplacement'?'unite':null);
if(typeof l==='string')return non(l,'entites');
if(!dansCarte(o.x,o.y))return non('Coordonnées hors de la carte.','coordonnees');
const c=cibleDe();
if(c.motif){
const s=estEntier(o.cibleId)?souvenirPerdu(camp,o.cibleId):null,arme=l.some(e=>e.est==='unite'&&e.def.arme&&!e.def.ouvrier);
if(!s)return non(c.motif,'cible');
if(!l.some(e=>e.est==='unite'))return{entites:l,cible:null};
if(hostile(camp,s.camp))return galerieFermee(s)&&arme?{entites:l,cible:null,avis:'Galerie fermée : intouchable. Vos unités l’attendront devant.'}:{entites:l,cible:null,souvenirOrdre:s};
return t==='droit'&&!refusCapture(camp,s)?{entites:l,cible:null,souvenirOrdre:s}:{entites:l,cible:null};
}
const vise=!galeriesActives()?null:cibleOrdre(camp,o,c.cible!==undefined?c.cible:entiteSous(o.x,o.y));
const B=t==='droit'&&galeriesActives()?l.filter(estBombardier):[];
if(B.length&&vise&&hostile(camp,vueOrdre(camp,vise).camp)){
const autres=l.filter(e=>!estBombardier(e));
if(estGalerie(vise)){
const v=autres.length?validerOrdre(camp,Object.assign({},o,{ids:autres.map(e=>e.id),cibleId:vise.id})):{entites:[],cible:null};
return v.motif?v:Object.assign({},v,{bombe:{unites:B,cible:vise}});
}
if(!autres.length)return non('Le bombardier furtif n’attaque que les galeries de tir.','cible','alerte');
}
if(vise&&estGalerie(vise)&&hostile(camp,vise.camp)&&l.some(e=>e.est==='unite'&&e.def.arme&&!e.def.ouvrier)){
const su=vueOrdre(camp,vise);
if(galerieFermee(su))return{entites:l,cible:null,avis:'Galerie fermée : intouchable. Vos unités l’attendront devant.'};
if(galerieFermee(vise))return{entites:l,cible:null,souvenirOrdre:su};
}
return{entites:l,cible:c.cible};
}
case 'arret':{
const l=entitesDeLOrdre(camp,o.ids,'unite');
return typeof l==='string'?non(l,'entites'):{entites:l};
}
case 'ralliement':{
const l=entitesDeLOrdre(camp,o.ids,'batiment');
if(typeof l==='string')return non(l,'entites');
return dansCarte(o.x,o.y)?{entites:l}:non('Coordonnées hors de la carte.','coordonnees');
}
case 'construire':{
const D=typeof o.bat==='string'&&Object.prototype.hasOwnProperty.call(BATIMENTS,o.bat)?BATIMENTS[o.bat]:null;
if(!D||!batimentsConstructibles(faction(camp)).includes(o.bat)||!autorise('batiments',o.bat))return non('Bâtiment impossible pour ce camp.','type');
if(!estEntier(o.c)||!estEntier(o.r))return non('Case invalide.','coordonnees');
if(!emplacementVu(camp,o.bat,o.c,o.r))return non(MOTIF_HORS_DE_VUE,'emplacement','alerte');
if(!emplacementLibrePour(camp,o.bat,o.c,o.r))return non('Emplacement impossible.','emplacement','alerte');
if(C.reserves<D.cout)return non('Réserves insuffisantes.','reserves','alerte');
if(D.requiert&&!ents.some(b=>b.camp===camp&&b.type===D.requiert&&!b.enCours&&!b.mort))
return non('Nécessite : '+BATIMENTS[D.requiert].nom+'.','requis','alerte');
const limite=empechementLimite(camp,o.bat);
if(limite)return non(limite,'requis','alerte');
let ouvriers;
if(o.ouvrierIds===undefined||(Array.isArray(o.ouvrierIds)&&!o.ouvrierIds.length)){
const u=ouvrierPour((o.c+D.taille/2)*TUILE,(o.r+D.taille/2)*TUILE,camp);
if(!u)return non('Aucun ouvrier pour construire : formez-en un au QG (onglet Infanterie).','ouvrier','alerte');
ouvriers=[u];
}else{
ouvriers=entitesDeLOrdre(camp,o.ouvrierIds,'unite');
if(typeof ouvriers==='string')return non(ouvriers,'entites');
if(!ouvriers.every(u=>u.def.ouvrier))return non('Seuls les ouvriers construisent.','entites');
}
if(baseOccupe(o.bat,o.c,o.r,0))return non('Emplacement impossible.','emplacement','alerte');
return{ouvriers,D};
}
case 'produire':case 'retirer':{
const u=o.unite;
if(typeof u!=='string'||!Object.prototype.hasOwnProperty.call(UNITES,u))return non('Type d’unité inconnu.','type');
let b=null;
if(o.batId!==undefined){
const l=entitesDeLOrdre(camp,[o.batId],'batiment');
if(typeof l==='string')return non(l,'entites');
b=l[0];
}
if(t==='retirer'){
if(b)return b.file.includes(u)?{bat:b}:non('Ce type n’est pas dans la file de ce bâtiment.','file');
let best=null,bk=0;
for(const p of producteursDe(u,camp)){const k=p.file.filter(x=>x===u).length;if(k>bk){bk=k;best=p;}}
return best?{bat:best}:non('Aucune commande de ce type à retirer.','file');
}
if(!autorise('unites',u))return non('Unité non autorisée.','type');
if(b){
if(b.enCours)return non('Bâtiment en construction.','enCours');
if(!(faction(camp).production[b.type]||[]).includes(u))return non('Ce bâtiment ne produit pas ce type d’unité.','type');
}else{
let prods=producteursDe(u,camp).filter(p=>p.file.length<5);
if(UNITES[u].avion)prods=prods.filter(p=>!aeroportPlein(p));
if(UNITES[u].forme==='helico')prods=prods.filter(p=>!helicosPlein(p));
prods.sort((a,c)=>a.file.length-c.file.length);
if(!prods.length)return non('Aucun bâtiment ne peut produire ce type maintenant.','producteur');
b=prods[0];
}
const m=empechementProduction(b,u);
if(m)return non(m,'production',m===MOTIF_RESERVES?'alerte':'info');
return{bat:b};
}
case 'pouvoir':{
if(typeof o.cle!=='string')return non('Pouvoir inconnu.','pouvoir');
const P=(POUVOIRS[C.faction]||[]).find(p=>p.cle===o.cle);
if(!P)return non('Pouvoir inconnu pour ce camp.','pouvoir');
if(P.cible&&(typeof o.x!=='number'||typeof o.y!=='number'))return non('Cible du pouvoir manquante.','coordonnees');
const e=empechementPouvoir(camp,P,o.x,o.y);
if(e)return non(e,'pouvoir','alerte');
if(!pouvoirsActifs[camp])return non('Pouvoirs désactivés pour ce camp.','pouvoir');
if(C.points<P.cout)return non('Points de commandement insuffisants.','points');
if((C.recharges[o.cle]||0)>0)return non('Pouvoir en recharge.','recharge');
return{P};
}
case 'fabriquerMissile':case 'tirGalerie':{
if(!galeriesActives())return non(MOTIF_SANS_GALERIES,'galerie','alerte');
const l=entitesDeLOrdre(camp,[o.id],'batiment');
if(typeof l==='string')return non(l,'entites');
const b=l[0];
if(!estGalerie(b))return non('Ce bâtiment n’est pas une galerie de tir.','type','alerte');
if(t==='fabriquerMissile'){
const m=empechementFabrication(b);
return m?non(m,m===MOTIF_RESERVES?'reserves':'galerie','alerte'):{bat:b};
}
if(!estNombre(o.x)||!estNombre(o.y))return non('Cible du tir manquante.','coordonnees','alerte');
const deux=o.x2!==undefined||o.y2!==undefined;
if(deux&&!(estNombre(o.x2)&&estNombre(o.y2)&&dansCarte(o.x2,o.y2)))return non('Seconde cible hors de la carte.','coordonnees','alerte');
const m=empechementTirGalerie(b,o.x,o.y,deux?o.x2:undefined,deux?o.y2:undefined);
return m?non(m,dansCarte(o.x,o.y)?'galerie':'coordonnees','alerte'):{bat:b};
}
case 'fabriquerMissileLourd':{
if(!galeriesActives())return non(MOTIF_SANS_GALERIES,'galerie','alerte');
const l=entitesDeLOrdre(camp,[o.id],'batiment');
if(typeof l==='string')return non(l,'entites');
const b=l[0];
if(!estGalerie(b))return non('Ce bâtiment n’est pas une galerie de tir.','type','alerte');
const m=empechementFabricationLourd(b);
return m?non(m,m===MOTIF_RESERVES?'reserves':'galerie','alerte'):{bat:b};
}
case 'fabriquerMunition':{
if(!galeriesActives())return non(MOTIF_SANS_GALERIES,'galerie','alerte');
const l=entitesDeLOrdre(camp,[o.id],'batiment');
if(typeof l==='string')return non(l,'entites');
const b=l[0];
if(!estBatterie(b)&&!estBaseFurtive(b))return non('Ce bâtiment n’est pas une Batterie Parasol.','type','alerte');
const m=estBaseFurtive(b)?empechementBombe(b):empechementMunition(b);
return m?non(m,m===MOTIF_RESERVES?'reserves':'defense','alerte'):{bat:b};
}
case 'lancerSatellite':{
if(!brouillardActif())return non(MOTIF_SANS_BROUILLARD,'satellite','alerte');
const l=entitesDeLOrdre(camp,[o.id],'batiment');
if(typeof l==='string')return non(l,'entites');
const b=l[0];
if(!estLanceur(b))return non('Ce bâtiment n’est pas un lanceur de satellites.','type','alerte');
const m=empechementSatellite(b);
return m?non(m,m===MOTIF_RESERVES?'reserves':'satellite','alerte'):{bat:b};
}
case 'rechercherModele':{
if(!calculActif())return non(MOTIF_SANS_CALCUL,'calcul','alerte');
const l=entitesDeLOrdre(camp,[o.id],'batiment');
if(typeof l==='string')return non(l,'entites');
const b=l[0];
if(!b.def.calcul||b.def.calcul.genre!=='laboratoire')return non('Ce bâtiment n’est pas un laboratoire d’IA.','type','alerte');
const m=empechementRecherche(b);
return m?non(m,m===MOTIF_RESERVES?'reserves':'calcul','alerte'):{bat:b};
}
case 'gardeFou':{
if(!calculActif())return non(MOTIF_SANS_GARDE_FOUS,'calcul','alerte');
const l=entitesDeLOrdre(camp,[o.id],'batiment');
if(typeof l==='string')return non(l,'entites');
const b=l[0];
if(!b.def.calcul||b.def.calcul.genre!=='laboratoire')return non('Ce bâtiment n’est pas un laboratoire d’IA.','type','alerte');
const m=empechementGardeFou(b);
return m?non(m,m===MOTIF_RESERVES?'reserves':'calcul','alerte'):{bat:b};
}
case 'purger':{
const l=entitesDeLOrdre(camp,o.ids,'batiment');
if(typeof l==='string')return non(l,'entites');
const bons=l.filter(b=>!empechementPurge(b));
return bons.length?{entites:bons}:non(empechementPurge(l[0]),'purge','alerte');
}
case 'delegue':{
if(!calculActif())return non(MOTIF_SANS_DELEGUES,'calcul','alerte');
const l=entitesDeLOrdre(camp,[o.id],'batiment');
if(typeof l==='string')return non(l,'entites');
const b=l[0];
if(!b.def.calcul||b.def.calcul.genre!=='laboratoire')return non('Ce bâtiment n’est pas un laboratoire d’IA.','type','alerte');
if(b.enCours)return non('Le laboratoire est encore en construction.','calcul','alerte');
if(typeof o.cle!=='string'||!Object.prototype.hasOwnProperty.call(DELEGUES,o.cle)||typeof o.actif!=='boolean')return non('Délégué inconnu.','invalide');
const m=o.actif?empechementDelegue(camp,o.cle):null;
return m?non(m,'calcul','alerte'):{bat:b};
}
case 'attaqueModele':case 'defenseModele':{
if(!calculActif())return non(MOTIF_SANS_ATTAQUES,'calcul','alerte');
const l=entitesDeLOrdre(camp,[o.id],'batiment');
if(typeof l==='string')return non(l,'entites');
const b=l[0],attaque=o.type==='attaqueModele';
if(!b.def.calcul||b.def.calcul.genre!=='laboratoire')return non('Ce bâtiment n’est pas un laboratoire d’IA.','type','alerte');
if(typeof o.cle!=='string'||!(attaque?CLES_ATTAQUES:CLES_DEFENSES).includes(o.cle))return non(attaque?'Attaque inconnue.':'Défense inconnue.','invalide');
const avecCible=attaque||o.cle==='redemarrer',cible=avecCible?entiteParId(o.cibleId):null;
const m=attaque?empechementAttaque(b,o.cle,cible):empechementDefenseModele(b,o.cle,avecCible?cible:undefined);
return m?non(m,m===MOTIF_RESERVES?'reserves':'calcul','alerte'):{bat:b,cible};
}
case 'capturer':{
const l=entitesDeLOrdre(camp,o.ids,'unite');
if(typeof l==='string')return non(l,'entites');
if(!l.every(u=>u.def.ouvrier))return non('Seuls les ouvriers capturent une pompe.','entites','alerte');
const c=cibleDe();if(c.motif)return non(c.motif,'cible');
const m=refusCapture(camp,c.cible);
return m?non(m,'cible','alerte'):{entites:l,cible:c.cible};
}
case 'occuper':{
const l=entitesDeLOrdre(camp,o.ids,'unite');
if(typeof l==='string')return non(l,'entites');
if(!l.every(admisImmeuble))return non('Seule l’infanterie de combat entre dans un immeuble (ni ouvrier, ni soigneur, ni véhicule).','entites','alerte');
const c=cibleDe();if(c.motif)return non(c.motif,'cible');
const m=refusOccuper(camp,immeubleCru(camp,c.cible));
return m?non(m,'cible','alerte'):{entites:l,cible:c.cible};
}
case 'sortir':{
const c=cibleDe();if(c.motif)return non(c.motif,'cible');
const b=c.cible;
if(!estImmeuble(b))return non('Seul un immeuble se vide de ses occupants.','cible','alerte');
if(b.ruine)return non('Cet immeuble est en ruine.','cible','alerte');
if(b.camp!==camp)return non('Cet immeuble n’est pas à vous.','cible','alerte');
if(!b.occupants.length)return non('Personne à faire sortir.','cible','alerte');
return{cible:b};
}
case 'repondreInterception':{
if(!galeriesActives())return non(MOTIF_SANS_GALERIES,'galerie','alerte');
if(typeof o.oui!=='boolean')return non('Champ « oui » invalide.');
if(o.cle!==undefined&&typeof o.cle!=='string')return non('Proposition inconnue.','etat');
const E=C.interception;
const p=!E?null:o.cle===undefined?propositionOuverte(camp)
:Object.prototype.hasOwnProperty.call(E.propositions,o.cle)?E.propositions[o.cle]:null;
if(!p||!galerieDeProposition(p))return non('Aucune interception à décider.','etat');
if(!batterieDe(camp,p.genre))return non(p.genre==='zenith'?'Aucune Batterie Zénith en service.':'Aucune Batterie Parasol en service.','etat');
return{};
}
}
return non('Type d’ordre inconnu.');
}
function executerOrdre(camp,ordre){
if(roleMonde==='invite')return envoyerOrdreInvite(camp,ordre);
let v;
try{v=validerOrdre(camp,ordre);}
catch(err){v={motif:'Ordre illisible.',code:'invalide'};}
if(v.motif&&v.code==='emplacement')decouvrirParPlacement(camp,ordre);
if(v.motif)return{ok:false,motif:v.motif,code:v.code,genre:v.genre};
return appliquerOrdre(camp,ordre,v);
}
function cibleOrdre(camp,o,cible){
if(baseMasquee()){
const z=cible===undefined?entiteSous(o.x,o.y):cible;
if(!connueDeEquipe(cleVue(camp),z))return null;
}
if(!brouillardActif()||(camps[camp].ia&&!ordinateurAveugle(camp)))return cible;
const c=cible===undefined?entiteSous(o.x,o.y):cible;
return c&&(hostile(camp,c.camp)||(enTreve(camp,c.camp)&&equipeDe(camp)!==equipeDe(c.camp))||(vueParJoueur()&&c.est==='unite'&&c.camp!==camp))&&!cibleConnue(camp,c)?null:c;
}
function vueOrdre(camp,e){
if(!brouillardActif()||!e||e.est!=='batiment'||(camps[camp].ia&&!ordinateurAveugle(camp)))return e;
const q=cleVue(camp);
if(entiteVue(vueCle(q),e))return e;
return souvenirDans(memoireVue[q],e.id)||e;
}
function appliquerOrdreSurSouvenir(camp,mes,o,s){
const unites=mes.filter(e=>e.est==='unite');
if(o.type==='attaqueDeplacement'){
const att=unites.filter(u=>!u.def.ouvrier&&saitAttaquer(u)&&peutCibler(u,s));
leverArretJoueur(att);ordonnerFormation(att,o.x,o.y,'attaqueDeplacement');marquerCombat(att,'attaqueDeplacement',s);
return[{x:o.x,y:o.y,couleur:'#ff6b4a'}];
}
const capteurs=estExtracteur(s)&&!refusCapture(camp,s)?unites.filter(u=>u.def.ouvrier):[];
const att=unites.filter(u=>saitAttaquer(u)&&!capteurs.includes(u)&&peutCibler(u,s)),reste=mes.filter(e=>!att.includes(e)&&!capteurs.includes(e));
ordonnerFormation(capteurs.concat(att),s.x,s.y,'aller');marquerCombat(att,'aller',s);
for(const u of capteurs)u.ordre.capture=true;
const retour=capteurs.length?[{x:s.x,y:s.y,couleur:'#ffd27a'}]:[];
if(hostile(camp,s.camp))retour.push({x:s.x,y:s.y,couleur:'#ff6b4a'});
return reste.some(e=>e.est==='unite')?retour.concat(appliquerOrdreDroit(camp,reste.filter(e=>e.est==='unite'),o.x,o.y,null)):retour;
}
function appliquerOrdre(camp,o,v){
const fait=(retour,plus)=>Object.assign({ok:true},retour?{retour}:null,plus||null);
if(v.avis)notifier(camp,v.avis);
if(v.entites)lacherDelegues(v.entites);
if(v.entites&&o.type!=='attaqueDeplacement')leverArretJoueur(v.entites);
if(v.bombe){
const q=v.bombe,retour=ordonnerBombardement(camp,q.unites,q.cible);
if(!v.entites.length)return fait(retour);
const r=appliquerOrdre(camp,o,Object.assign({},v,{bombe:null,avis:null}));
return r.ok?fait(retour.concat(r.retour||[])):r;
}
if(v.souvenirOrdre)return fait(appliquerOrdreSurSouvenir(camp,v.entites,o,v.souvenirOrdre));
switch(o.type){
case 'droit':return fait(appliquerOrdreDroit(camp,v.entites,o.x,o.y,cibleOrdre(camp,o,v.cible)));
case 'attaqueDeplacement':{
const unites=v.entites.filter(e=>!e.def.ouvrier&&(e.def.arme||e.def.repare)),cible=cibleOrdre(camp,o,v.cible);
if(cible&&(hostile(camp,vueOrdre(camp,cible).camp)||hostileVue(camp,cible))){for(const u of unites)if(u.def.arme&&peutCibler(u,cible)){u.ordre={type:'attaquer',cible};u.cible=cible;delete u.arretJoueur;}}
else{leverArretJoueur(unites);ordonnerFormation(unites,o.x,o.y,'attaqueDeplacement');}
return fait([{x:o.x,y:o.y,couleur:'#ff6b4a'}]);
}
case 'arret':{
const tenir=calculActif()&&!camps[camp].ia;
for(const u of v.entites){
u.ordre=null;u.cible=null;u.chemin=null;
if(u.def.collecteur)u.gare=true;
if(u.def.avion){u.attente=null;u.passe=null;if(u.phase!=='sol')u.ordre={type:'rentrer'};}
else if(tenir&&!u.def.collecteur)u.arretJoueur=true;
}
return fait();
}
case 'ralliement':
for(const b of v.entites)if(!b.def.arme&&!b.def.immeuble)b.rally={x:o.x,y:o.y};
return fait([{x:o.x,y:o.y,couleur:'#7dff8a'}]);
case 'construire':{
const b=construireBatiment(camp,o.bat,o.c,o.r,v.ouvriers);
if(b)leverArretJoueur(v.ouvriers);
return b?fait(null,{id:b.id}):{ok:false,motif:'Réserves insuffisantes.',code:'reserves',genre:'alerte'};
}
case 'produire':return commander(v.bat,o.unite)?fait(null,{id:v.bat.id}):{ok:false,motif:'Commande refusée.',code:'production'};
case 'retirer':retirerDeFile(v.bat,o.unite);return fait(null,{id:v.bat.id});
case 'pouvoir':{
const ok=v.P.cible?activerPouvoir(camp,o.cle,o.x,o.y):activerPouvoir(camp,o.cle);
return ok?fait():{ok:false,motif:'Pouvoir indisponible.',code:'pouvoir'};
}
case 'pause':if(o.oui===undefined||o.oui!==enPause)basculerPause();return fait();
case 'abandon':
if(MISSION){finMission(false,'Mission abandonnée.');MS.fin.immediat=true;verifierDebriefing();}
else if(modeReseau==='hote')quitterPartieReseau();
else location.href=location.pathname;
return fait();
case 'alliance':repondreAlliance(o.oui);return fait();
case 'proposerTreve':proposerAlliance();return fait();
case 'fabriquerMissile':return commanderMissile(v.bat)?fait(null,{id:v.bat.id}):{ok:false,motif:'Commande refusée.',code:'galerie'};
case 'tirGalerie':return(o.x2!==undefined?ouvrirGalerie(v.bat,o.x,o.y,o.x2,o.y2):ouvrirGalerie(v.bat,o.x,o.y))?fait(null,{id:v.bat.id}):{ok:false,motif:'Tir refusé.',code:'galerie'};
case 'fabriquerMissileLourd':return commanderMissileLourd(v.bat)?fait(null,{id:v.bat.id}):{ok:false,motif:'Commande refusée.',code:'galerie'};
case 'fabriquerMunition':return(estBaseFurtive(v.bat)?commanderBombe(v.bat):commanderMunition(v.bat))?fait(null,{id:v.bat.id}):{ok:false,motif:'Commande refusée.',code:'defense'};
case 'lancerSatellite':return commanderSatellite(v.bat)?fait(null,{id:v.bat.id}):{ok:false,motif:'Commande refusée.',code:'satellite'};
case 'rechercherModele':return commanderRecherche(v.bat)?fait(null,{id:v.bat.id}):{ok:false,motif:'Commande refusée.',code:'calcul'};
case 'gardeFou':return commanderGardeFou(v.bat)?fait(null,{id:v.bat.id}):{ok:false,motif:'Commande refusée.',code:'calcul'};
case 'demanderLien':demanderLien(camp,o.allie);return fait();
case 'repondreLien':repondreLien(camp,o.allie,o.oui);return fait();
case 'couperLien':couperLien(camp,o.allie);return fait();
case 'donner':donner(camp,o.allie,o.montant);return fait();
case 'demanderDon':demanderDon(camp,o.allie);return fait();
case 'treveHostile':deciderTreve(camp,o.oui);return fait();
case 'antivirus':return lancerAntivirus(camp)?fait():{ok:false,motif:'Antivirus refusé.',code:'lien'};
case 'purger':{let n=0;for(const b of v.entites)if(lancerPurge(b))n++;return n?fait(null,{n}):{ok:false,motif:'Purge refusée.',code:'purge'};}
case 'delegue':return commanderDelegue(camp,o.cle,o.actif)?fait(null,{id:v.bat.id}):{ok:false,motif:'Commande refusée.',code:'calcul'};
case 'attaqueModele':return lancerAttaque(v.bat,o.cle,v.cible)?fait(null,{id:v.bat.id}):{ok:false,motif:'Attaque refusée.',code:'calcul'};
case 'defenseModele':return lancerDefenseModele(v.bat,o.cle,v.cible)?fait(null,{id:v.bat.id}):{ok:false,motif:'Défense refusée.',code:'calcul'};
case 'repondreInterception':return repondreInterception(camp,o.oui,o.cle)?fait():{ok:false,motif:'Réponse refusée.',code:'etat'};
case 'capturer':return fait(ordonnerCapture(v.entites,v.cible));
case 'occuper':return fait(ordonnerOccupation(v.entites,v.cible));
case 'sortir':{const l=viderImmeuble(v.cible);return fait([{x:v.cible.x,y:v.cible.y,couleur:'#7dff8a'}],{n:l.length});}
}
return{ok:false,motif:'Type d’ordre inconnu.',code:'invalide'};
}
function retirerDeFile(b,type){
const i=b.file.lastIndexOf(type);
if(i<0)return false;
b.file.splice(i,1);
if(camps[b.camp])camps[b.camp].reserves+=UNITES[type].cout;
if(i===0)b.prodT=0;
return true;
}
function ordonnerCapture(ouvriers,b){
for(const u of ouvriers){u.ordre={type:'capturer',bat:b};u.cible=null;u.chemin=null;}
return[{x:b.x,y:b.y,couleur:'#ffd27a'}];
}
function ordonnerOccupation(unites,b){
for(const u of unites){u.ordre={type:'occuper',bat:b};u.cible=null;u.chemin=null;}
return[{x:b.x,y:b.y,couleur:'#7dff8a'}];
}
function ordonnerBombardement(camp,unites,cible){
for(const u of unites){u.ordre={type:'attaquer',cible};u.cible=cible;u.chemin=null;u.passe=null;}
if(unites.every(u=>u.munitions<1))notifier(camp,'Aucune bombe à bord : le bombardier partira dès qu’une bombe sera chargée.','alerte');
return[{x:cible.x,y:cible.y,couleur:'#ff6b4a'}];
}
function appliquerOrdreDroit(camp,mes,x,y,cibleForcee){
const retour=[];
const unites=mes.filter(e=>e.est==='unite');
if(!unites.length){
for(const b of mes)if(b.est==='batiment'&&!b.def.arme&&!estAnnexe(b))b.rally={x,y};
retour.push({x,y,couleur:'#7dff8a'});
return retour;
}
const cible=cibleForcee!==undefined?cibleForcee:entiteSous(x,y);
const n=noeuds.find(k=>k.reste>0&&Math.hypot(k.x-x,k.y-y)<k.rayon+10);
const ouvriers=unites.filter(u=>u.def.ouvrier),collecteurs=unites.filter(u=>u.def.collecteur);
const cru=estImmeuble(cible)?immeubleCru(camp,cible):null;
if(cru&&!hostile(camp,cru.camp)){
const fantassins=unites.filter(admisImmeuble);
const m=fantassins.length?refusOccuper(camp,cru):null;
if(fantassins.length&&!m){
const marques=ordonnerOccupation(fantassins,cible),autres=unites.filter(u=>!admisImmeuble(u));
return autres.length?marques.concat(appliquerOrdreDroit(camp,autres,x,y,cible)):marques;
}
if(m)notifier(camp,m);
}
if(ouvriers.length&&estExtracteur(cible)&&!refusCapture(camp,cible)){
const marques=ordonnerCapture(ouvriers,cible);
const autres=unites.filter(u=>!u.def.ouvrier);
return autres.length?marques.concat(appliquerOrdreDroit(camp,autres,x,y,cible)):marques;
}
for(const u of collecteurs)u.gare=false;
let reste=unites;
const motif=cible?refusSoin(unites,cible):null;
if(motif)notifier(camp,motif);
if(cible&&(hostile(camp,vueOrdre(camp,cible).camp)||hostileVue(camp,cible))){
const att=unites.filter(u=>u.def.arme&&peutCibler(u,cible));
for(const u of att){u.ordre={type:'attaquer',cible};u.cible=cible;u.chemin=null;}
reste=unites.filter(u=>!att.includes(u));
retour.push({x:cible.x,y:cible.y,couleur:'#ff6b4a'});
if(n&&collecteurs.length){
for(const u of collecteurs){u.ordre=ordreRecolte(n);if(u.charge>=u.def.capacite)u.ordre.retour=true;u.chemin=null;}
reste=reste.filter(u=>!u.def.collecteur);
retour.push({x:n.x,y:n.y,couleur:'#5fc3e4'});
}
}else if(n&&collecteurs.length){
for(const u of collecteurs){u.ordre=ordreRecolte(n);if(u.charge>=u.def.capacite)u.ordre.retour=true;u.chemin=null;}
reste=unites.filter(u=>!u.def.collecteur);
retour.push({x:n.x,y:n.y,couleur:'#5fc3e4'});
}else if(cible&&unites.some(u=>u.def.repare&&peutSoigner(u,cible))){
const soignants=unites.filter(u=>u.def.repare&&peutSoigner(u,cible));
for(const u of soignants){u.ordre={type:'soigner',cible};u.cibleSoin=cible;u.chemin=null;}
reste=unites.filter(u=>!soignants.includes(u));
retour.push({x:cible.x,y:cible.y,couleur:'#7dff8a'});
}else if(cible&&cible.camp===camp&&cible.est==='batiment'&&cible.enCours&&ouvriers.length){
for(const u of ouvriers){u.ordre={type:'construire',bat:cible};u.chemin=null;}
reste=unites.filter(u=>!u.def.ouvrier);
}else if(cible&&cible.camp===camp&&cible.est==='batiment'&&!cible.enCours&&cible.pv<cible.pvMax&&!estGalerie(cible)&&!estExtracteur(cible)&&ouvriers.length){
for(const u of ouvriers){u.ordre={type:'reparer',bat:cible};u.chemin=null;}
reste=unites.filter(u=>!u.def.ouvrier);
retour.push({x:cible.x,y:cible.y,couleur:'#7dff8a'});
}else if(cible&&cible.camp===camp&&cible.est==='batiment'&&cible.def.depot&&!cible.enCours&&collecteurs.some(u=>u.charge>0)){
for(const u of collecteurs){const o=u.ordre&&u.ordre.type==='recolter'?u.ordre:(u.ordre=ordreRecolte(champPour(u)));o.retour=u.charge>0;u.chemin=null;}
reste=unites.filter(u=>!u.def.collecteur);
}
if(n&&ouvriers.length&&!collecteurs.length)notifier(camp,'Les ouvriers ne récoltent pas : produisez des collecteurs au QG.');
if(reste.length){
ordonnerFormation(reste,x,y,'aller');
retour.push({x,y,couleur:'#7dff8a'});
}
return retour;
}
cv.addEventListener('contextmenu',e=>e.preventDefault());
cv.addEventListener('mousedown',e=>{
if(!enJeu||partieFinie||surprise.gel)return;
const m=versMonde(e.clientX,e.clientY);
souris.mx=m.x;souris.my=m.y;
if(e.button===0){
if(mode&&mode.type==='placer'){tenterPlacement();return;}
if(mode&&mode.type==='pouvoir'){if(ordonner({type:'pouvoir',cle:mode.cle,x:m.x,y:m.y}).ok)mode=null;return;}
if(mode&&mode.type==='galerie'){tirerGalerieVers(m.x,m.y);return;}
if(mode&&mode.type==='modele'){viserModeleVers(e.clientX,e.clientY);return;}
if(mode&&mode.type==='attaque'){clicAttaqueVue(e.clientX,e.clientY,m.x,m.y);mode=null;return;}
souris.bas=true;souris.dx=e.clientX;souris.dy=e.clientY;
}else if(e.button===2){
if(mode){mode=null;return;}
clicDroitVue(e.clientX,e.clientY,m.x,m.y);
}
});
addEventListener('mouseup',e=>{
if(e.button!==0||!souris.bas)return;
souris.bas=false;
if(Math.abs(souris.x-souris.dx)>5||Math.abs(souris.y-souris.dy)>5){
const x0=Math.min(souris.x,souris.dx),x1=Math.max(souris.x,souris.dx),y0=Math.min(souris.y,souris.dy),y1=Math.max(souris.y,souris.dy);
let liste=ents.filter(u=>{
if(u.camp!==campJoueur||u.est!=='unite')return false;
const p=surEcran(u);
return p&&p.x>=x0&&p.x<=x1&&p.y>=y0&&p.y<=y1;
});
if(liste.some(saitAttaquer))liste=liste.filter(u=>saitAttaquer(u)||u.def.repare);
else if(liste.some(u=>!u.def.ouvrier))liste=liste.filter(u=>!u.def.ouvrier);
if(e.shiftKey)liste=[...new Set([...selection.filter(s=>s.est==='unite'),...liste])];
selectionner(liste);
}else{
const cible=entiteSousEcran(souris.x,souris.y,false,true);
if(!cible)selectionner([]);
else if(e.shiftKey&&cible.camp===campJoueur&&cible.est==='unite'&&selection.every(s=>s.camp===campJoueur&&s.est==='unite')){
selectionner(selection.includes(cible)?selection.filter(s=>s!==cible):[...selection,cible]);
}else if(e.detail>=2&&cible.camp===campJoueur&&cible.est==='unite'){
selectionner(ents.filter(u=>{
if(u.camp!==campJoueur||u.type!==cible.type)return false;
const p=surEcran(u);return p&&p.x>0&&p.x<largEcran&&p.y>0&&p.y<hautEcran;
}));
}else selectionner([cible]);
}
});
addEventListener('mousemove',e=>{
souris.x=e.clientX;souris.y=e.clientY;souris.dedans=true;souris.sortie=null;
souris.surInterface=e.target!==cv;
if(window.R3D&&R3D.vue){const m=versMonde(souris.x,souris.y);souris.mx=m.x;souris.my=m.y;}
if(souris.miniBas&&minicarteBrouillee())souris.miniBas=false;
if(souris.miniBas)deplacerCameraMini(e);
});
document.addEventListener('mouseleave',()=>{souris.dedans=false;});
document.addEventListener('mouseout',e=>{
if(e.relatedTarget)return;
souris.dedans=false;
const dx=e.clientX<=2?-1:e.clientX>=innerWidth-2?1:0,dy=e.clientY<=2?-1:e.clientY>=innerHeight-2?1:0;
souris.sortie=(dx||dy)?{dx,dy,t:performance.now()}:null;
});
addEventListener('blur',()=>{souris.dedans=false;souris.sortie=null;});
let survolT=0;
cv.addEventListener('mousemove',e=>{
if(!enJeu)return;
const t=performance.now();if(t-survolT<80)return;survolT=t;
poserCurseur(cleCurseur(entiteSousEcran(e.clientX,e.clientY,!!(mode&&(mode.type==='attaque'||mode.type==='modele')))));
});
function cleCurseur(c){
c=pourCurseur(c);
if(!mode&&estImmeuble(c)&&!refusOccuper(campJoueur,c)&&selection.some(s=>s.camp===campJoueur&&admisImmeuble(s)))return 'entree';
if(!mode&&estExtracteur(c)&&!refusCapture(campJoueur,c)&&selection.some(s=>s.camp===campJoueur&&s.est==='unite'&&s.def.ouvrier))return 'capture';
if(mode&&mode.type==='modele'){
const L=entiteParId(mode.id);
if(!c||c.est!=='batiment'||!L)return 'mode';
if(mode.defense)return empechementDefenseModele(L,mode.cle,c)?'mode':'pointe';
return empechementAttaque(L,mode.cle,c)?'mode':'attaque';
}
const attaque=!!c&&selection.some(s=>s.camp===campJoueur&&s.est==='unite'&&!s.mort&&saitAttaquer(s)&&!(mode&&s.def.bombardier)&&peutCibler(s,c));
if(mode)return mode.type==='attaque'&&attaque?'attaque':'mode';
if(attaque)return 'attaque';
return c?'pointe':'defaut';
}
const CURSEUR_ATTAQUE='url("data:image/svg+xml,'+encodeURIComponent(
'<svg xmlns="http://www.w3.org/2000/svg" width="32" height="32" viewBox="0 0 32 32">'+
'<g fill="none" stroke="#1a0503" stroke-width="5" stroke-linecap="round"><circle cx="16" cy="16" r="9"/><path d="M16 2v8M16 22v8M2 16h8M22 16h8"/></g>'+
'<g fill="none" stroke="#ff3b28" stroke-width="2.5" stroke-linecap="round"><circle cx="16" cy="16" r="9"/><path d="M16 2v8M16 22v8M2 16h8M22 16h8"/></g>'+
'<circle cx="16" cy="16" r="1.8" fill="#ff3b28"/></svg>')+'") 16 16, crosshair';
const CURSEURS={entree:'cell',capture:'copy',attaque:CURSEUR_ATTAQUE,mode:'crosshair',pointe:'pointer',defaut:'default'};
let curseurCle='';
function poserCurseur(cle){
if(cle===curseurCle)return;
curseurCle=cle;cv.style.cursor=CURSEURS[cle]||'default';
}
function zoomer(facteur){
const v=R3D.vue;
v.distance=Math.max(v.distanceMin,Math.min(v.distanceMax,v.distance*facteur));
}
cv.addEventListener('wheel',e=>{
e.preventDefault();
if(!enJeu)return;
zoomer(e.deltaY>0?1.12:1/1.12);
},{passive:false});
const touchesZoom={};
const ZOOM_CLAVIER=1.15;
function sensZoomTouche(e){
if(e.ctrlKey||e.metaKey||e.altKey)return 0;
if(e.code==='NumpadAdd'||e.key==='+'||e.key==='='||e.key==='PageUp')return-1;
if(e.code==='NumpadSubtract'||e.key==='-'||e.key==='PageDown')return 1;
return 0;
}
function zoomClavier(dt){
let sens=0;
for(const code in touchesZoom)sens+=touchesZoom[code];
if(sens)zoomer(Math.exp(Math.sign(sens)*ZOOM_CLAVIER*dt));
}
addEventListener('blur',()=>{for(const code in touchesZoom)delete touchesZoom[code];for(const k in touches)touches[k]=false;});
function deplacerCameraMini(e){
const r=miniCv.getBoundingClientRect();
R3D.vue.x=(e.clientX-r.left)/ECH;R3D.vue.y=(e.clientY-r.top)/ECH;
bornerCamera();
}
miniCv.addEventListener('contextmenu',e=>e.preventDefault());
function clicMinicarteBrouillee(bouton){
if(!minicarteBrouillee())return false;
if(bouton===2&&mode)mode=null;
else message('Minicarte brouillée : encore '+secondesModele(camps[campLocal()].brouille.reste)+' s.','alerte');
return true;
}
miniCv.addEventListener('mousedown',e=>{
if(clicMinicarteBrouillee(e.button))return;
const r=miniCv.getBoundingClientRect();
if(mode&&mode.type==='galerie'){
if(!enJeu||partieFinie||surprise.gel)return;
if(e.button===0)tirerGalerieVers((e.clientX-r.left)/ECH,(e.clientY-r.top)/ECH);
else if(e.button===2)mode=null;
return;
}
if(mode&&mode.type==='modele'&&e.button===2){mode=null;return;}
if(e.button===0){souris.miniBas=true;deplacerCameraMini(e);}
else if(e.button===2)clicDroitMinicarte((e.clientX-r.left)/ECH,(e.clientY-r.top)/ECH);
});
addEventListener('mouseup',()=>{souris.miniBas=false;});
const GROUPE_APPUI_LONG=2000;
const appuisGroupe={};
function chiffrePave(e){const m= /^Numpad([0-9])$/.exec(e.code||'');return m?m[1]:null;}
function touchePaveAdmise(e){
const champ=e.target&& /^(INPUT|SELECT|TEXTAREA)$/.test(e.target.tagName)&&e.target.type!=='range';
return enJeu&&!partieFinie&&!surprise.gel&&!e.ctrlKey&&!e.altKey&&!e.metaKey&&!champ;
}
function groupeAppui(n,t){if(!appuisGroupe[n])appuisGroupe[n]={t,fait:false};}
function groupeTic(t){
for(const n in appuisGroupe){const a=appuisGroupe[n];if(!a.fait&&t-a.t>=GROUPE_APPUI_LONG){a.fait=true;enregistrerGroupe(n);}}
}
function groupeRelache(n,t){
const a=appuisGroupe[n];if(!a)return;
delete appuisGroupe[n];
if(a.fait)return;
if(t-a.t>=GROUPE_APPUI_LONG)enregistrerGroupe(n);else rappelerGroupe(n);
}
function annulerAppuisGroupe(){for(const n in appuisGroupe)delete appuisGroupe[n];}
function enregistrerGroupe(n){
const l=selection.filter(s=>s.camp===campJoueur&&s.est==='unite'&&!s.mort);
if(!l.length){message('Groupe '+n+' inchangé : aucune de vos unités n’est sélectionnée.','alerte');return false;}
groupes[n]=l;
message('Groupe '+n+' enregistré ('+l.length+(l.length>1?' unités).':' unité).'),'succes');
return true;
}
function rappelerGroupe(n){
const g=groupes[n]=(groupes[n]||[]).filter(u=>!u.mort),v=g.filter(u=>!u.dans);
if(v.length)selectionner(v);
return v.length;
}
addEventListener('blur',annulerAppuisGroupe);
addEventListener('keydown',e=>{
const pave=chiffrePave(e);
if(pave!==null&&touchePaveAdmise(e)){e.preventDefault();if(!e.repeat)groupeAppui(pave,performance.now());return;}
touches[e.key]=true;
const k=e.key.toLowerCase();
if(k==='m'&&!e.ctrlKey&&!e.altKey&&!e.metaKey&&!(e.target&& /^(INPUT|SELECT|TEXTAREA)$/.test(e.target.tagName)&&e.target.type!=='range')){
basculerMusique();return;
}
if(e.key==='F8'){e.preventDefault();reglerAffichagePerf(!afficherPerf,true);return;}
if(!enJeu||partieFinie)return;
if(surprise.gel){
if(surprise.etat==='cinematique'&&(k==='escape'||k===' ')){e.preventDefault();passerCinematique();}
return;
}
const sensZoom=sensZoomTouche(e),champ=e.target&& /^(INPUT|SELECT|TEXTAREA)$/.test(e.target.tagName)?e.target:null;
if(sensZoom&&(!champ||(champ.type==='range'&&!e.key.startsWith('Page')))){
touchesZoom[e.code||e.key]=sensZoom;
e.preventDefault();
return;
}
const fn= /^F([1-4])$/.exec(e.key);
if(fn&&!e.ctrlKey&&!e.altKey&&!e.metaKey){e.preventDefault();choisirOngletFab(ONGLETS_FAB[+fn[1]-1].cle);return;}
if((k==='i'||k==='l')&&!champ&&!e.ctrlKey&&!e.altKey&&!e.metaKey&&toucheDefense(k)){e.preventDefault();return;}
if(k==='escape'){mode=null;}
else if(k==='p'){ordonner({type:'pause'});}
else if(k==='s'){arreter();}
else if(k==='a'){if(selection.some(u=>u.camp===campJoueur&&u.est==='unite'&&(u.def.arme||u.def.repare)&&!u.def.ouvrier))mode={type:'attaque'};}
else if(k==='h'){const q=ents.find(b=>b.camp===campJoueur&&b.type==='qg');if(q)centrerSur(q.x,q.y);}
else if(k===' '){e.preventDefault();const al=alerteDe(campLocal());if(temps-al.t<60&&alerteMontrable(al))centrerSur(al.x,al.y);}
else if(k==='o'&&MISSION){basculerObjectifs();}
if(e.key.startsWith('Arrow'))e.preventDefault();
});
addEventListener('keyup',e=>{
touches[e.key]=false;delete touchesZoom[e.code||e.key];
const pave=chiffrePave(e);
if(pave!==null&&appuisGroupe[pave]){if(enJeu&&!partieFinie&&!surprise.gel)groupeRelache(pave,performance.now());else delete appuisGroupe[pave];}
});
function centrerSur(x,y){R3D.vue.x=x;R3D.vue.y=y;bornerCamera();}
function bornerCamera(){
const v=R3D.vue;
v.x=Math.max(0,Math.min(LARG,v.x));
v.y=Math.max(0,Math.min(HAUT+200,v.y));
}
const BORD_DEFILEMENT=15,BORD_INTERFACE=6,SORTIE_DEFILEMENT=4;
const CLE_ANIMATION_MENU='frontDeSel.animationMenu';
let animationMenu=false,menuFixeN=0,menuFixeT=0;
try{animationMenu=localStorage.getItem(CLE_ANIMATION_MENU)==='oui';}catch(err){}
function reglerAnimationMenu(oui){
animationMenu=!!oui;menuFixeN=0;
el('menu').classList.toggle('decor',animationMenu);
try{localStorage.setItem(CLE_ANIMATION_MENU,animationMenu?'oui':'non');}catch(err){}
}
const CLE_DEFILEMENT='frontDeSel.defilementBord';
let defilementBord=true;
try{defilementBord=localStorage.getItem(CLE_DEFILEMENT)!=='non';}catch(err){}
function reglerDefilementBord(oui){
defilementBord=!!oui;
try{localStorage.setItem(CLE_DEFILEMENT,oui?'oui':'non');}catch(err){}
}
function dialogueOuvert(){
return['aide','alliance','fin','menu'].some(id=>{const d=el(id);return d&&!d.classList.contains('cache');});
}
function sensBord(x,y,larg,haut,surInterface){
const m=surInterface?BORD_INTERFACE:BORD_DEFILEMENT;
return{dx:x<m?-1:x>=larg-m?1:0,dy:y<m?-1:y>=haut-m?1:0};
}
function deplacerCamera(dt){
const v=R3D.vue.distance*1.1*dt;let dx=0,dy=0;
if(touches.ArrowLeft)dx-=v;if(touches.ArrowRight)dx+=v;
if(touches.ArrowUp)dy-=v;if(touches.ArrowDown)dy+=v;
if(defilementBord&&souris.dedans&&document.hasFocus()&&!enPause&&!partieFinie&&!surprise.gel&&!dialogueOuvert()){
const s=sensBord(souris.x,souris.y,innerWidth,innerHeight,souris.surInterface);
const k=s.dx&&s.dy?Math.SQRT1_2:1;
dx+=s.dx*v*k;dy+=s.dy*v*k;
}else if(defilementBord&&souris.sortie&&document.hasFocus()&&!enPause&&!partieFinie&&!surprise.gel&&!dialogueOuvert()){
const s=souris.sortie;
if(performance.now()-s.t>SORTIE_DEFILEMENT*1000)souris.sortie=null;
else{const k=s.dx&&s.dy?Math.SQRT1_2:1;dx+=s.dx*v*k;dy+=s.dy*v*k;}
}
R3D.vue.x+=dx;R3D.vue.y+=dy;bornerCamera();
zoomClavier(dt);
}
function basculerPause(){enPause=!enPause;el('bPause').textContent=enPause?'Reprendre (P)':'Pause (P)';}
let MISSION=null;
const MS={
objectifs:[],declencheurs:[],sequences:[],zones:[],
radio:{file:[],courant:null,finT:0},
recolte:0,etiquettes:{},vivants:{},avertis:new Set(),autorises:null,
debloques:new Set(),
evalT:0,fin:null,victoireDepuis:null,objectifsReplies:false,idsPrevus:new Set(),
};
const TYPES_MAINTIEN=['proteger'];
const TYPES_OBJECTIFS=['detruireTout','detruire','proteger','survivre','atteindre','escorter','construire','tenir','recolter'];
function avertir(element,texte){
const cle=element+'|'+texte;
if(MS.avertis.has(cle))return;
MS.avertis.add(cle);
console.warn('[Mission '+(MISSION?MISSION.id:'?')+'] '+element+' : '+texte);
}
function etiqueter(e,nom){
if(nom==null||nom==='')return;
e.nom=String(nom);
const s=MS.etiquettes[e.nom]||(MS.etiquettes[e.nom]={total:0,pvMaxTotal:0});
s.total++;
s.pvMaxTotal+=e.pvMax||0;
}
function indexerEtiquettes(){
const v={};
for(const e of ents)if(!e.mort&&e.nom)(v[e.nom]||(v[e.nom]=[])).push(e);
MS.vivants=v;
}
const vivantsDe=nom=>MS.vivants[nom]||[];
function zoneValide(z,ctx){
if(z&&isFinite(z.x)&&isFinite(z.y)&&z.r>0)return true;
avertir(ctx,'zone invalide (attendu {x, y, r}) : '+JSON.stringify(z));
return false;
}
const dansZone=(e,z)=>Math.hypot(e.x-z.x,e.y-z.y)<=z.r+(e.est==='batiment'?e.rayon*0.5:0);
function compterDansZone(z,camp,nom){
let n=0;
if(nom){for(const e of vivantsDe(nom))if(dansZone(e,z))n++;return n;}
for(const e of ents)if(!e.mort&&e.est==='unite'&&e.camp===camp&&dansZone(e,z))n++;
return n;
}
function batimentsFinis(camp,type){return ents.filter(e=>!e.mort&&e.est==='batiment'&&e.camp===camp&&e.type===type&&!e.enCours).length;}
function campAEntite(camp,est){return ents.some(e=>!e.mort&&e.camp===camp&&e.est===est);}
const listeOuVide=v=>Array.isArray(v)?v:[];
const pointDe=p=>Array.isArray(p)?{x:p[0],y:p[1]}:(p&&isFinite(p.x)&&isFinite(p.y)?{x:p.x,y:p.y}:null);
const CAMPS_VALIDES=['J','I','N'];
function evaluerCondition(q,ctx){
try{
if(!q||typeof q!=='object'){avertir(ctx,'condition absente ou invalide');return false;}
if('tous' in q)return listeOuVide(q.tous).every(c=>evaluerCondition(c,ctx));
if('un' in q)return listeOuVide(q.un).some(c=>evaluerCondition(c,ctx));
if('temps' in q)return temps>=nombre(q.temps,0);
if('zone' in q){
if(!zoneValide(q.zone,ctx))return false;
return compterDansZone(q.zone,q.camp||'J',q.nom)>=nombre(q.nombre,1);
}
if('detruit' in q){
const s=MS.etiquettes[q.detruit];
return!!s&&s.total>0&&vivantsDe(q.detruit).length===0;
}
if('pvSous' in q){
const p=q.pvSous||{},s=MS.etiquettes[p.nom];
if(!s)return false;
const v=vivantsDe(p.nom),ratio=nombre(p.ratio,0.5);
if(p.ensemble===true){
if(!(s.pvMaxTotal>0))return false;
return v.reduce((t,e)=>t+Math.max(0,e.pv),0) / s.pvMaxTotal<ratio;
}
if(p.ensemble!==undefined&&p.ensemble!==false)avertir(ctx,'pvSous : « ensemble » attend true ou false');
return v.length<s.total||v.some(e=>e.pv / e.pvMax<ratio);
}
if('objectif' in q){
const o=MS.objectifs.find(x=>x.id===q.objectif);
if(!o){if(!MS.idsPrevus.has(q.objectif))avertir(ctx,'objectif inconnu « '+q.objectif+' »');return false;}
return o.etat===(q.etat||'reussi');
}
if('campSansBatiment' in q)return!campAEntite(q.campSansBatiment,'batiment');
if('campSansUnite' in q)return!campAEntite(q.campSansUnite,'unite');
if('construit' in q){
const c=q.construit||{};
return batimentsFinis(c.camp||'J',c.type)>=nombre(c.nombre,1);
}
if('declencheur' in q){
const d=MS.declencheurs.find(x=>x.id===q.declencheur);
if(!d){avertir(ctx,'déclencheur inconnu « '+q.declencheur+' »');return false;}
return d.executeT!=null&&temps>=d.executeT+nombre(q.delai,0);
}
avertir(ctx,'condition inconnue : '+JSON.stringify(q));
return false;
}catch(err){
avertir(ctx,'erreur dans la condition '+JSON.stringify(q)+' — '+err.message);
return false;
}
}
function creerObjectif(def,visible){
return{id:def.id,def,etat:'actif',visible,debut:visible?temps:null,cumul:0,arrives:new Set(),nouveauT:visible?temps:-99};
}
function principal(o){return o.def.principal!==false;}
function changerEtat(o,etat){
if(o.etat!=='actif')return;
if(MS.fin)return;
o.etat=etat;o.finT=temps;
if(!o.visible){o.visible=true;o.debut=temps;}
message((etat==='reussi'?'Objectif accompli : ':'Objectif échoué : ')+(o.def.texte||o.id),etat==='reussi'?'succes':'alerte');
majObjectifsDOM(true);
}
function ajouterObjectif(def,ctx){
if(!def||typeof def!=='object'||!def.id){avertir(ctx,'objectif sans identifiant');return;}
const existant=MS.objectifs.find(o=>o.id===def.id);
if(existant){
if(existant.visible){avertir(ctx,'objectif « '+def.id+' » déjà affiché');return;}
Object.assign(existant.def,def);
existant.visible=true;existant.debut=temps;existant.nouveauT=temps;
}else{
if(!TYPES_OBJECTIFS.includes(def.type))avertir(ctx,'type d’objectif inconnu « '+def.type+' »');
MS.objectifs.push(creerObjectif(def,true));
}
const d=existant?existant.def:def;
message('Nouvel objectif : '+(d.texte||d.id),'succes');
majObjectifsDOM(true);
}
const typeConstruit=D=>D.batiment||D.typeBatiment||(D.type!=='construire'?D.type:null);
function evaluerObjectif(o,dt){
const D=o.def,ctx='objectif « '+o.id+' »';
switch(D.type){
case 'detruireTout':
if(!campAEntite(D.camp||'I','batiment'))changerEtat(o,'reussi');
break;
case 'detruire':{
const s=MS.etiquettes[D.nom];
if(!s){avertir(ctx,'aucune entité étiquetée « '+D.nom+' » pour l’instant');break;}
if(!vivantsDe(D.nom).length)changerEtat(o,'reussi');
break;
}
case 'proteger':{
const s=MS.etiquettes[D.nom];
if(!s){avertir(ctx,'aucune entité étiquetée « '+D.nom+' » pour l’instant');break;}
if(vivantsDe(D.nom).length<nombre(D.minimum,s.total))changerEtat(o,'echoue');
break;
}
case 'survivre':
if(temps-o.debut>=nombre(D.duree,60))changerEtat(o,'reussi');
break;
case 'atteindre':
if(!zoneValide(D.zone,ctx))break;
if(compterDansZone(D.zone,D.camp||'J',D.nom)>=nombre(D.nombre,1))changerEtat(o,'reussi');
break;
case 'escorter':{
if(!zoneValide(D.zone,ctx))break;
const s=MS.etiquettes[D.nom];
if(!s){avertir(ctx,'aucune entité étiquetée « '+D.nom+' » pour l’instant');break;}
const v=vivantsDe(D.nom);
for(const e of v)if(dansZone(e,D.zone))o.arrives.add(e.id);
const min=Math.min(nombre(D.minimum,s.total),s.total);
if(o.arrives.size>=min)changerEtat(o,'reussi');
else{
const possibles=new Set(o.arrives);for(const e of v)possibles.add(e.id);
if(possibles.size<min)changerEtat(o,'echoue');
}
break;
}
case 'construire':
if(!BATIMENTS[typeConstruit(D)]){avertir(ctx,'bâtiment à construire inconnu (champ « batiment ») : '+typeConstruit(D));break;}
if(batimentsFinis('J',typeConstruit(D))>=nombre(D.nombre,1))changerEtat(o,'reussi');
break;
case 'tenir':{
if(!zoneValide(D.zone,ctx))break;
const amis=compterDansZone(D.zone,campJoueur);
const ennemis=ents.some(e=>!e.mort&&e.est==='unite'&&e.camp!==campJoueur&&hostile(e.camp,campJoueur)&&e.def.arme&&dansZone(e,D.zone));
o.conteste=amis>0&&ennemis;
if(amis>0&&!ennemis)o.cumul+=dt;
if(o.cumul>=nombre(D.duree,60))changerEtat(o,'reussi');
break;
}
case 'recolter':
if(MS.recolte>=nombre(D.montant,1000))changerEtat(o,'reussi');
break;
default:
avertir(ctx,'type d’objectif inconnu « '+D.type+' »');
}
}
function placerUnites(camp,type,nb,x,y,ordre,nom,ctx){
if(!UNITES[type]){avertir(ctx,'type d’unité inconnu « '+type+' »');return[];}
const res=[],n=Math.max(1,Math.round(nombre(nb,1))),w=Math.ceil(Math.sqrt(n)),esp=28;
for(let i=0;i<n;i++){
const ox=(i%w-(w-1)/2)*esp,oy=(Math.floor(i/w)-(Math.ceil(n/w)-1)/2)*esp;
const p=UNITES[type].aerien?{x:x+ox,y:y+oy}:pointLibre(x+ox,y+oy);
const u=creerUnite(type,camp,Math.max(4,Math.min(LARG-4,p.x)),Math.max(4,Math.min(HAUT-4,p.y)));
etiqueter(u,nom);
if(ordre&&(ordre.type==='aller'||ordre.type==='attaqueDeplacement')&&isFinite(ordre.x)&&isFinite(ordre.y)){
u.ordre={type:ordre.type,x:ordre.x+ox,y:ordre.y+oy};
if(camp==='I'&&ordre.type==='attaqueDeplacement')u.enVague=true;
}else if(ordre)avertir(ctx,'ordre invalide : '+JSON.stringify(ordre));
res.push(u);
}
return res;
}
function placerBatiment(camp,entree,ctx){
const B=BATIMENTS[entree.type];
if(!B){avertir(ctx,'type de bâtiment inconnu « '+entree.type+' »');return null;}
const c=Math.round(nombre(entree.c,-1)),r=Math.round(nombre(entree.r,-1));
if(c<0||r<0||c+B.taille>COLS||r+B.taille>LIGNES){avertir(ctx,'bâtiment hors carte : '+JSON.stringify(entree));return null;}
for(let rr=r;rr<r+B.taille;rr++)for(let cc=c;cc<c+B.taille;cc++)
if(grille[rr*COLS+cc]===3){avertir(ctx,'bâtiment posé sur un autre : '+JSON.stringify(entree));return null;}
const b=creerBatiment(entree.type,camp,c,r,entree.fini!==false);
etiqueter(b,entree.nom);
return b;
}
function campValide(camp,ctx){
if(CAMPS_VALIDES.includes(camp)&&camps[camp])return true;
avertir(ctx,'camp invalide « '+camp+' » (attendu J, I ou N)');
return false;
}
function executerAction(a,seq){
const ctx='déclencheur « '+seq.source+' »';
if(!a||typeof a!=='object'){avertir(ctx,'action invalide');return;}
const cles=Object.keys(a);
if(cles.length!==1)avertir(ctx,'une action doit avoir une seule clé : '+JSON.stringify(a));
const cle=cles[0],v=a[cle];
try{
switch(cle){
case 'radio':
if(!v||!v.texte){avertir(ctx,'radio sans texte');break;}
MS.radio.file.push({qui:v.qui||'',texte:String(v.texte),t:temps,seq});
if(MS.fin)MS.fin.derniereRepliqueT=temps;
break;
case 'attendre':
seq.attente=Math.max(0,nombre(v,0));
break;
case 'renforts':{
if(!v||!campValide(v.camp,ctx))break;
const depuis=pointDe(v.depuis);
if(!depuis){avertir(ctx,'renforts sans point de départ (depuis)');break;}
const vers=pointDe(v.vers);
const ordre=vers?{type:v.ordre==='attaqueDeplacement'?'attaqueDeplacement':'aller',x:vers.x,y:vers.y}:null;
let total=0,k=0;
for(const g of listeOuVide(v.unites)){
const dx=(k%3-1)*60,dy=Math.floor(k/3)*60;k++;
total+=placerUnites(v.camp,g.type,g.nb,depuis.x+dx,depuis.y+dy,ordre&&{type:ordre.type,x:ordre.x+dx,y:ordre.y+dy},v.nom,ctx).length;
}
if(total)notifier(v.camp,'Renforts : '+total+' unité'+(total>1?'s':'')+' en approche.','succes');
break;
}
case 'batiment':
if(!v||!campValide(v.camp,ctx))break;
{
const sansQG=v.type==='qg'&&(v.camp===campJoueur||v.camp==='I')&&!ents.some(b=>!b.mort&&b.camp===v.camp&&b.type==='qg');
const b=placerBatiment(v.camp,v,ctx);
if(b&&sansQG&&!b.enCours)doterCollecteurs(v.camp,b);
}
break;
case 'objectif':
if(!v){avertir(ctx,'action objectif vide');break;}
if(v.ajouter)ajouterObjectif(v.ajouter,ctx);
else if(v.reussir||v.echouer){
const id=v.reussir||v.echouer,o=MS.objectifs.find(x=>x.id===id);
if(!o){avertir(ctx,'objectif inconnu « '+id+' »');break;}
changerEtat(o,v.reussir?'reussi':'echoue');
}else avertir(ctx,'action objectif sans ajouter / reussir / echouer');
break;
case 'reserves':
if(!v||!campValide(v.camp,ctx))break;
camps[v.camp].reserves=Math.max(0,camps[v.camp].reserves+nombre(v.montant,0));
if(nombre(v.montant,0)>0)notifier(v.camp,'Réserves reçues : +'+nombre(v.montant,0)+'.','succes');
break;
case 'points':
if(!v||!campValide(v.camp,ctx))break;
camps[v.camp].points=Math.max(0,camps[v.camp].points+nombre(v.montant,0));
break;
case 'deverrouiller':{
if(!v)break;
const noms=[];
const ouvrir=(genre,t,nom)=>{
const liste=MS.autorises&&MS.autorises[genre];
if(liste){if(!liste.has(t)){liste.add(t);noms.push(nom);}}
else if(RESERVES_ESCARMOUCHE[genre].has(t)&&!MS.debloques.has(genre+':'+t)){MS.debloques.add(genre+':'+t);noms.push(nom);}
};
for(const t of listeOuVide(v.batiments)){
if(!BATIMENTS[t]){avertir(ctx,'bâtiment inconnu « '+t+' »');continue;}
ouvrir('batiments',t,BATIMENTS[t].nom);
}
for(const t of listeOuVide(v.unites)){
if(!UNITES[t]){avertir(ctx,'unité inconnue « '+t+' »');continue;}
ouvrir('unites',t,UNITES[t].nom);
}
if(noms.length)message('Nouveau : '+noms.join(', ')+(noms.length>1?' disponibles.':' disponible.'),'succes');
signaturePanneau='';
break;
}
case 'ia':
if(!v)break;
configurerIA(v,true);
break;
case 'attaque':{
if(!v||!campValide(v.camp,ctx))break;
const vers=pointDe(v.vers);
if(!vers){avertir(ctx,'attaque sans destination (vers)');break;}
const liste=v.nom?vivantsActuels(v.nom).filter(u=>u.camp===v.camp)
:(v.tous?ents.filter(e=>!e.mort&&e.camp===v.camp&&e.est==='unite'):[]);
if(!v.nom&&!v.tous)avertir(ctx,'attaque sans nom ni tous: true');
const armee=liste.filter(u=>u.est==='unite'&&u.def.arme&&!u.def.ouvrier);
armee.forEach(u=>{
u.ordre={type:'attaqueDeplacement',x:vers.x+(Math.random()-.5)*90,y:vers.y+(Math.random()-.5)*90};
u.cible=null;u.chemin=null;
if(v.camp==='I')u.enVague=true;
});
break;
}
case 'deplacer':{
if(!v||!v.nom){avertir(ctx,'deplacer sans nom');break;}
const pts=listeOuVide(v.chemin).map(pointDe).filter(Boolean);
if(!pts.length){avertir(ctx,'deplacer sans chemin');break;}
const liste=vivantsActuels(v.nom).filter(u=>u.est==='unite');
if(!liste.length)avertir(ctx,'aucune unité étiquetée « '+v.nom+' » à déplacer');
liste.forEach((u,i)=>{
const ox=liste.length>1?((i%3)-1)*22:0,oy=liste.length>1?(Math.floor(i/3)%3-1)*22:0;
u.ordre={type:'chemin',points:pts.map(p=>({x:p.x+ox,y:p.y+oy})),i:0};
u.cible=null;u.chemin=null;
});
break;
}
case 'camera':{
const p=pointDe(v);
if(p)centrerSur(p.x,p.y);else avertir(ctx,'camera sans x, y');
break;
}
case 'pouvoir':
if(!v||!campValide(v.camp,ctx))break;
if(!activerPouvoir(v.camp,v.cle,nombre(v.x,LARG/2),nombre(v.y,HAUT/2),true)){
const P=(POUVOIRS[camps[v.camp].faction]||[]).find(p=>p.cle===v.cle);
avertir(ctx,P?'pouvoir « '+v.cle+' » sans effet : '+empechementPouvoir(v.camp,P,nombre(v.x,LARG/2),nombre(v.y,HAUT/2))
:'pouvoir « '+v.cle+' » inconnu pour ce camp');
}
break;
case 'zone':{
if(!v||!v.id){avertir(ctx,'zone sans identifiant');break;}
if(!zoneValide(v,ctx))break;
MS.zones=MS.zones.filter(z=>z.id!==v.id);
MS.zones.push({id:v.id,x:v.x,y:v.y,r:v.r,texte:v.texte||'',couleur:v.couleur||null});
break;
}
case 'zoneRetirer':
MS.zones=MS.zones.filter(z=>z.id!==v);
break;
case 'musique':
jouerMusique(v);
break;
case 'victoire':
if(v)finMission(true,null,seq);
break;
case 'defaite':
finMission(false,typeof v==='string'?v:null,seq);
break;
default:
avertir(ctx,'action inconnue « '+cle+' »');
}
}catch(err){
avertir(ctx,'erreur dans l’action « '+cle+' » — '+err.message);
}
}
function vivantsActuels(nom){return ents.filter(e=>!e.mort&&e.nom===nom);}
function configurerIA(c,depuisAction){
if('construit' in c)ia.construit=!!c.construit;
if('revenu' in c)ia.revenu=nombre(c.revenu,1)*reglagesMission().revenu;
if('cible' in c)ia.cible=pointDe(c.cible);
if('vagues' in c){
ia.vagues=c.vagues&&typeof c.vagues==='object'?c.vagues:null;
ia.nVagues=0;ia.attenteVague=0;
ia.prochaineVague=ia.vagues?(depuisAction?temps:0)+nombre(ia.vagues.premiere,nombre(ia.vagues.intervalle,150)):Infinity;
}
}
function sequenceDecisive(s){
for(let i=s.i;i<s.actions.length;i++){
const a=s.actions[i];
if(a&&(a.objectif&&a.objectif.ajouter||'victoire' in a||'defaite' in a))return true;
}
return false;
}
function majMission(dt){
for(const s of MS.sequences){
s.attente-=dt;
let garde=0;
while(s.attente<=0&&s.i<s.actions.length&&garde++<200)executerAction(s.actions[s.i++],s);
}
MS.sequences=MS.sequences.filter(s=>s.i<s.actions.length||s.attente>0);
MS.evalT-=dt;
if(MS.evalT>0||MS.fin)return;
const pas=0.25-MS.evalT;MS.evalT=0.25;
indexerEtiquettes();
for(const o of MS.objectifs){
if(!o.visible||o.etat!=='actif')continue;
try{evaluerObjectif(o,pas);}catch(err){avertir('objectif « '+o.id+' »','erreur — '+err.message);}
}
for(const d of MS.declencheurs){
if(d.fait&&!d.def.repetable)continue;
const vrai=d.def.quand===undefined?(avertir('déclencheur « '+d.id+' »','pas de condition « quand » : exécuté au départ'),true)
:evaluerCondition(d.def.quand,'déclencheur « '+d.id+' »');
if(vrai&&(!d.def.repetable||(!d.etaitVrai&&temps-d.dernierT>=1))){
d.fait=true;d.executeT=temps;d.dernierT=temps;
MS.sequences.push({actions:listeOuVide(d.def.faire),i:0,attente:0,source:d.id,t:temps});
if(!Array.isArray(d.def.faire))avertir('déclencheur « '+d.id+' »','« faire » doit être une liste d’actions');
}
d.etaitVrai=vrai;
}
for(const s of MS.sequences){let garde=0;while(s.attente<=0&&s.i<s.actions.length&&garde++<200)executerAction(s.actions[s.i++],s);}
MS.sequences=MS.sequences.filter(s=>s.i<s.actions.length||s.attente>0);
verifierMission();
}
function texteEchecObjectif(o){
const D=o.def||{},lib=String(D.texte||o.id||'').replace(/[.\s]+$/,'');
const motif=D.type==='proteger'?'Nous n’avons pas su protéger ce qu’il fallait'
:D.type==='escorter'?'L’escorte a échoué : trop de pertes en route':'Un objectif essentiel a échoué';
return lib?motif+' (objectif : « '+lib+' »).':motif+'.';
}
function verifierMission(){
if(MS.fin)return;
const principaux=MS.objectifs.filter(o=>o.visible&&principal(o));
const rate=principaux.find(o=>o.etat==='echoue');
if(rate){finMission(false,texteEchecObjectif(rate));return;}
if(temps>3&&!campAEntite('J','unite')&&!campAEntite('J','batiment')){
finMission(false,'Toutes nos forces ont été détruites.');return;
}
const aRemplir=principaux.filter(o=>!TYPES_MAINTIEN.includes(o.def.type));
const ok=aRemplir.length>0&&aRemplir.every(o=>o.etat==='reussi')&&!MS.sequences.some(sequenceDecisive);
if(!ok){MS.victoireDepuis=null;return;}
if(MS.victoireDepuis==null)MS.victoireDepuis=temps;
if(temps-MS.victoireDepuis>=1)finMission(true);
}
const FIN_DELAI_MIN=2.5,FIN_DELAI_MAX=12,FIN_DELAI_ABSOLU=25,FIN_COUPURE=2;
function sequenceMeneA(s,victoire){
for(let i=s.i;i<s.actions.length;i++){
const a=s.actions[i];
if(!a||typeof a!=='object')continue;
if(victoire?('victoire' in a&&a.victoire):'defaite' in a)return true;
}
return false;
}
function finMission(victoire,texte,seq){
if(MS.fin||!MISSION)return;
const seuil=!seq&&victoire&&MS.victoireDepuis!=null?MS.victoireDepuis:temps;
const deFin=s=>!!s&&(seq?s===seq:(s.t!=null&&s.t>=seuil));
for(const s of MS.sequences){
if(deFin(s)||sequenceMeneA(s,victoire))continue;
s.i=s.actions.length;s.attente=0;s.arretee=true;
}
const finale=e=>!!e&&deFin(e.seq);
const R=MS.radio;
R.file=R.file.filter(finale);
let coupureT=null;
if(R.courant&&!finale(R.courant)){R.finT=Math.min(R.finT,temps+FIN_COUPURE);coupureT=R.finT;}
let derniere=null;
for(const e of R.file)derniere=derniere==null?e.t:Math.max(derniere,e.t);
if(R.courant&&finale(R.courant))derniere=derniere==null?R.courant.t:Math.max(derniere,R.courant.t);
MS.fin={victoire,texte:texte||null,tJeu:temps,immediat:false,derniereRepliqueT:derniere,coupureT};
message(victoire?'Mission accomplie.':'Mission échouée.',victoire?'succes':'alerte');
if(victoire)enregistrerVictoire(MISSION.id,temps);
}
function debriefingPret(){
const f=MS.fin;
if(!f)return false;
if(f.immediat)return true;
const ecoule=temps-f.tJeu;
if(ecoule>=FIN_DELAI_ABSOLU)return true;
const repere=Math.max(f.tJeu,f.derniereRepliqueT!=null?f.derniereRepliqueT:f.tJeu,f.coupureT!=null?f.coupureT:f.tJeu);
if(temps-repere>=FIN_DELAI_MAX)return true;
if(ecoule<FIN_DELAI_MIN)return false;
const R=MS.radio;
return!R.file.length&&(!R.courant||temps>=R.finT);
}
function verifierDebriefing(){
if(MISSION&&MS.fin&&!partieFinie&&debriefingPret())afficherDebriefing();
}
function demarrerMission(){
appliquerChargeCollecteurs(COLLECTEUR_HABITUEL.capacite);
const M=MISSION,R=M.reserves||{};
const facJ=FACTIONS[M.joueur]?M.joueur:'halden';
const facI=FACTIONS[M.adversaire]?M.adversaire:(facJ==='halden'?'karsk':'halden');
if(facJ!==M.joueur)avertir('mission','faction du joueur inconnue « '+M.joueur+' »');
if(facI!==M.adversaire)avertir('mission','faction adverse inconnue « '+M.adversaire+' »');
camps={};
reinitialiserIA();
reinitialiserBrouillard();
secoursCamps=new Set();secoursT=0;
campJoueur='J';
camps.J={id:'J',faction:facJ,reserves:nombre(R.J,1000),points:0,recharges:{},ia:false};
camps.I={id:'I',faction:facI,reserves:nombre(R.I,1000),points:0,recharges:{},ia:true};
camps.N={id:'N',faction:'neutre',reserves:0,points:0,recharges:{}};
RELATIONS=Object.assign({},M.relations||{});
popMax=Math.max(5,Math.round(nombre(M.popMax,60)));
const P=M.pouvoirs;
pouvoirsActifs=P&&typeof P==='object'?{J:P.J!==false,I:P.I!==false}:{J:P!==false,I:P!==false};
MS.autorises=null;MS.debloques=new Set();
if(M.autorises){
MS.autorises={
batiments:Array.isArray(M.autorises.batiments)?new Set(M.autorises.batiments):null,
unites:Array.isArray(M.autorises.unites)?new Set(M.autorises.unites):null,
};
}
const diff=reglagesMission();
ia.active=true;ia.construit=false;ia.vagues=null;ia.cible=null;ia.prochaineVague=Infinity;
ia.revenu=diff.revenu;
configurerIA(Object.assign({construit:false,revenu:1},M.ia||{}),false);
const depart=M.depart||{};
for(const camp of CAMPS_VALIDES){
for(const e of listeOuVide(depart[camp])){
const ctx='départ '+camp;
if(!e||!e.type){avertir(ctx,'entrée sans type');continue;}
if(BATIMENTS[e.type]&&e.c!=null)placerBatiment(camp,e,ctx);
else if(UNITES[e.type])placerUnites(camp,e.type,e.nb,nombre(e.x,LARG/2),nombre(e.y,HAUT/2),e.ordre,e.nom,ctx);
else avertir(ctx,'type inconnu « '+e.type+' » (ou bâtiment sans c, r)');
}
}
for(const camp of['J','I']){
const qg=ents.find(b=>!b.mort&&b.camp===camp&&b.type==='qg');
if(qg)doterCollecteurs(camp,qg);
}
for(const k in statsCamps)statsCamps[k].produites=0;
MS.objectifs=[];
for(const d of listeOuVide(M.objectifs)){
if(!d||!d.id){avertir('objectifs','objectif sans identifiant ignoré');continue;}
if(!TYPES_OBJECTIFS.includes(d.type))avertir('objectif « '+d.id+' »','type inconnu « '+d.type+' »');
MS.objectifs.push(creerObjectif(Object.assign({},d),!d.cache));
}
MS.declencheurs=listeOuVide(M.declencheurs).map((d,i)=>({def:d||{},id:(d&&d.id)||('declencheur-'+(i+1)),
fait:false,executeT:null,etaitVrai:false,dernierT:-99}));
MS.evalT=0;
MS.idsPrevus=new Set(MS.objectifs.map(o=>o.id));
for(const d of MS.declencheurs)for(const a of listeOuVide(d.def.faire))
if(a&&a.objectif&&a.objectif.ajouter&&a.objectif.ajouter.id)MS.idsPrevus.add(a.objectif.ajouter.id);
}
const CLE_PROGRESSION='frontDeSel.progression';
function lireProgression(){
let brut;
try{brut=localStorage.getItem(CLE_PROGRESSION);}catch(err){return null;}
try{const p=brut?JSON.parse(brut):null;return p&&typeof p==='object'&&p.missions?p:{missions:{}};}
catch(err){return{missions:{}};}
}
function enregistrerVictoire(id,duree){
try{
const p=lireProgression();if(!p)return;
const m=p.missions[id]||{};
m.gagnee=true;
m.meilleurTemps=m.meilleurTemps?Math.min(m.meilleurTemps,Math.round(duree)):Math.round(duree);
m.difficulte=difficulte==='ultra'&&MISSION?'difficile':difficulte;
p.missions[id]=m;
localStorage.setItem(CLE_PROGRESSION,JSON.stringify(p));
}catch(err){}
}
function missionGagnee(id){const p=lireProgression();return!!(p&&p.missions[id]&&p.missions[id].gagnee);}
function missionOuverte(m){
if(!m||(m.numero||1)<=1)return true;
const p=lireProgression();
if(!p)return true;
const prec=missionsDeCampagneSure(m.campagne).find(x=>x.numero===m.numero-1);
return!prec||missionGagnee(prec.id);
}
function missionsDeCampagneSure(id){return typeof missionsDeCampagne==='function'?missionsDeCampagne(id):[];}
function missionSuivante(m){return missionsDeCampagneSure(m.campagne).find(x=>x.numero===m.numero+1)||null;}
function autreCampagne(id){
if(typeof CAMPAGNES==='undefined'||!CAMPAGNES)return null;
const fac=CAMPAGNES[id]?CAMPAGNES[id].faction:null;
const cles=Object.keys(CAMPAGNES).filter(k=>k!==id&&CAMPAGNES[k]);
const cle=cles.find(k=>CAMPAGNES[k].faction!==fac)||cles[0];
return cle?{id:cle,nom:CAMPAGNES[cle].nom||cle}:null;
}
function campagneFinie(id){
const ms=missionsDeCampagneSure(id);
return lireProgression()!==null&&ms.length>0&&ms.every(m=>missionGagnee(m.id));
}
function estDerniereMission(m){
const nb=typeof MISSIONS_PAR_CAMPAGNE!=='undefined'?MISSIONS_PAR_CAMPAGNE:4;
const ms=missionsDeCampagneSure(m.campagne);
const dernier=ms.reduce((a,x)=>Math.max(a,x.numero||0),0);
return!missionSuivante(m)&&(m.numero||0)>=Math.max(nb,dernier);
}
function urlAvec(params){
const q=new URLSearchParams(params);
q.set('diff',difficulte);
return location.pathname+'?'+q.toString();
}
const ECRANS=['ecranAccueil','ecranEscarmouche','ecranLigne','ecranCampagne','ecranBriefing','ecranSauvegardes','ecranReglages'];
const ONGLET_ECRAN={ecranAccueil:'accueil',ecranEscarmouche:'escarmouche',ecranLigne:'ligne',ecranSalon:'ligne',
ecranCampagne:'campagnes',ecranBriefing:'campagnes',ecranSauvegardes:'parties',ecranReglages:'reglages'};
function montrerEcran(id){
el('menu').classList.remove('cache');
for(const e of ECRANS)el(e).classList.toggle('cache',e!==id);
el('menu').dataset.ecran=id;
el('pages').scrollTop=0;
majOnglets();majNiveaux();
}
function majOnglets(){
const courant=ONGLET_ECRAN[el('menu').dataset.ecran],salon=!!(enLigne.salon||enLigne.occupe),verrou=salon||lancementEnCours;
for(const b of document.querySelectorAll('#onglets .onglet')){
b.disabled=verrou;
if(b.dataset.onglet===courant)b.setAttribute('aria-current','page');else b.removeAttribute('aria-current');
}
el('verrouMenu').hidden=!salon;
}
function ouvrirOnglet(nom){
if(enLigne.salon||enLigne.occupe||lancementEnCours)return;
if(el('menu').dataset.ecran==='ecranSalon')quitterEcranSalon();
if(MISSION){
location.href=nom==='accueil'?location.pathname+'?diff='+difficulte
:nom==='escarmouche'?urlAvec({carte:lireCarteMemorisee()||'portCalmes'})
:nom==='campagnes'?urlAvec({campagne:MISSION.campagne}):urlAvec({ecran:nom});
return;
}
if(nom==='escarmouche')ouvrirEscarmouche();
else if(nom==='ligne')afficherLigne();
else if(nom==='campagnes')afficherCampagne();
else if(nom==='parties'){if(typeof Sauvegarde!=='undefined')Sauvegarde.ouvrirEcran();}
else if(nom==='reglages')montrerEcran('ecranReglages');
else afficherAccueil();
}
function quitterEcranSalon(){
enLigne.erreur='';enLigne.info='';
if(enLigne.reprise){enLigne.reprise=null;enLigne.repriseCamps=null;enLigne.config=null;}
const p=new URLSearchParams(location.search);
if(p.has('salon')||p.has('auto')){try{history.replaceState(null,'',location.pathname+adresseSansSalon());}catch(err){}}
}
function ouvrirEscarmouche(){
const memo=lireCarteMemorisee();
if(memo&&memo!==CARTE.id){rechargerAvecCarte(memo);return;}
afficherEscarmouche();
}
const NOMS_NIVEAUX={facile:'Facile',normal:'Normal',difficile:'Difficile',ultra:'Ultra'};
function majNiveaux(){
for(const z of document.querySelectorAll('#menu .niveaux')){
if(!z.childElementCount)for(const k of Object.keys(NOMS_NIVEAUX)){
const b=document.createElement('button');b.type='button';b.className='petit';b.textContent=NOMS_NIVEAUX[k];b.dataset.niveau=k;
b.onclick=()=>{const s=el('difficulte');s.value=k;s.dispatchEvent(new Event('change'));};
z.appendChild(b);
}
for(const b of z.children)b.setAttribute('aria-pressed',String(b.dataset.niveau===difficulte));
}
for(const n of document.querySelectorAll('.noteUltra'))n.classList.toggle('cache',difficulte!=='ultra');
}
function afficherAccueil(){
montrerEcran('ecranAccueil');
majAccueil();
jouerMusique('menu');
}
function majAccueil(){
const memo=lireCarteMemorisee(),carte=memo?CARTES[memo]:CARTE,liste=listeDepuisConfig(lireConfigCamps(carte),false);
const pb=problemeConfiguration(liste,emplacementsCarte(carte).length),b=el('bPartieRapide');
el('resumeRapide').textContent=pb?pb+' Corrigez-le dans « Escarmouche ».':resumePartie(carte,liste);
b.disabled=!!pb;
b.onclick=()=>{
if(carte.id!==CARTE.id){rechargerAvecCarte(carte.id,'rapide');return;}
configEcran=lireConfigCamps();
preparerLancement(b,lancerEscarmoucheDepuisEcran);
};
el('bAccueilLigne').disabled=false;
el('bAccueilLigne').onclick=()=>ouvrirOnglet('ligne');
const r=el('bReprise'),txt=el('resumeReprise');
const aucune=()=>{txt.textContent='Aucune partie à reprendre avec cette version du jeu.';r.disabled=false;r.textContent='Voir les parties';r.onclick=()=>ouvrirOnglet('parties');};
if(typeof Sauvegarde==='undefined'){aucune();r.disabled=true;return;}
Sauvegarde.derniere().then(f=>{
if(!f)return aucune();
txt.textContent=f.texte;r.disabled=false;r.textContent='Reprendre la partie';r.onclick=()=>Sauvegarde.reprendre(f.cle);
},aucune);
}
function resumePartie(carte,liste){
const n=new Set(liste.map(k=>k.equipe)).size;
const O=[[surprise.demandee,'Mode Surprises'],[optionGaleries,'galeries de tir'],[optionBrouillard,'brouillard de guerre'],[optionCalcul,'bâtiments d’IA'],
[optionCalcul&&optionIAHostile,'IA hostile'],[reservesDepart!==RESERVES_DEPART_DEFAUT,'réserves de départ '+reservesDepart.toLocaleString('fr-FR')],
[chargeCollecteurs===100,'collecteurs à 100']].filter(o=>o[0]).map(o=>o[1]).join(', ');
return carte.nom+', '+liste.length+' camps'+(n<liste.length?' dans '+n+' équipes':liste.length>2?', chacun pour soi':'')
+', ordinateur '+NOMS_NIVEAUX[difficulte].toLowerCase()+'. '+(O?O.charAt(0).toUpperCase()+O.slice(1)+'.':'Aucune option.');
}
function afficherLigne(){
montrerEcran('ecranLigne');
const s=el('carteLigne');
if(!s.options.length)for(const c of cartesEscarmouche())if(!carteHorsLigne(c))s.add(new Option(c.nom,c.id));
s.value=CARTE.id;
s.onchange=()=>{memoriserCarte(s.value);rechargerAvecCarte(s.value,'ligne');};
el('bHeberger').disabled=carteHorsLigne(CARTE);
el('limitesLigne').textContent=PHRASE_LIMITES;
jouerMusique('menu');
}
function afficherEscarmouche(){
montrerEcran('ecranEscarmouche');
construireChoixCarte();
construireEmplacements();
prevoirVignettesHostile();
jouerMusique('menu');
}
const LARGEUR_MAX_EN_LIGNE=5750;
function carteHorsLigne(c){
if(!c)return false;
if(c.horsLigne)return true;
const t=c.taille;
return!!(t&&!(t.cols*TUILE<=LARGEUR_MAX_EN_LIGNE&&t.lignes*TUILE<=LARGEUR_MAX_EN_LIGNE));
}
function campsMaxEnLigne(c){const n=c?emplacementsCarte(c).length:0;return n>4?Math.min(CAMPS_JOUEURS.length,n):4;}
function equipesEnLigne(c){return campsMaxEnLigne(c)>4?EQUIPES_SOLO:EQUIPES;}
const HUMAINS_MAX_EN_LIGNE=4;
const CLE_CAMPS='frontDeSel.camps';
const CHOIX_EMPLACEMENT=[['halden','Halden'],['karsk','Karsk'],['aleatoire','Aléatoire'],['ferme','Fermé']];
const CONFIG_DEFAUT={joueur:{faction:'halden',equipe:'A'},autres:[{choix:'karsk',equipe:'B'},{choix:'ferme',equipe:'C'},{choix:'ferme',equipe:'D'}]};
let configEcran=null;
function nbOrdinateursEcran(carte=CARTE){
const n=carte?emplacementsCarte(carte).length:0;
return n>4?Math.min(CAMPS_JOUEURS.length,n)-1:3;
}
function equipesEcran(carte=CARTE){return nbOrdinateursEcran(carte)>3?EQUIPES_SOLO:EQUIPES;}
function cleConfigCamps(carte=CARTE){const n=nbOrdinateursEcran(carte);return n>3?CLE_CAMPS+(n+1):CLE_CAMPS;}
function configDefautCamps(carte=CARTE){
const n=nbOrdinateursEcran(carte);
if(n<=3)return CONFIG_DEFAUT;
let f='halden';
try{const c=JSON.parse(localStorage.getItem(CLE_CAMPS)||'null');if(c&&c.joueur&&c.joueur.faction==='karsk')f='karsk';}catch(err){}
return{joueur:{faction:f,equipe:'A'},autres:Array.from({length:n},(_,i)=>({choix:i===0?(f==='halden'?'karsk':'halden'):'aleatoire',equipe:EQUIPES_SOLO[i+1]}))};
}
function lireConfigCamps(carte=CARTE){
let c=null;
const n=nbOrdinateursEcran(carte),eq=equipesEcran(carte);
try{c=JSON.parse(localStorage.getItem(cleConfigCamps(carte))||'null');}catch(err){c=null;}
const ok=c&&c.joueur&&['halden','karsk'].includes(c.joueur.faction)&&eq.includes(c.joueur.equipe)&&Array.isArray(c.autres)&&c.autres.length===n&&
c.autres.every(a=>a&&CHOIX_EMPLACEMENT.some(x=>x[0]===a.choix)&&eq.includes(a.equipe));
return JSON.parse(JSON.stringify(ok?c:configDefautCamps(carte)));
}
function memoriserConfigCamps(){try{localStorage.setItem(cleConfigCamps(),JSON.stringify(configEcran));}catch(err){}}
function listeDepuisConfig(cfg,tirer){
const liste=[{id:'J',faction:cfg.joueur.faction,equipe:cfg.joueur.equipe,ia:false}];
const ids=CAMPS_JOUEURS.slice(1);
for(const a of cfg.autres){
if(a.choix==='ferme')continue;
const f=a.choix==='aleatoire'?(tirer?(Math.random()<0.5?'halden':'karsk'):'halden'):a.choix;
liste.push({id:ids[liste.length-1],faction:f,equipe:a.equipe,ia:true});
}
return liste;
}
const RACCOURCIS_CAMPS=[
['duel','Duel',['A','B',null,null]],
['chacun','Chacun pour soi',['A','B','C','D']],
['2c2','2 contre 2',['A','B','A','B']],
['1c3','1 contre 3',['A','B','B','B']],
['2c1','2 contre 1',['A','B','A',null]],
];
const RACCOURCIS_GRANDE_CARTE=[
['chacun8','Chacun pour soi à 8',['A','B','C','D','E','F','G','H']],
['4c4','4 contre 4',['A','B','A','B','A','B','A','B']],
];
const RACCOURCIS_SIX_CAMPS=[
['chacun6','Chacun pour soi à 6',['A','B','C','D','E','F']],
['3c3','3 contre 3',['A','B','A','B','A','B']],
];
function raccourcisEcran(){
const n=nbOrdinateursEcran()+1;
return n<=4?RACCOURCIS_CAMPS:RACCOURCIS_CAMPS.concat(n===6?RACCOURCIS_SIX_CAMPS:RACCOURCIS_GRANDE_CARTE);
}
function appliquerRaccourci(cle){
const R=raccourcisEcran().find(r=>r[0]===cle);if(!R)return;
const eq=R[2];
configEcran.joueur.equipe=eq[0];
configEcran.autres.forEach((a,i)=>{
const e=eq[i+1];
if(e==null){a.choix='ferme';return;}
if(a.choix==='ferme'||(cle==='duel'&&i===0))a.choix=i===0?(configEcran.joueur.faction==='halden'?'karsk':'halden'):'aleatoire';
a.equipe=e;
});
memoriserConfigCamps();construireEmplacements();
}
function construireEmplacements(){
const boite=el('emplacementsCamps');if(!boite)return;
if(!configEcran)configEcran=lireConfigCamps();
const racc=el('raccourcisCamps');
if(racc&&!racc.childElementCount)for(const[cle,nom]of raccourcisEcran()){
const b=document.createElement('button');b.type='button';b.className='petit';b.textContent=nom;
b.dataset.raccourci=cle;b.onclick=()=>appliquerRaccourci(cle);racc.appendChild(b);
}
if(racc)for(const b of racc.children)b.setAttribute('aria-pressed',String(raccourciEnPlace(raccourcisEcran().find(r=>r[0]===b.dataset.raccourci)[2])));
const optEq=v=>equipesEcran().map(e=>`<option value="${e}"${e === v ? ' selected' : ''}>Équipe ${e}</option>`).join('');
const ids=CAMPS_JOUEURS.slice(1);
let n=0;
const lignes=[`<div class="empl"><span class="pastille" style="background:${COULEURS_CAMPS.J}"></span><b class="qui">Vous</b>
    <select data-i="j" data-k="faction"><option value="halden"${configEcran.joueur.faction === 'halden' ? ' selected' : ''}>Halden</option>
    <option value="karsk"${configEcran.joueur.faction === 'karsk' ? ' selected' : ''}>Karsk</option></select>
    <select data-i="j" data-k="equipe">${optEq(configEcran.joueur.equipe)}</select></div>`];
configEcran.autres.forEach((a,i)=>{
const ouvert=a.choix!=='ferme',id=ouvert?ids[n++]:null;
lignes.push(`<div class="empl${ouvert ? '' : ' ferme'}"><span class="pastille" style="background:${id ? COULEURS_CAMPS[id] : 'transparent'}"></span>
      <b class="qui">Ordinateur ${i + 1}</b>
      <select data-i="${i}" data-k="choix">${CHOIX_EMPLACEMENT.map(([v, t]) => `<option value="${v}"${v === a.choix ? ' selected' : ''}>${t}</option>`).join('')}</select>
      <select data-i="${i}" data-k="equipe"${ouvert ? '' : ' disabled'}>${optEq(a.equipe)}</select></div>`);
});
boite.innerHTML=lignes.join('');
for(const s of boite.querySelectorAll('select'))s.onchange=()=>{
const cible=s.dataset.i==='j'?configEcran.joueur:configEcran.autres[+s.dataset.i];
if(s.dataset.i==='j'&&s.dataset.k==='faction'&&s.value!==cible.faction){
const o1=configEcran.autres[0],oppose=f=>f==='halden'?'karsk':'halden';
if(o1&&o1.choix===oppose(cible.faction))o1.choix=oppose(s.value);
}
cible[s.dataset.k]=s.value;
memoriserConfigCamps();construireEmplacements();
};
const pb=problemeConfiguration(listeDepuisConfig(configEcran,false),CARTE?emplacementsCarte(CARTE).length:2);
const zone=el('problemeCamps');if(zone)zone.textContent=pb||'';
const lancer=el('bLancerEscarmouche');if(lancer)lancer.disabled=!!pb;
majResumeEscarmouche();
}
function raccourciEnPlace(eq){
return configEcran.joueur.equipe===eq[0]&&configEcran.autres.every((a,i)=>eq[i+1]==null?a.choix==='ferme':a.choix!=='ferme'&&a.equipe===eq[i+1]);
}
function majResumeEscarmouche(){
if(!configEcran||!CARTE)return;
const liste=listeDepuisConfig(configEcran,false),empl=emplacementsCarte(CARTE);
const pb=problemeConfiguration(liste,empl.length),rep=pb?null:repartirEmplacements(liste,empl);
el('resumeEscarmouche').textContent=pb?'':resumePartie(CARTE,liste);
el('nomCarteChoisie').textContent=CARTE.nom||CARTE.id;el('descCarteChoisie').textContent=el('descCarteChoisie').title=CARTE.description||'';
try{dessinerApercuCarte(el('grandeCarte'),CARTE,empl.map((_,i)=>rep&&rep.includes(i)?liste[rep.indexOf(i)]:null));}
catch(err){console.warn('[Carte] grand aperçu impossible :',err);}
}
function lancerEscarmoucheDepuisEcran(){
if(!configEcran)configEcran=lireConfigCamps();
const liste=listeDepuisConfig(configEcran,true);
const pb=problemeConfiguration(liste,emplacementsCarte(CARTE).length);
if(pb){const z=el('problemeCamps');if(z)z.textContent=pb;return;}
demarrer(liste[0].faction,liste);
}
const CLE_CARTE='frontDeSel.carte';
function cartesEscarmouche(){
if(typeof CARTES==='undefined'||!CARTES)return[];
return Object.keys(CARTES).map(k=>CARTES[k]).filter(c=>c&&c.id&&emplacementsCarte(c).length>=2);
}
function lireCarteMemorisee(){
let id=null;
try{id=localStorage.getItem(CLE_CARTE);}catch(err){return null;}
return id&&typeof CARTES!=='undefined'&&CARTES[id]&&emplacementsCarte(CARTES[id]).length>=2?id:null;
}
function memoriserCarte(id){try{localStorage.setItem(CLE_CARTE,id);}catch(err){}}
function rechargerAvecCarte(id,ecran){
const p=new URLSearchParams(location.search);
for(const k of['mission','campagne','demo','surprises','galeries','brouillard','calcul','iahostile','reserves','collecte'])p.delete(k);
p.delete('ecran');if(ecran)p.set('ecran',ecran);
p.set('carte',id);p.set('diff',difficulte);
const c=el('modeSurprises');if(c&&c.checked&&!p.has('surprise'))p.set('surprises','1');
const g=el('modeGaleries');if(g&&g.checked)p.set('galeries','1');
const b=el('modeBrouillard');if(b&&b.checked)p.set('brouillard','1');
const q=el('modeCalcul');if(q&&q.checked)p.set('calcul','1');
const h=el('modeIAHostile');if(h&&h.checked)p.set('iahostile','1');
if(reservesDepart!==RESERVES_DEPART_DEFAUT)p.set('reserves',String(reservesDepart));
if(chargeCollecteurs===100)p.set('collecte','100');
location.href=location.pathname+'?'+p.toString();
}
function construireChoixCarte(){
const boite=el('choixCarte');if(!boite)return;
boite.innerHTML='';
for(const c of cartesEscarmouche()){
const b=document.createElement('button');
b.className='carteEsc'+(CARTE&&CARTE.id===c.id?' choisie':'');
b.type='button';
const cv=document.createElement('canvas');cv.width=240;cv.height=168;
try{dessinerApercuCarte(cv,c);}catch(err){console.warn('[Carte '+c.id+'] aperçu impossible :',err);}
const nom=document.createElement('div');nom.className='nomCarte';nom.textContent=c.nom||c.id;
const desc=document.createElement('div');desc.className='descCarte';desc.textContent=c.description||'';
const etat=document.createElement('div');etat.className='etatCarte';etat.textContent=CARTE&&CARTE.id===c.id?'CARTE CHOISIE':'';
b.append(cv,nom,desc,etat);
b.title=c.nom+(c.description?' : '+c.description:'');b.setAttribute('aria-pressed',String(!!CARTE&&CARTE.id===c.id));
b.onclick=()=>{
memoriserCarte(c.id);
if(!CARTE||CARTE.id!==c.id)rechargerAvecCarte(c.id);
};
boite.appendChild(b);
}
}
function dessinerApercuCarte(cv,carte,campsPoses){
const e=cv.width / 240;
const largCarte=((carte.taille&&Number.isInteger(carte.taille.cols)?carte.taille.cols:80))*TUILE;
const g=cv.getContext('2d'),k=cv.width / largCarte,H=cv.height;
const T=(x,y)=>[x*k,y*k];
g.fillStyle={midi:'#c2ad7c',aube:'#b49c86',crepuscule:'#8f7a62',brume:'#a9a690'}[carte.ambiance]||'#b6a377';
g.fillRect(0,0,cv.width,H);
g.lineCap='round';g.lineJoin='round';
g.fillStyle='#5f7a45';
for(const b of carte.bosquets||[]){rond(g,b.x*k,b.y*k,Math.max(2,b.r*k));g.fill();}
g.strokeStyle='#6b6152';g.lineWidth=1.5*e;
for(const rt of carte.routes||[]){g.beginPath();rt.forEach(([x,y],i)=>i?g.lineTo(...T(x,y)):g.moveTo(...T(x,y)));g.stroke();}
g.strokeStyle='#2f6f92';
for(const rv of carte.rivieres||[]){
if(!rv||!Array.isArray(rv.points))continue;
g.lineWidth=Math.max(2,nombre(rv.largeur,70)*k);
g.beginPath();rv.points.forEach(([x,y],i)=>i?g.lineTo(...T(x,y)):g.moveTo(...T(x,y)));g.stroke();
}
g.strokeStyle='#8a6f4a';g.lineWidth=3*e;g.lineCap='butt';
for(const p of carte.ponts||[]){
const a=nombre(p.angle,0),d=nombre(p.longueur,140)/2;
g.beginPath();g.moveTo(...T(p.x-Math.cos(a)*d,p.y-Math.sin(a)*d));g.lineTo(...T(p.x+Math.cos(a)*d,p.y+Math.sin(a)*d));g.stroke();
}
g.fillStyle='#6f675a';
for(const c of carte.cretes||[]){
if(!Array.isArray(c)||c.length<5)continue;
const n=Math.max(1,Math.round(c[4]));
for(let i=0;i<n;i++){const t=n>1?i/(n-1):0;rond(g,(c[0]+(c[2]-c[0])*t)*k,(c[1]+(c[3]-c[1])*t)*k,Math.max(2,50*k));g.fill();}
}
g.fillStyle='#d6d8d4';
for(const s of carte.structures||[])g.fillRect(s.x*k,s.y*k,Math.max(2,s.l*k),Math.max(2,s.h*k));
if(carte.cote&&isFinite(carte.cote.base)){
const ondes=(carte.cote.ondes||[]).filter(o=>Array.isArray(o)&&o.length>=2);
const yc=x=>ondes.reduce((y,o)=>y+nombre(o[0],0)*Math.sin(x/(nombre(o[1],100)||100)+nombre(o[2],0)),carte.cote.base);
g.beginPath();g.moveTo(0,H);
for(let x=0;x<=largCarte;x+=20)g.lineTo(x*k,Math.min(H,yc(x)*k));
g.lineTo(cv.width,H);g.closePath();g.fillStyle='#245f80';g.fill();
}
g.fillStyle='#7fe0ff';
for(const n of carte.noeuds||[])if(Array.isArray(n)){rond(g,n[0]*k,n[1]*k,2.6*(campsPoses?0.8*e:1));g.fill();}
emplacementsCarte(carte).forEach((b,i)=>{
const x=(b.c+1.5)*TUILE*k,y=(b.r+1.5)*TUILE*k,r=campsPoses?24:6,K=campsPoses&&campsPoses[i];
if(campsPoses){
g.lineWidth=4;g.strokeStyle='#23211c';
if(!K){g.setLineDash([7,6]);g.strokeRect(x-r+6,y-r+6,2*r-12,2*r-12);g.setLineDash([]);return;}
g.fillStyle=COULEURS_CAMPS[K.id];g.fillRect(x-r,y-r,2*r,2*r);g.strokeRect(x-r,y-r,2*r,2*r);
g.fillStyle='#16130d';g.font='700 32px "Segoe UI",sans-serif';g.textAlign='center';g.textBaseline='middle';g.fillText(K.equipe,x,y+2);
return;
}
g.lineWidth=2;g.strokeStyle='#111';
if(i<2){g.fillStyle=i===0?'#f4f1e4':'#ff7a2e';g.fillRect(x-r,y-r,2*r,2*r);g.strokeRect(x-r,y-r,2*r,2*r);}
else{g.strokeStyle='#f2f2ea';g.strokeRect(x-r+1,y-r+1,2*r-2,2*r-2);}
});
}
function afficherCampagne(id){
montrerEcran('ecranCampagne');
const zone=el('campListes');zone.innerHTML='';
const ids=typeof CAMPAGNES!=='undefined'&&CAMPAGNES?Object.keys(CAMPAGNES).filter(k=>CAMPAGNES[k]):[];
for(const k of ids)zone.appendChild(blocCampagne(k));
el('campNote').textContent=lireProgression()!==null?'':'La progression ne peut pas être enregistrée dans ce navigateur : toutes les missions sont ouvertes.';
if(id&&ids.indexOf(id)>0)zone.children[ids.indexOf(id)].scrollIntoView({block:'nearest'});
jouerMusique('menu');
}
function blocCampagne(id){
const C=CAMPAGNES[id],bloc=document.createElement('div');
bloc.className='camp2'+(C.faction==='karsk'?' karsk':'');
bloc.innerHTML=`<header><h2>${echapper(C.nom)}</h2><p>${echapper(C.intro || '')}</p></header>`;
const nb=typeof MISSIONS_PAR_CAMPAGNE!=='undefined'?MISSIONS_PAR_CAMPAGNE:4;
const missions=missionsDeCampagneSure(id);
const total=Math.max(nb,missions.length?missions[missions.length-1].numero||0:0);
for(let n=1;n<=total;n++){
const m=missions.find(x=>x.numero===n);
const d=document.createElement('div');d.className='mission';
if(!m){
d.classList.add('verrou');
d.innerHTML=`<div class="num">${n}</div><div class="corps"><b>Mission ${n}</b><div class="info">Indisponible : fichier de mission absent.</div></div>`;
}else{
const gagnee=missionGagnee(m.id),ouverte=missionOuverte(m);
if(!ouverte)d.classList.add('verrou');
if(gagnee)d.classList.add('gagnee');
d.innerHTML=`<div class="num">${n}</div><div class="corps"><b>${echapper(m.titre || m.id)}</b>
        <div class="info">${echapper(m.lieu || '')}${m.date ? ' · ' + echapper(m.date) : ''}</div>
        <div class="etat">${gagnee ? 'Accomplie' : ouverte ? 'Disponible' : 'Verrouillée : gagnez la mission précédente'}</div></div>`;
if(ouverte){
const b=document.createElement('button');b.type='button';b.textContent=gagnee?'Rejouer':'Jouer';
b.onclick=()=>{if(!lancementEnCours)location.href=urlAvec({mission:m.id});};
d.appendChild(b);
}
}
bloc.appendChild(d);
}
return bloc;
}
function texteObjectifBriefing(d){return(d.principal!==false?'':'(secondaire) ')+(d.texte||d.id);}
function afficherBriefing(){
const M=MISSION,C=(typeof CAMPAGNES!=='undefined'&&CAMPAGNES[M.campagne])||null;
montrerEcran('ecranBriefing');
el('briefTitre').textContent=M.titre||M.id;
el('briefLieu').textContent=[C&&C.nom,M.numero?'mission '+M.numero:'',M.lieu,M.date].filter(Boolean).join(' · ');
const B=M.briefing||{};
el('briefQui').textContent=B.intervenant||'';
el('briefTexte').innerHTML=listeOuVide(typeof B.texte==='string'?[B.texte]:B.texte).map(p=>'<p>'+echapper(p)+'</p>').join('');
el('briefObjectifs').innerHTML=listeOuVide(M.objectifs).filter(o=>o&&!o.cache)
.map(o=>'<li>'+echapper(texteObjectifBriefing(o))+'</li>').join('')||'<li>Les objectifs vous seront transmis par radio.</li>';
briefingPret=false;
el('bCommencer').onclick=()=>preparerLancement(el('bCommencer'),commencerMission);
setTimeout(activerCommencer,2000);
el('bBriefRetour').onclick=()=>{location.href=urlAvec({campagne:M.campagne});};
jouerMusique('briefing');
}
let briefingPret=true;
function activerCommencer(){
if(briefingPret)return;
briefingPret=true;
const b=el('bCommencer');
b.disabled=false;b.textContent='Commencer';
}
let missionLancee=false;
function commencerMission(){
if(missionLancee||!MISSION)return;
missionLancee=true;
el('menu').classList.add('cache');
for(const id of['barre','panneau','mini','objectifs'])el(id).classList.remove('cache');
el('bAbandon').textContent='Abandonner';el('bAbandon').title='Abandonner la mission (deux clics)';
demarrerMission();
construireBarrePouvoirs();
R3D.vue.distance=820;
const q=ents.find(b=>b.camp===campJoueur&&b.est==='batiment')||ents.find(u=>u.camp===campJoueur);
if(q)centrerSur(q.x,q.y+80);
enJeu=true;
majObjectifsDOM(true);
jouerMusique(MISSION.musique||'calme');
}
let signatureObjectifs='';
function basculerObjectifs(){
MS.objectifsReplies=!MS.objectifsReplies;
el('objectifs').classList.toggle('replie',MS.objectifsReplies);
if(!MS.objectifsReplies)el('objNouveau').textContent='';
}
function detailObjectif(o){
const D=o.def;
if(o.etat!=='actif')return '';
switch(D.type){
case 'survivre':return ' — '+enMinSec(Math.max(0,nombre(D.duree,60)-(temps-o.debut)));
case 'tenir':return ' — '+Math.floor(o.cumul)+' / '+nombre(D.duree,60)+' s'+(o.conteste?' (contesté)':'');
case 'escorter':{const s=MS.etiquettes[D.nom];return s?' — '+o.arrives.size+' / '+Math.min(nombre(D.minimum,s.total),s.total):'';}
case 'proteger':{const s=MS.etiquettes[D.nom];return s&&s.total>1?' — '+vivantsDe(D.nom).length+' / '+s.total:'';}
case 'recolter':return ' — '+Math.min(MS.recolte,nombre(D.montant,0))+' / '+nombre(D.montant,0);
case 'construire':return nombre(D.nombre,1)>1?' — '+batimentsFinis('J',typeConstruit(D))+' / '+D.nombre:'';
case 'atteindre':return nombre(D.nombre,1)>1?' — '+compterDansZone(D.zone,D.camp||'J',D.nom)+' / '+D.nombre:'';
case 'detruire':{const s=MS.etiquettes[D.nom];return s&&s.total>1?' — '+(s.total-vivantsDe(D.nom).length)+' / '+s.total:'';}
}
return '';
}
function majObjectifsDOM(force){
if(!MISSION)return;
indexerEtiquettes();
const vis=MS.objectifs.filter(o=>o.visible);
const html=vis.map(o=>{
const cl=o.etat==='reussi'?'reussi':o.etat==='echoue'?'echoue':'';
const nouveau=temps-o.nouveauT<8&&o.etat==='actif'?' nouveau':'';
const case_=o.etat==='reussi'?'☑':o.etat==='echoue'?'☒':'☐';
return `<div class="obj ${cl}${nouveau}${principal(o) ? '' : ' secondaire'}"><span class="case">${case_}</span>`+
`<span>${echapper(o.def.texte || o.id)}${principal(o) ? '' : ' <i>(secondaire)</i>'}<span class="det">${echapper(detailObjectif(o))}</span></span></div>`;
}).join('');
if(html!==signatureObjectifs||force){signatureObjectifs=html;el('objListe').innerHTML=html||'<div class="obj">En attente d’ordres…</div>';}
if(force&&MS.objectifsReplies&&vis.some(o=>temps-o.nouveauT<1||(o.finT&&temps-o.finT<1)))el('objNouveau').textContent=' · nouveau';
}
function majRadio(){
const R=MS.radio;
if(R.courant&&temps>=R.finT)R.courant=null;
if(!R.courant&&R.file.length){
R.courant=R.file.shift();
R.finT=temps+Math.min(12,Math.max(5,R.courant.texte.length / 18));
el('radioQui').textContent=R.courant.qui;
el('radioTexte').textContent=R.courant.texte;
el('radio').classList.remove('cache');
}
if(!R.courant)el('radio').classList.add('cache');
else el('radioSuite').textContent=R.file.length?'+'+R.file.length+' message'+(R.file.length>1?'s':'')+' · clic pour passer':'clic pour passer';
}
function afficherDebriefing(){
partieFinie=true;
const M=MISSION,f=MS.fin,F=faction(campJoueur);
const fin=M.fin||{};
const texte=f.victoire?(fin.victoire||'Mission accomplie.'):(f.texte?f.texte+(fin.defaite?' '+fin.defaite:''):(fin.defaite||'Mission échouée.'));
const suiv=f.victoire?missionSuivante(M):null;
const C=(typeof CAMPAGNES!=='undefined'&&CAMPAGNES&&CAMPAGNES[M.campagne])||null;
const finCampagne=!!(f.victoire&&C&&estDerniereMission(M));
const autre=finCampagne?autreCampagne(M.campagne):null;
const autreFinie=autre?campagneFinie(autre.id):false;
const texteFinCampagne=!finCampagne?'':
`<div class="finCampagne"><h2>Campagne terminée</h2>
    <p>La campagne « ${echapper(C.nom || M.campagne)} » est achevée. ${autre
      ? (autreFinie ? 'Vous avez aussi terminé « ' + echapper(autre.nom) + ' » : vous connaissez désormais les deux versions de cette guerre.'
                    : 'La campagne « ' + echapper(autre.nom) + ' » raconte la même guerre depuis l’autre camp.')
      : ''}</p></div>`;
const etatFinal=o=>(f.victoire&&o.etat==='actif'&&TYPES_MAINTIEN.includes(o.def.type))?'reussi':o.etat;
const objectifs=MS.objectifs.filter(o=>o.visible).map(o=>{
const e=etatFinal(o),c=e==='reussi'?'☑':e==='echoue'?'☒':'☐';
return `<li class="${e}">${c} ${echapper(o.def.texte || o.id)}${principal(o) ? '' : ' <i>(secondaire)</i>'}</li>`;
}).join('');
el('finContenu').innerHTML=`<div class="sous">${echapper(M.titre || M.id)} · ${echapper(F.nom)}</div>
    <h1 style="color:${f.victoire ? '#6fd67c' : '#ff7a5c'}">${f.victoire ? 'VICTOIRE' : 'DÉFAITE'}</h1>
    <p class="recit">${echapper(texte)}</p>
    ${texteFinCampagne}
    <ul class="bilan">${objectifs}</ul>
    <table><tr><td>Durée</td><td><b>${enMinSec(temps)}</b></td></tr>
    <tr><td>Unités produites</td><td><b>${stats.produites}</b></td></tr>
    <tr><td>Pertes (unités et bâtiments)</td><td><b>${stats.perdues}</b></td></tr>
    <tr><td>Ennemis détruits (unités et bâtiments)</td><td><b>${stats.detruites}</b></td></tr></table>
    <div class="boutons">
      <button class="grand" id="bRejouer">Rejouer</button>
      ${suiv ? '<button class="grand principal" id="bSuivante">Mission suivante</button>' : ''}
      ${autre ? '<button class="grand principal" id="bAutreCamp">Voir la même guerre depuis l’autre camp</button>' : ''}
      ${finCampagne ? '<button class="grand" id="bRetourMenu">Retour au menu</button>'
                    : '<button class="grand" id="bRetourCamp">Retour aux campagnes</button>'}
    </div>`;
el('bRejouer').onclick=()=>{location.href=urlAvec({mission:M.id});};
if(suiv)el('bSuivante').onclick=()=>{location.href=urlAvec({mission:suiv.id});};
if(autre)el('bAutreCamp').onclick=()=>{location.href=urlAvec({campagne:autre.id});};
if(finCampagne)el('bRetourMenu').onclick=()=>{location.href=location.pathname+'?diff='+difficulte;};
else el('bRetourCamp').onclick=()=>{location.href=urlAvec({campagne:M.campagne});};
el('fin').classList.remove('cache');
el('radio').classList.add('cache');
jouerMusique(f.victoire?'victoire':'defaite');
}
let abandonArme=0;
function abandonner(){
if(!enJeu||partieFinie)return;
const b=el('bAbandon');
if(performance.now()-abandonArme>4000){
abandonArme=performance.now();
b.textContent='Confirmer ?';
setTimeout(()=>{if(performance.now()-abandonArme>=3900)b.textContent=MISSION?'Abandonner':'Quitter';},4000);
return;
}
ordonner({type:'abandon'});
}
const CLE_MUSIQUE='frontDeSel.musique';
const prefMusique={coupee:false,volume:0.6};
try{const p=JSON.parse(localStorage.getItem(CLE_MUSIQUE)||'null');if(p){prefMusique.coupee=!!p.coupee;if(isFinite(p.volume))prefMusique.volume=Math.max(0,Math.min(1,p.volume));}}catch(err){}
let musiquePrete=false,pisteVoulue=null,chaleurCombat=0,musiqueT=0;
function appelMusique(fn,...args){
try{if(window.Musique&&typeof window.Musique[fn]==='function')return window.Musique[fn](...args);}
catch(err){console.warn('[Musique] '+fn+' :',err);}
}
function sauverPrefMusique(){try{localStorage.setItem(CLE_MUSIQUE,JSON.stringify(prefMusique));}catch(err){}}
function initMusique(){
if(musiquePrete||!window.Musique)return;
musiquePrete=true;
appelMusique('init');
appelMusique('volume',prefMusique.volume);
appelMusique('couper',prefMusique.coupee);
if(pisteVoulue)appelMusique('jouer',pisteVoulue);
}
addEventListener('pointerdown',initMusique,true);
addEventListener('keydown',initMusique,true);
function jouerMusique(nom){
if(!nom)return;
pisteVoulue=nom;
if(musiquePrete)appelMusique('jouer',nom);
}
function basculerMusique(){
prefMusique.coupee=!prefMusique.coupee;
initMusique();
appelMusique('couper',prefMusique.coupee);
sauverPrefMusique();majBoutonsMusique();
}
function reglerVolume(v){
prefMusique.volume=Math.max(0,Math.min(1,v));
if(prefMusique.coupee&&v>0){prefMusique.coupee=false;appelMusique('couper',false);}
initMusique();
appelMusique('volume',prefMusique.volume);
sauverPrefMusique();majBoutonsMusique();
}
function majBoutonsMusique(){
const dispo=!!window.Musique;
for(const id of['bMusique','bMusiqueMenu']){
const b=el(id);if(!b)continue;
b.textContent=!dispo?'Musique indisponible':prefMusique.coupee?'Musique : non':'Musique : oui';
b.title='Couper ou rétablir la musique (touche M)';
b.disabled=!dispo;b.classList.toggle('coupee',prefMusique.coupee);
}
for(const id of['volMusique','volMusiqueMenu']){const r=el(id);if(r){r.value=Math.round(prefMusique.volume*100);r.disabled=!dispo;}}
}
let chaleurCamps={},chaleurVue=0;
function noterCombat(c,auteur,deg){
if(mondeMuet)return;
const v=window.R3D&&R3D.vue,k=Math.min(3,0.3+deg/30);
const ca=auteur&&auteur.camp;
if(CAMPS_JOUEURS.includes(c.camp))chaleurCamps[c.camp]=(chaleurCamps[c.camp]||0)+k;
if(ca&&ca!==c.camp&&CAMPS_JOUEURS.includes(ca)&&(c.camp!=='Z'||connueDeEquipe(cleVue(ca),c)))chaleurCamps[ca]=(chaleurCamps[ca]||0)+k;
const implique=c.camp===campJoueur||ca===campJoueur;
if(!implique&&v&&Math.hypot(c.x-v.x,c.y-v.y)<v.distance*0.9&&!cacheeLocale(c)&&!cacheeLocale(auteur)
&&(!vueParJoueur()||pointVuLocal(c.x,c.y,c.rayon)||(auteur&&pointVuLocal(auteur.x,auteur.y,auteur.rayon))))chaleurVue+=k;
}
function majMusique(dtReel){
musiqueT-=dtReel;
if(musiqueT>0)return;
musiqueT=1;
for(const id in chaleurCamps)chaleurCamps[id]*=0.8;
chaleurVue*=0.8;
chaleurCombat=(chaleurCamps[campJoueur]||0)+chaleurVue;
if(musiquePrete&&enJeu&&!partieFinie)appelMusique('intensite',Math.min(1,chaleurCombat/18));
}
const CLE_QUALITE='frontDeSel.qualite';
const QUALITES=['basse','moyenne','haute'];
let qualiteGraphique='moyenne';
try{const q=localStorage.getItem(CLE_QUALITE);if(QUALITES.includes(q))qualiteGraphique=q;}catch(err){}
function appliquerQualite(q,memoriser){
qualiteGraphique=QUALITES.includes(q)?q:'moyenne';
if(memoriser){try{localStorage.setItem(CLE_QUALITE,qualiteGraphique);}catch(err){}}
try{if(window.R3D&&typeof R3D.definirQualite==='function')R3D.definirQualite(qualiteGraphique);}
catch(err){console.warn('[Graphismes] definirQualite :',err);}
const s=el('qualite');if(s)s.value=qualiteGraphique;
if(memoriser)prechaufferRendu();
}
const SURPRISES=[
{cle:'invasion',nom:'Invasion',avance:20,signes:signesInvasion,declencher:lancerInvasion},
];
const SURPRISE_MIN=240,SURPRISE_MAX=420;
const COULEUR_ALLIE='#c39bff';
const ENTREE_VAISSEAU=280;
const PORTEE_RAYON=540;
const VITESSE_PLASMA=520;
const PREFERENCE_JOUEUR=0;
const ALTERNANCE_DUREE=150;
const ALTERNANCE_DEGATS=0.2;
const surprise={demandee:false,actif:false,def:null,instant:Infinity,etat:'aucune',gel:false,arrivee:false,
vaisseauDetruit:false,refusee:false,signeI:0,secours:false,cineT:0,jalonSecours:0,plan:null,majT:0,alerteT:-99};
let instantForce=null;
const SIGNES_INVASION=[
'Radio : « …kssh… vigie de Cap-Sorel… anomalie en haute altitude… on perd le… »',
'Radio : « …toutes les fréquences saturent… la pression chute sur toute la côte… »',
'Radio : « …répétez… un objet… non, quelque chose de bien plus gros… chhh… »',
'Radio : « …à toutes les unités… levez les yeux… »',
];
const SOUS_TITRES_INVASION={
ciel:'« Vigie de Cap-Sorel. Le ciel… le ciel change de couleur. »',
nuages:'« Quelque chose pousse les nuages devant lui. Quelque chose d’immense. »',
percee:'« Contact. Aucune signature connue. Il ne répond sur aucune fréquence. »',
survol:'« Il ne choisit pas de camp. Il est venu pour la côte entière. »',
fin:'« Les Veilleurs sont arrivés. »',
};
const ARTICLES_FACTIONS={halden:{le:'le Groupe Halden',a:'au Groupe Halden'},karsk:{le:'la République de Karsk',a:'à la République de Karsk'}};
function nomFaction(camp,forme,majuscule){
const c=camps[camp],t=c&&ARTICLES_FACTIONS[c.faction];
const s=t?t[forme]:faction(camp).nom;
return majuscule?s.charAt(0).toUpperCase()+s.slice(1):s;
}
function paramsInvasion(){return(DIFFICULTES[difficulte]||DIFFICULTES.normal).invasion;}
const ASSOMBRI_COMBAT=0.5;
function assombrir(k){
try{if(window.R3D&&typeof R3D.assombrir==='function')R3D.assombrir(k);}
catch(err){console.warn('[Surprises] assombrir :',err);}
}
function vaisseauMere(){return ents.find(e=>e.camp==='X'&&!e.mort&&e.def.forme==='vaisseauMere')||null;}
function initInterfaceSurprises(params){
const s=params.get('surprise');
if(s!==null&&isFinite(parseFloat(s))){instantForce=Math.max(1,parseFloat(s));surprise.demandee=true;}
else if(params.get('surprises')==='1')surprise.demandee=true;
const c=el('modeSurprises');
if(c){c.checked=surprise.demandee;c.onchange=()=>{surprise.demandee=c.checked;};}
const b=el('bAlliance');if(b)b.onclick=()=>ordonner({type:'proposerTreve'});
const o=el('bFaireAlliance');if(o)o.onclick=()=>ordonner({type:'alliance',oui:true});
const n=el('bRefuserAlliance');if(n)n.onclick=()=>ordonner({type:'alliance',oui:false});
}
const RESERVES_DEPART_DEFAUT=1000;
const RESERVES_DEPART_CHOIX=(()=>{const L=[];for(let v=0;v<2500;v+=200)L.push(v);L.push(2500);return L;})();
let reservesDepart=RESERVES_DEPART_DEFAUT;
function reservesDepartValides(v){
const n=typeof v==='number'?v:(typeof v==='string'&& /^\d+$/.test(v)?parseInt(v,10):NaN);
return RESERVES_DEPART_CHOIX.includes(n)?n:RESERVES_DEPART_DEFAUT;
}
const COLLECTEUR_HABITUEL=Object.freeze({capacite:UNITES.collecteur.capacite,chargement:UNITES.collecteur.chargement});
const CHARGES_COLLECTEURS=[50,100];
let chargeCollecteurs=COLLECTEUR_HABITUEL.capacite;
function appliquerChargeCollecteurs(charge){
const k=CHARGES_COLLECTEURS.includes(charge)?charge/COLLECTEUR_HABITUEL.capacite:1;
UNITES.collecteur.capacite=COLLECTEUR_HABITUEL.capacite*k;
UNITES.collecteur.chargement=COLLECTEUR_HABITUEL.chargement*k;
}
function initInterfaceReserves(params){
if(params.get('reserves')!==null)reservesDepart=reservesDepartValides(params.get('reserves'));
if(params.get('collecte')==='100')chargeCollecteurs=100;
const k=el('chargeCollecteurs');
if(k){k.value=String(chargeCollecteurs);k.onchange=()=>{chargeCollecteurs=k.value==='100'?100:COLLECTEUR_HABITUEL.capacite;};}
const c=el('reservesDepart');
if(!c)return;
c.innerHTML='';
for(const v of RESERVES_DEPART_CHOIX){
const o=document.createElement('option');
o.value=String(v);o.textContent=v.toLocaleString('fr-FR')+(v===RESERVES_DEPART_DEFAUT?' (habituel)':'');
c.appendChild(o);
}
c.value=String(reservesDepart);
c.onchange=()=>{reservesDepart=reservesDepartValides(c.value);};
}
function initInterfaceGaleries(params){
if(params.get('galeries')==='1'){optionGaleries=true;galeriesEnLigne=true;}
const c=el('modeGaleries');
if(c){c.checked=optionGaleries;c.onchange=()=>{optionGaleries=c.checked;};}
if(params.get('brouillard')==='1'){optionBrouillard=true;brouillardEnLigne=true;}
const k=el('modeBrouillard');
if(k){k.checked=optionBrouillard;k.onchange=()=>{optionBrouillard=k.checked;};}
const x=el('explBrouillardIA');if(x)x.textContent=phraseBrouillardIA();
if(params.get('calcul')==='1')optionCalcul=true;
if(/^[1-4]$/.test(params.get('basehostile')||'')){baseEssai=+params.get('basehostile');optionCalcul=optionIAHostile=true;}
if(/^[12]$/.test(params.get('connexion')||'')){lienEssai=+params.get('connexion');optionCalcul=optionBrouillard=true;if(k)k.checked=true;}
const q=el('modeCalcul');
if(q){q.checked=optionCalcul;q.onchange=()=>{optionCalcul=q.checked;majCaseIAHostile();prevoirVignettesHostile();};}
if(params.get('iahostile')==='1')optionIAHostile=true;
const h=el('modeIAHostile');
if(h){h.checked=optionIAHostile;h.onchange=()=>{optionIAHostile=h.checked;prevoirVignettesHostile();};}
majCaseIAHostile();
}
function majCaseIAHostile(){
const h=el('modeIAHostile'),x=el('explIAHostileSans');
if(!h)return;
h.disabled=!optionCalcul;
if(h.closest('label'))h.closest('label').classList.toggle('inactif',!optionCalcul);
if(x)x.hidden=optionCalcul;
}
function phraseBrouillardIA(){return BROUILLARD.iaAveugle===true?'L’ordinateur joue lui aussi dans le brouillard.':'L’ordinateur, lui, voit toute la carte.';}
const PHRASE_VUE_ALLIES='De vos alliés, vous ne voyez que la base, sauf si vous vous connectez (bouton « relier », en haut à gauche).';
function aUnAllie(camp){return campsEnJeu().some(id=>id!==camp&&equipeDe(id)===equipeDe(camp));}
function messageBrouillard(){
if(!brouillardActif())return null;
return 'Brouillard de guerre : vous ne voyez que les alentours de vos bâtiments et de vos unités.'+(campsIA().length?' '+(ordinateursVoientTout()?'L’ordinateur, lui, voit toute la carte.':'L’ordinateur joue lui aussi dans le brouillard.'):'')
+(vueParJoueur()&&aUnAllie(campJoueur)?' '+PHRASE_VUE_ALLIES:'');
}
function messageVueAllies(){return vueParJoueur()&&aUnAllie(campJoueur)?'Brouillard de guerre. '+PHRASE_VUE_ALLIES:null;}
function preparerSurprises(){
alliance=false;
Object.assign(surprise,{actif:false,def:null,instant:Infinity,etat:'aucune',gel:false,arrivee:false,
vaisseauDetruit:false,refusee:false,signeI:0,secours:false,cineT:0,jalonSecours:0,plan:null,majT:0,alerteT:-99,alertesT:{}});
const b=el('bAlliance');if(b)b.classList.add('cache');
if(!surprise.demandee||MISSION)return;
surprise.actif=true;
surprise.def=SURPRISES[Math.floor(Math.random()*SURPRISES.length)];
surprise.instant=instantForce!=null?instantForce:SURPRISE_MIN+Math.random()*(SURPRISE_MAX-SURPRISE_MIN);
surprise.etat='attente';
try{if(window.R3D&&R3D.Aliens&&R3D.Aliens.preparer)R3D.Aliens.preparer();}
catch(err){console.warn('[Surprises] préparation du rendu des envahisseurs :',err);}
}
function declencherSurprise(){
if(!enJeu||MISSION||partieFinie||window.MODE_DEMO)return false;
if(!surprise.actif){surprise.actif=true;surprise.def=SURPRISES[0];surprise.etat='attente';}
if(surprise.etat!=='attente'&&surprise.etat!=='signes')return false;
surprise.instant=temps;
surprise.def.declencher();
return true;
}
window.declencherSurprise=declencherSurprise;
function majSurprise(dt){
const S=surprise;
if(S.etat==='attente'||S.etat==='signes'){
const reste=S.instant-temps;
if(S.etat==='attente'&&reste<=(S.def.avance||0)){S.etat='signes';S.signeI=0;}
if(S.etat==='signes'&&S.def.signes)S.def.signes(reste);
if(reste<=0){
const aBat=c=>ents.some(e=>e.camp===c&&e.est==='batiment'&&!e.mort&&!estGalerie(e)&&!estAnnexe(e));
if(aBat(campJoueur)&&campsEnJeu().some(c=>hostile(campJoueur,c)&&aBat(c)))S.def.declencher();else S.instant=temps+1;
}
}else if(S.etat==='combat')majEnvahisseurs(dt);
}
function signesInvasion(reste){
const avance=surprise.def.avance||20,k=Math.max(0,Math.min(1,1-reste/avance));
assombrir(0.45*k);
const i=Math.floor((avance-reste)/(avance/SIGNES_INVASION.length));
while(surprise.signeI<=i&&surprise.signeI<SIGNES_INVASION.length)notifier('tous',SIGNES_INVASION[surprise.signeI++],'alerte');
}
function planArrivee(){
const centreDe=camp=>{const q=ents.find(b=>b.camp===camp&&b.type==='qg'&&!b.mort)||ents.find(b=>b.camp===camp&&b.est==='batiment'&&!b.mort);
const d=basesCarte[camp];return q?{x:q.x,y:q.y}:{x:(d.c+1.5)*TUILE,y:(d.r+1.5)*TUILE};};
const bases=campsEnJeu().filter(enVie).map(centreDe);
const bords=[{x:LARG/2,y:0,nx:0,ny:1},{x:LARG/2,y:HAUT,nx:0,ny:-1},{x:0,y:HAUT/2,nx:1,ny:0},{x:LARG,y:HAUT/2,nx:-1,ny:0}];
let best=bords[0],bs=-Infinity;
for(const b of bords){
const enMer=isFinite(cote(b.x))&&b.y+b.ny*ENTREE_VAISSEAU>cote(b.x)-10;
const s=Math.min(...bases.map(p=>Math.hypot(p.x-b.x,p.y-b.y)))-(enMer?1e6:0);
if(s>bs){bs=s;best=b;}
}
const arrivee={x:best.x+best.nx*ENTREE_VAISSEAU,y:best.y+best.ny*ENTREE_VAISSEAU};
return{bases,arrivee,depart:{x:best.x-best.nx*2400,y:best.y-best.ny*2400},angle:Math.atan2(best.ny,best.nx),
vueFin:{x:arrivee.x+best.nx*520,y:arrivee.y+best.ny*520,distance:1500}};
}
function lancerInvasion(){
const S=surprise;
if(S.etat==='cinematique'||S.etat==='dialogue'||S.etat==='combat')return;
S.etat='cinematique';S.gel=true;S.secours=false;S.passee=false;S.cineT=0;S.jalonSecours=0;
mode=null;souris.bas=false;
for(const k in touchesZoom)delete touchesZoom[k];
S.plan=planArrivee();
for(const id of['barre','panneau','mini','messages','aide'])el(id).classList.add('cache');
const cine=el('cine'),texte=el('cineTexte');
cine.classList.remove('cache','secours');texte.textContent='';texte.classList.remove('vu');
jouerMusique('invasion');
const C=window.R3D&&R3D.Cinematique;
let lancee=false;
if(C&&typeof C.jouer==='function'){
try{
lancee=C.jouer('arrivee',{depart:S.plan.depart,arrivee:S.plan.arrivee,bases:S.plan.bases,alt:UNITES.vaisseauMere.alt,
vueFin:S.plan.vueFin,surJalon:jalonCinematique},finCinematique)!==false;
}catch(err){console.warn('[Surprises] cinématique impossible :',err);lancee=false;}
}
if(!lancee&&S.etat==='cinematique'){S.secours=true;cine.classList.add('secours');jalonCinematique('ciel');}
}
function jalonCinematique(nom){
const t=SOUS_TITRES_INVASION[nom],zone=el('cineTexte');
if(!t||!zone)return;
zone.textContent=t;zone.classList.add('vu');
}
const JALONS_SECOURS=[['ciel',0],['percee',2.5],['fin',5]],DUREE_SECOURS=7.5;
function avancerCinematique(dtReel){
const S=surprise;
if(S.etat!=='cinematique')return;
S.cineT+=dtReel;
if(S.secours){
while(S.jalonSecours<JALONS_SECOURS.length&&S.cineT>=JALONS_SECOURS[S.jalonSecours][1])jalonCinematique(JALONS_SECOURS[S.jalonSecours++][0]);
if(S.cineT>=DUREE_SECOURS){finCinematique();return;}
R3D.majCamera();
}else{
try{R3D.Cinematique.maj(dtReel);}
catch(err){console.warn('[Surprises] cinématique interrompue :',err);finCinematique();return;}
if(S.etat!=='cinematique')return;
}
R3D.Unites.sync(ents,temps,0);
R3D.Batiments.sync(ents,noeuds,temps,0);
if(R3D.Aliens&&R3D.Aliens.sync)R3D.Aliens.sync(ents,effets,temps,0);
R3D.Effets.sync(effets,projectiles,temps,0);
if(R3D.Brouillard)R3D.Brouillard.maj(null);
R3D.rendre(temps,dtReel);
kctx.clearRect(0,0,largEcran,hautEcran);
}
function passerCinematique(){
const S=surprise;
if(S.etat!=='cinematique')return;
S.passee=true;
if(!S.secours){
try{if(R3D.Cinematique&&R3D.Cinematique.active)R3D.Cinematique.passer();}
catch(err){console.warn('[Surprises] passer la cinématique :',err);}
}
if(S.etat==='cinematique')finCinematique();
}
function finCinematique(){
const S=surprise;
if(S.etat!=='cinematique')return;
el('cine').classList.add('cache');
for(const id of['barre','panneau','mini','messages'])el(id).classList.remove('cache');
const P=paramsInvasion(),D=UNITES.vaisseauMere;
const pose=(!S.secours&&window.R3D&&R3D.Cinematique&&R3D.Cinematique.pose)||null;
const x=pose&&isFinite(pose.x)?pose.x:S.plan.arrivee.x,y=pose&&isFinite(pose.y)?pose.y:S.plan.arrivee.y;
const v=creerUnite('vaisseauMere','X',x,y);
Object.assign(v,{alt:pose&&pose.alt>0?pose.alt:D.alt,angle:pose&&isFinite(pose.angle)?pose.angle:S.plan.angle,
pv:P.pv,pvMax:P.pv,bouclier:P.bouclier,bouclierMax:P.bouclier,charge:0,cibleRayon:null,
rayonEtat:'recharge',rayonT:P.rayonRecharge*0.6,rayonScan:0,rayonFinT:0,chargeT:0,
invasion:P,
dardT:8,rodeurT:16,campVise:null,batVise:null,viseT:0,eclatT:-9,defT:0,observeT:P.observation||0});
v.angleT=v.angle;
S.arrivee=true;
assombrir(ASSOMBRI_COMBAT);
if(S.secours){const f=S.plan.vueFin;R3D.vue.x=f.x;R3D.vue.y=f.y;R3D.vue.distance=f.distance;bornerCamera();}
S.etat='dialogue';
ouvrirDialogueAlliance();
}
function autresCampsVivants(vue){vue=vue||campJoueur;return campsEnJeu().filter(c=>c!==vue&&enVie(c));}
function treveGenerale(vue){return autresCampsVivants(vue).length>1;}
function ouvrirDialogueAlliance(){
if(treveGenerale()){
const liste=autresCampsVivants().map(c=>echapper(nomCamp(c)+' ('+faction(c).nom+')')).join(', ');
el('allianceTitre').textContent='Proposer une trêve générale ?';
el('allianceTexte').innerHTML=
`<p>Un vaisseau d’origine inconnue s’est immobilisé au-dessus de ${echapper(CARTE.nom)}. Il attaquera toutes les bases, l’une après l’autre.</p>
       <p class="choix"><b>Faire alliance</b> : trêve immédiate et définitive entre tous les camps encore en jeu (${liste}).
       Toutes les forces se tournent contre les envahisseurs ; chacun vient défendre les bases menacées quand la sienne est tranquille.
       Tous les camps gagnent ensemble si le vaisseau-mère est détruit. Si votre base tombe, c’est la défaite.</p>
       <p class="choix"><b>Refuser</b> : chacun garde ses équipes, et les envahisseurs frappent tout le monde. Pour gagner, il faudra
       détruire le vaisseau-mère <b>et</b> toutes les bases adverses. Vous pourrez encore proposer la trêve plus tard, depuis la barre du haut.</p>`;
el('alliance').classList.remove('cache');
return;
}
const adv=autresCampsVivants()[0]||'I';
const nom=echapper(nomFaction(adv,'le',true)),nom2=echapper(nomFaction(adv,'le'));
el('allianceTitre').textContent='Proposer une alliance '+nomFaction(adv,'a')+' ?';
el('allianceTexte').innerHTML=
`<p>Un vaisseau d’origine inconnue s’est immobilisé au-dessus de ${echapper(CARTE.nom)}. Il attaquera les deux bases, l’une après l’autre.</p>
     <p class="choix"><b>Faire alliance</b> : le cessez-le-feu est immédiat et définitif. ${nom} accepte, tourne ses forces contre
     les envahisseurs et vient défendre votre base quand la sienne n’est pas menacée. Vous gagnez ensemble si le vaisseau-mère
     est détruit. Si votre base tombe, c’est la défaite.</p>
     <p class="choix"><b>Refuser</b> : guerre à trois. Les envahisseurs frappent les deux camps et ${nom2} continue de vous
     attaquer. Pour gagner, il faudra détruire le vaisseau-mère <b>et</b> la base adverse : c’est très peu probable.
     Vous pourrez encore proposer l’alliance plus tard, depuis la barre du haut.</p>`;
el('alliance').classList.remove('cache');
}
function repondreAlliance(oui){
const S=surprise;
if(S.etat!=='dialogue')return;
el('alliance').classList.add('cache');
S.gel=false;S.etat='combat';
if(oui)conclureAlliance();
else{
S.refusee=true;
el('bAlliance').classList.remove('cache');
el('bAlliance').textContent=treveGenerale()?'Proposer une trêve':'Proposer une alliance';
notifier('tous',v=>treveGenerale(v)?'Trêve refusée : les envahisseurs attaquent tout le monde, et chaque équipe poursuit sa guerre.'
:'Guerre à trois : les envahisseurs attaquent tout le monde, et '+nomFaction(autresCampsVivants(v)[0]||'I','le')+' aussi.','alerte');
}
}
function proposerAlliance(){
if(surprise.etat!=='combat'||alliance||partieFinie)return;
conclureAlliance();
}
function conclureAlliance(){
const treve=treveGenerale(),adv=autresCampsVivants()[0]||'I';
alliance=true;
el('bAlliance').classList.add('cache');
cesserLeFeu(k=>camps[k].ia);
notifier('tous',v=>treveGenerale(v)||treve?'Tous les camps acceptent la trêve. Cessez-le-feu général : toutes les forces contre le vaisseau-mère !'
:nomFaction(v===campJoueur?adv:campJoueur,'le',true)+' accepte l’alliance. Cessez-le-feu : toutes les forces contre le vaisseau-mère !','succes');
}
function tirPlasma(u,c,deg){
let sx=u.x,sy=u.y,h1=hauteurVisee(u);
if(u.def.forme==='vaisseauMere'){
const a=Math.atan2(c.y-u.y,c.x-u.x);
sx=u.x+Math.cos(a)*u.rayon*0.55;sy=u.y+Math.sin(a)*u.rayon*0.55;h1=Math.max(20,u.alt-40);
}
const h2=hauteurVisee(c),d=Math.hypot(c.x-sx,c.y-sy,h2-h1);
lancerProjectile({genre:'plasma',arme:'plasma',sx,sy,tx:c.x,ty:c.y,h1,h2,t:0,duree:Math.max(0.15,d/VITESSE_PLASMA),
degats:deg,zone:0,camp:u.camp,auteur:u,cible:c});
}
function absorberBouclier(c,deg,auteur){
const pris=Math.min(c.bouclier,deg);
c.bouclier-=pris;c.toucheT=temps;
noterCombat(c,auteur,pris);
if(temps-(c.eclatT||-9)>0.2){
c.eclatT=temps;
let x=c.x,y=c.y;
if(auteur&&isFinite(auteur.x)){const dx=auteur.x-c.x,dy=auteur.y-c.y,d=Math.hypot(dx,dy)||1,r=Math.min(d,c.rayon);x+=dx/d*r;y+=dy/d*r;}
effet('bouclier',{x,y,h:altitudeDe(c),t:temps,duree:0.6});
}
return deg-pris;
}
function baseVisee(u){
const aDesBats=camp=>ents.some(b=>b.camp===camp&&b.est==='batiment'&&!b.mort&&!estGalerie(b)&&!estAnnexe(b));
const sante=(u.pv||0)+(u.bouclier||0);
let changer=!u.campVise||!aDesBats(u.campVise);
if(!changer&&(temps>=(u.alterneT||0)||(u.santeVisee||0)-sante>=ALTERNANCE_DEGATS*((u.pvMax||0)+(u.bouclierMax||0)))){
const autre=campsEnJeu().find(c=>c!==u.campVise&&hostile('X',c)&&aDesBats(c));
if(autre)changer=true;else{u.alterneT=temps+ALTERNANCE_DUREE;u.santeVisee=sante;}
}
if(changer){
let best=null,bd=Infinity;
const exclu=u.campVise&&aDesBats(u.campVise)?u.campVise:null;
u.vises=u.vises||{};
for(const b of ents)if(b.est==='batiment'&&!b.mort&&!galerieFermee(b)&&!estAnnexe(b)&&hostile('X',b.camp)&&b.camp!==exclu){
const d=dist(u,b)-(b.camp===campJoueur?PREFERENCE_JOUEUR:0)+(u.vises[b.camp]!=null?1e6+u.vises[b.camp]*1e3:0);
if(d<bd){bd=d;best=b.camp;}
}
if(best)u.vises[best]=temps;
if(!best)best=exclu;
u.alterneT=temps+ALTERNANCE_DUREE;u.santeVisee=sante;
if(best!==u.campVise&&best){
notifier('tous',v=>best===v?{texte:'Le vaisseau-mère se dirige vers notre base !',genre:'alerte'}:
{texte:'Le vaisseau-mère se dirige vers la base '+(allies(best,v)?'alliée':'adverse')+
(campsEnJeu().length>2?' ('+nomCamp(best)+').':'.'),genre:'info'});
}
u.campVise=best;u.batVise=null;
}
if(!u.campVise)return null;
if(!u.batVise||u.batVise.mort||galerieFermee(u.batVise)||temps>=u.viseT){
u.viseT=temps+2;
let best=null,bd=Infinity;
for(const b of ents)if(b.est==='batiment'&&!b.mort&&!galerieFermee(b)&&!estAnnexe(b)&&b.camp===u.campVise){const d=dist(u,b);if(d<bd){bd=d;best=b;}}
u.batVise=best;
}
return u.batVise;
}
function cibleDuRayon(u,P){
let best=null,bs=0;
for(const c of ents){
if(c.mort||galerieFermee(c)||!hostile('X',c.camp)||enVol(c)||dist(u,c)>PORTEE_RAYON)continue;
let s=0;
for(const e of ents){
if(e.mort||galerieFermee(e)||!hostile('X',e.camp)||enVol(e))continue;
if(Math.hypot(e.x-c.x,e.y-c.y)-(e.rayon||0)*0.5<=P.rayonZone)s+=e.est==='batiment'?3:1;
}
if(c.est==='batiment'&&c===u.batVise)s+=2;
if(s>bs&&s>=(c.est==='batiment'?3:5)){bs=s;best=c;}
}
return best;
}
function ciblesDefense(u,n){
const choix=[],portee=u.def.portee+(u.rayon||0)*0.25;
for(const e of ents){
if(e.est!=='unite'||e.def.ouvrier||!peutCibler(u,e))continue;
const d=dist(u,e);
if(d>portee)continue;
const s=d-(enVol(e)?400:0)+(e.def.collecteur?2000:0);
choix.push({e,s});
}
choix.sort((a,b)=>a.s-b.s);
return choix.slice(0,n).map(c=>c.e);
}
function esquiverRayon(unites){
let cercles=null;
for(const f of effets)if(f.type==='chargeSol'){(cercles||(cercles=[])).push(f);}
if(!cercles)return;
for(const u of unites){
if(u.mort||enVol(u))continue;
for(const c of cercles){
const dx=u.x-c.x,dy=u.y-c.y,d=Math.hypot(dx,dy);
if(d>c.rayon+25)continue;
const k=(c.rayon+80)/(d||1),p=pointLibre(c.x+(d?dx:1)*k,c.y+dy*k);
u.ordre={type:'aller',x:p.x,y:p.y};u.cible=null;u.chemin=null;
break;
}
}
}
function compterX(type){let n=0;for(const e of ents)if(e.camp==='X'&&!e.mort&&e.type===type)n++;return n;}
function majVaisseauMere(u,dt){
if(u.demo){u.angle+=dt*0.02;return;}
const P=u.invasion||paramsInvasion();
if(u.observeT>0){
u.observeT-=dt;
if(u.observeT<=0)notifier('tous','Le vaisseau-mère se met en mouvement.','alerte');
}
const b=u.observeT>0?null:baseVisee(u);
if(b){
const dx=b.x-u.x,dy=b.y-u.y,d=Math.hypot(dx,dy);
u.angle=tournerVers(u.angle,Math.atan2(dy,dx),dt*0.15);
if(d>140){const v=Math.min(d-140,P.vitesse*dt);u.x+=dx/d*v;u.y+=dy/d*v;}
}
if(u.rayonEtat==='recharge'){
u.rayonT-=dt;
if(u.cibleRayon&&temps>=u.rayonFinT)u.cibleRayon=null;
if(u.rayonT<=0)u.rayonEtat='pret';
}else if(u.rayonEtat==='pret'&&!(u.observeT>0)){
u.rayonScan-=dt;
if(u.rayonScan<=0){
u.rayonScan=0.5;
const c=cibleDuRayon(u,P);
if(c){
u.cibleRayon={x:c.x,y:c.y};u.rayonEtat='charge';u.chargeT=0;u.charge=0;
effet('chargeSol',{x:c.x,y:c.y,rayon:P.rayonZone,t:temps,duree:P.charge});
const alertesT=surprise.alertesT||(surprise.alertesT={});
for(const v of campsEnJeu()){
if(!(temps-(alertesT[v]!=null?alertesT[v]:-99)>10))continue;
if(!ents.some(e=>e.camp===v&&!e.mort&&Math.hypot(e.x-c.x,e.y-c.y)<P.rayonZone+60))continue;
alertesT[v]=temps;alertes[v]={t:temps,x:c.x,y:c.y};
if(v===campJoueur)surprise.alerteT=temps;
notifier(v,'Le vaisseau-mère charge son rayon : sortez du cercle ! (Espace pour y aller)','alerte');
}
}
}
}else if(u.rayonEtat==='charge'){
u.chargeT+=dt;u.charge=Math.min(1,u.chargeT/P.charge);
if(u.chargeT>=P.charge){
const c=u.cibleRayon;
effet('rayon',{x1:u.x,y1:u.y,h1:Math.max(20,u.alt-30),x2:c.x,y2:c.y,h2:0,t:temps,duree:1.5,largeur:32});
explosionZone(c.x,c.y,P.rayonZone,P.rayonDeg,'rayon',u,0.55);
const f=effet('explosion',{x:c.x,y:c.y,h:0,r:P.rayonZone*0.8,duree:1,grande:true});
if(!effetCache(f))brulure(c.x,c.y,P.rayonZone*0.7);
u.rayonEtat='recharge';u.rayonT=P.rayonRecharge;u.charge=0;u.rayonFinT=temps+1.5;u.tirT=temps;
}
}
u.defT-=dt;
if(u.defT<=0){
u.defT=u.def.cadence;
for(const c of ciblesDefense(u,2))tirPlasma(u,c,P.defDeg);
}
u.dardT-=dt;
if(u.dardT<=0){
u.dardT=P.dardsT;
const n=Math.min(P.escadrille,P.dardsMax-compterX('dard'));
for(let k=0;k<n;k++){
const a=u.angle+(k-(n-1)/2)*0.45;
const d=creerUnite('dard','X',u.x+Math.cos(a)*110,u.y+Math.sin(a)*110);
d.angle=d.angleT=u.angle;
}
}
u.rodeurT-=dt;
if(u.rodeurT<=0){
u.rodeurT=P.rodeursT;
const n=Math.min(P.rodeurs,P.rodeursMax-compterX('rodeur'));
for(let k=0;k<n;k++){
const a=u.angle+Math.PI*0.5+k*2.1,p=pointLibre(u.x+Math.cos(a)*90,u.y+Math.sin(a)*90);
const r=creerUnite('rodeur','X',p.x,p.y);
r.angle=r.angleT=u.angle;
effet('fumee',{x:p.x,y:p.y,duree:1.4});
}
}
}
function majEnvahisseurs(dt){
const S=surprise;
S.majT-=dt;if(S.majT>0)return;S.majT=1;
const v=vaisseauMere();
for(const e of ents){
if(e.camp!=='X'||e.mort||e.est!=='unite'||e===v||e.ordre||e.cible)continue;
const c=cibleVague(v&&v.batVise?v.batVise:e,'X');
if(c)e.ordre={type:'attaqueDeplacement',x:c.x+(Math.random()-.5)*120,y:c.y+(Math.random()-.5)*120};
}
}
function vaisseauDetruit(c){
if(c.demo)return;
surprise.vaisseauDetruit=true;
notifier('tous','Le vaisseau-mère est abattu ! Ses dards et ses rôdeurs perdent leur guidage.','succes');
for(const e of ents)if(e.camp==='X'&&!e.mort&&e!==c){
const x=e;
planifier(0.6+Math.random()*3,()=>{if(!x.mort)tuer(x,null);});
}
assombrir(0);
if(!alliance)jouerMusique('calme');
}
function finInvasion(batsJ,batsI,vue){
const S=surprise,campJoueur=vue||campLocal();
if(!S.actif||!S.arrivee)return false;
if(S.gel)return null;
const FJ=faction(campJoueur),carte=echapper(CARTE.nom);
if(campsEnJeu().length>2){
if(!batsJ)return{victoire:false,texte:S.vaisseauDetruit?FJ.defaite:
`Votre base n’est plus que cendres. Au-dessus de ${carte}, le vaisseau-mère des Veilleurs poursuit sa garde silencieuse.`};
if(alliance)return S.vaisseauDetruit?{victoire:true,texte:
`Le vaisseau-mère s’est écrasé. Les camps encore debout ont tenu la côte ensemble ; reste à savoir qui la gardera demain.`}:null;
return S.vaisseauDetruit&&!batsI?{victoire:true,texte:
`Le vaisseau-mère abattu, les bases adverses rasées : votre équipe reste seule sur ${carte}. Une victoire que personne ne voudra croire.`}:null;
}
const adv=campsEnJeu().find(c=>c!==campJoueur)||'I';
const J=nomFaction(campJoueur,'le',true),Ile=nomFaction(adv,'le'),Ide=(camps[adv]&&camps[adv].faction==='karsk')?'de la République de Karsk':'du Groupe Halden';
if(!batsJ)return{victoire:false,texte:S.vaisseauDetruit?FJ.defaite:
`Votre base n’est plus que cendres. Au-dessus de ${carte}, le vaisseau-mère des Veilleurs poursuit sa garde silencieuse.`};
if(alliance)return S.vaisseauDetruit?{victoire:true,texte:
`Le vaisseau-mère s’est écrasé. ${J} et ${Ile} ont tenu la côte ensemble ; reste à savoir qui la gardera demain.`}:null;
return S.vaisseauDetruit&&!batsI?{victoire:true,texte:
`Le vaisseau-mère abattu, la base ${Ide} rasée : ${nomFaction(campJoueur, 'le')} reste seul sur ${carte}. Une victoire que personne ne voudra croire.`}:null;
}
let dernierTs=0,verifT=0;
const REVENU_SECOURS=7;
let secoursT=0,secoursCamps=new Set();
function revenuSecours(dt){
if(MISSION||window.MODE_DEMO)return;
secoursT-=dt;
if(secoursT<=0){
secoursT=1;secoursCamps=new Set();
if(!noeuds.some(n=>n.reste>0))return;
const prix=UNITES.collecteur.cout;
for(const id of campsEnJeu()){
const C=camps[id];
if(!enVie(id)||C.reserves>=prix)continue;
const prod=FACTIONS[C.faction].production;
let aProd=false,aColl=false;
for(const e of ents){
if(e.mort||e.camp!==id)continue;
if(e.est==='unite'){if(e.def.collecteur){aColl=true;break;}}
else if(!e.enCours&&(prod[e.type]||[]).includes('collecteur')){
aProd=true;
if(e.file.includes('collecteur')){aColl=true;break;}
}
}
if(aProd&&!aColl){
secoursCamps.add(id);
if(!C.secoursAverti){
C.secoursAverti=true;
notifier(id,'Plus aucun collecteur : un revenu de secours vous permet d’en racheter un au QG ou au dépôt.','alerte');
}
}
}
}
for(const id of secoursCamps)if(camps[id])camps[id].reserves+=REVENU_SECOURS*dt;
}
function compacter(t,garder){
let j=0;
for(let i=0;i<t.length;i++){const x=t[i];if(garder(x))t[j++]=x;}
t.length=j;
return t;
}
const projectileEnVol=p=>!p.fini,evenementAVenir=ev=>!ev.fait,effetVivant=f=>f.vie>0,entiteVivante=e=>!e.mort;
function miseAJour(dt){
if(surprise.gel)return;
temps+=dt;
ouvrirVues();
for(const k in population)population[k]=0;
for(const e of ents){
if(e.est==='unite'){if(!e.mort)population[e.camp]=(population[e.camp]||0)+1;}
else if(e.occupants&&e.occupants.length)for(const u of e.occupants)population[u.camp]=(population[u.camp]||0)+1;
}
for(const id of campsEnJeu()){
const C=camps[id];
C.points+=dt/45;
for(const k in C.recharges)C.recharges[k]=Math.max(0,C.recharges[k]-dt);
}
revenuSecours(dt);
majExtracteurs(dt);
majBrouillard(dt);
if(calculActif())majCalcul(dt);
if(lienEssai&&modeReseau===null)essaiLien();
if(connexions!==null)majConnexions();
for(let i=0;i<ents.length;i++){
const e=ents[i];if(e.mort)continue;
if(e.est==='unite')majUnite(e,dt);else majBatiment(e,dt);
}
if(ENTREES_IMMEUBLES.length)traiterEntreesImmeubles();
separer(dt);
const P=projectiles;
for(let i=0;i<P.length;i++){
const p=P[i];
p.t+=dt;
if(p.cible)guiderProjectile(p,dt);
if(p.t>=p.duree){p.fini=true;impactProjectile(p);}
}
compacter(projectiles,projectileEnVol);
const E=evenements;
for(let i=0;i<E.length;i++){const ev=E[i];ev.t-=dt;if(ev.t<=0){ev.fait=true;if(ev.fn)ev.fn();else{effetsPouvoir++;try{ACTIONS_DIFFEREES[ev.nom].apply(null,ev.args);}finally{effetsPouvoir--;}}}}
compacter(evenements,evenementAVenir);
for(let i=0;i<effets.length;i++)effets[i].vie-=dt;
compacter(effets,effetVivant);
let morts=false;
for(let i=0;i<ents.length;i++)if(ents[i].mort){morts=true;break;}
if(morts){
compacter(ents,entiteVivante);
if(selection.some(e=>e.mort))selectionner(selection.filter(e=>!e.mort));
}
majIA(dt);
if(MISSION){
majMission(dt);
majRadio();
verifierDebriefing();
}else{
if(surprise.actif)majSurprise(dt);
verifT-=dt;
if(verifT<=0){verifT=1;verifierFin();}
}
vuesDuPas=null;
}
function guiderProjectile(p,dt){
const c=p.cible;
if(c.mort){p.cible=null;return;}
if(p.genre==='bombe'){
const dx=c.x-p.tx,dy=c.y-p.ty,d=Math.hypot(dx,dy),v=GUIDAGE_BOMBE*dt;
if(d<=v){p.tx=c.x;p.ty=c.y;}else{p.tx+=dx/d*v;p.ty+=dy/d*v;}
}else{p.tx=c.x;p.ty=c.y;p.h2=hauteurVisee(c);}
}
function impactProjectile(p){
const auteur=p.auteur&&!p.auteur.mort&&p.auteur.camp===p.camp?p.auteur:{camp:p.camp,est:'pouvoir'};
if(p.abri===true){
if(p.cible&&!p.cible.mort)infliger(p.cible,p.degats,auteur,true);
effetsImpact(p);
return;
}
if(!(p.zone>0)){
const c=p.cible;
if(c&&!c.mort&&!galerieFermee(c))infliger(c,p.degats*efficacite(p.arme,c),auteur);
effetsImpact(p);
return;
}
explosionZone(p.tx,p.ty,p.zone,p.degats,p.arme,auteur,p.genre==='bombe'?0.1:undefined);
effetsImpact(p);
}
function effetsImpact(p){
journalMuet++;
if(p.baseZ&&baseMasquee()){
baseDuTir=Object.assign({},p.baseZ);
for(const id of campsEnJeu())if(!baseDuTir[cleVue(id)]&&pointVu(vueDe(id),p.tx,p.ty,0))baseDuTir[cleVue(id)]=true;
}
try{
if(!(p.zone>0))effet('explosion',{x:p.tx,y:p.ty,h:p.h2||0,r:13,duree:0.35});
else if(p.genre==='bombe'){
const f=effet('explosion',{x:p.tx,y:p.ty,h:0,r:p.zone*0.75,duree:0.8,grande:true});
if(!effetCache(f))brulure(p.tx,p.ty,p.zone*0.45,p.camp);
}else effet('explosion',{x:p.tx,y:p.ty,h:0,r:20,duree:0.45});
}finally{journalMuet--;baseDuTir=null;}
}
const NAPPE_SOL=[],NAPPE_AIR=[],NAPPE_AVIONS=[];
function separer(dt){
const sol=NAPPE_SOL,air=NAPPE_AIR,avions=NAPPE_AVIONS;
sol.length=0;air.length=0;avions.length=0;
for(let i=0;i<ents.length;i++){
const e=ents[i];
if(e.est!=='unite')continue;
if(!e.def.aerien)sol.push(e);
else if(!e.def.avion&&e.def.forme!=='vaisseauMere')air.push(e);
if(e.def.avion&&e.phase==='vol')avions.push(e);
}
const k=Math.min(1,dt*10);
for(let n=0;n<3;n++){
const liste=n===0?sol:n===1?air:avions;
for(let i=0;i<liste.length;i++){
const a=liste[i];
for(let j=i+1;j<liste.length;j++){
const b=liste[j],dx=b.x-a.x,dy=b.y-a.y,min=a.rayon+b.rayon;
if(Math.abs(dx)>min||Math.abs(dy)>min)continue;
let d=Math.hypot(dx,dy);
if(d>=min)continue;
let ux,uy;
if(d<0.01&&(a.camp==='Z'||b.camp==='Z')){ux=1;uy=0;d=0.01;}
else if(d<0.01){ux=Math.random()-.5;uy=Math.random()-.5;d=0.01;const n=Math.hypot(ux,uy);ux/=n;uy/=n;}
else{ux=dx/d;uy=dy/d;}
const p=(min-d)/2*k;
const ax=a.x-ux*p,ay=a.y-uy*p,bx=b.x+ux*p,by=b.y+uy*p;
if(a.def.aerien||libre(ax,ay)){a.x=ax;a.y=ay;}
if(b.def.aerien||libre(bx,by)){b.x=bx;b.y=by;}
}
}
}
for(const u of sol){
if(libre(u.x,u.y))continue;
const p=plusProcheLibre(Math.floor(u.x/TUILE),Math.floor(u.y/TUILE));
if(!p)continue;
const tx=(p[0]+.5)*TUILE,ty=(p[1]+.5)*TUILE,d=Math.hypot(tx-u.x,ty-u.y),v=160*dt;
if(d<=v){u.x=tx;u.y=ty;}else{u.x+=(tx-u.x)/d*v;u.y+=(ty-u.y)/d*v;}
}
}
function verifierEliminations(){
for(const id of campsEnJeu()){
const C=camps[id];
if(C.elimine||ents.some(e=>e.camp===id&&e.est==='batiment'&&!e.mort&&!estGalerie(e)&&!estAnnexe(e)))continue;
C.elimine=true;C.elimineT=temps;
for(const g of ents)if(g.camp===id&&!g.mort&&estGalerie(g))tuer(g,null);
rendreExtracteursNeutres(id);
rendreImmeublesNeutres(id);
if(connexions!==null)retirerConnexions(id);
const mourir=REGLES.mortALElimination&&!MISSION?ents.filter(u=>u.est==='unite'&&u.camp===id&&!u.mort):[];
for(const u of mourir)if(!u.mort)tuer(u,null,true);
const suite=mourir.length?v=>id===v?' Vos unités sont détruites.':' Ses unités sont détruites.':()=>'';
notifier('tous',v=>({texte:(id===v?'Votre camp':'Le camp '+nomCamp(id)+' ('+faction(id).nom+(camps[id].equipe?', équipe '+camps[id].equipe:'')+')')+' est éliminé.'+suite(v),
genre:id===v||allies(id,v)?'alerte':'succes'}));
}
}
function sortDesCamps(){
const r={};
for(const id of campsEnJeu()){const C=camps[id];r[id]={faction:C.faction,equipe:equipeDe(id),ia:!!C.ia,elimine:!!C.elimine,t:C.elimine?Math.round(C.elimineT):null};}
return r;
}
function tableauCamps(victoire,vue){
vue=vue||campJoueur;
const sansVainqueur=modeReseau!==null&&guerreHostile();
const lignes=campsEnJeu().map(id=>{
const C=camps[id],coul=couleurCamp(id)||faction(id).couleur;
const etat=C.elimine?'éliminé à '+enMinSec(C.elimineT):(equipeDe(id)===equipeDe(vue)?(victoire?'vainqueur':'vaincu'):(victoire?'vaincu':sansVainqueur?'encore debout':'vainqueur'));
return `<tr><td><span style="display:inline-block;width:11px;height:11px;border-radius:2px;background:${echapper(coul)};margin-right:6px"></span>${echapper(nomCamp(id))}${id === vue ? ' (vous)' : ''}${pseudosEnLigne[id] ? ' · ' + echapper(camps[id].ia ? 'ordinateur (' + pseudosEnLigne[id] + ' parti)' : pseudosEnLigne[id]) : ''}</td>
      <td>${echapper(faction(id).nom)}</td><td>équipe ${echapper(equipeDe(id))}</td><td><b>${etat}</b></td></tr>`;
}).join('');
return `<table>${lignes}</table>`;
}
function issuePourCamp(camp){
const batsJ=enVie(camp);
const batsI=campsEnJeu().some(id=>enVie(id)&&equipeDe(id)!==equipeDe(camp));
const finX=finInvasion(batsJ,batsI,camp);
if(finX===null)return null;
const finH=finHostile(camp);
if(finH===null)return null;
if(finH)return{victoire:finH.victoire,texte:finH.texte,invasion:false};
if(!finX&&batsJ&&batsI)return null;
const victoire=finX?finX.victoire:!batsI,F=faction(camp);
return{victoire,texte:finX?finX.texte:(victoire?F.victoire:F.defaite),invasion:!!finX};
}
function verifierFin(){
if(window.MODE_DEMO)return;
if(roleMonde!=='invite')verifierEliminations();
if(mondeMuet)return;
if(modeReseau==='hote'||modeReseau==='invite'){verifierFinEnLigne();return;}
if(roleMonde==='invite'&&!eliminationsStables())return;
const issue=issuePourCamp(campLocal());
if(!issue)return;
partieFinie=true;
const victoire=issue.victoire,recit=issue.texte;
const S=statsDe(campLocal());
issuePartie={victoire,alliance,t:temps,camps:sortDesCamps()};
if(window.R3D&&typeof R3D.assombrir==='function'&&(!issue.invasion||issue.victoire)){try{R3D.assombrir(0);}catch(err){}}
el('finContenu').innerHTML=`<h1 style="color:${victoire ? '#6fd67c' : '#ff7a5c'}">${victoire ? 'VICTOIRE' : 'DÉFAITE'}</h1>
    <p class="recit">${recit}</p>
    ${campsEnJeu().length > 2 || couleurCamp(campLocal()) ? tableauCamps(victoire, campLocal()) : ''}
    <table><tr><td>Durée</td><td><b>${enMinSec(temps)}</b></td></tr>
    <tr><td>Unités produites</td><td><b>${echapper(S.produites)}</b></td></tr>
    <tr><td>Pertes (unités et bâtiments)</td><td><b>${echapper(S.perdues)}</b></td></tr>
    <tr><td>Ennemis détruits (unités et bâtiments)</td><td><b>${echapper(S.detruites)}</b></td></tr></table>
    <button class="grand" onclick="location.href=location.pathname">Retour au menu</button>`;
el('fin').classList.remove('cache');
jouerMusique(victoire?'victoire':'defaite');
}
function boucle(ts){
const brut=dernierTs?(ts-dernierTs)/1000:0;
dernierTs=ts;
const dt=Math.min(0.05,brut);
if(enJeu&&!partieFinie&&!surprise.gel)groupeTic(performance.now());
if(enJeu&&modeReseau){
boucleReseau(dt,brut,ts);
}else if(enJeu&&surprise.etat==='cinematique'){
avancerCinematique(Math.min(0.1,brut));
}else if(enJeu){
if(!enPause&&!partieFinie)miseAJour(dt);
deplacerCamera(Math.min(0.05,brut));
dessiner(enPause||partieFinie?0:dt);
if(interfaceAJour||ts-interfaceT>=100||ts<interfaceT){
interfaceAJour=false;interfaceT=ts;
majBarre();
majPanneau();
majFabrique();
majFenetreDefense();
majEncartLien();
majEncartTreve();
majFenetreIA();
}
if(MISSION){
majRadio();
if(Math.floor(ts/500)!==Math.floor((ts-brut*1000)/500))majObjectifsDOM(false);
verifierDebriefing();
}
}else if(window.R3D&&R3D.pret){
if(animationMenu){
R3D.vue.x=LARG/2+Math.sin(ts/9000)*500;R3D.vue.y=1250;
R3D.majCamera();R3D.Batiments.sync(ents,noeuds,ts/1000,dt);R3D.rendre(ts/1000,dt);
menuFixeN=0;
}else if(menuFixeN<3||ts-menuFixeT>1000||ts<menuFixeT){
menuFixeN++;menuFixeT=ts;
R3D.vue.x=LARG/2;R3D.vue.y=1250;
R3D.majCamera();R3D.Batiments.sync(ents,noeuds,0,0);R3D.rendre(0,0);
}
if(!briefingPret)activerCommencer();
}
majMusique(Math.min(0.25,brut));
majSuspensionVignettes(ts);
majAffichagePerf(ts,brut);
requestAnimationFrame(boucle);
}
let interfaceT=-1e9,interfaceAJour=true;
for(const t of['pointerdown','pointerup','keydown','wheel'])addEventListener(t,()=>{interfaceAJour=true;},{capture:true,passive:true});
document.addEventListener('visibilitychange',()=>{dernierTs=0;interfaceAJour=true;});
const SEUIL_BATAILLE=40;
let vignettesSuspendues=null,chargementFinT=null,batailleT=-1e9;
function suspendreVignettes(oui){
if(vignettesSuspendues===oui)return;
vignettesSuspendues=oui;
try{if(window.R3D&&R3D.Vignettes&&typeof R3D.Vignettes.suspendre==='function')R3D.Vignettes.suspendre(oui);}
catch(err){console.warn('[R3D.Vignettes] suspendre :',err);}
}
function majSuspensionVignettes(ts){
if(chargementFinT===null&&window.R3D&&R3D.pret)chargementFinT=ts+1500;
if(lancementEnCours){suspendreVignettes(false);return;}
if(enJeu&&projectiles.length+effets.length>=SEUIL_BATAILLE)batailleT=ts;
const charge=chargementFinT===null||ts<chargementFinT;
const cine=enJeu&&surprise.etat==='cinematique';
suspendreVignettes(charge||cine||(enJeu&&ts-batailleT<3000));
}
function prechaufferRendu(){
if(!window.R3D||typeof R3D.prechauffer!=='function')return;
const t=performance.now();
try{R3D.prechauffer();}catch(err){console.warn('[R3D] préchauffage impossible :',err);}
dureePrechauffage=Math.round(performance.now()-t);
}
let dureePrechauffage=null;
const ATTENTE_VIGNETTES_MS=2000;
const mesuresLancement={attenteVignettesMs:null,vignettesRestantes:null,preparationMs:null,prechauffageMs:null};
let lancementEnCours=false;
function auTourSuivant(fn){
let fait=false;
const go=()=>{if(!fait){fait=true;fn();}};
requestAnimationFrame(()=>setTimeout(go,0));
setTimeout(go,60);
}
function preparerLancement(bouton,demarrage){
if(lancementEnCours)return;
lancementEnCours=true;
const texte=bouton?bouton.textContent:'';
if(bouton){bouton.disabled=true;bouton.textContent='Préparation des effets…';}
majOnglets();
const V=window.R3D&&R3D.Vignettes;
const fini=()=>{try{return!V||typeof V.termine!=='function'||V.termine();}catch(err){return true;}};
suspendreVignettes(false);
prevoirVignettesHostile();
try{if(V&&V.accelerer)V.accelerer(true);}catch(err){}
const t0=performance.now();
const attendre=()=>{
if(!fini()&&performance.now()-t0<ATTENTE_VIGNETTES_MS){setTimeout(attendre,30);return;}
try{if(V&&V.accelerer)V.accelerer(false);}catch(err){}
mesuresLancement.attenteVignettesMs=Math.round(performance.now()-t0);
try{mesuresLancement.vignettesRestantes=V&&V.etat?V.etat().enFile:null;}catch(err){}
auTourSuivant(()=>{
try{demarrage();preparerRenduPartie();}
finally{
lancementEnCours=false;
if(bouton){bouton.disabled=false;bouton.textContent=texte;}
majOnglets();
}
});
};
auTourSuivant(attendre);
}
function preparerRenduPartie(){
if(!enJeu||!window.R3D)return;
const t=performance.now();
try{if(R3D.Unites&&typeof R3D.Unites.preparerCamps==='function')R3D.Unites.preparerCamps();}
catch(err){console.warn('[R3D.Unites] preparerCamps :',err);}
mesuresLancement.preparationMs=Math.round(performance.now()-t);
prechaufferRendu();
mesuresLancement.prechauffageMs=dureePrechauffage;
}
function changerQualiteMenu(q){
const n=el('etatQualite'),s=el('qualite');
if(n)n.textContent='Préparation des effets…';
if(s)s.disabled=true;
auTourSuivant(()=>{
try{appliquerQualite(q,true);}
finally{if(n)n.textContent='';if(s){s.disabled=false;s.value=qualiteGraphique;}}
});
}
const CLE_ADAPTATIF='frontDeSel.resolutionAdaptative';
let resolutionAdaptative=false;
try{resolutionAdaptative=localStorage.getItem(CLE_ADAPTATIF)==='oui';}catch(err){}
function reglerAdaptatif(oui,memoriser){
resolutionAdaptative=!!oui;
if(memoriser){try{localStorage.setItem(CLE_ADAPTATIF,oui?'oui':'non');}catch(err){}}
if(window.R3D)R3D.adaptatif=resolutionAdaptative;
}
const CLE_PERF='frontDeSel.afficherPerf';
let afficherPerf=false;
try{afficherPerf=localStorage.getItem(CLE_PERF)==='oui';}catch(err){}
const compteurPerf={t0:0,images:0,msLisse:0};
function reglerAffichagePerf(oui,memoriser){
afficherPerf=!!oui;
if(memoriser){try{localStorage.setItem(CLE_PERF,oui?'oui':'non');}catch(err){}}
const c=el('perfCase');if(c)c.checked=afficherPerf;
const p=el('perfAff');if(p)p.classList.toggle('cache',!afficherPerf);
compteurPerf.t0=0;
}
function majAffichagePerf(ts,brut){
if(!afficherPerf)return;
const C=compteurPerf;
C.images++;
if(brut>0)C.msLisse=C.msLisse?C.msLisse*0.9+brut*1000*0.1:brut*1000;
if(!C.t0){C.t0=ts;C.images=0;return;}
if(ts-C.t0<250)return;
const ips=C.images*1000/(ts-C.t0);
C.t0=ts;C.images=0;
let P=null;
try{if(window.R3D&&typeof R3D.perf==='function')P=R3D.perf();}catch(err){P=null;}
const info=window.R3D&&R3D.renderer&&R3D.renderer.info?R3D.renderer.info.render:null;
const ms=P&&isFinite(P.ms)?P.ms:C.msLisse;
const appels=P&&isFinite(P.appels)?P.appels:info?info.calls:null;
const tri=P&&isFinite(P.triangles)?P.triangles:info?info.triangles:null;
const ech=P&&isFinite(P.echelle)?P.echelle:(window.R3D&&R3D.renderer?R3D.renderer.getPixelRatio():null);
const cv3=window.R3D&&R3D.renderer?R3D.renderer.domElement:null;
const lignes=[Math.round(ips)+' images/s · '+ms.toFixed(1)+' ms',
'appels : '+(appels==null?'?':appels)+' · triangles : '+(tri==null?'?':(tri>=1e6?(tri/1e6).toFixed(2)+' M':Math.round(tri/1000)+' k')),
'résolution : '+(ech==null?'?':'×'+ech.toFixed(2))+(cv3?' ('+cv3.width+'×'+cv3.height+')':'')+' · '+qualiteGraphique];
if(modeReseau==='hote'||modeReseau==='invite')lignes.push(...lignesPerfReseau());
ecrireTexte(el('perfAff'),lignes.join('\n'));
}
const TEXTE_COMMANDES=`
 <b>Clic gauche</b> : sélectionner · <b>glisser</b> : sélection multiple<br>
 <b>Double-clic</b> : toutes les unités du même type à l’écran<br>
 <b>Maj + clic</b> : ajouter / retirer de la sélection<br>
 <b>Clic droit</b> : se déplacer, attaquer ; collecteurs sur un champ de minerai : y récolter ;
 ouvriers sur un bâtiment entamé : le réparer<br>
 <b>Barre de construction</b> (en bas, à droite) : onglets Bâtiments, Infanterie, Véhicules, Aviation.
 Clic : construire ou mettre en file (l’ouvrier libre ou le bâtiment le moins chargé s’en charge) ·
 clic droit : retirer de la file · survol : fiche détaillée · <b>F1 à F4</b> : changer d’onglet ·
 onglet <b>IA</b> (option « Bâtiments d’IA » cochée) : à la souris seulement<br>
 <b>Fenêtre « IA »</b> (à gauche, même option) : ce qui est en cours, et les attaques et défenses de modèle, sans passer par le
 laboratoire · clic sur son titre : la replier<br>
 <b>Réparateurs</b> (mécano, infirmier, atelier, dépanneuse) : clic droit sur un allié blessé pour le soigner ;
 sans ordre, ils soignent seuls les blessés proches<br>
 <b>Ouvriers</b> : clic droit sur une pompe à pétrole neutre ou ennemie (grandes cartes) : la capturer, en restant 10 s à côté ;
 il rapporte ensuite 10 réserves toutes les 5 s<br>
 <b>Fantassins de combat</b> : clic droit sur un immeuble vide ou à vous (grande carte) : y entrer, 5 au plus ; ils tirent
 des fenêtres et l’immeuble encaisse à leur place · fiche de l’immeuble : « Faire sortir »<br>
 <b>Clic droit</b> avec un bâtiment sélectionné : point de ralliement<br>
 <b>A</b> puis clic : attaque-déplacement · <b>S</b> : arrêt (avions : retour à l’aéroport)<br>
 <b>Pavé numérique, 0 à 9</b> : tenir la touche 2 secondes pour créer un groupe · appui court : le rappeler<br>
 <b>Viseur rouge</b> : un clic droit à cet endroit donne l’ordre d’attaquer<br>
 <b>Flèches</b>, ou <b>curseur contre un bord</b> de la fenêtre (diagonales comprises) : déplacer la vue ;
 option « Défilement au bord » du menu ou de la fenêtre Commandes<br>
 <b>Molette</b>, <b>+</b> / <b>−</b> ou <b>Page préc.</b> / <b>Page suiv.</b> : zoom (maintenir la touche)<br>
 <b>Minicarte</b> : clic pour s’y rendre, clic droit pour y envoyer la sélection<br>
 <b>H</b> : revenir au QG · <b>Espace</b> : aller à la dernière alerte<br>
 <b>P</b> : pause · <b>Échap</b> ou clic droit : annuler<br>
 <b>Maj</b> en plaçant un bâtiment : en placer plusieurs<br>
 <b>M</b> : musique · <b>O</b> : replier les objectifs (mission) · <b>F8</b> : afficher les performances<br>
 <b>Avions</b> : clic droit au sol : point d’attente, ils y tournent en cercle ·
 clic droit sur un ennemi : passes d’attaque · <b>S</b> : retour à l’aéroport<br>
 <b>Escarmouche</b> : détruire tous les bâtiments adverses.`;
function doterCollecteurs(camp,qg){
if(!qg||!camps[camp]||!noeuds.some(n=>n.reste>0))return[];
const res=[];
for(let k=0;k<2;k++){
const p=positionSortie(qg);
const u=creerUnite('collecteur',camp,p.x+(k?34:-34),p.y+10);
const n=champPour(u);if(n)u.ordre=ordreRecolte(n);
res.push(u);
}
return res;
}
const EQUIPES=['A','B','C','D'];
const EQUIPES_SOLO=['A','B','C','D','E','F','G','H'];
const POP_PAR_CAMPS={2:60,3:40,4:30,5:30,6:30,7:30,8:30};
function configurationDuel(facJ){
const f=FACTIONS[facJ]&&facJ!=='neutre'&&facJ!=='aliens'?facJ:'halden';
return[{id:'J',faction:f,equipe:'A',ia:false},{id:'I',faction:f==='halden'?'karsk':'halden',equipe:'B',ia:true}];
}
function problemeConfiguration(liste,nbEmplacements){
if(!Array.isArray(liste)||liste.length<2)return 'Il faut au moins deux camps.';
if(liste.length>CAMPS_JOUEURS.length)return 'Huit camps au plus.';
if(!liste[0]||liste[0].id!=='J'||liste[0].ia)return 'Le premier camp doit être le joueur (J).';
const ids=new Set();
for(const k of liste){
if(!k||!CAMPS_JOUEURS.includes(k.id)||ids.has(k.id))return 'Camp invalide : '+(k&&k.id);
ids.add(k.id);
if(k.faction!=='halden'&&k.faction!=='karsk')return 'Faction invalide pour '+k.id+'.';
if(!EQUIPES_SOLO.includes(k.equipe))return 'Équipe invalide pour '+k.id+'.';
}
if(!liste.some(k=>k.equipe!==liste[0].equipe))return 'Aucun ennemi : mettez au moins un camp dans une autre équipe.';
if(nbEmplacements!=null&&liste.length>nbEmplacements)return 'Cette carte n’a que '+nbEmplacements+' emplacements de départ.';
return null;
}
function repartirEmplacements(liste,empl){
const n=liste.length;
if(empl.length<n)return null;
if(n===2)return[0,1];
const P=empl.map(b=>({x:(b.c+1.5)*TUILE,y:(b.r+1.5)*TUILE}));
let best=null,bs=-Infinity;
const choix=[];
const essayer=()=>{
if(choix.length===n){
let s=0;
for(let i=0;i<n;i++)for(let j=i+1;j<n;j++){
const d=Math.hypot(P[choix[i]].x-P[choix[j]].x,P[choix[i]].y-P[choix[j]].y);
s+=liste[i].equipe===liste[j].equipe?-d:d;
}
if(s>bs+1e-6){bs=s;best=choix.slice();}
return;
}
for(let k=0;k<empl.length;k++)if(!choix.includes(k)){choix.push(k);essayer();choix.pop();}
};
essayer();
return best;
}
function demarrer(facJ,config,options){
appliquerChargeCollecteurs(chargeCollecteurs);
const diff=DIFFICULTES[difficulte];
const empl=emplacementsCarte(CARTE);
let liste=Array.isArray(config)?config:configurationDuel(facJ);
const pb=problemeConfiguration(liste,Math.max(2,empl.length));
if(pb){console.warn('[Escarmouche] configuration refusée ('+pb+') : duel classique.');liste=configurationDuel(liste&&liste[0]?liste[0].faction:facJ);}
camps={};
reinitialiserIA();
reinitialiserBrouillard();
secoursCamps=new Set();secoursT=0;
campJoueur=options&&options.campLocal&&liste.some(k=>k.id===options.campLocal)?options.campLocal:'J';
liste.forEach((k,i)=>{
camps[k.id]={id:k.id,faction:k.faction,equipe:k.equipe,couleur:k.couleur||COULEURS_CAMPS[k.id],ia:!!k.ia,
elimine:false,elimineT:null,emplacement:null,reserves:reservesDepart,points:0,recharges:{}};
pouvoirsActifs[k.id]=true;
if(k.ia){
const E=etatIA(k.id);
if(k.niveau&&DIFFICULTES[k.niveau])E.niveau=k.niveau;
const dk=DIFFICULTES[E.niveau]||diff;
E.revenu=dk.revenu;E.premiereVague=dk.premiereVague;E.vague=dk.vague;E.frappeT=0;
E.t=Math.max(0,(i-1)*0.2);
}
});
camps.N={id:'N',faction:'neutre',reserves:0,points:0,recharges:{}};
camps.X={id:'X',faction:'aliens',reserves:0,points:0,recharges:{}};
arretsCalculVus={};generationsVues={};
const iaPartie=options&&options.enLigne===true?(!MISSION&&!window.MODE_DEMO&&calculEnLigne===true):calculActif();
if(iaPartie)for(const k of liste){camps[k.id].donnees=0;camps[k.id].generation=0;}
popMax=POP_PAR_CAMPS[liste.length]||60;
if(!CARTE.bases)avertirCarte('pas de bases d’escarmouche : emplacements par défaut.');
const rep=empl.length>=liste.length?repartirEmplacements(liste,empl):null;
const departs=liste.map((k,i)=>{
const base=rep?empl[rep[i]]:(i===0?basesCarte.J:basesCarte.I);
camps[k.id].emplacement=rep?rep[i]:i;
basesCarte[k.id]=base;
return[k.id,base];
});
for(const[camp,base]of departs){
const F=faction(camp),qg=creerBatiment('qg',camp,base.c,base.r,true);
for(let k=0;k<3;k++){
const p=positionSortie(qg);
creerUnite(F.ouvrier,camp,p.x+(k-1)*18,p.y);
}
doterCollecteurs(camp,qg);
const fant=F.production.caserne[0];
for(let k=0;k<3;k++){const p=positionSortie(qg);creerUnite(fant,camp,p.x+(k-1)*20,p.y+40);}
}
if(!MISSION&&!window.MODE_DEMO)poserExtracteurs(CARTE);
if(!MISSION&&!window.MODE_DEMO)poserImmeubles(CARTE);
statsCamps={};
el('menu').classList.add('cache');
for(const id of['barre','panneau','mini'])el(id).classList.remove('cache');
el('bAbandon').textContent='Quitter';
construireBarrePouvoirs();
R3D.vue.distance=820;
const q=ents.find(b=>b.camp===campJoueur&&b.type==='qg');centrerSur(q.x,q.y+120);
enJeu=true;
if(liste.length<=2)message(CARTE.nom+'. Tenez les champs de minerai et détruisez la base adverse.','succes');
else{
const n=liste.filter(k=>k.equipe!==liste[0].equipe).length,a=liste.length-1-n;
message(CARTE.nom+'. '+liste.length+' camps : '+n+' adversaire'+(n>1?'s':'')+(a?', '+a+' allié'+(a>1?'s':''):'')+
'. Détruisez toutes les bases adverses.','succes');
}
if(modeReseau===null){const mb=messageBrouillard();if(mb)message(mb,'info');}
construireBandeauCamps();
jouerMusique('calme');
if(!window.MODE_DEMO)preparerSurprises();
}
const VUES_DEMO={
combat:{x:1600,y:1000,d:700},baseJ:{x:560,y:1000,d:760},baseI:{x:2640,y:1000,d:760},
usine:{x:1600,y:1700,d:650},cote:{x:900,y:1800,d:900},unites:{x:1600,y:780,d:420},large:{x:1600,y:1100,d:1700},
defenses:{x:1600,y:1380,d:520},aeroport:{x:800,y:900,d:470},aeroportI:{x:2440,y:900,d:470},
aliens:{x:1600,y:230,d:1250},
};
function demoVue(nom){const v=VUES_DEMO[nom]||VUES_DEMO.combat;R3D.vue.x=v.x;R3D.vue.y=v.y;R3D.vue.distance=v.d;R3D.majCamera();}
function lancerDemo(){
window.MODE_DEMO=true;
difficulte='normal';
demarrer('halden');
ia.active=false;
camps[campJoueur].reserves=camps.I.reserves=99999;camps[campJoueur].points=camps.I.points=30;
const bJ=[['caserne',14,19],['usine',14,26],['relais',9,19],['caserne',5,28]];
const bI=[['caserne',64,19],['usine',63,26],['depot',69,19],['depot',73,28]];
for(const[t,c,r]of bJ)creerBatiment(t,'J',c,r,true);
for(const[t,c,r]of bI)creerBatiment(t,'I',c,r,true);
const chJ=creerBatiment('caserne','J',5,14,false);chJ.progres=0.45;
const chI=creerBatiment('usine','I',70,32,false);chI.progres=0.7;
for(const ch of[chJ,chI])ch.pv=ch.pvMax*(0.1+0.9*ch.progres);
const uJ=ents.find(b=>b.camp===campJoueur&&b.type==='usine');uJ.file=['bastion'];uJ.prodT=5;
creerBatiment('tourelle','J',37,33,true);creerBatiment('bunker','I',42,33,true);
creerBatiment('batterie','J',39,33,true);creerBatiment('batterie','I',44,33,true);
creerBatiment('station','N',36,36,true);creerBatiment('entrepot','N',42,36,true);
for(let k=0;k<2;k++){const u=creerUnite('convoi','N',1560+k*60,1300);u.angle=0;}
const aviation=[['J',18,20,['f15','f35'],'rafale',800,640],['I',59,20,['rafale','f15'],'f35',2440,640]];
for(const[camp,c,r,auSol,enLAir,ax,ay]of aviation){
const a=creerBatiment('aeroport',camp,c,r,true);
auSol.forEach((t,i)=>stationnerAvion(creerUnite(t,camp,a.x,a.y),a,i));
const u=creerUnite(enLAir,camp,ax,ay);
u.base=a;u.place=2;
}
const tous=[['technicien','operateur','javelot','traqueur','mecano','frelon'],['collecteur','lynx','faucheur','bastion','rempart','atelier','busard'],
['sapeur','conscrit','grenadier','guetteur','infirmier','taon'],['collecteur','ours','grele','sentinelle','depanneuse','vautour']];
tous.forEach((rangee,j)=>rangee.forEach((t,i)=>{
const camp=j<2?'J':'I';
const u=creerUnite(t,camp,1440+i*80,660+j*65);
u.angle=u.angleT=camp===campJoueur?0:Math.PI;
if(u.def.collecteur){u.charge=u.def.capacite*0.6;u.recolteT=0;u.gare=true;}
}));
const groupeJ=['bastion','bastion','lynx','lynx','faucheur','faucheur','operateur','operateur','operateur','operateur'];
const groupeI=['ours','ours','grele','sentinelle','conscrit','conscrit','conscrit','conscrit','conscrit','conscrit'];
groupeJ.forEach((t,i)=>{const u=creerUnite(t,'J',1420+(i%3)*40,950+Math.floor(i/3)*40);u.ordre={type:'attaqueDeplacement',x:1800,y:1000};});
groupeI.forEach((t,i)=>{const u=creerUnite(t,'I',1790+(i%3)*40,950+Math.floor(i/3)*40);u.ordre={type:'attaqueDeplacement',x:1400,y:1000};});
selectionner(ents.filter(u=>u.camp===campJoueur&&u.type==='bastion'));
const vm=creerUnite('vaisseauMere','X',1600,120);
Object.assign(vm,{demo:true,alt:UNITES.vaisseauMere.alt,angle:0.3,bouclier:6000,bouclierMax:6000,charge:0,cibleRayon:null});
for(let k=0;k<5;k++){const d=creerUnite('dard','X',1480+k*60,380-Math.abs(k-2)*25);d.angle=d.angleT=Math.PI/2;d.demo=true;}
for(let k=0;k<3;k++){const p=pointLibre(1500+k*100,340);const r=creerUnite('rodeur','X',p.x,p.y);r.angle=r.angleT=Math.PI/2;r.demo=true;}
for(const[x,y]of[[1550,1080],[1680,930],[1620,1150]])brulure(x,y,30);
demoVue('combat');
preparerRenduPartie();
if(/pause/.test(location.search))basculerPause();
}
const VERSION_FICHIERS=((document.currentScript&& /[?&]v=([^&#]+)/.exec(document.currentScript.src))||[])[1]||'';
{const v=document.getElementById('versionJeu');if(v&&VERSION_FICHIERS){v.textContent='version '+VERSION_FICHIERS;v.parentNode.setAttribute('aria-label',v.parentNode.getAttribute('aria-label')+', version '+VERSION_FICHIERS);}}
function chargerScriptMission(id,suite){
const s=document.createElement('script');
s.src='campagnes/'+id+'.js'+(VERSION_FICHIERS?'?v='+encodeURIComponent(VERSION_FICHIERS):'');
s.onload=suite;
s.onerror=suite;
document.head.appendChild(s);
}
function erreurMission(texte){
console.warn('[Missions] '+texte);
MISSION=null;
return texte;
}
function lancement(){
el('texteCommandes').innerHTML=TEXTE_COMMANDES;
el('texteCommandes2').innerHTML=TEXTE_COMMANDES;
el('bPause').onclick=()=>ordonner({type:'pause'});
{const s=el('choixDifficulte');if(s)s.onchange=()=>{changerDifficulte(s.value);s.blur();};}
el('bAide').onclick=()=>{if(!enPause)ordonner({type:'pause',oui:true});el('aide').classList.remove('cache');};
el('bFermerAide').onclick=()=>{el('aide').classList.add('cache');if(enPause)ordonner({type:'pause',oui:false});};
el('bAbandon').onclick=abandonner;
if(typeof Sauvegarde!=='undefined')Sauvegarde.initInterface();
el('objTete').onclick=basculerObjectifs;
el('radio').onclick=()=>{MS.radio.finT=temps;};
for(const id of['bMusique','bMusiqueMenu'])el(id).onclick=basculerMusique;
for(const id of['volMusique','volMusiqueMenu'])el(id).oninput=ev=>reglerVolume(ev.target.value/100);
majBoutonsMusique();
const params=new URLSearchParams(location.search);
if(DIFFICULTES[params.get('diff')])difficulte=params.get('diff');
el('difficulte').value=difficulte;
el('difficulte').onchange=()=>{difficulte=el('difficulte').value;majNiveaux();majResumeEscarmouche();};
initInterfaceSurprises(params);
initInterfaceGaleries(params);
initInterfaceReserves(params);
if(QUALITES.includes(params.get('qualite')))qualiteGraphique=params.get('qualite');
const listeQualite=el('qualite');
if(listeQualite){listeQualite.value=qualiteGraphique;listeQualite.onchange=()=>changerQualiteMenu(listeQualite.value);}
{const c=el('animationMenu');if(c){c.checked=animationMenu;c.onchange=()=>reglerAnimationMenu(c.checked);}el('menu').classList.toggle('decor',animationMenu);}
const casesBord=['defilementBord','defilementBord2'].map(el).filter(Boolean);
for(const c of casesBord){
c.checked=defilementBord;
c.onchange=()=>{reglerDefilementBord(c.checked);for(const d of casesBord)d.checked=defilementBord;};
}
const caseAdapt=el('resAdaptative');
if(caseAdapt){caseAdapt.checked=resolutionAdaptative;caseAdapt.onchange=()=>reglerAdaptatif(caseAdapt.checked,true);}
const casePerf=el('perfCase');
if(casePerf)casePerf.onchange=()=>reglerAffichagePerf(casePerf.checked,true);
reglerAffichagePerf(afficherPerf,false);
if(typeof THREE==='undefined'||!window.R3D||!R3D.init||!R3D.Unites||!R3D.Batiments||!R3D.Effets){
el('menu').classList.add('cache');
el('erreur3d').classList.remove('cache');
return;
}
const idMission=params.get('mission');
if(idMission&& /^[a-z0-9_-]+$/i.test(idMission)&&(typeof MISSIONS==='undefined'||!MISSIONS[idMission])){
if(typeof enregistrerMission==='function'){chargerScriptMission(idMission,()=>suiteLancement(params));return;}
}
suiteLancement(params);
}
function retirerParametreEcran(){
try{const p=new URLSearchParams(location.search);p.delete('ecran');history.replaceState(null,'',location.pathname+'?'+p.toString());}catch(err){}
}
function initOptionsEscarmouche(){
const zone=el('optionsEscarmouche'),x=el('explOption');
const montrer=ev=>{
const l=ev.target.closest&&ev.target.closest('label'),d=l&&l.querySelector('.expl');
if(!d){x.hidden=true;return;}
const c=d.cloneNode(true);for(const h of c.querySelectorAll('[hidden]'))h.remove();
x.textContent=c.textContent;x.hidden=false;
};
zone.addEventListener('mouseover',montrer);zone.addEventListener('focusin',montrer);
zone.addEventListener('mouseleave',()=>{x.hidden=true;});zone.addEventListener('focusout',()=>{x.hidden=true;});
el('ecranEscarmouche').addEventListener('change',majResumeEscarmouche);
}
function suiteLancement(params){
const idMission=params.get('mission');
let probleme=null;
if(idMission){
const M=typeof MISSIONS!=='undefined'?MISSIONS[idMission]:null;
if(!M)probleme=erreurMission('mission introuvable : « '+idMission+' ».');
else if(!M.carte||typeof M.carte!=='object')probleme=erreurMission('la mission « '+idMission+' » n’a pas de carte.');
else MISSION=M;
}
const idCarte=params.get('carte');
const carte=MISSION?MISSION.carte:(typeof CARTES!=='undefined'&&((idCarte&&Object.prototype.hasOwnProperty.call(CARTES,idCarte)&&CARTES[idCarte])||CARTES.portCalmes));
if(!carte){el('menu').classList.add('cache');el('erreur3d').classList.remove('cache');console.warn('[Carte] cartes.js absent.');return;}
const evit=[];
if(MISSION)for(const camp of CAMPS_VALIDES)for(const e of listeOuVide((MISSION.depart||{})[camp])){
if(!e)continue;
if(BATIMENTS[e.type]&&e.c!=null){const t=BATIMENTS[e.type].taille;evit.push({x:(e.c+t/2)*TUILE,y:(e.r+t/2)*TUILE,r:t*TUILE/2+110});}
else if(isFinite(e.x)&&isFinite(e.y))evit.push({x:e.x,y:e.y,r:110});
}
try{chargerCarte(carte,evit);}
catch(err){console.warn('[Carte] erreur au chargement, retour à Port-Calmes :',err);MISSION=null;chargerCarte(CARTES.portCalmes);}
camps.N={id:'N',faction:'neutre',reserves:0,points:0,recharges:{}};
dessinerFondMinicarte();
R3D.init(cv);
R3D.Unites.init();
R3D.Batiments.init();
R3D.Effets.init();
try{if(R3D.Aliens&&R3D.Aliens.init)R3D.Aliens.init();}
catch(err){console.warn('[R3D.Aliens] initialisation impossible, module ignoré :',err);R3D.Aliens=null;}
suspendreVignettes(true);
try{if(R3D.Vignettes&&R3D.Vignettes.init&&!vignettesInit){vignettesInit=true;R3D.Vignettes.init();}}
catch(err){console.warn('[R3D.Vignettes] initialisation impossible, pictogrammes à la place :',err);R3D.Vignettes=null;}
if(vignettesSuspendues){vignettesSuspendues=null;suspendreVignettes(true);}
appliquerQualite(qualiteGraphique,false);
redimensionner();
reglerAdaptatif(resolutionAdaptative,false);
prechaufferRendu();
const bLancer=el('bLancerEscarmouche');if(bLancer)bLancer.onclick=()=>preparerLancement(bLancer,lancerEscarmoucheDepuisEcran);
for(const b of document.querySelectorAll('#onglets .onglet'))b.onclick=()=>ouvrirOnglet(b.dataset.onglet);
initOptionsEscarmouche();
if(/[?&]echo(=|&|$)/.test(location.search)&&!MISSION){el('menu').classList.add('cache');lancerEcho(params);}
else if(/demo/.test(location.search)){el('menu').classList.add('cache');lancerDemo();}
else if(MISSION)afficherBriefing();
else if(params.get('salon'))afficherRejoindre(params);
else if(params.get('reprise')&&typeof Sauvegarde!=='undefined')Sauvegarde.demarrerReprise(params);
else if(params.get('ecran')==='rapide'&&params.get('carte')===CARTE.id){
retirerParametreEcran();afficherEscarmouche();
preparerLancement(el('bLancerEscarmouche'),lancerEscarmoucheDepuisEcran);
}
else if(params.get('ecran')==='ligne')afficherLigne();
else if(params.get('ecran')==='reglages')montrerEcran('ecranReglages');
else if(params.get('ecran')==='parties'&&typeof Sauvegarde!=='undefined')Sauvegarde.ouvrirEcran();
else if(params.get('carte')&&CARTE.id===params.get('carte'))afficherEscarmouche();
else if(params.get('campagne'))afficherCampagne(params.get('campagne'));
else afficherAccueil();
if(probleme){message('Impossible de charger la mission : '+probleme,'alerte');}
requestAnimationFrame(boucle);
}
const RESEAU={
periode:0.1,
retard:0.15,
extrapolationMax:0.25,
ecartEnorme:150,
lissage:0.1,
mineraiT:2,
entitesMax:3000,
reculsMax:3,
tamponMax:50,
eliminationS:1,
eliminationN:5,
margeInterception:0.35,
interceptionsMax:20,
};
const aCle=(o,k)=>typeof k==='string'&&o!=null&&Object.prototype.hasOwnProperty.call(o,k);
const couleurDuCamp=id=>aCle(COULEURS_CAMPS,id)?COULEURS_CAMPS[id]:'#888888';
const entierEntre=(v,a,b)=>Number.isInteger(v)&&v>=a&&v<=b;
const bornerNb=(v,a,b,def)=>typeof v==='number'&&isFinite(v)?Math.max(a,Math.min(b,v)):def;
const nombreOuNul=v=>typeof v==='number'&&isFinite(v)?v:null;
let modeReseau=null;
let salonHote=null,salonInvite=null;
let mondes=null,mondeCourant=null;
const echo={pret:false,piloteExterne:false,apresPasHote:null,apresPasInvite:null,bus:null,erreur:null};
const EFFETS_RESEAU=['trait','eclair','explosion','fumee','marqueur','missile','rayon','chargeSol','bouclier','brulure','intercepteur','abattu'];
const H1_MARQUEUR_GALERIE=255;
const PROJECTILES_RESEAU=['roquette','missileAir','bombe','plasma'];
const COULEURS_TRAIT=['#fff1a8','#bfe9ff','#a8d8ff'];
function tablesReseau(){
if(tablesReseau.t)return tablesReseau.t;
const armes=new Set(['balle','drone','roquette','roquetteAT','plasma','frappe','missileAir','bombe']),roles=new Set(['bazooka']);
for(const D of Object.values(UNITES).concat(Object.values(BATIMENTS))){
for(const A of[D,D.armeAir,D.armeSol])if(A&&typeof A.arme==='string')armes.add(A.arme);
if(typeof D.role==='string')roles.add(D.role);
}
const pouvoirs=new Set();
for(const f of Object.keys(POUVOIRS))for(const P of POUVOIRS[f]||[])if(P&&P.cle)pouvoirs.add(P.cle);
if(!armes.has('missileGalerie'))armes.add('missileGalerie');
const t={unites:Object.keys(UNITES).concat(ANDROIDES,Object.keys(BOMBARDIERS)),batiments:Object.keys(BATIMENTS),camps:['J','I','K','L','N','X','M','O','P','Q','Z'],
pouvoirs:[...pouvoirs].sort(),projectiles:PROJECTILES_RESEAU,armes:[...armes].sort(),effets:EFFETS_RESEAU};
t.batimentsCodec=t.batiments.concat(['extracteur','immeuble','lanceur'],TYPES_CALCUL,['centreIA','usineAndroides','baseFurtive']);
t.armesEffet=[null].concat(t.armes);t.roles=[null].concat([...roles].sort());
t.ensembleArmes=new Set(t.armes);
return(tablesReseau.t=t);
}
function declarerTypesReseau(){
const t=tablesReseau();
Reseau.definirTypes({unites:t.unites,batiments:t.batimentsCodec,camps:t.camps,pouvoirs:t.pouvoirs,projectiles:t.projectiles,armes:t.armes,effets:t.effets,
positionsLarges:Math.max(LARG,HAUT)+MARGE_CARTE>3695});
}
const indiceOu0=(liste,v)=>{const i=liste.indexOf(v==null?null:v);return i<0?0:i;};
const octet=v=>Math.max(0,Math.min(255,Math.round(+v||0)));
function effetVersReseau(f){
const T=tablesReseau();
switch(f.type){
case 'trait':return{type:'trait',x:f.x1,y:f.y1,x2:f.x2,y2:f.y2,h1:f.h1||0,h2:f.h2||0,duree:f.duree,
p1:(indiceOu0(T.armesEffet,f.arme)&127)|(f.largeur>=2.5?128:0),
p2:(indiceOu0(T.roles,f.role)&31)|((indiceOu0(COULEURS_TRAIT,f.couleur)&7)<<5)};
case 'eclair':return{type:'eclair',x:f.x,y:f.y,h1:f.h||0,h2:0,duree:f.duree,p1:indiceOu0(T.armesEffet,f.arme)&127};
case 'explosion':return{type:'explosion',x:f.x,y:f.y,h1:f.h||0,h2:0,duree:f.duree,p1:(f.grande?1:0)|(f.batiment?2:0),p2:octet(f.r)};
case 'missile':if(f.galerie)return{type:'missile',x:f.x,y:f.y,duree:f.duree,x2:f.x0,y2:f.y0,
p1:indiceOu0(T.camps,f.camp)+1,p2:(octet(f.galerie)&15)|(f.lourd?16:0)};
return{type:f.type,x:f.x,y:f.y,duree:f.duree};
case 'fumee':return{type:f.type,x:f.x,y:f.y,duree:f.duree};
case 'marqueur':return{type:'marqueur',x:f.x,y:f.y,duree:f.duree,p1:indiceOu0(T.camps,f.camp),p2:octet(f.r),
h1:f.pouvoir==='galerie'?H1_MARQUEUR_GALERIE:T.pouvoirs.indexOf(f.pouvoir)+1,h2:0};
case 'rayon':return{type:'rayon',x:f.x1,y:f.y1,x2:f.x2,y2:f.y2,h1:f.h1||0,h2:f.h2||0,duree:f.duree,p2:octet(f.largeur)};
case 'chargeSol':return{type:'chargeSol',x:f.x,y:f.y,duree:f.duree,p2:octet(f.rayon)};
case 'bouclier':return{type:'bouclier',x:f.x,y:f.y,h1:f.h||0,h2:0,duree:f.duree};
case 'brulure':return{type:'brulure',x:f.x,y:f.y,duree:0,p1:vueParJoueur()?T.camps.indexOf(f.camp)+1:0,p2:octet(f.r)};
case 'intercepteur':return{type:'intercepteur',x:f.x,y:f.y,x2:f.x0,y2:f.y0,h1:octet((f.h||0)/3),h2:0,duree:f.duree,
p1:indiceOu0(T.camps,f.camp),p2:(f.reussi?1:0)|(f.lourd?2:0)|(f.avion?4:0)};
case 'abattu':return{type:'abattu',x:f.x,y:f.y,duree:0,p1:indiceOu0(T.camps,f.camp)};
}
return null;
}
function effetDepuisReseau(e){
const T=tablesReseau();
switch(e.type){
case 'trait':{
const p={x1:e.x,y1:e.y,h1:e.h1||0,x2:e.x2,y2:e.y2,h2:e.h2||0,duree:e.duree,
couleur:COULEURS_TRAIT[(e.p2>>5)&7]||COULEURS_TRAIT[0],largeur:e.p1&128?3:1.5};
const a=T.armesEffet[e.p1&127],r=T.roles[e.p2&31];
if(a)p.arme=a;if(r)p.role=r;
effet('trait',p);return;
}
case 'eclair':{const p={x:e.x,y:e.y,h:e.h1||0,duree:e.duree};const a=T.armesEffet[e.p1&127];if(a)p.arme=a;effet('eclair',p);return;}
case 'explosion':{const p={x:e.x,y:e.y,h:e.h1||0,r:e.p2,duree:e.duree};if(e.p1&1)p.grande=true;if(e.p1&2)p.batiment=true;effet('explosion',p);return;}
case 'missile':{
const camp=e.p1>=1?T.camps[e.p1-1]:null,rang=e.p2&15,lourd=(e.p2&16)!==0;
if(rang>=1&&rang<=2&&(e.p2&~31)===0&&!(lourd&&rang!==1)&&aCle(camps,camp)&&estNombre(e.x2)&&estNombre(e.y2)){
effet('missile',lourd?{x:e.x,y:e.y,duree:e.duree,camp,galerie:rang,x0:e.x2,y0:e.y2,lourd:true}:{x:e.x,y:e.y,duree:e.duree,camp,galerie:rang,x0:e.x2,y0:e.y2});
return;
}
effet('missile',{x:e.x,y:e.y,duree:e.duree});return;
}
case 'fumee':effet(e.type,{x:e.x,y:e.y,duree:e.duree});return;
case 'marqueur':{
const camp=T.camps[e.p1],C=camps[camp],F=C&&FACTIONS[C.faction];
const pouvoir=e.h1===H1_MARQUEUR_GALERIE?'galerie':T.pouvoirs[(e.h1||0)-1];
effet('marqueur',{x:e.x,y:e.y,camp,r:e.p2,duree:e.duree,couleur:F?F.couleur:'#ffd27a',pouvoir});
return;
}
case 'rayon':effet('rayon',{x1:e.x,y1:e.y,h1:e.h1||0,x2:e.x2,y2:e.y2,h2:e.h2||0,t:temps,duree:e.duree,largeur:e.p2});return;
case 'chargeSol':effet('chargeSol',{x:e.x,y:e.y,rayon:e.p2,t:temps,duree:e.duree});return;
case 'bouclier':effet('bouclier',{x:e.x,y:e.y,h:e.h1||0,t:temps,duree:e.duree});return;
case 'brulure':brulure(e.x,e.y,e.p2,e.p1>=1?T.camps[e.p1-1]:undefined);return;
case 'intercepteur':{
const camp=T.camps[e.p1];
if(!aCle(camps,camp))return;
const p={x0:e.x2,y0:e.y2,x:e.x,y:e.y,h:(e.h1||0)*3,duree:e.duree,camp,reussi:(e.p2&1)===1};
if(e.p2&2)p.lourd=true;
if(e.p2&4)p.avion=true;
effet('intercepteur',p);
return;
}
case 'abattu':{
const tireur=T.camps[e.p1];
let m=null,dm=2,mis=null,dmis=2;
for(const f of effets){
if(f.camp!==tireur)continue;
if(f.type==='marqueur'&&f.pouvoir==='galerie'&&f.vie>0){const d=Math.hypot(f.x-e.x,f.y-e.y);if(d<dm){dm=d;m=f;}}
if(f.type==='missile'&&f.galerie&&f.abattuA===undefined&&f.vie>0){const d=Math.hypot(f.x-e.x,f.y-e.y);if(d<dmis){dmis=d;mis=f;}}
}
if(m)m.vie=0;
if(mis)mis.abattuA=Math.max(0,mis.max-mis.vie);
return;
}
}
}
function projectileDepuisReseau(p){
const q={sx:p.sx,sy:p.sy,tx:p.tx,ty:p.ty,t:p.t0||0,duree:p.duree,zone:p.zone||0,degats:0};
if(p.arme)q.arme=p.arme;
if(p.genre!=='roquette'){q.genre=p.genre;q.h1=p.h1;q.h2=p.h2;}
if(p.cible){const c=invite.index.get(p.cible);if(c&&!c.mort)q.cible=c;}
if(p.z){const a=invite.index.get(p.z);q.auteur=a&&!a.mort?a:invite.partis.get(p.z)||{est:'unite',camp:'Z',x:p.sx,y:p.sy,rayon:0};q.camp=q.auteur.camp;}
for(const e of invite.partis.values())if(e.connuDe&&!q.cible)marquerTir(q,e,p.cible===e.id?e:null);
projectiles.push(q);
}
function fabriquerInstantane(){
const T=tablesReseau(),J=journalReseau||{effets:[],projectiles:[]};
const etat={temps,pause:!!enPause,camps:[],unites:[],batiments:[],projectiles:[],effets:[],nouveautes:hoteReseau.nouveautes};
hoteReseau.nouveautes=[];
for(const id of T.camps){
const C=camps[id];if(!C)continue;
etat.camps.push({camp:id,elimine:!!C.elimine,ia:!!C.ia,reserves:Math.max(0,C.reserves||0),points:Math.max(0,C.points||0),
population:Math.min(255,population[id]||0),recharges:C.recharges||{}});
}
for(const e of ents){
if(e.mort)continue;
if(e.est==='unite'){
const r={id:e.id,type:e.type,camp:e.camp,x:e.x,y:e.y,angle:e.angle,angleT:e.angleT,pv:e.pv,pvMax:e.pvMax,
auSol:!!e.auSol,travaille:!!e.travaille,rang:e.rang||0,tirT:e.tirT,recolteT:e.recolteT,repareT:e.repareT};
if(typeof e.alt==='number'){r.alt=e.def.bombardier?e.alt/ALT_RESEAU_BOMBARDIER:e.alt;r.vit=e.vit||0;}
if(e.def.collecteur||e.charge>0)r.charge=e.charge||0;
if(e.cibleSoin&&e.cibleSoin.id)r.cibleSoin=e.cibleSoin.id;
etat.unites.push(r);
}else{
const D0=e.file.length?UNITES[e.file[0]]:null;
const r={id:e.id,type:e.type,camp:e.camp,c:e.c,r:e.r,pv:e.pv,pvMax:e.pvMax,progres:e.progres,enCours:!!e.enCours,
angleT:e.angleT,bloque:!!e.bloque,file:e.file,avancement:D0&&D0.temps>0?Math.min(1,e.prodT/D0.temps):0,rally:e.rally,tirT:e.tirT};
if(e.gal&&!e.enCours){const g=e.gal;r.gal={stock:g.stock,fab:g.fab,fabT:g.fabT,t0:g.t0,n:g.n,tires:g.tires};
if(g.lourd>0||g.fabLourd>0||g.cycleLourd===true)Object.assign(r.gal,{lourd:g.lourd>0?1:0,fabLourd:g.fabLourd>0?1:0,cycleLourd:g.cycleLourd===true});}
if(e.para&&!e.enCours){const p=e.para;r.para={stock:p.stock,fab:p.fab,fabT:p.fabT};if(typeof e.intT==='number')r.intT=e.intT;}
if(e.sat&&!e.enCours){const q=e.sat;r.para={stock:q.stock,fab:q.fab,fabT:q.fabT};}
if(e.def.aeroport&&!e.enCours)r.para={stock:avionsDe(e).length,fab:helicosDe(e),fabT:0};
if(e.bombes&&!e.enCours){const q=e.bombes;r.para={stock:q.stock+4*bombesABord(e),fab:q.fab+4*(avionsDe(e).length?1:0),fabT:q.fabT};}
if(e.def.extracteur){const K=e.capture,Cp=camps[e.camp],rapporte=!!Cp&&!Cp.elimine&&CAMPS_JOUEURS.includes(e.camp);
r.extr={capture:K?{camp:K.camp&&CAMPS_JOUEURS.includes(K.camp)?K.camp:null,t:K.t||0,conteste:K.conteste===true}:null,
versementT:rapporte?temps-(e.revenuT||0):null};}
if(e.def.immeuble)r.imm={ruine:!!e.ruine,occupants:e.occupants.map(u=>({id:u.id,type:u.type,pv:u.pv,pvMax:u.pvMax}))};
etat.batiments.push(r);
}
}
if(calculActif())etat.ia=sectionIAPourReseau();
for(const p of J.projectiles){
if(p.arme!=null&&!T.ensembleArmes.has(p.arme))p.arme=null;
if(PROJECTILES_RESEAU.includes(p.genre))etat.projectiles.push(p);
}
const connus=[];
for(const f of J.effets){const e=effetVersReseau(f);if(e){connus.push(f.baseZ);etat.effets.push(e);}}
if(iaHostileActive()&&iaHostile!==null)etat.hostile=sectionHostilePourReseau(etat.projectiles,connus);
if(connexions!==null)etat.liens=sectionLiensPourReseau(!!etat.hostile);
journalReseau={effets:[],projectiles:[]};
for(const id of campsDistants()){
const a=alertes[id];
if(a&&a.t!==hoteReseau.alertes[id]){hoteReseau.alertes[id]=a.t;etat.nouveautes.push(['alerte',{camp:id,x:Math.round(a.x),y:Math.round(a.y)}]);}
}
if(enPause!==hoteReseau.pause){hoteReseau.pause=enPause;etat.nouveautes.push(['pause',{oui:enPause}]);}
for(const id of campsDistants()){
const d=interceptionPourReseau(id);if(!d)continue;
const cle=JSON.stringify(d);
if(cle!==hoteReseau.interceptions[id]||hoteReseau.interceptionForcee){hoteReseau.interceptions[id]=cle;etat.nouveautes.push(['interception',Object.assign({T:temps},d)]);}
}
hoteReseau.interceptionForcee=false;
if(vueParJoueur())for(const id of campsDistants()){
const tout=hoteReseau.memoiresForcees===null||hoteReseau.memoiresForcees.has(id),L=tout?souvenirsDe(id):hoteReseau.memoires[id]||[];
for(let i=0;i<L.length;i+=MAX_MEMOIRE_RESEAU)etat.nouveautes.push(['memoire',{camp:id,T:Math.round(temps*1000)/1000,ids:L.slice(i,i+MAX_MEMOIRE_RESEAU)}]);
}
hoteReseau.memoires={};hoteReseau.memoiresForcees=new Set();
if(temps-hoteReseau.mineraiT>=RESEAU.mineraiT){
hoteReseau.mineraiT=temps;
const r=noeuds.map(n=>Math.round(n.reste)),cle=r.join(',');
if(cle!==hoteReseau.minerai){hoteReseau.minerai=cle;etat.nouveautes.push(['minerai',{r}]);}
}
return etat;
}
const CLES_RECHARGES_IA=CLES_ATTAQUES.concat(CLES_DEFENSES);
function sectionIAPourReseau(){
const T=tablesReseau(),campsIA=[],bats=[];
for(const id of T.camps){
const C=camps[id];
if(!C||typeof C.donnees!=='number')continue;
const R=[];
if(C.rechargesModele)for(const k in C.rechargesModele){const i=CLES_RECHARGES_IA.indexOf(k);if(i>=0&&C.rechargesModele[k]>0)R.push([i,C.rechargesModele[k]]);}
let masque=0;CLES_DELEGUES.forEach((k,i)=>{if(delegueCoche(id,k))masque|=1<<i;});
const P=C.carte&&Array.isArray(C.carte.reperes)?C.carte.reperes.map(r=>[r.x,r.y,r.n,Math.max(0,temps-r.t)]):[];
campsIA.push({camp:id,generation:generationAcquise(id),gardeFous:niveauGardeFous(id),donnees:Math.max(0,C.donnees),derive:deriveDe(id),
incident:incidentEnCours(id)?C.incident:null,vol:C.vol?{par:C.vol.par,reste:C.vol.reste,pris:C.vol.pris}:null,
brouille:C.brouille?{par:C.brouille.par,reste:C.brouille.reste}:null,delegues:masque,recharges:R,reperes:P});
}
for(const e of ents){
if(e.est!=='batiment'||e.mort)continue;
if(!e.arret&&!e.retournee&&e.protege===undefined&&!e.recherche&&!e.gardeFou)continue;
bats.push({id:e.id,arret:e.arret?{par:e.arret.par,reste:e.arret.reste,incident:e.arret.incident===true}:null,
retournee:e.retournee?{par:e.retournee.par,reste:e.retournee.reste}:null,protege:e.protege===undefined?null:e.protege,
recherche:e.recherche?{gen:e.recherche.gen,reste:e.recherche.reste}:null,gardeFou:e.gardeFou?{niveau:e.gardeFou.niveau,reste:e.gardeFou.reste}:null,
avions:(e.def.aeroport||e.def.bombes)&&e.arret?avionsDe(e).map(u=>u.id):null});
}
return{camps:campsIA,bats};
}
const CAUSES_HOSTILES=['panne','purge','coupure','pic','retournee','lien'];
function causesHostiles(){
const bats=[],C=[];
for(const b of ents){
if(b.est!=='batiment'||b.mort)continue;
const n=CAUSES_HOSTILES.indexOf(b.arret?b.arret.hostile:b.retournee&&b.retournee.hostile?'retournee':'')+1;
if(n)bats.push([b.id,n]);
}
for(const id of campsEnJeu()){
const K=camps[id],q=K.brouille?K.brouille.hostile:undefined,bits=(q===true?1:q==='lien'?4:0)|(K.sabotage?2:0);
if(bits)C.push([id,bits,K.sabotage?K.sabotage.reste:0]);
}
return{bats,camps:C};
}
function campsDesCles(){
const L=[],vues=new Set();
for(const id of CAMPS_JOUEURS)if(camps[id]&&!vues.has(cleVue(id))){vues.add(cleVue(id));L.push(id);}
return L;
}
function sectionLiensPourReseau(avecHostile){
const X=connexions,K=avecHostile?{bats:[],camps:[]}:causesHostiles(),age=t=>Math.max(0,temps-t),reste=t=>Math.max(0,t-temps);
return{paires:Object.keys(X.paires).map(cle=>{const[a,b]=cle.split('-'),P=X.paires[cle],p={a,b,etat:P.etat,par:P.par,age:age(P.t)};if(coupureRatee(a,b))p.rate=true;return p;}),
infections:Object.keys(X.infections).map(camp=>{const I=X.infections[camp],i={camp,source:I.source,evasion:I.evasion,age:age(I.t),antivirus:I.antivirus===null?null:reste(I.antivirus)};if(I.chaine)i.chaine=true;return i;}),
ralentis:Object.keys(X.ralentis).map(id=>[+id,reste(X.ralentis[id].fin)]),
attente:X.attente.map(x=>[x.de,x.vers,temps>=x.a-1e-6?0:Math.max(0.1,reste(x.a))].concat(x.chaine?[true]:[])),
bats:K.bats.filter(([,code])=>CAUSES_HOSTILES[code-1]==='lien').map(([id])=>id),camps:K.camps.filter(([,bits])=>bits&4).map(([id])=>id)};
}
function appliquerLiensInvite(l,s){
const avant=connexions,C=CONNEXION,campOk=k=>CAMPS_JOUEURS.includes(k)&&aCle(camps,k),amis=(a,b)=>campOk(a)&&campOk(b)&&a!==b&&equipeDe(a)===equipeDe(b);
if(!l){connexions=null;return;}
const a0=avant||{paires:{},attente:[],infections:{},ralentis:{}},garder=(t0,t)=>t0!==undefined&&t0!==null&&Math.abs(t0-t)<0.5?t0:t;
const depuis=(t0,age)=>t0!==undefined&&age>=6553&&s.T-t0>=6553?t0:garder(t0,s.T-bornerNb(age,0,6553.5,0)),dans=(t0,reste,max)=>garder(t0,s.T+bornerNb(reste,0,max,0));
const X=connexions={graine:0,paires:{},attente:[],infections:{},ralentis:{}};
for(const p of l.paires){
if(!amis(p.a,p.b)||(p.par!==p.a&&p.par!==p.b)||!['demande','active','coupee','refusee'].includes(p.etat))continue;
const cle=clePaire(p.a,p.b),v=a0.paires[cle];
if(!aCle(X.paires,cle))X.paires[cle]={etat:p.etat,par:p.par,t:depuis(v&&v.etat===p.etat&&v.par===p.par?v.t:undefined,p.age),infections:{},tirages:0,rate:p.rate===true&&p.etat==='active'?clesMenace(p.a,p.b):null};
}
for(const i of l.infections){
if(!amis(i.camp,i.source)||aCle(X.infections,i.camp))continue;
const v=aCle(a0.infections,i.camp)&&a0.infections[i.camp].source===i.source?a0.infections[i.camp]:{};
X.infections[i.camp]={source:i.source,evasion:i.evasion===true,chaine:i.chaine===true,t:depuis(v.t,i.age),prochain:null,dernier:null,antivirus:i.antivirus===null?null:dans(v.antivirus,i.antivirus,C.antivirus.duree)};
}
for(const[id,reste]of l.ralentis){
const b=s.batiments.get(id);
if(b&&b.type==='usine'&&aCle(X.infections,b.camp))X.ralentis[id]={camp:b.camp,fin:dans((a0.ralentis[id]||{}).fin,reste,C.bugs.usine)};
}
for(const[de,vers,reste,c]of l.attente){
const chaine=c===true,meme=x=>x.de===de&&x.vers===vers&&x.chaine===chaine;
if(!amis(de,vers)||(X.paires[clePaire(de,vers)]||{}).etat!=='active'||X.attente.some(meme))continue;
const v=a0.attente.find(meme);
X.attente.push({de,vers,chaine,a:reste===0?Math.min(s.T,v?v.a:s.T):dans(v&&v.a,reste,C.delaiEvasion)});
}
}
function dangersInvite(){
const camp=campLocal(),D={};
if(connexions!==null&&enVie(camp))for(const k of relies(camp)){const x=dangerLien(camp,k);if(!x)continue;D[k]=x;if(invite.dangers[k]!==x)montrerLien(camp,k);}
invite.dangers=D;
}
const MAX_MEMOIRE_RESEAU=1000;
function donnerMemoire(camp,ids){
if(roleMonde!=='hote'||!ids.length||!campsDistants().includes(camp))return;
const M=memoireDe(camp);
hoteReseau.memoires[camp]=(hoteReseau.memoires[camp]||[]).concat(ids.filter(id=>souvenirDans(M,id)).map(Number));
}
function souvenirsDe(camp){const M=memoireDe(camp)||{};return Object.keys(M).map(Number).filter(id=>souvenirDans(M,id)&&entiteParId(id));}
function recevoirMemoireInvite(ev){
if(!vueParJoueur()||ev.camp!==campLocal()||!estNombre(ev.T)||!Array.isArray(ev.ids)||ev.ids.length>MAX_MEMOIRE_RESEAU||!ev.ids.every(id=>entierEntre(id,1,65535)))return;
invite.memoires.push({T:ev.T,ids:ev.ids.slice()});
while(invite.memoires.length>50)invite.memoires.shift();
viderMemoiresInvite();
}
function viderMemoiresInvite(){
const L=invite.memoires;
for(let i=0;invite.courant&&i<L.length;){
if(L[i].T>invite.courant.T+0.002){i++;continue;}
const camp=campLocal(),cle=cleVue(camp),M=memoireVue[cle]||(memoireVue[cle]={});
for(const id of L.splice(i,1)[0].ids){
const b=invite.index.get(id);
if(!b||b.est!=='batiment'||b.mort||b.camp==='N'||b.camp==='X'||equipeDe(b.camp)===equipeDe(camp)||(b.camp==='Z'&&!connueDeEquipe(cle,b)))continue;
if(!souvenirDans(M,id))M[id]=souvenirDe(b);
}
}
}
function sectionHostilePourReseau(proj,connus){
const H=iaHostile,B=H.base,nee=!!B&&B.t!==null,K=causesHostiles(),Z=nee?batimentsHostiles().slice(0,32):[],cles=nee?campsDesCles():[];
const masque=f=>{let m=0;Z.forEach((b,i)=>{if(f(b))m|=1<<i;});return m>>>0;};
const h={active:H.phase==='active',nee,etape:nee?Math.max(0,['cachee','guerre','finie'].indexOf(B.etape)):0,seul:nee&&B.seul!==null,montree:nee&&B.numero>0,fautif:H.fautif,
foyers:Object.keys(H.foyers).map(k=>[+k,H.foyers[k].purge]),camps:K.camps,bats:K.bats,centre:nee&&B.centre!==null?B.centre:0,base:Z.map(b=>b.id),
inscrits:masque(estInscrit),assemble:masque(b=>b.assemble===true),savoir:cles.map(id=>[id,B.decouverte[cleVue(id)]!==undefined,masque(b=>!!B.vus[cleVue(id)]&&B.vus[cleVue(id)][b.id]===true)]),tirs:[],effets:[],
membres:membresTreve(),preavis:membresTreve().filter(k=>H.treve.preavis[k]!==undefined).map(k=>[k,H.treve.preavis[k]-temps]),finTreve:membresTreve().length&&baseFinie()?resteFinTreve():null};
proj.slice(0,255).forEach((p,i)=>{if(p.z)h.tirs.push([i,p.z]);});
if(nee)connus.slice(0,255).forEach((q,i)=>{if(q)h.effets.push([i,cles.reduce((m,id,j)=>q[cleVue(id)]?m|1<<j:m,0)]);});
return h;
}
function resteFinTreve(){return Math.max(0,iaHostile.base.fin+IA_HOSTILE.treve.preavis-temps);}
function appliquerHostileInvite(h,s){
invite.causes=h?causesRecues(h.bats,h.camps):null;
if(!h||!CAMPS_JOUEURS.includes(h.fautif)||!aCle(camps,h.fautif)){iaHostile=null;return;}
const foyers={},D=IA_HOSTILE.base;
if(h.active)for(const[id,purge]of h.foyers){
const b=s.batiments.get(id),g=b&&BATIMENTS[b.type].calcul?BATIMENTS[b.type].calcul.genre:null;
if((g==='centre'||g==='laboratoire')&&CAMPS_JOUEURS.includes(b.camp))foyers[id]={panne:0,purge:purge===null?null:bornerNb(purge,0,IA_HOSTILE.purge.duree,0)};
}
iaHostile={phase:h.active?'active':'eradiquee',fautif:h.fautif,t:0,fin:h.active?null:0,graine:0,foyers,propres:{},prochaine:0,derniere:null,blocages:{},base:null,treve:{membres:{},preavis:{}}};
const T=iaHostile.treve,P=IA_HOSTILE.treve.preavis;
for(const c of h.membres||[])if(CAMPS_JOUEURS.includes(c)&&aCle(camps,c))T.membres[c]=true;
for(const[c,s]of h.preavis||[])if(T.membres[c]===true)T.preavis[c]=temps+bornerNb(s,0,P,0);
if(!baseAnnoncee(h))return;
const etape=['cachee','guerre','finie'][h.etape],deZ=id=>{const b=s.batiments.get(id);return!!b&&b.camp==='Z';};
const ids=h.base.slice(0,D.max),marques=m=>{const o={};ids.forEach((id,i)=>{if((m>>>i)&1&&deZ(id))o[id]=true;});return o;};
const c=h.centre?s.batiments.get(h.centre):null,B=iaHostile.base={etape,apparait:0,essai:0,n:0,t:0,centre:c&&c.type==='centreIA'?c.id:null,c:null,r:null,angle:null,noeud:null,croissance:0,rang:0,pic:0,
decouverte:{},vus:{},inscrits:marques(h.inscrits),fin:etape!=='finie'?null:h.finTreve==null?0:temps+bornerNb(h.finTreve,0,P,0)-P,garde:0,vague:null,numero:h.montree?1:0,avance:0,sortie:[],visites:{},cibles:null,perdus:[],chantier:null,seul:null,cyber:null,copies:[]};
for(const[camp,trouvee,vus]of h.savoir)if(CAMPS_JOUEURS.includes(camp)&&aCle(camps,camp)){
if(trouvee)B.decouverte[cleVue(camp)]=0;
B.vus[cleVue(camp)]=marques(vus);
}
B.assemble=marques(h.assemble);
}
function baseAnnoncee(h){return!!h&&h.nee===true&&h.etape<=2&&!(h.active===true&&h.etape===2);}
function causesRecues(bats,C){
const R={bats:new Map(),camps:new Map()};
for(const[id,code]of bats)if(CAUSES_HOSTILES[code-1])R.bats.set(id,CAUSES_HOSTILES[code-1]);
for(const[camp,bits,sabotage]of C)if(CAMPS_JOUEURS.includes(camp))R.camps.set(camp,{brouille:bits&1?true:bits&4?'lien':undefined,sabotage:bits&2?bornerNb(sabotage,0,IA_HOSTILE.attaques.sabotage.duree,0):null});
return R;
}
function dureeHostile(cause,reste){
const G=IA_HOSTILE,L=CONNEXION.bugs;
return bornerNb(reste,0,{panne:G.panne.duree,purge:G.purge.duree,coupure:G.attaques.coupure.duree,pic:G.base.pic.duree,retournee:G.attaques.controle.duree,lien:Math.max(L.panne,L.courant,L.defense)}[cause],0);
}
function marquerBaseInvite(){
const B=iaHostile===null?null:iaHostile.base;
for(const b of ents)if(b.camp==='Z'&&b.est==='batiment'&&!b.mort){
const v=estInscrit(b);
if((b.surGrille===true)!==v){empreinteBatiment(b,v);b.surGrille=v;}
b.assemble=!!B&&B.assemble[b.id]===true;
}
}
const DUREE_IA_MAX=600;
function appliquerIAInvite(ia){
const campOk=c=>CAMPS_JOUEURS.includes(c)&&aCle(camps,c),duree=v=>bornerNb(v,0,DUREE_IA_MAX,0);
const vus=new Set();
for(const c of Array.isArray(ia.camps)?ia.camps:[]){
if(!c||!campOk(c.camp)||vus.has(c.camp))continue;
vus.add(c.camp);
const C=camps[c.camp];
C.donnees=bornerNb(c.donnees,0,1e9,0);
C.generation=entierEntre(c.generation,0,MODELES.length-1)?c.generation:0;
if(entierEntre(c.gardeFous,1,GARDE_FOUS.length-1))C.gardeFous=c.gardeFous;else delete C.gardeFous;
const d=bornerNb(c.derive,0,DERIVE.max,0);if(d>0)C.derive=d;else delete C.derive;
if(c.incident!=null)C.incident=bornerNb(c.incident,0,INCIDENT.duree,0);else delete C.incident;
if(c.vol&&campOk(c.vol.par))C.vol={par:c.vol.par,reste:duree(c.vol.reste),pris:bornerNb(c.vol.pris,0,ATTAQUES.vol.plafond,0)};else delete C.vol;
const K=invite.causes?invite.causes.camps.get(c.camp):undefined,deX=!!c.brouille&&c.brouille.par==='X'&&!!K&&K.brouille!==undefined;
if(deX)C.brouille={par:'X',reste:bornerNb(c.brouille.reste,0,K.brouille===true?IA_HOSTILE.attaques.brouillage.duree:CONNEXION.bugs.brouillage,0),hostile:K.brouille};
else if(c.brouille&&campOk(c.brouille.par))C.brouille={par:c.brouille.par,reste:duree(c.brouille.reste)};else delete C.brouille;
if(K&&K.sabotage>0)C.sabotage={reste:K.sabotage};else delete C.sabotage;
const R={};
for(const x of Array.isArray(c.recharges)?c.recharges:[]){const k=Array.isArray(x)?CLES_RECHARGES_IA[x[0]]:null;if(k)R[k]=duree(x[1]);}
if(Object.keys(R).length)C.rechargesModele=R;else delete C.rechargesModele;
const D={};
CLES_DELEGUES.forEach((k,i)=>{if(entierEntre(c.delegues,0,255)&&(c.delegues>>i)&1)D[k]=true;});
if(Object.keys(D).length)C.delegues=D;else delete C.delegues;
const P=(Array.isArray(c.reperes)?c.reperes:[]).slice(0,DELEGUE.reperesMax).filter(r=>Array.isArray(r)&&estNombre(r[0])&&estNombre(r[1]))
.map(r=>({x:bornerNb(r[0],0,LARG,0),y:bornerNb(r[1],0,HAUT,0),n:entierEntre(r[2],1,255)?r[2]:1,t:temps-bornerNb(r[3],0,DELEGUE.repere,0)}));
if(D.carte&&P.length)C.carte={alerteT:0,suivi:{},reperes:P};else delete C.carte;
}
for(const id of CAMPS_JOUEURS)if(!vus.has(id)&&camps[id])for(const k of['donnees','generation','gardeFous','derive','incident','vol','brouille','sabotage','rechargesModele','delegues','carte'])delete camps[id][k];
const B=new Map();
for(const b of Array.isArray(ia.bats)?ia.bats:[])if(b&&entierEntre(b.id,1,65535))B.set(b.id,b);
for(const e of ents){
if(e.est!=='batiment'||e.mort)continue;
const r=B.get(e.id),labo=!!(e.def.calcul&&e.def.calcul.genre==='laboratoire');
const cause=invite.causes?invite.causes.bats.get(e.id):undefined;
if(r&&r.arret&&r.arret.par==='X'&&cause&&cause!=='retournee')e.arret={reste:dureeHostile(cause,r.arret.reste),par:'X',hostile:cause};
else if(r&&r.arret&&campOk(r.arret.par)){e.arret={reste:duree(r.arret.reste),par:r.arret.par};if(r.arret.incident===true&&r.arret.par===e.camp)e.arret.incident=true;}else delete e.arret;
if(r&&r.retournee&&r.retournee.par==='X'&&cause==='retournee'&&!e.arret)e.retournee={reste:dureeHostile(cause,r.retournee.reste),par:'X',hostile:true};
else if(r&&r.retournee&&campOk(r.retournee.par)&&!e.arret)e.retournee={reste:duree(r.retournee.reste),par:r.retournee.par};else delete e.retournee;
if(r&&r.protege!=null)e.protege=duree(r.protege);else delete e.protege;
if(r&&labo&&r.recherche&&entierEntre(r.recherche.gen,1,MODELES.length-1))e.recherche={gen:r.recherche.gen,reste:bornerNb(r.recherche.reste,0,MODELES[r.recherche.gen].temps,0)};else if(labo)e.recherche=null;else delete e.recherche;
if(r&&labo&&r.gardeFou&&entierEntre(r.gardeFou.niveau,1,GARDE_FOUS.length-1))e.gardeFou={niveau:r.gardeFou.niveau,reste:bornerNb(r.gardeFou.reste,0,GARDE_FOUS[r.gardeFou.niveau].temps,0)};else delete e.gardeFou;
}
const coupes=new Set();
for(const e of ents){if(e.est!=='batiment'||e.mort||!(e.def.aeroport||e.def.bombes)||!e.arret)continue;const r=B.get(e.id);
for(const id of(r&&Array.isArray(r.avions)?r.avions:[]).slice(0,PLACES_AEROPORT.length)){const u=invite.index.get(id);
if(u&&!u.mort&&u.est==='unite'&&u.def.avion&&u.camp===e.camp)coupes.add(id);}}
invite.coupes=coupes;
}
function campsDistants(){return campsEnJeu().filter(id=>!camps[id].ia&&id!==campLocal());}
const hoteReseau={dernierEnvoi:-1,alertes:{},pause:false,mineraiT:-99,minerai:'',nouveautes:[],octets:0,envois:0,
ordres:{recus:0,acceptes:0,refuses:0,motifs:{}},interceptions:{},interceptionForcee:false,
memoires:{},memoiresForcees:null};
const MAX_INTERCEPTIONS_RESEAU=8;
function interceptionPourReseau(id){
const C=camps[id],E=C&&C.interception;
if(!E)return null;
const P=Object.values(E.propositions).sort((a,b)=>b.t0-a.t0).slice(0,MAX_INTERCEPTIONS_RESEAU)
.map(p=>({cle:p.cle,galerie:p.galerie,tireur:p.tireur,gx:p.gx,gy:p.gy,t0:p.t0,depart:p.depart,n:p.n,reponse:p.reponse,lourd:p.lourd===true}));
const R=Object.values(E.resultats).sort((a,b)=>(b.t==null?-1:b.t)-(a.t==null?-1:a.t)).slice(0,MAX_INTERCEPTIONS_RESEAU)
.map(r=>({cle:r.cle,galerie:r.galerie,tireur:r.tireur,n:r.n,missiles:r.missiles,horsZone:r.horsZone,sansMunition:r.sansMunition,
tires:r.tires,rencontres:r.rencontres,abattus:r.abattus,parAllie:r.parAllie,impactT:r.impactT,t:r.t,genre:r.genre||'parasol',lourd:r.lourd===true}));
return{camp:id,propositions:P,resultats:R};
}
function ticHote(force){
if(!salonHote)return;
const complet=!!salonHote.completDemande,du=temps-hoteReseau.dernierEnvoi>=RESEAU.periode-1e-6;
if(!force&&!complet&&!du&&!(enPause&&hoteReseau.pause!==enPause))return;
hoteReseau.dernierEnvoi=du&&!force?Math.max(hoteReseau.dernierEnvoi+RESEAU.periode,temps-RESEAU.periode):temps;
if(complet&&enPause&&hoteReseau.pause===enPause)hoteReseau.nouveautes.push(['pause',{oui:true,rappel:true}]);
if(complet||force)hoteReseau.interceptionForcee=true;
const etat=fabriquerInstantane(),nouveautes=etat.nouveautes;
delete etat.nouveautes;
try{const r=salonHote.envoyerEtat(etat);if(r&&r.octets)hoteReseau.octets+=r.octets;hoteReseau.envois++;}
catch(err){console.warn('[Réseau] envoi de l’instantané impossible :',err);}
for(const[t,d]of nouveautes){try{salonHote.envoyerEvenement(t,d);}catch(err){console.warn('[Réseau] événement',t,err);}}
}
const CODES_ORDRES={droit:'droit',attaqueDeplacement:'attaqueDep',arret:'arreter',ralliement:'rally',construire:'batir',
produire:'produire',retirer:'retirer',pouvoir:'pouvoir',
fabriquerMissile:'fabMissile',tirGalerie:'tirGalerie',fabriquerMunition:'fabMunition',repondreInterception:'repInter',
fabriquerMissileLourd:'fabLourd',
capturer:'capturer',
occuper:'occuper',sortir:'sortir',
lancerSatellite:'satellite',
rechercherModele:'rechModele',attaqueModele:'attModele',defenseModele:'defModele',gardeFou:'gardeFou',delegue:'delegue',
purger:'purger',
demanderLien:'demLien',repondreLien:'repLien',couperLien:'coupLien',antivirus:'antivirus',
treveHostile:'treveIA'};
const TYPES_ORDRES_RESEAU=Object.assign(Object.create(null),Object.fromEntries(Object.entries(CODES_ORDRES).map(([t,c])=>[c,t])));
function ordreVersReseau(o){
const code=Object.prototype.hasOwnProperty.call(CODES_ORDRES,o.type)?CODES_ORDRES[o.type]:null;
if(!code)return null;
const m={o:code};
for(const k of Object.keys(o))if(k!=='type'&&k!=='camp'&&o[k]!==undefined)m[k]=o[k];
return m;
}
function ordreDepuisReseau(m){
if(!m||typeof m!=='object'||Array.isArray(m))return null;
const type=TYPES_ORDRES_RESEAU[m.o];
if(!type)return null;
const o={type};
for(const k of Object.keys(m))if(k!=='o'&&k!=='type'&&k!=='camp'&&k!=='s'&&k!=='j'&& /^[A-Za-z][A-Za-z0-9]{0,15}$/.test(k)&&k!=='constructor'&&k!=='prototype')o[k]=m[k];
return o;
}
const REFUS_DITS_EN_LIGNE=['points','recharge','elimine'];
function recevoirOrdreHote(camp,m){
const H=hoteReseau.ordres;H.recus++;
const o=ordreDepuisReseau(m);
const r=o&&camps[camp]?executerOrdre(camp,o):{ok:false,motif:'Ordre illisible.',code:'invalide'};
if(r.ok)H.acceptes++;else{H.refuses++;H.motifs[r.code||r.motif]=(H.motifs[r.code||r.motif]||0)+1;}
if(!r.ok&&o&&o.type==='repondreInterception'&&o.oui===true&&r.code==='etat'&&camps[camp]&&(batterieDe(camp)||batterieDe(camp,'zenith')))
notifier(camp,'Réponse arrivée trop tard : le missile était déjà parti.','alerte');
else if(!r.ok&&r.genre)notifier(camp,r.motif,r.genre);
else if(!r.ok&&REFUS_DITS_EN_LIGNE.includes(r.code))notifier(camp,r.motif,'info');
return r;
}
function brancherHote(salon){
salonHote=salon;
Object.assign(hoteReseau,{dernierEnvoi:-1,alertes:{},pause:enPause,mineraiT:-99,minerai:'',nouveautes:[],octets:0,envois:0,ordres:{recus:0,acceptes:0,refuses:0,motifs:{}},
interceptions:{},interceptionForcee:false,memoires:{},memoiresForcees:null});
const H=mondes?mondes.hote:null;
dansMonde(H,()=>{journalReseau={effets:[],projectiles:[]};});
ecouteurNotifications=(camp,texte,genre)=>{
if(roleMonde!=='hote'||!camps[camp]||camps[camp].ia||camp===campLocal())return;
hoteReseau.nouveautes.push(['message',{camp,texte:String(texte).slice(0,200),genre}]);
};
salon.on('ordre',({camp,ordre})=>dansMonde(H,()=>recevoirOrdreHote(camp,ordre)));
salon.on('accueil',({camp})=>{if(hoteReseau.memoiresForcees!==null)hoteReseau.memoiresForcees.add(camp);});
salon.on('campConfie',({camp})=>dansMonde(H,()=>{if(camps[camp])confierCampAOrdinateur(camp,difficulte);}));
}
function remettreUltra(id,entre){
const E=etatIA(id),vagues=new Map();
const nettoyer=u=>{
if(entre&&u.enVague&&!u.dans&&u.def.arme){
const c=u.campVague&&enVie(u.campVague)&&hostile(id,u.campVague)?u.campVague:E.campCible;
const z=u.campVague==='Z'&&baseHostileVisee(id)?'Z':c;
if(vagues.has(z))vagues.get(z).push(u);else vagues.set(z,[u]);
}
u.ultra=null;u.ultraPoste=null;u.ultraRejoint=false;
if(u.ultraRepli){u.ultraRepli=0;u.ultraRecule=false;}
if(!entre)return;
u.enVague=false;u.campVague=null;
if(u.ordre&&u.ordre.type==='attaqueDeplacement'&&!u.def.collecteur&&!u.def.ouvrier&&!u.def.avion){u.ordre=null;u.chemin=null;}
};
for(const e of ents){
if(e.mort)continue;
if(e.est==='unite'&&e.camp===id)nettoyer(e);
else if(e.occupants)for(const u of e.occupants)if(u.camp===id)nettoyer(u);
}
if(!entre)return;
const S=etatUltra(id);
Object.assign(S,{analyse:null,phase:'regroupe',cible:null,campCible:null,valeurDepart:0,harcelement:null,retraiteIds:null,
retenueT0:null,regroupeJusqua:0,regroupeDepuis:temps,marche:null,menace:0,monArmee:0,plusForteRef:0,domine:false});
let assaut=null;
for(const[c,front]of vagues)if(front.filter(u=>auContactIA(id,u)).length*2>=front.length){
let valeur=0;for(const u of front)valeur+=valeurCombat(u);
if(!assaut||valeur>assaut.valeur)assaut={c,front,valeur};
}
if(assaut){
for(const u of assaut.front)u.ultra='assaut';
S.phase='assaut';S.assautT=temps;S.campCible=assaut.c;S.valeurDepart=assaut.valeur;
}
E.campCible=null;
}
function changerNiveauCamp(id,niveau,ancien){
const E=etatIA(id),dk=DIFFICULTES[niveau],avantU=(E.niveau||ancien)==='ultra';
if(avantU!==(niveau==='ultra'))remettreUltra(id,!avantU);
E.niveau=niveau;E.revenu=dk.revenu;E.premiereVague=dk.premiereVague;E.vague=dk.vague;
}
function difficulteReglable(){return enJeu&&!MISSION&&(modeReseau===null||roleMonde==='hote')&&!window.MODE_DEMO&&!partieFinie;}
function changerDifficulte(niveau){
if(!difficulteReglable()||!DIFFICULTES[niveau]||niveau===difficulte)return false;
const ancien=difficulte;difficulte=niveau;
for(const id of campsEnJeu()){
const C=camps[id];
if(!C||!C.ia||C.elimine)continue;
changerNiveauCamp(id,niveau,ancien);
}
const texte='Difficulté : '+({facile:'Facile',normal:'Normale',difficile:'Difficile',ultra:'Ultra'})[niveau]+'.';
if(modeReseau===null)message(texte);else notifier('tous',texte);
return true;
}
function majChoixDifficulte(){
const s=el('choixDifficulte');if(!s)return;
const voir=difficulteReglable();
if(s.hidden===voir)s.hidden=!voir;
if(voir&&s.value!==difficulte&&document.activeElement!==s)s.value=difficulte;
}
function confierCampAOrdinateur(camp,niveau){
const C=camps[camp];if(!C)return;
C.ia=true;
if(vueParJoueur()&&camp!==campLocal()&&!ordinateurAveugle(camp))delete memoireVue[camp];
for(const u of ents)if(u.camp===camp&&u.arretJoueur)delete u.arretJoueur;
const E=etatIA(camp),dk=DIFFICULTES[niveau]||DIFFICULTES.normal;
E.niveau=DIFFICULTES[niveau]?niveau:'normal';E.revenu=dk.revenu;E.premiereVague=dk.premiereVague;E.vague=dk.vague;E.frappeT=0;E.t=0.3;E.active=true;
}
const invite={tampon:[],courant:null,precedent:null,Ta:0,init:false,pause:false,index:new Map(),morts:false,
verifT:1,recus:0,appliques:0,recalages:0,extrapolations:0,reculs:0,resynchros:0,rejetes:0,jetes:0,ecarts:[],dernierRecu:0,elim:new Map(),
interceptions:[],reponsesLocales:{},dedans:new Map(),coupes:new Set(),causes:null,memoires:[],dangers:{},dernierLien:null,partis:new Map()};
function reinitialiserInvite(){
Object.assign(invite,{tampon:[],courant:null,precedent:null,Ta:0,init:false,pause:false,index:new Map(),morts:false,
verifT:1,recus:0,appliques:0,recalages:0,extrapolations:0,reculs:0,resynchros:0,rejetes:0,jetes:0,ecarts:[],dernierRecu:0,elim:new Map(),
interceptions:[],reponsesLocales:{},dedans:new Map(),coupes:new Set(),causes:null,memoires:[],dangers:{},dernierLien:null,partis:new Map()});
}
function eliminationStable(id){
const k=invite.elim.get(id);
return!!k&&k.n>=RESEAU.eliminationN&&k.T-k.T0>=RESEAU.eliminationS-1e-6;
}
function eliminationsSures(){
return roleMonde!=='invite'||enLigne.finConfirmee===true;
}
function eliminationsStables(){
return campsEnJeu().every(id=>!camps[id].elimine||eliminationStable(id));
}
const MARGE_CARTE=400;
const TYPES_BASE_HOSTILE=[...new Set(IA_HOSTILE.base.depart.concat(IA_HOSTILE.base.croissance))];
function campRecuConnu(camp,base){return camp==='Z'?base===true:aCle(camps,camp);}
const ALT_RESEAU_BOMBARDIER=3;
function uniteRecue(u,base){
if(!u||!entierEntre(u.id,1,65535)||!aCle(UNITES,u.type)||!campRecuConnu(u.camp,base))return null;
if(u.camp==='Z'?!ANDROIDES.includes(u.type)&&!IA_HOSTILE.copiables.includes(u.type):ANDROIDES.includes(u.type))return null;
if(!(estNombre(u.pvMax)&&u.pvMax>0)||!estNombre(u.x)||!estNombre(u.y))return null;
const r=Object.assign({},u);
r.x=bornerNb(u.x,-MARGE_CARTE,LARG+MARGE_CARTE,0);r.y=bornerNb(u.y,-MARGE_CARTE,HAUT+MARGE_CARTE,0);
r.angle=bornerNb(u.angle,-100,100,0);r.angleT=bornerNb(u.angleT,-100,100,r.angle);
r.pv=bornerNb(u.pv,0,u.pvMax,0);r.rang=entierEntre(u.rang,0,3)?u.rang:0;
for(const k of['alt','vit','charge','tirT','recolteT','repareT'])r[k]=nombreOuNul(u[k]);
if(r.alt!=null)r.alt=bornerNb(estBombardier({def:UNITES[u.type]})?r.alt*ALT_RESEAU_BOMBARDIER:r.alt,0,1000,0);
r.cibleSoin=entierEntre(u.cibleSoin,1,65535)?u.cibleSoin:null;
return r;
}
function batimentRecu(b,base){
if(!b||!entierEntre(b.id,1,65535)||!aCle(BATIMENTS,b.type)||!campRecuConnu(b.camp,base))return null;
if(b.camp==='Z'?!TYPES_BASE_HOSTILE.includes(b.type):b.type==='centreIA'||b.type==='usineAndroides')return null;
if(b.type==='extracteur'&&!extracteursCarte(CARTE).length)return null;
if(b.type==='immeuble'&&!immeublesCarte(CARTE).length)return null;
if(b.type==='lanceur'&&!brouillardActif())return null;
if(b.type==='baseFurtive'&&!galeriesActives())return null;
if(BATIMENTS[b.type].calcul&&!calculActif())return null;
if(!entierEntre(b.c,0,COLS-1)||!entierEntre(b.r,0,LIGNES-1)||!(estNombre(b.pvMax)&&b.pvMax>0))return null;
const r=Object.assign({},b);
r.pv=bornerNb(b.pv,0,b.pvMax,0);r.progres=bornerNb(b.progres,0,1,1);r.avancement=bornerNb(b.avancement,0,1,0);
r.angleT=bornerNb(b.angleT,-100,100,0);r.tirT=nombreOuNul(b.tirT);
r.file=(Array.isArray(b.file)?b.file:[]).filter(t=>aCle(UNITES,t)).slice(0,32);
r.rally=b.rally&&estNombre(b.rally.x)&&estNombre(b.rally.y)?{x:bornerNb(b.rally.x,0,LARG,0),y:bornerNb(b.rally.y,0,HAUT,0)}:null;
r.gal=galerieRecue(b);
r.para=batterieRecue(b);
r.intT=r.para&&estNombre(b.intT)?bornerNb(b.intT,0,1e7,0):null;
r.extr=extracteurRecu(b);
r.imm=immeubleRecu(b);
r.sat=satelliteRecu(b);
r.flotte=flotteRecue(b);
Object.assign(r,baseFurtiveRecue(b));
return r;
}
function flotteRecue(b){
const p=b.para,D=BATIMENTS[b.type];
if(!p||typeof p!=='object'||!D||!D.aeroport)return null;
return{avions:entierEntre(p.stock,0,PLACES_AEROPORT.length)?p.stock:0,helicos:entierEntre(p.fab,0,HELICOS_PAR_AEROPORT)?p.fab:0};
}
function baseFurtiveRecue(b){
const p=b.para,D=BATIMENTS[b.type];
if(!p||typeof p!=='object'||!D||!D.bombes)return{};
const e=v=>entierEntre(v,0,D.bombes.max)?v:0,s=entierEntre(p.stock,0,15)?p.stock:0,f=entierEntre(p.fab,0,15)?p.fab:0;
return{bombes:{stock:e(s&3),fab:e(f&3),fabT:bornerNb(p.fabT,0,255,0)},bord:{bombes:e(s>>2),avion:(f>>2)>0}};
}
function satelliteRecu(b){
const p=b.para,D=BATIMENTS[b.type];
if(!p||typeof p!=='object'||!D||!D.satellite)return null;
const e=v=>entierEntre(v,0,D.satellite.max)?v:0;
return{stock:e(p.stock),fab:e(p.fab),fabT:bornerNb(p.fabT,0,255,0)};
}
function immeubleRecu(b){
const e=b.imm,D=BATIMENTS[b.type];
if(!D||!D.immeuble)return null;
const ruine=!!(e&&typeof e==='object'&&e.ruine===true),occupants=[],vus=new Set();
if(!ruine&&e&&Array.isArray(e.occupants))for(const o of e.occupants.slice(0,IMMEUBLE.places)){
if(!o||!entierEntre(o.id,1,65535)||vus.has(o.id)||!aCle(UNITES,o.type)||!admisImmeuble({est:'unite',def:UNITES[o.type]}))continue;
vus.add(o.id);
const pvMax=UNITES[o.type].pv;
const f=estNombre(o.pv)&&estNombre(o.pvMax)&&o.pvMax>0?o.pv/o.pvMax:1;
occupants.push({id:o.id,type:o.type,pv:bornerNb(f*pvMax,0,pvMax,pvMax),pvMax});
}
return{ruine,occupants};
}
function extracteurRecu(b){
const e=b.extr,D=BATIMENTS[b.type];
if(!e||typeof e!=='object'||!D||!D.extracteur)return null;
const K=e.capture&&typeof e.capture==='object'?e.capture:null;
const camp=K&&CAMPS_JOUEURS.includes(K.camp)&&aCle(camps,K.camp)?K.camp:null;
return{capture:K?{camp,equipe:camp?equipeDe(camp):null,t:bornerNb(K.t,0,EXTRACTEUR.duree,0),conteste:K.conteste===true}:null,
versementT:estNombre(e.versementT)?bornerNb(e.versementT,0,1e7,0):null};
}
function batterieRecue(b){
const p=b.para,D=BATIMENTS[b.type];
if(!p||typeof p!=='object'||!D||!D.defense||!GENRES_BATTERIES.includes(D.defense.genre))return null;
const e=v=>entierEntre(v,0,D.defense.stockMax)?v:0;
return{stock:e(p.stock),fab:e(p.fab),fabT:bornerNb(p.fabT,0,255,0)};
}
function galerieRecue(b){
const g=b.gal,D=BATIMENTS[b.type];
if(!g||typeof g!=='object'||!D||!D.galerie)return null;
const e15=v=>entierEntre(v,0,15)?v:0;
const t0=estNombre(g.t0)?bornerNb(g.t0,0,1e7,0):null;
const lourd=g.lourd===1?1:0,fabLourd=g.fabLourd===1?1:0,cycleLourd=g.cycleLourd===true&&t0!==null&&!!D.galerie.lourd;
const n=Math.min(e15(g.n),cycleLourd?1:D.galerie.lanceurs||1);
return{stock:e15(g.stock),fab:e15(g.fab),fabT:bornerNb(g.fabT,0,255,0),t0,n:t0===null?0:n,tires:t0===null?0:Math.min(e15(g.tires),n),
lourd,fabLourd,cycleLourd};
}
function projectileRecu(p){
if(!p||!PROJECTILES_RESEAU.includes(p.genre)||!(p.arme==null||tablesReseau().ensembleArmes.has(p.arme)))return null;
if(![p.sx,p.sy,p.tx,p.ty].every(v=>typeof v==='number'&&isFinite(v)))return null;
return{genre:p.genre,arme:p.arme||null,sx:p.sx,sy:p.sy,tx:p.tx,ty:p.ty,h1:bornerNb(p.h1,0,1000,0),h2:bornerNb(p.h2,0,1000,0),
duree:bornerNb(p.duree,0.01,10,0.5),t0:bornerNb(p.t0,-2,2,0),cible:entierEntre(p.cible,1,65535)?p.cible:null,zone:bornerNb(p.zone,0,255,0)};
}
function effetRecu(e){
if(!e||!EFFETS_RESEAU.includes(e.type)||!estNombre(e.x)||!estNombre(e.y))return null;
const r={type:e.type,x:e.x,y:e.y,duree:bornerNb(e.duree,0,60,0),p1:entierEntre(e.p1,0,255)?e.p1:0,p2:entierEntre(e.p2,0,255)?e.p2:0};
for(const k of['x2','y2','h1','h2']){const v=nombreOuNul(e[k]);if(v!=null)r[k]=v;}
if((e.type==='trait'||e.type==='rayon'||e.type==='intercepteur')&&(r.x2==null||r.y2==null))return null;
return r;
}
function campRecu(c,base){
if(!c||!campRecuConnu(c.camp,base))return null;
const rech={},P=tablesReseau().pouvoirs;
if(c.recharges&&typeof c.recharges==='object')for(const k of P)if(aCle(c.recharges,k))rech[k]=bornerNb(c.recharges[k],0,1e5,0);
return{camp:c.camp,elimine:c.elimine===true,ia:c.ia===true,reserves:bornerNb(c.reserves,0,1e9,0),points:bornerNb(c.points,0,1e5,0),
population:entierEntre(c.population,0,255)?c.population:0,recharges:rech};
}
function clesDuMasque(h,m){const o={};h.savoir.forEach(([camp],j)=>{if((m>>j)&1&&aCle(camps,camp))o[cleVue(camp)]=true;});return o;}
function recevoirInstantane(s){
if(!s||typeof s.temps!=='number'||!isFinite(s.temps)||s.temps<0)return;
const I=invite;
const U=Array.isArray(s.unites)?s.unites:[],B=Array.isArray(s.batiments)?s.batiments:[];
if(U.length+B.length>RESEAU.entitesMax){I.rejetes++;return;}
if(s.resynchro===true){I.tampon.length=0;I.courant=null;I.precedent=null;I.init=false;I.reculs=0;I.resynchros++;}
let d=I.tampon.length?I.tampon[I.tampon.length-1]:I.courant;
if(d&&s.temps<d.T-1e-6){
if(++I.reculs<RESEAU.reculsMax){I.rejetes++;return;}
I.tampon.length=0;I.courant=null;I.precedent=null;I.init=false;I.reculs=0;I.resynchros++;d=null;
}else I.reculs=0;
const snap={T:s.temps,recu:performance.now()/1000,n:s.n,unites:new Map(),batiments:new Map(),camps:[],projectiles:[],effets:[]};
const h=iaHostileActive()&&s.hostile&&typeof s.hostile==='object'?s.hostile:null,base=baseAnnoncee(h);
snap.hostile=h;
snap.liens=s.liens&&typeof s.liens==='object'?s.liens:null;
for(const c of Array.isArray(s.camps)?s.camps.slice(0,CAMPS_JOUEURS.length+3):[]){const r=campRecu(c,base);if(r)snap.camps.push(r);}
for(const u of U){const r=uniteRecue(u,base);if(r&&!snap.unites.has(r.id))snap.unites.set(r.id,r);}
for(const b of B){const r=batimentRecu(b,base);if(r&&!snap.unites.has(r.id)&&!snap.batiments.has(r.id))snap.batiments.set(r.id,r);}
const tirs=new Map(h?h.tirs:[]),marques=new Map(base?h.effets:[]);
(Array.isArray(s.projectiles)?s.projectiles.slice(0,255):[]).forEach((p,i)=>{const r=projectileRecu(p);if(r){if(tirs.has(i))r.z=tirs.get(i);snap.projectiles.push(r);}});
(Array.isArray(s.effets)?s.effets.slice(0,255):[]).forEach((e,i)=>{const r=effetRecu(e);if(r){if(marques.has(i))r.baseZ=clesDuMasque(h,marques.get(i));snap.effets.push(r);}});
snap.ia=calculActif()&&s.ia&&typeof s.ia==='object'?s.ia:null;
if(I.dernierRecu){I.ecarts.push(snap.recu-I.dernierRecu);if(I.ecarts.length>600)I.ecarts.shift();}
I.dernierRecu=snap.recu;
if(typeof s.pause==='boolean')majPauseInvite(s.pause);
if(d&&s.temps===d.T&&I.tampon.length){I.tampon[I.tampon.length-1]=snap;return;}
while(I.tampon.length>=RESEAU.tamponMax){I.tampon.shift();I.jetes++;}
I.tampon.push(snap);
I.recus++;
}
function majPauseInvite(oui){
if(invite.pause===oui&&enPause===oui)return;
invite.pause=enPause=oui;
const b=el('bPause');if(b)b.textContent=enPause?'Pause (hôte)':'Pause (P)';
}
function empreinteBatiment(b,mettre){
const t=b.def.taille,v=mettre?3:0;
for(let rr=Math.max(0,b.r);rr<Math.min(LIGNES,b.r+t);rr++)for(let cc=Math.max(0,b.c);cc<Math.min(COLS,b.c+t);cc++)grille[rr*COLS+cc]=v;
}
function creerUniteInvite(r){
const D=UNITES[r.type];
const u={id:r.id,est:'unite',type:r.type,def:D,camp:r.camp,x:r.x,y:r.y,rayon:D.rayon,pv:r.pv,pvMax:r.pvMax,
angle:r.angle,angleT:r.angleT,ordre:null,cible:null,chemin:null,dest:null,repath:0,recharge:0,scan:0,kills:0,rang:r.rang||0,
charge:0,minage:0,dansAura:false,auraT:0,enVague:false,mort:false,toucheT:-99,tirT:-99,nom:null,_ox:0,_oy:0,_ext:false};
if(D.avion)Object.assign(u,{alt:r.alt!=null?r.alt:altCroisiere(u),vit:r.vit||0,auSol:!!r.auSol,phase:r.auSol?'sol':'vol',base:null,place:-1,
munitions:D.bombardier?0:D.munitions,attente:null,rearmeT:0,pretT:0,passe:null});
else if(D.forme==='helico')Object.assign(u,{alt:r.alt!=null?r.alt:(D.alt||ALT_HELICO),heliport:null});
else if(r.alt!=null)u.alt=r.alt;
if(D.repare)Object.assign(u,{repareT:-99,cibleSoin:null});
ents.push(u);invite.index.set(u.id,u);
return u;
}
function creerBatimentInvite(r){
const D=BATIMENTS[r.type],t=D.taille;
const b={id:r.id,est:'batiment',type:r.type,def:D,camp:r.camp,c:r.c,r:r.r,x:(r.c+t/2)*TUILE,y:(r.r+t/2)*TUILE,rayon:t*TUILE/2,
pvMax:r.pvMax,pv:r.pv,enCours:!!r.enCours,progres:r.progres,file:[],prodT:0,rally:null,mort:false,
angleT:r.angleT,tirT:-99,recharge:0,scan:0,cible:null,rang:0,kills:0,dansAura:false,auraT:0,toucheT:-99,nom:null};
if(D.galerie)Object.assign(b,{gal:{t0:null,cx:0,cy:0,n:0,tires:0,stock:0,fab:0,fabT:0,lourd:0,fabLourd:0,cycleLourd:false},galT:null,galN:0});
if(D.defense&&GENRES_BATTERIES.includes(D.defense.genre))b.para={stock:0,fab:0,fabT:0,autorise:{}};
if(D.extracteur)Object.assign(b,{capture:null,revenuT:0});
if(D.bombes)b.bombes={stock:0,fab:0,fabT:0};
if(D.satellite)b.sat={stock:0,fab:0,fabT:0};
if(D.immeuble){const q=immeublesCarte(CARTE).find(e=>e.c===r.c&&e.r===r.r);Object.assign(b,{occupants:[],ruine:false,quartier:q&&typeof q.nom==='string'?q.nom:null});}
if(b.camp!=='Z')empreinteBatiment(b,true);
ents.push(b);invite.index.set(b.id,b);
return b;
}
const horlogeOu=(v,def)=>typeof v==='number'&&isFinite(v)?v:def;
function majUniteInvite(u,r){
if(r.pv<u.pv)noterCombat(u,null,u.pv-r.pv);
u.pv=r.pv;u.pvMax=r.pvMax;u.camp=r.camp;u.rang=r.rang||0;u.auSol=!!r.auSol;u.travaille=!!r.travaille;
u.tirT=horlogeOu(r.tirT,-99);
if(r.recolteT!=null||u.recolteT!=null)u.recolteT=horlogeOu(r.recolteT,-99);
if(u.def.repare)u.repareT=horlogeOu(r.repareT,-99);
if(r.charge!=null)u.charge=r.charge;
if(u.def.repare)u.cibleSoin=r.cibleSoin?invite.index.get(r.cibleSoin)||null:null;
if(u.def.avion)u.phase=r.auSol?'sol':'vol';
}
function majBatimentInvite(b,r){
if(r.pv<b.pv&&!b.enCours)noterCombat(b,null,b.pv-r.pv);
b.pv=r.pv;b.pvMax=r.pvMax;b.camp=r.camp;b.progres=r.progres;b.enCours=!!r.enCours;b.bloque=!!r.bloque;
b.tirT=horlogeOu(r.tirT,-99);
const f=b.file;f.length=0;for(const t of r.file)f.push(t);
const D0=f.length?UNITES[f[0]]:null;
b.prodT=D0?(r.avancement||0)*D0.temps:0;
b.blocage=b.bloque?(population[b.camp]>=popMax?'effectif':'places'):null;
if(!r.rally)b.rally=null;
else if(!b.rally||b.rally.x!==r.rally.x||b.rally.y!==r.rally.y)b.rally={x:r.rally.x,y:r.rally.y};
if(b.gal){
const g=b.gal,q=r.gal;
g.stock=q?q.stock:0;g.fab=q?q.fab:0;g.fabT=q?q.fabT:0;
g.t0=q?q.t0:null;g.n=q?q.n:0;g.tires=q?q.tires:0;
g.lourd=q?q.lourd:0;g.fabLourd=q?q.fabLourd:0;g.cycleLourd=q?q.cycleLourd:false;
}
if(b.para){
const p=b.para,q=r.para;
p.stock=q?q.stock:0;p.fab=q?q.fab:0;p.fabT=q?q.fabT:0;
if(r.intT!=null)b.intT=r.intT;else delete b.intT;
}
if(b.sat){const p=b.sat,q=r.sat;p.stock=q?q.stock:0;p.fab=q?q.fab:0;p.fabT=q?q.fabT:0;}
if(b.bombes){const p=b.bombes,q=r.bombes;p.stock=q?q.stock:0;p.fab=q?q.fab:0;p.fabT=q?q.fabT:0;b.bord=r.bord?{bombes:r.bord.bombes,avion:r.bord.avion}:null;}
if(b.def.aeroport)b.flotte=r.flotte?{avions:r.flotte.avions,helicos:r.flotte.helicos}:null;
if(b.def.extracteur){const q=r.extr;b.capture=q&&q.capture?Object.assign({},q.capture):null;b.versementT=q?q.versementT:null;}
}
function occupantsInvite(b,r,s){
const q=r.imm,l=[],debout=b.immVu===true&&b.ruine===false;
b.ruine=!!(q&&q.ruine);b.immVu=true;
if(debout&&b.ruine)effetsDeMort(b);
if(q)for(const o of q.occupants){
if(s.unites.has(o.id))continue;
let u=invite.dedans.get(o.id);
if(u&&u.type!==o.type){invite.dedans.delete(o.id);u=null;}
if(!u){
const v=invite.index.get(o.id);
if(v&&v.est==='unite'&&!v.mort&&v.type===o.type){
u=v;
const i=ents.indexOf(u);if(i>=0)ents.splice(i,1);
invite.index.delete(o.id);
if(u.selectionne){u.selectionne=false;selectionner(selection.filter(x=>x!==u));}
}else if(!v){
u=creerUniteInvite({id:o.id,type:o.type,camp:b.camp,x:b.x,y:b.y,angle:Math.PI/2,angleT:Math.PI/2,pv:o.pv,pvMax:o.pvMax,rang:0});
const i=ents.lastIndexOf(u);if(i>=0)ents.splice(i,1);
invite.index.delete(o.id);
}else continue;
invite.dedans.set(o.id,u);
}
u.dans=b;u.camp=b.camp;u.pv=o.pv;u.pvMax=o.pvMax;u.x=b.x;u.y=b.y;u.cible=null;
l.push(u);
}
b.occupants=l;
}
function majExtracteursInvite(){
for(const b of ents){
if(b.mort||!b.def.extracteur)continue;
b.revenuT=b.versementT==null?0:Math.max(0,Math.min(EXTRACTEUR.periode,temps-b.versementT));
}
}
function majGaleriesInvite(){
for(const b of ents){
if(b.mort||!b.gal)continue;
const g=b.gal;
if(g.t0===null||b.enCours){b.galT=null;b.galN=0;if(b.galLourd)b.galLourd=false;continue;}
b.galT=Math.max(0,Math.min(CYCLE_GALERIE.duree,temps-g.t0));b.galN=g.n;
if(g.cycleLourd===true)b.galLourd=true;else if(b.galLourd)b.galLourd=false;
}
}
function mourirInvite(e){
e.mort=true;e.pv=0;
effetsDeMort(e);
invite.partis.set(e.id,e);
if(e.est==='batiment'&&(e.camp!=='Z'||e.surGrille===true))empreinteBatiment(e,false);
invite.index.delete(e.id);
invite.morts=true;
}
function appliquerInstantane(s){try{poserInstantane(s);}finally{vuesDuPas=null;effetRecuDe=undefined;}}
function poserInstantane(s){
const E=invite.elim,h=s.hostile||null;
invite.partis.clear();
if(baseAnnoncee(h)&&!camps.Z)preparerCampHostile();
ouvrirVues();
for(const c of s.camps){
const C=camps[c.camp];if(!C)continue;
C.reserves=c.reserves;C.points=c.points;C.ia=!!c.ia;
if(c.elimine){
if(!C.elimine){C.elimine=true;C.elimineT=s.T;E.set(c.camp,{T0:s.T,T:s.T,n:0});}
const k=E.get(c.camp)||{T0:s.T,T:s.T,n:0};
k.n++;k.T=Math.max(k.T,s.T);E.set(c.camp,k);
}else if(C.elimine){C.elimine=false;C.elimineT=null;E.delete(c.camp);}
population[c.camp]=c.population;
if(!C.recharges)C.recharges={};
for(const k in c.recharges)C.recharges[k]=c.recharges[k];
}
const occSnap=new Map();
for(const r of s.batiments.values())if(r.imm)for(const o of r.imm.occupants)if(!s.unites.has(o.id))occSnap.set(o.id,r.id);
for(let i=0;i<ents.length;i++){
const e=ents[i];
if(e.mort)continue;
if(!(e.est==='unite'?s.unites.has(e.id):s.batiments.has(e.id))){if(e.est==='unite'&&occSnap.has(e.id))continue;mourirInvite(e);}
}
const l=s.liens||null;
if(l||connexions!==null)appliquerLiensInvite(l,s);
if(h||iaHostile!==null||invite.causes)appliquerHostileInvite(h,s);
if(l&&!h)invite.causes=causesRecues(l.bats.map(id=>[id,CAUSES_HOSTILES.indexOf('lien')+1]),l.camps.map(id=>[id,4,0]));
for(const[id,r]of s.batiments){
let b=invite.index.get(id);
if(b&&(b.est!=='batiment'||b.type!==r.type)){mourirInvite(b);b=null;}
if(!b){if(!aCle(BATIMENTS,r.type))continue;b=creerBatimentInvite(r);}
majBatimentInvite(b,r);
if(b.def.immeuble)occupantsInvite(b,r,s);
}
for(const[id,u]of[...invite.dedans])if(!occSnap.has(id)&&!s.unites.has(id)){
invite.dedans.delete(id);
if(u.dans){u.x=u.dans.x;u.y=u.dans.y;}
u.dans=null;u.mort=true;u.pv=0;
effetsDeMort(u);
}
for(const[id,r]of s.unites){
let u=invite.index.get(id);
if(!u&&invite.dedans.has(id)){
u=invite.dedans.get(id);invite.dedans.delete(id);
u.dans=null;u.x=r.x;u.y=r.y;u._ox=0;u._oy=0;u._ext=false;
if(u.est==='unite'&&u.type===r.type){ents.push(u);invite.index.set(id,u);}else u=null;
}
if(u&&(u.est!=='unite'||u.type!==r.type)){mourirInvite(u);u=null;}
if(!u){if(!aCle(UNITES,r.type))continue;u=creerUniteInvite(r);}
majUniteInvite(u,r);
}
if(h)marquerBaseInvite();
ouvrirVues();
if(s.ia)appliquerIAInvite(s.ia);
if(h&&h.seul&&brouillardActif()&&enVie(campLocal()))retenirBase(cleVue(campLocal()));
else if(h&&brouillardActif()&&enVie(campLocal())&&savoirPartage(campLocal()))retenirConnus(cleVue(campLocal()));
dangersInvite();
for(const p of s.projectiles)projectileDepuisReseau(p);
for(const f of s.effets){effetRecuDe=f.baseZ||null;try{effetDepuisReseau(f);}catch(err){console.warn('[Réseau] effet illisible :',err);}}
effetRecuDe=undefined;
if(selection.some(e=>e.mort))selectionner(selection.filter(e=>!e.mort));
invite.appliques++;
}
const lerpR=(a,b,f)=>a+(b-a)*f;
const lerpAngleR=(a,b,f)=>a+diffAngle(a,b)*f;
function interpolerInvite(dt){
const I=invite,s0=I.courant,s1=I.tampon.length?I.tampon[0]:null,sp=I.precedent;
if(!s0)return;
const f=s1?Math.max(0,Math.min(1,(I.Ta-s0.T)/Math.max(1e-6,s1.T-s0.T))):0;
const ext=!s1&&sp&&s0.T>sp.T?Math.min(I.Ta-s0.T,RESEAU.extrapolationMax):0;
if(ext>0)I.extrapolations++;
const amort=Math.exp(-Math.max(0,dt)/RESEAU.lissage);
for(const e of ents){
if(e.mort)continue;
if(e.est==='batiment'){
const a=s0.batiments.get(e.id);if(!a)continue;
const b=s1&&s1.batiments.get(e.id);
e.angleT=b?lerpAngleR(a.angleT,b.angleT,f):a.angleT;
continue;
}
const a=s0.unites.get(e.id);if(!a)continue;
const b=s1&&s1.unites.get(e.id);
let x=a.x,y=a.y,an=a.angle,at=a.angleT,alt=a.alt,vit=a.vit,extra=false;
if(b){
if(Math.hypot(b.x-a.x,b.y-a.y)>RESEAU.ecartEnorme){x=b.x;y=b.y;an=b.angle;at=b.angleT;alt=b.alt;vit=b.vit;}
else{
x=lerpR(a.x,b.x,f);y=lerpR(a.y,b.y,f);an=lerpAngleR(a.angle,b.angle,f);at=lerpAngleR(a.angleT,b.angleT,f);
if(a.alt!=null&&b.alt!=null)alt=lerpR(a.alt,b.alt,f);
if(a.vit!=null&&b.vit!=null)vit=lerpR(a.vit,b.vit,f);
}
}else if(ext>0){
const p=sp.unites.get(e.id);
if(p&&Math.hypot(a.x-p.x,a.y-p.y)<=RESEAU.ecartEnorme){
const k=ext/(s0.T-sp.T);
x=a.x+(a.x-p.x)*k;y=a.y+(a.y-p.y)*k;
an=a.angle+diffAngle(p.angle,a.angle)*k;at=a.angleT+diffAngle(p.angleT,a.angleT)*k;
if(a.alt!=null&&p.alt!=null)alt=Math.max(0,a.alt+(a.alt-p.alt)*k);
extra=true;
}
}
if(e._ext&&!extra){
const ox=e.x-x,oy=e.y-y;
if(Math.hypot(ox,oy)<RESEAU.ecartEnorme){e._ox=ox;e._oy=oy;}else{e._ox=0;e._oy=0;}
}else{e._ox*=amort;e._oy*=amort;if(Math.abs(e._ox)<0.01)e._ox=0;if(Math.abs(e._oy)<0.01)e._oy=0;}
e._ext=extra;
e.x=x+e._ox;e.y=y+e._oy;e.angle=an;e.angleT=at;
if(alt!=null)e.alt=alt;
if(vit!=null)e.vit=vit;
}
}
function avancerInvite(dt){
const I=invite,t=I.tampon;
if(I.morts){
I.morts=false;
compacter(ents,entiteVivante);
if(selection.some(e=>e.mort))selectionner(selection.filter(e=>!e.mort));
}
const der=t.length?t[t.length-1]:I.courant;
if(!der)return;
const maintenant=performance.now()/1000;
const cible=Math.min(der.T+(maintenant-der.recu),der.T+RESEAU.extrapolationMax+RESEAU.retard)-RESEAU.retard;
let pas=0;
if(!I.init){I.Ta=Math.max(t.length?t[0].T:der.T,cible);I.init=true;}
else if(!I.pause){
const ecart=cible-I.Ta;
if(ecart>1.5){pas=ecart;I.Ta=cible;I.recalages++;}
else{pas=Math.max(0,dt*(1+Math.max(-0.3,Math.min(0.3,ecart*2))));I.Ta+=pas;}
}
else I.Ta=Math.max(I.Ta,der.T);
I.Ta=Math.min(I.Ta,der.T+RESEAU.extrapolationMax);
temps=I.Ta;
while(t.length&&t[0].T<=I.Ta){
const s=t.shift();
appliquerInstantane(s);
I.precedent=I.courant;I.courant=s;
}
if(I.memoires.length)viderMemoiresInvite();
interpolerInvite(dt);
majGaleriesInvite();
majExtracteursInvite();
viderInterceptionsInvite();
const P=projectiles;
ouvrirVues();
try{
for(let i=0;i<P.length;i++){
const p=P[i];
p.t+=pas;
if(p.cible)guiderProjectile(p,pas);
if(p.t>=p.duree){p.fini=true;effetsImpact(p);}
}
}finally{vuesDuPas=null;}
compacter(projectiles,projectileEnVol);
for(let i=0;i<effets.length;i++)effets[i].vie-=pas;
compacter(effets,effetVivant);
I.verifT-=pas;
if(I.verifT<=0){I.verifT=1;if(!partieFinie&&!MISSION)verifierFin();}
}
function recevoirEvenementInvite(ev){
if(!ev||typeof ev!=='object')return;
switch(ev.t){
case 'message':if(ev.camp===campLocal()&&typeof ev.texte==='string')message(ev.texte.slice(0,200),ev.genre==='alerte'||ev.genre==='succes'?ev.genre:'info');break;
case 'alerte':if(ev.camp===campLocal())alertes[ev.camp]={t:temps,x:bornerNb(ev.x,0,LARG,LARG/2),y:bornerNb(ev.y,0,HAUT,HAUT/2)};break;
case 'pause':majPauseInvite(ev.oui===true);break;
case 'minerai':if(Array.isArray(ev.r)&&ev.r.length<=noeuds.length)ev.r.forEach((v,i)=>{const n=noeuds[i];if(n&&estNombre(v))n.reste=Math.max(0,Math.min(n.max||v,v));});break;
case 'bilan':recevoirBilan(ev);break;
case 'son':if(ev.cle==='alerte'&&(ev.camp==='tous'||ev.camp===campLocal())&&(iaHostileActive()||(connexions!==null&&calculActif())))appelMusique('alerte');break;
case 'memoire':recevoirMemoireInvite(ev);break;
case 'interception':recevoirInterceptionInvite(ev);break;
}
}
const RE_CLE_INTERCEPTION= /^\d{1,5}@[0-9.e+-]{1,26}$/;
function interceptionRecue(ev){
if(!ev||ev.camp!==campLocal()||!aCle(camps,ev.camp))return null;
const P=Array.isArray(ev.propositions)?ev.propositions:null,R=Array.isArray(ev.resultats)?ev.resultats:null;
if(!P||!R||P.length>MAX_INTERCEPTIONS_RESEAU||R.length>MAX_INTERCEPTIONS_RESEAU)return null;
const campOk=c=>CAMPS_JOUEURS.includes(c)&&aCle(camps,c);
const t=v=>estNombre(v)?bornerNb(v,0,1e7,0):null;
const e15=v=>entierEntre(v,0,15);
const propositions={},resultats={};
for(const p of P){
if(!p||typeof p.cle!=='string'||!RE_CLE_INTERCEPTION.test(p.cle)||!entierEntre(p.galerie,1,65535)||!campOk(p.tireur))return null;
if(t(p.t0)===null||t(p.depart)===null||!e15(p.n)||!(p.reponse===null||p.reponse===true||p.reponse===false))return null;
if(typeof p.lourd!=='boolean'||(p.lourd&&p.n!==1))return null;
propositions[p.cle]={cle:p.cle,camp:ev.camp,galerie:p.galerie,tireur:p.tireur,gx:bornerNb(p.gx,0,LARG,0),gy:bornerNb(p.gy,0,HAUT,0),
t0:t(p.t0),depart:t(p.depart),n:p.n,reponse:p.reponse,lourd:p.lourd,genre:p.lourd?'zenith':'parasol'};
}
const compteurs=['n','missiles','horsZone','sansMunition','tires','rencontres','abattus','parAllie'];
for(const r of R){
if(!r||typeof r.cle!=='string'||!RE_CLE_INTERCEPTION.test(r.cle)||!entierEntre(r.galerie,1,65535)||!campOk(r.tireur))return null;
if(!compteurs.every(k=>e15(r[k])))return null;
if(!(r.impactT===null||estNombre(r.impactT))||!(r.t===null||estNombre(r.t)))return null;
if(!GENRES_BATTERIES.includes(r.genre)||typeof r.lourd!=='boolean'||r.lourd!==(r.genre==='zenith'))return null;
const x={cle:r.cle,galerie:r.galerie,tireur:r.tireur,impactT:t(r.impactT),t:t(r.t),genre:r.genre,lourd:r.lourd};
for(const k of compteurs)x[k]=r[k];
resultats[r.cle]=x;
}
return{T:estNombre(ev.T)?ev.T:0,propositions,resultats};
}
function recevoirInterceptionInvite(ev){
const d=interceptionRecue(ev);if(!d)return;
const L=invite.interceptions;
L.push(d);while(L.length>RESEAU.interceptionsMax)L.shift();
viderInterceptionsInvite();
}
function viderInterceptionsInvite(){
const L=invite.interceptions;
while(L.length&&(!invite.init||L[0].T<=invite.Ta+1e-6))appliquerInterceptionInvite(L.shift());
}
function appliquerInterceptionInvite(d){
const C=camps[campLocal()];if(!C)return;
const loc=invite.reponsesLocales,maintenant=performance.now();
for(const cle in loc){
const p=d.propositions[cle],l=loc[cle];
if(!p||p.reponse===l.oui||maintenant-l.t>2000)delete loc[cle];
else p.reponse=l.oui;
}
C.interception={propositions:d.propositions,resultats:d.resultats};
}
function recevoirBilan(ev){
if(!ev.stats||typeof ev.stats!=='object')return;
const st={};
for(const id of CAMPS_JOUEURS){
const v=aCle(ev.stats,id)?ev.stats[id]:null;
if(v&&typeof v==='object')st[id]={produites:entierEntre(v.produites,0,1e6)?v.produites:0,perdues:entierEntre(v.perdues,0,1e6)?v.perdues:0,
detruites:entierEntre(v.detruites,0,1e6)?v.detruites:0};
}
enLigne.bilan={stats:st,temps:bornerNb(ev.temps,0,1e7,null)};
if(enLigne.issueFin)rendreFinEnLigne();
}
function brancherInvite(salon){
salonInvite=salon;
const G=mondes?mondes.invite:null;
salon.on('etat',s=>recevoirInstantane(s));
salon.on('evenement',ev=>dansMonde(G,()=>recevoirEvenementInvite(ev)));
}
function envoyerOrdreInvite(camp,ordre){
if(camp!==campLocal())return{ok:false,motif:'Ordre refusé.',code:'reserve'};
if(!ordre||typeof ordre!=='object'||Array.isArray(ordre))return{ok:false,motif:'Ordre illisible.',code:'invalide'};
if(ordre.type==='pause')return ordre.oui===undefined?{ok:false,motif:'Seul l’hôte peut mettre la partie en pause.',code:'reserve',genre:'alerte'}
:{ok:false,motif:'Pause réservée à l’hôte.',code:'reserve'};
if(ordre.type==='abandon'){try{if(salonInvite)salonInvite.quitter();}catch(err){}oublierSiegeInvite();location.href=location.pathname+adresseSansSalon();return{ok:true};}
if(ordre.type==='alliance'||ordre.type==='proposerTreve')return{ok:false,motif:'Réservé à l’hôte.',code:'reserve'};
let lienEnvoye=null;
if(ordre.type==='lancerSatellite'||ordre.type==='rechercherModele'||ordre.type==='attaqueModele'||ordre.type==='defenseModele'||ordre.type==='gardeFou'||ordre.type==='delegue'||ordre.type==='purger'
||ordre.type==='demanderLien'||ordre.type==='repondreLien'||ordre.type==='couperLien'||ordre.type==='antivirus'||ordre.type==='treveHostile'){
let v;
try{v=validerOrdre(camp,ordre);}catch(err){v={motif:'Ordre illisible.',code:'invalide'};}
if(v.motif)return{ok:false,motif:v.motif,code:v.code,genre:v.genre};
const lien=ordre.type.endsWith('Lien');
if(lien||['antivirus','purger','treveHostile'].includes(ordre.type)){
const cle=(lien?[ordre.type,ordre.allie,ordre.oui,etatLien(camp,ordre.allie).etat]:[ordre.type,ordre.ids||ordre.oui]).join(),t=performance.now();
if(invite.dernierLien!==null&&invite.dernierLien.cle===cle&&t-invite.dernierLien.t<1000)return{ok:true};
lienEnvoye={cle,t};
}
}
let reponseLocale=null;
if(ordre.type==='fabriquerMissileLourd'||ordre.type==='fabriquerMissile'||ordre.type==='tirGalerie'||ordre.type==='fabriquerMunition'||ordre.type==='repondreInterception'){
if(!galeriesActives())return{ok:false,motif:MOTIF_SANS_GALERIES,code:'galerie',genre:'info'};
let v;
try{v=validerOrdre(camp,ordre);}catch(err){v={motif:'Ordre illisible.',code:'invalide'};}
if(v.motif)return{ok:false,motif:v.motif,code:v.code,genre:v.genre};
if(ordre.type==='repondreInterception'){
const E=camps[camp].interception;
reponseLocale=typeof ordre.cle==='string'?E.propositions[ordre.cle]:propositionOuverte(camp);
}
}
const C=camps[camp];
if(C&&C.elimine)return{ok:false,motif:'Votre camp est éliminé : vous êtes spectateur.',code:'elimine',genre:'info'};
if(ordre.type==='capturer'||ordre.type==='occuper'||ordre.type==='sortir'){
let v;
try{v=validerOrdre(camp,ordre);}catch(err){v={motif:'Ordre illisible.',code:'invalide'};}
if(v.motif)return{ok:false,motif:v.motif,code:v.code,genre:v.genre};
}
if(ordre.type==='construire'&&typeof ordre.bat==='string'&&Object.prototype.hasOwnProperty.call(BATIMENTS,ordre.bat)){
const D=BATIMENTS[ordre.bat];
if(D.requiert&&!ents.some(b=>b.camp===camp&&b.type===D.requiert&&!b.enCours&&!b.mort))
return{ok:false,motif:'Nécessite : '+BATIMENTS[D.requiert].nom+'.',code:'requis',genre:'alerte'};
}
if(ordre.type==='pouvoir'&&C&&typeof ordre.cle==='string'){
const P=(POUVOIRS[C.faction]||[]).find(p=>p.cle===ordre.cle);
if(P&&pouvoirsActifs[camp]){
if(!(C.points>=P.cout))return{ok:false,motif:'Points de commandement insuffisants.',code:'points'};
if(C.recharges&&(C.recharges[ordre.cle]||0)>0)return{ok:false,motif:'Pouvoir en recharge.',code:'recharge'};
}
}
const m=ordreVersReseau(ordre);
if(!m)return{ok:false,motif:'Ordre illisible.',code:'invalide'};
const s=salonInvite?salonInvite.envoyerOrdre(m):0;
if(!s)return{ok:false,motif:'Trop d’ordres à la fois : ordre non envoyé.',code:'debit',genre:'alerte'};
if(lienEnvoye)invite.dernierLien=lienEnvoye;
if(reponseLocale){
reponseLocale.reponse=ordre.oui===true;
invite.reponsesLocales[reponseLocale.cle]={oui:ordre.oui===true,t:performance.now()};
}
const retour=retourOrdreLocal(ordre);
return retour?{ok:true,envoye:s,retour}:{ok:true,envoye:s};
}
function retourOrdreLocal(o){
const m=(x,y,couleur)=>[{x,y,couleur}];
const ent=id=>typeof id==='number'?invite.index.get(id)||null:null;
if(o.type==='ralliement')return m(o.x,o.y,'#7dff8a');
if(o.type==='attaqueDeplacement')return m(o.x,o.y,'#ff6b4a');
if(o.type!=='droit')return null;
const mes=(Array.isArray(o.ids)?o.ids:[]).map(ent).filter(Boolean);
if(!mes.some(e=>e.est==='unite'))return m(o.x,o.y,'#7dff8a');
const cible=o.cibleId===undefined?entiteSous(o.x,o.y,connueLocale):ent(o.cibleId);
if(cible&&hostile(campLocal(),pourCurseur(cible).camp)&&connueLocale(cible))return m(cible.x,cible.y,'#ff6b4a');
const n=noeuds.find(k=>k.reste>0&&Math.hypot(k.x-o.x,k.y-o.y)<k.rayon+10);
if(n&&mes.some(e=>e.def.collecteur))return m(n.x,n.y,'#5fc3e4');
return m(o.x,o.y,'#7dff8a');
}
function preparerMondeInvite(listeCamps,campId){
camps={};
for(const k of listeCamps)camps[k.id]={id:k.id,faction:k.faction,equipe:k.equipe,couleur:couleurDuCamp(k.id),ia:!!k.ia,
elimine:false,elimineT:null,emplacement:k.emplacement!=null?k.emplacement:null,reserves:0,points:0,recharges:{}};
camps.N={id:'N',faction:'neutre',reserves:0,points:0,recharges:{}};
camps.X={id:'X',faction:'aliens',reserves:0,points:0,recharges:{}};
ents=[];projectiles=[];effets=[];evenements=[];selection=[];groupes={};mode=null;
temps=0;enPause=false;partieFinie=false;statsCamps={};issuePartie=null;
population={J:0,I:0,K:0,L:0,N:0,X:0};
for(const id of CAMPS_JOUEURS)population[id]=0;
for(const k in alertes)delete alertes[k];
popMax=POP_PAR_CAMPS[listeCamps.length]||60;
campJoueur=campId;roleMonde='invite';journalReseau=null;iaHostile=null;
reinitialiserBrouillard();
reinitialiserInvite();
}
function nouveauMonde(role){return{role,muet:false,grille:new Uint8Array(grille.length),alertes:{}};}
function sauverMonde(m){
if(!m)return;
Object.assign(m,{ents,projectiles,effets,evenements,camps,temps,prochainId,campJoueur,selection,groupes,mode,enPause,partieFinie,
population,noeuds,statsCamps,issuePartie,journal:journalReseau,alertes:Object.assign({},alertes),memoireVue,brouillardT,connexions,iaHostile,baseEssai});
m.grille.set(grille);
}
function chargerMonde(m){
ents=m.ents;projectiles=m.projectiles;effets=m.effets;evenements=m.evenements;camps=m.camps;temps=m.temps;
prochainId=m.prochainId;campJoueur=m.campJoueur;selection=m.selection;groupes=m.groupes;mode=m.mode;
enPause=m.enPause;partieFinie=m.partieFinie;population=m.population;noeuds=m.noeuds;statsCamps=m.statsCamps;
issuePartie=m.issuePartie;journalReseau=m.journal;
memoireVue=m.memoireVue||{};brouillardT=m.brouillardT||0;connexions=m.connexions||null;
iaHostile=m.iaHostile||null;baseEssai=m.baseEssai||0;vuesDuPas=null;
grille.set(m.grille);
for(const k in alertes)delete alertes[k];
Object.assign(alertes,m.alertes);
roleMonde=m.role;mondeMuet=m.muet;mondeCourant=m;
}
function dansMonde(m,fn){
if(!m||m===mondeCourant)return fn();
const avant=mondeCourant;
sauverMonde(avant);chargerMonde(m);
try{return fn();}
finally{sauverMonde(m);chargerMonde(avant);}
}
function pasEcho(dt){
dansMonde(mondes.hote,()=>{
if(!enPause&&!partieFinie)miseAJour(dt);
ticHote();
if(echo.apresPasHote)echo.apresPasHote();
});
avancerInvite(dt);
if(echo.apresPasInvite)echo.apresPasInvite(dt);
}
function boucleReseau(dt,brut,ts){
if(modeReseau==='echo'){
if(!echo.pret)return;
if(!echo.piloteExterne)pasEcho(dt);
}else if(modeReseau==='hote')avancerHote(performance.now());
else if(modeReseau==='invite')pasInvite(dt);
enLigne.rafT=performance.now();
deplacerCamera(Math.min(0.05,brut));
dessiner(roleMonde==='invite'?(invite.pause?0:dt):(enPause||partieFinie?0:dt));
if(interfaceAJour||ts-interfaceT>=100||ts<interfaceT){
interfaceAJour=false;interfaceT=ts;
majBarre();majPanneau();majFabrique();
majFenetreDefense();
majEncartLien();
majEncartTreve();
majFenetreIA();
if(modeReseau!=='echo')majEtatReseau();
}
}
function chargerScriptReseau(){
if(window.Reseau)return Promise.resolve();
return new Promise((ok,ko)=>{
const s=document.createElement('script');
s.src='reseau.js'+(VERSION_FICHIERS?'?v='+encodeURIComponent(VERSION_FICHIERS):'');
s.onload=()=>window.Reseau?ok():ko(new Error('reseau.js chargé sans window.Reseau'));
s.onerror=()=>ko(new Error('reseau.js introuvable'));
document.head.appendChild(s);
});
}
async function lancerEcho(params){
if(carteHorsLigne(CARTE)){echo.pret=false;echo.erreur='Cette carte ne se joue pas en ligne.';console.warn('[Echo] '+echo.erreur);el('menu').classList.remove('cache');afficherEscarmouche();return;}
modeReseau='echo';echo.pret=false;echo.erreur=null;
galeriesEnLigne=params.get('galeries')==='1';
calculEnLigne=params.get('calcul')==='1';
iaHostileEnLigne=calculEnLigne&&params.get('iahostile')==='1';
prevoirVignettesHostile(iaHostileEnLigne);
window.enregistrerVictoire=()=>{};
try{
await chargerScriptReseau();
declarerTypesReseau();
const n=(k,d)=>{const v=parseFloat(params.get(k));return isFinite(v)&&v>=0?v:d;};
echo.bus=Reseau.simuler({retard:n('retard',150),gigue:n('gigue',30),perte:Math.min(1,n('perte',5)/100)});
let nb=Math.min(emplacementsCarte(CARTE).length,params.get('camps')==='2'?2:4)>=4?4:2;
const nv=parseInt(params.get('camps'),10),maxEcho=campsMaxEnLigne(CARTE);
if(maxEcho>4&&nv>4)nb=Math.min(maxEcho,nv);
let config=[{id:'J',faction:'halden',equipe:'A',ia:false},{id:'I',faction:'karsk',equipe:'B',ia:false}];
if(nb>=4)config.push({id:'K',faction:'karsk',equipe:'C',ia:true},{id:'L',faction:'halden',equipe:'D',ia:true});
for(let i=4;i<nb;i++)config.push({id:CAMPS_JOUEURS[i],faction:i%2?'karsk':'halden',equipe:EQUIPES_SOLO[i],ia:true});
if(params.get('equipes')==='2')for(const k of config)k.equipe='JKMP'.includes(k.id)?'A':'B';
surprise.demandee=false;
if(echo.reprise){
mondes=null;mondeCourant=null;roleMonde='hote';mondeMuet=false;
const r=Sauvegarde.poserReprise(echo.reprise,{campLocal:'J',tenus:['I']});
Sauvegarde.entrerDansPartie(r,{enLigne:true});
config=campsEnJeu().map(id=>({id,faction:camps[id].faction,equipe:camps[id].equipe,ia:camps[id].ia}));
}else{
demarrer('halden',config);
confierCampAOrdinateur('J',difficulte);
camps.I.ia=false;
}
mondes={hote:nouveauMonde('hote'),invite:nouveauMonde('invite')};
mondes.hote.muet=true;
mondeCourant=mondes.hote;roleMonde='hote';
sauverMonde(mondes.hote);
const publics=config.map(k=>({id:k.id,faction:camps[k.id].faction,equipe:camps[k.id].equipe,couleur:camps[k.id].couleur,ia:camps[k.id].ia,emplacement:camps[k.id].emplacement}));
for(const e of ents)if(e.est==='batiment')empreinteBatiment(e,false);
noeuds=noeuds.map(k=>Object.assign({},k));
preparerMondeInvite(publics,'I');
mondes.invite.role='invite';
sauverMonde(mondes.invite);chargerMonde(mondes.invite);
const emplacements=config.map(k=>({camp:k.id,equipe:EQUIPES_SOLO.indexOf(k.equipe)+1,type:k.id==='J'||k.id==='I'?'humain':'ordinateur',faction:k.faction}));
const hote=await Reseau.creerSalon({versionJeu:VERSION_FICHIERS,carte:CARTE.id,emplacements,siegeHote:0,pseudonyme:'Hôte',placesLibres:'ordinateur'});
const inv=await Reseau.rejoindre(hote.code,'Invité',{versionJeu:VERSION_FICHIERS,memoriser:false});
echo.salonHote=hote;echo.salonInvite=inv;
brancherHote(hote);brancherInvite(inv);
const lance=hote.lancer(Object.assign({carte:CARTE.id,camps:publics},reglagesSalon()),{forcer:true});
if(!lance||!lance.ok)throw new Error('lancement refusé : '+JSON.stringify(lance));
if(inv.camp&&inv.camp!=='I')console.warn('[Echo] siège de l’invité inattendu :',inv.camp);
definirCampLocal('I');
const base=basesCarte.I;
if(base)centrerSur((base.c+1.5)*TUILE,(base.r+1.5)*TUILE+120);
preparerRenduPartie();
dansMonde(mondes.hote,()=>ticHote(true));
echo.pret=true;
message('Mode d’essai ?echo : vous jouez l’invité (camp '+nomCamp('I')+') ; l’hôte simule dans la même page.','succes');
}catch(err){
echo.erreur=String(err&&err.message||err);
console.warn('[Echo] impossible de lancer le mode d’essai :',err);
message('Mode ?echo impossible : '+echo.erreur,'alerte');
}
}
if(el('ecranSalon')&&!ECRANS.includes('ecranSalon'))ECRANS.push('ecranSalon');
const pseudosEnLigne={};
const enLigne={vue:null,salon:null,config:null,erreur:'',info:'',occupe:false,finMontree:false,spectateur:false,
finGlobale:false,finGlobaleT:0,suspendu:false,injoignable:false,deconnecte:false,arret:null,pasT:0,rafT:0,cacheT:0,titre:''};
const CLE_PSEUDO='frontDeSel.pseudo';
function lirePseudo(){try{const v=localStorage.getItem(CLE_PSEUDO);return v?Reseau.nettoyerPseudo(v):'';}catch(err){return '';}}
function memoriserPseudo(v){try{localStorage.setItem(CLE_PSEUDO,String(v).slice(0,16));}catch(err){}}
const memoireSiege=code=>{try{return window.Reseau&&Reseau.memoire?Reseau.memoire(code):null;}catch(err){return null;}};
const opposeFaction=f=>f==='halden'?'karsk':'halden';
const nomFactionSalon=f=>f==='halden'?'Halden':f==='karsk'?'Karsk':'Aléatoire';
function optionsServeur(){const s=new URLSearchParams(location.search).get('srv');return s?{serveur:s}:{};}
function empreinteCarte(){
let h=2166136261;
for(let i=0;i<grille.length;i++){h^=grille[i];h=Math.imul(h,16777619);}
return(CARTE?CARTE.id:'?')+':'+(h>>>0).toString(36)+':'+grille.length;
}
const PHRASE_SOLO='En ligne : escarmouche seulement. Les campagnes et le mode Surprises restent réservés au jeu en solo '+
'(leurs scènes, leurs dialogues et l’alliance contre les envahisseurs supposent un seul joueur).';
const PHRASE_LIMITES='Serveur public gratuit, sans garantie et sans chiffrement : n’indiquez qu’un pseudonyme. '+
'La partie tourne dans le navigateur de l’hôte, qui doit garder son onglet ouvert jusqu’à la fin.';
const MOTIFS_SALON={pasAssezDeJoueurs:'Il faut au moins deux joueurs humains.',pasPrets:'Tous les joueurs ne sont pas prêts.',
dejaLancee:'La partie est déjà lancée.',siegeOccupe:'Cette place vient d’être prise.',commencee:'La partie a commencé.',
sansReponse:'L’hôte ne répond pas.',factionInvalide:'Camp refusé.',refuse:'Demande refusée par l’hôte.'};
function texteErreurReseau(err){
if(!err)return 'Erreur inconnue.';
if(err.motif==='serveur'){
const e=err.details&&err.details.essais?err.details.essais.map(x=>x.url.replace(/^wss:\/\//,'').replace(/[:/].*$/,'')).join(', '):'';
return 'Aucun serveur n’est joignable'+(e?' (essayés : '+e+')':'')+'. Vérifiez la connexion à Internet ; un pare-feu peut bloquer les WebSockets sécurisés.';
}
return err.message||String(err);
}
function etapeConnexion(e){
if(!e||typeof e.texte!=='string'||!enLigne.occupe)return;
if(e.etape==='recherche'&&enLigne.etapeTexte==='')enLigne.etapeRecherche=e.texte;
else if(enLigne.etapeRecherche&&(e.etape==='connexion'||e.etape==='bibliotheque'))return;
enLigne.etapeTexte=e.texte.slice(0,120);
rendreSalon();
}
function montrerSalon(vue){enLigne.vue=vue;montrerEcran('ecranSalon');rendreSalon();}
function configSalonDefaut(){
const f=(configEcran||lireConfigCamps()).joueur.faction;
if(campsMaxEnLigne(CARTE)>4)return{hote:{faction:f,equipe:'A'},autres:Array.from({length:campsMaxEnLigne(CARTE)-1},
(_,i)=>({type:i===0?'humain':'aleatoire',equipe:EQUIPES_SOLO[i+1]}))};
return{hote:{faction:f,equipe:'A'},autres:[{type:'humain',equipe:'B'},{type:'ferme',equipe:'C'},{type:'ferme',equipe:'D'}]};
}
const TYPES_EMPL_SALON=[['humain','Joueur (en attente)'],['halden','Ordinateur Halden'],['karsk','Ordinateur Karsk'],['aleatoire','Ordinateur aléatoire'],['ferme','Fermé']];
function typesEmplSalon(i){
const a=enLigne.reprise&&enLigne.config?enLigne.config.autres[i]:null;
if(a&&a.choix)return TYPES_EMPL_SALON.filter(t=>a.choix.includes(t[0]));
return i+1>=HUMAINS_MAX_EN_LIGNE?TYPES_EMPL_SALON.filter(t=>t[0]!=='humain'):TYPES_EMPL_SALON;
}
function emplacementsSalon(cfg){
const EQ=equipesEnLigne(CARTE);
const r=[{camp:'J',equipe:EQ.indexOf(cfg.hote.equipe)+1,type:'humain',faction:cfg.hote.faction}];
cfg.autres.slice(0,campsMaxEnLigne(CARTE)-1).forEach((a,i)=>{
const camp=CAMPS_JOUEURS[i+1],equipe=EQ.indexOf(a.equipe)+1;
if(a.type==='humain'&&i+1>=HUMAINS_MAX_EN_LIGNE)r.push({camp,equipe,type:'ferme',faction:null});
else if(a.type==='humain')r.push({camp,equipe,type:'humain',faction:a.faction||opposeFaction(cfg.hote.faction)});
else if(a.type==='ferme')r.push({camp,equipe,type:'ferme',faction:null});
else r.push({camp,equipe,type:'ordinateur',faction:a.type});
});
return r;
}
function appliquerRaccourciSalon(cle){
const R=raccourcisEcran().find(r=>r[0]===cle);if(!R)return;
const cfg=enLigne.config,eq=R[2];
cfg.hote.equipe=eq[0];
cfg.autres.forEach((a,i)=>{
const e=eq[i+1];
if(e==null){if(!siegeOccupe(i+1))a.type='ferme';}
else{if(a.type==='ferme')a.type=i===0?'humain':'aleatoire';a.equipe=e;}
});
pousserConfigSalon();rendreSalon();
}
function siegeOccupe(i){const s=enLigne.salon&&enLigne.salon.role==='hote'?enLigne.salon.listeSieges()[i]:null;return!!(s&&s.id&&!s.hote);}
function pousserConfigSalon(){
const S=enLigne.salon;if(!S||S.role!=='hote'||S.etat!=='ouvert')return;
emplacementsSalon(enLigne.config).forEach((e,i)=>{
const act=S.listeSieges()[i];
const champs={equipe:e.equipe};
if(!(act.id&&!act.hote)){champs.type=e.type;champs.faction=e.faction;}
else if(act.hote)champs.faction=e.faction;
S.modifierEmplacement(i,champs);
});
}
function optionsEquipes(v,attr){return `<select ${attr}>${equipesEnLigne(CARTE).map(e => `<option value="${e}"${e === v ? ' selected' : ''}>Équipe ${e}</option>`).join('')}</select>`;}
function etatSiegeTexte(s,moi){
if(s.type==='ferme')return{t:'fermé',c:''};
if(s.type==='ordinateur')return{t:'ordinateur',c:''};
if(!s.pseudo&&!s.id&&!s.occupe)return{t:'place libre',c:''};
const lat=s.rtt!=null?' · '+Math.round(s.rtt)+' ms':'';
const pres=s.presence&&s.presence!=='la'?' · déconnecté':s.enLigne===false?' · déconnecté':'';
if(s.hote)return{t:'hôte'+(moi?' (vous)':''),c:'pret'};
return{t:(s.pret?'prêt':'pas encore prêt')+lat+pres+(moi?' (vous)':''),c:s.pret?'pret':''};
}
function rendreSalon(){
const zone=el('ecranSalon');if(!zone)return;
majOnglets();
const S=enLigne.salon,v=enLigne.vue;
const pied=`<p class="probleme" id="salonErreur">${echapper(enLigne.erreur)}</p><p class="info">${echapper(enLigne.info)}</p>`;
const notes=`<p class="note">${echapper(PHRASE_SOLO)}</p><p class="note">${echapper(PHRASE_LIMITES)}</p>`;
if(v==='heberger'&&!S){
const cfg=enLigne.config;
const rep=enLigne.reprise,fige=rep?' disabled':'';
const lignes=[`<div class="empl"><span class="pastille" style="background:${COULEURS_CAMPS.J}"></span><b class="qui">Vous (hôte)</b>
      <select data-k="hfaction"${fige}><option value="halden"${cfg.hote.faction === 'halden' ? ' selected' : ''}>Halden</option><option value="karsk"${cfg.hote.faction === 'karsk' ? ' selected' : ''}>Karsk</option></select>
      ${optionsEquipes(cfg.hote.equipe, 'data-k="hequipe"' + fige)}</div>`];
cfg.autres.forEach((a,i)=>lignes.push(`<div class="empl${a.type === 'ferme' ? ' ferme' : ''}"><span class="pastille" style="background:${a.type === 'ferme' ? 'transparent' : COULEURS_CAMPS[CAMPS_JOUEURS[i + 1]]}"></span>
      <b class="qui">Place ${i + 2}${a.ancien ? ' <span class="note">(avant : ' + echapper(a.ancien) + ')</span>' : ''}</b><select data-i="${i}" data-k="type">${typesEmplSalon(i).map(([t, n]) => `<option value="${t}"${t === a.type ? ' selected' : ''}>${n}</option>`).join('')}</select>
      ${optionsEquipes(a.equipe, `data-i="${i}" data-k="equipe"${a.type === 'ferme' || rep ? ' disabled' : ''}`)}</div>`));
zone.innerHTML=`<h2>${rep ? 'Reprendre une partie sauvegardée, en ligne' : 'Héberger une partie'}</h2>
      ${rep ? `<p class="note" id="salonReprise">${echapper(texteRepriseSalon())}</p>` : ''}
      <p class="note">Carte : <b>${echapper(CARTE.nom)}</b>${rep ? '' : ' (pour en changer : onglet « En ligne »)'}. Les ordinateurs jouent en difficulté
      <select id="salonDiff"${fige}>${Object.keys(DIFFICULTES).map(d => `<option value="${d}"${d === difficulte ? ' selected' : ''}>${{facile:'Facile', normal:'Normale', difficile:'Difficile', ultra:'Ultra'}[d] || d}</option>`).join('')}</select>.</p>
      <div class="colsSalon"><div>${rep ? '' : caseGaleriesSalon() + caseBrouillardSalon() + caseCalculSalon() + caseIAHostileSalon() + reglagesSalonHtml()}
      <label class="champ">Votre pseudonyme<input type="text" id="salonPseudo" maxlength="16" value="${echapper(lirePseudo())}" placeholder="Hôte" autocomplete="off"></label></div>
      <div><div class="raccourcis" id="salonRacc"></div><div class="emplacements">${lignes.join('')}</div></div></div>
      <p class="note">${rep ? '« Joueur (en attente) » : une place pour l’ami qui tenait ce camp. Une place de joueur restée vide au lancement est tenue par l’ordinateur.' : '« Joueur (en attente) » : une place pour un ami, qui choisira Halden ou Karsk. Une place de joueur restée vide au lancement est fermée.'}</p>
      ${notes}<div class="boutons"><button class="grand principal" id="bOuvrirSalon" type="button"${enLigne.occupe ? ' disabled' : ''}>${enLigne.occupe ? echapper(enLigne.etapeTexte || 'Connexion au serveur…') : 'Ouvrir le salon'}</button>
      <button class="grand" id="bSalonRetour" type="button">Retour</button></div>${pied}`;
const racc=el('salonRacc');
if(!rep)for(const[cle,nom]of raccourcisEcran()){const b=document.createElement('button');b.type='button';b.className='petit';b.textContent=nom;b.onclick=()=>appliquerRaccourciSalon(cle);racc.appendChild(b);}
brancherSelectsSalon(zone);
el('salonDiff').onchange=ev=>{difficulte=ev.target.value;const d=el('difficulte');if(d)d.value=difficulte;};
brancherCaseGaleriesSalon();brancherReglagesSalon();
el('bOuvrirSalon').onclick=ouvrirSalon;
el('bSalonRetour').onclick=()=>{enLigne.erreur='';enLigne.info='';if(rep){enLigne.reprise=null;enLigne.repriseCamps=null;Sauvegarde.afficherEcran();}else afficherLigne();};
return;
}
if(v==='heberger'&&S){
const rep=enLigne.reprise;
const L=S.listeSieges(),desc=S.description();
const lignes=L.map((s,i)=>{
const d=desc.emplacements[i],et=etatSiegeTexte(Object.assign({},d,s),s.hote);
const occupe=s.id&&!s.hote,cfgA=i?enLigne.config.autres[i-1]:null;
const fac=s.hote?`<select data-k="hfaction"${rep ? ' disabled' : ''}><option value="halden"${s.faction === 'halden' ? ' selected' : ''}>Halden</option><option value="karsk"${s.faction === 'karsk' ? ' selected' : ''}>Karsk</option></select>`
:s.type==='humain'?`<span class="etatSiege">${rep ? nomFactionSalon(cfgA.faction) : occupe ? nomFactionSalon(s.faction) : 'au choix du joueur'}</span>`:'';
const type=s.hote?'':`<select data-i="${i - 1}" data-k="type"${occupe ? ' disabled' : ''}>${typesEmplSalon(i - 1).map(([t, n]) => `<option value="${t}"${t === cfgA.type ? ' selected' : ''}>${n}</option>`).join('')}</select>`;
return `<div class="empl${s.type === 'ferme' ? ' ferme' : ''}${s.hote ? ' moi' : ''}"><span class="pastille" style="background:${s.type === 'ferme' ? 'transparent' : COULEURS_CAMPS[s.camp]}"></span>
        <b class="qui">${echapper(s.hote ? (s.pseudo || 'Hôte') : occupe ? s.pseudo : 'Place ' + (i + 1))}${rep && cfgA && cfgA.ancien && !(occupe && cfgA.ancien === s.pseudo) ? ' <span class="note">(avant : ' + echapper(cfgA.ancien) + ')</span>' : ''}</b>${type}${fac}
        ${optionsEquipes(equipesEnLigne(CARTE)[s.equipe - 1], s.hote ? 'data-k="hequipe"' + (rep ? ' disabled' : '') : `data-i="${i - 1}" data-k="equipe"${s.type === 'ferme' || rep ? ' disabled' : ''}`)}
        <span class="etatSiege ${et.c}">${echapper(et.t)}</span>${occupe ? `<button class="petit" type="button" data-expulser="${i}">Retirer</button>` : ''}</div>`;
});
const pb=problemeLancementSalon();
zone.innerHTML=`<h2>${rep ? 'Salon ouvert : reprise d’une partie sauvegardée' : 'Salon ouvert'}</h2>${rep ? `<p class="note" id="salonReprise">${echapper(texteRepriseSalon())}</p>` : ''}<p class="note">Code à donner à vos amis (ou envoyez-leur le lien) :</p>
      <div class="codeSalon">${echapper(S.codeAffiche)}</div>
      <div class="boutons" style="margin-top:0"><button class="petit" id="bCopierLien" type="button">Copier le lien d’invitation</button>
      <input type="text" class="lienSalon" id="lienSalon" readonly value="${echapper(S.lien())}"></div>
      <p class="note">Serveur : ${echapper(S.serveur.nom || S.serveur.url)} · carte : ${echapper(CARTE.nom)} · ordinateurs en difficulté ${echapper(difficulte)}.</p>
      <div class="colsSalon"><div>${rep ? '' : caseGaleriesSalon() + caseBrouillardSalon() + caseCalculSalon() + caseIAHostileSalon() + reglagesSalonHtml()}${notes}</div>
      <div><div class="raccourcis" id="salonRacc"></div><div class="emplacements">${lignes.join('')}</div></div></div>
      <div class="boutons"><button class="grand principal" id="bLancerSalon" type="button"${pb ? ' disabled' : ''}>Lancer la partie</button>
      <button class="grand" id="bFermerSalon" type="button">Fermer le salon</button></div>
      <p class="probleme">${echapper(pb || '')}</p>${pied}`;
const racc=el('salonRacc');
if(!rep)for(const[cle,nom]of raccourcisEcran()){const b=document.createElement('button');b.type='button';b.className='petit';b.textContent=nom;b.onclick=()=>appliquerRaccourciSalon(cle);racc.appendChild(b);}
brancherSelectsSalon(zone);
brancherCaseGaleriesSalon();brancherReglagesSalon();
for(const b of zone.querySelectorAll('[data-expulser]'))b.onclick=()=>{S.expulser(+b.dataset.expulser,'Retiré par l’hôte.');rendreSalon();};
el('bCopierLien').onclick=()=>copierLienSalon(S.lien());
el('bLancerSalon').onclick=()=>lancerPartieSalon(el('bLancerSalon'));
el('bFermerSalon').onclick=async()=>{const s=enLigne.salon;enLigne.salon=null;enLigne.info='Salon fermé.';enLigne.config=rep?configSalonReprise(enLigne.repriseCamps):configSalonDefaut();try{await s.fermer();}catch(err){}rendreSalon();};
return;
}
if(v==='rejoindre'&&!S){
const code=enLigne.codeSaisi||'';
zone.innerHTML=`<h2>Rejoindre une partie</h2>
      <label class="champ">Code du salon<input type="text" id="salonCode" maxlength="9" value="${echapper(code)}" placeholder="K7M-4QX" autocomplete="off" style="text-transform:uppercase;letter-spacing:.1em"></label>
      <label class="champ">Votre pseudonyme<input type="text" id="salonPseudo" maxlength="16" value="${echapper(lirePseudo())}" placeholder="Joueur" autocomplete="off"></label>
      ${notes}<div class="boutons"><button class="grand principal" id="bEntrerSalon" type="button"${enLigne.occupe ? ' disabled' : ''}>${enLigne.occupe ? echapper(enLigne.etapeTexte || 'Connexion au serveur…') : 'Rejoindre'}</button>
      <button class="grand" id="bSalonRetour" type="button">Retour</button></div>${pied}`;
el('bEntrerSalon').onclick=()=>rejoindreSalon(el('salonCode').value,el('salonPseudo').value);
el('salonCode').onkeydown=el('salonPseudo').onkeydown=ev=>{if(ev.key==='Enter')el('bEntrerSalon').click();};
el('bSalonRetour').onclick=()=>{enLigne.erreur='';enLigne.info='';
const p=new URLSearchParams(location.search);
if(p.has('salon')||p.has('auto')){try{history.replaceState(null,'',location.pathname+adresseSansSalon());}catch(err){}}
afficherLigne();};
return;
}
if(v==='rejoindre'&&S){
const d=S.description()||{emplacements:[]},vusIdx=new Set();
const carteD=aCle(CARTES,d.carte)?CARTES[d.carte]:CARTE,nbD=campsMaxEnLigne(carteD),EQD=equipesEnLigne(carteD);
const empls=(Array.isArray(d.emplacements)?d.emplacements:[]).filter(s=>s&&entierEntre(s.index,0,nbD-1)&&CAMPS_JOUEURS.includes(s.camp)&&['humain','ordinateur','ferme'].includes(s.type)
&&!(s.type==='humain'&&s.index>=HUMAINS_MAX_EN_LIGNE)&&entierEntre(s.equipe,1,EQD.length)&&!vusIdx.has(s.index)&&vusIdx.add(s.index));
const repD=d.extra&&typeof d.extra==='object'&&!Array.isArray(d.extra)&&d.extra.reprise===true?(d.extra.anciens&&typeof d.extra.anciens==='object'&&!Array.isArray(d.extra.anciens)?d.extra.anciens:{}):null;
const lignes=empls.map(s=>{
const moi=s.index===S.siege,et=etatSiegeTexte(s,moi);
const libre=s.type==='humain'&&!s.occupe;
const fac=moi&&!repD?`<select id="salonFaction"><option value="halden"${s.faction === 'halden' ? ' selected' : ''}>Halden</option><option value="karsk"${s.faction === 'karsk' ? ' selected' : ''}>Karsk</option></select>`
:moi?`<span class="etatSiege">${echapper(nomFactionSalon(s.faction))}</span>`:s.type==='ferme'?'':`<span class="etatSiege">${s.occupe || s.type === 'ordinateur' || (repD && s.faction) ? echapper(nomFactionSalon(s.faction)) : ''}</span>`;
const avant=repD&&typeof repD[s.camp]==='string'&&repD[s.camp]&&repD[s.camp]!==s.pseudo?' (avant : '+repD[s.camp].slice(0,16)+')':'';
const qui=(typeof s.pseudo==='string'&&s.pseudo?s.pseudo:s.type==='ordinateur'?'Ordinateur':s.type==='ferme'?'Fermé':'Place libre')+avant;
return `<div class="empl${s.type === 'ferme' ? ' ferme' : ''}${moi ? ' moi' : ''}"><span class="pastille" style="background:${s.type === 'ferme' ? 'transparent' : couleurDuCamp(s.camp)}"></span>
        <b class="qui">${echapper(qui)}</b>${fac}
        <span class="etatSiege">équipe ${echapper(EQD[s.equipe - 1])}</span><span class="etatSiege ${et.c}">${echapper(et.t)}</span>
        ${libre ? `<button class="petit" type="button" data-siege="${Number(s.index)}">Prendre cette place</button>` : ''}</div>`;
});
const mien=empls.find(s=>s.index===S.siege)||{};
const lat=S.latence(),RH=reglagesDuDebut(d.extra);
zone.innerHTML=`<h2>Salon ${echapper(S.codeAffiche)}</h2>
      <p class="note">Carte : <b>${echapper(aCle(CARTES, d.carte) ? CARTES[d.carte].nom : 'carte inconnue')}</b> · serveur : ${echapper(S.serveur.nom || S.serveur.url)} · latence : ${lat == null ? 'mesure…' : Math.round(lat) + ' ms'}</p>
      ${d.extra && typeof d.extra === 'object' && !Array.isArray(d.extra) ? `<p class="note" id="salonReglagesHote">Réglages de l’hôte : ${echapper(texteReglages(RH, empls.filter(s => s.type !== 'ferme').map(s => s.equipe)))}.</p>${RH.collecte === 100 ? `<p class="probleme" id="salonAvertCollecte">${echapper(AVERTISSEMENT_COLLECTE_100)}</p>` : ''}` : ''}
      <div class="emplacements">${lignes.join('')}</div>
      <p class="note">${repD ? 'Partie reprise d’une sauvegarde : prenez la place du camp que vous teniez (bouton « Prendre cette place »), puis déclarez-vous prêt. Camps, équipes et réglages sont ceux de la sauvegarde ; une place de joueur restée vide sera tenue par l’ordinateur.' : 'Choisissez votre camp (Halden ou Karsk), puis déclarez-vous prêt : l’hôte lance la partie quand tous les joueurs le sont. L’hôte fixe les équipes.'}</p>
      <div class="boutons"><button class="grand principal" id="bPret" type="button">${mien.pret ? 'Je ne suis plus prêt' : 'Je suis prêt'}</button>
      <button class="grand" id="bQuitterSalon" type="button">Quitter le salon</button></div>${pied}`;
const f=el('salonFaction');
if(f)f.onchange=async()=>{enLigne.erreur='';const r=await S.demanderFaction(f.value);if(!r.accepte)enLigne.erreur=(aCle(MOTIFS_SALON,r.motif)?MOTIFS_SALON[r.motif]:'Refusé.');rendreSalon();};
for(const b of zone.querySelectorAll('[data-siege]'))b.onclick=async()=>{enLigne.erreur='';const i=+b.dataset.siege;if(!entierEntre(i,0,3))return;const r=await S.demanderSiege(i);if(!r.accepte)enLigne.erreur=(aCle(MOTIFS_SALON,r.motif)?MOTIFS_SALON[r.motif]:'Refusé.');rendreSalon();};
el('bPret').onclick=async()=>{enLigne.erreur='';const r=await S.pret(!mien.pret);if(!r.accepte)enLigne.erreur=(aCle(MOTIFS_SALON,r.motif)?MOTIFS_SALON[r.motif]:'Refusé.');rendreSalon();};
el('bQuitterSalon').onclick=async()=>{const s=enLigne.salon;enLigne.salon=null;enLigne.info='Vous avez quitté le salon.';try{await s.quitter();}catch(err){}libererVerrouSiege(s.code);rendreSalon();};
}
}
const PHRASE_GALERIES_SALON='galeries et missile lourd, Batteries Parasol et Zénith, radars, pour tous les camps, ordinateurs compris';
function caseGaleriesSalon(){
return `<label class="champ" style="flex-direction:row;align-items:center;gap:.5em"><input type="checkbox" id="salonGaleries"${galeriesEnLigne ? ' checked' : ''}>
    <span><b>Galeries de tir</b> <span class="note">(${echapper(PHRASE_GALERIES_SALON)})</span></span></label>`;
}
function brancherCaseGaleriesSalon(){
const c=el('salonGaleries');
if(c)c.onchange=()=>{galeriesEnLigne=c.checked===true;publierReglagesSalon();};
const b=el('salonBrouillard');
if(b)b.onchange=()=>{brouillardEnLigne=b.checked===true;publierReglagesSalon();};
const q=el('salonCalcul');
if(q)q.onchange=()=>{calculEnLigne=q.checked===true;majCaseIAHostileSalon();publierReglagesSalon();};
const h=el('salonIAHostile');
if(h)h.onchange=()=>{iaHostileEnLigne=h.checked===true;publierReglagesSalon();};
}
const PHRASE_CALCUL_SALON='centrales, laboratoire, centres de données, modèles, attaques et dérive, pour chaque joueur et chaque ordinateur (sauf Facile)';
function caseCalculSalon(){
return `<label class="champ" style="flex-direction:row;align-items:center;gap:.5em"><input type="checkbox" id="salonCalcul"${calculEnLigne ? ' checked' : ''}>
    <span><b>Bâtiments d’IA</b> <span class="note">(${echapper(PHRASE_CALCUL_SALON)})</span></span></label>`;
}
const PHRASE_IA_HOSTILE_SALON='contenu secret : à vous de le découvrir en jouant';
function caseIAHostileSalon(){
return `<label class="champ${calculEnLigne ? '' : ' inactif'}" style="flex-direction:row;align-items:center;gap:.5em"><input type="checkbox" id="salonIAHostile"${iaHostileEnLigne ? ' checked' : ''}${calculEnLigne ? '' : ' disabled'}>
    <span><b>IA hostile</b> <span class="note"><span id="salonIAHostileSans"${calculEnLigne ? ' hidden' : ''}>Cochez d’abord « Bâtiments d’IA ». </span>(${echapper(PHRASE_IA_HOSTILE_SALON)})</span></span></label>`;
}
function majCaseIAHostileSalon(){
const h=el('salonIAHostile'),x=el('salonIAHostileSans');
if(!h)return;
h.disabled=!calculEnLigne;h.closest('label').classList.toggle('inactif',!calculEnLigne);
if(x)x.hidden=calculEnLigne;
}
function caseBrouillardSalon(){
return `<label class="champ" style="flex-direction:row;align-items:center;gap:.5em"><input type="checkbox" id="salonBrouillard"${brouillardEnLigne ? ' checked' : ''}>
    <span><b>Brouillard de guerre</b> <span class="note">(chacun ne voit que les alentours de ses bâtiments et de ses unités, et de la base de ses coéquipiers&nbsp;; deux coéquipiers qui se connectent partagent toute leur vue. ${echapper(phraseBrouillardIA())})</span></span></label>`;
}
const AVERTISSEMENT_COLLECTE_100='Collecteurs à 100 : le revenu de tous les camps double, ordinateurs compris. Les parties sont nettement plus courtes (entre ordinateurs : 4 à 7 minutes au lieu de 10 à 15) et l’ordinateur n’est réglé que pour 50.';
function reglagesSalon(){
const R={galeries:galeriesEnLigne===true,reserves:reservesDepart,collecte:chargeCollecteurs===100?100:COLLECTEUR_HABITUEL.capacite};
if(brouillardEnLigne===true)R.brouillard=true;
if(calculEnLigne===true)R.calcul=true;
if(calculEnLigne===true&&iaHostileEnLigne===true)R.iahostile=true;
if(enLigne.reprise&&enLigne.repriseCamps){R.reprise=true;R.anciens={};for(const c of enLigne.repriseCamps)if(c.pseudo&&c.id!=='J')R.anciens[c.id]=String(c.pseudo).slice(0,16);}
return R;
}
function donneesLancementSalon(publics){return Object.assign({carte:CARTE.id,empreinte:empreinteCarte(),camps:publics,difficulte},reglagesSalon());}
function reglagesDuDebut(d){
const o=d&&typeof d==='object'&&!Array.isArray(d)?d:{};
const R={galeries:o.galeries===true,collecte:o.collecte===100?100:COLLECTEUR_HABITUEL.capacite,
reserves:typeof o.reserves==='number'&&RESERVES_DEPART_CHOIX.includes(o.reserves)?o.reserves:null};
if(o.brouillard===true)R.brouillard=true;
if(o.calcul===true)R.calcul=true;
if(o.calcul===true&&o.iahostile===true)R.iahostile=true;
return R;
}
function appliquerReglagesInvite(debut){
const R=reglagesDuDebut(debut);
galeriesEnLigne=R.galeries;
brouillardEnLigne=R.brouillard===true;
calculEnLigne=R.calcul===true;
iaHostileEnLigne=R.iahostile===true;
appliquerChargeCollecteurs(R.collecte);
return R;
}
function texteReglages(R,equipes){
return(R.reserves==null?'':'réserves de départ '+R.reserves.toLocaleString('fr-FR')+' · ')+'collecteurs : '+R.collecte+' par voyage · galeries de tir : '+(R.galeries?'oui':'non')
+(R.brouillard===true?' · brouillard de guerre : oui'+(Array.isArray(equipes)&&new Set(equipes).size<equipes.length?' · connexion entre alliés : oui':''):'')
+(R.calcul===true?' · bâtiments d’IA : oui':'')
+(R.iahostile===true?' · IA hostile : oui':'');
}
function messageReglagesEnLigne(R){
const L=[];
if(R.reserves!=null&&R.reserves!==RESERVES_DEPART_DEFAUT)L.push('réserves de départ '+R.reserves.toLocaleString('fr-FR'));
if(R.collecte===100)L.push('collecteurs à 100 par voyage (revenu doublé pour tous)');
if(R.calcul===true)L.push('bâtiments d’IA (chaque joueur peut bâtir centrale, laboratoire et centres de données)');
if(R.iahostile===true)L.push('IA hostile ('+PHRASE_IA_HOSTILE_SALON+')');
if(R.brouillard===true)L.push('brouillard de guerre'+(campsIA().length?' ('+(ordinateursVoientTout()?'l’ordinateur, lui, voit toute la carte':'l’ordinateur joue lui aussi dans le brouillard')+')':''));
return L.length?'Réglages de l’hôte : '+L.join(' ; ')+'.':null;
}
function reglagesSalonHtml(){
const res=RESERVES_DEPART_CHOIX.map(v=>`<option value="${v}"${v === reservesDepart ? ' selected' : ''}>${v.toLocaleString('fr-FR')}${v === RESERVES_DEPART_DEFAUT ? ' (habituel)' : ''}</option>`).join('');
return `<div><label class="champ">Réserves de départ<select id="salonReserves">${res}</select></label>
    <label class="champ">Charge des collecteurs<select id="salonCollecte"><option value="50"${chargeCollecteurs === 100 ? '' : ' selected'}>50 (habituel)</option><option value="100"${chargeCollecteurs === 100 ? ' selected' : ''}>100</option></select></label></div>
    ${chargeCollecteurs === 100 ? `<p class="probleme" id="salonAvertCollecte">${echapper(AVERTISSEMENT_COLLECTE_100)}</p>` : ''}`;
}
function brancherReglagesSalon(){
const r=el('salonReserves'),k=el('salonCollecte');
if(r)r.onchange=()=>{reservesDepart=reservesDepartValides(r.value);const c=el('reservesDepart');if(c)c.value=String(reservesDepart);publierReglagesSalon();rendreSalon();};
if(k)k.onchange=()=>{chargeCollecteurs=k.value==='100'?100:COLLECTEUR_HABITUEL.capacite;const c=el('chargeCollecteurs');if(c)c.value=String(chargeCollecteurs);publierReglagesSalon();rendreSalon();};
}
function publierReglagesSalon(){
const S=enLigne.salon;
if(S&&S.role==='hote'&&S.etat==='ouvert'&&typeof S.definirExtra==='function')S.definirExtra(reglagesSalon());
}
function brancherSelectsSalon(zone){
for(const s of zone.querySelectorAll('select[data-k]'))s.onchange=()=>{
const cfg=enLigne.config,k=s.dataset.k;
if(k==='hfaction')cfg.hote.faction=s.value;
else if(k==='hequipe')cfg.hote.equipe=s.value;
else cfg.autres[+s.dataset.i][k]=s.value;
pousserConfigSalon();rendreSalon();
};
}
function copierLienSalon(lien){
const fini=ok=>{enLigne.info=ok?'Lien copié : collez-le dans un message à vos amis.':'Copie impossible : sélectionnez le lien et copiez-le (Ctrl+C).';rendreSalon();};
try{navigator.clipboard.writeText(lien).then(()=>fini(true),()=>fini(false));}
catch(err){const i=el('lienSalon');if(i){i.select();try{fini(document.execCommand('copy'));}catch(e){fini(false);}}}
}
function problemeLancementSalon(){
const S=enLigne.salon;if(!S||S.role!=='hote')return 'Salon fermé.';
const L=S.listeSieges(),humains=L.filter(s=>s.type==='humain'&&s.id);
if(humains.length<2)return 'En attente d’au moins un autre joueur.';
const pas=humains.filter(s=>!s.pret||s.presence!=='la');
if(pas.length)return pas.length===1?'En attente : '+pas[0].pseudo+' n’est pas prêt.':'En attente : '+pas.length+' joueurs ne sont pas prêts.';
if(enLigne.reprise)return null;
const pb=problemeConfiguration(listeDepuisSalon(L,false),emplacementsCarte(CARTE).length);
return pb;
}
function listeDepuisSalon(L,tirer){
return L.filter(s=>s.type==='ordinateur'||(s.type==='humain'&&s.id)).map(s=>{
let f=s.faction==='halden'||s.faction==='karsk'?s.faction:null;
if(!f)f=s.type==='ordinateur'&&tirer?(Math.random()<0.5?'halden':'karsk'):'halden';
return{id:s.camp,faction:f,equipe:equipesEnLigne(CARTE)[s.equipe-1]||'A',ia:s.type==='ordinateur',pseudo:s.type==='humain'?s.pseudo:null};
});
}
function configSalonReprise(listeCamps){
const EQ=equipesEnLigne(CARTE),max=campsMaxEnLigne(CARTE),par={};
for(const c of listeCamps)par[c.id]=c;
return{reprise:true,hote:{faction:par.J.faction,equipe:par.J.equipe},autres:Array.from({length:max-1},(_,i)=>{
const c=par[CAMPS_JOUEURS[i+1]];
if(!c)return{type:'ferme',equipe:EQ[i+1]||EQ[0],choix:['ferme']};
const humain=i+1<HUMAINS_MAX_EN_LIGNE&&!c.elimine;
return{type:humain&&!c.ia?'humain':c.faction,equipe:c.equipe,faction:c.faction,ancien:c.ia?null:(c.pseudo||null),choix:humain?['humain',c.faction]:[c.faction]};
})};
}
function problemeRepriseEnLigne(listeCamps){
const EQ=equipesEnLigne(CARTE),admis=CAMPS_JOUEURS.slice(0,campsMaxEnLigne(CARTE));
if(carteHorsLigne(CARTE))return 'Cette carte ne se joue pas en ligne.';
const J=listeCamps.find(c=>c.id==='J');
if(!J||J.elimine)return 'Le camp '+nomCamp('J')+', celui de l’hôte, est éliminé ou absent : cette partie ne se reprend pas en ligne.';
if(listeCamps.length<2||listeCamps.some(c=>!admis.includes(c.id)||!EQ.includes(c.equipe)||(c.faction!=='halden'&&c.faction!=='karsk')))
return 'Cette partie a des camps ou des équipes que le jeu en ligne n’accepte pas sur cette carte.';
const nbEmpl=emplacementsCarte(CARTE).length,vus=new Set();
for(const c of listeCamps){if(!entierEntre(c.emplacement,0,nbEmpl-1)||vus.has(c.emplacement))return 'Emplacements de départ illisibles dans cette sauvegarde.';vus.add(c.emplacement);}
return null;
}
function texteRepriseSalon(){
const M=enLigne.reprise&&enLigne.reprise.meta;if(!M)return '';
return 'Sauvegarde « '+(M.nom||'sans nom')+' », '+Sauvegarde.texteDuree(M.temps)+' de jeu. Camps, équipes et réglages sont ceux de la sauvegarde ('+texteReglages(reglagesDuDebut(reglagesSalon()),(enLigne.repriseCamps||[]).map(c=>c.equipe))+').'
+(M.connexions===true?' Les connexions entre alliés en cours sont gardées.':'');
}
function ouvrirSalonReprise(sv,listeCamps){
enLigne.reprise=sv;enLigne.repriseCamps=listeCamps;
enLigne.config=configSalonReprise(listeCamps);
enLigne.erreur='';enLigne.info='';
montrerSalon('heberger');
}
async function ouvrirSalon(){
if(enLigne.occupe)return;
if(carteHorsLigne(CARTE)){enLigne.erreur='Cette carte ne se joue pas en ligne : choisissez-en une autre.';rendreSalon();return;}
const saisi=(el('salonPseudo').value||'').trim(),pseudo=saisi||'Hôte';
if(saisi)memoriserPseudo(saisi);
enLigne.erreur='';enLigne.info='';enLigne.etapeTexte='';enLigne.etapeRecherche=null;enLigne.occupe=true;rendreSalon();
try{
await chargerScriptReseau();
declarerTypesReseau();
reseauOnglets();
const S=await Reseau.creerSalon(Object.assign({versionJeu:VERSION_FICHIERS,carte:CARTE.id,empreinteCarte:empreinteCarte(),etape:etapeConnexion,
emplacements:emplacementsSalon(enLigne.config),siegeHote:0,pseudonyme:pseudo,minHumains:2,placesLibres:enLigne.reprise?'ordinateur':'ferme',extra:reglagesSalon(),
arbitrer:d=>d.type==='faction'?(enLigne.reprise?'refuse':d.faction==='halden'||d.faction==='karsk'?true:'factionInvalide'):d.type==='equipe'?'refuse':true},
optionsServeur()));
enLigne.salon=S;
for(const ev of['sieges','arrivee','depart','retour','refus'])S.on(ev,()=>{if(!enJeu&&enLigne.salon===S)rendreSalon();});
S.on('fin',d=>{if(enJeu||lancementEnCours||enLigne.salon!==S)return;enLigne.salon=null;enLigne.erreur=d&&d.message?d.message:'Le salon est fermé.';rendreSalon();});
S.on('arrivee',d=>{if(!enJeu)enLigne.info=d.pseudo+' est arrivé.';});
S.on('refus',d=>{if(!enJeu&&d.motif)enLigne.info='Arrivée refusée ('+(Reseau.MESSAGES[d.motif]||d.motif)+').';});
const t=setInterval(()=>{if(enLigne.salon!==S||enJeu){clearInterval(t);return;}if(!document.querySelector('#ecranSalon select:focus'))rendreSalon();},2000);
}catch(err){
enLigne.erreur='Impossible d’ouvrir le salon : '+texteErreurReseau(err);
}
enLigne.occupe=false;rendreSalon();
}
function lancerPartieSalon(bouton){
const S=enLigne.salon;if(!S||lancementEnCours)return;
const pb=problemeLancementSalon();
if(pb){enLigne.erreur=pb;rendreSalon();return;}
const sv=enLigne.reprise,L0=S.listeSieges();
const liste=sv?enLigne.repriseCamps.map(c=>{const s=L0.find(x=>x.camp===c.id),humain=!!(s&&s.type==='humain'&&s.id)&&!c.elimine;
return{id:c.id,faction:c.faction,equipe:c.equipe,ia:!humain,pseudo:humain?s.pseudo:null,emplacement:c.emplacement};}):listeDepuisSalon(L0,true);
const empl=emplacementsCarte(CARTE),rep=!sv&&empl.length>=liste.length?repartirEmplacements(liste,empl):null;
const publics=liste.map((k,i)=>({id:k.id,faction:k.faction,equipe:k.equipe,couleur:COULEURS_CAMPS[k.id],ia:k.ia,emplacement:sv?k.emplacement:rep?rep[i]:i,pseudo:k.pseudo}));
galeriesEnLigne=galeriesEnLigne===true;
const r=S.lancer(donneesLancementSalon(publics));
if(!r||!r.ok){enLigne.erreur=MOTIFS_SALON[r&&r.erreur]||'Lancement refusé.';rendreSalon();return;}
prevoirVignettesHostile(calculEnLigne&&iaHostileEnLigne);
lancerEnLigne(bouton,()=>demarrerHote(S,liste,publics,sv));
}
function lancerEnLigne(bouton,demarrage,sansAttente){
if(!document.hidden&&!sansAttente)return preparerLancement(bouton,demarrage);
if(lancementEnCours)return;
if(!document.hidden){
lancementEnCours=true;
auTourSuivant(()=>{try{demarrage();preparerRenduPartie();}finally{lancementEnCours=false;}});
return;
}
demarrage();preparerRenduPartie();
}
function demarrerHote(S,liste,publics,reprise){
surprise.demandee=false;
for(const k of publics)pseudosEnLigne[k.id]=k.pseudo||null;
let vueReprise=null;
if(reprise)vueReprise=Sauvegarde.poserReprise(reprise,{campLocal:S.camp,tenus:liste.filter(k=>!k.ia).map(k=>k.id),enLigne:true});
else demarrer(liste[0].faction,liste.map(k=>({id:k.id,faction:k.faction,equipe:k.equipe,ia:k.ia})),{campLocal:S.camp,enLigne:true});
modeReseau='hote';roleMonde='hote';
Object.assign(enLigne,{finMontree:false,spectateur:false,finGlobale:false,finGlobaleT:0,suspendu:false,pasT:performance.now(),issueFin:null,bilan:null,causeFin:null});
brancherHote(S);
S.on('depart',d=>{if(enJeu)notifier('tous',d.pseudo+' s’est déconnecté : son camp reste immobile ; il sera confié à l’ordinateur dans 2 minutes s’il ne revient pas.','alerte');});
S.on('retour',d=>{if(enJeu)notifier('tous',d.pseudo+' est de retour.','succes');});
S.on('campConfie',d=>{if(enJeu)notifier('tous','Le camp de '+d.pseudo+' ('+nomCamp(d.camp)+') est confié à l’ordinateur.','info');});
S.on('deconnecte',()=>{enLigne.suspendu=true;});
S.on('reconnecte',()=>{enLigne.suspendu=false;enLigne.pasT=performance.now();});
S.on('fin',d=>afficherInterruption(d&&d.message||'La connexion au serveur est perdue.'));
if(reprise&&journalReseau)for(const f of effets)if(f.type==='marqueur'&&f.vie>0)journalReseau.effets.push(Object.assign({},f,{duree:f.vie}));
demarrerMinuteurReseau();
ticHote(true);
if(reprise)Sauvegarde.entrerDansPartie(vueReprise,{enLigne:true});
message('Partie en ligne : vous êtes l’hôte. Gardez cet onglet ouvert jusqu’à la fin ; vous seul pouvez mettre en pause.','succes');
const mr=messageReglagesEnLigne(reglagesSalon());if(mr)message(mr,'info');
const mv=messageVueAllies();if(mv)message(mv,'info');
}
function avancerHote(maintenant){
let brut=Math.min(1,Math.max(0,(maintenant-enLigne.pasT)/1000));
enLigne.pasT=maintenant;
if(!enLigne.suspendu)while(brut>1e-4){
const dt=Math.min(0.05,brut);brut-=dt;
if(!enPause&&!partieFinie)miseAJour(dt);
}
if(!enLigne.suspendu)ticHote();
if(enLigne.finGlobale&&!enLigne.finEnvoyee&&maintenant-enLigne.finGlobaleT>1500&&salonHote){
enLigne.finEnvoyee=true;
salonHote.terminer(enLigne.causeFin?{equipe:null,cause:enLigne.causeFin}:{equipe:enLigne.equipeGagnante||null}).catch(()=>{});
}
}
function equipesEnVie(){return[...new Set(campsEnJeu().filter(enVie).map(equipeDe))];}
function issueEnLigne(camp){
const eq=equipeDe(camp),F=faction(camp);
if(guerreHostile()){
const E=equipesEnVie();
if(!E.length)return{victoire:false,texte:TEXTE_DEFAITE_HOSTILE};
if(E.length===1&&E[0]===eq)return null;
}
const ennemis=campsEnJeu().some(id=>enVie(id)&&equipeDe(id)!==eq);
if(!ennemis)return{victoire:true,texte:F.victoire};
if(!campsEnJeu().some(id=>enVie(id)&&equipeDe(id)===eq))return{victoire:false,texte:F.defaite};
return null;
}
function guerreSansJoueur(){return guerreHostile()&&equipesEnVie().length===1&&!campsEnJeu().some(id=>enVie(id)&&(!camps[id].ia||niveauDur(id)));}
function texteFinHostile(){return equipesEnVie().length===1&&!campsEnJeu().some(id=>enVie(id)&&!camps[id].ia)?TEXTE_SANS_JOUEUR_HOSTILE:TEXTE_DEFAITE_HOSTILE;}
function finEnLigneHote(){
const eqs=equipesEnVie();
if(guerreHostile())return eqs.length&&!guerreSansJoueur()?null:{equipe:null,cause:'hostile'};
return eqs.length<=1?{equipe:eqs[0]||null,cause:null}:null;
}
function verifierFinEnLigne(){
if(modeReseau==='hote'&&!enLigne.finGlobale){
const fin=finEnLigneHote();
if(fin){
enLigne.finGlobale=true;enLigne.finGlobaleT=performance.now();enLigne.equipeGagnante=fin.equipe;enLigne.causeFin=fin.cause;partieFinie=true;ticHote(true);
if(salonHote){
const stats={};
for(const id of campsEnJeu()){const s=statsDe(id);stats[id]={produites:s.produites,perdues:s.perdues,detruites:s.detruites};}
try{salonHote.envoyerEvenement('bilan',{temps,stats});}catch(err){console.warn('[Réseau] bilan :',err);}
}
}
}
if(enLigne.finMontree)return;
let issue=issueEnLigne(campLocal());
if(modeReseau==='invite'&&enLigne.finConfirmee&&equipesEnLigne(CARTE).includes(enLigne.equipeFin)&&camps[campLocal()]){
const v=equipeDe(campLocal())===enLigne.equipeFin,F=faction(campLocal());
issue={victoire:v,texte:v?F.victoire:F.defaite};
}
if((modeReseau==='invite'?enLigne.finConfirmee:enLigne.finGlobale)&&enLigne.causeFin==='hostile')issue={victoire:false,texte:texteFinHostile()};
if(!issue||!eliminationsSures()){
const elimine=!enVie(campLocal());
if(elimine&&!enLigne.spectateur&&(modeReseau!=='invite'||enLigne.finConfirmee||eliminationStable(campLocal()))){
enLigne.spectateur=true;message(modeReseau==='invite'?'Votre camp est éliminé : vous restez spectateur jusqu’à la fin de la partie.':'Votre camp est éliminé : vous restez spectateur jusqu’à la fin de la partie de votre équipe.','alerte');
}else if(!elimine&&enLigne.spectateur)enLigne.spectateur=false;
return;
}
enLigne.finMontree=true;
if(modeReseau==='invite')partieFinie=true;
const eq=equipeDe(campLocal());
const decisifs=campsEnJeu().filter(id=>camps[id].elimine&&(issue.victoire?equipeDe(id)!==eq:equipeDe(id)===eq)&&estNombre(camps[id].elimineT));
const t=decisifs.length?Math.max(...decisifs.map(id=>camps[id].elimineT)):temps;
enLigne.issueFin={victoire:issue.victoire,texte:issue.texte,t:Math.min(t,temps)};
issuePartie={victoire:issue.victoire,t:enLigne.issueFin.t,camps:sortDesCamps(),enLigne:true};
rendreFinEnLigne();
el('fin').classList.remove('cache');
jouerMusique(issue.victoire?'victoire':'defaite');
}
function rendreFinEnLigne(){
const f=enLigne.issueFin;if(!f||!el('finContenu'))return;
const S=modeReseau==='hote'?statsDe(campLocal()):enLigne.bilan&&enLigne.bilan.stats[campLocal()]||null;
el('finContenu').innerHTML=`<h1 style="color:${f.victoire ? '#6fd67c' : '#ff7a5c'}">${f.victoire ? 'VICTOIRE' : 'DÉFAITE'}</h1>
    <p class="recit">${f.texte}</p>${tableauCamps(f.victoire, campLocal())}
    <table><tr><td>Durée</td><td><b>${enMinSec(f.t)}</b></td></tr>
    ${S ? `<tr><td>Unités produites</td><td><b>${echapper(S.produites)}</b></td></tr>
    <tr><td>Pertes (unités et bâtiments)</td><td><b>${echapper(S.perdues)}</b></td></tr>
    <tr><td>Ennemis détruits (unités et bâtiments)</td><td><b>${echapper(S.detruites)}</b></td></tr>` : `<tr><td colspan="2">Statistiques : à la fin de la partie (comptées chez l’hôte).</td></tr>`}</table>
    ${modeReseau === 'hote' && !enLigne.finGlobale ? '<p class="recit">La partie continue pour les autres équipes : si vous quittez, elle se terminera pour tous.</p>' : ''}
    <button class="grand" onclick="quitterPartieReseau()">Retour au menu</button>`;
}
function afficherInterruption(texte){
if(enLigne.finMontree&&modeReseau==='invite')return;
enLigne.finMontree=true;partieFinie=true;
el('finContenu').innerHTML=`<h1 style="color:#ffb38a">PARTIE INTERROMPUE</h1><p class="recit">${echapper(texte)}</p>
    <button class="grand" onclick="quitterPartieReseau()">Retour au menu</button>`;
el('fin').classList.remove('cache');
}
let departReseau=false;
async function quitterPartieReseau(){
if(departReseau)return;departReseau=true;
const attendre=p=>Promise.race([Promise.resolve(p).catch(()=>{}),new Promise(ok=>setTimeout(ok,2500))]);
try{
if(salonHote&&!salonHote.ferme)await attendre(salonHote.fermer());
if(salonInvite&&!salonInvite.fini)await attendre(salonInvite.quitter());
}catch(err){}
oublierSiegeInvite();
location.href=location.pathname+adresseSansSalon();
}
function adresseSansSalon(){
const p=new URLSearchParams(location.search);
if(p.has('salon'))p.delete('srv');
p.delete('salon');p.delete('auto');
const q=p.toString().replace(/=(?=&|$)/g,'');
return q?'?'+q:'';
}
function oublierSiegeInvite(){
try{if(salonInvite&&salonInvite.memoriser!==false&&window.Reseau&&Reseau.oublierMemoire)Reseau.oublierMemoire(salonInvite.code);}catch(err){}
}
function afficherRejoindre(params){
enLigne.codeSaisi=params&&params.get('salon')?params.get('salon'):'';
enLigne.config=null;
montrerSalon('rejoindre');
const nc=window.Reseau&&enLigne.codeSaisi?Reseau.normaliserCode(enLigne.codeSaisi):null;
const memo=nc&&nc.code?memoireSiege(nc.code):null;
if(nc&&nc.code&&(memo||(params.get('auto')==='1'&&lirePseudo()))){
if(memo)enLigne.info='Retour dans la partie…';
rejoindreSalon(enLigne.codeSaisi,lirePseudo(),{auto:true});
}
}
async function rejoindreSalon(saisie,pseudo,o){
if(enLigne.occupe)return;
const saisi=String(pseudo||'').trim();
pseudo=saisi||'Joueur';
enLigne.erreur='';enLigne.info=o&&o.auto&&enLigne.info?enLigne.info:'';enLigne.codeSaisi=saisie;enLigne.etapeTexte='';enLigne.etapeRecherche=null;
try{await chargerScriptReseau();}catch(err){enLigne.erreur='reseau.js introuvable.';rendreSalon();return;}
const nc=Reseau.normaliserCode(saisie);
if(nc.erreur){enLigne.erreur=nc.erreur;rendreSalon();return;}
if(saisi)memoriserPseudo(saisi);
enLigne.occupe=true;rendreSalon();
let S=null,autre=false;
try{
declarerTypesReseau();
autre=await identifiantPrisParUnAutreOnglet(nc.code);
const opts=Object.assign({versionJeu:VERSION_FICHIERS,etape:etapeConnexion,factions:['halden','karsk','aleatoire'],niveaux:Object.keys(DIFFICULTES)},optionsServeur());
if(autre){opts.memoriser=false;enLigne.info='Un autre onglet de ce navigateur occupe déjà une place de ce salon : cet onglet en prend une autre.';}
S=await Reseau.rejoindre(nc.code,pseudo,opts);
}catch(err){
enLigne.occupe=false;enLigne.etapeTexte='';
if(!autre)libererVerrouSiege();
const motif=err&&err.motif;
enLigne.erreur=autre&&motif==='commencee'?'Cette partie est déjà ouverte dans un autre onglet de ce navigateur : continuez-la dans cet onglet.':texteErreurReseau(err);
enLigne.info=!autre&&['commencee','confie','expulse','ferme','sansSiege'].includes(motif)?'Ce lien ne permet plus d’entrer dans cette partie.':'';
rendreSalon();return;
}
enLigne.occupe=false;enLigne.etapeTexte='';
const d=S.description()||{};
if(carteHorsLigne(CARTE)&&(!d.carte||d.carte===CARTE.id)){
enLigne.erreur='Cette carte ne se joue pas en ligne : choisissez-en une autre avant de rejoindre.';
try{await S.quitter();}catch(err){}libererVerrouSiege();rendreSalon();return;
}
if(d.carte&&(!CARTE||d.carte!==CARTE.id)){
const connue=typeof CARTES!=='undefined'&&aCle(CARTES,d.carte)&&CARTES[d.carte]&&typeof CARTES[d.carte].nom==='string'&&!carteHorsLigne(CARTES[d.carte]);
const dejaRecharge=new URLSearchParams(location.search).get('auto')==='1';
if(!connue||dejaRecharge){enLigne.erreur=connue?'Impossible d’ouvrir la carte de l’hôte : rechargez la page (Ctrl+F5).':'Carte inconnue de cette version du jeu.';try{await S.quitter();}catch(err){}libererVerrouSiege();rendreSalon();return;}
enLigne.info='Chargement de la carte de l’hôte ('+CARTES[d.carte].nom+')…';rendreSalon();
try{if(S.fermerSansPartir)await S.fermerSansPartir();else await S.quitter();}catch(err){}
const p=new URLSearchParams(location.search);
p.set('carte',d.carte);p.set('salon',nc.code);p.set('auto','1');
if(S.serveur&&S.serveur.cle&&S.serveur.cle!=='boucle'&&!p.get('srv'))p.set('srv',S.serveur.cle);
location.href=location.pathname+'?'+p.toString();
return;
}
if(d.empreinte&&d.empreinte!==empreinteCarte()){
enLigne.erreur='La carte de l’hôte diffère de la vôtre (version du jeu différente ?) : rechargez la page (Ctrl+F5).';
try{await S.quitter();}catch(err){}libererVerrouSiege();rendreSalon();return;
}
if(new URLSearchParams(location.search).get('auto')){const p=new URLSearchParams(location.search);p.delete('auto');history.replaceState(null,'',location.pathname+'?'+p.toString());}
try{const p=new URLSearchParams(location.search);if(p.get('salon')!==nc.code){p.set('salon',nc.code);history.replaceState(null,'',location.pathname+'?'+p.toString().replace(/=(?=&|$)/g,''));}}catch(err){}
enLigne.salon=S;
if(!S.debut&&enLigne.info==='Retour dans la partie…')enLigne.info='';
enLigne.etatAvant=null;enLigne.pauseAvant=null;enLigne.memoireAvant=[];
S.on('etat',s=>{if(!enJeu)enLigne.etatAvant=s;});
S.on('evenement',ev=>{if(!enJeu&&ev&&ev.t==='pause')enLigne.pauseAvant=ev.oui===true;if(!enJeu&&ev&&ev.t==='memoire'&&enLigne.memoireAvant.length<50)enLigne.memoireAvant.push(ev);});
for(const ev of['description','siege'])S.on(ev,()=>{if(!enJeu&&enLigne.salon===S)rendreSalon();});
S.on('fin',d=>{
if(enJeu)return finInviteReseau(d);
libererVerrouSiege(S.code);
if(enLigne.salon===S){enLigne.salon=null;enLigne.erreur=d&&d.message?d.message:'Le salon est fermé.';rendreSalon();}
});
S.on('debut',debut=>{if(!enJeu&&!lancementEnCours)prevoirVignettesHostile(reglagesDuDebut(debut).iahostile===true);if(!enJeu&&!lancementEnCours)lancerEnLigne(null,()=>demarrerInvite(S,debut));});
const t=setInterval(()=>{if(enLigne.salon!==S||enJeu){clearInterval(t);return;}if(!document.querySelector('#ecranSalon select:focus'))rendreSalon();},2000);
rendreSalon();
if(S.debut&&!enJeu&&!lancementEnCours)lancerEnLigne(null,()=>demarrerInvite(S,S.debut),true);
}
let canalOnglets=null;
function reseauOnglets(){
if(canalOnglets||typeof BroadcastChannel!=='function')return canalOnglets;
canalOnglets=new BroadcastChannel('frontDeSel.reseau');
canalOnglets.onmessage=ev=>{
const m=ev.data,S=enLigne.salon||salonInvite;
if(m&&m.q==='qui'&&S&&S.role==='invite'&&S.code===m.code&&!S.fini)canalOnglets.postMessage({r:'moi',code:m.code,id:S.id});
};
return canalOnglets;
}
let verrouSiege=null;
function prendreVerrouSiege(code){
if(!(navigator.locks&&typeof navigator.locks.request==='function'))return Promise.resolve(null);
if(verrouSiege&&verrouSiege.code===code)return Promise.resolve(true);
libererVerrouSiege();
return new Promise(ok=>{
let relacher=null;
const tenu=new Promise(r=>{relacher=r;});
navigator.locks.request('frontDeSel.siege.'+code,{ifAvailable:true},verrou=>{
if(!verrou){ok(false);return;}
verrouSiege={code,liberer:()=>{verrouSiege=null;relacher();}};
ok(true);
return tenu;
}).catch(()=>ok(null));
});
}
function libererVerrouSiege(code){if(verrouSiege&&(code==null||verrouSiege.code===code))verrouSiege.liberer();}
async function identifiantPrisParUnAutreOnglet(code){
const v=await prendreVerrouSiege(code);
if(v!==null)return!v;
const memo=memoireSiege(code),id=memo?memo.id:null;
const c=reseauOnglets();
if(!id||!c)return Promise.resolve(false);
return new Promise(ok=>{
const f=ev=>{if(ev.data&&ev.data.r==='moi'&&ev.data.code===code&&ev.data.id===id){c.removeEventListener('message',f);ok(true);}};
c.addEventListener('message',f);
c.postMessage({q:'qui',code});
setTimeout(()=>{c.removeEventListener('message',f);ok(false);},250);
});
}
function campsDuDebut(debut){
const max=campsMaxEnLigne(CARTE),admis=CAMPS_JOUEURS.slice(0,max),EQ=equipesEnLigne(CARTE);
if(!debut||typeof debut!=='object'||!Array.isArray(debut.camps)||debut.camps.length<2||debut.camps.length>max)return null;
if(debut.carte!=null&&(!CARTE||debut.carte!==CARTE.id))return null;
if(carteHorsLigne(CARTE))return null;
if(debut.camps.filter(k=>!(k&&k.ia===true)).length>HUMAINS_MAX_EN_LIGNE)return null;
const nbEmpl=emplacementsCarte(CARTE).length,vusId=new Set(),vusEmpl=new Set(),liste=[];
for(const k of debut.camps){
if(!k||typeof k!=='object'||!admis.includes(k.id)||vusId.has(k.id))return null;
if(k.faction!=='halden'&&k.faction!=='karsk')return null;
if(!EQ.includes(k.equipe))return null;
if(!entierEntre(k.emplacement,0,nbEmpl-1)||vusEmpl.has(k.emplacement))return null;
vusId.add(k.id);vusEmpl.add(k.emplacement);
const pseudo=typeof k.pseudo==='string'?Reseau.nettoyerPseudo(k.pseudo):'';
liste.push({id:k.id,faction:k.faction,equipe:k.equipe,ia:k.ia===true,emplacement:k.emplacement,pseudo:pseudo||null});
}
return liste;
}
function demarrerInvite(S,debut){
const liste=campsDuDebut(debut);
if(!liste||!liste.some(k=>k.id===S.camp)){afficherInterruption('Description de la partie illisible.');try{S.quitter();}catch(err){}return;}
surprise.demandee=false;
const reglagesHote=appliquerReglagesInvite(debut);
preparerMondeInvite(liste,S.camp);
const empl=emplacementsCarte(CARTE);
for(const k of liste){pouvoirsActifs[k.id]=true;pseudosEnLigne[k.id]=k.pseudo||null;if(empl[k.emplacement])basesCarte[k.id]=empl[k.emplacement];}
modeReseau='invite';
Object.assign(enLigne,{finMontree:false,spectateur:false,injoignable:false,deconnecte:false,pasT:performance.now(),issueFin:null,bilan:null,finConfirmee:false,equipeFin:null,causeFin:null});
brancherInvite(S);
if(enLigne.pauseAvant!=null){recevoirEvenementInvite({t:'pause',oui:enLigne.pauseAvant});enLigne.pauseAvant=null;}
if(enLigne.etatAvant){recevoirInstantane(enLigne.etatAvant);enLigne.etatAvant=null;}
for(const ev of enLigne.memoireAvant||[])recevoirEvenementInvite(ev);
enLigne.memoireAvant=[];
S.on('evenement',ev=>{
if(ev.t==='pause'&&ev.rappel!==true)message(ev.oui===true?'L’hôte a mis la partie en pause.':'La partie reprend.','info');
});
S.on('hoteInjoignable',()=>{enLigne.injoignable=true;});
S.on('hoteRetrouve',()=>{enLigne.injoignable=false;});
S.on('deconnecte',()=>{enLigne.deconnecte=true;});
S.on('reconnecte',()=>{enLigne.deconnecte=false;});
el('menu').classList.add('cache');
for(const id of['barre','panneau','mini'])el(id).classList.remove('cache');
el('bAbandon').textContent='Quitter';
enJeu=true;
construireBarrePouvoirs();
R3D.vue.distance=820;
const b=basesCarte[S.camp];if(b)centrerSur((b.c+1.5)*TUILE,(b.r+1.5)*TUILE+120);
construireBandeauCamps();
jouerMusique('calme');
demarrerMinuteurReseau();
message(CARTE.nom+' : partie en ligne. Vous jouez le camp '+nomCamp(S.camp)+' ('+FACTIONS[camps[S.camp].faction].nom+').','succes');
if(galeriesEnLigne)message(MESSAGE_GALERIES_EN_LIGNE,'info');
const mr=messageReglagesEnLigne(reglagesHote);if(mr)message(mr,'info');
const mv=messageVueAllies();if(mv)message(mv,'info');
}
const MESSAGE_GALERIES_EN_LIGNE='Galeries de tir activées par l’hôte : chaque camp peut bâtir sa galerie (missiles légers ou lourd), ses Batteries Parasol et Zénith et ses radars.';
function finInviteReseau(d){
const motif=d&&d.motif;
libererVerrouSiege(salonInvite&&salonInvite.code);
if(motif==='fin'){
enLigne.finConfirmee=true;
const eqG=d.donnees&&equipesEnLigne(CARTE).includes(d.donnees.equipe)?d.donnees.equipe:null;
enLigne.equipeFin=eqG;
enLigne.causeFin=!eqG&&d.donnees&&d.donnees.cause==='hostile'&&iaHostileActive()&&guerreHostile()?'hostile':null;
if(!enLigne.finMontree){try{verifierFin();}catch(err){}}
if(!enLigne.finMontree&&eqG&&camps[campLocal()]){
const victoire=equipeDe(campLocal())===eqG,F=faction(campLocal());
enLigne.finMontree=true;partieFinie=true;
enLigne.issueFin={victoire,texte:victoire?F.victoire:F.defaite,t:enLigne.bilan&&enLigne.bilan.temps!=null?enLigne.bilan.temps:temps};
rendreFinEnLigne();el('fin').classList.remove('cache');
jouerMusique(victoire?'victoire':'defaite');
}
if(!enLigne.finMontree)afficherInterruption('La partie est terminée.');
return;
}
const textes={ferme:'L’hôte a fermé la partie.',hoteParti:'L’hôte a quitté la partie : elle se termine pour tous.',
hoteInjoignable:'L’hôte ne donne plus de nouvelles depuis une minute : la partie est terminée.',confie:'Votre camp a été confié à l’ordinateur (absence de plus de 2 minutes).',
expulse:'L’hôte vous a retiré de la partie.',
connexionPerdue:'Votre connexion au serveur est coupée depuis plus de deux minutes : la partie continue sans vous et votre camp passe à l’ordinateur.',
sansSiege:'L’hôte ne vous compte plus parmi les joueurs : votre place dans cette partie a été libérée.'};
afficherInterruption(textes[motif]||(d&&d.message)||'La partie est interrompue.');
}
function pasInvite(dt){enLigne.pasT=performance.now();avancerInvite(dt);}
function demarrerMinuteurReseau(){
if(enLigne.arret)enLigne.arret();
enLigne.titre=document.title;
enLigne.arret=Reseau.minuteur(50,()=>{
const t=performance.now();
if(t-enLigne.rafT<150)return;
try{
if(modeReseau==='hote')avancerHote(t);
else if(modeReseau==='invite')pasInvite(Math.min(0.25,Math.max(0,(t-enLigne.pasT)/1000)));
}catch(err){console.warn('[Réseau] pas en arrière-plan :',err);}
});
}
document.addEventListener('visibilitychange',()=>{
if(modeReseau!=='hote'||!enJeu)return;
if(document.hidden){enLigne.cacheT=performance.now();document.title='Ordre and Command : IA RISE — partie hébergée en cours';}
else{
document.title=enLigne.titre||'Ordre and Command : IA RISE';
if(enLigne.cacheT&&performance.now()-enLigne.cacheT>2000)message('La partie a continué pendant que cet onglet était caché : ne le fermez pas, elle tourne sur votre navigateur.','info');
enLigne.cacheT=0;
}
});
function majEtatReseau(){
const z=el('etatReseau');if(!z)return;
if(!enJeu||!(modeReseau==='hote'||modeReseau==='invite')){z.classList.add('cache');return;}
let t='',alerte=false;
if(modeReseau==='hote'&&salonHote){
const L=salonHote.listeSieges().filter(s=>s.type==='humain'&&!s.hote&&s.id);
const partis=L.filter(s=>s.presence&&s.presence!=='la');
t='En ligne · hôte · salon '+salonHote.codeAffiche+' · '+(L.length+1)+' joueurs · gardez cet onglet ouvert';
if(partis.length){alerte=true;t=partis.map(s=>s.pseudo+' déconnecté (confié dans '+Math.max(0,Math.ceil((Reseau.REGLAGES.delaiConfieMs-s.horsLigneDepuisMs)/1000))+' s)').join(' · ');}
if(enLigne.suspendu){alerte=true;t='Connexion au serveur perdue : partie suspendue, reconnexion…';}
if(enPause)t+=' · en pause';
}else if(modeReseau==='invite'&&salonInvite){
const l=salonInvite.latence();
t='En ligne · '+(l==null?'latence : mesure…':'latence '+Math.round(l)+' ms')+(enLigne.spectateur?' · spectateur':'')+(enPause?' · pause (hôte)':'');
if(enLigne.injoignable){alerte=true;t='Hôte injoignable : attente de son retour…';}
if(enLigne.deconnecte){alerte=true;t='Connexion perdue : reconnexion…';}
}
z.classList.remove('cache');z.classList.toggle('alerte',alerte);
ecrireTexte(z,t);
}
function lignesPerfReseau(){
const ko=v=>(v/1024).toFixed(1)+' Ko/s';
const jetes=st=>{
const r=st&&st.sceau&&st.sceau.rejets||{},n=k=>Number.isInteger(r[k])&&r[k]>0?r[k]:0;
const sans=n('sceau')+n('taille')+n('sujet')+n('exception'),rejoues=n('rejeu');
return sans||rejoues?' · messages jetés : '+sans+' sans sceau valable, '+rejoues+' rejoués':'';
};
try{
if(modeReseau==='hote'&&salonHote){
const d=salonHote.debit(),lat=salonHote.listeSieges().filter(s=>!s.hote&&s.id).map(s=>s.pseudo+' '+(s.rtt==null?'?':Math.round(s.rtt))+' ms');
return['réseau : hôte · '+(salonHote.serveur.nom||salonHote.serveur.url)+' · envoi '+ko(d.envoi.octetsParS)+' · reçu '+ko(d.reception.octetsParS),
'aller-retour : '+(lat.join(', ')||'—')+' · ordres reçus '+hoteReseau.ordres.recus+' (refusés '+hoteReseau.ordres.refuses+')'
+(salonHote.stats.ordres.rejets.doublon?' · doublons jetés '+salonHote.stats.ordres.rejets.doublon+' (anomalie si répété)':'')
+jetes(salonHote.statistiques())];
}
if(modeReseau==='invite'&&salonInvite){
const d=salonInvite.debit(),s=salonInvite.statistiques(),l=salonInvite.latence();
return['réseau : invité · '+(salonInvite.serveur.nom||salonInvite.serveur.url)+' · aller-retour '+(l==null?'?':Math.round(l)+' ms')+' · reçu '+ko(d.reception.octetsParS),
'instantanés : '+s.instantanes.appliques+' appliqués / '+s.instantanes.recus+' reçus · événements perdus '+s.evenements.perdus
+(s.evenements.conflits?' · conflits '+s.evenements.conflits:'')+(s.ignores.finForgee?' · fins forgées ignorées '+s.ignores.finForgee:'')
+(s.ordres.recalages?' · ordres recalés '+s.ordres.recalages:'')+jetes(s)];
}
}catch(err){}
return[];
}
{
const bH=el('bHeberger'),bR=el('bRejoindre');
if(bH)bH.onclick=()=>{enLigne.erreur='';enLigne.info='';if(!enLigne.config)enLigne.config=configSalonDefaut();montrerSalon('heberger');};
if(bR)bR.onclick=()=>{enLigne.erreur='';enLigne.info='';enLigne.codeSaisi=el('codeSalonSaisi').value.trim();montrerSalon('rejoindre');
if(enLigne.codeSaisi&&lirePseudo())rejoindreSalon(enLigne.codeSaisi,lirePseudo());};
const cS=el('codeSalonSaisi');if(cS&&bR)cS.onkeydown=ev=>{if(ev.key==='Enter')bR.click();};
}
lancement();
