/* =====================================================================
   SAUVEGARDE DES PARTIES D'ESCARMOUCHE (2 décembre 2026, version 56)
   Demande du propriétaire : « prévoir une possibilité de sauvegarde des parties, en escarmouche en ligne et hors
   ligne, au moins pour 6 parties ». Ses choix du 2 décembre 2026 : six emplacements dans le navigateur plus un
   fichier à enregistrer / charger ; un septième emplacement automatique (toutes les 5 minutes) ; une sauvegarde
   est liée à la version du jeu (après une mise à jour : « ancienne version, non reprenable ») ; en ligne, l'hôte
   seul sauvegarde, et il reprend en rouvrant un salon (les amis reprennent leur camp, un absent est remplacé par
   l'ordinateur) ; escarmouche seulement, pas les campagnes.

   Ce fichier est chargé AVANT jeu.js (jeu.js lance le jeu dès sa dernière ligne) : rien ici ne s'exécute au
   chargement, toutes les fonctions lisent les variables de jeu.js au moment de l'appel.

   Parties :
     1. Codec de graphe (fonctions pures) : un état fait d'objets qui se désignent entre eux -> texte JSON.
     2. Capture et restauration de l'état d'une partie.
     3. Rangement : IndexedDB (secours : localStorage), fichier à enregistrer / à charger.
     4. Interface : écran des sauvegardes, fenêtre « Sauvegarder » en jeu, sauvegarde automatique, reprise.
   ===================================================================== */
'use strict';

