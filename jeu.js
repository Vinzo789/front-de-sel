'use strict';
/* =====================================================================
   FRONT DE SEL — moteur du jeu (cartes, règles, IA, missions, interface,
   commandes, musique). Le rendu 3D est délégué aux modules r3d-*.js
   (objet global R3D). Univers, camps et unités originaux.

   Sections :
     1. Constantes et tables (unités, bâtiments, factions, pouvoirs)
     2. État du jeu et outils
     3. Carte (chargement d'une carte au format de cartes.js)
     4. Recherche de chemin
     5. Entités, relations entre camps
     6. Logique des unités et des bâtiments, combat, pouvoirs
     7. Intelligence artificielle (escarmouche et missions)
     8. Effets et messages
     9. Rendu (calque 2D, minicarte)
    10. Interface (barre, panneau)
    11. Commandes du joueur
    12. Moteur de missions (objectifs, conditions, actions, déclencheurs)
    13. Interface des missions (objectifs, radio, menus, briefing, débriefing)
    14. Musique (pilotage de musique.js)
    15. Boucle principale et démarrage
   ===================================================================== */

// =====================================================================
//  1. CONSTANTES ET TABLES
// =====================================================================
const TUILE = 40;
// Taille de la carte, en cases. 80 × 56 partout, sauf pour une carte d'escarmouche qui porte un champ
// « taille » (grande carte à huit camps, novembre 2026). Le décor n'est construit qu'une fois par page et
// changer de carte recharge la page : la taille se lit donc une seule fois, dans l'adresse (?carte=<id>).
// Une mission (?mission=) garde toujours 80 × 56. Fonction pure.
function tailleCarteDepuisAdresse(recherche, cartes){
  const defaut = {cols:80, lignes:56};
  try {
    const p = new URLSearchParams(recherche || ''), id = p.get('carte');
    if(p.get('mission') || !id || !cartes || !Object.prototype.hasOwnProperty.call(cartes, id)) return defaut;
    const t = cartes[id] && cartes[id].taille;
    if(t && Number.isInteger(t.cols) && Number.isInteger(t.lignes) && t.cols >= 40 && t.cols <= 200 && t.lignes >= 40 && t.lignes <= 200) return {cols:t.cols, lignes:t.lignes};
  } catch(err){ /* adresse illisible : taille habituelle */ }
  return defaut;
}
const TAILLE_CARTE = tailleCarteDepuisAdresse(typeof location !== 'undefined' ? location.search : '', typeof CARTES !== 'undefined' ? CARTES : null);
const COLS = TAILLE_CARTE.cols, LIGNES = TAILLE_CARTE.lignes;
const LARG = COLS * TUILE, HAUT = LIGNES * TUILE;
let popMax = 60;          // effectif maximal par camp (une mission peut le changer)
const HAUTEUR_VOL = 55;   // altitude des unités aériennes sans champ « alt » (drones)
const ALT_CROISIERE = 90; // altitude de vol des avions (champ u.alt, 0 au sol)
// Distance du centre de l'unité à la bouche de son arme (départ des traçantes et des flammes).
const LONG_CANON = {operateur:8, conscrit:8, javelot:9, grenadier:9, traqueur:13, guetteur:13, lynx:17, bastion:26, ours:23, sentinelle:15, faucheur:8, grele:10,
  tourelle:24, bunker:16, f15:14, f35:12, rafale:13, rempart:16, frelon:16, busard:14, taon:16, vautour:14, batterie:18};
const ALT_HELICO = 45;    // altitude de vol des hélicoptères (champ u.alt) : vol bas, sous les avions

// Générateur pseudo-aléatoire à graine : la carte est toujours la même pour une graine donnée.
let graine = 20341;
function alea(){ graine = (graine * 1103515245 + 12345) & 0x7fffffff; return graine / 0x7fffffff; }

// ---------- Tables d'efficacité : arme -> blindage ----------
// Blindage « air » : drones ; « avion » : avions de chasse en vol (un avion posé compte comme « leger »).
// Toujours lire cette table avec efficacite(arme, cible) : une case absente vaut 1, jamais NaN.
// Blindage « vaisseau » : le vaisseau-mère des envahisseurs (mode Surprises). Seules les armes qui
// tirent en l'air, les avions et les pouvoirs l'atteignent (colonne à 0 pour toutes les autres).
const EFFICACITE = {
  balle:     {infanterie:1,    leger:0.6,  lourd:0.25, air:1,   avion:0.6, batiment:0.3, vaisseau:0.3},   // armes légères : égratignent le vaisseau-mère
  obus:      {infanterie:0.45, leger:1,    lourd:1,    air:0,   avion:0,   batiment:0.9, vaisseau:0},
  roquette:  {infanterie:1,    leger:0.9,  lourd:0.7,  air:0,   avion:0,   batiment:1.2, vaisseau:0},
  aa:        {infanterie:0.3,  leger:0.3,  lourd:0.1,  air:1.6, avion:0.33, batiment:0.1, vaisseau:0.45},   // avion 1.0 -> 0.33 (13 nov. 2026 : 3 avions tombaient sans dégât devant la DCA à budget égal)
  drone:     {infanterie:1,    leger:1.1,  lourd:0.7,  air:0,   avion:0,   batiment:0.6, vaisseau:0},
  frappe:    {infanterie:1,    leger:1,    lourd:1,    air:0.8, avion:0,   batiment:1,   vaisseau:0.8},
  // Armes de l'infanterie spécialisée (rôles 'bazooka' et 'sniper', voir UNITES[...].role)
  roquetteAT:{infanterie:0.25, leger:1.8,  lourd:1.15, air:0.9, avion:0,   batiment:1.1, vaisseau:0},     // lance-roquettes d'épaule
  precision: {infanterie:1,    leger:0.08, lourd:0.03, air:0,   avion:0,   batiment:0.03, vaisseau:0},    // fusil de précision
  // Armes des avions
  missileAir:{infanterie:0,    leger:0,    lourd:0,    air:1.4, avion:1,   batiment:0,   vaisseau:0.9},   // missile air-air
  bombe:     {infanterie:0.7,  leger:0.8,  lourd:1.15, air:0,   avion:0,   batiment:1.4, vaisseau:0},     // bombe guidée
  canonAir:  {infanterie:0.9,  leger:0.5,  lourd:0.15, air:1,   avion:0.7, batiment:0.2, vaisseau:0.3},   // canon de bord
  // Armes des hélicoptères (novembre 2026) : mitrailleuse de sabord et missiles antichars
  mitrailleuse:{infanterie:1,  leger:0.7,  lourd:0.15, air:0,   avion:0,   batiment:0.25, vaisseau:0},
  missileSol:{infanterie:0.35, leger:1,    lourd:1.3,  air:0,   avion:0,   batiment:1.2, vaisseau:0},
  // Armes des envahisseurs : tir de plasma (dards, rôdeurs, défense du vaisseau) et rayon principal
  plasma:    {infanterie:1,    leger:1,    lourd:0.8,  air:1.2, avion:1.1, batiment:0.18, vaisseau:0},
  rayon:     {infanterie:1,    leger:1,    lourd:1,    air:0,   avion:0,   batiment:1,   vaisseau:0},
  // Missile des galeries de tir (novembre 2026, option « Galeries de tir » de l'escarmouche) : 0,5 sur les
  // véhicules légers pour qu'une salve ne tue pas un collecteur (520 PV), abus relevé par les critiques.
  missileGalerie:{infanterie:1, leger:0.5,  lourd:1,    air:0.8, avion:0,   batiment:1,   vaisseau:0.5},
};
// Blindage « helico » (novembre 2026) : hélicoptères en vol bas, mieux protégés qu'un drone. Réglé par
// duels (voir NOTES-CONCEPTION.md) : avec la colonne « air » des drones, 3 hélicoptères tombaient en
// 5 s devant 2 DCA. Toute arme absente de cette liste ne les atteint pas (0).
// (13 novembre 2026, second réglage : aa 1.35 -> 0.55, avec plus de PV et de portée pour les
// hélicoptères ; à budget égal la DCA détruisait les hélicoptères en 3 à 4 s sans aucune perte. Elle
// gagne toujours, en perdant 30 à 50 % de sa valeur. La batterie mixte garde son effet : bonusHelico.)
(function(){
  const HELICO = {balle:0.7, aa:0.55, frappe:0.8, roquetteAT:0.8, missileAir:1.2, canonAir:0.8, plasma:1.1, missileGalerie:0.8};
  for(const k in EFFICACITE) EFFICACITE[k].helico = HELICO[k] || 0;
})();

// ---------- Unités ----------
const UNITES = {
  // Groupe Halden
  technicien:{nom:'Technicien', cout:50, temps:7, pv:70, vitesse:75, rayon:8, forme:'ouvrier', blindage:'infanterie',
    ouvrier:true, desc:'Ouvrier de Halden. Construit les bâtiments et répare ceux qui sont abîmés, gratuitement. Sans arme : protégez-le. Il ne récolte pas, c’est le rôle du collecteur.'},
  // Infanterie : trois rôles par camp (champ role : 'mitraillette', 'bazooka', 'sniper'), lus par le rendu
  // pour choisir la silhouette et l'arme visibles. Bazooka et sniper : interdits en mission par défaut
  // (RESERVES_ESCARMOUCHE), comme l'aviation.
  //   pasAvion : tire sur les cibles aériennes lentes (drones, dards) mais jamais sur les avions ni sur
  //   le vaisseau-mère.
  operateur:{nom:'Opérateur', cout:110, temps:9, pv:95, vitesse:62, rayon:7, forme:'infanterie', blindage:'infanterie', role:'mitraillette',
    arme:'balle', degats:15, cadence:0.9, portee:200, sol:true, air:true,
    desc:'Fantassin à mitraillette, la base de l’armée. Fort contre l’infanterie et les drones ; en nombre, abat les hélicoptères lance-missiles. Faible contre les chars, les bâtiments et les hélicoptères à mitrailleuse.'},
  javelot:{nom:'Javelot', cout:200, temps:11, pv:95, vitesse:55, rayon:7, forme:'infanterie', blindage:'infanterie', role:'bazooka',
    arme:'roquetteAT', degats:60, cadence:2.8, portee:230, sol:true, air:true, pasAvion:true,
    desc:'Fantassin à bazooka guidé. Fort contre les blindés légers, les drones et les hélicoptères lance-missiles ; abîme les chars et les bâtiments (à prix égal, le char l’emporte). Faible contre l’infanterie et les hélicoptères à mitrailleuse ; ne vise pas les avions.'},
  traqueur:{nom:'Traqueur', cout:180, temps:11, pv:60, vitesse:58, rayon:7, forme:'infanterie', blindage:'infanterie', role:'sniper',
    arme:'precision', degats:100, cadence:3.0, portee:340, sol:true, air:false,   // 100 : un tir abat l'opérateur (95 PV) ou le conscrit (80 PV)
    desc:'Tireur de précision. Abat un fantassin d’un seul coup, de très loin. Inutile contre les blindés et les bâtiments ; ne tire pas en l’air. Fragile : gardez-le derrière la ligne.'},
  // Réparateur (novembre 2026) : sans arme (repare:true). soin : PV rendus par seconde à une unité ;
  // soinBat : PV rendus par seconde à un bâtiment ; soigne : 'infanterie' (fantassin) ou 'vehicules'
  // (véhicule de dépannage). Conduit par majReparateur. Escarmouche seulement.
  mecano:{nom:'Mécano', cout:120, temps:9, pv:80, vitesse:62, rayon:7, forme:'infanterie', blindage:'infanterie', role:'reparateur',
    repare:true, soigne:'infanterie', soin:14, soinBat:12,
    desc:'Fantassin de soutien, sans arme. Soigne l’infanterie blessée et répare les bâtiments ; il soigne seul les alliés proches quand il n’a pas d’ordre. Clic droit sur un allié : le soigner.'},
  lynx:{nom:'Lynx', cout:240, temps:13, pv:280, vitesse:125, rayon:13, forme:'vehicule', blindage:'leger',
    arme:'balle', degats:13, cadence:0.3, portee:210, sol:true, air:true,   // bonus antiaérien retiré (nov. 2026) : la DCA Rempart prend ce rôle
    desc:'Blindé léger rapide à canon automatique. Fort contre l’infanterie et les drones ; bonne escorte contre les hélicoptères, surtout ceux à mitrailleuse. Faible contre les chars, les bazookas et les hélicoptères lance-missiles ; ne remplace pas la DCA contre les avions.'},
  faucheur:{nom:'Faucheur', cout:300, temps:14, pv:150, vitesse:165, rayon:11, forme:'drone', blindage:'air', aerien:true,
    arme:'drone', degats:30, cadence:1.1, portee:150, sol:true, air:false,
    desc:'Drone d’attaque rapide qui survole le relief. Bon pour harceler les véhicules et l’infanterie. Fragile face à la DCA, aux mitraillettes et aux bazookas.'},
  bastion:{nom:'Bastion', cout:520, temps:21, pv:720, vitesse:72, rayon:17, forme:'char', blindage:'lourd',
    arme:'obus', degats:72, cadence:2.0, portee:235, sol:true, air:false,
    desc:'Char moderne, cher et polyvalent. Fort contre les véhicules, les bazookas isolés et les bâtiments. Faible contre les bazookas en nombre, les hélicoptères à missiles et les avions : il ne tire pas en l’air.'},
  rempart:{nom:'Rempart', cout:300, temps:14, pv:320, vitesse:95, rayon:14, forme:'antiair', blindage:'leger',
    arme:'aa', degats:28, cadence:0.45, portee:330, sol:false, air:true,
    desc:'DCA à roues : canons jumelés guidés par radar. Abat drones, hélicoptères et avions, et atteint le vaisseau-mère. Ne tire jamais au sol : escortez-la.'},
  atelier:{nom:'Atelier mobile', cout:350, temps:15, pv:380, vitesse:85, rayon:14, forme:'atelier', blindage:'leger',
    repare:true, soigne:'vehicules', soin:28, soinBat:18,
    desc:'Véhicule de dépannage à grue, sans arme. Répare les véhicules, les hélicoptères et les bâtiments ; seul, il remet en état les alliés proches. Clic droit sur un allié : le réparer.'},
  // République de Karsk
  sapeur:{nom:'Sapeur', cout:50, temps:7, pv:85, vitesse:68, rayon:8, forme:'ouvrier', blindage:'infanterie',
    ouvrier:true, desc:'Ouvrier de Karsk, un peu plus robuste. Construit les bâtiments et répare ceux qui sont abîmés, gratuitement. Sans arme. Il ne récolte pas, c’est le rôle du collecteur.'},
  conscrit:{nom:'Conscrit', cout:65, temps:5, pv:80, vitesse:60, rayon:7, forme:'infanterie', blindage:'infanterie', role:'mitraillette',
    arme:'balle', degats:9, cadence:0.8, portee:165, sol:true, air:true, bonusVaisseau:0.5,   // en masse, ils abattaient le vaisseau-mère en 6 min
    desc:'Fantassin bon marché, rapide à former. Fort en nombre contre l’infanterie ; tire aussi sur les drones et les hélicoptères, sans grand effet. Faible seul, contre les chars et contre les hélicoptères.'},
  grenadier:{nom:'Grenadier', cout:150, temps:9, pv:90, vitesse:54, rayon:7, forme:'infanterie', blindage:'infanterie', role:'bazooka',
    arme:'roquetteAT', degats:50, cadence:2.8, portee:210, sol:true, air:true, pasAvion:true,
    desc:'Fantassin à bazooka, bon marché. Fort contre les blindés, les drones et les hélicoptères lance-missiles ; abîme les bâtiments. Faible contre l’infanterie, l’artillerie et les hélicoptères à mitrailleuse ; ne vise pas les avions.'},
  guetteur:{nom:'Guetteur', cout:140, temps:9, pv:65, vitesse:56, rayon:7, forme:'infanterie', blindage:'infanterie', role:'sniper',
    arme:'precision', degats:96, cadence:3.2, portee:320, sol:true, air:false,    // 96 : un tir abat l'opérateur (95 PV) ou le conscrit
    desc:'Tireur d’élite. Décime l’infanterie de très loin, un fantassin par tir. Sans effet sur les blindés et les bâtiments ; ne tire pas en l’air. Fragile.'},
  infirmier:{nom:'Infirmier', cout:90, temps:8, pv:80, vitesse:60, rayon:7, forme:'infanterie', blindage:'infanterie', role:'reparateur',
    repare:true, soigne:'infanterie', soin:12, soinBat:10,
    desc:'Fantassin de soutien, sans arme. Soigne l’infanterie blessée et répare les bâtiments ; il soigne seul les alliés proches quand il n’a pas d’ordre. Clic droit sur un allié : le soigner.'},
  ours:{nom:'Ours', cout:480, temps:21, pv:980, vitesse:55, rayon:19, forme:'char', blindage:'lourd',
    arme:'obus', degats:78, cadence:2.4, portee:215, sol:true, air:false,
    desc:'Char lourd, lent et très résistant. Fort contre les véhicules et les bâtiments. Faible contre les bazookas, les hélicoptères à missiles et les avions : il ne tire pas en l’air.'},
  grele:{nom:'Grêle', cout:440, temps:19, pv:230, vitesse:62, rayon:15, forme:'artillerie', blindage:'leger',
    arme:'roquette', degats:30, salve:4, zone:60, cadence:4.5, portee:440, porteeMin:130, sol:true, air:false,
    desc:'Lance-roquettes multiple à très longue portée : écrase les groupes et les défenses de loin. Ne peut pas tirer de près (moins de 130) ni en l’air. Fragile au contact.'},
  sentinelle:{nom:'Sentinelle', cout:280, temps:13, pv:330, vitesse:85, rayon:14, forme:'antiair', blindage:'leger',
    arme:'aa', degats:26, cadence:0.45, portee:320, sol:false, air:true,
    desc:'DCA de Karsk. Abat drones, hélicoptères et avions, et atteint le vaisseau-mère. Ne tire jamais au sol : escortez-la.'},
  depanneuse:{nom:'Dépanneuse', cout:300, temps:14, pv:420, vitesse:75, rayon:15, forme:'atelier', blindage:'leger',
    repare:true, soigne:'vehicules', soin:24, soinBat:15,
    desc:'Véhicule de dépannage à grue, sans arme. Répare les véhicules, les hélicoptères et les bâtiments ; seule, elle remet en état les alliés proches. Clic droit sur un allié : le réparer.'},
  // Collecteur (les deux camps, produit au QG, livrée du camp) : véhicule de récolte sans arme, conduit
  // par majCollecteur. capacite : chargement maximal ; chargement : unités prélevées par seconde sur un
  // champ de minerai ; dechargement : secondes passées au dépôt. Champs tenus : u.charge (0 à capacite),
  // u.recolteT (instant du dernier prélèvement, horloge temps : anime le bras ou la benne).
  collecteur:{nom:'Collecteur', cout:400, temps:16, pv:520, vitesse:58, rayon:15, forme:'collecteur', blindage:'leger',
    // (capacite et chargement : valeurs habituelles ; l'escarmouche solo peut les doubler, voir appliquerChargeCollecteurs.)
    collecteur:true, capacite:50, chargement:12.5, dechargement:2.5,   // réglé pour un revenu proche de celui des ouvriers (voir compte rendu)
    desc:'Véhicule de récolte, sans arme : votre seule source de revenu. Fait seul la navette entre le champ de minerai et le dépôt ou le QG. Robuste, mais protégez-le des raids.'},
  // Civil (Régie des eaux de Varenne, ou toute faction dans une mission)
  convoi:{nom:'Convoi d’eau', cout:0, temps:0, pv:450, vitesse:52, rayon:14, forme:'camion', blindage:'leger',
    desc:'Camion-citerne civil. Sans arme : il faut l’escorter.'},
  // Aviation (les deux camps, produite par l'aéroport). Voir la section « Aviation » du moteur.
  //   avion      : modèle de vol des avions (majAvion) ; le modèle 3D est choisi par le type.
  //   armeAir / armeSol : {arme, degats, cadence, portee[, zone, cone]} contre les cibles en vol / au sol.
  //   arme, portee, sol, air : résumé lu par le reste du moteur (unité armée, cibles possibles).
  //   munitions  : tirs par sortie, avant le retour à l'aéroport ; virage : rad/s ; detection : px.
  //   chasse     : en attente, n'engage de lui-même que des cibles aériennes.
  //   furtif     : distance (px) au-delà de laquelle un ennemi ne peut pas le prendre pour cible en vol.
  f15:{nom:'F-15', cout:700, temps:26, pv:360, vitesse:330, rayon:15, forme:'avion', blindage:'avion', aerien:true, avion:true,
    arme:'missileAir', portee:380, sol:true, air:true, chasse:true, munitions:6, virage:1.5, detection:560,
    armeAir:{arme:'missileAir', degats:120, cadence:1.2, portee:380, cone:0.5},
    armeSol:{arme:'canonAir', degats:18, cadence:0.25, portee:220},
    desc:'Chasseur, le plus rapide. Fort contre tout ce qui vole : avions, hélicoptères, drones. Faible contre le sol (petit canon). Rentre se réarmer à l’aéroport.'},
  // F-35 : 240 PV avant le 13 novembre 2026 (abattu par la DCA avant son premier largage).
  f35:{nom:'F-35', cout:800, temps:28, pv:320, vitesse:270, rayon:14, forme:'avion', blindage:'avion', aerien:true, avion:true,
    arme:'bombe', portee:180, sol:true, air:false, munitions:2, virage:1.5, detection:460, furtif:220,
    armeSol:{arme:'bombe', degats:340, zone:50, cadence:1.5, portee:180},
    desc:'Furtif d’attaque. Deux bombes guidées très puissantes contre les bâtiments et les blindés. Repéré seulement de près ; sans défense contre les chasseurs, et une DCA nombreuse l’abat avant qu’il ait tout largué.'},
  rafale:{nom:'Rafale', cout:650, temps:24, pv:320, vitesse:300, rayon:14, forme:'avion', blindage:'avion', aerien:true, avion:true,
    arme:'missileAir', portee:330, sol:true, air:true, munitions:4, virage:1.6, detection:500,
    armeAir:{arme:'missileAir', degats:85, cadence:1.6, portee:330, cone:0.5},
    armeSol:{arme:'bombe', degats:220, zone:44, cadence:1.5, portee:170},   // 240, puis 170 quand le Lynx était la parade de Halden ; 220 depuis que le Rempart l'est (13 nov. 2026)
    desc:'Avion polyvalent : missiles contre ce qui vole, bombes contre le sol. Moyen partout, utile quand on ne sait pas ce qui vient. Craint la DCA.'},
  // Hélicoptères (novembre 2026, escarmouche seulement), produits à l'aéroport : aerien, forme 'helico',
  // role 'mitrailleur' ou 'missiles'. Contrairement aux avions, ils font du surplace, volent bas
  // (alt ALT_HELICO), n'ont besoin ni de piste ni de réarmement : ils suivent la logique commune des
  // unités (majUnite), comme les drones. Ils ne prennent pas de place d'avion : HELICOS_PAR_AEROPORT
  // au plus par aéroport (u.heliport). missile : tir guidé (projectile), dégâts à l'impact.
  // (13 novembre 2026 : PV et portées relevés, de 380/420/420/480 PV et 210/260/200/250 de portée,
  // avec la baisse de la DCA contre eux ; les lance-missiles restent sous la portée de la batterie, 300.)
  frelon:{nom:'Frelon', cout:450, temps:18, pv:450, vitesse:150, rayon:14, forme:'helico', role:'mitrailleur', blindage:'helico', aerien:true, alt:ALT_HELICO,
    arme:'mitrailleuse', degats:14, cadence:0.25, portee:230, sol:true, air:false,
    desc:'Hélicoptère à mitrailleuse. Fort contre l’infanterie, bazookas compris ; fait du surplace et franchit le relief. Peu efficace contre les chars (dégâts faibles). Faible contre la DCA, les défenses mixtes, les blindés légers à canon et les chasseurs.'},
  busard:{nom:'Busard', cout:600, temps:22, pv:620, vitesse:130, rayon:15, forme:'helico', role:'missiles', blindage:'helico', aerien:true, alt:ALT_HELICO,
    arme:'missileSol', missile:true, degats:70, cadence:2.2, portee:290, sol:true, air:false,
    desc:'Hélicoptère lance-missiles. Fort contre les chars, les blindés légers et les bâtiments ; fait du surplace et franchit le relief. Faible contre l’infanterie (bazookas et mitraillettes en nombre), la DCA, les défenses mixtes et les chasseurs.'},
  taon:{nom:'Taon', cout:380, temps:16, pv:480, vitesse:140, rayon:14, forme:'helico', role:'mitrailleur', blindage:'helico', aerien:true, alt:ALT_HELICO,
    arme:'mitrailleuse', degats:12, cadence:0.25, portee:220, sol:true, air:false,
    desc:'Hélicoptère à mitrailleuse, rustique et bon marché. Fort contre l’infanterie, bazookas compris. Peu efficace contre les chars (dégâts faibles). Faible contre la DCA, les défenses mixtes, les blindés légers à canon et les chasseurs.'},
  vautour:{nom:'Vautour', cout:520, temps:20, pv:680, vitesse:120, rayon:16, forme:'helico', role:'missiles', blindage:'helico', aerien:true, alt:ALT_HELICO,
    arme:'missileSol', missile:true, degats:62, cadence:2.2, portee:280, sol:true, air:false,
    desc:'Hélicoptère lance-missiles, lourd et blindé. Fort contre les chars, les blindés légers et les bâtiments. Faible contre les bazookas, la DCA, les défenses mixtes et les chasseurs.'},
  // Envahisseurs (camp X, mode Surprises de l'escarmouche). Jamais produits par un bâtiment.
  //   Le vaisseau-mère est conduit par majVaisseauMere (section 14 bis) et rendu par r3d-aliens.js
  //   (rendu:'aliens') ; ses PV et son bouclier viennent de DIFFICULTES[...].invasion.
  vaisseauMere:{nom:'Vaisseau-mère', cout:3000, temps:0, pv:20000, vitesse:14, rayon:260, forme:'vaisseauMere', rendu:'aliens',
    blindage:'vaisseau', aerien:true, alt:240, arme:'plasma', degats:34, cadence:0.5, portee:320, sol:true, air:true, bouclier:6000,
    desc:'Vaisseau des Veilleurs. Bouclier puis coque, sans aucune réparation : chaque coup porté compte. Rayon dévastateur. Seuls l’antiaérien, les avions et les pouvoirs l’atteignent.'},
  dard:{nom:'Dard', cout:120, temps:0, pv:110, vitesse:210, rayon:9, forme:'dard', blindage:'air', aerien:true,
    arme:'plasma', degats:8, cadence:0.8, portee:170, sol:true, air:true,
    desc:'Chasseur des Veilleurs, rapide et fragile. Lâché en escadrilles par le vaisseau-mère.'},
  rodeur:{nom:'Rôdeur', cout:300, temps:0, pv:440, vitesse:62, rayon:16, forme:'rodeur', blindage:'leger',
    arme:'plasma', degats:24, cadence:1.6, portee:200, sol:true, air:false,
    desc:'Marcheur à quatre pattes des Veilleurs, déposé au sol par le vaisseau-mère.'},
};

// ---------- Bâtiments ----------
const BATIMENTS = {
  qg:{nom:'Quartier général', taille:3, pv:3000, cout:0, temps:0, depot:true, aura:true,
    desc:'Cœur de la base : s’il tombe avec le reste, la partie est perdue. Forme les ouvriers et les collecteurs, reçoit le minerai.'},
  caserne:{nom:'Caserne', taille:2, pv:1100, cout:300, temps:22, desc:'Forme l’infanterie : mitraillettes, bazookas, tireurs d’élite et soutien. Premier bâtiment à construire ; elle ouvre l’usine.'},
  usine:{nom:'Usine de blindés', taille:3, pv:1600, cout:600, temps:32, requiert:'caserne',
    desc:'Produit les véhicules : blindés, chars, drones, DCA et dépannage. Ouvre l’aéroport et la batterie mixte.'},
  relais:{nom:'Antenne relais', taille:2, pv:500, cout:200, temps:14, aura:true,
    desc:'Propre à Halden. Vos unités à portée de l’antenne ou du QG font +25 % de dégâts. Fragile : placez-la à l’abri.'},
  depot:{nom:'Dépôt de ravitaillement', taille:2, pv:850, cout:250, temps:16, aura:true, depot:true,
    desc:'Reçoit le minerai des collecteurs (posez-le près d’un champ) et en produit. Pour Karsk, ravitaille aussi les unités proches : tir plus rapide et soin lent.'},
  // Défenses fixes (un bâtiment armé acquiert ses cibles et tire comme une unité)
  tourelle:{nom:'Tourelle automatique', taille:1, pv:900, cout:400, temps:18,
    arme:'obus', degats:40, cadence:1.6, portee:260, sol:true, air:false,
    desc:'Défense fixe de Halden à canon. Forte contre les véhicules et les chars. Faible contre l’infanterie en nombre ; ne tire pas en l’air.'},
  bunker:{nom:'Bunker', taille:1, pv:1300, cout:350, temps:16,
    arme:'balle', degats:12, cadence:0.35, portee:220, sol:true, air:true,
    desc:'Défense fixe de Karsk, très solide, à mitrailleuses. Forte contre l’infanterie ; tire aussi en l’air. Faible contre les chars et l’artillerie.'},
  // Batterie mixte (novembre 2026, les deux camps, escarmouche seulement) : canon automatique (armeSol)
  // et lance-missiles (armeAir) sur un même affût. arme / degats / cadence : résumé (arme antiaérienne).
  batterie:{nom:'Batterie mixte', taille:1, pv:1100, cout:550, temps:22, requiert:'usine',
    arme:'aa', degats:34, cadence:0.7, portee:300, sol:true, air:true,
    armeSol:{arme:'obus', degats:26, cadence:1.0}, armeAir:{arme:'aa', degats:34, cadence:0.7, missile:true, bonusHelico:2.4},   // 2,4 × 0,55 : son effet d'avant (1,35) sur les hélicoptères
    desc:'Défense fixe à canon et lance-missiles. Forte contre tout ce qui vole, hélicoptères et avions compris ; dégâts moyens au sol. Plus chère que la tourelle et le bunker.'},
  // Aéroport (les deux camps) : emprise 160 x 160 px. Piste d'est en ouest au sud, trois places de
  // stationnement (PLACES_AEROPORT), hangars au nord. Trois avions au plus par aéroport, et quatre
  // hélicoptères (HELICOS_PAR_AEROPORT), qui ne prennent pas de place d'avion.
  aeroport:{nom:'Aéroport', taille:4, pv:2000, cout:900, temps:30, requiert:'usine', aeroport:true,
    desc:'Produit les avions (trois places, réarmement et réparation au sol) et les hélicoptères (quatre au plus, sans place). Grand et précieux : défendez-le contre les airs.'},
  // Bâtiments civils de la Régie des eaux (non constructibles)
  station:{nom:'Station de pompage', taille:2, pv:2500, cout:0, temps:0, neutre:true,
    desc:'Pompe l’eau de la nappe pour les villages de la côte.'},
  entrepot:{nom:'Entrepôt de la Régie', taille:2, pv:1600, cout:0, temps:0, neutre:true,
    desc:'Vivres et réserves d’eau des habitants.'},
  // Galeries de tir (novembre 2026, escarmouche seulement, option « Galeries de tir » cochée : voir
  // galeriesActives). Une par faction (FACTIONS[...].galerie), une seule par camp, chantier compris.
  // Placées en fin de table : l'ordre des bâtiments existants ne change pas. Sous-objet galerie :
  //   lanceurs : missiles tirés par cycle (et stock maximal) ; coutMissile, tempsMissile : prix et durée (s)
  //   de fabrication d'un missile ; degats, rayon : explosion de zone à l'impact (arme 'missileGalerie') ;
  //   dispersion : écart maximal (px) de chaque missile autour du point visé.
  // Pas de champ « arme » sur le bâtiment : il ne tire pas comme une tourelle (et les tables du réseau,
  // construites à partir des armes des bâtiments, ne changent pas).
  // Missile lourd (21 novembre 2026, cahier des charges § 12.1, lot B de la défense antimissile) : sous-objet
  //   galerie.lourd = {cout, temps, degats, rayon, dispersion, vol} : prix et durée (s) de fabrication, explosion de
  //   zone à l'impact (même arme 'missileGalerie'), écart maximal autour du point visé, durée du vol (s). Un seul
  //   lourd par tir, même pour Karsk (un seul lanceur sort) ; il prend toute la galerie (ni légers en même temps).
  //   Le missile d'avant s'appelle désormais « léger ».
  aiguille:{nom:'Galerie Aiguille', taille:3, pv:1500, cout:1200, temps:40, requiert:'usine',
    // (1er décembre 2026, lot règles, règle 3 : léger 1 700 (1 200 du 20 novembre au 1er décembre, 600 avant) ; lourd
    // 2 500 (2 000 avant). Demandes du propriétaire.)
    galerie:{lanceurs:1, coutMissile:400, tempsMissile:120, degats:1700, rayon:70, dispersion:0,
      lourd:{cout:900, temps:240, degats:2500, rayon:130, dispersion:0, vol:8}},
    // (Descriptions courtes : au-delà d'environ 170 signes, la fiche de 1280 × 720 n'affiche plus la ligne d'état.)
    // (22 novembre 2026, lot B : les descriptions disent le missile lourd ; le missile d'avant est le « léger ».)
    desc:'Propre à Halden. Galerie enterrée : un missile précis, ou un lourd, n’importe où. Fermée, intouchable ; vulnérable 19,5 s à chaque tir. Jamais réparée.'},
  terrier:{nom:'Terrier des Brisants', taille:3, pv:1900, cout:1000, temps:45, requiert:'usine',
    // (1er décembre 2026, lot règles, règle 3 : 900 par missile, 1 800 la salve (600 et 1 200 du 20 novembre au
    // 1er décembre, 330 avant) ; lourd 2 500 (1 800 avant). Demandes du propriétaire.)
    galerie:{lanceurs:2, coutMissile:220, tempsMissile:60, degats:900, rayon:95, dispersion:45,
      lourd:{cout:800, temps:220, degats:2500, rayon:160, dispersion:30, vol:8}},
    desc:'Propre à Karsk. Galerie enterrée : une salve de deux missiles, ou un lourd, n’importe où. Fermée, intouchable ; vulnérable 19,5 s à chaque tir. Jamais réparée.'},
  // Défense antimissile, lot A (19 novembre 2026, cahier des charges § 11) : les deux camps, mêmes règles, derrière
  // la même option que les galeries (galeriesActives). Placées après les galeries : l'ordre des bâtiments existants
  // ne change pas. Bâtiments ordinaires (vulnérables, réparables) ; pas de champ « arme » : ils ne tirent sur rien
  // d'autre que les missiles de galerie, et les tables du réseau (construites d'après les armes) ne changent pas.
  // Sous-objet defense (chiffres de départ, à valider) :
  //   genre : 'parasol' (la batterie) ou 'radar' ; limite : nombre par camp, chantiers compris ;
  //   zone : rayon (px) du disque protégé autour de la batterie ; coutMunition, tempsMunition, stockMax : prix,
  //   durée (s) de fabrication d'une munition d'interception et stock maximal (prêtes + commandées) ;
  //   chancesBase, chancesParRadar, chancesMax : chances d'interception en % (25 + 50/3 par radar, au plus 75).
  parasol:{nom:'Batterie Parasol', taille:2, pv:900, cout:600, temps:25, requiert:'usine',
    defense:{genre:'parasol', limite:1, zone:560, coutMunition:120, tempsMunition:30, stockMax:4, chancesBase:25, chancesParRadar:50/3, chancesMax:75},
    desc:'Défense antimissile : peut abattre en vol un missile léger qui vise sa zone (pas le lourd, qui vole trop haut). Munitions à fabriquer d’avance. Une seule par camp.'},
  radar:{nom:'Radar de veille', taille:1, pv:350, cout:250, temps:14, requiert:'usine',
    defense:{genre:'radar', limite:3},
    desc:'Chaque radar en service augmente les chances de la Batterie Parasol (25 % sans radar, 75 % avec trois) ; il sert aussi à la Batterie Zénith. Fragile : à protéger.'},
  // Défense antimissile, lot B (21 novembre 2026, cahier § 12.2) : Batterie Zénith, haute altitude, contre le missile
  // lourd SEULEMENT (la Parasol, elle, ne tire que sur le léger). Placée en fin de table : l'ordre des bâtiments
  // existants ne change pas. Mêmes champs que la Parasol, sauf le barème : chancesBase sans radar, puis
  // chancesAvecRadars[n - 1] avec n radars (une table, ce n'est plus une droite : 15, puis 42, 58, 75 %).
  // En ligne depuis le 22 novembre 2026 (lot B, étape « jeu en ligne », cahier § 12.7), au choix de l'hôte.
  zenith:{nom:'Batterie Zénith', taille:2, pv:1100, cout:900, temps:35, requiert:'usine',
    defense:{genre:'zenith', limite:1, zone:900, coutMunition:300, tempsMunition:60, stockMax:2, chancesBase:15, chancesAvecRadars:[42, 58, 75]},
    desc:'Défense antimissile de haute altitude : peut abattre en vol un missile lourd qui vise sa zone (pas le léger). Une seule par camp.'},
};
// Extracteur (25 novembre 2026, lot 3 de la grande carte) : installation neutre à capturer par un ouvrier, posée au
// départ d'une escarmouche hors ligne sur une carte qui porte un champ « extracteurs » (voir poserExtracteurs).
// Non constructible (absent de batimentsConstructibles), jamais réparé, ne compte pas pour rester en vie.
// Déclaré NON ÉNUMÉRABLE : BATIMENTS.extracteur se lit comme les autres, mais Object.keys(BATIMENTS) et les boucles
// « for in » ne le voient pas. Ainsi la table des bâtiments du jeu en ligne (tablesReseau, qui doit finir par la
// Zénith), le préchauffage des modèles 3D et les vignettes restent exactement ceux d'avant : l'extracteur n'existe
// jamais en ligne. Réglages : objet EXTRACTEUR ci-dessous.
Object.defineProperty(BATIMENTS, 'extracteur', {enumerable:false, value:{nom:'Pompe à pétrole', taille:2, pv:1200, cout:0, temps:0, extracteur:true,
  desc:'Pompe le pétrole du sous-sol. Un ouvrier la capture en restant 10 s à côté ; elle rapporte ensuite des réserves à son propriétaire. Jamais réparée.'}});
// Extracteurs (25 novembre 2026, lot 3) : durée de la capture (s de jeu cumulées, ouvrier à portée), revenu versé au
// propriétaire toutes les « periode » s (sans multiplicateur de difficulté), distance (px, bord du bâtiment) où
// l'ouvrier s'arrête (approche) et jusqu'où sa capture compte encore (portee : un peu plus, pour que les petites
// poussées entre unités voisines n'interrompent pas la capture).
// valeur : ce qu'il vaut en points de commandement pour qui le détruit (un bâtiment sans prix vaut 800).
const EXTRACTEUR = {duree:10, revenu:10, periode:5, approche:30, portee:60, valeur:300};
// Une entité est-elle un extracteur ? (fonction pure ; toujours fausse sans extracteur, ce qui laisse sans effet
// tous les filtres qui l'emploient sur les cartes, missions et parties en ligne qui n'en ont pas)
function estExtracteur(e){ return !!(e && e.def && e.def.extracteur); }
// Immeuble de la ville (28 novembre 2026, lot 4 de la grande carte, cahier travaux/carte8/CAHIER-LOT4.md) : bâtiment
// neutre que l'infanterie de combat occupe et d'où elle tire. Posé au départ d'une escarmouche hors ligne sur une carte
// qui porte un champ « immeubles » (voir poserImmeubles). Déclaré NON ÉNUMÉRABLE, comme l'extracteur : ni barre de
// construction, ni tables du jeu en ligne, ni préchauffage, ni vignette. Réglages : objet IMMEUBLE ci-dessous.
Object.defineProperty(BATIMENTS, 'immeuble', {enumerable:false, value:{nom:'Immeuble', taille:3, pv:1500, cout:0, temps:0, immeuble:true,
  desc:'Immeuble de ville à occuper : cinq fantassins de combat au plus y entrent et tirent des fenêtres ; tant qu’il tient, il encaisse à leur place. Vide, il est neutre et intouchable.'}});
// Lanceur de satellites (décembre 2026, demande du propriétaire du 28 novembre 2026, avec le brouillard de guerre) :
// bâtiment constructible par les deux camps, UN SEUL MODÈLE aux couleurs du camp, proposé seulement quand l'option
// « Brouillard de guerre » est cochée (batimentsConstructibles). Déclaré NON ÉNUMÉRABLE, comme l'extracteur et
// l'immeuble : Object.keys(BATIMENTS), donc la table des bâtiments du jeu en ligne que les essais comparent, le
// préchauffage et les vignettes d'avant, ne changent pas ; il est ajouté en fin de table du codec (batimentsCodec).
// Sous-objet satellite : limite (lanceurs par camp, chantier compris), max (satellites par lanceur, en orbite ou en
// préparation), cout et temps (prix et s de préparation d'un satellite), zone (côté, px, du carré vu), vitesse (px/s
// de la descente du carré), pas (décalage vers la droite d'un passage au suivant, en part du côté : 0,85 laisse les
// passages se recouvrir un peu). Les satellites restent en orbite jusqu'à la fin de la partie, mais sont perdus si le
// lanceur est détruit (ils sont tenus par lui : b.sat). L'ordinateur ne le construit pas (ses plans sont fixes).
Object.defineProperty(BATIMENTS, 'lanceur', {enumerable:false, value:{nom:'Lanceur de satellites', taille:3, pv:1200, cout:800, temps:35, requiert:'usine',
  satellite:{limite:1, max:2, cout:800, temps:45, zone:800, vitesse:400, pas:0.85},
  desc:'Lance jusqu’à deux satellites. Chacun montre un carré de la carte qui descend de haut en bas, puis recommence un peu plus à droite. Lanceur détruit : satellites perdus.'}});
// Une entité est-elle un lanceur de satellites ? (fonction pure ; toujours fausse sans lanceur)
function estLanceur(e){ return !!(e && e.def && e.def.satellite); }
// Bâtiments d'IA, lot 1 (9 décembre 2026, `?v=61`, synthèse approuvée par le propriétaire le 9 décembre 2026) : centrale,
// laboratoire d'IA, centre de données. Option d'escarmouche HORS LIGNE « Bâtiments d'IA », décochée par défaut
// (calculActif). Dans le code, le radical est « calcul » (et non « IA », qui désigne déjà l'ordinateur : etatIA,
// camps[x].ia…). Mêmes bâtiments pour les deux camps, un seul modèle 3D chacun aux couleurs du camp. Déclarés NON
// ÉNUMÉRABLES comme le lanceur : Object.keys(BATIMENTS), donc les tables du jeu en ligne (tablesReseau, batimentsCodec),
// le préchauffage et les vignettes d'avant, ne changent pas ; ils n'existent jamais en ligne.
// Sous-objet calcul : genre ('centrale', 'laboratoire', 'centre') ; production et bonusEau (électricité fournie par
// une centrale, et en plus près de l'eau : bonus, jamais une obligation, trois cartes n'ont pas d'eau) ; besoin
// (électricité consommée en service) ; donnees (données produites par seconde en service) ; limite (par camp,
// chantiers compris). Tous ces chiffres sont des valeurs de départ, non mesurées.
// L'ordinateur ne les construit pas (ses plans sont fixes) : lot ultérieur.
Object.defineProperty(BATIMENTS, 'centrale', {enumerable:false, value:{nom:'Centrale', taille:3, pv:1400, cout:600, temps:35, requiert:'usine',
  calcul:{genre:'centrale', production:5, bonusEau:3},
  desc:'Électricité des bâtiments d’IA : 5, ou 8 près de l’eau. Il en faut deux pour tout faire tourner loin de l’eau.'}});
Object.defineProperty(BATIMENTS, 'laboratoire', {enumerable:false, value:{nom:'Laboratoire d’IA', taille:3, pv:1200, cout:700, temps:35, requiert:'centrale',
  calcul:{genre:'laboratoire', limite:1, besoin:2, donnees:0.5},
  desc:'Données : 0,5 par seconde avec 2 d’électricité. Ouvre les centres de données. Un par camp.'}});
Object.defineProperty(BATIMENTS, 'centreDonnees', {enumerable:false, value:{nom:'Centre de données', taille:2, pv:900, cout:500, temps:25, requiert:'laboratoire',
  calcul:{genre:'centre', limite:2, besoin:3, donnees:1},
  desc:'Données : 1 par seconde avec 3 d’électricité, laboratoire en service. S’arrête en premier si le courant manque, et sans laboratoire. Deux par camp.'}});
// Types de l'onglet « IA » de la barre de construction, dans cet ordre.
const TYPES_CALCUL = ['centrale', 'laboratoire', 'centreDonnees'];
// Réglages : eauCases = « près de l'eau » : une case d'eau (grille 1 : mer, rivière, lac) à cette distance au plus du
// bord de l'emprise, en cases (carré autour de l'emprise ; choix fait sans le propriétaire, à valider) ; donneesMax =
// borne du stock à la lecture d'une sauvegarde.
const CALCUL = {eauCases:3, donneesMax:1e9};
// Lot IA 2 (9 décembre 2026, `?v=64`, synthèse § 2) : générations de modèles, recherchées au laboratoire d'IA, une à la
// fois, dans l'ordre. MODELES[g] : cout (réserves) et donnees (stock de données) payés à la commande, temps (s de
// recherche, laboratoire en service), elec (électricité prise par le modèle en service). MODELES[0] : aucun modèle.
// Valeurs de départ de la synthèse, non mesurées.
const MODELES = [{cout:0, donnees:0, temps:0, elec:0}, {cout:300, donnees:0, temps:45, elec:1}, {cout:600, donnees:200, temps:75, elec:3}, {cout:1000, donnees:500, temps:120, elec:6}];
// Autres sources de données (synthèse § 2) : parUnite = par unité ennemie détruite par le camp ; pompe et satellite =
// par seconde, par pompe à pétrole tenue et par satellite en orbite.
const SOURCES_DONNEES = {parUnite:2, pompe:0.1, satellite:0.25};
// Une entité est-elle un bâtiment d'IA ? (fonction pure ; toujours fausse sans eux)
function estCalcul(e){ return !!(e && e.def && e.def.calcul); }
// Réglages des immeubles (lot 4) : places (occupants au plus), partPV (part de leurs PV du moment gardée par les
// occupants à l'effondrement), valeur (points de commandement de qui l'effondre : comme un bâtiment sans prix),
// entree (px entre le bord de l'unité et le bord du bâtiment, compté sur le carré de l'emprise, en deçà duquel une unité
// en route entre), etage (hauteur d'un étage, pour les éclairs de tir aux fenêtres), sortieMax (rayon, en cases autour
// de l'emprise, où chercher les cases libres de sortie).
// delaiEntree (29 novembre 2026) : s de jeu cumulées après lesquelles un ordre « occuper » qui n'a pas abouti tombe.
const IMMEUBLE = {places:5, partPV:0.5, valeur:800, entree:16, etage:11, sortieMax:6, delaiEntree:30, pied:150};
// Une entité est-elle un immeuble ? (fonction pure ; toujours fausse sans immeuble)
function estImmeuble(e){ return !!(e && e.def && e.def.immeuble); }
// Bâtiment « hors base » (lot 4) : extracteur ou immeuble. Mêmes exclusions pour les deux (règle 12 du cahier) : ne
// compte pas pour rester en vie, n'est jamais un objectif d'attaque de l'ordinateur, n'entre pas dans ses « bats »,
// ne reçoit pas de point de ralliement. Fonction pure ; sans extracteur ni immeuble, toujours fausse.
function estAnnexe(e){ return estExtracteur(e) || estImmeuble(e); }
// Infanterie de combat admise dans un immeuble (règle 5) : fantassin armé (mitraillette, bazooka, tireur d'élite) ; ni
// ouvrier, ni soigneur, ni véhicule. Fonction pure.
function admisImmeuble(u){ return !!(u && u.est === 'unite' && u.def.forme === 'infanterie' && u.def.arme && !u.def.repare && !u.def.ouvrier); }
// Une entité est-elle une galerie de tir ? (fonction pure ; faux pour tout ce qui n'est pas un bâtiment galerie)
function estGalerie(e){ return !!(e && e.def && e.def.galerie); }
// Galerie fermée (novembre 2026) : terminée et hors cycle de tir. Règle « porte close, rien ne passe » :
// elle ne reçoit alors aucun dégât et n'est jamais prise pour cible (peutCibler, explosionZone,
// impactProjectile, infliger, fonctions de cible de l'ordinateur), jugé au moment du coup. En chantier ou
// ouverte (cycle de 19,5 s depuis le 2 décembre 2026, lot allure ; 17,5 s depuis le 19 novembre, 16 s avant), c'est un bâtiment ordinaire. Fonction pure ; toujours fausse sans galerie, ce qui
// laisse tous ces filtres sans effet quand aucune galerie n'existe.
function galerieFermee(e){ return estGalerie(e) && !e.enCours && !!e.gal && e.gal.t0 === null; }
// Défense antimissile (19 novembre 2026) : Batterie Parasol, Radar de veille (fonctions pures ; fausses pour tout
// ce qui n'a pas de sous-objet defense, donc sans effet quand aucun de ces bâtiments n'existe).
function estParasol(e){ return !!(e && e.def && e.def.defense && e.def.defense.genre === 'parasol'); }
function estRadar(e){ return !!(e && e.def && e.def.defense && e.def.defense.genre === 'radar'); }
// Lot B (21 novembre 2026) : Batterie Zénith ; estBatterie : l'une ou l'autre des deux batteries (celles qui ont des
// munitions, b.para). Fonctions pures, fausses sans sous-objet defense.
function estZenith(e){ return !!(e && e.def && e.def.defense && e.def.defense.genre === 'zenith'); }
function estBatterie(e){ return estParasol(e) || estZenith(e); }

// ---------- Factions ----------
const FACTIONS = {
  halden:{nom:'Groupe Halden', couleur:'#3fa7ff', fonce:'#1c4f80', clair:'#a8d8ff',
    ouvrier:'technicien', special:'relais', defense:'tourelle', rayonAura:380,
    auraTexte:'Dans le réseau de relais : +25 % de dégâts.',
    // Dépôt : constructible par Halden aussi (point de déchargement hors du QG, production de collecteurs),
    // sans l'aura de ravitaillement, propre à Karsk (voir auraActive). En mission : seulement si la
    // mission le nomme dans ses bâtiments autorisés (voir batimentsConstructibles).
    extras:['depot'], antiair:'rempart', reparateurs:['mecano', 'atelier'], helicos:['frelon', 'busard'],
    galerie:'aiguille',   // galerie de tir (novembre 2026), seulement si galeriesActives()
    production:{qg:['technicien','collecteur'], depot:['collecteur'], caserne:['operateur','javelot','traqueur','mecano'],
      usine:['lynx','faucheur','bastion','rempart','atelier'], aeroport:['f15','f35','rafale','frelon','busard']},
    iaVehicules:['lynx','bastion','faucheur','bastion','lynx','faucheur'],
    iaInfanterie:['operateur','javelot','operateur','traqueur','operateur','javelot'],
    victoire:'Les usines de Port-Calmes sont sécurisées. Le contrat est rempli — et la facture sera salée.',
    defaite:'Halden se retire de Port-Calmes. Les actionnaires apprécieront peu.'},
  karsk:{nom:'République de Karsk', couleur:'#e2533f', fonce:'#7e2418', clair:'#ffb4a8',
    ouvrier:'sapeur', special:'depot', defense:'bunker', rayonAura:330,
    auraTexte:'Ravitaillé : tir plus rapide et réparation lente.',
    antiair:'sentinelle', reparateurs:['infirmier', 'depanneuse'], helicos:['taon', 'vautour'],
    galerie:'terrier',    // galerie de tir (novembre 2026), seulement si galeriesActives()
    production:{qg:['sapeur','collecteur'], depot:['collecteur'], caserne:['conscrit','grenadier','guetteur','infirmier'],
      usine:['ours','grele','sentinelle','depanneuse'], aeroport:['f15','f35','rafale','taon','vautour']},
    iaVehicules:['ours','grele','ours','sentinelle'],
    iaInfanterie:['conscrit','conscrit','grenadier','conscrit','guetteur','conscrit','grenadier'],
    victoire:'Le drapeau de Karsk flotte sur Port-Calmes. L’eau coulera désormais vers le nord.',
    defaite:'Les divisions de Karsk refluent vers la frontière. La côte leur échappe.'},
  neutre:{nom:'Régie des eaux de Varenne', couleur:'#e8eef2', fonce:'#5d7380', clair:'#ffffff',
    ouvrier:null, special:null, defense:null, rayonAura:0, auraTexte:'',
    production:{}, iaVehicules:[], victoire:'', defaite:''},
  // Envahisseurs du mode Surprises (camp X) : aucune base, aucune production.
  aliens:{nom:'Les Veilleurs', couleur:'#7df9d0', fonce:'#1b2a33', clair:'#d9fff4',
    ouvrier:null, special:null, defense:null, rayonAura:0, auraTexte:'',
    production:{}, iaVehicules:[], victoire:'', defaite:''},
};

// ---------- Pouvoirs (points de commandement) ----------
const POUVOIRS = {
  halden:[
    {cle:'frappe', nom:'Frappe de précision', cout:3, recharge:35, rayon:70, cible:true,
      desc:'Un missile guidé frappe une petite zone après une seconde.'},
    {cle:'essaim', nom:'Essaim', cout:10, recharge:150, rayon:180, cible:true, super:true,
      desc:'Super-arme : une nuée de micro-drones s’abat sur une large zone.'},
  ],
  karsk:[
    {cle:'renforts', nom:'Renforts', cout:3, recharge:45, cible:false,
      desc:'Cinq conscrits arrivent immédiatement au QG.'},
    {cle:'marteau', nom:'Marteau', cout:10, recharge:150, rayon:220, cible:true, super:true,
      desc:'Super-arme : barrage d’artillerie lourde sur une large zone.'},
  ],
  neutre:[],
  aliens:[],
};

// vagueMul : multiplie la taille des vagues de mission.
// invasion : réglages des envahisseurs du mode Surprises (voir majVaisseauMere) :
//   pv, bouclier : du vaisseau-mère ; ni le bouclier ni les PV ne se régénèrent (demande du propriétaire,
//   novembre 2026 : « pas de récupération de vie ») ;
//   rayonDeg, rayonZone : dégâts et rayon (px) du rayon principal ; charge : s d'alerte avant l'impact ;
//   rayonRecharge : s entre deux tirs ; defDeg : dégâts d'un tir de défense rapprochée (deux cibles par salve) ;
//   escadrille / dardsMax / dardsT : dards lâchés par escadrille, plafond de dards vivants, intervalle (s) ;
//   rodeurs / rodeursMax / rodeursT : de même pour les rôdeurs déposés au sol ;
//   vitesse : px/s ; observation : s d'immobilité (sans rayon) après l'arrivée.
// Réglage « normal » par simulations (robot joueur raisonnable, alliance, arrivée à 5 min de jeu) :
// victoire en 6 à 12 min après l'arrivée avec une base très entamée, ou défaite ; voir le compte rendu.
// Adouci en novembre 2026 (« trop fort ») : plus de régénération, rayon principal environ 25 % moins
// fréquent (rayonRecharge 50 -> 67, 34 -> 45), largages de dards et de rôdeurs espacés d'environ 15 %.
// Novembre 2026, second adoucissement (Halden perdait encore avec l'alliance) : PV et bouclier abaissés
// (normal 25 000 + 6 000 -> 7 000 + 2 000 ; facile et difficile dans les mêmes proportions environ),
// avec l'alternance des bases et l'allié qui attaque vraiment. Essais testerInvasion (robot raisonnable,
// alliance, arrivée à 300 s, normal) : Halden gagne 509 s après l'arrivée, Karsk 558 s (avant la
// correction des tireurs d'élite : 779 s et 901 s).
const DIFFICULTES = {
// Bouclier du vaisseau-mère doublé le 20 novembre 2026, à la demande du propriétaire (1 500 / 2 000 / 2 500 avant).
  facile:   {revenu:0.7, premiereVague:330, vague:5, vagueMul:0.7,
    invasion:{pv:5600, bouclier:3000, rayonDeg:320, rayonZone:95, charge:4.5, rayonRecharge:67, defDeg:9,
      escadrille:2, dardsMax:4, dardsT:98, rodeurs:1, rodeursMax:2, rodeursT:110, vitesse:12, observation:90}},
  normal:   {revenu:1.0, premiereVague:210, vague:7, vagueMul:1,
    invasion:{pv:7000, bouclier:4000, rayonDeg:400, rayonZone:100, charge:4, rayonRecharge:67, defDeg:12,
      escadrille:2, dardsMax:5, dardsT:80, rodeurs:1, rodeursMax:2, rodeursT:86, vitesse:14, observation:60}},
  difficile:{revenu:1.35, premiereVague:150, vague:8, vagueMul:1.3,
    invasion:{pv:10000, bouclier:5000, rayonDeg:500, rayonZone:110, charge:4, rayonRecharge:45, defDeg:16,
      escadrille:3, dardsMax:9, dardsT:64, rodeurs:2, rodeursMax:5, rodeursT:69, vitesse:16, observation:40}},
};
// Ultra (novembre 2026, décision du propriétaire : « très intelligent et rusé », AUCUNE TRICHE) : revenu 1,
// exactement comme le joueur ; rythme de Difficile pour la première vague ; vaisseau du mode Surprises de
// Difficile. Ses comportements propres sont dans la section 7 ter (majUltra). En mission, Ultra reprend
// Difficile tel quel (voir reglagesMission et niveauIA) : les missions sont scénarisées.
DIFFICULTES.ultra = {revenu:1.0, premiereVague:150, vague:8, vagueMul:1.3, invasion:DIFFICULTES.difficile.invasion};
// Réglages de difficulté d'une mission (seules les missions l'appellent) : Ultra y vaut Difficile.
function reglagesMission(){ return DIFFICULTES[difficulte === 'ultra' ? 'difficile' : difficulte] || DIFFICULTES.normal; }

// =====================================================================
//  2. ÉTAT DU JEU ET OUTILS
// =====================================================================
let ents = [], projectiles = [], effets = [], evenements = [], messages = [];
let prochainId = 1, temps = 0, enJeu = false, enPause = false, partieFinie = false;
let camps = {}, selection = [], groupes = {};
let mode = null;               // {type:'placer', bat} | {type:'pouvoir', cle} | {type:'attaque'}
// Dernière alerte « notre base est attaquée » de chaque camp (touche Espace du joueur local : alerteDe(campLocal())).
const alertes = {};
function alerteDe(camp){ return alertes[camp] || (alertes[camp] = {t:-99, x:0, y:0}); }
let population = {J:0, I:0, K:0, L:0, N:0, X:0};
let RELATIONS = {};            // {I_attaque_N: true, ...} : par défaut personne n'attaque le camp neutre
let issuePartie = null;        // escarmouche terminée : {victoire, alliance, t, camps} (outils de test)
let alliance = false;          // mode Surprises : trêve générale de tous les camps (J, I, K, L) contre les envahisseurs (X)
let pouvoirsActifs = {J:true, I:true, K:true, L:true};
// Option « Galeries de tir » de l'écran d'escarmouche (novembre 2026), décochée par défaut. Seule la case
// (ou le paramètre d'adresse ?galeries=1) la change ; la lire par galeriesActives(), jamais directement.
let optionGaleries = false;
// Même réglage pour une partie en ligne (20 novembre 2026, galeries en ligne, lot 1), faux par défaut : case de
// l'hôte sur l'écran du salon (pré-cochée par ?galeries=1), transmise aux invités dans les données de lancement
// (debut.galeries) ; mode ?echo : ?echo&galeries=1. Lu par galeriesActives() seulement quand modeReseau !== null.
let galeriesEnLigne = false;
// ---------- Camps ----------
// Deux notions distinctes, à ne pas confondre :
//  - le camp du JOUEUR LOCAL (campJoueur / campLocal()) : celui que l'interface montre et commande
//    (barre, sélection, messages « notre base », minicarte). C'est la seule source de cette information :
//    le futur mode en ligne n'aura qu'à la fixer autrement sur chaque poste.
//  - les relations entre camps (hostile, allies, equipeDe) : elles ne supposent jamais que l'adversaire
//    est I. En escarmouche, deux camps sont alliés quand ils ont la même équipe ; en mission, J et I
//    restent ennemis (relations de la mission pour le camp neutre N).
// camps[id] = {id, faction, equipe ('A'..'D'), couleur ('#rrggbb'), ia (ordinateur ?), elimine, elimineT,
//   reserves, points, recharges}. Un camp « ia:false » autre que campJoueur sera tenu par un humain distant.
let campJoueur = 'J';
function campLocal(){ return campJoueur; }
// Change le camp du joueur local en cours de partie (outils de test ; demain : le siège pris en ligne) et
// reconstruit ce que l'interface en tire. Ne touche pas aux camps eux-mêmes (ia, équipes).
function definirCampLocal(id){
  if(!camps[id]) return false;
  campJoueur = id;
  selectionner([]); groupes = {}; mode = null;
  signaturePanneau = null; signatureFab = ''; signatureBandeau = '';
  if(enJeu){
    construireBarrePouvoirs(); construireBandeauCamps();
    const q = ents.find(b => b.camp === id && b.type === 'qg' && !b.mort) || ents.find(e => e.camp === id && !e.mort);
    if(q && window.R3D && R3D.vue) centrerSur(q.x, q.y + 120);
  }
  return true;
}
// Huit camps au plus depuis novembre 2026 (grande carte, hors ligne) ; N et X sont pris (neutres, envahisseurs).
const CAMPS_JOUEURS = ['J', 'I', 'K', 'L', 'M', 'O', 'P', 'Q'];   // ordre fixe : emplacements, bandeau, boucles
const COULEURS_CAMPS = {J:'#3fa7ff', I:'#e2533f', K:'#58c96b', L:'#e8c33f', M:'#f08a2e', O:'#a878e8', P:'#3fd0c4', Q:'#f07fb4'};
const CAMPS_EN_LIGNE = CAMPS_JOUEURS.slice(0, 4);                  // en ligne sur les cartes de 80 × 56 : J, I, K, L (huit camps sur la grande carte depuis le 26 novembre 2026 : campsMaxEnLigne)
const NOMS_COULEURS = {J:'Bleu', I:'Rouge', K:'Vert', L:'Jaune', M:'Orange', O:'Violet', P:'Turquoise', Q:'Rose'};
// Camps de joueurs présents dans la partie (2 en mission et en duel, jusqu'à 4 en escarmouche).
function campsEnJeu(){ return CAMPS_JOUEURS.filter(id => camps[id]); }
function campsIA(){ return campsEnJeu().filter(id => camps[id].ia); }
function enVie(id){ return !!camps[id] && !camps[id].elimine; }
// Équipe d'un camp : son champ equipe, sinon son propre identifiant (missions : J et I s'opposent).
function equipeDe(id){ const c = camps[id]; return c && c.equipe ? c.equipe : id; }
function nomCamp(id){ return NOMS_COULEURS[id] || id; }
function couleurCamp(id){ const c = camps[id]; return c && typeof c.couleur === 'string' ? c.couleur : null; }
let difficulte = 'normal';
// Statistiques de fin de partie, par camp (statsDe(camp)) ; « stats » est la vue du joueur local
// (mêmes champs qu'avant : produites, perdues, detruites), lue par l'écran de fin et les outils de test.
let statsCamps = {};
function statsDe(camp){ return statsCamps[camp] || (statsCamps[camp] = {produites:0, perdues:0, detruites:0}); }
const stats = {};
for(const k of ['produites', 'perdues', 'detruites']) Object.defineProperty(stats, k, {enumerable:true,
  get(){ return statsDe(campLocal())[k]; }, set(v){ statsDe(campLocal())[k] = v; }});
const souris = {x:0, y:0, mx:0, my:0, bas:false, dx:0, dy:0, dedans:false, miniBas:false};
const touches = {};

const dist = (a,b) => Math.hypot(a.x-b.x, a.y-b.y);
const distBord = (a,b) => Math.hypot(a.x-b.x, a.y-b.y) - (b.rayon||0);
function diffAngle(a,b){ let d = (b-a) % (Math.PI*2); if(d > Math.PI) d -= Math.PI*2; if(d < -Math.PI) d += Math.PI*2; return d; }
function tournerVers(a,b,max){ const d = diffAngle(a,b); return Math.abs(d) <= max ? b : a + Math.sign(d)*max; }
function faction(campId){ return FACTIONS[(camps[campId] || camps.N || {faction:'neutre'}).faction] || FACTIONS.neutre; }
function enMinSec(t){ const m = Math.floor(t/60), s = Math.floor(t%60); return String(m).padStart(2,'0')+':'+String(s).padStart(2,'0'); }
function echapper(t){ return String(t == null ? '' : t).replace(/[&<>"]/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c])); }
// Altitude d'une entité : 0 au sol ; champ « alt » s'il existe (avions), sinon HAUTEUR_VOL (drones).
function altitudeDe(e){
  if(!e || !e.def || !e.def.aerien) return 0;
  return typeof e.alt === 'number' ? e.alt : HAUTEUR_VOL;
}
// Entité réellement en l'air : une unité aérienne, sauf un avion posé ou qui roule (alt proche de 0),
// qui est alors une cible au sol comme une autre.
function enVol(e){ return !!(e && e.def && e.def.aerien) && altitudeDe(e) >= 6; }
// Hauteur (en 3D) du point de visée d'une entité : sert aux tracés de tir et aux explosions.
function hauteurVisee(e){
  if(!e || !e.def) return 8;
  // Occupant d'un immeuble (lot 4) : tire de la fenêtre de son étage (champ absent sans immeuble).
  if(e.dans) return 7 + IMMEUBLE.etage*(e.etage || 0);
  if(e.est === 'batiment') return 18;
  if(e.def.aerien) return Math.max(6, altitudeDe(e));
  return {infanterie:8, ouvrier:8, vehicule:10, char:12, artillerie:11, antiair:11, camion:11, atelier:12}[e.def.forme] || 8;
}
// Distance d'un point à une ligne brisée [[x,y], ...].
function distPolyligne(x, y, pts){
  let best = Infinity;
  if(!pts || !pts.length) return best;
  if(pts.length === 1) return Math.hypot(x-pts[0][0], y-pts[0][1]);
  for(let i=0; i<pts.length-1; i++){
    const [ax,ay] = pts[i], [bx,by] = pts[i+1], dx = bx-ax, dy = by-ay, l2 = dx*dx + dy*dy;
    const t = l2 ? Math.max(0, Math.min(1, ((x-ax)*dx + (y-ay)*dy)/l2)) : 0;
    best = Math.min(best, Math.hypot(x-(ax+dx*t), y-(ay+dy*t)));
  }
  return best;
}

// =====================================================================
//  3. CARTE
//  Globales lues par les modules 3D : CARTE, grille, cote(x), roches,
//  bosquets, RIVIERES, PONTS, STRUCTURES, ROUTES, noeuds.
// =====================================================================
const grille = new Uint8Array(COLS*LIGNES);   // 0 libre, 1 eau, 2 obstacle (roche, bois, structure), 3 bâtiment
var CARTE = null;
var roches = [], bosquets = [], RIVIERES = [], PONTS = [], STRUCTURES = [], ROUTES = [], noeuds = [];
let coteBase = Infinity, coteOndes = null;
let basesCarte = {J:{c:9, r:24}, I:{c:68, r:24}};
const TYPES_STRUCTURES = ['usine_dessal', 'village', 'port', 'raffinerie', 'ruines', 'phare', 'ferme', 'barrage'];
const MARGE_ROUTE = 70;   // les rochers isolés restent à cette distance des routes

// Ligne de côte : la mer occupe y > cote(x). Sans mer, renvoie Infinity.
function cote(x){
  if(!coteOndes) return coteBase;
  let y = coteBase;
  for(const o of coteOndes) y += o[0]*Math.sin(x/o[1] + o[2]);
  return y;
}
function crete(x0,y0,x1,y1,n){
  for(let i=0;i<n;i++){
    const t = n > 1 ? i/(n-1) : 0;
    roches.push({x:x0+(x1-x0)*t+(alea()-.5)*40, y:y0+(y1-y0)*t+(alea()-.5)*30, r:40+alea()*26});
  }
}
function nombre(v, def){ return (typeof v === 'number' && isFinite(v)) ? v : def; }
function dansPont(p, x, y){
  const a = nombre(p.angle, 0), dx = x - p.x, dy = y - p.y;
  const long = dx*Math.cos(a) + dy*Math.sin(a), trav = -dx*Math.sin(a) + dy*Math.cos(a);
  return Math.abs(long) <= nombre(p.longueur, 140)/2 && Math.abs(trav) <= Math.max(nombre(p.largeur, 50)/2, 28);
}
function avertirCarte(texte){ console.warn('[Carte ' + (CARTE && CARTE.id || '?') + '] ' + texte); }
// Emplacements de départ d'une carte, dans l'ordre : ancien format {J, I} (missions, Port-Calmes) ou
// liste de quatre emplacements [{c, r}, ...] (0 et 1 opposés pour l'escarmouche à deux, 2 et 3 en réserve
// pour un futur mode à quatre camps). Fonction pure.
function emplacementsCarte(carte){
  const b = carte && carte.bases, ok = e => e && isFinite(e.c) && isFinite(e.r);
  if(Array.isArray(b)) return b.filter(ok);
  if(b && typeof b === 'object') return ['J', 'I'].map(k => b[k]).filter(ok);
  return [];
}

// Extracteurs d'une carte (25 novembre 2026, lot 3) : champ facultatif « extracteurs » [{c, r}, ...] (coin haut-gauche
// en cases, bâtiment de 2 × 2 cases), entrées invalides écartées. Fonction pure ; liste vide sans ce champ.
function extracteursCarte(carte){
  const l = carte && carte.extracteurs;
  return Array.isArray(l) ? l.filter(e => e && Number.isInteger(e.c) && Number.isInteger(e.r) && e.c >= 0 && e.r >= 0 && e.c + 2 <= COLS && e.r + 2 <= LIGNES) : [];
}
// Immeubles d'une carte (28 novembre 2026, lot 4) : champ facultatif « immeubles » [{c, r, nom}, ...] (coin haut-gauche
// en cases, bâtiment de 3 × 3 cases), entrées invalides écartées. Fonction pure ; liste vide sans ce champ.
function immeublesCarte(carte){
  const l = carte && carte.immeubles;
  return Array.isArray(l) ? l.filter(e => e && Number.isInteger(e.c) && Number.isInteger(e.r) && e.c >= 0 && e.r >= 0 && e.c + 3 <= COLS && e.r + 3 <= LIGNES) : [];
}
// Charge une carte (objet de données) : remplit les globales et la grille.
// « evitements » : cercles {x, y, r} où ne pas poser de rochers (départ d'une mission).
function chargerCarte(carte, evitements){
  CARTE = carte;
  graine = nombre(carte.graine, 20341);
  roches.length = 0; noeuds.length = 0;
  ROUTES = Array.isArray(carte.routes) ? carte.routes.filter(rt => Array.isArray(rt) && rt.length >= 2) : [];
  RIVIERES = Array.isArray(carte.rivieres) ? carte.rivieres.filter(rv => rv && Array.isArray(rv.points) && rv.points.length >= 2)
    .map(rv => ({points:rv.points, largeur:nombre(rv.largeur, 70)})) : [];
  PONTS = Array.isArray(carte.ponts) ? carte.ponts.filter(p => p && isFinite(p.x) && isFinite(p.y))
    .map(p => ({x:p.x, y:p.y, angle:nombre(p.angle, 0), longueur:nombre(p.longueur, 140), largeur:nombre(p.largeur, 50)})) : [];
  bosquets = Array.isArray(carte.bosquets) ? carte.bosquets.filter(b => b && isFinite(b.x) && isFinite(b.y) && b.r > 0) : [];
  STRUCTURES = [];
  for(const s of (Array.isArray(carte.structures) ? carte.structures : [])){
    if(!s || !isFinite(s.x) || !isFinite(s.y) || !(s.l > 0) || !(s.h > 0)){ avertirCarte('structure invalide ignorée : ' + JSON.stringify(s)); continue; }
    if(!TYPES_STRUCTURES.includes(s.type)) avertirCarte('type de structure inconnu « ' + s.type + ' » (gardée comme obstacle).');
    STRUCTURES.push({type:s.type, x:s.x, y:s.y, l:s.l, h:s.h, nom:s.nom || null});
  }
  if(carte.cote && isFinite(carte.cote.base)){
    coteBase = carte.cote.base;
    coteOndes = (Array.isArray(carte.cote.ondes) ? carte.cote.ondes : []).filter(o => Array.isArray(o) && o.length >= 2)
      .map(o => [nombre(o[0], 0), nombre(o[1], 100) || 100, nombre(o[2], 0)]);
  } else { coteBase = Infinity; coteOndes = null; }
  const empl = emplacementsCarte(carte);
  if(empl.length >= 2) basesCarte = {J:empl[0], I:empl[1]};
  // Champs de minerai (cristaux de sel et de lithium). rayon : rayon logique (sélection, ordres) ;
  // le rendu les dessine sur environ 110 px de diamètre (R3D.Batiments.sync).
  for(const n of (Array.isArray(carte.noeuds) ? carte.noeuds : [])){
    if(!Array.isArray(n) || !isFinite(n[0]) || !isFinite(n[1])){ avertirCarte('champ de minerai invalide ignoré : ' + JSON.stringify(n)); continue; }
    const q = nombre(n[2], 3000);
    noeuds.push({x:n[0], y:n[1], reste:q, max:q, rayon:40});
  }
  // Crêtes rocheuses, puis rochers isolés (le tirage suit la graine : ordre important)
  for(const c of (Array.isArray(carte.cretes) ? carte.cretes : [])){
    if(Array.isArray(c) && c.length >= 5) crete(c[0], c[1], c[2], c[3], Math.max(1, Math.round(c[4])));
    else avertirCarte('crête invalide ignorée : ' + JSON.stringify(c));
  }
  const bases = empl.map(b => ({x:(b.c+1.5)*TUILE, y:(b.r+1.5)*TUILE}));
  const evit = evitements || [];
  const Z = carte.zoneRochers || {x:150, y:120, l:LARG-300, h:HAUT-240};
  const voulu = roches.length + Math.max(0, Math.round(nombre(carte.rochers, 0)));
  const maxEssais = Math.max(500, (voulu - roches.length)*12);
  const margeRoutes = nombre(carte.margeRoutes, MARGE_ROUTE);
  const sansRochers = (Array.isArray(carte.zonesSansRochers) ? carte.zonesSansRochers : []).filter(z => z && isFinite(z.x) && isFinite(z.y) && z.l > 0 && z.h > 0);
  // Extracteurs (25 novembre 2026, lot 3) : aucun rocher isolé à moins de 150 px de leur centre. Carte sans champ
  // « extracteurs » : liste vide, la condition ne rejette rien et le tirage est exactement celui d'avant.
  const centresExtr = extracteursCarte(carte).map(e => ({x:(e.c + 1)*TUILE, y:(e.r + 1)*TUILE}));
  let essais = 0;
  while(roches.length < voulu && essais++ < maxEssais){
    const x = Z.x + alea()*Z.l, y = Z.y + alea()*Z.h, r = 22 + alea()*22;
    if(y > cote(x) - 120) continue;
    if(bases.some(b => Math.hypot(x-b.x, y-b.y) < 480)) continue;
    if(evit.some(z => Math.hypot(x-z.x, y-z.y) < z.r)) continue;
    if(noeuds.some(n => Math.hypot(n.x-x, n.y-y) < 140)) continue;
    if(STRUCTURES.some(s => x > s.x-80 && x < s.x+s.l+80 && y > s.y-80 && y < s.y+s.h+80)) continue;
    if(margeRoutes > 0 && ROUTES.some(rt => distPolyligne(x, y, rt) < margeRoutes)) continue;
    if(sansRochers.some(z => x > z.x && x < z.x+z.l && y > z.y && y < z.y+z.h)) continue;
    if(RIVIERES.some(rv => distPolyligne(x, y, rv.points) < rv.largeur/2 + r + 30)) continue;
    if(PONTS.some(p => Math.hypot(x-p.x, y-p.y) < p.longueur/2 + 80)) continue;
    if(bosquets.some(b => Math.hypot(x-b.x, y-b.y) < b.r + r + 20)) continue;
    if(centresExtr.length && centresExtr.some(z => Math.hypot(x-z.x, y-z.y) < 150)) continue;
    roches.push({x, y, r});
  }
  // Grille de passage
  for(let r=0;r<LIGNES;r++) for(let c=0;c<COLS;c++){
    const x = (c+.5)*TUILE, y = (r+.5)*TUILE;
    let v = 0;
    if(y > cote(x) - 10) v = 1;
    else if(STRUCTURES.some(s => x > s.x && x < s.x+s.l && y > s.y && y < s.y+s.h)) v = 2;
    else if(roches.some(k => Math.hypot(k.x-x,k.y-y) < k.r)) v = 2;
    else if(bosquets.some(b => Math.hypot(b.x-x, b.y-y) < b.r)) v = 2;
    else if(RIVIERES.some(rv => distPolyligne(x, y, rv.points) < rv.largeur/2)) v = 1;
    if(v === 1 && y <= cote(x) - 10 && PONTS.some(p => dansPont(p, x, y))) v = 0;   // les ponts franchissent les rivières
    grille[r*COLS+c] = v;
  }
}
function libreC(c,r){ return c>=0 && r>=0 && c<COLS && r<LIGNES && grille[r*COLS+c] === 0; }
function libre(x,y){ return libreC(Math.floor(x/TUILE), Math.floor(y/TUILE)); }
function plusProcheLibre(c,r){
  if(libreC(c,r)) return [c,r];
  for(let d=1; d<25; d++){
    let best = null, bd = 1e9;
    for(let dc=-d; dc<=d; dc++) for(let dr=-d; dr<=d; dr++){
      if(Math.max(Math.abs(dc),Math.abs(dr)) !== d) continue;
      if(libreC(c+dc,r+dr)){ const dd = dc*dc+dr*dr; if(dd < bd){ bd = dd; best = [c+dc,r+dr]; } }
    }
    if(best) return best;
  }
  return null;
}
// Point libre le plus proche (coordonnées de jeu).
function pointLibre(x, y){
  const c = Math.max(0, Math.min(COLS-1, Math.floor(x/TUILE))), r = Math.max(0, Math.min(LIGNES-1, Math.floor(y/TUILE)));
  if(libreC(c, r)) return {x, y};
  const p = plusProcheLibre(c, r);
  return p ? {x:(p[0]+.5)*TUILE, y:(p[1]+.5)*TUILE} : {x, y};
}

// =====================================================================
//  4. RECHERCHE DE CHEMIN (A* sur la grille)
// =====================================================================
const NB = COLS*LIGNES;
const gS = new Float32Array(NB), fS = new Float32Array(NB), parent = new Int32Array(NB), etatA = new Uint8Array(NB);
// Fluidité (v24) : les pics de simulation de 13 à 20 ms (missions karsk-3 et karsk-4) venaient de
// rafales de 15 à 40 recherches de chemin dans un même pas. La recherche a été réécrite sans rien changer
// à son résultat : tas binaire dans un tableau typé (au lieu d'un tableau JS et d'échanges par
// déstructuration), voisins en tableaux plats, test de case libre et heuristique en ligne. Même ordre
// d'exploration, mêmes égalités, même plafond de 7 000 itérations : chemins identiques (vérifié sur
// 720 trajets tirés au hasard), environ 2,8 fois plus rapide.
const VOISIN_C = [1,-1,0,0,1,1,-1,-1], VOISIN_R = [0,0,1,-1,1,-1,1,-1], VOISIN_COUT = [1,1,1,1,1.414,1.414,1.414,1.414];
// 7 000 pour 80 × 56 (inchangé) ; une carte plus grande reçoit un plafond en proportion de sa grille, pour
// qu'un long trajet autour d'une crête ou de la ville ne retombe pas sur la ligne droite.
const MAX_ITER_CHEMIN = Math.max(7000, Math.ceil(7000*COLS*LIGNES/(80*56)));
const TAS = new Int32Array(8*MAX_ITER_CHEMIN + 16);   // au plus 8 ajouts par case retirée, plus le départ
function ligneLibre(x0,y0,x1,y1){
  const d = Math.hypot(x1-x0,y1-y0), n = Math.ceil(d/10);
  const px = d ? -(y1-y0)/d*9 : 0, py = d ? (x1-x0)/d*9 : 0;
  for(let k=1;k<=n;k++){
    const x = x0+(x1-x0)*k/n, y = y0+(y1-y0)*k/n;
    if(!libre(x,y) || !libre(x+px,y+py) || !libre(x-px,y-py)) return false;
  }
  return true;
}
function trouverChemin(x0,y0,x1,y1){
  const s = plusProcheLibre(Math.floor(x0/TUILE), Math.floor(y0/TUILE));
  const t = plusProcheLibre(Math.max(0,Math.min(COLS-1,Math.floor(x1/TUILE))), Math.max(0,Math.min(LIGNES-1,Math.floor(y1/TUILE))));
  if(!s || !t) return null;
  const tc = t[0], tr = t[1], deb = s[1]*COLS+s[0], fin = tr*COLS+tc;
  etatA.fill(0);
  let n = 0;   // taille du tas (TAS[0 .. n-1])
  const dx0 = Math.abs(s[0]-tc), dy0 = Math.abs(s[1]-tr);
  gS[deb] = 0; fS[deb] = dx0+dy0 - 0.586*Math.min(dx0,dy0); parent[deb] = -1; etatA[deb] = 1;
  TAS[n++] = deb;
  let iter = 0, trouve = false;
  while(n && iter++ < MAX_ITER_CHEMIN){
    // retrait du sommet (la dernière case prend sa place, puis descend)
    const cur = TAS[0];
    n--;
    if(n){
      TAS[0] = TAS[n]; let k = 0;
      for(;;){
        const l = 2*k+1, r = l+1; let m = k;
        if(l < n && fS[TAS[l]] < fS[TAS[m]]) m = l;
        if(r < n && fS[TAS[r]] < fS[TAS[m]]) m = r;
        if(m === k) break;
        const x = TAS[m]; TAS[m] = TAS[k]; TAS[k] = x; k = m;
      }
    }
    if(etatA[cur] === 2) continue;
    etatA[cur] = 2;
    if(cur === fin){ trouve = true; break; }
    const cc = cur % COLS, cr = (cur/COLS)|0;
    for(let v = 0; v < 8; v++){
      const dc = VOISIN_C[v], dr = VOISIN_R[v], nc = cc+dc, nr = cr+dr;
      if(nc < 0 || nr < 0 || nc >= COLS || nr >= LIGNES || grille[nr*COLS+nc] !== 0) continue;           // libreC
      if(dc && dr && (grille[cr*COLS+cc+dc] !== 0 || grille[(cr+dr)*COLS+cc] !== 0)) continue;           // coins
      const ni = nr*COLS+nc;
      if(etatA[ni] === 2) continue;
      const ng = gS[cur] + VOISIN_COUT[v];
      if(etatA[ni] === 1 && ng >= gS[ni]) continue;
      const dx = Math.abs(nc-tc), dy = Math.abs(nr-tr);
      gS[ni] = ng; fS[ni] = ng + (dx+dy - 0.586*Math.min(dx,dy)); parent[ni] = cur; etatA[ni] = 1;
      // ajout au tas (remontée)
      let k = n++; TAS[k] = ni;
      while(k > 0){ const p = (k-1)>>1; if(fS[TAS[p]] <= fS[TAS[k]]) break; const x = TAS[p]; TAS[p] = TAS[k]; TAS[k] = x; k = p; }
    }
  }
  if(!trouve) return null;
  const pts = [];
  for(let k = fin; k !== -1; k = parent[k]) pts.push({x:(k%COLS+.5)*TUILE, y:(((k/COLS)|0)+.5)*TUILE});
  pts.reverse();
  if(libre(x1,y1)) pts[pts.length-1] = {x:x1, y:y1};
  const lisse = []; let i = 0, ox = x0, oy = y0;
  while(i < pts.length){
    let j = pts.length-1;
    while(j > i && !ligneLibre(ox,oy,pts[j].x,pts[j].y)) j--;
    lisse.push(pts[j]); ox = pts[j].x; oy = pts[j].y; i = j+1;
  }
  return lisse;
}

// =====================================================================
//  5. ENTITÉS ET RELATIONS ENTRE CAMPS
// =====================================================================
function creerBatiment(type, camp, c, r, fini){
  const D = BATIMENTS[type], t = D.taille;
  const b = {id:prochainId++, est:'batiment', type, def:D, camp, c, r,
    x:(c+t/2)*TUILE, y:(r+t/2)*TUILE, rayon:t*TUILE/2,
    pvMax:D.pv, pv: fini ? D.pv : D.pv*0.1, enCours:!fini, progres: fini ? 1 : 0,
    file:[], prodT:0, rally:null, mort:false,
    // armement éventuel (tourelle, bunker) : mêmes champs qu'une unité
    angleT:Math.PI/2, tirT:-99, recharge:0, scan:Math.random()*0.3, cible:null, rang:0, kills:0,
    dansAura:false, auraT:0, toucheT:-99, nom:null};
  // Galerie de tir (novembre 2026) : état propre du cycle de tir et de la fabrication des missiles (aucun
  // tirage au hasard : l'ordre des calculs des autres bâtiments est inchangé). t0 : heure de l'ordre de tir
  // (null : fermée) ; cx, cy : point visé ; n : missiles engagés ; tires : départs faits ; stock : missiles
  // prêts ; fab : missiles commandés non terminés ; fabT : secondes restantes du missile en cours.
  // galT, galN : champs lus par le rendu (secondes dans le cycle, null si fermée ; lanceurs engagés).
  // Missile lourd (21 novembre 2026, cahier § 12.1) : lourd = missile lourd prêt (0 ou 1) ; fabLourd = lourd commandé
  // non terminé (0 ou 1) ; fabT sert aux deux (une seule fabrication à la fois) ; cycleLourd = vrai pendant un cycle
  // de tir lourd. Le rendu lira b.galLourd (posé par le moteur pendant un cycle lourd seulement).
  if(D.galerie) Object.assign(b, {gal:{t0:null, cx:0, cy:0, n:0, tires:0, stock:0, fab:0, fabT:0, lourd:0, fabLourd:0, cycleLourd:false}, galT:null, galN:0});
  // Batterie Parasol (19 novembre 2026) : état propre des munitions d'interception, sur le modèle de b.gal (ni
  // UNITES ni b.file ; aucun tirage au hasard). b.para = {stock, fab, fabT, autorise} : stock = munitions prêtes ;
  // fab = munitions commandées non terminées ; fabT = secondes restantes de celle en cours ; autorise = cycles de
  // galeries hostiles pour lesquels le camp a donné d'avance son accord d'interception, {cleCycleGalerie(g): true}.
  // Le rendu lira plus tard b.intT (heure du dernier tir d'intercepteur, absent avant) et b.angleT (caisson).
  // Batterie Zénith (21 novembre 2026, cahier § 12.2) : même état b.para que la Parasol.
  if(D.defense && (D.defense.genre === 'parasol' || D.defense.genre === 'zenith')) b.para = {stock:0, fab:0, fabT:0, autorise:{}};
  // Extracteur (25 novembre 2026, lot 3) : capture en cours et horloge du revenu (voir majExtracteurs).
  if(D.extracteur) Object.assign(b, {capture:null, revenuT:0});
  // Lanceur de satellites (décembre 2026) : sur le modèle de b.para. stock = satellites en orbite ; fab = satellites
  // commandés en préparation ; fabT = s restantes de celui en cours. Aucun tirage au hasard.
  if(D.satellite) b.sat = {stock:0, fab:0, fabT:0};
  // Laboratoire d'IA (lot IA 2) : recherche en cours, null ou {gen, reste (s)}. Sur le bâtiment : perdue avec lui.
  if(D.calcul && D.calcul.genre === 'laboratoire') b.recherche = null;
  // Immeuble (28 novembre 2026, lot 4) : occupants (unités retirées de ents, voir entrerImmeuble) et ruine.
  if(D.immeuble) Object.assign(b, {occupants:[], ruine:false});
  for(let rr=Math.max(0,r); rr<Math.min(LIGNES,r+t); rr++) for(let cc=Math.max(0,c); cc<Math.min(COLS,c+t); cc++) grille[rr*COLS+cc] = 3;
  ents.push(b);
  return b;
}
function creerUnite(type, camp, x, y){
  const D = UNITES[type];
  const u = {id:prochainId++, est:'unite', type, def:D, camp, x, y, rayon:D.rayon,
    pv:D.pv, pvMax:D.pv, angle:Math.PI/2, angleT:Math.PI/2, ordre:null, cible:null, chemin:null, dest:null,
    repath:0, recharge:0, scan:Math.random()*0.3, kills:0, rang:0, charge:0, minage:0, dansAura:false, auraT:0,
    enVague:false, mort:false, toucheT:-99, tirT:-99, nom:null};
  // Avion : créé en vol, en attente autour de son point de création, sans aéroport attitré
  // (un avion produit par un aéroport est ensuite posé sur sa place par stationnerAvion).
  if(D.avion) Object.assign(u, {alt:ALT_CROISIERE, vit:D.vitesse*0.7, auSol:false, phase:'vol', base:null, place:-1,
    munitions:D.munitions, attente:{x, y}, rearmeT:0, pretT:temps, passe:null, passeT:0, degage:0, poursuiteT:0,
    sensPiste:1, coteApproche:1, sensOrbite:prochainId % 2 ? 1 : -1, remises:0, rechercheT:0});
  // Hélicoptère : en vol bas dès sa sortie (aucune phase au sol) ; heliport : aéroport d'origine (limite).
  if(D.forme === 'helico') Object.assign(u, {alt:D.alt || ALT_HELICO, heliport:null});
  // Réparateur : instant du dernier soin (horloge temps) et entité soignée, lus par le rendu.
  if(D.repare) Object.assign(u, {repareT:-99, cibleSoin:null});
  ents.push(u);
  if(CAMPS_JOUEURS.includes(camp)) statsDe(camp).produites++;
  return u;
}
function positionSortie(b){
  const p = plusProcheLibre(Math.floor(b.x/TUILE), Math.floor((b.y+b.rayon+20)/TUILE));
  return p ? {x:(p[0]+.5)*TUILE + (Math.random()-.5)*10, y:(p[1]+.5)*TUILE + (Math.random()-.5)*10} : {x:b.x, y:b.y+b.rayon+20};
}
function emplacementValide(type, c, r, marge){
  const t = BATIMENTS[type].taille, m = marge ? 1 : 0;
  for(let rr=r-m; rr<r+t+m; rr++) for(let cc=c-m; cc<c+t+m; cc++){
    if(cc<0 || rr<0 || cc>=COLS || rr>=LIGNES) return false;
    if(grille[rr*COLS+cc] !== 0) return false;
  }
  const cx = (c+t/2)*TUILE, cy = (r+t/2)*TUILE, demi = t*TUILE/2 + 28;
  if(noeuds.some(n => Math.abs(n.x-cx) < demi && Math.abs(n.y-cy) < demi)) return false;
  return true;
}
function construireBatiment(camp, type, c, r, ouvriers){
  const D = BATIMENTS[type], C = camps[camp];
  if(C.reserves < D.cout) return null;
  C.reserves -= D.cout;
  const b = creerBatiment(type, camp, c, r, false);
  for(const o of ouvriers){ o.ordre = {type:'construire', bat:b}; o.chemin = null; o.cible = null; }
  return b;
}
function commander(b, typeU){
  const C = camps[b.camp], D = UNITES[typeU];
  if(b.enCours) return false;
  const motif = empechementProduction(b, typeU);
  if(motif){ notifier(b.camp, motif, motif === MOTIF_RESERVES ? 'alerte' : undefined); return false; }
  C.reserves -= D.cout; b.file.push(typeU);
  return true;
}
// Raison pour laquelle ce bâtiment (fini) ne peut pas mettre ce type en file maintenant, ou null
// (fonction pure ; mêmes contrôles et même ordre que commander depuis toujours).
const MOTIF_RESERVES = 'Réserves insuffisantes.';
function empechementProduction(b, typeU){
  const C = camps[b.camp], D = UNITES[typeU];
  if(b.file.length >= 5) return 'La file de production est pleine.';
  // Un aéroport n'a que trois places : avions présents + avions commandés.
  if(D.avion && aeroportPlein(b)) return 'Les trois places de cet aéroport sont prises.';
  // Hélicoptères : quatre au plus par aéroport (présents + commandés), hors des places d'avions.
  if(D.forme === 'helico' && helicosPlein(b)) return 'Cet aéroport a déjà ' + HELICOS_PAR_AEROPORT + ' hélicoptères (présents et commandés).';
  if(!C || C.reserves < D.cout) return MOTIF_RESERVES;
  return null;
}
// Le camp a attaque-t-il le camp b ? Par défaut, personne n'attaque le camp neutre N
// et N n'attaque personne ; une mission peut l'autoriser (relations.I_attaque_N...).
// Les envahisseurs (X) sont hostiles à tous les camps de joueurs, pas au camp neutre. Entre camps de
// joueurs : hostiles quand leurs équipes diffèrent (equipeDe : en mission, J et I s'opposent toujours).
// La trêve du mode Surprises (alliance) met fin à toutes les hostilités entre camps de joueurs.
function hostile(a, b){
  if(a === b) return false;
  if(a === 'N' || b === 'N') return !!RELATIONS[a + '_attaque_' + b];
  if(a === 'X' || b === 'X') return true;
  if(alliance) return false;
  return equipeDe(a) !== equipeDe(b);
}
// Deux camps de joueurs distincts du même côté (même équipe, ou trêve contre les envahisseurs).
function allies(a, b){
  if(a === b || a === 'N' || b === 'N' || a === 'X' || b === 'X') return false;
  return alliance || equipeDe(a) === equipeDe(b);
}
// Les bâtiments et unités du joueur et ce qu'il peut voir d'autre sont-ils autorisés en mission ?
// L'aviation est réservée à l'escarmouche : en mission, l'aéroport et les avions sont interdits par
// défaut, même quand la mission ne définit pas « autorises ». Seule une mission qui les nomme
// (dans « autorises » ou par une action « deverrouiller ») les ouvre, pour le joueur comme pour l'IA.
// Même règle pour l'infanterie spécialisée (bazooka, sniper) ajoutée en novembre 2026 : les huit missions
// gardent leur équilibre. Le collecteur, lui, est toujours autorisé (c'est la seule source de revenu).
// Novembre 2026 (second lot) : DCA Rempart, hélicoptères, réparateurs et batterie mixte, de même.
// Galeries de tir (novembre 2026) : réservées elles aussi, et de plus soumises à l'option (galeriesActives).
// De même la défense antimissile (Batterie Parasol, Radar de veille, 19 novembre 2026 ; Batterie Zénith, 21 novembre 2026).
const RESERVES_ESCARMOUCHE = {batiments:new Set(['aeroport', 'batterie', 'aiguille', 'terrier', 'parasol', 'radar', 'zenith']),
  unites:new Set(['f15', 'f35', 'rafale', 'javelot', 'traqueur', 'grenadier', 'guetteur',
    'rempart', 'frelon', 'busard', 'taon', 'vautour', 'mecano', 'atelier', 'infirmier', 'depanneuse'])};
function autorise(genre, type){
  if(!MISSION) return true;
  if(genre === 'unites' && type === 'collecteur') return true;
  const liste = MS.autorises && MS.autorises[genre];
  if(liste) return liste.has(type);
  return !(RESERVES_ESCARMOUCHE[genre] && RESERVES_ESCARMOUCHE[genre].has(type)) || MS.debloques.has(genre + ':' + type);
}

// =====================================================================
//  5 bis. BROUILLARD DE GUERRE (décembre 2026, demande du propriétaire du 28 novembre 2026)
// =====================================================================
// « Instaurer une option pour un brouillard de guerre. Soit on l'active avant la partie ou non. Si on l'active, on
// voit sa base et l'endroit où nous avons des unités. » Escarmouche seulement (hors ligne et en ligne), option
// décochée par défaut : décochée, RIEN de ce qui suit ne s'exécute (brouillardActif() est la seule porte).
//
// Principe : le brouillard est un MASQUE. Le moteur continue de tout simuler ; ce qui change, c'est ce que chaque
// équipe a le droit de voir et de désigner. Une équipe voit : un disque autour de chacune de ses unités
// (BROUILLARD.vueUnite), de chacun de ses bâtiments (vueBatiment) et de ses quartiers généraux (vueQG), plus les
// zones de ses satellites (zonesSatellites). La vue est partagée entre coéquipiers (décision du propriétaire).
// Les bâtiments déjà vus restent en mémoire (décision du propriétaire) : memoireVue garde, par équipe, une copie
// figée de chaque bâtiment adverse à l'instant où il a été vu pour la dernière fois ; elle est montrée à la place du
// vrai bâtiment tant qu'on ne le revoit pas, et retirée quand on revoit son emplacement vide.
// En ligne (décision du propriétaire) : simple masque à l'écran de chacun. L'hôte envoie toujours tout l'état aux
// invités ; rien n'est filtré sur le réseau. Un invité qui modifierait son jeu verrait donc toute la carte.
// Le moteur n'applique qu'une règle : un ordre d'attaque ne peut pas désigner un ennemi que l'équipe ne voit pas et
// ne connaît pas (cibleConnue) ; l'ordre devient un déplacement vers le point.
// Aucun tirage au hasard ici, et rien de ce que lit empreinteEtat n'est écrit : brouillard coché et ordinateurs
// voyants, une partie d'ordinateurs se joue exactement comme sans brouillard.
const BROUILLARD = {
  vueUnite:400,      // px autour de chaque unité (décision du propriétaire, 28 novembre 2026)
  vueBatiment:400,   // px autour de chaque bâtiment autre que le QG (choix de l'auteur du lot, à valider)
  vueQG:650,         // px autour du quartier général (valeur de la maquette, à valider)
  memoireT:0.25,     // s de jeu entre deux mises à jour de la mémoire des équipes (moteur)
  // Ordinateur dans le brouillard : interrupteur d'essai. false : tous les ordinateurs voient toute la carte (dit à
  // l'écran) ; true : tous jouent dans le brouillard ; {I:true, …} : seulement ces camps (mesures en miroir).
  iaAveugle:false,
};
// Option « Brouillard de guerre » de l'écran d'escarmouche, décochée par défaut (ou ?brouillard=1) ; en ligne, la
// case de l'hôte dans le salon, transmise aux invités dans les données de lancement (debut.brouillard). À lire par
// brouillardActif(), jamais directement.
let optionBrouillard = false, brouillardEnLigne = false;
// --- Bâtiments d'IA, lot 1 (9 décembre 2026) : option, électricité, données ---
// Option « Bâtiments d'IA » de l'écran d'escarmouche, décochée par défaut (ou ?calcul=1). HORS LIGNE SEULEMENT : jamais
// en ligne (ni case dans le salon, ni codec), jamais en mission ni dans la vitrine. À lire par calculActif().
// Option décochée, rien de ce lot ne s'exécute ni n'écrit dans l'état : le moteur rejoue la version 60.
let optionCalcul = false;
function calculActif(){ return !MISSION && !window.MODE_DEMO && modeReseau === null && optionCalcul === true; }
// Une centrale est-elle près de l'eau ? (fonction pure de la grille : l'eau ne change jamais en cours de partie) Vrai si
// une case d'eau (1) est à CALCUL.eauCases cases au plus de l'emprise (c, r, taille), diagonales comprises.
function presEau(c, r, taille){
  const m = CALCUL.eauCases;
  for(let rr = Math.max(0, r - m); rr < Math.min(LIGNES, r + taille + m); rr++)
    for(let cc = Math.max(0, c - m); cc < Math.min(COLS, c + taille + m); cc++) if(grille[rr*COLS + cc] === 1) return true;
  return false;
}
// Électricité fournie par une centrale finie (fonction pure).
function productionCentrale(b){ const X = b.def.calcul; return X.production + (presEau(b.c, b.r, b.def.taille) ? X.bonusEau : 0); }
// Répartition du courant (fonction pure) : produit = électricité disponible ; consommateurs = [{id, genre, besoin}].
// Rend l'ensemble des id servis. Priorité : le laboratoire d'abord, puis les centres de données du plus ancien (plus
// petit numéro) au plus récent ; un consommateur que le reste ne couvre pas est à l'arrêt. Ainsi, quand le courant
// manque, les centres s'arrêtent d'abord (le plus récent en premier), puis le laboratoire.
// Règle du laboratoire (9 décembre 2026, demande du propriétaire : « sans laboratoire, les centres de données
// s'arrêtent ») : un centre n'est servi que si un laboratoire l'est (fini, vivant et alimenté) ; sinon il est à l'arrêt et
// ne prend pas de courant. Le laboratoire passant en premier, un laboratoire présent mais sans courant laisse aussi les
// centres à l'arrêt (ils demandent plus que lui).
// Modèle (lot IA 2) : acquise = génération acquise par le camp (0 à 3, absente : 0). Le modèle tourne dans le
// laboratoire : juste après lui, il prend le courant de la plus haute génération acquise que le reste couvre
// (generationServie) ; les centres n'ont que ce qui reste ensuite. Ainsi, quand le courant manque : les centres
// s'arrêtent d'abord, puis le modèle redescend d'une génération à la fois, puis le laboratoire. Sans laboratoire
// servi : aucun modèle en service (génération 0). La génération en service est rendue dans servis.generation.
function repartirCourant(produit, consommateurs, acquise){
  const rang = k => k.genre === 'laboratoire' ? 0 : 1;
  const tries = consommateurs.slice().sort((a, b) => rang(a) - rang(b) || a.id - b.id);
  const servis = new Set();
  let reste = produit, labo = false, generation = 0;
  for(const k of tries){
    if(k.genre === 'centre' && !labo) continue;
    if(k.besoin <= reste){ reste -= k.besoin; servis.add(k.id); if(k.genre === 'laboratoire' && !labo){ labo = true; generation = generationServie(reste, acquise); reste -= MODELES[generation].elec; } }
  }
  servis.generation = generation;
  return servis;
}
// Plus haute génération acquise que ce courant couvre (fonction pure) : 0 si aucune.
function generationServie(courant, acquise){
  let g = generationValide(acquise) ? acquise : 0;
  while(g > 0 && MODELES[g].elec > courant) g--;
  return g;
}
function generationValide(g){ return Number.isInteger(g) && g >= 0 && g < MODELES.length; }
// Génération acquise par un camp (lecture seule) : 0 sans le réglage ou si la valeur est illisible.
function generationAcquise(camp){ const C = camps[camp]; return C && generationValide(C.generation) ? C.generation : 0; }
// Bilan électrique d'un camp (lecture seule) : produit (centrales finies), demande (laboratoire et centres finis), servis
// (id en service), debit (données par seconde), arrets (consommateurs finis à l'arrêt), labo (le camp a un laboratoire
// fini, alimenté ou non), sansLabo (centres finis à l'arrêt parce que le camp n'a aucun laboratoire fini : ils ne
// demandent pas de courant et ne comptent pas dans demande ; un laboratoire présent mais sans courant arrête aussi les
// centres, la cause dite est alors l'électricité). Un bâtiment en chantier ne produit ni ne consomme.
function bilanElectricite(camp){
  let produit = 0, demande = 0;
  const conso = [];
  for(let i = 0; i < ents.length; i++){
    const b = ents[i];
    if(b.est !== 'batiment' || b.mort || b.enCours || b.camp !== camp || !b.def.calcul) continue;
    const X = b.def.calcul;
    if(X.genre === 'centrale') produit += productionCentrale(b);
    else { demande += X.besoin; conso.push({id:b.id, genre:X.genre, besoin:X.besoin, donnees:X.donnees}); }
  }
  const acquise = generationAcquise(camp);
  const servis = repartirCourant(produit, conso, acquise);
  const labo = conso.some(k => k.genre === 'laboratoire');
  let debit = 0, arrets = 0, sansLabo = 0;
  for(const k of conso){
    if(servis.has(k.id)){ debit += k.donnees; continue; }
    arrets++;
    if(k.genre === 'centre' && !labo){ sansLabo++; demande -= k.besoin; }
  }
  // Lot IA 2 : le modèle demande le courant de la génération acquise tant que le camp a un laboratoire fini (sans
  // laboratoire, aucun modèle ne tourne : rien de demandé). generation = génération en service ; acquise = acquise.
  if(labo) demande += MODELES[acquise].elec;
  return {produit, demande, servis, debit, arrets, labo, sansLabo, generation:servis.generation, acquise};
}
// Autres sources de données d'un camp (lecture seule, lot IA 2) : pompes à pétrole tenues, satellites en orbite (ceux
// des lanceurs finis et debout), et le débit qu'ils donnent par seconde. Sans condition de laboratoire.
function sourcesDonnees(camp){
  let pompes = 0, satellites = 0;
  for(let i = 0; i < ents.length; i++){
    const b = ents[i];
    if(b.est !== 'batiment' || b.mort || b.camp !== camp) continue;
    if(b.def.extracteur) pompes++;
    else if(b.sat && !b.enCours) satellites += b.sat.stock;
  }
  return {pompes, satellites, debit:pompes*SOURCES_DONNEES.pompe + satellites*SOURCES_DONNEES.satellite};
}
// Laboratoire fini et debout d'un camp, ou null (lecture seule ; un seul par camp).
function laboratoireDe(camp){
  for(let i = 0; i < ents.length; i++){ const b = ents[i]; if(b.est === 'batiment' && !b.mort && !b.enCours && b.camp === camp && b.def.calcul && b.def.calcul.genre === 'laboratoire') return b; }
  return null;
}
// Raison pour laquelle ce laboratoire ne peut pas commander la génération suivante maintenant, ou null (fonction pure).
const MOTIF_SANS_CALCUL = 'Les modèles ne se recherchent qu’avec le réglage « Bâtiments d’IA ».';
const MOTIF_DONNEES = 'Données insuffisantes.';
const MOTIF_RECHERCHE_EN_COURS = 'Une recherche est déjà en cours.';
const MOTIF_MODELES_ACQUIS = 'Toutes les générations sont acquises.';
function empechementRecherche(b){
  if(!b || b.mort || !b.def || !b.def.calcul || b.def.calcul.genre !== 'laboratoire') return 'Ce bâtiment n’est pas un laboratoire d’IA.';
  if(!calculActif()) return MOTIF_SANS_CALCUL;
  if(b.enCours) return 'Le laboratoire est encore en construction.';
  if(b.recherche) return MOTIF_RECHERCHE_EN_COURS;
  const C = camps[b.camp], g = generationAcquise(b.camp) + 1;
  if(g >= MODELES.length) return MOTIF_MODELES_ACQUIS;
  if(!C || C.reserves < MODELES[g].cout) return MOTIF_RESERVES;
  if(!(C.donnees >= MODELES[g].donnees)) return MOTIF_DONNEES;
  return null;
}
// Commande de la génération suivante : réserves et données payées tout de suite, sans annulation ni remboursement
// (comme commanderSatellite). Faux, rien de prélevé, si empechementRecherche refuse ; le motif est alors dit au camp.
function commanderRecherche(b){
  const motif = empechementRecherche(b);
  if(motif){ if(b && b.camp) notifier(b.camp, motif, motif === MOTIF_RESERVES || motif === MOTIF_DONNEES ? 'alerte' : undefined); return false; }
  const C = camps[b.camp], g = generationAcquise(b.camp) + 1, M = MODELES[g];
  C.reserves -= M.cout; C.donnees -= M.donnees;
  b.recherche = {gen:g, reste:M.temps};
  return true;
}
// Avancement de la recherche d'un camp (appelé par majCalcul) : seulement laboratoire en service (servi en courant).
// À la fin, la génération est acquise au camp pour toute la partie (elle survit au laboratoire).
function avancerRecherche(camp, B, dt){
  const b = laboratoireDe(camp);
  if(!b || !b.recherche || !B.servis.has(b.id)) return;
  b.recherche.reste -= dt;
  if(b.recherche.reste > 1e-9) return;
  const g = b.recherche.gen;
  b.recherche = null;
  if(g > generationAcquise(camp)) camps[camp].generation = g;
  notifier(camp, 'Modèle de génération ' + g + ' acquis.', 'succes');
}
// Données gagnées pour une unité ennemie détruite (appelé par tuer, lot IA 2). Rien sans le réglage, rien pour un camp
// sans stock de données (camp neutre, envahisseurs), rien pour un coéquipier ou soi-même.
function crediterDestruction(c, auteur){
  if(!calculActif() || !c || c.est !== 'unite' || !auteur || !auteur.camp || !CAMPS_JOUEURS.includes(auteur.camp)) return;
  const C = camps[auteur.camp];
  if(!C || typeof C.donnees !== 'number' || !hostile(auteur.camp, c.camp)) return;
  C.donnees += SOURCES_DONNEES.parUnite;
}
// Un bâtiment d'IA consommateur est-il en service en ce moment ? (lecture seule)
function enServiceCalcul(b){ return !!(b && b.def.calcul && b.def.calcul.genre !== 'centrale' && !b.enCours && !b.mort && bilanElectricite(b.camp).servis.has(b.id)); }
// Refus d'une reprise en ligne (sauvegarde.js) : le jeu en ligne ne connaît pas ces bâtiments.
const MOTIF_CALCUL_EN_LIGNE = 'Cette partie utilise les bâtiments d’IA, qui ne se jouent pas en ligne : reprenez-la hors ligne.';
// Nombre de consommateurs à l'arrêt par camp au pas précédent (pour ne prévenir le camp qu'au changement). Hors de
// l'état de la partie (pas sauvegardé) : après une reprise, l'avis peut revenir une fois.
let arretsCalculVus = {};
// De même pour la génération en service au pas précédent (lot IA 2) : le camp est prévenu quand son modèle redescend.
let generationsVues = {};
// Pas de jeu : les consommateurs en service produisent leurs données (stock du camp, camps[id].donnees). Option
// décochée : ne fait rien. Aucun tirage au hasard.
function majCalcul(dt){
  if(!calculActif()) return;
  for(const id of campsEnJeu()){
    const C = camps[id];
    if(typeof C.donnees !== 'number' || !isFinite(C.donnees) || C.donnees < 0) C.donnees = 0;
    if(!generationValide(C.generation)) C.generation = 0;
    const B = bilanElectricite(id);
    C.donnees += (B.debit + sourcesDonnees(id).debit)*dt;
    avancerRecherche(id, B, dt);
    const avant = arretsCalculVus[id] || 0;
    if(B.arrets > avant) notifier(id, texteArretCalcul(B), 'alerte');
    arretsCalculVus[id] = B.arrets;
    // Modèle redescendu faute de courant (laboratoire fini, génération en service plus basse qu'au pas précédent).
    const gv = generationsVues[id];
    if(B.labo && gv !== undefined && B.generation < gv && B.generation < B.acquise) notifier(id, texteModeleReduit(B), 'alerte');
    generationsVues[id] = B.labo ? B.generation : undefined;
  }
}
// Texte de l'alerte « modèle redescendu » (fonction pure du bilan).
function texteModeleReduit(B){
  return (B.generation > 0 ? 'Modèle redescendu en génération ' + B.generation : 'Modèle à l’arrêt') + ' : électricité insuffisante (génération ' + B.acquise + ' acquise). Construisez une centrale.';
}
// Nom court d'une génération (fonction pure) : « G2 », ou « aucun » pour 0.
function nomGeneration(g){ return g > 0 ? 'G' + g : 'aucun'; }
// Texte de l'alerte d'arrêt (fonction pure du bilan) : la cause dite en clair, faute de courant ou faute de laboratoire.
function texteArretCalcul(B){
  const n = B.arrets, elec = n - B.sansLabo;
  const debut = n > 1 ? n + ' bâtiments d’IA à l’arrêt : ' : 'Un bâtiment d’IA est à l’arrêt : ';
  if(!B.sansLabo) return debut + 'électricité insuffisante. Construisez une centrale.';
  if(!elec) return debut + 'plus de laboratoire d’IA en service. Reconstruisez-le.';
  return debut + 'électricité insuffisante et plus de laboratoire d’IA en service.';
}
// Règle « un laboratoire, deux centres de données par camp, chantiers compris » (lecture seule) : raison, ou null.
const MOTIFS_LIMITE_CALCUL = {laboratoire:'Un seul laboratoire d’IA par camp.', centre:'Deux centres de données au plus par camp.'};
function empechementCalcul(camp, type){
  const D = BATIMENTS[type];
  if(!D || !D.calcul || !D.calcul.limite) return null;
  let n = 0;
  for(const b of ents) if(b.est === 'batiment' && b.camp === camp && !b.mort && b.type === type) n++;
  return n >= D.calcul.limite ? MOTIFS_LIMITE_CALCUL[D.calcul.genre] || 'Limite atteinte pour ce bâtiment.' : null;
}
// Ligne d'état de la fiche (fonction pure). Pour un autre camp : le nom seulement. Courte : la fiche a une
// hauteur fixe (à 1280 × 800, une ligne de plus est coupée) ; le bilan du camp est dans la barre du haut.
function ligneEtatCalcul(b, proprietaire){
  const X = b.def.calcul;
  if(!proprietaire) return b.def.nom;
  const B = bilanElectricite(b.camp);
  if(X.genre === 'centrale'){ const p = productionCentrale(b); return 'Produit ' + p + (p > X.production ? ' (+' + X.bonusEau + ' grâce à l’eau)' : '') + ' · utilisés : ' + B.demande; }
  if(X.genre === 'laboratoire') return ligneEtatLaboratoire(b, B);
  return B.servis.has(b.id) ? 'En service · ' + String(X.donnees).replace('.', ',') + ' donnée' + (X.donnees > 1 ? 's' : '') + ' par seconde'
    : X.genre === 'centre' && !B.labo ? 'À l’arrêt : pas de laboratoire' : 'À l’arrêt : électricité insuffisante';
}
// Ligne d'état du laboratoire (fonction pure du bâtiment et du bilan, lot IA 2), en une ligne : modèle en service
// (« sur G3 » quand il est redescendu faute de courant), puis la recherche en cours. Le débit de données est dans
// l'infobulle de la barre du haut.
function ligneEtatLaboratoire(b, B){
  const q = b.recherche, service = B.servis.has(b.id);
  const rech = q ? ' · recherche G' + q.gen + ' : ' + Math.max(1, Math.ceil(q.reste - 1e-6)) + ' s' + (service ? '' : ' (en pause)') : '';
  if(!service) return 'À l’arrêt : électricité insuffisante' + rech;
  return 'En service · modèle : ' + (B.generation < B.acquise ? 'G' + B.generation + ' sur G' + B.acquise + ' (courant)' : nomGeneration(B.generation)) + rech;
}
function brouillardActif(){
  return !MISSION && !window.MODE_DEMO && (modeReseau === null ? optionBrouillard === true : brouillardEnLigne === true);
}
// Mémoire des bâtiments vus : {équipe: {id du bâtiment: copie figée}}. État de la partie (sauvegardé, propre à
// chaque monde du mode ?echo) ; vide tant que le brouillard est décoché.
let memoireVue = {};
let brouillardT = 0;   // s de jeu avant la prochaine mise à jour de la mémoire (moteur)
function reinitialiserBrouillard(){ memoireVue = {}; brouillardT = 0; vueLocaleCourante = null; }
// Sources de vue d'une équipe (lecture seule) : un disque {x, y, r} par unité et par bâtiment de l'équipe.
// Un bâtiment en chantier éclaire comme un bâtiment fini. Les occupants d'un immeuble ne sont pas dans ents : c'est
// l'immeuble, passé à leur camp, qui éclaire.
function sourcesVue(equipe){
  const S = [];
  for(let i = 0; i < ents.length; i++){
    const e = ents[i];
    if(e.mort || e.camp === 'N' || e.camp === 'X' || equipeDe(e.camp) !== equipe) continue;
    S.push({x:e.x, y:e.y, r:e.est === 'unite' ? BROUILLARD.vueUnite : e.type === 'qg' ? BROUILLARD.vueQG : BROUILLARD.vueBatiment});
  }
  return S;
}
// --- Satellites (décembre 2026) ---
// Parcours d'un satellite sur la carte du moment (fonction pure) : pas = décalage d'un passage au suivant (px),
// cols = nombre de passages pour couvrir la largeur, duree = s d'un passage (le carré entre par le haut, hors de la
// carte, et sort par le bas), tour = s d'un parcours complet de la carte.
function parcoursSatellite(){
  const D = BATIMENTS.lanceur.satellite, pas = D.zone*D.pas, cols = Math.max(1, Math.ceil(LARG/pas)), duree = (HAUT + D.zone)/D.vitesse;
  return {pas, cols, duree, tour:cols*duree};
}
// Carré vu par un satellite à l'heure t (fonction pure du temps de jeu : rien n'est gardé en mémoire, l'hôte et
// l'invité, la partie reprise et la partie d'origine le calculent pareil). decalage : part de tour d'avance (0 à 1).
function zoneSatellite(t, decalage){
  const D = BATIMENTS.lanceur.satellite, P = parcoursSatellite();
  let u = ((+t || 0) + (decalage || 0)*P.tour) % P.tour; if(u < 0) u += P.tour;
  const col = Math.min(P.cols - 1, Math.floor(u/P.duree));
  return {x:col*P.pas, y:-D.zone + (u - col*P.duree)*D.vitesse, l:D.zone, h:D.zone};
}
// Zones vues par les satellites d'une équipe : rectangles {x, y, l, h}. Un carré par satellite en orbite de chaque
// lanceur fini et debout de l'équipe (vue partagée). Le second satellite d'un lanceur a un demi-tour d'avance sur le
// premier ; les satellites des coéquipiers sont décalés d'un huitième de tour par camp, pour ne pas se superposer.
function zonesSatellites(equipe){
  const Z = [];
  if(!brouillardActif()) return Z;
  const rangs = {}; let j = 0;
  for(const id of campsEnJeu()) if(equipeDe(id) === equipe) rangs[id] = j++;
  // Un huitième de tour par camp jusqu'à quatre camps dans l'équipe ; au-delà (jusqu'à sept en solo), la part est
  // réduite pour qu'aucun satellite ne retombe sur celui d'un coéquipier (relecture du 2 décembre 2026).
  const part = 1/(2*Math.max(4, j));
  for(let k = 0; k < ents.length; k++){
    const b = ents[k];
    if(!b.sat || b.mort || b.enCours || !(b.sat.stock > 0) || rangs[b.camp] === undefined) continue;
    for(let i = 0; i < b.sat.stock; i++) Z.push(zoneSatellite(temps, i/2 + rangs[b.camp]*part));
  }
  return Z;
}
// Règle « un seul lanceur par camp, chantier compris » (lecture seule) : raison du refus, ou null.
const MOTIF_SANS_BROUILLARD = 'Le lanceur de satellites ne sert qu’avec le brouillard de guerre.';
const MOTIF_UN_LANCEUR = 'Un seul lanceur de satellites par camp.';
const MOTIF_SATELLITES_PLEINS = 'Deux satellites au plus, en orbite ou en préparation.';
function empechementLanceur(camp, type){
  const D = BATIMENTS[type];
  if(!D || !D.satellite) return null;
  let n = 0;
  for(const b of ents) if(b.est === 'batiment' && b.camp === camp && !b.mort && b.type === type) n++;
  return n >= D.satellite.limite ? MOTIF_UN_LANCEUR : null;
}
// Raison pour laquelle ce lanceur ne peut pas commander un satellite maintenant, ou null (fonction pure).
function empechementSatellite(b){
  if(!estLanceur(b) || b.mort || !b.sat) return 'Ce bâtiment ne lance pas de satellite.';
  if(!brouillardActif()) return MOTIF_SANS_BROUILLARD;
  if(b.enCours) return 'Le lanceur est encore en construction.';
  const q = b.sat, D = b.def.satellite;
  if(q.stock + q.fab >= D.max) return D.max === 2 ? MOTIF_SATELLITES_PLEINS : D.max + ' satellites au plus, en orbite ou en préparation.';
  const C = camps[b.camp];
  if(!C || C.reserves < D.cout) return MOTIF_RESERVES;
  return null;
}
// Commande d'un satellite : payée tout de suite, sans annulation ni remboursement (comme commanderMunition). Faux
// (rien de prélevé) si empechementSatellite refuse ; le motif est alors dit au camp.
function commanderSatellite(b){
  const motif = empechementSatellite(b);
  if(motif){ if(b && b.camp) notifier(b.camp, motif, motif === MOTIF_RESERVES ? 'alerte' : undefined); return false; }
  const q = b.sat, D = b.def.satellite;
  camps[b.camp].reserves -= D.cout;
  if(q.fab === 0) q.fabT = D.temps;
  q.fab++;
  return true;
}
// Mise à jour d'un lanceur terminé et vivant (appelée par majBatiment) : la préparation avance, puis le satellite part.
function majLanceur(b, dt){
  const q = b.sat, D = b.def.satellite;
  if(q.fab <= 0) return;
  q.fabT -= dt;
  if(q.fabT > 0) return;
  q.fab--; q.stock++;
  q.fabT = q.fab > 0 ? q.fabT + D.temps : 0;
  notifier(b.camp, 'Satellite en orbite (' + q.stock + ' sur ' + D.max + ').', 'succes');
}
// Ligne d'état de la fiche du lanceur (fonction pure). Pour un autre camp : rien de ses satellites.
function ligneEtatLanceur(b, proprietaire){
  const D = b.def.satellite;
  if(!proprietaire || !b.sat) return 'Lanceur de satellites';
  const q = b.sat;
  return 'Satellites en orbite : ' + q.stock + ' / ' + D.max + (q.fab > 0 ? ' · lancement dans ' + Math.max(1, Math.ceil(q.fabT - 1e-6)) + ' s' + (q.fab > 1 ? ' (+' + (q.fab - 1) + ' en attente)' : '') : '');
}
// Vue d'une équipe à cet instant : {equipe, sources, zones}. À recalculer quand les entités ont bougé.
function vueEquipe(equipe){ return {equipe, sources:sourcesVue(equipe), zones:zonesSatellites(equipe)}; }
// Un point est-il vu ? marge (px) : élargit chaque source et chaque zone (rayon de l'entité regardée). Fonction pure.
function pointVu(V, x, y, marge){
  const m = marge || 0, S = V.sources, Z = V.zones;
  for(let i = 0; i < S.length; i++){ const s = S[i], dx = x - s.x, dy = y - s.y, r = s.r + m; if(dx*dx + dy*dy < r*r) return true; }
  for(let i = 0; i < Z.length; i++){ const z = Z[i]; if(x >= z.x - m && x <= z.x + z.l + m && y >= z.y - m && y <= z.y + z.h + m) return true; }
  return false;
}
// Une entité est-elle vue par l'équipe ? Les siennes toujours ; le camp neutre (bâtiments de la Régie, extracteurs et
// immeubles libres : ils font partie de la carte) et les envahisseurs du mode Surprises aussi ; sinon, si son bord
// touche une source ou une zone. Fonction pure.
function entiteVue(V, e){
  if(e.camp === 'N' || e.camp === 'X' || equipeDe(e.camp) === V.equipe) return true;
  return pointVu(V, e.x, e.y, e.rayon || 0);
}
// Copie figée d'un bâtiment pour la mémoire : ses champs du moment, sans ce qui désigne d'autres entités ni ce qui
// continuerait de renseigner (file de production, cible, point de ralliement, occupants).
function souvenirDe(b){
  const s = Object.assign({}, b);
  s.souvenir = true; s.selectionne = false; s.cible = null; s.file = []; s.rally = null; s.prodT = 0;
  if(b.gal) s.gal = Object.assign({}, b.gal, {cx:0, cy:0});
  if(b.para) s.para = {stock:0, fab:0, fabT:0, autorise:{}};
  if(b.capture) s.capture = null;
  if(b.occupants) s.occupants = [];
  if(b.sat) s.sat = {stock:0, fab:0, fabT:0};   // un souvenir ne dit rien des satellites de l'adversaire
  if(b.recherche) s.recherche = null;           // ni de sa recherche (lot IA 2)
  return s;
}
// Met à jour la mémoire de l'équipe de V : copie rafraîchie de chaque bâtiment adverse vu ; souvenir retiré quand le
// bâtiment est devenu nôtre, ou quand on revoit son emplacement alors qu'il n'existe plus.
// Bâtiment qui peut changer de main (extracteur, immeuble) et qui est à nous : une marque « à nous » est gardée
// (relecture du 2 décembre 2026). S'il nous est pris alors que plus rien de nous ne l'éclaire, il reste à l'écran,
// au camp qui l'a pris (le message « Un extracteur nous a été pris » nomme déjà ce camp), au lieu de disparaître.
function majMemoire(V){
  const M = memoireVue[V.equipe] || (memoireVue[V.equipe] = {}), vivants = new Set();
  for(let i = 0; i < ents.length; i++){
    const e = ents[i];
    if(e.est !== 'batiment' || e.mort) continue;
    vivants.add(e.id);
    if(e.camp !== 'N' && e.camp !== 'X' && equipeDe(e.camp) === V.equipe){
      if(e.def.extracteur || e.def.immeuble){ if(!M[e.id] || !M[e.id].aNous) M[e.id] = {id:e.id, aNous:true}; }
      else if(M[e.id]) delete M[e.id];
    }
    else if(entiteVue(V, e) || (M[e.id] && M[e.id].aNous)) M[e.id] = souvenirDe(e);
  }
  for(const id in M){ const s = M[id]; if(!vivants.has(s.id) && (s.aNous || pointVu(V, s.x, s.y, s.rayon || 0))) delete M[id]; }
  return M;
}
// Souvenir d'un bâtiment dans la mémoire M (les marques « à nous » ne sont pas des souvenirs), ou null.
function souvenirDans(M, id){ const s = M && M[id]; return s && !s.aNous ? s : null; }
// Équipes dont le moteur tient la mémoire : celles qui comptent un joueur humain (règle des ordres d'attaque) ou un
// ordinateur qui joue dans le brouillard.
function equipesSuivies(){
  const L = [];
  for(const id of campsEnJeu()){
    const C = camps[id]; if(C.elimine) continue;
    if(C.ia && !ordinateurAveugle(id)) continue;
    const q = equipeDe(id); if(!L.includes(q)) L.push(q);
  }
  return L;
}
// Pas du moteur (miseAJour) : rien si le brouillard est décoché.
function majBrouillard(dt){
  if(!brouillardActif()) return;
  brouillardT -= dt;
  if(brouillardT > 0) return;
  brouillardT = BROUILLARD.memoireT;
  for(const q of equipesSuivies()) majMemoire(vueEquipe(q));
}
// L'équipe connaît-elle cette entité, au point de pouvoir la désigner ? Vue à l'instant, ou bâtiment en mémoire.
// Lecture seule (la vue est recalculée : les ordres sont rares).
function cibleConnue(camp, e){
  const q = equipeDe(camp);
  if(entiteVue(vueEquipe(q), e)) return true;
  return e.est === 'batiment' && !!souvenirDans(memoireVue[q], e.id);
}
// Cet ordinateur joue-t-il dans le brouillard ? (interrupteur BROUILLARD.iaAveugle ; faux brouillard décoché)
function ordinateurAveugle(id){
  const a = BROUILLARD.iaAveugle;
  return (a === true || (!!a && a[id] === true)) && brouillardActif();
}
// Au moins un ordinateur de la partie voit-il toute la carte ? (pour le dire à l'écran)
function ordinateursVoientTout(){ return campsIA().some(id => !ordinateurAveugle(id)); }
// --- Affichage : la vue du joueur local ---
// vueLocaleCourante : vue de l'équipe du joueur de ce poste, recalculée à chaque image par dessiner() ; null quand
// rien n'est masqué (brouillard décoché, partie finie, joueur local éliminé : le brouillard se lève alors).
let vueLocaleCourante = null;
function calculerVueLocale(){
  const C = camps[campLocal()];
  if(!brouillardActif() || partieFinie || !C || C.elimine) return (vueLocaleCourante = null);
  const V = vueEquipe(equipeDe(campLocal()));
  V.memoire = majMemoire(V);
  return (vueLocaleCourante = V);
}
// Le joueur local voit-il cette entité à l'écran ? (toujours vrai sans brouillard)
function vueLocale(e){ const V = vueLocaleCourante; return !V || entiteVue(V, e); }
// La connaît-il (vue, ou bâtiment gardé en mémoire) ? Sert au clic droit et au curseur.
function connueLocale(e){ const V = vueLocaleCourante; return !V || entiteVue(V, e) || (e.est === 'batiment' && !!souvenirDans(V.memoire, e.id)); }
// Relecture du 2 décembre 2026 : quatre aides contre les fuites d'information.
// Un point de la carte est-il vu par le joueur local ? (toujours vrai sans brouillard)
function pointVuLocal(x, y, marge){ const V = vueLocaleCourante; return !V || pointVu(V, x, y, marge || 0); }
// Une alerte (touche Espace) peut-elle être montrée ? Celle d'une galerie adverse que le joueur n'a jamais vue ne
// doit pas y mener la caméra : il faut que le point soit vu, ou qu'un bâtiment gardé en mémoire s'y trouve.
function alerteMontrable(al){
  const V = vueLocaleCourante;
  if(!V || pointVu(V, al.x, al.y, 0)) return true;
  for(const id in V.memoire){ const s = V.memoire[id]; if(!s.aNous && Math.abs(s.x - al.x) < 5 && Math.abs(s.y - al.y) < 5) return true; }
  return false;
}
// Le départ d'un missile de galerie doit-il être caché au joueur local ? (lu par r3d-effets.js : le missile est alors
// dessiné comme une frappe venue du ciel, sans trajet depuis la galerie.) b : la galerie si elle existe encore.
function departGalerieCache(camp, b, x, y){
  const V = vueLocaleCourante;
  if(!V || equipeDe(camp) === V.equipe) return false;
  return b ? !connueLocale(b) : !(typeof x === 'number' && typeof y === 'number' && pointVu(V, x, y, 60));
}
// Brouillard coché : un camp ne bâtit que là où son équipe voit (le centre et les quatre coins de l'emprise). Sans
// cette règle, le fantôme de placement, rouge sur les cases occupées, dessinait les bases adverses cachées case par
// case. Ne concerne pas l'ordinateur voyant (comme cibleOrdre). Choix de l'auteur du lot, à valider.
const MOTIF_HORS_DE_VUE = 'On ne bâtit pas dans le brouillard.';
function emplacementVu(camp, type, c, r){
  if(!brouillardActif() || !camps[camp] || (camps[camp].ia && !ordinateurAveugle(camp))) return true;
  const t = BATIMENTS[type].taille, V = vueEquipe(equipeDe(camp)), x0 = c*TUILE, y0 = r*TUILE, l = t*TUILE;
  return pointVu(V, x0 + l/2, y0 + l/2) && pointVu(V, x0, y0) && pointVu(V, x0 + l, y0) && pointVu(V, x0, y0 + l) && pointVu(V, x0 + l, y0 + l);
}
// Ce que l'écran montre : les entités vues, et pour les bâtiments adverses hors de vue leur souvenir (y compris
// ceux qui ont été détruits depuis, tant qu'on n'a pas revu l'emplacement). Sans brouillard : ents lui-même.
const LISTE_AFFICHEE = [];
function entitesAffichees(){
  const V = vueLocaleCourante;
  if(!V) return ents;
  const L = LISTE_AFFICHEE, M = V.memoire, vivants = new Set();
  L.length = 0;
  for(let i = 0; i < ents.length; i++){
    const e = ents[i];
    if(e.est === 'batiment') vivants.add(e.id);
    if(entiteVue(V, e)) L.push(e);
    else if(e.est === 'batiment' && souvenirDans(M, e.id)) L.push(M[e.id]);
  }
  for(const id in M) if(!M[id].aNous && !vivants.has(M[id].id)) L.push(M[id]);
  return L;
}
// Effets et projectiles montrés : ceux dont un bout est vu, plus les marques au sol (ordres donnés, zones visées) du
// joueur local. Sans brouillard : les tableaux eux-mêmes.
const EFFETS_AFFICHES = [], PROJECTILES_AFFICHES = [];
function effetsAffiches(){
  const V = vueLocaleCourante;
  if(!V) return effets;
  const L = EFFETS_AFFICHES; L.length = 0;
  for(let i = 0; i < effets.length; i++){
    const f = effets[i];
    if(f.type === 'ordre' || (f.camp && CAMPS_JOUEURS.includes(f.camp) && equipeDe(f.camp) === V.equipe) || pointVu(V, f.x, f.y, 40) || (typeof f.x2 === 'number' && pointVu(V, f.x2, f.y2, 40))) L.push(f);
  }
  return L;
}
function projectilesAffiches(){
  const V = vueLocaleCourante;
  if(!V) return projectiles;
  const L = PROJECTILES_AFFICHES; L.length = 0;
  for(let i = 0; i < projectiles.length; i++){
    const p = projectiles[i], k = p.duree > 0 ? Math.max(0, Math.min(1, p.t/p.duree)) : 1;
    if((p.camp && CAMPS_JOUEURS.includes(p.camp) && equipeDe(p.camp) === V.equipe) || pointVu(V, p.sx + (p.tx - p.sx)*k, p.sy + (p.ty - p.sy)*k, 40)) L.push(p);
  }
  return L;
}

// =====================================================================
//  6. LOGIQUE DES UNITÉS ET DES BÂTIMENTS
// =====================================================================
// Aura d'un bâtiment : le dépôt ne ravitaille que pour la faction dont c'est le bâtiment spécial (Karsk).
function auraActive(b){ return !!b.def.aura && (b.type !== 'depot' || faction(b.camp).special === 'depot'); }
// Bâtiments que le joueur (ou l'IA) peut construire. Les extras de faction (dépôt de Halden) restent
// hors des missions, sauf mission qui les nomme dans ses bâtiments autorisés.
function batimentsConstructibles(F){
  const extras = (F.extras || []).filter(t => !MISSION || (MS.autorises && MS.autorises.batiments && MS.autorises.batiments.has(t)));
  const liste = ['caserne', 'usine', F.special, ...extras, F.defense, 'batterie', 'aeroport'];
  // Galerie de tir (novembre 2026) : ajoutée seulement option cochée, en escarmouche solo. Option décochée,
  // la liste est exactement celle d'avant. L'ordinateur n'utilise pas cette liste (plans fixes, section 7).
  if(F.galerie && galeriesActives()) liste.push(F.galerie);
  // Défense antimissile (19 novembre 2026) : même option, les deux camps, en fin de liste (Halden 10 boutons dans
  // la barre, Karsk 9). Les factions sans galerie (neutre, envahisseurs) ne la reçoivent pas.
  // (20 novembre 2026, galeries en ligne : de même en ligne, réglage de l'hôte coché.)
  if(F.galerie && galeriesActives()) liste.push('parasol', 'radar');
  // Lot B (21 novembre 2026, cahier § 12.2) : Batterie Zénith en dernier (Halden 11 boutons, Karsk 10). En ligne aussi
  // depuis le 22 novembre 2026 (réglage de l'hôte, comme le reste des galeries).
  if(F.galerie && galeriesActives()) liste.push('zenith');
  // Lanceur de satellites (décembre 2026) : en dernier, seulement brouillard de guerre coché (demande du
  // propriétaire : absent de la barre quand l'option est décochée) ; la liste d'avant ne change pas.
  if(F.galerie && brouillardActif()) liste.push('lanceur');
  // Bâtiments d'IA (9 décembre 2026, lot 1) : en fin de liste, seulement l'option cochée (hors ligne). Ils sont montrés
  // dans l'onglet « IA » de la barre, pas dans l'onglet Bâtiments (elementsOnglet).
  if(F.galerie && calculActif()) liste.push(...TYPES_CALCUL);
  return liste;
}
// Option « Galeries de tir » en vigueur ? Jamais en mission, jamais dans la vitrine ?demo. En solo : la case de
// l'écran d'escarmouche (optionGaleries). En ligne (hôte, invité, écho ; 20 novembre 2026, cahier
// travaux/multijoueur/CAHIER-GALERIES-EN-LIGNE.md § 1) : le réglage de l'hôte dans le salon (galeriesEnLigne), le
// même pour tous les camps, ordinateurs compris. Avant ce jour, toujours faux en ligne.
function galeriesActives(){
  return !MISSION && !window.MODE_DEMO && (modeReseau === null ? optionGaleries === true : galeriesEnLigne === true);
}
// Lot B de la défense antimissile (cahier § 12) : missile lourd et Batterie Zénith suivent la même case « Galeries de
// tir » (galeriesActives), en solo comme en ligne. (Du 21 au 22 novembre 2026, une fonction armesLourdesActives les
// tenait hors ligne le temps d'écrire le codec ; retirée à l'étape « jeu en ligne », § 12.7.)
// Règle « une seule galerie par camp, chantier compris » (lecture seule, sans effet) : raison du refus, ou null.
// Ne dit rien pour un bâtiment qui n'est pas une galerie : aucun effet sans galerie.
const MOTIF_UNE_GALERIE = 'Une seule galerie par camp.';
function empechementGalerie(camp, type){
  const D = BATIMENTS[type];
  if(!D || !D.galerie) return null;
  return ents.some(b => b.est === 'batiment' && b.camp === camp && !b.mort && estGalerie(b)) ? MOTIF_UNE_GALERIE : null;
}
// Défense antimissile (19 novembre 2026) : limite par camp, chantiers compris (1 batterie, 3 radars). Lecture seule :
// raison du refus, ou null ; ne dit rien (null, sans parcourir les entités) pour un type sans sous-objet defense.
const MOTIFS_LIMITE_DEFENSE = {parasol:'Une seule Batterie Parasol par camp.', radar:'Trois radars de veille au plus par camp.',
  zenith:'Une seule Batterie Zénith par camp.'};
function empechementDefense(camp, type){
  const D = BATIMENTS[type];
  if(!D || !D.defense) return null;
  let n = 0;
  for(const b of ents) if(b.est === 'batiment' && b.camp === camp && !b.mort && b.type === type) n++;
  return n >= D.defense.limite ? MOTIFS_LIMITE_DEFENSE[D.defense.genre] || 'Limite atteinte pour ce bâtiment.' : null;
}
// Toutes les limites par camp (galerie, défense antimissile) en un seul appel, pour chaque endroit qui décide si l'on
// peut construire : ordre construire, barre de construction, boutons d'un ouvrier sélectionné.
function empechementLimite(camp, type){ return empechementGalerie(camp, type) || empechementDefense(camp, type) || empechementLanceur(camp, type) || empechementCalcul(camp, type); }
function dansAura(u){
  const r2 = (faction(u.camp).rayonAura || 0) ** 2;
  if(!r2) return false;
  for(const b of ents){
    if(b.est !== 'batiment' || b.camp !== u.camp || b.enCours || b.mort || !auraActive(b)) continue;
    if((b.x-u.x)**2 + (b.y-u.y)**2 < r2) return true;
  }
  return false;
}
function peutCibler(u, e){
  // e.demo : figurant de la vitrine ; galerie de tir fermée : intouchable (novembre 2026, galerieFermee).
  if(e.mort || e.demo || galerieFermee(e) || !hostile(u.camp, e.camp)) return false;
  // Immeubles (28 novembre 2026, lot 4) : un occupant (e.dans, hors de ents) n'est plus ciblable, ni une ruine.
  // Champs absents ailleurs : sans effet sans immeuble.
  if(e.dans || e.ruine) return false;
  if(e.est === 'batiment') return !!u.def.sol;
  if(!enVol(e)) return !!u.def.sol;       // unité terrestre, ou avion posé
  // Appareil furtif : en vol, il n'est repéré (donc visé) qu'à courte distance.
  // Un antiaérien dédié (arme 'aa') le repère de plus loin (PORTEE_REPERAGE_AA) ; un avion armé contre
  // le ciel peut aussi le viser s'il est repéré par une unité ou un bâtiment de son camp (repere).
  if(e.def.furtif && Math.hypot(e.x-u.x, e.y-u.y) > distanceReperage(u, e) && !(u.def.avion && u.def.armeAir && repere(u.camp, e))) return false;
  // Lance-roquettes d'épaule : cibles aériennes lentes seulement (ni avions ni vaisseau-mère).
  if(u.def.pasAvion && (e.def.avion || e.def.blindage === 'vaisseau')) return false;
  return !!u.def.air;
}
const PORTEE_REPERAGE_AA = 300;
function distanceReperage(u, e){ return u.def.arme === 'aa' ? Math.max(e.def.furtif, PORTEE_REPERAGE_AA) : e.def.furtif; }
// Appareil furtif repéré par le camp : à portée de repérage d'une de ses unités ou d'un de ses bâtiments.
function repere(camp, e){
  for(const v of ents){
    if(v.mort || v.camp !== camp || v.enCours || v === e) continue;
    if(Math.hypot(v.x-e.x, v.y-e.y) <= distanceReperage(v, e)) return true;
  }
  return false;
}
// auRepos : unité sans ordre — les bâtiments ne sont retenus qu'à portée réelle.
// marge (28 novembre 2026, lot 4, facultatif) : px retranchés de chaque distance ; un occupant d'immeuble, placé au
// centre du bâtiment, compte ainsi sa portée depuis le bord (rayon du bâtiment). Sans marge : distances d'avant.
function chercherCible(u, rayon, auRepos, marge){
  let best = null, bs = Infinity;
  for(const e of ents){
    if(!peutCibler(u,e)) continue;
    // Extracteur (25 novembre 2026) : jamais pris pour cible de lui-même ; on ne le détruit que sur ordre (clic droit
    // d'unités armées) ou par une arme de zone. Sans cela, les unités de passage les rasaient tous en un quart d'heure.
    // (Immeuble occupé, lot 4 : visé d'office, voulu ; neutre ou ruine, peutCibler l'écarte déjà.)
    if(estExtracteur(e)) continue;
    const d = marge ? distBord(u,e) - marge : distBord(u,e);
    if(d > rayon) continue;
    if(auRepos && e.est === 'batiment' && d > u.def.portee) continue;
    if(u.def.porteeMin && d < u.def.porteeMin) continue;
    let score = d + (e.est === 'batiment' ? 160 : 0) + (e.def.ouvrier ? 40 : 0);
    // Spécialistes : le tireur de précision préfère l'infanterie, le lance-roquettes les blindés.
    const role = u.def.role;
    if(role === 'sniper' && blindageDe(e) !== 'infanterie') score += 400;
    else if(role === 'bazooka' && blindageDe(e) === 'infanterie') score += 150;
    if(score < bs){ bs = score; best = e; }
  }
  return best;
}
function deplacer(u, dt){
  if(!u.chemin || !u.chemin.length) return true;
  const p = u.chemin[0], dx = p.x-u.x, dy = p.y-u.y, d = Math.hypot(dx,dy), v = u.def.vitesse*dt;
  if(d <= Math.max(v,4)){
    if(libre(p.x,p.y) || !libre(u.x,u.y)){ u.x = p.x; u.y = p.y; }
    u.chemin.shift();
    return !u.chemin.length;
  }
  u.angle = tournerVers(u.angle, Math.atan2(dy,dx), dt*7);
  const nx = u.x+dx/d*v, ny = u.y+dy/d*v;
  if(libre(nx,ny) || !libre(u.x,u.y)){ u.x = nx; u.y = ny; }
  else if(libre(nx,u.y)) u.x = nx;
  else if(libre(u.x,ny)) u.y = ny;
  else { u.chemin = null; u.repath = 0; }
  return false;
}
function allerVers(u, x, y, dt){
  if(u.def.aerien){
    const dx = x-u.x, dy = y-u.y, d = Math.hypot(dx,dy);
    if(d < 4) return true;
    const v = Math.min(d, u.def.vitesse*dt);
    u.x += dx/d*v; u.y += dy/d*v;
    u.angle = tournerVers(u.angle, Math.atan2(dy,dx), dt*5);
    return false;
  }
  const dest = u.dest;
  if(!u.chemin || u.repath <= 0 || (dest && Math.hypot(dest.x-x, dest.y-y) > 48 && u.repath < 1.2)){
    u.chemin = trouverChemin(u.x,u.y,x,y) || [{x,y}];
    u.dest = {x,y}; u.repath = 1.5 + Math.random()*0.5;
  }
  return deplacer(u, dt);
}
// Suivi d'une suite de points (action « deplacer » d'une mission).
function suivreChemin(u, dt){
  const o = u.ordre, p = o.points[o.i];
  if(!p){ u.ordre = null; u.chemin = null; return; }
  if(allerVers(u, p.x, p.y, dt) || Math.hypot(p.x-u.x, p.y-u.y) < 26){
    o.i++; u.chemin = null; u.repath = 0;
    if(o.i >= o.points.length){ u.ordre = null; }
  }
}
function majUnite(u, dt){
  const D = u.def;
  u.recharge -= dt; u.repath -= dt; u.scan -= dt; u.auraT -= dt;
  // Régénération d'élite (avions compris), jamais pour le vaisseau-mère (aucune récupération).
  if(u.rang === 2 && D.forme !== 'vaisseauMere') u.pv = Math.min(u.pvMax, u.pv + 1*dt);
  if(D.avion){ majAvion(u, dt); return; }   // modèle de vol propre (ni aura ni point de repos)
  if(D.forme === 'vaisseauMere'){ majVaisseauMere(u, dt); return; }   // mode Surprises (section 14 bis)
  if(u.demo){ u.cible = null; return; }   // vitrine (?demo) : envahisseur immobile, qui n'attaque pas
  if(u.auraT <= 0){ u.auraT = 0.5; u.dansAura = dansAura(u); }
  const fac = camps[u.camp] ? camps[u.camp].faction : 'neutre';
  if(u.dansAura && fac === 'karsk' && temps - u.toucheT > 4) u.pv = Math.min(u.pvMax, u.pv + 3*dt);
  if(D.ouvrier){ majOuvrier(u, dt); return; }
  if(D.collecteur){ majCollecteur(u, dt); return; }
  if(D.repare){ majReparateur(u, dt); return; }

  const o = u.ordre;
  if(!D.arme){
    // Unité sans arme (convoi) : se déplace seulement.
    if(o && o.type === 'chemin') suivreChemin(u, dt);
    else if(o && (o.type === 'aller' || o.type === 'attaqueDeplacement')){ if(allerVers(u, o.x, o.y, dt)){ u.ordre = null; u.chemin = null; } }
    else if(o) u.ordre = null;
    return;
  }
  // Point de repos : position prise quand l'unité se retrouve sans ordre (oublié dès qu'elle en reçoit un).
  if(o) u.repos = null;
  else if(!u.repos){ u.repos = {x:u.x, y:u.y}; u.retourRepos = false; }
  // Ordre « occuper » (28 novembre 2026, lot 4) : comme un déplacement (aucune cible en route), vers le bord de
  // l'immeuble ; arrivée, l'unité entre (voir marcherVersImmeuble). Ce type d'ordre n'existe pas sans immeuble.
  // (1er décembre 2026, lot règles, règle 2 : riposte en route, voir riposteEnRoute ; 0 : rien, comme avant.)
  if(o && o.type === 'occuper'){
    u.cible = null;
    const rip = riposteEnRoute(u, dt);
    // Variante d'essai riposteArret : arrêtée le temps de tirer. (Troisième passe, limite connue et laissée telle quelle,
    // la variante n'étant pas le défaut : ce return saute aussi marcherVersImmeuble, donc ni le refus d'entrer (immeuble
    // pris, plein, en ruine) ni l'arrivée au pied du mur ne sont contrôlés pendant l'arrêt ; tout reprend au pas suivant.)
    if(rip === 2) return;
    if(!rip) u.angleT = tournerVers(u.angleT, u.angle, dt*3);
    marcherVersImmeuble(u, dt); return;
  }
  if(o && o.type === 'attaquer'){
    // Cible détruite, ou qui ne peut plus être visée (avion qui s'est posé ou qui a décollé,
    // appareil furtif hors de vue) : l'ordre est terminé.
    if(o.cible.mort || !peutCibler(u, o.cible)){ u.ordre = null; u.cible = null; } else u.cible = o.cible;
  } else if(o && o.type === 'aller'){
    u.cible = null;
  } else {
    // Défenseur de l'IA qui rentre à son poste (ordre de retour de majIAMission) : il riposte
    // seulement à portée réelle, sans reprendre de poursuite (cible hors portée → abandonnée).
    const rentre = !!o && o === u.ordreRetour;
    if(u.cible && (!peutCibler(u, u.cible) || distBord(u,u.cible) > (rentre ? D.portee : D.portee + (o ? 260 : 200)))) u.cible = null;
    if(u.cible && D.porteeMin && distBord(u,u.cible) < D.porteeMin) u.cible = null;
    if(!o && u.cible && !cibleAuRepos(u, u.cible)){ u.cible = null; u.retourRepos = true; }
    if(!u.cible && u.scan <= 0){
      u.scan = 0.3 + Math.random()*0.2;
      // Au retour vers son point de repos, l'unité ne riposte qu'à portée réelle (pas de nouvelle poursuite).
      u.cible = chercherCible(u, D.portee + (rentre ? 0 : o ? 180 : (u.retourRepos ? 0 : 120)), !o);
    }
  }

  if(u.cible){
    const c = u.cible, d = distBord(u,c), ang = Math.atan2(c.y-u.y, c.x-u.x);
    u.angleT = tournerVers(u.angleT, ang, dt*5);
    // porteeAir : portée propre contre les cibles en vol (canon antiaérien du Lynx).
    if(d <= (D.porteeAir && enVol(c) ? D.porteeAir : D.portee)){
      u.chemin = null;
      if(D.forme === 'infanterie' || D.forme === 'artillerie') u.angle = tournerVers(u.angle, ang, dt*4);
      if(u.recharge <= 0 && Math.abs(diffAngle(u.angleT, ang)) < 0.3 && (!D.porteeMin || d >= D.porteeMin)){
        let cad = D.cadence;
        if(u.dansAura && fac === 'karsk') cad *= 0.75;
        u.recharge = cad;
        tirer(u, c);
      }
    } else {
      allerVers(u, c.x, c.y, dt);
    }
    return;
  }
  // (1er décembre 2026, lot règles, règle 2 : ordre « aller » seulement ; la tourelle vise l'agresseur au lieu de
  // revenir dans l'axe ; 2 : variante d'essai riposteArret, l'unité ne bouge pas ce pas-ci.)
  const rip = o && o.type === 'aller' ? riposteEnRoute(u, dt) : 0;
  if(rip === 2) return;
  if(!rip) u.angleT = tournerVers(u.angleT, u.angle, dt*3);
  if(o && (o.type === 'aller' || o.type === 'attaqueDeplacement')){
    if(allerVers(u, o.x, o.y, dt)){ u.ordre = null; u.chemin = null; }
  } else if(o && o.type === 'chemin') suivreChemin(u, dt);
  else if(!o && u.repos){
    // Sans ordre ni cible : retour au point de repos après une poursuite (les petites poussées
    // entre unités voisines, sous REPOS_TOLERANCE, ne déclenchent rien).
    const d = Math.hypot(u.repos.x - u.x, u.repos.y - u.y);
    if(d > REPOS_TOLERANCE) u.retourRepos = true;
    if(u.retourRepos){
      if(d < 16 || allerVers(u, u.repos.x, u.repos.y, dt)){ u.retourRepos = false; u.chemin = null; }
    }
  }
}
// Laisse des unités sans ordre : elles ripostent et poursuivent jusqu'à LAISSE_REPOS px de leur
// point de repos, puis y reviennent. Elles n'attaquent d'elles-mêmes un bâtiment qu'à portée réelle
// (un bâtiment ne bouge pas : seul un ordre du joueur ou du script doit les y envoyer).
// Les ordres explicites (attaquer, attaque-déplacement, chemin de mission) ne sont pas limités.
const LAISSE_REPOS = 250, REPOS_TOLERANCE = 80;
function cibleAuRepos(u, c){
  const d = distBord(u, c);
  if(d <= u.def.portee) return true;   // à portée : on tire, où qu'on soit
  if(c.est === 'batiment') return false;
  if(u.retourRepos || !u.repos) return false;
  return Math.hypot(u.x - u.repos.x, u.y - u.repos.y) < LAISSE_REPOS;
}
// ---------- Riposte en route (1er décembre 2026, lot règles, règle 2) ----------
// Mots du propriétaire : « Quand une unité se fait attaquer, elle défend automatiquement puis reprend son ordre. »
// Cadrage approuvé : elle riposte seulement si l'agresseur est à sa portée, sans le poursuivre, et garde sa route.
// infliger mémorise le dernier agresseur d'une unité armée (u.agresseur, u.agresseurT : date du dernier coup reçu de
// lui) ; majUnite appelle riposteEnRoute pendant un ordre de pur déplacement (« aller », « occuper »). u.cible n'est
// jamais touché (l'ordinateur s'en sert), ni u.chemin, ni l'ordre. Rien de tout cela sans REGLES.riposteEnRoute.
// Agresseur encore valable (fonction pure) : vivant, hostile, visable, coup reçu de lui depuis moins de
// REGLES.riposteMemoire s, à portée réelle (porteeAir contre une cible en vol), pas en deçà de la portée minimale.
function agresseurValable(u, a){
  if(!a || a.mort || !hostile(u.camp, a.camp) || !peutCibler(u, a)) return false;
  if(!(temps - u.agresseurT < REGLES.riposteMemoire)) return false;
  const D = u.def, d = distBord(u, a);
  if(d > (D.porteeAir && enVol(a) ? D.porteeAir : D.portee)) return false;
  return !(D.porteeMin && d < D.porteeMin);
}
// Mémorisation (infliger) : un agresseur encore valable n'est remplacé que par lui-même (sa date est rafraîchie) ;
// sinon le nouveau prend sa place.
function noterAgresseur(c, ra){
  if(c.agresseur && c.agresseur !== ra && agresseurValable(c, c.agresseur)) return;
  c.agresseur = ra; c.agresseurT = temps;
}
// Un pas de riposte en route. Rend 0 (aucun agresseur valable : l'appelant fait comme avant), 1 (tir en marchant :
// la tourelle a visé, l'appelant poursuit le déplacement sans rien changer d'autre) ou 2 (variante riposteArret :
// l'unité reste sur place ce pas-ci). Même visée que le bloc de tir de majUnite (seuil 0,3), même cadence (bonus
// d'aura de Karsk compris), même fonction tirer. Pour l'infanterie et l'artillerie, en marchant, seul angleT vise :
// le corps suit la marche (à l'arrêt, il se tourne comme dans le bloc de tir).
function riposteEnRoute(u, dt){
  if(!REGLES.riposteEnRoute || !u.agresseur) return 0;
  const a = u.agresseur;
  if(!agresseurValable(u, a)){ u.agresseur = null; return 0; }
  const D = u.def, ang = Math.atan2(a.y - u.y, a.x - u.x), arret = !!REGLES.riposteArret;
  u.angleT = tournerVers(u.angleT, ang, dt*5);
  // Visée active (troisième passe) : lu par le rendu seulement (r3d-unites.js : corps du fantassin, canon de nez de
  // l'hélicoptère, drone, tournés vers angleT tant que la visée date de moins de 0,5 s). Jamais lu par la simulation,
  // ni par empreinteEtat, ni envoyé aux invités.
  u.riposteT = temps;
  if(arret && (D.forme === 'infanterie' || D.forme === 'artillerie')) u.angle = tournerVers(u.angle, ang, dt*4);
  if(u.recharge <= 0 && Math.abs(diffAngle(u.angleT, ang)) < 0.3){
    let cad = D.cadence;
    if(u.dansAura && camps[u.camp] && camps[u.camp].faction === 'karsk') cad *= 0.75;
    u.recharge = cad;
    tirer(u, a);
  }
  return arret ? 2 : 1;
}
function depotProche(u){
  let best = null, bd = Infinity;
  for(const b of ents){
    if(b.est !== 'batiment' || b.camp !== u.camp || b.enCours || b.mort || !b.def.depot) continue;
    const d = dist(u,b); if(d < bd){ bd = d; best = b; }
  }
  return best;
}
function noeudProche(e){
  let best = null, bd = Infinity;
  for(const n of noeuds){ if(n.reste <= 0) continue; const d = dist(e,n); if(d < bd){ bd = d; best = n; } }
  return best;
}
// Bâtiment de son camp à réparer près de l'ouvrier (après un chantier) : à moins de 450 px, entamé
// (moins de 90 % de ses PV), fini. null sinon.
const REPARATION_RAYON = 450;
function batimentAReparer(u, rayon){
  let best = null, bd = rayon || REPARATION_RAYON;
  for(const b of ents){
    if(b.est !== 'batiment' || b.mort || b.enCours || b.camp !== u.camp || b.pv >= b.pvMax*0.9) continue;
    if(b.def.galerie || b.def.extracteur) continue;   // galerie de tir (novembre 2026), extracteur (25 novembre 2026) : jamais réparés
    // Immeuble (lot 4) : réparé par le joueur seulement ; l'ordinateur n'envoie personne le réparer (règle 9).
    if(b.def.immeuble && camps[u.camp] && camps[u.camp].ia) continue;
    const d = dist(u, b); if(d < bd){ bd = d; best = b; }
  }
  return best;
}
// Ouvriers (technicien, sapeur) : ils construisent et réparent ; ils ne récoltent plus (le collecteur
// s'en charge). Un ordre « recolter » hérité (ancien robot, ancienne mission) est simplement oublié.
function majOuvrier(u, dt){
  const o = u.ordre;
  u.travaille = false;
  if(!o) return;
  if(o.type === 'aller' || o.type === 'attaqueDeplacement'){ if(allerVers(u, o.x, o.y, dt)){ u.ordre = null; u.chemin = null; } return; }
  if(o.type === 'chemin'){ suivreChemin(u, dt); return; }
  if(o.type === 'construire'){
    const b = o.bat;
    if(b.mort || !b.enCours){
      u.ordre = null;
      // Chantier fini : un chantier voisin sans ouvrier, sinon un bâtiment entamé ; sinon il reste sur place.
      const ch = ents.find(e => e.est === 'batiment' && e.enCours && !e.mort && e.camp === u.camp && dist(u, e) < 600 &&
        !ents.some(v => v !== u && v.ordre && v.ordre.type === 'construire' && v.ordre.bat === e));
      if(ch) u.ordre = {type:'construire', bat:ch};
      else { const r = batimentAReparer(u); if(r) u.ordre = {type:'reparer', bat:r}; }
      return;
    }
    if(distBord(u,b) > 30){ allerVers(u, b.x, b.y, dt); return; }
    u.chemin = null; u.travaille = true;
    u.angle = Math.atan2(b.y-u.y, b.x-u.x);
    b.progres += dt / b.def.temps;
    b.pv = Math.min(b.pvMax, b.pv + b.pvMax*0.9*dt/b.def.temps);
    if(b.progres >= 1){
      b.progres = 1; b.enCours = false;
      notifier(b.camp, b.def.nom + ' : construction terminée.', 'succes');
    }
    return;
  }
  if(o.type === 'reparer'){
    // Réparation gratuite : la moitié des PV du bâtiment en un temps de construction (au moins 20 s).
    const b = o.bat;
    // Galerie de tir (novembre 2026) : jamais réparée, ordre manuel compris (l'ordre tombe).
    // (Extracteur, 25 novembre 2026 : jamais réparé non plus.)
    if(!b || b.mort || b.enCours || b.pv >= b.pvMax || estGalerie(b) || estExtracteur(b)){ u.ordre = null; return; }
    // Immeuble (28 novembre 2026, lot 4) : réparé seulement tant qu'il est à ce camp (occupé) ; redevenu neutre, ou
    // en ruine, l'ordre tombe (sans cela l'ouvrier relevait une ruine ou réparait un immeuble vidé).
    if(estImmeuble(b) && (b.ruine || b.camp !== u.camp)){ u.ordre = null; return; }
    if(distBord(u,b) > 30){ allerVers(u, b.x, b.y, dt); return; }
    u.chemin = null; u.travaille = true;
    u.angle = Math.atan2(b.y-u.y, b.x-u.x);
    if(seulReparateur(u, b)) b.pv = Math.min(b.pvMax, b.pv + b.pvMax*0.5*dt/Math.max(20, b.def.temps || 40));
    return;
  }
  if(o.type === 'capturer'){
    // Extracteur (25 novembre 2026, lot 3) : l'ouvrier se place à côté ; la capture elle-même avance dans
    // majExtracteurs. L'ordre tombe si l'extracteur est détruit ou n'est plus capturable (devenu le sien, ou allié).
    const b = o.bat;
    if(!b || b.mort || refusCapture(u.camp, b)){ u.ordre = null; u.chemin = null; return; }
    const d = distBord(u, b);
    if(d > EXTRACTEUR.approche && !(o.arrive && d <= EXTRACTEUR.portee)){ allerVers(u, b.x, b.y, dt); return; }
    o.arrive = true; u.chemin = null; u.travaille = true;
    u.angle = Math.atan2(b.y-u.y, b.x-u.x);
    return;
  }
  u.ordre = null;   // ordre inconnu des ouvriers (dont l'ancien « recolter »)
}

// Un seul réparateur à la fois par bâtiment (20 novembre 2026, demande du propriétaire : à plusieurs, la
// réparation allait trop vite). Le premier arrivé répare ; les autres restent en place et prennent le relais
// dès qu'il s'arrête. Vaut pour les ouvriers comme pour les réparateurs. b.repPar / b.repT : qui répare, et quand.
function seulReparateur(u, b){
  if(b.repPar !== undefined && b.repPar !== u.id && temps - b.repT < 0.25) return false;
  b.repPar = u.id; b.repT = temps;
  return true;
}

// ---------- Extracteurs à capturer (25 novembre 2026, lot 3 de la grande carte) ----------
// Règles (demande du propriétaire) : un ouvrier qui a l'ordre « capturer » va se placer à côté de l'extracteur ;
// tant qu'il y reste (bord à moins de EXTRACTEUR.portee px), la capture avance, en secondes de jeu cumulées (juste à
// pas de temps irrégulier). Elle repart de zéro dès qu'aucun ouvrier de l'équipe n'est plus là (éloigné, mort, autre
// ordre). Plusieurs ouvriers d'une même équipe n'accélèrent rien ; des ouvriers de deux équipes ennemies présents
// ensemble figent la capture (« contestée »). Au bout de EXTRACTEUR.duree s, l'extracteur passe au camp de l'ouvrier.
// État sur le bâtiment : b.capture = {camp, equipe, t, conteste} ou null ; b.revenuT : s accumulées vers le prochain
// versement. Rien de tout cela n'existe sans extracteur.
// Pose des extracteurs d'une carte, neutres et intacts (départ d'escarmouche hors ligne : voir demarrer).
function poserExtracteurs(carte){
  const l = [];
  for(const e of extracteursCarte(carte)) l.push(creerBatiment('extracteur', 'N', e.c, e.r, true));
  return l;
}
// Raison pour laquelle ce camp ne peut pas capturer ce bâtiment, ou null (fonction pure). Neutre ou ennemi :
// capturable ; à soi ou à un allié : non.
function refusCapture(camp, b){
  if(!estExtracteur(b)) return 'Seule une pompe à pétrole peut être capturée.';
  if(!camps[camp] || camps[camp].elimine) return 'Un camp éliminé ne capture plus.';
  if(b.mort) return 'Cette pompe est détruite.';
  if(b.camp === camp) return 'Cette pompe est déjà à vous.';
  if(allies(camp, b.camp)) return 'Cette pompe appartient à un allié.';
  if(b.camp !== 'N' && !hostile(camp, b.camp)) return 'Cette pompe ne peut pas être capturée.';
  return null;
}
// Ouvriers qui capturent cet extracteur en ce moment : ordre « capturer » sur lui, à portée, capture permise.
function capteursDe(b){
  const l = [];
  for(const u of ents){
    if(u.mort || u.est !== 'unite' || !u.def.ouvrier || !u.ordre || u.ordre.type !== 'capturer' || u.ordre.bat !== b) continue;
    if(distBord(u, b) <= EXTRACTEUR.portee && !refusCapture(u.camp, b)) l.push(u);
  }
  return l;
}
// Appelé à chaque pas par miseAJour : revenu des extracteurs possédés, puis avancement des captures.
function majExtracteurs(dt){
  for(let i = 0; i < ents.length; i++){
    const b = ents[i];
    if(b.mort || !b.def.extracteur) continue;
    revenuExtracteur(b, dt);
    majCaptureExtracteur(b, dt);
  }
}
// Revenu : EXTRACTEUR.revenu réserves toutes les EXTRACTEUR.periode s au propriétaire (camp de joueur en jeu), compté
// depuis la capture ; aucun multiplicateur de difficulté.
function revenuExtracteur(b, dt){
  const C = camps[b.camp];
  if(!C || C.elimine || !CAMPS_JOUEURS.includes(b.camp)) return;
  b.revenuT = (b.revenuT || 0) + dt;
  while(b.revenuT >= EXTRACTEUR.periode - 1e-9){ b.revenuT -= EXTRACTEUR.periode; C.reserves += EXTRACTEUR.revenu; }
}
function majCaptureExtracteur(b, dt){
  const presents = capteursDe(b);
  if(!presents.length){ b.capture = null; return; }
  const equipes = new Set(presents.map(u => equipeDe(u.camp)));
  if(equipes.size > 1){
    // Capture contestée : rien n'avance, rien ne se perd (l'avancement de l'équipe qui était là reste).
    if(!b.capture) b.capture = {camp:null, equipe:null, t:0, conteste:true}; else b.capture.conteste = true;
    return;
  }
  const eq = equipeDe(presents[0].camp);
  let K = b.capture;
  if(!K || K.equipe !== eq) K = b.capture = {camp:presents[0].camp, equipe:eq, t:0, conteste:false};
  K.conteste = false;
  // Deux camps alliés ensemble : la capture va au premier arrivé, ou à l'allié resté si le premier est parti.
  if(!presents.some(u => u.camp === K.camp)) K.camp = presents[0].camp;
  K.t += dt;
  if(K.t >= EXTRACTEUR.duree - 1e-9) capturerExtracteur(b, K.camp);
}
// Fin de capture : l'extracteur change de camp (PV conservés), messages au nouveau et à l'ancien propriétaire.
function capturerExtracteur(b, camp){
  const ancien = b.camp;
  b.camp = camp; b.capture = null; b.revenuT = 0; b.cible = null; b.rally = null;
  notifier(camp, 'Pompe capturée : +' + EXTRACTEUR.revenu + ' réserves toutes les ' + EXTRACTEUR.periode + ' s.', 'succes');
  if(CAMPS_JOUEURS.includes(ancien))
    notifier(ancien, 'Une pompe nous a été prise (camp ' + nomCamp(camp).toLowerCase() + ').', 'alerte');
}
// Propriétaire éliminé : ses extracteurs redeviennent neutres (PV conservés, revenu arrêté).
function rendreExtracteursNeutres(camp){
  for(const b of ents) if(!b.mort && estExtracteur(b) && b.camp === camp){ b.camp = 'N'; b.revenuT = 0; b.cible = null; b.rally = null; }
  // Ses ouvriers encore en vie ne capturent plus rien (leurs ordres de capture tombent).
  for(const u of ents) if(!u.mort && u.camp === camp && u.ordre && u.ordre.type === 'capturer'){ u.ordre = null; u.chemin = null; }
}

// ---------- Immeubles à occuper (28 novembre 2026, lot 4 de la grande carte, cahier travaux/carte8/CAHIER-LOT4.md) ----
// Règles (propriétaire, 28 novembre 2026) : dix immeubles de 1 500 PV à la place des pâtés de maisons de la ville.
// Vide, un immeuble est neutre et ne reçoit aucun dégât ; l'infanterie de combat y entre (5 au plus) par l'ordre
// « occuper » ; il passe au camp du premier entré et redevient neutre une fois vidé (PV gardés). Les occupants sont
// RETIRÉS de ents et rangés dans b.occupants (u.dans = b) : ils ne sont plus ciblables, ne perdent rien (le bâtiment
// encaisse), comptent dans l'effectif, et tirent de l'intérieur à leur portée comptée depuis le bord (tirOccupants).
// Occupé, l'immeuble est visé d'office par les ennemis. À 0 PV il s'effondre (effondrerImmeuble) : les occupants
// sortent avec la moitié de leurs PV, l'immeuble reste une ruine (vivante, neutre, bloquante, intouchable) pour toute
// la partie. Rien de tout cela n'existe sur une carte sans champ « immeubles » (ni état, ni tirage au hasard).
// Unités arrivées au bord pendant le pas, en attente d'entrer : l'entrée retire l'unité de ents, ce qui ne se fait pas
// au milieu de la boucle des entités de miseAJour (l'unité suivante serait sautée) ; traiterEntreesImmeubles le fait
// juste après. Toujours vide d'un pas à l'autre.
const ENTREES_IMMEUBLES = [];
// Pose des immeubles d'une carte, neutres et intacts (départ d'escarmouche hors ligne : voir demarrer).
function poserImmeubles(carte){
  const l = [];
  for(const e of immeublesCarte(carte)){
    const b = creerBatiment('immeuble', 'N', e.c, e.r, true);
    b.quartier = typeof e.nom === 'string' ? e.nom : null;
    l.push(b);
  }
  return l;
}
// Raison pour laquelle ce camp (et cette unité, facultative) ne peut pas entrer dans ce bâtiment, ou null (fonction
// pure). Occupable : immeuble neutre non ruiné, ou déjà à ce camp et pas plein.
function refusOccuper(camp, b, u){
  if(!estImmeuble(b)) return 'Seul un immeuble peut être occupé.';
  if(!camps[camp] || camps[camp].elimine) return 'Un camp éliminé n’occupe plus rien.';
  if(b.mort || b.ruine) return 'Cet immeuble est en ruine : on n’y entre plus.';
  if(b.camp !== 'N' && b.camp !== camp)
    return allies(camp, b.camp) ? 'Cet immeuble est tenu par un allié : on n’entre pas chez un coéquipier.'
      : hostile(camp, b.camp) ? 'Cet immeuble est tenu par l’ennemi : attaquez-le.' : 'Cet immeuble est tenu par un autre camp.';
  if(b.occupants.length >= IMMEUBLE.places) return 'Cet immeuble est plein (' + IMMEUBLE.places + ' occupants au plus).';
  if(u && !admisImmeuble(u)) return 'Seule l’infanterie de combat entre dans un immeuble (ni ouvrier, ni soigneur, ni véhicule).';
  return null;
}
// Distance du centre de l'unité au bord du bâtiment, comptée sur le carré de son emprise (pas sur un cercle : au milieu
// d'un côté, la case voisine est à 20 px du mur ; elle en serait à 45 px aux coins avec distBord). Fonction pure.
function distBordCarre(u, b){
  const d = b.def.taille*TUILE/2;
  return Math.hypot(Math.max(0, Math.abs(u.x - b.x) - d), Math.max(0, Math.abs(u.y - b.y) - d));
}
// Point d'arrivée au pied de l'immeuble : sur le côté qui fait face à l'unité, en face d'elle, à une demi-case du mur
// (chacun vise son propre point : les cinq ne se pressent pas sur une seule case). Fonction pure.
function pointEntreeImmeuble(u, b){
  const d = b.def.taille*TUILE/2, m = TUILE/2, dx = u.x - b.x, dy = u.y - b.y;
  const bx = v => Math.max(-d + m, Math.min(d - m, v));
  const p = Math.abs(dx) >= Math.abs(dy) ? {x:b.x + Math.sign(dx || 1)*(d + m), y:b.y + bx(dy)} : {x:b.x + bx(dx), y:b.y + Math.sign(dy || 1)*(d + m)};
  return pointLibre(p.x, p.y);
}
// Ordre « occuper » (majUnite) : l'unité va au pied de l'immeuble ; arrivée à IMMEUBLE.entree px du mur (bord de
// l'unité), elle entre s'il est encore occupable par son camp et pas plein (vérifié à l'entrée) ; sinon l'ordre tombe
// et elle reste dehors.
function marcherVersImmeuble(u, dt){
  const o = u.ordre, b = o.bat;
  if(!b || refusOccuper(u.camp, b, u)){ u.ordre = null; u.chemin = null; return; }
  const d = distBordCarre(u, b) - u.rayon;
  if(d <= IMMEUBLE.entree){ u.chemin = null; if(!ENTREES_IMMEUBLES.includes(u)) ENTREES_IMMEUBLES.push(u); return; }
  // Ordre qui n'aboutit pas (29 novembre 2026) : il tombe après IMMEUBLE.delaiEntree s de jeu cumulées sans être entré
  // (cumul de dt : juste à pas irrégulier), ou tout de suite si aucun chemin ne mène au pied du mur. Joueur et ordinateur.
  // (Relecture du 29 novembre 2026 : le délai ne court qu'à moins de IMMEUBLE.pied px du mur ; compté depuis l'ordre, il
  // faisait tomber sans rien dire tout ordre donné à plus de 30 s de marche, donc depuis les bases ouest et est.)
  if(d < IMMEUBLE.pied) o.t = (o.t || 0) + dt;
  if(o.t > IMMEUBLE.delaiEntree){ u.ordre = null; u.chemin = null; notifier(u.camp, 'Entrée impossible : un fantassin n’a pas pu atteindre l’immeuble.', 'alerte'); return; }
  if(o.x === undefined){
    const p = pointEntreeImmeuble(u, b);
    if(!trouverChemin(u.x, u.y, p.x, p.y)){ u.ordre = null; u.chemin = null; return; }
    o.x = p.x; o.y = p.y;
  }
  // Arrivé au point sans être assez près (case libre déplacée, poussée entre unités) : nouveau point depuis ici.
  if(allerVers(u, o.x, o.y, dt) && distBordCarre(u, b) - u.rayon > IMMEUBLE.entree){ o.x = undefined; u.chemin = null; }
}
// Appelé par miseAJour après la boucle des entités : entrées en attente (vides sans immeuble).
function traiterEntreesImmeubles(){
  const l = ENTREES_IMMEUBLES.splice(0);
  for(const u of l){
    if(u.mort || u.dans || !u.ordre || u.ordre.type !== 'occuper') continue;
    const b = u.ordre.bat;
    if(refusOccuper(u.camp, b, u)){ u.ordre = null; u.chemin = null; continue; }
    entrerImmeuble(u, b);
  }
}
// Entrée d'une unité (contrôles déjà faits) : retirée de ents et de la sélection (ignorée au rappel d'un groupe) ; l'objet est gardé (id,
// PV, grades). Placée au centre du bâtiment (aura, distances) ; le bâtiment passe à son camp s'il était neutre.
function entrerImmeuble(u, b){
  const i = ents.indexOf(u);
  if(i < 0) return false;
  ents.splice(i, 1);
  if(b.camp === 'N'){
    b.camp = u.camp; b.cible = null; b.rally = null;
    notifier(u.camp, 'Immeuble occupé' + (b.quartier ? ' (' + b.quartier + ')' : '') + ' : nos fantassins tirent des fenêtres.', 'succes');
  }
  u.dans = b; u.etage = b.occupants.length % 3; b.occupants.push(u);
  u.ordre = null; u.cible = null; u.chemin = null; u.dest = null; u.repos = null; u.retourRepos = false;
  if(u.agresseur) u.agresseur = null;   // (1er décembre 2026, lot règles : agresseur de la riposte en route oublié)
  u.x = b.x; u.y = b.y; u.dansAura = false; u.auraT = 0;
  // (Relecture du 29 novembre 2026 : majUnite laisse la recharge et le délai de recherche descendre sans plancher
  // tant que l'unité ne tire pas ; sans cette remise à zéro, l'occupant tirait à chaque pas jusqu'à éponger ce retard.)
  if(u.recharge < 0) u.recharge = 0;
  if(u.scan < 0) u.scan = 0;
  if(u.selectionne){ u.selectionne = false; selectionner(selection.filter(s => s !== u)); }
  // (Groupes du pavé numérique : l'occupant y reste ; le rappel l'ignore tant qu'il est dedans, il en refait partie à la sortie.)
  return true;
}
// Cases libres de sortie autour de l'emprise, de l'anneau le plus proche au plus lointain (IMMEUBLE.sortieMax), au milieu
// des côtés d'abord ; une case par unité tant qu'il y en a. Ordre fixe (aucun tirage au hasard). Fonction pure.
function casesSortie(b, n){
  const t = b.def.taille, l = [];
  for(let d = 1; d <= IMMEUBLE.sortieMax && l.length < n; d++){
    const cand = [];
    for(let r = b.r - d; r < b.r + t + d; r++) for(let c = b.c - d; c < b.c + t + d; c++){
      if(Math.max(b.c - c, c - (b.c + t - 1), b.r - r, r - (b.r + t - 1)) !== d || !libreC(c, r)) continue;
      const x = (c + .5)*TUILE, y = (r + .5)*TUILE;
      cand.push({x, y, k:Math.hypot(x - b.x, y - b.y)});
    }
    cand.sort((a, c) => a.k - c.k || a.y - c.y || a.x - c.x);
    for(const q of cand){ if(l.length >= n) break; l.push({x:q.x, y:q.y}); }
  }
  return l;
}
// Sortie de tous les occupants (bouton, ordinateur, élimination, effondrement) : chacun revient dans ents sur une case
// libre proche, sans ordre ; part (facultative) : part de ses PV du moment qu'il garde (effondrement). Rend la liste.
// Le bâtiment n'est pas changé ici (voir viderImmeuble et effondrerImmeuble).
function faireSortir(b, part){
  const l = b.occupants.splice(0), cases = casesSortie(b, l.length);
  l.forEach((u, k) => {
    const p = cases[k] || cases[cases.length - 1] || pointLibre(b.x, b.y + b.rayon + 20);
    u.dans = null;
    // Intouchable jusqu'à la fin de ce pas : l'effondrement arrive souvent au milieu d'une boucle sur ents (explosion de
    // zone) ; sans cela, la même explosion frappait les occupants à peine sortis (« personne ne meurt »).
    u.sortieT = temps;
    if(typeof part === 'number') u.pv = u.pv*part;
    u.x = p.x; u.y = p.y; u.angle = u.angleT = Math.atan2(p.y - b.y, p.x - b.x);
    u.ordre = null; u.cible = null; u.chemin = null; u.dest = null; u.repos = null; u.retourRepos = false;
    if(u.agresseur) u.agresseur = null;   // (1er décembre 2026, lot règles : agresseur de la riposte en route oublié)
    if(u.recharge < 0) u.recharge = 0;
    ents.push(u);
  });
  return l;
}
// Bouton « Faire sortir » (ordre « sortir ») et départs de l'ordinateur : l'immeuble vidé redevient neutre, PV gardés.
function viderImmeuble(b){
  const l = faireSortir(b);
  if(!b.ruine){ b.camp = 'N'; b.cible = null; b.rally = null; }
  return l;
}
// Camp éliminé (verifierEliminations) : ses occupants sortent sans dégât, ses immeubles redeviennent neutres.
// (1er décembre 2026, lot règles : hors mission, verifierEliminations fait ensuite mourir toutes les unités du camp,
// ces occupants ressortis compris ; voir REGLES.mortALElimination.)
function rendreImmeublesNeutres(camp){
  for(const b of ents) if(!b.mort && estImmeuble(b) && b.camp === camp && !b.ruine) viderImmeuble(b);
  // Ses unités en route pour entrer ne le feront pas (refusOccuper : camp éliminé) ; leur ordre tombe au pas suivant
  // (règle 1 allumée : elles meurent avant, au même contrôle).
}
// Tir des occupants, à chaque pas (majBatiment) : pour chacun, la logique d'une unité à l'arrêt (recharge, recherche
// de cible, tirer) avec sa propre arme, sa cadence et ses règles de cible (air / sol, portée minimale, préférences de
// rôle), la portée comptée depuis le bord du bâtiment (marge b.rayon). Recharge juste à pas irrégulier : le dépassement
// d'un pas est reporté sur le tir suivant (u.recharge += cadence) ; sans cible, la recharge s'arrête à 0 (pas de rafale
// accumulée pendant l'attente). Le coup part d'une fenêtre (bord du bâtiment, côté de la cible, à hauteur de l'étage de
// l'occupant : voir hauteurVisee), et l'auteur reste l'occupant (points, grades ; la riposte vise le bâtiment).
function tirOccupants(b, dt){
  for(let i = 0; i < b.occupants.length; i++){
    const u = b.occupants[i], D = u.def;
    u.recharge -= dt; u.scan -= dt; u.auraT -= dt;
    if(u.auraT <= 0){ u.auraT = 0.5; u.dansAura = dansAura(u); }
    if(u.cible){
      const d = distBord(u, u.cible) - b.rayon;
      if(!peutCibler(u, u.cible) || d > D.portee || (D.porteeMin && d < D.porteeMin)) u.cible = null;
    }
    if(!u.cible && u.scan <= 0){ u.scan = 0.3 + Math.random()*0.2; u.cible = chercherCible(u, D.portee, true, b.rayon); }
    if(!u.cible){ if(u.recharge < 0) u.recharge = 0; continue; }
    if(u.recharge > 0) continue;
    let cad = D.cadence;
    if(u.dansAura && camps[u.camp] && camps[u.camp].faction === 'karsk') cad *= 0.75;
    u.recharge += cad;
    const c = u.cible, ang = Math.atan2(c.y - b.y, c.x - b.x), r = b.rayon - 8;
    u.angle = u.angleT = ang;
    u.x = b.x + Math.cos(ang)*r; u.y = b.y + Math.sin(ang)*r;
    try { tirer(u, c); } finally { u.x = b.x; u.y = b.y; }
    b.tirT = temps; b.angleT = ang;   // rendu : dernier tir depuis l'immeuble
  }
}
// Effondrement (infliger, à 0 PV) : jamais par tuer, qui libérerait la grille. L'immeuble devient une ruine vivante,
// neutre, à 0 PV, bloquante ; ses occupants sortent à la moitié de leurs PV du moment (personne ne meurt) ; l'auteur est
// crédité comme pour une destruction (points de commandement IMMEUBLE.valeur, victoire et grade de l'unité, statistiques).
function effondrerImmeuble(b, auteur){
  if(b.ruine || b.mort) return;
  const ancien = b.camp;
  b.pv = 0; b.ruine = true; b.camp = 'N'; b.cible = null; b.rally = null;
  const sortis = faireSortir(b, IMMEUBLE.partPV);
  effetsDeMort(b);   // explosion, fumées, brûlure (mêmes effets qu'un bâtiment détruit)
  if(auteur && auteur.camp && auteur.camp !== ancien && camps[auteur.camp]){
    if(!auteur.galerie) camps[auteur.camp].points += IMMEUBLE.valeur/180;
    if(auteur.est === 'unite' && !auteur.mort){
      auteur.kills++;
      const r = auteur.kills >= 6 ? 2 : auteur.kills >= 2 ? 1 : 0;
      if(r > auteur.rang){ auteur.rang = r; notifier(auteur.camp, auteur.def.nom + ' promu(e) ' + (r === 1 ? 'vétéran.' : 'élite.'), 'succes'); }
    }
  }
  for(const v of CAMPS_JOUEURS){
    if(!camps[v] && v !== campJoueur) continue;
    if(ancien === v) statsDe(v).perdues++;
    else if(CAMPS_JOUEURS.includes(ancien) && equipeDe(ancien) !== equipeDe(v)) statsDe(v).detruites++;
  }
  const q = b.quartier ? ' (' + b.quartier + ')' : '';
  if(CAMPS_JOUEURS.includes(ancien))
    notifier(ancien, 'Notre immeuble s’est effondré' + q + ' : ' + sortis.length + ' occupant' + (sortis.length > 1 ? 's en sont sortis' : ' en est sorti') + ', blessé' + (sortis.length > 1 ? 's' : '') + '.', 'alerte');
  if(auteur && auteur.camp && auteur.camp !== ancien && CAMPS_JOUEURS.includes(auteur.camp))
    notifier(auteur.camp, 'Immeuble ennemi effondré' + q + ' : ses occupants sont dehors.', 'succes');
}
// Ligne d'occupants de la fiche (fonction pure) : « Occupants : n / 5 » puis leur type et leurs PV.
function ligneOccupantsImmeuble(b){
  if(b.ruine) return 'En ruine : plus jamais occupable';
  const l = b.occupants.map(u => u.def.nom + ' ' + Math.ceil(u.pv) + '/' + u.pvMax);
  return 'Occupants : ' + b.occupants.length + ' / ' + IMMEUBLE.places + (l.length ? ' — ' + l.join(', ') : '');
}

// ---------- Réparateurs (mécano, infirmier, atelier mobile, dépanneuse) ----------
// Jamais d'arme. Le fantassin (soigne 'infanterie') soigne l'infanterie et répare les bâtiments ; le
// véhicule (soigne 'vehicules') répare les véhicules, les drones, les hélicoptères et les bâtiments.
// Ni les avions (réparés à l'aéroport) ni le vaisseau-mère. Patients : son camp et ses alliés.
// Ordres compris : 'soigner' {cible} (clic droit sur un allié), 'aller', 'attaqueDeplacement' (il
// soigne en chemin les blessés proches, puis reprend sa route), 'chemin' (missions). Sans ordre : soin
// automatique du blessé le plus proche à moins de SOIN_AUTO px de son point de repos, puis retour.
// Champs tenus pour le rendu : u.repareT (instant du dernier soin, horloge temps), u.cibleSoin.
const SOIN_CONTACT = 40, SOIN_AUTO = 320, SOIN_EN_ROUTE = 200;
function peutSoigner(u, e){
  if(!e || e === u || e.mort || e.demo || e.pv >= e.pvMax - 0.5) return false;
  if(e.camp !== u.camp && !allies(u.camp, e.camp)) return false;
  // Immeubles (lot 4) : un occupant n'est plus soignable (hors de ents) ; une ruine jamais réparée ; l'ordinateur
  // n'envoie personne réparer un immeuble (règle 9). Champs absents ailleurs : sans effet sans immeuble.
  if(e.dans || e.ruine) return false;
  if(e.def.immeuble && camps[u.camp] && camps[u.camp].ia) return false;
  if(e.est === 'batiment') return !e.enCours && !e.def.neutre && !e.def.galerie && !e.def.extracteur;   // galerie de tir, extracteur : jamais réparés
  const D = e.def;
  if(D.avion || D.forme === 'vaisseauMere') return false;
  const fantassin = D.blindage === 'infanterie';
  return u.def.soigne === 'infanterie' ? fantassin : !fantassin;
}
// Motif de refus d'un ordre « soigner » (fonction pure) : texte à afficher quand la sélection compte des
// réparateurs mais qu'aucun ne peut soigner cet allié, null sinon (soin possible, cible ennemie,
// pas de réparateur, ou autre unité de la sélection qui sait le soigner).
function refusSoin(unites, cible){
  const rep = unites.filter(u => u.def.repare);
  if(!rep.length || !cible || cible.mort || cible.est !== 'unite') return null;
  if(cible.camp !== rep[0].camp && !allies(rep[0].camp, cible.camp)) return null;
  if(rep.some(u => peutSoigner(u, cible))) return null;
  if(rep.includes(cible) && rep.length === 1) return null;
  const D = cible.def;
  if(D.avion) return 'Les avions se réparent à l’aéroport, pas sur le terrain.';
  if(D.forme === 'vaisseauMere') return null;
  const fantassin = D.blindage === 'infanterie';
  const F = camps[rep[0].camp] && FACTIONS[camps[rep[0].camp].faction];
  const [repInf, repVeh] = (F && F.reparateurs) || ['mecano', 'atelier'];
  const nom = t => (UNITES[t] && UNITES[t].nom) || t;
  if(fantassin && rep.every(u => u.def.soigne !== 'infanterie'))
    return rep[0].def.nom + ' répare les véhicules, les hélicoptères et les bâtiments, pas l’infanterie : pour soigner un fantassin, il faut un ' + nom(repInf) + '.';
  if(!fantassin && rep.every(u => u.def.soigne === 'infanterie'))
    return rep[0].def.nom + ' soigne l’infanterie et répare les bâtiments, pas les véhicules : pour ' + D.nom + ', il faut ' + (repVeh === 'depanneuse' ? 'une ' : 'un ') + nom(repVeh) + '.';
  return null;
}
function patientProche(u, cx, cy, rayon){
  let best = null, bd = Infinity;
  for(const e of ents){
    if(!peutSoigner(u, e)) continue;
    const d = Math.hypot(e.x - cx, e.y - cy) - (e.rayon || 0);
    if(d > rayon) continue;
    // Les unités passent avant les bâtiments, et les plus entamées d'abord.
    const s = d + (e.est === 'batiment' ? 150 : 0) + 120*(e.pv/e.pvMax);
    if(s < bd){ bd = s; best = e; }
  }
  return best;
}
// Une étape de soin : approche du patient, puis PV rendus au contact. Vrai tant que le soin continue.
function soigner(u, e, dt){
  if(!peutSoigner(u, e)){ u.cibleSoin = null; return false; }
  u.cibleSoin = e;
  if(distBord(u, e) > SOIN_CONTACT){ allerVers(u, e.x, e.y, dt); return true; }
  u.chemin = null;
  const ang = Math.atan2(e.y - u.y, e.x - u.x);
  u.angle = tournerVers(u.angle, ang, dt*6); u.angleT = u.angle;
  const k = e.est === 'batiment' ? u.def.soinBat : u.def.soin;
  if(e.est !== 'batiment' || seulReparateur(u, e)) e.pv = Math.min(e.pvMax, e.pv + k*dt);
  u.repareT = temps; u.travaille = true;
  return e.pv < e.pvMax - 0.5;
}
function majReparateur(u, dt){
  const o = u.ordre;
  u.travaille = false;
  if(o) u.repos = null; else if(!u.repos) u.repos = {x:u.x, y:u.y};
  if(o && o.type === 'soigner'){
    if(!soigner(u, o.cible, dt)){ u.ordre = null; u.cibleSoin = null; }
    return;
  }
  // Soin en cours (automatique ou en route) : il continue tant que le patient en a besoin.
  if(u.cibleSoin && (!o || o.type === 'attaqueDeplacement')){
    if(soigner(u, u.cibleSoin, dt)) return;
    u.cibleSoin = null;
  }
  if((!o || o.type === 'attaqueDeplacement') && u.scan <= 0){
    u.scan = 0.4 + Math.random()*0.2;
    const p = !o ? patientProche(u, u.repos.x, u.repos.y, SOIN_AUTO) : patientProche(u, u.x, u.y, SOIN_EN_ROUTE);
    if(p){ u.cibleSoin = p; soigner(u, p, dt); return; }
  }
  if(o && o.type === 'chemin'){ suivreChemin(u, dt); return; }
  if(o && (o.type === 'aller' || o.type === 'attaqueDeplacement')){
    if(allerVers(u, o.x, o.y, dt)){ u.ordre = null; u.chemin = null; }
    return;
  }
  if(o){ u.ordre = null; return; }   // ordre inconnu (attaquer...) : oublié, il n'a pas d'arme
  // Retour au point de repos après un soin automatique.
  const d = Math.hypot(u.repos.x - u.x, u.repos.y - u.y);
  if(d > REPOS_TOLERANCE){ if(allerVers(u, u.repos.x, u.repos.y, dt)) u.chemin = null; }
}

// ---------- Collecteurs ----------
// Navette automatique : champ de minerai -> chargement progressif (def.chargement par seconde) -> dépôt
// ou QG le plus proche -> déchargement (def.dechargement s) -> retour au champ. Champ épuisé : le
// collecteur passe au champ le plus proche. Sans dépôt ni QG, il attend sur place, chargé, et repart dès
// qu'un dépôt existe. Sans ordre, il reprend la récolte de lui-même après COLLECTE_REPRISE s, sauf
// s'il a été garé par le bouton Arrêt (u.gare). Ordres compris : 'recolter' {noeud}, 'aller',
// 'attaqueDeplacement' (traité comme 'aller'), 'chemin' (missions).
const COLLECTE_DIST = 30, COLLECTE_DEPOT = 34, COLLECTE_REPRISE = 1.5, COLLECTE_MENACE = 420;
// Champ choisi : le plus proche, en évitant ceux qu'une défense ennemie tient sous son feu.
function champPour(u){
  let best = null, bs = Infinity;
  for(const n of noeuds){
    if(n.reste <= 0) continue;
    let s = dist(u, n);
    if(s - 900 >= bs) continue;
    // Ultra : champ signalé menacé par l'analyse (defendreUltra), évité un moment.
    // (estUltra : un camp passé d'Ultra à un autre niveau en cours de partie ne garde pas ces deux règles.)
    const SU = etatsIA[u.camp] && etatsIA[u.camp].ultra && estUltra(u.camp) ? etatsIA[u.camp].ultra : null;
    if(SU && SU.champsMenaces.has(n) && SU.champsMenaces.get(n) > temps) s += 900;
    // Ultra : un champ plus proche d'un bâtiment ennemi que du collecteur est un champ disputé, pris en dernier.
    if(SU && SU.analyse && Object.values(SU.analyse.ennemis).some(K => K.bats.some(b => dist(b, n) < dist(u, n)))) s += 500;
    if(ents.some(b => b.est === 'batiment' && !b.mort && b.def.arme && hostile(u.camp, b.camp) && dist(b, n) < COLLECTE_MENACE)) s += 900;
    if(s < bs){ bs = s; best = n; }
  }
  return best;
}
// Collecteurs qui ne se rentrent plus dedans (3 décembre 2026, ?v=58). Trois règles, toutes dans majCollecteur :
//  1. au champ, chacun réserve une place (o.pl) sur un anneau autour du minerai et la garde d'un voyage à l'autre ;
//  2. au dépôt, chacun réserve un quai (o.qd, o.qx, o.qy) le long des murs, rendu après le déchargement ;
//  3. en route, un collecteur qui en voit un autre devant lui s'écarte (à droite si l'autre vient en face).
// Aucun tirage au sort : à égalité, l'ordre des places décide. REGLES_COLLECTE.places = false rend l'ancienne
// conduite (essais de comparaison seulement).
const REGLES_COLLECTE = {places:true, arrivee:6, patience:2.5, vue:80, couloir:36, halte:38};
function ordreRecolte(n){ return {type:'recolter', noeud:n, ox:(Math.random()-.5)*44, oy:(Math.random()-.5)*44, retour:false, decharge:0,
  pl:0, pt:0, sur:false, qd:0, qx:0, qy:0, qt:0}; }
// Places autour d'un champ : six sur un premier anneau (42 px du centre, dans l'ancienne zone de chargement),
// huit sur un second (84 px) qui ne sert que si le premier est plein. Fonction pure.
function placesChamp(n){
  const L = [];
  for(let i = 0; i < 6; i++){ const a = i*Math.PI/3; L.push({x:n.x + Math.cos(a)*42, y:n.y + Math.sin(a)*42, rang:0}); }
  for(let i = 0; i < 8; i++){ const a = (i + .5)*Math.PI/4; L.push({x:n.x + Math.cos(a)*84, y:n.y + Math.sin(a)*84, rang:1}); }
  return L;
}
// Quais d'un dépôt : le long des quatre murs, à 22 px du mur, espacés d'au moins 38 px. Fonction pure.
function quaisDepot(d){
  const h = d.def.taille*TUILE/2, k = Math.max(1, Math.floor(2*h/38)), pas = 2*h/k, e = h + 22, L = [];
  for(let i = 0; i < k; i++){
    const t = -h + pas*(i + .5);
    L.push({x:d.x + t, y:d.y + e, rang:0}, {x:d.x + t, y:d.y - e, rang:0}, {x:d.x + e, y:d.y + t, rang:0}, {x:d.x - e, y:d.y + t, rang:0});
  }
  return L;
}
// La place libre la plus proche de l'unité ; -1 s'il n'y en a aucune. Le second anneau coûte 200 px de plus, et une
// place collée à une place déjà prise 60 px de plus : tant qu'il reste de la place, on en laisse une vide entre deux.
function choisirPlace(u, L, prise){
  const P = L.map((q, i) => prise(i));
  let best = -1, bs = Infinity;
  for(let i = 0; i < L.length; i++){
    const q = L[i];
    if(P[i] || !libre(q.x, q.y)) continue;
    let sc = Math.hypot(q.x - u.x, q.y - u.y) + q.rang*200;
    for(let j = 0; j < L.length; j++) if(P[j] && Math.hypot(L[j].x - q.x, L[j].y - q.y) < 50){ sc += 60; break; }
    if(sc < bs){ bs = sc; best = i; }
  }
  return best;
}
// Tour du champ : pour gagner une place de l'autre côté du minerai (ou en repartir), le collecteur ne coupe pas à
// travers les places des autres : il suit un cercle de 100 px autour du champ, par pas de 40 degrés, puis va droit
// quand sa destination est à peu près dans son axe. Rend le point à viser (la destination elle-même s'il n'y a pas
// de détour à faire, ou si le détour passe par une case interdite). Fonction pure, à libre() près.
function contournerChamp(u, n, tx, ty){
  const du = Math.hypot(u.x - n.x, u.y - n.y);
  if(du > 220 || du < 1) return null;
  const au = Math.atan2(u.y - n.y, u.x - n.x), at = Math.atan2(ty - n.y, tx - n.x);
  let diff = at - au; while(diff > Math.PI) diff -= 2*Math.PI; while(diff < -Math.PI) diff += 2*Math.PI;
  const pas = 40*Math.PI/180;
  if(Math.abs(diff) <= pas) return null;
  const a = au + (diff > 0 ? pas : -pas), x = n.x + Math.cos(a)*100, y = n.y + Math.sin(a)*100;
  return libre(x, y) ? {x, y} : null;
}
// Un pas de route d'un collecteur vers (tx, ty) : il s'écarte d'abord des autres collecteurs, et s'arrête un
// instant plutôt que d'en heurter un qui est juste devant lui. Rend ce que rend allerVers.
function avancerCollecteur(u, tx, ty, dt){
  // Jamais d'attente sans fin : au-delà de 3 s d'arrêt cumulé (u.halteT), il avance quand même.
  if(esquiverCollecteurs(u, tx, ty, dt) && (u.halteT || 0) < 3){ u.halteT = (u.halteT || 0) + dt; return false; }
  u.halteT = Math.max(0, (u.halteT || 0) - dt);
  return allerVers(u, tx, ty, dt);
}
// Écart latéral d'un collecteur en route, pour ne pas toucher un autre collecteur vu devant lui (tx, ty : sa
// destination). Près de sa destination il ne s'écarte plus : sa place lui est réservée. Rend true s'il doit
// laisser passer : un autre collecteur est juste devant lui, au travail, ou prioritaire (le plus petit numéro
// passe ; l'autre attend en continuant de se décaler). Deux collecteurs ne s'attendent donc jamais l'un l'autre.
function esquiverCollecteurs(u, tx, ty, dt){
  if(!REGLES_COLLECTE.places) return false;
  if(Math.hypot(tx - u.x, ty - u.y) < 36) return false;
  let halte = false;
  const p = u.chemin && u.chemin.length ? u.chemin[0] : {x:tx, y:ty};
  let hx = p.x - u.x, hy = p.y - u.y; const hd = Math.hypot(hx, hy);
  if(hd < 1) return false;
  hx /= hd; hy /= hd;
  const rx = -hy, ry = hx;                       // la droite du collecteur (y vers le bas)
  let somme = 0;
  for(let i = 0; i < ents.length; i++){
    const c = ents[i];
    if(c === u || c.est !== 'unite' || !c.def.collecteur || c.mort) continue;
    const dx = c.x - u.x, dy = c.y - u.y;
    if(Math.abs(dx) > REGLES_COLLECTE.vue || Math.abs(dy) > REGLES_COLLECTE.vue) continue;
    const d = Math.hypot(dx, dy);
    if(d >= REGLES_COLLECTE.vue || d < 0.01) continue;
    if(dx*hx + dy*hy <= 0) continue;             // derrière : rien
    const cote = dx*rx + dy*ry;                  // > 0 : l'autre est à droite
    if(Math.abs(cote) >= REGLES_COLLECTE.couloir) continue;
    const poids = Math.min(1, (REGLES_COLLECTE.vue - d)/36);
    let enFace = false, roule = false;
    if(c.chemin && c.chemin.length && !c.travaille){
      const q = c.chemin[0], cx = q.x - c.x, cy = q.y - c.y;
      enFace = cx*hx + cy*hy < 0; roule = true;
    }
    if(d < REGLES_COLLECTE.halte && Math.abs(cote) < 30 && (c.travaille || c.id < u.id)) halte = true;
    // En face : chacun serre à droite. Sinon (arrêté, ou dans le même sens) : du côté opposé à l'autre.
    somme += poids * (enFace ? 1 : cote > 0 ? -1 : cote < 0 ? 1 : (u.id < c.id ? 1 : -1));
  }
  if(!somme) return halte;
  const v = u.def.vitesse*dt*0.9*Math.max(-1, Math.min(1, somme));
  const nx = u.x + rx*v, ny = u.y + ry*v;
  if(libre(nx, ny)){ u.x = nx; u.y = ny; }
  return halte;
}
function majCollecteur(u, dt){
  const D = u.def;
  let o = u.ordre;
  u.travaille = false; u.attenteDepot = false;
  if(o && (o.type === 'aller' || o.type === 'attaqueDeplacement')){
    if(avancerCollecteur(u, o.x, o.y, dt)){ u.ordre = null; u.chemin = null; u.inactifT = 0; }
    return;
  }
  if(o && o.type === 'chemin'){ suivreChemin(u, dt); return; }
  if(o && o.type !== 'recolter'){ u.ordre = o = null; }
  if(!o){
    if(u.gare) return;
    u.inactifT = (u.inactifT || 0) + dt;
    if(u.inactifT < COLLECTE_REPRISE) return;
    u.inactifT = 0;
    const n = champPour(u);
    if(!n && !(u.charge > 0)) return;          // plus aucun champ : il attend
    u.ordre = o = ordreRecolte(n);
    if(u.charge > 0) o.retour = true;
  }
  // Retour au dépôt : plein, ou chargé sans plus aucun champ.
  if(u.charge >= D.capacite - 1e-6) o.retour = true;
  if(!o.retour && (!o.noeud || o.noeud.reste <= 0)){
    const n = champPour(u);
    if(n){ Object.assign(o, ordreRecolte(n)); }
    else if(u.charge > 0) o.retour = true;
    else { u.ordre = null; u.chemin = null; return; }
  }
  if(o.retour){
    const d = depotProche(u);
    if(!d){ u.chemin = null; u.attenteDepot = true; return; }   // comportement sûr : il attend un dépôt
    if(!REGLES_COLLECTE.places){
      if(distBord(u, d) > COLLECTE_DEPOT){ allerVers(u, d.x, d.y, dt); o.decharge = 0; return; }
    } else {
      // Quai réservé : choisi une fois par voyage (ou si le dépôt a changé), rendu après le déchargement.
      if(o.qd !== d.id){
        const L = quaisDepot(d);
        const i = choisirPlace(u, L, k => ents.some(c => c !== u && c.est === 'unite' && c.def.collecteur && !c.mort && c.ordre
          && c.ordre.type === 'recolter' && c.ordre.retour && c.ordre.qd === d.id && c.ordre.qx === L[k].x && c.ordre.qy === L[k].y));
        o.qd = d.id; o.qt = 0; o.pt = 0; o.sur = false;
        if(i >= 0){ o.qx = L[i].x; o.qy = L[i].y; } else { o.qx = d.x; o.qy = d.y; }
      }
      const pres = distBord(u, d) <= COLLECTE_DEPOT;
      if(pres) o.qt += dt;
      // Arrivé : sur son quai ; ou déjà en train de décharger ; ou près du dépôt depuis trop longtemps (quai inaccessible).
      const arrive = Math.hypot(o.qx - u.x, o.qy - u.y) <= REGLES_COLLECTE.arrivee
        || (pres && (o.decharge > 0 || o.qt >= REGLES_COLLECTE.patience));
      if(!arrive){
        // En quittant le champ, il en fait le tour plutôt que de couper à travers les places des autres.
        const k = o.noeud && dist(u, o.noeud) < 100 ? contournerChamp(u, o.noeud, o.qx, o.qy) : null;
        if(k){ u.repath = Math.min(u.repath, 0.4); avancerCollecteur(u, k.x, k.y, dt); }
        else avancerCollecteur(u, o.qx, o.qy, dt);
        o.decharge = 0; return;
      }
    }
    u.chemin = null; u.travaille = true;
    o.decharge += dt;
    if(o.decharge < D.dechargement) return;
    const mult = camps[u.camp] && camps[u.camp].ia ? etatIA(u.camp).revenu : 1;   // bonus de difficulté des ordinateurs
    const gain = Math.round(u.charge * mult);
    if(camps[u.camp]) camps[u.camp].reserves += gain;
    if(u.camp === campJoueur) MS.recolte += gain;
    u.charge = 0; o.retour = false; o.decharge = 0; o.qd = 0; o.qt = 0;
    return;
  }
  const n = o.noeud;
  if(!REGLES_COLLECTE.places){
    const tx = n.x + o.ox, ty = n.y + o.oy;
    if(dist(u, n) > COLLECTE_DIST + 14 && Math.hypot(tx - u.x, ty - u.y) > 10){ allerVers(u, tx, ty, dt); return; }
  } else {
    o.qd = 0;
    // Place réservée autour du champ : choisie une fois, gardée d'un voyage à l'autre.
    if(!o.pl){
      const L = placesChamp(n);
      const i = choisirPlace(u, L, k => ents.some(c => c !== u && c.est === 'unite' && c.def.collecteur && !c.mort && c.ordre
        && c.ordre.type === 'recolter' && c.ordre.noeud === n && c.ordre.pl === k + 1));
      if(i >= 0){ o.pl = i + 1; o.ox = L[i].x - n.x; o.oy = L[i].y - n.y; } else o.pl = -1;
      o.pt = 0; o.sur = false;
    }
    const tx = n.x + o.ox, ty = n.y + o.oy, dz = Math.hypot(tx - u.x, ty - u.y);
    const zone = dist(u, n) <= COLLECTE_DIST + 14 || dz <= 20;
    if(o.sur && dz > 16) o.sur = false;
    if(!o.sur){
      if(zone) o.pt += dt;
      // Arrivé : sur sa place ; ou dans la zone depuis trop longtemps (place inaccessible, ou aucune place libre).
      if(dz <= REGLES_COLLECTE.arrivee || (zone && (o.pl < 0 || o.pt >= REGLES_COLLECTE.patience))) o.sur = true;
      else {
        const k = contournerChamp(u, n, tx, ty);
        if(k){ u.repath = Math.min(u.repath, 0.4); avancerCollecteur(u, k.x, k.y, dt); }
        else avancerCollecteur(u, tx, ty, dt);
        return;
      }
    }
  }
  u.chemin = null; u.travaille = true;
  const q = Math.min(D.chargement*dt, D.capacite - u.charge, n.reste);
  n.reste = Math.max(0, n.reste - q); u.charge += q; u.recolteT = temps;
}
function majBatiment(b, dt){
  if(b.enCours) return;
  if(b.gal) majGalerie(b, dt);   // galerie de tir (novembre 2026) : fabrication et cycle de tir
  if(b.para) majParasol(b, dt);  // Batterie Parasol (19 novembre 2026) : fabrication des munitions
  if(b.sat) majLanceur(b, dt);   // lanceur de satellites (décembre 2026) : préparation des satellites
  if(b.def.arme) majDefense(b, dt);
  if(b.occupants && b.occupants.length) tirOccupants(b, dt);   // immeuble occupé (28 novembre 2026, lot 4)
  if(!b.file.length) return;
  const type = b.file[0], D = UNITES[type];
  // b.blocage : motif de la suspension ('effectif' ou 'places'), pour le texte du panneau.
  if(population[b.camp] >= popMax){ b.bloque = true; b.blocage = 'effectif'; return; }
  if(D.avion && placeLibre(b) < 0){ b.bloque = true; b.blocage = 'places'; return; }
  b.bloque = false;
  b.prodT += dt;
  if(b.prodT < D.temps) return;
  b.prodT = 0; b.file.shift();
  if(D.avion){
    // L'avion sort du hangar sur une place libre ; un point de ralliement devient son point d'attente.
    const u = creerUnite(type, b.camp, b.x, b.y);
    stationnerAvion(u, b, placeLibre(b));
    population[b.camp]++;
    if(b.rally) u.ordre = {type:'aller', x:b.rally.x, y:b.rally.y};
    notifier(b.camp, D.nom + ' prêt à l’aéroport.', 'succes');
    return;
  }
  const p = D.aerien ? {x:b.x, y:b.y+b.rayon+10} : positionSortie(b);
  const u = creerUnite(type, b.camp, p.x, p.y);
  population[b.camp]++;
  if(D.forme === 'helico') u.heliport = b;
  if(D.collecteur){
    // Collecteur : vers le champ du point de ralliement s'il y en a un, sinon le plus proche.
    const n = b.rally ? noeuds.find(k => k.reste > 0 && Math.hypot(k.x-b.rally.x, k.y-b.rally.y) < k.rayon + 20) : null;
    const c = n || champPour(u);
    if(c) u.ordre = ordreRecolte(c);
    notifier(b.camp, 'Collecteur prêt : il part récolter.', 'succes');
  } else if(D.ouvrier){
    if(b.rally) u.ordre = {type:'aller', x:b.rally.x, y:b.rally.y};
  } else if(b.rally){
    u.ordre = {type:'attaqueDeplacement', x:b.rally.x + (Math.random()-.5)*40, y:b.rally.y + (Math.random()-.5)*40};
  } else {
    u.ordre = {type:'aller', x:p.x + (Math.random()-.5)*60, y:p.y + 30 + Math.random()*30};
  }
}
// Défense fixe : acquiert et tire comme une unité immobile (b.angleT, b.tirT pour le rendu).
function majDefense(b, dt){
  const D = b.def;
  b.recharge -= dt; b.scan -= dt; b.auraT -= dt;
  if(b.auraT <= 0){ b.auraT = 0.5; b.dansAura = dansAura(b); }
  if(b.cible && (b.cible.mort || !peutCibler(b, b.cible) || distBord(b, b.cible) > D.portee)) b.cible = null;
  if(!b.cible && b.scan <= 0){ b.scan = 0.3 + Math.random()*0.2; b.cible = chercherCible(b, D.portee); }
  if(!b.cible) return;
  const c = b.cible, ang = Math.atan2(c.y-b.y, c.x-b.x);
  b.angleT = tournerVers(b.angleT, ang, dt*4);
  if(b.recharge <= 0 && Math.abs(diffAngle(b.angleT, ang)) < 0.25){
    let cad = armeContre(b, c).cadence;
    if(b.dansAura && camps[b.camp] && camps[b.camp].faction === 'karsk') cad *= 0.75;
    b.recharge = cad;
    tirer(b, c);
  }
}

// ---------- Aviation ----------
// Modèle de vol volontairement simple : en vol, un avion avance toujours (jamais de surplace) et
// tourne à taux limité (def.virage, rad/s). Champs tenus sur chaque avion et lus par le rendu 3D :
//   u.alt (0 au sol, ALT_CROISIERE en vol), u.auSol (vrai quand il est stationné ou se réarme),
//   u.vit (vitesse courante, px/s), u.angle (cap), u.tirT (instant du dernier tir).
// Autres champs : u.phase, u.base (son aéroport, ou null), u.place (0 à 2), u.munitions,
//   u.attente ({x, y} : point d'attente ; null = il rentre se poser quand il n'a plus rien à faire).
// Phases (u.phase) :
//   'sol'        stationné sur sa place : réarmement, réparation ; il décolle s'il a un ordre ou un
//                point d'attente, une fois réarmé ;
//   'sortie'     roule de sa place au seuil de piste ;
//   'decollage'  accélère sur la piste, puis monte dans l'axe ;
//   'vol'        vol libre : ordres, passes d'attaque, cercle autour du point d'attente ;
//   'approche'   rejoint l'entrée de l'axe de piste ;
//   'finale'     descend le long de l'axe jusqu'au seuil ;
//   'roulage'    freine sur la piste ;
//   'rangement'  roule jusqu'à sa place et se tourne nez au sud.
// Ordres compris (u.ordre) : 'aller' (nouveau point d'attente), 'attaqueDeplacement' (point d'attente
// offensif : il engage tout ce qu'il repère autour), 'attaquer' (passes sur la cible, reprises après
// chaque réarmement tant qu'elle vit), 'rentrer' (retour à l'aéroport ; il y reste), 'chemin' (missions).
const PLACES_AEROPORT = [{x:-55, y:-15}, {x:-15, y:-15}, {x:25, y:-15}];   // décalages / centre, nez au sud
const PISTE_Y = 52;          // axe de la piste, d'est en ouest (décalage y par rapport au centre)
const PISTE_SEUIL = 66;      // toucher des roues et départ de la course (décalage x, du côté d'où l'on vient)
const PISTE_ENVOL = 80;      // course au sol avant de quitter la piste (px)
const TAXI = 70, ACCEL_PISTE = 260, FREINAGE = 200, ACCEL_VOL = 150, MONTEE = 70, DESCENTE_MAX = 90;
const APPROCHE_DIST = 430;   // entrée de l'axe de piste : distance au seuil (px)
const FINALE_PENTE = 380;    // la descente occupe les derniers px avant le seuil
const REARMEMENT = 6;        // secondes au sol pour refaire le plein de munitions
const REPARATION_SOL = 10;   // PV rendus par seconde à un avion stationné
const PISTE_DELAI_DECOLLAGE = 2.6, PISTE_DELAI_ATTERRISSAGE = 4;   // espacement des mouvements sur une piste (s)
const VITESSE_MISSILE = 640, GUIDAGE_BOMBE = 110;   // px/s
const LAISSE_AVION = 700;    // un avion en attente n'engage pas au-delà de cette distance de son point d'attente
const MARGE_CARTE_VOL = 260; // un avion sorti de la carte de plus de cette marge fait demi-tour

function avionsDe(b){ const l = []; for(const u of ents) if(!u.mort && u.base === b) l.push(u); return l; }
// Places d'avions prises : avions présents + avions en file (les hélicoptères en file ne comptent pas).
function aeroportPlein(b){ return avionsDe(b).length + b.file.filter(t => UNITES[t] && UNITES[t].avion).length >= PLACES_AEROPORT.length; }
// Hélicoptères : HELICOS_PAR_AEROPORT au plus par aéroport, présents (u.heliport) + en file.
const HELICOS_PAR_AEROPORT = 4;
function helicosDe(b){ let n = 0; for(const u of ents) if(!u.mort && u.heliport === b) n++; return n; }
function helicosPlein(b){ return helicosDe(b) + b.file.filter(t => UNITES[t] && UNITES[t].forme === 'helico').length >= HELICOS_PAR_AEROPORT; }
// Première place de stationnement libre de l'aéroport (0 à 2), ou -1.
function placeLibre(b){
  let prises = 0;
  for(const u of ents) if(!u.mort && u.base === b && u.place >= 0) prises |= 1 << u.place;
  for(let i=0; i<PLACES_AEROPORT.length; i++) if(!(prises & (1 << i))) return i;
  return -1;
}
// Pose un avion sur une place de l'aéroport b, armé et prêt à partir (production, vitrine, missions).
function stationnerAvion(u, b, place){
  u.base = b; u.place = place >= 0 ? place : 0;
  const p = PLACES_AEROPORT[u.place];
  u.x = b.x + p.x; u.y = b.y + p.y; u.angle = u.angleT = Math.PI/2;
  u.alt = 0; u.vit = 0; u.auSol = true; u.phase = 'sol';
  u.attente = null; u.cible = null; u.passe = null;
  u.munitions = u.def.munitions; u.rearmeT = 0; u.pretT = temps;
  return u;
}
// Aéroport d'un avion : le sien ; sinon le plus proche de son camp qui a une place libre, qu'il
// adopte. null s'il n'y en a aucun : l'avion reste en l'air et cherche de nouveau chaque seconde.
function baseAvion(u){
  if(u.base && !u.base.mort) return u.base;
  u.base = null; u.place = -1;
  if(temps < u.rechercheT) return null;
  u.rechercheT = temps + 1;
  let best = null, bd = Infinity;
  for(const b of ents){
    if(b.est !== 'batiment' || !b.def.aeroport || b.camp !== u.camp || b.mort || b.enCours) continue;
    if(aeroportPlein(b)) continue;
    const d = dist(u, b);
    if(d < bd){ bd = d; best = b; }
  }
  if(best){ u.base = best; u.place = placeLibre(best); }
  return best;
}
// Vol : tourne vers le cap voulu (taux de virage limité) et avance toujours.
// kv : fraction de la vitesse maximale visée. sansRappel : pas de demi-tour hors carte (approche).
function volVers(u, cap, dt, kv, sansRappel){
  const D = u.def;
  if(!sansRappel && (u.x < -MARGE_CARTE_VOL || u.y < -MARGE_CARTE_VOL || u.x > LARG + MARGE_CARTE_VOL || u.y > HAUT + MARGE_CARTE_VOL))
    cap = Math.atan2(HAUT/2 - u.y, LARG/2 - u.x);
  u.angle = tournerVers(u.angle, cap, D.virage*dt);
  const dv = D.vitesse*kv - u.vit;
  u.vit = Math.max(90, u.vit + Math.max(-ACCEL_VOL*dt, Math.min(ACCEL_VOL*dt, dv)));
  u.x += Math.cos(u.angle)*u.vit*dt; u.y += Math.sin(u.angle)*u.vit*dt;
}
// Cercle de rayon R autour de (px, py), parcouru dans le sens donné (+1 ou -1) à la fraction kv de
// la vitesse maximale. De loin, l'avion vient droit sur le centre ; de près, il suit la tangente,
// corrigée vers l'intérieur ou l'extérieur selon son écart au cercle.
function orbiter(u, px, py, dt, R, sens, kv, sansRappel){
  const dx = u.x - px, dy = u.y - py, d = Math.hypot(dx, dy);
  if(d > R*2.2){ volVers(u, Math.atan2(-dy, -dx), dt, 1, sansRappel); return; }
  const ecart = Math.max(-1, Math.min(1, 1.5*(d - R)/R));
  volVers(u, Math.atan2(dy, dx) + sens*(Math.PI/2 + ecart), dt, kv, sansRappel);
}
// Rayons des cercles : 1,3 fois le rayon de virage à la vitesse du cercle (attente : 70 % de la
// vitesse maximale ; approche : 60 %), pour que l'avion tienne le cercle sans forcer.
function rayonOrbite(u){ return Math.max(150, 1.3*0.7*u.def.vitesse/u.def.virage); }
function rayonApproche(u){ return Math.max(130, 1.3*0.6*u.def.vitesse/u.def.virage); }
function attendre(u, dt){ orbiter(u, u.attente.x, u.attente.y, dt, rayonOrbite(u), u.sensOrbite || 1, 0.7); }
// Cible qu'un avion en attente engage de lui-même : la mieux placée dans son rayon de détection,
// à moins de LAISSE_AVION px de son point d'attente. offensif (attaque-déplacement) : tout ce qu'il
// peut viser ; sinon un chasseur ne s'occupe que du ciel et personne ne s'en prend aux bâtiments désarmés.
function chercherCibleAvion(u, offensif){
  const D = u.def, A = u.attente;
  let best = null, bs = Infinity;
  for(const e of ents){
    if(!peutCibler(u, e)) continue;
    if(estExtracteur(e)) continue;   // jamais de lui-même (voir chercherCible)
    const vole = enVol(e);
    // (Immeuble occupé, lot 4 : il tire, il compte comme une défense armée ; visé d'office comme elle.)
    if(!offensif && ((!vole && D.chasse) || (e.est === 'batiment' && !e.def.arme && !(e.occupants && e.occupants.length)))) continue;
    // Chasseur en attaque-déplacement : au sol, seulement une proie que son canon blesse vraiment
    // (efficacité d'au moins 0,5), jamais un bâtiment ni une unité qui tire en l'air (il y laissait
    // ses avions sans rien tuer). Un ordre « attaquer » explicite du joueur ne passe pas par ici.
    if(!vole && D.chasse && (e.est === 'batiment' || (e.def.arme && e.def.air) || !D.armeSol || efficacite(D.armeSol.arme, e) < 0.5)) continue;
    const d = Math.hypot(e.x-u.x, e.y-u.y);
    if(d > D.detection) continue;
    if(A && Math.hypot(e.x-A.x, e.y-A.y) > LAISSE_AVION) continue;
    let score = d;
    if(vole) score -= 400;                                           // le ciel d'abord
    else if(e.est === 'batiment') score += 120;
    else if(D.armeSol && D.armeSol.arme === 'bombe' && e.def.blindage === 'infanterie') score += 220;   // une bombe vaut mieux qu'un fantassin
    if(score < bs){ bs = score; best = e; }
  }
  return best;
}
// Tir d'un avion avec l'arme A (def.armeAir ou def.armeSol) : missile, bombe ou canon de bord.
// Seules les armes à munitions comptées (missiles, bombes) décrémentent u.munitions : le canon de bord
// (canonAir) tire sans compter et ne vide pas la réserve de missiles.
function tirerAvion(u, c, A, d){
  u.tirT = temps; u.recharge = A.cadence; u.poursuiteT = 0;
  if(A.arme === 'missileAir' || A.arme === 'bombe') u.munitions--;
  const deg = A.degats * (1 + 0.2*(u.rang || 0));
  const h1 = Math.max(4, u.alt - 3);
  if(A.arme === 'missileAir'){
    lancerProjectile({genre:'missileAir', arme:A.arme, sx:u.x, sy:u.y, tx:c.x, ty:c.y, h1, h2:hauteurVisee(c), t:0,
      duree:Math.max(0.25, d/VITESSE_MISSILE), degats:deg, zone:0, camp:u.camp, auteur:u, cible:c});
  } else if(A.arme === 'bombe'){
    lancerProjectile({genre:'bombe', arme:A.arme, sx:u.x, sy:u.y, tx:c.x, ty:c.y, h1, h2:0, t:0,
      duree:Math.max(0.6, d/Math.max(120, u.vit)), degats:deg, zone:A.zone || 50, camp:u.camp, auteur:u, cible:c});
  } else {
    infliger(c, deg * efficacite(A.arme, c), u);
    const lg = LONG_CANON[u.type] || 12, ex = u.x + Math.cos(u.angle)*lg, ey = u.y + Math.sin(u.angle)*lg;
    effet('trait', {x1:ex, y1:ey, h1, x2:c.x, y2:c.y, h2:hauteurVisee(c), duree:0.07, couleur:'#fff1a8', largeur:1.5, arme:'balle'});
    effet('eclair', {x:ex, y:ey, h:h1, duree:0.06, arme:'balle'});
  }
}
// Passe d'attaque : l'avion fonce sur la cible, tire dès qu'elle est à portée et dans l'axe, la
// dépasse, dégage tout droit, puis revient pour la passe suivante.
function passeAttaque(u, c, dt){
  const D = u.def, vole = enVol(c), A = vole ? D.armeAir : D.armeSol;
  if(!A){ u.cible = null; return; }
  // Cible immense (vaisseau-mère) : distances comptées depuis sa coque, pour tirer à portée réelle et
  // dégager avant de survoler sa défense rapprochée (sinon l'avion fonçait jusqu'à son centre).
  const dx = c.x - u.x, dy = c.y - u.y, cap = Math.atan2(dy, dx);
  const d = Math.max(1, Math.hypot(dx, dy) - ((c.rayon || 0) > 60 ? c.rayon*0.8 : 0));
  u.angleT = cap;
  if(u.passe === 'degagement'){
    u.passeT -= dt;
    if(u.passeT > 0 && d < u.degage){ volVers(u, u.angle, dt, 1); return; }
    u.passe = null;
  }
  volVers(u, cap, dt, 1);
  const ecart = Math.abs(diffAngle(u.angle, cap)), virage = D.vitesse/D.virage;
  if(d <= A.portee && ecart < (A.cone || 0.3) && u.recharge <= 0 && u.munitions > 0) tirerAvion(u, c, A, d);
  u.poursuiteT += dt;
  // Fin de passe : cible dépassée, ou coincée à l'intérieur de son cercle de virage (il lui tournerait
  // autour sans jamais l'avoir dans l'axe) ; une poursuite qui s'éternise est rompue de la même façon.
  const depassee = d < ((c.rayon || 0) > 60 ? 170 : vole ? 70 : 45), coincee = d < virage*2 && ecart > 1.1, longue = vole && u.poursuiteT > 6 + (u.id % 5)*0.6;
  if(depassee || coincee || longue){
    u.passe = 'degagement'; u.poursuiteT = 0;
    u.degage = vole ? virage*2.4 : A.portee + virage*1.25;
    u.passeT = vole ? 1.2 + Math.random()*1.2 : 5;
  }
}
// Stationné : réarmement, réparation, puis décollage dès qu'il a une raison de voler.
function avionAuSol(u, dt){
  const D = u.def, b = u.base;
  if(!b){ u.phase = 'vol'; u.auSol = false; return; }   // filet : jamais d'avion posé sans aéroport
  u.auSol = true; u.alt = 0; u.vit = 0; u.cible = null; u.passe = null;
  u.angle = tournerVers(u.angle, Math.PI/2, dt*3);
  if(u.pv < u.pvMax) u.pv = Math.min(u.pvMax, u.pv + REPARATION_SOL*dt);
  if(u.munitions < D.munitions){
    u.rearmeT -= dt;
    if(u.rearmeT > 0) return;
    u.munitions = D.munitions; u.pretT = temps;
  }
  let o = u.ordre;
  if(o && (o.type === 'rentrer' || (o.type === 'attaquer' && (o.cible.mort || !peutCibler(u, o.cible))))) u.ordre = o = null;
  const but = o ? (o.type === 'attaquer' ? o.cible : o.type === 'chemin' ? o.points[o.i] : o) : u.attente;
  if(!o && u.pv < u.pvMax*0.66) return;   // sans ordre, il ne repart qu'aux deux tiers de ses PV
  if(!but || !isFinite(but.x) || temps < (b.pisteT || 0)) return;
  // Départ, face au côté où se trouve sa destination ; un seul mouvement à la fois sur la piste.
  b.pisteT = temps + PISTE_DELAI_DECOLLAGE;
  u.sensPiste = but.x >= b.x ? 1 : -1;
  u.phase = 'sortie'; u.auSol = false;
}
function avionDecolle(u, dt){
  const D = u.def, b = u.base, s = u.sensPiste || 1;
  if(!b){ u.phase = 'vol'; return; }
  const cap = s > 0 ? 0 : Math.PI, xSeuil = b.x - s*PISTE_SEUIL, yAxe = b.y + PISTE_Y;
  if(u.phase === 'sortie'){
    const dx = xSeuil - u.x, dy = yAxe - u.y, d = Math.hypot(dx, dy);
    if(d > 2){
      u.vit = TAXI;
      u.angle = tournerVers(u.angle, Math.atan2(dy, dx), dt*5);
      const v = Math.min(d, TAXI*dt); u.x += dx/d*v; u.y += dy/d*v;
    } else {
      u.x = xSeuil; u.y = yAxe; u.vit = 0;
      u.angle = tournerVers(u.angle, cap, dt*4);
      if(Math.abs(diffAngle(u.angle, cap)) < 0.03){ u.angle = cap; u.phase = 'decollage'; }
    }
    return;
  }
  // Course sur la piste, puis montée dans l'axe ; le vol libre commence une fois la piste dégagée.
  u.vit = Math.min(D.vitesse, u.vit + ACCEL_PISTE*dt);
  u.x += s*u.vit*dt;
  if((u.x - xSeuil)*s > PISTE_ENVOL) u.alt = Math.min(ALT_CROISIERE, u.alt + MONTEE*dt);
  if(u.alt >= 28) u.phase = 'vol';
}
// Début d'approche. Sens d'atterrissage (u.sensPiste) : face à l'est (+1) quand l'avion arrive par
// l'ouest, et inversement. L'avion rejoint ensuite un cercle d'approche tangent à l'axe de piste au
// point d'entrée (à APPROCHE_DIST px du seuil), du côté de l'axe où il se trouve (u.coteApproche :
// +1 au sud, -1 au nord) : il en sort aligné sur la piste. Si la piste est prise, il refait un tour.
function engagerApproche(u, b){
  let s = u.x <= b.x ? 1 : -1;
  const xEntree = b.x - s*(PISTE_SEUIL + APPROCHE_DIST);
  if(xEntree < 0 || xEntree > LARG) s = -s;            // l'entrée de l'axe reste au-dessus de la carte
  u.sensPiste = s; u.coteApproche = u.y >= b.y + PISTE_Y ? 1 : -1;
  u.phase = 'approche'; u.cible = null; u.passe = null;
}
function avionSePose(u, dt){
  const D = u.def, b = u.base;
  if(!b){ u.phase = 'vol'; u.place = -1; return; }      // aéroport détruit pendant l'approche
  const s = u.sensPiste || 1, cap = s > 0 ? 0 : Math.PI, xSeuil = b.x - s*PISTE_SEUIL, yAxe = b.y + PISTE_Y;
  const o = u.ordre, rappel = u.munitions > 0 && !!o && o.type !== 'rentrer';   // nouvel ordre : il repart
  if(u.phase === 'approche'){
    if(rappel){ u.phase = 'vol'; return; }
    if(u.alt < ALT_CROISIERE) u.alt = Math.min(ALT_CROISIERE, u.alt + MONTEE*dt);   // après une remise de gaz
    // Cercle d'approche, tangent à l'axe au point d'entrée (xe, yAxe) ; son sens de rotation fait
    // passer l'avion par ce point avec le cap de la piste. Il part en finale à ce passage, si la
    // piste est libre ; sinon il refait un tour.
    const xe = xSeuil - s*APPROCHE_DIST, R = rayonApproche(u), cote = u.coteApproche || 1;
    if(Math.abs(u.x - xe) < 80 && Math.abs(u.y - yAxe) < 55 && Math.abs(diffAngle(u.angle, cap)) < 0.4 && temps >= (b.pisteT || 0)){
      b.pisteT = temps + PISTE_DELAI_ATTERRISSAGE; u.phase = 'finale';
      return;
    }
    orbiter(u, xe, yAxe + cote*R, dt, R, s*cote, 0.6, true);
    return;
  }
  if(u.phase === 'finale'){
    if(rappel && u.alt > 30){ u.phase = 'vol'; return; }
    const dAxe = (xSeuil - u.x)*s, lat = u.y - yAxe;     // distance au seuil le long de l'axe, écart latéral
    // Suivi de l'axe : il vise un point de l'axe situé un peu devant lui.
    volVers(u, Math.atan2(yAxe - u.y, s*120), dt, 0.55, true);
    // Descente régulière jusqu'au seuil.
    const voulue = ALT_CROISIERE*Math.max(0, Math.min(1, dAxe/FINALE_PENTE));
    u.alt = Math.max(voulue, u.alt - DESCENTE_MAX*dt);
    if(dAxe < 170){
      // Courte finale. Trop de travers : remise de gaz (deux au plus), il refait son approche.
      const travers = Math.abs(lat) > 45 || Math.abs(diffAngle(u.angle, cap)) > 0.7;
      if(dAxe > 110 && travers && u.remises < 2){ u.remises++; engagerApproche(u, b); return; }
      // Calage sur l'axe : filet qui garantit un toucher sur la piste.
      u.y -= lat*Math.min(1, dt*5);
      u.angle = tournerVers(u.angle, cap, dt*2.5);
    }
    if(dAxe <= 0){ u.alt = 0; u.y = yAxe; u.angle = cap; u.remises = 0; u.phase = 'roulage'; }
    return;
  }
  if(u.phase === 'roulage'){
    u.alt = 0; u.angle = cap; u.y = yAxe;
    u.vit = Math.max(TAXI, u.vit - FREINAGE*dt);
    u.x += s*u.vit*dt;
    if(u.vit <= TAXI + 1 || (u.x - b.x)*s > PISTE_SEUIL - 10){ u.vit = TAXI; u.phase = 'rangement'; }
    return;
  }
  // Rangement : roule jusqu'à sa place, puis pivote nez au sud.
  if(u.place < 0) u.place = Math.max(0, placeLibre(b));
  const p = PLACES_AEROPORT[u.place], dx = b.x + p.x - u.x, dy = b.y + p.y - u.y, d = Math.hypot(dx, dy);
  u.alt = 0;
  if(d > 2){
    u.vit = TAXI;
    u.angle = tournerVers(u.angle, Math.atan2(dy, dx), dt*5);
    const v = Math.min(d, TAXI*dt); u.x += dx/d*v; u.y += dy/d*v;
  } else {
    u.x = b.x + p.x; u.y = b.y + p.y; u.vit = 0;
    u.angle = tournerVers(u.angle, Math.PI/2, dt*4);
    if(Math.abs(diffAngle(u.angle, Math.PI/2)) < 0.05){
      u.angle = Math.PI/2; u.phase = 'sol'; u.auSol = true;
      u.rearmeT = u.munitions < D.munitions ? REARMEMENT : 0;
      if(u.munitions >= D.munitions) u.pretT = temps;
      if(u.ordre && u.ordre.type === 'rentrer') u.ordre = null;
    }
  }
}
function avionEnVol(u, dt){
  const D = u.def;
  if(u.alt < ALT_CROISIERE) u.alt = Math.min(ALT_CROISIERE, u.alt + MONTEE*dt);   // fin de montée
  let o = u.ordre;
  // Avion très entamé (sous 35 % de ses PV, tout camp ; l'IA le décidait déjà dans majIAAviation) :
  // il rentre se faire réparer et réarmer, son point d'attente gardé pour y retourner ensuite.
  if(u.pv < u.pvMax*0.35 && baseAvion(u) && (!o || o.type !== 'rentrer')){ u.ordre = o = {type:'rentrer'}; u.cible = null; u.passe = null; }
  // --- Retour à la base : munitions épuisées, ou ordre « rentrer » ---
  if(u.munitions <= 0 || (o && o.type === 'rentrer')){
    u.cible = null; u.passe = null;
    const b = baseAvion(u);
    if(b){ engagerApproche(u, b); return; }
    // Aucun aéroport pour l'accueillir : il attend en l'air, jusqu'à ce qu'il y en ait un.
    if(o && o.type === 'rentrer') u.ordre = null;
    if(!u.attente) u.attente = {x:Math.max(0, Math.min(LARG, u.x)), y:Math.max(0, Math.min(HAUT, u.y))};
    attendre(u, dt);
    return;
  }
  // --- Ordres ---
  if(o && o.type === 'attaquer'){
    if(o.cible.mort || !peutCibler(u, o.cible)){ u.ordre = o = null; u.cible = null; u.passe = null; }
    else u.cible = o.cible;
  } else if(o && (o.type === 'aller' || o.type === 'chemin')){
    // Déplacement : nouveau point d'attente (dernier point d'un chemin de mission), sans combat en route.
    const p = o.type === 'chemin' ? o.points[o.i] : o;
    u.cible = null; u.passe = null;
    if(!p){ u.ordre = null; }
    else if(Math.hypot(p.x - u.x, p.y - u.y) < rayonOrbite(u)*1.3){
      if(o.type === 'chemin' && ++o.i < o.points.length) return;
      u.attente = {x:p.x, y:p.y}; u.ordre = null;
    } else { volVers(u, Math.atan2(p.y - u.y, p.x - u.x), dt, 1); return; }
  } else {
    if(o && o.type === 'attaqueDeplacement'){
      if(!u.attente || u.attente.x !== o.x || u.attente.y !== o.y) u.attente = {x:o.x, y:o.y};
    } else if(o) u.ordre = o = null;                     // ordre inconnu : ignoré
    // Engagement automatique autour du point d'attente
    const c = u.cible;
    if(c && (!peutCibler(u, c) || (u.attente && Math.hypot(c.x - u.attente.x, c.y - u.attente.y) > LAISSE_AVION + 150))){ u.cible = null; u.passe = null; }
    if(!u.cible && u.scan <= 0){ u.scan = 0.4 + Math.random()*0.2; u.cible = chercherCibleAvion(u, !!o); }
  }
  if(u.cible){ passeAttaque(u, u.cible, dt); return; }
  u.poursuiteT = 0;
  // Plus rien à faire et pas de point d'attente : il rentre se poser.
  if(!u.attente){ u.ordre = {type:'rentrer'}; volVers(u, u.angle, dt, 0.8); return; }
  attendre(u, dt);
}
function majAvion(u, dt){
  if(u.base && u.base.mort){ u.base = null; u.place = -1; }
  switch(u.phase){
    case 'sol': avionAuSol(u, dt); break;
    case 'sortie': case 'decollage': avionDecolle(u, dt); break;
    case 'approche': case 'finale': case 'roulage': case 'rangement': avionSePose(u, dt); break;
    default: avionEnVol(u, dt);
  }
}

// ---------- Combat ----------
// Un avion posé ou qui roule est aussi vulnérable qu'un véhicule léger.
function blindageDe(e){ return e.est === 'batiment' ? 'batiment' : (e.def.avion && !enVol(e)) ? 'leger' : e.def.blindage; }
// Multiplicateur de dégâts d'une arme contre une cible (1 si la table n'a pas la case : jamais NaN).
function efficacite(arme, c){
  const ligne = EFFICACITE[arme], k = ligne ? ligne[blindageDe(c)] : undefined;
  return typeof k === 'number' ? k : 1;
}
// Bonus d'une arme à rôle antiaérien (champs bonusAir et bonusVaisseau de la fiche, ex. le Lynx) contre
// une cible en vol : avions, drones, dards (bonusAir) ou vaisseau-mère (bonusVaisseau).
// bonusVaisseau seul (sans bonusAir) sert aussi de correctif : < 1, il réduit l'effet d'une unité de
// masse contre le vaisseau-mère (Conscrit, équilibre du mode Surprises).
function bonusAntiaerien(D, c){
  if(!D.bonusAir && !D.bonusVaisseau) return 1;
  if(blindageDe(c) === 'vaisseau') return D.bonusVaisseau || 1;
  return D.bonusAir && enVol(c) ? D.bonusAir : 1;
}
// Arme employée contre une cible : la fiche elle-même, sauf pour une défense à deux armes (batterie
// mixte : armeAir contre ce qui vole, armeSol sinon). Renvoie {arme, degats, cadence[, missile]}.
function armeContre(u, c){
  const D = u.def;
  if(u.est === 'batiment' && D.armeSol && D.armeAir) return enVol(c) ? D.armeAir : D.armeSol;
  return D;
}
function tirer(u, c){
  const D = u.def, A = armeContre(u, c);
  u.tirT = temps;   // instant du dernier tir (sert au recul du canon dans le rendu)
  let deg = A.degats * (1 + 0.2*(u.rang || 0));
  // Bonus propre à une arme contre les hélicoptères (lance-missiles de la batterie mixte, 13 novembre
  // 2026) : la colonne « helico » de l'arme aa a été baissée pour la DCA mobile, la batterie garde son effet.
  if(A.bonusHelico && blindageDe(c) === 'helico') deg *= A.bonusHelico;
  if(u.dansAura && camps[u.camp] && camps[u.camp].faction === 'halden') deg *= 1.25;
  if(D.arme === 'plasma'){ tirPlasma(u, c, deg); return; }   // envahisseurs : projectile guidé (section 14 bis)
  if(A.missile){
    // Missile guidé (hélicoptère lance-missiles, lance-missiles de la batterie) : dégâts à l'impact.
    const lg = LONG_CANON[u.type] || 10;
    const ex = u.x + Math.cos(u.angleT)*lg, ey = u.y + Math.sin(u.angleT)*lg;
    const h1 = hauteurVisee(u), h2 = hauteurVisee(c), d = Math.hypot(c.x - ex, c.y - ey, h2 - h1);
    lancerProjectile({genre:'missileAir', arme:A.arme, sx:ex, sy:ey, tx:c.x, ty:c.y, h1:h1 + 2, h2, t:0,
      duree:Math.max(0.15, d/480), degats:deg, zone:0, camp:u.camp, auteur:u, cible:c, role:D.role || null});
    effet('eclair', {x:ex, y:ey, h:h1, duree:0.08, arme:'balle'});
    return;
  }
  if(D.arme === 'roquette'){
    for(let k=0; k<(D.salve||1); k++){
      const tx = c.x + (Math.random()-.5)*50, ty = c.y + (Math.random()-.5)*50;
      lancerProjectile({sx:u.x, sy:u.y, tx, ty, t:-k*0.13, duree:Math.hypot(tx-u.x,ty-u.y)/330 + 0.25,
        degats:deg, zone:D.zone, arme:'roquette', camp:u.camp, auteur:u});
    }
    return;
  }
  const lg = LONG_CANON[u.type] || 10;
  const ex = u.x + Math.cos(u.angleT)*lg, ey = u.y + Math.sin(u.angleT)*lg;
  const h1 = hauteurVisee(u), h2 = hauteurVisee(c);
  if(D.arme === 'roquetteAT'){
    // Roquette d'épaule : projectile guidé (rendu comme un petit missile), dégâts à l'impact.
    const d = Math.hypot(c.x - ex, c.y - ey, h2 - h1);
    lancerProjectile({genre:'missileAir', arme:'roquetteAT', sx:ex, sy:ey, tx:c.x, ty:c.y, h1:h1 + 4, h2, t:0,
      duree:Math.max(0.12, d/420), degats:deg, zone:0, camp:u.camp, auteur:u, cible:c, role:'bazooka'});
    effet('eclair', {x:ex, y:ey, h:h1 + 4, duree:0.08, arme:'balle'});
    return;
  }
  infliger(c, deg * efficacite(A.arme, c) * bonusAntiaerien(D, c), u);
  // Fusil de précision : un seul trait, plus long à s'effacer (arme de rendu 'balle', role 'sniper').
  // Mitrailleuse d'hélicoptère : rendue comme une balle.
  const armeRendu = A.arme === 'precision' || A.arme === 'mitrailleuse' ? 'balle' : A.arme;
  effet('trait', {x1:ex, y1:ey, h1, x2:c.x, y2:c.y, h2, duree:A.arme === 'obus' || A.arme === 'precision' ? 0.12 : 0.06,
    couleur: A.arme === 'aa' ? '#bfe9ff' : '#fff1a8', largeur: A.arme === 'obus' ? 3 : 1.5, arme:armeRendu, role:D.role});
  effet('eclair', {x:ex, y:ey, h:h1, duree:0.06, arme:armeRendu});
  if(A.arme === 'obus' || A.arme === 'drone') effet('explosion', {x:c.x, y:c.y, h:h2, r:A.arme === 'obus' ? 16 : 11, duree:0.35});
}
function infliger(c, deg, auteur){
  // Galerie de tir fermée (novembre 2026) : aucun dégât, quel que soit le chemin du coup (filet de sécurité).
  if(c.mort || deg <= 0 || galerieFermee(c)) return;
  // Extracteur neutre (25 novembre 2026, lot 3) : on le capture, on ne le détruit pas (explosions de zone comprises).
  if(c.camp === 'N' && estExtracteur(c)) return;
  // Immeubles (28 novembre 2026, lot 4) : un occupant ne perd rien (coup guidé parti avant son entrée : perdu) ; un
  // immeuble vide (neutre) ou en ruine ne reçoit aucun dégât, armes de zone comprises. Champs absents sans immeuble.
  // (c.sortieT : unité sortie d'un immeuble pendant ce pas, voir faireSortir.)
  if(c.dans || c.sortieT === temps || (c.def.immeuble && (c.ruine || c.camp === 'N'))) return;
  if(c.def.bouclier && c.bouclier > 0){ deg = absorberBouclier(c, deg, auteur); if(deg <= 0) return; }   // section 14 bis
  c.pv -= deg; c.toucheT = temps;
  noterCombat(c, auteur, deg);
  // Agresseurs récents d'un camp (lu par choisirCampCible : riposte) : dégâts cumulés, oubliés après 90 s.
  if(auteur && auteur.camp && auteur.camp !== c.camp && camps[c.camp] && camps[auteur.camp]){
    const s = camps[c.camp].subi || (camps[c.camp].subi = {}), v = s[auteur.camp];
    s[auteur.camp] = {t:temps, deg:(v && temps - v.t < 90 ? v.deg : 0) + deg};
  }
  // Alerte du camp touché (chaque camp de joueur a la sienne ; seul le camp local l'affiche).
  if(CAMPS_JOUEURS.includes(c.camp) && (c.est === 'batiment' || c.def.ouvrier || c.def.collecteur) && temps - alerteDe(c.camp).t > 15){
    alertes[c.camp] = {t:temps, x:c.x, y:c.y};
    if(!window.MODE_DEMO) notifier(c.camp, estExtracteur(c) ? 'Une de nos pompes est attaquée ! (Espace)' : estImmeuble(c) ? 'Un de nos immeubles est attaqué ! (Espace)'
      : c.est === 'batiment' ? 'Notre base est attaquée ! (Espace pour y aller)' :
      c.def.collecteur ? 'Un collecteur est attaqué ! (Espace)' : 'Nos ouvriers sont attaqués ! (Espace)', 'alerte');
  }
  // Riposte. Coup tiré d'un immeuble (lot 4) : l'unité touchée riposte contre le bâtiment, pas contre l'occupant
  // (qui n'est plus ciblable). Sans immeuble, auteur.dans n'existe pas : riposte d'avant.
  const ra = auteur && auteur.dans ? auteur.dans : auteur;
  if(c.est === 'unite' && c.def.arme && ra && (ra.est === 'unite' || ra.est === 'batiment') && !ra.mort
     && !c.cible && !c.ordre && !c.def.ouvrier && peutCibler(c, ra)) c.cible = ra;
  // Riposte en route (1er décembre 2026, lot règles, règle 2) : mêmes conditions, quel que soit l'ordre ; l'agresseur
  // est seulement mémorisé (riposteEnRoute s'en sert pendant un déplacement). Interrupteur éteint : rien.
  if(REGLES.riposteEnRoute && c.est === 'unite' && c.def.arme && ra && (ra.est === 'unite' || ra.est === 'batiment') && !ra.mort
     && !c.def.ouvrier && peutCibler(c, ra)) noterAgresseur(c, ra);
  if(c.pv <= 0){ if(c.def.immeuble) effondrerImmeuble(c, auteur); else tuer(c, auteur); }   // immeuble : ruine (lot 4)
}
// sansDecompte (1er décembre 2026, lot règles, règle 1) : mort d'une unité d'un camp éliminé ; elle n'entre ni dans les
// « pertes » de son camp ni dans les « ennemis détruits » des autres. Absent (tous les autres appels) : comme avant.
function tuer(c, auteur, sansDecompte){
  // Bâtiments d'IA, lot IA 2 (réglage coché seulement) : laboratoire détruit, la recherche en cours est perdue (payée,
  // non remboursée ; les générations acquises restent au camp) ; unité ennemie détruite : données pour le camp de l'auteur.
  if(optionCalcul && c && !c.mort){
    if(c.recherche) notifier(c.camp, 'Laboratoire détruit : recherche de la génération ' + c.recherche.gen + ' perdue.', 'alerte');
    if(!sansDecompte) crediterDestruction(c, auteur);
  }
  // Lanceur de satellites détruit (décembre 2026) : ses satellites sont perdus (ils ne tiennent que par lui) ; dit au camp.
  if(c && c.sat && !c.mort && c.sat.stock > 0) notifier(c.camp, 'Lanceur détruit : ' + (c.sat.stock > 1 ? c.sat.stock + ' satellites perdus.' : 'satellite perdu.'), 'alerte');
  // Immeuble (28 novembre 2026, lot 4) : jamais détruit ni retiré (la grille resterait libérée) ; il s'effondre en ruine.
  if(c.def && c.def.immeuble){ effondrerImmeuble(c, auteur); return; }
  c.mort = true; c.pv = 0;
  effetsDeMort(c);
  if(c.est === 'batiment'){
    const t = c.def.taille;
    for(let rr=Math.max(0,c.r); rr<Math.min(LIGNES,c.r+t); rr++) for(let cc=Math.max(0,c.c); cc<Math.min(COLS,c.c+t); cc++) grille[rr*COLS+cc] = 0;
    notifier(c.camp, c.def.nom + ' détruit(e) !', 'alerte');
    // Aéroport détruit : les avions encore au sol (stationnés ou sur la piste) sont perdus avec lui ;
    // ceux qui volent n'ont plus de base et en chercheront une autre (voir baseAvion).
    if(c.def.aeroport) for(const u of ents){
      if(u.mort || u.base !== c) continue;
      if(enVol(u)){ u.base = null; u.place = -1; } else tuer(u, auteur);
    }
  }
  if(auteur && auteur.camp && auteur.camp !== c.camp && camps[auteur.camp]){
    // Galerie de tir (novembre 2026) : une destruction due à son missile ne rapporte aucun point de
    // commandement (pas de boule de neige avec la super-arme). Détruire une galerie rapporte les points habituels.
    if(!auteur.galerie) camps[auteur.camp].points += (c.def.cout || (estExtracteur(c) ? EXTRACTEUR.valeur : 800)) / (c.est === 'batiment' ? 180 : 220);
    if(auteur.est === 'unite' && !auteur.mort){
      auteur.kills++;
      const r = auteur.kills >= 6 ? 2 : auteur.kills >= 2 ? 1 : 0;
      if(r > auteur.rang){
        auteur.rang = r;
        notifier(auteur.camp, auteur.def.nom + ' promu(e) ' + (r === 1 ? 'vétéran.' : 'élite.'), 'succes');
      }
    }
  }
  // Statistiques de chaque camp de joueur (et du joueur local même hors de camps) : ses pertes, et les
  // pertes des camps adverses (équipe différente) et des envahisseurs.
  if(!sansDecompte) for(const v of CAMPS_JOUEURS){
    if(!camps[v] && v !== campJoueur) continue;
    if(c.camp === v) statsDe(v).perdues++;
    else if(c.camp === 'X' || (CAMPS_JOUEURS.includes(c.camp) && equipeDe(c.camp) !== equipeDe(v))) statsDe(v).detruites++;
  }
  if(c.def.forme === 'vaisseauMere') vaisseauDetruit(c);   // mode Surprises (section 14 bis)
}
// Partie visuelle d'une mort (explosion, fumées, brûlure), séparée de la règle (étape 3 du multijoueur) : elle
// ne lit que l'entité (position, altitude, rayon, forme) et n'écrit que des effets. L'invité l'appelle quand une
// entité disparaît de l'instantané ; chez l'hôte, elle n'entre pas dans le journal réseau (journalMuet).
// Même suite d'appels (et de tirages Math.random) qu'avant l'extraction.
function effetsDeMort(c){
  journalMuet++;
  try {
    const grand = c.est === 'batiment' ? 1 : (c.def.forme === 'infanterie' || c.def.forme === 'ouvrier') ? 0 : 0.5;
    const h = hauteurVisee(c);
    if(c.def.rendu === 'aliens'){
      // Vaisseau-mère : sa destruction est mise en scène par r3d-aliens.js.
    } else if(grand > 0){
      effet('explosion', {x:c.x, y:c.y, h, r:c.est === 'batiment' ? c.rayon*1.2 : c.rayon*2, duree:0.8, grande:true,
        batiment:c.est === 'batiment'});
      for(let k=0;k<(c.est==='batiment'?6:2);k++) effet('fumee', {x:c.x+(Math.random()-.5)*c.rayon, y:c.y+(Math.random()-.5)*c.rayon, duree:1.6+Math.random()});
      if(!enVol(c)) brulure(c.x, c.y, c.rayon*(c.est === 'batiment' ? 1.3 : 1.6));
    } else {
      effet('explosion', {x:c.x, y:c.y, h, r:7, duree:0.3});
    }
  } finally { journalMuet--; }
}
// Les explosions de zone touchent tout ce qui n'est pas du camp de l'auteur, neutres compris
// (dégâts collatéraux : attention au Marteau près d'une station de pompage).
// bord : part des dégâts qui reste au bord de la zone (0,5 par défaut ; 0,1 pour une bombe guidée,
// précise : forte sur sa cible, faible sur ses voisines).
function explosionZone(x, y, r, deg, arme, auteur, bord){
  const perte = 1 - (typeof bord === 'number' ? bord : 0.5);
  for(const e of ents){
    // Un allié n'est jamais touché ; les envahisseurs épargnent le camp neutre.
    if(e.mort || e.camp === auteur.camp || allies(e.camp, auteur.camp) || (auteur.camp === 'X' && e.camp === 'N')) continue;
    if(galerieFermee(e)) continue;   // galerie de tir fermée (novembre 2026) : rien ne passe
    const d = Math.max(0, Math.hypot(e.x-x, e.y-y) - e.rayon*0.5);
    if(d > r) continue;
    // Le vaisseau-mère ne craint, parmi les explosions, que celles des pouvoirs (efficacité « frappe »).
    // Missile de galerie (auteur.galerie, sans auteur.pouvoir) : sa propre ligne d'EFFICACITE (vaisseau 0,5).
    const a = e.def.blindage === 'vaisseau' && auteur.pouvoir ? 'frappe' : arme;
    infliger(e, deg * (1 - perte*d/r) * efficacite(a, e), auteur);
  }
}
// Brûlure au sol. mondeMuet : simulation de l'hôte du mode d'essai ?echo, qui n'est pas dessinée (seul le
// monde de l'invité l'est) ; la brûlure part alors seulement dans le journal.
function brulure(x, y, r){
  if(journalReseau && !journalMuet) journalReseau.effets.push({type:'brulure', x, y, r});
  if(!mondeMuet && window.R3D && R3D.ajouterBrulure) R3D.ajouterBrulure(x, y, r);
}

// ---------- Pouvoirs ----------
function planifier(delai, fn){ evenements.push({t:delai, fn}); }
// Événements différés NOMMÉS (2 décembre 2026, sauvegarde des parties) : {t, nom, args} au lieu d'une fonction, pour
// qu'une partie puisse être écrite puis relue (une fonction ne s'enregistre pas). Mêmes calculs, mêmes tirages et
// même ordre que les fonctions d'avant : seul le rangement change. args ne contient que des données de la partie
// (entités, effets, fiches d'interception) ou des tables du jeu (pouvoir, arme).
const ACTIONS_DIFFEREES = {
  frappe(x, y, P, auteur){ explosionZone(x, y, P.rayon, 300, 'frappe', auteur); effet('explosion', {x, y, h:0, r:P.rayon, duree:0.9, grande:true}); brulure(x, y, P.rayon*0.8); },
  essaim(x, y, P, auteur){
    const a = Math.random()*Math.PI*2, d = Math.sqrt(Math.random())*P.rayon;
    const px = x+Math.cos(a)*d, py = y+Math.sin(a)*d;
    effet('trait', {x1:px-50, y1:py-50, h1:240, x2:px, y2:py, h2:0, duree:0.18, couleur:'#a8d8ff', largeur:1.5, arme:'drone'});
    effet('explosion', {x:px, y:py, h:0, r:22, duree:0.4});
    explosionZone(px, py, 50, 60, 'frappe', auteur);
  },
  marteau(x, y, P, auteur){
    const a = Math.random()*Math.PI*2, d = Math.sqrt(Math.random())*P.rayon;
    const px = x+Math.cos(a)*d, py = y+Math.sin(a)*d;
    effet('explosion', {x:px, y:py, h:0, r:40, duree:0.7, grande:true});
    brulure(px, py, 26);
    explosionZone(px, py, 80, 140, 'roquette', auteur);
  },
  impactGalerie(fMissile, x, y, G, auteur){
    // Abattu en vol par un second défenseur, après la rencontre manquée du premier (20 novembre 2026).
    if(fMissile.abattuA !== undefined) return;
    explosionZone(x, y, G.rayon, G.degats, 'missileGalerie', auteur, 0.5);
    effet('explosion', {x, y, h:0, r:G.rayon, duree:0.9, grande:true});
    brulure(x, y, G.rayon*0.8);
  },
  rencontreReussie(v, r, g, fMarqueur, credites, trajet){ rencontreReussieA(v, r, g.camp, fMarqueur, credites, trajet); },
  rencontreManquee(v, r, impactT, trajet, S){ rencontreManquee(v, r, impactT, trajet); tirSuivantInterception(S, 0); },
};
function planifierAction(delai, nom, args){ evenements.push({t:delai, nom, args}); }
// Bâtiment où arrivent les renforts : le QG, sinon n'importe quel bâtiment du camp (null si aucun).
function batimentRenforts(campId){
  // Galerie de tir (novembre 2026) : pas un lieu d'arrivée (elle ne compte pas pour rester en vie).
  return ents.find(b => b.est === 'batiment' && b.camp === campId && b.type === 'qg' && !b.mort)
      || ents.find(b => b.est === 'batiment' && b.camp === campId && !b.mort && !estGalerie(b) && !estAnnexe(b)) || null;   // (ni un extracteur, 25 novembre 2026, ni un immeuble, lot 4)
}
// Le pouvoir peut-il produire son effet ? Renvoie null si oui, sinon la raison (texte pour le joueur).
// Vérifié AVANT de prélever points et recharge : un pouvoir sans effet ne coûte rien.
function empechementPouvoir(campId, P, x, y){
  if(P.cible){
    if(!isFinite(x) || !isFinite(y) || x < 0 || y < 0 || x > LARG || y > HAUT) return 'Cible hors de la carte.';
  }
  if(P.cle === 'renforts' && !batimentRenforts(campId)) return 'Aucun bâtiment pour accueillir les renforts.';
  return null;
}
// gratuit : déclenché par une mission (sans coût ni recharge).
// Renvoie false (sans rien prélever) si le pouvoir est inconnu, indisponible ou sans effet possible.
function activerPouvoir(campId, cle, x, y, gratuit){
  const C = camps[campId];
  if(!C) return false;
  const P = (POUVOIRS[C.faction] || []).find(p => p.cle === cle);
  if(!P) return false;
  const empeche = empechementPouvoir(campId, P, x, y);
  if(empeche){
    if(!gratuit) notifier(campId, empeche, 'alerte');
    return false;
  }
  if(!gratuit){
    if(!pouvoirsActifs[campId] || C.points < P.cout || (C.recharges[cle]||0) > 0) return false;
    C.points -= P.cout; C.recharges[cle] = P.recharge;
  }
  const auteur = {camp:campId, est:'pouvoir', pouvoir:true};
  // Annonce à chaque camp, selon son point de vue (lui-même, un allié, un adversaire).
  notifier('tous', v => v === campId ? {texte:P.nom + ' déclenché(e).', genre:'succes'}
    : allies(campId, v) ? {texte:'Notre allié déclenche : ' + P.nom + '.', genre:'succes'}
    : P.cible ? {texte:'Alerte : ' + P.nom + ' ennemi(e) en approche !', genre:'alerte'}
    : {texte:'L’ennemi reçoit des renforts.', genre:'alerte'});
  const coul = FACTIONS[C.faction].couleur;
  switch(cle){
    case 'frappe':
      effet('marqueur', {x, y, camp:campId, r:P.rayon, duree:1.2, couleur:coul, pouvoir:cle});
      effet('missile', {x, y, duree:1.2});
      planifierAction(1.2, 'frappe', [x, y, P, auteur]);
      break;
    case 'essaim':
      effet('marqueur', {x, y, camp:campId, r:P.rayon, duree:2.2, couleur:coul, pouvoir:cle});
      for(let k=0;k<26;k++) planifierAction(2.2 + k*0.11, 'essaim', [x, y, P, auteur]);
      break;
    case 'marteau':
      effet('marqueur', {x, y, camp:campId, r:P.rayon, duree:2.6, couleur:coul, pouvoir:cle});
      for(let k=0;k<16;k++) planifierAction(2.6 + k*0.22, 'marteau', [x, y, P, auteur]);
      break;
    case 'renforts': {
      const qg = batimentRenforts(campId);   // jamais null ici : vérifié par empechementPouvoir
      if(qg) for(let k=0;k<5;k++){
        const p = positionSortie(qg);
        const u = creerUnite('conscrit', campId, p.x + (k-2)*16, p.y);
        u.ordre = {type:'aller', x:p.x + (k-2)*22, y:p.y + 40};
      }
      break;
    }
  }
  return true;
}

// ---------- Galeries de tir (novembre 2026, option « Galeries de tir » de l'escarmouche) ----------
// Cycle de tir, le même pour les deux camps (cahier des charges § 3). Toutes les dates sont en secondes
// depuis l'ordre de tir accepté (b.gal.t0). De 0 à duree, la galerie est ouverte, donc vulnérable
// (galerieFermee faux). Le rendu déduit toutes les poses de b.galT ; seules les dates qui changent la règle
// (departs, vol, duree) sont lues par le moteur, les autres servent au rendu et à la fiche de l'interface.
// 19 novembre 2026 (défense antimissile, cahier § 11.3) : cycle allongé de 1,5 s, pour laisser au défenseur le
// temps de décider s'il intercepte (accord du propriétaire). Avant : départs à 8 et 8,6 s, rabat 10,5, rentrée
// 13,5, fermeture 16. r3d-batiments.js a son propre CYCLE_GALERIE : les deux doivent rester d'accord.
// 2 décembre 2026, lot allure : la galerie est enterrée sous une trappe à deux vantaux (demande du propriétaire du
// 28 novembre). Il a accordé « 1 seconde pour l'ouverture et une seconde pour la fermeture » : le cycle passe de 17,5 à
// 19,5 s ; départs 10,5 et 11,1 s (+1 s), fermeture à 19,5 s (+2 s). Avant : ouverture 3, sortie 6, levée 8, départs
// 9,5 et 10,1, rabat 12, rentrée 15, fermeture 17,5.
const CYCLE_GALERIE = {
  ouverture:4,        // 0 → 4 : les deux vantaux de la trappe pivotent de 180° et se couchent à plat
  sortie:7.5,         // 4 → 7,5 : le ou les lanceurs montent de la fosse (autant que de missiles engagés)
  levee:8.5,          // 7,5 → 8,5 : verrouillage en position de tir (puis attente jusqu'au départ)
  departs:[10.5, 11.1],  // départ du 1er missile, puis du 2e (Karsk, s'il y en a deux) ; écart de 0,6 s gardé
  vol:5,              // durée du vol, quelle que soit la distance : tout tir est annoncé 5 s avant l'impact
  rabat:12.5,         // 11,1 → 12,5 : le lanceur vide attend
  rentree:16,         // 12,5 → 16 : les lanceurs redescendent dans la fosse
  duree:19.5,         // 16 → 19,5 : les vantaux se referment ; à 19,5, la galerie est fermée, de nouveau intouchable
};
const MOTIF_SANS_GALERIES = 'Galeries de tir désactivées dans cette partie.';
// Nombre écrit à la française (virgule décimale) pour les textes : 10.5 → « 10,5 », 19.5 → « 19,5 ». Fonction pure.
// (Le cycle de 16 s n'avait que des dates entières dans ses textes ; ceux de 17,5 s et de 19,5 s, non.)
function nombreFr(v){ return String(v).replace('.', ','); }
// Raison pour laquelle cette galerie ne peut pas commander un missile maintenant, ou null (fonction pure :
// lit l'état, n'écrit rien). Un missile à la fois en fabrication ; stock + commandes ≤ nombre de lanceurs.
// On peut commander pendant un cycle de tir : la fabrication attendra la fermeture.
function empechementFabrication(b){
  if(!estGalerie(b) || b.mort) return 'Ce bâtiment ne fabrique pas de missile.';
  if(!galeriesActives()) return MOTIF_SANS_GALERIES;
  if(b.enCours) return 'La galerie est encore en construction.';
  const g = b.gal, G = b.def.galerie;
  // Lot B (21 novembre 2026, cahier § 12.1) : le lourd prend toute la galerie ; pas de léger s'il y en a un, prêt ou
  // commandé. (Comparaisons « > 0 » : sans lourd, toujours faux, le refus d'avant est inchangé.)
  if(g.lourd > 0 || g.fabLourd > 0) return MOTIF_GALERIE_LOURDE;
  if(g.stock + g.fab >= G.lanceurs) return G.lanceurs > 1 ? 'Les deux lanceurs ont déjà leur missile (prêt ou en fabrication).'
    : 'Le lanceur a déjà son missile (prêt ou en fabrication).';
  const C = camps[b.camp];
  if(!C || C.reserves < G.coutMissile) return MOTIF_RESERVES;
  return null;
}
// ---------- Missile lourd (21 novembre 2026, cahier § 12.1, lot B) ----------
// Choix à la fabrication : la galerie contient soit ses légers (1 pour Halden, 2 au plus pour Karsk), soit UN lourd,
// jamais les deux. On ne commande un lourd que galerie vide (ni léger prêt ni léger commandé) ; on ne commande un léger
// que sans lourd prêt ni commandé (empechementFabrication). Prix payé à l'ordre, ni annulation ni remboursement ; la
// fabrication (fabT, partagé avec le léger : une seule à la fois) n'avance que galerie fermée, comme le léger.
const MOTIF_GALERIE_LOURDE = 'La galerie contient déjà un missile lourd (prêt ou en fabrication).';
const MOTIF_LOURD_GALERIE_PLEINE = 'Un missile lourd demande une galerie vide : elle a déjà un missile léger (prêt ou en fabrication).';
// Raison pour laquelle cette galerie ne peut pas commander un missile lourd maintenant, ou null (fonction pure).
function empechementFabricationLourd(b){
  if(!estGalerie(b) || b.mort || !b.def.galerie.lourd) return 'Ce bâtiment ne fabrique pas de missile lourd.';
  if(!galeriesActives()) return MOTIF_SANS_GALERIES;
  if(b.enCours) return 'La galerie est encore en construction.';
  const g = b.gal, L = b.def.galerie.lourd;
  if(g.lourd > 0 || g.fabLourd > 0) return MOTIF_GALERIE_LOURDE;
  if(g.stock > 0 || g.fab > 0) return MOTIF_LOURD_GALERIE_PLEINE;
  const C = camps[b.camp];
  if(!C || C.reserves < L.cout) return MOTIF_RESERVES;
  return null;
}
// Commande d'un missile lourd (sur le modèle de commanderMissile) : faux, rien de prélevé, si empechementFabricationLourd
// refuse ; le motif est alors dit au camp.
function commanderMissileLourd(b){
  const motif = empechementFabricationLourd(b);
  if(motif){ if(b && b.camp) notifier(b.camp, motif, motif === MOTIF_RESERVES ? 'alerte' : undefined); return false; }
  const g = b.gal, L = b.def.galerie.lourd;
  camps[b.camp].reserves -= L.cout;
  g.fabLourd = 1; g.fabT = L.temps;
  return true;
}
// Réglages du missile que la galerie CONTIENT (fonction pure, 22 novembre 2026) : le lourd s'il est prêt, sinon le léger.
// Sert à la visée (cercle au rayon de ce qui partira) et à la fiche.
function armeChargee(b){
  const G = b.def.galerie;
  return b.gal && b.gal.lourd > 0 && G.lourd ? G.lourd : {degats:G.degats, rayon:G.rayon, dispersion:G.dispersion, vol:CYCLE_GALERIE.vol};
}
// Réglages du missile du cycle en cours (fonction pure) : ceux du lourd pendant un cycle lourd, sinon ceux du léger, sous
// une forme commune {degats, rayon, dispersion, vol}.
function armeDuCycle(b){
  const G = b.def.galerie;
  return b.gal && b.gal.cycleLourd === true && G.lourd ? G.lourd : {degats:G.degats, rayon:G.rayon, dispersion:G.dispersion, vol:CYCLE_GALERIE.vol};
}
// Commande d'un missile : payé tout de suite, sans annulation ni remboursement. Faux (rien de prélevé) si
// empechementFabrication refuse ; sur le modèle de commander, le motif est alors dit au camp.
function commanderMissile(b){
  const motif = empechementFabrication(b);
  if(motif){ if(b && b.camp) notifier(b.camp, motif, motif === MOTIF_RESERVES ? 'alerte' : undefined); return false; }
  const g = b.gal, G = b.def.galerie;
  camps[b.camp].reserves -= G.coutMissile;
  if(g.fab === 0) g.fabT = G.tempsMissile;
  g.fab++;
  return true;
}
// Raison pour laquelle cette galerie ne peut pas tirer sur (x, y) maintenant, ou null (fonction pure).
// Conditions de l'ordre : galerie fermée et terminée, au moins un missile prêt, point dans la carte.
function empechementTirGalerie(b, x, y){
  if(!estGalerie(b) || b.mort) return 'Ce bâtiment ne tire pas.';
  if(!galeriesActives()) return MOTIF_SANS_GALERIES;
  if(b.enCours) return 'La galerie est encore en construction.';
  if(b.gal.t0 !== null) return 'Tir déjà en cours.';
  // (Lot B, 21 novembre 2026 : un missile lourd prêt suffit aussi ; « tirer » tire ce que la galerie contient.)
  if(b.gal.stock < 1 && !(b.gal.lourd > 0)) return b.gal.fab > 0 || b.gal.fabLourd > 0 ? 'Aucun missile prêt : fabrication en cours.' : 'Aucun missile prêt : fabriquez-en un d’abord.';
  if(!Number.isFinite(x) || !Number.isFinite(y) || x < 0 || y < 0 || x > LARG || y > HAUT) return 'Cible hors de la carte.';
  return null;
}
// Ordre de tir : démarre le cycle (la galerie devient vulnérable dès maintenant). Tous les missiles prêts
// sont engagés ; l'ordre ne s'annule pas. Alerte aux adversaires, sur la galerie (alerte Espace) : le point
// visé n'est pas révélé avant le départ. Faux (rien de changé) si empechementTirGalerie refuse.
function ouvrirGalerie(b, x, y){
  // Ordinateur dans le brouillard (relecture du 2 décembre 2026) : sa réflexion lit un tableau réduit à ce qu'il
  // connaît, mais l'ouverture est un effet du moteur (alertes, propositions d'interception aux batteries adverses,
  // même cachées) : elle se fait sur le vrai tableau.
  if(entsVraisIA && ents !== entsVraisIA){
    const masque = ents; ents = entsVraisIA;
    try { return ouvrirGalerieReelle(b, x, y); } finally { ents = masque; }
  }
  return ouvrirGalerieReelle(b, x, y);
}
function ouvrirGalerieReelle(b, x, y){
  const motif = empechementTirGalerie(b, x, y);
  if(motif){ if(b && b.camp) notifier(b.camp, motif, 'alerte'); return false; }
  const g = b.gal, camp = b.camp;
  // Missile lourd (21 novembre 2026, cahier § 12.1) : un seul lanceur sort, même pour Karsk ; b.galLourd (rendu) est
  // vrai tout le cycle. Le type du missile est dit à tous dès l'ouverture (le point visé, lui, reste caché).
  const lourd = g.lourd > 0;
  if(lourd){ g.lourd = 0; g.n = 1; g.cycleLourd = true; b.galLourd = true; }
  else { g.n = Math.min(g.stock, b.def.galerie.lanceurs); g.stock -= g.n; }
  g.t0 = temps; g.cx = x; g.cy = y; g.tires = 0;
  b.galT = 0; b.galN = g.n;
  for(const v of campsEnJeu()) if(hostile(camp, v)){
    alertes[v] = {t:temps, x:b.x, y:b.y};
    // Ordinateur (lot B) : il a vu une ouverture pour un tir lourd (l'alerte le dit à tous) ; mémoire de sa défense.
    if(lourd && etatsIA[v] && etatsIA[v].defense) etatsIA[v].defense.lourdVu = true;
  }
  const depart = CYCLE_GALERIE.departs[0];
  notifier('tous', v => v === camp ? {texte:b.def.nom + ' : ouverture' + (lourd ? ', missile lourd' : '') + ', départ dans ' + nombreFr(depart) + ' s.', genre:'succes'}
    : allies(camp, v) ? {texte:lourd ? 'Notre allié ouvre sa galerie de tir : missile lourd.' : 'Notre allié ouvre sa galerie de tir.', genre:'info'}
    : {texte:lourd ? 'Galerie ennemie en ouverture : missile lourd ! (Espace)' : 'Galerie ennemie en ouverture ! (Espace)', genre:'alerte'});
  proposerInterceptions(b);   // défense antimissile (19 novembre 2026) : sans Batterie Parasol, ne fait rien
  return true;
}
// Départ d'un missile (rang 0 ou 1) : point d'impact tiré autour du point visé (dispersion de Karsk, même
// générateur et même tirage que les impacts des pouvoirs ; aucun tirage sans dispersion), marqueur au sol
// visible de tous (pouvoir:'galerie' : l'ordinateur Ultra esquive), impact planifié 5 s plus tard. Un
// missile parti frappe quoi qu'il arrive à sa galerie : l'impact ne la consulte plus.
// dt : pas en cours. Le départ a lieu pendant la mise à jour des bâtiments, avant le décompte des événements
// du même pas : le demi-pas ajouté fait tomber l'impact au pas qui suit le départ de 5 s, sans dépendre
// des arrondis.
// Missile lourd (21 novembre 2026, cahier § 12.1) : mêmes étapes avec ses propres réglages (armeDuCycle : dégâts,
// rayon, dispersion, vol de 8 s) ; l'effet « missile » porte lourd:true (cloche haute au rendu).
function departMissileGalerie(b, rang, dt){
  const g = b.gal, G = armeDuCycle(b), camp = b.camp, vol = G.vol, lourd = g.cycleLourd === true;
  let x = g.cx, y = g.cy;
  if(G.dispersion > 0){
    const a = Math.random()*Math.PI*2, d = Math.sqrt(Math.random())*G.dispersion;
    x = Math.max(0, Math.min(LARG, x + Math.cos(a)*d)); y = Math.max(0, Math.min(HAUT, y + Math.sin(a)*d));
  }
  const fMissile = effet('missile', lourd ? {x, y, duree:vol, camp, galerie:rang + 1, x0:b.x, y0:b.y, lourd:true}
    : {x, y, duree:vol, camp, galerie:rang + 1, x0:b.x, y0:b.y});
  const fMarqueur = effet('marqueur', {x, y, camp, r:G.rayon, duree:vol, couleur:faction(camp).couleur, pouvoir:'galerie'});
  if(rang === 0){
    // La touche Espace mène maintenant au point d'impact (elle menait à la galerie depuis l'ouverture) :
    // l'adversaire a 5 s pour écarter ses unités, encore faut-il qu'il sache où regarder.
    for(const v of campsEnJeu()) if(hostile(camp, v)){
      alertes[v] = {t:temps, x, y};
      // Ordinateur : il a subi un tir de galerie (mémoire de sa défense, si elle existe ; voir defenseDueIA).
      if(etatsIA[v] && etatsIA[v].defense) etatsIA[v].defense.subi = true;
    }
    notifier('tous', v => v === camp ? {texte:(lourd ? 'Missile lourd parti' : g.n > 1 ? 'Salve partie' : 'Missile parti') + ' : impact dans ' + vol + ' s.', genre:'succes'}
      : allies(camp, v) ? {texte:lourd ? 'Notre allié a lancé un missile lourd.' : 'Notre allié a lancé un missile.', genre:'info'}
      : {texte:lourd ? 'Missile lourd ennemi en approche ! (Espace)' : 'Missile ennemi en approche ! (Espace)', genre:'alerte'});
  }
  // Défense antimissile (19 novembre 2026, cahier § 11.3) : les batteries hostiles qui ont autorisé tentent
  // leur chance maintenant. Abattu : l'impact n'est jamais planifié (ni dégâts, ni explosion, ni brûlure) ; le
  // camp n'en est informé qu'à la rencontre. Sans proposition ouverte pour ce cycle, rien n'est fait ni tiré.
  if(tenterInterceptions(b, x, y, fMissile, fMarqueur, dt, lourd)) return;
  const auteur = {camp, est:'galerie', galerie:true};
  planifierAction(vol + dt*0.5, 'impactGalerie', [fMissile, x, y, G, auteur]);
}
// Mise à jour d'une galerie terminée et vivante (appelée par majBatiment ; une galerie détruite n'est plus
// mise à jour : ses missiles pas encore partis sont perdus, sans remboursement). Fermée : la fabrication
// avance. Ouverte : départs aux dates du cycle, puis fermeture. Tient b.galT et b.galN pour le rendu.
function majGalerie(b, dt){
  const g = b.gal, G = b.def.galerie, C = CYCLE_GALERIE;
  if(g.t0 === null){
    b.galT = null; b.galN = 0;
    if(g.fab > 0){
      g.fabT -= dt;
      if(g.fabT <= 0){
        g.fab--; g.stock++;
        g.fabT = g.fab > 0 ? g.fabT + G.tempsMissile : 0;
        notifier(b.camp, b.def.nom + ' : missile prêt' + (G.lanceurs > 1 ? ' (' + g.stock + ' sur ' + G.lanceurs + ').' : '.'), 'succes');
      }
    } else if(g.fabLourd > 0){
      // Missile lourd (21 novembre 2026) : un seul à la fois, même compte à rebours fabT ; galerie fermée seulement.
      g.fabT -= dt;
      if(g.fabT <= 0){
        g.fabLourd = 0; g.lourd = 1; g.fabT = 0;
        notifier(b.camp, b.def.nom + ' : missile lourd prêt.', 'succes');
      }
    }
    return;
  }
  const t = temps - g.t0, eps = 1e-6;   // eps : un pas qui tombe pile sur une date ne la manque pas par arrondi
  while(g.tires < g.n && t >= C.departs[g.tires] - eps){ departMissileGalerie(b, g.tires, dt); g.tires++; }
  if(t >= C.duree - eps){
    g.t0 = null; g.n = 0; g.tires = 0; b.galT = null; b.galN = 0;
    if(g.cycleLourd){ g.cycleLourd = false; b.galLourd = false; }   // fin du cycle lourd (21 novembre 2026)
    notifier(b.camp, b.def.nom + ' : fermeture terminée, de nouveau intouchable.');
    return;
  }
  b.galT = t; b.galN = g.n;
}

// ---------- Défense antimissile, lot A : munitions et chances (19 novembre 2026, cahier § 11) ----------
// Tout ce qui suit ne sert que si une Batterie Parasol existe (b.para), ce qui demande galeriesActives().
const MOTIF_MUNITIONS_PLEINES = 'Quatre munitions au plus, prêtes ou en fabrication.';
const MOTIF_MUNITIONS_PLEINES_ZENITH = 'Deux munitions au plus, prêtes ou en fabrication.';   // Batterie Zénith (21 novembre 2026)
// Raison pour laquelle cette batterie ne peut pas commander une munition maintenant, ou null (fonction pure : lit
// l'état, n'écrit rien). Une munition à la fois en fabrication ; stock + commandes ≤ stockMax.
function empechementMunition(b){
  // (21 novembre 2026, lot B : les deux batteries, Parasol et Zénith ; la Zénith, en solo seulement à cette étape.)
  if(!estBatterie(b) || b.mort || !b.para) return 'Ce bâtiment ne fabrique pas de munition.';
  if(!galeriesActives()) return MOTIF_SANS_GALERIES;
  if(b.enCours) return 'La batterie est encore en construction.';
  const p = b.para, D = b.def.defense;
  if(p.stock + p.fab >= D.stockMax) return D.stockMax === 4 ? MOTIF_MUNITIONS_PLEINES : D.stockMax === 2 ? MOTIF_MUNITIONS_PLEINES_ZENITH
    : D.stockMax + ' munitions au plus, prêtes ou en fabrication.';
  const C = camps[b.camp];
  if(!C || C.reserves < D.coutMunition) return MOTIF_RESERVES;
  return null;
}
// Commande d'une munition : payée tout de suite, sans annulation ni remboursement (comme commanderMissile). Faux
// (rien de prélevé) si empechementMunition refuse ; le motif est alors dit au camp.
function commanderMunition(b){
  const motif = empechementMunition(b);
  if(motif){ if(b && b.camp) notifier(b.camp, motif, motif === MOTIF_RESERVES ? 'alerte' : undefined); return false; }
  const p = b.para, D = b.def.defense;
  camps[b.camp].reserves -= D.coutMunition;
  if(p.fab === 0) p.fabT = D.tempsMunition;
  p.fab++;
  return true;
}
// Mise à jour d'une batterie terminée et vivante (appelée par majBatiment) : la fabrication avance toujours (la
// batterie n'a pas de cycle qui l'arrête, contrairement à la galerie).
function majParasol(b, dt){
  const p = b.para, D = b.def.defense;
  if(p.fab <= 0) return;
  p.fabT -= dt;
  if(p.fabT > 0) return;
  p.fab--; p.stock++;
  p.fabT = p.fab > 0 ? p.fabT + D.tempsMunition : 0;
  notifier(b.camp, b.def.nom + ' : munition prête (' + p.stock + ' sur ' + D.stockMax + ').', 'succes');
}
// Clé d'un cycle de tir d'une galerie (sa galerie et l'heure de son ordre de tir, ce que l'alerte apprend à tous) :
// sert à noter dans b.para.autorise l'accord d'interception donné d'avance pour ce cycle-là seulement.
function cleCycleGalerie(g){ return g.id + '@' + (g.gal ? g.gal.t0 : ''); }
// Radars de veille terminés et vivants du camp (ceux qui comptent pour les chances).
function radarsActifs(camp){
  let n = 0;
  for(const e of ents) if(e.camp === camp && !e.mort && !e.enCours && estRadar(e)) n++;
  return n;
}
// Chances d'interception (en %, non arrondies) avec n radars en service : 25 + 50/3 par radar, au plus 75
// (25, 41,7, 58,3, 75). Fonction pure ; l'affichage arrondit (42 %, 58 %).
// genre (21 novembre 2026, lot B) : 'parasol' (par défaut, le barème d'avant) ou 'zenith' : 15 % sans radar, puis la table
// chancesAvecRadars (42, 58, 75 % avec 1, 2, 3 radars ; au-delà, la dernière valeur).
function chancesDepuisRadars(n, genre){
  if(genre === 'zenith'){
    const Z = BATIMENTS.zenith.defense, k = Math.max(0, Math.floor(n));
    return k === 0 ? Z.chancesBase : Z.chancesAvecRadars[Math.min(k, Z.chancesAvecRadars.length) - 1];
  }
  const D = BATIMENTS.parasol.defense;
  return Math.min(D.chancesMax, D.chancesBase + D.chancesParRadar*Math.max(0, n));
}
// Chances d'interception du camp au moment présent (radars terminés et vivants de ce camp seulement, pas des alliés),
// pour sa batterie du genre donné (Parasol par défaut).
function chancesInterception(camp, genre){ return chancesDepuisRadars(radarsActifs(camp), genre); }

// ---------- Défense antimissile, lot A : la règle d'interception (19 novembre 2026, cahier § 11.2 et 11.3) ----------
// Déroulé : à l'ordre de tir d'une galerie (ouvrirGalerie), chaque camp hostile qui a une Batterie Parasol
// terminée reçoit une PROPOSITION ; il y répond d'avance (le point visé ne lui est pas encore connu), et peut
// changer d'avis jusqu'au départ. Au départ de chaque missile (departMissileGalerie), chaque camp qui a dit oui
// tire si l'impact est dans sa zone et s'il a une munition : munition consommée, un tirage avec le générateur
// du jeu. Le moteur connaît alors l'issue, mais elle n'est DITE (messages, état lu par l'interface) qu'à la
// rencontre, vers la 3e seconde du vol : ni le joueur ni l'ordinateur n'en savent plus que ce qu'ils voient.
// Tout l'état est rangé dans camps[camp].interception, créé seulement quand une batterie reçoit une proposition :
// sans Batterie Parasol (donc toujours, case « Galeries de tir » décochée), rien de ceci ne s'exécute.
const RENCONTRE_INTERCEPTION = 3;   // secondes de vol du missile au moment de la rencontre (« vers la 3e seconde »)
const ECART_RENCONTRES = 0.5;       // défenseur suivant (allié), s'il doit tenter à son tour : 0,5 s plus tard
const DUREE_RESULTAT = 6;           // secondes pendant lesquelles le résultat reste lisible par l'interface
// Lot B (21 novembre 2026, cahier § 12.3) : partage strict des rôles. La Parasol (basse altitude) ne reçoit de
// proposition et ne tire que contre un missile LÉGER, la Zénith (haute altitude) que contre un LOURD. Chaque proposition
// et chaque résultat portent donc genre ('parasol' ou 'zenith', la batterie concernée) et lourd (vrai ou faux). Dates
// propres à chaque missile : rencontre (secondes de vol du missile à la rencontre du premier défenseur ; 3 sur 5 pour le
// léger, 5 sur 8 pour le lourd) et volSuivant (vol de l'intercepteur d'un défenseur suivant, qui tire à la rencontre
// manquée du précédent : rencontre vers 4,5 s pour le léger, vers 7 s pour le lourd).
const INTERCEPTION_MISSILE = {
  leger:{genre:'parasol', rencontre:RENCONTRE_INTERCEPTION, volSuivant:1.5},
  lourd:{genre:'zenith', rencontre:5, volSuivant:2},
};
const reglesInterception = lourd => lourd ? INTERCEPTION_MISSILE.lourd : INTERCEPTION_MISSILE.leger;
// Batterie terminée et vivante du camp, du genre demandé ('parasol' par défaut, comme avant le lot B ; 'zenith'), ou null
// (une seule de chaque par camp : la première trouvée).
function batterieDe(camp, genre){
  const voulu = genre || 'parasol';
  for(const e of ents) if(e.camp === camp && e.para && !e.mort && !e.enCours && e.def.defense.genre === voulu) return e;
  return null;
}
// Le point (x, y) est-il dans la zone protégée de cette batterie (disque centré sur elle) ? Fonction pure.
function dansZoneProtegee(bat, x, y){ return Math.hypot(x - bat.x, y - bat.y) <= bat.def.defense.zone; }
// Part du trajet au sol faite par un missile de galerie après la fraction f de son vol : même loi que le dessin
// (r3d-effets.js, posMissile), pour que la batterie se tourne vers le bon point. Fonction pure.
function avanceMissile(f){ return 0.65*f + 0.35*f*f*(3 - 2*f); }
// Hauteur approximative du missile à la fraction f de son vol, pour une portée d (même cloche que le dessin, qui
// recale de toute façon la rencontre sur le missile dessiné). Fonction pure.
// lourd (21 novembre 2026) : cloche haute du missile lourd, plafonnée à 760 (le codec de l'étape en ligne garde h/3 sur
// un octet, jusqu'à 765) ; à la rencontre (5 s sur 8), 0,94 fois ce sommet.
function hauteurRencontre(d, f, lourd){ return (lourd ? Math.max(420, Math.min(760, d*0.45)) : Math.max(200, Math.min(560, d*0.3)))*4*f*(1 - f); }
// Galerie d'une proposition, si son cycle de tir est toujours celui de la proposition et qu'il reste au moins un
// missile à partir ; sinon null (galerie détruite, cycle terminé, tous les missiles partis).
// (20 novembre 2026, défense en ligne : chez l'invité, t0 de la galerie vient du codec, au 1/50 s, d'où 0,02 s
// d'écart au plus ; comparé avec 0,03 s de tolérance. Ailleurs, égalité stricte, comme avant.)
function galerieDeProposition(p){
  for(const e of ents) if(e.id === p.galerie){
    const memeCycle = !!e.gal && (roleMonde === 'invite' ? e.gal.t0 !== null && Math.abs(e.gal.t0 - p.t0) <= 0.03 : e.gal.t0 === p.t0);
    return !e.mort && memeCycle && e.gal.tires < e.gal.n ? e : null;
  }
  return null;
}
// Note la réponse d'un camp : dans la proposition, et dans l'accord d'avance de sa batterie (b.para.autorise).
// (21 novembre 2026, lot B : la batterie du genre de la proposition, p.genre ; absent, la Parasol, comme avant.)
function fixerReponse(camp, p, oui){
  p.reponse = !!oui;
  const bat = batterieDe(camp, p.genre);
  if(bat){ if(oui) bat.para.autorise[p.cle] = true; else delete bat.para.autorise[p.cle]; }
}
// Ordinateur (sans triche : il ne voit que la proposition et sa propre batterie) : oui s'il a une munition prête.
// (Zénith sans radar comprise, à 15 % : cahier § 12.6.)
function reponseOrdinateur(camp, p){
  const bat = batterieDe(camp, p.genre);
  fixerReponse(camp, p, !!(bat && bat.para.stock > 0));
}
// Oublie les propositions dont le cycle est fini et les résultats qui ne se lisent plus (rangement, à chaque
// nouvelle proposition pour ce camp).
function oublierInterceptionsFinies(camp, E){
  for(const cle in E.propositions) if(!galerieDeProposition(E.propositions[cle])) delete E.propositions[cle];
  for(const cle in E.resultats){
    const r = E.resultats[cle];
    if(r.tires === r.rencontres && (r.t === null || temps - r.t > DUREE_RESULTAT)) delete E.resultats[cle];
  }
  for(const genre of GENRES_BATTERIES){
    const bat = batterieDe(camp, genre);
    if(bat) for(const cle in bat.para.autorise) if(!E.propositions[cle]) delete bat.para.autorise[cle];
  }
}
const GENRES_BATTERIES = ['parasol', 'zenith'];
// À l'ordre de tir de la galerie g (appelée par ouvrirGalerie) : une proposition pour chaque camp hostile, en vie,
// qui a la batterie terminée qui correspond au missile annoncé (Parasol pour un léger, Zénith pour un lourd : lot B,
// 21 novembre 2026). L'ordinateur répond tout de suite ; le joueur, par repondreInterception. Un camp qui n'a que
// l'autre batterie ne reçoit rien, sinon un message court, une fois par cycle (cahier § 12.4).
function proposerInterceptions(g){
  const cle = cleCycleGalerie(g), C = CYCLE_GALERIE, lourd = !!(g.gal && g.gal.cycleLourd === true), R = reglesInterception(lourd);
  for(const v of campsEnJeu()){
    if(!hostile(g.camp, v) || !enVie(v)) continue;
    if(!batterieDe(v, R.genre)){
      // (Sans Zénith, batterieDe(v, 'zenith') est toujours nul : aucun message possible pour un léger, comme avant.)
      if(lourd && batterieDe(v, 'parasol')) notifier(v, 'Missile lourd : la Batterie Parasol ne peut rien.', 'info');
      else if(!lourd && batterieDe(v, 'zenith')) notifier(v, 'Missile léger : la Batterie Zénith ne peut rien.', 'info');
      continue;
    }
    const Cv = camps[v];
    if(!Cv.interception) Cv.interception = {propositions:{}, resultats:{}};
    oublierInterceptionsFinies(v, Cv.interception);
    // genre, lourd (21 novembre 2026) : la batterie concernée et le missile annoncé (l'interface et l'étape en ligne
    // les liront). Une proposition sans ces champs (reçue d'une version 45) vaut Parasol et léger.
    const p = {cle, camp:v, galerie:g.id, tireur:g.camp, gx:g.x, gy:g.y, t0:g.gal.t0,
      depart:g.gal.t0 + C.departs[0], n:g.gal.n, reponse:null, genre:R.genre, lourd};
    Cv.interception.propositions[cle] = p;
    if(Cv.ia) reponseOrdinateur(v, p);
  }
}
// Proposition encore ouverte la plus pressante du camp (prochain départ le plus proche), ou null.
function propositionOuverte(camp){
  const C = camps[camp], E = C && C.interception;
  if(!E) return null;
  let meilleure = null, tMin = Infinity;
  for(const cle in E.propositions){
    const p = E.propositions[cle], g = galerieDeProposition(p);
    if(!g) continue;
    const t = g.gal.t0 + CYCLE_GALERIE.departs[g.gal.tires];
    if(t < tMin){ tMin = t; meilleure = p; }
  }
  return meilleure;
}
// Toutes les propositions encore ouvertes du camp, la plus pressante d'abord ; exclues : clés à ignorer (celles
// que l'interface a fermées par « Laisser passer »). Lecture seule.
function propositionsOuvertes(camp, exclues){
  const C = camps[camp], E = C && C.interception, L = [];
  if(!E) return L;
  for(const cle in E.propositions){
    const p = E.propositions[cle], g = galerieDeProposition(p);
    if(!g || (exclues && exclues[cle])) continue;
    L.push({p, t:g.gal.t0 + CYCLE_GALERIE.departs[g.gal.tires]});
  }
  return L.sort((a, b) => a.t - b.t).map(x => x.p);
}
// Pour l'interface : la proposition en cours du camp (null s'il n'y en a pas ou s'il n'a plus de batterie), avec
// les valeurs du moment. Copie : la modifier ne change rien au jeu. exclues : voir propositionsOuvertes ; alors
// s'ajoutent ouvertes (nombre de propositions ouvertes, celle-ci comprise), armees (nombre de celles où
// l'interception est autorisée) et cles (leurs clés) : une réponse du joueur vaut pour toutes (20 novembre 2026).
//   cle, camp, galerie (identifiant), tireur (camp), gx, gy (position de la galerie, connue par l'alerte),
//   depart (heure de jeu du 1er départ prévu), prochainDepart, departDans (s), n (missiles du cycle),
//   restants (pas encore partis), chances (%, non arrondi), radars, munitions (prêtes), fabrication (commandées),
//   reponse (null : pas de réponse ; vrai : interception autorisée ; faux : laisser passer).
function propositionEnCours(camp, exclues){
  // 22 novembre 2026 (relecture du lot B) : une proposition dont la batterie est détruite ne compte plus. Avec deux
  // batteries par camp, la plus pressante peut viser une Parasol morte alors que la Zénith attend encore une réponse
  // (et l'inverse) : sans ce tri, la fenêtre disparaissait, ou ne passait jamais à « interception ordonnée ».
  const vivante = q => !!batterieDe(camp, q.genre);
  const liste = exclues ? propositionsOuvertes(camp, exclues).filter(vivante) : null;
  let p = liste ? liste[0] : propositionOuverte(camp);
  if(p && !liste && !vivante(p)) p = propositionsOuvertes(camp).filter(vivante)[0];
  const bat = p && batterieDe(camp, p.genre);
  if(!bat) return null;
  // Lot B (21 novembre 2026) : genre (batterie concernée), lourd (missile annoncé), et pour la liste, genres (celui de
  // chaque proposition ouverte, dans le même ordre que cles) ; chances, munitions et fabrication sont ceux de la
  // batterie de CETTE proposition (la plus pressante).
  const genre = bat.def.defense.genre;
  const g = galerieDeProposition(p), prochain = g.gal.t0 + CYCLE_GALERIE.departs[g.gal.tires];
  // Invité (20 novembre 2026, défense en ligne) : son affichage a RESEAU.retard de retard et sa réponse met un aller
  // jusqu'à l'hôte ; le décompte est raccourci de RESEAU.margeInterception (à zéro, il est trop tard pour être sûr).
  const marge = roleMonde === 'invite' ? RESEAU.margeInterception : 0;
  return {cle:p.cle, camp, galerie:p.galerie, tireur:p.tireur, gx:p.gx, gy:p.gy, depart:p.depart,
    prochainDepart:prochain, departDans:Math.max(0, prochain - temps - marge), n:p.n, restants:g.gal.n - g.gal.tires,
    chances:chancesInterception(camp, genre), radars:radarsActifs(camp), munitions:bat.para.stock, fabrication:bat.para.fab,
    reponse:p.reponse, ouvertes:liste ? liste.length : 1, armees:liste ? liste.filter(q => q.reponse === true).length : (p.reponse === true ? 1 : 0),
    cles:liste ? liste.map(q => q.cle) : [p.cle], genre, lourd:p.lourd === true,
    genres:liste ? liste.map(q => q.genre || 'parasol') : [genre], lignes:lignesProposition(camp, liste || [p])};
}
// Une ligne par batterie concernée par les propositions ouvertes (22 novembre 2026, cahier § 12.4 : deux galeries
// adverses ouvertes en même temps, l'une en léger, l'autre en lourd : une fenêtre, deux lignes, une réponse), dans
// l'ordre de la plus pressante. Lecture seule. Chaque ligne : genre, lourd, chances (%), munitions, fabrication,
// fabDans (s avant la prochaine munition, null sans fabrication), ouvertes (propositions de cette batterie), armees.
// Une batterie détruite n'a pas de ligne.
function lignesProposition(camp, liste){
  const L = [];
  for(const q of liste){
    const genre = q.genre || 'parasol';
    let l = L.find(x => x.genre === genre);
    if(!l){
      const b = batterieDe(camp, genre);
      if(!b) continue;
      l = {genre, lourd:genre === 'zenith', chances:chancesInterception(camp, genre), munitions:b.para.stock, fabrication:b.para.fab,
        fabDans:b.para.fab > 0 ? Math.max(0, b.para.fabT) : null, ouvertes:0, armees:0};
      L.push(l);
    }
    l.ouvertes++; if(q.reponse === true) l.armees++;
  }
  return L;
}
// Réponse du joueur (interface : boutons « Intercepter » / « Laisser passer », touches I et L). Valable jusqu'au
// départ du dernier missile du cycle ; cle : une proposition précise, sinon celle en cours. Vrai si notée.
function repondreInterception(camp, oui, cle){
  const C = camps[camp], E = C && C.interception;
  if(!E) return false;
  const p = cle ? E.propositions[cle] : propositionOuverte(camp);
  if(!p || !galerieDeProposition(p) || !batterieDe(camp, p.genre)) return false;
  fixerReponse(camp, p, oui);
  return true;
}
// Résultat d'un cycle pour un camp défenseur (créé au premier missile qui le concerne). Compteurs par missile :
// missiles (partis alors que le camp avait autorisé et une batterie), horsZone, sansMunition, tires (intercepteurs
// partis), rencontres (intercepteurs arrivés), abattus (par ce camp), parAllie (abattus par un allié avant son
// tour) ; impactT : heure de jeu de l'impact d'un missile manqué ; t : heure de la dernière chose DITE (null : rien).
// genre, lourd (21 novembre 2026, lot B) : la batterie du camp concernée et le type du missile, repris de la proposition.
function resultatDuCycle(E, p){
  return E.resultats[p.cle] || (E.resultats[p.cle] = {cle:p.cle, galerie:p.galerie, tireur:p.tireur, n:p.n, missiles:0,
    horsZone:0, sansMunition:0, tires:0, rencontres:0, abattus:0, parAllie:0, impactT:null, t:null,
    genre:p.genre || 'parasol', lourd:p.lourd === true});
}
// Issue d'un résultat, d'après ce qui a déjà été dit (fonction pure) : 'enVol' (intercepteur pas encore arrivé),
// 'reussie' (tous les missiles abattus), 'partielle' (un sur deux), 'manquee', 'horsZone', 'sansMunition', ou null.
function issueInterception(r){
  if(r.tires > r.rencontres) return 'enVol';
  const abattus = r.abattus + r.parAllie;
  if(abattus > 0) return abattus >= r.missiles ? 'reussie' : 'partielle';
  if(r.tires > 0) return 'manquee';
  if(r.horsZone > 0) return 'horsZone';
  if(r.sansMunition > 0) return 'sansMunition';
  return null;
}
// Pour l'interface : le dernier résultat du camp, lisible pendant DUREE_RESULTAT secondes après la dernière
// annonce (et tant qu'un intercepteur vole), ou null. Copie, avec issue et impactDans (secondes avant l'impact
// du missile manqué, 0 une fois tombé).
function resultatInterception(camp){
  const C = camps[camp], E = C && C.interception;
  if(!E) return null;
  let r = null;
  for(const cle in E.resultats){
    const x = E.resultats[cle];
    if(x.t === null || (x.tires === x.rencontres && temps - x.t > DUREE_RESULTAT)) continue;
    if(!r || x.t > r.t) r = x;
  }
  if(!r) return null;
  const issue = issueInterception(r);
  return issue ? Object.assign({}, r, {issue, impactDans:r.impactT === null ? null : Math.max(0, r.impactT - temps)}) : null;
}
// Au départ d'un missile de la galerie g, d'impact (x, y) (appelée par departMissileGalerie) : les camps
// défenseurs qui ont autorisé forment une file, dans l'ordre des camps. Le premier tire tout de suite, si sa
// batterie est debout, si l'impact est dans sa zone et s'il a une munition. Le suivant (un allié) ne tire qu'à la
// rencontre MANQUÉE du précédent, pas avant : son tirage, sa munition et son intercepteur datent de ce moment.
// (Correction du 20 novembre 2026, constat du contrôle : tout était décidé au départ, et deux intercepteurs en
// l'air annonçaient l'échec du premier 2 s avant la rencontre.) Rend vrai si le missile est abattu par le premier
// tireur : l'appelant ne planifie alors pas l'impact. Abattu plus tard : fMissile.abattuA est posé, et l'impact
// planifié ne fait rien. Sans proposition pour ce cycle : rien, aucun tirage.
// Défenseur suivant : son intercepteur vole VOL_INTERCEPTEUR_SUIVANT secondes, et la rencontre doit avoir lieu
// MARGE_DERNIERE_RENCONTRE secondes au moins avant l'impact. (Relecture du 20 novembre 2026 : la première écriture
// exigeait une rencontre à 4,5 s de vol exactement ; avec le pas variable du jeu réel, le tour de l'allié arrive
// entre 3 s et 3 s plus un pas, et il était sauté une fois sur deux. Les essais, à pas fixe, ne le voyaient pas.)
const VOL_INTERCEPTEUR_SUIVANT = 1.5, MARGE_DERNIERE_RENCONTRE = 0.25;
const RAFALE_BATTERIE = 1.5;        // second tir dans ce délai (salve) : le caisson reste levé (b.intT inchangé)
// lourd (21 novembre 2026, lot B) : missile lourd (vol de 8 s, rencontre à 5 s, Batterie Zénith) ; absent ou faux, le
// missile léger d'avant (les essais appellent encore tenterInterceptions avec six arguments).
function tenterInterceptions(g, x, y, fMissile, fMarqueur, dt, lourd){
  const cle = cleCycleGalerie(g), file = [];
  for(const v of campsEnJeu()){
    const E = camps[v].interception, p = E && E.propositions[cle];
    if(!p || !enVie(v)) continue;
    if(camps[v].ia && p.reponse !== true) reponseOrdinateur(v, p);   // une munition a pu être prête depuis
    if(p.reponse !== true) continue;               // pas de réponse, ou « laisser passer » : rien n'est dépensé
    if(!batterieDe(v, p.genre)) continue;          // batterie détruite avant le départ : elle ne tire pas
    file.push({v, E, p});
  }
  if(!file.length) return false;
  const vol = lourd ? g.def.galerie.lourd.vol : CYCLE_GALERIE.vol;
  return tirSuivantInterception({g, x, y, fMissile, fMarqueur, file, i:0, t0:temps, attente:[], lourd:!!lourd, vol}, dt*0.5);
}
// Tour du défenseur S.file[S.i] (puis des suivants s'il ne peut pas tirer). S.attente : résultats des camps qui
// ont manqué ou n'avaient pas de munition, à créditer si un allié abat ensuite le missile. marge : demi-pas ajouté
// au premier tir (il a lieu pendant la mise à jour des bâtiments, avant le décompte des événements du même pas).
function tirSuivantInterception(S, marge){
  // (Lot B, 21 novembre 2026 : vol, rencontre et vol de l'intercepteur suivant selon le missile, INTERCEPTION_MISSILE ;
  // pour le léger, exactement les valeurs d'avant.)
  const R = reglesInterception(S.lourd), vol = S.vol || CYCLE_GALERIE.vol, {g, x, y} = S, ecoule = temps - S.t0;
  for(; S.i < S.file.length; S.i++){
    const {v, E, p} = S.file[S.i], bat = enVie(v) ? batterieDe(v, p.genre) : null;
    if(!bat) continue;                             // batterie détruite entre-temps
    // Heure de la rencontre, en secondes de vol du missile : vers la 3e seconde au départ (5e pour le lourd) ; pour
    // un défenseur suivant, VOL_INTERCEPTEUR_SUIVANT (2 s pour le lourd) après son tir, s'il reste assez de temps
    // avant l'impact.
    const suivant = ecoule > 0;
    const tV = suivant ? ecoule + (S.lourd ? R.volSuivant : VOL_INTERCEPTEUR_SUIVANT) : R.rencontre;
    if(tV > vol - MARGE_DERNIERE_RENCONTRE + 1e-6) continue;
    // Son accord est relu à son tour : il a pu l'annuler depuis le départ du missile.
    if(suivant && p.reponse !== true) continue;
    const r = resultatDuCycle(E, p);
    r.missiles++;
    const trajet = trajetVu(r, S);
    if(!dansZoneProtegee(bat, x, y)){
      r.horsZone++; trajet.issue = 'horsZone';
      if(r.horsZone === 1) notifier(v, 'Missile hors de la zone protégée : pas d’interception.', 'info');
      r.t = temps; continue;
    }
    if(bat.para.stock < 1){
      r.sansMunition++; trajet.issue = 'sansTir';
      notifier(v, 'Aucune munition prête : notre batterie ne tire pas.', 'alerte');
      r.t = temps; S.attente.push({r, sansMunition:true, trajet}); continue;
    }
    // La batterie tire : munition consommée, un tirage (chances du moment, radars compris).
    bat.para.stock--;
    const reussi = Math.random()*100 < chancesInterception(v, bat.def.defense.genre);
    const duree = tV - ecoule, f = tV/vol, k = avanceMissile(f), rx = g.x + (x - g.x)*k, ry = g.y + (y - g.y)*k;
    // Contrat du rendu (cahier § 11.6). Salve : au second tir, 0,6 s après le premier, le caisson reste levé
    // (20 novembre 2026 : b.intT reposé le faisait retomber, et le premier intercepteur ne sortait jamais).
    if(!(temps - bat.intT < RAFALE_BATTERIE)) bat.intT = temps;
    bat.angleT = Math.atan2(ry - bat.y, rx - bat.x);
    // (Lot B : intercepteur de la Zénith marqué lourd:true, départ vertical et rencontre en haute altitude au rendu.)
    effet('intercepteur', S.lourd ? {x0:bat.x, y0:bat.y, x:rx, y:ry, h:hauteurRencontre(Math.hypot(x - g.x, y - g.y), f, true), duree, camp:v, reussi, lourd:true}
      : {x0:bat.x, y0:bat.y, x:rx, y:ry, h:hauteurRencontre(Math.hypot(x - g.x, y - g.y), f), duree, camp:v, reussi});
    r.tires++; r.t = temps;
    trajet.tir = temps; trajet.rencontre = temps + duree;
    if(reussi){
      S.fMissile.abattuA = tV;
      // Les alliés qui ont manqué ou n'avaient pas de munition comptent le missile comme abattu par un allié, à la
      // rencontre ; ceux qui attendaient leur tour aussi, si l'impact était dans leur zone (sinon rien ne leur
      // est dit : ils n'étaient pas visés).
      const credites = S.attente.slice();
      for(let j = S.i + 1; j < S.file.length; j++){
        const s = S.file[j], b2 = enVie(s.v) ? batterieDe(s.v, s.p.genre) : null;
        if(b2 && dansZoneProtegee(b2, x, y)){
          // (t posé tout de suite : une fiche sans date serait effacée par une nouvelle proposition avant la rencontre.)
          const r2 = resultatDuCycle(s.E, s.p); if(r2.t === null) r2.t = temps;
          credites.push({r:r2, nouveau:true, trajet:trajetVu(r2, S)});
        }
      }
      S.i = S.file.length;
      planifierAction(duree + marge, 'rencontreReussie', [v, r, g, S.fMarqueur, credites, trajet]);
      return S.t0 === temps;
    }
    const impactT = S.t0 + vol;
    S.attente.push({r, trajet});
    S.i++;
    planifierAction(duree + marge, 'rencontreManquee', [v, r, impactT, trajet, S]);
    return false;
  }
  return false;
}
// Trajet d'un missile tel que le voit un camp défenseur (22 novembre 2026, lot B, écran radar d'altitude, cahier
// § 12.5) : r.trajets, un par missile compté dans r.missiles, {depart (heure de jeu du départ), vol (s), lourd, tir et
// rencontre (heures de jeu de son propre intercepteur, null sans tir), issue (null tant que rien n'est dit, puis
// 'abattu', 'manque', 'horsZone', 'sansTir'), abattuA (secondes de vol à la destruction, par lui ou par un allié)}.
// L'issue n'est posée qu'au moment où elle est DITE (à la rencontre), comme le reste du résultat. Affichage seulement :
// rien du jeu ne lit ces champs, et ils ne voyagent pas en ligne (interceptionPourReseau copie des champs nommés).
function trajetVu(r, S){
  if(!r.trajets) r.trajets = [];
  const t = {depart:S.t0, vol:S.vol || CYCLE_GALERIE.vol, lourd:!!S.lourd, tir:null, rencontre:null, issue:null, abattuA:null};
  r.trajets.push(t);
  return t;
}
// Rencontre manquée : seul le défenseur l'apprend (le tireur n'est prévenu de rien de plus).
function rencontreManquee(v, r, impactT, trajet){
  r.rencontres++; r.impactT = impactT; r.t = temps;
  if(trajet) trajet.issue = 'manque';
  const reste = Math.max(1, Math.ceil(impactT - temps - 1e-6));
  notifier(v, 'Interception manquée — impact dans ' + reste + ' s.', 'alerte');
}
// Rencontre réussie : le marqueur au sol s'efface, chacun l'apprend selon son point de vue. credites : alliés
// qui comptent ce missile comme abattu par un allié, [{r, sansMunition, nouveau}] (sansMunition : il était compté
// « sans munition » ; nouveau : il n'avait pas encore eu son tour, le missile ne lui était pas encore compté).
function rencontreReussieA(v, r, tireur, fMarqueur, credites, trajet){
  r.rencontres++; r.abattus++; r.t = temps;
  if(trajet){ trajet.issue = 'abattu'; trajet.abattuA = temps - trajet.depart; }
  if(fMarqueur) fMarqueur.vie = 0;
  // En ligne (20 novembre 2026) : l'invité efface lui aussi le marqueur (effet réseau 'abattu', jamais passé à
  // effet()). En solo, journalReseau est nul : rien.
  if(fMarqueur && journalReseau && !journalMuet) journalReseau.effets.push({type:'abattu', x:fMarqueur.x, y:fMarqueur.y, duree:0, camp:tireur});
  for(const c of credites){
    const a = c.r;
    if(c.nouveau) a.missiles++;
    if(c.sansMunition) a.sansMunition--;
    a.parAllie++; a.t = temps;
    if(c.trajet) c.trajet.abattuA = temps - c.trajet.depart;   // abattu par un allié (écran d'altitude)
  }
  notifier('tous', w => w === v ? {texte:'Interception réussie : missile abattu.', genre:'succes'}
    : w === tireur ? {texte:'Missile intercepté !', genre:'alerte'}
    : allies(v, w) ? {texte:'Notre allié a abattu un missile ennemi.', genre:'succes'}
    : allies(tireur, w) ? {texte:'Le missile de notre allié a été intercepté.', genre:'info'} : null);
}

// =====================================================================
//  7. INTELLIGENCE ARTIFICIELLE (adversaire, camp I)
// =====================================================================
// En mission : construit (gère base et production), vagues {premiere, taille, croissance, intervalle}, cible {x,y}.
// État de l'IA : un par camp ordinateur (etatIA(id)). En mission, seul I est un ordinateur : la variable
// « ia » désigne son état (moteur de missions, configurerIA). En escarmouche, majIA fait tourner chaque
// camp ordinateur avec son propre état (économie, vagues, aviation, pouvoirs, cible du moment).
function nouvelEtatIA(){
  return {t:0, vague:7, premiereVague:210, revenu:1, indexVeh:0, indexInf:0, indexAvion:0, tourAvion:true, nAvions:0, besoin:null, active:true,
    construit:true, vagues:null, cible:null, prochaineVague:Infinity, nVagues:0, attenteVague:0, frappeT:0, campCible:null};
}
let etatsIA = {};
function etatIA(id){ return etatsIA[id] || (etatsIA[id] = nouvelEtatIA()); }
let ia = etatIA('I');
function reinitialiserIA(){ etatsIA = {}; ia = etatIA('I'); }

// Économie : ouvriers, chantiers, plan de construction, production.
// Collecteurs voulus par l'IA (rachetés quand ils sont détruits), selon la difficulté.
const IA_COLLECTEURS = {facile:2, normal:3, difficile:3, ultra:3};   // ultra : voir collecteursUltra
const IA_HELICOS = {facile:1, normal:2, difficile:3, ultra:3};   // hélicoptères d'appui voulus (escarmouche)
// Difficulté d'un camp ordinateur : la sienne (etatIA(id).niveau, posée par les outils de test pour un duel
// d'ordinateurs à difficultés différentes), sinon celle du menu. En mission, Ultra vaut Difficile.
function niveauIA(id){
  const E = etatsIA[id], n = (E && E.niveau) || difficulte;
  return n === 'ultra' && MISSION ? 'difficile' : n;
}
// Les règles réservées jusqu'ici à Difficile s'appliquent aussi à Ultra (même rythme, sans bonus de revenu).
function niveauDur(id){ const n = niveauIA(id); return n === 'difficile' || n === 'ultra'; }
function estUltra(id){ return !MISSION && niveauIA(id) === 'ultra'; }
// Lot « tous les bâtiments, pas de demi-tour » (26 novembre 2026, demande du propriétaire : « À partir de difficile et
// ultra, il faut que l'ennemi utilise tous les bâtiments (y compris galerie de tir et batterie de défense) et élabore
// de bonnes stratégies. Pas de bug style l'ennemi attaque puis repart. » ; mesures : travaux/ia-ultra/MESURES-BATIMENTS.md
// et MESURES-RETRAITES.md). Escarmouche seulement, Difficile et Ultra : Facile, Normale et les missions ne passent
// jamais par ces règles (lotIA faux). Réglages regroupés dans LOT_IA.
// Interrupteur d'essai (mesures en miroir, nouveau contre ancien) : etatIA(id).lotAncien, posé par les outils de
// verif-missions-moteur.js seulement ; vrai, le camp joue comme avant le lot.
function lotAncienIA(id){ const E = etatsIA[id]; return !!(E && E.lotAncien); }
function lotIA(id){ return !MISSION && niveauDur(id) && !lotAncienIA(id); }
function lotDifficileIA(id){ return lotIA(id) && niveauIA(id) === 'difficile'; }
const RESERVE_COLLECTEUR = 400;   // gardé de côté tant qu'il manque un collecteur (voir economieIA)
// Réglages du lot du 26 novembre 2026 (voir lotIA ; mesures : travaux/ia-ultra/MESURES-BATIMENTS.md) :
//   attenteAvion : s d'attente du premier avion (aéroport vide) après lesquelles Difficile n'y garde plus le prix d'un
//                  char avant lui : l'avion est acheté et le plan, qu'il retenait, reprend. Relevé avant le lot (graines
//                  fixes, Port-Calmes et Gorges) : l'aéroport posé vers 250-300 s, Difficile ne bâtissait presque plus
//                  rien d'autre de la partie (ni seconde caserne, ni seconde usine, ni défense fixe), y compris dans des
//                  parties de 25 minutes : tant que ses blindés tombaient, le prix d'un char (480) restait gardé avant
//                  l'avion, l'avion n'était jamais payé, et le plan restait bloqué derrière lui ;
//   attentePlan  : s d'attente après lesquelles le plan reprend même sans avion (1e9 : jamais). Essayé à 45 s : le plan
//                  repris tout de suite coûtait des parties en miroir (nouveau Difficile contre ancien, Port-Calmes et
//                  Gorges, 96 parties : 44 à 50 %) ; avec l'avion acheté d'abord : 50 à 56 % ;
//   calme        : vrai, ces deux levées attendent que Difficile ne soit pas en retard (enRetardIA) ;
//   avionSansChar : vrai, la levée attenteAvion porte sur le prix du char (faux : sans effet) ;
//   contact      : px de son objectif ; une unité d'assaut d'Ultra qui en est plus près n'est pas renvoyée vers le
//                  barycentre de son groupe ;
//   contactVague : px d'un bâtiment ennemi ; une unité de vague de Difficile qui en est plus près est « au contact »
//                  (la distance où la mesure juge qu'une unité a quitté la base ennemie) ;
//   menaceMin    : valeur de combat (valeurCombat) en deçà de laquelle une menace est « mineure » ;
//   depotMin, depotMax, depotLibre : champ visé par le dépôt avancé de Halden Difficile (au moins depotMin de minerai,
//                  à au plus depotMax px du QG, aucun dépôt à moins de depotLibre px) ; sans champ qui convient, pas
//                  de dépôt au plan ;
//   recul        : px ; une unité d'Ultra à longue portée en assaut ne recule plus au-delà de ce retard sur le
//                  barycentre de son groupe (elle tient sa place) ;
//   rappel       : part de la menace que nos unités restées à la base doivent couvrir avant qu'Ultra rappelle des
//                  unités engagées dans un assaut (1 : elles ne suffisent pas à elles seules) ;
//   apresUltra, epargneUltra : s de jeu après lesquelles Ultra épargne peu à peu (crédits par s) pour le prochain bâtiment
//                  de son plan (productionUltra).
const LOT_IA = {attenteAvion:45, attentePlan:1e9, calme:true, avionSansChar:true, contact:700, contactVague:1100, menaceMin:300,
  depotMin:600, depotMax:1500, depotLibre:450, depotsRebatis:2, recul:250, rappel:1, apresUltra:600, epargneUltra:4, epargneDifficile:4, ratioEpargne:1,
  retraiteTete:true, sansUsure:true, rejoindre:true, blesses:'recule', abriLoin:1000, reculBlesse:300, posteDefense:true};
//   blesses, abriLoin, reculBlesse : blessés d'un assaut d'Ultra dont l'abri est loin (replierBlessesUltra) ;
//   posteDefense : la défense d'Ultra respecte la position de tir d'une unité qui vient de reculer (defendreUltra).
//   retraiteTete, sansUsure, rejoindre : règles d'assaut d'Ultra du lot (forces jugées à la tête de l'assaut ; pas de
//                  retraite pour la seule usure ; unités libres qui rejoignent l'assaut), réglables une à une pour la mesure.
//   epargneDifficile, ratioEpargne : crédits par s épargnés par Difficile pour un bâtiment du plan qui suit l'aéroport
//                  (economieIA), seulement quand son armée vaut au moins ratioEpargne fois la plus forte armée hostile
//                  et qu'aucun ennemi n'est près de sa base (enRetardIA).

// Lot « règles » (1er décembre 2026). Deux interrupteurs de règle et deux réglages de la règle 2. Les interrupteurs
// (mortALElimination, riposteEnRoute) sont des interrupteurs d'ESSAI : toujours vrais en jeu ; seuls les outils chargés
// par ?verif les éteignent, pour rejouer les parties d'avant le lot. riposteArret est une variante d'essai (faux en jeu) ;
// riposteMemoire, une durée.
//   mortALElimination : un camp éliminé (escarmouche, en ligne ; jamais en mission) perd toutes ses unités (règle 1) ;
//   riposteEnRoute    : une unité armée en déplacement (ordres « aller » et « occuper ») tire sur l'agresseur qui
//                       l'a touchée, s'il est à sa portée, sans le poursuivre (règle 2) ;
//   riposteArret      : variante d'essai de la règle 2 (faux en jeu) : l'unité s'arrête pour tirer, puis repart ;
//   riposteMemoire    : s pendant lesquelles un agresseur reste mémorisé après son dernier coup.
// (Règle 3, même jour : dégâts des missiles de galerie relevés dans la table BATIMENTS ; pas d'interrupteur ici.)
const REGLES = {mortALElimination:true, riposteEnRoute:true, riposteArret:false, riposteMemoire:4};

// Difficile est-il en retard (lot du 26 novembre 2026) ? Son armée vaut moins de 0,8 fois la plus forte armée hostile, ou
// une unité ennemie armée au sol est à moins de 550 px d'un de ses bâtiments. Lecture seule.
// (Troisième passe : le relevé est fait une fois par réflexion, releveRetardIA ; enRetardIA(R, ratio) le lit.)
function releveRetardIA(id, armee, bats){
  const menace = ents.some(e => e.est === 'unite' && !e.mort && e.def.arme && !(e.def.avion && enVol(e)) && hostile(id, e.camp) && bats.some(b => dist(b, e) < 550));
  let moi = 0; for(const u of armee) moi += valeurCombat(u);
  return {menace, moi, fort:menace ? 0 : plusForteArmeeHostile(id)};
}
function enRetardIA(R, ratio){ return R.menace || R.moi < (ratio || 0.8) * R.fort; }
// Champ visé par le dépôt avancé de Halden Difficile (lot du 26 novembre 2026) : le plus proche du QG parmi ceux qui ont
// encore LOT_IA.depotMin de minerai, à au plus LOT_IA.depotMax px, sans dépôt (QG compris) à moins de LOT_IA.depotLibre
// px, et nettement plus près de notre QG que de tout bâtiment ennemi (même règle que le dépôt avancé d'Ultra). null :
// aucun. Lecture seule (ce que voit tout joueur).
function champDepotIA(id, bats, qg){
  if(!qg) return null;
  let best = null, bd = Infinity;
  for(const n of noeuds){
    if(n.reste < LOT_IA.depotMin || bats.some(b => b.def.depot && dist(b, n) < LOT_IA.depotLibre)) continue;
    const d = dist(qg, n);
    if(d > LOT_IA.depotMax || d >= bd) continue;
    if(ents.some(e => !e.mort && e.est === 'batiment' && e.camp !== 'N' && hostile(id, e.camp) && !estAnnexe(e) && dist(e, n) < d*1.25)) continue;   // (extracteur, immeuble : pas une base)
    // (Troisième passe : pas de champ gardé par des unités ennemies armées à moins de 600 px.)
    if(ents.some(e => !e.mort && e.est === 'unite' && e.def.arme && !e.def.ouvrier && !(e.def.avion && enVol(e)) && hostile(id, e.camp) && dist(e, n) < 600)) continue;
    bd = d; best = n;
  }
  return best;
}
// Point où chercher la place du dépôt avancé : 120 px en deçà du champ, côté QG (comme centreChantierUltra).
function centreDepotIA(n, qg){
  const dx = qg.x - n.x, dy = qg.y - n.y, d = Math.hypot(dx, dy) || 1;
  return {x:n.x + dx/d*120, y:n.y + dy/d*120};
}
const IA_OUVRIERS_MAX = 4;
function economieIA(C, F, bats, ouvriers, armee, qg){
  const ia = etatIA(C.id);
  const libre = o => !o.ordre || o.ordre.type === 'reparer';
  const chantiers = bats.filter(b => b.enCours);
  for(const b of chantiers){
    if(!ouvriers.some(o => o.ordre && o.ordre.type === 'construire' && o.ordre.bat === b)){
      const o = ouvriers.find(libre);
      if(o){ o.ordre = {type:'construire', bat:b}; o.chemin = null; }
    }
  }
  // Ouvriers sans ordre : réparation d'un bâtiment entamé (n'importe où dans la base).
  for(const o of ouvriers) if(!o.ordre){ const r = batimentAReparer(o, 1400); if(r) o.ordre = {type:'reparer', bat:r}; }
  // Collecteurs : ils travaillent seuls (majCollecteur) ; l'IA en rachète tant qu'il reste du minerai.
  const collecteurs = ents.filter(e => e.camp === C.id && e.est === 'unite' && !e.mort && e.def.collecteur).length;
  // Collecteurs en file : au QG et dans les dépôts (qui en produisent aussi, novembre 2026).
  const prodC = bats.filter(b => !b.enCours && (F.production[b.type] || []).includes('collecteur'));
  const enFileC = prodC.reduce((n, b) => n + b.file.filter(t => t === 'collecteur').length, 0);
  const U = estUltra(C.id);   // difficulté Ultra (section 7 ter) : mêmes règles, meilleures décisions
  const voulu = noeuds.some(n => n.reste > 0) ? (U ? collecteursUltra(C.id, bats) : (IA_COLLECTEURS[niveauIA(C.id)] || 3)) : 0;
  // Rachat des collecteurs avant tout le reste : tant qu'il en manque, RESERVE_COLLECTEUR est gardé de
  // côté (bâtiments, avions et unités n'y touchent pas). Avant, réserves vides, l'IA ne les rachetait
  // plus et son revenu s'effondrait.
  const manqueC = prodC.length > 0 && collecteurs + enFileC < voulu && autorise('unites', 'collecteur');
  const gardeC = manqueC ? (U ? gardeCollecteurUltra(C.id, collecteurs) : RESERVE_COLLECTEUR) : 0;
  if(manqueC){
    const p = prodC.filter(b => !b.file.length).sort((a, c) => (a.type === 'qg' ? 0 : 1) - (c.type === 'qg' ? 0 : 1))[0];
    if(p) commander(p, 'collecteur');
    // Plus aucun collecteur ni en service ni en file : aucune autre dépense (bâtiments, unités, avions,
    // épargne d'avion) tant que le premier n'est pas commandé (revenu de secours : voir revenuSecours).
    if(collecteurs === 0 && !prodC.some(b => b.file.includes('collecteur'))) return;
  } else if(qg && !qg.enCours && qg.file.length < 1 && ouvriers.length < (U ? ouvriersUltra(C.id, ouvriers.length) : IA_OUVRIERS_MAX)) commander(qg, F.ouvrier);
  // L'aéroport vient une fois la base complète (deux casernes, deux bâtiments spéciaux, une usine),
  // avant la seconde usine et la défense fixe : placé tout à la fin, il n'arrivait qu'après dix
  // minutes de jeu et l'ordinateur ne volait presque jamais. Interdit en mission, sauf mission qui
  // l'autorise (voir autorise) : le plan des missions actuelles est donc inchangé.
  // (Aéroport avancé d'un cran, avant la seconde caserne : il arrivait vers 5 minutes et l'adversaire le
  // rasait avant la première sortie.)
  // Batterie mixte (novembre 2026) : en fin de plan, après la défense fixe ; interdite en mission.
  // (Essai du 13 novembre 2026 : en dernier, l'ordinateur n'en bâtissait aucune en 15 minutes, faute de
  // réserves ; elle passe donc juste après l'aéroport dès que l'adversaire a un aéroport ou des appareils.)
  const menaceAir = ents.some(e => !e.mort && hostile(C.id, e.camp) && e.camp !== 'X' &&
    ((e.est === 'batiment' && e.def.aeroport) || (e.est === 'unite' && e.def.aerien)));
  const plan = (U ? planUltra(C.id, F, bats, menaceAir)
    : menaceAir ? ['caserne', F.special, 'usine', F.special, 'aeroport', 'batterie', 'caserne', 'usine', F.defense]
                : ['caserne', F.special, 'usine', F.special, 'aeroport', 'caserne', 'usine', F.defense, 'batterie'])
    .filter(t => t && BATIMENTS[t] && ((t !== 'aeroport' && t !== 'batterie') || autorise('batiments', t)));
  // Lot du 26 novembre 2026 : Halden Difficile met aussi un dépôt avancé à son plan, avant sa défense fixe (après la
  // seconde usine), quand un champ éloigné le justifie (champDepotIA) ; il sert alors de point de déchargement (relevé
  // avant le lot : aucun dépôt chez Halden Difficile, le dépôt n'étant pas dans son plan). Karsk a déjà le sien (son
  // bâtiment spécial).
  // (Troisième passe, relecture du 26 novembre 2026 : le champ n'est cherché que s'il ne reste aucun dépôt ; un dépôt perdu
  // n'est rebâti que LOT_IA.depotsRebatis fois dans la partie, et jamais près d'unités ennemies armées : voir champDepotIA.)
  ia.champDepot = null;
  if(!U && lotDifficileIA(C.id) && F.special !== 'depot' && (F.extras || []).includes('depot') && autorise('batiments', 'depot')){
    const depots = bats.filter(b => b.type === 'depot'), vus = ia.depotsVus || (ia.depotsVus = {});
    for(const d of depots) vus[d.id] = true;
    const perdus = Object.keys(vus).length - depots.length;
    if(!depots.length && perdus <= LOT_IA.depotsRebatis){
      const n = champDepotIA(C.id, bats, qg), i = plan.indexOf(F.defense);
      if(n && i >= 0){ ia.champDepot = n; plan.splice(i, 0, 'depot'); }
    }
  }
  // Galerie de tir (novembre 2026, option cochée seulement) : ajoutée au plan selon le niveau (§ 9.1).
  if(galeriesActives()) ajouterGalerieAuPlan(C.id, F, plan, U);
  // Aviation : avion à commander (null : rien pour l'instant). Un aéroport prêt, avec une place libre
  // et rien en commande, veut un chasseur si le joueur a des appareils et qu'elle n'en a pas (urgent),
  // sinon des avions d'attaque. Le tout premier avion passe avant la suite du plan de construction.
  const aero = bats.find(b => b.def.aeroport && !b.enCours && !b.file.length && avionsDe(b).length < PLACES_AEROPORT.length);
  let avionVoulu = null, urgent = false;
  if(aero){
    // Chasseur seulement contre une aviation adverse réelle : un avion en vol, ou en production dans un
    // aéroport adverse (les drones ne comptent pas : le F-15 ne leur sert à rien de plus qu'un Rafale).
    const aviationAdverse = ents.some(e => !e.mort && hostile(C.id, e.camp) &&
      ((e.est === 'unite' && e.def.avion && enVol(e)) || (e.est === 'batiment' && e.def.aeroport && e.file.some(t => UNITES[t] && UNITES[t].avion))));
    urgent = aviationAdverse && !ents.some(e => e.camp === C.id && e.type === 'f15' && !e.mort);
    avionVoulu = urgent ? 'f15' : IA_AVIONS[ia.indexAvion % IA_AVIONS.length];
    if(!autorise('unites', avionVoulu)) avionVoulu = null;
    // Ultra : un avion seulement s'il sert (chasseur contre une aviation adverse, ou frappe quand l'armée de
    // terre est formée et que l'antiaérien adverse reste faible).
    if(U && avionVoulu && !avionUtileUltra(C.id, urgent, armee)) avionVoulu = null;
  }
  // « Premier avion » : aussi quand l'aéroport s'est vidé (avions abattus) ; il repasse avant les bâtiments.
  const premierAvion = !!avionVoulu && (ia.nAvions === 0 || avionsDe(aero).length === 0);
  ia.besoin = null;
  let iBesoin = -1;   // rang du bâtiment voulu dans le plan
  // Galerie de tir (novembre 2026, option cochée) : l'attente du premier avion ne retient pas la galerie (la
  // galerie seule depuis le lot 3 : voir plus bas) ; les autres bâtiments attendent toujours l'avion. (Essai du 18 novembre 2026 : l'ordinateur Difficile, réserves dépensées en
  // unités, n'achetait jamais ce premier avion ; la galerie, placée après l'aéroport, n'était donc jamais
  // bâtie.) Option décochée : galerieLibre est faux et la condition est exactement celle d'avant.
  const galerieLibre = premierAvion && galeriesActives() && !!F.galerie && plan.includes(F.galerie);
  // Galerie de tir, lot 3 (19 novembre 2026, défauts 1 et 2 ; Normale et Difficile, option cochée) : la galerie
  // ne bloque plus le plan. Dès l'aéroport bâti, son prix est épargné peu à peu (epG, galerieDueIA), sauf quand
  // l'ordinateur est en difficulté ; tant que l'épargne ne l'atteint pas, le plan passe au bâtiment suivant, comme
  // option décochée, et ni ce bâtiment, ni les deux premiers avions, ni le premier hélicoptère, ni les deux
  // premiers chars ne prennent cette épargne. (Mesures du 19 novembre 2026, 90 parties à graine fixe, 9
  // affrontements × graines 1 à 10, 900 s, parties finies option décochée : avec son prix retenu d'un coup,
  // 59 % finissaient encore option cochée, durée médiane + 54 % ; épargne progressive mais plan toujours bloqué
  // derrière la galerie : 66 % et + 28 %, et presque plus aucune galerie ; réglage retenu : 69 % et + 28 %, 83 %
  // et + 11 % une fois le défaut 4 du cahier corrigé, voir IA_GALERIE.)
  // Option décochée, ou Ultra : galDue vaut SANS_GALERIE_DUE, la boucle et les seuils sont ceux d'avant.
  const galDue = !U && galeriesActives() ? galerieDueIA(C, F, plan, bats, armee, gardeC) : SANS_GALERIE_DUE;
  const epG = galDue.ep;
  // Défense antimissile (19 novembre 2026, cahier § 11.4 ; option cochée, Normale et au-dessus) : quand un camp
  // hostile a une galerie, la batterie puis les radars sont épargnés peu à peu (epD), comme la galerie ; epGD, la
  // somme des deux épargnes, est gardée partout où epG l'était. Option décochée : epD vaut 0 et epGD vaut epG.
  // La défense passe avant sa propre galerie : son épargne n'est bornée que par la réserve du collecteur (gardeC),
  // et la galerie ne la prend pas (voir plus bas). (Relevé du 19 novembre 2026, Difficile contre Difficile, graine
  // 25 : bornée aussi par l'épargne de la galerie, celle de la batterie retombait sans cesse et Karsk n'avait
  // toujours rien posé 270 s après le chantier de la galerie adverse.)
  // (Correction du 20 novembre 2026, constat du contrôle : la défense passait toujours avant sa propre galerie, ce
  // qui lui coûtait des galeries et des fins de partie. Elle attend maintenant que sa galerie soit posée, sauf s'il
  // a déjà subi un tir de galerie : voir defenseDueIA.)
  const veutGalerie = !!F.galerie && plan.includes(F.galerie);
  const defD = galeriesActives() ? defenseDueIA(C, bats, armee, gardeC, galDue, veutGalerie) : SANS_DEFENSE_DUE;
  // Projet lourd (25 novembre 2026, Difficile et Ultra, option cochée, après LOURD_IA.apres s) : son épargne est
  // gardée avec les deux autres. 0 option décochée, à Normale et Facile, et avant LOURD_IA.apres.
  const epL = galeriesActives() ? projetLourdIA(C, bats, armee, gardeC) : 0;
  const epD = defD.ep, epGD = epG + epD + epL;
  // Lot du 26 novembre 2026 (Difficile, escarmouche) : passé LOT_IA.attenteAvion s d'attente du premier avion, le prix
  // d'un char n'est plus gardé avant lui (avionLibere, voir l'achat de l'avion plus bas) : il est acheté, et le plan,
  // qu'il retenait, reprend. Passé LOT_IA.attentePlan s (planLibere), les bâtiments suivants passent même sans avion
  // (l'épargne de l'avion reste). Ailleurs : faux, comme avant.
  let avionLibere = false, planLibere = false, releveR = null;
  const retardR = () => releveR || (releveR = releveRetardIA(C.id, armee, bats));   // une fois par réflexion au plus
  if(lotDifficileIA(C.id)){
    if(!premierAvion) ia.attenteAvionT = null;
    else if(ia.attenteAvionT == null) ia.attenteAvionT = temps;
    else {
      const attente = temps - ia.attenteAvionT, calme = !(LOT_IA.calme && enRetardIA(retardR()));
      avionLibere = attente > LOT_IA.attenteAvion && calme;
      planLibere = attente > LOT_IA.attentePlan && calme;
    }
  }
  if(!chantiers.length && (!premierAvion || galerieLibre || planLibere)){
    const compte = {};
    // Galerie épargnée : elle passe avant les bâtiments manquants qui la précèdent (batterie qui attend le
    // premier avion, bâtiment détruit) ; sinon elle est sautée (lot 3). Option décochée : galDue.due est faux.
    if(galDue.due && galDue.quoi === 'galerie' && epG >= BATIMENTS[F.galerie].cout){ ia.besoin = F.galerie; iBesoin = plan.indexOf(F.galerie); }
    else for(let i = 0; i < plan.length; i++){
      const t = plan[i];
      compte[t] = (compte[t]||0) + 1;
      if(bats.filter(b => b.type === t).length < compte[t]){
        if(galDue.due && BATIMENTS[t].galerie) continue;   // galerie pas encore épargnée (lot 3)
        ia.besoin = t; iBesoin = i; break;
      }
    }
    // (Lot 3, 19 novembre 2026, défaut 4 : l'exception ne vaut plus que pour la galerie elle-même. Avant, la
    // batterie placée entre l'aéroport et la galerie passait aussi, et l'option changeait l'ordinateur au-delà
    // des galeries. Relevé : Difficile contre Difficile, graine 2, deux batteries posées à 361 s et 390 s,
    // aéroport encore vide, aucune option décochée. Mesure de l'étape 1 avec cette seule exception : parties
    // finies encore finies 69 % → 83 %. Contrôle de l'étape 2, chantiersPartieGaleries, DH-DK, DH-NK, NK-DH, NH-NK
    // × graines 1 à 5 : sans cette ligne, 19 parties sur 20 avec batterie, caserne, usine, relais ou tourelle
    // bâtis pendant l'attente du premier avion ; avec elle, 0 sur 20.)
    if(galerieLibre && !planLibere && iBesoin !== plan.indexOf(F.galerie)){ ia.besoin = null; iBesoin = -1; }
    // Ultra sous la menace : seuls les bâtiments vitaux (première caserne, première usine, batterie contre
    // des appareils ou le vaisseau) ; le reste attend, et son prix n'est pas mis de côté.
    if(U && ia.besoin && !batimentPermisUltra(C.id, ia.besoin, bats)){ ia.besoin = null; iBesoin = -1; }
    if(ia.besoin){
      const D = BATIMENTS[ia.besoin];
      const ok = !D.requiert || bats.some(b => b.type === D.requiert && !b.enCours);
      // (Galerie de tir, novembre 2026 : une seule par camp, chantier compris, comme pour le joueur. Sans
      // galerie dans le plan, D.galerie est faux et rien ne change.)
      // (Lot 3 : un autre bâtiment ne prend pas l'épargne de la galerie, epG ; 0 option décochée.)
      // (Défense antimissile : ni la galerie ni un autre bâtiment ne prennent l'épargne de la défense, epD.)
      if(ok && C.reserves - gardeC - (D.galerie ? epD : epGD) >= D.cout && ouvriers.length >= 1 && (!D.galerie || !empechementGalerie(C.id, ia.besoin))){
        // (Lot 3, défaut 5 : la galerie a sa propre recherche d'emplacement, emplacementGalerieIA. Option décochée,
        // D.galerie est toujours faux : même appel qu'avant, dans le même ordre.)
        const pos = D.galerie ? emplacementGalerieIA(C.id, ia.besoin, qg || bats[0])
          : trouverEmplacement(ia.besoin, U ? centreChantierUltra(C.id, ia.besoin, qg || bats[0])
            : ia.besoin === 'depot' && ia.champDepot && qg ? centreDepotIA(ia.champDepot, qg) : (qg || bats[0]));   // (dépôt avancé : lot du 26 novembre 2026)
        // (Extracteurs, 25 novembre 2026 : faute d'ouvrier libre, un ouvrier qui ne capture pas passe d'abord ; sans
        // capture en cours, c'est ouvriers[0] comme avant.)
        const o = ouvriers.find(libre) || ouvriers.find(u => !(u.ordre && u.ordre.type === 'capturer')) || ouvriers[0];
        if(pos && o){
          const nb = construireBatiment(C.id, ia.besoin, pos.c, pos.r, [o]);
          if(nb && D.galerie) noterGalerieIA(C.id, {quoi:'chantier', x:Math.round(nb.x), y:Math.round(nb.y)});
        }
      }
    }
  }
  // Défense antimissile (option cochée) : batterie ou radar posé quand son épargne est complète et qu'aucun chantier
  // n'est en cours (y compris celui que le plan vient peut-être d'ouvrir). Option décochée : defD.due est faux.
  if(defD.due) construireDefenseIA(C, defD, bats, ouvriers, qg, gardeC);
  // Réserve gardée pour le prochain bâtiment du plan, sauf pour ceux qui suivent l'aéroport (seconde
  // usine, défense fixe) : ils ne retiennent plus l'achat des avions ni des unités.
  const iAero = plan.indexOf('aeroport');
  // (Exception : la batterie mixte, sinon jamais financée — avions et hélicoptères passaient toujours avant.)
  // (Galerie de tir, novembre 2026 : financée comme la batterie ; sans galerie dans le plan, le dernier terme
  // est toujours vrai.)
  const apresAero = iAero >= 0 && iBesoin > iAero && ia.besoin !== 'batterie' && !(ia.besoin && BATIMENTS[ia.besoin].galerie);
  // (Avant les collecteurs, le seuil était « six ouvriers » : l'économie installée.)
  // (Galerie de tir, lot 3, 19 novembre 2026 : pour Normale et Difficile, l'épargne progressive epG remplace son
  // prix entier, et elle est gardée quel que soit le bâtiment voulu. Option décochée, D.galerie est toujours faux
  // et epG vaut 0 : même calcul qu'avant.)
  let reserveMin = (ia.besoin && collecteurs >= 2 && !apresAero
    ? (BATIMENTS[ia.besoin].galerie && !U ? 0 : BATIMENTS[ia.besoin].cout) : 0) + gardeC + epGD;   // epGD : défense comprise (0 option décochée)
  // Lot du 26 novembre 2026 (Difficile) : un bâtiment du plan qui suit l'aéroport (seconde caserne, seconde usine, dépôt,
  // défense fixe, batterie) a son prix épargné peu à peu (LOT_IA.epargneDifficile par s), sauf quand Difficile est en
  // retard (enRetardIA) ; sans cela il n'était payé que lorsque l'argent dormait, c'est-à-dire presque jamais. Ailleurs :
  // rien, comme avant.
  if(lotDifficileIA(C.id)){
    const dtE = ia.epBatT == null ? 0 : Math.min(2, Math.max(0, temps - ia.epBatT));
    ia.epBatT = temps;
    if(ia.besoin && apresAero && !BATIMENTS[ia.besoin].galerie){
      // (Troisième passe, relecture : en retard, l'épargne n'est plus retenue du tout, comme celle de la galerie, pour que
      // Difficile puisse produire de quoi se défendre ; elle est aussi plafonnée aux réserves du moment.)
      const enRetard = enRetardIA(retardR(), LOT_IA.ratioEpargne);
      if(!enRetard) ia.epBat = (ia.epBat || 0) + LOT_IA.epargneDifficile*dtE;
      ia.epBat = Math.min(BATIMENTS[ia.besoin].cout, ia.epBat || 0, Math.max(0, C.reserves - reserveMin));
      if(!enRetard) reserveMin += ia.epBat;
    } else ia.epBat = 0;
  }
  const infanterie = armee.filter(u => u.def.forme === 'infanterie').length;
  const aUsine = bats.some(b => b.type === 'usine' && !b.enCours);
  // Blindés de combat (armés, au sol, hors DCA et dépannage). Hors mission, tant qu'il y en a moins de
  // trois et qu'une usine est libre, le prix d'un char est mis de côté avant les avions (sauf chasseur
  // urgent) et les hélicoptères (13 novembre 2026 : avec un revenu d'environ 10 par seconde, l'ordinateur
  // n'alignait qu'un ou deux blindés en 10 minutes).
  const blindeCombat = t => !!(UNITES[t] && UNITES[t].arme && UNITES[t].sol && !UNITES[t].aerien && UNITES[t].forme !== 'infanterie');
  const blindes = armee.filter(u => blindeCombat(u.type)).length;
  const reserveChar = !MISSION && blindes < 3 && bats.some(b => b.type === 'usine' && !b.enCours && !b.file.length) ? 480 : 0;
  // Aviation d'abord : l'avion voulu est acheté dès que les réserves le permettent. D'ici là son prix
  // est mis de côté (« epargne » : les usines attendent), mais une fois sur deux seulement : après
  // chaque avion, un véhicule passe avant l'avion suivant (ia.tourAvion), pour que l'armée de terre
  // ne soit pas sacrifiée. Un avion à la fois.
  let epargne = 0;
  // Tant que l'aéroport a moins de deux avions, l'avion voulu est acheté dès que les réserves couvrent
  // son prix (ni tour de rôle ni réserve de bâtiment). En difficile, plus de véhicule obligatoire entre
  // deux avions.
  if(!aUsine || niveauDur(C.id)) ia.tourAvion = true;
  const peuDAvions = !!aero && avionsDe(aero).length < 2;
  if(avionVoulu && (urgent || premierAvion || ia.tourAvion || peuDAvions)){
    // (Lot 3, 19 novembre 2026 : les deux premiers avions ne prennent pas non plus l'épargne de la galerie, epG,
    // 0 option décochée ; relevé du même jour : sans cela, elle retombait de 700 à 0 à chaque achat d'appareil.)
    // (Lot du 26 novembre 2026, Difficile : passé l'attente du premier avion, le prix d'un char n'est plus gardé avant
    // lui ; relevé avant le lot : l'aéroport de Difficile ne faisait sortir un appareil que dans 5 parties longues sur 18.)
    if(C.reserves - UNITES[avionVoulu].cout >= (peuDAvions ? gardeC + epGD : reserveMin) + (urgent || (LOT_IA.avionSansChar && avionLibere && premierAvion) ? 0 : reserveChar)){
      if(commander(aero, avionVoulu)){ ia.tourAvion = false; ia.nAvions++; if(!urgent) ia.indexAvion++; }
    } else if(premierAvion || peuDAvions || armee.length >= 6) epargne = UNITES[avionVoulu].cout;
  }
  // (Lot du 26 novembre 2026, Difficile : passé l'attente, l'épargne du premier avion retient aussi les chars prioritaires ;
  // sans cela, l'usine reprenait chaque crédit dès qu'il rentrait et l'avion n'était toujours pas payé. Faux ailleurs.)
  const avionPrioritaire = LOT_IA.avionSansChar && avionLibere && premierAvion && epargne > 0;
  // Hélicoptères d'appui (novembre 2026) : IA_HELICOS selon la difficulté, en alternant mitrailleur et
  // lance-missiles ; ils rejoignent l'armée de terre (vagues, défense). Le premier est acheté dès que les
  // réserves le couvrent (hors rachat de collecteur) ; les suivants passent après l'avion voulu.
  // (Premier essai : seulement après l'épargne des avions ; en 18 minutes l'ordinateur n'en achetait aucun.)
  const mesHelicos = armee.filter(u => u.def.forme === 'helico').length + bats.reduce((n, b) => n + b.file.filter(t => UNITES[t] && UNITES[t].forme === 'helico').length, 0);
  const aeroH = bats.find(b => b.def.aeroport && !b.enCours && b.file.length < 2 && !helicosPlein(b));
  if(aeroH && armee.length >= 4 && mesHelicos < (IA_HELICOS[niveauIA(C.id)] || 2) && !U){   // Ultra : hélicoptères choisis par productionUltra
    const types = (F.helicos || []).filter(t => autorise('unites', t));
    if(types.length){
      const t = types[(ia.indexHelico || 0) % types.length];
      const seuil = (mesHelicos === 0 ? gardeC + epGD : reserveMin + epargne) + reserveChar;   // epG : lot 3, comme les avions (epGD : défense comprise)
      if(C.reserves - UNITES[t].cout >= seuil && commander(aeroH, t)) ia.indexHelico = (ia.indexHelico || 0) + 1;
    }
  }
  // Appareils adverses (drones, hélicoptères, avions en vol ou en production) et DCA du camp : la DCA
  // n'est produite que contre une menace aérienne réelle, une par tranche de deux appareils adverses
  // (quatre au plus) ; la Sentinelle de la liste de Karsk reste produite à son tour s'il y a des appareils.
  // (Essai du 13 novembre 2026 : les files des aéroports adverses comptaient aussi ; face à un joueur
  // qui garnissait les siennes, toute la production de l'usine partait en DCA, 3 Sentinelles et aucun
  // char en 10 minutes. Désormais : appareils existants seulement, et DCA plafonnée au tiers des
  // véhicules produits par le camp, ia.nVeh et ia.nDCA.)
  const appareilsAdverses = ents.filter(e => !e.mort && e.est === 'unite' && e.def.aerien && e.def.forme !== 'vaisseauMere' && hostile(C.id, e.camp)).length;
  const enFile = t => bats.reduce((n, b) => n + b.file.filter(x => x === t).length, 0);
  const mesDCA = armee.filter(u => u.type === F.antiair).length + enFile(F.antiair);
  ia.nVeh = ia.nVeh || 0; ia.nDCA = ia.nDCA || 0;
  const dcaPermise = () => (ia.nDCA + 1) * 3 <= ia.nVeh + 1;   // après cette commande, au plus un tiers de DCA
  // Véhicules à dépanner (hélicoptères compris).
  const aDepanner = armee.filter(u => u.def.forme !== 'infanterie' && !u.def.repare && u.def.arme).length;
  const [repInf, repVeh] = (F.reparateurs || []).map(t => autorise('unites', t) ? t : null);
  // Galerie de tir (novembre 2026, option cochée seulement) : un missile à commander, au-delà de la réserve
  // de sécurité (collecteur à racheter, bâtiment du plan, plus reserveMissile du niveau) (§ 9.2). (Essai du
  // 18 novembre 2026 : en gardant aussi l'épargne d'un avion et le prix d'un char, aucun ordinateur n'a
  // commandé un seul missile en six minutes de galerie debout.)
  if(galeriesActives()) fabriquerMissileIA(C, bats, reserveMin);
  // Munitions de la Batterie Parasol (19 novembre 2026, § 11.4), au-delà de la réserve du collecteur seulement.
  if(galeriesActives()) munitionsDefenseIA(C, gardeC);
  // Ultra : production par analyse de l'adversaire (contres, réparateurs, DCA), sans les tours de rôle.
  if(U){ productionUltra(C, F, bats, armee, gardeC, reserveMin, epargne); return; }
  // Char attendu par une usine libre : la caserne le laisse passer (sinon les fantassins, moins chers,
  // prenaient chaque crédit dès qu'il rentrait et l'usine ne produisait jamais).
  let charAttendu = 0;
  for(const b of MISSION ? bats : bats.slice().sort((a, c) => (c.type === 'usine') - (a.type === 'usine'))){   // usines d'abord (hors mission)
    if(b.enCours || b.file.length >= 2) continue;
    let choix = null, dcaUrgente = false, prioriteChar = false;
    if(b.type === 'caserne'){
      // Mélange d'infanterie (F.iaInfanterie), limité à ce que la mission autorise.
      if(!aUsine || infanterie < 8 || C.reserves > 900){
        const liste = (F.iaInfanterie || []).filter(t => autorise('unites', t));
        choix = liste.length ? liste[(ia.indexInf || 0) % liste.length] : F.production.caserne[0];   // repli : comme avant
        // Soutien : deux fantassins réparateurs dès que l'infanterie compte cinq hommes.
        if(repInf && infanterie >= 5 && armee.filter(u => u.type === repInf).length < 2 && (ia.indexInf || 0) % 3 === 2) choix = repInf;
      }
    } else if(b.type === 'usine'){
      // (En mission, liste et règles d'avant novembre 2026 : les huit missions ne changent pas.)
      const liste = MISSION ? F.iaVehicules : F.iaVehicules.filter(t => autorise('unites', t));
      choix = liste.length ? liste[ia.indexVeh % liste.length] : null;
      const dcaOk = F.antiair && autorise('unites', F.antiair);
      // DCA : seulement contre des appareils adverses (sinon un char à la place).
      if(choix === F.antiair && (!appareilsAdverses || (!MISSION && !dcaPermise()))) choix = liste.find(t => t !== F.antiair) || null;
      if(!MISSION && dcaOk && appareilsAdverses >= 1 && mesDCA < Math.min(4, Math.ceil(appareilsAdverses/2)) && dcaPermise()){ choix = F.antiair; dcaUrgente = true; }
      // Mode Surprises : face au vaisseau-mère, un véhicule sur deux est l'antiaérien de la faction.
      if(dcaOk && ia.indexVeh % 2 === 0 && vaisseauMere()) choix = F.antiair;
      // Dépannage : un véhicule réparateur (deux en difficile) dès trois véhicules armés (hélicoptères
      // compris : il les répare aussi), dont deux blindés de combat. (Avant : trois véhicules au sol
      // hors hélicoptères, jamais atteint tant que l'usine ne faisait que de la DCA.)
      else if(repVeh && aDepanner >= 3 && blindes >= 2 && armee.filter(u => u.type === repVeh).length + enFile(repVeh) < (niveauDur(C.id) ? 2 : 1)) choix = repVeh;
      // Production de blindés garantie hors mission : moins de quatre blindés de combat, le char passe
      // avant l'épargne d'un avion et la caserne l'attend ; moins de deux, il passe aussi avant le
      // prochain bâtiment du plan (à moins de trois, l'aéroport arrivait une minute plus tard) (revenu d'environ 10 par seconde : sinon l'aéroport, la batterie et
      // les fantassins prenaient tout et l'ordinateur n'alignait qu'un char en 10 minutes).
      // (Le véhicule de dépannage aussi passe avant l'épargne : sinon il bloquait l'usine.)
      prioriteChar = !MISSION && ((blindeCombat(choix) && blindes < 4) || (choix && choix === repVeh));
      if(prioriteChar && !b.file.length) charAttendu = Math.max(charAttendu, UNITES[choix].cout);
    }
    // L'épargne pour un avion retient les usines, et les casernes dès que quatre fantassins gardent la base.
    // La DCA réclamée par des appareils adverses passe avant (seul le rachat d'un collecteur la retient).
    const seuil = dcaUrgente && choix === F.antiair ? gardeC
      : prioriteChar ? (blindes < 2 && blindeCombat(choix) ? gardeC + epGD : reserveMin) + (avionPrioritaire ? epargne : 0)   // epG : lot 3, 0 option décochée (epGD : défense comprise) ; avionPrioritaire : lot du 26 novembre 2026
      : reserveMin + (b.type === 'usine' || infanterie >= 4 ? epargne : 0) + (b.type === 'caserne' && infanterie >= 4 ? charAttendu : 0);
    if(choix && C.reserves - UNITES[choix].cout >= seuil){
      const ok = commander(b, choix);
      if(ok && b.type === 'usine'){ ia.indexVeh++; ia.tourAvion = true; ia.nVeh++; if(choix === F.antiair) ia.nDCA++; }
      if(ok && b.type === 'caserne') ia.indexInf = (ia.indexInf || 0) + 1;
    }
  }
}
// ---------- Extracteurs : capture par l'ordinateur (25 novembre 2026, lot 3) ----------
// Sans triche : le même ordre « capturer » que le joueur (executerOrdre, mêmes contrôles). Par niveau : pres = rayon
// (px, depuis le QG) où il capture sans condition ; loin = rayon où il va plus loin s'il n'y a pas d'armée ennemie
// (unité armée hostile) à moins de armee px de la cible (0 : jamais). Facile : absent, il ne capture pas.
// Jamais quand la base est menacée (unité armée hostile à moins de menace px d'un de ses bâtiments) ; un seul ouvrier
// en capture à la fois, et seulement s'il en reste au moins un autre pour construire.
const IA_CAPTURE = {
  normal:   {pres:1000, loin:0},
  difficile:{pres:1000, loin:2600},
  ultra:    {pres:1000, loin:2600},
};
// conteste : s de capture contestée avant d'abandonner ; attente : s avant de retenter un extracteur abandonné ou
// où l'ouvrier envoyé est mort (sans cela l'ordinateur y sacrifiait ses ouvriers l'un après l'autre).
const IA_CAPTURE_ZONES = {menace:600, armee:700, conteste:15, attente:120};
function captureIA(id, bats, ouvriers, qg){
  const R = IA_CAPTURE[niveauIA(id)];
  if(!R || !qg || MISSION || ouvriers.length < 2) return;
  const M = IA_CAPTURE_ZONES;
  if(!ents.some(b => !b.mort && b.def.extracteur)) return;                 // carte sans extracteur : rien, aucun état
  const E = etatIA(id), K = E.capture || (E.capture = {ouvrier:null, bat:null, contesteT:null, attente:{}});
  const enCours = ouvriers.find(o => o.ordre && o.ordre.type === 'capturer');
  if(enCours){                                                             // un seul à la fois
    const b = enCours.ordre.bat;
    K.ouvrier = enCours.id; K.bat = b ? b.id : null;
    // Capture contestée trop longtemps : il renonce et n'y revient pas avant un moment.
    if(b && b.capture && b.capture.conteste){
      if(K.contesteT == null) K.contesteT = temps;
      else if(temps - K.contesteT > M.conteste){
        executerOrdre(id, {type:'arret', ids:[enCours.id]});
        K.attente[b.id] = temps + M.attente; K.contesteT = null; K.ouvrier = null;
      }
    } else K.contesteT = null;
    return;
  }
  // L'ouvrier envoyé est mort en route ou sur place : cet extracteur est gardé, on attend avant d'y retourner.
  if(K.ouvrier != null){
    const w = ents.find(e => e.id === K.ouvrier);
    if((!w || w.mort) && K.bat != null) K.attente[K.bat] = temps + M.attente;
    K.ouvrier = null; K.contesteT = null;
  }
  const cibles = [];
  for(const b of ents){
    if(b.mort || !b.def.extracteur || refusCapture(id, b) || K.attente[b.id] > temps) continue;
    if(b.capture && (b.capture.equipe === equipeDe(id) || b.capture.conteste)) continue;   // déjà pris en main, ou disputé
    cibles.push(b);
  }
  if(!cibles.length) return;
  const libres = ouvriers.filter(o => !o.ordre || o.ordre.type === 'reparer');
  if(!libres.length) return;
  // Menace : unité armée hostile, ou défense fixe armée hostile (tourelle, bunker, batterie).
  // (Immeuble hostile occupé, lot 4 : il tire, il garde la cible comme une défense armée.)
  const armeHostile = e => !e.mort && hostile(id, e.camp) && ((!!e.def.arme && !e.def.ouvrier && (e.est === 'batiment' ? !e.enCours : e.est === 'unite' && !(e.def.avion && enVol(e))))
    || !!(e.occupants && e.occupants.length));
  for(const e of ents) if(armeHostile(e) && e.est === 'unite' && bats.some(b => dist(b, e) < M.menace)) return;   // base menacée
  cibles.sort((a, c) => dist(a, qg) - dist(c, qg));
  let cible = null;
  for(const b of cibles){
    const d = dist(b, qg);
    if(d > Math.max(R.pres, R.loin)) break;
    if(ents.some(e => armeHostile(e) && dist(e, b) < M.armee)) continue;   // cible gardée : pas d'ouvrier sacrifié
    cible = b; break;
    if(d > Math.max(R.pres, R.loin)) break;
  }
  if(!cible) return;
  const o = libres.slice().sort((a, c) => dist(a, cible) - dist(c, cible))[0];
  executerOrdre(id, {type:'capturer', ids:[o.id], cibleId:cible.id});
  K.ouvrier = o.id; K.bat = cible.id;
}
// ---------- Immeubles : l'ordinateur Difficile et Ultra (28 novembre 2026, lot 4) ----------
// Sans triche : les mêmes ordres « occuper » et « sortir » que le joueur (executerOrdre, mêmes contrôles). Derrière
// lotIA (Difficile et Ultra en escarmouche ; l'interrupteur lotAncien le coupe) ; Facile et Normale ne font rien des
// immeubles (ils se défendent seulement par le tir d'office). Réglages LOT_IA.immeubles (choix sans le propriétaire,
// valeurs de départ du cahier) :
//   chemin     : px (bord de l'immeuble) en deçà desquels un fantassin de combat d'une vague ou d'un assaut d'Ultra en
//                marche reçoit l'ordre d'y entrer ;
//   parImmeuble, tenus : 3 occupants au plus par immeuble (en route compris), 2 immeubles au plus tenus ou visés par camp ;
//   calme, rayonCalme : sortie après « calme » s sans ennemi (unité ou bâtiment hostile, avion en vol exclu) à moins de
//                rayonCalme px de l'immeuble ;
//   retour     : s pendant lesquelles il ne revient pas dans un immeuble qu'il vient de quitter ; et (29 novembre 2026)
//                s pendant lesquelles un fantassin qu'il en a fait sortir n'est renvoyé dans AUCUN immeuble (u.immeubleT :
//                heure de jeu de fin d'interdiction, notée sur l'unité) ;
//   menace     : px ; une unité armée hostile à cette distance d'un de nos bâtiments = base menacée : il sort de tous
//                ses immeubles, n'en occupe aucun et rappelle ceux qui étaient en route.
// Durées en heures de jeu (temps) : justes à pas irrégulier. État : etatIA(id).immeubles = {calme:{id: heure du dernier
// ennemi vu}, interdit:{id: heure de fin d'interdiction}}, créé seulement sur une carte qui a des immeubles.
// (29 novembre 2026, décision de l'orchestrateur : chemin 800 au lieu de 320. Mesuré : à 320, à huit camps, les vagues
// ne passaient presque jamais assez près de la ville, 0 entrée sur les graines 808, 31, 7 et 11.)
LOT_IA.immeubles = {chemin:800, parImmeuble:3, tenus:2, calme:90, rayonCalme:600, retour:120, menace:600};
function immeublesIA(id, bats){
  if(!lotIA(id) || !immeublesCarte(CARTE).length) return;   // carte sans immeuble : rien, aucun état
  const R = LOT_IA.immeubles, E = etatIA(id), K = E.immeubles || (E.immeubles = {calme:{}, interdit:{}});
  const menacee = ents.some(e => e.est === 'unite' && !e.mort && e.def.arme && !e.def.ouvrier && !(e.def.avion && enVol(e)) && hostile(id, e.camp)
    && bats.some(b => dist(b, e) < R.menace));
  const enRoute = ents.filter(u => !u.mort && u.camp === id && u.est === 'unite' && u.ordre && u.ordre.type === 'occuper');
  if(menacee) for(const u of enRoute){ u.ordre = null; u.chemin = null; }   // rappelés : les vagues les reprennent
  // Sorties : base menacée, ou calme depuis R.calme s.
  const tenus = new Set();
  for(const b of ents){
    if(!estImmeuble(b) || b.ruine || b.camp !== id) continue;
    // (Relecture du 29 novembre 2026 : un bâtiment hostile proche ne compte plus, sinon un extracteur ennemi à 350 px,
    // que les occupants ne visent jamais, gardait la garnison dedans toute la partie ; un coup reçu par l'immeuble compte.)
    const ennemi = (b.toucheT != null && temps - b.toucheT < 1.5)
      || ents.some(e => !e.mort && e.est === 'unite' && hostile(id, e.camp) && !(e.def.avion && enVol(e)) && dist(e, b) < R.rayonCalme);
    if(ennemi || K.calme[b.id] == null) K.calme[b.id] = temps;
    if(menacee || temps - K.calme[b.id] >= R.calme){
      const sortants = b.occupants.slice();
      if(executerOrdre(id, {type:'sortir', cibleId:b.id}).ok) for(const u of sortants) u.immeubleT = temps + R.retour;   // délai par unité
      K.interdit[b.id] = temps + R.retour; delete K.calme[b.id];
      continue;
    }
    tenus.add(b.id);
  }
  if(menacee) return;
  // Entrées : fantassins de combat en marche (vague de Difficile, assaut d'Ultra), immeuble occupable proche.
  const compte = {};
  for(const u of enRoute){ const b = u.ordre.bat; if(b){ compte[b.id] = (compte[b.id] || 0) + 1; tenus.add(b.id); } }
  const immeubles = ents.filter(b => estImmeuble(b) && !b.ruine && !(K.interdit[b.id] > temps) && !refusOccuper(id, b));
  if(!immeubles.length) return;
  for(const u of ents){
    if(u.mort || u.camp !== id || !admisImmeuble(u) || !(u.enVague || u.ultra === 'assaut') || u.immeubleT > temps) continue;
    const o = u.ordre;
    if(!o || (o.type !== 'attaqueDeplacement' && o.type !== 'aller')) continue;
    let best = null, bd = R.chemin;
    for(const b of immeubles){
      if(b.occupants.length + (compte[b.id] || 0) >= Math.min(R.parImmeuble, IMMEUBLE.places)) continue;
      if(!tenus.has(b.id) && tenus.size >= R.tenus) continue;
      const d = distBordCarre(u, b);
      if(d < bd){ bd = d; best = b; }
    }
    if(!best) continue;
    if(executerOrdre(id, {type:'occuper', ids:[u.id], cibleId:best.id}).ok){ compte[best.id] = (compte[best.id] || 0) + 1; tenus.add(best.id); }
  }
}
// ---------- Aviation de l'IA ----------
// Interceptions : tout appareil ennemi en vol à moins de IA_INTERCEPTION px d'un de ses bâtiments est
// pris en chasse par ses avions armés contre le ciel. Appui : ses avions d'attaque au sol engagent les
// intrus terrestres près de la base. Frappes : sinon, DELAI_SORTIE s après leur réarmement, ses avions
// d'attaque prêts partent ensemble sur un bâtiment du joueur (cibleFrappe : de valeur, et dont
// l'approche n'est pas trop défendue pour leur nombre ; sinon ils attendent une occasion).
// Un avion sans munitions rentre de lui-même (majAvion) et repart quand il est réarmé.
const IA_AVIONS = ['rafale', 'f35', 'rafale'];
const IA_INTERCEPTION = 1100;
const DELAI_SORTIE = {facile:30, normal:14, difficile:6, ultra:6};
const ATTENTE_FRAPPE = 3.5;   // s entre deux recherches de frappe infructueuses (économie de calcul)
// Défense antiaérienne acceptée sur le trajet d'une frappe (voir couvertureAA) : 4 pour un avion seul,
// 2 de plus par avion supplémentaire. Au-delà, les avions seraient abattus avant d'avoir largué.
const risqueAccepte = n => 4 + 2*Math.max(0, n - 1);
// Défense antiaérienne adverse autour d'un point : nombre d'unités et de défenses capables de tirer
// en l'air qui l'ont à portée (une Sentinelle compte triple). liste : défenses déjà relevées par
// defensesAA (facultatif ; sinon elles sont recherchées dans toutes les entités).
function defensesAA(camp){
  return ents.filter(e => !e.mort && !e.enCours && e.def.arme && e.def.air && !e.def.avion && !e.def.pasAvion && hostile(e.camp, camp));
}
function couvertureAA(camp, x, y, liste){
  let n = 0;
  for(const e of liste || defensesAA(camp)){
    if(Math.hypot(e.x - x, e.y - y) < e.def.portee + 60) n += e.def.arme === 'aa' ? 3 : 1;
  }
  return n;
}
// Risque d'une frappe : la plus forte défense antiaérienne rencontrée sur les 700 derniers px du
// trajet en ligne droite, cible comprise.
function risqueFrappe(camp, depuis, cible, liste){
  const dx = cible.x - depuis.x, dy = cible.y - depuis.y, d = Math.hypot(dx, dy) || 1;
  const aa = liste || defensesAA(camp);
  let pire = 0;
  for(let k = 0; k <= 5; k++){
    const t = Math.min(d, k*140);
    pire = Math.max(pire, couvertureAA(camp, cible.x - dx/d*t, cible.y - dy/d*t, aa));
  }
  return pire;
}
// Bâtiment adverse à frapper : le plus intéressant (aéroport, défense, usine d'abord ; bâtiment déjà
// entamé ; trajet court et peu défendu). risqueMax : au-delà, la cible est écartée (null si aucune ne reste).
function cibleFrappe(camp, depuis, risqueMax, aa){
  aa = aa || defensesAA(camp);
  let best = null, bs = -Infinity;
  for(const e of ents){
    if(e.mort || e.est !== 'batiment' || !hostile(camp, e.camp) || galerieFermee(e) || estAnnexe(e)) continue;   // galerie fermée : intouchable ; extracteur, immeuble (lot 4) : pas une cible de frappe
    const risque = risqueFrappe(camp, depuis, e, aa);
    if(risqueMax != null && risque > risqueMax) continue;
    const valeur = e.def.aeroport ? 5 : (e.def.arme || e.type === 'usine') ? 4 : e.type === 'qg' ? 2 : 3;
    const s = valeur*100 - risque*40 - dist(depuis, e)*0.04 + (e.pv < e.pvMax*0.5 ? 60 : 0);
    if(s > bs){ bs = s; best = e; }
  }
  return best;
}
// Repli quand toute la base adverse est trop bien défendue : une unité terrestre adverse à découvert
// (blindé de préférence), dont l'approche reste sous risqueMax. Sans ce repli, les avions d'attaque
// de l'IA restaient au sol des minutes entières face à une base garnie de fantassins antiaériens.
function cibleFrappeUnite(camp, depuis, risqueMax, aa){
  aa = aa || defensesAA(camp);
  let best = null, bs = -Infinity;
  for(const e of ents){
    if(e.mort || e.est !== 'unite' || e.def.aerien || !hostile(camp, e.camp) || !peutCibler(depuis, e)) continue;
    const risque = risqueFrappe(camp, depuis, e, aa);
    if(risque > risqueMax) continue;
    const valeur = e.def.blindage === 'lourd' ? 4 : e.def.blindage === 'leger' ? 3 : e.def.ouvrier ? 1 : 2;
    const s = valeur*100 - risque*40 - dist(depuis, e)*0.04;
    if(s > bs){ bs = s; best = e; }
  }
  return best;
}
function plusProcheDe(u, liste){
  let best = null, bd = Infinity;
  for(const e of liste){ const d = dist(u, e); if(d < bd && peutCibler(u, e)){ bd = d; best = e; } }
  return best;
}
function majIAAviation(camp, bats, avions, menacesSol){
  if(!avions.length) return;
  const ia = etatIA(camp);
  const intrus = ents.filter(e => !e.mort && e.est === 'unite' && hostile(camp, e.camp) && enVol(e) &&
    bats.some(b => dist(b, e) < IA_INTERCEPTION));
  const prets = [];   // avions d'attaque stationnés, réarmés et sans mission : candidats à une frappe
  for(const u of avions){
    const D = u.def, o = u.ordre;
    if(u.phase !== 'sol' && u.phase !== 'vol') continue;                  // sur la piste ou en approche
    if(u.munitions <= 0 || (u.phase === 'sol' && u.munitions < D.munitions)) continue;   // rentre ou se réarme
    // Avion très entamé : il rentre se faire réparer et ne repart qu'aux deux tiers de ses PV.
    if(u.phase === 'vol' && u.pv < u.pvMax*0.35){ if(!o || o.type !== 'rentrer'){ u.ordre = {type:'rentrer'}; u.cible = null; u.attente = null; } continue; }
    if(u.phase === 'sol' && u.pv < u.pvMax*0.66) continue;
    const enMission = o && o.type === 'attaquer' && !o.cible.mort;
    // Interception : elle passe avant une frappe en cours.
    if(D.armeAir && intrus.length && !(enMission && enVol(o.cible))){
      const c = plusProcheDe(u, intrus);
      if(c){ u.ordre = {type:'attaquer', cible:c}; continue; }
    }
    if(enMission || !D.armeSol || D.chasse) continue;
    if(menacesSol.length){
      const c = plusProcheDe(u, menacesSol);
      if(c){ u.ordre = {type:'attaquer', cible:c}; continue; }
    }
    if(u.phase === 'sol' && !o && temps - u.pretT >= DELAI_SORTIE[niveauIA(camp)]) prets.push(u);
  }
  // Frappe groupée : pas avant la première vague terrestre (en escarmouche), et seulement si une
  // cible reste abordable pour le nombre d'avions prêts.
  // Coût : la liste des défenses antiaériennes adverses est relevée une seule fois par évaluation, et
  // après une évaluation sans cible abordable, la suivante attend ATTENTE_FRAPPE s.
  if(prets.length && (MISSION || temps >= ia.premiereVague) && temps >= (ia.frappeT || 0)){
    const risqueMax = risqueAccepte(prets.length), aa = defensesAA(camp);
    const c = cibleFrappe(camp, prets[0], risqueMax, aa) || cibleFrappeUnite(camp, prets[0], risqueMax, aa);
    if(c) for(const u of prets) u.ordre = {type:'attaquer', cible:c};
    else ia.frappeT = temps + ATTENTE_FRAPPE;
  }
}
// Densité minimale d'un groupe visé par un pouvoir de l'ordinateur ordinaire (scoreGroupe) : super-arme, petit pouvoir.
const SEUIL_GROUPE_IA = {super:6, petit:3};
function pouvoirsIA(C, menaces, armee){
  const id = C.id;
  if(!pouvoirsActifs[id]) return;
  const Ps = POUVOIRS[C.faction] || [], sup = Ps.find(p => p.super);
  for(const P of Ps){
    if(C.points < P.cout || (C.recharges[P.cle]||0) > 0) continue;
    if(!P.super && sup && (C.recharges[sup.cle]||0) <= 0) continue;
    if(!P.cible){ if(menaces.length || armee.length < 4) activerPouvoir(id, P.cle); continue; }
    // Le groupe adverse le plus dense, parmi tous ses ennemis : camps adverses et envahisseurs.
    // (Galeries de tir, novembre 2026 : option cochée, une galerie ouverte qui se refermera avant l'impact ne
    // compte pas, pour tous les niveaux ; option décochée, delai est absent et rien ne change.)
    const delai = galeriesActives() ? delaiPouvoir(P) : undefined;
    let g = null;
    for(const camp of [...campsEnJeu(), 'X']) if(hostile(id, camp) && camp !== 'N'){ const h = meilleurGroupe(camp, delai); if(h && (!g || h.score > g.score)) g = h; }
    if(g && g.score >= (P.super ? SEUIL_GROUPE_IA.super : SEUIL_GROUPE_IA.petit)) activerPouvoir(id, P.cle, g.x, g.y);
  }
}
// Chaque camp ordinateur réfléchit toutes les 0,8 s, avec son propre état (décalé d'un camp à l'autre
// pour étaler le calcul sur les images). En mission, seul l'ordinateur I existe (majIAMission).
function majIA(dt){
  if(MISSION){
    if(!ia.active) return;
    ia.t -= dt; if(ia.t > 0) return; ia.t = 0.8;
    majIAMission(); return;
  }
  // Fluidité : jamais deux réflexions dans le même pas. Si deux camps tombent sur le même pas (cela
  // n'arrive pas avec les décalages de départ : 0 sur 4 800 pas mesurés à quatre camps), le second
  // attend le pas suivant (50 ms), sans que son calcul change.
  let reflechi = false;
  for(const id of campsIA()){
    const E = etatIA(id);
    if(!E.active || camps[id].elimine) continue;
    if(E.t > 0) E.t -= dt;
    if(E.t > 0 || reflechi) continue;
    E.t = 0.8; reflechi = true;
    majIACamp(id, E);
  }
}
// Camp ennemi visé par les vagues d'un ordinateur : parmi les camps adverses encore en jeu, le plus proche
// ou le plus faible (distance de sa base + force de son armée), avec une préférence pour celui qu'un allié
// attaque déjà (on attaque ensemble). Le choix est revu à chaque vague, et quand la cible tombe : il ne
// s'acharne pas sur le joueur. null : aucun camp adverse (trêve, ou plus d'ennemi).
function choisirCampCible(id, centre){
  const ennemis = campsEnJeu().filter(c => enVie(c) && hostile(id, c));
  if(ennemis.length <= 1) return ennemis[0] || null;
  let best = null, bs = Infinity;
  for(const c of ennemis){
    let d = Infinity, force = 0, pression = 0;
    for(const e of ents){
      if(e.mort) continue;
      if(e.camp === c){
        // Galerie de tir fermée (novembre 2026) : ni visée ni comptée (elle n'est pas une base à attaquer).
        if(e.est === 'batiment'){ if(!galerieFermee(e) && !estAnnexe(e)) d = Math.min(d, dist(e, centre)); }   // (immeuble : lot 4)
        else if(e.def.arme && !e.def.ouvrier) force += e.def.cout || 0;
      } else if(e.est === 'unite' && e.enVague && e.camp !== id && allies(id, e.camp) && e.ordre && e.ordre.type === 'attaqueDeplacement'){
        // Vague alliée en route vers une base de c ?
        if(ents.some(b => b.camp === c && b.est === 'batiment' && !galerieFermee(b) && !estAnnexe(b) && Math.hypot(b.x - e.ordre.x, b.y - e.ordre.y) < 500)) pression++;
      }
    }
    // Riposte (novembre 2026) : un camp qui l'a frappé dans les 90 dernières secondes est préféré, d'autant
    // plus qu'il a fait de dégâts. Un camp déjà visé par un autre ordinateur adverse l'est un peu moins
    // (pas d'acharnement à plusieurs), et la part de hasard est plus forte qu'avant (250 px) : les
    // ordinateurs ne restent pas figés sur le joueur.
    const subi = camps[id].subi && camps[id].subi[c];
    const riposte = subi && temps - subi.t < 90 ? (350 + Math.min(subi.deg, 2000)*0.2) * (1 - (temps - subi.t)/90) : 0;
    // Seuls les camps tenus par l'ordinateur comptent (camps[o].ia) : aucun camp humain, local ou distant
    // (un humain revenu à son siège peut garder un etatsIA périmé). campJoueur reste exclu en plus : un
    // camp J confié à l'ordinateur par les outils de test garde ainsi les mêmes résultats qu'avant.
    const deja = campsEnJeu().filter(o => o !== id && o !== c && o !== campJoueur && camps[o].ia && etatsIA[o] && etatsIA[o].campCible === c && !allies(id, o)).length;
    const s = d + force*0.08 - Math.min(pression, 6)*120 - riposte + deja*150 + Math.random()*600;
    if(s < bs){ bs = s; best = c; }
  }
  return best;
}
// Lot du 26 novembre 2026 : une unité est-elle au contact d'une base ennemie (bâtiment hostile, ni neutre ni
// extracteur, à moins de LOT_IA.contactVague px) ? Lecture seule.
function auContactIA(id, u){
  for(const e of ents) if(e.est === 'batiment' && !e.mort && e.camp !== 'N' && !estAnnexe(e) && hostile(id, e.camp) && dist(e, u) < LOT_IA.contactVague) return true;   // (immeuble : lot 4)
  return false;
}
// Menace « majeure » sur notre base (lot du 26 novembre 2026) : elle vaut au moins LOT_IA.menaceMin et plus que nos
// unités qui ne sont pas en vague et se trouvent déjà à moins de 700 px de nos bâtiments (valeurCombat). Sinon, la base
// se défend sans rappeler les vagues engagées. Lecture seule.
function menaceMajeureIA(id, menaces, armee, bats){
  let m = 0; for(const e of menaces) m += valeurCombat(e);
  if(m < LOT_IA.menaceMin) return false;
  let maison = 0; for(const u of armee) if(!u.enVague && bats.some(b => dist(b, u) < 700)) maison += valeurCombat(u);
  return m > maison;
}
// Ordinateur dans le brouillard de guerre (décembre 2026, interrupteur BROUILLARD.iaAveugle, voir ordinateurAveugle).
// Réponse du propriétaire du 28 novembre 2026 : « je préfère que le brouillard soit aussi pour lui sauf si impact sur
// la difficulté (ennemis moins bons) ». Toute la réflexion d'un camp (majIACampVoyant, Ultra compris) lit le tableau
// ents : le temps de cette réflexion, ents est remplacé par ce que l'équipe du camp CONNAÎT. Elle connaît : ses propres
// entités et celles de ses coéquipiers, le camp neutre et les envahisseurs, les unités adverses qu'elle voit à
// l'instant, les bâtiments adverses qu'elle voit ou a déjà vus (memoireVue), et les quartiers généraux adverses, dont
// l'emplacement est celui des bases de la carte, connu de tout joueur. Elle ne triche pas autrement ; en revanche un
// bâtiment déjà vu puis détruit hors de sa vue sort de sa liste aussitôt (petit avantage, accepté).
// Ce que la réflexion crée pendant ce temps (chantier, renforts) est remis à la fin du vrai tableau, dans l'ordre.
// Interrupteur éteint ou brouillard décoché : majIACampVoyant est appelée telle quelle, rien ne change.
let entsVraisIA = null;   // le vrai tableau des entités pendant la réflexion d'un ordinateur aveugle, sinon null
function majIACamp(id, ia){
  if(!ordinateurAveugle(id)) return majIACampVoyant(id, ia);
  const vrais = ents, V = vueEquipe(equipeDe(id)), M = memoireVue[V.equipe] || {};
  const connus = vrais.filter(e => entiteVue(V, e) || (e.est === 'batiment' && (e.type === 'qg' || !!souvenirDans(M, e.id))));
  const n0 = connus.length;
  ents = connus; entsVraisIA = vrais;
  try { majIACampVoyant(id, ia); }
  finally {
    entsVraisIA = null;
    if(ents !== connus) console.warn('[Brouillard] le tableau des entités a été remplacé pendant la réflexion de ' + id);
    ents = vrais;
    for(let i = n0; i < connus.length; i++) vrais.push(connus[i]);
  }
}
function majIACampVoyant(id, ia){
  const C = camps[id], F = FACTIONS[C.faction];
  // Extracteurs capturés (25 novembre 2026, lot 3) : hors de « bats » (ils ne sont pas la base : ni plan, ni défense,
  // ni réparation, ni centre de la base). Sans extracteur, la liste est exactement celle d'avant.
  // (Immeubles occupés, 28 novembre 2026, lot 4 : hors de « bats » de même.)
  const bats = ents.filter(e => e.camp === id && e.est === 'batiment' && !e.mort && !e.def.extracteur && !e.def.immeuble);
  const uns = ents.filter(e => e.camp === id && e.est === 'unite' && !e.mort);
  // Les avions ont leur propre conduite (majIAAviation) : ils ne suivent ni vagues ni rassemblement.
  const ouvriers = uns.filter(u => u.def.ouvrier);
  let armee = uns.filter(u => !u.def.ouvrier && !u.def.avion && !u.def.collecteur);
  const avions = uns.filter(u => u.def.avion);
  const qg = bats.find(b => b.type === 'qg');
  if(!bats.length) return;
  esquiverRayon(uns);   // mode Surprises : sortir des cercles d'alerte du rayon du vaisseau-mère
  // Ultra : l'analyse précède l'économie (productionUltra choisit les contres d'après elle).
  const U = estUltra(id);
  if(U) analyserUltra(id, etatUltra(id), bats, uns);
  economieIA(C, F, bats, ouvriers, armee, qg);
  captureIA(id, bats, ouvriers, qg);   // extracteurs (25 novembre 2026, lot 3), tous niveaux sauf Facile, Ultra compris
  immeublesIA(id, bats);               // immeubles (28 novembre 2026, lot 4) : Difficile et Ultra ; sans immeuble, rien
  // Un fantassin en route pour entrer dans un immeuble (ordre « occuper », lot 4) n'est plus repris par les vagues, la
  // défense ni les rôles d'Ultra (sans cela, Ultra réécrivait son ordre aussitôt). Sans immeuble : liste d'avant.
  if(immeublesCarte(CARTE).length) armee = armee.filter(u => !(u.ordre && u.ordre.type === 'occuper'));
  const centre = qg || bats[0];
  // Rassemblement : 280 px devant la base, vers le centre de la carte (à deux camps : vers l'autre moitié,
  // comme avant novembre 2026).
  let rassemblement;
  if(campsEnJeu().length <= 2) rassemblement = {x:centre.x + (centre.x > LARG/2 ? -280 : 280), y:centre.y};
  else {
    const dx = LARG/2 - centre.x, dy = HAUT/2 - centre.y, d = Math.hypot(dx, dy) || 1;
    rassemblement = pointLibre(centre.x + dx/d*280, centre.y + dy/d*280);
  }
  if(U){ majUltra(id, ia, {C, F, bats, uns, armee, avions, qg, centre, rassemblement}); return; }
  // Un avion en vol n'est pas une menace pour l'armée de terre : elle ne court pas après lui.
  // Menaces : unités ennemies près de la base (camps adverses, et en mode Surprises les envahisseurs).
  const menaces = ents.filter(e => hostile(id, e.camp) && !e.mort && e.est === 'unite' && !(e.def.avion && enVol(e)) && bats.some(b => dist(b,e) < 550));
  majIAAviation(id, bats, avions, menaces);
  // Alliance (mode Surprises) : tout ce qui peut toucher le vaisseau-mère l'attaque (unités au sol qui
  // tirent en l'air, avions à missiles air-air prêts au sol), où qu'il soit ; le reste de l'armée défend
  // la base menacée ou vient aider le joueur. Avant novembre 2026, l'allié ne s'en prenait au vaisseau
  // que s'il survolait une base, et le gros de ses troupes restait au rassemblement.
  const vm = alliance ? vaisseauMere() : null;
  const contreVaisseau = new Set();
  if(vm){
    for(const u of armee){
      if(!peutCibler(u, vm) || efficacite(u.def.arme, vm) <= 0) continue;
      contreVaisseau.add(u);
      const o = u.ordre;
      if(o && o.type === 'aller') continue;                       // esquive du rayon en cours
      if(!(o && o.type === 'attaquer' && o.cible === vm)){ u.ordre = {type:'attaquer', cible:vm}; u.chemin = null; }
    }
    for(const u of avions){
      const D = u.def;
      if(D.armeAir && u.phase === 'sol' && !u.ordre && u.munitions >= D.munitions && u.pv >= u.pvMax*0.66 && peutCibler(u, vm))
        u.ordre = {type:'attaquer', cible:vm};
    }
  }
  const armeeAll = armee;
  armee = armee.filter(u => !contreVaisseau.has(u));
  // Quand sa base n'est pas menacée, l'ordinateur vient défendre celle de ses alliés (joueur ou autre
  // ordinateur de son équipe ; tous les camps pendant la trêve du mode Surprises).
  let aide = null;
  if(!menaces.length){
    const batsAllies = ents.filter(e => e.est === 'batiment' && !e.mort && allies(id, e.camp) && !e.def.immeuble);   // (immeuble d'un allié, lot 4 : pas une base à défendre)
    if(batsAllies.length){
      const menace = e => !e.mort && e.est === 'unite' && hostile(id, e.camp) && !(e.def.avion && enVol(e)) && batsAllies.some(b => dist(b,e) < 550);
      aide = ents.find(e => e.def.forme !== 'vaisseauMere' && menace(e)) || ents.find(e => e.def.forme === 'vaisseauMere' && menace(e)) || null;
    }
  }
  // Lot du 26 novembre 2026 (Difficile, escarmouche, hors trêve) : une unité de vague au contact d'une base ennemie
  // (LOT_IA.contactVague) n'est plus rappelée pour une menace mineure sur notre base (moins de LOT_IA.menaceMin, ou que nos
  // unités restées à la base suffisent à couvrir : menaceMajeureIA), ni pour aider un allié. Relevé avant le lot
  // (MESURES-RETRAITES.md) : des unités de vague repartaient de la base ennemie qu'elles attaquaient.
  const lot = lotDifficileIA(id) && !alliance;
  const retenueVague = lot && menaces.length ? !menaceMajeureIA(id, menaces, armee, bats) : false;
  if(menaces.length){
    // Le vaisseau-mère passe après les envahisseurs au sol : sous lui, une armée de terre est surtout une cible.
    const m = menaces.find(e => e.def.forme !== 'vaisseauMere') || menaces[0];
    for(const u of armee) if((!u.enVague || dist(u,m) < 900) && !u.cible){
      if(retenueVague && u.enVague && auContactIA(id, u)) continue;
      u.ordre = {type:'attaqueDeplacement', x:m.x, y:m.y};
    }
  } else if(aide){
    for(const u of armee) if(!u.cible && (!u.ordre || u.ordre.type !== 'attaqueDeplacement' || Math.hypot(u.ordre.x - aide.x, u.ordre.y - aide.y) > 300)){
      if(lot && u.enVague && auContactIA(id, u)) continue;
      u.ordre = {type:'attaqueDeplacement', x:aide.x + (Math.random()-.5)*120, y:aide.y + (Math.random()-.5)*120};
    }
  } else {
    const dispo = armee.filter(u => !u.enVague);
    if(temps > ia.premiereVague && dispo.length >= ia.vague){
      for(const u of dispo) u.enVague = true;
      ia.vague = Math.min(22, ia.vague + 2);
      ia.campCible = choisirCampCible(id, centre);   // nouvelle vague : la cible est revue
    }
    for(const u of dispo) if(!u.ordre && !u.cible && dist(u, rassemblement) > 220)
      u.ordre = {type:'aller', x:rassemblement.x + (Math.random()-.5)*160, y:rassemblement.y + (Math.random()-.5)*200};
  }
  if(!ia.campCible || !enVie(ia.campCible) || !hostile(id, ia.campCible)) ia.campCible = choisirCampCible(id, centre);
  // Pendant la trêve, il dirige ses vagues contre les envahisseurs (le vaisseau-mère d'abord).
  const cibleJ = alliance ? (ents.find(e => e.camp === 'X' && !e.mort && e.def.forme === 'vaisseauMere') || cibleVague(centre, id))
    : ia.campCible ? cibleVague(centre, id, ia.campCible) : null;
  // Lot du 26 novembre 2026 (Difficile) : chaque unité de vague garde le camp qu'elle attaque (u.campVague) tant qu'il
  // est en vie, au lieu de suivre le camp choisi pour la vague suivante (sinon, à plus de deux camps, une vague engagée
  // quittait la base qu'elle attaquait pour une autre, à l'autre bout de la carte) ; il passe ensuite au camp du moment.
  const ciblesCamp = {};
  const cibleDe = u => {
    if(!lot) return cibleJ;
    const c = u.campVague && enVie(u.campVague) && hostile(id, u.campVague) ? u.campVague : ia.campCible;
    u.campVague = c;
    if(!c) return null;
    return c in ciblesCamp ? ciblesCamp[c] : (ciblesCamp[c] = cibleVague(centre, id, c));
  };
  for(const u of armee) if(u.enVague && !u.ordre && !u.cible){
    const b = cibleDe(u);
    if(b) u.ordre = {type:'attaqueDeplacement', x:b.x + (Math.random()-.5)*80, y:b.y + (Math.random()-.5)*80};
  }
  if(galeriesActives()) riposteGalerieIA(id, C, bats);   // galerie hostile ouverte : riposte (19 novembre 2026, § 9.4)
  pouvoirsIA(C, menaces, armeeAll);
  if(galeriesActives()) tirGalerieIA(id, bats);   // galerie de tir (novembre 2026, § 9.3)
  if(galeriesActives()) esquiveGalerieIA(id, uns);   // Difficile : esquive des missiles de galerie (§ 9.5), en dernier
}
// IA d'une mission : base facultative, vagues programmées, point d'attaque préféré.
const LAISSE_DEFENSE = 700, DEFENSE_RAYON = 700, RETOUR_POSTE_MAX = 25, RETOUR_FINAL_MAX = 20;
// Menaces : une unité armée du joueur menace à moins de MENACE_RAYON px d'un bâtiment ; un ouvrier ou
// une unité sans arme seulement à moins de MENACE_RAYON_DESARME px (un sapeur qui récolte près d'une
// tourelle ne fait pas sortir la garnison). Les intrus voisins (chaîne de moins de MENACE_GROUPE px)
// forment une même menace, dont la force est la somme des coûts (moitié pour une unité sans arme).
const MENACE_RAYON = 550, MENACE_RAYON_DESARME = 250, MENACE_GROUPE = 220;
// Effectif engagé sur une menace : jusqu'à DEFENSE_PROPORTION fois sa force (en coûts), les plus
// proches d'abord. Une unité déjà affectée garde sa menace avec un bonus de AFFECTATION_BONUS px
// (pas de va-et-vient pour une petite différence) ; une unité plus proche d'une autre menace de
// plus de REAFFECTATION_ECART px est gardée pour celle-ci (sauf manque d'effectif).
// Les distances se mesurent depuis la position actuelle de l'unité ; son poste ne sert qu'à la laisse.
const DEFENSE_PROPORTION = 1.5, AFFECTATION_BONUS = 150, REAFFECTATION_ECART = 300;
// Une unité qui a rompu sa laisse n'est de nouveau candidate qu'une fois revenue à moins de
// LAISSE_DEFENSE - LAISSE_REPRISE px de son poste (sans cet écart, elle oscillerait au bout de sa laisse).
const LAISSE_REPRISE = 150;
const estArmee = e => !!e.def.arme && !e.def.ouvrier;
const valeurUnite = e => Math.max(30, e.def.cout || 0);
function menacesDe(campDefenseur, bats){
  if(!bats.length) return [];
  return ents.filter(e => e.est === 'unite' && !e.mort && e.camp === campJoueur && hostile(campDefenseur, e.camp) &&
    !(e.def.avion && enVol(e)) &&   // un avion en vol ne fait pas sortir la garnison
    bats.some(b => dist(b, e) < (estArmee(e) ? MENACE_RAYON : MENACE_RAYON_DESARME)));
}
function grouperMenaces(menaces, bats){
  const groupes = [], vu = new Set();
  for(const m of menaces){
    if(vu.has(m)) continue;
    const membres = [m]; vu.add(m);
    for(let k = 0; k < membres.length; k++) for(const n of menaces)
      if(!vu.has(n) && dist(membres[k], n) < MENACE_GROUPE){ vu.add(n); membres.push(n); }
    let force = 0;
    for(const e of membres) force += estArmee(e) ? valeurUnite(e) : valeurUnite(e)*0.5;
    // Tête de la menace : l'intrus le plus proche d'un bâtiment (le point que les défenseurs engagent).
    let bat = null, tete = null, bd = Infinity;
    for(const b of bats) for(const e of membres){ const d = dist(b, e); if(d < bd){ bd = d; bat = b; tete = e; } }
    groupes.push({membres:new Set(membres), force, bat, tete, d:bd});
  }
  // Les plus fortes d'abord, puis les plus serrées.
  return groupes.sort((a, c) => c.force - a.force || a.d - c.d);
}
// Répartition des défenseurs entre les menaces (recalculée à chaque passage de l'IA).
// Le classement se fait sur la position ACTUELLE de chaque unité, déjà engagée ou non : le poste
// d'un défenseur ne sert qu'à sa laisse (voir eligible). Deux temps :
// 1. Maintien : un défenseur qui a une cible vivante dans une menace y reste, tant que le besoin de
//    cette menace n'est pas dépassé de plus d'un défenseur. Une recrue, même plus proche de la tête
//    de la menace, n'évince donc pas un défenseur au contact.
// 2. Complément : les autres candidats, les plus proches d'abord, jusqu'au besoin.
function repartirDefense(groupes, candidats){
  const affect = new Map(), pris = new Set(), engages = new Map();
  const eligible = (u, g) => u.posteDefense
    ? dist(g.tete, u.posteDefense) <= LAISSE_DEFENSE + u.def.portee
    : dist(u, g.bat) < DEFENSE_RAYON && dist(u, g.tete) <= LAISSE_DEFENSE + u.def.portee;
  for(const g of groupes){
    const besoin = DEFENSE_PROPORTION * g.force;
    const tenus = candidats.filter(u => !pris.has(u) && u.posteDefense && u.cible && !u.cible.mort && g.membres.has(u.cible) && eligible(u, g))
      .sort((a, c) => dist(a, a.cible) - dist(c, c.cible));
    let engage = 0, surplus = 0;
    for(const u of tenus){
      if(engage >= besoin && surplus++ >= 1) break;      // besoin couvert : un seul défenseur de plus
      affect.set(u, g); pris.add(u); engage += valeurUnite(u);
    }
    engages.set(g, engage);
  }
  for(const g of groupes){
    const besoin = DEFENSE_PROPORTION * g.force;
    const liste = candidats.filter(u => !pris.has(u) && eligible(u, g))
      .map(u => ({u, s:dist(u, g.tete) - (u.menaceBloc && g.membres.has(u.menaceBloc) ? AFFECTATION_BONUS : 0)}))
      .sort((a, c) => a.s - c.s);
    // Unités nettement plus proches d'une autre menace : prises seulement en dernier recours.
    const ailleurs = u => groupes.some(h => h !== g && eligible(u, h) && dist(u, h.tete) < dist(u, g.tete) - REAFFECTATION_ECART);
    const premiers = liste.filter(x => !ailleurs(x.u)), derniers = liste.filter(x => ailleurs(x.u));
    let engage = engages.get(g);
    for(const {u} of premiers.concat(derniers)){
      if(engage >= besoin) break;
      affect.set(u, g); pris.add(u); engage += valeurUnite(u);
    }
  }
  return affect;
}
function leverLaisse(u){
  u.posteDefense = null; u.retourPoste = false; u.ordreRetour = null; u.menaceBloc = null; u.retourFinal = null;
  u.ruptureLaisse = false;
}
// Un ennemi est-il à portée réelle de tir de l'unité (sa cible actuelle, ou un autre) ?
function ennemiAPortee(u){
  const c = u.cible, D = u.def;
  if(c && peutCibler(u, c)){
    const d = distBord(u, c);
    if(d <= D.portee && (!D.porteeMin || d >= D.porteeMin)) return true;
  }
  return !!chercherCible(u, D.portee);
}
function majIAMission(){
  const C = camps.I, F = FACTIONS[C.faction];
  const bats = ents.filter(e => e.camp === 'I' && e.est === 'batiment' && !e.mort);
  const uns = ents.filter(e => e.camp === 'I' && e.est === 'unite' && !e.mort);
  const ouvriers = uns.filter(u => u.def.ouvrier), armee = uns.filter(u => !u.def.ouvrier && u.def.arme && !u.def.avion);
  const avions = uns.filter(u => u.def.avion && !u.nom);   // seulement si la mission autorise l'aviation
  const qg = bats.find(b => b.type === 'qg');
  if(ia.construit && bats.length) economieIA(C, F, bats, ouvriers, armee, qg);
  const scripte = u => u.ordre && u.ordre.type === 'chemin';
  // Défense : les unités proches réagissent aux intrus près des bâtiments.
  // - Les unités étiquetées (nom) n'y sont jamais enrôlées : elles n'obéissent qu'au script
  //   (elles ripostent seulement sur place si on les attaque, voir majUnite).
  // - Un défenseur hors vague est tenu en laisse : il ne poursuit pas au-delà de LAISSE_DEFENSE px
  //   de son poste (position au moment de l'enrôlement) et y revient quand la menace a disparu
  //   ou s'est éloignée. Les unités des vagues d'attaque gardent l'ancien comportement.
  // - Défense proportionnée (menacesDe, grouperMenaces, repartirDefense) : les intrus sont regroupés
  //   en menaces ; chaque menace, de la plus forte à la plus faible, reçoit jusqu'à
  //   DEFENSE_PROPORTION fois sa force en défenseurs (les plus proches d'abord, à moins de
  //   DEFENSE_RAYON px du bâtiment menacé) ; les suivants vont à la menace suivante, le reste ne
  //   bouge pas. La répartition est refaite à chaque passage : une unité change de menace si une
  //   menace plus forte en a besoin ou si une autre est nettement plus proche d'elle ; un défenseur
  //   au contact (cible vivante dans la menace) n'est pas retiré au profit d'une recrue.
  //   Les défenseurs d'une même menace engagent ensemble son intrus de tête.
  // - Retour au poste en attaque-déplacement, quand il n'y a plus rien à défendre, que l'unité n'est
  //   plus nécessaire ou qu'elle a rompu sa laisse. Si elle a un ennemi à portée de tir à ce moment
  //   (ou plus tard sur le chemin du retour), elle ne rentre pas sous le feu : sa laisse est levée
  //   sur place, son poste devient sa position actuelle, et elle se bat là comme une unité au repos.
  //   Une unité en retour reste candidate tant qu'elle est dans sa laisse : si la menace grossit,
  //   elle est rappelée (voir LAISSE_REPRISE pour celle qui avait rompu sa laisse).
  //   La laisse est levée à l'arrivée (ordre de retour terminé) ; si l'unité est encore en route
  //   après RETOUR_POSTE_MAX s (chemin bouché), elle reçoit un ordre « aller » final vers le point
  //   libre le plus proche du poste, et la laisse est levée quand celui-ci est terminé (ou après
  //   RETOUR_FINAL_MAX s de plus) : jamais d'unité abandonnée en chemin.
  const menaces = menacesDe('I', bats);
  const groupes = menaces.length ? grouperMenaces(menaces, bats) : [];
  const candidats = armee.filter(u => !u.nom && !scripte(u) && !u.enVague &&
    (!u.posteDefense || dist(u, u.posteDefense) <= LAISSE_DEFENSE - (u.retourPoste && u.ruptureLaisse ? LAISSE_REPRISE : 0)));
  const affect = groupes.length ? repartirDefense(groupes, candidats) : new Map();
  for(const u of armee){
    if(u.nom || scripte(u)) continue;
    if(u.enVague){
      if(!menaces.length || u.cible) continue;
      const m = menaces[0];
      if(dist(u, m) < 900) u.ordre = {type:'attaqueDeplacement', x:m.x, y:m.y};
      continue;
    }
    const g = affect.get(u);
    if(g){
      const m = g.tete;
      if(!u.posteDefense){
        // Enrôlement : le poste est la position actuelle.
        u.posteDefense = {x:u.x, y:u.y};
        u.ordre = {type:'attaqueDeplacement', x:m.x + (Math.random()-.5)*40, y:m.y + (Math.random()-.5)*40};
      } else if(u.retourPoste){
        // Rappelé pendant son retour (la menace a grossi) : il garde son poste et repart.
        u.retourPoste = false; u.ordreRetour = null; u.retourFinal = null; u.ruptureLaisse = false;
        u.ordre = {type:'attaqueDeplacement', x:m.x, y:m.y}; u.chemin = null;
      } else if(!u.cible && (!u.ordre || u.ordre.type !== 'attaqueDeplacement' || Math.hypot(u.ordre.x - m.x, u.ordre.y - m.y) > 60))
        u.ordre = {type:'attaqueDeplacement', x:m.x, y:m.y};
      u.menaceBloc = m;
      continue;
    }
    const poste = u.posteDefense;
    if(!poste) continue;
    // Ennemi à portée au moment de rentrer, ou sur le chemin du retour : pas de retraite sous le
    // feu. La laisse est levée sur place (son poste devient sa position actuelle).
    if(ennemiAPortee(u)){
      u.ordre = null; u.chemin = null;
      leverLaisse(u);
      continue;
    }
    if(!u.retourPoste){
      // Rupture de laisse, plus rien à défendre ou plus besoin de lui : retour au poste.
      u.retourPoste = true; u.retourDebut = temps; u.retourFinal = null; u.menaceBloc = null;
      u.ruptureLaisse = dist(u, poste) > LAISSE_DEFENSE;
      u.ordreRetour = {type:'attaqueDeplacement', x:poste.x, y:poste.y};
      u.ordre = u.ordreRetour; u.cible = null; u.chemin = null;
      continue;
    }
    if(u.retourFinal){
      // Ordre « aller » final : la laisse est levée quand il est terminé (ou remplacé).
      if(u.ordre !== u.retourFinal || temps - u.retourFinalDebut > RETOUR_FINAL_MAX){
        if(u.ordre === u.retourFinal) u.ordre = null;
        leverLaisse(u);
      }
      continue;
    }
    // Arrivée : ordre de retour terminé (au plus près, par exemple si un bâtiment a été construit sur
    // le poste) ou remplacé. Jamais de nouvel ordre de retour : pas d'oscillation.
    if(dist(u, poste) <= 60 || (u.ordre !== u.ordreRetour && !u.cible)){
      if(u.ordre === u.ordreRetour) u.ordre = null;
      leverLaisse(u);
      continue;
    }
    if(temps - (u.retourDebut || 0) > RETOUR_POSTE_MAX){
      const p = pointLibre(poste.x, poste.y);
      u.retourFinal = {type:'aller', x:p.x, y:p.y}; u.retourFinalDebut = temps;
      u.ordre = u.retourFinal; u.cible = null; u.chemin = null;
    }
  }
  // Rassemblement près de la base (seulement si l'IA construit)
  const centre = qg || bats[0] || null;
  if(ia.construit && centre && !menaces.length){
    const rassemblement = {x:centre.x + (centre.x > LARG/2 ? -280 : 280), y:centre.y};
    for(const u of armee) if(!u.enVague && !u.nom && !u.ordre && !u.cible && dist(u, rassemblement) > 220)
      u.ordre = {type:'aller', x:rassemblement.x + (Math.random()-.5)*160, y:rassemblement.y + (Math.random()-.5)*200};
  }
  // Vagues programmées (les unités étiquetées n'y participent pas : elles suivent le script)
  if(ia.vagues && temps >= ia.prochaineVague){
    const V = ia.vagues;
    const taille = Math.max(1, Math.round((nombre(V.taille, 6) + nombre(V.croissance, 0)*ia.nVagues) * reglagesMission().vagueMul));
    const dispo = armee.filter(u => !u.enVague && !u.nom && !scripte(u));
    ia.attenteVague += 0.8;
    // Avec une base, on attend d'avoir assez d'unités (au plus la moitié de l'intervalle) ;
    // sans base, on envoie ce qu'il y a.
    const assez = dispo.length >= taille || (dispo.length && (!ia.construit || ia.attenteVague > nombre(V.intervalle, 150)/2));
    if(assez){
      for(const u of dispo.slice(0, taille)){ u.enVague = true; u.ordre = null; leverLaisse(u); }
      ia.nVagues++; ia.attenteVague = 0;
      ia.prochaineVague = temps + Math.max(10, nombre(V.intervalle, 150));
    } else if(!dispo.length && !ia.construit){
      ia.prochaineVague = temps + 10; ia.attenteVague = 0;
    }
  }
  // Unités en vague : vers le point d'attaque, puis vers l'ennemi le plus proche.
  for(const u of armee){
    if(!u.enVague || u.ordre || u.cible) continue;
    let but = ia.cible && Math.hypot(ia.cible.x-u.x, ia.cible.y-u.y) > 160 ? ia.cible : null;
    if(!but) but = cibleVague(centre || u, 'I');
    if(but) u.ordre = {type:'attaqueDeplacement', x:but.x + (Math.random()-.5)*80, y:but.y + (Math.random()-.5)*80};
  }
  if(avions.length && bats.length) majIAAviation('I', bats, avions, menaces);
  pouvoirsIA(C, menaces, armee);
}
// Emplacement d'un bâtiment de l'IA. Premier passage : on évite aussi les tuiles occupées par des
// unités (marge EMPLACEMENT_MARGE_UNITE px) et les postes de défense (marge EMPLACEMENT_MARGE_POSTE px),
// pour ne pas bâtir sur sa garnison ni sur l'endroit où un défenseur doit revenir. Cet évitement ne
// déplace le bâtiment que de quelques cases (voir trouverEmplacement) ; si rien ne convient, on bâtit
// sans cette contrainte : l'IA n'est jamais empêchée de construire.
const EMPLACEMENT_MARGE_UNITE = 20, EMPLACEMENT_MARGE_POSTE = 60;
function emplacementLibreIA(type, c, r){
  const t = BATIMENTS[type].taille;
  const x0 = c*TUILE, y0 = r*TUILE, x1 = (c+t)*TUILE, y1 = (r+t)*TUILE;
  const dedans = (p, m) => p.x > x0 - m && p.x < x1 + m && p.y > y0 - m && p.y < y1 + m;
  for(const e of ents){
    if(e.mort || e.est !== 'unite') continue;
    if(dedans(e, EMPLACEMENT_MARGE_UNITE + (e.rayon || 0))) return false;
    if(e.posteDefense && dedans(e.posteDefense, EMPLACEMENT_MARGE_POSTE)) return false;
  }
  return true;
}
// L'évitement ne doit pas repousser le bâtiment loin : on cherche d'abord le meilleur emplacement
// sans contrainte, puis un emplacement qui évite les unités à au plus EMPLACEMENT_ECART_MAX cases de
// celui-ci (le plus proche) ; à défaut, on prend l'emplacement sans contrainte.
const EMPLACEMENT_ECART_MAX = 3;
function trouverEmplacement(type, centre){
  const t = BATIMENTS[type].taille, cc = Math.floor(centre.x/TUILE), cr = Math.floor(centre.y/TUILE);
  let base = null;
  for(let rad=4; rad<16 && !base; rad++) for(let k=0;k<20;k++){
    const a = k/20*Math.PI*2 + rad;
    const c = Math.round(cc + Math.cos(a)*rad - t/2), r = Math.round(cr + Math.sin(a)*rad - t/2);
    if(emplacementValide(type, c, r, true)){ base = {c, r}; break; }
  }
  if(!base) return null;
  for(let d=0; d<=EMPLACEMENT_ECART_MAX; d++){
    let best = null, bd = Infinity;
    for(let dc=-d; dc<=d; dc++) for(let dr=-d; dr<=d; dr++){
      if(Math.max(Math.abs(dc), Math.abs(dr)) !== d) continue;
      const c = base.c + dc, r = base.r + dr, dd = dc*dc + dr*dr;
      if(dd < bd && emplacementValide(type, c, r, true) && emplacementLibreIA(type, c, r)){ bd = dd; best = {c, r}; }
    }
    if(best) return best;
  }
  return base;
}
// Cible d'une vague : ennemi le plus proche du centre, bâtiments d'abord.
// camp : camp qui attaque (toute entité qui lui est hostile, neutres compris si la relation le permet) ;
// seul : ne viser que ce camp-là (escarmouche : le camp ennemi choisi par choisirCampCible).
function cibleVague(centre, camp, seul){
  let best = null, bd = Infinity;
  for(const e of ents){
    if(e.mort || (e.def.avion && enVol(e))) continue;   // une vague ne court pas après un avion en vol
    if(galerieFermee(e)) continue;                       // ni après une galerie de tir fermée (novembre 2026)
    if(estExtracteur(e)) continue;                       // ni vers un extracteur : il se reprend par capture (25 novembre 2026)
    if(estImmeuble(e)) continue;                         // ni vers un immeuble (lot 4) : visé d'office en route seulement
    if(seul ? e.camp !== seul : camp ? !hostile(camp, e.camp) : e.camp !== campJoueur) continue;
    const d = dist(e, centre) + (e.est === 'batiment' ? 0 : 400);
    if(d < bd){ bd = d; best = e; }
  }
  return best;
}
// Entités d'un camp qui comptent pour un pouvoir à cible de l'ordinateur ordinaire.
// Galerie de tir fermée (novembre 2026) : ni visée ni comptée dans la densité d'un groupe.
// delai (novembre 2026, cahier § 9.4, facultatif : passé seulement option « Galeries de tir » cochée) : s entre
// l'ordre du pouvoir et son dernier impact ; une galerie ouverte qui se sera refermée d'ici là n'y entre pas
// (sinon le pouvoir est gaspillé sur une porte close). Sans delai, ou sans galerie, la liste est celle d'avant.
function listeGroupe(camp, delai){
  return ents.filter(e => e.camp === camp && !e.mort && !(e.def.avion && enVol(e)) && !galerieFermee(e)
    && !(delai != null && galerieHorsDeAtteinte(e, delai, MARGE_RIPOSTE)));
}
// Densité d'un groupe autour de (x, y) : bâtiment 2, vaisseau-mère 6, unité 1, à moins de 170 px (fonction pure).
function scoreGroupe(liste, x, y){
  let s = 0;
  for(const f of liste) if(Math.hypot(f.x-x, f.y-y) < 170) s += f.est === 'batiment' ? 2 : f.def.forme === 'vaisseauMere' ? 6 : 1;
  return s;
}
function meilleurGroupe(camp, delai){
  const liste = listeGroupe(camp, delai);
  let best = null;
  for(const e of liste){
    const s = scoreGroupe(liste, e.x, e.y);
    if(!best || s > best.score) best = {x:e.x, y:e.y, score:s};
  }
  return best;
}

// ---------- Galerie de tir de l'ordinateur (novembre 2026, lot 2 : cahier des charges § 9) ----------
// L'ordinateur ordinaire (Normale, Difficile) et Ultra bâtissent leur galerie, fabriquent leurs missiles et
// tirent, SANS TRICHE : construction comme ses autres bâtiments (construireBatiment, même prix), missiles par
// commanderMissile, tir par ouvrirGalerie, avec les mêmes empêchements que le joueur. Il ne lit que ce que
// tout joueur voit (la carte entière, sans brouillard).
// Toutes ces fonctions ne sont appelées que derrière une garde galeriesActives() (ou l'existence d'une
// galerie) : option décochée, aucune ne tourne, et rien ne change aux calculs, aux tirages au hasard ni à
// l'ordre des décisions de l'ordinateur.
// Seuils par niveau, en un seul endroit pour le réglage. Facile est absent de la table : jamais de galerie.
//   reserveMissile : crédits gardés, en plus de ce que l'économie retient déjà (collecteur à racheter,
//                    bâtiment du plan, avion, char attendu), avant de commander un missile ;
//   valeurMin      : valeur minimale d'une zone visée, en part du prix des missiles engagés (1 : « le tir
//                    rembourse au moins ses missiles ») ;
//   attenteSeul    : s au-delà desquelles un seul missile prêt part sans attendre le second (Karsk) ;
//   retenueValeur, retenueRayon : il n'ouvre pas si des unités ennemies valant plus de retenueValeur (somme
//                    des prix) sont à moins de retenueRayon px de sa galerie (19,5 s de vulnérabilité depuis le 2 décembre 2026) ;
//   retenueAir     : px ; un appareil ennemi capable de frapper au sol à cette distance interdit l'ouverture
//                    (0 : pas de contrôle ; Ultra seulement) ;
//   recherche      : s d'attente après une recherche de cible infructueuse (économie de calcul).
// Riposte à une galerie hostile ouverte (§ 9.4) et esquive (§ 9.5), ajoutées le 19 novembre 2026 :
//   riposteSuper   : la super-arme aussi sur la galerie ouverte, si elle et son voisinage valent le seuil
//                    habituel (le petit pouvoir à cible, lui, part dès qu'il est prêt, dès Normale) ;
//   contreTir      : sa propre galerie tire sur la galerie adverse tant que le missile peut arriver avant
//                    qu'elle se referme ;
//   esquive        : ses unités sortent du cercle annoncé d'un missile de galerie adverse (Ultra le fait déjà
//                    par son analyse, pour tous les pouvoirs : faux ici pour ne pas le faire deux fois).
// Emplacement de la galerie (lot 3, défaut 5, 19 novembre 2026), commun aux trois niveaux (place, ci-dessous) :
//   bord     : cases au moins entre la galerie et le bord de la carte (cahier § 10, D) ;
//   degage   : cases libres (ni bâtiment, ni eau, ni roche, ni bois) exigées tout autour d'elle au premier choix :
//              2 laisse toujours un passage d'au moins deux cases de chaque côté, et tient la sortie des autres
//              bâtiments (la case sous chacun) à l'écart ; à défaut, 1 (la règle de tout bâtiment de l'ordinateur)
//              avec les sorties et les passages vérifiés un par un (emplacementGalerieIA) ;
//   rayon    : px au plus entre son centre et le QG (« dans la base ») ;
//   angle, distMin, distMax : point visé, tiré au hasard une fois par partie (option cochée seulement), à
//              l'opposé de l'adversaire à ± angle radians près, entre distMin et distMax px du QG : la galerie
//              n'est plus toujours sur la même case. Relevé avant correction (19 novembre 2026, 9 affrontements ×
//              graines 1 à 10) : voir emplacementGalerieIA ;
//   choix    : la case est tirée au hasard parmi les choix cases admises les plus proches du point visé. (Relevé du
//              19 novembre 2026, gorgesVarseche, 6 affrontements × graines 1 à 3 : avec la seule plus proche, la base
//              de I, dans un coin, posait 5 galeries sur 6 sur la même case, le point visé tombant toujours dans le
//              coin.)
// Mesure finale (19 novembre 2026, bilanGaleries, objectif D) : Port-Calmes, 9 affrontements × graines 1 à 10 :
// ancien emplacement, 79 galeries sur 79 à 1 ou 2 cases du bord ; celui-ci, 0 sur 63, aucune hors de la base (plus
// de 450 px du QG), aucune case isolée, aucune sortie de bâtiment coupée, et jusqu'à 6 cases différentes pour un
// même camp (ex. Difficile Karsk contre Normale Halden : 6 cases en 8 galeries). Mêmes contrôles sans aucune faute
// sur gorgesVarseche, deltaOmbrine, capMorvent et valBrunelles (6 affrontements × graines 1 à 5). Limite : une
// base très encombrée n'offre parfois qu'une ou deux cases admises (capMorvent, base de I : une seule), la galerie
// y retombe alors souvent au même endroit.
const PLACE_GALERIE = {bord:3, degage:2, rayon:380, angle:1.05, distMin:120, distMax:300, choix:4};
// Missile lourd de l'ordinateur (22 novembre 2026, lot B, cahier § 12.6 ; Difficile et Ultra, IA_GALERIE[...].lourd ;
// Normale et Facile : null, jamais de lourd). Il commande un lourd à la place d'un léger quand sa galerie est vide
// (ni missile ni commande), que ses réserves dépassent le prix du lourd + reserve, et qu'une cible le justifie :
//   facteur   : la meilleure zone adverse dans le rayon du lourd vaut au moins facteur × la meilleure dans le rayon
//               du léger (salve complète pour Karsk) ;
//   ou un camp hostile a une Batterie Parasol terminée et pas de Batterie Zénith (chantier compris) : bâtiments
//               visibles de tous. (Il ne lit ni le point visé, ni le stock, ni la fabrication d'une galerie adverse.)
//   reserve   : réserve de sécurité gardée au-delà du prix du lourd (celle du léger est reserveMissile) ;
//   recherche : s entre deux évaluations de la cible (calcul coûteux : toutes les zones adverses, deux rayons).
// Le tir d'un lourd suit la règle du léger (tirGalerieIA), au rayon du lourd, valeur minimale valeurMin × son prix.
// Réglage du 25 novembre 2026 (demande du propriétaire : « à partir du mode difficile, si la partie dure
// suffisamment »). Constat : sur 17 parties de 900 s, aucun lourd commandé ; l'ordinateur rachète un léger dès qu'il
// a 300 à 400 crédits, sa galerie n'est presque jamais vide avec 1 100 crédits en caisse. Désormais, passé apres s de
// jeu, galerie vide et fermée, cible justifiée : il ouvre un « projet lourd » (projetLourdIA) : plus de léger
// commandé, et le prix du lourd + reserve épargné peu à peu (epargneTaux par s, rien tant qu'il est en difficulté,
// comme l'épargne de la galerie). Le lourd est commandé dès que ses réserves le couvrent. Sans lourd commandé après
// patience s, le projet est abandonné (retour au léger) et aucun autre n'est ouvert avant pause s.
// Après le tir d'un lourd, pause s de légers avant le projet suivant (l'ordinateur alterne).
// Mesure du 25 novembre 2026 (partieDefense, 14 parties de 1 500 s au plus, graines fixes), sans l'alternance :
// apres 600 : 4 lourds commandés, 2 tirés sur 10 parties (beaucoup finissent avant 600 s) ; apres 480 : 10 commandés,
// 5 tirés sur 14 parties, plus aucun léger tiré après 480 s (d'où l'alternance). Ultra : aucune galerie dans ces parties.
//   apres : s de jeu avant lesquelles l'ordinateur ne commande aucun lourd (choix fait sans le propriétaire).
const LOURD_IA = {facteur:1.5, reserve:100, recherche:6, apres:480, epargneTaux:8, patience:240, pause:180};
const IA_GALERIE = {
  normal:   {reserveMissile:150, valeurMin:0.9,  attenteSeul:90, retenueValeur:500, retenueRayon:600, retenueAir:0,    recherche:4,
             riposteSuper:false, contreTir:false, esquive:false, apres:0,
             epargneTaux:6, epargneMissile:false, retard:0.8, calme:45, domine:0, place:PLACE_GALERIE, lourd:null},
  difficile:{reserveMissile:100, valeurMin:0.75, attenteSeul:90, retenueValeur:500, retenueRayon:600, retenueAir:0,    recherche:3,
             riposteSuper:true,  contreTir:true,  esquive:true,  apres:0,
             epargneTaux:6, epargneMissile:false, retard:0.8, calme:45, domine:0, place:PLACE_GALERIE, lourd:LOURD_IA},
  ultra:    {reserveMissile:100, valeurMin:0.75, attenteSeul:90, retenueValeur:500, retenueRayon:600, retenueAir:1200, recherche:3,
             riposteSuper:true,  contreTir:true,  esquive:false, apres:0,
             retard:1, place:PLACE_GALERIE, lourd:LOURD_IA},
};
// Lot 3 (19 novembre 2026, cahier § 10, défauts 1 à 3) : quand et comment l'ordinateur paie sa galerie.
// Mesures : serieGaleries / lancerSeriesGaleries / avancerSeriesGaleries (verif-missions-moteur.js), 9 affrontements
// (AFFRONTEMENTS_GALERIES) × graines 1 à 10, 900 s, option cochée contre décochée, mêmes graines.
//   epargneTaux : crédits par seconde mis de côté pour la galerie (Normale, Difficile) dès que l'aéroport est là ;
//                 la somme gardée monte peu à peu jusqu'au prix de la galerie, au lieu d'être retenue d'un coup,
//                 et le plan de construction continue sans elle en attendant (galerieDueIA). Les unités sont
//                 produites avec le reste du revenu (environ 10 par seconde ; 13,5 en Difficile). Série sur les
//                 7 affrontements sans Ultra (70 parties, défaut 4 neutralisé pour la mesure) : 4 par s, 21 %
//                 (Normale) et 14 % (Difficile) des camps bâtissent dans les parties d'au moins 700 s ; 6 par s,
//                 51 % et 44 %, parties finies encore finies 80 %, durée médiane + 15 % ; 9 par s, 62 % et 61 %,
//                 mais finies 73 % et durée médiane + 24 % : 6 retenu (objectif A d'abord) ;
//   epargneMissile : même épargne ensuite pour chaque missile (prix + reserveMissile). Essayée à 6 par s : tirs
//                 + 2 à 3 points seulement, parties finies − 4 points : laissée de côté (faux) ;
//   retard      : l'armée du camp (valeurCombat de ses unités) est « en retard » sous retard × la plus forte
//                 armée hostile. Normale, Difficile : pas d'épargne tant qu'elle l'est. Ultra : la galerie n'entre
//                 pas à son plan tant qu'elle l'est (défaut 3 : relevé du 19 novembre 2026, Ultra contre Ultra,
//                 graines 3 et 5, galerie au plan avec 360 contre 2 630, galerie posée à 717 s en retard) ;
//   calme       : s sans unité ennemie près de sa base avant de reprendre l'épargne (Normale, Difficile) ;
//   domine      : au-delà de domine × la plus forte armée hostile, pas d'épargne non plus (pousser l'avantage ;
//                 0 : sans effet). Essayé à 1,5 (avec epargneMissile) : galeries bâties divisées par deux environ,
//                 parties finies à peine changées (78 % contre 76 %) : laissé à 0.
//   apres          : s de jeu avant lesquelles l'ordinateur ordinaire ne met pas la galerie à son plan (0 : dès
//                    que le plan y arrive). (Essai du 19 novembre 2026 avec 540 s et 420 s : plus aucune galerie
//                    avant 750 s ; remplacé par l'épargne progressive ci-dessus.) Ultra a ses propres conditions
//                    (ajouterGalerieAuPlan).
// (Essai du 18 novembre 2026 : avec 300 / 200 / 200 de réserve de sécurité, le premier missile n'était
// commandé que 3 à 4 minutes après la fin de la galerie ; réserves de l'ordinateur rarement au-delà de 600.)
function reglagesGalerieIA(id){ return IA_GALERIE[niveauIA(id)] || null; }
// Mémoire de la galerie d'un ordinateur (créée seulement option cochée) : pretT = heure où un premier missile
// était prêt (null sinon), rechercheT = prochaine recherche de cible permise, journal = décisions datées
// (chantier, commande, tir), lu par les essais.
function memoireGalerieIA(id){
  const E = etatIA(id);
  return E.galerie || (E.galerie = {pretT:null, rechercheT:0, journal:[]});
}
function noterGalerieIA(id, ligne){
  const J = memoireGalerieIA(id).journal;
  J.push(Object.assign({t:Math.round(temps*10)/10}, ligne)); if(J.length > 200) J.shift();
  journalUltra(id, 'galerie : ' + ligne.quoi + (ligne.valeur ? ' (valeur ' + Math.round(ligne.valeur) + ')' : ''));
}
// Galerie terminée et vivante du camp, parmi ses bâtiments (null s'il n'en a pas).
function galerieDuCamp(bats){ return bats.find(b => estGalerie(b) && !b.enCours && !b.mort) || null; }
// 9.1. Place de la galerie dans le plan de construction (plan modifié sur place) : juste après l'aéroport,
// et après la batterie quand elle le suit (plan contre une aviation adverse). Ultra : seulement quand son
// armée domine, ou réserves au-dessus de 1 500, ou après 600 s, et jamais quand son armée est en retard (lot 3)
// (sa batterie avancée, quand elle est prévue, est déjà placée avant l'aéroport). Prérequis (usine) vérifié par
// economieIA comme pour tout bâtiment. Normale, Difficile (lot 3) : la place dans le plan ne compte plus que pour
// l'attente du premier avion (galerieLibre) ; l'épargne et la pose suivent galerieDueIA.
// (Essai du 18 novembre 2026, cinq parties de 900 s à graine fixe : placée en toute fin de plan, après la
// seconde caserne, la seconde usine, la défense fixe et la batterie, Normale et Difficile n'en bâtissaient
// AUCUNE ; leur plan n'est jamais achevé en 15 minutes.)
function ajouterGalerieAuPlan(id, F, plan, U){
  const R = reglagesGalerieIA(id);
  if(!R || !F.galerie || !BATIMENTS[F.galerie]) return;
  if(!U && temps < R.apres) return;
  if(U){
    const S = etatUltra(id);
    if(!(S.domine || camps[id].reserves > 1500 || temps > 600)) return;
    // (Lot 3, 19 novembre 2026, défaut 3 : après 600 s, Ultra la mettait à son plan même avec une armée en retard.)
    if(armeeEnRetardUltra(S, R)) return;
  }
  let i = plan.indexOf('aeroport');
  if(i < 0){ plan.push(F.galerie); return; }
  if(plan[i + 1] === 'batterie') i++;
  plan.splice(i + 1, 0, F.galerie);
}
// Ultra : son armée (S.monArmee, posée par productionUltra à la réflexion précédente) est-elle en retard sur la
// plus forte armée adverse vue par son analyse (A.plusForte) ? Mêmes mesures que celles de sa production.
function armeeEnRetardUltra(S, R){
  const A = S.analyse;
  return !A || (S.monArmee || 0) < R.retard * A.plusForte;
}
// Valeur de combat (valeurCombat) de la plus forte armée hostile au camp id, envahisseurs exclus : unités armées
// en vie, comme les voit tout joueur (la carte entière est visible).
function plusForteArmeeHostile(id){
  const v = {};
  for(const e of ents) if(e.est === 'unite' && !e.mort && e.camp !== 'X' && hostile(id, e.camp)) v[e.camp] = (v[e.camp] || 0) + valeurCombat(e);
  let m = 0; for(const k in v) m = Math.max(m, v[k]);
  return m;
}
// Normale, Difficile : l'ordinateur est-il en difficulté ? Armée en retard (moins de R.retard fois la plus forte
// armée hostile), ou unité ennemie au sol près d'un de ses bâtiments (550 px, comme les menaces de majIACamp)
// depuis moins de R.calme s. Aussi vrai, quand R.domine > 0, si son armée dépasse R.domine fois la plus forte
// armée hostile (il pousse alors son avantage). M : mémoire de sa galerie (menaceT : dernière menace vue).
function enDifficulteGalerieIA(id, armee, bats, R, M){
  if(ents.some(e => e.est === 'unite' && !e.mort && e.def.arme && !(e.def.avion && enVol(e)) && hostile(id, e.camp) && bats.some(b => dist(b, e) < 550))) M.menaceT = temps;
  if(M.menaceT != null && temps - M.menaceT < R.calme) return true;
  let moi = 0; for(const u of armee) moi += valeurCombat(u);
  const fort = plusForteArmeeHostile(id);
  return moi < R.retard * fort || (R.domine > 0 && moi > R.domine * fort);
}
// Défauts 1 et 2 (lot 3, 19 novembre 2026) : somme à garder pour la galerie (ou son missile) quand elle est due
// (galerieDueIA ; Normale, Difficile), à la place de son prix entier. Elle monte de R.epargneTaux par seconde
// jusqu'à cout, sans dépasser les réserves présentes (ce qui a été dépensé n'est plus épargné) ; elle ne monte
// pas, et rien n'est retenu, tant que l'ordinateur est en difficulté. Appelée seulement quand la galerie est au
// plan, donc jamais option décochée.
function epargneGalerieIA(C, armee, bats, gardeC, cout){
  const R = reglagesGalerieIA(C.id), M = memoireGalerieIA(C.id);
  // Entre deux réflexions (0,8 s) ; plafonné pour qu'une longue pause (chantier, attente d'avion) ne compte pas.
  const dt = M.epargneT == null ? 0 : Math.min(2, Math.max(0, temps - M.epargneT));
  M.epargneT = temps;
  if(!R || !R.epargneTaux || enDifficulteGalerieIA(C.id, armee, bats, R, M)) return 0;
  M.epargne = Math.min(cout, (M.epargne || 0) + R.epargneTaux*dt, Math.max(0, C.reserves - gardeC));
  return M.epargne;
}
// Épargne « due » (Normale, Difficile), rendue sous la forme {due, quoi, ep} (ep : somme épargnée, à garder ;
// SANS_GALERIE_DUE quand rien n'est dû) :
//  - quoi 'galerie' : galerie au plan, pas encore posée (chantier compris), et tous les bâtiments du plan jusqu'à
//    l'aéroport compris sont là (même décompte que la boucle du plan d'economieIA). La batterie qui la précède
//    dans le plan contre une aviation adverse n'est pas attendue : elle attend elle-même le premier avion, que
//    l'ordinateur tarde souvent à acheter (relevé du 19 novembre 2026, Difficile Karsk, graine 1 : jamais
//    d'épargne en 900 s quand la galerie attendait la batterie). Écart au § 9.1, à valider ;
//  - quoi 'missile' (si R.epargneMissile) : galerie debout, fermée, et un lanceur sans missile ni commande :
//    épargne pour le missile suivant (prix + réserve de sécurité du niveau, ce que demande fabriquerMissileIA).
const SANS_GALERIE_DUE = Object.freeze({due:false, quoi:null, ep:0});
function galerieDueIA(C, F, plan, bats, armee, gardeC){
  const i = F.galerie ? plan.indexOf(F.galerie) : -1;
  if(i < 0) return SANS_GALERIE_DUE;
  const g = bats.find(b => estGalerie(b));
  if(g){
    const R = reglagesGalerieIA(C.id), G = g.def.galerie;
    if(!R || !R.epargneMissile || g.enCours || g.gal.t0 !== null || g.gal.stock + g.gal.fab >= G.lanceurs) return SANS_GALERIE_DUE;
    return {due:true, quoi:'missile', ep:epargneGalerieIA(C, armee, bats, gardeC, G.coutMissile + R.reserveMissile)};
  }
  const iAero = plan.indexOf('aeroport'), fin = iAero >= 0 && iAero < i ? iAero + 1 : i;
  const compte = {};
  for(let k = 0; k < fin; k++){
    const t = plan[k]; compte[t] = (compte[t] || 0) + 1;
    if(bats.filter(b => b.type === t).length < compte[t]) return SANS_GALERIE_DUE;
  }
  return {due:true, quoi:'galerie', ep:epargneGalerieIA(C, armee, bats, gardeC, BATIMENTS[F.galerie].cout)};
}
// Emplacement : dans sa base, à l'opposé de l'adversaire le plus proche (bâtiment d'abord : cibleVague), pour
// qu'une armée qui arrive tombe d'abord sur le reste de la base. trouverEmplacement cherche ensuite une zone
// libre de 3 × 3 autour de ce point.
function centreGalerieIA(id, defaut){
  const e = cibleVague(defaut, id);
  if(!e) return defaut;
  const dx = defaut.x - e.x, dy = defaut.y - e.y, d = Math.hypot(dx, dy) || 1, m = TUILE*3;
  return {x:Math.max(m, Math.min(LARG - m, defaut.x + dx/d*200)), y:Math.max(m, Math.min(HAUT - m, defaut.y + dy/d*200))};
}
// Défaut 5 (lot 3, 19 novembre 2026) : emplacement de la galerie de l'ordinateur (Normale, Difficile, Ultra ;
// appelé seulement pour une galerie, donc jamais option décochée). Avant : centreGalerieIA puis trouverEmplacement,
// dont la spirale partait d'un point à 200 px du QG du côté du bord ; relevé du 19 novembre 2026 (bilanGaleries,
// 9 affrontements × graines 1 à 5, Port-Calmes) : 30 galeries sur 31 à 1 ou 2 cases du bord, et une seule case
// par affrontement et par camp (deux pour un camp de la partie à quatre). Désormais :
//  - un point visé tiré une fois par partie (PLACE_GALERIE : à l'opposé de l'adversaire, à un angle et une
//    distance tirés au hasard), pour que la case change d'une partie à l'autre ;
//  - parmi les cases à au moins P.bord cases du bord et à moins de P.rayon px du QG (dans la base) qui laissent
//    P.degage cases libres tout autour (aucun passage rétréci sous deux cases, aucune sortie de bâtiment touchée)
//    et ne sont pas sur le trajet des collecteurs (QG → minerai proche), une des P.choix plus proches de ce point,
//    tirée au hasard ; celles sans unité dessus d'abord, puis unités comprises (elles s'écartent) ;
//    mesure : voir bilanGaleries (objectif D), résultats sous PLACE_GALERIE ;
//  - à défaut, une case ordinaire (une case libre autour, règle de tout bâtiment de l'ordinateur) qui n'isole
//    aucune case libre et laisse joignable la sortie de chacun de ses bâtiments (parcours de la grille) ;
//  - à défaut encore, l'ancien emplacement (l'ordinateur n'est jamais empêché de bâtir) ; M.repli le compte.
function emplacementGalerieIA(id, type, defaut){
  const R = reglagesGalerieIA(id), P = (R && R.place) || PLACE_GALERIE, M = memoireGalerieIA(id);
  if(!M.vise) M.vise = pointViseGalerieIA(id, defaut, P);
  const t = BATIMENTS[type].taille, cands = [];
  const c0 = Math.max(P.bord, Math.floor((defaut.x - P.rayon)/TUILE)), c1 = Math.min(COLS - P.bord - t, Math.ceil((defaut.x + P.rayon)/TUILE));
  const r0 = Math.max(P.bord, Math.floor((defaut.y - P.rayon)/TUILE)), r1 = Math.min(LIGNES - P.bord - t, Math.ceil((defaut.y + P.rayon)/TUILE));
  for(let r = r0; r <= r1; r++) for(let c = c0; c <= c1; c++){
    const x = (c + t/2)*TUILE, y = (r + t/2)*TUILE;
    if(Math.hypot(x - defaut.x, y - defaut.y) > P.rayon || !emplacementValide(type, c, r, true)) continue;
    cands.push({c, r, x, y, d:Math.hypot(x - M.vise.x, y - M.vise.y)});
  }
  cands.sort((a, b) => a.d - b.d);
  const trajets = trajetsRecolteIA(defaut);
  const degagee = k => zoneDegagee(k.c, k.r, t, P.degage) && !trajets.some(s => distanceSegment(k.x, k.y, s) < t*TUILE/2 + TUILE);
  // (Cases sans unité dessus en tête, puis les autres admises : relevé du 19 novembre 2026, capMorvent, partie à
  // quatre, graine 1 : 12 cases admises pour J mais 2 seulement sans unité, presque la même ; la galerie tombait
  // toujours en (8, 40).)
  const admises = cands.filter(degagee), libres = admises.filter(k => emplacementLibreIA(type, k.c, k.r));
  let p = tirerParmiProchesIA(libres.concat(admises.filter(k => !libres.includes(k))), P.choix);
  if(!p && cands.length){
    const depart = caseSortieBatiment(defaut), avant = casesJoignables(depart);
    const sorties = ents.filter(e => e.est === 'batiment' && !e.mort && e.camp === id).map(caseSortieBatiment);
    p = cands.find(k => !galerieGene(k.c, k.r, t, depart, avant.n, sorties));
  }
  if(p) return {c:p.c, r:p.r};
  M.repli = (M.repli || 0) + 1;
  return trouverEmplacement(type, centreGalerieIA(id, defaut));
}
// Une case tirée au hasard parmi les n premières de la liste (déjà triée, la plus proche du point visé en tête) ;
// null si la liste est vide. Option cochée seulement (appelée par emplacementGalerieIA).
function tirerParmiProchesIA(liste, n){
  if(!liste.length) return null;
  return liste[Math.floor(Math.random()*Math.min(liste.length, Math.max(1, n || 1)))];
}
// Point visé (tirage au hasard, une fois par partie et par camp) : à l'opposé de l'adversaire le plus proche
// (cibleVague), à ± P.angle radians près, entre P.distMin et P.distMax px de defaut (le QG).
function pointViseGalerieIA(id, defaut, P){
  const e = cibleVague(defaut, id);
  const a0 = e ? Math.atan2(defaut.y - e.y, defaut.x - e.x) : 0;
  const a = a0 + (Math.random()*2 - 1)*P.angle, d = P.distMin + Math.random()*(P.distMax - P.distMin);
  return {x:defaut.x + Math.cos(a)*d, y:defaut.y + Math.sin(a)*d};
}
// Vrai si le carré de t cases en (c, r), agrandi de m cases de chaque côté, est entièrement dans la carte et
// libre (grille à 0 : ni eau, ni obstacle, ni bâtiment). Lecture seule.
function zoneDegagee(c, r, t, m){
  for(let rr = r - m; rr < r + t + m; rr++) for(let cc = c - m; cc < c + t + m; cc++)
    if(cc < 0 || rr < 0 || cc >= COLS || rr >= LIGNES || grille[rr*COLS + cc] !== 0) return false;
  return true;
}
// Trajets des collecteurs : segments du point de dépôt (defaut, le QG) aux gisements non épuisés à moins de 640 px.
function trajetsRecolteIA(defaut){
  return noeuds.filter(n => n.reste > 0 && Math.hypot(n.x - defaut.x, n.y - defaut.y) < 640).map(n => ({x0:defaut.x, y0:defaut.y, x1:n.x, y1:n.y}));
}
// Distance du point (x, y) au segment s. Fonction pure.
function distanceSegment(x, y, s){
  const dx = s.x1 - s.x0, dy = s.y1 - s.y0, l2 = dx*dx + dy*dy;
  const k = l2 ? Math.max(0, Math.min(1, ((x - s.x0)*dx + (y - s.y0)*dy)/l2)) : 0;
  return Math.hypot(x - s.x0 - k*dx, y - s.y0 - k*dy);
}
// Case libre où sortent les unités d'un bâtiment (même calcul que positionSortie, sans le hasard).
function caseSortieBatiment(b){
  return plusProcheLibre(Math.floor(b.x/TUILE), Math.floor((b.y + (b.rayon || 0) + 20)/TUILE)) || [Math.floor(b.x/TUILE), Math.floor(b.y/TUILE)];
}
// Cases libres joignables depuis depart (pas de 4 directions sur la grille) : {n, vu}. Lecture seule.
function casesJoignables(depart){
  const vu = new Uint8Array(COLS*LIGNES), k0 = depart[1]*COLS + depart[0];
  if(grille[k0] !== 0) return {n:0, vu};
  const file = [k0]; vu[k0] = 1; let n = 0;
  while(file.length){
    const k = file.pop(), kc = k % COLS, kr = (k/COLS)|0; n++;
    if(kc > 0 && !vu[k-1] && grille[k-1] === 0){ vu[k-1] = 1; file.push(k-1); }
    if(kc < COLS-1 && !vu[k+1] && grille[k+1] === 0){ vu[k+1] = 1; file.push(k+1); }
    if(kr > 0 && !vu[k-COLS] && grille[k-COLS] === 0){ vu[k-COLS] = 1; file.push(k-COLS); }
    if(kr < LIGNES-1 && !vu[k+COLS] && grille[k+COLS] === 0){ vu[k+COLS] = 1; file.push(k+COLS); }
  }
  return {n, vu};
}
// Une galerie de t cases en (c, r) gênerait-elle ? Elle isole des cases libres (les cases joignables depuis depart
// baissent de plus que ses t × t cases) ou rend une sortie de bâtiment injoignable. La grille est remise en état.
function galerieGene(c, r, t, depart, nAvant, sorties){
  const cases = [];
  for(let rr = r; rr < r + t; rr++) for(let cc = c; cc < c + t; cc++) cases.push(rr*COLS + cc);
  for(const k of cases) grille[k] = 3;
  const apres = casesJoignables(depart);
  for(const k of cases) grille[k] = 0;
  return apres.n < nAvant - t*t || sorties.some(s => !apres.vu[s[1]*COLS + s[0]]);
}
// 9.2. Fabrication : galerie fermée, place libre sur un lanceur, et réserves au-delà de retenue (ce que
// l'économie garde pour un collecteur et le prochain bâtiment) plus la réserve de sécurité du niveau. commanderMissile fait les mêmes contrôles et
// prélève le même prix que pour le joueur ; empechementFabrication est consulté avant pour ne pas encombrer
// les messages du camp d'un refus.
function fabriquerMissileIA(C, bats, retenue){
  const b = galerieDuCamp(bats), R = b && reglagesGalerieIA(C.id);
  if(!R || b.gal.t0 !== null) return;
  const G = b.def.galerie;
  // (Contrôle du 19 novembre 2026 : avec « retenue » en plus, l'économie de l'ordinateur ne réunissait presque
  // jamais la somme, et la galerie de Halden, bâtie pour 1 200, restait sans missile. La galerie est payée :
  // le missile passe maintenant avant le prochain bâtiment ; seule la réserve de sécurité du niveau reste.)
  // Lot B (22 novembre 2026, § 12.6) : galerie vide et lourd justifié → un lourd à la place du léger. Sans lot B
  // (case décochée, ou en ligne avant l'étape « en ligne ») ou à Normale, R.lourd est sans effet : comme avant.
  if(lourdVouluIA(C, b, R)){
    if(commanderMissileLourd(b)){ memoireGalerieIA(C.id).projetLourd = null; noterGalerieIA(C.id, {quoi:'commandeLourd'}); }
    return;
  }
  // Projet lourd ouvert (25 novembre 2026) : pas de léger en attendant que l'épargne couvre le lourd.
  if(memoireGalerieIA(C.id).projetLourd) return;
  if(C.reserves < G.coutMissile + R.reserveMissile || empechementFabrication(b)) return;
  if(commanderMissile(b)) noterGalerieIA(C.id, {quoi:'commande', stock:b.gal.stock, fab:b.gal.fab});
}
// Le missile lourd est-il voulu maintenant (cahier § 12.6) ? Galerie vide, réserves au-delà du prix + R.lourd.reserve,
// empechementFabricationLourd muet, et une cible qui le justifie (LOURD_IA). L'évaluation de la cible est gardée
// R.lourd.recherche s dans la mémoire de la galerie (M.lourdT, M.lourdOk). Lecture seule, hors cette mémoire.
function lourdVouluIA(C, b, R){
  const L = R.lourd, G = b.def.galerie, g = b.gal;
  if(!L || !G.lourd || !galeriesActives()) return false;
  if(g.stock > 0 || g.fab > 0 || g.lourd > 0 || g.fabLourd > 0) return false;
  if(temps < (L.apres || 0)) return false;
  if(C.reserves < G.lourd.cout + L.reserve || empechementFabricationLourd(b)) return false;
  const M = memoireGalerieIA(C.id);
  if(M.projetLourd) return true;   // cible déjà jugée à l'ouverture du projet
  if(M.lourdT != null && temps < M.lourdT) return M.lourdOk === true;
  M.lourdT = temps + L.recherche;
  M.lourdOk = lourdJustifieIA(C.id, G, L);
  return M.lourdOk;
}
// Projet lourd (25 novembre 2026, voir LOURD_IA) : rend la somme à garder pour le lourd (0 sans projet). Ouvre le
// projet quand la partie a duré L.apres s, que la galerie est fermée et vide, qu'aucune pause ne court et que la
// cible le justifie (même jugement que lourdVouluIA, gardé L.recherche s) ; le ferme quand un lourd est commandé ou
// prêt, quand la galerie n'est plus vide, ou après L.patience s. Appelée option cochée seulement.
function projetLourdIA(C, bats, armee, gardeC){
  const b = galerieDuCamp(bats), R = b && reglagesGalerieIA(C.id), L = R && R.lourd;
  if(!L || !L.epargneTaux || !b.def.galerie.lourd || temps < L.apres) return 0;
  const M = memoireGalerieIA(C.id), g = b.gal, G = b.def.galerie;
  const dt = M.lourdEpT == null ? 0 : Math.min(2, Math.max(0, temps - M.lourdEpT));
  M.lourdEpT = temps;
  // Tant qu'un lourd est commandé ou prêt, la pause est repoussée : après son tir, L.pause s de légers (alternance).
  if(g.lourd > 0 || g.fabLourd > 0){ M.projetLourd = null; M.lourdPauseT = temps + L.pause; return 0; }
  if(g.stock > 0 || g.fab > 0){ M.projetLourd = null; return 0; }
  if(M.projetLourd){
    if(temps - M.projetLourd.t0 > L.patience){
      M.projetLourd = null; M.lourdPauseT = temps + L.pause;
      noterGalerieIA(C.id, {quoi:'projetLourdAbandonne'});
      return 0;
    }
  } else {
    if(g.t0 !== null || temps < (M.lourdPauseT || 0)) return 0;
    if(M.lourdT == null || temps >= M.lourdT){ M.lourdT = temps + L.recherche; M.lourdOk = lourdJustifieIA(C.id, G, L); }
    if(!M.lourdOk) return 0;
    M.projetLourd = {t0:temps, ep:0};
    noterGalerieIA(C.id, {quoi:'projetLourd'});
  }
  const P = M.projetLourd;
  if(enDifficulteGalerieIA(C.id, armee, bats, R, M)) return 0;
  P.ep = Math.min(G.lourd.cout + L.reserve, P.ep + L.epargneTaux*dt, Math.max(0, C.reserves - gardeC));
  return P.ep;
}
// La cible justifie-t-elle un lourd ? Parasol hostile sans Zénith, ou meilleure zone au rayon du lourd ≥ facteur ×
// meilleure zone au rayon du léger. Fonction de lecture (ce que tout joueur voit).
function lourdJustifieIA(id, G, L){
  const camps_ = {};
  for(const e of ents) if(e.est === 'batiment' && !e.mort && hostile(id, e.camp) && e.camp !== 'X'){
    const c = camps_[e.camp] || (camps_[e.camp] = {parasol:false, zenith:false});
    if(estParasol(e) && !e.enCours) c.parasol = true;
    if(estZenith(e)) c.zenith = true;
  }
  for(const k in camps_) if(camps_[k].parasol && !camps_[k].zenith) return true;
  const leger = meilleureZoneGalerie(id, G, G.lanceurs, 0);
  const lourd = meilleureZoneGalerie(id, G.lourd, 1, 0, delaiTirGalerie(1) - CYCLE_GALERIE.vol + G.lourd.vol);
  return !!lourd && lourd.valeur > 0 && lourd.valeur >= L.facteur * (leger ? leger.valeur : 0);
}

// ---------- Défense antimissile de l'ordinateur (19 novembre 2026, cahier § 11.4) ----------
// Option cochée seulement (economieIA n'appelle tout ceci que si galeriesActives()). Facile : rien. Sans triche :
// il bâtit avec construireBatiment comme ses autres bâtiments (prix, prérequis et limites vérifiés avant), commande
// ses munitions par commanderMunition (mêmes contrôles et même prix que le joueur), et ne se fonde que sur ce que
// tout joueur voit (une galerie adverse, même en chantier, est visible sur la carte). La réponse aux propositions
// d'interception (oui s'il a une munition) est dans reponseOrdinateur, avec la règle elle-même.
// Seuils par niveau (chiffres de départ, à régler par la mesure : voir serieDefense dans verif-missions-moteur.js) :
//   radars          : radars de veille voulus après la batterie (cahier : Normale 1, Difficile 2, Ultra 3) ;
//   stockVise       : munitions prêtes ou commandées visées (cahier : 2) ;
//   reserveMunition : réserve de sécurité gardée au-delà du prix d'une munition (comme reserveMissile) ;
//   epargneTaux     : crédits par seconde mis de côté pour la batterie puis pour chaque radar, comme l'épargne de
//                     la galerie (§ 10) : la somme monte peu à peu, les unités continuent d'être produites ;
//   partageGalerie  : facteur appliqué à epargneTaux quand sa propre galerie est épargnée en même temps (les deux
//                     épargnes ensemble ne retiennent pas plus d'environ 9 par seconde sur un revenu de 10 à 13) ;
//   retard, calme, domine : « en difficulté » comme pour la galerie (enDifficulteGalerieIA) : pas d'épargne tant
//                     que son armée est sous retard × la plus forte armée hostile, ni moins de calme s après une
//                     unité ennemie près de sa base ;
//   distanceRadar   : px du QG où chercher la place d'un radar (dans la base), dans la direction la plus éloignée
//                     des autres radars et de la batterie.
// Lot B (22 novembre 2026, cahier § 12.6) : Batterie Zénith.
//   zenith          : null (Normale : jamais) ; 'lourd' (Difficile : après la Parasol et un premier radar, seulement
//                     après qu'un camp hostile a ouvert sa galerie pour un tir lourd, alerte publique) ; 'complet'
//                     (Ultra : de même, et aussi dès que sa défense légère est complète, Parasol, radars voulus et
//                     stockVise munitions, si son armée n'est pas en retard) ;
//   stockViseZenith : munitions de Zénith prêtes ou commandées visées (cahier : 1).
// Même épargne progressive et mêmes précautions que la Parasol (defenseDueIA).
const IA_DEFENSE = {
  normal:   {radars:1, stockVise:2, reserveMunition:100, epargneTaux:6, partageGalerie:0.5, retard:0.8, calme:45, domine:0, distanceRadar:260, zenith:null, stockViseZenith:0},
  difficile:{radars:2, stockVise:2, reserveMunition:100, epargneTaux:6, partageGalerie:0.5, retard:0.8, calme:45, domine:0, distanceRadar:260, zenith:'lourd', stockViseZenith:1},
  ultra:    {radars:3, stockVise:2, reserveMunition:100, epargneTaux:6, partageGalerie:0.5, retard:0.8, calme:45, domine:0, distanceRadar:260, zenith:'complet', stockViseZenith:1},
};
function reglagesDefenseIA(id){ return IA_DEFENSE[niveauIA(id)] || null; }
// Mémoire de la défense d'un ordinateur (créée seulement option cochée, niveau Normale et au-dessus) : menace =
// une galerie hostile a été vue (le reste ensuite : elle peut être rebâtie) ; epargne, epargneT, menaceT : épargne
// progressive ; journal : décisions datées (chantier, munition), lu par les essais.
function memoireDefenseIA(id){
  const E = etatIA(id);
  return E.defense || (E.defense = {menace:false, epargne:0, epargneT:null, journal:[]});
}
function noterDefenseIA(id, ligne){
  const J = memoireDefenseIA(id).journal;
  J.push(Object.assign({t:Math.round(temps*10)/10}, ligne)); if(J.length > 200) J.shift();
  journalUltra(id, 'défense : ' + ligne.quoi + (ligne.type ? ' ' + ligne.type : ''));
}
// Un camp hostile a-t-il une galerie (chantier compris) ? Ce que tout joueur voit. Lecture seule.
function galerieHostileVue(id){
  for(const e of ents) if(e.est === 'batiment' && !e.mort && estGalerie(e) && hostile(id, e.camp)) return true;
  return false;
}
// Un camp hostile a-t-il une galerie terminée (capable de tirer) ? Lecture seule (lot du 26 novembre 2026).
function galerieHostileFinie(id){
  for(const e of ents) if(e.est === 'batiment' && !e.mort && !e.enCours && estGalerie(e) && hostile(id, e.camp)) return true;
  return false;
}
// Prochain bâtiment de défense à poser (fonction de lecture) : la batterie d'abord, puis les radars jusqu'à R.radars ;
// rien tant qu'un chantier de défense est en cours (un à la fois), ni pour un radar avant la batterie terminée.
// zenithVoulue (lot B, 22 novembre 2026) : la Zénith passe alors après la Parasol et le premier radar, avant les autres
// radars ; faux (toujours, hors lot B ou à Normale) : exactement la règle d'avant.
function prochaineDefenseIA(bats, R, zenithVoulue){
  let parasol = null, radars = 0, zenith = null;
  for(const b of bats){
    if(estParasol(b)) parasol = b;
    else if(estRadar(b)){ if(b.enCours) return null; radars++; }
    else if(estZenith(b)) zenith = b;
  }
  if(!parasol) return 'parasol';
  if(parasol.enCours) return null;
  if(zenithVoulue && !zenith && radars >= 1) return 'zenith';
  if(zenith && zenith.enCours) return null;
  return radars < R.radars ? 'radar' : null;
}
// La Zénith est-elle voulue (cahier § 12.6) ? Difficile et Ultra : un camp hostile a ouvert sa galerie pour un tir
// lourd (M.lourdVu, noté à l'alerte d'ouverture, publique) ; Ultra aussi quand sa défense légère est complète
// (Parasol terminée, R.radars radars terminés, R.stockVise munitions prêtes) et que son armée n'est pas en retard.
function zenithVoulueIA(id, R, M, bats){
  if(!R.zenith || !galeriesActives()) return false;
  if(M.lourdVu) return true;
  // Lot du 26 novembre 2026 (Difficile et Ultra) : dès qu'un camp hostile a une galerie (M.menace : chantier compris,
  // visible de tous), sans attendre une ouverture en tir lourd. (Relevé avant le lot : aucune Zénith bâtie par un
  // ordinateur sur les parties mesurées.)
  if(lotIA(id) && M.menace) return true;
  if(R.zenith !== 'complet') return false;
  const p = bats.find(b => estParasol(b) && !b.enCours);
  if(!p || p.para.stock < R.stockVise || bats.filter(b => estRadar(b) && !b.enCours).length < R.radars) return false;
  const R2 = reglagesGalerieIA(id);
  return !!R2 && !armeeEnRetardUltra(etatUltra(id), R2);
}
const SANS_DEFENSE_DUE = Object.freeze({due:false, quoi:null, ep:0});
// Radars perdus (correction du 20 novembre 2026, constat du contrôle : l'ordinateur Normale rebâtissait sans fin
// un radar détruit au même endroit exposé, 1 250 de réserves en 4 minutes). La mémoire suit ses radars (les siens :
// rien de caché) ; un radar disparu est une perte, datée, avec sa place. Ensuite : pas de nouveau radar avant
// ATTENTE_RADAR_PERDU secondes, pas plus de RADARS_REBATIS_MAX reconstructions dans la partie, et jamais près d'une
// place perdue (emplacementDefenseIA).
const ATTENTE_RADAR_PERDU = 60, RADARS_REBATIS_MAX = 2;
function suivreRadarsIA(M, bats){
  const vus = {};
  for(const b of bats) if(estRadar(b)) vus[b.id] = {x:b.x, y:b.y};
  if(M.radars) for(const id in M.radars) if(!vus[id]){
    (M.radarsPerdus || (M.radarsPerdus = [])).push({x:M.radars[id].x, y:M.radars[id].y, t:temps});
  }
  M.radars = vus;
}
function radarPermisIA(M){
  const P = M.radarsPerdus;
  if(!P || !P.length) return true;
  return P.length <= RADARS_REBATIS_MAX && temps - P[P.length - 1].t >= ATTENTE_RADAR_PERDU;
}
// Épargne due pour la défense, {due, quoi, ep} (ep : somme épargnée à garder) ; SANS_DEFENSE_DUE sinon. garde :
// ce qui est déjà retenu avant elle (la réserve du collecteur) ; galDue : l'épargne de sa propre galerie (le taux
// est partagé quand elle monte en même temps). Même loi que epargneGalerieIA, dans sa propre mémoire, avec une
// différence : quand les réserves dépassent déjà, au-delà de garde, le prix voulu, l'épargne est complète tout de
// suite (rien n'est retiré à l'armée : l'argent dort, ou attendait la galerie, qui passe après la défense). (Relevé du 19 novembre 2026,
// Difficile contre Difficile, graine 25 : Karsk avait 1 100 à 1 400 en réserve juste après le chantier de la
// galerie adverse, mais l'épargne à 3 par seconde ne passait pas 300 avant la fin de la partie, 270 s plus tard.)
// veutGalerie : sa propre galerie est à son plan. Tant qu'elle n'est pas posée (chantier compris), la défense
// attend, sauf s'il a déjà subi un tir de galerie (M.subi, noté au départ d'un missile hostile : ce que l'alerte
// dit à tout joueur). Radars : voir suivreRadarsIA (pas de reconstruction sans fin).
function defenseDueIA(C, bats, armee, garde, galDue, veutGalerie){
  const R = reglagesDefenseIA(C.id);
  if(!R) return SANS_DEFENSE_DUE;
  const M = memoireDefenseIA(C.id);
  suivreRadarsIA(M, bats);
  if(!M.menace) M.menace = galerieHostileVue(C.id);
  if(!M.menace || !bats.some(b => b.type === 'usine' && !b.enCours)) return SANS_DEFENSE_DUE;
  // (galeriePosee : une galerie déjà bâtie puis détruite ne remet pas la défense en attente.)
  if(!M.galeriePosee && bats.some(b => estGalerie(b))) M.galeriePosee = true;
  // (Lot du 26 novembre 2026, Difficile et Ultra : l'attente de sa propre galerie cesse dès qu'une galerie hostile est
  // terminée, donc capable de tirer. Relevé avant le lot : Halden Difficile, qui ne réunissait jamais le prix de son
  // Aiguille, ne posait jamais de Parasol, même 650 s après la galerie adverse.)
  if(veutGalerie && !M.subi && !M.galeriePosee && !(lotIA(C.id) && galerieHostileFinie(C.id))){ M.epargneT = null; return SANS_DEFENSE_DUE; }
  let quoi = prochaineDefenseIA(bats, R, zenithVoulueIA(C.id, R, M, bats));
  if(quoi === 'radar' && !radarPermisIA(M)) quoi = null;
  if(!quoi){ M.epargneT = null; return SANS_DEFENSE_DUE; }
  const dt = M.epargneT == null ? 0 : Math.min(2, Math.max(0, temps - M.epargneT));
  M.epargneT = temps;
  if(enDifficulteGalerieIA(C.id, armee, bats, R, M)) return {due:true, quoi, ep:0};
  const cout = BATIMENTS[quoi].cout, galerieEpargnee = galDue.due && galDue.quoi === 'galerie';
  const taux = R.epargneTaux * (galerieEpargnee ? R.partageGalerie : 1);
  // (La défense passe avant la galerie : ce que la galerie a épargné compte ici comme disponible. Premier essai,
  // épargne de la galerie déduite : même partie, toujours rien de posé.)
  const surplus = C.reserves - garde >= cout;
  M.epargne = Math.min(cout, surplus ? cout : M.epargne + taux*dt, Math.max(0, C.reserves - garde));
  return {due:true, quoi, ep:M.epargne};
}
// Place d'un bâtiment de défense (fonction de lecture). Batterie : près du centre de la base, entre le QG et
// l'usine, pour que sa zone (560 px) couvre les deux. Radar : à distanceRadar px du QG, dans celle de huit directions
// qui est la plus loin des autres radars et de la batterie (pas tous détruits d'un même coup), à 3 cases du bord au
// moins ; trouverEmplacement cherche ensuite une case libre autour, comme pour ses autres bâtiments.
function emplacementDefenseIA(type, bats, qg, R, perdus){
  // (Lot B, 22 novembre 2026 : la Zénith au même endroit que la Parasol, trouverEmplacement prenant la case libre
  // la plus proche ; sa zone de 900 px couvre de là toute la base.)
  if(type === 'parasol' || type === 'zenith'){
    const u = bats.find(b => b.type === 'usine' && !b.enCours);
    return trouverEmplacement(type, u ? {x:(qg.x + u.x)/2, y:(qg.y + u.y)/2} : qg);
  }
  const autres = bats.filter(b => estRadar(b) || estBatterie(b)), m = TUILE*3;
  let point = qg, loin = -1;
  for(let k = 0; k < 8; k++){
    const a = k*Math.PI/4;
    const x = Math.max(m, Math.min(LARG - m, qg.x + Math.cos(a)*R.distanceRadar)), y = Math.max(m, Math.min(HAUT - m, qg.y + Math.sin(a)*R.distanceRadar));
    let d = Infinity; for(const b of autres) d = Math.min(d, Math.hypot(b.x - x, b.y - y));
    // Une direction où un radar a déjà été détruit passe après toutes les autres (20 novembre 2026).
    if(perdus && perdus.some(q => Math.hypot(q.x - x, q.y - y) < TUILE*4)) d = Math.min(d, 0);
    if(d > loin){ loin = d; point = {x, y}; }
  }
  return trouverEmplacement(type, point);
}
// Pose du bâtiment dû quand l'épargne l'atteint : aucun autre chantier du camp en cours (un ouvrier, un chantier
// à la fois, comme le plan), prérequis terminé, limite par camp respectée, réserves au-delà de garde.
function construireDefenseIA(C, d, bats, ouvriers, qg, garde){
  const D = BATIMENTS[d.quoi], R = reglagesDefenseIA(C.id);
  if(!R || !d.due || d.ep < D.cout || !ouvriers.length || !qg) return;
  if(C.reserves - garde < D.cout || empechementLimite(C.id, d.quoi)) return;
  if(D.requiert && !bats.some(b => b.type === D.requiert && !b.enCours)) return;
  if(ents.some(e => e.camp === C.id && e.est === 'batiment' && e.enCours && !e.mort)) return;
  const pos = emplacementDefenseIA(d.quoi, bats, qg, R, memoireDefenseIA(C.id).radarsPerdus);
  const o = ouvriers.find(o => !o.ordre || o.ordre.type === 'reparer') || ouvriers.find(u => !(u.ordre && u.ordre.type === 'capturer')) || ouvriers[0];   // (capture : voir economieIA)
  if(!pos || !o) return;
  const nb = construireBatiment(C.id, d.quoi, pos.c, pos.r, [o]);
  if(nb){ memoireDefenseIA(C.id).epargne = 0; noterDefenseIA(C.id, {quoi:'chantier', type:d.quoi, x:Math.round(nb.x), y:Math.round(nb.y)}); }
}
// Munitions : batterie terminée, moins de stockVise prêtes ou commandées, réserves au-delà de garde (collecteur à
// racheter) plus le prix et la réserve de sécurité. empechementMunition est consulté avant, pour ne pas encombrer
// les messages du camp d'un refus ; commanderMunition prélève le prix.
function munitionsDefenseIA(C, garde){
  const R = reglagesDefenseIA(C.id), b = R && batterieDe(C.id);
  if(b){
    const p = b.para, D = b.def.defense;
    if(!(p.stock + p.fab >= R.stockVise || C.reserves - garde < D.coutMunition + R.reserveMunition || empechementMunition(b)))
      if(commanderMunition(b)) noterDefenseIA(C.id, {quoi:'munition', stock:p.stock, fab:p.fab});
  }
  // Batterie Zénith (lot B, 22 novembre 2026) : R.stockViseZenith munitions (cahier : 1). Sans Zénith : rien.
  const z = R && R.stockViseZenith ? batterieDe(C.id, 'zenith') : null;
  if(!z) return;
  const q = z.para, X = z.def.defense;
  if(q.stock + q.fab >= R.stockViseZenith || C.reserves - garde < X.coutMunition + R.reserveMunition || empechementMunition(z)) return;
  if(commanderMunition(z)) noterDefenseIA(C.id, {quoi:'munitionZenith', stock:q.stock, fab:q.fab});
}
// Dégâts attendus d'un tir sur une entité à d px (bord compris) du point visé : n missiles, chute linéaire
// jusqu'à la moitié au bord (explosionZone, bord 0,5), efficacité de l'arme « missileGalerie ». La dispersion
// (Karsk) est comptée comme un éloignement moyen de la moitié de l'écart maximal. Fonction pure.
function degatsAttendusGalerie(G, n, e, d){
  const dd = d + G.dispersion*0.5;
  if(dd > G.rayon) return 0;
  return G.degats * n * (1 - 0.5*dd/G.rayon) * efficacite('missileGalerie', e);
}
// Valeur, en crédits, de ce qu'un tir ôte à une entité ennemie (fonction pure). Bâtiments d'abord, pondérés
// selon leur rôle (aéroport, usine, défenses, QG ; le QG, sans prix, vaut 1 500), avec un bonus s'il est
// détruit ; unités ensuite, comptées à moitié (15,5 s séparent l'ouverture de l'impact depuis le 2 décembre 2026 : elles ont pu partir).
function valeurCibleGalerie(e, deg){
  if(deg <= 0) return 0;
  const part = Math.min(1, deg / Math.max(1, e.pv));
  if(e.est === 'batiment'){
    const prix = e.type === 'qg' ? 1500 : (e.def.cout || 400);
    const role = e.def.aeroport ? 1.6 : e.type === 'usine' ? 1.4 : e.def.arme ? 1.3 : e.type === 'qg' ? 1.2 : 1;
    return prix * role * part * (deg >= e.pv ? 1.5 : 1);
  }
  return Math.max(30, e.def.cout || 0) * part * 0.5;
}
// Entités qu'un missile de galerie du camp id peut viser ou compter : ennemies, vivantes, jamais une galerie
// fermée (intouchable), ni un avion en vol (efficacité nulle). Les neutres sont rendus à part (à éviter).
// delai (facultatif) : s entre l'ordre de tir et le dernier impact (delaiTirGalerie) ; une galerie adverse
// ouverte qui se sera refermée d'ici là n'est ni visée ni comptée. (Correction du 19 novembre 2026 : sans ce
// filtre, le tir ordinaire pouvait viser une galerie ouverte depuis plus de 3 s, refermée 13 s plus tard à
// l'impact (chiffres du cycle de 16 s de l'époque ; 14,5 s après l'allongement du 19 novembre, 15,5 s depuis le lot allure du 2 décembre 2026), et gaspiller ses missiles sur une porte close.)
function ciblesGalerieIA(id, delai){
  const cibles = [], neutres = [];
  for(const e of ents){
    if(e.mort || e.demo || galerieFermee(e) || (e.def.avion && enVol(e))) continue;
    if(delai != null && galerieHorsDeAtteinte(e, delai, MARGE_CONTRE_TIR)) continue;
    if(e.camp === 'N'){ if(!allies(id, e.camp)) neutres.push(e); continue; }
    if(hostile(id, e.camp)) cibles.push(e);
  }
  return {cibles, neutres};
}
// Valeur d'une zone pour un tir de n missiles de la galerie G centré en (x, y) (sert aussi au contre-tir,
// contreTirGalerieIA). Une zone qui toucherait un bâtiment ou une unité neutre vaut 0 (aucun dégât collatéral voulu).
function valeurZoneGalerie(G, n, liste, x, y){
  let v = 0;
  for(const e of liste.cibles){
    const d = Math.max(0, Math.hypot(e.x - x, e.y - y) - e.rayon*0.5);
    if(d <= G.rayon) v += valeurCibleGalerie(e, degatsAttendusGalerie(G, n, e, d));
  }
  for(const e of liste.neutres) if(Math.hypot(e.x - x, e.y - y) - e.rayon*0.5 <= G.rayon + 20) return 0;
  return v;
}
// Zone adverse de plus grande valeur pour la galerie G et n missiles : chaque entité ennemie est un centre
// candidat. Bâtiments d'abord : la meilleure zone centrée sur un bâtiment est retenue si elle atteint seuil ;
// sinon, la meilleure de toutes (groupes d'unités compris). La zone retenue est ensuite recentrée une fois
// sur le barycentre (pondéré par la valeur) de ce qu'elle touche, si cela vaut davantage.
// Renvoie {x, y, valeur, cible} (cible : entité au centre) ou null.
// delai (lot B, 22 novembre 2026) : s entre l'ordre et l'impact, si ce n'est pas celui du léger (lourd : vol de 8 s).
function meilleureZoneGalerie(id, G, n, seuil, delai){
  const liste = ciblesGalerieIA(id, delai != null ? delai : delaiTirGalerie(n));
  let best = null, bestBat = null;
  for(const c of liste.cibles){
    const v = valeurZoneGalerie(G, n, liste, c.x, c.y);
    if(v <= 0) continue;
    if(!best || v > best.valeur) best = {x:c.x, y:c.y, valeur:v, cible:c};
    if(c.est === 'batiment' && (!bestBat || v > bestBat.valeur)) bestBat = {x:c.x, y:c.y, valeur:v, cible:c};
  }
  if(bestBat && bestBat.valeur >= (seuil || 0)) best = bestBat;
  if(!best) return null;
  let sx = 0, sy = 0, sp = 0;
  for(const e of liste.cibles){
    const d = Math.max(0, Math.hypot(e.x - best.x, e.y - best.y) - e.rayon*0.5);
    if(d > G.rayon) continue;
    const p = valeurCibleGalerie(e, degatsAttendusGalerie(G, n, e, d));
    sx += e.x*p; sy += e.y*p; sp += p;
  }
  if(sp > 0){
    const x = sx/sp, y = sy/sp, v = valeurZoneGalerie(G, n, liste, x, y);
    if(v > best.valeur) best = {x, y, valeur:v, cible:best.cible};
  }
  return best;
}
// Retenue (sert aussi au contre-tir, contreTirGalerieIA). Somme des prix des unités ennemies à
// moins de rayon px de (x, y), avions en vol compris (ils peuvent frapper la galerie ouverte).
function valeurEnnemiePres(id, x, y, rayon){
  let s = 0;
  for(const e of ents) if(e.est === 'unite' && !e.mort && hostile(id, e.camp) && Math.hypot(e.x - x, e.y - y) < rayon) s += e.def.cout || 0;
  return s;
}
// Un appareil ennemi capable de frapper au sol (hélicoptère, drone, avion en vol ; pas le vaisseau-mère) vole
// à moins de rayon px de (x, y) ?
function appareilMenacantPres(id, x, y, rayon){
  return ents.some(e => e.est === 'unite' && !e.mort && e.def.aerien && e.def.sol && e.def.forme !== 'vaisseauMere' &&
    (!e.def.avion || enVol(e)) && hostile(id, e.camp) && Math.hypot(e.x - x, e.y - y) < rayon);
}
// Motif de retenue du tir (texte pour le journal), ou null : ouvrir, c'est offrir 19,5 s de vulnérabilité.
function retenueGalerieIA(id, b, R){
  if(valeurEnnemiePres(id, b.x, b.y, R.retenueRayon) > R.retenueValeur) return 'ennemis près de la galerie';
  if(R.retenueAir > 0 && appareilMenacantPres(id, b.x, b.y, R.retenueAir)) return 'appareil ennemi à proximité';
  return null;
}
// 9.3. Tir : dès que tous les lanceurs sont chargés (ou un seul depuis attenteSeul s), sur la zone adverse de
// plus grande valeur, si elle vaut au moins valeurMin fois le prix des missiles engagés, et sauf retenue.
// Le tir passe par ouvrirGalerie (mêmes empêchements que le joueur).
function tirGalerieIA(id, bats){
  const b = galerieDuCamp(bats), R = b && reglagesGalerieIA(id);
  if(!R) return;
  const M = memoireGalerieIA(id), g = b.gal, G = b.def.galerie;
  // Lot B (22 novembre 2026) : un lourd prêt part comme une salve complète, au rayon du lourd, et ne part que s'il
  // vaut valeurMin × son prix. Sans lourd (toujours, hors lot B), exactement comme avant.
  const lourd = g.lourd > 0 && !!G.lourd;
  if(g.t0 !== null || (g.stock < 1 && !lourd)){ M.pretT = null; return; }
  if(M.pretT === null) M.pretT = temps;
  const n = lourd ? 1 : Math.min(g.stock, G.lanceurs);
  if(!lourd && n < G.lanceurs && temps - M.pretT < R.attenteSeul) return;
  if(temps < M.rechercheT) return;
  M.rechercheT = temps + R.recherche;
  if(retenueGalerieIA(id, b, R)) return;
  const seuil = lourd ? R.valeurMin * G.lourd.cout : R.valeurMin * G.coutMissile * n;
  const z = lourd ? meilleureZoneGalerie(id, G.lourd, 1, seuil, CYCLE_GALERIE.departs[0] + G.lourd.vol) : meilleureZoneGalerie(id, G, n, seuil);
  if(!z || z.valeur < seuil || empechementTirGalerie(b, z.x, z.y)) return;
  if(ouvrirGalerie(b, z.x, z.y)){
    M.pretT = null;
    noterGalerieIA(id, {quoi:lourd ? 'tirLourd' : 'tir', n, x:Math.round(z.x), y:Math.round(z.y), valeur:z.valeur, cible:z.cible.type, camp:z.cible.camp, cibleId:z.cible.id});
  }
}

// ---------- 9.4. Riposte à une galerie hostile ouverte (19 novembre 2026) ----------
// Une galerie adverse en cycle de tir (b.galT non nul) est vulnérable 19,5 s (CYCLE_GALERIE.duree ; 17,5 s avant le 2 décembre 2026). Tout joueur le sait : l'alerte
// « Galerie ennemie en ouverture ! » donne sa position, la minicarte la marque. L'ordinateur s'en sert :
// petit pouvoir à cible (Normale et au-dessus), super-arme et contre-tir de sa propre galerie (Difficile, Ultra).
// Délai entre l'ordre d'un pouvoir à cible et son DERNIER impact (s), relevé dans activerPouvoir (à tenir en
// accord avec lui) : Frappe 1,2 ; Essaim 2,2 + 25 × 0,11 ; Marteau 2,6 + 15 × 0,22. Le dernier impact, et non
// le premier, pour que tout le pouvoir porte sur la galerie encore ouverte.
const DELAI_IMPACT_POUVOIR = {frappe:1.2, essaim:2.2 + 25*0.11, marteau:2.6 + 15*0.22};
const MARGE_RIPOSTE = 1;      // s : « temps restant > délai du pouvoir + 1 s » (cahier § 9.4)
// s de marge d'un tir de galerie : le départ et l'impact tombent au pas de simulation (50 ms) qui suit leur date,
// et la fermeture adverse aussi ; 0,5 s couvre ces arrondis avec de la réserve.
const MARGE_CONTRE_TIR = 0.5;
function delaiPouvoir(P){ return DELAI_IMPACT_POUVOIR[P.cle] != null ? DELAI_IMPACT_POUVOIR[P.cle] : 3; }
// s entre l'ordre de tir d'une galerie qui engage n missiles et l'impact du dernier (départ + vol de 5 s).
function delaiTirGalerie(n){ return CYCLE_GALERIE.departs[Math.max(0, Math.min(n, CYCLE_GALERIE.departs.length) - 1)] + CYCLE_GALERIE.vol; }
// Secondes d'ouverture qui restent à une galerie en cycle de tir (0 si elle est fermée). Fonction pure.
function resteOuvertureGalerie(b){ return b.galT == null ? 0 : CYCLE_GALERIE.duree - b.galT; }
// Vrai pour une galerie terminée qu'un coup arrivant dans delai s ne touchera pas : fermée, ou ouverte mais
// refermée d'ici là (marge comprise). Toujours faux pour tout le reste, chantier de galerie compris
// (vulnérable comme tout chantier) : sans galerie, aucun filtre qui l'emploie ne change rien. Fonction pure.
function galerieHorsDeAtteinte(e, delai, marge){
  return estGalerie(e) && !e.enCours && !(resteOuvertureGalerie(e) > delai + marge);
}
// Galeries hostiles au camp id en cycle de tir.
function galeriesOuvertesHostiles(id){
  const l = [];
  for(const e of ents) if(e.galT != null && !e.mort && estGalerie(e) && hostile(id, e.camp)) l.push(e);
  return l;
}
// Parmi ces galeries ouvertes, celle qu'un coup arrivant dans delai s touchera encore, avec le plus de temps
// d'ouverture restant (la plus sûre) ; null si aucune.
function galerieOuverteAtteignable(ouvertes, delai, marge){
  let best = null;
  for(const g of ouvertes) if(!galerieHorsDeAtteinte(g, delai, marge) && (!best || resteOuvertureGalerie(g) > resteOuvertureGalerie(best))) best = g;
  return best;
}
// La super-arme P vaut-elle d'être lancée sur la galerie ouverte g ? Même seuil que pour un pouvoir ordinaire
// du niveau : densité du groupe autour de la galerie (ordinaire, scoreGroupe) ou valeur de la zone (Ultra,
// valeurZoneUltra, seuil SEUIL_ZONE_ULTRA.super), ce qui se sera refermé avant l'impact n'étant pas compté.
function superArmeVautRiposte(id, g, P){
  const delai = delaiPouvoir(P);
  if(estUltra(id)){
    const A = etatUltra(id).analyse;
    if(!A) return false;
    let v = 0;
    voisinsUltra(A, g.x, g.y, P.rayon*0.9, e => { if(!galerieHorsDeAtteinte(e, delai, MARGE_RIPOSTE)) v += valeurZoneUltra(e, true); });
    return v >= SEUIL_ZONE_ULTRA.super;
  }
  return scoreGroupe(listeGroupe(g.camp, delai), g.x, g.y) >= SEUIL_GROUPE_IA.super;
}
// Pouvoirs à cible sur une galerie ouverte : la super-arme d'abord (Difficile, Ultra, si elle le vaut), sinon
// le petit pouvoir s'il est prêt. Un seul pouvoir par réflexion ; la suivante (0,8 s plus tard) peut lancer
// l'autre si la galerie reste ouverte assez longtemps. Les points gardés d'habitude pour la super-arme ne
// retiennent pas le petit pouvoir ici : une galerie ouverte est une occasion rare (choix fait sans le
// propriétaire, à valider). activerPouvoir fait les mêmes contrôles et prélève le même prix que pour le joueur.
function pouvoirsRiposteGalerieIA(id, C, ouvertes, R){
  if(!pouvoirsActifs[id]) return false;
  const Ps = POUVOIRS[C.faction] || [];
  for(const sup of [true, false]) for(const P of Ps){
    if(!P.cible || !!P.super !== sup || (P.super && !R.riposteSuper)) continue;
    if(C.points < P.cout || (C.recharges[P.cle] || 0) > 0) continue;
    const g = galerieOuverteAtteignable(ouvertes, delaiPouvoir(P), MARGE_RIPOSTE);
    if(!g || (P.super && !superArmeVautRiposte(id, g, P))) continue;
    if(activerPouvoir(id, P.cle, g.x, g.y)){
      noterGalerieIA(id, {quoi:'ripostePouvoir', pouvoir:P.cle, cible:g.type, camp:g.camp, cibleId:g.id, galT:Math.round(g.galT*100)/100});
      return true;
    }
  }
  return false;
}
// Contre-tir : sa galerie fermée, au moins un missile prêt, tire sur une galerie adverse ouverte si le DERNIER
// missile engagé peut arriver avant qu'elle se referme (départ 10,5 s ou 11,1 s, vol 5 s, marge 0,5 s, fermeture
// à 19,5 s : il faut l'ordre dans les 3,5 premières secondes de l'ouverture adverse pour un missile, 2,9 s pour
// deux). Ces limites n'avaient pas changé avec l'allongement du 19 novembre 2026 (2,5 et 1,9 s, tout ayant glissé de
// 1,5 s) ; le lot allure du 2 décembre 2026 les allonge d'une seconde (départ +1 s, fermeture +2 s). Calcul : 19,5 −
// 0,5 − (10,5 + 5) = 3,5 ; 19,5 − 0,5 − (11,1 + 5) = 2,9. Le contre-tir n'emploie que des missiles légers (stock) :
// un lourd prêt n'y part jamais, même si, depuis ce lot, il arriverait à temps (18,5 + 0,5 < 19,5). Tous les
// missiles prêts partent, sans attendre le second lanceur. L'ordinateur réfléchit toutes les 0,8 s (majIA) :
// il voit l'ouverture au plus 0,85 s après, donc toujours à temps ; aucune cadence n'est changée pour cela.
// La retenue du tir ordinaire (ennemis près de sa galerie, appareil pour Ultra) s'applique aussi : ouvrir,
// c'est offrir 19,5 s de vulnérabilité. Un point qui toucherait un neutre est écarté (valeurZoneGalerie nulle).
function contreTirGalerieIA(id, bats, ouvertes, R){
  const b = galerieDuCamp(bats);
  if(!b || b.gal.t0 !== null || b.gal.stock < 1) return false;
  const G = b.def.galerie, n = Math.min(b.gal.stock, G.lanceurs);
  const cible = galerieOuverteAtteignable(ouvertes, delaiTirGalerie(n), MARGE_CONTRE_TIR);
  if(!cible) return false;
  const motif = retenueGalerieIA(id, b, R);
  if(motif){ noterRetenueGalerieIA(id, cible, motif); return false; }
  if(valeurZoneGalerie(G, n, ciblesGalerieIA(id, delaiTirGalerie(n)), cible.x, cible.y) <= 0 || empechementTirGalerie(b, cible.x, cible.y)) return false;
  if(!ouvrirGalerie(b, cible.x, cible.y)) return false;
  memoireGalerieIA(id).pretT = null;
  noterGalerieIA(id, {quoi:'contreTir', n, cible:cible.type, camp:cible.camp, cibleId:cible.id, galT:Math.round(cible.galT*100)/100});
  return true;
}
// Défaut 6 (lot 3, 19 novembre 2026) : la retenue d'un contre-tir est notée UNE fois par ouverture adverse, et non
// à chaque réflexion (0,8 s) tant que la galerie adverse reste à portée de contre-tir (jusqu'à 3 lignes en double).
// Une ouverture se reconnaît à la galerie et à l'heure de son ordre de tir (cible.gal.t0, ce que tout joueur
// déduit de l'alerte) ; une seule mémoire par galerie adverse suffit, l'heure changeant à chaque ouverture.
function noterRetenueGalerieIA(id, cible, motif){
  const M = memoireGalerieIA(id), vues = M.retenues || (M.retenues = {});
  if(vues[cible.id] === cible.gal.t0) return;
  vues[cible.id] = cible.gal.t0;
  noterGalerieIA(id, {quoi:'retenue', motif, contreTir:true, cibleId:cible.id});
}
// Riposte d'un ordinateur (Normale et au-dessus ; Facile : rien). Appelée derrière galeriesActives(), avant
// ses pouvoirs habituels et son propre tir : le contre-tir passe avant un tir ordinaire.
function riposteGalerieIA(id, C, bats){
  const R = reglagesGalerieIA(id);
  if(!R) return;
  const ouvertes = galeriesOuvertesHostiles(id);
  if(!ouvertes.length) return;
  if(R.contreTir) contreTirGalerieIA(id, bats, ouvertes, R);
  pouvoirsRiposteGalerieIA(id, C, ouvertes, R);
}

// ---------- 9.5. Esquive des missiles de galerie, niveau Difficile (19 novembre 2026) ----------
// Même esquive qu'Ultra (esquiverZonesUltra : sortir du cercle par le plus court, ordre « aller »), pour les
// seuls marqueurs d'impact pouvoir:'galerie' d'un camp hostile, avec la même zone qu'analyserUltra pour un
// marqueur sans débord connu (rayon + 80 + 15). Réutilisable sans risque : l'ordinateur ordinaire donne déjà
// des ordres « aller » (rassemblement, esquive du rayon du vaisseau-mère) et ne réassigne une unité qu'une fois
// l'ordre fini ; un ouvrier détourné est renvoyé à son chantier par economieIA, un collecteur reprend seul sa
// récolte (majCollecteur). Les avions (au sol ou en vol) ne bougent pas. Appelée en fin de réflexion, pour que
// l'esquive soit le dernier ordre donné (la défense de la base, plus haut, réassigne sinon ces unités).
function zonesMissilesGalerie(id){
  let zones = null;
  for(const f of effets) if(f.type === 'marqueur' && f.pouvoir === 'galerie' && f.camp && f.camp !== id && !allies(id, f.camp))
    (zones || (zones = [])).push({x:f.x, y:f.y, r:f.r + 80 + 15});
  return zones;
}
function esquiveGalerieIA(id, uns){
  const R = reglagesGalerieIA(id);
  if(!R || !R.esquive) return;
  const zones = zonesMissilesGalerie(id);
  if(zones) esquiverZonesUltra(uns.filter(u => !u.def.avion), zones);
}

// =====================================================================
//  7 ter. DIFFICULTÉ ULTRA (escarmouche) : un ordinateur rusé, sans aucune triche
// =====================================================================
// Décision du propriétaire (novembre 2026) : « très intelligent et rusé », et AUCUNE TRICHE. L'ordinateur
// Ultra a exactement le revenu (DIFFICULTES.ultra.revenu = 1), les prix, les durées, la limite d'effectifs
// et les règles du joueur. Il voit la carte comme le joueur la voit (le jeu n'a pas de brouillard). Tout
// ce qu'il obtient passe par commander, construireBatiment et activerPouvoir, comme le joueur.
// Les trois difficultés existantes ne passent jamais par ce code (estUltra). En mission, Ultra vaut Difficile.
// Une réflexion par camp toutes les 0,8 s (majIA), dans cet ordre :
//   analyserUltra   un seul passage sur les entités : forces de chaque ennemi, composition, zones annoncées,
//                   grille de voisinage (cases de ULTRA.CASE px) qui sert à toutes les recherches suivantes ;
//   economieIA      avec collecteursUltra, planUltra, centreChantierUltra, productionUltra, avionUtileUltra ;
//   defendreUltra   garnison proportionnée sur chaque menace (base, collecteurs, alliés), collecteurs détournés ;
//   harcelerUltra   petit groupe rapide contre collecteurs et bâtiments isolés, avec détour et repli ;
//   attaquerUltra   regroupement, choix de l'ennemi et de l'objectif, diversion, marche groupée, retraite ;
//   combattreUltra  tir concentré, recul des unités à longue portée, esquive, repli des blessés ;
//   soutenirUltra   réparateurs qui suivent l'armée ;
//   pouvoirsUltra   pouvoirs sur les combats au contact, puis les groupes serrés, puis les bâtiments clés.
// Mode Surprises, trêve acceptée : treveUltra, productionTreveUltra (antiaérien d'abord), eloignerDuVaisseauUltra.
// Journal des décisions (tests) : window.JOURNAL_ULTRA = true (lignes dans JOURNAL_IA) ou 'console'.
const ULTRA = {
  CASE:320,                 // px : côté d'une case de la grille de voisinage
  RAYON_BASE:600,           // px : un ennemi à cette distance d'un bâtiment menace la base
  RAYON_COLLECTEUR:380,     // px : ... d'un collecteur
  GROUPE_MENACE:320,        // px : deux intrus plus proches forment une même menace
  DEFENSE_PROPORTION:1.6,   // valeur engagée / valeur de la menace
  ASSAUT_MARGE:1.35,        // valeur de l'armée / défense de l'objectif, pour lancer l'assaut
  ASSAUT_MIN:1500,          // valeur minimale d'une armée d'assaut
  RETRAITE:1.6,             // retraite quand la force ennemie locale dépasse ce multiple de la nôtre
  GARNISON:0.15,            // part de l'armée laissée à la base pendant un assaut (au moins)
  DIVERSION_AVANCE:6,       // s entre la diversion et l'assaut principal
  HARCELEURS:3,             // taille du groupe de harcèlement
  HARCELEMENT_REPOS:25,     // s d'attente après un harcèlement
  REPLI_PV:0.3, REPRISE_PV:0.8, REPLI_MAX:45,   // repli des blessés (part des PV, durée maximale en s)
  SURVIE:0.02,              // terme de survie de la note de production (1/s)
  CHAMP_MENACE:25,          // s pendant lesquels un champ menacé est évité par les collecteurs
  // Correctifs du 13 novembre 2026 (relecture et essais indépendants) :
  APPROCHE:1300,            // px : armée adverse « qui approche » (aucune expansion économique)
  ARMEE_MIN:600,            // valeur d'armée minimale avant toute expansion (plus 3/4 de la plus forte adverse, lissée)
  OUVRIERS:2,               // ouvriers tant que l'économie ne s'étend pas (un de plus ensuite)
  REGROUPE_MIN:18,          // s de regroupement et de réparation après une retraite, avant tout nouvel assaut
  ECHEC_MEMOIRE:180,        // s pendant lesquels un objectif repoussé exige le rapport de forces rétabli
  GARDES_CHAMP:2,           // défenseurs postés près d'un champ harcelé
  GARDE_MEMOIRE:150,        // s pendant lesquels un champ harcelé garde ses défenseurs
  // Corrections du 21 novembre 2026 (travaux/ia-ultra/DIAGNOSTIC.md, A1 à A5, B1, B2) :
  RECUL_ENTREE:70,          // px au-delà de la portée de la menace : en deçà, une unité à longue portée recule (A1)
  RECUL_SORTIE:150,         // px : au-delà, elle quitte sa position de tir et reprend la marche (hystérésis)
  RECUL_DISTANCE:110,       // px au-delà de la portée de la menace : où elle se poste après un recul
  POSTE_MAX:25,             // s au plus à tenir une position de tir sans nouveau recul
  REJOINT_ENTREE:380, REJOINT_SORTIE:250,   // px du barycentre : rejoindre le groupe, et fin du rattrapage (A5)
  EN_ROUTE:0.5,             // armée ennemie en route vers nous / la nôtre : au-delà, pas de nouvel assaut (B2)
  RETENUE_MAX:45, RETENUE_REPOS:90,   // s : durée maximale de cette retenue, puis durée sans retenue
  ASSAUT_PLANCHER:600,     // valeur minimale d'un premier assaut contre une armée faible (B3 : inchangé)
  COLLECTEUR_CEDE:5,        // s d'immobilité d'un collecteur vide avant qu'il cède le passage (B1)
  COLLECTEUR_RECULE:12,     // s d'immobilité d'un collecteur plein avant qu'il recule vers son champ (B1)
  CHAMP_ENCOMBRE:40,        // s pendant lesquels le champ d'un collecteur qui a cédé est évité
};
// (L'interrupteur d'essai ultraV44, qui redonnait le comportement de la version 44 correction par correction, a été
// retiré après l'étude par retrait ; une copie de cette version est dans travaux/ia-ultra/jeu-avec-interrupteur.js.)
// Expansion économique permise (dépôt avancé, collecteurs au-delà de 4, ouvriers au-delà de 2, bâtiments
// hors cœur) : aucune menace sur la base, rien qui approche, et une armée d'au moins ARMEE_MIN plus les
// trois quarts de la plus forte armée adverse (valeur lissée, plusForteRef). (Essai indépendant du 13 novembre 2026 : Karsk Ultra mettait un
// dépôt dès le troisième bâtiment, plus des dépôts avancés, des collecteurs et des sapeurs, et n'avait
// à 6 minutes que 5 unités, d'une valeur de 400, contre 1 482 pour Difficile.)
function expansionUltra(id){
  const S = etatUltra(id), A = S.analyse;
  if(!A || S.menace > 0 || A.approche > 250) return false;
  return (S.monArmee || 0) >= ULTRA.ARMEE_MIN + (S.plusForteRef || 0)*0.75;
}
// Mode Surprises, trêve acceptée et vaisseau-mère présent (finitions du 13 novembre 2026, contre-essai
// indépendant : avec le vaisseau à 30 s, Ultra n'achetait rien, gardait 400 pour racheter des collecteurs
// que les dards abattaient aussitôt, et était éliminé en 240 à 360 s).
function treveUltra(){ return alliance ? vaisseauMere() : null; }
// Réserve gardée pour racheter un collecteur : en trêve, rien tant qu'il en reste deux (la défense
// antiaérienne passe avant : un collecteur racheté sans défense était abattu par les dards).
function gardeCollecteurUltra(id, collecteurs){
  return treveUltra() && collecteurs >= 2 ? 0 : RESERVE_COLLECTEUR;
}
// Aviation permise (13 novembre 2026, contre-essai : presque aucun appareil, même face à un antiaérien
// nul) : aucune DCA adverse (unité ou bâtiment à arme « aa »), peu d'autres armes antiaériennes, pas de
// menace sur la base, et une armée de terre qui tient (ARMEE_MIN plus la moitié de la plus forte adverse).
// Ne dépend plus de l'expansion économique.
function aviationUltra(id){
  const S = etatUltra(id), A = S.analyse;
  if(!A || S.menace > 0 || treveUltra() || temps < 200) return false;
  return A.dcaEnnemie === 0 && A.aaEnnemie < 6 && (S.monArmee || 0) >= ULTRA.ARMEE_MIN + (S.plusForteRef || 0)*0.5;
}
let JOURNAL_IA = [];
function journalUltra(id, texte){
  if(typeof window === 'undefined' || !window.JOURNAL_ULTRA) return;
  const l = enMinSec(temps) + ' ' + id + ' ' + texte;
  JOURNAL_IA.push(l); if(JOURNAL_IA.length > 3000) JOURNAL_IA.shift();
  if(window.JOURNAL_ULTRA === 'console') console.log('[Ultra] ' + l);
}
function etatUltra(id){
  const E = etatIA(id);
  return E.ultra || (E.ultra = {analyse:null, phase:'regroupe', cible:null, campCible:null, assautT:0, retraiteT:0,
    valeurDepart:0, harcelement:null, harceleT:0, champsMenaces:new Map(), axe:{x:0, y:0}, champLointain:null});
}
// ---------- Outils de calcul (fonctions pures sur les fiches) ----------
// Dégâts par seconde de la fiche Da contre la fiche Db (Db.aerien : cible en vol ; blindage absent :
// bâtiment). Avions : divisés par trois (ils passent l'essentiel du temps en route ou au réarmement).
function dpsContre(Da, Db){
  const air = !!Db.aerien;   // vaisseau-mère compris
  if(air ? !Da.air : !Da.sol) return 0;
  if(Da.pasAvion && (Db.avion || Db.forme === 'vaisseauMere')) return 0;
  const W = (Da.armeSol || Da.armeAir) ? (air ? Da.armeAir : Da.armeSol) : Da;
  if(!W) return 0;
  const arme = W.arme || Da.arme, ligne = EFFICACITE[arme], blind = Db.blindage || 'batiment';
  const k = ligne && typeof ligne[blind] === 'number' ? ligne[blind] : 1;
  let d = (W.degats || 0) * (W.salve || Da.salve || 1) / (W.cadence || Da.cadence || 1) * k;
  if(W.bonusHelico && blind === 'helico') d *= W.bonusHelico;
  if(Da.avion) d /= 3;
  return d;
}
// Valeur de combat d'une entité (coût pondéré par l'état) ; 0 pour ce qui ne se bat pas.
function valeurCombat(e){
  if(e.est === 'batiment') return e.def.arme && !e.enCours ? (e.def.cout || 400) + e.pvMax*0.4 : 0;
  if(!e.def.arme || e.def.ouvrier) return 0;
  const v = Math.max(30, e.def.cout || 0) * (0.35 + 0.65*e.pv/e.pvMax);
  return e.def.avion ? v*0.5 : v;
}
function cleCase(x, y){ return Math.floor(x/ULTRA.CASE) + Math.floor(y/ULTRA.CASE)*1000; }
// Parcourt les entités ennemies de la grille à moins de r px de (x, y).
function voisinsUltra(A, x, y, r, fn){
  const c0 = Math.floor((x - r)/ULTRA.CASE), c1 = Math.floor((x + r)/ULTRA.CASE);
  const l0 = Math.floor((y - r)/ULTRA.CASE), l1 = Math.floor((y + r)/ULTRA.CASE);
  for(let l = l0; l <= l1; l++) for(let c = c0; c <= c1; c++){
    const liste = A.grille.get(c + l*1000); if(!liste) continue;
    for(const e of liste) if(!e.mort && Math.hypot(e.x - x, e.y - y) <= r) fn(e);
  }
}
// Force ennemie (valeur de combat) à moins de r px d'un point.
function forceEnnemie(A, x, y, r){ let s = 0; voisinsUltra(A, x, y, r, e => { s += valeurCombat(e); }); return s; }
function barycentre(liste){
  let x = 0, y = 0; for(const u of liste){ x += u.x; y += u.y; }
  return liste.length ? {x:x/liste.length, y:y/liste.length} : null;
}
// ---------- Analyse (une par réflexion) ----------
function analyserUltra(id, S, bats, uns){
  const A = {ennemis:{}, grille:new Map(), zones:[], cibles:new Map(), appareils:0, aaEnnemie:0, dcaEnnemie:0, mesAppareils:0};
  for(const e of ents){
    // Galerie de tir fermée (novembre 2026) : absente de l'analyse, donc de toutes les recherches qui en
    // découlent (objectif d'assaut, harcèlement, zones des pouvoirs, grille de voisinage).
    if(e.mort || e.demo || galerieFermee(e) || e.camp === 'N' || !hostile(id, e.camp)) continue;
    const K = A.ennemis[e.camp] || (A.ennemis[e.camp] = {camp:e.camp, armee:[], bats:[], eco:[], valeur:0});
    if(e.est === 'batiment' && !estAnnexe(e)) K.bats.push(e);   // extracteur, immeuble (lot 4) : jamais un objectif d'Ultra
    else if(e.def.collecteur || e.def.ouvrier) K.eco.push(e);
    else if(e.def.arme){ K.armee.push(e); K.valeur += valeurCombat(e); }
    if(e.est === 'unite' && e.def.aerien && e.def.forme !== 'vaisseauMere') A.appareils++;
    if(e.def.arme && e.def.air && !e.def.avion && !e.def.pasAvion) A.aaEnnemie += e.def.arme === 'aa' ? 3 : 1;
    if(e.def.arme === 'aa' && e.camp !== 'X') A.dcaEnnemie++;
    // Composition adverse, en coûts par type (bâtiments sans arme comptés au quart : il faut aussi les raser).
    const cout = Math.max(30, e.def.cout || (e.est === 'batiment' ? 600 : 200));
    const poids = e.est === 'batiment' ? (e.def.arme ? cout : cout*0.25) : (e.def.arme || e.def.collecteur ? cout : 0);
    if(poids){ const k = (e.est === 'batiment' ? 'b:' : '') + e.type, c = A.cibles.get(k); if(c) c.poids += poids; else A.cibles.set(k, {def:e.def, poids}); }
    const k = cleCase(e.x, e.y), l = A.grille.get(k); if(l) l.push(e); else A.grille.set(k, [e]);
  }
  // Connaissance a priori : un peu de chaque unité de base des factions ennemies (début de partie).
  for(const K of Object.values(A.ennemis)){
    const F = camps[K.camp] && FACTIONS[camps[K.camp].faction];
    if(F && F.iaVehicules) for(const t of F.iaVehicules.concat(F.iaInfanterie || [])){
      const c = A.cibles.get(t); if(c) c.poids += 60; else A.cibles.set(t, {def:UNITES[t], poids:60});
    }
  }
  for(const u of uns) if(u.def.aerien) A.mesAppareils++;
  // Plus forte armée adverse (envahisseurs exclus) et armée adverse qui approche (à moins de
  // ULTRA.APPROCHE px d'un de nos bâtiments) : l'économie ne s'étend que si rien n'approche.
  A.plusForte = 0; A.approche = 0;
  for(const K of Object.values(A.ennemis)){
    if(K.camp !== 'X') A.plusForte = Math.max(A.plusForte, K.valeur);
    for(const e of K.armee) if(!(e.def.avion && enVol(e)) && bats.some(b => dist(b, e) < ULTRA.APPROCHE)) A.approche += valeurCombat(e);
  }
  // Référence lissée (demi-vie d'environ une minute) : une armée adverse décimée se reconstruit vite, et
  // l'expansion ne doit pas s'ouvrir pour autant (essai du 13 novembre 2026).
  S.plusForteRef = Math.max(A.plusForte, (S.plusForteRef || 0)*0.99);
  // Zones annoncées : pouvoirs adverses (marqueurs) et rayon du vaisseau-mère (cercles d'alerte), avec la
  // portée réelle des impacts (explosionZone : chaque impact touche à son propre rayon autour d'un point tiré
  // dans le cercle, et compte la moitié du rayon de l'unité) : Frappe au rayon, Essaim à rayon + 50,
  // Marteau à rayon + 80.
  const debord = {frappe:0, essaim:50, marteau:80};
  for(const f of effets){
    if(f.type === 'marqueur' && f.pouvoir && f.camp && f.camp !== id && !allies(id, f.camp)) A.zones.push({x:f.x, y:f.y, r:f.r + (debord[f.pouvoir] || 80) + 15});
    else if(f.type === 'chargeSol') A.zones.push({x:f.x, y:f.y, r:f.rayon + 15});
  }
  S.analyse = A;
  return A;
}
// ---------- Économie ----------
// Collecteurs voulus : deux de plus que de champs proches de nos dépôts, plafonnés selon l'effectif permis.
function collecteursUltra(id, bats){
  const depots = bats.filter(b => b.def.depot && !b.enCours);
  let n = 0;
  for(const nd of noeuds) if(nd.reste > 0 && depots.some(d => dist(d, nd) < 1500)) n++;
  const plafond = popMax >= 60 ? 7 : popMax >= 40 ? 5 : 4;
  // Montée progressive (un de plus toutes les 90 s, à partir de 4) : une armée d'abord, sinon la première
  // attaque adverse trouvait la base vide (essai du 13 novembre 2026). Sous la menace, pas d'achat de plus.
  // (13 novembre 2026, second essai : au-delà de 4, un collecteur de plus seulement quand l'économie peut
  // s'étendre, expansionUltra ; la rampe n'avance que pendant ces moments-là.)
  const S = etatUltra(id);
  if(S.rampeT === undefined){ S.rampeT = temps; S.rampe = 4; }
  if(expansionUltra(id)){ if(temps - S.rampeT >= 90){ S.rampe++; S.rampeT = temps; } }
  else S.rampeT = Math.max(S.rampeT, temps - 60);   // l'attente ne s'accumule pas pendant les menaces
  // (Essai : le quatrième collecteur après l'usine faisait perdre davantage, 1 sur 6 au lieu de 2 sur 6.)
  const rampe = S.rampe;
  const actuels = ents.filter(e => e.camp === id && !e.mort && e.def.collecteur).length;
  const voulu = Math.max(3, Math.min(plafond, n + 2, rampe));
  // Trêve : tant que la défense antiaérienne est faible (moins de quatre unités qui tirent en l'air), pas
  // plus de collecteurs qu'il n'en reste (deux au moins).
  if(treveUltra() && (S.antiAirTreve || 0) < 4) return Math.min(voulu, Math.max(2, actuels));
  // Ouverture (contre-essai du 13 novembre 2026, Val des Brunelles : à 3 minutes, Karsk Ultra alignait 475
  // en coût d'unités armées contre 1 170 pour son adversaire Difficile ; le quatrième collecteur, acheté à
  // 16 s, coûtait 400 avant toute unité) : trois collecteurs tant que la première usine n'a pas sorti
  // deux blindés de combat. Karsk seulement : pour Halden, déjà fragile contre Karsk Difficile, les quatre
  // duels de contrôle avec cette règle n'ont donné qu'une victoire sur quatre (13 novembre 2026).
  const blindes = camps[id].faction !== 'karsk' ? 2 : ents.filter(e => e.camp === id && !e.mort && e.est === 'unite' && e.def.arme && e.def.sol && !e.def.aerien && e.def.forme !== 'infanterie' && !e.def.repare).length;
  if(temps < 300 && blindes < 2) return Math.min(voulu, 3);
  return S.menace > 0 ? Math.min(voulu, Math.max(3, actuels)) : voulu;
}
// Plan de construction : usine tôt (les blindés décident des combats), dépôt avancé quand un champ riche
// est loin de tout dépôt, batterie tôt contre une aviation adverse.
function planUltra(id, F, bats, menaceAir){
  const S = etatUltra(id);
  // Avec un revenu d'environ 10 par seconde, une caserne et une usine produisent déjà plus vite que l'argent
  // ne rentre : la seconde usine, l'aéroport et les défenses fixes ne viennent que quand l'armée domine
  // (S.domine, posé par productionUltra) ou qu'il y a beaucoup d'argent ; la batterie tôt contre une aviation
  // adverse. (Premier essai avec le plan complet : 4 000 en bâtiments, deux minutes sans aucune unité.)
  const riche = S.domine || camps[id].reserves > 1500;
  // Armée d'abord (13 novembre 2026, second essai) : le bâtiment spécial de Karsk est un dépôt, qui ne vient
  // donc qu'avec l'expansion ; l'antenne de Halden (aura, 200) reste en troisième place.
  const expansion = expansionUltra(id), A = S.analyse;
  const plan = ['caserne', 'usine'];
  // Trêve : usine (pour la DCA), puis la défense fixe qui tire en l'air (bunker de Karsk), puis des batteries.
  if(treveUltra()){
    const defAir = F.defense && BATIMENTS[F.defense] && BATIMENTS[F.defense].air;
    if(defAir) plan.push(F.defense);
    plan.push('batterie');
    if(defAir) plan.push(F.defense);
    plan.push('batterie', 'batterie');
    return plan;
  }
  if(F.special && (F.special !== 'depot' || expansion)) plan.push(F.special);
  if(menaceAir || vaisseauMere()) plan.push('batterie');   // la batterie atteint aussi le vaisseau-mère
  // Aviation avancée quand l'antiaérien adverse est faible et que l'armée de terre est formée.
  // (Contre-essai du 13 novembre 2026 : liée à l'expansion, cette condition n'était presque jamais remplie ;
  // désormais aviationUltra : aucune DCA adverse et une armée de terre qui tient.)
  if(!riche && temps <= 600 && aviationUltra(id)) plan.push('aeroport');
  if(riche || temps > 600) plan.push('aeroport', 'usine', F.defense, 'caserne', F.special, 'batterie');
  // Dépôt avancé : un champ de plus de 600 de minerai, à plus de 650 px de tout dépôt et à moins de 1 800 px
  // du QG, loin des défenses ennemies ; seulement pendant l'expansion.
  S.champLointain = null;
  if(expansion && autorise('batiments', 'depot')){
    const depots = bats.filter(b => b.def.depot), qg = bats.find(b => b.type === 'qg') || bats[0];
    let best = null, bd = Infinity;
    for(const nd of noeuds){
      // (Seuil 650 px au premier essai ; un collecteur ne roule qu'à 58 px/s, chaque aller-retour compte.)
      if(nd.reste < 600 || depots.some(d => dist(d, nd) < 450)) continue;
      const d = dist(qg, nd);
      if(d > 1800 || d >= bd) continue;
      if(S.analyse && forceEnnemie(S.analyse, nd.x, nd.y, 500) > 300) continue;
      // De notre côté seulement : nettement plus près de notre QG que de tout bâtiment ennemi (essai du
      // 13 novembre 2026 : un dépôt au champ central, détruit et rebâti trois fois, ruinait le revenu).
      if(S.analyse && Object.values(S.analyse.ennemis).some(K => K.bats.some(b => dist(b, nd) < d*1.25))) continue;
      bd = d; best = nd;
    }
    if(best){
      S.champLointain = best;
      const voulus = Math.min(3, bats.filter(b => b.type === 'depot').length + 1);
      for(let k = plan.filter(t => t === 'depot').length; k < voulus; k++) plan.splice(3, 0, 'depot');
    }
  }
  return plan;
}
// Ouvriers voulus : un seul sous la menace (s'il n'en reste aucun), ULTRA.OUVRIERS hors expansion, un de
// plus pendant l'expansion.
function ouvriersUltra(id){
  const S = etatUltra(id);
  if(treveUltra()) return 2;   // trêve : un ouvrier de plus pour réparer sous les dards
  if(S.menace > 0) return 1;
  return expansionUltra(id) ? ULTRA.OUVRIERS + 1 : ULTRA.OUVRIERS;
}
// Bâtiment permis sous la menace : seulement ce qui est vital.
function batimentPermisUltra(id, type, bats){
  const S = etatUltra(id), A = S.analyse;
  if(!(S.menace > 0)) return true;
  if((type === 'caserne' || type === 'usine') && !bats.some(b => b.type === type)) return true;
  if(treveUltra() && BATIMENTS[type] && BATIMENTS[type].air) return true;   // bunker de Karsk en trêve
  return type === 'batterie' && (!!vaisseauMere() || !!(A && A.appareils));
}
// Emplacement : le dépôt près du champ lointain, les défenses fixes sur l'axe d'où vient la menace.
function centreChantierUltra(id, type, defaut){
  const S = etatUltra(id), F = faction(id);
  // Galerie de tir (novembre 2026) : à l'opposé de l'adversaire, comme pour l'ordinateur ordinaire. Jamais
  // demandée option décochée (elle n'entre alors dans aucun plan). (Depuis le lot 3, economieIA passe par
  // emplacementGalerieIA pour la galerie et n'arrive plus ici ; ligne gardée pour tout autre appelant.)
  if(BATIMENTS[type] && BATIMENTS[type].galerie) return centreGalerieIA(id, defaut);
  if(type === 'depot' && S.champLointain){
    const n = S.champLointain, dx = defaut.x - n.x, dy = defaut.y - n.y, d = Math.hypot(dx, dy) || 1;
    return {x:n.x + dx/d*120, y:n.y + dy/d*120};
  }
  if(type === F.defense || type === 'batterie'){
    let ax = S.axe.x, ay = S.axe.y;
    if(Math.hypot(ax, ay) < 1){
      // Pas encore d'attaque subie : vers la base ennemie la plus proche.
      const e = cibleVague(defaut, id); if(e){ ax = e.x - defaut.x; ay = e.y - defaut.y; }
    }
    const d = Math.hypot(ax, ay) || 1;
    journalUltra(id, 'défense fixe ' + type + ' sur l’axe (' + Math.round(ax/d*100)/100 + ', ' + Math.round(ay/d*100)/100 + ')');
    return {x:defaut.x + ax/d*220, y:defaut.y + ay/d*220};
  }
  return defaut;
}
function avionUtileUltra(id, urgent, armee){
  const A = etatUltra(id).analyse;
  if(urgent) return true;
  // (13 novembre 2026 : un seul appareil en 30 parties avec « 8 unités et antiaérien < 8 » ; seuils
  // abaissés, mais jamais sous la menace ni avant que l'armée de terre permette l'expansion.)
  if(!A || etatUltra(id).menace > 0) return false;
  return armee.length >= 6 && aviationUltra(id);
}
// Note d'une unité à produire contre l'ennemi observé : dégâts infligés à sa composition (pondérée par les
// coûts), divisés par le coût et par les dégâts qu'elle subirait ; un type déjà très représenté est pénalisé
// (pour ne pas tout miser sur ce que l'ennemi peut contrer). Fonction pure.
function noteProductionUltra(t, cibles, mesCouts, total){
  const D = UNITES[t];
  let off = 0, men = 0;
  for(const {def:Db, poids} of cibles.values()){
    off += poids * dpsContre(D, Db) / Math.max(1, Db.pv || 1000);
    men += poids / Math.max(30, Db.cout || 300) * dpsContre(Db, D) / D.pv;
  }
  const part = (mesCouts[t] || 0) / Math.max(1, total);
  return off * (1 + (D.portee || 150)/700) / (D.cout * (men + ULTRA.SURVIE)) / (1 + 4*part*part);
}
function productionUltra(C, F, bats, armee, gardeC, reserveMin, epargne){
  const id = C.id, A = etatUltra(id).analyse;
  if(!A) return;
  const mesCouts = {}, nb = {}; let total = 0, veh = 0, inf = 0;
  const compter = t => { const D = UNITES[t]; if(!D) return; mesCouts[t] = (mesCouts[t] || 0) + D.cout; nb[t] = (nb[t] || 0) + 1; total += D.cout; };
  for(const u of armee){
    compter(u.type);
    if(u.def.arme && u.def.forme !== 'infanterie') veh++;
    if(u.def.arme && u.def.forme === 'infanterie') inf++;
  }
  for(const b of bats) for(const t of b.file) compter(t);
  if(treveUltra()){ productionTreveUltra(C, F, bats, armee, gardeC); return; }
  const [repInf, repVeh] = (F.reparateurs || []).map(t => t && autorise('unites', t) ? t : null);
  const mesDCA = nb[F.antiair] || 0;
  const vm = vaisseauMere();
  const dcaManque = F.antiair && autorise('unites', F.antiair) && A.appareils > 0 && mesDCA < Math.min(4, Math.ceil(A.appareils/2));
  // Un seul ordre en file par bâtiment : l'argent reste disponible pour le meilleur choix suivant.
  const offres = [];
  for(const b of bats){
    if(b.enCours || b.file.length >= 1) continue;
    let liste;
    if(b.type === 'caserne' || b.type === 'usine') liste = (F.production[b.type] || []).filter(t => UNITES[t] && !UNITES[t].collecteur && !UNITES[t].ouvrier && !UNITES[t].avion);
    else if(b.def.aeroport && !helicosPlein(b) && armee.length >= 4 && aviationUltra(id)) liste = (F.helicos || []).slice();
    else continue;
    let best = null, bs = 0;
    for(const t of liste){
      if(!autorise('unites', t)) continue;
      let s;
      if(t === repVeh) s = veh >= 3 && (nb[t] || 0) < Math.min(2, 1 + Math.floor(veh/5)) ? 1e6 : 0;
      else if(t === repInf) s = inf >= 5 && (nb[t] || 0) < Math.min(2, 1 + Math.floor(inf/7)) ? 1e6 : 0;
      else if(t === F.antiair && !A.appareils && !vm) s = 0;
      else if(t === F.antiair && (dcaManque || (vm && mesDCA < 3))) s = 1e5;   // vaisseau-mère : trois DCA d'abord
      else s = noteProductionUltra(t, A.cibles, mesCouts, total);
      if(s > bs){ bs = s; best = t; }
    }
    if(best) offres.push({b, t:best, s:bs});
  }
  // Armée minimale avant les bâtiments et l'épargne : 600 plus la moitié de la plus forte armée adverse.
  // Sous la menace, on achète tout ce qui peut sortir, du plus rapide à produire au plus lent.
  const S = etatUltra(id);
  let monArmee = 0; for(const u of armee) monArmee += valeurCombat(u);
  let plusForte = 0; for(const K of Object.values(A.ennemis)) if(K.camp !== 'X') plusForte = Math.max(plusForte, K.valeur);
  // (Sans usine, l'urgence ne vaut que sous la menace : sinon l'infanterie prenait tout et l'usine ne
  // venait jamais, essai du 13 novembre 2026.)
  const sansUsine = !bats.some(b => b.type === 'usine');
  // (Mode Surprises : les dards rôdent sans cesse près de la base ; sans cette limite, l'ordinateur ne
  // bâtissait jamais l'usine, donc jamais de DCA contre le vaisseau.)
  const urgence = (S.menace > 0 && !(sansUsine && (monArmee >= 700 || vm))) || monArmee < 300 || (!sansUsine && monArmee < 600 + plusForte*0.5);
  S.monArmee = monArmee;
  // Ordre des offres : DCA réclamée, puis la meilleure note ; sous la menace, les réparateurs passent en
  // dernier. La première offre qui n'est pas payable est ATTENDUE (épargne), on n'achète pas à sa place la
  // moins chère. (Essai indépendant du 13 novembre 2026 : sous la menace, toute offre trop chère était
  // sautée, l'argent partait en sapeurs, dépôts et collecteurs, et l'usine ne produisait jamais.)
  // (Hélicoptères : au rang des besoins quand l'aviation est permise, sinon l'offre de l'aéroport venait
  // toujours après celles des usines et n'était jamais payée ; contre-essai du 13 novembre 2026.)
  const rang = o => o.s >= 1e6 ? (S.menace > 0 ? 2 : 0) : o.s >= 1e5 || o.b.def.aeroport ? 0 : 1;
  offres.sort((a, c) => rang(a) - rang(c) || c.s - a.s);
  // Réserve du prochain bâtiment : toujours pour la première caserne, la première usine et le dépôt avancé ;
  // pour les autres (aéroport, seconde usine, défenses...), seulement quand notre armée domine nettement la
  // plus forte armée adverse. Même règle pour l'épargne d'un avion. (Essai du 13 novembre 2026 : réserve
  // toujours gardée, l'ordinateur ne produisait plus rien pendant trois minutes.)
  const besoin = etatIA(id).besoin;
  // (Contre-essai du 13 novembre 2026 : aviation permise pendant dix minutes, mais jamais d'aéroport, son
  // prix n'étant pas mis de côté ; le premier aéroport compte désormais parmi les bâtiments du cœur.)
  const coeur = besoin && (((besoin === 'caserne' || besoin === 'usine') && !bats.some(b => b.type === besoin)) || (besoin === 'depot' && S.champLointain)
    || (besoin === 'aeroport' && !bats.some(b => b.def.aeroport) && aviationUltra(id))
    // Galerie de tir (novembre 2026, option cochée) : elle n'entre au plan qu'aux conditions du § 9.1
    // (armée qui domine, réserves au-delà de 1 500 ou après 600 s) ; son prix est alors mis de côté.
    // (Essai du 18 novembre 2026 : sans cela, Ultra la demandait pendant quatre minutes sans jamais réunir
    // 1 200.) Option décochée, besoin n'est jamais une galerie : rien ne change.
    || !!BATIMENTS[besoin].galerie);
  const domine = monArmee >= plusForte*1.2 + 800;
  S.domine = domine;
  let resBat = besoin && !coeur && !domine ? Math.max(0, reserveMin - BATIMENTS[besoin].cout) : reserveMin;
  // Lot du 26 novembre 2026 : passé LOT_IA.apresUltra s, le prochain bâtiment du plan (hors cœur, armée sans domination)
  // a son prix épargné peu à peu (LOT_IA.epargneUltra par s, rien sous la menace), au lieu de n'être payé que lorsque
  // l'argent dort ; en urgence, le seuil reste gardeC (plus bas). Relevé avant le lot : dans les parties longues, Ultra ne
  // posait presque jamais sa défense fixe ni son aéroport. LOT_IA.epargneUltra à 0 : comme avant.
  const dtE = S.epBatT == null ? 0 : Math.min(2, Math.max(0, temps - S.epBatT));
  S.epBatT = temps;
  if(lotIA(id) && besoin && !coeur && !domine && temps > LOT_IA.apresUltra){
    if(!(S.menace > 0)) S.epBat = Math.min(BATIMENTS[besoin].cout, (S.epBat || 0) + LOT_IA.epargneUltra*dtE, Math.max(0, C.reserves - gardeC));
    resBat += S.epBat || 0;
  } else S.epBat = 0;
  // Hors urgence, priorité stricte : la meilleure offre attend ses crédits plutôt que de céder la place.
  // Même en urgence, le rachat d'un collecteur manquant (gardeC) reste prioritaire. (Avant le 13 novembre
  // 2026 : seuil 0 en urgence, les collecteurs perdus n'étaient jamais rachetés quand l'armée était en
  // retard, et le revenu s'effondrait, essai à graine fixe sur Port-Calmes.)
  // Première usine : son prix est mis de côté même en urgence, sauf attaque au sol contre une armée de
  // moins de 300. (Mode Surprises, vaisseau à 30 s : l'infanterie prenait chaque crédit, aucune usine ni DCA
  // en 12 minutes, et l'ordinateur était éliminé ; essai du 13 novembre 2026.)
  const usineAttendue = besoin === 'usine' && sansUsine && bats.some(b => b.type === 'caserne' && !b.enCours)
    && !(S.menace > 0 && !vm && monArmee < 300);
  const seuil = usineAttendue ? Math.max(reserveMin, BATIMENTS.usine.cout) : urgence ? gardeC : resBat + (armee.length >= 8 && domine ? epargne : 0);
  for(const o of offres){
    if(C.reserves - UNITES[o.t].cout < (o.s >= 1e5 && o.s < 1e6 ? Math.min(gardeC, seuil) : seuil)){ if(S.menace > 0 && rang(o) === 2) continue; break; }
    if(commander(o.b, o.t)){ compter(o.t); journalUltra(id, 'produit ' + o.t + ' (' + o.b.type + ', note ' + (o.s >= 1e5 ? 'besoin' : o.s.toFixed(3)) + ')'); }
  }
  journalReposUltra(id, S, bats, offres, seuil, C.reserves);
}
// Journal (contre-essai du 13 novembre 2026) : une ligne, au plus toutes les 5 s, quand une usine reste au
// repos sous la menace, avec les réserves, l'offre attendue et le seuil : distingue le manque d'argent
// (réserves < coût + seuil) d'un défaut de décision (aucune offre, ou offre payable non achetée).
function journalReposUltra(id, S, bats, offres, seuil, reserves){
  if(typeof window === 'undefined' || !window.JOURNAL_ULTRA || !(S.menace > 0) || temps - (S.reposT || -99) < 5) return;
  const u = bats.find(b => b.type === 'usine' && !b.enCours && !b.file.length);
  if(!u) return;
  S.reposT = temps;
  const o = offres.find(x => x.b === u), cout = o ? UNITES[o.t].cout : 0;
  journalUltra(id, 'usine au repos sous la menace : réserves ' + Math.round(reserves) + (o ? ', offre ' + o.t + ' (' + cout + '), seuil ' + Math.round(seuil) +
    (reserves - cout < seuil ? ' : manque d’argent' : ' : payable, non achetée') : ', aucune offre : défaut de décision'));
}
// Production pendant la trêve : tout pour l'antiaérien déjà accessible. Sans usine, quatre fantassins qui
// tirent en l'air d'abord (contre les dards), puis l'argent va à l'usine ; avec l'usine, la DCA (jusqu'à
// huit) puis des fantassins antiaériens, en gardant le prix d'un bunker ou d'une batterie quand on en a
// déjà six. Rien qui ne puisse tirer en l'air.
function productionTreveUltra(C, F, bats, armee, gardeC){
  const id = C.id, S = etatUltra(id), besoin = etatIA(id).besoin;
  let monArmee = 0; for(const u of armee) monArmee += valeurCombat(u);
  S.monArmee = monArmee; S.domine = false;
  const enFile = t => bats.reduce((n, b) => n + b.file.filter(x => x === t).length, 0);
  const antiAir = armee.filter(u => u.def.arme && u.def.air && !u.def.avion).length
    + bats.reduce((n, b) => n + b.file.filter(t => UNITES[t] && UNITES[t].air).length, 0);
  S.antiAirTreve = antiAir;
  const dard = UNITES.dard, sansUsine = !bats.some(b => b.type === 'usine' && !b.enCours);
  const dca = F.antiair && autorise('unites', F.antiair) ? F.antiair : null;
  const nDCA = armee.filter(u => u.type === dca).length + (dca ? enFile(dca) : 0);
  const offres = [];
  for(const b of bats){
    if(b.enCours || b.file.length >= 1) continue;
    if(b.type === 'usine' && dca && nDCA < 8){ offres.push({b, t:dca, rang:0}); continue; }
    if(b.type !== 'caserne' && b.type !== 'usine') continue;
    let best = null, bs = 0;
    for(const t of F.production[b.type] || []){
      const D = UNITES[t];
      if(!D || !D.air || D.collecteur || D.ouvrier || D.avion || !autorise('unites', t)) continue;
      const s = dpsContre(D, dard) / D.cout;
      if(s > bs){ bs = s; best = t; }
    }
    if(best) offres.push({b, t:best, rang:1});
  }
  offres.sort((a, c) => a.rang - c.rang);
  for(const o of offres){
    let seuil = gardeC;
    if(o.rang === 1){
      if(sansUsine && antiAir >= 3) seuil = Math.max(seuil, BATIMENTS.usine.cout);   // l'usine d'abord
      // Puis la DCA : la caserne attend son prix (premier essai : les fantassins, abattus aussitôt, prenaient
      // chaque crédit et aucune Sentinelle ne sortait).
      else if(!sansUsine && dca && nDCA < 8 && antiAir >= 1) seuil = Math.max(seuil, UNITES[dca].cout);
      else if(besoin && antiAir >= 6) seuil = Math.max(seuil, BATIMENTS[besoin].cout);
      if(antiAir >= 14) continue;
    }
    if(C.reserves - UNITES[o.t].cout < seuil) continue;
    if(commander(o.b, o.t)) journalUltra(id, 'trêve : produit ' + o.t + ' (' + antiAir + ' unités antiaériennes)');
  }
  journalReposUltra(id, S, bats, offres, gardeC, C.reserves);
}
// ---------- Réflexion principale ----------
function majUltra(id, ia, ctx){
  const S = etatUltra(id), A = S.analyse, {C, bats, armee, avions} = ctx;
  // Aviation : un avion abîmé (moins de la moitié de ses PV) rentre ; le reste suit majIAAviation
  // (interceptions, frappes là où l'antiaérien adverse est faible).
  for(const u of avions) if(u.phase === 'vol' && u.pv < u.pvMax*0.5 && (!u.ordre || u.ordre.type !== 'rentrer')){ u.ordre = {type:'rentrer'}; u.cible = null; u.attente = null; }
  const menacesSol = [];
  for(const K of Object.values(A.ennemis)) for(const e of K.armee)
    if(!(e.def.avion && enVol(e)) && bats.some(b => dist(b, e) < 550)) menacesSol.push(e);
  majIAAviation(id, bats, avions, menacesSol);
  // Les rôles d'une réflexion à l'autre : repli (blessés), harcèlement, diversion ; le reste est libre.
  const combattants = armee.filter(u => u.def.arme), reparateurs = armee.filter(u => u.def.repare);
  // Mode Surprises, trêve : tout ce qui touche le vaisseau l'attaque ; le reste garde les bases.
  const vm = alliance ? vaisseauMere() : null;
  let libres = combattants;
  if(vm){
    const contre = [];
    // (Contre-essai du 13 novembre 2026.) Seules les armes qui entament vraiment le vaisseau (efficacité
    // d'au moins 0,4 : DCA, missiles air-air) vont à sa rencontre ; les armes légères (0,3) ne tirent sur lui
    // que s'il est au-dessus de notre base, et gardent sinon la base contre les dards. Ce qui ne peut pas
    // le toucher ne lui est jamais envoyé, et s'écarte de lui (rayon et défense rapprochée).
    // Les armes légères ne s'y mettent qu'en nombre (six au moins) et quand il vise notre base.
    const legeres = combattants.filter(u => peutCibler(u, vm) && efficacite(u.def.arme, vm) > 0 && efficacite(u.def.arme, vm) < 0.4).length;
    const surNous = vm.campVise === id && bats.some(b => dist(b, vm) < 700) && legeres >= 6;
    for(const u of combattants){
      if(!peutCibler(u, vm) || efficacite(u.def.arme, vm) <= 0){ if(!u.def.air) eloignerDuVaisseauUltra(u, vm); continue; }
      if(efficacite(u.def.arme, vm) < 0.4 && !(surNous && dist(u, vm) < 650)){
        if(u.ordre && u.ordre.type === 'attaquer' && u.ordre.cible === vm){ u.ordre = null; u.cible = null; }
        eloignerDuVaisseauUltra(u, vm);
        continue;
      }
      contre.push(u);
      if(u.ordre && u.ordre.type === 'aller') continue;   // esquive en cours
      if(!(u.ordre && u.ordre.type === 'attaquer' && u.ordre.cible === vm)){ u.ordre = {type:'attaquer', cible:vm}; u.chemin = null; }
    }
    for(const u of avions){
      const D = u.def;
      if(D.armeAir && u.phase === 'sol' && !u.ordre && u.munitions >= D.munitions && u.pv >= u.pvMax*0.66 && peutCibler(u, vm)) u.ordre = {type:'attaquer', cible:vm};
    }
    libres = combattants.filter(u => !contre.includes(u));
    S.phase = 'regroupe';
    if(!S.treve){
      S.treve = true; journalUltra(id, 'trêve : ' + contre.length + ' unités antiaériennes sur le vaisseau, le reste garde la base');
      // Marques de harcèlement et de diversion effacées : ces unités reviennent garder la base.
      S.harcelement = null; S.harceleT = temps + ULTRA.HARCELEMENT_REPOS;
      for(const u of combattants) if(u.ultra === 'harcelement' || u.ultra === 'diversion' || u.ultra === 'assaut'){ u.ultra = null; if(!contre.includes(u)){ u.ordre = null; u.cible = null; } }
    }
  }
  if(vm){
    // Collecteurs et ouvriers : esquive du rayon ; les champs à moins de 650 px du vaisseau sont évités.
    esquiverZonesUltra(ctx.uns.filter(u => u.def.collecteur || u.def.ouvrier), A.zones);
    for(const n of noeuds) if(n.reste > 0 && dist(n, vm) < 650) S.champsMenaces.set(n, temps + 6);
    // (Premier essai : les collecteurs écartés à 700 px du vaisseau ne pouvaient plus décharger quand il
    // planait sur le QG, et le revenu tombait à zéro ; seuls l'esquive du rayon et le choix des champs restent.)
  }
  esquiverZonesUltra(armee, A.zones);
  libres = replierBlessesUltra(id, S, libres, reparateurs, ctx);
  libres = defendreUltra(id, S, A, ctx, libres);
  degagerCollecteursUltra(id, S, ctx);   // B1 : collecteurs coincés
  libres = gardesChampUltra(id, S, ctx, libres, !!vm);
  if(!vm){
    libres = harcelerUltra(id, S, A, ctx, libres);
    attaquerUltra(id, S, A, ctx, libres);
  } else for(const u of libres) if(!u.ordre && !u.cible && dist(u, ctx.rassemblement) > 220)
    u.ordre = {type:'aller', x:ctx.rassemblement.x + (Math.random()-.5)*160, y:ctx.rassemblement.y + (Math.random()-.5)*160};
  combattreUltra(id, S, A, combattants);
  soutenirUltra(id, S, reparateurs, ctx);
  if(galeriesActives()) riposteGalerieIA(id, C, bats);   // galerie hostile ouverte : riposte (19 novembre 2026, § 9.4)
  pouvoirsUltra(C, S, A, ctx);
  if(galeriesActives()) tirGalerieIA(id, bats);   // galerie de tir (novembre 2026, § 9.3)
}
// Trêve : une unité qui ne peut pas toucher le vaisseau, à moins de 600 px de lui, s'en écarte (700 px,
// à l'opposé) ; un collecteur est marqué en détour (defendreUltra lève le détour après 12 s).
function eloignerDuVaisseauUltra(u, vm){
  if(u.mort || enVol(u)) return;
  const dx = u.x - vm.x, dy = u.y - vm.y, d = Math.hypot(dx, dy);
  if(d > 600 || (u.ordre && u.ordre.type === 'aller' && Math.hypot(u.ordre.x - vm.x, u.ordre.y - vm.y) > 600)) return;
  const k = 700/(d || 1), p = pointLibre(vm.x + (d ? dx : 1)*k, vm.y + dy*k);
  u.ordre = {type:'aller', x:p.x, y:p.y}; u.cible = null; u.chemin = null;
  if(u.def.collecteur) u.ultraDetour = temps;
}
// Esquive des zones annoncées (pouvoirs adverses, rayon du vaisseau) : sortir du cercle par le plus court.
function esquiverZonesUltra(unites, zones){
  if(!zones.length) return;
  for(const u of unites){
    if(u.mort || enVol(u)) continue;
    for(const z of zones){
      const dx = u.x - z.x, dy = u.y - z.y, d = Math.hypot(dx, dy);
      if(d > z.r + 10) continue;   // z.r : portée réelle des impacts (analyserUltra)
      const k = (z.r + 40)/(d || 1), p = pointLibre(z.x + (d ? dx : 1)*k, z.y + dy*k);
      u.ordre = {type:'aller', x:p.x, y:p.y}; u.cible = null; u.chemin = null; u.ultraEsquive = temps;
      break;
    }
  }
}
// Repli des unités très endommagées vers un réparateur adapté (ou vers l'aura de soin de Karsk).
function replierBlessesUltra(id, S, combattants, reparateurs, ctx){
  const karsk = ctx.C.faction === 'karsk';
  const reste = [];
  for(const u of combattants){
    if(u.ultraRepli){
      // (Troisième passe : un blessé posté derrière son groupe, u.ultraRecule, y reste hors de l'assaut tant que l'assaut
      // dure et qu'il n'est pas soigné ; dès que la phase change (retraite, regroupement), son repli est levé et il suit la
      // règle ordinaire ci-dessous : il rentre vers un abri au lieu de rester seul.)
      if(u.ultraRecule){
        if(S.phase !== 'assaut' || u.pv >= u.pvMax*ULTRA.REPRISE_PV){ u.ultraRepli = 0; u.ultraRecule = false; u.ordre = null; }
        else continue;
      } else if(u.pv >= u.pvMax*ULTRA.REPRISE_PV || temps - u.ultraRepli > ULTRA.REPLI_MAX){ u.ultraRepli = 0; u.ordre = null; }
      else continue;
    }
    if(u.pv < u.pvMax*ULTRA.REPLI_PV && u.def.forme !== 'antiair'){
      const genre = u.def.forme === 'infanterie' ? 'infanterie' : 'vehicules';
      const rep = plusProche(u, reparateurs.filter(r => r.def.soigne === genre));
      const abri = rep || (karsk ? depotProche(u) : null);
      // Seconde passe du lot (26 novembre 2026, travaux/ia-ultra/DIAGNOSTIC-RETRAITES.md, cause 1) : pendant un assaut,
      // un blessé dont l'abri est à plus de LOT_IA.abriLoin px ne rentre plus à la base (son départ vidait l'assaut, qui
      // battait ensuite en retraite sans perte). LOT_IA.blesses : 'reste' (il reste au combat, correction 1 du
      // diagnostic) ; 'recule' (il quitte la ligne de feu et se poste LOT_IA.reculBlesse px derrière le barycentre de son
      // groupe, côté rassemblement, marqué u.ultraRecule ; aucun réparateur n'étant à moins de abriLoin px, personne ne
      // vient le soigner là : il reste seulement avec son groupe, hors de l'assaut, jusqu'à la fin de l'assaut ; voir
      // plus haut) ; null : comme avant.
      const loin = !!abri && lotIA(id) && LOT_IA.blesses && u.ultra === 'assaut' && S.phase === 'assaut' && dist(u, abri) > LOT_IA.abriLoin;
      if(loin && LOT_IA.blesses === 'recule' && S.marche && temps - S.marche.t < 2){
        const M = S.marche, p = pointLibre(M.x - M.fx*LOT_IA.reculBlesse, M.y - M.fy*LOT_IA.reculBlesse);
        u.ultraRepli = temps; u.ultraRecule = true; u.cible = null; u.chemin = null;
        u.ordre = Math.hypot(p.x - u.x, p.y - u.y) > 120 ? {type:'aller', x:p.x, y:p.y} : null;   // déjà derrière : il y reste
        journalUltra(id, 'repli de ' + u.type + ' (' + Math.round(u.pv) + ' PV) derrière le groupe');
        continue;
      } else if(loin){ reste.push(u); continue; }
      if(abri && dist(u, abri) > 120){
        u.ultraRepli = temps; u.cible = null; u.chemin = null;
        const p = pointLibre(abri.x + (Math.random()-.5)*60, abri.y + (Math.random()-.5)*60);
        u.ordre = {type:'aller', x:p.x, y:p.y};
        journalUltra(id, 'repli de ' + u.type + ' (' + Math.round(u.pv) + ' PV) vers ' + (rep ? rep.type : 'le dépôt'));
        continue;
      }
    }
    reste.push(u);
  }
  return reste;
}
// Collecteurs coincés (B1, 21 novembre 2026). Relevé : six collecteurs face à face dans un passage d'une case
// (Gorges de Varsèche, côté est), trois pleins qui descendent au dépôt, trois vides qui montent au champ, immobiles
// jusqu'à la fin de la partie ; revenu nul. Le moteur ne fait céder personne ; Ultra le fait comme un joueur, par des
// ordres ordinaires : un collecteur vide immobile depuis COLLECTEUR_CEDE s (ordre de récolte, ni chargement ni
// déchargement) cède le passage (il rentre au bord du dépôt, ou, près de son champ encombré, en choisit un autre) et
// son champ est évité CHAMP_ENCOMBRE s ; un collecteur plein immobile depuis COLLECTEUR_RECULE s recule vers son champ.
function degagerCollecteursUltra(id, S, ctx){
  for(const c of ctx.uns){
    if(!c.def.collecteur || c.mort) continue;
    const o = c.ordre;
    if(!o || o.type !== 'recolter' || c.travaille){ c.ultraImmobile = null; continue; }
    const r = c.ultraImmobile;
    if(!r || Math.hypot(c.x - r.x, c.y - r.y) > 8){ c.ultraImmobile = {x:c.x, y:c.y, t:temps}; continue; }
    const duree = temps - r.t;
    // Près de son champ (attente d'une place, normale et brève) : rien. (Premier essai : le champ encombré évité
    // 40 s envoyait les collecteurs de Port-Calmes, côté est, vers des champs plus exposés ; deux défaites de plus.)
    if(o.noeud && dist(c, o.noeud) < 120) continue;
    if(o.retour){ const d = depotProche(c); if(d && distBord(c, d) < 150) continue; }   // file d'attente au dépôt : rien non plus
    if(!o.retour && duree >= ULTRA.COLLECTEUR_CEDE){
      // Le champ n'est évité que si ce collecteur a déjà dû céder dans les 90 s (passage où l'on se croise sans
      // cesse) ; la première fois, il laisse seulement passer. (Essai : éviter le champ dès la première fois coûtait
      // des parties à Port-Calmes, côté est, où deux collecteurs se croisent parfois devant le QG.)
      if(o.noeud && temps - (c.ultraCedeT || -999) < 90) S.champsMenaces.set(o.noeud, temps + ULTRA.CHAMP_ENCOMBRE);
      c.ultraCedeT = temps;
      const d = depotProche(c);
      if(!d){ c.ordre = null; c.chemin = null; }
      else {
        const dx = c.x - d.x, dy = c.y - d.y, dd = Math.hypot(dx, dy) || 1, k = (d.rayon || 60) + 50;
        const p = pointLibre(d.x + dx/dd*k, d.y + dy/dd*k);
        c.ordre = {type:'aller', x:p.x, y:p.y}; c.chemin = null; c.ultraDetour = temps;
      }
      c.ultraImmobile = null;
      journalUltra(id, 'collecteur coincé (vide) : il cède le passage');
    } else if(o.retour && duree >= ULTRA.COLLECTEUR_RECULE){
      const n = o.noeud || noeudProche(c);
      if(n){
        const dx = n.x - c.x, dy = n.y - c.y, dd = Math.hypot(dx, dy) || 1, k = Math.min(160, dd);
        const p = pointLibre(c.x + dx/dd*k, c.y + dy/dd*k);
        c.ordre = {type:'aller', x:p.x, y:p.y}; c.chemin = null; c.ultraDetour = temps;
        journalUltra(id, 'collecteur coincé (plein) : il recule vers son champ');
      }
      c.ultraImmobile = null;
    }
  }
}
function plusProche(u, liste){ let best = null, bd = Infinity; for(const e of liste){ const d = dist(u, e); if(d < bd){ bd = d; best = e; } } return best; }
// Défense : chaque menace (intrus voisins regroupés) reçoit DEFENSE_PROPORTION fois sa valeur en défenseurs,
// les plus proches d'abord. Une petite menace (feinte) ne vide pas la base ni ne rappelle l'assaut ; une
// menace qui dépasse la moitié de notre armée fait rentrer tout le monde. Les menaces sur les bases alliées
// sont servies ensuite, avec ce qui reste. Renvoie les unités non engagées.
function defendreUltra(id, S, A, ctx, libres){
  const proteges = ctx.bats, collecteurs = ctx.uns.filter(u => u.def.collecteur);
  const intrus = [];
  for(const K of Object.values(A.ennemis)) for(const e of K.armee.concat(K.eco)){
    if(e.def.avion && enVol(e)) continue;
    if(e.def.forme === 'vaisseauMere' && alliance) continue;   // trêve : le vaisseau a son propre traitement (majUltra)
    if(!e.def.arme && !proteges.some(b => dist(b, e) < 250)) continue;
    let pres = proteges.some(b => dist(b, e) < ULTRA.RAYON_BASE);
    if(!pres && e.def.arme) pres = collecteurs.some(c => dist(c, e) < ULTRA.RAYON_COLLECTEUR);
    if(pres) intrus.push(e);
  }
  // Menaces sur les bases alliées (après les nôtres).
  const intrusAllies = [];
  if(!intrus.length){
    const batsAllies = ents.filter(b => b.est === 'batiment' && !b.mort && b.camp !== id && allies(id, b.camp) && !b.def.immeuble);   // (immeuble : lot 4)
    if(batsAllies.length) for(const K of Object.values(A.ennemis)) for(const e of K.armee)
      if(!(e.def.avion && enVol(e)) && batsAllies.some(b => dist(b, e) < 550)) intrusAllies.push(e);
  }
  // Collecteurs menacés : retour au dépôt, et le champ est évité un moment.
  for(const c of collecteurs){
    const m = intrus.find(e => e.def.arme && dist(c, e) < 320);
    if(!m){
      // Fin du détour : plus de menace proche, ou 12 s passées (le point visé pouvait être inaccessible).
      if(c.ultraDetour && c.ordre && c.ordre.type === 'aller' && temps - c.ultraDetour > 12){ c.ordre = null; c.chemin = null; c.ultraDetour = 0; }
      continue;
    }
    const n = noeudProche(c); if(n && dist(c, n) < 200){ S.champsMenaces.set(n, temps + ULTRA.CHAMP_MENACE); S.champHarcele = {n, t:temps}; }
    const d = depotProche(c);
    if(d && dist(c, d) > 150 && !(c.ordre && c.ordre.type === 'aller')){
      // Point libre au bord du dépôt, côté collecteur. (Avant le 13 novembre 2026 : d.x + 40, d.y + 40, à
      // l'intérieur du QG ; le collecteur n'y arrivait jamais et restait immobile : revenu nul pendant des
      // minutes, essai à graine fixe sur Port-Calmes.)
      const dx = c.x - d.x, dy = c.y - d.y, dd = Math.hypot(dx, dy) || 1, k = (d.rayon || 60) + 50;
      const p = pointLibre(d.x + dx/dd*k, d.y + dy/dd*k);
      c.ordre = {type:'aller', x:p.x, y:p.y}; c.chemin = null; c.ultraDetour = temps;
      journalUltra(id, 'collecteur détourné (menace ' + m.type + ')');
    }
  }
  const tous = intrus.length ? intrus : intrusAllies;
  if(!tous.length){ S.menace = 0; return libres; }
  const groupes = [], vu = new Set();
  for(const m of tous){
    if(vu.has(m)) continue;
    const membres = [m]; vu.add(m);
    for(let k = 0; k < membres.length; k++) for(const n of tous) if(!vu.has(n) && dist(membres[k], n) < ULTRA.GROUPE_MENACE){ vu.add(n); membres.push(n); }
    let force = 0; for(const e of membres) force += Math.max(80, valeurCombat(e));
    groupes.push({membres, force, tete:barycentre(membres)});
  }
  groupes.sort((a, c) => c.force - a.force);
  let total = 0; for(const u of libres) total += valeurCombat(u);
  const menaceTotale = groupes.reduce((s, g) => s + g.force, 0);
  S.menace = intrus.length ? menaceTotale : 0;
  // Axe de la menace (pour les défenses fixes) : moyenne glissante de la direction des intrus.
  if(intrus.length && ctx.centre){
    const g = groupes[0], dx = g.tete.x - ctx.centre.x, dy = g.tete.y - ctx.centre.y, d = Math.hypot(dx, dy) || 1;
    S.axe.x = S.axe.x*0.9 + dx/d; S.axe.y = S.axe.y*0.9 + dy/d;
  }
  // Lot du 26 novembre 2026 : valeur de nos unités hors assaut déjà près de la base (700 px de nos bâtiments). Un assaut
  // n'est abandonné, et une unité d'assaut n'est rappelée, que si la menace dépasse ce qu'elles peuvent couvrir
  // (LOT_IA.rappel) et vaut au moins LOT_IA.menaceMin : sinon la base se défend seule et l'assaut va au bout.
  const lot = lotIA(id);
  let maison = 0;
  if(lot) for(const u of libres) if(u.ultra !== 'assaut' && proteges.some(b => dist(b, u) < 700)) maison += valeurCombat(u);
  const rappelPermis = force => !lot || (force >= LOT_IA.menaceMin && maison < LOT_IA.rappel*force);
  // Grosse menace sur notre base : l'assaut est abandonné (on ne perd pas la base pour une attaque).
  if(intrus.length && menaceTotale > total*0.5 && S.phase !== 'regroupe' && rappelPermis(menaceTotale)){
    journalUltra(id, 'assaut abandonné : base menacée (' + Math.round(menaceTotale) + ' contre ' + Math.round(total) + ')');
    S.phase = 'regroupe';
    for(const u of libres) if(u.ultra === 'assaut') u.ultra = null;
  }
  const pris = new Set();
  for(const g of groupes){
    const besoin = ULTRA.DEFENSE_PROPORTION * g.force * (intrus.length ? 1 : 0.8);
    // Candidats : hors assaut d'abord ; en assaut seulement si la menace vise notre base et qu'il en manque.
    // (13 novembre 2026) Seules les unités capables de toucher un membre du groupe sont envoyées : le
    // vaisseau-mère n'est pas un intrus pour qui ne tire pas en l'air. Contre un raid sur les collecteurs
    // loin de la base, pas de poursuite depuis plus de 1 100 px (les gardes de champ s'en chargent).
    const surBase = g.membres.some(e => proteges.some(b => dist(b, e) < ULTRA.RAYON_BASE));
    const cand = libres.filter(u => !pris.has(u) && u.ultra !== 'harcelement' && u.ultra !== 'diversion'
        && (u.ultra !== 'garde' || dist(u, g.tete) < 700) && g.membres.some(m => peutCibler(u, m) && efficacite(u.def.arme, m) > 0))
      .map(u => ({u, d:dist(u, g.tete) + (u.ultra === 'assaut' ? 1500 : 0)})).sort((a, c) => a.d - c.d);
    let engage = 0;
    for(const {u, d} of cand){
      if(engage >= besoin) break;
      if(u.ultra === 'assaut' && (!intrus.length || d - 1500 > 1400 || !rappelPermis(g.force))) continue;
      if(!intrus.length && d > 2000) continue;
      if(intrus.length && !surBase && d > 1100) continue;
      pris.add(u); engage += valeurCombat(u);
      if(u.ultra === 'assaut') u.ultra = null;
      // (Seconde passe du lot, 26 novembre 2026, DIAGNOSTIC-RETRAITES.md cause 4 : LOT_IA.posteDefense vrai, une unité qui
      // tient sa position de tir après un recul de combattreUltra reste engagée mais n'est pas renvoyée en avant ; sans
      // cela, défense et recul se renvoyaient la même unité toutes les quelques secondes.)
      if(lot && LOT_IA.posteDefense && u.ultraPoste && temps - u.ultraPoste.t <= ULTRA.POSTE_MAX + 2) continue;
      if(!u.cible || !g.membres.includes(u.cible))
        if(!u.ordre || u.ordre.type !== 'attaqueDeplacement' || Math.hypot(u.ordre.x - g.tete.x, u.ordre.y - g.tete.y) > 120){
          u.ordre = {type:'attaqueDeplacement', x:g.tete.x, y:g.tete.y}; u.chemin = null;
        }
    }
    if(engage && temps - (S.journalDefenseT || -99) > 5) S.journalDefenseT = temps, journalUltra(id, 'défense : ' + Math.round(engage) + ' engagés contre une menace de ' + Math.round(g.force) + (intrus.length ? '' : ' (base alliée)'));
  }
  return libres.filter(u => !pris.has(u));
}
// Gardes de champ (13 novembre 2026) : après un raid sur nos collecteurs, une ou deux unités rapides ou à
// longue portée restent postées entre le champ harcelé et le dépôt le plus proche, au lieu que l'armée
// poursuive en vain des unités plus rapides qu'elle. Levées après GARDE_MEMOIRE s sans nouveau raid.
function gardesChampUltra(id, S, ctx, libres, treve){
  const H = S.champHarcele;
  const actif = !treve && H && H.n.reste > 0 && temps - H.t < ULTRA.GARDE_MEMOIRE && libres.length >= 6;
  if(!actif){ for(const u of libres) if(u.ultra === 'garde') u.ultra = null; return libres; }
  const gardes = libres.filter(u => u.ultra === 'garde');
  if(gardes.length < ULTRA.GARDES_CHAMP){
    const cand = libres.filter(u => !u.ultra && u.def.sol && u.def.forme !== 'antiair' && !u.def.repare && (u.def.vitesse >= 115 || u.def.portee >= 300))
      .sort((a, c) => dist(a, H.n) - dist(c, H.n));
    for(const u of cand.slice(0, ULTRA.GARDES_CHAMP - gardes.length)){ u.ultra = 'garde'; gardes.push(u); journalUltra(id, 'garde de champ : ' + u.type); }
  }
  const d = depotProche({x:H.n.x, y:H.n.y, camp:id}) || ctx.centre;
  const p = d ? {x:H.n.x + (d.x - H.n.x)*0.3, y:H.n.y + (d.y - H.n.y)*0.3} : H.n;
  for(const u of gardes) if(!u.cible && dist(u, p) > 160 && (!u.ordre || Math.hypot(u.ordre.x - p.x, u.ordre.y - p.y) > 120)){
    const q = pointLibre(p.x + (Math.random()-.5)*100, p.y + (Math.random()-.5)*100);
    u.ordre = {type:'attaqueDeplacement', x:q.x, y:q.y}; u.chemin = null;
  }
  return libres.filter(u => u.ultra !== 'garde');
}
// Harcèlement : 2 à 3 unités rapides contre la cible la moins défendue (collecteurs d'abord), par un
// détour si la ligne droite passe près des défenses ; repli dès qu'une force supérieure approche.
function harcelerUltra(id, S, A, ctx, libres){
  const H = S.harcelement;
  if(H){
    const membres = libres.filter(u => H.ids.has(u.id));
    if(!membres.length || temps - H.t0 > 100){ S.harcelement = null; S.harceleT = temps + ULTRA.HARCELEMENT_REPOS; for(const u of membres) u.ultra = null; }
    else {
      const c = barycentre(membres);
      let mien = 0; for(const u of membres) mien += valeurCombat(u);
      if(forceEnnemie(A, c.x, c.y, 450) > mien*0.9){
        journalUltra(id, 'harcèlement : repli devant une force supérieure');
        // (ultraLibereT : lu par attaquerUltra, A4 — un assaut décidé dans la même réflexion lui donne son ordre.)
        for(const u of membres){ u.ultra = null; u.cible = null; u.ordre = {type:'aller', x:ctx.rassemblement.x, y:ctx.rassemblement.y}; u.chemin = null; u.ultraLibereT = temps; }
        S.harcelement = null; S.harceleT = temps + ULTRA.HARCELEMENT_REPOS;
      } else {
        if(!H.cible || H.cible.mort || galerieFermee(H.cible)){ H.cible = cibleHarcelement(id, A, c, mien); H.wp = null; if(!H.cible){ for(const u of membres) u.ultra = null; S.harcelement = null; S.harceleT = temps + 10; return libres; } }
        if(H.wp && Math.hypot(c.x - H.wp.x, c.y - H.wp.y) < 150) H.wp = null;
        for(const u of membres){
          if(u.cible && !u.cible.mort) continue;
          const p = H.wp || H.cible;
          if(!u.ordre || Math.hypot(u.ordre.x - p.x, u.ordre.y - p.y) > 60) { u.ordre = {type:H.wp ? 'aller' : 'attaqueDeplacement', x:p.x, y:p.y}; u.chemin = null; }
        }
      }
    }
    return libres.filter(u => u.ultra !== 'harcelement');
  }
  for(const u of libres) if(u.ultra === 'harcelement') u.ultra = null;   // reste d'un groupe dissous
  if(temps < S.harceleT || libres.length < 6 || temps < 100) return libres;
  const rapides = libres.filter(u => u.def.vitesse >= 115 && u.def.sol && u.def.forme !== 'antiair' && u.pv > u.pvMax*0.7 && u.ultra !== 'assaut');
  if(rapides.length < 2) return libres;
  const membres = rapides.sort((a, c) => c.def.vitesse - a.def.vitesse).slice(0, ULTRA.HARCELEURS);
  const c = barycentre(membres); let mien = 0; for(const u of membres) mien += valeurCombat(u);
  const cible = cibleHarcelement(id, A, c, mien);
  if(!cible) { S.harceleT = temps + 8; return libres; }
  // Détour : si le milieu du trajet est défendu, un point décalé de 500 px sur le côté le moins défendu.
  const mx = (c.x + cible.x)/2, my = (c.y + cible.y)/2, dx = cible.x - c.x, dy = cible.y - c.y, d = Math.hypot(dx, dy) || 1;
  let wp = null;
  if(forceEnnemie(A, mx, my, 450) > mien*0.4){
    const cotes = [1, -1].map(s => pointLibre(mx - dy/d*500*s, my + dx/d*500*s)).map(p => ({p, f:forceEnnemie(A, p.x, p.y, 450)})).sort((a, b) => a.f - b.f);
    wp = cotes[0].p;
  }
  S.harcelement = {ids:new Set(membres.map(u => u.id)), cible, wp, t0:temps};
  for(const u of membres){ u.ultra = 'harcelement'; u.ordre = null; }
  journalUltra(id, 'harcèlement : ' + membres.map(u => u.type).join(', ') + ' vers ' + cible.type + ' de ' + cible.camp + (wp ? ' par un détour' : ''));
  return libres.filter(u => u.ultra !== 'harcelement');
}
function cibleHarcelement(id, A, depuis, mien){
  let best = null, bs = 0;
  for(const K of Object.values(A.ennemis)){
    if(K.camp === 'X') continue;
    for(const e of K.eco.concat(K.bats)){
      if(e.est === 'batiment' && e.def.arme) continue;
      const danger = forceEnnemie(A, e.x, e.y, 450);
      if(danger > mien*0.5) continue;
      const v = e.def.collecteur ? 900 : e.def.ouvrier ? 300 : e.def.aeroport || e.type === 'depot' || e.type === 'relais' ? 500 : 250;
      const s = v / (400 + dist(depuis, e));
      if(s > bs){ bs = s; best = e; }
    }
  }
  return best;
}
// Attaque : regroupement, objectif le plus faible (défense locale, distance, pression des alliés), assaut
// quand la marge est suffisante (ou que l'armée adverse est loin), diversion quelques secondes avant,
// marche groupée, retraite si le rapport de forces s'effondre.
// minBesoin : la défense compte double (effectif plein : l'objectif le moins défendu, même loin).
function choisirObjectifUltra(id, S, A, depuis, minBesoin){
  let best = null, bs = Infinity;
  for(const K of Object.values(A.ennemis)){
    if(K.camp === 'X' || !enVie(K.camp) || !K.bats.length) continue;
    // Pression alliée : un ordinateur allié attaque déjà ce camp.
    let pression = 0;
    for(const o of campsEnJeu()) if(o !== id && allies(id, o) && etatsIA[o] && etatsIA[o].ultra && etatsIA[o].ultra.phase === 'assaut' && etatsIA[o].ultra.campCible === K.camp) pression++;
    const subi = camps[id].subi && camps[id].subi[K.camp];
    const riposte = subi && temps - subi.t < 90 ? 400 : 0;
    for(const b of K.bats){
      const defense = forceEnnemie(A, b.x, b.y, 550);
      // Armée adverse proche (moins de 1 200 px) : elle reviendra défendre. (Comptée pour moitié au premier
      // essai : l'assaut tombait sur l'armée revenue et battait en retraite.) Loin de sa base, elle ne compte pas.
      let retour = 0; for(const e of K.armee) if(dist(e, b) < 1200 && dist(e, b) >= 550) retour += valeurCombat(e);
      const cle = b.def.aeroport || b.type === 'usine' ? 300 : b.type === 'qg' ? 150 : 0;
      // Objectif repoussé récemment : il exige au moins la force ennemie qui nous a fait reculer.
      let besoin = defense + retour;
      if(S.echec && temps - S.echec.t < ULTRA.ECHEC_MEMOIRE && dist(b, S.echec) < 900) besoin = Math.max(besoin, S.echec.ennemi);
      const s = (minBesoin ? besoin*2 : besoin) + dist(depuis, b)*0.35 - cle - pression*600 - riposte;
      if(s < bs){ bs = s; best = {b, camp:K.camp, besoin, pression}; }
    }
  }
  return best;
}
// Forces sur place à la tête d'un assaut (lot du 26 novembre 2026) : l'unité d'assaut la plus proche de l'objectif, le
// groupe des unités d'assaut à moins de 600 px d'elle et son barycentre g ; ami = valeur de combat de nos unités armées
// (hélicoptères compris, avions exclus) et de celles de nos alliés à moins de 600 px de g ; ennemi = force ennemie à moins
// de 650 px de g (forceEnnemie : toutes les unités et défenses ennemies de la grille, hélicoptères compris, avions en vol
// comptés à moitié par valeurCombat, comme la règle d'avant). Lecture seule.
// (Troisième passe, relecture : les hélicoptères de l'assaut étaient exclus, `!e.def.aerien` ; une tête faite
// d'hélicoptères donnait ami = 0 et l'assaut ne se repliait jamais.)
function forcesTeteUltra(id, A, enAssaut, cible){
  const tete = cible ? plusProche(cible, enAssaut) : enAssaut[0];
  const g = barycentre(enAssaut.filter(u => dist(u, tete) < 600)) || tete;
  let ami = 0;
  for(const e of ents) if(!e.mort && e.est === 'unite' && e.def.arme && !e.def.ouvrier && !e.def.avion && (e.camp === id || allies(id, e.camp)) && Math.hypot(e.x - g.x, e.y - g.y) < 600) ami += valeurCombat(e);
  return {ami, ennemi:forceEnnemie(A, g.x, g.y, 650), g};
}
function attaquerUltra(id, S, A, ctx, libres){
  const R = ctx.rassemblement;
  // Diversion terminée (ordre accompli) : l'unité rejoint l'assaut, ou la réserve.
  for(const u of libres) if(u.ultra === 'diversion' && !u.ordre && !u.cible) u.ultra = S.phase === 'assaut' ? 'assaut' : null;
  if(S.phase === 'regroupe') for(const u of libres) if(u.ultra === 'assaut') u.ultra = null;
  let total = 0; for(const u of libres) total += valeurCombat(u);
  const enAssaut = libres.filter(u => u.ultra === 'assaut'), reserve = libres.filter(u => u.ultra !== 'assaut' && u.ultra !== 'diversion');
  const auRassemblement = () => { for(const u of reserve) if(u.ultra !== 'assaut' && !u.ordre && !u.cible && dist(u, R) > 220) u.ordre = {type:'aller', x:R.x + (Math.random()-.5)*160, y:R.y + (Math.random()-.5)*200}; };
  if(S.phase === 'regroupe'){
    auRassemblement();
    if(temps < debutAssautsUltra(id)) return;
    // Après une retraite : délai de regroupement et de réparation, puis la plupart des unités au
    // rassemblement (au plus 40 s d'attente pour les retardataires). (Essai indépendant du 13 novembre
    // 2026 : un nouvel assaut repartait deux secondes après la fin de la retraite, unités encore en route.)
    if(temps < (S.regroupeJusqua || 0)) return;
    if(temps - (S.regroupeDepuis || 0) < 40){
      let loin = 0; for(const u of libres) if(dist(u, R) > 500) loin++;
      if(loin > libres.length*0.3) return;
    }
    const plein = population[id] >= popMax - 2;
    const obj = choisirObjectifUltra(id, S, A, R, plein);
    if(!obj) return;
    // Seuil du premier assaut : contre une armée adverse faible, dès que la nôtre vaut deux fois la plus
    // forte armée adverse ; à effectif plein, on choisit l'objectif le moins défendu au lieu d'attendre.
    const minimum = plein ? 800 : Math.max(ULTRA.ASSAUT_PLANCHER, Math.min(ULTRA.ASSAUT_MIN, 2*A.plusForte));
    const marge = obj.pression ? 1.1 : plein ? 0.8 : ULTRA.ASSAUT_MARGE;
    if(total < Math.max(minimum, marge*obj.besoin)) return;
    // B2 (21 novembre 2026) : une armée ennemie en route vers nous (à moins de ULTRA.APPROCHE px d'un de nos
    // bâtiments, et plus près de nos bâtiments que des siens : ce que voit un joueur) qui vaut au moins EN_ROUTE fois
    // la nôtre : on défend d'abord, l'assaut viendra après. (Relevé : Gorges, Halden Ultra, graine 2, assaut lancé à
    // 526 s au-devant d'une vague de 1 860, armée perdue en 30 s, défaite.)
    let enRoute = 0;
    for(const K of Object.values(A.ennemis)){
      if(K.camp === 'X') continue;
      for(const e of K.armee){
        if(e.def.avion && enVol(e)) continue;
        let dn = Infinity; for(const b of ctx.bats) dn = Math.min(dn, dist(b, e));
        if(dn > ULTRA.APPROCHE) continue;
        let de = Infinity; for(const b of K.bats) de = Math.min(de, dist(b, e));
        if(dn < de) enRoute += valeurCombat(e);
      }
    }
    // Retenue limitée dans le temps (RETENUE_MAX s, puis RETENUE_REPOS s sans retenue) : sinon une armée garée à
    // mi-chemin suffirait à empêcher Ultra d'attaquer pour toujours.
    const retenu = enRoute >= total*ULTRA.EN_ROUTE;
    if(!retenu || temps - (S.retenueT0 == null ? temps : S.retenueT0) > ULTRA.RETENUE_MAX + ULTRA.RETENUE_REPOS) S.retenueT0 = null;
    if(retenu && S.retenueT0 == null) S.retenueT0 = temps;
    if(retenu && temps - S.retenueT0 <= ULTRA.RETENUE_MAX){
      if(temps - (S.journalRouteT || -99) > 10){ S.journalRouteT = temps; journalUltra(id, 'assaut retenu : armée ennemie en route vers nous (' + Math.round(enRoute) + ' contre ' + Math.round(total) + ')'); }
      return;
    }
    // Garnison : les fantassins les moins chers restent, jusqu'à GARNISON de la valeur.
    const tri = libres.slice().sort((a, c) => (a.def.cout || 0) - (c.def.cout || 0));
    let garde = 0; const garnison = new Set();
    for(const u of tri){ if(garde >= total*ULTRA.GARNISON || u.def.forme !== 'infanterie') break; garnison.add(u); garde += valeurCombat(u); }
    const assaut = libres.filter(u => !garnison.has(u));
    // Diversion : deux unités rapides sur un autre bâtiment du même camp, loin de l'objectif.
    let diversion = null;
    if(assaut.length >= 8){
      const K = A.ennemis[obj.camp];
      const autre = K.bats.filter(b => dist(b, obj.b) > 700).sort((a, c) => forceEnnemie(A, a.x, a.y, 450) - forceEnnemie(A, c.x, c.y, 450))[0];
      if(autre){
        diversion = assaut.slice().sort((a, c) => c.def.vitesse - a.def.vitesse).slice(0, 2);
        for(const u of diversion){ u.ultra = 'diversion'; u.ordre = {type:'attaqueDeplacement', x:autre.x, y:autre.y}; u.chemin = null; }
      }
    }
    for(const u of assaut) if(!diversion || !diversion.includes(u)) u.ultra = 'assaut';
    // A4 : un harceleur que harcelerUltra vient de renvoyer au rassemblement (même réflexion) est dans l'assaut :
    // il quitte l'ordre de repli et attend le groupe là où il est (la marche groupée le reprend ensuite).
    for(const u of assaut) if(u.ultraLibereT === temps && u.ordre && u.ordre.type === 'aller'){ u.ordre = null; u.chemin = null; }
    S.cible = obj.b; S.campCible = obj.camp; S.valeurDepart = total - garde;
    S.phase = diversion ? 'diversion' : 'assaut'; S.assautT = temps + (diversion ? ULTRA.DIVERSION_AVANCE : 0);
    journalUltra(id, 'assaut décidé contre ' + obj.camp + ' (' + obj.b.type + ') : ' + Math.round(total - garde) + ' contre une défense de ' + Math.round(obj.besoin) +
      (diversion ? ', diversion de ' + diversion.length : '') + (obj.pression ? ', avec un allié' : ''));
    return;
  }
  if(S.phase === 'diversion'){
    auRassemblement();
    if(temps >= S.assautT){ S.phase = 'assaut'; journalUltra(id, 'assaut principal lancé'); }
    return;
  }
  if(S.phase === 'retraite'){
    for(const u of libres) if(u.ultra === 'assaut') u.ultra = null;
    // Fin de la retraite mesurée sur les seules unités qui étaient à l'assaut (pas sur la réserve restée au
    // rassemblement), puis délai de regroupement et de réparation (ULTRA.REGROUPE_MIN).
    const repliees = libres.filter(u => S.retraiteIds && S.retraiteIds.has(u.id));
    let loin = 0; for(const u of repliees) if(dist(u, R) > 450) loin++;
    if(loin <= repliees.length*0.2 || temps - S.retraiteT > 40){
      S.phase = 'regroupe'; S.regroupeJusqua = temps + ULTRA.REGROUPE_MIN; S.regroupeDepuis = temps; S.retraiteIds = null;
      journalUltra(id, 'retraite terminée : regroupement jusqu’à ' + enMinSec(S.regroupeJusqua));
    }
    else for(const u of repliees) if(!u.cible && dist(u, R) > 300 && (!u.ordre || u.ordre.type !== 'aller')) { u.ordre = {type:'aller', x:R.x + (Math.random()-.5)*160, y:R.y + (Math.random()-.5)*160}; u.chemin = null; }
    return;
  }
  // Assaut en cours.
  // Lot du 26 novembre 2026 : une unité sans rôle qui se trouve loin de notre rassemblement (plus de 900 px) et à moins
  // de 600 px d'une unité d'assaut (défenseur libéré sur place, retardataire) rejoint l'assaut au lieu de rentrer.
  // (Relevé avant le lot : des unités au contact d'une base ennemie, sans ennemi autour, renvoyées au rassemblement.)
  if(lotIA(id) && LOT_IA.rejoindre && enAssaut.length) for(const u of reserve){
    if(u.ultra || dist(u, R) <= 900 || !enAssaut.some(a => dist(a, u) < 600)) continue;
    u.ultra = 'assaut'; enAssaut.push(u);
  }
  auRassemblement();
  if(!enAssaut.length){
    // (Troisième passe, relecture : un assaut anéanti laisse la même mémoire d'échec qu'une retraite, pour ne pas repartir
    // aussitôt sur le même secteur avec moins de forces.)
    if(lotIA(id) && S.cible && !S.cible.mort) S.echec = {x:S.cible.x, y:S.cible.y, t:temps, ennemi:Math.max(forceEnnemie(A, S.cible.x, S.cible.y, 650), S.valeurDepart*0.8)};
    S.phase = 'regroupe'; return;
  }
  if(!S.cible || S.cible.mort || galerieFermee(S.cible)){   // galerie refermée : objectif suivant
    const c0 = barycentre(enAssaut);
    S.cible = enVie(S.campCible) ? cibleVague(c0, id, S.campCible) : null;
    if(!S.cible){ const o = choisirObjectifUltra(id, S, A, c0); S.cible = o && o.b; S.campCible = o && o.camp; }
    if(!S.cible){ S.phase = 'regroupe'; return; }
    journalUltra(id, 'objectif suivant : ' + S.cible.type + ' de ' + S.cible.camp);
  }
  // Groupe principal : les unités à moins de 700 px du barycentre (les autres le rejoignent).
  const c = barycentre(enAssaut);
  let mien = 0, mienTotal = 0;
  for(const u of enAssaut){ const v = valeurCombat(u); mienTotal += v; if(dist(u, c) < 600) mien += v; }
  let ennemi = forceEnnemie(A, c.x, c.y, 650);
  // Lot du 26 novembre 2026 : l'usure seule (moins de 30 % de la valeur de départ) ne fait plus battre en retraite un
  // assaut qui n'est pas dominé sur place ; seule la force ennemie locale (RETRAITE fois la nôtre) le fait, et elle est
  // jugée là où l'on se bat : autour de la tête de l'assaut (forcesTeteUltra), nos unités et celles de nos alliés
  // comprises, quel que soit leur rôle. Relevé avant le lot (MESURES-RETRAITES.md) : des assauts repartaient sans aucun
  // ennemi à moins de 650 px, ou d'une base où ils dominaient, le barycentre de toutes les unités d'assaut tombant entre
  // deux groupes (grande carte surtout).
  const lot = lotIA(id);
  if(lot && LOT_IA.retraiteTete){ const T = forcesTeteUltra(id, A, enAssaut, S.cible); mien = T.ami; ennemi = T.ennemi; }
  const use = lot && LOT_IA.sansUsure ? false : mienTotal < S.valeurDepart*0.3;
  if((mien > 0 && ennemi > ULTRA.RETRAITE*mien) || use){
    journalUltra(id, 'retraite générale : ' + Math.round(mien) + ' contre ' + Math.round(ennemi));
    S.phase = 'retraite'; S.retraiteT = temps; S.retraiteIds = new Set(enAssaut.map(u => u.id));
    // Mémoire de l'échec : pas de nouvel assaut sur ce secteur sans rapport de forces rétabli.
    S.echec = {x:S.cible ? S.cible.x : c.x, y:S.cible ? S.cible.y : c.y, t:temps, ennemi:Math.max(ennemi, S.valeurDepart*0.8)};
    for(const u of enAssaut){ u.cible = null; u.ordre = {type:'aller', x:R.x + (Math.random()-.5)*160, y:R.y + (Math.random()-.5)*160}; u.chemin = null; }
    return;
  }
  // Marche groupée (corrigée le 21 novembre 2026, DIAGNOSTIC.md A1, A2, A5).
  // A5 : le groupe, son barycentre et le point d'étape ne comptent que les unités qui tirent au sol (la DCA suit
  // derrière ; sans elle dans le barycentre, sinon le point « derrière le groupe » fuit devant elle à chaque pas) ;
  // un assaut où il ne reste que de la DCA prend fin.
  const tireurs = enAssaut.filter(u => u.def.sol);
  if(!tireurs.length){ S.phase = 'regroupe'; for(const u of enAssaut) u.ultra = null; journalUltra(id, 'assaut terminé : plus d’unité qui tire au sol'); return; }
  const g = barycentre(tireurs), gx = S.cible.x - g.x, gy = S.cible.y - g.y, dg = Math.hypot(gx, gy) || 1, pasG = Math.min(dg, 320);
  const etape = dg < 520 ? {x:S.cible.x, y:S.cible.y} : {x:g.x + gx/dg*pasG, y:g.y + gy/dg*pasG};
  const fx = gx/dg, fy = gy/dg, enAvant = (u, x, y) => (x - u.x)*fx + (y - u.y)*fy;   // > 0 : (x, y) est devant u
  S.marche = {x:g.x, y:g.y, fx, fy, t:temps};   // (lot du 26 novembre 2026 : lu par combattreUltra pour borner les reculs)
  // A1 : DCA (elle ne tire pas au sol) derrière le groupe, côté rassemblement, au lieu d'aller en tête puis de reculer
  // devant chaque ennemi (le Rempart faisait à lui seul les trois quarts des reculs).
  const dr = Math.hypot(R.x - g.x, R.y - g.y) || 1, arriere = {x:g.x + (R.x - g.x)/dr*150, y:g.y + (R.y - g.y)/dr*150};
  for(const u of enAssaut){
    const o = u.ordre, aCible = u.cible && !u.cible.mort;
    if(u.ultraEsquive && temps - u.ultraEsquive < 2) continue;
    if(u.ultraRecul && temps - u.ultraRecul < 1.5) continue;
    // A2 : unité sans ordre (elle attend le groupe, tient sa position de tir, ou a atteint son point) : son point de
    // repos ne reste pas derrière elle, sinon le moteur l'y ramène après chaque poursuite.
    if(!o && u.repos && enAvant(u, u.repos.x, u.repos.y) < -60){ u.repos = {x:u.x, y:u.y}; u.retourRepos = false; }
    // A1 : position de tir tenue après un recul (combattreUltra) : pas renvoyée en avant. La marque est levée par
    // combattreUltra ; si celui-ci ne voit plus l'unité (ordre « aller » reçu d'ailleurs), elle expire ici.
    if(u.ultraPoste){ if(temps - u.ultraPoste.t > ULTRA.POSTE_MAX + 2) u.ultraPoste = null; else continue; }
    if(!u.def.sol){
      if(!aCible && (!o || o.type !== 'attaqueDeplacement' || Math.hypot(o.x - arriere.x, o.y - arriere.y) > 120)){
        u.ordre = {type:'attaqueDeplacement', x:arriere.x + (Math.random()-.5)*60, y:arriere.y + (Math.random()-.5)*60}; u.chemin = null;
      }
      continue;
    }
    // A5 : rattrapage avec hystérésis (au-delà de 380 px du barycentre, jusqu'à 250 px) ; une unité en avance n'est
    // pas renvoyée en arrière : elle attend le groupe sur place.
    const dc = dist(u, g);
    if(dc > ULTRA.REJOINT_ENTREE) u.ultraRejoint = true; else if(dc < ULTRA.REJOINT_SORTIE) u.ultraRejoint = false;
    // (Lot du 26 novembre 2026 : une unité déjà au contact de l'objectif n'est pas non plus renvoyée vers le barycentre.)
    const attend = u.ultraRejoint && (enAvant(g, u.x, u.y) > 0 || (lot && dist(u, S.cible) < LOT_IA.contact));
    const p = attend ? {x:u.x, y:u.y} : u.ultraRejoint ? g : etape;
    // A2 : un ordre que l'unité a dépassé (en poursuivant une cible) est remplacé, même pendant qu'elle combat :
    // à la mort de sa cible, le moteur ne la renvoie plus en arrière vers un vieux point d'étape.
    const derriere = !!o && o.type === 'attaqueDeplacement' && enAvant(u, o.x, o.y) < -60;
    if(aCible){ if(derriere) u.ordre = {type:'attaqueDeplacement', x:p.x, y:p.y}; continue; }
    if(attend){
      if(derriere || (o && o.type === 'attaqueDeplacement' && enAvant(u, o.x, o.y) > 60)){ u.ordre = null; u.chemin = null; }
      continue;
    }
    if(!o || o.type !== 'attaqueDeplacement' || Math.hypot(o.x - p.x, o.y - p.y) > 80){
      u.ordre = {type:'attaqueDeplacement', x:p.x + (Math.random()-.5)*60, y:p.y + (Math.random()-.5)*60}; u.chemin = null;
    }
  }
}
// Pas d'assaut avant 80 % de la première vague de Difficile (120 s) : l'économie d'abord.
function debutAssautsUltra(id){ return (etatIA(id).premiereVague || 150) * 0.8; }
// Combat : chaque unité au contact choisit la cible qui rapporte le plus (valeur détruite par seconde, DCA
// quand on a des appareils, artillerie, réparateurs, unités presque détruites), sans s'acharner à plusieurs
// sur une cible déjà condamnée ; les unités à longue portée reculent devant un ennemi de portée plus courte.
function prioriteCibleUltra(e, mesAppareils){
  const D = e.def;
  let p = e.est === 'batiment' ? (D.arme ? 600 : 80) : Math.max(30, D.cout || 200);
  if(D.arme === 'aa' && e.est === 'unite' && mesAppareils) p *= 2.2;
  if(D.forme === 'artillerie') p *= 1.8;
  if(D.repare) p *= 1.8;
  if(D.collecteur) p *= 1.3;
  if(e.pv < e.pvMax*0.35) p *= 1.6;
  return p;
}
function combattreUltra(id, S, A, combattants){
  const assigne = new Map();   // cible -> dégâts par seconde déjà promis
  for(const u of combattants){
    const D = u.def;
    if(u.mort || D.avion || u.ultraRepli || (u.ordre && u.ordre.type === 'aller') || (u.ordre && u.ordre.type === 'attaquer' && u.ordre.cible && u.ordre.cible.def.forme === 'vaisseauMere')) continue;
    const portee = D.portee + 60;
    // A1 (21 novembre 2026) : ne gardent leurs distances que les unités à longue portée qui tirent au sol (pas la DCA,
    // qui ne peut pas répondre), et seulement devant une menace qui peut vraiment les toucher.
    const garde = D.sol && D.portee >= 300;
    let best = null, bs = 0, actuel = 0, vuActuel = false, menace = null, dm = Infinity;
    voisinsUltra(A, u.x, u.y, Math.max(portee, 380), e => {
      const d = distBord(u, e);
      // Recul : ennemi au sol armé, de portée plus courte, qui peut nous toucher et nous a presque à portée.
      if(garde && e.est === 'unite' && e.def.arme && e.def.sol && !e.def.aerien && e.def.portee < D.portee - 40 && peutCibler(e, u) && efficacite(e.def.arme, u) > 0){
        const m = d - e.def.portee; if(m < dm){ dm = m; menace = e; }   // marge : distance au-delà de sa portée
      }
      if(d > portee || !peutCibler(u, e) || (D.porteeMin && d < D.porteeMin)) return;
      const k = efficacite(D.arme, e);
      if(k <= 0) return;
      const dps = D.degats * (D.salve || 1) / D.cadence * k;
      let s = prioriteCibleUltra(e, A.mesAppareils) * dps / Math.max(1, e.pv);
      if(d > D.portee) s *= 0.6;
      const deja = assigne.get(e) || 0;
      if(deja*2 > e.pv) s *= 0.3;   // déjà condamnée : inutile de s'y mettre à plusieurs
      if(e === u.cible){ actuel = s; vuActuel = true; }
      if(s > bs){ bs = s; best = e; }
    });
    // Lot du 26 novembre 2026 : une unité d'assaut déjà LOT_IA.recul px en arrière du barycentre de son groupe (marche
    // relevée par attaquerUltra dans la même réflexion) ne recule plus : elle tient sa place. (Relevé avant le lot :
    // des tireurs d'élite reculaient pas à pas jusqu'à quitter la base ennemie, le reste de l'assaut sur place.)
    const M = S.marche, borne = !!M && u.ultra === 'assaut' && M.t === temps && lotIA(id) && (u.x - M.x)*M.fx + (u.y - M.y)*M.fy < -LOT_IA.recul;
    if(garde && menace && dm < ULTRA.RECUL_ENTREE && !borne){
      // Recul jusqu'à une position de tir : RECUL_DISTANCE au-delà de la portée de la menace, sans sortir de la
      // nôtre si possible ; la position est tenue (ultraPoste, que la marche groupée respecte) tant que la menace
      // reste à moins de RECUL_SORTIE au-delà de sa portée. Depuis là, l'unité tire (cible prise par le moteur).
      const dx = u.x - menace.x, dy = u.y - menace.y, dd = Math.hypot(dx, dy) || 1;
      const k = Math.max(40, Math.min(ULTRA.RECUL_DISTANCE - dm, D.portee - 10 - (dm + menace.def.portee)));
      const p = pointLibre(u.x + dx/dd*k, u.y + dy/dd*k);
      if(libre(p.x, p.y)){ u.ordre = {type:'aller', x:p.x, y:p.y}; u.cible = null; u.chemin = null; u.ultraRecul = temps; u.ultraPoste = {t:temps}; continue; }
    } else if(!(garde && menace && dm < ULTRA.RECUL_SORTIE && u.ultraPoste && temps - u.ultraPoste.t < ULTRA.POSTE_MAX)) u.ultraPoste = null;
    // A3 : la cible actuelle, hors du rayon de recherche mais toujours valable et à portée de poursuite (portée + 260,
    // comme le moteur), garde sa note : la marge de 1,25 joue encore (avant : note nulle, n'importe quelle autre cible
    // l'emportait, de part et d'autre de l'unité).
    // (Phase 3, étude par retrait : seulement quand la meilleure autre cible est, elle aussi, hors de portée. Sinon une
    // cible lointaine qui recule faisait poursuivre l'unité au lieu de tirer sur ce qui est à portée : Karsk Ultra perdait
    // contre l'ancien Halden à Gorges, côté I, 2 parties sur 6 au lieu de 6 sur 6 sans A3.)
    if(!vuActuel && best && distBord(u, best) > D.portee && u.cible && !u.cible.mort && peutCibler(u, u.cible)){
      const e = u.cible, d = distBord(u, e), k = efficacite(D.arme, e);
      if(k > 0 && d <= D.portee + 260 && !(D.porteeMin && d < D.porteeMin)){
        actuel = prioriteCibleUltra(e, A.mesAppareils) * (D.degats * (D.salve || 1) / D.cadence * k) / Math.max(1, e.pv) * 0.6;
        if((assigne.get(e) || 0)*2 > e.pv) actuel *= 0.3;
      }
    }
    if(best && best !== u.cible && bs > actuel*1.25) u.cible = best;
    const c = u.cible;
    if(c && !c.mort){ const k = efficacite(D.arme, c); assigne.set(c, (assigne.get(c) || 0) + D.degats * (D.salve || 1) / D.cadence * k); }
  }
}
// Réparateurs : ils suivent l'armée d'assaut, un peu en arrière, et soignent en chemin (majReparateur).
function soutenirUltra(id, S, reparateurs, ctx){
  if(!reparateurs.length) return;
  const assaut = ctx.armee.filter(u => u.ultra === 'assaut' && !u.mort);
  const c = S.phase === 'assaut' && assaut.length >= 3 ? barycentre(assaut) : null;
  for(const r of reparateurs){
    if(r.cibleSoin && !r.cibleSoin.mort) continue;
    const p = c ? {x:c.x + (ctx.rassemblement.x - c.x)*0.12, y:c.y + (ctx.rassemblement.y - c.y)*0.12} : ctx.rassemblement;
    if(dist(r, p) > 200 && (!r.ordre || Math.hypot(r.ordre.x - p.x, r.ordre.y - p.y) > 150)){ r.ordre = {type:'attaqueDeplacement', x:p.x, y:p.y}; r.chemin = null; }
  }
}
// Pouvoirs : sur le groupe adverse le plus précieux à portée du rayon du pouvoir (unités, défenses, bâtiments
// clés), y compris sur un combat au contact (les pouvoirs épargnent leur camp) ; la super-arme seulement
// pour une cible qui la vaut.
function pouvoirsUltra(C, S, A, ctx){
  const id = C.id;
  if(!pouvoirsActifs[id]) return;
  const Ps = POUVOIRS[C.faction] || [], sup = Ps.find(p => p.super);
  for(const P of Ps){
    if(C.points < P.cout || (C.recharges[P.cle] || 0) > 0) continue;
    // Points gardés pour la super-arme prête, sauf s'il y en a assez pour les deux.
    if(!P.super && sup && (C.recharges[sup.cle] || 0) <= 0 && C.points < sup.cout + P.cout) continue;
    if(!P.cible){
      if((S.menace > 0 || S.phase === 'assaut') && population[id] < popMax - 5){ activerPouvoir(id, P.cle); journalUltra(id, 'pouvoir ' + P.nom); }
      continue;
    }
    const seuil = P.super ? SEUIL_ZONE_ULTRA.super : SEUIL_ZONE_ULTRA.petit;
    // (Galeries de tir, novembre 2026 : option cochée, une galerie ouverte qui se refermera avant l'impact ne
    // compte pas ; option décochée, delai est absent et rien ne change.)
    const z = meilleureZoneUltra(id, A, P.rayon, ctx, !!P.super, seuil, galeriesActives() ? delaiPouvoir(P) : undefined);
    if(z){
      if(activerPouvoir(id, P.cle, z.x, z.y)) journalUltra(id, 'pouvoir ' + P.nom + ' sur une zone de valeur ' + Math.round(z.valeur) +
        [' (cible éloignée)', ' (groupe serré)', ' (combat au contact)'][z.prio] + (z.cle ? ' (bâtiment clé)' : ''));
    }
  }
}
// Valeur d'une zone visée par un pouvoir d'Ultra : super-arme, petit pouvoir.
const SEUIL_ZONE_ULTRA = {super:1800, petit:500};
// lourd : super-arme (les bâtiments comptent) ; sinon petit pouvoir (300 dégâts) : seulement ce qu'il peut
// détruire ou presque (bâtiments à moins de 400 PV, unités pondérées par la part de PV qu'il leur ôte).
// Fonction pure (sortie de meilleureZoneUltra en novembre 2026 pour servir aussi à la riposte aux galeries).
function valeurZoneUltra(e, lourd){
  return e.est === 'batiment'
    ? (lourd || e.pv < 400 ? (e.def.cout || 600)*0.6 + (e.def.aeroport || e.type === 'usine' || e.type === 'qg' ? 600 : e.def.arme ? 400 : 0) : 0)
    : Math.max(30, e.def.cout || 0) * (e.def.avion && enVol(e) ? 0 : lourd ? 1 : Math.min(1, 300/Math.max(1, e.pv)));
}
// delai (galeries de tir, novembre 2026, facultatif : passé seulement option cochée) : s entre l'ordre du
// pouvoir et son dernier impact ; une galerie ouverte qui se sera refermée d'ici là n'est ni centre ni comptée.
function meilleureZoneUltra(id, A, rayon, ctx, lourd, seuil, delai){
  seuil = seuil || 0;
  const fugace = e => delai != null && galerieHorsDeAtteinte(e, delai, MARGE_RIPOSTE);
  const valeurZone = e => fugace(e) ? 0 : valeurZoneUltra(e, lourd);
  // Pas de pénalité pour nos unités dans le rayon : un pouvoir ne blesse jamais son camp ni ses alliés
  // (explosionZone). (Avant le 13 novembre 2026, deux fois leur coût était retiré : Ultra ne tirait donc
  // jamais un pouvoir sur un combat au contact.)
  // Priorités (contre-essai du 13 novembre 2026 : sur deux parties, aucun pouvoir sur un combat en cours,
  // tous sur des bâtiments éloignés) : 2 = groupe ennemi engagé contre nos troupes ou notre base (à moins
  // de 300 px d'une de nos unités ou d'un de nos bâtiments), 1 = groupe serré (trois unités ou plus dans le
  // rayon), 0 = le reste (bâtiments clés). Seules comptent les zones qui atteignent le seuil du pouvoir ;
  // à priorité égale, la plus précieuse.
  const miens = ctx.uns.filter(u => !enVol(u)).concat(ctx.bats);
  const engage = (x, y) => miens.some(m => Math.hypot(m.x - x, m.y - y) < 300 + (m.rayon || 0));
  let best = null;
  for(const K of Object.values(A.ennemis)){
    for(const c of K.armee.concat(K.bats)){
      if(c.def.forme === 'vaisseauMere' || (c.def.avion && enVol(c)) || fugace(c)) continue;
      let v = 0, cle = false, n = 0;
      voisinsUltra(A, c.x, c.y, rayon*0.9, e => { v += valeurZone(e); if(e.est === 'unite' && valeurZone(e) > 0) n++; if(e.est === 'batiment' && (e.def.aeroport || e.type === 'usine' || e.type === 'qg')) cle = true; });
      if(v < seuil && !(lourd && cle && v >= 1100)) continue;
      const prio = c.est === 'unite' && engage(c.x, c.y) ? 2 : n >= 3 ? 1 : 0;
      if(!best || prio > best.prio || (prio === best.prio && v > best.valeur)) best = {x:c.x, y:c.y, valeur:v, cle, prio};
    }
  }
  return best;
}

// =====================================================================
//  8. EFFETS ET MESSAGES
// =====================================================================
// Un effet est une simple donnée ; le module r3d-effets.js le met en scène.
// Multijoueur (étape 3) : chez l'hôte, journalReseau (null en solo) garde les effets nés depuis le dernier
// instantané, que l'invité recrée tels quels. Les effets d'impact et de mort n'y entrent pas (journalMuet) :
// l'invité les pose lui-même (effetsImpact, effetsDeMort), ni les marques d'ordre, propres à chaque poste.
let journalReseau = null, journalMuet = 0;
// mondeMuet : vrai pendant que tourne la simulation de l'hôte du mode ?echo (rien n'en est montré ni joué).
let mondeMuet = false;
// roleMonde : null en solo ; 'hote' ou 'invite' en ligne, selon le monde chargé (le mode ?echo alterne les deux).
let roleMonde = null;
function effet(type, p){
  const f = Object.assign({type, vie:p.duree, max:p.duree}, p);
  effets.push(f);
  if(journalReseau && !journalMuet && type !== 'ordre') journalReseau.effets.push(f);
  // Rendu de l'effet créé (novembre 2026) : la défense antimissile garde ceux du missile et du marqueur pour
  // les modifier plus tard (abattuA, marqueur effacé à la rencontre). Les autres appels l'ignorent.
  return f;
}
// Projectile créé par la simulation (une seule entrée : tirs, avions, plasma). Le journal en garde une copie
// des valeurs de départ (cible en identifiant), le projectile lui-même étant ensuite guidé.
function lancerProjectile(p){
  projectiles.push(p);
  if(journalReseau && !journalMuet) journalReseau.projectiles.push({genre:p.genre || 'roquette', arme:p.arme == null ? null : p.arme,
    sx:p.sx, sy:p.sy, tx:p.tx, ty:p.ty, h1:typeof p.h1 === 'number' ? p.h1 : 0, h2:typeof p.h2 === 'number' ? p.h2 : 0,
    duree:p.duree, t0:p.t, cible:p.cible && p.cible.id ? p.cible.id : 0, zone:p.zone || 0});
  return p;
}
// Retour au joueur, par camp : la simulation annonce à un camp (identifiant), à une liste de camps, ou à
// 'tous' (les camps de joueurs en jeu) ; seul le camp local (campLocal()) l'affiche. texte : chaîne, ou
// fonction (campVue) -> chaîne | {texte, genre} | null quand le texte dépend du point de vue (« notre
// base », « base alliée »). ecouteurNotifications (null en solo) reçoit tout, pour chaque camp :
// fonction (camp, texte, genre), que l'étape réseau branchera pour transmettre aux invités.
let ecouteurNotifications = null;
function notifier(camp, texte, genre){
  const vues = camp === 'tous' ? campsEnJeu() : Array.isArray(camp) ? camp : [camp];
  for(const v of vues){
    let t = typeof texte === 'function' ? texte(v) : texte, g = genre;
    if(t && typeof t === 'object'){ g = t.genre; t = t.texte; }
    if(t == null || t === '') continue;
    if(v === campLocal() && !mondeMuet) message(t, g);
    if(ecouteurNotifications) ecouteurNotifications(v, t, g || 'info');
  }
}
function message(texte, genre){
  messages.push({texte, genre:genre||'info', t:performance.now()});
  if(messages.length > 5) messages.shift();
  afficherMessages();
}
function afficherMessages(){
  const maintenant = performance.now();
  messages = messages.filter(m => maintenant - m.t < 6000);
  const zone = document.getElementById('messages');
  zone.innerHTML = '';
  for(const m of messages){ const d = document.createElement('div'); d.className = m.genre; d.textContent = m.texte; zone.appendChild(d); }
}
setInterval(() => { if(messages.length) afficherMessages(); }, 1000);

// =====================================================================
//  9. RENDU : 3D (modules R3D) + calque 2D (barres de vie, cadres, zones)
// =====================================================================
const cv = document.getElementById('jeu');
const calque = document.getElementById('calque'), kctx = calque.getContext('2d');
const miniCv = document.getElementById('miniCv'), mctx = miniCv.getContext('2d');
const miniFond = document.createElement('canvas'); miniFond.width = 240; miniFond.height = 168;
const ECH = 240 / LARG;
let largEcran = 0, hautEcran = 0;

function redimensionner(){
  const dpr = window.devicePixelRatio || 1;
  largEcran = innerWidth; hautEcran = innerHeight;
  calque.width = largEcran*dpr; calque.height = hautEcran*dpr;
  calque.style.width = largEcran+'px'; calque.style.height = hautEcran+'px';
  kctx.setTransform(dpr,0,0,dpr,0,0);
  if(window.R3D && R3D.redimensionner) R3D.redimensionner(largEcran, hautEcran);
}
addEventListener('resize', redimensionner);
function rond(g,x,y,r){ g.beginPath(); g.arc(x,y,r,0,Math.PI*2); }

// Fond de la minicarte (vue du dessus simplifiée, dessinée une fois).
function dessinerFondMinicarte(){
  const g = miniFond.getContext('2d'), k = ECH;
  g.fillStyle = '#b6a377'; g.fillRect(0,0,240,168);
  g.fillStyle = '#5f7a45';
  for(const b of bosquets){ rond(g, b.x*k, b.y*k, Math.max(2, b.r*k)); g.fill(); }
  g.strokeStyle = '#2f6f92'; g.lineCap = 'round'; g.lineJoin = 'round';
  for(const rv of RIVIERES){ g.lineWidth = Math.max(2, rv.largeur*k); g.beginPath(); rv.points.forEach(([x,y],i) => i ? g.lineTo(x*k,y*k) : g.moveTo(x*k,y*k)); g.stroke(); }
  g.strokeStyle = '#6b6152'; g.lineWidth = 2;
  for(const rt of ROUTES){ g.beginPath(); rt.forEach(([x,y],i) => i ? g.lineTo(x*k,y*k) : g.moveTo(x*k,y*k)); g.stroke(); }
  g.strokeStyle = '#8a6f4a'; g.lineWidth = 3;
  for(const p of PONTS){
    const dx = Math.cos(p.angle)*p.longueur/2, dy = Math.sin(p.angle)*p.longueur/2;
    g.beginPath(); g.moveTo((p.x-dx)*k, (p.y-dy)*k); g.lineTo((p.x+dx)*k, (p.y+dy)*k); g.stroke();
  }
  g.lineCap = 'butt'; g.lineJoin = 'miter';
  g.fillStyle = '#7b7365';
  for(const r of roches){ rond(g, r.x*k, r.y*k, Math.max(1.5, r.r*k)); g.fill(); }
  g.fillStyle = '#c9cdcf';
  for(const s of STRUCTURES) g.fillRect(s.x*k, s.y*k, s.l*k, s.h*k);
  if(isFinite(cote(0))){
    g.beginPath(); g.moveTo(0,168);
    for(let x=0;x<=LARG;x+=20) g.lineTo(x*k, Math.min(168, cote(x)*k));
    g.lineTo(240,168); g.closePath(); g.fillStyle = '#245f80'; g.fill();
  }
}
const vue = () => R3D.vue;
// Hauteur (3D) où placer la barre de vie : fournie par les modules de rendu s'ils la connaissent.
// La hauteur d'un modèle est demandée une seule fois par type à son module de rendu ; si celui-ci
// ne la connaît pas (ou échoue), une valeur par défaut la remplace : le calque 2D n'en dépend jamais.
const hauteursModele = {};
function hauteurModele(rendu, genre, type){
  const cle = genre + ':' + type;
  if(hauteursModele[cle] === undefined){
    let h = 0;
    try { h = (rendu && rendu.hauteurBarre && rendu.hauteurBarre(type)) || 0; }
    catch(err){ console.warn('[Rendu] hauteur de barre inconnue pour « ' + type + ' » :', err); }
    hauteursModele[cle] = h;
  }
  return hauteursModele[cle];
}
function hauteurBarre(e){
  if(e.est === 'batiment') return hauteurModele(R3D.Batiments, 'batiment', e.type) || e.def.taille*TUILE*0.55;
  // Entités rendues par r3d-aliens.js (def.rendu === 'aliens') : hauteur fournie par ce module.
  const h = hauteurModele(e.def.rendu === 'aliens' ? R3D.Aliens : R3D.Unites, 'unite', e.type);
  if(h) return h + altitudeDe(e);
  if(e.def.aerien) return altitudeDe(e) + 18;
  return {infanterie:22, ouvrier:22, vehicule:24, char:28, artillerie:26, antiair:26, camion:26, atelier:28}[e.def.forme] || 24;
}
function barreVie(g, x, y, l, k, epaisse){
  const h = epaisse ? 5 : 3;
  g.fillStyle = 'rgba(0,0,0,.7)'; g.fillRect(x-l/2-1, y-1, l+2, h+2);
  g.fillStyle = k > .6 ? '#6fd67c' : k > .3 ? '#e8c34a' : '#ef5a43'; g.fillRect(x-l/2, y, l*Math.max(0,k), h);
}
function cercleSol(g, x, y, r, n){
  g.beginPath();
  for(let i=0;i<=n;i++){
    const a = i/n*Math.PI*2, p = R3D.solVersEcran(x+Math.cos(a)*r, y+Math.sin(a)*r, 1);
    i ? g.lineTo(p.x, p.y) : g.moveTo(p.x, p.y);
  }
}
// Zones d'objectif affichées au sol (actions « zone » des missions).
function dessinerZones(g){
  for(const z of MS.zones){
    const coul = z.couleur || '#ffd27a';
    g.save();
    g.strokeStyle = coul; g.fillStyle = coul; g.lineWidth = 2;
    cercleSol(g, z.x, z.y, z.r, 64);
    g.globalAlpha = 0.10; g.fill();
    g.globalAlpha = 0.9; g.setLineDash([12,8]); g.lineDashOffset = -temps*14; g.stroke();
    g.setLineDash([]);
    if(z.texte){
      const p = R3D.solVersEcran(z.x, z.y, 4);
      if(p.devant && p.x > -200 && p.x < largEcran+200 && p.y > -50 && p.y < hautEcran+50){
        g.globalAlpha = 1; g.font = 'bold 13px Segoe UI, sans-serif'; g.textAlign = 'center';
        const l = g.measureText(z.texte).width + 14;
        g.fillStyle = 'rgba(10,12,14,.72)'; g.fillRect(p.x - l/2, p.y - 11, l, 21);
        g.fillStyle = coul; g.fillText(z.texte, p.x, p.y + 4);
        g.textAlign = 'left';
      }
    }
    g.restore();
  }
}
function dessinerCalque(){
  const g = kctx;
  g.clearRect(0,0,largEcran,hautEcran);
  if(MS.zones.length) dessinerZones(g);
  // Cercles d'aura (pose d'un bâtiment à aura, ou bâtiment à aura sélectionné)
  const montrerAura = (mode && mode.type === 'placer' && BATIMENTS[mode.bat].aura) ||
                      selection.some(e => e.camp === campJoueur && e.est === 'batiment' && auraActive(e));
  if(montrerAura){
    const F = faction(campJoueur);
    g.strokeStyle = couleurCamp(campJoueur) || F.couleur; g.globalAlpha = 0.6; g.lineWidth = 1.5; g.setLineDash([6,8]);
    for(const b of ents) if(b.camp === campJoueur && b.est === 'batiment' && auraActive(b) && !b.enCours){ cercleSol(g, b.x, b.y, F.rayonAura, 64); g.stroke(); }
    if(mode && mode.type === 'placer' && BATIMENTS[mode.bat].aura){
      const {c, r, t} = cellulePlacement(); cercleSol(g, (c+t/2)*TUILE, (r+t/2)*TUILE, F.rayonAura, 64); g.stroke();
    }
    g.setLineDash([]); g.globalAlpha = 1;
  }
  // Portée d'une défense fixe (en placement, ou sélectionnée)
  const portees = [];
  if(mode && mode.type === 'placer' && BATIMENTS[mode.bat].arme){ const {c, r, t} = cellulePlacement(); portees.push({x:(c+t/2)*TUILE, y:(r+t/2)*TUILE, p:BATIMENTS[mode.bat].portee}); }
  for(const e of selection) if(e.est === 'batiment' && e.def.arme) portees.push({x:e.x, y:e.y, p:e.def.portee, c:couleurCamp(e.camp)});
  if(portees.length){
    g.globalAlpha = 0.55; g.lineWidth = 1.5; g.setLineDash([4,6]);
    for(const q of portees){ g.strokeStyle = q.c || '#ffb36b'; cercleSol(g, q.x, q.y, q.p, 56); g.stroke(); }
    g.setLineDash([]); g.globalAlpha = 1;
  }
  if(mode && mode.type === 'pouvoir'){
    const P = POUVOIRS[camps[campJoueur].faction].find(p => p.cle === mode.cle);
    g.strokeStyle = '#ffd27a'; g.lineWidth = 2; g.setLineDash([8,6]); cercleSol(g, souris.mx, souris.my, P.rayon, 48); g.stroke(); g.setLineDash([]);
  }
  // Visée d'une galerie de tir (novembre 2026) : même cercle que les pouvoirs, au rayon du missile ; pour
  // une galerie à dispersion (Karsk), un second cercle plus pâle montre jusqu'où la salve peut s'étaler.
  if(mode && mode.type === 'galerie'){
    const b = entiteParId(mode.id);
    if(b && estGalerie(b)){
      const G = armeChargee(b);   // (22 novembre 2026, lot B : rayon et dispersion de ce que la galerie contient, léger ou lourd)
      g.strokeStyle = '#ffd27a'; g.lineWidth = 2; g.setLineDash([8,6]); cercleSol(g, souris.mx, souris.my, G.rayon, 48); g.stroke();
      if(G.dispersion > 0){ g.globalAlpha = 0.45; g.lineWidth = 1.5; cercleSol(g, souris.mx, souris.my, G.rayon + G.dispersion, 56); g.stroke(); g.globalAlpha = 1; }
      g.setLineDash([]);
    }
  }
  // Défense antimissile (19 novembre 2026) : zone protégée d'une Batterie Parasol (case cochée seulement).
  if(galeriesActives()) dessinerZonesProtegees(g);
  // Barres de vie et galons
  // Au dézoom, seules les unités sélectionnées ou sérieusement blessées gardent leur barre,
  // pour ne pas couvrir le champ de bataille d'un tapis de barres.
  const loin = R3D.vue.distance > 1200;
  for(const e of entitesAffichees()){   // (brouillard de guerre : seulement ce que le joueur voit)
    const bouclier = !!e.def.bouclier && e.bouclierMax > 0;   // vaisseau-mère : barre toujours visible, bouclier au-dessus
    if(e.ruine || e.souvenir) continue;   // immeuble en ruine (lot 4), bâtiment gardé en mémoire (brouillard) : pas de barre
    if(!(e.selectionne || bouclier || e.pv < e.pvMax || (e.est === 'unite' && e.rang > 0))) continue;
    if(loin && e.est === 'unite' && !e.selectionne && !bouclier && e.pv >= e.pvMax*0.5) continue;
    const p = R3D.solVersEcran(e.x, e.y, hauteurBarre(e));
    if(!p.devant || p.x < -50 || p.y < -50 || p.x > largEcran+50 || p.y > hautEcran+50) continue;
    // Longueur de la barre = largeur du modèle projetée à l'écran (elle suit donc le zoom).
    const large = e.est === 'batiment' || bouclier;
    const r = e.est === 'batiment' ? e.def.taille*TUILE*0.45 : e.rayon*1.1;
    const a = R3D.solVersEcran(e.x - r, e.y, 0), b = R3D.solVersEcran(e.x + r, e.y, 0);
    const l = Math.max(large ? 24 : 10, Math.min(bouclier ? 200 : large ? 140 : 60, Math.hypot(b.x-a.x, b.y-a.y)));
    if(e.selectionne || bouclier || e.pv < e.pvMax){
      barreVie(g, p.x, p.y, l, e.pv/e.pvMax, large);
      // Pastille aux couleurs du camp, à gauche de la barre (escarmouche).
      const cc = couleurCamp(e.camp);
      if(cc){ const h = large ? 5 : 3; g.fillStyle = 'rgba(0,0,0,.7)'; g.fillRect(p.x - l/2 - 7, p.y - 1, 5, h + 2); g.fillStyle = cc; g.fillRect(p.x - l/2 - 6, p.y, 3, h); }
    }
    if(bouclier){
      g.fillStyle = 'rgba(0,0,0,.7)'; g.fillRect(p.x-l/2-1, p.y-7, l+2, 5);
      g.fillStyle = FACTIONS.aliens.couleur; g.fillRect(p.x-l/2, p.y-6, l*Math.max(0, e.bouclier/e.bouclierMax), 3);
    }
    if(e.est === 'batiment' && e.camp === campJoueur && !e.enCours && e.file.length){
      g.fillStyle = 'rgba(0,0,0,.6)'; g.fillRect(p.x-l/2-1, p.y+5, l+2, 4);
      g.fillStyle = e.bloque ? '#ff7a5c' : '#e0b04a'; g.fillRect(p.x-l/2, p.y+6, l*e.prodT/UNITES[e.file[0]].temps, 2);
    }
    if(e.est === 'batiment' && e.enCours){
      g.fillStyle = 'rgba(0,0,0,.6)'; g.fillRect(p.x-l/2-1, p.y+5, l+2, 4);
      g.fillStyle = '#e0b04a'; g.fillRect(p.x-l/2, p.y+6, l*e.progres, 2);
    }
    if(e.est === 'unite' && e.rang > 0){
      g.fillStyle = '#f2c94c';
      for(let i=0;i<e.rang;i++){ const x = p.x + l/2 + 3, y = p.y - 2 + i*5;
        g.beginPath(); g.moveTo(x,y); g.lineTo(x+4,y+3); g.lineTo(x+8,y); g.lineTo(x+8,y+2); g.lineTo(x+4,y+5); g.lineTo(x,y+2); g.closePath(); g.fill(); }
    }
  }
  dessinerCaptures(g);   // extracteurs (25 novembre 2026) : sans capture en cours, ne dessine rien
  // Cadre de sélection
  if(souris.bas && (Math.abs(souris.x-souris.dx) > 5 || Math.abs(souris.y-souris.dy) > 5)){
    g.strokeStyle = '#7dff8a'; g.lineWidth = 1; g.fillStyle = 'rgba(125,255,138,.08)';
    const x = Math.min(souris.x, souris.dx), y = Math.min(souris.y, souris.dy), w = Math.abs(souris.x-souris.dx), h = Math.abs(souris.y-souris.dy);
    g.fillRect(x,y,w,h); g.strokeRect(x,y,w,h);
  }
  if(enPause && !partieFinie){
    g.fillStyle = 'rgba(0,0,0,.4)'; g.fillRect(0,0,largEcran,hautEcran);
    g.fillStyle = '#e8e3d6'; g.font = 'bold 34px Segoe UI, sans-serif'; g.textAlign = 'center';
    g.fillText('PAUSE', largEcran/2, hautEcran/2); g.textAlign = 'left';
  }
}
// Zone protégée d'une Batterie Parasol (novembre 2026, cahier § 11.5) : disque au sol, comme l'aura des relais,
// pendant le placement d'une batterie et quand une batterie est sélectionnée (la sienne ou une autre : la zone
// n'est pas un secret, c'est une distance fixe autour du bâtiment). Couleur du camp, pointillés, fond très léger.
function dessinerZonesProtegees(g){
  const zones = [];
  if(mode && mode.type === 'placer' && BATIMENTS[mode.bat] && BATIMENTS[mode.bat].defense && BATIMENTS[mode.bat].defense.genre !== 'radar'){   // (Parasol ou Zénith, 21 novembre 2026)
    const {c, r, t} = cellulePlacement();
    zones.push({x:(c+t/2)*TUILE, y:(r+t/2)*TUILE, r:BATIMENTS[mode.bat].defense.zone, c:couleurCamp(campJoueur)});
  }
  for(const e of selection) if(estBatterie(e) && !e.mort) zones.push({x:e.x, y:e.y, r:e.def.defense.zone, c:couleurCamp(e.camp)});
  if(!zones.length) return;
  g.save(); g.lineWidth = 2; g.setLineDash([10, 7]);
  for(const z of zones){
    const coul = z.c || '#3fa7ff';
    g.strokeStyle = coul; g.fillStyle = coul;
    cercleSol(g, z.x, z.y, z.r, 72);
    g.globalAlpha = 0.07; g.fill();
    g.globalAlpha = 0.8; g.stroke();
  }
  g.restore();
}
// Capture d'un extracteur en cours (25 novembre 2026, lot 3) : anneau au sol autour du bâtiment, qui se remplit à la
// couleur du camp qui capture ; pointillé orangé quand la capture est contestée (rien n'avance).
function dessinerCaptures(g){
  for(const e of ents){
    if(e.mort || !e.def.extracteur || !e.capture || !pointVuLocal(e.x, e.y, e.rayon)) continue;   // (brouillard : capture hors de vue non montrée, extracteur neutre compris)
    const c = R3D.solVersEcran(e.x, e.y, 1);
    if(!c.devant || c.x < -150 || c.y < -150 || c.x > largEcran + 150 || c.y > hautEcran + 150) continue;
    const K = e.capture, r = e.def.taille*TUILE*0.78, k = Math.max(0, Math.min(1, K.t/EXTRACTEUR.duree));
    g.save();
    g.lineWidth = 6; g.strokeStyle = 'rgba(0,0,0,.5)'; cercleSol(g, e.x, e.y, r, 48); g.stroke();
    if(K.conteste){ g.setLineDash([7, 6]); g.lineWidth = 2.5; g.strokeStyle = '#ff9a5c'; cercleSol(g, e.x, e.y, r, 48); g.stroke(); g.setLineDash([]); }
    if(k > 0){
      const n = Math.max(2, Math.ceil(48*k));
      g.beginPath();
      for(let i = 0; i <= n; i++){
        const a = -Math.PI/2 + i/n*k*Math.PI*2, p = R3D.solVersEcran(e.x + Math.cos(a)*r, e.y + Math.sin(a)*r, 1);
        i ? g.lineTo(p.x, p.y) : g.moveTo(p.x, p.y);
      }
      g.lineWidth = 3.5; g.strokeStyle = couleurCamp(K.camp) || '#ffd27a'; g.globalAlpha = K.conteste ? 0.5 : 1; g.stroke();
    }
    g.restore();
  }
}
function cellulePlacement(){
  const t = BATIMENTS[mode.bat].taille;
  return {c:Math.round(souris.mx/TUILE - t/2), r:Math.round(souris.my/TUILE - t/2), t};
}
function dessiner(dt){
  R3D.majCamera();
  if(mode && mode.type === 'placer'){
    const {c, r} = cellulePlacement();
    R3D.Batiments.fantome(mode.bat, camps[campJoueur].faction, c, r, emplacementVu(campJoueur, mode.bat, c, r) && emplacementValide(mode.bat, c, r, false));
  } else R3D.Batiments.fantome(null);
  // Brouillard de guerre (décembre 2026) : la vue du joueur local est recalculée ici, une fois par image ; tout ce
  // qui dessine lit ensuite entitesAffichees(), effetsAffiches() et projectilesAffiches(). Sans brouillard, ce
  // sont les tableaux du moteur eux-mêmes : rien ne change.
  const V = calculerVueLocale(), vus = entitesAffichees(), fx = effetsAffiches();
  if(V && selection.some(e => !vueLocale(e))) selectionner(selection.filter(vueLocale));   // une unité adverse sortie de la vue quitte la sélection
  R3D.Unites.sync(vus, temps, dt);
  R3D.Batiments.sync(vus, noeuds, temps, dt);
  if(R3D.Aliens && R3D.Aliens.sync) R3D.Aliens.sync(vus, fx, temps, dt);   // module facultatif (r3d-aliens.js)
  R3D.Effets.sync(fx, projectilesAffiches(), temps, dt);
  if(R3D.Brouillard) R3D.Brouillard.maj(V);   // voile sombre au sol (r3d-brouillard.js) ; V nul : voile retiré
  R3D.rendre(temps, dt);
  dessinerCalque();
  // Minicarte (fluidité) : redessinée au plus 8 fois par seconde de temps réel, ou tout de suite quand
  // la vue bouge (le cadre de la vue suit alors la caméra sans retard).
  const v = R3D.vue, maintenant = performance.now();
  if(maintenant - miniDerniere >= 125 || v.x !== miniVue.x || v.y !== miniVue.y || v.distance !== miniVue.d || v.angle !== miniVue.a){
    miniDerniere = maintenant; miniVue.x = v.x; miniVue.y = v.y; miniVue.d = v.distance; miniVue.a = v.angle;
    dessinerMinicarte();
  }
}
let miniDerniere = -1e9;
const miniVue = {x:NaN, y:NaN, d:NaN, a:NaN};
// Teintes de la minicarte qui ne sont celles d'aucun camp (COULEURS_CAMPS : bleu, rouge, vert, jaune ;
// l'allié des missions : violet clair).
const COULEUR_MINERAI_MINI = '#efe6d2';   // blanc cassé
const COULEUR_ALERTE_MINI = '#ff4fd8';    // magenta vif
const COULEUR_EXTRACTEUR_MINI = '#9ea6ab';   // extracteur neutre : gris (25 novembre 2026) ; immeuble neutre de même (lot 4)
const COULEUR_RUINE_MINI = '#4a4e52';        // immeuble en ruine : gris sombre (28 novembre 2026, lot 4)
const COULEUR_SOUVENIR_MINI = '#8b8f94';     // bâtiment adverse gardé en mémoire (brouillard de guerre) : gris
// Voile du brouillard sur la minicarte : tout est assombri, sauf les disques de vue et les zones des satellites,
// dont le cadre est tracé en clair. Calque de travail à la taille de la minicarte, réutilisé.
const miniVoile = document.createElement('canvas'); miniVoile.width = 240; miniVoile.height = 168;
function dessinerBrouillardMinicarte(g, V){
  const h = miniVoile.getContext('2d'), k = ECH;
  h.globalCompositeOperation = 'source-over';
  h.clearRect(0, 0, 240, 168);
  h.fillStyle = 'rgba(12,16,22,0.72)'; h.fillRect(0, 0, 240, 168);
  h.globalCompositeOperation = 'destination-out'; h.fillStyle = '#000';
  for(const s of V.sources){ h.beginPath(); h.arc(s.x*k, s.y*k, s.r*k, 0, Math.PI*2); h.fill(); }
  for(const z of V.zones) h.fillRect(z.x*k, z.y*k, z.l*k, z.h*k);
  g.drawImage(miniVoile, 0, 0);
  if(V.zones.length){ g.strokeStyle = '#7fe0ff'; g.lineWidth = 1; for(const z of V.zones) g.strokeRect(z.x*k, z.y*k, z.l*k, z.h*k); }
}
function dessinerMinicarte(){
  const g = mctx;
  g.drawImage(miniFond, 0, 0);
  // Champs de minerai : petit losange blanc cassé (avant : carré bleu ciel, confondu avec le bleu du joueur).
  g.fillStyle = COULEUR_MINERAI_MINI;
  for(const n of noeuds) if(n.reste > 0){
    const x = n.x*ECH, y = n.y*ECH;
    g.beginPath(); g.moveTo(x, y-2.2); g.lineTo(x+1.6, y); g.lineTo(x, y+2.2); g.lineTo(x-1.6, y); g.closePath(); g.fill();
  }
  for(const z of MS.zones){ g.strokeStyle = z.couleur || '#ffd27a'; g.lineWidth = 1; rond(g, z.x*ECH, z.y*ECH, Math.max(3, z.r*ECH)); g.stroke(); }
  if(vueLocaleCourante) dessinerBrouillardMinicarte(g, vueLocaleCourante);   // brouillard de guerre : voile, sous les points
  for(const e of entitesAffichees()){
    const F = faction(e.camp);
    // Couleur du camp (escarmouche) ; sans elle (missions) : allié en couleur propre, sinon celle de la faction.
    const coulCamp = couleurCamp(e.camp);
    g.fillStyle = coulCamp || (allies(e.camp, campJoueur) ? COULEUR_ALLIE : F.couleur);
    // Bâtiment gardé en mémoire (brouillard de guerre) : carré gris, quel que soit son camp.
    if(e.souvenir){ g.fillStyle = COULEUR_SOUVENIR_MINI; const t = e.def.taille*TUILE*ECH; g.fillRect(e.x*ECH-t/2, e.y*ECH-t/2, t, t); continue; }
    if(e.def.forme === 'vaisseauMere'){
      // Vaisseau-mère : son emprise, cerclée, et un point central.
      g.strokeStyle = F.couleur; g.lineWidth = 1.5; rond(g, e.x*ECH, e.y*ECH, Math.max(5, e.rayon*ECH*0.8)); g.stroke();
      rond(g, e.x*ECH, e.y*ECH, 2.5); g.fill();
      if(e.cibleRayon){ g.strokeStyle = '#ff7a5c'; rond(g, e.cibleRayon.x*ECH, e.cibleRayon.y*ECH, 4); g.stroke(); }
    }
    else if(e.def.extracteur){
      // Extracteur (25 novembre 2026, lot 3) : rond cerclé de sombre, couleur du propriétaire, gris neutre sinon.
      if(e.camp === 'N') g.fillStyle = COULEUR_EXTRACTEUR_MINI;
      rond(g, e.x*ECH, e.y*ECH, 2.6); g.fill(); g.strokeStyle = '#1b1d1f'; g.lineWidth = 1; g.stroke();
    }
    else if(e.def.immeuble){
      // Immeuble (28 novembre 2026, lot 4) : carré à la couleur du camp occupant, gris neutre, gris sombre en ruine.
      if(e.ruine) g.fillStyle = COULEUR_RUINE_MINI; else if(e.camp === 'N') g.fillStyle = COULEUR_EXTRACTEUR_MINI;
      const t = e.def.taille*TUILE*ECH; g.fillRect(e.x*ECH-t/2, e.y*ECH-t/2, t, t);
    }
    else if(e.est === 'batiment'){ const t = e.def.taille*TUILE*ECH; g.fillRect(e.x*ECH-t/2, e.y*ECH-t/2, t, t); }
    else if(e.def.avion && enVol(e)){
      // Avion en vol : petit losange clair, pour le distinguer des unités au sol
      const x = Math.max(2, Math.min(238, e.x*ECH)), y = Math.max(2, Math.min(166, e.y*ECH));
      g.fillStyle = coulCamp || (allies(e.camp, campJoueur) ? COULEUR_ALLIE : F.clair);
      g.beginPath(); g.moveTo(x, y-2.6); g.lineTo(x+2.6, y); g.lineTo(x, y+2.6); g.lineTo(x-2.6, y); g.closePath(); g.fill();
    }
    else g.fillRect(e.x*ECH-1, e.y*ECH-1, 2.5, 2.5);
  }
  for(const e of effetsAffiches()) if(e.type === 'marqueur'){ g.strokeStyle = COULEUR_ALERTE_MINI; rond(g, e.x*ECH, e.y*ECH, e.r*ECH); g.stroke(); }
  // Galerie adverse en cycle de tir (novembre 2026) : marque clignotante à son emplacement, tant qu'elle est
  // ouverte (b.galT non nul). Le point visé n'est pas montré. Sans galerie, rien n'est dessiné.
  // (Brouillard de guerre : seulement une galerie que le joueur voit ou a déjà vue.)
  for(const e of ents) if(e.galT != null && !e.mort && estGalerie(e) && hostile(campJoueur, e.camp) && connueLocale(e)){
    const x = e.x*ECH, y = e.y*ECH, r = 5 + 2*Math.abs(Math.sin(performance.now()/180));
    g.strokeStyle = COULEUR_ALERTE_MINI; g.lineWidth = 1.5; rond(g, x, y, r); g.stroke();
    g.beginPath(); g.moveTo(x - r - 3, y); g.lineTo(x + r + 3, y); g.moveTo(x, y - r - 3); g.lineTo(x, y + r + 3); g.stroke();
    g.lineWidth = 1;
  }
  const coins = R3D.empriseVue();
  if(coins){
    g.strokeStyle = '#fff'; g.lineWidth = 1; g.beginPath();
    for(let i = 0; i < coins.length; i++){ const p = coins[i]; if(i) g.lineTo(p.x*ECH, p.y*ECH); else g.moveTo(p.x*ECH, p.y*ECH); }
    g.closePath(); g.stroke();
  }
}

// =====================================================================
//  10. INTERFACE : BARRE, PANNEAU, POUVOIRS
// =====================================================================
const el = id => document.getElementById(id);
let signaturePanneau = null;   // null : le panneau vide (aide de départ) est construit à la première image
// Fluidité : le DOM n'est touché que si la valeur change (une écriture identique force quand même
// le navigateur à recalculer la page).
function ecrireTexte(n, t){ if(n){ t = String(t); if(n.textContent !== t) n.textContent = t; } }
// Bâtiments d'IA (9 décembre 2026) : électricité utilisée / produite et stock de données (lot IA 2 : et modèle en
// service), dans un cartouche sous la barre du haut, à droite. Absent quand l'option est décochée. En rouge : demande supérieure à la production (des bâtiments sont à l'arrêt).
function majBarreCalcul(C){
  const z = el('hCalcul'); if(!z) return;
  const actif = calculActif();
  if(z.hidden === actif) z.hidden = !actif;
  if(!actif) return;
  // (Lot IA 2 : cartouche sous la barre, à droite ; il passe sous le panneau de la défense antimissile quand il est là.)
  const def = el('defense'), haut = def && def.getClientRects().length ? Math.round(def.getBoundingClientRect().bottom) + 6 : 50;
  if(z._haut !== haut){ z._haut = haut; z.style.top = haut + 'px'; }
  const B = bilanElectricite(campJoueur), e = el('hElec');
  ecrireTexte(e, B.demande + ' / ' + B.produit);
  if(e) e.classList.toggle('manque', B.arrets > 0 || (B.labo && B.generation < B.acquise));
  if(e){ const t = 'Électricité des bâtiments d’IA et du modèle : ' + B.demande + ' utilisée sur ' + B.produit + ' produite' + (B.arrets ? ' · ' + B.arrets + ' à l’arrêt' : '') + (B.sansLabo ? ' (dont ' + B.sansLabo + ' sans laboratoire)' : ''); if(e.title !== t) e.title = t; }
  ecrireTexte(el('hDon'), Math.floor(C.donnees || 0));
  // Lot IA 2 : modèle en service (« G1 / G2 » en rouge quand il est redescendu faute de courant), sources de données.
  const m = el('hGen'), S = sourcesDonnees(campJoueur);
  ecrireTexte(m, texteModeleBarre(B));
  if(m){ m.classList.toggle('manque', B.generation < B.acquise);
    const t = B.acquise ? 'Modèle en service : ' + nomGeneration(B.generation) + ' · génération acquise : G' + B.acquise + (B.generation < B.acquise ? (B.labo ? ' (électricité insuffisante)' : ' (pas de laboratoire)') : '') : 'Aucun modèle : recherchez la génération 1 au laboratoire d’IA';
    if(m.title !== t) m.title = t; }
  const d = el('hDon');
  if(d){ const t = texteDebitDonnees(B, S); if(d.title !== t) d.title = t; }
}
// Textes de la barre du haut (fonctions pures, lot IA 2).
function texteModeleBarre(B){ return !B.acquise ? '—' : B.generation < B.acquise ? 'G' + B.generation + ' / G' + B.acquise : 'G' + B.acquise; }
function texteDebitDonnees(B, S){
  const f = v => String(Math.round(v*100)/100).replace('.', ',');
  return 'Données : +' + f(B.debit + S.debit) + ' par seconde (bâtiments ' + f(B.debit) + ' · ' + S.pompes + ' pompe' + (S.pompes > 1 ? 's' : '') + ' ' + f(S.pompes*SOURCES_DONNEES.pompe)
    + ' · ' + S.satellites + ' satellite' + (S.satellites > 1 ? 's' : '') + ' ' + f(S.satellites*SOURCES_DONNEES.satellite) + ') ; +' + SOURCES_DONNEES.parUnite + ' par unité ennemie détruite';
}
// Prix d'une génération, pour le bouton (fonction pure).
function texteCoutModele(M){ return M.cout + ' réserves' + (M.donnees ? ' + ' + M.donnees + ' données' : ''); }
function majBarre(){
  majChoixDifficulte();
  const C = camps[campJoueur];
  ecrireTexte(el('hRes'), Math.floor(C.reserves));
  ecrireTexte(el('hPts'), Math.floor(C.points));
  ecrireTexte(el('hPop'), (population[campJoueur] || 0) + ' / ' + popMax);
  majBarreCalcul(C);
  majBandeauCamps();
  ecrireTexte(el('hTemps'), enMinSec(temps));
  for(const P of POUVOIRS[C.faction]){
    const b = el('pv_'+P.cle); if(!b) continue;
    const rc = C.recharges[P.cle] || 0;
    const off = C.points < P.cout || rc > 0;
    if(b.disabled !== off) b.disabled = off;
    ecrireTexte(b.querySelector('.c'), rc > 0 ? 'recharge ' + Math.ceil(rc) + ' s' : P.cout + ' points');
    b.classList.toggle('actif', !!(mode && mode.type === 'pouvoir' && mode.cle === P.cle));
  }
}
// Bandeau des camps (escarmouche) : une ligne par camp, avec sa couleur, sa faction, son équipe et son
// état (en jeu, éliminé, trêve). Reconstruit seulement quand l'un d'eux change.
let signatureBandeau = '';
function construireBandeauCamps(){
  const b = el('bandeauCamps'); if(!b) return;
  signatureBandeau = '';
  b.classList.toggle('cache', !!MISSION || !campsEnJeu().length || !!window.MODE_DEMO);
  majBandeauCamps();
}
function majBandeauCamps(){
  const b = el('bandeauCamps'); if(!b || MISSION || b.classList.contains('cache')) return;
  const ids = campsEnJeu();
  // En ligne : un camp de joueur confié à l'ordinateur (invité parti) change aussi le bandeau (défaut R4). En solo,
  // pseudosEnLigne est vide : signature inchangée.
  const sig = ids.map(id => id + (camps[id].elimine ? 'x' : '') + (pseudosEnLigne[id] && camps[id].ia ? 'o' : '')).join('') + (alliance ? 'T' : '');
  if(sig === signatureBandeau) return;
  signatureBandeau = sig;
  b.innerHTML = ids.map(id => {
    const C = camps[id], moi = id === campJoueur, ami = allies(id, campJoueur);
    const rel = moi ? 'vous' : ami ? (equipeDe(id) === equipeDe(campJoueur) ? 'allié' : 'trêve') : 'ennemi';
    return `<div class="campB${C.elimine ? ' elimine' : ''}" title="${echapper(nomCamp(id) + ' — ' + faction(id).nom + ', équipe ' + equipeDe(id) + (C.ia ? ', ordinateur' : ''))}">` +
      `<span class="pastille" style="background:${echapper(couleurCamp(id) || faction(id).couleur)}"></span>` +
      `<span class="fac">${echapper(faction(id).nom)}</span><span class="eq">${echapper(equipeDe(id))}</span>` +
      (pseudosEnLigne[id] ? `<span class="eq">${echapper(C.ia ? 'ordinateur (' + pseudosEnLigne[id] + ' parti)' : pseudosEnLigne[id])}</span>` : '') +   // en ligne seulement
      `<span class="etat">${C.elimine ? 'éliminé' : rel}</span></div>`;
  }).join('');
}
function construireBarrePouvoirs(){
  const zone = el('pouvoirs'); zone.innerHTML = '';
  if(!pouvoirsActifs[campJoueur]) return;
  for(const P of POUVOIRS[camps[campJoueur].faction]){
    const b = document.createElement('button');
    b.className = 'pouvoir' + (P.super ? ' super' : ''); b.id = 'pv_'+P.cle; b.title = P.desc;
    b.innerHTML = `<b>${P.nom}</b><br><span class="c"></span>`;
    b.onclick = () => {
      if(!P.cible){ ordonner({type:'pouvoir', cle:P.cle}); return; }
      mode = {type:'pouvoir', cle:P.cle}; message('Choisissez la cible (clic gauche). Clic droit pour annuler.');
    };
    zone.appendChild(b);
  }
}
function etatAvion(u){
  switch(u.phase){
    case 'sol': return u.munitions < u.def.munitions ? 'Réarmement (' + Math.ceil(Math.max(0, u.rearmeT)) + ' s)' : 'Stationné, prêt à décoller';
    case 'sortie': return 'Roule vers la piste';
    case 'decollage': return 'Décollage';
    case 'approche': return 'Retour à l’aéroport';
    case 'finale': return 'Atterrissage';
    case 'roulage': case 'rangement': return 'Roule vers sa place';
  }
  if(u.munitions <= 0) return u.base ? 'Retour à l’aéroport' : 'Sans munitions : aucun aéroport libre';
  if(u.cible) return 'Passe d’attaque';
  if(u.ordre) return u.ordre.type === 'rentrer' ? 'Retour à l’aéroport' : u.ordre.type === 'attaqueDeplacement' ? 'Patrouille offensive' : 'En route';
  return 'En attente (cercle)';
}
function etatUnite(u){
  if(u.def.avion) return etatAvion(u);
  if(u.def.ouvrier){
    if(!u.ordre) return 'Disponible';
    if(u.ordre.type === 'construire') return 'Construction';
    if(u.ordre.type === 'reparer') return 'Réparation';
    if(u.ordre.type === 'capturer'){   // extracteur (25 novembre 2026, lot 3)
      const K = u.ordre.bat && u.ordre.bat.capture;
      if(!u.travaille) return 'Capture : en route vers la pompe';
      if(K && K.conteste) return 'Capture : contestée (ouvriers ennemis sur place)';
      return 'Capture' + (K && K.equipe === equipeDe(u.camp) ? ' : ' + Math.ceil(EXTRACTEUR.duree - K.t - 1e-9) + ' s' : '');
    }
    return 'En mouvement';
  }
  if(u.def.collecteur){
    const ch = Math.floor(u.charge || 0) + ' / ' + u.def.capacite;
    if(u.attenteDepot) return 'Chargé (' + ch + ') : aucun dépôt ni QG pour décharger';
    const o = u.ordre;
    if(!o) return u.gare ? 'À l’arrêt (clic droit sur un champ pour reprendre)' : (noeuds.some(n => n.reste > 0) ? 'Reprend la récolte…' : 'Plus aucun champ de minerai');
    if(o.type !== 'recolter') return 'En mouvement (' + ch + ')';
    if(o.retour) return u.travaille ? 'Déchargement (' + ch + ')' : 'Rapporte le minerai (' + ch + ')';
    return u.travaille ? 'Chargement (' + ch + ')' : 'Vers le champ de minerai (' + ch + ')';
  }
  if(u.def.repare){
    const p = u.cibleSoin;
    if(p && !p.mort) return (u.travaille ? (u.def.soigne === 'infanterie' && p.est !== 'batiment' ? 'Soigne : ' : 'Répare : ') : 'Rejoint : ') + p.def.nom;
    return u.ordre ? 'En mouvement' : 'Disponible : soigne seul les alliés proches';
  }
  if(u.cible) return 'Au combat';
  if(u.ordre) return u.ordre.type === 'attaqueDeplacement' ? 'Progression offensive' : 'En mouvement';
  return 'En position';
}
function suffixeCamp(e){
  if(e.camp === campJoueur) return '';
  if(e.camp === 'N') return ' (' + FACTIONS.neutre.nom + ')';
  const coul = !MISSION && couleurCamp(e.camp) ? ', ' + nomCamp(e.camp).toLowerCase() : '';
  return allies(e.camp, campJoueur) ? ' (allié' + coul + ')' : ' (ennemi' + coul + ')';
}
function construirePanneau(){
  const infos = el('infos'), actions = el('actions');
  infos.innerHTML = ''; actions.innerHTML = '';
  if(!selection.length){
    infos.innerHTML = `<h3>${faction(campJoueur).nom}</h3><div class="desc">Sélectionnez une unité ou un bâtiment.<br>
      Clic gauche : sélectionner · Clic droit : ordonner · Glisser : sélection multiple.<br>
      Barre du bas : construire et produire sans rien sélectionner (F1 à F4 : onglets).</div>`;
    return;
  }
  const e = selection[0], mien = e.camp === campJoueur;
  if(selection.length > 1){
    const compte = {};
    for(const s of selection) compte[s.def.nom] = (compte[s.def.nom]||0) + 1;
    infos.innerHTML = `<h3>${selection.length} unités</h3><div class="desc">` +
      Object.entries(compte).map(([n,k]) => `${k} × ${n}`).join('<br>') + '</div>';
  } else if(e.est === 'unite'){
    infos.innerHTML = `${htmlVignette('unite', e.type, factionVignette(e), 'vign')}<h3>${e.def.nom}${suffixeCamp(e)}</h3><div class="desc">${e.def.desc}</div>
      <div class="barrePv"><i id="ipv"></i></div><div class="ligne" id="ipvt"></div>
      <div class="ligne" id="ietat"></div><div class="ligne" id="iaura"></div>`;
  } else if(estGalerie(e)){
    // Galerie de tir (novembre 2026) : points de vie et ligne d'état AVANT la description. En 1280 × 720, la
    // description poussait la ligne d'état (« Fabrication 34 s », « Tir dans 2 s ») sous le bord de la fiche.
    infos.innerHTML = `${htmlVignette('batiment', e.type, factionVignette(e), 'vign')}<h3>${e.def.nom}${suffixeCamp(e)}</h3>
      <div class="barrePv"><i id="ipv"></i></div><div class="ligne" id="ipvt"></div><div class="ligne" id="ietat"></div>
      <div class="desc">${e.def.desc}</div>`;
  } else if(estExtracteur(e)){
    // Extracteur (25 novembre 2026, lot 3) : propriétaire, revenu et capture en cours avant la description (lignes
    // écrites par rafraichirPanneau : ligneProprioExtracteur, ligneRevenuExtracteur, ligneCaptureExtracteur).
    infos.innerHTML = `${htmlVignette('batiment', e.type, factionVignette(e), 'vign')}<h3>${e.def.nom}</h3>
      <div class="barrePv"><i id="ipv"></i></div><div class="ligne" id="ipvt"></div><div class="ligne" id="iproprio"></div>
      <div class="ligne" id="irevenu"></div><div class="ligne" id="ietat"></div><div class="desc">${e.def.desc}</div>`;
  } else if(estImmeuble(e)){
    // Immeuble (28 novembre 2026, lot 4) : propriétaire (#iproprio, même ligne que l'extracteur) et occupants (#ietat :
    // ligneOccupantsImmeuble) avant la description ; une ruine le dit à la place des points de vie.
    infos.innerHTML = `${htmlVignette('batiment', e.type, factionVignette(e), 'vign')}<h3>${e.def.nom}${e.quartier ? ' · ' + echapper(e.quartier) : ''}</h3>
      ${e.ruine ? '' : '<div class="barrePv"><i id="ipv"></i></div><div class="ligne" id="ipvt"></div>'}<div class="ligne" id="iproprio"></div>
      <div class="ligne" id="ietat"></div><div class="desc">${e.ruine ? 'En ruine : un obstacle, pour toute la partie.' : e.def.desc}</div>`;
  } else if(e.def.defense){
    // Défense antimissile (19 novembre 2026) : même ordre que la galerie (états avant la description), plus une
    // ligne pour les chances (#idef). Les deux lignes sont écrites par rafraichirPanneau (ligneEtatDefense).
    infos.innerHTML = `${htmlVignette('batiment', e.type, factionVignette(e), 'vign')}<h3>${e.def.nom}${suffixeCamp(e)}</h3>
      <div class="barrePv"><i id="ipv"></i></div><div class="ligne" id="ipvt"></div><div class="ligne" id="ietat"></div>
      <div class="ligne" id="idef"></div><div class="desc">${e.def.desc}</div>`;
  } else {
    infos.innerHTML = `${htmlVignette('batiment', e.type, factionVignette(e), 'vign')}<h3>${e.def.nom}${suffixeCamp(e)}</h3><div class="desc">${e.def.desc}</div>
      <div class="barrePv"><i id="ipv"></i></div><div class="ligne" id="ipvt"></div><div class="ligne" id="ietat"></div>`;
  }
  if(!mien) return;
  const F = faction(campJoueur);
  const ajouter = (html, titre, fn, extra) => {
    const b = document.createElement('button'); b.className = 'act'; b.innerHTML = html; b.title = titre || '';
    b.onclick = fn; if(extra) extra(b); actions.appendChild(b); return b;
  };
  const unites = selection.filter(s => s.est === 'unite');
  if(unites.length && unites.every(u => u.def.ouvrier)){
    for(const t of batimentsConstructibles(F)){
      // Bâtiments d'IA : seulement dans l'onglet « IA » de la barre de construction. Ajoutés ici, ils faisaient
      // passer le panneau à quatre rangées et cachaient le centre de données sous le pli (1280 × 800).
      if(!t || !BATIMENTS[t] || !autorise('batiments', t) || TYPES_CALCUL.includes(t)) continue;
      const D = BATIMENTS[t];
      ajouter(`${D.nom}<span class="c">${D.cout} réserves</span>`, D.desc + (D.requiert ? ' Nécessite : ' + BATIMENTS[D.requiert].nom + '.' : ''),
        () => { mode = {type:'placer', bat:t}; },
        b => { b.dataset.cout = D.cout; if(D.requiert) b.dataset.requiert = D.requiert;
          // Galerie de tir (une par camp) et défense antimissile (1 batterie, 3 radars) : limites par camp.
          if(D.galerie || D.defense || D.satellite || D.calcul){ b.dataset.limite = t; b.dataset.titre = b.title; } });
    }
  }
  if(unites.length && unites.some(u => (u.def.arme || u.def.repare) && !u.def.ouvrier)){
    ajouter('Attaque-déplacement<span class="c">touche A</span>', 'Les unités avancent et engagent tout ennemi en chemin ; les réparateurs soignent les blessés en route.', () => { mode = {type:'attaque'}; });
  }
  if(unites.length){
    if(unites.every(u => u.def.avion)) ajouter('Retour à l’aéroport<span class="c">touche S</span>', 'Les avions rentrent se poser et attendent sur leur place.', arreter);
    else ajouter('Arrêt<span class="c">touche S</span>', 'Annule les ordres en cours.' + (unites.some(u => u.def.avion) ? ' Les avions rentrent à leur aéroport.' : ''), arreter);
  }
  // Immeuble occupé par le joueur (28 novembre 2026, lot 4) : un bouton fait sortir tout l'escadron (ordre « sortir »).
  if(selection.length === 1 && estImmeuble(e) && !e.ruine && e.occupants.length){
    const id = e.id;
    ajouter('Faire sortir<span class="c">' + e.occupants.length + ' occupant' + (e.occupants.length > 1 ? 's' : '') + '</span>',
      'Tous les occupants sortent ensemble, sans ordre, sur les cases libres autour ; l’immeuble redevient neutre et garde ses dégâts.',
      () => ordonner({type:'sortir', cibleId:id}));
  }
  if(selection.length === 1 && e.est === 'batiment' && !e.enCours){
    const prod = (F.production[e.type] || []).filter(t => autorise('unites', t));
    for(const t of prod){
      const D = UNITES[t];
      ajouter(`${D.nom}<span class="c">${D.cout} réserves</span><span class="n" data-type="${t}"></span>`,
        D.desc + ' Clic droit : retirer de la file.', () => commanderDepuisPanneau(e, t),
        b => { b.dataset.cout = D.cout; b.dataset.unite = t; if(D.avion) b.dataset.avion = '1'; if(D.forme === 'helico') b.dataset.helico = '1';
          // (Relecture du 29 novembre 2026 : un appareil commandé ailleurs depuis cette fiche s'en retire aussi ;
          // sans bâtiment désigné, le moteur prend l'aéroport qui en a le plus en file.)
          b.oncontextmenu = ev => { ev.preventDefault(); ordonner(!e.file.includes(t) && (D.avion || D.forme === 'helico') ? {type:'retirer', unite:t} : {type:'retirer', batId:e.id, unite:t}); }; });
    }
    if(prod.length){
      const f = document.createElement('div'); f.className = 'file'; f.id = 'ifile'; actions.appendChild(f);
    }
    // Galerie de tir terminée (novembre 2026) : deux boutons, grisés avec leur raison en tête de l'infobulle
    // (rafraichirPanneau). Le panneau n'est reconstruit qu'au changement de sélection ou à la fin du
    // chantier : l'état des boutons et la ligne d'état suivent le cycle dans rafraichirPanneau.
    if(estGalerie(e) && galeriesActives()){
      const G = e.def.galerie, id = e.id;
      ajouter(`Fabriquer un missile<span class="c">${G.coutMissile} réserves</span>`,
        'Fabrique un missile (' + G.tempsMissile + ' s, payé à la commande, sans remboursement). ' +
        (G.lanceurs > 1 ? 'Deux lanceurs : deux missiles au plus, prêts ou en fabrication.' : 'Un seul lanceur : un missile au plus, prêt ou en fabrication.') +
        ' La fabrication n’avance que galerie fermée.',
        () => ordonner({type:'fabriquerMissile', id}),
        b => { b.dataset.galFab = '1'; b.dataset.titre = b.title; });
      // Missile lourd (22 novembre 2026, cahier § 12.1 et 12.4) : troisième bouton, entre « Fabriquer un missile » et
      // « Tirer », grisé avec sa raison (empechementFabricationLourd) ; absent hors du lot B (en ligne à cette étape).
      if(G.lourd) ajouter(`Fabriquer un missile lourd<span class="c">${G.lourd.cout} réserves</span>`,
        'Fabrique un missile lourd (' + G.lourd.temps + ' s, payé à la commande, sans remboursement) : ' + G.lourd.degats + ' dégâts, rayon ' + G.lourd.rayon +
        ', vol de ' + G.lourd.vol + ' s en haute altitude (seule la Batterie Zénith peut l’abattre). Il prend toute la galerie : seulement galerie vide, et pas de missile léger avec lui.',
        () => ordonner({type:'fabriquerMissileLourd', id}),
        b => { b.dataset.galLourd = '1'; b.dataset.titre = b.title; });
      ajouter(`Tirer<span class="c">${etiquetteTirGalerie(e)}</span>`,
        'Choisir un point de la carte (vue ou minicarte). La galerie s’ouvre et devient vulnérable pendant ' + nombreFr(CYCLE_GALERIE.duree) +
        ' s ; départ à ' + nombreFr(CYCLE_GALERIE.departs[0]) + ' s, impact ' + CYCLE_GALERIE.vol + ' s plus tard (' + (G.lourd ? G.lourd.vol : 8) + ' s pour un missile lourd). Tout ce que la galerie contient part. L’ordre ne s’annule pas.',
        () => commencerViseeGalerie(id),
        b => { b.dataset.galTir = '1'; b.dataset.titre = b.title; });
    }
    // Batterie Parasol terminée (19 novembre 2026) : un bouton, grisé avec sa raison en tête de l'infobulle
    // (rafraichirPanneau), comme « Fabriquer un missile ».
    // (21 novembre 2026, lot B : de même pour la Batterie Zénith ; fiche complète à l'étape « interface ».)
    if(estBatterie(e) && galeriesActives()){
      const X = e.def.defense, id = e.id;
      ajouter(`Fabriquer une munition<span class="c">${X.coutMunition} réserves</span>`,
        'Fabrique une munition d’interception (' + X.tempsMunition + ' s, payée à la commande, sans remboursement). ' +
        X.stockMax + ' au plus, prêtes ou en fabrication. Une munition par tir d’interception, réussi ou non.',
        () => ordonner({type:'fabriquerMunition', id}),
        b => { b.dataset.paraFab = '1'; b.dataset.titre = b.title; });
    }
    // Lanceur de satellites terminé (décembre 2026) : un bouton, grisé avec sa raison (rafraichirPanneau).
    if(estLanceur(e) && brouillardActif()){
      const X = e.def.satellite, id = e.id;
      ajouter(`Lancer un satellite<span class="c">${X.cout} réserves</span>`,
        'Prépare et lance un satellite (' + X.temps + ' s, payé à la commande, sans remboursement). ' + X.max + ' au plus. ' +
        'Il montre un carré de ' + Math.round(X.zone/TUILE) + ' cases de côté qui descend la carte de haut en bas, puis recommence un peu plus à droite. Perdu si le lanceur est détruit.',
        () => ordonner({type:'lancerSatellite', id}),
        b => { b.dataset.satFab = '1'; b.dataset.titre = b.title; });
    }
    // Laboratoire d'IA terminé (lot IA 2) : un bouton pour la génération suivante, grisé avec sa raison
    // (rafraichirPanneau). La génération acquise entre dans la signature du panneau (majPanneau) : le bouton suit.
    if(e.def.calcul && e.def.calcul.genre === 'laboratoire' && calculActif()){
      const g = Math.min(generationAcquise(e.camp) + 1, MODELES.length - 1), M = MODELES[g], id = e.id;
      ajouter(`Rechercher la génération ${g}<span class="c">${texteCoutModele(M)}</span>`,
        'Modèle de génération ' + g + ' : ' + M.temps + ' s de recherche, laboratoire en service ; payé à la commande, sans remboursement. ' +
        'En service, il prend ' + M.elec + ' d’électricité ; si elle manque, les centres de données s’arrêtent d’abord, puis le modèle redescend d’une génération. ' +
        'Laboratoire détruit : la recherche en cours est perdue, les générations acquises restent.',
        () => ordonner({type:'rechercherModele', id}),
        b => { b.dataset.rechFab = '1'; b.dataset.titre = b.title; });
    }
  }
}
// Lignes de la fiche d'un bâtiment de défense antimissile (fonction pure). proprietaire : le camp qui regarde est
// celui du bâtiment. Batterie : munitions et fabrication pour son camp seulement (rien de privé pour les autres) ;
// radar : son état et le nombre de radars en service du camp (ils se voient sur la carte, qui n'a pas de brouillard).
// Rend {etat, chances} : deux textes.
function ligneEtatDefense(b, proprietaire){
  const X = b.def.defense;
  // (21 novembre 2026, lot B : la Batterie Zénith a la même fiche que la Parasol, avec son barème.)
  if(X.genre === 'parasol' || X.genre === 'zenith'){
    if(!proprietaire || !b.para) return {etat:'Défense antimissile · zone protégée de ' + Math.round(X.zone/TUILE) + ' cases de rayon', chances:''};
    const p = b.para;
    let etat = 'Munitions : ' + p.stock + ' / ' + X.stockMax;
    if(p.fab > 0) etat += ' · fabrication ' + Math.max(1, Math.ceil(p.fabT - 1e-6)) + ' s' + (p.fab > 1 ? ' (+' + (p.fab - 1) + ' en attente)' : '');
    const n = radarsActifs(b.camp), max = BATIMENTS.radar.defense.limite;
    if(X.genre === 'zenith' && n === 0) return {etat, chances:'Chances : ' + Math.round(chancesDepuisRadars(0, 'zenith')) + ' % — aucun radar'};
    return {etat, chances:'Chances : ' + Math.round(chancesDepuisRadars(n, X.genre)) + ' % — ' + n + ' radar' + (n > 1 ? 's' : '') + ' sur ' + max};
  }
  const n = radarsActifs(b.camp);
  const etat = 'En service · radars du camp : ' + n + ' sur ' + X.limite;
  if(!proprietaire) return {etat, chances:''};
  return {etat, chances:batterieDe(b.camp) ? 'Chances de la batterie : ' + Math.round(chancesDepuisRadars(n)) + ' %' : 'Aucune Batterie Parasol en service.'};
}
// ---------- Galerie de tir : fiche et visée (novembre 2026) ----------
// Ligne d'état de la fiche (fonction pure). proprietaire : le camp qui regarde est celui de la galerie ;
// sinon, seul ce qui se voit de l'extérieur (fermée ou ouverte), sans les missiles en stock.
function ligneEtatGalerie(b, proprietaire){
  const g = b.gal, G = b.def.galerie, C = CYCLE_GALERIE;
  if(!g) return '';
  if(g.t0 === null){
    if(!proprietaire) return 'Fermée — intouchable';
    // Missile lourd (21 novembre 2026) : prêt, ou en fabrication (même compte à rebours fabT).
    if(g.lourd > 0) return 'Fermée — missile lourd prêt';
    if(g.fabLourd > 0) return 'Fermée — missile lourd : fabrication ' + Math.max(1, Math.ceil(g.fabT - 1e-6)) + ' s';
    if(g.stock === 0 && g.fab === 0) return 'Fermée — aucun missile (à fabriquer)';
    const s = g.stock > 1 ? 's' : '';
    const parts = [];
    if(g.stock > 0) parts.push(g.stock + ' missile' + s + ' prêt' + s + (G.lanceurs > 1 ? ' sur ' + G.lanceurs : ''));
    // (1e-6 : la somme des pas de 1/30 s laisse un reste d'arrondi qui ferait afficher une seconde de trop)
    if(g.fab > 0) parts.push('Fabrication ' + Math.max(1, Math.ceil(g.fabT - 1e-6)) + ' s' + (g.fab > 1 ? ' (+' + (g.fab - 1) + ' en attente)' : ''));
    return 'Fermée — ' + parts.join(' · ');
  }
  if(!proprietaire) return 'Ouverte — vulnérable !';
  const t = b.galT !== null && b.galT !== undefined ? b.galT : temps - g.t0;
  const impact = g.n > 0 ? C.departs[g.n - 1] + armeDuCycle(b).vol : 0;   // dernier impact du cycle (vol de 8 s pour un lourd)
  let phase;
  if(t < C.ouverture) phase = 'Ouverture…';
  else if(g.tires < g.n) phase = 'Tir dans ' + Math.max(1, Math.ceil(C.departs[g.tires] - t - 1e-6)) + ' s';
  else if(t < impact) phase = 'Impact dans ' + Math.max(1, Math.ceil(impact - t - 1e-6)) + ' s';
  else if(t < C.rentree) phase = 'Repli…';
  else phase = 'Fermeture…';
  // (22 novembre 2026, lot B : un cycle lourd le dit, la fiche ayant perdu la ligne « missile lourd prêt ».)
  return (g.cycleLourd === true ? 'Lourd : ' : '') + phase + ' (vulnérable)';
}
// Étiquette du bouton « Tirer » (fonction pure, 22 novembre 2026) : les dégâts de ce qui partira. Galerie vide ou
// légers : comme avant (« 2 × 900 dégâts », « 1700 dégâts ») ; missile lourd prêt : « lourd, 2500 dégâts ».
// (Chiffres d'exemple mis à jour le 1er décembre 2026, lot règles, règle 3 : ils sont lus dans la table.)
function etiquetteTirGalerie(b){
  const G = b.def.galerie;
  if(b.gal && b.gal.lourd > 0 && G.lourd) return 'lourd, ' + G.lourd.degats + ' dégâts';
  return (G.lanceurs > 1 ? G.lanceurs + ' × ' : '') + G.degats + ' dégâts';
}
// Bouton « Tirer » : passe en visée (curseur en croix, cercle au sol, clic gauche sur la vue ou la minicarte).
// Rien n'est payé ni engagé avant le clic qui valide ; clic droit ou Échap : annuler.
function commencerViseeGalerie(id){
  const b = entiteParId(id);
  const motif = b ? empechementTirGalerie(b, b.x, b.y) : 'Galerie introuvable.';
  if(motif){ message(motif, 'alerte'); return; }
  mode = {type:'galerie', id};
  message('Choisissez la cible (clic gauche, sur la vue ou la minicarte). Clic droit ou Échap pour annuler.');
}
// Clic qui valide la visée (vue 3D ou minicarte) : un ordre tirGalerie. Visée terminée si l'ordre passe, ou
// s'il est refusé pour une autre raison que le point visé (galerie détruite, tir déjà en cours…).
function tirerGalerieVers(x, y){
  const p = pointOrdre(x, y);
  if(!p || !mode || mode.type !== 'galerie') return;
  const res = ordonner({type:'tirGalerie', id:mode.id, x:p.x, y:p.y});
  if(res.ok || res.code !== 'coordonnees') mode = null;
}
// Galerie visée encore utilisable par le joueur local ? Sinon la visée s'arrête d'elle-même : galerie
// détruite, ou qui n'est plus sélectionnée (le bouton « Tirer » n'est plus à l'écran : un clic destiné à
// d'autres unités ne doit pas déclencher un tir payé et irréversible).
function galerieViseeValide(){
  const b = mode && mode.type === 'galerie' ? entiteParId(mode.id) : null;
  return !!(b && !b.mort && estGalerie(b) && b.camp === campLocal() && selection.includes(b));
}
function rafraichirPanneau(){
  const e = selection[0];
  if(e && selection.length === 1){
    const k = e.pv/e.pvMax, b = el('ipv');
    if(b){
      const w = (k*100)+'%', c = k > .6 ? '#6fd67c' : k > .3 ? '#e8c34a' : '#ef5a43';
      if(b._w !== w){ b._w = w; b.style.width = w; }
      if(b._c !== c){ b._c = c; b.style.background = c; }
    }
    const t = el('ipvt'); if(t) ecrireTexte(t, 'Points de vie : ' + Math.ceil(e.pv) + ' / ' + e.pvMax + (e.rang ? ' · ' + (e.rang === 1 ? 'Vétéran' : 'Élite') : ''));
    const s = el('ietat');
    if(s){
      if(e.est === 'unite') ecrireTexte(s, 'État : ' + etatUnite(e));
      else if(e.enCours) ecrireTexte(s, 'En construction : ' + Math.floor(e.progres*100) + ' %');
      else if(estGalerie(e)) ecrireTexte(s, 'État : ' + ligneEtatGalerie(e, e.camp === campJoueur));   // galerie de tir (novembre 2026)
      else if(estExtracteur(e)) ecrireTexte(s, ligneCaptureExtracteur(e));                              // extracteur (25 novembre 2026)
      else if(estImmeuble(e)) ecrireTexte(s, ligneOccupantsImmeuble(e));                                // immeuble (28 novembre 2026)
      else if(e.def.satellite) ecrireTexte(s, ligneEtatLanceur(e, e.camp === campJoueur));               // lanceur de satellites (décembre 2026)
      else if(estCalcul(e)) ecrireTexte(s, ligneEtatCalcul(e, e.camp === campJoueur));                  // bâtiments d'IA (9 décembre 2026)
      else if(e.def.defense) ecrireTexte(s, ligneEtatDefense(e, e.camp === campJoueur).etat);         // défense antimissile (19 novembre 2026)
      else if(e.def.arme) ecrireTexte(s, (e.cible ? 'Engage une cible' : 'En veille') + ' · portée ' + e.def.portee);
      else if(e.file.length) ecrireTexte(s, e.bloque ? (e.blocage === 'places' ? 'Production suspendue : aucune place libre' : 'Production suspendue : effectif maximal atteint')
        : 'Production : ' + UNITES[e.file[0]].nom + ' (' + Math.floor(e.prodT/UNITES[e.file[0]].temps*100) + ' %)');
      else if(e.def.aeroport) ecrireTexte(s, 'Avions : ' + avionsDe(e).length + ' / ' + PLACES_AEROPORT.length + ' · hélicoptères : ' + helicosDe(e) + ' / ' + HELICOS_PAR_AEROPORT);
      else ecrireTexte(s, (e.def.neutre ? 'Installation civile' : 'Inactif') + (BATIMENTS[e.type].depot ? ' · reçoit les réserves' : ''));
    }
    const a = el('iaura');
    if(a && e.def.avion) ecrireTexte(a, 'Munitions : ' + Math.max(0, e.munitions) + ' / ' + e.def.munitions);   // les avions n'ont pas d'aura
    else if(a) ecrireTexte(a, e.camp === campJoueur && !e.def.ouvrier && e.def.arme ? (e.dansAura ? faction(campJoueur).auraTexte : 'Hors de portée du ' + (camps[campJoueur].faction === 'halden' ? 'réseau de relais.' : 'ravitaillement.')) : '');
    const f = el('ifile');
    if(f) ecrireTexte(f, e.file.length ? 'File : ' + e.file.map(t => UNITES[t].nom).join(', ') : 'File vide · clic droit sur la carte : point de ralliement');
    const d = el('idef');   // défense antimissile (19 novembre 2026) : n'existe que sur sa fiche
    if(d) ecrireTexte(d, e.enCours || !e.def.defense ? '' : ligneEtatDefense(e, e.camp === campJoueur).chances);
    const ip = el('iproprio'), ir = el('irevenu');   // extracteur (25 novembre 2026) : n'existent que sur sa fiche
    if(ip) ecrireTexte(ip, ligneProprioExtracteur(e, campJoueur));
    if(ir) ecrireTexte(ir, ligneRevenuExtracteur(e, campJoueur));
  }
  for(const b of el('actions').querySelectorAll('button.act')){
    if(b.dataset.cout){
      const manque = b.dataset.requiert && !ents.some(x => x.camp === campJoueur && x.type === b.dataset.requiert && !x.enCours);
      // Galerie de tir (novembre 2026), défense antimissile (19 novembre 2026) : grisé quand la limite par camp est
      // atteinte (chantiers compris), raison en tête de l'infobulle.
      const limite = b.dataset.limite ? empechementLimite(campJoueur, b.dataset.limite) : null;
      const off = camps[campJoueur].reserves < +b.dataset.cout || !!manque || !!limite;
      if(b.disabled !== off) b.disabled = off;
      if(b.dataset.limite){ const titre = limite ? limite + ' ' + b.dataset.titre : b.dataset.titre; if(b.title !== titre) b.title = titre; }
      // Avion : grisé quand les trois places de l'aéroport sont prises (avions + file). Classe plutôt
      // que « disabled » : le clic droit doit rester possible pour retirer un avion de la file.
      // (29 novembre 2026, lot « confort » : seulement si aucun autre aéroport du camp n'a de place, voir
      // aeroportDeRechange ; avant, deux aéroports ne donnaient que trois avions depuis cette fiche.)
      if((b.dataset.avion || b.dataset.helico) && e && e.def.aeroport) b.classList.toggle('grise', placeAeroportPrise(e, b.dataset.unite) && !aeroportDeRechange(e, b.dataset.unite));
    }
    // Galerie de tir (novembre 2026) : boutons « Fabriquer un missile » et « Tirer », grisés avec leur raison.
    if((b.dataset.galFab || b.dataset.galTir || b.dataset.galLourd) && e && estGalerie(e)){
      const raison = b.dataset.galFab ? empechementFabrication(e) : b.dataset.galLourd ? empechementFabricationLourd(e) : empechementTirGalerie(e, e.x, e.y);
      // « Tirer » : l'étiquette dit ce qui partira (22 novembre 2026, lot B : légers ou lourd).
      if(b.dataset.galTir){ const c = b.querySelector('.c'), t = etiquetteTirGalerie(e); if(c && c.textContent !== t) c.textContent = t; }
      if(b.disabled !== !!raison) b.disabled = !!raison;
      const titre = raison ? raison + ' ' + b.dataset.titre : b.dataset.titre;
      if(b.title !== titre) b.title = titre;
      if(b.dataset.galTir) b.classList.toggle('actif', !!(mode && mode.type === 'galerie' && mode.id === e.id));
    }
    // Batterie Parasol (19 novembre 2026) : « Fabriquer une munition », grisé avec sa raison.
    if(b.dataset.paraFab && e && estBatterie(e)){
      const raison = empechementMunition(e);
      if(b.disabled !== !!raison) b.disabled = !!raison;
      const titre = raison ? raison + ' ' + b.dataset.titre : b.dataset.titre;
      if(b.title !== titre) b.title = titre;
    }
    // Laboratoire d'IA (lot IA 2) : « Rechercher la génération N », grisé avec sa raison.
    if(b.dataset.rechFab && e && e.def.calcul){
      const raison = empechementRecherche(e);
      if(b.disabled !== !!raison) b.disabled = !!raison;
      const titre = raison ? raison + ' ' + b.dataset.titre : b.dataset.titre;
      if(b.title !== titre) b.title = titre;
    }
    // Lanceur de satellites (décembre 2026) : « Lancer un satellite », grisé avec sa raison.
    if(b.dataset.satFab && e && estLanceur(e)){
      const raison = empechementSatellite(e);
      if(b.disabled !== !!raison) b.disabled = !!raison;
      const titre = raison ? raison + ' ' + b.dataset.titre : b.dataset.titre;
      if(b.title !== titre) b.title = titre;
    }
    const n = b.querySelector('.n');
    if(n && e) { let k = 0; for(const t of e.file) if(t === n.dataset.type) k++; ecrireTexte(n, k ? k : ''); }
  }
}
// Aéroport plein, autre aéroport libre (29 novembre 2026, lot « confort », demande du propriétaire : « construire
// autant d'avions qu'il n'y a de places disponibles (avec plusieurs aéroports) »). Le moteur comptait déjà par
// aéroport ; c'est la fiche de l'aéroport sélectionné qui grisait son bouton dès que CET aéroport était plein, et le
// clic était refusé. Désormais le bouton reste utilisable tant qu'un autre aéroport fini du camp a une place et une
// file non pleine : l'appareil y est commandé, et un message le dit. Fonctions pures ; un ordre qui désigne un
// aéroport plein reste refusé par le moteur (validerOrdre, inchangé).
function placeAeroportPrise(b, typeU){
  const D = UNITES[typeU];
  return !!D && (D.avion ? aeroportPlein(b) : D.forme === 'helico' ? helicosPlein(b) : false);
}
// Autre aéroport du même camp où commander ce type quand b n'a plus de place (le moins chargé) ; null si b a
// encore une place, ou si aucun autre n'en a.
// (Relecture du 29 novembre 2026 : aussi quand la file de b est pleine, cinq commandes, pour un avion ou un hélicoptère.)
function aeroportDeRechange(b, typeU){
  const D = UNITES[typeU], aerien = !!D && (!!D.avion || D.forme === 'helico');
  if(!b || !aerien || !(placeAeroportPrise(b, typeU) || b.file.length >= 5)) return null;
  let best = null;
  for(const p of producteursDe(typeU, b.camp)) if(p !== b && p.file.length < 5 && !placeAeroportPrise(p, typeU) && (!best || p.file.length < best.file.length)) best = p;
  return best;
}
// Clic sur un bouton de production de la fiche du bâtiment b.
function commanderDepuisPanneau(b, typeU){
  const autre = aeroportDeRechange(b, typeU);
  if(!autre) return ordonner({type:'produire', batId:b.id, unite:typeU});
  const res = ordonner({type:'produire', batId:autre.id, unite:typeU});
  if(res.ok) message(UNITES[typeU].nom + ' : cet aéroport est plein, commande passée à un autre aéroport.', 'info');
  return res;
}
// Lignes de la fiche d'un extracteur (25 novembre 2026, lot 3 ; fonctions pures). vue : camp qui regarde.
function ligneProprioExtracteur(e, vue){
  if(e.camp === 'N') return 'Propriétaire : neutre';
  if(e.camp === vue) return 'Propriétaire : vous';
  return 'Propriétaire : ' + nomCamp(e.camp) + ' (' + faction(e.camp).nom + (allies(e.camp, vue) ? ', allié' : ', ennemi') + ')';
}
function ligneRevenuExtracteur(e, vue){
  const t = EXTRACTEUR.revenu + ' réserves toutes les ' + EXTRACTEUR.periode + ' s';
  if(e.camp === 'N') return 'Revenu : ' + t + ' pour qui le capture';
  return 'Revenu : ' + t + (e.camp === vue ? ' · prochain versement dans ' + Math.max(0, Math.ceil(EXTRACTEUR.periode - (e.revenuT || 0) - 1e-9)) + ' s' : '');
}
function ligneCaptureExtracteur(e){
  if(!pointVuLocal(e.x, e.y, e.rayon)) return 'Hors de vue : on ne sait pas si quelqu’un le capture';   // brouillard
  const K = e.capture;
  if(!K) return e.camp === 'N' ? 'Aucune capture en cours · un ouvrier le capture par clic droit' : 'Aucune capture en cours';
  if(K.conteste) return 'Capture contestée : ouvriers de deux équipes ennemies sur place';
  return 'Capture en cours : ' + Math.ceil(EXTRACTEUR.duree - K.t - 1e-9) + ' s (' + nomCamp(K.camp) + ')';
}
function majPanneau(){
  // (Extracteur, 25 novembre 2026 : son camp entre dans la signature, la fiche est refaite quand il change de main.)
  // (Immeuble, 28 novembre 2026, lot 4 : son camp, le nombre d'occupants et la ruine aussi.)
  const sig = selection.map(e => e.id + (e.enCours ? 'c' : '') + (e.def.extracteur ? e.camp : '') + (e.def.immeuble ? e.camp + e.occupants.length + (e.ruine ? 'r' : '') : '')
    + (e.def.calcul && e.def.calcul.genre === 'laboratoire' ? 'g' + generationAcquise(e.camp) : '')).join(',');   // (laboratoire, lot IA 2 : le bouton nomme la génération suivante)
  if(sig !== signaturePanneau){ signaturePanneau = sig; construirePanneau(); }
  if(mode && mode.type === 'galerie' && !galerieViseeValide()) mode = null;   // galerie détruite pendant la visée
  const curseurMini = mode && mode.type === 'galerie' ? 'crosshair' : '';      // la minicarte vise aussi
  if(miniCv.style.cursor !== curseurMini) miniCv.style.cursor = curseurMini;
  rafraichirPanneau();
}
// ---------- Barre de construction (en bas à droite, toujours visible en jeu) ----------
// Quatre onglets ; chaque bouton commande sans rien sélectionner : un bâtiment passe en placement (le
// fantôme habituel) et l'ouvrier libre le plus proche s'en charge ; une unité est mise en file dans le
// bâtiment producteur le moins chargé (clic droit : retirée de la file, réserves rendues). Un bouton
// grisé (classe « grise », pour garder le clic droit) donne sa raison au survol et au clic.
// Tout passe par autorise() : en mission, ce qui est interdit n'apparaît pas.
const ONGLETS_FAB = [{cle:'batiments', nom:'Bâtiments', touche:'F1'}, {cle:'infanterie', nom:'Infanterie', touche:'F2'},
  {cle:'vehicules', nom:'Véhicules', touche:'F3'}, {cle:'avions', nom:'Aviation', touche:'F4'},
  // Bâtiments d'IA (9 décembre 2026, lot 1) : cinquième onglet, seulement l'option cochée (option:true). Sans touche :
  // F5 recharge la page dans le navigateur (choix fait sans le propriétaire, à valider).
  {cle:'calcul', nom:'IA', touche:'', option:true}];
// Onglets montrés : les quatre d'avant, plus « IA » quand l'option « Bâtiments d'IA » est en vigueur.
function ongletsFabVisibles(){ return ONGLETS_FAB.filter(o => !o.option || calculActif()); }
// ---------- Vignettes (images des modèles 3D, module facultatif r3d-vignettes.js) ----------
// R3D.Vignettes.image(genre, type, faction) : URL de données, ou null tant que l'image n'est pas prête.
// En attendant (ou sans le module), un pictogramme neutre. L'événement window « vignettes » signale de
// nouvelles images : majVignettes() complète alors toutes les <img data-vg> de la page.
const PICTOS = {
  batiment:'data:image/svg+xml,' + encodeURIComponent('<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 48"><g fill="none" stroke="#9aa3a8" stroke-width="2.5" stroke-linejoin="round"><path d="M10 40V22l14-8 14 8v18z"/><path d="M38 40V28h16v12z"/><path d="M6 40h52"/><path d="M20 40v-9h8v9"/></g></svg>'),
  unite:'data:image/svg+xml,' + encodeURIComponent('<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 48"><g fill="none" stroke="#9aa3a8" stroke-width="2.5" stroke-linejoin="round"><path d="M10 34h44l-5-9H15z"/><path d="M22 25l4-7h12l4 7"/><path d="M32 21h20"/><circle cx="18" cy="37" r="4"/><circle cx="32" cy="37" r="4"/><circle cx="46" cy="37" r="4"/></g></svg>'),
};
let vignettesInit = false;
function vignette(genre, type, fac){
  try {
    if(!window.R3D || !R3D.Vignettes || typeof R3D.Vignettes.image !== 'function') return null;
    if(!vignettesInit && typeof R3D.Vignettes.init === 'function'){ vignettesInit = true; R3D.Vignettes.init(); }
    return R3D.Vignettes.image(genre, type, fac) || null;
  } catch(err){ return null; }
}
// Balise <img> d'une vignette (pictogramme tant que l'image n'est pas prête).
function htmlVignette(genre, type, fac, classe){
  const src = vignette(genre, type, fac);
  return `<img class="${classe || ''}${src ? '' : ' picto'}" alt="" data-vg="${genre}|${type}|${fac || ''}" src="${src || PICTOS[genre] || PICTOS.unite}">`;
}
function majVignettes(){
  for(const img of document.querySelectorAll('img.picto[data-vg]')){
    const [g, t, f] = img.dataset.vg.split('|');
    const src = vignette(g, t, f || null);
    if(src){ img.src = src; img.classList.remove('picto'); }
  }
}
addEventListener('vignettes', majVignettes);
function factionVignette(e){
  const f = camps[e.camp] && camps[e.camp].faction;
  return f === 'halden' || f === 'karsk' ? f : 'halden';
}
let ongletFab = 'batiments', signatureFab = '';
function elementsOnglet(cle){
  const F = faction(campJoueur), liste = [];
  // (9 décembre 2026 : les bâtiments d'IA vont dans l'onglet « IA », pas dans l'onglet Bâtiments.)
  if(cle === 'batiments' || cle === 'calcul'){
    for(const t of batimentsConstructibles(F))
      if(t && BATIMENTS[t] && autorise('batiments', t) && (cle === 'calcul') === TYPES_CALCUL.includes(t)) liste.push({genre:'batiment', type:t});
    return liste;
  }
  const prendre = (bat, filtre) => { for(const t of F.production[bat] || []) if(UNITES[t] && filtre(UNITES[t]) && autorise('unites', t)) liste.push({genre:'unite', type:t, producteur:bat}); };
  if(cle === 'infanterie'){ prendre('qg', D => D.ouvrier); prendre('caserne', () => true); }
  else if(cle === 'vehicules'){ prendre('qg', D => D.collecteur); prendre('usine', () => true); }
  else prendre('aeroport', () => true);
  return liste;
}
// (producteursDe(type, camp) : section 11 bis.)
// État d'un bouton : raison du grisé (null s'il est utilisable), nombre en file ou en chantier, avancement.
function etatFab(it){
  const C = camps[campJoueur];
  if(it.genre === 'batiment'){
    const D = BATIMENTS[it.type];
    const chantiers = ents.filter(b => b.est === 'batiment' && b.camp === campJoueur && !b.mort && b.type === it.type && b.enCours);
    const progres = chantiers.reduce((m, b) => Math.max(m, b.progres), 0);
    let raison = null;
    if(D.requiert && !ents.some(b => b.camp === campJoueur && b.type === D.requiert && !b.enCours && !b.mort)) raison = 'Nécessite : ' + BATIMENTS[D.requiert].nom + '.';
    else if(empechementLimite(campJoueur, it.type)) raison = empechementLimite(campJoueur, it.type);   // galerie, défense antimissile : limites par camp
    else if(C.reserves < D.cout) raison = 'Réserves insuffisantes (' + D.cout + ' nécessaires).';
    return {raison, n:chantiers.length, progres: chantiers.length ? progres : 0};
  }
  const D = UNITES[it.type], prods = producteursDe(it.type);
  let n = 0, progres = 0;
  for(const b of prods){
    n += b.file.filter(t => t === it.type).length;
    if(b.file[0] === it.type) progres = Math.max(progres, b.prodT / D.temps);
  }
  let raison = null;
  if(!prods.length) raison = 'Nécessite : ' + BATIMENTS[it.producteur].nom + '.';
  else if(D.avion && prods.every(aeroportPlein)) raison = 'Aéroport plein : trois avions au plus par aéroport (avions présents et commandés).';
  else if(D.forme === 'helico' && prods.every(helicosPlein)) raison = 'Quatre hélicoptères au plus par aéroport (présents et commandés).';
  else if(prods.every(b => b.file.length >= 5)) raison = 'Files de production pleines.';
  else if(C.reserves < D.cout) raison = 'Réserves insuffisantes (' + D.cout + ' nécessaires).';
  return {raison, n, progres};
}
// Ouvrier qui prendra le chantier : le plus proche des libres (sans ordre, ou qui répare / se déplace),
// sinon le plus proche de tous. null s'il n'y en a aucun.
function ouvrierPour(x, y, camp){
  camp = camp || campJoueur;
  const ouvriers = ents.filter(u => u.est === 'unite' && u.camp === camp && !u.mort && u.def.ouvrier);
  const libres = ouvriers.filter(u => !u.ordre || u.ordre.type === 'reparer' || u.ordre.type === 'aller');
  const proche = l => { let best = null, bd = Infinity; for(const u of l){ const d = Math.hypot(u.x - x, u.y - y); if(d < bd){ bd = d; best = u; } } return best; };
  return proche(libres) || proche(ouvriers);
}
function clicFab(it){
  const et = etatFab(it);
  if(et.raison){ message(et.raison, 'alerte'); return; }
  if(it.genre === 'batiment'){
    if(!ents.some(u => u.est === 'unite' && u.camp === campJoueur && !u.mort && u.def.ouvrier)){
      message('Aucun ouvrier pour construire : formez-en un au QG (onglet Infanterie).', 'alerte'); return;
    }
    mode = {type:'placer', bat:it.type, barre:true};
    message('Placez le bâtiment (clic gauche). Clic droit ou Échap : annuler. Maj : en placer plusieurs.');
    return;
  }
  // Sans bâtiment désigné : l'exécution choisit le producteur le moins chargé (voir validerOrdre).
  ordonner({type:'produire', unite:it.type});
}
function retirerFab(it){
  if(it.genre !== 'unite') return;
  // Sans bâtiment désigné : le producteur qui en a le plus en file perd sa dernière commande (réserves rendues).
  ordonner({type:'retirer', unite:it.type});
}
function choisirOngletFab(cle){ if(ongletsFabVisibles().some(o => o.cle === cle)){ ongletFab = cle; signatureFab = ''; autoriserVignettesOnglet(cle); } }
// Fluidité (v24) : en pleine partie, les vignettes ne sont plus produites, sauf celles qui manquent dans
// l'onglet que le joueur vient d'ouvrir (une image au plus toutes les 3 s, voir r3d-vignettes.js).
function autoriserVignettesOnglet(cle){
  try {
    if(!enJeu || !camps[campJoueur] || !window.R3D || !R3D.Vignettes || typeof R3D.Vignettes.autoriser !== 'function') return;
    const fac = camps[campJoueur].faction === 'karsk' ? 'karsk' : 'halden';
    R3D.Vignettes.autoriser(elementsOnglet(cle).map(it => it.genre + '|' + it.type + '|' + fac));
  } catch(err){ /* sans vignettes, les pictogrammes restent */ }
}
function construireFabrique(items){
  const tabs = el('ongletsFab'), zone = el('boutonsFab');
  if(!tabs || !zone) return;
  tabs.innerHTML = ''; zone.innerHTML = '';
  // Plus de 8 boutons (onglet Bâtiments, option « Galeries de tir » cochée : Halden 10, Karsk 9) : grille de
  // 5 colonnes (classe « cinq », front-de-sel.html). Jusqu'à 8, la classe est absente : affichage d'avant.
  zone.classList.toggle('cinq', items.length > 8);
  // Plus de 10 (22 novembre 2026, lot B : Batterie Zénith, Halden 11) : 6 colonnes (classe « six » en plus).
  zone.classList.toggle('six', items.length > 10);
  for(const o of ongletsFabVisibles()){
    const b = document.createElement('button');
    b.className = 'onglet' + (o.cle === ongletFab ? ' actif' : ''); b.innerHTML = echapper(o.nom) + (o.touche ? '<span class="tch">' + o.touche + '</span>' : '');
    b.title = o.cle === 'calcul' ? 'Bâtiments d’IA' : o.nom + ' (' + o.touche + ')';
    b.onclick = () => choisirOngletFab(o.cle);
    tabs.appendChild(b);
  }
  cacherInfobulle();
  if(!items.length){
    const v = document.createElement('div'); v.className = 'vide';
    v.textContent = MISSION ? 'Rien de disponible dans cet onglet pour cette mission.' : 'Rien de disponible dans cet onglet.';
    zone.appendChild(v); return;
  }
  const fac = camps[campJoueur].faction;
  for(const it of items){
    const D = it.genre === 'batiment' ? BATIMENTS[it.type] : UNITES[it.type];
    const b = document.createElement('button');
    b.className = 'fab'; b.dataset.type = it.type;
    b.innerHTML = htmlVignette(it.genre, it.type, fac) +
      `<span class="nom">${echapper(D.nom)}</span><span class="c">${D.cout}</span><span class="n"></span><i class="prog"><b></b></i>`;
    b.onclick = () => clicFab(it);
    b.oncontextmenu = ev => { ev.preventDefault(); retirerFab(it); };
    b.onmouseenter = () => montrerInfobulle(b);
    b.onmouseleave = cacherInfobulle;
    b._item = it;
    zone.appendChild(b);
  }
}
// ---------- Infobulle de la barre de construction ----------
// Image, nom, prix, durée, bâtiment requis, points de vie, portée, cibles (sol, air), puis la
// description ; en tête, la raison d'un bouton grisé. Rafraîchie par majFabrique tant qu'elle est visible.
let infobulleBouton = null, signatureInfobulle = '';
function ciblesTexte(D){
  if(D.repare) return D.soigne === 'infanterie' ? 'aucune (soigne l’infanterie, répare les bâtiments)' : 'aucune (répare véhicules, hélicoptères, bâtiments)';
  if(!D.arme) return 'aucune (sans arme)';
  const air = D.air ? (D.pasAvion ? 'air (sauf avions)' : 'air') : null;
  return [D.sol ? 'sol' : null, air].filter(Boolean).join(' et ') || 'aucune';
}
function contenuInfobulle(it, raison){
  const bat = it.genre === 'batiment', D = bat ? BATIMENTS[it.type] : UNITES[it.type];
  const requis = bat ? (D.requiert ? BATIMENTS[D.requiert].nom : 'aucun') : BATIMENTS[it.producteur].nom;
  const lignes = [['Durée', D.temps + ' s'], [bat ? 'Requiert' : 'Produit par', requis], ['Points de vie', D.pv]];
  if(bat) lignes.push(['Taille', D.taille + ' × ' + D.taille + ' cases']);
  if(D.arme || D.repare) lignes.push(['Portée', D.arme ? D.portee + (D.porteeMin ? ' (pas sous ' + D.porteeMin + ')' : '') : 'contact']);
  if(bat && D.galerie){
    // Galerie de tir (novembre 2026) : l'arme est le missile, fabriqué à part (pas de champ « arme »).
    const G = D.galerie;
    lignes.push(['Portée', 'toute la carte'], ['Missile', G.coutMissile + ' réserves, ' + G.tempsMissile + ' s' + (G.lanceurs > 1 ? ' (chacun)' : '')],
      ['Salve', (G.lanceurs > 1 ? G.lanceurs + ' × ' : '') + G.degats + ' dégâts, rayon ' + G.rayon + (G.dispersion ? ', dispersion ' + G.dispersion : '')],
      ['Fermée', 'intouchable'], ['Limite', '1 par camp']);
  } else if(bat && D.defense){
    // Défense antimissile (19 novembre 2026) : ni arme ni portée ordinaires.
    const X = D.defense;
    // (21 novembre 2026, lot B : la Batterie Zénith, même présentation, son barème et sa cible.)
    if(X.genre === 'parasol' || X.genre === 'zenith') lignes.push(['Cibles', X.genre === 'zenith' ? 'missile lourd seulement' : 'missiles de galerie seulement'],
      ['Zone protégée', 'rayon de ' + Math.round(X.zone/TUILE) + ' cases (cercle en pointillés)'],
      ['Munition', X.coutMunition + ' réserves, ' + X.tempsMunition + ' s (' + X.stockMax + ' au plus)'],
      ['Chances', Math.round(chancesDepuisRadars(0, X.genre)) + ' % sans radar, ' + Math.round(chancesDepuisRadars(3, X.genre)) + ' % avec trois']);
    else lignes.push(['Effet', 'chances d’interception : ' + [0, 1, 2, 3].map(n => Math.round(chancesDepuisRadars(n)) + ' %').join(' → ') + ' (0 à 3 radars)'], ['Portée', 'tout le camp']);
    lignes.push(['Limite', X.limite + ' par camp']);
  } else if(bat && D.satellite){
    // Lanceur de satellites (décembre 2026) : ni arme ni portée.
    const X = D.satellite;
    lignes.push(['Satellite', X.cout + ' réserves, ' + X.temps + ' s (' + X.max + ' au plus)'],
      ['Zone vue', 'carré de ' + Math.round(X.zone/TUILE) + ' cases de côté, qui balaie la carte'], ['Limite', X.limite + ' par camp']);
  } else if(bat && D.calcul){
    // Bâtiments d'IA (9 décembre 2026) : électricité et données, ni arme ni portée.
    const X = D.calcul;
    if(X.genre === 'centrale') lignes.push(['Électricité', '+' + X.production + ', et +' + X.bonusEau + ' à ' + CALCUL.eauCases + ' cases de l’eau au plus'], ['Limite', 'aucune']);
    else lignes.push(['Électricité', '−' + X.besoin + ' (en service)'], ['Données', String(X.donnees).replace('.', ',') + ' par seconde'],
      ['À l’arrêt', X.genre === 'centre' ? 'le premier si le courant manque' : 'après les centres de données'], ['Limite', X.limite + ' par camp']);
    if(X.genre === 'laboratoire') lignes.push(['Modèles', 'générations 1 à 3, recherchées ici (−' + MODELES.slice(1).map(M => M.elec).join(', −') + ' d’électricité)']);
  } else lignes.push(['Cibles', ciblesTexte(D)]);
  if(D.forme === 'helico') lignes.push(['Limite', HELICOS_PAR_AEROPORT + ' par aéroport']);
  if(D.avion) lignes.push(['Limite', PLACES_AEROPORT.length + ' avions par aéroport']);
  return htmlVignette(it.genre, it.type, camps[campJoueur].faction) +
    `<div class="corps"><h4>${echapper(D.nom)}<span class="prix">${D.cout} réserves</span></h4>` +
    (raison ? `<div class="raison">${echapper(raison)}</div>` : '') +
    `<div class="carac">${lignes.map(([k, v]) => `<span>${k}</span><b>${echapper(v)}</b>`).join('')}</div>` +
    `<div class="desc">${echapper(D.desc)}</div>` +
    `<div class="aide">${bat ? 'Clic : placer le bâtiment ; l’ouvrier libre le plus proche le construit.' : 'Clic : mettre en file · clic droit : retirer de la file.'}</div></div>`;
}
function montrerInfobulle(b){
  infobulleBouton = b; signatureInfobulle = '';
  majInfobulle();
}
function cacherInfobulle(){
  infobulleBouton = null;
  const t = el('infobulle'); if(t) t.classList.add('cache');
}
function majInfobulle(){
  const t = el('infobulle'), b = infobulleBouton;
  if(!t) return;
  if(!b || !b.isConnected){ if(b) cacherInfobulle(); return; }
  const et = etatFab(b._item), sig = b._item.type + '|' + (et.raison || '');
  if(sig !== signatureInfobulle){ signatureInfobulle = sig; t.innerHTML = contenuInfobulle(b._item, et.raison); }
  t.classList.remove('cache');
  // Au-dessus du bouton, sans sortir de la fenêtre.
  const r = b.getBoundingClientRect(), h = t.offsetHeight, w = t.offsetWidth;
  t.style.left = Math.max(8, Math.min(innerWidth - w - 8, r.left + r.width/2 - w/2)) + 'px';
  t.style.top = Math.max(52, r.top - h - 8) + 'px';
}
function majFabrique(){
  const zone = el('boutonsFab');
  if(!zone || !camps[campJoueur]) return;
  // (9 décembre 2026 : un onglet caché, l'onglet « IA » d'une partie précédente, ramène à l'onglet Bâtiments ; la
  // présence de l'onglet « IA » entre dans la signature, pour que la rangée d'onglets soit refaite.)
  if(!ongletsFabVisibles().some(o => o.cle === ongletFab)) ongletFab = 'batiments';
  const items = elementsOnglet(ongletFab);
  const sig = ongletFab + '|' + camps[campJoueur].faction + '|' + items.map(i => i.type).join(',') + (calculActif() ? '|ia' : '');
  if(sig !== signatureFab){ signatureFab = sig; construireFabrique(items); }
  for(const b of zone.querySelectorAll('button.fab')){
    const it = b._item, et = etatFab(it);
    b.classList.toggle('grise', !!et.raison);
    b.classList.toggle('actif', !!(mode && mode.type === 'placer' && mode.bat === it.type));
    const n = b.querySelector('.n'), t = et.n ? String(et.n) : '';
    if(n.textContent !== t) n.textContent = t;
    const pg = b.querySelector('.prog b'), w = Math.round(Math.min(1, et.progres)*100) + '%';
    if(pg && pg._w !== w){ pg._w = w; pg.style.width = w; }
  }
  if(infobulleBouton) majInfobulle();
}
// Interface : touche S, boutons « Arrêt » / « Retour à l'aéroport » (l'effet est dans appliquerOrdre, 'arret').
function arreter(){
  const ids = idsDe(selection.filter(u => u.est === 'unite' && u.camp === campLocal()));
  if(ids.length) ordonner({type:'arret', ids});
}

// ---------- Défense antimissile, lot A : fenêtres d'interception (19 novembre 2026, cahier § 11.5) ----------
// Reprise fidèle de la maquette validée par le propriétaire (travaux/galerie/maquette-defense.html) : la fenêtre
// complète (pas la ligne compacte), en haut à droite (#defense), seule zone libre : les messages sont au centre,
// le bandeau des camps à gauche, la minicarte et la barre de construction en bas. D'abord la PROPOSITION
// (compte à rebours, chances, munitions, « Intercepter (I) », « Laisser passer (L) »), puis le RÉSULTAT au même
// endroit, avec le petit écran radar ; elle se ferme seule (le moteur garde le résultat lisible 6 s).
// Tout se lit dans propositionEnCours et resultatInterception (moteur, lecture seule) ; l'interface ne fait que
// fabriquer des ordres (repondreInterception). Sans proposition ni résultat (toujours, case « Galeries de tir »
// décochée : camps[camp].interception n'existe pas), rien n'est écrit dans la page et les touches I et L ne font
// rien, comme avant.
// État de l'affichage (interface seulement, rien du jeu) : ce qui est montré ('', 'proposition', 'resultat'), la
// signature du contenu construit, la proposition fermée par « Laisser passer » (elle ne se rouvre pas) et l'heure
// du premier tir vu pour l'écran radar (vol : {cle, t}).
// (20 novembre 2026 : fermees remplace cleFermee, une seule clé ; deux galeries adverses à la suite donnent deux
// propositions, et la réponse du joueur vaut pour toutes celles qui sont ouvertes.)
const FENETRE_DEFENSE = {affiche:'', sig:'', fermees:{}, vol:null};
// Petites pastilles (radars, munitions), comme la maquette. Fonction pure.
function htmlPastilles(n, total, classe){
  let s = '<span class="pips' + (classe ? ' ' + classe : '') + '">';
  for(let i = 0; i < total; i++) s += '<i' + (i < n ? ' class="on"' : '') + '></i>';
  return s + '</span>';
}
// Secondes affichées d'un compte à rebours (entier supérieur ; 1e-6 : reste d'arrondi des pas de 1/30 s). Pure.
function secondesDefense(s){ return Math.max(0, Math.ceil(s - 1e-6)); }
// Données de la fenêtre de proposition (fonction pure) : la copie rendue par propositionEnCours et la batterie du
// camp (sa propre batterie : rien d'autre que ce que le joueur sait déjà). pretAvant : une munition sera prête au
// départ (en stock, ou en fabrication et finie avant) ; sinon le bouton « Intercepter » est grisé avec sa raison.
function donneesProposition(p, bat){
  // (Lot B, 22 novembre 2026 : la batterie de la proposition, p.genre ; lignes : une par batterie quand des galeries
  // ouvertes en même temps concernent les deux batteries, sinon absent, et la fenêtre est celle d'avant.)
  const D = BATIMENTS[p.genre === 'zenith' ? 'zenith' : 'parasol'].defense;
  const fabDans = bat && bat.para && bat.para.fab > 0 ? Math.max(0, bat.para.fabT) : null;
  const lignes = p.lignes && p.lignes.length > 1 ? p.lignes.map(l => {
    const X = BATIMENTS[l.genre].defense;
    return {genre:l.genre, lourd:l.lourd, nom:BATIMENTS[l.genre].nom, chances:Math.round(l.chances), munitions:l.munitions, stockMax:X.stockMax,
      pretAvant:l.munitions > 0 || (l.fabDans !== null && l.fabDans <= p.departDans)};
  }) : null;
  return {genre:D.genre, lourd:p.lourd === true, nomBatterie:BATIMENTS[D.genre].nom, cle:p.cle, n:p.n, restants:p.restants, departDans:p.departDans, delai:CYCLE_GALERIE.departs[0],
    chances:Math.round(p.chances), radars:p.radars, radarsMax:BATIMENTS.radar.defense.limite,
    munitions:p.munitions, stockMax:D.stockMax, fabDans,
    pretAvant:lignes ? lignes.some(l => l.pretAvant) : p.munitions > 0 || (fabDans !== null && fabDans <= p.departDans),
    ouvertes:p.ouvertes || 1, armees:p.armees || 0, armee:p.ouvertes > 1 ? p.armees >= p.ouvertes : p.reponse === true, lignes};
}
// Signature de ce qui change la STRUCTURE de la fenêtre (pas le compte à rebours ni la jauge, réécrits à part
// à chaque rafraîchissement) : reconstruire la fenêtre 10 fois par seconde ferait perdre un clic en cours.
function signatureProposition(d){
  return ['P', d.cle, d.genre, d.armee, d.pretAvant, d.restants, d.ouvertes, d.armees, d.chances, d.radars, d.munitions, d.munitions === 0 && d.fabDans !== null,
    d.lignes ? d.lignes.map(l => l.genre + l.chances + ':' + l.munitions + (l.pretAvant ? '+' : '-')).join(',') : ''].join('|');
}
// Fenêtre de PROPOSITION (fonction pure, HTML). Les parties qui bougent (.sec, .jauge i, .fabDans) sont remplies
// par afficherProposition.
function htmlPropositionDefense(d){
  // salve : le cycle a commencé à deux missiles ; second : le premier est déjà parti (la fenêtre le dit, au lieu
  // de sembler annoncer une nouvelle attaque d'un seul missile). plusieurs : d'autres galeries s'ouvrent aussi.
  if(d.lignes) return htmlPropositionDeuxBatteries(d);
  const salve = d.n > 1, second = salve && d.restants < d.n, vide = !d.pretAvant, plusieurs = d.ouvertes > 1;
  let boutons, pied;
  if(d.armee){
    boutons = '<button class="actif" data-touche="i">Interception ordonnée</button>' +
      '<button class="etroit" data-touche="l">Annuler <span class="tch">(L)</span></button>';
    pied = vide ? '<div class="raison">Aucune munition prête : la batterie ne pourra pas tirer.</div>'
      : plusieurs ? '<div class="regle">La batterie tirera à chaque départ, une munition par missile, s’il vise la zone qu’elle protège.</div>'
      : '<div class="regle">La batterie tirera au départ du missile, s’il vise la zone qu’elle protège.</div>';
  } else {
    boutons = '<button class="principal"' + (vide ? ' disabled' : '') + ' data-touche="i">Intercepter <span class="tch">(I)</span></button>' +
      '<button data-touche="l">Laisser passer <span class="tch">(L)</span></button>';
    pied = vide ? (d.fabDans !== null
        ? '<div class="raison">Aucune munition prête avant le départ : la prochaine le sera dans <span class="fabDans"></span> s.</div>'
        : '<div class="raison">Aucune munition prête : la batterie ne peut pas tirer. Fabriquez-en d’avance dans la fiche de la ' + (d.nomBatterie || 'Batterie Parasol') + '.</div>')
      : d.munitions === 0 ? '<div class="regle">Une munition sera prête dans <span class="fabDans"></span> s, avant le départ.</div>'
      : plusieurs && d.armees > 0 ? '<div class="regle">Interception déjà ordonnée pour ' + d.armees + ' galerie' + (d.armees > 1 ? 's' : '') + ' sur ' + d.ouvertes + '. Une munition par missile.</div>'
      : salve || plusieurs ? '<div class="regle">Une munition par missile. La batterie ne tire que sur ceux qui visent la zone qu’elle protège.</div>'
      : '<div class="regle">La batterie ne tire que si le missile vise la zone qu’elle protège.</div>';
  }
  // (Lot B : le titre du lourd, plus long, passe sur deux lignes au lieu d'être coupé ; le léger ne change pas.)
  return '<div class="tete"><span class="titre"' + (d.lourd && !plusieurs ? ' style="white-space:normal"' : '') + '>' +
    (plusieurs ? d.ouvertes + ' galeries ennemies en ouverture' : d.lourd ? 'Galerie ennemie en ouverture — missile lourd' : 'Galerie ennemie en ouverture') + '</span><span class="tch">Espace : voir</span></div>' +
    (plusieurs ? '<div class="sousTitre">Votre réponse vaut pour les ' + d.ouvertes + ' galeries</div>'
      : second ? '<div class="sousTitre">Salve : premier missile parti</div>' : salve ? '<div class="sousTitre">Salve de deux missiles</div>'
      : d.lourd ? '<div class="sousTitre">' + d.nomBatterie + ' · haute altitude</div>' : '') +
    '<div class="compte"><span>' + (plusieurs ? 'Premier départ' : second ? 'Départ du second missile' : 'Départ ' + (salve ? 'des missiles' : 'du missile')) + ' dans</span><b class="sec"></b></div>' +
    '<div class="jauge"><i></i></div>' +
    '<div class="rang"><span class="lib">Chances d’interception</span><b class="gros">' + d.chances + ' %</b></div>' +
    '<div class="rang sous">' + htmlPastilles(d.radars, d.radarsMax) + '<span>' + d.radars + ' radar' + (d.radars > 1 ? 's' : '') + ' sur ' + d.radarsMax +
      (salve ? ' · chances par missile' : '') + '</span></div>' +
    // Zénith sans radar (cahier § 12.4) : elle tire quand même, à 15 % ; une ligne de conseil le dit.
    (d.genre === 'zenith' && d.radars === 0 ? '<div class="raison" style="margin:0 0 4px">Sans radar de veille, la Batterie Zénith tire presque à l’aveugle.</div>' : '') +
    '<div class="rang"><span class="lib">Munitions d’interception</span>' + htmlPastilles(d.munitions, d.stockMax, 'mun') +
      '<b' + (d.munitions === 0 ? ' class="zero"' : '') + '>' + d.munitions + '</b></div>' +
    '<div class="boutons">' + boutons + '</div>' + pied;
}
// Fenêtre de PROPOSITION quand les galeries ouvertes concernent les deux batteries (22 novembre 2026, cahier § 12.4) :
// même tête, même compte à rebours, mêmes boutons et une seule réponse pour toutes ; une ligne par batterie (missile
// visé, chances, munitions), les radars une fois (ils servent aux deux). Fonction pure.
function htmlPropositionDeuxBatteries(d){
  const vide = !d.pretAvant, sansMun = d.lignes.filter(l => !l.pretAvant);
  const boutons = d.armee ? '<button class="actif" data-touche="i">Interception ordonnée</button><button class="etroit" data-touche="l">Annuler <span class="tch">(L)</span></button>'
    : '<button class="principal"' + (vide ? ' disabled' : '') + ' data-touche="i">Intercepter <span class="tch">(I)</span></button><button data-touche="l">Laisser passer <span class="tch">(L)</span></button>';
  const pied = sansMun.length ? '<div class="raison">' + sansMun.map(l => l.nom).join(' et ') + ' : aucune munition prête avant le départ.</div>'
    : d.armee ? '<div class="regle">Chaque batterie tirera sur le missile qui la concerne, s’il vise la zone qu’elle protège.</div>'
    : '<div class="regle">La Parasol tire sur le missile léger, la Zénith sur le lourd, s’il vise la zone qu’elle protège.</div>';
  let s = '<div class="tete"><span class="titre">' + d.ouvertes + ' galeries ennemies en ouverture</span><span class="tch">Espace : voir</span></div>' +
    '<div class="sousTitre">Votre réponse vaut pour les ' + d.ouvertes + ' galeries</div>' +
    '<div class="compte"><span>Premier départ dans</span><b class="sec"></b></div><div class="jauge"><i></i></div>';
  for(const l of d.lignes){
    s += '<div class="rang"><span class="lib">' + l.nom + ' · missile ' + (l.lourd ? 'lourd' : 'léger') + '</span><b class="gros">' + l.chances + ' %</b></div>' +
      '<div class="rang sous"><span>Munitions</span>' + htmlPastilles(l.munitions, l.stockMax, 'mun') + '<b' + (l.munitions === 0 ? ' class="zero"' : '') + '>' + l.munitions + '</b></div>';
  }
  s += '<div class="rang sous">' + htmlPastilles(d.radars, d.radarsMax) + '<span>' + d.radars + ' radar' + (d.radars > 1 ? 's' : '') + ' sur ' + d.radarsMax + ' (pour les deux)</span></div>';
  return s + '<div class="boutons">' + boutons + '</div>' + pied;
}
// Présentation d'un résultat (fonction pure) : textes et couleurs de la maquette. Deux cas du moteur s'y ajoutent
// dans la même forme : « aucune munition prête » au départ, et missile abattu par un allié.
function presentationResultat(r){
  const deux = r.missiles > 1;
  const tombe = r.impactDans === 0;
  const impact = r.impactDans === null || r.impactDans === undefined ? ''
    : r.impactDans > 0 ? 'Impact dans ' + Math.max(1, secondesDefense(r.impactDans)) + ' s' : 'Impact : le missile est tombé.';
  // Une fois le missile tombé, le marqueur au sol a disparu : la phrase passe au passé (20 novembre 2026).
  const marque = tombe ? 'Le missile a frappé au sol.' : 'Le point d’impact est marqué au sol.';
  switch(r.issue){
    case 'reussie': return {classe:'reussie', ton:'ok', verdict:'Interception réussie', tch:'tir d’interception',
      suite:r.abattus === 0 && r.parAllie > 0 ? 'Notre allié a abattu le missile.' : deux ? 'Les deux missiles sont détruits en vol.' : 'Le missile est détruit en vol.'};
    case 'partielle': return {classe:'partielle', ton:'mi', verdict:'Un missile abattu sur deux', tch:'tir d’interception', impact, suite:marque};
    case 'manquee': return {classe:'manquee', ton:'ko', verdict:'Interception manquée', tch:'tir d’interception', impact, suite:marque};
    case 'horsZone': return {classe:'neutre', ton:'', verdict:'Hors de la zone protégée', tch:'défense antimissile',
      suite:'Le missile ne vise pas la zone de la batterie : elle n’a pas tiré.', libMun:'Munitions gardées'};
    case 'sansMunition': return {classe:'manquee', ton:'ko', verdict:'Aucune munition prête', tch:'défense antimissile',
      suite:'La batterie n’a pas pu tirer. Fabriquez des munitions d’avance dans sa fiche.'};
    default: return {classe:'', ton:'', verdict:'', tch:'tir d’interception'};   // en vol : le verdict n'est pas encore connu
  }
}
// Ce que montre l'écran radar pour un résultat (fonction pure) : une sorte par missile dessiné.
// En vol, le dessin est le même quelle que soit l'issue, et il s'arrête avant la rencontre : rien n'est dévoilé.
function sortesRadar(r){
  const k = Math.min(2, Math.max(1, r.missiles || 1)), toutes = s => k > 1 ? [s, s] : [s];
  switch(r.issue){
    case 'reussie': return toutes('abattu');
    case 'partielle': return ['abattu', 'manque'];
    case 'manquee': return toutes('manque');
    case 'horsZone': return ['horsZone'];
    case 'sansMunition': return toutes('sansTir');
    default: return toutes('abattu');
  }
}
// Avancement de l'écran radar (0 à 1, comme la maquette : 0,7 = la rencontre), d'après l'heure de la dernière chose
// dite (r.t : le tir tant que l'intercepteur vole, puis la rencontre). Fonction pure de r et de l'heure t.
function avancementRadar(r, t){
  const ecoule = Math.max(0, t - r.t);
  if(r.issue === 'enVol') return Math.min(0.69, 0.22 + 0.48*ecoule/reglesInterception(r.lourd === true).rencontre);
  return Math.min(1, 0.7 + 0.3*ecoule/1.5);
}
// ---------- Écran radar d'altitude (22 novembre 2026, lot B, cahier § 12.5) ----------
// Validé par le propriétaire le 21 novembre 2026 (« Oui, il convient », travaux/galerie/maquette-altitude.html) : il
// REMPLACE le demi-disque du lot A dans la fenêtre de résultat, pour le missile léger comme pour le lourd. Vue de
// profil (distance en travers, altitude en hauteur), deux étages nommés : en bas la basse altitude, domaine de la
// Batterie Parasol ; en haut la haute altitude, domaine de la Batterie Zénith ; l'étage du missile est éclairé.
// Différences avec la maquette : les vraies dates (avancement = temps de vol écoulé / durée du vol ; rencontre au vrai
// instant, 3 s sur 5 pour le léger, 5 s sur 8 pour le lourd, ou plus tard pour un défenseur allié suivant) ; la salve
// de deux légers de Karsk (deux missiles, comme l'ancien écran) ; un missile abattu par un allié ; le cas « batterie
// aveugle » de la maquette n'existe plus (décision du 21 novembre 2026 : la Zénith tire à 15 % sans radar).
// Vue d'un résultat pour l'écran (fonction pure de r et de l'heure t) : {lourd, e (secondes depuis le premier départ),
// missiles:[{d (départ, s après le premier), vol, tir, renc (s après le premier départ, null sans tir), issue, fin
// (s après le premier départ où il est détruit, null sinon)}]}. Sans r.trajets (résultat reçu en ligne de l'hôte, où
// ces champs ne voyagent pas), une vue approchée est tirée de sortesRadar et avancementRadar, comme l'ancien écran.
function vueAltitude(r, t){
  const lourd = r.lourd === true;
  if(r.trajets && r.trajets.length){
    const L = r.trajets.slice(-2), d0 = L[0].depart;
    return {lourd, e:t - d0, missiles:L.map(x => ({d:x.depart - d0, vol:x.vol, tir:x.tir === null ? null : x.tir - d0,
      renc:x.rencontre === null ? null : x.rencontre - d0, issue:x.issue, fin:x.abattuA === null ? null : x.depart - d0 + x.abattuA}))};
  }
  const R = reglesInterception(lourd), vol = lourd ? 8 : CYCLE_GALERIE.vol, p = avancementRadar(r, t);
  const e = p <= 0.7 ? p/0.7*R.rencontre : R.rencontre + (p - 0.7)/0.3*(vol - R.rencontre), dit = r.issue !== 'enVol';
  return {lourd, e, missiles:sortesRadar(r).map((s, i) => {
    const tire = s === 'abattu' || s === 'manque', d = i*0.6;
    return {d, vol, tir:tire ? d : null, renc:tire ? d + R.rencontre : null, issue:dit ? s : null, fin:dit && s === 'abattu' ? d + R.rencontre : null};
  })};
}
// L'écran (SVG 276 × 160, fonction pure de la vue). Reprise de altitudeSvg de la maquette, mêmes couleurs et mêmes
// repères ; tant que l'issue n'est pas dite, l'intercepteur file vers le point de rencontre et s'y arrête (rien n'est
// dévoilé avant l'heure, même à un pas près).
function ecranAltitudeSvg(v){
  const borne = (x, a, b) => Math.max(a, Math.min(b, x));
  const W = 276, H = 160, SOL = 134, G = 34, D = 268, PLAFOND = 16, SEUIL = 86;   // SEUIL : limite entre les deux étages
  const VERT = '#6fd67c', ROUGE = '#ff7a5c', BLEU = '#3fa7ff', CLAIR = '#d6ecff', OR = '#f0b64a';
  const f = n => n.toFixed(1), lourd = v.lourd, e = v.e;
  const q = (A, B, C, t) => ({x:(1-t)*(1-t)*A.x + 2*t*(1-t)*B.x + t*t*C.x, y:(1-t)*(1-t)*A.y + 2*t*(1-t)*B.y + t*t*C.y});
  const trace = (A, B, C, t0, t1) => { let d = ''; for(let i = 0; i <= 18; i++){ const P = q(A, B, C, t0 + (t1 - t0)*i/18); d += (i ? 'L' : 'M') + f(P.x) + ' ' + f(P.y); } return d; };
  let s = '<svg class="ecranRadar" xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ' + W + ' ' + H + '" width="' + W + '" height="' + H + '" role="img" aria-label="Écran radar d’altitude">';
  s += '<rect width="' + W + '" height="' + H + '" fill="#050b08"/>';
  s += '<rect x="' + G + '" y="' + PLAFOND + '" width="' + (D - G) + '" height="' + (SEUIL - PLAFOND) + '" fill="' + (lourd ? '#0d2417' : '#08130d') + '"/>';
  s += '<rect x="' + G + '" y="' + SEUIL + '" width="' + (D - G) + '" height="' + (SOL - SEUIL) + '" fill="' + (lourd ? '#08130d' : '#0d2417') + '"/>';
  let grille = '';
  for(let x = G; x <= D; x += 39) grille += 'M' + x + ' ' + PLAFOND + 'V' + SOL;
  for(const y of [PLAFOND, 51, 110]) grille += 'M' + G + ' ' + y + 'H' + D;
  s += '<path d="' + grille + '" fill="none" stroke="' + VERT + '" stroke-opacity=".16"/>';
  s += '<path d="M' + G + ' ' + SEUIL + 'H' + D + '" stroke="' + VERT + '" stroke-opacity=".6" stroke-dasharray="5 4"/>';
  s += '<path d="M' + (G - 4) + ' ' + SOL + 'H' + (D + 4) + '" stroke="' + VERT + '" stroke-opacity=".6"/>';
  // Balayage vertical (un trait qui traverse l'écran, au rythme du temps de vol).
  const bx = G + (((e/3.5) % 1 + 1) % 1)*(D - G);
  s += '<rect x="' + f(Math.max(G, bx - 16)) + '" y="' + PLAFOND + '" width="' + f(Math.min(16, bx - G)) + '" height="' + (SOL - PLAFOND) + '" fill="' + VERT + '" fill-opacity=".06"/>';
  s += '<path d="M' + f(bx) + ' ' + PLAFOND + 'V' + SOL + '" stroke="' + VERT + '" stroke-opacity=".5"/>';
  s += '<text transform="translate(12 ' + ((PLAFOND + SEUIL)/2) + ') rotate(-90)" text-anchor="middle" fill="' + (lourd ? VERT : '#4f7a59') + '">HAUTE</text>';
  s += '<text transform="translate(12 ' + ((SEUIL + SOL)/2) + ') rotate(-90)" text-anchor="middle" fill="' + (lourd ? '#4f7a59' : VERT) + '">BASSE</text>';
  s += '<text transform="translate(24 ' + ((PLAFOND + SOL)/2) + ') rotate(-90)" text-anchor="middle" fill="#4f7a59">altitude</text>';
  s += '<text x="' + (D - 4) + '" y="' + (PLAFOND + 12) + '" text-anchor="end" fill="' + (lourd ? OR : '#6d6a55') + '">Batterie Zénith</text>';
  s += '<text x="' + (D - 4) + '" y="' + (SEUIL + 12) + '" text-anchor="end" fill="' + (lourd ? '#6d6a55' : OR) + '">Batterie Parasol</text>';
  // Batterie (au sol) et zone protégée (plus large pour la Zénith).
  const O = {x:196, y:SOL}, Z = lourd ? 62 : 40;
  s += '<path d="M' + (O.x - Z) + ' ' + (SOL + 3) + 'v4H' + Math.min(D, O.x + Z) + 'v-4" fill="none" stroke="' + BLEU + '" stroke-width="1.5"/>';
  s += '<text x="' + (O.x - 10) + '" y="' + (SOL + 20) + '" text-anchor="middle" fill="' + BLEU + '">zone protégée</text>';
  s += '<path d="M' + (O.x - 6.5) + ' ' + SOL + 'l3.5 -6.5h6l3.5 6.5z" fill="' + BLEU + '"/>';
  const deux = v.missiles.length > 1, tirs = v.missiles.some(m => m.tir !== null);
  s += '<circle cx="' + (G + 8) + '" cy="8" r="3.2" fill="' + ROUGE + '"/><text x="' + (G + 15) + '" y="11.5" fill="#ffb4a0">' +
    (deux ? 'missiles légers' : 'missile ' + (lourd ? 'lourd' : 'léger')) + '</text>';
  if(tirs) s += '<path d="M178 8h12" stroke="' + CLAIR + '" stroke-width="2" stroke-linecap="round"/><text x="195" y="11.5" fill="' + CLAIR + '">intercepteur' + (deux ? 's' : '') + '</text>';
  let dessus = '';
  const eclat = (P, k) => {
    let rayons = '';
    for(let j = 0; j < 8; j++){ const c = Math.cos(j*Math.PI/4 + 0.3), sn = Math.sin(j*Math.PI/4 + 0.3); rayons += 'M' + f(14*c) + ' ' + f(14*sn) + 'L' + f(20.5*c) + ' ' + f(20.5*sn); }
    return '<g transform="translate(' + f(P.x) + ' ' + f(P.y) + ') scale(' + k.toFixed(2) + ')"><circle r="11" fill="' + VERT + '" fill-opacity=".22" stroke="' + VERT + '" stroke-width="2"/>' +
      '<path d="' + rayons + '" stroke="' + VERT + '" stroke-width="1.8" stroke-linecap="round"/><circle r="3.6" fill="#f2fff4"/></g>';
  };
  v.missiles.forEach((m, i) => {
    // Missile : il vient de la gauche (la galerie adverse), en cloche haute (lourd) ou basse (léger).
    // (Salve : le second missile vole un peu plus haut et vise un peu plus loin, pour que les deux rencontres se lisent.)
    const E = {x:G, y:lourd ? 74 : 122 - i*16}, T = {x:m.issue === 'horsZone' ? 96 : (deux ? 180 + i*34 : 214), y:SOL};
    const C = {x:(E.x + T.x)/2 + (m.issue === 'horsZone' ? 0 : 8), y:lourd ? -34 : 64 - i*34};
    const pm = borne((e - m.d)/m.vol, 0, 1), detruit = m.fin !== null && e >= m.fin - 1e-6;
    const tm = detruit ? borne((m.fin - m.d)/m.vol, 0, 1) : pm, P = q(E, C, T, tm);
    if(e < m.d) return;   // second missile d'une salve, pas encore parti
    s += '<path d="' + trace(E, C, T, 0, tm) + '" fill="none" stroke="' + ROUGE + '" stroke-opacity=".65" stroke-width="1.8"/>';
    for(let t = 0.04; t < tm - 0.04; t += 0.08){ const K = q(E, C, T, t); s += '<circle cx="' + f(K.x) + '" cy="' + f(K.y) + '" r="2" fill="' + ROUGE + '" fill-opacity="' + (0.3 + 0.6*t/tm).toFixed(2) + '"/>'; }
    if(!detruit){
      if(pm < 1) s += '<path d="' + trace(E, C, T, tm, 1) + '" fill="none" stroke="' + ROUGE + '" stroke-opacity=".8" stroke-width="1.4" stroke-dasharray="2.5 3.5"/>';
      s += '<ellipse cx="' + T.x + '" cy="' + T.y + '" rx="8.5" ry="3" fill="' + ROUGE + '" fill-opacity="' + (pm >= 1 ? '.6' : '.28') + '" stroke="' + ROUGE + '" stroke-width="1.3"/>';
      if(pm < 1) dessus += '<circle cx="' + f(P.x) + '" cy="' + f(P.y) + '" r="7.5" fill="' + ROUGE + '" fill-opacity=".28"/><circle cx="' + f(P.x) + '" cy="' + f(P.y) + '" r="3.7" fill="' + ROUGE + '"/>';
      if(m.issue === 'horsZone') dessus += '<text x="' + (T.x + 12) + '" y="' + (T.y - 7) + '" fill="#ffb4a0">impact hors zone</text>';
      else if(pm >= 1) dessus += '<text x="' + (T.x + (deux && i === 0 ? -40 : 12)) + '" y="' + (T.y - 7) + '" fill="#ffb4a0">impact</text>';
    }
    // Intercepteur : de la batterie au point de rencontre (vrai instant). Abattu : éclat ; manqué : il passe derrière.
    if(m.tir !== null && e >= m.tir){
      const M = q(E, C, T, borne((m.renc - m.d)/m.vol, 0, 1)), Ci = {x:O.x + (M.x - O.x)*0.15, y:O.y + (M.y - O.y)*0.7};
      const ti = borne((e - m.tir)/Math.max(0.01, m.renc - m.tir), 0, 1);
      s += '<path d="' + trace(O, Ci, M, 0, ti) + '" fill="none" stroke="' + CLAIR + '" stroke-width="2" stroke-linecap="round"/>';
      if(m.issue === 'abattu' && ti >= 1) dessus += eclat(M, 0.6 + 0.4*borne((e - m.renc)/0.3, 0, 1));
      else if(m.issue === 'manque' && ti >= 1){
        const n = Math.hypot(M.x - O.x, M.y - O.y) || 1, X = {x:M.x + (M.x - O.x)/n*20, y:M.y + (M.y - O.y)/n*20};
        s += '<path d="M' + f(M.x) + ' ' + f(M.y) + 'L' + f(X.x) + ' ' + f(X.y) + '" stroke="' + CLAIR + '" stroke-width="2" stroke-linecap="round"/>';
        dessus += '<path d="M' + f(X.x - 4.5) + ' ' + f(X.y - 4.5) + 'l9 9m0 -9l-9 9" stroke="' + CLAIR + '" stroke-width="1.8" stroke-linecap="round"/>';
      } else { const I = q(O, Ci, M, ti); dessus += '<circle cx="' + f(I.x) + '" cy="' + f(I.y) + '" r="3" fill="' + CLAIR + '"/>'; }
    }
    // Abattu par un allié (après la rencontre manquée de notre batterie, ou sans tir de notre part).
    if(detruit && m.issue !== 'abattu'){
      dessus += eclat(P, 0.75);
      dessus += '<text x="' + f(P.x) + '" y="' + f(Math.max(PLAFOND + 10, P.y - 16)) + '" text-anchor="middle" fill="' + VERT + '">allié</text>';
    }
  });
  return s + dessus + '</svg>';
}
// Fenêtre de RÉSULTAT (fonction pure) : {classe, html}. munitions : stock actuel de la batterie du camp (null : elle
// n'est plus là) ; t : heure de jeu (pour l'avancement de l'écran radar).
function htmlResultatDefense(r, munitions, stockMax, t){
  const P = presentationResultat(r), fini = r.issue !== 'enVol';
  let s = '<div class="tete"><span class="titre">' + (r.genre === 'zenith' ? BATIMENTS.zenith.nom : 'Batterie Parasol') + '</span><span class="tch">' + P.tch + '</span></div>' +
    ecranAltitudeSvg(vueAltitude(r, t));   // (22 novembre 2026 : l'écran d'altitude remplace le demi-disque)
  if(fini){
    s += '<div class="verdict ' + P.ton + '">' + P.verdict + '</div>' + (P.impact ? '<div class="impact">' + P.impact + '</div>' : '') +
      '<div class="suite">' + P.suite + '</div>';
    if(munitions !== null) s += '<div class="rang"><span class="lib">' + (P.libMun || 'Munitions restantes') + '</span>' +
      htmlPastilles(munitions, stockMax, 'mun') + '<b' + (munitions === 0 ? ' class="zero"' : '') + '>' + munitions + '</b></div>';
  } else s += '<div class="verdict attente">Tir d’interception en cours…</div><div class="suite">&#160;</div><div class="rang">&#160;</div>';
  return {classe:'resultat' + (P.classe ? ' ' + P.classe : ''), html:s};
}
function cacherDefense(boite){
  FENETRE_DEFENSE.affiche = ''; FENETRE_DEFENSE.sig = '';
  if(boite){ boite.classList.add('cache'); boite.className = 'cache'; boite.innerHTML = ''; }
}
function afficherProposition(boite, p){
  const d = donneesProposition(p, batterieDe(campLocal(), p.genre)), sig = signatureProposition(d);
  if(FENETRE_DEFENSE.affiche !== 'proposition' || FENETRE_DEFENSE.sig !== sig){
    boite.className = ''; boite.setAttribute('role', 'dialog'); boite.innerHTML = htmlPropositionDefense(d);
    FENETRE_DEFENSE.affiche = 'proposition'; FENETRE_DEFENSE.sig = sig;
  }
  ecrireTexte(boite.querySelector('.sec'), secondesDefense(d.departDans) + ' s');
  const j = boite.querySelector('.jauge i'), w = Math.max(0, Math.min(100, d.departDans/d.delai*100)).toFixed(1) + '%';
  if(j && j._w !== w){ j._w = w; j.style.width = w; }
  const f = boite.querySelector('.fabDans');
  if(f && d.fabDans !== null) ecrireTexte(f, Math.max(1, secondesDefense(d.fabDans)));
}
function afficherResultat(boite, r){
  const bat = batterieDe(campLocal(), r.genre);
  // Salve : le moteur avance r.t à la première rencontre alors que le second intercepteur vole encore ; l'écran
  // radar garde l'heure du premier tir vu, pour ne pas revenir en arrière.
  if(!FENETRE_DEFENSE.vol || FENETRE_DEFENSE.vol.cle !== r.cle) FENETRE_DEFENSE.vol = {cle:r.cle, t:r.t};
  if(r.issue === 'enVol') r = Object.assign({}, r, {t:FENETRE_DEFENSE.vol.t});
  const R = htmlResultatDefense(r, bat ? bat.para.stock : null, BATIMENTS[r.genre === 'zenith' ? 'zenith' : 'parasol'].defense.stockMax, temps);
  const sig = 'R|' + R.classe + '|' + R.html;
  if(FENETRE_DEFENSE.affiche === 'resultat' && FENETRE_DEFENSE.sig === sig) return;
  boite.className = R.classe; boite.setAttribute('role', 'status'); boite.innerHTML = R.html;
  FENETRE_DEFENSE.affiche = 'resultat'; FENETRE_DEFENSE.sig = sig;
}
// Rafraîchissement de la fenêtre (boucle du jeu, 10 fois par seconde, et après une réponse). La proposition passe
// avant le résultat ; « Laisser passer » la ferme pour de bon, « Annuler » la remet en attente de réponse.
// (Correction du 19 novembre 2026, étape 4 : elle s'appelait majDefense, comme la mise à jour des tourelles
// majDefense(b, dt) ; la seconde déclaration écrasait la première, et aucune défense fixe ne tirait plus, case
// décochée comme cochée. Renommée majFenetreDefense.)
function majFenetreDefense(){
  const boite = el('defense'), camp = campLocal(), C = camps[camp], E = C && C.interception;
  if(!E || !boite || partieFinie){ if(FENETRE_DEFENSE.affiche) cacherDefense(boite); return; }
  const F = FENETRE_DEFENSE.fermees;
  for(const cle in F) if(!E.propositions[cle]) delete F[cle];   // rangement des clés de cycles finis
  const p = propositionEnCours(camp, F);
  if(p){ afficherProposition(boite, p); return; }
  const r = resultatInterception(camp);
  if(r){ afficherResultat(boite, r); return; }
  if(FENETRE_DEFENSE.affiche) cacherDefense(boite);
}
// Touche I ou L, ou bouton de la fenêtre : vrai si la fenêtre de proposition est ouverte (la touche est alors
// prise, même si elle ne change rien) ; faux sinon, et la touche garde son sens d'avant (aucun).
// I : intercepter (si une munition sera prête). L : laisser passer (la fenêtre se ferme) ou, après « Intercepter »,
// annuler (la fenêtre reste, sans réponse donnée). La partie ne se met pas en pause.
function toucheDefense(k){
  if(FENETRE_DEFENSE.affiche !== 'proposition') return false;
  // La réponse vaut pour toutes les propositions ouvertes (deux galeries adverses à la suite : la seconde
  // n'était visible qu'une fois la première finie, avec 2 s pour répondre ; constat du contrôle, 20 novembre 2026).
  const camp = campLocal(), p = propositionEnCours(camp, FENETRE_DEFENSE.fermees);
  if(!p) return false;
  const d = donneesProposition(p, batterieDe(camp, p.genre));
  if(k === 'i'){
    if(!d.armee && d.pretAvant) for(const cle of p.cles) ordonner({type:'repondreInterception', oui:true, cle});
  } else if(k === 'l'){
    for(const cle of p.cles) if(ordonner({type:'repondreInterception', oui:false, cle}).ok && !d.armee) FENETRE_DEFENSE.fermees[cle] = true;
  }
  majFenetreDefense();
  return true;
}
// Clics sur les boutons de la fenêtre (délégués : la fenêtre peut être reconstruite sans perdre son écouteur).
// La fenêtre n'existe pas dans les pages qui chargent jeu.js sans elle : rien n'est alors branché.
if(el('defense')) el('defense').addEventListener('click', ev => {
  const b = ev.target.closest('button[data-touche]');
  if(b && !b.disabled && enJeu && !partieFinie) toucheDefense(b.dataset.touche);
});

// =====================================================================
//  11. COMMANDES DU JOUEUR
// =====================================================================
function versMonde(sx, sy){ return R3D.ecranVersSol(sx, sy) || {x:-9999, y:-9999}; }
// Entité sous un point du sol (coordonnées de jeu).
// garder (facultatif) : fonction qui dit quelles entités comptent (brouillard de guerre : celles que le joueur local
// voit ou connaît) ; absente, toutes comptent, comme avant.
function entiteSous(x, y, garder){
  let best = null, bd = Infinity;
  for(const e of ents){
    if(e.est === 'unite'){
      if(garder && !garder(e)) continue;
      const d = Math.hypot(e.x-x, e.y-y);
      if(d < e.rayon+6 && d < bd){ bd = d; best = e; }
    }
  }
  if(best) return best;
  for(const e of ents) if(e.est === 'batiment' && Math.abs(e.x-x) < e.rayon && Math.abs(e.y-y) < e.rayon && (!garder || garder(e))) return e;
  return null;
}
// Entité sous le curseur (pixels écran) : lancer de rayon 3D d'abord, puis repli au sol.
const RAYON_CLIC_VOL = 22, RAYON_CLIC_SOL = 26;   // pixels d'écran autour de l'image d'un appareil en vol, d'une unité au sol
// exact (relecture du 29 novembre 2026) : sans la tolérance des unités au sol, comme avant le lot ; sert à
// l'attaque-déplacement, où une cible désignée change l'ordre (seules les unités capables de la viser le reçoivent).
// (Brouillard de guerre, décembre 2026 : selection vrai = pour sélectionner, seules les entités VUES comptent ; sinon
// (clic droit, curseur) les entités CONNUES, c'est-à-dire vues ou bâtiments gardés en mémoire. Sans brouillard, les
// deux filtres laissent tout passer.)
function entiteSousEcran(sx, sy, exact, selection){
  const garder = !vueLocaleCourante ? null : selection ? vueLocale : connueLocale;
  let racines = R3D.Unites.racines().concat(R3D.Batiments.racines());
  if(R3D.Aliens && R3D.Aliens.racines) racines = racines.concat(R3D.Aliens.racines() || []);
  const id = R3D.pick(sx, sy, racines);
  if(id != null){ const e = ents.find(x => x.id === id); if(e && (!garder || garder(e))) return e; }
  // Repli pour les appareils en vol : leur point au sol est loin de leur image à l'écran, on compare
  // donc en pixels, à leur altitude.
  // (29 novembre 2026, lot « confort », demande du propriétaire : « augmenter la zone hit box des unités pour la
  // sélection (comme les avions) ». Les unités au sol ont maintenant la même tolérance en pixels d'écran,
  // RAYON_CLIC_SOL, autour de leur image : la plus proche du curseur l'emporte. La tolérance ne joue qu'en dernier,
  // là où il n'y avait rien avant : un modèle touché exactement (lancer de rayon ci-dessus), un appareil en vol
  // proche, puis une unité ou un bâtiment sous le point du sol (entiteSous) gardent la priorité, dans cet ordre.
  // Vaut pour la sélection, le clic droit et le curseur ; pas pour l'attaque-déplacement (exact) ; entiteSous,
  // que lisent les ordres, ne change pas.)
  let best = null, bd = RAYON_CLIC_VOL;
  for(const e of ents){
    if(e.est !== 'unite' || e.mort || !enVol(e) || (garder && !garder(e))) continue;
    const p = R3D.solVersEcran(e.x, e.y, altitudeDe(e));
    if(!p.devant) continue;
    const d = Math.hypot(p.x - sx, p.y - sy);
    if(d < bd){ bd = d; best = e; }
  }
  if(best) return best;
  const m = versMonde(sx, sy), dessous = entiteSous(m.x, m.y, garder);
  if(dessous || exact) return dessous;
  bd = RAYON_CLIC_SOL;
  for(const e of ents){
    if(e.est !== 'unite' || e.mort || enVol(e) || (garder && !garder(e))) continue;
    const p = R3D.solVersEcran(e.x, e.y, 6);
    if(!p.devant) continue;
    const d = Math.hypot(p.x - sx, p.y - sy);
    if(d < bd){ bd = d; best = e; }
  }
  return best;
}
function surEcran(e){
  const p = R3D.solVersEcran(e.x, e.y, e.def.aerien ? altitudeDe(e) : 6);
  return p.devant ? p : null;
}
function selectionner(liste){
  for(const e of selection) e.selectionne = false;
  selection = liste;
  for(const e of selection) e.selectionne = true;
}
function ordonnerFormation(unites, x, y, type){
  const n = unites.length, w = Math.ceil(Math.sqrt(n)), h = Math.ceil(n/w), esp = 34;
  unites.forEach((u, i) => {
    const ox = (i%w - (w-1)/2)*esp, oy = (Math.floor(i/w) - (h-1)/2)*esp;
    u.ordre = {type, x:x+ox, y:y+oy}; u.cible = null; u.chemin = null;
  });
}
// ---------- Interface : elle ne fait que fabriquer des ordres (voir 11 bis, executerOrdre) ----------
const idsDe = liste => liste.map(e => e.id);
// Point du sol sous le curseur ramené dans la carte ; null si le curseur ne vise pas le sol (versMonde
// renvoie alors -9999).
function pointOrdre(x, y){
  if(!isFinite(x) || !isFinite(y) || x < -9000 || y < -9000) return null;
  return {x:Math.max(0, Math.min(LARG, x)), y:Math.max(0, Math.min(HAUT, y))};
}
// Clic droit (vue 3D : cible désignée par le lancer de rayon, éventuellement null ; minicarte : cible non
// désignée, l'entité sous (x, y) est cherchée à l'exécution, comme avant).
function ordreDroit(x, y, cibleForcee){
  const mes = selection.filter(e => e.camp === campLocal());
  const p = pointOrdre(x, y);
  if(!mes.length || !p) return;
  const o = {type:'droit', ids:idsDe(mes), x:p.x, y:p.y};
  if(cibleForcee !== undefined) o.cibleId = cibleForcee ? cibleForcee.id : null;
  ordonner(o);
}
function ordreAttaqueDeplacement(x, y, cible){
  const unites = selection.filter(e => e.camp === campLocal() && e.est === 'unite' && !e.def.ouvrier && (e.def.arme || e.def.repare));
  const p = pointOrdre(x, y);
  if(!p) return;
  if(!unites.length){ effet('ordre', {x:p.x, y:p.y, duree:0.5, couleur:'#ff6b4a'}); return; }
  ordonner({type:'attaqueDeplacement', ids:idsDe(unites), x:p.x, y:p.y, cibleId:cible ? cible.id : null});
}
function tenterPlacement(){
  const {c, r} = cellulePlacement();
  // Sans ouvrier sélectionné (barre de construction) : liste vide, l'exécution prend l'ouvrier libre le plus proche.
  const ouvrierIds = idsDe(selection.filter(e => e.camp === campLocal() && e.est === 'unite' && e.def.ouvrier && !e.mort));
  const res = ordonner({type:'construire', bat:mode.bat, c, r, ouvrierIds});
  if(!res.ok){ if(res.code === 'requis' || res.code === 'ouvrier') mode = null; return; }
  if(!touches.Shift) mode = null;
}
// Ordre du joueur local : exécuté pour campLocal() ; un refus « à dire » (genre) devient un message, et le
// retour visuel de l'ordre (marques au sol) est posé ici, localement, jamais par l'exécution.
function ordonner(ordre){
  const res = executerOrdre(campLocal(), ordre);
  if(!res.ok && res.genre) message(res.motif, res.genre);
  if(res.retour) for(const r of res.retour) effet('ordre', {x:r.x, y:r.y, duree:0.5, couleur:r.couleur});
  return res;
}

// =====================================================================
//  11 bis. ORDRES DES JOUEURS : une seule entrée, executerOrdre(camp, ordre)
//  Toute action d'un joueur qui modifie la partie passe ici (souris, clavier, panneau, barre de
//  construction, minicarte, robots de test ; demain les ordres reçus du réseau). Un ordre est une
//  donnée simple (type, identifiants d'entités, coordonnées, clés), jamais une référence d'objet.
//  validerOrdre (pure : lit l'état, n'écrit rien) renvoie la raison d'un refus ; un ordre refusé ne
//  change rien. Résultat : {ok:true, retour?, id?} ou {ok:false, motif, code, genre?} (genre : le refus
//  est à dire au joueur local, comme avant ; sans genre, refus muet).
//  Formats : voir travaux/multijoueur (compte rendu des étapes 1 et 2) et la liste ci-dessous.
// =====================================================================
const TYPES_ORDRES = ['droit', 'attaqueDeplacement', 'arret', 'ralliement', 'construire', 'produire', 'retirer',
  'pouvoir', 'pause', 'abandon', 'alliance', 'proposerTreve', 'fabriquerMissile', 'tirGalerie', 'fabriquerMunition', 'repondreInterception',
  'fabriquerMissileLourd', 'capturer', 'occuper', 'sortir', 'lancerSatellite', 'rechercherModele'];
// Bâtiments d'IA, lot IA 2 : 'rechercherModele' {id (laboratoire)} ; HORS LIGNE seulement : pas de code réseau
// (CODES_ORDRES), ordreVersReseau rend null ; refusé sans le réglage.
// Lanceur de satellites (décembre 2026) : 'lancerSatellite' {id} ; code réseau 'satellite' ; refusé brouillard décoché.
// Immeubles (28 novembre 2026, lot 4) : 'occuper' {ids (fantassins de combat), cibleId (immeuble)} et 'sortir'
// {cibleId (immeuble à soi)} ; le clic droit de fantassins sur un immeuble occupable mène à 'occuper'
// (appliquerOrdreDroit), le bouton « Faire sortir » de la fiche à 'sortir', et l'ordinateur s'en sert (immeublesIA).
// En ligne depuis le 29 novembre 2026 (phase 2) : codes réseau 'occuper' et 'sortir', contrôlés chez l'invité sur l'état
// affiché, puis validés de nouveau par l'hôte comme tout ordre.
// Extracteurs (25 novembre 2026, lot 3) : 'capturer' {ids (ouvriers), cibleId (extracteur)} ; le clic droit d'ouvriers
// sur un extracteur neutre ou ennemi y mène aussi (appliquerOrdreDroit), et l'ordinateur s'en sert (captureIA). En
// ligne depuis le 26 novembre 2026 (grande carte) : code réseau 'capturer', contrôlé chez l'invité sur l'état affiché,
// puis validé de nouveau par l'hôte comme tout ordre.
// Lot B (cahier § 12.1) : 'fabriquerMissileLourd' {id} ; code réseau 'fabLourd' depuis le 22 novembre 2026 (§ 12.7),
// accepté en ligne quand l'hôte a coché « Galeries de tir ». 'fabriquerMunition' vaut pour les deux batteries, et
// 'tirGalerie' tire ce que la galerie contient (légers ou lourd).
// Défense antimissile (19 novembre 2026) : 'fabriquerMunition' {id} et 'repondreInterception' {oui, cle?} sont,
// comme les ordres des galeries, des ordres de la partie locale : sans code réseau, refusés en ligne.
// Galeries de tir (novembre 2026) : 'fabriquerMissile' {id} et 'tirGalerie' {id, x, y}. Depuis le 20 novembre 2026
// (galeries en ligne), ces quatre ordres ont un code réseau (CODES_ORDRES : fabMissile, tirGalerie, fabMunition,
// repInter) et passent en ligne quand l'hôte a coché « Galeries de tir » (galeriesActives) ; sinon refusés, chez
// l'hôte comme chez l'invité.
// Réservés au joueur local (en ligne : l'hôte) : pause, abandon de sa propre partie, décisions du mode
// Surprises (désactivé en ligne).
const ORDRES_LOCAUX = ['pause', 'abandon', 'alliance', 'proposerTreve'];
const MAX_IDS_ORDRE = 200;
const estEntier = v => typeof v === 'number' && Number.isInteger(v);
const estNombre = v => typeof v === 'number' && isFinite(v);
function dansCarte(x, y){ return estNombre(x) && estNombre(y) && x >= 0 && y >= 0 && x <= LARG && y <= HAUT; }
function entiteParId(id){
  if(!estEntier(id)) return null;
  for(const e of ents) if(e.id === id) return e;
  return null;
}
// Entités désignées par un ordre : toutes doivent exister, vivre et appartenir au camp (genre : 'unite' ou
// 'batiment' exigé). Renvoie la liste (dans l'ordre des ids) ou le motif du refus (chaîne).
function entitesDeLOrdre(camp, ids, genre){
  if(!Array.isArray(ids) || !ids.length) return 'Aucune entité désignée.';
  if(ids.length > MAX_IDS_ORDRE) return 'Trop d’entités dans un seul ordre.';
  const vus = new Set();
  for(const id of ids){
    if(!estEntier(id)) return 'Identifiant d’entité invalide.';
    if(vus.has(id)) return 'Identifiant en double.';
    vus.add(id);
  }
  const parId = new Map();
  for(const e of ents) if(vus.has(e.id)) parId.set(e.id, e);
  const liste = [];
  for(const id of ids){
    const e = parId.get(id);
    if(!e) return 'Entité inconnue (' + id + ').';
    if(e.mort) return 'Entité détruite (' + id + ').';
    if(e.camp !== camp) return 'Entité d’un autre camp (' + id + ').';
    if(genre && e.est !== genre) return genre === 'unite' ? 'Cet ordre ne s’adresse qu’à des unités.' : 'Cet ordre ne s’adresse qu’à des bâtiments.';
    liste.push(e);
  }
  return liste;
}
// Bâtiments finis d'un camp capables de produire ce type d'unité (camp local par défaut : barre de construction).
function producteursDe(type, camp){
  camp = camp || campJoueur;
  const F = faction(camp);
  return ents.filter(b => b.est === 'batiment' && b.camp === camp && !b.mort && !b.enCours && (F.production[b.type] || []).includes(type));
}
// Validation (pure). Renvoie {motif, code, genre?} en cas de refus, sinon les données résolues pour
// appliquerOrdre (entités, cible, bâtiment, ouvriers).
function validerOrdre(camp, o){
  const non = (motif, code, genre) => ({motif, code:code || 'invalide', genre});
  if(!o || typeof o !== 'object' || Array.isArray(o)) return non('Ordre illisible.');
  const t = o.type;
  if(typeof t !== 'string' || !TYPES_ORDRES.includes(t)) return non('Type d’ordre inconnu.');
  if(typeof camp !== 'string' || !CAMPS_JOUEURS.includes(camp) || !camps[camp]) return non('Camp inconnu.');
  const C = camps[camp];
  if(ORDRES_LOCAUX.includes(t) && camp !== campLocal()) return non('Ordre réservé au joueur local.', 'reserve');
  // (Pas d'exigence sur enJeu : les simulations de test, missions comprises, tournent avant l'écran de jeu.)
  if(t === 'pause') return o.oui === undefined || typeof o.oui === 'boolean' ? {} : non('Champ « oui » invalide.');
  if(partieFinie) return non('La partie est terminée.', 'finie');
  if(t === 'abandon') return {};
  if(t === 'alliance'){
    if(typeof o.oui !== 'boolean') return non('Champ « oui » invalide.');
    return surprise.etat === 'dialogue' ? {} : non('Aucune alliance à décider.', 'etat');
  }
  if(surprise.gel) return non('Partie figée (cinématique ou dialogue).', 'gel');
  if(C.elimine) return non('Ce camp est éliminé : il ne donne plus d’ordre.', 'elimine');
  if(t === 'proposerTreve') return surprise.etat === 'combat' && !alliance ? {} : non('Aucune trêve à proposer.', 'etat');
  // Cible désignée : absente (undefined) = à chercher sous (x, y) pour le clic droit, aucune pour les autres.
  const cibleDe = () => {
    if(o.cibleId === undefined) return {cible:t === 'droit' ? undefined : null};
    if(o.cibleId === null) return {cible:null};
    const c = entiteParId(o.cibleId);
    return c && !c.mort ? {cible:c} : {motif:'Cible inconnue ou détruite.'};
  };
  switch(t){
    case 'droit': case 'attaqueDeplacement': {
      const l = entitesDeLOrdre(camp, o.ids, t === 'attaqueDeplacement' ? 'unite' : null);
      if(typeof l === 'string') return non(l, 'entites');
      if(!dansCarte(o.x, o.y)) return non('Coordonnées hors de la carte.', 'coordonnees');
      const c = cibleDe(); if(c.motif) return non(c.motif, 'cible');
      // Galerie de tir (novembre 2026) : on ne peut pas attaquer une galerie adverse fermée. L'ordre n'est pas
      // refusé (les unités resteraient sur place, alors que la parade est justement de l'attendre devant) :
      // il devient un déplacement, ou une attaque-déplacement, vers le point, sans cible, avec un mot au
      // joueur. Les unités tireront d'elles-mêmes à l'ouverture. Seulement si l'ordre est bien une attaque
      // (au moins une unité armée) ; sans galerie, ne change rien.
      // (Brouillard : une galerie que l'équipe ne connaît pas ne déclenche pas ce message, qui la révélerait.)
      const vise = !galeriesActives() ? null : cibleOrdre(camp, o, c.cible !== undefined ? c.cible : entiteSous(o.x, o.y));
      if(vise && galerieFermee(vise) && hostile(camp, vise.camp) && l.some(e => e.est === 'unite' && e.def.arme && !e.def.ouvrier))
        return {entites:l, cible:null, avis:'Galerie fermée : intouchable. Vos unités l’attendront devant.'};
      return {entites:l, cible:c.cible};
    }
    case 'arret': {
      const l = entitesDeLOrdre(camp, o.ids, 'unite');
      return typeof l === 'string' ? non(l, 'entites') : {entites:l};
    }
    case 'ralliement': {
      const l = entitesDeLOrdre(camp, o.ids, 'batiment');
      if(typeof l === 'string') return non(l, 'entites');
      return dansCarte(o.x, o.y) ? {entites:l} : non('Coordonnées hors de la carte.', 'coordonnees');
    }
    case 'construire': {
      const D = typeof o.bat === 'string' && Object.prototype.hasOwnProperty.call(BATIMENTS, o.bat) ? BATIMENTS[o.bat] : null;
      if(!D || !batimentsConstructibles(faction(camp)).includes(o.bat) || !autorise('batiments', o.bat)) return non('Bâtiment impossible pour ce camp.', 'type');
      if(!estEntier(o.c) || !estEntier(o.r)) return non('Case invalide.', 'coordonnees');
      // Mêmes contrôles et même ordre que l'ancien tenterPlacement (messages identiques).
      if(!emplacementVu(camp, o.bat, o.c, o.r)) return non(MOTIF_HORS_DE_VUE, 'emplacement', 'alerte');   // brouillard : avant tout contrôle qui renseignerait
      if(!emplacementValide(o.bat, o.c, o.r, false)) return non('Emplacement impossible.', 'emplacement', 'alerte');
      if(C.reserves < D.cout) return non('Réserves insuffisantes.', 'reserves', 'alerte');
      if(D.requiert && !ents.some(b => b.camp === camp && b.type === D.requiert && !b.enCours && !b.mort))
        return non('Nécessite : ' + BATIMENTS[D.requiert].nom + '.', 'requis', 'alerte');
      // Galerie de tir (novembre 2026) : une seule par camp ; défense antimissile (19 novembre 2026) : une batterie,
      // trois radars ; chantiers compris (code 'requis' : fin du placement, même avec Maj).
      const limite = empechementLimite(camp, o.bat);
      if(limite) return non(limite, 'requis', 'alerte');
      let ouvriers;
      if(o.ouvrierIds === undefined || (Array.isArray(o.ouvrierIds) && !o.ouvrierIds.length)){
        const u = ouvrierPour((o.c + D.taille/2)*TUILE, (o.r + D.taille/2)*TUILE, camp);
        if(!u) return non('Aucun ouvrier pour construire : formez-en un au QG (onglet Infanterie).', 'ouvrier', 'alerte');
        ouvriers = [u];
      } else {
        ouvriers = entitesDeLOrdre(camp, o.ouvrierIds, 'unite');
        if(typeof ouvriers === 'string') return non(ouvriers, 'entites');
        if(!ouvriers.every(u => u.def.ouvrier)) return non('Seuls les ouvriers construisent.', 'entites');
      }
      return {ouvriers, D};
    }
    case 'produire': case 'retirer': {
      const u = o.unite;
      if(typeof u !== 'string' || !Object.prototype.hasOwnProperty.call(UNITES, u)) return non('Type d’unité inconnu.', 'type');
      let b = null;
      if(o.batId !== undefined){
        const l = entitesDeLOrdre(camp, [o.batId], 'batiment');
        if(typeof l === 'string') return non(l, 'entites');
        b = l[0];
      }
      if(t === 'retirer'){
        if(b) return b.file.includes(u) ? {bat:b} : non('Ce type n’est pas dans la file de ce bâtiment.', 'file');
        // Sans bâtiment désigné : le producteur qui en a le plus en file (ancienne barre de construction).
        let best = null, bk = 0;
        for(const p of producteursDe(u, camp)){ const k = p.file.filter(x => x === u).length; if(k > bk){ bk = k; best = p; } }
        return best ? {bat:best} : non('Aucune commande de ce type à retirer.', 'file');
      }
      if(!autorise('unites', u)) return non('Unité non autorisée.', 'type');
      if(b){
        if(b.enCours) return non('Bâtiment en construction.', 'enCours');
        if(!(faction(camp).production[b.type] || []).includes(u)) return non('Ce bâtiment ne produit pas ce type d’unité.', 'type');
      } else {
        // Sans bâtiment désigné : le producteur le moins chargé (pour un avion : parmi les aéroports qui ont
        // encore une place), comme l'ancienne barre de construction.
        let prods = producteursDe(u, camp).filter(p => p.file.length < 5);
        if(UNITES[u].avion) prods = prods.filter(p => !aeroportPlein(p));
        if(UNITES[u].forme === 'helico') prods = prods.filter(p => !helicosPlein(p));
        prods.sort((a, c) => a.file.length - c.file.length);
        if(!prods.length) return non('Aucun bâtiment ne peut produire ce type maintenant.', 'producteur');
        b = prods[0];
      }
      const m = empechementProduction(b, u);
      if(m) return non(m, 'production', m === MOTIF_RESERVES ? 'alerte' : 'info');
      return {bat:b};
    }
    case 'pouvoir': {
      if(typeof o.cle !== 'string') return non('Pouvoir inconnu.', 'pouvoir');
      const P = (POUVOIRS[C.faction] || []).find(p => p.cle === o.cle);
      if(!P) return non('Pouvoir inconnu pour ce camp.', 'pouvoir');
      if(P.cible && (typeof o.x !== 'number' || typeof o.y !== 'number')) return non('Cible du pouvoir manquante.', 'coordonnees');
      // Même ordre que activerPouvoir : d'abord l'effet possible (message), puis points et recharge (muets).
      const e = empechementPouvoir(camp, P, o.x, o.y);
      if(e) return non(e, 'pouvoir', 'alerte');
      if(!pouvoirsActifs[camp]) return non('Pouvoirs désactivés pour ce camp.', 'pouvoir');
      if(C.points < P.cout) return non('Points de commandement insuffisants.', 'points');
      if((C.recharges[o.cle] || 0) > 0) return non('Pouvoir en recharge.', 'recharge');
      return {P};
    }
    // Galeries de tir (novembre 2026) : mêmes contrôles que le moteur (empechementFabrication,
    // empechementTirGalerie), faits ici avant tout prélèvement ; refus dit au joueur (genre 'alerte').
    case 'fabriquerMissile': case 'tirGalerie': {
      if(!galeriesActives()) return non(MOTIF_SANS_GALERIES, 'galerie', 'alerte');
      const l = entitesDeLOrdre(camp, [o.id], 'batiment');
      if(typeof l === 'string') return non(l, 'entites');
      const b = l[0];
      if(!estGalerie(b)) return non('Ce bâtiment n’est pas une galerie de tir.', 'type', 'alerte');
      if(t === 'fabriquerMissile'){
        const m = empechementFabrication(b);
        return m ? non(m, m === MOTIF_RESERVES ? 'reserves' : 'galerie', 'alerte') : {bat:b};
      }
      if(!estNombre(o.x) || !estNombre(o.y)) return non('Cible du tir manquante.', 'coordonnees', 'alerte');
      const m = empechementTirGalerie(b, o.x, o.y);
      return m ? non(m, dansCarte(o.x, o.y) ? 'galerie' : 'coordonnees', 'alerte') : {bat:b};
    }
    // Missile lourd (21 novembre 2026) : mêmes contrôles que le moteur (empechementFabricationLourd), avant tout
    // prélèvement (propriété, galerie vide, réserves).
    case 'fabriquerMissileLourd': {
      if(!galeriesActives()) return non(MOTIF_SANS_GALERIES, 'galerie', 'alerte');
      const l = entitesDeLOrdre(camp, [o.id], 'batiment');
      if(typeof l === 'string') return non(l, 'entites');
      const b = l[0];
      if(!estGalerie(b)) return non('Ce bâtiment n’est pas une galerie de tir.', 'type', 'alerte');
      const m = empechementFabricationLourd(b);
      return m ? non(m, m === MOTIF_RESERVES ? 'reserves' : 'galerie', 'alerte') : {bat:b};
    }
    // Défense antimissile (19 novembre 2026) : mêmes contrôles que le moteur (empechementMunition, proposition encore
    // ouverte), faits ici avant tout prélèvement.
    case 'fabriquerMunition': {
      if(!galeriesActives()) return non(MOTIF_SANS_GALERIES, 'galerie', 'alerte');
      const l = entitesDeLOrdre(camp, [o.id], 'batiment');
      if(typeof l === 'string') return non(l, 'entites');
      const b = l[0];
      // (21 novembre 2026 : Parasol ou Zénith.)
      if(!estBatterie(b)) return non('Ce bâtiment n’est pas une Batterie Parasol.', 'type', 'alerte');
      const m = empechementMunition(b);
      return m ? non(m, m === MOTIF_RESERVES ? 'reserves' : 'defense', 'alerte') : {bat:b};
    }
    // Lanceur de satellites (décembre 2026) : mêmes contrôles que le moteur (empechementSatellite), avant tout prélèvement.
    case 'lancerSatellite': {
      if(!brouillardActif()) return non(MOTIF_SANS_BROUILLARD, 'satellite', 'alerte');
      const l = entitesDeLOrdre(camp, [o.id], 'batiment');
      if(typeof l === 'string') return non(l, 'entites');
      const b = l[0];
      if(!estLanceur(b)) return non('Ce bâtiment n’est pas un lanceur de satellites.', 'type', 'alerte');
      const m = empechementSatellite(b);
      return m ? non(m, m === MOTIF_RESERVES ? 'reserves' : 'satellite', 'alerte') : {bat:b};
    }
    // Laboratoire d'IA (lot IA 2) : mêmes contrôles que le moteur (empechementRecherche), avant tout prélèvement.
    case 'rechercherModele': {
      if(!calculActif()) return non(MOTIF_SANS_CALCUL, 'calcul', 'alerte');
      const l = entitesDeLOrdre(camp, [o.id], 'batiment');
      if(typeof l === 'string') return non(l, 'entites');
      const b = l[0];
      if(!b.def.calcul || b.def.calcul.genre !== 'laboratoire') return non('Ce bâtiment n’est pas un laboratoire d’IA.', 'type', 'alerte');
      const m = empechementRecherche(b);
      return m ? non(m, m === MOTIF_RESERVES ? 'reserves' : 'calcul', 'alerte') : {bat:b};
    }
    case 'capturer': {
      const l = entitesDeLOrdre(camp, o.ids, 'unite');
      if(typeof l === 'string') return non(l, 'entites');
      if(!l.every(u => u.def.ouvrier)) return non('Seuls les ouvriers capturent une pompe.', 'entites', 'alerte');
      const c = cibleDe(); if(c.motif) return non(c.motif, 'cible');
      const m = refusCapture(camp, c.cible);
      return m ? non(m, 'cible', 'alerte') : {entites:l, cible:c.cible};
    }
    // Immeubles (28 novembre 2026, lot 4) : mêmes contrôles que le moteur (refusOccuper), refus dit en clair.
    case 'occuper': {
      const l = entitesDeLOrdre(camp, o.ids, 'unite');
      if(typeof l === 'string') return non(l, 'entites');
      if(!l.every(admisImmeuble)) return non('Seule l’infanterie de combat entre dans un immeuble (ni ouvrier, ni soigneur, ni véhicule).', 'entites', 'alerte');
      const c = cibleDe(); if(c.motif) return non(c.motif, 'cible');
      const m = refusOccuper(camp, c.cible);
      return m ? non(m, 'cible', 'alerte') : {entites:l, cible:c.cible};
    }
    case 'sortir': {
      const c = cibleDe(); if(c.motif) return non(c.motif, 'cible');
      const b = c.cible;
      if(!estImmeuble(b)) return non('Seul un immeuble se vide de ses occupants.', 'cible', 'alerte');
      if(b.ruine) return non('Cet immeuble est en ruine.', 'cible', 'alerte');
      if(b.camp !== camp) return non('Cet immeuble n’est pas à vous.', 'cible', 'alerte');
      if(!b.occupants.length) return non('Personne à faire sortir.', 'cible', 'alerte');
      return {cible:b};
    }
    case 'repondreInterception': {
      if(!galeriesActives()) return non(MOTIF_SANS_GALERIES, 'galerie', 'alerte');
      if(typeof o.oui !== 'boolean') return non('Champ « oui » invalide.');
      if(o.cle !== undefined && typeof o.cle !== 'string') return non('Proposition inconnue.', 'etat');
      const E = C.interception;
      const p = !E ? null : o.cle === undefined ? propositionOuverte(camp)
        : Object.prototype.hasOwnProperty.call(E.propositions, o.cle) ? E.propositions[o.cle] : null;
      if(!p || !galerieDeProposition(p)) return non('Aucune interception à décider.', 'etat');
      if(!batterieDe(camp, p.genre)) return non(p.genre === 'zenith' ? 'Aucune Batterie Zénith en service.' : 'Aucune Batterie Parasol en service.', 'etat');
      return {};
    }
  }
  return non('Type d’ordre inconnu.');
}
function executerOrdre(camp, ordre){
  // Invité (étape 5) : rien n'est appliqué ici, l'ordre part chez l'hôte, qui le valide pour le camp du siège.
  if(roleMonde === 'invite') return envoyerOrdreInvite(camp, ordre);
  let v;
  try { v = validerOrdre(camp, ordre); }
  catch(err){ v = {motif:'Ordre illisible.', code:'invalide'}; }
  if(v.motif) return {ok:false, motif:v.motif, code:v.code, genre:v.genre};
  return appliquerOrdre(camp, ordre, v);
}
// Cible d'un ordre « droit » ou « attaqueDeplacement » compte tenu du brouillard de guerre (décembre 2026).
// cible : celle de validerOrdre (undefined = à chercher sous le point, pour le clic droit). Brouillard décoché, ou
// camp tenu par un ordinateur voyant : rendue telle quelle. Sinon la cible est résolue ici, et une cible hostile
// inconnue de l'équipe (cibleConnue) devient null : l'ordre se réduit à un déplacement.
function cibleOrdre(camp, o, cible){
  if(!brouillardActif() || (camps[camp].ia && !ordinateurAveugle(camp))) return cible;
  const c = cible === undefined ? entiteSous(o.x, o.y) : cible;
  return c && hostile(camp, c.camp) && !cibleConnue(camp, c) ? null : c;
}
// Application d'un ordre déjà validé (v : données de validerOrdre).
function appliquerOrdre(camp, o, v){
  const fait = (retour, plus) => Object.assign({ok:true}, retour ? {retour} : null, plus || null);
  if(v.avis) notifier(camp, v.avis);   // ordre accepté mais transformé (galerie adverse fermée) : on le dit
  switch(o.type){
    // Brouillard de guerre (décembre 2026) : un ennemi que l'équipe ne voit pas et ne connaît pas ne peut pas être
    // désigné (clic sur la minicarte, ordre d'un invité) : l'ordre devient un déplacement vers le point. Décoché :
    // cibleOrdre rend v.cible tel quel.
    case 'droit': return fait(appliquerOrdreDroit(camp, v.entites, o.x, o.y, cibleOrdre(camp, o, v.cible)));
    case 'attaqueDeplacement': {
      const unites = v.entites.filter(e => !e.def.ouvrier && (e.def.arme || e.def.repare)), cible = cibleOrdre(camp, o, v.cible);
      if(cible && hostile(camp, cible.camp)){ for(const u of unites) if(u.def.arme && peutCibler(u, cible)){ u.ordre = {type:'attaquer', cible}; u.cible = cible; } }
      else ordonnerFormation(unites, o.x, o.y, 'attaqueDeplacement');
      return fait([{x:o.x, y:o.y, couleur:'#ff6b4a'}]);
    }
    case 'arret':
      for(const u of v.entites){
        u.ordre = null; u.cible = null; u.chemin = null;
        if(u.def.collecteur) u.gare = true;   // garé : il ne reprend la récolte que sur un nouvel ordre
        // Un avion ne s'arrête pas en l'air : il oublie son point d'attente et rentre se poser.
        if(u.def.avion){ u.attente = null; u.passe = null; if(u.phase !== 'sol') u.ordre = {type:'rentrer'}; }
      }
      return fait();
    case 'ralliement':
      for(const b of v.entites) if(!b.def.arme && !b.def.immeuble) b.rally = {x:o.x, y:o.y};   // (immeuble, lot 4 : jamais de ralliement)
      return fait([{x:o.x, y:o.y, couleur:'#7dff8a'}]);
    case 'construire': {
      const b = construireBatiment(camp, o.bat, o.c, o.r, v.ouvriers);
      return b ? fait(null, {id:b.id}) : {ok:false, motif:'Réserves insuffisantes.', code:'reserves', genre:'alerte'};
    }
    case 'produire': return commander(v.bat, o.unite) ? fait(null, {id:v.bat.id}) : {ok:false, motif:'Commande refusée.', code:'production'};
    case 'retirer': retirerDeFile(v.bat, o.unite); return fait(null, {id:v.bat.id});
    case 'pouvoir': {
      const ok = v.P.cible ? activerPouvoir(camp, o.cle, o.x, o.y) : activerPouvoir(camp, o.cle);
      return ok ? fait() : {ok:false, motif:'Pouvoir indisponible.', code:'pouvoir'};
    }
    case 'pause': if(o.oui === undefined || o.oui !== enPause) basculerPause(); return fait();
    case 'abandon':
      if(MISSION){ finMission(false, 'Mission abandonnée.'); MS.fin.immediat = true; verifierDebriefing(); }
      else if(modeReseau === 'hote') quitterPartieReseau();   // l'hôte ferme le salon avant de partir (fin pour tous)
      else location.href = location.pathname;
      return fait();
    case 'alliance': repondreAlliance(o.oui); return fait();
    case 'proposerTreve': proposerAlliance(); return fait();
    case 'fabriquerMissile': return commanderMissile(v.bat) ? fait(null, {id:v.bat.id}) : {ok:false, motif:'Commande refusée.', code:'galerie'};
    case 'tirGalerie': return ouvrirGalerie(v.bat, o.x, o.y) ? fait(null, {id:v.bat.id}) : {ok:false, motif:'Tir refusé.', code:'galerie'};
    case 'fabriquerMissileLourd': return commanderMissileLourd(v.bat) ? fait(null, {id:v.bat.id}) : {ok:false, motif:'Commande refusée.', code:'galerie'};
    case 'fabriquerMunition': return commanderMunition(v.bat) ? fait(null, {id:v.bat.id}) : {ok:false, motif:'Commande refusée.', code:'defense'};
    case 'lancerSatellite': return commanderSatellite(v.bat) ? fait(null, {id:v.bat.id}) : {ok:false, motif:'Commande refusée.', code:'satellite'};
    case 'rechercherModele': return commanderRecherche(v.bat) ? fait(null, {id:v.bat.id}) : {ok:false, motif:'Commande refusée.', code:'calcul'};
    case 'repondreInterception': return repondreInterception(camp, o.oui, o.cle) ? fait() : {ok:false, motif:'Réponse refusée.', code:'etat'};
    case 'capturer': return fait(ordonnerCapture(v.entites, v.cible));
    case 'occuper': return fait(ordonnerOccupation(v.entites, v.cible));
    case 'sortir': { const l = viderImmeuble(v.cible); return fait([{x:v.cible.x, y:v.cible.y, couleur:'#7dff8a'}], {n:l.length}); }
  }
  return {ok:false, motif:'Type d’ordre inconnu.', code:'invalide'};
}
// Retrait d'une commande (la dernière de ce type) : réserves rendues au camp du bâtiment ; si c'était
// celle en cours, son avancement repart de zéro. Seule version (avant : deux copies, dont celle du
// panneau qui remboursait camps[campJoueur]).
function retirerDeFile(b, type){
  const i = b.file.lastIndexOf(type);
  if(i < 0) return false;
  b.file.splice(i, 1);
  if(camps[b.camp]) camps[b.camp].reserves += UNITES[type].cout;
  if(i === 0) b.prodT = 0;
  return true;
}
// Ordre « capturer » donné à des ouvriers (déjà validé) ; renvoie la marque au sol.
function ordonnerCapture(ouvriers, b){
  for(const u of ouvriers){ u.ordre = {type:'capturer', bat:b}; u.cible = null; u.chemin = null; }
  return [{x:b.x, y:b.y, couleur:'#ffd27a'}];
}
// Ordre « occuper » donné à des fantassins (déjà validé) ; renvoie la marque au sol.
function ordonnerOccupation(unites, b){
  for(const u of unites){ u.ordre = {type:'occuper', bat:b}; u.cible = null; u.chemin = null; }
  return [{x:b.x, y:b.y, couleur:'#7dff8a'}];
}
// Clic droit intelligent (ancien ordreDroit, pour un camp et des entités déjà validées). Renvoie les marques
// au sol à montrer au joueur qui a donné l'ordre.
function appliquerOrdreDroit(camp, mes, x, y, cibleForcee){
  const retour = [];
  const unites = mes.filter(e => e.est === 'unite');
  if(!unites.length){
    for(const b of mes) if(b.est === 'batiment' && !b.def.arme && !estAnnexe(b)) b.rally = {x, y};   // (extracteur, immeuble : ils ne produisent rien)
    retour.push({x, y, couleur:'#7dff8a'});
    return retour;
  }
  const cible = cibleForcee !== undefined ? cibleForcee : entiteSous(x, y);
  const n = noeuds.find(k => k.reste > 0 && Math.hypot(k.x-x, k.y-y) < k.rayon+10);
  const ouvriers = unites.filter(u => u.def.ouvrier), collecteurs = unites.filter(u => u.def.collecteur);
  // Extracteur neutre ou ennemi (25 novembre 2026, lot 3) : les ouvriers vont le capturer ; les autres unités gardent
  // leur comportement habituel (attaque s'il est ennemi, déplacement sinon). Sans extracteur, rien ne change.
  // Immeuble neutre, ou déjà à soi (28 novembre 2026, lot 4) : l'infanterie de combat sélectionnée y entre ; les autres
  // unités gardent leur comportement habituel. Immeuble tenu par l'ennemi : le clic droit reste « attaquer » (plus bas).
  // Refus (plein, ruine, allié) : dit au joueur, puis l'ordre suit son cours normal (déplacement). Sans immeuble, rien ne change.
  if(estImmeuble(cible) && !hostile(camp, cible.camp)){
    const fantassins = unites.filter(admisImmeuble);
    const m = fantassins.length ? refusOccuper(camp, cible) : null;
    if(fantassins.length && !m){
      const marques = ordonnerOccupation(fantassins, cible), autres = unites.filter(u => !admisImmeuble(u));
      return autres.length ? marques.concat(appliquerOrdreDroit(camp, autres, x, y, cible)) : marques;
    }
    if(m) notifier(camp, m);
  }
  if(ouvriers.length && estExtracteur(cible) && !refusCapture(camp, cible)){
    const marques = ordonnerCapture(ouvriers, cible);
    const autres = unites.filter(u => !u.def.ouvrier);
    return autres.length ? marques.concat(appliquerOrdreDroit(camp, autres, x, y, cible)) : marques;
  }
  for(const u of collecteurs) u.gare = false;   // tout nouvel ordre lève l'arrêt
  let reste = unites;
  // Réparateur sur un allié qu'il ne sait pas soigner (13 novembre 2026 : l'ordre était ignoré sans
  // un mot) : on le dit, puis l'ordre suit son cours normal (déplacement).
  const motif = cible ? refusSoin(unites, cible) : null;
  if(motif) notifier(camp, motif);
  if(cible && hostile(camp, cible.camp)){
    const att = unites.filter(u => u.def.arme && peutCibler(u, cible));
    for(const u of att){ u.ordre = {type:'attaquer', cible}; u.cible = cible; u.chemin = null; }
    reste = unites.filter(u => !att.includes(u));
    retour.push({x:cible.x, y:cible.y, couleur:'#ff6b4a'});
  } else if(n && collecteurs.length){
    // Collecteurs sur un champ de minerai : ils y récoltent (les autres unités s'y rendent).
    for(const u of collecteurs){ u.ordre = ordreRecolte(n); if(u.charge >= u.def.capacite) u.ordre.retour = true; u.chemin = null; }
    reste = unites.filter(u => !u.def.collecteur);
    retour.push({x:n.x, y:n.y, couleur:'#5fc3e4'});
  } else if(cible && unites.some(u => u.def.repare && peutSoigner(u, cible))){
    // Réparateurs sur un allié blessé (unité ou bâtiment) : ils vont le soigner ; les autres s'y rendent.
    const soignants = unites.filter(u => u.def.repare && peutSoigner(u, cible));
    for(const u of soignants){ u.ordre = {type:'soigner', cible}; u.cibleSoin = cible; u.chemin = null; }
    reste = unites.filter(u => !soignants.includes(u));
    retour.push({x:cible.x, y:cible.y, couleur:'#7dff8a'});
  } else if(cible && cible.camp === camp && cible.est === 'batiment' && cible.enCours && ouvriers.length){
    for(const u of ouvriers){ u.ordre = {type:'construire', bat:cible}; u.chemin = null; }
    reste = unites.filter(u => !u.def.ouvrier);
  } else if(cible && cible.camp === camp && cible.est === 'batiment' && !cible.enCours && cible.pv < cible.pvMax && !estGalerie(cible) && !estExtracteur(cible) && ouvriers.length){
    // (Galerie de tir, novembre 2026 : jamais réparée ; les ouvriers s'y rendent simplement.)
    for(const u of ouvriers){ u.ordre = {type:'reparer', bat:cible}; u.chemin = null; }
    reste = unites.filter(u => !u.def.ouvrier);
    retour.push({x:cible.x, y:cible.y, couleur:'#7dff8a'});
  } else if(cible && cible.camp === camp && cible.est === 'batiment' && cible.def.depot && !cible.enCours && collecteurs.some(u => u.charge > 0)){
    // Collecteurs sur un dépôt : ils rentrent décharger, puis reprennent la récolte.
    for(const u of collecteurs){ const o = u.ordre && u.ordre.type === 'recolter' ? u.ordre : (u.ordre = ordreRecolte(champPour(u))); o.retour = u.charge > 0; u.chemin = null; }
    reste = unites.filter(u => !u.def.collecteur);
  }
  if(n && ouvriers.length && !collecteurs.length) notifier(camp, 'Les ouvriers ne récoltent pas : produisez des collecteurs au QG.');
  if(reste.length){
    ordonnerFormation(reste, x, y, 'aller');
    retour.push({x, y, couleur:'#7dff8a'});
  }
  return retour;
}

cv.addEventListener('contextmenu', e => e.preventDefault());
cv.addEventListener('mousedown', e => {
  if(!enJeu || partieFinie || surprise.gel) return;
  const m = versMonde(e.clientX, e.clientY);
  souris.mx = m.x; souris.my = m.y;
  if(e.button === 0){
    if(mode && mode.type === 'placer'){ tenterPlacement(); return; }
    if(mode && mode.type === 'pouvoir'){ if(ordonner({type:'pouvoir', cle:mode.cle, x:m.x, y:m.y}).ok) mode = null; return; }
    if(mode && mode.type === 'galerie'){ tirerGalerieVers(m.x, m.y); return; }   // galerie de tir (novembre 2026)
    if(mode && mode.type === 'attaque'){ ordreAttaqueDeplacement(m.x, m.y, entiteSousEcran(e.clientX, e.clientY, true)); mode = null; return; }   // (exact : sans la tolérance de clic)
    souris.bas = true; souris.dx = e.clientX; souris.dy = e.clientY;
  } else if(e.button === 2){
    if(mode){ mode = null; return; }
    ordreDroit(m.x, m.y, entiteSousEcran(e.clientX, e.clientY));
  }
});
addEventListener('mouseup', e => {
  if(e.button !== 0 || !souris.bas) return;
  souris.bas = false;
  if(Math.abs(souris.x-souris.dx) > 5 || Math.abs(souris.y-souris.dy) > 5){
    const x0 = Math.min(souris.x,souris.dx), x1 = Math.max(souris.x,souris.dx), y0 = Math.min(souris.y,souris.dy), y1 = Math.max(souris.y,souris.dy);
    let liste = ents.filter(u => {
      if(u.camp !== campJoueur || u.est !== 'unite') return false;
      const p = surEcran(u);
      return p && p.x >= x0 && p.x <= x1 && p.y >= y0 && p.y <= y1;
    });
    // Cadre de sélection : les combattants passent avant les ouvriers et les collecteurs.
    if(liste.some(u => u.def.arme)) liste = liste.filter(u => u.def.arme || u.def.repare);   // réparateurs : suivent l'armée
    else if(liste.some(u => !u.def.ouvrier)) liste = liste.filter(u => !u.def.ouvrier);
    if(e.shiftKey) liste = [...new Set([...selection.filter(s => s.est === 'unite'), ...liste])];
    selectionner(liste);
  } else {
    const cible = entiteSousEcran(souris.x, souris.y, false, true);   // (brouillard : on ne sélectionne que ce que l'on voit)
    if(!cible) selectionner([]);
    else if(e.shiftKey && cible.camp === campJoueur && cible.est === 'unite' && selection.every(s => s.camp === campJoueur && s.est === 'unite')){
      selectionner(selection.includes(cible) ? selection.filter(s => s !== cible) : [...selection, cible]);
    } else if(e.detail >= 2 && cible.camp === campJoueur && cible.est === 'unite'){
      selectionner(ents.filter(u => {
        if(u.camp !== campJoueur || u.type !== cible.type) return false;
        const p = surEcran(u); return p && p.x > 0 && p.x < largEcran && p.y > 0 && p.y < hautEcran;
      }));
    } else selectionner([cible]);
  }
});
addEventListener('mousemove', e => {
  souris.x = e.clientX; souris.y = e.clientY; souris.dedans = true; souris.sortie = null;
  souris.surInterface = e.target !== cv;   // barre, panneau, minicarte, bandeau... (le calque 2D ne capte rien)
  if(window.R3D && R3D.vue){ const m = versMonde(souris.x, souris.y); souris.mx = m.x; souris.my = m.y; }
  if(souris.miniBas) deplacerCameraMini(e);
});
document.addEventListener('mouseleave', () => { souris.dedans = false; });
document.addEventListener('mouseout', e => {   // curseur sorti de la fenêtre
  if(e.relatedTarget) return;
  souris.dedans = false;
  // Sorti par un bord (hors plein écran : onglets du navigateur en haut, barre des tâches en bas) : le
  // défilement continue quelques secondes dans ce sens, comme si le curseur poussait encore le bord.
  const dx = e.clientX <= 2 ? -1 : e.clientX >= innerWidth - 2 ? 1 : 0, dy = e.clientY <= 2 ? -1 : e.clientY >= innerHeight - 2 ? 1 : 0;
  souris.sortie = (dx || dy) ? {dx, dy, t:performance.now()} : null;
});
addEventListener('blur', () => { souris.dedans = false; souris.sortie = null; });
let survolT = 0;
cv.addEventListener('mousemove', e => {
  if(!enJeu) return;
  const t = performance.now(); if(t - survolT < 80) return; survolT = t;
  poserCurseur(cleCurseur(entiteSousEcran(e.clientX, e.clientY, !!(mode && mode.type === 'attaque'))));   // (attaque-déplacement : visée exacte, comme le clic)
});
// Curseur de la vue selon ce qu'il survole (c : entité sous le curseur, ou null). Renvoie une clé de CURSEURS.
// Ne lit que la sélection, le mode et les tables : s'essaie sans souris.
// (29 novembre 2026, lot « confort », demande du propriétaire : « quand on vise un ennemi le pointeur devient rouge
// pour marquer l'attaque ». Clé « attaque » : viseur rouge, quand un clic donnerait un ordre d'attaque sur c, donc
// sur un ennemi qu'au moins une unité armée du joueur dans la sélection peut viser (peutCibler : pas une galerie
// fermée, pas un avion en vol pour des chars…) ; vaut aussi en attaque-déplacement, touche A. Avant : la croix fine du navigateur, de la couleur du
// système, et dès qu'une unité quelconque était sélectionnée, ouvrier compris.)
function cleCurseur(c){
  // (Immeuble occupable avec de l'infanterie de combat sélectionnée, 28 novembre 2026, lot 4 : curseur « cellule ».)
  if(!mode && estImmeuble(c) && !refusOccuper(campJoueur, c) && selection.some(s => s.camp === campJoueur && admisImmeuble(s))) return 'entree';
  // (Extracteur capturable avec des ouvriers sélectionnés, 25 novembre 2026 : curseur « copie ».)
  if(!mode && estExtracteur(c) && !refusCapture(campJoueur, c) && selection.some(s => s.camp === campJoueur && s.est === 'unite' && s.def.ouvrier)) return 'capture';
  // (Relecture du 29 novembre 2026 : peutCibler, la règle du moteur ; des chars sur un avion en vol, des
  // antiaériens sur un fantassin, une ruine : pas de viseur rouge, le clic ne ferait que déplacer.)
  const attaque = !!c && selection.some(s => s.camp === campJoueur && s.est === 'unite' && !s.mort && !!s.def.arme && peutCibler(s, c));
  if(mode) return mode.type === 'attaque' && attaque ? 'attaque' : 'mode';
  if(attaque) return 'attaque';
  return c ? 'pointe' : 'defaut';
}
// Viseur rouge : image de 32 px, point actif au centre ; la croix du navigateur en repli si l'image est refusée.
const CURSEUR_ATTAQUE = 'url("data:image/svg+xml,' + encodeURIComponent(
  '<svg xmlns="http://www.w3.org/2000/svg" width="32" height="32" viewBox="0 0 32 32">' +
  '<g fill="none" stroke="#1a0503" stroke-width="5" stroke-linecap="round"><circle cx="16" cy="16" r="9"/><path d="M16 2v8M16 22v8M2 16h8M22 16h8"/></g>' +
  '<g fill="none" stroke="#ff3b28" stroke-width="2.5" stroke-linecap="round"><circle cx="16" cy="16" r="9"/><path d="M16 2v8M16 22v8M2 16h8M22 16h8"/></g>' +
  '<circle cx="16" cy="16" r="1.8" fill="#ff3b28"/></svg>') + '") 16 16, crosshair';
const CURSEURS = {entree:'cell', capture:'copy', attaque:CURSEUR_ATTAQUE, mode:'crosshair', pointe:'pointer', defaut:'default'};
let curseurCle = '';   // dernière clé posée (le navigateur réécrit le texte d'une image : on ne relit pas le style)
function poserCurseur(cle){
  if(cle === curseurCle) return;
  curseurCle = cle; cv.style.cursor = CURSEURS[cle] || 'default';
}
// Zoom : multiplie la distance de la caméra, entre les bornes de la vue (les mêmes pour la molette et le clavier).
function zoomer(facteur){
  const v = R3D.vue;
  v.distance = Math.max(v.distanceMin, Math.min(v.distanceMax, v.distance * facteur));
}
cv.addEventListener('wheel', e => {
  e.preventDefault();
  if(!enJeu) return;
  zoomer(e.deltaY > 0 ? 1.12 : 1/1.12);
}, {passive:false});
// Zoom au clavier : + et - (rangée principale et pavé numérique), Page précédente / Page suivante.
// Les touches enfoncées sont suivies par leur position physique (e.code), pour qu'un relâchement de
// Maj avant la touche ne laisse pas le zoom bloqué ; le sens vient du caractère (e.key), qui dépend
// de la disposition du clavier (« = » est la touche « + » sans Maj sur un clavier belge ou américain).
// Valeur : -1 = rapprocher, +1 = éloigner. Zoom progressif, appliqué à chaque image (zoomClavier).
const touchesZoom = {};
const ZOOM_CLAVIER = 1.15;   // la distance est multipliée ou divisée par e^ZOOM_CLAVIER par seconde (environ x 3)
function sensZoomTouche(e){
  if(e.ctrlKey || e.metaKey || e.altKey) return 0;            // Ctrl + « + » : zoom du navigateur
  if(e.code === 'NumpadAdd' || e.key === '+' || e.key === '=' || e.key === 'PageUp') return -1;
  if(e.code === 'NumpadSubtract' || e.key === '-' || e.key === 'PageDown') return 1;
  return 0;
}
function zoomClavier(dt){
  let sens = 0;
  for(const code in touchesZoom) sens += touchesZoom[code];
  if(sens) zoomer(Math.exp(Math.sign(sens) * ZOOM_CLAVIER * dt));
}
addEventListener('blur', () => { for(const code in touchesZoom) delete touchesZoom[code]; });
function deplacerCameraMini(e){
  const r = miniCv.getBoundingClientRect();
  R3D.vue.x = (e.clientX - r.left)/ECH; R3D.vue.y = (e.clientY - r.top)/ECH;
  bornerCamera();
}
miniCv.addEventListener('contextmenu', e => e.preventDefault());
miniCv.addEventListener('mousedown', e => {
  const r = miniCv.getBoundingClientRect();
  // Visée d'une galerie de tir (novembre 2026) : la minicarte désigne la cible (clic gauche) ou annule
  // (clic droit), au lieu de déplacer la vue ou la sélection. Les autres modes gardent leur comportement.
  if(mode && mode.type === 'galerie'){
    if(!enJeu || partieFinie || surprise.gel) return;
    if(e.button === 0) tirerGalerieVers((e.clientX - r.left)/ECH, (e.clientY - r.top)/ECH);
    else if(e.button === 2) mode = null;
    return;
  }
  if(e.button === 0){ souris.miniBas = true; deplacerCameraMini(e); }
  else if(e.button === 2) ordreDroit((e.clientX - r.left)/ECH, (e.clientY - r.top)/ECH);
});
addEventListener('mouseup', () => { souris.miniBas = false; });

// ---------- Groupes d'unités au pavé numérique (29 novembre 2026, lot « confort », décision du propriétaire) ----------
// « Uniquement le pavé, 2 secondes » : une touche 0 à 9 du pavé numérique tenue GROUPE_APPUI_LONG ms enregistre la
// sélection dans ce groupe (le message arrive à 2 s, sans attendre le relâchement) ; un appui court le rappelle, au
// relâchement (au moment de l'appui, on ne sait pas encore s'il sera long). L'ancien Ctrl + chiffre et la rangée de
// chiffres du haut sont supprimés, à sa demande : un clavier sans pavé numérique n'a plus de groupes.
// Les touches sont reconnues par leur position (e.code « Numpad4 »), verrouillage numérique allumé ou non : éteint,
// elles ne font donc plus défiler ni zoomer la vue pendant une partie. Le temps est celui de l'horloge réelle
// (performance.now), pas celui du jeu : les groupes marchent aussi en pause. Les trois fonctions prennent l'heure
// en argument pour s'essayer sans clavier. Forme de « groupes » inchangée : chiffre (texte) -> liste d'unités.
const GROUPE_APPUI_LONG = 2000;
const appuisGroupe = {};   // chiffre -> {t : heure de l'appui (ms), fait : groupe déjà enregistré pendant cet appui}
function chiffrePave(e){ const m = /^Numpad([0-9])$/.exec(e.code || ''); return m ? m[1] : null; }
function touchePaveAdmise(e){
  const champ = e.target && /^(INPUT|SELECT|TEXTAREA)$/.test(e.target.tagName) && e.target.type !== 'range';
  return enJeu && !partieFinie && !surprise.gel && !e.ctrlKey && !e.altKey && !e.metaKey && !champ;
}
function groupeAppui(n, t){ if(!appuisGroupe[n]) appuisGroupe[n] = {t, fait:false}; }
// Appelée à chaque image : enregistre les groupes dont la touche est tenue depuis 2 s.
function groupeTic(t){
  for(const n in appuisGroupe){ const a = appuisGroupe[n]; if(!a.fait && t - a.t >= GROUPE_APPUI_LONG){ a.fait = true; enregistrerGroupe(n); } }
}
function groupeRelache(n, t){
  const a = appuisGroupe[n]; if(!a) return;
  delete appuisGroupe[n];
  if(a.fait) return;
  if(t - a.t >= GROUPE_APPUI_LONG) enregistrerGroupe(n); else rappelerGroupe(n);
}
function annulerAppuisGroupe(){ for(const n in appuisGroupe) delete appuisGroupe[n]; }
// Sans unité à soi dans la sélection : le groupe n'est pas touché (un appui long par mégarde ne l'efface pas).
function enregistrerGroupe(n){
  const l = selection.filter(s => s.camp === campJoueur && s.est === 'unite' && !s.mort);
  if(!l.length){ message('Groupe ' + n + ' inchangé : aucune de vos unités n’est sélectionnée.', 'alerte'); return false; }
  groupes[n] = l;
  message('Groupe ' + n + ' enregistré (' + l.length + (l.length > 1 ? ' unités).' : ' unité).'), 'succes');
  return true;
}
// (u.dans : occupant d'immeuble, lot 4 : gardé dans le groupe, ignoré au rappel, il en refait partie à la sortie.)
function rappelerGroupe(n){
  const g = groupes[n] = (groupes[n] || []).filter(u => !u.mort), v = g.filter(u => !u.dans);
  if(v.length) selectionner(v);
  return v.length;
}
addEventListener('blur', annulerAppuisGroupe);
addEventListener('keydown', e => {
  const pave = chiffrePave(e);
  if(pave !== null && touchePaveAdmise(e)){ e.preventDefault(); if(!e.repeat) groupeAppui(pave, performance.now()); return; }
  touches[e.key] = true;
  const k = e.key.toLowerCase();
  if(k === 'm' && !e.ctrlKey && !e.altKey && !e.metaKey && !(e.target && /^(INPUT|SELECT|TEXTAREA)$/.test(e.target.tagName) && e.target.type !== 'range')){
    basculerMusique(); return;
  }
  if(e.key === 'F8'){ e.preventDefault(); reglerAffichagePerf(!afficherPerf, true); return; }   // affichage des performances
  if(!enJeu || partieFinie) return;
  // Mode Surprises : Échap ou Espace passe la cinématique ; rien d'autre pendant la cinématique ou le dialogue.
  if(surprise.gel){
    if(surprise.etat === 'cinematique' && (k === 'escape' || k === ' ')){ e.preventDefault(); passerCinematique(); }
    return;
  }
  // Zoom au clavier (voir zoomClavier). Pas dans un champ de saisie ; sur le curseur de volume,
  // seules les touches Page sont laissées au curseur (elles en changent la valeur).
  const sensZoom = sensZoomTouche(e), champ = e.target && /^(INPUT|SELECT|TEXTAREA)$/.test(e.target.tagName) ? e.target : null;
  if(sensZoom && (!champ || (champ.type === 'range' && !e.key.startsWith('Page')))){
    touchesZoom[e.code || e.key] = sensZoom;
    e.preventDefault();
    return;
  }
  const fn = /^F([1-4])$/.exec(e.key);
  if(fn && !e.ctrlKey && !e.altKey && !e.metaKey){ e.preventDefault(); choisirOngletFab(ONGLETS_FAB[+fn[1] - 1].cle); return; }
  // Défense antimissile (19 novembre 2026) : I et L ne servent qu'à la fenêtre d'interception ouverte (toucheDefense
  // dit faux sinon, et rien ne change). Jamais dans un champ de saisie ni avec Ctrl, Alt ou Cmd.
  if((k === 'i' || k === 'l') && !champ && !e.ctrlKey && !e.altKey && !e.metaKey && toucheDefense(k)){ e.preventDefault(); return; }
  if(k === 'escape'){ mode = null; }
  else if(k === 'p'){ ordonner({type:'pause'}); }
  else if(k === 's'){ arreter(); }
  else if(k === 'a'){ if(selection.some(u => u.camp === campJoueur && u.est === 'unite' && (u.def.arme || u.def.repare) && !u.def.ouvrier)) mode = {type:'attaque'}; }
  else if(k === 'h'){ const q = ents.find(b => b.camp === campJoueur && b.type === 'qg'); if(q) centrerSur(q.x, q.y); }
  else if(k === ' '){ e.preventDefault(); const al = alerteDe(campLocal()); if(temps - al.t < 60 && alerteMontrable(al)) centrerSur(al.x, al.y); }
  else if(k === 'o' && MISSION){ basculerObjectifs(); }
  // (Groupes : pavé numérique seulement, en tête de cet écouteur ; Ctrl + chiffre et la rangée du haut, supprimés.)
  if(e.key.startsWith('Arrow')) e.preventDefault();
});
addEventListener('keyup', e => {
  touches[e.key] = false; delete touchesZoom[e.code || e.key];
  const pave = chiffrePave(e);
  if(pave !== null && appuisGroupe[pave]){ if(enJeu && !partieFinie && !surprise.gel) groupeRelache(pave, performance.now()); else delete appuisGroupe[pave]; }
});

function centrerSur(x, y){ R3D.vue.x = x; R3D.vue.y = y; bornerCamera(); }
function bornerCamera(){
  const v = R3D.vue;
  v.x = Math.max(0, Math.min(LARG, v.x));
  v.y = Math.max(0, Math.min(HAUT + 200, v.y));
}
// Défilement au bord (option du menu, activée par défaut, mémorisée) : la vue suit le curseur qui touche
// un bord de la fenêtre, diagonales comprises, à une vitesse proportionnée au zoom (comme les flèches).
// Sur la vue 3D, la bande sensible fait BORD_DEFILEMENT px. Sur l'interface (barre du haut, panneau du
// bas, minicarte), seule la toute dernière bande de BORD_INTERFACE px compte : le curseur poussé contre
// le bord de l'écran fait défiler, mais viser un bouton de la barre ou du panneau ne déplace jamais la
// vue (la barre du haut couvre tout le bord supérieur : sans cette bande, impossible de remonter).
// Jamais pendant une pause, un dialogue, une cinématique, ni quand le curseur a quitté la fenêtre.
const BORD_DEFILEMENT = 15, BORD_INTERFACE = 6, SORTIE_DEFILEMENT = 4;   // px, px, secondes
// Animation du fond de l'écran d'accueil : réglage du joueur, mémorisé, désactivé par défaut (voir boucle).
const CLE_ANIMATION_MENU = 'frontDeSel.animationMenu';
let animationMenu = false, menuFixeN = 0, menuFixeT = 0;
try { animationMenu = localStorage.getItem(CLE_ANIMATION_MENU) === 'oui'; } catch(err){ /* sans mémorisation */ }
function reglerAnimationMenu(oui){
  animationMenu = !!oui; menuFixeN = 0;
  try { localStorage.setItem(CLE_ANIMATION_MENU, animationMenu ? 'oui' : 'non'); } catch(err){ /* sans mémorisation */ }
}
const CLE_DEFILEMENT = 'frontDeSel.defilementBord';
let defilementBord = true;
try { defilementBord = localStorage.getItem(CLE_DEFILEMENT) !== 'non'; } catch(err){ /* sans mémorisation */ }
function reglerDefilementBord(oui){
  defilementBord = !!oui;
  try { localStorage.setItem(CLE_DEFILEMENT, oui ? 'oui' : 'non'); } catch(err){}
}
function dialogueOuvert(){
  return ['aide', 'alliance', 'fin', 'menu'].some(id => { const d = el(id); return d && !d.classList.contains('cache'); });
}
// Direction du défilement au bord (fonction pure) : position du curseur, taille de la fenêtre, curseur
// sur l'interface ou non -> {dx, dy} dans {-1, 0, 1}.
function sensBord(x, y, larg, haut, surInterface){
  const m = surInterface ? BORD_INTERFACE : BORD_DEFILEMENT;
  return {dx: x < m ? -1 : x >= larg - m ? 1 : 0, dy: y < m ? -1 : y >= haut - m ? 1 : 0};
}
function deplacerCamera(dt){
  const v = R3D.vue.distance*1.1*dt; let dx = 0, dy = 0;
  if(touches.ArrowLeft) dx -= v; if(touches.ArrowRight) dx += v;
  if(touches.ArrowUp) dy -= v; if(touches.ArrowDown) dy += v;
  if(defilementBord && souris.dedans && document.hasFocus() && !enPause && !partieFinie && !surprise.gel && !dialogueOuvert()){
    const s = sensBord(souris.x, souris.y, innerWidth, innerHeight, souris.surInterface);
    // Diagonale : même vitesse que sur un seul axe.
    const k = s.dx && s.dy ? Math.SQRT1_2 : 1;
    dx += s.dx*v*k; dy += s.dy*v*k;
  } else if(defilementBord && souris.sortie && document.hasFocus() && !enPause && !partieFinie && !surprise.gel && !dialogueOuvert()){
    const s = souris.sortie;
    if(performance.now() - s.t > SORTIE_DEFILEMENT*1000) souris.sortie = null;
    else { const k = s.dx && s.dy ? Math.SQRT1_2 : 1; dx += s.dx*v*k; dy += s.dy*v*k; }
  }
  R3D.vue.x += dx; R3D.vue.y += dy; bornerCamera();
  zoomClavier(dt);
}
function basculerPause(){ enPause = !enPause; el('bPause').textContent = enPause ? 'Reprendre (P)' : 'Pause (P)'; }

// =====================================================================
//  12. MOTEUR DE MISSIONS
//  Une mission (campagnes/<id>.js) décrit le départ, les objectifs et des
//  déclencheurs « quand condition, faire actions ». Le moteur est tolérant :
//  un élément mal écrit est ignoré avec un avertissement en console.
// =====================================================================
let MISSION = null;
const MS = {
  objectifs:[], declencheurs:[], sequences:[], zones:[],
  radio:{file:[], courant:null, finT:0},
  recolte:0, etiquettes:{}, vivants:{}, avertis:new Set(), autorises:null,
  debloques:new Set(),   // « genre:type » réservés à l'escarmouche et ouverts par « deverrouiller » (voir autorise)
  evalT:0, fin:null, victoireDepuis:null, objectifsReplies:false, idsPrevus:new Set(),
};
// Objectifs « de maintien » : satisfaits tant qu'ils n'ont pas échoué.
const TYPES_MAINTIEN = ['proteger'];
const TYPES_OBJECTIFS = ['detruireTout','detruire','proteger','survivre','atteindre','escorter','construire','tenir','recolter'];

function avertir(element, texte){
  const cle = element + '|' + texte;
  if(MS.avertis.has(cle)) return;
  MS.avertis.add(cle);
  console.warn('[Mission ' + (MISSION ? MISSION.id : '?') + '] ' + element + ' : ' + texte);
}
function etiqueter(e, nom){
  if(nom == null || nom === '') return;
  e.nom = String(nom);
  const s = MS.etiquettes[e.nom] || (MS.etiquettes[e.nom] = {total:0, pvMaxTotal:0});
  s.total++;
  s.pvMaxTotal += e.pvMax || 0;   // sert à pvSous « ensemble » (les entités détruites comptent pour 0 PV)
}
// Index des entités vivantes par étiquette (recalculé à chaque évaluation).
function indexerEtiquettes(){
  const v = {};
  for(const e of ents) if(!e.mort && e.nom) (v[e.nom] || (v[e.nom] = [])).push(e);
  MS.vivants = v;
}
const vivantsDe = nom => MS.vivants[nom] || [];
function zoneValide(z, ctx){
  if(z && isFinite(z.x) && isFinite(z.y) && z.r > 0) return true;
  avertir(ctx, 'zone invalide (attendu {x, y, r}) : ' + JSON.stringify(z));
  return false;
}
const dansZone = (e, z) => Math.hypot(e.x - z.x, e.y - z.y) <= z.r + (e.est === 'batiment' ? e.rayon*0.5 : 0);
// Unités (et, avec une étiquette, entités) d'un camp ou d'une étiquette dans une zone.
function compterDansZone(z, camp, nom){
  let n = 0;
  if(nom){ for(const e of vivantsDe(nom)) if(dansZone(e, z)) n++; return n; }
  for(const e of ents) if(!e.mort && e.est === 'unite' && e.camp === camp && dansZone(e, z)) n++;
  return n;
}
function batimentsFinis(camp, type){ return ents.filter(e => !e.mort && e.est === 'batiment' && e.camp === camp && e.type === type && !e.enCours).length; }
function campAEntite(camp, est){ return ents.some(e => !e.mort && e.camp === camp && e.est === est); }
const listeOuVide = v => Array.isArray(v) ? v : [];
const pointDe = p => Array.isArray(p) ? {x:p[0], y:p[1]} : (p && isFinite(p.x) && isFinite(p.y) ? {x:p.x, y:p.y} : null);
const CAMPS_VALIDES = ['J','I','N'];

// ---------- Conditions ----------
function evaluerCondition(q, ctx){
  try {
    if(!q || typeof q !== 'object'){ avertir(ctx, 'condition absente ou invalide'); return false; }
    if('tous' in q) return listeOuVide(q.tous).every(c => evaluerCondition(c, ctx));
    if('un' in q) return listeOuVide(q.un).some(c => evaluerCondition(c, ctx));
    if('temps' in q) return temps >= nombre(q.temps, 0);
    if('zone' in q){
      if(!zoneValide(q.zone, ctx)) return false;
      return compterDansZone(q.zone, q.camp || 'J', q.nom) >= nombre(q.nombre, 1);
    }
    if('detruit' in q){
      const s = MS.etiquettes[q.detruit];
      return !!s && s.total > 0 && vivantsDe(q.detruit).length === 0;
    }
    if('pvSous' in q){
      // Par défaut : vrai dès qu'UNE entité du groupe passe sous le seuil (ou est détruite).
      // Avec « ensemble: true » : PV cumulés du groupe / PV max cumulés (détruites à 0 PV).
      const p = q.pvSous || {}, s = MS.etiquettes[p.nom];
      if(!s) return false;
      const v = vivantsDe(p.nom), ratio = nombre(p.ratio, 0.5);
      if(p.ensemble === true){
        if(!(s.pvMaxTotal > 0)) return false;
        return v.reduce((t, e) => t + Math.max(0, e.pv), 0) / s.pvMaxTotal < ratio;
      }
      if(p.ensemble !== undefined && p.ensemble !== false) avertir(ctx, 'pvSous : « ensemble » attend true ou false');
      return v.length < s.total || v.some(e => e.pv / e.pvMax < ratio);
    }
    if('objectif' in q){
      const o = MS.objectifs.find(x => x.id === q.objectif);
      if(!o){ if(!MS.idsPrevus.has(q.objectif)) avertir(ctx, 'objectif inconnu « ' + q.objectif + ' »'); return false; }
      return o.etat === (q.etat || 'reussi');
    }
    if('campSansBatiment' in q) return !campAEntite(q.campSansBatiment, 'batiment');
    if('campSansUnite' in q) return !campAEntite(q.campSansUnite, 'unite');
    if('construit' in q){
      const c = q.construit || {};
      return batimentsFinis(c.camp || 'J', c.type) >= nombre(c.nombre, 1);
    }
    if('declencheur' in q){
      const d = MS.declencheurs.find(x => x.id === q.declencheur);
      if(!d){ avertir(ctx, 'déclencheur inconnu « ' + q.declencheur + ' »'); return false; }
      return d.executeT != null && temps >= d.executeT + nombre(q.delai, 0);
    }
    avertir(ctx, 'condition inconnue : ' + JSON.stringify(q));
    return false;
  } catch(err){
    avertir(ctx, 'erreur dans la condition ' + JSON.stringify(q) + ' — ' + err.message);
    return false;
  }
}

// ---------- Objectifs ----------
function creerObjectif(def, visible){
  return {id:def.id, def, etat:'actif', visible, debut: visible ? temps : null, cumul:0, arrives:new Set(), nouveauT: visible ? temps : -99};
}
function principal(o){ return o.def.principal !== false; }
function changerEtat(o, etat){
  if(o.etat !== 'actif') return;
  if(MS.fin) return;   // issue de la mission acquise : les objectifs sont figés
  o.etat = etat; o.finT = temps;
  if(!o.visible){ o.visible = true; o.debut = temps; }
  message((etat === 'reussi' ? 'Objectif accompli : ' : 'Objectif échoué : ') + (o.def.texte || o.id), etat === 'reussi' ? 'succes' : 'alerte');
  majObjectifsDOM(true);
}
function ajouterObjectif(def, ctx){
  if(!def || typeof def !== 'object' || !def.id){ avertir(ctx, 'objectif sans identifiant'); return; }
  const existant = MS.objectifs.find(o => o.id === def.id);
  if(existant){
    if(existant.visible){ avertir(ctx, 'objectif « ' + def.id + ' » déjà affiché'); return; }
    Object.assign(existant.def, def);
    existant.visible = true; existant.debut = temps; existant.nouveauT = temps;
  } else {
    if(!TYPES_OBJECTIFS.includes(def.type)) avertir(ctx, 'type d’objectif inconnu « ' + def.type + ' »');
    MS.objectifs.push(creerObjectif(def, true));
  }
  const d = existant ? existant.def : def;
  message('Nouvel objectif : ' + (d.texte || d.id), 'succes');
  majObjectifsDOM(true);
}
const typeConstruit = D => D.batiment || D.typeBatiment || (D.type !== 'construire' ? D.type : null);
function evaluerObjectif(o, dt){
  const D = o.def, ctx = 'objectif « ' + o.id + ' »';
  switch(D.type){
    case 'detruireTout':
      if(!campAEntite(D.camp || 'I', 'batiment')) changerEtat(o, 'reussi');
      break;
    case 'detruire': {
      const s = MS.etiquettes[D.nom];
      if(!s){ avertir(ctx, 'aucune entité étiquetée « ' + D.nom + ' » pour l’instant'); break; }
      if(!vivantsDe(D.nom).length) changerEtat(o, 'reussi');
      break;
    }
    case 'proteger': {
      const s = MS.etiquettes[D.nom];
      if(!s){ avertir(ctx, 'aucune entité étiquetée « ' + D.nom + ' » pour l’instant'); break; }
      if(vivantsDe(D.nom).length < nombre(D.minimum, s.total)) changerEtat(o, 'echoue');
      break;
    }
    case 'survivre':
      if(temps - o.debut >= nombre(D.duree, 60)) changerEtat(o, 'reussi');
      break;
    case 'atteindre':
      if(!zoneValide(D.zone, ctx)) break;
      if(compterDansZone(D.zone, D.camp || 'J', D.nom) >= nombre(D.nombre, 1)) changerEtat(o, 'reussi');
      break;
    case 'escorter': {
      if(!zoneValide(D.zone, ctx)) break;
      const s = MS.etiquettes[D.nom];
      if(!s){ avertir(ctx, 'aucune entité étiquetée « ' + D.nom + ' » pour l’instant'); break; }
      const v = vivantsDe(D.nom);
      for(const e of v) if(dansZone(e, D.zone)) o.arrives.add(e.id);
      const min = Math.min(nombre(D.minimum, s.total), s.total);
      if(o.arrives.size >= min) changerEtat(o, 'reussi');
      else {
        const possibles = new Set(o.arrives); for(const e of v) possibles.add(e.id);
        if(possibles.size < min) changerEtat(o, 'echoue');
      }
      break;
    }
    case 'construire':
      // Le type de bâtiment est dans « batiment » (« type » désigne déjà le genre d'objectif).
      if(!BATIMENTS[typeConstruit(D)]){ avertir(ctx, 'bâtiment à construire inconnu (champ « batiment ») : ' + typeConstruit(D)); break; }
      if(batimentsFinis('J', typeConstruit(D)) >= nombre(D.nombre, 1)) changerEtat(o, 'reussi');
      break;
    case 'tenir': {
      if(!zoneValide(D.zone, ctx)) break;
      const amis = compterDansZone(D.zone, campJoueur);
      const ennemis = ents.some(e => !e.mort && e.est === 'unite' && e.camp !== campJoueur && hostile(e.camp, campJoueur) && e.def.arme && dansZone(e, D.zone));
      o.conteste = amis > 0 && ennemis;
      if(amis > 0 && !ennemis) o.cumul += dt;
      if(o.cumul >= nombre(D.duree, 60)) changerEtat(o, 'reussi');
      break;
    }
    case 'recolter':
      if(MS.recolte >= nombre(D.montant, 1000)) changerEtat(o, 'reussi');
      break;
    default:
      avertir(ctx, 'type d’objectif inconnu « ' + D.type + ' »');
  }
}

// ---------- Actions ----------
function placerUnites(camp, type, nb, x, y, ordre, nom, ctx){
  if(!UNITES[type]){ avertir(ctx, 'type d’unité inconnu « ' + type + ' »'); return []; }
  const res = [], n = Math.max(1, Math.round(nombre(nb, 1))), w = Math.ceil(Math.sqrt(n)), esp = 28;
  for(let i=0;i<n;i++){
    const ox = (i%w - (w-1)/2)*esp, oy = (Math.floor(i/w) - (Math.ceil(n/w)-1)/2)*esp;
    const p = UNITES[type].aerien ? {x:x+ox, y:y+oy} : pointLibre(x+ox, y+oy);
    const u = creerUnite(type, camp, Math.max(4, Math.min(LARG-4, p.x)), Math.max(4, Math.min(HAUT-4, p.y)));
    etiqueter(u, nom);
    if(ordre && (ordre.type === 'aller' || ordre.type === 'attaqueDeplacement') && isFinite(ordre.x) && isFinite(ordre.y)){
      u.ordre = {type:ordre.type, x:ordre.x + ox, y:ordre.y + oy};
      if(camp === 'I' && ordre.type === 'attaqueDeplacement') u.enVague = true;
    } else if(ordre) avertir(ctx, 'ordre invalide : ' + JSON.stringify(ordre));
    res.push(u);
  }
  return res;
}
function placerBatiment(camp, entree, ctx){
  const B = BATIMENTS[entree.type];
  if(!B){ avertir(ctx, 'type de bâtiment inconnu « ' + entree.type + ' »'); return null; }
  const c = Math.round(nombre(entree.c, -1)), r = Math.round(nombre(entree.r, -1));
  if(c < 0 || r < 0 || c + B.taille > COLS || r + B.taille > LIGNES){ avertir(ctx, 'bâtiment hors carte : ' + JSON.stringify(entree)); return null; }
  for(let rr=r; rr<r+B.taille; rr++) for(let cc=c; cc<c+B.taille; cc++)
    if(grille[rr*COLS+cc] === 3){ avertir(ctx, 'bâtiment posé sur un autre : ' + JSON.stringify(entree)); return null; }
  const b = creerBatiment(entree.type, camp, c, r, entree.fini !== false);
  etiqueter(b, entree.nom);
  return b;
}
function campValide(camp, ctx){
  if(CAMPS_VALIDES.includes(camp) && camps[camp]) return true;
  avertir(ctx, 'camp invalide « ' + camp + ' » (attendu J, I ou N)');
  return false;
}
function executerAction(a, seq){
  const ctx = 'déclencheur « ' + seq.source + ' »';
  if(!a || typeof a !== 'object'){ avertir(ctx, 'action invalide'); return; }
  const cles = Object.keys(a);
  if(cles.length !== 1) avertir(ctx, 'une action doit avoir une seule clé : ' + JSON.stringify(a));
  const cle = cles[0], v = a[cle];
  try {
    switch(cle){
      case 'radio':
        if(!v || !v.texte){ avertir(ctx, 'radio sans texte'); break; }
        MS.radio.file.push({qui:v.qui || '', texte:String(v.texte), t:temps, seq});
        if(MS.fin) MS.fin.derniereRepliqueT = temps;   // réplique finale : le plafond se compte d'ici
        break;
      case 'attendre':
        seq.attente = Math.max(0, nombre(v, 0));
        break;
      case 'renforts': {
        if(!v || !campValide(v.camp, ctx)) break;
        const depuis = pointDe(v.depuis);
        if(!depuis){ avertir(ctx, 'renforts sans point de départ (depuis)'); break; }
        const vers = pointDe(v.vers);
        const ordre = vers ? {type:v.ordre === 'attaqueDeplacement' ? 'attaqueDeplacement' : 'aller', x:vers.x, y:vers.y} : null;
        let total = 0, k = 0;
        for(const g of listeOuVide(v.unites)){
          // Les groupes successifs sont légèrement décalés pour ne pas s'empiler.
          const dx = (k % 3 - 1)*60, dy = Math.floor(k/3)*60; k++;
          total += placerUnites(v.camp, g.type, g.nb, depuis.x + dx, depuis.y + dy, ordre && {type:ordre.type, x:ordre.x + dx, y:ordre.y + dy}, v.nom, ctx).length;
        }
        if(total) notifier(v.camp, 'Renforts : ' + total + ' unité' + (total > 1 ? 's' : '') + ' en approche.', 'succes');
        break;
      }
      case 'batiment':
        if(!v || !campValide(v.camp, ctx)) break;
        {
          // Premier QG d'un camp (J ou I) apparu par une action : deux collecteurs l'accompagnent.
          const sansQG = v.type === 'qg' && (v.camp === campJoueur || v.camp === 'I') && !ents.some(b => !b.mort && b.camp === v.camp && b.type === 'qg');
          const b = placerBatiment(v.camp, v, ctx);
          if(b && sansQG && !b.enCours) doterCollecteurs(v.camp, b);
        }
        break;
      case 'objectif':
        if(!v){ avertir(ctx, 'action objectif vide'); break; }
        if(v.ajouter) ajouterObjectif(v.ajouter, ctx);
        else if(v.reussir || v.echouer){
          const id = v.reussir || v.echouer, o = MS.objectifs.find(x => x.id === id);
          if(!o){ avertir(ctx, 'objectif inconnu « ' + id + ' »'); break; }
          changerEtat(o, v.reussir ? 'reussi' : 'echoue');
        } else avertir(ctx, 'action objectif sans ajouter / reussir / echouer');
        break;
      case 'reserves':
        if(!v || !campValide(v.camp, ctx)) break;
        camps[v.camp].reserves = Math.max(0, camps[v.camp].reserves + nombre(v.montant, 0));
        if(nombre(v.montant, 0) > 0) notifier(v.camp,'Réserves reçues : +' + nombre(v.montant, 0) + '.', 'succes');
        break;
      case 'points':
        if(!v || !campValide(v.camp, ctx)) break;
        camps[v.camp].points = Math.max(0, camps[v.camp].points + nombre(v.montant, 0));
        break;
      case 'deverrouiller': {
        if(!v) break;
        // Sans liste « autorises », tout est déjà autorisé, sauf ce qui est réservé à l'escarmouche
        // (aéroport, avions) : ces types-là sont notés dans MS.debloques.
        const noms = [];
        const ouvrir = (genre, t, nom) => {
          const liste = MS.autorises && MS.autorises[genre];
          if(liste){ if(!liste.has(t)){ liste.add(t); noms.push(nom); } }
          else if(RESERVES_ESCARMOUCHE[genre].has(t) && !MS.debloques.has(genre + ':' + t)){ MS.debloques.add(genre + ':' + t); noms.push(nom); }
        };
        for(const t of listeOuVide(v.batiments)){
          if(!BATIMENTS[t]){ avertir(ctx, 'bâtiment inconnu « ' + t + ' »'); continue; }
          ouvrir('batiments', t, BATIMENTS[t].nom);
        }
        for(const t of listeOuVide(v.unites)){
          if(!UNITES[t]){ avertir(ctx, 'unité inconnue « ' + t + ' »'); continue; }
          ouvrir('unites', t, UNITES[t].nom);
        }
        if(noms.length) message('Nouveau : ' + noms.join(', ') + (noms.length > 1 ? ' disponibles.' : ' disponible.'), 'succes');
        signaturePanneau = '';
        break;
      }
      case 'ia':
        if(!v) break;
        configurerIA(v, true);
        break;
      case 'attaque': {
        if(!v || !campValide(v.camp, ctx)) break;
        const vers = pointDe(v.vers);
        if(!vers){ avertir(ctx, 'attaque sans destination (vers)'); break; }
        const liste = v.nom ? vivantsActuels(v.nom).filter(u => u.camp === v.camp)
                            : (v.tous ? ents.filter(e => !e.mort && e.camp === v.camp && e.est === 'unite') : []);
        if(!v.nom && !v.tous) avertir(ctx, 'attaque sans nom ni tous: true');
        const armee = liste.filter(u => u.est === 'unite' && u.def.arme && !u.def.ouvrier);
        armee.forEach(u => {
          u.ordre = {type:'attaqueDeplacement', x:vers.x + (Math.random()-.5)*90, y:vers.y + (Math.random()-.5)*90};
          u.cible = null; u.chemin = null;
          if(v.camp === 'I') u.enVague = true;
        });
        break;
      }
      case 'deplacer': {
        if(!v || !v.nom){ avertir(ctx, 'deplacer sans nom'); break; }
        const pts = listeOuVide(v.chemin).map(pointDe).filter(Boolean);
        if(!pts.length){ avertir(ctx, 'deplacer sans chemin'); break; }
        const liste = vivantsActuels(v.nom).filter(u => u.est === 'unite');
        if(!liste.length) avertir(ctx, 'aucune unité étiquetée « ' + v.nom + ' » à déplacer');
        liste.forEach((u, i) => {
          // Petit décalage par unité pour qu'un groupe ne vise pas exactement le même point.
          const ox = liste.length > 1 ? ((i%3)-1)*22 : 0, oy = liste.length > 1 ? (Math.floor(i/3)%3-1)*22 : 0;
          u.ordre = {type:'chemin', points:pts.map(p => ({x:p.x + ox, y:p.y + oy})), i:0};
          u.cible = null; u.chemin = null;
        });
        break;
      }
      case 'camera': {
        const p = pointDe(v);
        if(p) centrerSur(p.x, p.y); else avertir(ctx, 'camera sans x, y');
        break;
      }
      case 'pouvoir':
        if(!v || !campValide(v.camp, ctx)) break;
        if(!activerPouvoir(v.camp, v.cle, nombre(v.x, LARG/2), nombre(v.y, HAUT/2), true)){
          const P = (POUVOIRS[camps[v.camp].faction] || []).find(p => p.cle === v.cle);
          avertir(ctx, P ? 'pouvoir « ' + v.cle + ' » sans effet : ' + empechementPouvoir(v.camp, P, nombre(v.x, LARG/2), nombre(v.y, HAUT/2))
                         : 'pouvoir « ' + v.cle + ' » inconnu pour ce camp');
        }
        break;
      case 'zone': {
        if(!v || !v.id){ avertir(ctx, 'zone sans identifiant'); break; }
        if(!zoneValide(v, ctx)) break;
        MS.zones = MS.zones.filter(z => z.id !== v.id);
        MS.zones.push({id:v.id, x:v.x, y:v.y, r:v.r, texte:v.texte || '', couleur:v.couleur || null});
        break;
      }
      case 'zoneRetirer':
        MS.zones = MS.zones.filter(z => z.id !== v);
        break;
      case 'musique':
        jouerMusique(v);
        break;
      case 'victoire':
        if(v) finMission(true, null, seq);
        break;
      case 'defaite':
        finMission(false, typeof v === 'string' ? v : null, seq);
        break;
      default:
        avertir(ctx, 'action inconnue « ' + cle + ' »');
    }
  } catch(err){
    avertir(ctx, 'erreur dans l’action « ' + cle + ' » — ' + err.message);
  }
}
// Étiquette recalculée immédiatement (une action peut suivre une création dans la même séquence).
function vivantsActuels(nom){ return ents.filter(e => !e.mort && e.nom === nom); }

// Applique une configuration d'IA ({construit, vagues, cible, revenu}).
// depuisAction : « premiere » est alors comptée à partir de maintenant.
function configurerIA(c, depuisAction){
  if('construit' in c) ia.construit = !!c.construit;
  if('revenu' in c) ia.revenu = nombre(c.revenu, 1) * reglagesMission().revenu;
  if('cible' in c) ia.cible = pointDe(c.cible);
  if('vagues' in c){
    ia.vagues = c.vagues && typeof c.vagues === 'object' ? c.vagues : null;
    ia.nVagues = 0; ia.attenteVague = 0;
    ia.prochaineVague = ia.vagues ? (depuisAction ? temps : 0) + nombre(ia.vagues.premiere, nombre(ia.vagues.intervalle, 150)) : Infinity;
  }
}

// Une séquence d'actions bloque-t-elle encore la victoire automatique ?
function sequenceDecisive(s){
  for(let i=s.i; i<s.actions.length; i++){
    const a = s.actions[i];
    if(a && (a.objectif && a.objectif.ajouter || 'victoire' in a || 'defaite' in a)) return true;
  }
  return false;
}
// Une évaluation toutes les 0,25 s de jeu : objectifs, déclencheurs, victoire ou défaite.
function majMission(dt){
  // Séquences d'actions (à chaque image, pour que « attendre » soit précis)
  for(const s of MS.sequences){
    s.attente -= dt;
    let garde = 0;
    while(s.attente <= 0 && s.i < s.actions.length && garde++ < 200) executerAction(s.actions[s.i++], s);
  }
  MS.sequences = MS.sequences.filter(s => s.i < s.actions.length || s.attente > 0);
  MS.evalT -= dt;
  if(MS.evalT > 0 || MS.fin) return;
  const pas = 0.25 - MS.evalT; MS.evalT = 0.25;
  indexerEtiquettes();
  for(const o of MS.objectifs){
    if(!o.visible || o.etat !== 'actif') continue;
    try { evaluerObjectif(o, pas); } catch(err){ avertir('objectif « ' + o.id + ' »', 'erreur — ' + err.message); }
  }
  for(const d of MS.declencheurs){
    if(d.fait && !d.def.repetable) continue;
    const vrai = d.def.quand === undefined ? (avertir('déclencheur « ' + d.id + ' »', 'pas de condition « quand » : exécuté au départ'), true)
                                           : evaluerCondition(d.def.quand, 'déclencheur « ' + d.id + ' »');
    if(vrai && (!d.def.repetable || (!d.etaitVrai && temps - d.dernierT >= 1))){
      d.fait = true; d.executeT = temps; d.dernierT = temps;
      MS.sequences.push({actions:listeOuVide(d.def.faire), i:0, attente:0, source:d.id, t:temps});
      if(!Array.isArray(d.def.faire)) avertir('déclencheur « ' + d.id + ' »', '« faire » doit être une liste d’actions');
    }
    d.etaitVrai = vrai;
  }
  // Exécute tout de suite les séquences nouvelles (une action « objectif ajouter » ne doit pas arriver trop tard)
  for(const s of MS.sequences){ let garde = 0; while(s.attente <= 0 && s.i < s.actions.length && garde++ < 200) executerAction(s.actions[s.i++], s); }
  MS.sequences = MS.sequences.filter(s => s.i < s.actions.length || s.attente > 0);
  verifierMission();
}
function texteEchecObjectif(o){
  const D = o.def || {}, lib = String(D.texte || o.id || '').replace(/[.\s]+$/, '');
  const motif = D.type === 'proteger' ? 'Nous n’avons pas su protéger ce qu’il fallait'
    : D.type === 'escorter' ? 'L’escorte a échoué : trop de pertes en route' : 'Un objectif essentiel a échoué';
  return lib ? motif + ' (objectif : « ' + lib + ' »).' : motif + '.';
}
function verifierMission(){
  if(MS.fin) return;
  const principaux = MS.objectifs.filter(o => o.visible && principal(o));
  // Objectif principal échoué : si aucun déclencheur n'a posé la cause (finMission(false, texte) appelé
  // avant), texte par défaut tiré du libellé de l'objectif (halden-2, convois perdus : écran de fin vide avant).
  const rate = principaux.find(o => o.etat === 'echoue');
  if(rate){ finMission(false, texteEchecObjectif(rate)); return; }
  if(temps > 3 && !campAEntite('J', 'unite') && !campAEntite('J', 'batiment')){
    finMission(false, 'Toutes nos forces ont été détruites.'); return;
  }
  const aRemplir = principaux.filter(o => !TYPES_MAINTIEN.includes(o.def.type));
  const ok = aRemplir.length > 0 && aRemplir.every(o => o.etat === 'reussi') && !MS.sequences.some(sequenceDecisive);
  if(!ok){ MS.victoireDepuis = null; return; }
  if(MS.victoireDepuis == null) MS.victoireDepuis = temps;
  if(temps - MS.victoireDepuis >= 1) finMission(true);
}
// Fin de mission : l'issue est acquise dès cet appel (aucune victoire ou défaite ultérieure ne la
// renverse : finMission ne fait plus rien et les objectifs sont figés). La partie continue ensuite
// au moins FIN_DELAI_MIN s de jeu (le temps de voir l'explosion), puis jusqu'à ce que la file radio
// soit vide et le dernier message lu ; alors vient le débriefing.
// Séquences « de fin » : celle qui appelle « victoire » / « defaite » (forme « radio, victoire » ou
// « attendre, radio, victoire ») ; pour une fin automatique, celles mises en file depuis l'instant où
// la condition de fin est devenue vraie (MS.victoireDepuis ; le déclencheur « fin » d'un objectif
// réussi tombe dans la même évaluation).
// Séquences arrêtées : toutes les autres séquences en cours, sauf celles qui contiennent encore une
// action de la même issue (« victoire » pour une victoire, « defaite » pour une défaite) — plus de
// renforts, d'objectifs ni de radio hors sujet après la fin. Une séquence qui ne mène qu'à l'issue
// contraire est arrêtée aussi (sa radio annoncerait une défaite après la victoire, ou l'inverse).
// Purge radio : les messages en file qui ne viennent pas d'une séquence de fin sont retirés. Sont
// donc « répliques finales » ceux des séquences de fin et tous ceux ajoutés après la fin.
// Le message affiché, s'il n'est pas une réplique finale, est coupé au plus FIN_COUPURE s plus tard.
// Plafond : FIN_DELAI_MAX s comptées à partir du plus tard de ces deux instants : entrée en file de
// la dernière réplique finale (ou la fin s'il n'y en a pas), coupure du message en cours (s'il n'est
// pas final) ; et jamais plus de FIN_DELAI_ABSOLU s après la fin.
// Compatible avec « radio, attendre, victoire » : la réplique est alors déjà affichée et finit.
const FIN_DELAI_MIN = 2.5, FIN_DELAI_MAX = 12, FIN_DELAI_ABSOLU = 25, FIN_COUPURE = 2;
function sequenceMeneA(s, victoire){
  for(let i=s.i; i<s.actions.length; i++){
    const a = s.actions[i];
    if(!a || typeof a !== 'object') continue;
    if(victoire ? ('victoire' in a && a.victoire) : 'defaite' in a) return true;
  }
  return false;
}
function finMission(victoire, texte, seq){
  if(MS.fin || !MISSION) return;
  // Séquences de fin (voir ci-dessus).
  const seuil = !seq && victoire && MS.victoireDepuis != null ? MS.victoireDepuis : temps;
  const deFin = s => !!s && (seq ? s === seq : (s.t != null && s.t >= seuil));
  // Arrêt des autres séquences, sur place : finMission peut être appelée depuis la boucle des séquences.
  for(const s of MS.sequences){
    if(deFin(s) || sequenceMeneA(s, victoire)) continue;
    s.i = s.actions.length; s.attente = 0; s.arretee = true;
  }
  const finale = e => !!e && deFin(e.seq);
  const R = MS.radio;
  R.file = R.file.filter(finale);
  let coupureT = null;
  if(R.courant && !finale(R.courant)){ R.finT = Math.min(R.finT, temps + FIN_COUPURE); coupureT = R.finT; }
  let derniere = null;
  for(const e of R.file) derniere = derniere == null ? e.t : Math.max(derniere, e.t);
  if(R.courant && finale(R.courant)) derniere = derniere == null ? R.courant.t : Math.max(derniere, R.courant.t);
  MS.fin = {victoire, texte:texte || null, tJeu:temps, immediat:false, derniereRepliqueT:derniere, coupureT};
  message(victoire ? 'Mission accomplie.' : 'Mission échouée.', victoire ? 'succes' : 'alerte');
  if(victoire) enregistrerVictoire(MISSION.id, temps);
}
// Le débriefing peut-il s'afficher ? (appelé par la logique ET par la boucle d'affichage)
function debriefingPret(){
  const f = MS.fin;
  if(!f) return false;
  if(f.immediat) return true;   // abandon : tout de suite
  const ecoule = temps - f.tJeu;
  if(ecoule >= FIN_DELAI_ABSOLU) return true;
  const repere = Math.max(f.tJeu, f.derniereRepliqueT != null ? f.derniereRepliqueT : f.tJeu, f.coupureT != null ? f.coupureT : f.tJeu);
  if(temps - repere >= FIN_DELAI_MAX) return true;
  if(ecoule < FIN_DELAI_MIN) return false;
  const R = MS.radio;
  return !R.file.length && (!R.courant || temps >= R.finT);
}
function verifierDebriefing(){
  if(MISSION && MS.fin && !partieFinie && debriefingPret()) afficherDebriefing();
}

// Départ d'une mission : camps, IA, entités, objectifs, déclencheurs.
function demarrerMission(){
  appliquerChargeCollecteurs(COLLECTEUR_HABITUEL.capacite);   // campagne : collecteurs habituels, quel que soit le choix d'escarmouche
  const M = MISSION, R = M.reserves || {};
  const facJ = FACTIONS[M.joueur] ? M.joueur : 'halden';
  const facI = FACTIONS[M.adversaire] ? M.adversaire : (facJ === 'halden' ? 'karsk' : 'halden');
  if(facJ !== M.joueur) avertir('mission', 'faction du joueur inconnue « ' + M.joueur + ' »');
  if(facI !== M.adversaire) avertir('mission', 'faction adverse inconnue « ' + M.adversaire + ' »');
  // Missions : toujours J (le joueur) contre I (l'ordinateur), sans équipe ni couleur de camp.
  camps = {};
  reinitialiserIA();
  reinitialiserBrouillard();   // brouillard de guerre : mémoire des équipes vidée
  secoursCamps = new Set(); secoursT = 0;   // revenu de secours (voir revenuSecours)
  campJoueur = 'J';
  camps.J = {id:'J', faction:facJ, reserves:nombre(R.J, 1000), points:0, recharges:{}, ia:false};
  camps.I = {id:'I', faction:facI, reserves:nombre(R.I, 1000), points:0, recharges:{}, ia:true};
  camps.N = {id:'N', faction:'neutre', reserves:0, points:0, recharges:{}};
  RELATIONS = Object.assign({}, M.relations || {});
  popMax = Math.max(5, Math.round(nombre(M.popMax, 60)));
  const P = M.pouvoirs;
  pouvoirsActifs = P && typeof P === 'object' ? {J:P.J !== false, I:P.I !== false} : {J:P !== false, I:P !== false};
  MS.autorises = null; MS.debloques = new Set();
  if(M.autorises){
    MS.autorises = {
      batiments: Array.isArray(M.autorises.batiments) ? new Set(M.autorises.batiments) : null,
      unites: Array.isArray(M.autorises.unites) ? new Set(M.autorises.unites) : null,
    };
  }
  // IA
  const diff = reglagesMission();
  ia.active = true; ia.construit = false; ia.vagues = null; ia.cible = null; ia.prochaineVague = Infinity;
  ia.revenu = diff.revenu;
  configurerIA(Object.assign({construit:false, revenu:1}, M.ia || {}), false);
  // Départ
  const depart = M.depart || {};
  for(const camp of CAMPS_VALIDES){
    for(const e of listeOuVide(depart[camp])){
      const ctx = 'départ ' + camp;
      if(!e || !e.type){ avertir(ctx, 'entrée sans type'); continue; }
      if(BATIMENTS[e.type] && e.c != null) placerBatiment(camp, e, ctx);
      else if(UNITES[e.type]) placerUnites(camp, e.type, e.nb, nombre(e.x, LARG/2), nombre(e.y, HAUT/2), e.ordre, e.nom, ctx);
      else avertir(ctx, 'type inconnu « ' + e.type + ' » (ou bâtiment sans c, r)');
    }
  }
  // Économie à collecteurs (novembre 2026) : tout camp qui a un QG reçoit deux collecteurs près de lui,
  // s'il y a des champs de minerai sur la carte. Ils ne portent pas d'étiquette (ni objectif ni script).
  for(const camp of ['J', 'I']){
    const qg = ents.find(b => !b.mort && b.camp === camp && b.type === 'qg');
    if(qg) doterCollecteurs(camp, qg);
  }
  for(const k in statsCamps) statsCamps[k].produites = 0;   // les unités de départ ne comptent pas
  // Objectifs et déclencheurs
  MS.objectifs = [];
  for(const d of listeOuVide(M.objectifs)){
    if(!d || !d.id){ avertir('objectifs', 'objectif sans identifiant ignoré'); continue; }
    if(!TYPES_OBJECTIFS.includes(d.type)) avertir('objectif « ' + d.id + ' »', 'type inconnu « ' + d.type + ' »');
    MS.objectifs.push(creerObjectif(Object.assign({}, d), !d.cache));
  }
  MS.declencheurs = listeOuVide(M.declencheurs).map((d, i) => ({def:d || {}, id:(d && d.id) || ('declencheur-' + (i+1)),
    fait:false, executeT:null, etaitVrai:false, dernierT:-99}));
  MS.evalT = 0;
  // Identifiants d'objectifs connus (déclarés ou ajoutés plus tard par une action) : évite les faux avertissements.
  MS.idsPrevus = new Set(MS.objectifs.map(o => o.id));
  for(const d of MS.declencheurs) for(const a of listeOuVide(d.def.faire))
    if(a && a.objectif && a.objectif.ajouter && a.objectif.ajouter.id) MS.idsPrevus.add(a.objectif.ajouter.id);
}

// =====================================================================
//  13. INTERFACE DES MISSIONS ET MENUS
// =====================================================================
const CLE_PROGRESSION = 'frontDeSel.progression';
// Progression : null si le stockage du navigateur est inaccessible.
function lireProgression(){
  let brut;
  try { brut = localStorage.getItem(CLE_PROGRESSION); } catch(err){ return null; }
  try { const p = brut ? JSON.parse(brut) : null; return p && typeof p === 'object' && p.missions ? p : {missions:{}}; }
  catch(err){ return {missions:{}}; }
}
function enregistrerVictoire(id, duree){
  try {
    const p = lireProgression(); if(!p) return;
    const m = p.missions[id] || {};
    m.gagnee = true;
    m.meilleurTemps = m.meilleurTemps ? Math.min(m.meilleurTemps, Math.round(duree)) : Math.round(duree);
    // En mission, Ultra vaut Difficile (niveauIA) : la progression enregistre ce que l'ordinateur a joué.
    m.difficulte = difficulte === 'ultra' && MISSION ? 'difficile' : difficulte;
    p.missions[id] = m;
    localStorage.setItem(CLE_PROGRESSION, JSON.stringify(p));
  } catch(err){ /* le jeu fonctionne sans sauvegarde */ }
}
function missionGagnee(id){ const p = lireProgression(); return !!(p && p.missions[id] && p.missions[id].gagnee); }
// Une mission est ouverte si c'est la première, si la précédente est gagnée,
// ou si le stockage est inaccessible (on ne bloque pas le joueur).
function missionOuverte(m){
  if(!m || (m.numero || 1) <= 1) return true;
  const p = lireProgression();
  if(!p) return true;
  const prec = missionsDeCampagneSure(m.campagne).find(x => x.numero === m.numero - 1);
  return !prec || missionGagnee(prec.id);
}
function missionsDeCampagneSure(id){ return typeof missionsDeCampagne === 'function' ? missionsDeCampagne(id) : []; }
function missionSuivante(m){ return missionsDeCampagneSure(m.campagne).find(x => x.numero === m.numero + 1) || null; }
// L'autre campagne (même guerre, camp opposé) : {id, nom} ou null.
function autreCampagne(id){
  if(typeof CAMPAGNES === 'undefined' || !CAMPAGNES) return null;
  const fac = CAMPAGNES[id] ? CAMPAGNES[id].faction : null;
  const cles = Object.keys(CAMPAGNES).filter(k => k !== id && CAMPAGNES[k]);
  const cle = cles.find(k => CAMPAGNES[k].faction !== fac) || cles[0];
  return cle ? {id:cle, nom:CAMPAGNES[cle].nom || cle} : null;
}
// Campagne finie : toutes ses missions connues sont gagnées (faux si le stockage est inaccessible).
function campagneFinie(id){
  const ms = missionsDeCampagneSure(id);
  return lireProgression() !== null && ms.length > 0 && ms.every(m => missionGagnee(m.id));
}
// Dernière mission de sa campagne : son numéro atteint le nombre prévu et aucune mission ne la suit.
function estDerniereMission(m){
  const nb = typeof MISSIONS_PAR_CAMPAGNE !== 'undefined' ? MISSIONS_PAR_CAMPAGNE : 4;
  const ms = missionsDeCampagneSure(m.campagne);
  const dernier = ms.reduce((a, x) => Math.max(a, x.numero || 0), 0);
  return !missionSuivante(m) && (m.numero || 0) >= Math.max(nb, dernier);
}
function urlAvec(params){
  const q = new URLSearchParams(params);
  q.set('diff', difficulte);
  return location.pathname + '?' + q.toString();
}

// ---------- Écrans du menu ----------
const ECRANS = ['ecranAccueil', 'ecranEscarmouche', 'ecranCampagne', 'ecranBriefing', 'ecranSauvegardes'];
function montrerEcran(id){
  el('menu').classList.remove('cache');
  for(const e of ECRANS) el(e).classList.toggle('cache', e !== id);
  el('menu').scrollTop = 0;
}
function afficherAccueil(){
  montrerEcran('ecranAccueil');
  el('sousTitre').textContent = 'STRATÉGIE EN TEMPS RÉEL · CÔTE DE VARENNE, 2034';
  jouerMusique('menu');
}
function afficherEscarmouche(){
  montrerEcran('ecranEscarmouche');
  el('sousTitre').textContent = 'ESCARMOUCHE · CARTE : ' + (CARTE ? CARTE.nom : '').toUpperCase();
  construireChoixCarte();
  construireEmplacements();
  // Une carte hors ligne ne s'héberge pas : le bouton est absent. (26 novembre 2026 : la grande carte à huit camps se
  // joue en ligne, voir carteHorsLigne.)
  const bH = el('bHeberger'); if(bH) bH.classList.toggle('cache', carteHorsLigne(CARTE));
  jouerMusique('menu');
}
// Carte réservée au jeu hors ligne : champ horsLigne, ou carte plus grande que ce que transporte le codec du jeu en
// ligne. Fonction pure. (26 novembre 2026 : jusque-là, toute carte de taille différente de 80 × 56 était hors ligne ;
// le codec transporte désormais des positions jusqu'à 6 153 px, échelle large de reseau.js, et 8 camps. La
// Couronne de Varenne, 5 600 × 3 920 px, n'a plus de champ horsLigne. Le mécanisme reste pour de futures cartes.)
const LARGEUR_MAX_EN_LIGNE = 5750;   // px, bord de la carte : 5 750 + 400 de marge (MARGE_CARTE) < 6 153 (échelle large)
function carteHorsLigne(c){
  if(!c) return false;
  if(c.horsLigne) return true;
  const t = c.taille;
  return !!(t && !(t.cols*TUILE <= LARGEUR_MAX_EN_LIGNE && t.lignes*TUILE <= LARGEUR_MAX_EN_LIGNE));
}
// Jeu en ligne (26 novembre 2026, décision du propriétaire) : 8 camps au plus sur une carte de plus de quatre
// emplacements (Couronne de Varenne), dont 4 humains au plus ; 4 camps ailleurs, comme avant. Équipes : 8 sur
// cette carte (EQUIPES_SOLO), 4 ailleurs (EQUIPES). Fonctions pures.
function campsMaxEnLigne(c){ const n = c ? emplacementsCarte(c).length : 0; return n > 4 ? Math.min(CAMPS_JOUEURS.length, n) : 4; }
function equipesEnLigne(c){ return campsMaxEnLigne(c) > 4 ? EQUIPES_SOLO : EQUIPES; }
const HUMAINS_MAX_EN_LIGNE = 4;

// ---------- Escarmouche : emplacements, factions et équipes ----------
// Quatre emplacements. Le premier est le joueur (Halden ou Karsk, équipe A à D) ; les trois autres :
// Halden, Karsk, Aléatoire ou Fermé, et une équipe. Les camps ouverts reçoivent, dans l'ordre, les
// identifiants I, K et L (et leurs couleurs). Configuration mémorisée dans le navigateur (CLE_CAMPS).
const CLE_CAMPS = 'frontDeSel.camps';
const CHOIX_EMPLACEMENT = [['halden', 'Halden'], ['karsk', 'Karsk'], ['aleatoire', 'Aléatoire'], ['ferme', 'Fermé']];
const CONFIG_DEFAUT = {joueur:{faction:'halden', equipe:'A'}, autres:[{choix:'karsk', equipe:'B'}, {choix:'ferme', equipe:'C'}, {choix:'ferme', equipe:'D'}]};
let configEcran = null;
// Grande carte (novembre 2026) : une carte de plus de quatre emplacements offre un ordinateur par emplacement
// restant (sept au plus), huit équipes, et garde sa propre configuration mémorisée (clé à part), pour que
// l'écran des autres cartes reste exactement celui d'avant. Fonctions pures, sauf la lecture de CARTE.
function nbOrdinateursEcran(){
  const n = CARTE ? emplacementsCarte(CARTE).length : 0;
  return n > 4 ? Math.min(CAMPS_JOUEURS.length, n) - 1 : 3;
}
function equipesEcran(){ return nbOrdinateursEcran() > 3 ? EQUIPES_SOLO : EQUIPES; }
function cleConfigCamps(){ const n = nbOrdinateursEcran(); return n > 3 ? CLE_CAMPS + (n + 1) : CLE_CAMPS; }
function configDefautCamps(){
  const n = nbOrdinateursEcran();
  if(n <= 3) return CONFIG_DEFAUT;
  // Par défaut sur la grande carte : chacun pour soi, tous les emplacements ouverts ; le camp du joueur est
  // celui qu'il avait choisi sur l'écran des autres cartes.
  let f = 'halden';
  try { const c = JSON.parse(localStorage.getItem(CLE_CAMPS) || 'null'); if(c && c.joueur && c.joueur.faction === 'karsk') f = 'karsk'; } catch(err){ /* Halden */ }
  return {joueur:{faction:f, equipe:'A'}, autres:Array.from({length:n}, (_, i) => ({choix:i === 0 ? (f === 'halden' ? 'karsk' : 'halden') : 'aleatoire', equipe:EQUIPES_SOLO[i + 1]}))};
}
function lireConfigCamps(){
  let c = null;
  const n = nbOrdinateursEcran(), eq = equipesEcran();
  try { c = JSON.parse(localStorage.getItem(cleConfigCamps()) || 'null'); } catch(err){ c = null; }
  const ok = c && c.joueur && ['halden', 'karsk'].includes(c.joueur.faction) && eq.includes(c.joueur.equipe) && Array.isArray(c.autres) && c.autres.length === n &&
    c.autres.every(a => a && CHOIX_EMPLACEMENT.some(x => x[0] === a.choix) && eq.includes(a.equipe));
  return JSON.parse(JSON.stringify(ok ? c : configDefautCamps()));
}
function memoriserConfigCamps(){ try { localStorage.setItem(cleConfigCamps(), JSON.stringify(configEcran)); } catch(err){ /* sans mémorisation */ } }
// Configuration de l'écran -> liste des camps pour demarrer (le tirage « Aléatoire » est fait ici).
function listeDepuisConfig(cfg, tirer){
  const liste = [{id:'J', faction:cfg.joueur.faction, equipe:cfg.joueur.equipe, ia:false}];
  const ids = CAMPS_JOUEURS.slice(1);
  for(const a of cfg.autres){
    if(a.choix === 'ferme') continue;
    const f = a.choix === 'aleatoire' ? (tirer ? (Math.random() < 0.5 ? 'halden' : 'karsk') : 'halden') : a.choix;
    liste.push({id:ids[liste.length - 1], faction:f, equipe:a.equipe, ia:true});
  }
  return liste;
}
// Raccourcis : ils ouvrent ou ferment les emplacements et répartissent les équipes.
const RACCOURCIS_CAMPS = [
  ['duel', 'Duel', ['A', 'B', null, null]],
  ['chacun', 'Chacun pour soi', ['A', 'B', 'C', 'D']],
  ['2c2', '2 contre 2', ['A', 'B', 'A', 'B']],
  ['1c3', '1 contre 3', ['A', 'B', 'B', 'B']],
  ['2c1', '2 contre 1', ['A', 'B', 'A', null]],
];
// Raccourcis en plus sur la grande carte (les emplacements absents d'une liste sont fermés).
const RACCOURCIS_GRANDE_CARTE = [
  ['chacun8', 'Chacun pour soi à 8', ['A', 'B', 'C', 'D', 'E', 'F', 'G', 'H']],
  ['4c4', '4 contre 4', ['A', 'B', 'A', 'B', 'A', 'B', 'A', 'B']],
];
function raccourcisEcran(){ return nbOrdinateursEcran() > 3 ? RACCOURCIS_CAMPS.concat(RACCOURCIS_GRANDE_CARTE) : RACCOURCIS_CAMPS; }
function appliquerRaccourci(cle){
  const R = raccourcisEcran().find(r => r[0] === cle); if(!R) return;
  const eq = R[2];
  configEcran.joueur.equipe = eq[0];
  configEcran.autres.forEach((a, i) => {
    const e = eq[i + 1];
    if(e == null){ a.choix = 'ferme'; return; }
    // « Duel » : l'Ordinateur 1 prend toujours le camp contraire à celui du joueur.
    if(a.choix === 'ferme' || (cle === 'duel' && i === 0)) a.choix = i === 0 ? (configEcran.joueur.faction === 'halden' ? 'karsk' : 'halden') : 'aleatoire';
    a.equipe = e;
  });
  memoriserConfigCamps(); construireEmplacements();
}
function construireEmplacements(){
  const boite = el('emplacementsCamps'); if(!boite) return;
  if(!configEcran) configEcran = lireConfigCamps();
  const racc = el('raccourcisCamps');
  if(racc && !racc.childElementCount) for(const [cle, nom] of raccourcisEcran()){
    const b = document.createElement('button'); b.type = 'button'; b.className = 'petit'; b.textContent = nom;
    b.onclick = () => appliquerRaccourci(cle); racc.appendChild(b);
  }
  const optEq = v => equipesEcran().map(e => `<option value="${e}"${e === v ? ' selected' : ''}>Équipe ${e}</option>`).join('');
  const ids = CAMPS_JOUEURS.slice(1);
  let n = 0;
  const lignes = [`<div class="empl"><span class="pastille" style="background:${COULEURS_CAMPS.J}"></span><b class="qui">Vous</b>
    <select data-i="j" data-k="faction"><option value="halden"${configEcran.joueur.faction === 'halden' ? ' selected' : ''}>Halden</option>
    <option value="karsk"${configEcran.joueur.faction === 'karsk' ? ' selected' : ''}>Karsk</option></select>
    <select data-i="j" data-k="equipe">${optEq(configEcran.joueur.equipe)}</select></div>`];
  configEcran.autres.forEach((a, i) => {
    const ouvert = a.choix !== 'ferme', id = ouvert ? ids[n++] : null;
    lignes.push(`<div class="empl${ouvert ? '' : ' ferme'}"><span class="pastille" style="background:${id ? COULEURS_CAMPS[id] : 'transparent'}"></span>
      <b class="qui">Ordinateur ${i + 1}</b>
      <select data-i="${i}" data-k="choix">${CHOIX_EMPLACEMENT.map(([v, t]) => `<option value="${v}"${v === a.choix ? ' selected' : ''}>${t}</option>`).join('')}</select>
      <select data-i="${i}" data-k="equipe"${ouvert ? '' : ' disabled'}>${optEq(a.equipe)}</select></div>`);
  });
  boite.innerHTML = lignes.join('');
  for(const s of boite.querySelectorAll('select')) s.onchange = () => {
    const cible = s.dataset.i === 'j' ? configEcran.joueur : configEcran.autres[+s.dataset.i];
    // Le joueur change de camp : l'Ordinateur 1, s'il avait le camp opposé à l'ancien, bascule aussi.
    if(s.dataset.i === 'j' && s.dataset.k === 'faction' && s.value !== cible.faction){
      const o1 = configEcran.autres[0], oppose = f => f === 'halden' ? 'karsk' : 'halden';
      if(o1 && o1.choix === oppose(cible.faction)) o1.choix = oppose(s.value);
    }
    cible[s.dataset.k] = s.value;
    memoriserConfigCamps(); construireEmplacements();
  };
  const pb = problemeConfiguration(listeDepuisConfig(configEcran, false), CARTE ? emplacementsCarte(CARTE).length : 2);
  const zone = el('problemeCamps'); if(zone) zone.textContent = pb || '';
  const lancer = el('bLancerEscarmouche'); if(lancer) lancer.disabled = !!pb;
}
function lancerEscarmoucheDepuisEcran(){
  if(!configEcran) configEcran = lireConfigCamps();
  const liste = listeDepuisConfig(configEcran, true);
  const pb = problemeConfiguration(liste, emplacementsCarte(CARTE).length);
  if(pb){ const z = el('problemeCamps'); if(z) z.textContent = pb; return; }
  demarrer(liste[0].faction, liste);
}

// ---------- Choix de la carte d'escarmouche ----------
// Le décor 3D n'est construit qu'une fois par chargement : changer de carte recharge la page avec
// ?carte=<id>. Le dernier choix est mémorisé (CLE_CARTE) et repris à l'ouverture de l'escarmouche ;
// l'écran d'accueil garde Port-Calmes en fond.
const CLE_CARTE = 'frontDeSel.carte';
function cartesEscarmouche(){
  if(typeof CARTES === 'undefined' || !CARTES) return [];
  return Object.keys(CARTES).map(k => CARTES[k]).filter(c => c && c.id && emplacementsCarte(c).length >= 2);
}
function lireCarteMemorisee(){
  let id = null;
  try { id = localStorage.getItem(CLE_CARTE); } catch(err){ return null; }
  return id && typeof CARTES !== 'undefined' && CARTES[id] && emplacementsCarte(CARTES[id]).length >= 2 ? id : null;
}
function memoriserCarte(id){ try { localStorage.setItem(CLE_CARTE, id); } catch(err){ /* le jeu fonctionne sans mémorisation */ } }
// Recharge la page sur l'écran de l'escarmouche, avec la carte demandée (réglages du menu conservés).
function rechargerAvecCarte(id){
  const p = new URLSearchParams(location.search);
  for(const k of ['mission', 'campagne', 'demo', 'surprises', 'galeries', 'brouillard', 'calcul', 'reserves', 'collecte']) p.delete(k);
  p.set('carte', id); p.set('diff', difficulte);
  const c = el('modeSurprises'); if(c && c.checked && !p.has('surprise')) p.set('surprises', '1');
  const g = el('modeGaleries'); if(g && g.checked) p.set('galeries', '1');   // galeries de tir (novembre 2026)
  const b = el('modeBrouillard'); if(b && b.checked) p.set('brouillard', '1');   // brouillard de guerre (décembre 2026)
  const q = el('modeCalcul'); if(q && q.checked) p.set('calcul', '1');   // bâtiments d'IA (10 décembre 2026 : la case se perdait)
  if(reservesDepart !== RESERVES_DEPART_DEFAUT) p.set('reserves', String(reservesDepart));   // réserves de départ
  if(chargeCollecteurs === 100) p.set('collecte', '100');   // charge des collecteurs
  location.href = location.pathname + '?' + p.toString();
}
function construireChoixCarte(){
  const boite = el('choixCarte'); if(!boite) return;
  boite.innerHTML = '';
  for(const c of cartesEscarmouche()){
    const b = document.createElement('button');
    b.className = 'carteEsc' + (CARTE && CARTE.id === c.id ? ' choisie' : '');
    b.type = 'button';
    const cv = document.createElement('canvas'); cv.width = 240; cv.height = 168;
    try { dessinerApercuCarte(cv, c); } catch(err){ console.warn('[Carte ' + c.id + '] aperçu impossible :', err); }
    const nom = document.createElement('div'); nom.className = 'nomCarte'; nom.textContent = c.nom || c.id;
    const desc = document.createElement('div'); desc.className = 'descCarte'; desc.textContent = c.description || '';
    const etat = document.createElement('div'); etat.className = 'etatCarte'; etat.textContent = CARTE && CARTE.id === c.id ? 'CARTE CHOISIE' : '';
    b.append(cv, nom, desc, etat);
    b.title = c.nom + ' — carré blanc : votre base ; orange : l’ordinateur ; carrés creux : emplacements libres.';
    b.onclick = () => {
      memoriserCarte(c.id);
      if(!CARTE || CARTE.id !== c.id) rechargerAvecCarte(c.id);
    };
    boite.appendChild(b);
  }
}
// Aperçu schématique d'une carte (données seules, sans le tirage des rochers isolés) : mer, rivières,
// ponts, routes, bois, crêtes, structures, champs de minerai et emplacements de départ (pleins : les deux
// de l'escarmouche ; creux : les deux autres).
function dessinerApercuCarte(cv, carte){
  // Échelle de la carte dessinée (et non de la carte chargée dans la page) : une grande carte a sa propre largeur.
  const largCarte = ((carte.taille && Number.isInteger(carte.taille.cols) ? carte.taille.cols : 80))*TUILE;
  const g = cv.getContext('2d'), k = cv.width / largCarte, H = cv.height;
  const T = (x, y) => [x*k, y*k];
  g.fillStyle = {midi:'#c2ad7c', aube:'#b49c86', crepuscule:'#8f7a62', brume:'#a9a690'}[carte.ambiance] || '#b6a377';
  g.fillRect(0, 0, cv.width, H);
  g.lineCap = 'round'; g.lineJoin = 'round';
  g.fillStyle = '#5f7a45';
  for(const b of carte.bosquets || []){ rond(g, b.x*k, b.y*k, Math.max(2, b.r*k)); g.fill(); }
  g.strokeStyle = '#6b6152'; g.lineWidth = 1.5;
  for(const rt of carte.routes || []){ g.beginPath(); rt.forEach(([x, y], i) => i ? g.lineTo(...T(x, y)) : g.moveTo(...T(x, y))); g.stroke(); }
  g.strokeStyle = '#2f6f92';
  for(const rv of carte.rivieres || []){
    if(!rv || !Array.isArray(rv.points)) continue;
    g.lineWidth = Math.max(2, nombre(rv.largeur, 70)*k);
    g.beginPath(); rv.points.forEach(([x, y], i) => i ? g.lineTo(...T(x, y)) : g.moveTo(...T(x, y))); g.stroke();
  }
  g.strokeStyle = '#8a6f4a'; g.lineWidth = 3; g.lineCap = 'butt';
  for(const p of carte.ponts || []){
    const a = nombre(p.angle, 0), d = nombre(p.longueur, 140)/2;
    g.beginPath(); g.moveTo(...T(p.x - Math.cos(a)*d, p.y - Math.sin(a)*d)); g.lineTo(...T(p.x + Math.cos(a)*d, p.y + Math.sin(a)*d)); g.stroke();
  }
  g.fillStyle = '#6f675a';
  for(const c of carte.cretes || []){
    if(!Array.isArray(c) || c.length < 5) continue;
    const n = Math.max(1, Math.round(c[4]));
    for(let i=0;i<n;i++){ const t = n > 1 ? i/(n-1) : 0; rond(g, (c[0] + (c[2]-c[0])*t)*k, (c[1] + (c[3]-c[1])*t)*k, Math.max(2, 50*k)); g.fill(); }
  }
  g.fillStyle = '#d6d8d4';
  for(const s of carte.structures || []) g.fillRect(s.x*k, s.y*k, Math.max(2, s.l*k), Math.max(2, s.h*k));
  if(carte.cote && isFinite(carte.cote.base)){
    const ondes = (carte.cote.ondes || []).filter(o => Array.isArray(o) && o.length >= 2);
    const yc = x => ondes.reduce((y, o) => y + nombre(o[0], 0)*Math.sin(x/(nombre(o[1], 100) || 100) + nombre(o[2], 0)), carte.cote.base);
    g.beginPath(); g.moveTo(0, H);
    for(let x = 0; x <= largCarte; x += 20) g.lineTo(x*k, Math.min(H, yc(x)*k));
    g.lineTo(cv.width, H); g.closePath(); g.fillStyle = '#245f80'; g.fill();
  }
  g.fillStyle = '#7fe0ff';
  for(const n of carte.noeuds || []) if(Array.isArray(n)){ rond(g, n[0]*k, n[1]*k, 2.6); g.fill(); }
  emplacementsCarte(carte).forEach((b, i) => {
    const x = (b.c + 1.5)*TUILE*k, y = (b.r + 1.5)*TUILE*k, r = 6;
    g.lineWidth = 2; g.strokeStyle = '#111';
    if(i < 2){ g.fillStyle = i === 0 ? '#f4f1e4' : '#ff7a2e'; g.fillRect(x - r, y - r, 2*r, 2*r); g.strokeRect(x - r, y - r, 2*r, 2*r); }
    else { g.strokeStyle = '#f2f2ea'; g.strokeRect(x - r + 1, y - r + 1, 2*r - 2, 2*r - 2); }
  });
}
function afficherCampagne(id){
  const C = (typeof CAMPAGNES !== 'undefined' && CAMPAGNES) ? CAMPAGNES[id] : null;
  if(!C){ afficherAccueil(); return; }
  montrerEcran('ecranCampagne');
  const F = FACTIONS[C.faction] || FACTIONS.halden;
  el('sousTitre').textContent = 'CAMPAGNE · ' + F.nom.toUpperCase();
  el('campTitre').textContent = C.nom; el('campTitre').style.color = F.couleur;
  el('campIntro').textContent = C.intro || '';
  const liste = el('campListe'); liste.innerHTML = '';
  const nb = typeof MISSIONS_PAR_CAMPAGNE !== 'undefined' ? MISSIONS_PAR_CAMPAGNE : 4;
  const missions = missionsDeCampagneSure(id);
  const total = Math.max(nb, missions.length ? missions[missions.length-1].numero || 0 : 0);
  const stockage = lireProgression() !== null;
  for(let n=1; n<=total; n++){
    const m = missions.find(x => x.numero === n);
    const d = document.createElement('div'); d.className = 'mission';
    if(!m){
      d.classList.add('verrou');
      d.innerHTML = `<div class="num">${n}</div><div class="corps"><b>Mission ${n}</b><div class="info">Indisponible : fichier de mission absent.</div></div>`;
    } else {
      const gagnee = missionGagnee(m.id), ouverte = missionOuverte(m);
      if(!ouverte) d.classList.add('verrou');
      if(gagnee) d.classList.add('gagnee');
      d.innerHTML = `<div class="num">${n}</div><div class="corps"><b>${echapper(m.titre || m.id)}</b>
        <div class="info">${echapper(m.lieu || '')}${m.date ? ' · ' + echapper(m.date) : ''}</div>
        <div class="etat">${gagnee ? 'Accomplie' : ouverte ? 'Disponible' : 'Verrouillée : gagnez la mission précédente'}</div></div>`;
      if(ouverte){
        const b = document.createElement('button'); b.textContent = gagnee ? 'Rejouer' : 'Jouer';
        b.onclick = () => { location.href = urlAvec({mission:m.id}); };
        d.appendChild(b);
      }
    }
    liste.appendChild(d);
  }
  el('campNote').textContent = stockage ? '' : 'La progression ne peut pas être enregistrée dans ce navigateur : toutes les missions sont ouvertes.';
  jouerMusique('menu');
}
function texteObjectifBriefing(d){ return (d.principal !== false ? '' : '(secondaire) ') + (d.texte || d.id); }
function afficherBriefing(){
  const M = MISSION, C = (typeof CAMPAGNES !== 'undefined' && CAMPAGNES[M.campagne]) || null;
  montrerEcran('ecranBriefing');
  const F = FACTIONS[M.joueur] || FACTIONS.halden;
  el('sousTitre').textContent = (C ? C.nom.toUpperCase() + ' · ' : '') + 'MISSION ' + (M.numero || '');
  el('briefTitre').textContent = M.titre || M.id; el('briefTitre').style.color = F.couleur;
  el('briefLieu').textContent = [M.lieu, M.date].filter(Boolean).join(' · ');
  const B = M.briefing || {};
  el('briefQui').textContent = B.intervenant || '';
  el('briefTexte').innerHTML = listeOuVide(typeof B.texte === 'string' ? [B.texte] : B.texte).map(p => '<p>' + echapper(p) + '</p>').join('');
  el('briefObjectifs').innerHTML = listeOuVide(M.objectifs).filter(o => o && !o.cache)
    .map(o => '<li>' + echapper(texteObjectifBriefing(o)) + '</li>').join('') || '<li>Les objectifs vous seront transmis par radio.</li>';
  // Le bouton reste désactivé (« Chargement… ») jusqu'à ce que la scène ait rendu sa première image :
  // c'est ce rendu (compilation des shaders) qui peut bloquer la page une ou deux secondes.
  // Filet : activation forcée après 2 s si la boucle d'affichage ne tourne pas (onglet en arrière-plan).
  briefingPret = false;
  el('bCommencer').onclick = () => preparerLancement(el('bCommencer'), commencerMission);
  setTimeout(activerCommencer, 2000);
  el('bBriefRetour').onclick = () => { location.href = urlAvec({campagne:M.campagne}); };
  jouerMusique('briefing');
}
let briefingPret = true;   // vrai quand le bouton « Commencer » est utilisable (ou sans objet)
function activerCommencer(){
  if(briefingPret) return;
  briefingPret = true;
  const b = el('bCommencer');
  b.disabled = false; b.textContent = 'Commencer';
}
let missionLancee = false;
function commencerMission(){
  if(missionLancee || !MISSION) return;      // un seul lancement, même en cas de double clic
  missionLancee = true;
  el('menu').classList.add('cache');
  for(const id of ['barre','panneau','mini','objectifs']) el(id).classList.remove('cache');
  el('bAbandon').textContent = 'Abandonner'; el('bAbandon').title = 'Abandonner la mission (deux clics)';
  demarrerMission();
  construireBarrePouvoirs();
  R3D.vue.distance = 820;
  const q = ents.find(b => b.camp === campJoueur && b.est === 'batiment') || ents.find(u => u.camp === campJoueur);
  if(q) centrerSur(q.x, q.y + 80);
  enJeu = true;
  majObjectifsDOM(true);
  jouerMusique(MISSION.musique || 'calme');
}

// ---------- Panneau d'objectifs ----------
let signatureObjectifs = '';
function basculerObjectifs(){
  MS.objectifsReplies = !MS.objectifsReplies;
  el('objectifs').classList.toggle('replie', MS.objectifsReplies);
  if(!MS.objectifsReplies) el('objNouveau').textContent = '';
}
function detailObjectif(o){
  const D = o.def;
  if(o.etat !== 'actif') return '';
  switch(D.type){
    case 'survivre': return ' — ' + enMinSec(Math.max(0, nombre(D.duree, 60) - (temps - o.debut)));
    case 'tenir': return ' — ' + Math.floor(o.cumul) + ' / ' + nombre(D.duree, 60) + ' s' + (o.conteste ? ' (contesté)' : '');
    case 'escorter': { const s = MS.etiquettes[D.nom]; return s ? ' — ' + o.arrives.size + ' / ' + Math.min(nombre(D.minimum, s.total), s.total) : ''; }
    case 'proteger': { const s = MS.etiquettes[D.nom]; return s && s.total > 1 ? ' — ' + vivantsDe(D.nom).length + ' / ' + s.total : ''; }
    case 'recolter': return ' — ' + Math.min(MS.recolte, nombre(D.montant, 0)) + ' / ' + nombre(D.montant, 0);
    case 'construire': return nombre(D.nombre, 1) > 1 ? ' — ' + batimentsFinis('J', typeConstruit(D)) + ' / ' + D.nombre : '';
    case 'atteindre': return nombre(D.nombre, 1) > 1 ? ' — ' + compterDansZone(D.zone, D.camp || 'J', D.nom) + ' / ' + D.nombre : '';
    case 'detruire': { const s = MS.etiquettes[D.nom]; return s && s.total > 1 ? ' — ' + (s.total - vivantsDe(D.nom).length) + ' / ' + s.total : ''; }
  }
  return '';
}
function majObjectifsDOM(force){
  if(!MISSION) return;
  // Index à jour avant les compteurs (sinon « 5 / 5 » au lieu de « 0 / 5 » juste après le départ
  // ou un objectif ajouté, tant que majMission n'a pas encore réindexé).
  indexerEtiquettes();
  const vis = MS.objectifs.filter(o => o.visible);
  const html = vis.map(o => {
    const cl = o.etat === 'reussi' ? 'reussi' : o.etat === 'echoue' ? 'echoue' : '';
    const nouveau = temps - o.nouveauT < 8 && o.etat === 'actif' ? ' nouveau' : '';
    const case_ = o.etat === 'reussi' ? '☑' : o.etat === 'echoue' ? '☒' : '☐';
    return `<div class="obj ${cl}${nouveau}${principal(o) ? '' : ' secondaire'}"><span class="case">${case_}</span>` +
      `<span>${echapper(o.def.texte || o.id)}${principal(o) ? '' : ' <i>(secondaire)</i>'}<span class="det">${echapper(detailObjectif(o))}</span></span></div>`;
  }).join('');
  if(html !== signatureObjectifs || force){ signatureObjectifs = html; el('objListe').innerHTML = html || '<div class="obj">En attente d’ordres…</div>'; }
  if(force && MS.objectifsReplies && vis.some(o => temps - o.nouveauT < 1 || (o.finT && temps - o.finT < 1))) el('objNouveau').textContent = ' · nouveau';
}

// ---------- Radio ----------
function majRadio(){
  const R = MS.radio;
  if(R.courant && temps >= R.finT) R.courant = null;
  if(!R.courant && R.file.length){
    R.courant = R.file.shift();
    R.finT = temps + Math.min(12, Math.max(5, R.courant.texte.length / 18));
    el('radioQui').textContent = R.courant.qui;
    el('radioTexte').textContent = R.courant.texte;
    el('radio').classList.remove('cache');
  }
  if(!R.courant) el('radio').classList.add('cache');
  else el('radioSuite').textContent = R.file.length ? '+' + R.file.length + ' message' + (R.file.length > 1 ? 's' : '') + ' · clic pour passer' : 'clic pour passer';
}

// ---------- Débriefing ----------
function afficherDebriefing(){
  partieFinie = true;
  const M = MISSION, f = MS.fin, F = faction(campJoueur);
  const fin = M.fin || {};
  const texte = f.victoire ? (fin.victoire || 'Mission accomplie.') : (f.texte ? f.texte + (fin.defaite ? ' ' + fin.defaite : '') : (fin.defaite || 'Mission échouée.'));
  const suiv = f.victoire ? missionSuivante(M) : null;
  // Fin de campagne : victoire sur la dernière mission (aucune mission suivante).
  const C = (typeof CAMPAGNES !== 'undefined' && CAMPAGNES && CAMPAGNES[M.campagne]) || null;
  const finCampagne = !!(f.victoire && C && estDerniereMission(M));
  const autre = finCampagne ? autreCampagne(M.campagne) : null;
  const autreFinie = autre ? campagneFinie(autre.id) : false;
  const texteFinCampagne = !finCampagne ? '' :
    `<div class="finCampagne"><h2>Campagne terminée</h2>
    <p>La campagne « ${echapper(C.nom || M.campagne)} » est achevée. ${autre
      ? (autreFinie ? 'Vous avez aussi terminé « ' + echapper(autre.nom) + ' » : vous connaissez désormais les deux versions de cette guerre.'
                    : 'La campagne « ' + echapper(autre.nom) + ' » raconte la même guerre depuis l’autre camp.')
      : ''}</p></div>`;
  // En cas de victoire, un objectif de maintien encore valide (protéger) est rempli.
  const etatFinal = o => (f.victoire && o.etat === 'actif' && TYPES_MAINTIEN.includes(o.def.type)) ? 'reussi' : o.etat;
  const objectifs = MS.objectifs.filter(o => o.visible).map(o => {
    const e = etatFinal(o), c = e === 'reussi' ? '☑' : e === 'echoue' ? '☒' : '☐';
    return `<li class="${e}">${c} ${echapper(o.def.texte || o.id)}${principal(o) ? '' : ' <i>(secondaire)</i>'}</li>`;
  }).join('');
  el('finContenu').innerHTML = `<div class="sous">${echapper(M.titre || M.id)} · ${echapper(F.nom)}</div>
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
  el('bRejouer').onclick = () => { location.href = urlAvec({mission:M.id}); };
  if(suiv) el('bSuivante').onclick = () => { location.href = urlAvec({mission:suiv.id}); };
  if(autre) el('bAutreCamp').onclick = () => { location.href = urlAvec({campagne:autre.id}); };
  if(finCampagne) el('bRetourMenu').onclick = () => { location.href = location.pathname + '?diff=' + difficulte; };
  else el('bRetourCamp').onclick = () => { location.href = urlAvec({campagne:M.campagne}); };
  el('fin').classList.remove('cache');
  el('radio').classList.add('cache');
  jouerMusique(f.victoire ? 'victoire' : 'defaite');
}
let abandonArme = 0;
function abandonner(){
  if(!enJeu || partieFinie) return;
  const b = el('bAbandon');
  if(performance.now() - abandonArme > 4000){
    abandonArme = performance.now();
    b.textContent = 'Confirmer ?';
    setTimeout(() => { if(performance.now() - abandonArme >= 3900) b.textContent = MISSION ? 'Abandonner' : 'Quitter'; }, 4000);
    return;
  }
  ordonner({type:'abandon'});   // effet : appliquerOrdre ('abandon')
}

// =====================================================================
//  14. MUSIQUE (musique.js expose window.Musique ; tout appel est protégé)
// =====================================================================
const CLE_MUSIQUE = 'frontDeSel.musique';
const prefMusique = {coupee:false, volume:0.6};
try { const p = JSON.parse(localStorage.getItem(CLE_MUSIQUE) || 'null'); if(p){ prefMusique.coupee = !!p.coupee; if(isFinite(p.volume)) prefMusique.volume = Math.max(0, Math.min(1, p.volume)); } } catch(err){}
let musiquePrete = false, pisteVoulue = null, chaleurCombat = 0, musiqueT = 0;
function appelMusique(fn, ...args){
  try { if(window.Musique && typeof window.Musique[fn] === 'function') return window.Musique[fn](...args); }
  catch(err){ console.warn('[Musique] ' + fn + ' :', err); }
}
function sauverPrefMusique(){ try { localStorage.setItem(CLE_MUSIQUE, JSON.stringify(prefMusique)); } catch(err){} }
// Les navigateurs n'autorisent le son qu'après un geste de l'utilisateur.
function initMusique(){
  if(musiquePrete || !window.Musique) return;
  musiquePrete = true;
  appelMusique('init');
  appelMusique('volume', prefMusique.volume);
  appelMusique('couper', prefMusique.coupee);
  if(pisteVoulue) appelMusique('jouer', pisteVoulue);
}
addEventListener('pointerdown', initMusique, true);
addEventListener('keydown', initMusique, true);
function jouerMusique(nom){
  if(!nom) return;
  pisteVoulue = nom;
  if(musiquePrete) appelMusique('jouer', nom);
}
function basculerMusique(){
  prefMusique.coupee = !prefMusique.coupee;
  initMusique();
  appelMusique('couper', prefMusique.coupee);
  sauverPrefMusique(); majBoutonsMusique();
}
function reglerVolume(v){
  prefMusique.volume = Math.max(0, Math.min(1, v));
  if(prefMusique.coupee && v > 0){ prefMusique.coupee = false; appelMusique('couper', false); }
  initMusique();
  appelMusique('volume', prefMusique.volume);
  sauverPrefMusique(); majBoutonsMusique();
}
function majBoutonsMusique(){
  const dispo = !!window.Musique;
  for(const id of ['bMusique', 'bMusiqueMenu']){
    const b = el(id); if(!b) continue;
    b.textContent = !dispo ? 'Musique indisponible' : prefMusique.coupee ? 'Musique : non' : 'Musique : oui';
    b.title = 'Couper ou rétablir la musique (touche M)';
    b.disabled = !dispo; b.classList.toggle('coupee', prefMusique.coupee);
  }
  for(const id of ['volMusique', 'volMusiqueMenu']){ const r = el(id); if(r){ r.value = Math.round(prefMusique.volume*100); r.disabled = !dispo; } }
}
// Combats récents visibles ou impliquant le joueur -> intensité de la musique.
// Intensité par camp : chaleurCamps[camp] monte quand le camp est touché ou frappe ; chaleurVue, pour le seul
// joueur local, quand un combat sans lui se voit à sa caméra. Musique du joueur local : chaleurCombat =
// chaleurCamps[campLocal()] + chaleurVue (même somme qu'avant, quand tout passait par chaleurCombat).
let chaleurCamps = {}, chaleurVue = 0;
function noterCombat(c, auteur, deg){
  if(mondeMuet) return;   // hôte du mode ?echo : la musique suit le monde de l'invité
  const v = window.R3D && R3D.vue, k = Math.min(3, 0.3 + deg/30);
  const ca = auteur && auteur.camp;
  if(CAMPS_JOUEURS.includes(c.camp)) chaleurCamps[c.camp] = (chaleurCamps[c.camp] || 0) + k;
  if(ca && ca !== c.camp && CAMPS_JOUEURS.includes(ca)) chaleurCamps[ca] = (chaleurCamps[ca] || 0) + k;
  const implique = c.camp === campJoueur || ca === campJoueur;
  if(!implique && v && Math.hypot(c.x - v.x, c.y - v.y) < v.distance*0.9) chaleurVue += k;
}
function majMusique(dtReel){
  musiqueT -= dtReel;
  if(musiqueT > 0) return;
  musiqueT = 1;
  for(const id in chaleurCamps) chaleurCamps[id] *= 0.8;
  chaleurVue *= 0.8;
  chaleurCombat = (chaleurCamps[campJoueur] || 0) + chaleurVue;
  if(musiquePrete && enJeu && !partieFinie) appelMusique('intensite', Math.min(1, chaleurCombat/18));
}

// ---------- Qualité graphique (liste « Graphismes » du menu) ----------
// Le choix est mémorisé dans le navigateur et appliqué au chargement, par R3D.definirQualite
// (r3d-scene.js) si cette fonction existe. ?qualite=basse|moyenne|haute dans l'adresse force un
// niveau pour la session, sans le mémoriser.
const CLE_QUALITE = 'frontDeSel.qualite';
const QUALITES = ['basse', 'moyenne', 'haute'];
let qualiteGraphique = 'moyenne';
try { const q = localStorage.getItem(CLE_QUALITE); if(QUALITES.includes(q)) qualiteGraphique = q; } catch(err){}
function appliquerQualite(q, memoriser){
  qualiteGraphique = QUALITES.includes(q) ? q : 'moyenne';
  if(memoriser){ try { localStorage.setItem(CLE_QUALITE, qualiteGraphique); } catch(err){ /* le jeu fonctionne sans mémorisation */ } }
  try { if(window.R3D && typeof R3D.definirQualite === 'function') R3D.definirQualite(qualiteGraphique); }
  catch(err){ console.warn('[Graphismes] definirQualite :', err); }
  const s = el('qualite'); if(s) s.value = qualiteGraphique;
  // Changement de qualité choisi au menu : les nouveaux shaders sont compilés tout de suite, au clic,
  // plutôt qu'à la première image de la partie (au chargement, suiteLancement s'en charge).
  if(memoriser) prechaufferRendu();
}

// =====================================================================
//  14 bis. MODE SURPRISES (escarmouche seulement) : l'invasion des Veilleurs
// =====================================================================
// Déroulement : réglage sur l'écran de choix du camp (case « Mode Surprises ») ; à un instant tiré
// entre SURPRISE_MIN et SURPRISE_MAX s de jeu, la surprise se déclenche, précédée de signes
// avant-coureurs (« avance » secondes). Pour l'invasion : cinématique d'arrivée (simulation figée),
// proposition d'alliance (jeu en pause), puis combat contre le vaisseau-mère et ses unités (camp X).
// Essais : ?surprise=<secondes> active le mode et fixe l'instant ; declencherSurprise() le lance tout de suite.
// SURPRISES est une liste extensible : chaque entrée a une clé, un nom, ses signes et son déclenchement.
const SURPRISES = [
  {cle:'invasion', nom:'Invasion', avance:20, signes:signesInvasion, declencher:lancerInvasion},
];
const SURPRISE_MIN = 240, SURPRISE_MAX = 420;
const COULEUR_ALLIE = '#c39bff';          // l'allié sur la minicarte
const ENTREE_VAISSEAU = 280;              // le vaisseau s'arrête à cette distance (px) du bord de carte
const PORTEE_RAYON = 540;                 // le rayon principal vise jusqu'à cette distance du centre du vaisseau
const VITESSE_PLASMA = 520;               // px/s
const PREFERENCE_JOUEUR = 0;              // voir baseVisee (400 avant : le vaisseau visait le joueur toute la partie)
const ALTERNANCE_DUREE = 150;             // s sur une même base avant de passer à l'autre (voir baseVisee)
const ALTERNANCE_DEGATS = 0.2;            // ou dès cette part de sa santé de départ perdue sur cette base
// etat : 'aucune' | 'attente' | 'signes' | 'cinematique' | 'dialogue' | 'combat'
// gel : simulation figée (cinématique, dialogue) ; arrivee : le vaisseau-mère est entré en jeu.
const surprise = {demandee:false, actif:false, def:null, instant:Infinity, etat:'aucune', gel:false, arrivee:false,
  vaisseauDetruit:false, refusee:false, signeI:0, secours:false, cineT:0, jalonSecours:0, plan:null, majT:0, alerteT:-99};
let instantForce = null;                  // ?surprise=<secondes>

const SIGNES_INVASION = [
  'Radio : « …kssh… vigie de Cap-Sorel… anomalie en haute altitude… on perd le… »',
  'Radio : « …toutes les fréquences saturent… la pression chute sur toute la côte… »',
  'Radio : « …répétez… un objet… non, quelque chose de bien plus gros… chhh… »',
  'Radio : « …à toutes les unités… levez les yeux… »',
];
const SOUS_TITRES_INVASION = {
  ciel:'« Vigie de Cap-Sorel. Le ciel… le ciel change de couleur. »',
  nuages:'« Quelque chose pousse les nuages devant lui. Quelque chose d’immense. »',
  percee:'« Contact. Aucune signature connue. Il ne répond sur aucune fréquence. »',
  survol:'« Il ne choisit pas de camp. Il est venu pour la côte entière. »',
  fin:'« Les Veilleurs sont arrivés. »',
};

// Nom d'une faction avec son article : forme 'le' (« la République de Karsk ») ou 'a' (« au Groupe Halden »).
const ARTICLES_FACTIONS = {halden:{le:'le Groupe Halden', a:'au Groupe Halden'}, karsk:{le:'la République de Karsk', a:'à la République de Karsk'}};
function nomFaction(camp, forme, majuscule){
  const c = camps[camp], t = c && ARTICLES_FACTIONS[c.faction];
  const s = t ? t[forme] : faction(camp).nom;
  return majuscule ? s.charAt(0).toUpperCase() + s.slice(1) : s;
}
function paramsInvasion(){ return (DIFFICULTES[difficulte] || DIFFICULTES.normal).invasion; }
const ASSOMBRI_COMBAT = 0.5;   // niveau du ciel pendant le combat contre le vaisseau (1 = cinématique)
function assombrir(k){
  try { if(window.R3D && typeof R3D.assombrir === 'function') R3D.assombrir(k); }
  catch(err){ console.warn('[Surprises] assombrir :', err); }
}
function vaisseauMere(){ return ents.find(e => e.camp === 'X' && !e.mort && e.def.forme === 'vaisseauMere') || null; }

// Interface : case à cocher, paramètre d'adresse, boutons d'alliance (appelé une fois, au lancement).
function initInterfaceSurprises(params){
  const s = params.get('surprise');
  if(s !== null && isFinite(parseFloat(s))){ instantForce = Math.max(1, parseFloat(s)); surprise.demandee = true; }
  else if(params.get('surprises') === '1') surprise.demandee = true;   // case cochée avant un changement de carte
  const c = el('modeSurprises');
  if(c){ c.checked = surprise.demandee; c.onchange = () => { surprise.demandee = c.checked; }; }
  const b = el('bAlliance'); if(b) b.onclick = () => ordonner({type:'proposerTreve'});
  const o = el('bFaireAlliance'); if(o) o.onclick = () => ordonner({type:'alliance', oui:true});
  const n = el('bRefuserAlliance'); if(n) n.onclick = () => ordonner({type:'alliance', oui:false});
}
// Option « Galeries de tir » (novembre 2026) : case à cocher de l'écran d'escarmouche, sur le modèle de
// « Mode Surprises » (aucune mémorisation dans le navigateur ; gardée d'une carte à l'autre par le
// paramètre d'adresse ?galeries=1, qui sert aussi aux essais automatiques). Appelé une fois, au lancement.
// Réserves de départ de l'escarmouche (20 novembre 2026, demande du propriétaire) : de 0 à 2 500, par paliers de
// 200 (2 500 n'est pas un multiple de 200 : c'est le dernier choix, après 2 400). Les mêmes pour tous les camps,
// ordinateurs compris ; 1 000 par défaut, comme avant. Liste déroulante de l'écran d'escarmouche, gardée d'une carte
// à l'autre par le paramètre d'adresse ?reserves=, sans mémorisation dans le navigateur. Les missions gardent leurs
// propres réserves ; en ligne, c'est le choix de l'hôte qui vaut (il lance la partie par demarrer).
const RESERVES_DEPART_DEFAUT = 1000;
const RESERVES_DEPART_CHOIX = (() => { const L = []; for(let v = 0; v < 2500; v += 200) L.push(v); L.push(2500); return L; })();
let reservesDepart = RESERVES_DEPART_DEFAUT;
// Valeur de départ valide la plus proche d'un texte ou d'un nombre ; la valeur par défaut si ce n'en est pas un. Pure.
function reservesDepartValides(v){
  const n = typeof v === 'number' ? v : (typeof v === 'string' && /^\d+$/.test(v) ? parseInt(v, 10) : NaN);
  return RESERVES_DEPART_CHOIX.includes(n) ? n : RESERVES_DEPART_DEFAUT;
}
// Charge des collecteurs (20 novembre 2026, décision du propriétaire) : 50 par voyage (habituel) ou 100, au choix sur
// l'écran d'escarmouche ; gardé d'une carte à l'autre par ?collecte=100. À 100, le chargement par seconde double
// aussi (25 au lieu de 12,5) : la navette garde son rythme, 4 s au champ, et le revenu double pour tous les camps
// (mesuré sur des duels d'ordinateurs : parties de 4 à 7 minutes au lieu de 10 à 15, galeries rarement utilisées).
// Escarmouche seulement : les campagnes restent à 50. Le choix est écrit dans la table de l'unité au lancement de
// chaque partie (appliquerChargeCollecteurs), jamais ailleurs.
// (29 novembre 2026, lot « confort », décision du propriétaire : en ligne aussi, au choix de l'hôte, avec un
// avertissement dans le salon ; jusque-là, la charge y était forcée à 50. Voir reglagesSalon, section 11 quater.)
const COLLECTEUR_HABITUEL = Object.freeze({capacite:UNITES.collecteur.capacite, chargement:UNITES.collecteur.chargement});
const CHARGES_COLLECTEURS = [50, 100];
let chargeCollecteurs = COLLECTEUR_HABITUEL.capacite;
function appliquerChargeCollecteurs(charge){
  const k = CHARGES_COLLECTEURS.includes(charge) ? charge/COLLECTEUR_HABITUEL.capacite : 1;
  UNITES.collecteur.capacite = COLLECTEUR_HABITUEL.capacite*k;
  UNITES.collecteur.chargement = COLLECTEUR_HABITUEL.chargement*k;
}
function initInterfaceReserves(params){
  if(params.get('reserves') !== null) reservesDepart = reservesDepartValides(params.get('reserves'));
  if(params.get('collecte') === '100') chargeCollecteurs = 100;
  const k = el('chargeCollecteurs');
  if(k){ k.value = String(chargeCollecteurs); k.onchange = () => { chargeCollecteurs = k.value === '100' ? 100 : COLLECTEUR_HABITUEL.capacite; }; }
  const c = el('reservesDepart');
  if(!c) return;
  c.innerHTML = '';
  for(const v of RESERVES_DEPART_CHOIX){
    const o = document.createElement('option');
    o.value = String(v); o.textContent = v.toLocaleString('fr-FR') + (v === RESERVES_DEPART_DEFAUT ? ' (habituel)' : '');
    c.appendChild(o);
  }
  c.value = String(reservesDepart);
  c.onchange = () => { reservesDepart = reservesDepartValides(c.value); };
}
function initInterfaceGaleries(params){
  if(params.get('galeries') === '1'){ optionGaleries = true; galeriesEnLigne = true; }   // (galeriesEnLigne : case du salon pré-cochée)
  const c = el('modeGaleries');
  if(c){ c.checked = optionGaleries; c.onchange = () => { optionGaleries = c.checked; }; }
  // Brouillard de guerre (décembre 2026) : même principe (?brouillard=1 ; brouillardEnLigne : case du salon pré-cochée).
  if(params.get('brouillard') === '1'){ optionBrouillard = true; brouillardEnLigne = true; }
  const k = el('modeBrouillard');
  if(k){ k.checked = optionBrouillard; k.onchange = () => { optionBrouillard = k.checked; }; }
  const x = el('explBrouillardIA'); if(x) x.textContent = phraseBrouillardIA();
  // Bâtiments d'IA (9 décembre 2026) : même principe (?calcul=1), hors ligne seulement (aucune case dans le salon).
  if(params.get('calcul') === '1') optionCalcul = true;
  const q = el('modeCalcul');
  if(q){ q.checked = optionCalcul; q.onchange = () => { optionCalcul = q.checked; }; }
}
// Ce que l'écran dit de l'ordinateur et du brouillard (une seule source : l'interrupteur BROUILLARD.iaAveugle).
function phraseBrouillardIA(){ return BROUILLARD.iaAveugle === true ? 'L’ordinateur joue lui aussi dans le brouillard.' : 'L’ordinateur, lui, voit toute la carte.'; }
// Message de début de partie quand le brouillard est coché (null sinon) : il dit si l'ordinateur voit tout.
function messageBrouillard(){
  if(!brouillardActif()) return null;
  return 'Brouillard de guerre : vous ne voyez que les alentours de vos bâtiments et de vos unités.' + (campsIA().length ? ' ' + (ordinateursVoientTout() ? 'L’ordinateur, lui, voit toute la carte.' : 'L’ordinateur joue lui aussi dans le brouillard.') : '');
}
// Début d'une escarmouche (appelé par demarrer) : tirage de la surprise et de son instant.
function preparerSurprises(){
  alliance = false;
  Object.assign(surprise, {actif:false, def:null, instant:Infinity, etat:'aucune', gel:false, arrivee:false,
    vaisseauDetruit:false, refusee:false, signeI:0, secours:false, cineT:0, jalonSecours:0, plan:null, majT:0, alerteT:-99, alertesT:{}});
  const b = el('bAlliance'); if(b) b.classList.add('cache');
  if(!surprise.demandee || MISSION) return;
  surprise.actif = true;
  surprise.def = SURPRISES[Math.floor(Math.random()*SURPRISES.length)];
  surprise.instant = instantForce != null ? instantForce : SURPRISE_MIN + Math.random()*(SURPRISE_MAX - SURPRISE_MIN);
  surprise.etat = 'attente';
  // Construit le vaisseau et compile ses matériaux dès maintenant : pas d'à-coup au début de la cinématique.
  try { if(window.R3D && R3D.Aliens && R3D.Aliens.preparer) R3D.Aliens.preparer(); }
  catch(err){ console.warn('[Surprises] préparation du rendu des envahisseurs :', err); }
}
// Pour les essais : déclenche tout de suite (active le mode si besoin). Renvoie vrai si c'est parti.
function declencherSurprise(){
  if(!enJeu || MISSION || partieFinie || window.MODE_DEMO) return false;
  if(!surprise.actif){ surprise.actif = true; surprise.def = SURPRISES[0]; surprise.etat = 'attente'; }
  if(surprise.etat !== 'attente' && surprise.etat !== 'signes') return false;
  surprise.instant = temps;
  surprise.def.declencher();
  return true;
}
window.declencherSurprise = declencherSurprise;
// Appelé par miseAJour (escarmouche, mode actif).
function majSurprise(dt){
  const S = surprise;
  if(S.etat === 'attente' || S.etat === 'signes'){
    const reste = S.instant - temps;
    if(S.etat === 'attente' && reste <= (S.def.avance || 0)){ S.etat = 'signes'; S.signeI = 0; }
    if(S.etat === 'signes' && S.def.signes) S.def.signes(reste);
    if(reste <= 0){
      // Partie déjà jouée (un camp n'a plus de bâtiment) : la fin normale passe avant l'événement.
      const aBat = c => ents.some(e => e.camp === c && e.est === 'batiment' && !e.mort && !estGalerie(e) && !estAnnexe(e));   // galerie, extracteur, immeuble : ne comptent pas
      if(aBat(campJoueur) && campsEnJeu().some(c => hostile(campJoueur, c) && aBat(c))) S.def.declencher(); else S.instant = temps + 1;
    }
  } else if(S.etat === 'combat') majEnvahisseurs(dt);
}

// ---------- Invasion : signes, cinématique, alliance ----------
function signesInvasion(reste){
  const avance = surprise.def.avance || 20, k = Math.max(0, Math.min(1, 1 - reste/avance));
  assombrir(0.45*k);
  const i = Math.floor((avance - reste)/(avance/SIGNES_INVASION.length));
  while(surprise.signeI <= i && surprise.signeI < SIGNES_INVASION.length) notifier('tous', SIGNES_INVASION[surprise.signeI++], 'alerte');
}
// Trajectoire d'arrivée : par le milieu du bord de carte le plus éloigné des deux bases à la fois (le plus
// grand des deux minimums), en écartant un bord en mer ; le vaisseau s'arrête à l'entrée de la carte.
function planArrivee(){
  const centreDe = camp => { const q = ents.find(b => b.camp === camp && b.type === 'qg' && !b.mort) || ents.find(b => b.camp === camp && b.est === 'batiment' && !b.mort);
    const d = basesCarte[camp]; return q ? {x:q.x, y:q.y} : {x:(d.c + 1.5)*TUILE, y:(d.r + 1.5)*TUILE}; };
  const bases = campsEnJeu().filter(enVie).map(centreDe);
  const bords = [{x:LARG/2, y:0, nx:0, ny:1}, {x:LARG/2, y:HAUT, nx:0, ny:-1}, {x:0, y:HAUT/2, nx:1, ny:0}, {x:LARG, y:HAUT/2, nx:-1, ny:0}];
  let best = bords[0], bs = -Infinity;
  for(const b of bords){
    const enMer = isFinite(cote(b.x)) && b.y + b.ny*ENTREE_VAISSEAU > cote(b.x) - 10;
    const s = Math.min(...bases.map(p => Math.hypot(p.x - b.x, p.y - b.y))) - (enMer ? 1e6 : 0);
    if(s > bs){ bs = s; best = b; }
  }
  const arrivee = {x:best.x + best.nx*ENTREE_VAISSEAU, y:best.y + best.ny*ENTREE_VAISSEAU};
  return {bases, arrivee, depart:{x:best.x - best.nx*2400, y:best.y - best.ny*2400}, angle:Math.atan2(best.ny, best.nx),
    vueFin:{x:arrivee.x + best.nx*520, y:arrivee.y + best.ny*520, distance:1500}};
}
function lancerInvasion(){
  const S = surprise;
  if(S.etat === 'cinematique' || S.etat === 'dialogue' || S.etat === 'combat') return;
  S.etat = 'cinematique'; S.gel = true; S.secours = false; S.passee = false; S.cineT = 0; S.jalonSecours = 0;
  mode = null; souris.bas = false;
  for(const k in touchesZoom) delete touchesZoom[k];
  S.plan = planArrivee();
  for(const id of ['barre', 'panneau', 'mini', 'messages', 'aide']) el(id).classList.add('cache');
  const cine = el('cine'), texte = el('cineTexte');
  cine.classList.remove('cache', 'secours'); texte.textContent = ''; texte.classList.remove('vu');
  jouerMusique('invasion');
  const C = window.R3D && R3D.Cinematique;
  let lancee = false;
  if(C && typeof C.jouer === 'function'){
    try {
      lancee = C.jouer('arrivee', {depart:S.plan.depart, arrivee:S.plan.arrivee, bases:S.plan.bases, alt:UNITES.vaisseauMere.alt,
        vueFin:S.plan.vueFin, surJalon:jalonCinematique}, finCinematique) !== false;
    } catch(err){ console.warn('[Surprises] cinématique impossible :', err); lancee = false; }
  }
  // Sans module de cinématique (ou s'il a échoué avant de commencer) : simple fondu avec le texte.
  if(!lancee && S.etat === 'cinematique'){ S.secours = true; cine.classList.add('secours'); jalonCinematique('ciel'); }
}
function jalonCinematique(nom){
  const t = SOUS_TITRES_INVASION[nom], zone = el('cineTexte');
  if(!t || !zone) return;
  zone.textContent = t; zone.classList.add('vu');
}
// Une image de cinématique (appelée par la boucle, ou à la main dans les essais) : dtReel en secondes.
const JALONS_SECOURS = [['ciel', 0], ['percee', 2.5], ['fin', 5]], DUREE_SECOURS = 7.5;
function avancerCinematique(dtReel){
  const S = surprise;
  if(S.etat !== 'cinematique') return;
  S.cineT += dtReel;
  if(S.secours){
    while(S.jalonSecours < JALONS_SECOURS.length && S.cineT >= JALONS_SECOURS[S.jalonSecours][1]) jalonCinematique(JALONS_SECOURS[S.jalonSecours++][0]);
    if(S.cineT >= DUREE_SECOURS){ finCinematique(); return; }
    R3D.majCamera();
  } else {
    try { R3D.Cinematique.maj(dtReel); }
    catch(err){ console.warn('[Surprises] cinématique interrompue :', err); finCinematique(); return; }
    if(S.etat !== 'cinematique') return;     // terminée pendant cette image
  }
  // Le monde reste figé (dt = 0) ; seule la cinématique avance.
  R3D.Unites.sync(ents, temps, 0);
  R3D.Batiments.sync(ents, noeuds, temps, 0);
  if(R3D.Aliens && R3D.Aliens.sync) R3D.Aliens.sync(ents, effets, temps, 0);
  R3D.Effets.sync(effets, projectiles, temps, 0);
  if(R3D.Brouillard) R3D.Brouillard.maj(null);   // brouillard de guerre : levé pendant la cinématique
  R3D.rendre(temps, dtReel);
  kctx.clearRect(0, 0, largEcran, hautEcran);
}
function passerCinematique(){
  const S = surprise;
  if(S.etat !== 'cinematique') return;
  S.passee = true;
  if(!S.secours){
    try { if(R3D.Cinematique && R3D.Cinematique.active) R3D.Cinematique.passer(); }
    catch(err){ console.warn('[Surprises] passer la cinématique :', err); }
  }
  if(S.etat === 'cinematique') finCinematique();
}
// Fin de la cinématique : le vaisseau-mère entre en jeu là où la cinématique l'a laissé, puis la
// proposition d'alliance s'affiche, jeu en pause.
function finCinematique(){
  const S = surprise;
  if(S.etat !== 'cinematique') return;
  el('cine').classList.add('cache');
  for(const id of ['barre', 'panneau', 'mini', 'messages']) el(id).classList.remove('cache');
  const P = paramsInvasion(), D = UNITES.vaisseauMere;
  // Pose laissée par le module (à params.arrivee, même après passer()) : l'entité naît sous le modèle.
  const pose = (!S.secours && window.R3D && R3D.Cinematique && R3D.Cinematique.pose) || null;
  const x = pose && isFinite(pose.x) ? pose.x : S.plan.arrivee.x, y = pose && isFinite(pose.y) ? pose.y : S.plan.arrivee.y;
  const v = creerUnite('vaisseauMere', 'X', x, y);
  Object.assign(v, {alt:pose && pose.alt > 0 ? pose.alt : D.alt, angle:pose && isFinite(pose.angle) ? pose.angle : S.plan.angle,
    pv:P.pv, pvMax:P.pv, bouclier:P.bouclier, bouclierMax:P.bouclier, charge:0, cibleRayon:null,
    rayonEtat:'recharge', rayonT:P.rayonRecharge*0.6, rayonScan:0, rayonFinT:0, chargeT:0,
    dardT:8, rodeurT:16, campVise:null, batVise:null, viseT:0, eclatT:-9, defT:0, observeT:P.observation || 0});
  v.angleT = v.angle;
  S.arrivee = true;
  assombrir(ASSOMBRI_COMBAT);
  if(S.secours){ const f = S.plan.vueFin; R3D.vue.x = f.x; R3D.vue.y = f.y; R3D.vue.distance = f.distance; bornerCamera(); }
  S.etat = 'dialogue';
  ouvrirDialogueAlliance();
}
// Autres camps encore en jeu ; à deux camps, l'adversaire unique (textes du duel inchangés).
function autresCampsVivants(vue){ vue = vue || campJoueur; return campsEnJeu().filter(c => c !== vue && enVie(c)); }
function treveGenerale(vue){ return autresCampsVivants(vue).length > 1; }
function ouvrirDialogueAlliance(){
  if(treveGenerale()){
    const liste = autresCampsVivants().map(c => echapper(nomCamp(c).toLowerCase() + ' (' + faction(c).nom + ')')).join(', ');
    el('allianceTitre').textContent = 'Proposer une trêve générale ?';
    el('allianceTexte').innerHTML =
      `<p>Un vaisseau d’origine inconnue s’est immobilisé au-dessus de ${echapper(CARTE.nom)}. Il attaquera toutes les bases, l’une après l’autre.</p>
       <p class="choix"><b>Faire alliance</b> : trêve immédiate et définitive entre tous les camps encore en jeu (${liste}).
       Toutes les forces se tournent contre les envahisseurs ; chacun vient défendre les bases menacées quand la sienne est tranquille.
       Tous les camps gagnent ensemble si le vaisseau-mère est détruit. Si votre base tombe, c’est la défaite.</p>
       <p class="choix"><b>Refuser</b> : chacun garde ses équipes, et les envahisseurs frappent tout le monde. Pour gagner, il faudra
       détruire le vaisseau-mère <b>et</b> toutes les bases adverses. Vous pourrez encore proposer la trêve plus tard, depuis la barre du haut.</p>`;
    el('alliance').classList.remove('cache');
    return;
  }
  const adv = autresCampsVivants()[0] || 'I';
  const nom = echapper(nomFaction(adv, 'le', true)), nom2 = echapper(nomFaction(adv, 'le'));
  el('allianceTitre').textContent = 'Proposer une alliance ' + nomFaction(adv, 'a') + ' ?';
  el('allianceTexte').innerHTML =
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
  const S = surprise;
  if(S.etat !== 'dialogue') return;
  el('alliance').classList.add('cache');
  S.gel = false; S.etat = 'combat';
  if(oui) conclureAlliance();
  else {
    S.refusee = true;
    el('bAlliance').classList.remove('cache');
    el('bAlliance').textContent = treveGenerale() ? 'Proposer une trêve' : 'Proposer une alliance';
    notifier('tous', v => treveGenerale(v) ? 'Trêve refusée : les envahisseurs attaquent tout le monde, et chaque équipe poursuit sa guerre.'
      : 'Guerre à trois : les envahisseurs attaquent tout le monde, et ' + nomFaction(autresCampsVivants(v)[0] || 'I', 'le') + ' aussi.', 'alerte');
  }
}
function proposerAlliance(){
  if(surprise.etat !== 'combat' || alliance || partieFinie) return;
  conclureAlliance();
}
// Alliance : trêve générale, plus aucun camp de joueur n'est hostile à un autre (dans les deux sens) ;
// les tirs en cours entre eux sont annulés.
function conclureAlliance(){
  const treve = treveGenerale(), adv = autresCampsVivants()[0] || 'I';
  alliance = true;
  el('bAlliance').classList.add('cache');
  for(const u of ents){
    if(u.mort) continue;
    if(u.cible && !hostile(u.camp, u.cible.camp)) u.cible = null;
    const o = u.ordre;
    if(o && o.type === 'attaquer' && o.cible && !hostile(u.camp, o.cible.camp)) u.ordre = null;
    // Les vagues de l'ordinateur en route vers la base du joueur sont rappelées (majIA les redirige).
    if(camps[u.camp] && camps[u.camp].ia && u.est === 'unite' && o && o.type === 'attaqueDeplacement'){ u.ordre = null; u.chemin = null; }
  }
  projectiles = projectiles.filter(p => !(p.cible && allies(p.camp, p.cible.camp)));
  notifier('tous', v => treveGenerale(v) || treve ? 'Tous les camps acceptent la trêve. Cessez-le-feu général : toutes les forces contre le vaisseau-mère !'
    : nomFaction(v === campJoueur ? adv : campJoueur, 'le', true) + ' accepte l’alliance. Cessez-le-feu : toutes les forces contre le vaisseau-mère !', 'succes');
}

// ---------- Envahisseurs : vaisseau-mère, dards, rôdeurs ----------
// Tir de plasma (dards, rôdeurs, défense rapprochée du vaisseau) : projectile guidé, lent et visible.
function tirPlasma(u, c, deg){
  let sx = u.x, sy = u.y, h1 = hauteurVisee(u);
  if(u.def.forme === 'vaisseauMere'){
    const a = Math.atan2(c.y - u.y, c.x - u.x);
    sx = u.x + Math.cos(a)*u.rayon*0.55; sy = u.y + Math.sin(a)*u.rayon*0.55; h1 = Math.max(20, u.alt - 40);
  }
  const h2 = hauteurVisee(c), d = Math.hypot(c.x - sx, c.y - sy, h2 - h1);
  lancerProjectile({genre:'plasma', arme:'plasma', sx, sy, tx:c.x, ty:c.y, h1, h2, t:0, duree:Math.max(0.15, d/VITESSE_PLASMA),
    degats:deg, zone:0, camp:u.camp, auteur:u, cible:c});
}
// Bouclier : il absorbe les dégâts tant qu'il tient (éclat visible à l'impact, une fois par 0,2 s au plus).
// Renvoie les dégâts qui le traversent.
function absorberBouclier(c, deg, auteur){
  const pris = Math.min(c.bouclier, deg);
  c.bouclier -= pris; c.toucheT = temps;
  noterCombat(c, auteur, pris);
  if(temps - (c.eclatT || -9) > 0.2){
    c.eclatT = temps;
    let x = c.x, y = c.y;
    if(auteur && isFinite(auteur.x)){ const dx = auteur.x - c.x, dy = auteur.y - c.y, d = Math.hypot(dx, dy) || 1, r = Math.min(d, c.rayon); x += dx/d*r; y += dy/d*r; }
    effet('bouclier', {x, y, h:altitudeDe(c), t:temps, duree:0.6});
  }
  return deg - pris;
}
// Camp et bâtiment visés : la base la plus proche d'abord, puis l'une après l'autre (comme l'annonce le
// dialogue d'alliance) : le vaisseau change de base après ALTERNANCE_DUREE s, ou dès qu'il a subi
// ALTERNANCE_DEGATS (part de ses PV et bouclier de départ) depuis le dernier changement. Une base rasée
// lui fait viser l'autre. (Avant novembre 2026 : il restait sur la première base jusqu'à la raser, et la
// préférence pour le joueur le faisait viser le camp J toute la partie.)
function baseVisee(u){
  // Galerie de tir (novembre 2026) : ne compte pas pour une base encore debout, et n'est pas visée fermée.
  const aDesBats = camp => ents.some(b => b.camp === camp && b.est === 'batiment' && !b.mort && !estGalerie(b) && !estAnnexe(b));   // (extracteur : 25 novembre 2026 ; immeuble : lot 4)
  const sante = (u.pv || 0) + (u.bouclier || 0);
  let changer = !u.campVise || !aDesBats(u.campVise);
  if(!changer && (temps >= (u.alterneT || 0) || (u.santeVisee || 0) - sante >= ALTERNANCE_DEGATS*((u.pvMax || 0) + (u.bouclierMax || 0)))){
    const autre = campsEnJeu().find(c => c !== u.campVise && hostile('X', c) && aDesBats(c));
    if(autre) changer = true; else { u.alterneT = temps + ALTERNANCE_DUREE; u.santeVisee = sante; }
  }
  if(changer){
    let best = null, bd = Infinity;
    // Premier choix : la base la plus proche (PREFERENCE_JOUEUR px d'avance au joueur, à 0 désormais).
    // Changements suivants : l'autre base, si elle a encore des bâtiments.
    const exclu = u.campVise && aDesBats(u.campVise) ? u.campVise : null;
    // À plus de deux camps : la base visitée il y a le plus longtemps (jamais visitée d'abord), puis la plus
    // proche, pour faire le tour de toutes les bases.
    u.vises = u.vises || {};
    for(const b of ents) if(b.est === 'batiment' && !b.mort && !galerieFermee(b) && !estAnnexe(b) && hostile('X', b.camp) && b.camp !== exclu){
      const d = dist(u, b) - (b.camp === campJoueur ? PREFERENCE_JOUEUR : 0) + (u.vises[b.camp] != null ? 1e6 + u.vises[b.camp]*1e3 : 0);
      if(d < bd){ bd = d; best = b.camp; }
    }
    if(best) u.vises[best] = temps;
    if(!best) best = exclu;
    u.alterneT = temps + ALTERNANCE_DUREE; u.santeVisee = sante;
    if(best !== u.campVise && best){
      notifier('tous', v => best === v ? {texte:'Le vaisseau-mère se dirige vers notre base !', genre:'alerte'} :
        {texte:'Le vaisseau-mère se dirige vers la base ' + (allies(best, v) ? 'alliée' : 'adverse') +
        (campsEnJeu().length > 2 ? ' (' + nomCamp(best).toLowerCase() + ').' : '.'), genre:'info'});
    }
    u.campVise = best; u.batVise = null;
  }
  if(!u.campVise) return null;
  if(!u.batVise || u.batVise.mort || galerieFermee(u.batVise) || temps >= u.viseT){
    u.viseT = temps + 2;
    let best = null, bd = Infinity;
    for(const b of ents) if(b.est === 'batiment' && !b.mort && !galerieFermee(b) && b.camp === u.campVise){ const d = dist(u, b); if(d < bd){ bd = d; best = b; } }
    u.batVise = best;
  }
  return u.batVise;
}
// Point d'impact du rayon : là où il fait le plus de mal (bâtiments surtout) ; un groupe d'unités seul
// doit compter au moins trois unités. null si rien ne vaut un tir.
function cibleDuRayon(u, P){
  let best = null, bs = 0;
  for(const c of ents){
    // Galerie de tir fermée (novembre 2026) : ni visée ni comptée.
    if(c.mort || galerieFermee(c) || !hostile('X', c.camp) || enVol(c) || dist(u, c) > PORTEE_RAYON) continue;
    let s = 0;
    for(const e of ents){
      if(e.mort || galerieFermee(e) || !hostile('X', e.camp) || enVol(e)) continue;
      if(Math.hypot(e.x - c.x, e.y - c.y) - (e.rayon || 0)*0.5 <= P.rayonZone) s += e.est === 'batiment' ? 3 : 1;
    }
    if(c.est === 'batiment' && c === u.batVise) s += 2;
    if(s > bs && s >= (c.est === 'batiment' ? 3 : 5)){ bs = s; best = c; }
  }
  return best;
}
// Cibles de la défense rapprochée : les appareils en vol d'abord, puis les unités au sol, à portée
// (comptée depuis le centre). Les fantassins, qui visent le bord du vaisseau, peuvent tirer juste hors
// de cette portée : c'est voulu (essais : l'allonger rendait l'invasion presque imbattable).
function ciblesDefense(u, n){
  // Portée comptée depuis la coque (et non depuis le centre) : sinon les fantassins, qui visent le bord
  // de l'immense vaisseau, le criblaient de hors de portée de sa défense rapprochée.
  const choix = [], portee = u.def.portee + (u.rayon || 0)*0.25;
  for(const e of ents){
    if(e.est !== 'unite' || e.def.ouvrier || !peutCibler(u, e)) continue;   // les ouvriers ne sont pas visés
    const d = dist(u, e);
    if(d > portee) continue;
    // Les collecteurs (sans arme) ne passent qu'après tout le reste : ils étaient criblés en premier.
    const s = d - (enVol(e) ? 400 : 0) + (e.def.collecteur ? 2000 : 0);
    choix.push({e, s});
  }
  choix.sort((a, b) => a.s - b.s);
  return choix.slice(0, n).map(c => c.e);
}
// L'ordinateur esquive le rayon comme le ferait un joueur attentif : chaque unité au sol prise dans un
// cercle d'alerte en sort par le chemin le plus court (les avions en vol ne craignent rien).
function esquiverRayon(unites){
  let cercles = null;
  for(const f of effets) if(f.type === 'chargeSol'){ (cercles || (cercles = [])).push(f); }
  if(!cercles) return;
  for(const u of unites){
    if(u.mort || enVol(u)) continue;
    for(const c of cercles){
      const dx = u.x - c.x, dy = u.y - c.y, d = Math.hypot(dx, dy);
      if(d > c.rayon + 25) continue;
      const k = (c.rayon + 80)/(d || 1), p = pointLibre(c.x + (d ? dx : 1)*k, c.y + dy*k);
      u.ordre = {type:'aller', x:p.x, y:p.y}; u.cible = null; u.chemin = null;
      break;
    }
  }
}
function compterX(type){ let n = 0; for(const e of ents) if(e.camp === 'X' && !e.mort && e.type === type) n++; return n; }
function majVaisseauMere(u, dt){
  if(u.demo){ u.angle += dt*0.02; return; }   // vitrine (?demo) : il plane sans combattre
  const P = paramsInvasion();
  // Aucune récupération : ni le bouclier ni la coque ne se régénèrent (voir aussi majUnite : pas de
  // régénération d'élite pour le vaisseau).
  // Observation : à son arrivée, il reste immobile et ne tire pas son rayon pendant P.observation s
  // (le temps, pour les joueurs, de préparer leur défense antiaérienne).
  if(u.observeT > 0){
    u.observeT -= dt;
    if(u.observeT <= 0) notifier('tous', 'Le vaisseau-mère se met en mouvement.', 'alerte');
  }
  // Déplacement : très lent, vers le bâtiment visé ; il s'immobilise au-dessus de lui.
  const b = u.observeT > 0 ? null : baseVisee(u);
  if(b){
    const dx = b.x - u.x, dy = b.y - u.y, d = Math.hypot(dx, dy);
    u.angle = tournerVers(u.angle, Math.atan2(dy, dx), dt*0.15);
    if(d > 140){ const v = Math.min(d - 140, P.vitesse*dt); u.x += dx/d*v; u.y += dy/d*v; }
  }
  // Rayon principal : repos -> montée en puissance (cercle d'alerte au sol, P.charge s) -> impact.
  if(u.rayonEtat === 'recharge'){
    u.rayonT -= dt;
    if(u.cibleRayon && temps >= u.rayonFinT) u.cibleRayon = null;
    if(u.rayonT <= 0) u.rayonEtat = 'pret';
  } else if(u.rayonEtat === 'pret' && !(u.observeT > 0)){
    u.rayonScan -= dt;
    if(u.rayonScan <= 0){
      u.rayonScan = 0.5;
      const c = cibleDuRayon(u, P);
      if(c){
        u.cibleRayon = {x:c.x, y:c.y}; u.rayonEtat = 'charge'; u.chargeT = 0; u.charge = 0;
        effet('chargeSol', {x:c.x, y:c.y, rayon:P.rayonZone, t:temps, duree:P.charge});
        // Alerte à chaque camp de joueur qui a des entités dans le cercle (au plus une toutes les 10 s par camp).
        const alertesT = surprise.alertesT || (surprise.alertesT = {});
        for(const v of campsEnJeu()){
          if(!(temps - (alertesT[v] != null ? alertesT[v] : -99) > 10)) continue;
          if(!ents.some(e => e.camp === v && !e.mort && Math.hypot(e.x - c.x, e.y - c.y) < P.rayonZone + 60)) continue;
          alertesT[v] = temps; alertes[v] = {t:temps, x:c.x, y:c.y};
          if(v === campJoueur) surprise.alerteT = temps;
          notifier(v, 'Le vaisseau-mère charge son rayon : sortez du cercle ! (Espace pour y aller)', 'alerte');
        }
      }
    }
  } else if(u.rayonEtat === 'charge'){
    u.chargeT += dt; u.charge = Math.min(1, u.chargeT/P.charge);
    if(u.chargeT >= P.charge){
      const c = u.cibleRayon;
      effet('rayon', {x1:u.x, y1:u.y, h1:Math.max(20, u.alt - 30), x2:c.x, y2:c.y, h2:0, t:temps, duree:1.5, largeur:32});
      explosionZone(c.x, c.y, P.rayonZone, P.rayonDeg, 'rayon', u, 0.55);
      effet('explosion', {x:c.x, y:c.y, h:0, r:P.rayonZone*0.8, duree:1, grande:true});
      brulure(c.x, c.y, P.rayonZone*0.7);
      u.rayonEtat = 'recharge'; u.rayonT = P.rayonRecharge; u.charge = 0; u.rayonFinT = temps + 1.5; u.tirT = temps;
    }
  }
  // Défense rapprochée : deux tirs de plasma par salve.
  u.defT -= dt;
  if(u.defT <= 0){
    u.defT = u.def.cadence;
    for(const c of ciblesDefense(u, 2)) tirPlasma(u, c, P.defDeg);
  }
  // Escadrilles de dards et rôdeurs déposés au sol.
  u.dardT -= dt;
  if(u.dardT <= 0){
    u.dardT = P.dardsT;
    const n = Math.min(P.escadrille, P.dardsMax - compterX('dard'));
    for(let k = 0; k < n; k++){
      const a = u.angle + (k - (n - 1)/2)*0.45;
      const d = creerUnite('dard', 'X', u.x + Math.cos(a)*110, u.y + Math.sin(a)*110);
      d.angle = d.angleT = u.angle;
    }
  }
  u.rodeurT -= dt;
  if(u.rodeurT <= 0){
    u.rodeurT = P.rodeursT;
    const n = Math.min(P.rodeurs, P.rodeursMax - compterX('rodeur'));
    for(let k = 0; k < n; k++){
      const a = u.angle + Math.PI*0.5 + k*2.1, p = pointLibre(u.x + Math.cos(a)*90, u.y + Math.sin(a)*90);
      const r = creerUnite('rodeur', 'X', p.x, p.y);
      r.angle = r.angleT = u.angle;
      effet('fumee', {x:p.x, y:p.y, duree:1.4});
    }
  }
}
// Conduite des dards et des rôdeurs : sans ordre ni cible, ils marchent sur la base visée par le vaisseau.
function majEnvahisseurs(dt){
  const S = surprise;
  S.majT -= dt; if(S.majT > 0) return; S.majT = 1;
  const v = vaisseauMere();
  for(const e of ents){
    if(e.camp !== 'X' || e.mort || e.est !== 'unite' || e === v || e.ordre || e.cible) continue;
    const c = cibleVague(v && v.batVise ? v.batVise : e, 'X');
    if(c) e.ordre = {type:'attaqueDeplacement', x:c.x + (Math.random() - .5)*120, y:c.y + (Math.random() - .5)*120};
  }
}
function vaisseauDetruit(c){
  if(c.demo) return;
  surprise.vaisseauDetruit = true;
  notifier('tous', 'Le vaisseau-mère est abattu ! Ses dards et ses rôdeurs perdent leur guidage.', 'succes');
  for(const e of ents) if(e.camp === 'X' && !e.mort && e !== c){
    const x = e;
    planifier(0.6 + Math.random()*3, () => { if(!x.mort) tuer(x, null); });
  }
  assombrir(0);
  if(!alliance) jouerMusique('calme');
}
// Fin de partie en mode Surprises, une fois le vaisseau-mère arrivé : false si le mode n'a pas d'effet
// (règle habituelle), null si la partie continue, sinon {victoire, texte}.
// vue : le camp dont on calcule l'issue (campJoueur par défaut) ; fonction pure.
function finInvasion(batsJ, batsI, vue){
  const S = surprise, campJoueur = vue || campLocal();   // (masque la globale : tout le texte suit « vue »)
  if(!S.actif || !S.arrivee) return false;
  if(S.gel) return null;
  const FJ = faction(campJoueur), carte = echapper(CARTE.nom);
  if(campsEnJeu().length > 2){
    if(!batsJ) return {victoire:false, texte:S.vaisseauDetruit ? FJ.defaite :
      `Votre base n’est plus que cendres. Au-dessus de ${carte}, le vaisseau-mère des Veilleurs poursuit sa garde silencieuse.`};
    if(alliance) return S.vaisseauDetruit ? {victoire:true, texte:
      `Le vaisseau-mère s’est écrasé. Les camps encore debout ont tenu la côte ensemble ; reste à savoir qui la gardera demain.`} : null;
    return S.vaisseauDetruit && !batsI ? {victoire:true, texte:
      `Le vaisseau-mère abattu, les bases adverses rasées : votre équipe reste seule sur ${carte}. Une victoire que personne ne voudra croire.`} : null;
  }
  const adv = campsEnJeu().find(c => c !== campJoueur) || 'I';
  const J = nomFaction(campJoueur, 'le', true), Ile = nomFaction(adv, 'le'), Ide = (camps[adv] && camps[adv].faction === 'karsk') ? 'de la République de Karsk' : 'du Groupe Halden';
  if(!batsJ) return {victoire:false, texte:S.vaisseauDetruit ? FJ.defaite :
    `Votre base n’est plus que cendres. Au-dessus de ${carte}, le vaisseau-mère des Veilleurs poursuit sa garde silencieuse.`};
  if(alliance) return S.vaisseauDetruit ? {victoire:true, texte:
    `Le vaisseau-mère s’est écrasé. ${J} et ${Ile} ont tenu la côte ensemble ; reste à savoir qui la gardera demain.`} : null;
  return S.vaisseauDetruit && !batsI ? {victoire:true, texte:
    `Le vaisseau-mère abattu, la base ${Ide} rasée : ${nomFaction(campJoueur, 'le')} reste seul sur ${carte}. Une victoire que personne ne voudra croire.`} : null;
}

// =====================================================================
//  15. BOUCLE PRINCIPALE ET DÉMARRAGE
// =====================================================================
let dernierTs = 0, verifT = 0;
// Revenu de secours (escarmouche, novembre 2026) : un camp qui a un QG ou un dépôt prêt mais plus aucun
// collecteur, ni en service ni en file, et moins que le prix d'un collecteur en réserve, reçoit
// REVENU_SECOURS par seconde, de quoi en racheter un en une minute environ. Avant, un camp ruiné ne se
// relevait plus (fréquent à plusieurs camps). Le joueur en est averti une fois par partie. Pas en
// mission : leur équilibre est réglé sans lui. Rien quand il ne reste plus de minerai sur la carte.
const REVENU_SECOURS = 7;
let secoursT = 0, secoursCamps = new Set();
function revenuSecours(dt){
  if(MISSION || window.MODE_DEMO) return;
  secoursT -= dt;
  if(secoursT <= 0){
    // Revu une fois par seconde (économie de calcul).
    secoursT = 1; secoursCamps = new Set();
    if(!noeuds.some(n => n.reste > 0)) return;
    const prix = UNITES.collecteur.cout;
    for(const id of campsEnJeu()){
      const C = camps[id];
      if(!enVie(id) || C.reserves >= prix) continue;
      const prod = FACTIONS[C.faction].production;
      let aProd = false, aColl = false;
      for(const e of ents){
        if(e.mort || e.camp !== id) continue;
        if(e.est === 'unite'){ if(e.def.collecteur){ aColl = true; break; } }
        else if(!e.enCours && (prod[e.type] || []).includes('collecteur')){
          aProd = true;
          if(e.file.includes('collecteur')){ aColl = true; break; }
        }
      }
      if(aProd && !aColl){
        secoursCamps.add(id);
        if(!C.secoursAverti){
          C.secoursAverti = true;   // une fois par partie et par camp
          notifier(id, 'Plus aucun collecteur : un revenu de secours vous permet d’en racheter un au QG ou au dépôt.', 'alerte');
        }
      }
    }
  }
  for(const id of secoursCamps) if(camps[id]) camps[id].reserves += REVENU_SECOURS*dt;
}
// Compaction sur place (fluidité) : garde, dans l'ordre, les éléments pour lesquels garder(x) est vrai,
// sans créer de nouveau tableau. Fonctions de tri nommées une fois pour toutes (aucune fermeture par pas).
function compacter(t, garder){
  let j = 0;
  for(let i = 0; i < t.length; i++){ const x = t[i]; if(garder(x)) t[j++] = x; }
  t.length = j;
  return t;
}
const projectileEnVol = p => !p.fini, evenementAVenir = ev => !ev.fait, effetVivant = f => f.vie > 0, entiteVivante = e => !e.mort;
function miseAJour(dt){
  if(surprise.gel) return;  // cinématique ou dialogue du mode Surprises : la simulation est figée
  temps += dt;
  for(const k in population) population[k] = 0;
  for(const e of ents){
    if(e.est === 'unite'){ if(!e.mort) population[e.camp] = (population[e.camp] || 0) + 1; }
    // Occupants d'un immeuble (lot 4) : hors de ents, ils comptent dans l'effectif de leur camp.
    else if(e.occupants && e.occupants.length) for(const u of e.occupants) population[u.camp] = (population[u.camp] || 0) + 1;
  }
  for(const id of campsEnJeu()){
    const C = camps[id];
    C.points += dt/45;
    for(const k in C.recharges) C.recharges[k] = Math.max(0, C.recharges[k] - dt);
  }
  revenuSecours(dt);
  majExtracteurs(dt);   // extracteurs (25 novembre 2026, lot 3) : revenu et captures ; sans extracteur, ne fait rien
  majBrouillard(dt);    // brouillard de guerre (décembre 2026) : mémoire des équipes ; décoché, ne fait rien
  if(optionCalcul) majCalcul(dt);   // bâtiments d'IA (9 décembre 2026) : données ; option décochée, rien n'est appelé
  for(let i=0; i<ents.length; i++){
    const e = ents[i]; if(e.mort) continue;
    if(e.est === 'unite') majUnite(e, dt); else majBatiment(e, dt);
  }
  if(ENTREES_IMMEUBLES.length) traiterEntreesImmeubles();   // immeubles (lot 4) : entrées du pas ; vide sans immeuble
  separer(dt);
  // Fluidité (13 novembre 2026) : les tableaux sont compactés sur place au lieu d'être recréés par
  // filter à chaque pas. Même ordre de traitement qu'avant : la boucle à index suit la longueur
  // courante, comme for…of, donc un projectile ou un événement ajouté pendant la boucle est traité
  // dans le même pas ; et si le tableau a été remplacé entre-temps, c'est le nouveau qui est compacté.
  const P = projectiles;
  for(let i = 0; i < P.length; i++){
    const p = P[i];
    p.t += dt;
    if(p.cible) guiderProjectile(p, dt);
    if(p.t >= p.duree){ p.fini = true; impactProjectile(p); }
  }
  compacter(projectiles, projectileEnVol);
  const E = evenements;
  for(let i = 0; i < E.length; i++){ const ev = E[i]; ev.t -= dt; if(ev.t <= 0){ ev.fait = true; if(ev.fn) ev.fn(); else ACTIONS_DIFFEREES[ev.nom].apply(null, ev.args); } }
  compacter(evenements, evenementAVenir);
  for(let i = 0; i < effets.length; i++) effets[i].vie -= dt;
  compacter(effets, effetVivant);
  let morts = false;
  for(let i = 0; i < ents.length; i++) if(ents[i].mort){ morts = true; break; }
  if(morts){
    compacter(ents, entiteVivante);
    if(selection.some(e => e.mort)) selectionner(selection.filter(e => !e.mort));
  }
  majIA(dt);
  if(MISSION){
    majMission(dt);
    // La radio et la fin de mission avancent avec le temps de jeu, même sans boucle d'affichage
    // (onglet en arrière-plan, simulations de test).
    majRadio();
    verifierDebriefing();
  } else {
    if(surprise.actif) majSurprise(dt);
    verifT -= dt;
    if(verifT <= 0){ verifT = 1; verifierFin(); }
  }
}
// Projectiles. Structure commune : {sx, sy, tx, ty, t, duree, degats, zone, arme, camp, auteur}.
// Champs facultatifs : genre ('missileAir', 'bombe', 'plasma' ; absent = roquette d'artillerie),
// cible (entité suivie : projectile guidé), h1 / h2 (hauteurs de départ et d'arrivée, pour le rendu).
// Guidage : une bombe corrige sa chute vers une cible qui bouge, dans la limite de GUIDAGE_BOMBE px/s ;
// tout autre projectile guidé suit exactement sa cible (missile air-air, tir à tête chercheuse).
function guiderProjectile(p, dt){
  const c = p.cible;
  if(c.mort){ p.cible = null; return; }
  if(p.genre === 'bombe'){
    const dx = c.x - p.tx, dy = c.y - p.ty, d = Math.hypot(dx, dy), v = GUIDAGE_BOMBE*dt;
    if(d <= v){ p.tx = c.x; p.ty = c.y; } else { p.tx += dx/d*v; p.ty += dy/d*v; }
  } else { p.tx = c.x; p.ty = c.y; p.h2 = hauteurVisee(c); }
}
// Arrivée d'un projectile : explosion de zone (roquette, bombe, tout projectile qui a une zone),
// sinon coup direct sur la cible suivie (missile air-air), si elle vit encore.
function impactProjectile(p){
  const auteur = p.auteur && !p.auteur.mort ? p.auteur : {camp:p.camp, est:'pouvoir'};
  if(!(p.zone > 0)){
    const c = p.cible;
    // Galerie de tir refermée pendant le vol (novembre 2026) : le coup se perd (jugé à l'impact).
    if(c && !c.mort && !galerieFermee(c)) infliger(c, p.degats * efficacite(p.arme, c), auteur);
    effetsImpact(p);
    return;
  }
  explosionZone(p.tx, p.ty, p.zone, p.degats, p.arme, auteur, p.genre === 'bombe' ? 0.1 : undefined);
  effetsImpact(p);
}
// Partie visuelle de l'arrivée d'un projectile (étape 3 du multijoueur) : ne lit que ses données (point
// d'arrivée, hauteur, zone, genre). L'invité l'appelle quand son propre projectile arrive au bout ; chez
// l'hôte, elle n'entre pas dans le journal réseau.
function effetsImpact(p){
  journalMuet++;
  try {
    if(!(p.zone > 0)) effet('explosion', {x:p.tx, y:p.ty, h:p.h2 || 0, r:13, duree:0.35});
    else if(p.genre === 'bombe'){
      effet('explosion', {x:p.tx, y:p.ty, h:0, r:p.zone*0.75, duree:0.8, grande:true});
      brulure(p.tx, p.ty, p.zone*0.45);
    } else effet('explosion', {x:p.tx, y:p.ty, h:0, r:20, duree:0.45});
  } finally { journalMuet--; }
}
const NAPPE_SOL = [], NAPPE_AIR = [], NAPPE_AVIONS = [];
function separer(dt){
  // Trois nappes qui ne se gênent pas : le sol, les drones, les avions en vol libre (un avion posé,
  // qui roule, décolle ou se pose suit sa trajectoire sans être poussé).
  // Fluidité : un seul passage sur ents remplit trois tableaux réutilisés d'un pas à l'autre (avant :
  // trois filter par pas). Mêmes critères et même ordre qu'avant.
  const sol = NAPPE_SOL, air = NAPPE_AIR, avions = NAPPE_AVIONS;
  sol.length = 0; air.length = 0; avions.length = 0;
  for(let i = 0; i < ents.length; i++){
    const e = ents[i];
    if(e.est !== 'unite') continue;
    if(!e.def.aerien) sol.push(e);
    else if(!e.def.avion && e.def.forme !== 'vaisseauMere') air.push(e);
    if(e.def.avion && e.phase === 'vol') avions.push(e);
  }
  const k = Math.min(1, dt*10);
  for(let n = 0; n < 3; n++){
    const liste = n === 0 ? sol : n === 1 ? air : avions;
    for(let i=0; i<liste.length; i++){
      const a = liste[i];
      for(let j=i+1; j<liste.length; j++){
        const b = liste[j], dx = b.x-a.x, dy = b.y-a.y, min = a.rayon + b.rayon;
        if(Math.abs(dx) > min || Math.abs(dy) > min) continue;
        let d = Math.hypot(dx,dy);
        if(d >= min) continue;
        let ux, uy;
        if(d < 0.01){ ux = Math.random()-.5; uy = Math.random()-.5; d = 0.01; const n = Math.hypot(ux,uy); ux/=n; uy/=n; }
        else { ux = dx/d; uy = dy/d; }
        const p = (min - d)/2 * k;
        const ax = a.x - ux*p, ay = a.y - uy*p, bx = b.x + ux*p, by = b.y + uy*p;
        if(a.def.aerien || libre(ax,ay)){ a.x = ax; a.y = ay; }
        if(b.def.aerien || libre(bx,by)){ b.x = bx; b.y = by; }
      }
    }
  }
  for(const u of sol){
    if(libre(u.x,u.y)) continue;
    const p = plusProcheLibre(Math.floor(u.x/TUILE), Math.floor(u.y/TUILE));
    if(!p) continue;
    const tx = (p[0]+.5)*TUILE, ty = (p[1]+.5)*TUILE, d = Math.hypot(tx-u.x, ty-u.y), v = 160*dt;
    if(d <= v){ u.x = tx; u.y = ty; } else { u.x += (tx-u.x)/d*v; u.y += (ty-u.y)/d*v; }
  }
}
// Éliminations : un camp sans bâtiment est éliminé (message à tous) ; son ordinateur s'arrête. Ses unités restantes
// meurent toutes (règle 1, 1er décembre 2026, REGLES.mortALElimination), sauf en mission (garde explicite ; la fonction
// n'y est d'ailleurs pas appelée), où elles combattent encore. Appelé chaque seconde par verifierFin.
// Galerie de tir (novembre 2026) : elle ne compte pas pour rester en vie (presque toujours intouchable,
// elle rendrait sinon un camp impossible à éliminer) ; à l'élimination, les galeries du camp, chantiers
// compris, s'effondrent (détruites, décombres, sans auteur : aucun point de commandement).
function verifierEliminations(){
  for(const id of campsEnJeu()){
    const C = camps[id];
    // (Extracteur, 25 novembre 2026, lot 3 : ne compte pas non plus ; à l'élimination, il redevient neutre.)
    // (Immeuble, 28 novembre 2026, lot 4 : ne compte pas non plus ; à l'élimination, ses occupants sortent et il redevient neutre.)
    if(C.elimine || ents.some(e => e.camp === id && e.est === 'batiment' && !e.mort && !estGalerie(e) && !estAnnexe(e))) continue;
    C.elimine = true; C.elimineT = temps;
    for(const g of ents) if(g.camp === id && !g.mort && estGalerie(g)) tuer(g, null);
    rendreExtracteursNeutres(id);
    rendreImmeublesNeutres(id);
    // Règle 1 (1er décembre 2026, lot règles) : « Lorsqu'un joueur perd (tous ses bâtiments sont détruits), ses unités
    // meurent. » Escarmouche et jeu en ligne seulement, jamais en mission (garde explicite, même si la fonction n'y est
    // pas appelée aujourd'hui). Après les immeubles : leurs occupants, ressortis dans ents, meurent aussi. Copie de la
    // liste (tuer peut en tuer d'autres) ; sans auteur (ni point ni grade) et hors statistiques (sansDecompte).
    // Coéquipier encore en vie : la règle vaut quand même (lecture littérale, à faire valider).
    const mourir = REGLES.mortALElimination && !MISSION ? ents.filter(u => u.est === 'unite' && u.camp === id && !u.mort) : [];
    for(const u of mourir) if(!u.mort) tuer(u, null, true);
    const suite = mourir.length ? v => id === v ? ' Vos unités sont détruites.' : ' Ses unités sont détruites.' : () => '';
    notifier('tous', v => ({texte:(id === v ? 'Votre camp' : 'Le camp ' + nomCamp(id).toLowerCase() + ' (' + faction(id).nom + (camps[id].equipe ? ', équipe ' + camps[id].equipe : '') + ')') + ' est éliminé.' + suite(v),
      genre:id === v || allies(id, v) ? 'alerte' : 'succes'}));
  }
}
// Sort de chaque camp, pour l'écran de fin et les outils de test.
function sortDesCamps(){
  const r = {};
  for(const id of campsEnJeu()){ const C = camps[id]; r[id] = {faction:C.faction, equipe:equipeDe(id), ia:!!C.ia, elimine:!!C.elimine, t:C.elimine ? Math.round(C.elimineT) : null}; }
  return r;
}
function tableauCamps(victoire, vue){
  vue = vue || campJoueur;
  const lignes = campsEnJeu().map(id => {
    const C = camps[id], coul = couleurCamp(id) || faction(id).couleur;
    const etat = C.elimine ? 'éliminé à ' + enMinSec(C.elimineT) : (equipeDe(id) === equipeDe(vue) ? (victoire ? 'vainqueur' : 'vaincu') : (victoire ? 'vaincu' : 'vainqueur'));
    return `<tr><td><span style="display:inline-block;width:11px;height:11px;border-radius:2px;background:${echapper(coul)};margin-right:6px"></span>${echapper(nomCamp(id))}${id === vue ? ' (vous)' : ''}${pseudosEnLigne[id] ? ' · ' + echapper(camps[id].ia ? 'ordinateur (' + pseudosEnLigne[id] + ' parti)' : pseudosEnLigne[id]) : ''}</td>
      <td>${echapper(faction(id).nom)}</td><td>équipe ${echapper(equipeDe(id))}</td><td><b>${etat}</b></td></tr>`;
  }).join('');
  return `<table>${lignes}</table>`;
}
// Fin d'une escarmouche. L'équipe du joueur gagne quand toutes les équipes adverses sont éliminées.
// Le joueur éliminé perd la partie, même si un allié tient encore (choix par défaut, à confirmer).
// Issue de l'escarmouche pour un camp (fonction pure : lit l'état, n'écrit rien ; règles de verifierFin et
// de finInvasion). null : la partie continue pour ce camp ; sinon {victoire, texte, invasion} (invasion :
// issue décidée par la règle du mode Surprises). Un camp gagne quand toutes les équipes adverses sont
// éliminées ; il perd quand il est éliminé lui-même (même si un allié tient : règle du solo).
function issuePourCamp(camp){
  const batsJ = enVie(camp);
  const batsI = campsEnJeu().some(id => enVie(id) && equipeDe(id) !== equipeDe(camp));
  // Mode Surprises, envahisseurs arrivés : voir finInvasion (null tant que la partie continue).
  const finX = finInvasion(batsJ, batsI, camp);
  if(finX === null) return null;
  if(!finX && batsJ && batsI) return null;
  const victoire = finX ? finX.victoire : !batsI, F = faction(camp);
  return {victoire, texte:finX ? finX.texte : (victoire ? F.victoire : F.defaite), invasion:!!finX};
}
// Fin d'une escarmouche, pour le joueur local (issuePourCamp(campLocal())).
function verifierFin(){
  if(window.MODE_DEMO) return;
  // Invité : les éliminations viennent de l'hôte (instantanés) ; hôte du mode ?echo : pas d'écran de fin.
  if(roleMonde !== 'invite') verifierEliminations();
  if(mondeMuet) return;
  if(modeReseau === 'hote' || modeReseau === 'invite'){ verifierFinEnLigne(); return; }   // en ligne : fin par équipe (section 11 quater)
  if(roleMonde === 'invite' && !eliminationsStables()) return;   // invité du mode ?echo : éliminations stables (jamais en solo)
  const issue = issuePourCamp(campLocal());
  if(!issue) return;
  partieFinie = true;
  const victoire = issue.victoire, recit = issue.texte;
  const S = statsDe(campLocal());
  issuePartie = {victoire, alliance, t:temps, camps:sortDesCamps()};   // lu par les outils de test (testerEscarmouche)
  if(window.R3D && typeof R3D.assombrir === 'function' && (!issue.invasion || issue.victoire)){ try { R3D.assombrir(0); } catch(err){} }
  el('finContenu').innerHTML = `<h1 style="color:${victoire ? '#6fd67c' : '#ff7a5c'}">${victoire ? 'VICTOIRE' : 'DÉFAITE'}</h1>
    <p class="recit">${recit}</p>
    ${campsEnJeu().length > 2 || couleurCamp(campLocal()) ? tableauCamps(victoire, campLocal()) : ''}
    <table><tr><td>Durée</td><td><b>${enMinSec(temps)}</b></td></tr>
    <tr><td>Unités produites</td><td><b>${S.produites}</b></td></tr>
    <tr><td>Pertes (unités et bâtiments)</td><td><b>${S.perdues}</b></td></tr>
    <tr><td>Ennemis détruits (unités et bâtiments)</td><td><b>${S.detruites}</b></td></tr></table>
    <button class="grand" onclick="location.href=location.pathname">Retour au menu</button>`;
  el('fin').classList.remove('cache');
  jouerMusique(victoire ? 'victoire' : 'defaite');
}
function boucle(ts){
  const brut = dernierTs ? (ts - dernierTs)/1000 : 0;
  dernierTs = ts;
  const dt = Math.min(0.05, brut);
  if(enJeu && !partieFinie && !surprise.gel) groupeTic(performance.now());   // groupes au pavé numérique : appui long de 2 s
  if(enJeu && modeReseau){
    boucleReseau(dt, brut, ts);   // en ligne ou mode d'essai ?echo (section 11 ter) ; le solo ne passe jamais ici
  } else if(enJeu && surprise.etat === 'cinematique'){
    avancerCinematique(Math.min(0.1, brut));   // mode Surprises : la cinématique pilote caméra et rendu
  } else if(enJeu){
    if(!enPause && !partieFinie) miseAJour(dt);
    deplacerCamera(Math.min(0.05, brut));
    dessiner(enPause || partieFinie ? 0 : dt);   // tout se fige en pause et après la fin de partie
    // Barre du haut, panneau et barre de construction (fluidité) : 10 fois par seconde, et tout de
    // suite après un clic ou une touche (interfaceAJour), pour que la réponse reste immédiate.
    if(interfaceAJour || ts - interfaceT >= 100 || ts < interfaceT){
      interfaceAJour = false; interfaceT = ts;
      majBarre();
      majPanneau();
      majFabrique();
      majFenetreDefense();   // défense antimissile (19 novembre 2026) : sans proposition ni résultat, n'écrit rien
    }
    if(MISSION){
      majRadio();
      if(Math.floor(ts/500) !== Math.floor((ts - brut*1000)/500)) majObjectifsDOM(false);
      verifierDebriefing();   // aussi appelé par miseAJour : afficherDebriefing ne passe qu'une fois (partieFinie)
    }
  } else if(window.R3D && R3D.pret){
    // Fond derrière le menu. Animé (la vue glisse, les drapeaux bougent) seulement si le joueur l'a demandé
    // sur l'écran d'accueil ; sinon une image fixe, redessinée une fois par seconde au plus (elle suit ainsi
    // un changement de taille de la fenêtre sans faire travailler la carte graphique en continu).
    // (21 novembre 2026, demande du propriétaire : animation désactivée par défaut.)
    if(animationMenu){
      R3D.vue.x = LARG/2 + Math.sin(ts/9000)*500; R3D.vue.y = 1250;
      R3D.majCamera(); R3D.Batiments.sync(ents, noeuds, ts/1000, dt); R3D.rendre(ts/1000, dt);
      menuFixeN = 0;
    } else if(menuFixeN < 3 || ts - menuFixeT > 1000 || ts < menuFixeT){
      menuFixeN++; menuFixeT = ts;
      R3D.vue.x = LARG/2; R3D.vue.y = 1250;
      R3D.majCamera(); R3D.Batiments.sync(ents, noeuds, 0, 0); R3D.rendre(0, 0);
    }
    if(!briefingPret) activerCommencer();   // première image rendue : le briefing peut être validé
  }
  majMusique(Math.min(0.25, brut));
  majSuspensionVignettes(ts);
  majAffichagePerf(ts, brut);
  requestAnimationFrame(boucle);
}
// ---------- Fluidité (13 novembre 2026) ----------
// Interface : rafraîchie au plus 10 fois par seconde, et tout de suite après une action du joueur.
let interfaceT = -1e9, interfaceAJour = true;
for(const t of ['pointerdown', 'pointerup', 'keydown', 'wheel']) addEventListener(t, () => { interfaceAJour = true; }, {capture:true, passive:true});
// Onglet caché : le navigateur suspend la boucle d'affichage ; au retour, la première image repart
// d'un écart nul (aucun pas de rattrapage, aucun saut de musique ni de caméra).
document.addEventListener('visibilitychange', () => { dernierTs = 0; interfaceAJour = true; });
// Vignettes des boutons (r3d-vignettes.js) : leur production est suspendue pendant le chargement
// (jusqu'à 1,5 s après la première image), les cinématiques et les grosses batailles (au moins
// SEUIL_BATAILLE projectiles et effets en cours ; reprise après 3 s sous ce seuil). Depuis la v24, le
// module ne produit de toute façon plus rien en partie non mise en pause, sauf pour l'onglet de la
// barre de construction que le joueur vient d'ouvrir (autoriserVignettesOnglet).
const SEUIL_BATAILLE = 40;
let vignettesSuspendues = null, chargementFinT = null, batailleT = -1e9;
function suspendreVignettes(oui){
  if(vignettesSuspendues === oui) return;
  vignettesSuspendues = oui;
  try { if(window.R3D && R3D.Vignettes && typeof R3D.Vignettes.suspendre === 'function') R3D.Vignettes.suspendre(oui); }
  catch(err){ console.warn('[R3D.Vignettes] suspendre :', err); }
}
function majSuspensionVignettes(ts){
  if(chargementFinT === null && window.R3D && R3D.pret) chargementFinT = ts + 1500;
  if(lancementEnCours){ suspendreVignettes(false); return; }   // écran de lancement : on finit les vignettes
  if(enJeu && projectiles.length + effets.length >= SEUIL_BATAILLE) batailleT = ts;
  const charge = chargementFinT === null || ts < chargementFinT;
  const cine = enJeu && surprise.etat === 'cinematique';
  suspendreVignettes(charge || cine || (enJeu && ts - batailleT < 3000));
}
// Préchauffage des shaders (contrat commun, r3d-scene.js) : toutes les compilations ont lieu pendant
// « Chargement… », pas en pleine partie. Sans R3D.prechauffer (module plus ancien), rien ne se passe.
function prechaufferRendu(){
  if(!window.R3D || typeof R3D.prechauffer !== 'function') return;
  const t = performance.now();
  try { R3D.prechauffer(); } catch(err){ console.warn('[R3D] préchauffage impossible :', err); }
  dureePrechauffage = Math.round(performance.now() - t);
}
let dureePrechauffage = null;
// ---------- Lancement d'une partie et changement de qualité (v24) ----------
// Le travail lourd (préchauffage, modèles aux couleurs des camps) bloque la page une à deux secondes :
// on affiche d'abord « Préparation des effets… », puis on le lance au tour suivant (après un affichage).
const ATTENTE_VIGNETTES_MS = 2000;   // attente maximale, au lancement, des vignettes encore à produire
const mesuresLancement = {attenteVignettesMs:null, vignettesRestantes:null, preparationMs:null, prechauffageMs:null};
let lancementEnCours = false;
function auTourSuivant(fn){
  let fait = false;
  const go = () => { if(!fait){ fait = true; fn(); } };
  requestAnimationFrame(() => setTimeout(go, 0));
  setTimeout(go, 60);   // onglet en arrière-plan : la boucle d'affichage est figée
}
// bouton : bouton cliqué (son texte devient « Préparation des effets… ») ; demarrage : fonction qui
// crée les camps et met enJeu à vrai. Les vignettes encore à produire ont ATTENTE_VIGNETTES_MS de plus.
function preparerLancement(bouton, demarrage){
  if(lancementEnCours) return;
  lancementEnCours = true;
  const texte = bouton ? bouton.textContent : '';
  if(bouton){ bouton.disabled = true; bouton.textContent = 'Préparation des effets…'; }
  const V = window.R3D && R3D.Vignettes;
  const fini = () => { try { return !V || typeof V.termine !== 'function' || V.termine(); } catch(err){ return true; } };
  suspendreVignettes(false);
  try { if(V && V.accelerer) V.accelerer(true); } catch(err){}
  const t0 = performance.now();
  const attendre = () => {
    if(!fini() && performance.now() - t0 < ATTENTE_VIGNETTES_MS){ setTimeout(attendre, 30); return; }
    try { if(V && V.accelerer) V.accelerer(false); } catch(err){}
    mesuresLancement.attenteVignettesMs = Math.round(performance.now() - t0);
    try { mesuresLancement.vignettesRestantes = V && V.etat ? V.etat().enFile : null; } catch(err){}
    auTourSuivant(() => {
      try { demarrage(); preparerRenduPartie(); }
      finally {
        lancementEnCours = false;
        if(bouton){ bouton.disabled = false; bouton.textContent = texte; }
      }
    });
  };
  auTourSuivant(attendre);
}
// Camps connus : modèles aux couleurs des camps (R3D.Unites.preparerCamps) puis compilation de tous les
// programmes (R3D.prechauffer), pour que la première image de la partie ne construise ni ne compile rien.
function preparerRenduPartie(){
  if(!enJeu || !window.R3D) return;
  const t = performance.now();
  try { if(R3D.Unites && typeof R3D.Unites.preparerCamps === 'function') R3D.Unites.preparerCamps(); }
  catch(err){ console.warn('[R3D.Unites] preparerCamps :', err); }
  mesuresLancement.preparationMs = Math.round(performance.now() - t);
  prechaufferRendu();
  mesuresLancement.prechauffageMs = dureePrechauffage;
}
function changerQualiteMenu(q){
  const n = el('etatQualite'), s = el('qualite');
  if(n) n.textContent = 'Préparation des effets…';
  if(s) s.disabled = true;
  auTourSuivant(() => {
    try { appliquerQualite(q, true); }
    finally { if(n) n.textContent = ''; if(s){ s.disabled = false; s.value = qualiteGraphique; } }
  });
}
// Résolution adaptative (case du menu, mémorisée) : règle R3D.adaptatif. Désactivée par défaut depuis le
// 13 novembre 2026 : le contrôle a montré que chaque changement de palier bloquait l'image 0,6 à 0,7 s et que
// le plancher rendait l'image floue. À réactiver par défaut seulement une fois ces deux défauts corrigés.
// v24 : r3d-scene.js ne réduit plus que la cible de la scène, jamais sous la résolution native de la
// fenêtre ; la case ne concerne donc plus que la qualité Élevée sur un écran dense (info-bulle du menu).
const CLE_ADAPTATIF = 'frontDeSel.resolutionAdaptative';
let resolutionAdaptative = false;
try { resolutionAdaptative = localStorage.getItem(CLE_ADAPTATIF) === 'oui'; } catch(err){ /* sans mémorisation */ }
function reglerAdaptatif(oui, memoriser){
  resolutionAdaptative = !!oui;
  if(memoriser){ try { localStorage.setItem(CLE_ADAPTATIF, oui ? 'oui' : 'non'); } catch(err){} }
  if(window.R3D) R3D.adaptatif = resolutionAdaptative;
}
// Affichage des performances (case de la fenêtre Commandes, mémorisée ; touche F8) : images par
// seconde, millisecondes par image, appels de dessin, triangles et résolution, 4 fois par seconde.
const CLE_PERF = 'frontDeSel.afficherPerf';
let afficherPerf = false;
try { afficherPerf = localStorage.getItem(CLE_PERF) === 'oui'; } catch(err){}
const compteurPerf = {t0:0, images:0, msLisse:0};
function reglerAffichagePerf(oui, memoriser){
  afficherPerf = !!oui;
  if(memoriser){ try { localStorage.setItem(CLE_PERF, oui ? 'oui' : 'non'); } catch(err){} }
  const c = el('perfCase'); if(c) c.checked = afficherPerf;
  const p = el('perfAff'); if(p) p.classList.toggle('cache', !afficherPerf);
  compteurPerf.t0 = 0;
}
function majAffichagePerf(ts, brut){
  if(!afficherPerf) return;
  const C = compteurPerf;
  C.images++;
  if(brut > 0) C.msLisse = C.msLisse ? C.msLisse*0.9 + brut*1000*0.1 : brut*1000;
  if(!C.t0){ C.t0 = ts; C.images = 0; return; }
  if(ts - C.t0 < 250) return;
  const ips = C.images*1000/(ts - C.t0);
  C.t0 = ts; C.images = 0;
  let P = null;
  try { if(window.R3D && typeof R3D.perf === 'function') P = R3D.perf(); } catch(err){ P = null; }
  const info = window.R3D && R3D.renderer && R3D.renderer.info ? R3D.renderer.info.render : null;
  const ms = P && isFinite(P.ms) ? P.ms : C.msLisse;
  const appels = P && isFinite(P.appels) ? P.appels : info ? info.calls : null;
  const tri = P && isFinite(P.triangles) ? P.triangles : info ? info.triangles : null;
  const ech = P && isFinite(P.echelle) ? P.echelle : (window.R3D && R3D.renderer ? R3D.renderer.getPixelRatio() : null);
  const cv3 = window.R3D && R3D.renderer ? R3D.renderer.domElement : null;
  const lignes = [Math.round(ips) + ' images/s · ' + ms.toFixed(1) + ' ms',
    'appels : ' + (appels == null ? '?' : appels) + ' · triangles : ' + (tri == null ? '?' : (tri >= 1e6 ? (tri/1e6).toFixed(2) + ' M' : Math.round(tri/1000) + ' k')),
    'résolution : ' + (ech == null ? '?' : '×' + ech.toFixed(2)) + (cv3 ? ' (' + cv3.width + '×' + cv3.height + ')' : '') + ' · ' + qualiteGraphique];
  if(modeReseau === 'hote' || modeReseau === 'invite') lignes.push(...lignesPerfReseau());
  ecrireTexte(el('perfAff'), lignes.join('\n'));
}

const TEXTE_COMMANDES = `
 <b>Clic gauche</b> : sélectionner · <b>glisser</b> : sélection multiple<br>
 <b>Double-clic</b> : toutes les unités du même type à l’écran<br>
 <b>Maj + clic</b> : ajouter / retirer de la sélection<br>
 <b>Clic droit</b> : se déplacer, attaquer ; collecteurs sur un champ de minerai : y récolter ;
 ouvriers sur un bâtiment entamé : le réparer<br>
 <b>Barre de construction</b> (en bas, à droite) : onglets Bâtiments, Infanterie, Véhicules, Aviation.
 Clic : construire ou mettre en file (l’ouvrier libre ou le bâtiment le moins chargé s’en charge) ·
 clic droit : retirer de la file · survol : fiche détaillée · <b>F1 à F4</b> : changer d’onglet<br>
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

// Deux collecteurs près du QG d'un camp (départ d'escarmouche, de mission, ou QG apparu en mission),
// s'il reste du minerai sur la carte. Ils partent d'eux-mêmes vers le champ le plus proche.
function doterCollecteurs(camp, qg){
  if(!qg || !camps[camp] || !noeuds.some(n => n.reste > 0)) return [];
  const res = [];
  for(let k=0;k<2;k++){
    const p = positionSortie(qg);
    const u = creerUnite('collecteur', camp, p.x + (k ? 34 : -34), p.y + 10);
    const n = champPour(u); if(n) u.ordre = ordreRecolte(n);
    res.push(u);
  }
  return res;
}
// ---------- Configuration des camps d'escarmouche ----------
// Une configuration est la liste ordonnée des camps : [{id, faction, equipe, ia}, ...]. Le premier est
// le joueur local (id 'J'), les suivants I, K, L. Sans configuration : duel classique J contre I.
const EQUIPES = ['A', 'B', 'C', 'D'];
// Hors ligne, jusqu'à huit équipes (chacun pour soi à huit) ; en ligne, EQUIPES reste la liste admise.
const EQUIPES_SOLO = ['A', 'B', 'C', 'D', 'E', 'F', 'G', 'H'];
// Effectif maximal par camp selon le nombre de camps (fluidité). Baissé le 13 novembre 2026 (avant :
// 45 et 35) après une mesure à 4 camps : le décor seul fait ~150 appels de dessin et 1,3 million de
// triangles ; une unité, moins d'un appel (modèles instanciés) et 1 000 à 3 400 triangles ; un
// bâtiment, 6 à 15 appels. Le gain de cette baisse reste modeste (voir NOTES-CONCEPTION.md).
const POP_PAR_CAMPS = {2:60, 3:40, 4:30, 5:30, 6:30, 7:30, 8:30};   // 5 à 8 : 30, décidé par le propriétaire le 25 novembre 2026
function configurationDuel(facJ){
  const f = FACTIONS[facJ] && facJ !== 'neutre' && facJ !== 'aliens' ? facJ : 'halden';
  return [{id:'J', faction:f, equipe:'A', ia:false}, {id:'I', faction:f === 'halden' ? 'karsk' : 'halden', equipe:'B', ia:true}];
}
// Contrôle d'une configuration (fonction pure) : renvoie null si elle est jouable, sinon la raison.
function problemeConfiguration(liste, nbEmplacements){
  if(!Array.isArray(liste) || liste.length < 2) return 'Il faut au moins deux camps.';
  if(liste.length > CAMPS_JOUEURS.length) return 'Huit camps au plus.';
  if(!liste[0] || liste[0].id !== 'J' || liste[0].ia) return 'Le premier camp doit être le joueur (J).';
  const ids = new Set();
  for(const k of liste){
    if(!k || !CAMPS_JOUEURS.includes(k.id) || ids.has(k.id)) return 'Camp invalide : ' + (k && k.id);
    ids.add(k.id);
    if(k.faction !== 'halden' && k.faction !== 'karsk') return 'Faction invalide pour ' + k.id + '.';
    if(!EQUIPES_SOLO.includes(k.equipe)) return 'Équipe invalide pour ' + k.id + '.';
  }
  if(!liste.some(k => k.equipe !== liste[0].equipe)) return 'Aucun ennemi : mettez au moins un camp dans une autre équipe.';
  if(nbEmplacements != null && liste.length > nbEmplacements) return 'Cette carte n’a que ' + nbEmplacements + ' emplacements de départ.';
  return null;
}
// Répartition des emplacements de départ (fonction pure) : liste des camps, emplacements [{c, r}] ->
// indice d'emplacement pour chaque camp, dans l'ordre de la liste. À deux camps : emplacements 0 et 1
// (comme avant). Au-delà : la répartition qui éloigne le plus les ennemis et rapproche le plus les alliés
// (somme des distances entre ennemis moins somme des distances entre alliés) ; à égalité, la première
// trouvée (le joueur d'abord sur l'emplacement 0).
function repartirEmplacements(liste, empl){
  const n = liste.length;
  if(empl.length < n) return null;
  if(n === 2) return [0, 1];
  const P = empl.map(b => ({x:(b.c + 1.5)*TUILE, y:(b.r + 1.5)*TUILE}));
  let best = null, bs = -Infinity;
  const choix = [];
  const essayer = () => {
    if(choix.length === n){
      let s = 0;
      for(let i = 0; i < n; i++) for(let j = i + 1; j < n; j++){
        const d = Math.hypot(P[choix[i]].x - P[choix[j]].x, P[choix[i]].y - P[choix[j]].y);
        s += liste[i].equipe === liste[j].equipe ? -d : d;
      }
      if(s > bs + 1e-6){ bs = s; best = choix.slice(); }
      return;
    }
    for(let k = 0; k < empl.length; k++) if(!choix.includes(k)){ choix.push(k); essayer(); choix.pop(); }
  };
  essayer();
  return best;
}
// options.campLocal (en ligne) : camp du joueur de ce poste ; sans options (solo), le joueur est J.
function demarrer(facJ, config, options){
  // Charge des collecteurs : le choix de l'écran d'escarmouche ou, en ligne, celui de l'hôte dans son salon (la même
  // variable ; 29 novembre 2026, lot « confort » : avant, 50 d'office en ligne). L'invité ne passe pas ici.
  appliquerChargeCollecteurs(chargeCollecteurs);
  const diff = DIFFICULTES[difficulte];
  const empl = emplacementsCarte(CARTE);
  let liste = Array.isArray(config) ? config : configurationDuel(facJ);
  const pb = problemeConfiguration(liste, Math.max(2, empl.length));
  if(pb){ console.warn('[Escarmouche] configuration refusée (' + pb + ') : duel classique.'); liste = configurationDuel(liste && liste[0] ? liste[0].faction : facJ); }
  camps = {};
  reinitialiserIA();
  reinitialiserBrouillard();   // brouillard de guerre : mémoire des équipes vidée
  secoursCamps = new Set(); secoursT = 0;   // revenu de secours (voir revenuSecours)
  campJoueur = options && options.campLocal && liste.some(k => k.id === options.campLocal) ? options.campLocal : 'J';
  liste.forEach((k, i) => {
    camps[k.id] = {id:k.id, faction:k.faction, equipe:k.equipe, couleur:k.couleur || COULEURS_CAMPS[k.id], ia:!!k.ia,
      elimine:false, elimineT:null, emplacement:null, reserves:reservesDepart, points:0, recharges:{}};
    pouvoirsActifs[k.id] = true;
    if(k.ia){
      const E = etatIA(k.id);
      // k.niveau (outils de test) : difficulté propre à ce camp ; sinon celle du menu.
      if(k.niveau && DIFFICULTES[k.niveau]) E.niveau = k.niveau;
      const dk = DIFFICULTES[E.niveau] || diff;
      E.revenu = dk.revenu; E.premiereVague = dk.premiereVague; E.vague = dk.vague; E.frappeT = 0;
      E.t = Math.max(0, (i - 1)*0.2);   // réflexions décalées d'un ordinateur à l'autre
    }
  });
  camps.N = {id:'N', faction:'neutre', reserves:0, points:0, recharges:{}};
  camps.X = {id:'X', faction:'aliens', reserves:0, points:0, recharges:{}};   // envahisseurs (mode Surprises)
  // Bâtiments d'IA (9 décembre 2026) : stock de données de chaque camp de joueur, seulement l'option cochée (décochée,
  // les camps sont ceux d'avant, octet pour octet dans une sauvegarde).
  arretsCalculVus = {}; generationsVues = {};
  // (Correction du 10 décembre 2026, revue de la v63 : l'hôte d'une partie en ligne passe ici AVANT de poser
  // modeReseau = 'hote' ; calculActif() y répondait donc « oui » si la case du menu était cochée, et le stock créé rendait
  // les sauvegardes de la partie en ligne illisibles. options.enLigne, posé par demarrerHote, l'interdit.)
  if(calculActif() && !(options && options.enLigne === true)) for(const k of liste){ camps[k.id].donnees = 0; camps[k.id].generation = 0; }   // (generation : lot IA 2)
  popMax = POP_PAR_CAMPS[liste.length] || 60;
  if(!CARTE.bases) avertirCarte('pas de bases d’escarmouche : emplacements par défaut.');
  const rep = empl.length >= liste.length ? repartirEmplacements(liste, empl) : null;
  const departs = liste.map((k, i) => {
    const base = rep ? empl[rep[i]] : (i === 0 ? basesCarte.J : basesCarte.I);
    camps[k.id].emplacement = rep ? rep[i] : i;
    basesCarte[k.id] = base;
    return [k.id, base];
  });
  for(const [camp, base] of departs){
    const F = faction(camp), qg = creerBatiment('qg', camp, base.c, base.r, true);
    // Trois ouvriers (ils construisent et réparent) et deux collecteurs (ils récoltent).
    for(let k=0;k<3;k++){
      const p = positionSortie(qg);
      creerUnite(F.ouvrier, camp, p.x + (k-1)*18, p.y);
    }
    doterCollecteurs(camp, qg);
    const fant = F.production.caserne[0];
    for(let k=0;k<3;k++){ const p = positionSortie(qg); creerUnite(fant, camp, p.x + (k-1)*20, p.y + 40); }
  }
  // Extracteurs neutres (25 novembre 2026, lot 3) : escarmouche sur une carte à champ « extracteurs ». Ailleurs (autres
  // cartes, missions, vitrine ?demo) rien n'est créé, ni aucun tirage au hasard fait. En ligne depuis le 26 novembre
  // 2026 : posés par l'hôte (demarrerHote, monde de l'hôte du mode ?echo) ; l'invité n'appelle jamais demarrer, il les
  // reçoit par les instantanés.
  if(!MISSION && !window.MODE_DEMO) poserExtracteurs(CARTE);
  // Immeubles à occuper (28 novembre 2026, lot 4) : escarmouche sur une carte à champ « immeubles ». Ailleurs (autres
  // cartes, missions, vitrine) rien n'est créé, ni aucun tirage au hasard fait. En ligne depuis le 29 novembre 2026
  // (phase 2) : posés par l'hôte, comme les extracteurs ; l'invité les reçoit par les instantanés.
  if(!MISSION && !window.MODE_DEMO) poserImmeubles(CARTE);
  statsCamps = {};   // statistiques de fin, par camp (les unités de départ ne comptent pas)
  el('menu').classList.add('cache');
  for(const id of ['barre','panneau','mini']) el(id).classList.remove('cache');
  el('bAbandon').textContent = 'Quitter';
  construireBarrePouvoirs();
  R3D.vue.distance = 820;
  const q = ents.find(b => b.camp === campJoueur && b.type === 'qg'); centrerSur(q.x, q.y + 120);
  enJeu = true;
  if(liste.length <= 2) message(CARTE.nom + '. Tenez les champs de minerai et détruisez la base adverse.', 'succes');
  else {
    const n = liste.filter(k => k.equipe !== liste[0].equipe).length, a = liste.length - 1 - n;
    message(CARTE.nom + '. ' + liste.length + ' camps : ' + n + ' adversaire' + (n > 1 ? 's' : '') + (a ? ', ' + a + ' allié' + (a > 1 ? 's' : '') : '') +
      '. Détruisez toutes les bases adverses.', 'succes');
  }
  if(modeReseau === null){ const mb = messageBrouillard(); if(mb) message(mb, 'info'); }   // brouillard de guerre (décembre 2026) ; décoché : rien (en ligne : messageReglagesEnLigne)
  construireBandeauCamps();
  jouerMusique('calme');
  if(!window.MODE_DEMO) preparerSurprises();
}

// ---------- Mode démonstration (?demo) : vitrine de toutes les unités et de tous les bâtiments ----------
// Sert à vérifier le rendu (carte Port-Calmes). Points de vue : demoVue('combat' | 'baseJ' | 'baseI' | 'usine' | 'cote' |
// 'unites' | 'defenses' | 'aeroport' | 'aeroportI' | 'aliens').
const VUES_DEMO = {
  combat:{x:1600, y:1000, d:700}, baseJ:{x:560, y:1000, d:760}, baseI:{x:2640, y:1000, d:760},
  usine:{x:1600, y:1700, d:650}, cote:{x:900, y:1800, d:900}, unites:{x:1600, y:780, d:420}, large:{x:1600, y:1100, d:1700},
  defenses:{x:1600, y:1380, d:520}, aeroport:{x:800, y:900, d:470}, aeroportI:{x:2440, y:900, d:470},
  aliens:{x:1600, y:230, d:1250},
};
function demoVue(nom){ const v = VUES_DEMO[nom] || VUES_DEMO.combat; R3D.vue.x = v.x; R3D.vue.y = v.y; R3D.vue.distance = v.d; R3D.majCamera(); }
function lancerDemo(){
  window.MODE_DEMO = true;
  difficulte = 'normal';
  demarrer('halden');
  ia.active = false;
  camps[campJoueur].reserves = camps.I.reserves = 99999; camps[campJoueur].points = camps.I.points = 30;
  // Bases complètes des deux camps
  const bJ = [['caserne',14,19],['usine',14,26],['relais',9,19],['caserne',5,28]];
  const bI = [['caserne',64,19],['usine',63,26],['depot',69,19],['depot',73,28]];
  for(const [t,c,r] of bJ) creerBatiment(t, 'J', c, r, true);
  for(const [t,c,r] of bI) creerBatiment(t, 'I', c, r, true);
  const chJ = creerBatiment('caserne', 'J', 5, 14, false); chJ.progres = 0.45;
  const chI = creerBatiment('usine', 'I', 70, 32, false); chI.progres = 0.7;
  for(const ch of [chJ, chI]) ch.pv = ch.pvMax*(0.1 + 0.9*ch.progres);
  const uJ = ents.find(b => b.camp === campJoueur && b.type === 'usine'); uJ.file = ['bastion']; uJ.prodT = 5;
  // Défenses et installations civiles (vue 'defenses')
  creerBatiment('tourelle', 'J', 37, 33, true); creerBatiment('bunker', 'I', 42, 33, true);
  creerBatiment('batterie', 'J', 39, 33, true); creerBatiment('batterie', 'I', 44, 33, true);
  creerBatiment('station', 'N', 36, 36, true); creerBatiment('entrepot', 'N', 42, 36, true);
  for(let k=0;k<2;k++){ const u = creerUnite('convoi', 'N', 1560 + k*60, 1300); u.angle = 0; }
  // Aviation (vues 'aeroport' et 'aeroportI') : un aéroport par camp, deux avions stationnés et un
  // en vol, qui tourne autour de son point d'attente au-dessus de la base. Les trois types sont
  // visibles au sol, sur l'un ou l'autre aéroport.
  const aviation = [['J', 18, 20, ['f15', 'f35'], 'rafale', 800, 640], ['I', 59, 20, ['rafale', 'f15'], 'f35', 2440, 640]];
  for(const [camp, c, r, auSol, enLAir, ax, ay] of aviation){
    const a = creerBatiment('aeroport', camp, c, r, true);
    auSol.forEach((t, i) => stationnerAvion(creerUnite(t, camp, a.x, a.y), a, i));
    const u = creerUnite(enLAir, camp, ax, ay);      // créé en vol, en attente autour de (ax, ay)
    u.base = a; u.place = 2;
  }
  // Vitrine alignée de toutes les unités (vue 'unites')
  // Deux rangées par camp : ouvrier et infanterie (mitraillette, bazooka, sniper), puis véhicules.
  // (Novembre 2026 : réparateurs, DCA Rempart et hélicoptères en bout de rangée.)
  const tous = [['technicien','operateur','javelot','traqueur','mecano','frelon'], ['collecteur','lynx','faucheur','bastion','rempart','atelier','busard'],
    ['sapeur','conscrit','grenadier','guetteur','infirmier','taon'], ['collecteur','ours','grele','sentinelle','depanneuse','vautour']];
  tous.forEach((rangee, j) => rangee.forEach((t, i) => {
    const camp = j < 2 ? 'J' : 'I';
    const u = creerUnite(t, camp, 1440 + i*80, 660 + j*65);
    u.angle = u.angleT = camp === campJoueur ? 0 : Math.PI;
    if(u.def.collecteur){ u.charge = u.def.capacite*0.6; u.recolteT = 0; u.gare = true; }
  }));
  // Combat au centre (vue 'combat')
  const groupeJ = ['bastion','bastion','lynx','lynx','faucheur','faucheur','operateur','operateur','operateur','operateur'];
  const groupeI = ['ours','ours','grele','sentinelle','conscrit','conscrit','conscrit','conscrit','conscrit','conscrit'];
  groupeJ.forEach((t,i) => { const u = creerUnite(t, 'J', 1420 + (i%3)*40, 950 + Math.floor(i/3)*40); u.ordre = {type:'attaqueDeplacement', x:1800, y:1000}; });
  groupeI.forEach((t,i) => { const u = creerUnite(t, 'I', 1790 + (i%3)*40, 950 + Math.floor(i/3)*40); u.ordre = {type:'attaqueDeplacement', x:1400, y:1000}; });
  selectionner(ents.filter(u => u.camp === campJoueur && u.type === 'bastion'));
  // Envahisseurs du mode Surprises (vue 'aliens') : le vaisseau-mère au nord, des dards et des rôdeurs
  // sous lui. Vitrine seulement : le vaisseau plane sans combattre (champ demo), et le groupe se tient
  // hors de portée de la vitrine des unités.
  const vm = creerUnite('vaisseauMere', 'X', 1600, 120);
  Object.assign(vm, {demo:true, alt:UNITES.vaisseauMere.alt, angle:0.3, bouclier:6000, bouclierMax:6000, charge:0, cibleRayon:null});
  // Dards et rôdeurs : figurants (champ demo), ni attaquants ni cibles.
  for(let k=0;k<5;k++){ const d = creerUnite('dard', 'X', 1480 + k*60, 380 - Math.abs(k-2)*25); d.angle = d.angleT = Math.PI/2; d.demo = true; }
  for(let k=0;k<3;k++){ const p = pointLibre(1500 + k*100, 340); const r = creerUnite('rodeur', 'X', p.x, p.y); r.angle = r.angleT = Math.PI/2; r.demo = true; }
  // Quelques traces de bataille
  for(const [x,y] of [[1550,1080],[1680,930],[1620,1150]]) brulure(x, y, 30);
  demoVue('combat');
  preparerRenduPartie();   // camps connus : modèles aux couleurs des camps et shaders, avant la première image
  if(/pause/.test(location.search)) basculerPause();
}

// Version des fichiers (paramètre ?v=… de la balise <script src="jeu.js?v=…"> de front-de-sel.html),
// reprise pour les fichiers de mission chargés à la demande.
const VERSION_FICHIERS = ((document.currentScript && /[?&]v=([^&#]+)/.exec(document.currentScript.src)) || [])[1] || '';
// Charge un fichier de mission absent du HTML (ex. campagnes/test.js) puis continue.
function chargerScriptMission(id, suite){
  const s = document.createElement('script');
  s.src = 'campagnes/' + id + '.js' + (VERSION_FICHIERS ? '?v=' + encodeURIComponent(VERSION_FICHIERS) : '');
  s.onload = suite;
  s.onerror = suite;
  document.head.appendChild(s);
}
function erreurMission(texte){
  console.warn('[Missions] ' + texte);
  MISSION = null;
  return texte;
}
function lancement(){
  el('texteCommandes').innerHTML = TEXTE_COMMANDES;
  el('texteCommandes2').innerHTML = TEXTE_COMMANDES;
  el('bPause').onclick = () => ordonner({type:'pause'});
  { const s = el('choixDifficulte'); if(s) s.onchange = () => { changerDifficulte(s.value); s.blur(); }; }
  el('bAide').onclick = () => { if(!enPause) ordonner({type:'pause', oui:true}); el('aide').classList.remove('cache'); };
  el('bFermerAide').onclick = () => { el('aide').classList.add('cache'); if(enPause) ordonner({type:'pause', oui:false}); };
  el('bAbandon').onclick = abandonner;
  if(typeof Sauvegarde !== 'undefined') Sauvegarde.initInterface();   // sauvegarde des parties (2 décembre 2026)
  el('objTete').onclick = basculerObjectifs;
  el('radio').onclick = () => { MS.radio.finT = temps; };
  for(const id of ['bMusique', 'bMusiqueMenu']) el(id).onclick = basculerMusique;
  for(const id of ['volMusique', 'volMusiqueMenu']) el(id).oninput = ev => reglerVolume(ev.target.value/100);
  majBoutonsMusique();
  const params = new URLSearchParams(location.search);
  if(DIFFICULTES[params.get('diff')]) difficulte = params.get('diff');
  el('difficulte').value = difficulte;
  // Ultra : une phrase sous les réglages rappelle que l'ordinateur ne triche pas (et ce qu'il fait en mission).
  const noteUltra = () => { const n = el('noteUltra'); if(n) n.classList.toggle('cache', difficulte !== 'ultra'); };
  el('difficulte').onchange = () => { difficulte = el('difficulte').value; noteUltra(); };
  noteUltra();
  initInterfaceSurprises(params);
  initInterfaceGaleries(params);
  initInterfaceReserves(params);
  if(QUALITES.includes(params.get('qualite'))) qualiteGraphique = params.get('qualite');
  const listeQualite = el('qualite');
  if(listeQualite){ listeQualite.value = qualiteGraphique; listeQualite.onchange = () => changerQualiteMenu(listeQualite.value); }
  // Deux cases pour un même réglage : menu d'accueil et fenêtre Commandes en jeu (13 novembre 2026).
  { const c = el('animationMenu'); if(c){ c.checked = animationMenu; c.onchange = () => reglerAnimationMenu(c.checked); } }
  const casesBord = ['defilementBord', 'defilementBord2'].map(el).filter(Boolean);
  for(const c of casesBord){
    c.checked = defilementBord;
    c.onchange = () => { reglerDefilementBord(c.checked); for(const d of casesBord) d.checked = defilementBord; };
  }
  // Fluidité (13 novembre 2026) : résolution adaptative (menu) et affichage des performances (Commandes, F8).
  const caseAdapt = el('resAdaptative');
  if(caseAdapt){ caseAdapt.checked = resolutionAdaptative; caseAdapt.onchange = () => reglerAdaptatif(caseAdapt.checked, true); }
  const casePerf = el('perfCase');
  if(casePerf) casePerf.onchange = () => reglerAffichagePerf(casePerf.checked, true);
  reglerAffichagePerf(afficherPerf, false);
  // Modules indispensables : three.js et les quatre modules de rendu de base. Les autres scripts
  // (musique.js, r3d-post.js, r3d-aliens.js) sont facultatifs : le jeu démarre sans eux.
  if(typeof THREE === 'undefined' || !window.R3D || !R3D.init || !R3D.Unites || !R3D.Batiments || !R3D.Effets){
    el('menu').classList.add('cache');
    el('erreur3d').classList.remove('cache');
    return;
  }
  const idMission = params.get('mission');
  if(idMission && /^[a-z0-9_-]+$/i.test(idMission) && (typeof MISSIONS === 'undefined' || !MISSIONS[idMission])){
    if(typeof enregistrerMission === 'function'){ chargerScriptMission(idMission, () => suiteLancement(params)); return; }
  }
  suiteLancement(params);
}
function suiteLancement(params){
  const idMission = params.get('mission');
  let probleme = null;
  if(idMission){
    const M = typeof MISSIONS !== 'undefined' ? MISSIONS[idMission] : null;
    if(!M) probleme = erreurMission('mission introuvable : « ' + idMission + ' ».');
    else if(!M.carte || typeof M.carte !== 'object') probleme = erreurMission('la mission « ' + idMission + ' » n’a pas de carte.');
    else MISSION = M;
  }
  // ?carte= (lien, ou rechargement sur la carte de l'hôte) : seule une clé propre du catalogue est admise.
  const idCarte = params.get('carte');
  const carte = MISSION ? MISSION.carte : (typeof CARTES !== 'undefined' && ((idCarte && Object.prototype.hasOwnProperty.call(CARTES, idCarte) && CARTES[idCarte]) || CARTES.portCalmes));
  if(!carte){ el('menu').classList.add('cache'); el('erreur3d').classList.remove('cache'); console.warn('[Carte] cartes.js absent.'); return; }
  // Rochers : on évite le départ de la mission (bâtiments et unités).
  const evit = [];
  if(MISSION) for(const camp of CAMPS_VALIDES) for(const e of listeOuVide((MISSION.depart || {})[camp])){
    if(!e) continue;
    if(BATIMENTS[e.type] && e.c != null){ const t = BATIMENTS[e.type].taille; evit.push({x:(e.c+t/2)*TUILE, y:(e.r+t/2)*TUILE, r:t*TUILE/2 + 110}); }
    else if(isFinite(e.x) && isFinite(e.y)) evit.push({x:e.x, y:e.y, r:110});
  }
  try { chargerCarte(carte, evit); }
  catch(err){ console.warn('[Carte] erreur au chargement, retour à Port-Calmes :', err); MISSION = null; chargerCarte(CARTES.portCalmes); }
  camps.N = {id:'N', faction:'neutre', reserves:0, points:0, recharges:{}};
  dessinerFondMinicarte();
  R3D.init(cv);
  R3D.Unites.init();
  R3D.Batiments.init();
  R3D.Effets.init();
  // Module facultatif (r3d-aliens.js) : son absence ou une panne à l'initialisation ne bloque pas le jeu.
  try { if(R3D.Aliens && R3D.Aliens.init) R3D.Aliens.init(); }
  catch(err){ console.warn('[R3D.Aliens] initialisation impossible, module ignoré :', err); R3D.Aliens = null; }
  // Vignettes des boutons (r3d-vignettes.js, facultatif) : produites en tâche de fond dès maintenant.
  // Fluidité : suspendues pendant tout le chargement (voir majSuspensionVignettes).
  suspendreVignettes(true);
  try { if(R3D.Vignettes && R3D.Vignettes.init && !vignettesInit){ vignettesInit = true; R3D.Vignettes.init(); } }
  catch(err){ console.warn('[R3D.Vignettes] initialisation impossible, pictogrammes à la place :', err); R3D.Vignettes = null; }
  if(vignettesSuspendues) { vignettesSuspendues = null; suspendreVignettes(true); }   // au cas où init remet la production en route
  appliquerQualite(qualiteGraphique, false);
  redimensionner();
  reglerAdaptatif(resolutionAdaptative, false);
  prechaufferRendu();   // compilation de tous les shaders pendant « Chargement… »
  // Cartes des factions : elles choisissent le camp du joueur ; « Lancer la partie » démarre avec les emplacements.
  for(const b of document.querySelectorAll('.carte button[data-faction]')) b.onclick = () => {
    if(!configEcran) configEcran = lireConfigCamps();
    configEcran.joueur.faction = b.dataset.faction; memoriserConfigCamps(); construireEmplacements();
  };
  const bLancer = el('bLancerEscarmouche'); if(bLancer) bLancer.onclick = () => preparerLancement(bLancer, lancerEscarmoucheDepuisEcran);
  el('bModeHalden').onclick = () => afficherCampagne('halden');
  el('bModeKarsk').onclick = () => afficherCampagne('karsk');
  el('bModeEscarmouche').onclick = () => {
    // Carte mémorisée (choix précédent) : on recharge la page avec elle si ce n'est pas la carte en place.
    const memo = lireCarteMemorisee();
    if(memo && memo !== CARTE.id){ rechargerAvecCarte(memo); return; }
    if(CARTE.id !== 'portCalmes' && !CARTE.bases){ location.href = location.pathname + '?diff=' + difficulte; return; }
    afficherEscarmouche();
  };
  for(const b of document.querySelectorAll('.bRetourAccueil')) b.onclick = () => {
    // L'accueil garde Port-Calmes en fond : depuis une mission ou une autre carte, on recharge la page.
    if(MISSION || CARTE.id !== 'portCalmes') location.href = location.pathname + '?diff=' + difficulte; else afficherAccueil();
  };
  if(/[?&]echo(=|&|$)/.test(location.search) && !MISSION){ el('menu').classList.add('cache'); lancerEcho(params); }
  else if(/demo/.test(location.search)){ el('menu').classList.add('cache'); lancerDemo(); }
  else if(MISSION) afficherBriefing();
  else if(params.get('salon')) afficherRejoindre(params);   // lien d'invitation (?salon=CODE)
  else if(params.get('reprise') && typeof Sauvegarde !== 'undefined') Sauvegarde.demarrerReprise(params);   // partie sauvegardée (2 décembre 2026)
  else if(params.get('carte') && CARTE.id === params.get('carte')) afficherEscarmouche();
  else if(params.get('campagne')) afficherCampagne(params.get('campagne'));
  else afficherAccueil();
  if(probleme){ message('Impossible de charger la mission : ' + probleme, 'alerte'); }
  requestAnimationFrame(boucle);
}
// =====================================================================
//  11 ter. MULTIJOUEUR : instantanés (hôte), application et lissage (invité), mode d'essai ?echo
// =====================================================================
// Étapes 3 à 5 du plan (travaux/multijoueur/INVENTAIRE-MOTEUR.md, § 5), encore sans serveur. L'hôte fait
// autorité : il simule (miseAJour), décrit l'état 10 fois par seconde (fabriquerInstantane) pour le codec de
// reseau.js et applique les ordres reçus avec le camp du siège de l'expéditeur. L'invité ne simule pas : il
// range les instantanés reçus dans un tampon, les affiche avec RESEAU.retard de retard en interpolant
// positions, angles et altitudes, met ses entités à jour EN PLACE (sélection, groupes et rendu tiennent des
// références), recrée une fois projectiles et effets, et pose lui-même les effets d'impact et de mort.
// Le solo ne passe jamais par ce code (modeReseau reste null) ; seules les entrées communes ont été touchées :
// effet, lancerProjectile, brulure, effetsDeMort, effetsImpact, notifier, executerOrdre, boucle, verifierFin.
// Aucune sécurité ici : jeton par siège et limite d'ordres sont dans reseau.js, la validation stricte dans
// validerOrdre (chez l'hôte).
const RESEAU = {
  periode:0.1,            // s de jeu entre deux instantanés (10 par seconde ; complet toutes les 2 s, choisi par reseau.js)
  // s : retard d'affichage de l'invité derrière le dernier instantané reçu. 0,15 depuis le 14 novembre 2026 (défaut R3) :
  // hôte mené par le minuteur du Worker (pas de 50 ms), les écarts entre instantanés valent 100 ou 150 ms (9e décile
  // 142 ms mesuré à travers HiveMQ) ; à 0,12 s, l'invité prolongeait les positions 58 à 99 fois en 20 s, 38 fois à 0,15 s.
  retard:0.15,
  extrapolationMax:0.25,  // s : au-delà du dernier instantané, les positions sont prolongées au plus de cette durée
  ecartEnorme:150,        // px : un déplacement plus grand entre deux instantanés est un saut réel (pas de glissade)
  lissage:0.1,            // s : constante de résorption d'un écart après une extrapolation
  mineraiT:2,             // s : envoi des champs de minerai (s'ils ont changé)
  entitesMax:3000,        // invité : un instantané de plus d'unités et de bâtiments est refusé (une vraie partie en a quelques centaines)
  reculsMax:3,            // invité : instantanés de suite au temps antérieur au dernier reçu avant de repartir d'eux (défaut S2)
  tamponMax:50,           // invité : instantanés en attente d'affichage au plus (5 s) ; au-delà, les plus anciens sont jetés
  // Invité (14 novembre 2026, ?v=28) : une élimination lue dans le flux n'est tenue pour sûre (écran de fin, message
  // « spectateur ») qu'après être restée vraie sur des instantanés consécutifs couvrant au moins eliminationS secondes
  // de jeu, et au moins eliminationN instantanés ; sinon seule la fin confirmée par reseau.js (événement 'fin') compte.
  eliminationS:1,
  eliminationN:5,
  // Invité (20 novembre 2026, défense antimissile en ligne) : s retranchées du décompte de la fenêtre d'interception
  // (retard d'affichage 0,15 s + un aller de l'ordre, avec de la marge) ; voir propositionEnCours.
  margeInterception:0.35,
  // Invité : événements « interception » en attente que l'affichage atteigne leur heure, au plus.
  interceptionsMax:20,
};
// ---------- Contrôle de ce qui vient du réseau (défauts S1 et S2, 14 novembre 2026) ----------
// reseau.js contrôle la forme des messages ; jeu.js contrôle leur sens avec ses propres tables, sans compter sur
// reseau.js : listes blanches pour tout ce qui est énuméré, couleur d'un camp toujours locale, nombres finis et
// bornés, entiers bornés pour les indices, texte échappé (echapper) ou posé par textContent.
const aCle = (o, k) => typeof k === 'string' && o != null && Object.prototype.hasOwnProperty.call(o, k);
const couleurDuCamp = id => aCle(COULEURS_CAMPS, id) ? COULEURS_CAMPS[id] : '#888888';
const entierEntre = (v, a, b) => Number.isInteger(v) && v >= a && v <= b;
const bornerNb = (v, a, b, def) => typeof v === 'number' && isFinite(v) ? Math.max(a, Math.min(b, v)) : def;
const nombreOuNul = v => typeof v === 'number' && isFinite(v) ? v : null;
let modeReseau = null;      // null (solo) | 'hote' | 'invite' | 'echo'
let salonHote = null, salonInvite = null;
// Mode ?echo : deux mondes dans la même page (celui de l'hôte, simulé et muet ; celui de l'invité, dessiné).
let mondes = null, mondeCourant = null;
const echo = {pret:false, piloteExterne:false, apresPasHote:null, apresPasInvite:null, bus:null, erreur:null};

// ---------- Tables du codec (identiques chez tous : même version du jeu) ----------
// (20 novembre 2026, galeries en ligne : 'intercepteur' et 'abattu' ajoutés à la fin, pour le lot 2 ; les indices
// des effets d'avant ne changent pas.)
const EFFETS_RESEAU = ['trait', 'eclair', 'explosion', 'fumee', 'marqueur', 'missile', 'rayon', 'chargeSol', 'bouclier', 'brulure', 'intercepteur', 'abattu'];
// Marqueur au sol d'un missile de galerie : h1 = 255, valeur réservée hors de la table des pouvoirs (qui sert aussi aux
// recharges par camp : 'galerie' n'y entre pas).
const H1_MARQUEUR_GALERIE = 255;
const PROJECTILES_RESEAU = ['roquette', 'missileAir', 'bombe', 'plasma'];
const COULEURS_TRAIT = ['#fff1a8', '#bfe9ff', '#a8d8ff'];
function tablesReseau(){
  if(tablesReseau.t) return tablesReseau.t;
  const armes = new Set(['balle', 'drone', 'roquette', 'roquetteAT', 'plasma', 'frappe', 'missileAir', 'bombe']), roles = new Set(['bazooka']);
  for(const D of Object.values(UNITES).concat(Object.values(BATIMENTS))){
    for(const A of [D, D.armeAir, D.armeSol]) if(A && typeof A.arme === 'string') armes.add(A.arme);
    if(typeof D.role === 'string') roles.add(D.role);
  }
  const pouvoirs = new Set();
  for(const f of Object.keys(POUVOIRS)) for(const P of POUVOIRS[f] || []) if(P && P.cle) pouvoirs.add(P.cle);
  // Galeries de tir et défense antimissile (20 novembre 2026, galeries en ligne, lot 1) : tous les bâtiments entrent
  // dans la table (jusqu'au 20 novembre, galeries, Batterie Parasol et radars en étaient exclus). L'arme
  // missileGalerie y entre par la boucle ci-dessus (BATIMENTS[...].arme des galeries), sinon ci-dessous.
  if(!armes.has('missileGalerie')) armes.add('missileGalerie');
  // (22 novembre 2026, lot B en ligne : la Batterie Zénith y entre, en dernier, comme dans BATIMENTS : les indices des
  // bâtiments d'avant ne changent pas.)
  // (26 novembre 2026, grande carte en ligne : les camps M, O, P, Q sont ajoutés EN FIN de table, et l'extracteur, non
  // énumérable dans BATIMENTS, en fin de la table des bâtiments déclarée au codec (batimentsCodec ; « batiments » reste
  // Object.keys(BATIMENTS), que les essais comparent) : les indices d'avant ne changent pas, et une partie sur les cinq
  // autres cartes s'encode octet pour octet comme avant.)
  const t = {unites:Object.keys(UNITES), batiments:Object.keys(BATIMENTS), camps:['J', 'I', 'K', 'L', 'N', 'X', 'M', 'O', 'P', 'Q'],
    pouvoirs:[...pouvoirs].sort(), projectiles:PROJECTILES_RESEAU, armes:[...armes].sort(), effets:EFFETS_RESEAU};
  // (29 novembre 2026, lot 4 en ligne : l'immeuble, non énumérable lui aussi, après l'extracteur ; indices d'avant inchangés.)
  // (Décembre 2026 : le lanceur de satellites, non énumérable lui aussi, après l'immeuble ; indices d'avant inchangés.)
  t.batimentsCodec = t.batiments.concat(['extracteur', 'immeuble', 'lanceur']);
  t.armesEffet = [null].concat(t.armes); t.roles = [null].concat([...roles].sort());
  t.ensembleArmes = new Set(t.armes);
  return (tablesReseau.t = t);
}
function declarerTypesReseau(){
  const t = tablesReseau();
  // positionsLarges (26 novembre 2026) : carte dont le bord et sa marge dépassent l'échelle normale du codec (3 695 px) ;
  // les cartes de 80 × 56 (3 200 + 400) restent à l'échelle normale.
  Reseau.definirTypes({unites:t.unites, batiments:t.batimentsCodec, camps:t.camps, pouvoirs:t.pouvoirs, projectiles:t.projectiles, armes:t.armes, effets:t.effets,
    positionsLarges:Math.max(LARG, HAUT) + MARGE_CARTE > 3695});
}
const indiceOu0 = (liste, v) => { const i = liste.indexOf(v == null ? null : v); return i < 0 ? 0 : i; };
const octet = v => Math.max(0, Math.min(255, Math.round(+v || 0)));

// ---------- Effets : données du moteur <-> enregistrement du codec {type, x, y, duree, p1, p2, x2, y2, h1, h2} ----------
// p1, p2 (0-255) : trait p1 = arme (bits 0-6) + largeur 3 (bit 7), p2 = rôle (bits 0-4) + couleur (bits 5-7) ;
// éclair p1 = arme ; explosion p1 = grande (bit 0) + bâtiment (bit 1), p2 = rayon ; marqueur p1 = camp, p2 = rayon,
// h1 = pouvoir + 1 ; rayon p2 = largeur ; chargeSol p2 = rayon ; brûlure p2 = rayon.
function effetVersReseau(f){
  const T = tablesReseau();
  switch(f.type){
    case 'trait': return {type:'trait', x:f.x1, y:f.y1, x2:f.x2, y2:f.y2, h1:f.h1 || 0, h2:f.h2 || 0, duree:f.duree,
      p1:(indiceOu0(T.armesEffet, f.arme) & 127) | (f.largeur >= 2.5 ? 128 : 0),
      p2:(indiceOu0(T.roles, f.role) & 31) | ((indiceOu0(COULEURS_TRAIT, f.couleur) & 7) << 5)};
    case 'eclair': return {type:'eclair', x:f.x, y:f.y, h1:f.h || 0, h2:0, duree:f.duree, p1:indiceOu0(T.armesEffet, f.arme) & 127};
    case 'explosion': return {type:'explosion', x:f.x, y:f.y, h1:f.h || 0, h2:0, duree:f.duree, p1:(f.grande ? 1 : 0) | (f.batiment ? 2 : 0), p2:octet(f.r)};
    // Missile de galerie (20 novembre 2026, galeries en ligne) : x2, y2 = galerie de départ, p1 = indice du camp + 1,
    // p2 = rang du missile + 1 (1 ou 2). Sans f.galerie (frappe d'un pouvoir) : comme avant.
    // (22 novembre 2026, lot B : missile lourd, p2 + 16 ; sa durée de 8 s voyage dans duree.)
    case 'missile': if(f.galerie) return {type:'missile', x:f.x, y:f.y, duree:f.duree, x2:f.x0, y2:f.y0,
      p1:indiceOu0(T.camps, f.camp) + 1, p2:(octet(f.galerie) & 15) | (f.lourd ? 16 : 0)};
      return {type:f.type, x:f.x, y:f.y, duree:f.duree};
    case 'fumee': return {type:f.type, x:f.x, y:f.y, duree:f.duree};
    case 'marqueur': return {type:'marqueur', x:f.x, y:f.y, duree:f.duree, p1:indiceOu0(T.camps, f.camp), p2:octet(f.r),
      h1:f.pouvoir === 'galerie' ? H1_MARQUEUR_GALERIE : T.pouvoirs.indexOf(f.pouvoir) + 1, h2:0};
    case 'rayon': return {type:'rayon', x:f.x1, y:f.y1, x2:f.x2, y2:f.y2, h1:f.h1 || 0, h2:f.h2 || 0, duree:f.duree, p2:octet(f.largeur)};
    case 'chargeSol': return {type:'chargeSol', x:f.x, y:f.y, duree:f.duree, p2:octet(f.rayon)};
    case 'bouclier': return {type:'bouclier', x:f.x, y:f.y, h1:f.h || 0, h2:0, duree:f.duree};
    case 'brulure': return {type:'brulure', x:f.x, y:f.y, duree:0, p2:octet(f.r)};
    // Défense antimissile (20 novembre 2026) : intercepteur, x, y = rencontre, x2, y2 = batterie, h1 = hauteur/3 (≤ 560),
    // p1 = camp, p2 = 1 si réussi. Limite acceptée : l'issue voyage dès le tir (le rendu en a besoin) ; un navigateur
    // modifié pourrait la lire 3 s avant la rencontre. Rien n'est affiché avant. abattu : marqueur à effacer.
    // (22 novembre 2026, lot B : intercepteur de la Zénith, p2 + 2 ; hauteur jusqu'à 765, h1 = h/3 sur un octet.)
    case 'intercepteur': return {type:'intercepteur', x:f.x, y:f.y, x2:f.x0, y2:f.y0, h1:octet((f.h || 0)/3), h2:0, duree:f.duree,
      p1:indiceOu0(T.camps, f.camp), p2:(f.reussi ? 1 : 0) | (f.lourd ? 2 : 0)};
    case 'abattu': return {type:'abattu', x:f.x, y:f.y, duree:0, p1:indiceOu0(T.camps, f.camp)};   // camp du tireur (relecture du 20 novembre 2026)
  }
  return null;
}
// Chez l'invité : recrée l'effet une seule fois (les champs t des effets d'aliens prennent l'horloge locale).
function effetDepuisReseau(e){
  const T = tablesReseau();
  switch(e.type){
    case 'trait': {
      const p = {x1:e.x, y1:e.y, h1:e.h1 || 0, x2:e.x2, y2:e.y2, h2:e.h2 || 0, duree:e.duree,
        couleur:COULEURS_TRAIT[(e.p2 >> 5) & 7] || COULEURS_TRAIT[0], largeur:e.p1 & 128 ? 3 : 1.5};
      const a = T.armesEffet[e.p1 & 127], r = T.roles[e.p2 & 31];
      if(a) p.arme = a; if(r) p.role = r;
      effet('trait', p); return;
    }
    case 'eclair': { const p = {x:e.x, y:e.y, h:e.h1 || 0, duree:e.duree}; const a = T.armesEffet[e.p1 & 127]; if(a) p.arme = a; effet('eclair', p); return; }
    case 'explosion': { const p = {x:e.x, y:e.y, h:e.h1 || 0, r:e.p2, duree:e.duree}; if(e.p1 & 1) p.grande = true; if(e.p1 & 2) p.batiment = true; effet('explosion', p); return; }
    case 'missile': {
      // Missile de galerie (20 novembre 2026) : camp connu, rang 1 ou 2, point de départ présent ; sinon, comme avant.
      // (Lot B : bit 16 de p2 = missile lourd, un seul par cycle, rang 1.)
      const camp = e.p1 >= 1 ? T.camps[e.p1 - 1] : null, rang = e.p2 & 15, lourd = (e.p2 & 16) !== 0;
      if(rang >= 1 && rang <= 2 && (e.p2 & ~31) === 0 && !(lourd && rang !== 1) && aCle(camps, camp) && estNombre(e.x2) && estNombre(e.y2)){
        effet('missile', lourd ? {x:e.x, y:e.y, duree:e.duree, camp, galerie:rang, x0:e.x2, y0:e.y2, lourd:true} : {x:e.x, y:e.y, duree:e.duree, camp, galerie:rang, x0:e.x2, y0:e.y2});
        return;
      }
      effet('missile', {x:e.x, y:e.y, duree:e.duree}); return;
    }
    case 'fumee': effet(e.type, {x:e.x, y:e.y, duree:e.duree}); return;
    case 'marqueur': {
      const camp = T.camps[e.p1], C = camps[camp], F = C && FACTIONS[C.faction];
      // h1 = 255 : marqueur d'un missile de galerie (20 novembre 2026), pouvoir:'galerie' comme chez l'hôte.
      const pouvoir = e.h1 === H1_MARQUEUR_GALERIE ? 'galerie' : T.pouvoirs[(e.h1 || 0) - 1];
      effet('marqueur', {x:e.x, y:e.y, camp, r:e.p2, duree:e.duree, couleur:F ? F.couleur : '#ffd27a', pouvoir});
      return;
    }
    case 'rayon': effet('rayon', {x1:e.x, y1:e.y, h1:e.h1 || 0, x2:e.x2, y2:e.y2, h2:e.h2 || 0, t:temps, duree:e.duree, largeur:e.p2}); return;
    case 'chargeSol': effet('chargeSol', {x:e.x, y:e.y, rayon:e.p2, t:temps, duree:e.duree}); return;
    case 'bouclier': effet('bouclier', {x:e.x, y:e.y, h:e.h1 || 0, t:temps, duree:e.duree}); return;
    case 'brulure': brulure(e.x, e.y, e.p2); return;
    // Défense antimissile (20 novembre 2026)
    case 'intercepteur': {
      const camp = T.camps[e.p1];
      if(!aCle(camps, camp)) return;
      // (Lot B : p2 bit 1 = réussi, bit 2 = intercepteur de la Zénith.)
      const p = {x0:e.x2, y0:e.y2, x:e.x, y:e.y, h:(e.h1 || 0)*3, duree:e.duree, camp, reussi:(e.p2 & 1) === 1};
      if(e.p2 & 2) p.lourd = true;
      effet('intercepteur', p);
      return;
    }
    case 'abattu': {
      // Comme chez l'hôte : le marqueur « galerie » le plus proche (moins de 2 px) s'efface ; le missile de galerie
      // qui visait ce point disparaît du ciel à l'instant de la rencontre (abattuA, secondes de vol).
      // Seulement ceux du camp du tireur (relecture du 20 novembre 2026 : deux galeries de camps différents visant le
      // même point, c'était le mauvais missile qui pouvait disparaître).
      const tireur = T.camps[e.p1];
      let m = null, dm = 2, mis = null, dmis = 2;
      for(const f of effets){
        if(f.camp !== tireur) continue;
        if(f.type === 'marqueur' && f.pouvoir === 'galerie' && f.vie > 0){ const d = Math.hypot(f.x - e.x, f.y - e.y); if(d < dm){ dm = d; m = f; } }
        if(f.type === 'missile' && f.galerie && f.abattuA === undefined && f.vie > 0){ const d = Math.hypot(f.x - e.x, f.y - e.y); if(d < dmis){ dmis = d; mis = f; } }
      }
      if(m) m.vie = 0;
      if(mis) mis.abattuA = Math.max(0, mis.max - mis.vie);
      return;
    }
  }
}
// Projectile chez l'invité : mêmes champs que ceux du moteur (sans dégâts), avancé localement.
function projectileDepuisReseau(p){
  const q = {sx:p.sx, sy:p.sy, tx:p.tx, ty:p.ty, t:p.t0 || 0, duree:p.duree, zone:p.zone || 0, degats:0};
  if(p.arme) q.arme = p.arme;
  if(p.genre !== 'roquette'){ q.genre = p.genre; q.h1 = p.h1; q.h2 = p.h2; }   // roquette d'artillerie : pas de hauteurs (comme le moteur)
  if(p.cible){ const c = invite.index.get(p.cible); if(c && !c.mort) q.cible = c; }
  projectiles.push(q);
}

// ---------- Hôte : description de l'état ----------
// État pour le codec (INTERFACE-RESEAU.md § 5.2) : un objet neuf à chaque appel. Les projectiles et effets nés
// depuis l'envoi précédent sont pris dans journalReseau, qui repart à vide. etat.nouveautes : événements fiables
// à envoyer avec cet instantané ([type, données]) : messages par camp, alertes, pause, minerai. Les morts, les
// éliminations et la fin de partie se lisent dans l'état lui-même (entités disparues, camps.elimine).
function fabriquerInstantane(){
  const T = tablesReseau(), J = journalReseau || {effets:[], projectiles:[]};
  // pause : portée par chaque instantané (bit de l'en-tête) ; l'invité en tire son état de pause, l'événement « pause »
  // ne sert plus qu'au message à l'écran (un faux événement ne fige plus son affichage, défauts 2 et 4).
  const etat = {temps, pause:!!enPause, camps:[], unites:[], batiments:[], projectiles:[], effets:[], nouveautes:hoteReseau.nouveautes};
  hoteReseau.nouveautes = [];
  for(const id of T.camps){
    const C = camps[id]; if(!C) continue;
    etat.camps.push({camp:id, elimine:!!C.elimine, ia:!!C.ia, reserves:Math.max(0, C.reserves || 0), points:Math.max(0, C.points || 0),
      population:Math.min(255, population[id] || 0), recharges:C.recharges || {}});
  }
  for(const e of ents){
    if(e.mort) continue;
    if(e.est === 'unite'){
      const r = {id:e.id, type:e.type, camp:e.camp, x:e.x, y:e.y, angle:e.angle, angleT:e.angleT, pv:e.pv, pvMax:e.pvMax,
        auSol:!!e.auSol, travaille:!!e.travaille, rang:e.rang || 0, tirT:e.tirT, recolteT:e.recolteT, repareT:e.repareT};
      if(typeof e.alt === 'number'){ r.alt = e.alt; r.vit = e.vit || 0; }
      if(e.def.collecteur || e.charge > 0) r.charge = e.charge || 0;
      if(e.cibleSoin && e.cibleSoin.id) r.cibleSoin = e.cibleSoin.id;
      etat.unites.push(r);
    } else {
      const D0 = e.file.length ? UNITES[e.file[0]] : null;
      const r = {id:e.id, type:e.type, camp:e.camp, c:e.c, r:e.r, pv:e.pv, pvMax:e.pvMax, progres:e.progres, enCours:!!e.enCours,
        angleT:e.angleT, bloque:!!e.bloque, file:e.file, avancement:D0 && D0.temps > 0 ? Math.min(1, e.prodT/D0.temps) : 0, rally:e.rally, tirT:e.tirT};
      // Galerie de tir terminée (20 novembre 2026, galeries en ligne, lot 1) : son état (extension du codec). Le point
      // visé (cx, cy) n'est jamais transmis : il n'est révélé qu'au départ du missile, par son marqueur.
      if(e.gal && !e.enCours){ const g = e.gal; r.gal = {stock:g.stock, fab:g.fab, fabT:g.fabT, t0:g.t0, n:g.n, tires:g.tires};
        // Missile lourd (22 novembre 2026, § 12.7) : seulement quand il y en a un (prêt, commandé, ou cycle lourd) ; sinon
        // l'enregistrement est celui d'avant. Limite acceptée : le type en stock chez l'adversaire voyage (non affiché).
        if(g.lourd > 0 || g.fabLourd > 0 || g.cycleLourd === true) Object.assign(r.gal, {lourd:g.lourd > 0 ? 1 : 0, fabLourd:g.fabLourd > 0 ? 1 : 0, cycleLourd:g.cycleLourd === true}); }
      // Batterie Parasol terminée (lot 2) : munitions, fabrication, heure du dernier tir (caisson). Les accords
      // d'avance (para.autorise) ne partent pas : l'invité lit sa réponse dans l'événement « interception ».
      if(e.para && !e.enCours){ const p = e.para; r.para = {stock:p.stock, fab:p.fab, fabT:p.fabT}; if(typeof e.intT === 'number') r.intT = e.intT; }
      // Lanceur de satellites terminé (décembre 2026) : satellites en orbite, en préparation, s restantes. Il voyage
      // dans les champs de la batterie (r.para : mêmes trois nombres, un bâtiment n'est jamais les deux), pour ne pas
      // toucher au format du codec ; batimentRecu le relit comme r.sat d'après le type du bâtiment.
      if(e.sat && !e.enCours){ const q = e.sat; r.para = {stock:q.stock, fab:q.fab, fabT:q.fabT}; }
      // Extracteur (26 novembre 2026, grande carte en ligne) : capture en cours (camp, s cumulées, contestée) et heure du
      // dernier versement (temps − revenuT, seulement s'il rapporte : propriétaire en jeu) ; extension du codec,
      // qExtracteur. Son propriétaire est le camp du bâtiment.
      if(e.def.extracteur){ const K = e.capture, Cp = camps[e.camp], rapporte = !!Cp && !Cp.elimine && CAMPS_JOUEURS.includes(e.camp);
        r.extr = {capture:K ? {camp:K.camp && CAMPS_JOUEURS.includes(K.camp) ? K.camp : null, t:K.t || 0, conteste:K.conteste === true} : null,
          versementT:rapporte ? temps - (e.revenuT || 0) : null}; }
      // Immeuble (29 novembre 2026, lot 4 en ligne) : ruine et occupants (identifiant, type, PV), extension du codec
      // (qImmeuble, bit 7 de l'octet de drapeaux du bâtiment). Les occupants ne sont pas dans etat.unites (hors de ents).
      if(e.def.immeuble) r.imm = {ruine:!!e.ruine, occupants:e.occupants.map(u => ({id:u.id, type:u.type, pv:u.pv, pvMax:u.pvMax}))};
      etat.batiments.push(r);
    }
  }
  for(const p of J.projectiles){
    if(p.arme != null && !T.ensembleArmes.has(p.arme)) p.arme = null;
    if(PROJECTILES_RESEAU.includes(p.genre)) etat.projectiles.push(p);
  }
  for(const f of J.effets){ const e = effetVersReseau(f); if(e) etat.effets.push(e); }
  journalReseau = {effets:[], projectiles:[]};
  // Alertes des camps distants (touche Espace de l'invité), pause, champs de minerai.
  for(const id of campsDistants()){
    const a = alertes[id];
    if(a && a.t !== hoteReseau.alertes[id]){ hoteReseau.alertes[id] = a.t; etat.nouveautes.push(['alerte', {camp:id, x:Math.round(a.x), y:Math.round(a.y)}]); }
  }
  if(enPause !== hoteReseau.pause){ hoteReseau.pause = enPause; etat.nouveautes.push(['pause', {oui:enPause}]); }
  // Défense antimissile (20 novembre 2026, cahier § 6) : état d'interception de chaque camp humain distant, quand il
  // change, et de nouveau avec un instantané complet demandé (arrivée ou retour d'un invité).
  for(const id of campsDistants()){
    const d = interceptionPourReseau(id); if(!d) continue;
    const cle = JSON.stringify(d);
    // (T : heure de jeu de l'envoi, hors de la comparaison ; l'invité attend que son affichage l'atteigne.)
    if(cle !== hoteReseau.interceptions[id] || hoteReseau.interceptionForcee){ hoteReseau.interceptions[id] = cle; etat.nouveautes.push(['interception', Object.assign({T:temps}, d)]); }
  }
  hoteReseau.interceptionForcee = false;
  if(temps - hoteReseau.mineraiT >= RESEAU.mineraiT){
    hoteReseau.mineraiT = temps;
    const r = noeuds.map(n => Math.round(n.reste)), cle = r.join(',');
    if(cle !== hoteReseau.minerai){ hoteReseau.minerai = cle; etat.nouveautes.push(['minerai', {r}]); }
  }
  return etat;
}
// Camps tenus par un humain distant (ni l'ordinateur, ni le joueur local de l'hôte).
function campsDistants(){ return campsEnJeu().filter(id => !camps[id].ia && id !== campLocal()); }
const hoteReseau = {dernierEnvoi:-1, alertes:{}, pause:false, mineraiT:-99, minerai:'', nouveautes:[], octets:0, envois:0,
  ordres:{recus:0, acceptes:0, refuses:0, motifs:{}}, interceptions:{}, interceptionForcee:false};
// État d'interception d'un camp pour l'événement « interception » (20 novembre 2026, cahier § 6), ou null s'il n'en a
// pas : 8 propositions et 8 résultats au plus (les plus récents), champs simples. Fonction pure (lecture seule).
const MAX_INTERCEPTIONS_RESEAU = 8;
function interceptionPourReseau(id){
  const C = camps[id], E = C && C.interception;
  if(!E) return null;
  const P = Object.values(E.propositions).sort((a, b) => b.t0 - a.t0).slice(0, MAX_INTERCEPTIONS_RESEAU)
    .map(p => ({cle:p.cle, galerie:p.galerie, tireur:p.tireur, gx:p.gx, gy:p.gy, t0:p.t0, depart:p.depart, n:p.n, reponse:p.reponse, lourd:p.lourd === true}));
  const R = Object.values(E.resultats).sort((a, b) => (b.t == null ? -1 : b.t) - (a.t == null ? -1 : a.t)).slice(0, MAX_INTERCEPTIONS_RESEAU)
    .map(r => ({cle:r.cle, galerie:r.galerie, tireur:r.tireur, n:r.n, missiles:r.missiles, horsZone:r.horsZone, sansMunition:r.sansMunition,
      tires:r.tires, rencontres:r.rencontres, abattus:r.abattus, parAllie:r.parAllie, impactT:r.impactT, t:r.t, genre:r.genre || 'parasol', lourd:r.lourd === true}));
  return {camp:id, propositions:P, resultats:R};
}
// Après chaque pas de simulation de l'hôte : un instantané toutes les RESEAU.periode s de jeu (force : tout de suite).
// Instantané complet demandé par reseau.js (arrivée, retour ou rechargement d'un invité) : envoyé tout de suite,
// même si le temps n'avance pas (pause, après la fin), sinon cet invité garderait un monde vide (défaut R2).
// Cadence (défaut R3) : l'échéance avance d'une période fixe au lieu de repartir de l'instant de l'envoi, sinon des
// pas de 50 à 70 ms (minuteur du Worker) ne laissent partir qu'un instantané tous les deux pas (7,5 par seconde).
function ticHote(force){
  if(!salonHote) return;
  const complet = !!salonHote.completDemande, du = temps - hoteReseau.dernierEnvoi >= RESEAU.periode - 1e-6;
  if(!force && !complet && !du && !(enPause && hoteReseau.pause !== enPause)) return;
  hoteReseau.dernierEnvoi = du && !force ? Math.max(hoteReseau.dernierEnvoi + RESEAU.periode, temps - RESEAU.periode) : temps;
  // Invité arrivé ou rechargé pendant une pause : l'état de pause lui est rappelé (sans annonce à l'écran).
  if(complet && enPause && hoteReseau.pause === enPause) hoteReseau.nouveautes.push(['pause', {oui:true, rappel:true}]);
  if(complet || force) hoteReseau.interceptionForcee = true;   // état d'interception renvoyé avec le complet (défense en ligne)
  const etat = fabriquerInstantane(), nouveautes = etat.nouveautes;
  delete etat.nouveautes;
  try { const r = salonHote.envoyerEtat(etat); if(r && r.octets) hoteReseau.octets += r.octets; hoteReseau.envois++; }
  catch(err){ console.warn('[Réseau] envoi de l’instantané impossible :', err); }
  for(const [t, d] of nouveautes){ try { salonHote.envoyerEvenement(t, d); } catch(err){ console.warn('[Réseau] événement', t, err); } }
}
// Ordre reçu d'un invité : camp = celui du siège (fixé par reseau.js d'après le sujet et le jeton), jamais celui
// annoncé dans le message. Un refus « à dire » est renvoyé au seul camp de l'expéditeur.
const CODES_ORDRES = {droit:'droit', attaqueDeplacement:'attaqueDep', arret:'arreter', ralliement:'rally', construire:'batir',
  produire:'produire', retirer:'retirer', pouvoir:'pouvoir',
  // Galeries de tir et défense antimissile en ligne (20 novembre 2026) ; mêmes codes dans REGLAGES.typesOrdres (reseau.js).
  fabriquerMissile:'fabMissile', tirGalerie:'tirGalerie', fabriquerMunition:'fabMunition', repondreInterception:'repInter',
  fabriquerMissileLourd:'fabLourd',   // lot B en ligne (22 novembre 2026) ; même code dans REGLAGES.typesOrdres
  capturer:'capturer',                // extracteurs en ligne (26 novembre 2026) ; même code dans REGLAGES.typesOrdres
  occuper:'occuper', sortir:'sortir',  // immeubles en ligne (29 novembre 2026, lot 4) ; mêmes codes dans REGLAGES.typesOrdres
  lancerSatellite:'satellite'};        // lanceur de satellites (décembre 2026) ; même code dans REGLAGES.typesOrdres
const TYPES_ORDRES_RESEAU = Object.assign(Object.create(null), Object.fromEntries(Object.entries(CODES_ORDRES).map(([t, c]) => [c, t])));
function ordreVersReseau(o){
  const code = Object.prototype.hasOwnProperty.call(CODES_ORDRES, o.type) ? CODES_ORDRES[o.type] : null;
  if(!code) return null;
  const m = {o:code};
  for(const k of Object.keys(o)) if(k !== 'type' && k !== 'camp' && o[k] !== undefined) m[k] = o[k];
  return m;
}
function ordreDepuisReseau(m){
  if(!m || typeof m !== 'object' || Array.isArray(m)) return null;
  const type = TYPES_ORDRES_RESEAU[m.o];
  if(!type) return null;
  const o = {type};
  // Noms de champs simples seulement (jamais constructor, prototype ni __proto__) ; le sens est contrôlé par validerOrdre.
  for(const k of Object.keys(m)) if(k !== 'o' && k !== 'type' && k !== 'camp' && k !== 's' && k !== 'j' && /^[A-Za-z][A-Za-z0-9]{0,15}$/.test(k) && k !== 'constructor' && k !== 'prototype') o[k] = m[k];
  return o;
}
const REFUS_DITS_EN_LIGNE = ['points', 'recharge', 'elimine'];
function recevoirOrdreHote(camp, m){
  const H = hoteReseau.ordres; H.recus++;
  const o = ordreDepuisReseau(m);
  const r = o && camps[camp] ? executerOrdre(camp, o) : {ok:false, motif:'Ordre illisible.', code:'invalide'};
  if(r.ok) H.acceptes++; else { H.refuses++; H.motifs[r.code || r.motif] = (H.motifs[r.code || r.motif] || 0) + 1; }
  // Réponse d'interception refusée (code etat) alors que la batterie est debout : elle est arrivée après le départ
  // (20 novembre 2026, cahier § 5) ; dit à l'invité, au lieu d'un refus muet.
  if(!r.ok && o && o.type === 'repondreInterception' && o.oui === true && r.code === 'etat' && camps[camp] && (batterieDe(camp) || batterieDe(camp, 'zenith')))
    notifier(camp, 'Réponse arrivée trop tard : le missile était déjà parti.', 'alerte');
  else if(!r.ok && r.genre) notifier(camp, r.motif, r.genre);
  // Refus muets en solo mais utiles à un joueur distant, dont l'état affiché a un temps de retard (points dépensés,
  // recharge, camp éliminé entre-temps) : renvoyés par la voie des messages par camp.
  else if(!r.ok && REFUS_DITS_EN_LIGNE.includes(r.code)) notifier(camp, r.motif, 'info');
  return r;
}
function brancherHote(salon){
  salonHote = salon;
  Object.assign(hoteReseau, {dernierEnvoi:-1, alertes:{}, pause:enPause, mineraiT:-99, minerai:'', nouveautes:[], octets:0, envois:0, ordres:{recus:0, acceptes:0, refuses:0, motifs:{}},
    interceptions:{}, interceptionForcee:false});
  const H = mondes ? mondes.hote : null;
  dansMonde(H, () => { journalReseau = {effets:[], projectiles:[]}; });
  // Messages de la simulation pour les camps distants (le joueur local de l'hôte les voit déjà par notifier).
  ecouteurNotifications = (camp, texte, genre) => {
    if(roleMonde !== 'hote' || !camps[camp] || camps[camp].ia || camp === campLocal()) return;
    hoteReseau.nouveautes.push(['message', {camp, texte:String(texte).slice(0, 200), genre}]);
  };
  salon.on('ordre', ({camp, ordre}) => dansMonde(H, () => recevoirOrdreHote(camp, ordre)));
  // Invité absent depuis 120 s (60 s avant le 16 novembre 2026, décision du propriétaire) : son camp passe à l'ordinateur.
  salon.on('campConfie', ({camp}) => dansMonde(H, () => { if(camps[camp]) confierCampAOrdinateur(camp, difficulte); }));
}
// Difficulté changée en cours de partie (20 novembre 2026, demande du propriétaire) : escarmouche contre
// l'ordinateur, jamais en mission. Le réglage vaut pour tous les ordinateurs et prend
// effet tout de suite : revenu, rythme et taille des vagues, façon de réfléchir. Chacun garde l'armée et la
// base qu'il a déjà ; le vaisseau du mode Surprises, lui, garde la force fixée à son arrivée.
// En ligne (21 novembre 2026, décision du propriétaire) : l'hôte seul peut la changer, puisque c'est lui qui
// simule les ordinateurs ; aucun ordre réseau ne la porte, un invité ne peut donc pas la changer, et la liste
// est absente de son écran. Tous les joueurs sont prévenus (notifier). roleMonde vaut 'hote' chez l'hôte
// réel et, en mode ?echo, seulement pendant que le monde de l'hôte est chargé.
function difficulteReglable(){ return enJeu && !MISSION && (modeReseau === null || roleMonde === 'hote') && !window.MODE_DEMO && !partieFinie; }
function changerDifficulte(niveau){
  if(!difficulteReglable() || !DIFFICULTES[niveau] || niveau === difficulte) return false;
  difficulte = niveau;
  const dk = DIFFICULTES[niveau];
  for(const id of campsEnJeu()){
    const C = camps[id];
    if(!C || !C.ia || C.elimine) continue;
    const E = etatIA(id);
    E.niveau = niveau; E.revenu = dk.revenu; E.premiereVague = dk.premiereVague; E.vague = dk.vague;
  }
  const texte = 'Difficulté : ' + ({facile:'Facile', normal:'Normale', difficile:'Difficile', ultra:'Ultra'})[niveau] + '.';
  if(modeReseau === null) message(texte); else notifier('tous', texte);
  return true;
}
// Liste déroulante de la barre du haut : visible seulement quand le réglage est permis.
function majChoixDifficulte(){
  const s = el('choixDifficulte'); if(!s) return;
  const voir = difficulteReglable();
  if(s.hidden === voir) s.hidden = !voir;
  if(voir && s.value !== difficulte && document.activeElement !== s) s.value = difficulte;
}
// Camp confié à l'ordinateur en cours de partie (invité parti ; outils de test).
function confierCampAOrdinateur(camp, niveau){
  const C = camps[camp]; if(!C) return;
  C.ia = true;
  const E = etatIA(camp), dk = DIFFICULTES[niveau] || DIFFICULTES.normal;
  E.niveau = DIFFICULTES[niveau] ? niveau : 'normal'; E.revenu = dk.revenu; E.premiereVague = dk.premiereVague; E.vague = dk.vague; E.frappeT = 0; E.t = 0.3; E.active = true;
}

// ---------- Invité : tampon, application, lissage ----------
// elim : camp -> {T0, T, n} tant que les instantanés appliqués de suite le disent éliminé (voir eliminationStable).
// interceptions : événements « interception » reçus, en attente que l'affichage atteigne leur heure ; reponsesLocales :
// cle -> {oui, t} réponses du joueur pas encore confirmées par l'hôte (défense en ligne, 20 novembre 2026).
const invite = {tampon:[], courant:null, precedent:null, Ta:0, init:false, pause:false, index:new Map(), morts:false,
  verifT:1, recus:0, appliques:0, recalages:0, extrapolations:0, reculs:0, resynchros:0, rejetes:0, jetes:0, ecarts:[], dernierRecu:0, elim:new Map(),
  interceptions:[], reponsesLocales:{}, dedans:new Map()};
// dedans (29 novembre 2026, lot 4 en ligne) : id -> unité de l'invité entrée dans un immeuble (hors de ents et de l'index,
// le même objet revient dans ents à sa sortie : ni effet de mort, ni fantôme dans la sélection ou les groupes).
function reinitialiserInvite(){
  Object.assign(invite, {tampon:[], courant:null, precedent:null, Ta:0, init:false, pause:false, index:new Map(), morts:false,
    verifT:1, recus:0, appliques:0, recalages:0, extrapolations:0, reculs:0, resynchros:0, rejetes:0, jetes:0, ecarts:[], dernierRecu:0, elim:new Map(),
    interceptions:[], reponsesLocales:{}, dedans:new Map()});
}
// Élimination sûre chez l'invité (défaut du 14 novembre 2026, troisième tour) : un seul instantané faux (forgé par un
// joueur qui a le code, limite L3) ne suffit plus à afficher une défaite ou une victoire définitive.
function eliminationStable(id){
  const k = invite.elim.get(id);
  return !!k && k.n >= RESEAU.eliminationN && k.T - k.T0 >= RESEAU.eliminationS - 1e-6;
}
// L'écran de fin (définitif) peut-il s'afficher ? Toujours chez l'hôte. Chez l'invité, seulement sur la fin
// confirmée par reseau.js (message privé de l'hôte scellé avec la clé du siège, que personne d'autre ne peut forger).
// Sixième tour (15 novembre 2026) : une seconde de faux instantanés, forgés par un joueur qui a le code, suffisait à
// afficher une DÉFAITE définitive ; « Retour au menu » libérait alors le siège chez l'hôte. Une élimination lue dans
// le seul flux ne donne plus que l'état « spectateur », qui se défait de lui-même si le flux la dément.
function eliminationsSures(){
  return roleMonde !== 'invite' || enLigne.finConfirmee === true;
}
// Mode ?echo seulement (outil d'essai : hôte et invité dans la même page, sans réseau ni fin confirmée) : toutes les
// éliminations lues dans le flux sont restées vraies au moins une seconde.
function eliminationsStables(){
  return campsEnJeu().every(id => !camps[id].elimine || eliminationStable(id));
}
// Enregistrements d'un instantané, recopiés et contrôlés avec les tables du jeu (un enregistrement invalide est
// écarté, sans erreur) : types connus, camp existant, identifiant 1-65535, nombres finis et bornés à la carte.
const MARGE_CARTE = 400;
function uniteRecue(u){
  if(!u || !entierEntre(u.id, 1, 65535) || !aCle(UNITES, u.type) || !aCle(camps, u.camp)) return null;
  if(!(estNombre(u.pvMax) && u.pvMax > 0) || !estNombre(u.x) || !estNombre(u.y)) return null;
  const r = Object.assign({}, u);
  r.x = bornerNb(u.x, -MARGE_CARTE, LARG + MARGE_CARTE, 0); r.y = bornerNb(u.y, -MARGE_CARTE, HAUT + MARGE_CARTE, 0);
  r.angle = bornerNb(u.angle, -100, 100, 0); r.angleT = bornerNb(u.angleT, -100, 100, r.angle);
  r.pv = bornerNb(u.pv, 0, u.pvMax, 0); r.rang = entierEntre(u.rang, 0, 3) ? u.rang : 0;
  for(const k of ['alt', 'vit', 'charge', 'tirT', 'recolteT', 'repareT']) r[k] = nombreOuNul(u[k]);
  if(r.alt != null) r.alt = bornerNb(r.alt, 0, 1000, 0);
  r.cibleSoin = entierEntre(u.cibleSoin, 1, 65535) ? u.cibleSoin : null;
  return r;
}
function batimentRecu(b){
  if(!b || !entierEntre(b.id, 1, 65535) || !aCle(BATIMENTS, b.type) || !aCle(camps, b.camp)) return null;
  if(b.type === 'extracteur' && !extracteursCarte(CARTE).length) return null;   // pas d'extracteur sur une carte qui n'en a pas
  if(b.type === 'immeuble' && !immeublesCarte(CARTE).length) return null;       // ni d'immeuble (29 novembre 2026, lot 4)
  if(b.type === 'lanceur' && !brouillardActif()) return null;                   // ni de lanceur sans brouillard de guerre (décembre 2026)
  if(!entierEntre(b.c, 0, COLS - 1) || !entierEntre(b.r, 0, LIGNES - 1) || !(estNombre(b.pvMax) && b.pvMax > 0)) return null;
  const r = Object.assign({}, b);
  r.pv = bornerNb(b.pv, 0, b.pvMax, 0); r.progres = bornerNb(b.progres, 0, 1, 1); r.avancement = bornerNb(b.avancement, 0, 1, 0);
  r.angleT = bornerNb(b.angleT, -100, 100, 0); r.tirT = nombreOuNul(b.tirT);
  r.file = (Array.isArray(b.file) ? b.file : []).filter(t => aCle(UNITES, t)).slice(0, 32);
  r.rally = b.rally && estNombre(b.rally.x) && estNombre(b.rally.y) ? {x:bornerNb(b.rally.x, 0, LARG, 0), y:bornerNb(b.rally.y, 0, HAUT, 0)} : null;
  r.gal = galerieRecue(b);
  r.para = batterieRecue(b);
  r.intT = r.para && estNombre(b.intT) ? bornerNb(b.intT, 0, 1e7, 0) : null;
  r.extr = extracteurRecu(b);
  r.imm = immeubleRecu(b);
  r.sat = satelliteRecu(b);
  return r;
}
// État d'un lanceur de satellites reçu (décembre 2026) : seulement pour un lanceur ; il voyage dans les champs de la
// batterie (b.para, voir fabriquerInstantane) ; entiers de 0 au maximum, fabT fini borné ; sinon null. Fonction pure.
function satelliteRecu(b){
  const p = b.para, D = BATIMENTS[b.type];
  if(!p || typeof p !== 'object' || !D || !D.satellite) return null;
  const e = v => entierEntre(v, 0, D.satellite.max) ? v : 0;
  return {stock:e(p.stock), fab:e(p.fab), fabT:bornerNb(p.fabT, 0, 255, 0)};
}
// État d'un immeuble reçu (29 novembre 2026, lot 4 en ligne) : seulement pour un immeuble (sinon null, y compris un état
// d'immeuble posé sur un autre bâtiment) ; ruine booléenne stricte ; occupants : IMMEUBLE.places au plus, identifiants
// 1-65535 distincts, infanterie de combat seulement, PV bornés à ceux du type ; une ruine n'a pas d'occupant.
// Fonction pure.
function immeubleRecu(b){
  const e = b.imm, D = BATIMENTS[b.type];
  if(!D || !D.immeuble) return null;
  const ruine = !!(e && typeof e === 'object' && e.ruine === true), occupants = [], vus = new Set();
  if(!ruine && e && Array.isArray(e.occupants)) for(const o of e.occupants.slice(0, IMMEUBLE.places)){
    if(!o || !entierEntre(o.id, 1, 65535) || vus.has(o.id) || !aCle(UNITES, o.type) || !admisImmeuble({est:'unite', def:UNITES[o.type]})) continue;
    vus.add(o.id);
    const pvMax = UNITES[o.type].pv;
    // (Le codec rend une fraction, pvMax = 1 ; remise à l'échelle des PV du type.)
    const f = estNombre(o.pv) && estNombre(o.pvMax) && o.pvMax > 0 ? o.pv/o.pvMax : 1;
    occupants.push({id:o.id, type:o.type, pv:bornerNb(f*pvMax, 0, pvMax, pvMax), pvMax});
  }
  return {ruine, occupants};
}
// État d'un extracteur reçu (26 novembre 2026, grande carte en ligne) : seulement pour un extracteur ; camp qui capture
// parmi les camps de la partie (ou null), s de capture bornées à la durée, contestée booléen strict, heure du dernier
// versement finie bornée (ou null) ; sinon null. Fonction pure.
function extracteurRecu(b){
  const e = b.extr, D = BATIMENTS[b.type];
  if(!e || typeof e !== 'object' || !D || !D.extracteur) return null;
  const K = e.capture && typeof e.capture === 'object' ? e.capture : null;
  const camp = K && CAMPS_JOUEURS.includes(K.camp) && aCle(camps, K.camp) ? K.camp : null;
  return {capture:K ? {camp, equipe:camp ? equipeDe(camp) : null, t:bornerNb(K.t, 0, EXTRACTEUR.duree, 0), conteste:K.conteste === true} : null,
    versementT:estNombre(e.versementT) ? bornerNb(e.versementT, 0, 1e7, 0) : null};
}
// État d'une Batterie Parasol reçu (20 novembre 2026, défense en ligne) : seulement pour une batterie, entiers 0-15
// (au plus stockMax), fabT fini borné ; sinon null. Fonction pure. (22 novembre 2026 : ou une Batterie Zénith.)
function batterieRecue(b){
  const p = b.para, D = BATIMENTS[b.type];
  if(!p || typeof p !== 'object' || !D || !D.defense || !GENRES_BATTERIES.includes(D.defense.genre)) return null;
  const e = v => entierEntre(v, 0, D.defense.stockMax) ? v : 0;
  return {stock:e(p.stock), fab:e(p.fab), fabT:bornerNb(p.fabT, 0, 255, 0)};
}
// État d'une galerie de tir reçu (20 novembre 2026, galeries en ligne, lot 1) : seulement pour un type de galerie,
// entiers 0-15, temps finis bornés ; sinon null (l'invité garde alors un état « fermée, vide »). Fonction pure.
function galerieRecue(b){
  const g = b.gal, D = BATIMENTS[b.type];
  if(!g || typeof g !== 'object' || !D || !D.galerie) return null;
  const e15 = v => entierEntre(v, 0, 15) ? v : 0;
  const t0 = estNombre(g.t0) ? bornerNb(g.t0, 0, 1e7, 0) : null;
  // Missile lourd (22 novembre 2026, § 12.7) : lourd et fabLourd 0 ou 1, cycleLourd booléen strict ; un cycle lourd
  // n'engage qu'un missile. Absents (galerie sans lourd) : 0, 0, faux.
  const lourd = g.lourd === 1 ? 1 : 0, fabLourd = g.fabLourd === 1 ? 1 : 0, cycleLourd = g.cycleLourd === true && t0 !== null && !!D.galerie.lourd;
  const n = Math.min(e15(g.n), cycleLourd ? 1 : D.galerie.lanceurs || 1);   // jamais plus que de lanceurs (dates du cycle)
  return {stock:e15(g.stock), fab:e15(g.fab), fabT:bornerNb(g.fabT, 0, 255, 0), t0, n:t0 === null ? 0 : n, tires:t0 === null ? 0 : Math.min(e15(g.tires), n),
    lourd, fabLourd, cycleLourd};
}
function projectileRecu(p){
  if(!p || !PROJECTILES_RESEAU.includes(p.genre) || !(p.arme == null || tablesReseau().ensembleArmes.has(p.arme))) return null;
  if(![p.sx, p.sy, p.tx, p.ty].every(v => typeof v === 'number' && isFinite(v))) return null;
  return {genre:p.genre, arme:p.arme || null, sx:p.sx, sy:p.sy, tx:p.tx, ty:p.ty, h1:bornerNb(p.h1, 0, 1000, 0), h2:bornerNb(p.h2, 0, 1000, 0),
    duree:bornerNb(p.duree, 0.01, 10, 0.5), t0:bornerNb(p.t0, -2, 2, 0), cible:entierEntre(p.cible, 1, 65535) ? p.cible : null, zone:bornerNb(p.zone, 0, 255, 0)};
}
function effetRecu(e){
  if(!e || !EFFETS_RESEAU.includes(e.type) || !estNombre(e.x) || !estNombre(e.y)) return null;
  const r = {type:e.type, x:e.x, y:e.y, duree:bornerNb(e.duree, 0, 60, 0), p1:entierEntre(e.p1, 0, 255) ? e.p1 : 0, p2:entierEntre(e.p2, 0, 255) ? e.p2 : 0};
  for(const k of ['x2', 'y2', 'h1', 'h2']){ const v = nombreOuNul(e[k]); if(v != null) r[k] = v; }
  if((e.type === 'trait' || e.type === 'rayon' || e.type === 'intercepteur') && (r.x2 == null || r.y2 == null)) return null;
  return r;
}
function campRecu(c){
  if(!c || !aCle(camps, c.camp)) return null;
  const rech = {}, P = tablesReseau().pouvoirs;
  if(c.recharges && typeof c.recharges === 'object') for(const k of P) if(aCle(c.recharges, k)) rech[k] = bornerNb(c.recharges[k], 0, 1e5, 0);
  return {camp:c.camp, elimine:c.elimine === true, ia:c.ia === true, reserves:bornerNb(c.reserves, 0, 1e9, 0), points:bornerNb(c.points, 0, 1e5, 0),
    population:entierEntre(c.population, 0, 255) ? c.population : 0, recharges:rech};
}
// Événement 'etat' de reseau.js : les enregistrements reçus sont en lecture seule, on les copie (en les contrôlant).
function recevoirInstantane(s){
  if(!s || typeof s.temps !== 'number' || !isFinite(s.temps) || s.temps < 0) return;
  const I = invite;
  const U = Array.isArray(s.unites) ? s.unites : [], B = Array.isArray(s.batiments) ? s.batiments : [];
  if(U.length + B.length > RESEAU.entitesMax){ I.rejetes++; return; }   // démesuré : refusé sans erreur
  // Resynchronisation annoncée par reseau.js (après 3 s de rejets) : on repart de cet instantané, même plus ancien.
  if(s.resynchro === true){ I.tampon.length = 0; I.courant = null; I.precedent = null; I.init = false; I.reculs = 0; I.resynchros++; }
  let d = I.tampon.length ? I.tampon[I.tampon.length - 1] : I.courant;
  if(d && s.temps < d.T - 1e-6){
    // Temps en arrière alors que le numéro avance (reseau.js n'émet jamais un instantané plus ancien) : celui qu'on a
    // gardé était aberrant (forgé). Ignoré une ou deux fois, puis on repart des vrais : l'invité ne reste jamais figé.
    if(++I.reculs < RESEAU.reculsMax){ I.rejetes++; return; }
    I.tampon.length = 0; I.courant = null; I.precedent = null; I.init = false; I.reculs = 0; I.resynchros++; d = null;
  } else I.reculs = 0;
  const snap = {T:s.temps, recu:performance.now()/1000, n:s.n, unites:new Map(), batiments:new Map(), camps:[], projectiles:[], effets:[]};
  // (26 novembre 2026 : 8 camps de joueurs, plus N et X, jusqu'à 10 enregistrements ; 8 avant, qui suffisaient à 4 camps.)
  for(const c of Array.isArray(s.camps) ? s.camps.slice(0, CAMPS_JOUEURS.length + 2) : []){ const r = campRecu(c); if(r) snap.camps.push(r); }
  for(const u of U){ const r = uniteRecue(u); if(r && !snap.unites.has(r.id)) snap.unites.set(r.id, r); }
  for(const b of B){ const r = batimentRecu(b); if(r && !snap.unites.has(r.id) && !snap.batiments.has(r.id)) snap.batiments.set(r.id, r); }
  for(const p of Array.isArray(s.projectiles) ? s.projectiles.slice(0, 255) : []){ const r = projectileRecu(p); if(r) snap.projectiles.push(r); }
  for(const e of Array.isArray(s.effets) ? s.effets.slice(0, 255) : []){ const r = effetRecu(e); if(r) snap.effets.push(r); }
  if(I.dernierRecu){ I.ecarts.push(snap.recu - I.dernierRecu); if(I.ecarts.length > 600) I.ecarts.shift(); }   // mesure de cadence (F8, essais)
  I.dernierRecu = snap.recu;
  // Pause tirée du flux (bit posé par l'hôte dans chaque instantané) : le plus récent reçu fait foi, un événement
  // « pause » forgé est démenti par l'instantané suivant (défauts 2 et 4).
  if(typeof s.pause === 'boolean') majPauseInvite(s.pause);
  if(d && s.temps === d.T && I.tampon.length){ I.tampon[I.tampon.length - 1] = snap; return; }   // même instant (pause) : le plus récent remplace
  // Tampon borné : un affichage arrêté (quelle qu'en soit la cause) ne fait plus grossir la mémoire sans fin.
  while(I.tampon.length >= RESEAU.tamponMax){ I.tampon.shift(); I.jetes++; }
  I.tampon.push(snap);
  I.recus++;
}
// État de pause de l'invité (horloge d'affichage arrêtée) et libellé du bouton.
function majPauseInvite(oui){
  if(invite.pause === oui && enPause === oui) return;
  invite.pause = enPause = oui;
  const b = el('bPause'); if(b) b.textContent = enPause ? 'Pause (hôte)' : 'Pause (P)';
}
function empreinteBatiment(b, mettre){
  const t = b.def.taille, v = mettre ? 3 : 0;
  for(let rr = Math.max(0, b.r); rr < Math.min(LIGNES, b.r + t); rr++) for(let cc = Math.max(0, b.c); cc < Math.min(COLS, b.c + t); cc++) grille[rr*COLS + cc] = v;
}
// Entités de l'invité : mêmes champs que celles du moteur (creerUnite, creerBatiment), identifiant de l'hôte.
function creerUniteInvite(r){
  const D = UNITES[r.type];
  const u = {id:r.id, est:'unite', type:r.type, def:D, camp:r.camp, x:r.x, y:r.y, rayon:D.rayon, pv:r.pv, pvMax:r.pvMax,
    angle:r.angle, angleT:r.angleT, ordre:null, cible:null, chemin:null, dest:null, repath:0, recharge:0, scan:0, kills:0, rang:r.rang || 0,
    charge:0, minage:0, dansAura:false, auraT:0, enVague:false, mort:false, toucheT:-99, tirT:-99, nom:null, _ox:0, _oy:0, _ext:false};
  if(D.avion) Object.assign(u, {alt:r.alt != null ? r.alt : ALT_CROISIERE, vit:r.vit || 0, auSol:!!r.auSol, phase:r.auSol ? 'sol' : 'vol', base:null, place:-1,
    munitions:D.munitions, attente:null, rearmeT:0, pretT:0, passe:null});
  else if(D.forme === 'helico') Object.assign(u, {alt:r.alt != null ? r.alt : (D.alt || ALT_HELICO), heliport:null});
  else if(r.alt != null) u.alt = r.alt;
  if(D.repare) Object.assign(u, {repareT:-99, cibleSoin:null});
  ents.push(u); invite.index.set(u.id, u);
  return u;
}
function creerBatimentInvite(r){
  const D = BATIMENTS[r.type], t = D.taille;
  const b = {id:r.id, est:'batiment', type:r.type, def:D, camp:r.camp, c:r.c, r:r.r, x:(r.c + t/2)*TUILE, y:(r.r + t/2)*TUILE, rayon:t*TUILE/2,
    pvMax:r.pvMax, pv:r.pv, enCours:!!r.enCours, progres:r.progres, file:[], prodT:0, rally:null, mort:false,
    angleT:r.angleT, tirT:-99, recharge:0, scan:0, cible:null, rang:0, kills:0, dansAura:false, auraT:0, toucheT:-99, nom:null};
  // Galerie de tir (20 novembre 2026, galeries en ligne, lot 1) : mêmes champs que creerBatiment, tenus ensuite par
  // majBatimentInvite (état reçu) et majGaleriesInvite (galT, galN à chaque image).
  if(D.galerie) Object.assign(b, {gal:{t0:null, cx:0, cy:0, n:0, tires:0, stock:0, fab:0, fabT:0, lourd:0, fabLourd:0, cycleLourd:false}, galT:null, galN:0});
  // Batterie Parasol (défense en ligne) : comme creerBatiment ; b.intT absent tant qu'elle n'a pas tiré. (22 novembre
  // 2026 : Batterie Zénith de même.)
  if(D.defense && GENRES_BATTERIES.includes(D.defense.genre)) b.para = {stock:0, fab:0, fabT:0, autorise:{}};
  if(D.extracteur) Object.assign(b, {capture:null, revenuT:0});   // extracteur (26 novembre 2026) : comme creerBatiment
  if(D.satellite) b.sat = {stock:0, fab:0, fabT:0};               // lanceur de satellites (décembre 2026) : comme creerBatiment
  // Immeuble (29 novembre 2026, lot 4) : comme creerBatiment ; le nom du quartier, qui ne voyage pas, est relu dans la
  // carte (même case).
  if(D.immeuble){ const q = immeublesCarte(CARTE).find(e => e.c === r.c && e.r === r.r); Object.assign(b, {occupants:[], ruine:false, quartier:q && typeof q.nom === 'string' ? q.nom : null}); }
  empreinteBatiment(b, true);
  ents.push(b); invite.index.set(b.id, b);
  return b;
}
const horlogeOu = (v, def) => typeof v === 'number' && isFinite(v) ? v : def;
function majUniteInvite(u, r){
  if(r.pv < u.pv) noterCombat(u, null, u.pv - r.pv);   // musique de l'invité : mêmes coups que chez l'hôte
  u.pv = r.pv; u.pvMax = r.pvMax; u.camp = r.camp; u.rang = r.rang || 0; u.auSol = !!r.auSol; u.travaille = !!r.travaille;
  u.tirT = horlogeOu(r.tirT, -99);
  if(r.recolteT != null || u.recolteT != null) u.recolteT = horlogeOu(r.recolteT, -99);
  if(u.def.repare) u.repareT = horlogeOu(r.repareT, -99);
  if(r.charge != null) u.charge = r.charge;
  if(u.def.repare) u.cibleSoin = r.cibleSoin ? invite.index.get(r.cibleSoin) || null : null;
  if(u.def.avion) u.phase = r.auSol ? 'sol' : 'vol';
}
function majBatimentInvite(b, r){
  if(r.pv < b.pv && !b.enCours) noterCombat(b, null, b.pv - r.pv);
  b.pv = r.pv; b.pvMax = r.pvMax; b.camp = r.camp; b.progres = r.progres; b.enCours = !!r.enCours; b.bloque = !!r.bloque;
  b.tirT = horlogeOu(r.tirT, -99);
  const f = b.file; f.length = 0; for(const t of r.file) f.push(t);
  const D0 = f.length ? UNITES[f[0]] : null;
  b.prodT = D0 ? (r.avancement || 0)*D0.temps : 0;
  b.blocage = b.bloque ? (population[b.camp] >= popMax ? 'effectif' : 'places') : null;
  if(!r.rally) b.rally = null;
  else if(!b.rally || b.rally.x !== r.rally.x || b.rally.y !== r.rally.y) b.rally = {x:r.rally.x, y:r.rally.y};
  // Galerie de tir (lot 1) : état reçu recopié en place (b.gal garde son identité). Sans état (chantier) : fermée, vide.
  if(b.gal){
    const g = b.gal, q = r.gal;
    g.stock = q ? q.stock : 0; g.fab = q ? q.fab : 0; g.fabT = q ? q.fabT : 0;
    g.t0 = q ? q.t0 : null; g.n = q ? q.n : 0; g.tires = q ? q.tires : 0;
    g.lourd = q ? q.lourd : 0; g.fabLourd = q ? q.fabLourd : 0; g.cycleLourd = q ? q.cycleLourd : false;   // lot B (22 novembre 2026)
  }
  // Batterie Parasol (défense en ligne) : de même ; b.intT retiré quand il n'est plus transmis (caisson au repos).
  if(b.para){
    const p = b.para, q = r.para;
    p.stock = q ? q.stock : 0; p.fab = q ? q.fab : 0; p.fabT = q ? q.fabT : 0;
    if(r.intT != null) b.intT = r.intT; else delete b.intT;
  }
  // Lanceur de satellites (décembre 2026) : de même. Sans état (chantier) : aucun satellite.
  if(b.sat){ const p = b.sat, q = r.sat; p.stock = q ? q.stock : 0; p.fab = q ? q.fab : 0; p.fabT = q ? q.fabT : 0; }
  // Extracteur (26 novembre 2026) : capture en cours et revenu, tels que l'hôte les tient (anneau, fiche). Son
  // propriétaire est b.camp, recopié plus haut (modèle et minicarte suivent).
  if(b.def.extracteur){ const q = r.extr; b.capture = q && q.capture ? Object.assign({}, q.capture) : null; b.versementT = q ? q.versementT : null; }
}
// Immeuble chez l'invité (29 novembre 2026, lot 4 en ligne) : ruine et occupants tels que l'hôte les tient. Un occupant
// est une unité de l'invité hors de ents et de l'index (invite.dedans) : celle qui vient d'entrer est retirée SANS effet
// de mort et ôtée de la sélection (le rappel d'un groupe l'ignore : u.dans) ; un occupant déjà dedans quand l'invité
// arrive ou revient (monde refait à neuf) est créé directement hors de ents. Fiche, fanion, minicarte et ruine lisent
// les mêmes champs que chez l'hôte (b.occupants, b.ruine, b.camp).
function occupantsInvite(b, r, s){
  const q = r.imm, l = [], debout = b.immVu === true && b.ruine === false;   // immVu : état déjà reçu une fois
  b.ruine = !!(q && q.ruine); b.immVu = true;
  // (Relecture du 29 novembre 2026 : l'effondrement se voit aussi chez l'invité ; l'hôte joue ses effets hors du
  // journal réseau. Seulement pour un immeuble vu debout juste avant, pas pour une ruine déjà là à l'arrivée.)
  if(debout && b.ruine) effetsDeMort(b);
  if(q) for(const o of q.occupants){
    if(s.unites.has(o.id)) continue;   // dedans et dehors à la fois (impossible chez l'hôte) : ignoré
    let u = invite.dedans.get(o.id);
    if(u && u.type !== o.type){ invite.dedans.delete(o.id); u = null; }
    if(!u){
      const v = invite.index.get(o.id);
      if(v && v.est === 'unite' && !v.mort && v.type === o.type){
        u = v;
        const i = ents.indexOf(u); if(i >= 0) ents.splice(i, 1);
        invite.index.delete(o.id);
        if(u.selectionne){ u.selectionne = false; selectionner(selection.filter(x => x !== u)); }
      } else if(!v){
        u = creerUniteInvite({id:o.id, type:o.type, camp:b.camp, x:b.x, y:b.y, angle:Math.PI/2, angleT:Math.PI/2, pv:o.pv, pvMax:o.pvMax, rang:0});
        const i = ents.lastIndexOf(u); if(i >= 0) ents.splice(i, 1);
        invite.index.delete(o.id);
      } else continue;
      invite.dedans.set(o.id, u);
    }
    u.dans = b; u.camp = b.camp; u.pv = o.pv; u.pvMax = o.pvMax; u.x = b.x; u.y = b.y; u.cible = null;
    l.push(u);
  }
  b.occupants = l;
}
// Invité, à chaque image (26 novembre 2026) : s accumulées vers le prochain versement d'un extracteur (fiche), déduites
// de l'heure du dernier versement reçue, comme majExtracteurs les tient chez l'hôte. Sans extracteur, ne fait rien.
function majExtracteursInvite(){
  for(const b of ents){
    if(b.mort || !b.def.extracteur) continue;
    b.revenuT = b.versementT == null ? 0 : Math.max(0, Math.min(EXTRACTEUR.periode, temps - b.versementT));
  }
}
// Invité, à chaque image (20 novembre 2026, galeries en ligne, lot 1) : ce que majGalerie tient chez l'hôte pour le
// rendu et la fiche, déduit de l'heure du cycle reçue : b.galT = temps − t0 borné à [0, durée du cycle], null hors
// cycle ; b.galN = nombre de missiles engagés.
function majGaleriesInvite(){
  for(const b of ents){
    if(b.mort || !b.gal) continue;
    const g = b.gal;
    // (Lot B, 22 novembre 2026 : b.galLourd, lu par le rendu, vrai pendant un cycle lourd, comme chez l'hôte.)
    if(g.t0 === null || b.enCours){ b.galT = null; b.galN = 0; if(b.galLourd) b.galLourd = false; continue; }
    b.galT = Math.max(0, Math.min(CYCLE_GALERIE.duree, temps - g.t0)); b.galN = g.n;
    if(g.cycleLourd === true) b.galLourd = true; else if(b.galLourd) b.galLourd = false;
  }
}
// Mort vue par l'invité (entité absente de l'instantané) : marquée morte pour que le rendu joue l'épave ou les
// décombres à l'image suivante, effets de mort posés localement, retrait au pas d'après.
function mourirInvite(e){
  e.mort = true; e.pv = 0;
  effetsDeMort(e);
  if(e.est === 'batiment') empreinteBatiment(e, false);
  invite.index.delete(e.id);
  invite.morts = true;
}
// Applique un instantané atteint par l'horloge d'affichage (les positions sont ensuite interpolées).
function appliquerInstantane(s){
  const E = invite.elim;
  for(const c of s.camps){
    const C = camps[c.camp]; if(!C) continue;
    C.reserves = c.reserves; C.points = c.points; C.ia = !!c.ia;
    // Élimination : suit le flux dans les deux sens (un instantané faux qui marquait un camp éliminé est démenti par
    // le suivant) ; sa durée de stabilité est comptée pour eliminationStable. Un camp absent de l'instantané garde
    // son état (l'hôte les met tous dans chaque instantané).
    if(c.elimine){
      if(!C.elimine){ C.elimine = true; C.elimineT = s.T; E.set(c.camp, {T0:s.T, T:s.T, n:0}); }
      const k = E.get(c.camp) || {T0:s.T, T:s.T, n:0};
      k.n++; k.T = Math.max(k.T, s.T); E.set(c.camp, k);
    } else if(C.elimine){ C.elimine = false; C.elimineT = null; E.delete(c.camp); }
    population[c.camp] = c.population;
    if(!C.recharges) C.recharges = {};
    for(const k in c.recharges) C.recharges[k] = c.recharges[k];
  }
  // Immeubles (29 novembre 2026, lot 4 en ligne) : occupants annoncés par les immeubles de cet instantané. Une unité
  // absente de l'instantané parce qu'elle y est entrée n'est pas morte : retirée sans effet de mort (plus bas).
  const occSnap = new Map();
  for(const r of s.batiments.values()) if(r.imm) for(const o of r.imm.occupants) if(!s.unites.has(o.id)) occSnap.set(o.id, r.id);
  for(let i = 0; i < ents.length; i++){
    const e = ents[i];
    if(e.mort) continue;
    if(!(e.est === 'unite' ? s.unites.has(e.id) : s.batiments.has(e.id))){ if(e.est === 'unite' && occSnap.has(e.id)) continue; mourirInvite(e); }
  }
  // Un identifiant qui change de genre ou de type (impossible chez l'hôte, possible dans un message forgé) : l'ancienne
  // entité disparaît, la nouvelle est créée.
  for(const [id, r] of s.batiments){
    let b = invite.index.get(id);
    if(b && (b.est !== 'batiment' || b.type !== r.type)){ mourirInvite(b); b = null; }
    if(!b){ if(!aCle(BATIMENTS, r.type)) continue; b = creerBatimentInvite(r); }
    majBatimentInvite(b, r);
    if(b.def.immeuble) occupantsInvite(b, r, s);
  }
  // Occupant disparu sans redevenir une unité : il est mort. (1er décembre 2026, lot règles : le commentaire d'avant,
  // « n'arrive pas chez l'hôte », est devenu faux. Un camp éliminé voit ses occupants ressortir puis mourir dans le même
  // pas chez l'hôte : ils ne sont jamais vus dehors.) Comme mourirInvite : marqué mort, effets de mort au pied de
  // l'immeuble (u.x, u.y y sont déjà, voir occupantsInvite) ; il n'est ni dans ents ni dans l'index.
  for(const [id, u] of [...invite.dedans]) if(!occSnap.has(id) && !s.unites.has(id)){
    invite.dedans.delete(id);
    if(u.dans){ u.x = u.dans.x; u.y = u.dans.y; }
    u.dans = null; u.mort = true; u.pv = 0;
    effetsDeMort(u);
  }
  for(const [id, r] of s.unites){
    let u = invite.index.get(id);
    // Sortie d'un immeuble : le même objet revient dans ents (sans création ni effet), à sa nouvelle position.
    if(!u && invite.dedans.has(id)){
      u = invite.dedans.get(id); invite.dedans.delete(id);
      u.dans = null; u.x = r.x; u.y = r.y; u._ox = 0; u._oy = 0; u._ext = false;
      if(u.est === 'unite' && u.type === r.type){ ents.push(u); invite.index.set(id, u); } else u = null;
    }
    if(u && (u.est !== 'unite' || u.type !== r.type)){ mourirInvite(u); u = null; }
    if(!u){ if(!aCle(UNITES, r.type)) continue; u = creerUniteInvite(r); }
    majUniteInvite(u, r);
  }
  for(const p of s.projectiles) projectileDepuisReseau(p);
  for(const f of s.effets){ try { effetDepuisReseau(f); } catch(err){ console.warn('[Réseau] effet illisible :', err); } }
  if(selection.some(e => e.mort)) selectionner(selection.filter(e => !e.mort));
  invite.appliques++;
}
const lerpR = (a, b, f) => a + (b - a)*f;
const lerpAngleR = (a, b, f) => a + diffAngle(a, b)*f;
// Positions, angles et altitudes à l'instant d'affichage invite.Ta : interpolation entre l'instantané courant et
// le suivant ; sans suivant, prolongation bornée (RESEAU.extrapolationMax) à la vitesse des deux derniers.
function interpolerInvite(dt){
  const I = invite, s0 = I.courant, s1 = I.tampon.length ? I.tampon[0] : null, sp = I.precedent;
  if(!s0) return;
  const f = s1 ? Math.max(0, Math.min(1, (I.Ta - s0.T)/Math.max(1e-6, s1.T - s0.T))) : 0;
  const ext = !s1 && sp && s0.T > sp.T ? Math.min(I.Ta - s0.T, RESEAU.extrapolationMax) : 0;
  if(ext > 0) I.extrapolations++;
  const amort = Math.exp(-Math.max(0, dt)/RESEAU.lissage);
  for(const e of ents){
    if(e.mort) continue;
    if(e.est === 'batiment'){
      const a = s0.batiments.get(e.id); if(!a) continue;
      const b = s1 && s1.batiments.get(e.id);
      e.angleT = b ? lerpAngleR(a.angleT, b.angleT, f) : a.angleT;
      continue;
    }
    const a = s0.unites.get(e.id); if(!a) continue;
    const b = s1 && s1.unites.get(e.id);
    let x = a.x, y = a.y, an = a.angle, at = a.angleT, alt = a.alt, vit = a.vit, extra = false;
    if(b){
      if(Math.hypot(b.x - a.x, b.y - a.y) > RESEAU.ecartEnorme){ x = b.x; y = b.y; an = b.angle; at = b.angleT; alt = b.alt; vit = b.vit; }   // saut réel
      else {
        x = lerpR(a.x, b.x, f); y = lerpR(a.y, b.y, f); an = lerpAngleR(a.angle, b.angle, f); at = lerpAngleR(a.angleT, b.angleT, f);
        if(a.alt != null && b.alt != null) alt = lerpR(a.alt, b.alt, f);
        if(a.vit != null && b.vit != null) vit = lerpR(a.vit, b.vit, f);
      }
    } else if(ext > 0){
      const p = sp.unites.get(e.id);
      if(p && Math.hypot(a.x - p.x, a.y - p.y) <= RESEAU.ecartEnorme){
        const k = ext/(s0.T - sp.T);
        x = a.x + (a.x - p.x)*k; y = a.y + (a.y - p.y)*k;
        an = a.angle + diffAngle(p.angle, a.angle)*k; at = a.angleT + diffAngle(p.angleT, a.angleT)*k;
        if(a.alt != null && p.alt != null) alt = Math.max(0, a.alt + (a.alt - p.alt)*k);
        extra = true;
      }
    }
    // Fin d'une prolongation : l'écart avec la vraie position est résorbé en douceur (sauf s'il est énorme).
    if(e._ext && !extra){
      const ox = e.x - x, oy = e.y - y;
      if(Math.hypot(ox, oy) < RESEAU.ecartEnorme){ e._ox = ox; e._oy = oy; } else { e._ox = 0; e._oy = 0; }
    } else { e._ox *= amort; e._oy *= amort; if(Math.abs(e._ox) < 0.01) e._ox = 0; if(Math.abs(e._oy) < 0.01) e._oy = 0; }
    e._ext = extra;
    e.x = x + e._ox; e.y = y + e._oy; e.angle = an; e.angleT = at;
    if(alt != null) e.alt = alt;
    if(vit != null) e.vit = vit;
  }
}
// Un pas de l'invité (à la place de miseAJour) : horloge d'affichage recalée sans saut, instantanés atteints
// appliqués dans l'ordre, interpolation, projectiles et effets avancés localement, fin de partie évaluée.
function avancerInvite(dt){
  const I = invite, t = I.tampon;
  if(I.morts){   // morts montrées à l'image précédente : retirées maintenant (même règle que miseAJour)
    I.morts = false;
    compacter(ents, entiteVivante);
    if(selection.some(e => e.mort)) selectionner(selection.filter(e => !e.mort));
  }
  const der = t.length ? t[t.length - 1] : I.courant;
  if(!der) return;
  const maintenant = performance.now()/1000;
  const cible = Math.min(der.T + (maintenant - der.recu), der.T + RESEAU.extrapolationMax + RESEAU.retard) - RESEAU.retard;
  let pas = 0;
  if(!I.init){ I.Ta = Math.max(t.length ? t[0].T : der.T, cible); I.init = true; }
  else if(!I.pause){
    const ecart = cible - I.Ta;
    if(ecart > 1.5){ pas = ecart; I.Ta = cible; I.recalages++; }        // très en retard (onglet caché…) : recalage franc
    else { pas = Math.max(0, dt*(1 + Math.max(-0.3, Math.min(0.3, ecart*2)))); I.Ta += pas; }   // monotone : jamais de retour en arrière
  }
  // En pause : l'horloge d'affichage rejoint le dernier instantané reçu (l'état arrêté de l'hôte), au lieu de rester
  // figée un retard d'affichage avant lui (défaut 3 du troisième tour). Toujours en avant : jamais de retour.
  else I.Ta = Math.max(I.Ta, der.T);
  I.Ta = Math.min(I.Ta, der.T + RESEAU.extrapolationMax);
  temps = I.Ta;
  while(t.length && t[0].T <= I.Ta){
    const s = t.shift();
    appliquerInstantane(s);
    I.precedent = I.courant; I.courant = s;
  }
  interpolerInvite(dt);
  majGaleriesInvite();   // galeries de tir (20 novembre 2026) : sans galerie, ne fait rien
  majExtracteursInvite();   // extracteurs (26 novembre 2026) : sans extracteur, ne fait rien
  viderInterceptionsInvite();   // défense antimissile : sans événement reçu, ne fait rien
  // Projectiles et effets : vie locale (comme miseAJour), impact posé par l'invité lui-même.
  const P = projectiles;
  for(let i = 0; i < P.length; i++){
    const p = P[i];
    p.t += pas;
    if(p.cible) guiderProjectile(p, pas);
    if(p.t >= p.duree){ p.fini = true; effetsImpact(p); }
  }
  compacter(projectiles, projectileEnVol);
  for(let i = 0; i < effets.length; i++) effets[i].vie -= pas;
  compacter(effets, effetVivant);
  I.verifT -= pas;
  if(I.verifT <= 0){ I.verifT = 1; if(!partieFinie && !MISSION) verifierFin(); }
}
// Événements fiables reçus de l'hôte.
// Valeurs contrôlées ici aussi (défaut S1) : texte posé par textContent (message), genre en liste blanche,
// coordonnées bornées à la carte, quantités de minerai bornées à la capacité du champ.
function recevoirEvenementInvite(ev){
  if(!ev || typeof ev !== 'object') return;
  switch(ev.t){
    case 'message': if(ev.camp === campLocal() && typeof ev.texte === 'string') message(ev.texte.slice(0, 200), ev.genre === 'alerte' || ev.genre === 'succes' ? ev.genre : 'info'); break;
    case 'alerte': if(ev.camp === campLocal()) alertes[ev.camp] = {t:temps, x:bornerNb(ev.x, 0, LARG, LARG/2), y:bornerNb(ev.y, 0, HAUT, HAUT/2)}; break;
    // Pause : appliquée tout de suite (l'instantané de l'hôte en pause peut se perdre), mais l'instantané suivant fait
    // foi (recevoirInstantane) : un faux événement ne tient pas plus d'un dixième de seconde si l'hôte joue.
    case 'pause': majPauseInvite(ev.oui === true); break;
    case 'minerai': if(Array.isArray(ev.r) && ev.r.length <= noeuds.length) ev.r.forEach((v, i) => { const n = noeuds[i]; if(n && estNombre(v)) n.reste = Math.max(0, Math.min(n.max || v, v)); }); break;
    case 'bilan': recevoirBilan(ev); break;
    case 'interception': recevoirInterceptionInvite(ev); break;   // défense antimissile en ligne (20 novembre 2026)
  }
}
// ---------- Défense antimissile chez l'invité (20 novembre 2026, cahier § 6) ----------
// Événement « interception » de l'hôte : seul celui du camp local est pris ; tout est contrôlé (8 propositions et
// 8 résultats au plus, clé « id@heure », camps connus, nombres finis bornés, reponse null/vrai/faux). Il est appliqué
// quand l'affichage de l'invité atteint son heure (T), pour que la fenêtre suive ce qui se voit. Limite acceptée
// (L1) : l'événement est diffusé à tous, non chiffré ; la réponse d'un défenseur est lisible par un navigateur modifié.
const RE_CLE_INTERCEPTION = /^\d{1,5}@[0-9.e+-]{1,26}$/;
function interceptionRecue(ev){
  if(!ev || ev.camp !== campLocal() || !aCle(camps, ev.camp)) return null;
  const P = Array.isArray(ev.propositions) ? ev.propositions : null, R = Array.isArray(ev.resultats) ? ev.resultats : null;
  if(!P || !R || P.length > MAX_INTERCEPTIONS_RESEAU || R.length > MAX_INTERCEPTIONS_RESEAU) return null;
  const campOk = c => CAMPS_JOUEURS.includes(c) && aCle(camps, c);
  const t = v => estNombre(v) ? bornerNb(v, 0, 1e7, 0) : null;
  const e15 = v => entierEntre(v, 0, 15);
  const propositions = {}, resultats = {};
  for(const p of P){
    if(!p || typeof p.cle !== 'string' || !RE_CLE_INTERCEPTION.test(p.cle) || !entierEntre(p.galerie, 1, 65535) || !campOk(p.tireur)) return null;
    if(t(p.t0) === null || t(p.depart) === null || !e15(p.n) || !(p.reponse === null || p.reponse === true || p.reponse === false)) return null;
    // (Lot B, 22 novembre 2026 : lourd, booléen strict ; la batterie concernée s'en déduit, comme chez l'hôte.)
    if(typeof p.lourd !== 'boolean' || (p.lourd && p.n !== 1)) return null;
    propositions[p.cle] = {cle:p.cle, camp:ev.camp, galerie:p.galerie, tireur:p.tireur, gx:bornerNb(p.gx, 0, LARG, 0), gy:bornerNb(p.gy, 0, HAUT, 0),
      t0:t(p.t0), depart:t(p.depart), n:p.n, reponse:p.reponse, lourd:p.lourd, genre:p.lourd ? 'zenith' : 'parasol'};
  }
  const compteurs = ['n', 'missiles', 'horsZone', 'sansMunition', 'tires', 'rencontres', 'abattus', 'parAllie'];
  for(const r of R){
    if(!r || typeof r.cle !== 'string' || !RE_CLE_INTERCEPTION.test(r.cle) || !entierEntre(r.galerie, 1, 65535) || !campOk(r.tireur)) return null;
    if(!compteurs.every(k => e15(r[k]))) return null;
    if(!(r.impactT === null || estNombre(r.impactT)) || !(r.t === null || estNombre(r.t))) return null;
    // (Lot B : genre dans la liste blanche des batteries, lourd booléen strict, et d'accord entre eux.)
    if(!GENRES_BATTERIES.includes(r.genre) || typeof r.lourd !== 'boolean' || r.lourd !== (r.genre === 'zenith')) return null;
    const x = {cle:r.cle, galerie:r.galerie, tireur:r.tireur, impactT:t(r.impactT), t:t(r.t), genre:r.genre, lourd:r.lourd};
    for(const k of compteurs) x[k] = r[k];
    resultats[r.cle] = x;
  }
  return {T:estNombre(ev.T) ? ev.T : 0, propositions, resultats};
}
function recevoirInterceptionInvite(ev){
  const d = interceptionRecue(ev); if(!d) return;
  const L = invite.interceptions;
  L.push(d); while(L.length > RESEAU.interceptionsMax) L.shift();
  viderInterceptionsInvite();
}
// Applique, dans l'ordre, les événements dont l'heure est atteinte par l'affichage (tous, tant qu'il n'a pas commencé).
function viderInterceptionsInvite(){
  const L = invite.interceptions;
  while(L.length && (!invite.init || L[0].T <= invite.Ta + 1e-6)) appliquerInterceptionInvite(L.shift());
}
// Remplace l'état d'interception du camp local. Une réponse du joueur pas encore confirmée par l'hôte (2 s au plus)
// est gardée ; dès que l'hôte dit la même chose, elle est oubliée.
function appliquerInterceptionInvite(d){
  const C = camps[campLocal()]; if(!C) return;
  const loc = invite.reponsesLocales, maintenant = performance.now();
  for(const cle in loc){
    const p = d.propositions[cle], l = loc[cle];
    if(!p || p.reponse === l.oui || maintenant - l.t > 2000) delete loc[cle];
    else p.reponse = l.oui;
  }
  C.interception = {propositions:d.propositions, resultats:d.resultats};
}
// Bilan de fin envoyé par l'hôte (défaut R8) : statistiques de chaque camp, entiers bornés ; l'écran de fin de
// l'invité est refait avec les siennes.
function recevoirBilan(ev){
  if(!ev.stats || typeof ev.stats !== 'object') return;
  const st = {};
  for(const id of CAMPS_JOUEURS){
    const v = aCle(ev.stats, id) ? ev.stats[id] : null;
    if(v && typeof v === 'object') st[id] = {produites:entierEntre(v.produites, 0, 1e6) ? v.produites : 0, perdues:entierEntre(v.perdues, 0, 1e6) ? v.perdues : 0,
      detruites:entierEntre(v.detruites, 0, 1e6) ? v.detruites : 0};
  }
  enLigne.bilan = {stats:st, temps:bornerNb(ev.temps, 0, 1e7, null)};
  if(enLigne.issueFin) rendreFinEnLigne();
}
function brancherInvite(salon){
  salonInvite = salon;
  const G = mondes ? mondes.invite : null;
  salon.on('etat', s => recevoirInstantane(s));
  salon.on('evenement', ev => dansMonde(G, () => recevoirEvenementInvite(ev)));
}
// Ordre du joueur local d'un invité (executerOrdre le détourne ici) : rien n'est appliqué localement, l'ordre
// part chez l'hôte ; le retour visuel (marques au sol) est calculé tout de suite, sur l'état affiché.
function envoyerOrdreInvite(camp, ordre){
  if(camp !== campLocal()) return {ok:false, motif:'Ordre refusé.', code:'reserve'};
  if(!ordre || typeof ordre !== 'object' || Array.isArray(ordre)) return {ok:false, motif:'Ordre illisible.', code:'invalide'};
  if(ordre.type === 'pause') return ordre.oui === undefined ? {ok:false, motif:'Seul l’hôte peut mettre la partie en pause.', code:'reserve', genre:'alerte'}
    : {ok:false, motif:'Pause réservée à l’hôte.', code:'reserve'};
  if(ordre.type === 'abandon'){ try { if(salonInvite) salonInvite.quitter(); } catch(err){} oublierSiegeInvite(); location.href = location.pathname + adresseSansSalon(); return {ok:true}; }
  if(ordre.type === 'alliance' || ordre.type === 'proposerTreve') return {ok:false, motif:'Réservé à l’hôte.', code:'reserve'};
  // Galeries de tir (novembre 2026) : sans le réglage de l'hôte, ces ordres sont refusés ici, en bloc.
  // Défense antimissile (19 novembre 2026) : même chose.
  // (20 novembre 2026, galeries en ligne : réglage coché, ces quatre ordres sont contrôlés sur l'état affiché par le
  // même validerOrdre que le solo, refus dit tout de suite, puis envoyés ; l'hôte les valide de nouveau.)
  // Lanceur de satellites (décembre 2026) : contrôlé ici sur l'état affiché (refus dit tout de suite), puis envoyé ;
  // l'hôte le valide de nouveau.
  if(ordre.type === 'lancerSatellite'){
    let v;
    try { v = validerOrdre(camp, ordre); } catch(err){ v = {motif:'Ordre illisible.', code:'invalide'}; }
    if(v.motif) return {ok:false, motif:v.motif, code:v.code, genre:v.genre};
  }
  let reponseLocale = null;
  // (22 novembre 2026, lot B en ligne : fabriquerMissileLourd de même, contrôlé par empechementFabricationLourd.)
  if(ordre.type === 'fabriquerMissileLourd' || ordre.type === 'fabriquerMissile' || ordre.type === 'tirGalerie' || ordre.type === 'fabriquerMunition' || ordre.type === 'repondreInterception'){
    if(!galeriesActives()) return {ok:false, motif:MOTIF_SANS_GALERIES, code:'galerie', genre:'info'};
    let v;
    try { v = validerOrdre(camp, ordre); } catch(err){ v = {motif:'Ordre illisible.', code:'invalide'}; }
    if(v.motif) return {ok:false, motif:v.motif, code:v.code, genre:v.genre};
    // Réponse d'interception : la proposition visée (celle en cours sans clé), notée localement après l'envoi.
    if(ordre.type === 'repondreInterception'){
      const E = camps[camp].interception;
      reponseLocale = typeof ordre.cle === 'string' ? E.propositions[ordre.cle] : propositionOuverte(camp);
    }
  }
  // Refus que l'hôte rendrait sans genre (muets) mais lisibles dans l'état reçu (défaut 5 du troisième tour) : rendus
  // ici, comme en solo (ok:false, mêmes motifs), au lieu d'un « ok » sans effet. Le camp éliminé est dit au joueur.
  const C = camps[camp];
  if(C && C.elimine) return {ok:false, motif:'Votre camp est éliminé : vous êtes spectateur.', code:'elimine', genre:'info'};
  // Capture d'un extracteur (26 novembre 2026, grande carte en ligne) : contrôlée sur l'état affiché par le même
  // validerOrdre que le solo (ouvriers du camp, extracteur neutre ou ennemi), refus dit tout de suite ; l'hôte la
  // valide de nouveau sur son propre état.
  // (Immeubles, 29 novembre 2026, lot 4 en ligne : « occuper » et « sortir » de même.)
  if(ordre.type === 'capturer' || ordre.type === 'occuper' || ordre.type === 'sortir'){
    let v;
    try { v = validerOrdre(camp, ordre); } catch(err){ v = {motif:'Ordre illisible.', code:'invalide'}; }
    if(v.motif) return {ok:false, motif:v.motif, code:v.code, genre:v.genre};
  }
  if(ordre.type === 'pouvoir' && C && typeof ordre.cle === 'string'){
    const P = (POUVOIRS[C.faction] || []).find(p => p.cle === ordre.cle);
    if(P && pouvoirsActifs[camp]){
      if(!(C.points >= P.cout)) return {ok:false, motif:'Points de commandement insuffisants.', code:'points'};
      if(C.recharges && (C.recharges[ordre.cle] || 0) > 0) return {ok:false, motif:'Pouvoir en recharge.', code:'recharge'};
    }
  }
  const m = ordreVersReseau(ordre);
  if(!m) return {ok:false, motif:'Ordre illisible.', code:'invalide'};
  const s = salonInvite ? salonInvite.envoyerOrdre(m) : 0;
  if(!s) return {ok:false, motif:'Trop d’ordres à la fois : ordre non envoyé.', code:'debit', genre:'alerte'};
  // Défense en ligne (cahier § 6) : la réponse est notée tout de suite (affichage), puis confirmée ou corrigée par
  // l'événement « interception » suivant de l'hôte (voir appliquerInterceptionInvite).
  if(reponseLocale){
    reponseLocale.reponse = ordre.oui === true;
    invite.reponsesLocales[reponseLocale.cle] = {oui:ordre.oui === true, t:performance.now()};
  }
  const retour = retourOrdreLocal(ordre);
  return retour ? {ok:true, envoye:s, retour} : {ok:true, envoye:s};
}
// Marques au sol d'un ordre de l'invité, mêmes couleurs que celles de appliquerOrdre (approximation sur l'état
// affiché : l'hôte décide de l'effet réel).
function retourOrdreLocal(o){
  const m = (x, y, couleur) => [{x, y, couleur}];
  const ent = id => typeof id === 'number' ? invite.index.get(id) || null : null;
  if(o.type === 'ralliement') return m(o.x, o.y, '#7dff8a');
  if(o.type === 'attaqueDeplacement') return m(o.x, o.y, '#ff6b4a');
  if(o.type !== 'droit') return null;
  const mes = (Array.isArray(o.ids) ? o.ids : []).map(ent).filter(Boolean);
  if(!mes.some(e => e.est === 'unite')) return m(o.x, o.y, '#7dff8a');
  const cible = o.cibleId === undefined ? entiteSous(o.x, o.y, connueLocale) : ent(o.cibleId);
  if(cible && hostile(campLocal(), cible.camp) && connueLocale(cible)) return m(cible.x, cible.y, '#ff6b4a');   // (brouillard : jamais sur un ennemi inconnu)
  const n = noeuds.find(k => k.reste > 0 && Math.hypot(k.x - o.x, k.y - o.y) < k.rayon + 10);
  if(n && mes.some(e => e.def.collecteur)) return m(n.x, n.y, '#5fc3e4');
  return m(o.x, o.y, '#7dff8a');
}
// Monde d'un invité : camps connus par la description de la partie (faction, équipe, couleur), rien d'autre ;
// tout le reste arrivera par les instantanés.
function preparerMondeInvite(listeCamps, campId){
  camps = {};
  // Couleur toujours locale (jamais reprise du réseau : elle finit dans un attribut style, défaut S1).
  for(const k of listeCamps) camps[k.id] = {id:k.id, faction:k.faction, equipe:k.equipe, couleur:couleurDuCamp(k.id), ia:!!k.ia,
    elimine:false, elimineT:null, emplacement:k.emplacement != null ? k.emplacement : null, reserves:0, points:0, recharges:{}};
  camps.N = {id:'N', faction:'neutre', reserves:0, points:0, recharges:{}};
  camps.X = {id:'X', faction:'aliens', reserves:0, points:0, recharges:{}};
  ents = []; projectiles = []; effets = []; evenements = []; selection = []; groupes = {}; mode = null;
  temps = 0; enPause = false; partieFinie = false; statsCamps = {}; issuePartie = null;
  population = {J:0, I:0, K:0, L:0, N:0, X:0};
  for(const id of CAMPS_JOUEURS) population[id] = 0;   // (26 novembre 2026 : M, O, P, Q aussi)
  for(const k in alertes) delete alertes[k];
  popMax = POP_PAR_CAMPS[listeCamps.length] || 60;
  campJoueur = campId; roleMonde = 'invite'; journalReseau = null;
  reinitialiserBrouillard();   // brouillard de guerre : la mémoire de l'invité repart de zéro
  reinitialiserInvite();
}

// ---------- Deux mondes dans une page (mode ?echo) ----------
function nouveauMonde(role){ return {role, muet:false, grille:new Uint8Array(grille.length), alertes:{}}; }
function sauverMonde(m){
  if(!m) return;
  Object.assign(m, {ents, projectiles, effets, evenements, camps, temps, prochainId, campJoueur, selection, groupes, mode, enPause, partieFinie,
    population, noeuds, statsCamps, issuePartie, journal:journalReseau, alertes:Object.assign({}, alertes), memoireVue, brouillardT});
  m.grille.set(grille);
}
function chargerMonde(m){
  ents = m.ents; projectiles = m.projectiles; effets = m.effets; evenements = m.evenements; camps = m.camps; temps = m.temps;
  prochainId = m.prochainId; campJoueur = m.campJoueur; selection = m.selection; groupes = m.groupes; mode = m.mode;
  enPause = m.enPause; partieFinie = m.partieFinie; population = m.population; noeuds = m.noeuds; statsCamps = m.statsCamps;
  issuePartie = m.issuePartie; journalReseau = m.journal;
  memoireVue = m.memoireVue || {}; brouillardT = m.brouillardT || 0;   // brouillard de guerre : une mémoire par monde
  grille.set(m.grille);
  for(const k in alertes) delete alertes[k];
  Object.assign(alertes, m.alertes);
  roleMonde = m.role; mondeMuet = m.muet; mondeCourant = m;
}
// Exécute fn dans le monde m (sans effet hors du mode ?echo, ou si m est déjà chargé).
function dansMonde(m, fn){
  if(!m || m === mondeCourant) return fn();
  const avant = mondeCourant;
  sauverMonde(avant); chargerMonde(m);
  try { return fn(); }
  finally { sauverMonde(m); chargerMonde(avant); }
}
// Un pas du mode ?echo : l'hôte simule (monde muet) et envoie ; l'invité, monde chargé par défaut, avance.
function pasEcho(dt){
  dansMonde(mondes.hote, () => {
    if(!enPause && !partieFinie) miseAJour(dt);
    ticHote();
    if(echo.apresPasHote) echo.apresPasHote();
  });
  avancerInvite(dt);
  if(echo.apresPasInvite) echo.apresPasInvite(dt);
}
function boucleReseau(dt, brut, ts){
  if(modeReseau === 'echo'){
    if(!echo.pret) return;
    if(!echo.piloteExterne) pasEcho(dt);   // pilote externe (outil de mesure) : il avance lui-même ; on ne fait que dessiner
  } else if(modeReseau === 'hote') avancerHote(performance.now());   // simulation à l'horloge réelle (section 11 quater)
  else if(modeReseau === 'invite') pasInvite(dt);
  enLigne.rafT = performance.now();
  deplacerCamera(Math.min(0.05, brut));
  dessiner(roleMonde === 'invite' ? (invite.pause ? 0 : dt) : (enPause || partieFinie ? 0 : dt));
  if(interfaceAJour || ts - interfaceT >= 100 || ts < interfaceT){
    interfaceAJour = false; interfaceT = ts;
    majBarre(); majPanneau(); majFabrique();
    majFenetreDefense();   // défense antimissile en ligne (20 novembre 2026) : hôte et invité ; sans proposition, n'écrit rien
    if(modeReseau !== 'echo') majEtatReseau();
  }
}
// reseau.js est inclus d'office par front-de-sel.html (sans effet au chargement : ni connexion, ni Worker, ni
// bibliothèque MQTT, qui n'est téléchargée qu'à l'ouverture d'un salon ou à l'arrivée). Cette fonction ne sert que
// de secours, pour une page qui ne l'inclurait pas (outils d'essai).
function chargerScriptReseau(){
  if(window.Reseau) return Promise.resolve();
  return new Promise((ok, ko) => {
    const s = document.createElement('script');
    s.src = 'reseau.js' + (VERSION_FICHIERS ? '?v=' + encodeURIComponent(VERSION_FICHIERS) : '');
    s.onload = () => window.Reseau ? ok() : ko(new Error('reseau.js chargé sans window.Reseau'));
    s.onerror = () => ko(new Error('reseau.js introuvable'));
    document.head.appendChild(s);
  });
}
// Mode d'essai ?echo (aucun serveur) : l'hôte et un invité fictif dans la même page, reliés par la boucle locale de
// reseau.js (codec complet, retard et pertes réglables : &retard=150&gigue=30&perte=5, en ms et en %). L'hôte tient
// J (confié à l'ordinateur), l'invité I ; K et L (si la carte a 4 emplacements, &camps=4) sont des ordinateurs.
// L'écran montre la vue de l'invité : on joue I à la souris, ses ordres partent chez l'hôte.
async function lancerEcho(params){
  // Une carte hors ligne ne passe pas par le codec du jeu en ligne : pas de mode ?echo. (26 novembre 2026 : la grande
  // carte n'en est plus une ; ?echo&carte=couronneVarenne&camps=8 y joue à huit camps.)
  if(carteHorsLigne(CARTE)){ echo.pret = false; echo.erreur = 'Cette carte ne se joue pas en ligne.'; console.warn('[Echo] ' + echo.erreur); el('menu').classList.remove('cache'); afficherEscarmouche(); return; }
  modeReseau = 'echo'; echo.pret = false; echo.erreur = null;
  // ?echo&galeries=1 : galeries de tir dans les deux mondes (20 novembre 2026, outil d'essai) ; sans lui, réglage décoché.
  galeriesEnLigne = params.get('galeries') === '1';
  window.enregistrerVictoire = () => {};
  try {
    await chargerScriptReseau();
    declarerTypesReseau();
    const n = (k, d) => { const v = parseFloat(params.get(k)); return isFinite(v) && v >= 0 ? v : d; };
    echo.bus = Reseau.simuler({retard:n('retard', 150), gigue:n('gigue', 30), perte:Math.min(1, n('perte', 5)/100)});
    let nb = Math.min(emplacementsCarte(CARTE).length, params.get('camps') === '2' ? 2 : 4) >= 4 ? 4 : 2;
    // Grande carte (26 novembre 2026) : &camps=5 à 8 ajoute des ordinateurs M, O, P, Q (équipes E à H, factions
    // alternées) ; sans ce paramètre, quatre camps comme ailleurs. Les autres cartes ne changent pas.
    const nv = parseInt(params.get('camps'), 10), maxEcho = campsMaxEnLigne(CARTE);
    if(maxEcho > 4 && nv > 4) nb = Math.min(maxEcho, nv);
    let config = [{id:'J', faction:'halden', equipe:'A', ia:false}, {id:'I', faction:'karsk', equipe:'B', ia:false}];
    if(nb >= 4) config.push({id:'K', faction:'karsk', equipe:'C', ia:true}, {id:'L', faction:'halden', equipe:'D', ia:true});
    for(let i = 4; i < nb; i++) config.push({id:CAMPS_JOUEURS[i], faction:i % 2 ? 'karsk' : 'halden', equipe:EQUIPES_SOLO[i], ia:true});
    surprise.demandee = false;   // mode Surprises désactivé en multijoueur
    if(echo.reprise){
      // Reprise d'une partie sauvegardée (2 décembre 2026, outil d'essai : testerSauvegardeEnLigne) : le monde de l'hôte
      // part de la sauvegarde, comme demarrerHote ; l'invité (I) est le seul camp tenu par un joueur.
      mondes = null; mondeCourant = null; roleMonde = 'hote'; mondeMuet = false;
      const r = Sauvegarde.poserReprise(echo.reprise, {campLocal:'J', tenus:['I']});
      Sauvegarde.entrerDansPartie(r, {enLigne:true});
      config = campsEnJeu().map(id => ({id, faction:camps[id].faction, equipe:camps[id].equipe, ia:camps[id].ia}));
    } else {
      demarrer('halden', config);
      confierCampAOrdinateur('J', difficulte);
      camps.I.ia = false;
    }
    mondes = {hote:nouveauMonde('hote'), invite:nouveauMonde('invite')};
    mondes.hote.muet = true;
    mondeCourant = mondes.hote; roleMonde = 'hote';
    sauverMonde(mondes.hote);
    // Monde de l'invité : grille de la carte sans les bâtiments, champs de minerai pleins, camps publics.
    const publics = config.map(k => ({id:k.id, faction:camps[k.id].faction, equipe:camps[k.id].equipe, couleur:camps[k.id].couleur, ia:camps[k.id].ia, emplacement:camps[k.id].emplacement}));
    for(const e of ents) if(e.est === 'batiment') empreinteBatiment(e, false);
    noeuds = noeuds.map(k => Object.assign({}, k));
    preparerMondeInvite(publics, 'I');
    mondes.invite.role = 'invite';
    sauverMonde(mondes.invite); chargerMonde(mondes.invite);
    // Salon dans la boucle locale.
    const emplacements = config.map((k, i) => ({camp:k.id, equipe:i + 1, type:k.id === 'J' || k.id === 'I' ? 'humain' : 'ordinateur', faction:k.faction}));
    const hote = await Reseau.creerSalon({versionJeu:VERSION_FICHIERS, carte:CARTE.id, emplacements, siegeHote:0, pseudonyme:'Hôte', placesLibres:'ordinateur'});
    const inv = await Reseau.rejoindre(hote.code, 'Invité', {versionJeu:VERSION_FICHIERS, memoriser:false});
    echo.salonHote = hote; echo.salonInvite = inv;
    brancherHote(hote); brancherInvite(inv);
    const lance = hote.lancer(Object.assign({carte:CARTE.id, camps:publics}, reglagesSalon()), {forcer:true});   // (?reserves= et ?collecte= valent aussi ici)
    if(!lance || !lance.ok) throw new Error('lancement refusé : ' + JSON.stringify(lance));
    if(inv.camp && inv.camp !== 'I') console.warn('[Echo] siège de l’invité inattendu :', inv.camp);
    definirCampLocal('I');
    const base = basesCarte.I;
    if(base) centrerSur((base.c + 1.5)*TUILE, (base.r + 1.5)*TUILE + 120);
    preparerRenduPartie();
    dansMonde(mondes.hote, () => ticHote(true));
    echo.pret = true;
    message('Mode d’essai ?echo : vous jouez l’invité (camp rouge) ; l’hôte simule dans la même page.', 'succes');
  } catch(err){
    echo.erreur = String(err && err.message || err);
    console.warn('[Echo] impossible de lancer le mode d’essai :', err);
    message('Mode ?echo impossible : ' + echo.erreur, 'alerte');
  }
}

// =====================================================================
//  11 quater. MULTIJOUEUR EN LIGNE : salon, partie à travers le serveur MQTT, cas limites (étapes 6 à 8)
// =====================================================================
// Rien de cette section ne tourne en solo : la bibliothèque MQTT n'est chargée (par reseau.js) qu'au clic sur
// « Ouvrir le salon » ou « Rejoindre », et modeReseau reste null tant qu'aucune partie en ligne n'a commencé.
// Décisions de la première version : 2 à 4 humains en escarmouche ; places libres tenues par l'ordinateur ou
// fermées ; campagnes et mode Surprises en solo seulement ; seul l'hôte met en pause ; un invité parti garde son
// siège 120 s (camp immobile ; 60 s avant ?v=33) puis son camp est confié à l'ordinateur ; si l'hôte part, la partie se termine pour
// tous ; un joueur éliminé reste spectateur ; fin de partie par équipe. Messages signés par reseau.js depuis ?v=28
// (clé tirée du code du salon, puis clé propre à chaque siège), mais pas chiffrés ; jeton par siège, limite d'ordres
// (reseau.js) et validation stricte de chaque ordre chez l'hôte (validerOrdre). Un joueur qui a le code peut encore
// forger ce que l'hôte diffuse (limite L3, NOTES-CONCEPTION.md) : chez l'invité, une élimination lue dans le flux ne
// donne que l'état « spectateur » (après une seconde, eliminationStable) ; l'écran de fin, définitif, attend la fin
// confirmée par reseau.js (message privé de l'hôte, eliminationsSures). Seul un
// pseudonyme libre circule (16 caractères au plus, publié en clair sur le serveur).
if(el('ecranSalon') && !ECRANS.includes('ecranSalon')) ECRANS.push('ecranSalon');
const pseudosEnLigne = {};   // camp -> pseudonyme (bandeau des camps), vide en solo
const enLigne = {vue:null, salon:null, config:null, erreur:'', info:'', occupe:false, finMontree:false, spectateur:false,
  finGlobale:false, finGlobaleT:0, suspendu:false, injoignable:false, deconnecte:false, arret:null, pasT:0, rafT:0, cacheT:0, titre:''};
// Pseudonyme proposé la fois suivante (décision du propriétaire, défaut R1) : localStorage, clé frontDeSel.pseudo,
// hors du préfixe frontDeSel.reseau.<code> que reseau.js purge. La mémoire du siège (identifiant et jeton, par code
// de salon, 3 heures au plus) est tenue par reseau.js lui-même (Reseau.memoire).
const CLE_PSEUDO = 'frontDeSel.pseudo';
function lirePseudo(){ try { const v = localStorage.getItem(CLE_PSEUDO); return v ? Reseau.nettoyerPseudo(v) : ''; } catch(err){ return ''; } }
function memoriserPseudo(v){ try { localStorage.setItem(CLE_PSEUDO, String(v).slice(0, 16)); } catch(err){} }
const memoireSiege = code => { try { return window.Reseau && Reseau.memoire ? Reseau.memoire(code) : null; } catch(err){ return null; } };
const opposeFaction = f => f === 'halden' ? 'karsk' : 'halden';
const nomFactionSalon = f => f === 'halden' ? 'Halden' : f === 'karsk' ? 'Karsk' : 'Aléatoire';
// Serveur indiqué dans l'adresse (&srv=h, m, e ou wss://…) ; sans lui, chaîne par défaut de reseau.js
// (HiveMQ, puis Mosquitto en secours).
function optionsServeur(){ const s = new URLSearchParams(location.search).get('srv'); return s ? {serveur:s} : {}; }
// Empreinte de la grille de la carte (rochers tirés par la graine) : l'invité la compare à celle de l'hôte.
function empreinteCarte(){
  let h = 2166136261;
  for(let i = 0; i < grille.length; i++){ h ^= grille[i]; h = Math.imul(h, 16777619); }
  return (CARTE ? CARTE.id : '?') + ':' + (h >>> 0).toString(36) + ':' + grille.length;
}
const PHRASE_SOLO = 'En ligne : escarmouche seulement. Les campagnes et le mode Surprises restent réservés au jeu en solo ' +
  '(leurs scènes, leurs dialogues et l’alliance contre les envahisseurs supposent un seul joueur).';
const PHRASE_LIMITES = 'Serveur public gratuit, sans garantie et sans chiffrement : n’indiquez qu’un pseudonyme. ' +
  'La partie tourne dans le navigateur de l’hôte, qui doit garder son onglet ouvert jusqu’à la fin.';
const MOTIFS_SALON = {pasAssezDeJoueurs:'Il faut au moins deux joueurs humains.', pasPrets:'Tous les joueurs ne sont pas prêts.',
  dejaLancee:'La partie est déjà lancée.', siegeOccupe:'Cette place vient d’être prise.', commencee:'La partie a commencé.',
  sansReponse:'L’hôte ne répond pas.', factionInvalide:'Camp refusé.', refuse:'Demande refusée par l’hôte.'};
function texteErreurReseau(err){
  if(!err) return 'Erreur inconnue.';
  if(err.motif === 'serveur'){
    const e = err.details && err.details.essais ? err.details.essais.map(x => x.url.replace(/^wss:\/\//, '').replace(/[:/].*$/, '')).join(', ') : '';
    return 'Aucun serveur n’est joignable' + (e ? ' (essayés : ' + e + ')' : '') + '. Vérifiez la connexion à Internet ; un pare-feu peut bloquer les WebSockets sécurisés.';
  }
  return err.message || String(err);
}
// Avancement de la connexion fourni par reseau.js (défauts R6, R7) : texte local (table Reseau.ETAPES), affiché à la
// place de « Connexion au serveur… » (chargement, connexion, nouvelle tentative, serveur de secours, recherche du salon).
function etapeConnexion(e){
  if(!e || typeof e.texte !== 'string' || !enLigne.occupe) return;
  // Recherche simultanée (HiveMQ et Mosquitto) : la phrase « Recherche du salon sur … » reste affichée ; les
  // connexions de chaque serveur, annoncées ensuite, la remplaceraient par un seul nom de serveur.
  if(e.etape === 'recherche' && enLigne.etapeTexte === '') enLigne.etapeRecherche = e.texte;
  else if(enLigne.etapeRecherche && (e.etape === 'connexion' || e.etape === 'bibliotheque')) return;
  enLigne.etapeTexte = e.texte.slice(0, 120);
  rendreSalon();
}

// ---------- Écran du salon ----------
function montrerSalon(vue){ enLigne.vue = vue; montrerEcran('ecranSalon'); el('sousTitre').textContent = 'EN LIGNE · CARTE : ' + (CARTE ? CARTE.nom : '').toUpperCase(); rendreSalon(); }
function configSalonDefaut(){
  const f = (configEcran || lireConfigCamps()).joueur.faction;
  // Grande carte en ligne (26 novembre 2026) : sept autres emplacements ; par défaut, chacun pour soi à huit, une place
  // de joueur et six ordinateurs aléatoires (équipes C à H). Ailleurs : comme avant.
  if(campsMaxEnLigne(CARTE) > 4) return {hote:{faction:f, equipe:'A'}, autres:Array.from({length:campsMaxEnLigne(CARTE) - 1},
    (_, i) => ({type:i === 0 ? 'humain' : 'aleatoire', equipe:EQUIPES_SOLO[i + 1]}))};
  return {hote:{faction:f, equipe:'A'}, autres:[{type:'humain', equipe:'B'}, {type:'ferme', equipe:'C'}, {type:'ferme', equipe:'D'}]};
}
const TYPES_EMPL_SALON = [['humain', 'Joueur (en attente)'], ['halden', 'Ordinateur Halden'], ['karsk', 'Ordinateur Karsk'], ['aleatoire', 'Ordinateur aléatoire'], ['ferme', 'Fermé']];
// Types proposés pour l'emplacement i des « autres » (0 = place 2) : à partir de la place 5 (grande carte), ordinateur
// ou fermé seulement (quatre joueurs humains au plus, hôte compris ; 26 novembre 2026).
function typesEmplSalon(i){
  // Reprise d'une sauvegarde (2 décembre 2026) : le camp garde sa faction ; seul change qui le tient (joueur ou ordinateur).
  const a = enLigne.reprise && enLigne.config ? enLigne.config.autres[i] : null;
  if(a && a.choix) return TYPES_EMPL_SALON.filter(t => a.choix.includes(t[0]));
  return i + 1 >= HUMAINS_MAX_EN_LIGNE ? TYPES_EMPL_SALON.filter(t => t[0] !== 'humain') : TYPES_EMPL_SALON;
}
// Configuration de l'écran -> emplacements de reseau.js ({camp, equipe 1-4, type, faction} ; équipes 1-8 et huit
// emplacements sur la grande carte, 26 novembre 2026). Une place humaine au-delà de la quatrième devient fermée.
function emplacementsSalon(cfg){
  const EQ = equipesEnLigne(CARTE);
  const r = [{camp:'J', equipe:EQ.indexOf(cfg.hote.equipe) + 1, type:'humain', faction:cfg.hote.faction}];
  cfg.autres.slice(0, campsMaxEnLigne(CARTE) - 1).forEach((a, i) => {
    const camp = CAMPS_JOUEURS[i + 1], equipe = EQ.indexOf(a.equipe) + 1;
    if(a.type === 'humain' && i + 1 >= HUMAINS_MAX_EN_LIGNE) r.push({camp, equipe, type:'ferme', faction:null});
    else if(a.type === 'humain') r.push({camp, equipe, type:'humain', faction:a.faction || opposeFaction(cfg.hote.faction)});   // a.faction : reprise d'une sauvegarde
    else if(a.type === 'ferme') r.push({camp, equipe, type:'ferme', faction:null});
    else r.push({camp, equipe, type:'ordinateur', faction:a.type});
  });
  return r;
}
function appliquerRaccourciSalon(cle){
  // (26 novembre 2026 : sur la grande carte, les raccourcis à huit en plus ; les emplacements absents d'un raccourci à
  // quatre sont fermés, comme sur l'écran hors ligne.)
  const R = raccourcisEcran().find(r => r[0] === cle); if(!R) return;
  const cfg = enLigne.config, eq = R[2];
  cfg.hote.equipe = eq[0];
  cfg.autres.forEach((a, i) => {
    const e = eq[i + 1];
    if(e == null){ if(!siegeOccupe(i + 1)) a.type = 'ferme'; }
    else { if(a.type === 'ferme') a.type = i === 0 ? 'humain' : 'aleatoire'; a.equipe = e; }
  });
  pousserConfigSalon(); rendreSalon();
}
function siegeOccupe(i){ const s = enLigne.salon && enLigne.salon.role === 'hote' ? enLigne.salon.listeSieges()[i] : null; return !!(s && s.id && !s.hote); }
// Salon ouvert : chaque changement de l'écran est publié (description du salon).
function pousserConfigSalon(){
  const S = enLigne.salon; if(!S || S.role !== 'hote' || S.etat !== 'ouvert') return;
  emplacementsSalon(enLigne.config).forEach((e, i) => {
    const act = S.listeSieges()[i];
    const champs = {equipe:e.equipe};
    if(!(act.id && !act.hote)){ champs.type = e.type; champs.faction = e.faction; }   // place occupée : le joueur garde son camp
    else if(act.hote) champs.faction = e.faction;
    S.modifierEmplacement(i, champs);
  });
}
function optionsEquipes(v, attr){ return `<select ${attr}>${equipesEnLigne(CARTE).map(e => `<option value="${e}"${e === v ? ' selected' : ''}>Équipe ${e}</option>`).join('')}</select>`; }
function etatSiegeTexte(s, moi){
  if(s.type === 'ferme') return {t:'fermé', c:''};
  if(s.type === 'ordinateur') return {t:'ordinateur', c:''};
  if(!s.pseudo && !s.id && !s.occupe) return {t:'place libre', c:''};
  const lat = s.rtt != null ? ' · ' + Math.round(s.rtt) + ' ms' : '';
  const pres = s.presence && s.presence !== 'la' ? ' · déconnecté' : s.enLigne === false ? ' · déconnecté' : '';
  if(s.hote) return {t:'hôte' + (moi ? ' (vous)' : ''), c:'pret'};
  return {t:(s.pret ? 'prêt' : 'pas encore prêt') + lat + pres + (moi ? ' (vous)' : ''), c:s.pret ? 'pret' : ''};
}
function rendreSalon(){
  const zone = el('ecranSalon'); if(!zone) return;
  const S = enLigne.salon, v = enLigne.vue;
  const pied = `<p class="probleme" id="salonErreur">${echapper(enLigne.erreur)}</p><p class="info">${echapper(enLigne.info)}</p>`;
  const notes = `<p class="note">${echapper(PHRASE_SOLO)}</p><p class="note">${echapper(PHRASE_LIMITES)}</p>`;
  if(v === 'heberger' && !S){
    const cfg = enLigne.config;
    // Reprise d'une sauvegarde (2 décembre 2026) : camps, équipes et réglages sont ceux de la sauvegarde (listes figées).
    const rep = enLigne.reprise, fige = rep ? ' disabled' : '';
    const lignes = [`<div class="empl"><span class="pastille" style="background:${COULEURS_CAMPS.J}"></span><b class="qui">Vous (hôte)</b>
      <select data-k="hfaction"${fige}><option value="halden"${cfg.hote.faction === 'halden' ? ' selected' : ''}>Halden</option><option value="karsk"${cfg.hote.faction === 'karsk' ? ' selected' : ''}>Karsk</option></select>
      ${optionsEquipes(cfg.hote.equipe, 'data-k="hequipe"' + fige)}</div>`];
    cfg.autres.forEach((a, i) => lignes.push(`<div class="empl${a.type === 'ferme' ? ' ferme' : ''}"><span class="pastille" style="background:${a.type === 'ferme' ? 'transparent' : COULEURS_CAMPS[CAMPS_JOUEURS[i + 1]]}"></span>
      <b class="qui">Place ${i + 2}${a.ancien ? ' <span class="note">(avant : ' + echapper(a.ancien) + ')</span>' : ''}</b><select data-i="${i}" data-k="type">${typesEmplSalon(i).map(([t, n]) => `<option value="${t}"${t === a.type ? ' selected' : ''}>${n}</option>`).join('')}</select>
      ${optionsEquipes(a.equipe, `data-i="${i}" data-k="equipe"${a.type === 'ferme' || rep ? ' disabled' : ''}`)}</div>`));
    zone.innerHTML = `<h2>${rep ? 'Reprendre une partie sauvegardée, en ligne' : 'Héberger une partie'}</h2>
      ${rep ? `<p class="note" id="salonReprise">${echapper(texteRepriseSalon())}</p>` : ''}
      <p class="note">Carte : <b>${echapper(CARTE.nom)}</b>${rep ? '' : ' (pour en changer, revenez à l’écran précédent)'}. Les ordinateurs jouent en difficulté
      <select id="salonDiff"${fige}>${Object.keys(DIFFICULTES).map(d => `<option value="${d}"${d === difficulte ? ' selected' : ''}>${{facile:'Facile', normal:'Normale', difficile:'Difficile', ultra:'Ultra'}[d] || d}</option>`).join('')}</select>.</p>
      ${rep ? '' : caseGaleriesSalon() + caseBrouillardSalon() + reglagesSalonHtml()}
      <label class="champ">Votre pseudonyme<input type="text" id="salonPseudo" maxlength="16" value="${echapper(lirePseudo())}" placeholder="Hôte" autocomplete="off"></label>
      <div class="raccourcis" id="salonRacc"></div><div class="emplacements">${lignes.join('')}</div>
      <p class="note">${rep ? '« Joueur (en attente) » : une place pour l’ami qui tenait ce camp. Une place de joueur restée vide au lancement est tenue par l’ordinateur.' : '« Joueur (en attente) » : une place pour un ami, qui choisira Halden ou Karsk. Une place de joueur restée vide au lancement est fermée.'}</p>
      ${notes}<div class="boutons"><button class="grand principal" id="bOuvrirSalon" type="button"${enLigne.occupe ? ' disabled' : ''}>${enLigne.occupe ? echapper(enLigne.etapeTexte || 'Connexion au serveur…') : 'Ouvrir le salon'}</button>
      <button class="grand" id="bSalonRetour" type="button">Retour</button></div>${pied}`;
    const racc = el('salonRacc');
    if(!rep) for(const [cle, nom] of raccourcisEcran()){ const b = document.createElement('button'); b.type = 'button'; b.className = 'petit'; b.textContent = nom; b.onclick = () => appliquerRaccourciSalon(cle); racc.appendChild(b); }   // (grande carte : « Chacun pour soi à 8 », « 4 contre 4 » en plus, 26 novembre 2026)
    brancherSelectsSalon(zone);
    el('salonDiff').onchange = ev => { difficulte = ev.target.value; const d = el('difficulte'); if(d) d.value = difficulte; };
    brancherCaseGaleriesSalon(); brancherReglagesSalon();
    el('bOuvrirSalon').onclick = ouvrirSalon;
    el('bSalonRetour').onclick = () => { enLigne.erreur = ''; enLigne.info = ''; if(rep){ enLigne.reprise = null; enLigne.repriseCamps = null; Sauvegarde.afficherEcran(); } else afficherEscarmouche(); };
    return;
  }
  if(v === 'heberger' && S){
    const rep = enLigne.reprise;
    const L = S.listeSieges(), desc = S.description();
    const lignes = L.map((s, i) => {
      const d = desc.emplacements[i], et = etatSiegeTexte(Object.assign({}, d, s), s.hote);
      const occupe = s.id && !s.hote, cfgA = i ? enLigne.config.autres[i - 1] : null;
      const fac = s.hote ? `<select data-k="hfaction"${rep ? ' disabled' : ''}><option value="halden"${s.faction === 'halden' ? ' selected' : ''}>Halden</option><option value="karsk"${s.faction === 'karsk' ? ' selected' : ''}>Karsk</option></select>`
        : s.type === 'humain' ? `<span class="etatSiege">${rep ? nomFactionSalon(cfgA.faction) : occupe ? nomFactionSalon(s.faction) : 'au choix du joueur'}</span>` : '';
      const type = s.hote ? '' : `<select data-i="${i - 1}" data-k="type"${occupe ? ' disabled' : ''}>${typesEmplSalon(i - 1).map(([t, n]) => `<option value="${t}"${t === cfgA.type ? ' selected' : ''}>${n}</option>`).join('')}</select>`;
      return `<div class="empl${s.type === 'ferme' ? ' ferme' : ''}${s.hote ? ' moi' : ''}"><span class="pastille" style="background:${s.type === 'ferme' ? 'transparent' : COULEURS_CAMPS[s.camp]}"></span>
        <b class="qui">${echapper(s.hote ? (s.pseudo || 'Hôte') : occupe ? s.pseudo : 'Place ' + (i + 1))}${rep && cfgA && cfgA.ancien && !(occupe && cfgA.ancien === s.pseudo) ? ' <span class="note">(avant : ' + echapper(cfgA.ancien) + ')</span>' : ''}</b>${type}${fac}
        ${optionsEquipes(equipesEnLigne(CARTE)[s.equipe - 1], s.hote ? 'data-k="hequipe"' + (rep ? ' disabled' : '') : `data-i="${i - 1}" data-k="equipe"${s.type === 'ferme' || rep ? ' disabled' : ''}`)}
        <span class="etatSiege ${et.c}">${echapper(et.t)}</span>${occupe ? `<button class="petit" type="button" data-expulser="${i}">Retirer</button>` : ''}</div>`;
    });
    const pb = problemeLancementSalon();
    zone.innerHTML = `<h2>${rep ? 'Salon ouvert : reprise d’une partie sauvegardée' : 'Salon ouvert'}</h2>${rep ? `<p class="note" id="salonReprise">${echapper(texteRepriseSalon())}</p>` : ''}<p class="note">Code à donner à vos amis (ou envoyez-leur le lien) :</p>
      <div class="codeSalon">${echapper(S.codeAffiche)}</div>
      <div class="boutons" style="margin-top:0"><button class="petit" id="bCopierLien" type="button">Copier le lien d’invitation</button>
      <input type="text" class="lienSalon" id="lienSalon" readonly value="${echapper(S.lien())}"></div>
      <p class="note">Serveur : ${echapper(S.serveur.nom || S.serveur.url)} · carte : ${echapper(CARTE.nom)} · ordinateurs en difficulté ${echapper(difficulte)}.</p>
      ${rep ? '' : caseGaleriesSalon() + caseBrouillardSalon() + reglagesSalonHtml()}
      <div class="raccourcis" id="salonRacc"></div><div class="emplacements">${lignes.join('')}</div>${notes}
      <div class="boutons"><button class="grand principal" id="bLancerSalon" type="button"${pb ? ' disabled' : ''}>Lancer la partie</button>
      <button class="grand" id="bFermerSalon" type="button">Fermer le salon</button></div>
      <p class="probleme">${echapper(pb || '')}</p>${pied}`;
    const racc = el('salonRacc');
    if(!rep) for(const [cle, nom] of raccourcisEcran()){ const b = document.createElement('button'); b.type = 'button'; b.className = 'petit'; b.textContent = nom; b.onclick = () => appliquerRaccourciSalon(cle); racc.appendChild(b); }   // (grande carte : « Chacun pour soi à 8 », « 4 contre 4 » en plus, 26 novembre 2026)
    brancherSelectsSalon(zone);
    brancherCaseGaleriesSalon(); brancherReglagesSalon();
    for(const b of zone.querySelectorAll('[data-expulser]')) b.onclick = () => { S.expulser(+b.dataset.expulser, 'Retiré par l’hôte.'); rendreSalon(); };
    el('bCopierLien').onclick = () => copierLienSalon(S.lien());
    el('bLancerSalon').onclick = () => lancerPartieSalon(el('bLancerSalon'));
    el('bFermerSalon').onclick = async () => { const s = enLigne.salon; enLigne.salon = null; enLigne.info = 'Salon fermé.'; enLigne.config = rep ? configSalonReprise(enLigne.repriseCamps) : configSalonDefaut(); try { await s.fermer(); } catch(err){} rendreSalon(); };
    return;
  }
  if(v === 'rejoindre' && !S){
    const code = enLigne.codeSaisi || '';
    zone.innerHTML = `<h2>Rejoindre une partie</h2>
      <label class="champ">Code du salon<input type="text" id="salonCode" maxlength="9" value="${echapper(code)}" placeholder="K7M-4QX" autocomplete="off" style="text-transform:uppercase;letter-spacing:.1em"></label>
      <label class="champ">Votre pseudonyme<input type="text" id="salonPseudo" maxlength="16" value="${echapper(lirePseudo())}" placeholder="Joueur" autocomplete="off"></label>
      ${notes}<div class="boutons"><button class="grand principal" id="bEntrerSalon" type="button"${enLigne.occupe ? ' disabled' : ''}>${enLigne.occupe ? echapper(enLigne.etapeTexte || 'Connexion au serveur…') : 'Rejoindre'}</button>
      <button class="grand" id="bSalonRetour" type="button">Retour</button></div>${pied}`;
    el('bEntrerSalon').onclick = () => rejoindreSalon(el('salonCode').value, el('salonPseudo').value);
    el('salonCode').onkeydown = el('salonPseudo').onkeydown = ev => { if(ev.key === 'Enter') el('bEntrerSalon').click(); };
    // Seuls les paramètres du jeu en ligne sont retirés de l'adresse (le reste, ?diff=, ?qualite=…, est gardé).
    el('bSalonRetour').onclick = () => { enLigne.erreur = ''; enLigne.info = '';
      const p = new URLSearchParams(location.search);
      if(p.has('salon') || p.has('auto')){ try { history.replaceState(null, '', location.pathname + adresseSansSalon()); } catch(err){} }
      afficherEscarmouche(); };
    return;
  }
  if(v === 'rejoindre' && S){
    // Description reçue du réseau (défaut S1) : seuls les emplacements bien formés sont montrés (index entier 0-3
    // distinct, camp, type et équipe en liste blanche) ; tout texte est échappé, la couleur vient de la table locale.
    // (26 novembre 2026, grande carte en ligne : bornes de la carte annoncée par l'hôte, 8 emplacements et 8 équipes sur la
    // Couronne de Varenne, 4 et 4 ailleurs ; place humaine seulement aux index 0-3.)
    const d = S.description() || {emplacements:[]}, vusIdx = new Set();
    const carteD = aCle(CARTES, d.carte) ? CARTES[d.carte] : CARTE, nbD = campsMaxEnLigne(carteD), EQD = equipesEnLigne(carteD);
    const empls = (Array.isArray(d.emplacements) ? d.emplacements : []).filter(s => s && entierEntre(s.index, 0, nbD - 1) && CAMPS_JOUEURS.includes(s.camp) && ['humain', 'ordinateur', 'ferme'].includes(s.type)
      && !(s.type === 'humain' && s.index >= HUMAINS_MAX_EN_LIGNE) && entierEntre(s.equipe, 1, EQD.length) && !vusIdx.has(s.index) && vusIdx.add(s.index));
    // Reprise d'une sauvegarde (2 décembre 2026) : annoncée par l'hôte dans « extra » ({reprise:true, anciens:{camp:pseudo}}).
    const repD = d.extra && typeof d.extra === 'object' && !Array.isArray(d.extra) && d.extra.reprise === true ? (d.extra.anciens && typeof d.extra.anciens === 'object' && !Array.isArray(d.extra.anciens) ? d.extra.anciens : {}) : null;
    const lignes = empls.map(s => {
      const moi = s.index === S.siege, et = etatSiegeTexte(s, moi);
      const libre = s.type === 'humain' && !s.occupe;
      const fac = moi && !repD ? `<select id="salonFaction"><option value="halden"${s.faction === 'halden' ? ' selected' : ''}>Halden</option><option value="karsk"${s.faction === 'karsk' ? ' selected' : ''}>Karsk</option></select>`
        : moi ? `<span class="etatSiege">${echapper(nomFactionSalon(s.faction))}</span>` : s.type === 'ferme' ? '' : `<span class="etatSiege">${s.occupe || s.type === 'ordinateur' || (repD && s.faction) ? echapper(nomFactionSalon(s.faction)) : ''}</span>`;
      const avant = repD && typeof repD[s.camp] === 'string' && repD[s.camp] && repD[s.camp] !== s.pseudo ? ' (avant : ' + repD[s.camp].slice(0, 16) + ')' : '';
      const qui = (typeof s.pseudo === 'string' && s.pseudo ? s.pseudo : s.type === 'ordinateur' ? 'Ordinateur' : s.type === 'ferme' ? 'Fermé' : 'Place libre') + avant;
      return `<div class="empl${s.type === 'ferme' ? ' ferme' : ''}${moi ? ' moi' : ''}"><span class="pastille" style="background:${s.type === 'ferme' ? 'transparent' : couleurDuCamp(s.camp)}"></span>
        <b class="qui">${echapper(qui)}</b>${fac}
        <span class="etatSiege">équipe ${echapper(EQD[s.equipe - 1])}</span><span class="etatSiege ${et.c}">${echapper(et.t)}</span>
        ${libre ? `<button class="petit" type="button" data-siege="${Number(s.index)}">Prendre cette place</button>` : ''}</div>`;
    });
    const mien = empls.find(s => s.index === S.siege) || {};
    const lat = S.latence(), RH = reglagesDuDebut(d.extra);   // (réglages annoncés par l'hôte, 29 novembre 2026)
    zone.innerHTML = `<h2>Salon ${echapper(S.codeAffiche)}</h2>
      <p class="note">Carte : <b>${echapper(aCle(CARTES, d.carte) ? CARTES[d.carte].nom : 'carte inconnue')}</b> · serveur : ${echapper(S.serveur.nom || S.serveur.url)} · latence : ${lat == null ? 'mesure…' : Math.round(lat) + ' ms'}</p>
      ${d.extra && typeof d.extra === 'object' && !Array.isArray(d.extra) ? `<p class="note" id="salonReglagesHote">Réglages de l’hôte : ${echapper(texteReglages(RH))}.</p>${RH.collecte === 100 ? `<p class="probleme" id="salonAvertCollecte">${echapper(AVERTISSEMENT_COLLECTE_100)}</p>` : ''}` : ''}
      <div class="emplacements">${lignes.join('')}</div>
      <p class="note">${repD ? 'Partie reprise d’une sauvegarde : prenez la place du camp que vous teniez (bouton « Prendre cette place »), puis déclarez-vous prêt. Camps, équipes et réglages sont ceux de la sauvegarde ; une place de joueur restée vide sera tenue par l’ordinateur.' : 'Choisissez votre camp (Halden ou Karsk), puis déclarez-vous prêt : l’hôte lance la partie quand tous les joueurs le sont. L’hôte fixe les équipes.'}</p>
      <div class="boutons"><button class="grand principal" id="bPret" type="button">${mien.pret ? 'Je ne suis plus prêt' : 'Je suis prêt'}</button>
      <button class="grand" id="bQuitterSalon" type="button">Quitter le salon</button></div>${pied}`;
    const f = el('salonFaction');
    if(f) f.onchange = async () => { enLigne.erreur = ''; const r = await S.demanderFaction(f.value); if(!r.accepte) enLigne.erreur = (aCle(MOTIFS_SALON, r.motif) ? MOTIFS_SALON[r.motif] : 'Refusé.'); rendreSalon(); };
    for(const b of zone.querySelectorAll('[data-siege]')) b.onclick = async () => { enLigne.erreur = ''; const i = +b.dataset.siege; if(!entierEntre(i, 0, 3)) return; const r = await S.demanderSiege(i); if(!r.accepte) enLigne.erreur = (aCle(MOTIFS_SALON, r.motif) ? MOTIFS_SALON[r.motif] : 'Refusé.'); rendreSalon(); };
    el('bPret').onclick = async () => { enLigne.erreur = ''; const r = await S.pret(!mien.pret); if(!r.accepte) enLigne.erreur = (aCle(MOTIFS_SALON, r.motif) ? MOTIFS_SALON[r.motif] : 'Refusé.'); rendreSalon(); };
    el('bQuitterSalon').onclick = async () => { const s = enLigne.salon; enLigne.salon = null; enLigne.info = 'Vous avez quitté le salon.'; try { await s.quitter(); } catch(err){} libererVerrouSiege(s.code); rendreSalon(); };
  }
}
// Case « Galeries de tir » de l'hôte (20 novembre 2026, galeries en ligne, lot 1), sur les deux écrans de préparation
// (avant et après l'ouverture du salon), modifiable jusqu'au lancement ; transmise aux invités par S.lancer.
// (22 novembre 2026, lot B en ligne : missile lourd et Batterie Zénith compris.)
const PHRASE_GALERIES_SALON = 'galeries et missile lourd, Batteries Parasol et Zénith, radars, pour tous les camps, ordinateurs compris';
function caseGaleriesSalon(){
  return `<label class="champ" style="flex-direction:row;align-items:center;gap:.5em"><input type="checkbox" id="salonGaleries"${galeriesEnLigne ? ' checked' : ''}>
    <span><b>Galeries de tir</b> <span class="note">(${echapper(PHRASE_GALERIES_SALON)})</span></span></label>`;
}
function brancherCaseGaleriesSalon(){
  const c = el('salonGaleries');
  if(c) c.onchange = () => { galeriesEnLigne = c.checked === true; publierReglagesSalon(); };
  const b = el('salonBrouillard');
  if(b) b.onchange = () => { brouillardEnLigne = b.checked === true; publierReglagesSalon(); };
}
// Case « Brouillard de guerre » de l'hôte (décembre 2026), à côté de celle des galeries, sur les deux écrans de
// préparation ; transmise aux invités par la description du salon et par les données de lancement (debut.brouillard).
function caseBrouillardSalon(){
  return `<label class="champ" style="flex-direction:row;align-items:center;gap:.5em"><input type="checkbox" id="salonBrouillard"${brouillardEnLigne ? ' checked' : ''}>
    <span><b>Brouillard de guerre</b> <span class="note">(chacun ne voit que les alentours de ses bâtiments et de ses unités, et ceux de ses coéquipiers ; ${echapper(phraseBrouillardIA())})</span></span></label>`;
}
// Réserves de départ et charge des collecteurs en ligne (29 novembre 2026, lot « confort », demande du propriétaire :
// « en mode multijoueurs, pouvoir également modifier le nombre de ressources de départ et ressources des
// collecteurs »). Deux listes sur les deux écrans de l'hôte, à côté de la case des galeries ; elles règlent les mêmes
// variables que l'écran d'escarmouche (reservesDepart, chargeCollecteurs), dont les listes suivent. Le choix part
// chez les invités deux fois : dans la description du salon (champ « extra » : chacun le lit avant de se dire prêt)
// et dans les données de lancement, qui seules font foi (reglagesDuDebut). Collecteurs à 100 : avertissement affiché
// chez l'hôte et chez les invités, dans le salon puis au début de la partie.
const AVERTISSEMENT_COLLECTE_100 = 'Collecteurs à 100 : le revenu de tous les camps double, ordinateurs compris. Les parties sont nettement plus courtes (entre ordinateurs : 4 à 7 minutes au lieu de 10 à 15) et l’ordinateur n’est réglé que pour 50.';
// Réglages de l'hôte tels qu'ils partent sur le réseau (description du salon et données de lancement).
function reglagesSalon(){
  const R = {galeries:galeriesEnLigne === true, reserves:reservesDepart, collecte:chargeCollecteurs === 100 ? 100 : COLLECTEUR_HABITUEL.capacite};
  // Brouillard de guerre (décembre 2026) : le champ n'existe que coché (décoché, les réglages publiés sont ceux d'avant).
  if(brouillardEnLigne === true) R.brouillard = true;
  // Reprise d'une sauvegarde (2 décembre 2026) : dite aux invités, avec le pseudonyme de qui tenait chaque camp.
  if(enLigne.reprise && enLigne.repriseCamps){ R.reprise = true; R.anciens = {}; for(const c of enLigne.repriseCamps) if(c.pseudo && c.id !== 'J') R.anciens[c.id] = String(c.pseudo).slice(0, 16); }
  return R;
}
// Données de lancement publiées par l'hôte (« debut », reseau.js y ajoute les sièges) : la partie et ses réglages.
function donneesLancementSalon(publics){ return Object.assign({carte:CARTE.id, empreinte:empreinteCarte(), camps:publics, difficulte}, reglagesSalon()); }
// Réglages lus dans des données reçues du réseau (pure) : toute valeur hors liste est ramenée à l'habituelle ;
// reserves vaut null quand elles ne sont pas annoncées (elles arrivent de toute façon par les instantanés).
function reglagesDuDebut(d){
  const o = d && typeof d === 'object' && !Array.isArray(d) ? d : {};
  const R = {galeries:o.galeries === true, collecte:o.collecte === 100 ? 100 : COLLECTEUR_HABITUEL.capacite,
    reserves:typeof o.reserves === 'number' && RESERVES_DEPART_CHOIX.includes(o.reserves) ? o.reserves : null};
  if(o.brouillard === true) R.brouillard = true;   // brouillard de guerre (décembre 2026) : booléen strict, absent sinon
  return R;
}
// Invité, au lancement et au retour dans une partie : les réglages de l'hôte sont appliqués à ce poste. La charge
// n'est écrite que dans la table de l'unité (fiche du collecteur) : chargeCollecteurs et reservesDepart, qui sont
// les choix de ce joueur pour ses propres parties, ne sont jamais touchés.
function appliquerReglagesInvite(debut){
  const R = reglagesDuDebut(debut);
  galeriesEnLigne = R.galeries;
  brouillardEnLigne = R.brouillard === true;   // brouillard de guerre (décembre 2026)
  appliquerChargeCollecteurs(R.collecte);
  return R;
}
function texteReglages(R){
  return (R.reserves == null ? '' : 'réserves de départ ' + R.reserves.toLocaleString('fr-FR') + ' · ') + 'collecteurs : ' + R.collecte + ' par voyage · galeries de tir : ' + (R.galeries ? 'oui' : 'non')
    + (R.brouillard === true ? ' · brouillard de guerre : oui' : '');   // (dit seulement quand il est coché)
}
// Message de début de partie, seulement quand un réglage sort de l'habituel (null sinon).
function messageReglagesEnLigne(R){
  const L = [];
  if(R.reserves != null && R.reserves !== RESERVES_DEPART_DEFAUT) L.push('réserves de départ ' + R.reserves.toLocaleString('fr-FR'));
  if(R.collecte === 100) L.push('collecteurs à 100 par voyage (revenu doublé pour tous)');
  if(R.brouillard === true) L.push('brouillard de guerre (' + (campsIA().length ? (ordinateursVoientTout() ? 'l’ordinateur, lui, voit toute la carte' : 'l’ordinateur joue lui aussi dans le brouillard') : 'vue partagée entre coéquipiers') + ')');
  return L.length ? 'Réglages de l’hôte : ' + L.join(' ; ') + '.' : null;
}
function reglagesSalonHtml(){
  const res = RESERVES_DEPART_CHOIX.map(v => `<option value="${v}"${v === reservesDepart ? ' selected' : ''}>${v.toLocaleString('fr-FR')}${v === RESERVES_DEPART_DEFAUT ? ' (habituel)' : ''}</option>`).join('');
  return `<div><label class="champ">Réserves de départ<select id="salonReserves">${res}</select></label>
    <label class="champ">Charge des collecteurs<select id="salonCollecte"><option value="50"${chargeCollecteurs === 100 ? '' : ' selected'}>50 (habituel)</option><option value="100"${chargeCollecteurs === 100 ? ' selected' : ''}>100</option></select></label></div>
    ${chargeCollecteurs === 100 ? `<p class="probleme" id="salonAvertCollecte">${echapper(AVERTISSEMENT_COLLECTE_100)}</p>` : ''}`;
}
function brancherReglagesSalon(){
  const r = el('salonReserves'), k = el('salonCollecte');
  if(r) r.onchange = () => { reservesDepart = reservesDepartValides(r.value); const c = el('reservesDepart'); if(c) c.value = String(reservesDepart); publierReglagesSalon(); rendreSalon(); };
  if(k) k.onchange = () => { chargeCollecteurs = k.value === '100' ? 100 : COLLECTEUR_HABITUEL.capacite; const c = el('chargeCollecteurs'); if(c) c.value = String(chargeCollecteurs); publierReglagesSalon(); rendreSalon(); };
}
// Salon ouvert : les réglages sont republiés dans la description (les invités les voient changer, et doivent se
// redire prêts : reseau.js retire leur « prêt » à chaque changement).
function publierReglagesSalon(){
  const S = enLigne.salon;
  if(S && S.role === 'hote' && S.etat === 'ouvert' && typeof S.definirExtra === 'function') S.definirExtra(reglagesSalon());
}
function brancherSelectsSalon(zone){
  for(const s of zone.querySelectorAll('select[data-k]')) s.onchange = () => {
    const cfg = enLigne.config, k = s.dataset.k;
    if(k === 'hfaction') cfg.hote.faction = s.value;
    else if(k === 'hequipe') cfg.hote.equipe = s.value;
    else cfg.autres[+s.dataset.i][k] = s.value;
    pousserConfigSalon(); rendreSalon();
  };
}
function copierLienSalon(lien){
  const fini = ok => { enLigne.info = ok ? 'Lien copié : collez-le dans un message à vos amis.' : 'Copie impossible : sélectionnez le lien et copiez-le (Ctrl+C).'; rendreSalon(); };
  try { navigator.clipboard.writeText(lien).then(() => fini(true), () => fini(false)); }
  catch(err){ const i = el('lienSalon'); if(i){ i.select(); try { fini(document.execCommand('copy')); } catch(e){ fini(false); } } }
}
// Raison qui empêche de lancer (null : on peut lancer).
function problemeLancementSalon(){
  const S = enLigne.salon; if(!S || S.role !== 'hote') return 'Salon fermé.';
  const L = S.listeSieges(), humains = L.filter(s => s.type === 'humain' && s.id);
  if(humains.length < 2) return 'En attente d’au moins un autre joueur.';
  const pas = humains.filter(s => !s.pret || s.presence !== 'la');
  if(pas.length) return pas.length === 1 ? 'En attente : ' + pas[0].pseudo + ' n’est pas prêt.' : 'En attente : ' + pas.length + ' joueurs ne sont pas prêts.';
  if(enLigne.reprise) return null;   // reprise d'une sauvegarde : les camps sont ceux de la partie, déjà admis
  const pb = problemeConfiguration(listeDepuisSalon(L, false), emplacementsCarte(CARTE).length);
  return pb;
}
// Sièges du salon -> liste des camps pour demarrer (places humaines vides : fermées ; « Aléatoire » tiré ici).
function listeDepuisSalon(L, tirer){
  return L.filter(s => s.type === 'ordinateur' || (s.type === 'humain' && s.id)).map(s => {
    let f = s.faction === 'halden' || s.faction === 'karsk' ? s.faction : null;
    if(!f) f = s.type === 'ordinateur' && tirer ? (Math.random() < 0.5 ? 'halden' : 'karsk') : 'halden';
    return {id:s.camp, faction:f, equipe:equipesEnLigne(CARTE)[s.equipe - 1] || 'A', ia:s.type === 'ordinateur', pseudo:s.type === 'humain' ? s.pseudo : null};
  });
}

// ---------- Reprise en ligne d'une partie sauvegardée (2 décembre 2026) ----------
// enLigne.reprise : la sauvegarde ; enLigne.repriseCamps : ses camps, relus dans l'état lui-même
// ([{id, faction, equipe, ia, elimine, emplacement, pseudo}], Sauvegarde.campsDe). L'écran « héberger » sert tel
// quel, listes figées : seul le type des places (joueur ou ordinateur) reste au choix de l'hôte.
function configSalonReprise(listeCamps){
  const EQ = equipesEnLigne(CARTE), max = campsMaxEnLigne(CARTE), par = {};
  for(const c of listeCamps) par[c.id] = c;
  return {reprise:true, hote:{faction:par.J.faction, equipe:par.J.equipe}, autres:Array.from({length:max - 1}, (_, i) => {
    const c = par[CAMPS_JOUEURS[i + 1]];
    if(!c) return {type:'ferme', equipe:EQ[i + 1] || EQ[0], choix:['ferme']};
    const humain = i + 1 < HUMAINS_MAX_EN_LIGNE && !c.elimine;
    return {type:humain && !c.ia ? 'humain' : c.faction, equipe:c.equipe, faction:c.faction, ancien:c.ia ? null : (c.pseudo || null), choix:humain ? ['humain', c.faction] : [c.faction]};
  })};
}
// Raison pour laquelle cette partie ne peut pas être reprise en ligne sur la carte chargée, ou null.
function problemeRepriseEnLigne(listeCamps){
  const EQ = equipesEnLigne(CARTE), admis = CAMPS_JOUEURS.slice(0, campsMaxEnLigne(CARTE));
  if(carteHorsLigne(CARTE)) return 'Cette carte ne se joue pas en ligne.';
  const J = listeCamps.find(c => c.id === 'J');
  if(!J || J.elimine) return 'Le camp bleu, celui de l’hôte, est éliminé ou absent : cette partie ne se reprend pas en ligne.';
  if(listeCamps.length < 2 || listeCamps.some(c => !admis.includes(c.id) || !EQ.includes(c.equipe) || (c.faction !== 'halden' && c.faction !== 'karsk')))
    return 'Cette partie a des camps ou des équipes que le jeu en ligne n’accepte pas sur cette carte.';
  const nbEmpl = emplacementsCarte(CARTE).length, vus = new Set();
  for(const c of listeCamps){ if(!entierEntre(c.emplacement, 0, nbEmpl - 1) || vus.has(c.emplacement)) return 'Emplacements de départ illisibles dans cette sauvegarde.'; vus.add(c.emplacement); }
  return null;
}
function texteRepriseSalon(){
  const M = enLigne.reprise && enLigne.reprise.meta; if(!M) return '';
  return 'Sauvegarde « ' + (M.nom || 'sans nom') + ' », ' + Sauvegarde.texteDuree(M.temps) + ' de jeu. Camps, équipes et réglages sont ceux de la sauvegarde (' + texteReglages(reglagesDuDebut(reglagesSalon())) + ').';
}
// Ouvre l'écran « héberger » pour cette sauvegarde (la carte de la sauvegarde est déjà chargée).
function ouvrirSalonReprise(sv, listeCamps){
  enLigne.reprise = sv; enLigne.repriseCamps = listeCamps;
  enLigne.config = configSalonReprise(listeCamps);
  enLigne.erreur = ''; enLigne.info = '';
  montrerSalon('heberger');
}

// ---------- Hôte : ouverture du salon et lancement ----------
async function ouvrirSalon(){
  if(enLigne.occupe) return;
  if(carteHorsLigne(CARTE)){ enLigne.erreur = 'Cette carte ne se joue pas en ligne : choisissez-en une autre.'; rendreSalon(); return; }
  const saisi = (el('salonPseudo').value || '').trim(), pseudo = saisi || 'Hôte';
  if(saisi) memoriserPseudo(saisi);
  enLigne.erreur = ''; enLigne.info = ''; enLigne.etapeTexte = ''; enLigne.etapeRecherche = null; enLigne.occupe = true; rendreSalon();
  try {
    await chargerScriptReseau();
    declarerTypesReseau();
    reseauOnglets();
    const S = await Reseau.creerSalon(Object.assign({versionJeu:VERSION_FICHIERS, carte:CARTE.id, empreinteCarte:empreinteCarte(), etape:etapeConnexion,
      emplacements:emplacementsSalon(enLigne.config), siegeHote:0, pseudonyme:pseudo, minHumains:2, placesLibres:enLigne.reprise ? 'ordinateur' : 'ferme', extra:reglagesSalon(),
      // Reprise d'une sauvegarde : aucun changement de camp (Halden / Karsk), il est celui de la partie.
      arbitrer:d => d.type === 'faction' ? (enLigne.reprise ? 'refuse' : d.faction === 'halden' || d.faction === 'karsk' ? true : 'factionInvalide') : d.type === 'equipe' ? 'refuse' : true},
      optionsServeur()));
    enLigne.salon = S;
    for(const ev of ['sieges', 'arrivee', 'depart', 'retour', 'refus']) S.on(ev, () => { if(!enJeu && enLigne.salon === S) rendreSalon(); });
    S.on('arrivee', d => { if(!enJeu) enLigne.info = d.pseudo + ' est arrivé.'; });
    S.on('refus', d => { if(!enJeu && d.motif) enLigne.info = 'Arrivée refusée (' + (Reseau.MESSAGES[d.motif] || d.motif) + ').'; });
    // Latences des invités (battements de cœur) : l'écran du salon est rafraîchi toutes les 2 s.
    const t = setInterval(() => { if(enLigne.salon !== S || enJeu){ clearInterval(t); return; } if(!document.querySelector('#ecranSalon select:focus')) rendreSalon(); }, 2000);
  } catch(err){
    enLigne.erreur = 'Impossible d’ouvrir le salon : ' + texteErreurReseau(err);
  }
  enLigne.occupe = false; rendreSalon();
}
function lancerPartieSalon(bouton){
  const S = enLigne.salon; if(!S || lancementEnCours) return;
  const pb = problemeLancementSalon();
  if(pb){ enLigne.erreur = pb; rendreSalon(); return; }
  // Reprise d'une sauvegarde (2 décembre 2026) : les camps, leurs factions, équipes et emplacements sont ceux de la
  // partie sauvegardée ; le salon ne dit que qui tient chaque camp (un joueur assis, sinon l'ordinateur).
  const sv = enLigne.reprise, L0 = S.listeSieges();
  const liste = sv ? enLigne.repriseCamps.map(c => { const s = L0.find(x => x.camp === c.id), humain = !!(s && s.type === 'humain' && s.id) && !c.elimine;
    return {id:c.id, faction:c.faction, equipe:c.equipe, ia:!humain, pseudo:humain ? s.pseudo : null, emplacement:c.emplacement}; }) : listeDepuisSalon(L0, true);
  const empl = emplacementsCarte(CARTE), rep = !sv && empl.length >= liste.length ? repartirEmplacements(liste, empl) : null;
  const publics = liste.map((k, i) => ({id:k.id, faction:k.faction, equipe:k.equipe, couleur:COULEURS_CAMPS[k.id], ia:k.ia, emplacement:sv ? k.emplacement : rep ? rep[i] : i, pseudo:k.pseudo}));
  // galeries : réglage de l'hôte (20 novembre 2026, galeries en ligne), lu par chaque invité dans demarrerInvite.
  // reserves, collecte : réglages de l'hôte eux aussi (29 novembre 2026, lot « confort »), lus par reglagesDuDebut.
  galeriesEnLigne = galeriesEnLigne === true;
  const r = S.lancer(donneesLancementSalon(publics));
  if(!r || !r.ok){ enLigne.erreur = MOTIFS_SALON[r && r.erreur] || 'Lancement refusé.'; rendreSalon(); return; }
  lancerEnLigne(bouton, () => demarrerHote(S, liste, publics, sv));
}
// Lancement en ligne : comme le solo (preparerLancement), sauf onglet caché, où les minuteries du navigateur sont
// bridées (jusqu'à une par minute) : on démarre alors tout de suite, sans attendre les vignettes.
// sansAttente : retour dans une partie déjà commencée (chaque seconde compte : le siège n'est gardé que 120 s).
function lancerEnLigne(bouton, demarrage, sansAttente){
  if(!document.hidden && !sansAttente) return preparerLancement(bouton, demarrage);
  if(lancementEnCours) return;
  if(!document.hidden){   // retour, onglet visible : au tour suivant comme un lancement, mais sans attendre les vignettes
    lancementEnCours = true;
    auTourSuivant(() => { try { demarrage(); preparerRenduPartie(); } finally { lancementEnCours = false; } });
    return;
  }
  demarrage(); preparerRenduPartie();
}
// reprise (2 décembre 2026) : sauvegarde à reprendre à la place d'une partie neuve (Sauvegarde.poserReprise).
function demarrerHote(S, liste, publics, reprise){
  surprise.demandee = false;   // mode Surprises : solo seulement
  for(const k of publics) pseudosEnLigne[k.id] = k.pseudo || null;
  let vueReprise = null;
  // Option « enLigne » (10 décembre 2026) : modeReseau n'est posé qu'après ; sans lui, les bâtiments d'IA (hors ligne
  // seulement) se croyaient hors ligne le temps du démarrage ou de la reprise.
  if(reprise) vueReprise = Sauvegarde.poserReprise(reprise, {campLocal:S.camp, tenus:liste.filter(k => !k.ia).map(k => k.id), enLigne:true});
  else demarrer(liste[0].faction, liste.map(k => ({id:k.id, faction:k.faction, equipe:k.equipe, ia:k.ia})), {campLocal:S.camp, enLigne:true});
  modeReseau = 'hote'; roleMonde = 'hote';
  Object.assign(enLigne, {finMontree:false, spectateur:false, finGlobale:false, finGlobaleT:0, suspendu:false, pasT:performance.now(), issueFin:null, bilan:null});
  brancherHote(S);
  S.on('depart', d => { if(enJeu) notifier('tous', d.pseudo + ' s’est déconnecté : son camp reste immobile ; il sera confié à l’ordinateur dans 2 minutes s’il ne revient pas.', 'alerte'); });
  S.on('retour', d => { if(enJeu) notifier('tous', d.pseudo + ' est de retour.', 'succes'); });
  S.on('campConfie', d => { if(enJeu) notifier('tous', 'Le camp de ' + d.pseudo + ' (' + nomCamp(d.camp).toLowerCase() + ') est confié à l’ordinateur.', 'info'); });
  S.on('deconnecte', () => { enLigne.suspendu = true; });   // simulation suspendue jusqu'au retour de la connexion
  S.on('reconnecte', () => { enLigne.suspendu = false; enLigne.pasT = performance.now(); });
  S.on('fin', d => afficherInterruption(d && d.message || 'La connexion au serveur est perdue.'));
  // Reprise : les marqueurs au sol encore visibles (missile en approche, pouvoir) repartent chez les invités, pour
  // le temps qu'il leur reste ; les autres effets en cours (traits, fumées) ne sont pas renvoyés.
  if(reprise && journalReseau) for(const f of effets) if(f.type === 'marqueur' && f.vie > 0) journalReseau.effets.push(Object.assign({}, f, {duree:f.vie}));
  demarrerMinuteurReseau();
  ticHote(true);
  if(reprise) Sauvegarde.entrerDansPartie(vueReprise, {enLigne:true});
  message('Partie en ligne : vous êtes l’hôte. Gardez cet onglet ouvert jusqu’à la fin ; vous seul pouvez mettre en pause.', 'succes');
  const mr = messageReglagesEnLigne(reglagesSalon()); if(mr) message(mr, 'info');   // (29 novembre 2026, lot « confort »)
}
// Simulation de l'hôte à l'horloge réelle, en pas de 50 ms au plus (comme le solo), appelée par la boucle d'affichage
// et, onglet caché, par le minuteur du Worker. Rattrapage borné à 1 s par appel.
function avancerHote(maintenant){
  let brut = Math.min(1, Math.max(0, (maintenant - enLigne.pasT)/1000));
  enLigne.pasT = maintenant;
  if(!enLigne.suspendu) while(brut > 1e-4){
    const dt = Math.min(0.05, brut); brut -= dt;
    if(!enPause && !partieFinie) miseAJour(dt);
  }
  if(!enLigne.suspendu) ticHote();
  // Plus qu'une équipe en jeu : instantané final, puis fin de partie annoncée à tous 1,5 s plus tard (3 s avant le
  // septième tour : depuis que l'écran de fin d'un invité attend cette annonce, il restait 3 à 4 s devant un monde figé).
  if(enLigne.finGlobale && !enLigne.finEnvoyee && maintenant - enLigne.finGlobaleT > 1500 && salonHote){
    enLigne.finEnvoyee = true;
    salonHote.terminer({equipe:enLigne.equipeGagnante || null}).catch(() => {});
  }
}
function equipesEnVie(){ return [...new Set(campsEnJeu().filter(enVie).map(equipeDe))]; }
// Fin en ligne (hôte et invités) : un camp gagne quand toutes les équipes adverses sont éliminées, perd quand
// toute son équipe l'est ; éliminé seul, il reste spectateur jusqu'à la fin de son équipe.
function issueEnLigne(camp){
  const eq = equipeDe(camp), F = faction(camp);
  const ennemis = campsEnJeu().some(id => enVie(id) && equipeDe(id) !== eq);
  if(!ennemis) return {victoire:true, texte:F.victoire};
  if(!campsEnJeu().some(id => enVie(id) && equipeDe(id) === eq)) return {victoire:false, texte:F.defaite};
  return null;
}
function verifierFinEnLigne(){
  if(modeReseau === 'hote' && !enLigne.finGlobale){
    const eqs = equipesEnVie();
    if(eqs.length <= 1){
      enLigne.finGlobale = true; enLigne.finGlobaleT = performance.now(); enLigne.equipeGagnante = eqs[0] || null; partieFinie = true; ticHote(true);
      // Bilan pour les invités (défaut R8) : statistiques de chaque camp (seul l'hôte les compte) et durée exacte.
      if(salonHote){
        const stats = {};
        for(const id of campsEnJeu()){ const s = statsDe(id); stats[id] = {produites:s.produites, perdues:s.perdues, detruites:s.detruites}; }
        try { salonHote.envoyerEvenement('bilan', {temps, stats}); } catch(err){ console.warn('[Réseau] bilan :', err); }
      }
    }
  }
  if(enLigne.finMontree) return;
  let issue = issueEnLigne(campLocal());
  // Invité, fin confirmée : l'équipe gagnante annoncée par l'hôte fait foi sur l'état affiché, qu'un joueur qui a le
  // code peut fausser juste avant la fin (septième tour : DÉFAITE affichée au vainqueur, ou l'inverse).
  if(modeReseau === 'invite' && enLigne.finConfirmee && equipesEnLigne(CARTE).includes(enLigne.equipeFin) && camps[campLocal()]){
    const v = equipeDe(campLocal()) === enLigne.equipeFin, F = faction(campLocal());
    issue = {victoire:v, texte:v ? F.victoire : F.defaite};
  }
  // Invité : l'écran de fin n'apparaît que sur une fin confirmée par reseau.js (eliminationsSures) ; l'état
  // « spectateur » suit le flux, après une seconde d'instantanés consécutifs (eliminationStable). Un invité dont
  // toute l'équipe est éliminée alors que d'autres équipes jouent encore reste donc spectateur jusqu'à la fin.
  if(!issue || !eliminationsSures()){
    const elimine = !enVie(campLocal());
    if(elimine && !enLigne.spectateur && (modeReseau !== 'invite' || enLigne.finConfirmee || eliminationStable(campLocal()))){
      enLigne.spectateur = true; message(modeReseau === 'invite' ? 'Votre camp est éliminé : vous restez spectateur jusqu’à la fin de la partie.' : 'Votre camp est éliminé : vous restez spectateur jusqu’à la fin de la partie de votre équipe.', 'alerte');
    } else if(!elimine && enLigne.spectateur) enLigne.spectateur = false;
    return;
  }
  enLigne.finMontree = true;
  if(modeReseau === 'invite') partieFinie = true;
  // Durée (défaut R5) : instant de la dernière élimination qui décide de l'issue (équipes adverses pour une
  // victoire, la sienne pour une défaite), le même chez l'hôte et chez les invités (l'hôte envoie un instantané à
  // l'instant exact de la fin), au lieu de l'horloge d'affichage de l'invité, en avance de 0,25 s au plus.
  const eq = equipeDe(campLocal());
  const decisifs = campsEnJeu().filter(id => camps[id].elimine && (issue.victoire ? equipeDe(id) !== eq : equipeDe(id) === eq) && estNombre(camps[id].elimineT));
  const t = decisifs.length ? Math.max(...decisifs.map(id => camps[id].elimineT)) : temps;
  enLigne.issueFin = {victoire:issue.victoire, texte:issue.texte, t:Math.min(t, temps)};
  issuePartie = {victoire:issue.victoire, t:enLigne.issueFin.t, camps:sortDesCamps(), enLigne:true};
  rendreFinEnLigne();
  el('fin').classList.remove('cache');
  jouerMusique(issue.victoire ? 'victoire' : 'defaite');
}
// Écran de fin en ligne (refait chez l'invité quand le bilan de l'hôte arrive avec ses statistiques).
function rendreFinEnLigne(){
  const f = enLigne.issueFin; if(!f || !el('finContenu')) return;
  const S = modeReseau === 'hote' ? statsDe(campLocal()) : enLigne.bilan && enLigne.bilan.stats[campLocal()] || null;
  el('finContenu').innerHTML = `<h1 style="color:${f.victoire ? '#6fd67c' : '#ff7a5c'}">${f.victoire ? 'VICTOIRE' : 'DÉFAITE'}</h1>
    <p class="recit">${f.texte}</p>${tableauCamps(f.victoire, campLocal())}
    <table><tr><td>Durée</td><td><b>${enMinSec(f.t)}</b></td></tr>
    ${S ? `<tr><td>Unités produites</td><td><b>${S.produites}</b></td></tr>
    <tr><td>Pertes (unités et bâtiments)</td><td><b>${S.perdues}</b></td></tr>
    <tr><td>Ennemis détruits (unités et bâtiments)</td><td><b>${S.detruites}</b></td></tr>` : `<tr><td colspan="2">Statistiques : à la fin de la partie (comptées chez l’hôte).</td></tr>`}</table>
    ${modeReseau === 'hote' && !enLigne.finGlobale ? '<p class="recit">La partie continue pour les autres équipes : si vous quittez, elle se terminera pour tous.</p>' : ''}
    <button class="grand" onclick="quitterPartieReseau()">Retour au menu</button>`;
}
// Partie interrompue (hôte parti, salon fermé, camp confié, coupure trop longue) : écran clair, retour au menu.
function afficherInterruption(texte){
  if(enLigne.finMontree && modeReseau === 'invite') return;   // l'écran de fin est déjà là
  enLigne.finMontree = true; partieFinie = true;
  el('finContenu').innerHTML = `<h1 style="color:#ffb38a">PARTIE INTERROMPUE</h1><p class="recit">${echapper(texte)}</p>
    <button class="grand" onclick="quitterPartieReseau()">Retour au menu</button>`;
  el('fin').classList.remove('cache');
}
// Départ (bouton Quitter, retour au menu) : l'hôte ferme le salon (fin pour tous), l'invité libère sa présence.
let departReseau = false;
async function quitterPartieReseau(){
  if(departReseau) return; departReseau = true;
  const attendre = p => Promise.race([Promise.resolve(p).catch(() => {}), new Promise(ok => setTimeout(ok, 2500))]);
  try {
    if(salonHote && !salonHote.ferme) await attendre(salonHote.fermer());
    if(salonInvite && !salonInvite.fini) await attendre(salonInvite.quitter());
  } catch(err){}
  oublierSiegeInvite();
  location.href = location.pathname + adresseSansSalon();
}
// Paramètres de l'adresse sans ceux du jeu en ligne (salon, auto, et le serveur venu avec un lien d'invitation, sinon
// une partie hébergée ensuite resterait liée à ce seul serveur) : le reste (?diff=, ?qualite=, ?carte=…) est gardé.
function adresseSansSalon(){
  const p = new URLSearchParams(location.search);
  if(p.has('salon')) p.delete('srv');
  p.delete('salon'); p.delete('auto');
  const q = p.toString().replace(/=(?=&|$)/g, '');
  return q ? '?' + q : '';
}
// Le joueur invité a choisi de partir (Retour au menu, Quitter) : la mémoire du siège est effacée, même après une
// fin incertaine (hôte parti, salon fermé) que reseau.js laisse en place. Jamais pour un onglet sans mémoire
// (memoriser:false, second onglet) : la mémoire est celle de l'autre onglet.
function oublierSiegeInvite(){
  try { if(salonInvite && salonInvite.memoriser !== false && window.Reseau && Reseau.oublierMemoire) Reseau.oublierMemoire(salonInvite.code); } catch(err){}
}

// ---------- Invité : arrivée, carte, lancement ----------
function afficherRejoindre(params){
  enLigne.codeSaisi = params && params.get('salon') ? params.get('salon') : '';
  enLigne.config = null;
  montrerSalon('rejoindre');
  // Retour automatique (défaut R1) : siège mémorisé pour ce salon (page rechargée, ou onglet fermé puis lien rouvert
  // dans ce navigateur, moins de 3 heures après), ou page rechargée sur la carte de l'hôte (&auto=1). Après un refus
  // définitif, reseau.js a effacé la mémoire : le lien ouvre alors l'écran « Rejoindre » sans insister.
  const nc = window.Reseau && enLigne.codeSaisi ? Reseau.normaliserCode(enLigne.codeSaisi) : null;
  const memo = nc && nc.code ? memoireSiege(nc.code) : null;
  if(nc && nc.code && (memo || (params.get('auto') === '1' && lirePseudo()))){
    if(memo) enLigne.info = 'Retour dans la partie…';
    rejoindreSalon(enLigne.codeSaisi, lirePseudo(), {auto:true});
  }
}
async function rejoindreSalon(saisie, pseudo, o){
  if(enLigne.occupe) return;
  const saisi = String(pseudo || '').trim();
  pseudo = saisi || 'Joueur';
  enLigne.erreur = ''; enLigne.info = o && o.auto && enLigne.info ? enLigne.info : ''; enLigne.codeSaisi = saisie; enLigne.etapeTexte = ''; enLigne.etapeRecherche = null;
  try { await chargerScriptReseau(); } catch(err){ enLigne.erreur = 'reseau.js introuvable.'; rendreSalon(); return; }
  const nc = Reseau.normaliserCode(saisie);
  if(nc.erreur){ enLigne.erreur = nc.erreur; rendreSalon(); return; }
  if(saisi) memoriserPseudo(saisi);
  enLigne.occupe = true; rendreSalon();
  let S = null, autre = false;
  try {
    declarerTypesReseau();
    // Deux onglets du même navigateur dans le même salon : l'onglet dupliqué (verrou du siège tenu par l'autre onglet,
    // ou, sans Web Locks, réponse par BroadcastChannel) prend un nouvel identifiant sans lire ni écrire la mémoire du siège, donc une autre place
    // (ou un refus), au lieu de voler le siège de l'autre.
    autre = await identifiantPrisParUnAutreOnglet(nc.code);
    // factions : toutes les valeurs que l'hôte peut publier (ordinateur aléatoire compris) ; aucun niveau n'est publié.
    const opts = Object.assign({versionJeu:VERSION_FICHIERS, etape:etapeConnexion, factions:['halden', 'karsk', 'aleatoire'], niveaux:Object.keys(DIFFICULTES)}, optionsServeur());
    if(autre){ opts.memoriser = false; enLigne.info = 'Un autre onglet de ce navigateur occupe déjà une place de ce salon : cet onglet en prend une autre.'; }
    S = await Reseau.rejoindre(nc.code, pseudo, opts);
  } catch(err){
    enLigne.occupe = false; enLigne.etapeTexte = '';
    if(!autre) libererVerrouSiege();
    const motif = err && err.motif;
    enLigne.erreur = autre && motif === 'commencee' ? 'Cette partie est déjà ouverte dans un autre onglet de ce navigateur : continuez-la dans cet onglet.' : texteErreurReseau(err);
    // Refus définitif (partie commencée, camp confié, retiré, salon fermé) : un message clair, aucune nouvelle tentative.
    enLigne.info = !autre && ['commencee', 'confie', 'expulse', 'ferme', 'sansSiege'].includes(motif) ? 'Ce lien ne permet plus d’entrer dans cette partie.' : '';
    rendreSalon(); return;
  }
  enLigne.occupe = false; enLigne.etapeTexte = '';
  // Carte de l'hôte : la page est rechargée sur elle (le décor 3D n'est construit qu'une fois), puis rejoint seule.
  // Seule une carte du catalogue est admise (clé propre de CARTES), et une seule fois (&auto=1 : pas de boucle).
  const d = S.description() || {};
  // Carte hors ligne : jamais en ligne, que l'hôte l'annonce ou que la page de l'invité soit déjà dessus sans carte
  // annoncée. (26 novembre 2026 : la grande carte n'en est plus une ; l'invité la recharge comme les autres.)
  if(carteHorsLigne(CARTE) && (!d.carte || d.carte === CARTE.id)){
    enLigne.erreur = 'Cette carte ne se joue pas en ligne : choisissez-en une autre avant de rejoindre.';
    try { await S.quitter(); } catch(err){} libererVerrouSiege(); rendreSalon(); return;
  }
  if(d.carte && (!CARTE || d.carte !== CARTE.id)){
    const connue = typeof CARTES !== 'undefined' && aCle(CARTES, d.carte) && CARTES[d.carte] && typeof CARTES[d.carte].nom === 'string' && !carteHorsLigne(CARTES[d.carte]);
    const dejaRecharge = new URLSearchParams(location.search).get('auto') === '1';
    if(!connue || dejaRecharge){ enLigne.erreur = connue ? 'Impossible d’ouvrir la carte de l’hôte : rechargez la page (Ctrl+F5).' : 'Carte inconnue de cette version du jeu.'; try { await S.quitter(); } catch(err){} libererVerrouSiege(); rendreSalon(); return; }
    enLigne.info = 'Chargement de la carte de l’hôte (' + CARTES[d.carte].nom + ')…'; rendreSalon();
    // Connexion fermée sans annoncer de départ : la mémoire du siège reste, la page rechargée reprend le même siège.
    try { if(S.fermerSansPartir) await S.fermerSansPartir(); else await S.quitter(); } catch(err){}
    const p = new URLSearchParams(location.search);
    p.set('carte', d.carte); p.set('salon', nc.code); p.set('auto', '1');
    if(S.serveur && S.serveur.cle && S.serveur.cle !== 'boucle' && !p.get('srv')) p.set('srv', S.serveur.cle);
    location.href = location.pathname + '?' + p.toString();
    return;
  }
  if(d.empreinte && d.empreinte !== empreinteCarte()){
    enLigne.erreur = 'La carte de l’hôte diffère de la vôtre (version du jeu différente ?) : rechargez la page (Ctrl+F5).';
    try { await S.quitter(); } catch(err){} libererVerrouSiege(); rendreSalon(); return;
  }
  if(new URLSearchParams(location.search).get('auto')){ const p = new URLSearchParams(location.search); p.delete('auto'); history.replaceState(null, '', location.pathname + '?' + p.toString()); }
  // Code tapé à la main : l'adresse reçoit ?salon=, pour qu'un rechargement de la page (F5) ramène seul dans le salon
  // ou dans la partie, comme avec le lien d'invitation (le siège mémorisé fait le reste).
  try { const p = new URLSearchParams(location.search); if(p.get('salon') !== nc.code){ p.set('salon', nc.code); history.replaceState(null, '', location.pathname + '?' + p.toString().replace(/=(?=&|$)/g, '')); } } catch(err){}
  enLigne.salon = S;
  if(!S.debut && enLigne.info === 'Retour dans la partie…') enLigne.info = '';   // simple retour dans le salon, partie non commencée
  // Retour dans une partie en cours : l'instantané complet et le rappel de pause envoyés par l'hôte à l'arrivée
  // peuvent précéder le démarrage du monde de l'invité (chargement) ; on garde le dernier pour demarrerInvite,
  // sinon, hôte en pause, l'invité resterait sans monde jusqu'à la reprise (défaut R2).
  enLigne.etatAvant = null; enLigne.pauseAvant = null;
  S.on('etat', s => { if(!enJeu) enLigne.etatAvant = s; });
  S.on('evenement', ev => { if(!enJeu && ev && ev.t === 'pause') enLigne.pauseAvant = ev.oui === true; });
  for(const ev of ['description', 'siege']) S.on(ev, () => { if(!enJeu && enLigne.salon === S) rendreSalon(); });
  S.on('fin', d => {
    if(enJeu) return finInviteReseau(d);
    libererVerrouSiege(S.code);   // fin du salon : verrou rendu, même si l'écran montre déjà autre chose
    if(enLigne.salon === S){ enLigne.salon = null; enLigne.erreur = d && d.message ? d.message : 'Le salon est fermé.'; rendreSalon(); }
  });
  S.on('debut', debut => { if(!enJeu && !lancementEnCours) lancerEnLigne(null, () => demarrerInvite(S, debut)); });
  const t = setInterval(() => { if(enLigne.salon !== S || enJeu){ clearInterval(t); return; } if(!document.querySelector('#ecranSalon select:focus')) rendreSalon(); }, 2000);
  rendreSalon();
  // Partie déjà en cours (retour après rechargement) : l'événement debut a pu partir avant nos écouteurs.
  if(S.debut && !enJeu && !lancementEnCours) lancerEnLigne(null, () => demarrerInvite(S, S.debut), true);
}
// Réponse des autres onglets de ce navigateur (BroadcastChannel, créé seulement en ligne).
let canalOnglets = null;
function reseauOnglets(){
  if(canalOnglets || typeof BroadcastChannel !== 'function') return canalOnglets;
  canalOnglets = new BroadcastChannel('frontDeSel.reseau');
  canalOnglets.onmessage = ev => {
    const m = ev.data, S = enLigne.salon || salonInvite;
    if(m && m.q === 'qui' && S && S.role === 'invite' && S.code === m.code && !S.fini) canalOnglets.postMessage({r:'moi', code:m.code, id:S.id});
  };
  return canalOnglets;
}
// Verrou du siège (Web Locks, défaut des deux onglets du 14 novembre 2026) : pris par l'onglet qui entre dans un salon
// et tenu toute sa vie ; le navigateur le libère à la fermeture ou au rechargement de l'onglet. Un onglet figé ou
// occupé le garde (la question par BroadcastChannel, elle, exigeait une réponse en 250 ms). Rend true (pris), false
// (tenu par un autre onglet) ou null (pas de verrous dans ce navigateur : on se rabat sur BroadcastChannel).
let verrouSiege = null;
function prendreVerrouSiege(code){
  if(!(navigator.locks && typeof navigator.locks.request === 'function')) return Promise.resolve(null);
  if(verrouSiege && verrouSiege.code === code) return Promise.resolve(true);
  libererVerrouSiege();   // verrou d'un autre salon (code différent) : rendu avant d'en prendre un nouveau
  return new Promise(ok => {
    let relacher = null;
    const tenu = new Promise(r => { relacher = r; });
    navigator.locks.request('frontDeSel.siege.' + code, {ifAvailable:true}, verrou => {
      if(!verrou){ ok(false); return; }
      verrouSiege = {code, liberer:() => { verrouSiege = null; relacher(); }};
      ok(true);
      return tenu;
    }).catch(() => ok(null));
  });
}
// code (facultatif) : ne rend le verrou que s'il est celui de ce salon.
function libererVerrouSiege(code){ if(verrouSiege && (code == null || verrouSiege.code === code)) verrouSiege.liberer(); }
async function identifiantPrisParUnAutreOnglet(code){
  const v = await prendreVerrouSiege(code);
  if(v !== null) return !v;
  const memo = memoireSiege(code), id = memo ? memo.id : null;   // jamais le jeton (reseau.js le garde)
  const c = reseauOnglets();
  if(!id || !c) return Promise.resolve(false);
  return new Promise(ok => {
    const f = ev => { if(ev.data && ev.data.r === 'moi' && ev.data.code === code && ev.data.id === id){ c.removeEventListener('message', f); ok(true); } };
    c.addEventListener('message', f);
    c.postMessage({q:'qui', code});
    setTimeout(() => { c.removeEventListener('message', f); ok(false); }, 250);
  });
}
// Description de la partie ('debut') contrôlée avec les tables du jeu (défaut S1) : camp parmi J, I, K, L (distincts),
// faction Halden ou Karsk, équipe A-D, emplacement entier distinct de la carte, pseudonyme nettoyé ; la couleur
// n'est jamais reprise. Renvoie la liste des camps, ou null si la description ne tient pas.
// (26 novembre 2026, grande carte en ligne : sur une carte de plus de quatre emplacements, jusqu'à 8 camps parmi J, I,
// K, L, M, O, P, Q et équipes A-H ; 4 humains au plus (camps sans ia) ; ailleurs, comme avant.)
function campsDuDebut(debut){
  const max = campsMaxEnLigne(CARTE), admis = CAMPS_JOUEURS.slice(0, max), EQ = equipesEnLigne(CARTE);
  if(!debut || typeof debut !== 'object' || !Array.isArray(debut.camps) || debut.camps.length < 2 || debut.camps.length > max) return null;
  if(debut.carte != null && (!CARTE || debut.carte !== CARTE.id)) return null;
  if(carteHorsLigne(CARTE)) return null;   // carte hors ligne : jamais en ligne
  if(debut.camps.filter(k => !(k && k.ia === true)).length > HUMAINS_MAX_EN_LIGNE) return null;
  const nbEmpl = emplacementsCarte(CARTE).length, vusId = new Set(), vusEmpl = new Set(), liste = [];
  for(const k of debut.camps){
    if(!k || typeof k !== 'object' || !admis.includes(k.id) || vusId.has(k.id)) return null;
    if(k.faction !== 'halden' && k.faction !== 'karsk') return null;
    if(!EQ.includes(k.equipe)) return null;
    if(!entierEntre(k.emplacement, 0, nbEmpl - 1) || vusEmpl.has(k.emplacement)) return null;
    vusId.add(k.id); vusEmpl.add(k.emplacement);
    const pseudo = typeof k.pseudo === 'string' ? Reseau.nettoyerPseudo(k.pseudo) : '';
    liste.push({id:k.id, faction:k.faction, equipe:k.equipe, ia:k.ia === true, emplacement:k.emplacement, pseudo:pseudo || null});
  }
  return liste;
}
function demarrerInvite(S, debut){
  const liste = campsDuDebut(debut);
  if(!liste || !liste.some(k => k.id === S.camp)){ afficherInterruption('Description de la partie illisible.'); try { S.quitter(); } catch(err){} return; }
  surprise.demandee = false;
  // Galeries de tir (20 novembre 2026) : réglage de l'hôte, porté par les données de lancement (aussi au retour dans
  // une partie en cours) ; toute autre valeur que true : faux. Charge des collecteurs et réserves de départ de même
  // (29 novembre 2026, lot « confort »).
  const reglagesHote = appliquerReglagesInvite(debut);
  preparerMondeInvite(liste, S.camp);
  const empl = emplacementsCarte(CARTE);
  for(const k of liste){ pouvoirsActifs[k.id] = true; pseudosEnLigne[k.id] = k.pseudo || null; if(empl[k.emplacement]) basesCarte[k.id] = empl[k.emplacement]; }
  modeReseau = 'invite';
  Object.assign(enLigne, {finMontree:false, spectateur:false, injoignable:false, deconnecte:false, pasT:performance.now(), issueFin:null, bilan:null, finConfirmee:false, equipeFin:null});
  brancherInvite(S);
  // Pause d'abord, instantané ensuite : l'état de pause porté par l'instantané (le plus sûr) a le dernier mot.
  if(enLigne.pauseAvant != null){ recevoirEvenementInvite({t:'pause', oui:enLigne.pauseAvant}); enLigne.pauseAvant = null; }
  if(enLigne.etatAvant){ recevoirInstantane(enLigne.etatAvant); enLigne.etatAvant = null; }
  S.on('evenement', ev => {
    if(ev.t === 'pause' && ev.rappel !== true) message(ev.oui === true ? 'L’hôte a mis la partie en pause.' : 'La partie reprend.', 'info');
  });
  S.on('hoteInjoignable', () => { enLigne.injoignable = true; });
  S.on('hoteRetrouve', () => { enLigne.injoignable = false; });
  S.on('deconnecte', () => { enLigne.deconnecte = true; });
  S.on('reconnecte', () => { enLigne.deconnecte = false; });
  el('menu').classList.add('cache');
  for(const id of ['barre', 'panneau', 'mini']) el(id).classList.remove('cache');
  el('bAbandon').textContent = 'Quitter';
  enJeu = true;
  construireBarrePouvoirs();
  R3D.vue.distance = 820;
  const b = basesCarte[S.camp]; if(b) centrerSur((b.c + 1.5)*TUILE, (b.r + 1.5)*TUILE + 120);
  construireBandeauCamps();
  jouerMusique('calme');
  demarrerMinuteurReseau();
  message(CARTE.nom + ' : partie en ligne. Vous jouez le camp ' + nomCamp(S.camp).toLowerCase() + ' (' + FACTIONS[camps[S.camp].faction].nom + ').', 'succes');
  if(galeriesEnLigne) message(MESSAGE_GALERIES_EN_LIGNE, 'info');
  const mr = messageReglagesEnLigne(reglagesHote); if(mr) message(mr, 'info');
}
const MESSAGE_GALERIES_EN_LIGNE = 'Galeries de tir activées par l’hôte : chaque camp peut bâtir sa galerie (missiles légers ou lourd), ses Batteries Parasol et Zénith et ses radars.';
function finInviteReseau(d){
  const motif = d && d.motif;
  // La partie est finie pour cet onglet : le verrou du siège est rendu (un autre onglet ne se croira pas doublon).
  libererVerrouSiege(salonInvite && salonInvite.code);
  if(motif === 'fin'){
    // Fin confirmée par reseau.js (message privé « fin » de l'hôte, rattrapage privé, ou silence de l'hôte après
    // l'annonce) : les éliminations lues font foi tout de suite.
    enLigne.finConfirmee = true;
    // Équipe gagnante annoncée par l'hôte (lettre A-D contrôlée) : elle décide de l'issue affichée (verifierFinEnLigne).
    const eqG = d.donnees && equipesEnLigne(CARTE).includes(d.donnees.equipe) ? d.donnees.equipe : null;   // (A-H sur la grande carte)
    enLigne.equipeFin = eqG;
    if(!enLigne.finMontree){ try { verifierFin(); } catch(err){} }
    // Filet (dernier instantané perdu, erreur ci-dessus) : l'issue se lit quand même dans l'équipe annoncée.
    if(!enLigne.finMontree && eqG && camps[campLocal()]){
      const victoire = equipeDe(campLocal()) === eqG, F = faction(campLocal());
      enLigne.finMontree = true; partieFinie = true;
      enLigne.issueFin = {victoire, texte:victoire ? F.victoire : F.defaite, t:enLigne.bilan && enLigne.bilan.temps != null ? enLigne.bilan.temps : temps};
      rendreFinEnLigne(); el('fin').classList.remove('cache');
      jouerMusique(victoire ? 'victoire' : 'defaite');
    }
    if(!enLigne.finMontree) afficherInterruption('La partie est terminée.');
    return;
  }
  const textes = {ferme:'L’hôte a fermé la partie.', hoteParti:'L’hôte a quitté la partie : elle se termine pour tous.',
    hoteInjoignable:'L’hôte ne donne plus de nouvelles depuis une minute : la partie est terminée.', confie:'Votre camp a été confié à l’ordinateur (absence de plus de 2 minutes).',
    expulse:'L’hôte vous a retiré de la partie.',
    connexionPerdue:'Votre connexion au serveur est coupée depuis plus de deux minutes : la partie continue sans vous et votre camp passe à l’ordinateur.',
    sansSiege:'L’hôte ne vous compte plus parmi les joueurs : votre place dans cette partie a été libérée.'};
  afficherInterruption(textes[motif] || (d && d.message) || 'La partie est interrompue.');
}
// Pas de l'invité : appelé par la boucle d'affichage, et, onglet caché, par le minuteur du Worker.
function pasInvite(dt){ enLigne.pasT = performance.now(); avancerInvite(dt); }

// ---------- Onglet caché : minuteur du Worker (non bridé), rendu sauté ----------
function demarrerMinuteurReseau(){
  if(enLigne.arret) enLigne.arret();
  enLigne.titre = document.title;
  enLigne.arret = Reseau.minuteur(50, () => {
    const t = performance.now();
    if(t - enLigne.rafT < 150) return;   // la boucle d'affichage tourne : rien à faire
    try {
      if(modeReseau === 'hote') avancerHote(t);
      else if(modeReseau === 'invite') pasInvite(Math.min(0.25, Math.max(0, (t - enLigne.pasT)/1000)));
    } catch(err){ console.warn('[Réseau] pas en arrière-plan :', err); }
  });
}
document.addEventListener('visibilitychange', () => {
  if(modeReseau !== 'hote' || !enJeu) return;
  if(document.hidden){ enLigne.cacheT = performance.now(); document.title = 'Ordre and Command : IA RISE — partie hébergée en cours'; }
  else {
    document.title = enLigne.titre || 'Ordre and Command : IA RISE';
    if(enLigne.cacheT && performance.now() - enLigne.cacheT > 2000) message('La partie a continué pendant que cet onglet était caché : ne le fermez pas, elle tourne sur votre navigateur.', 'info');
    enLigne.cacheT = 0;
  }
});

// ---------- État de la connexion (bandeau discret, touche F8) ----------
function majEtatReseau(){
  const z = el('etatReseau'); if(!z) return;
  if(!enJeu || !(modeReseau === 'hote' || modeReseau === 'invite')){ z.classList.add('cache'); return; }
  let t = '', alerte = false;
  if(modeReseau === 'hote' && salonHote){
    const L = salonHote.listeSieges().filter(s => s.type === 'humain' && !s.hote && s.id);
    const partis = L.filter(s => s.presence && s.presence !== 'la');
    t = 'En ligne · hôte · salon ' + salonHote.codeAffiche + ' · ' + (L.length + 1) + ' joueurs · gardez cet onglet ouvert';
    if(partis.length){ alerte = true; t = partis.map(s => s.pseudo + ' déconnecté (confié dans ' + Math.max(0, Math.ceil((Reseau.REGLAGES.delaiConfieMs - s.horsLigneDepuisMs)/1000)) + ' s)').join(' · '); }
    if(enLigne.suspendu){ alerte = true; t = 'Connexion au serveur perdue : partie suspendue, reconnexion…'; }
    if(enPause) t += ' · en pause';
  } else if(modeReseau === 'invite' && salonInvite){
    const l = salonInvite.latence();
    t = 'En ligne · ' + (l == null ? 'latence : mesure…' : 'latence ' + Math.round(l) + ' ms') + (enLigne.spectateur ? ' · spectateur' : '') + (enPause ? ' · pause (hôte)' : '');
    if(enLigne.injoignable){ alerte = true; t = 'Hôte injoignable : attente de son retour…'; }
    if(enLigne.deconnecte){ alerte = true; t = 'Connexion perdue : reconnexion…'; }
  }
  z.classList.remove('cache'); z.classList.toggle('alerte', alerte);
  ecrireTexte(z, t);
}
function lignesPerfReseau(){
  const ko = v => (v/1024).toFixed(1) + ' Ko/s';
  // Messages jetés par la vérification du sceau (reseau.js, statistiques().sceau) : nombres seulement. Les corps
  // vides (effacement normal d'un message conservé, par exemple la présence d'un invité qui part) ne sont pas comptés.
  const jetes = st => {
    const r = st && st.sceau && st.sceau.rejets || {}, n = k => Number.isInteger(r[k]) && r[k] > 0 ? r[k] : 0;
    const sans = n('sceau') + n('taille') + n('sujet') + n('exception'), rejoues = n('rejeu');
    return sans || rejoues ? ' · messages jetés : ' + sans + ' sans sceau valable, ' + rejoues + ' rejoués' : '';
  };
  try {
    if(modeReseau === 'hote' && salonHote){
      const d = salonHote.debit(), lat = salonHote.listeSieges().filter(s => !s.hote && s.id).map(s => s.pseudo + ' ' + (s.rtt == null ? '?' : Math.round(s.rtt)) + ' ms');
      return ['réseau : hôte · ' + (salonHote.serveur.nom || salonHote.serveur.url) + ' · envoi ' + ko(d.envoi.octetsParS) + ' · reçu ' + ko(d.reception.octetsParS),
        'aller-retour : ' + (lat.join(', ') || '—') + ' · ordres reçus ' + hoteReseau.ordres.recus + ' (refusés ' + hoteReseau.ordres.refuses + ')'
          + (salonHote.stats.ordres.rejets.doublon ? ' · doublons jetés ' + salonHote.stats.ordres.rejets.doublon + ' (anomalie si répété)' : '')
          + jetes(salonHote.statistiques())];
    }
    if(modeReseau === 'invite' && salonInvite){
      const d = salonInvite.debit(), s = salonInvite.statistiques(), l = salonInvite.latence();
      return ['réseau : invité · ' + (salonInvite.serveur.nom || salonInvite.serveur.url) + ' · aller-retour ' + (l == null ? '?' : Math.round(l) + ' ms') + ' · reçu ' + ko(d.reception.octetsParS),
        'instantanés : ' + s.instantanes.appliques + ' appliqués / ' + s.instantanes.recus + ' reçus · événements perdus ' + s.evenements.perdus
          + (s.evenements.conflits ? ' · conflits ' + s.evenements.conflits : '') + (s.ignores.finForgee ? ' · fins forgées ignorées ' + s.ignores.finForgee : '')
          + (s.ordres.recalages ? ' · ordres recalés ' + s.ordres.recalages : '') + jetes(s)];
    }
  } catch(err){}
  return [];
}

// ---------- Boutons de l'écran de l'escarmouche ----------
{
  const bH = el('bHeberger'), bR = el('bRejoindre');
  if(bH) bH.onclick = () => { enLigne.erreur = ''; enLigne.info = ''; if(!enLigne.config) enLigne.config = configSalonDefaut(); montrerSalon('heberger'); };
  if(bR) bR.onclick = () => { enLigne.erreur = ''; enLigne.info = ''; enLigne.codeSaisi = ''; montrerSalon('rejoindre'); };
}

lancement();
