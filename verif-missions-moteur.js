'use strict';
/* =====================================================================
   Outil de contrôle (auteur des missions Halden) — à coller ou charger
   dans la console d'une page front-de-sel.html?mission=<id> une fois la
   carte chargée par le moteur. Contrôle, sur la VRAIE grille du moteur
   (rochers aléatoires compris) :
   - que les bâtiments et unités de départ sont sur des tuiles libres ;
   - que les points clés (zones, renforts, chemins) sont atteignables
     depuis le départ du joueur, avec la recherche de chemin du moteur.
   Renvoie la liste des problèmes (vide = tout va bien).
   Contient aussi, plus bas, les outils de contrôle de l'escarmouche et
   de l'aviation (testerEscarmouche, duelAerien), à lancer depuis la
   page d'accueil.
   ===================================================================== */
// ---------------------------------------------------------------------
//  Partie simulée sans rendu (utile quand le rendu 3D est indisponible) :
//  demarrerMission() puis simuler(secondes, robot) ; le journal SIMLOG
//  note chaque changement d'état des objectifs et la fin de mission.
//  « robot » est une fonction appelée chaque seconde de jeu pour donner
//  des ordres au camp J, comme le ferait un joueur.
// ---------------------------------------------------------------------
var SIMLOG = [];
function simuler(duree, robot){
  const dt = 0.05; let etatPrec = '';
  for(let k = 0; k < duree/dt; k++){
    try { miseAJour(dt); } catch(e){ SIMLOG.push('ERREUR t=' + temps.toFixed(1) + ' ' + e.message); return; }
    if(k % 20 === 0 && robot) robot();
    const etat = MS.objectifs.filter(o => o.visible).map(o => o.id + ':' + o.etat).join(' ');
    if(etat !== etatPrec){ SIMLOG.push(Math.round(temps) + 's ' + etat); etatPrec = etat; }
    if(MS.fin){ SIMLOG.push(Math.round(temps) + 's FIN ' + (MS.fin.victoire ? 'victoire' : 'défaite ' + (MS.fin.texte || ''))); return; }
  }
}
// Outils pour écrire un robot
const robotJ = () => ents.filter(e => e.camp === 'J' && !e.mort);
// Ordres du robot (novembre 2026, étape 1 du multijoueur) : comme un joueur, il passe par
// executerOrdre('J', ordre). OPTIONS_ROBOT.direct (comparaisons d'empreintes) : true = ancien robot, qui
// écrit directement dans les entités (fonction « direct ») ; 'imite' = ancien robot plus les écritures que
// l'exécution de l'ordre fait en plus (fonction « ajout »), pour prouver que l'écart vient de là.
// ROBOT_REFUS compte les ordres refusés par motif.
window.ROBOT_REFUS = {};
function ordreRobot(ordre, direct, ajout){
  const m = typeof OPTIONS_ROBOT !== 'undefined' && OPTIONS_ROBOT.direct;
  if(m && direct){ direct(); if(m === 'imite' && ajout) ajout(); return true; }
  const r = executerOrdre('J', ordre);
  if(!r.ok) ROBOT_REFUS[r.motif] = (ROBOT_REFUS[r.motif] || 0) + 1;
  return r.ok;
}
// Raccourcis : mise en file, chantier, attaque-déplacement d'une unité, clic droit d'une unité sur une entité.
const robotCommander = (b, t) => ordreRobot({type:'produire', batId:b.id, unite:t}, () => commander(b, t));
const robotConstruire = (type, c, r, o) => ordreRobot({type:'construire', bat:type, c, r, ouvrierIds:[o.id]}, () => construireBatiment('J', type, c, r, [o]));
const robotAttaqueDeplacement = (u, x, y) => ordreRobot({type:'attaqueDeplacement', ids:[u.id], x, y, cibleId:null},
  () => { u.ordre = {type:'attaqueDeplacement', x, y}; }, () => { u.cible = null; u.chemin = null; });
const robotPouvoir = (cle, x, y) => ordreRobot(x == null ? {type:'pouvoir', cle} : {type:'pouvoir', cle, x, y}, () => activerPouvoir('J', cle, x, y));
// Économie à collecteurs (novembre 2026) : les ouvriers ne récoltent plus. Le robot garde quatre
// ouvriers (chantiers, réparations) et rachète ses collecteurs jusqu'à trois, qui travaillent seuls.
// « armee » ne contient que des unités armées (ni ouvriers ni collecteurs).
const ROBOT_COLLECTEURS = 3, ROBOT_OUVRIERS = 4;
function robotEconomie(){
  const uns = robotJ().filter(e => e.est === 'unite'), ouv = uns.filter(u => u.def.ouvrier);
  const qg = robotJ().find(b => b.type === 'qg');
  const coll = uns.filter(u => u.def.collecteur).length + (qg ? qg.file.filter(t => t === 'collecteur').length : 0);
  if(qg && !qg.enCours && qg.file.length < 1){
    if(coll < ROBOT_COLLECTEURS && noeuds.some(n => n.reste > 0) && camps.J.reserves >= UNITES.collecteur.cout) robotCommander(qg, 'collecteur');
    else if(ouv.length < ROBOT_OUVRIERS && camps.J.reserves >= 50) robotCommander(qg, FACTIONS[camps.J.faction].ouvrier);
  }
  // Ouvriers inoccupés : ils réparent ce qui est entamé (clic droit sur le bâtiment).
  for(const o of ouv) if(!o.ordre){ const b = batimentAReparer(o, 1400); if(b) ordreRobot({type:'droit', ids:[o.id], x:b.x, y:b.y, cibleId:b.id},
    () => { o.ordre = {type:'reparer', bat:b}; }, () => { o.chemin = null; }); }
  return {qg, ouv, armee: uns.filter(u => !u.def.ouvrier && !u.def.collecteur)};
}
function robotBatir(type, pres){
  const bats = robotJ().filter(b => b.est === 'batiment');
  if(bats.some(b => b.type === type)) return;
  const D = BATIMENTS[type]; if(camps.J.reserves < D.cout) return;
  if(D.requiert && !bats.some(b => b.type === D.requiert && !b.enCours)) return;
  const o = robotJ().find(u => u.est === 'unite' && u.def.ouvrier); if(!o) return;
  const p = trouverEmplacement(type, pres || bats[0]); if(p) robotConstruire(type, p.c, p.r, o);
}
function robotProduire(type){
  for(const b of robotJ()) if(b.est === 'batiment' && !b.enCours && b.file.length < 2){
    const prod = FACTIONS[camps.J.faction].production[b.type] || [];
    // Commande seulement si les réserves suffisent (sinon commander() afficherait « Réserves
    // insuffisantes » à chaque passage du robot et fausserait le relevé des messages).
    // Même précaution pour un aéroport complet (trois places : avions présents + commandés).
    if(!prod.includes(type) || !UNITES[type] || camps.J.reserves < UNITES[type].cout) continue;
    if(UNITES[type].avion && (typeof aeroportPlein === 'function' ? aeroportPlein(b) : avionsDe(b).length + b.file.length >= PLACES_AEROPORT.length)) continue;
    if(UNITES[type].forme === 'helico' && typeof helicosPlein === 'function' && helicosPlein(b)) continue;   // quatre par aéroport
    robotCommander(b, type);
  }
}
function robotAttaquer(unites, x, y){
  for(const u of unites) if(!u.ordre && !u.cible){ const ax = x + (Math.random()-.5)*100, ay = y + (Math.random()-.5)*100; robotAttaqueDeplacement(u, ax, ay); }
}

// Frappe de précision sur la première cible d'un type donné proche de l'armée.
function robotFrappe(armee, types){
  if(camps.J.faction !== 'halden' || camps.J.points < 3) return;
  const c = ents.find(e => e.camp === 'I' && !e.mort && types.includes(e.type) && armee.some(u => Math.hypot(u.x-e.x, u.y-e.y) < 450));
  if(c) robotPouvoir('frappe', c.x, c.y);
}
// Esquive (missions Karsk) : comme un joueur qui voit le marqueur d'une Frappe ou d'un Essaim
// Halden au sol, les unités prises dans le cercle s'en écartent (2,2 s de préavis pour l'Essaim,
// 1,2 s pour la Frappe ; le robot ne regarde qu'une fois par seconde, l'esquive reste partielle).
// Renvoie la liste des unités libres (celles qui n'esquivent pas).
function robotEsquive(armee){
  for(const m of effets) if(m.type === 'marqueur' && (m.pouvoir === 'essaim' || m.pouvoir === 'frappe'))
    for(const u of armee){
      const d = Math.hypot(u.x-m.x, u.y-m.y);
      if(d > m.r + 30 || u.esquiveT > temps) continue;
      const a = d > 1 ? Math.atan2(u.y-m.y, u.x-m.x) : Math.random()*Math.PI*2;
      u.ordre = {type:'aller', x:m.x + Math.cos(a)*(m.r + 90), y:m.y + Math.sin(a)*(m.r + 90)};
      u.cible = null; u.chemin = null; u.esquiveT = temps + 4;
    }
  return armee.filter(u => !(u.esquiveT > temps));
}
// Chantier abandonné (missions Karsk) : robotBatir prend le premier ouvrier venu, qui peut être
// celui d'un chantier en cours ; le chantier resterait alors inachevé. Comme un joueur qui le
// voit, on y renvoie un ouvrier. Renvoie vrai s'il y a un chantier en cours.
function robotChantiers(){
  const ch = robotJ().filter(b => b.est === 'batiment' && b.enCours);
  for(const b of ch) if(!robotJ().some(u => u.ordre && u.ordre.type === 'construire' && u.ordre.bat === b)){
    const o = robotJ().filter(u => u.est === 'unite' && u.def.ouvrier).sort((a,c) => Math.hypot(a.x-b.x,a.y-b.y) - Math.hypot(c.x-b.x,c.y-b.y))[0];
    if(o) ordreRobot({type:'droit', ids:[o.id], x:b.x, y:b.y, cibleId:b.id}, () => { o.ordre = {type:'construire', bat:b}; o.chemin = null; o.cible = null; });
  }
  return ch.length > 0;
}
// Robots « joueur moyen » des missions Halden (ils ne font pas de micro-gestion).
const ROBOTS = {
  'halden-1': (() => { let phare = false; return () => {
    const {qg, armee} = robotEconomie();
    const esc = armee.filter(u => u.nom === 'escouade'), autres = armee.filter(u => u.nom !== 'escouade');
    if(!qg){ robotAttaquer(esc, 2000, 1100); return; }
    for(const u of esc) if(!u.ordre && !u.cible && Math.hypot(u.x-2000, u.y-1130) > 200) u.ordre = {type:'attaqueDeplacement', x:2000, y:1130};
    robotBatir('caserne', qg); robotProduire('operateur');
    const menace = ents.find(e => e.camp === 'I' && !e.mort && e.est === 'unite' && Math.hypot(e.x-qg.x, e.y-qg.y) < 600);
    if(menace) for(const u of autres) if(!u.cible) u.ordre = {type:'attaqueDeplacement', x:menace.x, y:menace.y};
    if(!phare && autres.length){ phare = true; autres[0].ordre = {type:'aller', x:1000, y:1680}; }
    if(autres.filter(u => !u.ordre && !u.cible).length >= 9) robotAttaquer(autres, 2700, 480);
    robotFrappe(autres, ['bunker', 'caserne', 'depot']);
  }; })(),
  'halden-2': () => {
    const {qg, armee} = robotEconomie();
    if(qg){ robotBatir('caserne', qg); robotBatir('usine', qg); }
    robotProduire('lynx'); if(camps.J.reserves > 400) robotProduire('operateur');
    const conv = ents.filter(e => e.nom === 'convoi' && !e.mort);
    if(!conv.length) return;
    const cx = conv.reduce((s,e) => s+e.x, 0)/conv.length, cy = conv.reduce((s,e) => s+e.y, 0)/conv.length;
    const o = conv[0].ordre && conv[0].ordre.points ? conv[0].ordre.points[conv[0].ordre.i || 0] : null;
    let tx = cx, ty = cy;
    if(o){ const d = Math.hypot(o.x-cx, o.y-cy) || 1; tx = cx + (o.x-cx)/d*Math.min(250, d); ty = cy + (o.y-cy)/d*Math.min(250, d); }
    const barrage = MS.objectifs.find(x => x.id === 'barrage' && x.etat === 'actif');
    if(barrage && armee.length >= 12){ tx = 2520; ty = 800; }
    for(const u of armee) if(!u.cible && (!u.ordre || Math.hypot(u.ordre.x-tx, u.ordre.y-ty) > 150) && Math.hypot(u.x-tx, u.y-ty) > 160)
      u.ordre = {type:'attaqueDeplacement', x:tx + (Math.random()-.5)*120, y:ty + (Math.random()-.5)*120};
    robotFrappe(armee, ['bunker', 'grele', 'ours']);
  },
  'halden-3': () => {
    const {qg, armee} = robotEconomie();
    if(qg){ robotBatir('usine', qg); }
    robotProduire('lynx'); robotProduire('operateur');
    if(MS.autorises && MS.autorises.unites && MS.autorises.unites.has('bastion')) robotProduire('bastion');
    const tenir = MS.objectifs.find(x => x.id === 'tenir' && x.etat === 'actif');
    let [tx, ty] = tenir ? [1400, 1000] : (armee.length >= 16 ? [1950, 1000] : [1400, 1000]);
    const menace = qg && ents.find(e => e.camp === 'I' && !e.mort && e.est === 'unite' && Math.hypot(e.x-qg.x, e.y-qg.y) < 700);
    if(menace){ tx = menace.x; ty = menace.y; }
    // Comme un joueur qui écoute la radio : à l'annonce du Marteau (déclencheur « marteauAnnonce »,
    // pouvoir 6 s plus tard, impacts de +8,6 s à +11,9 s, jusqu'à 300 px de 1420, 1000), sortie de
    // la zone vers l'ouest (x ≈ 1060, hors d'atteinte), puis retour sur la zone (cible habituelle).
    // Retour à +12 s plutôt qu'à +9 s : à +9 s, les unités revenaient sous les derniers impacts.
    const annonce = MS.declencheurs.find(d => d.id === 'marteauAnnonce');
    if(annonce && annonce.executeT != null && temps - annonce.executeT < 12){
      for(const u of armee) if(Math.hypot(u.x-1420, u.y-1000) < 330 && (!u.ordre || u.ordre.type !== 'aller' || u.ordre.x > 1100))
        { u.ordre = {type:'aller', x:1060 + (Math.random()-.5)*80, y:1000 + (Math.random()-.5)*160}; u.cible = null; u.chemin = null; }
      return;
    }
    // Comme la radio le demande (« allez la chercher ») : une Grêle qui pilonne la zone est prise en
    // chasse par les Lynx les plus proches (4 au plus). Sans cela, une seule Grêle tuait 15 à 19
    // unités groupées sur la zone en 30 s, et le robot perdait une partie sur deux.
    const grele = ents.find(e => e.camp === 'I' && !e.mort && e.type === 'grele' && Math.hypot(e.x-1420, e.y-1000) < 900);
    if(grele){
      const chasseurs = armee.filter(u => u.type === 'lynx').sort((a,b) => Math.hypot(a.x-grele.x,a.y-grele.y) - Math.hypot(b.x-grele.x,b.y-grele.y)).slice(0, 4);
      for(const u of chasseurs) if(!u.ordre || u.ordre.type !== 'attaquer' || u.ordre.cible !== grele){ u.ordre = {type:'attaquer', cible:grele}; u.chemin = null; }
    }
    for(const u of armee) if(!u.cible && Math.hypot(u.x-tx, u.y-ty) > 170 && (!u.ordre || Math.hypot(u.ordre.x-tx, u.ordre.y-ty) > 150))
      u.ordre = {type:'attaqueDeplacement', x:tx + (Math.random()-.5)*160, y:ty + (Math.random()-.5)*160};
    robotFrappe(armee, ['bunker', 'ours', 'grele']);
  },
  'halden-4': () => {
    const {qg, armee} = robotEconomie();
    if(qg){ robotBatir('usine', qg); robotBatir('relais', qg); }
    robotProduire('bastion'); robotProduire('lynx'); if(camps.J.reserves > 600) robotProduire('operateur');
    const menace = qg && ents.find(e => e.camp === 'I' && !e.mort && e.est === 'unite' && Math.hypot(e.x-qg.x, e.y-qg.y) < 700);
    let tx, ty;
    if(menace){ tx = menace.x; ty = menace.y; }
    else if(armee.length >= 28){
      const c = ents.filter(e => e.camp === 'I' && !e.mort && e.est === 'batiment').sort((a,b) => Math.hypot(a.x-400,a.y-1000) - Math.hypot(b.x-400,b.y-1000))[0];
      if(c){ tx = c.x; ty = c.y; }
    }
    if(tx != null) for(const u of armee) if(!u.cible && (!u.ordre || Math.hypot(u.ordre.x-tx, u.ordre.y-ty) > 200))
      u.ordre = {type:'attaqueDeplacement', x:tx + (Math.random()-.5)*120, y:ty + (Math.random()-.5)*120};
    // Frappe : jamais à moins de 250 px de la station (consigne de la mission)
    const st = ents.find(e => e.nom === 'stationUsine');
    const c = ents.find(e => e.camp === 'I' && !e.mort && ['bunker','ours','grele'].includes(e.type) && armee.some(u => Math.hypot(u.x-e.x, u.y-e.y) < 450) && (!st || Math.hypot(st.x-e.x, st.y-e.y) > 250));
    if(c && camps.J.points >= 3) robotPouvoir('frappe', c.x, c.y);
  },
  // Karsk 1 (novembre 2026) : comme la radio l'enseigne. Conscrits au rassemblement, Grêle sur
  // les tourelles (à 400 m), assaut de la caserne une fois les tourelles tombées ; puis base
  // (caserne, dépôt), conscrits, Renforts, et la patrouille reçue près du QG.
  'karsk-1': () => {
    const uns = robotJ().filter(e => e.est === 'unite');
    const qg = robotJ().find(b => b.type === 'qg');
    const greles = uns.filter(u => u.type === 'grele'), cons = uns.filter(u => u.type === 'conscrit');
    if(!qg){
      const tours = ents.filter(e => e.nom === 'poste' && !e.mort && e.type === 'tourelle');
      const caserne = ents.find(e => e.nom === 'poste' && !e.mort && e.type === 'caserne');
      for(const g of greles){
        const c = tours.sort((a,b) => Math.hypot(a.x-g.x,a.y-g.y) - Math.hypot(b.x-g.x,b.y-g.y))[0] || caserne;
        if(c && (!g.ordre || g.ordre.cible !== c)) g.ordre = {type:'attaquer', cible:c};
      }
      for(const u of cons) if(!u.cible){
        if(!tours.length && caserne){ if(!u.ordre || u.ordre.cible !== caserne) u.ordre = {type:'attaquer', cible:caserne}; }
        else if(!u.ordre && Math.hypot(u.x-1600, u.y-560) > 90) u.ordre = {type:'aller', x:1600 + (Math.random()-.5)*120, y:560 + (Math.random()-.5)*80};
      }
      return;
    }
    const {armee} = robotEconomie();
    if(!robotChantiers()){ robotBatir('caserne', qg); robotBatir('depot', qg); }
    robotProduire('conscrit');
    if(camps.J.points >= 3) robotPouvoir('renforts');
    const menace = ents.filter(e => e.camp === 'I' && !e.mort && e.est === 'unite' && Math.hypot(e.x-qg.x, e.y-qg.y) < 900)
      .sort((a,b) => (b.type === 'lynx') - (a.type === 'lynx'))[0];
    for(const u of armee) if(u.type !== 'grele'){
      if(menace){ if(!u.cible && (!u.ordre || u.ordre.cible !== menace)) u.ordre = {type:'attaquer', cible:menace}; }
      else if(!u.ordre && !u.cible && Math.hypot(u.x-qg.x, u.y-qg.y) > 250) u.ordre = {type:'aller', x:qg.x + (Math.random()-.5)*200, y:qg.y - 150 + (Math.random()-.5)*100};
    }
  },
  // Karsk 2 (novembre 2026) : défense de l'entrepôt. Économie, usine, deux bunkers près de
  // l'entrepôt, conscrits, Ours, Sentinelles dès leur déblocage ; l'armée se tient devant
  // l'entrepôt et charge tout ennemi à moins de 650 m de lui.
  'karsk-2': () => {
    const {qg, armee} = robotEconomie();
    robotChantiers();
    if(qg){ robotBatir('usine', qg); }
    const ent = ents.find(e => e.nom === 'entrepot' && !e.mort) || {x:1520, y:1200};
    const bunkers = robotJ().filter(b => b.type === 'bunker' && Math.hypot(b.x-ent.x, b.y-ent.y) < 300);
    const o = robotJ().find(u => u.est === 'unite' && u.def.ouvrier && !u.enConstruction);
    if(bunkers.length < 2 && !robotJ().some(b => b.type === 'bunker' && b.enCours) && camps.J.reserves >= BATIMENTS.bunker.cout + 100 && o){
      const p = trouverEmplacement('bunker', {x:ent.x + (bunkers.length ? 160 : -160), y:ent.y + 120});
      if(p) robotConstruire('bunker', p.c, p.r, o);
    }
    if(autorise('unites', 'sentinelle') && armee.filter(u => u.type === 'sentinelle').length < 4) robotProduire('sentinelle');
    if(camps.J.reserves > 250) robotProduire('ours');
    robotProduire('conscrit');
    if(camps.J.points >= 3) robotPouvoir('renforts');
    const menace = ents.filter(e => e.camp === 'I' && !e.mort && e.est === 'unite' && Math.hypot(e.x-ent.x, e.y-ent.y) < 650)
      .sort((a,b) => Math.hypot(a.x-ent.x,a.y-ent.y) - Math.hypot(b.x-ent.x,b.y-ent.y))[0];
    for(const u of armee){
      if(menace){ if(!u.cible && (!u.ordre || Math.hypot((u.ordre.x||0)-menace.x, (u.ordre.y||0)-menace.y) > 150)) u.ordre = {type:'attaqueDeplacement', x:menace.x, y:menace.y}; }
      else if(!u.ordre && !u.cible && Math.hypot(u.x-ent.x, u.y-ent.y-100) > 200) u.ordre = {type:'aller', x:ent.x + (Math.random()-.5)*300, y:ent.y + 100 + (Math.random()-.5)*120};
    }
  },
  // Karsk 4 : économie, armée lourde, défense de la base, assaut à 30 unités sur le bâtiment le plus
  // proche ; Grêle et Marteau jamais à moins de 380 px de la station (consigne de la mission).
  // Karsk 3 : une antenne après l'autre (Cabane, Est, Centre), armée groupée, Grêle derrière ;
  // retour à la base à l'alerte de la contre-attaque et tant qu'un ennemi la menace.
  // Révision de novembre 2026 (2e passe) : l'ancien robot fonçait sur l'antenne en passant sous les
  // tourelles et ne remplaçait pas ses Grêle ; il prenait la Cabane et le Centre en 2 min, puis
  // perdait armée sur armée devant l'Est (victoire à 25 min). Celui-ci abat d'abord les tourelles
  // qui gardent l'antenne visée, reconstruit ses Grêle et attend 22 unités pour les antennes suivantes.
  'karsk-3': () => {
    const eco = robotEconomie(), qg = eco.qg, armee = robotEsquive(eco.armee);
    if(qg && robotJ().filter(b => b.type === 'bunker').length < 2 && camps.J.reserves > 500) robotBatir('bunker', qg);
    if(armee.filter(u => u.type === 'sentinelle').length < 3) robotProduire('sentinelle');
    if(armee.filter(u => u.type === 'grele').length < 3) robotProduire('grele');
    if(camps.J.reserves > 300) robotProduire('ours');
    robotProduire('conscrit');
    if(camps.J.points >= 3 && qg) robotPouvoir('renforts');
    const base = qg || {x:400, y:400};
    const menace = ents.find(e => e.camp === 'I' && !e.mort && e.est === 'unite' && Math.hypot(e.x-base.x, e.y-base.y) < 750);
    const alerte = MS.declencheurs.find(d => d.id === 'contre_alerte');
    const colonne = alerte.executeT != null && ents.some(e => e.camp === 'I' && !e.mort && (e.nom === 'contre' || e.nom === 'contre_drones'));
    let tx, ty, cible = null;
    if(menace){ tx = menace.x; ty = menace.y; }
    else if(alerte.executeT != null && (temps - alerte.executeT < 40 || colonne)){ tx = base.x + 250; ty = base.y + 250; }
    // La Combe des Puits (1200 de réserves et deux Ours) dès que le Centre est tombé.
    else if(MS.objectifs.find(o => o.id === 'combe').etat === 'actif' && !ents.some(e => e.nom === 'antenne_centre' && !e.mort) && armee.length >= 14){
      tx = 1600; ty = 1650;
    }
    else if(armee.length >= (ents.some(e => e.nom === 'antenne_cabane' && !e.mort) ? 18 : 24)){
      const ant = ['antenne_cabane', 'antenne_est', 'antenne_centre'].map(n => ents.find(e => e.nom === n && !e.mort)).find(Boolean);
      if(ant){
        const tour = ents.filter(e => e.camp === 'I' && !e.mort && e.type === 'tourelle' && Math.hypot(e.x-ant.x, e.y-ant.y) < 350)
          .sort((a,b) => Math.hypot(a.x-base.x,a.y-base.y) - Math.hypot(b.x-base.x,b.y-base.y))[0];
        cible = tour || ant; tx = cible.x; ty = cible.y;
      }
    }
    if(tx == null) return;
    for(const u of armee){
      const d = Math.hypot(u.x-tx, u.y-ty);
      if(cible && d < 450 && (!u.ordre || u.ordre.type !== 'attaquer' || u.ordre.cible !== cible) && (!u.cible || u.cible.est === 'batiment')){ u.ordre = {type:'attaquer', cible}; u.cible = null; continue; }
      if(!u.cible && (!u.ordre || u.ordre.x == null || Math.hypot(u.ordre.x-tx, u.ordre.y-ty) > 200) && d > 180)
        u.ordre = {type:'attaqueDeplacement', x:tx + (Math.random()-.5)*120, y:ty + (Math.random()-.5)*120};
    }
  },
  // Révision de novembre 2026 : l'ancien robot (assaut à 40 unités sans attirer d'abord la
  // garnison) perdait toute son armée vers 4 min 30. Celui-ci suit le conseil de la radio : trois
  // conscrits servent d'appât au carrefour pour faire sortir la garnison, qu'on reçoit chez soi
  // (bunkers, hauteurs) ; l'assaut ne part qu'une fois la garnison battue, armée regroupée.
  'karsk-4': (() => { let phase = 'tenir', appat = null; return () => {
    const eco = robotEconomie(), qg = eco.qg, armee = robotEsquive(eco.armee);
    if(qg) robotBatir('depot', qg);
    if(qg && robotJ().filter(b => b.type === 'bunker').length < 2 && camps.J.reserves > 400) robotBatir('bunker', {x:1600, y:560});
    if(armee.filter(u => u.type === 'sentinelle').length < 5) robotProduire('sentinelle');
    if(armee.filter(u => u.type === 'grele').length < 4 && camps.J.reserves > 440) robotProduire('grele');
    if(camps.J.reserves > 300) robotProduire('ours');
    robotProduire('conscrit');
    if(camps.J.points >= 13) robotPouvoir('renforts');
    const st = ents.find(e => e.nom === 'station' && !e.mort);
    const loinStation = e => !st || Math.hypot(st.x-e.x, st.y-e.y) > 380;
    const sortie = MS.declencheurs.find(d => d.id === 'sortie_garnison').fait;
    const garnison = ents.filter(e => e.camp === 'I' && !e.mort && e.nom === 'garnison').length;
    if(!sortie && (armee.length >= 40 || temps > 330) && !appat){ appat = armee.filter(u => u.type === 'conscrit').slice(0, 3); for(const u of appat) u.ordre = {type:'aller', x:1600, y:700}; }
    if(sortie && appat && appat.length){ for(const u of appat) if(!u.mort) u.ordre = {type:'aller', x:1600, y:450}; appat = []; }
    const libres = armee.filter(u => u.type !== 'grele');
    // Assaut à 44 unités ; à 24 seulement quand il ne leur reste presque plus d'unités. Repli sous
    // 12 unités, sauf s'il n'y a plus personne pour contre-attaquer.
    const unitesI = ents.filter(e => e.camp === 'I' && !e.mort && e.est === 'unite').length;
    // Essai de novembre 2026 (2e passe) : avec un seuil à 44, l'armée plafonnait vers 30 unités
    // (réserves à sec) et l'assaut ne partait qu'à 25 min ; seuil ramené à 30 (18 si presque vide).
    if(phase === 'tenir' && sortie && garnison <= 2 && libres.length >= (unitesI < 5 ? 18 : 30)) phase = 'assaut';
    if(phase === 'assaut' && libres.length < 10 && unitesI >= 5) phase = 'tenir';
    window.R4etat = phase + ' garnison ' + garnison;
    const menace = ents.find(e => e.camp === 'I' && !e.mort && e.est === 'unite' && e.y < (phase === 'assaut' ? 2000 : 680));
    let tx, ty;
    if(menace){ tx = menace.x; ty = menace.y; }
    else if(phase === 'assaut'){
      const c = ents.filter(e => e.camp === 'I' && !e.mort && e.est === 'batiment').sort((a,b) => Math.hypot(a.x-1600,a.y-500) - Math.hypot(b.x-1600,b.y-500))[0];
      if(c){ tx = c.x; ty = c.y; }
    } else armee.forEach((u, i) => {
      // Trois postes espacés (la radio : « ne restez pas groupés ») : une armée en un seul tas
      // attirait l'Essaim ou la frappe de l'IA et fondait en quelques secondes.
      const [px, py] = [[1250, 430], [1600, 470], [1950, 430]][i % 3];
      if(!u.cible && !u.ordre && !(appat && appat.includes(u)) && Math.hypot(u.x-px, u.y-py) > 200)
        u.ordre = {type:'aller', x:px + (Math.random()-.5)*260, y:py + (Math.random()-.5)*160};
    });
    if(tx != null) for(const u of armee){
      if(appat && appat.includes(u)) continue;
      if(u.type === 'grele' && !loinStation({x:tx, y:ty})){ if(!u.ordre) u.ordre = {type:'aller', x:1600, y:600}; continue; }
      if(!u.cible && (!u.ordre || u.ordre.x == null || Math.hypot(u.ordre.x-tx, u.ordre.y-ty) > 200))
        u.ordre = {type:'attaqueDeplacement', x:tx + (Math.random()-.5)*120, y:ty + (Math.random()-.5)*120};
    }
    // Marteau : jamais à moins de 380 px de la station, ni sur ses propres unités.
    if(camps.J.points >= 10){
      const c = ents.find(e => e.camp === 'I' && !e.mort && loinStation(e) && armee.some(u => Math.hypot(u.x-e.x, u.y-e.y) < 500)
        && ents.filter(f => f.camp === 'I' && !f.mort && Math.hypot(f.x-e.x, f.y-e.y) < 220).length >= 4
        && !armee.some(u => Math.hypot(u.x-e.x, u.y-e.y) < 200));
      if(c) robotPouvoir('marteau', c.x, c.y);
    }
  }; })(),
};
// Accessibles depuis la console et les pages de contrôle (les « const » de haut niveau d'un script
// classique ne sont pas des propriétés de window).
window.robotJ = robotJ;
window.ROBOTS = ROBOTS;
// Lance la mission courante avec son robot : renvoie le journal.
function testerMission(duree){
  SIMLOG = [];
  demarrerMission();
  simuler(duree || 1800, ROBOTS[MISSION.id]);
  return {log: SIMLOG, avertissements: [...MS.avertis], radios: MS.radio.file.length,
          J: robotJ().length, I: ents.filter(e => e.camp === 'I' && !e.mort).length, stats: Object.assign({}, stats)};
}

// ---------------------------------------------------------------------
//  Escarmouche simulée et aviation (à lancer depuis la page d'accueil,
//  front-de-sel.html sans paramètre, une fois ce fichier chargé) :
//  - testerEscarmouche('halden' | 'karsk', secondes) : partie libre contre
//    l'ordinateur, jouée par robotEscarmouche ; le journal note les étapes
//    de l'aviation de l'IA et tout avion resté trop longtemps dans une
//    phase de piste ou d'approche (« BLOQUÉ »).
//  - duelAerien('f35', 3, 'sentinelle', 3) : trois avions du camp J, basés
//    sur un aéroport, attaquent trois unités du camp I ; renvoie le bilan.
// ---------------------------------------------------------------------
const TYPES_AVIONS = ['f15', 'f35', 'rafale'];
// Réglages du robot d'escarmouche (à changer depuis la console avant testerEscarmouche) :
// aviation : il bâtit un aéroport et emploie des avions ; attaque : nombre d'unités terrestres
// disponibles à partir duquel il part à l'assaut de la base adverse (0 : il se contente de défendre) ;
// apres : pas d'assaut avant cet instant (secondes de jeu), pour laisser l'ordinateur dérouler son plan.
// nouveautes : il produit aussi les unités et la batterie de novembre 2026 (hélicoptères, réparateurs, DCA).
const OPTIONS_ROBOT = {aviation:true, attaque:12, apres:0, nouveautes:true};
window.OPTIONS_ROBOT = OPTIONS_ROBOT;
// Robot « joueur moyen » d'escarmouche : économie, base complète avec aéroport, armée de terre
// qui défend puis attaque, avions employés selon leur rôle.
function robotEscarmouche(){
  const {qg, armee} = robotEconomie();
  const F = FACTIONS[camps.J.faction];
  const terre = armee.filter(u => !u.def.avion), avions = armee.filter(u => u.def.avion);
  // Chantiers : un seul à la fois, toujours avec un ouvrier dessus (robotBatir prend le premier
  // ouvrier venu : sans cette précaution, il abandonnerait un chantier pour le suivant).
  const ouvriers = robotJ().filter(u => u.est === 'unite' && u.def.ouvrier);
  // (Ouvriers et collecteurs : voir robotEconomie ; avant les collecteurs, il gardait neuf ouvriers récoltants.)
  const chantier = robotJ().find(b => b.est === 'batiment' && b.enCours);
  if(chantier){
    if(!ouvriers.some(o => o.ordre && o.ordre.type === 'construire' && o.ordre.bat === chantier)){
      const o = ouvriers.find(o => !o.ordre || o.ordre.type === 'reparer');
      if(o) ordreRobot({type:'droit', ids:[o.id], x:chantier.x, y:chantier.y, cibleId:chantier.id}, () => { o.ordre = {type:'construire', bat:chantier}; o.chemin = null; });
    }
  }
  // (Novembre 2026 : batterie mixte en fin de liste, quand elle existe.)
  const voulu = !qg ? null : ['caserne', 'usine', F.special, F.defense, OPTIONS_ROBOT.aviation ? 'aeroport' : null, OPTIONS_ROBOT.nouveautes ? 'batterie' : null]
    .find(t => t && BATIMENTS[t] && !robotJ().some(b => b.type === t));
  if(voulu && !chantier) robotBatir(voulu, qg);
  // Production. Une fois l'armée de terre à huit unités, il met de côté le prix du bâtiment suivant,
  // puis celui d'un avion (comme un joueur qui veut une aviation) ; en dessous, la terre passe d'abord.
  const aero = robotJ().find(b => b.type === 'aeroport' && !b.enCours);
  const nAvionsAero = aero ? avionsDe(aero).length + aero.file.filter(t => UNITES[t] && UNITES[t].avion).length : 0;
  const veutAvion = OPTIONS_ROBOT.aviation && aero && nAvionsAero < PLACES_AEROPORT.length;
  const epargne = terre.length < 8 ? 0 : voulu ? BATIMENTS[voulu].cout : veutAvion ? 700 : 0;
  if(veutAvion) robotProduire(TYPES_AVIONS[(nAvionsAero + 2) % 3]);   // rafale, f15, f35
  // Nouveautés de novembre 2026 (OPTIONS_ROBOT.nouveautes) : deux hélicoptères (un de chaque rôle),
  // un réparateur de chaque sorte, une DCA par tranche de deux appareils adverses (une au moins).
  const nb = t => robotJ().filter(e => e.type === t).length + robotJ().reduce((n, b) => n + (b.file ? b.file.filter(x => x === t).length : 0), 0);
  const nouveau = OPTIONS_ROBOT.nouveautes && F.helicos;
  // (Sans tenir compte de l'épargne : sinon, économie serrée, il n'en produisait aucun en 18 minutes.)
  if(nouveau && aero){
    const h = F.helicos.find(t => nb(t) < 1); if(h) robotProduire(h);
  }
  if(nouveau && terre.length >= 4) for(const t of F.reparateurs) if(nb(t) < 1) robotProduire(t);
  // Infanterie : un mélange comme un joueur moyen, mitrailleurs surtout, plus une part de bazookas
  // (contre les blindés) et de snipers (contre l'infanterie) : tour de rôle sur la liste ci-dessous.
  if(camps.J.reserves >= epargne + 110){
    const inf = F.production.caserne, tour = [inf[0], inf[0], inf[1], inf[0], inf[2]].filter(Boolean);
    robotEscarmouche.tourInf = robotEscarmouche.tourInf || 0;
    if(terre.filter(u => u.def.forme === 'infanterie').length < 8 || camps.J.reserves > 1500){
      const t = tour[robotEscarmouche.tourInf % tour.length];
      if(UNITES[t] && camps.J.reserves >= epargne + UNITES[t].cout){ robotProduire(t); robotEscarmouche.tourInf++; }
    }
  }
  if(camps.J.reserves >= epargne + 300) for(const t of F.production.usine){
    // DCA et dépannage : selon le besoin (sinon le robot en produirait autant que de chars).
    if(UNITES[t].repare) continue;
    if(t === F.antiair && F.reparateurs){
      const air = ents.filter(e => !e.mort && e.est === 'unite' && e.def.aerien && e.def.forme !== 'vaisseauMere' && hostile('J', e.camp)).length;
      if(nb(t) >= Math.max(1, Math.ceil(air/2))) continue;
    }
    robotProduire(t);
  }
  // Armée de terre : défense de la base, puis attaque à douze unités disponibles.
  // Ennemis : tout camp de joueur hostile au robot (plusieurs camps possibles depuis novembre 2026),
  // jamais un allié ni le camp neutre ; les envahisseurs restent l'affaire de robotInvasion.
  const ennemi = e => e.camp !== 'N' && e.camp !== 'X' && hostile('J', e.camp);
  const menace = qg && ents.find(e => ennemi(e) && !e.mort && e.est === 'unite' && !enVol(e) && Math.hypot(e.x-qg.x, e.y-qg.y) < 650);
  if(menace){ for(const u of terre) if(!u.cible) robotAttaqueDeplacement(u, menace.x, menace.y); }
  else if(OPTIONS_ROBOT.attaque && temps >= OPTIONS_ROBOT.apres && terre.filter(u => !u.ordre && !u.cible).length >= OPTIONS_ROBOT.attaque){
    // Le QG ennemi le plus proche, sinon le bâtiment ennemi le plus proche.
    const depuis = qg || terre[0], proche = l => l.sort((a, b) => Math.hypot(a.x-depuis.x, a.y-depuis.y) - Math.hypot(b.x-depuis.x, b.y-depuis.y))[0];
    const c = proche(ents.filter(e => ennemi(e) && !e.mort && e.type === 'qg')) || proche(ents.filter(e => ennemi(e) && !e.mort && e.est === 'batiment'));
    if(c) robotAttaquer(terre, c.x, c.y);
  }
  // Avions, une fois stationnés et réarmés : interception des appareils adverses proches de la base,
  // appui contre une menace au sol, sinon frappe sur un bâtiment adverse (même choix que l'IA).
  const intrus = qg && ents.filter(e => ennemi(e) && !e.mort && e.est === 'unite' && enVol(e) && Math.hypot(e.x-qg.x, e.y-qg.y) < 1100);
  const prets = avions.filter(u => u.phase === 'sol' && u.munitions >= u.def.munitions && !u.ordre);
  const frappeurs = prets.filter(u => u.def.armeSol && !u.def.chasse);
  const frappe = frappeurs.length ? cibleFrappe('J', frappeurs[0], risqueAccepte(frappeurs.length)) : null;
  for(const u of prets){
    let c = null;
    if(u.def.armeAir && intrus && intrus.length) c = plusProcheDe(u, intrus);
    if(!c && frappeurs.includes(u)) c = menace && peutCibler(u, menace) ? menace : frappe;
    // Attaque d'une cible désignée (attaque-déplacement sur elle). L'exécution pose aussi u.cible, et ne
    // donne pas l'ordre si l'appareil ne peut pas viser cette cible (peutCibler).
    if(c) ordreRobot({type:'attaqueDeplacement', ids:[u.id], x:c.x, y:c.y, cibleId:c.id}, () => { u.ordre = {type:'attaquer', cible:c}; },
      () => { if(peutCibler(u, c)) u.cible = c; else u.ordre = null; });
  }
}
// Mode Surprises, invasion avec alliance (page chargée avec ?verif&surprise=<s>) : robot « joueur
// raisonnable » = robotEscarmouche sans assaut contre l'allié, plus : esquive du rayon, tout ce qui peut
// toucher le vaisseau-mère l'attaque, le reste défend la base contre les dards et les rôdeurs.
function robotInvasion(){
  robotEscarmouche();
  const v = vaisseauMere(); if(!v) return;
  const qg = robotJ().find(b => b.type === 'qg') || robotJ().find(b => b.est === 'batiment');
  const uns = robotJ().filter(u => u.est === 'unite' && !u.def.ouvrier && !u.def.collecteur);
  const terre = uns.filter(u => !u.def.avion);
  esquiverRayon(terre);
  const mX = qg && ents.find(e => e.camp === 'X' && !e.mort && e !== v && Math.hypot(e.x-qg.x, e.y-qg.y) < 700);
  for(const u of terre){
    if(u.ordre && u.ordre.type === 'aller') continue;
    if(peutCibler(u, v) && efficacite(u.def.arme, v) > 0){ if(!(u.ordre && u.ordre.cible === v)) u.ordre = {type:'attaquer', cible:v}; }
    else if(mX && !u.cible) u.ordre = {type:'attaqueDeplacement', x:mX.x, y:mX.y};
  }
  for(const u of uns) if(u.def.avion && u.def.armeAir && u.phase === 'sol' && !u.ordre && u.munitions >= u.def.munitions) u.ordre = {type:'attaquer', cible:v};
}
// Partie complète avec invasion et alliance : renvoie l'issue, l'instant d'arrivée du vaisseau et les
// changements de base visée. À lancer sur front-de-sel.html?verif&surprise=<s> (une partie par page).
// config (facultatif) : comme pour testerEscarmouche (liste des camps ou raccourci, ex. 'chacun').
function testerInvasion(factionJ, duree, config){
  SIMLOG = [];
  window.enregistrerVictoire = () => {};
  const att = OPTIONS_ROBOT.attaque; OPTIONS_ROBOT.attaque = 0;
  if(!enJeu) demarrer(factionJ || 'halden', configTest(factionJ, config) || undefined);
  const dt = 0.05; let arrivee = null, vise = null, fin = null, mortVaisseau = null;
  const elimines = {};   // camp -> instant de son élimination et état du vaisseau à cet instant
  for(let k = 0; k < (duree || 1500)/dt; k++){
    if(arrivee != null && mortVaisseau == null && !vaisseauMere()) mortVaisseau = Math.round(temps);
    if(surprise.etat === 'cinematique') passerCinematique();
    if(surprise.etat === 'dialogue') repondreAlliance(true);
    try { miseAJour(dt); } catch(e){ SIMLOG.push('ERREUR t=' + temps.toFixed(1) + ' ' + e.message); break; }
    const v = vaisseauMere();
    if(surprise.arrivee && arrivee == null){ arrivee = temps; SIMLOG.push(Math.round(temps) + 's arrivée du vaisseau'); }
    if(v && v.campVise !== vise){ vise = v.campVise; SIMLOG.push(Math.round(temps) + 's vise ' + vise + ' (PV ' + Math.round(v.pv) + ', bouclier ' + Math.round(v.bouclier) + ')'); }
    if(k % 20 === 0){
      robotInvasion();
      for(const id of campsEnJeu()) if(camps[id] && camps[id].elimine && elimines[id] == null){
        const vv = vaisseauMere(); elimines[id] = Math.round(temps) + ' s (vaisseau ' + (vv ? Math.round(vv.pv) + ' PV, bouclier ' + Math.round(vv.bouclier) : 'détruit') + ')';
      }
    }
    if(k % 1200 === 0){
      const n = (camp, f) => ents.filter(e => e.camp === camp && !e.mort && f(e)).length, arme = e => e.est === 'unite' && !e.def.ouvrier && !e.def.collecteur;
      SIMLOG.push(Math.round(temps) + 's armées J ' + n('J', arme) + ' I ' + n('I', arme) + ' X ' + n('X', arme) + ' · collecteurs J ' + n('J', e => e.def.collecteur) + ' I ' + n('I', e => e.def.collecteur) +
        ' · bâtiments J ' + n('J', e => e.est === 'batiment') + ' I ' + n('I', e => e.est === 'batiment') + ' · réserves J ' + Math.round(camps.J.reserves) + ' I ' + Math.round(camps.I.reserves) + (v ? ' · vaisseau ' + Math.round(v.pv + v.bouclier) : ''));
    }
    if(partieFinie){ fin = issuePartie; break; }
  }
  OPTIONS_ROBOT.attaque = att;
  const v = vaisseauMere();
  if(arrivee != null && mortVaisseau == null && !v) mortVaisseau = Math.round(temps);   // détruit au dernier pas
  return {log:SIMLOG, issue:fin ? (fin.victoire ? 'victoire' : 'défaite') : 'non terminée', temps:Math.round(temps), elimines, mortVaisseau,
    apresArrivee: arrivee == null ? null : Math.round(temps - arrivee), vaisseau: v ? Math.round(v.pv) + ' PV / ' + Math.round(v.bouclier) + ' bouclier' : 'détruit',
    batsJ: ents.filter(e => e.camp === 'J' && e.est === 'batiment' && !e.mort).length, batsI: ents.filter(e => e.camp === 'I' && e.est === 'batiment' && !e.mort).length,
    I: ents.filter(e => e.camp === 'I' && !e.mort && e.est === 'unite').map(e => e.type).reduce((r, t) => (r[t] = (r[t] || 0) + 1, r), {})};
}
window.testerInvasion = testerInvasion;
// Remet le moteur à zéro pour enchaîner plusieurs parties simulées dans la même page (outil de test
// seulement : le décor 3D n'est pas remis en état, à n'utiliser que pour des parties sans affichage).
function reinitialiserPartie(){
  ents = []; projectiles = []; effets = []; evenements = []; selection = []; groupes = {};
  if(typeof issuePartie !== 'undefined') issuePartie = null;
  temps = 0; partieFinie = false; enJeu = false; enPause = false; mode = null;
  // Minuteur de verifierFin remis comme dans une page neuve (21 novembre 2026) : sans cela, une même graine donnait
  // une autre partie selon ce qui avait tourné avant dans la page. Sans effet sur les références (premier appel
  // d'une page neuve, où verifT vaut déjà 0).
  if(typeof verifT !== 'undefined') verifT = 0;
  chargerCarte(CARTE);
  if(typeof reinitialiserIA === 'function'){ reinitialiserIA(); alliance = false; }   // un état d'IA par camp ordinateur
  else Object.assign(ia, {t:0, vague:7, premiereVague:210, revenu:1, indexVeh:0, indexInf:0, indexAvion:0, tourAvion:true, nAvions:0, besoin:null, active:true,
    construit:true, vagues:null, cible:null, prochaineVague:Infinity, nVagues:0, attenteVague:0});
  document.getElementById('fin').classList.add('cache');
}
// Phases d'un avion qui doivent rester brèves : au-delà de PHASE_MAX secondes, il est signalé bloqué.
const PHASES_BREVES = ['sortie', 'decollage', 'approche', 'finale', 'roulage', 'rangement'], PHASE_MAX = 45;
// config (facultatif) : liste des camps comme pour demarrer ([{id, faction, equipe, ia}, ...]), ou un
// raccourci de l'écran ('duel', 'chacun', '2c2', '1c3', '2c1'), les factions alternant à partir de celle
// du joueur (factions : tableau facultatif pour les imposer, dans l'ordre J, I, K, L).
function configTest(factionJ, config, factions){
  if(Array.isArray(config)) return config;
  const R = (typeof RACCOURCIS_CAMPS !== 'undefined' ? RACCOURCIS_CAMPS : []).find(r => r[0] === config);
  if(!R) return null;
  const autre = f => f === 'halden' ? 'karsk' : 'halden', ids = ['J', 'I', 'K', 'L'], liste = [];
  let f = factionJ || 'halden';
  R[2].forEach((eq, i) => { if(eq === null) return; const k = liste.length; liste.push({id:ids[k], faction:(factions && factions[k]) || f, equipe:eq, ia:k > 0}); f = autre(f); });
  return liste;
}
function testerEscarmouche(factionJ, duree, robot, config, factions){
  SIMLOG = [];
  if(MISSION){ return {log:['testerEscarmouche se lance depuis la page d’accueil, pas depuis une mission']}; }
  window.enregistrerVictoire = () => {};
  const liste = configTest(factionJ, config, factions);
  if(!enJeu) demarrer(factionJ || 'halden', liste || undefined);
  const ids = typeof campsEnJeu === 'function' ? campsEnJeu() : ['J', 'I'];
  const parCamp = v => Object.fromEntries(ids.map(id => [id, v]));
  const dt = 0.05, suivi = new Map(), vus = {}, bilan = {decollages:parCamp(0), atterrissages:parCamp(0), tirs:parCamp(0), bloques:0};
  // Dégâts infligés par camp à chaque autre camp, et dégâts entre alliés (doivent rester à 0).
  const degats = {}; let entreAllies = 0;
  const infligerOrig = window.infliger;
  window.infliger = function(c, deg, auteur){
    if(c && !c.mort && deg > 0 && auteur && auteur.camp && auteur.camp !== c.camp){
      const k = auteur.camp + '>' + c.camp; degats[k] = (degats[k] || 0) + deg;
      if(allies(auteur.camp, c.camp)) entreAllies += deg;
    }
    return infligerOrig.apply(this, arguments);
  };
  try {
  const noter = (cle, texte) => { if(!vus[cle]){ vus[cle] = true; SIMLOG.push(Math.round(temps) + 's ' + texte); } };
  for(let k = 0; k < (duree || 480)/dt; k++){
    try { miseAJour(dt); }
    catch(e){ SIMLOG.push('ERREUR t=' + temps.toFixed(1) + ' ' + e.message + ' | ' + String(e.stack || '').split('\n').slice(1, 3).join(' | ')); break; }
    for(const u of ents){
      if(!u.def.avion || u.mort) continue;
      let s = suivi.get(u);
      if(!s){ s = {phase:u.phase, depuis:temps, munitions:u.munitions, signale:false}; suivi.set(u, s); }
      if(u.munitions < s.munitions) bilan.tirs[u.camp] += s.munitions - u.munitions;
      s.munitions = u.munitions;
      if(u.phase !== s.phase){
        if(u.phase === 'decollage') bilan.decollages[u.camp]++;
        if(u.phase === 'sol') bilan.atterrissages[u.camp]++;
        s.phase = u.phase; s.depuis = temps; s.signale = false;
      } else if(!s.signale && PHASES_BREVES.includes(u.phase) && temps - s.depuis > PHASE_MAX){
        s.signale = true; bilan.bloques++;
        SIMLOG.push(Math.round(temps) + 's BLOQUÉ ' + u.type + ' ' + u.camp + ' en phase ' + u.phase + ' à (' + Math.round(u.x) + ', ' + Math.round(u.y) + ')');
      }
      if(!isFinite(u.x) || !isFinite(u.y) || !isFinite(u.alt) || !isFinite(u.angle) || !isFinite(u.pv)) noter('nan' + u.id, 'VALEUR INVALIDE sur ' + u.type + ' ' + u.camp);
    }
    if(k % 20 === 0){
      if(robot !== null) (robot || robotEscarmouche)();
      for(const camp of ids){
        if(camps[camp] && camps[camp].elimine) noter('elim' + camp, 'camp ' + camp + ' éliminé');
        if(ents.some(e => e.camp === camp && e.enVague)) noter('vague' + camp, 'première vague terrestre de ' + camp);
        const a = ents.find(e => e.camp === camp && e.type === 'aeroport' && !e.mort);
        if(a) noter('chantier' + camp, 'aéroport ' + camp + ' en chantier');
        if(a && !a.enCours) noter('aero' + camp, 'aéroport ' + camp + ' terminé');
        for(const t of TYPES_AVIONS) if(ents.some(e => e.camp === camp && e.type === t)) noter(t + camp, 'premier ' + t + ' ' + camp);
        if(bilan.decollages[camp]) noter('dec' + camp, 'premier décollage ' + camp);
        if(bilan.tirs[camp]) noter('tir' + camp, 'premier tir d’un avion ' + camp);
        if(bilan.atterrissages[camp]) noter('att' + camp, 'premier retour à l’aéroport ' + camp);
      }
      if(ents.some(e => e.camp === 'I' && e.enVague)) noter('vague', 'première vague terrestre de l’ordinateur');
    }
    // Issue réelle, posée par le moteur (issuePartie) : victoire commune par alliance comprise. Repli
    // (ancien moteur) : la base adverse rasée.
    if(partieFinie){
      const fin = typeof issuePartie !== 'undefined' && issuePartie ? issuePartie : {victoire:!ents.some(e => e.camp === 'I' && e.est === 'batiment' && !e.mort), alliance:false};
      SIMLOG.push(Math.round(temps) + 's FIN : ' + (fin.victoire ? 'victoire du robot' + (fin.alliance ? ' (alliance)' : '') : 'défaite du robot'));
      break;
    }
  }
  } finally { window.infliger = infligerOrig; }
  const compter = camp => { const r = {}; for(const e of ents) if(e.camp === camp && !e.mort) r[e.type] = (r[e.type] || 0) + 1; return r; };
  const res = {log:SIMLOG, temps:Math.round(temps), bilan, reserves:{}, degats:Object.fromEntries(Object.entries(degats).map(([k, v]) => [k, Math.round(v)])),
          degatsEntreAllies:Math.round(entreAllies), issue:typeof issuePartie !== 'undefined' ? issuePartie : null,
          equipes:Object.fromEntries(ids.map(id => [id, (camps[id] && camps[id].equipe) || id])),
          avions: ents.filter(e => e.def.avion).map(u => u.camp + ' ' + u.type + ' ' + u.phase + ' mun ' + u.munitions + ' pv ' + Math.round(u.pv)),
          stats:Object.assign({}, stats)};
  for(const id of ids){ res[id] = compter(id); res.reserves[id] = camps[id] ? Math.round(camps[id].reserves) : null; }
  return res;
}
// Duel : nb avions du camp J (stationnés sur un aéroport, à 1 000 px) contre nbSol unités du camp I.
// Les avions reçoivent un ordre d'attaque-déplacement sur le groupe adverse et se réarment à leur
// aéroport entre deux sorties. Renvoie les survivants et la durée. À lancer depuis la page d'accueil.
function duelAerien(typeAvion, nb, typeSol, nbSol, duree){
  if(MISSION) return 'duelAerien se lance depuis la page d’accueil, pas depuis une mission';
  if(!enJeu) demarrer('halden');
  ia.active = false;
  // Table rase : seuls restent les deux QG (la partie ne se termine pas) ; l'ancien aéroport du duel
  // précédent libère ses tuiles.
  for(const e of ents){
    if(e.type === 'qg') continue;
    if(e.est === 'batiment'){ const t = e.def.taille; for(let r = e.r; r < e.r + t; r++) for(let c = e.c; c < e.c + t; c++) grille[r*COLS+c] = 0; }
    e.mort = true;
  }
  miseAJour(0.05);
  projectiles.length = 0;
  const X = 1900, Y = 520;
  const pos = trouverEmplacement('aeroport', {x:X - 1000, y:Y});
  if(!pos) return 'aucun emplacement pour l’aéroport du duel';
  const a = creerBatiment('aeroport', 'J', pos.c, pos.r, true);
  const types = Array.isArray(typeAvion) ? typeAvion : Array.from({length:nb}, () => typeAvion);
  const avions = types.slice(0, PLACES_AEROPORT.length).map((t, i) => stationnerAvion(creerUnite(t, 'J', a.x, a.y), a, i));
  const sol = [];
  for(let i = 0; i < nbSol; i++){ const p = pointLibre(X + (i % 3)*46 - 46, Y + Math.floor(i/3)*46); sol.push(creerUnite(typeSol, 'I', p.x, p.y)); }
  for(const u of avions) u.ordre = {type:'attaqueDeplacement', x:X, y:Y};
  const t0 = temps, dt = 0.05, pvSol = sol.reduce((s, u) => s + u.pvMax, 0), pvAir = avions.reduce((s, u) => s + u.pvMax, 0);
  let fin = 'durée écoulée', sorties = 0; const phases = new Map();
  for(let k = 0; k < (duree || 180)/dt; k++){
    miseAJour(dt);
    for(const u of avions){ if(!u.mort && u.phase === 'decollage' && phases.get(u) !== 'decollage') sorties++; phases.set(u, u.phase); }
    if(sol.every(u => u.mort)){ fin = 'les avions gagnent'; break; }
    if(avions.every(u => u.mort)){ fin = 'la défense gagne'; break; }
  }
  const reste = l => l.filter(u => !u.mort);
  return {duel: types.join('+') + ' contre ' + nbSol + ' ' + typeSol, issue:fin, duree:Math.round(temps - t0), sorties,
          avions: reste(avions).length + ' / ' + avions.length + ' (PV ' + Math.round(reste(avions).reduce((s, u) => s + u.pv, 0)) + ' / ' + pvAir + ')',
          sol: reste(sol).length + ' / ' + sol.length + ' (PV ' + Math.round(reste(sol).reduce((s, u) => s + u.pv, 0)) + ' / ' + pvSol + ')'};
}
// Table rase pour les duels : seuls restent les deux QG (la partie ne se termine pas), IA arrêtée.
function tableRase(){
  if(!enJeu) demarrer('halden');
  for(const id in etatsIA) etatsIA[id].active = false;
  ia.active = false;
  for(const e of ents){
    if(e.type === 'qg') continue;
    if(e.est === 'batiment'){ const t = e.def.taille; for(let r = e.r; r < e.r + t; r++) for(let c = e.c; c < e.c + t; c++) grille[r*COLS+c] = 0; }
    e.mort = true;
  }
  miseAJour(0.05);
  projectiles.length = 0;
}
// Duel (novembre 2026) : nbJ unités typeJ du camp J, à 450 px, en attaque-déplacement sur nbI unités ou
// bâtiments typeI du camp I (un bâtiment armé est posé fini). Renvoie l'issue, la durée et les PV restants.
// Ex. : duel('frelon', 3, 'rempart', 2) ; duel('busard', 3, 'batterie', 2) ; duel('taon', 3, 'conscrit', 6).
function duel(typeJ, nbJ, typeI, nbI, duree){
  if(MISSION) return 'duel se lance depuis la page d’accueil, pas depuis une mission';
  tableRase();
  const X = 1900, Y = 600, J = [], I = [];
  for(let i = 0; i < nbI; i++){
    if(BATIMENTS[typeI]){ const p = trouverEmplacement(typeI, {x:X + (i - (nbI-1)/2)*90, y:Y}); if(p) I.push(creerBatiment(typeI, 'I', p.c, p.r, true)); }
    else { const p = pointLibre(X + (i % 3)*40 - 40, Y + Math.floor(i/3)*40); I.push(creerUnite(typeI, 'I', p.x, p.y)); }
  }
  for(let i = 0; i < nbJ; i++){ const p = pointLibre(X - 450 + (i % 3)*36, Y - 40 + Math.floor(i/3)*36); J.push(creerUnite(typeJ, 'J', p.x, p.y)); }
  for(const u of J) u.ordre = {type:'attaqueDeplacement', x:X, y:Y};
  const pv = l => Math.round(l.filter(e => !e.mort).reduce((s, e) => s + e.pv, 0)), pvJ = pv(J), pvI = pv(I);
  const t0 = temps, dt = 0.05; let fin = 'durée écoulée';
  for(let k = 0; k < (duree || 180)/dt; k++){
    miseAJour(dt);
    if(I.every(e => e.mort)){ fin = typeJ + ' gagne'; break; }
    if(J.every(e => e.mort)){ fin = typeI + ' gagne'; break; }
  }
  const reste = l => l.filter(e => !e.mort).length;
  return {duel: nbJ + ' ' + typeJ + ' contre ' + nbI + ' ' + typeI, issue:fin, duree:Math.round(temps - t0),
    J: reste(J) + ' / ' + nbJ + ' (PV ' + pv(J) + ' / ' + pvJ + ')', I: reste(I) + ' / ' + nbI + ' (PV ' + pv(I) + ' / ' + pvI + ')'};
}
// Réparation : un blessé (typeBlesse, camp J) à part (0,3 = 30 %) de ses PV, un réparateur typeRep à
// 150 px, sans ordre (soin automatique) ou avec un ordre « soigner » (ordre = true). Renvoie la durée du
// soin complet, ou la part atteinte au bout de duree s.
function duelReparation(typeRep, typeBlesse, part, ordre, duree){
  if(MISSION) return 'duelReparation se lance depuis la page d’accueil';
  tableRase();
  const X = 1900, Y = 600;
  const b = BATIMENTS[typeBlesse] ? (p => creerBatiment(typeBlesse, 'J', p.c, p.r, true))(trouverEmplacement(typeBlesse, {x:X, y:Y})) : creerUnite(typeBlesse, 'J', X, Y);
  b.pv = b.pvMax * (part == null ? 0.3 : part);
  const p = pointLibre(X - 150, Y + 30), r = creerUnite(typeRep, 'J', p.x, p.y);
  if(ordre) r.ordre = {type:'soigner', cible:b};
  const t0 = temps, dt = 0.05; let soin = null, premier = null;
  for(let k = 0; k < (duree || 120)/dt; k++){
    miseAJour(dt);
    if(premier == null && r.repareT > t0) premier = Math.round((temps - t0)*10)/10;
    if(b.pv >= b.pvMax - 0.5){ soin = Math.round((temps - t0)*10)/10; break; }
  }
  return {reparateur:typeRep, blesse:typeBlesse, depart:Math.round((part == null ? 0.3 : part)*100) + ' %', premierSoin:premier, soinComplet:soin,
    pv:Math.round(b.pv) + ' / ' + b.pvMax, etat:etatUnite(r), cibleSoin:r.cibleSoin ? r.cibleSoin.type : null};
}
window.duel = duel; window.duelReparation = duelReparation;
// Raid (13 novembre 2026) : nb avions typeAvion du camp J, stationnés sur un aéroport à 1 000 px, en
// attaque-déplacement sur une base du camp I (QG, caserne, usine) gardée par nbDCA unités typeDCA posées
// autour du QG. À lancer après demarrer(faction du joueur) : le camp I garde sa faction. Renvoie les
// avions restants, les DCA restantes et les PV des bâtiments.
// Ex. : demarrer('karsk') puis raidAerien('rafale', 3, 'rempart', 2).
function raidAerien(typeAvion, nb, typeDCA, nbDCA, duree){
  if(MISSION) return 'raidAerien se lance depuis la page d’accueil';
  tableRase();
  const qg = ents.find(e => e.camp === 'I' && e.type === 'qg' && !e.mort);
  if(!qg) return 'pas de QG pour le camp I';
  const bats = [qg];
  for(const t of ['caserne', 'usine']){ const p = trouverEmplacement(t, qg); if(p) bats.push(creerBatiment(t, 'I', p.c, p.r, true)); }
  const dca = [];
  for(let i = 0; i < nbDCA; i++){ const a = i*Math.PI*2/Math.max(1, nbDCA); const p = pointLibre(qg.x + Math.cos(a)*90, qg.y + Math.sin(a)*90); dca.push(creerUnite(typeDCA, 'I', p.x, p.y)); }
  const pos = trouverEmplacement('aeroport', {x:qg.x + (qg.x < LARG/2 ? 1000 : -1000), y:qg.y});
  if(!pos) return 'aucun emplacement pour l’aéroport du raid';
  const aero = creerBatiment('aeroport', 'J', pos.c, pos.r, true);
  const avions = Array.from({length:nb}, (_, i) => stationnerAvion(creerUnite(typeAvion, 'J', aero.x, aero.y), aero, i));
  for(const u of avions) u.ordre = {type:'attaqueDeplacement', x:qg.x, y:qg.y};
  const pvBats = () => Math.round(bats.filter(b => !b.mort).reduce((s, b) => s + b.pv, 0)), pv0 = pvBats();
  const t0 = temps, dt = 0.05; let fin = 'durée écoulée';
  for(let k = 0; k < (duree || 180)/dt; k++){
    miseAJour(dt);
    for(const u of avions) if(!u.mort && !u.ordre && u.phase === 'sol' && u.munitions > 0) u.ordre = {type:'attaqueDeplacement', x:qg.x, y:qg.y};
    if(avions.every(u => u.mort)){ fin = 'la défense gagne'; break; }
    if(dca.every(u => u.mort) && bats.every(b => b.mort)){ fin = 'les avions rasent la base'; break; }
  }
  const reste = l => l.filter(e => !e.mort).length;
  return {raid: nb + ' ' + typeAvion + ' contre base ' + (camps.I && camps.I.faction) + ' + ' + nbDCA + ' ' + typeDCA, issue:fin, duree:Math.round(temps - t0),
    avions:reste(avions) + ' / ' + nb, dca:reste(dca) + ' / ' + nbDCA, batiments:reste(bats) + ' / ' + bats.length + ' (PV ' + pvBats() + ' / ' + pv0 + ')'};
}
window.raidAerien = raidAerien;
// ---------------------------------------------------------------------
//  Duels d'ordinateurs (difficulté Ultra, novembre 2026). Le camp J peut être joué par l'ordinateur à une
//  difficulté donnée (camps.J.ia = true après demarrer, etatIA('J').niveau), ou par le robot joueur
//  (niveau 'robot' : robotEscarmouche). Une partie par appel, dans la même page (reinitialiserPartie) ;
//  changer de carte demande de recharger la page avec ?verif&carte=<id>.
//  Contrôle d'absence de triche, par camp : chaque variation des réserves est attribuée à sa cause
//  (déchargement d'un collecteur, revenu de secours, commande d'unité, chantier) ; « inexplique » doit
//  rester à 0. « parCharge » : crédits reçus par unité de minerai déchargée (1 pour le joueur et pour Ultra,
//  1,35 pour Difficile). « unitesSansCommande » : unités apparues sans commande payée ni pouvoir.
//  Mesure du temps de calcul : moyenne et maximum de miseAJour (ms par pas de 0,05 s).
// ---------------------------------------------------------------------
function confierAOrdinateur(camp, niveau){
  const C = camps[camp]; if(!C) return;
  C.ia = true;
  const E = etatIA(camp), dk = DIFFICULTES[niveau] || DIFFICULTES.normal;
  E.niveau = niveau; E.revenu = dk.revenu; E.premiereVague = dk.premiereVague; E.vague = dk.vague; E.frappeT = 0; E.t = 0.3; E.active = true;
}
window.confierAOrdinateur = confierAOrdinateur;
// liste : [{id, faction, equipe, niveau}] (J en tête) ; opts : {surprise:true (cinématique passée, alliance
// acceptée), mesureApres:<s> (temps de calcul mesuré après cet instant), sansFin:true (ne s'arrête pas à la fin)}.
function partieOrdinateurs(liste, duree, opts){
  opts = opts || {};
  window.enregistrerVictoire = () => {};
  reinitialiserPartie();
  // Numéros d'entités repartis de 1, comme dans une page neuve (25 novembre 2026) : sans cela, une partie rejouée
  // après une autre dans la même page donnait une autre empreinte (quatre camps : 69b4664e puis c71ba66).
  prochainId = 1;
  SIMLOG = [];
  const niveaux = {}; for(const k of liste) niveaux[k.id] = k.niveau;
  demarrer(liste[0].faction, liste.map(k => ({id:k.id, faction:k.faction, equipe:k.equipe, ia:k.id !== 'J', niveau:k.id !== 'J' ? k.niveau : undefined})));
  if(niveaux.J && niveaux.J !== 'robot') confierAOrdinateur('J', niveaux.J);
  if(opts.preparer) opts.preparer();   // (réglage d'un essai juste après le départ ; aucun outil ne s'en sert aujourd'hui)
  const ids = campsEnJeu();
  // (extracteurs, captures : lot 3 de la grande carte, 25 novembre 2026 ; restent à 0 sans extracteur.)
  const compta = Object.fromEntries(ids.map(id => [id, {depart:camps[id].reserves, collecte:0, charge:0, dechargements:0, secours:0, depenses:0, unites:0, commandes:0, renforts:0, extracteurs:0, captures:0}]));
  // Instruments (remis en place à la fin).
  const orig = {majCollecteur:window.majCollecteur, commander:window.commander, construireBatiment:window.construireBatiment, revenuSecours:window.revenuSecours, creerUnite:window.creerUnite, activerPouvoir:window.activerPouvoir,
    commanderMissile:window.commanderMissile, commanderMunition:window.commanderMunition, commanderMissileLourd:window.commanderMissileLourd,
    majExtracteurs:window.majExtracteurs, capturerExtracteur:window.capturerExtracteur};
  // Extracteurs (25 novembre 2026, lot 3) : leur revenu compte comme une recette expliquée (contrôle anti-triche), et
  // chaque capture est notée pour le camp qui capture. Sans extracteur, majExtracteurs ne change aucune réserve.
  window.majExtracteurs = function(){
    const r0 = ids.map(id => camps[id].reserves);
    const res = orig.majExtracteurs.apply(this, arguments);
    ids.forEach((id, i) => { if(camps[id].reserves !== r0[i]) compta[id].extracteurs += camps[id].reserves - r0[i]; });
    return res;
  };
  window.capturerExtracteur = function(b, camp){
    if(compta[camp]) compta[camp].captures++;
    return orig.capturerExtracteur.apply(this, arguments);
  };
  let enProduction = 0;
  // Défense antimissile (19 novembre 2026) : le prix des munitions d'interception compte aussi. Option décochée,
  // commanderMunition n'est jamais appelée : rien ne change.
  window.commanderMunition = function(b){
    const C = b && camps[b.camp], r0 = C ? C.reserves : 0;
    const ok = orig.commanderMunition.apply(this, arguments);
    if(C && compta[b.camp]) compta[b.camp].depenses += r0 - C.reserves;
    return ok;
  };
  // Galeries de tir (novembre 2026) : le prix des missiles compte dans les dépenses (contrôle anti-triche).
  // Option décochée, commanderMissile n'est jamais appelée : rien ne change.
  window.commanderMissile = function(b){
    const C = b && camps[b.camp], r0 = C ? C.reserves : 0;
    const ok = orig.commanderMissile.apply(this, arguments);
    if(C && compta[b.camp]) compta[b.camp].depenses += r0 - C.reserves;
    return ok;
  };
  // Missile lourd (25 novembre 2026) : son prix compte aussi (l'ordinateur en commande depuis le réglage du même jour).
  window.commanderMissileLourd = function(b){
    const C = b && camps[b.camp], r0 = C ? C.reserves : 0;
    const ok = orig.commanderMissileLourd.apply(this, arguments);
    if(C && compta[b.camp]) compta[b.camp].depenses += r0 - C.reserves;
    return ok;
  };
  window.majCollecteur = function(u, dt){
    const C = camps[u.camp], r0 = C ? C.reserves : 0, ch = u.charge || 0;
    const res = orig.majCollecteur.apply(this, arguments);
    if(C && compta[u.camp] && C.reserves !== r0){ const k = compta[u.camp]; k.collecte += C.reserves - r0; k.charge += ch; k.dechargements++; }
    return res;
  };
  window.commander = function(b, t){
    const C = camps[b.camp], r0 = C ? C.reserves : 0;
    const ok = orig.commander.apply(this, arguments);
    if(C && compta[b.camp]){ compta[b.camp].depenses += r0 - C.reserves; if(ok) compta[b.camp].commandes++; }
    return ok;
  };
  window.construireBatiment = function(camp){
    const C = camps[camp], r0 = C ? C.reserves : 0;
    const res = orig.construireBatiment.apply(this, arguments);
    if(C && compta[camp]) compta[camp].depenses += r0 - C.reserves;
    return res;
  };
  window.revenuSecours = function(){
    const r0 = Object.fromEntries(ids.map(id => [id, camps[id].reserves]));
    const res = orig.revenuSecours.apply(this, arguments);
    for(const id of ids) compta[id].secours += camps[id].reserves - r0[id];
    return res;
  };
  window.creerUnite = function(type, camp){
    const u = orig.creerUnite.apply(this, arguments);
    if(compta[camp] && temps > 0) compta[camp].unites++;
    return u;
  };
  window.activerPouvoir = function(camp, cle){
    const ok = orig.activerPouvoir.apply(this, arguments);
    if(ok && cle === 'renforts' && compta[camp]) compta[camp].renforts += 5;
    return ok;
  };
  // opts.pas (21 novembre 2026, mesureUltra) : pas de temps fixe (nombre, ex. 1/30) ou fonction qui rend le pas
  // suivant (pas irrégulier) ; la partie s'arrête alors à duree s de jeu. Sans opts.pas : 0,05 s et la boucle
  // d'avant, inchangée (empreinte de référence 7d442efb).
  const dt = 0.05; let tMax = 0, tSomme = 0, n = 0, erreur = null;
  const ech = opts.mesureApres || 0;
  const pasSuivant = opts.pas == null ? null : typeof opts.pas === 'function' ? opts.pas : () => opts.pas;
  const nPas = pasSuivant ? Infinity : (duree || 1500)/dt;
  try {
    for(let k = 0; k < nPas; k++){
      if(pasSuivant && temps >= (duree || 1500) - 1e-9) break;
      const dtk = pasSuivant ? pasSuivant() : dt;
      if(opts.surprise){ if(surprise.etat === 'cinematique') passerCinematique(); if(surprise.etat === 'dialogue') repondreAlliance(true); }
      const t0 = performance.now();
      try { miseAJour(dtk); } catch(e){ erreur = 't=' + temps.toFixed(1) + ' ' + e.message + ' | ' + String(e.stack || '').split('\n').slice(1, 3).join(' | '); break; }
      const d = performance.now() - t0;
      if(temps >= ech){ tSomme += d; n++; if(d > tMax) tMax = d; }
      if(k % 20 === 0 && niveaux.J === 'robot') robotEscarmouche();
      if(opts.instantanes && k % 20 === 0) noterInstantane(opts.instantanes, ids, compta);
      if(partieFinie && !opts.sansFin) break;   // sansFin : la simulation continue après la fin (essai de durée)
      // arret (26 novembre 2026, mesureBatimentsIA) : fonction lue toutes les 20 itérations ; vraie, la partie s'arrête
      // (grande carte : quand il ne reste qu'une équipe). Absente : rien ne change.
      if(opts.arret && k % 20 === 0 && opts.arret()) break;
    }
  } finally { Object.assign(window, orig); }
  const fin = issuePartie;
  const valeur = id => ents.filter(e => e.camp === id && !e.mort).reduce((s, e) => s + (e.def.cout || 0), 0);
  const res = {temps:Math.round(temps), erreur, issue:fin ? (fin.victoire ? 'J' : 'adversaires de J') : 'non terminée',
    msParPas:n ? +(tSomme/n).toFixed(2) : 0, msMax:+tMax.toFixed(1), camps:{}};
  for(const id of ids){
    const k = compta[id], C = camps[id];
    res.camps[id] = {niveau:niveaux[id], faction:C.faction, elimine:!!C.elimine, valeur:valeur(id), reserves:Math.round(C.reserves),
      collecte:Math.round(k.collecte), parCharge:k.charge ? +(k.collecte/k.charge).toFixed(3) : null, dechargements:k.dechargements,
      secours:Math.round(k.secours), depenses:Math.round(k.depenses), extracteurs:Math.round(k.extracteurs), captures:k.captures,
      inexplique:Math.round(C.reserves - (k.depart + k.collecte + k.secours + k.extracteurs - k.depenses)),
      unitesSansCommande:Math.max(0, k.unites - k.commandes - k.renforts)};
  }
  return res;
}
window.partieOrdinateurs = partieOrdinateurs;
// ---------------------------------------------------------------------
//  Équilibrage des camps (13 novembre 2026). Outils de mesure seulement.
// ---------------------------------------------------------------------
// Valeur d'armée : somme des coûts des unités armées en vie (ni ouvriers, ni collecteurs, ni réparateurs).
const valeurArmee = id => ents.filter(e => e.camp === id && !e.mort && e.est === 'unite' && e.def.arme && !e.def.collecteur && !e.def.ouvrier).reduce((s, e) => s + (e.def.cout || 0), 0);
// opts.instantanes : {temps:[180, 360, 540], releves:{}} ; à chaque instant franchi, note par camp la valeur
// d'armée, la collecte cumulée, les dépenses cumulées et les bâtiments en service.
function noterInstantane(I, ids, compta){
  I.releves = I.releves || {};
  for(const t of I.temps) if(temps >= t && !I.releves[t]){
    I.releves[t] = Object.fromEntries(ids.map(id => [camps[id].faction, {armee:valeurArmee(id), collecte:Math.round(compta[id].collecte), depenses:Math.round(compta[id].depenses),
      batiments:ents.filter(e => e.camp === id && !e.mort && e.est === 'batiment' && !e.enCours).map(e => e.type).join(',')}]));
  }
}
window.valeurArmee = valeurArmee;
// Série à niveau égal sur la carte chargée : pour chaque graine, une partie Halden à gauche et une Karsk à
// gauche. Renvoie la liste [graine, faction de J, vainqueur ('halden' / 'karsk' / 'aucun'), durée] et le
// bilan. Vainqueur 'aucun' : partie non terminée au bout de duree s.
function serieEquilibre(niveau, graines, duree, instantanes){
  const parties = [], bilan = {halden:0, karsk:0, aucun:0};
  for(const g of graines) for(const fJ of ['halden', 'karsk']){
    const I = instantanes ? {temps:instantanes} : null;
    const r = avecGraine(g, () => partieOrdinateurs([{id:'J', faction:fJ, equipe:'A', niveau}, {id:'I', faction:fJ === 'halden' ? 'karsk' : 'halden', equipe:'B', niveau}], duree || 1500, I ? {instantanes:I} : {}));
    const v = r.issue === 'non terminée' ? 'aucun' : (r.issue === 'J' ? fJ : (fJ === 'halden' ? 'karsk' : 'halden'));
    bilan[v]++;
    const p = {graine:g, J:fJ, vainqueur:v, duree:r.temps, erreur:r.erreur};
    if(v === 'aucun') p.valeurs = {halden:r.camps[fJ === 'halden' ? 'J' : 'I'].valeur, karsk:r.camps[fJ === 'karsk' ? 'J' : 'I'].valeur};
    if(I) p.releves = I.releves;
    parties.push(p);
  }
  return {carte:CARTE.id, niveau, bilan, parties};
}
window.serieEquilibre = serieEquilibre;
// Duel à budget égal : unités de J (liste [[type, nombre], ...]) contre celles de I, posées à 450 px ; aura
// facultative pour chaque camp (auraJ / auraI : true pose un relais pour Halden, un dépôt pour Karsk, au
// milieu de son groupe ; le camp J reçoit la faction de factionJ). defI : bâtiments de défense de I
// ([[type, nombre]]), posés finis devant le groupe I. Les deux groupes sont en attaque-déplacement l'un
// vers l'autre (J vers I ; I tient sa position quand il a des défenses). Renvoie l'issue et la valeur restante.
function duelBudget(factionJ, compoJ, compoI, opts){
  opts = opts || {};
  if(MISSION) return 'depuis la page d’accueil';
  window.enregistrerVictoire = () => {};
  reinitialiserPartie();
  demarrer(factionJ, [{id:'J', faction:factionJ, equipe:'A', ia:false}, {id:'I', faction:factionJ === 'halden' ? 'karsk' : 'halden', equipe:'B', ia:true}]);
  tableRase();
  const X = 1900, Y = 600, J = [], I = [], bats = [];
  const poser = (camp, type, x, y) => { const p = trouverEmplacement(type, {x, y}); if(p){ const b = creerBatiment(type, camp, p.c, p.r, true); bats.push(b); return b; } return null; };
  if(opts.defI) { let i = 0; for(const [t, n] of opts.defI) for(let k = 0; k < n; k++, i++){ const b = poser('I', t, X - 120, Y - 120 + i*90); if(b) I.push(b); } }
  let n = 0;
  for(const [t, nb] of compoI) for(let k = 0; k < nb; k++, n++){ const p = pointLibre(X + (n % 4)*38, Y - 60 + Math.floor(n/4)*38); I.push(creerUnite(t, 'I', p.x, p.y)); }
  n = 0;
  for(const [t, nb] of compoJ) for(let k = 0; k < nb; k++, n++){ const p = pointLibre(X - 450 - (n % 4)*38, Y - 60 + Math.floor(n/4)*38); J.push(creerUnite(t, 'J', p.x, p.y)); }
  const spe = camp => FACTIONS[camps[camp].faction].special;
  // Bâtiments d'aura hors d'atteinte (demo : jamais pris pour cible), sinon les unités qui avancent tirent
  // dessus au lieu de combattre et le duel ne mesure plus l'aura.
  if(opts.auraJ){ const b = poser('J', spe('J'), X - 520, Y); if(b) b.demo = true; }
  if(opts.auraI){ const b = poser('I', spe('I'), X + 80, Y + 100); if(b) b.demo = true; }
  const cible = opts.defI ? {x:X - 120, y:Y} : {x:X, y:Y};
  for(const u of J) u.ordre = {type:'attaqueDeplacement', x:cible.x, y:cible.y};
  if(!opts.defI) for(const u of I) if(u.est === 'unite') u.ordre = {type:'attaqueDeplacement', x:X - 450, y:Y};
  const val = l => l.filter(e => !e.mort).reduce((s, e) => s + (e.def.cout || 0), 0);
  const pvp = l => { const a = l.filter(e => !e.mort); return a.length ? Math.round(100*a.reduce((s, e) => s + e.pv, 0)/l.reduce((s, e) => s + e.pvMax, 0)) : 0; };
  const v0J = val(J), v0I = val(I), t0 = temps, dt = 0.05; let fin = 'durée écoulée';
  for(let k = 0; k < (opts.duree || 180)/dt; k++){
    miseAJour(dt);
    if(I.every(e => e.mort)){ fin = 'J'; break; }
    if(J.every(e => e.mort)){ fin = 'I'; break; }
  }
  return {J:camps.J.faction + ' ' + compoJ.map(c => c[1] + ' ' + c[0]).join('+') + (opts.auraJ ? ' (aura)' : ''), I:camps.I.faction + ' ' + compoI.map(c => c[1] + ' ' + c[0]).join('+') + (opts.defI ? ' + ' + opts.defI.map(c => c[1] + ' ' + c[0]).join('+') : '') + (opts.auraI ? ' (aura)' : ''),
    budget:[v0J, v0I], vainqueur:fin === 'J' ? camps.J.faction : fin === 'I' ? camps.I.faction : 'aucun', duree:Math.round(temps - t0),
    resteJ:val(J) + ' (' + pvp(J) + ' % PV)', resteI:val(I) + ' (' + pvp(I) + ' % PV)'};
}
window.duelBudget = duelBudget;
// Batterie de duels à budget voisin (Halden à gauche de chaque paire), joués dans les deux sens (chaque camp
// attaquant). Ex. : avecGraine(5, () => duelsEquilibre(false)) ; avec aura des deux camps : duelsEquilibre(true).
const DUELS_EQUILIBRE = [
  ['mitraillettes', [['operateur', 12]], [['conscrit', 20]]],
  ['bazookas', [['javelot', 6]], [['grenadier', 8]]],
  ['tireurs', [['traqueur', 7]], [['guetteur', 9]]],
  ['chars 5 contre 5', [['bastion', 5]], [['ours', 5]]],
  ['chars 6 contre 6', [['bastion', 6]], [['ours', 6]]],
  ['infanterie de base', [['operateur', 8], ['javelot', 2]], [['conscrit', 14], ['grenadier', 2]]],
  ['infanterie et blindés', [['operateur', 6], ['javelot', 2], ['lynx', 2], ['bastion', 2]], [['conscrit', 12], ['grenadier', 3], ['ours', 3]]],
  ['blindés lourds et bazookas', [['bastion', 4], ['javelot', 3]], [['ours', 4], ['grenadier', 4]]],
  ['artillerie et escorte (1)', [['bastion', 2], ['operateur', 3], ['lynx', 1]], [['grele', 2], ['conscrit', 4], ['ours', 1]]],
  ['artillerie et escorte (2)', [['bastion', 3], ['operateur', 4]], [['grele', 3], ['conscrit', 6]]],
];
function duelsEquilibre(aura){
  const r = [];
  for(const [nom, h, k] of DUELS_EQUILIBRE) for(const sens of [0, 1]){
    const o = {auraJ:aura, auraI:aura}, d = sens === 0 ? duelBudget('halden', h, k, o) : duelBudget('karsk', k, h, o);
    const [vH, vK] = sens === 0 ? d.budget : d.budget.slice().reverse(), [rH, rK] = sens === 0 ? [d.resteJ, d.resteI] : [d.resteI, d.resteJ];
    r.push(nom + (sens ? ' (Karsk attaque)' : ' (Halden attaque)') + (aura ? ', auras' : '') + ' : budget H ' + vH + ' / K ' + vK + ' -> ' + d.vainqueur + ' en ' + d.duree + ' s, reste H ' + rH + ', K ' + rK);
  }
  return r;
}
window.duelsEquilibre = duelsEquilibre;
// Moyennes par camp des relevés de serieEquilibre (valeur d'armée, collecte cumulée) à chaque instant.
function resumeEco(s){
  const r = {};
  for(const t of [180, 360, 540]) for(const f of ['halden', 'karsk']){
    const v = s.parties.map(p => p.releves && p.releves[t] && p.releves[t][f]).filter(Boolean);
    if(!v.length) continue;
    const m = k => Math.round(v.reduce((a, x) => a + x[k], 0)/v.length);
    r[t + ' s ' + f] = {armee:m('armee'), collecte:m('collecte'), parties:v.length};
  }
  return r;
}
window.resumeEco = resumeEco;
// Série résumée (graines 1 à 3 par défaut, 25 min au plus, relevés à 3, 6 et 9 min).
function serieCourte(niveau, graines){
  const s = serieEquilibre(niveau, graines || [1, 2, 3], 1500, [180, 360, 540]);
  return {carte:s.carte, niveau, bilan:s.bilan, parties:s.parties.map(p => p.graine + (p.J === 'halden' ? 'H' : 'K') + ' à gauche : ' + p.vainqueur + ' ' + p.duree + ' s' + (p.erreur ? ' ERREUR ' + p.erreur : '')), eco:resumeEco(s)};
}
window.serieCourte = serieCourte;
// Calcul long sans bloquer l'outil qui interroge la page : tache('cle', () => ...) puis lire RESULTATS.cle.
window.RESULTATS = {};
function tache(cle, fn, delai){ RESULTATS[cle] = 'en cours'; setTimeout(() => { try { RESULTATS[cle] = fn(); } catch(e){ RESULTATS[cle] = 'ERREUR ' + e.message; } }, delai || 10); }
window.tache = tache;
// Duel J contre I : niveauJ ('facile' … 'ultra', ou 'robot'), niveauI ; factionJ : camp de J.
function duelIA(niveauJ, niveauI, factionJ, duree){
  const fJ = factionJ || 'halden', fI = fJ === 'halden' ? 'karsk' : 'halden';
  return partieOrdinateurs([{id:'J', faction:fJ, equipe:'A', niveau:niveauJ}, {id:'I', faction:fI, equipe:'B', niveau:niveauI}], duree);
}
window.duelIA = duelIA;
// Duel d'Ultra (13 novembre 2026, preuves de NOTES-CONCEPTION.md) : niveauAdv ('facile' … 'difficile', ou
// 'robot', qui ne peut jouer que le camp J : passer alors ultraEnJ = false), ultraEnJ (Ultra à gauche, camp J,
// sinon à droite, camp I), factionUltra. Renvoie carte, vainqueur, durée, appareils produits par Ultra et le
// contrôle d'absence de triche (écarts inexpliqués J et I, unités sans commande J et I, crédits par unité).
function duelUltra(niveauAdv, ultraEnJ, factionUltra, duree){
  const fJ = ultraEnJ ? factionUltra : (factionUltra === 'halden' ? 'karsk' : 'halden'), u = ultraEnJ ? 'J' : 'I';
  let air = 0; const cu = window.creerUnite;
  window.creerUnite = function(type, camp){ const e = cu.apply(this, arguments); if(camp === u && temps > 0 && UNITES[type] && UNITES[type].aerien) air++; return e; };
  let r;
  try { r = ultraEnJ ? duelIA('ultra', niveauAdv, fJ, duree || 1500) : duelIA(niveauAdv, 'ultra', fJ, duree || 1500); }
  finally { window.creerUnite = cu; }
  const vainqueur = r.issue === 'non terminée' ? 'aucun' : ((r.issue === 'J') === ultraEnJ ? 'ultra' : niveauAdv);
  return {carte:CARTE.id, adversaire:niveauAdv, ultra:factionUltra + (ultraEnJ ? ' (J)' : ' (I)'), vainqueur, duree:r.temps, erreur:r.erreur, appareils:air,
    triche:[r.camps.J.inexplique, r.camps.I.inexplique, r.camps.J.unitesSansCommande, r.camps.I.unitesSansCommande, r.camps[u].parCharge].join(' / ')};
}
window.duelUltra = duelUltra;
// Galeries de tir, lot 2 (novembre 2026) : partie d'ordinateurs avec l'option cochée (remise ensuite dans son
// état d'avant), et relevé par camp de ce que fait sa galerie (journal de l'ordinateur : chantier, commandes,
// tirs datés), des unités produites avant et après la fin du chantier, et du résultat habituel (triche).
// Ex. : avecGraine(3, () => partieGaleries([{id:'J', faction:'halden', equipe:'A', niveau:'difficile'},
//        {id:'I', faction:'karsk', equipe:'B', niveau:'normal'}], 900)).
function partieGaleries(liste, duree, opts){
  const avant = optionGaleries, cu = window.creerUnite, prod = {};
  optionGaleries = true;
  window.creerUnite = function(type, camp){
    const e = cu.apply(this, arguments);
    if(temps > 0 && UNITES[type] && !UNITES[type].ouvrier){
      const p = prod[camp] || (prod[camp] = {avant:0, apres:0});
      const g = ents.find(b => b.camp === camp && estGalerie(b) && !b.enCours);
      if(g) p.apres++; else p.avant++;
    }
    return e;
  };
  let r;
  try { r = partieOrdinateurs(liste, duree, opts); }
  finally { window.creerUnite = cu; optionGaleries = avant; }
  const galeries = {};
  for(const id of Object.keys(r.camps)){
    const E = etatsIA[id], J = E && E.galerie ? E.galerie.journal : [];
    const b = ents.find(e => e.camp === id && estGalerie(e));
    galeries[id] = {niveau:r.camps[id].niveau, faction:r.camps[id].faction,
      chantier:(J.find(l => l.quoi === 'chantier') || {}).t, commandes:J.filter(l => l.quoi === 'commande').map(l => l.t),
      tirs:J.filter(l => l.quoi === 'tir').map(l => l.t + ' s → ' + l.cible + ' ' + l.camp + ' (valeur ' + Math.round(l.valeur) + ', ' + l.n + ' missile' + (l.n > 1 ? 's' : '') + ')'),
      etat:b ? (b.mort ? 'détruite' : b.enCours ? 'en chantier' : 'debout ' + Math.round(b.pv) + ' PV') : 'aucune',
      unites:prod[id] || {avant:0, apres:0}};
  }
  const triche = Object.fromEntries(Object.entries(r.camps).map(([id, c]) => [id, c.inexplique + ' / ' + c.unitesSansCommande + ' / réserves ' + c.reserves]));
  // Résumé d'une ligne (lecture rapide) ; triche : écart inexpliqué / unités sans commande / réserves finales.
  const resume = r.temps + ' s, ' + r.issue + (r.erreur ? ', ERREUR ' + r.erreur : '') + ', ' + r.msParPas + ' ms par pas | ' +
    Object.entries(galeries).map(([id, g]) => id + ' ' + g.niveau + ' ' + g.faction + ' : chantier ' + (g.chantier == null ? '—' : g.chantier + ' s') +
      ', ' + g.commandes.length + ' commande(s)' + (g.commandes.length ? ' dès ' + g.commandes[0] + ' s' : '') + ', tirs [' + g.tirs.join(' ; ') + '], ' + g.etat +
      ', unités ' + g.unites.avant + ' avant / ' + g.unites.apres + ' après, triche ' + triche[id]).join(' || ');
  return {temps:r.temps, issue:r.issue, erreur:r.erreur, msParPas:r.msParPas, galeries, triche, resume};
}
window.partieGaleries = partieGaleries;
// Galeries de tir, lot 2 (19 novembre 2026) : partieGaleries surveillée à chaque pas, pour les verdicts
// « ordinateur » du cahier (§ 9.7). Relève, en plus de partieGaleries :
//  - fautes : une unité qui garde pour cible ou pour ordre une galerie fermée depuis au moins un pas ; une
//    galerie fermée qui perd des PV ; un tir, un contre-tir ou une riposte par pouvoir de l'ordinateur dont la
//    cible était une galerie fermée ; une riposte (contre-tir ou pouvoir) arrivée après la fermeture de sa cible ;
//  - occasions de riposte, notées à chaque ouverture d'une galerie : pour chaque ordinateur hostile de niveau
//    Normale et au-dessus, contre-tir possible (Difficile, Ultra : sa galerie fermée, un missile prêt, aucune
//    retenue) et petit pouvoir à cible prêt (Frappe de Halden) ; puis ce qu'il en a fait (journal) ;
//  - réserves minimales de chaque camp.
// La graine est fixée ici (avecGraine), pour qu'une partie se rejoue seule à l'identique.
function partieGaleriesSurveillee(liste, duree, graine){
  const mj = window.miseAJour, S = {fautes:[], occasions:[], reservesMin:{}, arrivees:[]};
  const prec = new Map();   // galerie → {fermee, ouverte, pv} au pas précédent
  const vus = {};           // camp → nombre de lignes de journal déjà lues
  const faute = texte => { if(S.fautes.length < 12) S.fautes.push('t=' + temps.toFixed(1) + ' ' + texte); else S.fautes.length++; };
  window.miseAJour = function(dt){
    const r = mj.apply(this, arguments);
    for(const id of campsEnJeu()){ const v = camps[id].reserves; if(!(id in S.reservesMin) || v < S.reservesMin[id]) S.reservesMin[id] = v; }
    const gals = ents.filter(e => estGalerie(e) && !e.mort);
    for(const g of gals){
      const p = prec.get(g), f = galerieFermee(g);
      if(p && p.fermee && f){
        if(g.pv < p.pv) faute('galerie fermée ' + g.camp + ' touchée (' + Math.round(p.pv - g.pv) + ' PV)');
        for(const e of ents) if(!e.mort && hostile(e.camp, g.camp) && (e.cible === g || (e.ordre && (e.ordre.cible === g || e.ordre.bat === g)))) faute(e.type + ' ' + e.camp + ' vise la galerie fermée de ' + g.camp);
      }
      // Ouverture : occasions de riposte de chaque ordinateur hostile.
      if(p && !p.ouverte && g.galT != null){
        for(const id of campsEnJeu()){
          const R = camps[id].ia && !camps[id].elimine && hostile(id, g.camp) ? reglagesGalerieIA(id) : null;
          if(!R) continue;
          const b = ents.find(e => e.camp === id && estGalerie(e) && !e.enCours && !e.mort);
          const contre = !!(R.contreTir && b && b.gal.t0 === null && b.gal.stock >= 1 && !retenueGalerieIA(id, b, R));
          const C = camps[id], petit = (POUVOIRS[C.faction] || []).find(P => P.cible && !P.super);
          const pouvoir = !!(petit && pouvoirsActifs[id] && C.points >= petit.cout && !((C.recharges[petit.cle] || 0) > 0));
          S.occasions.push({t:temps, camp:id, niveau:niveauIA(id), cibleId:g.id, cibleCamp:g.camp, contre, pouvoir});
        }
      }
      prec.set(g, {fermee:f, ouverte:g.galT != null, pv:g.pv});
    }
    // Décisions de l'ordinateur depuis le pas précédent : la cible n'était jamais une galerie fermée ; une
    // riposte doit arriver avant la fermeture (vérifié à sa date d'arrivée).
    for(const id of campsEnJeu()){
      const E = etatsIA[id], J = E && E.galerie ? E.galerie.journal : null;
      if(!J) continue;
      for(let k = vus[id] || 0; k < J.length; k++){
        const l = J[k];
        if(!['tir', 'contreTir', 'ripostePouvoir'].includes(l.quoi)) continue;
        const c = l.cibleId != null ? ents.find(e => e.id === l.cibleId) : null;
        if(c && estGalerie(c) && galerieFermee(c) && prec.get(c) && prec.get(c).fermee) faute(id + ' ' + l.quoi + ' sur une galerie fermée');
        if(c && l.quoi !== 'tir'){
          const d = l.quoi === 'contreTir' ? delaiTirGalerie(l.n) : delaiPouvoir(POUVOIRS[camps[id].faction].find(P => P.cle === l.pouvoir));
          S.arrivees.push({camp:id, quoi:l.quoi, c, t:temps + d, ok:null});
        }
      }
      vus[id] = J.length;
    }
    for(const a of S.arrivees) if(a.ok === null && temps >= a.t - 1e-6){
      a.ok = a.c.mort || a.c.galT != null;
      if(!a.ok) faute(a.camp + ' ' + a.quoi + ' arrivé après la fermeture de sa cible');
    }
    return r;
  };
  let res;
  // (Étape 2 du lot 3 : partieRejouable, pour que la partie ne dépende plus de ce qui a tourné avant dans la page.)
  try { res = partieRejouable(() => avecGraine(graine, () => partieGaleries(liste, duree))); }
  finally { window.miseAJour = mj; }
  // Ce que chaque ordinateur a fait de ses occasions (journal daté) : contre-tir dans les 4 s, pouvoir dans
  // la durée d'ouverture (CYCLE_GALERIE.duree : 19,5 s depuis le 2 décembre 2026, 17,5 s depuis le 19 novembre, 16 s
  // avant), ou retenue notée dans les 4 s (le contre-tir est alors refusé par la règle du tir ordinaire).
  // (2 décembre 2026, lot allure : fenêtre 3 → 4 s, la limite du contre-tir passant de 2,5 à 3,5 s ; toujours limite + 0,5.)
  for(const o of S.occasions){
    const J = (etatsIA[o.camp] && etatsIA[o.camp].galerie || {journal:[]}).journal;
    const dans = (quoi, s) => J.some(l => l.quoi === quoi && l.cibleId === o.cibleId && l.t >= o.t - 0.1 && l.t <= o.t + s);
    o.contreFait = dans('contreTir', 4); o.retenue = dans('retenue', 4); o.pouvoirFait = dans('ripostePouvoir', CYCLE_GALERIE.duree);
  }
  const ripostes = {};
  for(const id of Object.keys(res.galeries)){
    const J = (etatsIA[id] && etatsIA[id].galerie || {journal:[]}).journal;
    ripostes[id] = J.filter(l => l.quoi === 'contreTir' || l.quoi === 'ripostePouvoir').map(l => l.t + ' s ' + l.quoi + (l.pouvoir ? ' ' + l.pouvoir : '') + ' → ' + l.cible + ' ' + l.camp + ' (ouverte depuis ' + l.galT + ' s)');
    res.galeries[id].contreTirs = J.filter(l => l.quoi === 'contreTir').length;
    res.galeries[id].tirsTotal = J.filter(l => l.quoi === 'tir' || l.quoi === 'contreTir').length;
  }
  return Object.assign(res, {graine, fautes:S.fautes, occasions:S.occasions, ripostes, reservesMin:Object.fromEntries(Object.entries(S.reservesMin).map(([k, v]) => [k, Math.round(v)])),
    arrivees:S.arrivees.map(a => ({camp:a.camp, quoi:a.quoi, ok:a.ok}))});
}
window.partieGaleriesSurveillee = partieGaleriesSurveillee;
// ---------------------------------------------------------------------
//  Galeries de tir, lot 3 (19 novembre 2026) : séries « option décochée contre cochée » à graine fixe, pour
//  régler l'ordinateur par la mesure (cahier § 10, objectifs A et B). Outils de mesure seulement : rien ici
//  ne change le comportement des outils plus haut.
//  Ex. : serieGaleries('DH-NK', [1, 2, 3], 900)  (synchrone : environ 30 s par graine)
//        lancerSerieGaleries('s1', 'DH-NK', [1,2,3,4,5,6,7,8,9,10], 900)  puis lire RESULTATS.s1 (faits, bilan)
//        bilanGaleries(RESULTATS.s1.parties.concat(RESULTATS.s2.parties), 900)  (bilan de plusieurs séries)
// ---------------------------------------------------------------------
// Affrontements de l'objectif C (J à gauche ; D : Difficile, N : Normale, U : Ultra ; H : Halden, K : Karsk).
const campSerie = (id, faction, equipe, niveau) => ({id, faction, equipe, niveau});
const AFFRONTEMENTS_GALERIES = {
  'DH-NK': [campSerie('J', 'halden', 'A', 'difficile'), campSerie('I', 'karsk', 'B', 'normal')],
  'DK-NH': [campSerie('J', 'karsk', 'A', 'difficile'), campSerie('I', 'halden', 'B', 'normal')],
  'NH-DK': [campSerie('J', 'halden', 'A', 'normal'), campSerie('I', 'karsk', 'B', 'difficile')],
  'NK-DH': [campSerie('J', 'karsk', 'A', 'normal'), campSerie('I', 'halden', 'B', 'difficile')],
  'DH-DK': [campSerie('J', 'halden', 'A', 'difficile'), campSerie('I', 'karsk', 'B', 'difficile')],
  'NH-NK': [campSerie('J', 'halden', 'A', 'normal'), campSerie('I', 'karsk', 'B', 'normal')],
  'UH-DK': [campSerie('J', 'halden', 'A', 'ultra'), campSerie('I', 'karsk', 'B', 'difficile')],
  'UK-DH': [campSerie('J', 'karsk', 'A', 'ultra'), campSerie('I', 'halden', 'B', 'difficile')],
  // Hors objectif C : Ultra contre Ultra, où une armée Ultra peut être en retard (défaut 3 du cahier).
  'UH-UK': [campSerie('J', 'halden', 'A', 'ultra'), campSerie('I', 'karsk', 'B', 'ultra')],
  'quatre': [campSerie('J', 'karsk', 'A', 'difficile'), campSerie('I', 'halden', 'B', 'normal'),
             campSerie('K', 'karsk', 'C', 'normal'), campSerie('L', 'halden', 'D', 'difficile')],
};
window.AFFRONTEMENTS_GALERIES = AFFRONTEMENTS_GALERIES;
// Parties option décochée déjà jouées (clé « nom:graine:durée ») : l'option décochée ne dépend pas du réglage de
// l'ordinateur pour les galeries (règle d'or), on ne la rejoue donc pas d'une série à l'autre dans la même page.
// Après un rechargement, on peut les rendre par SANS_GALERIES = {...} (copie d'une page précédente).
window.SANS_GALERIES = {};
// Vainqueur d'une partie qui vient de finir : camps encore en jeu (ex. 'J', ou 'I+K' pour des alliés) ; null si
// la partie n'est pas terminée.
function vainqueurSerie(r){
  if(r.issue === 'non terminée') return null;
  return campsEnJeu().filter(id => !camps[id].elimine).join('+') || 'aucun';
}
// Une graine, jouée option décochée (ou reprise de SANS_GALERIES) puis cochée. Par camp, option cochée : date du
// chantier, commandes de missiles, tirs (contre-tirs compris), unités produites, triche (écart inexpliqué / unités
// sans commande / réserves finales), réserves minimales, et valeur d'armée (somme des prix des unités armées) du
// camp et de la plus forte armée hostile au moment où il pose sa galerie.
// Correction de l'étape 2 (19 novembre 2026) : une partie d'ordinateurs ne remet pas prochainId à 1 (numéros des
// entités) ; or quelques règles en dépendent (sens d'orbite d'un avion, prochainId % 2 ; durée de poursuite,
// u.id % 5). Une même graine donnait donc une partie différente selon ce qui avait tourné avant dans la page
// (relevé : Difficile contre Difficile, graine 2, option cochée, fin à 674, 700, 750 ou 900 s selon l'ordre).
// Les outils de série partent donc tous de prochainId = 1, comme le premier appel d'une page neuve.
function partieRejouable(fn){ prochainId = 1; return fn(); }
function partieSerieGaleries(nom, graine, duree){
  const liste = typeof nom === 'string' ? AFFRONTEMENTS_GALERIES[nom] : nom;
  const cle = (typeof nom === 'string' ? nom : JSON.stringify(nom)) + ':' + graine + ':' + duree;
  const cu = window.creerUnite, cb = window.construireBatiment, mj = window.miseAJour;
  let unites = {}, chantiers = {}, resMin = {};
  window.creerUnite = function(type, camp){
    const e = cu.apply(this, arguments);
    if(temps > 0 && UNITES[type] && !UNITES[type].ouvrier) unites[camp] = (unites[camp] || 0) + 1;
    return e;
  };
  window.construireBatiment = function(camp, type){
    const b = cb.apply(this, arguments);
    if(b && BATIMENTS[type] && BATIMENTS[type].galerie && !chantiers[camp]){
      let fort = 0; for(const id of campsEnJeu()) if(hostile(camp, id) && !camps[id].elimine) fort = Math.max(fort, valeurArmee(id));
      // (Étape 2 : place, contrôle de l'emplacement au moment du chantier, objectif D.)
      chantiers[camp] = {t:Math.round(temps), armee:valeurArmee(camp), plusForte:fort, place:controleEmplacementGalerie(b)};
    }
    return b;
  };
  window.miseAJour = function(){
    const r = mj.apply(this, arguments);
    for(const id of campsEnJeu()){ const v = camps[id].reserves; if(!(id in resMin) || v < resMin[id]) resMin[id] = v; }
    return r;
  };
  let sans, avec, uSans;
  try {
    sans = SANS_GALERIES[cle];
    if(!sans){
      const avant = optionGaleries; optionGaleries = false;
      try { const r = partieRejouable(() => avecGraine(graine, () => partieOrdinateurs(liste, duree))); sans = {fin:r.temps, vainqueur:vainqueurSerie(r), erreur:r.erreur, unites:unites}; }
      finally { optionGaleries = avant; }
      SANS_GALERIES[cle] = sans;
    }
    unites = {}; chantiers = {}; resMin = {};
    const r = partieRejouable(() => avecGraine(graine, () => partieGaleries(liste, duree)));
    avec = {fin:r.temps, vainqueur:vainqueurSerie(r), erreur:r.erreur, camps:{}};
    for(const id of Object.keys(r.galeries)){
      const g = r.galeries[id], E = etatsIA[id], J = E && E.galerie ? E.galerie.journal : [];
      // (Chantier : relevé aussi par l'instrument de construireBatiment, le journal étant limité à 200 lignes.)
      const ch = g.chantier != null ? g.chantier : chantiers[id] ? chantiers[id].t : null;
      avec.camps[id] = {niveau:g.niveau, faction:g.faction, chantier:ch, commandes:g.commandes.length,
        tirs:J.filter(l => l.quoi === 'tir' || l.quoi === 'contreTir').length, unites:unites[id] || 0, triche:r.triche[id],
        resMin:Math.round(resMin[id]), armeeAuChantier:chantiers[id] || null,
        repli:(E && E.galerie && E.galerie.repli) || 0};   // (étape 2 : emplacements pris faute de mieux, ancien calcul)
    }
  } finally { window.creerUnite = cu; window.construireBatiment = cb; window.miseAJour = mj; }
  return {nom:typeof nom === 'string' ? nom : 'liste', graine, duree, sans, avec};
}
window.partieSerieGaleries = partieSerieGaleries;
const medianeSerie = l => { const s = l.slice().sort((a, b) => a - b), n = s.length; return n ? (n % 2 ? s[(n - 1)/2] : (s[n/2 - 1] + s[n/2])/2) : null; };
const pourcent = (a, b) => b ? Math.round(100*a/b) : null;
// Bilan des objectifs du cahier (§ 10), directement en pourcentages.
//  A : parmi les parties terminées option décochée, part encore terminée option cochée (but ≥ 90 %), part au même
//      vainqueur (but ≥ 80 %), et durée médiane cochée / décochée sur ces parties (une partie non terminée compte
//      pour sa durée maximale ; but : hausse ≤ 15 %).
//  B : parmi les parties cochées d'au moins 700 s (terminées plus tard ou non terminées), par niveau et faction,
//      part des camps Normale ou Difficile qui bâtissent leur galerie (but ≥ 60 %) et qui tirent au moins une
//      fois (but ≥ 50 %) ; Ultra : nombre de chantiers posés alors que son armée était en retard (but : 0).
//  E : écarts inexpliqués, unités sans commande, réserves négatives, erreurs (but : 0 partout).
function bilanGaleries(parties, duree){
  duree = duree || (parties[0] && parties[0].duree) || 900;
  parties = parties.filter(p => p && p.sans && p.avec);
  const base = parties.filter(p => p.sans.vainqueur);
  const termine = base.filter(p => p.avec.vainqueur).length, meme = base.filter(p => p.avec.vainqueur === p.sans.vainqueur).length;
  const mS = medianeSerie(base.map(p => p.sans.fin)), mA = medianeSerie(base.map(p => p.avec.vainqueur ? p.avec.fin : duree));
  const A = {terminesSans:base.length, encoreTermines:termine + ' (' + pourcent(termine, base.length) + ' %)', memeVainqueur:meme + ' (' + pourcent(meme, base.length) + ' %)',
    medianeSans:mS, medianeAvec:mA, hausseMediane:mS ? Math.round(100*(mA/mS - 1)) + ' %' : null,
    atteint:!base.length || (termine >= 0.9*base.length && meme >= 0.8*base.length && mA <= 1.15*mS)};
  const longues = parties.filter(p => p.avec.fin >= 700);
  const B = {partiesLongues:longues.length, parCamp:{}, ultra:{chantiers:0, enRetard:0, details:[]}};
  const tous = {normal:{n:0, bati:0, tir:0}, difficile:{n:0, bati:0, tir:0}};
  for(const p of longues) for(const [id, c] of Object.entries(p.avec.camps)){
    if(c.niveau === 'ultra'){
      if(c.armeeAuChantier){ B.ultra.chantiers++; const a = c.armeeAuChantier; if(a.armee < a.plusForte) B.ultra.enRetard++;
        B.ultra.details.push(p.nom + ' g' + p.graine + ' ' + id + ' : ' + a.t + ' s, armée ' + a.armee + ' contre ' + a.plusForte); }
      continue;
    }
    if(!tous[c.niveau]) continue;
    const k = c.niveau + ' ' + c.faction, s = B.parCamp[k] || (B.parCamp[k] = {n:0, bati:0, tir:0});
    for(const x of [s, tous[c.niveau]]){ x.n++; if(c.chantier != null) x.bati++; if(c.tirs >= 1) x.tir++; }
  }
  const lire = s => s.n + ' camps : bâtie ' + pourcent(s.bati, s.n) + ' %, tir ' + pourcent(s.tir, s.n) + ' %';
  for(const k of Object.keys(B.parCamp)) B.parCamp[k] = Object.assign(B.parCamp[k], {lu:lire(B.parCamp[k])});
  B.normale = lire(tous.normal); B.difficile = lire(tous.difficile);
  B.atteint = Object.values(B.parCamp).every(s => s.bati >= 0.6*s.n && s.tir >= 0.5*s.n) && B.ultra.enRetard === 0;
  const E = {fautes:[]};
  for(const p of parties){
    if(p.sans.erreur || p.avec.erreur) E.fautes.push(p.nom + ' g' + p.graine + ' erreur ' + (p.sans.erreur || p.avec.erreur));
    for(const [id, c] of Object.entries(p.avec.camps)) if(!/^0 \/ 0 \//.test(c.triche) || c.resMin < 0) E.fautes.push(p.nom + ' g' + p.graine + ' ' + id + ' triche ' + c.triche + ', réserves min ' + c.resMin);
  }
  E.atteint = !E.fautes.length;
  // D (étape 2, 19 novembre 2026) : emplacements des galeries posées (toutes les parties cochées) : à moins de 3
  // cases du bord, loin de la base (plus de 450 px du QG), cases isolées, sorties bloquées ; cases distinctes par
  // affrontement et camp (une même case pour toutes les graines : « toujours au même endroit »).
  const D = {galeries:0, presDuBord:0, horsBase:0, coupe:0, sortiesBloquees:0, replis:0, distinctes:{}, exemples:[]};
  for(const p of parties) for(const [id, c] of Object.entries(p.avec.camps)){
    D.replis += c.repli || 0;
    const pl = c.armeeAuChantier && c.armeeAuChantier.place;
    if(!pl) continue;
    D.galeries++;
    const k = p.nom + ' ' + id, s = D.distinctes[k] || (D.distinctes[k] = {n:0, cases:{}});
    s.n++; s.cases[pl.c + ',' + pl.r] = 1;
    const f = [];
    if(pl.bord < 3) { D.presDuBord++; f.push('bord ' + pl.bord); }
    if(pl.qg > 450) { D.horsBase++; f.push('QG à ' + pl.qg + ' px'); }
    if(pl.coupe > 0) { D.coupe++; f.push(pl.coupe + ' cases isolées'); }
    if(pl.sortiesBloquees && pl.sortiesBloquees.length) { D.sortiesBloquees++; f.push('sorties ' + pl.sortiesBloquees.join(',')); }
    if(f.length && D.exemples.length < 10) D.exemples.push(p.nom + ' g' + p.graine + ' ' + id + ' : ' + f.join(', '));
  }
  for(const k of Object.keys(D.distinctes)){ const s = D.distinctes[k]; D.distinctes[k] = Object.keys(s.cases).length + ' cases / ' + s.n; }
  D.atteint = D.galeries > 0 && !D.presDuBord && !D.horsBase && !D.coupe && !D.sortiesBloquees &&
    Object.values(D.distinctes).every(v => { const m = v.split(' '); return +m[3] < 2 || +m[0] > 1; });
  return {parties:parties.length, A, B, D, E};
}
window.bilanGaleries = bilanGaleries;
// Lignes courtes d'une série (lecture rapide) : graine, fin et vainqueur sans / avec, puis par camp :
// chantier, commandes, tirs, unités (avec ; entre parenthèses : sans).
function lignesSerieGaleries(parties){
  return parties.filter(p => p && p.avec).map(p => p.nom + ' g' + p.graine + ' | sans ' + p.sans.fin + ' s ' + (p.sans.vainqueur || '—') + ' | avec ' + p.avec.fin + ' s ' + (p.avec.vainqueur || '—') + ' | ' +
    Object.entries(p.avec.camps).map(([id, c]) => id + ' ' + c.niveau.slice(0, 4) + ' ' + c.faction.slice(0, 1).toUpperCase() + ' ch ' + (c.chantier == null ? '—' : c.chantier) + ' cmd ' + c.commandes + ' tir ' + c.tirs +
      ' u ' + c.unites + '(' + ((p.sans.unites || {})[id] || 0) + ')' + (c.armeeAuChantier ? ' arm ' + c.armeeAuChantier.armee + '/' + c.armeeAuChantier.plusForte : '')).join(' ; '));
}
window.lignesSerieGaleries = lignesSerieGaleries;
// Série complète, synchrone (environ 15 s par partie : au-delà de deux graines, préférer lancerSerieGaleries).
function serieGaleries(nom, graines, duree){
  const parties = (graines || [1, 2, 3]).map(g => partieSerieGaleries(nom, g, duree || 900));
  return {nom, parties, lignes:lignesSerieGaleries(parties), bilan:bilanGaleries(parties, duree || 900)};
}
window.serieGaleries = serieGaleries;
// Même série, par morceaux : une graine par tour de la boucle du navigateur (setTimeout), résultat dans
// RESULTATS[cle] = {etat, faits, total, parties, lignes, bilan}, lisible à tout moment par de petits appels.
function lancerSerieGaleries(cle, nom, graines, duree){
  duree = duree || 900;
  const R = RESULTATS[cle] = {etat:'en cours', nom, faits:0, total:graines.length, parties:[], lignes:[], bilan:null};
  let i = 0;
  const pas = () => {
    if(i >= graines.length){ R.bilan = bilanGaleries(R.parties, duree); R.etat = 'fini'; return; }
    try { R.parties.push(partieSerieGaleries(nom, graines[i], duree)); }
    catch(e){ R.parties.push({nom, graine:graines[i], erreur:e.message}); }
    i++; R.faits = i; R.lignes = lignesSerieGaleries(R.parties);
    setTimeout(pas, 10);
  };
  setTimeout(pas, 10);
  return 'lancée : RESULTATS.' + cle;
}
window.lancerSerieGaleries = lancerSerieGaleries;
// Plusieurs séries à la suite, une graine à la fois (même principe) : noms = ['DH-NK', 'NH-NK', ...].
function lancerSeriesGaleries(cle, noms, graines, duree){
  duree = duree || 900;
  const R = RESULTATS[cle] = {etat:'en cours', faits:0, total:noms.length*graines.length, parties:[], lignes:[], bilan:null};
  const travaux = []; for(const n of noms) for(const g of graines) travaux.push([n, g]);
  let i = 0;
  const pas = () => {
    if(i >= travaux.length){ R.bilan = bilanGaleries(R.parties, duree); R.etat = 'fini'; return; }
    const [n, g] = travaux[i];
    try { R.parties.push(partieSerieGaleries(n, g, duree)); }
    catch(e){ R.parties.push({nom:n, graine:g, erreur:e.message}); }
    i++; R.faits = i; R.lignes = lignesSerieGaleries(R.parties);
    setTimeout(pas, 10);
  };
  setTimeout(pas, 10);
  return 'lancées : RESULTATS.' + cle;
}
window.lancerSeriesGaleries = lancerSeriesGaleries;
// Variante par morceaux SYNCHRONES, quand la page est en arrière-plan (le navigateur y ralentit les setTimeout
// enchaînés jusqu'à une graine par minute) : preparerSeriesGaleries('c', noms, graines, 900), puis
// avancerSeriesGaleries('c', 20000) autant de fois qu'il faut (chaque appel joue des graines pendant 20 s au
// plus, et rend ce qui reste) ; RESULTATS.c.bilan est rempli quand tout est joué. Un appel interrompu de
// l'extérieur perd au plus la partie en cours (elle reste dans la file).
function preparerSeriesGaleries(cle, noms, graines, duree){
  const travaux = []; for(const n of noms) for(const g of graines) travaux.push([n, g]);
  RESULTATS[cle] = {etat:'en cours', duree:duree || 900, travaux, faits:0, total:travaux.length, parties:[], lignes:[], bilan:null};
  return travaux.length + ' parties à jouer';
}
window.preparerSeriesGaleries = preparerSeriesGaleries;
function avancerSeriesGaleries(cle, limite){
  const R = RESULTATS[cle], t0 = performance.now();
  while(R.travaux.length && performance.now() - t0 < (limite || 20000)){
    const [n, g] = R.travaux[0];
    R.parties.push(partieSerieGaleries(n, g, R.duree));
    R.travaux.shift(); R.faits++;
  }
  R.lignes = lignesSerieGaleries(R.parties);
  if(!R.travaux.length){ R.bilan = bilanGaleries(R.parties, R.duree); R.etat = 'fini'; }
  return {reste:R.travaux.length, faits:R.faits};
}
window.avancerSeriesGaleries = avancerSeriesGaleries;
// Lot 3, étape 2 (19 novembre 2026), défaut 4 : chantiers d'une partie, datés, avec « aeroVide » vrai quand le
// camp a un aéroport terminé, sans avion ni commande (l'ordinateur attend alors son premier avion, et rien d'autre que
// la galerie ne doit passer option cochée). Ex. : chantiersPartieGaleries('DH-DK', 2, 900, true).batteriesAttente
function chantiersPartieGaleries(nom, graine, duree, cochee){
  const liste = typeof nom === 'string' ? AFFRONTEMENTS_GALERIES[nom] : nom;
  const cb = window.construireBatiment, l = [];
  window.construireBatiment = function(camp, type){
    const b = cb.apply(this, arguments);
    if(b){
      // (Comme dans economieIA : aéroport prêt SANS commande en cours ; avec un avion en commande, l'ordinateur
      // n'attend plus et tout bâtiment peut passer, option décochée comme cochée.)
      const aero = ents.find(e => e.camp === camp && e.def.aeroport && !e.enCours && !e.mort && !e.file.length);
      l.push({t:Math.round(temps), camp, type, aeroVide:!!aero && avionsDe(aero).length === 0});
    }
    return b;
  };
  const avant = optionGaleries; optionGaleries = !!cochee;
  let r;
  try { r = partieRejouable(() => avecGraine(graine, () => partieOrdinateurs(liste, duree || 900))); }
  finally { optionGaleries = avant; window.construireBatiment = cb; }
  const attente = l.filter(x => x.aeroVide && !BATIMENTS[x.type].galerie);
  return {fin:r.temps, issue:r.issue, erreur:r.erreur, chantiers:l, batteriesAttente:attente.filter(x => x.type === 'batterie').map(x => x.camp + ' ' + x.t + ' s'),
    autresAttente:attente.map(x => x.camp + ' ' + x.type + ' ' + x.t + ' s')};
}
window.chantiersPartieGaleries = chantiersPartieGaleries;
// Défaut 5 : contrôle de l'emplacement d'une galerie b (posée). Rend :
//  bord : cases entre la galerie et le bord de la carte (but ≥ 3) ; qg : px jusqu'au QG du camp (ou son bâtiment
//  le plus proche) ; batProche : px jusqu'au plus proche autre bâtiment du camp ;
//  coupe : cases libres que la galerie isole du reste (comptage des cases joignables depuis la sortie du QG, avec
//  et sans la galerie, moins ses 9 cases) : 0 attendu ; sortiesBloquees : bâtiments du camp dont la case de sortie
//  n'est plus joignable depuis celle du QG (0 attendu).
function controleEmplacementGalerie(b){
  const t = b.def.taille, c = Math.round(b.x/TUILE - t/2), r = Math.round(b.y/TUILE - t/2);
  const bord = Math.min(c, r, COLS - (c + t), LIGNES - (r + t));
  const miens = ents.filter(e => e.est === 'batiment' && !e.mort && e.camp === b.camp && e !== b);
  const qg = miens.find(e => e.type === 'qg') || miens[0];
  const caseSortie = e => [Math.max(0, Math.min(COLS-1, Math.floor(e.x/TUILE))), Math.max(0, Math.min(LIGNES-1, Math.floor((e.y + e.rayon + 20)/TUILE)))];
  const joignables = depart => {
    const vu = new Uint8Array(COLS*LIGNES), file = [depart[1]*COLS + depart[0]];
    if(grille[file[0]] !== 0) return {n:0, vu};
    vu[file[0]] = 1; let n = 0;
    while(file.length){
      const k = file.pop(); n++;
      const kc = k % COLS, kr = (k/COLS)|0;
      for(const [dc, dr] of [[1,0],[-1,0],[0,1],[0,-1]]){
        const nc = kc + dc, nr = kr + dr, nk = nr*COLS + nc;
        if(nc < 0 || nr < 0 || nc >= COLS || nr >= LIGNES || vu[nk] || grille[nk] !== 0) continue;
        vu[nk] = 1; file.push(nk);
      }
    }
    return {n, vu};
  };
  if(!qg) return {bord, qg:null};
  const s0 = caseSortie(qg), avec = joignables(s0);
  const cases = [];
  for(let rr = r; rr < r + t; rr++) for(let cc = c; cc < c + t; cc++) if(rr >= 0 && cc >= 0 && rr < LIGNES && cc < COLS){ cases.push(rr*COLS + cc); }
  const avant = cases.map(k => grille[k]);
  for(const k of cases) grille[k] = 0;
  const sans = joignables(s0);
  cases.forEach((k, i) => { grille[k] = avant[i]; });
  const sortiesBloquees = miens.filter(e => { const s = caseSortie(e), k = s[1]*COLS + s[0]; return sans.vu[k] && !avec.vu[k]; }).map(e => e.type);
  let batProche = Infinity; for(const e of miens) batProche = Math.min(batProche, dist(e, b));
  return {c, r, bord, qg:Math.round(dist(qg, b)), batProche:Math.round(batProche), coupe:sans.n - avec.n - cases.length, sortiesBloquees};
}
window.controleEmplacementGalerie = controleEmplacementGalerie;
// Hasard fixé pour rejouer une partie à l'identique : avecGraine(5, () => duelUltra('difficile', false, 'halden')).
function avecGraine(graine, fn){
  let s = graine; const r0 = Math.random;
  Math.random = () => { s = (s*1103515245 + 12345) % 2147483648; return s/2147483648; };
  try { return fn(); } finally { Math.random = r0; }
}
window.avecGraine = avecGraine;
// Pas de simulation irréguliers (21 novembre 2026, lot B, cahier § 12.9) : chaque appel rend un pas tiré entre 1/120 et
// 1/12 s, avec son propre générateur à graine fixe (il ne consomme pas Math.random : les tirages du jeu restent ceux de
// la partie). Pour les règles datées : une date qui ne tombe pas pile sur un pas doit être tenue au pas près.
function pasIrreguliers(graine){
  let s = (graine >>> 0) || 1;
  return () => { s = (s*1103515245 + 12345) % 2147483648; return 1/120 + (1/12 - 1/120)*s/2147483648; };
}
const PAS_MAX_IRREGULIER = 1/12;
// Lot « règles » (1er décembre 2026, cahier travaux/regles/CAHIER-REGLES.md § 1). avecRegles(o, fn) pose l'état demandé,
// appelle fn, puis remet tout en place (même en cas d'erreur) et rend le résultat de fn. Champs de o (tous facultatifs) :
//   mortALElimination, riposteEnRoute, riposteArret, riposteMemoire : valeurs de REGLES (jeu.js) le temps de l'appel ;
//   degatsAnciens:true : la règle 3 éteinte (dégâts des galeries d'avant le lot : 1 200 / 2 000, 600 / 1 800).
// Ex. : avecRegles({riposteEnRoute:false}, () => avecGraine(4242, () => …)) ; une règle éteinte à la fois.
// reglesAnciennes(fn) : les trois éteintes, pour rejouer les parties d'avant le lot (mêmes empreintes exigées).
// fn est appelée tout de suite : à envelopper DANS le rappel de tache, jamais autour. Une promesse rendue par fn n'est
// pas attendue (l'état est remis en place dès son retour).
const DEGATS_GALERIES_ANCIENS = {aiguille:{leger:1200, lourd:2000}, terrier:{leger:600, lourd:1800}};
function avecRegles(o, fn){
  o = o || {};
  const cles = ['mortALElimination', 'riposteEnRoute', 'riposteArret', 'riposteMemoire'];
  const avant = {}; for(const k of cles) avant[k] = REGLES[k];
  const degats = {}; for(const t in DEGATS_GALERIES_ANCIENS){ const G = BATIMENTS[t].galerie; degats[t] = {leger:G.degats, lourd:G.lourd.degats}; }
  try {
    for(const k of cles) if(k in o) REGLES[k] = o[k];
    if(o.degatsAnciens) for(const t in DEGATS_GALERIES_ANCIENS){ const G = BATIMENTS[t].galerie; G.degats = DEGATS_GALERIES_ANCIENS[t].leger; G.lourd.degats = DEGATS_GALERIES_ANCIENS[t].lourd; }
    return fn();
  } finally {
    Object.assign(REGLES, avant);
    for(const t in degats){ const G = BATIMENTS[t].galerie; G.degats = degats[t].leger; G.lourd.degats = degats[t].lourd; }
  }
}
window.avecRegles = avecRegles;
function reglesAnciennes(fn){ return avecRegles({mortALElimination:false, riposteEnRoute:false, degatsAnciens:true}, fn); }
window.reglesAnciennes = reglesAnciennes;

function verifierMissionMoteur(){
  const M = MISSION, pb = [];
  if(!M) return ['aucune mission chargée'];
  const libreT = (c, r) => c >= 0 && r >= 0 && c < COLS && r < LIGNES && grille[r*COLS+c] === 0;
  // --- Départ ---
  for(const camp of ['J','I','N']) for(const e of ((M.depart || {})[camp] || [])){
    if(BATIMENTS[e.type] && e.c != null){
      const t = BATIMENTS[e.type].taille;
      // Avant création des entités, la grille doit être libre ; après, elle vaut 3 (bâtiment).
      for(let r = e.r; r < e.r + t; r++) for(let c = e.c; c < e.c + t; c++){
        const v = grille[r*COLS+c];
        if(v !== 0 && v !== 3) pb.push('départ ' + camp + ' ' + e.type + ' (' + e.c + ',' + e.r + ') : tuile ' + c + ',' + r + ' = ' + v);
      }
    } else if(UNITES[e.type] && !UNITES[e.type].aerien){
      if(!libre(e.x, e.y)) pb.push('départ ' + camp + ' ' + e.type + ' (' + e.x + ',' + e.y + ') sur tuile non libre');
    }
  }
  // --- Accessibilité (recherche de chemin du moteur) ---
  const depJ = ((M.depart || {}).J || []).find(e => UNITES[e.type] && !UNITES[e.type].aerien);
  if(!depJ) return pb;
  const points = [];
  const zone = (z, q) => z && points.push([z.x, z.y, q]);
  for(const o of (M.objectifs || [])) zone(o.zone, 'objectif ' + o.id);
  for(const d of (M.declencheurs || [])){
    if(d.quand && d.quand.zone) zone(d.quand.zone, 'condition ' + d.id);
    for(const a of (d.faire || [])){
      if(a.zone) zone(a.zone, 'zone ' + a.zone.id);
      if(a.objectif && a.objectif.ajouter && a.objectif.ajouter.zone) zone(a.objectif.ajouter.zone, 'objectif ' + a.objectif.ajouter.id);
      if(a.renforts && !a.renforts.unites.every(u => UNITES[u.type] && UNITES[u.type].aerien)){
        points.push([a.renforts.depuis.x, a.renforts.depuis.y, 'renforts depuis (' + d.id + ')']);
        if(a.renforts.vers) points.push([a.renforts.vers.x, a.renforts.vers.y, 'renforts vers (' + d.id + ')']);
      }
      if(a.deplacer) for(const p of a.deplacer.chemin) points.push([p.x, p.y, 'chemin (' + d.id + ')']);
    }
  }
  for(const [x, y, q] of points){
    const ch = trouverChemin(depJ.x, depJ.y, x, y);
    if(!ch || !ch.length){ pb.push(q + ' : aucun chemin vers (' + x + ', ' + y + ')'); continue; }
    const f = ch[ch.length - 1];
    if(Math.hypot(f.x - x, f.y - y) > 120) pb.push(q + ' : le chemin s’arrête à ' + Math.round(Math.hypot(f.x - x, f.y - y)) + ' px du point (' + x + ', ' + y + ')');
  }
  return pb;
}

// ---------------------------------------------------------------------
//  Multijoueur, étapes 1 et 2 (novembre 2026) : ordres et retour au joueur par camp.
// ---------------------------------------------------------------------
// Empreinte de l'état (hachage FNV-1a 32 bits) : temps, réserves, points et élimination de chaque camp,
// puis, pour chaque entité dans l'ordre de ents : id, type, camp, position, points de vie, mort. Sert à
// comparer deux versions du moteur sur des parties à hasard fixé (avecGraine) : même code autonome que celui
// injecté dans la copie de référence.
function empreinteEtat(){
  let h = 2166136261 >>> 0;
  const aj = s => { s = String(s); for(let i = 0; i < s.length; i++){ h ^= s.charCodeAt(i); h = Math.imul(h, 16777619) >>> 0; } };
  aj('t' + temps);
  for(const id of Object.keys(camps).sort()){ const C = camps[id]; aj(id + ':' + C.reserves + ':' + C.points + ':' + !!C.elimine); }
  const n = {};
  for(const e of ents){ aj(e.id + e.type + e.camp + ':' + e.x + ',' + e.y + ':' + e.pv + (e.mort ? 'm' : '')); n[e.camp] = (n[e.camp] || 0) + 1; }
  // Immeubles (28 novembre 2026, lot 4) : occupants (hors de ents) et ruines, SEULEMENT sur une carte qui en porte (les
  // empreintes des autres cartes restent celles d'avant).
  if(immeublesCarte(CARTE).length) for(const e of ents) if(e.def && e.def.immeuble){
    aj('imm' + e.id + (e.ruine ? 'r' : ''));
    for(const u of e.occupants){ aj('o' + u.id + u.type + u.camp + ':' + u.pv); n[u.camp] = (n[u.camp] || 0) + 1; }
  }
  return {empreinte:h.toString(16), temps:+temps.toFixed(2), entites:n, reserves:Object.fromEntries(Object.keys(camps).sort().map(id => [id, Math.round(camps[id].reserves)]))};
}
window.empreinteEtat = empreinteEtat;
// Photographie détaillée de l'état (pour constater qu'un ordre refusé ne change rien) : en plus de
// l'empreinte, les ordres, cibles, chemins, files, points de ralliement, recharges, pause, grille.
function photoEtat(){
  const ref = x => x && typeof x === 'object' ? (x.id != null ? '#' + x.id : noeuds.indexOf(x) >= 0 ? 'n' + noeuds.indexOf(x) : JSON.stringify(x)) : String(x);
  const ordre = o => o ? Object.keys(o).sort().map(k => k + '=' + ref(o[k])).join(',') : '-';
  let g = 0; for(let i = 0; i < grille.length; i++) g = (g*31 + grille[i]) % 1000000007;
  return JSON.stringify({temps, enPause, partieFinie, alliance, mode:mode ? mode.type : null, g, selection:selection.map(e => e.id),
    camps:Object.keys(camps).sort().map(id => [id, camps[id].reserves, camps[id].points, JSON.stringify(camps[id].recharges || {}), !!camps[id].elimine, !!camps[id].ia]),
    ents:ents.map(e => [e.id, e.type, e.camp, e.x, e.y, e.pv, !!e.mort, ordre(e.ordre), ref(e.cible), e.chemin ? e.chemin.length : 0,
      e.file ? e.file.join('+') : '', e.rally ? e.rally.x + ',' + e.rally.y : '', !!e.gare, e.prodT, ref(e.cibleSoin), !!e.enCours]),
    n:[ents.length, projectiles.length, effets.length, evenements.length]});
}
window.photoEtat = photoEtat;
// Ordres invalides ou hostiles envoyés au nom du camp J (une partie en cours : demarrer() si besoin) : chacun
// doit être refusé (ok:false, motif) et l'état doit rester identique (photoEtat avant / après chaque ordre).
// Renvoie {refuses, acceptes:[...], changes:[...], motifs} : acceptes et changes doivent être vides.
function essaiOrdresHostiles(){
  window.enregistrerVictoire = () => {};
  if(!enJeu) demarrer('halden', configTest('halden', 'duel'));
  const de = (camp, f) => ents.find(e => e.camp === camp && !e.mort && f(e));
  const qgJ = de('J', e => e.type === 'qg'), qgI = de('I', e => e.type === 'qg');
  const uJ = de('J', e => e.est === 'unite' && e.def.arme && !e.def.ouvrier), uI = de('I', e => e.est === 'unite' && e.def.arme);
  const oJ = de('J', e => e.est === 'unite' && e.def.ouvrier), oI = de('I', e => e.est === 'unite' && e.def.ouvrier);
  const FJ = FACTIONS[camps.J.faction], FI = FACTIONS[camps.I.faction];
  const requis = Object.keys(BATIMENTS).find(t => BATIMENTS[t].requiert && batimentsConstructibles(FJ).includes(t) && !ents.some(b => b.camp === 'J' && b.type === BATIMENTS[t].requiert));
  const pouvoirI = (POUVOIRS[camps.I.faction] || []).find(p => !(POUVOIRS[camps.J.faction] || []).some(q => q.cle === p.cle));
  const pouvoirJ = (POUVOIRS[camps.J.faction] || []).find(p => p.cible);
  const nonProduit = Object.keys(UNITES).find(t => !(FJ.production.qg || []).includes(t) && !UNITES[t].aerien);
  const x = uJ.x, y = uJ.y, ids = [uJ.id];
  camps.J.points = 0;   // aucun pouvoir payable
  const essais = [
    ['unité d’un autre camp', 'J', {type:'droit', ids:[uI.id], x, y}],
    ['identifiant inconnu', 'J', {type:'droit', ids:[987654], x, y}],
    ['une unité à nous et une adverse', 'J', {type:'droit', ids:[uJ.id, uI.id], x, y}],
    ['x non fini (NaN)', 'J', {type:'droit', ids, x:NaN, y}],
    ['x infini', 'J', {type:'droit', ids, x:Infinity, y}],
    ['hors carte (négatif)', 'J', {type:'droit', ids, x:-50, y}],
    ['hors carte (au-delà)', 'J', {type:'droit', ids, x:LARG + 100, y:HAUT + 100}],
    ['x en texte', 'J', {type:'droit', ids, x:String(x), y}],
    ['ids n’est pas un tableau', 'J', {type:'droit', ids:String(uJ.id), x, y}],
    ['ids vide', 'J', {type:'droit', ids:[], x, y}],
    ['identifiant non entier', 'J', {type:'droit', ids:[uJ.id + 0.5], x, y}],
    ['identifiant en double', 'J', {type:'droit', ids:[uJ.id, uJ.id], x, y}],
    ['trop d’identifiants', 'J', {type:'droit', ids:Array.from({length:201}, (_, i) => i + 1), x, y}],
    ['cible inconnue', 'J', {type:'droit', ids, x, y, cibleId:987654}],
    ['champs manquants', 'J', {type:'droit'}],
    ['attaque-déplacement d’un bâtiment', 'J', {type:'attaqueDeplacement', ids:[qgJ.id], x, y}],
    ['arrêt d’une unité adverse', 'J', {type:'arret', ids:[uI.id]}],
    ['ralliement d’un bâtiment adverse', 'J', {type:'ralliement', ids:[qgI.id], x, y}],
    ['ralliement d’une unité', 'J', {type:'ralliement', ids, x, y}],
    ['bâtiment non constructible (QG)', 'J', {type:'construire', bat:'qg', c:10, r:10, ouvrierIds:[oJ.id]}],
    ['bâtiment inexistant', 'J', {type:'construire', bat:'chateau', c:10, r:10, ouvrierIds:[oJ.id]}],
    ['bâtiment « __proto__ »', 'J', {type:'construire', bat:'__proto__', c:10, r:10, ouvrierIds:[oJ.id]}],
    ['case hors carte', 'J', {type:'construire', bat:'caserne', c:-5, r:3, ouvrierIds:[oJ.id]}],
    ['case en texte', 'J', {type:'construire', bat:'caserne', c:'10', r:'10', ouvrierIds:[oJ.id]}],
    ['emplacement occupé (sur le QG)', 'J', {type:'construire', bat:'caserne', c:qgJ.c, r:qgJ.r, ouvrierIds:[oJ.id]}],
    ['bâtiment requis absent (' + requis + ')', 'J', {type:'construire', bat:requis, c:qgJ.c + 8, r:qgJ.r, ouvrierIds:[oJ.id]}],
    ['ouvrier d’un autre camp', 'J', {type:'construire', bat:'caserne', c:qgJ.c + 8, r:qgJ.r, ouvrierIds:[oI.id]}],
    ['« ouvrier » qui n’en est pas un', 'J', {type:'construire', bat:'caserne', c:qgJ.c + 8, r:qgJ.r, ouvrierIds:[uJ.id]}],
    ['production dans le QG adverse', 'J', {type:'produire', batId:qgI.id, unite:FI.ouvrier}],
    ['type non productible par ce bâtiment (' + nonProduit + ')', 'J', {type:'produire', batId:qgJ.id, unite:nonProduit}],
    ['type d’unité inconnu', 'J', {type:'produire', batId:qgJ.id, unite:'licorne'}],
    ['type « constructor »', 'J', {type:'produire', batId:qgJ.id, unite:'constructor'}],
    ['production par une unité', 'J', {type:'produire', batId:uJ.id, unite:FJ.ouvrier}],
    ['retrait de la file du QG adverse', 'J', {type:'retirer', batId:qgI.id, unite:FI.ouvrier}],
    ['retrait d’un type absent de la file', 'J', {type:'retirer', batId:qgJ.id, unite:FJ.ouvrier}],
    ['pouvoir de l’autre faction (' + (pouvoirI && pouvoirI.cle) + ')', 'J', {type:'pouvoir', cle:pouvoirI && pouvoirI.cle, x, y}],
    ['pouvoir sans points (' + pouvoirJ.cle + ')', 'J', {type:'pouvoir', cle:pouvoirJ.cle, x, y}],
    ['pouvoir, cible en texte', 'J', {type:'pouvoir', cle:pouvoirJ.cle, x:'100', y:'100'}],
    ['pouvoir, cible NaN', 'J', {type:'pouvoir', cle:pouvoirJ.cle, x:NaN, y}],
    ['type d’ordre inconnu', 'J', {type:'teleporter', ids, x, y}],
    ['ordre null', 'J', null],
    ['ordre en texte', 'J', 'droit'],
    ['ordre tableau', 'J', ['droit']],
    ['camp inconnu', 'Z', {type:'droit', ids, x, y}],
    ['camp des envahisseurs', 'X', {type:'arret', ids}],
    ['pause demandée par un camp distant', 'I', {type:'pause'}],
    ['pause, champ « oui » invalide', 'J', {type:'pause', oui:'oui'}],
    ['alliance sans dialogue', 'J', {type:'alliance', oui:true}],
    ['trêve sans invasion', 'J', {type:'proposerTreve'}],
    ['abandon par un camp distant', 'I', {type:'abandon'}],
    ['camp éliminé', 'I', {type:'arret', ids:[uI.id]}, () => { camps.I.elimine = true; }, () => { camps.I.elimine = false; }],
  ];
  const res = {refuses:0, acceptes:[], changes:[], motifs:{}};
  for(const [nom, camp, ordre, avant, apres] of essais){
    if(avant) avant();
    const p0 = photoEtat();
    let r;
    try { r = executerOrdre(camp, ordre); } catch(e){ r = {ok:'EXCEPTION ' + e.message}; }
    const p1 = photoEtat();
    if(apres) apres();
    if(r.ok) res.acceptes.push(nom + ' : ' + r.ok); else res.refuses++;
    if(p1 !== p0) res.changes.push(nom);
    res.motifs[nom] = r.motif;
  }
  // Contre-épreuve : un ordre valide est accepté et change bien l'état.
  const p0 = photoEtat(), r = executerOrdre('J', {type:'droit', ids, x:x + 120, y});
  res.controle = {ok:r.ok, change:photoEtat() !== p0};
  res.nombre = essais.length;
  return res;
}
window.essaiOrdresHostiles = essaiOrdresHostiles;
// Partie où le joueur local tient le camp « id » (I par défaut) : duel J (ordinateur) contre id (humain,
// interface locale). À lancer sur une page fraîche ; la vérification se fait ensuite à l'écran ou dans la console.
function essaiCampLocal(id, factionJ){
  id = id || 'I';
  window.enregistrerVictoire = () => {};
  if(!enJeu) demarrer(factionJ || 'halden', configTest(factionJ || 'halden', 'duel'));
  confierAOrdinateur('J', 'normal');
  camps[id].ia = false;
  definirCampLocal(id);
  return {campLocal:campLocal(), ia:Object.fromEntries(campsEnJeu().map(c => [c, !!camps[c].ia])), faction:camps[id].faction};
}
window.essaiCampLocal = essaiCampLocal;

// ---------------------------------------------------------------------
//  Multijoueur, étapes 3 à 5 (novembre 2026) : comparaison hôte / invité dans le mode d'essai ?echo.
// ---------------------------------------------------------------------
// Robot de l'invité : il joue le camp local de l'invité par des ordres envoyés à l'hôte (executerOrdre détourné
// vers le réseau) ; il ne lit que l'état affiché de l'invité. Production, une caserne, attaque toutes les 40 s.
function robotInvite(etat){
  const moi = campLocal(), C = camps[moi], F = FACTIONS[C.faction];
  const mes = ents.filter(e => e.camp === moi && !e.mort);
  const envoyer = o => { const r = executerOrdre(moi, o); etat.envoyes++; if(!r.ok){ etat.refusLocaux++; etat.motifs[r.code] = (etat.motifs[r.code] || 0) + 1; } };
  let budget = C.reserves;
  const nCol = mes.filter(e => e.def.collecteur).length;
  for(const b of mes){
    if(b.est !== 'batiment' || b.enCours || b.file.length >= 2) continue;
    const liste = (F.production[b.type] || []).filter(t => UNITES[t] && !UNITES[t].avion);
    if(!liste.length) continue;
    const armes = liste.filter(t => UNITES[t].arme && !UNITES[t].ouvrier && !UNITES[t].collecteur);
    const t = b.type === 'qg' ? (nCol < 3 ? liste.find(x => UNITES[x].collecteur) : null) : armes[etat.k++ % Math.max(1, armes.length)];
    if(!t || UNITES[t].cout > budget) continue;
    budget -= UNITES[t].cout;
    envoyer({type:'produire', batId:b.id, unite:t});
  }
  const qg = mes.find(b => b.type === 'qg');
  if(qg && mes.filter(b => b.type === 'caserne').length < 2 && budget >= BATIMENTS.caserne.cout && etat.t - etat.chantierT > 20){
    for(let d = 4; d < 14 && etat.t - etat.chantierT > 20; d++) for(const [dc, dr] of [[d, 0], [-d, 0], [0, d], [0, -d], [d, d], [-d, -d]]){
      const c = qg.c + dc, r = qg.r + dr;
      if(emplacementValide('caserne', c, r, true)){ envoyer({type:'construire', bat:'caserne', c, r}); etat.chantierT = etat.t; break; }
    }
  }
  if(etat.t % 40 === 0){
    const armee = mes.filter(e => e.est === 'unite' && e.def.arme && !e.def.ouvrier && !e.def.collecteur);
    const cible = ents.find(e => e.type === 'qg' && !e.mort && hostile(moi, e.camp));
    if(armee.length >= 6 && cible) envoyer({type:'attaqueDeplacement', ids:armee.slice(0, 200).map(e => e.id), x:cible.x, y:cible.y, cibleId:null});
  }
  etat.t++;
}
window.robotInvite = robotInvite;
// Partie de « duree » secondes dans le mode ?echo (page ouverte avec ?echo&verif, retard et pertes réglés dans
// l'adresse : &retard=150&perte=5), menée en temps réel par le minuteur du Worker de reseau.js (non bridé en
// arrière-plan). Compare champ par champ l'hôte et l'invité :
//  - brut : dernier instantané appliqué par l'invité contre l'état de l'hôte au même instant (positions,
//    entités manquantes ou en trop, réserves, files de production) ;
//  - affichage : positions lissées de l'invité à son instant d'affichage contre celles de l'hôte au même instant
//    de jeu (interpolées entre deux pas de l'hôte) ;
//  - sauts : déplacements affichés de plus de 40 px en un pas de 0,05 s alors que l'hôte a bougé de moins de 20 px.
// Renvoie une promesse du rapport (chiffres mesurés, rien d'estimé).
function essaiEcho(opts){
  opts = Object.assign({duree:480, robot:true, dessin:1}, opts || {});
  if(modeReseau !== 'echo' || !echo.pret) return Promise.resolve({erreur:'ouvrir la page avec ?echo&verif et attendre echo.pret'});
  window.enregistrerVictoire = () => {};
  echo.piloteExterne = true;
  const histo = [];
  const photo = () => {
    const pos = new Map(), files = new Map(), res = {};
    for(const e of ents){ if(e.mort) continue; pos.set(e.id, e.est === 'unite' ? [e.x, e.y] : null); if(e.est === 'batiment') files.set(e.id, e.file.join('+')); }
    for(const id of campsEnJeu()) res[id] = camps[id].reserves;
    return {T:temps, pos, files, res};
  };
  const posHote = (id, T) => {
    for(let i = histo.length - 1; i > 0; i--){
      const a = histo[i - 1], b = histo[i];
      if(a.T <= T + 1e-9 && T <= b.T + 1e-9){
        const pa = a.pos.get(id), pb = b.pos.get(id);
        if(!pa || !pb) return pa || pb || null;
        const f = b.T > a.T ? (T - a.T)/(b.T - a.T) : 0;
        return [pa[0] + (pb[0] - pa[0])*f, pa[1] + (pb[1] - pa[1])*f];
      }
    }
    return null;
  };
  const M = {aff:[], brutMax:0, brutSomme:0, brutN:0, manquantes:0, enTrop:0, manquantesMax:0, enTropMax:0, reservesMax:0, files:0,
    echantillons:0, sansHote:0, sauts:0, sautsEx:[], erreurs:[], entitesHote:0, entitesInvite:0};
  const robot = {t:0, k:0, envoyes:0, refusLocaux:0, motifs:{}, chantierT:-99};
  echo.apresPasHote = () => { histo.push(photo()); if(histo.length > 80) histo.shift(); };
  let prec = new Map(), TaPrec = null;
  const comparer = final => {
    const s0 = invite.courant; if(!s0) return;
    const h0 = histo.find(h => Math.abs(h.T - s0.T) < 0.0015);
    if(!h0){ M.sansHote++; return; }
    M.echantillons++;
    for(const [id, r] of s0.unites){ const p = h0.pos.get(id); if(p){ const d = Math.hypot(r.x - p[0], r.y - p[1]); M.brutSomme += d; M.brutN++; if(d > M.brutMax) M.brutMax = d; } }
    let manq = 0, trop = 0;
    for(const id of h0.pos.keys()) if(!invite.index.has(id)) manq++;
    for(const id of invite.index.keys()) if(!h0.pos.has(id)) trop++;
    M.manquantes += manq; M.enTrop += trop; M.manquantesMax = Math.max(M.manquantesMax, manq); M.enTropMax = Math.max(M.enTropMax, trop);
    for(const id in h0.res) if(camps[id]) M.reservesMax = Math.max(M.reservesMax, Math.abs(camps[id].reserves - h0.res[id]));
    for(const [id, f] of h0.files){ const b = invite.index.get(id); if(b && b.file.join('+') !== f) M.files++; }
    // Affichage : positions lissées à l'instant d'affichage.
    for(const e of ents){ if(e.mort || e.est !== 'unite') continue; const p = posHote(e.id, invite.Ta); if(p) M.aff.push(Math.hypot(e.x - p[0], e.y - p[1])); }
    if(final){ M.entitesHote = h0.pos.size; M.entitesInvite = invite.index.size; M.final = {manquantes:manq, enTrop:trop}; }
  };
  echo.apresPasInvite = () => {
    // Sauts visibles d'un pas à l'autre.
    const Ta = invite.Ta, cur = new Map();
    for(const e of ents){
      if(e.mort || e.est !== 'unite') continue;
      cur.set(e.id, [e.x, e.y]);
      const q = prec.get(e.id);
      if(q && TaPrec != null){
        const d = Math.hypot(e.x - q[0], e.y - q[1]);
        if(d > 40){
          const a = posHote(e.id, TaPrec), b = posHote(e.id, Ta), dh = a && b ? Math.hypot(b[0] - a[0], b[1] - a[1]) : null;
          if(dh !== null && dh < 20){ M.sauts++; if(M.sautsEx.length < 5) M.sautsEx.push({id:e.id, type:e.type, d:+d.toFixed(1), hote:+dh.toFixed(1), Ta:+Ta.toFixed(2)}); }
        }
      }
    }
    prec = cur; TaPrec = Ta;
  };
  const debut = performance.now();
  let pas = 0;
  return new Promise(fin => {
    let arret = null, fini = false;
    const terminer = () => {
      if(fini) return; fini = true;
      if(arret) arret();
      echo.apresPasHote = echo.apresPasInvite = null; echo.piloteExterne = false;
      comparer(true);
      const aff = M.aff.sort((a, b) => a - b), duree = (performance.now() - debut)/1000;
      const H = echo.salonHote, I = echo.salonInvite, dh = H.debit(), di = I.debit();
      fin({
        dureeReelle:+duree.toFixed(1), tempsHote:+dansMonde(mondes.hote, () => temps).toFixed(2), tempsInvite:+invite.Ta.toFixed(2),
        reglages:{retard:echo.bus && echo.bus.params, stats:echo.bus && echo.bus.stats},
        debit:{hoteEnvoiOctetsParS:+(dh.envoi.octets/duree).toFixed(0), inviteReceptionOctetsParS:+(di.reception.octets/duree).toFixed(0),
          inviteEnvoiOctetsParS:+(di.envoi.octets/duree).toFixed(0), messagesHoteParS:+(dh.envoi.messages/duree).toFixed(1)},
        instantanes:{hote:H.statistiques().instantanes, invite:I.statistiques().instantanes, appliques:invite.appliques, recalages:invite.recalages},
        evenements:I.statistiques().evenements,
        ordres:{robot, hote:hoteReseau.ordres, invite:I.statistiques().ordres},
        ecartBrut:{moyen:M.brutN ? +(M.brutSomme/M.brutN).toFixed(4) : null, max:+M.brutMax.toFixed(4), mesures:M.brutN},
        ecartAffichage:{moyen:aff.length ? +(aff.reduce((s, v) => s + v, 0)/aff.length).toFixed(2) : null,
          median:aff.length ? +aff[aff.length >> 1].toFixed(2) : null, p95:aff.length ? +aff[Math.floor(aff.length*0.95)].toFixed(2) : null,
          max:aff.length ? +aff[aff.length - 1].toFixed(2) : null, mesures:aff.length},
        entites:{echantillons:M.echantillons, sansHote:M.sansHote, manquantesCumul:M.manquantes, enTropCumul:M.enTrop, manquantesMax:M.manquantesMax,
          enTropMax:M.enTropMax, final:M.final, hote:M.entitesHote, invite:M.entitesInvite},
        reservesEcartMax:+M.reservesMax.toFixed(2), filesDifferentes:M.files,
        sautsVisibles:M.sauts, exemplesSauts:M.sautsEx, erreurs:M.erreurs,
        camps:Object.fromEntries(campsEnJeu().map(id => [id, {elimine:!!camps[id].elimine, reserves:Math.round(camps[id].reserves)}])),
      });
    };
    const tic = () => {
      if(fini) return;
      const du = Math.min(4, Math.floor((performance.now() - debut)/50) - pas);
      for(let k = 0; k < du; k++){
        pasEcho(0.05); pas++;
        if(pas % 20 === 0){
          if(opts.robot) robotInvite(robot);
          comparer(false);
          if(opts.dessin && (pas/20) % opts.dessin === 0) dessiner(0.05);
        }
        if(pas*0.05 >= opts.duree){ terminer(); return; }
      }
    };
    arret = Reseau.minuteur(50, () => { try { tic(); } catch(e){ M.erreurs.push('t=' + invite.Ta.toFixed(1) + ' ' + e.message + ' | ' + String(e.stack || '').split('\n').slice(1, 3).join(' | ')); terminer(); } });
  });
}
window.essaiEcho = essaiEcho;

// ---------------------------------------------------------------------
//  Galeries de tir en ligne, lot 1 (20 novembre 2026, travaux/multijoueur/CAHIER-GALERIES-EN-LIGNE.md § 8)
//  Page : front-de-sel.html?echo&galeries=1&camps=2&verif, attendre echo.pret, puis
//    tache('gel', () => 'lancé') ; testerGaleriesEnLigne().then(r => RESULTATS.gel = r)
//  (ou simplement testerGaleriesEnLigne('gel') : le rapport arrive dans RESULTATS.gel, environ 40 s plus tard).
//  Mené en temps réel par le minuteur du Worker (la boucle locale de reseau.js a un vrai retard). L'invité (I,
//  Karsk, monde affiché) donne ses ordres par executerOrdre → réseau simulé → hôte : construire la galerie,
//  fabriquer un missile, un tir refusé sur place (hors carte), puis tirer sur le QG de J. Pour aller vite, dans le
//  monde de l'hôte et par les seules données du moteur : réserves gonflées, usine posée, chantier achevé d'un coup,
//  fabrication raccourcie (fabT), galerie de J posée et chargée, son tir ordonné par executerOrdre chez l'hôte.
//  Comparé à chaque instantané appliqué par l'invité : état des deux galeries (stock, fab, fabT arrondi, t0 à
//  1/50 s, n, tires) contre celui de l'hôte au même instant. Renvoie une promesse de verdicts {nom, ok, detail}.
// ---------------------------------------------------------------------
function testerGaleriesEnLigne(cle){
  if(modeReseau !== 'echo' || !echo.pret || !mondes) return Promise.resolve([{nom:'page ?echo&galeries=1&verif prête', ok:false, detail:{modeReseau, pret:echo.pret}}]);
  const H = mondes.hote, V = [], verdict = (nom, ok, detail) => V.push({nom, ok:!!ok, detail});
  if(cle) RESULTATS[cle] = 'en cours';
  verdict('réglage galeries actif dans les deux mondes (?echo&galeries=1), barre de l’invité avec la galerie',
    galeriesEnLigne === true && galeriesActives() && dansMonde(H, () => galeriesActives())
    // (lot 2 : batterie et radar aussi, DEFENSE_EN_LIGNE retiré)
    && batimentsConstructibles(faction('I')).includes('terrier') && batimentsConstructibles(faction('I')).includes('parasol'),
    {galeriesEnLigne, liste:batimentsConstructibles(faction('I'))});
  echo.piloteExterne = true;
  window.enregistrerVictoire = () => {};
  const r2 = v => v == null ? v : Math.round(v*100)/100;
  // (22 novembre 2026, lot B en ligne : lourd, fabLourd, cycleLourd comparés aussi.)
  const etatGal = g => g ? {stock:g.stock, fab:g.fab, fabS:Math.ceil(g.fabT - 1e-6), t0:g.t0, n:g.n, tires:g.tires,
    lourd:g.lourd || 0, fabLourd:g.fabLourd || 0, cycleLourd:g.cycleLourd === true} : null;
  // Monde de l'hôte : préparation.
  const prep = dansMonde(H, () => {
    camps.I.reserves = 6000; camps.J.reserves = Math.max(camps.J.reserves, 3000);
    const qI = ents.find(b => b.camp === 'I' && b.type === 'qg' && !b.mort), qJ = ents.find(b => b.camp === 'J' && b.type === 'qg' && !b.mort);
    let usine = ents.find(b => b.camp === 'I' && b.type === 'usine' && !b.mort && !b.enCours);
    if(!usine){ const p = trouverEmplacement('usine', {x:qI.x + 150, y:qI.y}); usine = creerBatiment('usine', 'I', p.c, p.r, true); }
    const pT = trouverEmplacement('terrier', {x:qI.x - 160, y:qI.y + 60});
    return {qI:{id:qI.id, x:qI.x, y:qI.y}, qJ:{id:qJ.id, x:qJ.x, y:qJ.y}, usine:usine.id, pT};
  });
  const histo = [];
  const G = {terrier:null, aiguille:null};   // identifiants (monde de l'hôte = mêmes chez l'invité)
  echo.apresPasHote = () => {
    const h = {T:temps, gal:{}, pvQG:{}};
    for(const e of ents) if(!e.mort && e.gal && !e.enCours) h.gal[e.id] = etatGal(e.gal);
    for(const e of ents) if(!e.mort && e.type === 'qg') h.pvQG[e.camp] = e.pv;
    histo.push(h); if(histo.length > 120) histo.shift();
  };
  const M = {ecarts:0, comparaisons:0, ecartsEx:[], galT:[], missiles:new Set(), marqueurs:new Set(), missilesParCamp:{}, erreurs:[], lignes:{},
    pvQGJ:[], pvEcart:0, lourds:new Set(), galLourdVu:false, lourdEx:null, poses:0, posesEcarts:0, posesOuvertes:0, posesEx:[]};
  echo.apresPasInvite = () => {
    // 2 décembre 2026, lot allure (cahier § 3) : chez l'invité aussi, à chaque pas (pas réels, donc irréguliers), la trappe
    // est fermée à l'image (R3D.Batiments.poseTrappe, vantaux à 0) exactement quand galerieFermee le dit.
    if(window.R3D && R3D.Batiments && R3D.Batiments.poseTrappe) for(const b of invite.index.values()){
      if(!b || b.mort || b.enCours || !b.gal || !estGalerie(b)) continue;
      const fermeImage = R3D.Batiments.poseTrappe(b.galT, b.galN).vantaux === 0;
      M.poses++;
      if(fermeImage !== galerieFermee(b)){ M.posesEcarts++; if(M.posesEx.length < 4) M.posesEx.push({id:b.id, galT:r2(b.galT), t0:b.gal.t0}); }
      if(!fermeImage) M.posesOuvertes++;
    }
    // Effets recréés chez l'invité : chacun compté une fois (objets distincts).
    for(const f of effets){
      if(f.type === 'missile' && f.galerie && f.lourd && !M.lourds.has(f)){ M.lourds.add(f); M.lourdEx = {camp:f.camp, galerie:f.galerie, duree:f.duree, lourd:f.lourd}; }
      if(f.type === 'missile' && f.galerie && !f.lourd && !M.missiles.has(f)){ M.missiles.add(f); M.missilesParCamp[f.camp] = (M.missilesParCamp[f.camp] || 0) + 1;
        if(!M.premierMissile) M.premierMissile = {camp:f.camp, galerie:f.galerie, x0:r2(f.x0), y0:r2(f.y0), duree:f.duree}; }
      if(f.type === 'marqueur' && f.pouvoir === 'galerie' && phase < 6) M.marqueurs.add(f);   // (premiers tirs : le lourd a le sien)
    }
    const t = G.terrier && invite.index.get(G.terrier);
    if(t && t.galT != null && phase < 6) M.galT.push(r2(t.galT));   // (premier cycle seulement : le second est celui du lourd)
    if(t && t.galLourd === true) M.galLourdVu = true;
    // Galeries de l'invité contre l'hôte au même instant (dernier instantané appliqué).
    const s0 = invite.courant; if(!s0) return;
    const h = histo.find(x => Math.abs(x.T - s0.T) < 0.0015); if(!h) return;
    for(const id in h.gal){
      const b = invite.index.get(+id); M.comparaisons++;
      const a = h.gal[id], g = b && etatGal(b.gal);
      const ok = g && a.stock === g.stock && a.fab === g.fab && a.fabS === g.fabS && a.n === g.n && a.tires === g.tires
        && a.lourd === g.lourd && a.fabLourd === g.fabLourd && a.cycleLourd === g.cycleLourd
        // t0 : deux arrondis au 1/50 s (heure de l'instantané et heure de t0), d'où 0,02 s au plus (mesuré : 0,02).
        && (a.t0 === null ? g.t0 === null : g.t0 !== null && Math.abs(a.t0 - g.t0) <= 0.0201);
      if(!ok){ M.ecarts++; if(M.ecartsEx.length < 5) M.ecartsEx.push({id, T:r2(s0.T), hote:a, invite:g}); }
    }
    const qJ = invite.index.get(prep.qJ.id);
    if(qJ && h.pvQG.J != null){ const d = Math.abs(qJ.pv - h.pvQG.J); if(d > M.pvEcart) M.pvEcart = d; }
  };
  let phase = 0, phaseT = performance.now(), pas = 0, tirT = null, recusAvant = 0, resAvant = 0;
  const debut = performance.now();
  const suite = () => { phase++; phaseT = performance.now(); };
  const delaiDepasse = s => performance.now() - phaseT > s*1000;
  const promesse = new Promise(fin => {
    let arret = null, fini = false;
    const terminer = raison => {
      if(fini) return; fini = true;
      if(arret) arret();
      echo.apresPasHote = echo.apresPasInvite = null; echo.piloteExterne = false;
      if(raison) verdict('déroulé complet (' + raison + ')', false, {phase});
      const g = M.galT;
      let monotone = true; for(let i = 1; i < g.length; i++) if(g[i] < g[i - 1] - 1e-9) monotone = false;
      // (2 décembre 2026, lot allure : 17,5 → 19,5 et 17,3 → 19,3, la fermeture passant à 19,5 s.)
      verdict('invité : galT du terrier avance de 0 à 19,5 sans reculer, puis null (fermée)',
        g.length > 100 && g[0] <= 0.3 && Math.max(...g) >= 19.3 && Math.max(...g) <= 19.5 && monotone && invite.index.get(G.terrier) && invite.index.get(G.terrier).galT === null,
        {mesures:g.length, premier:g[0], max:g.length ? Math.max(...g) : null, monotone});
      verdict('image ⇔ règle (invité) : à chaque pas, trappe fermée à l’image exactement quand galerieFermee est vraie (galeries ouvertes vues)',
        M.poses > 100 && M.posesEcarts === 0 && M.posesOuvertes > 50, {poses:M.poses, ecarts:M.posesEcarts, ouvertes:M.posesOuvertes, exemples:M.posesEx});
      verdict('invité : un missile de galerie par tir, recréé une fois (I : 1, J : 1), avec point de départ ; deux marqueurs « galerie »',
        M.missilesParCamp.I === 1 && M.missilesParCamp.J === 1 && M.marqueurs.size === 2 && M.premierMissile && M.premierMissile.x0 != null,
        {missiles:M.missilesParCamp, marqueurs:M.marqueurs.size, premier:M.premierMissile});
      verdict('aucun écart entre les galeries de l’invité et celles de l’hôte au même instant', M.comparaisons > 100 && M.ecarts === 0,
        {comparaisons:M.comparaisons, ecarts:M.ecarts, exemples:M.ecartsEx});
      const pvJ = M.pvQGJ;
      // (Comparaison au même instant de jeu seulement, M.pvEcart : relevés à la fin, l'hôte a de l'avance sur l'affichage
      // de l'invité, et un ouvrier de J peut réparer entre-temps ; vu le 20 novembre 2026, 12 PV d'écart ainsi.)
      verdict('invité : dégâts du missile visibles sur le QG de J, égaux à ceux de l’hôte au même instant (à 1/255 près)',
        pvJ.length === 2 && pvJ[1].invite < pvJ[0].invite - 50 && M.pvEcart <= pvJ[1].pvMax/255 + 1e-6,
        {pvJ, ecartMaxPendant:r2(M.pvEcart)});
      verdict('ordres de l’hôte : reçus et acceptés, aucun refus inattendu', hoteReseau.ordres.refuses === 0 && hoteReseau.ordres.acceptes >= 3, hoteReseau.ordres);
      verdict('aucune erreur pendant l’essai', !M.erreurs.length, M.erreurs);
      const res = {verdicts:V, reussis:V.filter(v => v.ok).length + ' / ' + V.length, dureeReelle:r2((performance.now() - debut)/1000), lignes:M.lignes};
      if(cle) RESULTATS[cle] = res;
      fin(res);
    };
    const etape = () => {
      if(phase === 0){
        // Ordre de construction de l'invité (camp local, monde affiché).
        recusAvant = hoteReseau.ordres.recus;
        const r = executerOrdre('I', {type:'construire', bat:'terrier', c:prep.pT.c, r:prep.pT.r});
        verdict('invité : ordre « construire terrier » envoyé', r.ok && r.envoye, r);
        suite();
      } else if(phase === 1){
        const ch = dansMonde(H, () => ents.find(b => b.camp === 'I' && b.type === 'terrier' && !b.mort));
        if(ch){
          G.terrier = ch.id;
          dansMonde(H, () => {
            ch.progres = 1; ch.enCours = false; ch.pv = ch.pvMax;   // chantier achevé d'un coup (essai)
            const pA = trouverEmplacement('aiguille', {x:prep.qJ.x + 170, y:prep.qJ.y + 60});
            const a = creerBatiment('aiguille', 'J', pA.c, pA.r, true); G.aiguille = a.id;
          });
          verdict('hôte : chantier du terrier ouvert par l’ordre de l’invité', true, {id:ch.id});
          suite();
        } else if(delaiDepasse(5)) terminer('chantier jamais ouvert');
      } else if(phase === 2){
        const b = invite.index.get(G.terrier);
        if(b && !b.enCours && b.gal){
          M.lignes.ferme = ligneEtatGalerie(b, true);
          verdict('invité : fiche du terrier terminé « Fermée — aucun missile (à fabriquer) », boutons possibles', M.lignes.ferme === 'Fermée — aucun missile (à fabriquer)'
            && empechementFabrication(b) === null && galerieFermee(b), {ligne:M.lignes.ferme, fab:empechementFabrication(b)});
          resAvant = dansMonde(H, () => camps.I.reserves);
          const r = executerOrdre('I', {type:'fabriquerMissile', id:G.terrier});
          verdict('invité : ordre « fabriquer un missile » envoyé', r.ok && r.envoye, r);
          suite();
        } else if(delaiDepasse(5)) terminer('terrier jamais vu terminé chez l’invité');
      } else if(phase === 3){
        const b = invite.index.get(G.terrier), gH = dansMonde(H, () => entiteParId(G.terrier).gal);
        if(b && b.gal.fab === 1 && gH.fab === 1){
          M.lignes.fabrication = ligneEtatGalerie(b, true);
          const paye = dansMonde(H, () => resAvant - camps.I.reserves);
          verdict('fabrication : hôte payé 220, invité « Fermée — Fabrication 60 s » (ou 59 s)', Math.abs(paye - 220) < 30 && /^Fermée — Fabrication (60|59) s$/.test(M.lignes.fabrication),
            {paye:r2(paye), ligne:M.lignes.fabrication});
          dansMonde(H, () => { gH.fabT = Math.min(gH.fabT, 0.6); });   // fabrication raccourcie (essai)
          suite();
        } else if(delaiDepasse(5)) terminer('fabrication jamais vue');
      } else if(phase === 4){
        const b = invite.index.get(G.terrier);
        if(b && b.gal.stock === 1 && b.gal.fab === 0){
          M.lignes.pret = ligneEtatGalerie(b, true);
          // Refus sur place (contrôle local, rien n'est envoyé), puis le vrai tir sur le QG de J.
          const recus = hoteReseau.ordres.recus, envoyes = echo.salonInvite.statistiques().ordres;
          const k = executerOrdre('I', {type:'tirGalerie', id:G.terrier, x:-5, y:100});
          const t = executerOrdre('I', {type:'tirGalerie', id:G.terrier, x:prep.qJ.x, y:prep.qJ.y});
          verdict('invité : tir hors carte refusé sur place (« Cible hors de la carte. », code coordonnees, non envoyé) ; vrai tir envoyé',
            !k.ok && k.motif === 'Cible hors de la carte.' && k.code === 'coordonnees' && k.genre === 'alerte' && t.ok && t.envoye && M.lignes.pret === 'Fermée — 1 missile prêt sur 2',
            {refus:k, tir:t, ligne:M.lignes.pret, envoyes});
          // Hôte (J, monde de l'hôte) : sa galerie chargée, tir ordonné sur le QG de I.
          const rJ = dansMonde(H, () => { const a = entiteParId(G.aiguille); a.gal.stock = 1; return executerOrdre('J', {type:'tirGalerie', id:a.id, x:prep.qI.x, y:prep.qI.y}); });
          verdict('hôte : tir de sa galerie accepté', rJ.ok, rJ);
          M.pvQGJ.push({invite:invite.index.get(prep.qJ.id).pv, hote:dansMonde(H, () => entiteParId(prep.qJ.id).pv), pvMax:invite.index.get(prep.qJ.id).pvMax});
          suite();
        } else if(delaiDepasse(5)) terminer('missile jamais prêt');
      } else if(phase === 5){
        const b = invite.index.get(G.terrier);
        if(b && b.galT != null && tirT === null){ tirT = performance.now(); M.lignes.ouverture = ligneEtatGalerie(b, true); }
        // (Relevé « Impact dans » après le second départ : galT > 12 depuis le 2 décembre 2026, lot allure, départs à
        // 10,5 et 11,1 s ; > 11 avec les départs à 9,5 et 10,1 s.)
        if(b && b.galT != null && b.galT > 12 && !M.lignes.impact) M.lignes.impact = ligneEtatGalerie(b, true);
        if(tirT !== null && b && b.galT === null && performance.now() - tirT > 15000){
          M.lignes.apres = ligneEtatGalerie(b, true);
          M.pvQGJ.push({invite:invite.index.get(prep.qJ.id).pv, hote:dansMonde(H, () => entiteParId(prep.qJ.id).pv), pvMax:invite.index.get(prep.qJ.id).pvMax});
          verdict('invité : fiche du terrier pendant et après le cycle', /\(vulnérable\)$/.test(M.lignes.ouverture || '') && /^Impact dans \d+ s \(vulnérable\)$/.test(M.lignes.impact || '')
            && M.lignes.apres === 'Fermée — aucun missile (à fabriquer)', {ouverture:M.lignes.ouverture, impact:M.lignes.impact, apres:M.lignes.apres});
          suite();
        } else if(delaiDepasse(30)) terminer('cycle de tir jamais terminé chez l’invité');
      } else if(phase === 6){
        // Lot B en ligne (22 novembre 2026) : l'invité commande un missile lourd (galerie vide), le tire sur le QG de J.
        const b = invite.index.get(G.terrier);
        if(b && b.gal.t0 === null && b.gal.stock === 0 && b.gal.fab === 0){
          resAvant = dansMonde(H, () => camps.I.reserves);
          const r = executerOrdre('I', {type:'fabriquerMissileLourd', id:G.terrier});
          verdict('lot B : invité, ordre « fabriquer un missile lourd » contrôlé sur place puis envoyé', r.ok && r.envoye && empechementFabricationLourd(b) === null, r);
          suite();
        } else if(delaiDepasse(5)) terminer('terrier jamais vide chez l’invité');
      } else if(phase === 7){
        const b = invite.index.get(G.terrier), gH = dansMonde(H, () => entiteParId(G.terrier).gal);
        if(b && b.gal.fabLourd === 1 && gH.fabLourd === 1){
          M.lignes.fabLourd = ligneEtatGalerie(b, true);
          const paye = dansMonde(H, () => resAvant - camps.I.reserves), refusLeger = executerOrdre('I', {type:'fabriquerMissile', id:G.terrier});
          verdict('lot B : hôte payé 800, invité « Fermée — missile lourd : fabrication 220 s » (ou 219 s), léger refusé sur place',
            Math.abs(paye - 800) < 30 && /^Fermée — missile lourd : fabrication (220|219) s$/.test(M.lignes.fabLourd) && !refusLeger.ok && refusLeger.motif === MOTIF_GALERIE_LOURDE,
            {paye:r2(paye), ligne:M.lignes.fabLourd, refusLeger});
          dansMonde(H, () => { gH.fabT = Math.min(gH.fabT, 0.6); });   // fabrication raccourcie (essai)
          suite();
        } else if(delaiDepasse(5)) terminer('fabrication du lourd jamais vue');
      } else if(phase === 8){
        const b = invite.index.get(G.terrier);
        if(b && b.gal.lourd === 1){
          M.lignes.lourdPret = ligneEtatGalerie(b, true);
          const t = executerOrdre('I', {type:'tirGalerie', id:G.terrier, x:prep.qJ.x, y:prep.qJ.y});
          // (1er décembre 2026, lot règles, règle 3 : lourd du Terrier 1 800 → 2 500.)
          verdict('lot B : invité « Fermée — missile lourd prêt », étiquette « lourd, 2500 dégâts », tir envoyé', M.lignes.lourdPret === 'Fermée — missile lourd prêt'
            && etiquetteTirGalerie(b) === 'lourd, 2500 dégâts' && t.ok && t.envoye, {ligne:M.lignes.lourdPret, tir:t});
          tirT = performance.now();
          suite();
        } else if(delaiDepasse(5)) terminer('lourd jamais prêt chez l’invité');
      } else if(phase === 9){
        const b = invite.index.get(G.terrier);
        if(b && b.galT != null && b.galT > 1 && !M.lignes.cycleLourd) M.lignes.cycleLourd = ligneEtatGalerie(b, true);
        // (Attente d'au moins 21 s réelles depuis le tir : 19 s avec le cycle de 17,5 s ; + 2 s, lot allure du 2 décembre 2026.)
        if(b && M.galLourdVu && b.galT === null && b.gal.t0 === null && performance.now() - tirT > 21000){
          const lH = dansMonde(H, () => entiteParId(G.terrier).galLourd);
          verdict('lot B : chez l’invité, galLourd vrai pendant le cycle puis faux, un missile lourd recréé une fois (lourd, durée 8), fiche « Lourd : … (vulnérable) »',
            M.lourds.size === 1 && M.lourdEx && M.lourdEx.duree === 8 && M.lourdEx.galerie === 1 && M.lourdEx.camp === 'I' && b.galLourd === false && lH === false
            && /^Lourd : .*\(vulnérable\)$/.test(M.lignes.cycleLourd || ''), {lourds:M.lourds.size, ex:M.lourdEx, galLourd:b.galLourd, ligne:M.lignes.cycleLourd});
          terminer();
        } else if(delaiDepasse(35)) terminer('cycle lourd jamais terminé chez l’invité');
      }
    };
    const tic = () => {
      if(fini) return;
      const du = Math.min(4, Math.floor((performance.now() - debut)/50) - pas);
      for(let k = 0; k < du && !fini; k++){ pasEcho(0.05); pas++; }
      if(!fini) etape();
    };
    arret = Reseau.minuteur(50, () => { try { tic(); } catch(e){ M.erreurs.push(e.message + ' | ' + String(e.stack || '').split('\n').slice(1, 3).join(' | ')); terminer('erreur'); } });
  });
  return promesse;
}
window.testerGaleriesEnLigne = testerGaleriesEnLigne;

// ---------------------------------------------------------------------
//  Défense antimissile en ligne, lot 2 (20 novembre 2026, CAHIER-GALERIES-EN-LIGNE.md § 3 à 6 et 8)
//  Page : front-de-sel.html?echo&galeries=1&perte=0&verif (quatre camps : J et L Halden, K Karsk, ordinateurs ;
//  I Karsk, l'invité), attendre echo.pret, puis testerDefenseEnLigne('def') ; rapport dans RESULTATS.def (environ
//  70 s). Mené en temps réel (minuteur du Worker). L'invité donne tous ses ordres par executerOrdre → réseau simulé :
//  construire batterie, trois radars et terrier (ouvriers fournis), fabriquer trois munitions et un missile ;
//  il répond à la fenêtre par les fonctions de l'interface (majFenetreDefense, toucheDefense). Raccourcis dans le
//  monde de l'hôte, par les seules données du moteur : réserves, ouvriers, chantiers achevés, fabrications
//  raccourcies, galeries de J et K posées et chargées, leurs tirs ordonnés par executerOrdre chez l'hôte.
//    1. J et K tirent ensemble sur I : deux propositions, une réponse « Intercepter » (I) pour les deux.
//    2. I tire sur le QG de J (batterie de J posée chez l'hôte, J ordinateur : il répond seul).
//    3. J tire de nouveau : « Laisser passer » (L), puis une réponse forcée après le départ → refus « trop tard » dit.
//  Comparé à chaque instantané : para (stock, fab, fabT arrondi) et intT des batteries, invité contre hôte.
// ---------------------------------------------------------------------
function testerDefenseEnLigne(cle){
  if(modeReseau !== 'echo' || !echo.pret || !mondes || !camps.K) return Promise.resolve([{nom:'page ?echo&galeries=1&verif (quatre camps) prête', ok:false, detail:{modeReseau, pret:echo.pret}}]);
  const H = mondes.hote, V = [], verdict = (nom, ok, detail) => V.push({nom, ok:!!ok, detail});
  if(cle) RESULTATS[cle] = 'en cours';
  verdict('réglage actif : batterie et radar dans la barre de l’invité', galeriesActives() && batimentsConstructibles(faction('I')).includes('parasol')
    && batimentsConstructibles(faction('I')).includes('radar'), batimentsConstructibles(faction('I')));
  echo.piloteExterne = true;
  window.enregistrerVictoire = () => {};
  const r2 = v => v == null ? v : Math.round(v*100)/100;
  const etatPara = b => ({stock:b.para.stock, fab:b.para.fab, fabS:Math.ceil(b.para.fabT - 1e-6), intT:typeof b.intT === 'number' ? b.intT : null});
  const compteurs = r => r ? ['missiles', 'horsZone', 'sansMunition', 'tires', 'rencontres', 'abattus', 'parAllie'].map(k => r[k]).join(',') : null;
  // Monde de l'hôte : préparation.
  const prep = dansMonde(H, () => {
    camps.I.reserves = 9000; camps.J.reserves = Math.max(camps.J.reserves, 4000);
    const q = c => ents.find(b => b.camp === c && b.type === 'qg' && !b.mort);
    const qI = q('I'), qJ = q('J'), qK = q('K');
    if(!ents.some(b => b.camp === 'I' && b.type === 'usine' && !b.mort && !b.enCours)){ const p = trouverEmplacement('usine', {x:qI.x + 150, y:qI.y + 160}); creerBatiment('usine', 'I', p.c, p.r, true); }
    const sapeurs = []; for(let k = 0; k < 5; k++) sapeurs.push(creerUnite('sapeur', 'I', qI.x - 60 + k*24, qI.y + 110).id);
    const pos = {parasol:trouverEmplacement('parasol', {x:qI.x - 260, y:qI.y - 40}), r1:trouverEmplacement('radar', {x:qI.x - 120, y:qI.y - 240}),
      r2:trouverEmplacement('radar', {x:qI.x - 120, y:qI.y + 240}), r3:trouverEmplacement('radar', {x:qI.x - 400, y:qI.y + 200}),
      terrier:trouverEmplacement('terrier', {x:qI.x - 440, y:qI.y - 280})};
    // Galeries de J et K, batterie de J (ordinateur) avec deux munitions.
    const pA = trouverEmplacement('aiguille', {x:qJ.x + 170, y:qJ.y + 220}), a = creerBatiment('aiguille', 'J', pA.c, pA.r, true);
    const pB = trouverEmplacement('terrier', {x:qK.x, y:qK.y + 240}), k = creerBatiment('terrier', 'K', pB.c, pB.r, true);
    const pP = trouverEmplacement('parasol', {x:qJ.x + 200, y:qJ.y - 160}), pj = creerBatiment('parasol', 'J', pP.c, pP.r, true); pj.para.stock = 2;
    return {qI:{id:qI.id, x:qI.x, y:qI.y}, qJ:{id:qJ.id, x:qJ.x, y:qJ.y}, sapeurs, pos, aiguille:a.id, terrierK:k.id, parasolJ:pj.id};
  });
  const ids = {};   // parasol, r1, r2, r3, terrier (camp I), connus une fois les chantiers ouverts chez l'hôte
  const histo = [];
  echo.apresPasHote = () => {
    const h = {T:temps, para:{}};
    for(const e of ents) if(!e.mort && e.para && !e.enCours) h.para[e.id] = etatPara(e);
    histo.push(h); if(histo.length > 120) histo.shift();
  };
  const M = {comparaisons:0, ecarts:0, ecartsEx:[], erreurs:[], messages:[], intercepteurs:[], marqueursAbattus:0};
  const vus = new Set();
  echo.salonInvite.on('evenement', ev => { if(ev && ev.t === 'message' && ev.camp === 'I') M.messages.push(ev.texte); });
  echo.apresPasInvite = () => {
    for(const f of effets) if(f.type === 'intercepteur' && !vus.has(f)){ vus.add(f); M.intercepteurs.push({camp:f.camp, reussi:f.reussi, duree:r2(f.duree), h:r2(f.h), lourd:f.lourd === true}); }
    const s0 = invite.courant; if(!s0) return;
    const h = histo.find(x => Math.abs(x.T - s0.T) < 0.0015); if(!h) return;
    for(const id in h.para){
      const b = invite.index.get(+id); M.comparaisons++;
      const a = h.para[id], g = b && b.para ? etatPara(b) : null;
      const ok = g && a.stock === g.stock && a.fab === g.fab && a.fabS === g.fabS
        && (a.intT === null || temps - a.intT > 5.1 ? true : g.intT !== null && Math.abs(a.intT - g.intT) <= 0.0201);
      if(!ok){ M.ecarts++; if(M.ecartsEx.length < 5) M.ecartsEx.push({id, T:r2(s0.T), hote:a, invite:g}); }
    }
  };
  const hoteE = () => dansMonde(H, () => camps.I.interception);
  let phase = 0, phaseT = performance.now(), pas = 0, info = {};
  const debut = performance.now();
  const suite = () => { phase++; phaseT = performance.now(); };
  const delaiDepasse = s => performance.now() - phaseT > s*1000;
  return new Promise(fin => {
    let arret = null, fini = false;
    const terminer = raison => {
      if(fini) return; fini = true;
      if(arret) arret();
      echo.apresPasHote = echo.apresPasInvite = null; echo.piloteExterne = false;
      if(raison) verdict('déroulé complet (' + raison + ')', false, {phase, info});
      verdict('para et intT des batteries : aucun écart entre l’invité et l’hôte au même instant', M.comparaisons > 100 && M.ecarts === 0,
        {comparaisons:M.comparaisons, ecarts:M.ecarts, exemples:M.ecartsEx});
      verdict('aucune erreur pendant l’essai', !M.erreurs.length, M.erreurs);
      const res = {verdicts:V, reussis:V.filter(v => v.ok).length + ' / ' + V.length, dureeReelle:r2((performance.now() - debut)/1000), info,
        messages:M.messages.slice(-12), intercepteurs:M.intercepteurs, ordres:hoteReseau.ordres};
      if(cle) RESULTATS[cle] = res;
      fin(res);
    };
    const sp = prep.sapeurs, P = prep.pos;
    const etape = () => {
      if(phase === 0){
        if(!sp.every(id => invite.index.has(id))){ if(delaiDepasse(5)) terminer('ouvriers jamais vus'); return; }
        const o = [['parasol', P.parasol, sp[0]], ['radar', P.r1, sp[1]], ['radar', P.r2, sp[2]], ['radar', P.r3, sp[3]], ['terrier', P.terrier, sp[4]]]
          .map(([bat, p, u]) => executerOrdre('I', {type:'construire', bat, c:p.c, r:p.r, ouvrierIds:[u]}));
        verdict('invité : cinq ordres « construire » envoyés (batterie, trois radars, terrier)', o.every(r => r.ok && r.envoye), o);
        suite();
      } else if(phase === 1){
        const l = dansMonde(H, () => ents.filter(b => b.camp === 'I' && !b.mort && b.enCours && ['parasol', 'radar', 'terrier'].includes(b.type)));
        if(l.length === 5){
          dansMonde(H, () => { for(const b of l){ b.progres = 1; b.enCours = false; b.pv = b.pvMax; } });
          for(const b of l){ if(b.type === 'radar') (ids.radars = ids.radars || []).push(b.id); else ids[b.type] = b.id; }
          verdict('hôte : cinq chantiers ouverts par les ordres de l’invité (limite de trois radars respectée)', true, ids);
          suite();
        } else if(delaiDepasse(6)) terminer('chantiers jamais tous ouverts (' + l.length + ')');
      } else if(phase === 2){
        const b = invite.index.get(ids.parasol);
        if(b && !b.enCours && b.para && ids.radars.every(id => invite.index.get(id) && !invite.index.get(id).enCours)){
          info.ficheAvant = ligneEtatDefense(b, true);
          const o = [1, 2, 3].map(() => executerOrdre('I', {type:'fabriquerMunition', id:ids.parasol}));
          const m = executerOrdre('I', {type:'fabriquerMissile', id:ids.terrier});
          verdict('invité : fiche de la batterie « Munitions : 0 / 4 » et « Chances : 75 % — 3 radars sur 3 » ; trois munitions et un missile commandés',
            info.ficheAvant.etat === 'Munitions : 0 / 4' && info.ficheAvant.chances === 'Chances : 75 % — 3 radars sur 3' && o.every(r => r.ok) && m.ok, {fiche:info.ficheAvant, o, m});
          suite();
        } else if(delaiDepasse(6)) terminer('batterie et radars jamais vus terminés chez l’invité');
      } else if(phase === 3){
        const pH = dansMonde(H, () => entiteParId(ids.parasol).para), gH = dansMonde(H, () => entiteParId(ids.terrier).gal);
        const b = invite.index.get(ids.parasol);
        if(pH.fab === 3 && gH.fab === 1 && b.para.fab === 3){
          info.ficheFab = ligneEtatDefense(b, true).etat;
          verdict('invité : fabrication vue « Munitions : 0 / 4 · fabrication 30 s (+2 en attente) » (ou 29 s)', /^Munitions : 0 \/ 4 · fabrication (30|29) s \(\+2 en attente\)$/.test(info.ficheFab), info.ficheFab);
          dansMonde(H, () => { pH.fabT = Math.min(pH.fabT, 0.4); gH.fabT = Math.min(gH.fabT, 0.4); });
          suite();
        } else if(delaiDepasse(6)) terminer('fabrication jamais vue');
      } else if(phase === 4){
        // Accélère les munitions suivantes chez l'hôte, jusqu'à trois prêtes.
        const pH = dansMonde(H, () => entiteParId(ids.parasol).para);
        if(pH.fab > 0 && pH.fabT > 0.4) dansMonde(H, () => { pH.fabT = 0.4; });
        const b = invite.index.get(ids.parasol), t = invite.index.get(ids.terrier);
        if(b.para.stock === 3 && t.gal.stock === 1){
          // 1. J et K tirent ensemble sur le QG de I.
          const rr = dansMonde(H, () => { entiteParId(prep.aiguille).gal.stock = 1; entiteParId(prep.terrierK).gal.stock = 2;
            return [executerOrdre('J', {type:'tirGalerie', id:prep.aiguille, x:prep.qI.x, y:prep.qI.y}), executerOrdre('K', {type:'tirGalerie', id:prep.terrierK, x:prep.qI.x, y:prep.qI.y + 20})]; });
          verdict('hôte : J et K ouvrent leur galerie sur le QG de I', rr.every(r => r.ok), rr);
          suite();
        } else if(delaiDepasse(8)) terminer('munitions ou missile jamais prêts');
      } else if(phase === 5){
        const p = propositionEnCours('I', FENETRE_DEFENSE.fermees);
        if(p && p.ouvertes === 2){
          majFenetreDefense();
          info.proposition = {ouvertes:p.ouvertes, departDans:r2(p.departDans), chances:Math.round(p.chances), munitions:p.munitions, affiche:FENETRE_DEFENSE.affiche,
            titre:(el('defense') && el('defense').querySelector('.titre') || {}).textContent};
          const pris = toucheDefense('i');
          const loc = propositionEnCours('I', FENETRE_DEFENSE.fermees);
          // (2 décembre 2026, lot allure : départ à 10,5 s ; bornes 9,5 − 0,35 et 7 portées à 10,5 − 0,35 et 8.)
          verdict('invité : deux propositions (J et K), fenêtre « 2 galeries ennemies en ouverture », décompte raccourci (< 10,5 − 0,35), « Intercepter » noté tout de suite',
            info.proposition.affiche === 'proposition' && /^2 galeries ennemies/.test(info.proposition.titre || '') && p.departDans <= 10.5 - 0.35 + 1e-6 && p.departDans > 8
              && pris && loc && loc.armees === 2, Object.assign({armeesApres:loc && loc.armees}, info.proposition));
          suite();
        } else if(delaiDepasse(6)) terminer('propositions jamais reçues par l’invité');
      } else if(phase === 6){
        const E = hoteE(), P2 = E && Object.values(E.propositions).filter(q => galerieDeProposition(q));
        if(P2 && P2.length === 2 && P2.every(q => q.reponse === true)){ info.hoteOui = r2(dansMonde(H, () => temps)); suite(); }
        else if(delaiDepasse(4)) terminer('réponses jamais notées chez l’hôte');
      } else if(phase === 7){
        // Attendre la fin des trois missiles (J : 1, K : 2) et des rencontres, puis comparer les résultats.
        const E = hoteE(), R = E ? Object.values(E.resultats) : [];
        // (+12 → +13 le 2 décembre 2026, lot allure : rencontres une seconde plus tard, départs à 10,5 et 11,1 s.)
        const fini3 = R.length === 2 && R.every(r => r.missiles === r.n && r.tires === r.rencontres) && dansMonde(H, () => temps) > info.hoteOui + 13;
        if(fini3 && !info.fini3) info.fini3 = performance.now();
        const Ei = camps.I.interception, ok = fini3 && R.every(r => Ei && Ei.resultats[r.cle] && compteurs(Ei.resultats[r.cle]) === compteurs(r));
        // L'invité voit tout avec son retard d'affichage (0,15 s) plus le trajet : jusqu'à 3 s pour rejoindre l'hôte.
        if(fini3 && (ok || performance.now() - info.fini3 > 3000)){
          info.rattrapageMs = Math.round(performance.now() - info.fini3);
          const mun = invite.index.get(ids.parasol).para.stock, munH = dansMonde(H, () => entiteParId(ids.parasol).para.stock);
          const tiresTot = R.reduce((s, r) => s + r.tires, 0), abattus = R.reduce((s, r) => s + r.abattus + r.parAllie, 0);
          const interI = M.intercepteurs.filter(x => x.camp === 'I');
          const marqVivants = effets.filter(f => f.type === 'marqueur' && f.pouvoir === 'galerie' && f.vie > 0).length;
          info.salve1 = {hote:R.map(r => ({cle:r.cle, c:compteurs(r)})), invite:R.map(r => Ei && Ei.resultats[r.cle] ? compteurs(Ei.resultats[r.cle]) : null),
            munInvite:mun, munHote:munH, tiresTot, abattus, intercepteursI:interI, marqVivants};
          verdict('salve 1 : résultats de l’invité identiques à ceux de l’hôte (compteurs), munitions consommées une par tir (3 − tirs), un intercepteur recréé par tir, issue réussie/manquée identique',
            ok && mun === munH && mun === 3 - tiresTot && interI.length === tiresTot && interI.filter(x => x.reussi).length === R.reduce((s, r) => s + r.abattus, 0), info.salve1);
          // Juste après la dernière rencontre, avant les impacts (17,45 s et plus) : seuls les marqueurs des missiles
          // non abattus restent au sol chez l'invité.
          verdict('salve 1 : chez l’invité, le marqueur de chaque missile abattu est effacé, les autres restent', marqVivants === 3 - abattus,
            {marqVivants, abattus, rattrapageMs:info.rattrapageMs});
          suite();
        } else if(delaiDepasse(30)) terminer('salve 1 jamais terminée');
      } else if(phase === 8){
        // 2. I tire sur le QG de J (zone de la batterie de J).
        const t = invite.index.get(ids.terrier);
        if(t && t.gal.t0 === null && t.gal.stock === 1){
          info.avant2 = {munJ:dansMonde(H, () => entiteParId(prep.parasolJ).para.stock)};
          const r = executerOrdre('I', {type:'tirGalerie', id:ids.terrier, x:prep.qJ.x + 150, y:prep.qJ.y - 120});
          verdict('invité : tir du terrier sur la base de J envoyé', r.ok && r.envoye, r);
          suite();
        } else if(delaiDepasse(10)) terminer('terrier de I jamais prêt');
      } else if(phase === 9){
        const E = dansMonde(H, () => camps.J.interception), R = E ? Object.values(E.resultats).filter(r => r.tireur === 'I') : [];
        if(R.length === 1 && R[0].missiles === 1 && R[0].tires === R[0].rencontres && performance.now() - phaseT > 18000){
          const r = R[0], interJ = M.intercepteurs.filter(x => x.camp === 'J');
          const munJ = dansMonde(H, () => entiteParId(prep.parasolJ).para.stock);
          info.salve2 = {resultatHoteJ:compteurs(r), munJ, avant:info.avant2.munJ, intercepteursJ:interJ, messagesI:M.messages.filter(m => /intercept/i.test(m))};
          verdict('salve 2 : J (ordinateur) intercepte le missile de I ; l’invité voit un intercepteur de J ; munition de J consommée ; message dit à l’invité si abattu',
            r.tires === 1 && interJ.length === 1 && munJ === info.avant2.munJ - 1 && (r.abattus === 1 ? info.salve2.messagesI.includes('Missile intercepté !') : true), info.salve2);
          suite();
        } else if(delaiDepasse(30)) terminer('salve 2 jamais terminée');
      } else if(phase === 10){
        // 3. J tire de nouveau sur I : « Laisser passer », puis réponse forcée après le départ.
        const a = dansMonde(H, () => entiteParId(prep.aiguille));
        if(a && a.gal.t0 === null){
          info.munAvant3 = invite.index.get(ids.parasol).para.stock;
          const r = dansMonde(H, () => { a.gal.stock = 1; return executerOrdre('J', {type:'tirGalerie', id:a.id, x:prep.qI.x - 30, y:prep.qI.y}); });
          verdict('hôte : J tire une seconde fois sur I', r.ok, r);
          suite();
        } else if(delaiDepasse(20)) terminer('galerie de J jamais refermée');
      } else if(phase === 11){
        const p = propositionEnCours('I', FENETRE_DEFENSE.fermees);
        if(p){
          majFenetreDefense();
          info.cle3 = p.cle;
          const pris = toucheDefense('l');
          verdict('invité : « Laisser passer » ferme la fenêtre', pris && FENETRE_DEFENSE.fermees[p.cle] === true && propositionEnCours('I', FENETRE_DEFENSE.fermees) === null
            && FENETRE_DEFENSE.affiche !== 'proposition', {cle:p.cle, affiche:FENETRE_DEFENSE.affiche});
          suite();
        } else if(delaiDepasse(6)) terminer('troisième proposition jamais reçue');
      } else if(phase === 12){
        const a = dansMonde(H, () => entiteParId(prep.aiguille)), E = hoteE(), p = E && E.propositions[info.cle3];
        if(p && p.reponse === false && a.gal.tires >= 1){
          // Après le départ : réponse envoyée telle quelle sur le réseau (sans le contrôle local), comme un ordre en retard.
          info.messagesAvant = M.messages.length;
          echo.salonInvite.envoyerOrdre({o:'repInter', oui:true, cle:info.cle3});
          suite();
        } else if(delaiDepasse(15)) terminer('départ du troisième missile jamais vu');
      } else if(phase === 13){
        const dit = M.messages.slice(info.messagesAvant).includes('Réponse arrivée trop tard : le missile était déjà parti.');
        if(dit || delaiDepasse(4)){
          const munH = dansMonde(H, () => entiteParId(ids.parasol).para.stock);
          verdict('réponse arrivée après le départ : refusée par l’hôte, « Réponse arrivée trop tard… » dit à l’invité ; « Laisser passer » : aucune munition dépensée',
            dit && munH === info.munAvant3 && hoteReseau.ordres.motifs.etat >= 1, {dit, munH, munAvant:info.munAvant3, motifs:hoteReseau.ordres.motifs});
          suite();
        }
      } else if(phase === 14){
        // 4. Lot B en ligne (22 novembre 2026) : l'invité bâtit sa Batterie Zénith, commande une munition, et intercepte
        //    le missile lourd que J tire sur son QG.
        const pz = dansMonde(H, () => trouverEmplacement('zenith', {x:prep.qI.x - 200, y:prep.qI.y + 380}));
        const r = pz ? executerOrdre('I', {type:'construire', bat:'zenith', c:pz.c, r:pz.r, ouvrierIds:[sp[0]]}) : {ok:false};
        verdict('lot B : invité, Zénith dans sa barre, ordre « construire zenith » envoyé', batimentsConstructibles(faction('I')).slice(-1)[0] === 'zenith' && r.ok && r.envoye, r);
        suite();
      } else if(phase === 15){
        const z = dansMonde(H, () => ents.find(b => b.camp === 'I' && b.type === 'zenith' && !b.mort));
        if(z){ dansMonde(H, () => { z.progres = 1; z.enCours = false; z.pv = z.pvMax; }); ids.zenith = z.id; suite(); }
        else if(delaiDepasse(6)) terminer('chantier de la Zénith jamais ouvert');
      } else if(phase === 16){
        const z = invite.index.get(ids.zenith);
        if(z && !z.enCours && z.para){
          info.ficheZenith = ligneEtatDefense(z, true);
          const r = executerOrdre('I', {type:'fabriquerMunition', id:ids.zenith});
          verdict('lot B : invité, fiche de la Zénith « Munitions : 0 / 2 », « Chances : 75 % — 3 radars sur 3 » ; munition commandée',
            info.ficheZenith.etat === 'Munitions : 0 / 2' && info.ficheZenith.chances === 'Chances : 75 % — 3 radars sur 3' && r.ok && r.envoye, {fiche:info.ficheZenith, r});
          suite();
        } else if(delaiDepasse(6)) terminer('Zénith jamais vue terminée chez l’invité');
      } else if(phase === 17){
        const zH = dansMonde(H, () => entiteParId(ids.zenith).para), z = invite.index.get(ids.zenith), a = dansMonde(H, () => entiteParId(prep.aiguille));
        if(zH.fab > 0 && zH.fabT > 0.4) dansMonde(H, () => { zH.fabT = 0.4; });
        if(z.para.stock === 1 && a.gal.t0 === null){
          const r = dansMonde(H, () => { a.gal.stock = 0; a.gal.fab = 0; a.gal.lourd = 1; return executerOrdre('J', {type:'tirGalerie', id:a.id, x:prep.qI.x, y:prep.qI.y}); });
          verdict('lot B : hôte, J tire un missile lourd sur le QG de I', r.ok, r);
          suite();
        } else if(delaiDepasse(25)) terminer('munition de Zénith jamais prête, ou galerie de J jamais refermée');
      } else if(phase === 18){
        const p = propositionEnCours('I', FENETRE_DEFENSE.fermees);
        if(p && p.lourd){
          majFenetreDefense();
          const txt = (el('defense') || {}).textContent || '';
          info.propositionLourde = {genre:p.genre, lourd:p.lourd, chances:Math.round(p.chances), munitions:p.munitions, departDans:r2(p.departDans), titre:txt.slice(0, 80)};
          const pris = toucheDefense('i');
          verdict('lot B : invité, proposition « missile lourd » pour sa Zénith (75 %, 1 munition), fenêtre « … — missile lourd », « Batterie Zénith », décompte raccourci ; « Intercepter » noté',
            p.genre === 'zenith' && /missile lourd/.test(txt) && /Batterie Zénith/.test(txt) && Math.round(p.chances) === 75 && p.munitions === 1 && p.departDans <= 10.5 - 0.35 + 1e-6 && pris,
            info.propositionLourde);
          suite();
        } else if(delaiDepasse(6)) terminer('proposition lourde jamais reçue par l’invité');
      } else if(phase === 19){
        const E = hoteE(), pz = E && Object.values(E.propositions).find(q => q.lourd && galerieDeProposition(q));
        if(pz && pz.reponse === true){ info.lourdOui = dansMonde(H, () => temps); suite(); }
        else if(delaiDepasse(4)) terminer('réponse à la proposition lourde jamais notée chez l’hôte');
      } else if(phase === 20){
        const E = hoteE(), R = E ? Object.values(E.resultats).filter(r => r.genre === 'zenith') : [];
        // (+16 → +17 le 2 décembre 2026, lot allure : départ du lourd à 10,5 s au lieu de 9,5.)
        const fini = R.length === 1 && R[0].tires === 1 && R[0].rencontres === 1 && dansMonde(H, () => temps) > info.lourdOui + 17;
        if(fini && !info.finiZ) info.finiZ = performance.now();
        const Ei = camps.I.interception, ri = Ei && R.length ? Ei.resultats[R[0].cle] : null;
        if(fini && ((ri && compteurs(ri) === compteurs(R[0])) || performance.now() - info.finiZ > 3000)){
          const interZ = M.intercepteurs.filter(x => x.camp === 'I' && x.lourd);
          const vue = ri ? vueAltitude(Object.assign({}, ri, {issue:issueInterception(ri)}), temps) : null;
          const html = ri ? htmlResultatDefense(Object.assign({}, ri, {issue:issueInterception(ri), impactDans:null}), 0, 2, temps).html : '';
          const munI = invite.index.get(ids.zenith).para.stock, munH = dansMonde(H, () => entiteParId(ids.zenith).para.stock);
          info.lourd = {hote:compteurs(R[0]), invite:compteurs(ri), genreInvite:ri && ri.genre, interZ, vueLourd:vue && vue.lourd, munI, munH};
          verdict('lot B : résultat de la Zénith identique des deux côtés (compteurs, genre zenith, lourd), un intercepteur de Zénith recréé chez l’invité, munition consommée, écran d’altitude « lourd » et « Batterie Zénith » chez l’invité',
            ri && compteurs(ri) === compteurs(R[0]) && ri.genre === 'zenith' && ri.lourd === true && interZ.length === 1 && munI === 0 && munH === 0 && vue && vue.lourd === true
            && /Batterie Zénith/.test(html) && /missile lourd/.test(html), info.lourd);
          terminer();
        } else if(delaiDepasse(35)) terminer('interception lourde jamais terminée');
      }
    };
    const tic = () => {
      if(fini) return;
      const du = Math.min(4, Math.floor((performance.now() - debut)/50) - pas);
      for(let k = 0; k < du && !fini; k++){ pasEcho(0.05); pas++; }
      if(!fini) etape();
    };
    arret = Reseau.minuteur(50, () => { try { tic(); } catch(e){ M.erreurs.push(e.message + ' | ' + String(e.stack || '').split('\n').slice(1, 3).join(' | ')); terminer('erreur'); } });
  });
}
window.testerDefenseEnLigne = testerDefenseEnLigne;

// ---------------------------------------------------------------------
//  Grande carte en ligne (26 novembre 2026) : la Couronne de Varenne à huit camps, en mode ?echo.
//  Page : front-de-sel.html?echo&carte=couronneVarenne&camps=8&perte=0&verif, attendre echo.pret, puis
//    testerGrandeCarteEnLigne('gc')   → le rapport arrive dans RESULTATS.gc (environ une minute plus tard)
//  Mené en temps réel par le minuteur du Worker, comme testerDefenseEnLigne. L'invité (I) donne ses ordres par
//  executerOrdre → réseau simulé → hôte. Pour aller vite, dans le monde de l'hôte et par les seules données du moteur :
//  un ouvrier de I posé à côté d'un extracteur, un autre extracteur donné à K (rendu allié de I le temps d'un essai),
//  K éliminé en détruisant ses bâtiments. Comparé à chaque instantané appliqué par l'invité : positions des unités
//  contre celles de l'hôte au même instant (tolérance du codec : 0,05 px en échelle large), réserves de I.
//  Verdicts {nom, ok, detail} ; aucune donnée ne quitte la page (boucle locale de reseau.js).
// ---------------------------------------------------------------------
function testerGrandeCarteEnLigne(cle){
  if(modeReseau !== 'echo' || !echo.pret || !mondes || !CARTE || CARTE.id !== 'couronneVarenne')
    return Promise.resolve([{nom:'page ?echo&carte=couronneVarenne&camps=8&perte=0&verif prête', ok:false, detail:{modeReseau, pret:echo.pret, carte:CARTE && CARTE.id}}]);
  const H = mondes.hote, V = [], verdict = (nom, ok, detail) => V.push({nom, ok:!!ok, detail});
  if(cle) RESULTATS[cle] = 'en cours';
  const TOL = 0.05 + 1e-6, r2 = v => v == null ? v : Math.round(v*1000)/1000;
  // --- Contrôles sans réseau (fonctions pures) ---
  const campsH = dansMonde(H, () => campsEnJeu()), campsI = campsEnJeu();
  verdict('huit camps dans les deux mondes (J, I, K, L, M, O, P, Q), mêmes équipes (A à H) et factions',
    campsH.length === 8 && campsI.join() === campsH.join() && campsI.join() === CAMPS_JOUEURS.join()
      && campsI.every(id => camps[id].equipe === dansMonde(H, () => camps[id].equipe) && camps[id].faction === dansMonde(H, () => camps[id].faction)),
    {campsH, campsI, equipes:campsI.map(id => camps[id].equipe).join('')});
  verdict('règles par carte : Couronne admise en ligne (8 camps, équipes A-H), Gorges et Port-Calmes à 4 camps et équipes A-D',
    !carteHorsLigne(CARTE) && campsMaxEnLigne(CARTE) === 8 && equipesEnLigne(CARTE) === EQUIPES_SOLO
      && ['gorgesVarseche', 'portCalmes'].every(k => campsMaxEnLigne(CARTES[k]) === 4 && equipesEnLigne(CARTES[k]) === EQUIPES && !carteHorsLigne(CARTES[k])),
    {max:campsMaxEnLigne(CARTE)});
  const S = (index, type, camp, equipe) => ({index, camp, equipe, type, faction:type === 'ferme' ? null : 'halden', niveau:null, pseudo:null, hote:index === 0});
  const huit = CAMPS_JOUEURS.map((c, i) => S(i, i < 4 ? 'humain' : 'ordinateur', c, i + 1));
  const VA = Reseau.Validation;
  const forme = {
    huitValides:!!VA.sieges(huit),
    cinquiemeHumain:VA.sieges(huit.map((s, i) => i === 4 ? Object.assign({}, s, {type:'humain'}) : s)),
    neufSieges:VA.sieges(huit.concat([S(8, 'ordinateur', 'J', 1)])),
    equipe9:VA.sieges(huit.map((s, i) => i === 7 ? Object.assign({}, s, {equipe:9}) : s)),
    campInconnu:VA.sieges(huit.map((s, i) => i === 7 ? Object.assign({}, s, {camp:'Z'}) : s)),
    descriptionHumain6:VA.description({proto:Reseau.PROTO, jeu:'x', etat:'ouvert', carte:'couronneVarenne', emplacements:huit.map((s, i) => i === 6 ? Object.assign({}, s, {type:'humain'}) : s)}),
    debutHumain5:VA.debut({carte:'couronneVarenne', sieges:huit.map((s, i) => i === 5 ? Object.assign({}, s, {type:'humain'}) : s)}),
  };
  verdict('reseau.js : huit sièges acceptés ; cinquième humain, neuvième siège, équipe 9, camp inconnu refusés (sièges, description, données de lancement)',
    forme.huitValides && [forme.cinquiemeHumain, forme.neufSieges, forme.equipe9, forme.campInconnu, forme.descriptionHumain6, forme.debutHumain5].every(x => x === null),
    {huitValides:forme.huitValides, refus:Object.keys(forme).filter(k => k !== 'huitValides' && forme[k] === null)});
  const P = k => ({id:k.id, faction:k.faction, equipe:k.equipe, ia:k.ia, emplacement:k.emplacement});
  const debutOk = campsI.map(id => P(Object.assign({id}, camps[id])));
  const deb = camps2 => campsDuDebut({carte:CARTE.id, camps:camps2});
  const jeuRefus = {
    cinqHumains:deb(debutOk.map((k, i) => i <= 4 ? Object.assign({}, k, {ia:false}) : k)),
    quatreHumains:deb(debutOk.map((k, i) => i <= 3 ? Object.assign({}, k, {ia:false}) : k)),
    campN:deb(debutOk.map((k, i) => i === 7 ? Object.assign({}, k, {id:'N'}) : k)),
    campZ:deb(debutOk.map((k, i) => i === 7 ? Object.assign({}, k, {id:'Z'}) : k)),
    equipeI:deb(debutOk.map((k, i) => i === 7 ? Object.assign({}, k, {equipe:'I'}) : k)),
    neufCamps:deb(debutOk.concat([Object.assign({}, debutOk[7], {emplacement:8})])),
    doublon:deb(debutOk.map((k, i) => i === 7 ? Object.assign({}, k, {id:'J'}) : k)),
  };
  const listeOk = deb(debutOk);
  const quatre = jeuRefus.quatreHumains; delete jeuRefus.quatreHumains;
  verdict('jeu.js (campsDuDebut) : huit camps acceptés (dont quatre humains) ; cinq humains, camp N ou Z, équipe I, neuf camps, camp en double refusés',
    listeOk && listeOk.length === 8 && quatre && quatre.length === 8 && Object.values(jeuRefus).every(x => x === null), {acceptes:listeOk && listeOk.length, refus:Object.keys(jeuRefus).filter(k => jeuRefus[k] === null)});
  // Hôte : salon de huit emplacements sur un bus privé (aucune donnée ailleurs), cinq humains refusés, place 5 jamais humaine.
  const salonsEssai = (async () => {
    const r = {};
    const base = {versionJeu:'essai', carte:CARTE.id, siegeHote:0, pseudonyme:'Essai', transport:Reseau.nouveauBus({retard:0, gigue:0, perte:0})};
    try { await Reseau.creerSalon(Object.assign({}, base, {emplacements:huit.map((s, i) => ({camp:s.camp, equipe:i + 1, type:i <= 4 ? 'humain' : 'ordinateur'}))})); r.cinqHumains = 'ACCEPTÉ'; }
    catch(e){ r.cinqHumains = e.motif || e.message; }
    try {
      const Sx = await Reseau.creerSalon(Object.assign({}, base, {transport:Reseau.nouveauBus({retard:0, gigue:0, perte:0}),
        emplacements:huit.map((s, i) => ({camp:s.camp, equipe:i + 1, type:i < 4 ? 'humain' : 'ordinateur'}))}));
      r.sieges = Sx.listeSieges().length; r.place5Humain = Sx.modifierEmplacement(4, {type:'humain'}); r.place5Ferme = Sx.modifierEmplacement(4, {type:'ferme'});
      r.place4Humain = Sx.modifierEmplacement(3, {type:'humain'});
      await Sx.fermer();
    } catch(e){ r.erreur = e.message; }
    return r;
  })();
  // --- Déroulé en temps réel ---
  echo.piloteExterne = true;
  window.enregistrerVictoire = () => {};
  const histo = [];
  echo.apresPasHote = () => {
    const h = {T:temps, pos:new Map(), resI:camps.I.reserves};
    for(const e of ents) if(!e.mort && e.est === 'unite') h.pos.set(e.id, [e.x, e.y]);
    histo.push(h); if(histo.length > 120) histo.shift();
  };
  const M = {comparaisons:0, loin:0, ecartMax:0, horsTol:0, ex:[], reservesComp:0, reservesEcart:0, instantanes:0, tronques:0, erreurs:[], messages:[],
    capturesVues:[], versementsVus:0, revPrec:null};
  const surEtat = s => { M.instantanes++; if(s && s.tronque) M.tronques++; };
  // Champs au contenu doublé (lot 2) : chaque événement « minerai » appliqué tel quel par l'invité (écouteur posé après
  // celui du jeu), quantités jusqu'à 12 000.
  M.minerai = {evenements:0, ecarts:0, plusGrand:0, maxInvite:Math.max(...noeuds.map(n => n.max)), maxHote:dansMonde(H, () => Math.max(...noeuds.map(n => n.max)))};
  const surEvt = ev => {
    if(ev && ev.t === 'message' && ev.camp === 'I') M.messages.push(ev.texte);
    if(ev && ev.t === 'minerai' && Array.isArray(ev.r)){ M.minerai.evenements++; ev.r.forEach((v, i) => { M.minerai.plusGrand = Math.max(M.minerai.plusGrand, v); if(!noeuds[i] || noeuds[i].reste !== v) M.minerai.ecarts++; }); }
  };
  echo.salonInvite.on('etat', surEtat); echo.salonInvite.on('evenement', surEvt);
  const ids = {};
  echo.apresPasInvite = () => {
    const s0 = invite.courant; if(!s0) return;
    const h = histo.find(x => Math.abs(x.T - s0.T) < 0.0015); if(!h) return;
    for(const [id, u] of s0.unites){
      const p = h.pos.get(id); if(!p) continue;
      const d = Math.max(Math.abs(u.x - p[0]), Math.abs(u.y - p[1]));
      M.comparaisons++; if(p[0] > 3700 || p[1] > 3700) M.loin++;
      if(d > M.ecartMax) M.ecartMax = d;
      if(d > TOL){ M.horsTol++; if(M.ex.length < 5) M.ex.push({id, hote:p, invite:[u.x, u.y]}); }
    }
    const cI = s0.camps.find(c => c.camp === 'I');
    if(cI){ M.reservesComp++; M.reservesEcart = Math.max(M.reservesEcart, Math.abs(cI.reserves - h.resI)); }
    if(ids.ext){
      const b = invite.index.get(ids.ext);
      if(b && b.capture && b.capture.camp === 'I'){ const t = r2(b.capture.t); if(!M.capturesVues.length || M.capturesVues[M.capturesVues.length - 1] !== t) M.capturesVues.push(t); }
      if(b && b.camp === 'I'){ if(M.revPrec != null && b.revenuT < M.revPrec - 2) M.versementsVus++; M.revPrec = b.revenuT; }
    }
  };
  // Délais de chaque étape comptés en secondes de JEU de l'hôte (et non en temps réel) : un volet masqué ou une page
  // chargée ralentit la simulation sans faire échouer l'essai (défaut relevé sur testerDefenseEnLigne).
  const tempsHote = () => dansMonde(H, () => temps);
  let phase = 0, phaseT = tempsHote(), pas = 0;
  const info = {}, debut = performance.now();
  const suite = () => { phase++; phaseT = tempsHote(); };
  const delaiDepasse = s => tempsHote() - phaseT > s;
  const hEnt = id => dansMonde(H, () => entiteParId(id));
  return new Promise(fin => {
    let arret = null, fini = false;
    const terminer = async raison => {
      if(fini) return; fini = true;
      if(arret) arret();
      echo.apresPasHote = echo.apresPasInvite = null; echo.piloteExterne = false;
      echo.salonInvite.off('etat', surEtat); echo.salonInvite.off('evenement', surEvt);
      dansMonde(H, () => { if(camps.K) camps.K.equipe = 'C'; }); if(camps.K) camps.K.equipe = 'C';
      if(raison) verdict('déroulé complet (' + raison + ')', false, {phase, info});
      verdict('positions au-delà de 3 700 px : égales chez l’hôte et l’invité à la tolérance du codec (0,05 px), au même instant',
        M.loin > 100 && M.horsTol === 0 && M.ecartMax <= TOL, {comparaisons:M.comparaisons, auDela3700:M.loin, ecartMax:r2(M.ecartMax), horsTolerance:M.horsTol, exemples:M.ex});
      verdict('réserves de I : aucun écart entre l’invité et l’hôte au même instant', M.reservesComp > 100 && M.reservesEcart === 0, {comparaisons:M.reservesComp, ecartMax:M.reservesEcart});
      const restesH = dansMonde(H, () => noeuds.map(n => Math.round(n.reste))), restesI = noeuds.map(n => Math.round(n.reste));
      M.minerai.ecartFinal = Math.max(...restesH.map((v, i) => Math.abs(v - restesI[i])));
      verdict('champs au contenu doublé : capacités identiques (10 000 au plus des deux côtés depuis le 8 décembre 2026, 12 000 avant), événements « minerai » appliqués tels quels par l’invité',
        M.minerai.maxInvite === 10000 && M.minerai.maxHote === 10000 && M.minerai.evenements >= 3 && M.minerai.ecarts === 0 && M.minerai.plusGrand > 5000, M.minerai);
      verdict('aucun instantané tronqué (projectiles et effets) en début de partie', M.instantanes > 100 && M.tronques === 0,
        {instantanes:M.instantanes, tronques:M.tronques, octets:echo.salonHote.statistiques().instantanes});
      const se = await salonsEssai;
      verdict('hôte (reseau.js) : salon à cinq humains refusé ; huit sièges ; place 5 jamais humaine (ordinateur ou fermée), place 4 humaine permise',
        se.cinqHumains === 'config' && se.sieges === 8 && se.place5Humain === false && se.place5Ferme === true && se.place4Humain === true, se);
      verdict('aucune erreur pendant l’essai', !M.erreurs.length, M.erreurs);
      const res = {verdicts:V, reussis:V.filter(v => v.ok).length + ' / ' + V.length, dureeReelle:r2((performance.now() - debut)/1000), info,
        messages:M.messages.slice(-12), ordres:hoteReseau.ordres};
      if(cle) RESULTATS[cle] = res;
      fin(res);
    };
    const etape = () => {
      if(phase === 0){
        const ex = [...invite.index.values()].filter(e => e.def.extracteur);
        if(ex.length < 10){ if(delaiDepasse(8)) terminer('extracteurs jamais vus chez l’invité (' + ex.length + ')'); return; }
        const exH = dansMonde(H, () => ents.filter(e => !e.mort && e.def.extracteur).map(e => ({id:e.id, camp:e.camp, c:e.c, r:e.r})));
        verdict('extracteurs présents chez l’invité : les dix, mêmes cases et mêmes propriétaires que chez l’hôte, fiche « Propriétaire : neutre »',
          exH.length === 10 && exH.every(h => { const b = invite.index.get(h.id); return b && b.c === h.c && b.r === h.r && b.camp === h.camp; })
            && ex.filter(b => b.camp === 'N').every(b => ligneProprioExtracteur(b, 'I') === 'Propriétaire : neutre'),
          {hote:exH.map(h => h.camp + '@' + h.c + ',' + h.r).join(' ')});
        // Cible : l'extracteur neutre le plus proche du QG de I ; un ouvrier de I posé à côté (monde de l'hôte).
        const prep = dansMonde(H, () => {
          const qI = ents.find(b => b.camp === 'I' && b.type === 'qg' && !b.mort);
          const neutres = ents.filter(e => !e.mort && e.def.extracteur && e.camp === 'N' && !e.capture);
          neutres.sort((a, b) => Math.hypot(a.x - qI.x, a.y - qI.y) - Math.hypot(b.x - qI.x, b.y - qI.y));
          const x = neutres[0], ouv = ents.filter(u => !u.mort && u.camp === 'I' && u.est === 'unite' && u.def.ouvrier);
          const loin = neutres.slice(1).sort((a, b) => Math.min(...campsEnJeu().map(c => { const q = ents.find(e => e.camp === c && e.type === 'qg'); return q ? Math.hypot(b.x - q.x, b.y - q.y) : 1e9; }))
            - Math.min(...campsEnJeu().map(c => { const q = ents.find(e => e.camp === c && e.type === 'qg'); return q ? Math.hypot(a.x - q.x, a.y - q.y) : 1e9; })))[0];
          const u = ouv[0]; u.ordre = null; u.chemin = null; u.x = x.x - x.rayon - 22; u.y = x.y;
          return {ext:x.id, ext2:loin.id, ouv:u.id, ouv2:ouv[1].id, extX:x.x, extY:x.y};
        });
        Object.assign(ids, prep); info.cible = prep;
        suite();
      } else if(phase === 1){
        const u = invite.index.get(ids.ouv);
        if(u && Math.hypot(u.x - ids.extX, u.y - ids.extY) < 120){
          const r = executerOrdre('I', {type:'capturer', ids:[ids.ouv], cibleId:ids.ext});
          verdict('invité : ordre « capturer » accepté sur l’état affiché et envoyé', r.ok && r.envoye, r);
          suite();
        } else if(delaiDepasse(6)) terminer('ouvrier jamais vu près de l’extracteur');
      } else if(phase === 2){
        const v = dansMonde(H, () => { const u = entiteParId(ids.ouv), b = entiteParId(ids.ext); return {ordre:u && u.ordre && u.ordre.type, cap:b && b.capture ? Object.assign({}, b.capture) : null}; });
        if(v.ordre === 'capturer' && v.cap && v.cap.camp === 'I'){ verdict('hôte : ordre validé, l’ouvrier de I capture (capture au nom de I)', true, v); suite(); }
        else if(delaiDepasse(6)) terminer('capture jamais commencée chez l’hôte');
      } else if(phase === 3){
        const b = invite.index.get(ids.ext);
        if(b && b.capture && b.capture.camp === 'I' && b.capture.t >= 3){
          info.ficheCapture = ligneCaptureExtracteur(b);
          verdict('invité : capture en cours visible (anneau : capture.camp = I, avancement qui croît ; fiche « Capture en cours : N s (Rouge) »)',
            /^Capture en cours : \d+ s \(/.test(info.ficheCapture) && M.capturesVues.length >= 3 && M.capturesVues.every((t, i) => !i || t > M.capturesVues[i - 1]),
            {fiche:info.ficheCapture, avancements:M.capturesVues.slice(0, 12)});
          suite();
        } else if(delaiDepasse(10)) terminer('capture jamais vue chez l’invité');
      } else if(phase === 4){
        const b = invite.index.get(ids.ext), bh = hEnt(ids.ext);
        if(b && b.camp === 'I' && bh && bh.camp === 'I'){
          try { dessiner(0.05); } catch(e){ M.erreurs.push('dessin : ' + e.message); }   // modèle refait à la couleur du nouveau camp
          info.capture = {camp:b.camp, couleur:couleurCamp(b.camp), proprio:ligneProprioExtracteur(b, 'I'), capture:b.capture, messages:M.messages.filter(m => /xtracteur/.test(m))};
          verdict('capture : propriétaire I chez l’hôte et l’invité, couleur du camp (minicarte, modèle), fiche « Propriétaire : vous », message « Extracteur capturé » reçu par l’invité',
            info.capture.couleur === COULEURS_CAMPS.I && info.capture.proprio === 'Propriétaire : vous' && b.capture === null
              && info.capture.messages.some(m => /^Pompe capturée/.test(m)), info.capture);
          info.resAvant = camps.I.reserves; info.tCapture = temps; M.revPrec = null;
          suite();
        } else if(delaiDepasse(16)) terminer('extracteur jamais passé à I');
      } else if(phase === 5){
        // Revenu : deux versements au moins vus par l'invité (s accumulées qui repartent de zéro), fiche du propriétaire.
        if(M.versementsVus >= 2){
          const b = invite.index.get(ids.ext);
          info.revenu = {versementsVus:M.versementsVus, fiche:ligneRevenuExtracteur(b, 'I'), reservesAvant:Math.round(info.resAvant), reservesApres:Math.round(camps.I.reserves)};
          verdict('revenu versé par l’hôte et visible chez l’invité : versements vus, fiche « prochain versement dans N s », réserves égales à celles de l’hôte (voir plus bas)',
            /prochain versement dans \d+ s$/.test(info.revenu.fiche), info.revenu);
          suite();
        } else if(delaiDepasse(16)) terminer('versements jamais vus chez l’invité (' + M.versementsVus + ')');
      } else if(phase === 6){
        // Extracteur allié : K mis dans l'équipe de I (les deux mondes), un extracteur donné à K chez l'hôte.
        dansMonde(H, () => { camps.K.equipe = camps.I.equipe; const b = entiteParId(ids.ext2); b.camp = 'K'; b.capture = null; b.revenuT = 0; });
        camps.K.equipe = camps.I.equipe;
        suite();
      } else if(phase === 7){
        const b = invite.index.get(ids.ext2);
        if(b && b.camp === 'K'){
          const r = executerOrdre('I', {type:'capturer', ids:[ids.ouv2], cibleId:ids.ext2});
          info.refusLocal = r;
          info.refusHoteAvant = hoteReseau.ordres.refuses; info.messagesAvant = M.messages.length;
          echo.salonInvite.envoyerOrdre({o:'capturer', ids:[ids.ouv2], cibleId:ids.ext2});   // sans le contrôle local
          suite();
        } else if(delaiDepasse(6)) terminer('extracteur de K jamais vu chez l’invité');
      } else if(phase === 8){
        const dit = M.messages.slice(info.messagesAvant).includes('Cette pompe appartient à un allié.');
        if((dit && hoteReseau.ordres.refuses > info.refusHoteAvant) || delaiDepasse(5)){
          const o = dansMonde(H, () => { const u = entiteParId(ids.ouv2); return u && u.ordre ? u.ordre.type : null; });
          verdict('capture d’un extracteur allié refusée : par l’invité sur place (motif dit), puis par l’hôte quand l’ordre arrive sans contrôle local (refus dit à l’invité, ouvrier sans ordre de capture)',
            !info.refusLocal.ok && info.refusLocal.motif === 'Cette pompe appartient à un allié.' && dit && hoteReseau.ordres.refuses > info.refusHoteAvant && o !== 'capturer',
            {local:info.refusLocal, ditParHote:dit, ordreHote:o, motifs:hoteReseau.ordres.motifs});
          dansMonde(H, () => { camps.K.equipe = 'C'; }); camps.K.equipe = 'C';
          // K éliminé (bâtiments détruits chez l'hôte) : ses extracteurs redeviennent neutres.
          dansMonde(H, () => { for(const e of ents) if(!e.mort && e.camp === 'K' && e.est === 'batiment' && !e.def.extracteur) tuer(e, null); });
          suite();
        }
      } else if(phase === 9){
        const bh = hEnt(ids.ext2), b = invite.index.get(ids.ext2);
        const elimH = dansMonde(H, () => camps.K.elimine);
        if(elimH && bh && bh.camp === 'N' && b && b.camp === 'N'){
          verdict('propriétaire éliminé : son extracteur redevient neutre chez l’hôte et chez l’invité (gris, « Propriétaire : neutre »)',
            ligneProprioExtracteur(b, 'I') === 'Propriétaire : neutre', {elimineHote:elimH, elimineInvite:!!camps.K.elimine});
          // Retour d'un invité (page rechargée) : monde de l'invité refait à neuf, propriétaires repris des instantanés.
          info.avantRetour = {entites:invite.index.size};
          const publics = campsEnJeu().map(id => ({id, faction:camps[id].faction, equipe:camps[id].equipe, ia:camps[id].ia, emplacement:camps[id].emplacement}));
          preparerMondeInvite(publics, 'I'); definirCampLocal('I');
          suite();
        } else if(delaiDepasse(8)) terminer('extracteur de K jamais redevenu neutre (' + JSON.stringify({elimH, hote:bh && bh.camp, invite:b && b.camp}) + ')');
      } else if(phase === 10){
        const ex = [...invite.index.values()].filter(e => e.def.extracteur);
        if(ex.length >= 10 && invite.appliques > 5){
          const exH = dansMonde(H, () => ents.filter(e => !e.mort && e.def.extracteur).map(e => e.id + ':' + e.camp).sort().join(' '));
          const exI = ex.map(e => e.id + ':' + e.camp).sort().join(' ');
          verdict('retour d’un invité (monde refait à neuf) : mêmes propriétaires d’extracteurs que chez l’hôte (I pour le capturé), K éliminé',
            exH === exI && invite.index.get(ids.ext).camp === 'I' && !!camps.K.elimine, {hote:exH, invite:exI});
          terminer();
        } else if(delaiDepasse(8)) terminer('extracteurs jamais revus après le retour');
      }
    };
    const tic = () => {
      if(fini) return;
      const du = Math.min(4, Math.floor((performance.now() - debut)/50) - pas);
      for(let k = 0; k < du && !fini; k++){ pasEcho(0.05); pas++; }
      if(!fini) etape();
    };
    arret = Reseau.minuteur(50, () => { try { tic(); } catch(e){ M.erreurs.push(e.message + ' | ' + String(e.stack || '').split('\n').slice(1, 3).join(' | ')); terminer('erreur'); } });
  });
}
window.testerGrandeCarteEnLigne = testerGrandeCarteEnLigne;

// ---------------------------------------------------------------------
//  Immeubles en ligne (29 novembre 2026, lot 4, phase 2 ; cahier travaux/carte8/CAHIER-LOT4.md § 5 et 6), mode ?echo.
//  Page : front-de-sel.html?echo&carte=couronneVarenne&camps=8&perte=0&verif, attendre echo.pret, puis
//    testerImmeublesEnLigne('imm')   → le rapport arrive dans RESULTATS.imm (environ une minute plus tard)
//  Mené en temps réel par le minuteur du Worker, comme testerGrandeCarteEnLigne. Mise en place dans le monde de l'hôte
//  par les seules données du moteur : cinq fantassins de I au pied d'un immeuble A, un sixième et un ouvrier ; un
//  immeuble R occupé par deux fantassins de J (effondré ensuite chez l'hôte) ; un immeuble K occupé par K, rendu allié
//  de I le temps de l'essai ; une cible de L (immortelle) à portée de A. Les ordres de l'invité passent par
//  executerOrdre → réseau simulé → hôte ; les ordres forgés par envoyerOrdre de reseau.js, sans contrôle local.
//  Effets de mort comptés par identifiant (enveloppe de effetsDeMort, remise en place à la fin) ; octets des instantanés
//  relevés avant et pendant l'occupation.
// ---------------------------------------------------------------------
function testerImmeublesEnLigne(cle){
  if(modeReseau !== 'echo' || !echo.pret || !mondes || !CARTE || CARTE.id !== 'couronneVarenne')
    return Promise.resolve([{nom:'page ?echo&carte=couronneVarenne&camps=8&perte=0&verif prête', ok:false, detail:{modeReseau, pret:echo.pret, carte:CARTE && CARTE.id}}]);
  const H = mondes.hote, V = [], verdict = (nom, ok, detail) => V.push({nom, ok:!!ok, detail});
  if(cle) RESULTATS[cle] = 'en cours';
  echo.piloteExterne = true;
  window.enregistrerVictoire = () => {};
  const effetsMort0 = window.effetsDeMort, morts = new Set();
  window.effetsDeMort = function(e){ if(e && e.id != null) morts.add(e.id); return effetsMort0.apply(this, arguments); };
  const M = {erreurs:[], messages:[], octetsAvant:[], octetsPendant:[], completsAvant:[], completsPendant:[], eclairs:0, traits:0, popComp:0, popEcart:0};
  const histo = [];
  echo.apresPasHote = () => { histo.push({T:temps, popI:population.I || 0}); if(histo.length > 120) histo.shift(); };
  let mesure = 'avant';
  const ids = {}, info = {};
  const surEtat = s => {
    if(!s || s.erreur) return;
    if(mesure === 'avant'){ (s.complet ? M.completsAvant : M.octetsAvant).push(s.octets); }
    else if(mesure === 'pendant'){ (s.complet ? M.completsPendant : M.octetsPendant).push(s.octets); }
    // Éclairs de tir partis d'une fenêtre de A (à moins de 80 px de son centre), au-dessus du sol.
    if(ids.A && Array.isArray(s.effets)) for(const e of s.effets){
      if(Math.hypot(e.x - ids.Ax, e.y - ids.Ay) > 80) continue;
      if(e.type === 'eclair') M.eclairs++; else if(e.type === 'trait') M.traits++;
    }
  };
  const surEvt = ev => { if(ev && ev.t === 'message' && ev.camp === 'I') M.messages.push(ev.texte); };
  echo.salonInvite.on('etat', surEtat); echo.salonInvite.on('evenement', surEvt);
  echo.apresPasInvite = () => {
    const s0 = invite.courant; if(!s0) return;
    const h = histo.find(x => Math.abs(x.T - s0.T) < 0.0015); if(!h) return;
    const c = s0.camps.find(k => k.camp === 'I');
    if(c){ M.popComp++; M.popEcart = Math.max(M.popEcart, Math.abs(c.population - h.popI)); }
  };
  const tempsHote = () => dansMonde(H, () => temps);
  let phase = 0, phaseT = tempsHote(), pas = 0;
  const debut = performance.now();
  const suite = () => { phase++; phaseT = tempsHote(); };
  const delaiDepasse = s => tempsHote() - phaseT > s;
  const hEnt = id => dansMonde(H, () => entiteParId(id) || ents.find(b => b.occupants && b.occupants.some(u => u.id === id)) && {dedans:true});
  const occH = id => dansMonde(H, () => { const b = entiteParId(id); return b ? b.occupants.map(u => u.id) : null; });
  const iI = id => invite.index.get(id);
  const med = l => { const s = l.slice().sort((a, b) => a - b); return s.length ? s[Math.floor(s.length/2)] : null; };
  return new Promise(fin => {
    let arret = null, fini = false;
    const terminer = raison => {
      if(fini) return; fini = true;
      if(arret) arret();
      echo.apresPasHote = echo.apresPasInvite = null; echo.piloteExterne = false;
      echo.salonInvite.off('etat', surEtat); echo.salonInvite.off('evenement', surEvt);
      window.effetsDeMort = effetsMort0;
      dansMonde(H, () => { if(camps.K) camps.K.equipe = 'C'; }); if(camps.K) camps.K.equipe = 'C';
      if(raison) verdict('déroulé complet (' + raison + ')', false, {phase, info});
      verdict('effectif (population) de I : égal chez l’invité et chez l’hôte au même instant, occupants compris', M.popComp > 100 && M.popEcart === 0, {comparaisons:M.popComp, ecartMax:M.popEcart});
      const suivis = (ids.cinq || []).concat(ids.J2 || [], ids.retour || []);
      verdict('aucun effet de mort pour une unité entrée ou sortie (hôte et invité)', suivis.length >= 7 && !suivis.some(id => morts.has(id)), {suivis, morts:suivis.filter(id => morts.has(id))});
      verdict('aucune erreur pendant l’essai', !M.erreurs.length, M.erreurs);
      const debit = {differenceAvant:med(M.octetsAvant), differencePendant:med(M.octetsPendant), completAvant:med(M.completsAvant), completPendant:med(M.completsPendant),
        n:[M.octetsAvant.length, M.octetsPendant.length, M.completsAvant.length, M.completsPendant.length]};
      const res = {verdicts:V, reussis:V.filter(v => v.ok).length + ' / ' + V.length, dureeReelle:Math.round((performance.now() - debut)/100)/10, info, debit,
        messages:M.messages.slice(-12), ordres:hoteReseau.ordres};
      if(cle) RESULTATS[cle] = res;
      fin(res);
    };
    const etape = () => {
      if(phase === 0){
        const vus = [...invite.index.values()].filter(e => e.def.immeuble);
        if(vus.length < 10){ if(delaiDepasse(8)) terminer('immeubles jamais vus chez l’invité (' + vus.length + ')'); return; }
        const iH = dansMonde(H, () => ents.filter(e => e.def.immeuble).map(e => ({id:e.id, c:e.c, r:e.r, camp:e.camp, q:e.quartier})));
        verdict('immeubles vus par l’invité : les dix, mêmes cases, neutres, intacts, nom du quartier (relu dans la carte), aucun occupant',
          iH.length === 10 && iH.every(h => { const b = iI(h.id); return b && b.c === h.c && b.r === h.r && b.camp === 'N' && h.camp === 'N' && b.quartier === h.q && !b.ruine && !b.occupants.length && b.pv === b.pvMax; }),
          iH.map(h => h.id + '@' + h.c + ',' + h.r).join(' '));
        // Mise en place chez l'hôte.
        Object.assign(ids, dansMonde(H, () => {
          const imm = ents.filter(e => e.def.immeuble).sort((a, b) => a.x - b.x || a.y - b.y);
          const A = imm[9], R = imm[0], KB = imm[4];   // A : est de la ville (côté de I), R : ouest, KB : milieu
          const pose = (type, camp, b, dx, dy) => { const p = pointLibre(b.x + dx, b.y + dy); const u = creerUnite(type, camp, p.x, p.y); u.ordre = null; return u; };
          const cinq = [0, 1, 2, 3, 4].map(k => pose('conscrit', 'I', A, (k - 2)*22, A.rayon + 50));
          const sixieme = pose('conscrit', 'I', A, 0, A.rayon + 90), ouv = pose('sapeur', 'I', A, 40, A.rayon + 90);
          const j2 = [0, 1].map(k => pose('operateur', 'J', R, k*22, R.rayon + 40)); for(const u of j2){ u.pv = 80; entrerImmeuble(u, R); }
          const k1 = pose('conscrit', 'K', KB, 0, KB.rayon + 40); entrerImmeuble(k1, KB);
          camps.K.equipe = camps.I.equipe;
          const jDehors = ents.find(u => !u.mort && u.camp === 'J' && u.est === 'unite' && !u.def.ouvrier && !u.def.avion);
          return {A:A.id, Ax:A.x, Ay:A.y, R:R.id, KB:KB.id, cinq:cinq.map(u => u.id), sixieme:sixieme.id, ouv:ouv.id, J2:j2.map(u => u.id), k1:k1.id, jDehors:jDehors && jDehors.id};
        }));
        camps.K.equipe = camps.I.equipe;
        info.ids = ids;
        suite();
      } else if(phase === 1){
        // L'invité voit les cinq fantassins dehors, R occupé par J (2), KB par K ; il les sélectionne et en fait un groupe.
        const us = ids.cinq.map(iI), R = iI(ids.R), KB = iI(ids.KB);
        if(us.every(u => u && !u.mort) && R && R.camp === 'J' && R.occupants.length === 2 && KB && KB.camp === 'K' && KB.occupants.length === 1){
          verdict('occupants vus par l’invité : immeuble de J (2, hors de ents), immeuble de K (1) ; fiche « Occupants : 2 / 5 »',
            !ids.J2.some(id => iI(id)) && ids.J2.every(id => invite.dedans.has(id)) && /^Occupants : 2 \/ 5/.test(ligneOccupantsImmeuble(R)), ligneOccupantsImmeuble(R));
          info.objets = us; selectionner(us.slice()); groupes['2'] = us.slice();
          const r = executerOrdre('I', {type:'occuper', ids:ids.cinq, cibleId:ids.A});
          verdict('invité : ordre « occuper » accepté sur l’état affiché et envoyé', r.ok && r.envoye, r);
          mesure = 'neutre';
          suite();
        } else if(delaiDepasse(8)) terminer('mise en place jamais vue chez l’invité');
      } else if(phase === 2){
        const occ = occH(ids.A) || [];
        const A = iI(ids.A);
        if(occ.length === 5 && A && A.camp === 'I' && A.occupants.length === 5){
          const memes = A.occupants.every(u => info.objets.includes(u));
          verdict('entrée vue des deux côtés : 5 occupants chez l’hôte et chez l’invité, mêmes objets (hors de ents et de l’index), immeuble au camp I',
            ids.cinq.every(id => !iI(id) && invite.dedans.has(id) && !ents.some(e => e.id === id)) && memes, {hote:occ, invite:A.occupants.map(u => u.id), memes});
          verdict('sélection et groupe de l’invité : sans fantôme (sélection vidée, rappel du groupe sans les occupants)',
            !selection.some(e => ids.cinq.includes(e.id)) && groupes['2'].filter(u => !u.mort && !u.dans).length === 0, {selection:selection.map(e => e.id)});
          selectionner([A]); construirePanneau(); rafraichirPanneau();
          const btnA = el('actions').innerText, infosA = el('infos').innerText;
          // Débit (codec réel) : instantané complet de l'hôte avec ses dix immeubles, dont trois occupés (8 occupants),
          // comparé au même état sans les états d'immeuble (bit 7 éteint) et sans aucun immeuble.
          info.debit = dansMonde(H, () => {
            const sauve = {hr:Object.assign({}, hoteReseau, {nouveautes:hoteReseau.nouveautes.slice()}), j:journalReseau};
            try {
              const e = fabriquerInstantane(); delete e.nouveautes; e.n = 1;
              const sansEtat = Object.assign({}, e, {batiments:e.batiments.map(b => { const c = Object.assign({}, b); delete c.imm; return c; })});
              const sansImm = Object.assign({}, e, {batiments:e.batiments.filter(b => b.type !== 'immeuble')});
              const vides = Object.assign({}, e, {batiments:e.batiments.map(b => b.imm ? Object.assign({}, b, {imm:{ruine:false, occupants:[]}}) : b)});
              const C = Reseau.Codec;
              return {complet:C.encoder(e, null).length, sansOccupant:C.encoder(vides, null).length, sansEtatImmeuble:C.encoder(sansEtat, null).length, sansImmeuble:C.encoder(sansImm, null).length,
                occupes:e.batiments.filter(b => b.imm && b.imm.occupants.length).length, occupants:e.batiments.reduce((s, b) => s + (b.imm ? b.imm.occupants.length : 0), 0)};
            } finally { Object.assign(hoteReseau, sauve.hr); journalReseau = sauve.j; }
          });
          selectionner([iI(ids.KB)]); construirePanneau();
          const btnK = el('actions').innerText; selectionner([]);
          try { dessiner(0.05); } catch(e){ M.erreurs.push('dessin : ' + e.message); }
          verdict('fiche chez l’invité : « vous », « Occupants : 5 / 5 » avec types et PV, bouton « Faire sortir » ; immeuble de K : pas de bouton ; minicarte et modèle dessinés',
            /Propriétaire : vous/.test(infosA) && /Occupants : 5 \/ 5 — Conscrit/.test(infosA) && /Faire sortir/.test(btnA) && !/Faire sortir/.test(btnK), {infosA, btnA, btnK});
          // Une cible immortelle de L au sud de A, à portée de tir.
          dansMonde(H, () => { const A2 = entiteParId(ids.A), p = pointLibre(A2.x, A2.y + A2.rayon + 120); const c = creerUnite('ours', 'L', p.x, p.y); c.pv = c.pvMax = 1e6; c.ordre = null; ids.cible = c.id; });
          mesure = 'pendant'; M.eclairs = 0; M.traits = 0;
          suite();
        } else if(delaiDepasse(15)) terminer('entrée jamais vue (' + JSON.stringify({hote:occ.length, invite:A && A.occupants.length}) + ')');
      } else if(phase === 3){
        if(M.eclairs >= 3 && M.traits >= 3){
          const pvC = dansMonde(H, () => { const c = entiteParId(ids.cible); return c ? 1e6 - c.pv : null; });
          verdict('tir des occupants : éclairs et traits partis de l’immeuble reçus par l’invité (journal d’effets), dégâts chez l’hôte', pvC > 0, {eclairs:M.eclairs, traits:M.traits, degats:pvC});
          // Ordres forgés (sans contrôle local), refusés par l'hôte.
          info.refusAvant = hoteReseau.ordres.refuses;
          const E = m => echo.salonInvite.envoyerOrdre(m);
          E({o:'occuper', ids:[ids.sixieme], cibleId:ids.A});            // sixième occupant
          E({o:'occuper', ids:[ids.sixieme], cibleId:ids.KB});           // immeuble d'un allié
          E({o:'occuper', ids:[ids.sixieme], cibleId:ids.R});            // R : encore occupé par J (ennemi)
          E({o:'occuper', ids:[ids.ouv], cibleId:ids.A});                // unité non admise
          if(ids.jDehors) E({o:'occuper', ids:[ids.jDehors], cibleId:ids.A});   // unité d'un autre camp
          E({o:'sortir', cibleId:ids.KB});                               // sortir de l'immeuble d'un autre
          info.forges = ids.jDehors ? 6 : 5;
          suite();
        } else if(delaiDepasse(12)) terminer('éclairs jamais vus chez l’invité (' + M.eclairs + ', ' + M.traits + ')');
      } else if(phase === 4){
        const n = hoteReseau.ordres.refuses - info.refusAvant;
        if(n >= info.forges || delaiDepasse(5)){
          const etat = dansMonde(H, () => ({A:entiteParId(ids.A).occupants.length, K:entiteParId(ids.KB).camp + entiteParId(ids.KB).occupants.length,
            six:(entiteParId(ids.sixieme) || {}).ordre, ouv:(entiteParId(ids.ouv) || {}).ordre}));
          verdict('ordres forgés refusés par l’hôte : sixième occupant, immeuble allié, immeuble ennemi, unité non admise, unité d’un autre camp, sortie de l’immeuble d’un autre ; rien n’a changé',
            n === info.forges && etat.A === 5 && etat.K === 'K1' && !(etat.six && etat.six.type === 'occuper') && !(etat.ouv && etat.ouv.type === 'occuper'), {refus:n, attendus:info.forges, etat, motifs:hoteReseau.ordres.motifs});
          // La cible de L disparaît (sinon elle tirerait sur les fantassins de I à leur sortie) ; effondrement de R chez
          // l'hôte (2 occupants de J à 80 PV).
          dansMonde(H, () => { const c = entiteParId(ids.cible); if(c) tuer(c, null); const R = entiteParId(ids.R); effondrerImmeuble(R, null); });
          suite();
        }
      } else if(phase === 5){
        const R = iI(ids.R), js = ids.J2.map(iI);
        if(R && R.ruine && js.every(u => u && !u.mort)){
          try { dessiner(0.05); } catch(e){ M.erreurs.push('dessin : ' + e.message); }
          verdict('effondrement vu par l’invité : ruine neutre, les 2 occupants de J ressortis vivants (mêmes objets), à la moitié de leurs PV, sans effet de mort',
            R.camp === 'N' && !R.occupants.length && js.every(u => Math.abs(u.pv - 40) < 0.5 && !invite.dedans.has(u.id)) && !ids.J2.some(id => morts.has(id)), {pv:js.map(u => u.pv)});
          const E = m => echo.salonInvite.envoyerOrdre(m);
          info.refusAvant2 = hoteReseau.ordres.refuses;
          E({o:'occuper', ids:[ids.sixieme], cibleId:ids.R});            // ruine
          suite();
        } else if(delaiDepasse(8)) terminer('ruine jamais vue chez l’invité');
      } else if(phase === 6){
        if(hoteReseau.ordres.refuses > info.refusAvant2 || delaiDepasse(4)){
          verdict('ordre forgé sur une ruine : refusé par l’hôte', hoteReseau.ordres.refuses === info.refusAvant2 + 1 && dansMonde(H, () => !entiteParId(ids.R).occupants.length), {refus:hoteReseau.ordres.refuses - info.refusAvant2});
          const r = executerOrdre('I', {type:'sortir', cibleId:ids.A});
          verdict('invité : ordre « sortir » accepté et envoyé', r.ok && r.envoye, r);
          suite();
        }
      } else if(phase === 7){
        const A = iI(ids.A), us = ids.cinq.map(iI);
        if(A && A.camp === 'N' && us.every(u => u && !u.dans)){
          verdict('sortie vue par l’invité : les 5 réapparaissent (mêmes objets qu’avant l’entrée), immeuble neutre, rappel du groupe les retrouve',
            us.every((u, k) => u === info.objets[k] && ents.includes(u)) && groupes['2'].filter(u => !u.mort && !u.dans).length === 5,
            {ids:us.map(u => u.id)});
          // Retour d'un invité avec un immeuble occupé (2 de I dans A, chez l'hôte) et une ruine (R).
          ids.retour = dansMonde(H, () => ids.cinq.slice(0, 2).map(id => { const u = entiteParId(id); entrerImmeuble(u, entiteParId(ids.A)); return id; }));
          info.retourT = tempsHote();
          suite();
        } else if(delaiDepasse(8)) terminer('sortie jamais vue chez l’invité');
      } else if(phase === 8){
        if(tempsHote() - info.retourT < 1) return;
        const publics = campsEnJeu().map(id => ({id, faction:camps[id].faction, equipe:camps[id].equipe, ia:camps[id].ia, emplacement:camps[id].emplacement}));
        preparerMondeInvite(publics, 'I'); definirCampLocal('I');
        suite();
      } else if(phase === 9){
        const A = iI(ids.A), R = iI(ids.R);
        if(A && R && invite.appliques > 5 && A.occupants.length === 2){
          try { dessiner(0.05); } catch(e){ M.erreurs.push('dessin : ' + e.message); }
          verdict('retour d’un invité (monde refait à neuf) : immeuble occupé (2 occupants hors de ents), ruine, mêmes camps que chez l’hôte',
            A.camp === 'I' && ids.retour.every(id => invite.dedans.has(id) && !iI(id)) && R.ruine && R.camp === 'N' && dansMonde(H, () => entiteParId(ids.A).occupants.length) === 2,
            {A:A.occupants.map(u => u.id), ruine:R.ruine});
          // Camp de I confié à l'ordinateur (départ d'un humain, deux minutes plus tard en vrai) : rien ne casse.
          dansMonde(H, () => confierCampAOrdinateur('I', 'difficile'));
          info.confieT = tempsHote();
          suite();
        } else if(delaiDepasse(8)) terminer('immeuble occupé jamais revu après le retour');
      } else if(phase === 10){
        if(tempsHote() - info.confieT < 6) return;
        const h = dansMonde(H, () => entiteParId(ids.A).occupants.length), A = iI(ids.A);
        verdict('camp de I confié à l’ordinateur pendant l’occupation : 6 s de jeu sans erreur, occupants égaux chez l’hôte et l’invité', A && A.occupants.length === h && !M.erreurs.length, {hote:h, invite:A && A.occupants.length});
        terminer();
      }
    };
    const tic = () => {
      if(fini) return;
      const du = Math.min(4, Math.floor((performance.now() - debut)/50) - pas);
      for(let k = 0; k < du && !fini; k++){ pasEcho(0.05); pas++; }
      if(!fini) etape();
    };
    arret = Reseau.minuteur(50, () => { try { tic(); } catch(e){ M.erreurs.push(e.message + ' | ' + String(e.stack || '').split('\n').slice(1, 3).join(' | ')); terminer('erreur'); } });
  });
}
window.testerImmeublesEnLigne = testerImmeublesEnLigne;

// ---------------------------------------------------------------------
//  Mesure du débit du jeu en ligne (26 novembre 2026), mode ?echo (boucle locale : retard et pertes de l'adresse).
//  mesurerDebitEnLigne({duree:60, bataille:false, centre:false, cle:'d'}) → RESULTATS.d
//  bataille : chaque camp complété à 30 unités de combat près de son QG (monde de l'hôte, données du moteur), puis
//  toutes ses unités armées envoyées vers le centre de la carte (ordre attaqueDeplacement) : grosse bataille au milieu.
//  Mesuré : octets de chaque instantané envoyé par l'hôte (complets à part), octets par seconde (moyenne, pire fenêtre
//  de 5 s), instantanés tronqués (drapeau de l'en-tête, plus de 255 projectiles ou effets), entités, projectiles et
//  effets par instantané, temps d'encodage chez l'hôte, et retard d'affichage de l'invité (temps de l'hôte moins
//  instant affiché par l'invité, même page). Un instantané est envoyé une fois par l'hôte au serveur, qui le relaie à
//  chaque invité : ces octets par seconde valent pour l'envoi de l'hôte et pour la réception de chaque invité.
// ---------------------------------------------------------------------
function mesurerDebitEnLigne(opts){
  opts = Object.assign({duree:60, bataille:false, cle:null, unites:30}, opts || {});
  if(modeReseau !== 'echo' || !echo.pret || !mondes) return Promise.resolve({erreur:'ouvrir la page avec ?echo&verif et attendre echo.pret'});
  if(opts.cle) RESULTATS[opts.cle] = 'en cours';
  const H = mondes.hote, SH = echo.salonHote, orig = SH.envoyerEtat;
  const L = [], lag = [], M = {tronques:0, recus:0, erreurs:[]};
  window.enregistrerVictoire = () => {};
  let prep = null;
  if(opts.bataille) prep = dansMonde(H, () => {
    const r = {};
    for(const id of campsEnJeu()){
      const qg = ents.find(b => b.camp === id && b.type === 'qg' && !b.mort); if(!qg) continue;
      const F = faction(id), types = (F.production.caserne || []).concat(F.production.usine || []).filter(t => UNITES[t] && UNITES[t].arme && !UNITES[t].ouvrier && !UNITES[t].collecteur && !UNITES[t].repare && !UNITES[t].avion);
      let n = ents.filter(u => !u.mort && u.camp === id && u.est === 'unite').length, k = 0;
      // centre:true (pire cas) : les renforts sont posés en couronne à 450 px du centre de la carte, la bataille commence
      // tout de suite et partout à la fois ; sinon près du QG.
      const ia = campsEnJeu().indexOf(id), ang = ia/campsEnJeu().length*Math.PI*2;
      const ox = opts.centre ? LARG/2 + Math.cos(ang)*450 : qg.x, oy = opts.centre ? HAUT/2 + Math.sin(ang)*450 - 120 : qg.y;
      while(n < opts.unites){ const p = pointLibre(ox + ((k % 6) - 2.5)*34, oy + 120 + Math.floor(k/6)*34); creerUnite(types[k % types.length], id, p.x, p.y); n++; k++; }
      const armee = ents.filter(u => !u.mort && u.camp === id && u.est === 'unite' && u.def.arme && !u.def.ouvrier && !u.def.collecteur).map(u => u.id);
      const o = executerOrdre(id, {type:'attaqueDeplacement', ids:armee.slice(0, 200), x:LARG/2 + (Math.random() - 0.5)*200, y:HAUT/2 + (Math.random() - 0.5)*200, cibleId:null});
      r[id] = {unites:n, armee:armee.length, ordre:o.ok};
    }
    return r;
  });
  SH.envoyerEtat = function(etat, o){
    const t0 = performance.now(), r = orig.call(this, etat, o), dt = performance.now() - t0;
    if(r) L.push({t:performance.now(), T:etat.temps, octets:r.octets, complet:r.complet, ms:dt, entites:etat.unites.length + etat.batiments.length,
      proj:etat.projectiles.length, eff:etat.effets.length});
    return r;
  };
  const surEtat = s => { M.recus++; if(s && s.tronque) M.tronques++; };
  echo.salonInvite.on('etat', surEtat);
  echo.piloteExterne = true;
  echo.apresPasInvite = () => { if(invite.init) lag.push(dansMonde(H, () => temps) - invite.Ta); };
  const debut = performance.now();
  let pas = 0;
  const q = (l, p) => { if(!l.length) return null; const s = l.slice().sort((a, b) => a - b); return Math.round(s[Math.min(s.length - 1, Math.floor(p*s.length))]*1000)/1000; };
  const moy = l => l.length ? Math.round(l.reduce((a, b) => a + b, 0)/l.length*10)/10 : null;
  return new Promise(fin => {
    let arret = null, fini = false;
    const terminer = () => {
      if(fini) return; fini = true;
      if(arret) arret();
      SH.envoyerEtat = orig; echo.salonInvite.off('etat', surEtat);
      echo.apresPasInvite = null; echo.piloteExterne = false;
      try { bilan(); } catch(e){ const r = {erreur:e.message, pile:String(e.stack || '').split('\n').slice(0, 3).join(' | ')}; if(opts.cle) RESULTATS[opts.cle] = r; fin(r); }
    };
    const bilan = () => {
      const duree = (performance.now() - debut)/1000, tot = L.reduce((s, x) => s + x.octets, 0);
      // Débits rapportés au temps de JEU de l'hôte (10 instantanés par seconde de jeu ; en partie réelle, l'hôte suit
      // l'horloge), pour que les chiffres ne dépendent pas de la charge du poste d'essai. Pire fenêtre de 5 s de jeu.
      const dureeJeu = L.length > 1 ? L[L.length - 1].T - L[0].T : 0;
      let pire = 0; for(let i = 0, j = 0, s = 0; i < L.length; i++){ s += L[i].octets; while(L[i].T - L[j].T > 5 - 1e-6){ s -= L[j].octets; j++; } if(L[i].T - L[0].T >= 5 - 1e-6) pire = Math.max(pire, s/5); }
      const diffs = L.filter(x => !x.complet).map(x => x.octets), comps = L.filter(x => x.complet).map(x => x.octets);
      const res = {carte:CARTE.id, camps:campsEnJeu().length, bataille:prep, dureeReelle:Math.round(duree*10)/10, tempsHote:Math.round(dansMonde(H, () => temps)*10)/10,
        instantanes:L.length, parSecondeDeJeu:dureeJeu > 0 ? Math.round(L.length/dureeJeu*10)/10 : null,
        octetsParInstantane:{moyen:moy(L.map(x => x.octets)), differences:{moyen:moy(diffs), median:q(diffs, 0.5), p95:q(diffs, 0.95), max:diffs.length ? Math.max(...diffs) : null},
          complets:{n:comps.length, moyen:moy(comps), max:comps.length ? Math.max(...comps) : null}},
        octetsParSecondeDeJeu:{moyen:dureeJeu > 0 ? Math.round(tot/dureeJeu) : null, pireFenetre5s:Math.round(pire)},
        entitesMax:Math.max(0, ...L.map(x => x.entites)), projectilesMax:Math.max(0, ...L.map(x => x.proj)), effetsMax:Math.max(0, ...L.map(x => x.eff)),
        tronques:{hote:L.filter(x => x.proj > 255 || x.eff > 255).length, invite:M.tronques, recusInvite:M.recus},
        encodageMs:{moyen:moy(L.map(x => x.ms)), max:Math.round(Math.max(0, ...L.map(x => x.ms))*10)/10},
        retardAffichageS:{median:q(lag, 0.5), p95:q(lag, 0.95), max:q(lag, 1)},
        invite:echo.salonInvite.statistiques().instantanes, erreurs:M.erreurs,
        enVie:campsEnJeu().filter(id => dansMonde(H, () => !camps[id].elimine)).length};
      if(opts.cle) RESULTATS[opts.cle] = res;
      fin(res);
    };
    const tic = () => {
      if(fini) return;
      const du = Math.min(4, Math.floor((performance.now() - debut)/50) - pas);
      for(let k = 0; k < du && !fini; k++){ pasEcho(0.05); pas++; if(pas*0.05 >= opts.duree) terminer(); }
    };
    arret = Reseau.minuteur(50, () => { try { tic(); } catch(e){ M.erreurs.push(e.message); terminer(); } });
  });
}
window.mesurerDebitEnLigne = mesurerDebitEnLigne;

// ---------------------------------------------------------------------
//  Galeries de tir (novembre 2026) : essais automatiques des règles du cahier des charges
//  (travaux/galerie/CAHIER-DES-CHARGES.md), pour les deux camps, par simulation sans rendu et sans attendre le
//  temps réel. À lancer depuis front-de-sel.html?verif (escarmouche, pas de mission) :
//    avecGraine(7, () => testerGaleries())               → règles (construction … ordres refusés en ligne)
//    avecGraine(7, () => testerGaleries('ordinateur', 0))   → partie d'ordinateurs n° 0, 1 ou 2 avec galeries
//                                                              (sans numéro : les trois, plus long)
//    testerGaleries('parties', 0)   → lot 2 (19 novembre 2026) : partie n° 0, 1 ou 2 de 900 s où l'ordinateur
//                                     gère seul sa galerie (graine fixée par partie ; sans numéro : les trois,
//                                     environ 15 s de calcul ; par tache('p', () => testerGaleries('parties')))
//  Renvoie une liste de verdicts {nom, ok, detail}. L'option « Galeries de tir » est cochée pendant l'essai puis
//  remise dans son état d'avant ; chaque scène repart d'une partie neuve (reinitialiserPartie). Rien n'est
//  changé aux outils existants : cette fonction n'est appelée par aucun d'eux.
// ---------------------------------------------------------------------
// Critère du verdict « contre-tir » de testerGaleries (fonction pure, sortie le 1er décembre 2026, lot règles, seconde
// passe, pour être éprouvée par mutation sur des mesures modifiées). m = {ok, ct, cibleId, t0, fermeT, duree, coups:[{t,
// deg, camp}], mort, pvAvant, pvApres}. Communs : ordre de J accepté, contre-tir de I sur la galerie de J décidé moins
// de 0,9 s après l'ouverture, deux missiles, au moins un impact. Puis l'une des deux issues :
//   - fermée : la galerie de J s'est refermée et tous les impacts sont datés avant sa fermeture (critère d'avant) ;
//   - détruite (règle 3 : 900 par missile) : elle ne s'est pas refermée, elle est morte, tous les impacts viennent d'un
//     missile de galerie du camp I, sont datés avant l'heure où elle se serait fermée (ouverture t0 + durée du cycle), et
//     leurs dégâts additionnés font exactement ses PV d'avant (c'est donc un de ces missiles qui l'a tuée).
function critereContreTir(m){
  const communs = !!m.ok && !!m.ct && m.ct.cibleId === m.cibleId && m.ct.t - m.t0 <= 0.9 && m.ct.n === 2 && m.coups.length > 0;
  if(!communs) return false;
  if(m.fermeT !== null) return m.coups.every(c => c.t < m.fermeT);
  const total = m.coups.reduce((s, c) => s + c.deg, 0);
  return m.mort && m.coups.every(c => c.camp === 'I' && c.t < m.t0 + m.duree) && Math.abs(total - m.pvAvant) < 0.01;
}
window.critereContreTir = critereContreTir;
// Tir de Karsk en deux cibles (11 décembre 2026, demande du propriétaire : « que le joueur puisse tirer ces missiles
// séparément », réglé en « deux cibles, une ouverture »). Lancer depuis ?verif : avecGraine(7, () => testerDeuxCibles()).
// Rend {verdicts, reussis, echecs}. Mutations comprises : chaque vérification qui doit prouver un écart est doublée
// d'une scène témoin (sans seconde cible) qui montre le comportement d'avant.
function testerDeuxCibles(){
  if(MISSION) return {reussis:'0 / 1', echecs:[{nom:'page', ok:false, detail:'depuis ?verif'}]};
  window.enregistrerVictoire = () => {};
  const V = [], verdict = (nom, ok, detail) => V.push({nom, ok:!!ok, detail:ok ? undefined : detail});
  const DT = 0.05, pas = s => { for(let k = 0; k < Math.round(s/DT); k++) miseAJour(DT); };
  const qg = id => ents.find(e => e.camp === id && e.type === 'qg' && !e.mort);
  const orig = {effet:window.effet};
  let marques = null;   // marqueurs au sol des missiles de galerie, dans l'ordre de départ
  window.effet = function(type, p){ if(marques && type === 'marqueur' && p && p.pouvoir === 'galerie') marques.push({x:p.x, y:p.y}); return orig.effet.apply(this, arguments); };
  const optAvant = optionGaleries, modeAvant = mode, selAvant = selection;
  // Scène : J (Karsk, joueur local) a un Terrier terminé, avec n missiles prêts (et un lourd si lourd) ; I (Halden) en face.
  const scene = (n, lourd) => {
    reinitialiserPartie(); prochainId = 1;
    demarrer('karsk', [{id:'J', faction:'karsk', equipe:'A', ia:false}, {id:'I', faction:'halden', equipe:'B', ia:true, niveau:'facile'}]);
    for(const id of campsEnJeu()) if(camps[id].ia) etatIA(id).active = false;
    camps.J.reserves = 20000;
    const q = qg('J'), p = trouverEmplacement('terrier', q), b = creerBatiment('terrier', 'J', p.c, p.r, true);
    b.gal.stock = n; if(lourd) b.gal.lourd = 1;
    marques = [];
    return b;
  };
  // Deux points loin l'un de l'autre, dans la carte, loin du Terrier.
  const A = {x:LARG*0.30, y:HAUT*0.30}, B = {x:LARG*0.70, y:HAUT*0.62};
  const pres = (m, P, d) => Math.hypot(m.x - P.x, m.y - P.y) <= d;
  try {
    optionGaleries = true;
    const disp = BATIMENTS.terrier.galerie.dispersion;
    // 1. Deux cibles : une seule ouverture, un missile près de chaque point.
    { const b = scene(2), r0 = camps.J.reserves;
      const res = executerOrdre('J', {type:'tirGalerie', id:b.id, x:A.x, y:A.y, x2:B.x, y2:B.y});
      const t0 = b.gal.t0, ouvert = b.gal.n, paye = r0 - camps.J.reserves;
      let ouvertures = 0, avant = null;
      for(let k = 0; k < Math.round(CYCLE_GALERIE.duree/DT) + 10; k++){ miseAJour(DT); if(b.gal.t0 !== null && b.gal.t0 !== avant) ouvertures++; avant = b.gal.t0; }
      verdict('deux cibles : ordre accepté, une seule ouverture, deux missiles engagés, rien de payé au tir', res.ok && t0 !== null && ouvert === 2 && ouvertures === 1 && paye === 0, {res, t0, ouvert, ouvertures, paye});
      verdict('deux cibles : premier missile près du premier point, second près du second (dispersion ' + disp + ' px)', marques.length === 2 && pres(marques[0], A, disp + 0.5) && pres(marques[1], B, disp + 0.5), marques);
      verdict('deux cibles : galerie refermée et vide, plus de seconde cible en mémoire', b.gal.t0 === null && b.gal.stock === 0 && b.gal.cx2 === undefined, {t0:b.gal.t0, stock:b.gal.stock, cx2:b.gal.cx2}); }
    // 2. Témoin : sans seconde cible, les deux missiles vont au même point (comportement d'avant).
    { const b = scene(2);
      executerOrdre('J', {type:'tirGalerie', id:b.id, x:A.x, y:A.y}); pas(CYCLE_GALERIE.duree + 0.5);
      verdict('témoin, une seule cible : les deux missiles près du même point', marques.length === 2 && marques.every(m => pres(m, A, disp + 0.5)), marques); }
    // 3. Un seul missile prêt : la seconde cible est ignorée, le missile vise le premier point.
    { const b = scene(1);
      const res = executerOrdre('J', {type:'tirGalerie', id:b.id, x:A.x, y:A.y, x2:B.x, y2:B.y}); const cx2 = b.gal.cx2;
      pas(CYCLE_GALERIE.duree + 0.5);
      verdict('un seul missile prêt : tir accepté, un missile, vers le premier point', res.ok && cx2 === undefined && marques.length === 1 && pres(marques[0], A, disp + 0.5), {res, cx2, marques}); }
    // 4. Missile lourd chargé : seconde cible ignorée.
    { const b = scene(0, true);
      const res = executerOrdre('J', {type:'tirGalerie', id:b.id, x:A.x, y:A.y, x2:B.x, y2:B.y}); const cx2 = b.gal.cx2, lourd = b.gal.cycleLourd;
      pas(CYCLE_GALERIE.duree + 0.5);
      const dl = BATIMENTS.terrier.galerie.lourd.dispersion || 0;
      verdict('missile lourd : tir accepté, seconde cible ignorée, un seul missile vers le premier point', res.ok && lourd === true && cx2 === undefined && marques.length === 1 && pres(marques[0], A, dl + 0.5), {res, cx2, lourd, marques}); }
    // 5. Seconde cible fausse : refus, et rien de changé (missiles, ouverture, réserves).
    for(const [nom, o] of [['hors de la carte', {x2:LARG + 50, y2:B.y}], ['coordonnée manquante', {x2:B.x}], ['pas un nombre', {x2:'12', y2:B.y}]]){
      const b = scene(2), r0 = camps.J.reserves;
      const res = executerOrdre('J', Object.assign({type:'tirGalerie', id:b.id, x:A.x, y:A.y}, o));
      verdict('seconde cible ' + nom + ' : refusée, rien engagé', !res.ok && res.code === 'coordonnees' && b.gal.t0 === null && b.gal.stock === 2 && camps.J.reserves === r0, {res, t0:b.gal.t0, stock:b.gal.stock});
    }
    // 6. Ordre réseau : la seconde cible passe dans les deux sens (codage générique des champs simples).
    { const o = {type:'tirGalerie', id:12, x:A.x, y:A.y, x2:B.x, y2:B.y}, m = ordreVersReseau(o), r = ordreDepuisReseau(JSON.parse(JSON.stringify(m)));
      verdict('réseau : x2 et y2 transmis tels quels', r && r.type === 'tirGalerie' && r.x2 === B.x && r.y2 === B.y && r.x === A.x, {m, r}); }
    // 7. Sauvegarde pendant le cycle (avant le second départ) : la seconde cible survit au chargement.
    { const b = scene(2);
      executerOrdre('J', {type:'tirGalerie', id:b.id, x:A.x, y:A.y, x2:B.x, y2:B.y});
      pas(CYCLE_GALERIE.departs[0] + 0.3);
      const texte = JSON.stringify(Sauvegarde.capturer('essai')), n0 = marques.length;
      Sauvegarde.restaurer(JSON.parse(texte)); enJeu = true;
      const b2 = ents.find(e => e.type === 'terrier' && e.camp === 'J' && !e.mort);
      marques = [];
      pas(CYCLE_GALERIE.duree - CYCLE_GALERIE.departs[0]);
      verdict('sauvegarde entre les deux départs : le second missile part bien vers le second point après le chargement', n0 === 1 && b2 && marques.length === 1 && pres(marques[0], B, disp + 0.5), {n0, marques}); }
    // 8. Souvenir (brouillard) : la seconde cible n'y figure pas.
    { const b = scene(2);
      executerOrdre('J', {type:'tirGalerie', id:b.id, x:A.x, y:A.y, x2:B.x, y2:B.y});
      const s = souvenirDe(b);
      verdict('souvenir d’une galerie : ni première ni seconde cible', s.gal.cx === 0 && s.gal.cx2 === undefined && b.gal.cx2 === B.x, {cx:s.gal.cx, cx2:s.gal.cx2}); }
    // 9. Visée à la souris : premier clic = rien de tiré ; second clic loin = deux cibles ; second clic au même endroit
    //    = un seul point ; Échap après le premier clic = rien de tiré.
    { const b = scene(2); selection = [b];
      commencerViseeGalerie(b.id); const enVisee = mode && mode.type === 'galerie';
      tirerGalerieVers(A.x, A.y); const apres1 = {t0:b.gal.t0, p1:mode && mode.p1};
      tirerGalerieVers(B.x, B.y);
      verdict('souris : le premier clic ne tire rien et garde le point ; le second tire, vers les deux points', enVisee && apres1.t0 === null && apres1.p1 && apres1.p1.x === A.x && b.gal.t0 !== null && b.gal.cx === A.x && b.gal.cx2 === B.x && mode === null, {enVisee, apres1, cx:b.gal.cx, cx2:b.gal.cx2, mode}); }
    { const b = scene(2); selection = [b];
      commencerViseeGalerie(b.id); tirerGalerieVers(A.x, A.y); tirerGalerieVers(A.x + 10, A.y - 8);
      verdict('souris : second clic dans le rayon d’impact du premier = les deux au même point (pas de seconde cible)', b.gal.t0 !== null && b.gal.cx === A.x && b.gal.cx2 === undefined, {cx:b.gal.cx, cx2:b.gal.cx2}); }
    { const b = scene(2); selection = [b];
      commencerViseeGalerie(b.id); tirerGalerieVers(A.x, A.y); mode = null;   // Échap et clic droit font mode = null
      pas(1);
      verdict('souris : annuler après le premier clic = rien de tiré', b.gal.t0 === null && b.gal.stock === 2, {t0:b.gal.t0, stock:b.gal.stock}); }
    { const b = scene(1); selection = [b];
      commencerViseeGalerie(b.id); tirerGalerieVers(A.x, A.y);
      verdict('souris, un seul missile prêt : un seul clic suffit (tir immédiat)', b.gal.t0 !== null && mode === null, {t0:b.gal.t0, mode}); }
    { const b = scene(2); b.gal.lourd = 1; selection = [b];
      commencerViseeGalerie(b.id); tirerGalerieVers(A.x, A.y);
      verdict('souris, lourd chargé : un seul clic suffit (tir immédiat du lourd)', b.gal.t0 !== null && b.gal.cycleLourd === true && mode === null, {t0:b.gal.t0, mode}); }
    { const h = BATIMENTS.aiguille;
      verdict('Halden (Aiguille, un lanceur) : jamais de visée en deux temps', h && h.galerie.lanceurs === 1 && !viseeDeuxCibles({def:h, gal:{stock:3, lourd:0}}), h && h.galerie); }
  } catch(err){
    verdict('essai sans erreur', false, err.message + ' | ' + String(err.stack || '').split('\n').slice(1, 3).join(' | '));
  } finally {
    Object.assign(window, orig); marques = null;
    optionGaleries = optAvant; mode = modeAvant; selection = selAvant;
  }
  return {verdicts:V, reussis:V.filter(v => v.ok).length + ' / ' + V.length, echecs:V.filter(v => !v.ok)};
}
function testerGaleries(quoi, numero){
  if(MISSION) return [{nom:'page', ok:false, detail:'testerGaleries se lance depuis la page d’escarmouche (?verif), pas depuis une mission'}];
  window.enregistrerVictoire = () => {};
  const verdicts = [];
  const V = (nom, ok, detail) => { verdicts.push({nom, ok:!!ok, detail:typeof detail === 'string' ? detail : JSON.stringify(detail)}); };
  const DT = 0.05, EPS = 0.11;   // EPS : un pas de simulation et un peu plus (dates relevées au pas près)
  const pas = s => { for(let k = 0; k < Math.round(s/DT); k++) miseAJour(DT); };
  // Avance jusqu'à ce que cond() soit vraie (au plus max s) ; renvoie le temps écoulé, ou null.
  const jusqua = (cond, max) => { const t0 = temps; while(temps - t0 < max){ miseAJour(DT); if(cond()) return temps - t0; } return null; };
  const r1 = v => Math.round(v*10)/10, r2 = v => Math.round(v*100)/100;
  const qg = id => ents.find(e => e.camp === id && e.type === 'qg' && !e.mort);
  const typeGal = id => faction(id).galerie;
  // Scène : partie neuve à trois camps (J Halden et K Halden alliés, équipe A ; I Karsk, équipe B), ordinateurs
  // arrêtés, seuls les QG restent (tableRase), réserves larges (au-dessus de 400 : pas de revenu de secours).
  const scene = () => {
    reinitialiserPartie();
    demarrer('halden', configTest('halden', '2c1'));
    tableRase();
    for(const id of campsEnJeu()){ camps[id].reserves = 20000; camps[id].points = 0; camps[id].recharges = {}; }
  };
  const poserGalerie = id => { const t = typeGal(id), p = trouverEmplacement(t, qg(id)); return p ? creerBatiment(t, id, p.c, p.r, true) : null; };
  const unite = (type, id, x, y) => { const p = pointLibre(x, y); return creerUnite(type, id, p.x, p.y); };
  // Point dégagé à d px d'un QG, vers le centre de la carte (loin de tout bâtiment).
  const versCentre = (id, d) => { const q = qg(id), a = Math.atan2(HAUT/2 - q.y, LARG/2 - q.x); return pointLibre(q.x + Math.cos(a)*d, q.y + Math.sin(a)*d); };
  // Espions (remis en place à la fin) : effets créés, explosions de zone, dégâts réellement subis par cible.
  const orig = {effet:window.effet, explosionZone:window.explosionZone, infliger:window.infliger, notifier:window.notifier};
  let journal = null;   // {effets:[], zones:[], degats:Map(id → [{t, deg, auteur}])}
  const ecouter = () => { journal = {effets:[], zones:[], degats:new Map()}; };
  window.effet = function(type, p){ if(journal) journal.effets.push({type, t:temps, p}); return orig.effet.apply(this, arguments); };
  window.explosionZone = function(x, y, r, deg, arme, auteur){ if(journal) journal.zones.push({t:temps, x, y, r, deg, arme, auteur}); return orig.explosionZone.apply(this, arguments); };
  window.infliger = function(c, deg, auteur){
    const p0 = c ? c.pv : 0, res = orig.infliger.apply(this, arguments);
    if(journal && c && p0 - c.pv > 0){ const l = journal.degats.get(c.id) || []; l.push({t:temps, deg:p0 - c.pv, auteur}); journal.degats.set(c.id, l); }
    return res;
  };
  const subi = (e, filtre) => (journal.degats.get(e.id) || []).filter(d => !filtre || filtre(d)).reduce((s, d) => s + d.deg, 0);
  const parGalerie = d => d.auteur && d.auteur.galerie;
  const optAvant = optionGaleries, reseauAvant = modeReseau, roleAvant = roleMonde;
  try {
    optionGaleries = true;
    if(quoi === 'ordinateur') essaisOrdinateur();
    else if(quoi === 'parties') essaisParties();
    else essaisRegles();
  } catch(err){
    V('exécution de l’essai', false, 'ERREUR t=' + (typeof temps === 'number' ? temps.toFixed(2) : '?') + ' ' + err.message + ' | ' + String(err.stack || '').split('\n').slice(1, 3).join(' | '));
  } finally {
    Object.assign(window, orig);
    optionGaleries = optAvant; modeReseau = reseauAvant; roleMonde = roleAvant;
  }
  return verdicts;

  // ----------------------------------------------------------------- règles
  function essaisRegles(){
    // 1. Construction (une seule par camp, prérequis, option décochée → refus) : J (Halden) et I (Karsk).
    scene();
    for(const id of ['J', 'I']){
      const t = typeGal(id), D = BATIMENTS[t], q = qg(id);
      const o = unite(faction(id).ouvrier, id, q.x, q.y + 110), p = trouverEmplacement(t, q);
      const ordre = () => ({type:'construire', bat:t, c:p.c, r:p.r, ouvrierIds:[o.id]});
      optionGaleries = false;
      const rOff = executerOrdre(id, ordre());
      const absente = !batimentsConstructibles(faction(id)).includes(t);
      optionGaleries = true;
      V('construction ' + id + ' : option décochée → refus', !rOff.ok && absente && !ents.some(e => e.camp === id && estGalerie(e)),
        {motif:rOff.motif, absenteDeLaListe:absente});
      const rSans = executerOrdre(id, ordre());
      V('construction ' + id + ' : sans usine → refus', !rSans.ok && /Nécessite/.test(rSans.motif || ''), {motif:rSans.motif});
      const pu = trouverEmplacement('usine', {x:q.x, y:q.y - 200}); creerBatiment('usine', id, pu.c, pu.r, true);
      const p2 = trouverEmplacement(t, q);   // l'usine a pu prendre la place
      p.c = p2.c; p.r = p2.r;
      const autre = id === 'J' ? 'terrier' : 'aiguille';
      const rAutre = executerOrdre(id, {type:'construire', bat:autre, c:p.c, r:p.r, ouvrierIds:[o.id]});
      V('construction ' + id + ' : galerie de l’autre faction (' + autre + ') → refus', !rAutre.ok, {motif:rAutre.motif});
      const r0 = camps[id].reserves, rOk = executerOrdre(id, ordre()), g = rOk.ok ? entiteParId(rOk.id) : null;
      V('construction ' + id + ' : avec usine → acceptée, prix payé', rOk.ok && g && g.enCours && r0 - camps[id].reserves === D.cout,
        {ok:rOk.ok, motif:rOk.motif, paye:r0 - camps[id].reserves, prix:D.cout});
      const p3 = trouverEmplacement(t, {x:q.x, y:q.y + 300});
      const rDeux = executerOrdre(id, {type:'construire', bat:t, c:p3.c, r:p3.r, ouvrierIds:[o.id]});
      V('construction ' + id + ' : seconde galerie pendant le chantier → refus', !rDeux.ok && rDeux.motif === MOTIF_UNE_GALERIE, {motif:rDeux.motif});
      if(g){
        const duree = jusqua(() => !g.enCours, 200);
        const rTrois = executerOrdre(id, {type:'construire', bat:t, c:p3.c, r:p3.r, ouvrierIds:[o.id]});
        V('construction ' + id + ' : chantier terminé, seconde galerie toujours refusée', duree !== null && !rTrois.ok && rTrois.motif === MOTIF_UNE_GALERIE
          && Math.abs(g.pv - D.pv) < 0.5 && g.gal && g.gal.t0 === null && g.galT === null && g.galN === 0,
          {dureeChantier:duree === null ? 'non fini' : r1(duree), pv:g.pv, motif:rTrois.motif});
      }
    }

    // 2. Fabrication (prix, durée, plafond, pas pendant un cycle) ; option décochée → refus.
    scene();
    for(const id of ['J', 'I']){
      const g = poserGalerie(id), G = g.def.galerie;
      optionGaleries = false;
      const r0 = camps[id].reserves, rOff = executerOrdre(id, {type:'fabriquerMissile', id:g.id}), rOffTir = executerOrdre(id, {type:'tirGalerie', id:g.id, x:1600, y:1100});
      optionGaleries = true;
      V('fabrication ' + id + ' : option décochée → refus (fabriquer et tirer)', !rOff.ok && !rOffTir.ok && rOff.motif === MOTIF_SANS_GALERIES
        && rOffTir.motif === MOTIF_SANS_GALERIES && camps[id].reserves === r0 && g.gal.fab === 0, {motifs:[rOff.motif, rOffTir.motif]});
      const ra = camps[id].reserves, rA = executerOrdre(id, {type:'fabriquerMissile', id:g.id});
      V('fabrication ' + id + ' : prix payé à l’ordre', rA.ok && ra - camps[id].reserves === G.coutMissile && g.gal.fab === 1 && g.gal.fabT === G.tempsMissile,
        {paye:ra - camps[id].reserves, prix:G.coutMissile, fab:g.gal.fab, fabT:g.gal.fabT});
      const rB = executerOrdre(id, {type:'fabriquerMissile', id:g.id}), rC = executerOrdre(id, {type:'fabriquerMissile', id:g.id});
      const plafond = G.lanceurs === 1 ? !rB.ok : (rB.ok && !rC.ok);
      V('fabrication ' + id + ' : plafond stock + commandes ≤ ' + G.lanceurs, plafond && g.gal.fab === G.lanceurs, {fab:g.gal.fab, refus:(G.lanceurs === 1 ? rB : rC).motif});
      g._prets = [];
    }
    // Durées : un missile toutes les tempsMissile s (un à la fois).
    const gJ = ents.find(e => e.camp === 'J' && estGalerie(e)), gI = ents.find(e => e.camp === 'I' && estGalerie(e));
    const t0 = temps;
    for(let k = 0; k < Math.round(125/DT); k++){
      miseAJour(DT);
      for(const g of [gJ, gI]) while(g._prets.length < g.gal.stock) g._prets.push(r1(temps - t0));
    }
    V('fabrication J : durée 120 s', gJ._prets.length === 1 && Math.abs(gJ._prets[0] - 120) <= EPS, {prets:gJ._prets, stock:gJ.gal.stock});
    V('fabrication I : 60 s pièce, un à la fois', gI._prets.length === 2 && Math.abs(gI._prets[0] - 60) <= EPS && Math.abs(gI._prets[1] - 120) <= EPS,
      {prets:gI._prets, stock:gI.gal.stock});
    // Réserves insuffisantes → refus, rien de prélevé.
    {
      const rs = camps.I.reserves; gI.gal.stock = 0; camps.I.reserves = 100;
      const r = executerOrdre('I', {type:'fabriquerMissile', id:gI.id});
      V('fabrication I : réserves insuffisantes → refus', !r.ok && r.code === 'reserves' && camps.I.reserves === 100 && gI.gal.fab === 0, {motif:r.motif, code:r.code});
      camps.I.reserves = rs; gI.gal.stock = 2;
    }
    // Pas pendant un cycle : J tire, commande un missile pendant le cycle (accepté), la fabrication attend la fermeture.
    {
      const cible = qg('I'), r = executerOrdre('J', {type:'tirGalerie', id:gJ.id, x:cible.x, y:cible.y});
      const rc = executerOrdre('J', {type:'fabriquerMissile', id:gJ.id});
      const f0 = gJ.gal.fabT;
      pas(10); const f10 = gJ.gal.fabT;
      pas(10); const f20 = gJ.gal.fabT;
      V('fabrication J : commande acceptée pendant un cycle, mais à l’arrêt jusqu’à la fermeture', r.ok && rc.ok && f0 === 120 && f10 === 120 && f20 < 120 && f20 > 110,
        {tir:r.ok, commande:rc.ok, fabT:[f0, r2(f10), r2(f20)]});
    }

    // 3. Cycle complet, deux camps en même temps ; dégâts au QG ; auteur et arme de l'impact.
    scene();
    {
      const gJ = poserGalerie('J'), gI = poserGalerie('I'), qJ = qg('J'), qI = qg('I');
      gJ.gal.stock = 1; gI.gal.stock = 2;
      const pvJ = qJ.pv, pvI = qI.pv;
      ecouter();
      const rJ = executerOrdre('J', {type:'tirGalerie', id:gJ.id, x:qI.x, y:qI.y});
      const rI = executerOrdre('I', {type:'tirGalerie', id:gI.id, x:qJ.x, y:qJ.y});
      const t0 = temps;
      const alerteI = alertes.I && alertes.I.x === gJ.x && alertes.I.y === gJ.y, alerteJ = alertes.J && alertes.J.x === gI.x && alertes.J.y === gI.y;
      const debut = {J:[gJ.galT, gJ.galN, gJ.gal.stock], I:[gI.galT, gI.galN, gI.gal.stock]};
      const fermeture = {J:null, I:null}, suiviOk = {J:true, I:true}, ecarts = [];
      for(let k = 0; k < Math.round(20/DT); k++){
        miseAJour(DT);
        for(const [id, g] of [['J', gJ], ['I', gI]]){
          if(fermeture[id] !== null) continue;
          if(g.gal.t0 === null){ fermeture[id] = r2(temps - t0); if(g.galT !== null || g.galN !== 0) suiviOk[id] = false; continue; }
          if(Math.abs(g.galT - (temps - t0)) > 1e-6 || g.galN !== g.gal.n || galerieFermee(g)){ suiviOk[id] = false; ecarts.push([id, r2(temps - t0), g.galT, g.galN]); }
        }
      }
      const departs = id => journal.effets.filter(e => e.type === 'missile' && e.p.galerie && e.p.camp === id).map(e => r2(e.t - t0));
      const marqueurs = id => journal.effets.filter(e => e.type === 'marqueur' && e.p.pouvoir === 'galerie' && e.p.camp === id);
      const impacts = id => journal.zones.filter(z => z.arme === 'missileGalerie' && z.auteur && z.auteur.camp === id);
      const iJ = impacts('J'), iI = impacts('I');
      const pret = (l, attendu) => l.length === attendu.length && l.every((v, i) => Math.abs(v - attendu[i]) <= EPS);
      V('cycle : ordres de tir acceptés, stock engagé en entier, galerie ouverte dès t = 0', rJ.ok && rI.ok && debut.J[0] === 0 && debut.J[1] === 1 && debut.J[2] === 0
        && debut.I[0] === 0 && debut.I[1] === 2 && debut.I[2] === 0, debut);
      V('cycle : alerte Espace posée chez l’adversaire sur la galerie qui s’ouvre', alerteI && alerteJ, {alerteI:alertes.I, alerteJ:alertes.J});
      // (Cycle allongé de 1,5 s le 19 novembre 2026 : départs à 9,5 et 10,1 s, fermeture à 17,5 s ; avant 8, 8,6 et 16.)
      // (2 décembre 2026, lot allure : départs à 10,5 et 11,1 s, impacts à 15,5 et 16,1 s, fermeture à 19,5 s.)
      V('cycle J : départ à 10,5 s, impact à 15,5 s', pret(departs('J'), [10.5]) && pret(iJ.map(z => r2(z.t - t0)), [15.5]), {departs:departs('J'), impacts:iJ.map(z => r2(z.t - t0))});
      V('cycle I : départs à 10,5 et 11,1 s, impacts à 15,5 et 16,1 s', pret(departs('I'), [10.5, 11.1]) && pret(iI.map(z => r2(z.t - t0)), [15.5, 16.1]),
        {departs:departs('I'), impacts:iI.map(z => r2(z.t - t0))});
      const effOk = id => journal.effets.filter(e => e.type === 'missile' && e.p.galerie && e.p.camp === id).every(e => e.p.duree === 5 && e.p.x0 === (id === 'J' ? gJ : gI).x && e.p.y0 === (id === 'J' ? gJ : gI).y)
        && marqueurs(id).length === departs(id).length && marqueurs(id).every(m => m.p.duree === 5 && m.p.r === (id === 'J' ? gJ : gI).def.galerie.rayon);
      V('cycle : effets « missile » (vol de 5 s depuis la galerie) et « marqueur » pouvoir:galerie', effOk('J') && effOk('I'),
        {marqueursJ:marqueurs('J').length, marqueursI:marqueurs('I').length});
      V('cycle : impact = explosionZone missileGalerie, auteur {camp, est:galerie, galerie:true}, bord 0,5',
        iJ.concat(iI).every(z => z.auteur.est === 'galerie' && z.auteur.galerie === true) && iJ.every(z => z.r === 70 && z.deg === BATIMENTS.aiguille.galerie.degats) && iI.every(z => z.r === 95 && z.deg === BATIMENTS.terrier.galerie.degats),
        iJ.concat(iI).map(z => [z.auteur.camp, z.r, z.deg]));
      V('cycle : fermeture à 19,5 s, b.galT suit le temps du cycle puis null, b.galN = n puis 0', Math.abs(fermeture.J - 19.5) <= EPS && Math.abs(fermeture.I - 19.5) <= EPS && suiviOk.J && suiviOk.I
        && gJ.galT === null && gI.galT === null && gJ.galN === 0 && gI.galN === 0 && galerieFermee(gJ) && galerieFermee(gI),
        {fermeture, suiviOk, ecarts:ecarts.slice(0, 4)});
      // 2 décembre 2026, lot allure : r3d-batiments.js a sa propre table des instants du cycle (noms différents) ; elle doit
      // dire exactement la même chose que celle du moteur, sans quoi l'image mentirait sur l'état de la galerie.
      {
        const C = CYCLE_GALERIE, R = window.R3D && R3D.Batiments && R3D.Batiments.CYCLE_GALERIE;
        const paires = R ? [[R.ouvert, C.ouverture], [R.sorti, C.sortie], [R.dresse, C.levee], [R.depart, C.departs[0]], [R.depart + R.ecart, C.departs[1]],
          [R.rabattu, C.rabat], [R.rentre, C.rentree], [R.ferme, C.duree]] : [];
        V('cycle : le rendu (r3d-batiments.js) et le moteur ont les mêmes instants (ouverture, sortie, levée, deux départs, rabat, rentrée, fermeture)',
          !!R && paires.every(([a, b]) => Math.abs(a - b) < 1e-9), {rendu:R || null, moteur:C});
      }
      const dI = pvI - qI.pv, dJ = pvJ - qJ.pv;
      // (Dégâts lus dans la table depuis le 20 novembre 2026 : 1 700 pour l'Aiguille, 900 par Brisant depuis le 1er décembre
      // 2026, lot règles ; 1 200 et 600 du 20 novembre au 1er décembre ; avant, 600 et 330.)
      V('dégâts : QG au centre, Aiguille à pleins dégâts, salve du Terrier entre 90 et 100 % de deux missiles (dispersion)', Math.abs(dI - BATIMENTS.aiguille.galerie.degats) < 0.01 && dJ >= 1.8*BATIMENTS.terrier.galerie.degats && dJ <= 2*BATIMENTS.terrier.galerie.degats + 0.01,
        {qgI:r1(dI), qgJ:r1(dJ), pointsImpactI:iI.map(z => [Math.round(z.x - qJ.x), Math.round(z.y - qJ.y)])});
      V('dispersion : Aiguille au point visé, Terrier à 45 px au plus', iJ.every(z => z.x === qI.x && z.y === qI.y) && iI.every(z => Math.hypot(z.x - qJ.x, z.y - qJ.y) <= 45.001),
        iI.map(z => r1(Math.hypot(z.x - qJ.x, z.y - qJ.y))));
    }

    // 3 bis. (2 décembre 2026, lot allure, cahier § 3) L'image dit la règle : à chaque pas (pas irréguliers, liste fixe,
    // aucun tirage), la trappe est fermée à l'image (R3D.Batiments.poseTrappe, fonction pure du rendu : vantaux à 0)
    // exactement quand galerieFermee le dit, et décollée d'au moins 3 % sinon. Contrôlé aussi juste avant et juste après
    // l'ordre (galT = 0). Retrait de la correction (R3D.Batiments.reglageTrappe.entrouvert = 0, avec ou sans
    // courbe = 'lisse') : ce verdict doit échouer (relevé dans travaux/galeries-allure/RAPPORT-PROGRAMMATION.md).
    {
      scene();
      const gJ = poserGalerie('J'), gI = poserGalerie('I'), qJ = qg('J'), qI = qg('I');
      gJ.gal.stock = 1; gI.gal.stock = 2;
      const pose = window.R3D && R3D.Batiments && R3D.Batiments.poseTrappe;
      const PAS = [0.013, 0.05, 0.097, 0.031, 0.2, 0.004, 0.071, 0.15, 0.033];
      const bilan = {pas:0, desaccords:0, exemples:[], ouvMin:Infinity};
      const controler = () => {
        for(const g of [gJ, gI]){
          const p = pose(g.galT, g.galN), fermeImage = p.vantaux === 0;
          bilan.pas++;
          if(fermeImage !== galerieFermee(g)){ bilan.desaccords++; if(bilan.exemples.length < 4) bilan.exemples.push([g.camp, g.galT === null ? null : r2(g.galT), r2(p.vantaux)]); }
          else if(!fermeImage) bilan.ouvMin = Math.min(bilan.ouvMin, p.vantaux);
        }
      };
      if(pose){
        controler();
        executerOrdre('J', {type:'tirGalerie', id:gJ.id, x:qI.x, y:qI.y});
        executerOrdre('I', {type:'tirGalerie', id:gI.id, x:qJ.x, y:qJ.y});
        controler();
        const t0 = temps; let k = 0;
        while(temps - t0 < CYCLE_GALERIE.duree + 1.5){ miseAJour(PAS[k++ % PAS.length]); controler(); }
      }
      V('image ⇔ règle (hôte) : à chaque pas irrégulier, trappe fermée à l’image exactement quand galerieFermee est vraie, décollée d’au moins 3 % sinon',
        !!pose && bilan.desaccords === 0 && bilan.ouvMin >= 0.03 - 1e-9 && bilan.pas > 300,
        {pas:bilan.pas, desaccords:bilan.desaccords, exemples:bilan.exemples, ouvertureMin:Number.isFinite(bilan.ouvMin) ? r2(bilan.ouvMin) : null});
    }

    // 4. Dégâts : collecteur de 520 PV au centre d'une salve du Terrier (survit) ; son camp et ses alliés épargnés.
    scene();
    {
      const gJ = poserGalerie('J'), gI = poserGalerie('I');
      gJ.gal.stock = 1; gI.gal.stock = 2;
      const P1 = versCentre('J', 520), P2 = versCentre('I', 520);
      const col = unite('collecteur', 'J', P1.x, P1.y); col.gare = true;
      // Voisins à 30 px (au-delà des rayons cumulés : la séparation ne les pousse pas), bien dans la zone.
      const propreI = unite('sapeur', 'I', P1.x + 30, P1.y);
      const ennemi = unite('collecteur', 'I', P2.x, P2.y); ennemi.gare = true;
      const propreJ = unite('technicien', 'J', P2.x + 30, P2.y), allieK = unite('technicien', 'K', P2.x - 30, P2.y);
      ecouter();
      executerOrdre('I', {type:'tirGalerie', id:gI.id, x:col.x, y:col.y});
      executerOrdre('J', {type:'tirGalerie', id:gJ.id, x:ennemi.x, y:ennemi.y});
      pas(17);
      const dCol = subi(col, parGalerie);
      // (Depuis le 20 novembre 2026, à 600 par missile (900 depuis le 1er décembre 2026, lot règles), une salve qui touche
      // deux fois détruit un collecteur de 520 PV :
      // le propriétaire a demandé ces dégâts « sans rien adapter ». L'essai ne vérifie plus que les demi-dégâts.)
      V('dégâts : collecteur touché par la salve du Terrier, demi-dégâts au plus (léger 0,5)', dCol > 0 && dCol <= BATIMENTS.terrier.galerie.degats + 0.01,
        {degats:r1(dCol), pv:r1(col.pv), touches:(journal.degats.get(col.id) || []).filter(parGalerie).length});
      V('dégâts : unité du camp tireur épargnée (I sous sa propre salve)', subi(propreI) === 0 && !propreI.mort, {pv:propreI.pv});
      V('dégâts : Aiguille sur un collecteur adverse (léger 0,5 : demi-dégâts au plus), son camp (J) et son allié (K) épargnés',
        subi(ennemi, parGalerie) > 0 && subi(ennemi, parGalerie) <= BATIMENTS.aiguille.galerie.degats*0.5 + 0.01 && subi(propreJ) === 0 && subi(allieK) === 0 && !propreJ.mort && !allieK.mort,
        {ennemi:r1(subi(ennemi, parGalerie)), J:subi(propreJ), K:subi(allieK)});
    }

    // 5. Intouchable fermée : tir direct d'un char, Frappe de précision, Marteau ; vulnérable ouverte ; roquette de
    //    Grêle en vol qui arrive après la fermeture.
    scene();
    {
      const gJ = poserGalerie('J'), gI = poserGalerie('I');
      const pvJ = gJ.pv, pvI = gI.pv;
      // Char de I posé à 150 px de l'Aiguille fermée : il ne la prend pas pour cible.
      const ours = unite('ours', 'I', gJ.x + 150, gJ.y);
      // Ordre d'attaque sur une galerie fermée : soit refusé (« Galerie fermée : intouchable. »), soit accepté mais
      // transformé en déplacement vers le point, sans cible, avec un mot au joueur (règle de jeu.js depuis le
      // 18 novembre 2026). Dans les deux cas, l'unité ne doit ni viser la galerie ni en avoir l'ordre.
      const mots = [], notifierOrig = window.notifier;   // (remis aussi en place à la fin, avec les autres espions)
      window.notifier = function(camp, texte){ if(camp === 'I' && typeof texte === 'string') mots.push(texte); return notifierOrig.apply(this, arguments); };
      const essaiAttaque = type => {
        const r = executerOrdre('I', {type, ids:[ours.id], x:gJ.x, y:gJ.y, cibleId:gJ.id});
        const sansCible = ours.cible !== gJ && !(ours.ordre && ours.ordre.cible === gJ);
        const ok = r.ok ? sansCible && mots.some(m => /Galerie fermée/.test(m)) : /Galerie fermée : intouchable/.test(r.motif || '') && sansCible;
        return {ok, accepte:r.ok, motif:r.motif || null, ordre:ours.ordre ? ours.ordre.type : null, cibleGalerie:!sansCible};
      };
      const aDroit = essaiAttaque('droit'), aAD = essaiAttaque('attaqueDeplacement');
      window.notifier = notifierOrig;
      ours.ordre = null; ours.chemin = null; ours.cible = null;
      V('fermée : ordre d’attaque sur une galerie fermée refusé, ou changé en déplacement sans cible avec un mot au joueur', aDroit.ok && aAD.ok,
        {droit:aDroit, attaqueDeplacement:aAD, mot:mots[0] || null});
      ecouter();
      let vise = 0;
      for(let k = 0; k < Math.round(6/DT); k++){ miseAJour(DT); if(ours.cible === gJ) vise++; }
      // Ordre forcé (contourne la validation) : il tombe de lui-même, aucun dégât.
      ours.ordre = {type:'attaquer', cible:gJ}; ours.cible = gJ;
      for(let k = 0; k < Math.round(6/DT); k++){ miseAJour(DT); if(k > 0 && ours.cible === gJ) vise++; }
      V('fermée : un char ne la vise pas et ne lui fait aucun dégât (même sur ordre forcé)', gJ.pv === pvJ && vise === 0 && !peutCibler(ours, gJ)
        && !(ours.ordre && ours.ordre.cible === gJ), {pv:gJ.pv, pasVisee:vise, ordre:ours.ordre && ours.ordre.type});
      ours.mort = true;
      // Frappe de précision (J) sur le Terrier fermé, Marteau (I) sur l'Aiguille fermée ; un collecteur posé à côté
      // de chaque galerie prouve que l'explosion a bien eu lieu.
      const tI = unite('collecteur', 'I', gI.x, gI.y + gI.rayon + 14); tI.gare = true;
      const tJ = unite('collecteur', 'J', gJ.x, gJ.y + gJ.rayon + 14); tJ.gare = true;
      const okF = activerPouvoir('J', 'frappe', gI.x, gI.y, true), okM = activerPouvoir('I', 'marteau', gJ.x, gJ.y, true);
      pas(8);
      V('fermée : Frappe de précision et Marteau sans effet sur elle (le voisin, lui, est touché)', okF && okM && gI.pv === pvI && gJ.pv === pvJ
        && subi(tI) > 0 && subi(tJ) > 0 && subi(gI) === 0 && subi(gJ) === 0, {frappeVoisin:r1(subi(tI)), marteauVoisin:r1(subi(tJ)), pvGaleries:[gJ.pv, gI.pv]});
      V('fermée : infliger et explosionZone directs sans effet', (() => { const u = unite('conscrit', 'I', gJ.x + 200, gJ.y); infliger(gJ, 500, u); explosionZone(gJ.x, gJ.y, 80, 500, 'roquette', u); u.mort = true; return gJ.pv === pvJ; })(),
        {pv:gJ.pv});
      // Ouverte : vulnérable (peutCibler, infliger, explosionZone).
      gJ.gal.stock = 1;
      const cible = qg('I');
      executerOrdre('J', {type:'tirGalerie', id:gJ.id, x:cible.x, y:cible.y});
      const t0 = temps;
      const u2 = unite('ours', 'I', gJ.x + 380, gJ.y); u2.recharge = 1e9;
      const p1 = gJ.pv; infliger(gJ, 100, u2); const dInf = p1 - gJ.pv;
      const p2 = gJ.pv; explosionZone(gJ.x, gJ.y, 80, 200, 'roquette', u2); const dZone = p2 - gJ.pv;
      V('ouverte : vulnérable (peutCibler, infliger, explosionZone)', peutCibler(u2, gJ) && dInf === 100 && dZone > 0, {peutCibler:peutCibler(u2, gJ), infliger:dInf, zone:r1(dZone)});
      u2.mort = true;
      // Grêle de I à 380 px : une salve tirée 4,5 s avant la fermeture (arrivée avant elle) porte ; une salve tirée
      // 1 s avant la fermeture (19,5 s depuis le 2 décembre 2026, 17,5 s depuis le 19 novembre ; 11,5 et 15 s avec l'ancien cycle de 16 s) est
      // encore en vol à la fermeture et se perd.
      const grele = unite('grele', 'I', gJ.x + 380, gJ.y); grele.recharge = 1e9;
      while(temps - t0 < CYCLE_GALERIE.duree - 4.5 - 1e-6) miseAJour(DT);
      const pvA = gJ.pv; tirer(grele, gJ);
      while(temps - t0 < CYCLE_GALERIE.duree - 1 - 1e-6) miseAJour(DT);
      const dAvant = pvA - gJ.pv;
      const pvB = gJ.pv; tirer(grele, gJ);
      while(gJ.gal.t0 !== null) miseAJour(DT);
      const enVolALaFermeture = projectiles.filter(p => p.auteur === grele).length;
      pas(4);
      const dApres = pvB - gJ.pv;
      V('Grêle : salve arrivée galerie ouverte → dégâts ; salve encore en vol à la fermeture → aucun dégât', dAvant > 0 && enVolALaFermeture > 0 && dApres === 0,
        {avantFermeture:r1(dAvant), roquettesEnVolALaFermeture:enVolALaFermeture, apresFermeture:r1(dApres), fermeA:r2(temps - 4 - t0)});
      grele.mort = true;
    }

    // 6. Détruite avant le départ (pas de missile, pas de remboursement ; points habituels pour le destructeur),
    //    et missile parti qui frappe même si la galerie meurt.
    for(const id of ['J', 'I']){
      scene();
      const adv = id === 'J' ? 'I' : 'J', g = poserGalerie(id), G = g.def.galerie, q = qg(adv);
      g.gal.stock = G.lanceurs;
      const tueur = unite(faction(adv).ouvrier, adv, q.x, q.y + 120);
      ecouter();
      executerOrdre(id, {type:'tirGalerie', id:g.id, x:q.x, y:q.y});
      const t0 = temps, res0 = camps[id].reserves, pvQ = q.pv;
      while(temps - t0 < 5 - 1e-6) miseAJour(DT);
      const pts0 = camps[adv].points;   // relevé juste avant le coup (les points montent aussi avec le temps)
      infliger(g, 1e6, tueur);
      const gainPoints = camps[adv].points - pts0;
      pas(15);
      const missiles = journal.effets.filter(e => e.type === 'missile' && e.p.galerie).length, impacts = journal.zones.filter(z => z.arme === 'missileGalerie').length;
      V('détruite avant le départ ' + id + ' : aucun missile, aucun impact, aucun remboursement', g.mort && missiles === 0 && impacts === 0 && q.pv === pvQ
        && camps[id].reserves === res0 && !evenements.length, {missiles, impacts, degatsQG:pvQ - q.pv, remboursement:camps[id].reserves - res0});
      V('détruire une galerie ' + id + ' rapporte les points habituels (prix / 180)', Math.abs(gainPoints - g.def.cout/180) < 0.01, {gain:r2(gainPoints), attendu:r2(g.def.cout/180)});
      // Missile parti, puis galerie détruite : il frappe quand même.
      scene();
      const g2 = poserGalerie(id), q2 = qg(adv);
      g2.gal.stock = G.lanceurs;
      const tueur2 = unite(faction(adv).ouvrier, adv, q2.x, q2.y + 120);
      ecouter();
      executerOrdre(id, {type:'tirGalerie', id:g2.id, x:q2.x, y:q2.y});
      const t1 = temps, pvQ2 = q2.pv;
      while(temps - t1 < CYCLE_GALERIE.departs[1] + 0.1 - 1e-6) miseAJour(DT);   // juste après le dernier départ (8,7 s avec l'ancien cycle)
      infliger(g2, 1e6, tueur2);
      pas(8);
      const imp2 = journal.zones.filter(z => z.arme === 'missileGalerie').length;
      V('missile parti puis galerie ' + id + ' détruite : il frappe quand même', g2.mort && imp2 === G.lanceurs && pvQ2 - q2.pv > 0,
        {impacts:imp2, attendus:G.lanceurs, degatsQG:r1(pvQ2 - q2.pv)});
    }

    // 7. Jamais réparée (ouvriers, réparateurs, ordre manuel), ouverte puis fermée.
    scene();
    for(const id of ['J', 'I']){
      const g = poserGalerie(id), adv = id === 'J' ? 'I' : 'J', q = qg(adv);
      g.gal.stock = 1;
      executerOrdre(id, {type:'tirGalerie', id:g.id, x:q.x, y:q.y});
      const frappeur = unite('conscrit', adv, g.x + 300, g.y); infliger(g, 500, frappeur); frappeur.mort = true;
      const pvBlesse = g.pv, F = faction(id);
      const ouvAuto = unite(F.ouvrier, id, g.x, g.y + g.rayon + 20);
      const ouvOrdre = unite(F.ouvrier, id, g.x + g.rayon + 20, g.y); ouvOrdre.ordre = {type:'reparer', bat:g};
      const ouvClic = unite(F.ouvrier, id, g.x - g.rayon - 20, g.y);
      const rClic = executerOrdre(id, {type:'droit', ids:[ouvClic.id], x:g.x, y:g.y, cibleId:g.id});
      const rep = unite(id === 'J' ? 'atelier' : 'depanneuse', id, g.x, g.y - g.rayon - 24); rep.ordre = {type:'soigner', cible:g};
      const fantassin = unite(id === 'J' ? 'mecano' : 'infirmier', id, g.x + 30, g.y - g.rayon - 24);
      const ordreClic = ouvClic.ordre && ouvClic.ordre.type;
      g._ref = {pvBlesse, ordreClic, rClic, rep, fantassin, ouvAuto, ouvOrdre, ouvClic};
    }
    pas(30);
    for(const id of ['J', 'I']){
      const g = ents.find(e => e.camp === id && estGalerie(e)), R = g._ref;
      V('jamais réparée ' + id + ' (ouvriers, réparateurs, ordre manuel ; ouverte puis fermée)', g.pv === R.pvBlesse && R.rClic.ok && R.ordreClic !== 'reparer'
        && !peutSoigner(R.rep, g) && !peutSoigner(R.fantassin, g) && batimentAReparer(R.ouvAuto, 2000) !== g && galerieFermee(g),
        {pv:g.pv, pvApresDegats:R.pvBlesse, ordreDuClicDroit:R.ordreClic, ordreReparateur:R.rep.ordre && R.rep.ordre.type, ordreOuvrier:R.ouvOrdre.ordre && R.ouvOrdre.ordre.type});
    }

    // 8. Aucune récompense en points pour les destructions dues à une galerie (contre-épreuve par une unité).
    scene();
    {
      const gJ = poserGalerie('J'); gJ.gal.stock = 1;
      const p = trouverEmplacement('caserne', qg('I')), cas = creerBatiment('caserne', 'I', p.c, p.r, true); cas.pv = 100;
      executerOrdre('J', {type:'tirGalerie', id:gJ.id, x:cas.x, y:cas.y});
      let saut = 0, prec = camps.J.points;
      // (Impact + 2,5 s : 15 s avec l'ancien cycle de 16 s.)
      for(let k = 0; k < Math.round((CYCLE_GALERIE.departs[0] + CYCLE_GALERIE.vol + 2.5)/DT); k++){ const mortAvant = cas.mort; miseAJour(DT); if(cas.mort && !mortAvant) saut = camps.J.points - prec; prec = camps.J.points; }
      const p2 = trouverEmplacement('caserne', qg('I')), cas2 = creerBatiment('caserne', 'I', p2.c, p2.r, true); cas2.pv = 1;
      const tireur = unite('conscrit', 'J', cas2.x - 200, cas2.y), pts0 = camps.J.points;
      infliger(cas2, 50, tireur);
      const controle = camps.J.points - pts0, attendu = BATIMENTS.caserne.cout/180;
      V('aucun point de commandement pour une destruction par la galerie (contre-épreuve : unité)', cas.mort && Math.abs(saut) < 0.01 && Math.abs(controle - attendu) < 0.01,
        {casernetuee:cas.mort, pointsGalerie:r2(saut), pointsUnite:r2(controle), attendu:r2(attendu)});
    }

    // 9. Fin de partie : camp I réduit à sa galerie (fermée) → éliminé, galerie effondrée, victoire de l'équipe A.
    scene();
    {
      const gI = poserGalerie('I'), qI = qg('I'), tueur = unite('conscrit', 'J', qI.x - 250, qI.y);
      infliger(qI, 1e6, tueur);
      const renforts = batimentRenforts('I'), fermee = galerieFermee(gI);
      const duree = jusqua(() => camps.I.elimine, 3);
      pas(1.5);
      V('fin de partie : camp réduit à sa galerie → éliminé, galerie effondrée, partie gagnée', fermee && renforts === null && duree !== null && gI.mort && partieFinie
        && issuePartie && issuePartie.victoire === true, {eliminationApres:duree === null ? 'non' : r2(duree), galerieDetruite:gI.mort, partieFinie, victoire:issuePartie && issuePartie.victoire});
    }

    // 10. Ordres refusés en ligne (hôte, puis invité) ; pas de code réseau ; rien n'est changé.
    scene();
    {
      const gJ = poserGalerie('J'); gJ.gal.stock = 1;
      const q = qg('J'), o = unite('technicien', 'J', q.x, q.y + 110), pu = trouverEmplacement('usine', {x:q.x, y:q.y - 200});
      creerBatiment('usine', 'J', pu.c, pu.r, true);
      gJ.mort = true;   // (pour que la règle « une seule » ne masque pas le refus de construction)
      const pc = trouverEmplacement('aiguille', q); gJ.mort = false;
      const photo0 = photoEtat(), res = [], galEnLigneAvant = galeriesEnLigne;
      // (20 novembre 2026, galeries en ligne, lot 1 : en ligne, c'est le réglage du salon qui compte, galeriesEnLigne,
      // ici décoché ; les ordres ont maintenant un code réseau, CAHIER-GALERIES-EN-LIGNE.md § 5.)
      for(const [mr, rm] of [['hote', 'hote'], ['invite', 'invite'], ['echo', null]]){
        modeReseau = mr; roleMonde = rm; galeriesEnLigne = false;
        const a = executerOrdre('J', {type:'fabriquerMissile', id:gJ.id}), b = executerOrdre('J', {type:'tirGalerie', id:gJ.id, x:1600, y:1100});
        let c = null;
        if(mr !== 'invite'){ gJ.mort = true; c = executerOrdre('J', {type:'construire', bat:'aiguille', c:pc.c, r:pc.r, ouvrierIds:[o.id]}); gJ.mort = false; }
        res.push({mode:mr, actif:galeriesActives(), fab:a.ok ? 'ACCEPTÉ' : a.motif, tir:b.ok ? 'ACCEPTÉ' : b.motif, construire:c ? (c.ok ? 'ACCEPTÉ' : c.motif) : '-',
          liste:batimentsConstructibles(faction('J')).includes('aiguille')});
        modeReseau = reseauAvant; roleMonde = roleAvant; galeriesEnLigne = galEnLigneAvant;
      }
      // Codes réseau (depuis le 20 novembre 2026) : fabMissile et tirGalerie, dans les deux sens.
      const om = ordreVersReseau({type:'fabriquerMissile', id:gJ.id}), ot = ordreVersReseau({type:'tirGalerie', id:gJ.id, x:1, y:1});
      const sansCode = !!om && om.o === 'fabMissile' && !!ot && ot.o === 'tirGalerie' && ot.x === 1
        && ordreDepuisReseau(om).type === 'fabriquerMissile' && ordreDepuisReseau(ot).type === 'tirGalerie';
      V('en ligne réglage décoché (hôte, invité, écho) : fabriquer, tirer et construire refusés, galerie absente de la liste ; codes réseau fabMissile et tirGalerie ; état inchangé',
        res.every(r => !r.actif && r.fab !== 'ACCEPTÉ' && r.tir !== 'ACCEPTÉ' && r.construire !== 'ACCEPTÉ' && !r.liste && r.fab === MOTIF_SANS_GALERIES)
        && sansCode && photoEtat() === photo0, {res, sansCode});
    }
    essaisLourd();
    essaisRiposte();
  }

  // ----------------------------------------------------------------- missile lourd (lot B, 21 novembre 2026)
  // Cahier § 12.1 et 12.9 : fabrication (prix, durée à pas irréguliers, galerie vide exigée, exclusion avec le léger
  // dans les deux sens), tir (un seul lanceur même pour Karsk, vol de 8 s à pas irréguliers, dégâts et rayon mesurés,
  // dispersion bornée), galerie détruite avant le départ, aucun point de commandement.
  function essaisLourd(){
    const PM = PAS_MAX_IRREGULIER + 0.01;
    // (Au pas près, des deux côtés : un événement planifié au départ est décompté dès le pas du départ, il peut donc
    // tomber jusqu'à un demi-pas avant la date exacte relevée depuis ce pas.)
    const dansPas = (v, attendu) => v !== null && v !== undefined && v >= attendu - PM && v <= attendu + PM;
    // 1. Fabrication et exclusion, J (Aiguille) et I (Terrier).
    scene();
    for(const id of ['J', 'I']){
      const g = poserGalerie(id), L = g.def.galerie.lourd, cmd = t => executerOrdre(id, {type:t, id:g.id});
      const r0 = camps[id].reserves, a = cmd('fabriquerMissileLourd'), paye = r0 - camps[id].reserves;
      const fab0 = {fabLourd:g.gal.fabLourd, fabT:g.gal.fabT};
      const deux = cmd('fabriquerMissileLourd'), leger = cmd('fabriquerMissile');
      const prets = [], t0 = temps, pasI = pasIrreguliers(id === 'J' ? 41 : 42);
      let pretA = null;
      while(temps - t0 < L.temps + 2){ miseAJour(pasI()); if(pretA === null && g.gal.lourd === 1) pretA = r2(temps - t0); }
      const legerApres = cmd('fabriquerMissile'), lourdApres = cmd('fabriquerMissileLourd');
      V('missile lourd ' + id + ' : ' + L.cout + ' payés à l’ordre, fabrication ' + L.temps + ' s finie au pas près (pas irréguliers) ; second lourd et léger refusés pendant et après',
        a.ok && paye === L.cout && fab0.fabLourd === 1 && fab0.fabT === L.temps && !deux.ok && deux.motif === MOTIF_GALERIE_LOURDE && !leger.ok && leger.motif === MOTIF_GALERIE_LOURDE
        && dansPas(pretA, L.temps) && g.gal.lourd === 1 && g.gal.fabLourd === 0 && g.gal.stock === 0 && !legerApres.ok && legerApres.motif === MOTIF_GALERIE_LOURDE && !lourdApres.ok,
        {paye, fab0, refus:[deux.motif, leger.motif], pretA, apres:[legerApres.motif, lourdApres.motif]});
    }
    // Galerie non vide : léger prêt, puis léger commandé → lourd refusé ; réserves insuffisantes ; chiffres de la table.
    scene();
    {
      const gI = poserGalerie('I'), cmd = t => executerOrdre('I', {type:t, id:gI.id});
      gI.gal.stock = 1;
      const avecStock = cmd('fabriquerMissileLourd');
      gI.gal.stock = 0; gI.gal.fab = 1; gI.gal.fabT = 30;
      const avecCommande = cmd('fabriquerMissileLourd');
      gI.gal.fab = 0; gI.gal.fabT = 0; camps.I.reserves = 700;
      const pauvre = cmd('fabriquerMissileLourd');
      V('missile lourd : refusé galerie non vide (léger prêt ou commandé), et sans réserves suffisantes (rien de prélevé)',
        !avecStock.ok && avecStock.motif === MOTIF_LOURD_GALERIE_PLEINE && !avecCommande.ok && avecCommande.motif === MOTIF_LOURD_GALERIE_PLEINE
        && !pauvre.ok && pauvre.code === 'reserves' && camps.I.reserves === 700 && gI.gal.fabLourd === 0, {motifs:[avecStock.motif, avecCommande.motif, pauvre.motif]});
      const A = BATIMENTS.aiguille.galerie.lourd, T = BATIMENTS.terrier.galerie.lourd;
      // (1er décembre 2026, lot règles, règle 3 : dégâts du lourd 2 000 → 2 500 (Aiguille) et 1 800 → 2 500 (Terrier).)
      V('missile lourd : chiffres du cahier (Aiguille 900, 240 s, 2 500, rayon 130, sans dispersion ; Terrier 800, 220 s, 2 500, rayon 160, 30 px ; vol de 8 s)',
        [A.cout, A.temps, A.degats, A.rayon, A.dispersion, A.vol].join() === '900,240,2500,130,0,8' && [T.cout, T.temps, T.degats, T.rayon, T.dispersion, T.vol].join() === '800,220,2500,160,30,8', {A, T});
    }
    // 2. Tir, deux camps en même temps, pas irréguliers : un seul lanceur, vol de 8 s, dégâts et rayon.
    scene();
    {
      const gJ = poserGalerie('J'), gI = poserGalerie('I'), qJ = qg('J'), qI = qg('I');
      gJ.gal.lourd = 1; gI.gal.lourd = 1;
      const pvJ = qJ.pv, pvI = qI.pv;
      // Témoins : une unité adverse à 120 px du point visé (dans les deux rayons du lourd, hors de ceux du léger).
      const tJ = unite('ours', 'J', qJ.x + 120 + qJ.rayon*0, qJ.y), tI = unite('ours', 'I', qI.x + 120, qI.y);
      tJ.recharge = 1e9; tI.recharge = 1e9;
      ecouter();
      const rJ = executerOrdre('J', {type:'tirGalerie', id:gJ.id, x:qI.x, y:qI.y}), rI = executerOrdre('I', {type:'tirGalerie', id:gI.id, x:qJ.x, y:qJ.y});
      const t0 = temps, debut = [gJ.galN, gJ.galLourd, gJ.gal.lourd, gI.galN, gI.galLourd, gI.gal.lourd, gI.gal.n];
      const pasI = pasIrreguliers(43), suivi = {J:true, I:true}, fermeture = {J:null, I:null};
      // (2 décembre 2026, lot allure : fenêtre portée de 19,5 à 20,5 s, soit toujours départ + 10 s ; elle couvre la
      // fermeture, désormais à 19,5 s.)
      while(temps - t0 < 20.5){
        miseAJour(pasI());
        for(const [id, g] of [['J', gJ], ['I', gI]]){
          if(fermeture[id] !== null) continue;
          if(g.gal.t0 === null){ fermeture[id] = r2(temps - t0); if(g.galLourd !== false || g.gal.cycleLourd !== false) suivi[id] = false; continue; }
          if(g.galLourd !== true || g.galN !== 1 || g.gal.cycleLourd !== true) suivi[id] = false;
        }
      }
      const missiles = id => journal.effets.filter(e => e.type === 'missile' && e.p.galerie && e.p.camp === id);
      const marqueurs = id => journal.effets.filter(e => e.type === 'marqueur' && e.p.pouvoir === 'galerie' && e.p.camp === id);
      const explosions = journal.effets.filter(e => e.type === 'explosion' && e.p.grande);
      const impacts = id => journal.zones.filter(z => z.arme === 'missileGalerie' && z.auteur && z.auteur.camp === id);
      const mJ = missiles('J'), mI = missiles('I'), iJ = impacts('J'), iI = impacts('I');
      V('lourd : tir accepté, un seul lanceur même pour Karsk (galN 1, n 1), galLourd vrai tout le cycle puis faux à la fermeture (19,5 s)',
        rJ.ok && rI.ok && debut.join() === '1,true,0,1,true,0,1' && suivi.J && suivi.I && dansPas(fermeture.J, 19.5) && dansPas(fermeture.I, 19.5) && !gJ.gal.cycleLourd && !gI.gal.cycleLourd,
        {debut, suivi, fermeture});
      V('lourd à pas irréguliers : un missile par galerie (lourd:true, galerie:1, durée 8, depuis la galerie), départ à 10,5 s, impact 8 s plus tard ; marqueur et explosion au rayon du lourd',
        mJ.length === 1 && mI.length === 1 && [mJ[0], mI[0]].every(e => e.p.lourd === true && e.p.galerie === 1 && e.p.duree === 8 && dansPas(e.t - t0, 10.5))
        && mJ[0].p.x0 === gJ.x && mI[0].p.y0 === gI.y && iJ.length === 1 && iI.length === 1 && dansPas(iJ[0].t - mJ[0].t, 8) && dansPas(iI[0].t - mI[0].t, 8)
        && marqueurs('J').length === 1 && marqueurs('J')[0].p.r === 130 && marqueurs('J')[0].p.duree === 8 && marqueurs('I')[0].p.r === 160
        && explosions.some(e => e.p.r === 130) && explosions.some(e => e.p.r === 160),
        {departs:[mJ, mI].map(l => l.map(e => r2(e.t - t0))), vols:[r2(iJ[0] && iJ[0].t - mJ[0].t), r2(iI[0] && iI[0].t - mI[0].t)], marqueurs:[marqueurs('J').map(m => m.p.r), marqueurs('I').map(m => m.p.r)]});
      const dI = pvI - qI.pv, dJ = pvJ - qJ.pv, dist = iI[0] ? Math.hypot(iI[0].x - qJ.x, iI[0].y - qJ.y) : null;
      // (1er décembre 2026, lot règles, règle 3 : 2 500 pour les deux ; Terrier entre 85 % et 100 % de 2 500.)
      V('lourd : dégâts et rayon mesurés (QG adverse : 2 500 au centre pour l’Aiguille, entre 85 et 100 % de 2 500 pour le Terrier ; témoins à 120 px touchés) ; auteur galerie, arme missileGalerie',
        iJ[0] && iJ[0].r === 130 && iJ[0].deg === 2500 && iI[0].r === 160 && iI[0].deg === 2500 && Math.abs(dI - 2500) < 0.01 && dJ > 2500*0.85 && dJ <= 2500 + 0.01
        && subi(tI, parGalerie) > 0 && subi(tJ, parGalerie) > 0 && iJ.concat(iI).every(z => z.auteur.galerie === true && z.auteur.est === 'galerie'),
        {qgI:r1(dI), qgJ:r1(dJ), temoins:[r1(subi(tI, parGalerie)), r1(subi(tJ, parGalerie))]});
      V('lourd : Aiguille au point visé, Terrier dans les 30 px', iJ[0].x === qI.x && iJ[0].y === qI.y && dist !== null && dist <= 30.001, {dispersionTerrier:dist === null ? null : r1(dist)});
    }
    // Dispersion du Terrier sur 40 tirs à graine fixe : jamais au-delà de 30 px, et pas toujours au centre.
    {
      scene();
      const gI = poserGalerie('I'), d = [];
      for(let k = 0; k < 40; k++){
        gI.gal.lourd = 0; gI.gal.cycleLourd = true; gI.gal.cx = 1600; gI.gal.cy = 1100; gI.gal.n = 1; gI.gal.tires = 0; gI.gal.t0 = temps;
        ecouter(); departMissileGalerie(gI, 0, DT);
        const m = journal.effets.find(e => e.type === 'missile'); d.push(Math.hypot(m.p.x - 1600, m.p.y - 1100));
      }
      gI.gal.t0 = null; gI.gal.cycleLourd = false;
      V('lourd : dispersion du Terrier bornée à 30 px (40 départs), et réelle', Math.max(...d) <= 30.001 && Math.max(...d) > 5, {max:r1(Math.max(...d)), min:r1(Math.min(...d))});
    }
    // 3. Galerie détruite avant le départ : lourd perdu, sans remboursement ; galerie vide ensuite.
    for(const id of ['J', 'I']){
      scene();
      const adv = id === 'J' ? 'I' : 'J', g = poserGalerie(id), q = qg(adv), tueur = unite(faction(adv).ouvrier, adv, q.x, q.y + 120);
      g.gal.lourd = 1;
      ecouter();
      executerOrdre(id, {type:'tirGalerie', id:g.id, x:q.x, y:q.y});
      const t0 = temps, res0 = camps[id].reserves, pvQ = q.pv;
      while(temps - t0 < 5 - 1e-6) miseAJour(DT);
      infliger(g, 1e6, tueur);
      pas(15);
      const missiles = journal.effets.filter(e => e.type === 'missile' && e.p.galerie).length, impacts = journal.zones.filter(z => z.arme === 'missileGalerie').length;
      V('lourd, galerie ' + id + ' détruite avant le départ : aucun missile, aucun impact, aucun remboursement', g.mort && missiles === 0 && impacts === 0 && q.pv === pvQ && camps[id].reserves === res0,
        {missiles, impacts, remboursement:camps[id].reserves - res0});
    }
    // 4. Aucun point de commandement pour une destruction par le lourd (une usine de 1 600 PV rasée d'un coup).
    scene();
    {
      const gJ = poserGalerie('J'); gJ.gal.lourd = 1;
      const p = trouverEmplacement('usine', qg('I')), us = creerBatiment('usine', 'I', p.c, p.r, true);
      executerOrdre('J', {type:'tirGalerie', id:gJ.id, x:us.x, y:us.y});
      let saut = 0, prec = camps.J.points;
      for(let k = 0; k < Math.round((CYCLE_GALERIE.departs[0] + 8 + 2.5)/DT); k++){ const mortAvant = us.mort; miseAJour(DT); if(us.mort && !mortAvant) saut = camps.J.points - prec; prec = camps.J.points; }
      V('lourd : rase une usine (1 600 PV) d’un coup, sans point de commandement', us.mort && Math.abs(saut) < 0.01, {usineDetruite:us.mort, points:r2(saut)});
    }
    // 5. Case décochée : ordre refusé, rien de prélevé.
    scene();
    {
      const g = poserGalerie('J'), r0 = camps.J.reserves;
      optionGaleries = false;
      const r = executerOrdre('J', {type:'fabriquerMissileLourd', id:g.id});
      optionGaleries = true;
      V('lourd, case décochée : ordre refusé, rien de prélevé', !r.ok && r.motif === MOTIF_SANS_GALERIES && camps.J.reserves === r0 && g.gal.fabLourd === 0, {motif:r.motif});
    }
  }

  // ----------------------------------------------------------------- riposte et esquive (lot 2, 19 novembre 2026)
  // Scènes courtes (cahier § 9.4 et 9.5) : règle du temps restant pour les pouvoirs (Facile et Ultra), petit
  // pouvoir et super-arme sur une galerie ouverte selon le niveau, contre-tir décidé par l'ordinateur lui-même
  // (sa boucle de réflexion tourne), limite des 3,5 s (2,5 s avant le lot allure du 2 décembre 2026), tir ordinaire jamais gaspillé sur une galerie qui se
  // refermera, esquive de Difficile (et pas de Normale).
  function essaisRiposte(){
    const bats = id => ents.filter(e => e.camp === id && e.est === 'batiment' && !e.mort);
    // Niveau d'un camp sans faire tourner son ordinateur (appels directs) ; actif : il réfléchit aussi seul.
    const niveau = (id, n, actif) => { confierAOrdinateur(id, n); if(!actif) etatIA(id).active = false; };
    const journalIA = id => (etatIA(id).galerie || {journal:[]}).journal;
    const poserLoin = (id, d) => { const t = typeGal(id), p = trouverEmplacement(t, versCentre(id, d)); return p ? creerBatiment(t, id, p.c, p.r, true) : null; };
    // Ouvre la galerie g (stock rempli) sur un point vide du centre de la carte, puis avance jusqu'à galT ≈ a.
    const ouvrirJusqua = (g, a) => {
      g.gal.stock = g.def.galerie.lanceurs; g.gal.fab = 0;
      const ok = executerOrdre(g.camp, {type:'tirGalerie', id:g.id, x:LARG/2, y:HAUT/2}).ok;
      while(ok && g.galT !== null && g.galT < a - 1e-6) miseAJour(DT);
      return ok;
    };
    const pouvoirsPrets = (id, pts, rech) => { camps[id].points = pts; camps[id].recharges = Object.assign({}, rech); };

    // 1. Temps restant (tous niveaux) : Facile (pouvoirsIA, meilleurGroupe) et Ultra (meilleureZoneUltra).
    //    Galerie de I loin de sa base, un conscrit à côté : densité 3 (seuil du petit pouvoir) avec la galerie,
    //    1 sans elle. À galT ≈ 3, la Frappe (impact à 1,2 s) peut la toucher ; à 1,5 s de la fermeture (galT ≈ 18
    //    depuis le cycle de 19,5 s du 2 décembre 2026, 16 avec celui de 17,5 s, 14,5 avant ; moins que 1,2 + 1), non.
    {
      scene();
      const gI = poserLoin('I', 650);
      niveau('K', 'facile');
      const conscrit = () => unite('conscrit', 'I', gI.x + 70, gI.y + 70);
      let u = conscrit();
      ouvrirJusqua(gI, 3);
      pouvoirsPrets('K', 10, {essaim:100});
      // Ultra (petit pouvoir) : la galerie, ramenée sous 400 PV le temps du calcul, vaut 720 ≥ 500.
      const pv = gI.pv; gI.pv = 300;
      etatIA('K').niveau = 'ultra';
      const ctxK = {uns:ents.filter(e => e.camp === 'K' && e.est === 'unite' && !e.mort), bats:bats('K')};
      const A3 = analyserUltra('K', etatUltra('K'), ctxK.bats, ctxK.uns);
      const zU3 = meilleureZoneUltra('K', A3, POUVOIRS.halden[0].rayon, ctxK, false, SEUIL_ZONE_ULTRA.petit, delaiPouvoir(POUVOIRS.halden[0]));
      gI.pv = pv; etatIA('K').niveau = 'facile';
      const g3 = meilleurGroupe('I', 1.2);
      pouvoirsIA(camps.K, [], []);
      const lance3 = (camps.K.recharges.frappe || 0) > 0;
      while(gI.galT !== null && gI.galT < CYCLE_GALERIE.duree - 1.5 - 1e-6) miseAJour(DT);
      if(u.mort) u = conscrit();
      const reste = r2(resteOuvertureGalerie(gI));
      const g14ancien = meilleurGroupe('I'), g14 = meilleurGroupe('I', 1.2);
      pouvoirsPrets('K', 10, {essaim:100});
      pouvoirsIA(camps.K, [], []);
      const lance14 = (camps.K.recharges.frappe || 0) > 0;
      gI.pv = 300; etatIA('K').niveau = 'ultra';
      const ctx14 = {uns:ents.filter(e => e.camp === 'K' && e.est === 'unite' && !e.mort), bats:bats('K')};
      const A14 = analyserUltra('K', etatUltra('K'), ctx14.bats, ctx14.uns);
      const zU14 = meilleureZoneUltra('K', A14, POUVOIRS.halden[0].rayon, ctx14, false, SEUIL_ZONE_ULTRA.petit, delaiPouvoir(POUVOIRS.halden[0]));
      const zU14ancien = meilleureZoneUltra('K', A14, POUVOIRS.halden[0].rayon, ctx14, false, SEUIL_ZONE_ULTRA.petit);
      gI.pv = pv;
      V('riposte : temps restant (tous niveaux) — Facile lance la Frappe sur la galerie ouverte depuis 3 s, pas à 1,5 s de la fermeture ; Ultra de même',
        g3 && g3.score >= 3 && lance3 && g14ancien && g14ancien.score >= 3 && g14 && g14.score < 3 && !lance14 && zU3 && Math.hypot(zU3.x - gI.x, zU3.y - gI.y) < 1 && !zU14 && zU14ancien,
        {densite3:g3 && g3.score, lance3, reste14:reste, densite14SansRegle:g14ancien && g14ancien.score, densite14:g14 && g14.score, lance14,
         ultra3:zU3 && Math.round(zU3.valeur), ultra14:zU14 && Math.round(zU14.valeur), ultra14SansRegle:zU14ancien && Math.round(zU14ancien.valeur)});
    }

    // 2. Petit pouvoir (Normale, Halden K) sur la galerie ouverte de I, même quand la super-arme est prête
    //    (3 points seulement : la règle habituelle garderait ces points) ; il touche la galerie avant sa
    //    fermeture. Normale ne contre-tire pas (sa galerie est prête) et ne lance pas la super-arme.
    {
      scene();
      const gI = poserLoin('I', 650), gK = poserGalerie('K');
      gK.gal.stock = 1;
      niveau('K', 'normal');
      ouvrirJusqua(gI, 0.5);
      // (11 décembre 2026 : le prix de la Frappe lu dans POUVOIRS, 3 points jusque-là, 6 depuis les pouvoirs doublés ;
      // la scène reste « juste le prix de la Frappe ».)
      pouvoirsPrets('K', POUVOIRS.halden[0].cout, {});
      ecouter();
      riposteGalerieIA('K', camps.K, bats('K'));
      const jK = journalIA('K').slice(), prise = jK.find(l => l.quoi === 'ripostePouvoir');
      pas(2);
      const deg = subi(gI, d => d.auteur && d.auteur.pouvoir);
      // Super-arme prête, 10 points, Frappe en recharge, cinq unités autour de la galerie (densité 7) : rien.
      for(let k = 0; k < 5; k++) unite('conscrit', 'I', gI.x + 60*Math.cos(k), gI.y + 60*Math.sin(k));
      pouvoirsPrets('K', POUVOIRS.halden[1].cout, {frappe:30});   // (prix de la super-arme : 10 points jusqu'au 11 décembre 2026, 20 depuis)
      riposteGalerieIA('K', camps.K, bats('K'));
      const superNormale = (camps.K.recharges.essaim || 0) > 0;
      // Même situation pour Difficile : la super-arme part sur la galerie.
      etatIA('K').niveau = 'difficile';
      const densite = scoreGroupe(listeGroupe('I', delaiPouvoir(POUVOIRS.halden[1])), gI.x, gI.y);
      gK.gal.stock = 0;   // (pas de contre-tir ici : seule la super-arme est jugée)
      riposteGalerieIA('K', camps.K, bats('K'));
      const superDifficile = (camps.K.recharges.essaim || 0) > 0;
      V('riposte : Normale lance la Frappe sur une galerie ouverte (points gardés d’habitude pour la super-arme), elle la touche ; ni contre-tir ni super-arme',
        prise && prise.pouvoir === 'frappe' && prise.cibleId === gI.id && deg > 0 && !jK.some(l => l.quoi === 'contreTir') && gK.gal.t0 === null && !superNormale,
        {riposte:prise, degatsFrappe:Math.round(deg), superNormale});
      V('riposte : Difficile lance la super-arme sur une galerie ouverte dont le voisinage vaut le seuil (densité ≥ 6)',
        densite >= SEUIL_GROUPE_IA.super && superDifficile, {densite, superDifficile});
      journal = null;
    }

    // 3. Contre-tir décidé par l'ordinateur lui-même (Difficile, I Karsk, sa boucle de réflexion tourne) :
    //    J ouvre sa galerie ; I tire dans la seconde, ses deux missiles touchent la galerie de J encore ouverte.
    {
      scene();
      const gJ = poserGalerie('J'), gI = poserGalerie('I');
      niveau('I', 'difficile', true);
      pas(1);
      gI.gal.stock = 2; gI.gal.fab = 0; gJ.gal.stock = 1; gJ.gal.fab = 0;
      ecouter();
      const pvAvant = gJ.pv;
      const ok = executerOrdre('J', {type:'tirGalerie', id:gJ.id, x:qg('I').x, y:qg('I').y}).ok, t0 = temps;
      let fermeT = null;
      // (2 décembre 2026, lot allure : 20 → 22 s, soit toujours fermeture + 2,5 s.)
      while(temps - t0 < 22){ miseAJour(DT); if(fermeT === null && gJ.galT === null) fermeT = temps; }
      const ct = journalIA('I').find(l => l.quoi === 'contreTir');
      const coups = (journal.degats.get(gJ.id) || []).filter(parGalerie);
      // (1er décembre 2026, lot règles, seconde passe, décision de l'orchestrateur : à 900 par missile, la salve peut
      // détruire la galerie de J, qui ne se ferme alors jamais. Critère dans critereContreTir.)
      const mesure = {ok, ct, cibleId:gJ.id, t0, fermeT, duree:CYCLE_GALERIE.duree, coups:coups.map(c => ({t:c.t, deg:c.deg, camp:c.auteur && c.auteur.camp})), mort:!!gJ.mort, pvAvant, pvApres:gJ.pv};
      V('contre-tir : Difficile (Karsk) voit l’ouverture adverse et tire dans la seconde ; ses missiles frappent la galerie de J avant sa fermeture (ou la détruisent pendant qu’elle est ouverte)',
        critereContreTir(mesure),
        {ordreJ:ok, contreTir:ct, delaiReaction:ct && r2(ct.t - t0), impacts:coups.map(c => r2(c.t - t0) + ' s : ' + Math.round(c.deg)), fermetureJ:fermeT && r2(fermeT - t0),
          pvAvant:r1(pvAvant), pvApres:r1(gJ.pv), detruite:!!gJ.mort});
      // Le critère éprouvé par mutation (troisième passe, 1er décembre 2026) : la mesure de la scène, faussée sur un seul
      // point à la fois, doit être refusée. Issue « détruite » : toutes les mutations ; issue « fermée » (règle 3 éteinte),
      // seulement celles qu'elle contrôle (les PV, la mort et le camp des impacts n'y entrent pas).
      const M2 = o => critereContreTir(Object.assign({}, mesure, o)), tard = mesure.t0 + mesure.duree + 0.05, ctM = o => ct ? Object.assign({}, ct, o) : null;
      const mutations = {impactsApresFermeture:M2({coups:mesure.coups.map(c => Object.assign({}, c, {t:mesure.fermeT !== null ? mesure.fermeT + 0.05 : tard}))}),
        unImpactApres:M2({coups:mesure.coups.map((c, k) => k === mesure.coups.length - 1 ? Object.assign({}, c, {t:mesure.fermeT !== null ? mesure.fermeT + 0.05 : tard}) : c)}),
        reaction1s:M2({ct:ctM({t:mesure.t0 + 1.0})}), unSeulMissile:M2({ct:ctM({n:1})}), aucunImpact:M2({coups:[]}), pasDeContreTir:M2({ct:null})};
      if(mesure.fermeT === null) Object.assign(mutations, {impactAutreCamp:M2({coups:mesure.coups.map((c, k) => k ? c : Object.assign({}, c, {camp:'K'}))}),
        galerieNonMorte:M2({mort:false}), pvFaux:M2({pvAvant:mesure.pvAvant + 1})});
      V('contre-tir : critère éprouvé par mutation (mesure juste acceptée ; impacts après la fermeture, réaction à 1,0 s, un seul missile, aucun impact, pas de contre-tir, et pour l’issue « détruite » un impact d’un autre camp, galerie non morte, PV faux : refusés)',
        critereContreTir(mesure) && Object.values(mutations).every(x => x === false), {issue:mesure.fermeT === null ? 'détruite' : 'fermée', mutations});
      journal = null;
    }

    // 4. Limite du contre-tir : Halden Difficile (K, un missile) contre la galerie de I ouverte depuis 3,3 s
    //    (15,5 + 0,5 < 16,2 restantes, cycle de 19,5 s) : tir ; depuis 3,7 s : pas de tir. Karsk (deux missiles) : 2,9 s
    //    au plus (essais à 2,8 et 3,2 s). 2 décembre 2026, lot allure : limites portées de 2,5 et 1,9 s à 3,5 et 2,9 s
    //    (départ +1 s, fermeture +2 s) ; les quatre essais glissent d'une seconde avec elles (avant : 2,3 / 2,7 et 1,8 / 2,2),
    //    à la même distance de la limite (± 0,2 s pour Halden, − 0,1 / + 0,3 s pour Karsk).
    {
      const essai = (camp, a) => {
        scene();
        const cible = poserLoin(camp === 'K' ? 'I' : 'J', 650), g = poserGalerie(camp);
        niveau(camp, 'difficile');
        g.gal.stock = g.def.galerie.lanceurs;
        ouvrirJusqua(cible, a);
        const galT = r2(cible.galT);
        riposteGalerieIA(camp, camps[camp], bats(camp));
        return {galT, tir:g.gal.t0 !== null};
      };
      const h33 = essai('K', 3.3), h37 = essai('K', 3.7), k28 = essai('I', 2.8), k32 = essai('I', 3.2);
      V('contre-tir : seulement si le dernier missile arrive avant la fermeture adverse (Halden : avant 3,5 s d’ouverture ; Karsk, deux missiles : avant 2,9 s)',
        h33.tir && !h37.tir && k28.tir && !k32.tir, {halden:[h33, h37], karsk:[k28, k32]});
    }

    // 5. Tir ordinaire (§ 9.3, correction de l'étape 1) : une galerie ouverte depuis 5 s n'est plus une cible
    //    (refermée avant l'impact, 15,5 s plus tard depuis le 2 décembre 2026 ; 14,5 s puis 13 s avec les cycles
    //    d'avant) ; ouverte depuis 1 s, elle l'est.
    {
      scene();
      const gI = poserLoin('I', 650);
      ouvrirJusqua(gI, 1);
      const a1 = ciblesGalerieIA('K', delaiTirGalerie(1)).cibles.includes(gI);
      while(gI.galT !== null && gI.galT < 5) miseAJour(DT);
      const a5 = ciblesGalerieIA('K', delaiTirGalerie(1)).cibles.includes(gI), sans = ciblesGalerieIA('K').cibles.includes(gI);
      V('tir ordinaire : une galerie ouverte qui se refermera avant l’impact n’est ni visée ni comptée', a1 && !a5 && sans, {ouverte1s:a1, ouverte5s:a5, sansDelai:sans});
    }

    // 5 bis. Journal (lot 3, défaut 6, 19 novembre 2026) : Difficile (I, sa boucle tourne), galerie chargée mais des
    //    unités de J valant plus que la retenue près d'elle ; J ouvre deux fois. Une seule ligne « retenue » par
    //    ouverture (avant : une par réflexion tant que le contre-tir restait possible), et aucun contre-tir.
    {
      scene();
      const gJ = poserGalerie('J'), gI = poserGalerie('I');
      niveau('I', 'difficile', true);
      pas(1);
      const R = reglagesGalerieIA('I');
      for(let k = 0; k < 40 && valeurEnnemiePres('I', gI.x, gI.y, R.retenueRayon) <= R.retenueValeur; k++)
        unite('conscrit', 'J', gI.x + 120*Math.cos(k), gI.y + 120*Math.sin(k));
      const valeur = valeurEnnemiePres('I', gI.x, gI.y, R.retenueRayon), lignes = [];
      for(let n = 0; n < 2; n++){
        gI.gal.stock = gI.def.galerie.lanceurs; gI.gal.fab = 0; gJ.gal.stock = 1; gJ.gal.fab = 0;
        const avant = journalIA('I').length, ok = executerOrdre('J', {type:'tirGalerie', id:gJ.id, x:LARG/2, y:HAUT/2}).ok, t0 = temps;
        while(temps - t0 < 4) miseAJour(DT);
        const J = journalIA('I').slice(avant);
        lignes.push({ordreJ:ok, retenues:J.filter(l => l.quoi === 'retenue' && l.cibleId === gJ.id).length, contreTirs:J.filter(l => l.quoi === 'contreTir').length});
        while(gJ.galT !== null) miseAJour(DT);
      }
      V('journal : une retenue de contre-tir notée une seule fois par ouverture adverse (deux ouvertures, deux lignes)',
        valeur > R.retenueValeur && lignes.every(l => l.ordreJ && l.retenues === 1 && l.contreTirs === 0), {valeurPres:valeur, ouvertures:lignes});
    }

    // 6. Esquive (§ 9.5) : un conscrit de I au point de rassemblement de son ordinateur (rien d'autre ne le
    //    déplace) ; J tire dessus. Difficile : il reçoit l'ordre de sortir du cercle et n'est pas touché.
    //    Normale : il ne bouge pas et il est touché.
    {
      const essai = n => {
        scene();
        const gJ = poserGalerie('J');
        niveau('I', n, true);
        const c = qg('I'), dx = LARG/2 - c.x, dy = HAUT/2 - c.y, d = Math.hypot(dx, dy) || 1;
        const p = pointLibre(c.x + dx/d*280, c.y + dy/d*280), u = unite('conscrit', 'I', p.x, p.y);
        pas(1);
        gJ.gal.stock = 1; gJ.gal.fab = 0;
        ecouter();
        executerOrdre('J', {type:'tirGalerie', id:gJ.id, x:u.x, y:u.y});
        const t0 = temps; let esquiveT = null;
        // (Impact + 1,5 s : 14,5 s avec l'ancien cycle de 16 s.)
        while(temps - t0 < CYCLE_GALERIE.departs[0] + CYCLE_GALERIE.vol + 1.5){ miseAJour(DT); if(esquiveT === null && u.ultraEsquive) esquiveT = r2(temps - t0); }
        const r = {niveau:n, esquive:esquiveT, touche:Math.round(subi(u, parGalerie)), mort:u.mort};
        journal = null;
        return r;
      };
      const dif = essai('difficile'), nor = essai('normal');
      V('esquive : Difficile sort ses unités du cercle annoncé d’un missile de galerie (Normale non)',
        dif.esquive !== null && dif.esquive >= CYCLE_GALERIE.departs[0] && dif.touche === 0 && !dif.mort && nor.esquive === null && nor.touche > 0, {difficile:dif, normale:nor});
    }
  }

  // ----------------------------------------------------------------- parties (lot 2, 19 novembre 2026)
  // Cahier § 9.7 : parties d'ordinateurs de 900 s, option cochée, où personne ne pose de galerie à leur place.
  // Graines choisies le 19 novembre 2026 parmi les premières essayées, pour que chaque partie montre ce qu'elle
  // doit montrer (sujets : le ou les camps qui doivent bâtir, fabriquer et tirer ; riposte : la riposte attendue).
  // Ultra gagne souvent contre Difficile avant que sa galerie ait tiré : sur 12 graines essayées (1 à 6, Ultra
  // Karsk puis Ultra Halden), seule la graine 6, Ultra Halden, le voit tirer ; Difficile n'y bâtit pas de galerie.
  // Graine 43 : la partie de l'étape 1 où les deux camps Difficile bâtissent ; on y voit un contre-tir.
  // Graines rechoisies le 19 novembre 2026 (lot 3 : l'ordinateur épargne désormais peu à peu pour sa galerie, les
  // parties ne se déroulent plus pareil), sans rien changer à ce que prouvent les verdicts. Les anciennes ne
  // montraient plus : graine 2, la riposte par pouvoir de Normale ; graine 6, le tir d'Ultra (partie finie à
  // 727 s, missile pas encore prêt) ; graine 43, le contre-tir. Premières graines qui montrent tout, parmi 1 à 20
  // (1 à 15 pour Ultra) : 13 (graines 13, 15, 16, 18, 19 conviennent), 11 (seule), 13 (13 et 14).
  // Rechoisies de nouveau à l'étape 2 (19 novembre 2026) : les parties partent désormais de prochainId = 1
  // (partieRejouable, voir partieSerieGaleries : avant, elles dépendaient de ce qui avait tourné avant dans la page),
  // et l'emplacement de la galerie est tiré au hasard (défaut 5). Graine 13 de la première partie : J bâtit et
  // fabrique mais ne tire pas, aucune riposte ; graine 13 de la troisième : seul I bâtit. Premières graines qui
  // montrent tout : 5 (parmi 1 à 5), 11 (inchangée), 33 (parmi 1 à 35, seule ; Difficile Halden bâtit rarement).
  // Rechoisies encore en fin d'étape 2 (19 novembre 2026) : la case de la galerie est désormais tirée parmi les quatre
  // plus proches du point visé (PLACE_GALERIE.choix), ce qui change la suite des parties. Graine 5 : J bâtit et
  // fabrique mais ne tire plus (partie finie à 620 s), aucune riposte ; graine 33 : aucun contre-tir. Mêmes critères
  // que les verdicts ci-dessous (hors temps de calcul) : 2 et 6 conviennent parmi 1 à 14 ; 25 seule parmi 1 à 30.
  function essaisParties(){
    const parties = [
      {nom:'Difficile (J, Karsk) contre Normale (I, Halden)', graine:2, sujets:['J'], riposte:'ripostePouvoir',
       liste:[{id:'J', faction:'karsk', equipe:'A', niveau:'difficile'}, {id:'I', faction:'halden', equipe:'B', niveau:'normal'}]},
      {nom:'Ultra (J, Halden) contre Difficile (I, Karsk)', graine:11, sujets:['J'], riposte:null,
       liste:[{id:'J', faction:'halden', equipe:'A', niveau:'ultra'}, {id:'I', faction:'karsk', equipe:'B', niveau:'difficile'}]},
      {nom:'Difficile (J, Halden) contre Difficile (I, Karsk)', graine:24, sujets:['J', 'I'], riposte:'contreTir',
       liste:[{id:'J', faction:'halden', equipe:'A', niveau:'difficile'}, {id:'I', faction:'karsk', equipe:'B', niveau:'difficile'}]},
    ];
    // Défense antimissile. Étape 4 (19 novembre 2026) : l'ordinateur bâtissait sa Batterie Parasol avant sa propre
    // galerie, et aucune graine ne montrait plus les deux galeries et un contre-tir ; cette 3e partie se jouait donc
    // sans la défense de l'ordinateur (sansDefenseIA). Correction du 20 novembre 2026 : la galerie passe avant la
    // défense (sauf tir déjà subi), et la partie se joue de nouveau AVEC la défense. Graine 24 (au lieu de 25,
    // qui ne montre plus de tir) : les deux galeries, des tirs des deux côtés, un contre-tir, et chez chacun une
    // batterie et deux radars. sansDefense reste possible dans la liste, pour mesurer.
    const DUREE = 900;
    for(const P of parties){
      if(typeof numero === 'number' && parties.indexOf(P) !== numero) continue;
      const t0 = performance.now();
      const r = P.sansDefense ? sansDefenseIA(() => partieGaleriesSurveillee(P.liste, DUREE, P.graine)) : partieGaleriesSurveillee(P.liste, DUREE, P.graine);
      const calcul = Math.round(performance.now() - t0);
      // Même partie, option décochée : temps de calcul par pas (comparaison seulement).
      optionGaleries = false;
      let sans;
      try { sans = avecGraine(P.graine, () => partieOrdinateurs(P.liste, DUREE)); } finally { optionGaleries = true; }
      const nom = P.nom + ' (graine ' + P.graine + ', ' + DUREE + ' s' + (P.sansDefense ? ', sans la défense antimissile de l’ordinateur' : '') + ')';
      const bilan = P.sujets.map(id => { const g = r.galeries[id]; return {camp:id, chantier:g.chantier, commandes:g.commandes.length, tirs:g.tirsTotal, contreTirs:g.contreTirs, etat:g.etat}; });
      V('partie ' + nom + ' : ' + P.sujets.join(' et ') + (P.sujets.length > 1 ? ' bâtissent leur galerie, fabriquent et tirent' : ' bâtit sa galerie, fabrique et tire') + ' au moins une fois',
        !r.erreur && bilan.every(b => b.chantier != null && b.commandes >= 1 && b.tirs >= 1), {bilan, fin:r.temps + ' s, ' + r.issue});
      V('partie ' + nom + ' : jamais une galerie fermée visée ni touchée ; chaque riposte arrive avant la fermeture de sa cible',
        !r.erreur && r.fautes.length === 0 && r.arrivees.every(a => a.ok === true), {fautes:r.fautes, arrivees:r.arrivees});
      const manquees = r.occasions.filter(o => (o.contre && !o.contreFait && !o.retenue) || (o.pouvoir && !o.pouvoirFait));
      const vues = Object.values(r.ripostes).flat();
      V('partie ' + nom + ' : riposte à chaque occasion (contre-tir ou petit pouvoir prêts à l’ouverture adverse)' + (P.riposte ? ', ' + P.riposte + ' vu' : ''),
        !r.erreur && manquees.length === 0 && (!P.riposte || vues.some(l => l.includes(P.riposte))),
        {occasions:r.occasions.map(o => ({t:r1(o.t), camp:o.camp, niveau:o.niveau, contrePossible:o.contre, contreFait:o.contreFait, retenue:o.retenue, pouvoirPret:o.pouvoir, pouvoirFait:o.pouvoirFait})), ripostes:r.ripostes});
      const camps0 = Object.keys(r.triche);
      V('partie ' + nom + ' : aucune triche (écart inexpliqué 0, aucune unité sans commande, réserves jamais négatives), aucune erreur',
        !r.erreur && camps0.every(id => /^0 \/ 0 \//.test(r.triche[id]) && r.reservesMin[id] >= 0), {triche:r.triche, reservesMin:r.reservesMin, erreur:r.erreur});
      // Mesure (volet du navigateur masqué : indicatif) : au plus deux fois le temps par pas option décochée.
      V('partie ' + nom + ' : temps de calcul par pas, option cochée contre décochée (au plus le double + 0,05 ms)',
        r.msParPas <= 2*sans.msParPas + 0.05, {cochee:r.msParPas + ' ms (partie finie à ' + r.temps + ' s)', decochee:sans.msParPas + ' ms (partie finie à ' + sans.temps + ' s)',
          calculPartieCochee:calcul + ' ms', resume:r.resume});
    }
  }

  // ----------------------------------------------------------------- ordinateurs
  // Parties d'ordinateurs (ordinaire et Ultra) où chaque camp a sa galerie, qui tire toutes les 40 s sur un
  // bâtiment adverse (stock rempli d'office). À chaque pas : aucune unité hostile ne garde pour cible ni pour
  // ordre une galerie fermée depuis au moins un pas, une galerie fermée ne perd aucun PV, et les fonctions de
  // cible de l'ordinateur (cibleFrappe, cibleVague, choisirObjectifUltra, cibleHarcelement) ne renvoient jamais
  // une galerie fermée. On compte aussi les fois où une galerie OUVERTE a été visée (l'essai voit bien quelque chose).
  function essaisOrdinateur(){
    const parties = [
      {nom:'difficile (J, Halden) contre normale (I, Karsk)', liste:[{id:'J', faction:'halden', equipe:'A', niveau:'difficile'}, {id:'I', faction:'karsk', equipe:'B', niveau:'normal'}], duree:600},
      {nom:'Ultra (J, Karsk) contre Ultra (I, Halden)', liste:[{id:'J', faction:'karsk', equipe:'A', niveau:'ultra'}, {id:'I', faction:'halden', equipe:'B', niveau:'ultra'}], duree:600},
      {nom:'Ultra (J, Halden) contre difficile (I, Karsk)', liste:[{id:'J', faction:'halden', equipe:'A', niveau:'ultra'}, {id:'I', faction:'karsk', equipe:'B', niveau:'difficile'}], duree:600},
    ];
    const fonctions = ['cibleFrappe', 'cibleVague', 'choisirObjectifUltra', 'cibleHarcelement'];
    const origIA = Object.fromEntries(fonctions.map(f => [f, window[f]]));
    const visee = r => r && (estGalerie(r) ? r : r.b && estGalerie(r.b) ? r.b : r.e && estGalerie(r.e) ? r.e : r.cible && estGalerie(r.cible) ? r.cible : null);
    for(const P of parties){
      if(typeof numero === 'number' && parties.indexOf(P) !== numero) continue;
      reinitialiserPartie();
      demarrer(P.liste[0].faction, P.liste.map(k => ({id:k.id, faction:k.faction, equipe:k.equipe, ia:k.id !== 'J', niveau:k.id !== 'J' ? k.niveau : undefined})));
      confierAOrdinateur('J', P.liste[0].niveau);
      const gals = ['J', 'I'].map(poserGalerie).filter(Boolean);
      const B = {fonctionsFermee:0, appelsFonctions:0, viseesFermee:0, ordresFermee:0, degatsFermee:0, viseesOuverte:0, degatsOuverte:0, tirs:0, erreur:null, exemples:[]};
      for(const f of fonctions) window[f] = function(){
        const r = origIA[f].apply(this, arguments); B.appelsFonctions++;
        const g = visee(r); if(g && galerieFermee(g)){ B.fonctionsFermee++; if(B.exemples.length < 4) B.exemples.push(f + ' t=' + r1(temps)); }
        return r;
      };
      const etat = new Map(gals.map(g => [g, {fermee:galerieFermee(g), pv:g.pv}]));
      let prochainTir = 30;
      try {
        for(let k = 0; k < Math.round(P.duree/DT); k++){
          if(temps >= prochainTir){
            prochainTir += 40;
            for(const g of gals){
              if(g.mort || g.gal.t0 !== null) continue;
              const cible = ents.find(e => e.est === 'batiment' && !e.mort && hostile(g.camp, e.camp) && !estGalerie(e));
              if(!cible) continue;
              g.gal.stock = g.def.galerie.lanceurs;
              if(executerOrdre(g.camp, {type:'tirGalerie', id:g.id, x:cible.x, y:cible.y}).ok) B.tirs++;
            }
          }
          try { miseAJour(DT); } catch(e){ B.erreur = 't=' + temps.toFixed(1) + ' ' + e.message; break; }
          for(const g of gals){
            const s = etat.get(g), f = galerieFermee(g);
            if(!g.mort){
              for(const e of ents){
                if(e.mort || !hostile(e.camp, g.camp)) continue;
                const vise = e.cible === g, ordre = !!(e.ordre && (e.ordre.cible === g || e.ordre.bat === g));
                if(f && s.fermee){ if(vise) B.viseesFermee++; if(ordre) B.ordresFermee++; if((vise || ordre) && B.exemples.length < 4) B.exemples.push(e.type + ' ' + e.camp + ' t=' + r1(temps)); }
                else if(!f && vise) B.viseesOuverte++;
              }
              if(g.pv < s.pv){ if(f && s.fermee) B.degatsFermee += s.pv - g.pv; else B.degatsOuverte += s.pv - g.pv; }
            }
            s.fermee = f; s.pv = g.pv;
          }
          if(partieFinie) break;
        }
      } finally { Object.assign(window, origIA); }
      V('ordinateur ' + P.nom + ' : jamais de galerie fermée visée, ordonnée ni touchée', !B.erreur && B.fonctionsFermee === 0 && B.viseesFermee === 0 && B.ordresFermee === 0
        && B.degatsFermee === 0 && B.tirs > 0, Object.assign({temps:Math.round(temps), galeries:gals.map(g => g.type + (g.mort ? ' (détruite)' : ''))}, B, {degatsOuverte:Math.round(B.degatsOuverte)}));
    }
  }
}
window.testerGaleries = testerGaleries;

// ---------------------------------------------------------------------
//  Défense antimissile, lot A (19 novembre 2026, cahier § 11.4 et 11.7) : parties d'ordinateurs mesurées, séries
//  « avec ou sans la défense de l'ordinateur », et essais automatiques des règles (testerDefense). Outils de
//  mesure seulement : rien ici ne change le comportement des outils plus haut.
// ---------------------------------------------------------------------
// L'ordinateur sans sa défense antimissile, le temps de fn (IA_DEFENSE vidé puis remis) : pour mesurer ce que
// l'ajout change, galeries cochées dans les deux cas.
function sansDefenseIA(fn){
  const copie = Object.assign({}, IA_DEFENSE);
  for(const k of Object.keys(IA_DEFENSE)) delete IA_DEFENSE[k];
  try { return fn(); } finally { Object.assign(IA_DEFENSE, copie); }
}
window.sansDefenseIA = sansDefenseIA;
// Une partie d'ordinateurs, option cochée, rejouable (graine et prochainId fixés), avec relevé par camp : galerie
// (chantier, tirs), défense (chantiers datés de la batterie et des radars, munitions commandées, intercepteurs tirés
// et réussis), triche (écart inexpliqué / unités sans commande / réserves finales), réserves minimales ; et les
// fautes : une batterie posée par un ordinateur avant qu'aucune galerie hostile n'ait existé (il ne peut pas le
// savoir), une munition commandée au-delà du stock visé, une défense chez Facile.
// opts : {sansDefense:true} (l'ordinateur ne bâtit pas de défense). Ex. : partieDefense('DH-DK', 25, 900).
function partieDefense(nom, graine, duree, opts){
  opts = opts || {};
  const liste = typeof nom === 'string' ? AFFRONTEMENTS_GALERIES[nom] : nom;
  const eff = window.effet, cb = window.construireBatiment, mj = window.miseAJour, cm = window.commanderMunition;
  // (22 novembre 2026, lot B : Zénith, missiles lourds tirés et intercepteurs de la Zénith comptés à part.)
  const S = {inter:{}, missiles:{}, lourds:{}, defense:{}, munitions:{}, vu:{}, resMin:{}, fautes:[]};
  const faute = t => { if(S.fautes.length < 10) S.fautes.push('t=' + Math.round(temps) + ' ' + t); };
  const camp = id => S.defense[id] || (S.defense[id] = {parasol:[], radar:[], zenith:[]});
  window.effet = function(type, p){
    if(type === 'intercepteur'){ const k = S.inter[p.camp] || (S.inter[p.camp] = {tires:0, reussis:0, zenith:0}); k.tires++; if(p.reussi) k.reussis++; if(p.lourd) k.zenith++; }
    if(type === 'missile' && p.galerie) S.missiles[p.camp] = (S.missiles[p.camp] || 0) + 1;
    if(type === 'missile' && p.galerie && p.lourd) S.lourds[p.camp] = (S.lourds[p.camp] || 0) + 1;
    return eff.apply(this, arguments);
  };
  window.construireBatiment = function(id, type){
    const b = cb.apply(this, arguments);
    if(b && BATIMENTS[type].galerie) for(const v of campsEnJeu()) if(hostile(id, v)) S.vu[v] = true;
    if(b && BATIMENTS[type].defense){
      camp(id)[type].push(Math.round(temps));
      if(type === 'parasol' && !S.vu[id]) faute(id + ' bâtit une batterie sans avoir vu de galerie hostile');
      if(niveauIA(id) === 'facile') faute(id + ' (Facile) bâtit ' + type);
      if(type === 'zenith' && niveauIA(id) === 'normal') faute(id + ' (Normale) bâtit une Zénith');
    }
    return b;
  };
  window.commanderMunition = function(b){
    const avant = b && b.para ? b.para.stock + b.para.fab : 0, R = b && reglagesDefenseIA(b.camp);
    const ok = cm.apply(this, arguments);
    const vise = R && (estZenith(b) ? R.stockViseZenith : R.stockVise);
    if(ok){ S.munitions[b.camp] = (S.munitions[b.camp] || 0) + 1; if(R && avant >= vise) faute(b.camp + ' commande une munition au-delà du stock visé'); }
    return ok;
  };
  window.miseAJour = function(){
    const r = mj.apply(this, arguments);
    for(const id of campsEnJeu()){ const v = camps[id].reserves; if(!(id in S.resMin) || v < S.resMin[id]) S.resMin[id] = v; }
    return r;
  };
  let r, vainqueur;
  try {
    const jouer = () => partieRejouable(() => avecGraine(graine, () => partieGaleries(liste, duree || 900)));
    r = opts.sansDefense ? sansDefenseIA(jouer) : jouer();
    vainqueur = vainqueurSerie(r);
  } finally { window.effet = eff; window.construireBatiment = cb; window.miseAJour = mj; window.commanderMunition = cm; }
  const campsR = {};
  for(const id of Object.keys(r.galeries)){
    const g = r.galeries[id], d = S.defense[id] || {parasol:[], radar:[], zenith:[]};
    const J = (etatsIA[id] && etatsIA[id].galerie) ? etatsIA[id].galerie.journal : [];
    campsR[id] = {niveau:g.niveau, faction:g.faction, galerie:g.chantier == null ? null : g.chantier, tirs:g.tirs.length,
      parasol:d.parasol, radars:d.radar, zenith:d.zenith, munitions:S.munitions[id] || 0, intercepteurs:S.inter[id] || {tires:0, reussis:0, zenith:0},
      missilesTires:S.missiles[id] || 0, lourdsTires:S.lourds[id] || 0, lourdsCommandes:J.filter(l => l.quoi === 'commandeLourd').length,
      triche:r.triche[id], resMin:Math.round(S.resMin[id])};
  }
  return {nom:typeof nom === 'string' ? nom : 'liste', graine, duree:duree || 900, sansDefense:!!opts.sansDefense, fin:r.temps, vainqueur,
    erreur:r.erreur, camps:campsR, fautes:S.fautes};
}
window.partieDefense = partieDefense;
// Ligne courte d'une partie de partieDefense (lecture rapide).
function ligneDefense(p){
  return p.nom + ' g' + p.graine + (p.sansDefense ? ' (sans défense)' : '') + ' | ' + p.fin + ' s ' + (p.vainqueur || '—') + (p.erreur ? ' ERREUR ' + p.erreur : '') + ' | ' +
    Object.entries(p.camps).map(([id, c]) => id + ' ' + c.niveau.slice(0, 4) + ' ' + c.faction.slice(0, 1).toUpperCase() + ' gal ' + (c.galerie == null ? '—' : c.galerie) +
      ' tirs ' + c.tirs + ' para ' + (c.parasol.join('/') || '—') + ' rad ' + c.radars.length + ' mun ' + c.munitions + ' int ' + c.intercepteurs.reussis + '/' + c.intercepteurs.tires +
      ' lourds ' + (c.lourdsCommandes || 0) + 'c/' + (c.lourdsTires || 0) + 't zen ' + ((c.zenith || []).join('/') || '—') + ' intZ ' + ((c.intercepteurs || {}).zenith || 0)).join(' ; ') +
    (p.fautes.length ? ' | FAUTES ' + p.fautes.join(' ; ') : '');
}
window.ligneDefense = ligneDefense;
// Série « la défense affaiblit-elle l'ordinateur ? » : pour chaque affrontement et chaque graine, trois parties de
// même graine : option décochée (reprise de SANS_GALERIES si elle a déjà été jouée), galeries cochées sans la
// défense de l'ordinateur, puis avec. Par morceaux synchrones (une partie par travail), comme
// preparerSeriesGaleries : preparerSerieDefense('d', ['DH-NK', 'DH-DK', 'UH-DK'], [1,2,3,4,5], 900), puis
// avancerSerieDefense('d', 30000) jusqu'à reste 0 ; RESULTATS.d.bilan.
function preparerSerieDefense(cle, noms, graines, duree){
  const travaux = [];
  for(const n of noms) for(const g of graines) for(const v of ['decochee', 'sansDefense', 'avecDefense']) travaux.push([n, g, v]);
  RESULTATS[cle] = {etat:'en cours', duree:duree || 900, travaux, faits:0, total:travaux.length, parties:{}, lignes:[], bilan:null};
  return travaux.length + ' parties à jouer';
}
window.preparerSerieDefense = preparerSerieDefense;
function avancerSerieDefense(cle, limite){
  const R = RESULTATS[cle], t0 = performance.now();
  while(R.travaux.length && performance.now() - t0 < (limite || 30000)){
    const [n, g, v] = R.travaux[0], k = n + ':' + g, P = R.parties[k] || (R.parties[k] = {nom:n, graine:g});
    if(v === 'decochee'){
      const c = n + ':' + g + ':' + R.duree;
      if(!SANS_GALERIES[c]){
        const avant = optionGaleries; optionGaleries = false;
        try { const r = partieRejouable(() => avecGraine(g, () => partieOrdinateurs(AFFRONTEMENTS_GALERIES[n], R.duree))); SANS_GALERIES[c] = {fin:r.temps, vainqueur:vainqueurSerie(r), erreur:r.erreur}; }
        finally { optionGaleries = avant; }
      }
      P.decochee = SANS_GALERIES[c];
    } else {
      P[v] = partieDefense(n, g, R.duree, {sansDefense:v === 'sansDefense'});
      R.lignes.push(ligneDefense(P[v]));
    }
    R.travaux.shift(); R.faits++;
  }
  if(!R.travaux.length){ R.bilan = bilanDefense(Object.values(R.parties), R.duree); R.etat = 'fini'; }
  return {reste:R.travaux.length, faits:R.faits};
}
window.avancerSerieDefense = avancerSerieDefense;
// Bilan d'une série : pour chaque variante cochée (sans, avec la défense de l'ordinateur), parmi les parties terminées
// option décochée, part encore terminée, part au même vainqueur, durée médiane (non terminée : durée maximale) ; et,
// directement entre « sans défense » et « avec » : même vainqueur, durées médianes ; puis l'usage de la défense
// (camps qui bâtissent la batterie, radars, munitions, intercepteurs tirés et réussis) et les fautes.
function bilanDefense(parties, duree){
  duree = duree || 900;
  parties = parties.filter(p => p.decochee && p.sansDefense && p.avecDefense);
  const base = parties.filter(p => p.decochee.vainqueur), fin = p => p.vainqueur ? p.fin : duree;
  const variante = v => {
    const termine = base.filter(p => p[v].vainqueur).length, meme = base.filter(p => p[v].vainqueur === p.decochee.vainqueur).length;
    return {encoreTermines:termine + ' / ' + base.length, memeVainqueur:meme + ' / ' + base.length, mediane:medianeSerie(base.map(p => fin(p[v])))};
  };
  const ab = {memeVainqueur:parties.filter(p => p.sansDefense.vainqueur === p.avecDefense.vainqueur).length + ' / ' + parties.length,
    medianeSans:medianeSerie(parties.map(p => fin(p.sansDefense))), medianeAvec:medianeSerie(parties.map(p => fin(p.avecDefense))),
    terminesSans:parties.filter(p => p.sansDefense.vainqueur).length, terminesAvec:parties.filter(p => p.avecDefense.vainqueur).length};
  const usage = {campsMenaces:0, batteries:0, radars:0, munitions:0, intercepteurs:0, abattus:0, missilesTires:0};
  const fautes = [];
  for(const p of parties){
    const A = p.avecDefense;
    if(A.erreur || p.sansDefense.erreur || p.decochee.erreur) fautes.push(p.nom + ' g' + p.graine + ' erreur ' + (A.erreur || p.sansDefense.erreur || p.decochee.erreur));
    for(const f of A.fautes) fautes.push(p.nom + ' g' + p.graine + ' ' + f);
    for(const [id, c] of Object.entries(A.camps)){
      if(!/^0 \/ 0 \//.test(c.triche) || c.resMin < 0) fautes.push(p.nom + ' g' + p.graine + ' ' + id + ' triche ' + c.triche + ', réserves min ' + c.resMin);
      usage.missilesTires += c.missilesTires;
      const menace = Object.entries(A.camps).some(([k, d]) => k !== id && hostile(id, k) && d.galerie != null);
      if(menace && c.niveau !== 'facile') usage.campsMenaces++;
      if(c.parasol.length) usage.batteries++;
      usage.radars += c.radars.length; usage.munitions += c.munitions; usage.intercepteurs += c.intercepteurs.tires; usage.abattus += c.intercepteurs.reussis;
    }
  }
  return {parties:parties.length, terminesDecochee:base.length, galeriesSansDefense:variante('sansDefense'), galeriesAvecDefense:variante('avecDefense'),
    sansContreAvec:ab, usage, fautes};
}
window.bilanDefense = bilanDefense;

// Essais automatiques des règles de la défense antimissile (cahier § 11.7). À lancer depuis front-de-sel.html?verif :
//   avecGraine(7, () => testerDefense())   → règles (construction … option décochée) et ordinateur en scène courte
//   testerDefense('parties', 0)            → partie d'ordinateurs n° 0, 1 ou 2 de 900 s, graine fixée par partie
//                                            (sans numéro : les trois ; tache('d', () => testerDefense('parties')))
// Renvoie une liste de verdicts {nom, ok, detail}. L'option est cochée pendant l'essai puis remise dans son état
// d'avant ; chaque scène repart d'une partie neuve.
function testerDefense(quoi, numero){
  if(MISSION) return [{nom:'page', ok:false, detail:'testerDefense se lance depuis la page d’escarmouche (?verif), pas depuis une mission'}];
  window.enregistrerVictoire = () => {};
  const verdicts = [];
  const V = (nom, ok, detail) => { verdicts.push({nom, ok:!!ok, detail:typeof detail === 'string' ? detail : JSON.stringify(detail)}); };
  const DT = 0.05, EPS = 0.11;
  const pas = s => { for(let k = 0; k < Math.round(s/DT); k++) miseAJour(DT); };
  const jusqua = (cond, max) => { const t0 = temps; while(temps - t0 < max){ miseAJour(DT); if(cond()) return temps - t0; } return null; };
  const r1 = v => Math.round(v*10)/10, r2 = v => Math.round(v*100)/100;
  const qg = id => ents.find(e => e.camp === id && e.type === 'qg' && !e.mort);
  // Scène : J Halden et K Halden alliés (équipe A), I Karsk (équipe B) ; ordinateurs arrêtés, seuls les QG restent.
  const scene = () => {
    reinitialiserPartie();
    demarrer('halden', configTest('halden', '2c1'));
    tableRase();
    for(const id of campsEnJeu()){ camps[id].reserves = 20000; camps[id].points = 0; camps[id].recharges = {}; }
  };
  const poser = (type, id, pres) => { const p = trouverEmplacement(type, pres || qg(id)); return p ? creerBatiment(type, id, p.c, p.r, true) : null; };
  const unite = (type, id, x, y) => { const p = pointLibre(x, y); return creerUnite(type, id, p.x, p.y); };
  const versCentre = (id, d) => { const q = qg(id), a = Math.atan2(HAUT/2 - q.y, LARG/2 - q.x); return pointLibre(q.x + Math.cos(a)*d, q.y + Math.sin(a)*d); };
  // Espions (remis en place à la fin) : effets créés (avec l'objet rendu), explosions de zone, messages par camp ;
  // chances forcées par camp (forcees[camp] = 0 ou 100) pour rendre l'issue certaine.
  const orig = {effet:window.effet, explosionZone:window.explosionZone, chancesInterception:window.chancesInterception};
  const ecouteurAvant = ecouteurNotifications;
  let journal = null, forcees = {};
  const ecouter = () => { journal = {effets:[], zones:[], messages:[], chances:[]}; };
  window.effet = function(type, p){ const f = orig.effet.apply(this, arguments); if(journal) journal.effets.push({type, t:temps, p, f}); return f; };
  window.explosionZone = function(x, y, r, deg, arme){ if(journal) journal.zones.push({t:temps, x, y, arme}); return orig.explosionZone.apply(this, arguments); };
  // (21 novembre 2026, lot B : chaque appel est noté dans journal.chances, avec le genre de batterie et la valeur vraie.)
  window.chancesInterception = function(camp, genre){
    const vrai = orig.chancesInterception.apply(this, arguments);
    if(journal && journal.chances) journal.chances.push({t:temps, camp, genre:genre || 'parasol', vrai});
    return camp in forcees ? forcees[camp] : vrai;
  };
  const optAvant = optionGaleries, reseauAvant = modeReseau, roleAvant = roleMonde;
  try {
    optionGaleries = true;
    ecouteurNotifications = (camp, texte) => { if(journal) journal.messages.push({camp, texte}); };
    if(quoi === 'parties') essaisParties();
    else if(quoi === 'lotB') essaisPartiesLotB();
    else { essaisRegles(); essaisCycles(); essaisOrdinateur(); essaisOption(); essaisLotB(); essaisOrdinateurLotB(); }
  } catch(err){
    V('exécution de l’essai', false, 'ERREUR t=' + (typeof temps === 'number' ? temps.toFixed(2) : '?') + ' ' + err.message + ' | ' + String(err.stack || '').split('\n').slice(1, 3).join(' | '));
  } finally {
    Object.assign(window, orig);
    ecouteurNotifications = ecouteurAvant;
    optionGaleries = optAvant; modeReseau = reseauAvant; roleMonde = roleAvant;
  }
  return verdicts;

  // ----------------------------------------------------------------- construction, limites, munitions, chances
  function essaisRegles(){
    // 1. Construction et limites, pour les deux factions.
    scene();
    for(const id of ['J', 'I']){
      const q = qg(id);
      // Un ouvrier par chantier (un ouvrier qui reçoit un nouvel ordre abandonne le chantier précédent).
      const ordre = (type, pres) => { const p = trouverEmplacement(type, pres || q), o = unite(faction(id).ouvrier, id, q.x, q.y + 110);
        return {type:'construire', bat:type, c:p.c, r:p.r, ouvrierIds:[o.id]}; };
      const liste = batimentsConstructibles(faction(id));
      const rSans = executerOrdre(id, ordre('parasol'));
      V('construction ' + id + ' : batterie et radar dans la liste ; sans usine → refus', liste.includes('parasol') && liste.includes('radar') && !rSans.ok && /Nécessite/.test(rSans.motif || ''), {motif:rSans.motif});
      poser('usine', id, {x:q.x, y:q.y - 220});
      const r0 = camps[id].reserves, rOk = executerOrdre(id, ordre('parasol')), b = rOk.ok ? entiteParId(rOk.id) : null;
      V('construction ' + id + ' : batterie acceptée avec usine, 600 payés', rOk.ok && b && b.enCours && r0 - camps[id].reserves === 600 && b.para && b.para.stock === 0 && b.para.fab === 0,
        {ok:rOk.ok, motif:rOk.motif, paye:r0 - camps[id].reserves});
      const rDeux = executerOrdre(id, ordre('parasol', {x:q.x + 300, y:q.y + 250}));
      V('construction ' + id + ' : seconde batterie pendant le chantier → refus', !rDeux.ok && rDeux.motif === MOTIFS_LIMITE_DEFENSE.parasol, {motif:rDeux.motif});
      const radars = [], r1r = camps[id].reserves;
      for(const [dx, dy] of [[-260, 0], [260, 0], [0, 260], [0, -400]]){
        const r = executerOrdre(id, ordre('radar', {x:q.x + dx, y:q.y + dy})); radars.push(r.ok ? 'accepté' : r.motif);
      }
      V('construction ' + id + ' : trois radars acceptés (250 pièce), le quatrième refusé', radars.slice(0, 3).every(x => x === 'accepté') && radars[3] === MOTIFS_LIMITE_DEFENSE.radar && r1r - camps[id].reserves === 750,
        {radars, paye:r1r - camps[id].reserves});
      const fini = jusqua(() => !ents.some(e => e.camp === id && e.def.defense && e.enCours && !e.mort), 400);
      const rTrois = executerOrdre(id, ordre('parasol', {x:q.x - 300, y:q.y + 250}));
      V('construction ' + id + ' : chantiers terminés (900 et 350 PV), seconde batterie toujours refusée', fini !== null && Math.abs(b.pv - 900) < 0.5 && !rTrois.ok && rTrois.motif === MOTIFS_LIMITE_DEFENSE.parasol
        && ents.filter(e => e.camp === id && estRadar(e) && !e.mort).every(e => Math.abs(e.pv - 350) < 0.5), {fini:fini === null ? 'non' : r1(fini), motif:rTrois.motif});
    }

    // 2. Munitions : prix, plafond de 4, une à la fois en 30 s, réserves, chantier.
    scene();
    {
      const b = poser('parasol', 'J'), D = b.def.defense, ordre = () => executerOrdre('J', {type:'fabriquerMunition', id:b.id});
      const r0 = camps.J.reserves, a = ordre();
      V('munitions : 120 payés à l’ordre, fabrication 30 s', a.ok && r0 - camps.J.reserves === 120 && b.para.fab === 1 && b.para.fabT === 30, {paye:r0 - camps.J.reserves, fab:b.para.fab, fabT:b.para.fabT});
      const l = [ordre(), ordre(), ordre(), ordre()];
      V('munitions : quatre au plus, prêtes ou en fabrication', l[0].ok && l[1].ok && l[2].ok && !l[3].ok && l[3].motif === MOTIF_MUNITIONS_PLEINES && b.para.fab === 4, {fab:b.para.fab, motif:l[3].motif});
      const prets = [], t0 = temps;
      for(let k = 0; k < Math.round(125/DT); k++){ miseAJour(DT); while(prets.length < b.para.stock) prets.push(r1(temps - t0)); }
      V('munitions : une à la fois, prêtes à 30, 60, 90 et 120 s', prets.length === 4 && [30, 60, 90, 120].every((v, i) => Math.abs(prets[i] - v) <= EPS), {prets});
      camps.J.reserves = 100; b.para.stock = 0;
      const rr = ordre();
      V('munitions : réserves insuffisantes → refus, rien de prélevé', !rr.ok && rr.code === 'reserves' && camps.J.reserves === 100 && b.para.fab === 0, {motif:rr.motif, code:rr.code});
      camps.J.reserves = 20000;
      const p = trouverEmplacement('parasol', qg('K')), bk = creerBatiment('parasol', 'K', p.c, p.r, false);
      const rc = executerOrdre('K', {type:'fabriquerMunition', id:bk.id}), rAutre = executerOrdre('I', {type:'fabriquerMunition', id:b.id});
      V('munitions : refus pour une batterie en chantier et pour la batterie d’un autre camp', !rc.ok && !rAutre.ok && b.para.fab === 0, {chantier:rc.motif, autreCamp:rAutre.motif});
    }

    // 3. Chances : 25, 42, 58 et 75 % selon les radars (fonction pure), puis 2 000 tirages à graine fixe par palier.
    {
      const attendu = [25, 25 + 50/3, 25 + 100/3, 75];
      V('chances : 25, 41,7, 58,3, 75 % selon 0 à 3 radars, jamais plus de 75', [0, 1, 2, 3].every(n => Math.abs(chancesDepuisRadars(n) - attendu[n]) < 1e-9) && chancesDepuisRadars(5) === 75,
        [0, 1, 2, 3, 5].map(chancesDepuisRadars).map(r2));
      const mesures = [];
      for(let n = 0; n <= 3; n++){
        scene();
        const b = poser('parasol', 'J'), gI = poser('terrier', 'I');
        for(let k = 0; k < n; k++) poser('radar', 'J', {x:qg('J').x + (k - 1)*240, y:qg('J').y + 260});
        gI.gal.t0 = temps; gI.gal.n = 1; gI.gal.tires = 0;
        proposerInterceptions(gI);
        repondreInterception('J', true);
        const tir = chancesInterception('J');
        let abattus = 0;
        avecGraine(1000 + n, () => { for(let k = 0; k < 2000; k++){ b.para.stock = 1; if(tenterInterceptions(gI, b.x, b.y, {}, {}, DT)) abattus++; } });
        mesures.push({radars:n, attendu:r1(attendu[n]), chancesDuCamp:r1(tir), mesure:r1(abattus/20)});
      }
      V('chances : 2 000 tirages par palier (0 à 3 radars) à ±3 points', mesures.every(m => Math.abs(m.mesure - m.attendu) <= 3 && Math.abs(m.chancesDuCamp - m.attendu) < 0.1), mesures);
      // Radars qui ne comptent pas : en chantier, détruit, ou d'un allié.
      scene();
      poser('parasol', 'J');
      const ra = poser('radar', 'J', {x:qg('J').x - 260, y:qg('J').y}), rb = poser('radar', 'J', {x:qg('J').x + 260, y:qg('J').y});
      const pc = trouverEmplacement('radar', {x:qg('J').x, y:qg('J').y + 260}); creerBatiment('radar', 'J', pc.c, pc.r, false);
      poser('radar', 'K');
      const avant = chancesInterception('J');
      rb.mort = true;
      const apres = chancesInterception('J');
      V('chances : radars en chantier, détruits ou alliés non comptés', Math.abs(avant - (25 + 100/3)) < 1e-9 && Math.abs(apres - (25 + 50/3)) < 1e-9 && radarsActifs('J') === 1,
        {deuxFinisUnChantierUnAllie:r1(avant), apresUnDetruit:r1(apres), radarsActifs:radarsActifs('J')});
      void ra;
    }
  }

  // ----------------------------------------------------------------- cycles de tir complets
  // I (Karsk, Terrier) tire sur le QG de J ; J a sa batterie près de son QG. Relevés : proposition, réponses,
  // intercepteurs, impacts, issues lues par l'interface et messages, datés depuis l'ordre de tir.
  function essaisCycles(){
    const prepa = (stockJ, missiles) => {
      scene();
      const bJ = poser('parasol', 'J'), gI = poser('terrier', 'I');
      bJ.para.stock = stockJ; gI.gal.stock = missiles;
      return {bJ, gI, cible:qg('J')};
    };
    // Cycle : ordre de tir de I sur (x, y), réponse de J (undefined : aucune), 18,6 s de jeu ; pendant(t) appelée
    // à chaque pas.
    // 2 décembre 2026, lot allure : cycle de 19,5 s, départs à 10,5 et 11,1 s. Toutes les dates de cette série
    // (départs, rencontres, impacts, relevés, durée de jeu 17,6 → 18,6 s) glissent de +1 s, comme le départ. (Pas +2 s
    // pour la durée de jeu : un résultat reste lisible 6 s, DUREE_RESULTAT ; « réussie » lue en fin de jeu, 5,1 s après
    // la rencontre, aurait été effacée à 6,1 s. La galerie n'est pas encore refermée à la fin : aucun verdict ne le lit.)
    const cycle = (gI, x, y, reponse, pendant) => {
      ecouter();
      const ordre = executerOrdre('I', {type:'tirGalerie', id:gI.id, x, y}), t0 = temps;
      const p0 = propositionEnCours('J');
      const rep = reponse === undefined ? null : executerOrdre('J', {type:'repondreInterception', oui:reponse});
      const issues = [], A = {};
      for(let k = 0; k < Math.round(18.6/DT); k++){
        miseAJour(DT);
        const t = temps - t0;
        if(pendant) pendant(t, A);
        const r = resultatInterception('J'), is = r ? r.issue : null;
        if(!issues.length || issues[issues.length - 1][1] !== is) issues.push([r2(t), is]);
      }
      const rel = l => l.map(e => r2(e.t - t0));
      return {ordre, p0, rep, A, issues,
        impacts:rel(journal.zones.filter(z => z.arme === 'missileGalerie')),
        inter:journal.effets.filter(e => e.type === 'intercepteur').map(e => ({t:r2(e.t - t0), camp:e.p.camp, duree:e.p.duree, reussi:e.p.reussi})),
        missiles:journal.effets.filter(e => e.type === 'missile' && e.p.galerie).map(e => e.f),
        marqueurs:journal.effets.filter(e => e.type === 'marqueur' && e.p.pouvoir === 'galerie').map(e => e.f),
        msg:(camp, re) => journal.messages.filter(m => m.camp === camp && re.test(m.texte)).length};
    };
    const issueA = (c, t) => { let v = null; for(const [ti, is] of c.issues) if(ti <= t + 1e-6) v = is; return v; };

    // A. Réussite (chances forcées à 100 %).
    {
      const {bJ, gI, cible} = prepa(2, 1);
      forcees = {J:100};
      // (Le marqueur est relevé juste avant et juste après la rencontre : à la fin du cycle, il aurait expiré de toute façon.)
      const marqueur = () => { const m = journal.effets.find(e => e.type === 'marqueur' && e.p.pouvoir === 'galerie'); return m ? m.f.vie : null; };
      const pvQG = cible.pv, c = cycle(gI, cible.x, cible.y, true, (t, A) => {
        if(A.stock95 == null && t >= 10.6) A.stock95 = bJ.para.stock;
        if(A.vieAvant == null && t >= 13.3) A.vieAvant = marqueur();
        if(A.vieApres == null && t >= 13.7) A.vieApres = marqueur();
      });
      forcees = {};
      V('réussite : proposition à l’ordre de tir (sans réponse, 1 missile, 25 % sans radar), réponse acceptée',
        c.ordre.ok && c.p0 && c.p0.reponse === null && c.p0.n === 1 && c.p0.radars === 0 && orig.chancesInterception('J') === 25 && c.rep && c.rep.ok, {p0:c.p0, rep:c.rep});
      V('réussite : un intercepteur au départ (10,5 s, rencontre à 3 s), une munition dépensée, b.intT posé', c.inter.length === 1 && Math.abs(c.inter[0].t - 10.5) <= EPS && c.inter[0].duree === 3
        && c.inter[0].reussi === true && c.A.stock95 === 1 && bJ.para.stock === 1 && typeof bJ.intT === 'number', {inter:c.inter, stock:bJ.para.stock, intT:bJ.intT});
      V('réussite : missile abattu (abattuA = 3), aucun impact, QG intact, marqueur effacé', c.missiles.length === 1 && c.missiles[0].abattuA === 3 && c.impacts.length === 0
        && cible.pv === pvQG && c.marqueurs.length === 1 && c.A.vieAvant > 1 && c.A.vieApres <= 0,
        {abattuA:c.missiles.map(m => m.abattuA), impacts:c.impacts, marqueur:[c.A.vieAvant, c.A.vieApres].map(v => v == null ? v : r2(v))});
      V('réussite : issue « en vol » puis « réussie » à la rencontre (13,5 s) ; messages au défenseur et au tireur', issueA(c, 13.4) === 'enVol' && issueA(c, 13.7) === 'reussie'
        && c.msg('J', /Interception réussie/) === 1 && c.msg('I', /Missile intercepté/) === 1, {issues:c.issues});
    }
    // B. Échec (0 %).
    {
      const {bJ, gI, cible} = prepa(2, 1);
      forcees = {J:0};
      const pvQG = cible.pv, c = cycle(gI, cible.x, cible.y, true);
      forcees = {};
      V('échec : intercepteur tiré, munition dépensée, impact à 15,5 s, QG touché, « manquée »', c.inter.length === 1 && c.inter[0].reussi === false && bJ.para.stock === 1
        && c.impacts.length === 1 && Math.abs(c.impacts[0] - 15.5) <= EPS && cible.pv < pvQG && issueA(c, 13.7) === 'manquee' && c.msg('J', /Interception manquée/) === 1 && c.msg('I', /intercepté/) === 0,
        {inter:c.inter, impacts:c.impacts, issues:c.issues});
    }
    // C. Hors zone : point d'impact à plus de 560 px (plus la dispersion) de la batterie.
    {
      const {bJ, gI} = prepa(2, 1), p = versCentre('J', 950);
      const loin = Math.hypot(p.x - bJ.x, p.y - bJ.y);
      const c = cycle(gI, p.x, p.y, true);
      V('hors zone : rien de tiré ni dépensé, l’impact a lieu, issue « horsZone »', loin > 560 + 45 && c.inter.length === 0 && bJ.para.stock === 2 && c.impacts.length === 1
        && issueA(c, 11) === 'horsZone' && c.msg('J', /hors de la zone/) === 1, {distance:Math.round(loin), impacts:c.impacts, issues:c.issues});
    }
    // D. Sans autorisation (aucune réponse), puis « laisser passer ».
    for(const reponse of [undefined, false]){
      const {bJ, gI, cible} = prepa(2, 1), c = cycle(gI, cible.x, cible.y, reponse);
      V('sans autorisation (' + (reponse === undefined ? 'aucune réponse' : 'laisser passer') + ') : rien de tiré ni dépensé, l’impact a lieu', c.inter.length === 0 && bJ.para.stock === 2
        && c.impacts.length === 1 && c.issues.every(([, is]) => is === null) && (reponse === undefined || (c.rep && c.rep.ok)), {impacts:c.impacts, rep:c.rep});
    }
    // E. Sans munition.
    {
      const {gI, cible} = prepa(0, 1), c = cycle(gI, cible.x, cible.y, true);
      V('sans munition : réponse acceptée, rien de tiré, l’impact a lieu, issue « sansMunition »', c.rep && c.rep.ok && c.inter.length === 0 && c.impacts.length === 1
        && issueA(c, 11) === 'sansMunition' && c.msg('J', /Aucune munition prête/) === 1, {impacts:c.impacts, issues:c.issues});
    }
    // F. Salve de deux missiles : deux munitions → deux tirs ; une seule → un sur deux.
    {
      const {bJ, gI, cible} = prepa(2, 2);
      forcees = {J:100};
      const c = cycle(gI, cible.x, cible.y, true);
      forcees = {};
      const r = resultatInterception('J');
      V('salve : deux munitions, deux intercepteurs (10,5 et 11,1 s), aucun impact, « réussie »', c.p0.n === 2 && c.inter.length === 2 && Math.abs(c.inter[1].t - 11.1) <= EPS && bJ.para.stock === 0
        && c.impacts.length === 0 && issueA(c, 14.2) === 'reussie', {inter:c.inter, issues:c.issues, r});
      const P = prepa(1, 2);
      forcees = {J:100};
      const c2 = cycle(P.gI, P.cible.x, P.cible.y, true);
      forcees = {};
      V('salve : une seule munition, un abattu sur deux, un impact (16,1 s), « partielle »', c2.inter.length === 1 && P.bJ.para.stock === 0 && c2.impacts.length === 1
        && Math.abs(c2.impacts[0] - 16.1) <= EPS && issueA(c2, 14.2) === 'partielle', {inter:c2.inter, impacts:c2.impacts, issues:c2.issues});
    }
    // Corrections du 20 novembre 2026 (constats du contrôle du lot A).
    {
      // Salve : le caisson ne retombe pas au second tir (b.intT reste l'heure du premier).
      const {bJ, gI, cible} = prepa(2, 2);
      forcees = {J:100};
      const c = cycle(gI, cible.x, cible.y, true, (t, A) => { if(t >= 11.3 && A.intT === undefined) A.intT = r2(bJ.intT - (temps - t)); });
      forcees = {};
      V('salve : le caisson reste levé au second tir (b.intT garde l’heure du premier, 10,5 s)', c.inter.length === 2 && Math.abs(c.A.intT - 10.5) <= EPS, {intT:c.A.intT, inter:c.inter});
    }
    {
      // Deux galeries adverses à la suite : deux propositions ouvertes, I et L valent pour toutes.
      const {bJ, gI, cible} = prepa(4, 1), g2 = poser('terrier', 'I', {x:gI.x, y:gI.y + 240});
      g2.gal.stock = 1;
      const o1 = executerOrdre('I', {type:'tirGalerie', id:gI.id, x:cible.x, y:cible.y});
      for(let k = 0; k < Math.round(2/DT); k++) miseAJour(DT);
      const o2 = executerOrdre('I', {type:'tirGalerie', id:g2.id, x:cible.x, y:cible.y});
      FENETRE_DEFENSE.fermees = {};
      const p = propositionEnCours('J', FENETRE_DEFENSE.fermees), props = () => Object.values(camps.J.interception.propositions).map(q => q.reponse);
      const local = campLocal() === 'J';
      let apresI = null, apresAnnuler = null, apresL = null, restante = undefined, titre = '';
      if(local){
        majFenetreDefense(); titre = (el('defense').querySelector('.titre') || {}).textContent || '';
        toucheDefense('i'); apresI = props();
        toucheDefense('l'); apresAnnuler = props();
        toucheDefense('l'); apresL = props(); restante = propositionEnCours('J', FENETRE_DEFENSE.fermees);
        FENETRE_DEFENSE.fermees = {}; majFenetreDefense();
      }
      V('deux galeries à la suite : deux propositions ouvertes, la fenêtre le dit, I autorise les deux, L annule les deux puis les ferme',
        o1.ok && o2.ok && p && p.ouvertes === 2 && p.cles.length === 2 && p.galerie === gI.id && local && /2 galeries/.test(titre)
        && apresI.every(x => x === true) && apresAnnuler.every(x => x === false) && apresL.every(x => x === false) && restante === null,
        {ordres:[o1.ok || o1.motif, o2.ok || o2.motif], ouvertes:p && p.ouvertes, local, titre, apresI, apresAnnuler, apresL, restante:restante === null ? null : 'encore ouverte'});
    }
    {
      // J sans munition, K (allié) abat : J ne lit pas « un impact », mais « réussie » (abattu par un allié).
      const {bJ, gI, cible} = prepa(0, 1), bK = poser('parasol', 'K', {x:cible.x, y:cible.y + 200});
      bK.para.stock = 2;
      forcees = {J:100, K:100};
      const c = cycle(gI, cible.x, cible.y, true);
      forcees = {};
      const rJ = Object.values(camps.J.interception.resultats)[0] || null;
      V('alliés : J sans munition, K abat au départ ; J compte le missile abattu par un allié (« réussie », pas « sans munition »)',
        c.inter.length === 1 && c.inter[0].camp === 'K' && c.inter[0].t === 10.5 && c.impacts.length === 0 && rJ && rJ.sansMunition === 0 && rJ.parAllie === 1 && issueA(c, 14.2) === 'reussie',
        {inter:c.inter, rJ, issues:c.issues});
    }
    {
      // Pas de temps irrégulier (jeu réel) : le tour de l'allié arrive un peu après 3 s de vol, il doit tirer quand même.
      const {bJ, gI, cible} = prepa(2, 1), bK = poser('parasol', 'K', {x:cible.x, y:cible.y + 200});
      bK.para.stock = 2;
      forcees = {J:0, K:100};
      ecouter();
      executerOrdre('I', {type:'tirGalerie', id:gI.id, x:cible.x, y:cible.y}); executerOrdre('J', {type:'repondreInterception', oui:true});
      const t0 = temps; let k = 0;
      while(temps - t0 < 18.6) miseAJour([0.016, 0.031, 0.05, 0.021][k++ % 4]);   // (17,6 → 18,6 s, lot allure)
      forcees = {};
      const inter = journal.effets.filter(e => e.type === 'intercepteur').map(e => ({t:r2(e.t - t0), camp:e.p.camp, duree:r2(e.p.duree)}));
      const impacts = journal.zones.filter(z => z.arme === 'missileGalerie').length;
      V('alliés, pas de temps irrégulier : K tire quand même après la rencontre manquée de J, et abat',
        inter.length === 2 && inter[1].camp === 'K' && inter[1].t >= 13.4 && inter[1].t <= 13.7 && impacts === 0 && bK.para.stock === 1, {inter, impacts, stockK:bK.para.stock});
    }
    {
      // Radar perdu : attente, puis deux reconstructions au plus (fonction de lecture radarPermisIA).
      const t = temps;
      V('ordinateur : radar perdu → pas de reconstruction avant 60 s, plus aucune après la troisième perte',
        radarPermisIA({}) && !radarPermisIA({radarsPerdus:[{x:0, y:0, t:t - 10}]}) && radarPermisIA({radarsPerdus:[{x:0, y:0, t:t - 61}]})
        && radarPermisIA({radarsPerdus:[{t:t - 300}, {t:t - 61}]}) && !radarPermisIA({radarsPerdus:[{t:t - 300}, {t:t - 200}, {t:t - 100}]}), {});
    }
    // G. Batterie détruite avant le départ.
    {
      const {bJ, gI, cible} = prepa(2, 1), tueur = unite('lynx', 'I', bJ.x + 150, bJ.y);
      const c = cycle(gI, cible.x, cible.y, true, (t, A) => { if(t >= 5 && !A.fait){ A.fait = true; infliger(bJ, 1e6, tueur); A.prop = null; } if(A.fait && t > 5.2 && A.prop === null) A.prop = propositionEnCours('J'); });
      V('batterie détruite avant le départ : aucun tir, l’impact a lieu, plus de proposition', bJ.mort && c.inter.length === 0 && c.impacts.length === 1 && c.A.prop === null, {mort:bJ.mort, impacts:c.impacts});
    }
    // H. Galerie détruite pendant son ouverture, avant le départ.
    {
      const {bJ, gI, cible} = prepa(2, 1), tueur = unite('lynx', 'J', gI.x - 150, gI.y);
      const c = cycle(gI, cible.x, cible.y, true, (t, A) => { if(t >= 5 && !A.fait){ A.fait = true; infliger(gI, 1e6, tueur); } if(A.fait && t > 5.2 && A.prop === undefined) A.prop = propositionEnCours('J'); });
      V('galerie détruite avant le départ : aucun missile, aucun tir, munitions intactes, plus de proposition', gI.mort && c.missiles.length === 0 && c.inter.length === 0 && bJ.para.stock === 2
        && c.A.prop === null && resultatInterception('J') === null, {mort:gI.mort, missiles:c.missiles.length, stock:bJ.para.stock});
    }
    // I. Alliés : J et K (ordinateur, qui accepte seul s'il a une munition) couvrent le même point.
    {
      for(const [cJ, cK] of [[0, 100], [100, 0]]){
        const {bJ, gI, cible} = prepa(2, 1), bK = poser('parasol', 'K', {x:cible.x, y:cible.y + 200});
        bK.para.stock = 2;
        forcees = {J:cJ, K:cK};
        const c = cycle(gI, cible.x, cible.y, true, (t, A) => { if(A.repK === undefined){ const E = camps.K.interception; const p = E && Object.values(E.propositions)[0]; A.repK = p ? p.reponse : null; } });
        forcees = {};
        const rJ = c.issues.length ? c.issues[c.issues.length - 1][1] : null;
        const rK = (camps.K.interception && Object.values(camps.K.interception.resultats)[0]) || null;
        if(cJ === 0) V('alliés : J manque, K (son allié) ne tire qu’à la rencontre manquée de J (13,5 s, rencontre 1,5 s plus tard) et abat ; pas d’impact ; J lit « réussie » (abattu par un allié)',
          c.A.repK === true && c.inter.length === 2 && c.inter[0].camp === 'J' && !c.inter[0].reussi && c.inter[1].camp === 'K' && c.inter[1].t === 13.5 && Math.abs(c.inter[1].duree - 1.5) < 1e-6 && c.inter[1].reussi
          && c.impacts.length === 0 && bJ.para.stock === 1 && bK.para.stock === 1 && issueA(c, 13.7) === 'manquee' && issueA(c, 14.2) === 'manquee' && issueA(c, 15.2) === 'reussie' && c.msg('J', /Notre allié a abattu/) === 1,
          {repK:c.A.repK, inter:c.inter, issuesJ:c.issues, stocks:[bJ.para.stock, bK.para.stock]});
        else V('alliés : J abat, K n’a pas à tirer (munition gardée) et compte le missile abattu par son allié',
          c.inter.length === 1 && c.inter[0].camp === 'J' && c.impacts.length === 0 && bK.para.stock === 2 && rK && rK.parAllie === 1 && rJ === 'reussie',
          {inter:c.inter, rK, stockK:bK.para.stock});
      }
      // L'ordinateur sans munition n'autorise pas.
      const {gI, cible} = prepa(2, 1), bK = poser('parasol', 'K', {x:cible.x, y:cible.y + 200});
      bK.para.stock = 0;
      executerOrdre('I', {type:'tirGalerie', id:gI.id, x:cible.x, y:cible.y});
      const pK = Object.values(camps.K.interception.propositions)[0];
      V('ordinateur : sans munition, il n’autorise pas (réponse « non » à l’ordre de tir)', pK && pK.reponse === false, {reponse:pK && pK.reponse});
    }
  }

  // ----------------------------------------------------------------- ordinateur, scène courte
  // I (Difficile) et K (Facile) jouent seuls depuis une base rasée (QG, usine, 20 000 en réserve). Sans galerie
  // hostile : aucune défense. J pose une galerie : I bâtit sa batterie près de son QG, deux radars écartés, commande
  // deux munitions (jamais au-delà), puis autorise d'office l'interception d'un tir de J ; K (Facile) ne fait rien.
  function essaisOrdinateur(){
    scene();
    poser('usine', 'I', {x:qg('I').x, y:qg('I').y - 220}); poser('usine', 'K', {x:qg('K').x, y:qg('K').y - 220});
    confierAOrdinateur('I', 'difficile'); confierAOrdinateur('K', 'facile');
    // (Pas de vague d'assaut : au premier essai, J, réduit à son QG, était éliminé avant la fin de la scène.)
    etatIA('I').premiereVague = Infinity; etatIA('K').premiereVague = Infinity;
    const defenses = id => ents.filter(e => e.camp === id && e.def.defense && !e.mort);
    pas(60);
    const avant = defenses('I').length + defenses('K').length;
    const gJ = poser('aiguille', 'J'), gJpos = {x:gJ.x, y:gJ.y};
    const cm = window.commanderMunition, depasse = [];
    window.commanderMunition = function(b){ const n = b.para.stock + b.para.fab, ok = cm.apply(this, arguments); if(ok && n >= 2) depasse.push(b.camp); return ok; };
    // (20 novembre 2026) L'ordinateur, qui a sa propre galerie à son plan, ne bâtit sa défense qu'après elle, sauf
    // s'il a subi un tir de galerie : 60 s sans tir, rien ; puis J tire un missile au milieu de la carte.
    pas(60);
    const avantTir = defenses('I').length;
    gJ.gal.stock = 1;
    const tirLoin = executerOrdre('J', {type:'tirGalerie', id:gJ.id, x:LARG/2, y:HAUT/2});
    pas(20);
    V('ordinateur : pas de défense avant sa propre galerie tant qu’il n’a subi aucun tir de galerie ; un tir subi la déclenche',
      avantTir === 0 && tirLoin.ok && etatsIA.I.defense && etatsIA.I.defense.subi === true, {avantTir, tir:tirLoin.ok || tirLoin.motif, subi:etatsIA.I.defense && etatsIA.I.defense.subi});
    // (26 novembre 2026, lot « tous les bâtiments » : Difficile veut sa Zénith dès qu'un adversaire a une galerie, et
    // prochaineDefenseIA la place entre le premier et le second radar ; selon le hasard de la scène, le second radar peut
    // ne venir qu'après les 400 s de l'essai. Verdict adapté : deux radars, ou un radar et la Zénith mise en chantier.
    // Le reste du verdict ne change pas.)
    const zenithI = () => defenses('I').some(estZenith);
    let t;
    try {
      t = jusqua(() => { const b = defenses('I').find(estParasol), rad = defenses('I').filter(e => estRadar(e) && !e.enCours);
        return b && !b.enCours && b.para.stock >= 2 && (rad.length >= 2 || (rad.length >= 1 && zenithI())); }, 400);
    } finally { window.commanderMunition = cm; }
    const bI = defenses('I').find(estParasol), radars = defenses('I').filter(estRadar), qI = qg('I');
    const ecarts = [];
    for(let a = 0; a < radars.length; a++) for(let b = a + 1; b < radars.length; b++) ecarts.push(Math.round(dist(radars[a], radars[b])));
    V('ordinateur : rien sans galerie hostile ; puis batterie, deux radars (Difficile, ou un radar et la Zénith) et deux munitions', avant === 0 && t !== null && bI && (radars.length === 2 || (radars.length === 1 && zenithI())) && bI.para.stock + bI.para.fab === 2 && depasse.length === 0,
      {avantGalerie:avant, delai:t === null ? 'non' : r1(t), radars:radars.length, munitions:bI && [bI.para.stock, bI.para.fab], depasse, journal:(etatsIA.I.defense || {journal:[]}).journal.map(l => l.t + ' ' + l.quoi + ' ' + (l.type || ''))});
    V('ordinateur : batterie près du QG (zone sur le QG), radars dans la base et écartés', bI && dist(bI, qI) < 350 && radars.every(r => dist(r, qI) < 500) && ecarts.every(d => d >= 150),
      {batterieQG:bI && Math.round(dist(bI, qI)), radarsQG:radars.map(r => Math.round(dist(r, qI))), ecarts});
    // (Troisième passe du lot : quand la Zénith est passée avant le second radar, on attend encore, 400 s au plus, que le
    // second radar arrive bien ensuite.)
    if(radars.length === 1 && zenithI()){
      const t2 = jusqua(() => defenses('I').filter(e => estRadar(e) && !e.enCours).length >= 2, 400);
      V('ordinateur : le second radar (Difficile) arrive après la Zénith', t2 !== null, {delai:t2 === null ? 'non' : r1(t2), radars:defenses('I').filter(estRadar).length});
    }
    V('ordinateur Facile : aucune défense, malgré la galerie hostile', defenses('K').length === 0 && !(etatsIA.K && etatsIA.K.defense), {defensesK:defenses('K').length});
    if(bI){
      gJ.gal.stock = 1;
      ecouter();
      const r = executerOrdre('J', {type:'tirGalerie', id:gJ.id, x:qI.x, y:qI.y});
      const p = camps.I.interception && Object.values(camps.I.interception.propositions).find(x => x.galerie === gJ.id);
      pas(12);   // (11 → 12 s le 2 décembre 2026, lot allure : départ à 10,5 s au lieu de 9,5)
      const tirs = journal.effets.filter(e => e.type === 'intercepteur' && e.p.camp === 'I').length;
      V('ordinateur : autorise d’office l’interception et tire au départ du missile', r.ok && p && p.reponse === true && tirs === 1,
        {ordre:r.ok || r.motif, reponse:p && p.reponse, tirs, galerie:gJpos, galerieMorte:gJ.mort, campJ:camps.J.elimine ? 'éliminé' : 'en jeu', t:r1(temps)});
    }
  }

  // ----------------------------------------------------------------- option décochée, en ligne, mission
  function essaisOption(){
    scene();
    const q = qg('J'), o = unite('technicien', 'J', q.x, q.y + 110);
    poser('usine', 'J', {x:q.x, y:q.y - 220});
    const b = poser('parasol', 'J'), gI = poser('terrier', 'I'); gI.gal.stock = 1;
    const pc = trouverEmplacement('radar', {x:q.x + 260, y:q.y});
    const photo0 = photoEtat(), res = [], galEnLigneAvant = galeriesEnLigne;
    for(const [opt, mr, rm] of [[false, null, null], [true, 'hote', 'hote'], [true, 'invite', 'invite'], [true, 'echo', null]]){
      optionGaleries = opt; modeReseau = mr; roleMonde = rm; galeriesEnLigne = false;   // (en ligne : réglage du salon décoché)
      const a = executerOrdre('J', {type:'fabriquerMunition', id:b.id}), r = executerOrdre('J', {type:'repondreInterception', oui:true});
      const c = mr === 'invite' ? null : executerOrdre('J', {type:'construire', bat:'radar', c:pc.c, r:pc.r, ouvrierIds:[o.id]});
      const listes = ['halden', 'karsk'].map(f => batimentsConstructibles(FACTIONS[f])).every(l => !l.includes('parasol') && !l.includes('radar'));
      res.push({option:opt, mode:mr, actif:galeriesActives(), fab:a.ok ? 'ACCEPTÉ' : a.motif, reponse:r.ok ? 'ACCEPTÉ' : r.motif, construire:c ? (c.ok ? 'ACCEPTÉ' : c.motif) : '-', listes});
      optionGaleries = true; modeReseau = reseauAvant; roleMonde = roleAvant; galeriesEnLigne = galEnLigneAvant;
    }
    // (20 novembre 2026, défense antimissile en ligne : la table réseau des bâtiments les contient tous, batterie et
    // radar compris, et les deux ordres ont un code réseau, fabMunition et repInter, CAHIER-GALERIES-EN-LIGNE.md § 2 et 5.)
    const om = ordreVersReseau({type:'fabriquerMunition', id:b.id}), orep = ordreVersReseau({type:'repondreInterception', oui:true, cle:'1@2'});
    const sansCode = !!om && om.o === 'fabMunition' && !!orep && orep.o === 'repInter' && orep.cle === '1@2'
      && ordreDepuisReseau(om).type === 'fabriquerMunition' && ordreDepuisReseau(orep).type === 'repondreInterception'
      && tablesReseau().batiments.includes('parasol') && tablesReseau().batiments.includes('radar');
    V('option décochée et en ligne réglage décoché (hôte, invité, écho) : munition, réponse et radar refusés, absents des listes ; codes réseau fabMunition et repInter ; batterie et radar dans la table ; état inchangé',
      res.every(r => !r.actif && r.fab !== 'ACCEPTÉ' && r.reponse !== 'ACCEPTÉ' && r.construire !== 'ACCEPTÉ' && r.listes && r.fab === MOTIF_SANS_GALERIES) && sansCode && photoEtat() === photo0, {res, sansCode});
    V('mission : batterie et radar réservés à l’escarmouche, option jamais active en mission',
      RESERVES_ESCARMOUCHE.batiments.has('parasol') && RESERVES_ESCARMOUCHE.batiments.has('radar') && /!MISSION/.test(String(galeriesActives)), String(galeriesActives));
    // Ordinateur, option décochée : une galerie hostile posée à la main ne lui fait rien bâtir ni épargner.
    scene();
    poser('usine', 'I', {x:qg('I').x, y:qg('I').y - 220});
    confierAOrdinateur('I', 'difficile');
    poser('aiguille', 'J');
    optionGaleries = false;
    try { pas(90); } finally { optionGaleries = true; }
    V('ordinateur, option décochée : aucune défense ni mémoire de défense', !ents.some(e => e.camp === 'I' && e.def.defense) && !(etatsIA.I && etatsIA.I.defense), {defense:!!(etatsIA.I && etatsIA.I.defense)});
  }

  // ----------------------------------------------------------------- lot B : Batterie Zénith et missile lourd (21 novembre 2026)
  // Cahier § 12.2, 12.3 et 12.9 (parties « moteur »). Même scène : J (Halden) et K (Halden, ordinateur arrêté qui répond
  // seul aux propositions) alliés, I (Karsk) tire. Les cycles se jouent à PAS IRRÉGULIERS (pasIrreguliers) : chaque date
  // est vérifiée à un pas près (PAS_MAX_IRREGULIER).
  function essaisLotB(){
    const PM = PAS_MAX_IRREGULIER + 0.01;
    // (Au pas près, des deux côtés : un événement planifié au départ est décompté dès le pas du départ, il peut donc
    // tomber jusqu'à un demi-pas avant la date exacte relevée depuis ce pas.)
    const dansPas = (v, attendu) => v !== null && v !== undefined && v >= attendu - PM && v <= attendu + PM;
    // 1. Construction et limite, pour les deux factions.
    scene();
    for(const id of ['J', 'I']){
      const q = qg(id);
      const ordre = (pres) => { const p = trouverEmplacement('zenith', pres || q), o = unite(faction(id).ouvrier, id, q.x, q.y + 110);
        return {type:'construire', bat:'zenith', c:p.c, r:p.r, ouvrierIds:[o.id]}; };
      const liste = batimentsConstructibles(faction(id));
      const rSans = executerOrdre(id, ordre());
      poser('usine', id, {x:q.x, y:q.y - 220});
      const r0 = camps[id].reserves, rOk = executerOrdre(id, ordre()), b = rOk.ok ? entiteParId(rOk.id) : null, paye = r0 - camps[id].reserves;
      const rDeux = executerOrdre(id, ordre({x:q.x + 300, y:q.y + 250}));
      const fini = b ? jusqua(() => !b.enCours, 200) : null;   // (l'ouvrier doit d'abord marcher jusqu'au chantier)
      const rTrois = executerOrdre(id, ordre({x:q.x - 300, y:q.y + 250}));
      V('lot B, construction ' + id + ' : Zénith en fin de liste ; sans usine → refus ; avec usine 900 payés ; une seule par camp (chantier compris, puis finie) ; chantier 35 s, 1 100 PV',
        liste[liste.length - 1] === 'zenith' && !rSans.ok && /Nécessite/.test(rSans.motif || '') && rOk.ok && b && paye === 900 && b.para && b.para.stock === 0
        && !rDeux.ok && rDeux.motif === MOTIFS_LIMITE_DEFENSE.zenith && fini !== null && fini >= 35 - 0.1 && Math.abs(b.pv - 1100) < 0.5 && !rTrois.ok && rTrois.motif === MOTIFS_LIMITE_DEFENSE.zenith
        && estZenith(b) && estBatterie(b) && !estParasol(b),
        {liste:liste.slice(-4), sans:rSans.motif, paye, deux:rDeux.motif, chantier:fini === null ? 'non' : r1(fini), pv:b && b.pv, trois:rTrois.motif});
    }
    // 2. Munitions : 300 à l'ordre, 60 s, deux au plus ; fin de fabrication à pas irréguliers.
    scene();
    {
      const b = poser('zenith', 'J'), ordre = () => executerOrdre('J', {type:'fabriquerMunition', id:b.id});
      const r0 = camps.J.reserves, a = ordre(), c = ordre(), d = ordre();
      V('lot B, munitions Zénith : 300 payés à l’ordre, 60 s, deux au plus (prêtes ou en fabrication)', a.ok && c.ok && !d.ok && d.motif === MOTIF_MUNITIONS_PLEINES_ZENITH
        && r0 - camps.J.reserves === 600 && b.para.fab === 2 && b.para.fabT === 60, {paye:r0 - camps.J.reserves, fab:b.para.fab, fabT:b.para.fabT, refus:d.motif});
      const prets = [], t0 = temps, pasI = pasIrreguliers(11);
      while(temps - t0 < 125){ miseAJour(pasI()); while(prets.length < b.para.stock) prets.push(r2(temps - t0)); }
      V('lot B, munitions Zénith à pas irréguliers : prêtes à 60 et 120 s (au pas près)', prets.length === 2 && dansPas(prets[0], 60) && dansPas(prets[1], 120), {prets});
    }
    // 3. Chances : 15 % sans radar, puis 42, 58 et 75 % (table), et 2 000 tirages à graine fixe par palier.
    {
      V('lot B, chances Zénith : 15, 42, 58, 75 % selon 0 à 3 radars (table), 75 au-delà ; Parasol inchangée',
        [0, 1, 2, 3, 5].map(n => chancesDepuisRadars(n, 'zenith')).join() === '15,42,58,75,75' && Math.abs(chancesDepuisRadars(1) - (25 + 50/3)) < 1e-9 && chancesDepuisRadars(0) === 25,
        [0, 1, 2, 3, 5].map(n => chancesDepuisRadars(n, 'zenith')));
      const attendu = [15, 42, 58, 75], mesures = [];
      for(let n = 0; n <= 3; n++){
        scene();
        const b = poser('zenith', 'J'), gI = poser('terrier', 'I');
        for(let k = 0; k < n; k++) poser('radar', 'J', {x:qg('J').x + (k - 1)*240, y:qg('J').y + 260});
        gI.gal.t0 = temps; gI.gal.n = 1; gI.gal.tires = 0; gI.gal.cycleLourd = true;
        proposerInterceptions(gI);
        const rep = repondreInterception('J', true), p = propositionEnCours('J');
        let abattus = 0;
        avecGraine(2000 + n, () => { for(let k = 0; k < 2000; k++){ b.para.stock = 1; if(tenterInterceptions(gI, b.x, b.y, {}, {}, DT, true)) abattus++; } });
        mesures.push({radars:n, attendu:attendu[n], proposition:p && p.chances, genre:p && p.genre, lourd:p && p.lourd, mesure:r1(abattus/20), rep});
      }
      V('lot B, chances Zénith : 2 000 tirages par palier (0 à 3 radars) à ±3 points ; la proposition porte genre zenith, lourd vrai et les chances du palier',
        mesures.every(m => Math.abs(m.mesure - m.attendu) <= 3 && m.proposition === m.attendu && m.genre === 'zenith' && m.lourd === true && m.rep), mesures);
    }
    // Cycles du lot B. prepa : J a ce qu'on lui donne (zenith, parasol : munitions), I tire de son Terrier.
    const prepa = (o) => {
      scene();
      const r = {cible:qg('J')};
      if(o.zenith !== undefined){ r.bZ = poser('zenith', 'J'); r.bZ.para.stock = o.zenith; }
      if(o.parasol !== undefined){ r.bP = poser('parasol', 'J', {x:r.cible.x, y:r.cible.y - 240}); r.bP.para.stock = o.parasol; }
      for(let k = 0; k < (o.radars || 0); k++) r['radar' + k] = poser('radar', 'J', {x:r.cible.x + (k - 1)*240, y:r.cible.y + 260});
      r.gI = poser('terrier', 'I');
      if(o.lourd) r.gI.gal.lourd = 1; else r.gI.gal.stock = o.legers || 1;
      return r;
    };
    const cycleB = (gI, x, y, reponse, graine, pendant) => {
      ecouter();
      const ordre = executerOrdre('I', {type:'tirGalerie', id:gI.id, x, y}), t0 = temps;
      const f0 = forcees; forcees = {};   // (la proposition lue avec les vraies chances du camp)
      const p0 = propositionEnCours('J'); forcees = f0;
      const debut = {galN:gI.galN, galLourd:gI.galLourd === true, n:gI.gal.n, lourd:gI.gal.lourd};
      const rep = reponse === undefined ? null : executerOrdre('J', {type:'repondreInterception', oui:reponse});
      const issues = [], A = {}, pasI = pasIrreguliers(graine);
      // (2 décembre 2026, lot allure : 19,5 → 20,5 s de jeu, soit toujours départ + 10 s, comme toutes les dates de la série
      // qui glissent de +1 s ; la galerie, fermée à 19,5 s, l'est donc encore à la fin. Relevé des chances dès le départ,
      // 10,5 s au lieu de 9,5.)
      while(temps - t0 < 20.5){
        miseAJour(pasI());
        const t = temps - t0;
        if(pendant) pendant(t, A);
        if(A.galLourdPendant === undefined && t > 1 && t < 17) A.galLourdPendant = gI.galLourd === true;
        const r = resultatInterception('J'), is = r ? r.issue : null;
        if(!issues.length || issues[issues.length - 1][1] !== is) issues.push([r2(t), is]);
      }
      const rel = l => l.map(e => r2(e.t - t0));
      return {ordre, p0, debut, rep, A, issues, t0,
        impacts:journal.zones.filter(z => z.arme === 'missileGalerie').map(z => r2(z.t - t0)),
        inter:journal.effets.filter(e => e.type === 'intercepteur').map(e => ({t:r2(e.t - t0), camp:e.p.camp, duree:r2(e.p.duree), reussi:e.p.reussi, x0:e.p.x0, lourd:e.p.lourd === true, h:Math.round(e.p.h)})),
        missiles:journal.effets.filter(e => e.type === 'missile' && e.p.galerie).map(e => ({t:r2(e.t - t0), duree:e.p.duree, lourd:e.p.lourd === true, abattuA:e.f.abattuA})),
        chances:journal.chances.filter(c => c.t >= t0 + 10.5 - 1e-6).map(c => ({t:r2(c.t - t0), camp:c.camp, genre:c.genre, vrai:r1(c.vrai)})),
        msg:(camp, re) => journal.messages.filter(m => m.camp === camp && re.test(m.texte)).length, rel};
    };
    const premiere = (c, issue) => { const x = c.issues.find(([, is]) => is === issue); return x ? x[0] : null; };
    // 4. Réussite à 100 % : rencontre à la 5e seconde du vol, pas irréguliers.
    {
      const P = prepa({zenith:2, lourd:true}), pv = P.cible.pv;
      forcees = {J:100};
      const c = cycleB(P.gI, P.cible.x, P.cible.y, true, 21);
      forcees = {};
      const m = c.missiles[0] || {}, i0 = c.inter[0] || {}, reussie = premiere(c, 'reussie');
      V('lot B, Zénith : proposition « zenith, lourd » à l’ouverture (15 %, 0 radar), un seul lanceur (galN 1, galLourd), alerte « missile lourd » à l’adversaire',
        c.ordre.ok && c.p0 && c.p0.genre === 'zenith' && c.p0.lourd === true && c.p0.chances === 15 && c.p0.radars === 0 && c.p0.n === 1 && c.debut.galN === 1 && c.debut.galLourd && c.debut.lourd === 0
        && c.A.galLourdPendant === true && P.gI.galLourd === false && c.msg('J', /ouverture : missile lourd/) === 1,
        {p0:c.p0 && {genre:c.p0.genre, lourd:c.p0.lourd, chances:c.p0.chances, n:c.p0.n}, debut:c.debut, galLourdPendant:c.A.galLourdPendant, apres:P.gI.galLourd});
      V('lot B, Zénith à pas irréguliers : tir au départ (10,5 s), une munition, rencontre à 5 s de vol (abattuA 5), « réussie » 5 s après le tir ; aucun impact',
        c.missiles.length === 1 && m.lourd && m.duree === 8 && dansPas(m.t, 10.5) && c.inter.length === 1 && dansPas(i0.t, 10.5) && i0.duree === 5 && i0.reussi && i0.lourd && i0.x0 === P.bZ.x
        && m.abattuA === 5 && P.bZ.para.stock === 1 && reussie !== null && dansPas(reussie - i0.t, 5) && premiere(c, 'enVol') !== null && c.impacts.length === 0 && P.cible.pv === pv
        && c.msg('J', /Interception réussie/) === 1 && c.msg('I', /intercepté/) === 1,
        {missiles:c.missiles, inter:c.inter, issues:c.issues, impacts:c.impacts, stock:P.bZ.para.stock});
      const r = resultatInterception('J');
      V('lot B : le résultat porte la batterie (genre zenith) et le missile (lourd)', r && r.genre === 'zenith' && r.lourd === true, r && {genre:r.genre, lourd:r.lourd, issue:r.issue});
      // Interface (22 novembre 2026, étape 2) : écran d'altitude tiré des vraies dates (trajet vu par J).
      const vu = r && vueAltitude(r, temps), m0 = vu && vu.missiles[0], svg = vu ? ecranAltitudeSvg(vu) : '';
      V('lot B, écran d’altitude : un missile lourd, tir au départ, rencontre 5 s après, abattu à 5 s de vol ; SVG 276 × 160, étage haut éclairé',
        vu && vu.lourd && vu.missiles.length === 1 && Math.abs(m0.tir - m0.d) < 1e-6 && Math.abs(m0.renc - 5) < 1e-6 && m0.issue === 'abattu' && dansPas(m0.fin, 5) && m0.vol === 8
        && /viewBox="0 0 276 160"/.test(svg) && /missile lourd/.test(svg) && svg.indexOf('fill="#0d2417"') < svg.indexOf('fill="#08130d"'), vu);
    }
    // 5. Échec à 0 % : impact 8 s après le départ, à pas irréguliers ; « manquée » à la rencontre.
    {
      const P = prepa({zenith:1, lourd:true}), pv = P.cible.pv;
      forcees = {J:0};
      const c = cycleB(P.gI, P.cible.x, P.cible.y, true, 22);
      forcees = {};
      const m = c.missiles[0] || {}, manquee = premiere(c, 'manquee');
      V('lot B, Zénith manquée à pas irréguliers : munition dépensée, « manquée » 5 s après le tir, impact 8 s après le départ, QG touché',
        c.inter.length === 1 && !c.inter[0].reussi && P.bZ.para.stock === 0 && manquee !== null && dansPas(manquee - c.inter[0].t, 5) && c.impacts.length === 1
        && dansPas(c.impacts[0] - m.t, 8) && P.cible.pv < pv && c.msg('J', /Interception manquée/) === 1,
        {inter:c.inter, missiles:c.missiles, impacts:c.impacts, issues:c.issues, degats:r1(pv - P.cible.pv)});
    }
    // 6. Zénith sans radar, tirage vrai (15 %) ; radar détruit entre l'ordre et le départ : compte fait au départ.
    {
      const P = prepa({zenith:1, lourd:true, radars:1});
      const c = cycleB(P.gI, P.cible.x, P.cible.y, true, 23, (t, A) => { if(t >= 5 && !A.fait){ A.fait = true; P.radar0.mort = true; } });
      const tir = c.chances.find(x => x.camp === 'J');
      V('lot B, radar détruit entre l’ordre et le départ : proposition à 42 %, tir à 15 % (compte fait au départ), munition consommée',
        c.p0 && c.p0.chances === 42 && c.p0.radars === 1 && c.inter.length === 1 && tir && tir.genre === 'zenith' && tir.vrai === 15 && P.bZ.para.stock === 0,
        {p0:c.p0 && c.p0.chances, chances:c.chances, inter:c.inter});
    }
    // 7. Partage des rôles : Parasol seule face à un lourd, Zénith seule face à un léger, les deux batteries.
    {
      const P = prepa({parasol:2, lourd:true});
      forcees = {J:100};
      const c = cycleB(P.gI, P.cible.x, P.cible.y, true, 24);
      forcees = {};
      V('lot B, Parasol seule face à un lourd : aucune proposition, message court (une fois), munitions gardées, impact 8 s après le départ',
        c.p0 === null && (!c.rep || !c.rep.ok) && c.inter.length === 0 && P.bP.para.stock === 2 && c.impacts.length === 1 && dansPas(c.impacts[0] - c.missiles[0].t, 8)
        && c.msg('J', /Missile lourd : la Batterie Parasol ne peut rien/) === 1,
        {p0:c.p0, rep:c.rep, inter:c.inter, impacts:c.impacts, missiles:c.missiles, stock:P.bP.para.stock, messages:c.msg('J', /Parasol ne peut rien/)});
      const Q = prepa({zenith:2, legers:2});
      forcees = {J:100};
      const d = cycleB(Q.gI, Q.cible.x, Q.cible.y, true, 25);
      forcees = {};
      V('lot B, Zénith seule face à un léger : aucune proposition ni tir, message court (une fois), deux impacts 5 s après les départs',
        d.p0 === null && d.inter.length === 0 && Q.bZ.para.stock === 2 && d.impacts.length === 2 && d.missiles.every(m => !m.lourd && m.duree === 5)
        && dansPas(d.impacts[0] - d.missiles[0].t, 5) && d.msg('J', /Missile léger : la Batterie Zénith ne peut rien/) === 1, {inter:d.inter, impacts:d.impacts, missiles:d.missiles});
      const R = prepa({zenith:2, parasol:2, lourd:true});
      forcees = {J:100};
      const e = cycleB(R.gI, R.cible.x, R.cible.y, true, 26);
      forcees = {};
      const S = prepa({zenith:2, parasol:2, legers:1});
      forcees = {J:100};
      const f = cycleB(S.gI, S.cible.x, S.cible.y, true, 27);
      forcees = {};
      V('lot B, les deux batteries : contre le lourd seule la Zénith tire, contre le léger seule la Parasol (rencontre à 3 s, comme avant)',
        e.p0 && e.p0.genre === 'zenith' && e.inter.length === 1 && e.inter[0].x0 === R.bZ.x && R.bZ.para.stock === 1 && R.bP.para.stock === 2 && e.impacts.length === 0
        && f.p0 && f.p0.genre === 'parasol' && f.p0.lourd === false && f.inter.length === 1 && f.inter[0].x0 === S.bP.x && f.inter[0].duree === 3 && !f.inter[0].lourd && S.bP.para.stock === 1 && S.bZ.para.stock === 2,
        {lourd:{p0:e.p0 && e.p0.genre, inter:e.inter, stocks:[R.bZ.para.stock, R.bP.para.stock]}, leger:{p0:f.p0 && f.p0.genre, inter:f.inter, stocks:[S.bZ.para.stock, S.bP.para.stock]}});
    }
    // 7 bis. Interface (22 novembre 2026, étape 2) : fenêtre de proposition. Lourd (titre, Zénith, 15 %, conseil sans
    //        radar) ; léger seul (ni Zénith, ni lourd, ni ligne de batterie) ; deux galeries, l'une en léger l'autre en
    //        lourd : deux lignes, une réponse pour toutes.
    {
      const P = prepa({zenith:1, parasol:2, lourd:true}), g2 = poser('terrier', 'I', {x:P.gI.x, y:P.gI.y + 240});
      g2.gal.stock = 1;
      executerOrdre('I', {type:'tirGalerie', id:P.gI.id, x:P.cible.x, y:P.cible.y});
      const pL = propositionEnCours('J', {}), hL = pL ? htmlPropositionDefense(donneesProposition(pL, batterieDe('J', pL.genre))) : '';
      for(let k = 0; k < Math.round(1/DT); k++) miseAJour(DT);
      executerOrdre('I', {type:'tirGalerie', id:g2.id, x:P.cible.x, y:P.cible.y});
      const pD = propositionEnCours('J', {}), dD = pD && donneesProposition(pD, batterieDe('J', pD.genre)), hD = dD ? htmlPropositionDefense(dD) : '';
      const repI = executerOrdre('J', {type:'repondreInterception', oui:true, cle:pD.cles[0]}).ok && executerOrdre('J', {type:'repondreInterception', oui:true, cle:pD.cles[1]}).ok;
      const armees = Object.values(camps.J.interception.propositions).map(q => q.genre + ':' + q.reponse).sort();
      const Q = prepa({parasol:2, legers:1});
      executerOrdre('I', {type:'tirGalerie', id:Q.gI.id, x:Q.cible.x, y:Q.cible.y});
      const pS = propositionEnCours('J', {}), hS = pS ? htmlPropositionDefense(donneesProposition(pS, batterieDe('J', pS.genre))) : '';
      V('lot B, fenêtre : lourd (titre « missile lourd », Batterie Zénith, 15 %, conseil sans radar) ; léger seul sans rien du lot B ; léger et lourd ensemble : deux lignes, une réponse vaut pour les deux',
        /Galerie ennemie en ouverture — missile lourd/.test(hL) && /Batterie Zénith/.test(hL) && /15 %/.test(hL) && /presque à l’aveugle/.test(hL)
        && /^<div class="tete"><span class="titre">Galerie ennemie en ouverture<\/span>/.test(hS) && !/Zénith|lourd|·/.test(hS) && pS.lignes.length === 1
        && dD && dD.lignes && dD.lignes.length === 2 && /Batterie Parasol · missile léger/.test(hD) && /Batterie Zénith · missile lourd/.test(hD) && /2 galeries/.test(hD)
        && repI && armees.join() === 'parasol:true,zenith:true',
        {lourd:hL.replace(/<[^>]+>/g, ' ').slice(0, 160), deux:hD.replace(/<[^>]+>/g, ' ').slice(0, 220), leger:hS.replace(/<[^>]+>/g, ' ').slice(0, 120), armees});
    }
    // 7 ter. Relecture du 22 novembre 2026 : deux galeries ouvertes (un léger, puis un lourd 0,5 s après) et l'une des deux
    //        batteries de J détruite. La fenêtre doit rester proposée pour la batterie vivante (bon genre, une seule
    //        ligne, ouvertes = 1), et une réponse doit l'armer (armees >= ouvertes, fenêtre « interception ordonnée »).
    //        Avant la correction de propositionEnCours : null (Parasol détruite), ou jamais armée (Zénith détruite).
    for(const morte of ['parasol', 'zenith']){
      const P = prepa({zenith:1, parasol:2, legers:1}), g2 = poser('terrier', 'I', {x:P.gI.x, y:P.gI.y + 240});
      g2.gal.lourd = 1;
      const o1 = executerOrdre('I', {type:'tirGalerie', id:P.gI.id, x:P.cible.x, y:P.cible.y});
      for(let k = 0; k < Math.round(0.5/DT); k++) miseAJour(DT);
      const o2 = executerOrdre('I', {type:'tirGalerie', id:g2.id, x:P.cible.x, y:P.cible.y});
      const tueur = unite('lynx', 'I', P.cible.x + 150, P.cible.y);
      infliger(morte === 'parasol' ? P.bP : P.bZ, 1e6, tueur); tueur.mort = true;
      const vivante = morte === 'parasol' ? 'zenith' : 'parasol';
      const p = propositionEnCours('J', {}), d = p && donneesProposition(p, batterieDe('J', p.genre));
      const lignes = p ? lignesProposition('J', propositionsOuvertes('J').filter(q => batterieDe('J', q.genre))) : [];
      const reps = p ? p.cles.map(cle => executerOrdre('J', {type:'repondreInterception', oui:true, cle})) : [];
      const p2 = propositionEnCours('J', {}), d2 = p2 && donneesProposition(p2, batterieDe('J', p2.genre));
      const html = d2 ? htmlPropositionDefense(d2) : '';
      V('lot B, relecture : ' + morte + ' de J détruite, deux galeries ouvertes (léger puis lourd) : fenêtre gardée pour la ' + vivante + ' (genre, une ligne, ouvertes 1), réponse acceptée, puis armee (« Interception ordonnée »)',
        o1.ok && o2.ok && (morte === 'parasol' ? P.bP.mort : P.bZ.mort) && p && p.genre === vivante && p.ouvertes === 1 && p.cles.length === 1 && p.lignes.length === 1 && p.lignes[0].genre === vivante
        && lignes.length === 1 && d && !d.lignes && reps.length === 1 && reps.every(r => r.ok) && p2 && p2.armees >= p2.ouvertes && d2.armee === true && /Interception ordonnée/.test(html),
        {o:[o1.ok, o2.ok], p:p && {genre:p.genre, ouvertes:p.ouvertes, cles:p.cles.length, lignes:p.lignes.map(l => l.genre)}, reps:reps.map(r => r.ok || r.motif),
          p2:p2 && {ouvertes:p2.ouvertes, armees:p2.armees}, armee:d2 && d2.armee});
    }
    // 8. Hors zone, sans autorisation, batterie détruite avant le départ.
    {
      const P = prepa({zenith:2, lourd:true}), p = versCentre('J', 1500), loin = Math.hypot(p.x - P.bZ.x, p.y - P.bZ.y);
      const c = cycleB(P.gI, p.x, p.y, true, 28);
      V('lot B, hors zone (au-delà de 900 px, dispersion comprise) : rien de tiré ni dépensé, l’impact a lieu, « horsZone »', loin > 900 + 30 && c.inter.length === 0
        && P.bZ.para.stock === 2 && c.impacts.length === 1 && premiere(c, 'horsZone') !== null && c.msg('J', /hors de la zone/) === 1, {distance:Math.round(loin), impacts:c.impacts, issues:c.issues});
      const Q = prepa({zenith:2, lourd:true}), d = cycleB(Q.gI, Q.cible.x, Q.cible.y, undefined, 29);
      V('lot B, sans autorisation : rien de tiré ni dépensé, l’impact a lieu', d.p0 && d.p0.reponse === null && d.inter.length === 0 && Q.bZ.para.stock === 2 && d.impacts.length === 1,
        {inter:d.inter, impacts:d.impacts});
      const R = prepa({zenith:2, lourd:true}), tueur = unite('lynx', 'I', R.bZ.x + 150, R.bZ.y);
      const e = cycleB(R.gI, R.cible.x, R.cible.y, true, 30, (t, A) => { if(t >= 5 && !A.fait){ A.fait = true; infliger(R.bZ, 1e6, tueur); } if(A.fait && A.prop === undefined && t > 5.3) A.prop = propositionEnCours('J'); });
      V('lot B, Zénith détruite avant le départ : aucun tir, l’impact a lieu, plus de proposition', R.bZ.mort && e.inter.length === 0 && e.impacts.length === 1 && e.A.prop === null,
        {mort:R.bZ.mort, inter:e.inter, impacts:e.impacts});
    }
    // 9. Alliés à pas irréguliers : J (Zénith) manque, K (Zénith, ordinateur) ne tire qu'à la rencontre manquée de J,
    //    son intercepteur vole 2 s (rencontre vers 7 s de vol) et abat ; J abat : K garde sa munition.
    for(const [cJ, cK, graine] of [[0, 100, 31], [0, 100, 32], [100, 0, 33]]){
      const P = prepa({zenith:2, lourd:true}), bK = poser('zenith', 'K', {x:P.cible.x, y:P.cible.y + 200});
      bK.para.stock = 2;
      forcees = {J:cJ, K:cK};
      const c = cycleB(P.gI, P.cible.x, P.cible.y, true, graine);
      forcees = {};
      const m = c.missiles[0] || {}, pK = camps.K.interception && Object.values(camps.K.interception.propositions)[0];
      if(cJ === 0) V('lot B, alliés à pas irréguliers (graine ' + graine + ') : J manque ; K tire à la rencontre manquée de J (5 s de vol), intercepteur de 2 s, abat vers 7 s de vol ; aucun impact ; J lit « réussie »',
        pK && pK.genre === 'zenith' && c.inter.length === 2 && c.inter[0].camp === 'J' && !c.inter[0].reussi && c.inter[1].camp === 'K' && c.inter[1].reussi && c.inter[1].lourd
        && dansPas(c.inter[1].t - m.t, 5) && Math.abs(c.inter[1].duree - 2) < 0.011 && dansPas(m.abattuA, 7) && c.impacts.length === 0
        && P.bZ.para.stock === 1 && bK.para.stock === 1 && c.issues[c.issues.length - 1][1] === 'reussie' && c.msg('J', /Notre allié a abattu/) === 1,
        {inter:c.inter, missile:m, impacts:c.impacts, issues:c.issues, stocks:[P.bZ.para.stock, bK.para.stock]});
      else V('lot B, alliés : J abat à 5 s, K n’a pas à tirer (munition gardée) et compte le missile abattu par son allié',
        c.inter.length === 1 && c.inter[0].camp === 'J' && c.impacts.length === 0 && bK.para.stock === 2 && camps.K.interception && Object.values(camps.K.interception.resultats)[0].parAllie === 1,
        {inter:c.inter, stockK:bK.para.stock});
    }
    // 10. Ordinateur face au lot B (sans en jouer lui-même, étape 1) : il autorise s'il a une munition de Zénith, refuse
    //     sinon ; une partie courte où il subit un tir lourd se déroule sans erreur, réserves jamais négatives.
    {
      const P = prepa({lourd:true}), bK = poser('zenith', 'K', {x:P.cible.x, y:P.cible.y + 200});
      bK.para.stock = 0;
      executerOrdre('I', {type:'tirGalerie', id:P.gI.id, x:P.cible.x, y:P.cible.y});
      const pK0 = Object.values(camps.K.interception.propositions)[0];
      scene();
      const qK = qg('K'), gI = poser('terrier', 'I'), zK = poser('zenith', 'K'); zK.para.stock = 1; gI.gal.lourd = 1;
      executerOrdre('I', {type:'tirGalerie', id:gI.id, x:qK.x, y:qK.y});
      const pK1 = Object.values(camps.K.interception.propositions)[0];
      poser('usine', 'K', {x:qK.x, y:qK.y - 220}); poser('parasol', 'K', {x:qK.x + 200, y:qK.y});
      confierAOrdinateur('K', 'difficile'); confierAOrdinateur('I', 'ultra');
      etatIA('K').premiereVague = Infinity; etatIA('I').premiereVague = Infinity;
      let resMin = Infinity, erreur = null;
      try { for(let k = 0; k < Math.round(60/DT); k++){ miseAJour(DT); for(const id of ['I', 'K']) resMin = Math.min(resMin, camps[id].reserves); } }
      catch(err){ erreur = err.message; }
      V('lot B, ordinateur : autorise la Zénith s’il a une munition, refuse sinon ; 60 s de jeu après un tir lourd (Difficile et Ultra) sans erreur, réserves ≥ 0',
        pK0 && pK0.reponse === false && pK0.genre === 'zenith' && pK1 && pK1.reponse === true && erreur === null && resMin >= 0, {sansMunition:pK0 && pK0.reponse, avecMunition:pK1 && pK1.reponse, erreur, resMin:Math.round(resMin)});
    }
    // 11. Case décochée, en ligne réglage décoché (refus), en ligne réglage coché (listes, code réseau, table), mission.
    //     (22 novembre 2026, étape « jeu en ligne » : le lot B passe en ligne au choix de l'hôte.)
    scene();
    {
      const q = qg('J'), o = unite('technicien', 'J', q.x, q.y + 110);
      poser('usine', 'J', {x:q.x, y:q.y - 220});
      const z = poser('zenith', 'J'), gJ = poser('aiguille', 'J');
      const pc = trouverEmplacement('zenith', {x:q.x + 300, y:q.y + 250});
      z.mort = true;   // (pour que la limite d'une par camp ne masque pas le refus de construction)
      const photo0 = photoEtat(), res = [], galEnLigneAvant = galeriesEnLigne;
      for(const [opt, mr, rm] of [[false, null, null], [true, 'hote', 'hote'], [true, 'invite', 'invite'], [true, 'echo', null]]){
        optionGaleries = opt; modeReseau = mr; roleMonde = rm; galeriesEnLigne = false;
        const a = executerOrdre('J', {type:'fabriquerMissileLourd', id:gJ.id});
        z.mort = false; const m = executerOrdre('J', {type:'fabriquerMunition', id:z.id}); z.mort = true;
        const c = mr === 'invite' ? null : executerOrdre('J', {type:'construire', bat:'zenith', c:pc.c, r:pc.r, ouvrierIds:[o.id]});
        const listes = ['halden', 'karsk'].map(f => batimentsConstructibles(FACTIONS[f]));
        res.push({mode:mr, actif:galeriesActives(), lourd:a.ok ? 'ACCEPTÉ' : a.motif, munition:m.ok ? 'ACCEPTÉ' : m.motif,
          construire:c ? (c.ok ? 'ACCEPTÉ' : c.motif) : '-', zenithAbsente:listes.every(l => !l.includes('zenith'))});
        optionGaleries = true; modeReseau = reseauAvant; roleMonde = roleAvant; galeriesEnLigne = galEnLigneAvant;
      }
      const inchange = photoEtat() === photo0;
      const coche = [];
      for(const [mr, rm] of [['hote', 'hote'], ['invite', 'invite'], ['echo', null]]){
        modeReseau = mr; roleMonde = rm; galeriesEnLigne = true;
        coche.push({mode:mr, actif:galeriesActives(), listes:['halden', 'karsk'].every(f => batimentsConstructibles(FACTIONS[f]).slice(-1)[0] === 'zenith')});
        modeReseau = reseauAvant; roleMonde = roleAvant; galeriesEnLigne = galEnLigneAvant;
      }
      z.mort = false;
      const table = tablesReseau().batiments, om = ordreVersReseau({type:'fabriquerMissileLourd', id:gJ.id});
      V('lot B, case décochée et en ligne réglage décoché (hôte, invité, écho) : missile lourd, munition de Zénith et Zénith refusés, Zénith absente des listes ; état inchangé',
        res.every(r => !r.actif && r.lourd === MOTIF_SANS_GALERIES && r.munition === MOTIF_SANS_GALERIES && r.construire !== 'ACCEPTÉ' && r.zenithAbsente) && inchange, {res});
      V('lot B, en ligne réglage coché : Zénith dans les listes ; code réseau fabLourd dans les deux sens ; Zénith en dernier dans la table des bâtiments (indices d’avant inchangés)',
        coche.every(c => c.actif && c.listes) && om && om.o === 'fabLourd' && om.id === gJ.id && ordreDepuisReseau(om).type === 'fabriquerMissileLourd'
        && table[table.length - 1] === 'zenith' && table.join() === Object.keys(BATIMENTS).join(), {coche, om, table:table.slice(-4)});      V('lot B, mission : Zénith réservée à l’escarmouche', RESERVES_ESCARMOUCHE.batiments.has('zenith') && /!MISSION/.test(String(galeriesActives)), String(galeriesActives));
    }
  }

  // ----------------------------------------------------------------- ordinateur, lot B (22 novembre 2026, cahier § 12.6)
  // Situations posées à la main, appels directs des fonctions de l'ordinateur (déterministe, court).
  function essaisOrdinateurLotB(){
    const batsDe = id => ents.filter(e => e.camp === id && e.est === 'batiment' && !e.mort);
    // 1. Commande du lourd (fabriquerMissileIA) : I (Karsk) face à J, qui a une Parasol terminée et pas de Zénith.
    // (25 novembre 2026 : aucun lourd avant LOURD_IA.apres s de jeu ; les cas d'origine sont posés à 700 s.)
    const essaiCommande = (niveau, reserves, avecParasol, t) => {
      scene(); temps = t == null ? 700 : t;
      confierAOrdinateur('I', niveau); etatIA('I').active = false;
      const gI = poser('terrier', 'I');
      if(avecParasol) poser('parasol', 'J');
      camps.I.reserves = reserves;
      const r0 = camps.I.reserves;
      fabriquerMissileIA(camps.I, batsDe('I'), 0);
      return {niveau, reserves, avecParasol, fabLourd:gI.gal.fabLourd, fabLeger:gI.gal.fab, paye:r0 - camps.I.reserves};
    };
    const cas = [essaiCommande('difficile', 5000, true), essaiCommande('ultra', 5000, true), essaiCommande('difficile', 850, true), essaiCommande('normal', 5000, true), essaiCommande('facile', 5000, true)];
    V('ordinateur lot B : Difficile et Ultra commandent un lourd (800) galerie vide, réserves suffisantes, Parasol adverse sans Zénith ; pas sous 800 + 100 (léger à la place) ; Normale : léger ; Facile : rien',
      cas[0].fabLourd === 1 && cas[0].paye === 800 && cas[1].fabLourd === 1 && cas[2].fabLourd === 0 && cas[2].fabLeger === 1 && cas[3].fabLourd === 0 && cas[3].fabLeger === 1
      && cas[4].fabLourd === 0 && cas[4].fabLeger === 0, cas);
    // 1 bis. Réglage du 25 novembre 2026 : pas de lourd avant 480 s ; ensuite « projet lourd » (épargne, plus de léger).
    {
      const tot = essaiCommande('difficile', 5000, true, 300);
      V('ordinateur lot B, réglage : avant 480 s de jeu, Difficile riche commande un léger, pas un lourd', tot.fabLourd === 0 && tot.fabLeger === 1, tot);
      const projet = niveau => {
        scene(); temps = 700;
        confierAOrdinateur('I', niveau); etatIA('I').active = false;
        const gI = poser('terrier', 'I'); poser('parasol', 'J');
        camps.I.reserves = 600;
        const M = memoireGalerieIA('I');
        const ep0 = projetLourdIA(camps.I, batsDe('I'), [], 0), ouvert = !!M.projetLourd;
        fabriquerMissileIA(camps.I, batsDe('I'), 0);
        const sansLeger = gI.gal.fab === 0 && gI.gal.fabLourd === 0 && camps.I.reserves === 600;
        temps += 2; const ep1 = projetLourdIA(camps.I, batsDe('I'), [], 0);
        camps.I.reserves = 1000; fabriquerMissileIA(camps.I, batsDe('I'), 0);
        const commande = gI.gal.fabLourd === 1 && camps.I.reserves === 200 && !M.projetLourd;
        return {niveau, ep0, ouvert, sansLeger, ep1, commande, journal:M.journal.map(l => l.quoi)};
      };
      const pD = projet('difficile'), pU = projet('ultra'), pN = projet('normal');
      V('ordinateur lot B, réglage : après 480 s, galerie vide et Parasol adverse sans Zénith, Difficile et Ultra ouvrent un projet lourd (aucun léger, épargne de 8 par s), puis commandent le lourd à 800 + 100 ; Normale : aucun projet, un léger',
        pD.ouvert && pD.sansLeger && pD.ep0 === 0 && pD.ep1 === 16 && pD.commande && pU.ouvert && pU.sansLeger && pU.commande && !pN.ouvert && !pN.sansLeger && !pN.commande, {pD, pU, pN});
      scene(); temps = 700;
      confierAOrdinateur('I', 'difficile'); etatIA('I').active = false;
      const gI = poser('terrier', 'I'); poser('parasol', 'J');
      camps.I.reserves = 600;
      const M = memoireGalerieIA('I');
      projetLourdIA(camps.I, batsDe('I'), [], 0);
      temps += 241; const epA = projetLourdIA(camps.I, batsDe('I'), [], 0), abandonne = !M.projetLourd;
      fabriquerMissileIA(camps.I, batsDe('I'), 0);
      const leger = gI.gal.fab;
      gI.gal.fab = 0; temps += 10; projetLourdIA(camps.I, batsDe('I'), [], 0);
      V('ordinateur lot B, réglage : projet lourd abandonné après 240 s sans la somme (retour au léger), aucun nouveau projet pendant la pause de 180 s',
        abandonne && epA === 0 && leger === 1 && !M.projetLourd, {abandonne, epA, leger, pause:M.lourdPauseT, journal:M.journal.map(l => l.quoi)});
    }
    // 2. Justification par la cible, sans Parasol adverse : un groupe de bâtiments serrés (le rayon du lourd en prend
    //    davantage) le justifie ; une Zénith adverse ne retire pas la justification par la valeur.
    scene();
    {
      confierAOrdinateur('I', 'difficile'); etatIA('I').active = false;
      const gI = poser('terrier', 'I'), q = qg('J');
      for(const [dx, dy] of [[-150, 0], [150, 0], [0, 150], [0, -150]]) poser('caserne', 'J', {x:q.x + dx, y:q.y + dy});
      const G = gI.def.galerie, L = reglagesGalerieIA('I').lourd;
      const leger = meilleureZoneGalerie('I', G, 2, 0), lourd = meilleureZoneGalerie('I', G.lourd, 1, 0, CYCLE_GALERIE.departs[0] + G.lourd.vol);
      const ok = lourdJustifieIA('I', G, L);
      V('ordinateur lot B : justification par la valeur (rayon du lourd contre rayon du léger, facteur 1,5)', ok === (lourd.valeur >= 1.5*leger.valeur) && lourd.valeur > 0,
        {leger:Math.round(leger.valeur), lourd:Math.round(lourd.valeur), justifie:ok});
      // 3. Tir du lourd (tirGalerieIA) : un lourd prêt part au rayon du lourd (journal « tirLourd »), cycle lourd.
      gI.gal.lourd = 1;
      tirGalerieIA('I', batsDe('I'));
      const J = memoireGalerieIA('I').journal, t = J.filter(l => l.quoi === 'tirLourd');
      V('ordinateur lot B : un lourd prêt part (tirGalerieIA), cycle lourd ouvert, cible au rayon du lourd', t.length === 1 && gI.gal.cycleLourd === true && gI.gal.n === 1 && gI.galLourd === true,
        {journal:J.slice(-2), cycleLourd:gI.gal.cycleLourd});
    }
    // 4. Zénith : I a sa galerie, sa Parasol, un radar ; rien avant une ouverture lourde adverse, puis la Zénith et une
    //    munition (Difficile) ; Normale : jamais. J ouvre sa galerie pour un tir lourd hors de la base de I.
    const essaiZenith = niveau => {
      scene();
      const qI = qg('I');
      poser('usine', 'I', {x:qI.x, y:qI.y - 220}); poser('terrier', 'I'); const par = poser('parasol', 'I', {x:qI.x + 200, y:qI.y});
      par.para.stock = 2; poser('radar', 'I', {x:qI.x - 240, y:qI.y + 200});
      const gJ = poser('aiguille', 'J');
      confierAOrdinateur('I', niveau); etatIA('I').premiereVague = Infinity;
      const zen = () => ents.filter(e => e.camp === 'I' && estZenith(e) && !e.mort);
      pas(60);
      const avant = zen().length;
      gJ.gal.lourd = 1;
      const tir = executerOrdre('J', {type:'tirGalerie', id:gJ.id, x:LARG/2, y:HAUT/2});
      const vu = !!(etatsIA.I.defense && etatsIA.I.defense.lourdVu);
      const t = jusqua(() => zen().some(z => !z.enCours) && zen()[0].para.stock + zen()[0].para.fab >= 1, 240);
      const z = zen()[0];
      return {niveau, avant, tir:tir.ok, vu, delai:t === null ? null : r1(t), zenith:zen().length, munitions:z ? z.para.stock + z.para.fab : 0,
        journal:(etatsIA.I.defense || {journal:[]}).journal.map(l => l.t + ' ' + l.quoi + ' ' + (l.type || ''))};
    };
    const zD = essaiZenith('difficile'), zN = essaiZenith('normal');
    V('ordinateur lot B : Difficile bâtit sa Zénith seulement après une ouverture lourde adverse (alerte publique), puis une munition ; Normale jamais',
      zD.avant === 0 && zD.tir && zD.vu && zD.delai !== null && zD.zenith === 1 && zD.munitions === 1 && zN.avant === 0 && zN.vu && zN.zenith === 0, {difficile:zD, normale:zN});
    // 5. Ultra : défense légère complète (Parasol, 3 radars, 2 munitions), armée pas en retard → Zénith sans tir lourd vu.
    scene();
    {
      const qI = qg('I');
      poser('usine', 'I', {x:qI.x, y:qI.y - 220}); poser('terrier', 'I'); const par = poser('parasol', 'I', {x:qI.x + 200, y:qI.y}); par.para.stock = 2;
      for(const [dx, dy] of [[-240, 200], [240, 200], [0, 300]]) poser('radar', 'I', {x:qI.x + dx, y:qI.y + dy});
      poser('aiguille', 'J');
      confierAOrdinateur('I', 'ultra'); etatIA('I').premiereVague = Infinity;
      // (Ultra, riche, enchaîne les chantiers de son plan ; la défense attend qu'aucun chantier ne soit en cours.)
      const t = jusqua(() => ents.some(e => e.camp === 'I' && estZenith(e) && !e.mort), 600);
      V('ordinateur lot B : Ultra bâtit sa Zénith dès sa défense légère complète, sans tir lourd vu', t !== null && !(etatsIA.I.defense && etatsIA.I.defense.lourdVu),
        {delai:t === null ? null : r1(t), journal:(etatsIA.I.defense || {journal:[]}).journal.map(l => l.t + ' ' + l.quoi + ' ' + (l.type || ''))});
    }
  }

  // Parties d'ordinateurs du lot B (testerDefense('lotB'), 22 novembre 2026) : 900 s à graine fixe, case cochée, aucune
  // erreur, réserves jamais négatives, contrôle anti-triche à 0 ; les comptes (lourds, Zénith) sont rendus dans le
  // détail, mesurés sans rien forcer.
  function essaisPartiesLotB(){
    for(const [nom, graine] of PARTIES_LOT_B){
      if(typeof numero === 'number' && PARTIES_LOT_B.findIndex(x => x[0] === nom && x[1] === graine) !== numero) continue;
      const r = partieDefense(nom, graine, 900);
      const comptes = Object.fromEntries(Object.entries(r.camps).map(([id, c]) => [id, c.niveau + ' ' + c.faction + ' : lourds ' + c.lourdsCommandes + ' commandés, ' + c.lourdsTires + ' tirés ; Zénith ' + (c.zenith.join('/') || '—') +
        ' ; intercepteurs Zénith ' + c.intercepteurs.zenith]));
      V('parties lot B ' + nom + ' (graine ' + graine + ', 900 s) : aucune erreur, sans triche (0 / 0), réserves ≥ 0, aucune faute',
        !r.erreur && r.fautes.length === 0 && Object.values(r.camps).every(c => /^0 \/ 0 \//.test(c.triche) && c.resMin >= 0), {comptes, ligne:ligneDefense(r), fautes:r.fautes});
    }
  }

  // ----------------------------------------------------------------- parties d'ordinateurs
  // Parties de 900 s à graine fixe, option cochée, où l'ordinateur gère seul galeries et défenses. Graines choisies
  // le 19 novembre 2026 pour que chaque partie montre ce qu'elle doit montrer (sujets : camps qui doivent bâtir leur
  // batterie ; tir : au moins un intercepteur tiré dans la partie).
  function essaisParties(){
    const parties = PARTIES_DEFENSE;
    for(const P of parties){
      if(typeof numero === 'number' && parties.indexOf(P) !== numero) continue;
      const r = partieDefense(P.nom, P.graine, 900);
      const nom = P.nom + ' (graine ' + P.graine + ', 900 s)';
      const bilan = P.sujets.map(id => ({camp:id, parasol:r.camps[id].parasol, radars:r.camps[id].radars, munitions:r.camps[id].munitions, intercepteurs:r.camps[id].intercepteurs}));
      const tirs = Object.values(r.camps).reduce((s, c) => s + c.intercepteurs.tires, 0);
      V('partie ' + nom + ' : ' + P.sujets.join(' et ') + (P.sujets.length > 1 ? ' bâtissent leur batterie et leurs radars, commandent' : ' bâtit sa batterie et ses radars, commande') + ' des munitions' + (P.tir ? ' ; au moins un intercepteur tiré' : ''),
        !r.erreur && bilan.every(b => b.parasol.length >= 1 && b.radars.length >= 1 && b.munitions >= 1) && (!P.tir || tirs >= 1), {bilan, tirs, ligne:ligneDefense(r)});
      V('partie ' + nom + ' : sans triche (écart 0, aucune unité sans commande, réserves ≥ 0), batterie jamais avant une galerie hostile, rien chez Facile, aucune erreur',
        !r.erreur && r.fautes.length === 0 && Object.values(r.camps).every(c => /^0 \/ 0 \//.test(c.triche) && c.resMin >= 0), {fautes:r.fautes, triche:Object.fromEntries(Object.entries(r.camps).map(([id, c]) => [id, c.triche + ', min ' + c.resMin]))});
    }
  }
}
window.testerDefense = testerDefense;
// Parties d'essai de testerDefense('parties') (affrontement de AFFRONTEMENTS_GALERIES, graine, camps qui doivent
// bâtir, intercepteur attendu). Graines : voir le commentaire de essaisParties.
// Relevé du 19 novembre 2026 (partieDefense, 900 s) : DH-NK, NH-NK, UH-DK graines 1 à 6 ; UH-UK, UK-DH 1 à 8 ;
// quatre 1 à 6. Retenues : DH-DK 25 (galerie de J à 454 s, batterie de I dans la seconde, deux radars, deux missiles
// abattus sur deux), NH-NK 4 (galerie de I à 595 s, batterie de J à 616 s, un radar, un intercepteur manqué) et
// quatre 3 (galerie de J à 449 s ; I et K bâtissent, K abat un missile sur deux). Aucune partie relevée ne montre
// Ultra bâtir radars et munitions (UH-UK 7 : batterie de I à 871 s seulement) : Ultra n'est donc pas couvert par ces
// parties d'essai (il passe par les mêmes fonctions que Normale et Difficile).
// Rechoisies le 20 novembre 2026 (l'ordinateur bâtit désormais sa galerie avant sa défense, sauf tir déjà subi ;
// relevé : DH-DK 22 à 24, NH-NK 1 à 10, quatre 1 à 8). Retenues : DH-DK 24 (galeries à 469 et 492 s, batteries à
// 516 et 594 s, deux radars chacun, 4 intercepteurs dont 3 réussis), NH-NK 6 (galeries à 588 et 637 s, batteries
// à 654 et 741 s, un radar chacun, un intercepteur réussi) et quatre 2 (J, sans galerie, subit deux tirs de K puis
// bâtit batterie et deux radars : la défense déclenchée par un tir subi ; aucun tir après, donc pas d'intercepteur).
// Vu dans ce relevé et pas corrigé : NH-NK 7 et 8, DH-DK 22, un ordinateur sans galerie subit un ou deux tirs en fin
// de partie et ne bâtit pas de batterie avant 900 s.
// Parties du lot B (testerDefense('lotB')) : Difficile contre Difficile, Ultra contre Difficile, quatre camps.
const PARTIES_LOT_B = [['DH-DK', 1], ['DH-DK', 2], ['UH-DK', 1], ['UK-DH', 1], ['quatre', 1]];
const PARTIES_DEFENSE = [
  {nom:'DH-DK', graine:24, sujets:['J', 'I'], tir:true},
  {nom:'NH-NK', graine:6, sujets:['J', 'I'], tir:true},
  {nom:'quatre', graine:2, sujets:['J'], tir:false},
];
window.PARTIES_DEFENSE = PARTIES_DEFENSE;
// =====================================================================
//  Mesures de l'ordinateur Ultra (21 novembre 2026, travaux/ia-ultra/CAHIER.md). Outil de mesure seulement :
//  les fonctions d'ordre de l'ordinateur sont enveloppées le temps d'une partie (remises ensuite) ; les
//  enveloppes ne font que lire l'état (aucun appel à Math.random, aucune écriture dans les entités ni dans
//  etatsIA) : la partie est la même avec et sans mesure (contrôle : verifierNeutraliteUltra).
//  Définitions du cahier, pour les seules unités armées au sol d'un camp Ultra :
//   - destination d'une unité (évaluée après chaque passage de majIA) : sa cible si elle la poursuit (hors de
//     portée), sinon le point de son ordre (aller, attaque-déplacement, attaquer, chemin), sinon son point de
//     repos si elle y retourne ; inchangée tant qu'elle tire à portée ;
//   - demi-tour : unité engagée (rôle 'assaut' ou 'diversion' au pas précédent ou au pas courant) dont la
//     destination change de plus de 200 px avec plus de 120° entre l'ancienne et la nouvelle direction (vues
//     de sa position) ; cause : le dernier code qui a changé l'ordre (ou la cible, si la destination vient de
//     la cible ou si la cible a changé après l'ordre) ; « voulu » : retraite générale, repli d'un blessé,
//     esquive, défense de notre base ;
//   - va-et-vient : demi-tour (tous motifs) d'une unité qui en a déjà fait un dans les 20 s précédentes ;
//   - assaut avorté : assaut (passage de 'regroupe' à 'diversion' ou 'assaut') terminé sans un seul tir de ses
//     unités, et relancé dans les 60 s ;
//   - coût d'une réflexion : durée de majIACamp pour un camp Ultra, temps des enveloppes retiré (ms).
//  En plus (hors cahier, pour le diagnostic) : retournements « moteur », une unité engagée qui repart à plus
//  de 120° de sa marche de la seconde précédente sans aucun changement d'ordre depuis 2 s (poursuite d'une
//  cible, ou trajet : chemin recalculé, poussée entre unités).
//  Ex. : mesureUltra([{id:'J', faction:'halden', equipe:'A', niveau:'ultra'}, {id:'I', faction:'karsk', equipe:'B',
//        niveau:'difficile'}], 1500, {graine:1, pas:1/30, galeries:false})
//  opts : graine (hasard du jeu), pas (nombre ; 1/30 par défaut), irregulier (graine d'un générateur à part :
//  pas tirés entre 1/60 et 1/20 s), galeries (case « Galeries de tir »), trace (true : liste des demi-tours et
//  retournements), suivre (numéro d'unité : trace de cette unité toutes les 0,25 s), sansMesure (partie nue,
//  pour la comparaison d'empreinte).
// =====================================================================
const FONCTIONS_ORDRES_ULTRA = ['majIACamp', 'analyserUltra', 'esquiverRayon', 'economieIA', 'majIAAviation', 'majUltra', 'esquiverZonesUltra',
  'eloignerDuVaisseauUltra', 'replierBlessesUltra', 'defendreUltra', 'gardesChampUltra', 'harcelerUltra', 'attaquerUltra',
  'combattreUltra', 'soutenirUltra', 'riposteGalerieIA', 'pouvoirsUltra', 'tirGalerieIA', 'esquiveGalerieIA'];
const CAUSES_VOULUES_ULTRA = ['replierBlessesUltra', 'esquiverZonesUltra', 'esquiveGalerieIA', 'esquiverRayon', 'eloignerDuVaisseauUltra',
  'attaquerUltra:retraite générale', 'defendreUltra:base menacée'];
function mesureUltra(liste, duree, opts){
  opts = opts || {};
  duree = duree || 1500;
  const ultras = new Set(liste.filter(k => k.niveau === 'ultra').map(k => k.id));
  const M = {demiTours:0, voulus:0, parCause:{}, vaEtVient:0, unitesVaEtVient:new Set(), pairesVaEtVient:{}, retournementsMoteur:{},
    horsAssaut:{}, vaEtVientHorsAssaut:0, collecteursBloques:{}, blocageMax:{}, premierBlocage:null, fugaces:0, assauts:[], couts:[], pics:[], tempsFn:{}, trace:[], suivi:[], transitions:[]};
  let campCourant = null;   // camp Ultra dont la réflexion est en cours (temps par fonction)
  const etat = new Map();   // id -> {o, ox, oy, c, ultra, auteurO, tO, auteurC, tC, dest, dernierDT, echant, dernierRet}
  const pile = [];
  let instru = 0;           // ms passées dans les enveloppes (retirées du coût des réflexions)
  const phases = {};        // camp -> phase vue
  const assautEnCours = {}; // camp -> enregistrement d'assaut
  const S_ = id => etatsIA[id] && etatsIA[id].ultra;
  const suivies = () => ents.filter(e => ultras.has(e.camp) && e.est === 'unite' && !e.mort && e.def.arme && !e.def.ouvrier && !e.def.collecteur && !e.def.aerien);
  const engage = r => r === 'assaut' || r === 'diversion';
  // Sous-cause d'un changement d'ordre ou de cible, selon le code qui l'a fait (pre : état relevé à l'entrée).
  const detail = (nom, u, quoi, pre) => {
    const o = u.ordre;
    if(nom === 'attaquerUltra'){
      const S = S_(u.camp), ph0 = pre && pre.phase[u.camp], ph1 = S && S.phase;
      if(quoi === 'cible') return 'cible';
      if(o && o.type === 'aller' && ph0 !== 'retraite' && ph1 === 'retraite') return 'retraite générale';
      if(ph0 === 'retraite') return 'retraite (vers le rassemblement)';
      if(u.ultra === 'diversion') return 'diversion';
      if(o && o.type === 'aller') return 'rassemblement';
      if(o && o.type === 'attaqueDeplacement' && u.ultra === 'assaut'){
        const b = pre && pre.bary[u.camp];
        return b && Math.hypot(o.x - b.x, o.y - b.y) < 120 ? 'marche : rejoindre le barycentre' : 'marche : point d’étape';
      }
      return o ? 'autre ' + o.type : 'ordre effacé';
    }
    if(nom === 'combattreUltra') return quoi === 'ordre' && o && o.type === 'aller' && u.ultraRecul === temps ? 'recul longue portée' : quoi === 'cible' ? 'changement de cible' : 'autre';
    if(nom === 'defendreUltra') return (S_(u.camp) && S_(u.camp).menace > 0) ? 'base menacée' : 'base alliée';
    if(nom === 'harcelerUltra') return o && o.type === 'aller' ? 'repli ou détour' : 'harcèlement';
    if(nom === 'replierBlessesUltra') return o ? 'repli' : 'fin du repli';
    if(nom === 'moteur'){
      if(quoi === 'cible') return u.cible ? 'cible prise' : 'cible perdue';
      return o ? 'ordre ' + o.type : 'ordre accompli';
    }
    return quoi;
  };
  // Relève les changements d'ordre et de cible depuis le dernier relevé et les attribue à « nom ».
  const rattraper = (nom, pre) => {
    const t0 = performance.now();
    for(const u of suivies()){
      let s = etat.get(u.id);
      if(!s){ s = {o:u.ordre, ox:u.ordre && u.ordre.x, oy:u.ordre && u.ordre.y, c:u.cible, ultra:u.ultra, auteurO:'création', tO:temps, auteurC:'création', tC:temps, dest:null, dernierDT:[], echant:[], dernierRet:-99}; etat.set(u.id, s); continue; }
      const o = u.ordre;
      if(o !== s.o || (o && (o.x !== s.ox || o.y !== s.oy))){ s.auteurO = nom + ':' + detail(nom, u, 'ordre', pre); s.tO = temps; s.o = o; s.ox = o && o.x; s.oy = o && o.y; }
      if(u.cible !== s.c){ s.auteurC = nom + ':' + detail(nom, u, 'cible', pre); s.tC = temps; s.c = u.cible; }
    }
    // Phases des camps Ultra (assauts lancés, terminés).
    for(const id of ultras){
      const S = S_(id); if(!S) continue;
      const p0 = phases[id], p1 = S.phase;
      if(p0 === p1) continue;
      phases[id] = p1;
      M.transitions.push({t:+temps.toFixed(1), camp:id, de:p0, vers:p1, par:nom});
      if((p0 === 'regroupe' || p0 === undefined) && (p1 === 'assaut' || p1 === 'diversion')){
        const membres = new Set(ents.filter(e => e.camp === id && !e.mort && (e.ultra === 'assaut' || e.ultra === 'diversion')).map(e => e.id));
        const A = {camp:id, debut:+temps.toFixed(1), fin:null, finPar:null, vers:null, tirs:0, membres, n:membres.size, valeur:Math.round(S.valeurDepart || 0),
          cible:S.cible ? S.cible.type : null};
        assautEnCours[id] = A; M.assauts.push(A);
      } else if((p0 === 'assaut' || p0 === 'diversion') && (p1 === 'retraite' || p1 === 'regroupe') && assautEnCours[id]){
        const A = assautEnCours[id]; A.fin = +temps.toFixed(1); A.finPar = nom; A.vers = p1; assautEnCours[id] = null;
      }
    }
    instru += performance.now() - t0;
  };
  const destination = u => {
    const c = u.cible;
    if(c && !c.mort){
      const d = distBord(u, c), portee = u.def.porteeAir && enVol(c) ? u.def.porteeAir : u.def.portee;
      // Poursuite : le point où elle arrivera à portée (sur la droite qui la mène à sa cible), pas la cible
      // elle-même (une cible à 10 px de la portée ne fait presque pas bouger l'unité).
      if(d > portee){ const dc = Math.hypot(c.x - u.x, c.y - u.y) || 1, k = Math.min(1, (d - portee + 10)/dc); return {x:u.x + (c.x - u.x)*k, y:u.y + (c.y - u.y)*k, src:'cible'}; }
      return 'garde';
    }
    const o = u.ordre;
    if(o){
      if(o.type === 'aller' || o.type === 'attaqueDeplacement') return {x:o.x, y:o.y, src:'ordre'};
      if(o.type === 'attaquer' && o.cible) return {x:o.cible.x, y:o.cible.y, src:'ordre'};
      if(o.type === 'chemin'){ const p = o.points[o.i]; return p ? {x:p.x, y:p.y, src:'ordre'} : null; }
      return null;
    }
    if(u.retourRepos && u.repos) return {x:u.repos.x, y:u.repos.y, src:'repos'};
    return null;
  };
  const ajouter = (T, k) => { T[k] = (T[k] || 0) + 1; };
  // Collecteurs d'Ultra immobiles (diagnostic, 21 novembre 2026 : six collecteurs coincés tête-bêche dans un
  // couloir, revenu nul pendant des minutes) : relevé toutes les secondes ; un collecteur qui a un ordre de
  // récolte, ne charge ni ne décharge et n'a pas bougé de 8 px en 10 s compte comme bloqué (secondes cumulées).
  const bloc = new Map(); let blocT = 0;
  const releverCollecteurs = () => {
    if(temps - blocT < 1) return; blocT = temps;
    for(const c of ents){
      if(c.mort || !c.def.collecteur || !camps[c.camp]) continue;   // tous les camps (comparaison avec l'adversaire)
      const b = bloc.get(c.id) || {pos:[], bloqueS:0};
      bloc.set(c.id, b);
      b.pos.push({t:temps, x:c.x, y:c.y}); if(b.pos.length > 11) b.pos.shift();
      const p0 = b.pos[0];
      const bloque = b.pos.length === 11 && c.ordre && c.ordre.type === 'recolter' && !c.travaille && Math.hypot(c.x - p0.x, c.y - p0.y) < 8;
      b.suite = bloque ? (b.suite || 0) + 1 : 0;   // secondes de blocage d'affilée (après les 10 s du critère)
      if(b.suite > (M.blocageMax[c.camp] || 0)) M.blocageMax[c.camp] = b.suite;
      if(bloque){
        b.bloqueS++; M.collecteursBloques[c.camp] = (M.collecteursBloques[c.camp] || 0) + 1;
        if(!M.premierBlocage && ultras.has(c.camp)) M.premierBlocage = {t:Math.round(temps), camp:c.camp, id:c.id, x:Math.round(c.x), y:Math.round(c.y)};
      }
    }
  };
  // Demi-tour confirmé (nouvelle destination tenue 0,5 s) : compté, avec sa cause, au moment où il a eu lieu.
  const confirmer = (u, s, K) => {
    const T = K.t, cause = K.cause, A = K.A, D = K.D;
    if(!K.eng){
      // Hors assaut (défense, réserve, harcèlement) : compté à part, pour le diagnostic seulement.
      ajouter(M.horsAssaut, (K.role || 'sans rôle') + ' / ' + cause);
      s.dernierHA = (s.dernierHA || []).filter(t => T - t <= 20);
      if(s.dernierHA.length) M.vaEtVientHorsAssaut++;
      s.dernierHA.push(T);
      if(opts.trace && M.trace.length < 800) M.trace.push({quoi:'demi-tour hors assaut', t:+T.toFixed(2), camp:u.camp, id:u.id, type:u.type, x:K.x, y:K.y,
        de:[Math.round(A.x), Math.round(A.y)], vers:[Math.round(D.x), Math.round(D.y)], cause, role:K.role, phase:K.phase});
      return;
    }
    const voulu = CAUSES_VOULUES_ULTRA.some(v => cause === v || cause.startsWith(v + ':'));
    M.demiTours++; if(voulu) M.voulus++;
    ajouter(M.parCause, cause);
    s.dernierDT = s.dernierDT.filter(x => T - x.t <= 20);
    let vev = false;
    if(s.dernierDT.length){ M.vaEtVient++; M.unitesVaEtVient.add(u.id); ajouter(M.pairesVaEtVient, s.dernierDT[s.dernierDT.length - 1].cause + ' → ' + cause); vev = true; }
    s.dernierDT.push({t:T, cause});
    if(opts.trace && M.trace.length < 800) M.trace.push({quoi:'demi-tour', t:+T.toFixed(2), camp:u.camp, id:u.id, type:u.type, x:K.x, y:K.y,
      de:[Math.round(A.x), Math.round(A.y)], vers:[Math.round(D.x), Math.round(D.y)], angle:Math.round(K.ang*180/Math.PI), cause, voulu, vaEtVient:vev,
      phase:K.phase, role:K.role, pv:K.pv});
  };
  // Après chaque passage de majIA : destinations, demi-tours, va-et-vient, retournements « moteur ».
  const evaluer = () => {
    const t0 = performance.now();
    releverCollecteurs();
    releverEco();
    for(const u of suivies()){
      const s = etat.get(u.id); if(!s) continue;
      const eng = engage(s.ultra) || engage(u.ultra);
      const D = destination(u);
      if(D !== 'garde'){
        // Demi-tour en attente de confirmation : il ne compte que si la nouvelle destination tient 0,5 s. Une
        // destination remplacée aussitôt (cible détruite, retour d'un pas vers un ordre périmé, puis nouvel ordre
        // au passage suivant de l'ordinateur) ne fait pas tourner l'unité : elle est notée « fugace », et l'ancienne
        // destination est rétablie pour la comparaison suivante.
        if(s.cand){
          const K = s.cand;
          if(D && Math.hypot(D.x - K.D.x, D.y - K.D.y) > 200 && temps - K.t < 0.5){ M.fugaces++; s.dest = K.A; s.destT = K.tA; s.cand = null; }
          else if(temps - K.t >= 0.5){ confirmer(u, s, K); s.cand = null; }
        }
        // Ancienne destination : la dernière connue, gardée 3 s après un ordre accompli (un recul de 150 px suivi
        // d'un nouvel ordre vers l'avant est un aller-retour). Ancienne direction : vers elle, ou, si l'unité y est
        // déjà (moins de 60 px), sa marche de la dernière seconde.
        const A = s.dest && temps - s.destT <= 3 ? s.dest : null;
        let dirA = null;
        if(A){
          if(Math.hypot(A.x - u.x, A.y - u.y) > 60) dirA = Math.atan2(A.y - u.y, A.x - u.x);
          else { const E = s.echant, a = E[E.length - 3], b = E[E.length - 1]; if(a && b && Math.hypot(b.x - a.x, b.y - a.y) > 15) dirA = Math.atan2(b.y - a.y, b.x - a.x); }
        }
        if(!s.cand && A && D && dirA !== null && Math.hypot(D.x - A.x, D.y - A.y) > 200 && Math.hypot(D.x - u.x, D.y - u.y) > 60){
          const ang = Math.abs(diffAngle(dirA, Math.atan2(D.y - u.y, D.x - u.x)));
          if(ang > Math.PI*2/3){
            // Cible finie (détruite, perdue) et retour au point d'un ordre plus ancien que la cible : la cause est cet
            // ordre resté en place pendant la poursuite (« ordre périmé »), pas le code qui avait choisi la cible.
            const cause = D.src === 'repos' ? 'moteur:retour au repos'
              : D.src === 'ordre' && A.src === 'cible' && s.tO < s.tC ? 'moteur:retour à un ordre périmé (' + s.auteurO + ')'
              : D.src === 'cible' || s.tC > s.tO ? s.auteurC : s.auteurO;
            s.cand = {t:temps, A, tA:s.destT, D, ang, cause, eng, role:s.ultra || u.ultra || null, phase:S_(u.camp) && S_(u.camp).phase,
              x:Math.round(u.x), y:Math.round(u.y), pv:Math.round(100*u.pv/u.pvMax)};
          }
        }
        if(D){ s.dest = D; s.destT = temps; }
      }
      // Retournement « moteur » : échantillons de position toutes les 0,5 s (2 s gardées).
      const E = s.echant;
      if(!E.length || temps - E[E.length - 1].t >= 0.5){
        E.push({t:temps, x:u.x, y:u.y}); if(E.length > 5) E.shift();
        if(E.length === 5 && eng && temps - s.tO > 2 && temps - s.dernierRet > 2){
          const ax = E[2].x - E[0].x, ay = E[2].y - E[0].y, bx = E[4].x - E[2].x, by = E[4].y - E[2].y;
          const v = u.def.vitesse*0.35;   // au moins 35 % de sa vitesse sur chaque seconde
          if(Math.hypot(ax, ay) > v && Math.hypot(bx, by) > v){
            const ang = Math.abs(diffAngle(Math.atan2(ay, ax), Math.atan2(by, bx)));
            if(ang > Math.PI*2/3){
              const k = (u.cible || temps - s.tC < 2) ? 'poursuite ou changement de cible' : 'trajet (chemin, poussée)';
              ajouter(M.retournementsMoteur, k); s.dernierRet = temps;
              if(opts.trace && M.trace.length < 600) M.trace.push({quoi:'retournement moteur', t:+temps.toFixed(2), camp:u.camp, id:u.id, type:u.type, x:Math.round(u.x), y:Math.round(u.y), cause:k,
                cible:u.cible ? u.cible.type + '#' + u.cible.id : null, ordre:u.ordre ? u.ordre.type : null});
            }
          }
        }
      }
      s.ultra = u.ultra;
      if(opts.suivre === u.id && (!M.suivi.length || temps - M.suivi[M.suivi.length - 1].t >= 0.25))
        M.suivi.push({t:+temps.toFixed(2), x:Math.round(u.x), y:Math.round(u.y), pv:Math.round(u.pv), ordre:u.ordre ? u.ordre.type + (u.ordre.x != null ? ' ' + Math.round(u.ordre.x) + ',' + Math.round(u.ordre.y) : '') : null,
          cible:u.cible ? u.cible.type + '#' + u.cible.id : null, role:u.ultra || null, auteurO:s.auteurO, auteurC:s.auteurC, dest:s.dest ? Math.round(s.dest.x) + ',' + Math.round(s.dest.y) : null,
          phase:S_(u.camp) && S_(u.camp).phase});
    }
    instru += performance.now() - t0;
  };
  // Enveloppes.
  const orig = {majIA:window.majIA, tirer:window.tirer};
  for(const n of FONCTIONS_ORDRES_ULTRA) orig[n] = window[n];
  const releverPre = () => {
    const t0 = performance.now(), pre = {phase:{}, bary:{}};
    for(const id of ultras){
      const S = S_(id); pre.phase[id] = S && S.phase;
      const l = ents.filter(e => e.camp === id && !e.mort && e.ultra === 'assaut');
      pre.bary[id] = barycentre(l);
    }
    instru += performance.now() - t0;
    return pre;
  };
  // Économie et combats (phase 3) : collecte par camp, relevés à 300 et 600 s, morts d'unités armées, unités au contact.
  const campsListe = liste.map(k => k.id), collecte = {}, releves = {}, morts = [], contacts = [];
  let contactT = -1;
  const releverEco = () => {
    for(const T of [180, 300, 360, 540, 600]) if(temps >= T && !releves[T]) releves[T] = Object.fromEntries(campsListe.map(id => [id, {collecte:Math.round(collecte[id] || 0), armee:valeurArmee(id)}]));
    if(temps - contactT < 1) return; contactT = temps;
    const armes = {}; for(const id of campsListe) armes[id] = [];
    for(const e of ents) if(!e.mort && e.est === 'unite' && armes[e.camp] && e.def.arme && !e.def.collecteur && !e.def.ouvrier && !e.def.aerien) armes[e.camp].push(e);
    const l = {t:temps};
    for(const id of campsListe){
      let n = 0; for(const u of armes[id]) if(campsListe.some(o => o !== id && hostile(id, o) && armes[o].some(e => Math.abs(e.x - u.x) < 300 && Math.abs(e.y - u.y) < 300 && Math.hypot(e.x - u.x, e.y - u.y) < 300))) n++;
      l[id] = [n, armes[id].length];
    }
    contacts.push(l);
    // Poursuite inutile (phase 3) : unité d'Ultra qui poursuit une cible hors de portée alors qu'un ennemi qu'elle peut
    // toucher est déjà à portée (unités-secondes).
    if(!opts.poursuite) return;   // (coûteux : seulement sur demande, opts.poursuite)
    for(const id of ultras) for(const u of armes[id] || []){
      const c = u.cible;
      if(!c || c.mort || distBord(u, c) <= u.def.portee) continue;
      if(ents.some(e => !e.mort && e !== c && e.est === 'unite' && peutCibler(u, e) && efficacite(u.def.arme, e) > 0 && distBord(u, e) <= u.def.portee)) poursuiteInutile[id] = (poursuiteInutile[id] || 0) + 1;
    }
  };
  const poursuiteInutile = {};
  orig.majCollecteur = window.majCollecteur; orig.tuer = window.tuer; orig.infliger = window.infliger; orig.creerUnite = window.creerUnite; orig.activerPouvoir = window.activerPouvoir; orig.commanderMissileLourd = window.commanderMissileLourd; orig.construireBatiment = window.construireBatiment;
  // Analyse stratégique (lot « stratégie », 21 novembre 2026) : par camp, collecteurs perdus, dégâts infligés (aux
  // unités et bâtiments ennemis) et coût des unités produites, pouvoirs lancés et valeur qu'ils détruisent.
  const strat = Object.fromEntries(campsListe.map(id => [id, {collecteursPerdus:0, degats:0, degatsBat:0, produit:0, pouvoirs:0, valeurPouvoirs:0}]));
  const installer = () => {
    if(!opts.coutSeul){
      window.majCollecteur = function(u){ const C = camps[u.camp], r0 = C ? C.reserves : 0; const r = orig.majCollecteur.apply(this, arguments); if(C && C.reserves > r0) collecte[u.camp] = (collecte[u.camp] || 0) + C.reserves - r0; return r; };
      window.tuer = function(c, auteur){
        // (1er décembre 2026, lot règles, troisième passe : la mort des unités d'un camp éliminé, tuer(u, null, true),
        // n'est pas une perte au combat : non comptée.)
        if(arguments[2] === true) return orig.tuer.apply(this, arguments);
        if(c && !c.mort && c.est === 'unite' && c.def.arme && !c.def.collecteur && !c.def.ouvrier) morts.push({t:temps, camp:c.camp, v:c.def.cout || 0});
        if(c && !c.mort && c.def.collecteur && strat[c.camp]) strat[c.camp].collecteursPerdus++;
        if(c && !c.mort && auteur && auteur.est === 'pouvoir' && strat[auteur.camp]) strat[auteur.camp].valeurPouvoirs += c.def.cout || 0;
        return orig.tuer.apply(this, arguments);
      };
      window.infliger = function(c, deg, auteur){
        if(c && !c.mort && deg > 0 && auteur && strat[auteur.camp] && auteur.camp !== c.camp){ const v = Math.min(deg, c.pv); if(c.est === 'batiment') strat[auteur.camp].degatsBat += v; else strat[auteur.camp].degats += v; }
        return orig.infliger.apply(this, arguments);
      };
      window.creerUnite = function(type, camp){ const u = orig.creerUnite.apply(this, arguments); if(temps > 0 && strat[camp] && UNITES[type] && UNITES[type].arme && !UNITES[type].collecteur) strat[camp].produit += UNITES[type].cout || 0; return u; };
      window.activerPouvoir = function(camp){ const ok = orig.activerPouvoir.apply(this, arguments); if(ok && strat[camp]) strat[camp].pouvoirs++; return ok; };
      // Défense antimissile, lot B (version 46) : missiles lourds commandés et Batteries Zénith mises en chantier.
      if(typeof orig.commanderMissileLourd === 'function') window.commanderMissileLourd = function(b){ const ok = orig.commanderMissileLourd.apply(this, arguments); if(ok && b && strat[b.camp]) strat[b.camp].lourds = (strat[b.camp].lourds || 0) + 1; return ok; };
      window.construireBatiment = function(camp, type){ const r = orig.construireBatiment.apply(this, arguments); if(r && type === 'zenith' && strat[camp]) strat[camp].zenith = (strat[camp].zenith || 0) + 1; return r; };
    }
    if(!opts.coutSeul) window.majIA = function(){
      rattraper('moteur');
      const r = orig.majIA.apply(this, arguments);
      rattraper('majIA'); evaluer();
      return r;
    };
    window.tirer = function(u){
      if(u && ultras.has(u.camp)){ const A = assautEnCours[u.camp]; if(A && A.membres.has(u.id)) A.tirs++; }
      return orig.tirer.apply(this, arguments);
    };
    for(const n of FONCTIONS_ORDRES_ULTRA){
      const f = orig[n]; if(typeof f !== 'function') continue;
      window[n] = function(){
        if(n === 'majIACamp'){
          const id = arguments[0], estU = ultras.has(id);
          const i0 = instru, t0 = performance.now();
          if(!opts.coutSeul) rattraper(pile.length ? pile[pile.length - 1] : 'moteur');
          pile.push(n); campCourant = estU ? id : null;
          let r; try { r = f.apply(this, arguments); } finally { pile.pop(); campCourant = null; }
          if(!opts.coutSeul) rattraper(n);
          if(estU){ const c = performance.now() - t0 - (instru - i0); M.couts.push(c); if(c > 2 && M.pics.length < 200) M.pics.push({t:+temps.toFixed(1), camp:id, ms:+c.toFixed(2)}); }
          return r;
        }
        if(opts.coutSeul) return f.apply(this, arguments);
        rattraper(pile.length ? pile[pile.length - 1] : 'moteur');
        const pre = n === 'attaquerUltra' ? releverPre() : null;
        pile.push(n);
        const i0 = instru, t0 = performance.now();
        let r; try { r = f.apply(this, arguments); } finally { pile.pop(); }
        if(campCourant){ const c = performance.now() - t0 - (instru - i0), T = M.tempsFn[n] || (M.tempsFn[n] = {somme:0, max:0, n:0}); T.somme += c; T.n++; if(c > T.max) T.max = c; }
        rattraper(n, pre);
        return r;
      };
    }
  };
  // Pas de temps : fixe (1/30 par défaut) ou irrégulier (générateur à part, qui ne touche pas Math.random).
  let pas = opts.pas || 1/30;
  if(opts.irregulier != null){ let g = opts.irregulier >>> 0 || 1; pas = () => { g = (Math.imul(g, 1103515245) + 12345) >>> 0; return 1/60 + (g/4294967296)*(1/20 - 1/60); }; }
  const avant = optionGaleries;
  optionGaleries = !!opts.galeries;
  let r;
  try {
    if(!opts.sansMesure) installer();
    // Minuteur de verifierFin remis comme dans une page neuve : reinitialiserPartie ne le remet pas, et la même
    // graine donnait une autre partie selon ce qui avait tourné avant dans la page (relevé du 21 novembre 2026).
    verifT = 0;
    // (Options ancien, cles et retraits de la phase 3 retirées avec l'interrupteur ultraV44 de jeu.js.)
    // (Options v45 et retraitsV45 du lot « stratégie » retirées avec l'interrupteur ultraV45 : aucun levier n'a été
    // gardé ; la version de jeu.js qui les accepte est dans travaux/ia-ultra/jeu-strategie-avec-interrupteur.js.)
    const jouer = () => partieRejouable(() => partieOrdinateurs(liste, duree, {pas}));
    r = opts.graine != null ? avecGraine(opts.graine, jouer) : jouer();
  } finally { Object.assign(window, orig); optionGaleries = avant; }
  const empreinte = empreinteEtat().empreinte;
  const gagnants = vainqueurSerie(r);
  const cs = M.couts.slice().sort((a, b) => a - b), q = p => cs.length ? +cs[Math.min(cs.length - 1, Math.floor(p*cs.length))].toFixed(2) : null;
  // Assauts avortés : aucun tir, relancé (même camp) dans les 60 s qui suivent sa fin.
  let avortes = 0;
  M.assauts.forEach((A, i) => {
    const suivant = M.assauts.slice(i + 1).find(B => B.camp === A.camp);
    A.avorte = A.fin != null && A.tirs === 0 && !!suivant && suivant.debut - A.fin <= 60;
    if(A.avorte) avortes++;
  });
  const parCamp = {};
  for(const k of liste) parCamp[k.id] = k.niveau + ' ' + k.faction;
  // Premier grand combat : première fenêtre de 30 s où meurent des unités armées pour au moins 1 000 (tous camps) ;
  // pertes de chaque camp dans la fenêtre, et unités au contact (à moins de 300 px d'un ennemi armé) : le plus haut
  // relevé entre 5 s avant et 10 s après le début de la fenêtre.
  let combat = null;
  for(let i = 0; i < morts.length && !combat; i++){
    const t0 = morts[i].t, f = morts.filter(m => m.t >= t0 && m.t < t0 + 30);
    if(f.reduce((s, m) => s + m.v, 0) >= 1000){
      combat = {t:Math.round(t0), pertes:{}, contact:{}};
      for(const id of campsListe) combat.pertes[id] = f.filter(m => m.camp === id).reduce((s, m) => s + m.v, 0);
      for(const l of contacts) if(l.t >= t0 - 5 && l.t <= t0 + 10) for(const id of campsListe) if(!combat.contact[id] || l[id][0] > combat.contact[id][0]) combat.contact[id] = l[id];
    }
  }
  const vainqueur = !gagnants ? 'aucun (non terminée)' : gagnants.split('+').map(id => id + ' ' + parCamp[id]).join(' + ');
  return {carte:CARTE.id, camps:parCamp, galeries:!!opts.galeries, graine:opts.graine, pas:opts.irregulier != null ? 'irrégulier ' + opts.irregulier : +(opts.pas || 1/30).toFixed(4),
    vainqueur, gagnants, duree:r.temps, erreur:r.erreur, empreinte, releves, combat, poursuiteInutile,
    demiTours:M.demiTours, voulus:M.voulus, defauts:M.demiTours - M.voulus, parCause:M.parCause,
    vaEtVient:M.vaEtVient, unitesVaEtVient:M.unitesVaEtVient.size, pairesVaEtVient:M.pairesVaEtVient, retournementsMoteur:M.retournementsMoteur,
    horsAssaut:M.horsAssaut, vaEtVientHorsAssaut:M.vaEtVientHorsAssaut, fugaces:M.fugaces, collecteursBloques:M.collecteursBloques, blocageMax:M.blocageMax, premierBlocage:M.premierBlocage,
    assautsLances:M.assauts.length, assautsAvortes:avortes,
    assauts:M.assauts.map(A => { const f = A.fin == null ? r.temps : A.fin, dans = m => m.t >= A.debut && m.t <= f;
      return {camp:A.camp, debut:A.debut, fin:A.fin, vers:A.vers, par:A.finPar, n:A.n, valeur:A.valeur, cible:A.cible, tirs:A.tirs, avorte:A.avorte,
        pertes:morts.filter(m => dans(m) && m.camp === A.camp).reduce((s, m) => s + m.v, 0), infligees:morts.filter(m => dans(m) && m.camp !== A.camp).reduce((s, m) => s + m.v, 0)}; }),
    strat,
    reflexions:cs.length, coutMoyen:cs.length ? +(cs.reduce((a, b) => a + b, 0)/cs.length).toFixed(3) : null, coutMax:q(1), coutP99:q(0.99), coutP50:q(0.5),
    reflexionsPlusDe2ms:cs.filter(x => x > 2).length, reflexionsPlusDe5ms:cs.filter(x => x > 5).length, pics:M.pics.slice(0, 30),
    tempsParFonction:Object.fromEntries(Object.entries(M.tempsFn).map(([k, T]) => [k, {moyen:+(T.somme/T.n).toFixed(3), max:+T.max.toFixed(2), n:T.n}])),
    msParPas:r.msParPas, msMaxPas:r.msMax, collecte:Object.fromEntries(Object.entries(r.camps).map(([id, c]) => [id, c.collecte])), triche:Object.fromEntries(Object.entries(r.camps).map(([id, c]) => [id, c.inexplique + ' / ' + c.unitesSansCommande])),
    transitions:opts.trace ? M.transitions : undefined, trace:opts.trace ? M.trace : undefined, suivi:opts.suivre != null ? M.suivi : undefined};
}
window.mesureUltra = mesureUltra;
// Neutralité de l'instrument : même partie avec et sans mesure (même empreinte finale).
function verifierNeutraliteUltra(liste, duree, opts){
  const a = mesureUltra(liste, duree, Object.assign({}, opts, {sansMesure:true}));
  const b = mesureUltra(liste, duree, opts);
  return {sans:a.empreinte, avec:b.empreinte, identiques:a.empreinte === b.empreinte, duree:[a.duree, b.duree], vainqueur:[a.vainqueur, b.vainqueur]};
}
window.verifierNeutraliteUltra = verifierNeutraliteUltra;
// Plan de la série de référence (cahier) pour la carte chargée : Ultra contre Difficile (Ultra Halden et Karsk, en
// J et en I, galeries décochées et cochées, graines données) et Ultra contre Ultra (Halden en J puis Karsk en J).
const campU = (id, faction, niveau) => ({id, faction, equipe:id === 'J' ? 'A' : 'B', niveau});
function planSerieUltra(graines, grainesUU, opts){
  opts = opts || {};
  const plan = [];
  for(const gal of [false, true]){
    for(const g of graines) for(const [fU, cote] of [['halden', 'J'], ['karsk', 'J'], ['halden', 'I'], ['karsk', 'I']]){
      const fA = fU === 'halden' ? 'karsk' : 'halden';
      const liste = cote === 'J' ? [campU('J', fU, 'ultra'), campU('I', fA, 'difficile')] : [campU('J', fA, 'difficile'), campU('I', fU, 'ultra')];
      plan.push({nom:'U' + fU[0].toUpperCase() + '(' + cote + ')-D', liste, graine:g, galeries:gal});
    }
    for(const g of (grainesUU || [])) for(const fJ of ['halden', 'karsk'])
      plan.push({nom:'UU ' + fJ[0].toUpperCase() + '(J)', liste:[campU('J', fJ, 'ultra'), campU('I', fJ === 'halden' ? 'karsk' : 'halden', 'ultra')], graine:g, galeries:gal});
  }
  return plan.map(p => Object.assign(p, opts));
}
window.planSerieUltra = planSerieUltra;
// Ultra contre Ultra (biais de côté et de camp) : pour chaque graine, Halden (J) contre Karsk (I) puis Karsk (J) contre
// Halden (I). (Les outils « nouveau contre ancien » et l'étude par retrait de la phase 3 demandaient l'interrupteur
// ultraV44 de jeu.js, retiré ; ils sont décrits dans travaux/ia-ultra/MESURES-APRES.md, et la version de jeu.js qui
// les accepte est dans travaux/ia-ultra/jeu-avec-interrupteur.js.)
function planUltraContreUltra(graines){
  const plan = [];
  for(const g of graines) for(const fJ of ['halden', 'karsk']){
    const fI = fJ === 'halden' ? 'karsk' : 'halden';
    plan.push({nom:'UU ' + fJ[0].toUpperCase() + '(J)-' + fI[0].toUpperCase(), liste:[campU('J', fJ, 'ultra'), campU('I', fI, 'ultra')], graine:g, galeries:false});
  }
  return plan;
}
window.planUltraContreUltra = planUltraContreUltra;
// Biais de côté et de camp : victoires de J et de Karsk.
function biaisUltra(parties){
  let n = 0, j = 0, k = 0, nul = 0;
  for(const p of parties){ const m = p.mesure; if(!m || m.demiTours == null) continue; n++; if(!m.gagnants){ nul++; continue; } if(m.gagnants === 'J') j++; if(m.camps[m.gagnants].includes('karsk')) k++; }
  return {parties:n, victoiresJ:j, victoiresKarsk:k, nulles:nul};
}
window.biaisUltra = biaisUltra;
// Résumé économie / combat d'une série, par camp de faction : moyennes de la collecte et de l'armée à 300 et 600 s, des
// pertes subies et infligées et de la part des unités au contact dans le premier grand combat (mesureUltra).
function ecoCombatUltra(parties){
  const S = {};
  const aj = (o, k, v) => { if(v == null || isNaN(v)) return; o[k] = (o[k] || 0) + v; o[k + 'N'] = (o[k + 'N'] || 0) + 1; };
  for(const p of parties){
    const m = p.mesure; if(!m || !m.releves) continue;
    for(const id of Object.keys(m.camps)){
      const o = S[m.camps[id]] || (S[m.camps[id]] = {n:0}); o.n++;
      for(const T of [300, 600]) if(m.releves[T]){ aj(o, 'collecte' + T, m.releves[T][id].collecte); aj(o, 'armee' + T, m.releves[T][id].armee); }
      if(m.combat){
        const autre = Object.keys(m.camps).find(x => x !== id);
        aj(o, 'pertesCombat', m.combat.pertes[id]); aj(o, 'pertesInfligees', m.combat.pertes[autre]);
        if(m.combat.contact[id]) aj(o, 'partAuContact', m.combat.contact[id][1] ? m.combat.contact[id][0]/m.combat.contact[id][1] : 0);
      }
    }
  }
  for(const o of Object.values(S)) for(const k of Object.keys(o)) if(k.endsWith('N')){ const b = k.slice(0, -1); o[b] = +(o[b]/o[k]).toFixed(b === 'partAuContact' ? 2 : 0); delete o[k]; }
  return S;
}
window.ecoCombatUltra = ecoCombatUltra;
// Robot joueur (camp J) contre Ultra (camp I) : graines données, Halden et Karsk pour Ultra.
function planRobotUltra(graines){
  const plan = [];
  for(const g of graines) for(const fU of ['halden', 'karsk'])
    plan.push({nom:'R-U' + fU[0].toUpperCase(), liste:[campU('J', fU === 'halden' ? 'karsk' : 'halden', 'robot'), campU('I', fU, 'ultra')], graine:g, galeries:false});
  return plan;
}
window.planRobotUltra = planRobotUltra;
// (planNouveauContreV45 et indicateurV45, outils du lot « stratégie » pour jouer contre l'Ultra de départ, retirés avec
// l'interrupteur ultraV45 de jeu.js ; voir travaux/ia-ultra/MESURES-STRATEGIE.md et jeu-strategie-avec-interrupteur.js.)
// Analyse stratégique d'une série (lot « stratégie ») : pour chaque camp Ultra, moyennes selon l'issue (gagné / perdu /
// nul) : collecte à 3, 6 et 9 min, armée, collecteurs perdus, dégâts infligés par crédit d'unités produites, pouvoirs et
// valeur détruite par eux, assauts (nombre, retraites, valeur engagée, pertes contre pertes infligées pendant l'assaut),
// et les mêmes chiffres pour l'adversaire.
function analyseUltra(parties){
  const G = {};
  const aj = (o, k, v) => { if(v == null || isNaN(v)) return; o[k] = (o[k] || 0) + v; o['#' + k] = (o['#' + k] || 0) + 1; };
  for(const p of parties){
    const m = p.mesure; if(!m || !m.strat) continue;
    for(const id of Object.keys(m.camps)){
      if(!m.camps[id].startsWith('ultra')) continue;
      const adv = Object.keys(m.camps).find(x => x !== id);
      const issue = !m.gagnants ? 'nul' : m.gagnants === id ? 'gagne' : 'perdu';
      for(const [qui, c] of [['ultra', id], ['adversaire', adv]]){
        const o = (G[issue] = G[issue] || {})[qui] = G[issue][qui] || {};
        aj(o, 'parties', 1);
        for(const T of [180, 360, 540]) if(m.releves[T]){ aj(o, 'collecte' + T, m.releves[T][c].collecte); aj(o, 'armee' + T, m.releves[T][c].armee); }
        const s = m.strat[c]; aj(o, 'collecteursPerdus', s.collecteursPerdus); aj(o, 'degatsParCredit', s.produit ? (s.degats + s.degatsBat)/s.produit : 0);
        aj(o, 'pouvoirs', s.pouvoirs); aj(o, 'valeurPouvoirs', s.valeurPouvoirs);
        const As = (m.assauts || []).filter(A => A.camp === c);
        aj(o, 'assauts', As.length); aj(o, 'retraites', As.filter(A => A.vers === 'retraite').length);
        aj(o, 'valeurAssaut', As.length ? As.reduce((a, A) => a + A.valeur, 0)/As.length : null);
        const pe = As.reduce((a, A) => a + A.pertes, 0), inf = As.reduce((a, A) => a + A.infligees, 0);
        if(As.length) aj(o, 'echangeAssaut', inf/Math.max(1, pe));
        aj(o, 'premierAssaut', As.length ? As[0].debut : null);
      }
      (G[issue].duree = G[issue].duree || []).push(m.duree);
    }
  }
  for(const g of Object.values(G)) for(const o of Object.values(g)) if(!Array.isArray(o)) for(const k of Object.keys(o)) if(k[0] === '#'){
    const b = k.slice(1); o[b] = b === 'parties' ? o[b] : +(o[b]/o[k]).toFixed(b === 'degatsParCredit' || b === 'echangeAssaut' || b === 'collecteursPerdus' || b === 'pouvoirs' || b === 'assauts' || b === 'retraites' ? 2 : 0); delete o[k];
  }
  for(const g of Object.values(G)) if(g.duree) g.dureeMediane = medianeSerie(g.duree), delete g.duree;
  return G;
}
window.analyseUltra = analyseUltra;
// Série par morceaux synchrones (une partie par appel d'avancerSerieUltra), résultats dans RESULTATS[cle].
function preparerSerieUltra(cle, plan, duree){
  RESULTATS[cle] = {etat:'en cours', duree:duree || 1500, travaux:plan.slice(), faits:0, total:plan.length, parties:[]};
  return plan.length + ' parties à jouer';
}
window.preparerSerieUltra = preparerSerieUltra;
function ligneMesureUltra(p, m){
  return p.nom + ' g' + p.graine + (p.galeries ? ' gal' : '') + ' : ' + m.vainqueur + ' ' + m.duree + ' s, demi-tours ' + m.demiTours + ' (voulus ' + m.voulus +
    '), va-et-vient ' + m.vaEtVient + ', collecteurs bloqués (s) ' + JSON.stringify(m.collecteursBloques || {}) + ', assauts ' + m.assautsLances + ' / avortés ' + m.assautsAvortes + ', réflexion ' + m.coutMoyen + ' ms (max ' + m.coutMax + ')' + (m.erreur ? ' ERREUR ' + m.erreur : '');
}
function avancerSerieUltra(cle, limite){
  const R = RESULTATS[cle], t0 = performance.now();
  while(R.travaux.length && performance.now() - t0 < (limite || 1)){
    const p = R.travaux[0];
    let m;
    // (26 novembre 2026 : p.outil, nom d'un autre outil de mesure de même forme, ex. 'mesureBatimentsIA' ; p.avant : son
    // interrupteur d'essai. Sans p.outil, comme avant.)
    try { m = p.outil ? window[p.outil](p.liste, R.duree, {graine:p.graine, galeries:p.galeries, pas:p.pas, irregulier:p.irregulier, avant:p.avant}) : mesureUltra(p.liste, R.duree, {graine:p.graine, galeries:p.galeries, pas:p.pas, irregulier:p.irregulier}); }
    catch(e){ m = {erreur:e.message + ' ' + String(e.stack || '').split('\n').slice(1, 3).join(' | ')}; }
    const ligne = p.outil ? p.nom + ' g' + p.graine + (p.galeries ? ' gal' : '') + (p.avant ? ' (avant)' : '') + ' : ' + m.duree + ' s, restent ' + (m.restants || []).join('+') + (m.erreur ? ' ERREUR ' + m.erreur : '') : ligneMesureUltra(p, m);
    const res = {nom:p.nom, graine:p.graine, galeries:p.galeries, avant:p.avant, pas:p.irregulier != null ? 'irr' + p.irregulier : (p.pas || 1/30), mesure:m, ligne};
    delete m.trace; delete m.suivi; delete m.transitions;
    R.parties.push(res); R.travaux.shift(); R.faits++;
  }
  if(!R.travaux.length) R.etat = 'fini';
  return {reste:R.travaux.length, faits:R.faits, derniere:R.parties.length ? R.parties[R.parties.length - 1].ligne : null};
}
window.avancerSerieUltra = avancerSerieUltra;
// Même chose sans bloquer les appels courts : une partie par tour de la boucle du navigateur.
function lancerSerieUltra(cle, plan, duree){
  preparerSerieUltra(cle, plan, duree);
  const pas = () => { if(!RESULTATS[cle].travaux.length) return; avancerSerieUltra(cle, 1); setTimeout(pas, 10); };
  setTimeout(pas, 10);
  return 'lancée : RESULTATS.' + cle;
}
window.lancerSerieUltra = lancerSerieUltra;
// Plusieurs séries par morceaux : SERIES_ULTRA = [[cle, plan], ...] ; avancerSeriesUltra(24000) autant de fois qu'il
// faut (chaque appel joue des parties pendant au plus ce nombre de ms).
window.SERIES_ULTRA = [];
function avancerSeriesUltra(lim){
  const t0 = performance.now();
  for(const [k, p] of SERIES_ULTRA){
    if(!RESULTATS[k]) preparerSerieUltra(k, p, 1500);
    while(RESULTATS[k].travaux.length && performance.now() - t0 < lim) avancerSerieUltra(k, 1);
  }
  return SERIES_ULTRA.map(([k]) => k + ' ' + RESULTATS[k].faits + '/' + RESULTATS[k].total).join(', ');
}
window.avancerSeriesUltra = avancerSeriesUltra;
// Même chose sans bloquer l'outil qui interroge la page : lancerSeriesUltra([[cle, plan], ...]) enchaîne des morceaux
// de 15 s par setTimeout ; ETAT_SERIES_ULTRA dit où on en est (« fini … » à la fin).
window.ETAT_SERIES_ULTRA = '';
function lancerSeriesUltra(series){
  SERIES_ULTRA = series; ETAT_SERIES_ULTRA = 'en cours';
  const pas = () => {
    let r; try { r = avancerSeriesUltra(15000); } catch(e){ ETAT_SERIES_ULTRA = 'ERREUR ' + e.message; return; }
    ETAT_SERIES_ULTRA = r;
    if(SERIES_ULTRA.some(([k]) => RESULTATS[k].travaux.length)) setTimeout(pas, 30); else ETAT_SERIES_ULTRA = 'fini ' + r;
  };
  setTimeout(pas, 30);
  return 'lancé';
}
window.lancerSeriesUltra = lancerSeriesUltra;
// Tableau (lignes Markdown) et bilan condensé d'une série.
function resumerSerieUltra(k){
  const L = RESULTATS[k].parties.map(p => {
    const m = p.mesure, idU = Object.keys(m.camps).filter(id => m.camps[id].startsWith('ultra'));
    return '| ' + p.nom + ' | ' + p.graine + ' | ' + (p.galeries ? 'oui' : 'non') + ' | ' + m.vainqueur + ' | ' + m.duree + ' | ' + m.demiTours + ' (' + m.voulus + ') | ' +
      m.vaEtVient + ' | ' + m.fugaces + ' | ' + m.assautsLances + ' / ' + m.assautsAvortes + ' | ' + m.coutMoyen + ' / ' + m.coutMax + ' | ' +
      idU.map(id => id + ' ' + ((m.collecteursBloques || {})[id] || 0)).join(', ') + ' | `' + m.empreinte + '` |' + (m.erreur ? ' ERREUR ' + m.erreur : '');
  });
  const B = bilanSerieUltra(RESULTATS[k].parties);
  return L.join('\n') + '\nBILAN ' + JSON.stringify({vsD:B.contreDifficile, UU:B.ultraContreUltra, DT:B.demiTours, voulus:B.voulus, VEV:B.vaEtVient, VEVdefaut:B.vaEtVientDefaut, unitesVEV:B.unitesVaEtVient,
    fugaces:B.fugaces, assauts:B.assauts, avortes:B.avortes, parCause:B.parCause, paires:B.pairesVaEtVient, moteur:B.retournementsMoteur,
    cout:[B.coutMoyen, B.coutMax, B.reflexionsPlusDe2ms, B.reflexionsPlusDe5ms], bloques:[B.collecteursBloquesUltra, B.collecteursBloquesAdversaire],
    partiesBlocage:B.partiesBlocageUltra, ha:B.horsAssaut, vevHA:B.vaEtVientHorsAssaut, erreurs:B.erreurs});
}
window.resumerSerieUltra = resumerSerieUltra;
// Va-et-vient « défaut » : paire de demi-tours dont aucune des deux causes n'est voulue (CAUSES_VOULUES_ULTRA).
const causeVoulueUltra = c => CAUSES_VOULUES_ULTRA.some(v => c === v || c.startsWith(v + ':'));
function vaEtVientDefaut(paires){
  let n = 0;
  for(const [k, v] of Object.entries(paires || {})){ const [a, b] = k.split(' → '); if(!causeVoulueUltra(a) && !causeVoulueUltra(b)) n += v; }
  return n;
}
window.vaEtVientDefaut = vaEtVientDefaut;
// Va-et-vient des causes A1 à A5 du diagnostic : une des deux causes est le recul (A1), un ordre périmé (A2), un
// changement de cible de combattreUltra (A3), le repli d'un harceleur (A4), « rejoindre le barycentre » (A5), ou
// les deux sont des ordres de marche groupée (bascule A5). Les autres va-et-vient « défaut » viennent de la laisse du
// moteur (retour au repos, cible prise au balayage) : règle commune à tous les niveaux, comptée à part.
const CAUSE_A1A5 = /recul longue portée|ordre périmé|combattreUltra:changement de cible|harcelerUltra:repli|rejoindre le barycentre/;
function vaEtVientA1A5(paires){
  let n = 0;
  for(const [k, v] of Object.entries(paires || {})){
    const [a, b] = k.split(' → ');
    if(causeVoulueUltra(a) || causeVoulueUltra(b)) continue;
    if(CAUSE_A1A5.test(a) || CAUSE_A1A5.test(b) || (/attaquerUltra:marche/.test(a) && /attaquerUltra:marche/.test(b))) n += v;
  }
  return n;
}
window.vaEtVientA1A5 = vaEtVientA1A5;
// Essai rejouable de l'ordinateur Ultra (21 novembre 2026, phase 2) : les parties où le diagnostic a vu les défauts
// A1 à A5 et B1 (DIAGNOSTIC.md), sur la carte chargée (?verif&carte=portCalmes, puis ?verif&carte=gorgesVarseche),
// dont une à pas irrégulier. Par partie : aucun va-et-vient de cause A1 à A5 (vaEtVientA1A5), aucun collecteur
// d'Ultra bloqué plus de 30 s d'affilée (au-delà des 10 s du critère), aucune erreur, aucune triche ; victoire d'Ultra
// quand il joue contre Difficile (un vainqueur quand Ultra joue contre Ultra).
// Ex. : testerUltra()  →  {carte, bilan:'n / m', verdicts:[...]} (environ 10 s par carte).
const CAS_ULTRA = {
  portCalmes:[
    {nom:'UH(J)-D g1 (Bastion #50 : ordre périmé, bascule de cible)', liste:[campU('J', 'halden', 'ultra'), campU('I', 'karsk', 'difficile')], graine:1},
    // (26 novembre 2026, seconde passe du lot : vainqueur non exigé. Avec les blessés qui restent derrière leur groupe et
    // la défense qui respecte la position de tir, les deux Ultra de cette graine se tiennent jusqu'à 1 500 s, partie nulle.
    // Le cas sert à contrôler le harceleur enrôlé dans l'assaut (A4) : va-et-vient A1 à A5 toujours exigés à 0.)
    {nom:'UU H(J) g1 (Lynx #60 : harceleur enrôlé dans l’assaut)', liste:[campU('J', 'halden', 'ultra'), campU('I', 'karsk', 'ultra')], graine:1, uu:true, victoireNonExigee:true},
    // (26 novembre 2026 : verdict d'origine remis à la troisième passe ; avec les hélicoptères comptés dans les forces de
    // tête, Halden Ultra regagne cette partie, à 637 s.)
    {nom:'UH(I)-D g2 galeries, pas irrégulier 202 (Rempart #64 : recul / avance)', liste:[campU('J', 'karsk', 'difficile'), campU('I', 'halden', 'ultra')], graine:2, galeries:true, irregulier:202},
  ],
  gorgesVarseche:[
    {nom:'UH(J)-D g1 (Rempart #76 : recul / avance, seuil du barycentre)', liste:[campU('J', 'halden', 'ultra'), campU('I', 'karsk', 'difficile')], graine:1},
    {nom:'UH(I)-D g1 (six collecteurs coincés dans un couloir)', liste:[campU('J', 'karsk', 'difficile'), campU('I', 'halden', 'ultra')], graine:1},
    // (26 novembre 2026, seconde passe du lot : Ultra ne doit pas perdre, la victoire n'est plus exigée. Avec la défense qui
    // respecte la position de tir (LOT_IA.posteDefense), la partie reste nulle à 1 500 s ; sans ce réglage, Ultra gagne à
    // 1 013 s. Le défaut contrôlé ici (B2 : assaut lancé au-devant d'une vague, défaite) est l'absence de défaite.)
    {nom:'UH(J)-D g2 (assaut au-devant d’une vague)', liste:[campU('J', 'halden', 'ultra'), campU('I', 'karsk', 'difficile')], graine:2, nonDefaite:true},
    {nom:'UH(J)-D g1, pas irrégulier 101', liste:[campU('J', 'halden', 'ultra'), campU('I', 'karsk', 'difficile')], graine:1, irregulier:101},
  ],
};
window.CAS_ULTRA = CAS_ULTRA;
function testerUltra(){
  const cas = CAS_ULTRA[CARTE.id];
  if(!cas) return {carte:CARTE.id, bilan:'0 / 0', verdicts:[{nom:'carte prévue (portCalmes ou gorgesVarseche)', ok:false}]};
  const V = [];
  for(const c of cas){
    const m = mesureUltra(c.liste, 1500, {graine:c.graine, galeries:!!c.galeries, irregulier:c.irregulier});
    const ids = c.liste.filter(k => k.niveau === 'ultra').map(k => k.id);
    const bloque = Math.max(0, ...ids.map(id => (m.blocageMax || {})[id] || 0));
    const vevA = vaEtVientA1A5(m.pairesVaEtVient);
    const triche = Object.values(m.triche).every(t => t === '0 / 0');
    const victoire = c.victoireNonExigee || (c.nonDefaite && !m.gagnants) || (c.uu ? !!m.gagnants : ids.includes(m.gagnants));
    const ok = !m.erreur && vevA === 0 && bloque <= 30 && triche && victoire;
    V.push({nom:c.nom, ok, detail:{vainqueur:m.vainqueur, duree:m.duree, vaEtVientA1A5:vevA, vaEtVientDefaut:vaEtVientDefaut(m.pairesVaEtVient), vaEtVient:m.vaEtVient,
      paires:m.pairesVaEtVient, collecteurBloqueDaffilee:bloque, collecteurBloqueTotal:ids.map(id => (m.collecteursBloques || {})[id] || 0), triche:m.triche, erreur:m.erreur, empreinte:m.empreinte}});
  }
  return {carte:CARTE.id, bilan:V.filter(v => v.ok).length + ' / ' + V.length, verdicts:V};
}
window.testerUltra = testerUltra;
// Bilan d'une ou plusieurs séries (tableau de parties de RESULTATS[cle].parties).
function bilanSerieUltra(parties){
  const B = {parties:parties.length, contreDifficile:{n:0, victoires:0, haldenContreKarsk:{n:0, v:0}, durees:[]}, ultraContreUltra:{n:0, J:0, I:0, aucun:0},
    demiTours:0, voulus:0, vaEtVient:0, unitesVaEtVient:0, assauts:0, avortes:0, parCause:{}, pairesVaEtVient:{}, retournementsMoteur:{},
    coutMoyen:null, coutMax:0, reflexionsPlusDe2ms:0, reflexionsPlusDe5ms:0, erreurs:0};
  let sc = 0, nc = 0;
  for(const p of parties){
    const m = p.mesure; if(!m || m.erreur){ B.erreurs++; if(!m || m.demiTours == null) continue; }
    const niv = Object.values(m.camps);
    if(niv.every(s => s.startsWith('ultra'))){
      B.ultraContreUltra.n++;
      if(!m.gagnants) B.ultraContreUltra.aucun++; else B.ultraContreUltra[m.gagnants]++;
    } else {
      B.contreDifficile.n++;
      const idU = Object.keys(m.camps).find(id => m.camps[id].startsWith('ultra'));
      const v = m.gagnants === idU;
      if(v){ B.contreDifficile.victoires++; B.contreDifficile.durees.push(m.duree); }
      if(m.camps[idU] === 'ultra halden'){ B.contreDifficile.haldenContreKarsk.n++; if(v) B.contreDifficile.haldenContreKarsk.v++; }
    }
    B.demiTours += m.demiTours; B.voulus += m.voulus; B.vaEtVient += m.vaEtVient; B.unitesVaEtVient += m.unitesVaEtVient;
    B.assauts += m.assautsLances; B.avortes += m.assautsAvortes;
    for(const [k, n] of Object.entries(m.parCause)) B.parCause[k] = (B.parCause[k] || 0) + n;
    for(const [k, n] of Object.entries(m.pairesVaEtVient)) B.pairesVaEtVient[k] = (B.pairesVaEtVient[k] || 0) + n;
    for(const [k, n] of Object.entries(m.retournementsMoteur)) B.retournementsMoteur[k] = (B.retournementsMoteur[k] || 0) + n;
    for(const [id, s] of Object.entries(m.collecteursBloques || {})){ const k = m.camps[id].startsWith('ultra') ? 'collecteursBloquesUltra' : 'collecteursBloquesAdversaire'; B[k] = (B[k] || 0) + s; if(s >= 60 && m.camps[id].startsWith('ultra')) (B.partiesBlocageUltra = B.partiesBlocageUltra || []).push(p.nom + ' g' + p.graine + (p.galeries ? ' gal' : '') + ' ' + id + ' ' + s + ' s'); }
    B.fugaces = (B.fugaces || 0) + (m.fugaces || 0);
    B.vaEtVientDefaut = (B.vaEtVientDefaut || 0) + vaEtVientDefaut(m.pairesVaEtVient);
    B.vaEtVientA1A5 = (B.vaEtVientA1A5 || 0) + vaEtVientA1A5(m.pairesVaEtVient);
    for(const [id, s] of Object.entries(m.blocageMax || {})) if(m.camps[id].startsWith('ultra')) B.blocageMaxUltra = Math.max(B.blocageMaxUltra || 0, s);
    B.horsAssaut = B.horsAssaut || {}; B.vaEtVientHorsAssaut = (B.vaEtVientHorsAssaut || 0) + (m.vaEtVientHorsAssaut || 0);
    for(const [k, n] of Object.entries(m.horsAssaut || {})) B.horsAssaut[k] = (B.horsAssaut[k] || 0) + n;
    if(m.reflexions){ sc += m.coutMoyen*m.reflexions; nc += m.reflexions; }
    B.coutMax = Math.max(B.coutMax, m.coutMax || 0); B.reflexionsPlusDe2ms += m.reflexionsPlusDe2ms || 0; B.reflexionsPlusDe5ms += m.reflexionsPlusDe5ms || 0;
  }
  B.coutMoyen = nc ? +(sc/nc).toFixed(3) : null;
  B.contreDifficile.mediane = medianeSerie(B.contreDifficile.durees);
  const tri = T => Object.fromEntries(Object.entries(T).sort((a, b) => b[1] - a[1]));
  B.parCause = tri(B.parCause); B.pairesVaEtVient = tri(B.pairesVaEtVient); if(B.horsAssaut) B.horsAssaut = tri(B.horsAssaut);
  return B;
}
window.bilanSerieUltra = bilanSerieUltra;

// ---------------------------------------------------------------------
//  Extracteurs à capturer (25 novembre 2026, lot 3 de la grande carte). À lancer depuis la page de l'escarmouche,
//  sur une carte qui en porte : front-de-sel.html?verif&carte=couronneVarenne
//    testerExtracteurs()                  → carte (emplacements, rochers, accès) et règles (capture, revenu, reprise…)
//    testerExtracteurs('partie', 600)     → partie de 8 ordinateurs (Difficile et Normale mélangés), graine fixée,
//                                           durée en s (découper si l'appel dépasse le temps permis : 600 s ≈ 20 s)
//  Renvoie une liste de verdicts {nom, ok, detail}, comme testerDefense. Sur une carte sans champ « extracteurs », dit
//  qu'il n'y en a pas et vérifie qu'aucun extracteur n'existe après le départ d'une partie.
// ---------------------------------------------------------------------
function testerExtracteurs(quoi, duree){
  if(MISSION) return [{nom:'page', ok:false, detail:'testerExtracteurs se lance depuis la page d’escarmouche (?verif), pas depuis une mission'}];
  window.enregistrerVictoire = () => {};
  const verdicts = [];
  const V = (nom, ok, detail) => { verdicts.push({nom, ok:!!ok, detail:typeof detail === 'string' ? detail : JSON.stringify(detail)}); };
  const r2 = v => Math.round(v*1000)/1000;
  const liste3 = [{id:'J', faction:'halden', equipe:'A', ia:false}, {id:'I', faction:'karsk', equipe:'B', ia:true}, {id:'K', faction:'halden', equipe:'A', ia:true}];
  const extracteursEnJeu = () => ents.filter(e => estExtracteur(e) && !e.mort);
  if(!extracteursCarte(CARTE).length){
    reinitialiserPartie(); demarrer('halden', liste3.slice(0, 2));
    V('carte sans champ « extracteurs » (' + CARTE.id + ') : aucun extracteur à tester', true, 'lancer sur ?verif&carte=couronneVarenne pour les règles');
    V('carte sans champ « extracteurs » : aucun extracteur créé au départ', extracteursEnJeu().length === 0, {n:extracteursEnJeu().length});
    return verdicts;
  }
  if(quoi === 'partie') return partie8();
  // Espions (remis en place à la fin) : messages par camp, versements des extracteurs par camp.
  const orig = {majExtracteurs:window.majExtracteurs};
  const ecouteurAvant = ecouteurNotifications;
  let messages = [], verse = {};
  window.majExtracteurs = function(){
    const r0 = {}; for(const id of campsEnJeu()) r0[id] = camps[id].reserves;
    const res = orig.majExtracteurs.apply(this, arguments);
    for(const id of campsEnJeu()) if(camps[id].reserves !== r0[id]) verse[id] = (verse[id] || 0) + camps[id].reserves - r0[id];
    return res;
  };
  try {
    ecouteurNotifications = (camp, texte) => messages.push({camp, texte});
    essaisCarte(); essaisRegles();
  } catch(err){
    V('exécution de l’essai', false, 'ERREUR t=' + (typeof temps === 'number' ? temps.toFixed(2) : '?') + ' ' + err.message + ' | ' + String(err.stack || '').split('\n').slice(1, 3).join(' | '));
  } finally {
    Object.assign(window, orig);
    ecouteurNotifications = ecouteurAvant;
  }
  return verdicts;

  // Scène : J (joueur) et K alliés (équipe A), I ennemi (équipe B) ; ordinateurs arrêtés, plus aucune unité.
  function scene(){
    reinitialiserPartie();
    demarrer('halden', liste3);
    for(const id in etatsIA) etatsIA[id].active = false;
    for(const e of ents) if(e.est === 'unite') e.mort = true;
    miseAJour(0.05);
    projectiles.length = 0; messages = []; verse = {};
    for(const id of campsEnJeu()) camps[id].reserves = 5000;
  }
  function qg(id){ return ents.find(e => e.camp === id && e.type === 'qg' && !e.mort); }
  function plusProche(id){ return extracteursEnJeu().sort((a, b) => dist(a, qg(id)) - dist(b, qg(id)))[0]; }
  // Unité posée au point libre le plus proche du point (dx, dy) relatif à l'extracteur (par défaut : juste au sud).
  function pres(type, camp, b, dx, dy){ const p = pointLibre(b.x + (dx || 0), b.y + (dy === undefined ? b.rayon + 25 : dy)); return creerUnite(type, camp, p.x, p.y); }
  function ouvrierDe(camp){ return FACTIONS[camps[camp].faction].ouvrier; }
  function capturer(u, b){ return executerOrdre(u.camp, {type:'capturer', ids:[u.id], cibleId:b.id}); }
  // Avance au pas dt (nombre ou fonction) jusqu'à cond() ou max s ; rend la durée écoulée, ou null.
  function jusqua(cond, max, dt){
    const pas = typeof dt === 'function' ? dt : () => dt || 0.05, t0 = temps;
    while(temps - t0 < max){ miseAJour(pas()); if(cond()) return temps - t0; }
    return null;
  }
  function avancer(s, dt){ jusqua(() => false, s, dt); }
  // Durée de capture mesurée : de l'instant (début du pas) où la capture commence à celui où l'extracteur change de camp.
  function dureeCapture(b, camp, dt, max){
    const pas = typeof dt === 'function' ? dt : () => dt || 0.05;
    let debut = null; const t0 = temps;
    while(temps - t0 < (max || 60)){
      const avant = temps, h = pas();
      miseAJour(h);
      if(debut === null && b.capture && !b.capture.conteste) debut = avant;
      if(b.camp === camp) return {duree:debut === null ? null : temps - debut, pasMax:h};
    }
    return {duree:null};
  }

  // ----------------------------------------------------------------- carte
  function essaisCarte(){
    scene();
    const E = extracteursEnJeu(), voulus = extracteursCarte(CARTE);
    V('carte : ' + voulus.length + ' extracteurs posés au départ, neutres, intacts, aux cases de la carte',
      E.length === voulus.length && E.every(b => b.camp === 'N' && b.pv === b.pvMax) && voulus.every(v => E.some(b => b.c === v.c && b.r === v.r)),
      {poses:E.length, voulus:voulus.length});
    const mesures = E.map(b => {
      const roc = Math.min(...roches.map(k => Math.hypot(k.x - b.x, k.y - b.y) - k.r));
      const champ = Math.min(...noeuds.map(n => Math.hypot(n.x - b.x, n.y - b.y)));
      const route = Math.min(Infinity, ...ROUTES.map(rt => distPolyligne(b.x, b.y, rt)));
      const struct = Math.min(...STRUCTURES.map(s => Math.hypot(Math.max(s.x - b.x, 0, b.x - s.x - s.l), Math.max(s.y - b.y, 0, b.y - s.y - s.h))));
      const bosq = Math.min(Infinity, ...bosquets.map(k => Math.hypot(k.x - b.x, k.y - b.y) - k.r));
      return {id:b.id, c:b.c, r:b.r, roc:Math.round(roc), champ:Math.round(champ), route:Math.round(route), struct:Math.round(struct), bosq:Math.round(bosq)};
    });
    // Le bâtiment fait 80 × 80 px : demi-diagonale 57 px. Rocher : bord à plus de 60 px du centre ; champ (rayon logique
    // 40, dessin d'environ 55) à plus de 200 ; route à plus de 90 (centre), structure et bosquet à plus de 80.
    V('carte : aucun rocher sur un extracteur (bord du rocher à plus de 60 px du centre)', mesures.every(m => m.roc > 60), mesures.map(m => m.c + ',' + m.r + ' roc ' + m.roc).join(' ; '));
    V('carte : à l’écart des champs (> 200 px), des routes (> 90 px), des structures et des bosquets (> 80 px)',
      mesures.every(m => m.champ > 200 && m.route > 90 && m.struct > 80 && m.bosq > 80), mesures.map(m => m.c + ',' + m.r + ' champ ' + m.champ + ' route ' + m.route + ' struct ' + m.struct + ' bosq ' + m.bosq).join(' ; '));
    // Accès à pied : depuis chaque QG d'emplacement de la carte (positions des bases), chemin jusqu'à moins de 70 px du centre.
    const bases = emplacementsCarte(CARTE).map(e => ({x:(e.c + 1.5)*TUILE, y:(e.r + 1.5)*TUILE + 90}));
    const acces = [];
    for(const b of E){
      const depart = bases.slice().sort((a, c) => Math.hypot(a.x - b.x, a.y - b.y) - Math.hypot(c.x - b.x, c.y - b.y))[0];
      const p = pointLibre(depart.x, depart.y), ch = trouverChemin(p.x, p.y, b.x, b.y), f = ch && ch.length ? ch[ch.length - 1] : null;
      acces.push({c:b.c, r:b.r, fin:f ? Math.round(Math.hypot(f.x - b.x, f.y - b.y)) : null});
    }
    V('carte : chaque extracteur accessible à pied depuis la base la plus proche (fin du chemin à moins de 70 px du centre)',
      acces.every(a => a.fin !== null && a.fin < 70), acces.map(a => a.c + ',' + a.r + ' ' + a.fin).join(' ; '));
    V('carte : l’extracteur ne figure ni dans la barre de construction ni dans la table du jeu en ligne',
      ['halden', 'karsk'].every(f => !batimentsConstructibles(FACTIONS[f]).includes('extracteur')) && !Object.keys(BATIMENTS).includes('extracteur') && !tablesReseau().batiments.includes('extracteur'), '');
  }

  // ----------------------------------------------------------------- règles
  function essaisRegles(){
    // 1. Capture en 10 s, messages, ordre et fiche.
    scene();
    let b = plusProche('J'), u = pres(ouvrierDe('J'), 'J', b);
    const r = capturer(u, b);
    jusqua(() => u.travaille, 30);
    const enCours = jusqua(() => b.capture && b.capture.t > 4, 10) !== null;
    const etat = etatUnite(u), fiche = ligneCaptureExtracteur(b);
    let m = dureeCapture(b, 'J', 0.05, 20);
    V('capture : ordre accepté, ouvrier « Capture », fiche « Capture en cours : n s »', r.ok && /^Capture/.test(etat) && /^Capture en cours : \d+ s/.test(fiche) && enCours, {r:r.ok, etat, fiche});
    // (la durée mesurée ici part du moment où la capture a commencé : on refait une mesure propre plus bas)
    scene(); b = plusProche('J'); u = pres(ouvrierDe('J'), 'J', b); capturer(u, b);
    m = dureeCapture(b, 'J', 0.05, 40);
    V('capture en 10 s au pas fixe de 0,05 s (durée mesurée ' + (m.duree === null ? '—' : r2(m.duree)) + ' s)', m.duree !== null && Math.abs(m.duree - EXTRACTEUR.duree) < 1e-6, m);
    V('capture : l’extracteur passe au camp de l’ouvrier, PV conservés ; message au camp qui capture ; ordre de l’ouvrier terminé',
      b.camp === 'J' && b.pv === b.pvMax && messages.some(x => x.camp === 'J' && /Pompe capturée/.test(x.texte)) && (miseAJour(0.05), !u.ordre), {camp:b.camp, messages:messages.slice(-3)});
    // 1 bis. Pas irrégulier (entre 1/60 et 1/20 s, générateur propre à graine fixe).
    for(const g of [3, 11]){
      scene(); b = plusProche('J'); u = pres(ouvrierDe('J'), 'J', b); capturer(u, b);
      let s = g; const pasIrr = () => { s = (s*1103515245 + 12345) % 2147483648; return 1/60 + (1/20 - 1/60)*s/2147483648; };
      m = dureeCapture(b, 'J', pasIrr, 40);
      V('capture à pas irrégulier (1/60 à 1/20 s, graine ' + g + ') : même durée à un pas près (' + (m.duree === null ? '—' : r2(m.duree)) + ' s)',
        m.duree !== null && m.duree >= EXTRACTEUR.duree - 1e-6 && m.duree < EXTRACTEUR.duree + 1/20 + 1e-6, m);
    }
    // 1 ter. Plusieurs ouvriers du même camp : pas plus vite.
    scene(); b = plusProche('J');
    const us = [0, 1, 2].map(k => pres(ouvrierDe('J'), 'J', b, (k - 1)*30));
    executerOrdre('J', {type:'capturer', ids:us.map(x => x.id), cibleId:b.id});
    m = dureeCapture(b, 'J', 0.05, 40);
    V('trois ouvriers du même camp : toujours 10 s (' + (m.duree === null ? '—' : r2(m.duree)) + ' s)', m.duree !== null && Math.abs(m.duree - EXTRACTEUR.duree) < 1e-6, m);
    // 2. Interruptions : éloignement, mort, autre ordre.
    const interruption = (nom, faire) => {
      scene(); const x = plusProche('J'), o = pres(ouvrierDe('J'), 'J', x); capturer(o, x);
      jusqua(() => x.capture && x.capture.t >= 5, 40);
      const avant = x.capture ? r2(x.capture.t) : null;
      faire(o, x); miseAJour(0.05);
      const apres = x.capture ? r2(x.capture.t) : null;
      return {x, o, avant, apres};
    };
    let k = interruption('loin', (o, x) => { o.x = x.x + 400; o.y = x.y; const p = pointLibre(o.x, o.y); o.x = p.x; o.y = p.y; o.chemin = null; });
    const reprise = dureeCapture(k.x, 'J', 0.05, 60);
    V('interruption : l’ouvrier éloigné (400 px) arrête la capture ; revenu, il repart de zéro (10 s)',
      k.avant >= 5 && k.apres === null && k.x.camp === 'J' && reprise.duree !== null && Math.abs(reprise.duree - EXTRACTEUR.duree) < 1e-6, {avant:k.avant, apres:k.apres, reprise});
    k = interruption('mort', o => tuer(o, null));
    avancer(8);
    V('interruption : ouvrier tué, la capture tombe (et rien n’avance ensuite)', k.avant >= 5 && k.apres === null && !k.x.capture && k.x.camp === 'N', {avant:k.avant, apres:k.apres});
    k = interruption('ordre', o => executerOrdre('J', {type:'arret', ids:[o.id]}));
    avancer(8);
    V('interruption : autre ordre (arrêt), la capture tombe', k.avant >= 5 && k.apres === null && !k.x.capture && k.x.camp === 'N', {avant:k.avant, apres:k.apres});
    k = interruption('deplacement', (o, x) => executerOrdre('J', {type:'droit', ids:[o.id], x:x.x + 500, y:x.y, cibleId:null}));
    V('interruption : ordre de déplacement, la capture tombe', k.avant >= 5 && k.apres === null, {avant:k.avant, apres:k.apres});
    // 3. Capture contestée.
    scene(); b = plusProche('J');
    const uj = pres(ouvrierDe('J'), 'J', b, 0, b.rayon + 25), ui = pres(ouvrierDe('I'), 'I', b, 0, -b.rayon - 25);
    capturer(uj, b);
    jusqua(() => b.capture && b.capture.t >= 4, 40);
    const tAvant = b.capture && b.capture.t;
    capturer(ui, b);
    jusqua(() => b.capture && b.capture.conteste, 40);
    const fige = b.capture ? b.capture.t : null;
    avancer(15);
    const apres15 = b.capture ? {t:b.capture.t, conteste:b.capture.conteste} : null;
    V('capture contestée (J et I sur place) : rien n’avance pendant 15 s, l’extracteur reste neutre',
      tAvant >= 4 && fige !== null && apres15 && apres15.conteste && Math.abs(apres15.t - fige) < 1e-9 && b.camp === 'N' && /contestée/.test(ligneCaptureExtracteur(b)), {tAvant, fige, apres15});
    tuer(ui, null);
    m = dureeCapture(b, 'J', 0.05, 30);
    V('fin de la contestation : J reprend où il en était (temps total hors contestation : 10 s)', b.camp === 'J' && m.duree !== null && Math.abs(m.duree - (EXTRACTEUR.duree - fige)) < 0.051, {fige, reste:m.duree});
    // 4. Allié ou à soi : pas de capture.
    scene(); b = plusProche('J');
    capturerExtracteur(b, 'K');
    u = pres(ouvrierDe('J'), 'J', b);
    const refus = capturer(u, b);
    executerOrdre('J', {type:'droit', ids:[u.id], x:b.x, y:b.y, cibleId:b.id});
    avancer(12);
    V('extracteur d’un allié : ordre « capturer » refusé, clic droit sans capture, il reste à l’allié',
      !refus.ok && /allié/.test(refus.motif) && !(u.ordre && u.ordre.type === 'capturer') && b.camp === 'K' && !b.capture, {refus, ordre:u.ordre && u.ordre.type});
    capturerExtracteur(b, 'J');
    const refus2 = capturer(u, b);
    V('extracteur à soi : ordre refusé', !refus2.ok && /déjà à vous/.test(refus2.motif), refus2);
    // Jamais réparé.
    b.pv = b.pvMax*0.5;
    executerOrdre('J', {type:'droit', ids:[u.id], x:b.x, y:b.y, cibleId:b.id});
    avancer(5);
    V('extracteur entamé : ni réparé par un ouvrier (clic droit), ni proposé à la réparation', !(u.ordre && u.ordre.type === 'reparer') && b.pv === b.pvMax*0.5 && batimentAReparer(u, 2000) !== b, {ordre:u.ordre && u.ordre.type, pv:b.pv});
    // 5. Revenu exact sur 60 s.
    scene(); b = plusProche('J'); u = pres(ouvrierDe('J'), 'J', b); capturer(u, b);
    dureeCapture(b, 'J', 0.05, 40);
    verse = {};
    avancer(60, 0.05);
    const v1 = verse.J || 0;
    verse = {}; const res0 = camps.J.reserves;
    let s2 = 7; const pasIrr2 = () => { s2 = (s2*1103515245 + 12345) % 2147483648; return 1/60 + (1/20 - 1/60)*s2/2147483648; };
    const t0 = temps; avancer(60, pasIrr2);
    const v2 = verse.J || 0, duree2 = temps - t0;
    V('revenu : 10 réserves toutes les 5 s, 120 sur 60 s au pas fixe (' + v1 + ') ; à pas irrégulier ' + v2 + ' sur ' + r2(duree2) + ' s',
      v1 === 120 && v2 === 120, {v1, v2, duree2:r2(duree2)});
    V('fiche : revenu affiché', /10 réserves toutes les 5 s/.test(ligneRevenuExtracteur(b, 'J')) && ligneProprioExtracteur(b, 'J') === 'Propriétaire : vous' && ligneProprioExtracteur(plusProcheN() || {camp:'N'}, 'J') === 'Propriétaire : neutre',
      [ligneProprioExtracteur(b, 'J'), ligneRevenuExtracteur(b, 'J')]);
    // 6. Reprise par un ennemi, messages aux deux camps, revenu qui change de main.
    messages = [];
    const uI = pres(ouvrierDe('I'), 'I', b, 0, -b.rayon - 25);
    capturer(uI, b);
    m = dureeCapture(b, 'I', 0.05, 60);
    verse = {}; avancer(10.01);
    V('reprise par un ennemi : 10 s, messages au nouveau et à l’ancien propriétaire, le revenu va au nouveau',
      b.camp === 'I' && m.duree !== null && Math.abs(m.duree - EXTRACTEUR.duree) < 1e-6 && messages.some(x => x.camp === 'I' && /capturé/.test(x.texte)) && messages.some(x => x.camp === 'J' && /nous a été pris/.test(x.texte))
      && (verse.I || 0) === 20 && !verse.J, {camp:b.camp, duree:m.duree, verse, messages});
    // 7. Destruction par l'ennemi (J attaque l'extracteur de I).
    const soldat = pres('operateur', 'J', b, 0, b.rayon + 120);
    for(let n = 0; n < 5; n++) pres('operateur', 'J', b, (n - 2)*30, b.rayon + 150);
    const att = ents.filter(e => e.camp === 'J' && e.type === 'operateur' && !e.mort);
    const peut = peutCibler(soldat, b);
    executerOrdre('J', {type:'droit', ids:att.map(e => e.id), x:b.x, y:b.y, cibleId:b.id});
    const tDetruit = jusqua(() => b.mort, 240);
    avancer(2);
    V('destruction : un extracteur ennemi s’attaque et se détruit ; perdu pour la partie', peut && b.mort && tDetruit !== null && !ents.some(e => e === b) && extracteursEnJeu().length === extracteursCarte(CARTE).length - 1,
      {peut, tDetruit, restants:extracteursEnJeu().length});
    // 8. Neutre non attaquable (ordre, tir automatique, explosion de zone).
    scene(); b = plusProche('J');
    const s1 = pres('operateur', 'J', b, 0, b.rayon + 60);
    executerOrdre('J', {type:'droit', ids:[s1.id], x:b.x, y:b.y, cibleId:b.id});
    avancer(6);
    explosionZone(b.x, b.y, 120, 500, 'obus', s1);
    V('extracteur neutre : ni visé (ordre devenu déplacement), ni touché par une explosion de zone', !peutCibler(s1, b) && !(s1.ordre && s1.ordre.type === 'attaquer') && b.pv === b.pvMax, {ordre:s1.ordre && s1.ordre.type, pv:b.pv});
    // 9. Propriétaire éliminé → neutre ; l'extracteur ne compte pas pour rester en vie.
    scene(); b = plusProche('I');
    capturerExtracteur(b, 'I');
    b.pv = 900;
    for(const e of ents) if(e.camp === 'I' && e.est === 'batiment' && !estExtracteur(e)) tuer(e, null);
    avancer(2.5);
    V('ne compte pas pour rester en vie : I, qui n’a plus que son extracteur, est éliminé', camps.I.elimine, {elimine:camps.I.elimine});
    V('propriétaire éliminé : l’extracteur redevient neutre, PV conservés, plus de revenu', b.camp === 'N' && b.pv === 900 && !b.mort && (verse = {}, avancer(6), !verse.I), {camp:b.camp, pv:b.pv});
    // 10. Clic droit : ouvriers et soldats mêlés sur un extracteur ennemi.
    scene(); b = plusProche('I'); capturerExtracteur(b, 'I');
    const o2 = pres(ouvrierDe('J'), 'J', b, 0, b.rayon + 60), s3 = pres('operateur', 'J', b, 40, b.rayon + 60);
    executerOrdre('J', {type:'droit', ids:[o2.id, s3.id], x:b.x, y:b.y, cibleId:b.id});
    V('clic droit mêlé sur un extracteur ennemi : l’ouvrier capture, le soldat attaque', o2.ordre && o2.ordre.type === 'capturer' && s3.ordre && s3.ordre.type === 'attaquer',
      {ouvrier:o2.ordre && o2.ordre.type, soldat:s3.ordre && s3.ordre.type});
    const refus3 = executerOrdre('J', {type:'capturer', ids:[s3.id], cibleId:b.id});
    V('ordre « capturer » donné à un soldat : refusé', !refus3.ok, refus3);
  }
  function plusProcheN(){ return extracteursEnJeu().find(e => e.camp === 'N'); }

  // ----------------------------------------------------------------- partie de 8 ordinateurs
  function partie8(){
    const ids = CAMPS_JOUEURS.slice(0, Math.min(8, emplacementsCarte(CARTE).length));
    const liste = ids.map((id, i) => ({id, faction:i % 2 ? 'karsk' : 'halden', equipe:'ABCDEFGH'[i], niveau:i % 3 === 1 ? 'normal' : 'difficile'}));
    const r = avecGraine(808, () => partieOrdinateurs(liste, duree || 600));
    const captures = Object.fromEntries(Object.entries(r.camps).map(([id, c]) => [id, c.captures]));
    const total = Object.values(captures).reduce((s, n) => s + n, 0);
    const triche = Object.entries(r.camps).filter(([id, c]) => c.inexplique !== 0).map(([id, c]) => id + ' ' + c.inexplique);
    const parNiveau = {};
    for(const [id, c] of Object.entries(r.camps)) parNiveau[c.niveau] = (parNiveau[c.niveau] || 0) + c.captures;
    V('partie de ' + ids.length + ' ordinateurs (' + r.temps + ' s) : aucune erreur', !r.erreur, r.erreur || '');
    V('partie : des extracteurs capturés par les ordinateurs (' + total + ' captures)', total >= 3, {captures, parNiveau});
    V('partie : écart « inexpliqué » des réserves nul pour chaque camp (revenu des extracteurs compté)', !triche.length,
      {triche, extracteurs:Object.fromEntries(Object.entries(r.camps).map(([id, c]) => [id, c.extracteurs]))});
    V('partie : état des extracteurs à la fin', true, extracteursEnJeu().map(b => b.camp).join(' ') + ' (détruits : ' + (extracteursCarte(CARTE).length - extracteursEnJeu().length) + ')');
    return verdicts;
  }
}
window.testerExtracteurs = testerExtracteurs;

// ---------------------------------------------------------------------
//  Immeubles à occuper (28 novembre 2026, lot 4 de la grande carte, cahier travaux/carte8/CAHIER-LOT4.md § 6). À lancer
//  depuis la page de l'escarmouche, sur une carte qui en porte : front-de-sel.html?verif&carte=couronneVarenne
//    testerImmeubles()                    → carte, entrée, refus, effectif, tir (pas fixe et irrégulier), dégâts,
//                                           riposte, effondrement, sortie, réparation, élimination
//    testerImmeubles('partie', 900, g)    → partie de 8 ordinateurs (Difficile, Ultra et quelques Normale), graine g
//                                           (808 par défaut), pas irrégulier : erreurs, écart de réserves, immeubles
//                                           occupés par l'ordinateur au fil du temps, dégâts, ruines, extracteurs
//  Renvoie une liste de verdicts {nom, ok, detail}. Sur une carte sans champ « immeubles », dit qu'il n'y en a pas et
//  vérifie qu'aucun immeuble n'existe après le départ d'une partie.
// ---------------------------------------------------------------------
function testerImmeubles(quoi, duree, graine, niveauxVoulus){
  if(MISSION) return [{nom:'page', ok:false, detail:'testerImmeubles se lance depuis la page d’escarmouche (?verif), pas depuis une mission'}];
  window.enregistrerVictoire = () => {};
  const verdicts = [];
  const V = (nom, ok, detail) => { verdicts.push({nom, ok:!!ok, detail:typeof detail === 'string' ? detail : JSON.stringify(detail)}); };
  const liste3 = [{id:'J', faction:'halden', equipe:'A', ia:false}, {id:'I', faction:'karsk', equipe:'B', ia:true}, {id:'K', faction:'halden', equipe:'A', ia:true}];
  const immeublesEnJeu = () => ents.filter(e => estImmeuble(e) && !e.mort);
  if(!immeublesCarte(CARTE).length){
    reinitialiserPartie(); demarrer('halden', liste3.slice(0, 2));
    V('carte sans champ « immeubles » (' + CARTE.id + ') : aucun immeuble à tester', true, 'lancer sur ?verif&carte=couronneVarenne pour les règles');
    V('carte sans champ « immeubles » : aucun immeuble créé au départ', immeublesEnJeu().length === 0, {n:immeublesEnJeu().length});
    return verdicts;
  }
  if(quoi === 'partie') return partie8();
  const ecouteurAvant = ecouteurNotifications;
  let messages = [];
  try {
    ecouteurNotifications = (camp, texte) => messages.push({camp, texte});
    essaisCarte(); essaisEntree(); essaisTir(); essaisEffondrement(); essaisSortieReparation(); essaisElimination(); essaisIA();
  } catch(err){
    V('exécution de l’essai', false, 'ERREUR t=' + (typeof temps === 'number' ? temps.toFixed(2) : '?') + ' ' + err.message + ' | ' + String(err.stack || '').split('\n').slice(1, 3).join(' | '));
  } finally {
    ecouteurNotifications = ecouteurAvant;
  }
  return verdicts;

  // Scène : J (joueur) et K alliés (équipe A), I ennemi (équipe B) ; ordinateurs arrêtés, plus aucune unité.
  function scene(){
    reinitialiserPartie();
    demarrer('halden', liste3);
    for(const id in etatsIA) etatsIA[id].active = false;
    for(const e of ents) if(e.est === 'unite') e.mort = true;
    miseAJour(0.05);
    projectiles.length = 0; messages = [];
    for(const id of campsEnJeu()) camps[id].reserves = 5000;
  }
  function qg(id){ return ents.find(e => e.camp === id && e.type === 'qg' && !e.mort); }
  // Immeuble le plus proche de la base de J (ouest de la ville) ; n : rang (0 le plus proche).
  function immeuble(n){ return immeublesEnJeu().sort((a, b) => dist(a, qg('J')) - dist(b, qg('J')))[n || 0]; }
  // Unité posée au point libre le plus proche de (dx, dy) relatif au centre de l'immeuble (par défaut : 150 px au sud).
  function pres(type, camp, b, dx, dy){ const p = pointLibre(b.x + (dx || 0), b.y + (dy === undefined ? b.rayon + 90 : dy)); return creerUnite(type, camp, p.x, p.y); }
  function occuper(camp, us, b){ return executerOrdre(camp, {type:'occuper', ids:us.map(u => u.id), cibleId:b.id}); }
  function jusqua(cond, max, dt){
    const pas = typeof dt === 'function' ? dt : () => dt || 0.05, t0 = temps;
    while(temps - t0 < max){ miseAJour(pas()); if(cond()) return temps - t0; }
    return null;
  }
  function avancer(s, dt){ jusqua(() => false, s, dt); }
  // Scène avec n fantassins de J déjà entrés dans l'immeuble b (type : 'operateur' par défaut).
  function garnison(b, n, type){
    const us = []; for(let k = 0; k < n; k++) us.push(pres(type || 'operateur', 'J', b, (k - 2)*24));
    occuper('J', us, b);
    jusqua(() => us.every(u => u.dans === b), 40);
    return us;
  }
  function dedansOk(us, b){ return us.every(u => u.dans === b && !ents.includes(u) && b.occupants.includes(u)); }
  function caseDe(u){ return Math.floor(u.x/TUILE) + ',' + Math.floor(u.y/TUILE); }
  // Case libre injoignable depuis la première base (parcours en largeur, 8 voisins sans couper les coins, comme
  // trouverChemin), ou null.
  function caseIsolee(){
    const vu = new Uint8Array(COLS*LIGNES), b0 = emplacementsCarte(CARTE)[0], d = plusProcheLibre(b0.c + 1, b0.r + 4), file = [d[1]*COLS + d[0]];
    vu[file[0]] = 1;
    for(let i = 0; i < file.length; i++){
      const k = file[i], c = k % COLS, r = (k/COLS)|0;
      for(let v = 0; v < 8; v++){
        const dc = VOISIN_C[v], dr = VOISIN_R[v], nc = c + dc, nr = r + dr, nk = nr*COLS + nc;
        if(nc < 0 || nr < 0 || nc >= COLS || nr >= LIGNES || vu[nk] || grille[nk] !== 0) continue;
        if(dc && dr && (grille[r*COLS + c + dc] !== 0 || grille[(r + dr)*COLS + c] !== 0)) continue;
        vu[nk] = 1; file.push(nk);
      }
    }
    for(let k = 0; k < COLS*LIGNES; k++) if(grille[k] === 0 && !vu[k]) return [k % COLS, (k/COLS)|0];
    return null;
  }

  // ----------------------------------------------------------------- carte
  function essaisCarte(){
    scene();
    const E = immeublesEnJeu(), voulus = immeublesCarte(CARTE);
    V('carte : ' + voulus.length + ' immeubles posés au départ, neutres, intacts, aux cases et aux noms de la carte',
      E.length === 10 && voulus.length === 10 && E.every(b => b.camp === 'N' && b.pv === 1500 && b.pvMax === 1500 && !b.ruine && !b.occupants.length)
      && voulus.every(v => E.some(b => b.c === v.c && b.r === v.r && b.quartier === v.nom)), {poses:E.length, voulus:voulus.length});
    V('carte : les dix pâtés de maisons ne sont plus des décors (huit faubourgs et fermes restent)',
      STRUCTURES.length === 8 && !STRUCTURES.some(s => /^Quartier/.test(s.nom || '')), {structures:STRUCTURES.length});
    V('carte : grille bloquée sous chaque immeuble (3 × 3 cases)', E.every(b => { for(let r = b.r; r < b.r + 3; r++) for(let c = b.c; c < b.c + 3; c++) if(grille[r*COLS + c] !== 3) return false; return true; }), '');
    V('carte : l’immeuble ne figure ni dans la barre de construction, ni dans Object.keys(BATIMENTS), ni dans la table du jeu en ligne',
      ['halden', 'karsk'].every(f => !batimentsConstructibles(FACTIONS[f]).includes('immeuble')) && !Object.keys(BATIMENTS).includes('immeuble') && !tablesReseau().batiments.includes('immeuble') && BATIMENTS.immeuble.pv === 1500, '');
    // Accès à pied depuis la base la plus proche : fin du chemin au pied du mur (moins de 30 px du carré de l'emprise).
    const bases = emplacementsCarte(CARTE).map(e => ({x:(e.c + 1.5)*TUILE, y:(e.r + 1.5)*TUILE + 90}));
    const acces = E.map(b => {
      const depart = bases.slice().sort((a, c) => Math.hypot(a.x - b.x, a.y - b.y) - Math.hypot(c.x - b.x, c.y - b.y))[0];
      const p = pointLibre(depart.x, depart.y), ch = trouverChemin(p.x, p.y, b.x, b.y), f = ch && ch.length ? ch[ch.length - 1] : null;
      return {c:b.c, r:b.r, fin:f ? Math.round(distBordCarre(f, b)) : null};
    });
    V('carte : chaque immeuble accessible à pied depuis la base la plus proche (fin du chemin à moins de 30 px du mur)',
      acces.every(a => a.fin !== null && a.fin < 30), acces.map(a => a.c + ',' + a.r + ' ' + a.fin).join(' ; '));
    // Cases libres toujours reliées : les cases libres injoignables depuis une base sont les mêmes avec et sans les
    // immeubles (aucune poche nouvelle). Parcours en largeur, 4 voisins.
    const injoignables = () => {
      const vu = new Uint8Array(COLS*LIGNES), b0 = emplacementsCarte(CARTE)[0], file = [];
      const d = plusProcheLibre(b0.c + 1, b0.r + 4); file.push(d[1]*COLS + d[0]); vu[file[0]] = 1;
      for(let i = 0; i < file.length; i++){
        const k = file[i], c = k % COLS, r = (k/COLS)|0;
        for(const [dc, dr] of [[1, 0], [-1, 0], [0, 1], [0, -1]]){
          const nc = c + dc, nr = r + dr, nk = nr*COLS + nc;
          if(nc < 0 || nr < 0 || nc >= COLS || nr >= LIGNES || vu[nk] || grille[nk] !== 0) continue;
          vu[nk] = 1; file.push(nk);
        }
      }
      const l = []; for(let k = 0; k < COLS*LIGNES; k++) if(grille[k] === 0 && !vu[k]) l.push(k);
      return l;
    };
    const avec = injoignables();
    const sauve = []; for(const b of E) for(let r = b.r; r < b.r + 3; r++) for(let c = b.c; c < b.c + 3; c++){ sauve.push(r*COLS + c); grille[r*COLS + c] = 0; }
    const sans = injoignables();
    for(const k of sauve) grille[k] = 3;
    const nouvelles = avec.filter(k => !sans.includes(k));
    V('carte : toutes les cases libres restent reliées (aucune poche créée par les immeubles ; ' + avec.length + ' cases déjà isolées sans eux : ' + sans.length + ')',
      nouvelles.length === 0, {nouvelles:nouvelles.length, avec:avec.length, sans:sans.length});
  }

  // ----------------------------------------------------------------- entrée et refus
  function essaisEntree(){
    scene();
    const b = immeuble(0);
    const u = pres('operateur', 'J', b);
    selectionner([u]); groupes['1'] = [u];
    const r = occuper('J', [u], b);
    const t = jusqua(() => u.dans === b, 30);
    miseAJour(0.05);
    // Rappel du groupe 1 : l'occupant y reste mais n'est pas sélectionné. (29 novembre 2026, lot « confort » : les
    // groupes ne se rappellent plus par la touche « 1 » de la rangée du haut mais par un appui court sur le pavé
    // numérique ; l'essai passe par les mêmes fonctions que cette touche, groupeAppui puis groupeRelache.)
    const compagnon = pres('operateur', 'J', b, 0, b.rayon + 200); groupes['1'].push(compagnon);
    groupeAppui('1', 0); groupeRelache('1', 100);
    const rappel = selection.slice();
    V('entrée : ordre accepté, l’unité va au pied du mur et entre (' + (t === null ? '—' : t.toFixed(2)) + ' s) ; hors de ents et de la sélection ; gardée dans son groupe, ignorée au rappel',
      r.ok && t !== null && dedansOk([u], b) && !u.selectionne && groupes['1'].includes(u) && !rappel.includes(u) && rappel.includes(compagnon), {r:r.ok, t, rappel:rappel.map(e => e.id)});
    selectionner([]); compagnon.mort = true; miseAJour(0.05);
    V('entrée : l’immeuble passe au camp du premier entré, message au camp ; fiche « vous », « Occupants : 1 / 5 »',
      b.camp === 'J' && messages.some(m => m.camp === 'J' && /Immeuble occupé/.test(m.texte)) && ligneProprioExtracteur(b, 'J') === 'Propriétaire : vous'
      && /^Occupants : 1 \/ 5 — Opérateur 95\/95$/.test(ligneOccupantsImmeuble(b)) && couleurCamp(b.camp) === camps.J.couleur,
      [ligneProprioExtracteur(b, 'J'), ligneOccupantsImmeuble(b), ligneProprioExtracteur(b, 'I')]);
    V('entrée : un occupant n’est plus ciblable (unité ennemie à côté)', !peutCibler(pres('conscrit', 'I', b, 0, -b.rayon - 60), u), '');
    // Quatre de plus : cinq dedans ; le sixième est refusé (ordre) ; ils comptent dans l'effectif.
    const autres = [0, 1, 2, 3].map(k => pres('operateur', 'J', b, (k - 1.5)*24));
    occuper('J', autres, b);
    jusqua(() => b.occupants.length === 5, 40);
    for(const e of ents) if(e.camp === 'I' && e.est === 'unite') e.mort = true;
    miseAJour(0.05);
    const dehors = ents.filter(e => e.camp === 'J' && e.est === 'unite' && !e.mort).length;
    V('effectif : les 5 occupants comptent dans l’effectif du camp (population ' + population.J + ' = ' + dehors + ' dehors + 5)', b.occupants.length === 5 && population.J === dehors + 5, {pop:population.J, dehors});
    const sixieme = pres('operateur', 'J', b), r6 = occuper('J', [sixieme], b);
    V('refus : sixième occupant (plein)', !r6.ok && /plein/.test(r6.motif), r6);
    const ouv = pres('technicien', 'J', b), soi = pres('mecano', 'J', b), veh = pres('lynx', 'J', b);
    const b2 = immeuble(1);
    const ro = occuper('J', [ouv], b2), rs = occuper('J', [soi], b2), rv = occuper('J', [veh], b2);
    V('refus : ouvrier, soigneur, véhicule (« infanterie de combat »)', !ro.ok && !rs.ok && !rv.ok && [ro, rs, rv].every(x => /infanterie de combat/.test(x.motif)), [ro.motif, rs.motif, rv.motif]);
    // Allié : K occupe b2 ; J refusé.
    const k1 = pres('operateur', 'K', b2, 0, -b2.rayon - 40); occuper('K', [k1], b2); jusqua(() => k1.dans === b2, 30);
    const ra = occuper('J', [sixieme], b2);
    V('refus : immeuble d’un allié (pas chez un coéquipier)', b2.camp === 'K' && !ra.ok && /allié/.test(ra.motif), ra);
    // Ennemi : I occupe b3 ; J refusé à l'ordre « occuper » ; le clic droit de fantassins devient une attaque.
    const b3 = immeuble(9), i1 = pres('conscrit', 'I', b3, 0, -b3.rayon - 40);   // le plus loin de la garnison de J
    occuper('I', [i1], b3); jusqua(() => i1.dans === b3, 30);
    const re = occuper('J', [sixieme], b3);
    executerOrdre('J', {type:'droit', ids:[sixieme.id], x:b3.x, y:b3.y, cibleId:b3.id});
    V('refus : immeuble ennemi (ordre refusé) ; clic droit dessus = attaque', b3.camp === 'I' && !re.ok && /ennemi/.test(re.motif) && sixieme.ordre && sixieme.ordre.type === 'attaquer' && sixieme.ordre.cible === b3,
      {re:re.motif, ordre:sixieme.ordre && sixieme.ordre.type});
    // Clic droit mêlé sur un immeuble neutre : le fantassin entre, l'ouvrier se déplace.
    const b4 = immeuble(3), f = pres('operateur', 'J', b4), o = pres('technicien', 'J', b4, 30);
    executerOrdre('J', {type:'droit', ids:[f.id, o.id], x:b4.x, y:b4.y, cibleId:b4.id});
    V('clic droit mêlé sur un immeuble neutre : le fantassin y va pour entrer, l’ouvrier se déplace', f.ordre && f.ordre.type === 'occuper' && o.ordre && o.ordre.type === 'aller',
      {f:f.ordre && f.ordre.type, o:o.ordre && o.ordre.type});
    // Ruine : refus.
    infliger(b3, 5000, pres('operateur', 'J', b3, 0, b3.rayon + 150));
    const rr = occuper('J', [f], b3);
    V('refus : ruine', b3.ruine && !rr.ok && /ruine/.test(rr.motif), rr);
    // Ordre « occuper » qui arrive trop tard (plein entre-temps) : l'ordre tombe, l'unité reste dehors.
    scene();
    const c = immeuble(0), quatre = garnison(c, 4), tard = pres('operateur', 'J', c, 0, -c.rayon - 200), vite = pres('operateur', 'J', c, 0, c.rayon + 30);
    occuper('J', [tard], c); occuper('J', [vite], c);
    jusqua(() => c.occupants.length === 5, 20); avancer(10);
    V('ordre tombé : immeuble plein à l’arrivée, l’unité reste dehors sans ordre', quatre.length === 4 && c.occupants.length === 5 && ents.includes(tard) && !tard.dans && !tard.ordre, {n:c.occupants.length, ordre:tard.ordre && tard.ordre.type});
    // Ordre qui n'aboutit jamais (29 novembre 2026) : 30 s de jeu cumulées sans entrer (pas irrégulier), ou aucun chemin.
    scene();
    // (l'immeuble le plus à l'est : plus de 40 s de marche depuis le QG de J)
    const e = immeuble(9), qj = qg('J'), pj =pointLibre(qj.x, qj.y + 160), loinU = creerUnite('operateur', 'J', pj.x, pj.y);
    occuper('J', [loinU], e);
    const pasL = pasIrreguliers(17); let tChute = null; const t0 = temps;
    // (Relecture du 29 novembre 2026 : le délai ne court qu'au pied de l'immeuble. Une longue marche ne fait plus tomber
    // l'ordre ; une unité retenue à 100 px du mur, remise en place à chaque pas, le voit tomber après 30 s.)
    while(temps - t0 < 40){ miseAJour(pasL()); if(!loinU.ordre) break; }
    V('ordre « occuper » donné de loin (QG de J, immeuble le plus à l’est) : toujours en marche après 40 s de jeu, l’ordre ne tombe pas en route',
      !!loinU.ordre && loinU.ordre.type === 'occuper' && !loinU.dans && distBordCarre(loinU, e) > IMMEUBLE.pied, {ordre:loinU.ordre && loinU.ordre.type, d:Math.round(distBordCarre(loinU, e))});
    scene();
    const e2 = immeuble(0), retenu = pres('operateur', 'J', e2, 0, e2.rayon + 100), xr = retenu.x, yr = retenu.y, t1 = temps;
    occuper('J', [retenu], e2);
    while(temps - t1 < 40){ miseAJour(pasL()); if(!retenu.ordre){ tChute = temps - t1; break; } retenu.x = xr; retenu.y = yr; }
    V('ordre « occuper » qui n’aboutit pas (unité retenue à 100 px du mur) : il tombe après ' + IMMEUBLE.delaiEntree + ' s de jeu au pied de l’immeuble (pas irrégulier : ' + (tChute === null ? '—' : tChute.toFixed(3)) + ' s), l’unité reste dehors',
      tChute !== null && tChute > IMMEUBLE.delaiEntree - 1e-9 && tChute <= IMMEUBLE.delaiEntree + PAS_MAX_IRREGULIER + 1e-9 && !retenu.dans && ents.includes(retenu), {tChute, d:Math.round(distBordCarre(retenu, e2))});
    const poche = caseIsolee();
    if(poche){
      const pu = creerUnite('operateur', 'J', (poche[0] + .5)*TUILE, (poche[1] + .5)*TUILE);
      const ro = occuper('J', [pu], e2); miseAJour(0.05);
      V('ordre « occuper » sans chemin (unité dans une case isolée ' + poche.join(',') + ') : accepté, puis tombe au premier pas', ro.ok && !pu.ordre && !pu.dans, {ok:ro.ok, ordre:pu.ordre && pu.ordre.type});
    } else V('ordre « occuper » sans chemin : aucune case isolée sur la carte pour l’essayer', false, '');
  }

  // ----------------------------------------------------------------- tir
  function essaisTir(){
    // Cible immortelle d'I posée au sud, à 190 px du mur (portée de l'opérateur : 200).
    const compterTirs = (pas, s) => {
      scene();
      const b = immeuble(0), us = garnison(b, 1);
      const c = pres('conscrit', 'I', b, 0, b.rayon + 190 + 7);
      c.pv = c.pvMax = 1e9;
      const tirer0 = window.tirer; let n = 0;
      window.tirer = function(u){ if(u.dans) n++; return tirer0.apply(this, arguments); };
      try { avancer(2, pas); n = 0; const t0 = temps; avancer(s, pas); return {n, duree:temps - t0, d:Math.round(distBord(us[0], c) - b.rayon), pv:us[0].pv, cible:c.cible === b}; }
      finally { window.tirer = tirer0; }
    };
    const f = compterTirs(0.05, 30), i = compterTirs(pasIrreguliers(5), 30);
    const attendu = Math.floor(30/UNITES.operateur.cadence);
    V('tir de l’intérieur à la portée de l’unité (bord à ' + f.d + ' px) : pas fixe ' + f.n + ' tirs, pas irrégulier ' + i.n + ' tirs en 30 s (cadence 0,9 : ' + attendu + ')',
      f.n >= attendu - 1 && f.n <= attendu + 1 && Math.abs(f.n - i.n) <= 1, {fixe:f, irregulier:i});
    // Pas de rafale à l'entrée (relecture du 29 novembre 2026) : une unité restée longtemps sans tirer (recharge et délai
    // de recherche très négatifs, comme majUnite les laisse) entre avec un ennemi à portée ; elle tire à sa cadence.
    for(const pasR of [0.05, 0.016]){
      scene();
      const br = immeuble(0), ur = pres('operateur', 'J', br, 0, br.rayon + 30);
      ur.recharge = -300; ur.scan = -300;
      const cr = pres('conscrit', 'I', br, 0, br.rayon + 150); cr.pv = cr.pvMax = 1e9;
      const tirer0 = window.tirer; let nr = 0;
      window.tirer = function(u){ if(u === ur && u.dans) nr++; return tirer0.apply(this, arguments); };
      let dedans = false, t0r = 0;
      try {
        occuper('J', [ur], br);
        jusqua(() => !!ur.dans, 10);
        dedans = !!ur.dans; t0r = temps;
        ur.recharge = Math.min(ur.recharge, 0);
        while(temps - t0r < 4) miseAJour(pasR);
      } finally { window.tirer = tirer0; }
      const maxi = Math.floor(4/UNITES.operateur.cadence) + 1;
      V('pas de rafale à l’entrée (unité au repos depuis 300 s, pas de ' + pasR + ' s) : ' + nr + ' tirs dans les 4 premières secondes (' + maxi + ' au plus)',
        dedans && nr >= 2 && nr <= maxi, {nr, maxi, dedans});
    }
    // Hors de portée (bord à 215 px) : aucun tir.
    scene();
    let b = immeuble(0); const us = garnison(b, 1);
    const loin = pres('conscrit', 'I', b, 0, b.rayon + 215 + 7); loin.pv = loin.pvMax = 1e9;
    const pv0 = loin.pv; avancer(6);
    V('hors de portée (bord à 215 px) : aucun tir', loin.pv === pv0, {pv:loin.pv});
    // Immeuble occupé : visé d'office par une unité au repos à portée ; occupants intacts, armes de zone comprises.
    scene();
    b = immeuble(0); const g = garnison(b, 3, 'operateur');
    const ch = pres('ours', 'I', b, 0, b.rayon + 150); ch.pv = ch.pvMax = 1e9;
    avancer(8);
    const vise = ch.cible === b;
    explosionZone(b.x, b.y, 160, 600, 'obus', ch);
    avancer(10);
    V('immeuble occupé : visé d’office par une unité au repos à portée ; il encaisse, les occupants ne perdent rien (explosion de zone comprise)',
      vise && b.pv < b.pvMax && g.every(u => u.pv === u.pvMax && u.dans === b), {vise, pv:Math.round(b.pv), occupants:g.map(u => u.pv)});
    // Riposte : une unité d'I sans ordre touchée par un occupant riposte contre l'immeuble.
    const r = pres('grenadier', 'I', b, 0, -b.rayon - 300); r.pv = r.pvMax = 1e9; r.cible = null; r.ordre = null;
    infliger(r, 1, g[0]);
    V('riposte : l’unité touchée par un occupant vise l’immeuble (pas l’occupant)', r.cible === b, {cible:r.cible && r.cible.id, b:b.id});
    // Neutre : aucun dégât (tir, ordre, zone).
    const n = immeuble(5), s1 = pres('ours', 'I', n, 0, n.rayon + 60);
    executerOrdre('I', {type:'droit', ids:[s1.id], x:n.x, y:n.y, cibleId:n.id});
    explosionZone(n.x, n.y, 160, 900, 'obus', s1); infliger(n, 500, s1);
    avancer(4);
    V('immeuble neutre : ni visé (le clic droit d’un char devient un déplacement), ni touché par une explosion ni un coup direct',
      n.camp === 'N' && n.pv === n.pvMax && !peutCibler(s1, n) && !(s1.ordre && s1.ordre.type === 'attaquer'), {pv:n.pv, ordre:s1.ordre && s1.ordre.type});
  }

  // ----------------------------------------------------------------- effondrement
  function essaisEffondrement(){
    scene();
    const b = immeuble(0), g = garnison(b, 5);
    g.forEach((u, k) => { u.pv = 95 - k*13; });
    const avant = g.map(u => u.pv), pts0 = camps.I.points, a = pres('ours', 'I', b, 0, b.rayon + 150), k0 = a.kills;
    messages = [];
    infliger(b, 5000, a);
    const cases = new Set(g.map(caseDe));
    V('effondrement : 5 occupants sortis, à la moitié de leurs PV du moment, aucun mort, sur des cases libres distinctes hors de l’emprise',
      g.every((u, k) => !u.dans && ents.includes(u) && !u.mort && Math.abs(u.pv - avant[k]/2) < 1e-9 && libre(u.x, u.y) && distBordCarre(u, b) > 0 && !u.ordre) && cases.size === 5 && !b.occupants.length,
      {avant, apres:g.map(u => u.pv), cases:[...cases]});
    V('effondrement : ruine vivante, neutre, 0 PV, grille toujours bloquée ; points de commandement et victoire à l’auteur ; messages aux deux camps',
      b.ruine && !b.mort && b.camp === 'N' && b.pv === 0 && ents.includes(b) && grille[(b.r + 1)*COLS + b.c + 1] === 3
      && Math.abs(camps.I.points - pts0 - IMMEUBLE.valeur/180) < 1e-9 && a.kills === k0 + 1
      && messages.some(m => m.camp === 'J' && /effondré/.test(m.texte)) && messages.some(m => m.camp === 'I' && /effondré/.test(m.texte)), {points:camps.I.points - pts0, kills:a.kills, messages});
    avancer(5);
    const o = pres('technicien', 'J', b, 0, b.rayon + 40), m = pres('mecano', 'J', b, 30, b.rayon + 40);
    executerOrdre('J', {type:'droit', ids:[o.id], x:b.x, y:b.y, cibleId:b.id});
    avancer(5);
    V('ruine : ni ciblée, ni endommagée, ni occupable, ni réparable (ouvrier, soigneur)',
      !peutCibler(a, b) && (infliger(b, 100, a), b.pv === 0) && !!refusOccuper('J', b) && !(o.ordre && o.ordre.type === 'reparer') && !peutSoigner(m, b) && batimentAReparer(o, 2000) !== b && b.ruine,
      {ordre:o.ordre && o.ordre.type, pv:b.pv});
    V('ruine : aucun tir automatique ne la vise (char ennemi au repos à côté)', a.cible !== b, {cible:a.cible && a.cible.id});
    // Effondrement par une arme de zone : la même explosion ne frappe pas les occupants qui viennent de sortir.
    scene();
    const z = immeuble(0), gz = garnison(z, 5);
    gz.forEach((u, k) => { u.pv = 90 - k*10; });
    const avz = gz.map(u => u.pv), az = pres('ours', 'I', z, 0, z.rayon + 150);
    explosionZone(z.x, z.y, 160, 5000, 'obus', az);
    V('effondrement par une explosion de zone : 5 sortis vivants, exactement à la moitié de leurs PV (la même explosion ne les touche pas)',
      z.ruine && gz.every((u, k) => !u.mort && ents.includes(u) && Math.abs(u.pv - avz[k]/2) < 1e-9), {avant:avz, apres:gz.map(u => u.pv)});
    miseAJour(0.05); explosionZone(z.x, z.y, 160, 100, 'obus', az);
    V('au pas suivant, les anciens occupants redeviennent vulnérables (explosion de 100)', gz.some(u => u.pv < avz[gz.indexOf(u)]/2 - 1e-9), gz.map(u => u.pv));
  }

  // ----------------------------------------------------------------- sortie et réparation
  function essaisSortieReparation(){
    scene();
    const b = immeuble(0), g = garnison(b, 4);
    b.pv = 900;
    const refusI = executerOrdre('I', {type:'sortir', cibleId:b.id});
    const r = executerOrdre('J', {type:'sortir', cibleId:b.id});
    V('bouton « Faire sortir » (ordre sortir) : tous dehors, sans ordre, sur des cases libres ; immeuble neutre, PV conservés ; refusé à un autre camp',
      r.ok && !refusI.ok && g.every(u => !u.dans && ents.includes(u) && !u.ordre && libre(u.x, u.y)) && b.camp === 'N' && b.pv === 900 && !b.occupants.length,
      {r:r.ok, refusI:refusI.motif, camp:b.camp, pv:b.pv});
    // Neutre : pas réparé (clic droit d'un ouvrier : pas d'ordre « réparer »).
    const o = pres('technicien', 'J', b, 0, b.rayon + 40);
    executerOrdre('J', {type:'droit', ids:[o.id], x:b.x, y:b.y, cibleId:b.id});
    avancer(6);
    V('immeuble neutre entamé : pas réparé (ouvrier), PV gardés', b.pv === 900 && !(o.ordre && o.ordre.type === 'reparer'), {pv:b.pv, ordre:o.ordre && o.ordre.type});
    // Occupé : réparé par un ouvrier (clic droit) ; vidé pendant la réparation, l'ordre tombe.
    occuper('J', [g[0]], b); jusqua(() => g[0].dans === b, 30);
    executerOrdre('J', {type:'droit', ids:[o.id], x:b.x, y:b.y, cibleId:b.id});
    const ordre = o.ordre && o.ordre.type;
    avancer(10);
    const pvRep = b.pv;
    executerOrdre('J', {type:'sortir', cibleId:b.id});
    avancer(0.2); const pvVide = b.pv; avancer(5);
    V('immeuble occupé : réparé par un ouvrier (clic droit) ; vidé, la réparation s’arrête', ordre === 'reparer' && pvRep > 900 && b.pv === pvVide && b.camp === 'N' && !(o.ordre && o.ordre.type === 'reparer'),
      {ordre, pvRep:Math.round(pvRep), pvVide:Math.round(pvVide), pvFin:Math.round(b.pv)});
  }

  // ----------------------------------------------------------------- élimination
  // (1er décembre 2026, lot règles, seconde passe, décision de l'orchestrateur : la règle 1 fait mourir les unités d'un
  // camp éliminé, occupants compris. Le verdict d'avant est gardé tel quel, règle 1 éteinte.)
  function essaisElimination(){
    const jouer = () => {
      scene();
      const b = immeuble(4), us = [0, 1].map(k => pres('conscrit', 'I', b, k*24 - 12, -b.rayon - 40));
      occuper('I', us, b); jusqua(() => us.every(u => u.dans === b), 30);
      for(const e of ents) if(e.camp === 'I' && e.est === 'batiment' && !estAnnexe(e)) tuer(e, null);
      avancer(2.5);
      return {b, us};
    };
    let {b, us} = jouer();
    V('ne compte pas pour rester en vie : I, qui n’a plus qu’un immeuble occupé, est éliminé', camps.I.elimine, {elimine:camps.I.elimine});
    V('camp éliminé (règle 1) : ses occupants sont ressortis puis morts avec ses autres unités, l’immeuble redevient neutre (PV gardés, pas en ruine)',
      b.camp === 'N' && !b.occupants.length && !b.ruine && us.every(u => !u.dans && u.mort) && b.pv === b.pvMax, {camp:b.camp, ruine:!!b.ruine, pvImmeuble:b.pv, occupants:us.map(u => ({dans:!!u.dans, mort:!!u.mort}))});
    ({b, us} = avecRegles({mortALElimination:false}, jouer));
    V('règle 1 éteinte : camp éliminé : ses occupants sortent sans dégât, l’immeuble redevient neutre (PV gardés)',
      b.camp === 'N' && !b.occupants.length && us.every(u => !u.dans && ents.includes(u) && u.pv === u.pvMax) && b.pv === b.pvMax, {camp:b.camp, pv:us.map(u => u.pv)});
  }

  // ----------------------------------------------------------------- ordinateur (immeublesIA appelé directement)
  // I (ennemi de J) est un ordinateur dont la réflexion est arrêtée : immeublesIA est appelé à la main, toutes les 0,8 s
  // de jeu comme dans majIA. Ses fantassins sont « en vague » (enVague, ordre attaqueDeplacement vers l'est lointain).
  function essaisIA(){
    const batsDe = id => ents.filter(e => e.camp === id && e.est === 'batiment' && !e.mort && !estAnnexe(e));
    const vague = (b, n, dx, dy) => { const l = []; for(let k = 0; k < n; k++){ const u = pres('conscrit', 'I', b, (dx || 0) + (k - n/2)*20, dy); u.enVague = true; u.ordre = {type:'attaqueDeplacement', x:LARG - 300, y:b.y}; l.push(u); } return l; };
    let ia8 = 0;
    const reflechir = (s, pas) => { let t = 0; const p = typeof pas === 'function' ? pas : () => pas || 0.05; while(t < s){ const h = p(); miseAJour(h); t += h; ia8 += h; if(ia8 >= 0.8){ ia8 -= 0.8; immeublesIA('I', batsDe('I')); } } };
    const niveau = (n, ancien) => { etatsIA.I.niveau = n; etatsIA.I.lotAncien = !!ancien; };
    // Plafonds : 3 par immeuble (en route compris), 2 immeubles par camp.
    scene(); niveau('difficile');
    const A = immeuble(4), us = vague(A, 8, 0, A.rayon + 150);
    immeublesIA('I', batsDe('I'));
    const vers = {}; for(const u of us) if(u.ordre && u.ordre.type === 'occuper') vers[u.ordre.bat.id] = (vers[u.ordre.bat.id] || 0) + 1;
    V('ordinateur Difficile : fantassins de vague à moins de ' + LOT_IA.immeubles.chemin + ' px envoyés dans les immeubles ; 3 au plus par immeuble, 2 immeubles au plus',
      Object.keys(vers).length === 2 && Object.values(vers).every(n => n === 3) && !!etatsIA.I.immeubles, vers);
    // Entrée puis sortie après 90 s sans ennemi à moins de 600 px (pas irrégulier), puis 120 s sans y revenir.
    const t0 = temps, pasA = pasIrreguliers(3); reflechir(30, pasA);
    const tenusAvant = ents.filter(x => estImmeuble(x) && x.camp === 'I').length;
    const dedans = us.filter(u => u.dans), b = dedans.length ? dedans[0].dans : null;
    const tCalme = b && etatsIA.I.immeubles.calme[b.id];
    let tSortie = null;
    if(b){ const t1 = temps; while(temps - t1 < 150 && b.camp === 'I') reflechir(0.2, pasA); tSortie = b.camp === 'N' ? temps : null; }
    V('ordinateur : entrée (' + tenusAvant + ' immeubles tenus), puis sortie après 90 s sans ennemi à moins de 600 px, pas irrégulier (' + (tSortie === null || tCalme == null ? '—' : (tSortie - tCalme).toFixed(2)) + ' s)',
      tenusAvant === 2 && tSortie !== null && tSortie - tCalme >= 90 - 1e-9 && tSortie - tCalme < 90 + 0.8 + PAS_MAX_IRREGULIER && !b.occupants.length,
      {depuisCalme:tSortie && tCalme != null ? +(tSortie - tCalme).toFixed(3) : null, depuisOrdre:tSortie && +(tSortie - t0).toFixed(2)});
    // Interdiction de retour : un fantassin de vague devant cet immeuble n'y est pas renvoyé pendant 120 s.
    if(b){
      // Fantassins que l'ordinateur a fait sortir (délai par unité, 29 novembre 2026) ; nouveaux fantassins devant b.
      const sortis = us.filter(u => !u.dans && ents.includes(u) && u.immeubleT > temps);
      for(const x of ents) if(estImmeuble(x) && x.camp === 'I') viderImmeuble(x);
      for(const u of ents) if(u.camp === 'I' && u.est === 'unite'){ u.ordre = {type:'attaqueDeplacement', x:LARG - 300, y:u.y}; u.enVague = true; }
      const frais = vague(b, 2, 0, b.rayon + 40);
      immeublesIA('I', batsDe('I'));
      const occ = u => u.ordre && u.ordre.type === 'occuper';
      const versB = ents.filter(u => u.camp === 'I' && occ(u) && u.ordre.bat === b).length;
      V('ordinateur : pas de retour dans l’immeuble quitté avant 120 s (de nouveaux fantassins vont dans un autre)', versB === 0 && etatsIA.I.immeubles.interdit[b.id] > temps && frais.some(occ),
        {versB, frais:frais.map(u => occ(u) ? u.ordre.bat.id : null), reste:+(etatsIA.I.immeubles.interdit[b.id] - temps).toFixed(1)});
      // Délai par unité : les sortis ne sont renvoyés dans AUCUN immeuble avant 120 s de jeu, ensuite si.
      const aucun = sortis.length > 0 && !sortis.some(occ);
      for(const u of frais){ u.ordre = null; u.mort = true; }
      const fin = Math.max(...sortis.map(u => u.immeubleT));
      jusqua(() => temps >= fin, 200, pasIrreguliers(21));
      const loin = immeuble(9);
      sortis.forEach((u, k) => { const p = pointLibre(loin.x + (k - 2)*20, loin.y + loin.rayon + 120); u.x = p.x; u.y = p.y; u.ordre = {type:'attaqueDeplacement', x:LARG - 300, y:u.y}; u.enVague = true; u.chemin = null; });
      etatsIA.I.immeubles.interdit = {};
      immeublesIA('I', batsDe('I'));
      V('ordinateur : délai par unité, un fantassin sorti n’est renvoyé dans aucun immeuble avant 120 s de jeu (pas irrégulier), puis l’est de nouveau',
        aucun && sortis.some(occ), {sortis:sortis.length, apres:sortis.map(u => occ(u) ? u.ordre.bat.id : null)});
    }
    // Base menacée : il sort de ses immeubles, n'en occupe aucun, rappelle ceux qui étaient en route.
    scene(); niveau('difficile');
    const C = immeuble(4), g2 = vague(C, 2, 0, C.rayon + 60);
    immeublesIA('I', batsDe('I')); jusqua(() => g2.every(u => u.dans), 20);
    const enRoute = vague(C, 1, 0, -C.rayon - 250);
    immeublesIA('I', batsDe('I'));
    const avant = {dedans:C.occupants.length, route:enRoute[0].ordre && enRoute[0].ordre.type};
    pres('ours', 'J', qg('I'), 0, 200);
    immeublesIA('I', batsDe('I'));
    V('ordinateur : base menacée → sortie et rappel de ceux en route', avant.dedans === 2 && avant.route === 'occuper' && C.camp === 'N' && !C.occupants.length && !(enRoute[0].ordre && enRoute[0].ordre.type === 'occuper'), {avant, camp:C.camp});
    // Normale, Facile et interrupteur lotAncien : rien.
    for(const [n, anc] of [['normal', false], ['difficile', true], ['facile', false]]){
      scene(); niveau(n, anc);
      const D2 = immeuble(4), v2 = vague(D2, 3, 0, D2.rayon + 120);
      immeublesIA('I', batsDe('I'));
      V('ordinateur ' + n + (anc ? ' (lotAncien)' : '') + ' : aucun ordre « occuper », aucun état créé', !v2.some(u => u.ordre && u.ordre.type === 'occuper') && !etatsIA.I.immeubles, '');
    }
  }

  // ----------------------------------------------------------------- partie de 8 ordinateurs
  function partie8(){
    // niveauxVoulus (4e argument, facultatif) : niveaux des camps, dans l'ordre des emplacements (2 : duel ouest contre
    // est, par la grand-rue ; 4 ; 8 par défaut).
    const niveaux = Array.isArray(niveauxVoulus) ? niveauxVoulus : ['difficile', 'ultra', 'difficile', 'normal', 'ultra', 'difficile', 'normal', 'ultra'];
    const ids = CAMPS_JOUEURS.slice(0, Math.min(niveaux.length, emplacementsCarte(CARTE).length));
    const liste = ids.map((id, i) => ({id, faction:i % 2 ? 'karsk' : 'halden', equipe:'ABCDEFGH'[i], niveau:niveaux[i]}));
    const g = graine || 808, D = duree || 900;
    // Instruments (sans tirage au hasard, remis en place à la fin).
    const orig = {infliger:window.infliger, entrerImmeuble:window.entrerImmeuble, viderImmeuble:window.viderImmeuble, effondrerImmeuble:window.effondrerImmeuble};
    const M = {degatsDonnes:0, degatsRecus:0, recusParIA:0, entrees:{}, sorties:0, effondrements:0, releves:[], ripostes:0};
    window.infliger = function(c, deg, auteur){
      const pv0 = c.pv;
      const res = orig.infliger.apply(this, arguments);
      const perte = Math.max(0, pv0 - Math.max(0, c.pv));
      if(auteur && auteur.dans) M.degatsDonnes += perte;
      if(c.def && c.def.immeuble){ M.degatsRecus += perte; if(auteur && camps[auteur.camp] && camps[auteur.camp].ia) M.recusParIA += perte; }
      return res;
    };
    M.parUnite = {};   // id d'unité -> immeubles où elle est entrée, dans l'ordre (sauts d'un immeuble à l'autre)
    window.entrerImmeuble = function(u, b){
      const ok = orig.entrerImmeuble.apply(this, arguments);
      if(ok){ M.entrees[u.camp] = (M.entrees[u.camp] || 0) + 1; (M.parUnite[u.id] || (M.parUnite[u.id] = [])).push(b.id + '@' + Math.round(temps)); }
      return ok;
    };
    window.viderImmeuble = function(){ M.sorties++; return orig.viderImmeuble.apply(this, arguments); };
    window.effondrerImmeuble = function(b){ if(!b.ruine) M.effondrements++; return orig.effondrerImmeuble.apply(this, arguments); };
    let prochain = 0;
    const relever = () => {
      if(temps < prochain) return false;
      prochain += 60;
      const occ = ents.filter(b => estImmeuble(b) && !b.ruine && b.camp !== 'N');
      M.releves.push({t:Math.round(temps), tenus:occ.length, occupants:occ.reduce((s, b) => s + b.occupants.length, 0), camps:occ.map(b => b.camp).join(''), ruines:ents.filter(b => estImmeuble(b) && b.ruine).length});
      return false;
    };
    let r;
    try { r = avecGraine(g, () => partieOrdinateurs(liste, D, {pas:pasIrreguliers(g), arret:relever, sansFin:false})); }
    finally { Object.assign(window, orig); }
    relever();
    const triche = Object.entries(r.camps).filter(([id, c]) => c.inexplique !== 0).map(([id, c]) => id + ' ' + c.inexplique);
    const totalEntrees = Object.values(M.entrees).reduce((s, n) => s + n, 0);
    const maxTenus = Math.max(0, ...M.releves.map(x => x.tenus));
    V('partie de ' + ids.length + ' ordinateurs (' + r.temps + ' s, graine ' + g + ', pas irrégulier) : aucune erreur', !r.erreur, r.erreur || '');
    V('partie : écart « inexpliqué » des réserves nul pour chaque camp', !triche.length, {triche});
    V('partie : des immeubles occupés par les ordinateurs (' + totalEntrees + ' entrées ; au plus ' + maxTenus + ' tenus à la fois)', totalEntrees > 0 && maxTenus > 0,
      {entrees:M.entrees, parNiveau:Object.fromEntries(liste.map(k => [k.id, k.niveau]))});
    V('partie : immeubles occupés au fil du temps (relevé chaque minute)', true, M.releves.map(x => x.t + ' s : ' + x.tenus + ' tenus (' + x.occupants + ' occ., ' + (x.camps || '-') + '), ' + x.ruines + ' ruines').join(' ; '));
    V('partie : dégâts infligés depuis les immeubles et reçus par eux ; sorties, effondrements', true,
      {donnes:Math.round(M.degatsDonnes), recus:Math.round(M.degatsRecus), recusParIA:Math.round(M.recusParIA), sorties:M.sorties, effondrements:M.effondrements,
        unitesEntrees:Object.keys(M.parUnite).length, plusieursEntrees:Object.entries(M.parUnite).filter(([id, l]) => l.length > 1).map(([id, l]) => id + ':' + l.join('>'))});
    V('partie : état à la fin (immeubles, extracteurs)', true, 'immeubles ' + immeublesEnJeu().map(b => b.ruine ? 'r' : b.camp).join(' ') + ' ; extracteurs restants ' + ents.filter(e => estExtracteur(e) && !e.mort).length
      + ' ; éliminés ' + Object.entries(r.camps).filter(([id, c]) => c.elimine).map(([id]) => id).join(',') + ' ; issue ' + r.issue);
    return verdicts;
  }
}
window.testerImmeubles = testerImmeubles;

// ---------------------------------------------------------------------
//  Lot « règles » (1er décembre 2026, cahier travaux/regles/CAHIER-REGLES.md § 5). Plus de 45 s : à lancer par tache.
//    Page front-de-sel.html?verif&carte=couronneVarenne (il faut des immeubles et des extracteurs) :
//      tache('r', () => testerRegles())          → règles 1, 2 et 3 (tableau compris) ; résultat dans RESULTATS.r
//      testerRegles('regle1' | 'regle2' | 'regle3') → une seule règle
//    Page d'une mission (front-de-sel.html?verif&mission=halden-1) : testerRegles() → la règle 1 en mission seulement.
//  Renvoie une liste de verdicts {nom, ok, detail}. « (mutation) » dans un nom : le même critère est aussi évalué règle
//  éteinte (avecRegles) ou fonction mutée, où il doit échouer ; le détail donne les deux mesures. Le tableau de la règle 3
//  (ce qu'un missile détruit d'un coup) est aussi rangé dans RESULTATS.tableauRegles.
//  Scène : J (Halden, équipe A, joueur), K (Karsk, équipe A, coéquipier de J), I (Karsk, équipe B), L (Halden, équipe C) ;
//  ordinateurs arrêtés ; seuls restent les QG, les immeubles et les extracteurs de la carte.
// ---------------------------------------------------------------------
function testerRegles(quoi){
  window.enregistrerVictoire = () => {};
  const verdicts = [];
  const V = (nom, ok, detail) => { verdicts.push({nom, ok:!!ok, detail:typeof detail === 'string' ? detail : JSON.stringify(detail)}); };
  const DT = 0.05, r1 = v => Math.round(v*10)/10, r2 = v => Math.round(v*100)/100;
  const LISTE4 = [{id:'J', faction:'halden', equipe:'A', ia:false}, {id:'K', faction:'karsk', equipe:'A', ia:true},
    {id:'I', faction:'karsk', equipe:'B', ia:true}, {id:'L', faction:'halden', equipe:'C', ia:true}];
  // Espion (remis en place à la fin) : journal des tirs {u, c, t} de la scène en cours.
  const orig = {tirer:window.tirer};
  let tirs = [], messages = [];
  window.tirer = function(u, c){ tirs.push({u:u.id, c:c ? c.id : null, t:temps}); return orig.tirer.apply(this, arguments); };
  const ecouteurAvant = ecouteurNotifications, optAvant = optionGaleries;
  try {
    ecouteurNotifications = (camp, texte) => messages.push({camp, texte});
    if(MISSION) regle1Mission();
    else if(!immeublesCarte(CARTE).length || !extracteursCarte(CARTE).length)
      V('page : la carte ' + CARTE.id + ' n’a pas d’immeubles ou pas d’extracteurs ; lancer sur ?verif&carte=couronneVarenne', false, '');
    else {
      if(!quoi || quoi === 'regle1') regle1();
      if(!quoi || quoi === 'regle2') regle2();
      if(!quoi || quoi === 'regle3') regle3();
    }
  } catch(err){
    V('exécution de l’essai', false, 'ERREUR t=' + (typeof temps === 'number' ? temps.toFixed(2) : '?') + ' ' + err.message + ' | ' + String(err.stack || '').split('\n').slice(1, 3).join(' | '));
  } finally {
    Object.assign(window, orig);
    ecouteurNotifications = ecouteurAvant; optionGaleries = optAvant;
  }
  return verdicts;

  function scene(){
    reinitialiserPartie();
    demarrer('halden', LISTE4);
    for(const id in etatsIA) etatsIA[id].active = false;
    ia.active = false;
    for(const e of ents){
      if(e.est === 'unite'){ e.mort = true; continue; }
      if(e.est === 'batiment' && CAMPS_JOUEURS.includes(e.camp) && e.type !== 'qg'){
        const t = e.def.taille; for(let r = e.r; r < e.r + t; r++) for(let c = e.c; c < e.c + t; c++) grille[r*COLS + c] = 0;
        e.mort = true;
      }
    }
    miseAJour(DT);
    projectiles.length = 0; messages = []; tirs = [];
    for(const id of campsEnJeu()){ camps[id].reserves = 5000; camps[id].points = 0; }
  }
  function qg(id){ return ents.find(e => e.camp === id && e.type === 'qg' && !e.mort); }
  function unite(type, camp, x, y){ const p = pointLibre(x, y); return creerUnite(type, camp, p.x, p.y); }
  function solide(e){ if(e){ e.pv = e.pvMax = 1e6; } return e; }
  // Bâtiment fini posé au plus près de (x, y) (cases libres avec une case de marge, hors des champs) ; null si rien à
  // moins de 6 cases.
  function poser(type, camp, x, y){
    const t = BATIMENTS[type].taille, c0 = Math.round(x/TUILE - t/2), r0 = Math.round(y/TUILE - t/2);
    for(let d = 0; d <= 6; d++) for(let dc = -d; dc <= d; dc++) for(let dr = -d; dr <= d; dr++){
      if(Math.max(Math.abs(dc), Math.abs(dr)) !== d) continue;
      if(emplacementValide(type, c0 + dc, r0 + dr, true)) return creerBatiment(type, camp, c0 + dc, r0 + dr, true);
    }
    return null;
  }
  // Couloir dégagé : segment horizontal de 700 px libre à ±40 px, bande libre au nord du milieu (jusqu'à 340 px : défenses
  // et artillerie y sont posées), à plus de 700 px de tout bâtiment. Premier trouvé en balayant la carte.
  function couloir(){
    const loin = (x, y) => ents.every(e => e.mort || e.est !== 'batiment' || Math.hypot(e.x - x, e.y - y) > 700);
    for(let y = 440; y < HAUT - 200; y += 40) for(let x = 200; x < LARG - 900; x += 40){
      if(!loin(x, y) || !loin(x + 700, y) || !loin(x + 350, y - 250)) continue;
      let ok = true;
      for(let k = 0; ok && k <= 700; k += 20){
        const dys = k >= 150 && k <= 550 ? [-40, 0, 40, -100, -200, -340] : [-40, 0, 40];
        for(const dy of dys) if(!libre(x + k, y + dy)){ ok = false; break; }
      }
      if(ok) return {x, y};
    }
    return null;
  }

  // ----------------------------------------------------------------- règle 1 (escarmouche)
  // Élimination de K (coéquipier de J) qui a un exemplaire de chaque sorte d'unité, un occupant d'immeuble et un
  // extracteur ; mesures prises au pas même de l'élimination (le contrôle de verifierFin, chaque seconde).
  function mesure1(etat){
    return avecRegles(etat, () => avecGraine(3, () => {
      scene();
      const qK = qg('K'), R = {};
      const pres = (type, camp, q, dx, dy) => unite(type, camp, q.x + dx, q.y + dy);
      const k = {fantassin:pres('conscrit', 'K', qK, -110, 150), char:pres('ours', 'K', qK, 0, 180), ouvrier:pres(faction('K').ouvrier, 'K', qK, 110, 150),
        collecteur:pres('collecteur', 'K', qK, -170, 70), reparateur:pres('depanneuse', 'K', qK, 170, 70), helico:pres('taon', 'K', qK, 0, -170)};
      k.avion = creerUnite('rafale', 'K', qK.x + 80, qK.y - 240);
      const imm = ents.filter(e => estImmeuble(e) && !e.mort && !e.ruine && e.camp === 'N').sort((a, b) => dist(a, qK) - dist(b, qK))[0];
      k.occupant = unite('conscrit', 'K', imm.x, imm.y + imm.rayon + 30); entrerImmeuble(k.occupant, imm);
      const ext = ents.filter(e => estExtracteur(e) && !e.mort && e.camp === 'N').sort((a, b) => dist(a, qK) - dist(b, qK))[0];
      capturerExtracteur(ext, 'K');
      const autres = [];
      for(const id of ['J', 'I', 'L']){ const q = qg(id); autres.push(pres('operateur', id, q, -60, 160), pres(id === 'I' ? 'ours' : 'bastion', id, q, 60, 180)); }
      R.avionEnVol = enVol(k.avion); R.occupantDedans = k.occupant.dans === imm;
      // Bâtiments de K détruits sans auteur ; points et statistiques relevés juste après (ces destructions-là comptent).
      for(const e of ents) if(e.camp === 'K' && e.est === 'batiment' && !e.mort && !estAnnexe(e)) tuer(e, null);
      const pts0 = JSON.stringify(campsEnJeu().map(id => [id, camps[id].points]));
      const st0 = JSON.stringify(campsEnJeu().map(id => [id, statsDe(id)]));
      messages = [];
      const t0 = temps;
      while(temps - t0 < 3 && !camps.K.elimine) miseAJour(DT);
      R.elimine = !!camps.K.elimine; R.elimineApres = r2(temps - t0);
      R.morts = Object.fromEntries(Object.entries(k).map(([n, u]) => [n, !!u.mort]));
      R.vivantsK = ents.filter(e => e.est === 'unite' && e.camp === 'K' && !e.mort).length
        + ents.filter(e => estImmeuble(e)).reduce((s, b) => s + b.occupants.filter(u => u.camp === 'K').length, 0);
      R.autresIntacts = autres.every(u => !u.mort && u.pv === u.pvMax);
      // (Points : chaque camp en gagne dt/45 par seconde de jeu ; comparés plus bas à la même scène règle éteinte.)
      R.points = JSON.stringify(campsEnJeu().map(id => [id, r2(camps[id].points)])); R.points0 = pts0;
      const st1 = JSON.stringify(campsEnJeu().map(id => [id, statsDe(id)]));
      R.stats = st1 === st0; R.statsAvant = st0; R.statsApres = st1;
      R.ext = ext.camp; R.imm = imm.camp; R.occupants = imm.occupants.length; R.occupantSorti = !k.occupant.dans;
      R.msgK = messages.filter(m => m.camp === 'K' && /éliminé/.test(m.texte)).map(m => m.texte);
      R.msgJ = messages.filter(m => m.camp === 'J' && /éliminé/.test(m.texte)).map(m => m.texte);
      for(let n = 0; n < 60; n++) miseAJour(DT);   // trois secondes de plus : rien ne doit casser
      return R;
    }));
  }
  function regle1(){
    const R1 = mesure1({}), R0 = mesure1({mortALElimination:false});
    // Mutation : tuer qui compte de nouveau ces morts dans les statistiques.
    const tuer0 = window.tuer; let RS;
    try { (0, eval)(tuer0.toString().replace('if(!sansDecompte) for', 'for')); RS = mesure1({}); } finally { window.tuer = tuer0; }
    const tousMorts = R => R.elimine && Object.values(R.morts).every(x => x) && R.vivantsK === 0;
    V('règle 1 (mutation) : K éliminé (coéquipier J encore en vie) : toutes ses unités meurent au même contrôle — fantassin, char, ouvrier, collecteur, réparateur, hélicoptère, avion en vol, occupant d’un immeuble',
      tousMorts(R1) && R1.avionEnVol && R1.occupantDedans && !tousMorts(R0), {allume:{morts:R1.morts, vivants:R1.vivantsK, elimineApres:R1.elimineApres}, eteint:{morts:R0.morts, vivants:R0.vivantsK}});
    V('règle 1 : les unités des autres camps (J coéquipier, I, L) sont intactes', R1.autresIntacts, '');
    V('règle 1 : aucun point de commandement gagné par personne (points égaux à ceux de la même scène règle éteinte, où personne ne meurt)', R1.points === R0.points, {allume:R1.points, eteint:R0.points});
    V('règle 1 (mutation : tuer sans sansDecompte) : « pertes » et « ennemis détruits » inchangés par ces morts', R1.stats && !RS.stats,
      {avant:R1.statsAvant, apres:R1.statsApres, mutation:RS.statsApres});
    V('règle 1 : extracteur et immeuble de K redevenus neutres, l’occupant est ressorti (et mort)', R1.ext === 'N' && R1.imm === 'N' && R1.occupants === 0 && R1.occupantSorti && R1.morts.occupant,
      {ext:R1.ext, imm:R1.imm, occupants:R1.occupants});
    V('règle 1 : message « Vos unités sont détruites. » pour K, « Ses unités sont détruites. » pour J ; rien de tel règle éteinte',
      R1.msgK.some(t => /Votre camp est éliminé\. Vos unités sont détruites\./.test(t)) && R1.msgJ.some(t => /est éliminé\. Ses unités sont détruites\./.test(t))
      && !R0.msgK.concat(R0.msgJ).some(t => /unités sont détruites/.test(t)), {allume:[R1.msgK, R1.msgJ], eteint:[R0.msgK, R0.msgJ]});
    V('règle 1 éteinte (REGLES.mortALElimination = false) : K éliminé, ses unités survivent (comme avant le lot)',
      R0.elimine && Object.values(R0.morts).every(x => !x), R0.morts);
    regle1Surprises();
  }
  // Règle 1 en mode Surprises (seconde passe, 1er décembre 2026) : invasion déclenchée, alliance acceptée (trêve de tous
  // les camps de joueurs contre les envahisseurs), puis K éliminé. Ses unités meurent ; aucune mort « de règle 1 » pour
  // le camp X ; l'issue de la partie (issuePourCamp de chaque camp) est celle de la même scène règle éteinte.
  function mesureSurprises(etat){
    return avecRegles(etat, () => avecGraine(5, () => {
      scene();
      const morts = [], t0f = window.tuer;
      window.tuer = function(c, a, sans){ if(sans) morts.push(c.camp); return t0f.apply(this, arguments); };
      try {
        const R = {declenchee:declencherSurprise()};
        const tA = temps;
        while(temps - tA < 120 && !(surprise.etat === 'combat' && alliance && surprise.arrivee)){
          if(surprise.etat === 'cinematique') passerCinematique();
          if(surprise.etat === 'dialogue') repondreAlliance(true);
          miseAJour(DT);
        }
        R.combat = surprise.etat === 'combat'; R.alliance = alliance; R.arrivee = !!surprise.arrivee;
        const qK = qg('K'), k = [0, 1, 2].map(n => unite('conscrit', 'K', qK.x + (n - 1)*30, qK.y + 150));
        R.xAvant = ents.filter(e => e.camp === 'X' && e.est === 'unite' && !e.mort).length;
        for(const e of ents) if(e.camp === 'K' && e.est === 'batiment' && !e.mort && !estAnnexe(e)) tuer(e, null);
        const t0 = temps;
        while(temps - t0 < 3 && !camps.K.elimine) miseAJour(DT);
        R.elimine = !!camps.K.elimine;
        R.kMorts = k.every(u => u.mort);
        R.mortsRegle1 = morts.slice();
        R.issues = JSON.stringify(campsEnJeu().map(id => [id, issuePourCamp(id)]));
        R.xVivants = ents.filter(e => e.camp === 'X' && e.est === 'unite' && !e.mort).length;
        for(let n = 0; n < 60; n++) miseAJour(DT);
        return R;
      } finally { window.tuer = t0f; }
    }));
  }
  function regle1Surprises(){
    let S1, S0;
    try { S1 = mesureSurprises({}); S0 = mesureSurprises({mortALElimination:false}); }
    catch(err){ V('règle 1, mode Surprises : exécution', false, 'ERREUR ' + err.message + ' | ' + String(err.stack || '').split('\n').slice(1, 3).join(' | ')); return; }
    const ok = S => S.combat && S.alliance && S.elimine && S.kMorts && S.mortsRegle1.length > 0 && S.mortsRegle1.every(c => c === 'K');
    V('règle 1, mode Surprises (mutation) : alliance en cours, K éliminé : ses unités meurent, aucune mort de règle 1 chez les envahisseurs (X), même issue que règle éteinte, aucune erreur',
      ok(S1) && S1.issues === S0.issues && !ok(S0), {allume:S1, eteint:S0});
  }
  // Règle 1 en mission : la garde explicite (aucune mort d'unité). verifierEliminations n'est pas appelée par le moteur
  // en mission ; l'essai l'appelle lui-même. Mutation : la garde retirée (les unités meurent).
  function regle1Mission(){
    const mes = () => avecGraine(3, () => {
      reinitialiserPartie(); demarrerMission();
      const I0 = ents.filter(e => e.est === 'unite' && e.camp === 'I' && !e.mort);
      for(const e of ents) if(e.camp === 'I' && e.est === 'batiment' && !e.mort) tuer(e, null);
      verifierEliminations();
      return {enJeu:campsEnJeu(), elimine:!!(camps.I && camps.I.elimine), avant:I0.length, vivants:I0.filter(u => !u.mort).length};
    });
    const M1 = mes();
    const f0 = window.verifierEliminations; let M0;
    try { (0, eval)(f0.toString().replace('&& !MISSION ?', '?')); M0 = mes(); } finally { window.verifierEliminations = f0; }
    const ok = M => M.elimine && M.avant > 0 && M.vivants === M.avant;
    V('règle 1 en mission (' + MISSION.id + ', mutation : garde retirée) : un camp sans bâtiment garde ses unités', ok(M1) && !ok(M0), {mission:M1, sansGarde:M0});
  }

  // ----------------------------------------------------------------- règle 2
  // Joue une scène sous l'état etat de REGLES, graine fixe : prep(C) pose les entités (C : couloir) et rend o (o.m : unité
  // suivie ; o.suivis : liste suivie, à défaut [o.m]) ; chaque(o) après chaque pas, vrai pour arrêter ; pas : fonction de
  // pas (DT par défaut). Rend o avec traj (positions exactes après chaque pas), tirs (journal de la scène), duree.
  function jouer(etat, prep, duree, chaque, pas){
    return avecRegles(etat, () => avecGraine(11, () => {
      scene();
      const C = couloir(); if(!C) throw new Error('aucun couloir dégagé sur la carte ' + CARTE.id);
      const o = prep(C); o.C = C; o.traj = [];
      const t0 = temps;
      while(temps - t0 < duree - 1e-9){
        miseAJour(pas ? pas() : DT);
        o.traj.push((o.suivis || [o.m]).map(u => u.x + ',' + u.y).join(';'));
        if(chaque && chaque(o)) break;
      }
      o.tirs = tirs.slice(); o.duree = r2(temps - t0);
      return o;
    }));
  }
  function tirsDe(o, u, c){ return o.tirs.filter(t => t.u === u.id && (!c || t.c === c.id)); }
  function memeTraj(a, b){
    if(a.traj.length !== b.traj.length) return {egales:false, pas:[a.traj.length, b.traj.length]};
    const i = a.traj.findIndex((p, k) => p !== b.traj[k]);
    return i < 0 ? {egales:true, pas:a.traj.length} : {egales:false, premierEcart:i, a:a.traj[i], b:b.traj[i]};
  }
  function arrive(o){ if(!o.m.ordre && o.arriveT == null && Math.hypot(o.m.x - o.dest.x, o.m.y - o.dest.y) < 40) o.arriveT = temps; return o.arriveT != null; }
  function regle2(){
    const ON = {}, OFF = {riposteEnRoute:false};
    // a. Bastion de J en « aller » le long du couloir ; bunker de I (indestructible) à 130 px au nord du milieu.
    // (Troisième passe : sansBunker pour la scène a ter, au lieu de marquer le bunker mort sans libérer la grille ;
    //  ecart : distance du bunker au chemin, 130 px par défaut.)
    const prepA = (type, sansBunker, ecart) => C => {
      const m = solide(unite(type || 'bastion', 'J', C.x, C.y)); m.ordre = {type:'aller', x:C.x + 700, y:C.y};
      const b = sansBunker ? null : solide(poser('bunker', 'I', C.x + 350, C.y - (ecart || 130)));
      return {m, b, dest:{x:C.x + 700, y:C.y}};
    };
    const mesA = o => ({tirs:tirsDe(o, o.m, o.b).length, degatsBunker:r1(1e6 - o.b.pv), recus:r1(1e6 - o.m.pv), arrive:o.arriveT != null, duree:o.duree,
      bunker:[Math.round(o.b.x - o.C.x), Math.round(o.b.y - o.C.y)]});
    const okA = M => M.tirs > 0 && M.degatsBunker > 0 && M.recus > 0 && M.arrive;
    const a1 = jouer(ON, prepA(), 20, arrive), a0 = jouer(OFF, prepA(), 20, arrive), A1 = mesA(a1), A0 = mesA(a0), tA = memeTraj(a1, a0);
    V('règle 2 (mutation) : Bastion en « aller » touché par un bunker à portée : il tire en marchant (dégâts mesurés chez le bunker) et arrive', okA(A1) && !okA(A0), {allume:A1, eteint:A0});
    V('règle 2 : même suite de positions, au pixel près, que règle éteinte (même graine) : ni arrêt, ni détour, ni poursuite', tA.egales && A1.tirs > 0, tA);
    // a bis. Hélicoptère (Taon) : il passe par le même chemin de code (majUnite, ordre « aller »).
    const h1 = jouer(ON, prepA('taon'), 20, arrive), h0 = jouer(OFF, prepA('taon'), 20, arrive), H1 = mesA(h1), H0 = mesA(h0), tH = memeTraj(h1, h0);
    V('règle 2 (mutation) : hélicoptère (Taon) en « aller » sous le feu d’un bunker : il tire en volant, même trajectoire, arrive', okA(H1) && tH.egales && !okA(H0), {allume:H1, eteint:H0, traj:tH});
    // a ter. Agresseur unité (Conscrit de I, sans ordre : il riposte et poursuit sous laisse, comme avant).
    const prepU = C => { const o = prepA(null, true)(C); o.b = solide(unite('conscrit', 'I', C.x + 350, C.y - 150)); return o; };
    const u1 = jouer(ON, prepU, 20, arrive), u0 = jouer(OFF, prepU, 20, arrive), U1 = mesA(u1), U0 = mesA(u0);
    V('règle 2 (mutation) : agresseur unité (Conscrit) à portée : le Bastion en « aller » tire et arrive', okA(U1) && !okA(U0), {allume:U1, eteint:U0});
    // a quater (troisième passe). Arme à tirage au hasard : une Grêle (roquettes, 4 tirages Math.random par tir) en
    // « aller », bunker à 200 px du chemin (au-delà de sa portée minimale). Ses tirs décalent la suite des tirages, donc
    // les recalculs de chemin (u.repath = 1,5 + Math.random()*0,5) : la question est de savoir si SA trajectoire change.
    const g1 = jouer(ON, prepA('grele', false, 200), 25, arrive), g0 = jouer(OFF, prepA('grele', false, 200), 25, arrive), G1m = mesA(g1), G0m = mesA(g0), tG = memeTraj(g1, g0);
    V('règle 2 : Grêle (arme à tirage au hasard) en « aller » qui riposte : elle tire, arrive, et sa suite de positions est la même au pixel près que règle éteinte',
      G1m.tirs > 0 && G1m.arrive && G0m.tirs === 0 && tG.egales, {allume:G1m, eteint:G0m, traj:tG});
    // b. Agresseur hors de portée : tourelle de I (portée 260) à 260 px du chemin ; le Bastion (235) est touché sans
    //    pouvoir répondre : aucun tir, aucune déviation. (Une Grêle, 440 px, a d'abord été essayée : ses roquettes, non
    //    guidées, tombent derrière un char en marche et ne le touchent pas ; l'essai ne prouvait alors rien.)
    const prepB = C => {
      const m = solide(unite('bastion', 'J', C.x, C.y)); m.ordre = {type:'aller', x:C.x + 700, y:C.y};
      // Case choisie pour que le centre de la tourelle soit entre 257 et 275 px au nord du chemin : elle touche le Bastion
      // (260 + son rayon de 17) sans être à sa portée (235 + le rayon de 20 de la tourelle).
      // (Première case libre en allant du milieu du couloir vers ses bouts.)
      const r = Math.round((C.y - 266)/TUILE - 0.5), c0 = Math.round((C.x + 350)/TUILE - 0.5);
      const c = [0, 1, -1, 2, -2, 3, -3, 4, -4, 5, -5].map(k => c0 + k).find(cc => emplacementValide('tourelle', cc, r, true));
      if(c === undefined) throw new Error('aucune case libre pour la tourelle (ligne ' + r + ')');
      const g = solide(creerBatiment('tourelle', 'I', c, r, true));
      return {m, b:g, dest:{x:C.x + 700, y:C.y}, dMin:Infinity};
    };
    const finB = o => { o.dMin = Math.min(o.dMin, distBord(o.m, o.b)); return arrive(o); };
    const b1 = jouer(ON, prepB, 20, finB), b0 = jouer(OFF, prepB, 20, finB), tB = memeTraj(b1, b0);
    V('règle 2 : agresseur hors de portée (tourelle à 260 px, au-delà des 235 du Bastion) : touché, aucun tir, même trajectoire que règle éteinte, arrivée',
      r1(1e6 - b1.m.pv) > 0 && tirsDe(b1, b1.m).length === 0 && b1.dMin > b1.m.def.portee && tB.egales && b1.arriveT != null,
      {recus:r1(1e6 - b1.m.pv), tirs:tirsDe(b1, b1.m).length, distanceMin:r1(b1.dMin), portee:b1.m.def.portee, traj:tB});
    // c. Silence de plus de 4 s : le bunker cesse de tirer dès que le Bastion a riposté ; oublié 4 s après le dernier coup
    //    reçu, alors qu'il est encore à portée. Mutation : mémoire infinie.
    const prepC = C => { const o = prepA()(C); return o; };
    const finC = o => {
      if(o.sil == null && tirs.some(t => t.u === o.m.id)){ o.sil = temps; o.b.recharge = 1e9; }
      if(o.sil != null && o.vu == null && temps > o.m.agresseurT + 4 + 1e-9) o.vu = {agresseur:!!o.m.agresseur, aPortee:distBord(o.m, o.b) <= o.m.def.portee, t:r2(temps)};
      return arrive(o);
    };
    const mesC = o => ({tirs:tirsDe(o, o.m, o.b).length, dernierCoup:r2(o.m.agresseurT), apres:tirsDe(o, o.m, o.b).filter(t => t.t > o.m.agresseurT + 4 + 1e-9).length, vu:o.vu || null});
    const okC = M => M.tirs > 0 && M.vu && !M.vu.agresseur && M.vu.aPortee && M.apres === 0;
    const c1 = mesC(jouer(ON, prepC, 20, finC)), cM = mesC(jouer({riposteMemoire:1e9}, prepC, 20, finC));
    V('règle 2 (mutation : mémoire infinie) : agresseur silencieux depuis plus de 4 s (encore à portée) : oublié, plus aucun tir', okC(c1) && !okC(cM), {allume:c1, memoireInfinie:cM});
    // c bis. Agresseur mort : oublié au pas suivant, plus aucun tir.
    const finM = o => {
      if(o.tue == null && tirs.some(t => t.u === o.m.id)){ o.tue = temps; tuer(o.b, null); }
      else if(o.tue != null && o.apres == null) o.apres = {agresseur:!!o.m.agresseur};
      return arrive(o);
    };
    const m1 = jouer(ON, prepA(), 20, finM);
    V('règle 2 : agresseur mort : oublié au pas suivant, plus aucun tir, l’unité arrive', m1.tue != null && m1.apres && !m1.apres.agresseur && tirsDe(m1, m1.m).filter(t => t.t > m1.tue).length === 0 && m1.arriveT != null,
      {tue:m1.tue && r2(m1.tue), apres:m1.apres, tirsApres:tirsDe(m1, m1.m).filter(t => t.t > m1.tue).length});
    // d. Ordre « attaquer » : la cible désignée (Ours de I, à 180 px) n'est pas quittée pour le bunker qui tire.
    const prepD = C => {
      const m = solide(unite('bastion', 'J', C.x + 300, C.y)), t = solide(unite('ours', 'I', C.x + 480, C.y)); t.recharge = 1e9;
      m.ordre = {type:'attaquer', cible:t};
      const b = solide(poser('bunker', 'I', C.x + 300, C.y - 130));
      return {m, t, b, quitte:0};
    };
    const d1 = jouer(ON, prepD, 10, o => { if(o.m.cible !== o.t) o.quitte++; return false; });
    V('règle 2 : ordre « attaquer » : la cible désignée n’est jamais quittée, aucun tir sur le bunker qui le frappe',
      d1.quitte === 0 && tirsDe(d1, d1.m, d1.t).length > 0 && tirsDe(d1, d1.m, d1.b).length === 0 && 1e6 - d1.m.pv > 0,
      {quitte:d1.quitte, surCible:tirsDe(d1, d1.m, d1.t).length, surBunker:tirsDe(d1, d1.m, d1.b).length, recus:r1(1e6 - d1.m.pv)});
    // e. Ouvrier, collecteur, réparateur en « aller » sous le feu : rien ne change.
    const prepE = C => {
      const us = [['technicien', 0], ['collecteur', 40], ['mecano', -40]].map(([t, dy]) => { const u = solide(unite(t, 'J', C.x, C.y + dy)); u.ordre = {type:'aller', x:C.x + 700, y:C.y + dy}; return u; });
      const b = solide(poser('bunker', 'I', C.x + 350, C.y - 130));
      return {us, suivis:us, m:us[0], b};
    };
    const e1 = jouer(ON, prepE, 15), e0 = jouer(OFF, prepE, 15), tE = memeTraj(e1, e0);
    V('règle 2 : ouvrier, collecteur et réparateur en « aller » sous le feu : aucun tir, mêmes trajectoires que règle éteinte',
      e1.us.every(u => tirsDe(e1, u).length === 0) && e1.us.some(u => u.pv < 1e6) && tE.egales,
      {recus:e1.us.map(u => r1(1e6 - u.pv)), traj:tE, ordresFinaux:e1.us.map(u => u.ordre && u.ordre.type)});
    // f. Unité sans ordre : comportement d'avant (riposte, poursuite sous laisse), identique règle éteinte.
    const prepF = C => { const m = solide(unite('bastion', 'J', C.x + 350, C.y)); const b = solide(poser('bunker', 'I', C.x + 350, C.y - 130)); return {m, b}; };
    const f1 = jouer(ON, prepF, 8), f0 = jouer(OFF, prepF, 8), tF = memeTraj(f1, f0);
    V('règle 2 : unité sans ordre : riposte comme avant (mêmes positions, mêmes tirs que règle éteinte)', tF.egales && tirsDe(f1, f1.m).length > 0 && tirsDe(f1, f1.m).length === tirsDe(f0, f0.m).length,
      {traj:tF, tirs:[tirsDe(f1, f1.m).length, tirsDe(f0, f0.m).length]});
    // g. « occuper » : un Opérateur tire en marchant sur un bunker, puis entre dans l'immeuble.
    const prepG = C => {
      for(const b of ents.filter(e => estImmeuble(e) && !e.mort && !e.ruine && e.camp === 'N')){
        const p = pointLibre(b.x - b.rayon - 300, b.y);
        if(Math.hypot(p.x - (b.x - b.rayon - 300), p.y - b.y) > 30) continue;
        const bk = poser('bunker', 'I', b.x - b.rayon - 150, b.y - 150);
        if(!bk) continue;
        const m = solide(unite('operateur', 'J', p.x, p.y));
        const r = executerOrdre('J', {type:'occuper', ids:[m.id], cibleId:b.id});
        return {m, b:solide(bk), imm:b, ordre:r.ok && m.ordre && m.ordre.type};
      }
      throw new Error('aucun immeuble avec un abord dégagé');
    };
    const finG = o => { if(o.m.dans && o.entreT == null) o.entreT = temps; return o.entreT != null; };
    const mesG = o => ({ordre:o.ordre, dehors:o.tirs.filter(t => t.u === o.m.id && t.c === o.b.id && (o.entreT == null || t.t < o.entreT)).length, entre:o.m.dans === o.imm, recus:r1(1e6 - o.m.pv)});
    const G1 = mesG(jouer(ON, prepG, 40, finG)), G0 = mesG(jouer(OFF, prepG, 40, finG));
    const okG = M => M.ordre === 'occuper' && M.dehors > 0 && M.entre;
    V('règle 2 (mutation) : ordre « occuper » : l’Opérateur tire en marchant sur le bunker qui le frappe, puis entre dans l’immeuble', okG(G1) && !okG(G0), {allume:G1, eteint:G0});
    // h. Cadence à pas irréguliers : va-et-vient de 200 px sous le bunker pendant 20 s ; tirs à ±1 du pas fixe.
    const prepH = C => { const m = solide(unite('bastion', 'J', C.x + 250, C.y)); m.ordre = {type:'aller', x:C.x + 450, y:C.y}; const b = solide(poser('bunker', 'I', C.x + 350, C.y - 100)); return {m, b, vers:450}; };
    const finH = o => { if(!o.m.ordre){ o.vers = o.vers === 450 ? 250 : 450; o.m.ordre = {type:'aller', x:o.C.x + o.vers, y:o.C.y}; } return false; };
    const hF = jouer(ON, prepH, 20, finH), hI1 = jouer(ON, prepH, 20, finH, pasIrreguliers(7)), hI2 = jouer(ON, prepH, 20, finH, pasIrreguliers(13));
    const nH = [hF, hI1, hI2].map(o => tirsDe(o, o.m, o.b).length);
    V('règle 2 : pas irréguliers (1/120 à 1/12 s, graines 7 et 13) : nombre de tirs en marchant sur 20 s à ±1 de celui du pas fixe (' + nH.join(' / ') + ')',
      nH[0] > 0 && Math.abs(nH[1] - nH[0]) <= 1 && Math.abs(nH[2] - nH[0]) <= 1, {fixe:nH[0], irreguliers:nH.slice(1), durees:[hF.duree, hI1.duree, hI2.duree], cadence:hF.m.def.cadence});
    // i. Variante d'essai riposteArret : arrêt, tir, reprise quand l'agresseur meurt, arrivée ; jamais de poursuite.
    const prepI = C => { const o = prepA()(C); o.b.pv = o.b.pvMax = 200; o.arrets = 0; o.ecartY = 0; o.prev = null; return o; };
    const finI = o => {
      const p = o.m.x + ',' + o.m.y;
      if(o.prev === p && o.m.ordre) o.arrets++;
      o.prev = p; o.ecartY = Math.max(o.ecartY, Math.abs(o.m.y - o.C.y));
      if(o.b.mort && o.mortT == null) o.mortT = temps;
      return arrive(o);
    };
    const mesI = o => ({arretS:r2(o.arrets*DT), bunkerDetruit:!!o.b.mort, mortT:o.mortT == null ? null : r2(o.mortT), arriveT:o.arriveT == null ? null : r2(o.arriveT), ecartY:r1(o.ecartY), tirs:tirsDe(o, o.m, o.b).length});
    const okI = M => M.arretS >= 1 && M.bunkerDetruit && M.arriveT != null && M.mortT != null && M.arriveT > M.mortT && M.ecartY < 40;
    const I1 = mesI(jouer({riposteArret:true}, prepI, 60, finI)), I0 = mesI(jouer(ON, prepI, 60, finI));
    V('règle 2, variante d’essai riposteArret (mutation : variante par défaut) : s’arrête et tire, repart quand l’agresseur meurt, arrive, sans poursuite',
      okI(I1) && !okI(I0), {arret:I1, enMarchant:I0});
  }

  // ----------------------------------------------------------------- règle 3
  function regle3(){
    const A = BATIMENTS.aiguille.galerie, T = BATIMENTS.terrier.galerie;
    V('règle 3 : les quatre chiffres (Aiguille : léger 1 700, lourd 2 500 ; Terrier : 900 par missile, lourd 2 500) ; prix, durées, rayons, dispersions inchangés',
      [A.degats, A.lourd.degats, T.degats, T.lourd.degats].join() === '1700,2500,900,2500'
      && [A.lanceurs, A.coutMissile, A.tempsMissile, A.rayon, A.dispersion, A.lourd.cout, A.lourd.temps, A.lourd.rayon, A.lourd.dispersion, A.lourd.vol].join() === '1,400,120,70,0,900,240,130,0,8'
      && [T.lanceurs, T.coutMissile, T.tempsMissile, T.rayon, T.dispersion, T.lourd.cout, T.lourd.temps, T.lourd.rayon, T.lourd.dispersion, T.lourd.vol].join() === '2,220,60,95,45,800,220,160,30,8',
      {aiguille:A, terrier:T});
    const TIRS = [{nom:'léger Aiguille', camp:'J', lourd:false, graines:[1]}, {nom:'salve Terrier', camp:'I', lourd:false, graines:[1, 2, 3]},
      {nom:'lourd Aiguille', camp:'J', lourd:true, graines:[1]}, {nom:'lourd Terrier', camp:'I', lourd:true, graines:[1, 2, 3]}];
    const lignes = [];
    for(const S of TIRS) for(const g of S.graines) for(const l of avecGraine(g, () => serie(S))) lignes.push(Object.assign({tir:S.nom, graine:g}, l));
    const mutation = avecRegles({degatsAnciens:true}, () => avecGraine(1, () => serie(TIRS[0])));
    // Tableau : par cible, pour chaque tir, « détruit » (toutes graines), « reste n » ou « variable ».
    const cibles = [...new Set(lignes.map(l => l.cible))];
    const tableau = cibles.map(c => {
      const ligne = {cible:c, pv:lignes.find(l => l.cible === c).pvMax};
      for(const S of TIRS){
        const L = lignes.filter(l => l.cible === c && l.tir === S.nom);
        ligne[S.nom] = L.every(l => l.detruit) ? 'détruit' : L.every(l => !l.detruit) ? 'reste ' + L.map(l => l.reste).join(' / ') : 'variable (' + L.map(l => l.detruit ? 'détruit' : 'reste ' + l.reste).join(' / ') + ')';
      }
      return ligne;
    });
    RESULTATS.tableauRegles = {tableau, lignes, mutation};
    V('(information) règle 3 : tableau de ce qu’un missile détruit d’un coup (tir au centre, cible à pleins PV ; salve et lourd du Terrier : graines 1 à 3)', lignes.length > 0, tableau);
    V('règle 3 : tous les tirs acceptés, galeries visées ouvertes à l’impact, aucune interception', lignes.every(l => l.ordre && l.interceptions === 0 && (l.ouverte === undefined || l.ouverte)),
      lignes.filter(l => !l.ordre || l.interceptions || l.ouverte === false).map(l => l.tir + ' ' + l.graine + ' ' + l.cible));
    const leger = L => { const d = c => (L.find(l => l.cible === c) || {}).detruit === true; const imm = L.find(l => l.cible === 'immeuble') || {};
      return ['usine', 'bunker', 'zenith', 'extracteur', 'immeuble'].every(d) && imm.occupant && imm.occupant.vivant && !imm.occupant.dedans && Math.abs(imm.occupant.part - 0.5) < 0.001; };
    const LA = lignes.filter(l => l.tir === 'léger Aiguille');
    V('règle 3 (mutation : dégâts d’avant) : un léger de l’Aiguille détruit usine (1 600), bunker, Zénith, extracteur tenu et immeuble occupé (ses occupants sortent à la moitié de leurs PV)',
      leger(LA) && !leger(mutation), {allume:LA.filter(l => ['usine', 'bunker', 'zenith', 'extracteur', 'immeuble'].includes(l.cible)), avant:mutation.filter(l => ['usine', 'bunker', 'zenith', 'extracteur', 'immeuble'].includes(l.cible)).map(l => [l.cible, l.detruit, l.reste])});
    const qgs = lignes.filter(l => l.cible === 'qg');
    V('règle 3 : le QG (3 000 PV) survit au lourd des deux camps (toutes graines)', qgs.filter(l => /lourd/.test(l.tir)).every(l => !l.detruit), qgs.map(l => [l.tir, l.graine, l.reste]));
    const deg = n => qgs.filter(l => l.tir === n).map(l => l.degats);
    V('règle 3 : dégâts mesurés au centre du QG : léger Aiguille 1 700, lourd Aiguille 2 500, salve Terrier entre 90 et 100 % de 1 800, lourd Terrier entre 85 et 100 % de 2 500',
      deg('léger Aiguille').every(d => Math.abs(d - 1700) < 0.01) && deg('lourd Aiguille').every(d => Math.abs(d - 2500) < 0.01)
      && deg('salve Terrier').every(d => d >= 1620 - 0.01 && d <= 1800 + 0.01) && deg('lourd Terrier').every(d => d >= 2125 - 0.01 && d <= 2500 + 0.01),
      {legerA:deg('léger Aiguille'), lourdA:deg('lourd Aiguille'), salveT:deg('salve Terrier'), lourdT:deg('lourd Terrier')});
  }
  // Une série : partie neuve, galerie du tireur posée près de son QG ; chaque cible posée à pleins PV au milieu du couloir
  // (immeuble occupé et extracteur tenu : ceux de la carte), un tir au centre, 20,5 s de jeu (impact du léger à 15,5 ou
  // 16,1 s, du lourd à 18,5 s), relevé, cible retirée. Galerie visée : ouverte 4 s après notre ordre (tir sur elle-même :
  // une explosion épargne son propre camp), donc ouverte de 4 à 23,5 s.
  // (2 décembre 2026, lot allure : cycle de 19,5 s ; 19,5 s de jeu portés à 20,5, toujours départ + 10 s, pour que la
  // galerie du tireur soit refermée avant la cible suivante. Avant : impacts à 14,5 / 15,1 / 17,5 s, galerie visée
  // ouverte de 4 à 21,5 s.)
  function serie(S){
    optionGaleries = true;
    scene();
    const vise = S.camp === 'J' ? 'I' : 'J';
    const proprio = {galerieA:S.camp === 'J' ? 'L' : 'J', galerieT:S.camp === 'J' ? 'I' : 'K'};
    const C = couloir(); if(!C) throw new Error('aucun couloir dégagé');
    const P = {x:C.x + 350, y:C.y};
    const q = qg(S.camp), typeG = faction(S.camp).galerie;
    let gS = null; for(const [dx, dy] of [[0, 260], [0, -260], [260, 0], [-260, 0]]) if(!gS) gS = poser(typeG, S.camp, q.x + dx, q.y + dy);
    if(!gS){ const p = trouverEmplacement(typeG, q); gS = creerBatiment(typeG, S.camp, p.c, p.r, true); }
    const CIBLES = ['caserne', 'usine', 'relais', 'depot', 'tourelle', 'bunker', 'batterie', 'aeroport', 'qg', 'parasol', 'radar', 'zenith', 'extracteur', 'immeuble', 'galerieA', 'galerieT'];
    const res = [];
    const intercept0 = window.tenterInterceptions; let interceptions = 0;
    window.tenterInterceptions = function(){ const r = intercept0.apply(this, arguments); if(r) interceptions++; return r; };
    try {
      for(const ty of CIBLES){
        interceptions = 0;
        let b, occ = null, tg = null;
        if(ty === 'immeuble'){
          b = ents.filter(e => estImmeuble(e) && !e.mort && !e.ruine && e.camp === 'N').sort((a, c) => dist(a, P) - dist(c, P))[0];
          occ = unite('conscrit', vise, b.x, b.y + b.rayon + 30); entrerImmeuble(occ, b);
        } else if(ty === 'galerieA' || ty === 'galerieT'){
          b = tg = poser(ty === 'galerieA' ? 'aiguille' : 'terrier', proprio[ty], P.x, P.y);
        } else b = poser(ty, vise, P.x, P.y);
        if(!b){ res.push({cible:ty, erreur:'pose impossible'}); continue; }
        const pv0 = b.pv, occPv = occ ? occ.pv : 0;
        if(S.lourd) gS.gal.lourd = 1; else gS.gal.stock = gS.def.galerie.lanceurs;
        const ordre = executerOrdre(S.camp, {type:'tirGalerie', id:gS.id, x:b.x, y:b.y}).ok;
        const t0 = temps; let ouverteImpact;
        while(temps - t0 < 20.5){
          const pvAvant = b.pv;
          miseAJour(DT);
          if(tg && !tg.gal.t0 && !tg.mort && temps - t0 >= 4 && temps - t0 < 4 + DT*1.5){ tg.gal.stock = 1; executerOrdre(tg.camp, {type:'tirGalerie', id:tg.id, x:tg.x, y:tg.y}); }
          if(tg && ouverteImpact === undefined && (b.pv < pvAvant || b.mort)) ouverteImpact = tg.gal.t0 !== null;
        }
        const detruit = !!(b.mort || b.ruine);
        // (cible : clé courte, lue par les verdicts ; extracteur tenu par le camp visé, immeuble occupé par lui)
        const l = {cible:{galerieA:'galerie Aiguille ouverte', galerieT:'galerie Terrier ouverte'}[ty] || ty, camp:b.camp,
          pvMax:b.pvMax, detruit, reste:detruit ? 0 : r1(b.pv), degats:r1(pv0 - Math.max(0, b.pv)), ordre, interceptions};
        if(ty === 'galerieA' || ty === 'galerieT') l.ouverte = ouverteImpact === true;
        if(occ) l.occupant = {vivant:!occ.mort, dedans:!!occ.dans, part:r2(occ.pv/occPv)};
        res.push(l);
        if(!b.mort && !b.ruine) tuer(b, null);
        if(occ && !occ.mort) tuer(occ, null);
        miseAJour(DT);
      }
    } finally { window.tenterInterceptions = intercept0; }
    return res;
  }
}
window.testerRegles = testerRegles;

// ---------------------------------------------------------------------
//  Lot « règles » en ligne (1er décembre 2026, cahier travaux/regles/CAHIER-REGLES.md § 5), mode ?echo. Page :
//    front-de-sel.html?echo&perte=0&verif   (camps J, I, K au moins ; I est le camp de l'invité), attendre echo.pret, puis
//    window.RES = null; testerReglesEnLigne('reg').then(r => window.RES = r)   → aussi dans RESULTATS.reg
//  Mené en temps réel par le minuteur du Worker, sur le modèle de testerImmeublesEnLigne. Étapes, mises en place dans le
//  monde de l'hôte par les seules données du moteur :
//    1. K (ordinateur) reçoit quatre fantassins, vus par l'invité ; l'hôte détruit ses bâtiments : K éliminé, ses unités
//       tombent à 0 chez l'invité en quelques instantanés ; effectifs de chaque camp égaux chez l'hôte et l'invité au
//       même instant (comparés pendant tout l'essai). Sur une carte qui a des immeubles (troisième passe ; page
//       ?echo&carte=couronneVarenne&camps=8&perte=0&verif) : un cinquième fantassin de K occupe un immeuble ; chez
//       l'invité, il doit mourir (effets de mort, marqué mort) sans jamais être revu dehors ;
//    2. riposte en route d'une unité de l'invité : un Ours de I (indestructible) reçoit de l'invité un ordre de
//       déplacement le long d'un couloir dégagé ; un bunker hostile (indestructible) le frappe au passage : il tire
//       (dégâts chez l'hôte) et arrive ;
//    2 bis (seconde passe, 1er décembre 2026). J (camp de l'hôte) confié à l'ordinateur comme après le départ de son
//       joueur, puis éliminé : ses unités meurent chez l'hôte et tombent à 0 chez l'invité ; statistiques de l'hôte
//       (pertes, ennemis détruits) égales à celles d'avant le contrôle d'élimination ;
//    3. le camp de l'invité (I) éliminé chez l'hôte : ses unités tombent à 0 chez l'invité, qui se voit éliminé
//       (élimination stable) et dont les ordres sont refusés (« spectateur »). En dernier : la partie de l'invité s'achève.
// ---------------------------------------------------------------------
function testerReglesEnLigne(cle){
  if(modeReseau !== 'echo' || !echo.pret || !mondes)
    return Promise.resolve([{nom:'page ?echo&perte=0&verif prête', ok:false, detail:{modeReseau, pret:echo.pret}}]);
  const H = mondes.hote, V = [], verdict = (nom, ok, detail) => V.push({nom, ok:!!ok, detail});
  const campsH = dansMonde(H, () => campsEnJeu());
  if(!campsH.includes('K') || !campsH.includes('I'))
    return Promise.resolve([{nom:'page : camps I et K présents chez l’hôte', ok:false, detail:campsH}]);
  if(cle) RESULTATS[cle] = 'en cours';
  echo.piloteExterne = true;
  window.enregistrerVictoire = () => {};
  const tirer0 = window.tirer, tirsH = [];
  window.tirer = function(u, c){ tirsH.push({u:u.id, c:c ? c.id : null}); return tirer0.apply(this, arguments); };
  // Effets de mort joués dans le monde de l'invité seulement (troisième passe : occupant d'un camp éliminé).
  const mortsEffets0 = window.effetsDeMort, mortsInvite = new Set();
  window.effetsDeMort = function(e){ if(roleMonde === 'invite' && e && e.id != null) mortsInvite.add(e.id); return mortsEffets0.apply(this, arguments); };
  const M = {erreurs:[], popComp:0, popEcart:0, popEcartDetail:null};
  // Effectifs : population de chaque camp chez l'hôte à chaque pas, comparée à celle de l'instantané affiché par
  // l'invité au même instant de jeu.
  const histo = [];
  echo.apresPasHote = () => { histo.push({T:temps, pop:Object.assign({}, population)}); if(histo.length > 120) histo.shift(); };
  echo.apresPasInvite = () => {
    const s0 = invite.courant; if(!s0) return;
    const h = histo.find(x => Math.abs(x.T - s0.T) < 0.0015); if(!h) return;
    for(const c of s0.camps){
      M.popComp++;
      const e = Math.abs((c.population || 0) - (h.pop[c.camp] || 0));
      if(e > M.popEcart){ M.popEcart = e; M.popEcartDetail = {camp:c.camp, invite:c.population, hote:h.pop[c.camp], T:s0.T}; }
    }
  };
  const tempsHote = () => dansMonde(H, () => temps);
  const iI = id => invite.index.get(id);
  const unitesInvite = camp => [...invite.index.values()].filter(e => e.est === 'unite' && e.camp === camp && !e.mort).length;
  const unitesHote = camp => dansMonde(H, () => ents.filter(e => e.est === 'unite' && e.camp === camp && !e.mort).length);
  let phase = 0, phaseT = tempsHote(), pas = 0;
  const debut = performance.now();
  const suite = () => { phase++; phaseT = tempsHote(); };
  const delaiDepasse = s => tempsHote() - phaseT > s;
  const ids = {}, info = {};
  return new Promise(fin => {
    let arret = null, fini = false;
    const terminer = raison => {
      if(fini) return; fini = true;
      if(arret) arret();
      echo.apresPasHote = echo.apresPasInvite = null; echo.piloteExterne = false;
      window.tirer = tirer0; window.effetsDeMort = mortsEffets0;
      if(raison) verdict('déroulé complet (' + raison + ')', false, {phase, info});
      verdict('effectifs (population) de chaque camp égaux chez l’invité et chez l’hôte au même instant, pendant tout l’essai', M.popComp > 100 && M.popEcart === 0,
        {comparaisons:M.popComp, ecartMax:M.popEcart, pire:M.popEcartDetail});
      verdict('aucune erreur pendant l’essai', !M.erreurs.length, M.erreurs);
      const res = {verdicts:V, reussis:V.filter(v => v.ok).length + ' / ' + V.length, dureeReelle:Math.round((performance.now() - debut)/100)/10, info};
      if(cle) RESULTATS[cle] = res;
      fin(res);
    };
    const etape = () => {
      if(phase === 0){
        // Quatre fantassins pour K, près de son QG, chez l'hôte.
        ids.k = dansMonde(H, () => {
          const q = ents.find(e => e.camp === 'K' && e.type === 'qg' && !e.mort);
          return [0, 1, 2, 3].map(n => { const p = pointLibre(q.x + (n - 1.5)*30, q.y + q.rayon + 60); const u = creerUnite('conscrit', 'K', p.x, p.y); u.ordre = null; return u.id; });
        });
        // (Troisième passe.) Sur une carte qui a des immeubles : un cinquième fantassin de K entre dans l'immeuble neutre
        // le plus proche de son QG.
        ids.occK = dansMonde(H, () => {
          const q = ents.find(e => e.camp === 'K' && e.type === 'qg' && !e.mort);
          const b = ents.filter(e => estImmeuble(e) && !e.mort && !e.ruine && e.camp === 'N').sort((a, c) => dist(a, q) - dist(c, q))[0];
          if(!b) return null;
          const p = pointLibre(b.x, b.y + b.rayon + 30), u = creerUnite('conscrit', 'K', p.x, p.y); u.ordre = null;
          return entrerImmeuble(u, b) === false ? null : u.id;
        });
        suite();
      } else if(phase === 1){
        if(ids.k.every(id => iI(id)) && (!ids.occK || invite.dedans.has(ids.occK))){
          if(ids.occK) info.occObjet = invite.dedans.get(ids.occK);
          info.kAvant = {hote:unitesHote('K'), invite:unitesInvite('K')};
          dansMonde(H, () => { for(const e of ents) if(!e.mort && e.camp === 'K' && e.est === 'batiment' && !estAnnexe(e)) tuer(e, null); });
          info.appliquesDestruction = invite.appliques;
          suite();
        } else if(delaiDepasse(8)) terminer('fantassins de K jamais vus chez l’invité');
      } else if(phase === 2){
        const elimH = dansMonde(H, () => !!camps.K.elimine);
        if(elimH && info.appliquesElim == null){ info.appliquesElim = invite.appliques; info.hoteKApres = unitesHote('K'); }
        if(elimH && unitesInvite('K') === 0 && camps.K && camps.K.elimine){
          info.instantanes = invite.appliques - info.appliquesElim;
          verdict('K éliminé chez l’hôte : ses unités meurent (' + info.kAvant.hote + ' → ' + info.hoteKApres + ') ; chez l’invité elles tombent à 0 en ' + info.instantanes + ' instantané(s) appliqué(s), K marqué éliminé',
            info.kAvant.hote >= 4 && info.kAvant.invite >= 4 && info.hoteKApres === 0 && info.instantanes <= 10 && ids.k.every(id => !iI(id)), info);
          if(ids.occK){
            const o = info.occObjet;
            verdict('occupant d’immeuble de K éliminé, chez l’invité : retiré des occupants, marqué mort, effets de mort joués (jamais revu dehors)',
              !invite.dedans.has(ids.occK) && !iI(ids.occK) && o && o.mort === true && !o.dans && mortsInvite.has(ids.occK),
              {id:ids.occK, dedans:invite.dedans.has(ids.occK), mort:o && o.mort, effetsDeMort:mortsInvite.has(ids.occK)});
          } else info.occupant = 'carte sans immeuble : cas non joué';
          suite();
        } else if(delaiDepasse(8)) terminer('unités de K jamais tombées à 0 chez l’invité (' + JSON.stringify({elimH, invite:unitesInvite('K'), elimInvite:!!(camps.K && camps.K.elimine)}) + ')');
      } else if(phase === 3){
        // Riposte en route : couloir dégagé chez l'hôte, Ours de I, bunker d'un camp hostile à I.
        const r = dansMonde(H, () => {
          const hostileA = campsEnJeu().find(id => id !== 'I' && !camps[id].elimine && hostile('I', id));
          const loin = (x, y) => ents.every(e => e.mort || Math.hypot(e.x - x, e.y - y) > 600);
          for(let y = 440; y < HAUT - 200; y += 40) for(let x = 200; x < LARG - 900; x += 40){
            if(!loin(x, y) || !loin(x + 700, y) || !loin(x + 350, y - 150)) continue;
            let ok = true;
            for(let k = 0; ok && k <= 700; k += 20) for(const dy of [-40, 0, 40, -130]) if(!libre(x + k, y + dy)){ ok = false; break; }
            if(!ok) continue;
            const t = BATIMENTS.bunker.taille, c = Math.round((x + 350)/TUILE - t/2), rr = Math.round((y - 130)/TUILE - t/2);
            if(!hostileA || !emplacementValide('bunker', c, rr, true)) continue;
            const b = creerBatiment('bunker', hostileA, c, rr, true); b.pv = b.pvMax = 1e6;
            const u = creerUnite('ours', 'I', x, y); u.pv = u.pvMax = 1e6; u.ordre = null;
            return {b:b.id, u:u.id, x, y, hostile:hostileA};
          }
          return null;
        });
        if(!r){ terminer('aucun couloir dégagé chez l’hôte'); return; }
        Object.assign(ids, {bunker:r.b, ours:r.u}); info.couloir = r;
        suite();
      } else if(phase === 4){
        if(iI(ids.ours)){
          const o = executerOrdre('I', {type:'droit', ids:[ids.ours], x:info.couloir.x + 700, y:info.couloir.y, cibleId:null});
          info.ordreInvite = {ok:o.ok, envoye:o.envoye};
          suite();
        } else if(delaiDepasse(8)) terminer('Ours de I jamais vu chez l’invité');
      } else if(phase === 5){
        const e = dansMonde(H, () => { const u = entiteParId(ids.ours), b = entiteParId(ids.bunker); return {ordre:u.ordre && u.ordre.type, x:u.x, y:u.y, recus:1e6 - u.pv, degats:1e6 - b.pv}; });
        if(e.ordre) info.ordreVu = info.ordreVu || e.ordre;
        const arrive = !e.ordre && info.ordreVu && Math.hypot(e.x - info.couloir.x - 700, e.y - info.couloir.y) < 40;
        if(arrive){
          const n = tirsH.filter(t => t.u === ids.ours && t.c === ids.bunker).length;
          verdict('riposte en route d’une unité de l’invité : ordre de déplacement envoyé par l’invité (« ' + info.ordreVu + ' » chez l’hôte), bunker hostile à portée : tirs et dégâts chez l’hôte, unité arrivée',
            info.ordreInvite.ok && info.ordreInvite.envoye && info.ordreVu === 'aller' && e.recus > 0 && n > 0 && e.degats > 0, {ordre:info.ordreInvite, ordreHote:info.ordreVu, tirs:n, degatsBunker:Math.round(e.degats*10)/10, recus:Math.round(e.recus*10)/10});
          dansMonde(H, () => { const b = entiteParId(ids.bunker); if(b) tuer(b, null); });
          suite();
        } else if(delaiDepasse(25)) terminer('Ours de I jamais arrivé (' + JSON.stringify(e) + ')');
      } else if(phase === 6){
        // (Seconde passe, 1er décembre 2026.) Camp repris par l'ordinateur après le départ de son joueur : J (le camp de
        // l'hôte, seul autre camp humain du mode ?echo) confié à l'ordinateur, puis éliminé 3 s plus tard.
        dansMonde(H, () => confierCampAOrdinateur('J', 'difficile'));
        suite();
      } else if(phase === 7){
        if(tempsHote() - phaseT < 3) return;
        info.jAvant = {hote:unitesHote('J'), invite:unitesInvite('J'), ia:dansMonde(H, () => !!camps.J.ia)};
        dansMonde(H, () => { for(const e of ents) if(!e.mort && e.camp === 'J' && e.est === 'batiment' && !estAnnexe(e)) tuer(e, null); });
        // Statistiques de l'hôte juste avant le contrôle d'élimination (les destructions de bâtiments, elles, comptent).
        info.statsAvant = dansMonde(H, () => JSON.stringify(campsEnJeu().map(id => [id, statsDe(id).perdues, statsDe(id).detruites])));
        suite();
      } else if(phase === 8){
        const elimH = dansMonde(H, () => !!camps.J.elimine);
        if(elimH && info.statsElim == null) info.statsElim = dansMonde(H, () => JSON.stringify(campsEnJeu().map(id => [id, statsDe(id).perdues, statsDe(id).detruites])));
        if(elimH && unitesInvite('J') === 0 && camps.J && camps.J.elimine){
          verdict('camp repris par l’ordinateur (J, après le départ de son joueur) puis éliminé : ses unités meurent chez l’hôte et tombent à 0 chez l’invité',
            info.jAvant.ia && info.jAvant.hote > 0 && info.jAvant.invite > 0 && unitesHote('J') === 0, {avant:info.jAvant});
          verdict('statistiques de fin chez l’hôte : « pertes » et « ennemis détruits » de chaque camp égaux à ceux d’avant le contrôle d’élimination (les unités de J, mortes, ne comptent pas)',
            info.statsAvant === info.statsElim, {avant:info.statsAvant, aLElimination:info.statsElim});
          suite();
        } else if(delaiDepasse(10)) terminer('élimination de J jamais vue chez l’invité (' + JSON.stringify({elimH, invite:unitesInvite('J')}) + ')');
      } else if(phase === 9){
        // Le camp de l'invité éliminé chez l'hôte.
        info.iAvant = {hote:unitesHote('I'), invite:unitesInvite('I')};
        dansMonde(H, () => { for(const e of ents) if(!e.mort && e.camp === 'I' && e.est === 'batiment' && !estAnnexe(e)) tuer(e, null); });
        suite();
      } else if(phase === 10){
        const elimH = dansMonde(H, () => !!camps.I.elimine);
        if(elimH && info.appliquesElimI == null) info.appliquesElimI = invite.appliques;
        if(elimH && unitesInvite('I') === 0 && camps.I && camps.I.elimine && eliminationStable('I')){
          const refus = executerOrdre('I', {type:'arret', ids:[ids.ours]});
          verdict('camp de l’invité (I) éliminé : ses unités tombent à 0 chez l’hôte et chez l’invité, l’invité se voit éliminé (élimination stable) et ses ordres sont refusés (spectateur)',
            info.iAvant.hote > 0 && unitesHote('I') === 0 && !refus.ok && refus.code === 'elimine', {avant:info.iAvant, instantanes:invite.appliques - info.appliquesElimI, refus});
          terminer();
        } else if(delaiDepasse(10)) terminer('élimination de I jamais vue chez l’invité (' + JSON.stringify({elimH, invite:unitesInvite('I'), elimInvite:!!(camps.I && camps.I.elimine)}) + ')');
      }
    };
    const tic = () => {
      if(fini) return;
      const du = Math.min(4, Math.floor((performance.now() - debut)/50) - pas);
      for(let k = 0; k < du && !fini; k++){ pasEcho(0.05); pas++; }
      if(!fini) etape();
    };
    arret = Reseau.minuteur(50, () => { try { tic(); } catch(e){ M.erreurs.push(e.message + ' | ' + String(e.stack || '').split('\n').slice(1, 3).join(' | ')); terminer('erreur'); } });
  });
}
window.testerReglesEnLigne = testerReglesEnLigne;

// ---------------------------------------------------------------------
//  Lot « confort » (29 novembre 2026) : cinq demandes du propriétaire du 28 novembre. À lancer depuis la page de
//  l'escarmouche, front-de-sel.html?verif (n'importe quelle carte ; références prises sur la carte par défaut) :
//    testerConfort()            → avions avec deux aéroports (fiche de l'aéroport plein), groupes au pavé numérique
//                                 (appui long de 2 s, appui court, anciens raccourcis supprimés), curseur d'attaque,
//                                 tolérance de clic des unités au sol, réglages de l'hôte (réserves, collecteurs)
//    testerConfortEnLigne('c')  → promesse, rapport aussi dans RESULTATS.c : un vrai salon de reseau.js dans la
//                                 boucle locale (Reseau.simuler, sans serveur) ; réglages lus par l'invité dans la
//                                 description du salon, puis dans les données de lancement
//  Aucun des deux ne lance de partie d'ordinateurs : rien ici ne dépend du hasard. testerConfort() remet en place la
//  sélection (vide), les groupes (vides : la partie qui les portait est remplacée), le mode, les réglages et la table
//  du collecteur ; il laisse une partie de démonstration chargée, comme les autres essais. Renvoie une liste de verdicts {nom, ok, detail}.
// ---------------------------------------------------------------------
function testerConfort(){
  if(MISSION) return [{nom:'page', ok:false, detail:'testerConfort se lance depuis la page d’escarmouche (?verif), pas depuis une mission'}];
  const verdicts = [];
  const V = (nom, ok, detail) => { verdicts.push({nom, ok:!!ok, detail:typeof detail === 'string' ? detail : JSON.stringify(detail)}); };
  const liste2 = [{id:'J', faction:'halden', equipe:'A', ia:false}, {id:'I', faction:'karsk', equipe:'B', ia:true}];
  const avant = {enJeu, partieFinie, mode, reservesDepart, chargeCollecteurs, vue:Object.assign({}, R3D.vue), salon:enLigne.salon, vueSalon:enLigne.vue, config:enLigne.config,
    galeriesEnLigne, curseur:cv.style.cursor, curseurCle, victoire:window.enregistrerVictoire};
  window.enregistrerVictoire = () => {};
  try {
    essaisAvions(); essaisGroupes(); essaisCurseur(); essaisClic(); essaisReglages();
  } catch(err){
    V('exécution de l’essai', false, 'ERREUR ' + err.message + ' | ' + String(err.stack || '').split('\n').slice(1, 3).join(' | '));
  } finally {
    enJeu = avant.enJeu; partieFinie = avant.partieFinie; window.enregistrerVictoire = avant.victoire; enLigne.config = avant.config;
    mode = avant.mode; reservesDepart = avant.reservesDepart; chargeCollecteurs = avant.chargeCollecteurs;
    Object.assign(R3D.vue, avant.vue); enLigne.salon = avant.salon; enLigne.vue = avant.vueSalon; galeriesEnLigne = avant.galeriesEnLigne;
    cv.style.cursor = avant.curseur; curseurCle = avant.curseurCle;
    annulerAppuisGroupe(); selectionner([]); groupes = {};
    appliquerChargeCollecteurs(COLLECTEUR_HABITUEL.capacite);
    for(const [id, v] of [['reservesDepart', reservesDepart], ['chargeCollecteurs', chargeCollecteurs]]){ const c = el(id); if(c) c.value = String(v); }
    const z = el('ecranSalon'); if(z && !enLigne.salon) z.innerHTML = '';   // écran du salon dessiné par l'essai
  }
  return verdicts;

  // Scène : J (joueur, Halden) contre I (Karsk), ordinateur arrêté, plus aucune unité, réserves larges.
  function scene(){
    reinitialiserPartie();
    demarrer('halden', liste2);
    for(const id in etatsIA) etatsIA[id].active = false;
    for(const e of ents) if(e.est === 'unite') e.mort = true;
    miseAJour(0.05);
    projectiles.length = 0; mode = null; selectionner([]);
    for(const id of campsEnJeu()) camps[id].reserves = 50000;
  }
  function qg(id){ return ents.find(e => e.camp === id && e.type === 'qg' && !e.mort); }
  function poser(type, camp, dx, dy){ const q = qg('J'), p = trouverEmplacement(type, {x:q.x + dx, y:q.y + dy}); return creerBatiment(type, camp, p.c, p.r, true); }
  function unite(type, camp, dx, dy){ const q = qg('J'), p = pointLibre(q.x + dx, q.y + dy); return creerUnite(type, camp, p.x, p.y); }
  function boutonFiche(typeU){ return [...el('actions').querySelectorAll('button.act')].find(b => b.dataset.unite === typeU); }
  function fiche(b){ selectionner([b]); construirePanneau(); rafraichirPanneau(); }
  function avionsCommandes(b){ return avionsDe(b).length + b.file.filter(t => UNITES[t].avion).length; }

  // ---- 1. Avions : autant que de places, avec plusieurs aéroports (défaut de la fiche de l'aéroport plein) ----
  function essaisAvions(){
    scene();
    const A = poser('aeroport', 'J', 300, 0), av = 'f15';
    for(let i = 0; i < 3; i++) executerOrdre('J', {type:'produire', batId:A.id, unite:av});
    fiche(A);
    let b = boutonFiche(av);
    V('avions : un seul aéroport, trois avions commandés : bouton de sa fiche grisé', b && b.classList.contains('grise') && aeroportPlein(A) && aeroportDeRechange(A, av) === null, {classe:b && b.className, file:A.file});
    b.click();
    V('avions : un seul aéroport plein : le clic ne commande rien', avionsCommandes(A) === 3, {file:A.file});
    const B = poser('aeroport', 'J', 300, 420);
    fiche(A); b = boutonFiche(av);
    V('avions : aéroport plein sélectionné, second aéroport vide : le bouton de la fiche n’est PAS grisé', b && !b.classList.contains('grise'), {classe:b && b.className});
    b.click();
    V('avions : le clic sur la fiche de l’aéroport plein commande l’avion dans l’autre aéroport', avionsCommandes(A) === 3 && avionsCommandes(B) === 1, {A:A.file, B:B.file});
    b.click(); b.click(); rafraichirPanneau();
    V('avions : six avions commandés avec deux aéroports (trois chacun)', avionsCommandes(A) === 3 && avionsCommandes(B) === 3, {A:A.file, B:B.file});
    V('avions : les deux aéroports pleins : bouton grisé', boutonFiche(av).classList.contains('grise'), {classe:boutonFiche(av).className});
    boutonFiche(av).click();
    V('avions : le septième est refusé', avionsCommandes(A) + avionsCommandes(B) === 6, {A:A.file, B:B.file});
    const r = executerOrdre('J', {type:'produire', batId:A.id, unite:av});
    V('avions : un ordre qui désigne un aéroport plein reste refusé par le moteur', r.ok === false, {ok:r.ok, motif:r.motif});
    // Jusqu'au bout : les six avions sortent et se rangent, trois par aéroport.
    const t0 = temps; while(temps - t0 < 400 && (A.file.length || B.file.length)) miseAJour(0.05);
    V('avions : les six avions sont produits, trois sur chaque aéroport', avionsDe(A).length === 3 && avionsDe(B).length === 3, {A:avionsDe(A).length, B:avionsDe(B).length, duree:Math.round(temps - t0)});
    // Clic droit sur la fiche de l'aéroport plein : l'avion commandé dans l'autre aéroport s'en retire aussi.
    scene();
    const A3 = poser('aeroport', 'J', 300, 0), B3 = poser('aeroport', 'J', 300, 420);
    for(let i = 0; i < 3; i++) executerOrdre('J', {type:'produire', batId:A3.id, unite:av});
    const t3 = temps; while(temps - t3 < 400 && A3.file.length) miseAJour(0.05);   // les trois avions de A sortent : sa file est vide
    fiche(A3); boutonFiche(av).click();
    const commande = B3.file.filter(t => t === av).length, payees = camps.J.reserves;
    boutonFiche(av).dispatchEvent(new MouseEvent('contextmenu', {bubbles:true, cancelable:true}));
    V('avions : clic droit sur la fiche de l’aéroport plein : la commande passée à l’autre aéroport est retirée, réserves rendues', avionsDe(A3).length === 3 && A3.file.length === 0 && commande === 1 && B3.file.length === 0 && avionsDe(B3).length === 0 && camps.J.reserves === payees + UNITES[av].cout, {avionsA:avionsDe(A3).length, commande, fileB:B3.file, rendu:camps.J.reserves - payees});
    // File pleine (cinq commandes) sans que les places soient prises : la commande part aussi dans l'autre aéroport.
    scene();
    const A4 = poser('aeroport', 'J', 300, 0), B4 = poser('aeroport', 'J', 300, 420), he0 = faction('J').production.aeroport.find(t => UNITES[t].forme === 'helico');
    for(let i = 0; i < 3; i++) executerOrdre('J', {type:'produire', batId:A4.id, unite:av});
    for(let i = 0; i < 2; i++) executerOrdre('J', {type:'produire', batId:A4.id, unite:he0});
    fiche(A4); boutonFiche(he0).click();
    V('hélicoptères : file de l’aéroport pleine (cinq commandes), second aéroport vide : commande dans l’autre', A4.file.length === 5 && !helicosPlein(A4) && B4.file.filter(t => t === he0).length === 1, {A:A4.file, B:B4.file});
    const cas = poser('caserne', 'J', -300, 0), cas2 = poser('caserne', 'J', -300, 300);
    for(let i = 0; i < 5; i++) executerOrdre('J', {type:'produire', batId:cas.id, unite:'operateur'});
    V('autres bâtiments : une caserne à la file pleine ne renvoie rien ailleurs (seuls les aéroports le font)', aeroportDeRechange(cas, 'operateur') === null && cas2.file.length === 0, {});
    // Hélicoptères (même forme de défaut, quatre par aéroport) : A a ses quatre, B en reçoit un.
    scene();
    const A2 = poser('aeroport', 'J', 300, 0), B2 = poser('aeroport', 'J', 300, 420), he = faction('J').production.aeroport.find(t => UNITES[t].forme === 'helico');
    for(let i = 0; i < HELICOS_PAR_AEROPORT; i++) executerOrdre('J', {type:'produire', batId:A2.id, unite:he});
    fiche(A2); b = boutonFiche(he);
    const grisH = b.classList.contains('grise'); b.click();
    V('hélicoptères : aéroport à quatre hélicoptères, second aéroport vide : bouton utilisable, commande dans l’autre', helicosPlein(A2) && !grisH && B2.file.filter(t => t === he).length === 1, {he, grisH, A:A2.file, B:B2.file});
  }

  // ---- 2. Groupes au pavé numérique ----
  function essaisGroupes(){
    scene();
    const u1 = unite('operateur', 'J', 0, 260), u2 = unite('operateur', 'J', 60, 260), u3 = unite('javelot', 'J', 120, 260);
    const ids = l => (l || []).map(u => u.id).join(',');
    groupes = {}; annulerAppuisGroupe();
    selectionner([u1, u2]);
    groupeAppui('3', 1000); groupeTic(2999);
    V('groupes : touche tenue 1,999 s : rien n’est encore enregistré', groupes['3'] === undefined, {g:ids(groupes['3'])});
    groupeTic(3000);
    V('groupes : touche tenue 2 s : la sélection est enregistrée, sans attendre le relâchement', ids(groupes['3']) === ids([u1, u2]), {g:ids(groupes['3'])});
    selectionner([u3]); groupeTic(3500); groupeRelache('3', 3600);
    V('groupes : relâcher après un appui long ne rappelle pas le groupe et ne l’enregistre pas une seconde fois', ids(selection) === ids([u3]) && ids(groupes['3']) === ids([u1, u2]), {sel:ids(selection), g:ids(groupes['3'])});
    groupeAppui('3', 5000); groupeTic(5200);
    V('groupes : appui court, touche encore enfoncée : la sélection ne bouge pas', ids(selection) === ids([u3]), {sel:ids(selection)});
    groupeRelache('3', 5300);
    V('groupes : appui court relâché : le groupe est rappelé', ids(selection) === ids([u1, u2]), {sel:ids(selection)});
    selectionner([u3]); groupeAppui('3', 7000); groupeRelache('3', 8999);
    V('groupes : appui de 1,999 s relâché : rappel, le groupe n’est pas remplacé', ids(selection) === ids([u1, u2]) && ids(groupes['3']) === ids([u1, u2]), {sel:ids(selection)});
    selectionner([u3]); groupeAppui('7', 10000); groupeRelache('7', 12000);
    V('groupes : appui de 2 s relâché sans qu’une image soit passée : enregistré quand même', ids(groupes['7']) === ids([u3]) && ids(selection) === ids([u3]), {g:ids(groupes['7'])});
    selectionner([]); groupeAppui('3', 13000); groupeTic(15000); groupeRelache('3', 15100);
    V('groupes : appui long sans unité sélectionnée : le groupe n’est pas effacé', ids(groupes['3']) === ids([u1, u2]) && selection.length === 0, {g:ids(groupes['3'])});
    const ennemi = unite('conscrit', 'I', 0, 330);
    selectionner([ennemi]); groupeAppui('8', 16000); groupeTic(18000); groupeRelache('8', 18100);
    V('groupes : une unité ennemie sélectionnée n’entre pas dans un groupe', groupes['8'] === undefined, {g:ids(groupes['8'])});
    u1.mort = true; selectionner([]); groupeAppui('3', 20000); groupeRelache('3', 20100);
    V('groupes : une unité morte sort du groupe au rappel', ids(selection) === ids([u2]) && ids(groupes['3']) === ids([u2]), {sel:ids(selection)});
    selectionner([u2, u3]); groupeAppui('0', 21000); groupeTic(23000); groupeRelache('0', 23100);
    V('groupes : la touche 0 du pavé fait un dixième groupe', ids(groupes['0']) === ids([u2, u3]), {g:ids(groupes['0'])});
    // Vraies touches (événements du clavier fabriqués) : il faut une partie « en cours » pour l'écouteur.
    const touche = (type, code, key, plus) => dispatchEvent(new KeyboardEvent(type, Object.assign({code, key, bubbles:true, cancelable:true}, plus || {})));
    enJeu = true; partieFinie = false;
    selectionner([u3]);
    touche('keydown', 'Numpad3', '3'); touche('keyup', 'Numpad3', '3');
    V('clavier : pavé 3, appui court : le groupe 3 est rappelé', ids(selection) === ids([u2]), {sel:ids(selection)});
    selectionner([u3]);
    touche('keydown', 'Numpad5', '5'); touche('keydown', 'Numpad5', '5', {repeat:true});
    const tenu = appuisGroupe['5'] && appuisGroupe['5'].t;
    if(appuisGroupe['5']) appuisGroupe['5'].t -= GROUPE_APPUI_LONG;   // comme si la touche était tenue depuis 2 s
    groupeTic(performance.now()); touche('keyup', 'Numpad5', '5');
    V('clavier : pavé 5 tenu 2 s (heure de l’appui reculée de 2 s) : groupe 5 enregistré, sélection gardée', typeof tenu === 'number' && ids(groupes['5']) === ids([u3]) && ids(selection) === ids([u3]), {tenu:typeof tenu, g:ids(groupes['5'])});
    selectionner([u2, u3]); groupes['1'] = [u2];
    touche('keydown', 'Digit1', '1', {ctrlKey:true}); touche('keyup', 'Digit1', '1', {ctrlKey:true});
    V('clavier : Ctrl + 1 (rangée du haut) n’enregistre plus de groupe', ids(groupes['1']) === ids([u2]), {g:ids(groupes['1'])});
    touche('keydown', 'Digit1', '1'); touche('keyup', 'Digit1', '1');
    V('clavier : le 1 de la rangée du haut ne rappelle plus de groupe', ids(selection) === ids([u2, u3]), {sel:ids(selection)});
    touches.ArrowLeft = false; selectionner([u3]);
    touche('keydown', 'Numpad4', 'ArrowLeft');
    const defile = touches.ArrowLeft === true; touche('keyup', 'Numpad4', 'ArrowLeft');
    touche('keydown', 'Numpad3', 'PageDown'); touche('keyup', 'Numpad3', 'PageDown');
    V('clavier : verrouillage numérique éteint : le pavé rappelle quand même le groupe, sans défilement ni zoom', ids(selection) === ids([u2]) && !defile && !Object.keys(touchesZoom).length, {sel:ids(selection), defile, zoom:Object.keys(touchesZoom)});
    selectionner([u3]);
    touche('keydown', 'Numpad3', '3', {ctrlKey:true}); touche('keyup', 'Numpad3', '3', {ctrlKey:true});
    V('clavier : Ctrl + pavé 3 ne fait rien', ids(selection) === ids([u3]) && !appuisGroupe['3'], {sel:ids(selection)});
    touche('keydown', 'Numpad3', '3'); dispatchEvent(new Event('blur')); const oublie = !appuisGroupe['3']; touche('keyup', 'Numpad3', '3');
    V('clavier : fenêtre quittée pendant l’appui : l’appui est oublié', oublie && ids(selection) === ids([u3]), {oublie, sel:ids(selection)});
    enJeu = false;
    touche('keydown', 'Numpad3', '3'); touche('keyup', 'Numpad3', '3');
    V('clavier : hors partie, le pavé ne rappelle rien', ids(selection) === ids([u3]), {sel:ids(selection)});
    enJeu = avant.enJeu;
  }

  // ---- 3. Curseur d'attaque ----
  function essaisCurseur(){
    scene();
    const soldat = unite('operateur', 'J', 0, 260), ouvrier = unite('technicien', 'J', 60, 260), ami = unite('javelot', 'J', 120, 260);
    const ennemi = unite('conscrit', 'I', 0, 330), qgI = qg('I');
    const cas = (nom, sel, m, cible, attendu) => { selectionner(sel); mode = m; const c = cleCurseur(cible); mode = null; V('curseur : ' + nom + ' → « ' + attendu + ' »', c === attendu, {obtenu:c}); };
    cas('unité armée sélectionnée, unité ennemie visée', [soldat], null, ennemi, 'attaque');
    cas('unité armée sélectionnée, bâtiment ennemi visé', [soldat], null, qgI, 'attaque');
    cas('unité armée et ouvrier sélectionnés, ennemi visé', [soldat, ouvrier], null, ennemi, 'attaque');
    cas('ouvrier seul sélectionné, ennemi visé (il n’attaquera pas)', [ouvrier], null, ennemi, 'pointe');
    cas('rien de sélectionné, ennemi visé', [], null, ennemi, 'pointe');
    cas('unité armée sélectionnée, unité à soi visée', [soldat], null, ami, 'pointe');
    cas('unité armée sélectionnée, sol nu', [soldat], null, null, 'defaut');
    const sansSol = faction('J').production.usine.concat(faction('J').production.caserne).find(t => UNITES[t].arme && !UNITES[t].sol);
    if(sansSol) cas('unité qui ne tire que vers le ciel (' + sansSol + ') sélectionnée, fantassin ennemi visé (elle ne peut pas le viser)', [unite(sansSol, 'J', 180, 260)], null, ennemi, 'pointe');
    else V('curseur : aucune unité de Halden ne tire que vers le ciel (cas non essayé)', true, {});
    const sansAir = unite(faction('J').production.usine.find(t => UNITES[t].arme && UNITES[t].sol && !UNITES[t].air), 'J', 240, 260);
    const avionI = unite('f15', 'I', 0, 400); avionI.alt = 120; avionI.enVol = true;
    if(enVol(avionI)) cas('véhicule sans arme antiaérienne (' + sansAir.type + ') sélectionné, avion ennemi en vol visé', [sansAir], null, avionI, 'pointe');
    else V('curseur : avion en vol non fabriqué par l’essai (cas non essayé)', true, {alt:avionI.alt});
    avionI.mort = true;
    cas('attaque-déplacement (touche A), ennemi visé', [soldat], {type:'attaque'}, ennemi, 'attaque');
    cas('attaque-déplacement (touche A), sol nu', [soldat], {type:'attaque'}, null, 'mode');
    cas('placement d’un bâtiment, ennemi sous le curseur', [soldat], {type:'placer', bat:'caserne'}, ennemi, 'mode');
    curseurCle = ''; poserCurseur('attaque');
    const lu = cv.style.cursor;
    let clair = ''; try { clair = decodeURIComponent(lu); } catch(err){ clair = lu; }
    V('curseur : le viseur rouge est une image acceptée par le navigateur (style relu : url(…) 16 16, crosshair)', /^url\(/.test(lu) && /16 16, crosshair$/.test(lu) && /ff3b28/i.test(clair), lu.slice(0, 40) + '… ' + lu.slice(-22));
    selectionner([soldat]); poserCurseur(cleCurseur(ami));
    const lu2 = cv.style.cursor; poserCurseur(cleCurseur(null));
    V('curseur : retour aux curseurs ordinaires (unité à soi : main ; sol nu : flèche)', lu2 === 'pointer' && cv.style.cursor === 'default', {lu2, lu3:cv.style.cursor});
  }

  // ---- 4. Tolérance de clic des unités au sol (pixels d'écran) ----
  function essaisClic(){
    // La position à l'écran se calcule sur la taille de la fenêtre : dans un volet masqué (0 × 0), rien ne se mesure.
    if(!(innerWidth > 100 && innerHeight > 100)){ V('clic : la fenêtre a une taille (sinon donner une taille à la page, 1280 × 800 par exemple)', false, {innerWidth, innerHeight}); return; }
    scene();
    const u = unite('operateur', 'J', 0, 300), e = unite('conscrit', 'I', 400, 300);
    R3D.vue.distance = R3D.vue.distanceMax;   // vue la plus éloignée : les unités sont petites à l'écran
    centrerSur((u.x + e.x)/2, u.y); R3D.majCamera();
    const p = surEcran(u), q = surEcran(e);
    const m = versMonde(p.x + 15, p.y), dMonde = Math.hypot(m.x - u.x, m.y - u.y);
    const direct = R3D.pick(p.x + 15, p.y, R3D.Unites.racines().concat(R3D.Batiments.racines()));
    V('clic : préalable, à 15 px de l’image de l’unité, vue éloignée : ni le modèle ni l’ancien rayon au sol ne sont touchés', direct == null && entiteSous(m.x, m.y) === null && dMonde > u.rayon + 6, {direct, dMonde:Math.round(dMonde), ancienRayon:u.rayon + 6});
    V('clic : à 15 px de son image, l’unité au sol est quand même désignée', entiteSousEcran(p.x + 15, p.y) === u && entiteSousEcran(p.x, p.y - 15) === u, {x:Math.round(p.x), y:Math.round(p.y)});
    V('clic : pareil pour une unité ennemie (clic droit, curseur)', entiteSousEcran(q.x - 15, q.y) === e, {});
    V('clic : en attaque-déplacement (visée exacte), la tolérance ne joue pas', entiteSousEcran(p.x + 15, p.y, true) === null && entiteSousEcran(q.x - 15, q.y, true) === null && entiteSousEcran(p.x, p.y, true) === u, {});
    V('clic : à ' + (RAYON_CLIC_SOL + 6) + ' px, plus personne (la tolérance est de ' + RAYON_CLIC_SOL + ' px)', entiteSousEcran(p.x + RAYON_CLIC_SOL + 6, p.y) === null && entiteSousEcran(p.x - RAYON_CLIC_SOL - 6, p.y) === null, {});
    const m30 = versMonde(p.x + 30, p.y); e.x = m30.x; e.y = m30.y;
    const p2 = surEcran(e), ecart = Math.hypot(p2.x - p.x, p2.y - p.y);
    V('clic : entre deux unités voisines, la plus proche du curseur l’emporte', ecart > 20 && ecart < 40 && entiteSousEcran(p.x + ecart*0.3, p.y) === u && entiteSousEcran(p.x + ecart*0.7, p.y) === e, {ecart:Math.round(ecart)});
    // Un bâtiment sous le curseur passe avant une unité voisine seulement proche à l'écran (ouvrier près d'un chantier).
    const bat = qg('J'), bord = {x:bat.x + bat.rayon - 4, y:bat.y}, voisin = creerUnite('technicien', 'J', bat.x + bat.rayon + 22, bat.y);
    centrerSur(bat.x, bat.y); R3D.majCamera();
    const pb = R3D.solVersEcran(bord.x, bord.y, 0), pv = surEcran(voisin), mb = versMonde(pb.x, pb.y);
    const dEcran = Math.hypot(pv.x - pb.x, pv.y - pb.y), vise = entiteSousEcran(pb.x, pb.y);
    V('clic : au bord d’un bâtiment, une unité voisine à moins de ' + RAYON_CLIC_SOL + ' px à l’écran ne passe pas devant lui', dEcran < RAYON_CLIC_SOL && entiteSous(mb.x, mb.y) === bat && vise === bat, {dEcran:Math.round(dEcran), sousLePoint:entiteSous(mb.x, mb.y) && entiteSous(mb.x, mb.y).type, vise:vise && vise.type});
    voisin.mort = true;
    centrerSur(u.x, u.y); R3D.majCamera();
    const p3 = surEcran(u), vivante = entiteSousEcran(p3.x - 12, p3.y) === u;
    u.mort = true;
    V('clic : une unité désignée à 12 px de son image ne l’est plus une fois morte', vivante && entiteSousEcran(p3.x - 12, p3.y) !== u, {vivante});
  }

  // ---- 5. Réserves de départ et charge des collecteurs en ligne ----
  function essaisReglages(){
    const R = reglagesDuDebut;
    V('réglages reçus : 100 et 1 800 annoncés par l’hôte sont lus tels quels', JSON.stringify(R({galeries:true, collecte:100, reserves:1800})) === JSON.stringify({galeries:true, collecte:100, reserves:1800}), R({galeries:true, collecte:100, reserves:1800}));
    V('réglages reçus : toute charge autre que le nombre 100 donne 50', [R({collecte:'100'}), R({collecte:200}), R({collecte:1e9}), R({}), R(null), R('x')].every(r => r.collecte === 50 && r.galeries === false), {});
    V('réglages reçus : des réserves hors de la liste ne sont pas reprises', [R({reserves:1234}), R({reserves:-200}), R({reserves:'1800'}), R({reserves:1e9})].every(r => r.reserves === null) && R({reserves:0}).reserves === 0 && R({reserves:2500}).reserves === 2500, {});
    // Hôte : demarrer avec options.campLocal (partie en ligne) respecte la charge choisie ; avant, 50 d'office.
    reservesDepart = 1800; chargeCollecteurs = 100;
    reinitialiserPartie(); demarrer('halden', liste2, {campLocal:'J'});
    for(const id in etatsIA) etatsIA[id].active = false;
    V('hôte en ligne : collecteurs à 100 par voyage, chargement doublé', UNITES.collecteur.capacite === 100 && UNITES.collecteur.chargement === COLLECTEUR_HABITUEL.chargement*2, {capacite:UNITES.collecteur.capacite, chargement:UNITES.collecteur.chargement});
    V('hôte en ligne : réserves de départ de 1 800 pour tous les camps', campsEnJeu().every(id => camps[id].reserves === 1800), campsEnJeu().map(id => camps[id].reserves));
    V('hôte en ligne : réglages envoyés aux invités', JSON.stringify(reglagesSalon()) === JSON.stringify({galeries:galeriesEnLigne === true, reserves:1800, collecte:100}), reglagesSalon());
    let max = 0; const t0 = temps;
    while(temps - t0 < 120 && max < 99.9){ miseAJour(0.05); for(const c of ents) if(c.def.collecteur && c.charge > max) max = c.charge; }
    V('hôte en ligne : un collecteur charge bien 100 avant de rentrer', max >= 99.9, {max:Math.round(max), t:Math.round(temps - t0)});
    chargeCollecteurs = COLLECTEUR_HABITUEL.capacite;
    reinitialiserPartie(); demarrer('halden', liste2, {campLocal:'J'});
    V('hôte en ligne : réglage habituel, collecteurs à 50', UNITES.collecteur.capacite === 50 && UNITES.collecteur.chargement === COLLECTEUR_HABITUEL.chargement, {capacite:UNITES.collecteur.capacite});
    // Invité : les réglages de l'hôte sont appliqués à son poste, sans toucher à ses propres choix.
    reservesDepart = 600; chargeCollecteurs = COLLECTEUR_HABITUEL.capacite; galeriesEnLigne = false;
    let r = appliquerReglagesInvite({galeries:true, collecte:100, reserves:1800});
    V('invité : hôte à 100, la table du collecteur de l’invité passe à 100, galeries reprises', UNITES.collecteur.capacite === 100 && galeriesEnLigne === true && r.collecte === 100 && r.reserves === 1800, {capacite:UNITES.collecteur.capacite, r});
    V('invité : ses propres réglages d’escarmouche ne sont pas touchés', reservesDepart === 600 && chargeCollecteurs === 50, {reservesDepart, chargeCollecteurs});
    V('invité : message de début de partie quand un réglage sort de l’habituel', /1.800/.test(messageReglagesEnLigne(r) || '') && /100 par voyage/.test(messageReglagesEnLigne(r) || '') && messageReglagesEnLigne(R({collecte:50, reserves:1000})) === null, messageReglagesEnLigne(r));
    chargeCollecteurs = 100;
    r = appliquerReglagesInvite({collecte:50});
    V('invité : hôte à 50, l’invité joue à 50 même s’il avait choisi 100 pour ses parties', UNITES.collecteur.capacite === 50 && galeriesEnLigne === false && chargeCollecteurs === 100, {capacite:UNITES.collecteur.capacite});
    // Salon de l'hôte : les deux listes règlent les mêmes variables que l'écran d'escarmouche, avertissement à 100.
    reservesDepart = RESERVES_DEPART_DEFAUT; chargeCollecteurs = COLLECTEUR_HABITUEL.capacite; galeriesEnLigne = false;
    enLigne.salon = null; enLigne.vue = 'heberger'; if(!enLigne.config) enLigne.config = configSalonDefaut();
    rendreSalon();
    const sr = el('salonReserves'), sk = el('salonCollecte');
    V('salon de l’hôte : listes « Réserves de départ » et « Charge des collecteurs », pas d’avertissement à 50', sr && sk && sr.value === '1000' && sk.value === '50' && sr.options.length === RESERVES_DEPART_CHOIX.length && !el('salonAvertCollecte'), {sr:sr && sr.value, sk:sk && sk.value});
    if(sk){ sk.value = '100'; sk.dispatchEvent(new Event('change')); }
    V('salon de l’hôte : collecteurs à 100 : avertissement affiché, écran d’escarmouche mis d’accord', chargeCollecteurs === 100 && el('salonAvertCollecte') && /revenu de tous les camps double/.test(el('salonAvertCollecte').textContent) && el('salonCollecte').value === '100' && el('chargeCollecteurs').value === '100', {chargeCollecteurs, avert:!!el('salonAvertCollecte')});
    const sr2 = el('salonReserves'); if(sr2){ sr2.value = '2400'; sr2.dispatchEvent(new Event('change')); }
    V('salon de l’hôte : réserves de départ à 2 400', reservesDepart === 2400 && el('salonReserves').value === '2400' && el('reservesDepart').value === '2400', {reservesDepart});
  }
}
window.testerConfort = testerConfort;

// Réglages de l'hôte à travers reseau.js (boucle locale, aucun serveur) : description du salon, puis lancement.
function testerConfortEnLigne(cle){
  const verdicts = [];
  const V = (nom, ok, detail) => { verdicts.push({nom, ok:!!ok, detail:typeof detail === 'string' ? detail : JSON.stringify(detail)}); };
  const avant = {reservesDepart, chargeCollecteurs, galeriesEnLigne, salon:enLigne.salon, vue:enLigne.vue};
  const attendre = (S, ev, cond, ms) => new Promise(ok => {
    let fini = false; const fin = v => { if(!fini){ fini = true; ok(v); } };
    S.on(ev, d => { if(!cond || cond(d)) fin(d); }); setTimeout(() => fin(null), ms || 20000);
  });
  return (async () => {
    let H = null, I = null, boucleLocale = false;
    try {
      await chargerScriptReseau(); declarerTypesReseau();
      if(modeReseau !== 'echo'){ Reseau.simuler({retard:20, gigue:0, perte:0}); boucleLocale = true; }
      reservesDepart = 1800; chargeCollecteurs = 100; galeriesEnLigne = true;
      const emplacements = [{camp:'J', equipe:1, type:'humain', faction:'halden'}, {camp:'I', equipe:2, type:'humain', faction:'karsk'}];
      H = await Reseau.creerSalon({versionJeu:VERSION_FICHIERS, carte:CARTE.id, emplacements, siegeHote:0, pseudonyme:'Hôte', placesLibres:'ferme', extra:reglagesSalon()});
      I = await Reseau.rejoindre(H.code, 'Invité', {versionJeu:VERSION_FICHIERS, memoriser:false});
      const x0 = I.description() && I.description().extra;
      V('salon : l’invité lit les réglages de l’hôte dans la description, dès son arrivée', JSON.stringify(reglagesDuDebut(x0)) === JSON.stringify({galeries:true, collecte:100, reserves:1800}), x0);
      enLigne.salon = I; enLigne.vue = 'rejoindre'; rendreSalon();
      const ligne = el('salonReglagesHote'), av = el('salonAvertCollecte');
      V('salon de l’invité : réglages de l’hôte écrits, avec l’avertissement des collecteurs à 100', ligne && /1.800/.test(ligne.textContent) && /100 par voyage/.test(ligne.textContent) && /galeries de tir : oui/.test(ligne.textContent) && !!av, ligne && ligne.textContent);
      const rp = await I.pret(true);
      const pretAvant = H.listeSieges()[1].pret === true;
      const memes = H.definirExtra(reglagesSalon());
      V('salon : l’invité se dit prêt ; des réglages republiés à l’identique ne lui retirent pas son « prêt »', rp && rp.accepte === true && pretAvant && memes === true && H.listeSieges()[1].pret === true, {rp, pretAvant});
      reservesDepart = 400; chargeCollecteurs = COLLECTEUR_HABITUEL.capacite; galeriesEnLigne = false;
      const change = attendre(I, 'description', d => d && d.extra && d.extra.reserves === 400);
      V('salon : l’hôte peut changer ses réglages tant que le salon est ouvert', H.definirExtra(reglagesSalon()) === true, {});
      const d1 = await change;
      V('salon : l’invité reçoit le changement (400, collecteurs à 50, sans galeries)', d1 && JSON.stringify(reglagesDuDebut(d1.extra)) === JSON.stringify({galeries:false, collecte:50, reserves:400}), d1 && d1.extra);
      const s1 = d1 && (d1.emplacements || []).find(x => x.index === 1);
      V('salon : un réglage changé retire le « prêt » de l’invité (chez l’hôte et dans la description reçue)', H.listeSieges()[1].pret === false && !!s1 && s1.pret === false, {hote:H.listeSieges()[1].pret, recu:s1 && s1.pret});
      rendreSalon();
      V('salon de l’invité : l’avertissement disparaît à 50', el('salonReglagesHote') && /400/.test(el('salonReglagesHote').textContent) && !el('salonAvertCollecte'), el('salonReglagesHote') && el('salonReglagesHote').textContent);
      // Lancement : les données « debut » portent les réglages du moment (ici 2 000 et 100), et font foi.
      reservesDepart = 2000; chargeCollecteurs = 100; galeriesEnLigne = false;
      const publics = [{id:'J', faction:'halden', equipe:'A', couleur:COULEURS_CAMPS.J, ia:false, emplacement:0, pseudo:'Hôte'}, {id:'I', faction:'karsk', equipe:'B', couleur:COULEURS_CAMPS.I, ia:false, emplacement:1, pseudo:'Invité'}];
      const debutRecu = I.debut ? Promise.resolve(I.debut) : attendre(I, 'debut');
      const lance = H.lancer(donneesLancementSalon(publics), {forcer:true});   // les données que publie lancerPartieSalon
      V('lancement accepté', lance && lance.ok === true, lance && (lance.erreur || 'ok'));
      const debut = await debutRecu;
      V('lancement : l’invité reçoit réserves 2 000 et collecteurs à 100 dans les données de lancement', debut && debut.reserves === 2000 && debut.collecte === 100 && debut.galeries === false, debut && {reserves:debut.reserves, collecte:debut.collecte, galeries:debut.galeries});
      V('lancement : la description des camps reçue reste lisible par le jeu', !!debut && Array.isArray(campsDuDebut(debut)) && campsDuDebut(debut).length === 2, {});
      chargeCollecteurs = COLLECTEUR_HABITUEL.capacite; reservesDepart = RESERVES_DEPART_DEFAUT;   // choix propres de l'invité
      appliquerChargeCollecteurs(COLLECTEUR_HABITUEL.capacite);
      const r = appliquerReglagesInvite(debut);
      V('lancement : appliqués chez l’invité : collecteurs à 100 dans sa table, ses propres réglages intacts', UNITES.collecteur.capacite === 100 && r.reserves === 2000 && chargeCollecteurs === 50 && reservesDepart === 1000, {capacite:UNITES.collecteur.capacite, r});
      V('salon lancé : les réglages ne se changent plus', H.definirExtra({collecte:50}) === false, {});
    } catch(err){
      V('exécution de l’essai', false, 'ERREUR ' + err.message + ' | ' + String(err.stack || '').split('\n').slice(1, 3).join(' | '));
    } finally {
      try { if(I) await I.quitter(); } catch(err){}
      try { if(H) await H.fermer(); } catch(err){}
      if(boucleLocale) Reseau.simuler(null);   // la page retrouve le vrai transport
      Object.assign(enLigne, {salon:avant.salon, vue:avant.vue});
      reservesDepart = avant.reservesDepart; chargeCollecteurs = avant.chargeCollecteurs; galeriesEnLigne = avant.galeriesEnLigne;
      appliquerChargeCollecteurs(COLLECTEUR_HABITUEL.capacite);
    }
    if(cle) RESULTATS[cle] = verdicts;
    return verdicts;
  })();
}
window.testerConfortEnLigne = testerConfortEnLigne;
// =====================================================================
//  Bâtiments et retraites de l'ordinateur Difficile et Ultra (26 novembre 2026, travaux/ia-ultra/MESURES-BATIMENTS.md
//  et MESURES-RETRAITES.md). Outil de mesure seulement : les enveloppes ne font que lire l'état (aucun appel à
//  Math.random, aucune écriture dans les entités ni dans etatsIA) et sont remises en place à la fin.
//  Par camp Difficile ou Ultra et par type de bâtiment de sa faction : bâti (première mise en chantier, s), fini (s),
//  nombre de chantiers, et ce qui montre qu'il a SERVI :
//    caserne, usine, qg, dépôt : unites (commandes acceptées) ; aéroport : unites et sorties (avions qui sortent) ;
//    défenses fixes et batterie mixte : tirs ; relais (et dépôt de Karsk) : tirsAura (tirs d'unités du camp dans leur
//    aura) ; dépôt : dechargements (collecteurs qui y déchargent) ; galerie : missiles et lourds commandés,
//    missilesTires et lourdsTires ; Parasol et Zénith : munitions commandées, interceptions tentées et réussies ;
//    radar : nombre (n) et fini.
//  galerieVue : heure où un camp hostile a eu, pour la première fois, une galerie (chantier compris : ce que voit tout
//  joueur) ; c'est le point de départ du délai de la Zénith.
//  Retraites (B) : chaque unité armée au sol d'un camp Difficile ou Ultra qui passe à moins de 500 px d'un bâtiment
//  ennemi est « au contact » de ce camp ; si elle s'en éloigne ensuite à plus de 1 100 px alors que ce camp est encore
//  en vie (dans les 60 s), c'est un départ. Cause : la dernière fonction de l'ordinateur qui a changé son ordre
//  (enveloppes de majIACamp et de ses fonctions, comme mesureUltra) ; contexte relevé à ce moment : force ennemie à
//  moins de 650 px de l'unité, force amie à moins de 600 px, menace sur notre base (unités ennemies à moins de 600 px
//  de nos bâtiments) et défenseurs déjà à la base (nos unités à moins de 700 px de nos bâtiments), en valeurCombat.
//  Règle écrite (classement) :
//    « blessé » : repli d'une unité à moins de 30 % (replierBlessesUltra) ; « esquive » : zone annoncée ;
//    « harcèlement » : repli du groupe de harcèlement d'Ultra (voulu, compté à part) ;
//    « justifiée : forces supérieures » : force ennemie locale ≥ 1,5 × force amie locale (jugées sur le groupe de
//    l'unité : voir forces) ;
//    « justifiée : base menacée » : menace sur notre base ≥ 300 et ≥ défenseurs déjà à la base (quel que soit l'ordre) ;
//    sinon « sans motif », avec sa cause.
//  Un « assaut qui repart » : départs d'un même camp, du contact d'un même camp ennemi, à moins de 20 s d'écart.
//  Après la chute d'un camp (plus de bâtiment) alors qu'un autre ennemi reste : l'unité « enchaîne » si elle arrive au
//  contact d'un autre camp dans les 150 s, « rentre » si elle revient à moins de 600 px de nos bâtiments avant.
//  Ex. : mesureBatimentsIA([campU('J','halden','difficile'), campU('I','karsk','difficile')], 1500, {graine:1, galeries:true})
//  opts : graine, galeries, pas (nombre ou 'irr' + graine dans irregulier), irregulier, avant (true : jeu.js sans le lot,
//  interrupteur d'essai, voir lotAncienIA).
// =====================================================================
const FONCTIONS_ORDRES_IA = ['economieIA', 'captureIA', 'majIAAviation', 'majUltra', 'esquiverZonesUltra', 'replierBlessesUltra', 'defendreUltra',
  'degagerCollecteursUltra', 'gardesChampUltra', 'harcelerUltra', 'attaquerUltra', 'combattreUltra', 'soutenirUltra', 'riposteGalerieIA', 'pouvoirsIA',
  'pouvoirsUltra', 'tirGalerieIA', 'esquiveGalerieIA', 'esquiverRayon', 'eloignerDuVaisseauUltra'];
const NIVEAUX_MESURES = ['difficile', 'ultra'];
function mesureBatimentsIA(liste, duree, opts){
  opts = opts || {};
  duree = duree || 1500;
  const suivis = new Set(liste.filter(k => NIVEAUX_MESURES.includes(k.niveau)).map(k => k.id));
  const B = {}, galerieVue = {}, vie = {}, retenues = {};
  const fiche = (camp, type) => { const c = B[camp] || (B[camp] = {}); return c[type] || (c[type] = {bati:null, fini:null, n:0}); };
  const plus = (f, k, v) => { f[k] = (f[k] || 0) + (v == null ? 1 : v); };
  const etat = new Map();     // id d'unité -> {o, ox, oy, auteur, ctx, contact, victoire}
  const departs = [], apres = [];
  let campCourant = null, branche = null, baseCtx = null;
  const suivie = u => !u.mort && u.est === 'unite' && suivis.has(u.camp) && u.def.arme && !u.def.ouvrier && !u.def.collecteur && !u.def.aerien;
  // Forces sur place, jugées sur le groupe de l'unité (comme la retraite d'Ultra) : barycentre g de nos unités armées au
  // sol à moins de 600 px d'elle ; force amie = nos unités (et alliées) à moins de 600 px de g ; force ennemie = unités
  // et défenses ennemies à moins de 650 px de g (avions en vol exclus).
  const forces = u => {
    let gx = 0, gy = 0, n = 0;
    for(const e of ents) if(!e.mort && e.est === 'unite' && e.camp === u.camp && e.def.arme && !e.def.ouvrier && !e.def.aerien && Math.hypot(e.x - u.x, e.y - u.y) < 600){ gx += e.x; gy += e.y; n++; }
    const x = n ? gx/n : u.x, y = n ? gy/n : u.y;
    let en = 0, ami = 0;
    for(const e of ents){
      if(e.mort) continue;
      const d = Math.hypot(e.x - x, e.y - y);
      if(d > 650) continue;
      if(hostile(u.camp, e.camp) && e.camp !== 'N'){ if(!(e.def.avion && enVol(e))) en += valeurCombat(e); }
      else if(e.est === 'unite' && d <= 600 && (e.camp === u.camp || allies(u.camp, e.camp))) ami += valeurCombat(e);
    }
    return {en, ami};
  };
  const contexteBase = id => {
    if(baseCtx && baseCtx.id === id && baseCtx.t === temps) return baseCtx;
    const bats = ents.filter(e => e.camp === id && e.est === 'batiment' && !e.mort && !estExtracteur(e));
    let menace = 0, maison = 0;
    for(const e of ents){
      if(e.mort || e.est !== 'unite' || !e.def.arme || e.def.ouvrier) continue;
      if(hostile(id, e.camp) && e.camp !== 'N' && !(e.def.avion && enVol(e))){ if(bats.some(b => dist(b, e) < 600)) menace += valeurCombat(e); }
      else if(e.camp === id && !e.def.avion && bats.some(b => dist(b, e) < 700)) maison += valeurCombat(e);
    }
    return (baseCtx = {id, t:temps, menace, maison});
  };
  const detail = (nom, u, pre) => {
    const o = u.ordre;
    if(nom === 'attaquerUltra'){
      const S = etatsIA[u.camp] && etatsIA[u.camp].ultra, p1 = S && S.phase;
      if(p1 === 'retraite' && pre !== 'retraite') return 'retraite générale';
      if(pre === 'retraite') return 'retraite (marche)';
      if(u.ultra === 'diversion') return 'diversion';
      if(o && o.type === 'aller') return 'rassemblement';
      if(u.ultra === 'assaut') return 'marche';
      return 'autre';
    }
    if(nom === 'majIACamp') return branche === 'menaces' ? 'défense' : branche === 'aide' ? 'aide' : o && o.type === 'aller' ? 'rassemblement' : 'vague';
    return '';
  };
  const rattraper = (nom, pre) => {
    if(!campCourant) return;
    for(const u of ents){
      if(u.camp !== campCourant || !suivie(u)) continue;
      let s = etat.get(u.id);
      if(!s){ s = {o:u.ordre, ox:u.ordre && u.ordre.x, oy:u.ordre && u.ordre.y, auteur:'création', ctx:null, contact:null, victoire:null}; etat.set(u.id, s); continue; }
      const o = u.ordre;
      if(o === s.o && (!o || (o.x === s.ox && o.y === s.oy))) continue;
      s.o = o; s.ox = o && o.x; s.oy = o && o.y;
      if(!o) continue;   // ordre effacé : l'auteur reste celui de l'ordre précédent
      const d = detail(nom, u, pre);
      s.auteur = nom + (d ? ':' + d : '');
      if(s.contact && temps - s.contact.t < 60){ const f = forces(u), b = contexteBase(u.camp); s.ctx = {t:+temps.toFixed(1), en:Math.round(f.en), ami:Math.round(f.ami), menace:Math.round(b.menace), maison:Math.round(b.maison), pv:Math.round(100*u.pv/u.pvMax)}; }
      else s.ctx = null;
    }
  };
  const classer = (cause, ctx) => {
    if(/^replierBlessesUltra/.test(cause)) return 'blessé';
    if(/^(esquiverZonesUltra|esquiveGalerieIA|esquiverRayon|eloignerDuVaisseauUltra)/.test(cause)) return 'esquive';
    if(/^harcelerUltra/.test(cause)) return 'harcèlement';
    if(ctx && ctx.en > 0 && ctx.en >= 1.5*ctx.ami) return 'justifiée : forces supérieures';
    if(ctx && ctx.menace >= 300 && ctx.menace >= ctx.maison) return 'justifiée : base menacée';
    return 'sans motif';
  };
  // Relevé à 1 Hz (après le pas) : bâtiments finis, galeries hostiles vues, contacts, départs, suite des victoires.
  let releveT = -1;
  const relever = () => {
    if(temps - releveT < 1) return; releveT = temps;
    const batsPar = {};
    for(const e of ents) if(e.est === 'batiment' && !e.mort && !estExtracteur(e) && camps[e.camp]) (batsPar[e.camp] || (batsPar[e.camp] = [])).push(e);
    for(const id of campsEnJeu()){
      if(vie[id] == null && !enVie(id)) vie[id] = Math.round(temps);
      if(!suivis.has(id)) continue;
      for(const b of batsPar[id] || []){ const f = fiche(id, b.type); if(f.fini == null && !b.enCours) f.fini = Math.round(temps); }
      if(galerieVue[id] == null && campsEnJeu().some(c => hostile(id, c) && (batsPar[c] || []).some(estGalerie))) galerieVue[id] = Math.round(temps);
    }
    const vivants = new Set(Object.keys(batsPar));
    for(const u of ents){
      if(!suivie(u)) continue;
      const s = etat.get(u.id); if(!s) continue;
      let dmin = Infinity, campP = null;
      for(const c in batsPar){ if(!hostile(u.camp, c) || c === 'N') continue; for(const b of batsPar[c]){ const d = dist(u, b); if(d < dmin){ dmin = d; campP = c; } } }
      if(s.victoire){
        const V = s.victoire;
        if(dmin < 500 && campP !== V.camp){ apres.push({camp:u.camp, suite:'enchaîne', t:Math.round(temps - V.t)}); s.victoire = null; }
        else if(temps - V.t > 20 && (batsPar[u.camp] || []).some(b => dist(b, u) < 600) &&
                (!u.ordre || u.ordre.x == null || (batsPar[u.camp] || []).some(b => Math.hypot(b.x - u.ordre.x, b.y - u.ordre.y) < 700))){   // (de passage vers une autre cible : pas « rentre »)
          apres.push({camp:u.camp, suite:'rentre', t:Math.round(temps - V.t), auteur:s.auteur}); s.victoire = null; }
        else if(temps - V.t > 150){ apres.push({camp:u.camp, suite:'ni l’un ni l’autre', t:150}); s.victoire = null; }
      }
      // Contact compté pour les seules unités engagées dans une attaque : vague de l'ordinateur ordinaire (u.enVague),
      // assaut, diversion ou harcèlement d'Ultra (u.ultra). Un défenseur qui poursuit un intrus jusque chez lui n'est pas
      // un assaut. (Ajouté le 26 novembre 2026, après la première série : sur la grande carte, des unités de base de
      // Difficile, sans vague, étaient comptées.)
      const engagee = estUltra(u.camp) ? ['assaut', 'diversion', 'harcelement'].includes(u.ultra) : !!u.enVague;
      if(dmin < 500 && (engagee || (s.contact && s.contact.camp === campP))){ s.contact = {camp:campP, t:temps}; s.victoire = null; continue; }
      if(dmin < 500) continue;
      if(!s.contact) continue;
      const X = s.contact.camp;
      if(!vivants.has(X)){
        if(campsEnJeu().some(c => c !== X && hostile(u.camp, c) && vivants.has(c))) s.victoire = {t:temps, camp:X};
        s.contact = null; continue;
      }
      if(temps - s.contact.t > 60){ s.contact = null; continue; }
      let dX = Infinity; for(const b of batsPar[X]) dX = Math.min(dX, dist(u, b));
      if(dX > 1100){
        const o = u.ordre, dest = o && o.x != null ? o : null;
        let campDest = null;
        if(dest){ let dd = Infinity; for(const c in batsPar) for(const b of batsPar[c]){ const d = Math.hypot(b.x - dest.x, b.y - dest.y); if(d < dd){ dd = d; campDest = c; } } }
        const classe = classer(s.auteur, s.ctx);
        departs.push({t:Math.round(temps), camp:u.camp, niveau:niveauIA(u.camp), id:u.id, type:u.type, contre:X, cause:s.auteur, classe, ctx:s.ctx,
          vers:campDest === u.camp ? 'notre base' : campDest === X ? 'même camp' : campDest ? 'autre camp (' + campDest + ')' : 'aucun ordre', pv:Math.round(100*u.pv/u.pvMax)});
        s.contact = null;
      }
    }
  };
  // Enveloppes.
  const orig = {miseAJour:window.miseAJour, majIACamp:window.majIACamp, construireBatiment:window.construireBatiment, commander:window.commander, majAvion:window.majAvion,
    tirer:window.tirer, majCollecteur:window.majCollecteur, commanderMissile:window.commanderMissile, commanderMissileLourd:window.commanderMissileLourd,
    commanderMunition:window.commanderMunition, effet:window.effet};
  for(const n of FONCTIONS_ORDRES_IA) orig[n] = window[n];
  const aurasPar = {};
  const installer = () => {
    window.construireBatiment = function(camp, type){
      const b = orig.construireBatiment.apply(this, arguments);
      if(b && suivis.has(camp)){ const f = fiche(camp, type); f.n++; if(f.bati == null) f.bati = Math.round(temps); }
      return b;
    };
    window.commander = function(b){ const ok = orig.commander.apply(this, arguments); if(ok && b && suivis.has(b.camp)) plus(fiche(b.camp, b.type), 'unites'); return ok; };
    window.majAvion = function(u){ const p0 = u.phase; const r = orig.majAvion.apply(this, arguments); if(p0 === 'sol' && u.phase !== 'sol' && suivis.has(u.camp)) plus(fiche(u.camp, 'aeroport'), 'sorties'); return r; };
    window.tirer = function(u){
      if(u && suivis.has(u.camp)){
        if(u.est === 'batiment') plus(fiche(u.camp, u.type), 'tirs');
        else if(u.dansAura){
          const F = FACTIONS[camps[u.camp].faction], L = aurasPar[u.camp] || [];
          for(const b of L) if(!b.mort && dist(u, b) < F.rayonAura){ plus(fiche(u.camp, b.type), 'tirsAura'); break; }
        }
      }
      return orig.tirer.apply(this, arguments);
    };
    window.majCollecteur = function(u){
      const C = camps[u.camp], r0 = C ? C.reserves : 0;
      const r = orig.majCollecteur.apply(this, arguments);
      if(C && C.reserves > r0 && suivis.has(u.camp)){ const d = depotProche(u); if(d && d.type !== 'qg') plus(fiche(u.camp, d.type), 'dechargements'); }
      return r;
    };
    window.commanderMissile = function(b){ const ok = orig.commanderMissile.apply(this, arguments); if(ok && suivis.has(b.camp)) plus(fiche(b.camp, b.type), 'missiles'); return ok; };
    window.commanderMissileLourd = function(b){ const ok = orig.commanderMissileLourd.apply(this, arguments); if(ok && suivis.has(b.camp)) plus(fiche(b.camp, b.type), 'lourds'); return ok; };
    window.commanderMunition = function(b){ const ok = orig.commanderMunition.apply(this, arguments); if(ok && suivis.has(b.camp)) plus(fiche(b.camp, b.type), 'munitions'); return ok; };
    window.effet = function(type, p){
      if(p && suivis.has(p.camp)){
        if(type === 'missile' && p.galerie){ const g = FACTIONS[camps[p.camp].faction].galerie; plus(fiche(p.camp, g), p.lourd ? 'lourdsTires' : 'missilesTires'); }
        if(type === 'intercepteur'){ const f = fiche(p.camp, p.lourd ? 'zenith' : 'parasol'); plus(f, 'interceptions'); if(p.reussi) plus(f, 'reussies'); }
      }
      return orig.effet.apply(this, arguments);
    };
    window.miseAJour = function(){ const r = orig.miseAJour.apply(this, arguments); relever(); return r; };
    window.majIACamp = function(id){
      if(!suivis.has(id)) return orig.majIACamp.apply(this, arguments);
      campCourant = id; baseCtx = null;
      aurasPar[id] = ents.filter(e => e.camp === id && e.est === 'batiment' && !e.mort && !e.enCours && e.def.aura && e.type !== 'qg');
      // Branche de l'ordinateur ordinaire (mêmes conditions que majIACamp, en lecture) : menaces, aide à un allié, ou rien.
      if(!estUltra(id)){
        const bats = ents.filter(e => e.camp === id && e.est === 'batiment' && !e.mort && !e.def.extracteur);
        const menace = ents.some(e => hostile(id, e.camp) && !e.mort && e.est === 'unite' && !(e.def.avion && enVol(e)) && bats.some(b => dist(b, e) < 550));
        let aide = false;
        if(!menace){
          const ba = ents.filter(e => e.est === 'batiment' && !e.mort && allies(id, e.camp));
          aide = ba.length > 0 && ents.some(e => !e.mort && e.est === 'unite' && hostile(id, e.camp) && !(e.def.avion && enVol(e)) && ba.some(b => dist(b, e) < 550));
        }
        branche = menace ? 'menaces' : aide ? 'aide' : null;
        // (Troisième passe : vague au contact retenue pour une menace mineure, relevée comme le fait majIACamp, en lecture.)
        if(menace && typeof lotDifficileIA === 'function' && lotDifficileIA(id) && !alliance){
          const menaces = ents.filter(e => hostile(id, e.camp) && !e.mort && e.est === 'unite' && !(e.def.avion && enVol(e)) && bats.some(b => dist(b, e) < 550));
          const armee = ents.filter(e => e.camp === id && e.est === 'unite' && !e.mort && !e.def.ouvrier && !e.def.avion && !e.def.collecteur);
          const m = menaces.find(e => e.def.forme !== 'vaisseauMere') || menaces[0];
          if(!menaceMajeureIA(id, menaces, armee, bats) && armee.some(u => u.enVague && !u.cible && dist(u, m) < 900 && auContactIA(id, u))) retenues[id] = (retenues[id] || []).concat([Math.round(temps)]).slice(-50);
        }
      } else branche = null;
      rattraper('moteur');
      try { return orig.majIACamp.apply(this, arguments); }
      finally { rattraper('majIACamp'); campCourant = null; }
    };
    for(const n of FONCTIONS_ORDRES_IA){
      const f = orig[n]; if(typeof f !== 'function') continue;
      window[n] = function(){
        if(!campCourant) return f.apply(this, arguments);
        rattraper('majIACamp');
        const S = n === 'attaquerUltra' && etatsIA[campCourant] && etatsIA[campCourant].ultra, pre = S ? S.phase : null;
        try { return f.apply(this, arguments); }
        finally { rattraper(n, pre); }
      };
    }
  };
  let pas = opts.pas;
  if(opts.irregulier != null){ let g = opts.irregulier >>> 0 || 1; pas = () => { g = (Math.imul(g, 1103515245) + 12345) >>> 0; return 1/60 + (g/4294967296)*(1/20 - 1/60); }; }
  const avant = optionGaleries;
  optionGaleries = !!opts.galeries;
  // Partie arrêtée quand il ne reste qu'une équipe (grande carte : le camp J éliminé n'arrête pas la partie).
  const fini = () => { const eq = new Set(campsEnJeu().filter(enVie).map(equipeDe)); return eq.size <= 1; };
  // Interrupteur d'essai (opts.avant) : true, tous les camps jouent sans le lot du 26 novembre 2026 ; tableau d'ids,
  // ces camps-là seulement (miroirs nouveau contre ancien). Voir lotAncienIA dans jeu.js.
  const anciens = opts.avant === true ? liste.map(k => k.id) : Array.isArray(opts.avant) ? opts.avant : [];
  const preparer = () => { for(const id of anciens) etatIA(id).lotAncien = true; };
  let r;
  try {
    if(!opts.sansMesure) installer();   // sansMesure : partie nue (contrôle de neutralité des enveloppes)
    verifT = 0;
    const jouer = () => partieRejouable(() => partieOrdinateurs(liste, duree, {pas, sansFin:true, arret:fini, preparer}));
    r = opts.graine != null ? avecGraine(opts.graine, jouer) : jouer();
  } finally { Object.assign(window, orig); optionGaleries = avant; }
  const restants = campsEnJeu().filter(enVie);
  const res = {carte:CARTE.id, graine:opts.graine, galeries:!!opts.galeries, pas:opts.irregulier != null ? 'irr' + opts.irregulier : (opts.pas || 0.05), avant:!!opts.avant,
    duree:r.temps, erreur:r.erreur, empreinte:empreinteEtat().empreinte, restants, msParPas:r.msParPas, msMax:r.msMax, equipesRestantes:[...new Set(restants.map(equipeDe))], camps:{}, departs, apres};
  for(const k of liste){
    const c = r.camps[k.id];
    res.camps[k.id] = {niveau:k.niveau, faction:k.faction, equipe:equipeDe(k.id), vie:vie[k.id] == null ? r.temps : vie[k.id], elimine:!enVie(k.id), triche:c.inexplique + ' / ' + c.unitesSansCommande,
      reserves:c.reserves, collecte:c.collecte, depenses:c.depenses,
      // (Troisième passe : réflexions où une vague au contact n'a pas été rappelée pour une menace mineure, et si le camp a
      // été éliminé moins de 60 s après la dernière.)
      retenues:(retenues[k.id] || []).length, tombeApresRetenue:!enVie(k.id) && (retenues[k.id] || []).some(t => vie[k.id] != null && vie[k.id] - t >= 0 && vie[k.id] - t <= 60),
      galerieVue:galerieVue[k.id] == null ? null : galerieVue[k.id], batiments:B[k.id] || {}};
  }
  return res;
}
window.mesureBatimentsIA = mesureBatimentsIA;
// Bâtiments d'une faction pour le bilan : la base ordinaire, et, case cochée, galerie, Parasol, radar, Zénith.
function typesFactionIA(faction, galeries){
  const F = FACTIONS[faction], l = ['caserne', 'usine', F.special, 'depot', F.defense, 'batterie', 'aeroport'].filter((t, i, a) => t && a.indexOf(t) === i);
  return galeries ? l.concat([F.galerie, 'parasol', 'radar', 'zenith']) : l;
}
window.typesFactionIA = typesFactionIA;
// A-t-il servi ? (règle du bilan, une par type ; f : fiche de mesureBatimentsIA)
function batimentServiIA(type, f){
  if(!f || f.fini == null) return false;
  const B = BATIMENTS[type];
  if(type === 'caserne' || type === 'usine') return (f.unites || 0) > 0;
  if(type === 'aeroport') return (f.sorties || 0) > 0;
  if(type === 'relais') return (f.tirsAura || 0) > 0;
  if(type === 'depot') return (f.dechargements || 0) > 0 || (f.tirsAura || 0) > 0 || (f.unites || 0) > 0;
  if(B && B.galerie) return (f.missilesTires || 0) + (f.lourdsTires || 0) > 0;
  if(type === 'parasol' || type === 'zenith') return (f.munitions || 0) > 0;
  if(type === 'radar') return true;
  if(B && B.arme) return (f.tirs || 0) > 0;
  return true;
}
window.batimentServiIA = batimentServiIA;
// Bilan d'une série (liste de résultats de mesureBatimentsIA) : par niveau et par type, sur les camps qui ont vécu au
// moins vieMin s (900 par défaut) : bâti (n / camps), servi, médiane de la première mise en chantier ; galerie : parts
// avec tir léger, avec lourd ; Zénith : parmi les camps qui ont vu une galerie hostile assez tôt (vieMin - 300 s
// avant leur fin), délai médian galerie vue → Zénith. Puis les départs par classe et par cause.
function bilanBatimentsIA(parties, vieMin){
  vieMin = vieMin == null ? 900 : vieMin;
  const N = {};
  for(const p of parties){
    if(!p || !p.camps) continue;
    for(const [id, c] of Object.entries(p.camps)){
      if(!NIVEAUX_MESURES.includes(c.niveau)) continue;
      const cle = c.niveau + (p.galeries ? ' cochée' : ' décochée');
      const T = N[cle] || (N[cle] = {camps:0, campsLongs:0, types:{}, triche:0, zenith:{vues:0, baties:0, delais:[]}});
      T.camps++; if(c.triche !== '0 / 0') T.triche++;
      if(c.vie < vieMin) continue;
      T.campsLongs++;
      for(const t of typesFactionIA(c.faction, p.galeries)){
        const f = c.batiments[t], X = T.types[t] || (T.types[t] = {bati:0, servi:0, temps:[], camps:0, extra:{}});
        X.camps++;
        if(f && f.bati != null){ X.bati++; X.temps.push(f.bati); }
        if(batimentServiIA(t, f)) X.servi++;
        if(f) for(const k of ['unites', 'sorties', 'tirs', 'tirsAura', 'dechargements', 'missiles', 'lourds', 'missilesTires', 'lourdsTires', 'munitions', 'interceptions', 'reussies', 'n']) if(f[k]) X.extra[k] = (X.extra[k] || 0) + f[k];
      }
      if(p.galeries && c.galerieVue != null && c.galerieVue <= c.vie - 300){
        T.zenith.vues++;
        const z = c.batiments.zenith;
        if(z && z.bati != null && z.bati >= c.galerieVue - 1){ T.zenith.baties++; T.zenith.delais.push(z.bati - c.galerieVue); }
        else if(z && z.bati != null){ T.zenith.baties++; T.zenith.delais.push(0); }
      }
    }
  }
  const sortie = {};
  for(const [k, T] of Object.entries(N)){
    sortie[k] = {camps:T.camps, campsLongs:T.campsLongs, triche:T.triche, zenith:{vues:T.zenith.vues, baties:T.zenith.baties, delaiMedian:medianeSerie(T.zenith.delais)}, types:{}};
    for(const [t, X] of Object.entries(T.types)) sortie[k].types[t] = {bati:X.bati + ' / ' + X.camps, servi:X.servi + ' / ' + X.camps, mediane:medianeSerie(X.temps), extra:X.extra};
  }
  return sortie;
}
window.bilanBatimentsIA = bilanBatimentsIA;
function bilanDepartsIA(parties){
  const R = {};
  for(const p of parties){
    if(!p || !p.departs) continue;
    for(const d of p.departs){
      const T = R[d.niveau] || (R[d.niveau] = {unites:0, parClasse:{}, sansMotif:{}, assauts:{}, apres:{}});
      T.unites++; T.parClasse[d.classe] = (T.parClasse[d.classe] || 0) + 1;
      if(d.classe === 'sans motif'){ const k = d.cause + ' → ' + d.vers; T.sansMotif[k] = (T.sansMotif[k] || 0) + 1; }
    }
    // Assauts qui repartent : départs d'un même camp contre un même camp, à moins de 20 s d'écart ; classe du groupe =
    // classe la plus fréquente.
    const g = {};
    for(const d of p.departs.slice().sort((a, b) => a.t - b.t)){
      const k = d.camp + '>' + d.contre, l = g[k] || (g[k] = []);
      const dernier = l[l.length - 1];
      if(dernier && d.t - dernier.fin <= 20){ dernier.fin = d.t; dernier.l.push(d); } else l.push({debut:d.t, fin:d.t, l:[d]});
    }
    for(const l of Object.values(g)) for(const a of l){
      const n = {}; for(const d of a.l) n[d.classe] = (n[d.classe] || 0) + 1;
      const classe = Object.entries(n).sort((x, y) => y[1] - x[1])[0][0], niv = a.l[0].niveau, T = R[niv];
      const A = T.assauts[classe] || (T.assauts[classe] = {groupes:0, unites:0, exemples:[]});
      A.groupes++; A.unites += a.l.length;
      if(A.exemples.length < 6) A.exemples.push(p.carte + ' g' + p.graine + (p.galeries ? ' gal' : '') + ' ' + a.l[0].camp + '>' + a.l[0].contre + ' ' + a.debut + ' s, ' + a.l.length + ' u., ' + a.l[0].cause + ' → ' + a.l[0].vers);
    }
    for(const a of p.apres || []){
      const niv = p.camps[a.camp] && p.camps[a.camp].niveau, T = R[niv] || (R[niv] = {unites:0, parClasse:{}, sansMotif:{}, assauts:{}, apres:{}});
      T.apres[a.suite] = (T.apres[a.suite] || 0) + 1;
    }
  }
  return R;
}
window.bilanDepartsIA = bilanDepartsIA;
// Plans de série. Sur une carte à deux camps : les 8 affrontements Difficile / Ultra (DH-DK, DK-DH, UH-UK, UK-UH, UH-DK,
// UK-DH, DH-UK, DK-UH), pour chaque graine, case cochée puis décochée (grainesDecochees) ; la seconde moitié des
// graines à pas irrégulier (graine du pas = 100 + graine).
function planBatimentsIA(graines, grainesDecochees){
  const N = {D:'difficile', U:'ultra'}, F = {H:'halden', K:'karsk'};
  const aff = ['DH-DK', 'DK-DH', 'UH-UK', 'UK-UH', 'UH-DK', 'UK-DH', 'DH-UK', 'DK-UH'];
  const plan = [];
  const ajouter = (g, gal, irr) => { for(const a of aff){ const [x, y] = a.split('-'); plan.push({nom:a, liste:[campU('J', F[x[1]], N[x[0]]), campU('I', F[y[1]], N[y[0]])], graine:g, galeries:gal, irregulier:irr ? 100 + g : undefined, outil:'mesureBatimentsIA'}); } };
  graines.forEach((g, i) => ajouter(g, true, i >= graines.length/2));
  (grainesDecochees || []).forEach((g, i) => ajouter(g, false, i % 2 === 1));
  return plan;
}
window.planBatimentsIA = planBatimentsIA;
// Grande carte (8 camps) : Difficile et Ultra alternés, factions alternées ; chacun pour soi, ou « 4 contre 4 ».
function planGrandeCarteIA(graines, galeries, quatreContreQuatre){
  const ids = ['J', 'I', 'K', 'L', 'M', 'O', 'P', 'Q'];
  return graines.map((g, n) => ({nom:'huit' + (quatreContreQuatre ? ' 4c4' : ''), graine:g, galeries, irregulier:n % 2 ? 200 + g : undefined, outil:'mesureBatimentsIA',
    liste:ids.map((id, i) => ({id, faction:(i + g) % 2 ? 'karsk' : 'halden', equipe:quatreContreQuatre ? (i % 2 ? 'B' : 'A') : 'ABCDEFGH'[i], niveau:Math.floor(i/2) % 2 ? 'ultra' : 'difficile'}))}));
}
window.planGrandeCarteIA = planGrandeCarteIA;
// Miroirs « nouveau contre ancien » (26 novembre 2026, lot « tous les bâtiments ») : même niveau des deux côtés, un camp
// joue avec le lot, l'autre sans (interrupteur d'essai lotAncienIA, opts.avant = [id du camp ancien]). Pour chaque
// graine : Halden en J contre Karsk en I, puis Karsk en J contre Halden en I, et pour chacune le camp nouveau en J puis
// en I (4 parties par graine). Moitié des graines à pas irrégulier (graine du pas = 300 + graine).
function planMiroirIA(niveau, graines, galeries){
  const plan = [];
  graines.forEach((g, i) => {
    for(const fJ of ['halden', 'karsk']) for(const nouveau of ['J', 'I']){
      const fI = fJ === 'halden' ? 'karsk' : 'halden', ancien = nouveau === 'J' ? 'I' : 'J';
      plan.push({nom:'M' + niveau[0].toUpperCase() + ' ' + fJ[0].toUpperCase() + '(J)-' + fI[0].toUpperCase() + ' nouveau ' + nouveau, nouveau,
        liste:[campU('J', fJ, niveau), campU('I', fI, niveau)], graine:g, galeries, irregulier:i % 2 ? 300 + g : undefined, avant:[ancien], outil:'mesureBatimentsIA'});
    }
  });
  return plan;
}
window.planMiroirIA = planMiroirIA;
// Affrontement de deux niveaux (ex. Ultra contre Difficile, Difficile contre Normale), joué avec le lot (avant : false)
// ou sans (avant : true) pour les deux camps. 4 parties par graine (factions et côtés échangés).
function planNiveauxIA(niveauA, niveauB, graines, galeries, avant){
  const plan = [];
  graines.forEach((g, i) => {
    for(const fA of ['halden', 'karsk']) for(const coteA of ['J', 'I']){
      const fB = fA === 'halden' ? 'karsk' : 'halden';
      const liste = coteA === 'J' ? [campU('J', fA, niveauA), campU('I', fB, niveauB)] : [campU('J', fB, niveauB), campU('I', fA, niveauA)];
      plan.push({nom:niveauA[0].toUpperCase() + fA[0].toUpperCase() + '(' + coteA + ')-' + niveauB[0].toUpperCase() + (avant ? ' ancien' : ' nouveau'), coteA,
        liste, graine:g, galeries, irregulier:i % 2 ? 400 + g : undefined, avant:!!avant, outil:'mesureBatimentsIA'});
    }
  });
  return plan;
}
window.planNiveauxIA = planNiveauxIA;
// Bilan d'un miroir (parties de RESULTATS[cle].parties) : victoires du camp nouveau (nulle : un demi), par faction du
// nouveau et par case ; et paires appariées (même graine, mêmes factions aux mêmes places : nouveau en J puis en I).
function bilanMiroirIA(parties){
  const B = {parties:0, nouveau:0, nulles:0, parFaction:{}, erreurs:0, triche:0};
  for(const p of parties){
    const m = p.mesure; if(!m || m.erreur){ B.erreurs++; continue; }
    const k = p.nouveau || p.nom.slice(-1), f = m.camps[k].faction, F = B.parFaction[f] || (B.parFaction[f] = {parties:0, nouveau:0});
    for(const c of Object.values(m.camps)) if(c.triche !== '0 / 0') B.triche++;
    B.parties++; F.parties++;
    const s = m.restants.length !== 1 ? 0.5 : m.restants[0] === k ? 1 : 0;
    if(s === 0.5) B.nulles++;
    B.nouveau += s; F.nouveau += s;
  }
  B.part = B.parties ? +(B.nouveau/B.parties).toFixed(3) : null;
  return B;
}
window.bilanMiroirIA = bilanMiroirIA;
// Bilan d'un affrontement de niveaux : victoires du niveau A (nulle : un demi).
function bilanNiveauxIA(parties){
  const B = {parties:0, victoiresA:0, nulles:0, parFaction:{}, erreurs:0, triche:0, durees:[]};
  for(const p of parties){
    const m = p.mesure; if(!m || m.erreur){ B.erreurs++; continue; }
    const k = p.coteA || p.nom.match(/\((J|I)\)/)[1], f = m.camps[k].faction, F = B.parFaction[f] || (B.parFaction[f] = {parties:0, v:0});
    for(const c of Object.values(m.camps)) if(c.triche !== '0 / 0') B.triche++;
    B.parties++; F.parties++;
    const s = m.restants.length !== 1 ? 0.5 : m.restants[0] === k ? 1 : 0;
    if(s === 0.5) B.nulles++; else if(s === 1) B.durees.push(m.duree);
    B.victoiresA += s; F.v += s;
  }
  B.medianeVictoires = medianeSerie(B.durees); delete B.durees;
  return B;
}
window.bilanNiveauxIA = bilanNiveauxIA;
// Suites de mesure du lot (26 novembre 2026), carte chargée. lancerSuiteLotIA('miroirs', [1..6]) : miroirs Difficile et
// Ultra (case décochée, cochée), Ultra contre Difficile et Difficile contre Normale (avec et sans le lot, case décochée
// et cochée). lancerSuiteLotIA('batiments', [1,2,3,4], [5,6]) : série des bâtiments et des retraites, sans le lot
// (« avant ») puis avec (« apres »). Grande carte : lancerSuiteLotIA('huit').
function lancerSuiteLotIA(quoi, graines, grainesDecochees){
  const g = graines || [1, 2, 3, 4, 5, 6], S = [];
  const avant = P => P.map(p => Object.assign({}, p, {avant:true}));
  if(quoi === 'miroirs'){
    S.push(['MD0', planMiroirIA('difficile', g, false)], ['MD1', planMiroirIA('difficile', g, true)], ['MU0', planMiroirIA('ultra', g, false)], ['MU1', planMiroirIA('ultra', g, true)]);
    for(const gal of [false, true]){
      const k = gal ? '1' : '0';
      S.push(['UDn' + k, planNiveauxIA('ultra', 'difficile', g, gal, false)], ['UDa' + k, planNiveauxIA('ultra', 'difficile', g, gal, true)],
             ['DNn' + k, planNiveauxIA('difficile', 'normal', g, gal, false)], ['DNa' + k, planNiveauxIA('difficile', 'normal', g, gal, true)]);
    }
  } else if(quoi === 'batiments'){
    const P = planBatimentsIA(g, grainesDecochees || [5, 6]);
    S.push(['avant', avant(P)], ['apres', P]);
  } else if(quoi === 'huit'){
    const P = planGrandeCarteIA(graines || [1, 2, 3, 4], true).concat(planGrandeCarteIA([5], true, true), planGrandeCarteIA([6, 7], false));
    S.push(['avant', avant(P)], ['apres', P]);
  }
  for(const [k] of S) delete RESULTATS[k];
  return lancerSeriesUltra(S);
}
window.lancerSuiteLotIA = lancerSuiteLotIA;
// Lecture d'une suite : miroirs et affrontements (bilanMiroirIA, bilanNiveauxIA), ou bâtiments (comparaison avant / après,
// camps qui ont vécu au moins vie s) et départs.
function lireSuiteLotIA(vie){
  const out = [ETAT_SERIES_ULTRA];
  const fini = k => RESULTATS[k] && RESULTATS[k].etat === 'fini';
  for(const k of ['MD0', 'MD1', 'MU0', 'MU1']) if(fini(k)){ const B = bilanMiroirIA(RESULTATS[k].parties); out.push(k + ' nouveau ' + B.nouveau + ' / ' + B.parties + ' (' + B.part + ', nulles ' + B.nulles + ', triche ' + B.triche + ', erreurs ' + B.erreurs + ') ' + JSON.stringify(B.parFaction)); }
  for(const k of ['UDn0', 'UDa0', 'DNn0', 'DNa0', 'UDn1', 'UDa1', 'DNn1', 'DNa1']) if(fini(k)){ const B = bilanNiveauxIA(RESULTATS[k].parties); out.push(k + ' A gagne ' + B.victoiresA + ' / ' + B.parties + ' (nulles ' + B.nulles + ', médiane ' + B.medianeVictoires + ' s, triche ' + B.triche + ', erreurs ' + B.erreurs + ') ' + JSON.stringify(B.parFaction)); }
  if(fini('avant') && fini('apres')){
    const a = bilanBatimentsIA(RESULTATS.avant.parties.map(p => p.mesure), vie), b = bilanBatimentsIA(RESULTATS.apres.parties.map(p => p.mesure), vie);
    for(const k of Object.keys(a)){
      const bk = b[k] || {types:{}, zenith:{}};
      out.push(k + ' : camps longs ' + a[k].campsLongs + ' / ' + a[k].camps + ' → ' + bk.campsLongs + ' / ' + bk.camps + ', triche ' + a[k].triche + ' → ' + bk.triche);
      for(const t of Object.keys(a[k].types)){ const x = a[k].types[t], y = bk.types[t] || {}; out.push('  ' + t + ' : bâti ' + x.bati + ' → ' + y.bati + ', servi ' + x.servi + ' → ' + y.servi + ', médiane ' + x.mediane + ' → ' + y.mediane + ' s'); }
      out.push('  Zénith (galerie hostile vue assez tôt / Zénith bâtie) ' + a[k].zenith.vues + ' / ' + a[k].zenith.baties + ' → ' + bk.zenith.vues + ' / ' + bk.zenith.baties + ', délai médian ' + bk.zenith.delaiMedian + ' s');
    }
    for(const cle of ['avant', 'apres']){
      const D = bilanDepartsIA(RESULTATS[cle].parties.map(p => p.mesure));
      out.push(cle + ' départs : ' + JSON.stringify(Object.fromEntries(Object.entries(D).map(([n, v]) => [n, {unites:v.unites, parClasse:v.parClasse, sansMotif:v.sansMotif,
        groupes:Object.fromEntries(Object.entries(v.assauts).map(([c, A]) => [c, A.groupes + ' / ' + A.unites])), apres:v.apres}]))));
    }
    out.push('durées avant ' + RESULTATS.avant.parties.map(p => p.mesure.duree).join(','));
    out.push('durées après ' + RESULTATS.apres.parties.map(p => p.mesure.duree).join(','));
  }
  return out.join('\n');
}
window.lireSuiteLotIA = lireSuiteLotIA;

// =====================================================================
//  mesureAssauts (26 novembre 2026, recopié de la copie de mesure Front-de-Sel-mesure) : diagnostic « l'ennemi attaque puis repart » (Difficile et Ultra).
//  Outil de mesure seulement, il ne change rien au jeu (aucun tirage au hasard, aucun ordre).
//  Définitions :
//  - unité suivie : unité armée d'un ordinateur, ni ouvrier, ni collecteur, ni avion (hélicoptères compris) ;
//  - « présente » sur le camp B : à moins de opts.rayon px (500 par défaut) d'un bâtiment de B (extracteurs exclus) ;
//  - assaut A→B : au moins 3 unités présentes de A valant au moins 400 (somme des prix) ; membres : toute unité de A
//    présente pendant l'épisode ; fin : plus aucune présente depuis 20 s, ou un des deux camps éliminé ;
//  - issue : « base détruite » (B éliminé), « repli » (au moins 2 membres vivants à la fin valant au moins 30 % de la
//    valeur des membres), sinon « groupe détruit » ;
//  - sortie : une unité présente s'éloigne à plus de rayon + 250 px ; sa cause est l'auteur de son ordre en cours
//    (fonction de l'ordinateur qui l'a donné, ou « moteur ») ; « poursuite » si elle suit une cible hors de la base ;
//  - repli : demi-tour au moment où la majorité des membres vivants reçoit l'ordre qui les fait partir (médiane des
//    dates d'ordre des sorties) ; rapport des forces relevé chaque seconde (valeurCombat, à moins de 700 px du
//    barycentre des présents : unités de A ; unités armées et défenses de tous les camps hostiles à A) ;
//  - verdict : « justifié (dominé) » si défense >= 1,3 × attaque au demi-tour ; « justifié (pertes) » si les membres
//    ont perdu au moins la moitié de leur valeur avant le demi-tour ; « rappel justifié » si la cause est une défense de
//    la base et que la menace sur la base vaut au moins la moitié de l'attaque présente ; sinon « sans motif ».
//  opts : graine, pas (nombre), irregulier (graine du pas irrégulier), galeries, rayon, essai ({nom: fonction} mis en
//  place pendant la partie seulement), journal (true : lignes de journalUltra autour des replis).
// =====================================================================
const FONCTIONS_ORDRES_TOUS = ['majIACamp', 'esquiverRayon', 'economieIA', 'captureIA', 'majIAAviation', 'riposteGalerieIA', 'pouvoirsIA',
  'tirGalerieIA', 'esquiveGalerieIA', 'analyserUltra', 'majUltra', 'esquiverZonesUltra', 'eloignerDuVaisseauUltra', 'replierBlessesUltra',
  'defendreUltra', 'degagerCollecteursUltra', 'gardesChampUltra', 'harcelerUltra', 'attaquerUltra', 'combattreUltra', 'soutenirUltra', 'pouvoirsUltra'];
function mesureAssauts(liste, duree, opts){
  opts = opts || {};
  duree = duree || 1200;
  const N = opts.rayon || 500;
  const niveaux = {}, factions = {}; for(const k of liste){ niveaux[k.id] = k.niveau; factions[k.id] = k.faction; }
  const ids = liste.map(k => k.id);
  const suivie = e => !e.mort && e.est === 'unite' && niveaux[e.camp] && e.def.arme && !e.def.ouvrier && !e.def.collecteur && !e.def.avion;
  const batBase = e => !e.mort && e.est === 'batiment' && niveaux[e.camp] && !estExtracteur(e) && !e.def.extracteur;
  const etat = new Map();       // id -> {o, ox, oy, auteurO, tO, d:{B: distance}, pres:{B: bool}, campVague}
  const pile = [];
  let campCourant = null, unitesCamp = [], preO = null;
  const episodes = [], enCours = {}, sorties = [], journal = [], changementsCamp = [], rappels = [], transitions = [], departs = {}, retraites = [], paires = {};
  const ajouter = (T, k, v) => { T[k] = (T[k] || 0) + (v == null ? 1 : v); };
  const S_ = id => etatsIA[id] && etatsIA[id].ultra;
  const batProche = (x, y, camp) => { let best = null, bd = Infinity; for(const e of ents) if(batBase(e) && hostile(camp, e.camp)){ const d = Math.hypot(e.x - x, e.y - y); if(d < bd){ bd = d; best = e; } } return best; };
  // Sous-cause d'un changement d'ordre (pre : état relevé à l'entrée de la fonction).
  const detail = (nom, u, pre) => {
    const o = u.ordre, U = niveaux[u.camp] === 'ultra';
    if(nom === 'moteur') return o ? 'ordre ' + o.type : 'ordre accompli ou annulé';
    if(nom === 'majIACamp' && !U){
      if(!o) return 'ordre effacé';
      if(o.type === 'aller') return 'rassemblement';
      if(o.type === 'attaqueDeplacement'){
        const P = preO;
        if(P && P.m && o.x === P.m.x && o.y === P.m.y){
          if(u.enVague && rappels.length < 400){
            let dBase = Infinity; for(const b of ents) if(b.camp === u.camp && b.est === 'batiment' && !b.mort) dBase = Math.min(dBase, dist(u, b));
            let dEnn = Infinity; for(const b of ents) if(batBase(b) && hostile(u.camp, b.camp)) dEnn = Math.min(dEnn, dist(u, b));
            rappels.push({t:Math.round(temps), camp:u.camp, id:u.id, dMenace:Math.round(dist(u, P.m)), dBase:Math.round(dBase), dEnnemi:Math.round(dEnn), menace:P.valeurMenace, armees:P.armees, type:P.m.type});
          }
          return u.enVague ? 'menace sur sa base (vague rappelée)' : 'menace sur sa base';
        }
        if(P && P.aide && Math.hypot(P.aide.x - o.x, P.aide.y - o.y) < 90) return 'aide à un allié';
        if(u.enVague){
          const b = batProche(o.x, o.y, u.camp), c = b ? b.camp : '?', s = etat.get(u.id);
          const change = s && s.campVague && s.campVague !== c && enVie(s.campVague);
          if(s) s.campVague = c;
          if(change){ changementsCamp.push({t:Math.round(temps), camp:u.camp, id:u.id, de:s && s.campVagueAvant, vers:c}); return 'vague : changement de camp'; }
          return 'vague';
        }
        return 'attaque-déplacement (autre)';
      }
      return o.type;
    }
    if(nom === 'attaquerUltra'){
      const S = S_(u.camp), ph0 = pre && pre.phase, ph1 = S && S.phase;
      if(o && o.type === 'aller' && ph0 !== 'retraite' && ph1 === 'retraite') return 'retraite générale';
      if(ph0 === 'retraite') return 'retraite (vers le rassemblement)';
      if(!o) return 'attente (ordre effacé)';
      if(u.ultra === 'diversion') return 'diversion';
      if(o.type === 'aller') return 'rassemblement';
      if(o.type === 'attaqueDeplacement') return u.ultra === 'assaut' ? 'marche groupée' : 'autre attaque-déplacement';
      return o.type;
    }
    if(nom === 'defendreUltra'){
      const S = S_(u.camp), ph0 = pre && pre.phase, ph1 = S && S.phase;
      if((ph0 === 'assaut' || ph0 === 'diversion') && ph1 === 'regroupe') return 'assaut abandonné : base menacée';
      return S && S.menace > 0 ? 'défense de la base' : 'défense (base alliée)';
    }
    if(nom === 'harcelerUltra') return o && o.type === 'aller' && !(S_(u.camp) && S_(u.camp).harcelement) ? 'repli du harcèlement' : 'harcèlement';
    if(nom === 'replierBlessesUltra') return o ? 'repli blessé' : 'fin du repli';
    if(nom === 'combattreUltra') return o && o.type === 'aller' ? 'recul longue portée' : 'autre';
    return o ? o.type : 'ordre effacé';
  };
  const rattraper = (nom, pre) => {
    for(const u of unitesCamp){
      if(u.mort) continue;
      let s = etat.get(u.id);
      if(!s){ s = {o:u.ordre, ox:u.ordre && u.ordre.x, oy:u.ordre && u.ordre.y, auteurO:'création', tO:temps, d:{}, pres:{}}; etat.set(u.id, s); continue; }
      const o = u.ordre;
      if(o !== s.o || (o && (o.x !== s.ox || o.y !== s.oy))){
        if(s.campVague) s.campVagueAvant = s.campVague;
        const a = nom + ':' + detail(nom, u, pre);
        // Paires d'ordres de sources différentes à moins de 20 s (va-et-vient possibles, tous niveaux).
        if(a !== s.auteurO && temps - s.tO < 20 && s.auteurO !== 'création') ajouter(paires, niveaux[u.camp] + ' | ' + s.auteurO + ' → ' + a);
        s.auteurO = a; s.tO = temps; s.o = o; s.ox = o && o.x; s.oy = o && o.y;
      }
    }
  };
  const nomDe = () => { const n = pile[pile.length - 1]; return n === 'esquiverZonesUltra' && pile[pile.length - 2] === 'esquiveGalerieIA' ? 'esquiveGalerieIA' : n; };
  // Relevé chaque seconde : présences, épisodes, sorties, rapport des forces.
  let tEch = -1;
  const forceAutour = (A, x, y, r) => {
    let att = 0, def = 0;
    for(const e of ents){
      if(e.mort || Math.abs(e.x - x) > r || Math.abs(e.y - y) > r || Math.hypot(e.x - x, e.y - y) > r) continue;
      if(e.camp === A){ if(suivie(e)) att += valeurCombat(e); }
      else if(camps[e.camp] && hostile(A, e.camp) && !(e.def.avion && enVol(e))) def += valeurCombat(e);
    }
    return {att:Math.round(att), def:Math.round(def)};
  };
  const menaceSur = (A, batsA) => {
    let v = 0;
    for(const e of ents) if(!e.mort && e.est === 'unite' && camps[e.camp] && hostile(A, e.camp) && e.def.arme && !e.def.ouvrier && !(e.def.avion && enVol(e)) && batsA.some(b => dist(b, e) < 600)) v += valeurCombat(e);
    return Math.round(v);
  };
  const clore = (Ep, raison) => {
    Ep.fin = Math.round(temps); delete enCours[Ep.A + '>' + Ep.B];
    const membres = [...Ep.membres.values()];
    const total = membres.reduce((s, m) => s + m.cout, 0);
    const vivants = membres.filter(m => !m.u.mort);
    const valV = vivants.reduce((s, m) => s + m.cout, 0);
    Ep.valeur = total; Ep.n = membres.length; Ep.vivants = vivants.length;
    let role = null, rv = -1; for(const [k, v] of Object.entries(Ep.roles)) if(v > rv){ rv = v; role = k; }
    Ep.genre = role === 'harcelement' ? 'harcèlement' : role === 'garde' ? 'garde de champ' : role === 'hors vague' ? 'hors vague (défense, rassemblement)' : 'assaut';
    if(raison === 'B') Ep.issue = 'base détruite';
    else if(raison === 'A') Ep.issue = 'groupe détruit';
    else if(raison === 'finPartie') Ep.issue = 'en cours à la fin';
    else Ep.issue = vivants.length >= 2 && valV >= 0.3*total ? 'repli' : 'groupe détruit';
    if(Ep.issue !== 'repli'){ delete Ep.histo; return; }
    // Repli : sorties des membres vivants.
    const S = Ep.sorties.filter(x => !Ep.membres.get(x.id).u.mort);
    const causes = {}; for(const x of S) ajouter(causes, x.cause, x.cout);
    let cause = null, cv = -1; for(const [k, v] of Object.entries(causes)) if(v > cv){ cv = v; cause = k; }
    const dates = S.map(x => Math.min(x.tO, x.t)).sort((a, b) => a - b);
    const T = dates.length ? dates[Math.floor(dates.length/2)] : Ep.dernierPres;
    let snap = Ep.histo[0];
    for(const h of Ep.histo) if(h.t <= T + 0.5) snap = h;
    const pertesAvant = Ep.morts.filter(m => m.t <= T).reduce((s, m) => s + m.v, 0);
    const rappel = /menace sur sa base|défense de la base|assaut abandonné|aide à un allié|défense \(base alliée\)/.test(cause || '');
    let verdict;
    if(snap && snap.def >= 1.3*Math.max(1, snap.att)) verdict = 'justifié (dominé)';
    else if(pertesAvant >= 0.5*total) verdict = 'justifié (pertes)';
    else if(rappel && snap && snap.menace >= 0.5*Math.max(1, snap.att)) verdict = 'rappel justifié';
    else if(/repli blessé|recul longue portée|esquive/.test(cause || '')) verdict = 'blessés ou esquive (individuel)';
    else verdict = 'sans motif';
    Ep.repli = {T:Math.round(T), cause, causes, att:snap && snap.att, def:snap && snap.def, menace:snap && snap.menace, nPresents:snap && snap.n,
      pertesAvant, verdict, sorties:S.length};
    if(opts.journal) Ep.repli.journal = journal.filter(l => l.id === Ep.A && l.t >= T - 20 && l.t <= T + 5).map(l => enMinSec(l.t) + ' ' + l.texte).slice(-12);
    delete Ep.histo;
  };
  const echantillonner = () => {
    if(temps - tEch < 1) return; tEch = temps;
    const batsDe = {}, unitesDe = {};
    for(const e of ents){ if(batBase(e)) (batsDe[e.camp] || (batsDe[e.camp] = [])).push(e); else if(suivie(e)) (unitesDe[e.camp] || (unitesDe[e.camp] = [])).push(e); }
    for(const A of ids){
      const UA = unitesDe[A] || [];
      for(const u of UA) if(!etat.has(u.id)) etat.set(u.id, {o:u.ordre, ox:u.ordre && u.ordre.x, oy:u.ordre && u.ordre.y, auteurO:'création', tO:temps, d:{}, pres:{}});
      for(const B of ids){
        if(B === A) continue;
        const key = A + '>' + B;
        let Ep = enCours[key];
        const vivantA = camps[A] && !camps[A].elimine && batsDe[A];
        const vivantB = camps[B] && !camps[B].elimine && batsDe[B];
        if(Ep && !vivantB){ clore(Ep, 'B'); continue; }
        if(Ep && !vivantA){ clore(Ep, 'A'); continue; }
        if(!vivantA || !vivantB || !hostile(A, B)) continue;
        const pres = [];
        for(const u of UA){
          let dm = Infinity; for(const b of batsDe[B]){ const d = dist(u, b); if(d < dm) dm = d; }
          const s = etat.get(u.id); s.d[B] = dm;
          if(dm < N){ pres.push(u); s.pres[B] = true; }
          else if(s.pres[B] && dm > N + 250){
            s.pres[B] = false;
            let cause = s.auteurO;
            const c = u.cible;
            if(c && !c.mort){ let dc = Infinity; for(const b of batsDe[B]) dc = Math.min(dc, dist(c, b)); if(dc > N) cause = 'moteur:poursuite d’une cible'; }
            const x = {t:Math.round(temps), id:u.id, camp:A, B, niveau:niveaux[A], cause, tO:Math.round(s.tO), cout:u.def.cout || 0, type:u.type,
              pv:Math.round(100*u.pv/u.pvMax), dansAssaut:!!Ep && Ep.membres.has(u.id)};
            sorties.push(x);
            if(Ep && Ep.membres.has(u.id)) Ep.sorties.push(x);
          }
        }
        const val = pres.reduce((s, u) => s + (u.def.cout || 0), 0);
        if(!Ep && pres.length >= 3 && val >= 400){
          Ep = {A, B, nA:niveaux[A], nB:niveaux[B], debut:Math.round(temps), fin:null, membres:new Map(), picN:0, picV:0, pertes:0, infligees:0, morts:[], histo:[], sorties:[], dernierPres:temps, roles:{}};
          enCours[key] = Ep; episodes.push(Ep);
        }
        if(!Ep) continue;
        if(pres.length){
          Ep.dernierPres = temps;
          for(const u of pres) if(!Ep.membres.has(u.id)){
            Ep.membres.set(u.id, {u, cout:u.def.cout || 0, entre:Math.round(temps)});
            ajouter(Ep.roles, niveaux[A] === 'ultra' ? (u.ultra || 'sans rôle') : (u.enVague ? 'vague' : 'hors vague'), u.def.cout || 0);
          }
          if(pres.length > Ep.picN) Ep.picN = pres.length;
          if(val > Ep.picV) Ep.picV = val;
          const g = barycentre(pres); Ep.g = g;
          const f = forceAutour(A, g.x, g.y, 700);
          Ep.histo.push({t:temps, att:f.att, def:f.def, n:pres.length, menace:menaceSur(A, batsDe[A])});
          if(Ep.histo.length > 120) Ep.histo.shift();
        } else if(temps - Ep.dernierPres > 20) clore(Ep, 'vide');
      }
    }
  };
  // Enveloppes.
  const sauves = {};
  const noms = FONCTIONS_ORDRES_TOUS.concat(['majIA', 'tuer', 'journalUltra']);
  for(const n of noms) sauves[n] = window[n];
  const essai = opts.essai || {};
  for(const n of Object.keys(essai)) if(!(n in sauves)) sauves[n] = window[n];
  const installer = () => {
    for(const [n, f] of Object.entries(essai)) window[n] = f;
    const orig = {}; for(const n of noms) orig[n] = window[n];
    window.majIA = function(){ const r = orig.majIA.apply(this, arguments); echantillonner(); return r; };
    window.tuer = function(c, auteur){
      // (1er décembre 2026, lot règles, troisième passe : mort de règle 1, tuer(u, null, true), non comptée.)
      if(c && !c.mort && arguments[2] !== true){
        for(const Ep of Object.values(enCours)){
          const m = Ep.membres.get(c.id);
          if(m){ Ep.pertes += m.cout; Ep.morts.push({t:temps, v:m.cout}); }
          else if(auteur && auteur.camp === Ep.A && c.camp === Ep.B && Ep.g && Math.hypot(c.x - Ep.g.x, c.y - Ep.g.y) < N + 400) Ep.infligees += c.def.cout || 0;
        }
      }
      return orig.tuer.apply(this, arguments);
    };
    window.journalUltra = function(id, texte){ journal.push({t:temps, id, texte}); if(journal.length > 6000) journal.shift(); return orig.journalUltra.apply(this, arguments); };
    for(const n of FONCTIONS_ORDRES_TOUS){
      const f = orig[n]; if(typeof f !== 'function') continue;
      window[n] = function(){
        if(n === 'majIACamp'){
          const id = arguments[0];
          campCourant = id; unitesCamp = ents.filter(e => e.camp === id && suivie(e));
          rattraper('moteur');
          preO = null;
          if(niveaux[id] !== 'ultra'){
            // Relevé des menaces comme le fait majIACamp (mêmes filtres, sans tirage au hasard).
            const bats = ents.filter(e => e.camp === id && e.est === 'batiment' && !e.mort && !e.def.extracteur);
            const menaces = ents.filter(e => hostile(id, e.camp) && !e.mort && e.est === 'unite' && !(e.def.avion && enVol(e)) && bats.some(b => dist(b, e) < 550));
            const m = menaces.find(e => e.def.forme !== 'vaisseauMere') || menaces[0] || null;
            let aide = null;
            if(!menaces.length){
              const batsAllies = ents.filter(e => e.est === 'batiment' && !e.mort && allies(id, e.camp));
              if(batsAllies.length){ const menace = e => !e.mort && e.est === 'unite' && hostile(id, e.camp) && !(e.def.avion && enVol(e)) && batsAllies.some(b => dist(b, e) < 550); aide = ents.find(e => e.def.forme !== 'vaisseauMere' && menace(e)) || null; }
            }
            preO = {m, aide, menaces:menaces.length, valeurMenace:Math.round(menaces.reduce((s, e) => s + valeurCombat(e), 0)),
              armees:menaces.filter(e => e.def.arme && !e.def.ouvrier).length};
            if(m) ajouter(statsMenace, niveaux[id] + (preO.armees ? ' armée' : ' sans arme (ouvrier, collecteur...)'));
          }
          pile.push(n);
          let r; try { r = f.apply(this, arguments); } finally { pile.pop(); }
          rattraper('majIACamp');
          campCourant = null;
          return r;
        }
        if(!campCourant) return f.apply(this, arguments);
        rattraper(nomDe() || 'moteur');
        const S = S_(campCourant), pre = {phase:S && S.phase};
        // Retraite générale d'Ultra : quelle condition l'a déclenchée, et où sont passés les membres du départ.
        let diag = null;
        if(n === 'attaquerUltra' && S && S.phase === 'assaut' && S.analyse){
          const libres = arguments[4] || [], enA = libres.filter(u => u.ultra === 'assaut');
          if(enA.length){
            const c = barycentre(enA); let mien = 0, mienTotal = 0;
            for(const u of enA){ const v = valeurCombat(u); mienTotal += v; if(dist(u, c) < 600) mien += v; }
            let dBat = Infinity; for(const b of ents) if(batBase(b) && b.camp === S.campCible) dBat = Math.min(dBat, Math.hypot(b.x - c.x, b.y - c.y));
            let enRepli = 0; for(const u of ents) if(!u.mort && u.camp === campCourant && u.ultra === 'assaut' && u.ultraRepli) enRepli += valeurCombat(u);
            diag = {mien, mienTotal, ennemi:forceEnnemie(S.analyse, c.x, c.y, 650), nAssaut:enA.length, dBat:Math.round(dBat), enRepli:Math.round(enRepli)};
          }
        }
        pile.push(n);
        let r; try { r = f.apply(this, arguments); } finally { pile.pop(); }
        if(S && (n === 'attaquerUltra' || n === 'defendreUltra') && pre.phase !== S.phase){
          transitions.push({t:Math.round(temps), camp:campCourant, de:pre.phase, vers:S.phase, par:n});
          if(S.phase === 'assaut' || S.phase === 'diversion'){
            if(pre.phase === 'regroupe') departs[campCourant] = {t:temps, membres:new Map(ents.filter(e => e.camp === campCourant && !e.mort && (e.ultra === 'assaut' || e.ultra === 'diversion')).map(e => [e.id, {u:e, v:valeurCombat(e)}]))};
          }
          if(S.phase === 'retraite' && diag){
            const D = departs[campCourant], bilan = {mort:0, repli:0, retire:0, present:0, perteDegats:0};
            if(D) for(const {u, v} of D.membres.values()){
              if(u.mort) bilan.mort += v;
              else if(u.ultraRepli) bilan.repli += v;
              else if(u.ultra !== 'assaut') bilan.retire += v;
              else { bilan.present += valeurCombat(u); bilan.perteDegats += v - valeurCombat(u); }
            }
            for(const k in bilan) bilan[k] = Math.round(bilan[k]);
            retraites.push({t:Math.round(temps), camp:campCourant, mien:Math.round(diag.mien), ennemi:Math.round(diag.ennemi), mienTotal:Math.round(diag.mienTotal),
              valeurDepart:Math.round(S.valeurDepart), nAssaut:diag.nAssaut, dBat:diag.dBat, enRepli:diag.enRepli, condition:diag.mien > 0 && diag.ennemi > ULTRA.RETRAITE*diag.mien ? 'rapport local' : 'moins de 30 % du départ', bilan,
              duree:D ? Math.round(temps - D.t) : null});
          }
        }
        rattraper(nomDe() === 'esquiveGalerieIA' ? 'esquiveGalerieIA' : n, pre);
        return r;
      };
    }
  };
  const statsMenace = {};
  let pas = opts.pas || 1/30;
  if(opts.irregulier != null){ let g = opts.irregulier >>> 0 || 1; pas = () => { g = (Math.imul(g, 1103515245) + 12345) >>> 0; return 1/60 + (g/4294967296)*(1/20 - 1/60); }; }
  const avant = optionGaleries;
  optionGaleries = !!opts.galeries;
  let r;
  try {
    installer();
    verifT = 0;
    // (Recopié dans le dépôt le 26 novembre 2026 : opts.avant, interrupteur d'essai du lot, comme mesureBatimentsIA :
    // true, tous les camps sans le lot ; tableau d'ids, ces camps-là seulement.)
    const anciens = opts.avant === true ? liste.map(k => k.id) : Array.isArray(opts.avant) ? opts.avant : [];
    const jouer = () => partieRejouable(() => partieOrdinateurs(liste, duree, {pas, sansFin:!!opts.sansFin, preparer:() => { for(const id of anciens) etatIA(id).lotAncien = true; }}));
    r = opts.graine != null ? avecGraine(opts.graine, jouer) : jouer();
  } finally { Object.assign(window, sauves); optionGaleries = avant; }
  for(const Ep of Object.values(enCours)) clore(Ep, camps[Ep.B] && camps[Ep.B].elimine ? 'B' : 'finPartie');
  const gagnants = vainqueurSerie(r);
  const parCamp = {}; for(const k of liste) parCamp[k.id] = k.niveau + ' ' + k.faction;
  return {carte:CARTE.id, galeries:!!opts.galeries, graine:opts.graine, pas:opts.irregulier != null ? 'irrégulier ' + opts.irregulier : +(opts.pas || 1/30).toFixed(4),
    camps:parCamp, vainqueur:gagnants ? gagnants.split('+').map(id => id + ' ' + parCamp[id]).join(' + ') : 'aucun (non terminée)', duree:r.temps, erreur:r.erreur,
    episodes:episodes.map(Ep => { const o = Object.assign({}, Ep); delete o.membres; delete o.sorties; delete o.morts; delete o.g; delete o.dernierPres; return o; }),
    sorties, changementsCamp, statsMenace, rappels, transitions, retraites, paires};
}
window.mesureAssauts = mesureAssauts;
// Résumé d'une liste de résultats : assauts, issues et replis par niveau de l'attaquant ; sorties par cause.
function resumeAssauts(R){
  const T = {}, S = {}, replis = [];
  const aj = (O, k, v) => { O[k] = (O[k] || 0) + (v == null ? 1 : v); };
  for(const r of R){
    for(const E of r.episodes){
      const t = T[E.nA + ' / ' + E.genre] || (T[E.nA + ' / ' + E.genre] = {assauts:0});
      t.assauts++; aj(t, E.issue);
      if(E.repli){ aj(t, 'repli ' + E.repli.verdict); replis.push(Object.assign({carte:r.carte, graine:r.graine, galeries:r.galeries, pas:r.pas, A:E.A, B:E.B, nA:E.nA, nB:E.nB, debut:E.debut, fin:E.fin, n:E.n, valeur:E.valeur, genre:E.genre, pertes:E.pertes, infligees:E.infligees}, E.repli)); }
    }
    for(const x of r.sorties){ const s = S[x.niveau] || (S[x.niveau] = {}); aj(s, (x.dansAssaut ? '[assaut] ' : '[hors assaut] ') + x.cause); }
  }
  const ret = {}, rap = {n:0, mineures:0};
  for(const r of R){
    for(const x of r.retraites || []) aj(ret, x.condition + (x.mien >= x.ennemi ? ' (localement supérieur)' : ''));
    for(const x of r.rappels || []){ rap.n++; if(x.menace < 300) rap.mineures++; }
  }
  return {parNiveau:T, sortiesParCause:S, replis, retraitesUltra:ret, rappelsVague:rap};
}
window.resumeAssauts = resumeAssauts;
// Essais de correction (diagnostic du 26 novembre 2026) : copie d'une fonction de jeu.js avec des remplacements de
// texte, pour la passer à mesureAssauts (opts.essai), sans toucher à jeu.js. essaiParCamp : seuls les camps listés
// prennent la nouvelle version (parties en miroir nouveau contre ancien).
function fonctionModifiee(nom, remplacements){
  let src = window[nom].toString();
  for(const [a, b] of remplacements){ if(!src.includes(a)) throw new Error('texte introuvable dans ' + nom + ' : ' + a); src = src.replace(a, b); }
  return (0, eval)('(' + src + ')');
}
function essaiParCamp(nom, nouvelle, campsNouveaux){
  const ancienne = window[nom];
  return function(id){ return (campsNouveaux.includes(id) ? nouvelle : ancienne).apply(this, arguments); };
}
window.fonctionModifiee = fonctionModifiee; window.essaiParCamp = essaiParCamp;
// Seconde passe du lot (26 novembre 2026) : séries de mesureAssauts, avant (lot retiré par l'interrupteur) et après, sur
// la carte chargée. Ultra contre Difficile (4 dispositions) et Ultra contre Ultra (2), graines données, case décochée
// puis cochée ; pas fixe 1/30 s (celui de mesureAssauts). Grande carte : planGrandeCarteIA, partie continuée (sansFin).
function planReplisIA(graines){
  const plan = [];
  for(const gal of [false, true]) for(const g of graines){
    for(const fU of ['halden', 'karsk']) for(const cote of ['J', 'I']){
      const fD = fU === 'halden' ? 'karsk' : 'halden';
      plan.push({nom:'U' + fU[0].toUpperCase() + '(' + cote + ')-D', liste:cote === 'J' ? [campU('J', fU, 'ultra'), campU('I', fD, 'difficile')] : [campU('J', fD, 'difficile'), campU('I', fU, 'ultra')], graine:g, galeries:gal, outil:'mesureAssautsSerie'});
    }
    for(const fJ of ['halden', 'karsk']) plan.push({nom:'UU ' + fJ[0].toUpperCase() + '(J)', liste:[campU('J', fJ, 'ultra'), campU('I', fJ === 'halden' ? 'karsk' : 'halden', 'ultra')], graine:g, galeries:gal, outil:'mesureAssautsSerie'});
  }
  return plan;
}
window.planReplisIA = planReplisIA;
// mesureAssauts sous la forme attendue par avancerSerieUltra (p.outil) ; partie continuée à 8 camps.
function mesureAssautsSerie(liste, duree, opts){
  return mesureAssauts(liste, Math.min(duree || 1200, 1200), {graine:opts.graine, galeries:opts.galeries, irregulier:opts.irregulier, avant:opts.avant, sansFin:liste.length > 4});
}
window.mesureAssautsSerie = mesureAssautsSerie;
// Lecture : assauts d'Ultra, replis par verdict, replis sans motif par cause (au sens de mesureAssauts).
function lireReplisIA(cle){
  const P = RESULTATS[cle].parties.map(p => p.mesure).filter(m => m && m.episodes);
  const R = resumeAssauts(P);
  const sm = {}, parVerdict = {};
  for(const x of R.replis) if(x.nA === 'ultra'){ parVerdict[x.genre + ' / ' + x.verdict] = (parVerdict[x.genre + ' / ' + x.verdict] || 0) + 1; if(x.verdict === 'sans motif'){ const k = x.genre + ' / ' + x.cause; sm[k] = (sm[k] || 0) + 1; } }
  const erreurs = RESULTATS[cle].parties.filter(p => p.mesure && p.mesure.erreur).length;
  // Va-et-vient défense ↔ recul (cause 4 du diagnostic) : paires d'ordres à moins de 20 s.
  const paires = {}; for(const m of P) for(const [k, v] of Object.entries(m.paires || {})) if(/^ultra \| /.test(k) && /defendreUltra/.test(k) && /combattreUltra/.test(k)) paires[k] = (paires[k] || 0) + v;
  return JSON.stringify({parties:P.length, erreurs, assautsUltra:R.parNiveau['ultra / assaut'], harcelement:R.parNiveau['ultra / harcèlement'], parVerdict, sansMotif:sm, retraitesUltra:R.retraitesUltra, paires});
}
window.lireReplisIA = lireReplisIA;

// ---------------------------------------------------------------------
//  Sauvegarde des parties (2 décembre 2026, version 56) : sauvegarde.js
// ---------------------------------------------------------------------
// Principe des essais : une partie d'ordinateurs à hasard suivi (même générateur qu'avecGraine, mais dont l'état
// se lit et se repose) est jouée jusqu'à T1, sauvegardée (en passant par le texte JSON), puis continuée jusqu'à T2 :
// c'est la référence. Ensuite une AUTRE partie est jouée dans la page (pour salir tout ce qui traîne), la sauvegarde
// est relue, le hasard reposé à sa valeur de T1, et la partie reprise est jouée jusqu'à T2. Exigé : même état juste
// après la relecture (photoEtat et sauvegarde refaite, octet pour octet), même empreinte, même photo et même
// sauvegarde complète à T2. Une différence dans un seul champ de l'état, où qu'il soit, fait échouer l'essai.
function hasardSuivi(graine){
  const H = {s:graine, r0:Math.random};
  Math.random = () => { H.s = (H.s*1103515245 + 12345) % 2147483648; return H.s/2147483648; };
  H.fin = () => { Math.random = H.r0; };
  return H;
}
// o : {nom, liste [{id, faction, equipe, niveau}], graine, t1, t2, galeries (pose une galerie et sa défense par camp),
//  irregulier (pas tirés entre 1/120 et 1/12 s), attendreEvenement (T1 repoussé jusqu'à ce qu'un événement différé
//  soit en attente : missile en vol, frappe, interception), preparer}.
function essaiRepriseSauvegarde(o){
  window.enregistrerVictoire = () => {};
  const avantGal = optionGaleries;
  const lancer = liste => {
    reinitialiserPartie(); prochainId = 1;
    demarrer(liste[0].faction, liste.map(k => ({id:k.id, faction:k.faction, equipe:k.equipe, ia:k.id !== 'J', niveau:k.id !== 'J' ? k.niveau : undefined})));
    confierAOrdinateur('J', liste[0].niveau);
  };
  const poser = () => { for(const id of campsEnJeu()){
    const F = faction(id), q = ents.find(e => e.camp === id && e.type === 'qg' && !e.mort);
    for(const t of [F.galerie, 'parasol', 'radar']){
      const p = t && BATIMENTS[t] && q && trouverEmplacement(t, q); if(!p) continue;
      const b = creerBatiment(t, id, p.c, p.r, true);
      if(b.gal) b.gal.stock = b.def.galerie.lanceurs;
      if(b.para) b.para.stock = 2;
    }
  } };
  const H = hasardSuivi(o.graine);
  const P = {s:(o.graine*7919) >>> 0 || 1};
  const pas = () => { if(!o.irregulier) return 0.05; P.s = (P.s*1103515245 + 12345) % 2147483648; return 1/120 + (1/12 - 1/120)*P.s/2147483648; };
  const avancer = (t, arret) => { let n = 0; while(temps < t - 1e-9 && !partieFinie && n++ < 2e6){ miseAJour(pas()); if(arret && arret()) break; } };
  const etatTexte = () => JSON.stringify(Sauvegarde.capturer('essai').etat);
  const R = {nom:o.nom, graine:o.graine};
  try {
    optionGaleries = !!o.galeries;
    lancer(o.liste); if(o.galeries) poser(); if(o.preparer) o.preparer();
    avancer(o.t1);
    // tirer : chaque galerie reçoit l'ordre de tir sur le QG d'un adversaire (l'ordinateur visé répond seul à la
    // proposition d'interception) ; la sauvegarde est prise pendant le vol.
    if(o.tirer) for(const b of ents.filter(e => e.gal && !e.mort && !e.enCours)){
      const q = ents.find(e => e.type === 'qg' && !e.mort && hostile(b.camp, e.camp));
      if(q) ouvrirGalerie(b, q.x, q.y);
    }
    if(o.attendreEvenement){
      const voulu = typeof o.attendreEvenement === 'string' ? o.attendreEvenement : null;
      const vu = ev => !voulu || (voulu === 'missile' ? /^(rencontre|impactGalerie)/.test(ev.nom) : voulu === 'pouvoir' ? ['frappe', 'essaim', 'marteau'].includes(ev.nom) : ev.nom === voulu);
      avancer(o.t2 - 20, () => evenements.some(vu));
      R.evenementsNoms = [...new Set(evenements.map(ev => ev.nom))].join(', ');
      if(!evenements.some(vu)) throw new Error('aucun événement différé' + (voulu ? ' « ' + voulu + ' »' : '') + ' avant ' + (o.t2 - 20) + ' s : scénario à revoir');
    }
    R.t1 = +temps.toFixed(2); R.evenementsT1 = evenements.length; R.projectilesT1 = projectiles.length; R.effetsT1 = effets.length; R.entitesT1 = ents.length;
    const c0 = performance.now(), sv0 = Sauvegarde.capturer('essai'), texte = JSON.stringify(sv0);
    R.msEcriture = Math.round(performance.now() - c0); R.taille = texte.length;
    const s1 = H.s, p1 = P.s, photo1 = photoEtat(), etat1 = JSON.stringify(sv0.etat);
    avancer(o.t2);
    R.t2 = +temps.toFixed(2); R.fini = partieFinie;
    const ref = empreinteEtat().empreinte, photoRef = photoEtat(), etatRef = etatTexte();
    // Autre partie, pour salir la page.
    H.s = 424242;
    lancer([{id:'J', faction:'karsk', equipe:'A', niveau:'normal'}, {id:'I', faction:'halden', equipe:'B', niveau:'facile'}]);
    avancer(45);
    reinitialiserPartie();
    const l0 = performance.now();
    Sauvegarde.restaurer(JSON.parse(texte)); enJeu = true;
    R.msLecture = Math.round(performance.now() - l0);
    R.memePhotoApresLecture = photoEtat() === photo1;
    R.memeEtatApresLecture = etatTexte() === etat1;
    H.s = s1; P.s = p1;
    avancer(o.t2);
    R.reference = ref; R.reprise = empreinteEtat().empreinte;
    R.memeEmpreinte = R.reprise === ref;
    R.memePhotoFin = photoEtat() === photoRef;
    R.memeEtatFin = etatTexte() === etatRef;
    R.ok = R.memePhotoApresLecture && R.memeEtatApresLecture && R.memeEmpreinte && R.memePhotoFin && R.memeEtatFin;
  } catch(e){ R.erreur = e.message + ' | ' + String(e.stack || '').split('\n').slice(1, 3).join(' | '); R.ok = false; }
  finally { H.fin(); optionGaleries = avantGal; }
  return R;
}
window.essaiRepriseSauvegarde = essaiRepriseSauvegarde;
// Scénarios selon la carte de la page (2 camps partout ; 4 et 8 camps selon les emplacements).
function scenariosSauvegarde(){
  const n = emplacementsCarte(CARTE).length, c = (id, f, e, niv) => ({id, faction:f, equipe:e, niveau:niv});
  const duel = [c('J', 'halden', 'A', 'difficile'), c('I', 'karsk', 'B', 'difficile')];
  const S = [
    {nom:'duel Difficile', liste:duel, graine:7, t1:240, t2:420},
    // (3 décembre 2026, collecteurs : t1 et t2 valaient 300 et 480. Depuis que les collecteurs ne se gênent plus, Ultra bat
    // Normale avant 480 s sur les sept graines essayées (11 à 17 : fin entre 340 et 445 s), et une partie finie ne se
    // sauvegarde pas. Même durée rejouée, 180 s, mais plus tôt.)
    {nom:'duel Ultra contre Normale, pas irréguliers', liste:[c('J', 'karsk', 'A', 'ultra'), c('I', 'halden', 'B', 'normal')], graine:11, t1:150, t2:330, irregulier:true},
    {nom:'missile de galerie en vol', liste:duel, graine:3, t1:5, t2:200, galeries:true, attendreEvenement:'missile'},
    {nom:'missile de galerie en vol, pas irréguliers', liste:[c('J', 'karsk', 'A', 'difficile'), c('I', 'halden', 'B', 'ultra')], graine:5, t1:5, t2:200, galeries:true, attendreEvenement:'missile', irregulier:true},
    {nom:'pouvoir en cours (frappe, essaim ou marteau)', liste:[c('J', 'halden', 'A', 'ultra'), c('I', 'karsk', 'B', 'ultra')], graine:9, t1:200, t2:900, attendreEvenement:'pouvoir'},
  ];
  if(n >= 4) S.push({nom:'quatre camps, deux équipes', liste:[c('J', 'halden', 'A', 'difficile'), c('I', 'karsk', 'B', 'ultra'), c('K', 'karsk', 'A', 'normal'), c('L', 'halden', 'B', 'difficile')], graine:13, t1:360, t2:540, galeries:true});
  if(n >= 8) S.push({nom:'huit camps, chacun pour soi', liste:CAMPS_JOUEURS.map((id, i) => c(id, i % 2 ? 'karsk' : 'halden', EQUIPES_SOLO[i], ['difficile', 'ultra', 'normal'][i % 3])), graine:17, t1:420, t2:560, galeries:true});
  return S;
}
// Codec seul : liens partagés, cycle, nombres spéciaux, Map, Set, tableau typé, objet des tables du jeu, ancre.
function essaiCodecSauvegarde(){
  const a = {n:1}, b = {a, soi:null}; b.soi = b;
  const ancre = {ancre:true};
  const racine = {a, b, liste:[a, a, b], inf:Infinity, moins:-Infinity, nan:NaN, zero:-0, indef:undefined, nul:null, texte:'é"\\\n', vrai:true,
    m:new Map([[1, a], ['k', [1, 2]]]), s:new Set([a, 3]), g:new Uint8Array([0, 3, 255]), def:UNITES.collecteur, arme:BATIMENTS.qg, anc:ancre, vide:{}, tvide:[]};
  const table = JSON.parse(JSON.stringify(Sauvegarde.coder(racine, Sauvegarde.tableStatiques(), new Map([[ancre, 0]]))));
  const r = Sauvegarde.decoder(table, Sauvegarde.resoudreStatique, [ancre]);
  const V = [];
  const v = (nom, ok) => V.push({nom, ok:!!ok});
  v('objet partagé recréé une seule fois', r.a === r.b.a && r.liste[0] === r.a && r.liste[1] === r.a && r.a !== a && r.a.n === 1);
  v('cycle conservé', r.b.soi === r.b && r.liste[2] === r.b);
  v('Infinity, -Infinity, NaN, -0, undefined, null', r.inf === Infinity && r.moins === -Infinity && Number.isNaN(r.nan) && Object.is(r.zero, -0) && r.indef === undefined && 'indef' in r && r.nul === null);
  v('texte et booléen', r.texte === 'é"\\\n' && r.vrai === true);
  v('Map et Set, liens compris', r.m instanceof Map && r.m.get(1) === r.a && r.m.get('k')[1] === 2 && r.s instanceof Set && r.s.has(r.a) && r.s.has(3) && r.s.size === 2);
  v('tableau typé', r.g instanceof Uint8Array && r.g.length === 3 && r.g[2] === 255);
  v('objets des tables du jeu désignés, pas recopiés', r.def === UNITES.collecteur && r.arme === BATIMENTS.qg);
  v('ancre rendue telle quelle', r.anc === ancre);
  v('objet et tableau vides', Object.keys(r.vide).length === 0 && Array.isArray(r.tvide) && r.tvide.length === 0);
  v('ordre des champs conservé', Object.keys(r).join() === Object.keys(racine).join());
  let refus = 0;
  for(const mauvais of [{f(){}}, {d:new Date()}, {$x:1}]) try { Sauvegarde.coder(mauvais); } catch(e){ refus++; }
  v('fonction, objet de classe et champ réservé refusés à l’écriture', refus === 3);
  let refusL = 0;
  for(const t of [[], [{$:5}], [{x:{$c:['UNITES', 'inconnue']}}], [{x:{$c:['constructor']}}], [{x:{$a:3}}], [{x:{$f:'1e999'}}], 'x'])
    try { Sauvegarde.decoder(t, Sauvegarde.resoudreStatique, []); } catch(e){ refusL++; }
  v('tables abîmées refusées à la lecture', refusL === 7);
  const pollue = Sauvegarde.decoder(JSON.parse('[{"__proto__":{"pollue":true},"x":1}]'), Sauvegarde.resoudreStatique, []);
  v('champ __proto__ ignoré', pollue.x === 1 && pollue.pollue === undefined && ({}).pollue === undefined);
  return V;
}
// Refus : sauvegarde d'une autre version, d'une autre carte, abîmée ; la partie en cours ne doit pas bouger.
function essaiRefusSauvegarde(){
  const V = [], v = (nom, ok, d) => V.push({nom, ok:!!ok, d});
  const H = hasardSuivi(21);
  try {
    reinitialiserPartie(); prochainId = 1;
    demarrer('halden', [{id:'J', faction:'halden', equipe:'A'}, {id:'I', faction:'karsk', equipe:'B', ia:true, niveau:'normal'}]);
    for(let k = 0; k < 600; k++) miseAJour(0.05);
    const sv = JSON.parse(JSON.stringify(Sauvegarde.capturer('refus')));
    for(let k = 0; k < 200; k++) miseAJour(0.05);
    const photo = photoEtat();
    const essayer = (nom, modif, attendu) => {
      const x = JSON.parse(JSON.stringify(sv)); modif(x);
      let msg = null; try { Sauvegarde.restaurer(x); } catch(e){ msg = e.message; }
      v(nom, msg !== null && attendu.test(msg) && photoEtat() === photo, msg);
    };
    essayer('autre version refusée', x => { x.version = 'ancienne'; }, /autre version/);
    essayer('autre format refusé', x => { x.format = 99; }, /autre version/);
    essayer('autre jeu refusé', x => { x.jeu = 'autre'; }, /pas une sauvegarde/);
    essayer('carte inconnue refusée', x => { x.meta.carte = 'nullePart'; }, /Carte inconnue/);
    const autre = Object.keys(CARTES).find(k => k !== CARTE.id);
    essayer('autre carte refusée', x => { x.meta.carte = autre; }, /n’est pas chargée/);
    essayer('table tronquée refusée', x => { x.etat.length = Math.floor(x.etat.length/2); }, /illisible/);
    essayer('type d’unité inconnu refusé', x => { const voir = o => { if(!o || typeof o !== 'object') return null; if(o.est === 'unite') return o; for(const k of Object.keys(o)){ const r = voir(o[k]); if(r) return r; } return null; }; voir(x.etat).type = 'inexistante'; }, /illisible/);
    essayer('événement différé inconnu refusé', x => { const r = x.etat[0]; const ev = Array.isArray(r.evenements) ? r.evenements : x.etat[r.evenements.$]; ev.push({t:1, nom:'constructor', args:[]}); }, /illisible/);
    // (Relecture du 2 décembre 2026.) Un fichier ne peut pas inventer un camp : son nom finirait dans le panneau.
    essayer('camp inventé refusé', x => { const r = x.etat[0]; const C = r.camps && r.camps.$ != null ? x.etat[r.camps.$] : r.camps; C['<img src=x onerror=alert(1)>'] = {id:'<img src=x onerror=alert(1)>', faction:'halden', reserves:0, points:0, recharges:{}, couleur:'#fff'}; }, /illisible \(camp inconnu\)/);
    { const campsDeTable = x => { const r = x.etat[0]; return r.camps && r.camps.$ != null ? x.etat[r.camps.$] : r.camps; };
      const campI = x => { const C = campsDeTable(x); return C.I && C.I.$ != null ? x.etat[C.I.$] : C.I; };
      essayer('équipe inventée refusée', x => { campI(x).equipe = '<b>Z</b>'; }, /illisible \(camp illisible\)/);
      essayer('faction non jouable refusée pour un camp de joueur', x => { campI(x).faction = 'neutre'; }, /illisible \(camp illisible\)/); }
    // Empêchements d'écriture.
    const motifs = {};
    partieFinie = true; motifs.finie = Sauvegarde.empechement(); partieFinie = false;
    surprise.demandee = true; motifs.surprises = Sauvegarde.empechement(); surprise.demandee = false;
    planifier(1, () => {}); motifs.fonction = Sauvegarde.empechement(); evenements.pop();
    enJeu = false; motifs.horsJeu = Sauvegarde.empechement(); enJeu = true;
    v('écriture refusée : partie finie, mode Surprises, fonction en attente, hors partie', /terminée/.test(motifs.finie) && /Surprises/.test(motifs.surprises) && /réessayez/.test(motifs.fonction) && /Aucune partie/.test(motifs.horsJeu) && Sauvegarde.empechement() === null, motifs);
    // Reprise par un autre camp, et camp d'un absent confié à l'ordinateur.
    Sauvegarde.restaurer(JSON.parse(JSON.stringify(sv)), {campLocal:'I'}); enJeu = true;
    v('reprise avec un autre camp local', campLocal() === 'I' && Math.abs(temps - 30) < 1e-6 && selection.length === 0);
    // Difficulté qui n'en est pas une (« constructor » existe sur tout objet) : ignorée, la difficulté ne change pas.
    { const d0 = difficulte, x = JSON.parse(JSON.stringify(sv)); x.meta.difficulte = 'constructor'; Sauvegarde.restaurer(x); enJeu = true;
      v('difficulté inconnue ignorée', difficulte === d0 && Object.prototype.hasOwnProperty.call(DIFFICULTES, difficulte), difficulte); }
  } catch(e){ v('essai sans erreur', false, e.message); }
  finally { H.fin(); }
  return V;
}
function testerSauvegarde(quoi){
  const V = [];
  if(!quoi || quoi === 'codec') for(const x of essaiCodecSauvegarde()) V.push({nom:'codec : ' + x.nom, ok:x.ok});
  if(!quoi || quoi === 'refus') for(const x of essaiRefusSauvegarde()) V.push({nom:'refus : ' + x.nom, ok:x.ok, d:x.ok ? undefined : x.d});
  const parties = [];
  if(!quoi || quoi === 'parties') for(const s of scenariosSauvegarde()){
    const r = essaiRepriseSauvegarde(s); parties.push(r);
    V.push({nom:'reprise identique : ' + s.nom, ok:r.ok, d:r.ok ? undefined : r});
  }
  const echecs = V.filter(x => !x.ok);
  return {carte:CARTE.id, verdicts:V.length, reussis:V.length - echecs.length, echecs, parties};
}
window.testerSauvegarde = testerSauvegarde;

// ---------------------------------------------------------------------
//  Sauvegarde en ligne (2 décembre 2026) : page ?echo&perte=0&verif (ou &carte=couronneVarenne&camps=8)
//    window.RES = null; testerSauvegardeEnLigne('sl').then(r => window.RES = r)   → aussi dans RESULTATS.sl
//  Le mode ?echo fait tourner un hôte (qui simule) et un invité (camp I) dans la page, reliés par de vrais salons
//  de reseau.js sur la boucle locale. Étapes :
//    1. la partie tourne ; l'hôte sauvegarde (écriture permise à l'hôte, refusée à l'invité) ;
//    2. la partie continue quelques secondes, puis les deux salons sont fermés (comme si chacun quittait) ;
//    3. l'hôte reprend la sauvegarde : nouveau monde d'hôte posé depuis la sauvegarde (le même chemin que
//       demarrerHote), nouveaux salons, l'invité repart d'un monde vide ; exigé : état de l'hôte identique à la
//       sauvegarde avant le premier pas ;
//    4. l'invité doit recevoir la partie reprise : même heure de jeu, mêmes entités (mêmes numéros, types et camps)
//       que l'hôte, mêmes réserves ; puis un ordre de l'invité est exécuté par l'hôte et la partie avance.
// ---------------------------------------------------------------------
async function testerSauvegardeEnLigne(cle){
  const V = [], verdict = (nom, ok, detail) => V.push({nom, ok:!!ok, detail:ok ? undefined : detail});
  const finir = () => { const res = {verdicts:V, reussis:V.filter(v => v.ok).length + ' / ' + V.length}; if(cle) RESULTATS[cle] = res; return res; };
  if(modeReseau !== 'echo' || !echo.pret || !mondes){ verdict('page ?echo&perte=0&verif prête', false, {modeReseau, pret:echo.pret}); return finir(); }
  if(cle) RESULTATS[cle] = 'en cours';
  const attendre = (cond, maxS) => new Promise(ok => { const t0 = performance.now(); const voir = () => { let v = false; try { v = cond(); } catch(e){} if(v) ok(true); else if(performance.now() - t0 > maxS*1000) ok(false); else setTimeout(voir, 100); }; voir(); });
  const dansH = fn => dansMonde(mondes.hote, fn);
  const sansVue = etat => { const t = JSON.parse(JSON.stringify(etat)); t[0].vue = null; return JSON.stringify(t); };
  // Le volet d'essai ne dessine pas toujours (pas d'image, donc pas de boucle) : comme les autres essais en ligne,
  // celui-ci avance lui-même les deux mondes, à l'horloge réelle, par pas de 0,05 s.
  let pilote = true, pasFaits = 0; const debutP = performance.now(), erreursPas = [];
  echo.piloteExterne = true;
  const arretPilote = Reseau.minuteur(50, () => {
    const du = Math.min(4, Math.floor((performance.now() - debutP)/50) - pasFaits); pasFaits += Math.max(0, du);
    if(!pilote || !echo.pret || !mondes) return;
    try { for(let k = 0; k < du; k++) pasEcho(0.05); } catch(e){ if(erreursPas.length < 3) erreursPas.push(e.message + ' | ' + String(e.stack || '').split('\n').slice(1, 3).join(' | ')); }
  });
  try {
    // 1. Sauvegarde par l'hôte.
    verdict('la partie d’essai avance (8 s de jeu)', await attendre(() => dansH(() => temps) > 8, 60));
    verdict('écriture refusée chez l’invité', /seul l’hôte/.test(String(Sauvegarde.empechement())), Sauvegarde.empechement());
    const motifH = dansH(() => Sauvegarde.empechement());
    verdict('écriture permise chez l’hôte', motifH === null, motifH);
    const sv = JSON.parse(JSON.stringify(dansH(() => Sauvegarde.capturer('essai en ligne'))));
    const T1 = sv.meta.temps, entsT1 = dansH(() => ents.length);
    verdict('résumé : partie en ligne, camps de la partie', sv.meta.enLigne === true && sv.meta.camps.length === dansH(() => campsEnJeu().length) && sv.meta.camps.find(c => c.id === 'I').ia === false, sv.meta);
    // 2. La partie continue, puis tout le monde quitte.
    await attendre(() => dansH(() => temps) > T1 + 6, 60);
    pilote = false; echo.pret = false;
    try { await echo.salonInvite.quitter(); } catch(e){}
    try { await echo.salonHote.fermer(); } catch(e){}
    // 3. Reprise par l'hôte.
    echo.reprise = sv;
    await lancerEcho(new URLSearchParams(location.search));
    echo.reprise = null;
    verdict('mode d’essai relancé depuis la sauvegarde', echo.pret === true && !echo.erreur, echo.erreur);
    const etatH = dansH(() => { const av = modeReseau; return sansVue(Sauvegarde.capturer('x').etat); });
    verdict('hôte : état identique à la sauvegarde avant le premier pas', etatH === sansVue(sv.etat), {tailles:[etatH.length, sansVue(sv.etat).length]});
    verdict('hôte : heure de jeu de la sauvegarde', Math.abs(dansH(() => temps) - T1) < 0.51 && dansH(() => ents.length) === entsT1, {temps:dansH(() => temps), T1});
    echo.piloteExterne = true; pilote = true;
    // 4. L'invité reçoit la partie reprise.
    const vuInvite = await attendre(() => invite.courant && invite.courant.T > T1 + 1 && invite.index.size > 0, 30);
    verdict('invité : instantanés de la partie reprise reçus et appliqués', vuInvite, {courant:invite.courant && invite.courant.T, index:invite.index.size, rejetes:invite.rejetes});
    await attendre(() => dansH(() => temps) > T1 + 4, 30);
    const cmp = () => {
      const h = dansH(() => ({T:temps, ids:ents.filter(e => !e.mort).map(e => e.id + e.type + e.camp).sort().join(), res:Math.round(camps.I.reserves)}));
      const g = {T:temps, ids:ents.filter(e => !e.mort).map(e => e.id + e.type + e.camp).sort().join(), res:Math.round(camps.I.reserves)};
      return {h, g};
    };
    // L'invité affiche avec un retard d'une fraction de seconde : on laisse quelques essais à la comparaison.
    let memes = false, dernier = null;
    for(let k = 0; k < 40 && !memes; k++){ const c = cmp(); dernier = c; memes = c.h.ids === c.g.ids && Math.abs(c.h.res - c.g.res) <= 60 && c.h.T - c.g.T < 1.5 && c.g.T > T1; if(!memes) await new Promise(r => setTimeout(r, 150)); }
    verdict('invité : mêmes entités (numéros, types, camps) et mêmes réserves que l’hôte', memes, dernier && {hT:dernier.h.T, gT:dernier.g.T, hRes:dernier.h.res, gRes:dernier.g.res, hN:dernier.h.ids.split(',').length, gN:dernier.g.ids.split(',').length});
    // Ordre de l'invité : un de ses fantassins part vers un point ; l'hôte l'exécute.
    const u = ents.find(e => e.camp === 'I' && e.est === 'unite' && !e.mort && !e.def.collecteur && !e.def.ouvrier && !e.def.avion);
    if(!u) verdict('invité : une unité à commander', false);
    else {
      const x0 = dansH(() => { const h = ents.find(e => e.id === u.id); return h ? h.x : null; });
      const res = ordonner({type:'attaqueDeplacement', ids:[u.id], x:u.x - 260, y:u.y + 40, cibleId:null});
      const bouge = await attendre(() => dansH(() => { const h = ents.find(e => e.id === u.id); return h && Math.abs(h.x - x0) > 30; }), 20);
      verdict('invité : son ordre est exécuté par l’hôte après la reprise', bouge, {res, x0});
    }
    const Ta = dansH(() => temps);
    verdict('la partie reprise continue d’avancer', await attendre(() => dansH(() => temps) > Ta + 3, 30));
    verdict('aucun rejet en série chez l’invité', invite.resynchros === 0, {resynchros:invite.resynchros, rejetes:invite.rejetes});
  } catch(e){ verdict('essai sans erreur', false, e.message + ' | ' + String(e.stack || '').split('\n').slice(1, 3).join(' | ')); }
  arretPilote(); echo.piloteExterne = false;
  verdict('aucune erreur pendant les pas de jeu', !erreursPas.length, erreursPas);
  return finir();
}
window.testerSauvegardeEnLigne = testerSauvegardeEnLigne;

// >>> essais du brouillard de guerre
// ---------------------------------------------------------------------
//  Brouillard de guerre (décembre 2026, version 57) : jeu.js section 5 bis, r3d-brouillard.js
//    page ?verif (toute carte à deux bases au moins) :  testerBrouillard()   → {verdicts, reussis, echecs}
//    (long : par tache('b', () => testerBrouillard()) puis RESULTATS.b)
//  Ce que la suite contrôle : option décochée, rien ne s'exécute ; fonctions de vue (disques, zones, marges) ;
//  ce que l'écran montre (ennemis cachés, bâtiments gardés en mémoire, souvenir figé, retiré quand on revoit
//  l'emplacement vide) ; vue partagée entre coéquipiers ; brouillard levé pour un joueur éliminé ; clics et ordres
//  (un ennemi inconnu ne peut pas être désigné) ; le masque ne change RIEN au moteur (mêmes empreintes, brouillard
//  coché ou non, avec ou sans calcul d'affichage à chaque pas) ; sauvegarde et reprise ; ordinateur aveugle
//  (interrupteur d'essai) ; voile 3D.
// ---------------------------------------------------------------------
function avecBrouillard(o, fn){
  const avant = {opt:optionBrouillard, ligne:brouillardEnLigne, ia:BROUILLARD.iaAveugle};
  try {
    if('option' in o) optionBrouillard = o.option;
    if('ia' in o) BROUILLARD.iaAveugle = o.ia;
    return fn();
  } finally { optionBrouillard = avant.opt; brouillardEnLigne = avant.ligne; BROUILLARD.iaAveugle = avant.ia; }
}
window.avecBrouillard = avecBrouillard;
function testerBrouillard(){
  const V = [], verdict = (nom, ok, detail) => V.push({nom, ok:!!ok, detail:ok ? undefined : detail});
  window.enregistrerVictoire = () => {};
  const etatAvant = {opt:optionBrouillard, ligne:brouillardEnLigne, ia:BROUILLARD.iaAveugle, gal:optionGaleries};
  const lancer = (liste, humain) => {
    reinitialiserPartie(); prochainId = 1;
    demarrer(liste[0].faction, liste.map(k => ({id:k.id, faction:k.faction, equipe:k.equipe, ia:k.id !== 'J', niveau:k.id !== 'J' ? k.niveau : undefined})));
    if(!humain) confierAOrdinateur('J', liste[0].niveau || 'normal');
  };
  const duel = [{id:'J', faction:'halden', equipe:'A', niveau:'normal'}, {id:'I', faction:'karsk', equipe:'B', niveau:'normal'}];
  const qgDe = c => ents.find(e => e.camp === c && e.type === 'qg' && !e.mort);
  const figer = () => { for(const id of campsEnJeu()) etatIA(id).active = false; };   // ordinateurs immobiles (scénarios posés à la main)
  try {
    // ---------- 1. Option décochée : rien ne s'exécute ----------
    optionBrouillard = false; BROUILLARD.iaAveugle = false;
    lancer(duel, true); figer();
    for(let i = 0; i < 40; i++) miseAJour(0.05);
    verdict('décoché : brouillardActif() est faux', brouillardActif() === false);
    verdict('décoché : aucune vue locale, la liste affichée est le tableau du moteur lui-même', calculerVueLocale() === null && entitesAffichees() === ents && effetsAffiches() === effets && projectilesAffiches() === projectiles);
    verdict('décoché : aucune mémoire tenue', Object.keys(memoireVue).length === 0, memoireVue);
    verdict('décoché : les réglages du salon et ceux lus du réseau ne portent pas le champ', !('brouillard' in reglagesSalon()) && !('brouillard' in reglagesDuDebut({galeries:true})) && !('brouillard' in reglagesDuDebut({brouillard:1})) && !('brouillard' in reglagesDuDebut({brouillard:'true'})), [reglagesSalon(), reglagesDuDebut({brouillard:1})]);
    verdict('réglage reçu du réseau : seul le booléen vrai est retenu', reglagesDuDebut({brouillard:true}).brouillard === true);
    verdict('décoché : texte des réglages inchangé', !/brouillard/.test(texteReglages(reglagesDuDebut({galeries:true}))) && /brouillard de guerre : oui/.test(texteReglages(reglagesDuDebut({brouillard:true}))));
    { const sv = Sauvegarde.capturer('x'); const r = JSON.stringify(sv.etat);
      verdict('décoché : la sauvegarde ne porte ni mémoire ni réglage coché', !('brouillard' in sv.meta) && !/memoireVue/.test(r) && !/brouillardT/.test(r), sv.meta); }
    verdict('jamais en mission ni dans la vitrine (lu dans le code de la porte)', /!MISSION/.test(String(brouillardActif)) && /MODE_DEMO/.test(String(brouillardActif)));
    { const u = creerUnite('conscrit', 'I', qgDe('I').x + 150, qgDe('I').y + 150); u.ordre = null;
      const m = ents.filter(e => e.camp === 'J' && e.est === 'unite' && e.def.arme && !e.def.ouvrier).slice(0, 1);
      const r = executerOrdre('J', {type:'droit', ids:[m[0].id], x:u.x, y:u.y, cibleId:u.id});
      verdict('décoché : un ennemi lointain peut être désigné comme avant', r.ok && m[0].ordre && m[0].ordre.type === 'attaquer' && m[0].ordre.cible === u, [r, m[0].ordre && m[0].ordre.type]); }

    // ---------- 2. Fonctions de vue (pures) ----------
    { const W = {equipe:'A', sources:[{x:1000, y:1000, r:400}], zones:[{x:2000, y:0, l:800, h:800}]};
      verdict('pointVu : dans le disque, hors du disque, bord strict', pointVu(W, 1399, 1000) && !pointVu(W, 1401, 1000) && !pointVu(W, 1400, 1000) && pointVu(W, 1000 + 282, 1000 + 282) && !pointVu(W, 1000 + 284, 1000 + 284));
      verdict('pointVu : la marge élargit le disque', pointVu(W, 1410, 1000, 20) && !pointVu(W, 1425, 1000, 20));
      verdict('pointVu : zone rectangulaire d’un satellite, bords compris, marge comprise', pointVu(W, 2000, 0) && pointVu(W, 2800, 800) && !pointVu(W, 2801, 400) && pointVu(W, 2810, 400, 12) && !pointVu(W, 1990, 400) && pointVu(W, 2400, 400));
      verdict('pointVu : sans source ni zone, rien n’est vu', !pointVu({equipe:'A', sources:[], zones:[]}, 10, 10)); }

    // ---------- 3. Ce que l'écran montre ----------
    optionBrouillard = true;
    lancer(duel, true); figer();
    verdict('coché : brouillardActif() est vrai, et le début de partie le dit avec l’état de l’ordinateur', brouillardActif() === true && /voit toute la carte/.test(String(messageBrouillard())), messageBrouillard());
    const qJ = qgDe('J'), qI = qgDe('I');
    { const S = sourcesVue('A'), sQG = S.find(s => s.x === qJ.x && s.y === qJ.y);
      const nJ = ents.filter(e => e.camp === 'J' && !e.mort).length;
      verdict('sources : une par entité de l’équipe, aucune de l’adversaire ; QG ' + BROUILLARD.vueQG + ' px, unités ' + BROUILLARD.vueUnite + ' px',
        S.length === nJ && sQG && sQG.r === BROUILLARD.vueQG && S.filter(s => s.r === BROUILLARD.vueUnite).length === nJ - 1 && BROUILLARD.vueUnite === 400, {n:S.length, nJ, sQG}); }
    let W = calculerVueLocale();
    verdict('vue locale : celle de l’équipe du joueur', !!W && W.equipe === 'A' && vueLocaleCourante === W);
    { const L = entitesAffichees();
      verdict('au départ : toutes mes entités sont montrées, aucune de l’adversaire (base adverse à ' + Math.round(dist(qJ, qI)) + ' px)',
        L !== ents && L.filter(e => e.camp === 'J').length === ents.filter(e => e.camp === 'J').length && !L.some(e => e.camp === 'I') && ents.some(e => e.camp === 'I'), L.map(e => e.camp + e.type)); }
    { const n = ents.filter(e => e.camp === 'N'); verdict('le camp neutre (bâtiments de la Régie) reste montré', n.every(e => entitesAffichees().includes(e)), n.length); }
    // Un éclaireur à moi près de la base adverse : je la vois.
    const ecl = creerUnite('operateur', 'J', qI.x - 300, qI.y); ecl.ordre = null;
    const eI = creerUnite('conscrit', 'I', qI.x - 80, qI.y + 150); eI.ordre = null;        // vu par l'éclaireur
    const loinI = creerUnite('conscrit', 'I', qI.x + 60, qI.y + 560); loinI.ordre = null;   // hors de sa vue
    W = calculerVueLocale();
    verdict('éclaireur à 300 px du QG adverse : le QG et l’unité adverse proche sont vus, l’unité à plus de 400 px ne l’est pas',
      vueLocale(qI) && vueLocale(eI) && !vueLocale(loinI) && dist(ecl, loinI) > 400 + loinI.rayon, {d:Math.round(dist(ecl, loinI))});
    verdict('le QG vu entre dans la mémoire de l’équipe (copie figée, même numéro)', !!W.memoire[qI.id] && W.memoire[qI.id] !== qI && W.memoire[qI.id].souvenir === true && W.memoire[qI.id].id === qI.id);
    verdict('vu : c’est le vrai bâtiment qui est montré, pas la copie', entitesAffichees().includes(qI) && !entitesAffichees().includes(W.memoire[qI.id]));
    // L'éclaireur disparaît : la base adverse n'est plus vue, son souvenir reste.
    const pvVu = qI.pv;
    ecl.mort = true; compacter(ents, entiteVivante);
    W = calculerVueLocale();
    { const L = entitesAffichees(), s = L.find(e => e.id === qI.id);
      verdict('hors de vue : le QG adverse est montré par son souvenir, les unités adverses ne sont plus montrées', !vueLocale(qI) && s && s.souvenir === true && s !== qI && !L.includes(eI) && !L.includes(loinI), L.filter(e => e.camp === 'I').map(e => e.type + (e.souvenir ? '*' : '')));
      qI.pv = pvVu - 500; qI.file.push('conscrit');
      W = calculerVueLocale();
      const s2 = entitesAffichees().find(e => e.id === qI.id);
      verdict('le souvenir est figé : dégâts et production adverses hors de vue n’y paraissent pas', s2 && s2.pv === pvVu && s2.file.length === 0, s2 && [s2.pv, s2.file]);
      qI.file.length = 0; }
    verdict('connu sans être vu : le QG en mémoire peut être désigné (clic droit), pas sélectionné', connueLocale(qI) && !vueLocale(qI) && !connueLocale(eI));
    verdict('recherche sous un point : une unité adverse cachée n’est pas trouvée par l’interface, le moteur la trouve encore',
      entiteSous(eI.x, eI.y, connueLocale) === null && entiteSous(eI.x, eI.y) === eI && entiteSous(qI.x, qI.y, connueLocale) === qI && entiteSous(qI.x, qI.y, vueLocale) === null);
    // Un second bâtiment adverse, jamais vu, puis le QG détruit hors de vue.
    { const p = trouverEmplacement('caserne', qI), cas = creerBatiment('caserne', 'I', p.c, p.r, true);
      W = calculerVueLocale();
      verdict('un bâtiment adverse jamais vu n’est ni montré ni en mémoire', !entitesAffichees().some(e => e.id === cas.id) && !W.memoire[cas.id]);
      const idQ = qI.id; qI.mort = true; compacter(ents, entiteVivante);
      W = calculerVueLocale();
      verdict('bâtiment détruit hors de vue : son souvenir reste montré', entitesAffichees().some(e => e.id === idQ && e.souvenir) && !ents.some(e => e.id === idQ));
      const ecl2 = creerUnite('operateur', 'J', qI.x - 200, qI.y); ecl2.ordre = null;
      W = calculerVueLocale();
      verdict('on revoit l’emplacement vide : le souvenir est retiré ; la caserne, vue pour la première fois, entre en mémoire', !W.memoire[idQ] && !entitesAffichees().some(e => e.id === idQ) && (vueLocale(cas) ? !!W.memoire[cas.id] : true), {cas:vueLocale(cas)});
      ecl2.mort = true; compacter(ents, entiteVivante); }
    // Effets et projectiles.
    { W = calculerVueLocale();
      const a = effet('explosion', {x:qI.x + 500, y:qI.y + 300, duree:5, r:10}), b = effet('explosion', {x:qJ.x + 50, y:qJ.y, duree:5, r:10});
      const c = effet('marqueur', {x:qI.x + 500, y:qI.y + 300, camp:'J', r:60, duree:5}), d = effet('marqueur', {x:qI.x + 500, y:qI.y + 300, camp:'I', r:60, duree:5});
      const o = effet('ordre', {x:qI.x + 500, y:qI.y + 300, duree:5});
      const F = effetsAffiches();
      verdict('effets : cachés hors de vue, montrés dans la vue ; mes marques de frappe et mes marques d’ordre toujours montrées, celles de l’adversaire non',
        !F.includes(a) && F.includes(b) && F.includes(c) && !F.includes(d) && F.includes(o));
      const p1 = {sx:qI.x + 400, sy:qI.y + 300, tx:qI.x + 500, ty:qI.y + 300, t:0.1, duree:1, camp:'I'}, p2 = {sx:qJ.x, sy:qJ.y, tx:qJ.x + 100, ty:qJ.y, t:0.1, duree:1, camp:'I'};
      projectiles.push(p1, p2);
      const P = projectilesAffiches();
      verdict('projectiles : caché hors de vue, montré dans la vue', !P.includes(p1) && P.includes(p2));
      projectiles.length = 0; effets.length = 0; }

    // ---------- 4. Ordres : un ennemi inconnu ne se désigne pas ----------
    { lancer(duel, true); figer();
      const qI2 = qgDe('I');
      const cache = creerUnite('conscrit', 'I', qI2.x + 60, qI2.y + 560); cache.ordre = null;
      const mes = ents.filter(e => e.camp === 'J' && e.est === 'unite' && e.def.arme && !e.def.ouvrier).slice(0, 2);
      miseAJour(0.05);
      let r = executerOrdre('J', {type:'droit', ids:mes.map(e => e.id), x:cache.x, y:cache.y, cibleId:cache.id});
      verdict('ordre « droit » sur une unité adverse cachée (désignée par son numéro) : accepté, mais réduit à un déplacement', r.ok && mes.every(u => u.ordre && u.ordre.type !== 'attaquer' && u.cible !== cache), mes.map(u => u.ordre && u.ordre.type));
      for(const u of mes){ u.ordre = null; u.cible = null; }
      r = executerOrdre('J', {type:'droit', ids:mes.map(e => e.id), x:cache.x, y:cache.y});
      verdict('ordre « droit » sans cible désignée (minicarte) sur le point d’une unité cachée : déplacement', r.ok && mes.every(u => u.ordre && u.ordre.type !== 'attaquer'), mes.map(u => u.ordre && u.ordre.type));
      for(const u of mes){ u.ordre = null; u.cible = null; }
      r = executerOrdre('J', {type:'attaqueDeplacement', ids:mes.map(e => e.id), x:cache.x, y:cache.y, cibleId:cache.id});
      verdict('attaque-déplacement sur une unité cachée : avance en attaquant vers le point, sans cible', r.ok && mes.every(u => u.ordre && u.ordre.type === 'attaqueDeplacement'), mes.map(u => u.ordre && u.ordre.type));
      for(const u of mes){ u.ordre = null; u.cible = null; }
      r = executerOrdre('J', {type:'droit', ids:mes.map(e => e.id), x:qI2.x, y:qI2.y, cibleId:qI2.id});
      verdict('QG adverse jamais vu : ne se désigne pas', r.ok && mes.every(u => !(u.ordre && u.ordre.type === 'attaquer')), mes.map(u => u.ordre && u.ordre.type));
      // Vu une fois (éclaireur), puis perdu de vue : la mémoire du moteur le garde, il se désigne.
      const e2 = creerUnite('operateur', 'J', qI2.x - 300, qI2.y); e2.ordre = null;
      for(let i = 0; i < 8; i++) miseAJour(0.05);
      verdict('moteur : la mémoire de l’équipe du joueur est tenue pendant la partie (QG adverse vu par l’éclaireur)', !!(memoireVue.A && memoireVue.A[qI2.id]) && !memoireVue.B, Object.keys(memoireVue));
      e2.mort = true; compacter(ents, entiteVivante);
      for(let i = 0; i < 8; i++) miseAJour(0.05);
      for(const u of mes){ u.ordre = null; u.cible = null; }
      r = executerOrdre('J', {type:'droit', ids:mes.map(e => e.id), x:qI2.x, y:qI2.y, cibleId:qI2.id});
      verdict('QG adverse gardé en mémoire : il se désigne (ordre d’attaque)', r.ok && mes.every(u => u.ordre && u.ordre.type === 'attaquer' && u.ordre.cible === qI2), mes.map(u => u.ordre && u.ordre.type));
      // Ennemi vu : attaque normale.
      const proche = creerUnite('conscrit', 'I', mes[0].x + 200, mes[0].y); proche.ordre = null;
      for(const u of mes){ u.ordre = null; u.cible = null; }
      r = executerOrdre('J', {type:'droit', ids:mes.map(e => e.id), x:proche.x, y:proche.y, cibleId:proche.id});
      verdict('ennemi vu : ordre d’attaque comme sans brouillard', r.ok && mes.every(u => u.ordre && u.ordre.type === 'attaquer' && u.ordre.cible === proche), mes.map(u => u.ordre && u.ordre.type));
      // L'ordinateur voyant n'est pas concerné par la règle.
      const uI = ents.find(e => e.camp === 'I' && e.est === 'unite' && e.def.arme && !e.def.ouvrier), qJ2 = qgDe('J');
      r = executerOrdre('I', {type:'droit', ids:[uI.id], x:qJ2.x, y:qJ2.y, cibleId:qJ2.id});
      verdict('ordinateur voyant : ses ordres ne sont pas filtrés', r.ok && uI.ordre && uI.ordre.type === 'attaquer', uI.ordre && uI.ordre.type); }

    // ---------- 5. Équipes, joueur éliminé, fin de partie ----------
    if(emplacementsCarte(CARTE).length >= 4){
      lancer([{id:'J', faction:'halden', equipe:'A'}, {id:'I', faction:'karsk', equipe:'B', niveau:'normal'}, {id:'K', faction:'halden', equipe:'A', niveau:'normal'}, {id:'L', faction:'karsk', equipe:'B', niveau:'normal'}], true); figer();
      const qK = qgDe('K'), qIb = qgDe('I');
      let W2 = calculerVueLocale();
      verdict('équipes : la base de mon coéquipier est vue, celles des adversaires non', vueLocale(qK) && !vueLocale(qIb) && !vueLocale(qgDe('L')) && W2.sources.length === ents.filter(e => (e.camp === 'J' || e.camp === 'K') && !e.mort).length);
      const eK = creerUnite('operateur', 'K', qIb.x - 250, qIb.y); eK.ordre = null;
      W2 = calculerVueLocale();
      verdict('équipes : ce que voit une unité de mon coéquipier, je le vois', vueLocale(qIb) && !!W2.memoire[qIb.id]);
      const mes = ents.filter(e => e.camp === 'J' && e.est === 'unite' && e.def.arme && !e.def.ouvrier).slice(0, 1);
      const r = executerOrdre('J', {type:'droit', ids:[mes[0].id], x:qIb.x, y:qIb.y, cibleId:qIb.id});
      verdict('équipes : je peux désigner ce que mon coéquipier voit', r.ok && mes[0].ordre && mes[0].ordre.type === 'attaquer');
      camps.J.elimine = true;
      verdict('joueur éliminé : le brouillard se lève (plus de vue locale, tout est montré)', calculerVueLocale() === null && entitesAffichees() === ents);
      camps.J.elimine = false; partieFinie = true;
      verdict('partie finie : le brouillard se lève', calculerVueLocale() === null);
      partieFinie = false;
    } else verdict('carte à quatre bases pour les essais d’équipe', false, CARTE.id);

    // ---------- 6. Le masque ne change rien au moteur ----------
    { const jouer = (opt, espion) => avecGraine(4242, () => {
        optionBrouillard = opt;
        reinitialiserPartie(); prochainId = 1;
        demarrer('halden', [{id:'J', faction:'halden', equipe:'A', ia:false}, {id:'I', faction:'karsk', equipe:'B', ia:true, niveau:'normal'}]);
        confierAOrdinateur('J', 'difficile');
        let n = 0;
        while(temps < 240 - 1e-9 && !partieFinie){
          miseAJour(0.05);
          if(espion && n++ % 3 === 0){ camps.J.ia = false; calculerVueLocale(); entitesAffichees(); effetsAffiches(); projectilesAffiches(); for(const q of ['A', 'B']) majMemoire(vueEquipe(q)); camps.J.ia = true; }
        }
        return empreinteEtat().empreinte;
      });
      const e0 = jouer(false, false), e1 = jouer(true, false), e2 = jouer(true, true);
      const nMem = Object.keys(memoireVue.A || {}).length + Object.keys(memoireVue.B || {}).length;
      verdict('même partie d’ordinateurs (240 s, graine 4242) : même empreinte brouillard décoché, coché, et coché avec tout le calcul d’affichage et de mémoire à chaque pas', e0 === e1 && e1 === e2, [e0, e1, e2]);
      verdict('(la partie « avec calcul » a bien rempli des mémoires)', nMem > 0, nMem); }

    // ---------- 7. Sauvegarde et reprise ----------
    { optionBrouillard = true;
      lancer(duel, true);
      const qI3 = qgDe('I'), e3 = creerUnite('operateur', 'J', qI3.x - 300, qI3.y); e3.ordre = null;
      for(let i = 0; i < 200; i++) miseAJour(0.05);
      const idsMem = Object.keys(memoireVue.A || {}).sort().join(',');
      const sv = Sauvegarde.capturer('brouillard'), texte = JSON.stringify(sv), photo = photoEtat(), etat = JSON.stringify(sv.etat);
      verdict('sauvegarde : le réglage est dans le résumé, la mémoire dans l’état', sv.meta.brouillard === true && idsMem.length > 0 && /memoireVue/.test(etat), {meta:sv.meta.brouillard, idsMem});
      optionBrouillard = false;
      lancer([{id:'J', faction:'karsk', equipe:'A', niveau:'normal'}, {id:'I', faction:'halden', equipe:'B', niveau:'facile'}]);
      for(let i = 0; i < 100; i++) miseAJour(0.05);
      reinitialiserPartie();
      Sauvegarde.restaurer(JSON.parse(texte)); enJeu = true;
      const M = memoireVue.A || {};
      verdict('reprise : le brouillard est de nouveau coché, la mémoire est celle de la sauvegarde (mêmes bâtiments, copies rattachées aux tables du jeu)',
        optionBrouillard === true && brouillardActif() && Object.keys(M).sort().join(',') === idsMem && Object.values(M).every(s => s.def === BATIMENTS[s.type] && s.souvenir === true), Object.keys(M));
      verdict('reprise : même photo d’état, et la sauvegarde refaite aussitôt est identique octet pour octet', photoEtat() === photo && JSON.stringify(Sauvegarde.capturer('brouillard').etat) === etat);
      // (Les sauvegardes abîmées sont fabriquées en retouchant le texte : une équipe inventée, un type de bâtiment inconnu.)
      const abime = (de, vers) => { try { const t = texte.split(de).join(vers); if(t === texte) return 'motif absent'; Sauvegarde.restaurer(JSON.parse(t)); return null; } catch(e){ return e.message; } };
      const photoAv = photoEtat();
      const r1 = abime('"souvenir":true', '"souvenir":false');
      verdict('fichier abîmé (souvenir qui n’en est pas un) : refusé sans rien changer', typeof r1 === 'string' && /illisible/.test(r1) && photoEtat() === photoAv, r1); }
    { // Reprise complète à hasard fixé, ordinateurs AVEUGLES (leur mémoire est donc tenue et relue) : même suite de partie.
      BROUILLARD.iaAveugle = true; optionBrouillard = true;
      const R = essaiRepriseSauvegarde({nom:'duel dans le brouillard, ordinateurs aveugles', graine:11, t1:200, t2:330,
        liste:[{id:'J', faction:'halden', equipe:'A', niveau:'difficile'}, {id:'I', faction:'karsk', equipe:'B', niveau:'normal'}], preparer:() => { optionBrouillard = true; }});
      verdict('sauvegarde d’une partie d’ordinateurs aveugles à 200 s, reprise et jouée jusqu’à 330 s : même état à la relecture, même empreinte et même état à la fin', R.ok === true, R);
      BROUILLARD.iaAveugle = false; }

    // ---------- 8. Ordinateur dans le brouillard (interrupteur d'essai) ----------
    { optionBrouillard = true; BROUILLARD.iaAveugle = {I:true};
      const vues = [], orig = window.majIACampVoyant;
      window.majIACampVoyant = function(id){ if(id === 'I') vues.push({n:ents.length, vrai:ents === window.__entsVrais, adversesVus:ents.filter(e => e.camp === 'J').map(e => e.type)}); return orig.apply(this, arguments); };
      try {
        avecGraine(5, () => {
          lancer(duel, false);
          verdict('interrupteur par camp : I aveugle, J voyant ; le début de partie le dit', ordinateurAveugle('I') && !ordinateurAveugle('J') && ordinateursVoientTout() === true);
          for(let i = 0; i < 400; i++) miseAJour(0.05);
        });
        const premiere = vues[0], qJ4 = qgDe('J');
        verdict('ordinateur aveugle : pendant sa réflexion, il ne connaît de l’adversaire lointain que le QG (emplacement de base de la carte)', vues.length > 10 && premiere && premiere.adversesVus.join() === 'qg', premiere);
        const ids = ents.map(e => e.id);
        verdict('ordinateur aveugle : après 20 s de jeu, aucune entité perdue ni doublée, il a construit et produit', new Set(ids).size === ids.length && ents.filter(e => e.camp === 'I').length > 9 && ents.some(e => e.camp === 'I' && e.est === 'batiment' && e.type !== 'qg'),
          {n:ids.length, I:ents.filter(e => e.camp === 'I').map(e => e.type)});
        verdict('ordinateur aveugle : le moteur tient la mémoire de son équipe', !!memoireVue.B, Object.keys(memoireVue));
        BROUILLARD.iaAveugle = true;
        verdict('tous aveugles : l’écran le dit', !ordinateursVoientTout() && /joue lui aussi dans le brouillard/.test(messageBrouillard()) && /joue lui aussi/.test(phraseBrouillardIA()), messageBrouillard());
        BROUILLARD.iaAveugle = false;
        verdict('interrupteur éteint : l’écran dit que l’ordinateur voit tout', /voit toute la carte/.test(messageBrouillard()) && /voit toute la carte/.test(phraseBrouillardIA()));
      } finally { window.majIACampVoyant = orig; }
      // Une partie entière entre deux ordinateurs aveugles va au bout sans erreur.
      BROUILLARD.iaAveugle = true;
      const fin = avecGraine(9, () => { lancer(duel, false); let n = 0; while(temps < 900 && !partieFinie && n++ < 40000) miseAJour(0.05); return {t:Math.round(temps), fini:partieFinie, J:ents.filter(e => e.camp === 'J').length, I:ents.filter(e => e.camp === 'I').length, sort:sortDesCamps()}; });
      verdict('deux ordinateurs aveugles : la partie se joue (au moins un camp attaque : pertes ou élimination avant 900 s)', fin.fini || statsDe('J').perdues + statsDe('I').perdues > 5, fin);
      BROUILLARD.iaAveugle = false; }

    // ---------- 9. Voile 3D ----------
    if(window.R3D && R3D.Brouillard && R3D.pret){
      optionBrouillard = true;
      lancer(duel, true); figer();
      const qJ5 = qgDe('J'), qI5 = qgDe('I');
      let err = null;
      try { dessiner(0); } catch(e){ err = e.message; }
      verdict('voile 3D : posé sans erreur quand le brouillard est coché', !err && R3D.Brouillard.actif() === true, err || R3D.Brouillard.info());
      verdict('voile 3D : clair sur ma base, plein sur la base adverse et au bord de la carte', R3D.Brouillard.voileEn(qJ5.x, qJ5.y) === 0 && R3D.Brouillard.voileEn(qI5.x, qI5.y) === 1 && R3D.Brouillard.voileEn(-300, -300) === 1,
        [R3D.Brouillard.voileEn(qJ5.x, qJ5.y), R3D.Brouillard.voileEn(qI5.x, qI5.y), R3D.Brouillard.voileEn(-300, -300)]);
      verdict('voile 3D : la limite du disque du QG est à ' + BROUILLARD.vueQG + ' px (clair à ' + (BROUILLARD.vueQG - 80) + ', plein à ' + (BROUILLARD.vueQG + 80) + ')',
        R3D.Brouillard.voileEn(qJ5.x, qJ5.y - BROUILLARD.vueQG + 80) === 0 && R3D.Brouillard.voileEn(qJ5.x, qJ5.y - BROUILLARD.vueQG - 80) === 1 || qJ5.y < BROUILLARD.vueQG + 100,
        [R3D.Brouillard.voileEn(qJ5.x, qJ5.y - BROUILLARD.vueQG + 80), R3D.Brouillard.voileEn(qJ5.x, qJ5.y - BROUILLARD.vueQG - 80)]);
      optionBrouillard = false;
      try { dessiner(0); } catch(e){ err = e.message; }
      verdict('voile 3D : retiré quand le brouillard est décoché', !err && R3D.Brouillard.actif() === false, err);
    } else verdict('voile 3D : module de rendu présent', false, 'R3D.Brouillard absent');
  } catch(e){ verdict('suite sans erreur', false, e.message + ' | ' + String(e.stack || '').split('\n').slice(1, 4).join(' | ')); }
  finally {
    optionBrouillard = etatAvant.opt; brouillardEnLigne = etatAvant.ligne; BROUILLARD.iaAveugle = etatAvant.ia; optionGaleries = etatAvant.gal;
    try { reinitialiserPartie(); reinitialiserBrouillard(); } catch(e){}
  }
  return {carte:CARTE.id, verdicts:V, reussis:V.filter(v => v.ok).length + ' / ' + V.length, echecs:V.filter(v => !v.ok)};
}
window.testerBrouillard = testerBrouillard;
// <<< essais du brouillard de guerre

// >>> essais du lanceur de satellites
// ---------------------------------------------------------------------
//  Lanceur de satellites (décembre 2026, version 57) : jeu.js (BATIMENTS.lanceur, section 5 bis), r3d-batiments.js
//  Page : ?verif (carte au choix). Appel : tache('s', () => testerSatellites())  → RESULTATS.s
//  Rend {carte, verdicts, reussis, echecs}. Remet à la fin les réglages d'avant (option, interrupteur de l'ordinateur).
//  En ligne (hôte et invité) : testerBrouillardEnLigne, plus bas.
// ---------------------------------------------------------------------
function testerSatellites(){
  const V = [], verdict = (nom, ok, detail) => V.push({nom, ok:!!ok, detail:ok ? undefined : detail});
  window.enregistrerVictoire = () => {};
  const etatAvant = {opt:optionBrouillard, ligne:brouillardEnLigne, ia:BROUILLARD.iaAveugle};
  const lancer = liste => {
    reinitialiserPartie(); prochainId = 1;
    demarrer(liste[0].faction, liste.map(k => ({id:k.id, faction:k.faction, equipe:k.equipe, ia:k.id !== 'J', niveau:k.id !== 'J' ? k.niveau : undefined})));
    for(const id of campsEnJeu()) etatIA(id).active = false;   // ordinateurs immobiles : scènes posées à la main
  };
  const duel = [{id:'J', faction:'halden', equipe:'A', niveau:'normal'}, {id:'I', faction:'karsk', equipe:'B', niveau:'normal'}];
  const qgDe = c => ents.find(e => e.camp === c && e.type === 'qg' && !e.mort);
  const avancer = s => { for(let i = 0; i < Math.round(s*20); i++) miseAJour(0.05); };
  // Case libre pour un bâtiment près du QG d'un camp (spirale de cases).
  const caseLibre = (type, camp) => { const q = qgDe(camp); for(let d = 4; d < 16; d++) for(let dc = -d; dc <= d; dc++) for(let dr = -d; dr <= d; dr++){
    if(Math.max(Math.abs(dc), Math.abs(dr)) === d && emplacementValide(type, q.c + dc, q.r + dr, false)) return [q.c + dc, q.r + dr]; } return null; };
  const poserFini = (type, camp) => { const p = caseLibre(type, camp), b = construireBatiment(camp, type, p[0], p[1], []); b.enCours = false; b.progres = 1; b.pv = b.pvMax; return b; };
  const D = BATIMENTS.lanceur, X = D.satellite;
  try {
    BROUILLARD.iaAveugle = false;
    // ---------- 1. Brouillard décoché : le lanceur n'existe pas ----------
    optionBrouillard = false;
    lancer(duel); camps.J.reserves = 5000; poserFini('usine', 'J');
    { const p = caseLibre('lanceur', 'J'), res0 = camps.J.reserves, n0 = ents.length;
      const r = executerOrdre('J', {type:'construire', bat:'lanceur', c:p[0], r:p[1]});
      verdict('brouillard décoché : lanceur absent de la liste des deux camps, ordre de construction refusé, rien de prélevé',
        !batimentsConstructibles(FACTIONS.halden).includes('lanceur') && !batimentsConstructibles(FACTIONS.karsk).includes('lanceur') && r.ok === false && camps.J.reserves === res0 && ents.length === n0, r);
      const b = poserFini('lanceur', 'J'); b.sat.stock = 2; camps.J.reserves = 5000;
      const r2 = executerOrdre('J', {type:'lancerSatellite', id:b.id});
      verdict('brouillard décoché : ordre de lancement refusé, rien de prélevé, aucune zone de satellite', r2.ok === false && camps.J.reserves === 5000 && zonesSatellites('A').length === 0, r2);
      verdict('le lanceur n’entre pas dans la liste énumérable des bâtiments (table du jeu en ligne d’avant), mais en fin de table du codec',
        !Object.keys(BATIMENTS).includes('lanceur') && tablesReseau().batiments.join() === Object.keys(BATIMENTS).join() && tablesReseau().batimentsCodec.slice(-1)[0] === 'lanceur' &&
        tablesReseau().batimentsCodec.slice(0, -1).join() === Object.keys(BATIMENTS).concat(['extracteur', 'immeuble']).join()); }
    // ---------- 2. Brouillard coché : construction ----------
    optionBrouillard = true;
    lancer(duel); camps.J.reserves = 5000;
    verdict('chiffres décidés par le propriétaire : bâtiment à 800, 1 200 PV, 3 cases sur 3 ; satellite à 800, deux au plus, carré de 800 px à 400 px/s, décalage 0,85',
      D.cout === 800 && D.pv === 1200 && D.taille === 3 && X.cout === 800 && X.max === 2 && X.zone === 800 && X.vitesse === 400 && X.pas === 0.85 && X.limite === 1 && D.temps === 35 && X.temps === 45 && D.requiert === 'usine');
    { const lh = batimentsConstructibles(FACTIONS.halden), lk = batimentsConstructibles(FACTIONS.karsk);
      verdict('brouillard coché : lanceur en dernier dans la liste des deux camps', lh[lh.length - 1] === 'lanceur' && lk[lk.length - 1] === 'lanceur', [lh, lk]);
      const p = caseLibre('lanceur', 'J'), r0 = executerOrdre('J', {type:'construire', bat:'lanceur', c:p[0], r:p[1]});
      verdict('sans usine de blindés : construction refusée', r0.ok === false && camps.J.reserves === 5000, r0);
      poserFini('usine', 'J'); camps.J.reserves = 5000;
      const p2 = caseLibre('lanceur', 'J'), r1 = executerOrdre('J', {type:'construire', bat:'lanceur', c:p2[0], r:p2[1]});
      const b = ents.find(e => e.type === 'lanceur' && e.camp === 'J');
      verdict('avec l’usine : chantier ouvert, 800 prélevés, état de satellites vide', r1.ok === true && !!b && b.enCours === true && camps.J.reserves === 4200 && b.sat && b.sat.stock === 0 && b.sat.fab === 0, r1);
      const p3 = caseLibre('lanceur', 'J'), r2 = executerOrdre('J', {type:'construire', bat:'lanceur', c:p3[0], r:p3[1]});
      verdict('un seul lanceur par camp, chantier compris : le second est refusé, rien de prélevé', r2.ok === false && r2.motif === MOTIF_UN_LANCEUR && camps.J.reserves === 4200, r2);
      const r3 = executerOrdre('J', {type:'lancerSatellite', id:b.id});
      verdict('lanceur en chantier : lancement refusé', r3.ok === false && camps.J.reserves === 4200, r3);
      // ---------- 3. Satellites ----------
      b.enCours = false; b.progres = 1; b.pv = b.pvMax;
      const rI = executerOrdre('I', {type:'lancerSatellite', id:b.id});
      verdict('un autre camp ne peut pas commander le lanceur', rI.ok === false && b.sat.fab === 0, rI);
      camps.J.reserves = 700;
      const rP = executerOrdre('J', {type:'lancerSatellite', id:b.id});
      verdict('réserves insuffisantes : refusé, rien de prélevé', rP.ok === false && camps.J.reserves === 700 && b.sat.fab === 0, rP);
      camps.J.reserves = 5000;
      const rA = executerOrdre('J', {type:'lancerSatellite', id:b.id});
      verdict('premier satellite : 800 prélevés, 45 s de préparation, aucune zone avant la fin', rA.ok === true && camps.J.reserves === 4200 && b.sat.fab === 1 && b.sat.fabT === 45 && zonesSatellites('A').length === 0, [rA, b.sat]);
      avancer(44); const avant45 = b.sat.stock;
      avancer(1.5);
      verdict('après 45 s : un satellite en orbite, une zone de 800 px de côté', avant45 === 0 && b.sat.stock === 1 && b.sat.fab === 0 && zonesSatellites('A').length === 1 && zonesSatellites('A')[0].l === 800 && zonesSatellites('A')[0].h === 800, [avant45, b.sat]);
      const resB = camps.J.reserves, rB = executerOrdre('J', {type:'lancerSatellite', id:b.id}), rC = executerOrdre('J', {type:'lancerSatellite', id:b.id});
      verdict('deux satellites au plus, en orbite ou en préparation : le troisième est refusé, rien de prélevé', rB.ok === true && rC.ok === false && rC.motif === MOTIF_SATELLITES_PLEINS && camps.J.reserves === resB - 800, [rB, rC, resB, camps.J.reserves]);
      avancer(46);
      const Z = zonesSatellites('A'), P = parcoursSatellite(), z0 = zoneSatellite(temps, 0), z1 = zoneSatellite(temps + P.tour/2, 0);
      verdict('second satellite : deux zones, la seconde en avance d’un demi-tour sur la première', b.sat.stock === 2 && Z.length === 2 && Z[0].x === z0.x && Z[0].y === z0.y && Math.abs(Z[1].x - z1.x) < 1e-6 && Math.abs(Z[1].y - z1.y) < 1e-6, Z);
      verdict('l’adversaire ne reçoit aucune zone', zonesSatellites('B').length === 0);
      verdict('fiche : la ligne d’état dit les satellites à son propriétaire, rien à un autre camp', /2 \/ 2/.test(ligneEtatLanceur(b, true)) && !/\d/.test(ligneEtatLanceur(b, false)), [ligneEtatLanceur(b, true), ligneEtatLanceur(b, false)]);
      // ---------- 4. Parcours : fonction pure ----------
      const cols = Math.ceil(LARG/680), duree = (HAUT + 800)/400;
      verdict('parcours : passages de 680 px en 680 px, descente de haut en bas, puis retour à gauche', P.pas === 680 && P.cols === cols && Math.abs(P.duree - duree) < 1e-9 && Math.abs(P.tour - cols*duree) < 1e-9, P);
      const a = zoneSatellite(0, 0), bz = zoneSatellite(duree - 0.01, 0), c = zoneSatellite(duree + 0.01, 0), d = zoneSatellite(P.tour + 0.01, 0), fin = zoneSatellite(P.tour - 0.01, 0);
      verdict('le carré entre par le haut (hors carte), sort par le bas, recommence une colonne plus à droite, et reprend à gauche après un tour',
        a.x === 0 && a.y === -800 && bz.x === 0 && Math.abs(bz.y - (HAUT - 4)) < 1e-6 && c.x === 680 && c.y < -790 && d.x === 0 && d.y < -790 && fin.x === (cols - 1)*680 && fin.x + 800 >= LARG, [a, bz, c, d, fin]);
      let trous = 0, pts = 0;
      for(let x = 20; x < LARG; x += 97) for(let y = 20; y < HAUT; y += 113){ pts++; let vu = false;
        for(let t = 0; t < P.tour && !vu; t += 0.5){ const z = zoneSatellite(t, 0); vu = x >= z.x && x <= z.x + z.l && y >= z.y && y <= z.y + z.h; } if(!vu) trous++; }
      verdict('en un tour, un seul satellite voit chaque point de la carte (aucune bande jamais vue)', pts > 300 && trous === 0, {pts, trous});
      // ---------- 5. Ce que la zone montre ----------
      const qI = qgDe('I'), V0 = vueEquipe('A');
      verdict('sans satellite au-dessus d’elle, la base adverse est cachée', !pointVu({equipe:'A', sources:V0.sources, zones:[]}, qI.x, qI.y, qI.rayon), [qI.x, qI.y]);
      // On avance jusqu'à ce qu'un carré couvre le QG adverse (moins d'un tour).
      let couvert = false; for(let i = 0; i < Math.ceil(P.tour*20) + 5 && !couvert; i++){ miseAJour(0.05); couvert = zonesSatellites('A').some(z => qI.x >= z.x && qI.x <= z.x + z.l && qI.y >= z.y + 100 && qI.y <= z.y + z.h - 100); }
      const Vz = vueEquipe('A'), uI = ents.find(e => e.camp === 'I' && e.est === 'unite' && !e.mort && pointVu(Vz, e.x, e.y, 0));
      for(let i = 0; i < 6; i++) miseAJour(0.05);
      verdict('quand le carré passe sur la base adverse : le QG adverse est vu, entre dans la mémoire, et une unité adverse sous le carré peut être désignée',
        couvert && entiteVue(Vz, qI) && !!(memoireVue.A && memoireVue.A[qI.id]) && !!uI && cibleConnue('J', uI), {couvert, mem:Object.keys(memoireVue.A || {})});
      avancer(6);
      const Vp = vueEquipe('A');
      verdict('le carré passé : le QG adverse n’est plus vu, mais reste en mémoire (souvenir)', !entiteVue(Vp, qI) && !!memoireVue.A[qI.id] && memoireVue.A[qI.id].souvenir === true && cibleConnue('J', qI), Object.keys(memoireVue.A));
      // ---------- 6. Sauvegarde et reprise ----------
      executerOrdre('J', {type:'lancerSatellite', id:b.id});   // refusé (2 sur 2) : sans effet
      b.sat.stock = 1; b.sat.fab = 1; b.sat.fabT = 20.5;
      const sv = Sauvegarde.capturer('satellites'), texte = JSON.stringify(sv), etat = JSON.stringify(sv.etat), zAv = JSON.stringify(zonesSatellites('A')), tAv = temps;
      optionBrouillard = false; lancer(duel); avancer(3); reinitialiserPartie();
      let err = null; try { Sauvegarde.restaurer(JSON.parse(texte)); enJeu = true; } catch(e){ err = e.message; }
      const b2 = ents.find(e => e.type === 'lanceur');
      verdict('sauvegarde puis reprise : lanceur, satellite en orbite, préparation en cours et zones identiques ; sauvegarde refaite identique',
        !err && !!b2 && b2.def === BATIMENTS.lanceur && b2.sat.stock === 1 && b2.sat.fab === 1 && b2.sat.fabT === 20.5 && temps === tAv && JSON.stringify(zonesSatellites('A')) === zAv && JSON.stringify(Sauvegarde.capturer('satellites').etat) === etat, err || (b2 && b2.sat));
      avancer(21);
      verdict('la partie reprise continue : le satellite en préparation part à son heure', !!b2 && b2.sat.stock === 2 && b2.sat.fab === 0, b2 && b2.sat);
      // ---------- 7. Lanceur détruit ----------
      tuer(b2, null);
      const pN = caseLibre('lanceur', 'J'); camps.J.reserves = 5000;
      const rN = executerOrdre('J', {type:'construire', bat:'lanceur', c:pN[0], r:pN[1]});
      verdict('lanceur détruit : satellites perdus (plus aucune zone), et un nouveau lanceur peut être construit', zonesSatellites('A').length === 0 && rN.ok === true, rN); }
    // ---------- 8. Équipe : vue partagée ----------
    lancer([{id:'J', faction:'halden', equipe:'A', niveau:'normal'}, {id:'I', faction:'karsk', equipe:'B', niveau:'normal'}, {id:'K', faction:'karsk', equipe:'A', niveau:'normal'}, {id:'L', faction:'halden', equipe:'B', niveau:'normal'}]);
    { const bj = poserFini('lanceur', 'J'), bk = poserFini('lanceur', 'K'); bj.sat.stock = 2; bk.sat.stock = 1;
      const Z = zonesSatellites('A'), cles = new Set(Z.map(z => z.x + ':' + Math.round(z.y)));
      verdict('en équipe : les satellites des coéquipiers s’ajoutent (trois zones pour l’équipe, toutes différentes), rien pour l’équipe adverse', Z.length === 3 && cles.size === 3 && zonesSatellites('B').length === 0, Z);
      camps.J.elimine = true;   // le premier de l'équipe : si les éliminés perdaient leur rang, la zone de K sauterait
      verdict('un camp éliminé garde sa place dans le décalage : les zones de son coéquipier ne sautent pas', JSON.stringify(zonesSatellites('A')) === JSON.stringify(Z) && Z.length === 3);
      camps.J.elimine = false; }
    // ---------- 9. L'ordinateur ne le construit pas ----------
    // (11 décembre 2026 : référence 30e17252 depuis les pouvoirs à coûts doublés et recharges triplées, décision du
    // propriétaire ; mesuré : avec les anciennes valeurs remises dans la page, le même duel redonne e396da9d.)
    { const r = avecGraine(4242, () => { partieOrdinateurs([{id:'J', faction:'halden', equipe:'A', niveau:'difficile'}, {id:'I', faction:'karsk', equipe:'B', niveau:'normal'}], 300); return {e:empreinteEtat().empreinte, lanceurs:ents.filter(e => e.type === 'lanceur').length, actif:brouillardActif()}; });
      verdict('partie d’ordinateurs, brouillard coché : aucun lanceur construit' + (CARTE.id === 'portCalmes' ? ', empreinte du duel de référence inchangée (30e17252 depuis les pouvoirs du 11 décembre 2026 ; e396da9d depuis les collecteurs du 3 décembre 2026 ; 7d442efb avant)' : ''),
        r.actif === true && r.lanceurs === 0 && (CARTE.id !== 'portCalmes' || r.e === '30e17252'), r); }
    // ---------- 10. Modèle 3D ----------
    if(window.R3D && R3D.Batiments && typeof R3D.Batiments.modele === 'function'){
      let err = null, m = null; try { m = R3D.Batiments.modele('lanceur', 'halden'); } catch(e){ err = e.message; }
      verdict('modèle 3D du lanceur : construit sans erreur', !err && !!m, err);
    }
  } catch(e){ verdict('essai sans erreur', false, e.message + ' | ' + String(e.stack || '').split('\n').slice(1, 3).join(' | ')); }
  finally {
    optionBrouillard = etatAvant.opt; brouillardEnLigne = etatAvant.ligne; BROUILLARD.iaAveugle = etatAvant.ia;
    try { reinitialiserPartie(); } catch(e){}
  }
  return {carte:CARTE.id, verdicts:V, reussis:V.filter(v => v.ok).length + ' / ' + V.length, echecs:V.filter(v => !v.ok)};
}
window.testerSatellites = testerSatellites;

// ---------------------------------------------------------------------
//  Brouillard de guerre et satellites EN LIGNE (hôte et invité), décembre 2026, version 57.
//  Page : ?echo&brouillard=1&perte=0&verif (deux mondes dans la page ; l'invité est le camp I, monde chargé par défaut).
//  Appel : window.RES = null; testerBrouillardEnLigne('bl').then(r => window.RES = r)   → aussi RESULTATS.bl
//  Mené à l'horloge réelle par le minuteur du Worker, sur le modèle de testerSauvegardeEnLigne.
//  Vérifie : le réglage de l'hôte arrive chez l'invité ; l'invité reçoit tout (simple masque à l'écran, pas de
//  filtrage par l'hôte : limite écrite dans les notes) mais n'affiche que ce que son équipe voit ; son ordre d'attaque
//  sur un ennemi inconnu devient un déplacement chez l'hôte ; il construit le lanceur, lance un satellite, le voit en
//  orbite, et ses zones sont celles de l'hôte ; la partie sauvegardée par l'hôte se reprend avec lanceur et satellite.
// ---------------------------------------------------------------------
async function testerBrouillardEnLigne(cle){
  const V = [], verdict = (nom, ok, detail) => V.push({nom, ok:!!ok, detail:ok ? undefined : detail});
  const finir = () => { const res = {verdicts:V, reussis:V.filter(v => v.ok).length + ' / ' + V.length, echecs:V.filter(v => !v.ok)}; if(cle) RESULTATS[cle] = res; return res; };
  if(modeReseau !== 'echo' || !echo.pret || !mondes){ verdict('page ?echo&brouillard=1&perte=0&verif prête', false, {modeReseau, pret:echo.pret}); return finir(); }
  if(cle) RESULTATS[cle] = 'en cours';
  const attendre = (cond, maxS) => new Promise(ok => { const t0 = performance.now(); const voir = () => { let v = false; try { v = cond(); } catch(e){} if(v) ok(true); else if(performance.now() - t0 > maxS*1000) ok(false); else setTimeout(voir, 100); }; voir(); });
  const dansH = fn => dansMonde(mondes.hote, fn);
  let pilote = true, pasFaits = 0; const debutP = performance.now(), erreursPas = [];
  echo.piloteExterne = true;
  const arretPilote = Reseau.minuteur(50, () => {
    const du = Math.min(4, Math.floor((performance.now() - debutP)/50) - pasFaits); pasFaits += Math.max(0, du);
    if(!pilote || !echo.pret || !mondes) return;
    try { for(let k = 0; k < du; k++) pasEcho(0.05); } catch(e){ if(erreursPas.length < 3) erreursPas.push(e.message + ' | ' + String(e.stack || '').split('\n').slice(1, 3).join(' | ')); }
  });
  try {
    verdict('la partie d’essai avance (4 s de jeu)', await attendre(() => dansH(() => temps) > 4 && invite.index.size > 0, 60));
    // 1. Réglage et masque.
    verdict('réglage de l’hôte transmis : brouillard actif chez l’hôte et chez l’invité', dansH(() => brouillardActif()) === true && brouillardActif() === true && brouillardEnLigne === true);
    dansH(() => { for(const id of campsEnJeu()) if(camps[id].ia) etatIA(id).active = false; });   // ordinateurs immobiles
    const qJ = ents.find(e => e.camp === 'J' && e.type === 'qg'), VI = calculerVueLocale();
    verdict('invité : il reçoit le QG de l’hôte (rien n’est filtré sur le réseau), mais ne le voit pas, ne le connaît pas et ne l’affiche pas',
      !!qJ && !!VI && VI.equipe === equipeDe('I') && !entiteVue(VI, qJ) && !connueLocale(qJ) && !entitesAffichees().includes(qJ) && entitesAffichees().some(e => e.camp === 'I'), {qJ:!!qJ, VI:!!VI});
    verdict('hôte : de même, il n’affiche pas la base de l’invité', dansH(() => { const q = ents.find(e => e.camp === 'I' && e.type === 'qg'); calculerVueLocale(); return !!q && !entitesAffichees().includes(q) && entitesAffichees().some(e => e.camp === 'J'); }));
    // 2. Ordre de l'invité sur un ennemi inconnu : l'hôte en fait un déplacement.
    const u = ents.find(e => e.camp === 'I' && e.est === 'unite' && !e.mort && e.def.arme && !e.def.ouvrier && !e.def.avion && !e.def.collecteur)
      || (() => { const id = dansH(() => { const q = ents.find(e => e.camp === 'I' && e.type === 'qg'); const p = pointLibre(q.x, q.y + q.rayon + 60), x = creerUnite(Object.keys(UNITES).find(t => UNITES[t].arme && UNITES[t].forme === 'infanterie'), 'I', p.x, p.y); x.ordre = null; return x.id; }); return null; })();
    await attendre(() => ents.some(e => e.camp === 'I' && e.est === 'unite' && !e.mort && e.def.arme && !e.def.ouvrier && !e.def.avion && !e.def.collecteur), 15);
    const tireur = ents.find(e => e.camp === 'I' && e.est === 'unite' && !e.mort && e.def.arme && !e.def.ouvrier && !e.def.avion && !e.def.collecteur);
    if(!tireur || !qJ) verdict('invité : une unité armée pour l’essai', false);
    else {
      const res = ordonner({type:'droit', ids:[tireur.id], x:qJ.x, y:qJ.y, cibleId:qJ.id});
      const parti = await attendre(() => dansH(() => { const h = ents.find(e => e.id === tireur.id); return h && h.ordre && h.ordre.type; }), 15);
      const oH = dansH(() => { const h = ents.find(e => e.id === tireur.id), o = h && h.ordre; return o ? {type:o.type, cible:o.cible ? o.cible.id : null} : null; });
      verdict('invité : clic droit sur un ennemi inconnu → chez l’hôte, un déplacement, sans cible', parti && !!oH && oH.cible === null && oH.type !== 'attaquer', {res, oH});
      dansH(() => { const h = ents.find(e => e.id === tireur.id); if(h){ h.ordre = null; h.chemin = null; } });
    }
    // 3. Lanceur et satellite de l'invité.
    const pos = dansH(() => { camps.I.reserves = 9000; const q = ents.find(e => e.camp === 'I' && e.type === 'qg');
      let us = ents.find(e => e.camp === 'I' && e.type === 'usine' && !e.mort);
      const libre = type => { for(let d = 4; d < 16; d++) for(let dc = -d; dc <= d; dc++) for(let dr = -d; dr <= d; dr++) if(Math.max(Math.abs(dc), Math.abs(dr)) === d && emplacementValide(type, q.c + dc, q.r + dr, false)) return [q.c + dc, q.r + dr]; return null; };
      if(!us){ const p = libre('usine'); us = construireBatiment('I', 'usine', p[0], p[1], []); }
      us.enCours = false; us.progres = 1; us.pv = us.pvMax;
      return libre('lanceur'); });
    await attendre(() => ents.some(e => e.camp === 'I' && e.type === 'usine' && !e.enCours) && camps.I.reserves > 8000, 15);
    verdict('invité : le lanceur est dans sa liste de construction', batimentsConstructibles(faction('I')).includes('lanceur'));
    const rC = ordonner({type:'construire', bat:'lanceur', c:pos[0], r:pos[1]});
    const chantier = await attendre(() => dansH(() => ents.some(e => e.camp === 'I' && e.type === 'lanceur')), 15);
    verdict('invité : son ordre de construction du lanceur est accepté par l’hôte', chantier, rC);
    const idL = dansH(() => { const b = ents.find(e => e.camp === 'I' && e.type === 'lanceur'); if(b){ b.enCours = false; b.progres = 1; b.pv = b.pvMax; } return b ? b.id : null; });
    const vuFini = await attendre(() => { const b = invite.index.get(idL); return b && b.type === 'lanceur' && !b.enCours && b.sat; }, 15);
    verdict('invité : il reçoit le lanceur terminé (type transmis par le codec, état de satellites présent)', vuFini);
    const res0 = dansH(() => camps.I.reserves);
    const rS = ordonner({type:'lancerSatellite', id:idL});
    const commande = await attendre(() => dansH(() => { const b = ents.find(e => e.id === idL); return b && b.sat.fab === 1; }), 15);
    verdict('invité : son ordre « lancer un satellite » est accepté par l’hôte, 800 prélevés', commande && dansH(() => camps.I.reserves) <= res0 - 800 + 60, {rS, res0, res:dansH(() => camps.I.reserves)});
    const vuFab = await attendre(() => { const b = invite.index.get(idL); return b && b.sat.fab === 1 && b.sat.fabT > 0 && b.sat.fabT <= 45; }, 15);
    verdict('invité : il voit la préparation (1 en cours, secondes restantes)', vuFab, invite.index.get(idL) && invite.index.get(idL).sat);
    dansH(() => { const b = ents.find(e => e.id === idL); b.sat.fabT = 0.5; });
    const vuOrbite = await attendre(() => { const b = invite.index.get(idL); return b && b.sat.stock === 1 && b.sat.fab === 0; }, 15);
    const zI = zonesSatellites(equipeDe('I')), zJ = zonesSatellites(equipeDe('J')), zH = dansH(() => zonesSatellites(equipeDe('I')));
    verdict('invité : satellite en orbite ; une zone pour son équipe, aucune pour l’équipe de l’hôte ; même colonne que chez l’hôte', vuOrbite && zI.length === 1 && zJ.length === 0 && zH.length === 1 && ((zI[0].x === zH[0].x && Math.abs(zI[0].y - zH[0].y) <= 400) || (zI[0].x !== zH[0].x && Math.abs(zI[0].y - zH[0].y) > HAUT - 400)), {zI, zH});
    ordonner({type:'lancerSatellite', id:idL});
    const deuxieme = await attendre(() => dansH(() => { const b = ents.find(e => e.id === idL); return b && b.sat.stock + b.sat.fab === 2; }), 15);
    verdict('invité : son deuxième satellite est accepté par l’hôte (deux au total chez l’hôte)', deuxieme);
    await attendre(() => { const b = invite.index.get(idL); return b && b.sat.stock + b.sat.fab === 2; }, 15);
    const rT = ordonner({type:'lancerSatellite', id:idL});
    verdict('invité : troisième satellite refusé chez lui, avec le motif', rT && rT.ok === false && rT.motif === MOTIF_SATELLITES_PLEINS, rT);
    // 4. Sauvegarde par l'hôte, tout le monde quitte, reprise.
    const sv = JSON.parse(JSON.stringify(dansH(() => Sauvegarde.capturer('brouillard en ligne'))));
    const T1 = sv.meta.temps, satH = dansH(() => JSON.stringify(ents.find(e => e.id === idL).sat)), memH = dansH(() => Object.keys(memoireVue).sort().join());
    verdict('sauvegarde de l’hôte : réglage de brouillard dans le résumé, lanceur et satellites dans l’état', sv.meta.brouillard === true && sv.meta.enLigne === true && /"lanceur"/.test(JSON.stringify(sv.etat)), sv.meta);
    await attendre(() => dansH(() => temps) > T1 + 3, 30);
    pilote = false; echo.pret = false;
    try { await echo.salonInvite.quitter(); } catch(e){}
    try { await echo.salonHote.fermer(); } catch(e){}
    brouillardEnLigne = false;   // la reprise doit le remettre d'après la sauvegarde
    echo.reprise = sv;
    await lancerEcho(new URLSearchParams(location.search));
    echo.reprise = null;
    verdict('reprise : mode d’essai relancé depuis la sauvegarde', echo.pret === true && !echo.erreur, echo.erreur);
    verdict('reprise, hôte : brouillard actif, lanceur et satellites de la sauvegarde, équipes suivies en mémoire',
      dansH(() => brouillardActif() && JSON.stringify((ents.find(e => e.id === idL) || {}).sat) === satH && Object.keys(memoireVue).sort().join() === memH), {satH, memH});
    echo.piloteExterne = true; pilote = true;
    const vuInvite = await attendre(() => invite.courant && invite.courant.T > T1 + 1 && invite.index.get(idL) && invite.index.get(idL).sat, 30);
    const sI = invite.index.get(idL) && invite.index.get(idL).sat, sH = JSON.parse(satH);
    verdict('reprise, invité : brouillard actif, lanceur reçu avec ses satellites, zones de son équipe présentes',
      vuInvite && brouillardActif() === true && !!sI && sI.stock + sI.fab === sH.stock + sH.fab && (sI.stock === 0 || zonesSatellites(equipeDe('I')).length === sI.stock), {sI, sH});
    const Ta = dansH(() => temps);
    verdict('la partie reprise continue d’avancer', await attendre(() => dansH(() => temps) > Ta + 3, 30));
    verdict('aucun rejet en série chez l’invité', invite.resynchros === 0, {resynchros:invite.resynchros, rejetes:invite.rejetes});
  } catch(e){ verdict('essai sans erreur', false, e.message + ' | ' + String(e.stack || '').split('\n').slice(1, 3).join(' | ')); }
  arretPilote(); echo.piloteExterne = false;
  verdict('aucune erreur pendant les pas de jeu', !erreursPas.length, erreursPas);
  return finir();
}
window.testerBrouillardEnLigne = testerBrouillardEnLigne;
// <<< essais du lanceur de satellites

// >>> essais de la relecture du brouillard
// Corrections de la relecture indépendante du 2 décembre 2026 (un verdict au moins par correction).
function testerRelectureBrouillard(){
  const V = [], verdict = (nom, ok, detail) => V.push({nom, ok:!!ok, detail:ok ? undefined : detail});
  window.enregistrerVictoire = () => {};
  const etatAvant = {opt:optionBrouillard, ligne:brouillardEnLigne, ia:BROUILLARD.iaAveugle, gal:optionGaleries};
  const lancer = liste => {
    reinitialiserPartie(); prochainId = 1;
    demarrer(liste[0].faction, liste.map(k => ({id:k.id, faction:k.faction, equipe:k.equipe, ia:k.id !== 'J', niveau:k.id !== 'J' ? k.niveau : undefined})));
    for(const id of campsEnJeu()) etatIA(id).active = false;
  };
  const duel = [{id:'J', faction:'halden', equipe:'A', niveau:'normal'}, {id:'I', faction:'karsk', equipe:'B', niveau:'normal'}];
  const qgDe = c => ents.find(e => e.camp === c && e.type === 'qg' && !e.mort);
  const avancer = s => { for(let i = 0; i < Math.round(s*20); i++) miseAJour(0.05); };
  const caseLibre = (type, camp, d0) => { const q = qgDe(camp); for(let d = d0 || 4; d < 16; d++) for(let dc = -d; dc <= d; dc++) for(let dr = -d; dr <= d; dr++){
    if(Math.max(Math.abs(dc), Math.abs(dr)) === d && emplacementValide(type, q.c + dc, q.r + dr, false)) return [q.c + dc, q.r + dr]; } return null; };
  const poserFini = (type, camp) => { const p = caseLibre(type, camp), b = construireBatiment(camp, type, p[0], p[1], []); b.enCours = false; b.progres = 1; b.pv = b.pvMax; return b; };
  try {
    optionBrouillard = true; BROUILLARD.iaAveugle = false; optionGaleries = true;
    lancer(duel); avancer(1);
    const qI = qgDe('I');
    // ---------- 1. On ne bâtit pas dans le brouillard ----------
    { const pJ = caseLibre('caserne', 'J'), pL = caseLibre('caserne', 'I'), pO = [qI.c, qI.r]; camps.J.reserves = 9000;
      verdict('construction : vue près de chez soi, non vue près de la base adverse cachée ; l’ordinateur voyant n’est pas concerné',
        emplacementVu('J', 'caserne', pJ[0], pJ[1]) && !emplacementVu('J', 'caserne', pL[0], pL[1]) && !emplacementVu('J', 'caserne', pO[0], pO[1]) && emplacementVu('I', 'caserne', pJ[0], pJ[1]));
      const v1 = validerOrdre('J', {type:'construire', bat:'caserne', c:pL[0], r:pL[1]}), v2 = validerOrdre('J', {type:'construire', bat:'caserne', c:pO[0], r:pO[1]});
      verdict('ordre de bâtir dans le brouillard : même refus sur une case libre et sur une case occupée par l’adversaire (rien n’est appris)',
        v1.motif === MOTIF_HORS_DE_VUE && JSON.stringify(v1) === JSON.stringify(v2), [v1, v2]);
      const v3 = validerOrdre('J', {type:'construire', bat:'caserne', c:pJ[0], r:pJ[1]});
      verdict('ordre de bâtir en vue : accepté comme avant', !v3.motif, v3);
      optionBrouillard = false;
      const v4 = validerOrdre('J', {type:'construire', bat:'caserne', c:pL[0], r:pL[1]}), v5 = validerOrdre('J', {type:'construire', bat:'caserne', c:pO[0], r:pO[1]});
      verdict('décoché : la règle n’existe pas (case libre lointaine acceptée, case occupée « Emplacement impossible. »)', emplacementVu('J', 'caserne', pL[0], pL[1]) && !v4.motif && v5.motif === 'Emplacement impossible.', [v4, v5]);
      optionBrouillard = true; }
    // ---------- 2. Unité cachée : jamais désignée par l'aperçu de l'ordre ----------
    { const u = creerUnite('conscrit', 'I', qI.x + 150, qI.y + 150); calculerVueLocale();
      verdict('unité adverse cachée : trouvée sans filtre, ignorée avec le filtre du joueur local', entiteSous(u.x, u.y) === u && entiteSous(u.x, u.y, connueLocale) !== u && !connueLocale(u));
      verdict('la marque de l’invité passe par ce filtre (lu dans le code)', /entiteSous\(o\.x, o\.y, connueLocale\)/.test(String(retourOrdreLocal)) && /connueLocale\(cible\)/.test(String(retourOrdreLocal))); }
    // ---------- 3. Galerie adverse cachée ----------
    { const g = poserFini(FACTIONS[camps.I.faction].galerie, 'I'); calculerVueLocale();
      const m = ents.find(e => e.camp === 'J' && e.est === 'unite' && e.def.arme && !e.def.ouvrier) || creerUnite('conscrit', 'J', qgDe('J').x + 120, qgDe('J').y + 120);
      const o = {type:'droit', ids:[m.id], x:g.x, y:g.y, cibleId:g.id};
      const va = validerOrdre('J', o);
      verdict('galerie adverse fermée et jamais vue : pas de message « Galerie fermée » (il la révélerait)', galeriesActives() && galerieFermee(g) && !connueLocale(g) && !va.motif && !va.avis, va && {motif:va.motif, avis:va.avis});
      alertes.J = {t:temps, x:g.x, y:g.y};
      verdict('galerie jamais vue : la touche Espace n’y mène pas, et le départ de son missile est caché', !alerteMontrable(alertes.J) && departGalerieCache('I', g, g.x, g.y) === true && departGalerieCache('I', null, g.x, g.y) === true && departGalerieCache('J', g, g.x, g.y) === false);
      memoireVue.A = memoireVue.A || {}; memoireVue.A[g.id] = souvenirDe(g); calculerVueLocale();
      const vb = validerOrdre('J', o);
      verdict('galerie déjà vue (en mémoire) : message, touche Espace et départ du missile comme avant', connueLocale(g) && /Galerie fermée/.test(vb.avis || '') && alerteMontrable(alertes.J) && departGalerieCache('I', g, g.x, g.y) === false, vb && vb.avis);
      optionBrouillard = false; calculerVueLocale();
      verdict('décoché : alerte toujours montrable, départ jamais caché', alerteMontrable(alertes.J) && departGalerieCache('I', g, g.x, g.y) === false && pointVuLocal(g.x, g.y) === true);
      optionBrouillard = true;
      // Ordinateur aveugle : l'ouverture d'une galerie se fait sur le vrai tableau des entités.
      const vrais = ents, avant = empechementTirGalerie; let vu = null, apres = null;
      try {
        empechementTirGalerie = function(){ vu = ents === vrais; return avant.apply(this, arguments); };
        entsVraisIA = vrais; ents = vrais.filter(e => e.camp === 'I');
        const masque = ents; ouvrirGalerie(g, qgDe('J') ? 100 : 100, 100); apres = ents === masque;
      } finally { ents = vrais; entsVraisIA = null; empechementTirGalerie = avant; }
      verdict('ordinateur aveugle : la galerie s’ouvre sur le vrai tableau, puis le tableau réduit est remis', vu === true && apres === true, {vu, apres}); }
    // ---------- 4. Extracteurs ----------
    lancer(duel); avancer(1);
    { const pN = caseLibre('extracteur', 'I', 5), n = creerBatiment('extracteur', 'N', pN[0], pN[1], true);
      n.capture = {camp:'I', t:3, conteste:false}; calculerVueLocale();
      verdict('extracteur neutre hors de vue en cours de capture : ni anneau ni ligne de capture', vueLocale(n) && !pointVuLocal(n.x, n.y, n.rayon) && /Hors de vue/.test(ligneCaptureExtracteur(n)) && /pointVuLocal/.test(String(dessinerCaptures)), ligneCaptureExtracteur(n));
      const pV = caseLibre('extracteur', 'J', 4), nv = creerBatiment('extracteur', 'N', pV[0], pV[1], true);
      nv.capture = {camp:'I', t:3, conteste:false}; calculerVueLocale();
      verdict('extracteur neutre en vue : la capture est dite comme avant', pointVuLocal(nv.x, nv.y, nv.rayon) && /Capture en cours/.test(ligneCaptureExtracteur(nv)), ligneCaptureExtracteur(nv));
      n.capture = null; nv.capture = null;
      // Un extracteur à nous, loin de tout le reste, pris par l'adversaire.
      n.camp = 'J'; calculerVueLocale();
      const L0 = entitesAffichees();
      verdict('extracteur à nous, isolé : montré lui-même, sans copie', L0.includes(n) && L0.filter(e => e.id === n.id).length === 1);
      capturerExtracteur(n, 'I'); calculerVueLocale();
      const L1 = entitesAffichees(), s = L1.find(e => e.id === n.id);
      verdict('pris par l’adversaire hors de vue : il reste à l’écran, en souvenir, au camp qui l’a pris (il ne disparaît pas)', !vueLocale(n) && !L1.includes(n) && !!s && s.souvenir === true && s.camp === 'I', s && {souvenir:s.souvenir, camp:s.camp});
      avancer(1); calculerVueLocale();
      verdict('le souvenir tient au fil du jeu, et le moteur le connaît aussi (ordre d’attaque possible)', entitesAffichees().some(e => e.id === n.id && e.souvenir) && cibleConnue('J', n));
      // Un extracteur à nous détruit : pas de fantôme.
      nv.camp = 'J'; calculerVueLocale(); tuer(nv, null); calculerVueLocale();
      verdict('extracteur à nous détruit : aucune copie ne reste à l’écran', !entitesAffichees().some(e => e.id === nv.id && e.souvenir) && !(memoireVue.A && memoireVue.A[nv.id]), memoireVue.A && memoireVue.A[nv.id]);
      const sv = Sauvegarde.capturer('x'); let err = null; n.camp = 'J'; calculerVueLocale();
      const texte = JSON.stringify(Sauvegarde.capturer('marque')); reinitialiserPartie();
      try { Sauvegarde.restaurer(JSON.parse(texte)); enJeu = true; } catch(e){ err = e.message; }
      verdict('sauvegarde avec une marque « à nous » en mémoire : reprise acceptée', !err && !!sv, err); }
    // ---------- 5. Sauvegarde : compteurs du lanceur bornés ----------
    { const essai = f => { lancer(duel); avancer(1); const b = poserFini('lanceur', 'J'); f(b.sat); const t = JSON.stringify(Sauvegarde.capturer('x')); reinitialiserPartie();
        try { Sauvegarde.restaurer(JSON.parse(t)); enJeu = true; return 'acceptée'; } catch(e){ return e.message; } };
      const R = [essai(q => { q.stock = 99; }), essai(q => { q.stock = 1e9; }), essai(q => { q.fab = 2; q.fabT = -1e9; }), essai(q => { q.stock = 1.5; }), essai(q => { q.stock = 2; q.fab = 1; q.fabT = 5; }), essai(q => { q.fab = 1; q.fabT = 46; })];
      verdict('sauvegarde modifiée (99 satellites, un milliard, délai négatif, demi-satellite, trois au total, délai trop long) : refusée à chaque fois', R.every(r => /lanceur illisible/.test(r)), R);
      verdict('sauvegarde honnête (un en orbite, un en préparation) : acceptée', essai(q => { q.stock = 1; q.fab = 1; q.fabT = 20; }) === 'acceptée'); }
    // ---------- 6. Équipe de plus de quatre camps : aucun satellite sur celui d'un coéquipier ----------
    if(CARTE.id === 'couronneVarenne'){
      const ids = ['J', 'I', 'K', 'L', 'M', 'O', 'P', 'Q'], A = ['J', 'K', 'L', 'M', 'O', 'P', 'Q'];
      lancer(ids.map((id, i) => ({id, faction:i % 2 ? 'karsk' : 'halden', equipe:id === 'I' ? 'B' : 'A', niveau:'normal'})));
      for(const id of A){ poserFini('lanceur', id).sat.stock = 2; }
      const Z = zonesSatellites('A'), cles = new Set(Z.map(z => z.x + ':' + Math.round(z.y)));
      verdict('sept camps dans une équipe, deux satellites chacun : quatorze zones, toutes différentes', Z.length === 14 && cles.size === 14, [Z.length, cles.size]);
    }
    { lancer([{id:'J', faction:'halden', equipe:'A', niveau:'normal'}, {id:'I', faction:'karsk', equipe:'B', niveau:'normal'}, {id:'K', faction:'karsk', equipe:'A', niveau:'normal'}, {id:'L', faction:'halden', equipe:'B', niveau:'normal'}]);
      const bk = poserFini('lanceur', 'K'); bk.sat.stock = 1; const P = parcoursSatellite(), z = zonesSatellites('A')[0], att = zoneSatellite(temps, 1/8);
      verdict('jusqu’à quatre camps par équipe : le décalage reste d’un huitième de tour par camp', !!z && z.x === att.x && z.y === att.y && P.tour > 0, [z, att]); }
  } catch(e){ verdict('essai sans erreur', false, e.message + ' | ' + String(e.stack || '').split('\n').slice(1, 3).join(' | ')); }
  finally {
    optionBrouillard = etatAvant.opt; brouillardEnLigne = etatAvant.ligne; BROUILLARD.iaAveugle = etatAvant.ia; optionGaleries = etatAvant.gal;
    try { reinitialiserPartie(); } catch(e){}
  }
  return {carte:CARTE.id, verdicts:V, reussis:V.filter(v => v.ok).length + ' / ' + V.length, echecs:V.filter(v => !v.ok)};
}
window.testerRelectureBrouillard = testerRelectureBrouillard;
// <<< essais de la relecture du brouillard

// >>> essais de la fusée du lanceur
// 3 décembre 2026 : la fusée du lanceur de satellites se construit étage par étage puis décolle (rendu seulement ;
// la règle « satellite en orbite au bout de 45 s » ne change pas : voir testerSatellites).
function testerFusee(){
  const V = [], verdict = (nom, ok, detail) => V.push({nom, ok:!!ok, detail:ok ? undefined : detail});
  try {
    const RB = window.R3D && R3D.Batiments, T = BATIMENTS.lanceur.satellite.temps, F = RB.FUSEE, p = (fab, fabT) => RB.poseFusee({stock:0, fab, fabT}, T);
    const vide = e => e[0] === 0 && e[1] === 0 && e[2] === 0;
    verdict('rien en préparation : table vide (aussi pour un souvenir, un lanceur plein ou un état absent)', vide(p(0, 0).etages) && vide(RB.poseFusee({stock:2, fab:0, fabT:0}, T).etages) && vide(RB.poseFusee(null, T).etages) && vide(RB.poseFusee(undefined, T).etages));
    verdict('commande à l’instant : rien encore sur la table', vide(p(1, T).etages) && p(1, T).hauteur === 0);
    const tiers = (T - F.pret)/3, a = p(1, T - tiers/2), b = p(1, T - tiers), c = p(1, T - 1.5*tiers), d = p(1, T - 2.5*tiers);
    verdict('construction : le premier étage grandit seul, puis le deuxième, puis la coiffe', Math.abs(a.etages[0] - 0.5) < 1e-9 && a.etages[1] === 0 && Math.abs(b.etages[0] - 1) < 1e-9 && b.etages[1] < 1e-9 && c.etages[0] === 1 && Math.abs(c.etages[1] - 0.5) < 1e-9 && c.etages[2] === 0 && d.etages[1] === 1 && Math.abs(d.etages[2] - 0.5) < 1e-9, [a.etages, b.etages, c.etages, d.etages]);
    const pret = p(1, F.pret);
    verdict('fusée complète ' + F.pret + ' s avant la fin, encore posée et sans fumée', pret.etages.every(e => e === 1) && pret.hauteur === 0 && pret.fumee === false && pret.echelle === 1, pret);
    verdict('fumée au pied ' + F.fumee + ' s avant la fin, fusée toujours posée jusqu’à ' + F.decollage + ' s', p(1, F.fumee).fumee === true && p(1, F.fumee + 0.1).fumee === false && p(1, F.decollage).hauteur === 0 && p(1, F.decollage + 1).hauteur === 0);
    const m1 = p(1, F.decollage/2), m2 = p(1, 0.01);
    verdict('décollage : elle monte de plus en plus vite et disparaît en haut juste avant la mise en orbite', Math.abs(m1.hauteur - F.hauteur/4) < 1e-6 && m1.echelle === 1 && m2.hauteur > F.hauteur*0.99 && m2.echelle < 0.05 && F.hauteur >= 1300, [m1, m2]);
    let mono = true, av = p(1, T);
    for(let r = T; r >= 0; r -= 0.25){ const x = p(1, r); if(x.hauteur < av.hauteur - 1e-9 || x.etages.some((e, i) => e < av.etages[i] - 1e-9)) mono = false; av = x; }
    verdict('du début à la fin, rien ne recule (étages et hauteur ne font que croître)', mono);
    verdict('deuxième satellite en attente : même pose que pour un seul (une fusée à la fois)', JSON.stringify(p(2, 20)) === JSON.stringify(p(1, 20)));
    verdict('valeurs hors bornes sans erreur (délai négatif, trop long, illisible)', p(1, -5).hauteur > 0 && vide(p(1, 999).etages) && Number.isFinite(p(1, NaN).hauteur));
    verdict('la règle ne bouge pas : préparation de ' + T + ' s, décollage dans ce délai', T === 45 && F.decollage < F.fumee && F.fumee < F.pret && F.pret < T, F);
    { let err = null, A = null; try { A = RB.animsModele('lanceur', 'J'); } catch(e){ err = e.message; }
      const F = (A || []).filter(x => x.type === 'fusee');
      verdict('modèle 3D : la fusée est faite de trois étages animés (0, 1, 2), chacun avec sa géométrie', !err && F.length === 3 && F.map(x => x.etage).join() === '0,1,2' && F.every(x => x.geos), err || A); }
  } catch(e){ verdict('essai sans erreur', false, e.message + ' | ' + String(e.stack || '').split('\n').slice(1, 3).join(' | ')); }
  return {verdicts:V, reussis:V.filter(v => v.ok).length + ' / ' + V.length, echecs:V.filter(v => !v.ok)};
}
window.testerFusee = testerFusee;
// <<< essais de la fusée du lanceur
// >>> essais des collecteurs qui ne se touchent plus
// 3 décembre 2026 (?v=58) : places réservées au champ, quais réservés au dépôt, écart en route (REGLES_COLLECTE).
// « Contact » : deux collecteurs du joueur dont les cercles se recouvrent de plus d'un demi-pixel, compté à chaque
// pas de 0,05 s. Chaque scène est jouée avec la règle et, pour comparer, sans elle (REGLES_COLLECTE.places = false).
function testerCollecteurs(){
  const V = [], verdict = (nom, ok, detail) => V.push({nom, ok:!!ok, detail:ok ? undefined : detail});
  window.enregistrerVictoire = () => {};
  const duel = [{id:'J', faction:'halden', equipe:'A', niveau:'normal'}, {id:'I', faction:'karsk', equipe:'B', niveau:'normal'}];
  const lancer = () => {
    reinitialiserPartie(); prochainId = 1;
    demarrer(duel[0].faction, duel.map(k => ({id:k.id, faction:k.faction, equipe:k.equipe, ia:k.id !== 'J', niveau:k.id !== 'J' ? k.niveau : undefined})));
    for(const id of campsEnJeu()) etatIA(id).active = false;
  };
  const cols = () => ents.filter(e => e.est === 'unite' && e.def.collecteur && e.camp === 'J' && !e.mort);
  // Joue « secondes » de partie ; rend contacts, recouvrement maximal, récolte et livraisons par collecteur.
  const jouer = (secondes) => {
    const r = {contacts:0, pire:0, livraisons:{}}, r0 = camps.J.reserves, avant = new Map();
    for(let s = 0; s < Math.round(secondes*20); s++){
      for(const c of cols()) avant.set(c.id, c.charge);
      miseAJour(0.05);
      const L = cols();
      for(const c of L){ if((avant.get(c.id) || 0) > 0 && c.charge === 0) r.livraisons[c.id] = (r.livraisons[c.id] || 0) + 1; }
      for(let i = 0; i < L.length; i++) for(let j = i + 1; j < L.length; j++){
        const d = Math.hypot(L[i].x - L[j].x, L[i].y - L[j].y), m = L[i].rayon + L[j].rayon;
        if(d < m - 0.5){ r.contacts++; r.pire = Math.max(r.pire, m - d); }
      }
    }
    r.recolte = camps.J.reserves - r0; r.pire = +r.pire.toFixed(1); r.nb = cols().length;
    return r;
  };
  const scene = (regle, enPlus, secondes, memeChamp) => {
    lancer(); REGLES_COLLECTE.places = regle;
    const q = ents.find(e => e.camp === 'J' && e.type === 'qg');
    for(let i = 0; i < enPlus; i++) creerUnite('collecteur', 'J', q.x - 100 + (i % 6)*40, q.y + 110 + Math.floor(i/6)*40);
    if(memeChamp){ const n = noeudProche(q); for(const c of cols()) c.ordre = ordreRecolte(n); }
    const r = jouer(secondes);
    r.places = cols().map(c => c.ordre && c.ordre.type === 'recolter' ? [noeuds.indexOf(c.ordre.noeud), c.ordre.pl] : null);
    return r;
  };
  const M = {};   // mesures brutes (contacts et récolte, avec et sans la règle), pour les notes
  try {
    // 1. Géométrie : fonctions pures.
    const n0 = {x:1000, y:1000}, P = placesChamp(n0), ecart = L => { let m = Infinity; for(let i = 0; i < L.length; i++) for(let j = i + 1; j < L.length; j++) m = Math.min(m, Math.hypot(L[i].x - L[j].x, L[i].y - L[j].y)); return m; };
    verdict('champ : 14 places (6 puis 8), jamais à moins de 40 px l’une de l’autre (deux collecteurs font 30 px)', P.length === 14 && P.filter(x => x.rang === 0).length === 6 && ecart(P) >= 40, {n:P.length, ecart:ecart(P)});
    verdict('champ : les six premières places sont dans l’ancienne zone de chargement (44 px du centre)', P.filter(x => x.rang === 0).every(x => Math.hypot(x.x - n0.x, x.y - n0.y) <= COLLECTE_DIST + 14));
    lancer();
    const q = ents.find(e => e.camp === 'J' && e.type === 'qg'), Q = quaisDepot(q), h = q.def.taille*TUILE/2;
    verdict('dépôt : des quais sur les quatre murs, hors du bâtiment, à portée de déchargement, à 38 px au moins l’un de l’autre',
      Q.length >= 8 && ecart(Q) >= 38 && Q.every(x => Math.max(Math.abs(x.x - q.x), Math.abs(x.y - q.y)) > h + 15 && distBord(x, q) <= COLLECTE_DEPOT), {n:Q.length, ecart:ecart(Q)});
    verdict('choix d’une place : la plus proche qui soit libre ; -1 quand tout est pris', (() => {
      const u = {x:n0.x + 60, y:n0.y}, L = P.map(x => ({x:x.x - n0.x + q.x, y:x.y - n0.y + q.y + 200, rang:x.rang})), v = {x:L[0].x + 5, y:L[0].y};
      return choisirPlace(v, L, () => false) === 0 && choisirPlace(v, L, k => k === 0) !== 0 && choisirPlace(v, L, () => true) === -1; })());
    // 2. Deux collecteurs (début de partie), 5 minutes.
    const a2 = scene(true, 0, 300), b2 = scene(false, 0, 300);
    M.deux = {contactsAvec:a2.contacts, contactsSans:b2.contacts, recolteAvec:a2.recolte, recolteSans:b2.recolte};
    verdict('deux collecteurs, 5 min : aucun contact ou presque (40 au plus ; dix mesures du 3 décembre : de 0 à 13, contre 76 à 5 675 sans la règle)', a2.contacts <= 40 && a2.nb === 2, a2);
    verdict('deux collecteurs : pas moins de récolte qu’avant', a2.recolte >= b2.recolte, {avec:a2.recolte, sans:b2.recolte});
    // 3. Six collecteurs, 5 minutes.
    const a6 = scene(true, 4, 300), b6 = scene(false, 4, 300);
    M.six = {contactsAvec:a6.contacts, contactsSans:b6.contacts, recolteAvec:a6.recolte, recolteSans:b6.recolte, pire:a6.pire};
    verdict('six collecteurs, 5 min : cinq fois moins de contacts que sans la règle, et moins de 1 000 (dix mesures du 3 décembre : de 301 à 735, contre 5 589 à 7 435)', a6.contacts*5 <= b6.contacts && a6.contacts < 1000 && a6.nb === 6, {avec:a6.contacts, sans:b6.contacts, pire:a6.pire});
    verdict('six collecteurs : la scène de comparaison (sans la règle) montre bien le défaut (plus de 1 500 contacts)', b6.contacts > 1500, {sans:b6.contacts});
    verdict('six collecteurs : pas moins de récolte qu’avant, et chacun livre au moins cinq fois', a6.recolte >= b6.recolte && Object.keys(a6.livraisons).length === 6 && Object.values(a6.livraisons).every(x => x >= 5), {avec:a6.recolte, sans:b6.recolte, livraisons:a6.livraisons});
    verdict('six collecteurs : sur un même champ, jamais deux fois la même place', (() => { const vus = new Set(); for(const x of a6.places){ if(!x || x[1] <= 0) continue; const k = x.join(':'); if(vus.has(k)) return false; vus.add(k); } return a6.places.every(x => x && x[1] > 0); })(), a6.places);
    // 4. Seize collecteurs sur un seul champ (plus que de places) : personne ne reste bloqué.
    const a16 = scene(true, 14, 300, true);
    M.seize = {contactsAvec:a16.contacts, recolteAvec:a16.recolte};
    verdict('seize collecteurs sur un seul champ : chacun livre au moins une fois (pas de blocage)', a16.nb === 16 && Object.keys(a16.livraisons).length === 16, {nb:a16.nb, livrent:Object.keys(a16.livraisons).length, contacts:a16.contacts});
    // 5. Dépôt indisponible en route (ici : remis en chantier) : le collecteur attend, puis reprend un quai et livre.
    lancer(); REGLES_COLLECTE.places = true;
    { const c = cols()[0], q1 = ents.find(e => e.camp === 'J' && e.type === 'qg');
      for(let i = 0; i < 1200 && !(c.travaille && c.ordre && !c.ordre.retour); i++) miseAJour(0.05);   // jusqu'au champ
      c.charge = c.def.capacite; for(let i = 0; i < 20; i++) miseAJour(0.05);
      const avait = !!(c.ordre && c.ordre.retour && c.ordre.qd === q1.id);
      q1.enCours = true; for(let i = 0; i < 20; i++) miseAJour(0.05);
      const attend = c.attenteDepot === true;
      q1.enCours = false; for(let i = 0; i < 600 && c.charge > 0; i++) miseAJour(0.05);
      verdict('dépôt indisponible en route : le collecteur attend sans erreur, puis livre quand le dépôt revient', avait && attend && c.charge === 0, {avait, attend, charge:c.charge}); }
    // 6. Unités du joueur arrêtées sur le passage (11 décembre 2026) : dix chars posés à 20 s entre le QG et le champ le
    //    plus proche. Avant la correction, un ou deux collecteurs pleins restaient figés devant le QG jusqu'à la fin de la
    //    partie (100 de minerai livré en 4 min, contre 1 850 sans les chars). La même scène sans la règle
    //    BLOCAGE_COLLECTE (durée infinie) doit montrer le défaut, sinon l'essai ne prouve rien.
    const barrage = (sansRegle) => {
      const duree0 = BLOCAGE_COLLECTE.duree;
      try {
        lancer(); REGLES_COLLECTE.places = true; if(sansRegle) BLOCAGE_COLLECTE.duree = Infinity;
        const q = ents.find(e => e.camp === 'J' && e.type === 'qg'), n = noeudProche(q);
        for(let i = 0; i < 400; i++) miseAJour(0.05);
        for(let k = 0; k < 10; k++){ const f = 0.25 + 0.5*k/9;
          const u = creerUnite('bastion', 'J', q.x + (n.x - q.x)*f + ((k%3) - 1)*22, q.y + (n.y - q.y)*f + (k%2 ? 14 : -14)); u.angle = u.angleT = 0; }
        const r0 = camps.J.reserves, suivi = new Map(); let figes = 0;
        for(let s = 0; s < 220*20; s++){
          miseAJour(0.05);
          if(s % 20) continue;
          for(const c of cols()){
            const h = suivi.get(c.id) || []; h.push([c.x, c.y, c.charge || 0]); if(h.length > 21) h.shift(); suivi.set(c.id, h);
            if(h.length === 21 && !h.signale && (c.charge || 0) > 0 && h.every(p => Math.hypot(p[0] - c.x, p[1] - c.y) < 6 && p[2] === h[0][2])){ h.signale = true; figes++; }
          }
        }
        return {livre:Math.round(camps.J.reserves - r0), figes};
      } finally { BLOCAGE_COLLECTE.duree = duree0; }
    };
    { const avec = barrage(false), sans = barrage(true); M.barrage = {avec, sans};
      verdict('chars du joueur sur le passage : aucun collecteur plein figé 20 s, et plus de 1 000 de minerai livré en 220 s', avec.figes === 0 && avec.livre > 1000, avec);
      verdict('chars du joueur sur le passage : la même scène sans la règle montre le défaut (un collecteur figé, et au moins 30 % de minerai en moins ; mesure du 11 décembre : 850 contre 1 550)', sans.figes > 0 && sans.livre <= avec.livre*0.7, {sans, avec}); }
  } catch(e){ verdict('essai sans erreur', false, e.message + ' | ' + String(e.stack || '').split('\n').slice(1, 3).join(' | ')); }
  REGLES_COLLECTE.places = true;
  return {verdicts:V, reussis:V.filter(v => v.ok).length + ' / ' + V.length, echecs:V.filter(v => !v.ok), mesures:M};
}
window.testerCollecteurs = testerCollecteurs;
// <<< essais des collecteurs qui ne se touchent plus

// ---------------------------------------------------------------------
//  Bâtiments d'IA, lot 1 (9 décembre 2026, version 61) : centrale, laboratoire d'IA, centre de données ; électricité
//  (capacité par camp) et données (stock par camp). Page ?verif, n'importe quelle carte ; sur Port-Calmes, en plus,
//  l'empreinte du duel de référence avec l'option cochée. Option, grille et fonctions remises en place à la fin.
//  Trois mutations (bonus de l'eau retiré, ordre des coupures inversé, données produites à l'arrêt) doivent chacune
//  faire échouer leur contrôle, témoin intact avant et après.
//  Lot IA 2 (9 décembre 2026, version 64), section 11 : générations de modèles (commande, paiement, recherche, pause,
//  laboratoire détruit), électricité du modèle (redescente et remontée), sources de données (unités détruites, pompes,
//  satellites), sauvegarde et refus, jamais en ligne, huit mutations de plus.
//  Lot IA 3 (10 décembre 2026, version 65), section 12 : attaques et défenses des modèles. Chiffres de la table,
//  pare-feu (fonction pure et en partie), génération EN SERVICE, paiement et recharge, chaque effet et sa fin (black-out
//  sur pompe, caserne, défense, centrale, batterie, radar, lanceur, laboratoire ; vol, brouillage, prise de contrôle,
//  black-out de zone), règles communes (QG, galerie fermée, chantier, déjà touché, protection de 90 s, brouillard,
//  parade physique), Redémarrer et Couper un vol, sauvegarde, reprise et refus un par un, jamais en ligne ni sans le
//  réglage, affichage en fonctions pures, seize mutations de plus (chacune fait échouer SON contrôle). Aucune simulation
//  longue : les durées sont posées à la main. La section a son propre try / finally : une erreur y devient un verdict en
//  échec, sans empêcher la section 10 ; elle remet option, brouillard, galeries, mode réseau, mode de visée, notifier,
//  productionCentrale et règle des quais comme elle les a trouvés.
//  Lot IA 4 (11 décembre 2026, version 66), section 13 : dérive des modèles et garde-fous. Chiffres, fonctions pures,
//  hausse due au modèle EN SERVICE et à chaque attaque, garde-fous (paiement, laboratoire occupé, pause, perte, niveaux),
//  avertissements à 60 et 85, incident à 100 (bâtiments touchés, jamais le QG, attaques coupées, Redémarrer refusé,
//  fin et retour à 50), sauvegarde, reprise et refus un par un, jamais en ligne ni sans le réglage, textes, quatorze
//  mutations. Même organisation que la section 12 (son propre try / finally).
function testerBatimentsIA(){
  const V = [], verdict = (nom, ok, detail) => V.push({nom, ok:!!ok, detail:ok ? undefined : detail});
  window.enregistrerVictoire = () => {};
  const etatAvant = {opt:optionCalcul, brou:optionBrouillard, gal:optionGaleries, mr:modeReseau, onglet:ongletFab};
  const originaux = {notifier:window.notifier, productionCentrale:window.productionCentrale, repartirCourant:window.repartirCourant, bilanElectricite:window.bilanElectricite,
    // (lot IA 2) fonctions mutées ou observées par la section 11 et la section 9
    generationServie:window.generationServie, avancerRecherche:window.avancerRecherche, commanderRecherche:window.commanderRecherche, empechementRecherche:window.empechementRecherche,
    crediterDestruction:window.crediterDestruction, sourcesDonnees:window.sourcesDonnees, tuer:window.tuer, majCalcul:window.majCalcul,
    // (lot IA 3) fonctions mutées par la section 12
    capturerExtracteur:window.capturerExtracteur, dansAura:window.dansAura,
    multiplicateurPareFeu:window.multiplicateurPareFeu, empechementCibleAttaque:window.empechementCibleAttaque, empechementAttaque:window.empechementAttaque, lancerAttaque:window.lancerAttaque,
    prelevementVol:window.prelevementVol, lancerDefenseModele:window.lancerDefenseModele, majBatiment:window.majBatiment, majAttaques:window.majAttaques, radarsActifs:window.radarsActifs};
  const typeUnite = Object.keys(UNITES).find(t => UNITES[t].arme && !UNITES[t].avion && UNITES[t].forme !== 'helico' && !UNITES[t].ouvrier && !UNITES[t].collecteur);
  const grilleTouchee = [];   // [indice, valeur d'origine] des cases d'eau posées pour l'essai
  const lancer = liste => {
    reinitialiserPartie(); prochainId = 1;
    demarrer(liste[0].faction, liste.map(k => ({id:k.id, faction:k.faction, equipe:k.equipe, ia:k.id !== 'J', niveau:k.id !== 'J' ? k.niveau : undefined})));
    for(const id of campsEnJeu()) etatIA(id).active = false;   // ordinateurs immobiles : scènes posées à la main
  };
  const duel = [{id:'J', faction:'halden', equipe:'A', niveau:'normal'}, {id:'I', faction:'karsk', equipe:'B', niveau:'normal'}];
  const qgDe = c => ents.find(e => e.camp === c && e.type === 'qg' && !e.mort);
  const avancer = s => { for(let i = 0; i < Math.round(s*20); i++) miseAJour(0.05); };
  const caseLibre = (type, camp) => { const q = qgDe(camp); for(let d = 4; d < 20; d++) for(let dc = -d; dc <= d; dc++) for(let dr = -d; dr <= d; dr++){
    if(Math.max(Math.abs(dc), Math.abs(dr)) === d && emplacementValide(type, q.c + dc, q.r + dr, false)) return [q.c + dc, q.r + dr]; } return null; };
  const fini = b => { b.enCours = false; b.progres = 1; b.pv = b.pvMax; return b; };
  const poserFini = (type, camp) => { const p = caseLibre(type, camp), b = construireBatiment(camp, type, p[0], p[1], []); return fini(b); };
  const ordre = (camp, type) => { const p = caseLibre(type, camp); return p ? executerOrdre(camp, {type:'construire', bat:type, c:p[0], r:p[1]}) : {ok:false, motif:'aucune case libre'}; };
  const dernier = (camp, type) => ents.filter(e => e.camp === camp && e.type === type && !e.mort).slice(-1)[0];
  const Ce = BATIMENTS.centrale, La = BATIMENTS.laboratoire, Cd = BATIMENTS.centreDonnees;
  // Emplacement de centrale où aucune case d'eau n'est à moins de 6 cases (pour poser une eau d'essai à 3 puis à 4 cases).
  const emplacementSec = () => { for(let r = 2; r < LIGNES - 12; r++) for(let c = 2; c < COLS - 12; c++){
    if(!emplacementValide('centrale', c, r, false)) continue;
    let eau = false; for(let rr = r - 6; rr < r + 9 && !eau; rr++) for(let cc = c - 6; cc < c + 9 && !eau; cc++) if(rr >= 0 && cc >= 0 && rr < LIGNES && cc < COLS && grille[rr*COLS + cc] === 1) eau = true;
    if(!eau && grille[(r + 1)*COLS + c + 3 + 2] === 0 && grille[(r + 1)*COLS + c + 3 + 3] === 0) return [c, r]; } return null; };
  const poserEau = k => { grilleTouchee.push([k, grille[k]]); grille[k] = 1; };
  const rendreGrille = () => { while(grilleTouchee.length){ const [k, v] = grilleTouchee.pop(); grille[k] = v; } };
  // Contrôles rejoués par les mutations (chacun rend vrai quand la règle tient).
  const ctrlEau = () => { const p = emplacementSec(); if(!p) return null; const fausse = {def:Ce, c:p[0], r:p[1]};
    const sec = productionCentrale(fausse); poserEau((p[1] + 1)*COLS + p[0] + 3 + 2); const pres = productionCentrale(fausse); rendreGrille();
    poserEau((p[1] + 1)*COLS + p[0] + 3 + 3); const loin = productionCentrale(fausse); rendreGrille();
    return sec === 5 && pres === 8 && loin === 5; };
  const ctrlOrdre = () => { const K = [{id:9, genre:'centre', besoin:3}, {id:3, genre:'laboratoire', besoin:2}, {id:7, genre:'centre', besoin:3}], s = (p) => [...repartirCourant(p, K)].sort((a, b) => a - b).join(',');
    return s(8) === '3,7,9' && s(13) === '3,7,9' && s(5) === '3,7' && s(4) === '3' && s(3) === '3' && s(2) === '3' && s(1) === '' && s(0) === ''; };
  // Règle du laboratoire (9 décembre 2026) : sans laboratoire servi, aucun centre ne tourne, même avec du courant.
  const ctrlLabo = () => { const C2 = [{id:7, genre:'centre', besoin:3}, {id:9, genre:'centre', besoin:3}], s = (p, K) => [...repartirCourant(p, K)].sort((a, b) => a - b).join(',');
    return s(13, C2) === '' && s(100, C2.slice(0, 1)) === '' && s(13, C2.concat([{id:3, genre:'laboratoire', besoin:2}])) === '3,7,9' && s(1, C2.concat([{id:3, genre:'laboratoire', besoin:2}])) === ''; };
  const ctrlArret = () => { lancer(duel); camps.J.reserves = 9000; poserFini('usine', 'J'); const c = poserFini('centrale', 'J'); poserFini('laboratoire', 'J'); poserFini('centreDonnees', 'J');
    tuer(c, null); const d0 = camps.J.donnees; avancer(3); return camps.J.donnees === d0 && bilanElectricite('J').debit === 0; };
  try {
    optionBrouillard = false; optionGaleries = false;
    // ---------- 1. Option décochée : rien de ce lot ----------
    optionCalcul = false;
    lancer(duel); poserFini('usine', 'J'); camps.J.reserves = 9000;
    const ongletAvant = elementsOnglet('batiments').map(i => i.type).join();
    { const n0 = ents.length, r = ordre('J', 'centrale');
      verdict('option décochée : bâtiments d’IA absents des listes des deux camps et de la barre (quatre onglets), ordre de construction refusé, rien de prélevé, aucun stock de données',
        ['halden', 'karsk'].every(f => TYPES_CALCUL.every(t => !batimentsConstructibles(FACTIONS[f]).includes(t))) && ongletsFabVisibles().length === 4 && ongletsFabVisibles().every(o => o.cle !== 'calcul')
        && r.ok === false && camps.J.reserves === 9000 && ents.length === n0 && campsEnJeu().every(id => !('donnees' in camps[id])), r);
      verdict('les trois bâtiments ne sont pas énumérables : tables du jeu en ligne et du codec d’avant inchangées',
        TYPES_CALCUL.every(t => !Object.keys(BATIMENTS).includes(t)) && tablesReseau().batiments.join() === Object.keys(BATIMENTS).join()
        && tablesReseau().batimentsCodec.join() === Object.keys(BATIMENTS).concat(['extracteur', 'immeuble', 'lanceur']).join(), tablesReseau().batimentsCodec);
      const sv = Sauvegarde.capturer('sans');
      verdict('option décochée : la sauvegarde ne porte ni le réglage ni de stock de données', !('batimentsIA' in sv.meta) && !JSON.stringify(sv.etat).includes('"donnees"'), sv.meta);
      poserFini('centrale', 'J'); poserFini('laboratoire', 'J'); avancer(3);
      verdict('option décochée, bâtiments posés de force : aucun stock de données créé (la mise à jour ne tourne pas)', campsEnJeu().every(id => !('donnees' in camps[id])));
      const o0 = ongletFab; choisirOngletFab('calcul');
      verdict('option décochée : l’onglet « IA » ne peut pas être choisi', ongletFab === o0, ongletFab); }
    // ---------- 2. Option cochée : chiffres, listes, onglet ----------
    optionCalcul = true;
    lancer(duel);
    verdict('chiffres du cahier : centrale 600, 35 s, 1 400 PV, après l’usine ; laboratoire 700, 35 s, 1 200 PV, après la centrale, 1 par camp ; centre de données 500, 25 s, 900 PV, après le laboratoire, 2 par camp ; électricité +5 (+3 près de l’eau, décision du propriétaire du 9 décembre 2026 : deux centrales loin de l’eau), −2, −3 ; données 0,5 et 1 par seconde',
      Ce.cout === 600 && Ce.temps === 35 && Ce.pv === 1400 && Ce.requiert === 'usine' && !Ce.calcul.limite && Ce.calcul.production === 5 && Ce.calcul.bonusEau === 3
      && La.cout === 700 && La.temps === 35 && La.pv === 1200 && La.requiert === 'centrale' && La.calcul.limite === 1 && La.calcul.besoin === 2 && La.calcul.donnees === 0.5
      && Cd.cout === 500 && Cd.temps === 25 && Cd.pv === 900 && Cd.requiert === 'laboratoire' && Cd.calcul.limite === 2 && Cd.calcul.besoin === 3 && Cd.calcul.donnees === 1);
    { const lh = batimentsConstructibles(FACTIONS.halden), lk = batimentsConstructibles(FACTIONS.karsk);
      verdict('option cochée : les trois bâtiments en fin de liste pour Halden et Karsk ; cinq onglets, l’onglet « IA » les montre, l’onglet Bâtiments est celui d’avant',
        lh.slice(-3).join() === TYPES_CALCUL.join() && lk.slice(-3).join() === TYPES_CALCUL.join() && ongletsFabVisibles().length === 5
        && elementsOnglet('calcul').map(i => i.type).join() === TYPES_CALCUL.join() && elementsOnglet('batiments').map(i => i.type).join() === ongletAvant, [lh, elementsOnglet('batiments').map(i => i.type)]);
      verdict('départ : stock de données à 0 pour chaque camp, électricité 0 / 0', campsEnJeu().every(id => camps[id].donnees === 0) && bilanElectricite('J').produit === 0 && bilanElectricite('J').demande === 0);
      choisirOngletFab('calcul'); const choisi = ongletFab; choisirOngletFab('batiments');
      verdict('option cochée : l’onglet « IA » se choisit', choisi === 'calcul', choisi); }
    // ---------- 3. Construction, conditions et limites ----------
    camps.J.reserves = 20000;
    { let r = ordre('J', 'centrale');
      verdict('sans usine : centrale refusée, rien de prélevé', r.ok === false && /Usine de blindés/.test(r.motif) && camps.J.reserves === 20000, r);
      poserFini('usine', 'J'); camps.J.reserves = 20000;
      r = ordre('J', 'laboratoire');
      verdict('sans centrale : laboratoire refusé', r.ok === false && /Centrale/.test(r.motif) && camps.J.reserves === 20000, r);
      r = ordre('J', 'centrale'); const c1 = dernier('J', 'centrale');
      verdict('avec l’usine : centrale en chantier, 600 prélevés', r.ok === true && !!c1 && c1.enCours === true && camps.J.reserves === 19400, r);
      r = ordre('J', 'laboratoire');
      verdict('centrale encore en chantier : laboratoire refusé', r.ok === false && camps.J.reserves === 19400, r);
      fini(c1);
      r = ordre('J', 'laboratoire'); const l1 = dernier('J', 'laboratoire');
      verdict('centrale finie : laboratoire en chantier, 700 prélevés', r.ok === true && !!l1 && l1.enCours === true && camps.J.reserves === 18700, r);
      r = ordre('J', 'laboratoire');
      verdict('un seul laboratoire par camp, chantier compris : le second est refusé, rien de prélevé', r.ok === false && r.motif === MOTIFS_LIMITE_CALCUL.laboratoire && camps.J.reserves === 18700, r);
      verdict('barre de construction : le bouton du laboratoire donne la limite', etatFab({genre:'batiment', type:'laboratoire'}).raison === MOTIFS_LIMITE_CALCUL.laboratoire, etatFab({genre:'batiment', type:'laboratoire'}));
      r = ordre('J', 'centreDonnees');
      verdict('laboratoire encore en chantier : centre de données refusé', r.ok === false && camps.J.reserves === 18700, r);
      fini(l1);
      const r1 = ordre('J', 'centreDonnees'), r2 = ordre('J', 'centreDonnees'), r3 = ordre('J', 'centreDonnees');
      verdict('deux centres de données au plus, chantiers compris : 500 prélevés deux fois, le troisième refusé', r1.ok === true && r2.ok === true && r3.ok === false && r3.motif === MOTIFS_LIMITE_CALCUL.centre && camps.J.reserves === 17700, [r1, r2, r3]);
      // Karsk : mêmes bâtiments, mêmes conditions ; centrales sans limite.
      poserFini('usine', 'I'); camps.I.reserves = 20000;
      const k1 = ordre('I', 'centrale'), k2 = ordre('I', 'centrale'), k3 = ordre('I', 'centrale');
      fini(dernier('I', 'centrale'));
      const k4 = ordre('I', 'laboratoire'); fini(dernier('I', 'laboratoire')); const k5 = ordre('I', 'centreDonnees');
      verdict('Karsk : mêmes bâtiments et mêmes conditions ; centrales sans limite (trois chantiers acceptés)', [k1, k2, k3, k4, k5].every(x => x.ok === true) && camps.I.reserves === 20000 - 1800 - 700 - 500, [k1, k2, k3, k4, k5]);
      // ---------- 4. Électricité ----------
      const cs = ents.filter(e => e.camp === 'J' && e.type === 'centreDonnees');
      const pc = productionCentrale(c1), B0 = bilanElectricite('J');
      verdict('centres en chantier : ni consommation ni données ; le laboratoire fini consomme 2', B0.produit === pc && B0.demande === 2 && B0.servis.size === 1 && B0.debit === 0.5 && cs.length === 2 && cs.every(b => b.enCours), B0);
      cs.forEach(fini);
      // Une seule centrale : 5 loin de l'eau ne couvre pas 8 (laboratoire et plus ancien centre seulement) ; 8 près
      // de l'eau couvre tout. L'emplacement choisi par l'ordre dépend de la carte : les deux cas sont prévus.
      const B1a = bilanElectricite('J'), vieuxCs = Math.min(cs[0].id, cs[1].id);
      verdict('une seule centrale (' + pc + ') : ' + (pc >= 8 ? 'près de l’eau, elle suffit (8 utilisés sur 8)' : 'loin de l’eau, elle ne suffit pas : laboratoire et plus ancien centre en service, le plus récent à l’arrêt'),
        pc === 5 || pc === 8 ? (pc === 8 ? B1a.servis.size === 3 && B1a.arrets === 0 && B1a.debit === 2.5
          : B1a.servis.has(l1.id) && B1a.servis.has(vieuxCs) && B1a.servis.size === 2 && B1a.arrets === 1 && B1a.debit === 1.5) : false, B1a);
      const c1b = poserFini('centrale', 'J'), pc2 = pc + productionCentrale(c1b);
      const B1 = bilanElectricite('J');
      verdict('deuxième centrale : laboratoire et deux centres, 8 utilisés sur ' + pc2 + ', tous en service, 2,5 données par seconde', B1.demande === 8 && B1.produit === pc2 && B1.servis.size === 3 && B1.arrets === 0 && B1.debit === 2.5, B1);
      verdict('électricité près de l’eau : +5, +8 avec une case d’eau à 3 cases, +5 à 4 cases (eau posée pour l’essai)', ctrlEau() === true);
      { // Sur la carte elle-même : un emplacement près de l'eau, s'il y en a, donne 8 ; un autre, 5.
        let pres = null, sec = null;
        for(let r = 0; r < LIGNES - 3 && !(pres && sec); r++) for(let c = 0; c < COLS - 3 && !(pres && sec); c++){
          if(!emplacementValide('centrale', c, r, false)) continue;
          if(presEau(c, r, 3)){ if(!pres) pres = [c, r]; } else if(!sec) sec = [c, r]; }
        const nbEau = grille.reduce((n, v) => n + (v === 1 ? 1 : 0), 0);
        if(nbEau) verdict('carte avec eau (' + CARTE.id + ') : une centrale posée près de l’eau donne 8, une autre 5', !!pres && !!sec && productionCentrale({def:Ce, c:pres[0], r:pres[1]}) === 8 && productionCentrale({def:Ce, c:sec[0], r:sec[1]}) === 5, {pres, sec});
        else verdict('carte sans eau (' + CARTE.id + ') : aucune centrale ne reçoit le bonus (5 partout)', !pres && !!sec && productionCentrale({def:Ce, c:sec[0], r:sec[1]}) === 5, {pres, sec});
        if(pres){ const b = fini(construireBatiment('J', 'centrale', pres[0], pres[1], [])); const B = bilanElectricite('J');
          verdict('une vraie centrale construite près de l’eau ajoute 8 au camp', B.produit === pc2 + 8, B); tuer(b, null); } }
      // ---------- 5. Données ----------
      { const d0 = camps.J.donnees, dI = camps.I.donnees; avancer(10);
        verdict('données : +25 en 10 s (0,5 du laboratoire, 1 par centre)', Math.abs(camps.J.donnees - d0 - 25) < 1e-6, [d0, camps.J.donnees]);
        verdict('Karsk : centrale et laboratoire finis, centre encore en chantier : 0,5 donnée par seconde, +5 en 10 s',
          Math.abs(camps.I.donnees - dI - 5) < 1e-6, [dI, camps.I.donnees]); }
      // ---------- 6. Coupure ----------
      verdict('ordre des coupures (fonction pure) : à 5, le laboratoire et le plus ancien centre ; à 4, 3 et 2, le laboratoire seul ; à 1 et 0, rien ; à 8 et plus, tous', ctrlOrdre() === true);
      { const vus = []; window.notifier = (camp, texte, genre) => { vus.push([camp, texte, genre]); return originaux.notifier(camp, texte, genre); };
        try {
          tuer(c1, null); tuer(c1b, null);
          const d0 = camps.J.donnees, B = bilanElectricite('J');
          avancer(5);
          const avis = vus.filter(v => v[0] === 'J' && /électricité insuffisante/.test(v[1]));
          verdict('centrale détruite : électricité 0, laboratoire et centres à l’arrêt, plus aucune donnée, état dit dans la fiche, le camp prévenu une fois',
            B.produit === 0 && B.demande === 8 && B.arrets === 3 && B.debit === 0 && camps.J.donnees === d0 && /À l’arrêt/.test(ligneEtatCalcul(cs[0], true)) && /À l’arrêt/.test(ligneEtatCalcul(l1, true)) && avis.length === 1 && avis[0][2] === 'alerte',
            {B, d0, d:camps.J.donnees, avis});
          verdict('fiche d’un autre camp : le nom seulement', ligneEtatCalcul(cs[0], false) === Cd.nom);
        } finally { window.notifier = originaux.notifier; }
        // Manque partiel avec les vrais chiffres (9 décembre 2026, centrale à 5) : une centrale loin de l'eau (5) pour 8
        // demandés. Emplacement sans eau à moins de 6 cases, pour que le cas ne dépende pas de la carte.
        const pSec = emplacementSec(); const c2 = pSec ? fini(construireBatiment('J', 'centrale', pSec[0], pSec[1], [])) : null;
        const Bp = bilanElectricite('J'), d0 = camps.J.donnees; avancer(4); const d1 = camps.J.donnees;
        const vieux = Math.min(cs[0].id, cs[1].id), jeune = Math.max(cs[0].id, cs[1].id);
        verdict('manque partiel (une centrale loin de l’eau, 5 pour 8) : le laboratoire et le plus ancien centre tournent, le plus récent s’arrête ; 1,5 donnée par seconde',
          !!c2 && Bp.produit === 5 && Bp.servis.has(l1.id) && Bp.servis.has(vieux) && !Bp.servis.has(jeune) && Bp.arrets === 1 && Bp.debit === 1.5 && Math.abs(d1 - d0 - 6) < 1e-6, {Bp, d0, d1});
        const c3 = poserFini('centrale', 'J');
        const B2 = bilanElectricite('J'); const d2 = camps.J.donnees; avancer(2);
        verdict('deuxième centrale : tout repart (2,5 par seconde)', B2.produit === 5 + productionCentrale(c3) && B2.arrets === 0 && Math.abs(camps.J.donnees - d2 - 5) < 1e-6 && /En service/.test(ligneEtatCalcul(cs[1], true)), B2);
        // ---------- 6 bis. Règle du laboratoire (9 décembre 2026) ----------
        verdict('règle du laboratoire (fonction pure) : deux centres seuls, même avec 13 ou 100 d’électricité, ne tournent pas ; avec le laboratoire, tous ; laboratoire sans courant, rien', ctrlLabo() === true);
        const vusL = []; window.notifier = (camp, texte, genre) => { vusL.push([camp, texte, genre]); return originaux.notifier(camp, texte, genre); };
        try {
          tuer(l1, null);
          const B3 = bilanElectricite('J'), d3 = camps.J.donnees; avancer(3);
          const avisL = vusL.filter(v => v[0] === 'J' && /laboratoire/.test(v[1]));
          verdict('laboratoire détruit : les deux centres s’arrêtent malgré le courant, ne demandent plus rien, plus aucune donnée, fiche « pas de laboratoire », le camp prévenu une fois (cause : le laboratoire)',
            B3.labo === false && B3.sansLabo === 2 && B3.arrets === 2 && B3.debit === 0 && B3.demande === 0 && B3.produit >= 10 && camps.J.donnees === d3
            && ligneEtatCalcul(cs[0], true) === 'À l’arrêt : pas de laboratoire' && ligneEtatCalcul(cs[1], true) === 'À l’arrêt : pas de laboratoire'
            && avisL.length === 1 && avisL[0][2] === 'alerte' && !/électricité/.test(avisL[0][1]), {B3, d3, d:camps.J.donnees, avis:avisL, vus:vusL});
          const l2 = poserFini('laboratoire', 'J'); const B4 = bilanElectricite('J'), d4 = camps.J.donnees; avancer(2);
          verdict('laboratoire reconstruit : tout repart (2,5 données par seconde)', B4.labo === true && B4.sansLabo === 0 && B4.arrets === 0 && B4.debit === 2.5 && B4.demande === 8
            && Math.abs(camps.J.donnees - d4 - 5) < 1e-6 && /En service/.test(ligneEtatCalcul(cs[0], true)) && /En service/.test(ligneEtatCalcul(l2, true)), B4);
          verdict('texte d’alerte : chaque cause dite en clair (courant, laboratoire, les deux)',
            /électricité insuffisante\. Construisez/.test(texteArretCalcul({arrets:1, sansLabo:0})) && /^2 bâtiments.*plus de laboratoire.*Reconstruisez/.test(texteArretCalcul({arrets:2, sansLabo:2}))
            && /électricité insuffisante et plus de laboratoire/.test(texteArretCalcul({arrets:3, sansLabo:2})));
        } finally { window.notifier = originaux.notifier; } }
      // ---------- 7. Sauvegarde et reprise ----------
      camps.J.donnees = 123.25;
      const sv = Sauvegarde.capturer('ia'), texte = JSON.stringify(sv), etat = JSON.stringify(sv.etat), emp = empreinteEtat().empreinte, tAv = temps, BAv = JSON.stringify(bilanElectricite('J'), (k, v) => v instanceof Set ? [...v] : v);
      verdict('sauvegarde : le réglage est dans le résumé, le stock de données dans l’état', sv.meta.batimentsIA === true && (texte.match(/"donnees":123\.25/g) || []).length === 1, sv.meta);
      optionCalcul = false; lancer(duel); avancer(3); reinitialiserPartie();
      let err = null; try { Sauvegarde.restaurer(JSON.parse(texte)); enJeu = true; } catch(e){ err = e.message; }
      verdict('reprise : option rétablie, même heure, même empreinte, même stock, même électricité ; sauvegarde refaite identique',
        !err && optionCalcul === true && temps === tAv && empreinteEtat().empreinte === emp && camps.J.donnees === 123.25
        && JSON.stringify(bilanElectricite('J'), (k, v) => v instanceof Set ? [...v] : v) === BAv && JSON.stringify(Sauvegarde.capturer('ia').etat) === etat, err);
      avancer(4);
      verdict('la partie reprise continue : +10 données en 4 s', Math.abs(camps.J.donnees - 133.25) < 1e-6, camps.J.donnees);
      // Refus : chaque sauvegarde abîmée est refusée et ne change rien.
      const refus = (nom, t) => { const avant = photoEtat(), d = camps.J.donnees; let e = null; try { Sauvegarde.restaurer(JSON.parse(t)); } catch(x){ e = x.message; }
        verdict('sauvegarde refusée, rien de changé : ' + nom, !!e && photoEtat() === avant && camps.J.donnees === d, e); };
      refus('stock de données négatif', texte.replace('"donnees":123.25', '"donnees":-1'));
      refus('stock de données démesuré', texte.replace('"donnees":123.25', '"donnees":1e12'));
      refus('stock de données illisible', texte.replace('"donnees":123.25', '"donnees":"beaucoup"'));
      refus('bâtiments d’IA sans le réglage dans le résumé', texte.replace('"batimentsIA":true', '"batimentsIAx":true'));
      { const mr = modeReseau; let e = null; modeReseau = 'hote';
        try { Sauvegarde.restaurer(JSON.parse(texte)); } catch(x){ e = x.message; } finally { modeReseau = mr; }
        verdict('reprise en ligne refusée, avec un message clair', e === MOTIF_CALCUL_EN_LIGNE, e); } }
    // ---------- 8. Mutations : chaque contrôle sait échouer ----------
    { const mut = (nom, nomFn, remplacements, ctrl) => {
        const temoinAvant = ctrl(); let pendant = null;
        try { window[nomFn] = typeof remplacements === 'function' ? remplacements : fonctionModifiee(nomFn, remplacements); pendant = ctrl(); }
        finally { window[nomFn] = originaux[nomFn]; }
        const temoinApres = ctrl();
        verdict('mutation « ' + nom + ' » : le contrôle échoue, témoin intact avant et après', temoinAvant === true && pendant === false && temoinApres === true, {temoinAvant, pendant, temoinApres}); };
      mut('bonus de l’eau retiré', 'productionCentrale', b => b.def.calcul.production, ctrlEau);
      mut('ordre des coupures inversé', 'repartirCourant', [["k.genre === 'laboratoire' ? 0 : 1", "k.genre === 'laboratoire' ? 1 : 0"]], ctrlOrdre);
      mut('règle du laboratoire retirée', 'repartirCourant', [["if(k.genre === 'centre' && !labo) continue;", ""]], ctrlLabo);
      mut('données produites à l’arrêt', 'bilanElectricite', [['if(servis.has(k.id)){ debit += k.donnees; continue; }', 'debit += k.donnees; if(servis.has(k.id)) continue;']], ctrlArret); }
    // ---------- 9. L'ordinateur ne les construit pas ----------
    // (Lot IA 2, 9 décembre 2026 : attente ADAPTÉE à la nouvelle règle, pas assouplie. Avant, « aucune donnée » : il
    // n'y avait pas d'autre source que les bâtiments. Maintenant, une unité ennemie détruite donne 2 données et une
    // pompe tenue 0,1 par seconde : le stock de chaque camp doit valoir exactement cela, compté à part par l'essai
    // (morts observées à l'entrée de tuer, pompes à l'entrée de majCalcul), et rien d'autre : ni bâtiment d'IA, ni
    // génération, ni satellite. L'empreinte de la partie reste celle de la version 60.)
    { optionCalcul = true;
      const attendu = {}, plus = (id, v) => { attendu[id] = (attendu[id] || 0) + v; };
      let r;
      try {
        window.tuer = (c, auteur, sans) => {
          if(c && !c.mort && c.est === 'unite' && !sans && auteur && CAMPS_JOUEURS.includes(auteur.camp) && camps[auteur.camp] && auteur.camp !== c.camp
             && (c.camp === 'X' || (CAMPS_JOUEURS.includes(c.camp) && equipeDe(c.camp) !== equipeDe(auteur.camp)))) plus(auteur.camp, 2);
          return originaux.tuer(c, auteur, sans); };
        window.majCalcul = dt => { for(const id of campsEnJeu()) plus(id, 0.1*dt*ents.filter(b => !b.mort && b.def.extracteur && b.camp === id).length); return originaux.majCalcul(dt); };
        r = avecGraine(4242, () => { partieOrdinateurs([{id:'J', faction:'halden', equipe:'A', niveau:'difficile'}, {id:'I', faction:'karsk', equipe:'B', niveau:'normal'}], 300);
          return {e:empreinteEtat().empreinte, n:ents.filter(e => estCalcul(e)).length, actif:calculActif(), donnees:campsEnJeu().map(id => camps[id].donnees),
            attendu:campsEnJeu().map(id => attendu[id] || 0), generations:campsEnJeu().map(id => camps[id].generation), satellites:campsEnJeu().map(id => sourcesDonnees(id).satellites)}; });
      } finally { window.tuer = originaux.tuer; window.majCalcul = originaux.majCalcul; }
      verdict('partie d’ordinateurs, option cochée : aucun bâtiment d’IA construit, aucune génération, aucune donnée de bâtiment ni de satellite ; le stock de chaque camp vaut exactement 2 par unité ennemie détruite et 0,1 par seconde par pompe tenue (compte tenu à part)'
        + (CARTE.id === 'portCalmes' ? ', empreinte du duel de référence inchangée (30e17252 depuis les pouvoirs du 11 décembre 2026 ; e396da9d avant)' : ''),
        r.actif === true && r.n === 0 && r.generations.every(g => g === 0) && r.satellites.every(s => s === 0) && r.donnees.every((d, i) => typeof d === 'number' && Math.abs(d - r.attendu[i]) < 1e-6)
        && (CARTE.id !== 'portCalmes' || r.e === '30e17252'), r); }
    // ---------- 9 bis. Case cochée puis partie hébergée (10 décembre 2026, défaut trouvé à la revue de la v63) ----------
    // demarrerHote démarre (ou reprend) AVANT de poser modeReseau = 'hote' : la case du menu cochée, le stock de données
    // était créé en ligne et la sauvegarde de l'hôte refusée à la reprise. L'essai rejoue cet ordre à la main (pas de
    // vrai salon ici) avec les options que demarrerHote passe, et vérifie dans son texte qu'il les passe bien.
    { const mr = modeReseau, rm = roleMonde, ej = enJeu; let e1 = null, e2 = null, sv = null, donnees = null, texteIA = null;
      try {
        optionCalcul = true; lancer(duel); texteIA = JSON.stringify(Sauvegarde.capturer('ia'));   // une partie hors ligne avec le réglage
        reinitialiserPartie(); prochainId = 1;
        demarrer('halden', duel.map(k => ({id:k.id, faction:k.faction, equipe:k.equipe, ia:false})), {campLocal:'J', enLigne:true});
        modeReseau = 'hote'; roleMonde = 'hote'; enJeu = true;
        donnees = campsEnJeu().some(id => 'donnees' in camps[id]); avancer(2);
        sv = Sauvegarde.capturer('hote');
        try { Sauvegarde.restaurer(JSON.parse(JSON.stringify(sv)), {campLocal:'J', enLigne:true}); } catch(x){ e1 = x.message; }
        modeReseau = null; roleMonde = rm;
        try { Sauvegarde.restaurer(JSON.parse(texteIA), {campLocal:'J', enLigne:true}); } catch(x){ e2 = x.message; }
      } finally { modeReseau = mr; roleMonde = rm; enJeu = ej; }
      const source = String(demarrerHote);
      verdict('case cochée puis partie hébergée : aucun stock de données créé en ligne, la sauvegarde de l’hôte ne porte ni réglage ni stock et se reprend',
        donnees === false && !!sv && sv.meta.enLigne === true && !('batimentsIA' in sv.meta) && !JSON.stringify(sv.etat).includes('"donnees"') && e1 === null, {donnees, e1, meta:sv && sv.meta});
      verdict('reprise par l’hôte d’une partie avec bâtiments d’IA : refusée avant même que modeReseau soit posé ; demarrerHote passe bien enLigne aux deux chemins',
        e2 === MOTIF_CALCUL_EN_LIGNE && /poserReprise\([^\n]*enLigne:true\}\)/.test(source) && /else demarrer\([^\n]*enLigne:true\}\)/.test(source), {e2}); }
    // ---------- 11. Lot IA 2 (9 décembre 2026, version 64) : générations de modèles, électricité du modèle, sources de données ----------
    // Scène neuve. L'électricité de l'unique centrale est fixée par l'essai (prod.v) pour viser chaque palier ; tout le
    // reste (répartition, bilan, recherche, paiement, sauvegarde) est le code du jeu.
    { optionCalcul = true; optionBrouillard = false;
      const prod = {v:20};
      const poserScene = () => { lancer(duel); camps.J.reserves = 9000; camps.I.reserves = 9000; poserFini('usine', 'J'); poserFini('centrale', 'J');
        const l = poserFini('laboratoire', 'J'), cs = [poserFini('centreDonnees', 'J'), poserFini('centreDonnees', 'J')]; camps.J.reserves = 9000; return {l, cs}; };
      const rech = (camp, id) => executerOrdre(camp, {type:'rechercherModele', id});
      const vus = []; let ecoute = false;
      const G = MODELES;
      verdict('chiffres du cahier (synthèse § 2) : G1 300 réserves, 0 donnée, 45 s, −1 d’électricité ; G2 600, 200, 75 s, −3 ; G3 1 000, 500, 120 s, −6 ; +2 données par unité ennemie détruite, +0,1 par seconde par pompe, +0,25 par satellite',
        G.length === 4 && G[0].elec === 0 && G[1].cout === 300 && G[1].donnees === 0 && G[1].temps === 45 && G[1].elec === 1 && G[2].cout === 600 && G[2].donnees === 200 && G[2].temps === 75 && G[2].elec === 3
        && G[3].cout === 1000 && G[3].donnees === 500 && G[3].temps === 120 && G[3].elec === 6 && SOURCES_DONNEES.parUnite === 2 && SOURCES_DONNEES.pompe === 0.1 && SOURCES_DONNEES.satellite === 0.25, [G, SOURCES_DONNEES]);
      verdict('modèle et courant (fonction pure) : le laboratoire, puis le modèle à la plus haute génération acquise possible, puis les centres ; à 13 un centre s’arrête, à 8 les deux, à 7 le modèle passe de G3 à G2, à 4 à G1, à 2 plus de modèle, à 1 plus de laboratoire ; sans génération acquise, rien ne change',
        ctrlModele() === true);
      window.productionCentrale = () => prod.v;
      window.notifier = (camp, texte, genre) => { if(ecoute) vus.push([camp, texte, genre]); return originaux.notifier(camp, texte, genre); };
      try {
        let S = poserScene(), l = S.l, C = camps.J;
        // --- Commande, paiement, refus ---
        { const B = bilanElectricite('J');
          verdict('départ : aucune génération acquise ni en service, laboratoire sans recherche, demande 8 (le modèle ne demande rien)', C.generation === 0 && camps.I.generation === 0 && B.generation === 0 && B.acquise === 0 && B.demande === 8 && l.recherche === null, [C.generation, B]);
          const resI = camps.I.reserves, centrale = dernier('J', 'centrale'), r0 = rech('J', centrale.id), r1 = rech('I', l.id), r2 = rech('J', 999999);
          verdict('ordre refusé sans rien prélever : sur une centrale, sur le laboratoire d’un autre camp, sur un numéro inconnu', [r0, r1, r2].every(r => r.ok === false) && C.reserves === 9000 && camps.I.reserves === resI && l.recherche === null, [r0, r1, r2]);
          poserFini('usine', 'I'); poserFini('centrale', 'I'); camps.I.reserves = 5000; const rc = ordre('I', 'laboratoire'), lI = dernier('I', 'laboratoire'), r3 = rech('I', lI.id);
          verdict('laboratoire encore en chantier : recherche refusée, rien de prélevé', rc.ok === true && lI.enCours === true && r3.ok === false && camps.I.reserves === 4300 && lI.recherche === null, r3);
          C.reserves = 299; const r4 = rech('J', l.id);
          verdict('G1 avec 299 de réserves : refusée (réserves insuffisantes), rien de prélevé', r4.ok === false && r4.motif === MOTIF_RESERVES && C.reserves === 299 && l.recherche === null, r4);
          C.reserves = 1000; C.donnees = 0; const r5 = rech('J', l.id);
          verdict('G1 commandée : 300 réserves prélevées tout de suite, aucune donnée, recherche de 45 s posée sur le laboratoire', r5.ok === true && C.reserves === 700 && C.donnees === 0 && l.recherche && l.recherche.gen === 1 && l.recherche.reste === 45 && C.generation === 0, [r5, l.recherche]);
          const r6 = rech('J', l.id);
          verdict('une recherche à la fois : la seconde commande est refusée, rien de prélevé', r6.ok === false && r6.motif === MOTIF_RECHERCHE_EN_COURS && C.reserves === 700 && l.recherche.reste === 45, r6);
          verdict('fiche du laboratoire pendant la recherche, une ligne : « En service · modèle : aucun · recherche G1 : 45 s » ; pour un autre camp, le nom seul',
            ligneEtatCalcul(l, true) === 'En service · modèle : aucun · recherche G1 : 45 s' && ligneEtatCalcul(l, false) === La.nom, ligneEtatCalcul(l, true));
          verdict('mémoire du brouillard : le souvenir d’un laboratoire ne dit rien de sa recherche', souvenirDe(l).recherche === null && l.recherche !== null);
          avancer(44);
          const avant = {g:C.generation, reste:l.recherche && l.recherche.reste};
          ecoute = true; vus.length = 0; avancer(1.1); ecoute = false;
          const B1 = bilanElectricite('J');
          verdict('après 44 s la recherche court encore (1 s restante) ; à 45 s la génération 1 est acquise et en service, le camp est prévenu, le modèle demande 1 d’électricité (9 en tout)',
            avant.g === 0 && Math.abs(avant.reste - 1) < 1e-6 && C.generation === 1 && l.recherche === null && B1.generation === 1 && B1.acquise === 1 && B1.demande === 9
            && vus.filter(v => v[0] === 'J' && /génération 1 acquis/.test(v[1]) && v[2] === 'succes').length === 1, {avant, B1, vus:vus.slice()}); }
        // --- G2 : les données servent ; laboratoire détruit pendant la recherche ---
        { C.reserves = 5000; C.donnees = 199; const r1 = rech('J', l.id);
          verdict('G2 avec 199 données : refusée (données insuffisantes), rien de prélevé', r1.ok === false && r1.motif === MOTIF_DONNEES && C.reserves === 5000 && C.donnees === 199 && l.recherche === null, r1);
          C.donnees = 250; C.reserves = 599; const r2 = rech('J', l.id);
          verdict('G2 avec 599 de réserves : refusée, aucune donnée prélevée', r2.ok === false && r2.motif === MOTIF_RESERVES && C.donnees === 250 && C.reserves === 599, r2);
          C.reserves = 5000; const r3 = rech('J', l.id);
          verdict('G2 commandée : 600 réserves et 200 données prélevées tout de suite, recherche de 75 s', r3.ok === true && C.reserves === 4400 && C.donnees === 50 && l.recherche.gen === 2 && l.recherche.reste === 75, [r3, C.donnees]);
          ecoute = true; vus.length = 0; const res = C.reserves, don = C.donnees; tuer(l, null); ecoute = false;
          const B = bilanElectricite('J');
          verdict('laboratoire détruit pendant la recherche : recherche perdue et dite au camp, rien de remboursé, la génération 1 reste acquise mais plus aucun modèle en service (ni demandé)',
            C.generation === 1 && C.reserves === res && C.donnees === don && B.acquise === 1 && B.generation === 0 && B.labo === false && B.demande === 0
            && vus.filter(v => v[0] === 'J' && /recherche de la génération 2 perdue/.test(v[1]) && v[2] === 'alerte').length === 1, {B, vus:vus.slice()});
          l = poserFini('laboratoire', 'J'); const B2 = bilanElectricite('J');
          verdict('laboratoire reconstruit : sans recherche en cours, la génération 1 est de nouveau en service tout de suite', l.recherche === null && B2.generation === 1 && B2.acquise === 1 && B2.demande === 9, B2);
          // Recherche en pause sans courant.
          C.donnees = 200; const r4 = rech('J', l.id); prod.v = 1; avancer(5);
          verdict('laboratoire à l’arrêt faute de courant : la recherche n’avance pas, la fiche le dit (« en pause »)', r4.ok === true && C.donnees < 1e-9 && l.recherche.reste === 75
            && ligneEtatCalcul(l, true) === 'À l’arrêt : électricité insuffisante · recherche G2 : 75 s (en pause)', [l.recherche, ligneEtatCalcul(l, true)]);
          prod.v = 20; avancer(75.1);
          verdict('courant revenu : la recherche reprend et aboutit, génération 2 acquise et en service (demande 2 + 3 + 3 + 3 = 11)', C.generation === 2 && l.recherche === null && bilanElectricite('J').generation === 2 && bilanElectricite('J').demande === 11, bilanElectricite('J'));
          // --- Sauvegarde et reprise, recherche de la G3 en cours ---
          C.donnees = 512.5; C.reserves = 3000; const r5 = rech('J', l.id), paye = [C.reserves, C.donnees]; avancer(10);
          verdict('G3 commandée : 1 000 réserves et 500 données prélevées tout de suite, 120 s (110 s restantes après 10 s)', r5.ok === true && paye[0] === 2000 && paye[1] === 12.5 && l.recherche && l.recherche.gen === 3 && Math.abs(l.recherche.reste - 110) < 1e-6, [r5, l.recherche]);
          C.donnees = 77.5; l.recherche.reste = 110;
          const sv = Sauvegarde.capturer('ia2'), texte = JSON.stringify(sv), etat = JSON.stringify(sv.etat), tAv = temps, idL = l.id;
          verdict('sauvegarde : la génération acquise de chaque camp et la recherche en cours sont dans l’état',
            texte.includes('"generation":2') && texte.includes('"generation":0') && (texte.match(/"recherche":\{"gen":3,"reste":110\}/g) || []).length === 1 && texte.includes('"donnees":77.5'), texte.match(/"recherche":[^}]*\}/g));
          optionCalcul = false; lancer(duel); avancer(2); reinitialiserPartie();
          let err = null; try { Sauvegarde.restaurer(JSON.parse(texte)); enJeu = true; } catch(e){ err = e.message; }
          const l2 = ents.find(e => e.id === idL);
          verdict('reprise : réglage rétabli, même heure, mêmes générations, même recherche, même stock ; sauvegarde refaite identique',
            !err && optionCalcul === true && temps === tAv && camps.J.generation === 2 && camps.I.generation === 0 && !!l2 && l2.recherche && l2.recherche.gen === 3 && l2.recherche.reste === 110 && camps.J.donnees === 77.5
            && bilanElectricite('J').generation === 2 && JSON.stringify(Sauvegarde.capturer('ia2').etat) === etat, err);
          l = l2; C = camps.J; S = {l, cs:ents.filter(e => e.camp === 'J' && e.type === 'centreDonnees' && !e.mort)};
          // (motif : la raison attendue, pour que chaque refus prouve SON contrôle et pas celui d'à côté.)
          const refus = (nom, t, motif) => { const avant = photoEtat(), g = camps.J.generation, q = JSON.stringify(l.recherche); let e = null; try { Sauvegarde.restaurer(JSON.parse(t)); } catch(x){ e = x.message; }
            verdict('sauvegarde refusée pour la bonne raison, rien de changé : ' + nom, !!e && motif.test(e) && photoEtat() === avant && camps.J.generation === g && JSON.stringify(l.recherche) === q, e); };
          const gJ = '"generation":2', qJ = '"recherche":{"gen":3,"reste":110}';
          verdict('témoin des refus : la génération du joueur et sa recherche n’apparaissent qu’une fois dans le texte', texte.split(gJ).length === 2 && texte.split(qJ).length === 2);
          // Génération du camp : essayée sur un texte SANS recherche en cours, sinon c'est le contrôle de la recherche
          // (« ne suit pas celle du camp ») qui refuserait à sa place.
          const sansQ = texte.replace(qJ, '"recherche":null'), mG = /génération illisible/, mQ = /recherche illisible/;
          { let e = null; const avant = photoEtat(); try { Sauvegarde.restaurer(JSON.parse(sansQ)); } catch(x){ e = x.message; }
            verdict('témoin : la même sauvegarde sans recherche en cours est acceptée (génération 2, laboratoire sans recherche)', e === null && camps.J.generation === 2 && ents.find(x => x.id === idL).recherche === null, e);
            Sauvegarde.restaurer(JSON.parse(texte)); enJeu = true; l = ents.find(x => x.id === idL); C = camps.J; S = {l, cs:ents.filter(x => x.camp === 'J' && x.type === 'centreDonnees' && !x.mort)}; }
          refus('génération acquise démesurée (7)', sansQ.replace(gJ, '"generation":7'), mG);
          refus('génération acquise négative', sansQ.replace(gJ, '"generation":-1'), mG);
          refus('génération acquise non entière', sansQ.replace(gJ, '"generation":1.5'), mG);
          refus('génération acquise illisible', sansQ.replace(gJ, '"generation":"deux"'), mG);
          refus('génération acquise sans stock de données', sansQ.replace('"donnees":77.5,', '').replace(',"donnees":77.5', ''), mG);
          refus('recherche d’une génération qui ne suit pas celle du camp', texte.replace(qJ, '"recherche":{"gen":2,"reste":50}'), mQ);
          refus('recherche d’une génération qui n’existe pas', texte.replace(gJ, '"generation":3').replace(qJ, '"recherche":{"gen":4,"reste":50}'), mQ);
          refus('durée de recherche négative', texte.replace(qJ, '"recherche":{"gen":3,"reste":-5}'), mQ);
          refus('durée de recherche nulle', texte.replace(qJ, '"recherche":{"gen":3,"reste":0}'), mQ);
          refus('durée de recherche démesurée', texte.replace(qJ, '"recherche":{"gen":3,"reste":100000}'), mQ);
          refus('durée de recherche illisible', texte.replace(qJ, '"recherche":{"gen":3,"reste":"longtemps"}'), mQ);
          refus('recherche illisible', texte.replace(qJ, '"recherche":7'), mQ);
          refus('partie avec bâtiments d’IA sans le réglage dans le résumé', texte.replace('"batimentsIA":true', '"batimentsIAx":true'), /sans le réglage/);
          // Génération seule sans le réglage : partie décochée (aucun bâtiment d'IA, aucun stock), une génération glissée.
          { optionCalcul = false; lancer(duel); const tS = JSON.stringify(Sauvegarde.capturer('sans')), cle = '"reserves":';
            const k = tS.indexOf('"etat":'), glisser = x => tS.slice(0, k) + tS.slice(k).replace(cle, x + cle);   // (dans l'état, pas dans le résumé, qui porte aussi « reserves »)
            const tG = glisser('"generation":0,'), tGD = glisser('"generation":0,"donnees":0,'); let e0 = null, e1 = null, e2 = null;
            try { Sauvegarde.restaurer(JSON.parse(tS)); } catch(x){ e0 = x.message; }
            try { Sauvegarde.restaurer(JSON.parse(tG)); } catch(x){ e1 = x.message; }
            try { Sauvegarde.restaurer(JSON.parse(tGD)); } catch(x){ e2 = x.message; }
            verdict('partie sans le réglage : la sauvegarde intacte est acceptée ; une génération glissée dans un camp est refusée (seule : « génération illisible » ; avec un stock : « sans le réglage »)',
              tG !== tS && e0 === null && mG.test(e1 || '') && /sans le réglage/.test(e2 || ''), [e0, e1, e2]);
            optionCalcul = false; reinitialiserPartie(); Sauvegarde.restaurer(JSON.parse(texte)); enJeu = true; l = ents.find(x => x.id === idL); C = camps.J; S = {l, cs:ents.filter(x => x.camp === 'J' && x.type === 'centreDonnees' && !x.mort)}; }
          avancer(110.1);
          verdict('la partie reprise continue : la recherche aboutit, génération 3 acquise ; plus rien à rechercher (commande refusée, rien de prélevé)',
            C.generation === 3 && l.recherche === null && (() => { const res = C.reserves, r = rech('J', l.id); return r.ok === false && r.motif === MOTIF_MODELES_ACQUIS && C.reserves === res; })(), [C.generation, l.recherche]); }
        // --- Redescente et remontée du modèle selon le courant ---
        { const etatA = p => { prod.v = p; const B = bilanElectricite('J'); return B.generation + '/' + B.acquise + ' labo:' + (B.servis.has(l.id) ? 1 : 0) + ' centres:' + S.cs.filter(c => B.servis.has(c.id)).length + ' demande:' + B.demande; };
          const paliers = [20, 14, 13, 11, 8, 7, 5, 4, 3, 2, 1, 0].map(p => p + '=' + etatA(p)).join(' | ');
          verdict('électricité du modèle en partie (G3 acquise, laboratoire, deux centres ; demande 14) : à 14 tout tourne ; à 13 et 11 un centre s’arrête ; à 8 les deux ; à 7 et 5 le modèle est en G2 ; à 4 et 3 en G1 ; à 2 plus de modèle ; à 1 et 0 plus de laboratoire',
            paliers === '20=3/3 labo:1 centres:2 demande:14 | 14=3/3 labo:1 centres:2 demande:14 | 13=3/3 labo:1 centres:1 demande:14 | 11=3/3 labo:1 centres:1 demande:14 | 8=3/3 labo:1 centres:0 demande:14 | 7=2/3 labo:1 centres:0 demande:14 | 5=2/3 labo:1 centres:0 demande:14 | 4=1/3 labo:1 centres:0 demande:14 | 3=1/3 labo:1 centres:0 demande:14 | 2=0/3 labo:1 centres:0 demande:14 | 1=0/3 labo:0 centres:0 demande:14 | 0=0/3 labo:0 centres:0 demande:14', paliers);
          prod.v = 20; avancer(1); ecoute = true; vus.length = 0;
          prod.v = 8; avancer(2); const a8 = vus.filter(v => /Modèle/.test(v[1])).length;
          prod.v = 7; avancer(2); const a7 = vus.filter(v => v[0] === 'J' && /^Modèle redescendu en génération 2 : électricité insuffisante \(génération 3 acquise\)/.test(v[1]) && v[2] === 'alerte').length;
          const fiche7 = ligneEtatCalcul(l, true), barre7 = texteModeleBarre(bilanElectricite('J'));
          prod.v = 2; avancer(2); const a2 = vus.filter(v => v[0] === 'J' && /^Modèle à l’arrêt : électricité insuffisante/.test(v[1])).length, fiche2 = ligneEtatCalcul(l, true);
          const acquisePendant = C.generation;
          prod.v = 20; const nb = vus.filter(v => /Modèle/.test(v[1])).length; avancer(2); ecoute = false;
          const B = bilanElectricite('J');
          verdict('redescente en partie : à 8 aucune alerte de modèle (seuls les centres s’arrêtent) ; à 7 le camp est prévenu une fois (« redescendu en génération 2 ») ; à 2 « Modèle à l’arrêt » ; la génération acquise reste 3 ; fiche « modèle : G2 sur G3 (courant) », barre « G2 / G3 »',
            a8 === 0 && a7 === 1 && a2 === 1 && acquisePendant === 3 && fiche7 === 'En service · modèle : G2 sur G3 (courant)' && barre7 === 'G2 / G3' && fiche2 === 'En service · modèle : G0 sur G3 (courant)', {a8, a7, a2, fiche7, barre7, fiche2, vus:vus.slice()});
          verdict('remontée : dès que le courant revient, le modèle est de nouveau en G3, sans nouvelle recherche ni paiement, sans alerte ; fiche « modèle : G3 », barre « G3 »',
            B.generation === 3 && B.acquise === 3 && l.recherche === null && vus.filter(v => /Modèle/.test(v[1])).length === nb && ligneEtatCalcul(l, true) === 'En service · modèle : G3' && texteModeleBarre(B) === 'G3' && texteModeleBarre({acquise:0, generation:0}) === '—', B);
          verdict('prix dits sur le bouton : « 300 réserves », « 600 réserves + 200 données », « 1000 réserves + 500 données »',
            texteCoutModele(G[1]) === '300 réserves' && texteCoutModele(G[2]) === '600 réserves + 200 données' && texteCoutModele(G[3]) === '1000 réserves + 500 données'); }
        // --- Sources de données ---
        verdict('sources de données en partie : unité ennemie détruite +2 au camp de l’auteur ; rien pour un bâtiment, un tir ami, une mort sans auteur ou hors décompte ; une pompe tenue +0,1 par seconde, deux satellites +0,5 ; la pompe d’un autre camp ne compte pas', ctrlSources() === true, ctrlSources.detail);
        verdict('infobulle des données : débit total et détail (bâtiments, pompes, satellites, unités détruites)',
          texteDebitDonnees({debit:2.5}, {pompes:1, satellites:2, debit:0.6}) === 'Données : +3,1 par seconde (bâtiments 2,5 · 1 pompe 0,1 · 2 satellites 0,5) ; +2 par unité ennemie détruite', texteDebitDonnees({debit:2.5}, {pompes:1, satellites:2, debit:0.6}));
        // --- Jamais en ligne, jamais sans le réglage ---
        { S = poserScene(); l = S.l; C = camps.J;
          const mr = modeReseau; let rL = null; modeReseau = 'hote';
          try { rL = rech('J', l.id); } finally { modeReseau = mr; }
          verdict('en ligne : l’ordre de recherche n’a pas de code réseau (il ne part pas) et l’hôte le refuserait, rien de prélevé',
            ordreVersReseau({type:'rechercherModele', id:l.id}) === null && !Object.prototype.hasOwnProperty.call(CODES_ORDRES, 'rechercherModele') && rL.ok === false && rL.motif === MOTIF_SANS_CALCUL && C.reserves === 9000 && l.recherche === null, rL);
          optionCalcul = false; lancer(duel); camps.J.reserves = 9000; poserFini('usine', 'J'); poserFini('centrale', 'J'); const lab = poserFini('laboratoire', 'J'); camps.J.reserves = 9000;
          const rD = rech('J', lab.id), uI = creerUnite(typeUnite, 'I', lab.x + 300, lab.y), uJ = creerUnite(typeUnite, 'J', lab.x + 340, lab.y);
          if(!ents.includes(uI)) ents.push(uI); if(!ents.includes(uJ)) ents.push(uJ);
          tuer(uI, uJ); avancer(2);
          verdict('réglage décoché (laboratoire posé de force) : recherche refusée, rien de prélevé, une unité ennemie détruite ne crée ni stock de données ni génération',
            rD.ok === false && rD.motif === MOTIF_SANS_CALCUL && camps.J.reserves === 9000 && lab.recherche === null && campsEnJeu().every(id => !('donnees' in camps[id]) && !('generation' in camps[id]))
            && !JSON.stringify(Sauvegarde.capturer('sans').etat).includes('"generation"'), rD);
          optionCalcul = true; }
        // --- Mutations du lot IA 2 ---
        { const mut = (nom, nomFn, remplacements, ctrl) => {
            const temoinAvant = ctrl(); let pendant = null;
            try { window[nomFn] = fonctionModifiee(nomFn, remplacements); pendant = ctrl(); }
            finally { window[nomFn] = originaux[nomFn]; }
            const temoinApres = ctrl();
            verdict('mutation « ' + nom + ' » : le contrôle échoue, témoin intact avant et après', temoinAvant === true && pendant === false && temoinApres === true, {temoinAvant, pendant, temoinApres}); };
          mut('le modèle ne redescend plus', 'generationServie', [['while(g > 0 && MODELES[g].elec > courant) g--;', '']], ctrlModele);
          mut('le modèle ne prend pas de courant', 'repartirCourant', [['reste -= MODELES[generation].elec;', '']], ctrlModele);
          mut('la recherche avance laboratoire à l’arrêt', 'avancerRecherche', [['|| !B.servis.has(b.id)', '']], ctrlPause);
          mut('données de la G2 non prélevées', 'commanderRecherche', [['C.donnees -= M.donnees;', '']], ctrlPaiement);
          mut('G2 commandée sans assez de données', 'empechementRecherche', [['if(!(C.donnees >= MODELES[g].donnees)) return MOTIF_DONNEES;', '']], ctrlPaiement);
          mut('tir ami payé en données', 'crediterDestruction', [['|| !hostile(auteur.camp, c.camp)', '']], ctrlSources);
          mut('pompes de tous les camps comptées', 'sourcesDonnees', [['|| b.camp !== camp', '']], ctrlSources);
          mut('satellites oubliés', 'sourcesDonnees', [['satellites*SOURCES_DONNEES.satellite', '0']], ctrlSources); }
      } finally { window.productionCentrale = originaux.productionCentrale; window.notifier = originaux.notifier; }
      // Contrôles rejoués par les mutations (déclarés ici : ils se servent de la scène).
      function ctrlModele(){
        const K = [{id:9, genre:'centre', besoin:3}, {id:3, genre:'laboratoire', besoin:2}, {id:7, genre:'centre', besoin:3}];
        const s = (p, a) => { const R = repartirCourant(p, K, a); return [...R].sort((x, y) => x - y).join(',') + '/' + R.generation; };
        return s(20, 3) === '3,7,9/3' && s(14, 3) === '3,7,9/3' && s(13, 3) === '3,7/3' && s(11, 3) === '3,7/3' && s(10, 3) === '3/3' && s(8, 3) === '3/3' && s(7, 3) === '3/2' && s(5, 3) === '3/2' && s(4, 3) === '3/1' && s(3, 3) === '3/1'
          && s(2, 3) === '3/0' && s(1, 3) === '/0' && s(9, 1) === '3,7,9/1' && s(8, 1) === '3,7/1' && s(3, 1) === '3/1' && s(2, 1) === '3/0' && s(11, 2) === '3,7,9/2' && s(8, 2) === '3,7/2' && s(4, 2) === '3/1'
          && s(8, 0) === '3,7,9/0' && s(8) === '3,7,9/0' && s(5) === '3,7/0' && s(8, 7) === '3,7,9/0' && s(8, -1) === '3,7,9/0' && s(8, 'x') === '3,7,9/0'
          && generationServie(6, 3) === 3 && generationServie(5.9, 3) === 2 && generationServie(0, 3) === 0 && generationServie(100, 1) === 1 && generationServie(100, 0) === 0;
      }
      function ctrlPause(){
        const P = productionCentrale; window.productionCentrale = () => prod.v;
        try { prod.v = 20; const S = poserScene(); camps.J.reserves = 1000; const r = rech('J', S.l.id); prod.v = 1; avancer(3); const arret = S.l.recherche && S.l.recherche.reste;
          prod.v = 20; avancer(3); const marche = S.l.recherche && S.l.recherche.reste; return r.ok === true && arret === 45 && Math.abs(marche - 42) < 1e-6; }
        finally { window.productionCentrale = P; prod.v = 20; }
      }
      function ctrlPaiement(){
        const P = productionCentrale; window.productionCentrale = () => prod.v;
        try { prod.v = 20; const S = poserScene(), C = camps.J; C.generation = 1; C.reserves = 2000; C.donnees = 199; const r1 = rech('J', S.l.id), d1 = C.donnees, q1 = S.l.recherche;
          C.donnees = 300; const r2 = rech('J', S.l.id);
          return r1.ok === false && d1 === 199 && q1 === null && r2.ok === true && C.donnees === 100 && C.reserves === 1400 && S.l.recherche.gen === 2; }
        finally { window.productionCentrale = P; }
      }
      function ctrlSources(){
        const P = productionCentrale; window.productionCentrale = () => prod.v;
        try { prod.v = 20; const S = poserScene(), J = camps.J, I = camps.I, x = S.l.x, y = S.l.y + 400;
          const u = (camp, dx) => { const e = creerUnite(typeUnite, camp, x + dx, y); if(!ents.includes(e)) ents.push(e); return e; };
          const tireurJ = u('J', 0), tireurI = u('I', 40);
          const j0 = J.donnees, i0 = I.donnees;
          tuer(u('I', 80), tireurJ); const k1 = J.donnees - j0;                          // unité ennemie : +2
          tuer(u('J', 120), tireurJ); const k2 = J.donnees - j0;                         // tir ami : rien
          tuer(u('I', 160), null); const k3 = J.donnees - j0;                            // sans auteur : rien
          tuer(u('I', 200), tireurJ, true); const k4 = J.donnees - j0;                   // hors décompte : rien
          const usineI = poserFini('usine', 'I'); tuer(usineI, tireurJ); const k5 = J.donnees - j0;   // bâtiment : rien
          tuer(u('J', 240), tireurI); const k6 = I.donnees - i0, k7 = J.donnees - j0;    // l'adversaire gagne aussi ses données
          tuer(tireurJ, null); tuer(tireurI, null);
          const s0 = sourcesDonnees('J');
          const pJ = caseLibre('extracteur', 'J'), pompeJ = creerBatiment('extracteur', 'J', pJ[0], pJ[1], true); if(!ents.includes(pompeJ)) ents.push(pompeJ);
          const s1 = sourcesDonnees('J');
          const pI = caseLibre('extracteur', 'I'), pompeI = creerBatiment('extracteur', 'I', pI[0], pI[1], true); if(!ents.includes(pompeI)) ents.push(pompeI);
          const lanceur = poserFini('lanceur', 'J'); lanceur.sat.stock = 2;
          const s2 = sourcesDonnees('J'), sI = sourcesDonnees('I'), B = bilanElectricite('J');
          const d0 = J.donnees, e0 = I.donnees; avancer(10); const gain = J.donnees - d0, gainI = I.donnees - e0;
          ctrlSources.detail = {k1, k2, k3, k4, k5, k6, k7, s0, s1, s2, sI, debit:B.debit, gain, gainI};
          return k1 === 2 && k2 === 2 && k3 === 2 && k4 === 2 && k5 === 2 && k6 === 2 && k7 === 2
            && s0.pompes === 0 && s0.satellites === 0 && s0.debit === 0 && s1.pompes === 1 && Math.abs(s1.debit - 0.1) < 1e-9
            && s2.pompes === 1 && s2.satellites === 2 && Math.abs(s2.debit - 0.6) < 1e-9 && sI.pompes === 1 && sI.satellites === 0
            && B.debit === 2.5 && Math.abs(gain - 31) < 1e-6 && Math.abs(gainI - 1) < 1e-6; }
        finally { window.productionCentrale = P; }
      } }
    // ---------- 12. Lot IA 3 (9 décembre 2026, version 65) : attaques et défenses des modèles ----------
    // Chaque bloc pose sa scène à la main (ordinateurs immobiles). L'électricité de la centrale de chaque camp est fixée
    // par l'essai (prod.J, prod.I), les générations acquises et les longues durées (reste) sont posées à la main : aucune
    // simulation longue. Tout le reste (ordres, paiement, effets, fins, sauvegarde) est le code du jeu.
    // Rappel : un effet dont l'attaquant n'a plus aucun modèle en service est levé au pas suivant (parade physique) ; les
    // scènes qui avancent le temps gardent donc un laboratoire servi à l'attaquant.
    { const a12 = {opt:optionCalcul, brou:optionBrouillard, gal:optionGaleries, mr:modeReseau, mode:mode, notifier:window.notifier, prodC:window.productionCentrale, places:REGLES_COLLECTE.places};
      optionCalcul = true; optionBrouillard = false;
      const prod = {J:20, I:20};
      const vus = []; let ecoute = false, M12 = null;
      const typeOuv = Object.keys(UNITES).find(t => UNITES[t].ouvrier && !UNITES[t].arme), typeCol = Object.keys(UNITES).find(t => UNITES[t].collecteur);
      const typeLent = FACTIONS.karsk.production.caserne.slice().sort((a, b) => UNITES[b].temps - UNITES[a].temps)[0];
      const proche = (a, b, eps) => typeof a === 'number' && Math.abs(a - b) < (eps || 1e-6);
      const val = (o, k) => o ? o[k] : undefined;
      // Scène : duel, une centrale et un laboratoire au joueur (génération acquise gJ) ; de même à l'ordinateur si gI
      // n'est pas null (null : pas de laboratoire, génération en service 0).
      const scene = (gJ, gI) => {
        prod.J = 20; prod.I = 20;
        lancer(duel); camps.J.reserves = 9000; camps.I.reserves = 9000;
        poserFini('centrale', 'J'); const lJ = poserFini('laboratoire', 'J'); camps.J.generation = gJ;
        let lI = null;
        if(gI !== null){ poserFini('centrale', 'I'); lI = poserFini('laboratoire', 'I'); camps.I.generation = gI; }
        camps.J.reserves = 9000; camps.I.reserves = 9000;
        return {lJ, lI};
      };
      const pose = (type, camp) => { camps[camp].reserves = 9000; const b = poserFini(type, camp); camps[camp].reserves = 9000; return b; };
      const unite = (type, camp, x, y, costaud) => { const u = creerUnite(type, camp, x, y); if(!ents.includes(u)) ents.push(u); if(costaud){ u.pvMax = 1e6; u.pv = 1e6; } return u; };
      // pret : recharges effacées et réserves pleines (sinon un refus dirait « Recharge » avant de dire la règle essayée).
      const pret = camp => { delete camps[camp].rechargesModele; camps[camp].reserves = 9000; };
      const att = (camp, lab, cle, cible) => executerOrdre(camp, {type:'attaqueModele', id:lab.id, cle, cibleId:cible ? cible.id : undefined});
      const par = (camp, lab, cle, cible) => executerOrdre(camp, {type:'defenseModele', id:lab.id, cle, cibleId:cible ? cible.id : undefined});
      const attP = (camp, lab, cle, cible) => { pret(camp); return att(camp, lab, cle, cible); };
      const libre = b => { delete b.arret; delete b.retournee; delete b.protege; return b; };
      const finir = b => { const E = b.arret || b.retournee; if(E) E.reste = 0.04; };   // l'effet finit au pas suivant
      const ecouter = f => { vus.length = 0; ecoute = true; try { return f(); } finally { ecoute = false; } };
      const alerteDe = (camp, motif, genre) => vus.filter(v => v[0] === camp && motif.test(v[1]) && (genre === undefined || v[2] === genre));
      const nomme = (liste, camp) => liste.filter(v => v[1].includes(nomCamp(camp)));
      const dureeBlackout = (S, cas, gJ, gI) => { camps.J.generation = gJ; if(gI !== null) camps.I.generation = gI; libre(cas);
        const r = attP('J', S.lJ, 'blackout', cas); return r.ok === true && cas.arret ? cas.arret.reste : String(r.motif); };
      window.productionCentrale = b => prod[b.camp] !== undefined ? prod[b.camp] : 20;
      window.notifier = (camp, texte, genre) => { if(ecoute) vus.push([camp, texte, genre]); return a12.notifier(camp, texte, genre); };
      // (Lot IA 4 : la dérive des modèles est neutralisée pendant cette section, qui lance de nombreuses attaques sur
      // les mêmes scènes : mesuré le 11 décembre 2026, elle y montait jusqu'à 91 ; à 100, un incident tirerait au
      // hasard des bâtiments à arrêter. La dérive a ses propres essais, section 13.)
      const f12 = window.facteurDerive; window.facteurDerive = () => 0;
      try {
        // --- 12.1 Chiffres de la table ---
        { const A = ATTAQUES, D = DEFENSES_MODELE;
          const ligne = (k, gen, cout, recharge, duree) => !!A[k] && A[k].gen === gen && A[k].cout === cout && A[k].recharge === recharge && A[k].duree === duree && 'derive' in A[k];
          verdict('chiffres du cahier (synthèse § 4) : black-out G1 250 réserves, recharge 90 s, 30 s ; vol G2 200, 150 s, 60 s, 40 % plafonné à 500 ; brouillage G2 300, 120 s, 30 s ; prise de contrôle G3 500, 180 s, 25 s (tourelle, bunker, batterie) ; black-out de zone G3 700, 240 s, 20 s, rayon 200 ; champ « derive » présent partout ; Redémarrer 100, recharge 45 s ; Couper un vol 150, 60 s, moitié rendue ; protection 90 s',
            CLES_ATTAQUES.slice().sort().join(',') === 'blackout,brouillage,controle,vol,zone' && ligne('blackout', 1, 250, 90, 30) && ligne('vol', 2, 200, 150, 60) && A.vol.part === 0.4 && A.vol.plafond === 500
            && ligne('brouillage', 2, 300, 120, 30) && ligne('controle', 3, 500, 180, 25) && A.controle.types.slice().sort().join(',') === 'batterie,bunker,tourelle' && ligne('zone', 3, 700, 240, 20) && A.zone.rayon === 200
            && CLES_DEFENSES.slice().sort().join(',') === 'couper,redemarrer' && D.redemarrer.cout === 100 && D.redemarrer.recharge === 45 && D.couper.cout === 150 && D.couper.recharge === 60 && D.couper.rendu === 0.5
            && PROTECTION_ATTAQUE === 90, [A, D, PROTECTION_ATTAQUE]); }
        // --- 12.2 Pare-feu ---
        verdict('pare-feu (fonction pure) : attaquant en dessous de la cible ×0,5 ; à égalité ×1 ; une génération au-dessus ×1,5 ; deux ou trois au-dessus ×2 (écarts de −3 à +3)', ctrlPareFeu() === true);
        { const S = scene(1, null), cas = pose('caserne', 'I');
          const g0 = generationEnService('I'), sans = [1, 2, 3].map(g => dureeBlackout(S, cas, g, null)).join(' ');
          verdict('pare-feu en partie, cible sans laboratoire (génération en service 0) : le black-out de 30 s dure 45 s lancé par un G1, 60 s par un G2 ou un G3', g0 === 0 && sans === '45 60 60', [g0, sans]); }
        { const S = scene(1, 1), cas = pose('caserne', 'I');
          const couples = [[1, 1], [2, 2], [3, 3], [1, 2], [1, 3], [2, 3], [2, 1], [3, 2], [3, 1]];
          const avec = couples.map(k => k[0] + '/' + k[1] + '=' + dureeBlackout(S, cas, k[0], k[1])).join(' ');
          ecouter(() => dureeBlackout(S, cas, 2, 1));
          verdict('pare-feu en partie, cible avec laboratoire (attaquant/cible) : à égalité 30 s ; attaquant en dessous 15 s ; une génération au-dessus 45 s ; deux au-dessus 60 s ; l’attaquant lit le multiplicateur (« ×1,5 »)',
            avec === '1/1=30 2/2=30 3/3=30 1/2=15 1/3=15 2/3=15 2/1=45 3/2=45 3/1=60' && alerteDe('J', /×1,5/, 'succes').length === 1, [avec, vus.slice()]); }
        // --- 12.3 Génération EN SERVICE, paiement, recharge ---
        { const S = scene(3, null), lJ = S.lJ, C = camps.J, cas = pose('caserne', 'I'), bk = pose('bunker', 'I'), us = pose('usine', 'I'), ceJ = dernier('J', 'centrale');
          prod.J = 3; pret('J');
          const g = generationEnService('J'), acq = generationAcquise('J');
          const rV = att('J', lJ, 'vol', cas), rC = att('J', lJ, 'controle', bk), rZ = att('J', lJ, 'zone', cas), bouton = empechementAttaque(lJ, 'vol'), res1 = C.reserves;
          const rien1 = !camps.I.vol && !bk.retournee && !cas.arret && !C.rechargesModele;
          const rB = att('J', lJ, 'blackout', cas);
          verdict('génération EN SERVICE : G3 acquise mais du courant pour la G1 seulement (laboratoire 2 + modèle 1) : vol, prise de contrôle et black-out de zone refusés sans rien prélever (« il faut un modèle de génération 2 / 3 en service », le bouton dit la même raison), black-out accepté',
            g === 1 && acq === 3 && [rV, rC, rZ].every(r => r.ok === false) && /génération 2 en service/.test(rV.motif) && /G1/.test(rV.motif) && /génération 3 en service/.test(rC.motif) && /génération 3 en service/.test(rZ.motif)
            && bouton === rV.motif && res1 === 9000 && rien1 && rB.ok === true && !!cas.arret && C.reserves === 8750, {g, acq, rV, rC, rZ, rB, res1});
          libre(cas); pret('J'); prod.J = 20;
          lJ.arret = {reste:10, par:'I'}; const gA = generationEnService('J'), rA = att('J', lJ, 'blackout', cas); delete lJ.arret;
          prod.J = 1; const gS = generationEnService('J'), rS = att('J', lJ, 'blackout', cas); prod.J = 20;
          lJ.enCours = true; const rT = att('J', lJ, 'blackout', cas); lJ.enCours = false;
          const rX = att('J', lJ, 'constructor', cas), rN = att('J', ceJ, 'blackout', cas), rO = att('I', lJ, 'blackout', cas);
          verdict('rien ne part, rien n’est prélevé : laboratoire à l’arrêt (génération en service 0), laboratoire sans courant (« en service : aucun »), laboratoire en chantier, attaque inconnue, ordre donné à une centrale, laboratoire d’un autre camp',
            gA === 0 && rA.ok === false && rA.motif === MOTIF_LABO_ARRET && gS === 0 && rS.ok === false && /génération 1 en service/.test(rS.motif) && /aucun/.test(rS.motif) && rT.ok === false && rX.ok === false && /inconnue/.test(rX.motif)
            && rN.ok === false && rO.ok === false && C.reserves === 9000 && camps.I.reserves === 9000 && !cas.arret && !C.rechargesModele, {gA, rA, gS, rS, rT, rX, rN, rO});
          C.reserves = 249; const r1 = att('J', lJ, 'blackout', cas), a1 = C.reserves, e1 = !cas.arret && !C.rechargesModele;
          C.reserves = 250; const r2 = att('J', lJ, 'blackout', cas), a2 = C.reserves, d2 = val(cas.arret, 'reste'), c2 = val(C.rechargesModele, 'blackout');
          verdict('paiement : avec 249 de réserves le black-out est refusé (réserves insuffisantes), rien de prélevé ni de posé ; avec 250 il part : 250 prélevés tout de suite, recharge de 90 s, bâtiment à l’arrêt 60 s (G3 contre un camp sans modèle)',
            r1.ok === false && r1.motif === MOTIF_RESERVES && r1.code === 'reserves' && a1 === 249 && e1 && r2.ok === true && a2 === 0 && d2 === 60 && c2 === 90, {r1, a1, r2, a2, d2, c2});
          C.reserves = 9000; const r3 = att('J', lJ, 'blackout', bk), a3 = C.reserves; avancer(1);
          const c3 = val(C.rechargesModele, 'blackout'), r4 = att('J', lJ, 'blackout', bk), r5 = att('J', lJ, 'vol', us), c5 = val(C.rechargesModele, 'vol');
          if(C.rechargesModele) C.rechargesModele.blackout = 0.04; avancer(0.1);
          const R6 = C.rechargesModele, sansBlackout = !!R6 && !('blackout' in R6) && proche(R6.vol, 149.9), r6 = att('J', lJ, 'blackout', bk);
          if(C.rechargesModele){ C.rechargesModele.blackout = 0.04; C.rechargesModele.vol = 0.04; } avancer(0.1);
          verdict('recharge : pendant les 90 s un second black-out est refusé sans rien prélever (« Recharge : encore 90 s », puis 89 s une seconde plus tard) ; une autre attaque reste disponible (vol, sa propre recharge de 150 s) ; la recharge finie, sa clé disparaît et l’attaque repart ; toutes finies, le champ du camp disparaît',
            r3.ok === false && /Recharge : encore 90 s/.test(r3.motif) && a3 === 9000 && proche(c3, 89) && r4.ok === false && /encore 89 s/.test(r4.motif) && r5.ok === true && c5 === 150 && sansBlackout && r6.ok === true && !!bk.arret
            && C.rechargesModele === undefined, {r3, a3, c3, r4, r5, c5, R6, r6, fin:C.rechargesModele}); }
        // --- 12.4 Chaque effet et sa fin ---
        { const S = scene(3, null), lJ = S.lJ, I = camps.I;
          // Pompe à pétrole d'abord : aucun autre revenu n'a encore pu arriver.
          const pp = caseLibre('extracteur', 'I'), pompe = creerBatiment('extracteur', 'I', pp[0], pp[1], true); if(!ents.includes(pompe)) ents.push(pompe);
          pompe.revenuT = EXTRACTEUR.periode - 0.1;
          const rP = attP('J', lJ, 'blackout', pompe), i0 = I.reserves; avancer(0.5); const i1 = I.reserves, t1 = pompe.revenuT;
          finir(pompe); avancer(0.3); const i2 = I.reserves;
          verdict('black-out sur une pompe à pétrole : plus de revenu, son horloge est figée ; à la fin le revenu reprend (+10 au terme de la période)',
            rP.ok === true && i1 === i0 && t1 === EXTRACTEUR.periode - 0.1 && i2 === i0 + EXTRACTEUR.revenu && !pompe.arret, {rP, i0, i1, t1, i2});
          // Caserne : production figée puis reprise ; alerte au camp visé, qui nomme l'attaquant.
          const cas = pose('caserne', 'I'); commander(cas, typeLent); avancer(1);
          const p0 = cas.prodT; ecouter(() => attP('J', lJ, 'blackout', cas));
          const d0 = val(cas.arret, 'reste'), alI = nomme(alerteDe('I', /Black-out/, 'alerte'), 'J').filter(v => v[1].includes(cas.def.nom)).length, alJ = alerteDe('J', /Black-out/, 'succes').length;
          avancer(2); const p1 = cas.prodT, d1 = val(cas.arret, 'reste'), fiche = ligneEtatAttaque(cas);
          finir(cas); avancer(0.1); const fin = {arret:cas.arret, protege:cas.protege}; avancer(1); const p2 = cas.prodT;
          verdict('black-out sur une caserne : 60 s (G3 contre un camp sans modèle), la production est figée (rien ne s’ajoute en 2 s), le camp visé est prévenu une fois et l’alerte nomme l’attaquant et le bâtiment, l’attaquant a son accusé ; à la fin la production reprend là où elle était et le bâtiment est protégé 90 s',
            p0 > 0.9 && d0 === 60 && alI === 1 && alJ === 1 && p1 === p0 && proche(d1, 58) && /^À l’arrêt/.test(fiche || '') && fin.arret === undefined && fin.protege > 89.9 && fin.protege <= 90 && p2 > p0 + 0.9 && cas.file.length === 1,
            {p0, d0, alI, alJ, p1, d1, fiche, fin, p2, vus:vus.slice()});
          // Défense : elle lâche sa cible et ne tire plus.
          const bk = pose('bunker', 'I'), uJ = unite(typeOuv, 'J', bk.x + 70, bk.y, true); avancer(2);
          const c0 = bk.cible, t0 = bk.tirT, rB = attP('J', lJ, 'blackout', bk), c1 = bk.cible; avancer(2); const c2 = bk.cible, t1b = bk.tirT;
          finir(bk); avancer(2); const c3 = bk.cible, t2 = bk.tirT;
          verdict('black-out sur une défense (bunker) : elle lâche sa cible tout de suite et ne tire plus pendant l’effet ; à la fin elle reprend sa cible et tire de nouveau',
            c0 === uJ && t0 > 0 && rB.ok === true && c1 === null && c2 === null && t1b === t0 && c3 === uJ && t2 > t1b, {c0:val(c0, 'id'), t0, rB, c1:val(c1, 'id'), c2:val(c2, 'id'), t1b, c3:val(c3, 'id'), t2});
          // Centrale : plus d'électricité.
          const ceI = pose('centrale', 'I'), e0 = bilanElectricite('I').produit, rE = attP('J', lJ, 'blackout', ceI), e1 = bilanElectricite('I').produit; finir(ceI); avancer(0.1); const e2 = bilanElectricite('I').produit;
          verdict('black-out sur une centrale : elle ne produit plus rien (électricité du camp 0) ; à la fin elle produit de nouveau', e0 === 20 && rE.ok === true && e1 === 0 && e2 === 20, {e0, rE, e1, e2});
          // Batterie antimissile, radars, lanceur de satellites.
          const para = pose('parasol', 'I'), r1 = pose('radar', 'I'), r2 = pose('radar', 'I'), lan = pose('lanceur', 'I'), us = pose('usine', 'I');
          para.para.fab = 1; para.para.fabT = 10; lan.sat.fab = 1; lan.sat.fabT = 10; avancer(1);
          const f0 = [para.para.fabT, lan.sat.fabT], bat0 = batterieDe('I'), n0 = radarsActifs('I');
          const ra = attP('J', lJ, 'blackout', para), rb = attP('J', lJ, 'blackout', r1), rc = attP('J', lJ, 'blackout', lan); avancer(1);
          const f1 = [para.para.fabT, lan.sat.fabT], bat1 = batterieDe('I'), n1 = radarsActifs('I');
          [para, r1, lan].forEach(finir); avancer(0.1); avancer(1);
          const f2 = [para.para.fabT, lan.sat.fabT], bat2 = batterieDe('I'), n2 = radarsActifs('I');
          verdict('black-out sur une batterie Parasol, un radar de veille et un lanceur de satellites : la batterie est hors service et sa fabrication figée, le radar ne compte plus (1 sur 2), la préparation du satellite est figée ; à la fin tout reprend',
            proche(f0[0], 9) && proche(f0[1], 9) && bat0 === para && n0 === 2 && [ra, rb, rc].every(r => r.ok === true) && f1[0] === f0[0] && f1[1] === f0[1] && bat1 === null && n1 === 1
            && f2[0] < f0[0] - 0.9 && f2[1] < f0[1] - 0.9 && bat2 === para && n2 === 2, {f0, n0, ra, rb, rc, f1, bat1:val(bat1, 'id'), n1, f2, n2});
          // Brouillage : radars du camp aveugles, radars et lanceur protégés ; cible d'un autre genre refusée.
          const rU = attP('J', lJ, 'brouillage', us), sansBrouille = !I.brouille && camps.J.reserves === 9000;
          ecouter(() => attP('J', lJ, 'brouillage', r2));
          const Q = I.brouille, q0 = Q && {par:Q.par, reste:Q.reste}, n3 = radarsActifs('I'), ch3 = chancesInterception('I'), pr = [r1.protege, r2.protege, lan.protege, para.protege];
          const alQ = nomme(alerteDe('I', /Brouillage/, 'alerte'), 'J').length;
          delete r1.protege; const rDeja = attP('J', lJ, 'brouillage', r1), payeDeja = camps.J.reserves;
          avancer(1); const q1 = val(I.brouille, 'reste');
          if(I.brouille) I.brouille.reste = 0.04; ecouter(() => avancer(0.1));
          verdict('brouillage : refusé sur un bâtiment qui n’est ni radar ni lanceur (rien de prélevé) ; sur un radar, tous les radars du camp sont aveugles 60 s (0 radar en service, chances de la batterie au plancher), le camp visé est prévenu et l’attaquant nommé, radars et lanceur protégés 60 + 90 s ; un second brouillage est refusé (« déjà brouillé ») ; à la fin les radars comptent de nouveau',
            rU.ok === false && rU.motif === MOTIF_CIBLE_VEILLE && sansBrouille && !!q0 && q0.par === 'J' && q0.reste === 60 && n3 === 0 && ch3 === chancesDepuisRadars(0) && pr[0] === 150 && pr[1] === 150 && pr[2] === 150 && pr[3] !== 150 && alQ === 1
            && rDeja.ok === false && rDeja.motif === MOTIF_DEJA_BROUILLE && payeDeja === 9000 && proche(q1, 59) && !I.brouille && radarsActifs('I') === 2 && alerteDe('I', /Brouillage/, 'succes').length === 1,
            {rU, q0, n3, ch3, pr, alQ, rDeja, q1, fin:I.brouille, n:radarsActifs('I'), vus:vus.slice()}); }
        // Laboratoire : plus aucun modèle en service, recherche en pause, centres arrêtés, la bonne cause dite.
        { const S = scene(3, 2), lJ = S.lJ, lI = S.lI, I = camps.I, ceI = pose('centreDonnees', 'I'); lI.recherche = {gen:3, reste:50}; avancer(0.5);
          const B0 = bilanElectricite('I'), q0 = lI.recherche.reste;
          ecouter(() => { attP('J', lJ, 'blackout', lI); avancer(2); });
          const B1 = bilanElectricite('I'), q1 = lI.recherche.reste, d1 = val(lI.arret, 'reste'), don1 = I.donnees, bouton = empechementAttaque(lI, 'blackout'); avancer(1); const don2 = I.donnees;
          const alertes = alerteDe('I', /./, 'alerte'), nBO = nomme(alertes.filter(v => /Black-out/.test(v[1])), 'J').length, nCause = alertes.filter(v => /subit un black-out/.test(v[1])).length,
            nFaux = alertes.filter(v => /électricité insuffisante|Modèle/.test(v[1])).length;
          finir(lI); avancer(0.1); avancer(1); const B2 = bilanElectricite('I'), q2 = lI.recherche.reste;
          verdict('black-out sur le laboratoire (G3 contre G2 : 45 s) : plus aucun modèle en service (génération 0, la G2 reste acquise), recherche en pause, centre de données arrêté, plus aucune donnée produite, ses propres attaques impossibles ; une alerte nomme l’attaquant, une autre dit la cause des arrêts (« le laboratoire d’IA subit un black-out »), aucune ne parle d’électricité ni de modèle redescendu ; à la fin tout repart',
            B0.generation === 2 && B0.servis.has(ceI.id) && B0.debit > 0 && proche(d1, 43) && B1.generation === 0 && B1.acquise === 2 && B1.laboCoupe === true && B1.coupes === 1 && B1.arrets === 2 && B1.labo === true && B1.debit === 0 && !B1.servis.has(ceI.id)
            && q1 === q0 && don2 === don1 && bouton === MOTIF_LABO_ARRET && nBO === 1 && nCause === 1 && nFaux === 0 && !lI.arret && B2.generation === 2 && B2.servis.has(ceI.id) && q2 < q0 - 0.9,
            {B0, q0, B1, q1, d1, don1, don2, bouton, nBO, nCause, nFaux, B2, q2, vus:vus.slice()}); }
        // Vol de ressources.
        { const S = scene(2, null), lJ = S.lJ, J = camps.J, I = camps.I, cas = pose('caserne', 'I'), us = pose('usine', 'I'), qg = qgDe('I');
          ecouter(() => attP('J', lJ, 'vol', cas));
          const V0 = I.vol && {par:I.vol.par, reste:I.vol.reste, pris:I.vol.pris}, paye = J.reserves, rch = val(J.rechargesModele, 'vol'), alV = nomme(alerteDe('I', /Vol de ressources/, 'alerte'), 'J').length;
          const rQG = attP('J', lJ, 'vol', qg), r2 = attP('J', lJ, 'vol', us), res2 = J.reserves;
          verdict('vol de ressources (G2 contre un camp sans modèle : 120 s) : 200 prélevés, recharge 150 s, le camp visé est prévenu et l’attaquant nommé, le bâtiment visé est protégé 120 + 90 s ; pas sur le QG ; un second vol contre le même camp est refusé sans rien prélever',
            !!V0 && V0.par === 'J' && V0.reste === 120 && V0.pris === 0 && paye === 8800 && rch === 150 && alV === 1 && cas.protege === 210 && !cas.arret && rQG.ok === false && rQG.motif === MOTIF_CIBLE_QG
            && r2.ok === false && r2.motif === MOTIF_VOL_EN_COURS && res2 === 9000, {V0, paye, rch, alV, protege:cas.protege, rQG, r2});
          const j0 = J.reserves, q1 = prelevementVol('I', 100), q2 = prelevementVol('I', 33), q3 = prelevementVol('I', 1), q4 = prelevementVol('I', 0), q5 = prelevementVol('I', -5), q6 = prelevementVol('J', 100);
          verdict('part volée (fonction du moteur) : 40 % d’un déchargement, arrondie à l’entier (100 → 40, 33 → 13, 1 → 0), rien pour un gain nul ou négatif, rien contre un camp qui n’est pas volé ; versée tout de suite au voleur et comptée dans le total',
            q1 === 40 && q2 === 13 && q3 === 0 && q4 === 0 && q5 === 0 && q6 === 0 && J.reserves === j0 + 53 && val(I.vol, 'pris') === 53, {q1, q2, q3, q4, q5, q6, gain:J.reserves - j0, pris:val(I.vol, 'pris')});
          // Par un vrai collecteur (sans quai réservé : il décharge dès qu'il est au dépôt).
          REGLES_COLLECTE.places = false;
          { const col = unite(typeCol, 'I', qg.x, qg.y + qg.rayon + 12, false); col.charge = col.def.capacite; col.ordre = ordreRecolte(noeuds.find(n => n.reste > 0) || null); col.ordre.retour = true;
            const gain = Math.round(col.def.capacite*etatIA('I').revenu), part = Math.round(gain*0.4), iA = I.reserves, jA = J.reserves, pA = val(I.vol, 'pris');
            for(let k = 0; k < 160 && col.charge > 0; k++) miseAJour(0.05);
            verdict('vol par un vrai collecteur : à son déchargement, 40 % du minerai vont au voleur, le reste à son camp',
              col.charge === 0 && part > 0 && val(I.vol, 'pris') === pA + part && J.reserves === jA + part && I.reserves === iA + gain - part, {charge:col.charge, gain, part, pris:val(I.vol, 'pris'), dJ:J.reserves - jA, dI:I.reserves - iA});
            tuer(col, null); }   // (retiré : il ne doit pas décharger de nouveau pendant les essais de fin du vol)
          REGLES_COLLECTE.places = a12.places;
          { const col2 = unite(typeCol, 'I', qg.x, qg.y + qg.rayon + 12, false), d0 = depotProche(col2); let d1 = d0;
            if(d0){ d0.arret = {reste:5, par:'J'}; d1 = depotProche(col2); delete d0.arret; }
            verdict('dépôt à l’arrêt (état posé à la main) : un collecteur ne le prend plus pour dépôt', !!d0 && d1 !== d0, [val(d0, 'id'), val(d1, 'id')]); tuer(col2, null); }
          // Plafond, puis fin à la durée.
          if(I.vol) I.vol.pris = 480;
          const j1 = J.reserves, q7 = ecouter(() => prelevementVol('I', 100)), finPlafond = !I.vol, alP = [alerteDe('I', /480|500/).length, alerteDe('J', /500/).length], q8 = prelevementVol('I', 100);
          verdict('plafond du vol : à 480 déjà pris, un déchargement de 100 ne donne que 20 (500 au plus), le vol s’arrête aussitôt et les deux camps sont prévenus du total ; ensuite plus rien n’est pris',
            q7 === 20 && J.reserves === j1 + 20 && finPlafond && alP[0] >= 1 && alP[1] >= 1 && q8 === 0, {q7, gain:J.reserves - j1, finPlafond, alP, q8, vus:vus.slice()});
          const r3 = attP('J', lJ, 'vol', us); avancer(1); const reste1 = val(I.vol, 'reste');
          if(I.vol){ I.vol.reste = 0.04; I.vol.pris = 77; }
          ecouter(() => avancer(0.1));
          verdict('fin du vol à la durée : le temps se décompte (120 s, 119 s une seconde plus tard) ; à zéro le vol s’arrête, les deux camps lisent le total pris (77)',
            r3.ok === true && proche(reste1, 119) && !I.vol && alerteDe('I', /77/).length === 1 && alerteDe('J', /77/).length === 1 && prelevementVol('I', 100) === 0, {r3, reste1, fin:I.vol, vus:vus.slice()}); }
        // Prise de contrôle.
        { const S = scene(3, null), lJ = S.lJ, J = camps.J, bk = pose('bunker', 'I'), cas = pose('caserne', 'I');
          const uI = unite(typeOuv, 'I', bk.x - 34, bk.y, true), uJ = unite(typeOuv, 'J', bk.x + 60, bk.y, true); avancer(2);
          const c0 = bk.cible, pI0 = uI.pv;
          const rCas = attP('J', lJ, 'controle', cas), sansCas = !cas.retournee && J.reserves === 9000;
          ecouter(() => attP('J', lJ, 'controle', bk));
          const R0 = bk.retournee && {par:bk.retournee.par, reste:bk.retournee.reste}, c1 = bk.cible, paye = J.reserves, alC = nomme(alerteDe('I', /contrôle/i, 'alerte'), 'J').length, rDeja = attP('J', lJ, 'blackout', bk);
          avancer(2); const c2 = bk.cible, pI1 = uI.pv, campPendant = bk.camp, fiche = ligneEtatAttaque(bk);
          finir(bk); ecouter(() => avancer(0.5)); const pI2 = uI.pv, finC = {ret:bk.retournee, protege:bk.protege}; avancer(1.5); const c3 = bk.cible, pI3 = uI.pv;
          const tou = pose('tourelle', 'I'), bat = pose('batterie', 'I'); pret('J'); const autres = [empechementAttaque(lJ, 'controle', tou), empechementAttaque(lJ, 'controle', bat)];
          verdict('prise de contrôle (G3 contre un camp sans modèle : 50 s) : refusée sur une caserne (« tourelle, bunker ou batterie mixte », rien de prélevé) ; sur un bunker, 500 prélevés, le camp visé est prévenu et l’attaquant nommé ; le bunker lâche l’unité de l’attaquant, vise et blesse une unité de son propre camp, sans changer de camp ; il ne peut pas subir une autre attaque pendant ce temps',
            c0 === uJ && rCas.ok === false && rCas.motif === MOTIF_CIBLE_DEFENSE && sansCas && !!R0 && R0.par === 'J' && R0.reste === 50 && c1 === null && paye === 8500 && alC === 1 && rDeja.ok === false && rDeja.motif === MOTIF_CIBLE_TOUCHEE
            && !!c2 && c2.camp === 'I' && c2.est === 'unite' && pI1 < pI0 && campPendant === 'I' && !!fiche && fiche.includes(nomCamp('J')) && !/^À l’arrêt/.test(fiche),
            {c0:val(c0, 'id'), rCas, R0, c1:val(c1, 'id'), paye, alC, rDeja, c2:val(c2, 'id'), uI:uI.id, uJ:uJ.id, pI0, pI1, campPendant, fiche});
          verdict('fin de la prise de contrôle : la défense revient à son camp (prévenu), elle est protégée 90 s, ne blesse plus les siens et retire sur l’ennemi ; tourelle et batterie mixte sont aussi des cibles acceptées',
            finC.ret === undefined && finC.protege > 89 && finC.protege <= 90 && alerteDe('I', /contrôle/i, 'succes').length === 1 && pI3 >= pI2 && c3 === uJ && autres[0] === null && autres[1] === null,
            {finC, pI2, pI3, c3:val(c3, 'id'), autres, vus:vus.slice()}); }
        // Black-out de zone.
        { const S = scene(3, null), lJ = S.lJ, J = camps.J, qg = qgDe('I');
          const T = pose('caserne', 'I'), A = pose('usine', 'I'), B = pose('caserne', 'I'), Ch = pose('caserne', 'I'), P = pose('radar', 'I'), D = pose('radar', 'I'), G = pose('terrier', 'I'), Jb = pose('caserne', 'J');
          const uI = unite(typeOuv, 'I', 0, 0, true), place = (e, dx, dy) => { e.x = T.x + dx; e.y = T.y + dy; };
          T.x = qg.x + 150; T.y = qg.y;
          place(A, 200, 0); place(B, 0, 201); place(Ch, 0, -100); Ch.enCours = true; place(P, 100, 100); P.protege = 30; place(D, -100, 100); D.arret = {reste:5, par:'J'};
          place(G, 60, -60); place(Jb, -60, -60); place(uI, 30, 30);
          const dans = e => Math.hypot(e.x - T.x, e.y - T.y) <= 200;
          const attendus = ents.filter(e => e.est === 'batiment' && !e.mort && e.camp === 'I' && e !== qg && !e.enCours && !galerieFermee(e) && !(e.protege > 0) && !e.arret && !e.retournee && dans(e));
          pret('J'); const mQG = empechementAttaque(lJ, 'zone', qg), mP = empechementAttaque(lJ, 'zone', P);
          ecouter(() => attP('J', lJ, 'zone', T));
          const touches = ents.filter(e => e.arret && e.arret.par === 'J' && e.arret.reste === 40);
          const alZ = nomme(alerteDe('I', /zone/i, 'alerte'), 'J').filter(v => v[1].includes(attendus.length + ' bâtiment')).length;
          verdict('black-out de zone (G3 contre un camp sans modèle : 40 s) : 700 prélevés, recharge 240 s ; touchés : le bâtiment visé et ceux à 200 px au plus (200 px oui, 201 px non) ; épargnés : le QG, une galerie fermée, un chantier, un bâtiment protégé (sa protection reste), un bâtiment déjà touché (sa durée reste), un bâtiment de l’attaquant, une unité ; l’alerte nomme l’attaquant et compte les bâtiments',
            mQG === MOTIF_CIBLE_QG && /protégé/.test(mP || '') && dans(qg) && dans(G) && galerieFermee(G) && val(T.arret, 'reste') === 40 && val(A.arret, 'reste') === 40 && !B.arret && !Ch.arret && !P.arret && P.protege === 30 && val(D.arret, 'reste') === 5
            && !G.arret && !qg.arret && !Jb.arret && !uI.arret && attendus.includes(T) && attendus.includes(A) && touches.length === attendus.length && touches.every(e => attendus.includes(e)) && J.reserves === 8300
            && val(J.rechargesModele, 'zone') === 240 && alZ === 1, {mQG, mP, touches:touches.map(e => e.id), attendus:attendus.map(e => e.id), T:T.id, A:A.id, reserves:J.reserves, alZ, vus:vus.slice()});
          finir(T); avancer(0.1);
          verdict('fin du black-out de zone : chaque bâtiment a sa propre durée (celui qui finit est protégé 90 s, son voisin reste à l’arrêt)', !T.arret && T.protege > 89.9 && proche(val(A.arret, 'reste'), 39.9), [T.protege, A.arret]); }
        // --- 12.5 Règles communes ---
        { const S = scene(1, null), lJ = S.lJ, J = camps.J, qg = qgDe('I'), cas = pose('caserne', 'I'), us = pose('usine', 'I'), ch = pose('caserne', 'I'), G = pose('terrier', 'I'), amiJ = pose('caserne', 'J'); ch.enCours = true;
          const uI = unite(typeOuv, 'I', cas.x + 80, cas.y, true), neutre = ents.find(e => e.est === 'batiment' && !e.mort && e.camp === 'N');
          // essai : le motif du refus, à condition que rien n'ait été prélevé ni posé.
          const essai = cible => { pret('J'); const r = att('J', lJ, 'blackout', cible); return r.ok === false && J.reserves === 9000 && !J.rechargesModele ? r.motif : 'accepté ou payé'; };
          const m = {qg:essai(qg), gal:essai(G), ch:essai(ch), ami:essai(amiJ), labo:essai(lJ), unite:essai(uI), inconnu:essai({id:999999}), sans:essai(null), neutre:neutre ? essai(neutre) : MOTIF_CIBLE_ENNEMIE};
          verdict('cibles refusées sans rien prélever : le QG (« hors d’atteinte »), une galerie fermée, un chantier ; un de ses propres bâtiments, un bâtiment neutre, une unité, un numéro inconnu, aucune cible (« visez un bâtiment ennemi »)',
            m.qg === MOTIF_CIBLE_QG && m.gal === MOTIF_CIBLE_GALERIE && m.ch === MOTIF_CIBLE_CHANTIER && [m.ami, m.labo, m.unite, m.inconnu, m.sans, m.neutre].every(x => x === MOTIF_CIBLE_ENNEMIE)
            && ![qg, G, ch, amiJ, lJ].some(b => b.arret) && !uI.arret, m);
          { const og = optionGaleries; let ouverte = 'x', tir = null;
            optionGaleries = true;
            try { G.gal.t0 = temps; pret('J'); ouverte = empechementAttaque(lJ, 'blackout', G); G.arret = {reste:5, par:'J'}; tir = empechementTirGalerie(G, G.x, G.y); }
            finally { delete G.arret; G.gal.t0 = null; optionGaleries = og; }
            verdict('galerie ouverte (en plein cycle de tir) : elle peut être touchée, et une galerie à l’arrêt refuse l’ordre de tir (« à l’arrêt ») ; refermée, elle est de nouveau intouchable',
              ouverte === null && /à l’arrêt/.test(tir || '') && essai(G) === MOTIF_CIBLE_GALERIE, [ouverte, tir]); }
          const r1 = attP('J', lJ, 'blackout', cas), d1 = val(cas.arret, 'reste'), m2 = essai(cas);
          us.retournee = {reste:5, par:'J'}; const m3 = essai(us); delete us.retournee;
          finir(cas); avancer(0.1); const p0 = cas.protege; avancer(1); const p1 = cas.protege, m4 = essai(cas);
          cas.protege = 1; const m5 = essai(cas);
          cas.protege = 0.04; avancer(0.1); const sansChamp = !('protege' in cas), r6 = attP('J', lJ, 'blackout', cas);
          verdict('bâtiment déjà touché (à l’arrêt ou retourné) : refusé ; protection : 90 s à partir de la fin de l’effet, qui se décomptent (attaque refusée « protégé encore 89 s », et encore à 1 s de la fin) ; les 90 s passées, le champ disparaît et l’attaque est de nouveau acceptée',
            r1.ok === true && d1 === 45 && m2 === MOTIF_CIBLE_TOUCHEE && m3 === MOTIF_CIBLE_TOUCHEE && p0 > 89.9 && p0 <= 90 && proche(p1, p0 - 1) && /protégé encore 89 s/.test(m4 || '') && /protégé encore 1 s/.test(m5 || '')
            && sansChamp && r6.ok === true && !!cas.arret, {r1, d1, m2, m3, p0, p1, m4, m5, sansChamp, r6});
          us.protege = 30; us.arret = {reste:10, par:'J'}; avancer(1);
          verdict('la protection ne se décompte pas pendant l’effet (elle court après lui)', us.protege === 30 && proche(val(us.arret, 'reste'), 9), [us.protege, us.arret]); }
        // Brouillard de guerre coché : un bâtiment vu à l'instant, pas un souvenir.
        { optionBrouillard = true;
          try {
            const S = scene(3, null), lJ = S.lJ, J = camps.J, qg = qgDe('I'), cas = pose('caserne', 'I'), lan = pose('lanceur', 'I'), rad = pose('radar', 'I'), q = equipeDe('J'); lan.sat.stock = 2;
            const vu0 = [cas, lan, rad, qg].map(b => cibleVueParCamp('J', b));
            pret('J'); const r1 = att('J', lJ, 'blackout', cas), r2 = att('J', lJ, 'blackout', qg), res1 = J.reserves, rech1 = J.rechargesModele;
            (memoireVue[q] || (memoireVue[q] = {}))[cas.id] = souvenirDe(cas);
            const connue = cibleConnue('J', cas), r3 = att('J', lJ, 'blackout', cas), res3 = J.reserves;
            const ecl = unite(typeOuv, 'J', cas.x + 60, cas.y, true), voir = b => { ecl.x = b.x + 60; ecl.y = b.y; };
            const vu1 = cibleVueParCamp('J', cas), r4 = att('J', lJ, 'blackout', cas);
            verdict('brouillard de guerre coché : un bâtiment hors de vue est refusé sans rien prélever (« hors de vue », même pour le QG : rien ne fuit de ce qu’on ne voit pas) ; un simple souvenir ne suffit pas ; vu par une unité, il est accepté ; l’ordinateur, qui voit toute la carte, n’est pas concerné',
              vu0.every(v => v === false) && r1.ok === false && r1.motif === MOTIF_CIBLE_HORS_VUE && r2.ok === false && r2.motif === MOTIF_CIBLE_HORS_VUE && res1 === 9000 && !rech1 && connue === true && r3.ok === false && r3.motif === MOTIF_CIBLE_HORS_VUE
              && res3 === 9000 && vu1 === true && r4.ok === true && !!cas.arret && cibleVueParCamp('I', lJ) === true, {vu0, r1, r2, connue, r3, vu1, r4});
            rad.protege = 5; const s1 = souvenirDe(cas), s2 = souvenirDe(rad); rad.retournee = {reste:5, par:'J'}; const s3 = souvenirDe(rad); libre(rad);
            verdict('mémoire du brouillard : le souvenir d’un bâtiment ne dit rien des attaques qu’il subit (ni arrêt, ni défense retournée, ni protection)',
              !!cas.arret && [s1, s2, s3].every(s => s.souvenir === true && !('arret' in s) && !('retournee' in s) && !('protege' in s)), [Object.keys(s1), Object.keys(s3)]);
            const zI = () => zonesSatellites(equipeDe('I')).length, I = camps.I;
            const z0 = zI(); voir(lan); const ra = attP('J', lJ, 'blackout', lan), z1 = zI(); finir(lan); avancer(0.1); const z2 = zI();
            voir(rad); const rb = attP('J', lJ, 'brouillage', rad), z3 = zI(), n3 = radarsActifs('I'); if(I.brouille) I.brouille.reste = 0.04; avancer(0.1); const z4 = zI(), n4 = radarsActifs('I');
            verdict('satellites (brouillard coché) : lanceur à l’arrêt, ses deux satellites ne montrent plus rien, puis de nouveau à la fin ; camp brouillé : satellites et radars aveugles, puis de nouveau en service',
              z0 === 2 && ra.ok === true && z1 === 0 && z2 === 2 && rb.ok === true && z3 === 0 && n3 === 0 && z4 === 2 && n4 === 1 && !I.brouille, {z0, ra, z1, z2, rb, z3, n3, z4, n4});
          } finally { optionBrouillard = false; } }
        // Parade physique : plus de laboratoire à l'attaquant, tous ses effets cessent.
        { const S = scene(3, null), lJ = S.lJ, I = camps.I, cas = pose('caserne', 'I'), bk = pose('bunker', 'I'), us = pose('usine', 'I'), rad = pose('radar', 'I');
          const rs = [attP('J', lJ, 'blackout', cas), attP('J', lJ, 'controle', bk), attP('J', lJ, 'vol', us), attP('J', lJ, 'brouillage', rad)]; avancer(0.5);
          const pendant = !!cas.arret && !!bk.retournee && !!I.vol && !!I.brouille;
          ecouter(() => { tuer(lJ, null); avancer(0.1); });
          verdict('parade physique : le laboratoire de l’attaquant détruit, ses quatre effets en cours (black-out, prise de contrôle, vol, brouillage) cessent au pas suivant ; les bâtiments libérés sont protégés ; l’attaquant est prévenu une fois, le camp visé apprend la fin du vol et du brouillage',
            rs.every(r => r.ok === true) && pendant && generationEnService('J') === 0 && !cas.arret && !bk.retournee && !I.vol && !I.brouille && cas.protege > 89.9 && bk.protege > 89.9
            && alerteDe('J', /modèle en service/, 'alerte').length === 1 && alerteDe('I', /Vol de ressources/).length === 1 && alerteDe('I', /Brouillage/).length === 1, {rs, pendant, cas:[cas.arret, cas.protege], bk:[bk.retournee, bk.protege], vol:I.vol, brouille:I.brouille, vus:vus.slice()}); }
        // --- 12.6 Défenses ---
        { const S = scene(2, 2), lJ = S.lJ, lI = S.lI, J = camps.J, I = camps.I, casJ = pose('caserne', 'J'), tJ = pose('tourelle', 'J'), casI = pose('caserne', 'I');
          const b0 = empechementDefenseModele(lJ, 'redemarrer');
          const a1 = attP('I', lI, 'blackout', casJ), d1 = val(casJ.arret, 'reste'), b1 = empechementDefenseModele(lJ, 'redemarrer');
          pret('J'); J.reserves = 99; const p0 = par('J', lJ, 'redemarrer', casJ), res0 = J.reserves, encore = !!casJ.arret;
          J.reserves = 1000; ecouter(() => par('J', lJ, 'redemarrer', casJ));
          const apres = {res:J.reserves, rech:val(J.rechargesModele, 'redemarrer'), arret:casJ.arret, protege:casJ.protege}, alR = alerteDe('J', /./, 'succes').filter(v => v[1].includes(casJ.def.nom)).length;
          const p2 = par('J', lJ, 'redemarrer', casJ), res2 = J.reserves;
          pret('I'); const mProt = empechementAttaque(lI, 'blackout', casJ);
          verdict('Redémarrer : le bouton est refusé tant que rien n’est à l’arrêt ; avec 99 de réserves, refusé sans rien prélever ; avec 100, le bâtiment repart tout de suite, 100 prélevés, recharge 45 s, le camp est prévenu, le bâtiment est protégé 90 s (une nouvelle attaque est refusée) ; pendant la recharge, refusé (« Recharge : encore 45 s »)',
            b0 === MOTIF_RIEN_A_REDEMARRER && a1.ok === true && d1 === 30 && b1 === null && p0.ok === false && p0.motif === MOTIF_RESERVES && res0 === 99 && encore && apres.res === 900 && apres.rech === 45 && apres.arret === undefined && apres.protege === 90
            && alR === 1 && p2.ok === false && /Recharge : encore 45 s/.test(p2.motif) && res2 === 900 && /protégé encore 90 s/.test(mProt || ''), {b0, a1, d1, b1, p0, apres, alR, p2, mProt});
          libre(casJ); pret('J'); const p3 = par('J', lJ, 'redemarrer', casJ), sans3 = J.reserves === 9000 && !J.rechargesModele;
          const a2 = attP('J', lJ, 'blackout', casI); pret('J');
          const p4 = par('J', lJ, 'redemarrer', casI), p5 = par('J', lJ, 'redemarrer', null), p6 = par('J', lJ, 'constructor', casJ), sans6 = J.reserves === 9000 && !J.rechargesModele && !!casI.arret;
          verdict('Redémarrer refusé sans rien prélever : sur un bâtiment intact, sur le bâtiment à l’arrêt d’un autre camp, sans cible (« visez un de vos bâtiments à l’arrêt ou retournés ») ; défense inconnue refusée',
            p3.ok === false && p3.motif === MOTIF_PAS_A_REDEMARRER && sans3 && a2.ok === true && p4.ok === false && p4.motif === MOTIF_PAS_A_REDEMARRER && p5.ok === false && p5.motif === MOTIF_PAS_A_REDEMARRER && p6.ok === false && /inconnue/.test(p6.motif) && sans6,
            {p3, a2, p4, p5, p6});
          libre(casI);
          I.generation = 3; const a3 = attP('I', lI, 'controle', tJ), d3 = val(tJ.retournee, 'reste'); pret('J'); ecouter(() => par('J', lJ, 'redemarrer', tJ));
          const fin3 = {ret:tJ.retournee, protege:tJ.protege, res:J.reserves}, al3 = alerteDe('J', /reprise/, 'succes').length; I.generation = 2;
          const a4 = attP('I', lI, 'blackout', lJ), g4 = generationEnService('J'); pret('J'); const p8 = par('J', lJ, 'redemarrer', lJ), g8 = generationEnService('J'), fin8 = {arret:lJ.arret, protege:lJ.protege};
          prod.J = 0; libre(casJ); const a5 = attP('I', lI, 'blackout', casJ), d5 = val(casJ.arret, 'reste'), g5 = generationEnService('J'); pret('J'); const p9 = par('J', lJ, 'redemarrer', casJ), fin9 = casJ.arret; prod.J = 20;
          verdict('Redémarrer une défense retournée (G3 contre G2 : 37,5 s) : elle est reprise tout de suite et protégée ; un laboratoire fini suffit : la parade marche laboratoire à l’arrêt (il se redémarre lui-même, le modèle revient) et laboratoire sans courant',
            a3.ok === true && d3 === 37.5 && fin3.ret === undefined && fin3.protege === 90 && fin3.res === 8900 && al3 === 1 && a4.ok === true && g4 === 0 && p8.ok === true && g8 === 2 && fin8.arret === undefined && fin8.protege === 90
            && a5.ok === true && d5 === 60 && g5 === 0 && p9.ok === true && fin9 === undefined, {a3, d3, fin3, al3, a4, g4, p8, g8, fin8, a5, d5, g5, p9});
          // Couper un vol.
          [casJ, lJ, tJ, casI].forEach(libre); pret('J'); pret('I');
          const k0 = par('J', lJ, 'couper'), sans0 = J.reserves === 9000 && !J.rechargesModele;
          const vole = pris => { delete J.vol; libre(casJ); pret('I'); const r = att('I', lI, 'vol', casJ); if(J.vol) J.vol.pris = pris; pret('J'); I.reserves = 9000; return r; };
          const coupe = () => { const r = par('J', lJ, 'couper'); return [r.ok, J.reserves, I.reserves, !J.vol].join(' '); };
          const v1 = vole(301), reste1 = val(J.vol, 'reste'); ecouter(() => { v1.coupe = coupe(); });
          const rech1 = val(J.rechargesModele, 'couper'), alK = [alerteDe('J', /150/, 'succes').length, alerteDe('I', /150/, 'alerte').length];
          vole(10); J.rechargesModele = {couper:60}; const kR = par('J', lJ, 'couper'), sansR = J.reserves === 9000 && !!J.vol;
          const k2 = (vole(300), coupe());
          J.generation = 1; const v3 = vole(300), reste3 = val(J.vol, 'reste'), k3 = coupe();
          J.generation = 3; const v4 = vole(300), reste4 = val(J.vol, 'reste'), k4 = coupe();
          J.generation = 2; vole(300); I.reserves = 40.7; const r5 = par('J', lJ, 'couper'), k5 = [r5.ok, J.reserves, proche(I.reserves, 0.7), !J.vol].join(' ');
          vole(300); lJ.arret = {reste:20, par:'I'}; const k6 = coupe(); delete lJ.arret;
          const k7 = (vole(0), coupe());
          verdict('Couper un vol : refusé sans vol en cours (rien de prélevé) ; 150 prélevés, recharge 60 s, le vol s’arrête ; à génération égale ou supérieure la moitié du minerai pris est rendue, arrondie vers le bas (301 → 150, 300 → 150), les deux camps le lisent ; génération inférieure à celle du voleur, ou laboratoire à l’arrêt : rien de rendu ; jamais plus que les réserves du voleur (40,7 → 40) ; rien de pris, rien de rendu ; pendant la recharge, refusé sans rien prélever',
            k0.ok === false && k0.motif === MOTIF_AUCUN_VOL && sans0 && v1.ok === true && reste1 === 60 && v1.coupe === 'true 9000 8850 true' && rech1 === 60 && alK[0] === 1 && alK[1] === 1 && kR.ok === false && /Recharge : encore 60 s/.test(kR.motif) && sansR
            && k2 === 'true 9000 8850 true' && v3.ok === true && reste3 === 90 && k3 === 'true 8850 9000 true' && v4.ok === true && reste4 === 30 && k4 === 'true 9000 8850 true' && k5 === 'true 8890 true true' && k6 === 'true 8850 9000 true'
            && k7 === 'true 8850 9000 true', {k0, v1, reste1, rech1, alK, kR, k2, reste3, k3, reste4, k4, k5, k6, k7, vus:vus.slice()}); }
        // --- 12.7 Sauvegarde et reprise, refus ---
        { const S = scene(2, null), cas = pose('caserne', 'I'), bk = pose('bunker', 'I'), rad = pose('radar', 'I'), uI = unite(typeOuv, 'I', cas.x + 90, cas.y, false), qg = qgDe('I'); avancer(1);
          cas.arret = {reste:17.25, par:'J'}; bk.retournee = {reste:21.75, par:'J'}; bk.cible = null; rad.protege = 66.5;
          camps.J.rechargesModele = {blackout:33.5, couper:12.25}; camps.I.vol = {par:'J', reste:41.5, pris:123}; camps.I.brouille = {par:'J', reste:9.75};
          const sv = Sauvegarde.capturer('ia3'), texte = JSON.stringify(sv), etat = JSON.stringify(sv.etat), tAv = temps, ids = {cas:cas.id, bk:bk.id, rad:rad.id, uI:uI.id, qg:qg.id, lJ:S.lJ.id};
          const R = {arret:'"arret":{"reste":17.25,"par":"J"}', ret:'"retournee":{"reste":21.75,"par":"J"}', pro:'"protege":66.5', rech:'"rechargesModele":{"blackout":33.5,"couper":12.25}',
            vol:'"vol":{"par":"J","reste":41.5,"pris":123}', bro:'"brouille":{"par":"J","reste":9.75}'};
          const rep = (id, est) => '"id":' + id + ',"est":"' + est + '",';
          const P = {qg:rep(ids.qg, 'batiment'), bk:rep(ids.bk, 'batiment'), uI:rep(ids.uI, 'unite'), N:'"id":"N",'};
          const une = s => texte.split(s).length === 2, E = id => ents.find(e => e.id === id);
          verdict('sauvegarde : chaque état en cours (arrêt, défense retournée, protection, recharges, vol, brouillage) est écrit une fois dans le texte ; témoin des refus : les repères du QG, du bunker, d’une unité et du camp neutre n’y apparaissent qu’une fois',
            Object.keys(R).every(k => une(R[k])) && Object.keys(P).every(k => une(P[k])), {etats:Object.keys(R).filter(k => !une(R[k])), reperes:Object.keys(P).filter(k => !une(P[k]))});
          optionCalcul = false; lancer(duel); avancer(1); reinitialiserPartie();
          let err = null; try { Sauvegarde.restaurer(JSON.parse(texte)); enJeu = true; } catch(e){ err = e.message; }
          const js = x => JSON.stringify(x);
          verdict('reprise : réglage rétabli, même heure, mêmes effets en cours sur les bâtiments et les camps ; sauvegarde refaite identique',
            !err && optionCalcul === true && temps === tAv && js(val(E(ids.cas), 'arret')) === '{"reste":17.25,"par":"J"}' && js(val(E(ids.bk), 'retournee')) === '{"reste":21.75,"par":"J"}' && val(E(ids.rad), 'protege') === 66.5
            && js(camps.J.rechargesModele) === '{"blackout":33.5,"couper":12.25}' && js(camps.I.vol) === '{"par":"J","reste":41.5,"pris":123}' && js(camps.I.brouille) === '{"par":"J","reste":9.75}'
            && JSON.stringify(Sauvegarde.capturer('ia3').etat) === etat, err);
          // Témoin : les plus grandes valeurs permises passent (les refus qui suivent ne tiennent donc qu'à la valeur abîmée).
          { const bornes = texte.replace(R.arret, '"arret":{"reste":60,"par":"J"}').replace(R.ret, '"retournee":{"reste":50,"par":"J"}').replace(R.pro, '"protege":210')
              .replace(R.rech, '"rechargesModele":{"blackout":90,"vol":150,"brouillage":120,"controle":180,"zone":240,"redemarrer":45,"couper":60}').replace(R.vol, '"vol":{"par":"J","reste":120,"pris":499}').replace(R.bro, '"brouille":{"par":"J","reste":60}');
            let e = null; try { Sauvegarde.restaurer(JSON.parse(bornes)); enJeu = true; } catch(x){ e = x.message; }
            verdict('témoin des refus : la même sauvegarde avec les plus grandes valeurs permises est acceptée (arrêt 60 s, défense retournée 50 s, protection 210 s, chaque recharge à sa valeur de table, vol 120 s et 499 pris, brouillage 60 s)',
              e === null && val(val(E(ids.cas), 'arret'), 'reste') === 60 && val(camps.I.vol, 'pris') === 499 && val(camps.J.rechargesModele, 'zone') === 240, e);
            reinitialiserPartie(); Sauvegarde.restaurer(JSON.parse(texte)); enJeu = true; }
          // (motif : la raison attendue, pour que chaque refus prouve SON contrôle et pas celui d'à côté.)
          const refus = (nom, t, motif) => { const avant = photoEtat(), q = js(camps.I.vol); let e = null; try { Sauvegarde.restaurer(JSON.parse(t)); } catch(x){ e = x.message; }
            verdict('sauvegarde refusée pour la bonne raison, rien de changé : ' + nom, !!e && motif.test(e) && t !== texte && photoEtat() === avant && js(camps.I.vol) === q, e); };
          const mA = /effet d’attaque illisible/, mP = /protection illisible/, mR = /recharge de modèle illisible/, mV = /vol illisible/, mB = /brouillage illisible/;
          const dansEnt = (repere, champ) => texte.replace(repere, repere + champ + ',');
          refus('arrêt qui n’est pas un objet', texte.replace(R.arret, '"arret":7'), mA);
          refus('arrêt nul', texte.replace(R.arret, '"arret":null'), mA);
          refus('durée d’arrêt illisible', texte.replace(R.arret, '"arret":{"reste":"longtemps","par":"J"}'), mA);
          refus('durée d’arrêt nulle', texte.replace(R.arret, '"arret":{"reste":0,"par":"J"}'), mA);
          refus('durée d’arrêt négative', texte.replace(R.arret, '"arret":{"reste":-3,"par":"J"}'), mA);
          refus('durée d’arrêt démesurée (60,5 s)', texte.replace(R.arret, '"arret":{"reste":60.5,"par":"J"}'), mA);
          refus('arrêt lancé par le camp neutre', texte.replace(R.arret, '"arret":{"reste":17.25,"par":"N"}'), mA);
          refus('arrêt lancé par un camp absent de la partie', texte.replace(R.arret, '"arret":{"reste":17.25,"par":"K"}'), mA);
          refus('arrêt lancé par le camp du bâtiment', texte.replace(R.arret, '"arret":{"reste":17.25,"par":"I"}'), mA);
          refus('arrêt sans attaquant', texte.replace(R.arret, '"arret":{"reste":17.25}'), mA);
          refus('arrêt sur un quartier général', dansEnt(P.qg, '"arret":{"reste":5,"par":"J"}'), mA);
          refus('arrêt sur une unité', dansEnt(P.uI, '"arret":{"reste":5,"par":"J"}'), mA);
          refus('arrêt et défense retournée à la fois', dansEnt(P.bk, '"arret":{"reste":5,"par":"J"}'), mA);
          refus('défense retournée sur une caserne', texte.replace(R.arret, '"retournee":{"reste":17.25,"par":"J"}'), mA);
          refus('défense retournée qui n’est pas un objet', texte.replace(R.ret, '"retournee":7'), mA);
          refus('durée de défense retournée nulle', texte.replace(R.ret, '"retournee":{"reste":0,"par":"J"}'), mA);
          refus('durée de défense retournée démesurée (50,5 s)', texte.replace(R.ret, '"retournee":{"reste":50.5,"par":"J"}'), mA);
          refus('défense retournée par son propre camp', texte.replace(R.ret, '"retournee":{"reste":21.75,"par":"I"}'), mA);
          refus('protection illisible', texte.replace(R.pro, '"protege":"oui"'), mP);
          refus('protection nulle', texte.replace(R.pro, '"protege":0'), mP);
          refus('protection négative', texte.replace(R.pro, '"protege":-1'), mP);
          refus('protection démesurée (210,5 s)', texte.replace(R.pro, '"protege":210.5'), mP);
          refus('protection sur une unité', dansEnt(P.uI, '"protege":5'), mP);
          refus('recharges qui ne sont pas un objet', texte.replace(R.rech, '"rechargesModele":7'), mR);
          refus('recharge d’une attaque inconnue', texte.replace(R.rech, '"rechargesModele":{"tempete":33.5,"couper":12.25}'), mR);
          refus('recharge d’une clé héritée (« constructor »)', texte.replace(R.rech, '"rechargesModele":{"constructor":5,"couper":12.25}'), mR);
          refus('recharge illisible', texte.replace(R.rech, '"rechargesModele":{"blackout":"x","couper":12.25}'), mR);
          refus('recharge nulle', texte.replace(R.rech, '"rechargesModele":{"blackout":0,"couper":12.25}'), mR);
          refus('recharge négative', texte.replace(R.rech, '"rechargesModele":{"blackout":33.5,"couper":-1}'), mR);
          refus('recharge d’attaque démesurée (90,5 s pour le black-out)', texte.replace(R.rech, '"rechargesModele":{"blackout":90.5,"couper":12.25}'), mR);
          refus('recharge de défense démesurée (60,5 s pour Couper un vol)', texte.replace(R.rech, '"rechargesModele":{"blackout":33.5,"couper":60.5}'), mR);
          refus('recharges sur un camp sans stock de données (camp neutre)', dansEnt(P.N, '"rechargesModele":{"blackout":5}'), mR);
          refus('vol qui n’est pas un objet', texte.replace(R.vol, '"vol":7'), mV);
          refus('vol par le camp neutre', texte.replace(R.vol, '"vol":{"par":"N","reste":41.5,"pris":123}'), mV);
          refus('vol par un camp absent de la partie', texte.replace(R.vol, '"vol":{"par":"K","reste":41.5,"pris":123}'), mV);
          refus('vol par le camp volé lui-même', texte.replace(R.vol, '"vol":{"par":"I","reste":41.5,"pris":123}'), mV);
          refus('durée de vol illisible', texte.replace(R.vol, '"vol":{"par":"J","reste":"x","pris":123}'), mV);
          refus('durée de vol nulle', texte.replace(R.vol, '"vol":{"par":"J","reste":0,"pris":123}'), mV);
          refus('durée de vol démesurée (120,5 s)', texte.replace(R.vol, '"vol":{"par":"J","reste":120.5,"pris":123}'), mV);
          refus('total volé non entier', texte.replace(R.vol, '"vol":{"par":"J","reste":41.5,"pris":1.5}'), mV);
          refus('total volé négatif', texte.replace(R.vol, '"vol":{"par":"J","reste":41.5,"pris":-1}'), mV);
          refus('total volé au plafond (500 : le vol serait déjà fini)', texte.replace(R.vol, '"vol":{"par":"J","reste":41.5,"pris":500}'), mV);
          refus('total volé illisible', texte.replace(R.vol, '"vol":{"par":"J","reste":41.5,"pris":"x"}'), mV);
          refus('vol sur un camp sans stock de données (camp neutre)', dansEnt(P.N, '"vol":{"par":"J","reste":5,"pris":0}'), mV);
          refus('brouillage qui n’est pas un objet', texte.replace(R.bro, '"brouille":7'), mB);
          refus('brouillage par le camp neutre', texte.replace(R.bro, '"brouille":{"par":"N","reste":9.75}'), mB);
          refus('brouillage par le camp brouillé lui-même', texte.replace(R.bro, '"brouille":{"par":"I","reste":9.75}'), mB);
          refus('durée de brouillage illisible', texte.replace(R.bro, '"brouille":{"par":"J","reste":"x"}'), mB);
          refus('durée de brouillage nulle', texte.replace(R.bro, '"brouille":{"par":"J","reste":0}'), mB);
          refus('durée de brouillage démesurée (60,5 s)', texte.replace(R.bro, '"brouille":{"par":"J","reste":60.5}'), mB);
          refus('brouillage sur un camp sans stock de données (camp neutre)', dansEnt(P.N, '"brouille":{"par":"J","reste":5}'), mB);
          // Sans le réglage : partie décochée (aucun bâtiment d'IA, aucun stock), un effet valide glissé sur un bâtiment.
          { optionCalcul = false; lancer(duel); camps.I.reserves = 9000; const c2 = poserFini('caserne', 'I'), b2 = poserFini('bunker', 'I');
            const tS = JSON.stringify(Sauvegarde.capturer('sans')), pc = rep(c2.id, 'batiment'), pb = rep(b2.id, 'batiment');
            const lire = t => { let e = null; try { Sauvegarde.restaurer(JSON.parse(t)); } catch(x){ e = x.message; } return e; };
            const e0 = lire(tS), e1 = lire(tS.replace(pc, pc + '"arret":{"reste":5,"par":"J"},')), e2 = lire(tS.replace(pb, pb + '"retournee":{"reste":5,"par":"J"},')), e3 = lire(tS.replace(pc, pc + '"protege":5,'));
            verdict('partie sans le réglage : la sauvegarde intacte est acceptée ; un arrêt, une défense retournée ou une protection glissés sur un bâtiment, pourtant bien formés, sont refusés (« bâtiments d’IA sans le réglage »)',
              tS.split(pc).length === 2 && tS.split(pb).length === 2 && e0 === null && [e1, e2, e3].every(e => /sans le réglage/.test(e || '')), [e0, e1, e2, e3]);
            optionCalcul = false; reinitialiserPartie(); Sauvegarde.restaurer(JSON.parse(texte)); enJeu = true; }
          avancer(1);
          { const c = E(ids.cas), b = E(ids.bk), r = E(ids.rad), RJ = camps.J.rechargesModele;
            verdict('la partie reprise continue : toutes les durées se décomptent (une seconde de moins partout), le modèle de l’attaquant est en service',
              proche(val(val(c, 'arret'), 'reste'), 16.25) && proche(val(val(b, 'retournee'), 'reste'), 20.75) && proche(val(r, 'protege'), 65.5) && proche(val(RJ, 'blackout'), 32.5) && proche(val(RJ, 'couper'), 11.25)
              && proche(val(camps.I.vol, 'reste'), 40.5) && proche(val(camps.I.brouille, 'reste'), 8.75) && generationEnService('J') === 2, [val(c, 'arret'), val(b, 'retournee'), val(r, 'protege'), RJ, camps.I.vol, camps.I.brouille]); } }
        // --- 12.8 Jamais en ligne, jamais sans le réglage, rien d'écrit sans attaque ---
        { const S = scene(1, null), lJ = S.lJ, J = camps.J, cas = pose('caserne', 'I'); avancer(2);
          const cles = /"(arret|retournee|protege|rechargesModele|brouille)":|"vol":\{/;   // des noms de champs, pas des valeurs (un ordre « arret » n'en est pas un)
          const calme = JSON.stringify(Sauvegarde.capturer('calme').etat);
          const champs = () => campsEnJeu().some(id => 'rechargesModele' in camps[id] || 'vol' in camps[id] || 'brouille' in camps[id]) || ents.some(e => 'arret' in e || 'retournee' in e || 'protege' in e);
          const sans0 = !champs();
          const r = attP('J', lJ, 'blackout', cas), pendant = JSON.stringify(Sauvegarde.capturer('attaque').etat);
          finir(cas); avancer(0.1); cas.protege = 0.04; if(J.rechargesModele) J.rechargesModele.blackout = 0.04; avancer(0.1);
          const apres = JSON.stringify(Sauvegarde.capturer('apres').etat);
          verdict('partie sans attaque : aucun champ du lot n’existe et la sauvegarde n’en porte aucun (ni « arret », ni « retournee », ni « protege », ni « rechargesModele », ni « vol », ni « brouille ») ; ils n’apparaissent qu’avec une attaque et disparaissent tous quand l’effet, la protection et la recharge sont finis',
            sans0 && !cles.test(calme) && r.ok === true && /"arret":\{/.test(pendant) && /"rechargesModele":\{/.test(pendant) && !champs() && !cles.test(apres), {sans0, calme:calme.match(cles), apres:apres.match(cles)});
          const mr = modeReseau; let rA = null, rD = null; pret('J'); J.vol = {par:'I', reste:30, pris:10};
          modeReseau = 'hote';
          try { rA = att('J', lJ, 'blackout', cas); rD = par('J', lJ, 'couper'); } finally { modeReseau = mr; }
          const intact = J.reserves === 9000 && !J.rechargesModele && !cas.arret && !!J.vol; delete J.vol;
          verdict('en ligne : les deux ordres n’ont pas de code réseau (ils ne partent pas) et l’hôte les refuserait, rien de prélevé, rien de posé',
            ordreVersReseau({type:'attaqueModele', id:lJ.id, cle:'blackout', cibleId:cas.id}) === null && ordreVersReseau({type:'defenseModele', id:lJ.id, cle:'couper'}) === null
            && !Object.prototype.hasOwnProperty.call(CODES_ORDRES, 'attaqueModele') && !Object.prototype.hasOwnProperty.call(CODES_ORDRES, 'defenseModele')
            && !!rA && rA.ok === false && rA.motif === MOTIF_SANS_ATTAQUES && !!rD && rD.ok === false && rD.motif === MOTIF_SANS_ATTAQUES && intact, {rA, rD, intact});
          optionCalcul = false; lancer(duel); camps.J.reserves = 9000; camps.I.reserves = 9000; poserFini('centrale', 'J'); const lab = poserFini('laboratoire', 'J'), c3 = poserFini('caserne', 'I'); camps.J.reserves = 9000;
          const r1 = att('J', lab, 'blackout', c3), r2 = par('J', lab, 'couper'), r3 = par('J', lab, 'redemarrer', c3), q = prelevementVol('I', 100), g = generationEnService('J'); avancer(1);
          verdict('réglage décoché (laboratoire posé de force) : attaque et défenses refusées (« ne se lancent qu’avec le réglage »), rien de prélevé, aucun vol, aucun champ du lot créé, rien dans la sauvegarde',
            [r1, r2, r3].every(x => x.ok === false && x.motif === MOTIF_SANS_ATTAQUES) && q === 0 && g === 0 && camps.J.reserves === 9000 && !champs() && !cles.test(JSON.stringify(Sauvegarde.capturer('sans').etat)), {r1, r2, r3, q, g});
          optionCalcul = true; }
        // --- 12.9 Affichage (fonctions pures) ---
        { const S = scene(1, null), lJ = S.lJ, qg = qgDe('I'), c1 = pose('caserne', 'I'), c2 = pose('usine', 'I'), b1 = pose('bunker', 'I'), b2 = pose('bunker', 'I'), uI = unite(typeOuv, 'I', c1.x + 80, c1.y, false), nJ = nomCamp('J');
          const l0 = ligneEtatAttaque(c1), e0 = texteEffetsSubis('I'), eJ = texteEffetsSubis('J');
          c1.arret = {reste:42.3, par:'J'}; b1.retournee = {reste:7.2, par:'J'};
          const l1 = ligneEtatAttaque(c1) || '', l2 = ligneEtatAttaque(b1) || '';
          // (Texte court, mot pour mot : la fiche a une hauteur fixe, une ligne d'état plus longue sortait du cadre à 1280 × 800.)
          verdict('fiche d’un bâtiment touché (fonction pure) : rien sans attaque ; « À l’arrêt (camp X) : 43 s » ou « Sous contrôle du camp X : 8 s », avec le nom du camp attaquant et les secondes restantes arrondies vers le haut (42,3 → 43 ; 7,2 → 8)',
            l0 === null && l1 === 'À l’arrêt (camp ' + nJ + ') : 43 s' && l2 === 'Sous contrôle du camp ' + nJ + ' : 8 s', [l0, l1, l2]);
          camps.I.vol = {par:'J', reste:33.2, pris:10}; camps.I.brouille = {par:'J', reste:11.5}; c2.arret = {reste:5, par:'J'};
          const e1 = texteEffetsSubis('I');
          delete c2.arret; b2.retournee = {reste:5, par:'J'}; delete camps.I.vol; delete camps.I.brouille;
          const e2 = texteEffetsSubis('I');
          [c1, c2, b1, b2].forEach(libre);
          verdict('cartouche de ce que le camp subit (fonction pure) : vide sans rien ; « 2 bâtiments à l’arrêt · 1 défense retournée · vol en cours (34 s) · brouillage (12 s) » ; accords : « 1 bâtiment à l’arrêt · 2 défenses retournées »',
            e0 === '' && eJ === '' && texteEffetsSubis('Z') === '' && e1 === '2 bâtiments à l’arrêt · 1 défense retournée · vol en cours (34 s) · brouillage (12 s)' && e2 === '1 bâtiment à l’arrêt · 2 défenses retournées' && texteEffetsSubis('I') === '', [e0, eJ, e1, e2]);
          pret('J'); const q0 = ['blackout', 'vol', 'brouillage', 'controle', 'zone', 'redemarrer', 'couper'].map(k => etiquetteModele('J', k)).join(' | ');
          camps.J.rechargesModele = {blackout:41.2, couper:60}; const q1 = ['blackout', 'vol', 'couper'].map(k => etiquetteModele('J', k)).join(' | '); pret('J');
          verdict('étiquette des boutons (fonction pure) : le prix (« 250 réserves »…), ou la recharge restante arrondie vers le haut (« recharge 42 s »)',
            q0 === '250 réserves | 200 réserves | 300 réserves | 500 réserves | 700 réserves | 100 réserves | 150 réserves' && q1 === 'recharge 42 s | 200 réserves | recharge 60 s', [q0, q1]);
          const t1 = texteArretCalcul({arrets:2, coupes:1, sansLabo:0, laboCoupe:true}), t2 = texteArretCalcul({arrets:3, coupes:1, sansLabo:0, laboCoupe:true}),
            t3 = texteArretCalcul({arrets:2, coupes:1, sansLabo:0, laboCoupe:false}), t4 = texteArretCalcul({arrets:1, sansLabo:0});
          verdict('alerte d’arrêt (fonction pure du bilan) : le bâtiment mis à l’arrêt par l’attaque n’est pas recompté ; laboratoire coupé : « … : le laboratoire d’IA subit un black-out » (un ou deux centres arrêtés) ; un autre bâtiment coupé ne change pas la cause dite (électricité)',
            /^Un bâtiment d’IA est à l’arrêt : /.test(t1) && /black-out/.test(t1) && /^2 bâtiments d’IA à l’arrêt : /.test(t2) && /black-out/.test(t2) && t3 === t4 && /^Un bâtiment d’IA est à l’arrêt : électricité insuffisante/.test(t4), [t1, t2, t3, t4]);
          pret('J'); const m0 = mode, k = [];
          try { mode = {type:'modele', id:lJ.id, cle:'blackout', defense:false}; k.push(cleCurseur(c1), cleCurseur(qg), cleCurseur(uI), cleCurseur(null), cleCurseur(lJ));
            c1.protege = 10; k.push(cleCurseur(c1)); delete c1.protege; mode = {type:'modele', id:999999, cle:'blackout', defense:false}; k.push(cleCurseur(c1)); }
          finally { mode = m0; }
          verdict('curseur pendant la visée d’une attaque : viseur rouge (« attaque ») sur une cible acceptée ; sinon le curseur de visée (« mode ») : QG, unité, vide, bâtiment à soi, bâtiment protégé, laboratoire disparu',
            k.join(',') === 'attaque,mode,mode,mode,mode,mode,mode', k); }
        // --- 12.9 bis Défauts trouvés par la relecture contradictoire (9 décembre 2026), corrigés ---
        { const S = scene(1, null), lJ = S.lJ, qI = qgDe('I'), qJ = qgDe('J'), R = faction('I').rayonAura, d = Math.hypot(qJ.x - qI.x, qJ.y - qI.y) || 1;
          // a) Bâtiment qui change de camp pendant un black-out : une pompe de l'ordinateur, arrêtée par J, puis capturée par J.
          const pP = trouverEmplacement('caserne', {x:qI.x + 260, y:qI.y + 60}), pompe = creerBatiment('extracteur', 'I', pP.c, pP.r, true);
          const temoin = creerBatiment('extracteur', 'I', pP.c, pP.r, true); capturerExtracteur(temoin, 'J');
          const sansRien = !('arret' in temoin) && !('protege' in temoin) && temoin.camp === 'J'; tuer(temoin);
          const r = attP('J', lJ, 'blackout', pompe), arrete = r.ok === true && !!pompe.arret && pompe.arret.par === 'J';
          capturerExtracteur(pompe, 'J');
          let err = null; const texte = JSON.stringify(Sauvegarde.capturer('pompe'));
          try { Sauvegarde.restaurer(JSON.parse(texte)); } catch(e){ err = e.message; }
          verdict('pompe de l’ordinateur mise à l’arrêt puis capturée par l’attaquant : le black-out s’arrête à la capture (protégée 90 s), la sauvegarde faite alors se reprend ; une capture sans attaque n’écrit ni « arret » ni « protege »',
            sansRien && arrete && pompe.camp === 'J' && !pompe.arret && pompe.protege === PROTECTION_ATTAQUE && err === null, {sansRien, arrete, camp:pompe.camp, arret:pompe.arret, protege:pompe.protege, err}); }
        { const S = scene(1, null), lJ = S.lJ, qI = qgDe('I'), qJ = qgDe('J'), R = faction('I').rayonAura, d = Math.hypot(qJ.x - qI.x, qJ.y - qI.y) || 1;
          // b) Aura : une antenne relais à l'arrêt ne donne plus rien (unité hors de l'aura du QG).
          const pR = trouverEmplacement('caserne', {x:qI.x + (qJ.x - qI.x)/d*(2*R + 300), y:qI.y + (qJ.y - qI.y)/d*(2*R + 300)}), rel = creerBatiment('relais', 'I', pR.c, pR.r, true);
          const u = unite(typeOuv, 'I', rel.x + rel.rayon + 24, rel.y, false), loinQG = Math.hypot(u.x - qI.x, u.y - qI.y) > R;
          const a0 = dansAura(u); rel.arret = {reste:10, par:'J'}; const a1 = dansAura(u); libre(rel); const a2 = dansAura(u);
          verdict('antenne relais à l’arrêt : son aura ne compte plus (unité hors de l’aura du QG : dans l’aura avant, plus pendant le black-out, de nouveau après)',
            R > 0 && loinQG && a0 === true && a1 === false && a2 === true, {R, loinQG, a0, a1, a2});
          // c) Fiche d'un radar de veille pendant un brouillage : plus « En service ».
          const rad = pose('radar', 'I'), f0 = ligneEtatDefense(rad, false).etat; camps.I.brouille = {par:'J', reste:10};
          const f1 = ligneEtatDefense(rad, false).etat; delete camps.I.brouille;
          verdict('fiche d’un radar de veille : « En service · radars du camp : 1 sur N » ; pendant un brouillage : « Brouillé · radars du camp : 0 sur N »',
            /^En service · radars du camp : 1 sur \d+$/.test(f0) && /^Brouillé · radars du camp : 0 sur \d+$/.test(f1), [f0, f1]); }
        // --- 12.9 ter Défauts trouvés par les trois autres relectures (10 décembre 2026), corrigés ---
        { const S = scene(2, null), lJ = S.lJ, r1 = pose('radar', 'I'), r2 = pose('radar', 'I'), cas = pose('caserne', 'I');
          // a) Protection après une fin anticipée : vol lancé sur un radar (120 s : protégé 210 s), brouillage lancé sur
          //    l'autre (60 s : 150 s) ; le brouillage ne raccourcit pas la protection du premier ; le brouillage fini puis le
          //    vol arrêté par son plafond, les deux protections sont rabattues à 90 s après la fin réelle.
          const rv = attP('J', lJ, 'vol', r1), p1 = r1.protege, rb = attP('J', lJ, 'brouillage', r2), p1b = r1.protege, p2 = r2.protege;
          camps.I.brouille.reste = 0.04; avancer(0.1);
          const sansBrouille = !camps.I.brouille, p2c = r2.protege, resteVol = val(camps.I.vol, 'reste');
          camps.I.vol.pris = 480; const q = prelevementVol('I', 100), fini = !camps.I.vol;
          verdict('protection après une fin anticipée : le brouillage ne raccourcit pas une protection plus longue (210 s gardés) ; le brouillage fini, la protection ne dépasse pas 90 s après la fin du vol encore en cours ; le vol arrêté par son plafond, tout est rabattu à 90 s',
            rv.ok === true && rb.ok === true && p1 === 210 && p1b === 210 && p2 === 150 && sansBrouille && proche(p2c, 149.9) && p2c <= PROTECTION_ATTAQUE + resteVol + 1e-6 && q === 20 && fini
            && r1.protege === PROTECTION_ATTAQUE && r2.protege === PROTECTION_ATTAQUE && !('protege' in cas), {rv, rb, p1, p1b, p2, sansBrouille, p2c, resteVol, q, fini, r1:r1.protege, r2:r2.protege}); }
        { const S = scene(2, null), lJ = S.lJ, us = pose('usine', 'I'), cas = pose('caserne', 'I');
          // a bis) Un vol qui finit tôt ne raccourcit pas la protection d'un bâtiment encore à l'arrêt (black-out en cours).
          const rb = attP('J', lJ, 'blackout', us), p0 = us.protege, a0 = val(us.arret, 'reste'), rv = attP('J', lJ, 'vol', cas), pc = cas.protege;
          camps.I.vol.pris = 480; prelevementVol('I', 100);
          verdict('protection après une fin anticipée : le vol arrêté par son plafond rabat à 90 s la protection du bâtiment visé par le vol, sans toucher un bâtiment encore à l’arrêt (toujours à l’arrêt, même durée, sa protection ne viendra qu’à la fin de l’arrêt)',
            rb.ok === true && rv.ok === true && !camps.I.vol && !!us.arret && a0 === 60 && us.arret.reste === a0 && p0 === us.protege && !(us.protege < a0 + PROTECTION_ATTAQUE) && pc > PROTECTION_ATTAQUE && cas.protege === PROTECTION_ATTAQUE, {rb, rv, p0, a0, us:us.protege, pc, cas:cas.protege}); }
        { const S = scene(2, null), qI = qgDe('I'), pI = trouverEmplacement('caserne', {x:qI.x + 300, y:qI.y + 80}), imm = creerBatiment('immeuble', 'N', pI.c, pI.r, true);
          // b) Sauvegarde : un occupant d'immeuble porteur d'un champ du lot est refusé pour sa raison (immeuble posé par
          //    l'essai, un vrai fantassin y entre ; le champ est posé à la main sur l'occupant avant la sauvegarde).
          const tf = Object.keys(UNITES).find(t => admisImmeuble({est:'unite', def:UNITES[t]})), occ = unite(tf, 'I', imm.x + 90, imm.y, false);
          entrerImmeuble(occ, imm); avancer(0.5);
          const lire = (champ, valeur) => { if(champ) occ[champ] = valeur; const t = JSON.stringify(Sauvegarde.capturer('occupant')); if(champ) delete occ[champ];
            let e = null; try { Sauvegarde.restaurer(JSON.parse(t)); } catch(x){ e = x.message; } return e; };
          const dedans = imm.occupants.length === 1 && imm.occupants[0] === occ && imm.camp === 'I' && !ents.includes(occ);
          const e1 = lire('protege', 5), e2 = lire('arret', {reste:5, par:'J'}), e3 = lire('retournee', {reste:5, par:'J'}), e0 = lire(null);
          verdict('sauvegarde : une protection, un arrêt ou une défense retournée posés sur l’occupant d’un immeuble sont refusés pour leur raison (« protection illisible », « effet d’attaque illisible ») ; la même partie sans ces champs se reprend',
            dedans && /protection illisible/.test(e1 || '') && /effet d’attaque illisible/.test(e2 || '') && /effet d’attaque illisible/.test(e3 || '') && e0 === null, {dedans, e1, e2, e3, e0}); }
        // --- 12.10 Mutations du lot IA 3 ---
        // Une seule scène ; chaque contrôle remet lui-même l'état qu'il touche (il est joué trois fois par mutation).
        { const S = scene(3, 3), cas = pose('caserne', 'I'), loin = pose('usine', 'I'), pres = pose('radar', 'I'), G = pose('terrier', 'I');
          commander(cas, typeLent); loin.x = cas.x; loin.y = cas.y + 201; pres.x = cas.x + 200; pres.y = cas.y;
          M12 = {lJ:S.lJ, lI:S.lI, qg:qgDe('I'), cas, loin, pres, G, ceI:dernier('I', 'centrale')};
          { const qI = M12.qg, qJ = qgDe('J'), R = faction('I').rayonAura, d = Math.hypot(qJ.x - qI.x, qJ.y - qI.y) || 1;
            const pP = trouverEmplacement('caserne', {x:qI.x + 260, y:qI.y + 60}); M12.pompe = creerBatiment('extracteur', 'I', pP.c, pP.r, true);
            const pR = trouverEmplacement('caserne', {x:qI.x + (qJ.x - qI.x)/d*(2*R + 300), y:qI.y + (qJ.y - qI.y)/d*(2*R + 300)}); M12.rel = creerBatiment('relais', 'I', pR.c, pR.r, true);
            M12.uAura = unite(typeOuv, 'I', M12.rel.x + M12.rel.rayon + 24, M12.rel.y, false); }
          const mut = (nom, nomFn, remplacements, ctrl) => {
            const temoinAvant = ctrl(); let pendant = null;
            try { window[nomFn] = fonctionModifiee(nomFn, remplacements); pendant = ctrl(); }
            finally { window[nomFn] = originaux[nomFn]; }
            const temoinApres = ctrl();
            verdict('mutation « ' + nom + ' » : le contrôle échoue, témoin intact avant et après', temoinAvant === true && pendant === false && temoinApres === true, {temoinAvant, pendant, temoinApres}); };
          mut('pare-feu inversé', 'multiplicateurPareFeu', [['gAttaquant - gCible', 'gCible - gAttaquant']], ctrlPareFeu);
          mut('quartier général touchable', 'empechementCibleAttaque', [['if(b.type === \'qg\') return MOTIF_CIBLE_QG;', '']], ctrlQG);
          mut('galerie fermée touchable', 'empechementCibleAttaque', [['if(galerieFermee(b)) return MOTIF_CIBLE_GALERIE;', '']], ctrlGalerie);
          mut('bâtiment déjà touché attaqué de nouveau', 'empechementCibleAttaque', [['if(b.arret || b.retournee) return MOTIF_CIBLE_TOUCHEE;', '']], ctrlTouche);
          mut('protection ignorée', 'empechementCibleAttaque', [['if(b.protege > 0)', 'if(false)']], ctrlProtege);
          mut('vue ignorée dans le brouillard', 'empechementCibleAttaque', [['if(!sansVue && !cibleVueParCamp(camp, b)) return MOTIF_CIBLE_HORS_VUE;', '']], ctrlVue);
          mut('génération acquise au lieu de la génération en service', 'empechementAttaque', [['g = generationEnService(b.camp)', 'g = generationAcquise(b.camp)']], ctrlGeneration);
          mut('prix de l’attaque non prélevé', 'lancerAttaque', [['camps[att].reserves -= A.cout;', '']], ctrlPrix);
          mut('recharge de l’attaque non posée', 'lancerAttaque', [['poserRechargeModele(att, cle, A.recharge);', '']], ctrlRecharge);
          mut('black-out de zone sans limite de distance', 'lancerAttaque', [['Math.hypot(e.x - cible.x, e.y - cible.y) > A.rayon || ', '']], ctrlZone);
          mut('plafond du vol ignoré', 'prelevementVol', [['Math.min(Math.round(gain*A.part), A.plafond - V.pris)', 'Math.round(gain*A.part)']], ctrlPlafond);
          mut('moitié du vol rendue sans condition de génération', 'lancerDefenseModele', [['voleur && generationEnService(camp) >= generationEnService(V.par) ?', 'voleur ?']], ctrlRendu);
          mut('black-out sans effet sur la production', 'majBatiment', [['if(b.arret){ if(b.gal && b.gal.t0 !== null) majGalerie(b, dt); return; }', '']], ctrlArretProd);
          mut('parade physique retirée', 'majAttaques', [['const coupe = hors(E.par);', 'const coupe = false;']], ctrlParade);
          mut('centrale à l’arrêt qui produit encore', 'bilanElectricite', [['if(b.arret){ if(X.genre !== \'centrale\'){ coupes++; if(X.genre === \'laboratoire\') laboCoupe = true; } continue; }', '']], ctrlElec);
          mut('radars qui comptent malgré le brouillage', 'radarsActifs', [['if(campBrouille(camp)) return 0;', '']], ctrlBrouille);
          mut('pompe capturée qui garde son black-out', 'capturerExtracteur', [['oublierEffetsModele(b);', '']], ctrlPompe);
          mut('aura d’un bâtiment à l’arrêt', 'dansAura', [[' || b.arret', '']], ctrlAura); }
      } catch(e){ verdict('section 12 (lot IA 3) sans erreur', false, e.message + ' | ' + String(e.stack || '').split('\n').slice(1, 3).join(' | ')); }
      finally {
        window.productionCentrale = a12.prodC; window.notifier = a12.notifier; REGLES_COLLECTE.places = a12.places;
        window.facteurDerive = f12;   // (lot IA 4)
        optionCalcul = a12.opt; optionBrouillard = a12.brou; optionGaleries = a12.gal; modeReseau = a12.mr; mode = a12.mode;
      }
      // Contrôles rejoués par les mutations (déclarés ici : ils se servent de la scène M12 et des aides du bloc).
      function ctrlPareFeu(){
        const m = multiplicateurPareFeu;
        return m(0, 3) === 0.5 && m(1, 3) === 0.5 && m(0, 1) === 0.5 && m(2, 3) === 0.5 && m(0, 0) === 1 && m(1, 1) === 1 && m(3, 3) === 1 && m(1, 0) === 1.5 && m(2, 1) === 1.5 && m(3, 2) === 1.5
          && m(2, 0) === 2 && m(3, 1) === 2 && m(3, 0) === 2;
      }
      function ctrlQG(){ const M = M12; pret('J'); libre(M.cas);
        return empechementAttaque(M.lJ, 'blackout', M.qg) === MOTIF_CIBLE_QG && empechementCibleAttaque('J', M.qg) === MOTIF_CIBLE_QG && empechementAttaque(M.lJ, 'blackout', M.cas) === null; }
      function ctrlGalerie(){ const M = M12; pret('J'); return galerieFermee(M.G) && empechementAttaque(M.lJ, 'blackout', M.G) === MOTIF_CIBLE_GALERIE; }
      function ctrlTouche(){ const M = M12; pret('J'); libre(M.cas); const a = empechementAttaque(M.lJ, 'blackout', M.cas);
        M.cas.arret = {reste:5, par:'J'}; const m1 = empechementAttaque(M.lJ, 'blackout', M.cas); libre(M.cas);
        M.cas.retournee = {reste:5, par:'J'}; const m2 = empechementAttaque(M.lJ, 'blackout', M.cas); libre(M.cas);
        return a === null && m1 === MOTIF_CIBLE_TOUCHEE && m2 === MOTIF_CIBLE_TOUCHEE; }
      function ctrlProtege(){ const M = M12; pret('J'); libre(M.cas); const a = empechementAttaque(M.lJ, 'blackout', M.cas);
        M.cas.protege = 50; const m = empechementAttaque(M.lJ, 'blackout', M.cas); libre(M.cas);
        return a === null && /protégé encore 50 s/.test(m || ''); }
      function ctrlVue(){ const M = M12, b = optionBrouillard; pret('J'); libre(M.cas); const clair = empechementAttaque(M.lJ, 'blackout', M.cas);
        optionBrouillard = true;
        try { return clair === null && cibleVueParCamp('J', M.cas) === false && empechementAttaque(M.lJ, 'blackout', M.cas) === MOTIF_CIBLE_HORS_VUE; }
        finally { optionBrouillard = b; } }
      function ctrlGeneration(){ const M = M12; pret('J'); libre(M.cas); prod.J = 3;
        try { const g = generationEnService('J'), m = empechementAttaque(M.lJ, 'vol', M.cas), b = empechementAttaque(M.lJ, 'blackout', M.cas);
          return g === 1 && generationAcquise('J') === 3 && /génération 2 en service/.test(m || '') && b === null; }
        finally { prod.J = 20; } }
      function ctrlPrix(){ const M = M12; pret('J'); libre(M.cas); const r = att('J', M.lJ, 'blackout', M.cas), ok = r.ok === true && camps.J.reserves === 9000 - ATTAQUES.blackout.cout; libre(M.cas); pret('J'); return ok; }
      function ctrlRecharge(){ const M = M12; pret('J'); libre(M.cas); const r = att('J', M.lJ, 'blackout', M.cas), ok = r.ok === true && rechargeModele('J', 'blackout') === ATTAQUES.blackout.recharge && /Recharge/.test(empechementAttaque(M.lJ, 'blackout') || '');
        libre(M.cas); pret('J'); return ok; }
      function ctrlZone(){ const M = M12, tout = () => { for(const e of ents) if(e.est === 'batiment') libre(e); };
        tout(); pret('J'); const r = att('J', M.lJ, 'zone', M.cas), ok = r.ok === true && !!M.cas.arret && !!M.pres.arret && !M.loin.arret; tout(); pret('J'); return ok; }
      function ctrlPlafond(){ camps.I.vol = {par:'J', reste:60, pris:480}; const j = camps.J.reserves, q = prelevementVol('I', 100), ok = q === 20 && camps.J.reserves === j + 20 && !camps.I.vol; delete camps.I.vol; pret('J'); return ok; }
      function ctrlRendu(){ const M = M12;
        const un = () => { camps.J.vol = {par:'I', reste:30, pris:300}; pret('J'); pret('I'); const r = par('J', M.lJ, 'couper'), d = [r.ok, camps.J.reserves, camps.I.reserves, !camps.J.vol].join(' '); delete camps.J.vol; return d; };
        let bas = null; prod.J = 3; try { bas = un(); } finally { prod.J = 20; }
        const haut = un(); pret('J'); pret('I');
        return bas === 'true 8850 9000 true' && haut === 'true 9000 8850 true'; }
      function ctrlArretProd(){ const c = M12.cas; libre(c); c.prodT = 0; c.arret = {reste:20, par:'J'}; avancer(0.5); const fige = c.prodT; libre(c); avancer(0.5); const repart = c.prodT; c.prodT = 0;
        return c.file.length === 1 && fige === 0 && repart > 0.4; }
      function ctrlParade(){ const c = M12.cas; libre(c); c.arret = {reste:20, par:'J'}; avancer(0.1); const tient = !!c.arret;
        prod.J = 0; try { avancer(0.1); } finally { prod.J = 20; }
        const leve = !c.arret; libre(c); return tient && leve; }
      function ctrlElec(){ const c = M12.ceI; libre(c); const p0 = bilanElectricite('I').produit; c.arret = {reste:5, par:'J'}; const p1 = bilanElectricite('I').produit; libre(c); return p0 === 20 && p1 === 0; }
      function ctrlPompe(){ const p = M12.pompe; libre(p); p.camp = 'I'; p.arret = {reste:20, par:'J'}; capturerExtracteur(p, 'J');
        const ok = p.camp === 'J' && !p.arret && p.protege === PROTECTION_ATTAQUE; libre(p); p.camp = 'I'; return ok; }
      function ctrlAura(){ const M = M12; libre(M.rel); const a = dansAura(M.uAura); M.rel.arret = {reste:5, par:'J'}; const b = dansAura(M.uAura); libre(M.rel); return a === true && b === false; }
      function ctrlBrouille(){ const n0 = radarsActifs('I'); camps.I.brouille = {par:'J', reste:5}; const n1 = radarsActifs('I'); delete camps.I.brouille; return n0 === 1 && n1 === 0; } }
    // ---------- 13. Lot IA 4 (11 décembre 2026, version 66) : dérive des modèles et garde-fous ----------
    // Scènes posées à la main, comme la section 12 (électricité fixée par l'essai, générations et valeurs posées) ; tout
    // le reste est le code du jeu. Section à part : son propre try / finally, qui remet option, brouillard, galeries, mode
    // réseau, notifier, productionCentrale et les fonctions mutées comme elle les a trouvés.
    { const a13 = {opt:optionCalcul, brou:optionBrouillard, gal:optionGaleries, mr:modeReseau, notifier:window.notifier, prodC:window.productionCentrale};
      const o13 = {};
      for(const k of ['facteurDerive', 'seuilsFranchis', 'candidatsIncident', 'majDerive', 'avancerGardeFou', 'commanderGardeFou', 'empechementGardeFou', 'lancerAttaque', 'majAttaques', 'empechementAttaque', 'empechementDefenseModele', 'rabattreProtections', 'majCalcul']) o13[k] = window[k];
      optionCalcul = true; optionBrouillard = false;
      const prod = {J:20, I:20}, vus = []; let ecoute = false, M13 = null;
      const ecouter = f => { vus.length = 0; ecoute = true; try { return f(); } finally { ecoute = false; } };
      const dits = (camp, motif, genre) => vus.filter(v => v[0] === camp && motif.test(v[1]) && (genre === undefined || v[2] === genre));
      const val = (o, k) => o ? o[k] : undefined;
      const proche = (a, b, eps) => typeof a === 'number' && Math.abs(a - b) < (eps || 1e-6);
      const pose = (type, camp) => { camps[camp].reserves = 9000; const b = poserFini(type, camp); camps[camp].reserves = 9000; return b; };
      // Scène : duel, une centrale et un laboratoire au joueur (génération acquise gJ) ; de même à l'ordinateur si gI
      // n'est pas null.
      const scene = (gJ, gI) => { prod.J = 20; prod.I = 20; lancer(duel); camps.J.reserves = 9000; camps.I.reserves = 9000;
        pose('centrale', 'J'); const lJ = pose('laboratoire', 'J'); camps.J.generation = gJ; let lI = null;
        if(gI !== null){ pose('centrale', 'I'); lI = pose('laboratoire', 'I'); camps.I.generation = gI; }
        return {lJ, lI}; };
      const pret = camp => { delete camps[camp].rechargesModele; camps[camp].reserves = 9000; };
      const att = (camp, lab, cle, cible) => { pret(camp); return executerOrdre(camp, {type:'attaqueModele', id:lab.id, cle, cibleId:cible ? cible.id : undefined}); };
      const gf = (camp, lab) => executerOrdre(camp, {type:'gardeFou', id:lab.id});
      const libre = b => { delete b.arret; delete b.retournee; delete b.protege; return b; };
      const tousLibres = () => { for(const e of ents) if(e.est === 'batiment') libre(e); for(const id of campsEnJeu()){ delete camps[id].vol; delete camps[id].brouille; } };
      const calme = camp => { const C = camps[camp]; delete C.derive; delete C.gardeFous; delete C.incident; tousLibres(); pret(camp); };
      window.productionCentrale = b => prod[b.camp] !== undefined ? prod[b.camp] : 20;
      window.notifier = (camp, texte, genre) => { if(ecoute) vus.push([camp, texte, genre]); return a13.notifier(camp, texte, genre); };
      try {
        // --- 13.1 Chiffres ---
        verdict('lot IA 4, chiffres du cahier (synthèse § 3) : dérive de 0 à 100 ; G2 +2 et G3 +5 par minute, G1 rien ; +5 / +8 / +5 / +12 / +12 par attaque (black-out, vol, brouillage, prise de contrôle, zone) ; garde-fous 200 + 50, 350 + 100, 500 + 150, 40 s chacun, −25 % des hausses par niveau ; avertissements à 60 et 85 ; incident de 40 s, deux bâtiments, puis jauge à 50',
          DERIVE.max === 100 && DERIVE.parMinute.join() === '0,0,2,5' && DERIVE.avertissements.join() === '60,85' && DERIVE.retour === 50
          && ['blackout', 'vol', 'brouillage', 'controle', 'zone'].map(k => ATTAQUES[k].derive).join() === '5,8,5,12,12'
          && GARDE_FOUS.length === 4 && GARDE_FOUS.slice(1).map(g => g.cout + '/' + g.donnees + '/' + g.temps).join() === '200/50/40,350/100/40,500/150/40'
          && REDUCTION_GARDE_FOU === 0.25 && INCIDENT.duree === 40 && INCIDENT.batiments === 2, [DERIVE, GARDE_FOUS, INCIDENT]);
        // --- 13.2 Fonctions pures ---
        { const a = {id:1}, b = {id:2}, c = {id:3}, L = [a, b, c], ch = (T, n, l) => choisirIncident(l || L, T, n).map(x => x.id).join();
          const r = {f:[0, 1, 2, 3].map(facteurDerive).join(), h:hausseDerive(12, 2), s:[[59, 60], [59.9, 86], [60, 84], [85, 100], [70, 50], [84.99, 85]].map(p => seuilsFranchis(p[0], p[1]).join('+')).join('|'),
            c:[ch([0, 0.99], 2), ch([0.5, 0.5], 2), ch([0.999999, 0], 2), ch([0.5, 0.5], 2, [a]), ch([0.1], 2, []), ch([1, -3], 2), ch(['x', NaN], 2)].join(' ')};
          verdict('lot IA 4, fonctions pures : part des hausses gardée 1 / 0,75 / 0,5 / 0,25 selon les garde-fous ; 12 avec deux garde-fous : 6 ; G3 5 par minute, G2 2, G1 et sans modèle 0 ; seuils franchis en montant seulement ; choix de l’incident : un bâtiment par tirage, jamais deux fois le même, moins s’il en manque, tirages hors bornes ramenés dans la liste, liste d’origine intacte',
            r.f === '1,0.75,0.5,0.25' && r.h === 6 && proche(deriveParSeconde(3)*60, 5) && proche(deriveParSeconde(2)*60, 2) && deriveParSeconde(1) === 0 && deriveParSeconde(0) === 0
            && r.s === '60|60+85||||85' && r.c === '1,3 2,3 3,1 1  3,1 1,2' && L.length === 3, r); }
        // --- 13.3 Hausse due au modèle EN SERVICE ---
        { const S = scene(1, 1), lJ = S.lJ, C = camps.J;
          avancer(30); const g1 = 'derive' in C;
          C.generation = 2; avancer(30); const d2 = deriveDe('J');
          C.generation = 3; avancer(12); const d3 = deriveDe('J') - d2;
          prod.J = 3; avancer(12); const gS = generationEnService('J'), dS = deriveDe('J') - d2 - d3; prod.J = 20;
          lJ.arret = {reste:20, par:'I'}; avancer(12); const gB = generationEnService('J'), dB = deriveDe('J') - d2 - d3 - dS; delete lJ.arret;
          verdict('lot IA 4, la dérive monte avec le modèle EN SERVICE : rien en G1 (aucun champ créé en 30 s) ; +1 en 30 s en G2 ; +1 en 12 s en G3 ; G3 acquise mais G1 en service faute de courant : rien ; laboratoire à l’arrêt (black-out de l’ordinateur) : rien ; l’ordinateur, G1 en service : rien',
            !g1 && proche(d2, 1) && proche(d3, 1) && gS === 1 && proche(dS, 0) && gB === 0 && proche(dB, 0) && !('derive' in camps.I), {g1, d2, d3, gS, dS, gB, dB, I:camps.I.derive}); }
        // --- 13.4 Hausse à chaque attaque, réduite par les garde-fous ---
        { const S = scene(3, null), lJ = S.lJ, C = camps.J, cas = pose('caserne', 'I'), us = pose('usine', 'I'), bk = pose('bunker', 'I');
          const r1 = att('J', lJ, 'blackout', cas), d1 = deriveDe('J'), r2 = att('J', lJ, 'vol', us), d2 = deriveDe('J'), r3 = att('J', lJ, 'controle', bk), d3 = deriveDe('J');
          tousLibres(); C.gardeFous = 2; const r4 = att('J', lJ, 'blackout', cas), d4 = deriveDe('J');
          tousLibres(); C.gardeFous = 3; const r5 = att('J', lJ, 'blackout', cas), d5 = deriveDe('J');
          tousLibres(); delete C.rechargesModele; C.reserves = 0; const r6 = executerOrdre('J', {type:'attaqueModele', id:lJ.id, cle:'blackout', cibleId:cas.id}), d6 = deriveDe('J');
          const r7 = executerOrdre('J', {type:'defenseModele', id:lJ.id, cle:'redemarrer', cibleId:cas.id}), d7 = deriveDe('J');
          verdict('lot IA 4, chaque attaque lancée fait monter la dérive de l’attaquant : black-out +5, vol +8, prise de contrôle +12 (25) ; avec deux garde-fous un black-out ne compte que 2,5, avec trois 1,25 ; une attaque refusée (réserves) et une défense ne comptent pas ; la cible n’a pas de dérive',
            [r1, r2, r3, r4, r5].every(r => r.ok === true) && d1 === 5 && d2 === 13 && d3 === 25 && d4 === 27.5 && d5 === 28.75 && r6.ok === false && d6 === 28.75 && r7.ok === false && d7 === 28.75 && !('derive' in camps.I),
            {r1, r2, r3, r4, r5, d1, d2, d3, d4, d5, r6, d6, d7}); }
        // --- 13.5 Avertissements à 60 et 85 ---
        { const S = scene(1, null), lJ = S.lJ, C = camps.J, cas = pose('caserne', 'I');
          const essai = d0 => { tousLibres(); C.derive = d0; return ecouter(() => { att('J', lJ, 'blackout', cas); return vus.filter(v => /^Dérive du modèle à/.test(v[1])).map(v => v[0] + ':' + v[1].slice(19, 21) + ':' + v[2]).join(' '); }); };
          const e = [essai(55), essai(60), essai(80), essai(84.5), essai(95)];
          C.derive = 56; const e5 = ecouter(() => { ajouterDerive('J', 30); return vus.map(v => v[1].slice(19, 21)).join(' '); });
          C.generation = 3; C.derive = 59.99; tousLibres(); const e6 = ecouter(() => { avancer(0.5); return vus.filter(v => /^Dérive du modèle à/.test(v[1])).map(v => v[1].slice(19, 21)).join(' '); });
          verdict('lot IA 4, avertissements : au camp seulement, en alerte, une fois en franchissant 60 puis 85 en montant (55 → 60 : « 60 » ; 60 → 65 : rien ; 80 → 85 et 84,5 → 89,5 : « 85 » ; 95 → 100 : rien ; 56 → 86 d’un coup : les deux dans l’ordre ; la hausse du modèle en service avertit aussi) ; textes',
            e.join('|') === 'J:60:alerte||J:85:alerte|J:85:alerte|' && e5 === '60 85' && e6 === '60'
            && texteAvertissementDerive(60) === 'Dérive du modèle à 60 : posez un garde-fou au laboratoire d’IA.'
            && texteAvertissementDerive(85) === 'Dérive du modèle à 85 : incident à 100 (laboratoire et 2 bâtiments à l’arrêt 40 s). Posez un garde-fou ou attaquez moins.', {e, e5, e6}); }
        // --- 13.6 Incident à 100 : déclenchement, pendant, fin ---
        { const S = scene(3, 1), lJ = S.lJ, C = camps.J, us = pose('usine', 'J'), cas = pose('caserne', 'J'), qJ = qgDe('J'), cI = pose('caserne', 'I');
          const rA = att('J', lJ, 'blackout', cI), posee = !!cI.arret;
          C.derive = 99.99;
          ecouter(() => avancer(0.5));
          const stop = ents.filter(e => e.est === 'batiment' && !e.mort && e.camp === 'J' && e.arret && e.arret.incident), autres = stop.filter(e => e !== lJ);
          const D1 = {inc:C.incident, derive:C.derive, gen:generationEnService('J'), cI:!!cI.arret, aJ:dits('J', /^Incident du modèle \(dérive 100\) : laboratoire d’IA et .+ à l’arrêt 40 s, attaques coupées\. Dérive ramenée à 50 ensuite\.$/, 'alerte').length,
            aI:dits('I', /^Incident chez le camp .+ : son modèle d’IA a dérivé, son laboratoire et 2 bâtiments à l’arrêt 40 s\.$/).length, parade:dits('J', /Plus aucun modèle en service/).length, ia:dits('J', /bâtiments? d’IA/).length};
          verdict('lot IA 4, dérive à 100 (G3 en service) : incident de 40 s ; le laboratoire et deux autres bâtiments du camp à l’arrêt, jamais le QG ; la jauge reste à 100 ; le camp est prévenu en alerte, l’ordinateur aussi ; l’attaque en cours du camp s’arrête (plus aucun modèle en service), sans autre alerte d’arrêt',
            rA.ok === true && posee && D1.inc > 39.4 && D1.inc < 40 && D1.derive === 100 && lJ.arret && lJ.arret.incident === true && lJ.arret.par === 'J' && autres.length === 2 && !qJ.arret
            && D1.gen === 0 && !D1.cI && D1.aJ === 1 && D1.aI === 1 && D1.parade === 1 && D1.ia === 0, {D1, autres:autres.map(b => b.type), vus:vus.slice()});
          const rB = att('J', lJ, 'blackout', cI), resB = C.reserves; avancer(2); const fige = C.derive;
          pret('J'); const rR = executerOrdre('J', {type:'defenseModele', id:lJ.id, cle:'redemarrer', cibleId:autres[0].id}), resR = C.reserves, bouton = empechementDefenseModele(lJ, 'redemarrer');
          const fiche = ligneEtatAttaque(lJ), sub = texteEffetsSubis('J'), barre = texteDeriveBarre('J');
          verdict('lot IA 4, pendant l’incident : attaque refusée (« Incident du modèle : attaques coupées encore N s. »), rien de prélevé ; jauge figée à 100 ; Redémarrer refusé sur un bâtiment de l’incident, rien de prélevé, et le bouton dit qu’il n’y a rien à redémarrer ; fiche « À l’arrêt (incident du modèle) : N s », cartouche « incident du modèle (N s) · 3 bâtiments à l’arrêt », jauge « incident »',
            rB.ok === false && /^Incident du modèle : attaques coupées encore \d+ s\.$/.test(rB.motif) && resB === 9000 && fige === 100 && rR.ok === false && rR.motif === MOTIF_INCIDENT_REDEMARRER && resR === 9000 && !!autres[0].arret
            && bouton === MOTIF_RIEN_A_REDEMARRER && /^À l’arrêt \(incident du modèle\) : 3\d s$/.test(fiche) && /^incident du modèle \(3\d s\) · 3 bâtiments à l’arrêt$/.test(sub) && barre === 'incident', {rB, resB, fige, rR, bouton, fiche, sub, barre});
          for(const e of stop) e.arret.reste = 0.04; C.incident = 0.04;
          ecouter(() => avancer(0.1));
          verdict('lot IA 4, fin de l’incident : jauge ramenée à 50 (puis elle remonte), les bâtiments repartent d’eux-mêmes sans protection, le modèle est de nouveau en service, le camp est prévenu',
            !('incident' in C) && C.derive > 50 && C.derive < 50.01 && stop.every(e => !e.arret && !('protege' in e)) && generationEnService('J') === 3 && dits('J', /^Incident du modèle terminé : dérive ramenée à 50\.$/, 'succes').length === 1,
            {inc:C.incident, derive:C.derive, stop:stop.map(e => [e.type, e.arret, e.protege])}); }
        // --- 13.7 Bâtiments candidats, moins de deux, attaque qui porte à 100 ---
        { const S = scene(3, null), lJ = S.lJ, ce = dernier('J', 'centrale'), G = pose('terrier', 'J'), ar = pose('usine', 'J'), pr = pose('caserne', 'J');
          const p = caseLibre('caserne', 'J'); camps.J.reserves = 9000; const ch = construireBatiment('J', 'caserne', p[0], p[1], []);
          ar.arret = {reste:20, par:'I'}; pr.protege = 50;
          const L = candidatsIncident('J');
          // (Décision du propriétaire du 11 décembre 2026, « n'importe quel bâtiment » sauf le QG : la galerie fermée, exclue
          // jusque-là, devient possible ; cette attente a été retournée pour cette raison, et seulement pour elle.)
          verdict('lot IA 4, bâtiments que l’incident peut arrêter : ni le QG, ni le laboratoire (arrêté à part), ni un chantier, ni un bâtiment déjà à l’arrêt ; une galerie fermée et un bâtiment protégé contre les attaques, oui',
            galerieFermee(G) && ch.enCours && L.includes(ce) && L.includes(pr) && L.includes(G) && !L.includes(ch) && !L.includes(ar) && !L.includes(qgDe('J')) && !L.includes(lJ), L.map(b => b.type)); }
        { const S = scene(3, 1), lJ = S.lJ, ce = dernier('J', 'centrale');
          lJ.arret = {reste:20, par:'I'};
          const pris = ecouter(() => declencherIncident('J', [0.7, 0.7]));
          verdict('lot IA 4, incident avec un seul autre bâtiment possible (la centrale) : il est seul arrêté avec le laboratoire, l’alerte le nomme et l’ordinateur lit « 1 bâtiment » ; un laboratoire déjà arrêté par un black-out le reste (l’arrêt de l’ordinateur n’est pas remplacé)',
            pris.length === 1 && pris[0] === ce && ce.arret.incident === true && lJ.arret.par === 'I' && !lJ.arret.incident && dits('J', new RegExp('laboratoire d’IA et ' + ce.def.nom + ' à l’arrêt')).length === 1
            && dits('I', /son laboratoire et 1 bâtiment à l’arrêt 40 s\.$/).length === 1, {pris:pris.map(b => b.type), lab:lJ.arret, vus:vus.slice()}); }
        // Relecture du 11 décembre 2026 : textes de l'incident sans laboratoire ou sans autre bâtiment ; galerie ouverte
        // arrêtée par l'incident, puis refermée (son refus de tir nomme l'incident ; témoin : un black-out reste nommé).
        { const t1 = textesIncident('le camp Bleu', true, []), t2 = textesIncident('le camp Bleu', false, ['Caserne']), t3 = textesIncident('le camp Bleu', false, []),
            t4 = textesIncident('le camp Bleu', true, ['Usine', 'Caserne']);
          verdict('lot IA 4, textes de l’incident : laboratoire seul, sans laboratoire, ni l’un ni l’autre, et le cas habituel',
            t1.soi === 'Incident du modèle (dérive 100) : laboratoire d’IA à l’arrêt 40 s, attaques coupées. Dérive ramenée à 50 ensuite.'
            && t1.autres === 'Incident chez le camp Bleu : son modèle d’IA a dérivé, son laboratoire à l’arrêt 40 s.'
            && t2.soi === 'Incident du modèle (dérive 100) : Caserne à l’arrêt 40 s, attaques coupées. Dérive ramenée à 50 ensuite.'
            && t2.autres === 'Incident chez le camp Bleu : son modèle d’IA a dérivé, 1 bâtiment à l’arrêt 40 s.'
            && t3.soi === 'Incident du modèle (dérive 100) : attaques coupées 40 s. Dérive ramenée à 50 ensuite.'
            && t3.autres === 'Incident chez le camp Bleu : son modèle d’IA a dérivé, ses attaques sont coupées 40 s.'
            && t4.soi === 'Incident du modèle (dérive 100) : laboratoire d’IA et Usine, Caserne à l’arrêt 40 s, attaques coupées. Dérive ramenée à 50 ensuite.'
            && t4.autres === 'Incident chez le camp Bleu : son modèle d’IA a dérivé, son laboratoire et 2 bâtiments à l’arrêt 40 s.', [t1, t2, t3, t4]); }
        { const S = scene(3, null), G = pose('terrier', 'J'); G.gal.stock = 1; const x = G.x + 400, y = G.y;
          const og = optionGaleries; optionGaleries = true;   // (les galeries sont un autre réglage ; remis en place juste après)
          const m0 = empechementTirGalerie(G, x, y); G.gal.t0 = 0; const ouverte = !galerieFermee(G), cand = candidatsIncident('J').includes(G);
          arretIncident(G, 'J'); G.gal.t0 = null; const m1 = empechementTirGalerie(G, x, y);
          G.arret = {reste:20, par:'I'}; const m2 = empechementTirGalerie(G, x, y); delete G.arret; optionGaleries = og;
          verdict('lot IA 4, galerie ouverte : l’incident peut l’arrêter ; refermée, son refus de tir dit « incident du modèle » (un black-out reste « black-out »)',
            m0 === null && ouverte && cand && m1 === 'La galerie est à l’arrêt (incident du modèle).' && m2 === 'La galerie est à l’arrêt (black-out).', {m0, ouverte, cand, m1, m2}); }
        { const S = scene(3, null), C = camps.J, cas = pose('caserne', 'I'); C.derive = 95;
          const r = att('J', S.lJ, 'blackout', cas), posee = !!cas.arret, d = C.derive, res = C.reserves; avancer(0.1);
          verdict('lot IA 4, une attaque qui porte la dérive à 100 part quand même (prix payé, effet posé, jauge à 100 et pas au-delà) ; l’incident se déclenche au pas suivant et l’attaque s’arrête avec lui',
            r.ok === true && posee && d === 100 && res === 9000 - ATTAQUES.blackout.cout && C.incident > 39.8 && !cas.arret, {r, posee, d, res, inc:C.incident}); }
        // Décisions du propriétaire du 11 décembre 2026. Point 5 (choix B) : une attaque coupée par l'incident de
        // l'attaquant ne donne aucune protection à sa cible (black-out, vol, brouillage) ; témoin : coupée parce que le
        // laboratoire de l'attaquant est détruit (pas d'incident), elle en donne une, comme au lot 3.
        { const S = scene(3, null), cas = pose('caserne', 'I');
          const r = att('J', S.lJ, 'blackout', cas); declencherIncident('J', [0, 0]); avancer(0.1);
          verdict('lot IA 4, black-out coupé par l’incident de l’attaquant : la cible repart sans protection',
            r.ok === true && !cas.arret && !('protege' in cas), {r, arret:cas.arret, protege:cas.protege}); }
        { const S = scene(3, null), cas = pose('caserne', 'I');
          const r = att('J', S.lJ, 'blackout', cas); tuer(S.lJ); avancer(0.1);
          verdict('lot IA 4, témoin : black-out coupé parce que le laboratoire de l’attaquant est détruit : protection de 90 s, comme au lot 3',
            r.ok === true && !cas.arret && cas.protege > PROTECTION_ATTAQUE - 0.2 && cas.protege <= PROTECTION_ATTAQUE, {r, protege:cas.protege}); }
        for(const cle of ['vol', 'brouillage']){
          const S = scene(3, null), us = pose(cle === 'brouillage' ? 'radar' : 'usine', 'I'), aI = () => ents.filter(e => e.est === 'batiment' && !e.mort && e.camp === 'I');
          const r = att('J', S.lJ, cle, us), avant = aI().filter(e => e.protege > 0).length;
          declencherIncident('J', [0, 0]); avancer(0.1);
          const restes = aI().filter(e => 'protege' in e).map(e => e.type + ' ' + e.protege);
          verdict('lot IA 4, ' + cle + ' coupé par l’incident de l’attaquant : le camp visé ne garde aucune protection (posée au lancement)',
            r.ok === true && avant > 0 && !camps.I.vol && !camps.I.brouille && restes.length === 0, {r, avant, restes}); }
        // Point 8 : l'infobulle de la jauge dit ce que l'incident arrête vraiment.
        { const S = scene(3, null), C = camps.J; pose('usine', 'J'); pose('caserne', 'J'); avancer(0.1);
          declencherIncident('J', [0, 0]); const h1 = texteAideDerive('J', bilanElectricite('J'));
          for(const e of ents) if(e.camp === 'J' && e.arret && e.arret.incident) delete e.arret;
          tuer(S.lJ); const h2 = texteAideDerive('J', bilanElectricite('J'));
          verdict('lot IA 4, infobulle de la jauge pendant l’incident : « laboratoire et 2 bâtiments à l’arrêt » ; sans laboratoire ni bâtiment arrêté, « en cours »',
            h1 === 'Incident du modèle : laboratoire et 2 bâtiments à l’arrêt encore 40 s, attaques coupées ; la dérive repartira de 50.'
            && h2 === 'Incident du modèle : en cours encore 40 s, attaques coupées ; la dérive repartira de 50.', {h1, h2}); }
        // Point 10 : une panne de courant survenue pendant l'incident (laboratoire arrêté par lui) est annoncée à la fin de
        // l'incident ; aucune alerte de panne pendant. L'incident court ses 40 s réelles.
        { const S = scene(3, null), lJ = S.lJ, cd = pose('centreDonnees', 'J'), C = camps.J; pose('usine', 'J'); pose('caserne', 'J');
          prod.J = 500; avancer(0.2); const servi = bilanElectricite('J').servis.has(cd.id);
          // (tirages choisis pour ne jamais prendre le centre de données : arrêté par l'incident, il ne compterait pas
          // comme panne.)
          const L = candidatsIncident('J'), i1 = L[0] === cd ? 1 : 0, L2 = L.filter((b, i) => i !== i1), i2 = L2[0] === cd ? 1 : 0;
          const T = [(i1 + 0.5)/L.length, (i2 + 0.5)/L2.length];
          const r = ecouter(() => { declencherIncident('J', T); const cdPris = !!cd.arret; prod.J = lJ.def.calcul.besoin + MODELES[3].elec; avancer(20);
            const pendant = dits('J', /électricité insuffisante/).length; avancer(20.5); return {cdPris, pendant, inc:C.incident, labo:!!lJ.arret, apres:dits('J', /électricité insuffisante/).length}; });
          const cdServi = bilanElectricite('J').servis.has(cd.id); prod.J = 20;
          verdict('lot IA 4, panne de courant pendant l’incident : rien pendant, une alerte « électricité insuffisante » à la fin (centre de données resté à l’arrêt faute de courant)',
            servi && !r.cdPris && r.pendant === 0 && r.inc === undefined && !r.labo && r.apres === 1 && !cdServi, {r, servi, cdServi}); }
        // --- 13.8 Garde-fous ---
        { const S = scene(1, null), lJ = S.lJ, C = camps.J;
          C.reserves = 199; C.donnees = 1000; const r1 = gf('J', lJ); C.reserves = 1000; C.donnees = 49; const r2 = gf('J', lJ); const rien = !lJ.gardeFou && C.reserves === 1000 && C.donnees === 49;
          C.donnees = 1000; const r3 = gf('J', lJ), q = JSON.stringify(lJ.gardeFou), a3 = C.reserves + '/' + C.donnees;
          verdict('lot IA 4, garde-fou 1 : refusé avec 199 de réserves ou 49 données, rien de prélevé ; avec assez, 200 réserves et 50 données prélevées tout de suite, 40 s au laboratoire',
            r1.ok === false && r1.motif === MOTIF_RESERVES && r2.ok === false && r2.motif === MOTIF_DONNEES && rien && r3.ok === true && q === '{"niveau":1,"reste":40}' && a3 === '800/950', {r1, r2, r3, q, a3});
          const rR = executerOrdre('J', {type:'rechercherModele', id:lJ.id}), rG = gf('J', lJ), occ = !lJ.recherche && C.reserves === 800;
          avancer(1); const r39 = lJ.gardeFou.reste, f1 = ligneEtatCalcul(lJ, true);
          prod.J = 1; avancer(1); const r39b = lJ.gardeFou.reste, f2 = ligneEtatCalcul(lJ, true); prod.J = 20;
          verdict('lot IA 4, laboratoire occupé : pas de recherche pendant un garde-fou, ni de second garde-fou ; le garde-fou n’avance que laboratoire en service (39 s après une seconde, encore 39 s après une seconde sans courant) ; fiche « … · garde-fou 1 : 39 s », « (en pause) » sans courant',
            rR.ok === false && rR.motif === MOTIF_LABO_OCCUPE_GARDE_FOU && rG.ok === false && rG.motif === MOTIF_LABO_OCCUPE_GARDE_FOU && occ && proche(r39, 39) && proche(r39b, 39)
            && f1 === 'En service · modèle : G1 · garde-fou 1 : 39 s' && f2 === 'À l’arrêt : électricité insuffisante · garde-fou 1 : 39 s (en pause)', {rR, rG, r39, r39b, f1, f2});
          lJ.gardeFou.reste = 0.04; ecouter(() => avancer(0.1));
          const fin = {n:C.gardeFous, encore:'gardeFou' in lJ, dit:dits('J', /^Garde-fou 1 posé : hausses de la dérive réduites de 25 %\.$/, 'succes').length};
          const rR2 = executerOrdre('J', {type:'rechercherModele', id:lJ.id}), rG2 = gf('J', lJ); lJ.recherche = null;
          verdict('lot IA 4, garde-fou 1 posé : niveau acquis au camp, le laboratoire est libre, le camp est prévenu ; une recherche lancée ensuite occupe à son tour le laboratoire (garde-fou refusé)',
            fin.n === 1 && !fin.encore && fin.dit === 1 && rR2.ok === true && rG2.ok === false && rG2.motif === MOTIF_LABO_OCCUPE_RECHERCHE, {fin, rR2, rG2});
          C.reserves = 9000; C.donnees = 1000; const r4 = gf('J', lJ), a4 = C.reserves + '/' + C.donnees, n4 = val(lJ.gardeFou, 'niveau'); lJ.gardeFou.reste = 0.04; avancer(0.1);
          C.reserves = 9000; C.donnees = 1000; const r5 = gf('J', lJ), a5 = C.reserves + '/' + C.donnees, n5 = val(lJ.gardeFou, 'niveau'); lJ.gardeFou.reste = 0.04; avancer(0.1);
          const r6 = gf('J', lJ);
          verdict('lot IA 4, garde-fous 2 et 3 : 350 + 100 puis 500 + 150, dans l’ordre ; après le troisième : « Les trois garde-fous sont posés. »',
            r4.ok === true && a4 === '8650/900' && n4 === 2 && r5.ok === true && a5 === '8500/850' && n5 === 3 && C.gardeFous === 3 && r6.ok === false && r6.motif === MOTIF_GARDE_FOUS_POSES, {r4, a4, n4, r5, a5, n5, r6}); }
        { const S = scene(1, null), C = camps.J; C.gardeFous = 1; C.reserves = 9000; C.donnees = 1000;
          const r = gf('J', S.lJ); ecouter(() => tuer(S.lJ, null));
          const dit = dits('J', /^Laboratoire détruit : garde-fou 2 perdu\.$/, 'alerte').length, lN = pose('laboratoire', 'J'), r2 = gf('J', lN);
          verdict('lot IA 4, laboratoire détruit pendant un garde-fou : il est perdu (alerte), payé et non rendu ; le niveau déjà posé reste ; un nouveau laboratoire repart au même niveau',
            r.ok === true && dit === 1 && C.gardeFous === 1 && r2.ok === true && val(lN.gardeFou, 'niveau') === 2, {r, dit, n:C.gardeFous, r2}); }
        { const S = scene(3, null), C = camps.J; C.gardeFous = 2; avancer(12); const d2 = deriveDe('J'); calme('J'); C.gardeFous = 3; avancer(12); const d3 = deriveDe('J');
          verdict('lot IA 4, les garde-fous freinent aussi la hausse du modèle en service : G3 pendant 12 s, +0,5 avec deux garde-fous, +0,25 avec trois', proche(d2, 0.5) && proche(d3, 0.25), {d2, d3}); }
        // --- 13.9 Sauvegarde et reprise, refus ---
        { const S = scene(2, null), lJ = S.lJ, us = pose('usine', 'J'), C = camps.J; avancer(1);
          C.derive = 42.5; C.gardeFous = 1; lJ.gardeFou = {niveau:2, reste:33.5};
          const sv = Sauvegarde.capturer('ia4'), texte = JSON.stringify(sv), etat = JSON.stringify(sv.etat), ids = {lJ:lJ.id, us:us.id};
          const R = {der:'"derive":42.5', gfs:'"gardeFous":1', enc:'"gardeFou":{"niveau":2,"reste":33.5}', rech:'"recherche":null'};
          const rep = (id, est) => '"id":' + id + ',"est":"' + est + '",', P = {us:rep(ids.us, 'batiment'), N:'"id":"N",', J:'"J":{"id":"J",'};
          const une = s => texte.split(s).length === 2, E = id => ents.find(e => e.id === id), js = x => JSON.stringify(x);
          verdict('lot IA 4, sauvegarde : dérive, niveau de garde-fous et garde-fou en cours écrits une fois ; témoin des refus : repères uniques',
            Object.keys(R).every(k => une(R[k])) && Object.keys(P).every(k => une(P[k])), {etats:Object.keys(R).filter(k => !une(R[k])), reperes:Object.keys(P).filter(k => !une(P[k]))});
          optionCalcul = false; lancer(duel); avancer(1); reinitialiserPartie();
          let err = null; try { Sauvegarde.restaurer(JSON.parse(texte)); enJeu = true; } catch(e){ err = e.message; }
          verdict('lot IA 4, reprise : même dérive, même niveau, même garde-fou en cours ; sauvegarde refaite identique',
            !err && optionCalcul === true && camps.J.derive === 42.5 && camps.J.gardeFous === 1 && js(val(E(ids.lJ), 'gardeFou')) === '{"niveau":2,"reste":33.5}' && JSON.stringify(Sauvegarde.capturer('ia4').etat) === etat, err);
          { const bornes = texte.replace(R.der, '"derive":100').replace(R.gfs, '"gardeFous":2').replace(R.enc, '"gardeFou":{"niveau":3,"reste":40}');
            let e = null; try { Sauvegarde.restaurer(JSON.parse(bornes)); enJeu = true; } catch(x){ e = x.message; }
            verdict('lot IA 4, témoin des refus : les plus grandes valeurs permises passent (dérive 100, deux garde-fous, garde-fou 3 à 40 s)', e === null && camps.J.derive === 100 && val(E(ids.lJ).gardeFou, 'reste') === 40, e);
            reinitialiserPartie(); Sauvegarde.restaurer(JSON.parse(texte)); enJeu = true; }
          const refus = (nom, t, motif) => { const avant = photoEtat(); let e = null; try { Sauvegarde.restaurer(JSON.parse(t)); } catch(x){ e = x.message; }
            verdict('lot IA 4, sauvegarde refusée pour la bonne raison, rien de changé : ' + nom, !!e && motif.test(e) && t !== texte && photoEtat() === avant, e); };
          const mD = /dérive illisible/, mG = /garde-fou illisible/;
          const dansEnt = (repere, champ) => texte.replace(repere, repere + champ + ',');
          refus('dérive illisible', texte.replace(R.der, '"derive":"x"'), mD);
          refus('dérive nulle (null)', texte.replace(R.der, '"derive":null'), mD);
          refus('dérive négative', texte.replace(R.der, '"derive":-1'), mD);
          refus('dérive démesurée (100,5)', texte.replace(R.der, '"derive":100.5'), mD);
          refus('dérive sur un camp sans stock de données (camp neutre)', dansEnt(P.N, '"derive":5'), mD);
          refus('niveau de garde-fous 0', texte.replace(R.gfs, '"gardeFous":0'), mG);
          refus('niveau de garde-fous 4', texte.replace(R.gfs, '"gardeFous":4'), mG);
          refus('niveau de garde-fous non entier', texte.replace(R.gfs, '"gardeFous":1.5'), mG);
          refus('niveau de garde-fous illisible', texte.replace(R.gfs, '"gardeFous":"x"'), mG);
          refus('garde-fous sur un camp sans stock de données (camp neutre)', dansEnt(P.N, '"gardeFous":1'), mG);
          refus('garde-fou en cours qui n’est pas un objet', texte.replace(R.enc, '"gardeFou":7'), mG);
          refus('garde-fou en cours qui saute un niveau (3 avec 1 posé)', texte.replace(R.enc, '"gardeFou":{"niveau":3,"reste":33.5}'), mG);
          refus('garde-fou en cours déjà posé (1 avec 1 posé)', texte.replace(R.enc, '"gardeFou":{"niveau":1,"reste":33.5}'), mG);
          refus('garde-fou en cours de durée nulle', texte.replace(R.enc, '"gardeFou":{"niveau":2,"reste":0}'), mG);
          refus('garde-fou en cours démesuré (40,5 s)', texte.replace(R.enc, '"gardeFou":{"niveau":2,"reste":40.5}'), mG);
          refus('garde-fou en cours de durée illisible', texte.replace(R.enc, '"gardeFou":{"niveau":2,"reste":"x"}'), mG);
          refus('garde-fou en cours sur une usine', dansEnt(P.us, '"gardeFou":{"niveau":2,"reste":5}'), mG);
          refus('garde-fou et recherche en même temps', texte.replace(R.rech, '"recherche":{"gen":3,"reste":5}'), mG);
          refus('garde-fou 4 en cours avec trois posés', texte.replace(R.gfs, '"gardeFous":3').replace(R.enc, '"gardeFou":{"niveau":4,"reste":5}'), mG);
          // Sans le réglage : partie décochée ; un stock de données et une dérive glissés sur un camp.
          { optionCalcul = false; lancer(duel); const tS = JSON.stringify(Sauvegarde.capturer('sans'));
            const lire = t => { let e = null; try { Sauvegarde.restaurer(JSON.parse(t)); } catch(x){ e = x.message; } return e; };
            const e0 = lire(tS), e1 = lire(tS.replace(P.J, P.J + '"donnees":0,"derive":5,')), e2 = lire(tS.replace(P.J, P.J + '"donnees":0,"gardeFous":1,')), e3 = lire(tS.replace(P.J, P.J + '"derive":5,'));
            verdict('lot IA 4, partie sans le réglage : la sauvegarde intacte est acceptée ; une dérive ou des garde-fous glissés sur un camp sont refusés (« sans le réglage » avec un stock de données, « dérive illisible » sans)',
              tS.split(P.J).length === 2 && e0 === null && /sans le réglage/.test(e1 || '') && /sans le réglage/.test(e2 || '') && /dérive illisible/.test(e3 || ''), [e0, e1, e2, e3]);
            optionCalcul = false; reinitialiserPartie(); Sauvegarde.restaurer(JSON.parse(texte)); enJeu = true; } }
        { const S = scene(3, 1), C = camps.J; pose('usine', 'J'); pose('caserne', 'J'); const bkJ = pose('bunker', 'J'); avancer(1); calme('J');
          const pris = declencherIncident('J', [0, 0]), ids = pris.map(b => b.id).concat([S.lJ.id]);
          const sv = Sauvegarde.capturer('incident'), texte = JSON.stringify(sv), etat = JSON.stringify(sv.etat);
          const E = id => ents.find(e => e.id === id), INC = '"incident":40', ARR = '"arret":{"reste":40,"par":"J","incident":true}';
          optionCalcul = false; lancer(duel); reinitialiserPartie();
          let err = null; try { Sauvegarde.restaurer(JSON.parse(texte)); enJeu = true; } catch(e){ err = e.message; }
          verdict('lot IA 4, sauvegarde pendant un incident : reprise identique (incident du camp, jauge à 100, trois bâtiments arrêtés par l’incident) ; la partie continue',
            !err && texte.split(INC).length === 2 && texte.split(ARR).length === 4 && camps.J.incident === 40 && camps.J.derive === 100 && ids.every(id => val(val(E(id), 'arret'), 'incident') === true)
            && JSON.stringify(Sauvegarde.capturer('incident').etat) === etat, err);
          const refus = (nom, t, motif) => { const avant = photoEtat(); let e = null; try { Sauvegarde.restaurer(JSON.parse(t)); } catch(x){ e = x.message; }
            verdict('lot IA 4, sauvegarde refusée pour la bonne raison, rien de changé : ' + nom, !!e && motif.test(e) && t !== texte && photoEtat() === avant, e); };
          const mI = /incident illisible/, mA = /effet d’attaque illisible/;
          const sansInc = texte.includes(',' + INC) ? texte.replace(',' + INC, '') : texte.replace(INC + ',', '');
          refus('incident de durée nulle', texte.replace(INC, '"incident":0'), mI);
          refus('incident démesuré (40,5 s)', texte.replace(INC, '"incident":40.5'), mI);
          refus('incident illisible', texte.replace(INC, '"incident":"x"'), mI);
          refus('incident avec une jauge sous 100', texte.replace('"derive":100', '"derive":99'), mI);
          refus('incident sur un camp sans stock de données (camp neutre)', texte.replace('"id":"N",', '"id":"N",' + INC + ','), mI);
          refus('arrêt d’incident attribué à un autre camp', texte.replace(ARR, '"arret":{"reste":40,"par":"I","incident":true}'), mA);
          refus('arrêt d’incident dont la marque n’est pas « true »', texte.replace(ARR, '"arret":{"reste":40,"par":"J","incident":"oui"}'), mA);
          refus('arrêt d’incident démesuré (40,5 s)', texte.replace(ARR, '"arret":{"reste":40.5,"par":"J","incident":true}'), mA);
          refus('arrêt d’incident sans incident en cours au camp', sansInc, mA);
          refus('arrêt par son propre camp sans la marque d’incident', texte.replace(ARR, '"arret":{"reste":40,"par":"J"}'), mA);
          // Défense retournée qui porterait la marque d'incident (l'incident arrête, il ne retourne pas) ; témoin : la même
          // défense retournée sans la marque est acceptée.
          { const pBk = '"id":' + bkJ.id + ',"est":"batiment",', dans = champ => texte.replace(pBk, pBk + champ + ',');
            let e0 = null; try { Sauvegarde.restaurer(JSON.parse(dans('"retournee":{"reste":5,"par":"I"}'))); enJeu = true; } catch(x){ e0 = x.message; }
            verdict('lot IA 4, témoin : une défense du camp retournée par l’ordinateur, sans marque d’incident, est acceptée pendant l’incident', texte.split(pBk).length === 2 && !bkJ.arret && e0 === null, e0);
            reinitialiserPartie(); Sauvegarde.restaurer(JSON.parse(texte)); enJeu = true;
            refus('défense retournée marquée « incident »', dans('"retournee":{"reste":5,"par":"I","incident":true}'), mA); }
          // Relecture du 11 décembre 2026 : un arrêt d'incident ne dure pas plus que l'incident de son camp ; témoin : les
          // deux à 30 s sont acceptés.
          { const t30 = texte.replace(INC, '"incident":30').split(ARR).join('"arret":{"reste":30,"par":"J","incident":true}');
            let e0 = null; try { Sauvegarde.restaurer(JSON.parse(t30)); enJeu = true; } catch(x){ e0 = x.message; }
            verdict('lot IA 4, témoin : incident et arrêts d’incident tous à 30 s, acceptés', e0 === null && camps.J.incident === 30, e0);
            reinitialiserPartie(); Sauvegarde.restaurer(JSON.parse(texte)); enJeu = true;
            refus('arrêt d’incident plus long que l’incident du camp (40 s pour 1 s)', texte.replace(INC, '"incident":1'), mA); } }
        // --- 13.10 Jamais en ligne, jamais sans le réglage, rien d'écrit sans dérive ---
        { const S = scene(1, null), lJ = S.lJ, C = camps.J; avancer(5); const t = JSON.stringify(Sauvegarde.capturer('calme').etat);
          verdict('lot IA 4, partie sans dérive (modèle G1, aucune attaque, aucun garde-fou) : aucun champ du lot (« derive », « gardeFous », « incident », « gardeFou ») ni dans le jeu ni dans la sauvegarde',
            !/"(derive|gardeFous|incident|gardeFou)":/.test(t) && campsEnJeu().every(id => !('derive' in camps[id]) && !('gardeFous' in camps[id]) && !('incident' in camps[id])) && !('gardeFou' in lJ), t.match(/"(derive|gardeFous|incident|gardeFou)":.{0,20}/));
          const mr = modeReseau; let rH = null; modeReseau = 'hote'; try { rH = gf('J', lJ); } finally { modeReseau = mr; }
          optionCalcul = false; let rS = null, dS = null; try { rS = gf('J', lJ); dS = ajouterDerive('J', 10); } finally { optionCalcul = true; }
          verdict('lot IA 4, jamais en ligne ni sans le réglage : l’ordre gardeFou n’a pas de code réseau, l’hôte le refuse ; sans le réglage il est refusé (« … réglage … ») et la dérive ne bouge pas ; rien de prélevé',
            ordreVersReseau({type:'gardeFou', id:lJ.id}) === null && !Object.prototype.hasOwnProperty.call(CODES_ORDRES, 'gardeFou') && rH.ok === false && rS.ok === false && rS.motif === MOTIF_SANS_GARDE_FOUS
            && dS === 0 && !('derive' in C) && !lJ.gardeFou && C.reserves === 9000, {rH, rS, dS}); }
        // --- 13.11 Affichage (fonctions pures) ---
        { const S = scene(3, null), lJ = S.lJ, cd = pose('centreDonnees', 'J'), C = camps.J;
          const b0 = texteDeriveBarre('J'); C.derive = 42.7; const b1 = texteDeriveBarre('J'); C.gardeFous = 2; const h1 = texteAideDerive('J', bilanElectricite('J'));
          lJ.gardeFou = {niveau:3, reste:33.2}; const f1 = ligneEtatCalcul(lJ, true); delete lJ.gardeFou;
          lJ.arret = {reste:20, par:'I'}; const fc = ligneEtatCalcul(cd, true); delete lJ.arret;
          C.incident = 12.3; C.derive = 100; const b2 = texteDeriveBarre('J'), h2 = texteAideDerive('J', bilanElectricite('J')); delete C.incident;
          C.generation = 1; C.derive = 3; delete C.gardeFous; const h3 = texteAideDerive('J', bilanElectricite('J'));
          verdict('lot IA 4, textes : jauge « 0 », « 42 » (arrondie vers le bas), « incident » ; infobulle (dérive, hausse par minute après garde-fous, niveau, ou « stable », ou l’incident en cours) ; fiche du laboratoire avec un garde-fou en cours ; centre de données d’un laboratoire à l’arrêt : « À l’arrêt : laboratoire à l’arrêt » ; boutons d’attaque (« dérive du modèle +12 ») et de garde-fou',
            b0 === '0' && b1 === '42' && /^Dérive du modèle : 42,7 sur 100 · \+2,5 par minute \(G3 en service\) · garde-fous : 2 sur 3 \(hausses −50 %\)\. Chaque attaque/.test(h1) && f1 === 'En service · modèle : G3 · garde-fou 3 : 34 s'
            && fc === 'À l’arrêt : laboratoire à l’arrêt' && b2 === 'incident' && /^Incident du modèle : .+ encore 13 s, attaques coupées ; la dérive repartira de 50\.$/.test(h2)
            && /^Dérive du modèle : 3 sur 100 · stable \(aucun modèle G2 ou G3 en service\) · garde-fous : 0 sur 3\. /.test(h3)
            && / dérive du modèle \+12 /.test(aideAttaque('zone')) && / dérive du modèle \+5 /.test(aideAttaque('blackout')) && / dérive du modèle \+8 /.test(aideAttaque('vol')) && /^Garde-fou 2 : 40 s /.test(aideGardeFou(2)),
            {b0, b1, h1, f1, fc, b2, h2, h3}); }
        // --- 13.12 Mutations du lot IA 4 (chacune doit faire échouer SON contrôle) ---
        { const S = scene(3, null), us = pose('usine', 'J'), cas = pose('caserne', 'I');
          M13 = {lJ:S.lJ, us, cas, qg:qgDe('J'), C:camps.J};
          const mut = (nom, nomFn, remplacements, ctrl) => {
            const t0 = ctrl(); let p = null;
            try { window[nomFn] = fonctionModifiee(nomFn, remplacements); p = ctrl(); } catch(e){ p = 'erreur : ' + e.message; }
            finally { window[nomFn] = o13[nomFn]; }
            const t1 = ctrl();
            verdict('mutation « ' + nom + ' » (lot IA 4) : le contrôle échoue, témoin intact avant et après', t0 === true && p === false && t1 === true, {t0, p, t1}); };
          mut('garde-fous sans effet', 'facteurDerive', [['1 - REDUCTION_GARDE_FOU*niveau', '1']], ctrlReduction);
          mut('attaque sans dérive', 'lancerAttaque', [['ajouterDerive(att, A.derive);', '']], ctrlDeriveAttaque);
          mut('modèle en service sans dérive', 'majDerive', [['ajouterDerive(camp, deriveParSeconde(B.generation)*dt);', '']], ctrlDeriveTemps);
          mut('génération acquise au lieu de la génération en service', 'majDerive', [['deriveParSeconde(B.generation)', 'deriveParSeconde(B.acquise)']], ctrlEnService);
          mut('pas d’incident à 100', 'majDerive', [['if(deriveDe(camp) >= DERIVE.max) declencherIncident(camp);', '']], ctrlIncident);
          mut('jauge non ramenée à 50', 'majDerive', [['C.derive = DERIVE.retour;', '']], ctrlRetour);
          mut('QG arrêté par l’incident', 'candidatsIncident', [[" || b.type === 'qg'", '']], ctrlCandidats);
          mut('incident levé par la parade physique', 'majAttaques', [['if(b.arret && b.arret.incident){', 'if(false){']], ctrlTient);
          mut('attaques permises pendant l’incident', 'empechementAttaque', [["if(incidentEnCours(b.camp)) return 'Incident du modèle : attaques coupées encore ' + secondesModele(camps[b.camp].incident) + ' s.';", '']], ctrlCoupees);
          mut('Redémarrer lève l’incident', 'empechementDefenseModele', [['if(cle === \'redemarrer\' && cible && cible.camp === b.camp && cible.arret && cible.arret.incident) return MOTIF_INCIDENT_REDEMARRER;', '']], ctrlRedemarrer);
          mut('garde-fou qui avance laboratoire à l’arrêt', 'avancerGardeFou', [['|| !B.servis.has(b.id)', '']], ctrlPauseGF);
          mut('données du garde-fou non prélevées', 'commanderGardeFou', [['C.donnees -= G.donnees;', '']], ctrlPaiementGF);
          mut('garde-fou pendant une recherche', 'empechementGardeFou', [['if(b.recherche) return MOTIF_LABO_OCCUPE_RECHERCHE;', '']], ctrlOccupe);
          mut('seuil d’avertissement atteint sans avertir', 'seuilsFranchis', [['avant < s && s <= apres', 'avant < s && s < apres']], ctrlSeuil);
          // (Décisions du propriétaire du 11 décembre 2026 : points 5, 7 et 10.)
          mut('protection donnée après un black-out coupé par l’incident', 'majAttaques', [['if(coupe && incidentEnCours(E.par)) delete b.protege;', '']], ctrlSansProtection);
          mut('protection gardée après un vol coupé par l’incident', 'rabattreProtections', [['if(sansBonus && e.protege !== undefined)', 'if(false)']], ctrlSansProtectionVol);
          mut('galerie fermée exclue de l’incident', 'candidatsIncident', [['if(b.arret || b.retournee) continue;', 'if(galerieFermee(b) || b.arret || b.retournee) continue;']], ctrlGalerieFermee);
          mut('panne de courant pendant l’incident jamais annoncée', 'majCalcul', [['if(!incLabo) arretsCalculVus[id] = arretsCourant;', 'arretsCalculVus[id] = arretsCourant;']], ctrlPanneApres); }
      } catch(e){ verdict('section 13 (lot IA 4) sans erreur', false, e.message + ' | ' + String(e.stack || '').split('\n').slice(1, 3).join(' | ')); }
      finally {
        for(const k in o13) window[k] = o13[k];
        window.productionCentrale = a13.prodC; window.notifier = a13.notifier;
        optionCalcul = a13.opt; optionBrouillard = a13.brou; optionGaleries = a13.gal; modeReseau = a13.mr;
      }
      // Contrôles rejoués par les mutations (ils se servent de la scène M13 ; chacun remet l'état qu'il touche).
      function ctrlReduction(){ const M = M13; calme('J'); M.C.gardeFous = 2; const r = att('J', M.lJ, 'blackout', M.cas), ok = r.ok === true && M.C.derive === 2.5; calme('J'); return ok; }
      function ctrlDeriveAttaque(){ const M = M13; calme('J'); const r = att('J', M.lJ, 'blackout', M.cas), ok = r.ok === true && M.C.derive === 5; calme('J'); return ok; }
      function ctrlDeriveTemps(){ calme('J'); avancer(6); const ok = proche(deriveDe('J'), 0.5); calme('J'); return ok; }
      function ctrlEnService(){ calme('J'); prod.J = 3; try { avancer(6); return generationEnService('J') === 1 && deriveDe('J') === 0; } finally { prod.J = 20; calme('J'); } }
      function ctrlIncident(){ const M = M13; calme('J'); M.C.derive = 99.999; avancer(0.1); const ok = M.C.incident > 0 && !!M.lJ.arret && M.lJ.arret.incident === true; calme('J'); return ok; }
      function ctrlRetour(){ const M = M13; calme('J'); M.C.derive = 100; M.C.incident = 0.04; avancer(0.1); const ok = !('incident' in M.C) && M.C.derive >= 50 && M.C.derive < 50.01; calme('J'); return ok; }
      function ctrlCandidats(){ const M = M13, L = candidatsIncident('J'); return L.includes(M.us) && !L.includes(M.qg) && !L.includes(M.lJ); }
      function ctrlTient(){ const M = M13; calme('J'); M.C.derive = 100; M.C.incident = 20; arretIncident(M.lJ, 'J'); arretIncident(M.us, 'J'); avancer(0.1); const ok = !!M.us.arret && !!M.lJ.arret; calme('J'); return ok; }
      function ctrlSansProtection(){ const M = M13; calme('J'); const r = att('J', M.lJ, 'blackout', M.cas); declencherIncident('J', [0, 0]); avancer(0.1);
        const ok = r.ok === true && !M.cas.arret && !('protege' in M.cas); calme('J'); return ok; }
      function ctrlSansProtectionVol(){ const M = M13; calme('J'); const r = att('J', M.lJ, 'vol', M.cas); declencherIncident('J', [0, 0]); avancer(0.1);
        const ok = r.ok === true && !camps.I.vol && ents.every(e => e.camp !== 'I' || !('protege' in e)); calme('J'); return ok; }
      function ctrlGalerieFermee(){ const M = M13; M.G = M.G || pose('terrier', 'J'); calme('J'); return galerieFermee(M.G) && candidatsIncident('J').includes(M.G); }
      function ctrlPanneApres(){ const M = M13; M.cd = M.cd || pose('centreDonnees', 'J'); calme('J'); prod.J = 500; avancer(0.1);
        const r = ecouter(() => { declencherIncident('J', [0, 0]); if(M.cd.arret) return -1; prod.J = M.lJ.def.calcul.besoin + MODELES[3].elec; avancer(0.2);
          M.C.incident = 0.3; for(const e of ents) if(e.camp === 'J' && e.arret && e.arret.incident) e.arret.reste = 0.3;
          avancer(0.6); return dits('J', /électricité insuffisante/).length; });
        prod.J = 20; calme('J'); avancer(0.1); return r === 1; }
      function ctrlCoupees(){ const M = M13; calme('J'); M.C.derive = 100; M.C.incident = 10; const m = empechementAttaque(M.lJ, 'blackout'); calme('J'); return /^Incident du modèle : attaques coupées encore 10 s\.$/.test(m || ''); }
      function ctrlRedemarrer(){ const M = M13; calme('J'); arretIncident(M.us, 'J'); const r = executerOrdre('J', {type:'defenseModele', id:M.lJ.id, cle:'redemarrer', cibleId:M.us.id}), ok = r.ok === false && !!M.us.arret && M.C.reserves === 9000; calme('J'); return ok; }
      function ctrlPauseGF(){ const M = M13; calme('J'); M.lJ.gardeFou = {niveau:1, reste:40}; prod.J = 1; try { avancer(1); return M.lJ.gardeFou.reste === 40; } finally { prod.J = 20; delete M.lJ.gardeFou; } }
      function ctrlPaiementGF(){ const M = M13; calme('J'); delete M.lJ.gardeFou; M.C.donnees = 1000; const r = gf('J', M.lJ), ok = r.ok === true && M.C.donnees === 950 && M.C.reserves === 8800; delete M.lJ.gardeFou; calme('J'); return ok; }
      function ctrlOccupe(){ const M = M13; calme('J'); M.lJ.recherche = {gen:3, reste:10}; try { return empechementGardeFou(M.lJ) === MOTIF_LABO_OCCUPE_RECHERCHE; } finally { M.lJ.recherche = null; } }
      function ctrlSeuil(){ const M = M13; calme('J'); M.C.derive = 55; const n = ecouter(() => { att('J', M.lJ, 'blackout', M.cas); return dits('J', /^Dérive du modèle à 60 /).length; }); calme('J'); return n === 1; } }
    // ---------- 14. Lot IA 5 (11 décembre 2026, version 68) : délégués des modèles ----------
    // Scènes posées à la main : duel, unités de départ des deux camps retirées, ordinateurs immobiles, électricité fixée
    // par l'essai, génération posée ; tout le reste est le code du jeu. Les délégués réfléchissent dans le pas de jeu
    // (avancer) ; seuls l'immobilité d'un collecteur (posée), l'alerte d'approche (heure de jeu posée, ennemis déplacés entre
    // deux réflexions, rien d'autre ne bouge) et quelques contrôles des mutations appellent leur fonction directement.
    // Aucune scène ne porte la dérive à 100 (incident posé à la main, sans tirage). Section à part : son propre try /
    // finally, qui remet option, brouillard, galeries, mode réseau, notifier, productionCentrale et les fonctions mutées.
    { const a14 = {opt:optionCalcul, brou:optionBrouillard, gal:optionGaleries, mr:modeReseau, notifier:window.notifier, prodC:window.productionCentrale};
      const o14 = {};
      for(const k of ['delegueActif', 'librePourDelegue', 'lacherDelegues', 'delegueDefense', 'ennemisVusDelegue', 'delegueLogistique', 'delegueTactique', 'delegueCarte', 'commanderDelegue', 'zonesDelegue']) o14[k] = window[k];
      optionCalcul = true; optionBrouillard = false; optionGaleries = false;
      const prod = {J:20, I:20}, vus = []; let ecoute = false;
      const ecouter = f => { vus.length = 0; ecoute = true; try { return f(); } finally { ecoute = false; } };
      const dits = (camp, motif) => vus.filter(v => v[0] === camp && motif.test(v[1]));
      const val = (o, k) => o ? o[k] : undefined;
      window.productionCentrale = b => prod[b.camp] !== undefined ? prod[b.camp] : 20;
      window.notifier = (camp, texte, genre) => { if(ecoute) vus.push([camp, texte, genre]); return a14.notifier(camp, texte, genre); };
      const pose = (type, camp) => { camps[camp].reserves = 9000; const b = poserFini(type, camp); camps[camp].reserves = 9000; return b; };
      const unite = (type, camp, p, costaud) => { const q = pointLibre(p.x, p.y), u = creerUnite(type, camp, q.x, q.y); if(!ents.includes(u)) ents.push(u); if(costaud){ u.pvMax = 1e6; u.pv = 1e6; } return u; };
      const retirer = u => { const i = ents.indexOf(u); if(i >= 0) ents.splice(i, 1); u.mort = true; };
      const ord = u => u.ordre ? u.ordre.type : null, mq = u => u.delegue ? u.delegue.genre : null;
      const coch = (lab, cle, actif) => executerOrdre('J', {type:'delegue', id:lab.id, cle, actif});
      // Point à k px du bâtiment b vers le QG ennemi (négatif : à l'opposé), décalé de lat px sur le côté, ramené dans la
      // carte (à 80 px des bords au moins).
      const pt = (b, k, lat) => { const qI = qgDe('I'), d = Math.hypot(qI.x - b.x, qI.y - b.y) || 1, x = (qI.x - b.x)/d, y = (qI.y - b.y)/d;
        return {x:Math.max(80, Math.min(LARG - 80, b.x + x*k - y*(lat || 0))), y:Math.max(80, Math.min(HAUT - 80, b.y + y*k + x*(lat || 0)))}; };
      // Scène : duel, unités retirées, une centrale et un laboratoire au joueur (génération g), délégués cochés (cles).
      const scene = (g, cles, brou) => { prod.J = 20; prod.I = 20; optionBrouillard = !!brou; lancer(duel);
        for(const u of ents.filter(e => e.est === 'unite')) retirer(u);
        camps.J.reserves = 9000; camps.I.reserves = 9000; pose('centrale', 'J'); const lJ = pose('laboratoire', 'J'); camps.J.generation = g;
        for(const k of cles || []) commanderDelegue('J', k, true);
        return {lJ, C:camps.J}; };
      // Scène de défense : une usine au joueur ; un intrus costaud à 350 px vers l'ennemi ; n défenseurs sans ordre à 350 px
      // de l'autre côté (environ 700 px de l'intrus).
      const sceneDefense = (cles, n, brou) => { const S = scene(3, cles, brou), us = pose('usine', 'J');
        S.us = us; S.en = unite('conscrit', 'I', pt(us, 350), true);
        S.L = []; for(let k = 0; k < n; k++) S.L.push(unite('lynx', 'J', pt(us, -350, (k - (n - 1)/2)*55)));
        return S; };
      const engages = S => S.L.filter(u => mq(u) === 'defense');
      // Intrus hors de vue à moins de 600 px de l'usine (brouillard), ou null.
      const placeCachee = S => { const V0 = vueEquipe(equipeDe('J'));
        for(let a = 0; a < 48; a++){ const p = pointLibre(S.us.x + Math.cos(a/48*Math.PI*2)*560, S.us.y + Math.sin(a/48*Math.PI*2)*560);
          if(Math.hypot(p.x - S.us.x, p.y - S.us.y) < 590 && !pointVu(V0, p.x, p.y, S.en.rayon + 30)) return p; }
        return null; };
      // Scène de lecture de la carte (brouillard) : trois intrus costauds à 1 000 px d'une usine, un éclaireur costaud du
      // joueur à 150 px derrière eux (il les voit).
      const sceneCarte = () => { const S = scene(2, ['carte'], true), us = pose('usine', 'J'); S.us = us;
        S.E = [0, 1, 2].map(k => unite('conscrit', 'I', pt(us, 1000, (k - 1)*40), true)); S.ecl = unite('operateur', 'J', pt(us, 1150), true);
        return S; };
      // Déplacement de tous les acteurs de la scène de k px vers l'usine (sans pas de jeu).
      const glisser = (S, k) => { const qI = qgDe('I'), d = Math.hypot(qI.x - S.us.x, qI.y - S.us.y) || 1, x = (qI.x - S.us.x)/d, y = (qI.y - S.us.y)/d;
        for(const e of S.E.concat([S.ecl])){ e.x -= x*k; e.y -= y*k; e.chemin = null; if(e.repos){ e.repos.x -= x*k; e.repos.y -= y*k; } } };
      const batsDe = camp => ents.filter(e => e.est === 'batiment' && e.camp === camp && !e.mort && !e.def.immeuble && !e.def.extracteur);
      const carteA = t => { temps = t; delegueCarte('J', batsDe('J'), ennemisVusDelegue('J')); };
      try {
        // --- 14.1 Chiffres ---
        verdict('lot IA 5, délégués de la synthèse (§ 5) et des propositions validées le 11 décembre 2026 : logistique G1, tactique G2, défense G3, lecture de la carte G2 avec le brouillard seulement ; seuils repris d’Ultra (repli sous 30 % des PV, retour à 80 %, 45 s au plus ; défense à 600 px des bâtiments, 1,6 fois la menace, groupes de 320 px ; collecteur coincé 5 s vide, 12 s plein ; approche à 1 300 px) ; poursuite 1 100 px, repères 60 s',
          CLES_DELEGUES.join() === 'logistique,tactique,defense,carte' && CLES_DELEGUES.map(k => DELEGUES[k].gen).join() === '1,2,3,2' && DELEGUES.carte.brouillard === true
          && !DELEGUES.logistique.brouillard && !DELEGUES.tactique.brouillard && !DELEGUES.defense.brouillard
          && DELEGUE.repliPv === ULTRA.REPLI_PV && DELEGUE.reprisePv === ULTRA.REPRISE_PV && DELEGUE.repliMax === ULTRA.REPLI_MAX && DELEGUE.repliPv === 0.3 && DELEGUE.reprisePv === 0.8
          && DELEGUE.rayonBase === ULTRA.RAYON_BASE && DELEGUE.rayonBase === 600 && DELEGUE.proportion === ULTRA.DEFENSE_PROPORTION && DELEGUE.proportion === 1.6 && DELEGUE.groupe === ULTRA.GROUPE_MENACE
          && DELEGUE.cede === ULTRA.COLLECTEUR_CEDE && DELEGUE.recule === ULTRA.COLLECTEUR_RECULE && DELEGUE.approche === ULTRA.APPROCHE && DELEGUE.poursuite === 1100 && DELEGUE.repere === 60,
          [DELEGUES, DELEGUE]);
        // --- 14.2 Fonctions pures ---
        { const dirs = [[1, 0], [1, 1], [0, 1], [-1, 1], [-1, 0], [-1, -1], [0, -1], [1, -1], [0, 0]].map(p => directionCardinale(p[0], p[1])).join('|');
          const D = UNITES.conscrit, f = (x, y) => ({x, y, est:'unite', def:D, pv:D.pv, pvMax:D.pv});
          const P = [f(0, 0), f(300, 0), f(600, 0), f(2000, 0), f(2000, 330)], G = groupesDelegue(P, 320);
          verdict('lot IA 5, fonctions pures : huit directions (y vers le bas : « au nord » vers le haut) et « tout près » ; groupes d’intrus de proche en proche à moins de 320 px (3, 1, 1), triés par force, tête au barycentre ; texte de l’alerte d’approche',
            dirs === 'à l’est|au sud-est|au sud|au sud-ouest|à l’ouest|au nord-ouest|au nord|au nord-est|tout près' && G.map(g => g.membres.length).join() === '3,1,1'
            && G[0].tete.x === 300 && G[0].tete.y === 0 && G[0].force === 3*Math.max(80, valeurCombat(P[0])) && P.length === 5
            && texteApprocheDelegue(4, 'au nord') === 'Lecture de la carte : armée ennemie en approche au nord (4 unités vues).', {dirs, G:G.map(g => [g.membres.length, g.tete, g.force])}); }
        // --- 14.3 Cocher et décocher (ordre « delegue ») ---
        { const S = scene(0, []), lJ = S.lJ, C = S.C, us = pose('usine', 'J');
          const r0 = coch(lJ, 'logistique', true), d0 = 'delegues' in C;
          C.generation = 1; const r1 = coch(lJ, 'logistique', true), r2 = coch(lJ, 'tactique', true), r3 = coch(lJ, 'carte', true);
          C.generation = 3; const r4 = coch(lJ, 'tactique', true), r5 = coch(lJ, 'defense', true), r6 = coch(lJ, 'carte', true);
          optionBrouillard = true; const r7 = coch(lJ, 'carte', true); optionBrouillard = false;
          const etat1 = JSON.stringify(C.delegues);
          const r8 = executerOrdre('J', {type:'delegue', id:lJ.id, cle:'pilote', actif:true}), r9 = executerOrdre('J', {type:'delegue', id:lJ.id, cle:'defense', actif:'oui'}), r10 = coch(us, 'defense', true);
          C.generation = 0; const r11 = coch(lJ, 'tactique', false), r12 = coch(lJ, 'carte', false); C.carte = {alerteT:0, suivi:{}, reperes:[]};
          const r13 = coch(lJ, 'carte', false), avant14 = JSON.stringify(C.delegues), r14 = coch(lJ, 'logistique', false), r15 = coch(lJ, 'defense', false);
          verdict('lot IA 5, cases à cocher : décochées au départ ; cocher demande la génération acquise (logistique G1, tactique G2, défense G3, carte G2 et le brouillard) ; refus pour un délégué inconnu, une valeur qui n’est pas vrai / faux, un autre bâtiment qu’un laboratoire ; décocher toujours permis (même sans la génération) ; tout décoché : plus aucun champ, ni cases ni lecture de la carte',
            r0.ok === false && /génération 1 à rechercher/.test(r0.motif) && !d0 && r1.ok === true && r2.ok === false && /génération 2 à rechercher/.test(r2.motif) && r3.ok === false && /génération 2 à rechercher/.test(r3.motif)
            && r4.ok && r5.ok && r6.ok === false && r6.motif === MOTIF_CARTE_SANS_BROUILLARD && r7.ok === true && etat1 === '{"logistique":true,"tactique":true,"defense":true,"carte":true}'
            && r8.ok === false && r9.ok === false && r10.ok === false && r11.ok && r12.ok && r13.ok && !('carte' in C) && avant14 === '{"logistique":true,"defense":true}' && r14.ok && r15.ok && !('delegues' in C) && !('carte' in C),
            {r0, r1, r2, r3, r4, r5, r6, r7, etat1, r8, r9, r10, r11, r12, r13, avant14, r14, r15, C:C.delegues});
          // Jamais en ligne, jamais sans le réglage.
          C.generation = 3; const mr = modeReseau; let rH = null; modeReseau = 'hote'; try { rH = coch(lJ, 'defense', true); } finally { modeReseau = mr; }
          optionCalcul = false; let rS = null; try { rS = coch(lJ, 'defense', true); } finally { optionCalcul = true; }
          verdict('lot IA 5, jamais en ligne ni sans le réglage : l’ordre « delegue » n’a pas de code réseau, l’hôte le refuse ; sans le réglage il est refusé (« … réglage … ») ; rien d’écrit',
            ordreVersReseau({type:'delegue', id:lJ.id, cle:'defense', actif:true}) === null && !Object.prototype.hasOwnProperty.call(CODES_ORDRES, 'delegue') && rH.ok === false && rS.ok === false && rS.motif === MOTIF_SANS_DELEGUES
            && !('delegues' in C), {rH, rS}); }
        // --- 14.4 Quand un délégué agit ---
        { const S = scene(3, ['logistique', 'tactique', 'defense']), C = S.C, ac = () => CLES_DELEGUES.map(k => delegueActif('J', k) ? 1 : 0).join('');
          const a0 = ac(), e0 = etatDelegue('J', 'defense');
          prod.J = S.lJ.def.calcul.besoin + MODELES[1].elec; const a1 = ac(), g1 = generationEnService('J'), e1 = etatDelegue('J', 'tactique'); prod.J = 20;
          S.lJ.arret = {reste:20, par:'I'}; const a2 = ac(); delete S.lJ.arret;
          C.derive = 100; C.incident = 20; const a3 = ac(), e3 = etatDelegue('J', 'logistique'); delete C.incident; delete C.derive;
          C.ia = true; const a4 = ac(); C.ia = false;
          commanderDelegue('J', 'carte', true); const a5 = ac(), e5 = etatDelegue('J', 'carte'); optionBrouillard = true; const a6 = ac(), e6 = etatDelegue('J', 'carte'); optionBrouillard = false;
          verdict('lot IA 5, un délégué agit si sa case est cochée et la génération EN SERVICE au moins la sienne : G3 en service, tous ; G3 acquise mais G1 en service faute de courant, la logistique seule (« en attente : G2 en service requise (G1 en service) ») ; laboratoire à l’arrêt : aucun ; incident du modèle : aucun (« coupé : incident du modèle (20 s) ») ; camp tenu par l’ordinateur : aucun ; lecture de la carte : seulement avec le brouillard',
            a0 === '1110' && e0 === 'actif' && a1 === '1000' && g1 === 1 && e1 === 'en attente : G2 en service requise (G1 en service)' && a2 === '0000' && a3 === '0000' && e3 === 'coupé : incident du modèle (20 s)'
            && a4 === '0000' && a5 === '1110' && e5 === 'sans effet : pas de brouillard de guerre' && a6 === '1111' && e6 === 'actif' && etatDelegue('I', 'defense') === 'décoché', {a0, e0, a1, g1, e1, a2, a3, e3, a4, a5, e5, a6, e6}); }
        // --- 14.5 Logistique (G1) ---
        { const S = scene(1, []), us = pose('usine', 'J'); us.pv = us.pvMax*0.5;
          const o = unite('technicien', 'J', pt(us, -300, 120)), o2 = unite('technicien', 'J', pt(us, -300, -120)), loin = pt(us, 900, -300);
          executerOrdre('J', {type:'droit', ids:[o2.id], x:loin.x, y:loin.y}); const oj = o2.ordre;
          avancer(1); const t0 = ord(o);
          coch(S.lJ, 'logistique', true); avancer(1); const t1 = ord(o), b1 = val(o.ordre, 'bat') === us, m1 = mq(o), j1 = o2.ordre === oj && !o2.delegue;
          us.pv = us.pvMax; avancer(2); const t2 = ord(o), m2 = mq(o);
          verdict('lot IA 5, logistique : un ouvrier sans ordre va réparer le bâtiment entamé (rien sans le délégué) ; un ouvrier en route sur ordre du joueur n’est pas détourné ; réparation finie : ni ordre ni marque',
            t0 === null && t1 === 'reparer' && b1 && m1 === 'reparer' && j1 && t2 === null && m2 === null, {t0, t1, b1, m1, j1, t2, m2}); }
        { const S = scene(1, ['logistique']), qJ = qgDe('J'), n = noeudProche(qJ);
          const c = unite('collecteur', 'J', {x:n.x + 30, y:n.y}, true); avancer(2.5);
          const R = c.ordre, r0 = ord(c) === 'recolter', loinDepot = dist(c, depotProche(c));
          // Témoin : délégué décoché, aucun détour.
          commanderDelegue('J', 'logistique', false); const en = unite('grele', 'I', {x:c.x, y:c.y + 150}, true); avancer(0.6); const tem = ord(c) === 'recolter' && !c.delegue;
          commanderDelegue('J', 'logistique', true); avancer(0.6);
          const m1 = mq(c), o1 = ord(c), rep1 = val(c.delegue, 'reprise') === R;
          avancer(10); const m2 = mq(c), o2 = ord(c);
          retirer(en); avancer(DELEGUE.abriMin + 1); const m3 = mq(c), o3 = ord(c);
          verdict('lot IA 5, logistique : un collecteur menacé (unité armée à moins de 320 px) rentre au bord du dépôt (rien sans le délégué) ; il y attend, sans reprendre seul, tant que la menace reste ; menace partie, il reprend sa récolte (son ordre d’avant)',
            r0 && loinDepot > 150 && tem && m1 === 'abri' && o1 === 'aller' && rep1 && m2 === 'abri' && o2 === null && m3 === null && o3 === 'recolter' && c.ordre === R, {r0, loinDepot, tem, m1, o1, rep1, m2, o2, m3, o3});
          // Un ordre du joueur reprend la main : collecteur garé, il ne bouge plus, même menacé.
          ordreDelegue(c, 'logistique', 'abri', {type:'aller', x:c.x + 200, y:c.y}, {reprise:c.ordre}); const m4 = mq(c);
          executerOrdre('J', {type:'arret', ids:[c.id]}); const m5 = mq(c), g5 = c.gare === true;
          const en2 = unite('grele', 'I', {x:c.x, y:c.y + 150}, true); avancer(1); const m6 = mq(c), o6 = ord(c); retirer(en2);
          verdict('lot IA 5, logistique : un ordre du joueur (« Arrêt ») lève la marque du délégué ; le collecteur garé n’est plus touché, même menacé',
            m4 === 'abri' && m5 === null && g5 && m6 === null && o6 === null, {m4, m5, g5, m6, o6}); }
        { const S = scene(1, ['logistique']), qJ = qgDe('J'), n = noeudProche(qJ);
          const c = unite('collecteur', 'J', pt(qJ, -400, 200)), R = ordreRecolte(n); c.ordre = R; c.travaille = false;
          const pose5 = s => { c.ordre = R; R.retour = false; delete c.delegue; c.delegueImmobile = {x:c.x, y:c.y, t:temps - s}; delegueLogistique('J', [c], []); };
          pose5(DELEGUE.cede - 1); const t0 = mq(c);
          pose5(DELEGUE.cede + 0.1); const m1 = mq(c), o1 = ord(c), rep = val(c.delegue, 'reprise') === R, loinChamp = dist(c, n) > 120, loinDepot = distBord(c, depotProche(c)) >= 150;
          c.ordre = null; delegueLogistique('J', [c], []); const m2 = mq(c), o2 = c.ordre === R;
          c.ordre = R; R.retour = true; c.charge = 5; delete c.delegue; c.delegueImmobile = {x:c.x, y:c.y, t:temps - DELEGUE.recule + 1}; delegueLogistique('J', [c], []); const t3 = mq(c);
          c.delegueImmobile = {x:c.x, y:c.y, t:temps - DELEGUE.recule - 0.1}; delegueLogistique('J', [c], []); const m3 = mq(c), vers = !!c.ordre && Math.hypot(c.ordre.x - n.x, c.ordre.y - n.y) < dist(c, n);
          verdict('lot IA 5, logistique : un collecteur vide immobile depuis 5 s (loin de son champ et du dépôt) cède le passage vers le dépôt, plein depuis 12 s il recule vers son champ (rien avant) ; arrivé, il reprend son ordre de récolte',
            loinChamp && loinDepot && t0 === null && m1 === 'passage' && o1 === 'aller' && rep && m2 === null && o2 && t3 === null && m3 === 'passage' && vers, {loinChamp, loinDepot, t0, m1, o1, rep, m2, o2, t3, m3, vers}); }
        // --- 14.6 Tactique (G2) ---
        { const S = scene(2, []), us = pose('usine', 'J');
          const L = unite('lynx', 'J', pt(us, -400, 0)), L2 = unite('lynx', 'J', pt(us, -400, 60)); avancer(0.5); const P0 = {x:L.x, y:L.y};
          const loin = pt(us, 900, 300); executerOrdre('J', {type:'droit', ids:[L2.id], x:loin.x, y:loin.y}); const oj = L2.ordre;
          const z = effet('marqueur', {x:L.x + 30, y:L.y, camp:'I', r:100, duree:30, pouvoir:'frappe'});
          avancer(0.6); const t0 = ord(L);
          coch(S.lJ, 'tactique', true); avancer(0.6);
          const m1 = mq(L), o1 = ord(L), hors = L.ordre ? Math.hypot(L.ordre.x - z.x, L.ordre.y - z.y) : 0, j1 = L2.ordre === oj && !L2.delegue, O = L.delegue ? {x:L.delegue.x, y:L.delegue.y} : P0;
          const i = effets.indexOf(z); if(i >= 0) effets.splice(i, 1);
          avancer(8); const m2 = mq(L), retour = Math.hypot(L.x - O.x, L.y - O.y);
          verdict('lot IA 5, tactique : une unité sans ordre dans la zone annoncée d’une frappe ennemie en sort par le plus court (hors du cercle et de la portée réelle des impacts, à moins de 260 px du centre ; rien sans le délégué) ; une unité en route sur ordre du joueur n’est pas détournée ; la zone levée, elle revient à sa place',
            t0 === null && m1 === 'esquive' && o1 === 'aller' && hors > 115 && hors < 260 && j1 && m2 === null && retour < 45, {t0, m1, o1, hors, j1, m2, retour, O, P0}); }
        { const S = scene(2, ['tactique']), us = pose('usine', 'J');
          const L = unite('lynx', 'J', pt(us, -350, 0)), op = unite('operateur', 'J', pt(us, -350, 80)), A = unite('atelier', 'J', pt(us, -350, -600)); avancer(0.5);
          const P0 = {x:L.x, y:L.y}; L.pv = L.pvMax*0.2; op.pv = op.pvMax*0.2; avancer(0.6);
          const m1 = mq(L), versA = L.ordre ? Math.hypot(L.ordre.x - A.x, L.ordre.y - A.y) : 0, mo = mq(op), oo = ord(op), O = L.delegue ? {x:L.delegue.x, y:L.delegue.y} : P0;
          L.pv = L.pvMax*0.85; avancer(0.6); const m2 = mq(L), vers0 = L.ordre ? Math.hypot(L.ordre.x - O.x, L.ordre.y - O.y) : -1;
          // Repli qui dure plus de 45 s : retour quand même.
          L.pv = L.pvMax*0.2; delete L.delegue; L.ordre = null; L.chemin = null; L.x = O.x; L.y = O.y;
          { const pA = pointLibre(O.x + (O.x < LARG/2 ? 1 : -1)*600, O.y); A.x = pA.x; A.y = pA.y; A.ordre = null; A.cible = null; A.chemin = null; }   // atelier à 600 px (il soigne de lui-même les unités proches)
          avancer(0.6); const m3 = mq(L);
          if(L.delegue){ L.delegue.t = temps - DELEGUE.repliMax - 1; L.delegue.x = L.x + (L.x < LARG/2 ? 400 : -400); L.delegue.y = L.y; } avancer(0.6); const m4 = mq(L);
          verdict('lot IA 5, tactique : une unité sans ordre sous 30 % de ses PV va vers un réparateur adapté (véhicule : atelier) ; un fantassin sans mécanicien ni dépôt (Halden) reste ; à 80 % elle revient à sa place ; au-delà de 45 s de repli aussi',
            m1 === 'repli' && versA < 140 && mo === null && oo === null && m2 === 'retour' && vers0 >= 0 && vers0 < 60 && m3 === 'repli' && m4 === 'retour', {m1, versA, mo, oo, m2, vers0, m3, m4});
          // Relecture du 11 décembre 2026 : renvoyée après 45 s, toujours sous 30 %, elle rentre sans repartir aussitôt.
          avancer(1); const m5 = mq(L), pv5 = L.pv/L.pvMax;
          verdict('lot IA 5, tactique : une unité renvoyée après 45 s de repli, toujours sous 30 % de ses PV, rentre (marque « retour » 1 s plus tard), sans repartir aussitôt vers le réparateur',
            m4 === 'retour' && pv5 < 0.3 && m5 === 'retour', {m4, m5, pv5}); }
        // --- 14.7 Défense (G3) ---
        { const S = sceneDefense([], 6); avancer(0.6); const t0 = engages(S).length;
          const loin = pt(S.us, 900, 500), P = unite('lynx', 'J', pt(S.us, -300, 0)); executerOrdre('J', {type:'droit', ids:[P.id], x:loin.x, y:loin.y}); const oj = P.ordre;
          coch(S.lJ, 'defense', true); avancer(0.6);
          const E = engages(S), n1 = E.length, o1 = n1 === 1 && ord(E[0]) === 'attaqueDeplacement', proche = n1 === 1 && S.L.every(u => dist(u, S.en) >= dist(E[0], S.en) - 1), j1 = P.ordre === oj && !P.delegue;
          // Menace plus forte : trois chars de plus.
          const gros = [0, 1, 2].map(k => unite('grele', 'I', pt(S.us, 380, (k - 1)*45), true)); avancer(0.6);
          const force = groupesDelegue([S.en].concat(gros), DELEGUE.groupe)[0].force, n2 = engages(S).length, v2 = engages(S).reduce((s, u) => s + valeurCombat(u), 0);
          for(const g of gros) retirer(g); retirer(S.en); avancer(0.6); const n3 = engages(S).length, r3 = S.L.filter(u => mq(u) === 'retour').length;
          verdict('lot IA 5, défense : intrus armé à moins de 600 px d’un bâtiment : le défenseur sans ordre le plus proche y va (attaque-déplacement), un seul suffit (1,6 fois la menace) ; rien sans le délégué ; une unité en route sur ordre du joueur n’est pas prise ; menace plus forte : plus de défenseurs, au moins 1,6 fois sa force ou tous ; menace partie : plus aucun en défense, ils rentrent',
            t0 === 0 && n1 === 1 && o1 && proche && j1 && n2 > 1 && (v2 >= 1.6*force || n2 === 6) && n3 === 0 && r3 >= 1, {t0, n1, o1, proche, j1, n2, v2, force, n3, r3}); }
        { // Brouillard : intrus à moins de 600 px d'un bâtiment mais hors de vue : personne ne bouge ; vu, il est reçu.
          const S = sceneDefense(['defense'], 3, true), place = placeCachee(S);
          let n1 = -1, n2 = -1;
          if(place){ S.en.x = place.x; S.en.y = place.y; S.en.repos = null; avancer(0.6); n1 = engages(S).length;
            S.en.x = S.us.x + (S.en.x - S.us.x)*0.5; S.en.y = S.us.y + (S.en.y - S.us.y)*0.5; avancer(0.6); n2 = engages(S).length; }
          verdict('lot IA 5, défense avec le brouillard : un intrus à moins de 600 px d’un bâtiment mais que l’équipe ne voit pas n’attire personne ; vu, il est reçu (aucune triche)',
            !!place && n1 === 0 && n2 >= 1, {place, n1, n2}); }
        // --- 14.8 Coupés pendant l'incident ---
        { const S = scene(3, ['logistique', 'tactique', 'defense']), C = S.C, us = pose('usine', 'J'); us.pv = us.pvMax*0.5;
          const o = unite('technicien', 'J', pt(us, -300, 0)); C.derive = 100; C.incident = 20; avancer(1); const t0 = ord(o), r0 = C.incident > 18;
          delete C.incident; C.derive = 50; avancer(0.6); const t1 = ord(o);
          verdict('lot IA 5, délégués coupés pendant un incident du modèle (laboratoire laissé en service : seul l’incident compte) : l’ouvrier sans ordre ne bouge pas ; l’incident fini, il va réparer',
            r0 && t0 === null && t1 === 'reparer', {t0, r0, t1}); }
        // --- 14.9 Lecture de la carte (G2, brouillard) ---
        { const S = sceneCarte(); avancer(0.6); const K0 = S.C.carte, n0 = K0 ? K0.reperes.length : -1, vu0 = S.E.every(e => entiteVue(vueEquipe(equipeDe('J')), e));
          // Alerte d'approche : trois relevés, 2 s d'écart, 60 px plus près à chaque fois.
          const t0 = Math.ceil(temps/2)*2 + 10, qJ = qgDe('J'); let dir = null;
          const al = ecouter(() => { const r = [];
            carteA(t0); r.push(dits('J', /^Lecture de la carte/).length); glisser(S, 60);
            carteA(t0 + 2); r.push(dits('J', /^Lecture de la carte/).length); const g = barycentre(S.E); dir = directionCardinale(g.x - qJ.x, g.y - qJ.y); glisser(S, 60);
            carteA(t0 + 4); r.push(dits('J', /^Lecture de la carte/).length); return r.join(); });
          const texte = vus.filter(v => /^Lecture de la carte/.test(v[1])).map(v => v[1] + ' / ' + v[2]).join();
          // Immobiles : pas d'alerte, même après la pause.
          const al2 = ecouter(() => { carteA(t0 + 60); carteA(t0 + 62); return dits('J', /^Lecture de la carte/).length; });
          verdict('lot IA 5, lecture de la carte : trois ennemis vus qui se rapprochent de la base (60 px en 2 s) donnent une alerte « armée ennemie en approche » avec leur direction et leur nombre, une seule en 45 s ; immobiles, aucune',
            vu0 && n0 >= 1 && al === '0,1,1' && texte === texteApprocheDelegue(3, dir) + ' / alerte' && al2 === 0, {vu0, n0, al, texte, dir, al2});
          // Repères : ennemis sortis de la vue, leur dernière position reste ; plus de 60 s, ou position revue sans eux : effacée.
          temps = t0 + 70; avancer(0.6); const pos = barycentre(S.E), sens = qgDe('I').x > pos.x ? 1 : -1;
          for(const e of S.E){ e.x = Math.max(40, Math.min(LARG - 40, e.x + 2000*sens)); e.repos = null; e.chemin = null; } retirer(S.ecl); avancer(0.6);
          const R = S.C.carte.reperes.filter(r => Math.hypot(r.x - pos.x, r.y - pos.y) < 120), nR = R.reduce((s, r) => s + r.n, 0), vuR = R.some(r => pointVu(vueEquipe(equipeDe('J')), r.x, r.y, 0));
          for(const r of R) r.t = temps - DELEGUE.repere - 0.1; avancer(0.6); const r2 = S.C.carte.reperes.some(r => R.includes(r));
          const r3 = {x:pos.x, y:pos.y, n:2, t:temps}; S.C.carte.reperes.push(r3); unite('operateur', 'J', pos, true); avancer(0.6); const r4 = S.C.carte.reperes.includes(r3);
          verdict('lot IA 5, lecture de la carte : un groupe sorti de la vue laisse ses repères à sa dernière position vue (3 unités en tout) ; plus de 60 s : effacés ; position revue sans ennemi : effacée',
            R.length >= 1 && nR === 3 && vuR === false && !r2 && !r4, {R, nR, vuR, r2, r4});
          optionBrouillard = false; const sans = delegueActif('J', 'carte');
          verdict('lot IA 5, lecture de la carte sans le brouillard : sans effet', sans === false, sans); }
        // Relecture du 11 décembre 2026 : délégué coupé (incident), les repères de plus de 60 s sont effacés quand même,
        // et la sauvegarde reste lisible.
        { const S = sceneCarte(); avancer(0.6); const K = S.C.carte; S.C.derive = 100; S.C.incident = 20;
          const r = {x:S.us.x, y:S.us.y, n:2, t:temps - DELEGUE.repere + 0.2}; K.reperes.push(r); const coupe = delegueActif('J', 'carte') === false;
          avancer(1.5); const garde = S.C.carte.reperes.includes(r);
          let err = null; try { Sauvegarde.restaurer(JSON.parse(JSON.stringify(Sauvegarde.capturer('vieux')))); enJeu = true; } catch(x){ err = x.message; }
          verdict('lot IA 5, lecture de la carte coupée par un incident : un repère de plus de 60 s est effacé quand même ; la sauvegarde est relue sans erreur',
            coupe && !garde && err === null, {coupe, garde, err}); }
        // --- 14.10 Sauvegarde et reprise, refus ---
        { const S = scene(3, ['logistique', 'tactique', 'defense', 'carte'], true), C = S.C; pose('usine', 'J'); avancer(0.5);
          C.carte = {alerteT:temps + 10, suivi:{}, reperes:[{x:500, y:400, n:2, t:temps}]};
          const sv1 = Sauvegarde.capturer('ia5a'), t1 = JSON.stringify(sv1), e1 = JSON.stringify(sv1.etat);
          const D4 = '"delegues":{"logistique":true,"tactique":true,"defense":true,"carte":true}', KR = '"reperes":[{"x":500,"y":400,"n":2,"t":', AL = '"alerteT":', SU = '"suivi":{}';
          const une = (t, s) => t.split(s).length === 2;
          verdict('lot IA 5, sauvegarde : cases cochées et lecture de la carte écrites une fois ; repères uniques',
            [D4, KR, AL, SU].every(s => une(t1, s)), [D4, KR, AL, SU].filter(s => !une(t1, s)));
          optionCalcul = false; lancer(duel); reinitialiserPartie();
          let err = null; try { Sauvegarde.restaurer(JSON.parse(t1)); enJeu = true; } catch(e){ err = e.message; }
          verdict('lot IA 5, reprise : mêmes cases, même lecture de la carte ; sauvegarde refaite identique',
            !err && optionCalcul === true && JSON.stringify(camps.J.delegues) === '{"logistique":true,"tactique":true,"defense":true,"carte":true}' && camps.J.carte.reperes.length === 1
            && JSON.stringify(Sauvegarde.capturer('ia5a').etat) === e1, err);
          const refus = (nom, base, t, motif) => { const avant = photoEtat(); let e = null; try { Sauvegarde.restaurer(JSON.parse(t)); } catch(x){ e = x.message; }
            verdict('lot IA 5, sauvegarde refusée pour la bonne raison, rien de changé : ' + nom, !!e && motif.test(e) && t !== base && photoEtat() === avant, e); };
          const mD = /délégués illisibles/, mK = /lecture de la carte illisible/, mM = /délégué illisible/;
          refus('délégué inconnu', t1, t1.replace(D4, D4.slice(0, -1) + ',"pilote":true}'), mD);
          refus('case à « false »', t1, t1.replace(D4, D4.replace('"tactique":true', '"tactique":false')), mD);
          refus('cases vides', t1, t1.replace(D4, '"delegues":{}'), mD);
          refus('cases qui ne sont pas un objet', t1, t1.replace(D4, '"delegues":true'), mD);
          refus('prochaine alerte illisible', t1, t1.replace(AL, AL + '"x","alerteX":'), mK);
          refus('distance suivie négative', t1, t1.replace(SU, '"suivi":{"12":-5}'), mK);
          refus('distance suivie d’une clé qui n’est pas un identifiant', t1, t1.replace(SU, '"suivi":{"abc":5}'), mK);
          refus('repère sans unité (n = 0)', t1, t1.replace('"n":2,', '"n":0,'), mK);
          refus('repère trop vieux (plus de 60 s)', t1, t1.replace(KR, KR + '-1e9,"t0":'), mK);
          refus('lecture de la carte sans sa case cochée', t1, t1.replace(D4, '"delegues":{"logistique":true,"tactique":true,"defense":true}'), mK);
          // Témoin : les plus grandes valeurs permises passent.
          { let e = null; reinitialiserPartie(); Sauvegarde.restaurer(JSON.parse(t1)); enJeu = true;
            camps.J.carte.alerteT = temps + DELEGUE.alertePause; camps.J.carte.suivi = {'7':DELEGUE.approche}; camps.J.carte.reperes[0].t = temps - DELEGUE.repere - DELEGUE.periode + 0.01;
            const tB = JSON.stringify(Sauvegarde.capturer('bornes')); try { Sauvegarde.restaurer(JSON.parse(tB)); enJeu = true; } catch(x){ e = x.message; }
            verdict('lot IA 5, témoin des refus : prochaine alerte à +45 s, distance suivie de 1 300 px, repère de 60,49 s : acceptés', e === null, e);
            reinitialiserPartie(); Sauvegarde.restaurer(JSON.parse(t1)); enJeu = true; }
          // Marques sur les unités : un lynx en défense, un collecteur à l'abri (avec sa reprise) et suivi.
          const L = unite('lynx', 'J', pt(qgDe('J'), -200, 0)), c = unite('collecteur', 'J', pt(qgDe('J'), -250, 120)), n = noeudProche(c), R = ordreRecolte(n);
          ordreDelegue(L, 'defense', 'defense', {type:'attaqueDeplacement', x:600, y:600}); L.delegue.x = 1234.25; L.delegue.t = 0.125;
          c.ordre = R; ordreDelegue(c, 'logistique', 'abri', {type:'aller', x:700, y:700}, {reprise:R}); c.delegueImmobile = {x:c.x, y:c.y, t:0.25};
          const sv2 = Sauvegarde.capturer('ia5b'), t2 = JSON.stringify(sv2), e2 = JSON.stringify(sv2.etat), ids = {L:L.id, c:c.id, us:ents.find(e => e.type === 'usine' && e.camp === 'J').id};
          const MD = '"de":"defense","genre":"defense"', MA = '"de":"logistique","genre":"abri"', X = '"x":1234.25', T = '"t":0.125', TI = '"t":0.25';
          const rep = (id, est) => '"id":' + id + ',"est":"' + est + '",', P = {L:rep(ids.L, 'unite'), us:rep(ids.us, 'batiment')}, dansEnt = (r, champ) => t2.replace(r, r + champ + ',');
          verdict('lot IA 5, sauvegarde des marques : repères uniques', [MD, MA, X, T, TI, P.L, P.us].every(s => une(t2, s)), [MD, MA, X, T, TI, P.L, P.us].filter(s => !une(t2, s)));
          optionCalcul = false; lancer(duel); reinitialiserPartie(); err = null;
          try { Sauvegarde.restaurer(JSON.parse(t2)); enJeu = true; } catch(e){ err = e.message; }
          const E = id => ents.find(e => e.id === id), L2 = E(ids.L), c2 = E(ids.c);
          verdict('lot IA 5, reprise des marques : l’ordre du délégué est toujours l’ordre de l’unité (même objet), la reprise du collecteur est son ancien ordre de récolte ; sauvegarde refaite identique',
            !err && !!L2 && !!L2.delegue && L2.delegue.ordre === L2.ordre && L2.ordre.type === 'attaqueDeplacement' && !!c2 && c2.delegue.ordre === c2.ordre && c2.delegue.reprise.type === 'recolter' && c2.delegue.reprise !== c2.ordre
            && JSON.stringify(Sauvegarde.capturer('ia5b').etat) === e2, err);
          refus('genre de marque inconnu', t2, t2.replace(MD, '"de":"defense","genre":"pilote"'), mM);
          refus('marque posée par un autre délégué que le sien', t2, t2.replace(MD, '"de":"logistique","genre":"defense"'), mM);
          refus('marque d’un délégué décoché', t2, t2.replace(D4, '"delegues":{"logistique":true,"tactique":true,"carte":true}'), mM);
          refus('point de départ hors de la carte', t2, t2.replace(X, '"x":-5'), mM);
          refus('heure de la marque dans le futur', t2, t2.replace(T, '"t":1e9'), mM);
          refus('reprise sur une unité qui n’est pas un collecteur', t2, t2.replace(MD, MD + ',"reprise":{"type":"recolter"}'), mM);
          refus('marque sur un bâtiment', t2, dansEnt(P.us, '"delegue":{"de":"defense","genre":"defense","ordre":null,"x":10,"y":10,"t":0}'), mM);
          refus('collecteur suivi : champ posé sur un lynx', t2, dansEnt(P.L, '"delegueImmobile":{"x":1,"y":1,"t":0}'), mM);
          refus('collecteur suivi : heure illisible', t2, t2.replace(TI, '"t":"x"'), mM);
          // Sans le réglage : partie décochée ; des cases glissées sur un camp, une marque sur une unité.
          { optionCalcul = false; lancer(duel); const tS = JSON.stringify(Sauvegarde.capturer('sans')), PJ = '"J":{"id":"J",';
            const u = ents.find(e => e.camp === 'J' && e.est === 'unite' && e.def.arme), PU = rep(u.id, 'unite');
            const lire = t => { let e = null; try { Sauvegarde.restaurer(JSON.parse(t)); } catch(x){ e = x.message; } return e; };
            const s0 = lire(tS), s1 = lire(tS.replace(PJ, PJ + '"donnees":0,"delegues":{"defense":true},')), s2 = lire(tS.replace(PU, PU + '"delegueImmobile":{"x":1,"y":1,"t":0},')),
              s3 = lire(tS.replace(PJ, PJ + '"donnees":0,"delegues":{"defense":true},').replace(PU, PU + '"delegue":{"de":"defense","genre":"defense","ordre":null,"x":10,"y":10,"t":0},'));
            verdict('lot IA 5, partie sans le réglage : la sauvegarde intacte est acceptée ; des cases cochées ou une marque de délégué glissées sont refusées (« sans le réglage » ou leur raison)',
              tS.split(PJ).length === 2 && tS.split(PU).length === 2 && s0 === null && /sans le réglage/.test(s1 || '') && /délégué illisible|sans le réglage/.test(s2 || '') && /sans le réglage/.test(s3 || ''), [s0, s1, s2, s3]);
            optionCalcul = false; reinitialiserPartie(); Sauvegarde.restaurer(JSON.parse(t1)); enJeu = true; } }
        // --- 14.11 Rien sans délégué, rien sans le réglage ---
        { sceneDefense([], 3); avancer(2); const t = JSON.stringify(Sauvegarde.capturer('rien').etat);
          verdict('lot IA 5, partie sans délégué coché (G3, intrus près de la base) : aucun champ du lot (« delegues », « carte », « delegue », « delegueImmobile ») ni dans le jeu ni dans la sauvegarde',
            !/"(delegues|carte|delegue|delegueImmobile)":/.test(t) && ents.every(e => !('delegue' in e) && !('delegueImmobile' in e)) && !('delegues' in camps.J), t.match(/"(delegues|carte|delegue|delegueImmobile)":.{0,30}/));
          sceneDefense(['defense'], 3); optionCalcul = false; let n = -1; try { avancer(1); n = ents.filter(e => 'delegue' in e).length; } finally { optionCalcul = true; }
          verdict('lot IA 5, réglage décoché en cours de partie (case cochée restée au camp) : les délégués ne font rien', n === 0, n); }
        // --- 14.12 Textes ---
        { scene(3, ['defense']);
          const hD = aideDelegue('J', 'defense'), hC = aideDelegue('J', 'carte'), hL = aideDelegue('J', 'logistique');
          verdict('lot IA 5, infobulles : ce que fait le délégué, sa génération, « Ne contredit jamais vos ordres, ne dépense rien ; coupé pendant un incident du modèle. », et son état',
            /^Délégué défense \(G3\) : unités sans ordre qui vont à la rencontre des ennemis armés à moins de 600 px d’un bâtiment \(environ 1,6 fois leur force\), puis rentrent\. Ne contredit jamais vos ordres, ne dépense rien ; coupé pendant un incident du modèle\. État : actif\.$/.test(hD)
            && /^Délégué lecture de la carte \(G2, brouillard de guerre\) : .* \(60 s\), seulement ce que vous avez vu\. .* État : décoché\.$/.test(hC) && /^Délégué logistique \(G1\) : collecteurs coincés .* État : décoché\.$/.test(hL), {hD, hC, hL}); }
        // --- 14.13 Mutations du lot IA 5 (chacune doit faire échouer SON contrôle) ---
        { const mut = (nom, nomFn, remplacements, ctrl) => {
            const t0 = ctrl(); let p = null;
            try { window[nomFn] = fonctionModifiee(nomFn, remplacements); p = ctrl(); } catch(e){ p = 'erreur : ' + e.message; }
            finally { window[nomFn] = o14[nomFn]; }
            const t1 = ctrl();
            verdict('mutation « ' + nom + ' » (lot IA 5) : le contrôle échoue, témoin intact avant et après', t0 === true && p === false && t1 === true, {t0, p, t1}); };
          mut('génération acquise au lieu de la génération en service', 'delegueActif', [['return generationEnService(camp) >= D.gen;', 'return generationAcquise(camp) >= D.gen;']], ctrlEnService);
          mut('délégués non coupés pendant l’incident', 'delegueActif', [[' || incidentEnCours(camp)) return false;', ') return false;']], ctrlIncident);
          mut('lecture de la carte sans brouillard', 'delegueActif', [['if(D.brouillard && !brouillardActif()) return false;', '']], ctrlCarteBrouillard);
          mut('ordre du joueur contredit', 'librePourDelegue', [['return !u.ordre && !u.gare;', 'return !u.gare;']], ctrlOrdreJoueur);
          mut('ordre du joueur qui ne lâche pas l’unité', 'lacherDelegues', [['if(u && u.delegue) delete u.delegue;', ';']], ctrlLacher);
          mut('défense sans proportion', 'delegueDefense', [['if(engage >= besoin) break;', '']], ctrlProportion);
          mut('brouillard ignoré par les délégués', 'ennemisVusDelegue', [['if(V && !entiteVue(V, e)) continue;', '']], ctrlVu);
          mut('collecteur qui ne reprend pas sa récolte', 'delegueLogistique', [['delete c.delegue; c.ordre = R && (!n || n.reste > 0) ? R : null; c.chemin = null;', 'delete c.delegue; c.ordre = null; c.chemin = null;']], ctrlReprise);
          mut('blessé qui ne revient pas à 80 %', 'delegueTactique', [['if(u.pv >= u.pvMax*DELEGUE.reprisePv || temps - m.t > DELEGUE.repliMax) renvoyerDelegue(u);', 'if(temps - m.t > DELEGUE.repliMax) renvoyerDelegue(u);']], ctrlRetour80);
          mut('zone d’esquive sans la portée réelle des impacts', 'zonesDelegue', [['r:f.r + (debord[f.pouvoir] || 80) + 15', 'r:f.r']], ctrlZone);
          mut('alerte d’approche sans pause', 'delegueCarte', [['&& temps >= K.alerteT', '']], ctrlPause);
          mut('repère gardé sur une position revue', 'delegueCarte', [[' && !pointVu(V, r.x, r.y, 0)', '']], ctrlRepere);
          mut('décocher garde les marques', 'commanderDelegue', [['if(u.delegue && u.delegue.de === cle) delete u.delegue; ', '']], ctrlDecocher); }
      } catch(e){ verdict('section 14 (lot IA 5) sans erreur', false, e.message + ' | ' + String(e.stack || '').split('\n').slice(1, 3).join(' | ')); }
      finally {
        for(const k in o14) window[k] = o14[k];
        window.productionCentrale = a14.prodC; window.notifier = a14.notifier;
        optionCalcul = a14.opt; optionBrouillard = a14.brou; optionGaleries = a14.gal; modeReseau = a14.mr;
      }
      // Contrôles rejoués par les mutations (chacun monte sa propre scène).
      function ctrlEnService(){ scene(3, ['tactique']); prod.J = 3; const ok = generationEnService('J') === 1 && delegueActif('J', 'tactique') === false; prod.J = 20; return ok && delegueActif('J', 'tactique') === true; }
      function ctrlIncident(){ const S = scene(3, ['defense']); S.C.derive = 100; S.C.incident = 20; const ok = delegueActif('J', 'defense') === false; delete S.C.incident; return ok && delegueActif('J', 'defense') === true; }
      function ctrlCarteBrouillard(){ scene(2, ['carte'], false); const a = delegueActif('J', 'carte'); optionBrouillard = true; const b = delegueActif('J', 'carte'); optionBrouillard = false; return a === false && b === true; }
      function ctrlOrdreJoueur(){ const S = sceneDefense(['defense'], 1), P = S.L[0], loin = pt(S.us, 900, -400); executerOrdre('J', {type:'droit', ids:[P.id], x:loin.x, y:loin.y}); const oj = P.ordre;
        avancer(0.6); return P.ordre === oj && !P.delegue; }
      function ctrlLacher(){ const S = sceneDefense(['defense'], 1), L = S.L[0]; ordreDelegue(L, 'defense', 'defense', {type:'aller', x:L.x + 100, y:L.y}); executerOrdre('J', {type:'arret', ids:[L.id]}); return !L.delegue && L.ordre === null; }
      function ctrlProportion(){ const S = sceneDefense(['defense'], 6); avancer(0.6); return engages(S).length === 1; }
      function ctrlVu(){ const S = sceneDefense(['defense'], 3, true), place = placeCachee(S);
        if(!place) return null; S.en.x = place.x; S.en.y = place.y; S.en.repos = null; avancer(0.6); return engages(S).length === 0; }
      function ctrlReprise(){ scene(1, ['logistique']); const qJ = qgDe('J'), n = noeudProche(qJ), c = unite('collecteur', 'J', pt(qJ, -250, 0)), R = ordreRecolte(n); c.ordre = R;
        ordreDelegue(c, 'logistique', 'abri', {type:'aller', x:c.x, y:c.y}, {reprise:R}); c.delegue.t = temps - DELEGUE.abriMin - 1; c.ordre = null;
        delegueLogistique('J', [c], []); return c.ordre === R && !c.delegue; }
      function ctrlRetour80(){ scene(2, ['tactique']); const L = unite('lynx', 'J', pt(qgDe('J'), -300, 0)); ordreDelegue(L, 'tactique', 'repli', {type:'aller', x:L.x + 200, y:L.y}); L.delegue.x += 300;
        L.pv = L.pvMax*0.85; delegueTactique('J', [L]); return mq(L) === 'retour'; }
      function ctrlZone(){ scene(2, ['tactique']); const L = unite('lynx', 'J', pt(qgDe('J'), -300, 0)), r = 60;
        effet('marqueur', {x:L.x + r + 40, y:L.y, camp:'I', r, duree:30, pouvoir:'marteau'}); delegueTactique('J', [L]); return mq(L) === 'esquive'; }
      function ctrlPause(){ const S = sceneCarte(), t0 = Math.ceil(temps/2)*2 + 10;
        return ecouter(() => { carteA(t0); glisser(S, 60); carteA(t0 + 2); glisser(S, 60); carteA(t0 + 4); return dits('J', /^Lecture de la carte/).length; }) === 1; }
      function ctrlRepere(){ const S = sceneCarte(); avancer(0.6); const r = {x:S.us.x, y:S.us.y, n:2, t:temps - 5}; S.C.carte.reperes.push(r); avancer(0.6); return !S.C.carte.reperes.includes(r); }
      function ctrlDecocher(){ const S = sceneDefense(['defense'], 1), L = S.L[0]; ordreDelegue(L, 'defense', 'defense', {type:'aller', x:L.x + 100, y:L.y});
        const r = coch(S.lJ, 'defense', false); return r.ok === true && !L.delegue && !('delegues' in S.C); } }
    // ---------- 10. Modèles 3D ----------
    if(window.R3D && R3D.Batiments && typeof R3D.Batiments.infoModele === 'function'){
      const infos = {}; let err = null;
      try { for(const t of TYPES_CALCUL) for(const f of ['halden', 'karsk']) infos[t + '/' + f] = R3D.Batiments.infoModele(t, f); } catch(e){ err = e.message; }
      verdict('modèles 3D : un modèle propre à chaque bâtiment (pas le bloc de secours), construit sans erreur pour Halden et Karsk, la centrale fume',
        !err && Object.values(infos).every(i => !i.sansModele && i.hMax > 30 && i.sommets > 300) && infos['centrale/halden'].vapeur && infos['centrale/karsk'].vapeur
        && !infos['laboratoire/halden'].vapeur && !infos['centreDonnees/karsk'].vapeur, err || infos);
      // (Les sommets ne sont pas les mêmes d'un camp à l'autre : la dalle de fondation suit le style du camp, liseré
      // lumineux pour Halden, bordures peintes pour Karsk. Les couleurs se vérifient sur les captures.)
    } else verdict('modèles 3D : module de rendu chargé', false, 'R3D.Batiments.infoModele absent');
  } catch(e){ verdict('essai sans erreur', false, e.message + ' | ' + String(e.stack || '').split('\n').slice(1, 3).join(' | ')); }
  finally {
    rendreGrille();
    for(const k in originaux) window[k] = originaux[k];
    optionCalcul = etatAvant.opt; optionBrouillard = etatAvant.brou; optionGaleries = etatAvant.gal; modeReseau = etatAvant.mr; ongletFab = etatAvant.onglet;
    try { reinitialiserPartie(); } catch(e){}
  }
  return {carte:CARTE.id, verdicts:V, reussis:V.filter(v => v.ok).length + ' / ' + V.length, echecs:V.filter(v => !v.ok)};
}
window.testerBatimentsIA = testerBatimentsIA;