const Sauvegarde = (() => {
  const FORMAT = 1;
  const MARQUE = 'front-de-sel/partie';
  const EMPLACEMENTS = ['1', '2', '3', '4', '5', '6'];   // six emplacements manuels (décision du propriétaire)
  const CLE_AUTO = 'auto';                                // septième emplacement, écrit par le jeu
  const PERIODE_AUTO_S = 300;                             // sauvegarde automatique : toutes les 5 minutes de jeu
  const TAILLE_FICHIER_MAX = 24*1024*1024;                // fichier chargé : refusé au-delà (une partie pèse bien moins)

  // -------------------------------------------------------------------
  //  1. Codec de graphe
  // -------------------------------------------------------------------
  // L'état d'une partie est un graphe : une unité désigne sa cible, un ordre désigne un bâtiment, un événement
  // différé désigne un effet… JSON seul ne sait écrire qu'un arbre. Règle : un objet désigné UNE fois est écrit sur
  // place ; un objet désigné plusieurs fois va dans une table et chaque mention devient {"$":numéro}. À la relecture,
  // un seul objet est recréé par entrée de table : les liens sont les mêmes qu'avant.
  // Marques réservées (un objet de l'état n'a jamais de champ commençant par « $ ») :
  //   {"$":n}        objet n de la table
  //   {"$c":[...]}   objet des tables du jeu (UNITES, BATIMENTS…), désigné par son chemin : jamais recopié
  //   {"$a":i}       objet « ancre » fourni par l'appelant (nœud de minerai i), gardé tel quel
  //   {"$f":"..."}   nombre que JSON ne sait pas écrire (Infinity, -Infinity, NaN, -0) ou undefined ("u")
  //   {"$m":[...]}   Map ; {"$s":[...]} Set ; {"$t":"Uint8Array","d":[...]} tableau typé
  // Une fonction ou un objet d'une classe inconnue fait échouer l'écriture (avec le chemin) : rien n'est enregistré
  // de travers en silence.
  const TYPES_TABLEAUX = {Uint8Array, Int8Array, Uint16Array, Int16Array, Uint32Array, Int32Array, Float32Array, Float64Array};
  function estSimple(o){ const p = Object.getPrototypeOf(o); return p === Object.prototype || p === null; }
  function enfants(o){
    if(Array.isArray(o)) return o;
    if(o instanceof Map){ const r = []; for(const [k, v] of o){ r.push(k); r.push(v); } return r; }
    if(o instanceof Set) return [...o];
    if(ArrayBuffer.isView(o)) return [];
    const r = []; for(const k of Object.keys(o)) r.push(o[k]); return r;
  }
  function coder(racine, statiques, ancres){
    statiques = statiques || new Map(); ancres = ancres || new Map();
    // Passe 1 : combien de fois chaque objet est désigné.
    const compte = new Map(), pile = [racine];
    while(pile.length){
      const o = pile.pop();
      if(o === null || typeof o !== 'object' || statiques.has(o) || ancres.has(o)) continue;
      const c = compte.get(o) || 0; compte.set(o, c + 1);
      if(c) continue;
      for(const x of enfants(o)) pile.push(x);
    }
    compte.set(racine, 2);   // la racine est l'entrée 0 de la table
    // Passe 2 : écriture.
    const index = new Map(), table = [], file = [];
    const ref = o => { let i = index.get(o); if(i === undefined){ i = table.length; index.set(o, i); table.push(null); file.push(o); } return {$:i}; };
    const val = (v, chemin) => {
      switch(typeof v){
        case 'number': return Number.isFinite(v) ? (Object.is(v, -0) ? {$f:'-0'} : v) : {$f:String(v)};
        case 'string': case 'boolean': return v;
        case 'undefined': return {$f:'u'};
        case 'object':
          if(v === null) return null;
          if(statiques.has(v)) return {$c:statiques.get(v)};
          if(ancres.has(v)) return {$a:ancres.get(v)};
          return compte.get(v) > 1 ? ref(v) : corps(v, chemin);
      }
      throw new Error('valeur non enregistrable (' + typeof v + ') : ' + chemin);
    };
    const corps = (o, chemin) => {
      if(Array.isArray(o)){
        if(Object.keys(o).length !== o.length) throw new Error('tableau à trous ou à champs : ' + chemin);
        const r = new Array(o.length); for(let i = 0; i < o.length; i++) r[i] = val(o[i], chemin + '[' + i + ']'); return r;
      }
      if(o instanceof Map){ const r = []; let i = 0; for(const [k, v] of o){ r.push([val(k, chemin + '<clé ' + i + '>'), val(v, chemin + '<' + i + '>')]); i++; } return {$m:r}; }
      if(o instanceof Set){ const r = []; let i = 0; for(const v of o) r.push(val(v, chemin + '<' + (i++) + '>')); return {$s:r}; }
      if(ArrayBuffer.isView(o)){
        const nom = o.constructor && o.constructor.name;
        if(!Object.prototype.hasOwnProperty.call(TYPES_TABLEAUX, nom)) throw new Error('tableau typé inconnu : ' + chemin);
        return {$t:nom, d:Array.from(o)};
      }
      if(!estSimple(o)) throw new Error('objet non enregistrable (' + ((o.constructor && o.constructor.name) || '?') + ') : ' + chemin);
      const r = {};
      for(const k of Object.keys(o)){
        if(k.charCodeAt(0) === 36 || k === '__proto__') throw new Error('nom de champ réservé « ' + k + ' » : ' + chemin);
        r[k] = val(o[k], chemin + '.' + k);
      }
      return r;
    };
    ref(racine);
    while(file.length){ const o = file.shift(), i = index.get(o); table[i] = corps(o, '#' + i); }
    return table;
  }
  // resoudre(chemin) : rend l'objet des tables du jeu désigné par ce chemin, ou lève une erreur.
  function decoder(table, resoudre, ancres){
    if(!Array.isArray(table) || !table.length) throw new Error('table vide');
    ancres = ancres || [];
    const typed = e => { const T = Object.prototype.hasOwnProperty.call(TYPES_TABLEAUX, e.$t) ? TYPES_TABLEAUX[e.$t] : null;
      if(!T || !Array.isArray(e.d)) throw new Error('tableau typé illisible'); return new T(e.d); };
    const estMarque = (e, m) => e !== null && typeof e === 'object' && !Array.isArray(e) && Object.prototype.hasOwnProperty.call(e, m);
    const coquilles = table.map(e => Array.isArray(e) ? [] : estMarque(e, '$m') ? new Map() : estMarque(e, '$s') ? new Set() : estMarque(e, '$t') ? typed(e)
      : (e !== null && typeof e === 'object') ? {} : (() => { throw new Error('entrée de table illisible'); })());
    const special = s => { switch(s){ case 'u': return undefined; case '-0': return -0; case 'Infinity': return Infinity; case '-Infinity': return -Infinity; case 'NaN': return NaN; }
      throw new Error('nombre illisible'); };
    const val = v => {
      if(v === null || typeof v !== 'object') return v;
      if(Array.isArray(v)){ const r = new Array(v.length); for(let i = 0; i < v.length; i++) r[i] = val(v[i]); return r; }
      if(Object.prototype.hasOwnProperty.call(v, '$')){ const i = v.$; if(!Number.isInteger(i) || i < 0 || i >= coquilles.length) throw new Error('renvoi hors table'); return coquilles[i]; }
      if(Object.prototype.hasOwnProperty.call(v, '$f')) return special(v.$f);
      if(Object.prototype.hasOwnProperty.call(v, '$c')){ if(!Array.isArray(v.$c)) throw new Error('chemin illisible'); return resoudre(v.$c); }
      if(Object.prototype.hasOwnProperty.call(v, '$a')){ const a = ancres[v.$a]; if(!Number.isInteger(v.$a) || a === undefined) throw new Error('ancre inconnue'); return a; }
      if(Object.prototype.hasOwnProperty.call(v, '$m')){ const m = new Map(); remplirMap(m, v.$m); return m; }
      if(Object.prototype.hasOwnProperty.call(v, '$s')){ const s = new Set(); for(const x of v.$s) s.add(val(x)); return s; }
      if(Object.prototype.hasOwnProperty.call(v, '$t')) return typed(v);
      const r = {}; remplirObjet(r, v); return r;
    };
    const remplirObjet = (r, v) => { for(const k of Object.keys(v)){ if(k === '__proto__') continue; if(k.charCodeAt(0) === 36) throw new Error('marque inconnue'); r[k] = val(v[k]); } };
    const remplirMap = (m, l) => { if(!Array.isArray(l)) throw new Error('Map illisible'); for(const p of l){ if(!Array.isArray(p) || p.length !== 2) throw new Error('Map illisible'); m.set(val(p[0]), val(p[1])); } };
    for(let i = 0; i < table.length; i++){
      const e = table[i], c = coquilles[i];
      if(Array.isArray(e)){ for(let j = 0; j < e.length; j++) c.push(val(e[j])); }
      else if(c instanceof Map) remplirMap(c, e.$m);
      else if(c instanceof Set){ if(!Array.isArray(e.$s)) throw new Error('Set illisible'); for(const x of e.$s) c.add(val(x)); }
      else if(ArrayBuffer.isView(c)){ /* déjà rempli */ }
      else remplirObjet(c, e);
    }
    return coquilles[0];
  }

  // -------------------------------------------------------------------
  //  2. Capture et restauration d'une partie
  // -------------------------------------------------------------------
  // Tables du jeu : leurs objets sont désignés par leur chemin, jamais recopiés (une unité garde SA définition, la
  // même que celle des autres). Les champs non énumérables comptent (extracteur et immeuble de BATIMENTS).
  function racinesStatiques(){
    const r = {UNITES, BATIMENTS, FACTIONS, POUVOIRS, DIFFICULTES, CYCLE_GALERIE};
    if(typeof CARTE !== 'undefined' && CARTE) r.CARTE = CARTE;
    return r;
  }
  function tableStatiques(){
    const m = new Map(), R = racinesStatiques();
    const voir = (o, chemin, prof) => {
      if(o === null || typeof o !== 'object' || m.has(o)) return;
      m.set(o, chemin);
      if(prof >= 8 || ArrayBuffer.isView(o) || o instanceof Map || o instanceof Set) return;
      for(const k of Object.getOwnPropertyNames(o)){
        if(Array.isArray(o) && k === 'length') continue;
        const d = Object.getOwnPropertyDescriptor(o, k);
        if(d && 'value' in d) voir(d.value, chemin.concat(k), prof + 1);
      }
    };
    for(const k of Object.keys(R)) voir(R[k], [k], 0);
    return m;
  }
  function resoudreStatique(chemin){
    const R = racinesStatiques();
    let o = R;
    for(const k of chemin){
      if(typeof k !== 'string' || o === null || typeof o !== 'object' || !Object.prototype.hasOwnProperty.call(o, k)) throw new Error('table du jeu inconnue : ' + chemin.join('/'));
      o = o[k];
    }
    if(o === null || typeof o !== 'object' || o === R) throw new Error('table du jeu inconnue : ' + chemin.join('/'));
    return o;
  }
  // Raison pour laquelle la partie en cours ne peut pas être sauvegardée maintenant, ou null.
  function empechement(){
    if(!enJeu) return 'Aucune partie en cours.';
    if(MISSION) return 'Les missions de campagne ne se sauvegardent pas (escarmouche seulement).';
    if(window.MODE_DEMO) return 'La vitrine ne se sauvegarde pas.';
    if(modeReseau !== null && roleMonde !== 'hote') return 'En ligne, seul l’hôte peut sauvegarder la partie.';
    if(surprise.demandee || surprise.actif) return 'Une partie en mode Surprises ne se sauvegarde pas.';
    if(partieFinie) return 'La partie est terminée.';
    if(evenements.some(ev => typeof ev.fn === 'function')) return 'Sauvegarde impossible à cet instant : réessayez dans quelques secondes.';
    return null;
  }
  // Résumé lisible sans relire tout l'état (liste des emplacements).
  function resume(nom){
    const liste = campsEnJeu().map(id => { const C = camps[id];
      return {id, faction:C.faction, equipe:C.equipe, ia:!!C.ia, elimine:!!C.elimine, pseudo:(modeReseau !== null && pseudosEnLigne[id]) || null}; });
    const R = {nom:String(nom || '').slice(0, 40), date:Date.now(), carte:CARTE.id, carteNom:CARTE.nom, temps:Math.round(temps), camps:liste,
      enLigne:modeReseau !== null, difficulte, galeries:galeriesActives() === true, reserves:reservesDepart,
      collecte:chargeCollecteurs === 100 ? 100 : 50, campJoueur};
    if(brouillardActif()) R.brouillard = true;   // seulement cochée : décochée, le résumé est celui d'avant
    if(calculActif()) R.batimentsIA = true;      // bâtiments d'IA (9 décembre 2026) : de même, seulement cochée
    return R;
  }
  // Rend {format, version, meta, etat} (objet prêt pour JSON.stringify), ou lève une erreur dont le message est à dire.
  function capturer(nom){
    const motif = empechement();
    if(motif) throw new Error(motif);
    const ancres = new Map(); noeuds.forEach((n, i) => ancres.set(n, i));
    const vue = window.R3D && R3D.vue ? {x:R3D.vue.x, y:R3D.vue.y, distance:R3D.vue.distance} : null;
    const racine = {ents, projectiles, effets, evenements, camps, temps, prochainId, population, RELATIONS, alliance, pouvoirsActifs,
      statsCamps, etatsIA, alertes, secoursT, secoursCamps, verifT, popMax, basesCarte, issuePartie, groupes,
      noeuds:noeuds.map(n => Object.assign({}, n)), grille, vue};
    // Brouillard de guerre (décembre 2026) : mémoire des bâtiments vus, seulement quand l'option est cochée (décochée,
    // la sauvegarde est octet pour octet celle d'avant).
    if(brouillardActif()){ racine.memoireVue = memoireVue; racine.brouillardT = brouillardT; }
    const etat = coder(racine, tableStatiques(), ancres);
    return {jeu:MARQUE, format:FORMAT, version:VERSION_FICHIERS, meta:resume(nom), dims:{cols:COLS, lignes:LIGNES, noeuds:noeuds.length}, etat};
  }
  // Raison pour laquelle cette sauvegarde ne peut pas être reprise ICI (cette version, cette carte chargée), ou null.
  // carteAttendue : faux pour ne pas exiger que la carte de la sauvegarde soit déjà chargée (liste des emplacements).
  function probleme(sv, carteAttendue){
    if(!sv || typeof sv !== 'object' || sv.jeu !== MARQUE || !sv.meta || typeof sv.meta !== 'object') return 'Ce n’est pas une sauvegarde de ce jeu.';
    if(sv.format !== FORMAT || sv.version !== VERSION_FICHIERS) return 'Sauvegarde d’une autre version du jeu (version ' + String(sv.version || '?').slice(0, 8) + ', jeu en version ' + VERSION_FICHIERS + ') : non reprenable.';
    if(!Array.isArray(sv.etat)) return 'Sauvegarde incomplète.';
    const idC = sv.meta.carte;
    if(typeof idC !== 'string' || typeof CARTES === 'undefined' || !Object.prototype.hasOwnProperty.call(CARTES, idC)) return 'Carte inconnue de cette version du jeu.';
    if(carteAttendue !== false){
      if(!CARTE || CARTE.id !== idC) return 'La carte de la sauvegarde n’est pas chargée.';
      if(!sv.dims || sv.dims.cols !== COLS || sv.dims.lignes !== LIGNES || sv.dims.noeuds !== noeuds.length) return 'La carte de la sauvegarde ne correspond plus à celle du jeu.';
    }
    return null;
  }
  // Contrôle de forme de l'état relu, avant de toucher au jeu (une sauvegarde abîmée ne laisse pas une partie à moitié posée).
  function controler(r){
    const tab = v => Array.isArray(v), obj = v => v !== null && typeof v === 'object' && !Array.isArray(v);
    if(!obj(r) || !tab(r.ents) || !tab(r.projectiles) || !tab(r.effets) || !tab(r.evenements) || !obj(r.camps) || !obj(r.etatsIA) || !tab(r.noeuds)) throw new Error('état incomplet');
    if(typeof r.temps !== 'number' || !(r.temps >= 0) || !Number.isInteger(r.prochainId) || r.prochainId < 1) throw new Error('horloge illisible');
    if(!(r.grille instanceof Uint8Array) || r.grille.length !== grille.length || r.noeuds.length !== noeuds.length) throw new Error('carte différente');
    if(!(r.secoursCamps instanceof Set)) throw new Error('état incomplet');
    const ids = new Set();
    const voirEnt = e => {
      if(!obj(e) || !Number.isInteger(e.id) || e.id < 1 || e.id >= r.prochainId || ids.has(e.id)) throw new Error('entité illisible');
      ids.add(e.id);
      if(e.est === 'unite'){ if(!Object.prototype.hasOwnProperty.call(UNITES, e.type) || e.def !== UNITES[e.type]) throw new Error('unité inconnue'); }
      else if(e.est === 'batiment'){ if(!Object.prototype.hasOwnProperty.call(BATIMENTS, e.type) || e.def !== BATIMENTS[e.type]) throw new Error('bâtiment inconnu'); }
      else throw new Error('entité illisible');
      if(!Object.prototype.hasOwnProperty.call(r.camps, e.camp)) throw new Error('camp inconnu');
      if(typeof e.x !== 'number' || typeof e.y !== 'number' || !isFinite(e.x) || !isFinite(e.y)) throw new Error('position illisible');
    };
    // Lanceur de satellites (relecture du 2 décembre 2026) : compteurs bornés, comme le fait déjà la réception en
    // ligne. Un fichier modifié ne doit ni découvrir toute la carte ni bloquer la page.
    const voirSat = e => {
      if(e.sat === undefined || e.sat === null) return;
      const D = e.def && e.def.satellite, q = e.sat;
      if(!D || !obj(q) || !Number.isInteger(q.stock) || !Number.isInteger(q.fab) || q.stock < 0 || q.fab < 0 || q.stock + q.fab > D.max) throw new Error('lanceur illisible');
      if(typeof q.fabT !== 'number' || !(q.fabT >= 0) || q.fabT > D.temps) throw new Error('lanceur illisible');
    };
    // Laboratoire d'IA (lot IA 2) : recherche en cours bornée. Seulement sur un laboratoire, pour la génération qui
    // suit celle du camp, avec un reste de 0 (exclu) à la durée de cette génération.
    const voirRecherche = e => {
      if(e.recherche === undefined || e.recherche === null) return;
      const q = e.recherche, C = r.camps[e.camp];
      if(e.est !== 'batiment' || !e.def.calcul || e.def.calcul.genre !== 'laboratoire' || !obj(q) || !obj(C)) throw new Error('recherche illisible');
      if(!Number.isInteger(q.gen) || q.gen < 1 || q.gen >= MODELES.length || q.gen !== C.generation + 1) throw new Error('recherche illisible');
      if(typeof q.reste !== 'number' || !(q.reste > 0) || q.reste > MODELES[q.gen].temps) throw new Error('recherche illisible');
    };
    // Garde-fou en cours (lot IA 4) : seulement sur un laboratoire, pour le niveau qui suit celui du camp, reste de 0
    // (exclu) à la durée d'un garde-fou, jamais en même temps qu'une recherche.
    const voirGardeFou = e => {
      if(e.gardeFou === undefined) return;
      const q = e.gardeFou, C = r.camps[e.camp];
      if(e.est !== 'batiment' || !e.def.calcul || e.def.calcul.genre !== 'laboratoire' || !obj(q) || !obj(C) || e.recherche) throw new Error('garde-fou illisible');
      const acquis = C.gardeFous === undefined ? 0 : C.gardeFous;
      if(!Number.isInteger(q.niveau) || q.niveau < 1 || q.niveau >= GARDE_FOUS.length || q.niveau !== acquis + 1) throw new Error('garde-fou illisible');
      if(typeof q.reste !== 'number' || !(q.reste > 0) || q.reste > GARDE_FOUS[q.niveau].temps) throw new Error('garde-fou illisible');
    };
    // Attaques des modèles (lot IA 3) : effets en cours sur un bâtiment, bornés. arret (black-out) ou retournee (prise de
    // contrôle), jamais les deux, jamais sur un QG : {reste, par}, reste de 0 (exclu) à la plus longue durée possible
    // (durée de la table × le plus fort pare-feu), par = un camp de joueur de la sauvegarde, autre que celui du
    // bâtiment ; retournee seulement sur une défense retournable. protege : s restantes, de 0 (exclu) à la plus longue
    // durée d'un effet plus la protection.
    const campConnu = id => typeof id === 'string' && CAMPS_JOUEURS.includes(id) && Object.prototype.hasOwnProperty.call(r.camps, id);
    const voirEffets = e => {
      const A = e.arret, T = e.retournee;
      if(A !== undefined || T !== undefined){
        const E = A !== undefined ? A : T;
        const max = (A !== undefined ? Math.max(ATTAQUES.blackout.duree, ATTAQUES.zone.duree) : ATTAQUES.controle.duree)*PARE_FEU.deux;
        if(e.est !== 'batiment' || e.type === 'qg' || (A !== undefined && T !== undefined) || !obj(E)) throw new Error('effet d’attaque illisible');
        // (Lot IA 4 : arrêt dû à un incident du modèle de son propre camp : incident vaut true, par est le camp du
        // bâtiment, 40 s au plus, seulement pendant l'incident de ce camp. Tout autre valeur d'incident est refusée.)
        const inc = A !== undefined && obj(A) && A.incident !== undefined;
        if(inc){
          const Cb = r.camps[e.camp];
          if(A.incident !== true || typeof A.reste !== 'number' || !(A.reste > 0) || A.reste > INCIDENT.duree || A.par !== e.camp || !obj(Cb) || Cb.incident === undefined) throw new Error('effet d’attaque illisible');
          // (Relecture du 11 décembre 2026 : l'arrêt ne dure pas plus que l'incident de son camp ; en jeu, les deux sont
          // posés ensemble et décomptés du même pas. Une valeur d'incident elle-même illisible est laissée au contrôle
          // du camp, qui le dit.)
          if(typeof Cb.incident === 'number' && Cb.incident > 0 && Cb.incident <= INCIDENT.duree && A.reste > Cb.incident + 1e-6) throw new Error('effet d’attaque illisible');
        }
        else if(typeof E.reste !== 'number' || !(E.reste > 0) || E.reste > max || !campConnu(E.par) || E.par === e.camp) throw new Error('effet d’attaque illisible');
        if(T !== undefined && !ATTAQUES.controle.types.includes(e.type)) throw new Error('effet d’attaque illisible');
        if(T !== undefined && obj(T) && T.incident !== undefined) throw new Error('effet d’attaque illisible');   // (lot IA 4 : un incident n'arrête, il ne retourne pas)
      }
      if(e.protege !== undefined && (e.est !== 'batiment' || typeof e.protege !== 'number' || !(e.protege > 0)
        || e.protege > Math.max(ATTAQUES.vol.duree, ATTAQUES.brouillage.duree)*PARE_FEU.deux + PROTECTION_ATTAQUE)) throw new Error('protection illisible');
    };
    // Délégués (lot IA 5) : marque d'une unité tenue par un délégué. Délégué connu et coché par le camp de l'unité ; genre
    // connu, posé par ce délégué (« retour » : par n'importe lequel) ; point de départ sur la carte et heure lisibles ; ordre
    // objet ou null ; reprise (ordre de récolte à rendre) seulement sur un collecteur. delegueImmobile (collecteur suivi
    // par la logistique) : {x, y, t} lisibles. arretJoueur (« Arrêt » du joueur, 17 décembre 2026) : true seulement, sur
    // une unité qui n'est ni un avion ni un collecteur, d'un camp tenu par un joueur (purgé quand le camp passe à
    // l'ordinateur) ; sans lien avec les cases cochées (un « Arrêt » donné avant de cocher tient).
    const fini = v => typeof v === 'number' && isFinite(v);
    const voirDelegue = e => {
      const m = e.delegue, q = e.delegueImmobile;
      if(m !== undefined){
        const C = r.camps[e.camp], D = obj(C) && obj(C.delegues) ? C.delegues : null, has = (o, k) => Object.prototype.hasOwnProperty.call(o, k);
        if(e.est !== 'unite' || !obj(m) || typeof m.de !== 'string' || !has(DELEGUES, m.de) || !D || D[m.de] !== true
          || typeof m.genre !== 'string' || !has(GENRES_DELEGUE, m.genre) || (GENRES_DELEGUE[m.genre] !== null && GENRES_DELEGUE[m.genre] !== m.de)
          || !fini(m.x) || !fini(m.y) || m.x < 0 || m.y < 0 || m.x > LARG || m.y > HAUT || !fini(m.t) || m.t < 0 || m.t > r.temps
          || !(m.ordre === null || obj(m.ordre)) || !(m.reprise === undefined || (obj(m.reprise) && e.def.collecteur))) throw new Error('délégué illisible');
      }
      if(q !== undefined && (e.est !== 'unite' || !e.def.collecteur || !obj(q) || !fini(q.x) || !fini(q.y) || !fini(q.t) || q.t < 0 || q.t > r.temps)) throw new Error('délégué illisible');
      if(e.arretJoueur !== undefined){ const Ca = r.camps[e.camp];
        if(e.arretJoueur !== true || e.est !== 'unite' || e.def.avion || e.def.collecteur || !obj(Ca) || Ca.ia === true) throw new Error('délégué illisible'); }
    };
    // Point d'attente d'un avion (relecture Fable 5.2, 17 décembre 2026) : {x, y} lisibles ; la marque coupe (point créé
    // par les armes coupées d'un aéroport à l'arrêt, oublié à la fin de l'arrêt) vaut true seulement, sur un avion.
    const voirAttente = e => {
      const a = e.attente;
      if(a === undefined || a === null) return;
      if(!obj(a) || !fini(a.x) || !fini(a.y) || !(a.coupe === undefined || (a.coupe === true && e.est === 'unite' && e.def.avion))) throw new Error('avion illisible');
    };
    // Marque « capture » d'un ordre (phase C, relecture Fable du 18 décembre 2026) : ouvrier envoyé capturer le souvenir
    // d'une pompe détruite ; true seulement, sur l'ordre « aller » d'un ouvrier.
    const voirCapture = e => {
      const o = e.ordre;
      if(!obj(o) || o.capture === undefined) return;
      if(o.capture !== true || o.type !== 'aller' || e.est !== 'unite' || !e.def.ouvrier) throw new Error('ordre illisible');
    };
    // Marque « combat » d'un ordre (phase D, 18 décembre 2026) : unité armée envoyée sur le souvenir d'un bâtiment hostile
    // (fiche « Au combat ») ; true seulement, sur l'ordre « aller » ou « attaqueDeplacement » d'une unité armée qui n'est
    // pas un ouvrier. (Relecture Fable du 18 décembre 2026) Avec elle, le disque du souvenir visé : centre cx, cy dans la
    // carte, rayon cr de 0 au rayon du plus grand bâtiment ; ces trois champs jamais sans la marque.
    const rayonMax = Math.max(...Object.getOwnPropertyNames(BATIMENTS).map(k => BATIMENTS[k].taille || 0))*TUILE/2;   // non énumérables compris
    const voirCombat = e => {
      const o = e.ordre;
      if(!obj(o)) return;
      if(o.combat === undefined){ if(o.cx !== undefined || o.cy !== undefined || o.cr !== undefined) throw new Error('ordre illisible'); return; }
      if(o.combat !== true || (o.type !== 'aller' && o.type !== 'attaqueDeplacement') || e.est !== 'unite' || !e.def.arme || e.def.ouvrier) throw new Error('ordre illisible');
      if(!fini(o.cx) || !fini(o.cy) || !fini(o.cr) || o.cx < 0 || o.cy < 0 || o.cx > LARG || o.cy > HAUT || o.cr < 0 || o.cr > rayonMax) throw new Error('ordre illisible');
    };
    for(const e of r.ents){ voirEnt(e); voirSat(e); voirRecherche(e); voirEffets(e); voirGardeFou(e); voirDelegue(e); voirAttente(e); voirCapture(e); voirCombat(e); if(e.occupants){ if(!tab(e.occupants)) throw new Error('immeuble illisible'); e.occupants.forEach(u => { voirEnt(u); voirEffets(u); voirGardeFou(u); voirDelegue(u); }); } }
    for(const id of Object.keys(r.camps)){
      const C = r.camps[id];
      if(!obj(C) || C.id !== id || typeof C.reserves !== 'number' || !obj(C.recharges)) throw new Error('camp illisible');
      if(!Object.prototype.hasOwnProperty.call(FACTIONS, C.faction)) throw new Error('camp illisible');
      // Seuls les camps que le jeu connaît (relecture du 2 décembre 2026 : le nom d'un camp finit dans le panneau
      // sans échappement ; un fichier fourni par un tiers ne doit pas pouvoir en inventer un).
      if(!CAMPS_JOUEURS.includes(id) && id !== 'N' && id !== 'X') throw new Error('camp inconnu');
      if(CAMPS_JOUEURS.includes(id) && !Object.prototype.hasOwnProperty.call(COULEURS_CAMPS, id)) throw new Error('camp illisible');
      if(C.pseudo != null && (typeof C.pseudo !== 'string' || C.pseudo.length > 40)) throw new Error('camp illisible');
      // Camp de joueur : faction jouable et équipe de la liste du jeu (ces textes s'affichent).
      if(CAMPS_JOUEURS.includes(id) && ((C.faction !== 'halden' && C.faction !== 'karsk') || !EQUIPES_SOLO.includes(C.equipe))) throw new Error('camp illisible');
      // Bâtiments d'IA (9 décembre 2026) : stock de données borné (nombre fini, de 0 à CALCUL.donneesMax).
      if(C.donnees !== undefined && (typeof C.donnees !== 'number' || !isFinite(C.donnees) || C.donnees < 0 || C.donnees > CALCUL.donneesMax)) throw new Error('données illisibles');
      // Lot IA 2 : génération acquise, entier de 0 à 3 ; jamais sans stock de données (les deux naissent ensemble).
      if(C.generation !== undefined && (!Number.isInteger(C.generation) || C.generation < 0 || C.generation >= MODELES.length || C.donnees === undefined)) throw new Error('génération illisible');
      // Lot IA 3 : recharges des attaques et des défenses (clés des deux tables, de 0 exclu à la recharge de la table),
      // vol subi (voleur connu et autre que soi, durée et total pris bornés), brouillage subi. Jamais sans stock de données.
      if(C.rechargesModele !== undefined){
        const R = C.rechargesModele;
        if(!obj(R) || C.donnees === undefined) throw new Error('recharge de modèle illisible');
        for(const k of Object.keys(R)){
          const T = Object.prototype.hasOwnProperty.call(ATTAQUES, k) ? ATTAQUES[k] : Object.prototype.hasOwnProperty.call(DEFENSES_MODELE, k) ? DEFENSES_MODELE[k] : null;
          if(!T || typeof R[k] !== 'number' || !(R[k] > 0) || R[k] > T.recharge) throw new Error('recharge de modèle illisible');
        }
      }
      if(C.vol !== undefined){
        const V = C.vol;
        if(!obj(V) || C.donnees === undefined || !campConnu(V.par) || V.par === id || typeof V.reste !== 'number' || !(V.reste > 0) || V.reste > ATTAQUES.vol.duree*PARE_FEU.deux
          || !Number.isInteger(V.pris) || V.pris < 0 || V.pris >= ATTAQUES.vol.plafond) throw new Error('vol illisible');
      }
      // Lot IA 4 : dérive (nombre fini de 0 à 100), niveau de garde-fous (entier de 1 à 3), incident (s restantes, de 0
      // exclu à 40, jauge alors à 100). Jamais sans stock de données.
      if(C.derive !== undefined && (typeof C.derive !== 'number' || !isFinite(C.derive) || C.derive < 0 || C.derive > DERIVE.max || C.donnees === undefined)) throw new Error('dérive illisible');
      if(C.gardeFous !== undefined && (!Number.isInteger(C.gardeFous) || C.gardeFous < 1 || C.gardeFous >= GARDE_FOUS.length || C.donnees === undefined)) throw new Error('garde-fou illisible');
      if(C.incident !== undefined && (typeof C.incident !== 'number' || !(C.incident > 0) || C.incident > INCIDENT.duree || C.donnees === undefined || C.derive !== DERIVE.max)) throw new Error('incident illisible');
      // Lot IA 5 : délégués cochés (objet non vide de clés de DELEGUES, chacune à true ; jamais sans stock de données) ;
      // lecture de la carte (prochaine alerte, distances suivies, repères), bornée, seulement avec ce délégué coché.
      if(C.delegues !== undefined){
        const D = C.delegues;
        if(!obj(D) || C.donnees === undefined || !Object.keys(D).length || Object.keys(D).some(k => !Object.prototype.hasOwnProperty.call(DELEGUES, k) || D[k] !== true)) throw new Error('délégués illisibles');
      }
      if(C.carte !== undefined){
        const K = C.carte, fin = v => typeof v === 'number' && isFinite(v);
        if(!obj(K) || !obj(C.delegues) || C.delegues.carte !== true || !fin(K.alerteT) || K.alerteT < 0 || K.alerteT > r.temps + DELEGUE.alertePause
          || !obj(K.suivi) || Object.keys(K.suivi).some(k => !/^[1-9][0-9]*$/.test(k) || !fin(K.suivi[k]) || K.suivi[k] < 0 || K.suivi[k] > DELEGUE.approche)
          || !tab(K.reperes) || K.reperes.length > DELEGUE.reperesMax
          || K.reperes.some(q => !obj(q) || !fin(q.x) || !fin(q.y) || !Number.isInteger(q.n) || q.n < 1 || !fin(q.t) || q.t > r.temps || q.t < r.temps - DELEGUE.repere - DELEGUE.periode))
          throw new Error('lecture de la carte illisible');
      }
      if(C.brouille !== undefined){
        const Q = C.brouille;
        if(!obj(Q) || C.donnees === undefined || !campConnu(Q.par) || Q.par === id || typeof Q.reste !== 'number' || !(Q.reste > 0) || Q.reste > ATTAQUES.brouillage.duree*PARE_FEU.deux) throw new Error('brouillage illisible');
      }
    }
    if(!CAMPS_JOUEURS.some(id => r.camps[id])) throw new Error('aucun camp');
    // Lot IA 6 (12 décembre 2026) : état de l'ordinateur pour les bâtiments d'IA (etatsIA[id].modeles, créé seulement
    // réglage coché) : camp de joueur en jeu avec un stock de données, épargne bornée, heures lisibles et passées, arrêts
    // vus (numéro de bâtiment : heure) ; garde (nombre positif) et retard (booléen), s'ils y sont.
    for(const id of Object.keys(r.etatsIA)){
      const E = r.etatsIA[id], M = obj(E) ? E.modeles : undefined;
      if(M === undefined) continue;
      const fin = v => typeof v === 'number' && isFinite(v), heure = v => v === null || (fin(v) && v >= 0 && v <= r.temps);
      if(!obj(M) || !CAMPS_JOUEURS.includes(id) || !obj(r.camps[id]) || r.camps[id].donnees === undefined
        || !fin(M.ep) || M.ep < 0 || M.ep > IA_MODELES_COMMUNS.epargneMax || !heure(M.epT) || !heure(M.volT) || !fin(M.attT) || M.attT > r.temps
        || !(M.garde === undefined || (fin(M.garde) && M.garde >= 0)) || !(M.retard === undefined || typeof M.retard === 'boolean')
        || !obj(M.arrets) || Object.keys(M.arrets).some(k => !/^[1-9][0-9]*$/.test(k) || !fin(M.arrets[k]) || M.arrets[k] < 0 || M.arrets[k] > r.temps))
        throw new Error('état de l’ordinateur illisible');
    }
    // 17 décembre 2026 : tirs légers de la galerie de l'ordinateur (etatsIA[id].galerie.legersTires, LOURD_IA.legersAvant),
    // entier de 0 à 10 000 s'il y est. (Le reste de etatsIA[id].galerie n'est pas contrôlé ici.)
    for(const id of Object.keys(r.etatsIA)){
      const E = r.etatsIA[id], G = obj(E) ? E.galerie : undefined;
      if(G === undefined) continue;
      if(!obj(G) || !(G.legersTires === undefined || (Number.isInteger(G.legersTires) && G.legersTires >= 0 && G.legersTires <= 10000)))
        throw new Error('galerie de l’ordinateur illisible');
    }
    for(const ev of r.evenements){
      if(!obj(ev) || typeof ev.t !== 'number' || typeof ev.nom !== 'string' || !Object.prototype.hasOwnProperty.call(ACTIONS_DIFFEREES, ev.nom) || !tab(ev.args)) throw new Error('événement illisible');
    }
    // Brouillard de guerre (décembre 2026) : mémoire des bâtiments vus, par équipe. Équipes de la liste du jeu,
    // souvenirs de bâtiments connus, de camps connus, à une position lisible et dans la carte.
    if(r.memoireVue !== undefined){
      if(!obj(r.memoireVue)) throw new Error('mémoire du brouillard illisible');
      for(const q of Object.keys(r.memoireVue)){
        const M = r.memoireVue[q];
        if(!EQUIPES_SOLO.includes(q) || !obj(M)) throw new Error('mémoire du brouillard illisible');
        for(const id of Object.keys(M)){
          const b = M[id];
          if(obj(b) && b.aNous === true && Number.isInteger(b.id) && String(b.id) === id && Object.keys(b).length === 2) continue;   // marque « à nous »
          if(!obj(b) || !Number.isInteger(b.id) || String(b.id) !== id || b.est !== 'batiment' || b.souvenir !== true) throw new Error('mémoire du brouillard illisible');
          if(!Object.prototype.hasOwnProperty.call(BATIMENTS, b.type) || b.def !== BATIMENTS[b.type] || !Object.prototype.hasOwnProperty.call(r.camps, b.camp)) throw new Error('mémoire du brouillard illisible');
          if(typeof b.x !== 'number' || typeof b.y !== 'number' || !isFinite(b.x) || !isFinite(b.y) || !Number.isInteger(b.c) || !Number.isInteger(b.r)) throw new Error('mémoire du brouillard illisible');
          if(typeof b.pv !== 'number' || typeof b.pvMax !== 'number' || !(b.pvMax > 0) || !tab(b.file) || b.file.length) throw new Error('mémoire du brouillard illisible');
        }
      }
      if(r.brouillardT !== undefined && (typeof r.brouillardT !== 'number' || !isFinite(r.brouillardT))) throw new Error('mémoire du brouillard illisible');
    }
  }
  // Pose l'état d'une sauvegarde dans le moteur. La carte de la sauvegarde doit déjà être chargée (page ouverte avec
  // ?carte=…). opts.campLocal : camp du joueur de ce poste (sinon celui de la sauvegarde). Ne touche pas à l'écran :
  // voir entrerDansPartie. Lève une erreur (message à dire) sans rien changer si la sauvegarde est refusée.
  function restaurer(sv, opts){
    opts = opts || {};
    const motif = probleme(sv);
    if(motif) throw new Error(motif);
    let r;
    // Bâtiments d'IA (9 décembre 2026) : jamais en ligne à l'origine ; en ligne depuis le lot IA 7 (case du salon).
    // (opts.enLigne, 10 décembre 2026 : l'hôte reprend avant de poser modeReseau, voir demarrerHote.)
    // (11 décembre 2026, lot IA 7, décision du propriétaire : plus refusée en ligne ; la case « Bâtiments d'IA » du salon
    // prend la valeur de la sauvegarde, plus bas. MOTIF_CALCUL_EN_LIGNE ne sert plus.)
    try {
      r = decoder(sv.etat, resoudreStatique, noeuds); controler(r);
      // Sans le réglage, aucun bâtiment d'IA ni stock de données (une sauvegarde modifiée ne doit pas en glisser).
      // (Lot IA 3 : ni effet d'attaque, ni protection, ni recharge, ni vol, ni brouillage.)
      // (Lot IA 4 : ni dérive, ni garde-fou, ni incident.)
      // (Lot IA 5 : ni délégué coché, ni lecture de la carte, ni marque de délégué sur une unité, ni arrêt du joueur.)
      if(sv.meta.batimentsIA !== true && (r.ents.some(e => e && ((e.def && e.def.calcul) || e.arret !== undefined || e.retournee !== undefined || e.protege !== undefined || e.gardeFou !== undefined
          || e.delegue !== undefined || e.delegueImmobile !== undefined || e.arretJoueur !== undefined))
        || Object.keys(r.camps).some(id => { const C = r.camps[id]; return C.donnees !== undefined || C.generation !== undefined || C.rechargesModele !== undefined || C.vol !== undefined || C.brouille !== undefined
          || C.derive !== undefined || C.gardeFous !== undefined || C.incident !== undefined || C.delegues !== undefined || C.carte !== undefined; })))
        throw new Error('bâtiments d’IA sans le réglage');
    }
    catch(err){ throw new Error('Sauvegarde illisible (' + (err && err.message || err) + ').'); }
    const M = sv.meta;
    // Réglages de la partie (les mêmes variables que l'écran d'escarmouche et le salon).
    if(typeof M.difficulte === 'string' && Object.prototype.hasOwnProperty.call(DIFFICULTES, M.difficulte)) difficulte = M.difficulte;
    optionGaleries = galeriesEnLigne = M.galeries === true;
    optionBrouillard = brouillardEnLigne = M.brouillard === true;   // brouillard de guerre (décembre 2026)
    optionCalcul = M.batimentsIA === true;                          // bâtiments d'IA (9 décembre 2026)
    // (Lot IA 7 : reprise en ligne, la case du salon prend la valeur de la sauvegarde ; hors ligne, elle n'est pas touchée,
    // pour qu'une partie hébergée ensuite parte de la case telle que l'hôte l'a laissée.)
    if(modeReseau !== null || opts.enLigne === true) calculEnLigne = M.batimentsIA === true;
    chargeCollecteurs = M.collecte === 100 ? 100 : COLLECTEUR_HABITUEL.capacite;
    appliquerChargeCollecteurs(chargeCollecteurs);
    if(typeof M.reserves === 'number' && RESERVES_DEPART_CHOIX.includes(M.reserves)) reservesDepart = M.reserves;
    surprise.demandee = false;
    // État de la simulation.
    ents = r.ents; projectiles = r.projectiles; effets = r.effets; evenements = r.evenements; camps = r.camps;
    temps = r.temps; prochainId = r.prochainId; population = r.population; RELATIONS = r.RELATIONS; alliance = r.alliance === true;
    pouvoirsActifs = r.pouvoirsActifs; statsCamps = r.statsCamps; etatsIA = r.etatsIA; ia = etatIA('I');
    for(const k in alertes) delete alertes[k];
    Object.assign(alertes, r.alertes);
    secoursT = r.secoursT; secoursCamps = r.secoursCamps; verifT = r.verifT; popMax = r.popMax; basesCarte = r.basesCarte;
    issuePartie = r.issuePartie; groupes = r.groupes || {};
    // Brouillard de guerre : mémoire des bâtiments vus (vide si la sauvegarde n'en porte pas).
    reinitialiserBrouillard();
    arretsCalculVus = {}; generationsVues = {};   // bâtiments d'IA : avis de coupure et de modèle redescendu repris de zéro
    if(M.brouillard === true && r.memoireVue){ memoireVue = r.memoireVue; brouillardT = typeof r.brouillardT === 'number' ? r.brouillardT : 0; }
    grille.set(r.grille);
    // Nœuds de minerai : les objets de la carte chargée sont gardés (le décor 3D et les collecteurs les désignent),
    // leur contenu est celui de la sauvegarde.
    noeuds.forEach((n, i) => { for(const k of Object.keys(n)) delete n[k]; Object.assign(n, r.noeuds[i]); });
    // Couleur des camps : toujours celle de la table locale (elle finit dans un attribut style).
    for(const id of Object.keys(camps)){ if(CAMPS_JOUEURS.includes(id)) camps[id].couleur = COULEURS_CAMPS[id]; else delete camps[id].couleur; }
    campJoueur = opts.campLocal && camps[opts.campLocal] ? opts.campLocal : (camps[M.campJoueur] ? M.campJoueur : campsEnJeu()[0]);
    selection = []; mode = null; partieFinie = false; enPause = false;
    return {vue:r.vue || null, meta:M};
  }

  // -------------------------------------------------------------------
  //  3. Rangement
  // -------------------------------------------------------------------
  // IndexedDB : une base « frontDeSel.sauvegardes », un magasin « parties » {cle, meta, version, texte}. Le texte est
  // la sauvegarde complète en JSON. Sans IndexedDB (navigateur ancien, mode privé strict), on se rabat sur
  // localStorage (clé frontDeSel.sauvegarde.<cle>), dont la place est comptée : l'écriture peut alors être refusée.
  const BASE = 'frontDeSel.sauvegardes', MAGASIN = 'parties', PREFIXE_LS = 'frontDeSel.sauvegarde.';
  let basePromise = null;
  function ouvrirBase(){
    if(basePromise) return basePromise;
    basePromise = new Promise((ok, ko) => {
      let idb = null; try { idb = window.indexedDB; } catch(err){}
      if(!idb){ ko(new Error('IndexedDB absent')); return; }
      let dem; try { dem = idb.open(BASE, 1); } catch(err){ ko(err); return; }
      dem.onupgradeneeded = () => { const b = dem.result; if(!b.objectStoreNames.contains(MAGASIN)) b.createObjectStore(MAGASIN, {keyPath:'cle'}); };
      dem.onsuccess = () => ok(dem.result);
      dem.onerror = () => ko(dem.error || new Error('IndexedDB refusé'));
      dem.onblocked = () => ko(new Error('IndexedDB bloqué'));
    });
    basePromise.catch(() => { basePromise = null; });
    return basePromise;
  }
  function transaction(mode, fn){
    return ouvrirBase().then(b => new Promise((ok, ko) => {
      let res;
      const t = b.transaction(MAGASIN, mode), m = t.objectStore(MAGASIN);
      const q = fn(m);
      if(q) q.onsuccess = () => { res = q.result; };
      t.oncomplete = () => ok(res);
      t.onerror = () => ko(t.error || new Error('écriture refusée'));
      t.onabort = () => ko(t.error || new Error('écriture annulée (place insuffisante ?)'));
    }));
  }
  const cleValide = c => EMPLACEMENTS.includes(c) || c === CLE_AUTO;
  function ecrireStock(cle, sv){
    if(!cleValide(cle)) return Promise.reject(new Error('emplacement inconnu'));
    const fiche = {cle, meta:sv.meta, version:sv.version, texte:JSON.stringify(sv)};
    // Une seule copie par emplacement (relecture du 2 décembre 2026) : écrite dans IndexedDB, la copie de secours est
    // effacée ; écrite en secours dans localStorage, l'ancienne copie d'IndexedDB est effacée si c'est possible.
    return transaction('readwrite', m => m.put(fiche)).then(() => { try { localStorage.removeItem(PREFIXE_LS + cle); } catch(e){} return fiche.texte.length; }, err => {
      try { localStorage.setItem(PREFIXE_LS + cle, JSON.stringify(fiche)); }
      catch(e){ throw new Error('Le navigateur refuse d’enregistrer la partie (place insuffisante ou stockage interdit).'); }
      return transaction('readwrite', m => m.delete(cle)).then(() => fiche.texte.length, () => fiche.texte.length);
    });
  }
  // S'il reste malgré tout deux copies, la plus récente (date de la sauvegarde) l'emporte.
  function lireFiche(cle){
    if(!cleValide(cle)) return Promise.resolve(null);
    return transaction('readonly', m => m.get(cle)).then(f => f || null, () => null).then(f => {
      let s = null;
      try { s = JSON.parse(localStorage.getItem(PREFIXE_LS + cle) || 'null'); } catch(e){ s = null; }
      if(!f) return s;
      if(!s) return f;
      const d = x => x && x.meta && typeof x.meta.date === 'number' ? x.meta.date : 0;
      return d(s) > d(f) ? s : f;
    });
  }
  // Sauvegarde complète d'un emplacement (objet), ou null.
  function lireStock(cle){
    return lireFiche(cle).then(f => { if(!f || typeof f.texte !== 'string') return null; try { return JSON.parse(f.texte); } catch(e){ return null; } });
  }
  function effacerStock(cle){
    if(!cleValide(cle)) return Promise.resolve();
    try { localStorage.removeItem(PREFIXE_LS + cle); } catch(e){}
    return transaction('readwrite', m => m.delete(cle)).catch(() => {});
  }
  // Liste des emplacements : [{cle, meta, version, taille}] ou {cle, vide:true}, dans l'ordre 1 à 6 puis auto.
  function listerStock(){
    return Promise.all(EMPLACEMENTS.concat([CLE_AUTO]).map(cle => lireFiche(cle).then(f =>
      f && f.meta && typeof f.texte === 'string' ? {cle, meta:f.meta, version:f.version, taille:f.texte.length} : {cle, vide:true})));
  }
  // Fichier : la même sauvegarde, en JSON, proposée au téléchargement.
  function nomFichier(sv){
    const d = new Date(sv.meta.date || Date.now()), z = n => String(n).padStart(2, '0');
    const carte = String(sv.meta.carte || 'partie').replace(/[^a-zA-Z0-9]+/g, '-');
    return 'ordre-and-command_' + carte + '_' + d.getFullYear() + '-' + z(d.getMonth() + 1) + '-' + z(d.getDate()) + '_' + z(d.getHours()) + 'h' + z(d.getMinutes()) + '.sauvegarde.json';
  }
  function telecharger(sv){
    const blob = new Blob([JSON.stringify(sv)], {type:'application/json'}), url = URL.createObjectURL(blob);
    const a = document.createElement('a'); a.href = url; a.download = nomFichier(sv);
    document.body.appendChild(a); a.click(); a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 4000);
  }
  // Lit un fichier choisi par le joueur : rend la sauvegarde (objet) ou rejette avec un message à dire.
  function lireFichier(fichier){
    return new Promise((ok, ko) => {
      if(!fichier) return ko(new Error('Aucun fichier choisi.'));
      if(fichier.size > TAILLE_FICHIER_MAX) return ko(new Error('Fichier trop gros pour être une sauvegarde de ce jeu.'));
      const l = new FileReader();
      l.onerror = () => ko(new Error('Lecture du fichier impossible.'));
      l.onload = () => {
        let sv = null;
        try { sv = JSON.parse(String(l.result)); } catch(e){ return ko(new Error('Ce fichier n’est pas une sauvegarde de ce jeu.')); }
        const pb = probleme(sv, false);
        if(pb) return ko(new Error(pb));
        ok(sv);
      };
      l.readAsText(fichier);
    });
  }

  // -------------------------------------------------------------------
  //  4. Interface : écran des sauvegardes, fenêtre en jeu, automatique, reprise
  // -------------------------------------------------------------------
  const ui = {liste:null, erreur:'', info:'', occupe:false, armeSuppr:null, armeEcrase:null, dernierAutoT:0, autoEnCours:false, chargement:''};
  const E = t => echapper(t);
  function texteDuree(s){ s = Math.max(0, Math.round(+s || 0)); const m = Math.floor(s/60); return m + ' min ' + String(s % 60).padStart(2, '0') + ' s'; }
  function texteDate(ms){
    const d = new Date(+ms || 0), z = n => String(n).padStart(2, '0');
    return z(d.getDate()) + '/' + z(d.getMonth() + 1) + '/' + d.getFullYear() + ' à ' + z(d.getHours()) + ' h ' + z(d.getMinutes());
  }
  function nomEmplacement(cle){ return cle === CLE_AUTO ? 'Sauvegarde automatique' : 'Emplacement ' + cle; }
  function nomParDefaut(){ return (CARTE ? CARTE.nom : 'Partie') + ', ' + texteDuree(temps); }
  // Camps d'une sauvegarde, relus dans l'état lui-même (le résumé « meta » ne fait pas foi), avec le pseudonyme du
  // résumé. Lève une erreur si l'état est illisible. Ne touche pas au jeu.
  function campsDe(sv){
    const r = decoder(sv.etat, resoudreStatique, noeuds); controler(r);
    const pseudos = {}; for(const c of (Array.isArray(sv.meta.camps) ? sv.meta.camps : [])) if(c && typeof c.id === 'string' && typeof c.pseudo === 'string') pseudos[c.id] = c.pseudo.slice(0, 16);
    return CAMPS_JOUEURS.filter(id => r.camps[id]).map(id => { const C = r.camps[id];
      return {id, faction:C.faction, equipe:C.equipe, ia:!!C.ia, elimine:!!C.elimine, emplacement:C.emplacement, pseudo:pseudos[id] || null}; });
  }
  // Pastilles des camps d'un résumé (couleur de la table locale, texte échappé).
  function campsHtml(M){
    const L = Array.isArray(M.camps) ? M.camps.filter(c => c && Object.prototype.hasOwnProperty.call(COULEURS_CAMPS, c.id)).slice(0, 8) : [];
    return L.map(c => `<span class="pastille" title="${E((c.pseudo || (c.ia ? 'Ordinateur' : 'Joueur')) + ' · ' + (c.faction === 'karsk' ? 'Karsk' : 'Halden') + (c.elimine ? ' · éliminé' : ''))}" style="background:${COULEURS_CAMPS[c.id]};display:inline-block;width:12px;height:12px;border-radius:50%;margin-right:3px;opacity:${c.elimine ? .3 : 1}"></span>`).join('');
  }
  function resumeHtml(f){
    const M = f.meta || {};
    const carte = typeof CARTES !== 'undefined' && Object.prototype.hasOwnProperty.call(CARTES, M.carte) ? CARTES[M.carte].nom : 'carte inconnue';
    const n = Array.isArray(M.camps) ? M.camps.length : 0;
    return `${campsHtml(M)} <span class="note">${E(carte)} · ${E(texteDuree(M.temps))} de jeu · ${n} camps · ${M.enLigne ? 'en ligne' : 'hors ligne'} · sauvegardée le ${E(texteDate(M.date))}</span>`;
  }
  const ancienne = f => f.version !== VERSION_FICHIERS;

  // ----- Écran du menu : « Parties sauvegardées » -----
  function afficherEcran(){
    montrerEcran('ecranSauvegardes');
    el('sousTitre').textContent = 'PARTIES SAUVEGARDÉES';
    ui.armeSuppr = null; rendreEcran();
    rafraichir();
  }
  function rafraichir(){ return listerStock().then(L => { ui.liste = L; rendreEcran(); }, () => { ui.liste = []; ui.erreur = 'Lecture des sauvegardes impossible dans ce navigateur.'; rendreEcran(); }); }
  function rendreEcran(){
    const zone = el('ecranSauvegardes'); if(!zone) return;
    if(ui.chargement){ zone.innerHTML = `<h2>Parties sauvegardées</h2><p class="info">${E(ui.chargement)}</p><p class="probleme">${E(ui.erreur)}</p>`; return; }
    const L = ui.liste;
    const lignes = !L ? ['<p class="note">Lecture…</p>'] : L.map(f => {
      const titre = `<b class="qui" style="min-width:190px">${E(nomEmplacement(f.cle))}</b>`;
      if(f.vide) return `<div class="empl ferme" style="flex-wrap:wrap">${titre}<span class="etatSiege">${f.cle === CLE_AUTO ? 'aucune pour l’instant (écrite toutes les 5 minutes de jeu)' : 'vide'}</span>
        ${f.cle === CLE_AUTO ? '' : `<button class="petit" type="button" data-importer="${f.cle}">Charger un fichier ici</button>`}</div>`;
      const vieux = ancienne(f), nom = f.meta && f.meta.nom ? f.meta.nom : 'sans nom';
      const arme = ui.armeSuppr === f.cle;
      return `<div class="empl" style="flex-wrap:wrap;row-gap:4px">${titre}<b>${E(nom)}</b><span style="flex-basis:100%">${resumeHtml(f)}</span>
        ${vieux ? `<span class="probleme" style="min-height:0">Ancienne version du jeu (${E(String(f.version || '?').slice(0, 8))}) : non reprenable.</span>`
          : `<button class="petit principal" type="button" data-reprendre="${f.cle}">Reprendre</button><button class="petit" type="button" data-ligne="${f.cle}">Reprendre en ligne</button>`}
        ${f.cle === CLE_AUTO ? '' : `<button class="petit" type="button" data-renommer="${f.cle}">Renommer</button>`}
        <button class="petit" type="button" data-fichier="${f.cle}">Enregistrer dans un fichier</button>
        <button class="petit" type="button" data-supprimer="${f.cle}">${arme ? 'Confirmer la suppression ?' : 'Supprimer'}</button></div>`;
    });
    zone.innerHTML = `<h2>Parties sauvegardées</h2>
      <p class="note">Six emplacements, plus une sauvegarde automatique écrite toutes les 5 minutes de jeu. Escarmouche seulement (pas les campagnes ni le mode Surprises).
      Pour sauvegarder : bouton « Sauvegarder » en haut de l’écran pendant une partie. En ligne, seul l’hôte sauvegarde ; pour reprendre, il rouvre un salon et chacun reprend son camp.</p>
      <div class="emplacements" style="max-width:860px">${lignes.join('')}</div>
      <p class="note">Les sauvegardes sont rangées dans ce navigateur, sur cet ordinateur : elles disparaissent si vous effacez les données du navigateur, et un autre ordinateur ne les voit pas.
      « Enregistrer dans un fichier » en fait une copie que vous gardez où vous voulez. Une sauvegarde ne se reprend qu’avec la version du jeu qui l’a écrite.
      Ne chargez qu’un fichier que vous avez enregistré vous-même ou reçu d’une personne de confiance.</p>
      <input type="file" id="fichierSauvegarde" accept=".json,application/json" style="display:none">
      <div class="boutons"><button class="grand" id="bSauvRetour" type="button">Retour</button></div>
      <p class="probleme" id="sauvErreur">${E(ui.erreur)}</p><p class="info" id="sauvInfo">${E(ui.info)}</p>`;
    const sur = (attr, fn) => { for(const b of zone.querySelectorAll('[data-' + attr + ']')) b.onclick = () => { ui.erreur = ''; ui.info = ''; fn(b.dataset[attr]); }; };
    sur('reprendre', cle => allerReprendre(cle, false));
    sur('ligne', cle => allerReprendre(cle, true));
    sur('supprimer', cle => {
      if(ui.armeSuppr !== cle){ ui.armeSuppr = cle; rendreEcran(); return; }
      ui.armeSuppr = null; effacerStock(cle).then(() => { ui.info = nomEmplacement(cle) + ' : supprimée.'; return rafraichir(); });
    });
    sur('renommer', cle => {
      const f = (ui.liste || []).find(x => x.cle === cle); if(!f) return;
      const nom = window.prompt('Nom de la sauvegarde (40 signes au plus) :', f.meta.nom || '');
      if(nom === null) return;
      lireStock(cle).then(sv => { if(!sv) return; sv.meta.nom = String(nom).trim().slice(0, 40); return ecrireStock(cle, sv); }).then(rafraichir, err => { ui.erreur = err.message; rendreEcran(); });
    });
    sur('fichier', cle => lireStock(cle).then(sv => { if(sv){ telecharger(sv); ui.info = 'Fichier enregistré dans le dossier des téléchargements : ' + nomFichier(sv); } else ui.erreur = 'Sauvegarde illisible.'; rendreEcran(); }));
    sur('importer', cle => {
      const champ = el('fichierSauvegarde'); if(!champ) return;
      champ.onchange = () => { const fichier = champ.files && champ.files[0]; champ.value = ''; if(fichier) importer(cle, fichier); };
      champ.click();
    });
    el('bSauvRetour').onclick = () => { ui.erreur = ''; ui.info = ''; afficherEscarmouche(); };
  }
  function importer(cle, fichier){
    return lireFichier(fichier).then(sv => ecrireStock(cle, sv)).then(() => { ui.info = 'Fichier chargé dans l’' + nomEmplacement(cle).toLowerCase() + '.'; return rafraichir(); },
      err => { ui.erreur = err.message; rendreEcran(); });
  }
  // Le décor 3D n'est construit qu'une fois par chargement : la page est rechargée sur la carte de la sauvegarde,
  // avec ?reprise=<emplacement> (et &ligne=1 pour rouvrir un salon). Les réglages de l'adresse sont gardés.
  function allerReprendre(cle, enLigneAussi){
    const f = (ui.liste || []).find(x => x.cle === cle); if(!f || f.vide) return;
    const p = new URLSearchParams(location.search);
    for(const k of ['mission', 'campagne', 'demo', 'surprises', 'surprise', 'galeries', 'reserves', 'collecte', 'salon', 'auto', 'echo', 'ligne']) p.delete(k);
    p.set('carte', String(f.meta.carte)); p.set('reprise', cle);
    if(enLigneAussi) p.set('ligne', '1');
    location.href = location.pathname + '?' + p.toString();
  }
  // Page ouverte avec ?reprise=… : lit l'emplacement et reprend (hors ligne), ou ouvre le salon de reprise (en ligne).
  function demarrerReprise(params){
    const cle = params.get('reprise'), enLigneAussi = params.get('ligne') === '1';
    ui.chargement = 'Chargement de la sauvegarde…'; ui.erreur = '';
    montrerEcran('ecranSauvegardes'); el('sousTitre').textContent = 'PARTIES SAUVEGARDÉES'; rendreEcran();
    const echec = texte => { ui.chargement = ''; ui.erreur = texte; retirerParametres(); rendreEcran(); rafraichir(); };
    lireStock(cle).then(sv => {
      if(!sv) return echec('Cet emplacement est vide ou illisible.');
      const pb = probleme(sv);
      if(pb) return echec(pb);
      let liste;
      try { liste = campsDe(sv); } catch(err){ return echec('Sauvegarde illisible (' + err.message + ').'); }
      if(enLigneAussi){
        const pbL = problemeRepriseEnLigne(liste);
        if(pbL) return echec(pbL);
        // Réglages du salon : ceux de la sauvegarde (les mêmes variables que l'écran d'escarmouche).
        const M = sv.meta;
        if(typeof M.difficulte === 'string' && Object.prototype.hasOwnProperty.call(DIFFICULTES, M.difficulte)) difficulte = M.difficulte;
        galeriesEnLigne = M.galeries === true;
        brouillardEnLigne = M.brouillard === true;   // brouillard de guerre (décembre 2026)
        calculEnLigne = M.batimentsIA === true;      // bâtiments d'IA (11 décembre 2026, lot IA 7 : reprise en ligne permise)
        chargeCollecteurs = M.collecte === 100 ? 100 : COLLECTEUR_HABITUEL.capacite;
        if(typeof M.reserves === 'number' && RESERVES_DEPART_CHOIX.includes(M.reserves)) reservesDepart = M.reserves;
        ui.chargement = '';
        retirerParametres();   // un rechargement de la page ne rouvre pas le salon de reprise
        ouvrirSalonReprise(sv, liste);
        return;
      }
      preparerLancement(null, () => {
        try { entrerDansPartie(poserReprise(sv, {}), {}); ui.chargement = ''; }
        catch(err){ echec(err.message); }
      });
    }, () => echec('Lecture des sauvegardes impossible dans ce navigateur.'));
    return true;
  }
  function retirerParametres(){
    try {
      const p = new URLSearchParams(location.search);
      if(!p.has('reprise') && !p.has('ligne')) return;
      p.delete('reprise'); p.delete('ligne');
      const q = p.toString().replace(/=(?=&|$)/g, '');
      history.replaceState(null, '', location.pathname + (q ? '?' + q : ''));
    } catch(err){}
  }
  // Pose la sauvegarde dans le moteur et répartit les camps : o.tenus = camps tenus par un joueur (en ligne : ceux
  // des joueurs assis ; hors ligne : le seul camp du joueur). Tout autre camp est tenu par l'ordinateur, dans la
  // difficulté de la sauvegarde ; un camp déjà tenu par l'ordinateur garde son état tel quel.
  function poserReprise(sv, o){
    const r = restaurer(sv, {campLocal:o.campLocal, enLigne:o.enLigne === true});
    const tenus = new Set(o.tenus || [campJoueur]);
    for(const id of campsEnJeu()){
      const C = camps[id];
      if(tenus.has(id)) C.ia = false;
      else if(!C.ia) confierCampAOrdinateur(id, difficulte);
    }
    return r;
  }
  // Passage du menu à la partie reprise (ce que demarrer fait pour une partie neuve).
  function entrerDansPartie(r, o){
    el('menu').classList.add('cache');
    for(const id of ['barre', 'panneau', 'mini']) el(id).classList.remove('cache');
    el('bAbandon').textContent = 'Quitter';
    construireBarrePouvoirs();
    if(window.R3D && R3D.vue){
      if(r.vue && isFinite(r.vue.x) && isFinite(r.vue.y) && isFinite(r.vue.distance) && !o.enLigne){ R3D.vue.distance = Math.max(200, Math.min(3000, r.vue.distance)); centrerSur(r.vue.x, r.vue.y); }
      else { const q = ents.find(b => b.camp === campJoueur && b.type === 'qg' && !b.mort) || ents.find(e => e.camp === campJoueur && !e.mort); R3D.vue.distance = 820; if(q) centrerSur(q.x, q.y + 120); }
    }
    { const d = el('difficulte'); if(d) d.value = difficulte; }
    signaturePanneau = null; signatureFab = ''; signatureBandeau = '';
    enJeu = true;
    construireBandeauCamps();
    jouerMusique('calme');
    ui.dernierAutoT = temps;
    retirerParametres();
    const nom = r.meta && r.meta.nom ? '« ' + r.meta.nom + ' »' : '';
    if(o.enLigne) notifier('tous', 'Partie reprise d’une sauvegarde (' + texteDuree(temps) + ' de jeu).', 'succes');
    else {
      // Hors ligne : la partie reprend en pause, le temps de retrouver ses repères.
      if(!enPause) basculerPause();
      message('Partie reprise ' + nom + ' : ' + texteDuree(temps) + ' de jeu. Elle est en pause : appuyez sur P pour continuer.', 'succes');
    }
    majBouton();
  }

  // ----- En jeu : bouton et fenêtre « Sauvegarder » -----
  function majBouton(){
    const b = el('bSauver'); if(!b) return;
    const voir = enJeu && !partieFinie && !MISSION && !window.MODE_DEMO && (modeReseau === null || roleMonde === 'hote') && !surprise.demandee && !surprise.actif;
    if(b.hidden === voir) b.hidden = !voir;
  }
  function ouvrirFenetre(){
    const motif = empechement();
    if(motif){ message(motif, 'alerte'); return; }
    ui.erreur = ''; ui.info = ''; ui.armeEcrase = null; ui.pauseMise = false;
    ui.liste = null;   // tant que la liste n'est pas relue, les boutons « Sauvegarder ici » sont inactifs (rien n'est écrasé sans confirmation)
    if(!enPause){ ordonner({type:'pause', oui:true}); ui.pauseMise = true; }
    el('fenetreSauvegarde').classList.remove('cache');
    rendreFenetre(nomParDefaut());
    listerStock().then(L => { ui.liste = L; rendreFenetre(); }, () => { ui.liste = []; ui.erreur = 'Lecture des sauvegardes impossible dans ce navigateur.'; rendreFenetre(); });
  }
  function fermerFenetre(){
    el('fenetreSauvegarde').classList.add('cache');
    if(ui.pauseMise && enPause) ordonner({type:'pause', oui:false});
    ui.pauseMise = false;
  }
  function rendreFenetre(nomInitial){
    const zone = el('fenetreSauvegardeCorps'); if(!zone) return;
    const champ = el('sauvNom'), nom = nomInitial != null ? nomInitial : champ ? champ.value : nomParDefaut();
    const L = ui.liste || EMPLACEMENTS.map(cle => ({cle, vide:true, attente:true}));
    const lignes = L.filter(f => f.cle !== CLE_AUTO).map(f => {
      const arme = ui.armeEcrase === f.cle;
      return `<div class="empl" style="flex-wrap:wrap;row-gap:4px"><b class="qui" style="min-width:120px">${E(nomEmplacement(f.cle))}</b>
        ${f.attente ? '<span class="etatSiege">lecture…</span>' : f.vide ? '<span class="etatSiege">vide</span>' : `<b>${E(f.meta.nom || 'sans nom')}</b><span style="flex-basis:100%">${resumeHtml(f)}</span>`}
        <button class="petit${f.vide ? ' principal' : ''}" type="button" data-ici="${f.cle}"${ui.occupe || f.attente ? ' disabled' : ''}>${f.vide ? 'Sauvegarder ici' : arme ? 'Confirmer : remplacer ?' : 'Remplacer'}</button></div>`;
    });
    zone.innerHTML = `<label class="champ">Nom de la sauvegarde<input type="text" id="sauvNom" maxlength="40" value="${E(nom)}" autocomplete="off" style="width:320px"></label>
      <div class="emplacements" style="max-width:none">${lignes.join('')}</div>
      <p class="note">Rangées dans ce navigateur, sur cet ordinateur. « Enregistrer dans un fichier » en fait une copie à garder ailleurs.${modeReseau !== null ? ' En ligne : pour reprendre, vous rouvrirez un salon depuis « Parties sauvegardées » et chacun reprendra son camp.' : ''}</p>
      <div class="boutons"><button class="petit" id="bSauvFichier" type="button">Enregistrer dans un fichier</button>
      <button class="petit" id="bSauvFermer" type="button">Fermer</button></div>
      <p class="probleme">${E(ui.erreur)}</p><p class="info">${E(ui.info)}</p>`;
    for(const b of zone.querySelectorAll('[data-ici]')) b.onclick = () => {
      const cle = b.dataset.ici, f = (ui.liste || []).find(x => x.cle === cle);
      if(f && !f.vide && ui.armeEcrase !== cle){ ui.armeEcrase = cle; ui.erreur = ''; ui.info = ''; rendreFenetre(); return; }
      sauvegarderDans(cle, el('sauvNom').value);
    };
    el('bSauvFichier').onclick = () => {
      try { const sv = capturer(String(el('sauvNom').value || '').trim() || nomParDefaut()); telecharger(sv); ui.erreur = ''; ui.info = 'Fichier enregistré dans le dossier des téléchargements : ' + nomFichier(sv); }
      catch(err){ ui.info = ''; ui.erreur = err.message; }
      rendreFenetre();
    };
    el('bSauvFermer').onclick = fermerFenetre;
    el('sauvNom').onkeydown = ev => ev.stopPropagation();   // les raccourcis du jeu (P, chiffres…) ne s'appliquent pas au nom
  }
  // Écrit la partie en cours dans un emplacement. Rend une promesse : {ok, cle, taille} ou {ok:false, motif}.
  function sauvegarderDans(cle, nom){
    let sv;
    try { sv = capturer(String(nom || '').trim() || nomParDefaut()); }
    catch(err){ ui.erreur = err.message; ui.info = ''; rendreFenetre(); return Promise.resolve({ok:false, motif:err.message}); }
    ui.occupe = true; ui.armeEcrase = null; rendreFenetre();
    return ecrireStock(cle, sv).then(taille => {
      ui.occupe = false; ui.erreur = ''; ui.info = 'Partie sauvegardée dans l’' + nomEmplacement(cle).toLowerCase() + ' (' + texteDuree(sv.meta.temps) + ' de jeu).';
      if(modeReseau !== null) notifier('tous', 'Partie sauvegardée par l’hôte (' + texteDuree(sv.meta.temps) + ' de jeu).', 'info');
      // La fenêtre met la partie en pause, et l'hôte n'envoie rien pendant une pause : sans cet envoi forcé, les
      // invités ne liraient le message qu'à la reprise du jeu.
      if(modeReseau === 'hote' && typeof ticHote === 'function'){ try { ticHote(true); } catch(e){} }
      return listerStock().then(L => { ui.liste = L; rendreFenetre(); return {ok:true, cle, taille}; });
    }, err => { ui.occupe = false; ui.info = ''; ui.erreur = err.message; rendreFenetre(); return {ok:false, motif:err.message}; });
  }
  // Sauvegarde automatique : toutes les PERIODE_AUTO_S secondes DE JEU (en pause, rien), dans l'emplacement « auto ».
  // Jamais pendant les essais (?verif, ?echo) ni chez un invité. Un échec est noté en console, sans déranger le joueur.
  function autoMaintenant(){
    if(ui.autoEnCours || empechement()) return Promise.resolve(false);
    let sv; try { sv = capturer('Automatique : ' + nomParDefaut()); } catch(err){ console.warn('[Sauvegarde] automatique impossible :', err && err.message); ui.dernierAutoT = temps; return Promise.resolve(false); }
    ui.autoEnCours = true; ui.dernierAutoT = temps;
    return ecrireStock(CLE_AUTO, sv).then(() => { ui.autoEnCours = false; return true; }, err => { ui.autoEnCours = false; console.warn('[Sauvegarde] automatique impossible :', err && err.message); return false; });
  }
  function tacheAuto(){
    majBouton();
    if(!enJeu){ ui.dernierAutoT = 0; return; }
    if(temps < ui.dernierAutoT) ui.dernierAutoT = temps;   // nouvelle partie dans la même page
    if(enPause || partieFinie || temps - ui.dernierAutoT < PERIODE_AUTO_S) return;
    if(/[?&](verif|echo)(=|&|$)/.test(location.search)) return;
    autoMaintenant();
  }
  let initFait = false;
  function initInterface(){
    if(initFait) return; initFait = true;
    const b = el('bSauver'); if(b) b.onclick = () => { b.blur(); ouvrirFenetre(); };
    for(const id of ['bSauvegardes', 'bSauvegardesAccueil']){ const x = el(id); if(x) x.onclick = () => { ui.erreur = ''; ui.info = ''; ui.chargement = ''; afficherEcran(); }; }
    setInterval(tacheAuto, 2000);
  }

  return {FORMAT, EMPLACEMENTS, CLE_AUTO, PERIODE_AUTO_S, coder, decoder, tableStatiques, resoudreStatique, empechement, capturer, probleme, restaurer,
    ecrireStock, lireStock, effacerStock, listerStock, telecharger, lireFichier, nomFichier,
    texteDuree, campsDe, afficherEcran, demarrerReprise, poserReprise, entrerDansPartie, ouvrirFenetre, fermerFenetre, sauvegarderDans, autoMaintenant, initInterface, etatInterface:ui};
})();
